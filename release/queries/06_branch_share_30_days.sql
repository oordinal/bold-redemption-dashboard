-- Figure:   BOLD redeemed from each branch over the last 30 days, and its share (Branch trends: Redeemed by branch, 30D).
-- Counts:   every redemption, the exploit's included.
-- Units:    BOLD; percent.
WITH
    data_time AS (
        SELECT CAST(value AS INTEGER) AS as_of FROM meta WHERE key = 'as_of_ms'
    ),
    per_branch AS (
        SELECT b.branch, SUM(b.bold_redeemed) AS bold, COUNT(DISTINCT b.tx_hash) AS redemptions
        FROM redemption_branches b
        JOIN redemption_results r USING (tx_hash), data_time d
        WHERE r.timestamp > d.as_of - 30 * 86400000 AND r.timestamp <= d.as_of
        GROUP BY b.branch
    )
SELECT
    branch,
    redemptions,
    ROUND(bold, 2)                                     AS bold_redeemed,
    ROUND(bold * 100 / (SELECT SUM(bold) FROM per_branch), 2) AS share_pct
FROM per_branch
ORDER BY bold DESC;
