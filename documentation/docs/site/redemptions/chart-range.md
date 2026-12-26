# Chart range

The bar that sets the period of the charts and cards below it, and the scale of the weekly charts.

## What it controls

**Period:** 1M (30 days), 3M (90 days), 6M (180 days), **1Y (365 days, the default)**, All (from the first redemption), or any two
dates. It applies to the BOLD price chart, the bot leaderboard and every card below the bar. It does not apply to the headline
figures (all time) or the feed (every redemption).

**Scale** of the three weekly charts: **Typical weeks** (the default) or **Full scale**.

## Transformations

**Period:** the presets count back from the **data time** (the latest data update), not from the moment the page is opened. "All"
starts at the first redemption. Custom dates use the dates typed.

**Typical weeks:** when one or a few weeks are far larger than the rest, they would flatten every other bar. The scale then shows
the regular weeks and cuts the exceptional ones:

1. On each side of zero, the three largest weeks are compared in turn with the next one. A week more than **3 times** the next one
   stands out; the regular range ends at the next one.
2. The axis ends at a round value (1, 1.5, 2, 2.5, 3, 4, 5, 6 or 8 × a power of ten) at least 8% above the largest regular week,
   with about five guides.
3. A dotted line one step beyond the last guide stands for the highest (or lowest) week, with its value written on the axis
   (rounded to two significant digits). Bars that run off the scale get a break mark.

If no week stands out, the scale is the full one and the chart's note says "no week stands out in this range".

## How it is drawn

A row of buttons for the presets, two date fields, and the scale switch.

## Caveats

- The weekly charts start on the Monday of the first date: the first and last weeks of a range can be partial.
- In Typical weeks, the exact value of a cut week is in its tooltip.

## Code references

- `public/index.html`: `rangeBounds()`, `RANGE_DAYS`, `typicalScale()`, `scaleAxis()`, `SCALE_GAP`.
