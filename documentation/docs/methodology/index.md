# Methodology

How boldbot.io turns on-chain events into the figures and charts on the site. These pages explain the mechanisms and the
modelling choices, with diagrams. The [site pages](../site/index.md) give each section's exact definitions; the
[research](../research/index.md) explains why redemptions behave as they do.

## From the chain to the site

![From the chain to the site: sources, the export job every 10 minutes, and what it publishes](../assets/figures/m_pipeline.png)

1. **Scan.** Every redemption burns BOLD, so redemptions are found through BOLD burns, and each burn's receipt is checked for Liquity's
   `Redemption` events.
2. **Group.** A transaction can redeem from several branches and call `redeemCollateral()` several times; its events are grouped by
   transaction. The per-trove logs give each trove redeemed, in processing order.
3. **Enrich.** Each redemption gets its prices (the BOLD/USDC pools in the block before, ETH on Uniswap earlier in the same block, ETH
   on the exchanges at that minute, Liquity's oracle), its costs (gas, builder payments) and the redeemer's measured result.
4. **Snapshot.** Every open trove, every branch and every batch manager is read at one block.
5. **Serve.** The figures are computed from the database and published as files the site reads.

Details: [Data pipeline](../pipeline/sources.md).

## Principles of the modelling

| Principle | In practice |
|---|---|
| **Measure before estimating** | Redeemers' profit is measured from their own transfers; estimates are used only where a measurement is impossible, and marked `~`. |
| **One reference per question** | The BOLD price: Curve BOLD/USDC in the block before. ETH's market price: the exchanges. Liquity's own prices: for what Liquity itself computes (collateral ratios, redemption payouts). |
| **State what is left out** | The K3 Capital exploit's redemptions count in volumes and troves' records, never in profit. Redemptions at distorted on-chain prices count in totals, never in averages. |
| **Periods from the data time** | "Last 7 days" ends at the latest data update, not when the page is opened, so every visitor sees the same figures. |
| **Steps fixed to the clock** | Charts that thin their points keep the latest sample in each step of the clock (UTC), so every update draws the same points. |
| **A picture of today, not a forecast** | Queue distances, colours and liquidation scenarios use the positions as they are now. |

## The site's Methodology, section by section

The site has its own Methodology page (`/methodology`), opened from the blue book links next to the figures. Its sections map to these
pages:

| Site Methodology | Here |
|---|---|
| 1–3 · The redemption path, inside a branch, the redemption fee | [Redemptions, step by step](redemptions.md) |
| 4–5 · Arbitrage economics, profit attribution | [Profit: measured and attributed](profit.md) |
| 6 · Sourcing, financing and operators | [BOLD sourcing](../site/redemptions/bold-sourcing.md), [Flash financing](../site/redemptions/flash-financing.md), [Operators](../site/redemptions/operators.md) |
| 7 · Troves | [The redemption queue](queue.md), [A trove's detail](../site/troves/trove-detail.md) |
| 8 · Batch managers | [Batch Manager monitor](../site/troves/batch-manager-monitor.md) |
| 9 · Real rate | [Real rate](../site/real-rate/index.md) |
| 10 · Stability Pools | [Stability Pools](../site/branches/stability-pools.md) |
| 11 · Redemption conditions | [Home page](../site/home.md) |
| 12 · From on-chain data to the dashboard | this page, and [Data pipeline](../pipeline/sources.md) |

How every chart is built from the data (periods, steps, scales): [From data to charts](charts.md).
