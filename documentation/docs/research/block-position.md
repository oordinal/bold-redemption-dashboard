# Position in the block and MEV

!!! info "Data"
    Every redemption from 19 May 2025 to 25 December 2026: 3,019, the latest on 17 December 2026. **Always left out:** the 96
    redemptions of the K3 Capital exploit (18 November 2026) and the 25 at distorted on-chain prices (29 October 2026).
    [Why](index.md#what-is-always-left-out).

## Getting ahead of the oracle update

A redemption in window A must execute **before** the Chainlink update in the same block, or in an earlier block. Ethereum blocks are
assembled by **block builders**, who order transactions largely by what they are paid. Bots do not race to the top of the block: they
send **private bundles** that pay the builder directly, and the builder places them above ordinary transactions, such as the oracle
update. A redemption only needs to come before the update, not first.

This is a form of **MEV** (maximal extractable value): value that exists because of the order of transactions in a block, and is shared
between the searcher who finds it (the bot) and the builder who includes it.

![Typical positions in the block, by timing class](../assets/figures/r_block.png)

*Medians over each class. A2: the redemption and the ETH/USD update in the same block. B1: the redemption directly after the update
(a "backrun"). Third panel: redemptions in blocks with a stETH/USD update, the update that closes window B. C: redemptions away from
any update.*

- **Ahead in the same block (A2, 271 cases):** the redemption sits at a median position of 32 in a block of 247 transactions, the
  update at 103. Only 2 were placed directly in front of the update.
- **Directly after (B1, 56 cases):** the update at position 11, the redemption right behind it at 12: a bundle that places the
  redemption immediately after the update, when wstETH alone is still underpriced.
- **Before the stETH/USD update (174 cases):** in blocks where stETH/USD updates and window B closes, 172 of the redemptions sit
  before that update.
- **Away from updates (C, 1,104 cases):** median position 56.
- Only about **4%** of redemptions sit in the first three positions of their block.

## Paying the builder

![Builders' share of the bots' gross profit, and the number of operators, per quarter](../assets/figures/r_quarters.png)

*2026-Q4 covers 1 October to 25 December 2026.*

- **90%** of redemption transactions pay the builder by a **direct ETH transfer** from inside the transaction, not only through the
  priority fee: payment conditional on the trade succeeding.
- The builders' share of the bots' measured gross profit rose from **15%** in the second quarter of 2025 to **72%** in the fourth quarter
  of 2026.
- The number of sender addresses grew (15 to 81), much faster than the **effective number of operators** ([as defined in the research](bot-strategies.md#what-an-operator-is)), which stayed between 2.5 and 5
  until the last quarter (6.3): more addresses, not as many more competitors (see [Bot strategies](bot-strategies.md)).

## On the site

- Every redemption's **builder payments** (priority fee plus direct transfers to the block's builder) are recorded exactly and shown
  in the feed, the Weekly breakdown and the headline figures.
- The [Operators](../site/redemptions/operators.md) table gives each operator's builders' share.
