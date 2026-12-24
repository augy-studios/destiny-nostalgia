// What an Iatros game is made of: its numbers, what the state holds, how it is set up from its
// seed, who does what, and when the bots step. What can happen in it is in iatros-ops.js, and so is
// the table of what comes from the raid. Everything here is pure.
//
// AREAS and PILLARS   0 upper (white), 1 middle (blue), 2 lower (red)
// ROLES               "climber", "builder" (with a pillar), "runner"; alone "all"
//
// THE STATE (a plain object; clone it before changing it)
//   fixed      never changes: isParty, seatCount, botSeed, names, and rounds: three of
//              { lit: the area whose plate lights up, minotaurs: the first six's areas,
//                later: the areas of the ones after, lanes: per climb three sides (0 to 2) }
//   humans     seats played by people; the other seats of a party are bots
//   t          the last time the state was brought up to
//   lag        the player's device lag in milliseconds (alone), fixed at "go"
//   phase      "intro" | "gather" | "climb" | "damage" | "done"
//   round      0 to 2; 3 when done
//   results    per round null | { outcome "won"|"lost", reason null|"gather"|"sand"|"late",
//              base, beat, climb, sand, damage (the four parts), cubes, hits, misses }
//   roles      per seat: { role, pillar null|0..2 }
//   openAt     when this round begins to play; gatherEndsAt: when the gathering is lost
//   minotaurs  [{ area, hits, backAt }]: hits is 0 while it is gone. Six, then two
//   laterCount how many of the later Minotaurs have come up
//   drops      per area: Chronons lying there; carried: per seat
//   poured     Chronons in the hourglass before the start (0 to 6)
//   toppedLevel the climb during which sand was last poured in, or -1: the hints go by it, so
//              that they don't send anybody round for Chronons for ever
//   delivered  per seat: Chronons they have poured in this round
//   fullAt     null | when the sixth Chronon went in
//   beatAt     null | when "one" of the first count falls
//   sandEndsAt null | when the hourglass is empty; wipeAt null | when Neomutation ends it all
//   limitAt    null | when the climb is lost whatever happens (Absolute Temporality runs out)
//   hasBuff    whether the climber has taken Absolute Temporality
//   level      which climb: 0 to 2, 3 once every cube is held
//   isFormed   whether the platforms of this climb hang there
//   volley     { openAt, beat null|number, shots: per pillar null | grade, closedBeat }
//   formedBeat the "four" on which the platforms formed
//   step       the platform the climber stands on: 0 below the first, 1 to 3. After a cube is
//              held they stay up there, on the old platforms, until the next ones form
//   lastBeat   the last beat the climber jumped on (or was carried up on), or -1
//   grabUntil  null | when the climber has held the cube long enough
//   imps       null | { hits, strikeAt }: the swarm at the top platform
//   marks      per climb { shot, jumps: [three], milliseconds, misses }: how well it went
//   sandLeft   the sand when the third cube was taken, in milliseconds
//   boss       null | { area, openedAt, moveAt, endsAt, extensions, slamAt null|time, clear }: clear is
//              the seats that have stepped back from the slam that is coming
//   hits       hits on Iatros this round; health: what he has left of all rounds
//   areas      per seat; actedAt: per seat, their last move
//   isAway     per seat: a person the others waited for too long. A bot does their job until
//              they make a move again
//   knockedUntil  per seat null | until when Iatros's slam has them on the ground
//   lastEvent  null | { kind, seat, at, grade, lost }: the last thing worth telling
//   freeAt     per seat: when they may make their next move
//   botAt, botSteps   per seat: when its next bot step is due, steps taken

import { hashString, randomInteger, shuffle } from "../engine/seed.js";
import { beatTime, nearestBeat, SHOT_WINDOW_MILLISECONDS } from "./iatros-beat.js";
import { BOT_NAMES } from "./verity-looks.js";

export const AREA_NAMES = ["the upper area", "the middle area", "the lower area"];
export const COLOURS = ["white", "blue", "red"];
export const AREA_COUNT = 3;
export const PILLAR_COUNT = 3;
export const LEVEL_COUNT = 3;
export const PLATFORM_COUNT = 3;
export const LANE_COUNT = 3;
export const ROUND_COUNT = 3;
export const SEAT_COUNT = 6;
export const MOST_PEOPLE = 4;

export const BREAK_MILLISECONDS = 3500;
export const WALK_MILLISECONDS = 1200;
export const RING_MILLISECONDS = 1100;
export const HAND_MILLISECONDS = 350;
export const SHOT_MILLISECONDS = 250;
export const JUMP_MILLISECONDS = 500;
export const STUMBLE_MILLISECONDS = 700;
export const FALL_MILLISECONDS = 1100;
export const GRAB_MILLISECONDS = 1500;

