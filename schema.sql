-- One row per redemption transaction (all collateral branches aggregated)
CREATE TABLE IF NOT EXISTS redemptions (
    tx_hash TEXT PRIMARY KEY,
    block INTEGER NOT NULL,
    timestamp INTEGER NOT NULL,      -- ms since epoch
    sender TEXT NOT NULL,            -- tx.from, the EOA that sent the transaction
    to_address TEXT,                 -- tx.to: the CollateralRegistry, or the contract that called it
    via_contract BOOLEAN NOT NULL,   -- redeemed through an intermediary contract (typical of arb bots)
    branches TEXT NOT NULL,          -- collateral branches hit, e.g. "WETH,wstETH"
    amount REAL NOT NULL,            -- BOLD redeemed
    coll_value_usd REAL NOT NULL,    -- collateral received, valued at the market price (oracle price if unavailable)
    fee_usd REAL NOT NULL,           -- redemption fee left in troves, valued at the redemption price
    price_curve REAL,                -- BOLD/USDC mid prices in the block before the redemption
    price_uni_v3 REAL,
    price_uni_v4 REAL,
    price_aero REAL,                 -- ... on the Aero BOLD/USDC pool (Slipstream), since 21 Oct 2026
    market_price REAL,               -- reference price: Curve, falling back to Uniswap v3, then v4
    spread REAL,                     -- BOLD discount to $1 at market_price, in %
    oracle_gap REAL,                 -- % the collateral's market price sits above Liquity's redemption price
    fee_pct REAL,                    -- redemption fee, in % of BOLD redeemed
    net_edge REAL,                   -- % gained buying BOLD at market_price and redeeming it (before gas)
    gas_used INTEGER,
    base_fee_eth REAL,               -- gas_used x block base fee (burned)
    priority_fee_eth REAL,           -- gas_used x priority fee, paid to the block builder
    coinbase_tip_eth REAL,           -- ETH sent straight to the block builder from inside the tx
    eth_usd REAL,                    -- ETH/USDC on Uniswap v3 at the moment of the redemption (last swap earlier in the block)
    gross_profit_usd REAL,           -- collateral at market price - BOLD bought at market_price
    gas_fee_usd REAL,                -- base fee in USD
    builder_tip_usd REAL,            -- priority fee + coinbase tip in USD
    net_profit_usd REAL,             -- gross profit - gas fee - builder tip
    net_margin REAL,                 -- net profit, in % of the BOLD purchase cost
    flash_venue TEXT,                -- flash-loan lenders detected in the tx, e.g. "Morpho" or "Morpho,Balancer"; NULL if none
    bold_src_curve REAL,             -- BOLD redeemed sourced in the tx from the Curve BOLD/USDC pool (net outflow)
    bold_src_uni_v3 REAL,            -- ... from the Uniswap v3 BOLD/USDC pool
    bold_src_uni_v4 REAL,            -- ... from Uniswap v4 (PoolManager, any BOLD pool)
    bold_src_aero REAL,              -- ... from the Aero (Slipstream) BOLD/USDC pool, since 21 Oct 2026
    bold_src_other REAL,             -- ... from any other address: other pools and DEXs, lending markets
    bold_src_held REAL,              -- BOLD not sourced in the tx: already held by the redeemer
    -- Measured result (actualResult in worker.js): the redeemer's own token and ETH flows in the tx, valued at Liquity's oracle price
    oracle_eth_usd REAL,             -- ETH/USD used to value them: Liquity's WETH oracle price at the redemption (Chainlink ETH/USD)
    actual_net_usd REAL,             -- what the redeemer kept: flows in - flows out (builder payments included) - gas; payouts to its own wallets count as kept
    actual_gross_usd REAL,           -- actual_net_usd + gas + every builder payment in the tx
    actual_status TEXT,              -- measured | review (far from the modelled result without a price distortion) | unpriced (a token without a price) | NULL (not yet computed)
    cex_eth_usd REAL                 -- ETH/USD on the exchanges at the redemption (exchange.js: Coinbase and Bitstamp, 1-minute candles); NULL until filled
);
CREATE INDEX IF NOT EXISTS idx_redemptions_block ON redemptions(block);
CREATE INDEX IF NOT EXISTS idx_redemptions_sender ON redemptions(sender);

