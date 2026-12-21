// Flavour Text [Armour]: the same game as Flavour Text [Weapons], with armour
// pieces from the armour table. The player reads one line of lore and says
// which piece it belongs to, by up to five of its characteristics:
//
//   name    which of four names                    400 points
//   look    which of four pictures                 250 points
//   class   Titan, Hunter or Warlock               150 points
//   slot    which of four slots it is worn in      100 points
//   rarity  Legendary or Exotic                    100 points
//
// There is no element and no foundry: armour has neither. A part that is not
// asked (no Destiny 2 picture, no class, a type we cannot name) hands its
// share to the others, so a perfect answer is always 1000. The rules, the
// sound-alike decoys, the marking and the board are the core's
// (js/games/flavour-core.js), shared with the weapons game; this file is only
// what is special to armour: its table, its parts and its words.
//
// The stored question keys this game adds to the core's (see flavour-core.js):
//
//   c   the three classes, the piece's first, or null
//   o   the four slots, the piece's first, or null
//       (the core's `w` holds the piece's slot as well)
//
// The questions come from the armour table: on the server by serverContext,
// in the browser by localContext from the info base's saved copy.

import { randomInteger, shuffle } from "../engine/seed.js";
import { OPTIONS, TIERS, basicPieceFromRow, boardHtml as drawBoard, buildContext as buildFlavourContext, imageUrl, makeFlavourGame, marking as markAnswer, partsOf as partsOfQuestion, shownIndex, worthOf as worthOfQuestion } from "./flavour-core.js";
import { armourRows, family, savedArmour } from "./weapons.js";

export { TIERS, imageUrl, shownIndex };

export const PARTS = ["name", "look", "class", "slot", "rarity"];
export const WEIGHTS = { name: 400, look: 250, class: 150, slot: 100, rarity: 100 };
export const PART_LABELS = { name: "Name", look: "Look", class: "Class", slot: "Slot", rarity: "Rarity" };

// The three classes, by the class_slug the armour table stores.
export const CLASSES = { titan: "Titan", hunter: "Hunter", warlock: "Warlock" };

// The slots a piece can be worn in, as the player sees them.
export const SLOTS = ["Helmet", "Gauntlets", "Chest Armour", "Leg Armour", "Class Item"];

const CONTEXT_VERSION = 1;
const POINTS_VERSION = 1;

// The slot of a piece, from armor_type (Bungie's item type name), or null
// when it is not a piece of armour we can name (Ghost shells, artifacts and
// the like). Class items go by many names ("Hunter Cloak", "Titan Mark",
// "Warlock Bond"), so anything ending in Cloak, Mark or Bond is one.
export function slotOfArmourType(armourType) {
  if (typeof armourType !== "string") {
    return null;
  }
  const typeName = armourType.trim().toLowerCase();
  if (typeName === "helmet") {
    return "Helmet";
  }
  if (typeName === "gauntlets") {
    return "Gauntlets";
  }
  if (typeName === "chest armor") {
    return "Chest Armour";
  }
  if (typeName === "leg armor") {
    return "Leg Armour";
  }
  if (typeName.endsWith("cloak") || typeName.endsWith("mark") || typeName.endsWith("bond")) {
    return "Class Item";
  }
  return null;
}

// An armour table row (from the server, or the info base's saved copy) as
// the little this game needs. Null for rows it cannot use at all.
export function armourFromRow(row) {
  const piece = basicPieceFromRow(row);
  if (piece === null) {
    return null;
  }
  // The slot doubles as the piece's type: pieces of the same slot lure each
  // other a little more.
  piece.type = slotOfArmourType(row.armor_type);
  piece.className = null;
  let classSlug = row.class_slug;
  if (classSlug === null || classSlug === undefined) {
    classSlug = "";
  }
  if (Object.hasOwn(CLASSES, classSlug)) {
    piece.className = CLASSES[classSlug];
  }
  return piece;
}