export const FIRST_MINOTAURS = 6;
export const LATER_MINOTAURS = 2;
export const SOLO_MINOTAUR_HITS = 2;
export const TEAM_MINOTAUR_HITS = 3;
export const MINOTAUR_BACK_MILLISECONDS = 9000;
export const CHRONONS_NEEDED = 6;
export const SOLO_CARRY = 3;
export const TEAM_CARRY = 1;

export const GATHER_MILLISECONDS = 75000;
export const SAND_MILLISECONDS = 78000;
export const CHRONON_MILLISECONDS = 13000;
export const NEOMUTATION_MILLISECONDS = 12000;
export const PLATE_LIMIT_MILLISECONDS = 60000;
export const CLIMB_LIMIT_MILLISECONDS = 200000;
export const SHAKY_DRAIN_MILLISECONDS = 4000;
export const MISS_DRAIN_MILLISECONDS = 10000;
export const IMP_HITS = 3;
export const IMP_STRIKE_MILLISECONDS = 2400;
// The first strike comes sooner: nobody gets the cube by just being quick about it.
export const IMP_FIRST_STRIKE_MILLISECONDS = 1800;

export const OPEN_MILLISECONDS = 18000;
export const EXTENSION_MILLISECONDS = 5000;
export const MOST_EXTENSIONS = 3;
export const BOSS_WALK_MILLISECONDS = 9000;
// Iatros slams the ground once at every place he stops, this long after he got there. It is told
// this much ahead.
export const SLAM_AFTER_MILLISECONDS = 5000;
export const SLAM_WARNING_MILLISECONDS = 1500;
export const DODGE_MILLISECONDS = 350;
export const KNOCKED_MILLISECONDS = 1200;
// The hits that make up a third of his health.
export const SOLO_ROUND_HITS = 48;
export const TEAM_ROUND_HITS = 145;

// In a party a press takes a while to reach the host. A volley waits this long for a shot
// that was made in time, and a press may be this old when it arrives.
export const PARTY_WAIT_MILLISECONDS = 900;
export const OLDEST_PRESS_MILLISECONDS = SHOT_WINDOW_MILLISECONDS + PARTY_WAIT_MILLISECONDS;
// A guest's clock is a guess, so their press may seem to come a moment before "now".
export const PRESS_AHEAD_MILLISECONDS = 150;
// When the others wait for a person this long, a bot does their job until they make a move again.
// Somebody who hasn't done a thing all round isn't waited for as long.
export const AWAY_MILLISECONDS = 25000;
export const NEVER_THERE_MILLISECONDS = 12000;
export const MAX_ACTION_TIME_MILLISECONDS = 7200000;

// How long a bot thinks before a step off the beat, and how much that varies.
const BOT_STEP_MILLISECONDS = 1100;
const BOT_STEP_RANGE = 800;
// How far from the beat a bot presses, at most, and how often it is badly off.
const BOT_ERROR_MILLISECONDS = 120;
const BOT_SHAKY_ONE_IN = 8;
const BOT_SHAKY_MILLISECONDS = 215;

// Who does what in each round, by how many people play. Bots do the rest.
const ROLE_TURNS = {
  1: [["climber"], ["builder"], ["climber"]],
  2: [["climber", "builder"], ["builder", "climber"], ["climber", "runner"]],
  3: [["climber", "builder", "runner"], ["runner", "climber", "builder"], ["builder", "runner", "climber"]],
  4: [["climber", "builder", "runner", "builder"], ["builder", "climber", "builder", "runner"], ["runner", "builder", "climber", "builder"]],
};
const ALL_ROLES = ["climber", "builder", "builder", "builder", "runner", "runner"];

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

// A list of the given length filled with one value.
export function filled(count, value) {
  return new Array(count).fill(value);
}

// A copy of a state that is safe to change. The fixed part is shared.
export function cloneState(state) {
  const { fixed, ...changing } = state;
  const copy = JSON.parse(JSON.stringify(changing));
  copy.fixed = fixed;
  return copy;
}

// Whether the game is being played right now.
export function isLive(state) {
  return state.phase === "gather" || state.phase === "climb" || state.phase === "damage";
}

export function isHuman(state, seat) {
  return state.humans.includes(seat);
}

// Whether a person plays this seat and is there. The others are left to bots.
export function isPresent(state, seat) {
  return isHuman(state, seat) && !state.isAway[seat];
}

// The drawn data of the round in play, the last one's at the end.
export function roundData(state) {
  return state.fixed.rounds[Math.min(state.round, ROUND_COUNT - 1)];
}

