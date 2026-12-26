# Research

Why redemptions happen when they do, who makes them, how they compete, and what they cost the rest of the system. These pages
summarise boldbot.io's research on every Liquity V2 redemption since launch. Many of the site's design choices rest on it: the
oracle-gap estimate, the exchange price as reference, the "distorted" tag, the BOLD-vs-$1 record on the home page, the queue colours
and the Batch Manager monitor.

## What is always left out

!!! warning "Two sets of redemptions are left out of every research figure"
    - **The K3 Capital exploit, 18 November 2026: 96 redemptions, 3.17M BOLD.** BOLD taken from K3 Capital's sBOLD vault and cashed
      out through redemptions in the same transactions. Those redemptions were not arbitrage: the exploiter redeemed without regard to
      profit, so they say nothing about how redeemers behave.
    - **Distorted on-chain prices, 29 October 2026: 25 redemptions, 6.26M BOLD.** During heavy USDT selling, Uniswap ETH/USDC
      strayed 3% or more from the exchange price. Those redemptions' "oracle gap" was the distortion, not the oracle's delay.
      The rule (Uniswap ETH/USDC 3% or more from the exchange price) found no other day.

    Both are removed from the research copy of the database before any computation, so no figure, table or chart can include them.
    The site handles them in the same spirit: it counts them in volumes and troves' records, and leaves them out of profit figures
    (the exploit) and averages (distorted prices).

## The data

| | |
|---|---|
| **Redemptions** | every redemption from 19 May 2025 to 25 December 2026, the two sets above left out: 3,019, for 54.0M BOLD (the latest on 17 December 2026; none since) |
| **Oracle** | every Chainlink round of the three feeds Liquity uses (ETH/USD, stETH/USD, RETH/ETH), to 25 December 2026 |
| **Market** | Coinbase ETH-USD 1-minute candles; Uniswap ETH/USDC; Curve and Uniswap BOLD/USDC, hourly; to 25 December 2026 |
| **Blocks** | each redemption's position in its block, the block's size, and the position of any oracle update in the same block |
| **Mempool** | for 4 sample days, whether oracle updates and redemptions were seen in the public mempool (Flashbots mempool-dumpster); not refreshed |

## Measured as on the site

Every figure is measured with the site's own definitions, taken for each redemption from the same query that feeds the site:

- **Profit**: the redeemer's measured result (the estimate only where no measurement exists, about 0.5% of these redemptions); gas and
  builder payments at Liquity's oracle ETH price. Summed over the research data, gross profit, builder payments and net profit equal
  the site's own totals for the same redemptions.
- **Oracle gap**: the collateral's value at ETH's exchange price (Coinbase and Bitstamp, at the moment of the redemption) above what
  Liquity's redemption price paid for it, per branch.
- **BOLD discount**: at the Curve BOLD/USDC price in the block before.
- **Cost to borrowers**: the site's [real-rate](../site/real-rate/index.md) definition.

The research was first written as a report in October 2026 (data to 15 October 2026), which valued profit and gaps with the first
estimate at Uniswap prices. Recomputed up to 15 October 2026, every count and every timing and block-position result matches the report
exactly; the profit-based figures (net profit, builders' share, cost to borrowers) differ, because they are now measured as on the
site.

!!! note "Dated findings"
    Research describes a period, not the present. The numbers here are refreshed with new data; when they change, the
    [Changelog](../changelog.md) says so.

## Chapters

| Chapter | The question |
|---|---|
| [The oracle lags the market](oracle-lag.md) | Do redemptions follow the oracle's delays? |
| [The two windows of an oracle update](oracle-windows.md) | Why does one ETH move open two opportunities, and how are they used? |
| [Position in the block and MEV](block-position.md) | How do bots get ahead of the oracle update, and who gets paid for it? |
| [Bot strategies and competition](bot-strategies.md) | Do all bots do the same thing? Is competition growing? |
| [The BOLD price and competition above the peg](peg-competition.md) | How does BOLD's price change the game? |
| [Who gains and who pays](who-pays.md) | What do redemptions cost borrowers? |

## How the research reaches the site

| Finding | On the site |
|---|---|
| The oracle gap is the larger source of profit | the oracle gap is estimated for every redemption and shown in the [Weekly breakdown](../site/redemptions/weekly-breakdown.md) |
| On-chain prices can stray far from the market | ETH's exchange price is the reference; redemptions at gaps of 3% or more are tagged *distorted* |
| Redemptions cluster around oracle updates | Liquity's oracle price, not Uniswap's, values each measured result |
| BOLD's distance from $1 predicts redemptions | the home page's BOLD-vs-$1 bands and record |
| Batches moving ahead redeem troves deep in the queue | *Batches ahead* in a trove's detail; the Batch Manager monitor |
