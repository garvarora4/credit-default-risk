# Credit default risk: who should a card issuer contact first?

A bank can act early when a credit card client is likely to default, but every contact costs money. I used 30,000 real client records from Taiwan (2005) to work out who is worth contacting.

## What I found

1. **Lateness is the strongest signal, but it misses about half the defaults.** Clients who were 2 or more months late in September defaulted 69.6% of the time, against 22.1% overall. They are 10.4% of clients and 32.8% of defaults. Clients who were not late at all still make up 48.3% of defaults.
2. **The cutoff should depend on the balance.** One risk cutoff for everyone gave a net benefit of NT$ 400K per 1,000 clients. Letting the cutoff depend on each client's balance gave NT$ 923K. These figures rest on my cost assumptions below.
3. **The simpler model is good enough.** Gradient boosting ranks clients a little better than logistic regression (ROC-AUC 0.777 against 0.766). In money terms I can't separate them.
4. **Personal attributes are not needed.** The ROC-AUC stays at 0.777 with or without sex, age, education and marital status.

![Net benefit by policy](figures/03_policy_value.png)

## What a card issuer should do

- Rank clients by **default risk times balance**. With my cost assumptions, contact a client when that product is above NT$ 10,714.
- Start with logistic regression, because it is easier to explain. Keep boosting as a comparison.
- Leave sex, age, education and marital status out of the model. Keep them for monitoring results by group.
- Run a pilot with a control group before scaling. The benefit depends most on how many losses early contact prevents, and this dataset cannot measure that.

## Data and SQL

![Default rate by September status](figures/01_default_by_status.png)

Six DuckDB queries in [`sql/`](sql) answer these questions:

| Query | Main result |
|---|---|
| 01 Default by repayment status | Clients 2+ months late default at 3.14 times the average rate |
| 02 Credit limit quintiles | The lowest-limit fifth has 29.8% of defaults but 11.3% of the defaulted balance |
| 03 Monthly roll rates | 3.2% to 6.1% of on-time clients fell behind each month from May to August |
| 04 First-late cohorts | Clients who fell behind and recovered by September defaulted at 24.4% to 35.9%. Those never late defaulted at 11.7% |
| 05 Early warning, on-time clients | Utilisation and payment size alone separate risk only a little |
| 06 Outreach priority | The top two segments are 6.6% of clients and hold 43.8% of the defaulted balance |

## Models

The test set is 5,993 clients (20%) that I kept out of tuning. The higher the ROC-AUC and PR-AUC, the better. A lower Brier score is better. A model with no skill would get a PR-AUC of about 0.221.

| Model | ROC-AUC | PR-AUC | Brier |
|---|---|---|---|
| Logistic regression | 0.766 | 0.532 | 0.138 |
| Gradient boosting | 0.777 | 0.561 | 0.135 |
| Gradient boosting + personal attributes | 0.777 | 0.563 | 0.135 |

The 95% interval for the boosting ROC-AUC is 0.763 to 0.791. Predicted risk is close to the observed default rate ([calibration chart](figures/02_calibration.png)). For clients who were not late in September, the ROC-AUC drops to 0.680, so early warning is the harder problem.

To avoid leakage, I dropped the ID and 35 repeated records before splitting. Features use only April to September data, scaling is fitted inside the pipeline, and tuning uses cross-validation on the training set.

## Cost-based decision

These are **my assumptions**. They do not come from the data.

| Assumption | Base case |
|---|---|
| Cost of each flagged client (staff time, some lost goodwill) | NT$ 1,500 |
| Share of the balance lost when a client defaults | 70% |
| Share of that loss avoided by acting early | 20% |

Flagging pays off when risk x balance x 70% x 20% is more than NT$ 1,500. I scored every policy on the test clients, using their real September balances:

| Policy | Clients flagged | Defaults caught | Net benefit per 1,000 clients (NT$) |
|---|---|---|---|
| Logistic, cutoff by balance | 25.2% | 41.3% | 929K |
| Boosting, cutoff by balance | 23.3% | 40.7% | 923K |
| Status table, cutoff by balance | 26.6% | 37.9% | 887K |
| Balance only, no risk score | 33.1% | 31.1% | 775K |
| Flag anyone late | 22.3% | 50.3% | 471K |
| Flag 2+ months late | 10.4% | 32.2% | 438K |
| Boosting, one cutoff | 30.7% | 63.0% | 400K |

"Status table" uses only the average training default rate for each September status. It gets most of the value, so a bank could begin without a model. The 95% interval for the gain from boosting over this table is NT$ 4K to 70K. For boosting over logistic regression it is NT$ -31K to 21K, which includes zero.

The balance rule catches fewer defaults than the single cutoff. It skips defaults that are too small to be worth the cost.

**Sensitivity.** Net benefit per 1,000 clients for boosting with the cutoff by balance (NT$):

| Cost per flag | 10% of loss avoided | 20% | 30% |
|---|---|---|---|
| 750 | 462K | 1,162K | 1,900K |
| 1,500 | 331K | **923K** | 1,621K |
| 3,000 | 184K | 663K | 1,203K |

The cutoff is recalculated in every cell. If a bank keeps the base case flags and early contact works less well than I assumed, the policy breaks even when 5.5% of the loss is avoided.

## Fairness check

Leaving out sex, age, education and marital status changed the ROC-AUC by less than 0.001 (95% interval -0.002 to 0.003). The policy flagged 23.5% of women and 23.1% of men.

Leaving the columns out does not remove all differences. Without them, average predicted risk is a bit high for women (21.4% predicted, 20.7% observed) and a bit low for men (23.0% predicted, 24.4% observed). The policy also flagged 17.6% of clients with a graduate degree and 26.6% of those with a high school education. I would review this with a compliance team before any real use.

## Limitations

- The data is from Taiwan in 2005. The patterns may not hold for another country or today.
- The costs are assumed. I also assume that early contact works equally well for every client and that the loss is a fixed share of the September balance.
- About 22% of clients defaulted, so the classes are imbalanced. That is why I report PR-AUC and calibration, and I do not rely on accuracy.
- There is one snapshot in time. I could not test the model on a later period.
- Status codes -2 and 0 are not officially documented. I use the common reading: no card use, and revolving credit. Code 1 is almost absent before September, so lateness is not comparable across months.
- I tested one train and test split. The intervals cover sampling noise in the test set only.

## Run it

Tested with Python 3.13. The full run takes a few minutes.

```bash
pip install -r requirements.txt
python sql/run_queries.py        # SQL results to outputs/sql/
python -m src.pipeline           # models, tables, charts, summary.json
jupyter nbconvert --to notebook --execute --inplace notebooks/analysis.ipynb
pytest
```

```
data/        raw CSV and attribution
sql/         six queries, setup views and a runner
src/         cleaning, features, models, decision rule, fairness, charts
notebooks/   analysis.ipynb, the full story with outputs
figures/     charts
outputs/     result tables
tests/       data, leakage, cost rule and README checks
```

## Data credit

Yeh, I-Cheng (2009). Default of Credit Card Clients. UCI Machine Learning Repository. https://doi.org/10.24432/C55S3H. Licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [`data/README.md`](data/README.md).

Garv Arora | [Portfolio](https://garvarora4.github.io/credit-default-risk/)
