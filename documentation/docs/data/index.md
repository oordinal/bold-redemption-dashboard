# The dataset

The dataset is the database behind boldbot.io: every redemption, trove operation, batch event, liquidation, Stability Pool
deposit and pool swap of Liquity V2 since its launch on 19 May 2025, plus each branch's state over time.

## Two layers

**Raw tables** keep what was read from the chain and the APIs, as recorded. They are complete and close to the source, but some
columns need care: units differ, and a few columns are early estimates kept for history (marked *legacy*).

**Curated views** give the figures exactly as the site shows them, under readable names. Their definitions are SQL stored in the
database, so anyone can read how each shown figure is derived from the raw columns.

| Layer | Content | Page |
|---|---|---|
| Raw tables | 13 tables, one per source | [Raw tables](raw-tables.md) |
| Curated views | `redemption_results`, `redemption_branches` | [Curated views](curated-views.md) |
| Context | `meta` (versions, data time), `incidents` (exploit transactions) | [Curated views](curated-views.md#context-tables) |

Start with the curated views to reproduce a figure of the site; use the raw tables to build something new.

## Conventions

| Item | Convention |
|---|---|
| Time | `timestamp` columns are **milliseconds** since 1970-01-01 UTC, at the block's time. `block` is the Ethereum block number. |
| BOLD amounts | in BOLD (not in wei), as floating-point numbers |
| Collateral amounts | in units of the branch's token: WETH, wstETH or rETH |
| Percentages | columns named `…_pct`, `spread`, `oracle_gap`, `interest_rate`, `management_fee` and `avg_rate` are in **percent** (`0.5` means 0.5%) |
| Ratios | inside the trove snapshot's JSON, Liquity's thresholds (`mcr`, `ccr`, `scr`) are ratios (`1.1` means 110%) |
| US dollars | valued at the price named in the column's description: Liquity's oracle, the exchanges, or a pool |
| Identifiers | trove IDs are 0x-prefixed 32-byte hex; addresses are 0x-prefixed hex, lowercase; branches are `WETH`, `wstETH`, `rETH` |
| Joins | `tx_hash` links `redemptions`, `redemption_events` and `redemption_troves`; (`branch`, `trove_id`) links the trove tables |

## Scale

On 25 December 2026 the database held (about 33 MB as SQLite):

| Content | Rows |
|---|---|
| Redemptions (transactions) | 3,140, for 63.4M BOLD, the exploit's and the distorted ones included |
| Redemptions per branch (`Redemption` events) | 9,751 |
| Trove redemptions (one trove redeemed by one call) | 10,147, on 427 distinct troves |
| Trove operations other than redemptions | 11,064, on 1,208 distinct troves |
| Batch events | 6,392, from 38 batch managers |
| Branch samples | 9,372 |
| Liquidation events | 72 |
| Stability Pool deposit changes | 45,641, from 989 depositors |
| BOLD purchases from the pools | 24,474 |
| Redeemer addresses | 236 |

A trove redeemed many times appears once per redemption in the trove redemptions, so they far outnumber the troves redeemed. Each
release's manifest gives the exact row count of every table.

## What it does not contain

- **Subscriber data** of the Telegram bot: never published.
- **A history of trove snapshots** before the first release: only the latest snapshot is kept in the database. From the first
  release on, each weekly release keeps that week's snapshot.
- **Gas and swap costs of borrowers**: a borrower's own transaction costs are not recorded.
