# Batch-managed troves

How much of the redeemed BOLD, and of the troves hit, belonged to interest-rate batches at the moment of redemption, and which
managers' troves were redeemed most, over the chart range.

## What it shows

- **Share of redeemed BOLD** from batch-managed troves, with the BOLD.
- **Share of troves hit** that were batch-managed at the time, with the troves and the hits.
- **Managers**, ranked by BOLD redeemed from their troves: name (operator and strategy where known) and branches, troves,
  transactions, BOLD and share of the batch-managed BOLD.

## Data sources

Table `redemption_troves`: for each trove redeemed, `batch_manager` (the trove's batch at that moment, from the redemption's own
logs) and `debt_redeemed`. Manager names as in the [Batch Manager monitor](../troves/batch-manager-monitor.md). Published as
`batches.json`.

## Update frequency

Every data update.

## Transformations

Over the redemptions in the chart range (exploit included):

```
BOLD share   = Σ debt_redeemed where batch_manager is set / Σ debt_redeemed
trove share  = distinct troves hit while in a batch / distinct troves hit
hits         = distinct (transaction, trove) pairs
```

A trove hit several times counts as batch-managed if it was in a batch at any of those hits.

## How it is drawn

Two figures with bars, then a ranked list of managers. Exploit amounts are named on hover.

## Caveats

- Batch membership at each redemption was checked against the troves' on-chain state just before redemption for 960 trove
  redemptions, with no mismatch.
- Troves whose owner delegated the rate individually, without a batch, cannot be identified and count as not managed.
- Troves at the bottom of the rate order can be hit hundreds of times, so the share of troves differs from the share of hits.
- The share of all debt held in batches is not shown here, so these figures alone do not say whether batched troves are redeemed
  more or less than their size suggests. The Batch Manager monitor compares each batch with its branch.

## Code references

- `queries.js`: `batchTotalsQuery`, `batchManagersQuery`, `batchRows()`.
- `public/index.html`: `batchFiguresFor()`, `renderBatches()`, `BATCH_NOTE`.
- Reference query 8 (planned).
