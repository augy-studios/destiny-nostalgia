// Flavour Text, the part every Flavour Text game shares: the one line of lore
// under a piece of gear's name, and the player naming which piece it belongs
// to by several of its characteristics ("parts"). js/games/flavour-text.js
// (weapons) and js/games/flavour-text-armour.js (armour) each describe their
// game in a config and hand it to makeFlavourGame; the sound-alike decoys,
// the rules, the marking and the board are written once, here.
//
// How a game plays, in short:
//
// - One pick is enough to lock in a question; every extra pick that is right
//   earns more. A wrong pick costs nothing: it only earns nothing.
// - A part that is not asked (no picture, no class and so on) hands its
//   share of the points to the others, so a perfect answer is always 1000
//   before the engine's speed and progress factors.
// - The wrong names are sound-alikes: pieces whose names share a word with
//   the line, or whose own flavour text speaks of the same things.
// - There is no time limit. The engine's speed factor is the system instead:
//   x1.5 at once, x1.0 at turnTargetMilliseconds, down to x0.5. Each question's clock
//   runs only while it is open (isTurnOpen): reading the answer costs nothing.
// - The rules (setup to turnOutcome) are pure, as every game's must be. The
//   questions come in the context, built by buildContext from the table's
//   rows: on the server by serverContext, in the browser by localContext
//   from the info base's saved copy. boardHtml draws a question as HTML text
//   for the play page and for replays.
//
// The context ("stored data with short keys"). It is kept in saved games,
// replays and share links, so its keys never change:
//
//   { v: 1, p: <points version>, q: [ question, ... ] }
//
//   v   the context's version (1)
//   p   the points version the questions are scored by; a context without
//       it is points version 1
//   q   the questions, each one:
//         f   the flavour text line
//         n   the four names, the right one first
//         l   the four picture paths, the right one first, or null
//         t   the rarity, "Legendary" or "Exotic"
//         w   the piece's type (a weapon type, or an armour slot), or null
//         s   the piece's slug
//         g   the games it is in: "d1" and/or "d2"
//       and one more key for each extra part of the game (the config's
//       extraParts, in their order after l, before t): the options, the
//       right one first, or null when that part is not asked.
//
// The config a game gives makeFlavourGame:
//
//   id, code, title, blurb, art, rulesVersion, turnTargetMilliseconds, minTurnMilliseconds
//                       the game definition's own fields (js/games/index.js)
//   parts               every part, in the order the page shows them. It
//                       must hold "name", "look", "rarity" and each extra part
//   labels              { part: "Label" }
//   weights             { part: points } for the current points version
//   legacyWeights       the points of points version 1 contexts, or null
//   pointsVersion       the points version new contexts are built with
//   contextVersion      the context's version (1)
//   extraParts          [{ part, contextKey, optionCount, allowedValues,
//                          firstPointsVersion, colourAttribute }]
//                       allowedValues: the only values a stored option may
//                       have, or null; colourAttribute: the data attribute
//                       that colours each option button (lower case value),
//                       or null
//   notAskedNotes       { part: "Why this part is not asked" }
//   pieceFromRow(row)   a table row as { slug, name, tier, type, flavour,
//                       look, games, ...whatever drawExtraOptions needs },
//                       or null when the row is no use
//   pickDecoys(answer, lures, randomSource)
//                       optional: the three wrong pieces for the name (and
//                       so the look) options. lures is every other piece of
//                       another family as { other, total }, strongest first.
//                       Without it the strongest lures are used
//   drawExtraOptions(piece, randomSource, decoyPieces)
//                       { part: [right option, ...wrong ones] or null } for
//                       each extra part, drawing in the order of extraParts.
//                       decoyPieces is what pickDecoys chose, or null
//   revealMeta(question)  the facts shown after "It was" (without the games)
//   loadServerRows()    the table's rows, on the server
//   loadLocalRows()     the table's saved rows in the browser, or null
//   noRowsErrorCode, notEnoughMessage, missingListMessage
//                       what goes wrong, and what the player is told

import { hashString, randomInteger, randomSource, shuffle } from "../engine/seed.js";
import { family, isPictureReference, normalise, readAims } from "./weapons.js";
import { showPictures } from "../image-blob.js";

export const QUESTIONS = 10;
export const OPTIONS = 4;
export const TIERS = ["Legendary", "Exotic"];

// ---------------------------------------------------------------------------
// Reading table rows
// ---------------------------------------------------------------------------

