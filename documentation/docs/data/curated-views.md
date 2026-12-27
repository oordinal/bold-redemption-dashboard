# Curated views

The curated views give the figures exactly as the site shows them. They are SQL views stored in the released database (from the first
release, Monday 28 December 2026), so their definitions can be read with any SQLite tool:

```sql
SELECT sql FROM sqlite_master WHERE name = 'redemption_results';
```

## How they are made

`redemption_shown` is the site's own query of the figures shown for each redemption, copied verbatim from the dashboard's code
(`queries.js`, `SHOWN`) when the release is built. The two readable views are built on top of it. Every release is checked against the
site: the totals of the reference queries must equal the figures the site's code computes on the same data, or the release is not
published.

## `redemption_results`

One row per redemption, with the figures the site shows for it.

| Column | Meaning |
|---|---|
| `tx_hash`, `block`, `timestamp`, `sender`, `contract_called`, `via_contract`, `branches`, `amount` | from `redemptions` (`contract_called` is `to_address`) |
| `bold_price` | BOLD's reference price in the block before (Curve, else Uniswap v3, else v4) |
| `discount_pct`, `discount_usd` | BOLD's discount to $1 at that price; in USD, `amount × (1 − bold_price)` |
| `fee_usd`, `fee_pct` | the redemption fee |
| `oracle_gap_pct` | the collateral's value at ETH's exchange price above Liquity's redemption price, weighted by BOLD across branches (the Uniswap-based value where no exchange price exists) |
| `oracle_gap_usd` | the same in USD: the collateral at the exchange price minus at the redemption price (empty without an exchange price) |
| `estimated_gross_usd` | the gross profit estimated at reference prices: the collateral at the exchange price minus the BOLD at its pool price |
| `gross_profit_usd` | the shown gross profit: measured (net profit + gas + builder payments) where measured, the estimate otherwise |
| `net_profit_usd` | the shown net profit: measured where it exists, the estimate otherwise |
| `gas_usd`, `builder_usd` | gas (base fee) and builder payments (priority fee + direct payments), at Liquity's oracle ETH price |
| `measured` | 1 if the profit figures are measured (`~` on the site otherwise) |
| `measurement_status` | `measured`, `review` or `unpriced` (see [Profit](../methodology/profit.md#measuring-what-the-redeemer-kept)) |
| `distorted` | 1 if Uniswap ETH/USDC was 3% or more from the exchange price (from Liquity's oracle price where no exchange price) |
| `exploit` | 1 if the transaction belongs to an exploit (table `incidents`) |
| `flash_venue`, `bold_src_*` | financing and BOLD sources, from `redemptions` |
| `eth_onchain_usd`, `eth_exchange_usd`, `oracle_eth_usd` | ETH's price on Uniswap, on the exchanges, and Liquity's |

The site's rules, applied with these columns:

- **Volumes** (BOLD redeemed) count every row.
- **Profit totals** leave out `exploit = 1` and keep distorted rows.
- **Averages** (discount, oracle gap) and the profit breakdown leave out both `exploit = 1` and `distorted = 1`.

## `redemption_branches`

One row per redemption and branch (one `Redemption` event).

| Column | Meaning |
|---|---|
| `tx_hash`, `log_index`, `branch` | the event |
| `bold_attempted`, `bold_redeemed`, `coll_sent`, `coll_fee` | from `redemption_events` |
| `oracle_price`, `redemption_price` | Liquity's oracle price and the price used to size the collateral |
| `market_price_onchain` | the collateral's on-chain price (Uniswap ETH/USDC × the token's rate) |
| `market_price_exchange` | the same rescaled to ETH's exchange price |
| `oracle_gap_pct` | `market_price_exchange ÷ redemption_price − 1`, in % |

## Context tables

| Table | Content |
|---|---|
| `meta` | one row per key: `schema_version`, `release`, `as_of_ms` and `as_of` (the data time: the trove snapshot's time), `snapshot_block`, `last_block`, `first_redemption`, `last_redemption`, `code_commit`, `licence`, `source`, `documentation` |
| `incidents` | the exploit transactions: `tx_hash`, `incident_id`, `name`, `date`, `note` |
