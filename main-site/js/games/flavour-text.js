// Flavour Text: the one line of lore under a weapon's name, and nothing else.
// The player says which weapon it belongs to, by up to five of its
// characteristics:
//
//   name     which of four names               350 points
//   look     which of four pictures            250 points
//   element  which of four damage types        150 points  (Kinetic, Arc, Solar ...)
//   foundry  which of four armouries made it   150 points  (when Bungie marks one)
//   rarity   Legendary or Exotic               100 points
//
// One pick is enough to lock in a question; every extra pick that is right
// earns more. A wrong pick costs nothing: it only earns nothing. A part that
// is not asked (no foundry mark, no Destiny 2 screenshot for a Destiny 1
// weapon, or no single element) hands its share to the others, so a perfect
// answer is always 1000 before the engine's speed and progress factors.
//
// Games from before the element part have no element in their questions
// and no `p` mark in their context: they keep the points they were played
// for (LEGACY_WEIGHTS), so their replays still add up to the same score.
// The context stays version 1, with the element an extra field, so a
// browser still on the build before it can play the new questions too
// (without the element part) until it reloads.
//
// The wrong names are sound-alikes: weapons whose names share a word with
// the line, or whose own flavour text speaks of the same things, so a line
// about red can make a player reach for a weapon with Red in its name.
//
// There is no time limit. The engine's speed factor is the system instead:
// ×1.5 at once, ×1.0 at turnTargetMs, down to ×0.5. Each question's clock
// runs only while it is open (isTurnOpen): reading the answer costs nothing.
//
// The rules (setup to turnOutcome) are pure, as every game's must be. The
// questions come in the context, built by buildContext from the weapons
// table: on the server by serverContext, in the browser by localContext
// from the info base's saved copy. boardHtml draws a question as HTML text
// for the play page (js/play/flavour-text.js) and for replays.

import { hashString, randInt, randomSource, shuffle } from "../engine/seed.js";

export const QUESTIONS = 10;
export const PARTS = ["name", "look", "element", "foundry", "rarity"];
export const WEIGHTS = { name: 350, look: 250, element: 150, foundry: 150, rarity: 100 };
const LEGACY_WEIGHTS = { name: 400, look: 300, element: 0, foundry: 200, rarity: 100 };
export const PART_LABELS = { name: "Name", look: "Look", element: "Element", foundry: "Foundry", rarity: "Rarity" };
export const TIERS = ["Legendary", "Exotic"];
// A weapon's damage type, from weapons.element_slug (the slugs
// scripts/sync-bungie.mjs writes, ELEMENT_SLUGS there). Destiny 1 had only
// the first four, so a Destiny 1 weapon is offered those.
export const ELEMENTS = { kinetic: "Kinetic", arc: "Arc", solar: "Solar", void: "Void", stasis: "Stasis", strand: "Strand" };
const D1_ELEMENTS = ["Kinetic", "Arc", "Solar", "Void"];
// Every foundry Bungie marks, for the wrong answers. Kept in step with
// FOUNDRY_NAMES in scripts/sync-bungie.mjs.
export const FOUNDRIES = ["Häkke", "Omolon", "SUROS", "Veist", "Tex Mechanica", "Daito", "Field-Forged", "FOTC"];

const OPTIONS = 4;
const CONTEXT_VERSION = 1;
// The points table a context is scored by: 2 has the element part.
const POINTS_VERSION = 2;
const IMAGE_PATH = /^\/[A-Za-z0-9_./-]{1,200}$/;

// ---------------------------------------------------------------------------
// Building the questions (the context)
// ---------------------------------------------------------------------------

const STOP = new Set(
  ("the a an and or but of to in on at by for with from into onto as is are was were be been being it its it's this that " +
    "these those there their they them his her him she he we our you your yours i me my mine not no nor so if then than too " +
    "very can will just all any each every one ones only own same such what which who whom whose why how when where while " +
    "do does did done have has had having would should could may might must shall upon over under again out up down off " +
    "more most other some about after before because through until against between during without within also yet ever never " +
    "us let get got make made like").split(" "),
);

function words(text) {
  return String(text ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]+/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w));
}

