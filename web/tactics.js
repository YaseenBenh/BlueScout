/* The pitch uses the same season and role percentiles as the scouting report.
   Rows go from attack to goal. A slot is independent of a player's identity. */
const formations = {
  "4-3-3": ["LW ST RW", "CM DM CM", "LB CB CB RB", "GK"],
  "4-2-3-1": ["ST", "LW AM RW", "DM DM", "LB CB CB RB", "GK"],
  "4-4-2": ["ST ST", "LW CM CM RW", "LB CB CB RB", "GK"],
  "3-4-3": ["LW ST RW", "LWB CM CM RWB", "CB CB CB", "GK"],
  "3-5-2": ["ST ST", "AM", "LWB CM CM RWB", "CB CB CB", "GK"],
  "4-1-2-1-2": ["ST ST", "AM", "CM CM", "DM", "LB CB CB RB", "GK"],
};
const pitchRoles = {
  GK: "Goalkeeper",
  LB: "Left Back",
  RB: "Right Back",
  CB: "Center Back",
  LWB: "Wing-Back",
  RWB: "Wing-Back",
  CM: "Central Midfielder",
  DM: "Defensive Midfielder",
  AM: "Attacking Midfielder",
  LW: "Left Winger",
  RW: "Right Winger",
  ST: "Striker",
};
const adjacent = {
  GK: [],
  LB: ["RB", "CB", "LW"],
  RB: ["LB", "CB", "RW"],
  CB: ["LB", "RB", "DM"],
  LWB: ["LW", "LB"],
  RWB: ["RW", "RB"],
  DM: ["CM", "CB"],
  CM: ["AM", "DM"],
  AM: ["CM", "LW", "RW", "ST"],
  LW: ["RW", "AM", "ST", "LWB"],
  RW: ["LW", "AM", "ST", "RWB"],
  ST: ["AM", "RW", "LW"],
};
const pitchLabel = (k) =>
  k === "LWB"
    ? "Left wing-back"
    : k === "RWB"
      ? "Right wing-back"
      : pitchRoles[k];
const slotsFor = (shape) => formations[shape].join(" ").split(" ");
const teamIndex = new Map(),
  ratingIndex = new Map(),
  lineupCache = new Map(),
  benchmarkCache = new Map();
for (const p of players) {
  const key = p.season + "|" + p.club;
  if (!teamIndex.has(key)) teamIndex.set(key, []);
  teamIndex.get(key).push(p);
}
const roster = (club = state.club, year = state.year) =>
  teamIndex.get(year + "|" + club) || [];
