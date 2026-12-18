"""Run with python -m unittest -v from this directory."""

import unittest
import pandas as pd
from app import ROOT, MIN_PEER, PROFILES, totals, score
from prepare import lineup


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
                for i, fit, *ranks in spec["rows"]:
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
