"""Paths, seeds and the cost assumptions."""
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_CSV = ROOT / "data" / "UCI_Credit_Card.csv"
FIGURES = ROOT / "figures"
OUTPUTS = ROOT / "outputs"
SEED = 42
TEST_SIZE = 0.20


@dataclass(frozen=True)
class CostAssumptions:
    """My assumptions. None of these come from the dataset.

    flag_cost: NT$ spent on each flagged client (staff time, plus some lost goodwill).
    loss_given_default: share of the balance the bank loses when a client defaults.
    save_rate: share of flagged defaulters whose loss is avoided by acting early.
    """

    flag_cost: float = 1500
    loss_given_default: float = 0.70
    save_rate: float = 0.20


COSTS = CostAssumptions()
FLAG_COST_GRID = [750, 1500, 3000]
SAVE_RATE_GRID = [0.10, 0.20, 0.30]
