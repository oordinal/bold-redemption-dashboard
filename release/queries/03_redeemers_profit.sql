-- Figure:   Bots' net profit, gross profit, gas and builder payments, all time (Redemptions tab, headline figures).
-- Counts:   every redemption except the exploit's; distorted redemptions included. Profit as shown on the site: measured
--           where it exists, the estimate otherwise; gas and builder payments at Liquity's oracle ETH price.
-- Units:    USD. Must equal the site's stats.json (net_profit_usd, gross_profit_usd, gas_fee_usd, builder_tip_usd).
SELECT
    COUNT(*)                         AS redemptions,
    ROUND(SUM(net_profit_usd), 2)    AS net_profit_usd,
    ROUND(SUM(gross_profit_usd), 2)  AS gross_profit_usd,
    ROUND(SUM(gas_usd), 2)           AS gas_usd,
    ROUND(SUM(builder_usd), 2)       AS builder_payments_usd
FROM redemption_results
WHERE exploit = 0;
