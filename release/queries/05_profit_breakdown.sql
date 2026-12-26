-- Figure:   Where the profit comes from (Methodology, profit attribution; Weekly breakdown and Edge and cost summed).
-- Counts:   redemptions at normal on-chain prices with a profit figure, the exploit's left out.
-- Parts:    oracle gap + BOLD discount − fee = estimated gross; measured gross − estimated gross = on-chain vs exchange price;
--           measured gross − builder payments − gas = net profit.
-- Units:    USD; also per 10,000 BOLD. Must equal the site's stats.json ref_* figures.
WITH
    normal AS (
        SELECT * FROM redemption_results
        WHERE exploit = 0 AND distorted = 0 AND net_profit_usd IS NOT NULL
    ),
    totals AS (
        SELECT
            SUM(amount)                AS bold,
            SUM(discount_usd)          AS discount,
            SUM(fee_usd)               AS fee,
            SUM(estimated_gross_usd)   AS estimated_gross,
            SUM(gross_profit_usd)      AS gross,
            SUM(builder_usd)           AS builders,
            SUM(gas_usd)               AS gas,
            SUM(net_profit_usd)        AS net
        FROM normal
    )
SELECT
    ROUND(bold, 2)                                   AS bold_redeemed,
    ROUND(estimated_gross + fee - discount, 2)       AS oracle_gap_usd,
    ROUND(discount, 2)                               AS discount_usd,
    ROUND(fee, 2)                                    AS fee_usd,
    ROUND(estimated_gross, 2)                        AS estimated_gross_usd,
    ROUND(gross - estimated_gross, 2)                AS onchain_vs_exchange_usd,
    ROUND(gross, 2)                                  AS measured_gross_usd,
    ROUND(builders, 2)                               AS builder_payments_usd,
    ROUND(gas, 2)                                    AS gas_usd,
    ROUND(net, 2)                                    AS net_profit_usd,
    ROUND(net * 10000 / bold, 2)                     AS net_per_10k_bold
FROM totals;
