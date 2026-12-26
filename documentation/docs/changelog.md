# Changelog

Changes to the dataset's schema, to the methods behind the site's figures, and to this documentation. Newest first.

## Documentation

- **25 December 2026**: research measured with the site's definitions (measured profit, the oracle price for gas and builder
  payments, the exchange price for the oracle gap, the real-rate cost to borrowers) instead of the report's first estimate at Uniswap
  prices; profit-based research figures changed accordingly.
- **25 December 2026**: research recomputed on data to 25 December 2026, from a copy of the database without the K3 Capital exploit
  (18 November 2026) and the distorted redemptions (29 October 2026); every research chart redrawn from that data.
- **December 2026**: first draft of the documentation.

## Methods

Changes to how a figure is computed, with the date they took effect on the site.

| Date | Change |
|---|---|
| December 2026 | Queue distance across branches computed in two steps, as Liquity splits redemptions: by unbacked debt until none is left, then by debt. Before, one step was assumed. |
| December 2026 | The "typical week" renamed "average week" (the mean 7-day volume of the last 180 days); unchanged in value. |
| December 2026 | Data updated every 10 minutes (before: every 30 minutes). |
| 18 November 2026 | The K3 Capital sBOLD exploit's 96 redemptions tagged: kept in volumes and troves' records, left out of profit figures. |

## Schema

No release yet.
