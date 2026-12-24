"""Compare models with and without personal attributes, and check results by group."""
import numpy as np
import pandas as pd

AGE_BANDS = ([20, 29, 39, 49, 120], ["21-29", "30-39", "40-49", "50+"])


def groups(df: pd.DataFrame) -> dict[str, pd.Series]:
    return {
        "Sex": df["SEX"].map({1: "Male", 2: "Female"}),
        "Age": pd.cut(df["AGE"], AGE_BANDS[0], labels=AGE_BANDS[1]).astype(str),
        "Education": df["EDUCATION"].map({1: "Graduate", 2: "University", 3: "High school", 4: "Other"}),
        "Marriage": df["MARRIAGE"].map({1: "Married", 2: "Single", 3: "Other"}),
    }


def group_table(df, y, p, flagged) -> pd.DataFrame:
    """Flag rate, observed and predicted default, recall and false positive rate per group."""
    y, flagged = np.asarray(y), np.asarray(flagged, dtype=bool)
    rows = []
    for attribute, labels in groups(df).items():
        for name in sorted(labels.unique()):
            m = (labels == name).to_numpy()
            rows.append({
                "attribute": attribute, "group": name, "clients": int(m.sum()),
                "observed_default_pct": 100 * y[m].mean(),
                "predicted_default_pct": 100 * p[m].mean(),
                "flagged_pct": 100 * flagged[m].mean(),
                "defaults_caught_pct": 100 * flagged[m & (y == 1)].mean(),
                "false_positive_pct": 100 * flagged[m & (y == 0)].mean(),
            })
    return pd.DataFrame(rows)