// A rough stem, so "burning" meets "burn" and "kings" meets "king".
const stem = (w) => w.replace(/(ing|ers|er|ed|es|s)$/, "").slice(0, 6) || w;
const stems = (text) => [...new Set(words(text).map(stem))];

// Weapons that are one model under a new code share a family: "Bad News"
// and "Bad News XF4354", "IKELOS_SG_v1.0.1" and "IKELOS_SG_v1.0.2".
function family(name) {
  return String(name)
    .toLowerCase()
    .replace(/\s+x[a-z]{1,2}\d{3,5}$/, "")
    .replace(/_v\d+(\.\d+)*$/, "")
    .replace(/[^a-z0-9]+/g, "");
}

const norm = (text) => String(text ?? "").toLowerCase().replace(/\s+/g, " ").trim();

// A weapons table row (from the server, or the info base's saved copy) as
// the little this game needs. Null for rows it cannot use at all.
export function weaponFromRow(row) {
  if (!row || typeof row.name !== "string" || !row.name.trim()) return null;
  if (!TIERS.includes(row.tier)) return null;
  const look = row.look ?? row.bungie?.d2?.image ?? null;
  return {
    slug: String(row.slug ?? ""),
    name: row.name.trim(),
    tier: row.tier,
    type: row.weapon_type ? String(row.weapon_type) : null,
    flavour: typeof row.summary === "string" ? row.summary.replace(/\s+/g, " ").trim() : "",
    foundry: typeof row.foundry === "string" && row.foundry ? row.foundry : null,
    element: Object.hasOwn(ELEMENTS, row.element_slug ?? "") ? ELEMENTS[row.element_slug] : null,
    look: typeof look === "string" && IMAGE_PATH.test(look) ? look : null,
    games: Array.isArray(row.games) ? row.games.filter((g) => g === "d1" || g === "d2") : [],
  };
}

// Picks `count` items from a list ordered best first, at random among the
// best few, so the same line does not always get the same decoys.
function pickFrom(list, count, rng, take, keep = () => true) {
  const out = [];
  const pool = list.slice();
  while (out.length < count && pool.length) {
    const window = Math.min(pool.length, Math.max(count * 2, 4));
    const [item] = pool.splice(randInt(rng, window), 1);
    if (keep(item, out)) out.push(take(item));
  }
  return out;
}

