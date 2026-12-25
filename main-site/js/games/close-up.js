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
// ×1.5 at once, ×1.0 at turnTargetMilliseconds, down to ×0.5. Each picture's clock runs
// only while it is open (isTurnOpen): reading the answer costs nothing.
//
// The rules (setup to turnOutcome) are pure, as every game's must be. The
// pictures come in the context, built by buildContext from the weapons table:
// on the server by serverContext, in the browser by localContext from the
// info base's saved copy. boardHtml draws a picture as HTML text for the play
// page (js/play/close-up.js) and for replays. The name suggestions are the
// play page's business, never the context's, which would give the answer away.
//
// One implementation makes three games (makeCloseUpGame): "Close Up" uses every
// weapon, and "Close Up: Legendary" and "Close Up: Exotic" use only that tier.
// Each is its own game with its own code (CU, CUL, CUE), seeds and leaderboard,
// so a pasted or shared seed always replays the same choice. The base game
// lists the three in its `variants`, and each variant says `variantOf`, which
// is how the start panel offers the choice on one page.
//
// A picture that does not load is not the player's fault. The server checks the
// pictures it picks (checkedContext) and swaps out any that are gone, and the
// context carries up to three spare weapons (SPARES). If a picture still fails
// to load in the browser, the play page plays the "swap" action, which puts the
// next spare in that picture's place. A swap is allowed only before the first
// guess on the picture, costs nothing, and is part of the log, so the server's
// judge replays it like any other move.
//
// The stored context is { v, q, p } with these short keys:
//   v  the context version (CONTEXT_VERSION)
//   q  the ten pictures of the game, in order
//   p  up to three spare pictures, used in order by "swap" (left out of
//      contexts made before swaps existed: those games simply have no spares)
// and every picture, in q or p, is { i, a, s, t, w, e, g, x, y }:
//   i  the screenshot's path on bungie.net     a  the weapon's name
//   s  the weapon's slug                       t  its tier (Legendary, Exotic)
//   w  its weapon type                         e  its damage type
//   g  the games it is in ("d1", "d2")         x, y  where to aim the zoom, in %

import { hashString, randomInteger, randomSource, shuffle } from "../engine/seed.js";
import { TIERS, weaponFromRow } from "./flavour-text.js";
import { family, isPictureReference, normalise, readAims, savedWeapons, weaponRows } from "./weapons.js";
import { showPictures } from "../image-blob.js";
import { CLOSE_UP_AIMS } from "./close-up-aims.js";

export const QUESTIONS = 10;
// How far the picture is scaled at each zoom level (the level is how many
// wrong guesses it has had), and what a right guess is worth there.
export const ZOOMS = [16, 10, 6, 3.5, 2, 1];
export const POINTS = [1000, 800, 600, 450, 300, 150];

const CONTEXT_VERSION = 1;
const MAX_GUESS = 80;
// How many spare weapons a game carries, which is also how many swaps it has.
export const SPARES = 3;
// How long the server waits for one picture to answer before moving on.
const PICTURE_CHECK_TIMEOUT_MILLISECONDS = 2500;
// How many times the server rebuilds a game after finding broken pictures.
const MAX_CHECK_ROUNDS = 3;

// ---------------------------------------------------------------------------
// Building the pictures (the context)
// ---------------------------------------------------------------------------

// Puts two weapons in a fixed order: by slug, then by name. This is the order
// the shuffle starts from, so it must never change: the same seed has to pick
// the same pictures on the browser and on the server.
function compareWeapons(firstWeapon, secondWeapon) {
  if (firstWeapon.slug < secondWeapon.slug) {
    return -1;
  }
  if (firstWeapon.slug > secondWeapon.slug) {
    return 1;
  }
  if (firstWeapon.name < secondWeapon.name) {
    return -1;
  }
  return 1;
}

// The aims stored for a screenshot in close-up-aims.js, as a flat list
// [across1, down1, across2, down2, ...] of whole percentages, or null when
// it has none (or the entry is not a usable list). The key is the file name
// of the screenshot's path without ".jpg".
export function storedAims(path) {
  const fileName = /\/([A-Za-z0-9_-]+)\.jpg$/.exec(String(path));
  if (fileName === null || !Object.hasOwn(CLOSE_UP_AIMS, fileName[1])) {
    return null;
  }
  return readAims(CLOSE_UP_AIMS[fileName[1]]);
}

