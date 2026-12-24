// Telegram alerts for watched troves (@BoldbotAlertsBot). Runs after each trove snapshot, in the same job, and compares
// every watched trove with the state last reported for it (kept in Upstash Redis), so each change is reported once even if
// a run is repeated. Each trove gets at most one message per run, combining what happened:
//   - self-managed trove: it was redeemed against (all redemptions since the last run, summed); a batch that was in front of
//     it moved its rate above the trove's (the trove moves forward)
//   - trove in a batch: redemptions hit troves of the batch; and/or the batch manager changed the rate
//   - the trove closed or became a zombie: a last message, and the subscription ends
// The queue figures follow the page's own rules (debt in front, system-wide distance, average and busiest week).
// Storage (Upstash, REST): watched = set of trove keys "<branch index>:<id>"; watchers:<key> = set of chat ids;
// subs:<chat> = set of trove keys; state:<key> = JSON of the last reported state.
// Summaries (runDigests): digests = chats that chose one (/digest); digest:<chat> = { freq, since }; dstate:<chat> = the
// state of each followed trove at the last summary, to show what changed by the next one.
// Stability Pool depositors (runDepositAlerts): spwatched = set of depositor keys "d:<address>"; watchers:<key> and subs:<chat> as for
// troves; state:<key> = each pool's deposit at the last report. After every liquidation that used a followed deposit, one message per
// pool and run: the liquidations, the BOLD used, the collateral received and its value at the time (the deposit replayed through each
// liquidation, as Liquity computes it); a warning once liquidations have used 80% of the deposit; a note when it is withdrawn or topped up.
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '.env') });
const db = require('./db');

const SITE = process.env.SITE_URL || 'https://www.boldbot.io';
const DAY = 86400e3;

// ---------------------------------------------------------------- Upstash and Telegram
async function kv(...command) {
    const r = await fetch(process.env.KV_REST_API_URL, {
        method: 'POST', headers: { Authorization: `Bearer ${process.env.KV_REST_API_TOKEN}` }, body: JSON.stringify(command)
    });
    const j = await r.json();
    if (j.error) throw new Error(`Upstash: ${j.error}`);
    return j.result;
}

async function telegram(method, params) {
    const r = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/${method}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params)
    });
    return r.json();
}

// ---------------------------------------------------------------- Formatting
const compact = v => {
    const a = Math.abs(v);
    const s = a >= 1e9 ? `${+(v / 1e9).toFixed(2)}b` : a >= 1e6 ? `${+(v / 1e6).toFixed(2)}m` : a >= 1e3 ? `${+(v / 1e3).toFixed(2)}k` : `${+v.toFixed(2)}`;
    return s;
};
const pct = (v, d = 2) => `${v.toFixed(d)}%`;
const short = a => `${a.slice(0, 6)}…${a.slice(-4)}`;
const dollars = v => `$${Math.round(Math.abs(v)).toLocaleString('en-US')}`;
const amount = v => Number(v.toFixed(3)).toLocaleString('en-US', { maximumFractionDigits: 3 });
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const BAND = {
    red: '🔴 within reach of an average week of redemptions',
    amber: '🟠 within reach of a week as busy as the busiest of the last 180 days',
    green: '🟢 beyond the busiest week of the last 180 days'
};
const bandText = b => b ? BAND[b] : 'colour band not available yet';   // as the bot (no week volumes yet)

// ---------------------------------------------------------------- The queue model (the page's rules)
// Average and busiest week: the mean and the largest of every 7-day window of the 180 days before the snapshot
const weekRows = db.prepare('SELECT timestamp, amount FROM redemptions WHERE timestamp > ? AND timestamp <= ?');
function weekVolumes(endMs) {
    const start = endMs - 180 * DAY, daily = new Array(180).fill(0);
    for (const r of weekRows.all(start, endMs)) daily[Math.min(179, Math.floor((r.timestamp - start) / DAY))] += r.amount;
    const sums = [];
    for (let i = 0; i + 7 <= 180; i++) sums.push(daily.slice(i, i + 7).reduce((a, v) => a + v, 0));
    return { weekVol: sums.reduce((a, v) => a + v, 0) / sums.length, maxWeek: Math.max(...sums) };
}

