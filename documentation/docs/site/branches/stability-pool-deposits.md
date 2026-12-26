# Stability Pool deposits

Find a Stability Pool deposit by its depositor's address or by its amount, see what liquidations did to it, save it in the browser
and follow it on Telegram.

## What it shows

- **Before a search:** real deposits shown in turn, as examples.
- **A depositor found:** each of its deposits (one per pool), with the deposit now, the collateral and BOLD yield ready to claim,
  the deposit after its last change, and every liquidation since that change: the BOLD it used and the collateral received, with its
  value at Liquity's price at that moment.
- **Saved deposits:** the deposits saved in this browser.
- A button to get liquidation alerts on Telegram (see [Telegram alerts](../alerts.md)).

## Data sources

- **Depositor snapshot** (`sp_snapshot`): every depositor's deposit, collateral and yield to claim, read from the pools at the trove
  snapshot's block.
- **Deposit changes** (`sp_deposit_updates`): the time and block of each depositor's last change.
- **Liquidations** (`liquidations`): debt absorbed, collateral sent, the pool at that moment, Liquity's price.

Published as `depositors.json`, loaded only when a search is made or deposits are saved.

## Update frequency

Every data update.

## Transformations

For each deposit, the liquidations of its pool after its last change are replayed in order, as Liquity computes them: each takes
`debt absorbed ÷ pool` of the deposit and gives it `collateral ÷ pool` of the collateral, the pool counted at the moment of the
liquidation.

**Search by amount:** every deposit whose current amount, or amount after its last change, is within 10% of the amount typed (up
to 12 shown); the 5 closest if none is that near.

## How it is drawn

A depositor's deposits are laid out like an open trove row: one block per pool, with its liquidations listed below.

## Caveats

- Saved deposits are kept in the browser only (local storage); they are not sent anywhere.
- An address search needs the full address.

## Code references

- `stabilitypool.js`: `spExport()` (`depositors`), `replay()`.
- `public/index.html`: `spFindAddr()`, `spFindAmount()`, `spShowDepositor()`, `spRenderSaved()`.
