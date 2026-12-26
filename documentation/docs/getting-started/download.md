# Downloading the data

!!! info "Planned"
    The first release has not been published yet. This page describes how releases will work.

## Where

The dataset will be published as **weekly releases**, every **Friday**, on GitHub, in the repository's *Releases* page. Each
release is a fixed, dated copy of the whole database; it never changes after publication.

!!! question "Proposed, to be confirmed"
    - **Repository:** the site's own repository, `github.com/oordinal/bold-redemption-dashboard`, which also holds this
      documentation (in `documentation/`, published at docs.boldbot.io); the releases appear on its *Releases* page.
    - **Hour:** every Friday at **06:15 UTC**, with a backup run at 09:15 UTC. The release contains the latest data update before it.

## What a release contains

| File | Content |
|---|---|
| `boldbot.sqlite.gz` | the whole database, one file (SQLite 3, gzip-compressed) |
| `parquet/<table>.parquet` | each table and curated view as Parquet |
| `csv/<table>.csv.gz` | each table and curated view as CSV (gzip-compressed) |
| `json/` | that week's trove snapshot and Stability Pool snapshot |
| `queries/` | the reference queries, each with its expected result on this release |
| `MANIFEST.json` | release date, data time, block range, row count per table, the site's code commit, SHA-256 of every file |

## Verifying a download

Each file's SHA-256 checksum is listed in `MANIFEST.json`. Compare it with the checksum of your copy:

```bash
shasum -a 256 boldbot.sqlite.gz        # macOS
sha256sum boldbot.sqlite.gz            # Linux
```

## The latest data between releases

The site's own files are refreshed every 10 minutes (see [Storage and publication](../pipeline/storage.md)). They are the site's
working format, shaped for its pages, and can change without notice. For analysis, use a release.
