// The Stability Pools and their depositors, for the phone page's Stability Pools section and the depositors' Telegram alerts.
//   1. syncDepositUpdates: every DepositUpdated event of the three pools (Etherscan), the deposit after each operation
//   2. enrichLiquidations: what the Liquidation event does not say, read from each liquidation's transaction (receipt): the pool's
//      BOLD at the moment of the liquidation and the "just-in-time" deposits, made just before it in the same transaction and
//      withdrawn right after (they share the collateral with the depositors); Liquity's price; ETH's exchange price at that minute
//   3. snapshotDepositors: every depositor's deposit now, the collateral and the BOLD yield waiting to be claimed (contract reads at
//      the trove snapshot's block), stored as one JSON document
//   4. backfillEarlyMints: once, the BOLD minted to each pool before the batch-manager history (the 2-hour samples from 25 May carry none)
//   spExport: the liquidations of the last 180 days, each pool's yield, interest paid and size over 7, 30, 90 and 180 days and its yield
//   per BOLD deposited (mobile.json), and the depositors (depositors.json), each depositor's deposit replayed through the liquidations
//   since their last operation (what each one used and paid, as Liquity computes it)
// A failure leaves what is stored; the phone page then shows the section without the parts that are missing.
const { ethers } = require('ethers');
const db = require('./db');
const { latestTroveSnapshot, makeProvider, multicall, withRetry } = require('./troves');
const { getLogs, START_BLOCK, FULL } = require('./troveops');
const { candlesFor, priceAt, minuteOf, SOURCES } = require('./exchange');

const DAY = 864e5;
const T = {
    liquidation: ethers.id('Liquidation(uint256,uint256,uint256,uint256,uint256,uint256,uint256,uint256,uint256,uint256)'),
    balance: ethers.id('StabilityPoolBoldBalanceUpdated(uint256)'),
    operation: ethers.id('DepositOperation(address,uint8,uint256,int256,uint256,uint256,uint256,uint256)'),
    updated: ethers.id('DepositUpdated(address,uint256,uint256,uint256,uint256,uint256,uint256)')
};
const I = {
    tm: new ethers.Interface(['function stabilityPool() view returns (address)']),
    sp: new ethers.Interface(['function getCompoundedBoldDeposit(address) view returns (uint256)', 'function getDepositorCollGain(address) view returns (uint256)',
        'function getDepositorYieldGainWithPending(address) view returns (uint256)', 'function stashedColl(address) view returns (uint256)'])
};
const num = v => Number(ethers.formatEther(v));
const abi = ethers.AbiCoder.defaultAbiCoder();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ONE = 10n ** 18n;                                                      // 1 BOLD

const getState = db.prepare('SELECT value FROM sync_state WHERE key = ?');
const setState = db.prepare('INSERT OR REPLACE INTO sync_state (key, value) VALUES (?, ?)');

// Each branch's Stability Pool (the TroveManager knows it), kept once read
async function poolAddresses(provider, snapshot) {
    const out = {}, missing = [];
    for (const b of snapshot.branches) { const v = getState.get(`sp_address:${b.name}`)?.value; if (v) out[b.name] = v; else missing.push(b); }
    if (missing.length) {
        const r = await multicall(provider, missing.map(b => [b.troveManager, I.tm, 'stabilityPool']));
        missing.forEach((b, i) => { out[b.name] = r[i][0].toLowerCase(); setState.run(`sp_address:${b.name}`, out[b.name]); });
    }
    return out;
}

// ---------------------------------------------------------------- 1. Deposit history
const insertUpdate = db.prepare(`INSERT OR IGNORE INTO sp_deposit_updates (tx_hash, log_index, block, timestamp, branch, depositor, new_deposit, stashed_coll)
    VALUES (@tx_hash, @log_index, @block, @timestamp, @branch, @depositor, @new_deposit, @stashed_coll)`);