// A picture reference from a table row: the row's own `look` column (the
// server asks for it, and it is a path there), or else the Destiny 2
// screenshot inside its Bungie data (the info base's saved copy, where the
// server has already turned it into a token). Null when there is none.
export function lookPathOfRow(row) {
  if (row.look !== null && row.look !== undefined) {
    return row.look;
  }
  if (row.bungie && row.bungie.d2 && row.bungie.d2.image !== null && row.bungie.d2.image !== undefined) {
    return row.bungie.d2.image;
  }
  return null;
}

// The part of a row every game reads the same way, or null for a row that
// cannot be used at all (no name, or a tier that is not Legendary or
// Exotic). The game adds its own characteristics to this.
export function basicPieceFromRow(row) {
  if (!row || typeof row.name !== "string" || !row.name.trim()) {
    return null;
  }
  if (!TIERS.includes(row.tier)) {
    return null;
  }
  const look = lookPathOfRow(row);
  let slug = row.slug;
  if (slug === null || slug === undefined) {
    slug = "";
  }
  let flavour = "";
  if (typeof row.summary === "string") {
    flavour = row.summary.replace(/\s+/g, " ").trim();
  }
  let lookPath = null;
  if (isPictureReference(look)) {
    lookPath = look;
  }
  let games = [];
  if (Array.isArray(row.games)) {
    games = row.games.filter((game) => {
      return game === "d1" || game === "d2";
    });
  }
  return {
    slug: String(slug),
    name: row.name.trim(),
    tier: row.tier,
    flavour: flavour,
    look: lookPath,
    games: games,
    aims: readAims(row.aims),
  };
}

// ---------------------------------------------------------------------------
// Building the questions (the context)
// ---------------------------------------------------------------------------

// Words too common to tell one line from another.
const STOP_WORDS = new Set(
  ("the a an and or but of to in on at by for with from into onto as is are was were be been being it its it's this that " +
    "these those there their they them his her him she he we our you your yours i me my mine not no nor so if then than too " +
    "very can will just all any each every one ones only own same such what which who whom whose why how when where while " +
    "do does did done have has had having would should could may might must shall upon over under again out up down off " +
    "more most other some about after before because through until against between during without within also yet ever never " +
    "us let get got make made like").split(" "),
);

// The words of a text that say something: lower case, no accents or marks,
// at least three letters, no common words and no plain numbers.
function wordsOf(text) {
  let safeText = text;
  if (safeText === null || safeText === undefined) {
    safeText = "";
  }
  return String(safeText)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]+/g, " ")
    .split(/\s+/)
    .filter((word) => {
      return word.length >= 3 && !STOP_WORDS.has(word) && !/^\d+$/.test(word);
    });
}

// A rough stem, so "burning" meets "burn" and "kings" meets "king".
function stemOf(word) {
  const stem = word.replace(/(ing|ers|er|ed|es|s)$/, "").slice(0, 6);
  if (stem) {
    return stem;
  }
  return word;
}

// The distinct stems of a text's words.
function stemsOf(text) {
  return [...new Set(wordsOf(text).map(stemOf))];
}

// Picks `count` items from a list ordered best first, at random among the
// best few, so the same line does not always get the same decoys.
//
//   list     the candidates, best first
//   take     turns a chosen candidate into the value to keep
//   keep     (candidate, valuesKeptSoFar) says whether to keep a candidate
export function pickFrom(list, count, randomNumbers, take, keep) {
  const chosen = [];
  const pool = list.slice();
  while (chosen.length < count && pool.length) {
    const windowSize = Math.min(pool.length, Math.max(count * 2, 4));
    const [item] = pool.splice(randomInteger(randomNumbers, windowSize), 1);
    if (keep(item, chosen)) {
      chosen.push(take(item));
    }
  }
  return chosen;
}

// Orders pieces by slug, then by name, so the same rows always give the
// same questions whatever order the database returned them in.
function comparePieces(first, second) {
  if (first.slug < second.slug) {
    return -1;
  }
  if (first.slug > second.slug) {
    return 1;
  }
  if (first.name < second.name) {
    return -1;
  }
  return 1;
}

// Whether a piece's line can be a question: not too short or long, found on
// that piece only, and not naming the piece itself.
function isAnswerable(piece, lineCounts) {
  if (piece.flavour.length < 12 || piece.flavour.length > 300) {
    return false;
  }
  if (lineCounts.get(normalise(piece.flavour)) !== 1) {
    return false;
  }
  const baseName = normalise(piece.name.replace(/\s+x[a-z]{1,2}\d{3,5}$/i, ""));
  return !(baseName.length >= 4 && normalise(piece.flavour).includes(baseName));
}

