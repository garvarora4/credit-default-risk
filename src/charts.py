"""Charts. One message per chart, stated in the title."""
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap

from .config import COSTS, FIGURES

BLUE, ORANGE, AQUA = "#257de0", "#f47230", "#00b894"
INK, MUTED, GRID, AXIS, PALE = "#191919", "#666666", "#e7e7e7", "#c2c2c2", "#b9c0c8"
BLUES = LinearSegmentedColormap.from_list("blues", ["#cce3fd", "#6aabf1", "#257de0", "#0e3d7e"])

plt.rcParams.update({
    "font.family": "sans-serif", "font.size": 11, "text.color": INK, "axes.labelcolor": MUTED,
    "xtick.color": MUTED, "ytick.color": MUTED, "axes.edgecolor": AXIS, "axes.spines.top": False,
    "axes.spines.right": False, "axes.axisbelow": True, "grid.color": GRID, "grid.linewidth": 0.8,
    "figure.facecolor": "white", "savefig.facecolor": "white",
})


def _titles(fig, title, subtitle):
    """Title block with fixed spacing in inches, then fit the plot below it."""
    h = fig.get_figheight()
    fig.text(0.02, 1 - 0.12 / h, title, ha="left", va="top", fontsize=14, fontweight="bold")
    fig.text(0.02, 1 - 0.44 / h, subtitle, ha="left", va="top", fontsize=10.5, color=MUTED)
    lines = subtitle.count("\n") + 1
    fig.tight_layout(rect=(0, 0, 1, 1 - (0.55 + 0.2 * lines) / h))


def _hbar(ax, labels, values, colors, fmt):
    ax.barh(labels, values, height=0.5, color=colors)
    for i, v in enumerate(values):
        ax.annotate(fmt(v), (v, i), xytext=(6, 0), textcoords="offset points", va="center", color=INK,
                    bbox={"facecolor": "white", "edgecolor": "none", "pad": 2})
    ax.invert_yaxis()
    ax.spines["bottom"].set_visible(False)
    ax.tick_params(length=0)
    ax.set_xticks([])
    ax.set_yticks(range(len(labels)), labels, color=INK)
    ax.margins(x=0.12)


def default_by_status(raw):
    """Uses all 30,000 raw rows, so it matches the first SQL query."""
    target = raw["default.payment.next.month"]
    rate = 100 * target.groupby(raw["PAY_0"].clip(-2, 2)).mean()
    labels = ["No card use", "Paid in full", "Revolving", "1 month late", "2+ months late"]
    fig, ax = plt.subplots(figsize=(8.5, 4.2))
    _hbar(ax, labels, rate.to_list(), [PALE] * 3 + [BLUE] * 2, lambda v: f"{v:.1f}%")
    mean = 100 * target.mean()
    ax.axvline(mean, color=MUTED, lw=1.5, ls=(0, (6, 4)), zorder=0)
    ax.annotate(f"All clients {mean:.1f}%", (mean, -0.45), xytext=(6, 0), textcoords="offset points",
                color=MUTED, va="center", fontsize=10)
    _titles(fig, "Being two months late is the clearest warning sign",
            "Default rate in October 2005, by repayment status in September")
    return fig


def calibration(tables):
    fig, ax = plt.subplots(figsize=(7, 5.6))
    ax.plot([0, 80], [0, 80], color=MUTED, lw=1.5, ls=(0, (6, 4)))
    ax.annotate("Perfect calibration", (50, 50), xytext=(8, -14), textcoords="offset points", color=MUTED, fontsize=10)
    for (name, t), color, marker in zip(tables.items(), [ORANGE, BLUE], ["s", "o"]):
        ax.plot(100 * t["predicted"], 100 * t["observed"], color=color, lw=2, marker=marker, ms=8,
                mec="white", mew=1.5, label=name)
    ax.set(xlabel="Mean predicted default risk (%)", ylabel="Observed default rate (%)", xlim=(0, 80), ylim=(0, 80))
    ax.grid(True)
    ax.legend(frameon=False, loc="upper left", labelcolor=INK)
    _titles(fig, "Predicted risk is close to the observed default rate",
            "Test clients in ten equal groups, sorted by predicted risk")
    return fig


