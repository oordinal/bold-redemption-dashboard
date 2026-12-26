# Weekly net profit

A bar chart of the redeemers' net profit per week over the chart range, in USD, after gas and builder payments.

## What it shows

One bar per week (Monday to Sunday, UTC): the sum of the net profit of that week's redemptions. The total over the range is in the
corner. A week can be negative.

## Data sources

Table `redemptions`: the shown net profit (measured, or the estimate where no measurement exists). See
[Headline figures](headline-figures.md#transformations).

## Update frequency

Every data update.

## Transformations

```
bar(w) = Σ net profit of redemptions in week w and in the chart range
```

Exploit redemptions are left out. Distorted redemptions are included. Redemptions without a profit figure (below 1 BOLD, or with no
BOLD price at the time) are left out.

## How it is drawn

As [Weekly BOLD redeemed](weekly-bold-redeemed.md): rounded bars, compact USD axis, the Typical weeks scale.

## Caveats

- Values are in USD at Liquity's oracle ETH price at each redemption.
- The week of 26 October 2026 includes the gain of the distorted redemptions of 29 October (see
  [Weekly breakdown](weekly-breakdown.md)).

## Code references

- `public/index.html`: `renderWeeklyChart()` (`profitChart`).
- Reference query 2 (planned).
