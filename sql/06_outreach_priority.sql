-- Question: if the collections team can only call some clients, which segments come first?
-- Ranks segments by defaulted balance per client contacted, then accumulates
-- the share of clients contacted and of defaulted balance reached.
WITH sized AS (
    SELECT *, NTILE(3) OVER (ORDER BY sep_balance, client_id) AS balance_third
    FROM clients
),
segments AS (
    SELECT
        CASE WHEN sep_status >= 2 THEN '2+ months late'
             WHEN sep_status = 1  THEN '1 month late'
             ELSE                      'not late' END                     AS september_status,
        ['low', 'middle', 'high'][balance_third]                          AS balance_tier,
        COUNT(*)                                                          AS clients,
        AVG(defaulted)                                                    AS default_rate,
        SUM(sep_balance * defaulted)                                      AS defaulted_balance
    FROM sized
    GROUP BY 1, 2
),
ranked AS (
    SELECT *, ROW_NUMBER() OVER (ORDER BY defaulted_balance / clients DESC) AS priority
    FROM segments
)
SELECT
    priority,
    september_status,
    balance_tier,
    clients,
    ROUND(100.0 * default_rate, 1)                                                              AS default_rate_pct,
    ROUND(defaulted_balance / clients)                                                          AS defaulted_balance_per_client,
    ROUND(100.0 * SUM(clients) OVER (ORDER BY priority) / SUM(clients) OVER (), 1)              AS cum_clients_pct,
    ROUND(100.0 * SUM(defaulted_balance) OVER (ORDER BY priority) / SUM(defaulted_balance) OVER (), 1) AS cum_defaulted_balance_pct
FROM ranked
ORDER BY priority;
