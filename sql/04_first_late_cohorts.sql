-- Question: does it matter when a client first fell behind, and whether they recovered?
-- Cohort = first month between April and September with a late status.
WITH first_late AS (
    SELECT
        client_id,
        MIN(month_no) FILTER (WHERE pay_status > 0)      AS first_late_no,
        ARG_MAX(pay_status, month_no)                    AS sep_status,
        MAX(defaulted)                                   AS defaulted
    FROM monthly
    GROUP BY client_id
)
SELECT
    COALESCE(first_late_no::VARCHAR || '. ' ||
        ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'][first_late_no], 'Never late')      AS first_late_month,
    COUNT(*)                                                                          AS clients,
    ROUND(100.0 * AVG(defaulted), 1)                                                  AS default_rate_pct,
    ROUND(100.0 * AVG((sep_status > 0)::INT), 1)                                      AS late_in_sep_pct,
    ROUND(100.0 * AVG(defaulted) FILTER (WHERE sep_status > 0), 1)                    AS default_rate_if_late_in_sep_pct,
    ROUND(100.0 * AVG(defaulted) FILTER (WHERE sep_status <= 0), 1)                   AS default_rate_if_on_time_in_sep_pct
FROM first_late
GROUP BY first_late_no
ORDER BY first_late_no NULLS LAST;
