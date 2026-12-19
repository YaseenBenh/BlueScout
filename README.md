# BlueScout

Find players who fit your tactics and budget across **23 roles and five European leagues**.

Built by [Yaseen Benharrats](https://github.com/YaseenBenh), a University of Pittsburgh data science student and Chelsea fan.

| Discover · Compare role fit and minutes played | Squad · Preview signings in your formation |
| --- | --- |
| [![Borna Sosa’s left-back profile and a scatter plot of playing time against role fit](docs/screenshots/discover.jpg)](docs/screenshots/discover.jpg) | [![Chelsea’s 4-3-3 with Sosa and Aït Boudlal highlighted on the pitch](docs/screenshots/squad.jpg)](docs/screenshots/squad.jpg) |

## Should Chelsea sign one defender or two?

Left back was Chelsea’s biggest gap in a 4-3-3. I tested [10,288 pairs](docs/guide.md#reproduce-the-transfer-study) against the highest-rated left back under £50m, Maximilian Mittelstädt. Pairing **Borna Sosa and Abdelhamid Aït Boudlal** raised the lineup score from **70.2 to 72.7** for an estimated **£2.51m less**. Both played under 900 minutes, so I’d review them on film.

<details>
<summary>See Budget, Compare and Shortlist</summary>

**Budget** · Set a spending limit and filter targets by role and performance.

![Chelsea searching for a left back with a £50m starting budget](docs/screenshots/budget.jpg)

**Compare** · See where two players rank against others in the same role.

![Mittelstädt and Sosa compared on five left-back statistics](docs/screenshots/compare.jpg)

**Shortlist** · Prioritize targets, add notes and export scouting reports.

![Three saved defenders with example scouting notes and priorities](docs/screenshots/shortlist.jpg)

</details>

## Run locally · Python 3.12

```sh
python -m pip install -r requirements.txt
python app.py
```

[SQLite](bluescout/scouting.sql) aggregates 130,641 appearances. [Python and pandas](bluescout/analytics.py) rank players by role, [SciPy](analyze_transfers.py) optimizes lineups and [JavaScript](web/) runs the dashboard.

**Data** · [Pannadata](https://github.com/peteowen1/pannadata) match stats, [Reep](https://reep.football/downloads) player IDs, [Transfermarkt via dcaribou](https://github.com/dcaribou/transfermarkt-datasets) valuations and [ECB](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.xml) exchange rates.

Private snapshot · Matches through Dec 14, 2026 · Valuations through Jun 12, 2026

[User guide](docs/guide.md) · [Sources and image credits](docs/guide.md#scope-and-sources) · [Model validation](docs/research.md#do-the-rankings-carry-over)