// The questions for one game, from every piece of gear there is.
// Deterministic for a seed and a set of rows, so a pasted seed replays the
// same game for as long as the table stays the same. Null when the table
// cannot make a whole game yet.
export function buildContext(rows, seed, config) {
  const pieces = rows
    .map(config.pieceFromRow)
    .filter(Boolean)
    .sort(comparePieces);
  const randomNumbers = randomSource(hashString(`${seed.text}|${config.id}|${config.contextVersion}.${config.pointsVersion}`));

  // How common each word is across every line, so shared rare words count
  // for more than shared common ones. Whole numbers only.
  const flavourStems = new Map(
    pieces.map((piece) => {
      return [piece, stemsOf(piece.flavour)];
    }),
  );
  const nameStems = new Map(
    pieces.map((piece) => {
      return [piece, stemsOf(piece.name)];
    }),
  );
  const lineCountsOfStem = new Map();
  for (const stemList of flavourStems.values()) {
    for (const stem of stemList) {
      let seenBefore = lineCountsOfStem.get(stem);
      if (seenBefore === undefined) {
        seenBefore = 0;
      }
      lineCountsOfStem.set(stem, seenBefore + 1);
    }
  }
  function weightOfStem(stem) {
    let lineCount = lineCountsOfStem.get(stem);
    if (lineCount === undefined) {
      lineCount = 1;
    }
    return Math.floor(1000 / lineCount);
  }

  // A line seen on more than one piece cannot be answered, and a line that
  // names its own piece is no question.
  const lineCounts = new Map();
  for (const piece of pieces) {
    if (piece.flavour) {
      let seenBefore = lineCounts.get(normalise(piece.flavour));
      if (seenBefore === undefined) {
        seenBefore = 0;
      }
      lineCounts.set(normalise(piece.flavour), seenBefore + 1);
    }
  }
  const answerable = pieces.filter((piece) => {
    return isAnswerable(piece, lineCounts);
  });

  // How strongly another piece "sounds like" this line: a word of its name
  // in the line counts most, then words its own line shares with this one.
  // fromName is how much of the pull comes from its name.
  function lureOf(answer, other) {
    const lineStems = new Set(flavourStems.get(answer));
    let fromName = 0;
    for (const stem of nameStems.get(other)) {
      if (lineStems.has(stem)) {
        fromName += 3000 + weightOfStem(stem);
      }
    }
    let fromLine = 0;
    for (const stem of flavourStems.get(other)) {
      if (lineStems.has(stem)) {
        fromLine += weightOfStem(stem);
      }
    }
    let sameTypeBonus = 0;
    if (other.type && other.type === answer.type) {
      sameTypeBonus = 150;
    }
    return { fromName: fromName, total: fromName + Math.min(fromLine, 2000) + sameTypeBonus };
  }

  // Lines with a name trap first, then the rest, each lot in a random order.
  const shuffledPieces = shuffle(answerable, randomNumbers);
  const trapped = [];
  const plain = [];
  for (const piece of shuffledPieces) {
    const pieceFamily = family(piece.name);
    const hasTrap = pieces.some((other) => {
      return other !== piece && family(other.name) !== pieceFamily && lureOf(piece, other).fromName > 0;
    });
    if (hasTrap) {
      trapped.push(piece);
    } else {
      plain.push(piece);
    }
  }
  const trappedLimit = Math.ceil(QUESTIONS * 0.7);
  const chosen = [];
  const chosenFamilies = new Set();
  const candidates = [...trapped.slice(0, trappedLimit), ...plain, ...trapped.slice(trappedLimit)];
  for (const piece of candidates) {
    if (chosen.length >= QUESTIONS) {
      break;
    }
    if (chosenFamilies.has(family(piece.name))) {
      continue;
    }
    chosenFamilies.add(family(piece.name));
    chosen.push(piece);
  }
  if (chosen.length < QUESTIONS) {
    return null;
  }

  const questions = shuffle(chosen, randomNumbers).map((answer) => {
    const answerFamily = family(answer.name);
    const others = pieces
      .filter((other) => {
        return other !== answer && family(other.name) !== answerFamily;
      })
      .map((other) => {
        return { other: other, ...lureOf(answer, other) };
      })
      .sort((first, second) => {
        return second.total - first.total;
      });

    // Names: the strongest lures, one per family. A game can choose them
    // itself (config.pickDecoys), for example so that the decoys do not give
    // away the answer's class.
    let decoyPieces = null;
    let names;
    if (typeof config.pickDecoys === "function") {
      decoyPieces = config.pickDecoys(answer, others, randomNumbers);
      names = decoyPieces.map((decoy) => {
        return decoy.name;
      });
    } else {
      names = pickFrom(
        others,
        OPTIONS - 1,
        randomNumbers,
        (lure) => {
          return lure.other.name;
        },
        (lure, namesKept) => {
          return !namesKept.some((keptName) => {
            return family(keptName) === family(lure.other.name);
          });
        },
      );
    }

    // Pictures: the decoy names' own where they have one, then the closest
    // other lures, so the pictures tempt like the names do.
    let looks = null;
    if (answer.look) {
      const withPictures = others.filter((lure) => {
        return lure.other.look && lure.other.look !== answer.look;
      });
      const fromNames = withPictures.filter((lure) => {
        return names.includes(lure.other.name);
      });
      const rest = withPictures.filter((lure) => {
        return !names.includes(lure.other.name);
      });
      const extra = pickFrom(
        rest,
        OPTIONS - 1 - Math.min(fromNames.length, OPTIONS - 1),
        randomNumbers,
        (lure) => {
          return lure.other.look;
        },
        (lure, looksKept) => {
          return !looksKept.includes(lure.other.look);
        },
      );
      const fromNamePictures = fromNames.slice(0, OPTIONS - 1).map((lure) => {
        return lure.other.look;
      });
      looks = [answer.look, ...fromNamePictures, ...extra];
    }

    // The game's own parts (element and foundry, or class and slot).
    const extraOptions = config.drawExtraOptions(answer, randomNumbers, decoyPieces);

    const question = {};
    question.f = answer.flavour;
    question.n = [answer.name, ...names];
    if (looks && looks.length === OPTIONS) {
      question.l = looks;
    } else {
      question.l = null;
    }
    for (const extraPart of config.extraParts) {
      const options = extraOptions[extraPart.part];
      if (options && options.length === extraPart.optionCount) {
        question[extraPart.contextKey] = options;
      } else {
        question[extraPart.contextKey] = null;
      }
    }
    question.t = answer.tier;
    question.w = answer.type;
    question.s = answer.slug;
    question.g = answer.games;
    return question;
  });
  const hasShortNames = questions.some((question) => {
    return question.n.length !== OPTIONS;
  });
  if (hasShortNames) {
    return null;
  }
  return { v: config.contextVersion, p: config.pointsVersion, q: questions };
}

