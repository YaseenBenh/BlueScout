// The form controls keep their original values and change handlers. One floating
// list serves every view, including controls mounted after a filter changes.
const mark = document.querySelector(".brand svg").cloneNode(true);
mark.setAttribute("xmlns", "http://www.w3.org/2000/svg");
const favicon = document.createElement("link");
favicon.rel = "icon";
favicon.href = "data:image/svg+xml," + encodeURIComponent(mark.outerHTML);
document.head.append(favicon);

function searchHints(value, items, inputId) {
  const choices = closestNames(
    value,
    items.flatMap((p) => [p.name, p.club]),
  );
  if (!choices.length) return "";
  return `<div class="corrections">Did you mean…? ${choices.map((name) => `<button class="hintPill" data-name="${h(name)}" onclick="acceptHint('${inputId}',this.dataset.name)">${h(name)}</button>`).join("")}</div>`;
}
function acceptHint(id, value) {
  const input = $(id);
  input.value = value;
  input.dispatchEvent(new Event("input"));
  input.focus({ preventScroll: true });
}

function mountPicker(control, initial = "") {
  const options = Array.from(control.options).filter(
    (o) => !o.disabled && !o.hidden,
  );
  const long =
    options.length > 9 || control.matches("#club,#role,.plotPick select");
  const label =
    control.getAttribute("aria-label") ||
    control.title ||
    control.labels?.[0]?.firstChild?.textContent.trim() ||
    "Choose";
  const anchor = control.closest(".club,.field,.sorting,.rolePick") || control;
  const popup = document.createElement("div");
  popup.id = "picker";
  popup.innerHTML = `${long ? `<label class="findOption">${icon("discover", 16)}<input id="menuSearch" type="search" placeholder="${control.id === "club" ? "Search clubs or leagues" : control.id === "role" ? "Search roles or positions" : "Search players or clubs"}" aria-label="Search · ${h(label)}" autocapitalize="none" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="pickList" aria-autocomplete="list"></label>` : ""}<div id="pickList" role="listbox" aria-label="${h(label)}" tabindex="-1"></div>`;
  (control.closest("dialog") || document.body).append(popup);
  const list = $("pickList"),
    target = $("menuSearch") || list;
  let shown = [],
    active = 0,
    needle = initial,
    typed = "",
    last = 0;
  anchor.classList.add("picking");
  control.setAttribute("aria-expanded", "true");
  control.setAttribute("aria-controls", "pickList");
  const group = (o) =>
    o.parentElement.tagName === "OPTGROUP" ? o.parentElement.label : "";
  const aliases = (o) =>
    control.id === "role"
      ? data.profiles[o.value]?.slots.join(" ") +
        " " +
        Object.keys(roleAliases)
          .filter((k) => roleAliases[k] === o.value)
          .join(" ")
      : "";
  function position() {
    if (!control.isConnected) return dismissPicker(false);
    const box = anchor.getBoundingClientRect(),
      vv = window.visualViewport;
    const h = vv?.height || innerHeight,
      w = vv?.width || innerWidth,
      top = vv?.offsetTop || 0;
    const left = vv?.offsetLeft || 0;
    const above = box.top - top - 13,
      below = top + h - box.bottom - 13;
    const up = below < Math.min(315, 46 * options.length) && above > below;
    const maxH = Math.min(416, h - 18, Math.max(150, up ? above : below));
    const width = Math.min(w - 20, Math.max(box.width, long ? 318 : 205));
    popup.style.width = width + "px";
    popup.style.maxHeight = maxH + "px";
    popup.style.left =
      Math.max(left + 10, Math.min(box.left, left + w - width - 10)) + "px";
    popup.style.top =
      Math.max(
        top + 6,
        Math.min(
          up ? box.top - 5 - popup.offsetHeight : box.bottom + 5,
          top + h - popup.offsetHeight - 8,
        ),
      ) + "px";
  }
  function highlight(idx, scroll = true) {
    list.querySelector(".cursor")?.classList.remove("cursor");
    active = idx;
    const item = $("opt-" + idx);
    if (!item) {
      target.removeAttribute("aria-activedescendant");
      return;
    }
    item.classList.add("cursor");
    target.setAttribute("aria-activedescendant", item.id);
    if (scroll) {
      const edge = list.getBoundingClientRect(),
        box = item.getBoundingClientRect();
      if (box.top < edge.top || box.bottom > edge.bottom)
        list.scrollTop += box.top - edge.top - (edge.height - box.height) / 2;
    }
  }
  function paint() {
    const raw = cleanWords(needle);
    const q =
      control.id === "club"
        ? {
            "man utd": "manchester united",
            "man united": "manchester united",
            "man city": "manchester city",
            psg: "paris saint germain",
            spurs: "tottenham hotspur",
          }[raw] || raw
        : raw;
    shown = options.filter(
      (o) =>
        !q ||
        cleanWords(o.text + " " + group(o)).includes(q) ||
        cleanWords(aliases(o)).split(" ").includes(q),
    );
    // An exact position code takes priority over incidental text, e.g. ST in "striker".
    if (control.id === "role" && roleAliases[q]) {
      const targetName = roleAliases[q];
      shown = options.filter((o) => o.value === targetName);
    }
    let correction = false;
    if (!shown.length && q) {
      const names = closestNames(
        q,
        options.map((o) => o.text),
      );
      shown = names.map((name) => options.find((o) => o.text === name));
      correction = !!shown.length;
    }
    let prev = "";
    list.innerHTML =
      (correction ? '<div class="pickGroup">Did you mean…?</div>' : "") +
        shown
          .map((o, j) => {
            const section = group(o);
            const header =
              section && prev !== section && !correction
                ? `<div class="pickGroup" role="presentation">${control.id === "club" ? leagueMark(section) : ""}${h(section)}</div>`
                : "";
            prev = section;
            let extra = "",
              suffix = "";
            if (control.id === "club")
              extra = `<span class="clubMarker" style="--clubColor:${clubTone(o.value)}">${crest(o.value, 20)}</span>`;
            if (control.id === "planLeague")
              extra = leagueMark(o.value) || icon("globe", 18);
            if (control.id === "role")
              suffix = `<small>${h(data.profiles[o.value].slots.join(" · "))}</small>`;
            return `${header}<div role="option" id="opt-${j}" data-idx="${j}" aria-selected="${o.selected}">${extra}<span>${h(o.text)}</span>${suffix}${o.selected ? icon("check", 16) : ""}</div>`;
          })
          .join("") ||
      '<div class="menuEmpty">No matches. Try a shorter name.</div>';
    list.scrollTop = 0;
    position();
    highlight(q ? 0 : Math.max(0, shown.indexOf(control.selectedOptions[0])));
  }
  function place(o) {
    if (!o) return;
    const changed = control.value !== o.value;
    dismissPicker();
    if (!changed) return;
    control.value = o.value;
    control.dispatchEvent(new Event("change", { bubbles: true }));
    const next = control.isConnected
      ? control
      : control.id
        ? $(control.id)
        : Array.from(document.querySelectorAll("select")).find(
            (el) => el.getAttribute("aria-label") === label,
          );
    next?.focus({ preventScroll: true });
  }
  list.onpointermove = (e) => {
    const o = e.target.closest("[data-idx]");
    if (o && e.pointerType === "mouse") highlight(+o.dataset.idx, false);
  };
  list.onmousedown = (e) => e.preventDefault();
  list.onclick = (e) => {
    const o = e.target.closest("[data-idx]");
    if (o) place(shown[o.dataset.idx]);
  };
  popup.onkeydown = (e) => {
    if (e.isComposing) return;
    if (e.key === "Tab") {
      dismissPicker();
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      dismissPicker();
      return;
    }
    if (e.key === "Enter" || (!long && e.key === " ")) {
      e.preventDefault();
      place(shown[active]);
      return;
    }
    if (!shown.length) return;
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      highlight(
        (active + shown.length + (e.key === "ArrowDown" ? 1 : -1)) %
          shown.length,
      );
    } else if (!long && ["Home", "End"].includes(e.key)) {
      e.preventDefault();
      highlight(e.key === "Home" ? 0 : shown.length - 1);
    } else if (!long && e.key.length === 1) {
      typed = (Date.now() - last < 650 ? typed : "") + norm(e.key);
      last = Date.now();
      const idx = shown.findIndex((o) => norm(o.text).startsWith(typed));
      if (idx >= 0) highlight(idx);
    }
  };
  if (long) {
    target.value = initial;
    target.oninput = () => {
      needle = target.value;
      paint();
    };
  }
  const onScroll = (e) => {
    if (!popup.contains(e.target)) dismissPicker(false);
  };
  window.addEventListener("scroll", onScroll, true);
  window.addEventListener("resize", position);
  window.visualViewport?.addEventListener("resize", position);
  currentPicker = {
    control,
    popup,
    close(restore) {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", position);
      window.visualViewport?.removeEventListener("resize", position);
      popup.remove();
      anchor.classList.remove("picking");
      control.removeAttribute("aria-controls");
      control.removeAttribute("aria-expanded");
      if (restore) control.focus({ preventScroll: true });
    },
  };
  paint();
  target.focus({ preventScroll: true });
}
let currentPicker = null;
function dismissPicker(restore = true) {
  const prev = currentPicker;
  currentPicker = null;
  prev?.close(restore);
}
function pickSource(e) {
  const found =
    e.target.closest("select") ||
    e.target.closest("label")?.querySelector("select");
  return found?.disabled ? null : found;
}
document.addEventListener("pointerdown", (e) => {
  if (
    currentPicker &&
    !currentPicker.popup.contains(e.target) &&
    pickSource(e) !== currentPicker.control
  )
    dismissPicker(false);
  if (e.button === 0 && e.target.matches("select")) e.preventDefault();
});
document.addEventListener("mousedown", (e) => {
  if (e.button === 0 && e.target.matches("select")) e.preventDefault();
});
document.addEventListener("click", (e) => {
  const source = pickSource(e);
  if (!source) return;
  e.preventDefault();
  const same = currentPicker?.control === source;
  dismissPicker(false);
  if (!same) mountPicker(source);
  else source.focus({ preventScroll: true });
});
document.addEventListener("keydown", (e) => {
  if (
    !e.target.matches("select") ||
    e.ctrlKey ||
    e.metaKey ||
    e.target.disabled
  )
    return;
  if (
    ["ArrowDown", "ArrowUp", " ", "Enter", "Home", "End", "F4"].includes(
      e.key,
    ) ||
    e.key.length === 1
  ) {
    e.preventDefault();
    dismissPicker(false);
    mountPicker(e.target, e.key.length === 1 ? e.key.trim() : "");
  }
});
window.addEventListener("blur", () => dismissPicker(false));

