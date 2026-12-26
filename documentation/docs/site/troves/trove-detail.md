# A trove's detail

What opens under a trove's row: its place in the queue, the rate that would move it back, the batches that could move ahead of it,
its position and health, its real rate, its redemption and borrowing records, its batch manager and who may act on it. A trove can be
shared with a link (`/troves?trove=<branch>:<trove id>`), saved in the browser, and followed on Telegram.

## What it shows

### Place in the redemption queue

- The trove's colour band and a bar of its branch's queue: the debt in front, the trove, and markers for how far an **average week**
  (AW) and the **busiest week** (BW) of redemptions would reach into the branch.
- The system-wide distance, in BOLD and as a multiple of an average week.
- For a batched trove, **In its own batch**: its place among the batch's troves and the batch's debt ahead of it.
- For a self-managed trove, **Rate adjustment scenarios**: the lowest rate that would move it past an average week, past the busiest
  week, and to the top of the queue, with the extra interest a year. *Current* when its rate already does.
- **Batches ahead of this trove**: the largest batches in front of it and the debt that would remain in front if one of them moved
  its rate above the trove's. Ticking batches redraws the bar as if they had moved.

### Position

Collateral (amount and USD), debt (and interest accrued since the last update), collateral ratio, loan-to-value and leverage,
liquidation price and how far below the current price it is, **historical liquidation chance** over 1 week and 1 month, rate (and
management fee), cost per year, last rate change and, for a self-managed trove, when a rate change becomes free of the upfront fee.

### Real rate

What the trove actually paid over 30, 90 or 180 days: interest, management fee, upfront fees by cause and the cost of its
redemptions, as a yearly rate. See [Real rate](../real-rate/index.md).

### Redemption record

Times redeemed against, debt repaid and collateral removed, BOLD redeemed in the last 30 days, the **net cost at the time**, the value
change since, and every redemption in a list.

### Borrowing record

BOLD borrowed and repaid, collateral added and withdrawn, the same over the last 30 days, the last borrowing, and a weekly chart of
BOLD redeemed against BOLD borrowed.

### Batch manager, ownership and permissions

For a batched trove: the manager, its rate and annual fee, allowed rate range, minimum time between rate changes, last rate change,
troves and debt in the batch now, and its redemption record. For every trove: the owner, and who may add collateral and repay,
withdraw collateral and borrow, change the interest rate, and where withdrawals by a manager go.

## Data sources

- **Trove snapshot**: the trove, its branch, its batch manager's settings, the trove's add and remove managers, receiver and
  interest delegate.
- **Redemptions** (`trovehits.json`): every redemption of the trove, with the collateral's market price at the time.
- **Trove operations** (`troveops.json`): weekly borrowing and collateral, the last 30 days.
- **Real rate** (`realrate.json`).
- **ETH drawdowns** (`eth_drawdowns.json`): how often ETH fell by 1–95% within 7 or 30 days, from Coinbase 1-minute prices since May
  2025.

## Update frequency

Every data update. The drawdown table is static.

## Transformations

**Rate adjustment scenarios:** for a target debt in front *T* (what an average week, or the busiest week, takes from this branch:
`reach(week)`; or the whole queue), walk the branch's queue without this trove until the debt passed reaches *T*; the rate needed is
that trove's rate + 0.01 point (at least 0.5%). Extra cost a year = `(needed rate − current rate) × debt`.

**Liquidation price** = `debt × MCR / collateral`. **Historical liquidation chance** = the share of all 7-day (or 30-day) periods,
starting every hour since May 2025, in which ETH fell at least as far as the liquidation price requires. For wstETH and rETH it
assumes the token follows ETH.

**Net cost of a redemption to the borrower** = collateral removed × its exchange price at the time (ETH on Coinbase and Bitstamp × the
token's on-chain price in ETH; Uniswap where none is available) − the debt it repaid. The fee stays in the trove. **Value change
since** compares that collateral with today's price.

**Free rate change:** 7 days after the trove's last rate change.

**Permissions:** read from the trove's NFT and Liquity's contracts. Liquity's own zapper contracts, verified on Etherscan, are named;
troves opened through the Liquity app have one as manager and receiver, and it only acts for the owner. Any other address that may
withdraw collateral is flagged.

## How it is drawn

A panel under the row, in sections. The queue bar is to scale; the AW and BW markers are drawn on whole screen pixels so they stay
sharp.

## Caveats

- Batches moving ahead were, in our research, the most common reason why troves deep in the queue were redeemed: for the troves hit
  unexpectedly, 89% of the debt that had been in front of them had raised its rate above theirs.
- The value change since a redemption is theoretical: a borrower who re-borrows after each redemption keeps the exposure.
- The historical liquidation chance is a record of the past, not a forecast.

## Code references

- `public/index.html`: `troveDetailHtml()`, `rateLadder()`, `buildTroveModel()`, `drawTroveOpsChart()`.
- `troveops.js`: `troveOpsExport()`; `realrate.js`.