// The three wrong names, chosen so that they do not give the answer away.
//
// Armour names tell a lot: "Cloak" is a Hunter's, "Bond" a Warlock's, and
// "Vest" or "Boots" name the slot. If the three decoys were all Hunter
// pieces and the answer the only Warlock one, the answer would stand out.
// So the four names are always two classes by two slots:
//
//                 answer's slot     other slot
//   answer's class   the answer        decoy
//   other class      decoy             decoy
//
// Each class shows up twice and each slot twice, so counting them says
// nothing. Inside each box the strongest lure wins (a piece whose name or
// line shares words with this line, such as the same armour set for another
// class). When a box is empty the decoy comes from the nearest box that is
// not: same class or same slot first, then anything. One piece per family.
//
//   answer          the piece the line belongs to
//   lures           every other piece as { other, total }, strongest first
//   randomNumbers   the context's random number source
function pickDecoys(answer, lures, randomNumbers) {
  const otherClasses = shuffle(
    Object.values(CLASSES).filter((className) => {
      return className !== answer.className;
    }),
    randomNumbers,
  );
  const otherSlots = shuffle(
    SLOTS.filter((slot) => {
      return slot !== answer.type;
    }),
    randomNumbers,
  );

  // Whether a lure is a piece of the given class and slot.
  function isInBox(lure, className, slot) {
    return lure.other.className === className && lure.other.type === slot;
  }

  // Pick the other class and slot that have pieces in all three boxes, if
  // any pair does; else the first pair in the shuffled order.
  let otherClass = otherClasses[0];
  let otherSlot = otherSlots[0];
  let foundFullPair = false;
  for (const className of otherClasses) {
    for (const slot of otherSlots) {
      if (foundFullPair) {
        continue;
      }
      const boxes = [
        [answer.className, slot],
        [className, answer.type],
        [className, slot],
      ];
      const everyBoxHasOne = boxes.every(([boxClass, boxSlot]) => {
        return lures.some((lure) => {
          return isInBox(lure, boxClass, boxSlot);
        });
      });
      if (everyBoxHasOne) {
        otherClass = className;
        otherSlot = slot;
        foundFullPair = true;
      }
    }
  }

  const boxes = [
    [answer.className, otherSlot],
    [otherClass, answer.type],
    [otherClass, otherSlot],
  ];
  const chosen = [];
  const usedFamilies = new Set([family(answer.name)]);

  // Whether a lure may still be chosen: a new family, not already picked.
  function isFree(lure) {
    return !usedFamilies.has(family(lure.other.name));
  }

  // Picks one lure for a box from a list ordered strongest first, at random
  // among the strongest few, and remembers its family.
  function takeFrom(candidates) {
    const free = candidates.filter(isFree);
    if (free.length === 0) {
      return false;
    }
    const windowSize = Math.min(free.length, 3);
    const lure = free[randomInteger(randomNumbers, windowSize)];
    usedFamilies.add(family(lure.other.name));
    chosen.push(lure.other);
    return true;
  }

  for (const [boxClass, boxSlot] of boxes) {
    const exact = lures.filter((lure) => {
      return isInBox(lure, boxClass, boxSlot);
    });
    if (takeFrom(exact)) {
      continue;
    }
    const sameClassOrSlot = lures.filter((lure) => {
      return lure.other.className === boxClass || lure.other.type === boxSlot;
    });
    if (takeFrom(sameClassOrSlot)) {
      continue;
    }
    takeFrom(lures);
  }
  return chosen;
}

