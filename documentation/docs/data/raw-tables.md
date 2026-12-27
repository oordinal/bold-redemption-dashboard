# Raw tables

Every table of the database, with every column, its unit and its source. Conventions (time, units, percentages) are on
[The dataset](index.md#conventions).

## `redemptions`

One row per redemption transaction. A transaction that redeems from several branches is one row.

**Source:** each transaction's receipt (Liquity's `Redemption` events, token transfers, gas), its block, the pool prices in the block
before, the Uniswap ETH/USDC trades earlier in the block, and ETH's exchange price. **Key:** `tx_hash`.

| Column | Unit | Meaning |
|---|---|---|
| `tx_hash` | | transaction hash |
| `block`, `timestamp` | | block number; block time (ms) |
| `sender` | address | the account that sent the transaction (`tx.from`) |
| `to_address` | address | the contract called: Liquity's CollateralRegistry, or the redeemer's own contract |
| `via_contract` | 0/1 | 1 if it redeemed through an intermediary contract (typical of bots) |
| `branches` | text | branches redeemed, comma-separated (`WETH,wstETH`) |
| `amount` | BOLD | BOLD redeemed and burned |
| `fee_usd` | USD | redemption fee left in the troves, valued at the redemption price |
| `fee_pct` | % | redemption fee as a share of the BOLD redeemed |
| `price_curve`, `price_uni_v3`, `price_uni_v4`, `price_aero` | USD | each pool's BOLD/USDC mid price in the block before (Aero since 21 October 2026) |
| `market_price` | USD | the BOLD reference price: Curve, else Uniswap v3, else v4 |
| `spread` | % | BOLD discount to $1 at `market_price` (negative: BOLD above $1) |
| `eth_usd` | USD | ETH's on-chain price at the redemption: the last Uniswap v3 ETH/USDC trade earlier in the block |
| `cex_eth_usd` | USD | ETH's exchange price: average of Coinbase and Bitstamp 1-minute candles at the block's time |
| `oracle_eth_usd` | USD | Liquity's ETH price at the redemption (the WETH branch's redemption price, or Chainlink ETH/USD at the previous block), used to value the measured result |
| `gas_used` | gas | gas used by the transaction |
| `base_fee_eth` | ETH | `gas_used` × base fee (burned) |
| `priority_fee_eth` | ETH | `gas_used` × priority fee (paid to the block builder) |
| `coinbase_tip_eth` | ETH | ETH sent straight to the block builder from inside the transaction |
| `actual_net_usd` | USD | **measured** net profit: the redeemer's own transfers in minus everything out, gas and builder payments included |
| `actual_gross_usd` | USD | measured gross profit: `actual_net_usd` plus gas and every builder payment |
| `actual_status` | text | `measured`; `review` (measurement far from the estimate, estimate shown); `unpriced` (a token without a price); empty: not yet computed |
| `flash_venue` | text | flash loans and swaps detected, comma-separated (`Morpho`, `Balancer,Morpho`, `Uniswap v3 flash swap`…); empty: none |
| `bold_src_curve`, `bold_src_uni_v3`, `bold_src_uni_v4`, `bold_src_aero`, `bold_src_other`, `bold_src_held` | BOLD | where the redeemed BOLD came from within the transaction (`held`: not obtained in it) |
| `coll_value_usd`, `oracle_gap`, `net_edge`, `gross_profit_usd`, `gas_fee_usd`, `builder_tip_usd`, `net_profit_usd`, `net_margin` | | *legacy*: the first estimate, at Uniswap prices. Kept for history and used as the estimate where no measurement exists. The site's figures come from the curated view `redemption_results` |

## `redemption_events`

One row per redemption per branch: Liquity's `Redemption` event of each branch's TroveManager. **Key:** (`tx_hash`, `log_index`).