-- Raw TroveManager Redemption events, one per branch hit
CREATE TABLE IF NOT EXISTS redemption_events (
    tx_hash TEXT NOT NULL,
    log_index INTEGER NOT NULL,
    branch TEXT NOT NULL,
    bold_attempted REAL NOT NULL,
    bold_redeemed REAL NOT NULL,
    coll_sent REAL NOT NULL,
    coll_fee REAL NOT NULL,
    coll_price REAL NOT NULL,        -- Liquity oracle price
    redemption_price REAL NOT NULL,  -- price used to size the collateral lot
    coll_market_price REAL,          -- ETH/USDC on Uniswap v3 at the moment of the redemption x the LST's exchange rate
    PRIMARY KEY (tx_hash, log_index)
);

CREATE TABLE IF NOT EXISTS sync_state (
    key TEXT PRIMARY KEY,
    value TEXT
);

-- Troves touched by each redemption, in processing order (decoded from the TroveManager logs)
CREATE TABLE IF NOT EXISTS redemption_troves (
    tx_hash TEXT NOT NULL,
    log_index INTEGER NOT NULL,      -- index of the TroveOperation log, i.e. processing order
    branch TEXT NOT NULL,
    trove_id TEXT NOT NULL,          -- uint256 trove ID as 0x-prefixed hex
    interest_rate REAL,              -- annual interest rate, in %
    debt_redeemed REAL NOT NULL,     -- BOLD debt cancelled
    coll_redeemed REAL NOT NULL,     -- collateral sent to the redeemer
    fee_coll REAL,                   -- redemption fee left in the trove, in collateral
    debt_after REAL,                 -- remaining debt (derived from batch shares for batched troves)
    coll_after REAL,
    batch_manager TEXT,              -- interest batch manager, if the trove is in a batch
    PRIMARY KEY (tx_hash, log_index)
);
CREATE INDEX IF NOT EXISTS idx_redemption_troves_tx ON redemption_troves(tx_hash);

-- Redeemer addresses (senders and the contracts they call): who deployed each contract and any ENS name.
-- Filled once per address after a sync; used to group senders and contracts into operators.
CREATE TABLE IF NOT EXISTS addresses (
    address TEXT PRIMARY KEY,
    is_contract BOOLEAN NOT NULL,    -- 1 for a contract redeemers call, 0 for a sender
    deployer TEXT,                   -- account that created the contract (Etherscan), NULL if unknown or a sender
    created_tx TEXT,                 -- creation transaction
    ens TEXT,                        -- primary ENS name, verified forward and back; NULL if none
    deployer_checked_at INTEGER,     -- ms since epoch of the last deployer lookup (NULL: not yet)
    ens_checked_at INTEGER           -- ms since epoch of the last ENS lookup
);

-- Latest snapshot of every open trove (troves.js), for the Troves tab: one JSON document, replaced after each sync
CREATE TABLE IF NOT EXISTS trove_snapshot (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    taken_at INTEGER NOT NULL,       -- ms since epoch
    block INTEGER NOT NULL,          -- block the snapshot was read at
    data TEXT NOT NULL               -- JSON: branches, batch managers, troves (see troves.js)
);

