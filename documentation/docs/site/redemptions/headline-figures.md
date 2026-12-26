# Headline figures

Eight figures at the top of the Redemptions tab, over **all time** (they do not follow the chart range).

## What it shows

| Figure | Definition | Exploit | Distorted |
|---|---|---|---|
| **BOLD redeemed** | total BOLD redeemed; below it, the number of redemptions and of distinct senders | included (named on hover) | included |
| **Bots' net profit** | sum of every redemption's net profit; below it, the average margin | left out | included |
| **Bots' gross profit** | sum of gross profit (before gas and builder payments) | left out | included |
| **Bots' gas + builder tips** | sum of gas and builder payments, with each part below | left out | included |
| **Avg. BOLD discount** | BOLD-weighted average discount to $1 at redemption | left out | left out |
| **Avg. oracle gap** | BOLD-weighted average oracle gap | left out | left out |
| **Avg. redemption fee** | total fee ÷ total BOLD redeemed | left out | included |
| **Last redemption** | time since the latest redemption, and its date | included | included |

"Bots" here means every redeemer: almost all redemptions are made by automated contracts.

## Data sources

Table `redemptions` (with `redemption_events` for the oracle gap), and `incidents.json` for the exploit's transactions.
Published as `stats.json` (profit and averages) and `redemptions.json` (BOLD redeemed and the last redemption).

## Update frequency

Every data update.

## Transformations

Per redemption, the shown figures are:

```
net        = measured net profit                                    if actual_status = 'measured'
           = estimated gross profit − gas − builder payments        otherwise
gross      = net + gas + builder payments                           if measured
           = estimated gross profit                                 otherwise
gas        = base_fee_eth × oracle_eth_usd
builder    = (priority_fee_eth + coinbase_tip_eth) × oracle_eth_usd
```

Then, over all redemptions except the exploit's:

```
average margin      = Σ net / Σ (amount × market_price)                  over redemptions with a net figure
avg. BOLD discount  = Σ (spread × amount) / Σ amount                     over non-distorted redemptions
avg. oracle gap     = Σ (oracle gap × amount) / Σ amount                 over non-distorted redemptions
avg. redemption fee = Σ fee_usd / Σ amount × 100
```

**Oracle gap of a redemption** (in %): for each branch it touched, the collateral's market price ÷ the redemption price, weighted by
the BOLD redeemed from that branch, with the market price taken at ETH's exchange price:

```
market price(branch) = coll_market_price × cex_eth_usd / eth_usd      (Uniswap value rescaled to the exchange price)
oracle gap           = Σ (market price / redemption_price × bold_redeemed) / Σ bold_redeemed − 1
```

Without an exchange price, the Uniswap-based value is used.

## How it is drawn

Four tiles per row on wide screens, two on narrow ones. Net profit is green when positive.

## Caveats

- The profit figures are labelled "measured where possible": about 3% of redemptions carry the estimate (see
  [Profit](../../methodology/profit.md#measuring-what-the-redeemer-kept)).
- The averages leave out distorted redemptions, but the totals include them, so the average margin can differ from what the
  averages alone would suggest.

## Code references

- `queries.js`: `SHOWN` (the shown figures per redemption), `statsQuery`, `shownRow()`.
- `worker.js`: `actualResult()` (the measured result).
- `public/index.html`: `renderStats()`.
- Reference queries 1, 3 and 4 (planned).