function buildModel(snap) {
    const branches = snap.branches.map(b => ({ ...b, unbacked: Math.max(b.debt - b.spDeposits, 0) }));
    // Liquity splits each redemption by debt not covered by the Stability Pools (branches below their shutdown ratio left out), at
    // most all of it in one call; once no branch has any, by debt. Each split keeps the shares constant while it lasts, so dist(F):
    // the BOLD redeemed across all branches before this branch has redeemed F; reach(X): what X redeemed across all branches takes
    // from this branch (as on the pages)
    branches.forEach(b => { b.redeemable = b.debt > 0 && b.coll * b.oraclePrice / b.debt >= b.scr; b.unb = b.redeemable ? b.unbacked : 0; b.rest = b.redeemable ? b.debt - b.unb : 0; });
    const U = branches.reduce((a, b) => a + b.unb, 0), P = branches.reduce((a, b) => a + b.rest, 0);
    branches.forEach(b => {
        b.share = U ? b.unb / U : P ? b.rest / P : 0;      // of the next redemption
        b.shareAfter = P ? b.rest / P : 0;                // once no debt is left uncovered
        b.allUnb = U;
        b.dist = F => !b.redeemable ? Infinity : b.unb > 0 && F <= b.unb ? F * U / b.unb : b.rest > 0 ? U + (F - b.unb) * P / b.rest : Infinity;
        b.reach = X => !b.redeemable ? 0 : X <= U ? X * b.unb / U : Math.min(b.unb + (X - U) * b.rest / P, b.debt);
    });
    const managers = new Map(snap.managers.map(m => [`${m.branch}:${m.address}`, m]));
    const troves = new Map(snap.troves.map(t => [`${t.branch}:${t.id}`, { ...t, key: `${t.branch}:${t.id}`, b: branches[t.branch],
        mgr: t.batchManager ? managers.get(`${t.branch}:${t.batchManager}`) || null : null }]));
    for (const b of branches) {
        // Redemption order: the branch's most recent zombie trove first, then the sorted list from the lowest rate up
        const all = [...troves.values()].filter(t => t.branch === b.index);
        const zombie = b.lastZombie ? all.find(t => t.id === b.lastZombie) : null;
        b.queue = [...(zombie ? [zombie] : []), ...all.filter(t => t.queue != null).sort((x, y) => x.queue - y.queue)];
        let front = 0;
        b.queue.forEach((t, i) => { t.position = i + 1; t.front = front; front += t.debt; });
    }
    return { snap, branches, troves, managers, ...weekVolumes(snap.ts * 1000) };
}

const bandOf = (model, system) => system == null || !model.weekVol ? null
    : !isFinite(system) || system > model.maxWeek ? 'green' : system > model.weekVol ? 'amber' : 'red';

// What the alerts need about one trove, now
function troveView(model, key) {
    const t = model.troves.get(key);
    if (!t) return { key, gone: true };
    const b = t.b, system = t.front == null ? null : b.dist(t.front);
    const ahead = new Map();
    for (const x of b.queue.slice(0, (t.position || 1) - 1)) if (x.batchManager && x.batchManager !== t.batchManager) {
        const g = ahead.get(x.batchManager) || { troves: 0, debt: 0 };
        g.troves++; g.debt += x.debt; ahead.set(x.batchManager, g);
    }
    const members = t.mgr ? b.queue.filter(x => x.batchManager === t.batchManager) : [];
    const k = members.indexOf(t);
    return { key, t, b, zombie: t.status !== 1, front: t.front, position: t.position, queueLength: b.queue.length, system,
        band: bandOf(model, system), ahead, members, k, batchAhead: members.slice(0, Math.max(k, 0)).reduce((a, x) => a + x.debt, 0),
        batchDebt: members.reduce((a, x) => a + x.debt, 0) };
}

// The state reported for a trove, kept to compare with the next run
function stateOf(view, model, hitBlock) {
    const { t } = view;
    return { block: model.snap.block, ts: model.snap.ts, front: view.front, position: view.position, band: view.band, rate: t.rate, debt: t.debt,
        mgr: t.mgr ? t.mgr.address : null, mgrRate: t.mgr ? t.mgr.rate : null, mgrFee: t.mgr ? t.mgr.fee : null,
        mgrChange: t.mgr ? t.mgr.lastRateChange : null, hitBlock,
        // batches in front: each one's last rate change and rate, to spot one that moves above the trove
        ahead: Object.fromEntries([...view.ahead.keys()].map(m => { const mg = model.managers.get(`${t.branch}:${m}`); return [m, [mg?.lastRateChange ?? null, mg?.rate ?? null]]; })) };
}

