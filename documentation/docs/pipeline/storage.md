# Storage and publication

## The database

Everything the job reads is stored in one **SQLite** database, `database.sqlite`. It holds the raw tables described in
[Raw tables](../data/raw-tables.md); the site's figures are computed from it at every update.

## The data branch

After each run, the job publishes its output as a single commit on the `data` branch of the site's GitHub repository, replacing
the previous one. The site (hosted on Vercel) serves those files at `/data/…`.

!!! warning "No history on the data branch"
    The `data` branch always holds only the latest update. That is why the dataset is also published as weekly releases,
    every Monday from 28 December 2026 (see [Releases and versions](../getting-started/versions.md)).

## Files published at every update

| File | Content | Used by |
|---|---|---|
| `database.sqlite` | the whole database | the next run; the releases |
| `redemptions.json` | every redemption with its figures | Redemptions tab, feed |
| `tx/<hash>.json` | one redemption's full detail (branches, troves, flows) | a feed row when opened |
| `stats.json` | the headline figures per period | Redemptions tab |
| `bots.json` | redeemers and their results | Bot leaderboard, Operators |
| `batches.json` | batch-managed troves hit by redemptions | Batch-managed troves |
| `addresses.json` | redeemer addresses, deployers and names | Operators |
| `pool_volume.json` | BOLD bought from each pool per UTC day | pool volume cards |
| `troves.json` | the trove snapshot: every open and zombie trove, branches, managers; the average and busiest week | Troves tab, home page, bot |
| `trovehits.json` | every redemption of every trove | troves' and managers' records |
| `troveops.json` | each trove's borrowing record per week, and the refills figures | trove detail |
| `batch_managers.json` | every batch's history, and each branch's samples over 90 days | Batch Manager monitor, Branch trends |
| `history.json` | every trove's real rate, month by month | Real rate tab |
| `realrate.json` | real rate of the troves in the snapshot over 30, 90 and 180 days, and of each batch | trove detail, Batch Manager monitor |
| `depositors.json` | every Stability Pool depositor, with the liquidations since their last change | Stability Pool deposits |
| `mobile.json` | the phone page's summary: the same figures, precomputed | phone page; Branches tab on desktop |
| `status.json` | the last block read and the time of the update | every page |

The JSON files are the site's working format: they are shaped for the pages and can change with them. The **database** and the
**curated views** are the stable interface for anyone using the data (see [The dataset](../data/index.md)).

## Static files

Two files are part of the site's code rather than of each update:

- `incidents.json`: the redemptions of an exploit, by transaction hash (see *Exploit* in the [Glossary](../concepts/glossary.md)).
- `eth_drawdowns.json`: how often ETH fell by a given amount within 7 or 30 days, May 2025 to October 2026.
