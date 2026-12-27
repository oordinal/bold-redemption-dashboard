# Querying the data

Four ways to start, from the simplest.

## In the browser

The [data console](https://data.boldbot.io) opens the latest release in your browser, with nothing to install: write SQL against
the raw tables and the curated views, start from the reference queries, and download any result as CSV. The database (about 10 MB,
compressed) is downloaded once, when you press *Load the dataset*, and the queries run on your device with SQLite compiled to
WebAssembly; nothing you type is sent anywhere. The console opens with the first release, on Monday 28 December 2026.

## SQLite

Uncompress the database and open it with the `sqlite3` command-line tool (included with macOS and most Linux systems) or any
SQLite viewer, such as DB Browser for SQLite.

```bash
gunzip boldbot.sqlite.gz
sqlite3 boldbot.sqlite
```

BOLD redeemed over the last 30 days of the release, with the number of redemptions and of distinct senders:

```sql
SELECT COUNT(*)               AS redemptions,
       ROUND(SUM(amount))     AS bold_redeemed,
       COUNT(DISTINCT sender) AS senders
FROM redemptions
WHERE timestamp > (SELECT MAX(timestamp) FROM redemptions) - 30 * 86400000;
```

!!! note
    Periods on the site are counted back from the data time. In a release, use the data time in the `meta` table (key `as_of_ms`), as the
    reference queries do; the query above uses the last redemption instead, for brevity.

## DuckDB

DuckDB reads Parquet files directly, without loading them first:

```sql
SELECT branch, ROUND(SUM(bold_redeemed)) AS bold
FROM 'parquet/redemption_events.parquet'
GROUP BY branch
ORDER BY bold DESC;
```

## Python

```python
import pandas as pd

reds = pd.read_parquet("parquet/redemptions.parquet")
reds["time"] = pd.to_datetime(reds["timestamp"], unit="ms", utc=True)
weekly = reds.set_index("time")["amount"].resample("W-MON", label="left", closed="left").sum()
```

## Next

- [Reference queries](../queries/index.md): one query per figure of the site, with expected results.
- [Raw tables](../data/raw-tables.md): every column, its unit and its source.
