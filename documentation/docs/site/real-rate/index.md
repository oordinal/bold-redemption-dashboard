# Real rate

The Real rate tab (`/real-rate`) shows what a trove has actually paid to borrow: its interest rate plus every fee and the cost of its
redemptions, as a yearly rate of its debt, month by month since it opened. Closed troves are included. Each trove's row on the Troves
tab shows the same over 30, 90 or 180 days.

## What it shows

- **Saved troves**: the troves saved in this browser (examples when none is saved), each with its rate set and its real rate over the
  period chosen: the last 3, 6 (default) or 12 months, or since it opened.
- **Cost breakdown**: for the trove selected, each component over the period, in BOLD and as a yearly percentage of its average debt.
  A switch adds the estimated re-borrowing fees.
- **Monthly view**: the real rate per month, stacked by component; the lowest segment is the interest rate, the full bar the month's
  real rate.
- **Find a trove**: by ID, owner address, debt or collateral; active and zombie troves, and closed ones by ID.

| Component | Definition |
|---|---|
| **Interest** | interest accrued on the debt at the rate in force |
| **Management fee** | in a batch, the manager's annual fee accrued on the debt |
| **Rate-change fees** | upfront fees on rate changes within 7 days of the previous one: the owner's own (joining or leaving a batch included) and the batch manager's, shared by its troves in proportion to their debt |
| **Borrowing fees** | upfront fees on opening the trove and on new debt that does not replace redeemed debt |
| **Re-borrowing fees** | upfront fees on new debt that replaces debt redeemed in the previous 30 days |
| **Re-borrowing, estimated** | *only when selected*: for redeemed debt not borrowed again within 30 days, the fee it would have cost (7 days of the branch's average rate at the redemption). Not a charge |
| **Cost of redemptions** | per redemption, at market prices: the collateral taken below its market price, less the fee the trove keeps, plus the debt repaid at $1 while BOLD traded below $1 |

## Data sources

From the database only (no extra request):

- **Trove operations** (`trove_ops`): every operation's debt change, upfront fee and rate.
- **Batch events** (`batch_events`): rate and fee changes, batch upfront fees; `joinBatch` and `exitBatch` for membership.
- **Redemptions** (`redemption_troves`, `redemption_events`, `redemptions`): debt redeemed and recorded after each redemption,
  collateral taken, fee kept, market and exchange prices, the measured gross profit.

Published as `history.json` (every trove month by month, closed ones included; troves open for under an hour left out) and
`realrate.json` (the troves in the snapshot over 30, 90 and 180 days, and each batch).

## Update frequency

Every data update.

## Transformations

**The replay.** Every trove ever opened is replayed forward in block order:

1. Interest and, in a batch, the management fee accrue on the debt at the rate in force.
2. Each operation adds its debt change and upfront fee.
3. A batch manager's early rate change adds the trove's share of its fee: `fee × trove debt / batch debt`.
4. Each redemption sets the debt to the value recorded after it: a checkpoint.

The replay matches every redemption and today's debt within 0.03%.

**Re-borrowing:** new debt is matched against debt redeemed in the previous 30 days, redemptions oldest first; the matched part's
upfront fee is a re-borrowing fee, the rest a borrowing fee.

**Cost of redemptions**, per BOLD redeemed from the trove, on each branch of each redemption:

```
f            = fee kept ÷ (collateral sent + fee kept)                 the share of the collateral that stays in the trove
market price = Uniswap value × exchange ETH price ÷ Uniswap ETH price  (ETH at the exchanges × the collateral's on-chain price in ETH)
cost per BOLD = (1 − f) × (market price ÷ redemption price − 1)       collateral taken below its market price
              − f                                                       less the fee the trove keeps
              + (1 − BOLD price)                                        plus BOLD bought below $1 (negative when BOLD was above $1)
```

The cost of a redemption is that figure × the debt it repaid. Where the on-chain ETH price strays more than 2% from the exchanges, the
redeemer's measured gross profit per BOLD is used instead. For the exploit's redemptions, the collateral at the exchange price minus the
BOLD at its pool price, per BOLD. Checked against the redeemers' measured gross profit: 0.30% against 0.26% of each BOLD redeemed.

**Yearly rates:**

```
component rate = cost of the component over the period / average recorded debt / length of the period in years
```

Simple, not compounded. Months are calendar months (UTC).

## How it is drawn

- The saved troves as a list with two rates each.
- The cost breakdown as lines with BOLD and percentages.
- The monthly view as stacked bars, one colour per component.

## Caveats

- **In a month with little debt, a single fee can make a high percentage**; the BOLD amounts give the absolute cost. A trove opened
  recently shows its borrowing fee annualised over a short time.
- Percentages are of the debt as recorded, on which interest accrues, so with no other cost the real rate equals the rate set.
- Gas, swap costs and changes in the collateral's value are not included.
- Saved troves are kept in the browser only.

## Code references

- `realrate.js`: `realRateExport()`.
- `public/index.html`: `renderRealRate()`, `rhLoans()`, `rhOut()`, `rhDraw()`, `RH_KEEP`.
