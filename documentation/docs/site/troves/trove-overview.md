# Trove overview

The list of every open trove, in redemption order, with a search by owner, trove ID, debt or collateral. Each row opens the trove's
[detail](trove-detail.md).

## What it shows

| Column | Definition |
|---|---|
| **#** | place in its branch's redemption queue (1 is redeemed first) |
| **Trove** | branch and trove ID; tags *zombie*, *refills*, and a mark for troves saved in the browser |
| **Owner** | the address holding the trove's NFT |
| **Debt** | in BOLD |
| **Collateral** | in USD, at the market price |
| **CR** | collateral ratio at Liquity's price; amber within 30 points of the minimum ratio, red within 10 |
| **Leverage** | collateral value ÷ equity (collateral value − debt) |
| **Rate** | annual interest rate |
| **Debt in front** | debt ahead in the branch's queue; *not queued* for zombie troves outside it |
| **System-wide** | BOLD to be redeemed across all branches before the trove is reached (∞: not reachable now) |
| **Management** | *delegated* (a batch manager or an interest delegate sets the rate) or *self-managed* |

Above the list: a branch filter, *Zombie troves* on or off, and the search. Searching one owner's full address adds a summary of that
address: its troves, debt, collateral and times redeemed against.

## Data sources

- **Trove snapshot**: every trove's owner, debt, collateral, rate, status, batch manager, delegate and place in the sorted list.
- **Trove operations** (`troveops.json`): the figures behind the *refills* tag.
- **Redemptions** (`trovehits.json`): each trove's times redeemed against.

## Update frequency

Every data update.

## Transformations

The queue and the system-wide distance: see [Troves](index.md#the-queue).

```
CR        = collateral × Liquity's oracle price / debt
collateral (USD) = collateral × market price      (ETH on Uniswap × the token's exchange rate)
leverage  = collateral USD / (collateral USD − debt)
```

**Refills:** a trove redeemed for at least 10,000 BOLD in the last 60 days, which borrowed back at least 80% of it after its first
redemption in that period (borrowing and repayments netted per transaction, so borrowing repaid in the same transaction counts 0),
and was redeemed at least once in the last 30 days.

**Search:**

- *ID or address*: troves whose owner address or ID contains the text.
- *Debt* or *Collateral*: every trove within 10% of the amount; the 5 closest if none is that near. A zombie trove is matched by
  its debt and collateral before the redemptions that left it below the minimum (its redemptions within 7 days up to the last one).

## How it is drawn

30 troves per page, sorted by any column (by default by debt in front, smallest first: within one branch, the queue order; with
several branches shown, their troves interleave). Each column's definition is on hover. The row's band
colour (red, amber, green) is shown in its detail.

## Caveats

- Each branch has its own queue, so with several branches shown the same place number appears once per branch.
- Leverage is the collateral ratio read the other way. It is a true leverage only if the borrowed BOLD bought more collateral, as
  with Liquity's leverage zapper.
- *Delegated* includes troves whose owner named an individual interest delegate; those cannot be told apart in the redemption
  history (see [Batch-managed troves](../redemptions/batch-managed-troves.md)).

## Code references

- `troves.js`: the snapshot.
- `public/index.html`: `buildTroveModel()`, `renderTroveTable()`, `tvFiltered()`, `TV_COLS`, `refillsOf()`.
