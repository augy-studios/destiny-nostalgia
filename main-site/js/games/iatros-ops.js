// The heart of Iatros (The Living Rhythm, an encounter of The Desert Perpetual raid): everything
// that can happen in a game. iatros-beat.js counts the beat and iatros-state.js says what a game
// is made of; iatros-rules.js, -bots.js and -view.js are built on this file. Everything here is
// pure: no DOM, no clock, no Math.random.
//
// FROM THE RAID                                   | OUR OWN CHOICE (never call it a fact)
// ------------------------------------------------+--------------------------------------------
// A cave with an upper, a middle and a lower area,| 1.2 s to run between any two of them.
// a plate in each and a pillar near each plate,   | One builder can only reach the pillar of the
// with three cubes. A ring over an hourglass.     | area they stand in.
// Six Time's Burden Minotaurs drop Chronons, all  | Hits, which area each comes up in, 75 s to
// of one colour. You carry one at a time.         | get it done. Alone you play for six, so you
//                                                 | can carry three.
// Jump through the ring to pour them in. Six fill | 60 s of sand, 10 s a Chronon.
// the hourglass and a crystal shows below it.     |
// Shooting it starts Diastole for everybody.      |
// The ring's colour says which plate lights up:   | Each of the three plates once a game.
// white upper, blue middle, red lower.            |
// The climber takes Absolute Temporality from it, | It lasts 2:30, and there is a minute to
// which counts down (1:17 is the most we've seen).| get to the plate.
// A count of four. On four everybody on the ground| The length of a beat (iatros-beat.js) and
// is thrown into the air.                         | how long you stay up. You can jump on from the
//                                                 | air, but not take hold of the cube.
// The builders shoot the bottom cubes together on | The windows. "Early" and "late" still break
// four, then the middle, then the top ones. Bad   | the cube but cost 4 s of sand; a miss costs
// timing drains the hourglass.                    | 10 s and breaks nothing. In a party a pillar
//                                                 | nobody shot costs 4 s.
// Three platforms up to a small white cube. Hold  | You jump on any beat, to the side where the
// it. Imp Swarms harry the climber, and damage    | next platform hangs. How they lie, the length
// resets the hold. Old platforms vanish when new  | of the hold, and three hits for a swarm that
// ones form, so the climber has to jump right     | strikes every 2.4 s. The four that breaks the
// then.                                           | cubes carries you up without a press of your
//                                                 | own, from the ground too if you had come down.
// Two more Minotaurs keep coming up at random.    | 9 s after you kill one.
// Empty hourglass: Neomutation, 12 s to pour some | A wipe ends that try only, and the next one
// in or everybody dies.                           | comes.
// After the third cube Iatros appears at that     | He is open for 18 s (guides say 15 to 20, one
// plate, open to damage, and walks on: from red   | says 45), 5 s more a Chronon, at most three
// to blue, blue to white, white to blue, for as   | times. He walks on every 9 s. One opening
// long as he is open. Chronons make it last       | takes a third of his health, the last one all.
// longer.                                         |
// He fights back: his Ground Slam throws people   | One slam at every stop, 5 s after he gets
// about, and his Warp Lance hurts.                | there, told 1.5 s ahead. Step back or lie there
//                                                 | for 1.2 s. The lance is only for show.
// Three tries before he enrages (TheGamer).       | Always three rounds, and the points.
// Six players: three builders, one climber, two   | Alone you do it all, and the other two
// runners.                                        | pillars fire along with your shot.

