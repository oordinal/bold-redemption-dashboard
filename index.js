const express = require('express');
const cors = require('cors');
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '.env') });
const queries = require('./queries');
const { syncData, getStatus } = require('./worker');
const { snapshotTroves } = require('./troves');
const { syncTroveOps, syncLiquidations, troveOpsExport } = require('./troveops');
const { syncPoolVolume, poolVolumeExport } = require('./poolvolume');
const { syncBatchManagers, batchManagersExport } = require('./batchmanagers');
const { weekVolumes } = require('./alerts');
const { mobileData } = require('./mobile');
const { spExport, syncStabilityPools } = require('./stabilitypool');
const { realRateExport } = require('./realrate');

const SYNC_INTERVAL_MINUTES = Number(process.env.SYNC_INTERVAL_MINUTES || 5);

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/redemptions', (req, res) => {
    try {
        const limit = Math.min(Number(req.query.limit) || 5000, 50000);
        res.json(queries.redemptions(limit));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/bots', (req, res) => {
    try {
        res.json(queries.bots());
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/stats', (req, res) => {
    try {
        res.json(queries.stats());
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/addresses', (req, res) => {
    try {
        res.json(queries.addresses());
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/batches', (req, res) => {
    try {
        res.json(queries.batchRows());
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/troves', (req, res) => {
    try {
        const snapshot = queries.troves();
        if (!snapshot) return res.status(404).json({ error: 'no trove snapshot yet' });
        res.json(snapshot);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/troveops', (req, res) => {
    try {
        const data = troveOpsExport();
        if (!data) return res.status(404).json({ error: 'no trove snapshot yet' });
        res.json(data);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/pool_volume', (req, res) => {
    try {
        const data = poolVolumeExport();
        if (!data) return res.status(404).json({ error: 'pool volume not synced yet' });
        res.json(data);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/batch_managers', (req, res) => {
    try {
        const data = batchManagersExport();
        if (!data) return res.status(404).json({ error: 'batch managers not synced yet' });
        res.json(data);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// The phone page's summary, as export.js writes it to mobile.json
app.get('/api/mobile', (req, res) => {
    try {
        const troves = queries.troves();
        if (troves) { const w = weekVolumes(troves.ts * 1000); troves.weeks = { typical: w.weekVol, busiest: w.maxWeek }; }
        const { lastSyncedBlock, finishedAt } = getStatus();
        const data = mobileData({ reds: queries.redemptions(50000), troves, bm: batchManagersExport(), status: { lastSyncedBlock, generatedAt: finishedAt }, hits: queries.troveRedemptions(), flows: queries.debtFlows, debtAt: queries.debtAt, sp: spExport() });
        if (!data) return res.status(404).json({ error: 'trove snapshot or batch managers not ready yet' });
        res.json(data);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// The Stability Pools' depositors (the phone page loads them on a search or for its saved deposits)
app.get('/api/depositors', (req, res) => {
    try {
        const { depositors } = spExport();
        if (!depositors) return res.status(404).json({ error: 'no depositor snapshot yet' });
        res.json(depositors);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// The real rate, as export.js writes it to history.json and realrate.json (worked out at most once a minute)
let realRateCache = null;
function realRate() {
    if (!realRateCache || Date.now() - realRateCache.at > 60e3) { const t = queries.troves(); realRateCache = { at: Date.now(), data: t ? realRateExport(t) : null }; }
    return realRateCache.data;
}
for (const name of ['history', 'realrate']) app.get(`/api/${name}`, (req, res) => {
    try {
        const rr = realRate();
        if (!rr) return res.status(404).json({ error: 'trove snapshot not ready yet' });
        res.json(rr[name]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/trovehits', (req, res) => {
    try {
        res.json(queries.troveHits());
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/tx/:hash', (req, res) => {
    const hash = req.params.hash.toLowerCase();
    if (!/^0x[0-9a-f]{64}$/.test(hash)) return res.status(400).json({ error: 'invalid transaction hash' });
    try {
        const detail = queries.txDetail(hash);
        if (!detail.events.length) return res.status(404).json({ error: 'not a recorded redemption' });
        res.json(detail);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/status', (req, res) => {
    res.json(getStatus());
});

function startSync() {
    if (getStatus().running) return false;
    syncData()
        .catch(() => { /* logged and exposed via /api/status */ })
        // Troves tab: refreshed after every sync attempt; a failure keeps the previous snapshot
        .then(() => snapshotTroves())
        .catch(e => console.warn(`Trove snapshot not updated: ${e.shortMessage || e.message}`))
        // Borrowing record: a failure keeps the operations already stored
        .then(() => syncTroveOps())
        .catch(e => console.warn(`Trove operations not updated: ${e.message}`))
        // Liquidations (how much the Stability Pool absorbed): a failure keeps the events already stored
        .then(() => syncLiquidations())
        .catch(e => console.warn(`Liquidations not updated: ${e.message}`))
        // Stability Pools: deposits, each liquidation's details, the depositors now; a failure keeps what is stored
        .then(() => syncStabilityPools())
        .catch(e => console.warn(`Stability pools not updated: ${e.shortMessage || e.message}`))
        // Pool volume: a failure keeps the events already stored
        .then(() => syncPoolVolume())
        .catch(e => console.warn(`Pool volume not updated: ${e.message}`))
        // Batch managers and branch samples: a failure keeps what is stored
        .then(() => syncBatchManagers())
        .catch(e => console.warn(`Batch managers not updated: ${e.message}`));
    return true;
}

// The site's pages are one file, served at each page's address (as on Vercel)
app.get(['/redemptions', '/troves', '/branches', '/real-rate', '/methodology'], (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
// The phone page (phones are sent there by index.html)
app.get('/m', (req, res) => res.sendFile(path.join(__dirname, 'public', 'm.html')));

app.post('/api/sync', (req, res) => {
    const started = startSync();
    res.status(started ? 202 : 200).json({ started, status: getStatus() });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    startSync();
    setInterval(startSync, SYNC_INTERVAL_MINUTES * 60 * 1000);
});
