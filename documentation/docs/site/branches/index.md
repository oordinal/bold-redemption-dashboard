# Branches

The Branches tab (`/branches`) describes Liquity V2's three collateral branches as systems: how much each owes, how well its
Stability Pool covers it, how redemptions and yield are shared between them, and what would happen if the price of ETH fell.

## Sections, in the order of the page

| Section | Question it answers | Data |
|---|---|---|
| [Branch cards](branch-cards.md) | How large is each branch now, and how safe? | trove snapshot, branch samples |
| [Branch trends](branch-trends.md) | How have coverage, redemption share and rates moved? Where did redemptions and yield go? | branch samples, redemptions |
| [Stability Pools](stability-pools.md) | What did each pool earn, absorb and receive over a period? | branch samples, liquidations |
| [Stability Pool deposits](stability-pool-deposits.md) | What happened to a given deposit? | depositor snapshot, liquidations |
| [Latest liquidations](latest-liquidations.md) | What did each recent liquidation take from and give to its pool? | liquidations |
| [Liquidation scenarios](liquidation-scenarios.md) | If ETH fell 5–50% today, which troves would be liquidated and how much of each pool would be used? | trove snapshot |
| [Debt concentration](debt-concentration.md) | How few troves hold most of the debt? | trove snapshot |
| [BOLD debt and supply reduction](debt-and-supply.md) | Why did the debt rise or fall over a period? | branch samples, trove operations, redemptions, liquidations |

## On the phone

The phone page (`/m`, Branches tab) shows the same sections from the same data, laid out in one column. Where a figure is
precomputed for the phone (in `mobile.json`), it is computed with the same rules and the same samples as the desktop page.
