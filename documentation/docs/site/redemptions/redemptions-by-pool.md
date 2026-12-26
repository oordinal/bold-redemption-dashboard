# Redemptions by pool

For each BOLD/USDC pool, the share of the BOLD bought from it over the chart range that was bought for redemptions.

## What it shows

One bar per pool (Curve, Uniswap v4, Uniswap v3, Aero): the share for redemptions, with the BOLD bought for redemptions and all
BOLD bought below it; the hover adds the number of purchases. The corner gives the overall share.

## Data sources

As [Weekly BOLD bought from the pools](pool-volume.md#data-sources).

## Update frequency

Every data update.

## Transformations

Over the UTC days of the chart range:

```
share(pool) = Σ for_redemptions(pool) / Σ bought(pool)
overall     = Σ_pools for_redemptions / Σ_pools bought
```

## How it is drawn

A horizontal bar per pool, in the pool's colour, filled to its share.

## Caveats

As [Weekly BOLD bought from the pools](pool-volume.md#caveats).

## Code references

- `public/index.html`: `renderPoolVolume()`.
- Reference query 10 (planned).
