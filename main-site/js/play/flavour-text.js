// Flavour Text's play screen. The board itself is drawn by boardHtml in
// js/games/flavour-text.js (replays draw the same); this adds the speed
// meter, the Lock in and Next buttons and the clicks. See js/play/host.js.

import { escapeHtml, hydrateIcons } from "../ui.js";
import { getSettings } from "../settings.js";
import { turnSpeed } from "../engine/rules.js";
import { PART_LABELS, PARTS, WEIGHTS, boardHtml, imageUrl, marking, partsOf } from "../games/flavour-text.js";

export function rulesHtml(def) {
  const target = Math.round(def.turnTargetMs / 1000);
  return `
    <p>You get one line of flavour text, the lore printed under a weapon's name. Work out which weapon it belongs to.</p>
    <ul class="play-list">
      <li><strong>${PART_LABELS.name}</strong>: pick it from four names (${WEIGHTS.name} points).</li>
      <li><strong>${PART_LABELS.look}</strong>: pick it from four pictures (${WEIGHTS.look}).</li>
      <li><strong>${PART_LABELS.element}</strong>: its damage type, Kinetic, Arc, Solar, Void, Stasis or Strand (${WEIGHTS.element}).</li>
      <li><strong>${PART_LABELS.foundry}</strong>: the armoury that made it (${WEIGHTS.foundry}), when Bungie marks one.</li>
      <li><strong>${PART_LABELS.rarity}</strong>: Legendary or Exotic (${WEIGHTS.rarity}).</li>
    </ul>
    <p>Answer at least one part to lock in a line. <strong>Fill in as many as you like: a wrong pick never costs you points.</strong> You only gain points for the parts you get right. When a part isn't asked, its points go to the others, so a perfect line is always worth 1000.</p>
    <p>Watch out: the wrong names are sound-alikes, weapons whose names or lore echo the line.</p>
    <p>There is no time limit. Your speed bonus starts at ×1.5 and drains to ×1.0 by ${target} seconds, then slowly down to ×0.5. The clock stops while you read each answer. Later lines are worth more. Ten lines a game.</p>`;
}

export function summaryHtml(run) {
  const s = run.session.state;
  const rows = s.qs
    .map((q, i) => {
      const m = marking(q, s.answers[i]);
      const cells = PARTS.map((p) => {
        const r = m.parts.find((x) => x.part === p);
        if (!r) return `<td class="ft-cell is-none" title="Not asked">·</td>`;
        if (r.right === null) return `<td class="ft-cell is-skip" title="Skipped">–</td>`;
        return r.right ? `<td class="ft-cell is-right" title="Right"><span data-icon="check"></span></td>` : `<td class="ft-cell is-wrong" title="Wrong"><span data-icon="x"></span></td>`;
      }).join("");
      return `<tr><td>${i + 1}</td><td><span class="ft-sum-name" data-tier="${escapeHtml(q.answer.rarity)}">${escapeHtml(q.answer.name)}</span><span class="ft-sum-line">${escapeHtml(q.line)}</span></td>${cells}<td class="num">${m.base}</td></tr>`;
    })
    .join("");
  return `
    <section class="panel">
      <h2 class="panel-head">The lines</h2>
      <div class="panel-body">
        <div class="table-wrap"><table class="data-table ft-summary">
          <thead><tr><th>#</th><th>Weapon</th>${PARTS.map((p) => `<th class="ft-cell">${PART_LABELS[p]}</th>`).join("")}<th class="num">Base</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
      </div>
    </section>`;
}

export function play(el, run, { over, done }) {
  const { session, def } = run;
  const showMeter = getSettings().show_timer !== false;
  el.innerHTML = `
    <div class="ft">
      <div class="ft-bar panel">
        <div class="ft-meter"${showMeter ? "" : " hidden"}>
          <span class="ft-meter-label"><span data-icon="timer"></span><span class="ft-meter-text">Speed ×1.50</span></span>
          <span class="ft-meter-track" aria-hidden="true"><span class="ft-meter-fill"></span><span class="ft-meter-mark"></span></span>
        </div>
        <button class="btn btn-primary ft-go" type="button"></button>
      </div>
      <div class="ft-stage"></div>
    </div>`;
  hydrateIcons(el);
  const stage = el.querySelector(".ft-stage");
  const go = el.querySelector(".ft-go");
  const meterText = el.querySelector(".ft-meter-text");
  const fill = el.querySelector(".ft-meter-fill");
  const meter = el.querySelector(".ft-meter");

  function paintGo() {
    const s = session.state;
    if (session.over) {
      go.innerHTML = `<span data-icon="trophy"></span>See your score`;
      go.disabled = false;
    } else if (!s.open) {
      go.innerHTML = `Next line<span data-icon="chevronRight"></span>`;
      go.disabled = false;
    } else {
      const n = PARTS.filter((p) => s.picks[p] != null).length;
      const of = partsOf(s.qs[s.answers.length]).length;
      go.innerHTML = `<span data-icon="check"></span>${n ? `Lock in ${n} of ${of}` : "Pick at least one"}`;
      go.disabled = n === 0;
    }
    hydrateIcons(go);
  }

  function paint() {
    stage.innerHTML = boardHtml(session.state);
    hydrateIcons(stage);
    paintGo();
  }

  // The speed factor this line would get if locked in now.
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

  // Pictures for the next line load while this one's answer shows.
  function preloadNext() {
    const s = session.state;
    const next = s.qs[s.answers.length];
    for (const path of next?.look?.o ?? []) new Image().src = imageUrl(path);
  }

  function press() {
    const s = session.state;
    if (session.over) done();
    else if (!s.open) session.act({ next: true });
    else session.act({ lock: true });
  }

  stage.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-part][data-i]");
    if (!btn || btn.disabled) return;
    const part = btn.dataset.part;
    const i = Number(btn.dataset.i);
    session.act({ pick: part, i: session.state.picks[part] === i ? null : i });
  });
  go.addEventListener("click", press);

  const onKey = (e) => {
    if (e.key !== "Enter" || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.body.classList.contains("replaying") || document.querySelector(".modal-backdrop:not(.hidden)")) return;
    const t = e.target;
    if (t instanceof HTMLElement && t.matches("input, textarea, select, button, a")) return;
    e.preventDefault();
    if (!go.disabled) press();
  };
  document.addEventListener("keydown", onKey);

  const offs = [
    session.on("change", (d) => {
      const focus = document.activeElement?.closest?.("[data-part]");
      const key = focus ? `[data-part="${focus.dataset.part}"][data-i="${focus.dataset.i}"]` : null;
      paint();
      if (key) stage.querySelector(key)?.focus({ preventScroll: true });
      if (d.kind === "act" && !session.state.open) {
        preloadNext();
        stage.querySelector(".ft-reveal")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
        go.focus({ preventScroll: true });
      }
      if (d.kind === "act" && session.state.open) el.scrollIntoView({ block: "start", behavior: "smooth" });
      tick();
    }),
    session.on("over", () => over()),
  ];

  paint();
  tick();

  return {
    destroy() {
      clearInterval(timer);
      document.removeEventListener("keydown", onKey);
      offs.forEach((off) => off());
    },
  };
}
