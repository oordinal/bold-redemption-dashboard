# The BOLD price and competition above the peg

!!! info "Data"
    Every redemption from 19 May 2025 to 25 December 2026: 3,019, the latest on 17 December 2026. **Always left out:** the 96
    redemptions of the K3 Capital exploit (18 November 2026) and the 25 at distorted on-chain prices (29 October 2026).
    [Why](index.md#what-is-always-left-out).

## The closer BOLD is to $1, the more redemptions need the oracle

![When redemptions happen by BOLD price, and builders' share by number of competitors](../assets/figures/r_peg.png)

| BOLD price in the block before | Redemptions | Near an oracle update | Gap | Discount | Fee | Builders' share |
|---|---|---|---|---|---|---|
| below $0.995 | 327 | 43% | 0.45% | 0.62% | 0.90% | 20% |
| $0.995–0.999 | 2,047 | 61% | 0.76% | 0.30% | 0.82% | 45% |
| $0.999–1.000 | 337 | 77% | 1.11% | 0.05% | 0.82% | 37% |
| $1.000 or more | 305 | 91% | 1.78% | −0.17% | 1.11% | 61% |

*Near an oracle update: within a minute of one (classes A and B). Gap, discount and fee: totals over the BOLD redeemed in each band,
measured as on the site (the gap at ETH's exchange price). A negative discount is the premium paid for BOLD above $1. Builders' share:
builder payments over measured gross profit.*

- **Below $0.995**, buying BOLD is cheap enough that most redemptions (57%) happen away from any oracle update: they trade the
  discount.
- **As BOLD approaches $1**, the discount disappears and redemptions crowd around the updates: 91% of those at $1 or more came within a
  minute of one.

## Above the peg, the gap gets bid away

With BOLD at $1 or more there is no discount to trade: a redemption lives on the oracle gap alone, which must cover the fee and the
premium paid for BOLD. Several bots then target the same oracle update, and the competition plays out in payments to the block
builder.

- Across all redemptions at $1 or more, builders took **61%** of the measured gross profit, against 20% below $0.995.
- When **two operators** (two distinct redeeming contracts; see [What an operator is](bot-strategies.md#what-an-operator-is)) competed
  for one update with BOLD at $0.999 or more, builders took **65%** of the gross profit (70 cases), against 47% below that price; with
  three or more, 55% (18 cases).

**A bidding war** (23 March 2026, BOLD at $1.004): two operators redeemed around the same update. The first made $2,130 of measured gross
profit and paid $1,171 to the builder, keeping $958. The second, five blocks later, redeemed five times; on the largest it made $2,445
gross and paid $2,442 of it to the builder, keeping $2.

## On the site

The home page's **BOLD vs $1** record comes from the same history: how often a redemption followed within 24 hours when BOLD was in each
band. Above $1, redemptions depend on ETH moving faster than the oracle, which an hourly price does not show (see [Home
page](../site/home.md)).
