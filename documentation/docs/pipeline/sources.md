# Data sources

Every figure on boldbot.io comes from public data. Most of it is read directly from Ethereum; the rest comes from two exchanges'
public price feeds and two public naming sources. No figure comes from another analytics provider.

## Overview

| Source | What is read | Access | Used for |
|---|---|---|---|
| **Liquity V2 contracts** | events, receipts and contract state | Ethereum node (Alchemy) | redemptions, troves, branches, batches, Stability Pools, liquidations |
| **Liquity V2 event logs** | `TroveOperation`, `BatchUpdated`, `Liquidation`, `DepositUpdated`, BOLD mints | Etherscan log API | trove records, batch history, Stability Pools, pool yield |
| **BOLD/USDC pools** | prices and swap events | Ethereum node, Etherscan | BOLD price, BOLD sourcing, pool volume |
| **Uniswap ETH/USDC** | the trades earlier in the same block | Ethereum node | on-chain ETH price at each redemption |
| **Chainlink ETH/USD** | the price at the previous block | Ethereum node | valuing the measured profit when no WETH redemption price is available |
| **Coinbase and Bitstamp** | ETH-USD 1-minute candles | public REST APIs, no key | exchange price of ETH (oracle gap, costs of redemptions) |
| **ENS** | primary names, checked forward and back | Ethereum node | names of redeemers and managers |
| **Etherscan contract data** | contract creator and creation transaction | Etherscan API | grouping redeemers into operators |
| **Liquity's list of known delegates** | batch manager names | `api.liquity.org` | naming batch managers |

## Ethereum

The site reads Ethereum mainnet through an **Alchemy** node (free tier). Three kinds of reads are made:

- **Transfers.** Every redemption burns the redeemed BOLD, so redemptions are found through BOLD burns, listed by Alchemy's
  asset-transfers API from the V2 launch block (22,516,069) onwards. Each burn's receipt is then checked for `Redemption` events from
  the three TroveManagers.
- **Receipts and blocks.** For each redemption: the receipt (sender, gas, token transfers, every event), the block (time, base fee,
  builder) and the internal ETH transfers (builder payments, the redeemer's ETH flows).
- **Contract state.** Bundled read-only calls through Multicall3 (`0xcA11bde05977b3631167028862bE2a173976CA11`): pool prices in
  the block before each redemption; every trove, branch and batch manager at the snapshot block; each branch's debt, pool deposits and
  interest; each Stability Pool depositor.

Historical reads (state at a past block) use the node's archive access.

### Contracts read

| Contract | Address |
|---|---|
| BOLD token | `0x6440f144b7e50D6a8439336510312d2F54beB01D` |
| CollateralRegistry | `0xf949982B91C8c61e952B3bA942cbbfaef5386684` |
| WETH TroveManager | `0x7bcb64b2c9206a5b699ed43363f6f98d4776cf5a` |
| wstETH TroveManager | `0xa2895d6a3bf110561dfe4b71ca539d84e1928b22` |
| rETH TroveManager | `0xb2b2abeb5c357a234363ff5d180912d319e3e19e` |
| Curve BOLD/USDC | `0xEFc6516323FbD28e80B85A497B65A86243a54B3E` |
| Uniswap v3 BOLD/USDC | `0x1E4DBb639eBBF725fd243A6190dF5440eE38740E` |
| Uniswap v4 BOLD/USDC | PoolManager `0x000000000004444c5dc75cB358380D2e3dE08A90`, pool ID `0x5d0ed526…eaff893` |
| Aero BOLD/USDC (since 21 October 2026) | `0x82ccbb91c69e75037bb972f28cc01e704e325362` |
| Uniswap v3 USDC/WETH 0.05% | `0x88e6A0c2dDD26FEEb64F039a2c41296FcB3f5640` |
| Chainlink ETH/USD | `0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419` |

The other branch contracts (ActivePools, StabilityPools, sorted troves, price feeds) are resolved from the CollateralRegistry and
the TroveManagers at run time, so they are always the ones Liquity points to.

## Etherscan

Etherscan's API (free tier) supplies the event logs that are read in bulk rather than per redemption:

- each TroveManager's `TroveOperation` events: every trove operation other than redemptions;
- each TroveManager's `BatchUpdated` and `Liquidation` events;
- each Stability Pool's `DepositUpdated` events;
- BOLD `Transfer` events from the zero address to each Stability Pool (the pool's yield);
- the swap events of the four BOLD/USDC pools, and Curve's liquidity events.

It also supplies who created each redeemer contract and, for the rare transaction Alchemy's index misses,
the internal ETH transfers.

## Exchanges

ETH's **exchange price** is the average of Coinbase's and Bitstamp's public ETH-USD 1-minute candles, interpolated within the
minute at the block's time. No API key is needed. It is the market reference for the oracle gap, for the cost of redemptions to
borrowers and for liquidations. If one exchange has no candle for that minute, the other is used alone. If neither has one, the
price is left empty and requested again at the next update; until then the figures that need it use the Uniswap ETH/USDC price.

## Names

- **ENS:** a redeemer's or manager's primary name, kept only if it resolves back to the same address.
- **Liquity's list of known delegates** (`https://api.liquity.org/v2/known-delegates/ethereum.json`): batch manager names. Re-read
  daily; the last good copy is kept if it is unavailable.
- **A short table kept in the site's code** names the few batch managers the list does not cover; those names were looked up by hand
  (their contract names on Etherscan, or the ENS name of the account).

## What is not a source

- No figure is taken from another dashboard or analytics service.
- Upstash (a Redis database) stores the Telegram bot's subscriptions. It holds no data the site shows.
- `eth_drawdowns.json` (how often ETH fell by a given amount within 7 or 30 days, used for a trove's historical liquidation chance)
  is a static table computed once from Coinbase minute prices, May 2025 to October 2026.
