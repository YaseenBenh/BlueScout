"""Reduce the external archives to three seasons. Optional, not needed to open the app."""

import argparse
import os
import shutil
from pathlib import Path
from urllib.error import URLError
from urllib.request import urlopen
import pandas as pd
import pyarrow.parquet as pq

HERE = Path(__file__).resolve().parent
BASE = "https://github.com/peteowen1/pannadata/releases/download/opta-latest/"
URLS = {
    "stats": BASE + "opta_player_stats.parquet",
    "xmet": BASE + "opta_xmetrics.parquet",
    "people.csv": "https://raw.githubusercontent.com/withqwerty/reep/main/data/people.csv",
    "bridges": "https://reep.football/downloads/csv/bridges",
    "play.gz": "https://pub-e682421888d945d684bcae8890b0ec20.r2.dev/data/players.csv.gz",
}
LEAGUES = {
    "EPL": "Premier League",
    "La_Liga": "La Liga",
    "Serie_A": "Serie A",
    "Bundesliga": "Bundesliga",
    "Ligue_1": "Ligue 1",
}
SEASONS = ["2024-2025", "2025-2026", "2026-2027"]
EVENTS = """minsPlayed goals goalAssist attPenGoal totalScoringAtt ontargetScoringAtt attHdTotal
touchesInOppBox accurateLayoffs wonContest totalAttAssist bigChanceCreated accurateCrossNocorner
totalPass accuratePass accurateLongBalls finalThirdEntries ballRecovery interception wonTackle
totalClearance outfielderBlock aerialWon aerialLost duelWon duelLost saves goalsConceded
goodHighClaim accurateKeeperSweeper""".split()


def fetch(cache, sources=URLS):
    cache.mkdir(exist_ok=True, parents=True)
    for name, url in sources.items():
        dest = cache / name
        if dest.exists():
            continue
        print("Downloading", name)
        tmp = dest.with_suffix(".part")
        try:
            with urlopen(url, timeout=180) as src, tmp.open("wb") as out:
                shutil.copyfileobj(src, out)
            os.replace(tmp, dest)
        except (URLError, TimeoutError):
            if name != "bridges":
                raise
            print(
                "Reep bridges unavailable. Using the Reep v0 ID table for this import."
            )


def lineup(row):
    """Map the starting slot, including wide forwards in a front three."""
    pos, side, shape = row
    wide = side in ["Left", "Right"]
    flank = "L" if side.startswith("Left") else "R"
    if pos == "Goalkeeper":
        return "GK"
    if pos == "Defender":
        return flank + "B" if wide else "CB"
    if pos == "Wing Back" or (wide and shape.startswith("3") and pos == "Midfielder"):
        return flank + "WB"
    if pos == "Defensive Midfielder":
        return "DM"
    if pos == "Midfielder":
        return flank + "W" if wide else "CM"
    if pos == "Attacking Midfielder":
        return flank + "W" if wide else "AM"
    if pos == "Striker":
        if wide or (shape in ["433", "343", "343d"] and side != "Centre"):
            return flank + "W"
        return "ST"
    return ""


def current_ids(cache, wanted):
    # Keep only unambiguous ID bridges. No fuzzy name joins.
    chunks = pd.read_csv(
        cache / "bridges", compression="gzip", dtype=str, chunksize=250000
    )
    sub = []
    for part in chunks:
        keep = part.entity_type.eq("player") & part.provider.isin(
            ["opta", "fotmob", "sofascore", "transfermarkt"]
        )
        sub.append(part.loc[keep].copy())
    keys = pd.concat(sub)
    keys.loc[keys.namespace.eq("person_numeric"), "provider"] = "numeric"
    keys = keys.drop_duplicates(["reep_id", "provider"], keep=False)
    keys = keys.drop_duplicates(["provider", "external_id"], keep=False)
    ref = keys.pivot(index="reep_id", columns="provider", values="external_id")
    return ref.loc[ref.opta.isin(wanted)].set_index("opta")


