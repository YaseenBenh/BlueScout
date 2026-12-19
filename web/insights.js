// Original small competition marks. They are independent of club branding.
const leagueBadges = [
  ["#552593", "PL", "M3 7l4 3 5-6 5 6 4-3-2 10H5z"],
  ["#ed5037", "LL", "M5 4h5v12h9v4H5zm8 0h5v7h3v3h-8z"],
  ["#0867da", "A", "M3 20 10 3h4l7 17h-6l-3-9-3 9z"],
  ["#cd2435", "BL", "m3 7 13-3-3 7 7-2-10 11 2-7-9 1z"],
  ["#142858", "L1", "M4 4h5v12h5v4H4zm9 3 5-3h2v16h-4V10h-3z"],
];
function leagueMark(name) {
  const item = leagueBadges[leagues.indexOf(name)];
  if (!item) return "";
  return `<svg class="leagueLogo" viewBox="0 0 24 24" width="20" height="20" role="img" aria-label="${h(name)}"><rect x="0" y="0" width="24" height="24" rx="6" fill="${item[0]}"/><path fill="#fff" d="${item[2]}"/></svg>`;
}
function nationality(p) {
  const url = data.flags[p.country];
  return url
    ? `<img src="${url}" class="flag" alt="${h(p.country)}" title="Listed country · ${h(p.country)}" width="18" height="13">`
    : "";
}
const colors = {};
for (const [tone, names] of Object.entries({
  "#1b57d7":
    "Chelsea|Everton|Leicester City|Schalke 04|Getafe|Coventry City|Troyes|Strasbourg|Brighton & Hove Albion|Como|Alavés|Atalanta|Auxerre|Crystal Palace|Deportivo de A Coruña|Espanyol|Hamburger SV|Hoffenheim|Internazionale|Ipswich Town|Olympique Lyonnais|Paris Saint-Germain|Paderborn|Real Sociedad|Hellas Verona|Pisa|Real Oviedo|Bochum|Empoli|Holstein Kiel|Leganés",
  "#e03847":
    "Augsburg|Bologna|Cagliari|Genoa|Le Mans|Levante|Nice|Cremonese|Arsenal|Manchester United|Liverpool|Nottingham Forest|Southampton|Freiburg|Köln|Monaco|Lille|Rennes|Union Berlin|Bayern München|Bournemouth|Brentford|Mainz 05|RB Leipzig|Milan|Sevilla|Girona|Reims|Sunderland|Rayo Vallecano|Stuttgart|Brest|Monza|Athletic Club|Bayer Leverkusen|Atlético de Madrid|Mallorca|Osasuna|Heidenheim",
  "#9b4774": "West Ham United|Aston Villa|Burnley|Torino|Metz|Barcelona|Roma",
  "#e89b23":
    "Frosinone|Montpellier|Villarreal|Borussia Dortmund|Hull City|Wolverhampton Wanderers|Lens|Nantes|Las Palmas|Lecce|Lorient",
  "#297eac":
    "Le Havre|Manchester City|Lazio|Napoli|Celta de Vigo|Olympique Marseille|Paris FC|Málaga",
  "#188162":
    "Venezia|Elche|Wolfsburg|Saint-Étienne|Real Betis|Werder Bremen|Racing de Santander|Sassuolo",
  "#7552bc": "Fiorentina|Toulouse|Real Valladolid|Real Madrid",
  "#536485":
    "Juventus|Newcastle United|Parma|Elversberg|Tottenham Hotspur|Fulham|Leeds United|Udinese|Valencia|Angers|Eintracht Frankfurt|St. Pauli|Borussia M'gladbach",
}))
  for (const club of names.split("|")) colors[club] = tone;
function clubTone(name) {
  return colors[name] || "#285ca4";
}
function setTheme(value) {
  const root = document.documentElement;
  const next = value || (root.dataset.theme === "dark" ? "light" : "dark");
  root.dataset.theme = next;
  const dark = next === "dark";
  $("theme").setAttribute("aria-pressed", String(dark));
  $("theme").title = dark ? "Use light theme" : "Use dark theme";
  $("theme").innerHTML =
    `<svg viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" fill="none" stroke-linecap="round" stroke-width="1.7" aria-hidden="true">${dark ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>' : '<path d="M20 14A9.5 9.5 0 0 1 10 3 9 9 0 1 0 20 14Z"/>'}</svg>`;
  try {
    localStorage.setItem("bluescout.theme", next);
  } catch {}
}
let initial = "light";
try {
  initial =
    localStorage.getItem("bluescout.theme") === "dark" ? "dark" : "light";
} catch {}
setTheme(initial);

