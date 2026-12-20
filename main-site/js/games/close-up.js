// Close Up: a weapon's Destiny 2 screenshot, zoomed far in. The player types
// the weapon's name. Every wrong guess zooms the picture out one step: there
// are six zoom levels, and the last is the whole picture. A sixth wrong guess
// ends the picture, and a Give up button ends it at any time.
//
// A right guess earns more the closer the zoom (POINTS), out of 1000 at the
// first look, before the engine's speed and progress factors. A picture that
// is not found, or given up, earns nothing. Weapons that are one model under
// a new code count as the same name ("Bad News XF4354" is right for "Bad
// News"), so a player is never marked down for a variant.
//
// There is no time limit. The engine's speed factor is the system instead:
// ×1.5 at once, ×1.0 at turnTargetMs, down to ×0.5. Each picture's clock runs
// only while it is open (isTurnOpen): reading the answer costs nothing.
//
// The rules (setup to turnOutcome) are pure, as every game's must be. The
// pictures come in the context, built by buildContext from the weapons table:
// on the server by serverContext, in the browser by localContext from the
// info base's saved copy. boardHtml draws a picture as HTML text for the play
// page (js/play/close-up.js) and for replays. The name suggestions are the
// play page's business, never the context's, which would give the answer away.

import { hashString, randInt, randomSource, shuffle } from "../engine/seed.js";
import { TIERS, weaponFromRow } from "./flavour-text.js";
import { IMAGE_PATH, family, norm, savedWeapons, weaponRows } from "./weapons.js";

export const QUESTIONS = 10;
// How far the picture is scaled at each zoom level (the level is how many
// wrong guesses it has had), and what a right guess is worth there.
export const ZOOMS = [16, 10, 6, 3.5, 2, 1];
export const POINTS = [1000, 800, 600, 450, 300, 150];

const CONTEXT_VERSION = 1;
const MAX_GUESS = 80;

// ---------------------------------------------------------------------------
// Building the pictures (the context)
// ---------------------------------------------------------------------------

// The pictures for one game, from every weapon there is. Deterministic for a
// seed and a set of rows, so a pasted seed replays the same game for as long
// as the weapons table stays the same.
export function buildContext(rows, seed) {
  const weapons = rows
    .map(weaponFromRow)
    .filter((w) => w && w.look)
    .sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : a.name < b.name ? -1 : 1));
  const rng = randomSource(hashString(`${seed.text}|close-up|${CONTEXT_VERSION}`));

  const chosen = [];
  const families = new Set();
  const images = new Set();
  for (const w of shuffle(weapons, rng)) {
    if (chosen.length >= QUESTIONS) break;
    if (families.has(family(w.name)) || images.has(w.look)) continue;
    families.add(family(w.name));
    images.add(w.look);
    chosen.push(w);
  }
  if (chosen.length < QUESTIONS) return null;

  // Bungie's screenshots put the weapon right of centre and a little above the
  // middle, about 65% 44%. The first look is ×16, so the aim stays close to
  // there: any further out and it can land on the empty backdrop.
  const q = chosen.map((w) => {
    const x = 60 + randInt(rng, 11);
    const y = 39 + randInt(rng, 10);
    return { i: w.look, a: w.name, s: w.slug, t: w.tier, w: w.type, e: w.element, g: w.games, x, y };
  });
  return { v: CONTEXT_VERSION, q };
}

const NOT_ENOUGH = "There are not enough weapons with pictures to make a game yet.";

// ---------------------------------------------------------------------------
// The rules
// ---------------------------------------------------------------------------