// Redemption hits on a batch's troves (at the time of each hit) in a block range
const hitRows = db.prepare(`SELECT r.block, r.tx_hash, t.trove_id, t.debt_redeemed FROM redemption_troves t JOIN redemptions r USING (tx_hash)
    WHERE t.branch = ? AND t.batch_manager = ? AND r.block > ? AND r.block <= ?`);
function batchHits(branchName, manager, fromBlock, toBlock) {
    const rows = hitRows.all(branchName, manager, fromBlock, toBlock);
    return { txs: new Set(rows.map(r => r.tx_hash)).size, troves: new Set(rows.map(r => r.trove_id)), debt: rows.reduce((a, r) => a + r.debt_redeemed, 0), rows };
}

// Redemptions that hit one trove in a block range, grouped: transactions (one redemption each), debt repaid, collateral removed,
// and the result for the trove at the time: debt repaid minus the removed collateral at its market price (positive: in the
// trove's favour, the redemption fee left in the trove covered the price gap)
const troveRows = db.prepare(`SELECT r.tx_hash, t.debt_redeemed, t.coll_redeemed,
    (SELECT MAX(e.coll_market_price) FROM redemption_events e WHERE e.tx_hash = t.tx_hash AND e.branch = t.branch) AS price
    FROM redemption_troves t JOIN redemptions r USING (tx_hash) WHERE t.branch = ? AND t.trove_id = ? AND r.block > ? AND r.block <= ?`);
const NO_HITS = { txs: 0, debt: 0, coll: 0, result: 0 };
function troveHits(branchName, troveId, fromBlock, toBlock) {
    const rows = troveRows.all(branchName, troveId, fromBlock, toBlock);
    if (!rows.length) return NO_HITS;
    return { txs: new Set(rows.map(r => r.tx_hash)).size, debt: rows.reduce((a, r) => a + r.debt_redeemed, 0), coll: rows.reduce((a, r) => a + r.coll_redeemed, 0),
        result: rows.reduce((a, r) => a + (r.price != null ? r.debt_redeemed - r.coll_redeemed * r.price : 0), 0) };
}

// ---------------------------------------------------------------- Detection and messages
const troveLink = view => `${SITE}/troves?trove=${encodeURIComponent(view.b.name)}:${view.t.id}`;
const head = (view, title) => `<b>${title}</b>\nTrove <a href="${troveLink(view)}">${short(view.t.id)}</a> · ${esc(view.b.name)} · ${pct(view.t.rate)}`;
// asResult: the sentence follows the event that changed it ("As a result, the debt in front…")
const frontLine = (view, state, asResult) => view.front === 0
    ? `${asResult ? 'As a result, this' : 'This'} trove is now <b>first in the redemption queue</b> of the ${esc(view.b.name)} branch: the next redemption reaching the branch starts with it.`
    : `${state.front !== view.front ? `${asResult ? 'As a result, the' : 'The'} debt in front of this trove changed from ${compact(state.front)} to <b>${compact(view.front)} BOLD</b>.`
    : `The debt in front of this trove is <b>${compact(view.front)} BOLD</b>.`} The trove is now ${view.position} of ${view.queueLength} in the redemption queue of the ${esc(view.b.name)} branch.`;
// green: "still beyond…" when it was green before, "now beyond…" when it has just become green; any change shows the previous colour
const statusLine = (view, state) => {
    const was = state.band !== view.band ? ` (was ${bandText(state.band).split(' ')[0]})` : '';
    const text = view.band === 'green' ? `🟢 ${state.band === 'green' ? 'still' : 'now'} beyond the busiest week of the last 180 days` : bandText(view.band);
    return `Status: ${text}${was}`;
};
// The last line of every message
const FOOTER = '\n\n<i>ℹ️ Alerts arrive up to about 15 minutes after a change occurs on chain and are for information purposes only. Before acting on a trove, check its current state in the front end of your choice.</i>';

