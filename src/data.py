"""Load, validate and clean the raw file.

Quirks handled here:
- The September status column is called PAY_0, then the names jump to PAY_2. I rename it PAY_1
  so that the suffix 1 to 6 means September back to April in every column group.
- EDUCATION has codes 0, 5 and 6 that the documentation does not define. I group them with 4 (other).
- MARRIAGE has an undocumented code 0. I group it with 3 (other).
- PAY codes -2 and 0 are not in the official documentation. The common reading is
  -2 = no card use, -1 = paid in full, 0 = revolving (paid at least the minimum), 1+ = months late.
- Some BILL_AMT values are negative. These are accounts in credit, so I keep them as they are.
- 35 rows copy another row in everything except ID. I drop them before modelling so that the
  same record cannot be in both the training and the test set.
"""
import pandas as pd

from .config import DATA_CSV

TARGET = "default"
DEMOGRAPHICS = ["SEX", "EDUCATION", "MARRIAGE", "AGE"]


def load_raw(path=DATA_CSV) -> pd.DataFrame:
    df = pd.read_csv(path)
    validate(df)
    return df


def validate(df: pd.DataFrame) -> None:
    """Compare the file with the published facts about the dataset."""
    target = df["default.payment.next.month"]
    checks = {
        "30,000 rows and 25 columns": df.shape == (30_000, 25),
        "unique IDs": df["ID"].is_unique,
        "no missing values": not df.isna().any().any(),
        "6,636 defaults": int(target.sum()) == 6_636,
        "mean credit limit of 167,484": round(df["LIMIT_BAL"].mean()) == 167_484,
    }
    failed = [name for name, ok in checks.items() if not ok]
    if failed:
        raise ValueError(f"Dataset validation failed: {failed}")


def clean(raw: pd.DataFrame) -> pd.DataFrame:
    df = raw.rename(columns={"PAY_0": "PAY_1", "default.payment.next.month": TARGET})
    df["EDUCATION"] = df["EDUCATION"].replace({0: 4, 5: 4, 6: 4})
    df["MARRIAGE"] = df["MARRIAGE"].replace({0: 3})
    return df.drop(columns="ID").drop_duplicates().reset_index(drop=True)