-- Trove operations other than redemptions (troveops.js), from each TroveManager's TroveOperation events: opening, borrowing
-- and repaying, collateral changes, closing, rate and batch changes, liquidations. Redemptions are in redemption_troves.
CREATE TABLE IF NOT EXISTS trove_ops (
    tx_hash TEXT NOT NULL,
    log_index INTEGER NOT NULL,
    block INTEGER NOT NULL,
    timestamp INTEGER NOT NULL,      -- ms since epoch
    branch TEXT NOT NULL,            -- collateral symbol, as in redemption_troves
    trove_id TEXT NOT NULL,          -- uint256 trove ID as 0x-prefixed 32-byte hex
    operation TEXT NOT NULL,         -- openTrove, adjustTrove, closeTrove, adjustTroveInterestRate, liquidate, …
    interest_rate REAL,              -- annual interest rate after the operation, in %
    debt_change REAL NOT NULL,       -- BOLD borrowed (+) or repaid (−) by the operation, upfront fee not included
    upfront_fee REAL NOT NULL,       -- BOLD added to the debt as upfront fee
    coll_change REAL NOT NULL,       -- collateral added (+) or withdrawn (−)
    PRIMARY KEY (tx_hash, log_index)
);
CREATE INDEX IF NOT EXISTS idx_trove_ops_trove ON trove_ops(branch, trove_id);

-- Liquidations (troveops.js), from each TroveManager's Liquidation events: how much of the liquidated debt the Stability Pool absorbed
-- (that BOLD is burned) and how much was redistributed to the branch's other troves (debt moved, not removed). One row per event; a
-- liquidation transaction may liquidate several troves under one event.
CREATE TABLE IF NOT EXISTS liquidations (
    tx_hash TEXT NOT NULL,
    log_index INTEGER NOT NULL,
    block INTEGER NOT NULL,
    timestamp INTEGER NOT NULL,      -- ms since epoch
    branch TEXT NOT NULL,            -- collateral symbol, as in trove_ops
    debt_offset_sp REAL NOT NULL,    -- BOLD debt cancelled against the Stability Pool
    debt_redistributed REAL NOT NULL,-- BOLD debt moved to the branch's other troves
    coll_sent_sp REAL NOT NULL,      -- collateral sent to the Stability Pool
    coll_redistributed REAL NOT NULL,
    -- read from the transaction afterwards (stabilitypool.js; NULL until then): Liquity's price in the event, the pool's BOLD at the
    -- moment of the liquidation (deposits made earlier in the same transaction included), deposits made just before the liquidation
    -- and withdrawn right after in the same transaction ("just-in-time": how many, the BOLD of theirs it used, the collateral they
    -- received), and ETH's exchange price at that minute (Coinbase and Bitstamp, as for the redemptions)
    price REAL,
    pool_at REAL,
    jit_count INTEGER,
    jit_bold REAL,
    jit_coll REAL,
    jit_detail TEXT,                 -- JSON: [[depositor, BOLD in, BOLD out, BOLD used, collateral received], ...]
    cex_eth_usd REAL,
    PRIMARY KEY (tx_hash, log_index)
);

-- Stability Pool deposits (stabilitypool.js): every DepositUpdated event of the three pools, the deposit after each operation
-- (deposit, top-up, withdrawal, claim) and the collateral left in the pool for the depositor (stashed)
CREATE TABLE IF NOT EXISTS sp_deposit_updates (
    tx_hash TEXT NOT NULL,
    log_index INTEGER NOT NULL,
    block INTEGER NOT NULL,
    timestamp INTEGER NOT NULL,      -- ms since epoch
    branch TEXT NOT NULL,
    depositor TEXT NOT NULL,
    new_deposit REAL NOT NULL,       -- BOLD
    stashed_coll REAL NOT NULL,
    PRIMARY KEY (tx_hash, log_index)
);
CREATE INDEX IF NOT EXISTS idx_sp_updates_depositor ON sp_deposit_updates(branch, depositor);

-- The latest state of every Stability Pool depositor, read from the pools at the trove snapshot's block (one JSON document)
CREATE TABLE IF NOT EXISTS sp_snapshot (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    block INTEGER NOT NULL,
    data TEXT NOT NULL
);

