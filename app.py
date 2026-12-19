"""Build a portable scouting website. Analytics stay in SQL and pandas."""

import argparse
import base64
import json
import sqlite3
import webbrowser
from pathlib import Path

import numpy as np
import pandas as pd
from lineups import COVER_WEIGHT, FORMATIONS, PITCH_ROLES, position_fits
from profiles import METRICS, PROFILES, PERCENT, SPECIALISTS
from usage import starting_evidence
from validate_roles import stability

ROOT = Path(__file__).resolve().parent
MIN_PEER = 270


def totals(folder):
    games = pd.read_csv(folder / "appearances.csv.gz")
    expected = pd.read_csv(folder / "expected.csv.gz")
    players = pd.read_csv(folder / "players.csv", dtype=str)
    market = pd.read_csv(folder / "recruitment.csv.gz", dtype={"tm": str})
    if market.duplicated(["season", "player_id"]).any() or market.price_age.lt(0).any():
        raise ValueError("Duplicate recruitment rows or future price")
    if (
        games.duplicated(["match_id", "player_id"]).any()
        or players.player_id.duplicated().any()
    ):
        raise ValueError("Duplicate match or profile")
    keys = ["season", "competition", "player_id", "team_id"]
    teams = games[keys].drop_duplicates()
    aligned = teams.merge(
        expected[keys], on=keys, how="outer", indicator=True, validate="1:1"
    )
    if (
        not aligned["_merge"].eq("both").all()
        or expected[["npxg", "xa"]].isna().any().any()
    ):
        raise ValueError("Missing or duplicated expected metrics")
    db = sqlite3.connect(":memory:")
    try:
        for name, frame in [
            ("games", games),
            ("recruitment", market),
            ("players", players),
            ("expected", expected),
        ]:
            frame.to_sql(name, db, index=False, chunksize=2000)
        frame = pd.read_sql_query((ROOT / "scouting.sql").read_text(), db)
    finally:
        db.close()
    if (
        frame.mins.sum() != games.minsPlayed.sum()
        or frame.goals.sum() != games.goals.sum()
    ):
        raise ValueError("The query changed player totals")
    # A secondary starting slot needs at least 20% of starts. Sub appearances
    # contribute to rates, not to the starting-position inference.
    group = ["season", "player_id"]
    slots = (
        games.dropna(subset=["slot"])
        .groupby(group + ["slot"])
        .size()
        .rename("n")
        .reset_index()
    )
    slots = slots[slots.n >= 0.2 * slots.groupby(group).n.transform("sum")].sort_values(
        "n", ascending=False
    )
    positions = slots.groupby(group).slot.agg(" ".join)
    frame = frame.join(positions, on=group).join(starting_evidence(games), on=group)
    frame["slot"] = frame.slot.fillna(frame.listed).fillna("")
    recent = games.sort_values("match_date").groupby(group).tail(5)
    frame = frame.join(
        recent.groupby(group).minsPlayed.agg(list).rename("last"), on=group
    )
    coverage = (
        games.groupby(["season", "competition"])
        .agg(
            matches=("match_id", "nunique"),
            date=("match_date", "max"),
            clubs=("team_id", "nunique"),
        )
        .reset_index()
    )
    as_of = pd.to_datetime(frame.season.map(coverage.groupby("season").date.max()))
    birth = pd.to_datetime(frame.pop("dob"), errors="coerce")
    frame["age"] = (
        as_of.dt.year
        - birth.dt.year
        - (as_of.dt.strftime("%m%d") < birth.dt.strftime("%m%d"))
    ).astype("Int64")
    for col in METRICS:
        if col not in PERCENT:
            frame[col] = 90 * frame[col] / frame.mins
    frame.attrs["reported_shapes"] = "team_formation" in games
    return frame, coverage


def fingerprints(pct, weights):
    """Normalize the five weighted features once for in-browser cosine similarity."""
    values = pct[weights.index].to_numpy(dtype=float)
    valid = np.isfinite(values).sum(axis=1) >= 4
    weighted = np.nan_to_num(values, nan=50.0) * np.sqrt(weights.to_numpy())
    norms = np.linalg.norm(weighted, axis=1)
    valid &= norms > 0
    try:
        from sklearn.preprocessing import normalize
    except ImportError:
        # Existing installations may have only pandas and its NumPy dependency.
        unit = weighted / np.where(norms > 0, norms, 1)[:, None]
    else:
        unit = normalize(weighted, norm="l2")
    return {
        str(idx): row
        for idx, row, ok in zip(pct.index, unit.round(6).tolist(), valid)
        if ok
    }