const saveUpdates = db.transaction((rows, key, block) => { const n = rows.reduce((a, r) => a + insertUpdate.run(r).changes, 0); setState.run(key, String(block)); return n; });
function decodeUpdate(log, branch) {
    const [newDeposit, stashed] = abi.decode(['uint256', 'uint256', 'uint256', 'uint256', 'uint256', 'uint256'], log.data);
    return { tx_hash: log.transactionHash.toLowerCase(), log_index: parseInt(log.logIndex, 16), block: parseInt(log.blockNumber, 16),
        timestamp: parseInt(log.timeStamp, 16) * 1000, branch, depositor: '0x' + log.topics[1].slice(26).toLowerCase(), new_deposit: num(newDeposit), stashed_coll: num(stashed) };
}
// to the block the redemptions (and so the liquidations) are synced to; a full page stops inside a block, the next one starts there
async function syncDepositUpdates(pools, to) {
    let requests = 0, added = 0;
    for (const [branch, sp] of Object.entries(pools)) {
        const key = `sp_updates_block:${branch}`;
        let from = Number(getState.get(key)?.value ?? START_BLOCK - 1) + 1;
        while (from <= to) {
            const logs = await getLogs(sp, from, to, T.updated);
            requests++;
            const full = logs.length >= FULL, last = full ? parseInt(logs[logs.length - 1].blockNumber, 16) : to;
            if (full && last <= from) throw new Error(`more than ${FULL} deposit updates in block ${from} on ${branch}`);
            added += saveUpdates(logs.map(l => decodeUpdate(l, branch)), key, full ? last - 1 : to);
            from = full ? last : to + 1;
            await sleep(250);
        }
    }
    return { requests, added };
}

// ---------------------------------------------------------------- 2. Each liquidation's transaction
const toEnrich = db.prepare('SELECT tx_hash, log_index, branch, debt_offset_sp FROM liquidations WHERE pool_at IS NULL ORDER BY block');
const setEnriched = db.prepare(`UPDATE liquidations SET price = @price, pool_at = @pool_at, jit_count = @jit_count, jit_bold = @jit_bold, jit_coll = @jit_coll,
    jit_detail = @jit_detail WHERE tx_hash = @tx_hash AND log_index = @log_index`);
async function enrichLiquidations(provider, pools) {
    const rows = toEnrich.all();
    let done = 0;
    for (const r of rows) {
        const sp = pools[r.branch]; if (!sp) continue;
        const rc = await withRetry(() => provider.getTransactionReceipt(r.tx_hash));
        const liq = rc.logs.find(l => l.index === r.log_index && l.topics[0] === T.liquidation);
        if (!liq) { console.warn(`Liquidation ${r.tx_hash}:${r.log_index} not found in its receipt`); continue; }
        const mine = rc.logs.filter(l => l.address.toLowerCase() === sp);
        // the pool's balance is logged as it changes: the last change before the Liquidation event is the offset itself, so the pool
        // at the moment of the liquidation is that balance plus the debt it absorbed (0 when the pool took no part)
        const bal = mine.filter(l => l.topics[0] === T.balance && l.index < liq.index).at(-1);
        const pool = r.debt_offset_sp > 0 && bal ? num(abi.decode(['uint256'], bal.data)[0]) + r.debt_offset_sp : null;
        // a deposit topped up before the liquidation and withdrawn after it, by the same depositor, in this transaction (more than
        // 1 BOLD: a liquidator's dust deposit and withdrawal, made to claim, is not one)
        // DepositOperation data: [operation, depositLoss, topUpOrWithdrawal, yieldGain, yieldClaimed, collGain, collClaimed]
        const ops = mine.filter(l => l.topics[0] === T.operation).map(l => ({ index: l.index, who: l.topics[1].toLowerCase(),
            d: abi.decode(['uint8', 'uint256', 'int256', 'uint256', 'uint256', 'uint256', 'uint256'], l.data) }));
        const jit = [];
        for (const a of ops.filter(o => o.index < liq.index && o.d[2] > ONE)) {
            const b = ops.find(o => o.index > liq.index && o.who === a.who);
            if (b) jit.push(['0x' + a.who.slice(26), num(a.d[2]), -num(b.d[2]), num(b.d[1]), num(b.d[5])]);
        }
        const count = jit.length, bold = jit.reduce((x, j) => x + j[3], 0), coll = jit.reduce((x, j) => x + j[4], 0);
        const price = num(abi.decode(Array(10).fill('uint256'), liq.data)[9]);
        setEnriched.run({ tx_hash: r.tx_hash, log_index: r.log_index, price, pool_at: pool ?? 0, jit_count: count, jit_bold: bold, jit_coll: coll,
            jit_detail: count ? JSON.stringify(jit.map(j => [j[0], ...j.slice(1).map(v => +v.toFixed(6))])) : null });
        done++;
    }
    // ETH's exchange price at each liquidation, as for the redemptions (the WETH pool's gain at the exchange price)
    const noCex = db.prepare('SELECT tx_hash, log_index, timestamp FROM liquidations WHERE cex_eth_usd IS NULL AND timestamp > ?').all(Date.now() - 400 * DAY);
    let priced = 0;
    if (noCex.length) {
        const times = noCex.map(r => Math.floor(r.timestamp / 1000)), bySource = [];
        for (const s of SOURCES) bySource.push((await candlesFor(s, times.map(minuteOf))).candles);
        const set = db.prepare('UPDATE liquidations SET cex_eth_usd = ? WHERE tx_hash = ? AND log_index = ?');
        noCex.forEach((r, k) => { const ps = bySource.map(c => priceAt(c, times[k])).filter(v => v != null);
            if (ps.length) { set.run(ps.reduce((a, v) => a + v, 0) / ps.length, r.tx_hash, r.log_index); priced++; } });
    }
    return { enriched: done, left: rows.length - done, exchangePrices: priced };
}

