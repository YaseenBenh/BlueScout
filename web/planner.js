/* The shortlist records observations. A separate plan records intended purchases.
   A player's ID can occupy only one slot in a club/season/window budget. */
const ledgerKey = "bluescout.budgets.v1";
const units = { GBP: "£", EUR: "€", USD: "$" };
let ledgers = {},
  budgetPersistent = true,
  budgetTab = "matches",
  limit = 6;
try {
  ledgers = JSON.parse(localStorage.getItem(ledgerKey) || "{}") || {};
} catch {
  budgetPersistent = false;
}
const fx = () => data.market.rates[state.year];
function ledger() {
  return (ledgers[plan()] ??= {
    currency: "GBP",
    euros: 50e6 / fx().GBP,
    ids: [],
  });
}
function keepBudget() {
  try {
    localStorage.setItem(ledgerKey, JSON.stringify(ledgers));
    budgetPersistent = true;
  } catch {
    budgetPersistent = false;
    notify("Budget saved for this session only");
  }
}
const defaultRequest = () => ({
  age: 0,
  min: 450,
  league: "",
  rules: {},
  text: "",
  feedback: "",
});
let request = defaultRequest();
function clearRules() {
  request.rules = {};
  request.feedback = "";
  request.text = "";
  budgetTab = "matches";
  limit = 6;
}
function money(eur, c = ledger().currency) {
  if (eur == null) return "Unpriced";
  const n = eur * fx()[c],
    abs = Math.abs(n),
    suffix = abs >= 1e6 ? "m" : abs >= 1e3 ? "k" : "";
  const value = abs / (suffix === "m" ? 1e6 : suffix ? 1e3 : 1);
  return (
    (n < 0 ? "−" : "") +
    units[c] +
    value.toLocaleString("en-GB", { maximumFractionDigits: 2 }) +
    suffix
  );
}
function ordinal(n) {
  if (n == null) return "—";
  const v = Math.floor(n);
  return (
    v +
    ([11, 12, 13].includes(v % 100)
      ? "th"
      : { 1: "st", 2: "nd", 3: "rd" }[v % 10] || "th")
  );
}
const validPrice = (p) =>
  p.eur > 0 &&
  p.price_age != null &&
  p.price_age >= 0 &&
  p.price_age <= data.market.maxDays;