function clubsFor(year, league) {
  return [
    ...new Set(
      players
        .filter((p) => p.season === year && (!league || p.league === league))
        .map((p) => p.club),
    ),
  ].sort((a, b) => a.localeCompare(b));
}
function ratingMap(year, role) {
  const key = year + "|" + role;
  if (!ratingIndex.has(key))
    ratingIndex.set(
      key,
      new Map(roleRows(year, role).map((row) => [row[0], row[1]])),
    );
  return ratingIndex.get(key);
}
function nativeFit(p, k) {
  if (
    (k === "LWB" || k === "RWB") &&
    !p.slot.split(" ").some((x) => x === k || x === k[0] + "B")
  )
    return undefined;
  return ratingMap(p.season, pitchRoles[k]).get(p.i);
}
const fieldFit = new Map();
function fitAt(p, k) {
  if (!fieldFit.has(p.i)) fieldFit.set(p.i, {});
  const known = fieldFit.get(p.i);
  if (known[k]) return known[k];
  const own = nativeFit(p, k);
  if (own != null) return (known[k] = { score: own, kind: "rated", from: k });
  const alts = adjacent[k]
    .map((a) => ({ from: a, fit: nativeFit(p, a) }))
    .filter((a) => a.fit != null)
    .sort((a, b) => b.fit - a.fit);
  if (alts.length)
    return (known[k] = {
      score: +(alts[0].fit * 0.7).toFixed(1),
      kind: "cover",
      from: alts[0].from,
    });
  if (own === null) return (known[k] = { score: 0, kind: "sample", from: k });
  return (known[k] = { score: 0, kind: "gap", from: "" });
}
// Rectangular Hungarian assignment. The negative score is a cost. Finding the
// cheapest complete assignment avoids using a versatile player in two slots.
function assignment(cost) {
  const n = cost.length,
    m = cost[0].length;
  if (n > m) throw Error("Insufficient assignment columns");
  const u = new Float64Array(n + 1),
    v = new Float64Array(m + 1),
    owner = new Int32Array(m + 1),
    prev = new Int32Array(m + 1);
  for (let row = 1; row <= n; row++) {
    owner[0] = row;
    const seen = new Uint8Array(m + 1),
      slack = new Float64Array(m + 1).fill(Infinity);
    let col = 0;
    do {
      seen[col] = 1;
      const i = owner[col];
      let delta = Infinity,
        next = 0;
      for (let j = 1; j <= m; j++)
        if (!seen[j]) {
          const gap = cost[i - 1][j - 1] - u[i] - v[j];
          if (gap < slack[j]) {
            slack[j] = gap;
            prev[j] = col;
          }
          if (slack[j] < delta) {
            delta = slack[j];
            next = j;
          }
        }
      for (let j = 0; j <= m; j++) {
        if (seen[j]) {
          u[owner[j]] += delta;
          v[j] -= delta;
        } else slack[j] -= delta;
      }
      col = next;
    } while (owner[col] !== 0);
    do {
      const j = prev[col];
      owner[col] = owner[j];
      col = j;
    } while (col);
  }
  const result = Array(n);
  for (let j = 1; j <= m; j++) if (owner[j]) result[owner[j] - 1] = j - 1;
  return result;
}
function selectXI(squad, shape, locks = {}) {
  const keys = slotsFor(shape),
    unavailable = new Set(Object.values(locks));
  const list = [...new Map(squad.map((p) => [p.i, p])).values()].sort(
    (a, b) => b.mins - a.mins || a.i - b.i,
  );
  if (unavailable.size !== Object.keys(locks).length)
    throw Error("Two slots share a locked player");
  const cost = keys.map((k, a) => {
    const row = list.map((p) => {
      if (locks[a] != null) return locks[a] === p.i ? -1000 : 2000;
      if (unavailable.has(p.i)) return 2000;
      const f = fitAt(p, k);
      if (f.kind === "gap") return 1000;
      return -f.score - (f.kind === "rated" ? 0.002 : 0.001) - p.mins * 1e-9;
    });
    // Dummy players leave genuine holes empty rather than inventing a goalkeeper.
    return row.concat(Array(11).fill(0));
  });
  const lineup = assignment(cost).map((col, j) => {
    const p = list[col],
      k = keys[j];
    return { p, k, j, ...(p ? fitAt(p, k) : { score: 0, kind: "gap" }) };
  });
  const used = new Set(lineup.map((s) => s.p?.i));
  const rest = list.filter((p) => !used.has(p.i));
  const gk = rest.find((p) => p.slot.split(" ").includes("GK"));
  const bench = (gk ? [gk, ...rest.filter((p) => p !== gk)] : rest).slice(0, 9);
  const score = lineup.reduce((s, x) => s + x.score, 0) / 11;
  return {
    lineup,
    bench,
    score: +score.toFixed(1),
    rated: lineup.filter((s) => s.kind === "rated" || s.kind === "cover")
      .length,
  };
}
function regularXI(club, year, shape) {
  if (!roster(club, year).length) return null;
  const key = [club, year, shape].join("|");
  if (!lineupCache.has(key))
    lineupCache.set(key, selectXI(roster(club, year), shape));
  return lineupCache.get(key);
}
function weakestBySlot(xi, k) {
  return xi?.lineup
    .filter((x) => x.k === k && ["rated", "cover"].includes(x.kind))
    .sort((a, b) => a.score - b.score)[0];
}
function leagueStandards(year, league, shape) {
  const key = [year, league, shape].join("|");
  if (!benchmarkCache.has(key)) {
    const teams = clubsFor(year, league).map((club) =>
      regularXI(club, year, shape),
    );
    const out = {};
    for (const k of new Set(slotsFor(shape))) {
      const scores = teams
        .map((t) => weakestBySlot(t, k)?.score)
        .filter((v) => v != null);
      out[k] = scores.length ? median(scores) : null;
    }
    benchmarkCache.set(key, out);
  }
  return benchmarkCache.get(key);
}
let pitch = {
  key: "",
  shape: "4-3-3",
  planned: true,
  locks: {},
  trial: null,
  tab: "pitch",
};
function boardState() {
  const key = plan(),
    ids = ledger().ids.join("|");
  if (key !== pitch.key)
    pitch = {
      key,
      shape: "4-3-3",
      planned: true,
      locks: {},
      trial: null,
      tab: "pitch",
      ids,
    };
  if (pitch.ids !== ids)
    Object.assign(pitch, {
      ids,
      planned: true,
      trial: null,
      locks: {},
      tab: "pitch",
    });
  return pitch;
}
function currentSquad() {
  const b = boardState(),
    signed = b.planned ? purchases() : [];
  const trial = players[b.trial];
  return [
    ...roster(),
    ...signed,
    ...(trial &&
    trial.season === state.year &&
    trial.club !== state.club &&
    !signed.includes(trial)
      ? [trial]
      : []),
  ];
}
function endTrial() {
  const b = boardState();
  const locks = Object.fromEntries(
    Object.entries(b.locks).filter(([, id]) => id !== b.trial),
  );
  setBoard({ trial: null, locks });
}
function setBoard(next) {
  Object.assign(boardState(), { locks: {} }, next);
  squad();
}
function tryPlayer(i, slot = null) {
  const b = boardState(),
    p = players[i];
  if (!p || p.season !== state.year || p.club === state.club) return;
  // Keep other manual choices while replacing the temporary target.
  const locks = Object.fromEntries(
    Object.entries(b.locks).filter(([, id]) => id !== b.trial && id !== i),
  );
  if (slot != null) locks[slot] = i;
  Object.assign(b, {
    trial: ledger().ids.includes(p.player_id) ? null : i,
    planned: true,
    tab: "pitch",
    locks,
  });
  if ($("modal").open) closeModal();
  go("squad");
}
const signedDelta = (n) =>
  n == null
    ? "—"
    : Math.abs(n) < 0.05
      ? "0.0"
      : (n > 0 ? "+" : "−") + Math.abs(n).toFixed(1);
