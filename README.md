# BlueScout

BlueScout is a football scouting app that helps you spot gaps in your lineup and find signings within budget.

I’m [Yaseen Benharrats](https://github.com/YaseenBenh), a University of Pittsburgh data science student and Chelsea fan. I’ve said *“We need to sign someone”* so often that I figured I owed the club a shortlist.

I started with Chelsea’s **2026/27** squad. Now you can scout for **all 96 clubs** in the Premier League, La Liga, Serie A, Bundesliga and Ligue 1.

| Discover · Find players across 23 roles | Squad · Test signings in six formations |
| --- | --- |
| [![Borna Sosa’s left-back profile and a scatter plot of playing time against role fit](docs/screenshots/discover.jpg)](docs/screenshots/discover.jpg) | [![Chelsea’s 4-3-3 with Sosa and Aït Boudlal highlighted on the pitch](docs/screenshots/squad.jpg)](docs/screenshots/squad.jpg) |

<details>
<summary><strong>Budget</strong> · Filter players by price and performance.</summary>

![Chelsea searching for a left back with a £50m starting budget](docs/screenshots/budget.jpg)

</details>

<details>
<summary><strong>Compare</strong> · See how two players stack up in the same role.</summary>

![Mittelstädt and Sosa compared on five left-back statistics](docs/screenshots/compare.jpg)

</details>

<details>
<summary><strong>Shortlist</strong> · Save targets, add scouting notes and export reports.</summary>

![Three saved defenders with example scouting notes and priorities](docs/screenshots/shortlist.jpg)

</details>

## Who made my Chelsea shortlist?

I tested [10,288 defensive pairs](docs/guide.md#reproduce-the-transfer-study) for Chelsea’s 4-3-3. With **Borna Sosa and Abdelhamid Aït Boudlal**, the lineup scored **72.7/100** versus **70.2** with Maximilian Mittelstädt alone. The pair cost an estimated **£2.51m less**.

## Run locally · Python 3.12

```sh
python -m pip install -r requirements.txt
python app.py
```

[SQLite](bluescout/scouting.sql) aggregates 130,641 appearances. [Python and pandas](bluescout/analytics.py) rank players by role, [SciPy](analyze_transfers.py) optimizes lineups and [JavaScript](web/) runs the dashboard.

**Data** · [Pannadata](https://github.com/peteowen1/pannadata) match stats, [Reep](https://reep.football/downloads) player IDs, [Transfermarkt via dcaribou](https://github.com/dcaribou/transfermarkt-datasets) valuations and [ECB](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.xml) exchange rates.

Private snapshot · Matches through Dec 14, 2026 · Valuations through Jun 12, 2026

[User guide](docs/guide.md) · [Sources and image credits](docs/guide.md#scope-and-sources) · [Model validation](docs/research.md#do-the-rankings-carry-over)

**Does your team need help too?** [Try a scouting brief](docs/guide.md#try-a-chelsea-scouting-brief) to build your shortlist.
