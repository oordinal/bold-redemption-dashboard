# Redemptions, step by step

A redemption exchanges BOLD for $1 of collateral per BOLD, less a fee. It is the mechanism that holds BOLD's price up: when BOLD
trades below $1, buying and redeeming it pays, and the buying pushes the price back. This page follows one redemption through the
contracts.

## The path of one call

```mermaid
flowchart TD
    A["Redeemer calls<br/><b>CollateralRegistry.redeemCollateral(amount, max fee)</b>"] --> B["① Fee<br/>decay the base rate, add this redemption's share of BOLD supply, add the 0.5% floor<br/>revert if above the redeemer's maximum"]
    B --> C["② Split across branches<br/>in proportion to each branch's <b>unbacked debt</b><br/>(debt − Stability Pool deposits; branches below their shutdown ratio left out)"]
    C --> W["WETH TroveManager"]
    C --> S["wstETH TroveManager"]
    C --> R["rETH TroveManager"]
    W --> T["③ Troves in order<br/>latest zombie trove first, then the lowest interest rate up<br/>debt cancelled = collateral taken at the redemption price"]
    S --> T
    R --> T
    T --> F["④ Settlement<br/>BOLD burned · collateral minus the fee to the redeemer · the fee stays in the troves"]
```

1. **Fee.** The registry decays the base rate for the time since the last redemption, adds the amount redeemed as a share of total
   BOLD supply, and adds the 0.5% floor. The redeemer sets a maximum fee; above it, the transaction reverts.
2. **Split across branches.** The amount is split in proportion to each branch's **unbacked debt**: its total debt minus its Stability
   Pool deposits. Redemptions therefore fall mainly on the branches least covered by their pool. One call redeems at most the total
   unbacked debt; if no branch has any, the amount is split by total debt. Branches below their shutdown ratio (SCR: 110% for WETH,
   120% for wstETH and rETH) are left out.
3. **Troves in order.** Each branch's TroveManager redeems its most recent zombie trove first, then troves from the lowest interest
   rate up. For each trove it cancels debt and takes collateral of equal value at the redemption price, until the branch's share is
   used up. Troves with a collateral ratio below 100% are skipped.
4. **Settlement.** The BOLD is burned. The collateral, minus the fee, goes to the redeemer. The fee is not collected by the protocol:
   it stays in the troves redeemed.

## Inside a branch

![Inside a branch: troves redeemed from the lowest rate up](../assets/figures/m_branch_order.png)

*Illustrative rates. A 510 BOLD share redeems the two lowest-rate troves in full and part of the third; troves further up are not
touched.*

**What a borrower loses.** A redeemed trove loses debt and collateral of equal value at the redemption price, and keeps the fee, so the
owner's net equity is unchanged or slightly higher at that price. What the owner loses is the collateral exposure, the cost of
rebuilding the position, and any difference between Liquity's price and the market's (see [Who gains and who
pays](../research/who-pays.md)).

**The interest rate as protection.** A higher rate puts more debt in front of a trove at the cost of more interest. Sustained
redemptions push borrowers' rates up; because interest goes mostly to Stability Pool depositors, that also raises the yield on holding
BOLD, which supports the price.

**Zombie troves.** A trove left below 2,000 BOLD of debt becomes a zombie: it cannot be operated until its owner restores the debt or
closes it, and the most recent one is redeemed first by the next redemption, so small leftovers do not block the order.

## The fee

![The redemption fee over two days](../assets/figures/m_fee.png)

*Illustrative redemptions. `fee = 0.5% + base rate`, capped at 100%. Each redemption raises the base rate by its share of BOLD supply,
and the raised rate applies to the redemption that caused it; between redemptions the base rate halves every 6 hours.*

- With a base rate near zero, redeeming 0.5% of BOLD supply costs 0.5% + 0.5% = 1.0%. The same redemption right after costs about 1.5%.
- The rising fee limits how fast redemptions can drain the queue and gives borrowers time to adjust their rates.
- At launch the base rate was set at 100%, which kept redemptions off until it had decayed.

On the site: the **Redemption fee now** (Troves tab, home page) is Liquity's own redemption rate at the snapshot block; each
redemption's **Fee** column is the fee it paid as a share of the BOLD redeemed.

## The redemption price

| Branch | Price for every other operation | Price used for redemptions |
|---|---|---|
| WETH | Chainlink ETH/USD | the same: the oracle gap reflects ETH's move since the last Chainlink update |
| wstETH | Chainlink stETH/USD × canonical rate | max(stETH/USD, ETH/USD) × canonical rate while the two feeds are within 1% of each other; otherwise stETH/USD × canonical rate |
| rETH | min(market rate, canonical rate) × ETH/USD (market rate: Chainlink rETH/ETH) | max(market rate, canonical rate) × ETH/USD while the two rates are within 2%; otherwise the minimum |

The *canonical rate* is the ETH value of one wstETH or rETH reported by its token contract (Lido, Rocket Pool); the *market rate* is
its price on secondary markets. A larger divergence is treated as a possible anomaly, and the protocol falls back to the more
conservative price.

Using the higher of two prices for staked ETH lowers the collateral paid out when the references disagree. How this creates a second
window for redeemers after each ETH update is explained in [The two windows of an oracle update](../research/oracle-windows.md).

## Where it shows on the site

- **Redemption feed**: each redemption's branches, calls and troves in processing order ([Redemption feed](../site/redemptions/redemption-feed.md)).
- **Branch cards and Branch trends**: each branch's share of redemptions now and over time ([Branch cards](../site/branches/branch-cards.md)).
- **Trove overview**: each trove's place in its branch's order ([The redemption queue](queue.md)).
