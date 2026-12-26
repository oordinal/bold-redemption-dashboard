# Operators

The redeemers grouped into likely operators (senders together with the contracts they call, and contracts with a common deployer),
ranked by net profit over the chart range. Each row opens the operator's addresses.

## What it shows

| Column | Definition |
|---|---|
| **Operator** | its ENS name where one exists, and its main address (its most used contract, else sender) |
| **Contracts, Senders** | how many of each the operator used in the range |
| **Txs, BOLD** | redemptions and BOLD redeemed |
| **Net profit** | sum of net profit |
| **Share** | its share of the net profit of all profitable operators |
| **Net / tx** | net profit per redemption |
| **Builders** | priority fees and direct builder payments as a share of gross profit, on its profitable redemptions |
| **Financing** | its most used financing method, with its share (all of them on hover) |
| **BOLD source** | its largest BOLD source, with its share (all on hover) |
| **Active** | the months between its first and last redemption in the range |

The corner gives the number of operators and of **effective operators**.

An opened row lists every address: role (contract, sender, or sender with its own code), deployer, first and last activity, the
senders that called each contract, transactions, BOLD and net profit. Contracts are listed in order of first use, so an upgrade reads
top to bottom.

## Data sources

- Table `redemptions`: sender, contract called, amounts, profit, builder payments, financing and sources.
- Table `addresses`: each contract's deployer (Etherscan) and each address's ENS name.

## Update frequency

Every data update. New contracts are looked up once; ENS names are checked again every 30 days.

## Transformations

**Grouping** (over every redemption except the exploit's, whatever the range):

1. A sender and the contract it calls are joined.
2. Contracts with the same deployer are joined, and joined to that deployer when it is itself one of the senders.
3. Well-known public deployment factories (the deterministic deployment proxy, CreateX, ImmutableCreate2Factory, Safe factories)
   are ignored as deployers.

Every address linked in this way belongs to one operator.

**Figures** (over the chart range):

```
share(o)            = max(net(o), 0) / Σ max(net, 0)
effective operators = 1 / Σ share(o)²                 over profitable operators
builders(o)         = Σ builder payments / Σ gross profit      over its redemptions with gross profit > 0
```

## How it is drawn

A table with a toggle per row; the top three ranks are highlighted. Hovering a contract's sender count highlights those senders.

## Caveats

- **An attribution, not a certainty.** Operators are inferred from on-chain links between addresses; who controls an address is not
  known. An operator that uses unrelated addresses, without calls or deployers in common, appears as several operators; a contract used
  by unrelated senders would merge them into one. The table is best read as an estimate of how many independent parties redeem, and of
  how concentrated their profit is.
- Each transaction counts under both its contract and its sender in the opened row, so those rows do not add up to the operator's
  total.

## Code references

- `worker.js`: deployer and ENS lookups.
- `public/index.html`: `operatorGroups()`, `renderOperators()`, `PUBLIC_FACTORIES`, `OPERATOR_NOTE`, `BUILDER_NOTE`.
- Reference query 9 (planned).
