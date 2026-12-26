# Flash financing

How redeemers fund the BOLD they redeem: the flash loans and flash swaps found in each redemption transaction, as a share of
transactions, over the chart range.

## What it shows

One row per method, sorted by the number of transactions, with its share of transactions, the count and the BOLD redeemed in them;
then **None detected**. A transaction that combines several methods counts under each, so the shares can add up to more than 100%.

## Data sources

Table `redemptions`: `flash_venue`, a comma-separated list of the methods detected in the transaction's receipt.

## Update frequency

Every data update, for new redemptions.

## Transformations

When a redemption is recorded:

- **Flash loans** are recognised by the event their lender emits, and named only when the event comes from the lender's known
  contract: Morpho, Balancer, Aave, Spark and Maker; Uniswap v3's flash event from any of its pools.
- **Flash swaps** are recognised by their pattern: the redeemer's first token received comes from a pool that it pays back later in
  the same transaction, usually with the redeemed collateral. Uniswap v4 and Balancer v3 are recognised by their contracts; a pool
  with Uniswap v3's swap event is named by the factory that created it (Uniswap v3 or Aero); any other pool counts as *other*.

On the card, over the chart range (exploit redemptions left out):

```
share(method) = transactions using the method / transactions
```

## How it is drawn

A list of horizontal bars, as BOLD sourcing.

## Caveats

- **None detected** covers redeemers using their own capital, and financing that follows a different pattern, such as a loan
  routed through another contract.

## Code references

- `worker.js`: `FLASH_EVENTS`, `flashVenues()`, `flashSwapVenue()`.
- `public/index.html`: `renderAnatomy()`, `FLASH_NOTES`.
- Reference query 7 (planned).
