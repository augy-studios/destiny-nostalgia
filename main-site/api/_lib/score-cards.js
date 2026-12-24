// What the picture of a shared score says, game by game. Each game puts its
// own numbers and its own chart on its card (score-picture.js draws them):
//
//   Flavour Text   every answer of every line, right or wrong
//   Soundtrack     how each track went, and how many of each answer were right
//   Close Up       how far out each picture was when it was found
//   Timeline       how early or late every guess was
//   Destinillion   the ship's way along the route, and every flight
//   Oracles        the oracles shot in each wave
//   Verity         how every round went
//   Macrocosm      how every round went, and how many triangles were put right
//   The Vault      the same
//   Solve the Riddle   how every beam went
//   Hexahedron     how every side went, and the hits on the Centurions
//   Shuro Chi      how every floor went
//   Warpriest      the same
//   Iatros         how every round went, the white cubes held and the fours missed
//   Reestablish Power   how every circuit went
//   Fishing        the fish of one trip
//
// A card is { title, big, line, chart, boxes }: the game's name, the large
// number, the words under it, the chart ({ kind, ... }) and the boxes along
// the bottom ({ label, value, of }, `of` optional).
//
// A card never gives an answer away: no weapon, song, date or prompt is on it,
// since a friend may play the same seed. The score, time and points are always
// the ones kept with the game, never worked out again, because the rules may
// have changed since it was played.

import { FISH, RARITIES } from "../../js/fishing/fish-data.js";
import { tripFishCount, tripPlaceText, tripTimeText } from "../../js/fishing/trip.js";
import { POINTS as CLOSE_UP_POINTS, ZOOMS } from "../../js/games/close-up.js";
import { RARITY_TIERS } from "../../js/games/destinillion.js";
import { DISTANCE_UNIT, STOPS, stopIndexForDistance } from "../../js/games/destinillion-route.js";
import { armourConfig, marking as armourMarking } from "../../js/games/flavour-text-armour.js";
import { marking as weaponsMarking, weaponsConfig } from "../../js/games/flavour-text.js";
import { WAVE_SIZES, correctShotTimes } from "../../js/games/oracles.js";
import { marking as trackMarking } from "../../js/games/soundtrack.js";
import { judgement, placedValue } from "../../js/games/timeline.js";

const FULL_BASE = 1000;

