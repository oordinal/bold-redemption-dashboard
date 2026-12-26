# BOLD debt and supply reduction

A bridge from a branch's debt at the start of a period to its debt now, over 7, 30, 90 or 180 days: what added debt (re-borrowing
by redeemed troves, other new borrowing, interest and fees) and what removed it (redemptions, repayments, liquidations). BOLD in
circulation follows the debt closely, so the bridge also explains the change in supply.

## What it shows

| Movement | Definition |
|---|---|
| **Debt at the start** | the branch's debt at the last 2-hour sample at or before the start of the period |
| **Re-borrowed** | new borrowing by troves that had been redeemed earlier in the period |
| **Other new borrowing** | all other new borrowing, new troves included |
| **Interest and fees** | the rest of the change: interest accrued, management fees and upfront fees (those of batch managers' rate changes included) |
| **Redeemed** | debt cancelled by redemptions |
| **Repaid, trove still open** | repayments by troves that stay open |
| **Repaid, trove closed** | repayments in the transaction that closed the trove |
| **Liquidated** | debt absorbed by the Stability Pools (that BOLD is burned) |
| **Debt now** | the branch's debt at the latest sample, with the change since the start |

The section's header gives the change in debt and how it splits between the movements; a note gives any debt **redistributed** by
liquidations, which moves between troves without changing the branch's total.

## Data sources

- **Branch samples** (`branch_samples`): debt at the start and now (`getEntireBranchDebt`).
- **Trove operations** (`trove_ops`): borrowing and repayments.
- **Redemptions** (`redemption_troves`): debt redeemed, and when each trove was first redeemed in the period.
- **Liquidations** (`liquidations`): debt absorbed by the pool and debt redistributed.

## Update frequency

Every data update. Published in `mobile.json` (`supply`), per branch and period.

## Transformations

Over the window from the start sample to the latest sample:

1. Trove operations are grouped **per transaction and trove**, and their debt changes summed, so borrowing repaid in the same
   transaction counts 0. Liquidations and redemptions are not trove operations here.
2. A positive sum is borrowing: **re-borrowed** if the trove was redeemed earlier in the window, **other** if not.
3. A negative sum is a repayment: **trove closed** if the transaction closed the trove, **still open** otherwise.
4. **Redeemed** is the debt redeemed from the branch's troves in the window; **liquidated** the debt its pool absorbed.
5. **Interest and fees** is what remains:

```
interest and fees = (debt now − debt at start)
                    − (re-borrowed + other borrowing − repaid open − repaid closed − redeemed − liquidated)
```

"All branches" adds the three branches' movements.

## How it is drawn

A horizontal waterfall: the debt at the start, one row per movement (to the right from the running total for what adds debt, to
the left for what removes it), and the debt now with the change hatched next to it. Colours: blue re-borrowing, yellow other
borrowing, violet interest and fees, red redeemed, grey repayments, dark red liquidated. Switches for the branch (All, WETH,
wstETH, rETH) and the period (7D, 30D, 90D, 180D).

## Caveats

- Interest and fees are derived as the remainder, so any gap in the recorded flows would show there. Checked on 26 December 2026
  over 90 days: on every branch the remainder equals the interest accrued, the batch management fees and the upfront fees recorded in
  the trove operations and batch events, within $100. On rETH, for example, 382K = 70K of interest + 3K of management fees + 309K of
  upfront fees, almost all from batch managers' early rate changes.
- Debt is not exactly BOLD in circulation: interest accrues as debt before it is minted, and some BOLD is held in the protocol.
- The 180-day start uses samples read separately from 25 May 2026; it is left out if no sample exists that far back.

## Code references

- `queries.js`: `debtFlows()`, `debtAt()`.
- `mobile.js`: `supplyBridge()`.
- `public/index.html`: `renderSupply()`, `bridgeOf()`.
