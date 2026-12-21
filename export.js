// Syncs new redemptions, then writes the dashboard data as static JSON for hosting
// without a server (GitHub Actions publishes it to the `data` branch; see README).
//   node export.js [outDir]
const fs = require('fs');
const path = require('path');

const db = require('./db');
const queries = require('./queries');
const { syncData, getStatus } = require('./worker');
const { snapshotTroves } = require('./troves');
const { syncTroveOps, syncLiquidations, troveOpsExport } = require('./troveops');
const { syncPoolVolume, poolVolumeExport } = require('./poolvolume');
const { syncBatchManagers, batchManagersExport } = require('./batchmanagers');
const { runAlerts, runDigests, runDepositAlerts, weekVolumes } = require('./alerts');
const { mobileData } = require('./mobile');
const { syncStabilityPools, spExport } = require('./stabilitypool');
const { realRateExport } = require('./realrate');

const outDir = path.resolve(process.argv[2] || 'out');

async function main() {
    await syncData();
    // Troves tab: a failed snapshot keeps the previous one (and never affects the redemption data)
    try {
        await snapshotTroves();
    } catch (e) {
        console.warn(`Trove snapshot not updated: ${e.shortMessage || e.message}`);
    }
    // Borrowing record of each trove (Etherscan): a failure keeps the operations already stored
    try {
        const r = await syncTroveOps();
        console.log(`Trove operations: ${JSON.stringify(r)}`);
    } catch (e) {
        console.warn(`Trove operations not updated: ${e.message}`);
    }
    // Liquidations (Etherscan): how much of each the Stability Pool absorbed, for the phone page's debt bridge; a failure keeps what is stored
    try {
        const r = await syncLiquidations();
        console.log(`Liquidations: ${JSON.stringify(r)}`);
    } catch (e) {
        console.warn(`Liquidations not updated: ${e.message}`);
    }
    // The Stability Pools: deposit history (Etherscan), each liquidation's pool size, price and just-in-time deposits (its transaction),
    // and every depositor now (contract reads), for the phone page's Stability Pools section and the depositors' alerts; a failure keeps what is stored
    try {
        const r = await syncStabilityPools();
        console.log(`Stability pools: ${JSON.stringify(r)}`);
    } catch (e) {
        console.warn(`Stability pools not updated: ${e.shortMessage || e.message}`);
    }
    // BOLD bought from the four pools (Etherscan), for the pool volume cards: a failure keeps the events already stored
    try {
        const r = await syncPoolVolume();
        console.log(`Pool volume: ${JSON.stringify(r)}`);
    } catch (e) {
        console.warn(`Pool volume not updated: ${e.message}`);
    }
    // Batch managers' events and the branch samples, for the Batch Manager monitor and Branch trends: a failure keeps what is stored
    try {
        const r = await syncBatchManagers();
        console.log(`Batch managers: ${JSON.stringify(r)}`);
    } catch (e) {
        console.warn(`Batch managers not updated: ${e.message}`);
    }
    // Telegram alerts for the watched troves (does nothing without the Upstash and Telegram settings; never stops the export)
    try {
        const r = await runAlerts();
        console.log(`Telegram alerts: ${JSON.stringify(r)}`);
    } catch (e) {
        console.warn(`Telegram alerts not sent: ${e.message}`);
    }
    // Telegram alerts for the followed Stability Pool depositors (liquidations that used their deposits); the same conditions
    try {
        const r = await runDepositAlerts();
        console.log(`Telegram deposit alerts: ${JSON.stringify(r)}`);
    } catch (e) {
        console.warn(`Telegram deposit alerts not sent: ${e.message}`);
    }
    // Telegram summaries (/digest), due at 08:00 UTC; the same conditions as the alerts
    try {
        const r = await runDigests();
        console.log(`Telegram summaries: ${JSON.stringify(r)}`);
    } catch (e) {
        console.warn(`Telegram summaries not sent: ${e.message}`);
    }

    fs.mkdirSync(outDir, { recursive: true });
    const write = (name, data) => fs.writeFileSync(path.join(outDir, name), JSON.stringify(data));
    const { lastSyncedBlock, finishedAt } = getStatus();
    const reds = queries.redemptions(50000);
    write('redemptions.json', reds);
    write('bots.json', queries.bots());
    write('stats.json', queries.stats());
    write('batches.json', queries.batchRows());
    write('addresses.json', queries.addresses());
    const troves = queries.troves();
    if (troves) {
        // the typical and busiest week of redemptions at the snapshot, so the bot's /status and /safe use the alerts' figures
        const w = weekVolumes(troves.ts * 1000);
        troves.weeks = { typical: w.weekVol, busiest: w.maxWeek };
        write('troves.json', troves);
    }
    write('trovehits.json', queries.troveHits());
    // The real rate of each trove, for the Real rate tab and each trove's own section: every trove month by month (history.json), the troves
    // in the snapshot over 30, 90 and 180 days and each batch (realrate.json); from the database only, and a failure never stops the export
    try {
        const rr = troves && realRateExport(troves);
        if (rr) { write('history.json', rr.history); write('realrate.json', rr.realrate); }
    } catch (e) {
        console.warn(`Real rate data not written: ${e.message}`);
    }
    const ops = troveOpsExport();
    if (ops) write('troveops.json', ops);
    const pools = poolVolumeExport();
    if (pools) write('pool_volume.json', pools);
    const managers = batchManagersExport();
    if (managers) write('batch_managers.json', managers);
    write('status.json', { running: false, lastSyncedBlock, generatedAt: finishedAt, lastError: null });
    // The phone page's summary (public/m.html), from the files above; a failure never stops the export (this update then publishes
    // no mobile.json, and the phone page sends its visitors to the desktop page until the next one)
    // The Stability Pools: the liquidations go into mobile.json, the depositors into their own file (loaded by the phone page on a search)
    let sp = null;
    try {
        sp = spExport();
        if (sp.depositors) write('depositors.json', sp.depositors);
    } catch (e) {
        console.warn(`Stability Pool data not written: ${e.message}`);
    }
    try {
        const mobile = mobileData({ reds, troves, bm: managers, status: { lastSyncedBlock, generatedAt: finishedAt }, hits: queries.troveRedemptions(), flows: queries.debtFlows, debtAt: queries.debtAt, sp });
        if (mobile) write('mobile.json', mobile);
    } catch (e) {
        console.warn(`Phone page data not written: ${e.message}`);
    }
    // One file per redemption transaction, loaded by the page when a feed row is expanded
    fs.mkdirSync(path.join(outDir, 'tx'), { recursive: true });
    const details = queries.allTxDetails();
    for (const [hash, detail] of details) write(path.join('tx', `${hash}.json`), detail);

    // Fold the WAL into the main file so database.sqlite alone carries the full state
    db.pragma('wal_checkpoint(TRUNCATE)');
    db.close();
    fs.copyFileSync(path.join(__dirname, 'database.sqlite'), path.join(outDir, 'database.sqlite'));
    console.log(`Exported to ${outDir} (block ${lastSyncedBlock}, ${details.length} transaction files)`);
}

main().catch(e => {
    console.error(e);
    process.exit(1);
});
