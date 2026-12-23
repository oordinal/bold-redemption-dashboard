// The real rate: what each trove has actually paid to borrow, beyond the interest rate it sets, for the Real rate tab and each trove's
// own Real rate section (history.json: every trove month by month; realrate.json: the troves in the snapshot over 30, 90 and 180 days
// and each batch manager's batch). Read from the database only (trove_ops, redemption_troves, redemptions, redemption_events,
// batch_events, branch_samples): no network request. Every trove ever opened is replayed forward in exact order (block, log index):
//   debt        interest (and, in a batch, the management fee) accrues at the rate in force; operations add their debt change and upfront
//               fee; a batch manager's early rate change adds the trove's share of its fee (fee × trove debt / batch debt); each redemption
//               sets the debt recorded after it. Checked against every redemption's recorded debt and today's debt (within 0.03%).
//   batches     joins and exits from the batch events of the same transaction (joinBatch / exitBatch): the manager of every stretch
//   fees        upfront fees by cause: rate changes (the owner's adjustments and batch moves; the manager's early changes, shared by debt),
//               opening and new debt, and re-borrowing: the part of a debt increase that replaces debt redeemed in the 30 days before
//               (redemptions matched oldest first); redeemed debt not borrowed again within 30 days gets an estimate (7 days of the
//               branch's average rate at the redemption), which the pages count only when chosen
//   redemptions the cost to the trove at market prices, per branch: the collateral taken below its market price, less the redemption fee the
//               trove keeps, plus the debt repaid at $1 while BOLD traded below $1. Market price: the exchanges' ETH price times the
//               collateral's on-chain price in ETH; where the on-chain ETH price strays more than 2% from the exchanges (29 Oct 2026), the
//               redeemer's measured gross profit per BOLD instead (token flows; the estimate where the flows include other trades).
//               Across all redemptions the two agree (0.30% and 0.26% of each BOLD redeemed; the gap is the redeemers' trading costs).
// Percentages are yearly rates of the recorded debt (interest not yet applied left out), so that with no other cost the real rate is the
// rate set. Troves open for less than an hour (same-block flash troves) have no history.
const fs = require('fs');
const path = require('path');
const db = require('./db');

const DAY = 864e5, YEAR = 365 * DAY, WINDOW = 30 * DAY, HOUR = 3600e3;
const r = (v, d = 0) => { const m = 10 ** d; return Math.round(v * m) / m; };
const byKey = (a, b) => a.k[0] - b.k[0] || a.k[1] - b.k[1];
// the last value at or before t in a series sorted by time ([[t...], [v...]])
const atTime = (series, t) => { const [ts, vs] = series; let lo = 0, hi = ts.length; while (lo < hi) { const m = (lo + hi) >> 1; if (ts[m] <= t) lo = m + 1; else hi = m; } return vs[Math.max(lo - 1, 0)]; };

function incidentTxs() {
    try { return new Set(JSON.parse(fs.readFileSync(path.join(__dirname, 'public', 'incidents.json'), 'utf8')).incidents.flatMap(i => i.txs).map(t => t.toLowerCase())); }
    catch { return new Set(); }
}

