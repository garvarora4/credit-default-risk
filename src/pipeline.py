"""The full analysis. Run with: python -m src.pipeline

Writes tables to outputs/, charts to figures/ and headline metrics to summary.json.
The notebook calls the same functions, so all numbers come from one place.
"""
import json

import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.metrics import roc_auc_score

from . import charts, data, decision, fairness, features, models
from .config import COSTS, FIGURES, OUTPUTS, ROOT


def fit_models(train, test) -> dict:
    """Tune and fit on train, then predict once on test."""
    y_train, y_test = train[data.TARGET], test[data.TARGET]
    X_train, X_test = features.build_features(train), features.build_features(test)
    D_train, D_test = (features.build_features(d, demographics=True) for d in (train, test))

    logit = models.logistic()
    search = models.tune_boosting(X_train, y_train)
    boost = search.best_estimator_
    # Tuned separately, so the comparison with personal attributes is fair to both models.
    search_demo = models.tune_boosting(D_train, y_train)

    return {
        "best_params": search.best_params_,
        "cv_auc": {
            "logistic": float(roc_auc_score(y_train, models.out_of_fold(logit, X_train, y_train))),
            "boosting": float(search.best_score_),
            "boosting_demographics": float(search_demo.best_score_),
        },
        "p_logit": clone(logit).fit(X_train, y_train).predict_proba(X_test)[:, 1],
        "p_boost": boost.predict_proba(X_test)[:, 1],
        "p_demo": search_demo.best_estimator_.predict_proba(D_test)[:, 1],
        "y_train": y_train,
        "y_test": y_test,
    }


def model_table(fit) -> pd.DataFrame:
    names = {"p_logit": "Logistic regression", "p_boost": "Gradient boosting",
             "p_demo": "Gradient boosting + personal attributes"}
    return pd.DataFrame({name: models.score(fit["y_test"], fit[k]) for k, name in names.items()}).T


def uncertainty(fit, test, policies) -> dict:
    """Bootstrap intervals on the test set."""
    y = fit["y_test"].to_numpy()
    bal = decision.owed(test).to_numpy()
    auc = lambda p: (lambda i: roc_auc_score(y[i], p[i]))
    gain = lambda a, b: (lambda i: decision.net_benefit(y[i], a[i], bal[i]) - decision.net_benefit(y[i], b[i], bal[i]))
    f = {k: np.asarray(v) for k, v in policies.items()}
    best, nothing = f["Boosting, cutoff by balance"], np.zeros(len(y), dtype=bool)
    boost, demo, logit = fit["p_boost"], fit["p_demo"], fit["p_logit"]
    return {
        "boosting_auc": models.bootstrap(y, auc(boost)),
        "boosting_minus_logistic_auc": models.bootstrap(y, lambda i: auc(boost)(i) - auc(logit)(i)),
        "demographics_auc_gain": models.bootstrap(y, lambda i: auc(demo)(i) - auc(boost)(i)),
        "net_benefit": models.bootstrap(y, gain(best, nothing)),
        "gain_vs_2plus_late_rule": models.bootstrap(y, gain(best, f["Flag 2+ months late"])),
        "gain_vs_status_table": models.bootstrap(y, gain(best, f["Status table, cutoff by balance"])),
        "gain_vs_logistic": models.bootstrap(y, gain(best, f["Logistic, cutoff by balance"])),
    }


def run() -> dict:
    raw = data.load_raw()
    df = data.clean(raw)
    train, test = models.split(df)
    fit = fit_models(train, test)
    y = fit["y_test"]
    balance = decision.owed(test)
    scores = model_table(fit)
    policies, flags, flat = decision.compare_policies(train, fit["y_train"], test, y, fit["p_boost"], fit["p_logit"])
    best = flags["Boosting, cutoff by balance"]
    on_time = (test["PAY_1"] <= 0).to_numpy()
    return {
        "raw": raw, "df": df, "train": train, "test": test, "fit": fit, "scores": scores,
        "policies": policies, "flags": flags, "flat": flat,
        "sensitivity": decision.sensitivity(y, fit["p_boost"], balance),
        "break_even_save_rate": decision.break_even_save_rate(y, best, balance),
        "groups": fairness.group_table(test, y, fit["p_boost"], best),
        "groups_demo": fairness.group_table(test, y, fit["p_demo"], fit["p_demo"] >= decision.threshold(balance)),
        "calibration": {n: models.calibration_table(y, fit[k]) for n, k in
                        {"Logistic regression": "p_logit", "Gradient boosting": "p_boost"}.items()},
        "auc_on_time_clients": float(roc_auc_score(y[on_time], fit["p_boost"][on_time])),
        "intervals": uncertainty(fit, test, flags),
    }


def summary(r) -> dict:
    policies = r["policies"].set_index("policy")
    best = policies.loc["Boosting, cutoff by balance"]
    ints = {k: [float(v) for v in ci] for k, ci in r["intervals"].items()}
    s = {
        "project": "credit-default-risk",
        "dataset": {"clients": len(r["raw"]), "defaults": int(r["raw"].iloc[:, -1].sum()),
                    "default_rate_pct": 100 * r["raw"].iloc[:, -1].mean(),
                    "clients_modelled": len(r["df"]), "test_clients": len(r["test"])},
        "models_test": r["scores"].to_dict(orient="index"),
        "cv_roc_auc": r["fit"]["cv_auc"],
        "best_params": r["fit"]["best_params"],
        "test_roc_auc_clients_not_late_in_september": r["auc_on_time_clients"],
        "cost_assumptions": {"flag_cost_ntd": COSTS.flag_cost, "loss_given_default": COSTS.loss_given_default,
                             "save_rate": COSTS.save_rate,
                             "flag_when_risk_times_balance_exceeds_ntd":
                                 COSTS.flag_cost / (COSTS.save_rate * COSTS.loss_given_default)},
        "single_cutoff": r["flat"],
        "main_policy": {"name": "Boosting, cutoff by balance", **best.to_dict(),
                               "break_even_save_rate": r["break_even_save_rate"]},
        "net_benefit_per_1000_by_policy": policies["net_benefit_per_1000"].to_dict(),
        "intervals_95": ints,
    }
    return _round(s)


def _round(x):
    if isinstance(x, dict):
        return {k: _round(v) for k, v in x.items()}
    if isinstance(x, list):
        return [_round(v) for v in x]
    if isinstance(x, (float, np.floating)):
        return round(float(x), 4) if abs(x) < 1000 else round(float(x))
    return x


def main():
    OUTPUTS.mkdir(exist_ok=True)
    FIGURES.mkdir(exist_ok=True)
    r = run()
    for name in ("scores", "policies", "sensitivity", "groups", "groups_demo"):
        r[name].round(4).to_csv(OUTPUTS / f"{name}.csv", index=name == "scores")
    charts.save_all(r)
    s = summary(r)
    (ROOT / "summary.json").write_text(json.dumps(s, indent=2) + "\n")
    print(json.dumps(s, indent=2))
    for name in ("scores", "policies", "sensitivity", "groups", "groups_demo"):
        print(f"\n{name}\n{r[name].round(4).to_string()}")


if __name__ == "__main__":
    main()
