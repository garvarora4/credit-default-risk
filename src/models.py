"""Models, cross-validation and test metrics."""
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, brier_score_loss, roc_auc_score
from sklearn.model_selection import GridSearchCV, StratifiedKFold, cross_val_predict, train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from .config import SEED, TEST_SIZE
from .data import TARGET

GRID = {"max_leaf_nodes": [6, 12, 24], "min_samples_leaf": [50, 200], "max_iter": [100, 200]}


def split(df: pd.DataFrame):
    """80/20 split with the same default rate on both sides."""
    train, test = train_test_split(df, test_size=TEST_SIZE, stratify=df[TARGET], random_state=SEED)
    return train.reset_index(drop=True), test.reset_index(drop=True)


def folds():
    return StratifiedKFold(5, shuffle=True, random_state=SEED)


def logistic():
    return make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000))


def tune_boosting(X, y) -> GridSearchCV:
    """Small grid search on training folds only. The test set is not involved."""
    model = HistGradientBoostingClassifier(learning_rate=0.05, early_stopping=False, random_state=SEED)
    return GridSearchCV(model, GRID, scoring="roc_auc", cv=folds(), n_jobs=2).fit(X, y)


def out_of_fold(model, X, y) -> np.ndarray:
    return cross_val_predict(model, X, y, cv=folds(), method="predict_proba", n_jobs=2)[:, 1]


def calibration_table(y, p, bins=10) -> pd.DataFrame:
    """Mean predicted and observed default rate in equal-sized groups of clients."""
    d = pd.DataFrame({"y": np.asarray(y), "p": p})
    d["bin"] = pd.qcut(d["p"], bins, labels=False, duplicates="drop")
    return d.groupby("bin").agg(clients=("y", "size"), predicted=("p", "mean"), observed=("y", "mean"))


def score(y, p) -> dict:
    cal = calibration_table(y, p)
    gap = (cal["predicted"] - cal["observed"]).abs()
    return {
        "roc_auc": roc_auc_score(y, p),
        "pr_auc": average_precision_score(y, p),
        "brier": brier_score_loss(y, p),
        "calibration_error": float((gap * cal["clients"]).sum() / cal["clients"].sum()),
    }


def bootstrap(y, fn, n=1000) -> tuple[float, float]:
    """95% percentile interval for fn(row_index) over resampled test clients."""
    rng = np.random.default_rng(SEED)
    draws = [fn(rng.integers(0, len(y), len(y))) for _ in range(n)]
    return tuple(np.percentile(draws, [2.5, 97.5]))
