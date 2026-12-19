/* A deliberately small request language. All interpretation runs on this device.
   Parsing is separate from ranking, so a failed request never changes the search. */
const roleAliases = {
  gk: "Goalkeeper",
  keeper: "Goalkeeper",
  "goal keeper": "Goalkeeper",
  st: "Striker",
  cf: "Striker",
  forward: "Striker",
  "centre forward": "Striker",
  "center forward": "Striker",
  "false 9": "False Nine",
  cam: "Attacking Midfielder",
  "attacking mid": "Attacking Midfielder",
  "defensive mid": "Defensive Midfielder",
  "central mid": "Central Midfielder",
  "right wing": "Right Winger",
  "left wing": "Left Winger",
  cm: "Central Midfielder",
  cdm: "Defensive Midfielder",
  cb: "Center Back",
  "centre back": "Center Back",
  lw: "Left Winger",
  rw: "Right Winger",
  lb: "Left Back",
  rb: "Right Back",
  "box to box": "Box-to-Box Midfielder",
  "wide forward": "Inside Forward",
};
const metricAlias = {
  np: ["goals", "goals scored", "npg", "scoring", "non penalty goals"],
  xg: ["xg", "expected goals", "npxg", "non penalty xg"],
  sot: ["shots on target", "sot", "shots on goal"],
  box: ["touches in the box", "box touches"],
  errors: [
    "errors",
    "mistakes",
    "error leading to goal",
    "error leading to goals",
    "errors leading to goal",
    "errors leading to goals",
    "errors that led to goals",
  ],
  stops: ["saves", "saves made", "saves per 90"],
  save: ["save percentage", "save rate", "save pct", "save %"],
  claims: ["high claims", "claims"],
  sweep: ["sweeps", "sweeper actions"],
  drib: ["dribbling", "dribbles", "dribbles completed", "take ons"],
  key: ["key passes", "chances", "chances created"],
  xa: ["xa", "expected assists"],
  cross: ["crossing", "crosses"],
  big: ["big chances"],
  accuracy: ["passing accuracy", "pass accuracy", "pass completion"],
  passes: ["passes", "completed passes"],
  long: ["long balls", "long passes"],
  entry: ["final third entries", "attacking third entries"],
  duel: ["duels", "duel success", "duels won"],
  air: ["aerial duels", "aerials"],
  tack: ["tackles", "tackling"],
  int: ["interceptions"],
  rec: ["recoveries"],
  clr: ["clearances"],
  blocks: ["blocks"],
  headers: ["headers"],
  layoffs: ["layoffs"],
};
const cleanWords = (t) =>
  norm(t)
    .replace(/[‐‑–—-]/g, " ")
    .replace(/\s+/g, " ");
