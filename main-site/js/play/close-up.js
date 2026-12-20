// Close Up's play screen. The board itself is drawn by boardHtml in
// js/games/close-up.js (replays draw the same); this adds the speed meter,
// the guess box with its suggestions, the Give up and Next buttons and the
// clicks. See js/play/host.js.
//
// The suggestions come from every weapon's name, never from the game's own
// pictures, so they cannot give the answer away. The names load once per
// page: from the info base's saved copy first, so suggestions appear at once,
// then the API's list is merged in when it arrives (the saved copy can be
// stale). If neither works the box takes any text.

import { escapeHtml, hydrateIcons } from "../ui.js";
import { call } from "../api.js";
import { getSettings } from "../settings.js";
import { turnSpeed } from "../engine/rules.js";
import { POINTS, ZOOMS, boardHtml, imageUrl, isRight, shownIndex, zoomLevel } from "../games/close-up.js";
import { savedWeapons } from "../games/weapons.js";

const MAX_SUGGESTIONS = 8;

// Lower case, accents gone, spaces squashed: how typed text meets a name.
const norm = (text) =>
  String(text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

// ---------------------------------------------------------------------------
// The weapon names
// ---------------------------------------------------------------------------

let namesPromise = null;
const nameWaiters = new Set(); // called when more names are merged in

const toEntries = (list) => {
  const names = [...new Set((list ?? []).filter((n) => typeof n === "string" && n.trim()).map((n) => n.trim()))];
  return names.map((name) => ({ name, key: norm(name), words: norm(name).split(" ").filter(Boolean) }));
};
const byName = (a, b) => a.name.localeCompare(b.name);

// Every weapon's name, sorted, or null when they could not be had. The list
// returned may grow later, in place, when the API's names arrive.
function loadNames() {
  namesPromise ??= (async () => {
    let saved = [];
    try {
      const rows = await savedWeapons();
      if (Array.isArray(rows)) saved = rows.map((r) => r?.name);
    } catch {
      // The API's names are still to come.
    }
    const fromApi = call("GET", "/api/infobase?table=weapons&names=1")
      .then((data) => (Array.isArray(data?.names) ? data.names : []))
      .catch(() => []);
    const list = toEntries(saved).sort(byName);
    if (!list.length) {
      const entries = toEntries(await fromApi).sort(byName);
      return entries.length ? entries : null;
    }
    // Merge the API's names in the background.
    fromApi.then((api) => {
      const have = new Set(list.map((n) => n.key));
      const extra = toEntries(api).filter((n) => !have.has(n.key));
      if (!extra.length) return;
      list.push(...extra);
      list.sort(byName);
      nameWaiters.forEach((fn) => fn());
    });
    return list;
  })();
  // A failed load is tried again the next time a game starts.
  namesPromise.then((n) => {
    if (!n) namesPromise = null;
  });
  return namesPromise;
}

// Names whose words start with the typed words, shortest first.
function suggest(names, text, skip) {
  const typed = norm(text).split(" ").filter(Boolean);
  if (!names || !typed.length) return [];
  return names
    .filter((n) => !skip.has(n.key) && typed.every((t) => n.words.some((w) => w.startsWith(t))))
    .sort((a, b) => a.name.length - b.name.length || a.name.localeCompare(b.name))
    .slice(0, MAX_SUGGESTIONS)
    .map((n) => n.name);
}

// ---------------------------------------------------------------------------
// How to play, and the look back
// ---------------------------------------------------------------------------

export function rulesHtml(def) {
  const target = Math.round(def.turnTargetMs / 1000);
  const worth = POINTS.map((p, i) => `<li>Zoom ${i + 1}${i === 0 ? " (the closest)" : i === POINTS.length - 1 ? " (the whole picture)" : ""}: ${p} points.</li>`).join("");
  return `
    <p>You see a weapon's screenshot zoomed right in. Type its name. Every wrong guess zooms the picture out a step, and the last step shows all of it.</p>
    <ul class="play-list">${worth}</ul>
    <p>Start typing and pick a name from the suggestions, or press Enter to guess what you've typed. There are ${ZOOMS.length} zooms, so ${ZOOMS.length} wrong guesses end the picture with no points. Variants count: "Bad News XF4354" is right for "Bad News". Press <strong>Give up</strong> any time to see the answer and move on.</p>
    <p>There is no time limit. Your speed bonus starts at ×1.5 and drains to ×1.0 by ${target} seconds, then slowly down to ×0.5. The clock stops while you read each answer. Later pictures are worth more. Ten pictures a game.</p>`;
}

export function summaryHtml(run) {
  const s = run.session.state;
  const rows = s.qs
    .map((q, i) => {
      const r = s.results[i];
      if (!r) return "";
      const how = r.solved ? `Zoom ${r.guesses.length}` : r.gaveUp ? "Gave up" : "Not found";
      const base = r.solved ? POINTS[r.guesses.length - 1] : 0;
      return `<tr><td>${i + 1}</td><td><span class="cu-sum-name" data-tier="${escapeHtml(q.tier)}">${escapeHtml(q.answer)}</span></td><td>${how}</td><td class="num">${r.guesses.length}</td><td class="num">${base}</td></tr>`;
    })
    .join("");
  return `
    <section class="panel">
      <h2 class="panel-head">The pictures</h2>
      <div class="panel-body">
        <div class="table-wrap"><table class="data-table cu-summary">
          <thead><tr><th>#</th><th>Weapon</th><th>How it went</th><th class="num">Guesses</th><th class="num">Base</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
      </div>
    </section>`;
}

// ---------------------------------------------------------------------------
// The screen
// ---------------------------------------------------------------------------

export function play(el, run, { over, done }) {
  const { session, def } = run;
  const showMeter = getSettings().show_timer !== false;
  const uid = `cu-${Math.random().toString(36).slice(2, 8)}`;
  el.innerHTML = `
    <div class="cu">
      <div class="cu-bar panel">
        <div class="cu-meter"${showMeter ? "" : " hidden"}>
          <span class="cu-meter-label"><span data-icon="timer"></span><span class="cu-meter-text">Speed ×1.50</span></span>
          <span class="cu-meter-track" aria-hidden="true"><span class="cu-meter-fill"></span><span class="cu-meter-mark"></span></span>
        </div>
        <button class="btn btn-primary cu-go" type="button" hidden></button>
      </div>
      <div class="cu-stage"></div>
      <p class="cu-live visually-hidden" role="status" aria-live="polite"></p>
      <form class="cu-form panel" autocomplete="off" novalidate hidden>
        <div class="cu-combo">
          <label class="visually-hidden" for="${uid}-input">Weapon name</label>
          <input class="field cu-input" id="${uid}-input" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${uid}-list" maxlength="80" placeholder="Type a weapon's name" autocapitalize="off" spellcheck="false" enterkeyhint="go">
          <ul class="cu-list" id="${uid}-list" role="listbox" aria-label="Suggestions" hidden></ul>
        </div>
        <div class="cu-form-actions">
          <button class="btn btn-primary" type="submit"><span data-icon="check"></span>Guess</button>
          <button class="btn btn-quiet cu-giveup" type="button">Give up</button>
        </div>
        <p class="cu-msg muted" role="status"></p>
      </form>
    </div>`;
  hydrateIcons(el);
  const stage = el.querySelector(".cu-stage");
  const go = el.querySelector(".cu-go");
  const form = el.querySelector(".cu-form");
  const input = el.querySelector(".cu-input");
  const list = el.querySelector(".cu-list");
  const msg = el.querySelector(".cu-msg");
  const meterText = el.querySelector(".cu-meter-text");
  const fill = el.querySelector(".cu-meter-fill");
  const meter = el.querySelector(".cu-meter");
  const bar = el.querySelector(".cu-bar");
  const live = el.querySelector(".cu-live");

  let names = null; // [{ name, key, words }] once loaded, else null: any text goes
  let shown = []; // the suggestions on screen
  let active = -1; // the highlighted one
  let alive = true;
  loadNames().then((n) => {
    if (!alive) return;
    names = n;
    paintList();
  });
  // The list grows in place when the API's names arrive.
  const onMoreNames = () => alive && paintList();
  nameWaiters.add(onMoreNames);

  const wrongKeys = () => new Set(session.state.guesses.map(norm));

  function paintList() {
    shown = session.state.open ? suggest(names, input.value, wrongKeys()) : [];
    if (active >= shown.length) active = shown.length - 1;
    list.hidden = !shown.length;
    list.innerHTML = shown
      .map((n, i) => `<li class="cu-opt${i === active ? " is-active" : ""}" id="${uid}-opt-${i}" role="option" aria-selected="${i === active}" data-i="${i}">${escapeHtml(n)}</li>`)
      .join("");
    input.setAttribute("aria-expanded", String(shown.length > 0));
    if (active >= 0 && shown.length) input.setAttribute("aria-activedescendant", `${uid}-opt-${active}`);
    else input.removeAttribute("aria-activedescendant");
    list.querySelector(".is-active")?.scrollIntoView({ block: "nearest" });
  }

  function closeList() {
    active = -1;
    shown = [];
    list.hidden = true;
    list.innerHTML = "";
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  }

  function pick(i) {
    input.value = shown[i];
    msg.textContent = "";
    closeList();
    input.focus({ preventScroll: true });
  }

  function submit() {
    const text = input.value.trim();
    if (!text) {
      msg.textContent = "Type a weapon's name first.";
      return;
    }
    const q = session.state.qs[shownIndex(session.state)];
    // The picture's own answer is always allowed, even if the name list lacks it.
    if (names && !names.some((n) => n.key === norm(text)) && !(q && isRight(q, text))) {
      msg.textContent = "That isn't a weapon name. Pick one from the suggestions.";
      return;
    }
    if (wrongKeys().has(norm(text))) {
      msg.textContent = "You've already tried that one.";
      return;
    }
    msg.textContent = "";
    input.value = "";
    closeList();
    // The change handler repaints; focus stays in the box.
    if (!session.act({ guess: text })) msg.textContent = "That guess couldn't be taken.";
  }

  function paintGo() {
    const s = session.state;
    const closed = !s.open || session.over;
    go.hidden = !closed;
    form.hidden = closed;
    // No empty strip when there is neither meter nor button.
    bar.hidden = !showMeter && go.hidden;
    if (!closed) return;
    go.innerHTML = session.over ? `<span data-icon="trophy"></span>See your score` : `Next picture<span data-icon="chevronRight"></span>`;
    hydrateIcons(go);
  }

  let shownPic = -1; // the picture index last drawn

  function paint() {
    const oldImg = stage.querySelector(".cu-img");
    const wasBroken = oldImg?.parentNode.classList.contains("is-broken");
    const index = shownIndex(session.state);
    stage.innerHTML = boardHtml(session.state);
    hydrateIcons(stage);
    const fresh = stage.querySelector(".cu-img");
    if (oldImg && fresh && index === shownPic) {
      // Same picture: keep the old element so its zoom transition runs.
      const { transform, transformOrigin } = fresh.style;
      oldImg.alt = fresh.alt;
      fresh.replaceWith(oldImg);
      if (wasBroken) oldImg.parentNode.classList.add("is-broken");
      void oldImg.offsetWidth; // flush, so the change below animates
      oldImg.style.transformOrigin = transformOrigin;
      oldImg.style.transform = transform;
    }
    shownPic = index;
    paintGo();
    paintList();
  }

  // The speed factor this picture would get if solved now.
  function tick() {
    if (!showMeter) return;
    const open = session.state.open && !session.over;
    const speed = turnSpeed(session.turnElapsed(), def.turnTargetMs);
    meter.classList.toggle("is-paused", !open);
    meterText.textContent = open ? `Speed ×${(speed / 1000).toFixed(2)}` : "Clock stopped";
    // 0.5 to 1.5 across the track; the mark sits at 1.0.
    fill.style.width = `${open ? ((speed - 500) / 1000) * 100 : 0}%`;
    fill.classList.toggle("is-slow", speed < 1000);
  }
  const timer = setInterval(tick, 100);

  // The next picture loads while this one's answer shows.
  function preloadNext() {
    const next = session.state.qs[session.state.results.length];
    if (next) new Image().src = imageUrl(next.image);
  }

  // Tell screen readers what an action did (the board is redrawn each time).
  function announce() {
    const s = session.state;
    const i = shownIndex(s);
    const q = s.qs[i];
    if (!s.open) {
      const r = s.results[i];
      live.textContent = r?.solved ? `Right: ${q.answer}. +${POINTS[r.guesses.length - 1]} of 1000.` : `It was ${q.answer}.`;
    } else if (s.guesses.length) {
      const k = zoomLevel(s);
      live.textContent = `${s.guesses[s.guesses.length - 1]} is wrong. Zoom ${k + 1} of ${ZOOMS.length}, worth up to ${POINTS[k]}.`;
    } else {
      live.textContent = `Picture ${i + 1} of ${s.qs.length}. Zoom 1 of ${ZOOMS.length}.`;
    }
  }

  function press() {
    if (session.over) done();
    else if (!session.state.open) session.act({ next: true });
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    // Enter on a highlighted suggestion picks it; the next Enter guesses.
    if (active >= 0 && shown[active]) pick(active);
    else submit();
  });
  form.querySelector(".cu-giveup").addEventListener("click", () => session.act({ giveUp: true }));
  go.addEventListener("click", press);

  input.addEventListener("input", () => {
    active = -1;
    msg.textContent = "";
    paintList();
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!shown.length) paintList();
      if (!shown.length) return;
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      active = active < 0 ? (step > 0 ? 0 : shown.length - 1) : (active + step + shown.length) % shown.length;
      paintList();
    } else if (e.key === "Escape" && shown.length) {
      e.preventDefault();
      e.stopPropagation();
      closeList();
    }
  });
  input.addEventListener("blur", () => {
    // A click on a suggestion lands first (mousedown below); anything else closes it.
    setTimeout(() => alive && document.activeElement !== input && closeList(), 120);
  });
  input.addEventListener("focus", () => paintList());
  // mousedown, so the input does not lose focus before the click is taken.
  list.addEventListener("mousedown", (e) => {
    const opt = e.target.closest("[data-i]");
    if (!opt) return;
    e.preventDefault();
    pick(Number(opt.dataset.i));
  });

  const onKey = (e) => {
    if (e.key !== "Enter" || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.body.classList.contains("replaying") || document.querySelector(".modal-backdrop:not(.hidden)")) return;
    const t = e.target;
    if (t instanceof HTMLElement && t.matches("input, textarea, select, button, a")) return;
    if (go.hidden) return;
    e.preventDefault();
    press();
  };
  document.addEventListener("keydown", onKey);

  const offs = [
    session.on("change", (d) => {
      const typing = document.activeElement === input;
      paint();
      if (d.kind === "act") announce();
      if (d.kind === "act" && !session.state.open) {
        preloadNext();
        stage.querySelector(".cu-reveal")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
        go.focus({ preventScroll: true });
      } else if (d.kind === "act" && session.state.open && !session.state.guesses.length) {
        // A new picture: back to the box.
        input.value = "";
        msg.textContent = "";
        input.focus({ preventScroll: true });
        el.scrollIntoView({ block: "start", behavior: "smooth" });
      } else if (typing || (d.kind === "act" && session.state.open)) {
        input.focus({ preventScroll: true });
      }
      tick();
    }),
    session.on("over", () => over()),
  ];

  paint();
  tick();
  if (session.state.open) input.focus({ preventScroll: true });

  return {
    destroy() {
      alive = false;
      nameWaiters.delete(onMoreNames);
      clearInterval(timer);
      document.removeEventListener("keydown", onKey);
      offs.forEach((off) => off());
    },
  };
}
