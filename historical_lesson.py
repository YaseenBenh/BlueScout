"""Run with python lesson.py, or use the Run button in VS Code."""
from pathlib import Path
import pandas as pd

# One row represents one player's appearance in one game.
data = Path(__file__).resolve().parent / 'data'
matches = pd.read_csv(data / 'appearances.csv')
players = pd.read_csv(data / 'players.csv')
print(matches.head(3))
print('Different matches:', matches['game_id'].nunique())

# Change this name to João Pedro or Nicolas Jackson and run again.
name = 'Rodrigo Muniz'
player_id = players.loc[players['name'] == name, 'player_id'].item()
appearances = matches[matches['player_id'] == player_id]
goals = appearances['goals'].sum()
assists = appearances['assists'].sum()
minutes = appearances['minutes_played'].sum()
print(name, goals, 'goals,', assists, 'assists,', minutes, 'minutes')
print('Contributions per 90:', round(90 * (goals + assists) / minutes, 2))
# Exercise: print the number of games in which the player scored at least one goal.
# Hint: compare appearances['goals'] to zero and sum the True values.
