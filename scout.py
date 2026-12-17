from pathlib import Path
import sqlite3
import pandas as pd

ROOT = Path(__file__).resolve().parent

def load_players():
    db = sqlite3.connect(':memory:')
    try:
        for table in ['players', 'clubs', 'appearances', 'valuations']:
            data = pd.read_csv(ROOT / 'data' / (table + '.csv'))
            data.to_sql(table, db, index=False)
        sql = (ROOT / 'scouting.sql').read_text()
        return pd.read_sql_query(sql, db)
    finally:
        db.close()

def shortlist(players, position='Centre-Forward', budget=50, age=25, minutes=900):
    # Match every condition. A missing valuation never counts as free.
    eligible = (
        (players.position == position)
        & (players.age <= age)
        & (players.minutes >= minutes)
        & (players.value_m > 0)
        & (players.value_m <= budget)
        & ~players.club.str.contains('Chelsea FC', regex=False)
    )
    return players.loc[eligible].sort_values(
        ['ga90','minutes','name'], ascending=[False,False,True]
    ).reset_index(drop=True)

if __name__ == '__main__':
    players = load_players()
    print('Players:', len(players), 'Missing values:', players.value_m.isna().sum())
    print(shortlist(players).round(2).to_string(index=False))
