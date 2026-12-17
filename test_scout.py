import unittest
import pandas as pd
from streamlit.testing.v1 import AppTest
from scout import ROOT, load_players, shortlist

class Tests(unittest.TestCase):
    def test_join(self):
        a = pd.read_csv(ROOT/'data/appearances.csv')
        p = load_players()
        self.assertEqual(a.game_id.nunique(),380)
        self.assertEqual(len(p),562)
        self.assertTrue(p.player_id.is_unique)
        for key in ['goals','assists','minutes']:
            self.assertEqual(p[key].sum(),a['minutes_played' if key=='minutes' else key].sum())

    def test_filters(self):
        p = load_players()
        s = shortlist(p)
        self.assertEqual(len(s),10)
        self.assertAlmostEqual(s.iloc[0].ga90,9*90/950)
        self.assertFalse(s.club.str.contains('Chelsea').any())
        self.assertTrue(s.value_m.between(0.01,50).all())
        self.assertEqual(shortlist(p,minutes=1500).iloc[0]['name'],'João Pedro')

    def test_europe(self):
        from europe import candidates
        for year in (2024,2025):
            frame=candidates(year)
            self.assertTrue(frame.player_id.is_unique)
            self.assertEqual(frame.league.nunique(),5)
            self.assertFalse(frame.club.eq('Chelsea FC').any())
            self.assertTrue(frame.percentile.between(0,100).all())

    def test_ui(self):
        app=AppTest.from_file(str(ROOT/'app.py'),default_timeout=15).run()
        self.assertFalse(app.exception)
        self.assertEqual(app.sidebar.selectbox[1].value,'Chelsea')
        for year in ['2024/25','2025/26','2026/27']:
            app.sidebar.selectbox[0].select(year).run()
            self.assertEqual(len(app.sidebar.selectbox[1].options),20)
            for club in app.sidebar.selectbox[1].options:
                app.sidebar.selectbox[1].select(club).run()
                self.assertFalse(app.exception)
                self.assertIn(club,app.title[0].value)
                if len(app.dataframe)>1:
                    self.assertNotIn(club,app.dataframe[1].value.Team.tolist())
        app.sidebar.radio[0].set_value('Compare seasons').run()
        self.assertFalse(app.exception)
        app.sidebar.radio[0].set_value('Scout Europe').run()
        self.assertFalse(app.exception)
        app.toggle[0].set_value(True).run()
        self.assertFalse(app.exception)
        self.assertTrue((app.dataframe[0].value.Change>=0).all())
        app.sidebar.radio[1].set_value('2024/25').run()
        self.assertFalse(app.exception)
