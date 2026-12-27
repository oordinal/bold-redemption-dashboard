# Reference queries

Each reference query reproduces one figure of the site from a release. They ship with every release (`boldbot-<date>-queries.zip`),
from the first one on Monday 28 December 2026, together with their results on that release (`queries/expected/*.json`, also in
`MANIFEST.json`). Their source is in the repository: [`release/queries/`](https://github.com/oordinal/bold-redemption-dashboard/tree/main/release/queries).
Each one can also be run in the browser, on the latest release, from the [data console](https://data.boldbot.io).

They are written to be read:

- plain SQL, standalone, runnable as they are in SQLite on the released database;
- a header in English: the figure on the site, what is counted and what is left out, and the units;
- each step a named part of the query (`WITH … AS`), with no internal shorthand.

Queries 3, 4 and 5 are also the release's checks: their results must equal the figures the site's code computes on the same data, or
the release is not published.

## List

| # | Query | Figure | Site section |
|---|---|---|---|
| 1 | `01_bold_redeemed_by_period` | BOLD redeemed, redemptions and senders, per period (24 hours to 180 days, all time) | [Headline figures](../site/redemptions/headline-figures.md) |
| 2 | `02_weekly_redeemed_and_net_profit` | Weekly BOLD redeemed and weekly net profit | [Weekly BOLD redeemed](../site/redemptions/weekly-bold-redeemed.md), [Weekly net profit](../site/redemptions/weekly-net-profit.md) |
| 3 | `03_redeemers_profit` | Bots' net and gross profit, gas and builder payments (exploit left out) · *checked against the site* | [Headline figures](../site/redemptions/headline-figures.md) |
| 4 | `04_average_discount_gap_fee` | Average BOLD discount, oracle gap and fee · *checked against the site* | [Headline figures](../site/redemptions/headline-figures.md) |
| 5 | `05_profit_breakdown` | Profit breakdown: oracle gap, discount, fee, on-chain vs exchange price, builder payments, gas · *checked against the site* | [Profit: measured and attributed](../methodology/profit.md), [Weekly breakdown](../site/redemptions/weekly-breakdown.md) |
| 6 | `06_branch_share_30_days` | BOLD redeemed from each branch over 30 days, and its share | [Branch trends](../site/branches/branch-trends.md) |
| 7 | `07_bold_sources` | Where the redeemed BOLD came from | [BOLD sourcing](../site/redemptions/bold-sourcing.md) |
| 8 | `08_batch_managed` | Batch-managed share of redeemed BOLD and of troves | [Batch-managed troves](../site/redemptions/batch-managed-troves.md) |
| 10 | `10_pool_volume` | BOLD bought from each pool, and the share bought for redemptions | [Weekly BOLD bought from the pools](../site/redemptions/pool-volume.md) |
| 11 | `11_branches_now` | Each branch now: debt, pool coverage, collateral ratio, average rate, share of the next redemption (from the trove snapshot) | [Branch cards](../site/branches/branch-cards.md) |
| 13 | `13_liquidations` | Liquidations over 180 days and the just-in-time deposits | [Latest liquidations](../site/branches/latest-liquidations.md) |

**To come**, as short readable scripts rather than SQL: 9, redeemers grouped by operator (a grouping by links between addresses,
which SQL expresses poorly); 12, each batch's rate with fees and rate-change fees (a replay of the batch's events over time); and the
replays of a trove's real rate, the Stability Pool yield and the queue distances.

## Example

```sql
-- Figure:   Bots' net profit, gross profit, gas and builder payments, all time (Redemptions tab, headline figures).
-- Counts:   every redemption except the exploit's; distorted redemptions included. Profit as shown on the site: measured
--           where it exists, the estimate otherwise; gas and builder payments at Liquity's oracle ETH price.
-- Units:    USD. Must equal the site's stats.json (net_profit_usd, gross_profit_usd, gas_fee_usd, builder_tip_usd).
SELECT
    COUNT(*)                         AS redemptions,
    ROUND(SUM(net_profit_usd), 2)    AS net_profit_usd,
    ROUND(SUM(gross_profit_usd), 2)  AS gross_profit_usd,
    ROUND(SUM(gas_usd), 2)           AS gas_usd,
    ROUND(SUM(builder_usd), 2)       AS builder_payments_usd
FROM redemption_results
WHERE exploit = 0;
```
