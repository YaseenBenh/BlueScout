// The selected season is the cutoff, including when exploring an older squad.
// Keep the historical comparison separate from the single-season search score.
const roleNames = {
  "Full-Back": "Traditional Fullback",
  Winger: "Traditional Winger",
  "Target Man": "Target Forward",
};
const styleName = (role) => roleNames[role] || role;
const profileSpecs = { ...data.profiles, ...data.specialists };
const rankSet = (year, role) =>
  data.roles[year]?.[role] || data.extraRanks[year]?.[role];
const profilesById = new Map();
for (const player of players) {
  if (!profilesById.has(player.player_id))
    profilesById.set(player.player_id, []);
  profilesById.get(player.player_id).push(player);
}
const rankIndex = new Map();
function rankFor(p, role) {
  const key = p.season + ":" + role;
  if (!rankIndex.has(key))
    rankIndex.set(
      key,
      new Map(
        (rankSet(p.season, role)?.rows || []).map((row) => [row[0], row]),
      ),
    );
  return rankIndex.get(key).get(p.i);
}
const historyFor = (p) =>
  profilesById
    .get(p.player_id)
    .filter((x) => x.season <= p.season)
    .sort((a, b) => b.season - a.season);
function tacticalRanks(p) {
  const records = historyFor(p);
  const candidates = [];
  for (const [role, spec] of Object.entries(profileSpecs)) {
    // Side-specific duplicates would crowd out the distinct wide styles.
    if (
      ["Right Winger", "Left Winger", "Right Back", "Left Back"].includes(
        role,
      ) ||
      !rankFor(p, role)
    )
      continue;
    const rows = [];
    for (const x of records) {
      const scores = rankFor(x, role);
      if (
        scores?.[1] == null ||
        scores.slice(2, 7).filter((v) => v != null).length < 4
      )
        continue;
      rows.push({
        player: x,
        fit: scores[1],
        pct: scores.slice(2, 7),
        weight: Math.min(x.mins, 1800) * 0.7 ** (p.season - x.season),
      });
    }
    if (!rows.length) continue;
    const minutes = rows.reduce((n, r) => n + r.player.mins, 0);
    const weight = rows.reduce((n, r) => n + r.weight, 0);
    const mean = (f) => rows.reduce((n, r) => n + r.weight * f(r), 0) / weight;
    const fit = mean((r) => r.fit);
    const spread =
      rows.length > 1 ? Math.sqrt(mean((r) => (r.fit - fit) ** 2)) : null;
    const evidence = Object.keys(spec.weights)
      .map((k, j) => {
        const valid = rows.filter((r) => r.pct[j] != null);
        if (!valid.length) return null;
        const rank =
          valid.reduce((n, r) => n + r.weight * r.pct[j], 0) /
          valid.reduce((n, r) => n + r.weight, 0);
        return { k, rank, importance: spec.weights[k] * (rank - 50) };
      })
      .filter(Boolean)
      .sort((a, b) => b.importance - a.importance);
    const current = rows[0].player.season === p.season;
    const starts = rows
      .map((row) => row.player)
      .flatMap((x) => x.usage || [])
      .filter((r) => spec.slots.includes(r.slot))
      .reduce((n, r) => n + r.starts, 0);
    const confidence =
      !current || minutes < 900 || starts < 5
        ? "Limited"
        : rows.length >= 2 && minutes >= 2700 && starts >= 15
          ? "Strong"
          : "Moderate";
    candidates.push({
      role,
      fit,
      rows,
      minutes,
      spread,
      evidence,
      confidence,
      current,
      starts,
    });
  }
  return candidates.sort((a, b) => b.fit - a.fit || b.minutes - a.minutes);
}

