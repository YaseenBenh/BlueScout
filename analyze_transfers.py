"""Can a left back and a center back beat the best single left back for the same money?"""

import argparse
import json
import math
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.optimize import linear_sum_assignment

from bluescout import ROOT
from bluescout.analytics import score, totals
from bluescout.lineups import FORMATIONS, position_fits

SLOTS = " ".join(FORMATIONS["4-3-3"]).split()


def xi_fit(matrix):
    """Optimize eleven slots. Each row is one player and each column one slot."""
    players, slots = linear_sum_assignment(matrix, maximize=True)
    return round(float(matrix[players, slots].sum()) / len(SLOTS), 1)


def compare_plans(frame, fits, market, club, season, budget_m, min_minutes):
    """Screen left backs first, then cap both strategies at the leader's estimate."""
    if not math.isfinite(budget_m) or budget_m < 0 or min_minutes < 0:
        raise ValueError("Use a nonnegative budget and minutes threshold.")
    roster = frame[frame.season == season]
    own = roster.index[roster.club == club]
    if own.empty:
        raise ValueError(f"No squad for {club} in {season}/{str(season + 1)[-2:]}.")
    rate = market["rates"][str(season)]["GBP"]
    eligible = roster[
        roster.club.ne(club)
        & roster.mins.ge(min_minutes)
        & roster.price_age.between(0, market["maxDays"])
        & roster.eur.gt(0)
        & roster.eur.lt(market["longShot"])
        & (roster.eur * rate <= budget_m * 1e6 + 1e-6)
    ]

    # An improvised starter can cover a gap. A signing must have a direct rating.
    def candidates(slot):
        return [
            i for i in eligible.index if fits[i].get(slot) and fits[i][slot][1] == slot
        ]

    left = candidates("LB")
    center = candidates("CB")
    if not left:
        raise ValueError("No eligible left backs. Check the budget and playing time.")
    cost = frame.eur.to_dict()
    leader = min(left, key=lambda i: (-fits[i]["LB"][0], cost[i], i))
    ceiling = cost[leader]

    matrix = np.array([[(row.get(slot) or (0,))[0] for slot in SLOTS] for row in fits])
    base = xi_fit(matrix[own])
    names = frame.name.to_dict()
    plans = []

    def evaluate(lb, cb=None):
        additions = [lb] if cb is None else [lb, cb]
        value = sum(cost[i] for i in additions)
        fit = xi_fit(matrix[[*own, *additions]])
        plans.append(
            {
                "left_back": names[lb],
                "center_back": names[cb] if cb is not None else None,
                "cost_gbp": round(value * rate, 2),
                "xi_fit": fit,
                "gain": round(fit - base, 1),
                "benchmark": lb == leader and cb is None,
            }
        )

    # A player may qualify on both lists. Evaluate each distinct roster only once.
    seen = set()
    for lb in left:
        if cost[lb] > ceiling:
            continue
        evaluate(lb)
        for cb in center:
            pair = tuple(sorted((lb, cb)))
            if lb == cb or cost[lb] + cost[cb] > ceiling or pair in seen:
                continue
            seen.add(pair)
            evaluate(lb, cb)

    results = pd.DataFrame(plans).sort_values(
        ["xi_fit", "cost_gbp", "left_back", "center_back"],
        ascending=[False, True, True, True],
        ignore_index=True,
    )
    return base, len(left), results


def best_by_spend(plans):
    """Keep only points where a higher spending limit unlocks a higher XI fit."""
    best = plans.groupby("cost_gbp").xi_fit.max().cummax()
    return best[best.ne(best.shift())]