import {
  BEAT_MILLISECONDS, BEATS_IN_COUNT, beatTime, gradeOf, JUMP_WINDOW_MILLISECONDS, lastFour, nearestBeat, nearestFour,
  SHOT_WINDOW_MILLISECONDS, THROWN_MILLISECONDS, worstGrade,
} from "./iatros-beat.js";
import {
  AREA_COUNT, AWAY_MILLISECONDS, BOSS_WALK_MILLISECONDS, botError, BREAK_MILLISECONDS, builderOf, CHRONON_MILLISECONDS, CHRONONS_NEEDED,
  CLIMB_LIMIT_MILLISECONDS, climberSeat, dealRoles, DODGE_MILLISECONDS, EXTENSION_MILLISECONDS, FALL_MILLISECONDS, filled, freshMarks, freshVolley,
  GATHER_MILLISECONDS, GRAB_MILLISECONDS, HAND_MILLISECONDS, hitsAvailable, IMP_FIRST_STRIKE_MILLISECONDS, IMP_HITS, IMP_STRIKE_MILLISECONDS, isHuman,
  isLive, isPresent, JUMP_MILLISECONDS, KNOCKED_MILLISECONDS, LANE_COUNT, LATER_MINOTAURS, LEVEL_COUNT, MINOTAUR_BACK_MILLISECONDS, minotaurHits,
  MISS_DRAIN_MILLISECONDS, MOST_EXTENSIONS, mostCarried, NEOMUTATION_MILLISECONDS, NEVER_THERE_MILLISECONDS, noteEvent, OLDEST_PRESS_MILLISECONDS,
  OPEN_MILLISECONDS, PILLAR_COUNT, PLATE_LIMIT_MILLISECONDS, PLATFORM_COUNT, PRESS_AHEAD_MILLISECONDS, RING_MILLISECONDS, ROUND_COUNT, roundData,
  SAND_MILLISECONDS, scheduleBot, scheduleBots, SHAKY_DRAIN_MILLISECONDS, SHOT_MILLISECONDS, SLAM_AFTER_MILLISECONDS, SLAM_WARNING_MILLISECONDS,
  STUMBLE_MILLISECONDS, WALK_MILLISECONDS,
} from "./iatros-state.js";
import { scoreParts } from "./iatros-score.js";

// The other files find the numbers, the setup and the small helpers here too.
export * from "./iatros-state.js";

// How long before the "four" they are told to shoot on people get to know of it.
const SOLO_NOTICE_MILLISECONDS = 300;
const TEAM_NOTICE_MILLISECONDS = 1500;

// ---------------------------------------------------------------------------
// Rounds starting and ending
// ---------------------------------------------------------------------------

// The hourglass is empty again and six Minotaurs come up. `openAt` is when play begins.
function startRound(state, openAt) {
  state.phase = "gather";
  state.openAt = openAt;
  state.gatherEndsAt = openAt + GATHER_MILLISECONDS;
  state.roles = dealRoles(state);
  state.minotaurs = roundData(state).minotaurs.map((area) => {
    return { area, hits: minotaurHits(state), backAt: null };
  });
  state.laterCount = 0;
  state.drops = filled(AREA_COUNT, 0);
  state.carried = filled(state.fixed.seatCount, 0);
  state.poured = 0;
  state.delivered = filled(state.fixed.seatCount, 0);
  state.fullAt = null;
  state.hasBuff = false;
  state.level = 0;
  state.isFormed = false;
  state.toppedLevel = -1;
  state.volley = freshVolley(null, -1);
  state.formedBeat = null;
  state.step = 0;
  state.lastBeat = -1;
  state.marks = freshMarks();
  state.sandLeft = 0;
  state.hits = 0;
  state.knockedUntil = filled(state.fixed.seatCount, null);
  scheduleBots(state, openAt);
}

// Starts the game. `lag` is the device lag the player has set.
function startGame(state, lag, time) {
  state.lag = lag;
  startRound(state, time);
}

// Writes the round's result and goes on to the next one, or ends the game. `reason` says why
// it was lost, or is null when all three cubes were held.
export function finishRound(state, reason, time) {
  const { beat, climb, sand, damage, misses } = scoreParts(state);
  let outcome = "lost";
  if (state.level === LEVEL_COUNT) {
    outcome = "won";
  }
  state.results[state.round] = { outcome, reason, base: beat + climb + sand + damage, beat, climb, sand, damage, cubes: state.level, hits: state.hits, misses };
  state.round += 1;
  state.gatherEndsAt = null;
  state.beatAt = null;
  state.sandEndsAt = null;
  state.wipeAt = null;
  state.limitAt = null;
  state.grabUntil = null;
  state.imps = null;
  state.boss = null;
  if (state.round < ROUND_COUNT) {
    startRound(state, time + BREAK_MILLISECONDS);
    return;
  }
  state.phase = "done";
  state.minotaurs = [];
  state.botAt = filled(state.fixed.seatCount, null);
}

