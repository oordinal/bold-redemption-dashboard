# Reference queries

!!! info "Planned"
    The reference queries ship with the first release. One example is written and checked; the others follow.

Each reference query reproduces one figure of the site from a release. They are written to be read:

- plain SQL, standalone, runnable as they are in SQLite;
- a header in English: the figure on the site, what is counted and what is left out, the units, and the expected result on the
  release;
- each step a named part of the query (`WITH … AS`), with no internal shorthand.

Figures that replay events step by step (a trove's real rate, the Stability Pool yield, the queue distances) come with a short,
readable script instead.

## List

| # | Figure | Site section |
|---|---|---|
| 1 | BOLD redeemed and number of redemptions, all time and per period (24 hours to 180 days) | [Headline figures](../site/redemptions/headline-figures.md) |
| 2 | Weekly BOLD redeemed and weekly net profit | [Weekly BOLD redeemed](../site/redemptions/weekly-bold-redeemed.md), [Weekly net profit](../site/redemptions/weekly-net-profit.md) |
| 3 | Bots' net and gross profit, gas and builder payments (exploit left out) | [Bot leaderboard](../site/redemptions/bot-leaderboard.md) |
| 4 | Average BOLD discount, oracle gap and fee (distorted and exploit left out) | [Headline figures](../site/redemptions/headline-figures.md) |
| 5 | Profit breakdown: oracle gap, on-chain vs exchange price, discount, fee, builder payments, gas | [Weekly breakdown](../site/redemptions/weekly-breakdown.md), [Edge and cost](../site/redemptions/edge-and-cost.md) |
| 6 | Each branch's share of the BOLD redeemed | [Branch trends](../site/branches/branch-trends.md) |
| 7 | BOLD sources and flash financing | [BOLD sourcing](../site/redemptions/bold-sourcing.md), [Flash financing](../site/redemptions/flash-financing.md) |
| 8 | Batch-managed share of redeemed BOLD and of troves | [Batch-managed troves](../site/redemptions/batch-managed-troves.md) |
| 9 | Redeemers grouped by operator | [Operators](../site/redemptions/operators.md) |
| 10 | BOLD bought from each pool, and the share bought for redemptions | [Weekly BOLD bought from the pools](../site/redemptions/pool-volume.md) |
| 11 | Branch debt, pool coverage, average rate and redemption share now | [Branch cards](../site/branches/branch-cards.md) |
| 12 | Batch rate changes and rate-change fees (7 and 90 days) | [Batch Manager monitor](../site/troves/batch-manager-monitor.md) |
| 13 | Liquidations and just-in-time deposits | [Latest liquidations](../site/branches/latest-liquidations.md) |

## Example

```sql
-- Figure:   BOLD redeemed in the last 30 days (Redemptions tab, headline figures, 30D).
-- Counts:   every redemption transaction in the 30 days up to the data time, exploit redemptions included
--           (volumes count every BOLD redeemed).
-- Units:    BOLD.
-- Expected: depends on the release; given in MANIFEST.json.

WITH
    data_time AS (
        SELECT as_of FROM meta
    ),
    last_30_days AS (
        SELECT r.*
        FROM redemptions r, data_time d
        WHERE r.timestamp >  d.as_of - 30 * 86400000
          AND r.timestamp <= d.as_of
    )
SELECT
    COUNT(*)               AS redemptions,
    ROUND(SUM(amount))     AS bold_redeemed,
    COUNT(DISTINCT sender) AS senders
FROM last_30_days;
```
