"""Rebuild the small, historical Premier League extract from four source files."""
from pathlib import Path
from urllib.request import urlretrieve
import pandas as pd

ROOT = Path(__file__).resolve().parent
def read(table, columns):
    cache = ROOT / 'raw'
    cache.mkdir(exist_ok=True)
    path = cache / (table + '.gz')
    if not path.exists():
        base = 'https://pub-e682421888d945d684bcae8890b0ec20.r2.dev/data/'
        urlretrieve(base + table + '.csv.gz', path)
    return pd.read_csv(path, usecols=columns.split(), low_memory=False)

def prepare():
    matches = read('appearances','competition_id date game_id player_id player_club_id minutes_played goals assists')
    season = matches.loc[(matches.competition_id == 'GB1') &
                         matches.date.between('2024-08-01','2025-05-31')].copy()
    assert season.game_id.nunique() == 380, 'Check game coverage before proceeding'
    assert not season.duplicated(['game_id','player_id']).any()
    assert season.notna().all().all()
    players = read('players','player_id name date_of_birth sub_position')
    players = players[players.player_id.isin(season.player_id)].copy()
    born = pd.to_datetime(players.pop('date_of_birth'))
    players['age'] = (2025 - born.dt.year - (born.dt.month > 6)).astype('Int64')
    clubs = read('clubs','club_id name')
    clubs = clubs[clubs.club_id.isin(season.player_club_id)]
    values = read('player_valuations','player_id date market_value_in_eur')
    values = values[values.player_id.isin(season.player_id) &
                    values.date.between('2024-07-01','2025-06-30')]
    data = ROOT / 'data'
    data.mkdir(exist_ok=True)
    for name,df in [('players',players),('clubs',clubs),('appearances',season),('valuations',values)]:
        print(name,len(df))
        df.to_csv(data / (name+'.csv'),index=False)

if __name__ == '__main__':
    prepare()