// ---------------------------------------------------------------------------
// The hourglass
// ---------------------------------------------------------------------------

// Adds sand, never more than the glass holds. It also calls off Neomutation.
function addSand(state, chronons, time) {
  const from = Math.max(time, state.sandEndsAt);
  state.sandEndsAt = Math.min(time + SAND_MILLISECONDS, from + chronons * CHRONON_MILLISECONDS);
  state.wipeAt = null;
}

// Bad timing makes the sand run out faster. During Neomutation there is none left to lose.
// Returns how much was lost.
function drainSand(state, milliseconds, time) {
  if (state.wipeAt !== null) {
    return 0;
  }
  const before = state.sandEndsAt;
  state.sandEndsAt = Math.max(time, before - milliseconds);
  return before - state.sandEndsAt;
}

// The last grain has fallen: twelve seconds to pour something in.
export function startNeomutation(state, time) {
  state.wipeAt = time + NEOMUTATION_MILLISECONDS;
  noteEvent(state, "neomutation", climberSeat(state), time);
}

// Jumps through the ring with everything you carry. The climber is off the platforms then.
function jumpThroughRing(state, seat, time) {
  const count = state.carried[seat];
  if (count === 0) {
    return false;
  }
  state.carried[seat] = 0;
  state.delivered[seat] += count;
  if (state.phase === "gather") {
    state.poured = Math.min(CHRONONS_NEEDED, state.poured + count);
    if (state.poured === CHRONONS_NEEDED) {
      state.fullAt = time;
    }
  } else {
    addSand(state, count, time);
    state.toppedLevel = state.level;
  }
  if (state.phase === "damage") {
    const extensions = Math.min(count, MOST_EXTENSIONS - state.boss.extensions);
    state.boss.extensions += extensions;
    state.boss.endsAt += extensions * EXTENSION_MILLISECONDS;
  }
  leavePlatforms(state, seat);
  noteEvent(state, "poured", seat, time);
  return true;
}

// Shoots the crystal under the full hourglass: the count begins, and the plate lights up.
function shootCrystal(state, seat, time) {
  if (state.phase !== "gather" || state.poured < CHRONONS_NEEDED) {
    return false;
  }
  state.phase = "climb";
  state.gatherEndsAt = null;
  state.beatAt = time + BEAT_MILLISECONDS;
  state.sandEndsAt = time + SAND_MILLISECONDS;
  state.limitAt = time + PLATE_LIMIT_MILLISECONDS;
  state.minotaurs = [];
  for (let index = 0; index < LATER_MINOTAURS; index += 1) {
    state.minotaurs.push({ area: 0, hits: 0, backAt: time + MINOTAUR_BACK_MILLISECONDS });
  }
  noteEvent(state, "started", seat, time);
  scheduleBots(state, time);
  return true;
}

// ---------------------------------------------------------------------------
// Minotaurs and Chronons
// ---------------------------------------------------------------------------

function shootMinotaur(state, seat, index, time) {
  const minotaur = state.minotaurs[index];
  if (minotaur === undefined || minotaur.hits === 0 || minotaur.area !== state.areas[seat]) {
    return false;
  }
  minotaur.hits -= 1;
  if (minotaur.hits === 0) {
    state.drops[minotaur.area] += 1;
    if (state.phase !== "gather") {
      minotaur.backAt = time + MINOTAUR_BACK_MILLISECONDS;
    }
  }
  return true;
}

// The next of the later Minotaurs comes up somewhere.
export function returnMinotaur(state, index) {
  const { later } = roundData(state);
  state.minotaurs[index] = { area: later[state.laterCount % later.length], hits: minotaurHits(state), backAt: null };
  state.laterCount += 1;
}