// A floating definition cannot be clipped by a card or table's overflow.
let tipOwner;
function hideDefinition() {
  $("tierTip")?.remove();
  tipOwner?.removeAttribute("aria-describedby");
  tipOwner = null;
}
function showDefinition(el) {
  hideDefinition();
  if (!el) return;
  tipOwner = el;
  const tip = document.createElement("div");
  tip.id = "tierTip";
  tip.role = "tooltip";
  tip.textContent = el.dataset.tip;
  document.body.append(tip);
  el.setAttribute("aria-describedby", tip.id);
  const b = el.getBoundingClientRect();
  tip.style.left =
    Math.max(
      8,
      Math.min(
        innerWidth - 8 - tip.offsetWidth,
        b.left + (b.width - tip.offsetWidth) / 2,
      ),
    ) + "px";
  tip.style.top =
    (b.top > tip.offsetHeight + 12
      ? b.top - tip.offsetHeight - 8
      : b.bottom + 8) + "px";
}
for (const ev of ["pointerover", "focusin"])
  document.addEventListener(ev, (e) => {
    const el = e.target.closest("[data-tip]");
    if (el?.matches("[data-tier]") && matchMedia("(hover: none)").matches)
      return;
    if (el && el !== tipOwner) showDefinition(el);
  });
for (const ev of ["pointerout", "focusout"])
  document.addEventListener(ev, (e) => {
    if (tipOwner?.contains(e.target) && !tipOwner.contains(e.relatedTarget))
      hideDefinition();
  });
document.addEventListener("pointerdown", hideDefinition);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") hideDefinition();
});
window.addEventListener("scroll", hideDefinition, true);