// ---------------------------------------------------------------- 3. The depositors now
// Everyone whose last update left a deposit or collateral in the pool; their deposit, collateral and yield at the snapshot block
const lastUpdates = db.prepare(`SELECT u.* FROM sp_deposit_updates u JOIN (SELECT branch, depositor, MAX(block * 100000 + log_index) AS k
    FROM sp_deposit_updates GROUP BY branch, depositor) m ON u.branch = m.branch AND u.depositor = m.depositor AND u.block * 100000 + u.log_index = m.k`);
const saveSnapshot = db.prepare('INSERT OR REPLACE INTO sp_snapshot (id, block, data) VALUES (1, ?, ?)');
const readSnapshot = db.prepare('SELECT data FROM sp_snapshot WHERE id = 1');
async function snapshotDepositors(provider, pools, snapshot) {
    const rows = lastUpdates.all().filter(r => r.new_deposit > 0 || r.stashed_coll > 0);
    const res = await multicall(provider, rows.flatMap(r => ['getCompoundedBoldDeposit', 'getDepositorCollGain', 'getDepositorYieldGainWithPending', 'stashedColl']
        .map(f => [pools[r.branch], I.sp, f, [r.depositor], true])), snapshot.block);
    const out = { block: snapshot.block, ts: snapshot.ts, depositors: [] };
    rows.forEach((r, i) => {
        const [dep, gain, yld, stashed] = res.slice(4 * i, 4 * i + 4).map(x => x ? num(x[0]) : 0);
        if (dep < 1e-9 && gain + stashed < 1e-12 && yld < 1e-9) return;    // withdrew everything and claimed it all
        out.depositors.push({ branch: r.branch, a: r.depositor, now: dep, coll: gain + stashed, yield: yld, after: r.new_deposit, since: r.timestamp, sinceBlock: r.block, sinceLog: r.log_index });
    });
    saveSnapshot.run(snapshot.block, JSON.stringify(out));
    return { depositors: out.depositors.length, block: snapshot.block };
}
function latestDepositors() {
    const row = readSnapshot.get();
    return row ? JSON.parse(row.data) : null;
}

// ---------------------------------------------------------------- 4. The pools' minted BOLD before the batch-manager history (once)
// batchmanagers.js reads the BOLD minted to each pool (75% of the interest and upfront fees: Transfer events from the zero address) from
// its history's first 2-hour sample on (20 August 2026) and credits each mint to the first sample at or after it. Its earlier samples (from
// 25 May, for the 180-day debt bridge) carry none. For the Stability Pools section's 180 days, the mints between the first early sample and
// that history are read once and credited the same way. Per pool, nothing is stored unless the whole range was read
const BOLD = '0x6440f144b7e50d6a8439336510312d2f54beb01d', TRANSFER = ethers.id('Transfer(address,address,uint256)'), ZERO_TOPIC = '0x' + '0'.repeat(64);
const addEarlyMint = db.prepare(`UPDATE branch_samples SET sp_minted = sp_minted + ? WHERE branch = ? AND block = (SELECT MIN(block) FROM branch_samples
    WHERE branch = ? AND block >= ?)`);