// Picks up what lies in the area, as much as one can carry. It lies on the ground, so a climber
// comes down from the platforms for it.
function takeChronons(state, seat) {
  const area = state.areas[seat];
  const count = Math.min(state.drops[area], mostCarried(state) - state.carried[seat]);
  if (count <= 0) {
    return false;
  }
  state.drops[area] -= count;
  state.carried[seat] += count;
  leavePlatforms(state, seat);
  return true;
}

// ---------------------------------------------------------------------------
// The volley: three cubes on the "four"
// ---------------------------------------------------------------------------

// Whether the cubes of this climb can be shot now.
export function isVolleyOpen(state) {
  return state.phase === "climb" && state.hasBuff && state.level < LEVEL_COUNT && !state.isFormed;
}

// Whether this pillar's shot is left to a bot: its builder is one, or a person who is away.
function isBotPillar(state, pillar) {
  return !isPresent(state, builderOf(state, pillar));
}

// Whether bots have to begin the volley, because nobody else will.
export function isBotVolley(state) {
  for (let pillar = 0; pillar < PILLAR_COUNT; pillar += 1) {
    if (!isBotPillar(state, pillar)) {
      return false;
    }
  }
  return true;
}

// The "four" everybody is told to shoot on: the first one that leaves enough time to get ready
// after the volley opened. Without it two builders would each pick their own. Null when the
// cubes can't be shot.
export function volleyGoBeat(state) {
  if (!isVolleyOpen(state)) {
    return null;
  }
  let notice = SOLO_NOTICE_MILLISECONDS;
  if (state.fixed.isParty) {
    notice = TEAM_NOTICE_MILLISECONDS;
  }
  let beat = BEATS_IN_COUNT - 1;
  while (beat <= state.volley.closedBeat || beatTime(state.beatAt, beat) < state.volley.openAt + notice) {
    beat += BEATS_IN_COUNT;
  }
  return beat;
}

// The volley went wrong: nothing breaks, sand is lost, and it can be tried on the next "four".
function failVolley(state, seat, beat, kind, drain, time) {
  state.marks[state.level].misses += 1;
  state.volley = freshVolley(state.volley.openAt, beat);
  const lost = drainSand(state, drain, time);
  noteEvent(state, kind, seat, time, null, lost);
}

// Nobody shot the last pillar in time. That may just be a mix-up over which "four", so it costs
// less than a shot off the beat.
export function closeVolley(state, time) {
  const pillar = state.volley.shots.indexOf(null);
  failVolley(state, builderOf(state, pillar), state.volley.beat, "missing", SHAKY_DRAIN_MILLISECONDS, time);
}

// All three cubes broke together: the old platforms vanish, new ones form, and the "four"
// carries the climber up to them.
function formPlatforms(state, seat, time) {
  const grade = worstGrade(state.volley.shots);
  const { beat } = state.volley;
  const mark = state.marks[state.level];
  mark.shot = grade;
  let lost = 0;
  if (grade === "early" || grade === "late") {
    lost = drainSand(state, SHAKY_DRAIN_MILLISECONDS, time);
  }
  state.isFormed = true;
  state.formedBeat = beat;
  state.volley = freshVolley(null, beat);
  state.step = 0;
  state.lastBeat = beat;
  state.imps = null;
  noteEvent(state, "formed", seat, time, grade, lost);
  scheduleBot(state, climberSeat(state), time);
}

// When the volley that has begun is given up, or null.
export function volleyEnd(state) {
  if (state.volley.beat === null) {
    return null;
  }
  return beatTime(state.beatAt, state.volley.beat) + OLDEST_PRESS_MILLISECONDS;
}