| Column | Unit | Meaning |
|---|---|---|
| `tx_hash`, `log_index` | | the event |
| `branch` | | branch redeemed |
| `bold_attempted` | BOLD | BOLD asked from this branch |
| `bold_redeemed` | BOLD | BOLD actually redeemed |
| `coll_sent` | collateral | collateral sent to the redeemer |
| `coll_fee` | collateral | redemption fee left in the troves |
| `coll_price` | USD | Liquity's oracle price of the collateral |
| `redemption_price` | USD | the price used to size the collateral paid out (can exceed the oracle price for wstETH and rETH) |
| `coll_market_price` | USD | the collateral's on-chain market price: Uniswap ETH/USDC at the redemption × the token's exchange rate |

## `redemption_troves`

One row per trove redeemed, in processing order. **Source:** Liquity's `TroveOperation` and `TroveUpdated` logs in the redemption's
receipt. **Key:** (`tx_hash`, `log_index`); `log_index` gives the processing order.

| Column | Unit | Meaning |
|---|---|---|
| `branch`, `trove_id` | | the trove |
| `interest_rate` | % | the trove's annual rate at the redemption |
| `debt_redeemed` | BOLD | debt cancelled |
| `coll_redeemed` | collateral | collateral sent to the redeemer |
| `fee_coll` | collateral | redemption fee left in the trove |
| `debt_after`, `coll_after` | BOLD, collateral | what remained in the trove (for batched troves, derived from the batch's shares) |
| `batch_manager` | address | the trove's batch manager at that moment, if it was in a batch |

## `trove_ops`

Every trove operation other than redemptions. **Source:** the TroveManagers' `TroveOperation` events, through Etherscan.
**Key:** (`tx_hash`, `log_index`).

| Column | Unit | Meaning |
|---|---|---|
| `branch`, `trove_id`, `block`, `timestamp` | | the trove and when |
| `operation` | text | `openTrove`, `openTroveAndJoinBatch`, `adjustTrove`, `adjustTroveInterestRate`, `closeTrove`, `liquidate`, `setInterestBatchManager`, `removeFromBatch`, `applyPendingDebt` |
| `interest_rate` | % | the annual rate after the operation |
| `debt_change` | BOLD | borrowed (+) or repaid (−); upfront fee not included |
| `upfront_fee` | BOLD | upfront fee added to the debt |
| `coll_change` | collateral | added (+) or withdrawn (−) |

## `batch_events`

Every update of an interest-rate batch. **Source:** the TroveManagers' `BatchUpdated` events, through Etherscan.
**Key:** (`tx_hash`, `log_index`).

| Column | Unit | Meaning |
|---|---|---|
| `branch`, `manager` | | the batch (manager address, lowercase) |
| `block`, `timestamp` | | when |
| `operation` | text | `registerBatchManager`, `setBatchManagerAnnualInterestRate`, `lowerBatchManagerFee`, `applyBatchInterestAndFeePermissionless`, `joinBatch`, `exitBatch`, `troveChange` |
| `debt` | BOLD | the batch's debt after the operation |
| `interest_rate` | % | the batch's annual rate |
| `interest_rate_raw` | 1e18 = 100% | the same at full precision, to tell a real change from an update to the same rate |
| `management_fee` | % | the batch's annual management fee |
| `upfront_fee` | BOLD | upfront fee charged to the batch (an early rate change) |

## `branch_samples`

Each branch's state over time. **Source:** contract reads at the trove snapshot's block after every update; a history filled every 2
hours from 20 August 2026, and earlier samples from 25 May 2026. **Key:** (`branch`, `block`).

Retention: every sample of the last 7 days; before that, the latest in each 2-hour step (UTC).

| Column | Unit | Meaning |
|---|---|---|
| `branch`, `block`, `timestamp` | | the branch and the block read |
| `debt` | BOLD | the branch's total debt (`getEntireBranchDebt`) |
| `sp_deposits` | BOLD | its Stability Pool deposits (`getTotalBoldDeposits`) |
| `avg_rate` | % | debt-weighted average interest rate: ActivePool `aggWeightedDebtSum` ÷ `aggRecordedDebt` (batch management fees not included) |
| `interest` | BOLD a year | interest the branch's troves pay at their current rates (`aggWeightedDebtSum` ÷ 1e36) |
| `pending_sp_yield` | BOLD | yield accrued to the pool and not yet minted (`calcPendingSPYield`) |
| `sp_minted` | BOLD | BOLD minted to the pool since the previous sample (75% of interest and upfront fees: BOLD transfers from the zero address to the pool) |
| `sp_minted_incident` | BOLD | the part of `sp_minted` from upfront fees paid in an exploit's transactions |

Samples from 25 May to 20 August 2026 were read once, after the 2-hour history, for the figures that look back 180 days: the debt
bridge and the Stability Pools. Their BOLD mints were read separately and stored in them (most of these samples carry mints), so the
Stability Pools' 180-day yield counts every mint. They are not in `batch_managers.json`, whose window is 90 days.

## `liquidations`

Every liquidation event. **Source:** the TroveManagers' `Liquidation` events, and each transaction's receipt. One event can cover
several troves liquidated in the same transaction. **Key:** (`tx_hash`, `log_index`).

| Column | Unit | Meaning |
|---|---|---|
| `branch`, `block`, `timestamp` | | where and when |
| `debt_offset_sp`, `coll_sent_sp` | BOLD, collateral | debt cancelled against the Stability Pool; collateral sent to it |
| `debt_redistributed`, `coll_redistributed` | BOLD, collateral | moved to the branch's other troves |
| `price` | USD | Liquity's price used by the liquidation |
| `pool_at` | BOLD | the pool's deposits at that moment (deposits made earlier in the same transaction included) |
| `jit_count`, `jit_bold`, `jit_coll` | count, BOLD, collateral | just-in-time deposits: how many, the BOLD of theirs used, the collateral they received |
| `jit_detail` | JSON | per just-in-time depositor: [address, BOLD in, BOLD out, BOLD used, collateral] |
| `cex_eth_usd` | USD | ETH's exchange price at that minute |

## `sp_deposit_updates`

Every change of a Stability Pool deposit. **Source:** the pools' `DepositUpdated` events. **Key:** (`tx_hash`, `log_index`).

| Column | Unit | Meaning |
|---|---|---|
| `branch`, `depositor` | | the pool and the depositor |
| `block`, `timestamp` | | when |
| `new_deposit` | BOLD | the deposit after the change |
| `stashed_coll` | collateral | collateral gains left in the pool (not claimed) |

## `pool_events`

BOLD bought from the four BOLD/USDC pools. **Source:** the pools' swap events, and Curve's liquidity events for purchases made by
adding USDC and taking out BOLD alone. Swaps selling BOLD into a pool are not stored. **Key:** (`pool`, `tx_hash`, `log_index`).

| Column | Unit | Meaning |
|---|---|---|
| `pool` | | `curve`, `uni_v3`, `uni_v4`, `aero` |
| `block`, `timestamp` | | when |
| `kind` | | `swap`, `add`, `remove` |
| `bold_out` | BOLD | BOLD out of the pool (bought, or withdrawn alone in a `remove`) |
| `bold_in` | BOLD | BOLD added as liquidity (`add` only) |

## `addresses`

Redeemer addresses: senders and the contracts they call.

| Column | Meaning |
|---|---|
| `address` | the address |
| `is_contract` | 1 for a contract redeemers call, 0 for a sender |
| `deployer`, `created_tx` | the account that created the contract, and the creation transaction (Etherscan) |
| `ens` | primary ENS name, verified forward and back |
| `deployer_checked_at`, `ens_checked_at` | when each was last looked up (ms) |

## `trove_snapshot` and `sp_snapshot`

The latest snapshot, one row each, as a JSON document read at one block.

- `trove_snapshot` (`taken_at`, `block`, `data`): every open and zombie trove with its owner, debt, collateral, rate, batch manager
  and permissions; the branches' debt, collateral, pool deposits, prices and thresholds; every batch manager's settings.
- `sp_snapshot` (`block`, `data`): every Stability Pool depositor's deposit and claimable gains.

Only the latest is in the database. Each weekly release (from 28 December 2026) keeps that week's, in its snapshots file.

## `sync_state`

How far each part of the job has read. Internal; kept for completeness.