// The messages for one trove (state: last reported; view: now); { end: true } when the subscription should stop
// own: the redemptions on this trove itself (for a self-managed trove); every trove gets at most one message per run
function detect(state, view, model, hits, own = NO_HITS) { return withFooter(detectAll(state, view, model, hits, own), view.gone ? null : troveLink(view)); }
function detectAll(state, view, model, hits, own) {
    if (view.gone) return { messages: [`<b>Trove no longer open</b>\nTrove ${short(view.key.split(':')[1])} was closed or liquidated. Alerts for it have stopped.`], end: true };
    if (view.zombie) return { messages: [`${head(view, 'Trove left the redemption queue')}\nIts debt fell below the 2,000 BOLD minimum after a redemption, so it is now a zombie trove, out of the queue. Alerts for it have stopped.`], end: true };
    const { t } = view, messages = [];
    // A trove that changed batch (or joined or left one): say so, then follow the new situation from the next run
    if ((t.mgr ? t.mgr.address : null) !== state.mgr) {
        messages.push(`${head(view, t.mgr ? 'Trove now in a batch' : 'Trove left its batch')}\n${t.mgr ? `Its rate is now set by batch manager ${short(t.mgr.address)} (${pct(t.mgr.rate)} + ${pct(t.mgr.fee)} fee).` : 'Its rate is now set by the owner.'}\n${frontLine(view, state)}\n${statusLine(view, state)}`);
        return { messages };
    }
    if (!t.mgr) {
        // Self-managed: batches that were in front, changed their rate and are now behind the trove in the queue
        const moved = Object.entries(state.ahead || {}).filter(([m, [change]]) => {
            const mg = model.managers.get(`${t.branch}:${m}`);
            return !view.ahead.has(m) && mg && mg.lastRateChange !== change;
        }).map(([m, [, oldRate]]) => ({ mg: model.managers.get(`${t.branch}:${m}`), oldRate }));
        const parts = [];
        // redemptions on the trove since the last run, as one summary
        if (own.txs) parts.push(`${own.txs} redemption${own.txs === 1 ? '' : 's'} repaid <b>${compact(own.debt)} BOLD</b> of its debt and removed ${amount(own.coll)} ${esc(view.b.name)}. `
            + `Result at the time: ${own.result >= 0 ? `<b>+${dollars(own.result)}</b> in the trove's favour (the redemption fee kept in the trove covered the price gap)` : `<b>${dollars(own.result)}</b> cost to the trove`}. `
            + `Its debt is now <b>${compact(t.debt)} BOLD</b>.`);
        if (moved.length) parts.push(moved.map(({ mg, oldRate }) => `• Batch ${short(mg.address)} (${compact(mg.debt)} BOLD) changed its rate ${oldRate != null ? `${pct(oldRate)} → ` : 'to '}${pct(mg.rate)}`).join('\n'));
        if (parts.length) {
            const movedTitle = moved.length === 1 ? 'a batch moved above it' : `${moved.length} batches moved above it`;
            const title = own.txs && moved.length ? `Your trove was redeemed against, and ${movedTitle}` : own.txs ? 'Your trove was redeemed against'
                : moved.length === 1 ? 'A batch moved above your trove' : `${moved.length} batches moved above your trove`;
            messages.push(`${head(view, title)}\n${parts.join('\n')}\n${frontLine(view, state, moved.length > 0 && !own.txs)}\n${statusLine(view, state)}`);
        }
    } else {
        // In a batch: redemptions on the batch, and the manager's rate
        const m = t.mgr, rateChanged = m.lastRateChange !== state.mgrChange && m.rate !== state.mgrRate;
        const parts = [];
        if (hits.txs) parts.push(`${hits.txs} redemption${hits.txs === 1 ? '' : 's'} hit ${hits.troves.size} trove${hits.troves.size === 1 ? '' : 's'} of the batch: ${compact(hits.debt)} BOLD repaid${hits.troves.has(t.id) ? ` (your trove: ${compact(hits.rows.filter(r => r.trove_id === t.id).reduce((a, r) => a + r.debt_redeemed, 0))} BOLD)` : ''}.`);
        if (rateChanged) {
            const cost = r => (r + m.fee) * t.debt / 100;
            parts.push(`The manager changed the rate: ${pct(state.mgrRate)} → <b>${pct(m.rate)}</b> (+ ${pct(m.fee)} fee). Cost per year for your trove: ${compact(cost(state.mgrRate))} → <b>${compact(cost(m.rate))} BOLD</b>.`);
        } else if (hits.txs) parts.push(`The batch has not changed its rate since (${pct(m.rate)}).`);
        if (parts.length) {
            const title = hits.txs && rateChanged ? 'Redemptions hit your batch, and its rate changed' : hits.txs ? 'Redemptions hit your batch' : 'Your batch manager changed the rate';
            messages.push(`${head(view, title)} · batch ${short(m.address)}\n${parts.join('\n')}\n${view.k === 0 ? `Your trove is first of the ${view.members.length} troves in the batch.` : `Your trove: ${view.k + 1} of ${view.members.length} in the batch, with ${compact(view.batchAhead)} BOLD of the batch ahead of it (${pct(view.batchAhead / (view.batchDebt || 1) * 100, 1)}).`}\n${frontLine(view, state)}\n${statusLine(view, state)}`);
        }
    }
    return { messages };
}
// Every message ends with a link to open the trove on the dashboard (unless it no longer exists) and the reminder line
const withFooter = ({ messages, end }, link) => ({ messages: messages.map(m => m + (link ? `\n\n<a href="${link}">Open this trove on boldbot.io →</a> 🤖👀` : '') + FOOTER), end });

