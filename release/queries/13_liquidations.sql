-- Figure:   Liquidations absorbed by the Stability Pools over the last 180 days, and the just-in-time deposits that took part
--           (Branches tab: Stability Pools, Latest liquidations).
-- Counts:   every Liquidation event in the 180 days up to the data time.
-- Units:    events; BOLD; collateral units of each branch.
WITH
    data_time AS (
        SELECT CAST(value AS INTEGER) AS as_of FROM meta WHERE key = 'as_of_ms'
    )
SELECT
    l.branch,
    COUNT(*)                                     AS liquidations,
    ROUND(SUM(l.debt_offset_sp), 2)              AS debt_absorbed_bold,
    ROUND(SUM(l.coll_sent_sp), 6)                AS collateral_to_pool,
    ROUND(SUM(l.debt_redistributed), 2)          AS debt_redistributed_bold,
    SUM(CASE WHEN l.jit_count > 0 THEN 1 ELSE 0 END) AS with_just_in_time_deposits,
    ROUND(COALESCE(SUM(l.jit_bold), 0), 2)       AS just_in_time_bold_used
FROM liquidations l, data_time d
WHERE l.timestamp > d.as_of - 180 * 86400000 AND l.timestamp <= d.as_of
GROUP BY l.branch
ORDER BY l.branch;