// ---------------------------------------------------------------------------
// The rules
// ---------------------------------------------------------------------------

// A list of options as the game keeps them: shuffled, with the index of the
// right one (the first of the list as it came).
//   o   the options in the order they are shown
//   k   the index of the right one in o
export function optionsOf(list, randomNumbers) {
  const indexes = list.map((value, index) => {
    return index;
  });
  const order = shuffle(indexes, randomNumbers);
  return {
    o: order.map((index) => {
      return list[index];
    }),
    k: order.indexOf(0),
  };
}

// Whether a stored value is a list of `count` short, non-empty texts.
function isListOfTexts(list, count) {
  if (!Array.isArray(list) || list.length !== count) {
    return false;
  }
  return list.every((text) => {
    return typeof text === "string" && text.length > 0 && text.length < 400;
  });
}

// Checks a question out of a context before the game trusts it. Returns the
// question, or null when it is damaged. `points` is the context's points
// version: a part newer than that cannot be in it.
export function readQuestion(raw, points, config) {
  if (!raw || typeof raw.f !== "string" || !raw.f || !isListOfTexts(raw.n, OPTIONS) || !TIERS.includes(raw.t)) {
    return null;
  }
  if (raw.l !== null && raw.l !== undefined) {
    if (!isListOfTexts(raw.l, OPTIONS)) {
      return null;
    }
    const hasBadPath = raw.l.some((path) => {
      return !isPictureReference(path);
    });
    if (hasBadPath) {
      return null;
    }
  }
  for (const extraPart of config.extraParts) {
    const stored = raw[extraPart.contextKey];
    if (stored === null || stored === undefined) {
      continue;
    }
    if (points < extraPart.firstPointsVersion || !isListOfTexts(stored, extraPart.optionCount)) {
      return null;
    }
    if (extraPart.allowedValues !== null) {
      const hasOtherValue = stored.some((value) => {
        return !extraPart.allowedValues.includes(value);
      });
      if (hasOtherValue) {
        return null;
      }
    }
  }
  return raw;
}

