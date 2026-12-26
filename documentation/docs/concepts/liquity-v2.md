# Liquity V2 in brief

This page explains the parts of Liquity V2 that the site measures. It describes the protocol as implemented in its contracts on
Ethereum mainnet, as far as the site's figures depend on it. Liquity's own documentation remains the authority on the protocol
itself; where the site relies on a contract function, its name is given so it can be checked.

## BOLD and troves

**BOLD** is the US-dollar stablecoin of Liquity V2. It is minted by borrowers against collateral and burned when debt is repaid or
redeemed.

A **trove** is one borrowing position: collateral deposited by its owner and the BOLD debt drawn against it. Each trove is an NFT,
so it has an owner address and a numeric ID (the site writes it as 0x-prefixed 32-byte hex). A trove's debt must stay at or above
**2,000 BOLD**.


!!! quote "Liquity's documentation"
    [Liquity v2 overview](https://github.com/liquity/bold#liquity-v2-overview) · [Borrowing and liquidations (FAQ)](https://docs.liquity.org/v2-faq/borrowing-and-liquidations)

## Branches

Each collateral type has its own **branch**, with its own contracts, troves and Stability Pool. There are three:

| Branch | Collateral | Minimum collateral ratio (MCR) | Critical ratio (CCR) | Shutdown ratio (SCR) |
|---|---|---|---|---|
| WETH | Wrapped ether | 110% | 150% | 110% |
| wstETH | Lido wrapped staked ether | 120% | 160% | 120% |
| rETH | Rocket Pool ether | 120% | 160% | 120% |

The thresholds above are read from the contracts at every data update (see [Branch cards](../site/branches/branch-cards.md)).

- A trove whose **collateral ratio** (collateral value ÷ debt, at Liquity's price) falls below the MCR can be **liquidated**.
- When a branch's **total collateral ratio** (TCR: all its collateral ÷ all its debt) is below the CCR, borrowing on it is restricted.
- When the TCR falls below the SCR, the branch can be **shut down**. While its TCR is below the SCR it is left out of regular
  redemptions.

A single contract, the **CollateralRegistry** (`0xf949982B91C8c61e952B3bA942cbbfaef5386684`), links the three branches and
handles redemptions. Each branch has a **TroveManager**, an **ActivePool** and a **StabilityPool**.


!!! quote "Liquity's documentation"
    [Multicollateral architecture](https://github.com/liquity/bold#multicollateral-architecture-overview) · [Collateral branch shutdown](https://github.com/liquity/bold#collateral-branch-shutdown) · [Safety Mode (CCR restrictions)](https://github.com/liquity/bold#safety-mode---critical-collateral-ratio-ccr-restrictions)

## Interest rates set by borrowers

Each borrower chooses their trove's annual interest rate. Interest accrues continuously on the debt. Of every branch's interest
and upfront fees, **75% is minted to its Stability Pool** as yield for depositors; the other 25% is directed by Liquity's governance to liquidity incentives.

Changing the rate earlier than **7 days** after the previous change costs an **upfront fee** of 7 days of interest at the branch's average
rate. The same fee applies when a trove is opened or borrows more.


!!! quote "Liquity's documentation"
    [Borrowing, fees and interest rates](https://github.com/liquity/bold#borrowing-fees-and-interest-rates) · [Upfront borrowing fees](https://github.com/liquity/bold#upfront-borrowing-fees) · [Premature adjustment fees](https://github.com/liquity/bold#premature-adjustment-fees)

## Batch managers

A borrower can hand the rate decision to a **batch manager**. A manager runs an **interest-rate batch**: all its troves pay the same
rate, which the manager sets, plus an annual **management fee**. When a manager changes the rate early (within 7 days of the last
change), the batch pays the upfront fee, shared by its troves in proportion to their debt. The site's
[Batch Manager monitor](../site/troves/batch-manager-monitor.md) follows every batch.


!!! quote "Liquity's documentation"
    [Delegation](https://github.com/liquity/bold#delegation) · [Batch interest managers](https://github.com/liquity/bold#batch-interest-managers) · [Batch management fee](https://github.com/liquity/bold#batch-management-fee) · [Batch premature adjustment fees](https://github.com/liquity/bold#batch-premature-adjustment-fees)

## Redemptions

Any BOLD holder can **redeem** BOLD: hand it to the protocol and receive collateral worth $1 per BOLD, less a redemption fee. This
gives BOLD a price floor. When BOLD trades below $1, buying and redeeming it is profitable, and the buying pushes the price back
up.

A redemption is one call to `CollateralRegistry.redeemCollateral()`. It proceeds in four steps (with diagrams in
[Redemptions, step by step](../methodology/redemptions.md)):

1. **Fee.** The registry decays the base rate for the time since the last redemption, adds the amount redeemed as a share of BOLD
   supply, and adds the 0.5% floor (see below).
2. **Split across branches.** The amount is split between branches in proportion to their **unbacked debt**: the branch's total debt
   (`getEntireBranchDebt`) minus the BOLD in its Stability Pool (`getTotalBoldDeposits`). One call redeems at most the total
   unbacked debt of all branches. If no branch has unbacked debt, the amount is split in proportion to total debt. Branches below
   their SCR are left out.
3. **Troves in order.** Each branch's TroveManager redeems its troves from the **lowest interest rate up**, after first redeeming its
   most recent zombie trove, if any. For each trove it cancels debt and takes collateral of equal value at the redemption price,
   until the branch's share is used up. Troves with a collateral ratio below 100% are skipped.
4. **Settlement.** The redeemed BOLD is burned. The collateral, minus the fee, goes to the redeemer. The fee stays in the redeemed
   troves: it belongs to their owners, not to the protocol.

A redeemed borrower loses collateral and debt of equal value, so their net equity is unchanged (slightly higher, by the fee). What
they lose is the collateral exposure, and the cost of rebuilding the position if they want it back.

Because the order is by interest rate, a higher rate protects a trove: more debt stands **in front** of it. The site measures this
distance for every trove (see [Trove overview](../site/troves/trove-overview.md)).

### The redemption fee

`fee = 0.5% + base rate`, capped at 100%.

- Each redemption raises the base rate by the amount redeemed as a share of total BOLD supply. The raised rate applies to the
  redemption that caused it.
- Between redemptions, the base rate decays exponentially with a **half-life of 6 hours**.

Example: with a base rate near zero, redeeming 0.5% of the BOLD supply costs 0.5% + 0.5% = 1.0%. The same redemption right after
costs about 1.5%.

### The redemption price

For WETH, collateral is valued at the Chainlink ETH/USD price. For wstETH and rETH, the redemption price is the **higher** of two
reference prices (one using the token's own exchange rate, one using its market price). That lowers the collateral paid out when
the two disagree.

### The arbitrage

Redemptions are made almost entirely by automated bots, usually in one transaction: buy BOLD, redeem it, sell the collateral. The
trade pays when:

`BOLD discount + oracle gap > redemption fee + trading costs + gas + builder payment`

- **BOLD discount:** BOLD bought below $1 redeems for $1 of collateral.
- **Oracle gap:** Chainlink updates only on a price deviation or a heartbeat. When the market price of ETH has risen since the last
  update, the redemption price is too low and the redeemer receives more than $1 of collateral per BOLD.

The site measures both, and the redeemers' actual profit, for every redemption (see [Redemptions](../site/redemptions/index.md)).


!!! quote "Liquity's documentation"
    [BOLD redemptions](https://github.com/liquity/bold#bold-redemptions) · [Redemption routing](https://github.com/liquity/bold#redemption-routing) · [Redemption fees](https://github.com/liquity/bold#redemption-fees) · [Redemption impact on borrowers](https://github.com/liquity/bold#redemption-impact-on-borrowers) · [Oracles in Liquity v2](https://github.com/liquity/bold#oracles-in-liquity-v2) · [Mitigating oracle frontrunning](https://github.com/liquity/bold#mitigating-redemption-arbitrages--oracle-frontrunning) · [Redemptions and delegation (FAQ)](https://docs.liquity.org/v2-faq/redemptions-and-delegation)

## Zombie troves

A trove that a redemption leaves with less than 2,000 BOLD of debt becomes a **zombie trove**. It cannot be operated until its owner
brings the debt back above the minimum or closes it. The most recent zombie trove of a branch is redeemed first by the next
redemption, so small leftover positions do not block the order.


!!! quote "Liquity's documentation"
    [Zombie troves](https://github.com/liquity/bold#zombie-troves)

## Stability Pools and liquidations

Each branch's **Stability Pool** holds BOLD deposited by depositors. When a trove is **liquidated**:

- its debt is cancelled against the pool's BOLD, which is burned;
- the pool receives the trove's collateral, worth the debt plus up to a 5% bonus at Liquity's price;
- if the pool cannot cover the debt (Liquity keeps 1 BOLD in it), the rest of the debt and collateral is **redistributed** to the
  branch's other troves.

Depositors therefore earn two things: **yield in BOLD** (their share of the 75% of interest and fees) and **liquidation gains in
collateral**. The site reports them separately (see [Stability Pools](../site/branches/stability-pools.md)).

Because deposits in a pool reduce its branch's unbacked debt, a well-covered branch receives a smaller share of redemptions. The
site calls deposits ÷ debt the **pool coverage**.


!!! quote "Liquity's documentation"
    [Stability Pool implementation](https://github.com/liquity/bold#stability-pool-implementation) · [Liquidation and the Stability Pool](https://github.com/liquity/bold#liquidation-and-the-stability-pool) · [Liquidation penalties and collateral surplus](https://github.com/liquity/bold#liquidation-penalties-and-borrowers-collateral-surplus) · [Redistributions](https://github.com/liquity/bold#redistributions) · [Just-in-time Stability Pool deposits (known issue 16)](https://github.com/liquity/bold#16---just-in-time-stabilitypool-deposits) · [BOLD and Earn (FAQ)](https://docs.liquity.org/v2-faq/bold-and-earn)

## Urgent redemptions

On a branch that has been shut down, debt can be cleared through **urgent redemptions**, which carry no fee and pay a 2% collateral
bonus. None have occurred to date.

!!! quote "Liquity's documentation"
    [Collateral branch shutdown](https://github.com/liquity/bold#collateral-branch-shutdown)

## Liquity's own documentation

The authority on the protocol is Liquity's documentation. Each section above links to the part of it that explains the same concept.

| Source | Content |
|---|---|
| [Liquity v2 repository (README)](https://github.com/liquity/bold) | the protocol as implemented: architecture, borrowing and fees, redemption routing and fees, zombie troves, the Stability Pool, liquidations, delegation and batches, branch shutdown, oracles, known issues |
| [Liquity v2 FAQ](https://docs.liquity.org/v2-faq/general) | the protocol explained for users: borrowing and liquidations, redemptions and delegation, BOLD and Earn |
| [Technical resources](https://docs.liquity.org/v2-documentation/technical-resources) | contract addresses, audits and technical references |
