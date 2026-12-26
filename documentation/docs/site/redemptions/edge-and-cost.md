# Edge and cost

A ring next to the Weekly breakdown that sums its six components over the chart range: where the profit came from (edge) and where
it went (cost).

## What it shows

- Switch between **Edge** and **Cost**. Each segment is one component's total, as a share of its side.
- In the centre: the side's total; around it, the net profit (edge minus cost) and the margin.
- The number of redemptions counted.

## Data sources

The same per-redemption components as the [Weekly breakdown](weekly-breakdown.md#transformations).

## Update frequency

Every data update.

## Transformations

For every redemption in the chart range with a profit figure and a BOLD price (exploit left out):

```
for each of the six components c:
    if c > 0: edge[c]  += c
    if c < 0: cost[c'] += −c        (c' = the negative side's name: oracle gap negative, BOLD premium, trading costs vs exchange price)
E = Σ edge, C = Σ cost
net    = E − C                                  (= Σ net profit)
margin = net / Σ (amount × market_price) × 100
```

Components below $0.005 are not drawn.

## How it is drawn

A ring with one segment per component, in the Weekly breakdown's colours, and a list beside it with each component's amount and
share. Shares below 0.1% are written "<0.1%".

## Caveats

- The ring includes redemptions at distorted prices, as the profit totals do. The Methodology's decomposition and the averages leave
  them out, so their margin can differ.
- On the phone, "From edge to net" sums the components over the redemptions at **normal** prices only, and says so ("summed over
  the N redemptions at normal on-chain prices (of M)"). In a period that contains distorted redemptions the two pages therefore give
  different totals: on 25 December 2026, over 90 days, $45,857 net on the desktop ring against $3,993 on the phone card, the
  difference being the 25 distorted redemptions of 29 October 2026.

## Code references

- `public/index.html`: `ringTotals()`, `renderRing()`, `drawRing()`.
- `mobile.js`: `period()` (`parts`) for the phone.
- Reference query 5 (planned).