// The wrong answers for the piece's own parts, the right one first, or null
// for a part the piece does not have. The random numbers are used in a fixed
// order (class, then slot) so a seed always gives the same game. The slot
// options always hold the decoys' slots too, so that a slot seen among the
// names but missing from the options cannot be ruled out for free.
function drawExtraOptions(piece, randomNumbers, decoyPieces) {
  const extraOptions = { class: null, slot: null };
  // Class: all three, the piece's own first.
  if (piece.className) {
    const otherClasses = Object.values(CLASSES).filter((className) => {
      return className !== piece.className;
    });
    extraOptions.class = [piece.className, ...shuffle(otherClasses, randomNumbers)];
  }
  // Slot: three other slots, starting with the ones the decoy names show.
  if (piece.type) {
    const decoySlots = [];
    if (Array.isArray(decoyPieces)) {
      for (const decoy of decoyPieces) {
        if (decoy.type && decoy.type !== piece.type && !decoySlots.includes(decoy.type)) {
          decoySlots.push(decoy.type);
        }
      }
    }
    const otherSlots = SLOTS.filter((slot) => {
      return slot !== piece.type && !decoySlots.includes(slot);
    });
    const wrongSlots = [...decoySlots, ...shuffle(otherSlots, randomNumbers)].slice(0, OPTIONS - 1);
    extraOptions.slot = [piece.type, ...wrongSlots];
  }
  return extraOptions;
}

const NOT_ENOUGH = "There aren't enough armour pieces with flavour text to make a game yet.";

// Everything that makes this Flavour Text the armour one. See the list of
// fields at the top of js/games/flavour-core.js.
export const armourConfig = {
  id: "flavour-text-armour",
  code: "FA",
  title: "Flavour Text [Armour]",
  blurb: "One line of armour lore. Guess the piece, its look, its class, its slot and its rarity.",
  art: "/images/games/flavour-text-armour.webp",
  rulesVersion: 1,
  turnTargetMilliseconds: 20000,
  minTurnMilliseconds: 1000,

  parts: PARTS,
  labels: PART_LABELS,
  weights: WEIGHTS,
  legacyWeights: null,
  contextVersion: CONTEXT_VERSION,
  pointsVersion: POINTS_VERSION,
  extraParts: [
    { part: "class", contextKey: "c", optionCount: 3, allowedValues: Object.values(CLASSES), firstPointsVersion: 1, colourAttribute: null },
    { part: "slot", contextKey: "o", optionCount: OPTIONS, allowedValues: SLOTS, firstPointsVersion: 1, colourAttribute: null },
  ],
  notAskedNotes: {
    look: "This piece has no Destiny 2 picture, so there's no look question.",
    class: "This piece has no class, so there's no class question.",
    slot: "We can't tell which slot this piece goes in, so there's no slot question.",
  },

  pieceFromRow: armourFromRow,
  drawExtraOptions: drawExtraOptions,
  pickDecoys: pickDecoys,
  // The facts shown after "It was", before the games it is in.
  revealMeta(question) {
    return [question.answer.class, question.type, question.answer.rarity];
  },

  loadServerRows() {
    return armourRows();
  },
  loadLocalRows() {
    return savedArmour();
  },
  noRowsErrorCode: "no_armour",
  notEnoughMessage: NOT_ENOUGH,
  missingListMessage: "This game needs the armour list. Open the Armour tab in the info base once while you're online and it'll work offline too.",
};

// The questions for one game, from every armour piece there is.
// Deterministic for a seed and a set of rows.
export function buildContext(rows, seed) {
  return buildFlavourContext(rows, seed, armourConfig);
}

// The parts a question asks, in the order the page shows them.
export function partsOf(question) {
  return partsOfQuestion(question, armourConfig);
}

// What each part a question asks is worth out of 1000: { name: 400, ... }.
export function worthOf(question) {
  return worthOfQuestion(question, armourConfig);
}

// What a locked answer earned, part by part: { parts: [...], base }.
export function marking(question, picks) {
  return markAnswer(question, picks, armourConfig);
}

// The whole board for a state, as HTML text. In a replay nothing can be pressed.
export function boardHtml(state, options) {
  return drawBoard(state, options, armourConfig);
}

const game = makeFlavourGame(armourConfig);

export default game;
