# Telegram alerts

[@BoldbotAlertsBot](https://t.me/BoldbotAlertsBot) sends alerts about any trove or Stability Pool deposit someone follows, and
summaries on request. The bot uses the site's own data and rules.

## What it sends

**For a followed trove** (at most one message per trove per data update, combining what happened):

| Alert | When |
|---|---|
| **Redemptions reach it** | a self-managed trove was redeemed against (all redemptions since the last update, summed), or redemptions hit troves of its batch: debt repaid and the result for the trove |
| **The queue ahead moves** | a batch that was in front of a self-managed trove moved its rate above the trove's: the new debt in front |
| **The batch rate changes** | the trove's batch manager changed the rate: the new rate and what it costs the trove a year |
| **Its status changes** | it joins or leaves a batch, becomes a zombie or closes (a last message; the subscription ends) |

Each message gives the trove's queue figures and colour band, with the Troves tab's rules.

**For a followed depositor** (an address, all its deposits): after each liquidation that used a deposit, the liquidations, the BOLD
used, the collateral received and its value at the time; a warning once liquidations have used 80% of it; a note when it is withdrawn,
topped up or closed.

**Commands:** `/status` (the followed troves), `/safe` (the lowest rate to stay in the green on each branch and for each followed trove),
`/digest` (a daily, weekly or monthly summary, sent at 08:00 UTC), `/list`, `/stop`, `/help`. Up to 20 troves and depositors per chat.

## Data sources

The same data update as the site: the trove snapshot, the redemptions, the liquidations and the depositor snapshot. `/status` and
`/safe` read the published `troves.json`, which carries the average and busiest week, so their colour bands match the alerts.

## Update frequency

Alerts are checked after every data update (every 10 minutes), so they arrive up to about 15 minutes after a change on chain.

## Transformations

After each trove snapshot, every followed trove or depositor is compared with the state last reported for it, and what changed is
sent. Because the comparison is with the last **reported** state, each change is reported once, even if a run is repeated.

- Queue figures: debt in front, system-wide distance (in two steps), average and busiest week, colour band: see
  [Troves](troves/index.md#the-queue).
- Deposits: replayed through each liquidation as Liquity computes it (see [Stability Pools](branches/stability-pools.md#transformations)).
- **Lowest rate in the green** (`/safe`): the lowest rate whose debt in front would put the trove beyond the busiest week.

## How it works

- Following: the *Alerts on Telegram* button opens the bot with a start code for the trove or depositor; Telegram sends it to the
  site's webhook (a Vercel function protected by a secret), which stores the subscription.
- Storage: Upstash Redis (free tier) holds the subscriptions and the last reported states. **Nothing about subscribers is published**,
  in the dataset or anywhere else.
- The bot stops nothing: if Telegram or the storage fails, the data update continues.

## Caveats

- Alerts are for information only. A change can happen and reverse within one update interval without an alert.
- The colour band is a picture of the queue at that moment, not a forecast.

## Code references

- `alerts.js`: `runAlerts()`, `runDepositAlerts()`, `runDigests()`, `weekVolumes()`, `buildModel()`.
- `api/telegram.js` (the webhook), `api/_view.js` (queue position, colour band, collateral ratio, liquidation price, the lowest rate in
  the green).
