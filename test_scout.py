"""Run with python -m unittest -v from this directory."""

import json
import unittest
import numpy as np
import pandas as pd
from app import ROOT, MIN_PEER, PROFILES, totals, score, fingerprints
from prepare import lineup
from market import transfer_ids, valuations


class SnapshotTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.frame, cls.coverage = totals(ROOT / "data")
        cls.ranks = score(cls.frame)

    def test_snapshot_counts(self):
        self.assertEqual(len(self.frame), 7742)
        self.assertEqual(self.frame.apps.sum(), 130641)
        self.assertEqual(self.frame.player_id.nunique(), 4133)
        self.assertFalse(self.frame.duplicated(["season", "player_id"]).any())
        current = self.coverage.query("season==2026")
        self.assertEqual(current.matches.sum(), 705)
        self.assertEqual(current.clubs.sum(), 96)
        self.assertEqual(len(self.frame.query("season==2026")), 2343)

    def test_similarity_inputs(self):
        pct = pd.DataFrame(
            [[100, 50, 30, 20, None], [None, 100, None, 20, 60], [0, 0, 0, 0, 0]],
            index=[5, 7, 9],
        )
        weights = pd.Series([0.4, 0.3, 0.1, 0.1, 0.1])
        found = fingerprints(pct, weights)
        self.assertEqual(list(found), ["5"])
        expected = np.sqrt(weights.to_numpy()) * [100, 50, 30, 20, 50]
        np.testing.assert_allclose(
            found["5"], expected / np.linalg.norm(expected), atol=1e-6
        )
        for profiles in self.ranks.values():
            for name, role in profiles.items():
                self.assertEqual(
                    list(PROFILES[name]["weights"]), PROFILES[name]["screen"][:5]
                )
                self.assertTrue(role["vectors"])
                mat = np.array(list(role["vectors"].values()))
                np.testing.assert_allclose(np.linalg.norm(mat, axis=1), 1, atol=2e-6)

    def test_flag_coverage(self):
        records = pd.read_csv(ROOT / "data" / "countries.csv", dtype=str)
        self.assertTrue(records.player_id.is_unique)
        self.assertTrue(set(records.player_id) <= set(self.frame.player_id))
        icons = json.loads(
            (ROOT / "web" / "assets" / "flags.json").read_text(encoding="utf-8")
        )
        self.assertFalse(set(records.country) - icons.keys())

    def test_transfer_totals(self):
        raw = pd.read_csv(ROOT / "data/appearances.csv.gz")
        key = ["season", "player_id"]
        old = raw.groupby(key).agg(
            {
                "team_id": "nunique",
                "minsPlayed": "sum",
                "goals": "sum",
                "attPenGoal": "sum",
            }
        )
        new = self.frame.set_index(key).loc[old.index]
        self.assertTrue(old.team_id.gt(1).any())
        self.assertTrue(new.mins.eq(old.minsPlayed).all())
        self.assertTrue(new.goals.eq(old.goals).all())
        self.assertTrue(
            ((old.goals - old.attPenGoal) * 90 / old.minsPlayed - new.np)
            .abs()
            .lt(1e-6)
            .all()
        )

    def test_all_roles(self):
        self.assertEqual(len(PROFILES), 23)
        for year, groups in self.ranks.items():
            self.assertEqual(set(groups), set(PROFILES))
            for role, spec in groups.items():
                self.assertEqual(len(PROFILES[role]["weights"]), 5)
                self.assertEqual(sum(PROFILES[role]["weights"].values()), 100)
                self.assertGreater(spec["peers"], 1)
                fields = PROFILES[role]["screen"]
                self.assertEqual(fields[:5], list(PROFILES[role]["weights"]))
                self.assertEqual(len(fields), len(set(fields)))
                for i, fit, *ranks in spec["rows"]:
                    self.assertEqual(len(ranks), len(fields))
                    self.assertEqual(self.frame.at[i, "season"], int(year))
                    self.assertEqual(fit is None, self.frame.at[i, "mins"] < MIN_PEER)
                    if fit is not None:
                        self.assertTrue(0 <= fit <= 100)
                        self.assertTrue(all(r is None or 0 <= r <= 100 for r in ranks))

    def test_no_future_leakage_in_score(self):
        prior = self.frame[self.frame.season == 2025]
        self.assertEqual(score(prior)["2025"], self.ranks["2025"])

    def test_keeper_and_inverted_positions(self):
        for i, *_ in self.ranks["2026"]["Goalkeeper"]["rows"]:
            self.assertIn("GK", self.frame.at[i, "slot"].split())
        for i, *_ in self.ranks["2026"]["Inverted Winger"]["rows"]:
            self.assertIn(
                {"left": "RW", "right": "LW"}[self.frame.at[i, "foot"]],
                self.frame.at[i, "slot"].split(),
            )

    def test_errors_have_low_percentiles_for_zero_events(self):
        for season in self.ranks.values():
            rows = season["Goalkeeper"]["rows"]
            idx = PROFILES["Goalkeeper"]["screen"].index("errors")
            ranked = [
                (self.frame.at[i, "errors"], pct[idx])
                for i, fit, *pct in rows
                if fit is not None
            ]
            self.assertTrue(any(rate > 0 for rate, _ in ranked))
            for rate, rank in ranked:
                lower = sum(value < rate for value, _ in ranked)
                self.assertAlmostEqual(rank, 100 * lower / len(ranked), delta=0.0051)
        totals = self.frame.errors * self.frame.mins / 90
        self.assertTrue((totals - self.frame.error_count).abs().lt(1e-6).all())

    def test_dated_estimates(self):
        cutoffs = self.coverage.groupby("season").date.max()
        rows = self.frame.loc[self.frame.eur.notna()]
        age = (
            pd.to_datetime(rows.season.map(cutoffs)) - pd.to_datetime(rows.priced)
        ).dt.days
        self.assertTrue(age.ge(0).all() and age.eq(rows.price_age).all())
        self.assertTrue(rows.eur.gt(0).all() and rows.tm.notna().all())
        self.assertFalse(rows.duplicated(["season", "tm"]).any())
        self.assertEqual(len(rows[(rows.season == 2026) & age.le(365)]), 1842)

    def test_price_as_of_season_cutoff(self):
        data = pd.DataFrame(
            {
                "tm": ["42", "42", "42", "99", None],
                "cutoff": pd.to_datetime(
                    [
                        "2025-01-01",
                        "2025-01-10",
                        "2025-01-11",
                        "2025-01-15",
                        "2025-01-16",
                    ]
                ),
            }
        )
        archive = pd.DataFrame(
            {
                "player_id": ["42", "42", "99", "99"],
                "date": ["2025-01-10", "2025-01-12", "2025-01-02", "2025-01-02"],
                "market_value_in_eur": [80, 90, 60, 70],
            }
        )
        result = valuations(data, archive)
        self.assertEqual(result.eur.dropna().tolist(), [80, 80])
        self.assertEqual(result.price_age.dropna().tolist(), [0, 1])

    def test_id_resolution_rejects_collisions_and_mismatched_dates(self):
        ref = pd.DataFrame(
            {
                "key_opta": ["a", "b", "c", "d", "e"],
                "key_opta_numeric": list("12345"),
                "key_fotmob": list("ABCDE"),
                "key_sofascore": list("67890"),
                "date_of_birth": ["2000-01-01"] * 5,
                "key_transfermarkt": list("12344"),
            }
        )
        players = pd.DataFrame(
            {
                "player_id": list("abcde"),
                "numeric": list("12345"),
                "fotmob": list("AACDE"),
                "sofascore": list("67890"),
                "dob": ["2000-01-01", None, "2001-01-01", None, None],
            }
        )
        self.assertEqual(transfer_ids(players, ref).dropna().to_dict(), {0: "1"})

    def test_formations(self):
        self.assertEqual(lineup(("Striker", "Centre/Right", "433")), "RW")
        self.assertEqual(lineup(("Striker", "Centre/Right", "442")), "ST")
        self.assertEqual(lineup(("Midfielder", "Left", "3421")), "LWB")
        self.assertEqual(lineup(("Substitute", "", "433")), "")

    def test_club_choices(self):
        for season, df in self.frame[self.frame.league == "Premier League"].groupby(
            "season"
        ):
            self.assertEqual(df.club.nunique(), 20)
            self.assertIn("Chelsea", set(df.club))


if __name__ == "__main__":
    unittest.main()
