<h1 align="center">⚽ BlueScout</h1>

<p align="center">
  <strong>Plan transfers within your club’s budget.</strong><br>
  Compare players across Europe’s top five leagues and test signings in your starting eleven.<br>
  <a href="https://bluescout.basic-calf-3387.chatgpt.site">Open BlueScout</a>
</p>

💙 I’m [Yaseen Benharrats](https://github.com/YaseenBenh), a data science student at the University of Pittsburgh and a Chelsea fan. I’ve said *“We need to sign someone”* so often that I figured I owed the club a shortlist.

I built BlueScout for Chelsea’s **2026/27** squad. Now you can scout for **all 96 clubs** in the Premier League, La Liga, Serie A, Bundesliga and Ligue 1.

## 🌟 Scouting highlights

| 🔎 Discover · Find players across 23 roles | 🏟️ Squad · Try signings in six formations |
| --- | --- |
| [![Borna Sosa’s portrait, left-back stats and a chart comparing 137 players by minutes and role fit](docs/screenshots/discover.jpg)](docs/screenshots/discover.jpg) | [![Chelsea’s starting eleven and bench with Sosa and Aït Boudlal highlighted on the pitch](docs/screenshots/squad.jpg)](docs/screenshots/squad.jpg) |

<details>
<summary>💰 <strong>Budget</strong> · Set your spending limit and filter players by role and performance.</summary>

![Chelsea’s budget search with six left backs, their portraits and estimated values](docs/screenshots/budget.jpg)

</details>

<details>
<summary>📊 <strong>Compare</strong> · See two players side by side across five stats for their role.</summary>

![Maximilian Mittelstädt and Borna Sosa with a radar chart comparing their left-back percentiles](docs/screenshots/compare.jpg)

</details>

<details>
<summary>📋 <strong>Shortlist</strong> · Save targets, add notes and export a scouting report.</summary>

![Three defenders with portraits, scouting notes and review priorities](docs/screenshots/shortlist.jpg)

</details>

## 🔵 One defender or two for Chelsea?

I tested [10,288 defensive pairs](docs/guide.md#reproduce-the-transfer-study) in a 4-3-3. **Borna Sosa and Abdelhamid Aït Boudlal** gave Chelsea a lineup fit of **72.7/100**, up from **70.2** with Maximilian Mittelstädt alone. The pair cost an estimated **£2.51m less**.

## 🚀 Run locally with Python 3.12

```sh
python -m pip install -r requirements.txt
python app.py
```

The dashboard opens in your browser. Pick your club and set a budget to start.

**🛠️ Tools** · [SQLite](bluescout/scouting.sql) aggregates 130,641 appearances. [Python and pandas](bluescout/analytics.py) rank players by role, [SciPy](analyze_transfers.py) optimizes lineups and [JavaScript](web/) powers the dashboard.

**📚 Data** · [Pannadata](https://github.com/peteowen1/pannadata) match stats, [Reep](https://reep.football/downloads) player IDs, [Transfermarkt via dcaribou](https://github.com/dcaribou/transfermarkt-datasets) valuations and [ECB](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.xml) exchange rates.

**Data snapshot** · Matches through Dec 14, 2026 · Estimated values through Jun 12, 2026

**📷 Images** · FotMob, Premier League and Sofascore. Third-party data and artwork remain subject to their owners’ terms.

[User guide](docs/guide.md) · [Credits and usage terms](docs/guide.md#scope-and-sources) · [Model validation](docs/research.md#do-the-rankings-carry-over)

**Does your team need help too?** [Try a scouting brief](docs/guide.md#try-a-chelsea-scouting-brief) and see who makes your shortlist. ⚽