// The parts a question asks, in the order the page shows them.
export function partsOf(question, config) {
  return config.parts.filter((part) => {
    return question[part] !== null && question[part] !== undefined;
  });
}

// What a question's points table is: the weights it was set up with, or the
// game's current ones for a question made by hand.
function weightsOfQuestion(question, config) {
  if (question.weights !== null && question.weights !== undefined) {
    return question.weights;
  }
  return config.weights;
}

// What each part a question asks is worth out of 1000: { name: 350, ... }.
// A part that is not asked hands its share to the others.
export function worthOf(question, config) {
  const weights = weightsOfQuestion(question, config);
  const asked = partsOf(question, config);
  const available = asked.reduce((sum, part) => {
    return sum + weights[part];
  }, 0);
  return Object.fromEntries(
    asked.map((part) => {
      let worth = 0;
      if (available) {
        worth = Math.floor((weights[part] * 1000) / available);
      }
      return [part, worth];
    }),
  );
}

// What a locked answer earned, part by part: { parts: [{ part, pick, key,
// right, worth }], base }. right is null for a part left blank.
export function marking(question, picks, config) {
  const weights = weightsOfQuestion(question, config);
  const asked = partsOf(question, config);
  const available = asked.reduce((sum, part) => {
    return sum + weights[part];
  }, 0);
  const worth = worthOf(question, config);
  let earned = 0;
  const parts = asked.map((part) => {
    let pick = null;
    if (picks !== null && picks !== undefined && picks[part] !== null && picks[part] !== undefined) {
      pick = picks[part];
    }
    let right = null;
    if (pick !== null) {
      right = pick === question[part].k;
    }
    if (right) {
      earned += weights[part];
    }
    return { part: part, pick: pick, key: question[part].k, right: right, worth: worth[part] };
  });
  let base = 0;
  if (available) {
    base = Math.floor((earned * 1000) / available);
  }
  return { parts: parts, base: base };
}

// How many parts have a pick.
function pickCountOf(picks, config) {
  return config.parts.filter((part) => {
    return picks[part] !== null && picks[part] !== undefined;
  }).length;
}

// The picks of a fresh line: nothing chosen in any part.
function emptyPicksOf(config) {
  const picks = {};
  for (const part of config.parts) {
    picks[part] = null;
  }
  return picks;
}

// The games a stored question is in, keeping only "d1" and "d2".
function gamesOfRaw(raw) {
  if (!Array.isArray(raw.g)) {
    return [];
  }
  return raw.g.filter((game) => {
    return game === "d1" || game === "d2";
  });
}

// Builds one question as the game keeps it while playing, from a checked
// question of the context. The options are shuffled with the game's random
// numbers, always in the same order: name, look, extra parts.
function questionState(raw, weights, config, randomNumbers) {
  let type = null;
  if (typeof raw.w === "string") {
    type = raw.w;
  }
  let slug = null;
  if (typeof raw.s === "string") {
    slug = raw.s;
  }
  const answer = { name: raw.n[0], look: null };
  const state = {
    line: raw.f,
    type: type,
    slug: slug,
    games: gamesOfRaw(raw),
    weights: weights,
    answer: answer,
  };
  if (raw.l) {
    answer.look = raw.l[0];
  }
  state.name = optionsOf(raw.n, randomNumbers);
  if (raw.l) {
    state.look = optionsOf(raw.l, randomNumbers);
  } else {
    state.look = null;
  }
  for (const extraPart of config.extraParts) {
    const stored = raw[extraPart.contextKey];
    if (stored) {
      answer[extraPart.part] = stored[0];
      state[extraPart.part] = optionsOf(stored, randomNumbers);
    } else {
      answer[extraPart.part] = null;
      state[extraPart.part] = null;
    }
  }
  answer.rarity = raw.t;
  state.rarity = { o: TIERS.slice(), k: TIERS.indexOf(raw.t) };
  return state;
}

