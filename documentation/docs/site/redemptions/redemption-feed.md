# Redemption feed

Every redemption since the launch, newest first, sortable by any column. Each row opens a trove-level breakdown of the redemption.

## What it shows

| Column | Definition |
|---|---|
| **Tx** | the transaction, linked to Etherscan |
| **Time** | block time |
| **BOLD** | BOLD redeemed |
| **Branches** | branches redeemed |
| **Sender** | the account that sent it |
| **Price** | BOLD's reference price in the block before (Curve, else Uniswap v3, else v4) |
| **Discount** | BOLD's discount to $1 at that price (estimate) |
| **Oracle gap** | the collateral's value at the exchange price above Liquity's redemption price (estimate); tagged *distorted* when on-chain prices were more than 3% from the exchanges |
| **Fee** | redemption fee, % of the BOLD redeemed |
| **Gross** | gross profit, before gas and builder payments |
| **Net profit** | what the redeemer kept |
| **Margin** | net profit ÷ the cost of the BOLD (`amount × price`) |

Profit figures are measured; `~` marks an estimate. Tags: *bot* next to a sender that redeems through a contract or has redeemed at
least 3 times (as in the [Bot leaderboard](bot-leaderboard.md)); *distorted* next to the oracle gap of a redemption at distorted
on-chain prices; *exploit* in place of the profit figures of an exploit's redemption.

**An opened row** shows:

- for each branch: BOLD redeemed, collateral paid out, and the oracle, redemption and market prices;
- the redemption calls, when the transaction made several;
- every trove redeemed, in processing order, with its rate, debt redeemed and what it kept;
- inclusion costs (gas, builder payments) and the result;
- the result as two bars at one scale: **Edge** (what the trade earned) and **Cost** (what it gave up), from the six components of
  the [Weekly breakdown](weekly-breakdown.md); the net profit, hatched, fills the shorter bar.

A redemption can be shared with a link: `/redemptions?tx=<hash>`.

## Data sources

- `redemptions.json`: every redemption's row (from `redemptions`, with the shown figures).
- `tx/<hash>.json`: one file per redemption, loaded when its row is opened (from `redemption_events` and `redemption_troves`).

## Update frequency

Every data update.

## Transformations

The row figures are those of [Headline figures](headline-figures.md#transformations). Calls are told apart from the order of the
`Redemption` events: each call emits one per branch in branch order, so a new call starts when the order restarts, and each trove
belongs to the call of the next `Redemption` event of its branch.

## How it is drawn

50 rows per page. Sorting by any column; empty values always go last; ties are broken by time.

## Caveats

- The feed does not follow the chart range.
- Margin uses BOLD's reference mid price, not the price the redeemer actually paid.

## Code references

- `queries.js`: `redemptionsQuery`, `shownRow()`, `allTxDetails()`.
- `public/index.html`: `FEED_COLUMNS`, `renderFeedPage()`, `txDetailHtml()`, `profitBarHtml()`.
