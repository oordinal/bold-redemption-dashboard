# Glossary

The terms used on the site and in this documentation, with the exact definition the site applies. Terms of the protocol itself are
explained in [Liquity V2 in brief](liquity-v2.md).

## Protocol

**BOLD**
:   Liquity V2's US-dollar stablecoin (`0x6440f144b7e50D6a8439336510312d2F54beB01D`).

**Branch**
:   One collateral type with its own troves and Stability Pool: WETH, wstETH or rETH.

**Trove**
:   One borrowing position: collateral and BOLD debt, owned as an NFT. Identified by its branch and its ID.

**Active trove**
:   An open trove with at least 2,000 BOLD of debt, in the redemption queue.

**Zombie trove**
:   A trove left below 2,000 BOLD of debt by a redemption. It cannot be operated until restored or closed.

**Collateral ratio**
:   A trove's collateral value ÷ its debt, at Liquity's oracle price for the branch.

**MCR, CCR, SCR, TCR**
:   Minimum collateral ratio (liquidation threshold), critical collateral ratio, shutdown collateral ratio, and total collateral
    ratio (a whole branch's collateral ÷ its debt). Read from the contracts.

**Batch, batch manager**
:   A group of troves whose interest rate is set by one manager address. All troves in a batch pay the same rate and management fee.

**Management fee**
:   The annual fee a batch charges its troves, on top of the interest rate.

**Upfront fee**
:   7 days of interest at the branch's average rate, added to the debt when a trove is opened, borrows more, or changes its rate
    earlier than 7 days after the previous change.

**Early rate change**
:   A rate change made earlier than 7 days after the previous rate update. It costs an upfront fee. An update that keeps the same rate costs
    nothing but restarts the 7 days.

**Stability Pool**
:   Each branch's pool of BOLD deposits, used to absorb liquidated debt.

**Unbacked debt**
:   A branch's total debt minus its Stability Pool deposits, never below zero. Redemptions are split across branches by it.

**Pool coverage**
:   A branch's Stability Pool deposits ÷ its debt.

## Redemptions

**Redemption**
:   One transaction that redeems BOLD. A transaction can touch several branches; the site counts it once.

**Redemption fee**
:   0.5% plus the base rate, charged in collateral and left in the redeemed troves.

**Oracle price**
:   Liquity's price for a collateral (Chainlink based), used for collateral ratios and liquidations.

**Redemption price**
:   The price used to size the collateral paid out. For WETH, the oracle price; for wstETH and rETH, the higher of two reference
    prices.

**Exchange price**
:   ETH's price on Coinbase and Bitstamp: the average of the two exchanges' public 1-minute candles, interpolated within the minute
    at the block's time. Used as the market reference.

**BOLD discount**
:   How far below $1 BOLD traded before a redemption, in percent, at the Curve BOLD/USDC price in the block before (Uniswap v3,
    then v4, if Curve has none). Negative when BOLD traded above $1 (a premium).

**Oracle gap**
:   How far the collateral's value at the exchange price exceeds what Liquity's redemption price paid for it, in percent.

**Edge**
:   What a redemption earns before costs: BOLD discount plus oracle gap, less the fee.

**On-chain vs exchange price**
:   The measured gross profit minus the estimated one. On normal days, the redeemers' trading costs (pool fees, price impact); a
    gain when on-chain prices run far above the exchanges.

**Measured profit**
:   What a redeemer actually kept, from its own token and ETH flows in the transaction, gas included, valued at Liquity's oracle
    price. Shown for about 97% of redemptions.

**Estimated profit**
:   The model used where no measurement exists. Marked with `~` on the site.

**Gross profit, net profit**
:   Gross profit is the result before gas and builder payments; net profit after them.

**Builder payment (tip)**
:   What a redemption paid the block builder: the priority fee plus any ETH sent to the builder from inside the transaction.

**Flash loan, flash swap**
:   Financing borrowed and repaid in the same transaction. A flash loan is recognised by its lender's event; a flash swap by its
    pattern (tokens received from a pool that is paid back later in the transaction).

**Operator**
:   The party presumed to run a set of redeemer addresses. Operators are not identified directly: they are inferred from on-chain links
    between addresses (a sender calling a contract, contracts sharing a deployer). The grouping is an attribution supported by the
    data, not a certainty. The site's [Operators](../site/redemptions/operators.md) table and the [research](../research/bot-strategies.md#what-an-operator-is)
    use different groupings, described on those pages.

**Effective operators**
:   1 ÷ Σ(share of profit)²: the number of equally profitable operators that would give the same concentration. On the site, shares of
    net profit among profitable operators; in the research, shares of gross profit. 4 means profit is spread as if among 4 equal
    operators.

**Distorted**
:   A redemption at a moment when Uniswap ETH/USDC was more than 3% away from the exchange price. Left out of averages, kept in
    totals.

**Exploit**
:   A redemption made in an exploit's transaction (so far the K3 Capital sBOLD exploit of 18 November 2026, 96 redemptions). Counted
    in volumes and in the troves' records; left out of every profit figure.

## Troves and the queue

**Debt in front**
:   The debt of every trove ahead of a trove in its branch's redemption order.

**System-wide distance** (on the site: **System-wide** in the trove list, **In front now** in the Batch Manager monitor)
:   How much BOLD must be redeemed across all three branches before a trove is reached, with the queue and the pools as they are now.
    Liquity splits each redemption between the branches, so a branch gives up only its share of every BOLD redeemed. The distance is
    computed in two steps, as Liquity splits:

    1. While any branch has unbacked debt, each redemption is split by unbacked debt. If the trove's debt in front is within its
       branch's unbacked debt: distance = debt in front ÷ the branch's share (its unbacked debt ÷ the unbacked debt of all branches).
    2. Otherwise, all unbacked debt is redeemed first, and the rest is split by the remaining debt: distance = the total unbacked
       debt + (debt in front − the branch's unbacked debt) ÷ the branch's share of the remaining debt.

    Example and diagram: [The redemption queue](../methodology/queue.md#from-one-branch-to-all-branches).

**Average week**
:   The mean of every 7-day redemption volume in the last 180 days (174 overlapping 7-day windows of daily totals, counted back
    from the trove snapshot). Exploit redemptions included, since those troves were redeemed.

**Busiest week**
:   The largest of those 7-day volumes.

**Queue colours**
:   Red: an average week of redemptions would reach the trove. Amber: only a week as busy as the busiest would. Green: neither.

**Refilling**
:   A trove redeemed for at least 10,000 BOLD in the last 60 days, which borrowed back at least 80% of it after its first redemption
    in that period, and was redeemed at least once in the last 30 days.

**Real rate**
:   What a trove actually paid to borrow over a period: interest, management fee, upfront fees and the cost of its redemptions, as a
    simple yearly rate of its average recorded debt.

**Rate with fees**
:   For a batch: the interest rate, management fee and rate-change fees a trove that stayed in the batch for the whole period paid,
    as a yearly rate.

## Stability Pools

**Pool yield**
:   The BOLD minted to a pool over a period ÷ the pool's time-weighted average deposits ÷ the period in years. A simple annual rate
    (APR). Liquidation gains are not included.

**Yield now**
:   75% of the branch's current interest a year ÷ the pool's deposits, at the latest sample.

**Just-in-time deposit**
:   A deposit made inside the liquidation transaction itself: the transaction adds more than 1 BOLD to the Stability Pool, liquidates
    one or more troves, and withdraws the deposit right after, together with its share of the collateral. For that moment it counts as a
    depositor, so it takes part of the collateral that would otherwise go to the pool's other depositors. Liquity documents the
    practice as a [known issue](https://github.com/liquity/bold#16---just-in-time-stabilitypool-deposits).

## Data

**Data update**
:   One run of the export job, every 10 minutes. Every figure on the site is as of the latest update.

**Data time**
:   The time of the block the latest update read. Periods such as "last 7 days" are counted back from it.

**Trove snapshot**
:   Every open and zombie trove, the branches and the batch managers, read at one block after each update.

**Sample**
:   One reading of a branch's debt, pool deposits and average rate (table `branch_samples`).