// The pictures for one game, from every weapon there is whose tier is in
// `tiers`. `gameId` is mixed into the seed so that each variant plays a
// different game from the same seed text. Deterministic for a seed and a set
// of rows, so a pasted seed replays the same game for as long as the weapons
// table stays the same. Returns null when there are not enough different
// weapons with pictures to fill a game.
//
// `brokenImages` is a Set of picture paths to leave out (the server's check
// found them gone). They are skipped while picking, after the shuffle, so a
// broken picture is replaced by the next candidate and every other pick stays
// where it was. The default is none, which gives the same game as before.
export function buildContext(rows, seed, gameId = "close-up", tiers = TIERS, brokenImages = new Set()) {
  const weapons = rows
    .map(weaponFromRow)
    .filter((weapon) => {
      if (weapon === null || weapon === undefined) {
        return false;
      }
      if (!weapon.look) {
        return false;
      }
      return tiers.includes(weapon.tier);
    })
    .sort(compareWeapons);
  const randomGenerator = randomSource(hashString(`${seed.text}|${gameId}|${CONTEXT_VERSION}`));

  // Pick weapons in shuffled order, skipping any whose family (a variant of a
  // weapon already chosen) or picture has been used, or whose picture is known
  // to be broken. The picks after the ten for the game are the spares.
  const chosenWeapons = [];
  const usedFamilies = new Set();
  const usedImages = new Set();
  for (const weapon of shuffle(weapons, randomGenerator)) {
    if (chosenWeapons.length >= QUESTIONS + SPARES) {
      break;
    }
    if (brokenImages.has(weapon.look)) {
      continue;
    }
    if (usedFamilies.has(family(weapon.name)) || usedImages.has(weapon.look)) {
      continue;
    }
    usedFamilies.add(family(weapon.name));
    usedImages.add(weapon.look);
    chosenWeapons.push(weapon);
  }
  if (chosenWeapons.length < QUESTIONS) {
    return null;
  }

  // Where each picture's zoom is aimed. Most screenshots have aims stored in
  // close-up-aims.js, found ahead of time on the weapon itself (see
  // storedAims). Long weapons (sniper rifles, swords, glaives) lie on a slant
  // across the picture, so one fixed spot would often show only the backdrop.
  // A picture with stored aims uses one of them, picked by its own generator
  // (aimGenerator), so the main generator is drawn exactly as it always was:
  // the same seed picks the same weapons, and a picture without stored aims
  // (a weapon added since the aims were made) gets the same aim as before.
  // That old aim is near 65% 44%, right of centre and a little above the
  // middle, where most screenshots put the weapon.
  // The keys of each picture are the stored short keys described at the top
  // of this file.
  // The spares are aimed after the ten, so the ten are the same as they were
  // before spares existed.
  const aimGenerator = randomSource(hashString(`${seed.text}|${gameId}|${CONTEXT_VERSION}|aims`));
  const pictures = chosenWeapons.map((weapon) => {
    let aimAcross = 60 + randomInteger(randomGenerator, 11);
    let aimDown = 39 + randomInteger(randomGenerator, 10);
    // Rows from the server's API carry their aims already (their picture is a
    // token, which has no file name to look up); rows read on the server do not
    // and use the stored table. Either way the same picture gets the same aims.
    let aims = weapon.aims;
    if (aims === null || aims === undefined) {
      aims = storedAims(weapon.look);
    }
    if (aims !== null) {
      const aimIndex = randomInteger(aimGenerator, aims.length / 2);
      aimAcross = aims[aimIndex * 2];
      aimDown = aims[aimIndex * 2 + 1];
    }
    return {
      i: weapon.look,
      a: weapon.name,
      s: weapon.slug,
      t: weapon.tier,
      w: weapon.type,
      e: weapon.element,
      g: weapon.games,
      x: aimAcross,
      y: aimDown,
    };
  });
  const spares = pictures.slice(QUESTIONS);
  const context = { v: CONTEXT_VERSION, q: pictures.slice(0, QUESTIONS) };
  if (spares.length) {
    context.p = spares;
  }
  return context;
}

