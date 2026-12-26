# Headline figures

Eight figures at the top of the Troves tab: four on the market, four on the troves.

## What it shows

| Figure | Definition |
|---|---|
| **ETH price** | ETH on Uniswap v3 ETH/USDC at the snapshot block |
| **BOLD price** | the Curve BOLD/USDC price at the snapshot block; below it, *below $0.998: more redemptions* or *near or above $1* |
| **Redemption fee now** | Liquity's redemption rate at the snapshot block (0.5% plus the base rate) |
| **Redeemed, last 7 days** | BOLD redeemed in the 7 days before the snapshot; below it, the average week |
| **Active troves** | open troves in the redemption queues, with the count per branch |
| **Zombie troves** | troves left below 2,000 BOLD of debt by a redemption; below it, the collateral still in them (at market price) and their debt |
| **Change in 30 days** | active troves now against the number in the queues at the block about 30 days earlier, in % and in troves |
| **Median trove size** | the debt of the middle active trove |

## Data sources

- **Trove snapshot**: prices, the redemption rate, every trove's status and debt; the active count at a block about 30 days earlier
  (one more read).
- **Redemptions**: BOLD redeemed per day over 180 days.

## Update frequency

Every data update.

## Transformations

```
redeemed, last 7 days = Σ amount of the redemptions in the 7 days before the snapshot (exploit included)
change in 30 days     = (active now − active then) / active then
median                = the middle value of the active troves' debts (mean of the two middle ones for an even count)
```

The average week: see [Troves](index.md#the-colours).

## How it is drawn

Two rows of four tiles; each trove figure has a note on hover.

## Caveats

- The change in 30 days is a net change: troves opened and closed in between are not counted separately.
- The median is used rather than the average, which a few very large troves would pull up.
- The *$0.998* threshold under the BOLD price is a rule of thumb from the redemption history (see the [Home page](../home.md)).

## Code references

- `troves.js`: `snapshotTroves()`.
- `public/index.html`: `renderTroves()`, `tvWeekVolumes()`.
