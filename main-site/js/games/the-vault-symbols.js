// The sixteen Last Wish symbols, and how a phase of The Vault picks the ones on
// its lock. Everything here is pure: the only randomness is the source handed in.
//
// THE LOCK
// Each of the three plates shows three symbols. The middle one is the plate's own.
// One of the two beside it is also the middle symbol of another plate (the
// "duplicate"), and the other one matches nothing (the "decoy"). The duplicates go
// round in a ring, as the guides' examples show: plate A's own symbol is beside
// plate B's, B's is beside C's and C's is beside A's.
//   duplicate on the left  = that plate needs Penumbra ("P")
//   duplicate on the right = that plate needs Antumbra ("A")
// The raid never asks for the same essence three times: it is always two and one.

import { randomInteger, shuffle } from "../engine/seed.js";

// Players' names for the symbols (Shacknews' chart, which Bungie never named). Saved
// logs hold these indexes, so the order here never changes. Four in a row are one
// kind of animal, and two in a row (0 and 1, 2 and 3...) are the easy ones to mix up.
export const SYMBOL_NAMES = [
  "Seaweed fish", "Double fish", "Down fish", "Up fish",
  "Infinity snake", "Eight snake", "Down snake", "Up snake",
  "Left fire dragon", "Right fire dragon", "Left spear dragon", "Right spear dragon",
  "Down bird", "Up bird", "Sitting bird", "Standing bird",
];
export const SYMBOL_IDS = [
  "seaweed-fish", "double-fish", "down-fish", "up-fish",
  "infinity-snake", "eight-snake", "down-snake", "up-snake",
  "left-fire", "right-fire", "left-spear", "right-spear",
  "down-bird", "up-bird", "sitting-bird", "standing-bird",
];
export const SYMBOL_COUNT = SYMBOL_NAMES.length;

export const PENUMBRA = "P";
export const ANTUMBRA = "A";

// The animal a symbol is: 0 fish, 1 snake, 2 dragon, 3 bird.
export function familyOf(symbol) {
  return Math.floor(symbol / 4);
}

// The symbol that is easiest to mix this one up with.
export function twinOf(symbol) {
  if (symbol % 2 === 0) {
    return symbol + 1;
  }
  return symbol - 1;
}

// The first symbol of a shuffled list that passes the test and is not used yet; marks it used.
function takeSymbol(order, used, isWanted) {
  const symbol = order.find((candidate) => {
    return !used.includes(candidate) && isWanted(candidate);
  });
  used.push(symbol);
  return symbol;
}

// The three plates' own symbols. In the first two phases they are three different
// animals. In the last one two of them are the same animal, so "a dragon" is not enough.
function drawMiddles(phase, order, used) {
  const first = takeSymbol(order, used, () => {
    return true;
  });
  const second = takeSymbol(order, used, (symbol) => {
    if (phase === 2) {
      return familyOf(symbol) === familyOf(first) && symbol !== twinOf(first);
    }
    return familyOf(symbol) !== familyOf(first);
  });
  const third = takeSymbol(order, used, (symbol) => {
    return familyOf(symbol) !== familyOf(first) && familyOf(symbol) !== familyOf(second);
  });
  return [first, second, third];
}

// The symbol that matches nothing, shown on the other side from the duplicate. It gets
// easier to mix up with the duplicate each phase (our own choice, to make phases harder):
// another animal, then the same animal, then the duplicate's own twin.
function drawDecoy(phase, duplicate, order, used) {
  return takeSymbol(order, used, (symbol) => {
    if (phase === 0) {
      return familyOf(symbol) !== familyOf(duplicate);
    }
    if (phase === 1) {
      return familyOf(symbol) === familyOf(duplicate) && symbol !== twinOf(duplicate);
    }
    return symbol === twinOf(duplicate);
  });
}

// Draws one phase's lock (phase is 0 to 2). Returns { locks, needs }:
//   locks  per plate { l, m, r }: the symbols on its left, middle and right
//   needs  per plate "P" or "A": the essence that cleanses it
export function drawLock(phase, random) {
  const order = shuffle(SYMBOL_NAMES.map((name, index) => {
    return index;
  }), random);
  const used = [];
  const middles = shuffle(drawMiddles(phase, order, used), random);
  // Which way round the ring goes: plate p's duplicate belongs to plate p + step.
  const step = 1 + randomInteger(random, 2);
  const oddPlate = randomInteger(random, 3);
  let oddNeed = PENUMBRA;
  let commonNeed = ANTUMBRA;
  if (randomInteger(random, 2) === 1) {
    oddNeed = ANTUMBRA;
    commonNeed = PENUMBRA;
  }
  const locks = [];
  const needs = [];
  for (let plate = 0; plate < 3; plate += 1) {
    const duplicate = middles[(plate + step) % 3];
    const decoy = drawDecoy(phase, duplicate, order, used);
    let need = commonNeed;
    if (plate === oddPlate) {
      need = oddNeed;
    }
    needs.push(need);
    if (need === PENUMBRA) {
      locks.push({ l: duplicate, m: middles[plate], r: decoy });
    } else {
      locks.push({ l: decoy, m: middles[plate], r: duplicate });
    }
  }
  return { locks, needs };
}

// What a guardian can work out from what they know, the way players do it.
//   locks    per plate the lock they have read, or null
//   middles  per plate its own symbol as they know it (read or called out), or null
// Returns per plate "P", "A" or null. When two plates need the same essence the
// third needs the other one, because it is never three the same.
export function workOutNeeds(locks, middles) {
  const answers = locks.map((lock, plate) => {
    if (lock === null) {
      return null;
    }
    for (let other = 0; other < 3; other += 1) {
      if (other !== plate && middles[other] !== null) {
        if (lock.l === middles[other]) {
          return PENUMBRA;
        }
        if (lock.r === middles[other]) {
          return ANTUMBRA;
        }
      }
    }
    return null;
  });
  return fillThirdNeed(answers);
}

// Fills in the third plate when the other two need the same essence. Returns a new list.
export function fillThirdNeed(answers) {
  const missing = answers.indexOf(null);
  const known = answers.filter((answer) => {
    return answer !== null;
  });
  const filled = answers.slice();
  if (known.length === 2 && known[0] === known[1]) {
    filled[missing] = PENUMBRA;
    if (known[0] === PENUMBRA) {
      filled[missing] = ANTUMBRA;
    }
  }
  return filled;
}