const tasksByRole = {
  Poacher: "Finish chances close to goal and get shots on target.",
  Striker: "Get into scoring positions and bring teammates into play.",
  "Second Striker": "Link the attack and arrive in the box behind the forward.",
  "Target Man": "Win aerial balls and lay passes off to runners.",
  "False Nine": "Drop away from the back line to create chances for runners.",
  Winger: "Beat defenders out wide and supply crosses.",
  "Inverted Winger":
    "Play on the opposite flank to the stronger foot and create shots or passes inside.",
  "Inside Forward": "Attack the box from wide positions to finish moves.",
  "Roaming Winger": "Create chances from wide and central areas.",
  "Attacking Midfielder": "Find space between the lines to create and shoot.",
  "Central Midfielder":
    "Connect the defense to the attack and regain possession.",
  "Defensive Midfielder":
    "Win the ball and protect the space in front of the defense.",
  "Box-to-Box Midfielder": "Recover possession and join attacks in the box.",
  "Holding Midfielder":
    "Shield the back line and keep possession under pressure.",
  "Deep-Lying Playmaker":
    "Build attacks from deep through forward passes and switches of play.",
  "Advanced Playmaker": "Set up shots with passes near the opposition box.",
  "Full-Back": "Defend the flank and support attacks from out wide.",
  "Inverted Fullback":
    "Help build play through midfield from fullback. Central movement needs video review.",
  "Wing-Back":
    "Provide width and create chances from a deeper starting position.",
  "Center Back": "Defend the box, win duels and circulate the ball.",
  Sweeper:
    "Read danger behind the defense and start moves after regaining the ball.",
  Goalkeeper: "Protect the goal, claim crosses and distribute the ball.",
  "Sweeper Keeper":
    "Cover the space behind the defense and help play out from the back.",
  "Shot Stopper": "Keep out shots and secure the ball under pressure.",
};
function roleReason(row) {
  const latest = row.rows[0].player;
  const lead = row.evidence.find((a) => latest[a.k] != null);
  if (!lead) return "";
  const key = lead.k,
    label = data.metrics[key][0];
  const metricText =
    {
      np: "goals excluding penalties",
      xg: "expected goals excluding penalties",
      xa: "expected assists",
      rec: "ball recoveries",
      entry: "entries into the final third",
      sot: "shots on target",
      sweep: "sweeper actions",
    }[key] || label.toLowerCase();
  const example = isPct(key)
    ? `${metricText} was ${fmt(latest, key)}`
    : `${fmt(latest, key)} ${metricText} per 90`;
  return `${h(tasksByRole[row.role])} <span>${season(latest.season)} · ${h(example)} in ${comma(latest.mins)} minutes.</span>`;
}
function roleStability(role, year) {
  const check = rankSet(year, role)?.stability;
  if (!check) return "";
  return `<p><b>How stable is this role?</b> Among ${check.n} returning players with 900+ minutes in both ${season(year - 1)} and ${season(year)}, the rank correlation was <b>${check.rho.toFixed(2)}</b>. A value near 1 means similar ordering, near 0 means little agreement and near −1 means reversed ordering. This describes the group as a whole.</p>`;
}
function roleAnalysis(p, choice) {
  const ranks = tacticalRanks(p),
    best = ranks[0];
  if (!best)
    return `<div class="insufficient"><h3>Too early to rank</h3><p>We need ${data.minimum} minutes in one eligible season and four measured stats. This season has ${comma(p.mins)} minutes. Review the starts and playing time instead.</p></div>`;
  const r = ranks[choice] || best,
    spec = profileSpecs[r.role];
  const close = ranks.length > 1 && best.fit - ranks[1].fit < 3;
  const evidence = r.evidence
    .slice(0, 2)
    .map(
      ({ k, rank }) =>
        `<span><b>${ordinal(rank)}</b> ${h(data.metrics[k][0])}</span>`,
    )
    .join("");
  const graded =
    r.rows.length + " rated season" + (r.rows.length === 1 ? "" : "s");
  const alternate =
    ranks.length > 3
      ? `<details class="profileMore" ${choice > 2 ? "open" : ""}><summary>Other eligible roles (${ranks.length - 3})</summary>${ranks
          .slice(3)
          .map((row, i) => bar(row, i + 3))
          .join("")}</details>`
      : "";
  function bar(row, idx) {
    return `<button class="rankBar" aria-pressed="${r === row}" onclick="openProfile(${p.i},'fit',${idx})"><span>${styleName(row.role)}</span><span class="track"><b style="width:${row.fit}%"></b></span><strong>${row.fit.toFixed(1)}</strong></button>`;
  }
  return `<div class="roleLead">
  <div class="roleMeta"><span>${r === best ? (ranks.length === 1 ? "Eligible role" : close ? "Close call" : "Highest role fit") : "Alternative role"}</span><b class="${r.confidence === "Limited" ? "limited" : ""}">${r.confidence} sample</b></div>
  <h3>${styleName(r.role)}</h3>
  <div class="sample">${comma(r.minutes)} min · ${graded} · ${r.starts} matching start${r.starts === 1 ? "" : "s"}</div>
  <div class="roleEvidence">${evidence}</div>
  <div class="sample">Average ranks among role peers, by season</div></div>
  <p class="profileReason">${roleReason(r)}</p>
  ${!r.current ? '<p class="caution">Only earlier seasons qualify. Treat this fit as provisional.</p>' : ""}
  ${r === best && close ? `<p class="caution">Less than 3 points separate the top two. Review both roles.</p>` : ""}
  <div class="profileLabel">Role fit <span>out of 100</span></div>
  ${ranks.slice(0, 3).map(bar).join("")}${alternate}
  <p class="profileFilm"><strong>Video check</strong> ${h(spec.review)}</p>
  <details class="profileMore"><summary>Evidence and consistency</summary>
  <table><thead><tr><th>Season</th><th>Minutes</th><th>Peers</th><th>Fit</th></tr></thead><tbody>
  ${r.rows.map((a) => `<tr><td>${season(a.player.season)}</td><td>${comma(a.player.mins)}</td><td>${rankSet(a.player.season, r.role).peers}</td><td>${a.fit.toFixed(1)}</td></tr>`).join("")}</tbody></table>
  <p>${r.spread == null ? "A second rated season is needed to measure consistency." : `Season-to-season spread is <b>${r.spread.toFixed(1)} fit points</b> (weighted standard deviation). A smaller number means scores varied less between these seasons.`}</p>
  ${roleStability(r.role, p.season)}
  <p>${Object.entries(spec.weights)
    .map(([k, w]) => h(data.metrics[k][0]) + " " + w + "%")
    .join(" · ")}</p>
  <p>Ranks use role peers with 270+ minutes. Counts are per 90. One missing rank gets 50. A season’s weight is its minutes up to 1,800, multiplied by 0.7 for each year back. Season totals include substitutes and all positions.</p>
  <p>Roles match current starting positions or the listed position if there are no starts. A strong sample needs two rated seasons, 2,700 minutes and 15 relevant starts. Moderate needs 900 minutes and five starts. Both need a current score. These are sample guides. Only video or tracking can confirm actual instructions.</p></details>`;
}