// The game definition (see js/games/index.js) for a config. Everything the
// rules need is in the definition's methods; nothing here touches the page.
export function makeFlavourGame(config) {
  return {
    id: config.id,
    code: config.code,
    title: config.title,
    blurb: config.blurb,
    art: config.art,
    rulesVersion: config.rulesVersion,
    turnTargetMilliseconds: config.turnTargetMilliseconds,
    minTurnMilliseconds: config.minTurnMilliseconds,

    // The starting state: every question of the context, with its options
    // shuffled. Contexts from before a part existed (no p) still set up, for
    // their replays, with the points they were played for.
    setup(seed, context, randomNumbers) {
      const hasNoQuestions = !context || context.v !== config.contextVersion || !Array.isArray(context.q) || !context.q.length;
      if (hasNoQuestions || context.q.length > 30) {
        throw new Error("This game's questions didn't load. Reload the page and try again.");
      }
      let points = context.p;
      if (points === null || points === undefined) {
        points = 1;
      }
      const isLegacy = config.legacyWeights !== null && points === 1;
      if (points !== config.pointsVersion && !isLegacy) {
        throw new Error("This game is newer than the version of the site you have open. Reload the page to update.");
      }
      let weights = config.weights;
      if (isLegacy) {
        weights = config.legacyWeights;
      }
      const questions = context.q.map((raw) => {
        const checked = readQuestion(raw, points, config);
        if (!checked) {
          throw new Error("Something's wrong with this game's questions. Try starting a new game.");
        }
        return questionState(checked, weights, config, randomNumbers);
      });
      return { questions, answers: [], picks: emptyPicksOf(config), open: true };
    },

    turnCount(state) {
      return state.questions.length;
    },
    currentTurn(state) {
      return state.answers.length;
    },
    isOver(state) {
      return state.answers.length >= state.questions.length;
    },
    isTurnOpen(state) {
      return state.open;
    },
    // Answers are shown once locked in, so taking one back would be a cheat.
    canUndo() {
      return false;
    },

    // Whether an action is allowed now: next (only once locked in), lock
    // (only with at least one pick) or pick (a part and an option or null).
    validAction(state, action) {
      if (!action || typeof action !== "object" || Array.isArray(action) || state.answers.length >= state.questions.length) {
        return false;
      }
      const question = state.questions[state.answers.length];
      if (action.next === true) {
        return !state.open && Object.keys(action).length === 1;
      }
      if (!state.open) {
        return false;
      }
      if (action.lock === true) {
        return Object.keys(action).length === 1 && pickCountOf(state.picks, config) > 0;
      }
      if (typeof action.pick === "string" && Object.keys(action).length === 2 && Object.hasOwn(action, "i")) {
        if (!config.parts.includes(action.pick) || !question[action.pick]) {
          return false;
        }
        return action.i === null || (Number.isInteger(action.i) && action.i >= 0 && action.i < question[action.pick].o.length);
      }
      return false;
    },

    apply(state, action) {
      if (action.next) {
        return { ...state, open: true, picks: emptyPicksOf(config) };
      }
      if (action.lock) {
        return { ...state, open: false, answers: [...state.answers, { ...state.picks }] };
      }
      return { ...state, picks: { ...state.picks, [action.pick]: action.i } };
    },

    turnOutcome(state, turnIndex) {
      if (!state.answers[turnIndex]) {
        return { base: 0 };
      }
      return { base: marking(state.questions[turnIndex], state.answers[turnIndex], config).base };
    },

    describeAction(action, state) {
      if (action.next) {
        return "went to the next line";
      }
      if (action.lock) {
        return `locked in ${pickCountOf(state.picks, config)} of ${partsOf(state.questions[state.answers.length], config).length}`;
      }
      const question = state.questions[state.answers.length];
      const label = config.labels[action.pick].toLowerCase();
      if (action.i === null) {
        return `cleared the ${label} pick`;
      }
      if (action.pick === "look") {
        return `picked picture ${action.i + 1}`;
      }
      return `${label}: ${question[action.pick].o[action.i]}`;
    },

    render(element, state, info) {
      let isReplay = false;
      if (info && info.replay) {
        isReplay = true;
      }
      element.innerHTML = boardHtml(state, { replay: isReplay }, config);
      showBoardPictures(element);
    },

    // Gives a context with every look picture reference passed through
    // `convert` (path to token and back, for the server's replies). Returns a
    // new context and never changes the one passed in; a damaged context comes
    // back as it is, for the rules to refuse later.
    mapPictures(context, convert) {
      if (context === null || typeof context !== "object" || !Array.isArray(context.q)) {
        return context;
      }
      const questions = context.q.map((question) => {
        if (question === null || typeof question !== "object" || !Array.isArray(question.l)) {
          return question;
        }
        const looks = question.l.map((reference) => {
          if (typeof reference !== "string") {
            return reference;
          }
          return convert(reference);
        });
        return { ...question, l: looks };
      });
      return { ...context, q: questions };
    },

    async serverContext(seed) {
      const context = buildContext(await config.loadServerRows(), seed, config);
      if (!context) {
        const { HttpError } = await import("../../api/_lib/http.js");
        throw new HttpError(503, config.noRowsErrorCode, config.notEnoughMessage);
      }
      return context;
    },

    async localContext(seed) {
      const rows = await config.loadLocalRows();
      if (!rows || !rows.length) {
        throw new Error(config.missingListMessage);
      }
      const context = buildContext(rows, seed, config);
      if (!context) {
        throw new Error(config.notEnoughMessage);
      }
      return context;
    },
  };
}

