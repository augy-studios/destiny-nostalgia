// The heart of Crypt Security (Deep Stone Crypt's first encounter): how a game
// is set up from its seed, what the state holds, and everything that can happen
// in it. crypt-security-rules.js (time and move checks), crypt-security-bots.js
// and crypt-security-view.js (what one player may see) are built on this file.
// Everything here is pure: no DOM, no clock, no Math.random. Time only ever
// comes in as a number of milliseconds since the game began.
//
// FROM THE RAID: ten keypads in the basement, five per side, two glowing on each;
// only the Scanner sees the glow, only the Operator can shoot the keypads; a wrong
// one sets the basement on fire; about a minute down there; a guardian and a
// terminal hold one augment each; Sentinel Servitors shut the terminals; the open
// fuse is read off the lights below by whoever has the Scanner there; too much on
// a wrong fuse wipes the team; the Operator upstairs lets the runner out.
// OUR OWN CHOICES (never call these raid facts): a team of three, cycles that shut
// one, two and three fuses, every exact number of milliseconds and hits below,
// the basement terminal keeping the Scanner back until the keypads are done, an
// augment going to a free terminal when the one in front of you is full, and
// one person moving between all three places when they play alone, and a bot
// standing in for a person in a team who has something to do and does nothing.
//
// PLACES     0 the basement runner (upstairs at the red door until they go in),
//            1 the dark room, 2 the light room
// KEYPADS    0 to 4 are D1 to D5 (dark side), 5 to 9 are L1 to L5 (light side)
// FUSES      0 to 2 are the dark room's left, middle and right as you face them
//            from the dark room, 3 to 5 the light room's, faced from the light room
// AUGMENTS   "o" Operator (red), "s" Scanner (yellow)
//
// THE STATE (a plain object; clone it before changing it)
//   fixed      never changes: names, botSeed, humanCount, fuseOrder and, for each
//              cycle, { glows: the 4 right keypads, vandalSide, servitors: [{ side, phase, after }] }
//   humans     the guardians (0 to 2) played by people
//   t          the last time the state was brought up to
//   phase      "intro" | "scan" | "fuses" | "escape" | "break" | "done"
//   round      the cycle, 0 to 2 (3 once the game is done)
//   results    per cycle null | { o: "won"|"short"|"wipe", b: base 0..1000, r: reason,
//              l: how many windows the Scanner looked through, w: wrong keypads }
//   lastMoveAt per guardian, the time of their last move (or null)
//   at         the place a person playing alone is in
//   shutCount  fuses shut so far, in the order fixed.fuseOrder opens them
//   botAt, botSteps  per guardian: when the bot's next step is due, steps taken
//   isAway     per guardian: a person who left something undone for too long (see awayAt in
//              startCycle). A bot stands in for them until they make a move
//   breakEndsAt      when the next cycle begins, or null
//   cycle      null before the first "go", otherwise the cycle in play (see startCycle)

import { hashString, randomInteger, shuffle } from "../engine/seed.js";
import { BOT_NAMES } from "./verity-looks.js";

export const BASEMENT = 0;
export const DARK = 1;
export const LIGHT = 2;
export const PLACE_COUNT = 3;
export const PLACE_NAMES = ["Basement", "Dark room", "Light room"];

export const PANEL_NAMES = ["D1", "D2", "D3", "D4", "D5", "L1", "L2", "L3", "L4", "L5"];
export const FUSE_NAMES = ["Dark left", "Dark middle", "Dark right", "Light left", "Light middle", "Light right"];
export const FUSE_COUNT = 6;
// The keypads seen through each of a room's four floor windows. One window in
// each room shows two, as on the raid's top floor.
export const WINDOW_PANELS = {
  1: [[0], [1], [2], [3, 4]],
  2: [[5], [6], [7], [8, 9]],
};
export const WINDOW_COUNT = 4;

