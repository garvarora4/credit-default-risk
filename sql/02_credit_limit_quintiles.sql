-- Question: do defaults and the money tied up in them sit in the same credit limit bands?
-- Low limit clients default more often, but each one owes less.
-- NTILE makes equal-sized groups, so clients with a tied limit can fall on either side of a cut.
WITH ranked AS (
    SELECT *, NTILE(5) OVER (ORDER BY credit_limit, client_id) AS limit_quintile
    FROM clients
),
by_quintile AS (
    SELECT
        limit_quintile,
        MIN(credit_limit)::INT         AS min_limit,
        MAX(credit_limit)::INT         AS max_limit,
        COUNT(*)                       AS clients,
        SUM(defaulted)                 AS defaults,
        SUM(sep_balance * defaulted)   AS defaulted_balance
    FROM ranked
    GROUP BY 1
)
SELECT
    limit_quintile,
    min_limit,
    max_limit,
    ROUND(100.0 * defaults / clients, 1)                                    AS default_rate_pct,
    ROUND(defaulted_balance / defaults)                                     AS balance_per_defaulter,
    ROUND(100.0 * defaults / SUM(defaults) OVER (), 1)                      AS share_of_defaults_pct,
    ROUND(100.0 * defaulted_balance / SUM(defaulted_balance) OVER (), 1)    AS share_of_defaulted_balance_pct
FROM by_quintile
ORDER BY limit_quintile;
