# Schedule and freshness

## The data update

All data is produced by one job, the **export**, which runs every 10 minutes:

1. An external scheduler (cron-job.org) starts the GitHub Actions workflow `sync.yml` every 10 minutes.
2. GitHub's own schedule starts it twice a day as well (00:07 and 12:07 UTC), in case the external scheduler stops.
3. Runs never overlap: a run that starts while another is in progress waits for it.

Each run, in order:

| Step | What it reads | Failure |
|---|---|---|
| Redemptions | new BOLD burns and their receipts, prices, exchange price | stops the run; nothing is published |
| Trove snapshot | every trove, branch and batch manager at one block | the previous snapshot is kept |
| Trove operations | new `TroveOperation` events | the stored ones are kept |
| Liquidations | new `Liquidation` events | the stored ones are kept |
| Stability Pools | new `DepositUpdated` events, liquidation receipts, every depositor now | the stored ones are kept |
| Pool volume | new swap and liquidity events of the four pools | the stored ones are kept |
| Batch managers and branch samples | new `BatchUpdated` events and BOLD mints; one sample per branch | the stored ones are kept |
| Telegram alerts and summaries | the followed troves and depositors | does not affect the data |
| Export | writes every JSON file and the database | a file that fails is not written; the site keeps the previous one |

Only blocks with at least **3 confirmations** are read, so a reorganised block is not recorded.

## How fresh the site is

- The job runs every 10 minutes; GitHub can delay a start by a few minutes.
- The published files are cached for up to 5 minutes.

So the site is normally between 10 and 15 minutes behind the chain, and every page states the time of the data it shows. All
periods ("last 24 hours", "7 days", "90 days") are counted back from the **data time**, the time of the latest block read, not from
the moment the page is opened.

## Frequency by source

| Data | Read | Kept |
|---|---|---|
| Redemptions | every update, all new ones | all, since the V2 launch (19 May 2025) |
| ETH exchange price | every update, for new redemptions and liquidations | per redemption and liquidation |
| Trove snapshot | every update | the latest only (the planned weekly releases will keep one per week) |
| Stability Pool depositors | every update | the latest only (as above) |
| Trove operations, batch events, liquidations, deposits, pool swaps | every update, all new events | all, since the V2 launch |
| Branch samples | one per update | every sample of the last 7 days; before that, the latest in each 2-hour step |
| Branch sample history | filled once | every 2 hours from 20 August 2026; from 25 May 2026, with their BOLD mints, for the 180-day figures (debt bridge, Stability Pools) |
| Batch manager names | daily | the latest good copy |
| Redeemer contracts' deployers | once per new contract | the result |
| ENS names | once per new address, rechecked every 30 days | the latest |

## Retention of branch samples

The branch samples are the only table thinned over time. Each update adds one sample per branch. Samples older than 7 days are
reduced to the latest one in each 2-hour step of the clock (UTC). The charts that use them choose their own steps from these
samples; each chart's page says which (for example [Branch trends](../site/branches/branch-trends.md)).
