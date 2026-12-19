"""Build a portable scouting website. Analytics stay in SQL and pandas."""

import argparse
import base64
import json
import webbrowser
from pathlib import Path

import pandas as pd

from bluescout import ROOT
from bluescout.analytics import MIN_PEER, score, totals
from bluescout.lineups import COVER_WEIGHT, FORMATIONS, PITCH_ROLES, position_fits
from bluescout.profiles import METRICS, PERCENT, PROFILES, SPECIALISTS
from bluescout.validate_roles import stability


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
