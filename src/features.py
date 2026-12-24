"""Row-level features.

Each feature uses only that client's own April to September data, so nothing is
learned from other rows and nothing comes from after the prediction date.
Scaling is learned later, inside the model pipeline, on training data only.
"""
import numpy as np
import pandas as pd

from .data import DEMOGRAPHICS

MONTHS = range(1, 7)  # 1 = September, 6 = April


def build_features(df: pd.DataFrame, demographics: bool = False) -> pd.DataFrame:
    status = df[[f"PAY_{m}" for m in MONTHS]]
    bills = df[[f"BILL_AMT{m}" for m in MONTHS]]
    paid = df[[f"PAY_AMT{m}" for m in MONTHS]]
    late = status.clip(lower=0)  # codes below 1 all mean "not late"

    X = pd.DataFrame(index=df.index)
    X["log_limit"] = np.log(df["LIMIT_BAL"])
    for m in MONTHS:
        X[f"months_late_{m}"] = late[f"PAY_{m}"]
    X["late_now"] = (status["PAY_1"] > 0).astype(int)
    X["late_2plus_now"] = (status["PAY_1"] >= 2).astype(int)
    X["revolving_now"] = (status["PAY_1"] == 0).astype(int)
    X["no_use_now"] = (status["PAY_1"] == -2).astype(int)
    X["n_months_late"] = (status > 0).sum(axis=1)
    X["worst_status"] = late.max(axis=1)
    X["utilisation_now"] = df["BILL_AMT1"] / df["LIMIT_BAL"]
    X["utilisation_mean"] = bills.mean(axis=1) / df["LIMIT_BAL"]
    X["bill_change"] = (df["BILL_AMT1"] - df["BILL_AMT6"]) / df["LIMIT_BAL"]
    for m in MONTHS:
        X[f"log_paid_{m}"] = np.log1p(df[f"PAY_AMT{m}"])
    # A payment made in month m settles the bill from the month before, which is column m + 1.
    owed = bills.iloc[:, 1:].clip(lower=0).sum(axis=1)
    X["paid_share"] = (paid.iloc[:, :5].sum(axis=1) / owed.where(owed > 0)).clip(upper=1).fillna(1.0)

    if demographics:
        X["AGE"] = df["AGE"]
        X["is_female"] = (df["SEX"] == 2).astype(int)
        for code, name in {1: "graduate", 2: "university", 3: "high_school"}.items():
            X[f"edu_{name}"] = (df["EDUCATION"] == code).astype(int)
        for code, name in {1: "married", 2: "single"}.items():
            X[f"is_{name}"] = (df["MARRIAGE"] == code).astype(int)
    return X
