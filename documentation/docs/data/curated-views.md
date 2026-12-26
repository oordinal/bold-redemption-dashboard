# Curated views

!!! info "Planned"
    The curated views and context tables are part of the first public release. This page describes what they will contain; column
    lists are final once the release is out.

The curated views give the figures exactly as the site shows them. They are SQL views stored in the database, so their definitions
can be read with any SQLite tool:

```sql
SELECT sql FROM sqlite_master WHERE name = 'redemption_results';
```

## `redemption_results`

One row per redemption, with the figures the site shows for it.

| Column | Meaning |
|---|---|
| `tx_hash`, `block`, `timestamp`, `sender`, `amount` | from `redemptions` |
| `net_profit_usd` | the shown net profit: measured where it exists (`actual_status = 'measured'`), the estimate otherwise |
| `gross_profit_usd` | the shown gross profit, on the same rule |
| `measured` | 1 if the profit figures are measured, 0 if estimated (shown with `~` on the site) |
| `gas_usd` | gas (base fee) at Liquity's ETH price |
| `builder_usd` | priority fee plus direct builder payments, at Liquity's ETH price |
| `fee_usd`, `fee_pct` | redemption fee |
| `discount_pct` | BOLD discount at the reference pool price |
| `oracle_gap_pct`, `oracle_gap_usd` | the collateral's value at the exchange price above what the redemption price paid for it |
| `onchain_vs_exchange_usd` | measured gross profit minus the estimated gross profit |
| `distorted` | 1 if Uniswap ETH/USDC was more than 3% from the exchange price |
| `exploit` | 1 if the transaction belongs to an exploit (table `incidents`) |

Rules the site applies, which the view makes explicit:

- Profit totals include distorted redemptions and exclude exploit redemptions.
- Averages (discount, oracle gap, fee) exclude both.
- Volumes (BOLD redeemed) include both.

## `redemption_branches`

One row per redemption and branch: BOLD, collateral and fee per branch, with the branch's oracle and redemption prices and the
collateral's market price at the exchange price.

## Context tables

| Table | Content |
|---|---|
| `meta` | schema version, data time (`as_of`, ms), first and last block, the site's code commit |
| `incidents` | the exploit transactions: tx hash, incident name, date, note |
