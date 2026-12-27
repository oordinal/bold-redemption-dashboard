"""Builds the weekly dataset release of boldbot.io from the dashboard's database.

    python release/build.py --db <database.sqlite> --out <folder> [--date YYYY-MM-DD] [--commit SHA]

1. Copies the database and adds the context tables (meta, incidents) and the curated views:
   - redemption_shown: the site's own query of the figures shown for each redemption (queries.js SHOWN), stored verbatim, so every
     figure of the release is the site's by construction;
   - redemption_results: one row per redemption with those figures under readable names;
   - redemption_branches: one row per redemption and branch, with the collateral's market price at the exchange price.
2. Runs the reference queries (release/queries/*.sql) and records their results.
3. Checks the release against the site's own figures (queries.js stats(), computed by the dashboard's code on the same database);
   a mismatch stops the build, so no release can disagree with the site.
4. Writes the files: the database (gzip), every table and view as Parquet and as CSV (zip), the trove and Stability Pool snapshots,
   the queries with their results, MANIFEST.json (row counts, results, checks, SHA-256 of every file) and the release notes.
5. Writes queries.json for the data console (data.boldbot.io): each reference query with its title. Not a release file; the release
   workflow copies it, the database and MANIFEST.json to the dataset branch, where the console reads them.

Needs Node (the dashboard's node_modules, for queries.js) and the Python package pyarrow.
"""
import argparse
import csv
import datetime as dt
import gzip
import hashlib
import io
import json
import os
import re
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

import pyarrow as pa
import pyarrow.parquet as pq

ROOT = Path(__file__).resolve().parent.parent          # the dashboard
QUERIES = Path(__file__).resolve().parent / "queries"
SCHEMA_VERSION = "1.0"
SNAPSHOT_TABLES = {"trove_snapshot", "sp_snapshot"}     # one JSON document each: published as JSON files, not as rows
INTERNAL_VIEWS = {"redemption_shown"}                   # the site's raw query: in the database, not exported separately


def site_figures(db_path):
    """The SHOWN query and the site's stats, from the dashboard's own code, on a scratch copy (db.js may add columns)."""
    with tempfile.TemporaryDirectory() as tmp:
        copy = Path(tmp) / "site.sqlite"
        shutil.copyfile(db_path, copy)
        js = "const q = require('./queries'); process.stdout.write(JSON.stringify({ shown: q.SHOWN, gross: q.GROSS_S, stats: q.stats() }))"
        out = subprocess.run(["node", "-e", js], cwd=ROOT, env={**os.environ, "DB_PATH": str(copy)}, capture_output=True, text=True, check=True)
        return json.loads(out.stdout)


