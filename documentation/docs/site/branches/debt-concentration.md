# Debt concentration

The fewest troves that together hold 80% of the BOLD debt, for all branches or one: how many they are, how many owners they have,
the largest trove's share, and the list. Each row opens that trove in the Troves tab.

## What it shows

| Element | Definition |
|---|---|
| **Troves holding 80%** | the smallest number of troves, largest first, whose debt adds up to at least 80% of the total; and that number as a share of all troves with debt |
| **Their owners** | distinct owner addresses among them |
| **Largest trove** | the largest trove's share of the debt |
| **Total debt** | the debt of all troves with debt, on the selection |
| **The bar** | each of those troves as a segment as wide as its share, in order, coloured by management (in a batch or self-managed); then the rest together; a mark at 80% |
| **The table** | the top 3 (all of them on request): trove, owner, management (batch manager's name or self-managed), rate, debt, share, running total |

## Data sources

**Trove snapshot**: every open trove's debt, owner, rate and batch manager; zombie troves included (marked). Managers named as in
the [Batch Manager monitor](../troves/batch-manager-monitor.md).

## Update frequency

Every data update. The corner gives the snapshot's age.

## Transformations

```
troves   = every trove with debt > 0 on the selection, sorted by debt, largest first
total    = Σ debt
n        = the smallest k such that Σ debt of the first k ≥ 0.8 × total
share(t) = debt(t) / total
```

## How it is drawn

- Each segment starts where the previous one ends and is as wide as its share, minus a 2-pixel gap (at least 1 pixel), so the last
  segment ends exactly at the running total, at or just past the 80% mark.
- Blue: in a batch; grey: self-managed; light grey: the other troves.
- Branch switch: All, WETH, wstETH, rETH.

## Caveats

- An owner address is the trove NFT's owner. One party can hold troves under several addresses, so "their owners" is an upper
  bound on the number of parties.

## Code references

- `public/index.html`: `renderConcentration()`.
