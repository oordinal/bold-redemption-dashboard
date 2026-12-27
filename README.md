# BOLD Redemption Dashboard

Tracks every redemption of Liquity V2's BOLD stablecoin on Ethereum mainnet and measures what the
redeemers actually made: BOLD discount, oracle gap, redemption fee, gas, builder tips and net profit.
The **Troves** tab shows every open trove: health, place in the redemption queue, the cost of a safer rate,
its redemption record, its batch manager and who may act on it. The **Methodology** tab explains the redemption
mechanics and how the figures are computed.

## Run locally

Requires Node 20+ and an [Alchemy](https://www.alchemy.com/) API key (the free tier is enough).

```bash
cp .env.example .env        # then put your key in ALCHEMY_API_KEY (and optionally ETHERSCAN_API_KEY)
npm install
npm start                   # http://localhost:3000
```

The first start syncs every redemption since the V2 launch (about 15 minutes); after that the server
syncs new blocks every 5 minutes and the **Sync now** button triggers one on demand.

An [Etherscan](https://etherscan.io/apis) API key (free) is optional: with `ETHERSCAN_API_KEY` set, the sync looks up who
deployed each bot contract, which the Operators card uses to group contracts. Without it, deployers show as unknown.
It is also what the Troves tab's borrowing record and "refills" tag are read with (one request per branch per sync); without
it, that record is left out. And it fills the rare gaps in Alchemy's internal ETH transfers when measuring profit; without it,
those few redemptions keep their estimate.

## How the hosted version works

Vercel only serves static files, so the data is produced elsewhere:

1. `.github/workflows/sync.yml` runs every 10 minutes, started by an external scheduler (and on demand from the Actions tab). It restores
   the SQLite database from the `data` branch, runs `node export.js out` to sync new redemptions,
   and force-pushes the JSON snapshot plus the database to `data` as a single commit.
2. Vercel serves `public/` and proxies `/data/*` to that branch (see `vercel.json`).
3. The page detects that there's no API and reads `data/*.json` instead.

Setup: add your Alchemy key as the repository secret `ALCHEMY_API_KEY` (and optionally your Etherscan key as
`ETHERSCAN_API_KEY`), run the workflow once, then import the repository in Vercel with the default settings.
GitHub delays or drops scheduled runs (in practice they came hours apart), so the workflow's own schedule is only a
backup that runs twice a day. The regular refresh comes from an external cron service (for example cron-job.org), which starts the
workflow every 10 minutes with a `POST` to
`https://api.github.com/repos/<owner>/<repo>/actions/workflows/sync.yml/dispatches` and the body `{"ref":"main"}`,
authenticated by a fine-grained token limited to this repository with only the Actions (read and write) permission.
Starting the workflow by hand from the Actions tab refreshes the data at once. If the external service stops, the
backup still refreshes the data about every 12 hours (GitHub may delay those runs).

## Files

| File | Role |
|---|---|
| `worker.js` | Scans `Redemption` events, enriches each tx with prices and costs, measures each redeemer's result from its own transfers, writes SQLite |
| `queries.js` | The queries behind the feed, the stats tiles and the data for the cards (trove rows, addresses) |
| `exchange.js` | ETH's exchange price at each redemption (`cex_eth_usd`): Coinbase and Bitstamp public 1-minute candles, averaged and interpolated within the minute; no API key. Run by the sync after the measured results; the whole history takes about 6 minutes once, then one or two requests per sync |
| `index.js` | Local server: API, static files and the periodic sync |
| `troves.js` | Troves tab: snapshot of every open trove, the branches and the batch managers, read at one block (about 8 bundled read-only calls), plus the number of active troves at the block about 30 days earlier (one more call, for the change shown on the tab), stored in the `trove_snapshot` table |
| `troveops.js` | Troves tab, borrowing record: every trove operation other than redemptions (borrowing, repaying, collateral changes, closing, rate and batch changes, liquidations), from the TroveManagers' `TroveOperation` events through Etherscan's log API, stored in the `trove_ops` table. One request per branch per sync; the first run reads the history since the V2 launch (about 20 requests). Also the TroveManagers' `Liquidation` events, in the `liquidations` table: how much of each liquidation the Stability Pool absorbed (BOLD burned) and how much was redistributed to other troves (debt moved); one more request per branch per sync, and a failure keeps what is stored. Its export (`troveops.json`) also gives, for the troves redeemed in the last 60 days, what the pages' "refills" tag reads: the BOLD redeemed (`r60`), the BOLD borrowed back after the trove's first redemption in those 60 days, netted per transaction (`k60`), and the last redemption (`lr`) |
| `poolvolume.js` | Redemptions tab, pool volume cards: BOLD bought from the four BOLD/USDC pools (Curve, Uniswap v3, Uniswap v4, Aero), from their swap events and, on Curve, the liquidity events of transactions that add USDC and take out BOLD alone (a purchase without a swap event), through Etherscan's log API; stored in the `pool_events` table and published per pool and UTC day as `pool_volume.json` (served at `/api/pool_volume`). One request per event stream per sync (six); the first run reads the history since the V2 launch (about 50 requests). A failure keeps the events already stored |
| `batchmanagers.js` | Troves tab, Batch Manager monitor and Branch trends: every `BatchUpdated` event of the three TroveManagers (rate, management fee, debt and upfront fee of each batch) through Etherscan's log API, stored in `batch_events`; each branch's debt, Stability Pool deposits and average interest rate (ActivePool weighted debt sum over recorded debt) at the trove snapshot's block after every sync, stored in `branch_samples`, with the history from 20 August 2026 filled every 2 hours on the first run (about 1,150 archive reads, 2 minutes); operator names from Liquity's list of known delegates (re-read daily, last good copy kept). Published as `batch_managers.json` (served at `/api/batch_managers`): per batch its operator, rate, fee, debt and troves now, rate steps, rate changes, raises just above another batch and redemption hits over the last 90 days, and a score that the pages no longer show (kept so the file's format does not change); each branch's samples over 90 days, one per 2 hours plus the latest, and its redemptions (BOLD per redemption, for the Redeemed by branch card). Each sample also holds the branch's interest a year, the pool's yield not yet minted, and the BOLD minted to the pool since the previous sample (Transfer events from the zero address to the pool: 75% of the interest and upfront fees, read through Etherscan and credited to the first sample at or after their block, with the part from upfront fees paid in an exploit's transactions kept apart for the page's hover note); the page turns them into each pool's realized yield over 30 or 90 days and the rate it accrues at now. Two requests per branch per sync (events and mints) and one Multicall3 read. A failure keeps what is stored; until the history is complete the file is not written. Earlier samples, from 25 May 2026 up to that history, are read once after it (about 1,050 archive reads, 90 seconds; own progress in `sync_state`, `early_samples`), for the 180-day figures (the debt bridge, on both pages, and the Stability Pools): they are older than every other sample and are not exported in `batch_managers.json`; their BOLD mints are read once afterwards by `stabilitypool.js` (see below), so the Stability Pools' 180 days count every mint |
| `mobile.js` | The phone page's summary, `mobile.json` (about 150 KB, served at `/api/mobile`): the home page's redemption conditions (the last 24 hours against 180 days, BOLD redeemed per hour over 7 days) and headline figures; BOLD redeemed per week and per period (24 hours to 180 days) with the edge and cost parts, BOLD sources, flash financing and top redeemers; the latest 50 redemptions; each branch's share of a redemption, average rate, pool yield, BOLD redeemed over 30 days, collateral ratio and Liquity's thresholds (minimum, critical, shutdown); the Batch Manager Monitor with each manager's rate steps and hits; the debt and collateral each zombie trove held before the redemptions that left it below the minimum (so the trove search finds it by what its owner remembers); each branch's debt bridge over 7, 30, 90 and 180 days (`supply`): the debt at the start (2-hour samples, `getEntireBranchDebt`; for 180 days the earlier samples described under `batchmanagers.js`) and now, and in between borrowing re-borrowed by troves redeemed in the window and other new borrowing, repayments by troves that stay open and of troves closed (borrowing and repayments netted per transaction and trove, so borrowing repaid in the same transaction counts 0), BOLD redeemed, liquidations absorbed by the Stability Pools and redistributed; interest and fees are the rest of the change; Branch trends with the desktop chart's points (every 2-hour sample of the last 30 days, before that the latest in each 8-hour step of the clock, UTC, so every update draws the same points). Built from the same rows and files as the desktop page, with its rules (an exploit's redemptions counted in volumes and left out of profit figures). A failure never stops the export: that update publishes no `mobile.json`, and the phone page sends its visitors to the desktop page until the next one |
| `export.js` | Sync, trove snapshot, trove operations, Telegram alerts and summaries, then write the static JSON snapshot (used by the GitHub Action) |
| `alerts.js` | Telegram alerts for the troves and the Stability Pool depositors people follow: compares each with the state last reported for it and sends what changed; also the daily, weekly or monthly summaries (`/digest`) |
| `stabilitypool.js` | The Stability Pools, for the Stability Pools section of both pages and the depositors' alerts: every `DepositUpdated` event of the three pools (Etherscan, table `sp_deposit_updates`; the first run reads the history since launch, about 50 requests); for each liquidation, read from its transaction receipt, the pool's BOLD at the moment of the liquidation (deposits made earlier in the same transaction included), Liquity's price, the "just-in-time" deposits (more than 1 BOLD added just before the liquidation and withdrawn right after in the same transaction: they share the collateral) and ETH's exchange price at that minute (columns of `liquidations`); and every depositor's deposit, collateral and BOLD yield to claim, read at the trove snapshot's block (`sp_snapshot`). Also, once, the BOLD minted to each pool before the batch-manager history (its 2-hour samples from 25 May carry none), so the section's 180 days count every mint. Exported as `mobile.json`'s `pools` (the liquidations of the last 180 days; each pool's yield, interest paid and size at the start over 7, 30, 90 and 180 days from the 2-hour samples, as the branch cards' yield; the yield per BOLD deposited, cumulative) and `depositors.json` (about 100 KB, `/api/depositors`: each depositor's pools, with the liquidations since its last deposit or withdrawal replayed as Liquity computes them). A failure keeps what is stored |
| `realrate.js` | The real rate, for the Real rate tab and each trove's Real rate section: what each trove has actually paid to borrow, from the database only (no request). Every trove ever opened is replayed forward in block order: interest and, in a batch, the management fee accrue at the rate in force; operations add their debt change and upfront fee; a batch manager's early rate change adds the trove's share of its fee (fee × trove debt / batch debt); each redemption sets the debt recorded after it (checked against every redemption and today's debt, within 0.03%). Batch membership from the `joinBatch` / `exitBatch` events of the same transaction. Upfront fees by cause: rate changes (the owner's, and the manager's shared by debt), borrowing (opening and new debt), re-borrowing (new debt replacing debt redeemed in the 30 days before, redemptions matched oldest first; redeemed debt not borrowed again gets an estimate, 7 days of the branch's average rate, counted only when chosen on the pages). Cost of redemptions at market prices per branch: the collateral taken below its market price (exchange ETH price × the collateral's on-chain price in ETH), less the redemption fee the trove keeps, plus the debt repaid at $1 while BOLD traded below $1; where the on-chain ETH price strays more than 2% from the exchanges, the redeemer's measured gross profit per BOLD. Yearly rates of the recorded debt. Exported as `history.json` (about 500 KB, `/api/history`: every trove month by month, closed ones included; troves open under an hour left out) and `realrate.json` (about 230 KB, `/api/realrate`: the troves in the snapshot over 30, 90 and 180 days, and each batch manager's batch, as paid by a trove that stayed in it, with the batch's totals in BOLD). A failure never stops the export |
| `api/telegram.js` | Vercel function: the webhook of @BoldbotAlertsBot (follow a trove, `/status`, `/safe`, `/digest`, `/list`, `/stop`, `/help`) |
| `api/_view.js` | Shared by the bot and the summaries: queue position, colour band, collateral ratio, liquidation price and the lowest rate to stay in the green (not an endpoint: the underscore keeps Vercel from serving it) |
| `telegram-setup.js` | One-time setup: registers the bot's webhook and command menu with Telegram (`--check` shows them) |
| `public/index.html` | The site, one page with six views: the home page (`/`), Redemptions (`/redemptions`), Troves (`/troves`, `?q=` a search by ID or owner address; the trove overview also finds troves by debt or collateral, within 10%, zombie troves by what they held before), Branches (`/branches`: the branches, Branch trends, the Stability Pools section, with the phone page's figures in the desktop layout: Stability Pool deposits (the search; under it real deposits shown in turn as examples, as the home page's troves, or the depositor found, laid out as a trove's open row; then the deposits saved in the browser; `?deposit=<address>` opens a depositor) and beside it the latest liquidations, a table whose rows open their details, Debt concentration and "BOLD debt and supply reduction"), Real rate (`/real-rate`: the saved troves' real rate, month by month, from `history.json`; examples when none is saved; a trove search) and Methodology (`/methodology`: no tab; opened from the home page's Methodology card and from the blue book links beside the figures, each to its section). Each trove's detail row shows the trove's real rate from `realrate.json`. The Batch Manager monitor compares each batch with the other troves of its branch over the last 90 days (or since it registered): its rate with fees (interest, management fee and rate-change fees, as paid by a trove that stayed in the batch the whole period: the rate and fee averaged over time, each early change's fee as a share of the batch's debt when it was charged, so troves joining or leaving do not move it) against their debt-weighted median (only the troves open today, each in its batch now), its rate-change fees as a yearly rate, the share of its debt redeemed against its branch's, and the BOLD in front of it now (with the trove explorer's colours); redemptions are shown apart, not spread over the batch, and borrowing and re-borrowing fees, which depend on each borrower, are left out. Above the table, the share of the debt now: one bar of every batch's debt (the five largest in their own colour, kept on every branch filter; the rest together) and the debt of troves not in a batch, following the branch filter. Its open row adds its debt over 90 days (after each of its events, with its rate changes marked: raised, raised early with an upfront fee, cut), its share of all BOLD debt and of its branch's, and the breakdown of its rate with fees over 30, 90 or 180 days. The same look as the phone layout (sections without panels, a bar that blurs once the page scrolls, the BOLD token's mark after amounts in the figures). The branch overview, the Stability Pools, the debt bridge and the zombie troves' earlier debt in the home page's search come from `mobile.json` (`/api/mobile` on the local server); without it the Branches tab shows the branch cards from the trove snapshot. Vercel (`vercel.json`) and the local server serve it at each address |
| `public/m.html` | The phone layout (`/m`): Overview, Redemptions, Troves (with the Batch Manager Monitor, as on the desktop page, its share-of-debt bar and each manager's debt chart; it reads `batch_managers.json` for each batch's history), Real rate (as on the desktop page; each trove's panel and each manager's panel show their real rate) and Branches (the Stability Pools section: each pool's size, yield, interest paid, liquidations, collateral received and change in size over 7, 30, 90 or 180 days, what 10K BOLD deposited at the start became (interest in BOLD and liquidations in collateral, kept apart), just-in-time deposits, liquidation scenarios from −5 to −50%, a depositor found by address or amount, saved on the phone and followed on Telegram, the latest liquidations; and "BOLD debt and supply reduction", the debt bridge; both also on the desktop page) tabs with the same data as `index.html`, from `mobile.json` and, when needed, `troves.json`, `troveops.json`, `redemptions.json` (a shared link to an older redemption) and `tx/<hash>.json`. Phones opening `index.html` are sent there (see Pages and links) |
| `public/console.html` | The data console (data.boldbot.io, which redirects to `/console`; see `vercel.json`): the latest release's database opened in the browser with SQLite in WebAssembly (sql.js), the tables and views, the reference queries, SQL with syntax colours, results as CSV. It reads the release's copy on the `dataset` branch from raw GitHub, which the release workflow replaces every Monday |
| `public/incidents.json` | Redemptions of an exploit, by transaction hash: so far the K3 Capital sBOLD exploit of 18 November 2026 (96 redemptions cashing out BOLD taken from the vault in the same transaction). Read by `queries.js`, which leaves them out of `stats.json`, `bots.json` and `batches.json`, and by the page, which lists them in the feed with an "exploit" tag and no profit figures and leaves them out of every chart and card. The Troves tab (the troves' records in `trovehits.json`, and the average and busiest week behind the colour bands) and the Telegram bot keep them, as those troves were redeemed |
| `public/eth_drawdowns.json` | How often ETH fell by 1–95% within 7 or 30 days (Coinbase, May 2025 – October 2026), for the liquidation context; a static table made from Coinbase ETH-USD minute prices by a separate research script, not part of this repo |
| `documentation/` | The documentation, published at docs.boldbot.io (MkDocs with the Material theme): the concepts, the methodology, the research, the data pipeline, every section of the site and the dataset. `.github/workflows/docs.yml` builds and publishes it with GitHub Pages on every push to `main`; the links in each page's "Code references" point at the code of that commit (`documentation/tools/code_links.py`), and a code change that removes a documented function makes the docs build fail visibly (the published docs keep their previous version). See `documentation/README.md` |
| `release/` | The weekly dataset release: `build.py` copies the database, adds the context tables (`meta`, `incidents`) and the curated views (`redemption_shown`, the site's own `SHOWN` query from `queries.js`, stored verbatim; `redemption_results` and `redemption_branches` on top), runs the reference queries (`release/queries/*.sql`), checks their totals against `queries.stats()` on the same data (a mismatch stops the release), and writes the database (gzip), Parquet and CSV (zip), the snapshots, the queries with their results and `MANIFEST.json` (SHA-256 of every file). `.github/workflows/release.yml` publishes it as a GitHub release every Monday (started at 06:00 UTC by the external scheduler, GitHub's schedule at 09:15 UTC as a backup; once per date; on other days a test build kept as an artifact; no release if the data is over 24 hours old; after publishing, it replaces the data console's copy on the `dataset` branch: the database, `MANIFEST.json` and `queries.json`) |

The trove snapshot runs after every sync, separately from it: if it fails, the redemption data is not affected and the
previous snapshot is kept. It is published as `troves.json` (the snapshot) and `trovehits.json` (every redemption hit, for
the troves' and managers' records), served at `/api/troves` and `/api/trovehits` by the local server. The trove operations
follow, also separately (a failure keeps those already stored), and are published as `troveops.json`: for each trove of the
snapshot, BOLD borrowed and repaid and collateral added and withdrawn per week, and the last 30 days, for the borrowing
record, the weekly chart of BOLD redeemed against borrowed and the "refills" tag (served at `/api/troveops`).

## How profit is measured

Each redemption carries two results:

- **Measured** (`actual_net_usd`, `actual_status = 'measured'`): what the redeemer kept. `actualResult()` in `worker.js` adds up the
  redeemer's own flows in the transaction (the sending account, plus the contract it calls when that is not Liquity itself: `via_contract`): ERC-20 transfers, WETH wraps and
  unwraps, internal ETH transfers, the top-level ETH value and gas. A payout counts as kept when its recipient sent nothing to the
  redeemer in the transaction and is a plain wallet (EIP-7702 accounts included) or a Safe that received ETH there (`SafeReceived`);
  any other payout counts as a cost, so a result can only err low. Gross profit (`actual_gross_usd`) adds
  back the gas and every payment to the builder in the transaction, as the tip columns do. Internal ETH transfers come from
  Alchemy, with its duplicate entries (same `uniqueId`) dropped; where its index misses them (no internal transfer in the block,
  or WETH unwrapped without the ETH leaving the WETH contract) that transaction's trace is read from Etherscan. The builder tip of
  the estimate comes from the same transfers. Amounts are valued at Liquity's oracle ETH price (`oracle_eth_usd`:
  the WETH branch's redemption price, or Chainlink ETH/USD at the previous block), wstETH and rETH at their exchange rates, BOLD at
  the Curve BOLD/USDC price of the block before, stablecoins at $1. At redemptions the oracle lags Uniswap ETH/USDC by a median
  0.44%; since it only values the profit left over, that moves total profit by about 0.5%. Tokens without a price are ignored below 0.000001 units; above it the redemption is `unpriced`.
- **Modelled** (`net_profit_usd`, `gross_profit_usd`): collateral at the Uniswap ETH/USDC price minus BOLD at the Curve BOLD/USDC
  price (Uniswap v3, then v4, as fallbacks), minus gas and builder payments. It leaves out pool fees and price impact, so it runs about
  0.1% of the BOLD redeemed high, and it fails when on-chain ETH prices move away from the wider market (29 October 2026, during heavy USDT selling).

`queries.js` publishes the measured result as net and gross profit where it exists, the modelled one otherwise (marked ~ on the page,
also kept as `*_model_usd`), and values gas and builder payments at the oracle price. A redemption keeps the modelled result when it
leaves a token without a price (`unpriced`) or differs from it by more than 2% of the BOLD redeemed (and $100) while Uniswap ETH/USDC is
within 3% of the oracle price (`review`).

The market reference for the estimated parts is ETH's exchange price (`cex_eth_usd`, from `exchange.js`) times each LST's rate:
`queries.js` scales the collateral's Uniswap value (`coll_market_price`) by exchange / Uniswap ETH price. That gives each redemption's
oracle gap in % and in USD (`gap_x_usd`: collateral at the exchange price minus at Liquity's redemption price) and its edge. The Weekly
breakdown and the transaction detail split gross profit into the BOLD discount, that oracle gap, and **on-chain vs exchange price**, the
rest of the measured gross profit: normally the redeemers' trading costs (about 0.08% of the BOLD redeemed in the median), and a gain when
on-chain prices run far above the exchanges (+$725k in the week of 26 October 2026). The Weekly breakdown shows each component's
gains above zero and its costs below, split by redemption (Split, the default; Netted sums the two per week), and the Edge and cost card
next to it sums them over the chart range. A redemption is tagged distorted when Uniswap ETH/USDC differs from the exchange price by more
than 3% (only 29 October 2026 so far); tagged redemptions are left out of the averages
and of the methodology's decomposition, which sums the estimate's parts (`ref_discount_usd`, `ref_fee_usd`, `ref_gross_model_usd`) and
the measured figures (`ref_gross_usd`, `ref_net_usd`, ...) over the same redemptions so that its steps reconcile exactly. Without an
exchange price the Uniswap-based estimates stand, and the tag compares Uniswap with the oracle price.

Redemptions synced before this existed are measured by `backfillActual()` at the next sync (about 15 minutes for the whole history,
one-off); the modelled columns are left as they are, except a builder tip that was
stored wrong (0 in Alchemy's gaps, doubled by its duplicates) and the net profit computed from it.

`DB_PATH` points `db.js` at another copy of the database, for testing changes without touching `database.sqlite`.

## Pages and links

The site is one page (`public/index.html`) with six views, each at its own address: `/` (home), `/redemptions`, `/troves`,
`/branches`, `/real-rate` and `/methodology`. Choosing a tab changes the view and the address without reloading. Shared links are
`/troves?trove=<branch>:<trove id>`, `/redemptions?tx=<hash>` and `/branches?deposit=<address>`; the bot's alerts link to `/troves?trove=…`. Older
links keep working: `/?trove=…`, `/?tx=…`, `#troves`, `#troves/<search>` and `#how` open the right view and are rewritten
to the new form.

Phones get their own layout, `public/m.html` at `/m`. A short script at the top of `index.html` sends phones there (a browser that
reports an iPhone, an iPod or an Android phone, i.e. Android with "Mobile"), keeping the tab and the trove, redemption or search the
address names: `/troves?trove=…` opens that trove on the phone, `/redemptions` and `/branches` their tabs, `?tx=…` that redemption. iPads (Safari reports
a desktop browser) and Android tablets keep the desktop page, and so does `/methodology`, which the phone layout does not have.
`?desktop` keeps the desktop page for the rest of the visit (session storage). The phone page reads the local API when it finds one
and the published files otherwise, as `index.html` does.

The home page uses no data of its own: the 24-hour activity, the 7-day figures, the latest redemptions and the weekly volume
come from the redemption data, and the BOLD price, the fee now, the active troves, the trove search and the examples from
the trove snapshot (`troves.json`). The bands of its BOLD-discount record come from a study of the redemption history and
are explained under Methodology.

## Telegram alerts

[@BoldbotAlertsBot](https://t.me/BoldbotAlertsBot) sends alerts about any trove someone follows: a self-managed trove being redeemed
against, a batch in front of a self-managed trove moving its rate above it, redemptions hitting the batch of a trove, the batch manager changing the rate,
and a trove joining or leaving a batch, becoming a zombie or closing. People follow a trove with the **Alerts on Telegram**
button in its detail on the Troves tab or on the home page. It also follows Stability Pool depositors (an address, its deposits in
every pool; the **Get liquidation alerts on Telegram** button of a depositor on the Branches tab, start code `d` + the
address): after each liquidation that used the deposit, the liquidations, the BOLD used, the collateral received and its value at
the time; a warning once liquidations have used 80% of it; a note when it is withdrawn, topped up or closed (`runDepositAlerts`).

- **Following**: the button opens the bot with a start code for the trove. Telegram sends the message to the Vercel
  function `api/telegram.js` (webhook protected by a secret), which stores the subscription in Upstash Redis and answers.
- **Alerts**: after each trove snapshot, `alerts.js` compares every followed trove with the state last reported for it
  (also in Upstash) and sends what changed, so each change is reported once even if a run is repeated. Alerts therefore
  arrive up to about 15 minutes after a change (a run every 10 minutes, plus the time GitHub takes to start it). The queue figures follow the page's rules, with the system-wide distance in two steps as Liquity splits redemptions:
  by debt the Stability Pools do not cover (branches below their shutdown ratio left out) until none is left, then by debt
  (`dist` and `reach` on each branch, the same in `alerts.js`, `api/_view.js` and both pages).
- **Commands**: `/status` (the state of the followed troves: a button per trove, or all), `/safe` (the lowest rate to stay
  in the green on each branch and for each followed trove, with how concentrated that protection is), `/digest` (a daily,
  weekly or monthly summary, sent by `alerts.js` at 08:00 UTC), `/list`, `/stop`, `/help`. `/status` and `/safe` read the
  published `troves.json`, which carries the average and busiest week of redemptions (`weeks`) so their colour bands match
  the alerts.
- **Storage** (Upstash Redis, free tier): `watched` (followed troves), `spwatched` (followed depositors, `d:<address>`),
  `watchers:<key>` and `subs:<chat>` (who follows what; 20 troves and depositors per chat), `state:<key>` (last reported state), `digests`, `digest:<chat>` and `dstate:<chat>` (summary choice and the state
  at the last summary). Nothing about subscribers is published in this repo.
- **Settings**: GitHub secrets `TELEGRAM_BOT_TOKEN`, `KV_REST_API_URL`, `KV_REST_API_TOKEN` (for the job); Vercel
  environment variables `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` and the `KV_…` variables added by the Upstash
  integration (for the function). Without them the job runs as before and sends nothing.
- **Setup**, once after the function is deployed, and again when the command menu changes: `node telegram-setup.js`
  (needs `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET` in `.env`).

Redemptions are found through BOLD burns: every redemption burns the redeemed BOLD, and Alchemy's
transfers API lists those burns over any block range (its free tier limits `eth_getLogs` to 10
blocks). Each burn's receipt is then checked for `Redemption` events. Completeness can be checked
against the CollateralRegistry's `lastFeeOperationTime`, which only redemptions update.
