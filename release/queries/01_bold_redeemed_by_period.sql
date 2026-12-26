-- Figure:   BOLD redeemed, number of redemptions and of senders, per period (Redemptions tab, headline figures; phone: periods).
-- Counts:   every redemption, the exploit's included (volumes count every BOLD redeemed), in the period ending at the data time.
-- Units:    BOLD.
WITH
    data_time AS (
        SELECT CAST(value AS INTEGER) AS as_of FROM meta WHERE key = 'as_of_ms'
    ),
    periods(label, days) AS (
        VALUES ('24 hours', 1), ('7 days', 7), ('30 days', 30), ('90 days', 90), ('180 days', 180), ('all time', NULL)
    )
SELECT
    p.label                                AS period,
    COUNT(r.tx_hash)                       AS redemptions,
    ROUND(COALESCE(SUM(r.amount), 0), 2)   AS bold_redeemed,
    COUNT(DISTINCT r.sender)               AS senders
FROM periods p
CROSS JOIN data_time d
LEFT JOIN redemption_results r
       ON r.timestamp <= d.as_of
      AND (p.days IS NULL OR r.timestamp > d.as_of - p.days * 86400000)
GROUP BY p.label, p.days
ORDER BY COALESCE(p.days, 1e9);