// ---------------------------------------------------------------------------
// Checking the pictures (server only)
// ---------------------------------------------------------------------------

// Where Bungie keeps a picture, from the path the tables store. Server only:
// the server's own check of a picture (checkPicture) is the one place that
// builds an address. The page never does: it is given tokens and asks the
// site's own /api/image for the bytes (js/image-blob.js).
function bungieAddress(path) {
  return `https://www.bungie.net${path}`;
}

// Asks bungie.net whether one picture is there (a HEAD request, so nothing is
// downloaded). Returns "broken" when the picture is definitely gone (a 4xx
// answer, other than the ones that only mean "not now" or "no HEAD"), "ok"
// when it answers well, and "unknown" for anything else: a timeout, a network
// error or a server error says nothing about the picture itself.
async function checkPicture(path, fetchFunction) {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, PICTURE_CHECK_TIMEOUT_MILLISECONDS);
  try {
    const response = await fetchFunction(bungieAddress(path), { method: "HEAD", signal: controller.signal, redirect: "follow" });
    if (response.ok) {
      return "ok";
    }
    const isGone = response.status >= 400 && response.status < 500;
    const isNotAnAnswer = response.status === 405 || response.status === 408 || response.status === 429;
    if (isGone && !isNotAnAnswer) {
      return "broken";
    }
    return "unknown";
  } catch {
    return "unknown";
  } finally {
    clearTimeout(timer);
  }
}

// Which of the given picture paths are broken, as a Set. All the pictures are
// asked at once. When every picture that could be checked came back broken the
// check itself is not trusted (bungie.net may be refusing the server), so
// nothing is reported. With no fetch to use, nothing is reported either.
export async function findBrokenPictures(paths, fetchFunction = globalThis.fetch) {
  const broken = new Set();
  if (typeof fetchFunction !== "function") {
    return broken;
  }
  const verdicts = await Promise.all(
    paths.map((path) => {
      return checkPicture(path, fetchFunction);
    }),
  );
  let okCount = 0;
  verdicts.forEach((verdict, verdictIndex) => {
    if (verdict === "ok") {
      okCount += 1;
    }
    if (verdict === "broken") {
      broken.add(paths[verdictIndex]);
    }
  });
  if (okCount === 0) {
    return new Set();
  }
  return broken;
}

// Server only: builds a game's context, then makes sure its pictures (the ten
// and the spares, not every weapon) are really there. Broken ones are handed
// back to buildContext, which picks the next candidates in their place, and the
// new picks are checked in turn, up to MAX_CHECK_ROUNDS times. buildContext
// itself stays a pure function of its inputs: the check happens around it, and
// finished games are verified against the stored context, so this never runs
// again. When the check cannot run, or leaves too few pictures, the context
// without the check is returned.
export async function checkedContext(game, rows, seed, fetchFunction = globalThis.fetch) {
  const firstContext = game.contextFor(rows, seed);
  if (firstContext === null) {
    return null;
  }
  const brokenImages = new Set();
  let context = firstContext;
  for (let round = 0; round < MAX_CHECK_ROUNDS; round += 1) {
    let pictures = context.q;
    if (Array.isArray(context.p)) {
      pictures = context.q.concat(context.p);
    }
    const paths = pictures.map((picture) => {
      return picture.i;
    });
    const newlyBroken = await findBrokenPictures(paths, fetchFunction);
    if (newlyBroken.size === 0) {
      return context;
    }
    for (const path of newlyBroken) {
      brokenImages.add(path);
    }
    const rebuilt = game.contextFor(rows, seed, brokenImages);
    if (rebuilt === null) {
      return firstContext;
    }
    context = rebuilt;
  }
  return context;
}

// The message for when a game cannot be filled. variantLabel is "All",
// "Legendary" or "Exotic"; "All" keeps the original wording.
function notEnoughMessage(variantLabel) {
  if (variantLabel === "All") {
    return "There aren't enough weapons with pictures to make a game yet.";
  }
  return `There aren't enough ${variantLabel} weapons with pictures to make a game yet.`;
}

// ---------------------------------------------------------------------------
// The rules
// ---------------------------------------------------------------------------

// Turns anything into text: nothing (null or undefined) becomes "".
function toText(value) {
  if (value === null || value === undefined) {
    return "";
  }
  return String(value);
}