// Shoots this climb's cube on your pillar. `when` is the moment of the press on the beat.
// Pillars left to bots, and alone both others, fire along with it.
function shootCube(state, seat, when, time) {
  if (!isVolleyOpen(state)) {
    return false;
  }
  let pillar = 0;
  if (state.fixed.isParty) {
    ({ pillar } = state.roles[seat]);
    if (pillar === null || state.areas[seat] !== pillar) {
      return false;
    }
  }
  const beat = nearestFour(state.beatAt, when);
  if (beat <= state.volley.closedBeat || state.volley.shots[pillar] !== null) {
    return false;
  }
  const error = when - beatTime(state.beatAt, beat);
  const grade = gradeOf(error, SHOT_WINDOW_MILLISECONDS);
  if (grade === "off") {
    let kind = "tooLate";
    if (error < 0) {
      kind = "tooEarly";
    }
    failVolley(state, seat, beat, kind, MISS_DRAIN_MILLISECONDS, time);
    return true;
  }
  state.volley.beat = beat;
  state.volley.shots[pillar] = grade;
  for (let other = 0; other < PILLAR_COUNT; other += 1) {
    if (state.volley.shots[other] !== null) {
      continue;
    }
    if (!state.fixed.isParty) {
      state.volley.shots[other] = grade;
    } else if (isBotPillar(state, other)) {
      state.volley.shots[other] = gradeOf(botError(state, builderOf(state, other), beat), SHOT_WINDOW_MILLISECONDS);
    }
  }
  if (state.volley.shots.includes(null)) {
    noteEvent(state, "shot", seat, time, grade);
  } else {
    formPlatforms(state, seat, time);
  }
  return true;
}

// ---------------------------------------------------------------------------
// The climb
// ---------------------------------------------------------------------------

// Whether this seat is the climber, in the area of the lit plate.
export function isAtClimb(state, seat) {
  return seat === climberSeat(state) && state.areas[seat] === roundData(state).lit;
}

// The climber goes back to the ground. The platforms stay.
function leavePlatforms(state, seat) {
  if (seat === climberSeat(state)) {
    state.step = 0;
    state.grabUntil = null;
  }
}

// Takes Absolute Temporality from the lit plate.
function takeBuff(state, seat, time) {
  if (state.phase !== "climb" || state.hasBuff || !isAtClimb(state, seat)) {
    return false;
  }
  state.hasBuff = true;
  state.limitAt = time + CLIMB_LIMIT_MILLISECONDS;
  state.volley = freshVolley(time, -1);
  noteEvent(state, "buff", seat, time);
  scheduleBots(state, time);
  return true;
}

// Until when the last "four" keeps the climber in the air, or null when they stand. Whoever
// jumped on the "four", or was carried up by a volley on it, isn't thrown. You can jump on from
// the air, but you can't take hold of the cube there.
export function thrownUntil(state, when) {
  if (state.beatAt === null) {
    return null;
  }
  const four = lastFour(state.beatAt, when);
  if (four === null || state.lastBeat === four) {
    return null;
  }
  const until = beatTime(state.beatAt, four) + THROWN_MILLISECONDS;
  if (when >= until) {
    return null;
  }
  return until;
}

// Jumps for the next platform on a beat, to a side: 0 left, 1 straight on, 2 right. Off the
// beat you stumble and stay where you are. To the wrong side you fall one platform down.
function jump(state, seat, lane, when, time) {
  if (!state.isFormed || !isAtClimb(state, seat) || state.step >= PLATFORM_COUNT) {
    return null;
  }
  const beat = nearestBeat(state.beatAt, when);
  if (beat <= state.lastBeat) {
    return null;
  }
  const grade = gradeOf(when - beatTime(state.beatAt, beat), JUMP_WINDOW_MILLISECONDS);
  if (grade === "off") {
    noteEvent(state, "stumble", seat, time);
    return STUMBLE_MILLISECONDS;
  }
  state.lastBeat = beat;
  if (lane !== roundData(state).lanes[state.level][state.step]) {
    state.step = Math.max(0, state.step - 1);
    noteEvent(state, "fell", seat, time);
    return FALL_MILLISECONDS;
  }
  const { jumps } = state.marks[state.level];
  if (jumps[state.step] === null) {
    jumps[state.step] = grade;
  } else {
    jumps[state.step] = worstGrade([jumps[state.step], grade]);
  }
  state.step += 1;
  if (state.step === PLATFORM_COUNT && state.imps === null) {
    state.imps = { hits: IMP_HITS, strikeAt: time + IMP_FIRST_STRIKE_MILLISECONDS };
  }
  noteEvent(state, "jump", seat, time, grade);
  return JUMP_MILLISECONDS;
}

