# From data to charts

How each chart on the site is built from the data: which series it draws, how the data is grouped in time, which period it covers,
and how its scale is chosen. Section pages give the details; this page puts the rules side by side.

## Rules for every chart

| Rule | What it means |
|---|---|
| **Data time** | Periods end at the latest data update ("last 30 days" = the 30 days before it), so every visitor sees the same figures. |
| **UTC** | Days, weeks and months are in UTC. A week runs from Monday 00:00 to Sunday 24:00 and is labelled by its Monday. |
| **Exact values on hover** | Tooltips give the exact value of every point or bar; labels on the chart are rounded (K, M). |
| **Steps fixed to the clock** | Where a chart thins its points, it keeps the latest sample in each step of the clock, so every update draws the same points and only the latest moves. |
| **Same points on desktop and phone** | The phone's data file carries the points the desktop draws, so both pages show identical lines. |
| **Colours** | Each series keeps its colour on every filter; palettes are checked to stay distinct under common colour-vision deficiencies. |

## Time series

| Chart | Section | Series | Grouping | Periods | Drawing |
|---|---|---|---|---|---|
| BOLD price before each redemption | Redemptions | each pool's mid price in the block before | one point per redemption | chart range (1M–All) | scatter, $1 line |
| Weekly BOLD redeemed | Redemptions | BOLD redeemed | sum per calendar week | chart range | bars; exploit part hatched; Typical weeks scale |
| Weekly net profit | Redemptions | net profit | sum per calendar week | chart range | bars; Typical weeks scale |
| Weekly breakdown | Redemptions | six parts of the result, net profit | sum per calendar week, per redemption split into gains and costs | chart range | stacked bars, net line; panel of net per BOLD |
| Weekly BOLD bought from the pools | Redemptions | BOLD bought per pool, the part for redemptions | per UTC day, summed per week within the range | chart range | stacked bars |
| Redemption activity strip | Home | BOLD redeemed | sum per hour | last 7 days | 168 bars; a very large hour cut at 3× the 90th percentile |
| BOLD redeemed per 7 days | Home | BOLD redeemed | sum per **7-day period ending now** | last 180 days (26 periods) | bars; a very large period cut at 4× the median |
| Branch trends | Branches | pool coverage, redemption share, average rate | 2-hour samples; **90D: latest sample per 8-hour step** | 7D, 30D, 90D | lines; 90D smoothed (monotone) |
| BOLD debt and supply reduction | Branches | debt at start and now, flows in between | sums over the period | 7D, 30D, 90D, 180D | waterfall |
| Debt in the batch | Troves (Batch Manager monitor) | the batch's debt | after each of its events | 90 days | step line, rate changes marked |
| Borrowing record | Troves (a trove's detail) | BOLD redeemed, BOLD borrowed | sum per calendar week | since the trove's first operation | bars |
| Monthly view | Real rate | each cost component as a yearly rate | per calendar month | 3, 6, 12 months or all | stacked bars |

## Why a short peak can be missing at 90 days

Branch trends draws every 2-hour sample at 7 and 30 days. At 90 days it keeps the latest sample in each 8-hour step, a quarter of the
points, so the chart stays readable. The values are not averaged: each point drawn is a real sample. But a move that lasted only a few
hours can fall between two kept points.

![WETH pool coverage over 90 days: every sample against the points drawn](../assets/figures/m_chart_steps.png)

*WETH pool coverage, 26 September to 25 December 2026. About 20 days before the data time, coverage dipped close to 8% and peaked near
98% within hours; the 8-hour points (blue) show only part of it. At 7 or 30 days, every sample is drawn.*

## The Typical weeks scale

On the three weekly charts of the Redemptions tab, one exceptional week would flatten all the others. With **Typical weeks** (the
default), a week more than 3 times the next largest is cut: the axis ends just above the regular weeks, a dotted line stands for the
exceptional one with its value written on the axis, and its bar carries a break mark. **Full scale** shows every bar whole. Details:
[Chart range](../site/redemptions/chart-range.md).

## Shares and bars

| Chart | How the bar is built |
|---|---|
| Stability Pool coverage (branch cards) | deposits ÷ debt, 0–100% |
| Collateral ratio (branch cards) | 100% to a common maximum for the three branches, with a mark at the critical ratio |
| Queue bar (a trove's detail) | the branch's queue to scale, the trove, and how far an average and the busiest week reach |
| Share of the debt (Batch Manager monitor) | every batch's debt and the troves not in a batch; the five largest batches in their own colour |
| Debt concentration | each of the troves holding 80% of the debt, as wide as its share, in order |
| Sourcing, flash financing, pools | one horizontal bar per source or method, filled to its share |

## Rounding

- Amounts on charts and tiles: compact (12.3K, 4.57M); exact values in tooltips and tables.
- Percentages: usually 1 or 2 decimals; averages that are small (discount, oracle gap, fee) 3 decimals.
- Files computed for the phone keep up to 8 decimals, so a value is never rounded twice.