const pitchDots = {
  GK: [72, 164],
  CB: [72, 137],
  LB: [24, 137],
  RB: [120, 137],
  LWB: [20, 106],
  RWB: [124, 106],
  DM: [72, 112],
  CM: [72, 88],
  AM: [72, 66],
  SS: [72, 45],
  ST: [72, 22],
  LW: [24, 41],
  RW: [120, 41],
};
function dotPitch(slots, chosen) {
  const total = slots.reduce((n, s) => n + s.count, 0);
  return `<svg class="startPitch" viewBox="0 0 144 184" role="img" aria-label="Starting positions. Larger dots indicate more starts. Attacking upwards.">
  <g stroke="currentColor" fill="none" opacity=".45"><rect x="6" y="6" width="132" height="172" rx="3"/>
  <path d="M6 92h132M38 6v28h68V6M38 178v-28h68v28M57 6v10h30V6M57 178v-10h30v10"/>
  <circle cx="72" cy="92" r="16"/></g>
  ${slots
    .map(({ slot, count }) => {
      const [x, y] = pitchDots[slot] || [72, 92];
      return `<circle cx="${x}" cy="${y}" r="${4 + 8 * Math.sqrt(count / total)}" stroke="white" stroke-width="1.6" fill="${slot !== chosen ? "#6dddc5" : "#2371fb"}"><title>${h(positions[slot])} · ${count} starts</title></circle>`;
    })
    .join("")}</svg>`;
}
function startAnalysis(p, index = 0) {
  const history = historyFor(p);
  const rows = history.flatMap((x) => x.usage || []);
  if (!rows.length)
    return "<p>No recorded starts. Substitute appearances still count towards season totals.</p>";
  const slots = Array.from(new Set(rows.map((r) => r.slot)), (slot) => ({
    slot,
    count: rows
      .filter((r) => r.slot === slot)
      .reduce((s, r) => s + r.starts, 0),
  })).sort((a, b) => b.count - a.count);
  const { slot } = slots[index] || slots[0];
  const base = rows.filter((r) => r.slot === slot && r.minutes > 0);
  const summary = Array.from(new Set(base.map((r) => r.shape)), (shape) => {
    const subset = base.filter((r) => r.shape === shape);
    const sum = (k) => subset.reduce((s, r) => s + r[k], 0);
    const m = sum("minutes");
    const n = sum("saves") + sum("conceded");
    const metric =
      slot === "GK"
        ? n
          ? (100 * sum("saves")) / n
          : null
        : (90 *
            (["LB", "RB", "CB", "LWB", "RWB", "DM"].includes(slot)
              ? sum("wins")
              : ["CM", "AM"].includes(slot)
                ? sum("chances")
                : sum("goals") + sum("assists"))) /
          m;
    return {
      shape,
      metric,
      m,
      attempts: n,
      count: sum("starts"),
      acc: sum("attempts") ? (100 * sum("completed")) / sum("attempts") : null,
    };
  }).sort((a, b) => b.m - a.m);
  const measured = summary
    .filter(
      (x) =>
        x.shape !== "Other" &&
        x.m >= 450 &&
        x.metric != null &&
        (slot !== "GK" || x.attempts >= 20),
    )
    .sort((a, b) => b.metric - a.metric);
  const unit =
    slot === "GK"
      ? "Save rate"
      : ["CM", "AM"].includes(slot)
        ? "Chances created"
        : ["LB", "RB", "CB", "LWB", "RWB", "DM"].includes(slot)
          ? "Tackles won + interceptions"
          : "Goals + assists";
  const rate = (n) =>
    n == null ? "—" : slot === "GK" ? n.toFixed(1) + "%" : n.toFixed(2);
  const leader = measured[0],
    next = measured[1];
  const summaryLine = next
    ? rate(leader.metric) === rate(next.metric)
      ? "The top two rates are level at this precision."
      : `Highest ${unit.toLowerCase()}${slot === "GK" ? "" : " per 90"} in <b>${leader.shape}</b> (${rate(leader.metric)} vs ${rate(next.metric)} in ${next.shape}).`
    : "Too little comparable playing time to favor a shape.";
  const most = summary[0];
  const mainUse =
    most && most.shape !== "Other"
      ? `Most minutes in <b>${most.shape}</b> (${comma(most.m)}). `
      : "";
  return `<div class="startMap">${dotPitch(slots, slot)}<div><div class="profileLabel">${season(history.at(-1).season)}${history.length > 1 ? " – " + season(p.season) : ""}</div>
  ${slots.map((x, i) => `<button class="slotLine" aria-pressed="${slot === x.slot}" onclick="openProfile(${p.i},'starts',${i})"><span>${h(positions[x.slot] || x.slot)}</span> <strong>${x.count}</strong></button>`).join("")}
  <small>${slots.length > 1 ? "Select a position" : "Starts by position"} · attack ↑</small></div></div>
  <div class="profileLabel">${h(positions[slot] || slot)} starts only</div>
  <p>${next ? "" : mainUse}${summaryLine}</p>
  <table><thead><tr><th>Shape</th><th>Starts</th><th>Min</th><th>Pass %</th><th>${slot === "GK" ? "Save %" : "Per 90"}</th></tr></thead>
  <tbody>${summary.map((x) => `<tr><td>${x.shape}</td><td>${x.count}</td><td>${comma(x.m)}</td><td>${x.acc == null ? "—" : x.acc.toFixed(1)}</td><td>${rate(x.metric)}</td></tr>`).join("")}</tbody></table>
  <p class="tiny">${unit}${slot === "GK" ? "" : " per 90 minutes"} · Pass % shows completed passes. Comparisons require 450 minutes in each shape${slot === "GK" ? " and 20 shots faced per shape" : ""}.</p>
  <p class="tiny">${data.reportedShapes ? "Shapes use recorded lineups where available, otherwise the starting XI." : "Shapes are inferred from the starting XI."} Other covers unclear combinations. Dots show starts only. Movement, opposition and changes during play can affect results.</p>`;
}
function historyReport(i) {
  openProfile(i, "fit");
}
function openProfile(i, tab, choice = 0) {
  const p = players[i];
  const body =
    tab === "fit"
      ? roleAnalysis(p, choice)
      : tab === "starts"
        ? startAnalysis(p, choice)
        : minutesHistory(p);
  openModal(
    "Tactical profile",
    `<section class="tactical">
  <div class="profileId">${who(p)}<span>${season(p.season)}</span></div>
  <div class="profileTabs" role="group" aria-label="Tactical profile view">${[
    ["fit", "Role fit"],
    ["starts", "Starts"],
    ["history", "History"],
  ]
    .map(
      ([k, label]) =>
        `<button aria-pressed="${tab === k}" onclick="openProfile(${i},'${k}')">${label}</button>`,
    )
    .join("")}</div>
  <div class="profileContent">${body}</div></section>`,
  );
  document
    .querySelector(
      choice
        ? tab === "starts"
          ? ".slotLine[aria-pressed=true]"
          : ".rankBar[aria-pressed=true]"
        : ".profileTabs [aria-pressed=true]",
    )
    ?.focus({ preventScroll: true });
}