// Shoots into the swarm at the top. Anybody can help.
function shootImps(state, seat, time) {
  if (state.imps === null || state.imps.hits === 0) {
    return false;
  }
  state.imps.hits -= 1;
  if (state.imps.hits === 0) {
    state.imps.strikeAt = null;
    noteEvent(state, "swarm", seat, time);
  }
  return true;
}

// The swarm strikes: a climber at the top has to begin their hold again.
export function impsStrike(state, time) {
  state.imps.strikeAt = time + IMP_STRIKE_MILLISECONDS;
  if (state.step === PLATFORM_COUNT) {
    if (state.grabUntil !== null) {
      state.grabUntil = null;
      scheduleBot(state, climberSeat(state), time);
    }
    noteEvent(state, "stung", climberSeat(state), time);
  }
}

// Begins to hold the white cube on the third platform.
function startGrab(state, seat, time) {
  if (!state.isFormed || seat !== climberSeat(state) || state.step !== PLATFORM_COUNT || state.grabUntil !== null || thrownUntil(state, time) !== null) {
    return false;
  }
  state.grabUntil = time + GRAB_MILLISECONDS;
  return true;
}

// The cube was held long enough: on to the next climb, or to Iatros. The climber stays up on the
// old platforms (`step` is left alone) until the next ones form, or they come down themselves.
export function finishGrab(state, time) {
  const mark = state.marks[state.level];
  mark.milliseconds = time - beatTime(state.beatAt, state.formedBeat);
  state.level += 1;
  state.grabUntil = null;
  state.imps = null;
  state.isFormed = false;
  noteEvent(state, "cube", climberSeat(state), time);
  if (state.level < LEVEL_COUNT) {
    state.volley = freshVolley(time, state.volley.closedBeat);
    scheduleBots(state, time);
    return;
  }
  state.phase = "damage";
  state.limitAt = null;
  state.sandLeft = Math.max(0, state.sandEndsAt - time);
  state.boss = {
    area: roundData(state).lit,
    openedAt: time,
    moveAt: time + BOSS_WALK_MILLISECONDS,
    endsAt: time + OPEN_MILLISECONDS,
    extensions: 0,
    slamAt: time + SLAM_AFTER_MILLISECONDS,
    clear: [],
  };
  scheduleBots(state, time);
}

// ---------------------------------------------------------------------------
// Iatros
// ---------------------------------------------------------------------------

// Iatros walks on: from the middle to the upper area, and from the others to the middle. He
// keeps at it for as long as he is open.
export function moveBoss(state, time) {
  if (state.boss.area === 1) {
    state.boss.area = 0;
  } else {
    state.boss.area = 1;
  }
  state.boss.moveAt = time + BOSS_WALK_MILLISECONDS;
  state.boss.slamAt = time + SLAM_AFTER_MILLISECONDS;
  state.boss.clear = [];
}

// Whether Iatros has raised his foot, and this seat stands where it will come down.
export function isUnderSlam(state, seat, time) {
  const { boss } = state;
  return boss !== null && boss.slamAt !== null && time >= boss.slamAt - SLAM_WARNING_MILLISECONDS && boss.area === state.areas[seat]
    && !boss.clear.includes(seat);
}

// Steps back from the slam that is coming.
function dodge(state, seat, time) {
  if (!isUnderSlam(state, seat, time)) {
    return false;
  }
  state.boss.clear.push(seat);
  return true;
}

// His foot comes down: whoever is still there lies on the ground for a moment.
export function slam(state, time) {
  let firstHit = null;
  for (let seat = 0; seat < state.fixed.seatCount; seat += 1) {
    if (!isUnderSlam(state, seat, time)) {
      continue;
    }
    state.knockedUntil[seat] = time + KNOCKED_MILLISECONDS;
    state.freeAt[seat] = Math.max(state.freeAt[seat], state.knockedUntil[seat]);
    leavePlatforms(state, seat);
    scheduleBot(state, seat, time);
    if (firstHit === null) {
      firstHit = seat;
    }
  }
  state.boss.slamAt = null;
  if (firstHit !== null) {
    noteEvent(state, "slam", firstHit, time);
  }
}

