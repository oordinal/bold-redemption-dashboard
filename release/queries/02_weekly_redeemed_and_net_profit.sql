-- Figure:   Weekly BOLD redeemed and weekly net profit (Redemptions tab, weekly charts).
-- Counts:   weeks from Monday 00:00 UTC. BOLD redeemed: every redemption, the exploit's included.
--           Net profit: the site's figure (measured where it exists), the exploit's redemptions left out.
-- Units:    BOLD; USD.
WITH
    by_redemption AS (
        SELECT
            date(timestamp / 1000, 'unixepoch', 'weekday 0', '-6 days') AS week_monday,   -- the Monday of the week (UTC)
            amount,
            CASE WHEN exploit = 0 THEN net_profit_usd END             AS net_profit_usd
        FROM redemption_results
    )
SELECT
    week_monday,
    ROUND(SUM(amount), 2)          AS bold_redeemed,
    ROUND(SUM(net_profit_usd), 2)  AS net_profit_usd
FROM by_redemption
GROUP BY week_monday
ORDER BY week_monday;