export const ROUND_COUNT = 3;
// How many fuses must be shut by the end of each cycle: 1, then 2 more, then the last 3.
export const FUSE_GOALS = [1, 3, 6];
// How long the team has from the start of a cycle to get the shields down.
export const SHIELD_MILLISECONDS = [180000, 165000, 150000];
// How long the runner has in the basement before it burns.
export const BASEMENT_MILLISECONDS = [60000, 50000, 40000];
// How long the shields stay down.
export const WINDOW_MILLISECONDS = 60000;
// How long the team has to let the runner out afterwards.
export const ESCAPE_MILLISECONDS = 25000;
export const BREAK_MILLISECONDS = 4000;
// A wrong keypad starts a fire that leaves this long; each wrong one after it takes more off.
export const FIRE_MILLISECONDS = 20000;
export const FIRE_STEP_MILLISECONDS = 5000;

export const MOVE_MILLISECONDS = 900;
export const LOOK_MILLISECONDS = 900;
export const SHOT_GAP_MILLISECONDS = 250;
export const MIN_ACTION_GAP_MILLISECONDS = 60;
export const FUSE_HITS = 8;
export const WRONG_FUSE_LIMIT = 3;
// After a shot on a wrong fuse, that fuse takes no more for this long. Without it, holding
// the button down (or a slow connection in co-op) would end the run in half a second.
export const WRONG_FUSE_PAUSE_MILLISECONDS = 1200;
export const VANDAL_HITS = 3;
export const SERVITOR_HITS = 8;

export const WRONG_PANEL_COST = 150;
export const WRONG_FUSE_COST = 100;
export const CLEARED_FLOOR = 250;

export const BOT_STEP = 1600;
export const BOT_STEP_RANGE = 900;
export const BOT_SHOT_STEP = 350;
export const BOT_SHOT_RANGE = 200;

// How long somebody in a team may leave their job undone before a bot stands in for them:
// while the keypads are found and shot, and when the whole team is waiting in a hurry.
export const AWAY_MILLISECONDS = 25000;
export const AWAY_RUSH_MILLISECONDS = 10000;

export const MAX_ACTION_TIME_MILLISECONDS = 7200000;
export const MAX_CALLS = 20;

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

// True for a whole number from 0 up to (not including) the limit.
export function isIndex(value, limit) {
  return Number.isInteger(value) && value >= 0 && value < limit;
}

// A copy of the state's changing parts; the fixed part is shared, not copied.
export function cloneState(state) {
  const { fixed, ...changing } = state;
  const copy = JSON.parse(JSON.stringify(changing));
  copy.fixed = fixed;
  return copy;
}

// True while a cycle is being played (not in the intro, a break or at the end).
export function isLive(state) {
  return state.phase === "scan" || state.phase === "fuses" || state.phase === "escape";
}

// True when one person plays the whole team and moves between the three places.
export function isSolo(state) {
  return state.fixed.humanCount === 1;
}

// The drawn data of the cycle in play (the last one once the game is over).
export function cycleData(state) {
  return state.fixed.cycles[Math.min(state.round, ROUND_COUNT - 1)];
}

// Where a guardian is. A team swaps jobs every cycle, so everybody gets a go in the basement.
export function placeOf(state, guardian) {
  if (isSolo(state)) {
    return state.at;
  }
  return (guardian + Math.min(state.round, ROUND_COUNT - 1)) % PLACE_COUNT;
}

// Which guardian is in a place.
export function guardianAt(state, place) {
  if (isSolo(state)) {
    return 0;
  }
  return (place + PLACE_COUNT - Math.min(state.round, ROUND_COUNT - 1)) % PLACE_COUNT;
}

// True when the guardian is played by a bot. Alone, there are no bots.
export function isBot(state, guardian) {
  return !isSolo(state) && !state.humans.includes(guardian);
}

// True when a bot makes this guardian's moves: a bot of its own, or one standing in for
// somebody who is away.
export function isPlayedByBot(state, guardian) {
  return isBot(state, guardian) || state.isAway[guardian];
}

// The room (1 or 2) a keypad is under, or a fuse faces.
export function sideOfPanel(panel) {
  if (panel < 5) {
    return DARK;
  }
  return LIGHT;
}

export function sideOfFuse(fuse) {
  if (fuse < 3) {
    return DARK;
  }
  return LIGHT;
}

// The fuse that is open now, or null while the shields are up.
export function openFuse(state) {
  if (state.phase !== "fuses") {
    return null;
  }
  return state.fixed.fuseOrder[state.shutCount];
}

