# Troves

The Troves tab (`/troves`) shows every open trove of Liquity V2 and where it stands: its health, its place in the redemption queue,
what a safer rate would cost, its redemption and borrowing record, its batch manager and who may act on it. It also compares the
batch managers.

## Sections, in the order of the page

| Section | Question it answers | Page |
|---|---|---|
| Headline figures | What is the market doing, and how many troves are there? | [Headline figures](headline-figures.md) |
| Batch Manager monitor | What did each batch's troves really pay, how often were they redeemed, where does the batch stand now? | [Batch Manager monitor](batch-manager-monitor.md) |
| Trove overview | Where does each trove stand in the queue? | [Trove overview](trove-overview.md) |
| A trove's detail | Everything about one trove | [A trove's detail](trove-detail.md) |

## The snapshot

The tab is built on the **trove snapshot**: after every data update, every open and zombie trove, the branches and the batch
managers are read from Liquity's contracts at a single block (about eight bundled read-only calls). Every figure on the tab is as of
that block, named in the corner ("snapshot … ago · block …"). The redemption and borrowing records come from the dataset's history
tables.

## The queue

Each branch is redeemed in a fixed order, read from Liquity's `MultiTroveGetter`: the branch's most recent zombie trove first (if
any), then troves from the lowest interest rate up. Two distances follow from it:

- **Debt in front**: the debt of every trove ahead in the branch's order.
- **System-wide distance**: the BOLD that would have to be redeemed across all branches before the trove is reached, with the queue
  and the pools as they are now. It is computed in two steps, as Liquity splits redemptions:

```
U = Σ unbacked debt of the redeemable branches        (debt − pool deposits, branches at or above their SCR)
P = Σ the rest of their debt
for a trove on branch b with debt in front F:
    if F ≤ unbacked(b):  distance = F × U / unbacked(b)
    else:                distance = U + (F − unbacked(b)) × P / rest(b)
```

While unbacked debt remains, each redemption takes from branch *b* its share `unbacked(b) / U`. Once none is left, it takes
`rest(b) / P`. Each share is constant while its step lasts, so the distance is exact for the queue as it stands. A branch below its
shutdown ratio is not redeemed: its troves' distance is infinite ("not reachable now").

The same two steps give how far a given amount of redemptions **reaches** into a branch:

```
reach(X) = X × unbacked(b) / U                                   if X ≤ U
         = min(unbacked(b) + (X − U) × rest(b) / P, debt(b))     otherwise
```

## The colours

| Colour | Meaning |
|---|---|
| **Red** | an average week of redemptions would reach the trove (system-wide distance ≤ average week) |
| **Amber** | only a week as busy as the busiest of the last 180 days would |
| **Green** | neither would, or the trove is not reachable now |

The **average week** is the mean of the 174 overlapping 7-day redemption volumes of the last 180 days (daily totals counted back from
the snapshot); the **busiest week** is the largest of them. Exploit redemptions are included: those troves were redeemed.

!!! warning "A picture of today, not a forecast"
    The queue moves, above all when batch managers reprice. Troves that borrow again after every redemption can absorb redemptions
    at the front of the queue for long periods. A backtest of how often each colour was redeemed within a week is planned.

## On the phone

The phone page's Troves tab shows the same troves, queue figures and colours (from `troves.json`), the Batch Manager monitor with
each manager's debt chart, and a trove's detail as a panel.