def add_curated(con, site, meta):
    con.executescript("""
        DROP VIEW IF EXISTS redemption_results; DROP VIEW IF EXISTS redemption_branches; DROP VIEW IF EXISTS redemption_shown;
        DROP TABLE IF EXISTS meta; DROP TABLE IF EXISTS incidents;
        CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
        CREATE TABLE incidents (tx_hash TEXT PRIMARY KEY, incident_id TEXT, name TEXT, date TEXT, note TEXT);
    """)
    con.executemany("INSERT INTO meta VALUES (?, ?)", [(k, str(v)) for k, v in meta.items()])
    inc = json.loads((ROOT / "public" / "incidents.json").read_text())["incidents"]
    con.executemany("INSERT INTO incidents VALUES (?, ?, ?, ?, ?)",
                    [(h, i["id"], i.get("name") or i.get("title"), i["date"], i["note"]) for i in inc for h in i["txs"]])
    con.execute(f"CREATE VIEW redemption_shown AS {site['shown']}")
    con.execute(f"""
        CREATE VIEW redemption_results AS
        SELECT
            tx_hash, block, timestamp, sender, to_address AS contract_called, via_contract, branches, amount,
            market_price                                                    AS bold_price,
            spread                                                          AS discount_pct,
            CASE WHEN market_price IS NOT NULL THEN amount * (1 - market_price) END AS discount_usd,
            fee_usd, fee_pct,
            oracle_gap_s                                                    AS oracle_gap_pct,
            CASE WHEN xf IS NOT NULL THEN gap_x_usd END                     AS oracle_gap_usd,
            est_s                                                           AS estimated_gross_usd,
            {site['gross']}                                                 AS gross_profit_usd,
            net_s                                                           AS net_profit_usd,
            gas_s                                                           AS gas_usd,
            tip_s                                                           AS builder_usd,
            CASE WHEN measured_s THEN 1 ELSE 0 END                          AS measured,
            actual_status                                                   AS measurement_status,
            CASE WHEN distorted THEN 1 ELSE 0 END                           AS distorted,
            CASE WHEN tx_hash IN (SELECT tx_hash FROM incidents) THEN 1 ELSE 0 END AS exploit,
            flash_venue, bold_src_curve, bold_src_uni_v3, bold_src_uni_v4, bold_src_aero, bold_src_other, bold_src_held,
            eth_usd                                                         AS eth_onchain_usd,
            cex_eth_usd                                                     AS eth_exchange_usd,
            oracle_eth_usd
        FROM redemption_shown
    """)
    con.execute("""
        CREATE VIEW redemption_branches AS
        SELECT
            e.tx_hash, e.log_index, e.branch, e.bold_attempted, e.bold_redeemed, e.coll_sent, e.coll_fee,
            e.coll_price                                                    AS oracle_price,
            e.redemption_price,
            e.coll_market_price                                             AS market_price_onchain,
            CASE WHEN r.cex_eth_usd IS NOT NULL AND r.eth_usd IS NOT NULL AND e.coll_market_price IS NOT NULL
                 THEN e.coll_market_price * r.cex_eth_usd / r.eth_usd END   AS market_price_exchange,
            CASE WHEN r.cex_eth_usd IS NOT NULL AND r.eth_usd IS NOT NULL AND e.coll_market_price IS NOT NULL AND e.redemption_price > 0
                 THEN (e.coll_market_price * r.cex_eth_usd / r.eth_usd / e.redemption_price - 1) * 100 END AS oracle_gap_pct
        FROM redemption_events e
        JOIN redemptions r USING (tx_hash)
    """)
    con.commit()


def run_queries(con):
    results = {}
    for f in sorted(QUERIES.glob("*.sql")):
        cur = con.execute(f.read_text())
        cols = [d[0] for d in cur.description]
        results[f.stem] = [dict(zip(cols, row)) for row in cur.fetchall()]
    return results


def query_title(sql):
    """The query's title for the data console: the 'Figure:' part of its header, continuation lines included."""
    parts, on = [], False
    for line in sql.splitlines():
        if not line.startswith("--"):
            break
        body = line[2:].strip()
        label = re.match(r"([A-Z][A-Za-z ]*):\s*(.*)", body)
        if label:
            if on:
                break
            if label.group(1) == "Figure":
                on = True
                parts.append(label.group(2))
        elif on and body:
            parts.append(body)
    return " ".join(parts)


def check(results, stats, con):
    """The release must give the site's figures: compare the reference queries with queries.js stats() on the same data."""
    failures, done = [], []
    def same(name, got, want, tol):
        ok = got is not None and want is not None and abs(got - want) <= tol
        (done if ok else failures).append(f"{name}: release {got} vs site {want}")
    q3, q4, q5 = results["03_redeemers_profit"][0], results["04_average_discount_gap_fee"][0], results["05_profit_breakdown"][0]
    for k, s in (("net_profit_usd", "net_profit_usd"), ("gross_profit_usd", "gross_profit_usd"), ("gas_usd", "gas_fee_usd"), ("builder_payments_usd", "builder_tip_usd")):
        same(f"03 {k}", q3[k], stats[s], 0.01)
    same("03 redemptions", q3["redemptions"], stats["tx_count"], 0)
    for k, s in (("avg_discount_pct", "avg_spread"), ("avg_oracle_gap_pct", "avg_oracle_gap"), ("avg_fee_pct", "avg_fee")):
        same(f"04 {k}", q4[k], stats[s], 1e-9)
    for k, s in (("discount_usd", "ref_discount_usd"), ("fee_usd", "ref_fee_usd"), ("estimated_gross_usd", "ref_gross_model_usd"),
                 ("measured_gross_usd", "ref_gross_usd"), ("builder_payments_usd", "ref_tip_usd"), ("gas_usd", "ref_gas_usd"), ("net_profit_usd", "ref_net_usd")):
        same(f"05 {k}", q5[k], stats[s], 0.01)
    n = con.execute("SELECT COUNT(*) FROM redemption_results").fetchone()[0]
    same("rows redemption_results = redemptions", n, con.execute("SELECT COUNT(*) FROM redemptions").fetchone()[0], 0)
    return done, failures


