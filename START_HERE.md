# First exercise · Scout Europe

Extract the folder and run Start_BlueScout.bat on Windows with Python 3.12. Use the sidebar to choose Scout Europe. Keep Chelsea selected. Your search covers the five leagues. Choose 2025/26, centre-forwards, age 23 or younger, €50M ceiling, 900 minutes. Enable Breakout players only.

1. Export the table. Which player led on improvement? What did he produce per 90 in each season?
2. Raise minimum minutes to 1,500. Does your recommendation change? Explain why.
3. Run python breakout_lesson.py in the virtual environment. Change the player and verify your own calculation. Record the two rates, sample sizes and one caution in your own words.

# Day 1 · From Chelsea fan to analyst

1. Extract the project, open the BlueScout folder in VS Code and run Start_BlueScout.bat on Windows with Python 3.12 installed. It installs dependencies locally. See README.md for manual setup.
2. Choose Compare seasons. Cole Palmer is preselected. Read the minutes column before looking at his goals. Would a 450-minute minimum exclude him from the most recent year-over-year comparison? Why?
3. In the VS Code PowerShell terminal run .venv\Scripts\python.exe lesson.py
4. Find minimum_minutes = 450 in lesson.py, change it to 900, save and rerun. Identify who drops out. Write a sentence about the trade-off between including more players and trusting their rates.
5. First independent feature: calculate goals per 90 separately by adapting the ga90 formula. Add the column to the output. Verify one result by hand. Save your change in Git.

## How the numbers work

One row of data/fpl.csv represents one player's season. The SQL in season.sql joins those records to club names. A player's season ID is only meaningful within that year. We use the FPL code for cross-season comparisons. For example, Cole Palmer's code is 244851.

The two completed seasons use final FPL totals for their individual season pages. Compare seasons uses archived match data through the current gameweek, then sums minutes, goals, FPL assists and expected metrics by player. Ten repeated player-fixture entries were removed from 2025/26. Weekly and final snapshots can differ after stat corrections. For example, 2024/25 weekly minutes sum to 17 fewer than the final player totals. The opening 15 gameweeks in 2024/25 had 149 fixtures versus 150 in 2025/26. Rates per 90 adjust for minutes, but cannot account for opponents or rule changes.

Archive source: https://github.com/vaastav/Fantasy-Premier-League (data/2024-25 and data/2025-26). To rebuild the bundled archives run archive.build(2024) and archive.build(2025) in Python after importing archive. For the current feed use refresh.py after a completed gameweek. The separate transfer valuation page is historical only.
