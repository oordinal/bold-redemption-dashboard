# Completeness and verification

The site's aim is that every figure can be traced to the chain and checked. This page lists the checks already made, the checks
of every release, and the ones planned.

## Checks made

### Every redemption is recorded

`CollateralRegistry.lastFeeOperationTime` records the time of the latest redemption, and no other operation changes it. For every
block with a recorded redemption, its value at the block before was compared with the time of the previous recorded redemption: no
difference was found. Because that value moves only in whole minutes, the five blocks after each recorded redemption were also
checked for the registry's `BaseRateUpdated` event, which every redemption emits: every such event belongs to a recorded
transaction.

*Last run on 15 October 2026, across 1,858 redemption blocks.*

### Measured profit against the estimate

Each redemption's measured profit is compared with an independent estimate. Where they differ by more than 2% of the BOLD redeemed
(and $100) while on-chain prices were normal, the redemption is marked `review` and the site shows the estimate instead. About 3% of
redemptions are in that state; their list is in the dataset (`actual_status = 'review'`).

### Batch membership at each redemption

For each trove redeemed, the redemption's own logs show whether it was in a batch and which. This was checked against the troves'
on-chain state just before redemption for 960 trove redemptions, with no mismatch.

### Trove debt replay

The real rate replays every trove's debt from its opening. The replay matches the debt recorded at every redemption, and today's
debt, within 0.03%.

### Cost of redemptions

The cost of redemptions to borrowers (at market prices) was compared with the redeemers' gross profit measured from their own
transfers: 0.30% against 0.26% of each BOLD redeemed.

## Checks of every release

From the first release (Monday 28 December 2026), every release is checked before it is published:

- **Against the site.** The reference queries for net and gross profit, gas, builder payments, the average discount, oracle gap and
  fee, and the profit breakdown must equal the figures the site's code computes on the same data. A mismatch stops the release. The
  checks and their results are listed in `MANIFEST.json`.
- **Freshness.** A release is not published if its data is more than 24 hours old.
- **Integrity.** Every file is listed with its size and SHA-256 in `MANIFEST.json`.
- **Expected results.** Every reference query ships with its result on that release, so anyone can check that they obtain the same
  figures (see [Reference queries](../queries/index.md)).

## Planned

!!! info "Planned"
    A **verification script** that takes a release and re-reads a sample of its rows from Ethereum, with the user's own node key:
    redemption amounts and fees, trove operations, branch debt and pool deposits at sampled blocks.
