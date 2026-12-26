-- Figure:   Where the redeemed BOLD came from, all time (Redemptions tab, BOLD sourcing).
-- Counts:   the exploit's redemptions as a source of their own (BOLD taken from the sBOLD vault); every other redemption by its
--           sources within the transaction.
-- Units:    BOLD; percent of all BOLD redeemed.
WITH
    market AS (SELECT * FROM redemption_results WHERE exploit = 0 AND bold_src_held IS NOT NULL),
    taken  AS (SELECT * FROM redemption_results WHERE exploit = 1),
    sources(source, bold) AS (
        SELECT 'Curve',            SUM(bold_src_curve)  FROM market UNION ALL
        SELECT 'Uniswap v4',       SUM(bold_src_uni_v4) FROM market UNION ALL
        SELECT 'Uniswap v3',       SUM(bold_src_uni_v3) FROM market UNION ALL
        SELECT 'Aero',             SUM(bold_src_aero)   FROM market UNION ALL
        SELECT 'Other venues',     SUM(bold_src_other)  FROM market UNION ALL
        SELECT 'Already held',     SUM(bold_src_held)   FROM market UNION ALL
        SELECT 'sBOLD vault (exploit)', SUM(amount)     FROM taken
    )
SELECT
    source,
    ROUND(bold, 2)                                                AS bold,
    ROUND(bold * 100 / (SELECT SUM(bold) FROM sources), 2)        AS share_pct
FROM sources
ORDER BY bold DESC;
