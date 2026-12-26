# Latest liquidations

A table of the liquidations of the last 180 days, newest first. Each row opens what the pool absorbed and received, the
just-in-time deposits, and what a 10,000 BOLD deposit gave and got.

## What it shows

| Column | Definition |
|---|---|
| **Time** | block time of the liquidation |
| **Pool** | the branch whose Stability Pool absorbed it |
| **Absorbed** | debt cancelled against the pool, in BOLD (burned from the pool) |
| **Pool used** | absorbed ÷ the pool's BOLD at that moment (wide screens) |
| **Received** | collateral sent to the pool |
| **Gain** | collateral value at Liquity's price ÷ debt absorbed − 1 |

**An opened row** adds: the number of troves liquidated, the transaction, Liquity's price, the gain at the exchange price (WETH
only), any debt redistributed to other troves, per 10,000 BOLD deposited (BOLD used, collateral received, gain in USD), and each
just-in-time deposit with its share of the liquidation.

## Data sources

- **Liquidations** (`liquidations`): the TroveManagers' `Liquidation` events, read through Etherscan; then each transaction's
  receipt for the pool's BOLD at that moment, Liquity's price and the just-in-time deposits.
- **Exchange price** of ETH at that minute (Coinbase and Bitstamp).

## Update frequency

Every data update. The table shows 8 rows, then all on request.

## Transformations

```
pool used                  = debt absorbed / pool at the liquidation
gain                       = collateral × Liquity's price / debt absorbed − 1
gain at the exchange price = collateral × exchange price / debt absorbed − 1         (WETH only)
per 10,000 BOLD:  used = debt absorbed × 10,000 / pool;  received = collateral × 10,000 / pool
```

The pool at the liquidation includes deposits made earlier in the same transaction, so just-in-time deposits count as depositors
for that moment.

## How it is drawn

A table like the redemption feed. The gain is green. The opened row shows four figures, then two lists side by side (for the pool;
per 10,000 BOLD deposited).

## Caveats

- One row is one `Liquidation` event: a transaction that liquidates several troves together is one row, with the number of troves
  in its detail.
- The gain at Liquity's price reflects the liquidation penalty (about 5%). At the exchange price it can be higher or lower.
- For wstETH and rETH no exchange-price gain is shown.

## Code references

- `troveops.js`: `syncLiquidations()`; `stabilitypool.js`: the receipts and just-in-time deposits; `spExport()`.
- `public/index.html`: `spRenderLiqs()`, `spLiqDetail()`.
- Reference query 13 (planned).
