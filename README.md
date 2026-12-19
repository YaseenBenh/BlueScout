# BlueScout

Which striker should Chelsea watch with £50m to spend? BlueScout helps scouts build a shortlist from the Premier League, La Liga, Serie A, Bundesliga and Ligue 1. Choose any Premier League club and compare candidates against its own squad.

**23 scouting roles · 4,133 players · 130,641 appearances · 3 seasons**

**Run the dashboard**

With Python 3.12 installed, run these commands in the project folder.

```sh
python -m pip install -r requirements.txt
python app.py
```

The build generates BlueScout.html and opens it in your browser. The stats and controls run locally. The browser requests player photos and club crests from external providers. Initials appear if a photo cannot load.

## Try a Chelsea scouting brief

Select Chelsea, 2026/27 and January. With an empty plan, open **Budget** and try one of these searches.

| Recruitment brief | What to expect in this snapshot |
| --- | --- |
| `£50m striker, 90th percentile in goals` | 13 exact matches. Donyell Malen ranks first on role fit at 94.4. His May 2026 estimate is £37.59m. |
| `€40m goalkeeper, saves 90, errors 2` | Four matches. Planning to sign Maarten Vandevoordt at €15m leaves €25m. |
| `$70m attacking midfielder, 80th percentile in chances created` | 29 matches. Use a maximum age or league filter to narrow the search. |

The local text parser recognizes one role, a budget, a league, age, minutes and role-specific stat targets. Check the interpreted fields and change them directly. Each brief starts with all ages, all leagues and 450 minutes unless specified. It keeps the current role and budget if omitted. There is no language model, account or API key.

- **Discover** shows players outside your club. Switch to Graph to find high scores with fewer minutes. Hover over a dot or choose a name to open a report. Guide lines mark the median minutes and fit for eligible external players with at least 450 minutes, independent of search filters.
- **Budget** ranks affordable matches by role fit, breaking ties by minutes then name. If nobody qualifies, up to three affordable alternatives show which targets they missed. These sort by the number of missed targets, total percentile shortfall and fit. The other tabs show long shots, over-budget options and players without a recent value. Those tabs ignore stat targets.
- **Compare** defaults to your club’s most-used eligible player where possible. Both sets of bars use the same role percentiles. Tap an underlined stat to see its definition.
- **Squad** shows the highest-rated player in each position at your club and the highest-rated affordable external option. Switch to all 23 roles for tactical profiles. Selecting a row opens its budget search.
- **Shortlist** saves priorities and notes. Only **Plan signing** spends money. Shortlists and budgets are separate for each club, season and transfer window. Use the same browser and file path. Export notes as CSV before switching devices or clearing storage. Private browsing or local file restrictions can prevent saving.

## How the budget works

A market estimate is a starting point for scouting. It cannot establish a fee, player availability, wages or a club’s willingness to sell. BlueScout applies three transparent rules.