// ---------------------------------------------------------------------------
// Drawing (HTML text only: the play page wires it up, replays show it)
// ---------------------------------------------------------------------------

// Text made safe to put inside HTML. Null and undefined count as empty.
export function escapeText(value) {
  let safeValue = value;
  if (safeValue === null || safeValue === undefined) {
    safeValue = "";
  }
  const replacements = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(safeValue).replace(/[&<>"']/g, (character) => {
    return replacements[character];
  });
}

// Shows the pictures on a board that has just been drawn into `element`, and
// (once per element) makes a picture that will not load behave as it always
// has: a look option is marked broken so the player can see it is not their
// fault, and the reveal picture simply goes away. The pictures come through
// js/image-blob.js, so the page only ever holds blob: addresses.
export function showBoardPictures(element) {
  if (element.dataset.boardPictureErrors !== "listening") {
    element.dataset.boardPictureErrors = "listening";
    element.addEventListener("picture-error", (event) => {
      const picture = event.target;
      const optionButton = picture.closest(".ft-opt");
      if (optionButton !== null) {
        optionButton.classList.add("is-broken");
        return;
      }
      if (picture.classList.contains("ft-reveal-img")) {
        picture.remove();
      }
    });
  }
  showPictures(element);
}

// The question on show: the current one, or the last one once it is over.
export function shownIndex(state) {
  if (state.open) {
    return state.answers.length;
  }
  return Math.max(0, state.answers.length - 1);
}

// How an option button looks after the answer is locked in (right, wrong,
// the answer that was not picked) or before (chosen). Empty for none.
function optionStateOf(isMarked, isAnswer, isChosen) {
  if (isMarked) {
    if (isAnswer) {
      if (isChosen) {
        return "right";
      }
      return "answer";
    }
    if (isChosen) {
      return "wrong";
    }
    return "";
  }
  if (isChosen) {
    return "chosen";
  }
  return "";
}

// What a screen reader adds to an option's label once it is marked.
function optionStateNote(state) {
  if (state === "answer") {
    return ", the right answer";
  }
  if (state === "right") {
    return ", right";
  }
  if (state === "wrong") {
    return ", wrong";
  }
  return "";
}

// The tick or cross on a marked option.
function tickHtml(state) {
  if (state === "right" || state === "answer") {
    return `<span class="ft-tick" data-icon="check"></span>`;
  }
  if (state === "wrong") {
    return `<span class="ft-tick" data-icon="x"></span>`;
  }
  return "";
}

// The data attribute that colours an option button: the tier for rarity, and
// whatever an extra part's config names. Empty for the other parts.
function colourAttributeOf(part, value, config) {
  if (part === "rarity") {
    return ` data-tier="${escapeText(value)}"`;
  }
  for (const extraPart of config.extraParts) {
    if (extraPart.part === part && extraPart.colourAttribute !== null) {
      return ` ${extraPart.colourAttribute}="${escapeText(value.toLowerCase())}"`;
    }
  }
  return "";
}

// One option button of a part.
function optionHtml(question, part, optionIndex, picks, mark, isLive, config) {
  const options = question[part];
  const value = options.o[optionIndex];
  const isChosen = picks[part] === optionIndex;
  const state = optionStateOf(Boolean(mark), optionIndex === options.k, isChosen);
  let label = value;
  if (part === "look") {
    label = `Picture ${optionIndex + 1}`;
  }
  let inner = `<span>${escapeText(value)}</span>`;
  if (part === "look") {
    inner = `<img data-picture="${escapeText(value)}" alt="" decoding="async"><span class="ft-pic-no">${optionIndex + 1}</span>`;
  }
  let stateClass = "";
  if (state) {
    stateClass = ` is-${state}`;
  }
  let disabledAttribute = " disabled";
  if (isLive && !mark) {
    disabledAttribute = "";
  }
  const colour = colourAttributeOf(part, value, config);
  return `<button type="button" class="ft-opt ft-opt-${part}${stateClass}" role="radio" aria-checked="${isChosen}" aria-label="${escapeText(label)}${optionStateNote(state)}" data-part="${part}" data-i="${optionIndex}"${colour}${disabledAttribute}>${inner}${tickHtml(state)}</button>`;
}

