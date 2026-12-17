"""Build compact season files from the vaastav FPL archive."""
from pathlib import Path
import pandas as pd

DATA = Path(__file__).parent / 'data'
measures = ['minutes','goals_scored','assists','expected_goals','expected_assists']

def build(year, source=None):
    folder = DATA / str(year)
    folder.mkdir(exist_ok=True)
    base = source or f'https://raw.githubusercontent.com/vaastav/Fantasy-Premier-League/master/data/{year}-{str(year+1)[2:]}'
    def read(file):
        return pd.read_csv(str(base)+'/'+file)
    p = read('players_raw.csv')
    p = p[p.element_type.between(1,4)].copy()  # exclude assistant managers
    p['position'] = p.element_type.map({1:'Goalkeeper',2:'Defender',3:'Midfielder',4:'Forward'})
    p['name'] = (p.first_name + ' ' + p.second_name).str.strip()
    birth = pd.to_datetime(p.birth_date)
    p['age'] = (year+1-birth.dt.year-(birth.dt.month>6)).astype('Int64')
    p[['id','code','team','name','position','age',*measures,'now_cost','status']].to_csv(folder/'fpl.csv',index=False)
    read('teams.csv')[['id','name']].rename(columns={'id':'team','name':'club'}).to_csv(folder/'teams.csv',index=False)
    weeks = read('gws/merged_gw.csv' if not source else 'merged_gw.csv')
    weeks = weeks[['element','fixture','round',*measures]].drop_duplicates()
    assert weeks.fixture.nunique()==380 and weeks['round'].nunique()==38
    assert not weeks.duplicated(['element','fixture']).any()
    weeks = weeks[weeks.element.isin(p.id) & (weeks.minutes>0)]
    weeks.to_csv(folder/'weeks.csv.gz',index=False)

if __name__ == '__main__':
    for year in [2024,2025]:
        build(year)