// ---------------------------------------------------------------- The run
const syncedBlock = () => Number(db.prepare("SELECT value FROM sync_state WHERE key = 'last_block'").get()?.value || 0);

// Ends every subscription to a trove (it closed or became a zombie)
async function unsubscribe(key, chats) {
    for (const chat of chats) await kv('SREM', `subs:${chat}`, key);
    await kv('DEL', `watchers:${key}`, `state:${key}`);
    await kv('SREM', 'watched', key);
}

// Ends every subscription of a chat (the person blocked the bot or deleted the chat), and its summaries; a trove nobody
// watches any more leaves the list of watched troves
async function dropChat(chat) {
    for (const key of await kv('SMEMBERS', `subs:${chat}`)) {
        await kv('SREM', `watchers:${key}`, chat);
        if (!(await kv('SCARD', `watchers:${key}`))) { await kv('SREM', key.startsWith('d:') ? 'spwatched' : 'watched', key); await kv('DEL', `state:${key}`); }
    }
    await kv('DEL', `subs:${chat}`, `digest:${chat}`, `dstate:${chat}`);
    await kv('SREM', 'digests', String(chat));
}

// Sends the alerts for every watched trove (snapshot: the latest by default). Without the Upstash or Telegram settings it
// does nothing, so the job runs as before
async function runAlerts({ snapshot } = {}) {
    if (!process.env.KV_REST_API_URL || !process.env.KV_REST_API_TOKEN || !process.env.TELEGRAM_BOT_TOKEN) return { skipped: 'not configured' };
    const snap = snapshot || require('./troves').latestTroveSnapshot();
    if (!snap) return { skipped: 'no snapshot' };
    const model = buildModel(snap), upTo = syncedBlock(), watched = await kv('SMEMBERS', 'watched');
    let sent = 0, failed = 0;
    for (const key of watched) {
        try {
            const view = troveView(model, key), raw = await kv('GET', `state:${key}`), state = raw ? JSON.parse(raw) : null;
            if (!state) {                              // a new subscription: record the current state, report from the next run
                if (!view.gone && !view.zombie) await kv('SET', `state:${key}`, JSON.stringify(stateOf(view, model, upTo)));
                continue;
            }
            if (!view.gone && view.t.status === 1 && state.block >= snap.block) continue;   // nothing newer than what was reported
            const hits = view.t?.mgr ? batchHits(view.b.name, view.t.mgr.address, state.hitBlock, upTo) : { txs: 0, troves: new Set(), debt: 0, rows: [] };
            const own = view.t && !view.t.mgr ? troveHits(view.b.name, view.t.id, state.hitBlock, upTo) : NO_HITS;
            const { messages, end } = detect(state, view, model, hits, own);
            const chats = await kv('SMEMBERS', `watchers:${key}`);
            for (const text of messages) for (const chat of chats) {
                const r = await telegram('sendMessage', { chat_id: chat, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true } });
                if (r.ok) sent++;
                else {
                    failed++;
                    if (r.error_code === 403) await dropChat(chat);   // the person blocked the bot or deleted the chat
                }
            }
            if (end) await unsubscribe(key, chats);
            // keep the state only while someone still follows the trove (a follower who blocked the bot was just removed)
            else if (await kv('SCARD', `watchers:${key}`)) await kv('SET', `state:${key}`, JSON.stringify(stateOf(view, model, upTo)));
            else await kv('DEL', `state:${key}`);
        } catch (e) {
            failed++;
            console.warn(`Alert for ${key} not sent: ${e.message}`);
        }
    }
    return { watched: watched.length, sent, failed };
}