-- BOLD bought from the four BOLD/USDC pools (poolvolume.js), from their events: every swap that bought BOLD (kind 'swap'; swaps
-- selling BOLD into a pool are not stored), and Curve's liquidity events ('add', 'remove': RemoveLiquidityOne) for purchases made by
-- adding USDC and taking out BOLD in one transaction. BOLD is token 0 in all four pools. The export sums them per pool and UTC day.
CREATE TABLE IF NOT EXISTS pool_events (
    pool TEXT NOT NULL,              -- curve, uni_v3, uni_v4, aero
    tx_hash TEXT NOT NULL,
    log_index INTEGER NOT NULL,
    block INTEGER NOT NULL,
    timestamp INTEGER NOT NULL,      -- ms since epoch
    kind TEXT NOT NULL,              -- swap, add, remove
    bold_out REAL NOT NULL,          -- BOLD out of the pool (bought, or withdrawn alone for 'remove')
    bold_in REAL NOT NULL,           -- BOLD added as liquidity ('add'; 0 otherwise)
    PRIMARY KEY (pool, tx_hash, log_index)
) WITHOUT ROWID;

-- Every BatchUpdated event of the three TroveManagers (batchmanagers.js), for the Batch Manager monitor: the batch's state after the
-- operation and the upfront fee it added to the batch's debt (charged when the rate changes less than 7 days after the last change)
CREATE TABLE IF NOT EXISTS batch_events (
    tx_hash TEXT NOT NULL,
    log_index INTEGER NOT NULL,
    block INTEGER NOT NULL,
    timestamp INTEGER NOT NULL,      -- ms since epoch
    branch TEXT NOT NULL,            -- collateral symbol, as in redemption_troves
    manager TEXT NOT NULL,           -- batch manager address, lowercase
    operation TEXT NOT NULL,         -- registerBatchManager, lowerBatchManagerFee, setBatchManagerAnnualInterestRate,
                                     -- applyBatchInterestAndFeePermissionless, joinBatch, exitBatch, troveChange
    debt REAL NOT NULL,              -- BOLD debt of the batch after the operation
    interest_rate REAL NOT NULL,     -- annual interest rate, in %
    interest_rate_raw TEXT NOT NULL, -- the same at full precision (1e18 = 100%), to tell a real change from an update to the same rate
    management_fee REAL NOT NULL,    -- annual management fee, in %
    upfront_fee REAL NOT NULL,       -- BOLD added to the batch's debt as upfront fee
    PRIMARY KEY (tx_hash, log_index)
) WITHOUT ROWID;

-- Each branch's debt, Stability Pool deposits and average interest rate (batchmanagers.js), for the Branch trends card: one sample at
-- the trove snapshot's block after every sync (older than 7 days, only the latest of each 2-hour step is kept), and the history from
-- 20 August 2026 every 2 hours
CREATE TABLE IF NOT EXISTS branch_samples (
    branch TEXT NOT NULL,
    block INTEGER NOT NULL,
    timestamp INTEGER NOT NULL,      -- ms since epoch, the block's time
    debt REAL NOT NULL,              -- getEntireBranchDebt
    sp_deposits REAL NOT NULL,       -- the Stability Pool's getTotalBoldDeposits
    avg_rate REAL,                   -- ActivePool aggWeightedDebtSum / aggRecordedDebt, in %
    interest REAL,                   -- BOLD a year the branch's troves pay at their current rates: aggWeightedDebtSum / 1e36
    pending_sp_yield REAL,           -- BOLD accrued to the Stability Pool and not yet minted (ActivePool calcPendingSPYield)
    sp_minted REAL NOT NULL DEFAULT 0, -- BOLD minted to the Stability Pool after the previous sample's block, up to this sample's block
                                     -- (75% of the interest and upfront fees: BOLD Transfer events from the zero address to the pool)
    sp_minted_incident REAL NOT NULL DEFAULT 0, -- the part of sp_minted from upfront fees paid in an exploit's transactions (public/incidents.json):
                                     -- 75% of those fees. Included in the yield; the page names it on hover
    PRIMARY KEY (branch, block)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_branch_samples_time ON branch_samples(timestamp);