function parseBrief(text, existingRole) {
  let q = cleanWords(text)
    .replace(/\bsweeper actions\b/g, "sweeps")
    .replace(/\b(?:goalie|goal keepers?)\b/g, "goalkeeper")
    .replace(/\bligue one\b/g, "ligue 1")
    .replace(/\b(?:epl|the prem)\b/g, "premier league")
    .replace(/\bper\s+90\b/g, " ")
    .replace(
      /\b(?:with |at )?(\d{1,3})(?:st|rd|nd|th)?\s*percentile or (?:above|higher|better) in\b/g,
      "$1 percentile in",
    )
    .replace(
      /\b([a-z]+) at (?:the )?(\d{1,3})(st|nd|rd|th)? percentile\b/g,
      "$1 $2 percentile",
    )
    .replace(/(\d),(?=\d{3}\b)/g, "$1");
  if (!q || /(?:^|[\s£€$,:])[-−]\s*\d/.test(text))
    throw Error("Enter a role or a positive budget and a stat target.");
  let recognized = false;
  const reject = (message) => {
    throw Error(message);
  };
  function take(regex) {
    const m = q.match(regex);
    if (m) {
      recognized = true;
      q = q.replace(regex, " ");
    }
    return m;
  }
  const out = { rules: {}, league: "", age: 0, min: 450 };
  const registry = { ...roleAliases };
  for (const role of roles) registry[cleanWords(role)] = role;
  const named = Object.keys(registry).sort((a, b) => b.length - a.length);
  const roleRE = new RegExp("\\b(" + named.join("|") + ")s?\\b");
  const roleMatch = take(roleRE);
  if (roleMatch && roleRE.test(q)) reject("Choose one role per search.");
  out.role = roleMatch ? registry[roleMatch[1]] : existingRole;
  const found = leagues.filter((l) => q.includes(norm(l)));
  if (found.length > 1) reject("Choose one league or leave the league open.");
  if (found.length) {
    out.league = found[0];
    q = q.replace(norm(found[0]), " ");
    recognized = true;
  }
  const currencies = ["GBP", "EUR", "USD"].filter((c, i) =>
    [
      /£|\bgbp\b|\bpounds?\b/,
      /€|\beur\b|\beuros?\b/,
      /\$|\busd\b|\bdollars?\b/,
    ][i].test(q),
  );
  if (currencies.length > 1) reject("Use one currency per brief.");
  const cash =
    take(
      /(?:[£€$]\s*|\b(?:gbp|eur|usd)\s*)(\d+(?:\.\d+)?)\s*(million|mil|m|k)?\b/,
    ) ||
    take(
      /\b(\d+(?:\.\d+)?)\s*(million|mil|m|k|gbp|eur|usd|pounds?|euros?|dollars?)\b/,
    );
  if (cash) {
    let amount = Number(cash[1]);
    if (cash[2] === "k") amount /= 1000;
    else if (!["m", "mil", "million"].includes(cash[2]) && amount >= 10000)
      amount /= 1e6;
    if (amount < 0.001 || amount > 5000)
      reject("Use a positive budget of up to 5,000 million.");
    out.amount = amount;
    out.currency = currencies[0];
  } else if (currencies.length || /budget/.test(q))
    reject("Include a budget like £50m, €35m or $40m.");
  // An "under" phrase before the currency belonged to the budget, not the age.
  q = q.replace(/\b(?:under|below|up to)\s+(?=(?:and |with |,|$))/g, " ");
  const under = take(
    /(?<!errors )(?<!mistakes )(?<!to goals )(?<!to goal )\b(?:under|u)\s*(\d{2})(?!\d|th|st|nd|rd)\b(?!\s*(?:%|percent|min))/,
  );
  const upto =
    under ||
    take(/\b(?:age|aged|up to age|maximum age|max age)\s*(\d{2})\b/) ||
    take(/\b(\d{2})\s*(?:or younger|and under|and younger|years old)\b/);
  if (upto) {
    out.age = Number(upto[1]) - (under ? 1 : 0);
    if (out.age < 15 || out.age > 50)
      reject("Use a maximum age between 15 and 50.");
  }
  const mins = take(/\b(\d{1,4})\s*\+?\s*(?:min|mins|minutes)\b/);
  if (mins) {
    out.min = Number(mins[1]);
    if (out.min < 270 || out.min > 5000)
      reject(
        "Use 270 to 5,000 minutes. Players need at least 270 minutes for a score.",
      );
  }
  const aliases = {};
  for (const key of data.profiles[out.role].screen) {
    for (const alias of [
      data.metrics[key][0],
      metric(key),
      ...(metricAlias[key] || []),
    ])
      aliases[
        cleanWords(alias)
          .replaceAll("¹", "")
          .replace(/\bthe\b/g, " ")
          .replace(/\s+/g, " ")
      ] = key;
  }
  const words = Object.keys(aliases)
    .sort((a, b) => b.length - a.length)
    .join("|");
  // Reverse inequalities must never be applied as if they were the default direction.
  if (
    /\b(?:errors|mistakes)(?: leading to goals?)?\s*(?:at least|above|over|>=)/.test(
      q,
    )
  )
    reject("Use a maximum for errors. Lower is better.");
  const pct =
    "(\\d{1,3}(?:\\.\\d+)?)(?:st|nd|rd|th)?\\s*(?:percentile|percent|%)?\\s*\\+?";
  const before = new RegExp(
    "\\b" + pct + "\\s*(?:in|for|on|at|of)?\\s*(" + words + ")(?=$|[\\s,.])",
  );
  const after = new RegExp(
    "\\b(" +
      words +
      ")\\s*(?:at least|at most|under|above|below|>=|<=|of|in the|in|:)?\\s*" +
      pct +
      "(?!\\d)",
  );
  q = q.replace(/\b(?:the|a|an)\b/g, " ").replace(/\s+/g, " ");
  for (let i = 0; i < 12; i++) {
    const a = q.match(before),
      b = q.match(after);
    if (!a && !b) break;
    const first = a && (!b || a.index < b.index);
    const m = take(first ? before : after),
      k = aliases[m[first ? 2 : 1]],
      n = Number(m[first ? 1 : 2]);
    if (k !== "errors" && /\b(?:under|below|at most)\b|<=/.test(m[0]))
      reject(
        "Only errors support maximum percentiles. Choose a minimum for this stat.",
      );
    if (n > 100) reject("Use percentiles from 0 to 100.");
    if (Object.hasOwn(out.rules, k)) reject("Choose one target per stat.");
    out.rules[k] = n;
  }
  if (
    /\b(?:left|right)\s+foot(?:ed)?\b|\b(?:wages?|salary|contract|pace|speed|height|nationality|free agents?)\b/.test(
      q,
    )
  )
    reject(
      "That preference isn't a supported filter. Try the available stat fields below.",
    );
  if (!recognized || /[0-9%£€$]|percentile|\b(?:top|bottom)\b/.test(q))
    reject(
      "I couldn't match every number to a filter. Try “£50m striker, 90th percentile in goals” or use the fields below.",
    );
  return out;
}
function checkRules(p, role, rules) {
  const keys = data.profiles[role].screen;
  return Object.entries(rules).map(([key, target]) => {
    const value = p.pct[keys.indexOf(key)];
    const gap =
      value == null
        ? 101
        : Math.max(0, key === "errors" ? value - target : target - value);
    return { key, target, value, gap };
  });
}
