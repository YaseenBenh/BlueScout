"""Build a small, dated recruitment snapshot aligned with the bundled player matches."""

import argparse
import json
from pathlib import Path
from xml.etree import ElementTree

import pandas as pd
import pyarrow.parquet as pq

from . import ROOT
from .prepare import LEAGUES, SEASONS, URLS, fetch

EXTRA_SOURCES = {
    "stats": URLS["stats"],
    "play.gz": URLS["play.gz"],
    "people.csv": URLS["people.csv"],
    "player_valuations.csv.gz": URLS["play.gz"].replace(
        "players.", "player_valuations."
    ),
    "fx.xml": "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.xml",
}


def transfer_ids(players, people):
    """Use only one-to-one provider bridges. Never infer identity from names."""
    keys = {
        "player_id": "key_opta",
        "numeric": "key_opta_numeric",
        "fotmob": "key_fotmob",
        "sofascore": "key_sofascore",
    }
    ref = people.dropna(subset=["key_transfermarkt"])
    lookups = {}
    for column, provider in keys.items():
        bridge = ref.dropna(subset=[provider]).drop_duplicates(provider, keep=False)
        bridge = bridge.set_index(provider)
        target = players[column].map(bridge.key_transfermarkt)
        dob = players[column].map(bridge.date_of_birth)
        conflict = players.dob.notna() & dob.notna() & players.dob.ne(dob.str[:10])
        lookups[column] = target.mask(conflict)
    matches = pd.DataFrame(lookups)
    selected = matches.bfill(axis=1).iloc[:, 0].where(matches.nunique(axis=1) == 1)
    return selected.mask(selected.duplicated(keep=False))


def valuations(rows, archive):
    """Last published value on/before each cutoff. Keep older prices visible but flagged."""
    archive = archive.rename(
        columns={"player_id": "tm", "date": "priced", "market_value_in_eur": "eur"}
    )
    archive["priced"] = pd.to_datetime(archive.priced)
    archive = archive.drop_duplicates(["tm", "priced"], keep=False)
    joined = pd.merge_asof(
        rows.sort_values("cutoff"),
        archive.sort_values("priced"),
        left_on="cutoff",
        right_on="priced",
        by="tm",
        direction="backward",
    )
    joined["eur"] = joined.eur.where(joined.eur.gt(0)).astype("Int64")
    joined["price_age"] = (joined.cutoff - joined.priced).dt.days.astype("Int64")
    return joined


def rates(path, cutoffs):
    days = {}
    for day in ElementTree.parse(path).iter():
        if "time" in day.attrib:
            daily = {
                r.get("currency"): float(r.get("rate"))
                for r in day
                if r.get("currency") in ("USD", "GBP")
            }
            if len(daily) == 2:
                days[day.get("time")] = dict(EUR=1, **daily)
    result = {}
    for year, end in cutoffs.items():
        asof = max(d for d in days if d <= end)
        result[int(year)] = {"date": asof, **days[asof]}
    return result


def nationalities(cache, player, people):
    """Recorded citizenship first. Use the original Opta ID for missing profiles."""
    tm = (
        pd.read_csv(
            cache / "play.gz",
            compression="gzip",
            dtype=str,
            usecols=["player_id", "country_of_citizenship"],
        )
        .drop_duplicates("player_id", keep=False)
        .set_index("player_id")
    )
    ref = (
        people.dropna(subset=["key_opta"])
        .drop_duplicates("key_opta", keep=False)
        .set_index("key_opta")
    )
    country = player.tm.map(tm.country_of_citizenship)
    born = player.player_id.map(ref.date_of_birth).str[:10]
    consistent = player.dob.isna() | born.isna() | player.dob.eq(born)
    other = player.player_id.map(ref.nationality).where(consistent)
    return pd.DataFrame(
        {"player_id": player.player_id, "country": country.fillna(other)}
    ).dropna()


def enrich(cache, folder):
    games = pd.read_csv(
        folder / "appearances.csv.gz",
        usecols=[
            "player_id",
            "season",
            "match_id",
            "match_date",
            "team_id",
            "team_name",
            "minsPlayed",
        ],
    )
    player = pd.read_csv(folder / "players.csv", dtype=str)
    people = pd.read_csv(
        cache / "people.csv",
        dtype=str,
        usecols=[
            "nationality",
            "date_of_birth",
            "key_transfermarkt",
            "key_opta",
            "key_fotmob",
            "key_sofascore",
            "key_opta_numeric",
        ],
    )
    player["tm"] = transfer_ids(player, people)
    nation = nationalities(cache, player, people)
    raw = pq.read_table(
        cache / "stats",
        columns=["match_id", "player_id", "minsPlayed", "errorLeadToGoal"],
        filters=[("competition", "in", list(LEAGUES)), ("season", "in", SEASONS)],
    ).to_pandas()
    matched = games.merge(raw, how="left", on=["match_id", "player_id"], validate="1:1")
    if not matched.minsPlayed_x.eq(matched.minsPlayed_y).all():
        raise ValueError(
            "Pannadata dates or minutes changed. Rebuild both snapshots together."
        )
    # This is a sparse event count. Absent events on a matched appearance count as zero.
    matched["errors"] = matched.errorLeadToGoal.fillna(0).astype(int)
    stats = matched.groupby(["season", "player_id"], as_index=False).agg(
        errors=("errors", "sum"), verified_mins=("minsPlayed_x", "sum")
    )
    cutoff = games.groupby("season").match_date.max()
    stats["cutoff"] = pd.to_datetime(stats.season.map(cutoff))
    stats = stats.merge(player[["player_id", "tm"]], how="left", validate="m:1")
    archive = pd.read_csv(
        cache / "player_valuations.csv.gz",
        dtype={"player_id": str},
        usecols=["player_id", "date", "market_value_in_eur"],
    )
    prices = valuations(stats, archive)
    meta = {
        "rates": rates(cache / "fx.xml", cutoff),
        "lastPrice": archive.date.max(),
        "maxDays": 365,
        "longShot": 100_000_000,
    }
    out = prices.drop(columns="cutoff").sort_values(["season", "player_id"])
    nation.to_csv(folder / "countries.csv", index=False)
    out.to_csv(
        folder / "recruitment.csv.gz",
        index=False,
        compression={"method": "gzip", "mtime": 0},
    )
    (folder / "market.json").write_text(
        json.dumps(meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    print(
        "Prices within a year",
        out.price_age.le(365).groupby(out.season).sum().to_dict(),
    )
    print("Currencies", meta["rates"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--cache", type=Path, default=ROOT / "raw")
    parser.add_argument("--data", type=Path, default=ROOT / "new_data")
    args = parser.parse_args()
    fetch(args.cache, EXTRA_SOURCES)
    enrich(args.cache, args.data)
