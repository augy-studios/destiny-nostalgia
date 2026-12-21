// Flavour Text [Weapons]: the one line of lore under a weapon's name, and
// nothing else. The player says which weapon it belongs to, by up to five of
// its characteristics:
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
// The rules, the decoys, the marking and the board are written once in
// js/games/flavour-core.js, shared with Flavour Text [Armour]. This file is
// only what is special to weapons: their table, their parts and their words.
//
// The stored question keys this game adds to the core's (see flavour-core.js):
//
//   e   the four damage types, the weapon's first, or null
//   m   the four foundries, the weapon's first, or null
//
// The questions come from the weapons table: on the server by serverContext,
// in the browser by localContext from the info base's saved copy.

import { shuffle } from "../engine/seed.js";
import {
  OPTIONS,
  QUESTIONS,
  TIERS,
  basicPieceFromRow,
  boardHtml as drawBoard,
  buildContext as buildFlavourContext,
  imageUrl,
  makeFlavourGame,
  marking as markAnswer,
  partsOf as partsOfQuestion,
  shownIndex,
  worthOf as worthOfQuestion,
} from "./flavour-core.js";
import { ELEMENTS, savedWeapons, weaponRows } from "./weapons.js";

export { QUESTIONS, TIERS, ELEMENTS, imageUrl, shownIndex };

export const PARTS = ["name", "look", "element", "foundry", "rarity"];
export const WEIGHTS = { name: 350, look: 250, element: 150, foundry: 150, rarity: 100 };
// The points games from before the element part were played for.
const LEGACY_WEIGHTS = { name: 400, look: 300, element: 0, foundry: 200, rarity: 100 };
export const PART_LABELS = { name: "Name", look: "Look", element: "Element", foundry: "Foundry", rarity: "Rarity" };

// Destiny 1 had only the first four damage types, so a Destiny 1 weapon is
// offered those. (ELEMENTS itself lives in js/games/weapons.js.)
const DESTINY_ONE_ELEMENTS = ["Kinetic", "Arc", "Solar", "Void"];

// Every foundry Bungie marks, for the wrong answers. Kept in step with
// FOUNDRY_NAMES in scripts/sync-bungie.mjs.
export const FOUNDRIES = ["Häkke", "Omolon", "SUROS", "Veist", "Tex Mechanica", "Daito", "Field-Forged", "FOTC"];

const CONTEXT_VERSION = 1;
// The points table a context is scored by: 2 has the element part.
const POINTS_VERSION = 2;

// A weapons table row (from the server, or the info base's saved copy) as
// the little this game needs. Null for rows it cannot use at all.
export function weaponFromRow(row) {
  const piece = basicPieceFromRow(row);
  if (piece === null) {
    return null;
  }
  piece.type = null;
  if (row.weapon_type) {
    piece.type = String(row.weapon_type);
  }
  piece.foundry = null;
  if (typeof row.foundry === "string" && row.foundry) {
    piece.foundry = row.foundry;
  }
  piece.element = null;
  let elementSlug = row.element_slug;
  if (elementSlug === null || elementSlug === undefined) {
    elementSlug = "";
  }
  if (Object.hasOwn(ELEMENTS, elementSlug)) {
    piece.element = ELEMENTS[elementSlug];
  }
  return piece;
}

// The wrong answers for the weapon's own parts, the right one first, or null
// for a part the weapon does not have. The random numbers are used in a fixed
// order (element, then foundry) so a seed always gives the same game.
function drawExtraOptions(weapon, randomNumbers) {
  const extraOptions = { element: null, foundry: null };
  // Elements: three others, from those of the game the weapon is in.
  if (weapon.element) {
    let pool = DESTINY_ONE_ELEMENTS;
    if (weapon.games.includes("d2")) {
      pool = Object.values(ELEMENTS);
    }
    const otherElements = pool.filter((element) => {
      return element !== weapon.element;
    });
    const wrongElements = shuffle(otherElements, randomNumbers).slice(0, OPTIONS - 1);
    extraOptions.element = [weapon.element, ...wrongElements];
  }
  if (weapon.foundry) {
    const otherFoundries = FOUNDRIES.filter((foundry) => {
      return foundry !== weapon.foundry;
    });
    const wrongFoundries = shuffle(otherFoundries, randomNumbers).slice(0, OPTIONS - 1);
    extraOptions.foundry = [weapon.foundry, ...wrongFoundries];
  }
  return extraOptions;
}

const NOT_ENOUGH = "There aren't enough weapons with flavour text to make a game yet.";

// Everything that makes this Flavour Text the weapons one. See the list of
// fields at the top of js/games/flavour-core.js.
export const weaponsConfig = {
  id: "flavour-text",
  code: "FT",
  title: "Flavour Text [Weapons]",
  blurb: "One line of weapon lore. Guess the weapon, its look, its element, its foundry and its rarity.",
  art: "/images/games/flavour-text.webp",
  rulesVersion: 2,
  turnTargetMilliseconds: 20000,
  minTurnMilliseconds: 1000,

  parts: PARTS,
  labels: PART_LABELS,
  weights: WEIGHTS,
  legacyWeights: LEGACY_WEIGHTS,
  contextVersion: CONTEXT_VERSION,
  pointsVersion: POINTS_VERSION,
  extraParts: [
    { part: "element", contextKey: "e", optionCount: OPTIONS, allowedValues: Object.values(ELEMENTS), firstPointsVersion: 2, colourAttribute: "data-element" },
    { part: "foundry", contextKey: "m", optionCount: OPTIONS, allowedValues: null, firstPointsVersion: 1, colourAttribute: null },
  ],
  notAskedNotes: {
    look: "This weapon has no Destiny 2 picture, so there's no look question.",
    element: "This weapon doesn't have one clear element, so there's no element question.",
    foundry: "This weapon has no foundry listed, so there's no foundry question.",
  },

  pieceFromRow: weaponFromRow,
  drawExtraOptions: drawExtraOptions,
  // The facts shown after "It was", before the games it is in.
  revealMeta(question) {
    return [question.answer.element, question.type, question.answer.rarity, question.answer.foundry];
  },

  loadServerRows() {
    return weaponRows();
  },
  loadLocalRows() {
    return savedWeapons();
  },
  noRowsErrorCode: "no_weapons",
  notEnoughMessage: NOT_ENOUGH,
  missingListMessage: "This game needs the weapons list. Open the Weapons tab in the info base once while you're online and it'll work offline too.",
};

// The questions for one game, from every weapon there is. Deterministic for
// a seed and a set of rows, so a pasted seed replays the same game for as
// long as the weapons table stays the same.
export function buildContext(rows, seed) {
  return buildFlavourContext(rows, seed, weaponsConfig);
}

// The parts a question asks, in the order the page shows them.
export function partsOf(question) {
  return partsOfQuestion(question, weaponsConfig);
}

// What each part a question asks is worth out of 1000: { name: 350, ... }.
export function worthOf(question) {
  return worthOfQuestion(question, weaponsConfig);
}

// What a locked answer earned, part by part: { parts: [...], base }.
export function marking(question, picks) {
  return markAnswer(question, picks, weaponsConfig);
}

// The whole board for a state, as HTML text. In a replay nothing can be pressed.
export function boardHtml(state, options) {
  return drawBoard(state, options, weaponsConfig);
}

const game = makeFlavourGame(weaponsConfig);

export default game;
