let detailedSquad = false;
function roleReview() {
  const available = remaining(),
    planned = new Set(ledger().ids);
  const clubPlayers = players.filter(
    (p) => p.season === state.year && p.club === state.club,
  );
  const known = clubPlayers.filter((p) => p.age != null);
  const average = known.length
    ? (known.reduce((s, p) => s + p.age, 0) / known.length).toFixed(1)
    : "—";
  const starters = [...clubPlayers].sort((a, b) => b.mins - a.mins);
  const rolesToCheck = detailedSquad
    ? roles
    : [
        "Goalkeeper",
        "Right Back",
        "Center Back",
        "Left Back",
        "Defensive Midfielder",
        "Central Midfielder",
        "Attacking Midfielder",
        "Right Winger",
        "Left Winger",
        "Striker",
      ];
  const groups = rolesToCheck
    .map((role) => {
      const all = roleRows(state.year, role).map(entry);
      const here = all
        .filter((p) => p.club === state.club && p.fit != null)
        .sort((a, b) => b.fit - a.fit || b.mins - a.mins);
      const top = here[0];
      const target = all
        .filter(
          (p) =>
            p.club !== state.club &&
            p.mins >= 450 &&
            p.fit != null &&
            classify(p) === "priced" &&
            p.eur <= available + 1e-6 &&
            !planned.has(p.player_id),
        )
        .sort((a, b) => b.fit - a.fit || b.mins - a.mins)[0];
      return { role, top, count: here.length, target };
    })
    .sort((a, b) => (a.top?.fit ?? -1) - (b.top?.fit ?? -1));
  const strongest = groups.at(-1),
    weakest = groups.find((g) => g.top);
  $("view").innerHTML = `<section class="card squadHero">
 <div>${crest(state.club, 54)}<div><h2>${h(state.club)}</h2><p>${clubPlayers.length} players with minutes · Average age ${average} (${known.length} known)</p></div></div>
 <div><div>Highest role fit<b>${strongest.top ? strongest.role + " · " + strongest.top.fit : "—"}</b></div><div>Lowest rated role<b>${weakest ? weakest.role + " · " + weakest.top.fit : "—"}</b></div></div></section>
 <div class="squadGrid"><section class="card"><div class="resultsHead"><h2>Role review</h2><button class="textbtn" onclick="go('budget')">${money(remaining())} left ${icon("right", 15)}</button></div>
 <p class="deck">See how your best player in each role compares with the highest-rated affordable option. Select a row to explore alternatives.</p>
 <div class="squadSwitch switcher"><button aria-pressed="${!detailedSquad}" onclick="detailedSquad=false;squad()">10 positions</button>
 <button aria-pressed="${detailedSquad}" onclick="detailedSquad=true;squad()">All 23 roles</button></div>
 <div class="srow squadLabels"><span>Role</span><span>Best at club</span><span>External option</span></div>
 ${groups
   .map(
     (
       g,
     ) => `<button class="srow" onclick="roleBudget(${roles.indexOf(g.role)})"><span><b>${g.role}</b><em>${g.count ? g.count + " rated" : "No qualifying player"}</em></span>
 <span>${g.top ? `${h(g.top.name)}<em>${g.top.fit} fit · ${comma(g.top.mins)} min</em>` : "—"}</span>
 <span>${g.target ? `${h(g.target.name)}<em>${g.target.fit} fit · ${money(g.target.eur)}</em>` : "—"}</span></button>`,
   )
   .join("")}
 <div class="help">Internal players need 270 minutes. External options need 450 minutes and a recent estimate within budget. Long Shots are excluded. Players can qualify for several roles. A lower score is a prompt to review the position.</div></section>
 <aside class="card"><div class="resultsHead"><h2>Most minutes</h2></div>${starters
   .slice(0, 10)
   .map(
     (p) =>
       `<div class="regular">${photo(p)}<span>${h(p.name)}<em>${h(p.slot || "Unlisted")}</em></span><b>${comma(p.mins)}</b></div>`,
   )
   .join(
     "",
   )}<div class="help">Season totals include minutes at previous clubs. Players appear under their latest club.</div></aside></div>`;
}
function roleBudget(index) {
  state.role = roles[index];
  state.left = state.right = state.pick = null;
  request = defaultRequest();
  clearRules();
  go("budget");
}
function about() {
  openModal(
    "About BlueScout",
    `<p>BlueScout is an independent football recruitment project by Yaseen Benharrats, a data science student at the University of Pittsburgh and a Chelsea supporter.</p>
 <h4>Who should your club watch next?</h4><p>Choose a club in any of the five leagues and one of 23 roles. Discover compares players across five European leagues. Your own squad stays available in Compare. Use Budget to test a recruitment brief and Shortlist to keep notes for your next video review.</p>
 <h4>Read a report</h4><p><b>Per 90</b> puts different minutes on the same scale. Two goals in 180 minutes means one goal per 90. <b>Percentile</b> describes one stat relative to players in that role. The 90th percentile is around the top tenth. For errors, lower is better.</p>
 <p><b>Role fit</b> combines five ranks using different weights for each role. Scores use the same group of players even when you filter. Film review helps check the movements the numbers miss.</p>
 <h4>Tactical profile</h4><p>Open a player in Discover, then choose Tactical profile. Compare role scores, starting positions and performance across shapes. The pitch marks starts. Inferred shapes and player movement need video review.</p>
 <h4>Try a signing</h4><p>Squad builds an XI for each formation. A star marks the best automatic fit. Choose a starter to swap players or select Try in XI to preview a move. Planning the signing deducts the estimated value from your budget.</p>
 <h4>Under the hood</h4><p>Python and pandas check records, match player IDs, calculate rates and rank statistics. SQLite sums appearances and selects each player’s latest club. JavaScript runs searches on this device. Briefs stay on your device and saved lists use this browser.</p>
 <p>BlueScout has no affiliation with clubs or leagues. It cannot verify sales, contracts or asking prices.</p>
 <button class="textbtn" onclick="method()">Explore scoring</button> · <button class="textbtn" onclick="sources()">Data sources & coverage</button>`,
  );
}
