# Branch trends

A line chart of each branch over 7, 30 or 90 days, in one of three measures: pool coverage, redemption share or average rate.
Beside it, a card with the BOLD redeemed from each branch, or each Stability Pool's yield, over the same period.

## What it shows

**The chart** (one line per branch; switch between measures and periods):

| Measure | Definition |
|---|---|
| **Pool coverage** | the branch's Stability Pool deposits ÷ its debt, in %. A dashed line marks 100%: above it, the pool covers all the branch's debt and the branch takes no part in redemptions |
| **Redemption share** | the share of every redemption the branch would have taken at that moment: its unbacked debt ÷ all branches' unbacked debt (by debt if none is unbacked) |
| **Average rate** | the debt-weighted average interest rate of the branch's troves |

The legend gives each branch's value at the latest sample.

**The card beside it** (switch between Redeemed and Yield; same period as the chart):

| View | Definition |
|---|---|
| **Redeemed by branch** | BOLD redeemed from each branch's troves in the period, its share of the total, and the number of redemptions. The total in the corner includes exploit redemptions, named on hover |
| **Stability Pool yield** | each pool's yield over the period as a simple yearly rate (APR), its rate now, the BOLD paid and the pool's size |

## Data sources

- **Branch samples** (table `branch_samples`): debt, pool deposits, average rate, interest a year, yield not yet minted, BOLD minted.
- **Redemptions** (table `redemption_events`): BOLD redeemed per branch, with the exploit flag from `incidents.json`.

Published in `batch_managers.json` (`branches.<name>.samples` and `.redeemed`) over the last 90 days.

## Update frequency

A new sample is taken at every data update (every 10 minutes). The file published for the chart keeps the latest sample in each
2-hour step of the clock (UTC) over 90 days, plus the very latest sample.

## Transformations

For every sample time *t* (the three branches are read at the same block):

```
coverage(b, t)  = pool(b, t) / debt(b, t) × 100
unbacked(b, t) = max(debt(b, t) − pool(b, t), 0)
share(b, t)     = unbacked(b, t) / Σ unbacked(t) × 100      or, if Σ unbacked(t) = 0, debt(b, t) / Σ debt(t) × 100
rate(b, t)      = aggWeightedDebtSum / aggRecordedDebt (ActivePool), in %
```

**Redeemed by branch:** the sum of `bold_redeemed` per branch for redemptions after the start of the period.

**Stability Pool yield:** as on the [Branch cards](branch-cards.md#transformations), over 7, 30 or 90 days instead of 7: BOLD
minted to the pool plus the change in yield not yet minted, ÷ time-weighted average deposits, ÷ years. **Now:** 75% of the
interest a year ÷ deposits, at the latest sample.

## How it is drawn

| Period | Points drawn | Line |
|---|---|---|
| **7D** | every 2-hour sample | straight segments |
| **30D** | every 2-hour sample | straight segments |
| **90D** | the latest sample in each **8-hour** step of the clock (UTC), plus the latest sample | smooth (monotone) curve |

- The label above the chart states the step: "2-hour steps" for 7D and 30D, "8-hour steps" for 90D, and the time of the latest
  sample.
- The steps are fixed to the clock, so every update draws the same points; only the latest one moves.
- The y-axis starts at 0. Redemption share is capped at 100%.
- Tooltips give every branch's value at the hovered time.
- Each branch's name is written at the end of its line. The three colours (WETH white-grey, wstETH blue, rETH orange) were checked
  to stay distinct under common colour-vision deficiencies.

On the **phone**, the same chart uses the same points: `mobile.json` (`trends`) carries every 2-hour sample of the last 30 days and,
before that, the latest in each 8-hour step, so the two pages draw identical lines. The phone states "One sample every 8 hours."
for 90 days.

## Caveats

- **Short peaks can disappear at 90 days.** With one point per 8 hours, a move that lasted only a few hours shows at 7 or 30
  days but may not at 90. The values themselves are not averaged.
- The redemption share line is the share a redemption **would have** taken at each sample, not the share actually redeemed in
  that interval. The card beside it gives what was actually redeemed.
- The historical share does not leave out a branch below its shutdown ratio, as the samples do not record collateral. The branch
  cards, from the snapshot, do.
- Pool yield over a short period moves with single upfront fees. It counts BOLD paid to depositors only; liquidation gains are in
  [Stability Pools](stability-pools.md).

## Code references

- `public/index.html`: `btSeries()`, `renderBranchTrends()` (`BT_SMOOTH` sets the 8-hour step), `renderBranchSide()`, `poolYield()`.
- `batchmanagers.js`: `batchManagersExport()` (the 2-hour samples); `mobile.js`: `trends`.
- Reference query 6 (planned).
