# Bot strategies and competition

!!! info "Data"
    Every redemption from 19 May 2025 to 25 December 2026: 3,019, the latest on 17 December 2026. **Always left out:** the 96
    redemptions of the K3 Capital exploit (18 November 2026) and the 25 at distorted on-chain prices (29 October 2026).
    [Why](index.md#what-is-always-left-out).

## What an operator is

An **operator** is the party presumed to run a set of redeemer addresses. Who controls an address is not visible on chain, so operators
are inferred, and every figure about operators is an estimate supported by the data rather than an established fact.

| | In this research | On the site's [Operators](../site/redemptions/operators.md) table |
|---|---|---|
| **One operator is** | the contract a redemption goes through, or the sender when it redeems directly | a sender and the contracts it calls, joined with every contract that shares a deployer with them |
| **Effect** | each contract counts separately, even when one party deploys several | contracts linked by a common deployer count once |
| **Effective operators** | from shares of measured gross profit | from shares of net profit, among profitable operators |

The research's grouping is the narrower one, so its counts of operators are upper bounds: two contracts deployed by the same party
count as two operators here and as one on the site. Neither grouping can join addresses that share no on-chain link.

## Each bot has its own strategy

![Timing mix of the ten most active redemption contracts](../assets/figures/r_operators.png)

*Each bar is one contract's redemptions, split by when they happened relative to the ETH/USD update (classes as in [The two
windows](oracle-windows.md#redemptions-by-timing-class)). Bots are numbered by activity.*

- **Window A specialists** (bots 7, 8, 10): over half of their redemptions in the blocks just before an update.
- **Window B specialists** (bots 5, 6): most of their redemptions just after the update, on wstETH.
- **Discount traders** (bots 1, 2, 4): about half of their redemptions away from any update, buying BOLD below $1.
- For the two most active contracts (703 and 393 redemptions), the oracle gap supplied about half of the edge in the median
  redemption (the gap's share of gap plus discount: 53% and 51%).

## Competition

| Quarter | Redemptions | Sender addresses | Operators | Effective operators | Builders' share |
|---|---|---|---|---|---|
| 2025-Q2 | 268 | 15 | 16 | 2.5 | 15% |
| 2025-Q3 | 442 | 17 | 11 | 2.7 | 33% |
| 2025-Q4 | 428 | 31 | 18 | 5.0 | 34% |
| 2026-Q1 | 115 | 12 | 9 | 3.9 | 65% |
| 2026-Q2 | 263 | 34 | 13 | 2.8 | 42% |
| 2026-Q3 | 479 | 33 | 6 | 2.8 | 55% |
| 2026-Q4 (to 25 Dec) | 1,024 | 81 | 37 | 6.3 | 72% |

*Operators as defined [above](#what-an-operator-is): one per redeeming contract (or direct sender). Effective operators:
1 ÷ Σ(share of measured gross profit)², the number of equally profitable operators that would give the same concentration.
Builders' share: builder payments over measured gross profit.*

- **Few competitors matter.** Up to 37 operators (by the research's count, an upper bound) redeemed in a quarter, but profit was concentrated in the equivalent of 2.5 to 5 until
  the last quarter, when it spread to the equivalent of 6.3.
- **Competition shows in builder payments**, not in the number of players: as more bots target the same updates, more of the gross
  profit goes to the block builder.

## On the site

The [Bot leaderboard](../site/redemptions/bot-leaderboard.md) ranks senders; [Operators](../site/redemptions/operators.md) groups them and
gives the effective number of operators and each operator's financing, BOLD source and builders' share over the chart range.