def plot_results(plans, base, args):
    """Create a step chart. Intermediate budgets can only buy a whole player."""
    import matplotlib.pyplot as plt
    from matplotlib.ticker import MaxNLocator, StrMethodFormatter

    fig, ax = plt.subplots(figsize=(10.2, 4.5))
    fig.subplots_adjust(left=0.093, bottom=0.195, top=0.77, right=0.93)
    limit = plans.cost_gbp.max() / 1e6
    colors = ("#1752cf", "#067863")
    strategies = [
        (plans[plans.center_back.isna()], "Left back only"),
        (plans[plans.center_back.notna()], "Left back + center back"),
    ]
    for (subset, label), color in zip(strategies, colors):
        if subset.empty:
            continue
        best = best_by_spend(subset)
        x = best.index.to_numpy() / 1e6
        ax.step(
            np.append(x, limit),
            np.append(best.values, best.iloc[-1]),
            where="post",
            color=color,
            label=label,
            linewidth=2.6,
        )
        ax.scatter(x, best, color=color, s=32, zorder=3)
    ax.axhline(base, color="#77859b", dashes=(4, 4), linewidth=1.2)
    ax.annotate(
        f"Current XI   {base:.1f}",
        (0, base),
        xytext=(4, 6),
        textcoords="offset points",
        color="#536880",
        fontsize=10,
    )
    tops = [part.xi_fit.max() for part, _ in strategies]
    spread = plans.xi_fit.max() - base
    if abs(tops[0] - tops[1]) > 0.10 * spread:
        for value, color in zip(tops, colors):
            ax.annotate(
                f"{value:.1f}",
                (limit, value),
                xytext=(8, 0),
                textcoords="offset points",
                color=color,
                va="center",
                weight="bold",
            )
    ax.set_xlim(0, limit * 1.015)
    ax.margins(y=0.14)
    ax.spines[:].set_visible(False)
    ax.set_axisbelow(True)
    ax.grid(axis="y", color="#e6ebf3")
    ax.tick_params(length=0, colors="#3f5470", pad=7)
    ax.xaxis.set_major_locator(MaxNLocator(8))
    ax.yaxis.set_major_locator(MaxNLocator(6))
    ax.xaxis.set_major_formatter(StrMethodFormatter("£{x:g}m"))
    ax.set_xlabel("Maximum estimated spend", color="#3f5470", labelpad=8)
    ax.set_ylabel("Starting XI fit out of 100", color="#3f5470", labelpad=10)
    ax.set_title(
        f"{args.club}   /   Best lineup at each spending limit",
        loc="left",
        fontsize=16,
        weight="bold",
        color="#10243f",
        pad=38,
    )
    ax.legend(
        loc="lower left",
        bbox_to_anchor=(0, 1.01),
        frameon=False,
        ncol=2,
        borderaxespad=0,
        labelcolor="#152e4c",
    )
    fig.savefig(args.chart, dpi=144, facecolor="white")
    plt.close(fig)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--club", default="Chelsea")
    parser.add_argument("--season", type=int, default=2026, help="Season start year")
    parser.add_argument(
        "--budget", type=float, default=50, help="Study budget in GBP millions"
    )
    parser.add_argument("--min-minutes", type=int, default=450)
    parser.add_argument(
        "--csv", type=Path, help="Save all evaluated plans for private analysis"
    )
    parser.add_argument(
        "--chart", type=Path, help="Save a chart as PNG (requires matplotlib)"
    )
    args = parser.parse_args()

    market = json.loads((ROOT / "data" / "market.json").read_text())
    if str(args.season) not in market["rates"]:
        parser.error("Choose a season start year in " + ", ".join(market["rates"]))
    if args.chart and args.chart.suffix.lower() != ".png":
        parser.error("Use a .png filename for the chart")
    if args.csv and args.csv.suffix.lower() != ".csv":
        parser.error("Use a .csv filename for the results")
    frame, _ = totals(ROOT / "data")
    frame = frame[frame.season == args.season].reset_index(drop=True)
    fits = position_fits(frame, score(frame, vectors=False))
    try:
        base, count, plans = compare_plans(
            frame, fits, market, args.club, args.season, args.budget, args.min_minutes
        )
    except ValueError as exc:
        parser.error(str(exc))

    print(
        f"{args.club} | {args.season}/{(args.season+1)%100:02} | 4-3-3 | Starting XI fit {base:.1f}"
    )
    print(
        f"Screened {count} left backs with {args.min_minutes}+ minutes under GBP {args.budget:g}m."
    )
    leader = plans[plans.benchmark].iloc[0]
    print(
        f"Comparison cap = top left back's estimate of GBP {leader.cost_gbp/1e6:.2f}m."
    )
    pairs = plans[plans.center_back.notna()]
    print(
        f"Evaluated {len(plans) - len(pairs):,} singles and {len(pairs):,} distinct pairs."
    )
    better = pairs.xi_fit.gt(leader.xi_fit).sum()
    print(f"Pairs above the single-player benchmark: {better:,}")
    cheaper = plans[plans.center_back.isna() & plans.cost_gbp.lt(leader.cost_gbp)]
    for label, subset in [
        ("Top left back", plans[plans.benchmark]),
        ("Lower-cost single", cheaper),
        ("Best pair", pairs),
    ]:
        if subset.empty:
            print(f"{label}: no qualifying plan")
            continue
        choice = subset.iloc[0]
        names = choice.left_back
        if pd.notna(choice.center_back):
            names += " + " + choice.center_back
        print(
            f"{label}: {names} | GBP {choice.cost_gbp/1e6:.2f}m "
            f"| XI {choice.xi_fit:.1f} ({choice.gain:+.1f})"
        )
    if args.csv:
        plans.to_csv(args.csv, index=False, encoding="utf-8-sig")
    if args.chart:
        plot_results(plans, base, args)
    print("Prices are estimates. XI fit measures positional coverage, not future wins.")


if __name__ == "__main__":
    main()
