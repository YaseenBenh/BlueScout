/* The shortlist records observations. A separate plan records intended purchases.
   A player's ID can occupy only one slot in a club/season/window budget. */
// Start clean even on a browser that persisted the old demonstration budget.
const ledgerKey = "bluescout.budgets.v2";
function previousPlan() {
  try {
    const old = JSON.parse(
      localStorage.getItem("bluescout.budgets.v1") || "{}",
    )[plan()];
    if (
      old &&
      Array.isArray(old.ids) &&
      old.euros > 0 &&
      (old.ids.length || Math.abs(old.euros * fx().GBP - 50e6) > 0.01)
    )
      return old;
  } catch {}
  return null;
}
function restoreBudget() {
  const previous = previousPlan();
  if (!previous || ledger().euros || ledger().ids.length) return;
  ledgers[plan()] = previous;
  keepBudget();
  render();
}
function startOver() {
  if (
    !confirm(
      "Reset this transfer window to zero and remove its planned signings? Your shortlist will stay saved.",
    )
  )
    return;
  ledgers[plan()] = { currency: ledger().currency, euros: 0, ids: [] };
  if (pitch.key === plan()) pitch.key = "";
  keepBudget();
  request = defaultRequest();
  budgetTab = "matches";
  limit = 6;
  render();
}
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
    euros: 0,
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
  entity: null,
  text: "",
  feedback: "",
});
let request = defaultRequest();
function clearRules() {
  request.rules = {};
  request.entity = null;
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
const bandLabels = {
  low: "Attainable Target",
  mid: "Realistic Target",
  high: "Long Shot",
};
const bandInfo = {
  low: "More accessible. The estimate uses up to 35% of your remaining budget.",
  mid: "Within reach. The estimate fits your budget but uses more than 35% of the balance.",
  high: "Unlikely on this plan. The estimate exceeds your balance or reaches €100m. You can still compare this player.",
};
const longShot = (p) => validPrice(p) && p.eur >= data.market.longShot;
function spendBand(p, cash = remaining()) {
  if (!validPrice(p)) return null;
  if (longShot(p) || p.eur > cash + 1e-6) return "high";
  return p.eur <= cash * 0.35 + 1e-6 ? "low" : "mid";
}
function tierLabel(p, tier = spendBand(p)) {
  if (ledger().ids.includes(p.player_id)) return "Planned";
  return ledger().euros ? bandLabels[tier] || "" : "";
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
    : p.club === state.club || (!ledger().euros && !planned)
      ? ""
      : `<span class="band ${planned ? "planned" : tier}" tabindex="0" data-tip="${planned ? "Included in your plan" : bandInfo[tier]}">${tierLabel(p, tier)}</span>`;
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
  return `Transfermarkt market estimates through ${archiveCutoff()} are a guide. Actual fees, wages, contracts and willingness to move are unknown. We use the latest published value by each season’s cutoff. Prices over 365 days old and missing prices are excluded. An Attainable Target uses up to 35% of the remaining budget. A Realistic Target uses more than 35% and fits the balance. Long Shots exceed the balance or reach €100m and cannot be planned. These tiers measure affordability only. Currency rates on ${when(rate.date)} were £${rate.GBP} and $${rate.USD} per euro.`;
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
      (request.entity?.club && request.entity.club !== p.club) ||
      (request.entity?.name && request.entity.name !== p.name) ||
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
  if (q.entity) applied.push(q.entity.name || q.entity.club);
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
      entity: parsed.entity,
      text,
      feedback: interpretBrief(parsed),
    };
    budgetTab = "matches";
    limit = 6;
    render();
    if (matchMedia("(max-width:900px)").matches)
      $("wallet").scrollIntoView({ block: "start" });
  } catch (error) {
    showQuestion(error);
  }
}
function explainTiers() {
  openModal(
    "Signing Probability",
    `<p>These categories describe how far your budget can go. Negotiations, contracts and player interest are unknown.</p>${Object.keys(
      bandLabels,
    )
      .map((k) => `<h4>${bandLabels[k]}</h4><p>${bandInfo[k]}</p>`)
      .join(
        "",
      )}<p class="tiny">Estimates older than one year and missing prices stay unclassified. The tiers update after each planned signing.</p>`,
  );
}
// Compare like-for-like peers independent of the budget and other filters.
function priceContext(p) {
  if (!validPrice(p) || p.fit == null || p.mins < 450) return "";
  const prices = pool
    .filter(
      (x) =>
        x.i !== p.i &&
        x.mins >= 450 &&
        x.fit != null &&
        validPrice(x) &&
        Math.abs(x.fit - p.fit) <= 5,
    )
    .map((x) => x.eur)
    .sort((a, b) => a - b);
  if (prices.length < 5) return "";
  const n = prices.length,
    med = (prices[Math.floor((n - 1) / 2)] + prices[Math.floor(n / 2)]) / 2;
  const delta = Math.round(100 * (p.eur / med - 1));
  return `<span class="peerValue">${delta ? Math.abs(delta) + "% " + (delta < 0 ? "below" : "above") : "Close to"} the ${money(med)} median for ${n} other players within 5 fit points <button class="info" onclick="priceMethod()" aria-label="Explain the price comparison">${icon("info", 14)}</button></span>`;
}
function priceMethod() {
  openModal(
    "Comparing market estimates",
    `<p>BlueScout compares this estimate with the middle price for other players in the same role and season, within five points of this player’s score. The group covers all five leagues and ignores your budget and filters.</p><p>Every player needs at least 450 minutes and a recent estimate. We need five or more peers. Age, contract length and league economics can explain differences. A low price alone cannot establish a bargain.</p>`,
  );
}
function handbook() {
  openModal(
    "How to write a brief",
    `<p>Enter a role, budget and optional stat targets. Try 50m, 50 million or 50,000,000. We use your selected currency unless you specify another. Add a selling club or player name to narrow the matches. You choose whether to accept spelling suggestions.</p>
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
 <form id="briefForm">${icon("discover", 21)}<input maxlength="250" id="ask" aria-label="Describe your transfer brief" value="${h(request.text)}" placeholder="Enter your budget, position and stats"><button class="primary" type="submit">${icon("send", 16)} Find players</button></form>
 <div class="hints"><span id="briefHint" role="status">${h(request.feedback) || "Type a brief or set the filters below."}</span><button class="textbtn" onclick="handbook()">Examples &amp; limits ${icon("info", 15)}</button><button class="textbtn jumpResults" onclick="$('wallet').scrollIntoView()">View results ${icon("right", 14)}</button></div></section>
 <div class="builder">
 <aside class="card specifications"><div class="sectionhead"><h2>Transfer brief</h2><button class="textbtn" onclick="request=defaultRequest();budgetTab='matches';renderPlanner()">Reset filters</button></div>
 <label class="label" for="cap">Total budget in millions</label><div class="amount"><select id="ccy" aria-label="Currency">${Object.entries(
   units,
 )
   .map(([c, s]) => opt(c, s + " " + c, account.currency))
   .join("")}</select>
 <input id="cap" type="text" inputmode="decimal" maxlength="36" required aria-label="Budget in millions" value="${+((account.euros * fx()[account.currency]) / 1e6).toFixed(5)}"><b>m</b></div>
 <div class="miniFields">${field("role", "Scouting role", "target")}
 <label class="label">League<select id="planLeague">${["", ...leagues].map((l) => opt(l, l || "All five leagues", request.league)).join("")}</select></label>
 <div class="half"><label class="label">Minimum minutes<input id="planMin" type="number" inputmode="numeric" min="270" max="5000" required value="${request.min}"></label><label class="label">Maximum age<input id="planAge" type="number" inputmode="numeric" min="15" max="50" placeholder="All ages" value="${request.age || ""}"></label></div></div>
 <details class="rankFilters" ${Object.keys(request.rules).length ? "open" : ""}><summary>Stat percentiles ${icon("chev", 16)}</summary>
 <p class="tiny">90 targets roughly the top 10% of ${peers} players in this role. ${profile.screen.includes("errors") ? "For errors, use a low maximum. " : ""}Leave fields blank to skip them.</p>
 ${profile.screen.slice(0, 5).map(ruleInput).join("")}
 ${more.length ? `<details ${more.length === 1 || more.some((k) => request.rules[k] != null) ? "open" : ""}><summary>More stats</summary>${more.map(ruleInput).join("")}</details>` : ""}
 <button class="textbtn explainRank" onclick="method()">How percentiles work ${icon("info", 15)}</button></details>
 </aside><div class="outcomes"><section id="wallet" class="card"></section><section class="card targets" id="targets"></section></div></div>`;
  $("ask").oninput = () => {
    $("briefHint").className = "";
    $("briefHint").textContent =
      "Try 50m, 50 million or 50,000,000. Press Enter to search.";
  };
  $("briefForm").onsubmit = (e) => {
    e.preventDefault();
    applyBrief($("ask").value);
  };
  $("ccy").onchange = (e) => {
    account.currency = e.target.value;
    request.entity = null;
    keepBudget();
    request.text = "";
    request.feedback = "Same total, converted to " + account.currency + ".";
    renderPlanner();
  };
  $("planLeague").onchange = (e) => {
    request.league = e.target.value;
    editRequest();
  };
  $("cap").onfocus = (e) => e.target.select();
  $("cap").onblur = () => {
    if ($("cap").checkValidity())
      $("cap").value = +(
        (account.euros * fx()[account.currency]) /
        1e6
      ).toFixed(5);
  };
  for (const input of document.querySelectorAll(".specifications input"))
    input.oninput = editRequest;
  updateMatches();
}
function capValue(raw) {
  const clean = normalizeAmount(raw.trim());
  if (/^0+(?:\.0+)?$/.test(clean)) return { amount: 0 };
  if (
    !/^(?:(?:[£€$]|gbp|usd|eur)\s*)?(?:\d+(?:\.\d*)?|\.\d+)\s*(?:m|mn|mil|million|k)?(?:\s*(?:gbp|eur|usd|pounds?|euros?|dollars?))?$/i.test(
      clean,
    )
  )
    return null;
  try {
    const result = parseBrief(
      "budget " + clean.replace(/^\./, "0.").replace(/\.$/, ""),
      state.role,
    );
    return result.amount ? result : null;
  } catch {
    return null;
  }
}
function editRequest() {
  const inputs = Array.from(document.querySelectorAll(".specifications input"));
  $("ask").value = request.text = "";
  request.feedback = "";
  request.entity = null;
  $("briefHint").className = "";
  const cap = $("cap"),
    parsed = capValue(cap.value);
  cap.setCustomValidity(
    parsed ? "" : "Enter a positive amount, such as 50 or £50m.",
  );
  if (!parsed || inputs.some((x) => !x.checkValidity())) {
    $("briefHint").className = "warn";
    $("briefHint").textContent = parsed
      ? "Check the highlighted fields. Percentiles run from 0 to 100."
      : "Enter a budget such as 50, 50m or £50 million.";
    $("wallet").innerHTML = "";
    $("targets").innerHTML =
      '<div class="empty">Enter a valid budget, minutes and stat targets to see results.</div>';
    return;
  }
  $("briefHint").textContent = "Manual filters applied.";
  const account = ledger();
  if (
    (parsed.currency && account.currency !== parsed.currency) ||
    parsed.amount !==
      +((account.euros * fx()[account.currency]) / 1e6).toFixed(5)
  ) {
    account.currency = parsed.currency || account.currency;
    $("ccy").value = account.currency;
    account.euros = (parsed.amount * 1e6) / fx()[account.currency];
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
  hideDefinition();
  const account = ledger(),
    left = remaining(),
    items = purchases(),
    spent = account.euros - left;
  $("wallet").innerHTML =
    `<div class="balance"><div><span>${left < 0 ? "Over budget" : "Remaining budget"}</span><strong>${money(Math.abs(left))}</strong></div>
 <div><span>${items.length} planned · ${money(spent)} of ${money(account.euros)}</span><div class="track"><b style="width:${account.euros ? Math.min((spent / account.euros) * 100, 100) : spent > 0 ? 100 : 0}%"></b></div></div></div>
 ${items.map((p) => `<div class="allocated">${crest(p.club)}${h(p.name)} <b>${money(p.eur)}</b><button aria-label="Remove ${h(p.name)} from budget" onclick="allocate(${p.i})">${icon("close", 17)}</button></div>`).join("")}
 <div class="assumptions">${account.euros || items.length ? '<button class="textbtn" onclick="startOver()">Reset plan</button> · ' : ""}${items.length ? `<button class="textbtn" onclick="go('squad')">View in Squad →</button> · ` : ""}Transfermarkt estimates through ${archiveCutoff()} · Actual fees may differ.${budgetPersistent ? "" : " Budget available for this session only."} <button class="textbtn" onclick="handbook()">Details</button></div>`;
  if (account.euros === 0) {
    const old = items.length ? null : previousPlan();
    $("targets").innerHTML =
      `<div class="empty"><h3>Set your transfer budget</h3>
      <p>Enter an amount to see who fits your budget. Only players you choose will join your plan.</p>
      <button class="primary" onclick="$('cap').focus()">Set budget</button>
      ${old ? `<p><button class="textbtn" onclick="restoreBudget()">Restore previous plan · ${money(old.euros, old.currency)} · ${old.ids.length} planned</button></p>` : ""}</div>`;
    return;
  }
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
    `<div class="tierTitle"><h3>Signing Probability</h3><button class="info" aria-label="Explain signing tiers" onclick="explainTiers()">${icon("info", 16)}</button><span>Based on budget only</span></div>
  <div class="groupButtons" role="group" aria-label="Signing Probability">${Object.entries(
    bandLabels,
  )
    .map(
      ([id, label]) =>
        `<button data-tier="${id}" aria-pressed="${budgetTab === id}" data-tip="${bandInfo[id]}" aria-description="${bandInfo[id]}" onclick="toggleTier('${id}')"><span>${label}</span> <b>${byTier[id].length}</b></button>`,
    )
    .join("")}</div>
  <div class="explanation" aria-live="polite">${budgetTab === "matches" ? "Showing affordable players by role fit." : h(bandInfo[budgetTab])}
  ${first ? `<span class="best">Best fit · <b>${h(first.name)}</b> · <b>${money(Math.max(0, left - first.eur))}</b> left after signing</span><span class="priceReason">${strength(first)} ${priceContext(first)}</span>` : ""}</div>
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
  return `<article class="optionRow"><div class="playerHeading"><button class="openBrief" onclick="historyReport(${p.i})" aria-label="Tactical profile for ${h(p.name)}">${who(p)}</button><span class="fitLabel">Role fit</span>${scoreBadge(p)}${saveIcon(p)}</div>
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
