# The two windows of an oracle update

!!! info "Data"
    Every redemption from 19 May 2025 to 25 December 2026: 3,019, the latest on 17 December 2026. **Always left out:** the 96
    redemptions of the K3 Capital exploit (18 November 2026) and the 25 at distorted on-chain prices (29 October 2026).
    [Why](index.md#what-is-always-left-out).

## Why one move opens two windows

Each branch prices its collateral differently for redemptions (see [the price rules](../methodology/redemptions.md#the-redemption-price)):

- **WETH and rETH** follow Chainlink ETH/USD.
- **wstETH** uses the higher of stETH/USD and ETH/USD while the two feeds are within 1% of each other, and **stETH/USD alone** beyond
  that.

So one upward ETH move creates two windows, one after the other:

![The two windows of one upward ETH move](../assets/figures/r_windows_timeline.png)

*Schematic. The dashed line is ETH on the exchanges; the blue step is the ETH/USD feed (the WETH and rETH redemption price), the
orange step wstETH's redemption price, the grey line stETH/USD. The markers are the timing classes of the table below: A1 in the
blocks before the update; in the update's own block (drawn wider), A2 above the update, B1 directly after it and B2 further down; B3
in the blocks after. Class C, more than a minute from any update, is outside the picture.*

| | Window A | Window B |
|---|---|---|
| **Opens** | when ETH has moved 0.5% and the ETH/USD update is due | when the ETH/USD update leaves ETH/USD more than 1% above stETH/USD |
| **Priced too low** | every branch: all follow the stale ETH/USD price | only wstETH: it falls back to the lagging stETH/USD |
| **Closes** | when the ETH/USD update lands | when stETH/USD updates, or when ETH/USD falls back within 1% of stETH/USD, whichever comes first |
| **How often, how long** | at every update after a 0.5% move; the update itself waited a median **6.4 s** in the public mempool on 4 sample days | opened **628 times** from 19 May 2025 to 17 December 2026 (the latest redemption), lasting a median **60 s** (1 in 10 over 516 s); **181** saw at least one redemption |

Window A is visible to everyone: the Chainlink update sits in the public mempool, its new price readable, before it is included in a
block. Window B is created by that update itself.

## Where redemptions land

Counting redemptions block by block around each ETH/USD update shows both windows at work:

![Redemptions and the gap per branch, by block relative to the ETH/USD update](../assets/figures/r_offsets.png)

- **Before the update** (window A), all three branches carry about the same gap, 0.5–0.7%, because all three follow the stale ETH/USD price.
  Redemptions build up in the blocks before it: 1,402 of them came 1–5 blocks before or earlier in the same block.
- **After the update**, WETH and rETH are repriced (their gap falls to about zero), but wstETH still carries about 1.2%: window B.
  Redemptions continue for several blocks, now taking wstETH.
- **99.6%** of the redemptions ahead of an update came before an **upward** one: bots wait for ETH to rise.
- **99.0%** of those behind an update hit wstETH on the lagging stETH/USD price.

## Redemptions by timing class

| Class | When | Redemptions | Median gap captured | Median discount | Median fee | Median net profit | Builders' share of gross profit |
|---|---|---|---|---|---|---|---|
| A1 | 1–5 blocks before the update | 1,131 | 0.57% | 0.33% | 0.80% | $4 | 51% |
| A2 | same block, above the update | 271 | 0.63% | 0.27% | 0.71% | $3 | 78% |
| B1 | directly after the update, in its block | 56 | 0.94% | 0.07% | 0.73% | $11 | 53% |
| B2 | same block, further down | 88 | 0.98% | 0.16% | 0.97% | $8 | 35% |
| B3 | 1–5 blocks after | 369 | 1.01% | 0.13% | 0.75% | $8 | 37% |
| C | more than a minute from any update | 1,104 | 0.39% | 0.40% | 0.73% | $1 | 36% |

*Medians per class, measured as on the site: the gap is the collateral's value at ETH's exchange price (Coinbase and Bitstamp, at the
moment of the redemption) above what Liquity's redemption price paid for it; the discount is BOLD's discount at the Curve price in the
block before; gap, discount and fee are shares of the BOLD redeemed. Net profit is the measured result; builders' share is builder
payments over measured gross profit (redemptions with a positive gross profit).
Every redemption is in exactly one class: within a minute (about five blocks) of an ETH/USD update it is A or B, depending on which
side of the update it falls; otherwise it is C. The six classes add up to the 3,019 redemptions.*

Redemptions away from any update (C) rely more on the BOLD discount and make little; redemptions in window B capture the largest gap.
Ahead of an update in the same block (A2), builders take 78% of the gross profit: that position is the most contested.

## On the site

The site does not classify redemptions by window. The research uses the site's own measures (the exchange price for the gap, the
measured profit), and is why the site values each redemption's collateral at ETH's **exchange price**, which already reflects the move,
and estimates the oracle gap **per branch**.