// True while a Sentinel Servitor is up: no terminal works until it is dead.
export function isBlocked(state) {
  if (state.cycle === null) {
    return false;
  }
  return state.cycle.servitors.some((servitor) => {
    return servitor.isUp;
  });
}

// ---------------------------------------------------------------------------
// Setup from the seed
// ---------------------------------------------------------------------------

// Two different keypads out of one side's five.
function drawPair(firstPanel, random) {
  return shuffle([0, 1, 2, 3, 4], random).slice(0, 2).map((offset) => {
    return firstPanel + offset;
  });
}

// Draws one cycle: its four right keypads, where the Hacker Vandal is (the dark
// room first) and the servitors: none, then one, then two.
function drawCycle(round, random) {
  const glows = [...drawPair(0, random), ...drawPair(5, random)].sort((first, second) => {
    return first - second;
  });
  const vandalDraw = DARK + randomInteger(random, 2);
  const firstServitor = { side: DARK + randomInteger(random, 2), phase: "scan", after: 12000 + randomInteger(random, 8001) };
  const secondServitor = { side: DARK + randomInteger(random, 2), phase: "fuses", after: 4000 + randomInteger(random, 4001) };
  let vandalSide = vandalDraw;
  if (round === 0) {
    vandalSide = DARK;
  }
  const servitors = [firstServitor, secondServitor].slice(0, round);
  return { glows, vandalSide, servitors };
}

// The context a game was given, cleaned: { h: how many people, n: their names }.
function readContext(context) {
  let humanCount = 1;
  let names = [];
  if (context !== null && typeof context === "object") {
    if (Number.isInteger(context.h)) {
      humanCount = context.h;
    }
    if (Array.isArray(context.n)) {
      names = context.n;
    }
  }
  humanCount = Math.max(1, Math.min(PLACE_COUNT, humanCount));
  const cleanNames = [];
  for (let index = 0; index < humanCount; index += 1) {
    let name = names[index];
    if (typeof name !== "string" || name.trim().length === 0) {
      name = `Guardian ${index + 1}`;
      if (humanCount === 1) {
        name = "You";
      }
    }
    cleanNames.push(name.trim().slice(0, 20));
  }
  return { humanCount, names: cleanNames };
}

// Builds the first state from the seed (the engine's setup(seed, context, random)).
export function setup(seed, context, random) {
  const { humanCount, names } = readContext(context);
  const botNames = shuffle(BOT_NAMES, random);
  const botSeed = random();
  const fuseOrder = shuffle([0, 1, 2, 3, 4, 5], random);
  const cycles = [];
  for (let round = 0; round < ROUND_COUNT; round += 1) {
    cycles.push(drawCycle(round, random));
  }
  const teamNames = names.slice();
  while (teamNames.length < PLACE_COUNT) {
    teamNames.push(botNames[teamNames.length]);
  }
  const humans = [];
  for (let guardian = 0; guardian < humanCount; guardian += 1) {
    humans.push(guardian);
  }
  return {
    fixed: { humanCount, names: teamNames, botSeed, fuseOrder, cycles },
    humans,
    t: 0,
    phase: "intro",
    round: 0,
    results: [null, null, null],
    lastMoveAt: [null, null, null],
    at: DARK,
    shutCount: 0,
    botAt: [null, null, null],
    botSteps: [0, 0, 0],
    isAway: [false, false, false],
    breakEndsAt: null,
    cycle: null,
  };
}

// ---------------------------------------------------------------------------
// Bot timing
// ---------------------------------------------------------------------------

// Books a bot's next step: base milliseconds after `time` plus a wobble. The
// wobble hangs only on the bot seed and the step number, never on the clock.
export function scheduleBot(state, guardian, time, base, range) {
  const step = state.botSteps[guardian];
  state.botSteps[guardian] = step + 1;
  const wobble = hashString(`${state.fixed.botSeed}:${guardian}:${step}`) % (range + 1);
  state.botAt[guardian] = time + base + wobble;
}

// ---------------------------------------------------------------------------
// Cycles: start, phases, end
// ---------------------------------------------------------------------------