// The badge beside a part's name: what it can earn before the answer is
// locked in, and what it earned after.
function partStatusHtml(result, isMarked, worth) {
  if (!isMarked) {
    return `<span class="ft-worth">up to +${worth}</span>`;
  }
  if (result.right === true) {
    return `<span class="badge ok">+${result.worth}</span>`;
  }
  if (result.right === false) {
    return `<span class="badge error">Wrong, +0</span>`;
  }
  return `<span class="badge">Skipped</span>`;
}

// One part of the board: its name, what it is worth and its options.
function partHtml(question, part, lineIndex, picks, mark, isLive, worth, config) {
  let result = null;
  if (mark) {
    result = mark.parts.find((markedPart) => {
      return markedPart.part === part;
    });
  }
  const labelId = `ft-${part}-${lineIndex}`;
  const items = question[part].o
    .map((value, optionIndex) => {
      return optionHtml(question, part, optionIndex, picks, mark, isLive, config);
    })
    .join("");
  const status = partStatusHtml(result, Boolean(mark), worth);
  return `
    <fieldset class="ft-part ft-part-${part}" role="radiogroup" aria-labelledby="${labelId}">
      <legend class="ft-part-head"><span class="field-label" id="${labelId}">${config.labels[part]}</span>${status}</legend>
      <div class="ft-opts">${items}</div>
    </fieldset>`;
}

// The panel shown once a line is locked in: the piece, what it is and the
// score for the line.
function revealHtml(question, mark, config) {
  let picture = "";
  if (question.answer.look) {
    picture = `<img class="ft-reveal-img" data-picture="${escapeText(question.answer.look)}" alt="${escapeText(question.answer.name)}" decoding="async">`;
  }
  const gamesText = question.games
    .map((game) => {
      return game.toUpperCase();
    })
    .join(" and ");
  const meta = [...config.revealMeta(question), gamesText]
    .filter(Boolean)
    .map(escapeText)
    .join(" · ");
  return `
      <section class="ft-reveal panel" data-tier="${escapeText(question.answer.rarity)}" aria-live="polite">
        ${picture}
        <div class="ft-reveal-body">
          <p class="section-label">It was</p>
          <h3 class="ft-reveal-name">${escapeText(question.answer.name)}</h3>
          <p class="ft-reveal-meta">${meta}</p>
          <p class="ft-reveal-score"><strong>${mark.base}</strong> out of 1,000 for this line, before the speed bonus.</p>
        </div>
      </section>`;
}

// The whole board for a state. In a replay nothing can be pressed.
export function boardHtml(state, { replay = false } = {}, config) {
  const lineIndex = shownIndex(state);
  const question = state.questions[lineIndex];
  const isLocked = !state.open;
  let picks = state.picks;
  if (isLocked) {
    picks = state.answers[lineIndex];
  }
  let mark = null;
  if (isLocked) {
    mark = marking(question, picks, config);
  }
  const asked = partsOf(question, config);
  const worth = worthOf(question, config);
  // A question from before a part existed never had one to miss.
  const missing = config.parts.filter((part) => {
    let isFree = false;
    if (question.weights !== null && question.weights !== undefined && question.weights[part] === 0) {
      isFree = true;
    }
    return !question[part] && !isFree;
  });

  const parts = asked
    .map((part) => {
      return partHtml(question, part, lineIndex, picks, mark, !replay, worth[part], config);
    })
    .join("");

  let notAsked = "";
  if (missing.length) {
    const notes = missing
      .map((part) => {
        return config.notAskedNotes[part];
      })
      .join(" ");
    notAsked = `<p class="ft-skip muted">${notes}</p>`;
  }

  let reveal = "";
  if (isLocked) {
    reveal = revealHtml(question, mark, config);
  }

  let lockedClass = "";
  if (isLocked) {
    lockedClass = " is-locked";
  }
  let pickedCount = "";
  if (!replay) {
    pickedCount = `<span class="ft-picked">${pickCountOf(picks, config)} of ${asked.length} picked</span>`;
  }

  return `
    <div class="ft-board${lockedClass}">
      <p class="ft-count"><span>Line ${lineIndex + 1} of ${state.questions.length}</span>${pickedCount}</p>
      <blockquote class="ft-line"><p>${escapeText(question.line)}</p></blockquote>
      ${reveal}
      <div class="ft-parts">${parts}</div>
      ${notAsked}
    </div>`;
}
