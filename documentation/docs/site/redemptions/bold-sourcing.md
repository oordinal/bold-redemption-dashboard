# BOLD sourcing

Where the redeemed BOLD came from within each transaction, weighted by BOLD, over the chart range.

## What it shows

One row per source, sorted by size, with its share of the BOLD redeemed, the BOLD and the number of transactions that used it:

| Source | Definition |
|---|---|
| **Curve** | the Curve BOLD/USDC pool |
| **Uniswap v3** | the Uniswap v3 BOLD/USDC pool |
| **Uniswap v4** | any Uniswap v4 BOLD pool (through the PoolManager) |
| **Aero** | the Aero BOLD/USDC pool (since 21 October 2026) |
| **Other venues** | any other address: other pools (such as Curve BOLD/LUSD), other DEXs, lending markets where BOLD was borrowed |
| **sBOLD vault (exploit)** | the BOLD of the exploit's redemptions, taken from K3 Capital's sBOLD vault, as its own source |
| **Already held** | BOLD the redeemer did not obtain within the transaction (always last) |

## Data sources

Table `redemptions`: `bold_src_curve`, `bold_src_uni_v3`, `bold_src_uni_v4`, `bold_src_aero`, `bold_src_other`, `bold_src_held`,
computed from every BOLD `Transfer` in the transaction's receipt.

## Update frequency

Every data update, for new redemptions.

## Transformations

When a redemption is recorded:

1. Every BOLD transfer inside the transaction is counted. Each address is credited with the BOLD it **sent out minus the BOLD it
   received**, so routers that pass BOLD along, and BOLD loans repaid in the same transaction, cancel out.
2. Addresses with a positive balance are sources, classified by address: the four pools, else *other*.
3. The part of the BOLD redeemed not covered by those sources is *already held*.

On the card, over the chart range:

```
share(source) = Σ bold_src_<source> / Σ amount
txs(source)   = number of redemptions with bold_src_<source> > 0.01
```

Exploit redemptions count only as *sBOLD vault (exploit)*, with their whole amount.

## How it is drawn

A list of horizontal bars with the share, the BOLD and the transactions. Each source has a note on hover.

## Caveats

- "Already held" includes BOLD bought in an earlier transaction and BOLD minted by opening the redeemer's own trove: the data
  cannot tell where it came from before the transaction.
- A pool is identified by its address; a new BOLD pool counts as *other* until it is added.

## Code references

- `worker.js`: `boldSources()`.
- `public/index.html`: `renderAnatomy()`, `SOURCE_NOTES`.
- Reference query 7 (planned).
