"""Day 1: Chelsea's attacking output, using the bundled 2026/27 snapshot."""
from pathlib import Path
import pandas as pd

data = Path(__file__).resolve().parent / 'data'
players = pd.read_csv(data / 'fpl.csv')
teams = pd.read_csv(data / 'teams.csv')

# Each player row contains season totals. Match its team number to a club name.
players = players.merge(teams, on='team', validate='many_to_one')
minimum_minutes = 450
club = 'Chelsea'
squad = players[(players.club == club) & (players.minutes >= minimum_minutes)].copy()

# Compare contributions over equal playing time. Assists use FPL rules.
squad['ga90'] = 90 * (squad.goals_scored + squad.assists) / squad.minutes
columns = ['name','minutes','goals_scored','assists','ga90']
print(squad.sort_values('ga90', ascending=False)[columns].round(2).to_string(index=False))

# Exercise: change minimum_minutes to 900, then rerun. Who drops out and why?