// Starts the cycle state.round. The cycle holds:
//   goal         how many fuses must be shut in all by its end
//   shutBefore   how many were shut before it began
//   panelsDone   the right keypads shot; panelsWrong the wrong ones shot
//   wrongShots   shots on a wrong fuse
//   isInside     whether the runner is in the basement
//   hands        the augment held in each place ("o", "s" or null)
//   terminals    the augment waiting in each place's terminal
//   looks        per place null | { n: window, readyAt, isSeen }
//   seen         per place the windows looked through with the Scanner this cycle
//   vandal       { side, hits, isDown }
//   servitors    [{ side, hits, arrivesAt, isUp, phase, after }]
//   readyAt, lastShotAt   per place: when somebody who moved there can act, the last shot
//   calls        what the team called out: [{ f: guardian, k: "panel"|"fuse", n, a: time }]
//   fuseHits     hits on the open fuse; openedAt when it opened
//   wrongAt      per fuse, when it was last shot by mistake (or null)
//   awayAt       per guardian: when a bot stands in for them if they do nothing until then,
//                or null while there is nothing for them to do
//   phaseEndsAt  when the phase runs out; basementEndsAt when the basement burns (or null)
export function startCycle(state, time) {
  const data = cycleData(state);
  state.phase = "scan";
  state.breakEndsAt = null;
  state.at = data.vandalSide;
  state.cycle = {
    goal: FUSE_GOALS[state.round],
    shutBefore: state.shutCount,
    panelsDone: [],
    panelsWrong: [],
    wrongShots: 0,
    isInside: false,
    hands: ["o", null, null],
    terminals: [null, null, null],
    looks: [null, null, null],
    seen: [[], [], []],
    vandal: { side: data.vandalSide, hits: 0, isDown: false },
    servitors: data.servitors.map((servitor) => {
      let arrivesAt = null;
      if (servitor.phase === "scan") {
        arrivesAt = time + servitor.after;
      }
      return { side: servitor.side, phase: servitor.phase, after: servitor.after, hits: 0, arrivesAt, isUp: false };
    }),
    readyAt: [0, 0, 0],
    lastShotAt: [null, null, null],
    calls: [],
    fuseHits: 0,
    openedAt: null,
    wrongAt: [null, null, null, null, null, null],
    awayAt: [null, null, null],
    phaseEndsAt: time + SHIELD_MILLISECONDS[state.round],
    basementEndsAt: null,
  };
  for (let guardian = 0; guardian < PLACE_COUNT; guardian += 1) {
    state.botAt[guardian] = null;
    if (isPlayedByBot(state, guardian)) {
      scheduleBot(state, guardian, time, BOT_STEP, BOT_STEP_RANGE);
    }
  }
}

// The shields drop: the fuses can be shot, one at a time, and the fire goes out.
function startFuses(state, time) {
  const cycle = state.cycle;
  state.phase = "fuses";
  cycle.phaseEndsAt = time + WINDOW_MILLISECONDS;
  cycle.basementEndsAt = null;
  cycle.openedAt = time;
  for (const servitor of cycle.servitors) {
    if (servitor.phase === "fuses") {
      servitor.arrivesAt = time + servitor.after;
    }
  }
}

// The shields come back up with the runner still below. Whoever has the Operator
// upstairs must open the door. A servitor that has not come yet stays away.
function startEscape(state, time) {
  state.phase = "escape";
  state.cycle.phaseEndsAt = time + ESCAPE_MILLISECONDS;
  for (const servitor of state.cycle.servitors) {
    servitor.arrivesAt = null;
  }
}

// How many windows the Scanner looked through this cycle.
function seenCount(cycle) {
  return cycle.seen[DARK].length + cycle.seen[LIGHT].length;
}

// The base score of a cycle: 1000 less the mistakes (never under CLEARED_FLOOR),
// times the share of the cycle's fuses that were shut.
function cycleBase(state) {
  const cycle = state.cycle;
  const mistakes = WRONG_PANEL_COST * cycle.panelsWrong.length + WRONG_FUSE_COST * cycle.wrongShots;
  const wanted = cycle.goal - cycle.shutBefore;
  const shut = state.shutCount - cycle.shutBefore;
  return Math.floor((Math.max(CLEARED_FLOOR, 1000 - mistakes) * shut) / wanted);
}