// Three cost tiers. Never infer a player's willingness to move from market value.
const bandLabels = { low: "Easy", mid: "Medium", high: "Long shot" };
const bandInfo = {
  low: "Up to 35% of the remaining budget.",
  mid: "More than 35%, but still within budget.",
  high: "Over budget or valued at €100m or more. Excluded from the plan.",
};
const longShot = (p) => validPrice(p) && p.eur >= data.market.longShot;
function spendBand(p, cash = remaining()) {
  if (!validPrice(p)) return null;
  if (longShot(p) || p.eur > cash + 1e-6) return "high";
  return p.eur <= cash * 0.35 + 1e-6 ? "low" : "mid";
}
function tierLabel(p, tier = spendBand(p)) {
  if (ledger().ids.includes(p.player_id)) return "Planned";
  return bandLabels[tier] || "";
}
function canPlan(p, cash = remaining()) {
  return (
    p.season === state.year &&
    p.club !== state.club &&
    validPrice(p) &&
    spendBand(p, cash) !== "high" &&
    !ledger().ids.includes(p.player_id)
  );
}
function valueDetails(p, cash = remaining()) {
  if (!p.eur) return '<span class="quiet">No matching market estimate</span>';
  const tier = spendBand(p, cash);
  const planned = ledger().ids.includes(p.player_id);
  const badge = !tier
    ? '<em class="risk">Older estimate</em>'
    : p.club === state.club
      ? ""
      : `<span class="band ${planned ? "planned" : tier}" title="${planned ? "Included in your plan" : bandInfo[tier]}">${tierLabel(p, tier)}</span>`;
  return `<span><b title="Estimate from ${when(p.priced)}">${money(p.eur)}</b> est. · ${when(p.priced)} ${badge}</span>`;
}
function archiveCutoff() {
  const end = data.coverage
    .filter((x) => x.season === state.year)
    .map((x) => x.date)
    .sort()
    .at(-1);
  return when(end < data.market.lastPrice ? end : data.market.lastPrice);
}
function marketNote() {
  const rate = fx();
  return `Transfermarkt market estimates through ${archiveCutoff()} are a guide. Actual fees, wages, contracts and willingness to move are unknown. We use the latest published value by each season’s cutoff. Prices over 365 days old and missing prices are excluded. Easy uses up to 35% of the remaining budget. Medium uses more than 35% and fits the balance. Long shots exceed the balance or reach €100m and cannot be planned. These tiers measure affordability only. Currency rates on ${when(rate.date)} were £${rate.GBP} and $${rate.USD} per euro.`;
}
function keeperExtra(p) {
  const idx = data.profiles[state.role].screen.indexOf("errors");
  return `<div class="keeperLine">${explainBtn("errors")}<span>${p.error_count} total · ${fmt(p, "errors")} per 90</span><b>${ordinal(p.pct[idx])} ↓</b></div>`;
}
function summary(a, b) {
  const k = metrics().find(
    (key) => a[key] != null && b[key] != null && fmt(a, key) !== fmt(b, key),
  );
  if (!k)
    return "These players have no distinct shared values at the displayed precision. Check the minutes before drawing conclusions.";
  const [high, low] = a[k] > b[k] ? [a, b] : [b, a];
  const gap =
    Number(fmt(high, k).replace("%", "")) -
    Number(fmt(low, k).replace("%", ""));
  const scale = isPct(k) ? " percentage points" : " per 90";
  const caution =
    Math.min(a.mins, b.mins) < 900
      ? " At least one player has fewer than ten full matches of playing time."
      : "";
  return `<b>${h(high.name)}</b> leads on ${h(k === "xg" ? "non-penalty expected goals" : data.metrics[k][0].toLowerCase())} by ${gap.toFixed(2)}${scale} (${fmt(high, k)} vs ${fmt(low, k)}).${caution}`;
}
function purchases() {
  const planned = new Set(ledger().ids);
  if (!planned.size) return [];
  return players.filter(
    (p) => p.season === state.year && planned.has(p.player_id),
  );
}
function remaining() {
  const left =
    ledger().euros - purchases().reduce((s, p) => s + (p.eur || 0), 0);
  return Math.abs(left) < 1e-6 ? 0 : left;
}
function allocate(i) {
  const p = players[i],
    account = ledger();
  if (account.ids.includes(p.player_id))
    account.ids = account.ids.filter((id) => id !== p.player_id);
  else {
    if (!canPlan(p)) return notify("This player is outside the current plan.");
    account.ids.push(p.player_id);
  }
  keepBudget();
  limit = 6;
  if (state.view === "squad") {
    // The match plan now includes this player. Keep the tested XI intact.
    pitch.ids = account.ids.join("|");
    pitch.planned = true;
    pitch.trial = null;
    squad();
    notify("Signing added to your plan");
    return;
  }
  updateMatches();
  notify(
    account.ids.includes(p.player_id)
      ? "Signing added · Open Squad for the impact"
      : "Removed from your plan",
  );
}
function classify(p) {
  if (!validPrice(p)) return "unknown";
  if (longShot(p)) return "long";
  return "priced";
}
function shortlistPool() {
  const result = { matches: [], long: [], unknown: [], over: [], near: [] };
  const balance = remaining(),
    planned = new Set(ledger().ids);
  for (const p of pool) {
    if (
      p.club === state.club ||
      p.fit == null ||
      p.mins < request.min ||
      (request.age && (!p.age || p.age > request.age)) ||
      (request.league && p.league !== request.league) ||
      planned.has(p.player_id)
    )
      continue;
    const group = classify(p);
    if (group !== "priced") {
      result[group].push(p);
      continue;
    }
    if (p.eur > balance + 1e-6) {
      result.over.push(p);
      continue;
    }
    const checks = checkRules(p, state.role, request.rules);
    const misses = checks.filter((c) => c.gap > 0);
    if (misses.length)
      result.near.push({
        ...p,
        misses: misses.length,
        distance: misses.reduce((s, m) => s + m.gap, 0),
      });
    else result.matches.push(p);
  }
  result.near.sort(
    (a, b) => a.misses - b.misses || a.distance - b.distance || b.fit - a.fit,
  );
  result.over.sort((a, b) => a.eur - b.eur || b.fit - a.fit);
  return result;
}
function interpretBrief(q) {
  const applied = [
    money(ledger().euros),
    q.role,
    q.league || "All five leagues",
    q.min + "+ min",
    q.age ? "Age ≤ " + q.age : "All ages",
  ];
  for (const [key, n] of Object.entries(q.rules))
    applied.push(
      data.metrics[key][0] +
        (key === "errors" ? " ≤ " : " ≥ ") +
        targetLabel(n),
    );
  return applied.join(" · ");
}
const targetLabel = (n) => (Number.isInteger(n) ? ordinal(n) : "P" + n);
function checkLabel(c) {
  if (c.value == null) return "Unranked";
  const rounded = Math.floor(c.value);
  if (
    c.target != null &&
    (c.key === "errors" ? rounded > c.target : rounded < c.target) !==
      Boolean(c.gap)
  )
    return "P" + c.value;
  return ordinal(c.value);
}
function applyBrief(text) {
  try {
    const parsed = parseBrief(text, state.role);
    if (parsed.amount != null) {
      const account = ledger();
      account.currency = parsed.currency || account.currency;
      account.euros = (parsed.amount * 1e6) / fx()[account.currency];
      keepBudget();
    }
    state.role = parsed.role;
    state.pick = null;
    state.left = state.right = null;
    request = {
      age: parsed.age,
      league: parsed.league,
      min: parsed.min,
      rules: parsed.rules,
      text,
      feedback: interpretBrief(parsed),
    };
    budgetTab = "matches";
    limit = 6;
    render();
    if (matchMedia("(max-width:900px)").matches)
      $("wallet").scrollIntoView({ block: "start" });
  } catch (error) {
    $("briefHint").textContent = error.message;
    $("briefHint").className = "warn";
    $("ask").focus();
  }
}
function handbook() {
  openModal(
    "How to write a brief",
    `<p>Enter one role, a total budget in millions and the percentiles you need. This local tool looks for supported terms and numbers. Check the fields after each request. It does not use a chatbot service.</p>
 <h4>Try a search</h4><div id="examples">${["£50m striker, 90th percentile in goals", "€40m goalkeeper, saves 90, errors 2", "$70m attacking midfielder, 80th percentile in chances created", "£45m false nine, age 23, 600 minutes"].map((t) => `<button class="textbtn" onclick="closeModal();applyBrief(this.textContent)">${t}</button>`).join("")}</div>
 <h4>How filters work</h4><p>Each new brief starts with all leagues, all ages and 450 minutes unless specified. The role and budget stay the same when omitted. For counts, ranks use per-90 rates. Goals exclude penalties. All targets are minimum percentiles except errors, which use a maximum. Use the fields for exact control.</p>
 <h4>Estimates & limits</h4><p>${marketNote()}</p><p>Allocations change your remaining budget. Saving a player to the shortlist alone has no cost.</p>`,
  );
}
function ruleInput(k) {
  const ceiling = k === "errors",
    title = data.metrics[k][0];
  return `<label class="criterion"><span>${h(title)}${ceiling ? " · lower is better" : ""}</span><span class="cut"><span aria-hidden="true">${ceiling ? "≤" : "≥"}</span><input type="number" inputmode="numeric" min="0" max="100" step="any" data-rule="${k}" aria-label="${h(title)} ${ceiling ? "maximum" : "minimum"} percentile" placeholder="Any" value="${request.rules[k] ?? ""}"></span></label>`;
}
function renderPlanner() {
  const account = ledger(),
    profile = data.profiles[state.role],
    more = profile.screen.slice(5);
  $("view").innerHTML = `<section class="briefBox card">
 <form id="briefForm">${icon("discover", 21)}<input maxlength="250" id="ask" aria-label="Describe your transfer brief" value="${h(request.text)}" placeholder="Try £50m striker, 90th percentile in goals"><button class="primary" type="submit">${icon("send", 16)} Find players</button></form>
 <div class="hints"><span id="briefHint" role="status">${h(request.feedback) || "Type a brief or set the filters below."}</span><button class="textbtn" onclick="handbook()">Examples &amp; limits ${icon("info", 15)}</button><button class="textbtn jumpResults" onclick="$('wallet').scrollIntoView()">View results ${icon("right", 14)}</button></div></section>
 <div class="builder">
 <aside class="card specifications"><div class="sectionhead"><h2>Transfer brief</h2><button class="textbtn" onclick="request=defaultRequest();budgetTab='matches';renderPlanner()">Reset filters</button></div>
 <label class="label">Total budget in millions</label><div class="amount"><select id="ccy" aria-label="Currency">${Object.entries(
   units,
 )
   .map(([c, s]) => opt(c, s + " " + c, account.currency))
   .join("")}</select>
 <input id="cap" type="number" step="any" min="0.0001" max="10000" required aria-label="Budget in millions" value="${+((account.euros * fx()[account.currency]) / 1e6).toFixed(5)}"><b>m</b></div>
 <div class="miniFields">${field("role", "Scouting role", "target")}
 <label class="label">League<select id="planLeague">${["", ...leagues].map((l) => opt(l, l || "All five leagues", request.league)).join("")}</select></label>
 <div class="half"><label class="label">Minimum minutes<input id="planMin" type="number" inputmode="numeric" min="270" max="5000" required value="${request.min}"></label><label class="label">Maximum age<input id="planAge" type="number" inputmode="numeric" min="15" max="50" placeholder="All ages" value="${request.age || ""}"></label></div></div>
 <details class="rankFilters" ${Object.keys(request.rules).length ? "open" : ""}><summary>Stat percentiles ${icon("chev", 16)}</summary>
 <p class="tiny">90 targets roughly the top 10% of ${peers} players in this role. ${profile.screen.includes("errors") ? "For errors, use a low maximum. " : ""}Leave fields blank to skip them.</p>
 ${profile.screen.slice(0, 5).map(ruleInput).join("")}
 ${more.length ? `<details ${more.length === 1 || more.some((k) => request.rules[k] != null) ? "open" : ""}><summary>More stats</summary>${more.map(ruleInput).join("")}</details>` : ""}
 <button class="textbtn explainRank" onclick="method()">How percentiles work ${icon("info", 15)}</button></details>
 </aside><div class="outcomes"><section id="wallet" class="card"></section><section class="card targets" id="targets"></section></div></div>`;
  $("briefForm").onsubmit = (e) => {
    e.preventDefault();
    applyBrief($("ask").value);
  };
  $("ccy").onchange = (e) => {
    account.currency = e.target.value;
    keepBudget();
    request.text = "";
    request.feedback = "Same total, converted to " + account.currency + ".";
    renderPlanner();
  };
  $("planLeague").onchange = (e) => {
    request.league = e.target.value;
    editRequest();
  };
  for (const input of document.querySelectorAll(".specifications input"))
    input.oninput = editRequest;
  updateMatches();
}
function editRequest() {
  const inputs = Array.from(document.querySelectorAll(".specifications input"));
  $("ask").value = request.text = "";
  request.feedback = "";
  $("briefHint").className = "";
  if (!$("cap").value || inputs.some((x) => !x.checkValidity())) {
    $("briefHint").className = "warn";
    $("briefHint").textContent =
      "Check the highlighted fields. Percentiles run from 0 to 100.";
    $("wallet").innerHTML = "";
    $("targets").innerHTML =
      '<div class="empty">Enter a valid budget, minutes and stat targets to see results.</div>';
    return;
  }
  $("briefHint").textContent = "Manual filters applied.";
  const account = ledger();
  if (
    Number($("cap").value) !==
    +((account.euros * fx()[account.currency]) / 1e6).toFixed(5)
  ) {
    account.euros = (Number($("cap").value) * 1e6) / fx()[account.currency];
    keepBudget();
  }
  request.min = Number($("planMin").value);
  request.age = Number($("planAge").value);
  request.rules = Object.fromEntries(
    inputs
      .filter((x) => x.dataset.rule && x.value !== "")
      .map((x) => [x.dataset.rule, Number(x.value)]),
  );
  limit = 6;
  budgetTab = "matches";
  updateMatches();
}
function updateMatches() {
  const account = ledger(),
    left = remaining(),
    items = purchases(),
    spent = account.euros - left;
  $("wallet").innerHTML =
    `<div class="balance"><div><span>${left < 0 ? "Over budget" : "Remaining budget"}</span><strong>${money(Math.abs(left))}</strong></div>
 <div><span>${items.length} planned · ${money(spent)} of ${money(account.euros)}</span><div class="track"><b style="width:${Math.min((spent / account.euros) * 100, 100)}%"></b></div></div></div>
 ${items.map((p) => `<div class="allocated">${crest(p.club)}${h(p.name)} <b>${money(p.eur)}</b><button aria-label="Remove ${h(p.name)} from budget" onclick="allocate(${p.i})">${icon("close", 17)}</button></div>`).join("")}
 <div class="assumptions">${items.length ? `<button class="textbtn" onclick="go('squad')">View in Squad →</button> · ` : ""}Transfermarkt estimates through ${archiveCutoff()} · Actual fees may differ.${budgetPersistent ? "" : " Budget available for this session only."} <button class="textbtn" onclick="handbook()">Details</button></div>`;
  const groups = shortlistPool();
  const meetsTargets = (p) =>
    checkRules(p, state.role, request.rules).every((c) => !c.gap);
  const byTier = {
    low: groups.matches.filter((p) => spendBand(p, left) === "low"),
    mid: groups.matches.filter((p) => spendBand(p, left) === "mid"),
    high: [...groups.long, ...groups.over]
      .filter(meetsTargets)
      .sort((a, b) => b.fit - a.fit || b.mins - a.mins),
  };
  const group = byTier[budgetTab] || groups.matches;
  const near = groups.near.filter(
    (p) => budgetTab === "matches" || spendBand(p, left) === budgetTab,
  );
  const unknown = groups.unknown.filter(meetsTargets);
  const buy = budgetTab !== "high";
  const first = buy ? group[0] : null;
  const fallback = buy && !group.length && near.length > 0;
  const shown = fallback ? near.slice(0, 3) : group.slice(0, limit);
  $("targets").innerHTML =
    `<div class="tierTitle"><h3>Signing difficulty</h3><button class="info" aria-label="Explain signing tiers" onclick="handbook()">${icon("info", 16)}</button><span>Based on budget only</span></div>
  <div class="groupButtons" role="group" aria-label="Signing difficulty">${Object.entries(
    bandLabels,
  )
    .map(
      ([id, label]) =>
        `<button data-tier="${id}" aria-pressed="${budgetTab === id}" title="${bandInfo[id]}" onclick="toggleTier('${id}')">${label} <b>${byTier[id].length}</b></button>`,
    )
    .join("")}</div>
  <div class="explanation" aria-live="polite">${budgetTab === "matches" ? "Showing affordable players by role fit." : h(bandInfo[budgetTab])}
  ${first ? `<span class="best">Best fit · <b>${h(first.name)}</b> · <b>${money(Math.max(0, left - first.eur))}</b> left after signing</span>` : ""}</div>
  ${fallback ? '<div class="near">No exact matches. These alternatives stay in budget but miss the marked targets.</div>' : ""}
  ${shown.map((p) => planRow(p, buy, left)).join("") || '<div class="empty"><h3>No players here</h3>Try another tier or adjust the filters.</div>'}
  ${!fallback && group.length > limit ? '<button class="link more" onclick="limit+=8;updateMatches()">Show more players</button>' : ""}
  ${unknown.length && budgetTab === "matches" ? `<details class="unpriced"><summary>${unknown.length} without a recent estimate</summary><p class="tiny">No tier assigned. These players can be compared but cannot be added to the budget.</p>${unknown.map((p) => planRow(p, false, left)).join("")}</details>` : ""}`;
}
function toggleTier(id) {
  budgetTab = budgetTab === id ? "matches" : id;
  limit = 6;
  updateMatches();
  document.querySelector(`[data-tier="${id}"]`)?.focus({ preventScroll: true });
}
function planRow(p, canBuy, cash) {
  const checks = checkRules(p, state.role, request.rules);
  return `<article class="optionRow"><div class="playerHeading">${who(p)}<span class="fitLabel">Role fit</span>${scoreBadge(p)}${saveIcon(p)}</div>
 <p>${p.age ? p.age + " yrs · " : ""}${comma(p.mins)} minutes · ${valueDetails(p, cash)}</p>
 <div class="evidence">${checks.map((c) => `<span class="${c.gap ? "fail" : ""}">${h(data.metrics[c.key][0])} <b>${checkLabel(c)}</b>${c.key === "errors" && p.error_count === 0 ? " · 0 errors" : ""}${c.gap ? " · Miss" : " ✓"}</span>`).join("")}</div>
 <div class="rowActions"><button class="textbtn" onclick="compareFrom(${p.i})">${icon("compare", 16)} Compare</button>
 ${canBuy ? `<button class="textbtn" onclick="tryPlayer(${p.i})">Try in XI</button>` : `<button class="textbtn" onclick="similar(${p.i})">Find similar</button>`}
 ${canBuy ? `<button class="secondary" onclick="allocate(${p.i})">${icon("plus", 16)} Plan signing</button>` : ""}</div>
 </article>`;
}
function compareFrom(i) {
  state.left = i;
  state.right = null;
  go("compare");
}
