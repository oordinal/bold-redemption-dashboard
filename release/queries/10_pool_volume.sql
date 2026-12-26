-- Figure:   BOLD bought from each BOLD/USDC pool, and the part bought for redemptions, all time (Redemptions tab, pool volume).
-- Counts:   purchases of BOLD from the pools: every swap that took BOLD out, and on Curve also the transactions that add USDC and take
--           BOLD out in one go (BOLD removed minus BOLD added, when positive). For redemptions: the BOLD each redemption took from the
--           pool within its own transaction, every redemption included.
-- Units:    BOLD; percent.
WITH
    swaps AS (
        SELECT pool, SUM(bold_out) AS bold, SUM(bold_out > 0) AS purchases
        FROM pool_events
        WHERE kind = 'swap'
        GROUP BY pool
    ),
    curve_round_trips AS (
        SELECT 'curve' AS pool, SUM(bought) AS bold, COUNT(*) AS purchases
        FROM (
            SELECT SUM(CASE WHEN kind = 'remove' THEN bold_out ELSE 0 END) - SUM(CASE WHEN kind = 'add' THEN bold_in ELSE 0 END) AS bought
            FROM pool_events
            WHERE pool = 'curve' AND kind IN ('add', 'remove')
            GROUP BY tx_hash
            HAVING SUM(kind = 'add') > 0 AND SUM(kind = 'remove') > 0
        )
        WHERE bought > 0
    ),
    bought AS (
        SELECT pool, SUM(bold) AS bold, SUM(purchases) AS purchases
        FROM (SELECT * FROM swaps UNION ALL SELECT * FROM curve_round_trips)
        GROUP BY pool
    ),
    for_redemptions(pool, bold) AS (
        SELECT 'curve',  SUM(bold_src_curve)  FROM redemption_results UNION ALL
        SELECT 'uni_v3', SUM(bold_src_uni_v3) FROM redemption_results UNION ALL
        SELECT 'uni_v4', SUM(bold_src_uni_v4) FROM redemption_results UNION ALL
        SELECT 'aero',   SUM(bold_src_aero)   FROM redemption_results
    )
SELECT
    b.pool,
    b.purchases,
    ROUND(b.bold, 2)                         AS bold_bought,
    ROUND(f.bold, 2)                         AS bold_for_redemptions,
    ROUND(f.bold * 100 / b.bold, 2)          AS share_for_redemptions_pct
FROM bought b
JOIN for_redemptions f USING (pool)
ORDER BY b.bold DESC;