// Ends the cycle well: the next one follows after a break, or the run is won.
function finishCycle(state, time) {
  const cycle = state.cycle;
  let outcome = "won";
  if (state.shutCount < cycle.goal) {
    outcome = "short";
  }
  state.results[state.round] = { o: outcome, b: cycleBase(state), r: null, l: seenCount(cycle), w: cycle.panelsWrong.length };
  state.round += 1;
  state.botAt = [null, null, null];
  if (state.round >= ROUND_COUNT) {
    state.phase = "done";
    return;
  }
  state.phase = "break";
  state.breakEndsAt = time + BREAK_MILLISECONDS;
}

// The team dies and the run is over. Reasons: "shields" (too slow to get them down),
// "burnt" (the runner died in the fire), "fuse" (too much on a wrong fuse), "cores"
// (the shields came back in the last cycle with fuses still open).
export function wipe(state, reason) {
  const cycle = state.cycle;
  state.results[state.round] = { o: "wipe", b: 0, r: reason, l: seenCount(cycle), w: cycle.panelsWrong.length };
  state.phase = "done";
  state.round = ROUND_COUNT;
  state.botAt = [null, null, null];
}

// What happens when the phase's own time is up.
export function endPhase(state, time) {
  if (state.phase === "scan") {
    wipe(state, "shields");
  } else if (state.phase === "escape") {
    wipe(state, "burnt");
  } else if (state.round === ROUND_COUNT - 1) {
    wipe(state, "cores");
  } else {
    startEscape(state, time);
  }
}

// ---------------------------------------------------------------------------
// What can be done
// ---------------------------------------------------------------------------

// Counts one shot from a place if the gun is ready; returns whether it was.
function takeShot(state, place, time) {
  const last = state.cycle.lastShotAt[place];
  if (last !== null && time < last + SHOT_GAP_MILLISECONDS) {
    return false;
  }
  state.cycle.lastShotAt[place] = time;
  return true;
}

// Shoots at the Hacker Vandal; when he falls the shooter has the Scanner.
function shootVandal(state, place, time) {
  const cycle = state.cycle;
  if (cycle.vandal.isDown || cycle.vandal.side !== place || cycle.hands[place] !== null) {
    return false;
  }
  if (!takeShot(state, place, time)) {
    return false;
  }
  cycle.vandal.hits += 1;
  if (cycle.vandal.hits >= VANDAL_HITS) {
    cycle.vandal.isDown = true;
    cycle.hands[place] = "s";
  }
  return true;
}

// Shoots at the Sentinel Servitor in this room.
function shootServitor(state, place, time) {
  const target = state.cycle.servitors.find((servitor) => {
    return servitor.isUp && servitor.side === place;
  });
  if (target === undefined || !takeShot(state, place, time)) {
    return false;
  }
  target.hits += 1;
  if (target.hits >= SERVITOR_HITS) {
    target.isUp = false;
  }
  return true;
}

// Whether somebody in this place can use a terminal now.
export function canUseTerminal(state, place) {
  if (isBlocked(state)) {
    return false;
  }
  return place !== BASEMENT || state.cycle.isInside;
}

// Puts the augment in this place's terminal, for anybody to take from theirs. When
// that one is full it goes to a free one: the terminals are linked, and with two
// augments and three terminals one is always free. Otherwise somebody holding one
// augment in front of the other could jam the whole team.
function putAugment(state, place) {
  const cycle = state.cycle;
  if (!canUseTerminal(state, place) || cycle.hands[place] === null) {
    return false;
  }
  let target = place;
  if (cycle.terminals[place] !== null) {
    target = cycle.terminals.indexOf(null);
  }
  cycle.terminals[target] = cycle.hands[place];
  cycle.hands[place] = null;
  return true;
}

// Whether the terminal here would hand over this augment.
export function canGet(state, place, augment) {
  const cycle = state.cycle;
  // An empty terminal holds null, so "null" must never count as an augment.
  if (augment !== "o" && augment !== "s") {
    return false;
  }
  if (!canUseTerminal(state, place) || cycle.hands[place] !== null || !cycle.terminals.includes(augment)) {
    return false;
  }
  // Our own rule: with the Scanner below, nobody would need to remember a keypad.
  return !(place === BASEMENT && augment === "s" && state.phase === "scan");
}

// Takes an augment out of the linked terminals.
function getAugment(state, place, augment) {
  if (!canGet(state, place, augment)) {
    return false;
  }
  const cycle = state.cycle;
  cycle.terminals[cycle.terminals.indexOf(augment)] = null;
  cycle.hands[place] = augment;
  return true;
}