// The seat that climbs in this round. Alone that is you.
export function climberSeat(state) {
  if (!state.fixed.isParty) {
    return 0;
  }
  return state.roles.findIndex((entry) => {
    return entry.role === "climber";
  });
}

// The seat that shoots a pillar. Alone that is you, for all of them.
export function builderOf(state, pillar) {
  if (!state.fixed.isParty) {
    return 0;
  }
  return state.roles.findIndex((entry) => {
    return entry.pillar === pillar;
  });
}

// How many Chronons one person can carry.
export function mostCarried(state) {
  if (state.fixed.isParty) {
    return TEAM_CARRY;
  }
  return SOLO_CARRY;
}

export function minotaurHits(state) {
  if (state.fixed.isParty) {
    return TEAM_MINOTAUR_HITS;
  }
  return SOLO_MINOTAUR_HITS;
}

// The hits one opening should bring: a third of his health.
export function roundHits(state) {
  if (state.fixed.isParty) {
    return TEAM_ROUND_HITS;
  }
  return SOLO_ROUND_HITS;
}

// The most hits he can take in this opening. The last one may finish him.
export function hitsAvailable(state) {
  if (state.round === ROUND_COUNT - 1) {
    return state.health;
  }
  return Math.min(state.health, roundHits(state) - state.hits);
}

// Notes something for the screen to tell. `grade` says how well a press was timed, and `lost`
// how much sand it cost, in milliseconds.
export function noteEvent(state, kind, seat, time, grade = null, lost = 0) {
  state.lastEvent = { kind, seat, at: time, grade, lost };
}

// A number from 0 up to `count` that depends only on the seed and what it is for.
export function botRoll(state, seat, purpose, count) {
  return hashString(`${state.fixed.botSeed}:${state.round}:${seat}:${purpose}`) % count;
}

// How far from a beat a bot presses: mostly close, now and then badly off, never outside the
// window.
export function botError(state, seat, beat) {
  const isShaky = botRoll(state, seat, `shaky${beat}`, BOT_SHAKY_ONE_IN) === 0;
  const size = botRoll(state, seat, `error${beat}`, BOT_ERROR_MILLISECONDS * 2 + 1) - BOT_ERROR_MILLISECONDS;
  if (!isShaky) {
    return size;
  }
  if (size < 0) {
    return -BOT_SHAKY_MILLISECONDS;
  }
  return BOT_SHAKY_MILLISECONDS;
}

// Sets when a bot takes its next step. Does nothing for a person who is there. While somebody climbs,
// the climber and the builders keep to the beat; everybody else takes their own time.
export function scheduleBot(state, seat, time) {
  if (isPresent(state, seat) || !isLive(state)) {
    state.botAt[seat] = null;
    return;
  }
  const from = Math.max(time, state.openAt, state.freeAt[seat]);
  state.botSteps[seat] += 1;
  const isOnBeat = state.phase === "climb" && state.hasBuff && state.roles[seat].role !== "runner";
  if (isOnBeat) {
    let beat = Math.max(0, nearestBeat(state.beatAt, from));
    let at = beatTime(state.beatAt, beat) + botError(state, seat, beat);
    while (at <= from) {
      beat += 1;
      at = beatTime(state.beatAt, beat) + botError(state, seat, beat);
    }
    state.botAt[seat] = at;
    return;
  }
  state.botAt[seat] = from + BOT_STEP_MILLISECONDS + botRoll(state, seat, `step${state.botSteps[seat]}`, BOT_STEP_RANGE + 1);
}

export function scheduleBots(state, time) {
  for (let seat = 0; seat < state.fixed.seatCount; seat += 1) {
    scheduleBot(state, seat, time);
  }
}

// ---------------------------------------------------------------------------
// Setup from the seed
// ---------------------------------------------------------------------------

// Where the first six Minotaurs come up: one, two or three in every area.
function drawFirstMinotaurs(random) {
  const counts = [[2, 2, 2], [1, 2, 3], [1, 2, 3]][randomInteger(random, 3)];
  const areas = [];
  shuffle(counts, random).forEach((count, area) => {
    for (let index = 0; index < count; index += 1) {
      areas.push(area);
    }
  });
  return shuffle(areas, random);
}

// To which side each of three platforms hangs from the one before. Never all three the same.
function drawLanes(random) {
  const lanes = [];
  for (let platform = 0; platform < PLATFORM_COUNT; platform += 1) {
    lanes.push(randomInteger(random, LANE_COUNT));
  }
  if (lanes[0] === lanes[1] && lanes[1] === lanes[2]) {
    lanes[2] = (lanes[2] + 1 + randomInteger(random, LANE_COUNT - 1)) % LANE_COUNT;
  }
  return lanes;
}

