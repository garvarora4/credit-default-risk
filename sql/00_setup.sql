-- Two views used by every query.
-- clients: one row per client, with readable names and a September status label.
-- monthly: one row per client per month (month_no 1 = April, 6 = September).
-- $CSV is replaced by the path to the raw file in run_queries.py.

CREATE OR REPLACE VIEW clients AS
SELECT
    ID                              AS client_id,
    LIMIT_BAL                       AS credit_limit,
    PAY_0                           AS sep_status,
    CASE
        WHEN PAY_0 = -2 THEN '1. No card use'
        WHEN PAY_0 = -1 THEN '2. Paid in full'
        WHEN PAY_0 = 0  THEN '3. Revolving'
        WHEN PAY_0 = 1  THEN '4. 1 month late'
        ELSE                 '5. 2+ months late'
    END                             AS sep_status_label,
    BILL_AMT1                       AS sep_bill,
    BILL_AMT2                       AS aug_bill,
    PAY_AMT1                        AS sep_payment,
    GREATEST(BILL_AMT1, 0)          AS sep_balance,   -- negative bill = account in credit
    BILL_AMT1 / LIMIT_BAL           AS utilisation,
    "default.payment.next.month"    AS defaulted
FROM read_csv('$CSV', header = true);

CREATE OR REPLACE VIEW monthly AS
SELECT ID AS client_id, m.month_no, m.month_name, m.pay_status, "default.payment.next.month" AS defaulted
FROM read_csv('$CSV', header = true),
LATERAL (VALUES
    (1, 'Apr', PAY_6), (2, 'May', PAY_5), (3, 'Jun', PAY_4),
    (4, 'Jul', PAY_3), (5, 'Aug', PAY_2), (6, 'Sep', PAY_0)
) AS m(month_no, month_name, pay_status);
