# Who gains and who pays

!!! info "Data"
    Every redemption from 19 May 2025 to 25 December 2026: 3,019, the latest on 17 December 2026. **Always left out:** the 96
    redemptions of the K3 Capital exploit (18 November 2026) and the 25 at distorted on-chain prices (29 October 2026).
    [Why](index.md#what-is-always-left-out).

## What a redemption costs the borrower

Liquity takes collateral from the redeemed trove at its **redemption price**, and the trove keeps the fee. Two things can make that
costly for the borrower:

- **The oracle gap.** Redemptions cluster where Liquity's price is below the market, so the collateral leaves the trove worth more than
  the debt it clears.
- **The BOLD discount.** The debt is repaid at $1 per BOLD while BOLD trades below $1: the borrower could have repaid it more cheaply
  by buying BOLD.

The site measures this as the **cost of redemptions**, the same definition as in a trove's [real rate](../site/real-rate/index.md):
the collateral the redeemer took (the fee is not part of it: it stays in the trove), at its market price (ETH at the exchanges × each
collateral's on-chain price in ETH), minus the BOLD at its pool price. Where the on-chain ETH price strays more than 2% from the exchanges, the
redeemer's measured gross profit is used instead.

![What redemptions cost the troves redeemed, per BOLD price](../assets/figures/r_borrowers.png)

| BOLD price in the block before | BOLD redeemed | Cost to the troves | Redeemers' gross profit | Paid to builders | Redeemers' net profit |
|---|---|---|---|---|---|
| below $0.995 | 5.25M | **0.17%** ($9,081) | $3,990 | $809 | $1,824 |
| $0.995–0.999 | 31.70M | 0.24% ($75,574) | $36,302 | $16,352 | $16,774 |
| $0.999–1.000 | 7.26M | 0.35% ($25,050) | $13,887 | $5,106 | $7,814 |
| $1.000 or more | 9.80M | **0.54%** ($52,825) | $46,700 | $28,504 | $17,575 |
| **All** | **54.0M** | **0.30%** ($162,530) | **$100,879** | **$50,771** | **$43,987** |

*Cost: as a share of the BOLD redeemed in each band. Profit figures are the site's measured results; the totals equal the site's own
figures for the same redemptions.*

- **The cost rises with BOLD's price**: from 0.17% of the BOLD redeemed below $0.995 to 0.54% at $1 or more, where redemptions run on the
  oracle gap alone.
- **Where the cost goes**: of the $162,530 the troves gave up, the redeemers' measured gross profit was $100,879. The difference
  ($61,651) is what redeemers spent trading on-chain (pool fees, price impact) against the exchange price. Of their gross profit, half
  ($50,771) went to block builders; $43,987 remained as their net profit, after gas.
- **Above the peg, builders take the most**: at $1 or more, builders received $28,504 of the $46,700 gross profit (61%).

## The trade-off for borrowers

A lower interest rate is cheaper, but puts the trove nearer the front of the queue and exposes it to these costs. The site shows both
sides:

- **A trove's real rate** adds the cost of its redemptions to its interest and fees (see [Real rate](../site/real-rate/index.md)).
- **The Batch Manager monitor** shows each batch's rate with fees and, apart, how much of its debt was redeemed.
