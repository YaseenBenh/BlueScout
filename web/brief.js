/* A deliberately small request language. All interpretation runs on this device.
   Parsing is separate from ranking, so a failed request never changes the search. */
const roleAliases = {
  "centre half": "Center Back",
  fullback: "Full-Back",
  wingback: "Wing-Back",
  "number nine": "Striker",
  "target forward": "Target Man",
  dm: "Defensive Midfielder",
  am: "Attacking Midfielder",
  leftback: "Left Back",
  rightback: "Right Back",
  centreback: "Center Back",
  centerback: "Center Back",
  "right wing back": "Wing-Back",
  "left wing back": "Wing-Back",
  lwb: "Wing-Back",
  rwb: "Wing-Back",
  "attacking midfielder": "Attacking Midfielder",
  goalie: "Goalkeeper",
  goalies: "Goalkeeper",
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
// Bounded Damerau–Levenshtein, including adjacent transpositions.
// Only generate suggestions. A click is required to change an uncertain brief.
function typoDistance(a, b) {
  const bound = a.length >= 7 ? 2 : 1;
  if (a === b) return 0;
  if (a.length < 3 || Math.abs(a.length - b.length) > bound) return Infinity;
  let older,
    prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(
        row[j - 1] + 1,
        prev[j] + 1,
        prev[j - 1] + (a[i - 1] !== b[j - 1]),
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        row[j] = Math.min(row[j], older[j - 2] + 1);
    }
    if (Math.min(...row) > bound) return Infinity;
    older = prev;
    prev = row;
  }
  return prev[b.length] <= bound ? prev[b.length] : Infinity;
}
function closestNames(query, choices) {
  const q = cleanWords(query);
  if (q.length < 3 || q.length > 55) return [];
  return Array.from(new Set(choices))
    .map((name) => {
      const plain = cleanWords(name);
      const d = Math.min(
        ...[plain, ...plain.split(" ")].map((word) => typoDistance(q, word)),
      );
      return { name, d };
    })
    .filter((x) => Number.isFinite(x.d))
    .sort((a, b) => a.d - b.d || a.name.length - b.name.length)
    .slice(0, 3)
    .map((x) => x.name);
}
function propose(message, choices) {
  const err = new Error(message);
  err.choices = [...new Set(choices)].slice(0, 4);
  throw err;
}
function showQuestion(error) {
  const area = $("briefHint");
  area.className = error.choices ? "question" : "warn";
  area.textContent = error.message;
  for (const choice of error.choices || []) {
    const button = document.createElement("button");
    button.className = "hintPill";
    button.textContent = choice;
    button.onclick = () => {
      $("ask").value = choice;
      applyBrief(choice);
    };
    area.append(button);
  }
  if (!error.choices) $("ask").focus();
}
function interpretNames(q, out, original) {
  // Resolve a named player or a selling club in the selected role. Only use
  // records visible as of this season. Never change the user's recruiting club.
  const words = q
    .replace(/[,.!?]/g, " ")
    .trim()
    .replace(/\s+/g, " ");
  if (!words) return;
  const filler =
    /^(?:i|we|need|looking|search|want|would|can|could|you|to|please|find|like|me|some|show|give|suggest|sign|have|spend|transfer|up|my|our|with|for|in|from|of|on|at|most|and|or|by|only|players?|budget|available|under|over|below|above|least|than|less|maximum|max|within|about|around|cost|best|million|pounds?|euros?|dollars?|gbp|eur|usd|plus|worth|clubs?|team|between|who|has|is|where|that|are|aged|younger|more|no|as|well|high|low|per|out|target|signing|should|do|myself|needs|all|five|leagues?)$/;
  const phrase = words
    .split(" ")
    .filter((w) => !filler.test(w))
    .join(" ");
  if (!phrase) return;
  const people = roleRows(state.year, out.role).map((r) => players[r[0]]);
  const clubs = clubsFor(state.year);
  const names = Array.from(new Set(people.map((p) => p.name)));
  const club = clubs.find((c) => cleanWords(c) === phrase);
  if (club) {
    if (club === state.club) {
      if (/\bfrom\b/.test(words))
        throw Error(
          "Your own players are available in Compare. Choose another selling club.",
        );
      return;
    }
    if (cleanWords(original).includes("for " + phrase)) {
      propose(
        "Scouting for " +
          state.club +
          ". Do you mean a player from " +
          club +
          "?",
        [cleanWords(original).replace("for " + phrase, "from " + club)],
      );
    }
    out.entity = { club };
    return;
  }
  const named = names.filter((x) => cleanWords(x) === phrase);
  if (named.length === 1) {
    if (people.some((p) => p.name === named[0] && p.club === state.club))
      throw Error(
        "This is one of your players. Open Compare to benchmark them.",
      );
    out.entity = { name: named[0] };
    return;
  }
  const roleWords = [
    ...roles,
    ...Object.keys(roleAliases),
    ...leagues,
    "million",
    "minutes",
    "percentile",
    "pounds",
    "dollars",
    ...Object.values(metricAlias).flat(),
  ];
  const exact = roleWords.some((w) => cleanWords(w) === phrase);
  const corrections = exact ? [] : closestNames(phrase, roleWords);
  const start = cleanWords(original);
  const opts = [];
  function offer(part, value) {
    const index = start.indexOf(part);
    if (index === -1) return;
    const next = (
      start.slice(0, index) +
      value +
      start.slice(index + part.length)
    ).trim();
    if (cleanWords(next) !== start) opts.push(next);
  }
  if (phrase === "midfielder" || phrase === "midfield") {
    [
      "central midfielder",
      "attacking midfielder",
      "defensive midfielder",
    ].forEach((value) => offer(phrase, value));
    if (opts.length) propose("Which midfield role?", opts);
  }
  for (const name of corrections) offer(phrase, name);
  if (["defender", "defence", "defense", "back"].includes(phrase)) {
    ["center back", "full back", "wing back"].forEach((v) => offer(phrase, v));
    if (opts.length) propose("Which defensive role?", opts);
  }
  const choices = [...clubs, ...names];
  const partial =
    phrase.length >= 3
      ? choices.filter((c) => cleanWords(c).split(" ").includes(phrase))
      : [];
  for (const name of [...partial, ...closestNames(phrase, choices)])
    offer(phrase, name);
  if (!opts.length && phrase.length >= 4) {
    const others = players.filter((p) => p.season === state.year);
    const candidates = others.filter(
      (p) =>
        cleanWords(p.name) === phrase ||
        cleanWords(p.name).split(" ").includes(phrase),
    );
    for (const q of candidates.slice(0, 2)) {
      const possible =
        roles.find(
          (r) => data.profiles[r].slots.length === 1 && rankFor(q, r),
        ) || roles.find((r) => rankFor(q, r));
      if (possible) {
        const match = roles.find((r) => start.includes(cleanWords(r)));
        const replacement = (
          match ? start.replace(cleanWords(match), "") : start
        ).replace(phrase, q.name);
        opts.push((possible + " " + replacement).replace(/\s+/g, " ").trim());
      }
    }
    if (opts.length)
      propose(
        "This player may be listed in another role. Did you mean…?",
        opts,
      );
  }
  if (opts.length) propose("Did you mean…?", opts);
  throw Error(
    "I couldn’t match “" +
      phrase +
      "”. Choose a role, or include a player or selling club for that role.",
  );
}
const briefVocabulary = new Set(
  cleanWords(
    [
      ...roles,
      ...Object.keys(roleAliases),
      ...leagues,
      ...Object.values(metricAlias).flat(),
      ...Object.values(data.metrics).map((m) => m[0]),
      "percentile minutes",
    ].join(" "),
  ).split(" "),
);
const correctionTerms = [...briefVocabulary].filter((w) => w.length >= 5);
function suggestSpelling(text) {
  return text.replace(/\b[a-z]{4,}\b/gi, (word) => {
    const v = norm(word);
    if (
      briefVocabulary.has(v) ||
      briefVocabulary.has(v.replace(/s$/, "")) ||
      [
        "minute",
        "player",
        "goes",
        "score",
        "teams",
        "where",
        "below",
        "three",
        "about",
        "under",
        "goal",
        "goals",
        "within",
        "either",
        "level",
        "month",
        "starts",
        "first",
      ].includes(v)
    )
      return word;
    const hits = correctionTerms.filter((w) => typoDistance(v, w) === 1);
    return hits.length === 1 ? hits[0] : word;
  });
}
function normalizeAmount(text) {
  return text
    .replace(
      /(\d)\s*(?:milion|milllion|millon|millin|milions|millons|millions|mils|mill)\b/gi,
      "$1 million",
    )
    .replace(/\b(\d{1,3}(?:[, ]\d{3})+)(?=\b|m\b)/gi, (x) =>
      x.replace(/[, ]/g, ""),
    )
    .replace(
      /(\d+(?:\.\d+)?)\s*(m|mn|mil|million|k)?\s*([£€$])(?=\s|$)/gi,
      (_, n, unit, symbol) => symbol + n + (unit || ""),
    )
    .replace(/\b(gbp|usd|eur)(?=\d)/gi, "$1 ")
    .replace(/(\d)(m|mn|mil|million)?(gbp|eur|usd)\b/gi, "$1$2 $3")
    .replace(/(\d+),(\d{1,2})(?=\s*(?:m|mil|million)\b)/gi, "$1.$2");
}
// Try the exact grammar first, so names and valid requests always take priority.
function parseBrief(text, existingRole) {
  try {
    return parseExact(text, existingRole);
  } catch (e) {
    if (
      !e.choices &&
      !/single budget|one currency|positive budget|maximum for|0 to 100/.test(
        e.message,
      )
    ) {
      const guess = suggestSpelling(text);
      if (guess !== text) propose("Did you mean…?", [guess]);
    }
    throw e;
  }
}
function parseExact(text, existingRole) {
  if (!text.trim()) throw Error("What role or budget are you looking for?");
  const corrected = normalizeAmount(text);
  let q = cleanWords(corrected)
    .replace(/\bi am\b/g, "i")
    .replace(/\b(?:man utd|man united|manchester utd)\b/g, "manchester united")
    .replace(/\bman city\b/g, "manchester city")
    .replace(/\b(?:psg|paris sg)\b/g, "paris saint germain")
    .replace(/\bspurs\b/g, "tottenham hotspur")
    .replace(/\b(?:the )?first team\b/g, " ")
    .replace(/\b(?:wanna|im looking|i'm looking|i’d like|i'd like)\b/g, "want")
    .replace(/\b(?:the )?english premier league\b/g, "premier league")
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
    );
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
  if (roleMatch && roleRE.test(q)) {
    const second = q.match(roleRE);
    const both = cleanWords(text);
    const remove = (part) =>
      both
        .replace(new RegExp("\\b" + part + "\\b"), "")
        .replace(/\b(or|and)\b/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    propose("Which role should I use?", [
      remove(roleMatch[0]),
      remove(second[0]),
    ]);
  }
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
      /(?:[£€$]\s*|\b(?:gbp|eur|usd)\s*)(\d+(?:\.\d+)?)\s*(million|mil|mn|m|k)?\b/,
    ) ||
    take(
      /\b(\d+(?:\.\d+)?)\s*(million|mil|mn|m|k|gbp|eur|usd|pounds?|euros?|dollars?)\b/,
    ) ||
    take(/\b(\d{5,10})\b/) ||
    take(/\bbudget\s*(?:is|of|=|:)?\s*(\d+(?:\.\d+)?)\b/);
  if (cash) {
    let amount = Number(cash[1]);
    if (cash[2] === "k") amount /= 1000;
    else if (
      !["m", "mil", "mn", "million"].includes(cash[2]) &&
      amount >= 10000
    )
      amount /= 1e6;
    if (amount < 0.001 || amount > 5000)
      reject("Use a positive budget up to 5,000 million.");
    out.amount = amount;
    out.currency = currencies[0];
    q = q.replace(/\b(?:gbp|eur|usd|pounds?|euros?|dollars?)\b/g, " ");
    if (/[£€$]|\b\d+(?:\.\d+)?\s*(?:million|mil|mn|m|k)\b|\b\d{5,}\b/.test(q))
      reject("Which single budget should I use? Enter one amount.");
  } else if (currencies.length || /budget/.test(q))
    reject("How much can you spend? Try 50m or 50,000,000.");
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
  if (!cash && /^\s*(\d{1,4}(?:\.\d+)?)\s*$/.test(q)) {
    const n = q.trim();
    propose("Is that a budget in millions?", [text.replace(n, n + "m")]);
  }
  if (!/[0-9%£€$]|percentile|\b(?:top|bottom)\b/.test(q)) {
    interpretNames(q, out, text);
    recognized ||= !!out.entity;
  }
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