// snap: the trove snapshot (queries.troves()); returns { history, realrate } or null without one
function realRateExport(snap) {
    if (!snap?.troves?.length) return null;
    const END = snap.ts * 1000, names = Object.fromEntries(snap.branches.map(b => [b.index, b.name])), index = Object.fromEntries(snap.branches.map(b => [b.name, b.index]));
    const inc = incidentTxs();
    const avg = {};
    for (const x of db.prepare('SELECT branch, timestamp, avg_rate FROM branch_samples WHERE avg_rate IS NOT NULL ORDER BY timestamp').all()) {
        const s = avg[x.branch] ||= [[], []]; s[0].push(x.timestamp); s[1].push(x.avg_rate);
    }
    const avgAt = (br, t) => avg[br] ? atTime(avg[br], t) : 0;
    // ---- the cost of each redemption: the redeemer's measured profit per BOLD, and the three parts at market prices per branch
    const cost = new Map();
    for (const x of db.prepare('SELECT tx_hash, amount, actual_gross_usd, gross_profit_usd FROM redemptions').all()) {
        if (!x.amount || inc.has(x.tx_hash.toLowerCase())) continue;
        const act = x.actual_gross_usd, est = x.gross_profit_usd;
        const g = act != null && est != null && act / x.amount > Math.max(est / x.amount, 0) + 0.01 ? est : act ?? est;   // other trades in the transaction
        cost.set(x.tx_hash, (g || 0) / x.amount);
    }
    const parts = new Map(), exploitCost = new Map();
    for (const x of db.prepare(`SELECT e.tx_hash, e.branch, SUM(e.bold_redeemed) AS bold, SUM(e.coll_sent) AS cs, SUM(e.coll_fee) AS cf, MAX(e.redemption_price) AS po,
            MAX(e.coll_market_price) AS cm, r.eth_usd AS eu, r.cex_eth_usd AS cex, r.market_price AS pb
            FROM redemption_events e JOIN redemptions r USING (tx_hash) GROUP BY e.tx_hash, e.branch`).all()) {
        const key = `${x.tx_hash}|${x.branch}`;
        if (inc.has(x.tx_hash.toLowerCase()) && x.bold && x.cm) exploitCost.set(key, (x.cs * x.cm * (x.cex && x.eu ? x.cex / x.eu : 1) - x.bold * (x.pb || 1)) / x.bold);
        if (!(x.bold && x.cm && x.eu && x.cex && x.pb && x.po && (x.cs + x.cf)) || Math.abs(x.eu / x.cex - 1) > 0.02) continue;
        const f = x.cf / (x.cs + x.cf);
        parts.set(key, [(1 - f) * (x.cm * x.cex / x.eu / x.po - 1), f, 1 - x.pb]);
    }
    // ---- events
    const ops = new Map(), reds = new Map(), bev = new Map(), joins = new Map();
    const push = (m, k, v) => { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]); };
    for (const x of db.prepare('SELECT block, log_index, timestamp, branch, manager, operation, debt, interest_rate, management_fee, upfront_fee, tx_hash FROM batch_events').all()) {
        const man = x.manager.toLowerCase();
        push(bev, `${x.branch}|${man}`, { k: [x.block, x.log_index], ts: x.timestamp, kind: 'batch', op: x.operation, rate: x.interest_rate, fee: x.management_fee || 0, up: x.upfront_fee || 0, bdebt: x.debt || 0, man });
        if (x.operation === 'joinBatch' || x.operation === 'exitBatch') push(joins, `${x.tx_hash}|${x.branch}`, { li: x.log_index, op: x.operation, man });
    }
    for (const x of db.prepare('SELECT block, log_index, timestamp, branch, trove_id, operation, interest_rate, debt_change, upfront_fee, tx_hash FROM trove_ops').all()) {
        let man = null;
        if (x.operation === 'openTroveAndJoinBatch' || x.operation === 'setInterestBatchManager') {
            const js = (joins.get(`${x.tx_hash}|${x.branch}`) || []).filter(j => j.op === 'joinBatch');
            if (js.length) man = js.reduce((a, j) => Math.abs(j.li - x.log_index) < Math.abs(a.li - x.log_index) ? j : a).man;
        }
        push(ops, `${x.branch}|${x.trove_id.toLowerCase()}`, { k: [x.block, x.log_index], ts: x.timestamp, kind: 'op', op: x.operation, rate: x.interest_rate, dchg: x.debt_change || 0, up: x.upfront_fee || 0, man });
    }
    for (const x of db.prepare('SELECT r.block, t.log_index, r.timestamp, t.branch, t.trove_id, t.debt_redeemed, t.debt_after, t.tx_hash FROM redemption_troves t JOIN redemptions r USING (tx_hash)').all())
        push(reds, `${x.branch}|${x.trove_id.toLowerCase()}`, { k: [x.block, x.log_index], ts: x.timestamp, kind: 'red', dr: x.debt_redeemed, da: x.debt_after, tx: x.tx_hash });
    const status = new Map(snap.troves.map(t => [`${names[t.branch]}|${t.id.toLowerCase()}`, t]));

    // ---- each trove replayed
    function replay(br, o, rd0) {
        const mans = new Set(o.map(e => e.man).filter(Boolean));
        const ev = [...o, ...rd0, ...[...mans].flatMap(m => bev.get(`${br}|${m}`) || [])].sort(byKey);
        const segs = [], fees = [], rd = [], paid = [], est = [];
        let d = 0, last = null, man = null, own = 0, opened = null, closed = null; const brs = new Map(), queue = [];
        const rates = () => man ? (brs.get(man) || [0, 0]) : [own, 0];
        const estOf = q => [q[0], q[1] * avgAt(br, q[0]) / 100 * 7 / 365, q[1], q[2]];
        const accrue = ts => {
            if (last != null && opened != null && closed == null && ts > last) { const [rt, f] = rates(); segs.push([last, ts, d, rt, f, man]); d *= 1 + (rt + f) / 100 * (ts - last) / YEAR; }
        };
        for (const e of ev) {
            if (e.kind === 'batch') {
                accrue(e.ts); if (opened != null) last = e.ts;
                brs.set(e.man, [e.rate, e.fee]);
                if (e.op === 'setBatchManagerAnnualInterestRate' && e.up > 0 && man === e.man && e.bdebt > 0 && closed == null && opened != null) {
                    const share = e.up * d / e.bdebt; d += share; fees.push([e.ts, 'batchrate', share, e.man]);
                }
                continue;
            }
            accrue(e.ts); last = e.ts;
            if (e.kind === 'op') {
                const { op, rate, dchg, up } = e;
                if (op === 'openTrove' || op === 'openTroveAndJoinBatch') { opened = opened ?? e.ts; closed = null; }
                if (op === 'openTroveAndJoinBatch' || op === 'setInterestBatchManager') man = e.man;
                else if (op === 'removeFromBatch' || op === 'openTrove') man = null;
                if (rate != null && man == null) own = rate;
                d += dchg + up;
                if (op === 'openTrove' || op === 'openTroveAndJoinBatch') fees.push([e.ts, 'open', up, man]);
                else if (op === 'adjustTroveInterestRate' || op === 'setInterestBatchManager' || op === 'removeFromBatch') { if (up) fees.push([e.ts, 'rate', up, man]); }
                else if (op === 'adjustTrove' && dchg > 0 && up > 0) {
                    while (queue.length && e.ts - queue[0][0] > WINDOW) est.push(estOf(queue.shift()));
                    let left = dchg, took = 0;
                    while (left > 1e-9 && queue.length) {
                        const t = Math.min(left, queue[0][1]); queue[0][1] -= t; left -= t; took += t;
                        if (queue[0][1] <= 1e-9) queue.shift();
                    }
                    if (took > 0) paid.push([e.ts, up * took / dchg, took, man]);
                    if (took < dchg) fees.push([e.ts, 'new', up * (dchg - took) / dchg, man]);
                } else if (up) fees.push([e.ts, 'new', up, man]);
                if (op === 'closeTrove' || op === 'liquidate') { closed = e.ts; d = 0; }
            } else {
                const key = `${e.tx}|${br}`, ex = inc.has(e.tx.toLowerCase()), pt = parts.get(key);
                // at market prices on this branch (the three parts); where the price reference was unreliable, the redeemer's measured profit per BOLD
                const cst = pt ? pt[0] - pt[1] + pt[2] : ex ? exploitCost.get(key) || 0 : cost.get(e.tx) || 0;
                rd.push([e.ts, e.dr, e.dr * cst, e.tx, ex, man, pt ? e.dr * pt[0] : 0, pt ? e.dr * pt[1] : 0, pt ? e.dr * pt[2] : 0, pt ? e.dr : 0]);
                queue.push([e.ts, e.dr, man]);
                if (e.da != null) d = e.da;
            }
        }
        if (opened != null && closed == null && last != null && END > last) { const [rt, f] = rates(); segs.push([last, END, d, rt, f, man]); d *= 1 + (rt + f) / 100 * (END - last) / YEAR; }
        for (const q of queue) est.push(estOf(q));   // still within 30 days: not borrowed again (yet)
        return { segs, fees, rd, paid, est, opened, closed, d };
    }
    // ---- sums over a stretch of time (A, B]; the opening itself when the stretch starts there (its fee belongs to the first month)
    function agg(R, A, B) {
        // an open trove's stretch ends at the snapshot (the current month is counted up to now, not to its end)
        const a0 = Math.max(A, R.opened ?? B), b0 = Math.min(B, R.closed ?? END);
        if (b0 - a0 < HOUR) return null;
        let w = 0, ri = 0, fi = 0, rw = 0, fw = 0;
        for (const [t0, t1, d0, rt, f] of R.segs) {
            const a = Math.max(t0, a0), b = Math.min(t1, b0);
            if (b <= a) continue;
            const dt = d0 * (b - a);   // the recorded debt, on which interest accrues
            w += dt; rw += rt * dt; fw += f * dt; ri += d0 * rt / 100 * (b - a) / YEAR; fi += d0 * f / 100 * (b - a) / YEAR;
        }
        if (w <= 0) return null;
        const inn = ts => (a0 < ts || (ts === a0 && a0 === R.opened)) && ts <= b0;
        const sum = (xs, i, keep = () => true) => xs.reduce((s, x) => s + (inn(x[0]) && keep(x) ? x[i] : 0), 0);
        const fs_ = kind => sum(R.fees, 2, x => x[1] === kind), rdw = R.rd.filter(x => inn(x[0]));
        return { days: (b0 - a0) / DAY, w, rateW: rw, feeW: fw, interest: ri, mfee: fi, rateOwn: fs_('rate'), rateBatch: fs_('batchrate'),
            batchEarly: R.fees.filter(x => x[1] === 'batchrate' && inn(x[0])).length, borrow: fs_('open') + fs_('new'),
            paid: sum(R.paid, 1), reborrowed: sum(R.paid, 2), est: sum(R.est, 1), notReborrowed: sum(R.est, 2),
            redeemed: rdw.reduce((s, x) => s + x[1], 0), redemptions: new Set(rdw.map(x => x[3])).size, lost: rdw.reduce((s, x) => s + x[2], 0),
            exploit: rdw.reduce((s, x) => s + (x[4] ? x[1] : 0), 0), gap: rdw.reduce((s, x) => s + x[6], 0), feeKept: rdw.reduce((s, x) => s + x[7], 0),
            peg: rdw.reduce((s, x) => s + x[8], 0), priced: rdw.reduce((s, x) => s + x[9], 0) };
    }
    const R = new Map();
    for (const key of new Set([...ops.keys(), ...reds.keys()])) {
        const br = key.split('|')[0];
        if (br in index) R.set(key, replay(br, ops.get(key) || [], reds.get(key) || []));
    }

    // ---- history: every trove, month by month (UTC months)
    const history = {};
    for (const [key, R1] of R) {
        if (R1.opened == null) continue;
        const [br, id] = key.split('|'), stop = R1.closed ?? END, ms = [];
        const o = new Date(R1.opened); let y = o.getUTCFullYear(), mo = o.getUTCMonth(), carry = null;
        while (Date.UTC(y, mo, 1) < stop) {
            const A = Date.UTC(y, mo, 1), B = Date.UTC(y, mo + 1, 1), x = agg(R1, carry ?? A, B);
            carry = null;
            // a trove opened less than an hour before a month's end: that time (and its opening fee) joins the next month
            if (!x && !ms.length && R1.opened >= A && stop > B) carry = A;
            if (x) ms.push([`${y}-${String(mo + 1).padStart(2, '0')}`, r(x.days, 2), r(x.w / (x.days * DAY)), r(x.rateW / x.w, 3), r(x.feeW / x.w, 3), r(x.interest, 2), r(x.mfee, 2),
                r(x.rateOwn, 2), r(x.rateBatch, 2), x.batchEarly, r(x.borrow, 2), r(x.paid, 2), r(x.reborrowed, 2), r(x.est, 2), r(x.notReborrowed, 2),
                r(x.redeemed, 2), x.redemptions, r(x.lost, 2), r(x.exploit, 2), r(x.gap, 2), r(x.feeKept, 2), r(x.peg, 2), r(x.priced, 2)]);
            if (++mo === 12) { mo = 0; y++; }
        }
        if (!ms.length) continue;
        const st = status.get(key);
        history[`${index[br]}:${id}`] = { opened: R1.opened, closed: R1.closed, status: st && st.status === 4 ? 'zombie' : R1.closed == null ? 'open' : 'closed', m: ms };
    }

    // ---- the troves in the snapshot over 30, 90 and 180 days
    const troves = {}, pct = (x, v) => r(v / (x.w / YEAR) * 100, 3);
    for (const t of snap.troves) {
        if (t.status !== 1 && t.status !== 4) continue;
        const R1 = R.get(`${names[t.branch]}|${t.id.toLowerCase()}`); if (!R1) continue;
        const out = {};
        for (const days of [30, 90, 180]) {
            const x = agg(R1, END - days * DAY, END); if (!x) continue;
            out[`d${days}`] = { days: r(x.days, 1), debt: r(x.w / (x.days * DAY)), rate: r(x.rateW / x.w, 3), fee: r(x.feeW / x.w, 3),
                upfront: pct(x, x.rateOwn + x.rateBatch), upfrontBold: r(x.rateOwn + x.rateBatch, 2), upfrontOwn: r(x.rateOwn, 2), upfrontBatch: r(x.rateBatch, 2), batchEarly: x.batchEarly,
                borrow: pct(x, x.borrow), borrowBold: r(x.borrow, 2),
                reborrowPaid: pct(x, x.paid), reborrowPaidBold: r(x.paid, 2), reborrowEst: pct(x, x.est), reborrowEstBold: r(x.est, 2),
                reborrow: pct(x, x.paid + x.est), reborrowBold: r(x.paid + x.est, 2), reborrowed: r(x.reborrowed, 2), notReborrowed: r(x.notReborrowed, 2),
                redemptions: x.redemptions, redeemed: r(x.redeemed, 2), lost: pct(x, x.lost), lostBold: r(x.lost, 2), exploit: r(x.exploit, 2),
                interestBold: r(x.interest, 2), mgmtFeeBold: r(x.mfee, 2), gapBold: r(x.gap, 2), feeKeptBold: r(x.feeKept, 2), pegBold: r(x.peg, 2), pricedRedeemed: r(x.priced, 2) };
        }
        if (Object.keys(out).length) troves[`${t.branch}:${t.id}`] = out;
    }

    // ---- each batch over 30, 90 and 180 days (or since it registered), as paid by a trove that stayed in it the whole time: its rate and
    // management fee averaged over time (every 6 hours), and each early rate change's upfront fee as a share of the batch's debt when it
    // was charged (the share every trove of the batch paid), as yearly rates. Joining or leaving troves do not move these, only the
    // manager's choices. Also the batch's totals in BOLD (interest and management fee from the debt every 6 hours, upfront fees), and its
    // troves' re-borrowing (paid and estimated) and cost of redemptions while in the batch
    const managers = {};
    for (const [bkey, es0] of bev) {
        const [br, man] = bkey.split('|'), es = [...es0].sort(byKey), ets = es.map(e => e.ts), res = {};
        if (!(br in index)) continue;
        for (const days of [30, 90, 180]) {
            const t0 = Math.max(END - days * DAY, es[0].ts), span = END - t0;
            if (span < 2 * DAY) continue;
            const n = Math.max(Math.floor(span / (6 * HOUR)), 1); let ds = 0, rs = 0, fsum = 0, nv = 0, rt = 0, ft = 0;
            for (let k = 0; k < n; k++) {
                const tt = t0 + span * (k + 0.5) / n;
                let lo = 0, hi = ets.length; while (lo < hi) { const m = (lo + hi) >> 1; if (ets[m] <= tt) lo = m + 1; else hi = m; }
                if (lo === 0) continue;
                const e = es[lo - 1]; ds += e.bdebt; rs += e.rate * e.bdebt; fsum += e.fee * e.bdebt; nv++; rt += e.rate; ft += e.fee;
            }
            if (ds <= 0) continue;
            const ad = ds / n, yrs = span / YEAR, base = ad * yrs / 100;
            const up = es.reduce((s, e) => s + (t0 < e.ts && e.ts <= END ? e.up : 0), 0), early = es.filter(e => t0 < e.ts && e.ts <= END && e.up > 0).length;
            // each fee per BOLD of the batch's debt before it (the event's debt includes the fee)
            const upShare = es.reduce((s, e) => s + (t0 < e.ts && e.ts <= END && e.up > 0 && e.bdebt - e.up > 0 ? e.up / (e.bdebt - e.up) : 0), 0);
            let paid = 0, est = 0, lost = 0, red = 0;
            const A = END - days * DAY;
            for (const [k2, R1] of R) {
                if (!k2.startsWith(br + '|')) continue;
                for (const x of R1.paid) if (A < x[0] && x[0] <= END && x[3] === man) paid += x[1];
                for (const x of R1.est) if (A < x[0] && x[0] <= END && x[3] === man) est += x[1];
                for (const x of R1.rd) if (A < x[0] && x[0] <= END && x[5] === man) { lost += x[2]; red += x[1]; }
            }
            res[`d${days}`] = { days: r(span / DAY, 1), debt: r(ad), rate: r(rt / nv, 3), fee: r(ft / nv, 3), upfront: r(upShare / yrs * 100, 3), upfrontBold: r(up), early,
                interestBold: r(rs / n * yrs / 100, 2), mgmtFeeBold: r(fsum / n * yrs / 100, 2),
                reborrowPaid: r(paid / base, 3), reborrowPaidBold: r(paid, 2), reborrowEst: r(est / base, 3), reborrowEstBold: r(est, 2),
                reborrow: r((paid + est) / base, 3), reborrowBold: r(paid + est, 2), lost: r(lost / base, 3), lostBold: r(lost, 2), redeemed: r(red, 2) };
        }
        if (Object.keys(res).length) managers[`${br}:${man}`] = res;
    }
    const cols = ['month', 'days', 'debt', 'rate', 'fee', 'interest', 'mgmtFee', 'rateChangeOwn', 'rateChangeBatch', 'batchEarly', 'borrowFees', 'reborrowPaid', 'reborrowed',
        'reborrowEst', 'notReborrowed', 'redeemed', 'redemptions', 'lost', 'exploit', 'gapBold', 'feeKeptBold', 'pegBold', 'pricedRedeemed'];
    return { history: { end: END, window: 30, cols, troves: history }, realrate: { end: END, troves, managers } };
}

module.exports = { realRateExport };
