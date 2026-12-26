# Completeness and verification

The site's aim is that every figure can be traced to the chain and checked. This page lists the checks already made and the ones
planned for the published dataset.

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

## Planned with the dataset

!!! info "Planned"
    These are part of the first public release and do not exist yet.

- **Verification script.** A script that takes a release and re-reads a sample of its rows from Ethereum (with the user's own node
  key): redemption amounts and fees, trove operations, branch debt and pool deposits at sampled blocks.
- **Reference queries with expected results.** Every reference query ships with the result it gives on that release, so anyone can
  check that they get the same figures (see [Reference queries](../queries/index.md)).
- **Checksums.** Every file of a release is listed with its SHA-256 in the release's manifest.
