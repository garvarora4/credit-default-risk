-- Question: from one month to the next, how many on-time clients fall behind,
-- and how many late clients catch up?
-- Caution: code 1 (one month late) is common in September but almost absent in earlier
-- months, so the September row is not comparable with the rows above it.
WITH transitions AS (
    SELECT
        month_no,
        month_name,
        pay_status,
        LAG(pay_status) OVER (PARTITION BY client_id ORDER BY month_no) AS prev_status
    FROM monthly
)
SELECT
    month_name                                                                        AS month,
    COUNT(*) FILTER (WHERE pay_status > 0)                                            AS late_clients,
    COUNT(*) FILTER (WHERE pay_status = 1)                                            AS late_with_code_1,
    ROUND(100.0 * AVG((pay_status > 0)::INT)  FILTER (WHERE prev_status <= 0), 1)     AS on_time_to_late_pct,
    ROUND(100.0 * AVG((pay_status <= 0)::INT) FILTER (WHERE prev_status > 0), 1)      AS late_to_on_time_pct
FROM transitions
WHERE prev_status IS NOT NULL
GROUP BY month_no, month_name
ORDER BY month_no;