// ---------------------------------------------------------------- Stability Pool depositors
const { latestDepositors, replay } = require('./stabilitypool');
const poolLiquidations = db.prepare('SELECT * FROM liquidations WHERE branch = ? AND block > ? AND block <= ? AND pool_at > 0 AND debt_offset_sp > 0 ORDER BY block, log_index');
const DEP_FOOTER = '\n\n<i>ℹ️ Alerts arrive up to about 15 minutes after a liquidation and are for information purposes only. Before acting on a deposit, check its current state in the front end of your choice.</i>';
const depositUrl = addr => `${SITE}/m?deposit=${addr}#branches`;
const utc = ms => { const d = new Date(ms); return `${d.getUTCDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()]}, ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} UTC`; };
const whole = v => Math.round(v).toLocaleString('en-US');
// each pool of a depositor now: { now, coll, yield, after, sinceBlock }
const poolsOf = (snap, addr) => Object.fromEntries(snap.depositors.filter(d => d.a === addr).map(d => [d.branch, { now: d.now, coll: d.coll, after: d.after, sinceBlock: d.sinceBlock }]));
const depState = (snap, addr) => ({ block: snap.block, pools: poolsOf(snap, addr) });

// The messages for one depositor (state: last reported; now: the depositor snapshot); { end: true } when it has nothing left in any pool
function detectDeposit(addr, state, snap) {
    const now = poolsOf(snap, addr), link = `<a href="${depositUrl(addr)}">${short(addr)}</a>`, messages = [];
    for (const branch of new Set([...Object.keys(state.pools), ...Object.keys(now)])) {
        const was = state.pools[branch], is = now[branch], liqs = poolLiquidations.all(branch, state.block, snap.block);
        if (was && is && is.sinceBlock === was.sinceBlock && liqs.length && was.now > 0) {
            // no deposit, withdrawal or claim since the last report: the deposit through each liquidation
            const r = replay(was.now, liqs);
            if (!r.steps.length) continue;
            const used = r.steps.reduce((a, s) => a + s[1], 0), got = r.steps.reduce((a, s) => a + s[2], 0), value = r.steps.reduce((a, s) => a + s[2] * s[3], 0);
            const lines = liqs.map(l => `• ${utc(l.timestamp)}: ${compact(l.debt_offset_sp)} BOLD of debt absorbed, ${amount(l.coll_sent_sp)} ${esc(branch)} to the pool (${pct(l.debt_offset_sp / l.pool_at * 100, l.debt_offset_sp / l.pool_at < 0.01 ? 2 : 0)} of it)`
                + (l.jit_count ? `, ${pct(l.jit_bold / l.debt_offset_sp * 100, 1)} of it taken by just-in-time deposits` : ''));
            const low = is.now < 0.2 * is.after && was.now >= 0.2 * is.after;   // the first run below 20% of the deposit since its last update
            messages.push(`<b>💧 ${liqs.length > 1 ? `${liqs.length} liquidations` : 'Liquidation'} in the ${esc(branch)} Stability Pool</b>\n${lines.join('\n')}\n\n`
                + `Your deposit ${link}:\n• BOLD used: <b>${whole(used)}</b> (deposit ${whole(was.now)} → <b>${whole(is.now)} BOLD</b>)\n`
                + `• ${esc(branch)} received: <b>${amount(got)}</b> (${dollars(value)} at the time)\n• Gain on the BOLD used: <b>${value >= used ? '+' : '−'}${dollars(value - used)}</b> (${value >= used ? '+' : '−'}${pct(Math.abs(value / used - 1) * 100, 1)})`
                + (low ? `\n\n⚠️ Liquidations have used ${pct((1 - is.now / is.after) * 100, 0)} of this deposit.` : '')
                + `\n\n${esc(branch)} waiting to be claimed: ${amount(is.coll)}`);
        } else if (was && !is) {
            messages.push(`<b>Deposit closed in the ${esc(branch)} Stability Pool</b>\nDeposit ${link}: withdrawn, with its collateral claimed.${liqs.length ? `\n${liqs.length} liquidation${liqs.length === 1 ? '' : 's'} in the pool since the last update.` : ''}`);
        } else if (!was && is) {
            messages.push(`<b>New deposit in the ${esc(branch)} Stability Pool</b>\nDeposit ${link}: <b>${whole(is.now)} BOLD</b>.`);
        } else if (was && is && is.sinceBlock !== was.sinceBlock) {
            const change = is.after - was.now;
            messages.push(`<b>Deposit ${Math.abs(change) < 0.5 ? 'updated' : change > 0 ? 'topped up' : 'partly withdrawn'} in the ${esc(branch)} Stability Pool</b>\nDeposit ${link}: <b>${whole(is.now)} BOLD</b> (was ${whole(was.now)}).`
                + `${is.coll > 1e-9 ? `\n${esc(branch)} waiting to be claimed: ${amount(is.coll)}` : ''}${liqs.length ? `\n${liqs.length} liquidation${liqs.length === 1 ? '' : 's'} in the pool since the last update.` : ''}`);
        }
    }
    const end = !Object.keys(now).length;
    if (end && Object.keys(state.pools).length) messages.push(`<b>No deposit left</b>\n${link} has no deposit in the Stability Pools any more. Alerts for it have stopped.`);
    return { messages: messages.map(m => m + (end ? '' : `\n\n<a href="${depositUrl(addr)}">Open this deposit on boldbot.io →</a> 🤖👀`) + DEP_FOOTER), end };
}