// Draws the three rounds. Every plate comes once, so that no seed has an easier way about.
function drawRounds(random) {
  return shuffle([0, 1, 2], random).map((lit) => {
    const minotaurs = drawFirstMinotaurs(random);
    const later = [];
    for (let index = 0; index < 12; index += 1) {
      later.push(randomInteger(random, AREA_COUNT));
    }
    const lanes = [];
    for (let level = 0; level < LEVEL_COUNT; level += 1) {
      lanes.push(drawLanes(random));
    }
    return { lit, minotaurs, later, lanes };
  });
}

// Reads the context a party gives, { h: how many people, n: their names }.
// Anything else is a game for one, with no bots.
function readContext(context) {
  const isParty = context !== null && typeof context === "object" && Number.isInteger(context.h);
  if (!isParty) {
    return { isParty: false, humanCount: 1, givenNames: ["You"] };
  }
  let givenNames = [];
  if (Array.isArray(context.n)) {
    givenNames = context.n;
  }
  return { isParty: true, humanCount: Math.max(1, Math.min(MOST_PEOPLE, context.h)), givenNames };
}

// Who does what in a round: people take turns, and bots take what is left.
export function dealRoles(state) {
  if (!state.fixed.isParty) {
    return [{ role: "all", pillar: null }];
  }
  const wanted = ROLE_TURNS[state.humans.length][state.round];
  const left = [...ALL_ROLES];
  const roles = filled(state.fixed.seatCount, null);
  state.humans.forEach((seat, index) => {
    roles[seat] = wanted[index];
    left.splice(left.indexOf(wanted[index]), 1);
  });
  let pillar = 0;
  return roles.map((given) => {
    let role = given;
    if (role === null) {
      role = left.shift();
    }
    if (role !== "builder") {
      return { role, pillar: null };
    }
    pillar += 1;
    return { role, pillar: pillar - 1 };
  });
}

export function freshMarks() {
  const marks = [];
  for (let level = 0; level < LEVEL_COUNT; level += 1) {
    marks.push({ shot: null, jumps: filled(PLATFORM_COUNT, null), milliseconds: null, misses: 0 });
  }
  return marks;
}

export function freshVolley(openAt, closedBeat) {
  return { openAt, beat: null, shots: filled(PILLAR_COUNT, null), closedBeat };
}

// The engine's setup(seed, context, random).
export function setup(seed, context, random) {
  const { isParty, humanCount, givenNames } = readContext(context);
  const botSeed = random();
  const botNames = shuffle(BOT_NAMES, random);
  const rounds = drawRounds(random);
  let seatCount = 1;
  if (isParty) {
    seatCount = SEAT_COUNT;
  }
  const names = [];
  const humans = [];
  for (let seat = 0; seat < seatCount; seat += 1) {
    if (seat >= humanCount) {
      names.push(botNames[seat]);
      continue;
    }
    humans.push(seat);
    let name = givenNames[seat];
    if (typeof name !== "string" || name.trim() === "") {
      name = `Guardian ${seat + 1}`;
    }
    names.push(name.trim().slice(0, 20));
  }
  const state = {
    fixed: { isParty, seatCount, botSeed, names, rounds },
    humans,
    t: 0,
    lag: 0,
    phase: "intro",
    round: 0,
    results: filled(ROUND_COUNT, null),
    roles: [],
    openAt: 0,
    gatherEndsAt: null,
    minotaurs: [],
    laterCount: 0,
    drops: filled(AREA_COUNT, 0),
    carried: filled(seatCount, 0),
    poured: 0,
    toppedLevel: -1,
    delivered: filled(seatCount, 0),
    fullAt: null,
    beatAt: null,
    sandEndsAt: null,
    wipeAt: null,
    limitAt: null,
    hasBuff: false,
    level: 0,
    isFormed: false,
    volley: freshVolley(null, -1),
    formedBeat: null,
    step: 0,
    lastBeat: -1,
    grabUntil: null,
    imps: null,
    marks: freshMarks(),
    sandLeft: 0,
    boss: null,
    hits: 0,
    health: 0,
    areas: filled(seatCount, 0),
    actedAt: filled(seatCount, 0),
    isAway: filled(seatCount, false),
    knockedUntil: filled(seatCount, null),
    lastEvent: null,
    freeAt: filled(seatCount, 0),
    botAt: filled(seatCount, null),
    botSteps: filled(seatCount, 0),
  };
  state.roles = dealRoles(state);
  state.health = roundHits(state) * ROUND_COUNT;
  return state;
}
