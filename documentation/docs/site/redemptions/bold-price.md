# BOLD price before each redemption

A scatter chart of BOLD's price in each BOLD/USDC pool in the block before every redemption, over the chart range.

## What it shows

- One point per redemption and pool: the pool's BOLD/USDC mid price in the block before the redemption.
- Four pools, each switchable in the legend: Curve, Uniswap v3, Uniswap v4, and Aero (since 21 October 2026).
- A line at $1.
- The number of redemptions in the range, and, on hover over a pool in the legend, how many of them used that pool as a BOLD source.

## Data sources

Table `redemptions`: `price_curve`, `price_uni_v3`, `price_uni_v4`, `price_aero`, read with one Multicall3 call at block N−1 for each
redemption in block N.

## Update frequency

Every data update, for new redemptions.

## Transformations

None: the prices are shown as recorded. The legend's count of a pool's use as a source counts the redemptions that took more than
0.01 BOLD from it (`bold_src_<pool>`).

## How it is drawn

- x: time over the chart range; y: price in USD, 3 decimals on the axis.
- Points of 3 pixels, outlined in the card's colour.
- The tooltip gives the pool, the price to 4 decimals and the BOLD redeemed; for an exploit redemption, the exploit's name.

## Caveats

- **Mid price, not execution price.** A redeemer buying a large amount pays more than the mid price because of the pool's fee and
  price impact.
- The price is from the block **before**: trades earlier in the same block are not reflected.
- Exploit redemptions are included: the price before them is a fact of the market, whatever the redeemer's motive.

## Code references

- `worker.js`: pool prices at block N−1.
- `public/index.html`: `renderPriceChart()`.
