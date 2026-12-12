const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

// DB_PATH points the scripts at another copy of the database (tests); the default is database.sqlite next to this file
const db = new Database(process.env.DB_PATH || path.join(__dirname, 'database.sqlite'));
db.pragma('journal_mode = WAL');

// Rebuild when the stored schema predates schema.sql (including the original mock-data
// tables); every row is derived from chain data and is re-synced from scratch
const cols = db.prepare('PRAGMA table_info(redemptions)').all();
if (cols.length && !cols.some(c => c.name === 'net_profit_usd')) {
    db.exec(`DROP TABLE IF EXISTS redemptions; DROP TABLE IF EXISTS redemption_events;
             DROP TABLE IF EXISTS bots; DROP TABLE IF EXISTS sync_state;`);
}

db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

// Columns added after the first release: CREATE TABLE IF NOT EXISTS leaves existing tables as they are
const have = new Set(db.prepare('PRAGMA table_info(redemptions)').all().map(c => c.name));
for (const [name, type] of [['flash_venue', 'TEXT'], ['bold_src_curve', 'REAL'], ['bold_src_uni_v3', 'REAL'],
    ['bold_src_uni_v4', 'REAL'], ['bold_src_aero', 'REAL'], ['price_aero', 'REAL'], ['bold_src_other', 'REAL'], ['bold_src_held', 'REAL'],
    ['oracle_eth_usd', 'REAL'], ['actual_net_usd', 'REAL'], ['actual_gross_usd', 'REAL'], ['actual_status', 'TEXT'],
    ['cex_eth_usd', 'REAL']]) {
    if (!have.has(name)) db.exec(`ALTER TABLE redemptions ADD COLUMN ${name} ${type}`);
}

// The liquidations' details read from each transaction (stabilitypool.js), added after the table's first release
const haveLiq = new Set(db.prepare('PRAGMA table_info(liquidations)').all().map(c => c.name));
for (const [name, type] of [['price', 'REAL'], ['pool_at', 'REAL'], ['jit_count', 'INTEGER'], ['jit_bold', 'REAL'], ['jit_coll', 'REAL'], ['jit_detail', 'TEXT'], ['cex_eth_usd', 'REAL']]) {
    if (!haveLiq.has(name)) db.exec(`ALTER TABLE liquidations ADD COLUMN ${name} ${type}`);
}

module.exports = db;
