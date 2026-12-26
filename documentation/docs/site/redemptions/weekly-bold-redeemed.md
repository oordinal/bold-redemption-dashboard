# Weekly BOLD redeemed

A bar chart of the BOLD redeemed per week over the chart range.

## What it shows

One bar per week (Monday to Sunday, UTC): the BOLD redeemed that week. The total over the range is in the corner. Weeks with
exploit redemptions show that part hatched on top of the bar.

## Data sources

Table `redemptions` (`amount`, `timestamp`); `incidents.json` for the exploit part.

## Update frequency

Every data update. The current week grows until Sunday 24:00 UTC.

## Transformations

```
week(r)        = the Monday 00:00 UTC of the redemption's day
bar(w)         = Σ amount of redemptions in week w and in the chart range
exploit part   = the same sum over exploit redemptions
```

Weeks without redemptions show as 0.

## How it is drawn

- Bars with rounded tops, 90% of the week's width.
- y-axis in BOLD, compact (K, M); the Typical weeks scale applies (see [Chart range](chart-range.md)).
- The tooltip gives the week and its BOLD, and the exploit's part where there is one.

## Caveats

- The first and last weeks of a range can be partial.
- Every BOLD redeemed counts, exploit included: the chart shows what left the troves, whoever redeemed it.

## Code references

- `public/index.html`: `weekly()`, `renderWeeklyChart()` (`volumeChart`).
- Reference query 2 (planned).
