-- Figure:   Average BOLD discount, oracle gap and redemption fee, all time (Redemptions tab, headline figures).
-- Counts:   discount and oracle gap: weighted by BOLD, over redemptions at normal on-chain prices (distorted and exploit left out);
--           fee: total fee over total BOLD, every redemption except the exploit's.
-- Units:    percent. Must equal the site's stats.json (avg_spread, avg_oracle_gap, avg_fee).
WITH
    normal AS (
        SELECT * FROM redemption_results WHERE exploit = 0 AND distorted = 0
    ),
    not_exploit AS (
        SELECT * FROM redemption_results WHERE exploit = 0
    )
SELECT
    (SELECT SUM(discount_pct * amount) / SUM(CASE WHEN discount_pct IS NOT NULL THEN amount END) FROM normal)      AS avg_discount_pct,
    (SELECT SUM(oracle_gap_pct * amount) / SUM(CASE WHEN oracle_gap_pct IS NOT NULL THEN amount END) FROM normal)  AS avg_oracle_gap_pct,
    (SELECT SUM(fee_usd) * 100 / SUM(amount) FROM not_exploit)                                                       AS avg_fee_pct;
