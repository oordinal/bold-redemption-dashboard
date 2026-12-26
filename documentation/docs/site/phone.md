# The phone page

Phones get their own layout of the site, at `/m`. It shows the same figures from the same data, arranged in one column and in five
tabs. Phones opening the desktop address are sent there, keeping the tab and the trove, redemption or search the address names;
`?desktop` keeps the desktop page. iPads and Android tablets keep the desktop page, and so does the Methodology, which the phone page
does not have (its explanations are opened from each section instead).

## The tabs

| Tab | Sections | Documented under |
|---|---|---|
| **Overview** | Redeemed, last 7 days · Find a trove · Latest redemptions · Branches now | below; [Home page](home.md), [Branch cards](branches/branch-cards.md) |
| **Redemptions** | BOLD redeemed and what redeemers made, per period (24 hours, 7, 30, 90, 180 days) · From edge to net · BOLD sources · Flash financing · Top redeemers · Latest redemptions | [Redemptions](redemptions/index.md) |
| **Troves** | Check (a trove search) · Batch Manager Monitor · Next in the redemption queue | [Troves](troves/index.md), below |
| **Real rate** | Saved troves · Cost breakdown · Monthly view | [Real rate](real-rate/index.md) |
| **Branches** | Branch trends · Stability Pools · Stability Pool deposits · Latest liquidations · Liquidation scenarios · Debt concentration · BOLD debt and supply reduction | [Branches](branches/index.md) |

## Sections of the phone page only

| Section | Definition |
|---|---|
| **Redeemed, last 7 days** | BOLD redeemed in the 7 days up to the data time, with the redemptions and senders, against the average week |
| **Branches now** | each branch's debt, share of redemptions, average rate, pool yield and collateral ratio, as on the [branch cards](branches/branch-cards.md) |
| **Next in the redemption queue** | the troves a redemption on each branch reaches first, lowest rate first, with the queue's rules (see [Troves](troves/index.md#the-queue)) |

## Where the phone page differs

- **Periods instead of a chart range.** The Redemptions tab uses five fixed periods ending at the data time; the desktop tab uses a chart
  range (1M to All, or two dates).
- **From edge to net** sums the six parts over every redemption with a profit figure, distorted ones included, as the desktop's
  [Edge and cost](redemptions/edge-and-cost.md) does: the two pages give the same totals.
- **Branch trends** draws the same points as the desktop chart (from the phone's data file), so both show identical lines.

## Data

The phone page reads `mobile.json`, a summary computed from the same rows and files as the desktop page with the same rules (an
exploit's redemptions counted in volumes and left out of profit figures), plus `troves.json`, `troveops.json`, `depositors.json` and, for a
shared link to an older redemption, `redemptions.json` and `tx/<hash>.json`. If `mobile.json` could not be written in an update, the
phone page sends its visitors to the desktop page until the next one.

## Code references

- `mobile.js`: `mobileData()`, `period()`, `supplyBridge()`.
- `public/m.html`: the page.
