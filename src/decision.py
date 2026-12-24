"""Turn a default probability into a flag / do not flag decision.

Flagging a client costs C. If the client was going to default, acting early avoids
save_rate * loss, where loss = balance * loss_given_default. So flagging pays off when
    p * save_rate * loss > C,   which gives   threshold = C / (save_rate * loss).
"""
import numpy as np
import pandas as pd

from .config import COSTS, FLAG_COST_GRID, SAVE_RATE_GRID, CostAssumptions


def owed(df: pd.DataFrame) -> pd.Series:
    """September balance, with accounts in credit counted as zero."""
    return df["BILL_AMT1"].clip(lower=0)


def threshold(balance, costs: CostAssumptions = COSTS):
    """Break-even default probability. Works on one balance or an array of balances."""
    benefit = np.asarray(balance, dtype=float) * costs.loss_given_default * costs.save_rate
    return np.divide(costs.flag_cost, benefit, out=np.full_like(benefit, np.inf), where=benefit > 0)


def net_benefit(y, flagged, balance, costs: CostAssumptions = COSTS) -> float:
    """NT$ per 1,000 clients, compared with doing nothing."""
    y, flagged = np.asarray(y), np.asarray(flagged, dtype=bool)
    saved = y * flagged * balance * costs.loss_given_default * costs.save_rate
    return float((saved - flagged * costs.flag_cost).mean() * 1000)


def policy_row(name, y, flagged, balance, costs: CostAssumptions = COSTS) -> dict:
    y, flagged = np.asarray(y), np.asarray(flagged, dtype=bool)
    return {
        "policy": name,
        "flagged_pct": 100 * flagged.mean(),
        "defaults_caught_pct": 100 * flagged[y == 1].mean(),
        "precision_pct": 100 * y[flagged].mean() if flagged.any() else np.nan,
        "net_benefit_per_1000": net_benefit(y, flagged, balance, costs),
    }


def compare_policies(train, y_train, test, y, p_boost, p_logit, costs: CostAssumptions = COSTS):
    """Every policy is scored on each test client's real September balance."""
    balance = owed(test)
    late = test["PAY_1"]
    average = float(owed(train)[y_train == 1].mean())  # mean balance of training defaulters
    flat = float(threshold(average, costs))
    per_client = threshold(balance, costs)
    # Benchmark without a model: the training default rate for each September status.
    status = late.clip(upper=3)
    p_status = status.map(y_train.groupby(train["PAY_1"].clip(upper=3)).mean())
    policies = {
        "Balance only, no risk score": y_train.mean() >= per_client,
        "Flag 2+ months late": late >= 2,
        "Flag anyone late": late >= 1,
        "Boosting, one cutoff": p_boost >= flat,
        "Status table, cutoff by balance": p_status >= per_client,
        "Logistic, cutoff by balance": p_logit >= per_client,
        "Boosting, cutoff by balance": p_boost >= per_client,
    }
    table = pd.DataFrame([policy_row(k, y, v, balance, costs) for k, v in policies.items()])
    return table, policies, {"average_defaulter_balance": average, "flat_threshold": flat}


def break_even_save_rate(y, flagged, balance, costs: CostAssumptions = COSTS) -> float:
    """If the flags stay fixed, the lowest true save rate at which the policy still pays for itself."""
    spent = np.asarray(flagged).sum() * costs.flag_cost
    at_risk = (np.asarray(y) * np.asarray(flagged) * balance).sum() * costs.loss_given_default
    return float(spent / at_risk)


def sensitivity(y, p, balance) -> pd.DataFrame:
    """Recompute the cutoffs and the result for each pair of assumptions."""
    rows = []
    for cost in FLAG_COST_GRID:
        for save in SAVE_RATE_GRID:
            c = CostAssumptions(cost, COSTS.loss_given_default, save)
            row = policy_row("", y, p >= threshold(balance, c), balance, c)
            row.pop("policy")
            rows.append({"flag_cost": cost, "save_rate": save, **row})
    return pd.DataFrame(rows)