def score(frame, profiles=PROFILES, *, vectors=True):
    # Same reference population regardless of age, team and league filters.
    output = {}
    for name, spec in profiles.items():
        eligible = frame.slot.str.split().apply(
            lambda slots: bool(set(slots) & set(spec["slots"]))
        )
        if name == "Inverted Winger":
            eligible &= (
                frame.slot.str.split().apply(lambda slots: "LW" in slots)
                & frame.foot.eq("right")
            ) | (
                frame.slot.str.split().apply(lambda slots: "RW" in slots)
                & frame.foot.eq("left")
            )
        weights = pd.Series(spec["weights"]) / 100
        for year, group in frame[eligible].groupby("season"):
            sample = group.loc[group.mins >= MIN_PEER, spec["screen"]]
            # Average tied ranks. The lowest and highest unique values score 0 and 100.
            pct = (
                100
                * (sample.rank(method="average") - 1)
                / (sample.count() - 1).replace(0, float("nan"))
            )
            # Errors are a ceiling. Rank by the share with strictly fewer errors,
            # so every zero qualifies for a 2nd-percentile maximum, even with ties.
            if "errors" in sample:
                pct["errors"] = (
                    100 * (sample.errors.rank(method="min") - 1) / len(sample)
                )
            fit = pct[weights.index].fillna(50).dot(weights)
            result = pct.round(2)
            result.insert(0, "fit", fit.round(1))
            result = result.reindex(group.index)
            output.setdefault(str(year), {})[name] = {
                "peers": len(sample),
                "vectors": fingerprints(pct, weights) if vectors else {},
                "rows": json.loads(result.reset_index().to_json(orient="values")),
            }
    return output


def build(folder=ROOT / "data"):
    frame, coverage = totals(folder)
    roles = score(frame)
    extra = score(frame, SPECIALISTS, vectors=False)
    combined = {y: {**spec, **extra.get(y, {})} for y, spec in roles.items()}
    for year, name, count, rho in stability(frame, combined).dropna().itertuples(index=False):
        combined[str(year)][name]["stability"] = {"n": count, "rho": round(rho, 3)}
    countries = (
        pd.read_csv(folder / "countries.csv", dtype=str).set_index("player_id").country
    )
    frame["country"] = frame.player_id.map(countries)
    assets = ROOT / "web" / "assets"
    data = {
        "leagueMarks": json.loads((assets / "leagues.json").read_text(encoding="utf-8")),
        "flags": json.loads((assets / "flags.json").read_text(encoding="utf-8")),
        "market": json.loads((folder / "market.json").read_text(encoding="utf-8")),
        "crests": json.loads(
            (ROOT / "web" / "crests.json").read_text(encoding="utf-8")
        ),
        "profiles": PROFILES,
        "specialists": SPECIALISTS,
        "extraRanks": extra,
        "metrics": METRICS,
        "percent": PERCENT,
        "minimum": MIN_PEER,
        "reportedShapes": frame.attrs["reported_shapes"],
        "coverage": json.loads(coverage.to_json(orient="records")),
        "headers": list(frame.columns),
        "players": json.loads(frame.to_json(orient="values", double_precision=3)),
        "roles": roles,
        "formations": FORMATIONS,
        "pitchRoles": PITCH_ROLES,
        "coverWeight": COVER_WEIGHT,
        "pitchFits": position_fits(frame, roles),
    }
    return data


def render(data, dest):
    web = ROOT / "web"
    page = (web / "index.html").read_text(encoding="utf-8")
    content = json.dumps(
        data, ensure_ascii=False, separators=(",", ":"), allow_nan=False
    ).replace("<", "\\u003c")

    def bundle(names):
        return "\n".join((web / name).read_text(encoding="utf-8") for name in names)

    assets = web / "assets"
    font = base64.b64encode((assets / "inter.woff2").read_bytes()).decode("ascii")
    credits = "\n".join(
        (assets / f).read_text(encoding="utf-8")
        for f in ("inter-LICENSE.txt", "flags-LICENSE.txt")
    )
    page = page.replace("/*CREDITS*/", credits)
    dest.write_text(
        page.replace(
            "/*STYLE*/",
            bundle(["style.css", "recruitment.css", "studio.css", "scouting.css"]).replace(
                "INTER_WOFF", font
            ),
        )
        .replace(
            "/*SCRIPT*/",
            bundle(
                [
                    "ui.js",
                    "graph.js",
                    "brief.js",
                    "planner.js",
                    "squad.js",
                    "tactics.js",
                    "insights.js",
                    "report.js",
                    "menus.js",
                    "profile.js",
                ]
            )
            + "\nrender();",
        )
        .replace("/*DATA*/", content),
        encoding="utf-8",
    )
    print("Dashboard created:", dest)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--no-open", action="store_true")
    parser.add_argument("--data", type=Path, default=ROOT / "data")
    args = parser.parse_args()
    path = ROOT / "BlueScout.html"
    render(build(args.data), path)
    if not args.no_open:
        webbrowser.open(path.as_uri())