const firstSample = db.prepare('SELECT MIN(block) AS b FROM branch_samples WHERE branch = ?');
const saveEarly = db.transaction((branch, mints) => {
    for (const m of mints) if (addEarlyMint.run(m.amount, branch, branch, m.block).changes !== 1) throw new Error(`no ${branch} sample at or after block ${m.block}`);
    setState.run(`sp_mints_early:${branch}`, String(mints.length));
});
async function backfillEarlyMints(pools) {
    const edge = getState.get('early_samples_to')?.value, done = Number(getState.get('early_samples')?.value || 0);
    if (!edge) return { skipped: 'no early samples' };
    const [historyFirst, historyTs] = edge.split(':').map(Number);
    if (done + 7200 < historyTs - 3600) return { skipped: 'early samples not complete yet' };   // batchmanagers.js's own test: no 2-hour step left
    let requests = 0; const out = {};
    for (const [branch, sp] of Object.entries(pools)) {
        if (getState.get(`sp_mints_early:${branch}`) != null) continue;
        const first = firstSample.get(branch)?.b;
        if (!first || first >= historyFirst) { setState.run(`sp_mints_early:${branch}`, '0'); continue; }
        const topic = `${TRANSFER}&topic0_1_opr=and&topic1=${ZERO_TOPIC}&topic1_2_opr=and&topic2=0x${sp.slice(2).padStart(64, '0')}`;
        const mints = new Map();
        for (let from = first + 1; from <= historyFirst - 1;) {
            const logs = await getLogs(BOLD, from, historyFirst - 1, topic);
            requests++;
            for (const l of logs) mints.set(`${l.transactionHash}:${parseInt(l.logIndex, 16)}`, { block: parseInt(l.blockNumber, 16), amount: num(BigInt(l.data)) });
            const full = logs.length >= FULL, last = full ? parseInt(logs[logs.length - 1].blockNumber, 16) : historyFirst - 1;
            if (full && last <= from) throw new Error(`more than ${FULL} mints in block ${from} on ${branch}`);
            from = full ? last : historyFirst;                             // a full page may stop inside a block: read it again (kept once)
            await sleep(250);
        }
        saveEarly(branch, [...mints.values()]);
        out[branch] = mints.size;
    }
    return { requests, mints: out };
}

// The pools' 2-hour samples of the last 180 days (the latest in each 2-hour step, the BOLD minted in the step summed, as batchmanagers.js
// exports them for the branch cards' yield): for 7, 30, 90 and 180 days, the BOLD paid to the depositors (minted to the pool and the change in
// what is not yet minted), the pool at the start and the yield (that BOLD over the time-weighted deposits, a year); and the yield per BOLD
// deposited, cumulative, as Liquity shares it out: each step's BOLD over the deposits at its start ([time, index]; every 6 hours over the
// last 30 days, daily before: any two points give the yield between them)
const statRows = db.prepare('SELECT branch, timestamp, sp_deposits, pending_sp_yield, sp_minted FROM branch_samples WHERE timestamp >= ? ORDER BY branch, block');
const latestSampleTime = db.prepare('SELECT MAX(timestamp) AS t FROM branch_samples');
function poolStats() {
    // 200 days back from the latest sample (the data time), so the figures depend only on the data, not on when the export runs
    const rows = statRows.all((latestSampleTime.get().t ?? Date.now()) - 200 * DAY), byBranch = new Map();
    for (const r of rows) {
        if (!byBranch.has(r.branch)) byBranch.set(r.branch, new Map());
        const steps = byBranch.get(r.branch), k = Math.floor(r.timestamp / 7200e3), prev = steps.get(k);
        steps.set(k, { t: r.timestamp, sp: r.sp_deposits, pend: r.pending_sp_yield ?? 0, minted: (prev ? prev.minted : 0) + r.sp_minted });
    }
    const stats = {}, yieldIndex = {};
    for (const [branch, steps] of byBranch) {
        const all = [...steps.values()].sort((a, b) => a.t - b.t), end = all.at(-1).t, s = all.filter(x => x.t >= end - 181 * DAY), last = s.at(-1);
        stats[branch] = {};
        for (const days of [7, 30, 90, 180]) {
            let i0 = -1; s.forEach((x, i) => { if (x.t <= end - days * DAY) i0 = i; });
            if (i0 < 0) continue;
            const paid = s.slice(i0 + 1).reduce((a, x) => a + x.minted, 0) + last.pend - s[i0].pend;
            let area = 0; for (let i = i0; i < s.length - 1; i++) area += s[i].sp * (s[i + 1].t - s[i].t);
            const span = last.t - s[i0].t;
            stats[branch][`d${days}`] = { paid: Math.round(paid), start: Math.round(s[i0].sp), yield: span && area ? R(paid / (area / span) / (span / (365 * DAY)) * 100, 2) : null };
        }
        let idx = 0; const pts = [], cut = Math.floor((end - 30 * DAY) / DAY) * DAY;   // where the 6-hour steps begin: a whole day
        s.forEach((x, i) => {
            if (i && s[i - 1].sp > 0) idx += (x.minted + x.pend - s[i - 1].pend) / s[i - 1].sp;
            // the first and the latest sample, and the latest in each step of the clock (UTC): 6 hours over the last 30 days, a day before;
            // steps fixed to the clock, so every update keeps the same points
            const step = x.t >= cut ? DAY / 4 : DAY;
            if (i === 0 || i === s.length - 1 || Math.floor(x.t / step) !== Math.floor(s[i + 1].t / step)) pts.push([Math.round(x.t / 1000), +idx.toFixed(8)]);
        });
        yieldIndex[branch] = pts;
    }
    return { stats, yieldIndex };
}