// The questions for one game, from every weapon there is. Deterministic for
// a seed and a set of rows, so a pasted seed replays the same game for as
// long as the weapons table stays the same.
export function buildContext(rows, seed) {
  const weapons = rows
    .map(weaponFromRow)
    .filter(Boolean)
    .sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : a.name < b.name ? -1 : 1));
  const rng = randomSource(hashString(`${seed.text}|flavour-text|${CONTEXT_VERSION}.${POINTS_VERSION}`));

  // How common each word is across every line, so shared rare words count
  // for more than shared common ones. Whole numbers only.
  const flavourStems = new Map(weapons.map((w) => [w, stems(w.flavour)]));
  const nameStems = new Map(weapons.map((w) => [w, stems(w.name)]));
  const df = new Map();
  for (const list of flavourStems.values()) for (const s of list) df.set(s, (df.get(s) ?? 0) + 1);
  const weight = (s) => Math.floor(1000 / (df.get(s) ?? 1));

  // A line seen on more than one weapon cannot be answered, and a line that
  // names its own weapon is no question.
  const lineCount = new Map();
  for (const w of weapons) if (w.flavour) lineCount.set(norm(w.flavour), (lineCount.get(norm(w.flavour)) ?? 0) + 1);
  const answerable = weapons.filter((w) => {
    if (w.flavour.length < 12 || w.flavour.length > 300) return false;
    if (lineCount.get(norm(w.flavour)) !== 1) return false;
    const base = norm(w.name.replace(/\s+x[a-z]{1,2}\d{3,5}$/i, ""));
    return !(base.length >= 4 && norm(w.flavour).includes(base));
  });

  // How strongly another weapon "sounds like" this line: a word of its name
  // in the line counts most, then words its own line shares with this one.
  function lure(answer, other) {
    const line = new Set(flavourStems.get(answer));
    let fromName = 0;
    for (const s of nameStems.get(other)) if (line.has(s)) fromName += 3000 + weight(s);
    let fromLine = 0;
    for (const s of flavourStems.get(other)) if (line.has(s)) fromLine += weight(s);
    return { fromName, total: fromName + Math.min(fromLine, 2000) + (other.type && other.type === answer.type ? 150 : 0) };
  }

  // Lines with a name trap first, then the rest, each lot in a random order.
  const order = shuffle(answerable, rng);
  const trapped = [];
  const plain = [];
  for (const w of order) {
    const fam = family(w.name);
    const trap = weapons.some((o) => o !== w && family(o.name) !== fam && lure(w, o).fromName > 0);
    (trap ? trapped : plain).push(w);
  }
  const chosen = [];
  const families = new Set();
  for (const w of [...trapped.slice(0, Math.ceil(QUESTIONS * 0.7)), ...plain, ...trapped.slice(Math.ceil(QUESTIONS * 0.7))]) {
    if (chosen.length >= QUESTIONS) break;
    if (families.has(family(w.name))) continue;
    families.add(family(w.name));
    chosen.push(w);
  }
  if (chosen.length < QUESTIONS) return null;

  const q = shuffle(chosen, rng).map((answer) => {
    const fam = family(answer.name);
    const others = weapons
      .filter((o) => o !== answer && family(o.name) !== fam)
      .map((o) => ({ o, ...lure(answer, o) }))
      .sort((a, b) => b.total - a.total);

    // Names: the strongest lures, one per family.
    const nameKeep = (item, out) => !out.some((n) => family(n) === family(item.o.name));
    const names = pickFrom(others, OPTIONS - 1, rng, (x) => x.o.name, nameKeep);

    // Pictures: the decoy names' own where they have one, then the closest
    // other lures, so the pictures tempt like the names do.
    let looks = null;
    if (answer.look) {
      const lookable = others.filter((x) => x.o.look && x.o.look !== answer.look);
      const fromNames = lookable.filter((x) => names.includes(x.o.name));
      const rest = lookable.filter((x) => !names.includes(x.o.name));
      const extra = pickFrom(rest, OPTIONS - 1 - Math.min(fromNames.length, OPTIONS - 1), rng, (x) => x.o.look, (item, out) => !out.includes(item.o.look));
      looks = [answer.look, ...fromNames.slice(0, OPTIONS - 1).map((x) => x.o.look), ...extra];
    }

    // Elements: three others, from those of the game the weapon is in.
    let elements = null;
    if (answer.element) {
      const pool = answer.games.includes("d2") ? Object.values(ELEMENTS) : D1_ELEMENTS;
      const wrong = shuffle(pool.filter((e) => e !== answer.element), rng).slice(0, OPTIONS - 1);
      elements = [answer.element, ...wrong];
    }

    let foundries = null;
    if (answer.foundry) {
      const wrong = shuffle(FOUNDRIES.filter((f) => f !== answer.foundry), rng).slice(0, OPTIONS - 1);
      foundries = [answer.foundry, ...wrong];
    }

    return {
      f: answer.flavour,
      n: [answer.name, ...names],
      l: looks && looks.length === OPTIONS ? looks : null,
      e: elements && elements.length === OPTIONS ? elements : null,
      m: foundries,
      t: answer.tier,
      w: answer.type,
      s: answer.slug,
      g: answer.games,
    };
  });
  if (q.some((x) => x.n.length !== OPTIONS)) return null;
  return { v: CONTEXT_VERSION, p: POINTS_VERSION, q };
}

const NOT_ENOUGH = "There are not enough weapons with flavour text to make a game yet.";

