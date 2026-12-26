# Home page

The landing page (`/`) summarises the rest of the site: today's redemption conditions, BOLD against $1 with its historical record,
eight headline figures, a trove search with live examples, the latest redemptions with the weekly volume, and the Telegram alerts.
It uses no data of its own: everything comes from the redemption history and the trove snapshot.

## What it shows

### Redemption conditions

| Element | Definition |
|---|---|
| **Redemption activity · last 24 h** | BOLD redeemed in the 24 hours up to the data time, the number of redemptions and bursts, and a level: *Quiet*, *Low*, *Normal* or *High* |
| **Strip** | BOLD redeemed per hour over the last 7 days, the last 24 hours shaded |
| **BOLD vs $1** | the Curve BOLD/USDC price at the latest snapshot, as a discount or premium, placed in one of five bands |
| **Historical record** | for that band, how often a redemption followed within 24 hours in the past |
| **Distorted** | a notice when a redemption of the last 24 hours was tagged distorted |

### Headline figures

| Figure | Definition |
|---|---|
| **BOLD price now** | Curve BOLD/USDC at the snapshot |
| **Redemption fee now** | Liquity's redemption rate at the snapshot, split into the 0.5% floor and the base rate |
| **Active troves** | as on the Troves tab, per branch |
| **Last redemption** | time since the latest redemption |
| **BOLD redeemed · 7 days** | with redemptions and senders (exploit included) |
| **Bots' net profit · 7 days** | with the average margin, measured where possible (exploit left out) |
| **Avg. BOLD discount · 7 days** | BOLD-weighted, distorted and exploit left out |
| **Avg. oracle gap · 7 days** | BOLD-weighted, distorted and exploit left out |

### Troves, redemptions and alerts

- **Where does your trove stand?**: before a search, three active troves picked at random on every visit, one per colour band; a
  search by owner address, trove ID, debt or collateral.
- **Latest redemptions**: the ten most recent, with their net profit (exploit redemptions tagged), and **BOLD redeemed per 7 days**
  over the last **180 days**.
- **Follow any trove with Boldbot**: what the Telegram alerts send. The messages shown are examples; their troves and figures are made
  up.

## Data sources

- **Redemptions** (`redemptions.json`): activity, the 7-day figures, the latest redemptions and the weekly volume.
- **Trove snapshot** (`troves.json`): the BOLD price, the fee, the troves and the examples.
- **Phone summary** (`mobile.json`): what zombie troves held before the redemptions that left them below the minimum, for the search.

## Update frequency

Every data update. "As of" gives the data time.

## Transformations

**Activity level:**

1. BOLD redeemed per hour over the last 180 days (180 × 24 hours, up to the end of the current hour).
2. Every 24-hour stretch, in hourly steps; keep those with at least one redemption.
3. Their median and 90th percentile.
4. The last 24 hours (up to the data time) are *Quiet* with no redemption, *Low* below the median, *Normal* up to the 90th percentile,
   *High* above it.

A **burst** is a run of redemptions less than 2 hours apart.

**BOLD vs $1 bands and record**, checked hour by hour from 20 May 2025 to 15 October 2026 (12,317 hours, BOLD's price at the start of
each hour). The bands were set on the hours before 1 May 2026 and checked on the hours after:

| BOLD vs $1 | Share of hours | Redemption within 24 h (before / after 1 May 2026) |
|---|---|---|
| above $1 | 46% | 31% / 33% |
| up to 0.2% below | 36% | 63% / 64% |
| 0.2–0.35% below | 7% | 93% / 100% |
| 0.35–0.5% below | 7% | 97% / 100% |
| 0.5% or more below | 3% | 100% / 100% |

**7-day figures:** the [Redemptions tab's definitions](redemptions/headline-figures.md#transformations) over the 7 days up to the data
time.

**BOLD redeemed per 7 days:** 26 periods of 7 days ending at the data time (182 days, labelled 180 days), not calendar weeks.

**Examples:** one active trove per colour band, with the Troves tab's queue rules (see [Troves](troves/index.md#the-colours)).

## How it is drawn

- The activity level and the discount band as a row of steps, the current one highlighted.
- The strip as 168 thin bars; a very large hour is cut at three times the 90th percentile of the hours with redemptions.
- The weekly volume as 26 bars, the latest highlighted; a week far larger than the rest is cut at four times the median week.

## Caveats

- **The level describes the day that has passed**, not the next. In the history, the level persists from one day to the next, but its
  change does not: a busier day has more often been followed by a quieter one.
- **The record is the past, not a forecast.** In the second period, discounts of 0.2% or more came in only two long stretches, so those
  figures rest on few independent episodes. Above $1, redemptions happen when ETH moves faster than the oracle, which an hourly price
  does not show.
- The bars here are 7-day periods ending at the data time, labelled "per 7 days"; the Redemptions tab's weekly charts use calendar
  weeks (Monday to Sunday, UTC), labelled "per week".

## Code references

- `public/index.html`: `lpConditions()`, `lpFigures()`, `lpFeed()`, `lpWeeks()`, `lpTroves()`, `lpSearch()`, `LP_DISC_HISTORY`.
- `mobile.js`: the phone's home figures (`activity`).
