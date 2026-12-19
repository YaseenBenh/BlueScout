"""Measure year-to-year rank stability in returning players. Run from the repo root."""

import pandas as pd


def stability(frame, groups, min_minutes=900):
    """Spearman correlation by role in consecutive seasons with sufficient minutes."""
    rows = []
    for year, by_role in groups.items():
        for role, info in by_role.items():
            for index, fit, *stats in info["rows"]:
                if fit is None or frame.at[index, "mins"] < min_minutes:
                    continue
                if sum(v is not None for v in stats[:5]) < 4:
                    continue
                rows.append((int(year), role, frame.at[index, "player_id"], fit))
    records = pd.DataFrame(rows, columns=["season", "role", "player_id", "fit"])
    earlier = records.assign(season=records.season + 1).rename(columns={"fit": "prior"})
    pairs = records.merge(earlier, on=["season", "role", "player_id"], validate="1:1")
    results = []
    for (year, role), sample in pairs.groupby(["season", "role"]):
        if len(sample) < 20:
            continue
        # Pearson on average ranks yields Spearman's rho, with ties.
        rho = sample.prior.rank().corr(sample.fit.rank())
        results.append((year, role, len(sample), rho))
    return pd.DataFrame(results, columns=["second_season", "role", "players", "rho"])


if __name__ == "__main__":
    from . import ROOT
    from .analytics import score, totals
    from .profiles import PROFILES, SPECIALISTS

    players, _ = totals(ROOT / "data")
    ranks = score(players, {**PROFILES, **SPECIALISTS}, vectors=False)
    table = stability(players, ranks)
    print(table.round(3).to_string(index=False))
    print("\nMedian correlation across roles by second season")
    print(table.groupby("second_season").rho.agg(["count", "median"]).round(3))