// Server only: every weapon from the database, kept warm for ten minutes.
let serverRows = null;
async function weaponRows() {
  if (serverRows && Date.now() - serverRows.at < 10 * 60 * 1000) return serverRows.rows;
  const { restAll } = await import("../../api/_lib/supabase.js");
  const base = "slug,name,tier,weapon_type,element_slug,summary,games,look:bungie->d2->>image";
  const path = (columns) => `destinycorridors_weapons?select=${columns}&summary=not.is.null&order=id.asc`;
  let rows;
  try {
    rows = await restAll(path(`${base},foundry`));
  } catch (err) {
    // Before migration 006 there is no foundry column; play without it.
    if (!String(err?.message).includes("foundry")) throw err;
    rows = await restAll(path(base));
  }
  serverRows = { at: Date.now(), rows };
  return rows;
}

// Browser only: the info base's saved copy of the weapons table (IndexedDB,
// written by js/infobase.js when its Weapons tab loads).
function savedWeapons() {
  return new Promise((resolve) => {
    try {
      const req = globalThis.indexedDB.open("destinycorridors", 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains("infobase")) req.result.createObjectStore("infobase");
      };
      req.onerror = () => resolve(null);
      req.onsuccess = () => {
        try {
          const get = req.result.transaction("infobase").objectStore("infobase").get("gear:weapons");
          get.onsuccess = () => resolve(get.result?.rows ?? null);
          get.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      };
    } catch {
      resolve(null);
    }
  });
}

// ---------------------------------------------------------------------------
// The rules
// ---------------------------------------------------------------------------

const EMPTY_PICKS = { name: null, look: null, element: null, foundry: null, rarity: null };
const ELEMENT_NAMES = Object.values(ELEMENTS);

function options(list, rng) {
  const order = shuffle(list.map((_, i) => i), rng);
  return { o: order.map((i) => list[i]), k: order.indexOf(0) };
}

function readQuestion(raw, points) {
  const strings = (list) => Array.isArray(list) && list.length === OPTIONS && list.every((x) => typeof x === "string" && x.length > 0 && x.length < 400);
  if (!raw || typeof raw.f !== "string" || !raw.f || !strings(raw.n) || !TIERS.includes(raw.t)) return null;
  if (raw.l != null && !(strings(raw.l) && raw.l.every((p) => IMAGE_PATH.test(p)))) return null;
  if (raw.m != null && !strings(raw.m)) return null;
  if (raw.e != null && !(points >= 2 && strings(raw.e) && raw.e.every((e) => ELEMENT_NAMES.includes(e)))) return null;
  return raw;
}

// The parts a question asks, in the order the page shows them.
export function partsOf(q) {
  return PARTS.filter((p) => q[p] != null);
}

// What each part a question asks is worth out of 1000: { name: 350, ... }.
// A part that is not asked hands its share to the others.
export function worthOf(q) {
  const weights = q.weights ?? WEIGHTS;
  const asked = partsOf(q);
  const available = asked.reduce((sum, p) => sum + weights[p], 0);
  return Object.fromEntries(asked.map((p) => [p, available ? Math.floor((weights[p] * 1000) / available) : 0]));
}

// What a locked answer earned, part by part: { parts: [{ part, pick, key,
// right }], base }. right is null for a part left blank.
export function marking(q, picks) {
  const weights = q.weights ?? WEIGHTS;
  const asked = partsOf(q);
  const available = asked.reduce((sum, p) => sum + weights[p], 0);
  const worth = worthOf(q);
  let earned = 0;
  const parts = asked.map((part) => {
    const pick = picks?.[part] ?? null;
    const right = pick == null ? null : pick === q[part].k;
    if (right) earned += weights[part];
    return { part, pick, key: q[part].k, right, worth: worth[part] };
  });
  return { parts, base: available ? Math.floor((earned * 1000) / available) : 0 };
}

const pickCount = (picks) => PARTS.filter((p) => picks[p] != null).length;

