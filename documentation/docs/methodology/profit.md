# Profit: measured and attributed

Redemptions are made almost entirely by automated bots. This page explains when a redemption pays, how the site measures what the
redeemer actually made, and how that result is split into its sources.

## When a redemption pays

A bot buys BOLD, redeems it, and sells the collateral, usually in one transaction through its own contract:

```mermaid
flowchart LR
    A["1 · Borrow<br/>flash loan or flash swap"] --> B["2 · Buy BOLD<br/>mostly on Curve BOLD/USDC"]
    B --> C["3 · Redeem<br/>the registry splits it<br/>across the branches"]
    C --> D["4 · Receive collateral<br/>sized at Liquity's price,<br/>minus the fee"]
    D --> E["5 · Sell the collateral<br/>at the market price"]
    E --> F["6 · Repay the loan<br/>and pay the block builder"]
```

*If any step fails, the whole transaction reverts and only the gas is lost. In the research data (every redemption to 25 December 2026, without
the K3 Capital exploit of 18 November 2026 and the distorted redemptions of 29 October 2026), 93% of redemption transactions used a
flash loan or flash swap, 71% of the BOLD came from Curve, and 90% paid the block builder directly from inside the transaction.*

The trade pays when:

```
BOLD discount + oracle gap  >  redemption fee + trading costs + gas + builder payment
```

- **BOLD discount.** BOLD bought at $0.997 redeems for $1 of collateral: 0.3% before costs.
- **Oracle gap.** Liquity values collateral at Chainlink's price, which updates only after a 0.5% move or once an hour. When ETH has
  risen since the last update, Liquity's price is too low and the redeemer receives more than $1 of collateral per BOLD. Over the
  history, the oracle gap has been the larger source of profit (see [The oracle lags the market](../research/oracle-lag.md)).

## Measuring what the redeemer kept

For each redemption the site adds up the redeemer's own flows in the transaction:

```mermaid
flowchart LR
    A["The redeemer:<br/>the sending account<br/>+ the contract it calls"] --> B["Its flows in the transaction:<br/>ERC-20 transfers · WETH wraps<br/>internal ETH · ETH value · gas"]
    B --> C{"Is a payout kept?"}
    C -->|"to its own wallet or Safe,<br/>which sent nothing back"| D[counted as kept]
    C -->|"to any other contract"| E[counted as a cost]
    D --> F["Valued at Liquity's oracle price<br/>= measured net profit"]
    E --> F
```

- Because any doubtful payout counts as a cost, a measured result can only err low.
- Gross profit adds back gas and every payment to the block builder.
- About 97% of redemptions are measured. For the rest, the transaction does not allow a clean measurement, and the model estimate
  is shown instead, marked `~`:
    - **a token without a reliable price**: the transaction leaves the redeemer holding a token the site cannot value (status `unpriced`);
    - **a result that cannot be attributed to the redemption alone**: the measured result departs from the independent estimate by more
      than 2% of the BOLD redeemed (and $100) while market prices were normal, which typically means the transaction also carried
      unrelated trades (status `review`).

## Attributing the profit

The measured profit is one number. To show where it comes from, the site splits each redemption into six parts that add up to it
exactly:

![An average redemption, scaled to 10,000 BOLD](../assets/figures/m_waterfall.png)

| Part | How it is computed | Basis |
|---|---|---|
| **Oracle gap** | the collateral at ETH's exchange price × each token's rate, minus what Liquity's redemption price paid for it | estimate |
| **BOLD discount** | BOLD × (1 − its Curve price in the block before) | estimate |
| **Redemption fee** | the fee left in the troves | exact |
| **On-chain vs exchange price** | measured gross profit minus the estimated one: what redeemers got on-chain against the exchange price | by difference |
| **Builder payments** | priority fee plus direct payments to the builder | exact |
| **Gas** | base fee | exact |

The estimate's three parts (gap, discount, fee) make the **estimated gross profit**. The step to the **measured gross profit** is *on-chain
vs exchange price*: normally the redeemers' trading costs (pool fees, price impact), and a gain when on-chain prices run above the
exchanges. Every bar is a sum over the same redemptions, so the steps reconcile exactly.

*The chart above sums the redemptions at normal on-chain prices, scaled to 10,000 BOLD. Left out: the 25 redemptions at distorted
on-chain prices (29 October 2026, Uniswap ETH/USDC 3% or more from the exchange price) and the 96 of the K3 Capital exploit (18 November
2026). On 25 December 2026: an oracle-gap edge of $96, a discount edge of $21, a fee of $88, and $8 of net
profit per 10,000 BOLD, after $9 to builders and $1 of gas.*

## Where it shows on the site

- [Headline figures](../site/redemptions/headline-figures.md): totals and averages.
- [Weekly breakdown](../site/redemptions/weekly-breakdown.md) and [Edge and cost](../site/redemptions/edge-and-cost.md): the six parts per
  week and over a period.
- [Redemption feed](../site/redemptions/redemption-feed.md): each redemption's Edge and Cost bars.
