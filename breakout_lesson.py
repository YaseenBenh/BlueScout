from pathlib import Path
import pandas as pd

data = pd.read_csv(Path(__file__).parent / 'data' / 'europe.csv')
player = 'Ange-Yoan Bonny'
rows = data[data.name == player].sort_values('season').copy()
rows['per_90'] = 90 * (rows.goals + rows.assists) / rows.minutes_played
rows['change'] = rows.per_90.diff()
print(rows[['season','club','minutes_played','goals','assists','per_90','change']].round(3))
# Season is the starting year. What happens if each season needs 1,500 minutes?