const game = {
  id: "flavour-text",
  code: "FT",
  title: "Flavour Text",
  blurb: "One line of weapon lore. Name the weapon, its look, its element, its foundry and its rarity.",
  art: "/images/games/flavour-text.webp",
  rulesVersion: 2,
  turnTargetMs: 20000,
  minTurnMs: 1000,

  setup(seed, context, rng) {
    if (context?.v !== CONTEXT_VERSION || !Array.isArray(context.q) || !context.q.length || context.q.length > 30) {
      throw new Error("This game's questions are missing. Reload the page to update the site.");
    }
    // Contexts from before the element part (no p) still set up, for their
    // replays, with the points they were played for.
    const points = context.p ?? 1;
    if (points !== 1 && points !== POINTS_VERSION) throw new Error("This game's questions are newer than this page. Reload the page to update the site.");
    const weights = points === 1 ? LEGACY_WEIGHTS : WEIGHTS;
    const qs = context.q.map((raw) => {
      const q = readQuestion(raw, points);
      if (!q) throw new Error("This game's questions are damaged.");
      return {
        line: q.f,
        type: typeof q.w === "string" ? q.w : null,
        slug: typeof q.s === "string" ? q.s : null,
        games: Array.isArray(q.g) ? q.g.filter((g) => g === "d1" || g === "d2") : [],
        weights,
        answer: { name: q.n[0], look: q.l?.[0] ?? null, element: q.e?.[0] ?? null, foundry: q.m?.[0] ?? null, rarity: q.t },
        name: options(q.n, rng),
        look: q.l ? options(q.l, rng) : null,
        element: q.e ? options(q.e, rng) : null,
        foundry: q.m ? options(q.m, rng) : null,
        rarity: { o: TIERS.slice(), k: TIERS.indexOf(q.t) },
      };
    });
    return { qs, answers: [], picks: { ...EMPTY_PICKS }, open: true };
  },

  turnCount: (s) => s.qs.length,
  currentTurn: (s) => s.answers.length,
  isOver: (s) => s.answers.length >= s.qs.length,
  isTurnOpen: (s) => s.open,
  // Answers are shown once locked in, so taking one back would be a cheat.
  canUndo: () => false,

  validAction(s, a) {
    if (!a || typeof a !== "object" || Array.isArray(a) || s.answers.length >= s.qs.length) return false;
    const q = s.qs[s.answers.length];
    if (a.next === true) return !s.open && Object.keys(a).length === 1;
    if (!s.open) return false;
    if (a.lock === true) return Object.keys(a).length === 1 && pickCount(s.picks) > 0;
    if (typeof a.pick === "string" && Object.keys(a).length === 2 && Object.hasOwn(a, "i")) {
      if (!PARTS.includes(a.pick) || !q[a.pick]) return false;
      return a.i === null || (Number.isInteger(a.i) && a.i >= 0 && a.i < q[a.pick].o.length);
    }
    return false;
  },

  apply(s, a) {
    if (a.next) return { ...s, open: true, picks: { ...EMPTY_PICKS } };
    if (a.lock) return { ...s, open: false, answers: [...s.answers, { ...s.picks }] };
    return { ...s, picks: { ...s.picks, [a.pick]: a.i } };
  },

  turnOutcome: (s, i) => ({ base: s.answers[i] ? marking(s.qs[i], s.answers[i]).base : 0 }),

  describeAction(a, s) {
    if (a.next) return "next question";
    if (a.lock) return `locked in ${pickCount(s.picks)} of ${partsOf(s.qs[s.answers.length]).length}`;
    const q = s.qs[s.answers.length];
    if (a.i === null) return `cleared the ${PART_LABELS[a.pick].toLowerCase()}`;
    if (a.pick === "look") return `picked picture ${a.i + 1}`;
    return `${PART_LABELS[a.pick].toLowerCase()}: ${q[a.pick].o[a.i]}`;
  },

  render(el, state, info) {
    el.innerHTML = boardHtml(state, { replay: Boolean(info?.replay) });
  },

  async serverContext(seed) {
    const context = buildContext(await weaponRows(), seed);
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

// The question on show: the current one, or the last one once it is over.
export function shownIndex(s) {
  return s.open ? s.answers.length : Math.max(0, s.answers.length - 1);
}

function partHtml(q, part, i, picks, mark, live, worth) {
  const opt = q[part];
  const result = mark?.parts.find((p) => p.part === part);
  const name = `ft-${part}-${i}`;
  const items = opt.o
    .map((value, k) => {
      const chosen = picks[part] === k;
      const state = mark ? (k === opt.k ? (chosen ? "right" : "answer") : chosen ? "wrong" : "") : chosen ? "chosen" : "";
      const label = part === "look" ? `Picture ${k + 1}` : value;
      const inner =
        part === "look"
          ? `<img src="${esc(imageUrl(value))}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add('is-broken')"><span class="ft-pic-no">${k + 1}</span>`
          : `<span>${esc(value)}</span>`;
      const tick = state === "right" || state === "answer" ? `<span class="ft-tick" data-icon="check"></span>` : state === "wrong" ? `<span class="ft-tick" data-icon="x"></span>` : "";
      const colour = part === "rarity" ? ` data-tier="${esc(value)}"` : part === "element" ? ` data-element="${esc(value.toLowerCase())}"` : "";
      return `<button type="button" class="ft-opt ft-opt-${part}${state ? ` is-${state}` : ""}" role="radio" aria-checked="${chosen}" aria-label="${esc(label)}${state === "answer" ? ", the answer" : state === "right" ? ", right" : state === "wrong" ? ", wrong" : ""}" data-part="${part}" data-i="${k}"${colour}${live && !mark ? "" : " disabled"}>${inner}${tick}</button>`;
    })
    .join("");
  const status = !mark
    ? `<span class="ft-worth">up to +${worth}</span>`
    : result.right === true
      ? `<span class="badge ok">+${result.worth}</span>`
      : result.right === false
        ? `<span class="badge error">Wrong, +0</span>`
        : `<span class="badge">Skipped</span>`;
  return `
    <fieldset class="ft-part ft-part-${part}" role="radiogroup" aria-labelledby="${name}">
      <legend class="ft-part-head"><span class="field-label" id="${name}">${PART_LABELS[part]}</span>${status}</legend>
      <div class="ft-opts">${items}</div>
    </fieldset>`;
}

const NOT_ASKED = {
  look: "No Destiny 2 picture of this weapon, so no look question.",
  element: "No single element on this weapon, so no element question.",
  foundry: "No foundry mark on this weapon, so no foundry question.",
};

// The whole board for a state. In a replay nothing can be pressed.
export function boardHtml(s, { replay = false } = {}) {
  const i = shownIndex(s);
  const q = s.qs[i];
  const locked = !s.open;
  const picks = locked ? s.answers[i] : s.picks;
  const mark = locked ? marking(q, picks) : null;
  const asked = partsOf(q);
  const worth = worthOf(q);
  // A question from before the element part never had one to miss.
  const missing = PARTS.filter((p) => !q[p] && q.weights?.[p] !== 0);

  const parts = asked.map((part) => partHtml(q, part, i, picks, mark, !replay, worth[part])).join("");

  const notAsked = missing.length
    ? `<p class="ft-skip muted">${missing
        .map((p) => NOT_ASKED[p])
        .join(" ")}</p>`
    : "";

  const reveal = locked
    ? `
      <section class="ft-reveal panel" data-tier="${esc(q.answer.rarity)}" aria-live="polite">
        ${q.answer.look ? `<img class="ft-reveal-img" src="${esc(imageUrl(q.answer.look))}" alt="${esc(q.answer.name)}" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}
        <div class="ft-reveal-body">
          <p class="section-label">It was</p>
          <h3 class="ft-reveal-name">${esc(q.answer.name)}</h3>
          <p class="ft-reveal-meta">${[q.answer.element, q.type, q.answer.rarity, q.answer.foundry, q.games.map((g) => g.toUpperCase()).join(" and ")].filter(Boolean).map(esc).join(" · ")}</p>
          <p class="ft-reveal-score"><strong>${mark.base}</strong> of 1000 for this line, before speed.</p>
        </div>
      </section>`
    : "";

  return `
    <div class="ft-board${locked ? " is-locked" : ""}">
      <p class="ft-count"><span>Line ${i + 1} of ${s.qs.length}</span>${replay ? "" : `<span class="ft-picked">${PARTS.filter((p) => picks[p] != null).length} of ${asked.length} picked</span>`}</p>
      <blockquote class="ft-line"><p>${esc(q.line)}</p></blockquote>
      ${reveal}
      <div class="ft-parts">${parts}</div>
      ${notAsked}
    </div>`;
}
