# The oracle lags the market

!!! info "Data"
    Every redemption from 19 May 2025 to 25 December 2026: 3,019, the latest on 17 December 2026. **Always left out:** the 96
    redemptions of the K3 Capital exploit (18 November 2026) and the 25 at distorted on-chain prices (29 October 2026).
    [Why](index.md#what-is-always-left-out).

## The mechanism

Liquity values collateral with Chainlink's prices. Chainlink's ETH/USD feed does not follow the market continuously: it publishes a new
price only when the price has moved **0.5%** since the last update, or once an **hour** has passed. Between a move and the update that
records it, ETH is worth more (or less) on the exchanges than Liquity counts it. That difference is the **oracle gap**.

When ETH rises and the update has not landed yet, Liquity pays redeemers collateral at the old, lower price: each BOLD buys more than
$1 of ETH. A bot that redeems in that moment captures the gap.

## What the data shows

If redemptions happened at random moments, the next ETH/USD update would rarely come within a block of them. It comes far more often.

![When the next ETH/USD update came after a WETH redemption](../assets/figures/r_timing.png)

- Of 2,748 WETH redemptions, **14.1%** landed in the same block as the next ETH/USD update, against **0.6%** if their timing were
  unrelated to it: about **23 times** as often.
- Another 12.8% came one block before it, and 27.1% two to five blocks before (within a minute).
- From one minute on, redemptions are no more frequent than chance: they are not waiting for an update.

The "if unrelated" bars assume redemptions fall at random times given how often updates happen (a Poisson approximation with 12-second
blocks).

## What it means

- **The oracle gap, not the BOLD discount, is the main source of redemption profit.** On 25 December 2026, over every redemption at
  normal prices, the oracle-gap edge was $96 per 10,000 BOLD against $21 for the discount (see [Profit](../methodology/profit.md)).
- **Redemptions happen even with BOLD at or above $1**, when the gap alone covers the fee (see [Competition above the
  peg](peg-competition.md)).
- **Borrowers pay for the lag**: collateral leaves their troves at a price below the market (see [Who gains and who pays](who-pays.md)).

## On the site

- Every redemption's **oracle gap** is estimated against ETH's exchange price and shown in the feed, the Weekly breakdown and the headline
  averages.
- Measured profits are valued at **Liquity's oracle price**, so that the moment of the redemption, chosen around an update, does not
  distort the valuation.
