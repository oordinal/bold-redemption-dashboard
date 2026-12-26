# Liquidation scenarios

With today's positions, what would happen to each branch if the price of ETH fell by 5, 10, 20, 30, 40 or 50%: how many troves
would be liquidated, how much of each Stability Pool they would use, what the pool would receive, and whether the branch would fall
below its critical or shutdown ratio.

## What it shows

Per branch, for the fall selected (−30% by default):

| Figure | Definition |
|---|---|
| **Pool used** | debt the pool would absorb ÷ the pool's deposits now |
| **Troves** | number of troves that would fall below the minimum collateral ratio, and their debt |
| **The pool would receive** | collateral the pool would receive for the BOLD it absorbs; its gain at the moment of liquidation; and its gain or loss at the scenario's price |
| **Redistributed** | debt beyond what the pool can absorb, moved to the branch's other troves |
| **Branch after** | a warning if the branch's collateral ratio would end below its critical or shutdown ratio |

## Data sources

**Trove snapshot**: every active and zombie trove's debt and collateral; each branch's debt, collateral, pool deposits, oracle price
and thresholds.

## Update frequency

Every data update.

## Transformations

For a fall of *d*%, the scenario's price is `p = oracle price × (1 − d)`. wstETH and rETH fall with ETH.

1. Every trove whose collateral ratio at *p* would be below the MCR is selected. Each is liquidated at the price at which it
   reaches the MCR (`debt × MCR ÷ collateral`, at most today's price), highest first, as the falling price would reach them.
2. The pool absorbs troves while it lasts: Liquity keeps 1 BOLD in it, so `available = deposits − 1`.
3. For each trove (or the part the pool can absorb), the pool receives `debt × 1.05 ÷ liquidation price` in collateral, at most the
   trove's collateral less Liquity's gas compensation (0.5% of the collateral, at most 2 units).
4. The rest of the debt is redistributed.
5. The branch's collateral ratio after: remaining collateral × *p* ÷ remaining debt.

```
gain at liquidation   = Σ collateral received × liquidation price − debt absorbed
gain at the scenario  = collateral received × p − debt absorbed
```

## How it is drawn

One column per branch, as the branch cards: two figures, a bar of the pool used (red when the pool would be emptied), and a
sentence on what the pool would receive. A note gives ETH's price at Liquity's oracle now and in the scenario.

## Caveats

- **A picture of today, not a forecast.** As the price falls, borrowers add collateral, repay or close, depositors join or leave the
  pools, and redemptions change the troves.
- Liquidations are assumed to happen as the price passes each trove's threshold. A fast fall could liquidate several at a lower
  price.
- wstETH and rETH are assumed to follow ETH exactly.

## Code references

- `public/index.html`: `spDropScenario()`, `spRenderDrop()`.
