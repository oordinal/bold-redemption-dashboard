-- Figure:   Batch-managed troves: share of the redeemed BOLD and of the troves hit, all time (Redemptions tab).
-- Counts:   every trove redemption, the exploit's included (those troves were redeemed). A trove counts as batch-managed if it was
--           in a batch at any of its hits.
-- Units:    BOLD; troves; percent.
WITH
    troves AS (
        SELECT branch, trove_id, MAX(batch_manager IS NOT NULL) AS batched
        FROM redemption_troves
        GROUP BY branch, trove_id
    )
SELECT
    ROUND(SUM(debt_redeemed), 2)                                                          AS bold_redeemed_from_troves,
    ROUND(SUM(CASE WHEN batch_manager IS NOT NULL THEN debt_redeemed END), 2)               AS bold_from_batched_troves,
    ROUND(SUM(CASE WHEN batch_manager IS NOT NULL THEN debt_redeemed END) * 100 / SUM(debt_redeemed), 2) AS bold_share_pct,
    (SELECT COUNT(*) FROM troves)                                                          AS troves_hit,
    (SELECT SUM(batched) FROM troves)                                                      AS batched_troves_hit,
    ROUND((SELECT SUM(batched) * 100.0 / COUNT(*) FROM troves), 2)                         AS trove_share_pct
FROM redemption_troves;