// "5:21" for a number of milliseconds.
export function clockText(milliseconds) {
  const seconds = Math.max(0, Math.round(milliseconds / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

// A whole number with thousands separators.
function thousands(number) {
  return Math.round(number).toLocaleString("en-GB");
}

// How many items of a list pass a test.
function countOf(list, test) {
  return list.filter(test).length;
}

// The base points of every turn, as they were kept.
function basesOf(summary) {
  return summary.breakdown.turns.map((turn) => {
    return turn.base;
  });
}

// "10 lines in 5:21": the words under a score.
function scoreLine(summary, turnCount, turnName) {
  let turns = `${turnCount} ${turnName}s`;
  if (turnCount === 1) {
    turns = `1 ${turnName}`;
  }
  return `points, ${turns} in ${clockText(summary.breakdown.durationMs)}`;
}

// The box with the usual time a turn took.
function paceBox(summary, turnCount, turnName) {
  const seconds = summary.breakdown.durationMs / Math.max(1, turnCount) / 1000;
  return { label: `Time per ${turnName}`, value: `${seconds.toFixed(1)} s` };
}

// Flavour Text: a grid with a row for every kind of answer and a column for
// every line. A mark is true, false, "blank" (left empty) or null (not asked).
function flavourCard(summary, state, config, marking) {
  const rows = config.parts.map((part) => {
    return { part: part, label: config.labels[part], marks: [], right: 0, asked: 0 };
  });
  state.questions.forEach((question, turnIndex) => {
    const parts = marking(question, state.answers[turnIndex]).parts;
    for (const row of rows) {
      const found = parts.find((part) => {
        return part.part === row.part;
      });
      let mark = null;
      if (found !== undefined) {
        row.asked += 1;
        mark = "blank";
        if (found.right !== null && found.right !== undefined) {
          mark = found.right;
        }
        if (mark === true) {
          row.right += 1;
        }
      }
      row.marks.push(mark);
    }
  });
  const askedRows = rows.filter((row) => {
    return row.asked > 0;
  });
  let right = 0;
  let asked = 0;
  for (const row of askedRows) {
    right += row.right;
    asked += row.asked;
  }
  const bases = basesOf(summary);
  const perfect = countOf(bases, (base) => {
    return base >= FULL_BASE;
  });
  return {
    line: scoreLine(summary, bases.length, "line"),
    chart: { kind: "grid", rows: askedRows },
    boxes: [
      { label: "Answers right", value: thousands(right), of: asked },
      { label: "Perfect lines", value: String(perfect), of: bases.length },
      paceBox(summary, bases.length, "line"),
    ],
  };
}

// The Soundtrack answers a card counts, in the order it shows them.
const TRACK_PARTS = [
  ["song", "Song title"],
  ["game", "Game"],
  ["release", "Album"],
  ["year", "Year"],
  ["places", "Where"],
  ["composers", "Composers"],
];

// Soundtrack: a bar for every track, like an equaliser, and a box for every
// kind of answer. The composers and places are counted one by one, as a track
// can have several.
function soundtrackCard(summary, state) {
  const counts = {};
  state.questions.forEach((question, turnIndex) => {
    for (const part of trackMarking(question, state.answers[turnIndex]).parts) {
      if (counts[part.part] === undefined) {
        counts[part.part] = { right: 0, total: 0 };
      }
      const count = counts[part.part];
      if (part.total !== undefined) {
        count.right += Number(part.right);
        count.total += part.total;
      } else {
        count.right += Number(part.right === true);
        count.total += 1;
      }
    }
  });
  const boxes = [];
  for (const [part, label] of TRACK_PARTS) {
    if (counts[part] !== undefined) {
      boxes.push({ label, value: String(counts[part].right), of: counts[part].total });
    }
  }
  const bases = basesOf(summary);
  return { line: scoreLine(summary, bases.length, "track"), chart: { kind: "bars", bases }, boxes };
}

// Close Up: for every picture, the zoom it was found at (its index in ZOOMS),
// or null when it was missed or given up.
function closeUpCard(summary, state) {
  const found = state.results.map((result) => {
    if (result.solved) {
      return result.guesses.length - 1;
    }
    return null;
  });
  let guessCount = 0;
  for (const result of state.results) {
    guessCount += result.guesses.length;
  }
  const foundCount = countOf(found, (level) => {
    return level !== null;
  });
  const firstLookCount = countOf(found, (level) => {
    return level === 0;
  });
  return {
    line: scoreLine(summary, found.length, "picture"),
    chart: {
      kind: "zooms",
      labels: ZOOMS.slice(0, CLOSE_UP_POINTS.length).map((zoom) => {
        return `${zoom}\u00d7`;
      }),
      found,
    },
    boxes: [
      { label: "Weapons found", value: String(foundCount), of: found.length },
      { label: "On the first look", value: String(firstLookCount) },
      { label: "Guesses used", value: String(guessCount) },
      paceBox(summary, found.length, "picture"),
    ],
  };
}

// Timeline: how far off every guess was, from -1 (so early it earned nothing)
// through 0 (exactly right) to 1 (so late it earned nothing).
function timelineCard(summary, state) {
  const guesses = state.questions.map((question, turnIndex) => {
    const value = placedValue(question, state.results[turnIndex]);
    const verdict = judgement(question, value);
    const off = value - question.answer;
    return { offset: Math.sign(off) * (1 - verdict.points / FULL_BASE), points: verdict.points, off: Math.abs(off), text: verdict.text };
  });
  // The closest and furthest go by points first: a lore guess counts in
  // events and a dated one in days, so their distances can't be compared.
  const ordered = guesses.slice().sort((first, second) => {
    return second.points - first.points || first.off - second.off;
  });
  const spotOn = countOf(guesses, (guess) => {
    return guess.points >= FULL_BASE;
  });
  return {
    line: scoreLine(summary, guesses.length, "question"),
    chart: { kind: "offsets", guesses },
    boxes: [
      { label: "Full marks", value: String(spotOn), of: guesses.length },
      { label: "Closest guess", value: capitalised(ordered[0].text) },
      { label: "Furthest off", value: capitalised(ordered[ordered.length - 1].text) },
    ],
  };
}

// Text with its first letter made a capital.
function capitalised(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// "22 December 2026" for a day "2026-12-22".
function longDay(day) {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

// Destinillion: only the public half of the flight log is read (how far each
// prompt flew and its tier), so a Daily's card is safe before its reset.
function flightCard(summary) {
  const longestTierDistance = Math.max(...RARITY_TIERS.map((tier) => {
    return tier.highBase;
  }));
  const flights = summary.turns.map((turn) => {
    return { isRight: turn.isRight, isBonus: turn.isBonus, tier: turn.tier, distance: turn.distance };
  });
  let longest = 0;
  for (const flight of flights) {
    longest = Math.max(longest, flight.distance);
  }
  const reached = stopIndexForDistance(summary.score);
  let line = `${DISTANCE_UNIT} flown`;
  if (summary.mode === "d" && summary.checked === true && summary.day) {
    line = `${DISTANCE_UNIT}, Daily for ${longDay(summary.day)}`;
  }
  return {
    line,
    chart: { kind: "route", stopCount: STOPS.length, reached, stopName: STOPS[reached].title, flights, longestTierDistance: Math.max(longestTierDistance, longest) },
    boxes: [
      { label: "Made it to", value: STOPS[reached].title },
      { label: "Prompts answered", value: String(countOf(flights, (flight) => { return flight.isRight; })), of: flights.length },
      { label: "Longest flight", value: `+${thousands(longest)}` },
    ],
  };
}

// Oracles: how many of each wave's oracles were shot.
function oraclesCard(summary, game) {
  const state = game.state;
  let clearedCount = 0;
  let shotCount = 0;
  let oracleCount = 0;
  const waves = WAVE_SIZES.map((size, wave) => {
    let shot = 0;
    let isMissed = false;
    if (state.cleared[wave]) {
      shot = size;
      clearedCount += 1;
    } else if (wave === state.wave) {
      shot = Math.min(size, state.hits);
      isMissed = true;
    }
    shotCount += shot;
    oracleCount += size;
    return { size, shot, isMissed };
  });
  const boxes = [
    { label: "Waves cleared", value: String(clearedCount), of: WAVE_SIZES.length },
    { label: "Oracles shot", value: String(shotCount), of: oracleCount },
  ];
  const times = correctShotTimes(game.log, game.path);
  if (times.length > 0) {
    boxes.push({ label: "Fastest shot", value: `${(Math.min(...times) / 1000).toFixed(2)} s` });
  }
  if (state.mode !== "ranked") {
    boxes.push({ label: "Marked for Negation", value: String(state.marks) });
  }
  return { line: `points in ${clockText(summary.breakdown.durationMs)}`, chart: { kind: "waves", waves }, boxes };
}

// Verity: how every round ended, its points and its time.
function verityCard(summary, state, turnName) {
  const rounds = summary.breakdown.turns.map((turn, round) => {
    const result = state.results[round];
    let outcome = "Not played";
    if (result !== null && result !== undefined) {
      outcome = "Team wiped";
      if (result.o === "won") {
        outcome = "Cleared";
      } else if (result.o === "short") {
        // Crypt Security: the time ran out, but the run went on.
        outcome = "Shields came back";
      }
    }
    return { outcome, isCleared: outcome === "Cleared", base: turn.base, milliseconds: turn.ms };
  });
  const cleared = rounds.filter((round) => {
    return round.isCleared;
  });
  const boxes = [{ label: `${capitalised(turnName)}s cleared`, value: String(cleared.length), of: rounds.length }];
  if (cleared.length > 0) {
    const best = Math.max(...cleared.map((round) => {
      return round.base;
    }));
    const quickest = Math.min(...cleared.map((round) => {
      return round.milliseconds;
    }));
    boxes.push({ label: `Best ${turnName}`, value: thousands(best), of: thousands(FULL_BASE) });
    boxes.push({ label: `Quickest ${turnName}`, value: clockText(quickest) });
  }
  return { line: scoreLine(summary, rounds.length, turnName), chart: { kind: "rounds", rounds, turnName: capitalised(turnName) }, boxes };
}

// Macrocosm: how every round ended, its points and its time, how many triangles were put
// right and how quick the quickest round was in which the planets lined up.
function macrocosmCard(summary, state, turnName) {
  let orderedCount = 0;
  const rounds = summary.breakdown.turns.map((turn, round) => {
    const result = state.results[round];
    let outcome = "Not played";
    let isCleared = false;
    if (result !== null && result !== undefined) {
      orderedCount += result.pairs * 2;
      outcome = "Wiped";
      if (result.outcome === "won") {
        outcome = "Cleared";
        isCleared = true;
      }
    }
    return { outcome, isCleared, base: turn.base, milliseconds: turn.ms };
  });
  const cleared = rounds.filter((round) => {
    return round.isCleared;
  });
  const boxes = [
    { label: "Triangles put right", value: String(orderedCount), of: rounds.length * 4 },
    { label: "Planets lined up", value: String(cleared.length), of: rounds.length },
  ];
  if (cleared.length > 0) {
    const quickest = Math.min(...cleared.map((round) => {
      return round.milliseconds;
    }));
    boxes.push({ label: `Quickest ${turnName}`, value: clockText(quickest) });
  }
  return { line: scoreLine(summary, rounds.length, turnName), chart: { kind: "rounds", rounds, turnName: capitalised(turnName) }, boxes };
}

// Solve the Riddle: a bar for every beam's points. Six rows of words would run into each
// other, so how the beams went is in the boxes.
function solveTheRiddleCard(summary, state, turnName) {
  const bases = summary.breakdown.turns.map((turn) => {
    return turn.base;
  });
  let rightCount = 0;
  let wrongs = 0;
  let slips = 0;
  for (const result of state.results) {
    if (result !== null) {
      wrongs += result.wrongs;
      slips += result.slips;
      if (result.outcome === "won") {
        rightCount += 1;
      }
    }
  }
  return {
    line: scoreLine(summary, bases.length, turnName),
    chart: { kind: "bars", bases },
    boxes: [
      { label: "Right wheels", value: String(rightCount), of: state.results.length },
      { label: "Wrong wheels", value: String(wrongs) },
      { label: "Slip-ups", value: String(slips) },
    ],
  };
}

// Hexahedron: a bar for every side's points, with the Centurions last. Seven rows
// of words would run into each other, so how the sides went is in the boxes.
function hexahedronCard(summary, state, turnName) {
  const lastRound = state.results.length - 1;
  const bases = summary.breakdown.turns.map((turn) => {
    return turn.base;
  });
  let slips = 0;
  let litCount = 0;
  state.results.forEach((result, round) => {
    if (result === null) {
      return;
    }
    slips += result.slips;
    if (round < lastRound && result.outcome === "won") {
      litCount += 1;
    }
  });
  const boxes = [{ label: "Sides lit", value: String(litCount), of: lastRound }];
  const last = state.results[lastRound];
  if (last !== null) {
    boxes.push({ label: "Hits on the Centurions", value: String(last.hits), of: last.mostHits });
  }
  boxes.push({ label: "Slip-ups", value: String(slips) });
  return { line: scoreLine(summary, bases.length, turnName), chart: { kind: "bars", bases }, boxes };
}

// Shuro Chi: how every floor ended, and her health bars, the wall pictures and the slips.
function shuroChiCard(summary, state, turnName) {
  let bars = 0;
  let pictures = 0;
  let slips = 0;
  const rounds = summary.breakdown.turns.map((turn, round) => {
    const result = state.results[round];
    let outcome = "Not played";
    if (result !== null && result !== undefined) {
      bars += result.bars;
      pictures += result.pictures;
      slips += result.slips;
      outcome = "Wiped";
      if (result.outcome === "won") {
        outcome = "Cleared";
      }
    }
    return { outcome, isCleared: outcome === "Cleared", base: turn.base, milliseconds: turn.ms };
  });
  return {
    line: scoreLine(summary, rounds.length, turnName),
    chart: { kind: "rounds", rounds, turnName: capitalised(turnName) },
    boxes: [
      { label: "Health bars", value: String(bars), of: 6 },
      { label: "Pictures", value: String(pictures), of: 6 },
      { label: "Slips", value: String(slips) },
    ],
  };
}

// Iatros: how every round went, the white cubes held, the fours missed and whether he fell.
function iatrosCard(summary, state, turnName) {
  let cubes = 0;
  let misses = 0;
  const rounds = summary.breakdown.turns.map((turn, round) => {
    const result = state.results[round];
    let outcome = "Not played";
    if (result !== null && result !== undefined) {
      cubes += result.cubes;
      misses += result.misses;
      outcome = "Out of time";
      if (result.outcome === "won") {
        outcome = "Opened up";
      }
    }
    return { outcome, isCleared: outcome === "Opened up", base: turn.base, milliseconds: turn.ms };
  });
  let ending = "Got away";
  if (state.health === 0) {
    ending = "Down";
  }
  return {
    line: scoreLine(summary, rounds.length, turnName),
    chart: { kind: "rounds", rounds, turnName: capitalised(turnName) },
    boxes: [
      { label: "Iatros", value: ending },
      { label: "White cubes", value: String(cubes), of: rounds.length * 3 },
      { label: "Missed fours", value: String(misses) },
    ],
  };
}

// Reestablish Power: a bar for every circuit's points, in the order they were done.
function reestablishPowerCard(summary, state, turnName) {
  const bases = summary.breakdown.turns.map((turn) => {
    return turn.base;
  });
  let litCount = 0;
  let oneChargeCount = 0;
  let wrongs = 0;
  for (const result of state.results) {
    if (result !== null) {
      wrongs += result.wrongs;
      if (result.outcome === "won") {
        litCount += 1;
      }
      if (result.isInOneGo) {
        oneChargeCount += 1;
      }
    }
  }
  return {
    line: scoreLine(summary, bases.length, turnName),
    chart: { kind: "bars", bases },
    boxes: [
      { label: "Circuits lit", value: String(litCount), of: state.results.length },
      { label: "On one charge", value: String(oneChargeCount) },
      { label: "Shot too early", value: String(wrongs) },
    ],
  };
}

// The card of a kept score. game is the finished game played through again,
// as { state, path, log }, or null for a Destinillion flight, whose log is all
// in its summary. Null for a game no card is made for.
export function scoreCard(definition, summary, game) {
  let baseId = definition.id;
  if (definition.variantOf) {
    baseId = definition.variantOf;
  }
  let card = null;
  if (summary.kind === "flight") {
    card = flightCard(summary);
  } else if (baseId === "flavour-text") {
    card = flavourCard(summary, game.state, weaponsConfig, weaponsMarking);
  } else if (baseId === "flavour-text-armour") {
    card = flavourCard(summary, game.state, armourConfig, armourMarking);
  } else if (baseId === "soundtrack") {
    card = soundtrackCard(summary, game.state);
  } else if (baseId === "close-up") {
    card = closeUpCard(summary, game.state);
  } else if (baseId === "timeline") {
    card = timelineCard(summary, game.state);
  } else if (baseId === "oracles") {
    card = oraclesCard(summary, game);
  } else if (baseId === "verity" || baseId === "the-vault") {
    // The Vault's results have the same outcome and base points as Verity's.
    card = verityCard(summary, game.state, definition.turnName);
  } else if (baseId === "macrocosm") {
    card = macrocosmCard(summary, game.state, definition.turnName);
  } else if (baseId === "crypt-security") {
    card = verityCard(summary, game.state, definition.turnName);
  } else if (baseId === "solve-the-riddle") {
    card = solveTheRiddleCard(summary, game.state, definition.turnName);
  } else if (baseId === "hexahedron") {
    card = hexahedronCard(summary, game.state, definition.turnName);
  } else if (baseId === "shuro-chi") {
    card = shuroChiCard(summary, game.state, definition.turnName);
  } else if (baseId === "warpriest") {
    // Its results have the same outcome and base points as Verity's.
    card = verityCard(summary, game.state, definition.turnName);
  } else if (baseId === "iatros") {
    card = iatrosCard(summary, game.state, definition.turnName);
  } else if (baseId === "reestablish-power") {
    card = reestablishPowerCard(summary, game.state, definition.turnName);
  }
  if (card === null) {
    return null;
  }
  return { title: definition.title, big: thousands(summary.score), ...card };
}

// The most kinds of fish a card lists.
const MOST_FISH_ROWS = 6;

// The card of a fishing trip (js/fishing/trip.js readTrip).
export function tripCard(trip) {
  const rarityIds = RARITIES.map((rarity) => {
    return rarity.id;
  });
  const kinds = trip.fish.map((caught) => {
    const fish = FISH.find((entry) => {
      return entry.id === caught.id;
    });
    const rank = rarityIds.indexOf(fish.rarity);
    return { id: fish.id, name: fish.name, colour: RARITIES[rank].glow, rank, count: caught.count, heaviestKilograms: caught.heaviestKilograms };
  });
  // The rarest first, then the ones caught most.
  kinds.sort((first, second) => {
    return second.rank - first.rank || second.count - first.count || second.heaviestKilograms - first.heaviestKilograms;
  });
  let shownCount = kinds.length;
  if (kinds.length > MOST_FISH_ROWS) {
    shownCount = MOST_FISH_ROWS - 1;
  }
  const heaviest = Math.max(...kinds.map((kind) => {
    return kind.heaviestKilograms;
  }));
  const fishCount = tripFishCount(trip);
  return {
    title: "Fishing",
    big: thousands(fishCount),
    line: `fish caught in ${tripTimeText(trip.milliseconds)}`,
    chart: { kind: "fish", kinds: kinds.slice(0, shownCount), hiddenCount: kinds.length - shownCount },
    boxes: [
      { label: "Fished at", value: tripPlaceText(trip) },
      { label: "Kinds of fish", value: String(kinds.length) },
      { label: "Heaviest", value: `${heaviest.toFixed(1)} kg` },
      { label: "Perfect Catches", value: String(trip.perfectCount), of: fishCount },
    ],
  };
}