function needsFor(xi, shape) {
  const prev = regularXI(state.club, state.year - 1, shape),
    league = roster()[0].league;
  const typical = leagueStandards(state.year, league, shape);
  const chosen = new Set(currentSquad().map((p) => p.i)),
    cash = remaining();
  return [...new Set(slotsFor(shape))]
    .map((k) => {
      const slot = xi.lineup
        .filter((x) => x.k === k)
        .sort((a, b) => a.score - b.score)[0];
      const score = ["rated", "cover"].includes(slot.kind) ? slot.score : null;
      const last = weakestBySlot(prev, k)?.score;
      const gap =
        score == null || typical[k] == null ? null : score - typical[k];
      const target = roleRows(state.year, pitchRoles[k])
        .map((row) => players[row[0]])
        .filter(
          (p) =>
            !chosen.has(p.i) &&
            p.mins >= 450 &&
            canPlan(p, cash) &&
            nativeFit(p, k) != null,
        )
        .sort((a, b) => nativeFit(b, k) - nativeFit(a, k) || a.eur - b.eur)[0];
      return { k, slot, score, last, gap, typical: typical[k], target };
    })
    .sort((a, b) => (a.gap ?? -101) - (b.gap ?? -101));
}
function boardHelp() {
  openModal(
    "How the XI is picked",
    `<p>Formation scores show the best automatic XI before pinned picks. The large score on the pitch includes any edits. The assignment algorithm gives each player one place at most. Tap a starter to change that pick or test a new signing.</p>
 <h4>XI fit out of 100</h4><p>Add the 11 role scores and divide by 11. A player covering a related slot uses 70% of their best related role score. A gap or a player below 270 minutes adds zero. These are coverage penalties. A low score can mean limited data. Up to nine substitutes are chosen by minutes with one reserve goalkeeper when available.</p>
 <h4>Recruitment needs</h4><p>We compare the weaker starter in each repeated position with the median for the same spot in the same formation across this league. The previous season uses the same position, formation and that season’s roster. Candidates come from all five leagues, need 450 minutes and must fit the remaining budget. The first choice is the highest-rated player in the position, even if the team is already above the median. The comparison is unavailable for the first season or a team absent in the prior snapshot.</p>
 <h4>Testing a signing</h4><p>Compare every change against the unedited club XI in this shape. A new signing can stay on the bench. Pinning a specific starter lets you see a negative change too. Choosing a new formation releases your pins. A preview never spends your budget. Trying another player replaces the preview. The numbers beside individual signings compare the XI with and without that player, so you should not add them together.</p>
 <p>These are season-based suggestions. Actual match selections, injuries, chemistry, league strength and coaching effects are outside the model. Minutes at earlier clubs count toward the season totals.</p>`,
  );
}
function squad() {
  const b = boardState();
  if (b.tab === "review") {
    roleReview();
    $("view").insertAdjacentHTML("afterbegin", boardNav(b));
    return;
  }
  const rosterNow = currentSquad(),
    shape = b.shape;
  const baseline = regularXI(state.club, state.year, shape);
  const shapes = Object.keys(formations).map((f) => ({
    f,
    score: selectXI(rosterNow, f).score,
  }));
  const best = shapes.reduce((a, x) => (x.score > a.score ? x : a));
  const xi = selectXI(rosterNow, shape, b.locks);
  const diff = xi.score - baseline.score,
    needs = needsFor(xi, shape);
  const dropped = baseline.lineup
    .filter(
      (slot) => slot.p && !xi.lineup.some((current) => current.p === slot.p),
    )
    .map((slot) => slot.p.name);
  const arrivals = rosterNow.filter((p) => p.club !== state.club);
  const trial = players[b.trial],
    planned = purchases(),
    modified = Object.keys(b.locks).length > 0;
  const lines = formations[shape];
  let slotIndex = 0;
  const pitchRows = lines
    .map((line, idx) => {
      const row = line.split(" ");
      return `<div class="pitchRow" style="--columns:${row.length};--level:${idx}">${row.map(() => pitchPlayer(xi.lineup[slotIndex++])).join("")}</div>`;
    })
    .join("");
  const pinNote = modified ? " · Picks pinned" : "";
  const coverNote = xi.lineup.some((s) => s.kind === "cover")
    ? " · * Cover at 70%"
    : "";
  $("view").innerHTML =
    boardNav(b) +
    `<div class="lineupGrid">
 <section class="card lineupPanel">
 <div class="boardTop"><label><span>Formation</span><select id="shape" aria-label="Formation" onchange="setBoard({shape:this.value})">${shapes.map((o) => opt(o.f, o.f + "   ·   " + o.score.toFixed(1) + (o.f === best.f ? " ★" : ""), shape)).join("")}</select></label>
 <div class="xiMark" aria-live="polite"><span>XI fit ${modified ? "· edited" : ""}</span><div><b id="xiFit" aria-label="Starting XI fit">${xi.score.toFixed(1)}</b> / 100 ${arrivals.length || modified ? deltaTag(diff) : ""}</div></div></div>
 <div class="pitch lines${lines.length}" aria-label="Suggested starting eleven">
 <div class="pitchMarks" aria-hidden="true"><span></span><span></span><i></i></div>${pitchRows}</div>
 <div class="pitchHelp"><span>Select a starter to swap${pinNote}${coverNote}</span>${modified ? '<button class="textbtn" onclick="setBoard({})">Reset picks</button>' : '<button class="textbtn" onclick="boardHelp()">How it works</button>'}</div>
 ${xi.rated < 11 ? `<p class="gapNote">${xi.rated} of 11 slots rated. Unrated spots count as zero.</p>` : ""}
 <div class="bench"><div class="benchTitle"><h3>Bench</h3><span>${xi.bench.length} substitutes</span></div>
 <div class="benchGrid">${xi.bench.map((p) => `<button onclick="benchPlayer(${p.i})" title="Swap in ${h(p.name)}">${photo(p)}<span><b>${h(p.name)}</b><small>${h(p.slot || "Unknown")} · ${comma(p.mins)} min</small></span></button>`).join("")}</div></div></section>
 <aside class="teamSide"><section class="card changes">
 <div class="sectionhead"><h2>Signing impact</h2><button class="textbtn" onclick="go('budget')">${money(remaining())} left ${icon("right", 14)}</button></div>
 ${planned.length ? `<label class="inc"><input type="checkbox" ${b.planned ? "checked" : ""} onchange="setBoard({planned:this.checked,trial:null})"> Include ${planned.length} planned signing${planned.length > 1 ? "s" : ""}</label>` : ""}
 ${
   arrivals.length || modified
     ? `<div class="impactLine"><span>Club XI <b>${baseline.score.toFixed(1)}</b></span>${icon("right", 16)}<span>New XI <b>${xi.score.toFixed(1)}</b></span>${deltaTag(diff)}</div>
 ${arrivals.map((p) => arrivalRow(p, xi, rosterNow)).join("")}
 ${arrivals.length > 1 && dropped.length ? `<small class="departures">Out of the original XI · ${h(dropped.join(", "))}</small>` : ""}`
     : !ledger().euros && !planned.length
       ? `<p class="hint">No signings planned. <button class="textbtn" onclick="go('budget')">Set your budget</button> to explore additions to this squad.</p>`
       : `<p class="hint">Preview a target below to see who starts and how the XI changes. You spend only when you plan a signing.</p>`
 }
 ${
   trial
     ? `<div class="previewTools"><button class="textbtn" onclick="endTrial()">End preview</button>
 ${canPlan(trial) ? `<button class="primary" onclick="allocate(${trial.i})">Plan signing · ${money(trial.eur)}</button>` : `<span>${!validPrice(trial) ? "No recent value" : longShot(trial) ? "Long Shot" : "Over budget"}</span>`}</div>`
     : ""
 }
 <div class="shapeHint"><span>★ Best automatic fit</span>${best.f === b.shape && !modified ? `<strong>${best.f} · ${best.score.toFixed(1)}</strong>` : `<button type="button" class="textbtn" title="Switch formation and reset picks" onclick="setBoard({shape:'${best.f}'})">${best.f} · ${best.score.toFixed(1)} ${icon("right", 14)}</button>`}</div>
 </section>
 <section class="card needsPane"><div class="sectionhead"><h2>Position needs</h2><button class="info" aria-label="Explain team needs" onclick="boardHelp()">${icon("info", 17)}</button></div>
 <p class="hint">${h(roster()[0].league)} benchmark · Biggest gaps first</p>
 ${needs.slice(0, 3).map(needRow).join("")}
 <details><summary>All positions</summary>${needs.slice(3).map(needRow).join("")}</details></section>
 </aside></div>`;
}
function boardNav(b) {
  return `<div class="boardNav"><div class="switcher"><button aria-pressed="${b.tab === "pitch"}" onclick="boardState().tab='pitch';squad()">${icon("target", 15)} Starting XI</button><button aria-pressed="${b.tab === "review"}" onclick="boardState().tab='review';squad()">Role review</button></div><span>${b.tab === "pitch" ? "Suggested lineup · League matches only" : "Role fits across the squad"}</span></div>`;
}
function deltaTag(value) {
  return `<span class="delta ${value < -0.05 ? "loss" : value > 0.05 ? "gain" : ""}">${signedDelta(value)}</span>`;
}
function pitchPlayer(s) {
  const { p, j, k, kind } = s;
  const signing = p && p.club !== state.club;
  const shortName = p?.name.split(" ").slice(-1)[0];
  const descriptor =
    kind === "cover"
      ? " · Cover from " + s.from
      : kind === "sample"
        ? " · Under 270 minutes"
        : "";
  return `<button class="pitchPlayer ${signing ? "arrival" : ""} ${pitch.locks[j] != null ? "pinned" : ""}" onclick="pickSlot(${j})" title="${h(p?.name || "No eligible player")} · ${k}${descriptor}" aria-label="Edit ${k} · ${h(p?.name || "Open spot")}">
 ${p ? photo(p) : '<span class="face">+</span>'}
 <strong>${h(shortName || "Open spot")}</strong><span class="pitchInfo">${k} · ${["sample", "gap"].includes(kind) ? "—" : s.score.toFixed(1)}${kind === "cover" ? "*" : ""}</span></button>`;
}
function arrivalRow(p, xi, squad) {
  const spot = xi.lineup.find((s) => s.p === p),
    trial = p.i === pitch.trial;
  const without = selectXI(
    squad.filter((x) => x !== p),
    pitch.shape,
    Object.fromEntries(
      Object.entries(pitch.locks).filter(([, i]) => i !== p.i),
    ),
  );
  const multiple = squad.filter((q) => q.club !== state.club).length > 1;
  const departed = without.lineup
    .filter((x) => x.p && !xi.lineup.some((y) => y.p === x.p))
    .map((x) => x.p.name);
  const label = spot
    ? `Starts at ${spot.k}${!multiple && departed.length ? " · Replaces " + departed.join(", ") : ""}`
    : xi.bench.includes(p)
      ? "On the bench"
      : "Outside the match squad";
  return `<button class="arrivalRow" title="Choose where this player starts" onclick="benchPlayer(${p.i})">${photo(p)}<span><b>${h(p.name)} · ${trial ? "Preview" : "Planned"}</b><small>${h(label)}</small></span>${multiple ? deltaTag(xi.score - without.score) : ""}</button>`;
}
function needRow(n) {
  const { slot, k, score, last, gap, target } = n;
  const heading = gap == null ? "Unrated" : signedDelta(gap) + " vs median";
  const lastText =
    last == null
      ? "No prior rating"
      : `${season(state.year - 1)} XI ${last.toFixed(1)}${score != null ? " (" + signedDelta(score - last) + ")" : ""}`;
  const alternative = target && nativeFit(target, k) > (score ?? 0);
  return `<div class="need"><button class="needTop" onclick="pickSlot(${slot.j})"><strong>${pitchLabel(k)}</strong><span class="${gap < 0 ? "weak" : ""}">${heading} ${icon("right", 14)}</span></button>
 <small>${h(slot.p?.name || "Open spot")} · ${score?.toFixed(1) ?? "—"} &nbsp; / &nbsp; ${lastText}</small>
 ${alternative ? `<div class="suggested">${photo(target)}<span><b>${h(target.name)}</b><small>${nativeFit(target, k).toFixed(1)} fit · ${money(target.eur)}</small></span><button class="secondary" onclick="tryPlayer(${target.i},${slot.j})">Try in XI</button></div>` : ledger().euros ? '<small class="noBetter">No higher-rated option within budget.</small>' : ""}</div>`;
}
function pinStarter(j, i) {
  const b = boardState();
  for (const [key, val] of Object.entries(b.locks))
    if (val === i) delete b.locks[key];
  if (i == null) delete b.locks[j];
  else b.locks[j] = i;
  closeModal();
  squad();
}
function fitLabel(f) {
  return f.kind === "sample"
    ? "Under 270 min"
    : f.kind === "cover"
      ? f.score.toFixed(1) + " · Cover from " + f.from
      : f.score.toFixed(1) + " fit";
}
function pickSlot(j) {
  const b = boardState(),
    members = currentSquad(),
    xi = selectXI(members, b.shape, b.locks),
    s = xi.lineup[j];
  const playersHere = members
    .map((p) => ({ p, f: fitAt(p, s.k) }))
    .filter((x) => x.f.kind !== "gap")
    .sort((a, b) => b.f.score - a.f.score);
  const cash = remaining();
  const otherClub = roleRows(state.year, pitchRoles[s.k])
    .map((r) => players[r[0]])
    .filter(
      (p) => canPlan(p, cash) && nativeFit(p, s.k) != null && p.mins >= 450,
    )
    .sort((a, c) => nativeFit(c, s.k) - nativeFit(a, s.k));
  function show(external) {
    const options = external
      ? otherClub.map((p) => ({ p, f: fitAt(p, s.k) }))
      : playersHere;
    openModal(
      pitchLabel(s.k),
      `<div class="switcher swapMode"><button id="inClub" aria-pressed="${!external}">Squad</button><button id="outside" aria-pressed="${external}">Affordable targets</button></div>
    <p>${external ? "Preview a replacement using your remaining budget. A new preview replaces the old one." : "Pick a player to start here. Other unpinned positions adjust automatically. * marks cover."}</p>
    <input id="swapSearch" type="search" aria-label="Find a replacement" placeholder="Player or club">
    ${b.locks[j] != null ? `<button class="textbtn" onclick="pinStarter(${j},null)">Release pinned player</button>` : ""}
    <div id="swapList"></div>`,
    );
    function results() {
      if (external && !ledger().euros) {
        $("swapSearch").hidden = true;
        $("swapList").innerHTML =
          `<button class="textbtn" onclick="closeModal();go('budget')">Set a transfer budget to see targets</button>`;
        return;
      }
      const query = norm($("swapSearch").value);
      $("swapList").innerHTML =
        options
          .filter(({ p }) => norm(p.name + " " + p.club).includes(query))
          .map(({ p, f }) => {
            const from = xi.lineup.find((x) => x.p === p);
            return `<button class="swapPick" onclick="${external ? "tryPlayer(" + p.i + "," + j + ")" : "pinStarter(" + j + "," + p.i + ")"}">${photo(p)}<span><b>${h(p.name)}</b><small>${external ? h(p.club) + " · " + money(p.eur) : from ? "Starts at " + from.k : comma(p.mins) + " min"}</small></span><strong>${fitLabel(f)}</strong></button>`;
          })
          .join("") ||
        searchHints(
          query,
          options.map((o) => o.p),
          "swapSearch",
        ) ||
        "<p>No eligible players found.</p>";
    }
    $("inClub").onclick = () => show(false);
    $("outside").onclick = () => show(true);
    $("swapSearch").oninput = results;
    results();
  }
  show(false);
}
function benchPlayer(i) {
  const b = boardState(),
    playersNow = currentSquad(),
    p = players[i];
  const current = selectXI(playersNow, b.shape, b.locks);
  const rows = current.lineup
    .map((slot) => {
      const f = fitAt(p, slot.k);
      if (f.kind === "gap") return "";
      const locks = Object.fromEntries(
        Object.entries(b.locks).filter(([, idx]) => idx !== i),
      );
      locks[slot.j] = i;
      const changed = selectXI(playersNow, b.shape, locks);
      return `<button class="swapPick" onclick="pinStarter(${slot.j},${i})"><span><b>${slot.k} · ${h(slot.p?.name || "Open slot")}</b><small>${fitLabel(f)} · XI ${changed.score.toFixed(1)}</small></span>${deltaTag(changed.score - current.score)}</button>`;
    })
    .join("");
  openModal(
    "Start " + p.name,
    `<p>Choose a spot. Each change is measured against the lineup on screen.</p>${rows || "<p>No suitable position in this formation.</p>"}`,
  );
}
