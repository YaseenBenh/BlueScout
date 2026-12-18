# BlueScout

An independent football recruitment dashboard for comparing players across the Premier League, La Liga, Serie A, Bundesliga and Ligue 1.

**Run the dashboard**

With Python 3.12 installed, run these commands in the project folder.

```sh
python -m pip install -r requirements.txt
python app.py
```

The build generates BlueScout.html and opens it in your browser. The stats and controls run locally. The browser requests player photos from external providers. Initials appear if a photo cannot load.

## Try a Chelsea scouting brief

Which young striker should Chelsea watch next?

1. Choose Chelsea, 2026/27, Striker, all five leagues, 450+ minutes and 23 or younger. The bundled snapshot returns 36 candidates. Francesco Esposito ranks first with a 92.6 score in 811 minutes.
2. Change playing time to 900+. The pool falls to 16 and Y. Zabiri leads with 87.4. The tighter filter removes Esposito. It does not make Zabiri a better player.
3. Select Compare. The second player defaults to the most-used eligible player at your club if available. Change either player by name. Tap any underlined stat for a definition.
4. Use the bookmark to save a player for January or summer. Record what to check on video. Export a CSV before moving files or changing browsers.

## What powers the dashboard

- Python and pandas calculate rates and role scores. SQLite aggregates 130,641 appearances across 4,206 matches into 7,742 player-seasons for 4,133 players. A player moving between the five leagues counts once per season.
- HTML, CSS and JavaScript handle selection, charts, search, notes and CSV exports. The build embeds the data in one portable file. There is no server or account. Notes use browser storage scoped by file, club, season and transfer plan. Private browsing or file restrictions may prevent persistence.
- The 23 role profiles cover tactical and positional searches. The scouting team can adjust the five weights per role in profiles.py.

## How the score works

SQL sums each player's league totals, then joins model estimates aggregated separately to avoid multiplying match data. For a count, the rate is the total times 90 divided by total minutes. Percentages use total successes divided by attempts. Keeper save rate uses saves divided by saves plus goals conceded as a proxy.

A role’s peers are players in the eligible positions with at least 270 minutes across the five leagues that season. For each input, the percentile is 100 times (average rank minus one) divided by (non-missing count minus one). Missing rates receive 50 in the weighted average. Metric ranks are rounded only for display. Filters never recompute the reference population. Players below 270 minutes can appear under Any minutes without a score.

For example, Striker uses non-penalty expected goals (30%), non-penalty goals (25%), shots on target (20%), touches in the box (15%) and completed layoffs (10%). Each number above is a design choice. Role scores prioritize video review and have no calibrated probability interpretation.

The report shows percentile bars. Compare shows actual values side by side. Each counting-stat row scales to that pair’s larger value, and percentages use 100. Rising players gained at least 10 role points over the preceding season and satisfy the selected minutes floor in both. These are relative changes, and the seasons cover different numbers of games.

## Scope and sources

Snapshot collected December 17, 2026. The current season covers 705 matches, 96 clubs and 2,343 players with minutes. Data runs through December 14 for England, Spain and Italy and December 13 for France and Germany. 72 players in 2026/27 lack a usable starting or listed position and are absent from role searches. All players with 270+ minutes have a position. Missing ages are excluded when a maximum age is active.

| Season | England | Spain | Italy | Germany | France |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2024/25 | 380 | 380 | 380 | 305 | 305 |
| 2025/26 | 380 | 380 | 380 | 306 | 305 |
| 2026/27 partial | 150 | 162 | 150 | 117 | 126 |

- [Pannadata](https://github.com/peteowen1/pannadata) and [its release files](https://github.com/peteowen1/pannadata/releases/tag/opta-latest) provide Opta player match statistics and Panna model estimates for non-penalty expected goals and expected assists.
- [Reep](https://reep.football/downloads) connects provider IDs. [Reep v0](https://github.com/withqwerty/reep) fills gaps for profiles and photo IDs. [Transfermarkt via dcaribou](https://github.com/dcaribou/transfermarkt-datasets) supplies preferred foot, birth dates and registered positions where available.
- External photos link to [FotMob](https://www.fotmob.com/), [Premier League](https://www.premierleague.com/) and [Sofascore](https://www.sofascore.com/). No photos are bundled. Image rights and data rights remain with their owners. Review provider permissions before publishing or redistributing data and images.

Position eligibility comes from formation, side and starting slot. A slot qualifies at 20% of starts. Wide forwards in a 4-3-3 are wingers. Wide midfielders in a back three are treated as wing-backs. With no starts we use the listed position when available. Inverted Winger requires an opposite-foot flank. A tactical role is a hypothesis to check on film. All minutes count, including minutes in other roles. Team and league follow the latest appearance in scope. Age is as of the season's last recorded match. Profiles and headshots can differ from what was known at that time.

Partial seasons, team style, league quality, opponent strength, injuries and small samples affect comparisons. The data contains no transfer availability, wages or verified fees. January and summer are planning labels, not historical cutoffs. No live feed or transfer predictions.

## Developer setup

To use a virtual environment, follow the steps below. With Python 3.12 on Windows, run these in PowerShell inside this folder.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe app.py
.\.venv\Scripts\python.exe -m unittest -v
```

If an existing environment has pandas installed, use its Python executable to run app.py. PyArrow is used in the optional import and the formation tests. On macOS or Linux use python3 and .venv/bin/python.

| File | Purpose |
| --- | --- |
| data/appearances.csv.gz | One row per player-match with positive minutes |
| data/expected.csv.gz | Expected totals per player, team, league and season |
| data/players.csv | One record per provider player ID |
| scouting.sql | Aggregations, latest team and player joins |
| profiles.py | Metric definitions, weights and video prompts |
| app.py | Validation, eligibility, percentiles and HTML generation |
| web/ | Page structure, styles and interactions |
| test_scout.py | Snapshot and calculation checks |

Edit the source files, then run python app.py to regenerate BlueScout.html. Changes made directly to the generated file are overwritten. Git ignores the generated file by default.

### Optional data refresh

The bundled snapshot is sufficient for development. Running python prepare.py downloads several hundred MB of provider files into raw/ and creates new_data/ separately. Use a new --cache folder for a fresh download. Upstream releases change and may not update simultaneously. The importer checks minutes against the model table before allowing a build. Verify coverage, ID matches, dates, source credits and test expectations before adopting new data. Use python app.py --data new_data --no-open to rebuild the HTML with that snapshot. Run python app.py again to return to the bundled data.