1. Match provider IDs using unambiguous Reep identifiers and check dates of birth when available. For each season, use the latest estimate at its cutoff if positive, excluding ambiguous dates. The [Transfermarkt archive](https://github.com/dcaribou/transfermarkt-datasets) [paused updates](https://github.com/dcaribou/transfermarkt-datasets/discussions/383). Its latest player valuation is June 12, 2026. Of 2,343 players with minutes in 2026/27, 1,842 have a value within 365 days of the cutoff. A missing or older value excludes a player from recommendations. It never becomes a zero price.
2. Players valued at €100m or more appear in **Long shots**, even with a bigger budget. This is an adjustable price threshold in `market.py`. Actual transfer feasibility is unknown.
3. The plan stores euros. GBP and USD use the last [ECB reference rates](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.xml) on or before that season’s last recorded match. Changing currency preserves the total. Planning a player deducts the full estimate once across all roles. Lowering a budget below the planned spend flags the shortfall.

## What powers the dashboard

| Layer | What happens |
| --- | --- |
| Python and pandas | Validate player-match keys and minutes, resolve IDs, attach dated values with `merge_asof`, infer roles, normalize per 90, calculate within-role ranks and combine weights. |
| SQLite | Aggregate 130,641 appearances across 4,206 matches into 7,742 player-seasons. Separate aggregations avoid duplicating expected goals. A `ROW_NUMBER()` window chooses the latest club when players transfer. |
| HTML, CSS and JavaScript | Read the embedded results, interpret briefs, apply filters, draw the interactive SVG chart, track planned spend locally and export CSVs. Searching requires no server. |

## How the score works

SQL sums each player's league totals, then joins model estimates aggregated separately to avoid multiplying match data. For a count, the rate is the total times 90 divided by total minutes. Percentages use total successes divided by attempts. Keeper save rate uses saves divided by saves plus goals conceded as a proxy.

A role’s peers are players in the eligible positions with at least 270 minutes across the five leagues that season. For each input, the percentile is 100 times (average rank minus one) divided by (non-missing count minus one). Missing rates receive 50 in the weighted average. The role score uses full precision. Search uses percentile ranks stored to two decimals. Labels show the completed whole percentile unless extra precision is needed to explain a threshold. Missing ranks cannot pass a requested stat filter. Filters never recompute the reference population. Players below 270 minutes can appear under Any minutes without a score.

For example, Striker uses non-penalty expected goals (30%), non-penalty goals (25%), shots on target (20%), touches in the box (15%) and completed layoffs (10%). Extra filters can narrow a search without changing those weights. Role scores prioritize video review and have no calibrated probability interpretation.

For **errors leading to goals**, lower is better. The percentile is the share of peers with strictly fewer errors per 90. All zero-error players share the lowest rank, even when many tie. A ceiling of 2 accepts ranks at or below the second percentile. Keeper saves measure volume per 90. Save rate is a separate statistic.

**Breakout players** gained at least 10 role points over the preceding season and satisfy the selected minutes floor in both. These are relative changes, and the seasons cover different numbers of games.

## Scope and sources

Match snapshot collected December 17, 2026. Error events and valuations aligned December 18, 2026. The current season covers 705 matches, 96 clubs and 2,343 players with minutes. Data runs through December 14 for England, Spain and Italy and December 13 for France and Germany. 72 players in 2026/27 lack a usable starting or listed position and are absent from role searches. All players with 270+ minutes have a position. Missing ages are excluded when a maximum age is active.

| Season | England | Spain | Italy | Germany | France |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2024/25 | 380 | 380 | 380 | 305 | 305 |
| 2025/26 | 380 | 380 | 380 | 306 | 305 |
| 2026/27 partial | 150 | 162 | 150 | 117 | 126 |

- [Pannadata](https://github.com/peteowen1/pannadata) and [its release files](https://github.com/peteowen1/pannadata/releases/tag/opta-latest) provide Opta player match statistics and Panna model estimates for non-penalty expected goals and expected assists.
- [Reep](https://reep.football/downloads) connects provider IDs. [Reep v0](https://github.com/withqwerty/reep) connects Transfermarkt IDs and fills gaps for profiles and photo IDs. [Transfermarkt via dcaribou](https://github.com/dcaribou/transfermarkt-datasets) supplies preferred foot, birth dates and registered positions where available.
- Club crests use FotMob team IDs. External photos link to [FotMob](https://www.fotmob.com/), [Premier League](https://www.premierleague.com/) and [Sofascore](https://www.sofascore.com/). No photos are bundled. Image rights and data rights remain with their owners. Review provider permissions before publishing or redistributing data and images.

Position eligibility comes from formation, side and starting slot. A slot qualifies at 20% of starts. Wide forwards in a 4-3-3 are wingers. Wide midfielders in a back three are treated as wing-backs. With no starts we use the listed position when available. Inverted Winger requires an opposite-foot flank. A tactical role is a hypothesis to check on film. All minutes count, including minutes in other roles. Team and league follow the latest appearance in scope. Age is as of the season's last recorded match. Profiles and headshots can differ from what was known at that time.

Partial seasons, team style, league quality, opponent strength, injuries and small samples affect comparisons. The data contains no transfer availability, wages or verified fees. January and summer label separate plans using the same match data. Past seasons can include games played after January. No live feed or transfer predictions.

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
| data/recruitment.csv.gz | Errors, matched minutes and dated estimates per player-season |
| data/market.json | Exchange rates, valuation cutoff and price rules |
| market.py | ID matching, date-aware valuation joins and error verification |
| scouting.sql | Aggregations, latest team and player joins |
| profiles.py | Metric definitions, weights and video prompts |
| app.py | Validation, eligibility, percentiles and HTML generation |
| web/ | Page structure, styles and interactions |
| test_scout.py | Snapshot and calculation checks |
| tests/browser.py | Optional integration checks for the built site |

Edit the source files, then run python app.py to regenerate BlueScout.html. Changes made directly to the generated file are overwritten. Git ignores the generated file by default.

### Optional browser checks

After the build, run the following commands in the same environment. These checks use a temporary browser profile with networking disabled. They cover all 69 season and role combinations, typed briefs, CSVs, budget arithmetic, plan separation, chart selection and mobile widths.

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser.py
```

### Optional data refresh

The bundled snapshot is sufficient to run the dashboard. For a new snapshot, run all three commands together.

```sh
python prepare.py
python market.py
python app.py --data new_data --no-open
```

The import downloads several hundred MB into `raw/` and builds `new_data/` separately. Use the same new `--cache` folder for both import commands to refresh upstream files. If Reep bridges are unavailable, the importer falls back to Reep v0 with reduced ID coverage. Upstream releases change and may be out of sync. The importer checks minutes and player identities before combining the data. Check source credits, coverage, dates and tests before adopting new data. Run `python app.py` again to return to the bundled data.
