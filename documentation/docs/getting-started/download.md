# Downloading the data

!!! info "First release: Monday 28 December 2026"
    The release automation is in place; the first release is published on Monday 28 December 2026. Until then this page describes what
    each release contains.

## Where

The dataset is published as **weekly releases**, every **Monday**, on the *Releases* page of the site's repository:
[github.com/oordinal/bold-redemption-dashboard/releases](https://github.com/oordinal/bold-redemption-dashboard/releases). Each
release is named by its date (for example `2026-12-28`), is a complete copy of the dataset up to its data time, and never changes after
publication.

To query the latest release without downloading anything, use the [data console](querying.md#in-the-browser) at
[data.boldbot.io](https://data.boldbot.io).

## What a release contains

| File | Content |
|---|---|
| `boldbot-<date>.sqlite.gz` | the whole database, one file (SQLite 3, gzip-compressed): every table, the curated views and the context tables |
| `boldbot-<date>-parquet.zip` | `parquet/<table>.parquet`: every table and curated view as Parquet |
| `boldbot-<date>-csv.zip` | `csv/<table>.csv`: every table and curated view as CSV, with a header row |
| `boldbot-<date>-snapshots.zip` | `troves_snapshot.json` (every open and zombie trove, the branches and the batch managers) and `stability_pool_snapshot.json` (every depositor), read at one block |
| `boldbot-<date>-queries.zip` | `queries/*.sql`, the [reference queries](../queries/index.md), and `queries/expected/*.json`, their results on this release |
| `MANIFEST.json` | the data time and blocks, the code commit, the row count of every table and view, the reference queries' results, the checks against the site's figures, and the size and SHA-256 of every file |

The trove and Stability Pool snapshots are not repeated in the Parquet and CSV files: they are JSON documents, published as such.

## How a release is checked

Before a release is published, its figures are compared with the site's own: the reference queries for net and gross profit, gas,
builder payments, the average discount, oracle gap and fee, and the profit breakdown must equal what the site's code computes on the
same data. If any check fails, or if the data is more than 24 hours old (the data updates stopped), nothing is published. The checks
and their results are listed in `MANIFEST.json`.

## Verifying a download

Each file's SHA-256 checksum is listed in `MANIFEST.json`. Compare it with the checksum of your copy:

```bash
shasum -a 256 boldbot-2026-12-28.sqlite.gz        # macOS
sha256sum boldbot-2026-12-28.sqlite.gz            # Linux
```

## The latest data between releases

The site's own files are refreshed every 10 minutes (see [Storage and publication](../pipeline/storage.md)), including the database
itself (`database.sqlite` on the repository's `data` branch). Those files are the site's working copy: they carry no curated views and
can change without notice. For analysis, use a release.
