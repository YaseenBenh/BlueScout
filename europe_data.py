"""Rebuild two seasons of five-league player statistics from the Transfermarkt archive."""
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

LEAGUES = {'GB1':'Premier League','ES1':'La Liga','IT1':'Serie A','FR1':'Ligue 1','L1':'Bundesliga'}

def build():
    a=read('appearances','competition_id date game_id player_id player_club_id minutes_played goals assists')
    a=a[a.competition_id.isin(LEAGUES) & a.date.between('2024-07-01','2026-06-30')].copy()
    a['season']=a.date.ge('2025-07-01').astype(int)+2024
    a['league']=a.competition_id.map(LEAGUES)
    print(a.groupby(['season','league']).game_id.nunique())
    assert not a.duplicated(['player_id','game_id']).any()
    print(a.isna().sum())
    p=read('players','player_id name date_of_birth sub_position')
    c=read('clubs','club_id name').rename(columns={'club_id':'player_club_id','name':'club'})
    v=read('player_valuations','player_id date market_value_in_eur')
    total=a.groupby(['season','player_id'],as_index=False)[['minutes_played','goals','assists']].sum()
    last=a.sort_values('date').drop_duplicates(['season','player_id'],keep='last')
    last=last.merge(c,on='player_club_id',validate='many_to_one')
    total=total.merge(last[['season','player_id','club','league']],on=['season','player_id'],validate='one_to_one')
    total=total.merge(p,on='player_id',validate='many_to_one')
    dob=pd.to_datetime(total.pop('date_of_birth'))
    total['age']=(total.season+1-dob.dt.year-(dob.dt.month>6)).astype('Int64')
    v=v[v.date.between('2025-01-01','2025-06-30')|v.date.between('2026-01-01','2026-06-30')].copy()
    v['season']=v.date.str[:4].astype(int)-1
    v=v.sort_values('date').drop_duplicates(['season','player_id'],keep='last')
    total=total.merge(v,on=['season','player_id'],how='left',validate='one_to_one')
    assert len(total)==len(a.drop_duplicates(['season','player_id']))
    print(total.shape,total.isna().sum())
    total.to_csv(ROOT/'data'/'europe.csv',index=False)
if __name__=='__main__':
    build()
