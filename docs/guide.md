# BlueScout user guide

[Overview and Chelsea results](../README.md) · [Data sources](#scope-and-sources) · [Method and validation](research.md)

BlueScout compares players across the Premier League, La Liga, Serie A, Bundesliga and Ligue 1. Choose a team and a formation to see which positions might benefit most from a signing. The current season is a snapshot through December 14, 2026.

## One decision in Chelsea’s 4-3-3

In the partial 2026/27 snapshot, Chelsea’s left-back slot scores 38.4, or 13.6 points below the Premier League median for that shape. The model uses 70% of Joshua Acheampong’s right-back score to estimate his fit as cover on the left. Trying Maximilian Mittelstädt on the left lifts XI fit from **65.9 to 70.2** at an estimated **£15.04m**. A scout could check how he defends wide spaces on video and verify the fee before recommending a move.

Every new club, season and transfer window starts with **£0 and no signings**. Budget and Squad share your decisions. **Reset plan** clears that window after confirmation and keeps your shortlist.

1. Choose **Chelsea → 2026/27 → January 2027**. In **Budget**, enter £50m for this example.
2. Open **Squad → Starting XI**. In **Position needs**, select **Try in XI** for the left back. The budget stays at £50m.
3. Change formation, or select a player on the pitch to try someone else. The star marks the strongest automatic lineup.
4. Select **Plan signing** to deduct the estimate. Toggle **Include planned signings** for a before-and-after comparison. Remove a signing in **Budget** to release the money.

## Run locally

With Python 3.12 installed, run these commands in the project folder.

```sh
python -m pip install -r requirements.txt
python app.py
```

The build generates `BlueScout.html` and opens it in your browser. The stats and controls run locally. The app opens with a zero budget for each new plan. The browser requests player photos and club crests from external providers. Initials appear if a photo cannot load. Use the sun and moon switch to change themes. It remembers the setting on this browser. The [public demo](https://bluescout.basic-calf-3387.chatgpt.site) and this repository use a fixed snapshot. See [sources and usage terms](#scope-and-sources) before sharing exports.

## Reproduce the transfer study

Run these from the repository root after installing the requirements. The study is independent of saved plans in your browser.

```sh
python analyze_transfers.py
python analyze_transfers.py --min-minutes 900
python analyze_transfers.py --club Arsenal --season 2025 --budget 15
```

The default question is whether Chelsea should split the price of one left back between a left back and a center back in a 4-3-3.

1. **Screen candidates.** The initial £50m search finds 112 left backs outside Chelsea with 450+ minutes, a direct position rating and a valid estimate below €100m. The season flag uses the starting year. The budget flag is in millions of pounds.
2. **Set the comparison limit.** The highest-rated left back is Maximilian Mittelstädt. His €18m estimate sets the cap for both strategies. At the snapshot exchange rate of £0.83538 per euro, that is £15,036,840 before rounding.
3. **Test complete squads.** Add each affordable left back alone or with one eligible center back. Count distinct pairs once, even if both can play either position. For each roster, SciPy assigns unique players to the 11 slots to maximize total fit. A player can stay on the bench. Unfilled positions contribute zero. The website uses the same Python position ratings with a JavaScript assignment solver for interactive changes.
4. **Compare alternatives.** Under the cap, the script evaluates 81 single signings and 10,288 pairs. Of those pairs, 265 beat the single benchmark of 70.2. The script ranks plans by the displayed XI fit, breaking ties by lower cost. The [chart](chelsea.png) steps up only when more money buys a better score.
5. **Check sensitivity.** Borna Sosa played 809 minutes and Abdelhamid Aït Boudlal played 630. Requiring 900 minutes excludes both. It also changes the top left back to Gabriel Suazo and the comparison limit to £5.01m. Under the new cap, Yuri Berchiche and James Tarkowski score 71.8 together versus 69.6 for Suazo alone. The budget changes with the benchmark, so the difference between runs cannot be attributed to playing time alone.

![Estimated costs and best achievable lineup scores for one defender and for two](chelsea.png)

To check the first result in the app, start with an empty Chelsea plan for January 2027 and enter £50m. Open **Squad → Starting XI → Left Back → Affordable targets**, find Borna Sosa and choose **Plan signing**. Preview Aït Boudlal from **Center Back**. The projected XI scores 72.7. Remove the planned signing in Budget to restore the balance.

![Chelsea with Sosa planned at left back and Aït Boudlal in the center-back preview](screenshots/squad.jpg)

For a spreadsheet, add `--csv plans.csv`. To regenerate the chart, install Matplotlib and use `--chart`. Keep exports for your own analysis unless you have permission to share the underlying data.

```sh
python -m pip install "matplotlib>=3.7"
python analyze_transfers.py --chart docs/chelsea.png
```

## Try a Chelsea scouting brief

Select Chelsea, 2026/27 and January. With an empty plan, open **Budget** and try one of these searches.

| Recruitment brief | What to expect in this snapshot |
| --- | --- |
| `£50m striker, 90th percentile in goals` | 13 exact matches. Donyell Malen ranks first on role fit at 94.4. His May 2026 estimate is £37.59m. |
| `€40m goalkeeper, saves 90, errors 2` | Four matches. Planning to sign Maarten Vandevoordt at €15m leaves €25m. |
| `$70m attacking midfielder, 80th percentile in chances created` | 29 matches. Use a maximum age or league filter to narrow the search. |

The local text parser recognizes one role, a budget, a league, age, minutes, a player or selling club and role-specific stat targets. Try `£50 million`, `50m`, `50 million` or `50,000,000`. Amounts without a currency use the selected currency. Try `50m stiker` or `50m striker from Arsnal` and select the correction. An ambiguous request leaves the current search intact. Check the interpreted fields and change them directly. Each brief starts with all ages, all leagues and 450 minutes unless specified. It keeps the current role and budget if omitted. There is no language model, account or API key.

- **Discover** shows players outside your club. Choose a league logo and a role. **Filters** holds age, minutes and breakout criteria. Select **Player stats** to see rates and percentiles. Switch to Graph to find high scores with fewer minutes. Hover over a dot or choose a name to open a report. Guide lines mark the median minutes and fit for eligible external players with at least 450 minutes, independent of search filters.
- **Budget** ranks affordable matches by role fit, breaking ties by minutes then name. If nobody qualifies, up to three affordable alternatives show which targets they missed. These sort by the number of missed targets, total percentile shortfall and fit. The three tiers respect the same stat targets. Expand the unpriced list below the default results to review players without a recent estimate.
- **Compare** defaults to your club’s most-used eligible player where possible. Both sets of bars use the same role percentiles. Tap an underlined stat to see its definition. Switch to **Radar** to compare five role percentiles, or **Find similar** for alternatives within the remaining budget.
- **Squad** optimizes a starting XI and shows a bench, positional gaps and alternatives. **Role review** checks all 23 roles. Select a row to open a focused search in Budget.
- **Shortlist** saves priorities and notes. Download a one-page PDF from a saved report or Discover. Its chart, notes and video prompt are rendered locally as an image, so the PDF text is not searchable. Use CSV for analysis. Only **Plan signing** spends money. Shortlists and budgets are separate for each club, season and transfer window. Use the same browser and file path. Export notes as CSV before switching devices or clearing storage. Private browsing or local file restrictions can prevent saving.

![Compare two left backs using their ranks for tackling, crossing, recoveries, attacking third entries and duels](screenshots/compare.jpg)

## What fits this player?

On Discover, select **Tactical profile** under the player card. Change the highlighted role to see the stats behind the score. **Starts** shows a pitch and lets you switch positions to compare inferred shapes. **History** keeps the original season table and recent minutes. Search long menus by name or role code. Arrow keys move the highlight, Enter selects and Escape closes.

- **Role fit** combines eligible seasons through the selected year. Five additional profiles cover Poacher, Advanced Playmaker, Inverted Fullback, Sweeper Keeper and Shot Stopper. Left and right versions of wide styles share a single entry in the report. Search keeps its 23 roles.
- Each season needs 270 minutes and four measured metrics. Its weight equals minutes capped at 1,800 times 0.7 for each year back. The two highlighted metrics make the largest weighted contributions relative to the 50th percentile. Select **Evidence and consistency** to see the individual season scores, weighted standard deviation and rank stability among returning players.
- Sample labels reflect minutes, eligible starts and seasons. A strong sample requires 2,700 minutes, 15 matching starts and two rated seasons. Moderate requires 900 minutes and five matching starts. Both require a score this season. Older evidence alone always receives a limited label. A gap below three points is flagged as a close call.
- **Price context** compares the leading affordable recommendation with the median valuation of similarly scoring players. The [method and validation results](research.md) cover sample selection and limitations.

## How the lineup works

- **One player per position.** The browser solves a rectangular assignment problem using the Hungarian algorithm. A formation supplies 11 slots, one per row of the score matrix. Each player is a column in the score matrix. The solver maximizes total role fit across the whole team, so a versatile player can only occupy one slot. Pinning a starter forces that choice and recalculates the other positions.
- **Six formations.** Try 4-3-3, 4-2-3-1, 4-4-2, 3-4-3, 3-5-2 and 4-1-2-1-2. Changing shape releases manual picks. The bench takes up to nine other players by minutes, with a place for a backup goalkeeper if available. These projected XIs can differ from official team sheets.
- **XI fit.** Sum the 11 role scores and divide by 11. An asterisk marks a player covering a related role using 70% of their strongest nearby fit. This discount is a modeling assumption. Empty or unrated slots contribute zero. Low scores can reflect a shortage of evidence. Formation scores use automatic picks, while the pitch score includes pinned players.
- **Position needs.** For each position, compare the lower rated starter in repeated slots with the league median of the equivalent starters in that formation. Also show the prior season’s figure where available. Recommendations use the highest eligible role fit with 450+ minutes, within budget, excluding current players and long shots. A preview replaces any earlier preview.
- **Signing impact.** The main change measures the edited XI against the original roster in the same shape. A lower-rated signing can sit on the bench, or you can pin them and see a decrease. For multiple signings the individual figures remove one player at a time and recalculate the team. They need not add up to the total. Manual picks and previews last for the current view of the plan. Saved purchases persist locally.

The model describes positional coverage. It does not predict wins, account for player chemistry or identify a coach’s preferred tactics.

## How the budget works

Under **Signing Probability**, hover or focus a tier for its definition. Select **Attainable Target**, **Realistic Target** or **Long Shot** to filter by the share of your remaining budget a signing would take. Select the active tier again to show all affordable players. The tiers update as you spend.

| Tier | Estimated cost | Can be planned |
| --- | --- | --- |
| Attainable Target | Up to 35% of the balance and under €100m | Yes |
| Realistic Target | Over 35% through 100% of the balance and under €100m | Yes |
| Long Shot | More than the balance or at least €100m | No |

Missing and stale estimates receive no tier.

A market estimate is a starting point for scouting. It cannot establish a fee, player availability, wages or a club’s willingness to sell. BlueScout applies three transparent rules.

1. Match provider IDs using unambiguous Reep identifiers and check dates of birth when available. For each season, use the latest estimate at its cutoff if positive, excluding ambiguous dates. The [Transfermarkt archive](https://github.com/dcaribou/transfermarkt-datasets) [paused updates](https://github.com/dcaribou/transfermarkt-datasets/discussions/383). Its latest player valuation is June 12, 2026. Of 2,343 players with minutes in 2026/27, 1,842 have a value within 365 days of the cutoff. A missing or older value excludes a player from recommendations. It never becomes a zero price.
2. Players valued at €100m or more appear in **Long Shot**, even with a bigger budget. This is an adjustable price threshold in [the valuation importer](../bluescout/market.py). Actual transfer feasibility is unknown.
3. The plan stores euros. GBP and USD use the last [ECB reference rates](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.xml) on or before that season’s last recorded match. Changing currency preserves the total. Planning a player deducts the full estimate once across all roles. Lowering a budget below the planned spend flags the shortfall.

## What powers the dashboard

| Layer | What happens |
| --- | --- |
| Python and pandas | Validate player-match keys and minutes, resolve IDs, attach dated values with `merge_asof`, infer roles, normalize per 90, calculate within-role ranks and combine weights. |
| SQLite | Aggregate 130,641 appearances across 4,206 matches into 7,742 player-seasons. Separate aggregations avoid duplicating expected goals. A `ROW_NUMBER()` window chooses the latest club when players transfer. |
| NumPy and scikit-learn | Weight and normalize percentile vectors for cosine similarity. A NumPy fallback supports builds without scikit-learn. |
| HTML, CSS and JavaScript | Search the embedded snapshot, assign players to positions, score similar profiles, draw SVG charts and export PDF and CSV reports locally. |

### Finding similar players

For a given role and season, multiply each percentile by the square root of its role weight. Divide the vector by its Euclidean length. The dot product of two resulting vectors measures how closely those players share a profile shape. A second term checks how close they are in level, so a player at the 20th percentile everywhere cannot be a perfect match for someone at the 90th everywhere.

**Similarity** = 60 × cosine similarity + 0.40 × (100 − weighted mean absolute percentile gap).

Players need 270+ minutes and at least four measured stats. A single missing value receives 50. Zero-length vectors are excluded. The paired radar requires all five values. Similarity is a screening score and has no probability interpretation.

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

| Contribution | Source |
| --- | --- |
| Match events, minutes and starting positions | Opta player statistics via [Pannadata by peteowen1](https://github.com/peteowen1/pannadata), including errors leading to goals. |
| Expected goals and assists | Panna models from the [Pannadata release](https://github.com/peteowen1/pannadata/releases/tag/opta-latest). Expected goals exclude penalties. |
| Player identity | [Reep](https://reep.football/downloads) links player IDs across providers. [Reep v0](https://github.com/withqwerty/reep) supplies additional ID links, photo IDs and missing profile details. |
| Valuations and player attributes | [Transfermarkt via dcaribou](https://github.com/dcaribou/transfermarkt-datasets) provides historical values in euros, preferred foot, birth date, registered position and citizenship where available. Values run through June 12, 2026. |
| Currency conversion | [European Central Bank reference rates](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.xml) for GBP and USD, as of each season’s last match in the snapshot. |
| Portraits and badges | The app requests portraits from [FotMob](https://www.fotmob.com/), the [Premier League](https://www.premierleague.com/) and [Sofascore](https://www.sofascore.com/) at runtime. FotMob provides the club crests and the five league logos bundled in the dashboard. |
| Type and flags | [Inter](https://github.com/rsms/inter) ([font license](../web/assets/inter-LICENSE.txt)) and [flag-icons by Panayiotis Lipiridis](https://github.com/lipis/flag-icons) ([icon license](../web/assets/flags-LICENSE.txt)). |

The listed country comes from Transfermarkt citizenship or Reep nationality. We matched 3,727 of 4,133 profiles. Unknowns stay blank. A flag may differ from the national side a player represents.

The [screenshots](screenshots/) show BlueScout running locally with sample scouting notes. The player portraits and club crests in these captures loaded from [FotMob](https://www.fotmob.com/). The app shows initials if a portrait cannot load.

### Reuse of data and images

BlueScout is an independent student project. The clubs, leagues and data providers do not sponsor or endorse it. The [data files](../data/) include match and player records, and the [league logos](../web/assets/leagues.json) are embedded in the app.

Public access does not grant a license to redistribute these materials. [FotMob’s terms](https://www.fotmob.com/tos.txt) require express written consent for reuse of its content. Check each provider’s terms and obtain the necessary permissions before republishing data, exports, artwork or screenshots.

### Position eligibility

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

### Project layout

| Location | Purpose |
| --- | --- |
| [app.py](../app.py) | Build and open the local dashboard. Regenerating `BlueScout.html` replaces any edits to it. |
| [analyze_transfers.py](../analyze_transfers.py) | Compare defender combinations under the same cap using SciPy. |
| [bluescout/](../bluescout/) | [SQL aggregation](../bluescout/scouting.sql), [scoring](../bluescout/analytics.py), [role weights](../bluescout/profiles.py), [starting positions](../bluescout/starts.py), [lineups](../bluescout/lineups.py) and [validation](../bluescout/validate_roles.py). |
| [data/](../data/) | Match appearances, expected stats, player profiles, countries, recruitment estimates and exchange rates. [Match](../bluescout/prepare.py) and [market](../bluescout/market.py) importers rebuild these files separately. |
| [web/](../web/) | Dashboard HTML, styles, JavaScript, local assets and licenses. |
| [tests/](../tests/) | [Python tests](../tests/test_scout.py) for the inputs and calculations, and [browser checks](../tests/browser.py) for the dashboard. |

Run these checks from the project root. The second command prints the [ranking stability study](research.md#do-the-rankings-carry-over).

```sh
python -m unittest -v
python -m bluescout.validate_roles
```

### Optional browser checks

After the build, run the following commands in the same environment. These checks use a temporary browser profile with networking disabled. They check 1,728 lineups across 288 club-seasons, 69 role-season pairs, 344 stat labels, PDF and CSV downloads, budget arithmetic, previews, chart selection, theme persistence, offline league logos, tier cutoffs and phone layouts.

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser.py
```

### Optional data refresh

The bundled snapshot is sufficient to run the dashboard. For a new snapshot, run all three commands together.

```sh
python -m bluescout.prepare
python -m bluescout.market
python app.py --data new_data --no-open
```

The import downloads several hundred MB into `raw/` and builds `new_data/` separately. Use the same new `--cache` folder for both import commands to refresh upstream files. If Reep bridges are unavailable, the importer falls back to Reep v0 with reduced ID coverage. Upstream releases change and may be out of sync. The importer checks minutes and player identities before combining the data. Check source credits, coverage, dates and tests before adopting new data. Run `python app.py` again to return to the bundled data.