async function runDepositAlerts() {
    if (!process.env.KV_REST_API_URL || !process.env.KV_REST_API_TOKEN || !process.env.TELEGRAM_BOT_TOKEN) return { skipped: 'not configured' };
    const snap = latestDepositors();
    if (!snap) return { skipped: 'no depositor snapshot' };
    const watched = await kv('SMEMBERS', 'spwatched');
    let sent = 0, failed = 0;
    for (const key of watched) {
        try {
            const addr = key.slice(2), raw = await kv('GET', `state:${key}`), state = raw ? JSON.parse(raw) : null;
            if (!state) { await kv('SET', `state:${key}`, JSON.stringify(depState(snap, addr))); continue; }   // new: report from the next run
            if (state.block >= snap.block) continue;
            const { messages, end } = detectDeposit(addr, state, snap), chats = await kv('SMEMBERS', `watchers:${key}`);
            for (const text of messages) for (const chat of chats) {
                const r = await telegram('sendMessage', { chat_id: chat, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true } });
                if (r.ok) sent++;
                else { failed++; if (r.error_code === 403) await dropChat(chat); }
            }
            if (end) { for (const chat of chats) await kv('SREM', `subs:${chat}`, key); await kv('DEL', `watchers:${key}`, `state:${key}`); await kv('SREM', 'spwatched', key); }
            else if (await kv('SCARD', `watchers:${key}`)) await kv('SET', `state:${key}`, JSON.stringify(depState(snap, addr)));
            else await kv('DEL', `state:${key}`);
        } catch (e) {
            failed++;
            console.warn(`Deposit alert for ${key} not sent: ${e.message}`);
        }
    }
    return { watched: watched.length, sent, failed };
}

// ---------------------------------------------------------------- Summaries (/digest)
// Sent at 08:00 UTC: daily, on Mondays (weekly) or on the 1st (monthly), by the first run at or after that time. Each summary
// covers the period since the previous scheduled time and shows each followed trove as /status does, with what changed.
const V = require('./api/_view');
const HOUR = 8;
// The most recent scheduled time at or before now (ms)
function lastScheduled(freq, now) {
    const d = new Date(now), y = d.getUTCFullYear(), mo = d.getUTCMonth(), dd = d.getUTCDate();
    if (freq === 'daily') { const t = Date.UTC(y, mo, dd, HOUR); return t <= now ? t : t - DAY; }
    if (freq === 'weekly') { const t = Date.UTC(y, mo, dd - (d.getUTCDay() + 6) % 7, HOUR); return t <= now ? t : t - 7 * DAY; }
    const t = Date.UTC(y, mo, 1, HOUR); return t <= now ? t : Date.UTC(y, mo - 1, 1, HOUR);
}
const previousScheduled = (freq, t) => freq === 'daily' ? t - DAY : freq === 'weekly' ? t - 7 * DAY
    : Date.UTC(new Date(t).getUTCFullYear(), new Date(t).getUTCMonth() - 1, 1, HOUR);
const hitsInPeriod = db.prepare(`SELECT r.tx_hash, t.debt_redeemed, t.coll_redeemed,
    (SELECT MAX(e.coll_market_price) FROM redemption_events e WHERE e.tx_hash = t.tx_hash AND e.branch = t.branch) AS price
    FROM redemption_troves t JOIN redemptions r USING (tx_hash) WHERE t.branch = ? AND t.trove_id = ? AND r.timestamp >= ? AND r.timestamp < ?`);