// The Operator shoots the red door panel and goes down. The clock starts.
function enterBasement(state, place, time) {
  const cycle = state.cycle;
  if (place !== BASEMENT || cycle.isInside || cycle.hands[place] !== "o" || state.phase !== "scan") {
    return false;
  }
  cycle.isInside = true;
  cycle.basementEndsAt = time + BASEMENT_MILLISECONDS[state.round];
  return true;
}

// The Operator shoots a keypad. The fourth right one drops the shields; a wrong
// one starts the fire, or feeds it.
function shootPanel(state, place, panel, time) {
  const cycle = state.cycle;
  if (place !== BASEMENT || !cycle.isInside || cycle.hands[place] !== "o" || state.phase !== "scan") {
    return false;
  }
  // A keypad already shot takes no more, right or wrong, so a double tap never costs twice.
  if (!isIndex(panel, PANEL_NAMES.length) || cycle.panelsDone.includes(panel) || cycle.panelsWrong.includes(panel)) {
    return false;
  }
  if (!takeShot(state, place, time)) {
    return false;
  }
  if (cycleData(state).glows.includes(panel)) {
    cycle.panelsDone.push(panel);
    if (cycle.panelsDone.length === cycleData(state).glows.length) {
      startFuses(state, time);
    }
    return true;
  }
  if (cycle.panelsWrong.length === 0) {
    cycle.basementEndsAt = Math.min(cycle.basementEndsAt, time + FIRE_MILLISECONDS);
  } else {
    cycle.basementEndsAt = Math.max(time, cycle.basementEndsAt - FIRE_STEP_MILLISECONDS);
  }
  cycle.panelsWrong.push(panel);
  return true;
}

// Shoots a fuse from its own room. The open one takes FUSE_HITS; the third shot
// of a cycle on a wrong one blows the cores.
function shootFuse(state, place, fuse, time) {
  const cycle = state.cycle;
  if (state.phase !== "fuses" || !isIndex(fuse, FUSE_COUNT) || sideOfFuse(fuse) !== place) {
    return false;
  }
  const isShut = state.fixed.fuseOrder.indexOf(fuse) < state.shutCount;
  const wrongAt = cycle.wrongAt[fuse];
  const isPaused = fuse !== openFuse(state) && wrongAt !== null && time < wrongAt + WRONG_FUSE_PAUSE_MILLISECONDS;
  if (isShut || isPaused || !takeShot(state, place, time)) {
    return false;
  }
  if (fuse !== openFuse(state)) {
    cycle.wrongShots += 1;
    cycle.wrongAt[fuse] = time;
    if (cycle.wrongShots >= WRONG_FUSE_LIMIT) {
      wipe(state, "fuse");
    }
    return true;
  }
  cycle.fuseHits += 1;
  if (cycle.fuseHits < FUSE_HITS) {
    return true;
  }
  state.shutCount += 1;
  cycle.fuseHits = 0;
  cycle.openedAt = time;
  if (state.shutCount === FUSE_COUNT) {
    finishCycle(state, time);
  } else if (state.shutCount === cycle.goal) {
    startEscape(state, time);
  }
  return true;
}

// Looks through one of the room's floor windows. The sight comes after the walk.
function lookThrough(state, place, windowNumber, time) {
  if (place === BASEMENT || !isIndex(windowNumber, WINDOW_COUNT)) {
    return false;
  }
  const look = state.cycle.looks[place];
  if (look !== null && look.n === windowNumber) {
    return false;
  }
  state.cycle.looks[place] = { n: windowNumber, readyAt: time + LOOK_MILLISECONDS, isSeen: false };
  return true;
}

// The walk to the window is done: the Scanner now sees what glows below it.
export function finishLook(state, place) {
  const cycle = state.cycle;
  const look = cycle.looks[place];
  look.isSeen = true;
  if (cycle.hands[place] === "s" && !cycle.seen[place].includes(look.n)) {
    cycle.seen[place].push(look.n);
  }
}

