# Releases and versions

!!! info "Planned"
    No release has been published yet. This page describes how releases will work.

Two things are versioned: the **data** (a new release every week) and the **schema** (the tables and columns, which change rarely).

## Data releases

Each weekly release is published on a Friday and named by its date, for example `2027-01-08`. It is a complete copy of the database up to its data time, not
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

Releases are produced automatically, by the same kind of job that refreshes the site:

1. **Friday, at a fixed hour (UTC)**, an external scheduler starts a GitHub Actions workflow, with GitHub's own schedule as a backup
   a few hours later. If that Friday's release already exists, the run stops, so a repeated start never publishes twice.
2. The workflow takes the **database of the latest data update** from the site's data branch.
3. It adds the curated views and the context tables (`meta`: the data time, block range and code commit; `incidents`).
4. It exports every table and view as Parquet and CSV, compresses the database, and copies that week's trove and Stability Pool
   snapshots.
5. It runs the reference queries on the release and writes their results, the row counts and the SHA-256 of every file into
   `MANIFEST.json`.
6. It creates the GitHub release, named by the date, and attaches the files.

## Storage over time

Each release is a complete copy, about 26 MB today (the compressed database 11 MB, the CSV and Parquet files 7–8 MB each, the
snapshots under 1 MB), growing as the history grows: roughly 1.5 GB a year at the current size. GitHub requires each release file to be under 2 GiB
and sets no limit on the total size of a release or on download traffic. If the archive needs trimming later, older releases
can keep only the database and the snapshots (the part that cannot be rebuilt), since every newer release contains the full history.
