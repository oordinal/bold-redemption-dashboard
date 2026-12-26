# Redemptions

The Redemptions tab (`/redemptions`) records every redemption of BOLD since Liquity V2's launch on 19 May 2025, what the redeemers
made from it, and how they operate: where they get their BOLD, how they finance it, and who they are.

## Sections, in the order of the page

| Section | Follows the chart range | Page |
|---|---|---|
| Headline figures | no: all time | [Headline figures](headline-figures.md) |
| BOLD price before each redemption | yes | [BOLD price before each redemption](bold-price.md) |
| Bot leaderboard | yes | [Bot leaderboard](bot-leaderboard.md) |
| Chart range | sets it | [Chart range](chart-range.md) |
| Weekly BOLD redeemed | yes | [Weekly BOLD redeemed](weekly-bold-redeemed.md) |
| Weekly net profit | yes | [Weekly net profit](weekly-net-profit.md) |
| Weekly breakdown | yes | [Weekly breakdown](weekly-breakdown.md) |
| Edge and cost | yes | [Edge and cost](edge-and-cost.md) |
| BOLD sourcing | yes | [BOLD sourcing](bold-sourcing.md) |
| Flash financing | yes | [Flash financing](flash-financing.md) |
| Weekly BOLD bought from the pools | yes | [Weekly BOLD bought from the pools](pool-volume.md) |
| Redemptions by pool | yes | [Redemptions by pool](redemptions-by-pool.md) |
| Batch-managed troves | yes | [Batch-managed troves](batch-managed-troves.md) |
| Operators | yes | [Operators](operators.md) |
| Redemption feed | no: every redemption | [Redemption feed](redemption-feed.md) |

## Rules that apply to the whole tab

### One redemption = one transaction

A transaction that redeems from several branches, or calls `redeemCollateral()` several times, counts once. Its branches and
calls are listed in its detail in the feed.

### Measured and estimated profit

For about 97% of redemptions, profit is **measured**: the redeemer's own token and ETH flows in the transaction are added up
(tokens in, minus tokens and ETH paid out, builder payments and gas), and valued at Liquity's oracle ETH price. Where a
measurement is not possible, an **estimate** is shown instead and marked `~`:

- `unpriced`: the transaction left the redeemer with a token that has no price;
- `review`: the measurement differs from the estimate by more than 2% of the BOLD redeemed (and $100) while on-chain prices were
  normal.

The estimate values the collateral at the Uniswap ETH/USDC price and the BOLD at the Curve BOLD/USDC price, minus gas and builder
payments. It leaves out pool fees and price impact, so it runs about 0.1% of the BOLD redeemed high.

How a measured result is computed:

- The redeemer is the sending account, plus the contract it calls when that is not Liquity itself.
- Its flows are ERC-20 transfers, WETH wraps and unwraps, internal ETH transfers, the transaction's ETH value and gas.
- A payout counts as kept when its recipient sent nothing to the redeemer in the transaction and is a plain wallet (an EIP-7702
  account included) or a Safe that received ETH there. Any other payout counts as a cost, so a measured result can only err low.
- Amounts are valued at Liquity's oracle ETH price; wstETH and rETH at their exchange rates; BOLD at the Curve price in the block
  before; dollar stablecoins at $1.

### Gas and builder payments

Exact amounts of ETH from the transaction and its block: **gas** is the base fee (burned); **builder payments** are the priority fee
plus any ETH sent to the block builder from inside the transaction. Both are valued at Liquity's oracle ETH price.

### Estimates against reference prices

The BOLD discount and the oracle gap are estimates against reference prices:

- **BOLD discount**: against the Curve BOLD/USDC mid price in the block before (Uniswap v3, then v4, if Curve has none).
- **Oracle gap**: against ETH's exchange price (Coinbase and Bitstamp) × each token's rate.

### Exploit redemptions

The 96 redemptions of the K3 Capital sBOLD exploit (18 November 2026) cashed out BOLD taken from a vault in the same transaction:
they are not arbitrage.

- **Counted** in volumes (BOLD redeemed), the BOLD price chart, the sourcing card (as their own source), the pool-volume cards,
  the batch-managed figures and the feed (tagged "exploit", without profit figures).
- **Left out** of every profit figure, average, leaderboard, flash financing and operator figure.

Where a figure includes them, the hover names how much.

### Distorted prices

A redemption is **distorted** when Uniswap ETH/USDC was more than 3% away from the exchange price at that moment (only 29 October
2026 so far, during heavy USDT selling). Without an exchange price, the test compares Uniswap with Liquity's oracle price.

- **Left out** of averages (discount, oracle gap) and of the Methodology's decomposition.
- **Kept** in profit totals, where their effect shows as *on-chain vs exchange price*.

### Weeks

Weekly charts use weeks from Monday 00:00 to Sunday 24:00 UTC, labelled by their Monday.

## On the phone

The phone page's Redemptions tab shows the same figures for five periods (24 hours, 7, 30, 90 and 180 days) instead of a chart
range: BOLD redeemed per week, what redeemers made, from edge to net, BOLD sources, flash financing, top redeemers and the latest 50
redemptions. They are precomputed in `mobile.json` (`periods`, `weeks`) from the same rows and rules.
