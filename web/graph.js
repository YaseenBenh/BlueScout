/* Offline scatterplot. Keep the same limits and guide lines as filters change. */
let chartObserver;
function setChart(enabled) {
  state.chart = enabled;
  if (enabled && byId[state.pick]?.fit == null)
    state.pick = visible.find((p) => p.fit != null)?.i;
  if (!enabled) filter();
  discover();
}
function median(values) {
  const sorted = [...values].sort((a, b) => a - b),
    m = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[m] : (sorted[m - 1] + sorted[m]) / 2;
}
function graph() {
  const plotted = visible.filter((p) => p.fit != null),
    all = pool.filter((p) => p.club !== state.club && p.fit != null);
  if (!plotted.length) {
    $("rows").innerHTML =
      `<div class="empty"><h3>No scored players</h3>${searchHints(state.query, eligibleSearch(state), "query")}Change the filters or use the list to see players under 270 minutes.</div>`;
    return;
  }
  if (!plotted.some((p) => p.i === state.pick)) state.pick = plotted[0].i;
  const base = all.filter((p) => p.mins >= 450);
  const reference = base.length ? base : all;
  const xmid = median(reference.map((p) => p.mins)),
    ymid = median(reference.map((p) => p.fit));
  $("rows").innerHTML = `<section class="mapArea">
 <div class="mapTitle"><h3>Playing time vs. role fit</h3><span>${plotted.length} plotted</span></div>
 <div id="plot"><svg role="img" aria-label="${plotted.length} candidates by minutes and role fit. Choose any player in the menu below."></svg><div id="tip" hidden></div></div>
 <div class="mapCaption">Medians for ${reference.length} external players${base.length ? " with 450+ minutes" : ""} · ${comma(xmid)} min · ${+ymid.toFixed(2)} fit</div>
 <label class="plotPick">Selected player<select aria-label="Graph player" onchange="selectPlayer(Number(this.value))">${plotted.map((p) => opt(p.i, p.name + " · " + p.club, state.pick)).join("")}</select></label>
 </section><div class="help">Select a dot to open a report. The upper left highlights strong scores with less playing time. ${visible.length > plotted.length ? "Unscored players appear only in List." : ""}</div>`;
  const root = $("plot"),
    svg = root.querySelector("svg"),
    tip = $("tip");
  const xmax = Math.ceil(Math.max(500, ...all.map((p) => p.mins)) / 100) * 100;
  function paint() {
    const w = root.clientWidth;
    if (!w) return;
    const small = w < 440,
      H = small ? 330 : 405,
      L = 43,
      R = w - 9,
      T = 7,
      B = H - 49;
    const x = (m) => L + 9 + ((m - 250) / (xmax - 250)) * (R - L - 18),
      y = (v) => B - 32 - ((B - T - 64) * v) / 100;
    const cx = x(xmid),
      cy = y(ymid);
    const values = plotted.map((p) => ({ p, x: x(p.mins), y: y(p.fit) }));
    const point = values.find((v) => v.p.i === state.pick);
    const label = (a, b, t, anchor = "middle") =>
      `<text x="${a}" y="${b}" text-anchor="${anchor}">${t}</text>`;
    const line = (a, b, c, d, cls = "") =>
      `<line class="${cls}" x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`;
    const zone = (left, right, height, high, less) => {
      const room = right - left,
        first = high ? "Higher fit" : "Lower fit",
        last = less ? "less time" : "more time";
      if (room < 66) return "";
      return label(
        (left + right) / 2,
        height,
        room > 155
          ? first + " · " + last
          : (high ? "High" : "Low") + " / " + (less ? "less" : "more"),
      );
    };
    const ticks = small
      ? [270, xmax]
      : [270, Math.round((xmax + 270) / 2), xmax];
    svg.setAttribute("viewBox", `0 0 ${w} ${H}`);
    svg.setAttribute("height", H);
    svg.innerHTML = `<rect x="${L}" y="${T}" width="${R - L}" height="${B - T}" fill="var(--plot)"/>
  <rect x="${L}" y="${T}" width="${cx - L}" height="${cy - T}" fill="var(--plotBlue)"/>
  <rect x="${cx}" y="${T}" width="${R - cx}" height="${cy - T}" fill="var(--plotGreen)"/>
  ${[0, 25, 50, 75, 100].map((v) => line(L, y(v), R, y(v)) + label(L - 6, y(v) + 4, v, "end")).join("")}
  ${ticks.map((v, i) => label(x(v), B + 17, comma(v), !i ? "start" : i === ticks.length - 1 ? "end" : "middle")).join("")}
  ${line(cx, T, cx, B, "median") + line(L, cy, R, cy, "median")}
  ${zone(L, cx, T + 17, true, true) + zone(cx, R, T + 17, true, false) + zone(L, cx, B - 10, false, true) + zone(cx, R, B - 10, false, false)}
  <text transform="translate(11 ${(B + T) / 2}) rotate(-90)" text-anchor="middle">Role fit / 100</text>
  ${label((L + R) / 2, H - 5, "Minutes played")}
  ${values.map((v) => `<circle cx="${v.x}" cy="${v.y}" r="${small ? 3 : 4.6}" fill="var(--blue)" opacity=".64"/>`).join("")}
  <path transform="translate(${point.x} ${point.y})" d="M0 -8 8 0 0 8 -8 0Z" fill="#081f40" stroke="white" stroke-width="1.4"/>
  <circle id="cursorDot" r="6" fill="#074ed5" visibility="hidden"/>`;
    function nearest(e) {
      const bounds = svg.getBoundingClientRect(),
        px = e.clientX - bounds.left,
        py = e.clientY - bounds.top;
      let closest,
        range = e.pointerType === "touch" ? 26 : 17;
      for (const v of values) {
        const gap = Math.hypot(v.x - px, v.y - py);
        if (gap < range) {
          range = gap;
          closest = v;
        }
      }
      return closest;
    }
    const cursor = svg.querySelector("#cursorDot");
    function hide() {
      tip.hidden = true;
      cursor.setAttribute("visibility", "hidden");
    }
    svg.onpointerleave = hide;
    svg.onpointermove = (e) => {
      const v = nearest(e);
      if (!v || e.pointerType === "touch") return hide();
      cursor.setAttribute("cx", v.x);
      cursor.setAttribute("cy", v.y);
      cursor.setAttribute("visibility", "visible");
      tip.hidden = false;
      tip.innerHTML = `<b>${h(v.p.name)}</b> · ${h(v.p.club)}<br>${comma(v.p.mins)} min · ${v.p.fit}/100 · ${validPrice(v.p) ? money(v.p.eur) + " est." : "No recent value"}`;
      tip.style.left =
        Math.max(0, Math.min(w - tip.offsetWidth, v.x - tip.offsetWidth / 2)) +
        "px";
      tip.style.top =
        (v.y < tip.offsetHeight + 13 ? v.y + 11 : v.y - tip.offsetHeight - 10) +
        "px";
    };
    svg.onclick = (e) => {
      const v = nearest(e);
      if (v) selectPlayer(v.p.i);
    };
  }
  paint();
  chartObserver = new ResizeObserver(paint);
  chartObserver.observe(root);
}
