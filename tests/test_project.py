import json
import re

import numpy as np
import pandas as pd
import pytest

from sql.run_queries import run_all
from src import data, decision, features, models
from src.config import ROOT, CostAssumptions


@pytest.fixture(scope="module")
def raw():
    return data.load_raw()


@pytest.fixture(scope="module")
def df(raw):
    return data.clean(raw)


def test_validation_rejects_a_changed_file(raw):
    with pytest.raises(ValueError):
        data.validate(raw.iloc[:-1])


def test_cleaning(df):
    assert len(df) == 30_000 - 35
    assert not df.duplicated().any()
    assert set(df["EDUCATION"]) == {1, 2, 3, 4}
    assert set(df["MARRIAGE"]) == {1, 2, 3}


def test_features_exclude_target_id_and_personal_attributes(df):
    X = features.build_features(df)
    assert not X.isna().any().any()
    assert np.isfinite(X.to_numpy(dtype=float)).all()
    banned = {"ID", data.TARGET, "is_female", *data.DEMOGRAPHICS}
    assert not banned & set(X.columns)


def test_features_do_not_depend_on_other_rows_or_the_target(df):
    full = features.build_features(df).iloc[:50]
    flipped = df.iloc[:50].assign(**{data.TARGET: 1 - df[data.TARGET].iloc[:50]})
    pd.testing.assert_frame_equal(full, features.build_features(flipped))


def test_split_has_no_shared_records(df):
    train, test = models.split(df)
    assert len(train) + len(test) == len(df)
    assert not pd.concat([train, test]).duplicated().any()
    assert abs(train[data.TARGET].mean() - test[data.TARGET].mean()) < 0.001


def test_threshold_is_the_break_even_point():
    costs = CostAssumptions(flag_cost=100, loss_given_default=0.5, save_rate=0.2)
    assert decision.threshold(2000, costs) == pytest.approx(0.5)  # 100 / (2000 * 0.5 * 0.2)
    assert decision.threshold(0, costs) == np.inf


def test_net_benefit_by_hand():
    costs = CostAssumptions(flag_cost=100, loss_given_default=0.5, save_rate=0.2)
    y, flagged, balance = np.array([1, 0, 1]), np.array([1, 1, 0]), np.array([4000, 900, 5000])
    # One default caught saves 400. Two flags cost 200. Net 200 over 3 clients.
    assert decision.net_benefit(y, flagged, balance, costs) == pytest.approx(200 / 3 * 1000)


def test_sql_agrees_with_pandas(raw):
    table = run_all()["01_default_by_repayment_status"]
    assert table["clients"].sum() == 30_000
    assert table["defaults"].sum() == 6_636
    late = raw.loc[raw["PAY_0"] >= 2, "default.payment.next.month"].mean()
    assert table["default_rate_pct"].iloc[-1] == pytest.approx(100 * late, abs=0.05)


def test_readme_matches_saved_results():
    """Headline numbers in the README must equal the saved pipeline output."""
    readme = (ROOT / "README.md").read_text()
    s = json.loads((ROOT / "summary.json").read_text())
    for m in s["models_test"].values():
        assert f"| {m['roc_auc']:.3f} | {m['pr_auc']:.3f} | {m['brier']:.3f} |" in readme
    for name, value in s["net_benefit_per_1000_by_policy"].items():
        assert re.search(rf"\| {re.escape(name)} \|.*\| {value / 1000:,.0f}K \|", readme), name