// A guess is right by name, or by family (see the top of this file).
// Accents do not count: "Jotunn" is right for "Jötunn". This removes them.
function removeAccents(text) {
  return toText(text).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

// Whether a guess is right for a picture (question.answer is the weapon's
// name), by name or by family.
export function isRight(question, guess) {
  if (normalise(removeAccents(guess)) === normalise(removeAccents(question.answer))) {
    return true;
  }
  // A name with no plain letters or digits has no family to match by.
  const answerFamily = family(removeAccents(question.answer));
  return answerFamily !== "" && family(removeAccents(guess)) === answerFamily;
}

// Whether a value is a whole number from 0 to 100 (a percentage to aim at).
function isWholePercent(value) {
  return Number.isInteger(value) && value >= 0 && value <= 100;
}

// Checks one picture of a stored context (keys described at the top of this
// file) and returns it, or null when it is damaged.
function readQuestion(rawPicture) {
  if (!rawPicture || typeof rawPicture.i !== "string" || !isPictureReference(rawPicture.i)) {
    return null;
  }
  if (typeof rawPicture.a !== "string" || !rawPicture.a.trim() || rawPicture.a.length >= 200) {
    return null;
  }
  if (!TIERS.includes(rawPicture.t) || !isWholePercent(rawPicture.x) || !isWholePercent(rawPicture.y)) {
    return null;
  }
  return rawPicture;
}

// Turns one stored picture (short keys, see the top of this file) into a
// question with readable names. Throws a message for the player when the
// picture is damaged.
function questionFromPicture(rawPicture) {
  const picture = readQuestion(rawPicture);
  if (!picture) {
    throw new Error("Something's wrong with this game's pictures. Try starting a new game.");
  }
  let slug = null;
  if (typeof picture.s === "string") {
    slug = picture.s;
  }
  let type = null;
  if (typeof picture.w === "string") {
    type = picture.w;
  }
  let element = null;
  if (typeof picture.e === "string") {
    element = picture.e;
  }
  let games = [];
  if (Array.isArray(picture.g)) {
    games = picture.g.filter((gameCode) => {
      return gameCode === "d1" || gameCode === "d2";
    });
  }
  return {
    image: picture.i,
    answer: picture.a.trim(),
    slug,
    tier: picture.t,
    type,
    element,
    games,
    x: picture.x,
    y: picture.y,
  };
}

// The zoom level of the picture on show: how many wrong guesses it has had
// while open, the whole picture once it is closed.
export function zoomLevel(state) {
  if (state.open) {
    return Math.min(state.guesses.length, ZOOMS.length - 1);
  }
  return ZOOMS.length - 1;
}

// The ids of the three Close Up games, the base game first.
export const CLOSE_UP_IDS = ["close-up", "close-up-legendary", "close-up-exotic"];

// Builds one Close Up game definition. id and code are the game's own; title is
// its name; tiers is the list of weapon tiers it uses (all of TIERS for the
// base game); variantLabel is the choice's short name ("All", "Legendary" or
// "Exotic"). The base game (id "close-up") lists every choice in `variants`;
// any other id is a variant of it.
export function makeCloseUpGame({ id, code, title, tiers, variantLabel }) {
  const isBaseGame = id === "close-up";
  const notEnough = notEnoughMessage(variantLabel);
  const game = {
    id,
    code,
    title,
    blurb: "A weapon, zoomed right in. Every wrong guess zooms out a little more.",
    art: "/images/games/close-up.webp",
    rulesVersion: 1,
    turnName: "picture",
    turnTargetMilliseconds: 30000,
    minTurnMilliseconds: 1000,
    variantLabel,

    // Turns the stored context into the starting state: the list of pictures
    // (with readable names for each stored key), no results yet, no guesses,
    // and the first picture open. Throws a message for the player when the
    // context is missing or damaged.
    setup(seed, context) {
      if (context === null || context === undefined || context.v !== CONTEXT_VERSION) {
        throw new Error("This game's pictures didn't load. Reload the page and try again.");
      }
      if (!Array.isArray(context.q) || !context.q.length || context.q.length > 30) {
        throw new Error("This game's pictures didn't load. Reload the page and try again.");
      }
      const questions = context.q.map(questionFromPicture);
      // The spares: none in a context made before swaps existed.
      let spares = [];
      if (context.p !== undefined) {
        if (!Array.isArray(context.p) || context.p.length > SPARES) {
          throw new Error("Something's wrong with this game's pictures. Try starting a new game.");
        }
        spares = context.p.map(questionFromPicture);
      }
      return { questions, spares, swaps: 0, results: [], guesses: [], open: true };
    },

    turnCount(state) {
      return state.questions.length;
    },
    currentTurn(state) {
      return state.results.length;
    },
    isOver(state) {
      return state.results.length >= state.questions.length;
    },
    isTurnOpen(state) {
      return state.open;
    },
    // The answer is shown once a picture closes, so taking a guess back would be a cheat.
    canUndo() {
      return false;
    },

    // Whether an action is allowed now: "next" only once a picture is closed;
    // "give up", "swap" or a new guess (not a repeat, and 1 to MAX_GUESS
    // letters) only while it is open. A swap also needs the picture to have had
    // no guesses yet, and a spare weapon left.
    validAction(state, action) {
      if (!action || typeof action !== "object" || Array.isArray(action) || state.results.length >= state.questions.length) {
        return false;
      }
      const keys = Object.keys(action);
      if (action.next === true) {
        return keys.length === 1 && !state.open;
      }
      if (!state.open) {
        return false;
      }
      if (action.giveUp === true) {
        return keys.length === 1;
      }
      if (action.swap === true) {
        return keys.length === 1 && state.guesses.length === 0 && state.swaps < state.spares.length;
      }
      if (typeof action.guess === "string" && keys.length === 1) {
        const guess = action.guess.trim();
        if (guess.length < 1 || guess.length > MAX_GUESS) {
          return false;
        }
        return !state.guesses.some((earlierGuess) => {
          return normalise(earlierGuess) === normalise(guess);
        });
      }
      return false;
    },

    // Returns the state after an action, never changing the old one: "next"
    // opens the next picture, "give up" closes this one unsolved, "swap" puts
    // the next spare weapon in this picture's place (nothing else changes, so
    // it costs no points and no time), and a guess either solves it, ends it
    // (the last zoom was used up) or zooms out.
    apply(state, action) {
      if (action.next) {
        return { ...state, guesses: [], open: true };
      }
      if (action.swap) {
        const swappedQuestions = state.questions.slice();
        swappedQuestions[state.results.length] = state.spares[state.swaps];
        return { ...state, questions: swappedQuestions, swaps: state.swaps + 1 };
      }
      if (action.giveUp) {
        return { ...state, results: [...state.results, { guesses: state.guesses, solved: false, gaveUp: true }], open: false };
      }
      const guess = action.guess.trim();
      if (isRight(state.questions[state.results.length], guess)) {
        return { ...state, results: [...state.results, { guesses: [...state.guesses, guess], solved: true, gaveUp: false }], open: false };
      }
      const guesses = [...state.guesses, guess];
      if (guesses.length >= ZOOMS.length) {
        return { ...state, guesses, results: [...state.results, { guesses, solved: false, gaveUp: false }], open: false };
      }
      return { ...state, guesses };
    },

    // The points for a finished picture, before speed and progress: set by how
    // many guesses it took, nothing when it was not found or given up.
    turnOutcome(state, turnIndex) {
      const result = state.results[turnIndex];
      if (result && result.solved) {
        return { base: POINTS[result.guesses.length - 1] };
      }
      return { base: 0 };
    },

    describeAction(action) {
      if (action.next) {
        return "went to the next picture";
      }
      if (action.swap) {
        return "the picture didn't load, so the game swapped in another weapon";
      }
      if (action.giveUp) {
        return "gave up";
      }
      return `guessed "${action.guess}"`;
    },

    // Draws a replay frame into an element.
    render(element, state, info) {
      let isReplay = false;
      if (info) {
        isReplay = Boolean(info.replay);
      }
      element.innerHTML = boardHtml(state, { replay: isReplay });
      showCloseUpPictures(element);
    },

    // Gives a context with every picture reference turned by `convert` (a
    // function from one reference to another, e.g. path to token), for the
    // server to send to the page (and to read back from it). Returns a new
    // context and never changes the one passed in. A damaged context comes
    // back as it is: the rules reject it later, as they always did.
    mapPictures(context, convert) {
      return mapCloseUpPictures(context, convert);
    },

    // Builds this game's pictures from weapons table rows: this game's tiers
    // only, hashed with this game's id so each choice plays differently.
    // brokenImages (a Set of picture paths) is for the server's check.
    contextFor(rows, seed, brokenImages = new Set()) {
      return buildContext(rows, seed, id, tiers, brokenImages);
    },

    // On the server: builds the game's pictures from the weapons table, with
    // the pictures it picked checked to be there (see checkedContext).
    async serverContext(seed) {
      const context = await checkedContext(game, await weaponRows("bungie->d2->>image=not.is.null"), seed);
      if (!context) {
        const { HttpError } = await import("../../api/_lib/http.js");
        throw new HttpError(503, "no_weapons", notEnough);
      }
      return context;
    },

    // In the browser: builds the game's pictures from the info base's saved
    // copy of the weapons table, when the server cannot be reached.
    async localContext(seed) {
      const rows = await savedWeapons();
      if (!rows || !rows.length) {
        throw new Error("This game needs the weapons list. Open the Weapons tab in the info base once while you're online and it'll work offline too.");
      }
      const context = game.contextFor(rows, seed);
      if (!context) {
        throw new Error(notEnough);
      }
      return context;
    },
  };

  // The base game lists every choice; a variant points back at the base game.
  if (isBaseGame) {
    game.variants = CLOSE_UP_IDS.slice();
    game.variantLegend = "Weapons";
  } else {
    game.variantOf = "close-up";
  }
  return game;
}

// Copies a Close Up context with the picture reference of every picture
// (q, and the spares in p) passed through `convert`. See the game's
// mapPictures. Anything that is not the expected shape is left as it is.
function mapCloseUpPictures(context, convert) {
  if (context === null || typeof context !== "object" || !Array.isArray(context.q)) {
    return context;
  }
  function mapList(list) {
    return list.map((picture) => {
      if (picture === null || typeof picture !== "object" || typeof picture.i !== "string") {
        return picture;
      }
      return { ...picture, i: convert(picture.i) };
    });
  }
  const mapped = { ...context, q: mapList(context.q) };
  if (Array.isArray(context.p)) {
    mapped.p = mapList(context.p);
  }
  return mapped;
}

// Shows the picture on a board drawn into `element` (the page's blob: copy
// of the bytes), and, once per element, marks the frame broken when the
// picture cannot be loaded, as the page always did.
export function showCloseUpPictures(element) {
  if (element.dataset.closeUpPictureErrors !== "listening") {
    element.dataset.closeUpPictureErrors = "listening";
    element.addEventListener("picture-error", (event) => {
      const frame = event.target.closest(".cu-frame");
      if (frame !== null) {
        frame.classList.add("is-broken");
      }
    });
  }
  showPictures(element);
}

// Close Up with every weapon: the original game, unchanged.
const closeUp = makeCloseUpGame({ id: "close-up", code: "CU", title: "Close Up", tiers: TIERS, variantLabel: "All" });
// Close Up with Legendary weapons only.
export const closeUpLegendary = makeCloseUpGame({ id: "close-up-legendary", code: "CUL", title: "Close Up: Legendary", tiers: ["Legendary"], variantLabel: "Legendary" });
// Close Up with Exotic weapons only.
export const closeUpExotic = makeCloseUpGame({ id: "close-up-exotic", code: "CUE", title: "Close Up: Exotic", tiers: ["Exotic"], variantLabel: "Exotic" });

export default closeUp;

// ---------------------------------------------------------------------------
// Drawing (HTML text only: the play page wires it up, replays show it)
// ---------------------------------------------------------------------------

const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

// Makes text safe to put inside HTML (this file must not touch the DOM).
function escapeHtml(value) {
  return toText(value).replace(/[&<>"']/g, (character) => {
    return HTML_ESCAPES[character];
  });
}

// The picture on show: the current one, or the last one once it is over.
export function shownIndex(state) {
  if (state.open) {
    return state.results.length;
  }
  return Math.max(0, state.results.length - 1);
}

// The whole board for a state. In a replay nothing can be pressed (the play
// page adds the input and buttons, so there is nothing to disable here).
export function boardHtml(state, { replay = false } = {}) {
  const pictureIndex = shownIndex(state);
  const question = state.questions[pictureIndex];
  const isLocked = !state.open;
  let result = null;
  if (isLocked) {
    result = state.results[pictureIndex];
  }
  const level = zoomLevel(state);
  const scale = ZOOMS[level];

  // The guesses on show: the wrong ones, then the right one (if any).
  let wrongGuesses = state.guesses;
  if (isLocked) {
    if (result.solved) {
      wrongGuesses = result.guesses.slice(0, -1);
    } else {
      wrongGuesses = result.guesses;
    }
  }
  let rightGuess = null;
  if (isLocked && result.solved) {
    rightGuess = result.guesses[result.guesses.length - 1];
  }
  const wrongItems = wrongGuesses.map((guess) => {
    return `<li class="cu-guess is-wrong"><span data-icon="x"></span><span class="cu-guess-text">${escapeHtml(guess)}</span><span class="visually-hidden"> (wrong)</span></li>`;
  });
  const rightItems = [];
  if (rightGuess !== null) {
    rightItems.push(`<li class="cu-guess is-right"><span data-icon="check"></span><span class="cu-guess-text">${escapeHtml(rightGuess)}</span><span class="visually-hidden"> (right)</span></li>`);
  }
  const guessItems = [...wrongItems, ...rightItems].join("");
  let guessesHtml = "";
  if (guessItems) {
    guessesHtml = `<ul class="cu-guesses" aria-label="Guesses on this picture">${guessItems}</ul>`;
  }

  // One dot per zoom level, lit up to the current one.
  const pips = ZOOMS.map((zoomScale, pipIndex) => {
    let pipClass = "cu-pip";
    if (pipIndex <= level) {
      pipClass = "cu-pip is-on";
    }
    return `<span class="${pipClass}"></span>`;
  }).join("");

  // Once the picture is closed, the answer and what it scored.
  let reveal = "";
  if (isLocked) {
    let note = "You didn't get this one. 0 out of 1,000.";
    if (result.solved) {
      note = `You got it at zoom ${result.guesses.length}. ${POINTS[result.guesses.length - 1]} out of 1,000, before the speed bonus.`;
    } else if (result.gaveUp) {
      note = "You gave up. 0 out of 1,000.";
    }
    const gameNames = question.games
      .map((gameCode) => {
        return gameCode.toUpperCase();
      })
      .join(" and ");
    const meta = [question.element, question.type, question.tier, gameNames]
      .filter(Boolean)
      .map((part) => {
        return escapeHtml(part);
      })
      .join(" · ");
    reveal = `
      <section class="cu-reveal panel" data-tier="${escapeHtml(question.tier)}" aria-live="polite">
        <p class="section-label">It was</p>
        <h3 class="cu-reveal-name">${escapeHtml(question.answer)}</h3>
        <p class="cu-reveal-meta">${meta}</p>
        <p class="cu-reveal-score">${escapeHtml(note)}</p>
      </section>`;
  }

  // The words the picture goes by: its name once the answer is known.
  let pictureLabel = "Zoomed-in weapon";
  if (isLocked) {
    pictureLabel = escapeHtml(question.answer);
  }
  let boardClass = "cu-board";
  if (isLocked) {
    boardClass = "cu-board is-locked";
  }
  let worthHtml = `<span class="cu-worth">worth up to +${POINTS[level]}</span>`;
  if (isLocked) {
    worthHtml = "";
  }
  const pictureNumber = pictureIndex + 1;
  const zoomNumber = level + 1;

  return `
    <div class="${boardClass}">
      <p class="cu-count"><span>Picture ${pictureNumber} of ${state.questions.length}</span><span>Zoom ${zoomNumber} of ${ZOOMS.length}</span>${worthHtml}</p>
      <div class="cu-frame" role="img" aria-label="${pictureLabel}, zoom ${zoomNumber} of ${ZOOMS.length}">
        <img class="cu-img" data-picture="${escapeHtml(question.image)}" alt="${pictureLabel}" style="transform-origin: ${question.x}% ${question.y}%; transform: scale(${scale})" decoding="async" draggable="false">
        <span class="cu-pips" aria-hidden="true">${pips}</span>
      </div>
      ${guessesHtml}
      ${reveal}
    </div>`;
}
