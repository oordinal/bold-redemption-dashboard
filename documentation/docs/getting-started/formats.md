# Formats

Every release offers the same data in three formats. They contain identical rows; the appropriate format depends on the tool used
for the analysis.

| Format | Best for | Notes |
|---|---|---|
| **SQLite** | SQL, the reference queries, the curated views | one file with every table and view; the views exist only here |
| **Parquet** | Python (pandas, Polars), R, DuckDB, data warehouses | typed columns, compact (zstd); curated views exported as tables; in `boldbot-<date>-parquet.zip` |
| **CSV** | spreadsheets, any tool | one file per table with a header row, in `boldbot-<date>-csv.zip`; large tables are best opened with a database tool rather than a spreadsheet |

## Types

| Content | SQLite | Parquet | CSV |
|---|---|---|---|
| amounts, prices, percentages | `REAL` | `double` | decimal number |
| blocks, timestamps, counts | `INTEGER` | `int64` | integer |
| hashes, addresses, IDs, names | `TEXT` | `string` | text |
| flags (`via_contract`, `is_contract`) | `INTEGER` 0/1 | `int64` 0/1 | 0/1 |
| JSON documents (`jit_detail`, snapshots) | `TEXT` | `string` | quoted text |

Timestamps stay in milliseconds in every format, so values match across them. To read them as dates:

```sql
-- SQLite
SELECT datetime(timestamp / 1000, 'unixepoch') FROM redemptions;
```

```python
# pandas
df["time"] = pd.to_datetime(df["timestamp"], unit="ms", utc=True)
```
