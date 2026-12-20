"use strict";
const $ = (id) => document.getElementById(id);
const data = JSON.parse($("data").textContent);
const players = data.players.map((values, i) =>
  Object.assign(
    { i },
    Object.fromEntries(data.headers.map((k, j) => [k, values[j]])),
  ),
);
const years = Object.keys(data.roles)
  .map(Number)
  .sort((a, b) => b - a);
const roles = Object.keys(data.profiles);
const positions = {
  ST: "Striker",
  SS: "Second striker",
  RW: "Right winger",
  LW: "Left winger",
  AM: "Attacking midfield",
  CM: "Central midfield",
  DM: "Defensive midfield",
  CB: "Center back",
  RB: "Right back",
  LB: "Left back",
  LWB: "Left wing-back",
  RWB: "Right wing-back",
  GK: "Goalkeeper",
};
const labels = {
  xg: "Expected goals¹",
  np: "Goals¹",
  sot: "Shots on target",
  box: "Touches in the box",
  layoffs: "Layoffs completed",
  xa: "Expected assists",
  key: "Chances created",
  big: "Big chances created",
  int: "Interceptions",
  tack: "Tackles won",
  save: "Save rate",
  sweep: "Sweeper actions",
  long: "Long passes completed",
  accuracy: "Pass accuracy",
  drib: "Dribbles completed",
  cross: "Crosses completed",
  entry: "Attacking third entries",
  rec: "Ball recoveries",
  duel: "Duels won",
  claims: "High balls claimed",
};
const leagues = [
  "Premier League",
  "La Liga",
  "Serie A",
  "Bundesliga",
  "Ligue 1",
];
const paths = {
  discover: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  compare: '<path d="M3 7h17l-4-4m5 14H4l4 4M4 17l4-4M20 7l-4 4"/>',
  list: '<path d="M6 3h12a1 1 0 0 1 1 1v17l-7-5-7 5V4a1 1 0 0 1 1-1Z"/>',
  book: '<path d="M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14"/>',
  shield:
    '<path d="m12 2 9 3v6q-1 7-9 11-8-4-9-11V5z"/><path d="m8 12 3 3 5-6"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  reset: '<path d="M4 10a8.5 8.5 0 1 1 2 8M4 4v6h6"/>',
  trend: '<path d="m2 17 7-7 4 4 9-10m-7 0h7v7"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.3"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  target:
    '<rect x="3" y="2" width="18" height="20" rx="2"/><path d="M3 12h18M8 2v4h8V2M8 22v-4h8v4"/><circle cx="12" cy="12" r="2.7"/>',
  globe:
    '<path d="M7 3h10v6a5 5 0 0 1-10 0zM7 5H3v2q0 5 5 5M17 5h4v2q0 5-5 5M12 14v5m-5 2h10m-8 0v-2h6v2"/>',
  graph:
    '<path d="M3 3v18h18"/><circle cx="8" cy="13" r="1.4"/><circle cx="12" cy="8" r="1.4"/><circle cx="16" cy="15" r="1.4"/><circle cx="19" cy="5" r="1.4"/>',
  table: '<path d="M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1"/>',
  squad:
    '<circle cx="9" cy="8" r="3.5"/><path d="M2 20v-1a7 5.5 0 0 1 14 0v1M15 5a3.5 3.5 0 0 1 0 6.5m2 3q5 1 5 5"/>',
  budget:
    '<path d="M19 7V4a1 1 0 0 0-1-1L5 5a2 2 0 0 0-2 2v11q0 2 2 2h15V8H5M20 11h-5a2.5 2.5 0 0 0 0 5h5z"/>',
  send: '<path d="M21 3 10 14m11-11-7 18-4-7-7-4Z"/>',
  user: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  brief:
    '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 7V3h8v4M2 13h20m-10-1v3"/>',
  check: '<path d="m4 13 5 5L20 6"/>',
  filters:
    '<path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>',
  plus: '<path d="M4 12h16M12 4v16"/>',
};
const icon = (key, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true">${paths[key]}</svg>`;
document
  .querySelectorAll("[data-icon]")
  .forEach((i) => (i.innerHTML = icon(i.dataset.icon)));
const h = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const norm = (v) =>
  v
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
const comma = (n) => n.toLocaleString("en-US");
const season = (y) => y + "/" + String(y + 1).slice(-2);
const when = (date) =>
  new Date(date + "T12:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const metric = (k) => labels[k] || data.metrics[k][0];
const isPct = (k) => data.percent.includes(k);
const fmt = (p, k) =>
  p[k] == null ? "—" : isPct(k) ? p[k].toFixed(1) + "%" : p[k].toFixed(2);
const photo = (p, cls = "") => {
  const urls = [];
  if (p.fotmob)
    urls.push(
      "https://images.fotmob.com/image_resources/playerimages/" +
        p.fotmob +
        ".png",
    );
  if (p.league === leagues[0] && p.numeric)
    urls.push(
      "https://resources.premierleague.com/premierleague25/photos/players/110x140/" +
        p.numeric +
        ".png",
    );
  if (p.sofascore)
    urls.push(
      "https://img.sofascore.com/api/v1/player/" + p.sofascore + "/image",
    );
  const initials = p.name
    .split(" ")
    .slice(0, 2)
    .map((t) => t[0])
    .join("");
  return `<span class="face ${cls}"><span>${h(initials)}</span>${urls.length ? `<img alt="${h(p.name)}" src="${h(urls.shift())}" data-next="${h(urls.join(" "))}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onload="this.previousElementSibling.hidden=true" onerror="retry(this)">` : ""}</span>`;
};
function retry(img) {
  const u = img.dataset.next.split(" ").filter(Boolean);
  if (!u.length) {
    img.remove();
    return;
  }
  img.src = u.shift();
  img.dataset.next = u.join(" ");
}
const opt = (v, t, active) =>
  `<option value="${h(v)}" ${String(active) === String(v) ? "selected" : ""}>${h(t)}</option>`;

const groups = [
  "Forwards",
  "Wingers",
  "Midfielders",
  "Defenders",
  "Goalkeepers",
];
function options(k) {
  switch (k) {
    case "role":
      return [0, 4, 10, 16, 22]
        .map(
          (i, j, a) =>
            `<optgroup label="${groups[j]}">${roles
              .slice(i, a[j + 1])
              .map((r) => opt(r, r, state.role))
              .join("")}</optgroup>`,
        )
        .join("");
    case "year":
      return years.map((y) => opt(y, season(y), state.year)).join("");
    case "window":
      return ["January", "Summer"]
        .map((w) => opt(w, w + " " + (state.year + 1), state.window))
        .join("");
    case "min":
      return [
        [0, "Any minutes"],
        [270, "270+ min"],
        [450, "450+ min"],
        [600, "600+ min"],
        [900, "900+ min"],
        [1200, "1,200+ min"],
        [1800, "1,800+ min"],
        [2400, "2,400+ min"],
      ]
        .map(([v, t]) => opt(v, t, state.min))
        .join("");
    case "age":
      return [0, 19, 21, 23, 25, 27, 30, 32]
        .map((n) => opt(n, n ? n + " or younger" : "All ages", state.age))
        .join("");
  }
}
const field = (k, label, pic) =>
  `<label class="field ${k}">${icon(pic, 19)}<span>${label}<select title="${label}" id="${k}" onchange="setFilter('${k}',this.value)">${options(k)}</select></span>${icon("chev", 15)}</label>`;
const defaults = {
  league: "",
  min: 450,
  age: 0,
  query: "",
  rising: false,
  page: 0,
  sort: "fit",
};
const state = {
  ...defaults,
  year: years[0],
  window: "January",
  role: "Striker",
  club: "Chelsea",
  view: "discover",
  chart: false,
  returnTo: "discover",
  pick: null,
  left: null,
  right: null,
};
let list = {},
  persistent = true,
  pool = [],
  visible = [],
  peers = 0,
  byId = {},
  timer;
const storeKey = "bluescout.scout.lists.v2";
try {
  list = JSON.parse(localStorage.getItem(storeKey) || "{}");
} catch {
  persistent = false;
}
const plan = () => [state.club, state.year, state.window].join("|");
const saved = () => list[plan()] || [];
const getSaved = (p, r = state.role) =>
  saved().find((e) => e.id === p.player_id && e.role === r);
const roleRows = (year = state.year, role = state.role) =>
  data.roles[year]?.[role]?.rows || [];
function entry(row) {
  const [index, fit, ...pct] = row;
  return { ...players[index], fit, pct };
}
function refresh() {
  const prev = new Map(
    roleRows(state.year - 1).map((row) => [
      players[row[0]].player_id,
      entry(row),
    ]),
  );
  pool = roleRows().map(entry);
  byId = {};
  peers = data.roles[state.year][state.role].peers;
  for (const p of pool) {
    p.prev = prev.get(p.player_id);
    byId[p.i] = p;
    p.gain =
      p.fit != null && p.prev?.fit != null
        ? +(p.fit - p.prev.fit).toFixed(1)
        : null;
  }
  pool.sort(
    (a, b) =>
      (b.fit ?? -1) - (a.fit ?? -1) ||
      b.mins - a.mins ||
      a.name.localeCompare(b.name),
  );
}
function eligibleSearch(s) {
  return pool.filter(
    (p) =>
      p.club !== s.club &&
      (!s.league || p.league === s.league) &&
      p.mins >= s.min &&
      (!s.age || (p.age != null && p.age <= s.age)) &&
      (!s.rising || (p.gain >= 10 && p.prev.mins >= s.min)),
  );
}
function filter() {
  const s = state;
  visible = eligibleSearch(s).filter(
    (p) => !s.query || norm(p.name + " " + p.club).includes(norm(s.query)),
  );
  if (s.sort === "mins") visible.sort((a, b) => b.mins - a.mins);
  if (s.sort === "age") visible.sort((a, b) => (a.age ?? 100) - (b.age ?? 100));
  if (s.sort === "growth")
    visible.sort((a, b) => (b.gain ?? -200) - (a.gain ?? -200));
  if (!visible.some((p) => p.i === s.pick)) s.pick = visible[0]?.i;
  const idx = visible.findIndex((p) => p.i === s.pick);
  s.page = Math.max(0, Math.floor(idx / 8));
}
function setFilter(k, v) {
  if (["min", "age", "year"].includes(k)) v = Number(v);
  state[k] = v;
  if (k === "role") clearRules();
  if (["club", "year", "window"].includes(k)) {
    // Each plan has a separate wallet. A previous text brief can have a different cap.
    request.text = request.feedback = "";
    request.entity = null;
    budgetTab = "matches";
    limit = 6;
  }
  if (["year", "role"].includes(k)) {
    if (state.year === years.at(-1)) {
      state.rising = false;
      state.sort = "fit";
    }
    state.query = "";
    state.left = state.right = null;
  }
  if (!["window"].includes(k)) state.pick = null;
  if (k === "club") state.right = null;
  render();
}
function reset() {
  filtersOpen = false;
  Object.assign(state, defaults, { pick: null });
  render();
}
function go(view) {
  if (view === "compare" && state.view === "discover") {
    state.left = state.pick;
    state.right = null;
  }
  if (view === "compare")
    state.returnTo = state.view === "compare" ? state.returnTo : state.view;
  state.view = view;
  render();
  scrollTo(0, 0);
}
function nav() {
  $("nav").innerHTML = [
    ["discover", "Discover"],
    ["budget", "Budget"],
    ["compare", "Compare"],
    ["squad", "Squad"],
    ["list", "Shortlist"],
  ]
    .map(
      ([k, t]) =>
        `<button class="${state.view === k ? "active" : ""}" onclick="go('${k}')">${icon(k)}${t}${k === "list" ? "<small>" + saved().length + "</small>" : ""}</button>`,
    )
    .join("");
}
function render() {
  dismissPicker(false);
  hideDefinition();
  chartObserver?.disconnect();
  refresh();
  filter();
  const s = state,
    cov = data.coverage.filter((c) => c.season === s.year);
  const clubs = clubsFor(s.year);
  if (!clubs.includes(s.club)) {
    s.club = clubs.includes("Chelsea") ? "Chelsea" : clubs[0];
    filter();
    notify("Club missing in this season. Showing " + s.club + ".");
  }
  document.documentElement.style.setProperty("--team", clubTone(s.club));
  $("homeBadge").innerHTML = crest(s.club, 21);
  $("club").innerHTML = leagues
    .map(
      (l) =>
        `<optgroup label="${h(l)}">${clubsFor(s.year, l)
          .map((t) => opt(t, t, s.club))
          .join("")}</optgroup>`,
    )
    .join("");
  $("club").onchange = (e) => setFilter("club", e.target.value);
  $("club").style.width = Math.max(7, Math.min(19, s.club.length + 2)) + "ch";
  nav();
  const titles = {
    discover: "Find players",
    compare: "Compare players",
    list: "Your shortlist",
    budget: "Budget builder",
    squad: s.club + " squad",
  };
  $("title").textContent = titles[s.view];
  $("sub").textContent =
    s.view === "list"
      ? s.club + " · " + s.window + " " + (s.year + 1) + " transfer plan"
      : s.view === "compare"
        ? "Choose two players and see how they fit the same role."
        : `${cov.reduce((a, c) => a + c.clubs, 0)} clubs · 5 leagues · Matches through ${when(
            cov
              .map((c) => c.date)
              .sort()
              .at(-1),
          )}`;
  if (s.view === "budget")
    $("sub").textContent =
      s.club + " · Find players who meet your priorities and budget.";
  if (s.view === "squad")
    $("sub").textContent =
      season(s.year) +
      " · " +
      roster()[0].league +
      " · " +
      roster().length +
      " players with minutes";
  $("planning").innerHTML =
    field("year", "Season", "calendar") +
    field("window", "Transfer window", "brief");
  $("filters").className = s.view;
  $("filters").innerHTML =
    s.view === "discover"
      ? `<div class="leagueRail" role="group" aria-label="League">${["", ...leagues].map((name, i) => `<button type="button" data-league="${h(name)}" aria-pressed="${s.league === name}" title="${h(name || "All leagues")}" aria-label="${h(name || "All leagues")}" onclick="setFilter('league',this.dataset.league);focusLeagueButton(${i})">${name ? leagueMark(name) : icon("globe", 18)}<span>${h(name || "All leagues")}</span></button>`).join("")}</div>`
      : "";
  if (s.view === "discover") discover();
  else if (s.view === "compare") compare();
  else if (state.view === "budget") renderPlanner();
  else if (state.view === "squad") squad();
  else shortlist();
}
let filtersOpen = false;
function focusLeagueButton(index) {
  document
    .querySelectorAll(".leagueRail button")
    [index]?.focus({ preventScroll: true });
}
function toggleFilters() {
  filtersOpen = !filtersOpen;
  $("refine").hidden = !filtersOpen;
  $("filterBtn").setAttribute("aria-expanded", String(filtersOpen));
}
function discover() {
  const extra =
    Number(state.age > 0) +
    Number(state.rising) +
    Number(state.min !== defaults.min);
  $("view").innerHTML = `<div class="grid"><section class="card results">
 <div class="resultsHead">
 <label class="search">${icon("discover", 18)}<input type="search" id="query" autocomplete="off" aria-label="Search the current results" placeholder="Search player or club" value="${h(state.query)}"></label>
 <label class="rolePick">${icon("target", 17)}<select id="role" aria-label="Scouting role" onchange="setFilter('role',this.value)">${options("role")}</select>${icon("chev", 14)}</label>
 <button id="filterBtn" aria-expanded="${filtersOpen}" aria-controls="refine" onclick="toggleFilters()">${icon("filters", 16)}Filters${extra ? ` <small>${extra}</small>` : ""}</button>
 </div>
 <div id="refine" ${filtersOpen ? "" : "hidden"}>
 ${field("min", "Playing time", "clock")}${field("age", "Age", "user")}
 ${state.year !== years.at(-1) ? `<button class="trend ${state.rising ? "on" : ""}" aria-pressed="${state.rising}" onclick="setFilter('rising',!state.rising)" title="Up at least 10 role points since last season with the selected minimum minutes in both seasons">${icon("trend", 16)} Breakout players</button>` : ""}
 <button class="reset" onclick="reset()" title="Reset filters">${icon("reset", 15)}Reset</button>
 </div>
 <div class="resulttools"><div class="switcher" aria-label="Candidate view">
 <button aria-pressed="${!state.chart}" onclick="setChart(false)">${icon("table", 15)}List</button>
 <button aria-pressed="${state.chart}" onclick="setChart(true)">${icon("graph", 15)}Graph</button></div>
 <span class="resultCount"><b id="count"></b>${state.min ? `<span> · ${comma(state.min)}+ min</span>` : ""}</span>
 <label class="sorting" ${state.chart ? "hidden" : ""}>Sort by <select aria-label="Sort results" onchange="setFilter('sort',this.value)">${[["fit", "Role fit"], ["mins", "Minutes"], ["age", "Youngest"], ...(state.year !== years.at(-1) ? [["growth", "Improvement"]] : [])].map(([v, t]) => opt(v, t, state.sort)).join("")}</select>${icon("chev", 13)}</label>
 <button class="exportList" aria-label="Export results" title="Export results as CSV" onclick="exportRows(false)">${icon("download", 16)}</button></div>
 <div id="rows"></div></section><aside id="detail" class="card"></aside></div>`;
  $("query").oninput = (e) => {
    state.query = e.target.value;
    state.pick = null;
    filter();
    rows();
  };
  rows();
}
function scoreBadge(p) {
  return `<span class="score ${p.fit == null ? "na" : p.fit < 60 ? "mid" : ""}">${p.fit ?? "—"}</span>`;
}
function saveIcon(p, r = state.role) {
  const on = getSaved(p, r);
  return `<button title="${on ? "Remove from" : "Add to"} shortlist" aria-label="${on ? "Remove" : "Save"} ${h(p.name)}" class="save ${on ? "on" : ""}" onclick="toggleSave(${p.i},${roles.indexOf(r)})">${icon("list", 19)}</button>`;
}
function crest(club, size = 16) {
  const id = data.crests[club];
  return id
    ? `<img alt="" class="crest" width="${size}" height="${size}" src="https://images.fotmob.com/image_resources/logo/teamlogo/${id}.png" referrerpolicy="no-referrer" onerror="this.remove()">`
    : "";
}
const who = (p) =>
  `<span class="id">${photo(p)}<span class="bio"><b>${h(p.name)}</b><span>${crest(p.club, 14)}${h(p.club)} <em>· ${h(p.league)}</em></span></span></span>`;
function rows() {
  $("count").textContent =
    visible.length + (visible.length === 1 ? " player" : " players");
  if (chartObserver) chartObserver.disconnect();
  if (state.chart) {
    graph();
    $("detail").innerHTML =
      byId[state.pick]?.fit != null ? report(byId[state.pick]) : "";
    return;
  }
  const end = Math.ceil(visible.length / 8);
  const slice = visible.slice(state.page * 8, state.page * 8 + 8);
  const growth = state.rising || state.sort === "growth";
  $("rows").innerHTML =
    (!slice.length
      ? `<div class="empty"><h3>No matches for these filters</h3>${searchHints(state.query, eligibleSearch(state), "query")}<p>Try more leagues, fewer minutes or another role.</p><button class="primary" onclick="reset()">Clear filters</button></div>`
      : `<div class="line headings"><span>Player</span><span>${growth ? "Change" : "Age"}</span><span><span class="longLabel">Minutes</span><span class="shortLabel">Min</span></span><span><span class="longLabel">Role fit</span><span class="shortLabel">Fit</span></span><span></span></div>` +
        slice
          .map(
            (
              p,
            ) => `<div class="line ${state.pick === p.i ? "selected" : ""}"><button class="rowpick" aria-label="Open ${h(p.name)} report" onclick="selectPlayer(${p.i})"></button>${who(p)}
 <span>${growth ? (p.gain == null ? "—" : (p.gain > 0 ? "+" : "") + p.gain) : (p.age ?? "—")}</span><span>${comma(p.mins)}</span><span>${scoreBadge(p)}</span>${saveIcon(p)}</div>`,
          )
          .join("") +
        `<div class="pager"><span>${state.page * 8 + 1}–${state.page * 8 + slice.length} of ${visible.length}</span>
 <button ${state.page ? "" : "disabled"} onclick="page(-1)">Previous</button><button ${state.page + 1 < end ? "" : "disabled"} onclick="page(1)">Next ${icon("right", 13)}</button></div>`) +
    `<div class="help">${state.rising ? "Up 10+ score points from last season, meeting the minutes filter in both. " : ""}${h(state.club)} players are kept for comparison. <button onclick="method()">How scoring works</button></div>`;
  $("detail").innerHTML = byId[state.pick]
    ? report(byId[state.pick])
    : '<div class="empty">Select a candidate to see their report.</div>';
}
function selectPlayer(i) {
  state.pick = i;
  rows();
  if (matchMedia("(max-width:900px)").matches)
    $("detail").scrollIntoView({ block: "start" });
}
function page(dir) {
  state.page += dir;
  state.pick = visible[state.page * 8].i;
  rows();
  document.querySelector(".results").scrollIntoView({ block: "nearest" });
}
const attributes = (p) =>
  [
    p.age != null ? p.age + " yrs" : null,
    p.foot
      ? p.foot === "both"
        ? "Both feet"
        : p.foot[0].toUpperCase() + p.foot.slice(1) + " foot"
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
const metrics = () => Object.keys(data.profiles[state.role].weights);
const footnote = () =>
  metrics().some((k) => ["np", "xg"].includes(k))
    ? "¹ Excludes penalties."
    : "";
function explain(k) {
  const [name, , text] = data.metrics[k];
  openModal(
    name,
    "<p>" +
      h(text) +
      ".</p><h4>Reading the number</h4><p>" +
      (isPct(k)
        ? "This is a percentage. For example, 75% means three out of four."
        : "Per 90 shows what the player averaged over a full match. For example, two goals in 180 minutes is one per 90.") +
      "</p><h4>Role fit</h4><p>" +
      (data.profiles[state.role].weights[k]
        ? "This stat accounts for " +
          data.profiles[state.role].weights[k] +
          "% of the " +
          h(state.role.toLowerCase())
        : "This extra filter has no weight in the role") +
      ' score.</p><p><button class="textbtn" onclick="method()">View all five weights</button></p>',
  );
}
const explainBtn = (k) =>
  `<button class="term" title="What does this mean?" onclick="explain('${k}')">${metric(k)}</button>`;
const isGK = () => state.role === "Goalkeeper";
function totals(p) {
  const stats = [
    ["Minutes", comma(p.mins)],
    ["Starts", p.starts],
    ...(isGK()
      ? [
          ["Saves", Math.round((p.stops * p.mins) / 90)],
          ["Conceded", p.conceded],
        ]
      : [
          ["Goals", p.goals],
          ["Assists", p.assists],
        ]),
  ];
  return `<div class="stats">${stats.map(([k, n]) => `<div><strong>${n}</strong>${k}</div>`).join("")}</div>`;
}
function strength(p) {
  if (p.fit == null) return `Under ${data.minimum} minutes. Too early to rank.`;
  const top = metrics()
    .map((k, i) => ({ key: k, rank: p.pct[i] }))
    .filter((x) => x.rank != null && x.key !== "errors")
    .sort((a, b) => b.rank - a.rank)[0];
  if (!top || top.rank < 50)
    return `Based on five stats across ${peers} players in this role.`;
  const measure =
    {
      xg: "expected goals excluding penalties",
      np: "goals excluding penalties",
      xa: "expected assists",
    }[top.key] || data.metrics[top.key][0].toLowerCase();
  return `Top ${Math.max(1, Math.ceil(100 - top.rank))}% for ${h(measure)}${isPct(top.key) ? "" : " per 90 minutes"}.`;
}
function report(p) {
  const own = !!getSaved(p);
  const bars = metrics()
    .map(
      (k, j) => `<div class="stat" title="${h(data.metrics[k][2])}">
 ${explainBtn(k)}<div class="track"><b style="width:${p.pct[j] ?? 0}%"></b></div><span class="pct">${ordinal(p.pct[j])}</span><strong>${fmt(p, k)}</strong></div>`,
    )
    .join("");
  return `<div class="hero"><div class="heroText"><span class="eyebrow">${leagueMark(p.league)}${h(p.club)} · ${h(p.league)}</span><h2>${h(p.name)}</h2><div>${nationality(p)}${h(attributes(p))}</div></div>${photo(p, "portrait")}</div>
 ${totals(p)}
 <div class="valuation">${valueDetails(p)}<button class="textbtn" onclick="go('budget')">${icon("budget", 15)} Budget</button></div>
 <div class="reportBody"><div class="reportTitle"><h3>${h(state.role)} fit</h3><button class="info" onclick="method()" aria-label="Explain role score">${icon("info", 16)}</button>
 <b>${p.fit ?? "—"}<span> / 100</span></b></div>
 <div class="fitLine"><span style="width:${p.fit ?? 0}%"></span></div>
 <p class="takeaway">${strength(p)}</p>
 <details class="statDetails"><summary>Player stats ${icon("chev", 16)}</summary>
 <p class="tiny">Ranks compare ${peers} players with ${data.minimum}+ minutes. Tap a stat for its definition.</p>
 <div class="stat statHead"><span>Stat</span><span></span><span>Rank</span><strong>Per 90 / %</strong></div>
 ${bars}${isGK() ? keeperExtra(p) : ""}<p class="tiny">${footnote()}</p></details>
 <div class="ctas"><button class="primary" onclick="go('compare')">${icon("compare")}Compare</button><button class="secondary" onclick="toggleSave(${p.i},${roles.indexOf(state.role)})">${icon(own ? "check" : "list")}${own ? "Saved" : "Shortlist"}</button></div>
 <div class="reportLinks"><button class="textbtn" onclick="similar(${p.i})">Find similar</button>
 <button class="textbtn" onclick="historyReport(${p.i})">Tactical profile</button>
 <button class="textbtn" onclick="downloadReport(${p.i})">${icon("download", 15)} PDF</button></div></div>`;
}
function compare() {
  const s = state;
  if (!byId[s.left]) s.left = visible[0]?.i ?? pool[0]?.i;
  if (!byId[s.right] || s.right === s.left) {
    const home = pool
      .filter((p) => p.club === s.club && p.i !== s.left)
      .sort((a, b) => b.mins - a.mins);
    s.right = home[0]?.i ?? pool.find((p) => p.i !== s.left)?.i;
  }
  const a = byId[s.left],
    b = byId[s.right];
  $("filters").innerHTML =
    field("role", "Scouting role", "target") +
    `<button class="textbtn" onclick="method()">How scoring works ${icon("info", 16)}</button>`;
  if (!a || !b) {
    $("view").innerHTML =
      '<div class="card empty">Choose a role with two eligible players.</div>';
    return;
  }
  const side = (
    p,
    key,
  ) => `<div class="side ${key}">${photo(p, "compareFace")}<div class="person"><span>${crest(p.club)}${h(p.club)} · ${h(p.league)}</span>
 <button class="playerSwap" title="Change player" onclick="choose('${key}')">${h(p.name)} ${icon("chev")}</button>
 <div>${nationality(p)}${h(attributes(p))}</div><div class="sideTools"><button class="change" onclick="similar(${p.i})">Find similar</button><button class="change" onclick="historyReport(${p.i})">Tactical profile</button></div></div></div>`;
  const price = (p) =>
    p.eur
      ? `${money(p.eur)}<small class="dateLine" ${p.club !== state.club && validPrice(p) && tierLabel(p) ? `tabindex="0" data-tip="${tierLabel(p) === "Planned" ? "Included in your plan" : bandInfo[spendBand(p)]}"` : ""}>${when(p.priced)}${validPrice(p) ? (p.club === state.club || !tierLabel(p) ? "" : " · " + tierLabel(p)) : " · Older estimate"}</small>`
      : "Unpriced";
  const errorCell = (p) =>
    `${fmt(p, "errors")}<small class="dateLine">${ordinal(p.pct[data.profiles[s.role].screen.indexOf("errors")])} ↓</small>`;
  const vals = (name, l, r, cls = "") =>
    `<div class="versus ${cls}"><strong>${l}</strong><span>${name}</span><strong>${r}</strong></div>`;
  const compareRow = (k, j) => {
    const cell = (p) =>
      `<div><b>${fmt(p, k)}<em>${ordinal(p.pct[j])}</em></b><div class="track"><b style="width:${p.pct[j] ?? 0}%"></b></div></div>`;
    return `<div class="versus bars" title="${h(data.metrics[k][2])}">${cell(a)}${explainBtn(k)}${cell(b)}</div>`;
  };
  $("view").innerHTML = `<section class="card compareBox">
 <div class="duo">${side(a, "left")}<span class="vs">VS</span>${side(b, "right")}</div>
 <div class="matchup">
 <div class="comparisonSummary">${summary(a, b)}</div>
 ${vals("Market estimate", price(a), price(b))}
 ${vals("Role fit / 100", a.fit ?? "—", b.fit ?? "—", "scores")}
 ${vals("Minutes played", comma(a.mins), comma(b.mins))}
 ${vals("Starts", a.starts, b.starts)}
 ${vals(isGK() ? "Saves" : "Goals", isGK() ? Math.round((a.stops * a.mins) / 90) : a.goals, isGK() ? Math.round((b.stops * b.mins) / 90) : b.goals)}
 <div class="vizSwitch switcher"><button aria-pressed="${!radarMode}" onclick="radarMode=false;compare()">Stats</button><button aria-pressed="${radarMode}" onclick="radarMode=true;compare()">Radar</button></div>
 ${
   radarMode
     ? radar(a, b)
     : ` <div class="sectionTitle">${metrics().some(isPct) ? "Per 90 minutes or %" : "Per 90 minutes"}</div>
 ${metrics().map(compareRow).join("")}
 ${isGK() ? vals(explainBtn("errors"), errorCell(a), errorCell(b)) : ""}
 <div class="tiny">Bars show percentile rank among ${peers} eligible players. Longer bars mean higher ranks.${isGK() ? " For errors, a lower rank is better." : ""} Select a stat for details. ${footnote()} ${a.fit == null || b.fit == null ? "No score below 270 minutes." : ""}</div>
`
 }
 <div class="bottomActions">${[a, b].map((p) => `<button class="secondary" onclick="toggleSave(${p.i},${roles.indexOf(s.role)})">${icon(getSaved(p) ? "check" : "list")}${getSaved(p) ? "Saved" : "Save"} ${h(p.name)}</button>`).join("")}</div>
 </div></section><div class="center"><button class="textbtn" onclick="go(state.returnTo)">Back to ${{ discover: "candidates", budget: "budget", list: "shortlist", squad: "squad" }[s.returnTo]}</button></div>`;
}
function choose(side) {
  const other = side === "left" ? state.right : state.left;
  openModal(
    "Choose a player",
    `<label class="search">${icon("discover")}<input type="search" placeholder="Search by player or club" aria-label="Player or club" id="matchSearch"></label><div id="choices"></div>`,
  );
  function results() {
    const q = norm($("matchSearch").value);
    const choices = pool.filter(
      (p) => p.i !== other && norm(p.name + " " + p.club).includes(q),
    );
    const home = choices.filter((p) => p.club === state.club);
    const away = choices.filter((p) => p.club !== state.club);
    $("choices").innerHTML =
      [
        [state.club, home],
        ["Other clubs", away],
      ]
        .map(([label, group]) =>
          group.length
            ? `<h4>${h(label)}</h4>` +
              group
                .slice(0, 35)
                .map(
                  (p) =>
                    `<button class="choice" onclick="state['${side}']=${p.i};closeModal();compare()">${who(p)}${scoreBadge(p)}</button>`,
                )
                .join("")
            : "",
        )
        .join("") ||
      searchHints(
        q,
        pool.filter((p) => p.i !== other),
        "matchSearch",
      ) ||
      "<p>No players found for this role.</p>";
    if (away.length > 35)
      $("choices").innerHTML +=
        '<p class="tiny">Showing the first 35 external players. Type a name to narrow the list.</p>';
  }
  $("matchSearch").oninput = results;
  $("matchSearch").focus();
  results();
}
function persist() {
  try {
    localStorage.setItem(storeKey, JSON.stringify(list));
    persistent = true;
  } catch {
    persistent = false;
  }
}
function notify(t) {
  $("toast").textContent = t;
  $("toast").className = "show";
  clearTimeout(timer);
  timer = setTimeout(() => ($("toast").className = ""), 3200);
}
function toggleSave(i, roleIndex) {
  const p = players[i],
    r = roles[roleIndex],
    hit = getSaved(p, r);
  list[plan()] = hit
    ? saved().filter((v) => v !== hit)
    : [...saved(), { id: p.player_id, role: r, note: "", status: "Monitor" }];
  persist();
  nav();
  if (state.view === "discover") rows();
  else if (state.view === "compare") compare();
  else if (state.view === "budget") renderPlanner();
  else if (state.view === "squad") squad();
  else shortlist();
  notify(
    (hit ? "Removed from " : "Saved to ") +
      state.window +
      " " +
      (state.year + 1) +
      (persistent ? "" : " · Session only"),
  );
}
function savedRows() {
  return saved().flatMap((item, index) => {
    const row = roleRows(state.year, item.role).find(
      (r) => players[r[0]].player_id === item.id,
    );
    return row ? [{ ...entry(row), ...item, index }] : [];
  });
}
const statuses = ["Priority target", "Monitor", "Further review", "Pass"];
function setStatus(index, value) {
  if (!statuses.includes(value)) return;
  saved()[index].status = value;
  persist();
  shortlist();
}
function shortlist() {
  const items = savedRows().sort(
    (a, b) =>
      statuses.indexOf(a.status || "Monitor") -
      statuses.indexOf(b.status || "Monitor"),
  );
  $("view").innerHTML =
    `<section class="card savedPanel"><div class="resultsHead"><h2>Saved reports <small>${items.length}</small></h2><button class="secondary" onclick="exportRows(true)" ${items.length ? "" : "disabled"}>${icon("download")} Export CSV</button></div>
 ${
   items.length
     ? items
         .map(
           (
             p,
           ) => `<article class="savedRow"><div>${who(p)}<p>${h(p.role)} · ${comma(p.mins)} min · Fit ${p.fit ?? "—"}</p><p>${valueDetails(p)}</p></div>
 <label class="statusField">Status<select aria-label="Status for ${h(p.name)}" class="status${statuses.indexOf(p.status || "Monitor")}" onchange="setStatus(${p.index},this.value)">${statuses.map((t) => opt(t, t, p.status || "Monitor")).join("")}</select></label>
 <textarea rows="2" maxlength="600" aria-label="Scouting notes for ${h(p.name)}" placeholder="What would you check on film?" oninput="saved()[${p.index}].note=this.value;persist()">${h(p.note)}</textarea>
 <div class="tools"><button aria-label="Download report for ${h(p.name)}" class="textbtn" onclick="downloadReport(${p.i},${roles.indexOf(p.role)})">${icon("download", 16)} PDF</button><button class="secondary" onclick="clearRules();state.role=roles[${roles.indexOf(p.role)}];compareFrom(${p.i})">Compare</button>${saveIcon(p, p.role)}</div></article>`,
         )
         .join("")
     : `<div class="empty shortEmpty">${icon("list", 34)}<h3>Who should ${h(state.club)} watch?</h3><p>Bookmark a player, choose a priority and keep a note for video review.</p>
 <div class="emptyActions"><button class="primary" onclick="go('discover')">Find players</button><button class="secondary" onclick="go('budget')">Build a budget</button></div></div>`
 }
 <div class="help">${persistent ? "Saved in this browser for this file. Export before switching files or devices." : "Storage disabled. This list lasts only until you refresh."} Each transfer window has its own shortlist. Only planned signings use your budget.</div></section>`;
}
function exportRows(savedOnly) {
  const rows = savedOnly ? savedRows() : visible;
  if (!rows.length) return notify("No players to export");
  const keys = savedOnly
    ? Object.keys(data.metrics)
    : data.profiles[state.role].screen;
  const values = [
    [
      "Recruiting club",
      "Window",
      "Season",
      "Player",
      "Club",
      "League",
      "Role",
      "Age",
      "Minutes",
      "Starts",
      "Goals",
      "Assists",
      "Role fit",
      "Status",
      "Estimated value (EUR)",
      "Value date",
      "Market group",
      "Signing Probability",
      "Planned",
      ...(!savedOnly
        ? data.profiles[state.role].screen.map(
            (k) => data.metrics[k][0] + " percentile",
          )
        : []),
      ...keys.map((k) => data.metrics[k][0] + (isPct(k) ? " (%)" : " per 90")),
      "Notes",
    ],
    ...rows.map((p) => [
      state.club,
      state.window + " " + (state.year + 1),
      season(p.season),
      p.name,
      p.club,
      p.league,
      p.role || state.role,
      p.age,
      p.mins,
      p.starts,
      p.goals,
      p.assists,
      p.fit,
      savedOnly ? p.status || "Monitor" : getSaved(p)?.status || "",
      p.eur,
      p.priced,
      longShot(p) ? "Long Shot" : validPrice(p) ? "Priced" : "No recent value",
      tierLabel(p),
      ledger().ids.includes(p.player_id) ? "Yes" : "No",
      ...(!savedOnly ? p.pct : []),
      ...keys.map((k) => p[k]),
      p.note ?? getSaved(p)?.note ?? "",
    ]),
  ];
  function csv(v) {
    const s = String(v ?? "");
    return (
      '"' + (/^[\s]*[=+@-]/.test(s) ? "'" : "") + s.replaceAll('"', '""') + '"'
    );
  }
  const url = URL.createObjectURL(
    new Blob(
      ["\uFEFF" + values.map((row) => row.map(csv).join(",")).join("\r\n")],
      { type: "text/csv;charset=utf-8" },
    ),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download =
    "BlueScout_" +
    state.window +
    "_" +
    (state.year + 1) +
    (savedOnly ? "_saved" : "_results") +
    ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function openModal(title, body) {
  $("modal").innerHTML =
    `<div class="modalHead"><h2>${h(title)}</h2><button aria-label="Close" class="square" onclick="closeModal()">${icon("close")}</button></div><div class="inside">${body}</div>`;
  if (!$("modal").open) $("modal").showModal();
  $("modal").scrollTop = 0;
}
function closeModal() {
  $("modal").close();
}
$("modal").addEventListener("click", (e) => {
  if (e.target === $("modal")) {
    const rect = $("modal").getBoundingClientRect();
    if (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    )
      closeModal();
  }
});
function minutesHistory(p) {
  const hist = years
    .filter((y) => y <= state.year)
    .map((y) =>
      players.find((q) => q.season === y && q.player_id === p.player_id),
    )
    .filter(Boolean);
  const first = metrics()[0];
  return `<h4>Minutes in recent appearances</h4>
 <div class="recent">${p.last.map((m) => `<div><b>${m}</b><span style="height:${Math.max(1, m)}px"></span></div>`).join("")}</div>
 <div class="tiny">Oldest to newest · Only games played, up to five.</div>
 <h4>By season</h4><table><thead><tr><th>Season</th><th>Minutes</th><th>${metric(first)} ${isPct(first) ? "" : "/90"}</th><th>Role fit</th></tr></thead><tbody>
 ${hist.map((q) => `<tr><td>${season(q.season)}</td><td>${comma(q.mins)}</td><td>${fmt(q, first)}</td><td>${roleRows(q.season).find((r) => r[0] === q.i)?.[1] ?? "—"}</td></tr>`).join("")}</tbody></table>
 <p class="tiny">${footnote()} 2026/27 is in progress. Scores use each season’s own peers. A dash means too few minutes or no matching position.</p>
 <h4>${p.starts ? "Starting positions" : "Listed position"}</h4>${p.slot
   .split(" ")
   .map((v) => positions[v])
   .join(" · ")}
 <h4>Watch on film</h4><p>${h(data.profiles[state.role].review)}</p><button class="textbtn" onclick="method()">See scoring details ${icon("right")}</button>`;
}
function method() {
  const profile = data.profiles[state.role];
  openModal(
    state.role + " scoring",
    `<p>We compare players who can fill this role. A score of 80 is a weighted average of rankings, not an 80% chance of success.</p>
 <h4>Who qualifies?</h4><p>${profile.slots.map((k) => positions[k]).join(" · ")}. ${state.role === "Inverted Winger" ? "Only left-footed players on the right or right-footed players on the left." : ""}</p>
 <p>We use the starting lineup and formation to estimate positions with at least 20% of a player’s starts. For players without starts we use a listed position when available. All league minutes count, including other positions and clubs.</p>
 <h4>How we rank ${peers} players</h4><p>Per 90 means the average over a full game. We divide totals by minutes and multiply by 90, except for percentages. Each stat is ranked from 0 to 100 against players in this role with at least ${data.minimum} minutes across the five leagues. Filters keep that scale fixed.</p>
 ${metrics()
   .map(
     (k) =>
       `<div class="weight"><b>${data.metrics[k][0]}</b><strong>${profile.weights[k]}%</strong><span>${data.metrics[k][2]}.</span></div>`,
   )
   .join("")}
 <p>Multiply each rank by its weight and add the results. Ties share their average rank. A missing rate gets a neutral 50. No score below ${data.minimum} minutes.</p>
 <h4>What is a percentile?</h4><p>The 90th percentile places a player near the top tenth for that single measure. Role fit combines five ranks. A 90 fit does not necessarily place a player in the top 10%. For error filters the best value is zero. We count the share of peers with strictly fewer errors per 90, so all players with zero share the 0th percentile.</p>
 <h4>What to check on film</h4><p>${profile.review}</p>
 <button class="textbtn" onclick="sources()">Data sources & limits ${icon("right")}</button>`,
  );
}
function sources() {
  const links = [
    [
      "https://github.com/peteowen1/pannadata",
      "Pannadata",
      "Opta match logs, starting positions and minutes. Non-penalty expected goals and expected assists come from the Panna models.",
    ],
    [
      "https://github.com/peteowen1/pannadata/releases/tag/opta-latest",
      "Source files",
      "opta_player_stats.parquet and opta_xmetrics.parquet. Match snapshot from 17 December 2026. Errors leading to goals aligned by player, match and minutes on 18 December.",
    ],
    [
      "https://reep.football/downloads",
      "Reep",
      "Player ID matching across providers.",
    ],
    [
      "https://github.com/withqwerty/reep",
      "Reep v0",
      "Backup birth dates, player positions and photo IDs.",
    ],
    [
      "https://github.com/dcaribou/transfermarkt-datasets",
      "Transfermarkt archive via dcaribou",
      `Historical player valuations in euros, preferred foot, birth dates and listed positions where available. The valuation archive ends ${when(data.market.lastPrice)}. Profiles can be older or newer than the match.`,
    ],
  ];
  openModal(
    "Sources & coverage",
    `<h4>${season(state.year)} league matches</h4><table><tr><th>League</th><th>Games</th><th>Last game</th></tr>${data.coverage
      .filter((c) => c.season === state.year)
      .map(
        (c) =>
          `<tr><td>${h(c.competition)}</td><td>${c.matches}</td><td>${when(c.date)}</td></tr>`,
      )
      .join("")}</table>
 <p>2026/27 is a partial season. Some past seasons are missing one match in France or Germany. All figures are snapshots. No live updates or future results.</p>
 ${links.map(([url, t, desc]) => `<h4><a href="${url}" target="_blank" rel="noopener noreferrer">${t} ↗</a></h4><p>${desc}</p>`).join("")}
 <h4>Budget & currency</h4><p>${marketNote()} <a href="https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.xml" target="_blank" rel="noopener noreferrer">ECB currency data ↗</a></p>
 <h4>Countries and graphics</h4><p>Flags use the listed citizenship from the Transfermarkt archive or nationality from Reep where available. This may differ from the team a player represents. Missing values stay blank. League logos are sourced from <a href="https://www.fotmob.com/" target="_blank" rel="noopener noreferrer">FotMob</a> and belong to the respective leagues. <a href="https://github.com/lipis/flag-icons" target="_blank" rel="noopener noreferrer">flag-icons</a> under MIT and Inter under OFL are bundled with their licenses.</p>
 <h4>Comparing players</h4><p>Similarity blends the angle between five weighted stat profiles (60%) with closeness in percentile levels (40%). The radar plots the same five percentiles. Statistics describe production in a role and do not establish how a player will perform at another club.</p>
 <h4>Player photos & club crests</h4><p>Linked from <a target="_blank" rel="noopener noreferrer" href="https://www.fotmob.com/">FotMob</a>, the <a target="_blank" rel="noopener noreferrer" href="https://www.premierleague.com/">Premier League</a> and <a target="_blank" rel="noopener noreferrer" href="https://www.sofascore.com/">Sofascore</a>. Photos belong to their owners and need internet. Initials appear when unavailable. Team badges use FotMob club IDs from the corresponding league tables. ID matches can be incomplete.</p>
 <h4>Credits and reuse</h4><p>BlueScout is an independent student project. The data and artwork belong to their respective owners. Check the <a href="https://github.com/YaseenBenh/BlueScout/blob/main/docs/guide.md#scope-and-sources" target="_blank" rel="noopener noreferrer">source credits and usage terms</a> before reusing them.</p>
 <h4>What the score can tell you</h4>
 <p>BlueScout’s role weights are scouting hypotheses. We do not adjust for team tactics or league difficulty. Review video, availability and fees separately. Small samples can be misleading.</p>
 <p>Club and league follow the latest appearance in the selected season. Age is measured at the last match date in the snapshot. Unknown ages are excluded by age limits. A role is a profile to scout for. It does not guarantee that a player has performed those tactical duties. Breakout players gained at least 10 points in the same role versus the previous season with enough minutes in both.</p>
 <p>January and summer are separate planning lists. Historical results may include matches after a January window. This is not a backtest.</p>
 <button class="textbtn" onclick="method()">See ${h(state.role)} weights ${icon("right")}</button>`,
  );
}