def export_tables(con, out, stamp):
    names = [r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type IN ('table', 'view') ORDER BY type, name")
             if r[0] not in SNAPSHOT_TABLES | INTERNAL_VIEWS and not r[0].startswith("sqlite_")]
    counts, pq_zip, csv_zip = {}, out / f"boldbot-{stamp}-parquet.zip", out / f"boldbot-{stamp}-csv.zip"
    with zipfile.ZipFile(pq_zip, "w", zipfile.ZIP_DEFLATED) as zp, zipfile.ZipFile(csv_zip, "w", zipfile.ZIP_DEFLATED) as zc:
        for name in names:
            cur = con.execute(f'SELECT * FROM "{name}"')
            cols = [d[0] for d in cur.description]
            rows = cur.fetchall()
            counts[name] = len(rows)
            data = {c: [r[i] for r in rows] for i, c in enumerate(cols)}
            arrays = []
            for c in cols:
                vals = data[c]
                if any(isinstance(v, float) for v in vals) and all(v is None or isinstance(v, (int, float)) for v in vals):
                    vals = [None if v is None else float(v) for v in vals]    # REAL columns with whole numbers: one type
                arrays.append(pa.array(vals))
            buf = io.BytesIO()
            pq.write_table(pa.table(arrays, names=cols), buf, compression="zstd")
            zp.writestr(f"parquet/{name}.parquet", buf.getvalue())
            text = io.StringIO()
            w = csv.writer(text); w.writerow(cols); w.writerows(rows)
            zc.writestr(f"csv/{name}.csv", text.getvalue())
    return counts, [pq_zip, csv_zip]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--db", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--date", default=dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d"))
    ap.add_argument("--commit", default=os.environ.get("GITHUB_SHA", ""))
    ap.add_argument("--max-age-hours", type=float, default=None, help="stop if the data is older than this (the data updates stopped)")
    a = ap.parse_args()
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    stamp = a.date

    site = site_figures(a.db)
    work = out / f"boldbot-{stamp}.sqlite"
    shutil.copyfile(a.db, work)
    con = sqlite3.connect(work)
    con.execute("PRAGMA journal_mode = DELETE")
    taken_at, snap_block = con.execute("SELECT taken_at, block FROM trove_snapshot WHERE id = 1").fetchone()
    age_h = (dt.datetime.now(dt.timezone.utc).timestamp() * 1000 - taken_at) / 3.6e6
    if a.max_age_hours is not None and age_h > a.max_age_hours:
        print(f"The data is {age_h:.1f} hours old (limit {a.max_age_hours}): the data updates may have stopped. No release.", file=sys.stderr)
        sys.exit(1)
    last_block = con.execute("SELECT value FROM sync_state WHERE key = 'last_block'").fetchone()[0]
    first_ts, last_ts = con.execute("SELECT MIN(timestamp), MAX(timestamp) FROM redemptions").fetchone()
    commit = a.commit or subprocess.run(["git", "rev-parse", "HEAD"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    iso = lambda ms: dt.datetime.fromtimestamp(ms / 1000, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    meta = {"schema_version": SCHEMA_VERSION, "release": stamp, "as_of_ms": taken_at, "as_of": iso(taken_at), "snapshot_block": snap_block,
            "last_block": last_block, "first_redemption": iso(first_ts), "last_redemption": iso(last_ts), "code_commit": commit,
            "licence": "CC BY 4.0 (data), MIT (queries and scripts)", "source": "https://boldbot.io", "documentation": "https://docs.boldbot.io"}
    add_curated(con, site, meta)
    results = run_queries(con)
    done, failures = check(results, site["stats"], con)
    if failures:
        print("Release checks FAILED:\n  " + "\n  ".join(failures), file=sys.stderr)
        sys.exit(1)

    counts, files = export_tables(con, out, stamp)
    snaps = out / f"boldbot-{stamp}-snapshots.zip"
    with zipfile.ZipFile(snaps, "w", zipfile.ZIP_DEFLATED) as z:
        t = con.execute("SELECT taken_at, block, data FROM trove_snapshot WHERE id = 1").fetchone()
        z.writestr("troves_snapshot.json", json.dumps({"taken_at": t[0], "block": t[1], "data": json.loads(t[2])}))
        s = con.execute("SELECT block, data FROM sp_snapshot WHERE id = 1").fetchone()
        if s: z.writestr("stability_pool_snapshot.json", json.dumps({"block": s[0], "data": json.loads(s[1])}))
    qz = out / f"boldbot-{stamp}-queries.zip"
    with zipfile.ZipFile(qz, "w", zipfile.ZIP_DEFLATED) as z:
        for f in sorted(QUERIES.glob("*.sql")):
            z.write(f, f"queries/{f.name}")
            z.writestr(f"queries/expected/{f.stem}.json", json.dumps(results[f.stem], indent=1))
    (out / "queries.json").write_text(json.dumps([{"name": f.stem, "title": query_title(f.read_text()), "sql": f.read_text()}
                                                  for f in sorted(QUERIES.glob("*.sql"))]))
    con.execute("VACUUM"); con.close()
    gz = out / f"boldbot-{stamp}.sqlite.gz"
    with open(work, "rb") as src, gzip.open(gz, "wb", compresslevel=9) as dst: shutil.copyfileobj(src, dst)
    work.unlink()
    for extra in (Path(str(work) + '-shm'), Path(str(work) + '-wal')):
        if extra.exists(): extra.unlink()
    files = [gz, *files, snaps, qz]

    sha = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
    manifest = {"release": stamp, "schema_version": SCHEMA_VERSION, "data": meta, "row_counts": counts,
                "excluded_from_profit_figures": {"exploit_redemptions": len(json.loads((ROOT / "public" / "incidents.json").read_text())["incidents"][0]["txs"])},
                "checks_against_the_site": done, "reference_queries": results,
                "files": [{"name": p.name, "bytes": p.stat().st_size, "sha256": sha(p)} for p in files]}
    (out / "MANIFEST.json").write_text(json.dumps(manifest, indent=1, default=str))
    r = results["01_bold_redeemed_by_period"]
    total = next(x for x in r if x["period"] == "all time")
    (out / "RELEASE_NOTES.md").write_text(f"""The boldbot.io dataset as of {meta['as_of']} (block {last_block}).

- {total['redemptions']:,} redemptions, {total['bold_redeemed']:,.0f} BOLD, from {meta['first_redemption'][:10]} to {meta['last_redemption'][:10]}
- every table and the curated views as SQLite, Parquet and CSV; the trove and Stability Pool snapshots; the reference queries with their results
- checked against the site's own figures: {len(done)} checks passed
- code: {commit[:7]} · documentation: https://docs.boldbot.io/getting-started/download/ · data licence: CC BY 4.0

SHA-256 of every file in MANIFEST.json.
""")
    print(f"release {stamp}: {len(files)} files, {sum(p.stat().st_size for p in files) / 1e6:.1f} MB, {len(done)} checks passed")


if __name__ == "__main__":
    main()
