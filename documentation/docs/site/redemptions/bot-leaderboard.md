# Bot leaderboard

The redeemers ranked by net profit over the chart range.

## What it shows

One row per sender address: its rank, the address (linked to Etherscan), the BOLD it redeemed, "contract" if it redeemed through
a contract, its net profit and its number of redemptions. The corner gives the number of bots.

## Data sources

Table `redemptions`: `sender`, `via_contract`, `amount` and the shown net profit (see
[Headline figures](headline-figures.md#transformations)).

## Update frequency

Every data update.

## Transformations

1. **Who counts as a bot:** a sender that redeemed through an intermediary contract at least once, or redeemed at least 3 times,
   over the whole history.
2. Exploit redemptions are left out.
3. Per bot, over the chart range: number of redemptions, BOLD redeemed, sum of net profit.
4. Sorted by net profit, then by number of redemptions.

## How it is drawn

A ranked list; the top three ranks are highlighted. Net profit is green when positive, red when negative.

## Caveats

- The leaderboard is **per sender address**. One operator often uses several senders and contracts; the
  [Operators](operators.md) table groups them.
- Net profit includes the estimate for the redemptions where no measurement exists.
- A sender that redeemed once or twice, directly, is not listed.

## Code references

- `queries.js`: `redemptionsQuery` (`is_bot`), `botsQuery`.
- `public/index.html`: `renderBots()`.
- Reference query 3 (planned).
