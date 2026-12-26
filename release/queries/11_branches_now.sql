-- Figure:   Each branch now: debt, Stability Pool deposits and coverage, collateral ratio, average interest rate and its share of the
--           next redemption (Branches tab, branch cards).
-- Counts:   the trove snapshot of the release (its branches); the average rate from the latest branch sample.
-- Share:    Liquity's split: by unbacked debt (debt − pool deposits) among the branches at or above their shutdown ratio (SCR); by
--           debt if no branch has unbacked debt; 0 for a branch below its SCR.
-- Units:    BOLD; percent.
WITH
    branches AS (
        SELECT
            json_extract(b.value, '$.name')                                   AS branch,
            json_extract(b.value, '$.debt')                                   AS debt,
            json_extract(b.value, '$.spDeposits')                             AS pool,
            json_extract(b.value, '$.coll') * json_extract(b.value, '$.oraclePrice')
                / json_extract(b.value, '$.debt')                             AS tcr,       -- collateral ratio (1.5 = 150%)
            json_extract(b.value, '$.scr')                                    AS scr
        FROM trove_snapshot s, json_each(s.data, '$.branches') b
    ),
    redeemable AS (
        SELECT *,
               tcr >= scr                                                     AS can_be_redeemed,
               CASE WHEN tcr >= scr THEN MAX(debt - pool, 0) ELSE 0 END       AS unbacked
        FROM branches
    ),
    latest_rate AS (
        SELECT branch, avg_rate
        FROM branch_samples s
        WHERE timestamp = (SELECT MAX(timestamp) FROM branch_samples x WHERE x.branch = s.branch)
    )
SELECT
    r.branch,
    ROUND(r.debt, 0)                                                          AS debt_bold,
    ROUND(r.pool, 0)                                                          AS pool_bold,
    ROUND(r.pool * 100 / r.debt, 1)                                           AS pool_coverage_pct,
    ROUND(r.tcr * 100, 1)                                                     AS collateral_ratio_pct,
    ROUND(l.avg_rate, 3)                                                      AS average_rate_pct,
    ROUND(CASE
        WHEN NOT r.can_be_redeemed THEN 0
        WHEN (SELECT SUM(unbacked) FROM redeemable) > 0 THEN r.unbacked * 100 / (SELECT SUM(unbacked) FROM redeemable)
        ELSE r.debt * 100 / (SELECT SUM(debt) FROM redeemable WHERE can_be_redeemed)
    END, 1)                                                                   AS share_of_next_redemption_pct
FROM redeemable r
LEFT JOIN latest_rate l USING (branch)
ORDER BY r.debt DESC;
