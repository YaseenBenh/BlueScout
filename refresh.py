"""Fetch 2026/27 FPL season totals. Use a saved JSON file for reproducible imports."""
import json
import sys
from pathlib import Path
from urllib.request import urlopen
import pandas as pd

SOURCE = 'https://fantasy.premierleague.com/api/bootstrap-static/'
DATA = Path(__file__).resolve().parent / 'data'

def save(feed, day):
    events = feed['events']
    if not events[0]['deadline_time'].startswith('2026-'):
        raise ValueError('Expected the 2026/27 season.')
    if any(e['is_current'] and not e['finished'] for e in events):
        raise ValueError('Gameweek still in progress. Retry when complete.')
    gw = max(e['id'] for e in events if e['finished'])
    p = pd.DataFrame(feed['elements'])
    teams = pd.DataFrame(feed['teams'])[['id','name']].rename(columns={'id':'team','name':'club'})
    p['position'] = p.element_type.map({e['id']: e['singular_name'] for e in feed['element_types']})
    p['name'] = (p.first_name + ' ' + p.second_name).str.strip()
    dob = pd.to_datetime(p.birth_date)
    p['age'] = (day.year-dob.dt.year-((dob.dt.month*100+dob.dt.day)>day.month*100+day.day)).astype('Int64')
    stats = p[['id','code','team','name','position','age','goals_scored','assists','minutes','expected_goals','expected_assists','now_cost','status']].copy()
    if not stats.id.is_unique or len(teams)!=20 or not stats.team.isin(teams.team).all():
        raise ValueError('Check team or player IDs.')
    stats.to_csv(DATA/'fpl.csv',index=False)
    teams.to_csv(DATA/'teams.csv',index=False)
    (DATA/'season.json').write_text(json.dumps(dict(gameweek=gw,date=str(day.date()),source=SOURCE)))

if __name__ == '__main__':
    if len(sys.argv)>1:
        save(json.loads(Path(sys.argv[1]).read_bytes()),pd.Timestamp(sys.argv[2]))
    else:
        with urlopen(SOURCE,timeout=30) as response:
            save(json.load(response),pd.Timestamp.now(tz='UTC'))