async function syncStabilityPools() {
    if (!process.env.ETHERSCAN_API_KEY) return { skipped: 'ETHERSCAN_API_KEY is not set' };
    const snapshot = latestTroveSnapshot();
    if (!snapshot) return { skipped: 'no trove snapshot yet' };
    const to = Number(getState.get('last_block')?.value);
    if (!to) return { skipped: 'redemptions not synced yet' };
    const provider = makeProvider(), pools = await poolAddresses(provider, snapshot);
    const updates = await syncDepositUpdates(pools, to);
    const earlyMints = await backfillEarlyMints(pools);
    const liquidations = await enrichLiquidations(provider, pools);
    const depositors = await snapshotDepositors(provider, pools, snapshot);
    return { updates, earlyMints, liquidations, depositors };
}

// ---------------------------------------------------------------- Exports
// The liquidations of a window, newest first, with the troves each liquidated (TroveOperation 'liquidate' in the same transaction)
const liqRows = db.prepare(`SELECT l.*, (SELECT COUNT(*) FROM trove_ops o WHERE o.tx_hash = l.tx_hash AND o.branch = l.branch AND o.operation = 'liquidate') AS troves
    FROM liquidations l WHERE l.timestamp > ? AND l.pool_at IS NOT NULL AND l.debt_offset_sp > 0 ORDER BY l.block DESC, l.log_index DESC`);
const R = (v, d = 2) => v == null ? null : +v.toFixed(d);

// A deposit through the liquidations after its last update, in order: each uses debt ÷ pool of it and pays collateral ÷ pool,
// as Liquity's running product does. Returns the steps [time, BOLD used, collateral received, Liquity's price] and what is left
function replay(after, list) {
    let dep = after; const steps = [];
    for (const l of list) {
        if (!(l.pool_at > 0) || dep <= 0) continue;
        const used = dep * l.debt_offset_sp / l.pool_at, got = dep * l.coll_sent_sp / l.pool_at;
        steps.push([l.timestamp, R(used, 4), R(got, 8), R(l.price, 2)]);
        dep -= used;
    }
    return { steps, left: dep };
}

function spExport(days = 180) {
    const snap = latestDepositors(), end = snap ? snap.ts * 1000 : Date.now();
    const rows = liqRows.all(end - days * DAY);
    const liquidations = rows.map(l => ({ ts: l.timestamp, branch: l.branch, tx: l.tx_hash, troves: l.troves, debt: R(l.debt_offset_sp), coll: R(l.coll_sent_sp, 6),
        redistributed: R(l.debt_redistributed), pool: R(l.pool_at), price: R(l.price, 2), market: l.branch === 'WETH' ? R(l.cex_eth_usd, 2) : null,
        ...(l.jit_count ? { jit: { n: l.jit_count, bold: R(l.jit_bold), coll: R(l.jit_coll, 6), list: JSON.parse(l.jit_detail || '[]') } } : {}) }));
    const { stats, yieldIndex } = poolStats();
    if (!snap) return { liquidations, stats, yieldIndex, depositors: null };
    // each depositor's pools: the deposit now, the collateral and yield to claim, the deposit after the last update, and the liquidations since
    const all = db.prepare('SELECT * FROM liquidations WHERE pool_at IS NOT NULL AND debt_offset_sp > 0 ORDER BY block, log_index').all();
    const byAddr = new Map();
    for (const d of snap.depositors) {
        const list = all.filter(l => l.branch === d.branch && (l.block > d.sinceBlock || (l.block === d.sinceBlock && l.log_index > d.sinceLog)) && l.block <= snap.block);
        const r = replay(d.after, list);
        if (!byAddr.has(d.a)) byAddr.set(d.a, []);
        byAddr.get(d.a).push({ b: d.branch, now: R(d.now, 4), coll: R(d.coll, 8), yield: R(d.yield, 4), after: R(d.after, 4), since: d.since, steps: r.steps });
    }
    return { liquidations, stats, yieldIndex, depositors: { block: snap.block, ts: snap.ts, list: [...byAddr].map(([a, pools]) => ({ a, pools })) } };
}

module.exports = { syncStabilityPools, latestDepositors, spExport, replay };

if (require.main === module) {
    syncStabilityPools().then(r => console.log('Stability pools:', JSON.stringify(r))).catch(e => { console.error(e.shortMessage || e.message); process.exit(1); });
}