// A guess is right by name, or by family (see the top of this file).
// Accents do not count: "Jotunn" is right for "Jötunn".
const plain = (text) => String(text ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function isRight(q, guess) {
  if (norm(plain(guess)) === norm(plain(q.answer))) return true;
  // A name with no plain letters or digits has no family to match by.
  const fam = family(plain(q.answer));
  return fam !== "" && family(plain(guess)) === fam;
}

function readQuestion(raw) {
  const whole = (n) => Number.isInteger(n) && n >= 0 && n <= 100;
  if (!raw || typeof raw.i !== "string" || !IMAGE_PATH.test(raw.i)) return null;
  if (typeof raw.a !== "string" || !raw.a.trim() || raw.a.length >= 200) return null;
  if (!TIERS.includes(raw.t) || !whole(raw.x) || !whole(raw.y)) return null;
  return raw;
}

// The zoom level of the picture on show: how many wrong guesses it has had
// while open, the whole picture once it is closed.
export function zoomLevel(s) {
  return s.open ? Math.min(s.guesses.length, ZOOMS.length - 1) : ZOOMS.length - 1;
}

const game = {
  id: "close-up",
  code: "CU",
  title: "Close Up",
  blurb: "A weapon, zoomed right in. Every wrong guess zooms out a little more.",
  art: "/images/games/close-up.webp",
  rulesVersion: 1,
  turnName: "picture",
  turnTargetMs: 30000,
  minTurnMs: 1000,

  setup(seed, context) {
    if (context?.v !== CONTEXT_VERSION || !Array.isArray(context.q) || !context.q.length || context.q.length > 30) {
      throw new Error("This game's pictures are missing. Reload the page to update the site.");
    }
    const qs = context.q.map((raw) => {
      const q = readQuestion(raw);
      if (!q) throw new Error("This game's pictures are damaged.");
      return {
        image: q.i,
        answer: q.a.trim(),
        slug: typeof q.s === "string" ? q.s : null,
        tier: q.t,
        type: typeof q.w === "string" ? q.w : null,
        element: typeof q.e === "string" ? q.e : null,
        games: Array.isArray(q.g) ? q.g.filter((g) => g === "d1" || g === "d2") : [],
        x: q.x,
        y: q.y,
      };
    });
    return { qs, results: [], guesses: [], open: true };
  },

  turnCount: (s) => s.qs.length,
  currentTurn: (s) => s.results.length,
  isOver: (s) => s.results.length >= s.qs.length,
  isTurnOpen: (s) => s.open,
  // The answer is shown once a picture closes, so taking a guess back would be a cheat.
  canUndo: () => false,

  validAction(s, a) {
    if (!a || typeof a !== "object" || Array.isArray(a) || s.results.length >= s.qs.length) return false;
    const keys = Object.keys(a);
    if (a.next === true) return keys.length === 1 && !s.open;
    if (!s.open) return false;
    if (a.giveUp === true) return keys.length === 1;
    if (typeof a.guess === "string" && keys.length === 1) {
      const g = a.guess.trim();
      if (g.length < 1 || g.length > MAX_GUESS) return false;
      return !s.guesses.some((x) => norm(x) === norm(g));
    }
    return false;
  },

  apply(s, a) {
    if (a.next) return { ...s, guesses: [], open: true };
    if (a.giveUp) return { ...s, results: [...s.results, { guesses: s.guesses, solved: false, gaveUp: true }], open: false };
    const g = a.guess.trim();
    if (isRight(s.qs[s.results.length], g)) {
      return { ...s, results: [...s.results, { guesses: [...s.guesses, g], solved: true, gaveUp: false }], open: false };
    }
    const guesses = [...s.guesses, g];
    if (guesses.length >= ZOOMS.length) {
      return { ...s, guesses, results: [...s.results, { guesses, solved: false, gaveUp: false }], open: false };
    }
    return { ...s, guesses };
  },

  turnOutcome(s, i) {
    const r = s.results[i];
    return { base: r?.solved ? POINTS[r.guesses.length - 1] : 0 };
  },

  describeAction(a) {
    if (a.next) return "next picture";
    if (a.giveUp) return "gave up";
    return `guessed "${a.guess}"`;
  },

  render(el, state, info) {
    el.innerHTML = boardHtml(state, { replay: Boolean(info?.replay) });
  },

  async serverContext(seed) {
    const context = buildContext(await weaponRows("bungie->d2->>image=not.is.null"), seed);
    if (!context) {
      const { HttpError } = await import("../../api/_lib/http.js");
      throw new HttpError(503, "no_weapons", NOT_ENOUGH);
    }
    return context;
  },

  async localContext(seed) {
    const rows = await savedWeapons();
    if (!rows?.length) {
      throw new Error("This game needs the weapons list. Open the info base's Weapons tab once while online, then it works offline too.");
    }
    const context = buildContext(rows, seed);
    if (!context) throw new Error(NOT_ENOUGH);
    return context;
  },
};

export default game;

// ---------------------------------------------------------------------------
// Drawing (HTML text only: the play page wires it up, replays show it)
// ---------------------------------------------------------------------------

const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export const imageUrl = (path) => `https://www.bungie.net${path}`;

// The picture on show: the current one, or the last one once it is over.
export function shownIndex(s) {
  return s.open ? s.results.length : Math.max(0, s.results.length - 1);
}

// The whole board for a state. In a replay nothing can be pressed (the play
// page adds the input and buttons, so there is nothing to disable here).
export function boardHtml(s, { replay = false } = {}) {
  const i = shownIndex(s);
  const q = s.qs[i];
  const locked = !s.open;
  const result = locked ? s.results[i] : null;
  const level = zoomLevel(s);
  const scale = ZOOMS[level];

  const wrong = locked ? (result.solved ? result.guesses.slice(0, -1) : result.guesses) : s.guesses;
  const right = locked && result.solved ? result.guesses[result.guesses.length - 1] : null;
  const guessItems = [
    ...wrong.map((g) => `<li class="cu-guess is-wrong"><span data-icon="x"></span><span class="cu-guess-text">${esc(g)}</span><span class="visually-hidden"> (wrong)</span></li>`),
    ...(right !== null ? [`<li class="cu-guess is-right"><span data-icon="check"></span><span class="cu-guess-text">${esc(right)}</span><span class="visually-hidden"> (right)</span></li>`] : []),
  ].join("");
  const guesses = guessItems ? `<ul class="cu-guesses" aria-label="Guesses on this picture">${guessItems}</ul>` : "";

  const pips = ZOOMS.map((_, k) => `<span class="cu-pip${k <= level ? " is-on" : ""}"></span>`).join("");

  let reveal = "";
  if (locked) {
    const note = result.solved
      ? `Right at zoom ${result.guesses.length}: +${POINTS[result.guesses.length - 1]} of 1000, before speed.`
      : result.gaveUp
        ? "Given up: 0 of 1000."
        : "Not found: 0 of 1000.";
    const meta = [q.element, q.type, q.tier, q.games.map((g) => g.toUpperCase()).join(" and ")].filter(Boolean).map(esc).join(" · ");
    reveal = `
      <section class="cu-reveal panel" data-tier="${esc(q.tier)}" aria-live="polite">
        <p class="section-label">It was</p>
        <h3 class="cu-reveal-name">${esc(q.answer)}</h3>
        <p class="cu-reveal-meta">${meta}</p>
        <p class="cu-reveal-score">${esc(note)}</p>
      </section>`;
  }

  return `
    <div class="cu-board${locked ? " is-locked" : ""}">
      <p class="cu-count"><span>Picture ${i + 1} of ${s.qs.length}</span><span>Zoom ${level + 1} of ${ZOOMS.length}</span>${locked ? "" : `<span class="cu-worth">worth up to +${POINTS[level]}</span>`}</p>
      <div class="cu-frame" role="img" aria-label="${locked ? esc(q.answer) : "Zoomed-in weapon"}, zoom ${level + 1} of ${ZOOMS.length}">
        <img class="cu-img" src="${esc(imageUrl(q.image))}" alt="${locked ? esc(q.answer) : "Zoomed-in weapon"}" style="transform-origin: ${q.x}% ${q.y}%; transform: scale(${scale})" decoding="async" referrerpolicy="no-referrer" onerror="this.parentNode?.classList.add('is-broken')">
        <span class="cu-pips" aria-hidden="true">${pips}</span>
      </div>
      ${guesses}
      ${reveal}
    </div>`;
}
