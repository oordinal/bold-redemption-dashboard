# Stability Pools

One column per Stability Pool, over 7, 30, 90 or 180 days: its size, its yield, the liquidations it absorbed and the collateral it
received, the interest paid to depositors, how its size changed, what 10,000 BOLD deposited at the start of the period became, and
the just-in-time deposits that took part in its liquidations.

## What it shows

| Figure | Definition |
|---|---|
| **In the pool** | the pool's BOLD deposits now |
| **Yield** | BOLD paid to depositors over the period, as a simple yearly rate (APR) on the pool's time-weighted deposits |
| **Liquidations** | number of liquidations the pool absorbed in the period, and the debt it repaid |
| **Received** | collateral the pool received from them, and its value at today's price |
| **Interest paid** | BOLD paid to depositors over the period |
| **Pool change** | the pool's size now against its size at the start of the period |
| **For 10K BOLD deposited** | what a deposit of 10,000 BOLD made at the start of the period became: the BOLD still in the pool, the BOLD turned into collateral, the interest earned in BOLD and the collateral received from liquidations, kept apart |
| **Just-in-time deposits** | how many, in how many of the period's liquidations, the BOLD of theirs used and the collateral they took |

## Data sources

- **Branch samples** (`branch_samples`): pool deposits, BOLD minted to the pool, yield not yet minted.
- **Liquidations** (`liquidations`): debt absorbed, collateral sent, the pool at that moment, Liquity's price, just-in-time
  deposits. Read from each liquidation's transaction receipt.
- **Trove snapshot**: each collateral's price now (ETH on Uniswap × the token's exchange rate).

## Update frequency

Every data update. Liquidations of the last 180 days are published in `mobile.json` (`pools`).

## Transformations

**Yield and interest paid:** from the 2-hour samples (the latest in each 2-hour step), starting at the last sample at or before the
start of the period:

```
paid  = Σ BOLD minted to the pool after the start + (not yet minted now − not yet minted at the start)
yield = paid ÷ time-weighted average deposits ÷ years × 100
```

**Pool change:** `deposits now ÷ deposits at the start sample − 1`.

**A deposit through liquidations**, as Liquity computes it: at each liquidation, a deposit gives up `debt absorbed ÷ pool` of
itself and receives `collateral ÷ pool` of the collateral, with the pool counted at the moment of the liquidation (just-in-time
deposits included).

**10K BOLD deposited at the start:** that replay for 10,000 BOLD from the start of the period. Its interest uses the pool's yield
index (the cumulative BOLD paid per BOLD deposited, from the samples) applied to the BOLD the deposit still held at each moment.

**Just-in-time deposit:** more than 1 BOLD added to the pool just before a liquidation and withdrawn right after it, in the same
transaction.

## How it is drawn

- Figures in two rows per pool; the 10K deposit as a bar split between "still BOLD" (blue) and "turned into collateral" (violet),
  with interest in BOLD and liquidation gains in collateral shown as two figures, never added together.
- Periods: 7D, 30D (default), 90D, 180D.

## Caveats

- The yield counts BOLD only. Liquidation gains are paid in collateral and shown separately; at the moment of each liquidation the
  collateral is worth about 5% more than the BOLD it replaced, at Liquity's price.
- The value of the collateral received "now" moves with the price of ETH.
- BOLD minted to the pool from upfront fees paid in an exploit's transactions is included in the yield and named on hover.
- The 180-day figures reach back before the 2-hour history (20 August 2026) to samples from 25 May 2026; the BOLD minted to the pools in
  that time was read separately and stored with those samples, so the 180-day yield counts every mint.

## Code references

- `stabilitypool.js`: `poolStats()` (yield, paid, start, yield index), `spExport()`, `replay()`.
- `public/index.html`: `spRender()`, `spPoolReturn()`, `spReplay()`, `spIncome()`.
