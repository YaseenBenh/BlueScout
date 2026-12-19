# BlueScout

Football recruitment analysis across five European leagues. Compare players in **23 roles**, test a signing in six formations and see how much of a transfer budget remains.

[Python analysis](analyze_transfers.py) · [SQL query](scouting.sql) · [Squad view](docs/squad.jpg) · [User guide](docs/guide.md) · [Validation](docs/research.md)

## Chelsea's choice under £15.04 million

In the partial 2026/27 season, left back was Chelsea's biggest gap in a 4-3-3. Could two defenders improve the starting lineup more than the highest-rated affordable left back?

The [Python study](docs/guide.md#reproduce-the-transfer-study) compared **81 single signings and 10,288 pairs** under the same spending limit. Of those pairs, 265 beat the single-player benchmark.

| Transfer plan | Estimated cost | Starting XI fit / 100 |
| --- | ---: | ---: |
| Current squad | £0 | 65.9 |
| Maximilian Mittelstädt | £15.04m | 70.2 |
| Borna Sosa | £2.51m | 69.9 |
| **Borna Sosa + Abdelhamid Aït Boudlal** | **£12.53m** | **72.7** |

![Best achievable lineup scores at each spending limit. The two-defender plan reaches 72.7 at £12.53m. The single signing reaches 70.2 at £15.04m.](docs/chelsea.png)

**Scouting decision.** Review Sosa and Aït Boudlal on video. Their combined estimate is £2.51m lower and their lineup scores 2.5 points higher than Mittelstädt's. Both played fewer than 900 minutes, so a stricter playing-time filter changes the recommendation. XI fit measures positional coverage. Actual fees, wages and match outcomes remain unknown.

## Run it with Python 3.12

```sh
python -m pip install -r requirements.txt
python analyze_transfers.py
python app.py
```

The first script prints the study. The second builds and opens the dashboard. New plans start at £0.

## How it works

- [SQL](scouting.sql) aggregates 130,641 appearances from 4,133 players. [Python and pandas](app.py) check the joins and calculate per-90 statistics and role percentiles.
- [Position scoring](lineups.py) supplies the dashboard and the SciPy lineup analysis. [Validation](validate_roles.py) checks how well player rankings carry over between seasons.
- [JavaScript](web/tactics.js) recalculates the lineup as you change formation or try a signing in the browser.

[Data sources and limits](docs/guide.md#scope-and-sources) · Private snapshot through December 14, 2026. Market estimates through June 12, 2026.