// Compare normalized, weighted vectors. A level term distinguishes similar shapes
// from similar production (e.g. a 20th vs a 90th percentile on every measure).
function similarPlayers(p, affordable = true) {
  const vec = data.roles[state.year][state.role].vectors;
  const a = vec[p.i],
    weights = Object.values(data.profiles[state.role].weights);
  if (!a) return [];
  const choices = [],
    cash = remaining();
  for (const q of pool) {
    const b = vec[q.i];
    if (
      !b ||
      q.i === p.i ||
      q.club === state.club ||
      (affordable && !canPlan(q, cash))
    )
      continue;
    const cosine = a.reduce((v, x, j) => v + x * b[j], 0);
    const gap = weights.reduce(
      (v, w, j) =>
        v + (w * Math.abs((p.pct[j] ?? 50) - (q.pct[j] ?? 50))) / 100,
      0,
    );
    const similarity = +(60 * Math.min(1, cosine) + 0.4 * (100 - gap)).toFixed(
      1,
    );
    choices.push({ q, similarity });
  }
  return choices.sort(
    (a, b) => b.similarity - a.similarity || b.q.mins - a.q.mins,
  );
}
function similar(i, within = true) {
  const p = byId[i];
  if (!p) return;
  if (!data.roles[state.year][state.role].vectors[i]) {
    openModal(
      "Find similar players",
      "<p>A comparison needs 270 minutes and at least four usable role stats. Choose another player or season.</p>",
    );
    return;
  }
  const matches = similarPlayers(p, within);
  openModal(
    "Similar to " + p.name,
    `<div class="similarHead">${who(p)}${scoreBadge(p)}</div>
 <div class="switcher swapMode"><button aria-pressed="${within}" onclick="similar(${i},true)">Within ${money(Math.max(0, remaining()))}</button><button aria-pressed="${!within}" onclick="similar(${i},false)">All prices</button></div>
 <p>${h(state.role)} · Five leagues · 270+ min. Select a player to compare.</p>
 <div class="similarRows">${
   matches
     .slice(0, 8)
     .map(
       ({ q, similarity }) =>
         `<button class="choice similarRow" onclick="comparePair(${i},${q.i})">${who(q)}<span class="simScore"><strong>${similarity}% similar</strong><small>${validPrice(q) ? money(q.eur) + " est." : "No recent value"} · ${q.fit} fit</small></span></button>`,
     )
     .join("") ||
   "<p>No eligible matches. Try All prices or adjust your budget.</p>"
 }</div>
 <details><summary>How similarity works</summary><p>The five role percentiles form each profile. Cosine similarity compares its shape (60%). The average gap in stat levels accounts for 40%. Both use the role weights. One missing rate gets a neutral 50. Similarity measures style and output in this dataset, not the chance of success.</p></details>`,
  );
}
function comparePair(a, b) {
  closeModal();
  if (state.view !== "compare") state.returnTo = state.view;
  Object.assign(state, { left: a, right: b, view: "compare" });
  render();
  scrollTo(0, 0);
}
let radarMode = false;
function radar(a, b) {
  if ([a, b].some((p) => p.pct.slice(0, 5).some((n) => n == null)))
    return '<p class="noRadar">Both players need five ranked stats. Use Stats for partial records.</p>';
  const keys = metrics(),
    center = [235, 163];
  const polar = (j, r) => [
    center[0] + r * Math.sin((j * 2 * Math.PI) / 5),
    center[1] - r * Math.cos((j * 2 * Math.PI) / 5),
  ];
  const shape = (values) =>
    values.map((v, j) => polar(j, v * 1.21).join(",")).join(" ");
  const simple = { np: "Goals¹", xg: "xG¹", xa: "xA" };
  const labels = keys.map((k) => simple[k] || data.metrics[k][1]);
  const outline = [20, 40, 60, 80, 100]
    .map(
      (n) =>
        `<polygon points="${shape(Array(5).fill(n))}" stroke="var(--edge)" fill="none"/>`,
    )
    .join("");
  const axes = keys
    .map((k, j) => {
      const [x, y] = polar(j, 121),
        [tx, ty] = polar(j, j === 0 ? 149 : 138);
      return `<line x1="235" y1="163" x2="${x}" y2="${y}" stroke="var(--edge)"/><text x="${tx}" y="${ty}" text-anchor="${!j ? "middle" : j < 3 ? "start" : "end"}">${h(labels[j])}</text><text class="radarNumber" x="${tx}" y="${ty + 16}" text-anchor="${!j ? "middle" : j < 3 ? "start" : "end"}"><tspan fill="var(--blue)">${ordinal(a.pct[j])}</tspan> / <tspan fill="var(--teal)">${ordinal(b.pct[j])}</tspan></text>`;
    })
    .join("");
  const plot = (p, col, dash) =>
    `<polygon points="${shape(p.pct.slice(0, 5))}" stroke="${col}" fill="${col}" fill-opacity=".14" stroke-width="2.7" stroke-dasharray="${dash}"/>${p.pct
      .slice(0, 5)
      .map((v, j) => {
        const [x, y] = polar(j, v * 1.21);
        return `<circle cx="${x}" cy="${y}" r="3.7" fill="${col}"><title>${h(p.name)} · ${h(labels[j])} · ${ordinal(v)}</title></circle>`;
      })
      .join("")}`;
  return `<div class="radar"><div><b>${h(a.name)}</b><b>${h(b.name)}</b></div>
 <svg viewBox="0 -6 470 322" role="img" aria-label="Percentile comparison for ${h(a.name)} and ${h(b.name)}">${outline}${axes}${plot(a, "var(--blue)", "none")}${plot(b, "var(--teal)", "6 3")}</svg>
 <p class="tiny">Each ring adds 20 percentile points. ${keys.includes("xg") ? "xG means expected goals. " : ""}${keys.includes("xa") ? "xA means expected assists. " : ""}${footnote()}</p></div>`;
}
