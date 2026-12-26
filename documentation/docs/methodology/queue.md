# The redemption queue

Every trove on the Troves tab shows how much BOLD would have to be redeemed before it is reached, and a colour for how likely a week of
redemptions is to get there. This page explains how both are computed, with a real example.

## Debt in front

Each branch has its own order: its most recent zombie trove first, then troves from the lowest interest rate up, as read from
Liquity's `MultiTroveGetter`. **Debt in front** is the debt of every trove ahead in that order. It answers: how much must this
**branch** give up before the trove is reached?

## From one branch to all branches

Redemptions are not made per branch: each one is split across the three. So the question a borrower cares about is how much must be
redeemed **in total**. Liquity splits in two steps:

1. **While any branch has unbacked debt**, each redemption is split by unbacked debt (debt − pool deposits).
2. **Once none is left**, each redemption is split by total debt.

Each step keeps the branches' shares constant while it lasts, so the total is exact with the queue and the pools as they are now.

![How much a redemption wave takes from one branch](../assets/figures/m_two_step.png)

**Example** (snapshot of 25 December 2026, a WETH trove with 3.40M BOLD of debt in front):

| | Unbacked debt | Share in step 1 | Debt left after step 1 | Share in step 2 |
|---|---|---|---|---|
| WETH | 0.60M | 0.60 ÷ 6.71 = **9%** | 4.57M | 4.57 ÷ 12.66 = **36%** |
| wstETH | 5.65M | 84% | 4.69M | 37% |
| rETH | 0.47M | 7% | 3.40M | 27% |
| All | **6.71M** | | **12.66M** | |

1. The first 6.71M redeemed system-wide takes 9% from WETH: 0.60M. 2.81M of the trove's debt in front is left.
2. After that, WETH gives 36% of each redemption: 2.81M ÷ 0.361 = 7.77M more.
3. In total: 6.71M + 7.77M = **14.48M BOLD** before the trove is reached.

```
U = unbacked debt of all branches      u(b) = the branch's unbacked debt
P = debt left once U is redeemed        p(b) = the branch's part of it
F = debt in front of the trove

distance = F × U / u(b)                 if F ≤ u(b)
         = U + (F − u(b)) × P / p(b)    otherwise
```

A branch below its shutdown ratio is not redeemed at all: its troves are "not reachable now".

## The colours

![The colour bands](../assets/figures/m_queue_bands.png)

The distance is compared with how much is typically redeemed in a week:

- **Average week**: the mean of every 7-day redemption volume of the last 180 days (174 overlapping windows of daily totals, counted
  back from the snapshot). 1.26M on 25 December 2026.
- **Busiest week**: the largest of them. 8.10M on 25 December 2026.

| Colour | Meaning |
|---|---|
| **Red** | an average week would reach the trove |
| **Amber** | only a week as busy as the busiest would |
| **Green** | neither would, or the trove is not reachable now |

The example trove, at 14.48M, is 11.4 average weeks away and beyond the busiest week: green.

## How far a week reaches

The queue bar in a trove's detail marks how far an average week (AW) and the busiest week (BW) would reach into the trove's branch.
The same two steps, run the other way:

```
reach(X) = X × u(b) / U                                if X ≤ U
         = min(u(b) + (X − U) × p(b) / P, debt(b))      otherwise
```

## What it does not account for

!!! warning "A picture of today, not a forecast"
    - **Batches reprice.** A batch in front that raises its rate above the trove moves behind it. In the research, for the troves hit
      unexpectedly, 89% of the debt that had been in front of them had raised its rate above theirs.
    - **Troves refill.** Some troves borrow back after every redemption and absorb redemptions at the front for long periods.
    - **Pools move.** A deposit or withdrawal changes every branch's share. WETH's share went from 0% on 24 December to 9% on 25 December
      2026 after about 640K BOLD left its pool.

    How often each colour was actually redeemed within a week is to be measured (a backtest is planned).

## Where it shows on the site

[Trove overview](../site/troves/trove-overview.md) (Debt in front, System-wide), [A trove's detail](../site/troves/trove-detail.md)
(queue bar, rate scenarios), [Batch Manager monitor](../site/troves/batch-manager-monitor.md) (In front now), the home page's examples and
the [Telegram alerts](../site/alerts.md).
