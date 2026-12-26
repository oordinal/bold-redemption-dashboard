# Weekly BOLD bought from the pools

A stacked bar chart of all the BOLD bought from the four BOLD/USDC pools each week, split between the BOLD bought for redemptions
and the BOLD bought by everyone else.

## What it shows

- One bar per week (Monday to Sunday, UTC): all BOLD bought that week from the pools switched on.
- **Coloured parts**: the BOLD bought for redemptions, by the pool it came from.
- **Grey part** (*Total*, the default): the rest, bought by other buyers (traders, arbitrage, other uses). *By pool* splits it into
  each pool's darker shade.
- The legend switches pools on and off and gives each pool's share bought for redemptions.
- The corner gives the BOLD bought for redemptions out of all BOLD bought, over the range.

## Data sources

- **Pool events** (`pool_events`): swaps that bought BOLD from Curve, Uniswap v3, Uniswap v4 and Aero, and on Curve the
  transactions that add USDC and take out BOLD alone (a purchase without a swap event). Published per pool and UTC day as
  `pool_volume.json`.
- **Redemptions** (`redemptions`): `bold_src_<pool>`, the BOLD each redemption took from each pool within its own transaction.

## Update frequency

Every data update, for new events.

## Transformations

```
bought(pool, day)          = Σ bold_out of the pool's purchases on that UTC day
for_redemptions(pool, day) = Σ bold_src_<pool> of the redemptions on that UTC day
week(w)                    = the sums over the days of week w that fall in the chart range
other buyers               = bought − for redemptions
```

Both sides count the same UTC days. Every redemption counts, exploit included.

## How it is drawn

Stacked bars; the hover gives each pool's redemption part as a share of the week's total, and the week's total and share bought for
redemptions.

## Caveats

- Only purchases of BOLD count. BOLD sold into the pools is not counted.
- A redemption buying BOLD through a router still counts under the pool the BOLD left.

## Code references

- `poolvolume.js`: `syncPoolVolume()`, `poolVolumeExport()`.
- `public/index.html`: `pvSums()`, `renderPoolVolume()`, `PV_WEEK_NOTE`.
- Reference query 10 (planned).