// A shot at Iatros from the area he is in. Once this opening's share of his health is gone he
// closes up; in the last round he can fall.
function fireAtBoss(state, seat, time) {
  if (state.phase !== "damage" || state.boss.area !== state.areas[seat]) {
    return false;
  }
  state.hits += 1;
  state.health -= 1;
  if (hitsAvailable(state) <= 0) {
    let kind = "closed";
    if (state.health === 0) {
      kind = "down";
    }
    noteEvent(state, kind, seat, time);
    finishRound(state, null, time);
  }
  return true;
}

// ---------------------------------------------------------------------------
// Every move
// ---------------------------------------------------------------------------

// Whether a value is a whole number from 0 up to (not including) `count`.
function isIndex(value, count) {
  return Number.isInteger(value) && value >= 0 && value < count;
}

// The moment on the beat that a jump or a shot at a cube is judged by. Alone it is always the
// move's own time less the lag that was set before the start. In a party it is the time the
// player pressed by their own clock, which is a little before the host heard of it.
function pressTime(state, action, time) {
  if (state.fixed.isParty) {
    return state.beatAt + action.b;
  }
  return time - state.lag;
}

// The two moves that go by the beat. Returns how long they take, or null when refused.
function performOnBeat(state, action, time) {
  const seat = action.g;
  if (state.phase !== "climb") {
    return null;
  }
  const when = pressTime(state, action, time);
  if (state.fixed.isParty && (!Number.isInteger(action.b) || when > time + PRESS_AHEAD_MILLISECONDS || when < time - OLDEST_PRESS_MILLISECONDS)) {
    return null;
  }
  if (time < state.freeAt[seat]) {
    return null;
  }
  if (action.k === "cube") {
    if (shootCube(state, seat, when, time)) {
      return { from: Math.min(when, time), wait: HAND_MILLISECONDS };
    }
    return null;
  }
  if (!isIndex(action.l, LANE_COUNT)) {
    return null;
  }
  const wait = jump(state, seat, action.l, when, time);
  if (wait === null) {
    return null;
  }
  return { from: Math.min(when, time), wait };
}

// Every other move of a seat. Returns how long it takes in milliseconds, or null when it
// wasn't possible; the state is changed only when it was.
function performPlain(state, action, time) {
  const seat = action.g;
  if (action.k === "walk") {
    if (!isIndex(action.a, AREA_COUNT) || action.a === state.areas[seat]) {
      return null;
    }
    state.areas[seat] = action.a;
    leavePlatforms(state, seat);
    return WALK_MILLISECONDS;
  }
  if (action.k === "drop") {
    if (state.grabUntil === null || seat !== climberSeat(state)) {
      return null;
    }
    state.grabUntil = null;
    return 0;
  }
  const doMove = {
    minotaur: () => { return shootMinotaur(state, seat, action.n, time); },
    take: () => { return takeChronons(state, seat); },
    ring: () => { return jumpThroughRing(state, seat, time); },
    crystal: () => { return shootCrystal(state, seat, time); },
    plate: () => { return takeBuff(state, seat, time); },
    imps: () => { return shootImps(state, seat, time); },
    grab: () => { return startGrab(state, seat, time); },
    dodge: () => { return dodge(state, seat, time); },
    fire: () => { return fireAtBoss(state, seat, time); },
  };
  if (!doMove[action.k]()) {
    return null;
  }
  return PLAIN_MILLISECONDS[action.k];
}

// How long the simple moves take.
const PLAIN_MILLISECONDS = {
  minotaur: SHOT_MILLISECONDS,
  take: HAND_MILLISECONDS,
  ring: RING_MILLISECONDS,
  crystal: SHOT_MILLISECONDS,
  plate: HAND_MILLISECONDS,
  imps: SHOT_MILLISECONDS,
  grab: 0,
  dodge: DODGE_MILLISECONDS,
  fire: SHOT_MILLISECONDS,
};