const redeemedInPeriod = db.prepare('SELECT COALESCE(SUM(amount), 0) AS v FROM redemptions WHERE timestamp >= ? AND timestamp < ?');
const liqsInPeriod = db.prepare('SELECT debt_offset_sp FROM liquidations WHERE branch = ? AND timestamp >= ? AND timestamp < ? AND debt_offset_sp > 0');
const { spExport } = require('./stabilitypool');

async function runDigests({ snapshot, now = Date.now() } = {}) {
    if (!process.env.KV_REST_API_URL || !process.env.KV_REST_API_TOKEN || !process.env.TELEGRAM_BOT_TOKEN) return { skipped: 'not configured' };
    const snap = snapshot || require('./troves').latestTroveSnapshot();
    if (!snap) return { skipped: 'no snapshot' };
    const w = weekVolumes(snap.ts * 1000), weeks = { typical: w.weekVol, busiest: w.maxWeek }, m = V.model(snap, weeks);
    const chats = await kv('SMEMBERS', 'digests');
    let due = 0, sent = 0, failed = 0;
    for (const chat of chats) {
        try {
            const raw = await kv('GET', `digest:${chat}`);
            if (!raw) { await kv('SREM', 'digests', chat); continue; }
            const set = JSON.parse(raw), to = lastScheduled(set.freq, now);
            if (!(set.since < to)) continue;                       // already sent for this period (or chosen after it)
            const from = previousScheduled(set.freq, to), keys = (await kv('SMEMBERS', `subs:${chat}`)).sort();
            let dropped = false, delivered = 0;
            if (keys.length) {                                     // nothing to summarise without a followed trove
                due++;
                const prev = JSON.parse((await kv('GET', `dstate:${chat}`)) || '{}'), perTrove = {};
                for (const key of keys) {
                    const t = m.troves.get(key);
                    if (!t) continue;
                    const rows = hitsInPeriod.all(t.b.name, t.id, from, to);
                    perTrove[key] = { was: prev[key], mgrChanged: t.mgr ? t.mgr.lastRateChange * 1000 >= from : false,
                        hits: rows.length ? { txs: new Set(rows.map(r => r.tx_hash)).size, debt: rows.reduce((a, r) => a + r.debt_redeemed, 0),
                            coll: rows.reduce((a, r) => a + r.coll_redeemed, 0), result: rows.reduce((a, r) => a + (r.price != null ? r.debt_redeemed - r.coll_redeemed * r.price : 0), 0) } : { txs: 0 } };
                }
                // a followed depositor: the period's liquidations in each pool it is in
                const deps = keys.some(k => k.startsWith('d:')) ? spExport().depositors : null, perDeposit = {};
                for (const key of keys.filter(k => k.startsWith('d:'))) {
                    const d = deps?.list.find(x => x.a === key.slice(2));
                    perDeposit[key] = (d?.pools || []).map(p => { const rows = liqsInPeriod.all(p.b, from, to); return { branch: p.b, n: rows.length, debt: rows.reduce((a, l) => a + l.debt_offset_sp, 0) }; }).filter(x => x.n);
                }
                for (const text of V.digestMessages(snap, weeks, set.freq, from, to, keys, perTrove, redeemedInPeriod.get(from, to).v, deps, perDeposit)) {
                    const r = await telegram('sendMessage', { chat_id: chat, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true } });
                    if (r.ok) { sent++; delivered++; }
                    else { failed++; if (r.error_code === 403) { await dropChat(chat); dropped = true; break; } }
                }
                // nothing delivered (a temporary Telegram error): leave the period open, so the next run tries again
                if (dropped || !delivered) continue;
                await kv('SET', `dstate:${chat}`, JSON.stringify(V.digestState(snap, weeks, keys)));
            }
            await kv('SET', `digest:${chat}`, JSON.stringify({ ...set, since: now }));
        } catch (e) {
            failed++;
            console.warn(`Summary for chat ${chat} not sent: ${e.message}`);
        }
    }
    return { digests: chats.length, due, sent, failed };
}

module.exports = { runAlerts, runDigests, runDepositAlerts, detectDeposit, depState, lastScheduled, weekVolumes, buildModel, troveView, stateOf, detect, batchHits, troveHits, kv, telegram };

if (require.main === module) {
    runAlerts().then(r => console.log('Telegram alerts:', JSON.stringify(r))).catch(e => { console.error(e.message); process.exit(1); });
}