// Calls a keypad (from upstairs) or a fuse (from the basement) out to the team.
// Alone there is nobody to call to: keeping it in your head is the game.
function callOut(state, guardian, place, kind, number, time) {
  if (isSolo(state)) {
    return false;
  }
  const calls = state.cycle.calls;
  if (kind === "panel") {
    const isOwnSide = place !== BASEMENT && isIndex(number, PANEL_NAMES.length) && sideOfPanel(number) === place;
    const isCalled = calls.some((call) => {
      return call.k === "panel" && call.n === number;
    });
    if (state.phase !== "scan" || !isOwnSide || isCalled) {
      return false;
    }
  } else if (state.phase !== "fuses" || place !== BASEMENT || !isIndex(number, FUSE_COUNT)) {
    return false;
  }
  calls.push({ f: guardian, k: kind, n: number, a: time });
  if (calls.length > MAX_CALLS) {
    calls.shift();
  }
  return true;
}

// Moves somebody playing alone to another place.
function moveTo(state, place, target, time) {
  if (!isSolo(state) || !isIndex(target, PLACE_COUNT) || target === place) {
    return false;
  }
  state.cycle.looks[place] = null;
  state.at = target;
  state.cycle.readyAt[target] = time + MOVE_MILLISECONDS;
  return true;
}

// Somebody left their job undone for too long: a bot stands in, in the next cycles too.
export function markAway(state, guardian, time) {
  state.isAway[guardian] = true;
  state.cycle.awayAt[guardian] = null;
  scheduleBot(state, guardian, time, BOT_STEP, BOT_STEP_RANGE);
}

// A person made a move of their own, so their guardian is theirs again.
function noteOwnMove(state, guardian) {
  state.cycle.awayAt[guardian] = null;
  if (state.isAway[guardian]) {
    state.isAway[guardian] = false;
    state.botAt[guardian] = null;
  }
}

// Hands a guardian who left the party over to a bot.
function replaceWithBot(state, action, time) {
  if (state.humans.length < 2 || action.h === action.g || !state.humans.includes(action.h)) {
    return false;
  }
  state.humans = state.humans.filter((guardian) => {
    return guardian !== action.h;
  });
  state.isAway[action.h] = false;
  if (isLive(state)) {
    state.cycle.awayAt[action.h] = null;
    scheduleBot(state, action.h, time, BOT_STEP, BOT_STEP_RANGE);
  }
  return true;
}

// Does one act in a place, for a person or a bot. Changes the state and returns
// true, or returns false when it is not possible now.
export function doAct(state, guardian, action, time) {
  const place = placeOf(state, guardian);
  if (!isLive(state) || time < state.cycle.readyAt[place]) {
    return false;
  }
  const kind = action.k;
  if (kind === "look") {
    return lookThrough(state, place, action.n, time);
  }
  if (kind === "call") {
    return callOut(state, guardian, place, "panel", action.n, time);
  }
  if (kind === "lamp") {
    return callOut(state, guardian, place, "fuse", action.n, time);
  }
  let isDone = false;
  if (kind === "move") {
    return moveTo(state, place, action.p, time);
  }
  if (kind === "vandal") {
    isDone = shootVandal(state, place, time);
  } else if (kind === "serv") {
    isDone = shootServitor(state, place, time);
  } else if (kind === "put") {
    isDone = putAugment(state, place);
  } else if (kind === "get") {
    isDone = getAugment(state, place, action.a);
  } else if (kind === "enter") {
    isDone = enterBasement(state, place, time);
  } else if (kind === "shoot") {
    isDone = shootPanel(state, place, action.n, time);
  } else if (kind === "fire") {
    isDone = shootFuse(state, place, action.n, time);
  } else if (kind === "free" && state.phase === "escape" && place !== BASEMENT && state.cycle.hands[place] === "o") {
    finishCycle(state, time);
    isDone = true;
  }
  if (isDone) {
    // Any of these takes you away from the window.
    state.cycle.looks[place] = null;
  }
  return isDone;
}

// Applies a logged move to a state already brought up to its time.
export function performAction(state, action, time) {
  if (action.k === "go") {
    if (state.phase !== "intro") {
      return false;
    }
    startCycle(state, time);
    return true;
  }
  if (action.k === "bot") {
    return replaceWithBot(state, action, time);
  }
  if (!doAct(state, action.g, action, time)) {
    return false;
  }
  noteOwnMove(state, action.g);
  return true;
}
