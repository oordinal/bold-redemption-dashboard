# boldbot.io data and documentation

[boldbot.io](https://boldbot.io) tracks Liquity V2 on Ethereum: every redemption and what redeemers made from it, every trove and
its place in the redemption queue, the branches, the Stability Pools and the batch managers. This documentation explains where
every figure comes from and how it is produced, and describes the dataset behind it, which is published for anyone to use and verify.

## How to use this documentation

| Purpose | Section |
|---|---|
| Understand the protocol terms used on the site | [Liquity V2 in brief](concepts/liquity-v2.md), [Glossary](concepts/glossary.md) |
| Understand the mechanisms and how the data is turned into charts | [Methodology](methodology/index.md) |
| Understand why redemptions behave as they do | [Research](research/index.md) |
| Review the data sources and the update frequency | [Data pipeline](pipeline/sources.md) |
| Look up a section of the site | [The site, section by section](site/index.md): one page per section, in the site's order |
| Download and query the data | [Getting the data](getting-started/download.md), [The dataset](data/index.md) |
| Verify a figure independently | [Reference queries](queries/index.md) |

## Principles

- **From the source.** Every figure is computed from Ethereum data and two exchanges' public prices. No figure is taken from another
  analytics service.
- **Measured, not modelled.** Redeemers' profits are measured from their own transfers in each transaction. A model estimate is shown
  instead, and marked `~`, only where a transaction does not allow a clean measurement (about 3% of redemptions): when it leaves the
  redeemer holding a token that has no reliable price, or when its measured result departs from an independent estimate by more than
  2% of the BOLD redeemed while market prices were normal, which typically means the transaction combined the redemption with
  unrelated trades. See [Profit: measured and attributed](methodology/profit.md#measuring-what-the-redeemer-kept).
- **Every rule stated.** What a figure includes and leaves out (an exploit, distorted prices, a period) is stated next to it on the
  site and in this documentation.
- **Verifiable.** The data is published with the queries that reproduce the site's figures, together with their expected results, so
  that any figure can be recomputed independently.

## Source code and contact

The code of the site, the data pipeline, the weekly release and this documentation is open source, in one repository:
[github.com/oordinal/bold-redemption-dashboard](https://github.com/oordinal/bold-redemption-dashboard). Questions, corrections
and suggestions are welcome: open an [issue on GitHub](https://github.com/oordinal/bold-redemption-dashboard/issues), write to
[oordinal@proton.me](mailto:oordinal@proton.me) or send a message on Discord to
[oordinal](https://discord.com/users/752209120488325220).

## Licence

The data is published under [CC BY 4.0](licence.md); the queries and scripts under the MIT licence.

!!! note "Status"
    This documentation is being written and reviewed. Pages marked *Planned* describe parts of the dataset that are not published yet.
