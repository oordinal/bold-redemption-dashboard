# Branch cards

One card per branch (WETH, wstETH, rETH) at the top of the Branches tab: its debt, its share of redemptions, its average rate, its
pool yield, what was redeemed from it, how much of its debt its Stability Pool covers, and its collateral ratio against Liquity's
thresholds.

## What it shows

| Figure | Definition |
|---|---|
| **Troves** | number of active troves on the branch (open, at least 2,000 BOLD of debt) |
| **Debt** | the branch's total debt (`getEntireBranchDebt`) |
| **Share of redemptions** | the share of the next redemption this branch would take: its unbacked debt ÷ the unbacked debt of all branches; by debt if no branch has unbacked debt; 0 for a branch below its shutdown ratio |
| **Average rate** | the debt-weighted average interest rate of the branch's troves, management fees not included |
| **Pool yield, 7 days** | the BOLD paid to the branch's Stability Pool over the last 7 days, as a simple yearly rate on its time-weighted deposits |
| **now** (under the yield) | 75% of the branch's interest a year ÷ the pool's deposits, at the latest sample |
| **Redeemed, 30 days** | BOLD redeemed from the branch's troves in the last 30 days, exploit redemptions included |
| **Stability Pool covers** | pool deposits ÷ debt, with the pool's BOLD under the bar |
| **Collateral ratio** | the branch's total collateral ratio (TCR): its collateral at Liquity's oracle price ÷ its debt, and its state |

The state next to the collateral ratio is *normal* above the critical ratio (CCR), *critical: borrowing restricted* between the
shutdown ratio (SCR) and the CCR, and *below the shutdown ratio* under the SCR.

## Data sources

- **Trove snapshot** (contract reads at one block): debt, collateral, pool deposits, oracle price, MCR, CCR and SCR of each branch;
  the active troves.
- **Branch samples** (table `branch_samples`): average rate, interest a year, pool deposits and BOLD minted to the pool.
- **Redemptions** (table `redemption_events`): BOLD redeemed per branch.

## Update frequency

Every data update (every 10 minutes). All figures are as of the latest snapshot.

## Transformations

**Share of redemptions**, as Liquity's `CollateralRegistry` splits a redemption:

```
redeemable(b) = TCR(b) ≥ SCR(b)
unbacked(b)  = redeemable(b) ? max(debt(b) − pool(b), 0) : 0
share(b)      = unbacked(b) / Σ unbacked       if Σ unbacked > 0
              = debt(b) / Σ debt(redeemable)      otherwise
```

**Average rate:** ActivePool `aggWeightedDebtSum ÷ aggRecordedDebt` at the latest sample.

**Pool yield, 7 days:** from the branch samples, starting at the last sample at or before 7 days before the latest:

```
paid      = Σ BOLD minted to the pool after the start sample + (yield not yet minted now − yield not yet minted at the start)
deposits  = time-weighted average of the pool's deposits between the start sample and the latest
yield     = paid ÷ deposits ÷ (span in years) × 100
```

It is a simple annual rate (APR), not compounded. Liquidation gains, paid in collateral, are not included, as in Liquity's own
app. BOLD minted to the pool from fees paid in an exploit's transactions is included.

**Yield now:** `0.75 × interest a year ÷ pool deposits × 100` at the latest sample: the rate at which the pool is accruing from
interest alone, without upfront fees.

## How it is drawn

- The coverage bar runs from 0 to 100% of the debt, in the branch's colour.
- The collateral-ratio bar runs from 100% to a common maximum for the three cards (the larger of twice the highest CCR and 1.1 × the
  highest TCR), so the three bars share one scale. A mark shows the CCR. The bar turns amber or red when the branch is critical or
  below its shutdown ratio.

## Caveats

- The share of redemptions is that of the **next** redemption, with the pools as they are now. It changes with every deposit,
  withdrawal, borrowing and redemption.
- The average rate leaves out batch management fees, so it understates what batched troves pay.
- Over 7 days, a single large upfront fee or a large deposit can move the pool yield noticeably. The yield now does not include
  upfront fees.

## Code references

- `mobile.js`: `branches` in `mobileData()` (share, rates, yields, redeemed, thresholds).
- `public/index.html`: `renderBranchCards()`, `poolYield()`.
- `batchmanagers.js`: branch samples; `troves.js`: the snapshot.
- Reference query 11 (planned).
