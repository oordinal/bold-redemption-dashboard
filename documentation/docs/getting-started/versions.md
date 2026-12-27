# Releases and versions

!!! info "First release: Monday 28 December 2026"
    The release automation is in place; the first release is published on Monday 28 December 2026.

Two things are versioned: the **data** (a new release every week) and the **schema** (the tables and columns, which change rarely).

## Data releases

Each weekly release is published on a Monday and named by its date, for example `2027-01-04`. It is a complete copy of the database up to its data time, not
a difference from the previous week. A release never changes after publication; if an error is found, it is corrected in the next
release and noted in the [Changelog](../changelog.md).

Because the history is complete in every release, the latest release is all most users need. Older releases matter for:

- **trove snapshots**: each release keeps that week's snapshot of every trove and depositor, which the database alone does not;
- **reproducibility**: a result computed on a release can be checked on that same release later.

## Schema versions

The schema version is stored in the `meta` table and in `MANIFEST.json`.

| Change | Version |
|---|---|
| a new table, view or column | minor (1.0 → 1.1); existing queries keep working |
| a renamed or removed column, or a changed unit or meaning | major (1.x → 2.0); announced in the Changelog before the release that makes it |

## Documentation versions

This documentation describes the latest release. When the schema changes in a major version, the documentation for the previous
version stays available.

## How a release is produced

Releases are produced automatically by a GitHub Actions workflow in the site's repository (`.github/workflows/release.yml`, with
`release/build.py`):

1. **Every Monday at 06:00 UTC**, an external scheduler starts the workflow; GitHub's own schedule starts it again at 09:15 UTC as a
   backup. It publishes only on a Monday, and only if that date's release does not exist yet, so a repeated start never publishes
   twice. Started on any other day, it builds the files as a test and keeps them for 7 days without publishing.
2. It takes the **database of the latest data update** (`database.sqlite` on the `data` branch).
3. It adds the context tables (`meta`, `incidents`) and the curated views, built from the site's own query of the figures shown for
   each redemption.
4. It runs the reference queries and **checks the release against the site**: net and gross profit, gas, builder payments, the
   average discount, oracle gap and fee, and the profit breakdown must equal what the site's code computes on the same data. If a check
   fails, or the data is more than 24 hours old, nothing is published.
5. It exports every table and view as Parquet and CSV, compresses the database, adds the snapshots, and writes `MANIFEST.json` with the
   row counts, the query results, the checks and the SHA-256 of every file.
6. It creates the GitHub release, named by the date, and attaches the files.

## Storage over time

Each release is a complete copy, about 26 MB today (the compressed database 11 MB, the CSV and Parquet files 7–8 MB each, the
snapshots under 1 MB), growing as the history grows: roughly 1.5 GB a year at the current size. GitHub requires each release file to be under 2 GiB
and sets no limit on the total size of a release or on download traffic. If the archive needs trimming later, older releases
can keep only the database and the snapshots (the part that cannot be rebuilt), since every newer release contains the full history.
