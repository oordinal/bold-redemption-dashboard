# Batch Manager monitor

Every interest-rate batch, compared with the other troves of its branch: what a trove in the batch paid over the last 90 days, how
much of the rate came from early rate changes, how often its troves were redeemed, and where the batch stands in today's queue.

## What it shows

**Tiles** (following the branch filter):

| Tile | Definition |
|---|---|
| **Debt in batches** | debt of all batches now, and its share of the debt |
| **Managers with troves** | batches holding debt, of those registered |
| **Rate changes, 7 days** | rate changes in the last 7 days, and how many were early |
| **Rate-change fees, 7 days** | upfront fees charged to batch troves for early changes in the last 7 days |

**Share of the debt now**: one bar of every batch's debt and the debt of troves not in a batch. The five largest batches have their
own colour, kept on every branch filter; the others are grouped.

**The table** (one row per batch; batches without debt on request):

| Column | Definition |
|---|---|
| **Manager** | name (operator and strategy), branch; tags *N days* (registered less than 85 days ago), *small* (under 50K BOLD of average debt), *Frequent rate changes* |
| **Debt** | debt and troves in the batch now |
| **Rate now** | the batch's interest rate and annual management fee |
| **Rate with fees · 90d** | what a trove that stayed in the batch for the whole period paid, as a yearly rate; below it, the difference from the other troves on its branch |
| **Rate-change fees · 90d** | upfront fees from early rate changes, as extra interest a year; below it, the number of early changes |
| **Redeemed · 90d** | BOLD redeemed from the batch's troves as a share of its average debt, next to the same share for its branch |
| **In front now** | BOLD that would have to be redeemed across all branches before the batch is reached, coloured as in the trove overview |

Sorted by default by the rate with fees against the branch, cheapest first (small batches after), or by debt.

**An opened row** adds its debt over 90 days (after each of its events, with its rate changes marked: ▲ yellow a raise, ▲ red an
early raise, ▼ green a cut), its share of all BOLD debt and of its branch's, and the breakdown of its rate with fees over 30, 90 or
180 days.

## Data sources

- **Batch events** (`batch_events`): every rate change, fee change, debt change and upfront fee of every batch.
- **Branch samples**: each branch's debt over the period.
- **Redemptions** (`redemption_troves`): redemptions matched to each batch's troves at the time.
- **Real rate** (`realrate.json`): each batch's and each trove's interest, management fee and rate-change fees over 30, 90 and 180
  days.
- **Trove snapshot**: troves, debt and the queue now.
- **Names**: Liquity's list of known delegates (re-read daily); for the few managers it does not cover, a short table kept in the
  site's code, with names looked up by hand on Etherscan or ENS.

Published as `batch_managers.json` and `realrate.json`.

## Update frequency

Every data update.

## Transformations

**Period:** the last 90 days, or since the batch registered when that is shorter. Every figure covers the batch's own time,
annualised where it is a rate.

**Early rate change:** a rate change made earlier than 7 days after the previous rate update. Liquity charges the batch an upfront fee of 7 days
of interest at the branch's average rate, shared by its troves in proportion to their debt. An update that keeps the same rate costs
nothing but restarts the 7 days (told apart with `interest_rate_raw`).

**Rate with fees:** as paid by a trove that stayed in the batch for the whole period:

```
rate with fees = time-average of the interest rate
               + time-average of the management fee
               + Σ (upfront fee of each early change / batch debt when it was charged) / years
```

Each fee counts as a share of the batch's debt at that moment, so troves joining or leaving do not move the figure; only the
manager's choices do.

**Against the other troves:** each batch is compared with the other troves on its branch over the same period (in other batches or
self-managed), not with a branch average it might dominate. Their figure is the **debt-weighted median** of their rate with fees
(interest, management fee, rate-change fees), weighted by debt × days: half of their debt paid more, half less. Only troves open
today count, each in the batch it is in now. No comparison is shown when the other troves are under 2% of the branch.

- Green: 0.25 points or more below the other troves.
- Amber: 1 point or more above them.

**Redeemed · 90d:** `Σ BOLD redeemed from the batch's troves / the batch's time-weighted average debt`, and for the branch
`Σ BOLD redeemed from the branch / its time-weighted average debt`. Redeemed debt can be borrowed again and redeemed again, so this
can exceed 100%.

**In front now:** the system-wide distance (see [Troves](index.md#the-queue)) of the batch's first trove in the queue.

**Raises just above another batch:** a raise that takes a batch from at or below another batch's rate to above it, within 3 hours
after that other batch raised its own. **Frequent rate changes:** 5 or more early changes, or 4 or more such raises, in the last 7
days.

## How it is drawn

Tiles, the share bar, then the table; each column's definition is on hover. The opened row's chart is a step line of the batch's
debt with markers at its rate changes.

## Caveats

- **Redemptions are shown apart**, not spread over the batch: they fall only on the troves redeemed. A lower rate is cheaper but
  redeemed more; the columns side by side show that trade-off. A redeemed trove's own [Real rate](../real-rate/index.md) includes
  its cost of redemptions.
- Borrowing and re-borrowing fees depend on each borrower and are left out.
- The redemptions of the K3 Capital exploit are included: those troves were redeemed. Where a batch has them, a note explains.
- Batches younger than 85 days and small batches are tagged: a few troves or one redemption move their figures a lot.

## Code references

- `batchmanagers.js`: `syncBatchManagers()`, `batchManagersExport()`, `managerNames()`.
- `realrate.js`: each batch's real rate.
- `public/index.html`: `fairBatch()`, `fairBench()`, `fairBranchRedeemed()`, `fairQueue()`, `BM_COLS`.
- Reference query 12 (planned).