def policy_value(policies):
    t = policies.sort_values("net_benefit_per_1000", ascending=False)
    colors = [BLUE if "balance" in p.lower() else PALE for p in t["policy"]]
    fig, ax = plt.subplots(figsize=(8.8, 4.8))
    _hbar(ax, t["policy"].to_list(), (t["net_benefit_per_1000"] / 1000).to_list(), colors, lambda v: f"{v:,.0f}K")
    _titles(fig, "Policies that use the balance earn the most",
            "Net benefit on test clients, NT$ per 1,000 clients, compared with doing nothing.\n"
            "Blue policies use each client's balance. Costs are my assumptions.")
    return fig


def sensitivity(table):
    grid = table.pivot(index="flag_cost", columns="save_rate", values="net_benefit_per_1000") / 1000
    share = table.pivot(index="flag_cost", columns="save_rate", values="flagged_pct")
    fig, ax = plt.subplots(figsize=(7.4, 4.9))
    ax.imshow(grid, cmap=BLUES, aspect="auto", vmin=0)
    for i in range(grid.shape[0]):
        for j in range(grid.shape[1]):
            v = grid.iloc[i, j]
            ink = "white" if v > 0.6 * grid.to_numpy().max() else INK
            ax.text(j, i, f"{v:,.0f}K\n{share.iloc[i, j]:.0f}% flagged", ha="center", va="center", color=ink)
    ax.set_xticks(range(3), [f"{100 * c:.0f}%" for c in grid.columns])
    ax.set_yticks(range(3), [f"{c:,.0f}" for c in grid.index])
    ax.set(xlabel="Share of losses avoided when a defaulter is flagged", ylabel="Cost per flagged client (NT$)")
    ax.set_xticks([0.5, 1.5], minor=True)
    ax.set_yticks([0.5, 1.5], minor=True)
    ax.grid(which="minor", color="white", lw=3)
    ax.tick_params(which="both", length=0)
    for s in ax.spines.values():
        s.set_visible(False)
    _titles(fig, "The value depends heavily on how well early action works",
            "Net benefit, NT$ per 1,000 test clients. "
            f"Base case: {COSTS.flag_cost:,.0f} and {100 * COSTS.save_rate:.0f}%.")
    return fig


def fairness(without, with_):
    t = without[without["attribute"].isin(["Sex", "Age"])]
    d = with_.loc[t.index]
    labels = t["group"].to_list()
    fig, ax = plt.subplots(figsize=(8.5, 4.9))
    y = [0, 1, 2.6, 3.6, 4.6, 5.6]  # a gap between sex and age
    for yi, a, b in zip(y, t["flagged_pct"], d["flagged_pct"]):
        ax.plot([a, b], [yi, yi], color=AXIS, lw=2, zorder=1)
    ax.scatter(t["flagged_pct"], y, s=95, color=BLUE, edgecolor="white", lw=1.5, zorder=3, label="Without personal attributes")
    ax.scatter(d["flagged_pct"], y, s=95, color=ORANGE, marker="s", edgecolor="white", lw=1.5, zorder=2, label="With personal attributes")
    ax.set_yticks(y, labels, color=INK)
    ax.invert_yaxis()
    ax.set(xlabel="Clients flagged (%)", xlim=(0, 30))
    ax.grid(axis="x")
    ax.tick_params(length=0)
    ax.legend(frameon=False, loc="lower left", labelcolor=INK)
    _titles(fig, "Removing personal attributes barely changes flag rates", "Share of test clients flagged by the balance-based policy, by sex and age")
    return fig


def build_all(r) -> dict:
    return {
        "01_default_by_status": default_by_status(r["raw"]),
        "02_calibration": calibration(r["calibration"]),
        "03_policy_value": policy_value(r["policies"]),
        "04_cost_sensitivity": sensitivity(r["sensitivity"]),
        "05_fairness": fairness(r["groups"], r["groups_demo"]),
    }


def save_all(r):
    for name, fig in build_all(r).items():
        fig.savefig(FIGURES / f"{name}.png", dpi=160)
        plt.close(fig)
