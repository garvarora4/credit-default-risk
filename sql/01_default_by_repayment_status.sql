-- Question: how much does the latest repayment status tell us about next month's defaults?
-- Lift = default rate of the group / default rate of the whole portfolio.
WITH by_status AS (
    SELECT
        sep_status_label AS september_status,
        COUNT(*)         AS clients,
        SUM(defaulted)::INT AS defaults
    FROM clients
    GROUP BY 1
)
SELECT
    september_status,
    clients,
    defaults,
    ROUND(100.0 * defaults / clients, 1)                                          AS default_rate_pct,
    ROUND((defaults / clients) / (SUM(defaults) OVER () / SUM(clients) OVER ()), 2) AS lift,
    ROUND(100.0 * clients  / SUM(clients)  OVER (), 1)                            AS share_of_clients_pct,
    ROUND(100.0 * defaults / SUM(defaults) OVER (), 1)                            AS share_of_defaults_pct
FROM by_status
ORDER BY september_status;
