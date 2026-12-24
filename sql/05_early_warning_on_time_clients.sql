-- Question: among clients who are NOT late in September, who still carries elevated risk?
-- Cuts them by how much of the limit is used and how much of the August bill they paid.
WITH on_time AS (
    SELECT
        defaulted,
        CASE
            WHEN utilisation < 0.30 THEN '1. under 30% of limit'
            WHEN utilisation < 0.80 THEN '2. 30% to 80%'
            ELSE                         '3. 80% or more'
        END AS utilisation_band,
        CASE
            WHEN aug_bill <= 0                  THEN 'd. no August bill'
            WHEN sep_payment >= aug_bill        THEN 'a. paid all of it'
            WHEN sep_payment >= 0.10 * aug_bill THEN 'b. paid 10% or more'
            ELSE                                     'c. paid under 10%'
        END AS august_bill_paid
    FROM clients
    WHERE sep_status <= 0
)
SELECT
    utilisation_band,
    august_bill_paid,
    COUNT(*)                                               AS clients,
    ROUND(100.0 * AVG(defaulted), 1)                       AS default_rate_pct,
    RANK() OVER (ORDER BY AVG(defaulted) DESC)             AS risk_rank
FROM on_time
GROUP BY 1, 2
HAVING COUNT(*) >= 100
ORDER BY 1, 2;
