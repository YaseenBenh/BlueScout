# BlueScout

**Premier League** • Pick any club for that season, expand the squad overview and compare external attacking players against your club. Chelsea is the default.

**Compare seasons** • Compare matched Premier League gameweeks. The selected current club provides the default player and is excluded from the external watchlist.

**Scout Europe** • Select any of the current 20 Premier League clubs as the recruiting team. Filter 2024/25 or 2025/26 across England, Spain, Italy, Germany and France. Breakout mode requires positive improvement in goals plus assists per 90 with the same minutes floor in both years. Raw rates are unadjusted for team or league strength. Club/league refer to last appearance in scope. Estimates use January–June of the season end year. Missing estimates are separated. 2025/26 Ligue 1 has 305/306 matches. Rebuild with python europe_data.py. Source: [dcaribou](https://github.com/dcaribou/transfermarkt-datasets). No 2026/27 European valuations are inferred from fantasy prices.

See START_HERE.md for your first exercise. Choose a season for single-season scouting or Compare seasons for aligned gameweeks and year-over-year rankings.
## 2026/27 Premier League • default view

Chelsea scouting snapshot through Gameweek 15, downloaded December 17, 2026 from the [official FPL feed](https://fantasy.premierleague.com/api/bootstrap-static/). Includes 683 player records from 20 clubs. The dashboard uses the 467 players with minutes. No login is needed to use the bundled data.

Start with lesson.py. Change the minutes threshold from 450 to 900 and explain why the leader changes. Then open season.sql to see the same calculation in SQLite. The app lets you compare actual contributions with expected output. The current season uses fantasy positions, fantasy assists and fantasy prices in £m. These prices do not estimate transfer fees.

To refresh after a completed gameweek, run .venv\Scripts\python.exe refresh.py from the project folder and restart the app. The snapshot will be overwritten. Keep a copy for reproducibility. Historical market values remain in a separate 2024/25 view. Downloaded data is for local analysis. Check source terms before republishing.

## Run locally
Extract the ZIP first. On Windows with Python 3.12 installed, double-click Start_BlueScout.bat. The launcher creates a local virtual environment, installs the packages in requirements.txt and starts Streamlit. The initial install requires internet. Stop with Ctrl+C.

For manual setup in VS Code, open this folder and enter the following commands in PowerShell.

```powershell
py -3 -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe lesson.py
.venv\Scripts\python.exe -m streamlit run app.py
```

On macOS/Linux use python3 -m venv .venv and replace the Windows executable above with .venv/bin/python. Run python -m unittest -v in the environment to check the snapshot, filters and app.

## Supplemental 2024/25 SQL exercise (standalone scout.py)
1. Read historical_lesson.py. Predict what one row represents before running it. Why are there 11,567 rows for 380 games?
2. Compare Rodrigo Muniz with João Pedro. Change the name in historical_lesson.py and run again. Multiply total goals plus assists by 90, then divide by total minutes. Avoid averaging game-level rates because a brief cameo would count like a full match.
3. Change the minutes argument in scout.py from 900 to 1,500 and compare the printed results. Write two sentences about who you would scout and why.
4. In scouting.sql find the GROUP BY and LEFT JOIN. Explain why 19 players with missing valuations remain in the database but cannot pass the budget filter. Change the budget to €35M and check your recommendation.
5. Extend the project yourself. Add separate goals and assists per 90, test your calculations against the raw rows and document what changed in the shortlist.

## Findings from 2024/25
Of 562 players, 10 non-Chelsea centre-forwards met the age (25 or younger), minutes (900+) and valuation (€50M or less) filters. Muniz led with 9 contributions in 950 minutes (0.85 per 90). At 1,500 minutes six qualified. João Pedro led with 16 in 1,953 minutes (0.74). Chelsea benchmark Nicolas Jackson recorded 15 in 2,240 (0.60). The stricter cutoff favors a larger sample but excludes potentially valuable substitutes. These figures describe league output only. They cannot establish transfer availability or predict future success.

## Historical data and design
Source: [dcaribou's Transfermarkt datasets](https://github.com/dcaribou/transfermarkt-datasets), CC0-1.0 per project repository. Extracted December 17, 2026. Independent educational project. No club affiliation.

- prepare.py downloads the original files on demand and writes four reduced CSVs. A snapshot is included. Rebuilding from a changing upstream source can alter results. Back up data first.
- appearances.csv has 11,567 player appearances across all 380 Premier League matches in 2024/25. players.csv has 562 player profiles, clubs.csv has 20 clubs and valuations.csv has 1,430 estimates from July 2024 through June 2025.
- scout.py loads each CSV into in-memory SQLite. scouting.sql aggregates league appearances by player before joining the latest available market estimate. This prevents repeated valuations from multiplying goals. A midseason transfer counts once with both clubs shown. Age is measured on June 30, 2025. Roles use the source profile, which can reflect later position changes.
- app.py uses Streamlit and Plotly. The benchmark is the Chelsea player with the most league minutes in that role. All season figures include any other Premier League club a player represented.
- Estimated market value is a screening variable, not a transfer fee. No wage, contract, injury or tactical adjustment is included. This is a retrospective comparison, not a backtest.

## Version control
Open the extracted folder in VS Code. Run git init -b main, then git add . and git commit -m "Build historical Premier League shortlist". Review the files and document your own work before publishing. The initial scaffold was created with AI assistance.