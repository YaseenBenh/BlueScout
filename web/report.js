/* Package one high resolution, locally rendered page as an A4 PDF. No external
   fonts or photos are fetched when exporting a report. */
function reportPDF(canvas) {
  const encode = (t) => new TextEncoder().encode(t);
  const jpeg = Uint8Array.from(
    atob(canvas.toDataURL("image/jpeg", 0.96).split(",")[1]),
    (c) => c.charCodeAt(0),
  );
  const chunks = [],
    offsets = [0];
  let length = 0;
  function add(s) {
    const bytes = typeof s === "string" ? encode(s) : s;
    chunks.push(bytes);
    length += bytes.byteLength;
  }
  function obj(n, body) {
    offsets[n] = length;
    add(n + " 0 obj\n" + body + "\nendobj\n");
  }
  add("%PDF-1.4\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  obj(
    3,
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Report 5 0 R >> >> /Contents 4 0 R >>",
  );
  const paint = "q 595 0 0 842 0 0 cm /Report Do Q\n";
  obj(4, `<< /Length ${paint.length} >>\nstream\n${paint}endstream`);
  offsets[5] = length;
  add(
    `5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
  );
  add(jpeg);
  add("\nendstream\nendobj\n");
  const xref = length;
  add("xref\n0 6\n0000000000 65535 f \n");
  for (const start of offsets.slice(1))
    add(String(start).padStart(10, "0") + " 00000 n \n");
  add(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(chunks, { type: "application/pdf" });
}
async function downloadReport(i, roleIndex = roles.indexOf(state.role)) {
  const role = roles[roleIndex],
    year = state.year,
    club = state.club;
  const p = entry(roleRows(year, role).find((r) => r[0] === i)),
    savedItem = getSaved(p, role);
  const profile = data.profiles[role],
    price = p.eur
      ? money(p.eur) + (validPrice(p) ? "" : " (older)")
      : "Unavailable",
    windowName = state.window + " " + (year + 1);
  const canvas = document.createElement("canvas");
  canvas.width = 1785;
  canvas.height = 2526;
  const ctx = canvas.getContext("2d");
  ctx.scale(3, 3);
  await document.fonts.ready;
  const navy = "#10243f",
    grey = "#516783",
    blue = "#164fca",
    mint = "#75e7c9";
  function box(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function write(
    text,
    x,
    y,
    size = 11,
    weight = 500,
    color = navy,
    align = "left",
    max = 515,
  ) {
    ctx.font = `${weight} ${size}px Inter, Arial, sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(String(text), x, y, max);
  }
  function paragraph(text, y, maxLines) {
    ctx.font = "500 10.5px Inter, Arial, sans-serif";
    let line = "",
      rows = [];
    for (const word of text.trim().split(/\s+/)) {
      if (line && ctx.measureText(line + " " + word).width > 508) {
        rows.push(line);
        line = "";
      }
      line += (line ? " " : "") + word;
    }
    rows.push(line);
    rows
      .slice(0, maxLines)
      .forEach((t, j) =>
        write(
          t + (j === maxLines - 1 && rows.length > maxLines ? "…" : ""),
          40,
          y + j * 15,
          10.5,
          500,
          grey,
        ),
      );
  }
  box(0, 0, 595, 842, "white");
  box(0, 0, 595, 159, navy);
  box(0, 156, 595, 3, mint);
  write("BlueScout", 40, 40, 18, 790, "white");
  write(
    "SCOUTING REPORT     /     " + season(year),
    555,
    39,
    10,
    650,
    mint,
    "right",
  );
  write(p.name, 40, 92, 30, 760, "white", "left", 395);
  write(
    p.club + "   ·   " + p.league + "   ·   " + role,
    40,
    116,
    11,
    650,
    mint,
    "left",
    390,
  );
  write(
    [p.country, attributes(p), comma(p.mins) + " minutes"]
      .filter(Boolean)
      .join("   ·   "),
    40,
    136,
    10,
    500,
    "white",
    "left",
    390,
  );
  write(p.fit ?? "—", 555, 94, 30, 750, "white", "right");
  write("ROLE FIT / 100", 555, 115, 9, 700, mint, "right");
  write("Recruiting club", 40, 190, 10, 500, grey);
  write(club, 40, 210, 13, 700, navy, "left", 165);
  write("Window", 226, 190, 10, 500, grey);
  write(windowName, 226, 210, 13, 700);
  write("Market estimate", 555, 190, 10, 500, grey, "right");
  write(
    price + (p.eur ? " · " + when(p.priced) : ""),
    555,
    210,
    11.5,
    700,
    navy,
    "right",
    183,
  );
  box(40, 232, 515, 1, "#dce3ed");
  write("Role profile", 40, 266, 17, 720);
  write(
    data.roles[year][role].peers + " rated players",
    555,
    265,
    10,
    500,
    grey,
    "right",
  );
  for (const [label, x] of [
    ["STAT", 40],
    ["WEIGHT", 253],
    ["PERCENTILE", 460],
    ["PER 90 / %", 555],
  ])
    write(label, x, 294, 9, 680, grey, x === 40 ? "left" : "right");
  Object.entries(profile.weights).forEach(([k, v], j) => {
    const y = 322 + j * 31;
    write(data.metrics[k][0], 40, y, 11, 590);
    write(v + "%", 253, y, 10, 550, grey, "right");
    box(276, y - 8, 118, 6, "#e5edfa");
    box(276, y - 8, 1.18 * (p.pct[j] ?? 0), 6, blue);
    write(ordinal(p.pct[j]), 460, y, 11, 660, blue, "right");
    write(fmt(p, k), 555, y, 11, 660, navy, "right");
  });
  write(
    p.fit == null
      ? "Under 270 minutes. No rating assigned."
      : "Each percentile compares this player with eligible peers who played 270+ minutes.",
    40,
    478,
    10,
    500,
    grey,
  );
  if (role === "Goalkeeper")
    write(
      "Errors leading to goals   ·   " +
        p.error_count +
        " total   ·   " +
        fmt(p, "errors") +
        " per 90",
      40,
      495,
      10,
      600,
      grey,
    );
  write("What to check on video", 40, 529, 15, 720);
  paragraph(profile.review, 551, 3);
  write("Scout notes", 40, 609, 15, 720);
  write(savedItem?.status || "", 555, 609, 11, 650, blue, "right");
  paragraph(
    savedItem?.note || "Add a note in Shortlist to include it here.",
    632,
    9,
  );
  box(40, 776, 515, 1, "#dce3ed");
  write(
    "Pannadata · Reep · Transfermarkt via dcaribou · ECB rates",
    40,
    797,
    9,
    630,
  );
  write(
    "Independent project. Market values are estimates. Check availability, fees and tactical fit separately.",
    40,
    813,
    9,
    500,
    grey,
  );
  const a = document.createElement("a"),
    url = URL.createObjectURL(reportPDF(canvas));
  a.href = url;
  a.download = `BlueScout-${p.name.replace(/[^\p{L}\d]+/gu, "-")}-${year}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