def ids(cache, wanted):
    old = pd.read_csv(
        cache / "people.csv",
        dtype=str,
        usecols="key_opta date_of_birth position_detail key_sofascore key_fotmob key_opta_numeric key_transfermarkt".split(),
    )
    old = (
        old.dropna(subset=["key_opta"])
        .drop_duplicates("key_opta", keep=False)
        .set_index("key_opta")
    )
    if (cache / "bridges").exists():
        ref = current_ids(cache, wanted)
        ref = ref.join(old, how="outer").loc[lambda d: d.index.isin(wanted)]
        ref["sofascore"] = ref.sofascore.fillna(ref.key_sofascore)
    else:
        ref = old.loc[old.index.isin(wanted)].copy()
        for name, provider in {
            "fotmob": "key_fotmob",
            "sofascore": "key_sofascore",
            "numeric": "key_opta_numeric",
            "transfermarkt": "key_transfermarkt",
        }.items():
            ref[name] = ref[provider].mask(ref[provider].duplicated(keep=False))
    bio = pd.read_csv(
        cache / "play.gz",
        dtype=str,
        usecols=["player_id", "foot", "date_of_birth", "sub_position"],
    )
    ref = ref.join(
        bio.set_index("player_id").rename(
            columns={"date_of_birth": "date_of_birth_tm"}
        ),
        on="transfermarkt",
        validate="m:1",
    )
    ref["dob"] = ref.date_of_birth_tm.fillna(ref.date_of_birth).str[:10]
    codes = {
        "Centre-Back": "CB",
        "Centre-Forward": "ST",
        "Right-Back": "RB",
        "Left-Back": "LB",
        "Goalkeeper": "GK",
        "Right Winger": "RW",
        "Left Winger": "LW",
        "Second Striker": "SS",
        "Central Midfield": "CM",
        "Defensive Midfield": "DM",
        "Attacking Midfield": "AM",
        "Left Midfield": "LW",
        "Right Midfield": "RW",
    }
    ref["listed"] = ref.sub_position.fillna(ref.position_detail).map(codes)
    return ref[["dob", "listed", "foot", "fotmob", "numeric", "sofascore"]]


def build(cache, out):
    filters = [("competition", "in", list(LEAGUES)), ("season", "in", SEASONS)]
    cols = "match_date match_id season competition team_id team_name player_id player_name first_name position position_side team_formation".split()
    matches = pq.read_table(
        cache / "stats", columns=cols + EVENTS, filters=filters, use_threads=False
    ).to_pandas()
    games = matches[matches.minsPlayed.gt(0)].copy()
    assert not games.duplicated(["match_id", "player_id"]).any()
    assert games.groupby(["season", "competition"]).ngroups == len(SEASONS) * len(
        LEAGUES
    )
    games["match_date"] = games.match_date.str[:10]
    games["slot"] = [
        lineup(t)
        for t in zip(games.position, games.position_side, games.team_formation)
    ]
    games[EVENTS] = games[EVENTS].fillna(0).astype(int)
    games = games.sort_values(["match_date", "match_id", "player_id"])
    latest = games.drop_duplicates("player_id", keep="last").set_index("player_id")
    people = ids(cache, latest.index)
    names = latest.player_name.copy()
    # Keep mononyms and known names, expand an initial when possible.
    first = latest.first_name.str.split().str[0]
    expand = names.str.match(r"^.\. ") & first.notna() & (names.str[0] == first.str[0])
    names.loc[expand] = first[expand] + " " + names.loc[expand].str[3:]
    people = names.rename("name").to_frame().join(people, validate="1:1")
    people.index.name = "player_id"
    k = ["season", "competition", "player_id", "team_id"]
    x = pq.read_table(
        cache / "xmet",
        columns=k + ["minutes", "npxg", "xa"],
        filters=filters,
        use_threads=False,
    ).to_pandas()
    # Never attribute a club total to every match. Keep these in a separate table.
    x = (
        games.groupby(k, as_index=False)
        .minsPlayed.sum()
        .merge(x, on=k, how="left", validate="1:1")
    )
    if x.minutes.ne(x.minsPlayed).any() or x[["npxg", "xa"]].isna().any().any():
        raise ValueError(
            "Source totals are out of sync. Try matching releases before rebuilding."
        )
    x = x.drop(columns=["minutes", "minsPlayed"])
    games["team_name"] = games.team_name.replace(
        {
            "AFC Bournemouth": "Bournemouth",
            "Angers SCO": "Angers",
            "Bayer 04 Leverkusen": "Bayer Leverkusen",
        }
    )
    for df in [games, x]:
        df["season"] = df.season.str[:4]
        df["competition"] = df.competition.map(LEAGUES)
    out.mkdir(parents=True, exist_ok=True)
    people.to_csv(out / "players.csv")
    games[k + ["team_name", "match_date", "match_id", "slot", "team_formation"] + EVENTS].to_csv(
        out / "appearances.csv.gz", index=False
    )
    x.to_csv(out / "expected.csv.gz", index=False, float_format="%.6f")
    print(
        games.groupby(["season", "competition"]).agg(
            {"match_date": "max", "match_id": "nunique", "player_id": "nunique"}
        )
    )
    print(people.count())


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--cache", type=Path, default=HERE / "raw")
    parser.add_argument("--output", type=Path, default=HERE / "new_data")
    args = parser.parse_args()
    fetch(args.cache)
    build(args.cache, args.output)
