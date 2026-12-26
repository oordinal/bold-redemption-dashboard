# Weekly breakdown

A stacked bar chart that splits each week's result into six components: three sources of profit and three costs. A line gives the
net profit; a panel below gives it per BOLD redeemed.

## What it shows

| Component | Definition | Basis |
|---|---|---|
| **Oracle gap** | the collateral's value at ETH's exchange price minus what Liquity's redemption price paid for it | estimate |
| **On-chain vs exchange price** | the rest of the measured gross profit: what the redeemer got on-chain against the exchange price | estimate (by difference) |
| **BOLD discount** | BOLD bought below $1, at the Curve BOLD/USDC price in the block before | estimate |
| **Redemption fee** | the fee left in the troves | exact |
| **Builder tips** | priority fee plus direct payments to the builder | exact |
| **Gas** | base fee | exact |

- **Split** (the default): each component's gains above zero, its costs below, redemption by redemption. A component's negative side
  takes its own name: *Oracle gap (negative)*, *BOLD premium (above $1)*, *Trading costs vs exchange price*.
- **Netted**: one bar per component, gains and costs summed per week.
- **Net profit**: a line, the sum of the six.
- **Net profit per BOLD redeemed**: the panel below, `net profit ÷ BOLD redeemed` per week, and over the whole range in its corner.

The legend switches each component on and off.

## Data sources

Tables `redemptions` and `redemption_events`: amounts, prices, fee, gas, builder payments, the measured gross profit, the
collateral sent and its prices.

## Update frequency

Every data update.

## Transformations

Per redemption (USD):

```
discount        = amount × (1 − market_price)
oracle gap      = collateral × market price at the exchange − collateral × redemption price
                = Σ_branches coll_sent × coll_market_price × cex_eth_usd / eth_usd − Σ_branches coll_sent × redemption_price
rest            = gross profit + fee − discount
on-chain vs exch = rest − oracle gap
fee, builder tips, gas : as recorded, negative
```

The six add up exactly to the net profit: `oracle gap + on-chain vs exchange + discount − fee = gross profit`, and
`gross − builder tips − gas = net`. Without an exchange price, the oracle gap takes the whole rest and *on-chain vs exchange* is 0.

Only redemptions with a profit figure count; exploit redemptions are left out; distorted redemptions are included.

## How it is drawn

- Stacked bars per week, flat joins between segments. Six colours, ordered so that touching segments stay distinct under common
  colour-vision deficiencies.
- The zero line is drawn stronger than the other guides.
- The Typical weeks scale applies to the stacks shown.
- Tooltip: each component's value for the week, and the net profit.

## Caveats

- **On-chain vs exchange price** is normally a cost: the redeemers' trading costs (pool fees, price impact), about 0.08% of the BOLD
  redeemed in the median. It becomes a large gain when on-chain prices run far above the exchanges: +$725k in the week of 26 October
  2026, the distorted redemptions of 29 October.
- The oracle gap and discount are estimates at reference prices. The total they explain is reconciled with the measured profit
  through *on-chain vs exchange price*.

## Code references

- `queries.js`: `SHOWN` (`gap_x_usd`).
- `public/index.html`: `BREAKDOWN`, `NEGATIVE_PART`, `renderBreakdown()`.
- Reference query 5 (planned).