// Makes one move on a state that is already up to `time`. Returns whether it was
// legal; the state is changed only then.
export function performAction(state, action, time) {
  if (action.k === "w") {
    return true;
  }
  if (action.k === "go") {
    if (state.phase !== "intro") {
      return false;
    }
    startGame(state, action.o, time);
    return true;
  }
  if (action.k === "bot") {
    return handToBot(state, action.h, time);
  }
  const seat = action.g;
  // Whoever was away can always say that they are back, even with nothing else to do.
  if (action.k === "back") {
    state.actedAt[seat] = time;
    return isLive(state) && state.isAway[seat];
  }
  if (!isLive(state) || time < state.openAt) {
    return false;
  }
  if (action.k === "cube" || action.k === "jump") {
    const done = performOnBeat(state, action, time);
    if (done === null) {
      return false;
    }
    state.freeAt[seat] = Math.max(state.freeAt[seat], done.from + done.wait);
    state.actedAt[seat] = time;
    return true;
  }
  if (time < state.freeAt[seat]) {
    return false;
  }
  // Any other move lets go of the cube.
  const isHolding = state.grabUntil !== null && seat === climberSeat(state) && action.k !== "drop" && action.k !== "grab";
  const wait = performPlain(state, action, time);
  if (wait === null) {
    return false;
  }
  if (isHolding) {
    state.grabUntil = null;
  }
  state.freeAt[seat] = Math.max(state.freeAt[seat], time + wait);
  state.actedAt[seat] = time;
  return true;
}

// ---------------------------------------------------------------------------
// People who have gone away
// ---------------------------------------------------------------------------

// Since when the others have been waiting for this seat, or null. While they gather that's for
// whoever has poured nothing in yet, and while Iatros is open for everybody. In between it's the
// plate and the platforms for the climber, and an open volley for a builder. A runner is only
// missed after doing nothing all round. Somebody whose whole team is bots may take their time:
// nobody waits for them, but for a volley.
function waitedForSince(state, seat) {
  const hasCompany = state.humans.length >= 2;
  if (state.phase === "gather" && hasCompany && state.delivered[seat] === 0) {
    return state.openAt;
  }
  if (state.phase === "damage" && hasCompany) {
    return state.boss.openedAt;
  }
  if (state.phase !== "climb") {
    return null;
  }
  const { role, pillar } = state.roles[seat];
  if (role === "runner" && hasCompany && state.actedAt[seat] <= state.openAt) {
    return state.beatAt;
  }
  if (role === "builder" && isVolleyOpen(state) && state.volley.shots[pillar] === null) {
    return state.volley.openAt;
  }
  if (role !== "climber" || !hasCompany) {
    return null;
  }
  if (!state.hasBuff) {
    return state.beatAt;
  }
  if (state.isFormed) {
    return beatTime(state.beatAt, state.formedBeat);
  }
  return null;
}

// When this seat will be taken for somebody who has gone away, or null.
export function awayAt(state, seat) {
  if (!state.fixed.isParty || !isPresent(state, seat)) {
    return null;
  }
  const since = waitedForSince(state, seat);
  if (since === null) {
    return null;
  }
  // Before the count there's no hurry, and a newcomer may still be reading.
  if (state.actedAt[seat] <= state.openAt && state.phase !== "gather") {
    return since + NEVER_THERE_MILLISECONDS;
  }
  return Math.max(since, state.actedAt[seat]) + AWAY_MILLISECONDS;
}

// From now on a bot does this person's job, in the next rounds too, until they are back.
export function markAway(state, seat, time) {
  state.isAway[seat] = true;
  scheduleBot(state, seat, time);
}

// The person made a move themselves: the seat is theirs again.
export function welcomeBack(state, seat) {
  state.isAway[seat] = false;
  state.botAt[seat] = null;
}

// Somebody left the party: a bot takes their seat and goes on with their job. The last
// person can't be replaced.
function handToBot(state, seat, time) {
  if (!state.fixed.isParty || !isHuman(state, seat) || state.humans.length < 2) {
    return false;
  }
  state.humans = state.humans.filter((other) => {
    return other !== seat;
  });
  state.isAway[seat] = false;
  scheduleBot(state, seat, time);
  return true;
}
