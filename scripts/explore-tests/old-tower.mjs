// The ruin of the old Tower on the wall, seen from the Tower of Destiny 2: that flying
// there leads to the old Tower, that nobody gets there by accident, that it stands where
// it should, and that the camera sees as far as both Towers' scenery reaches.
import assert from "node:assert/strict";
import { CRUISE_SPEED, farSpeedScale, gapTo } from "../../main-site/js/explore/limits.js";
import { EXPLORE_MAPS, mapById, openMaps } from "../../main-site/js/explore/places.js";
import { makeFar as makeFarOne } from "../../main-site/js/explore/rooms/tower-one-far.js";
import { makeFar as makeFarTwo } from "../../main-site/js/explore/rooms/tower-two-far.js";
import { OLD_TOWER, fromOld, intoOld, wallsAt } from "../../main-site/js/explore/rooms/tower-two-old-plan.js";
import { HINT_DISTANCE, OLD_TOWER_DISTANCE, OLD_TOWER_HINT, OLD_TOWER_MAP_ID, createOldTowerWay, toOldTower } from "../../main-site/js/explore/rooms/tower-two-old-way.js";
import { buildOldTower } from "../../main-site/js/explore/rooms/tower-two-old.js";
import { WALL } from "../../main-site/js/explore/rooms/tower-two-plan.js";
import { createWelder } from "../../main-site/js/explore/rooms/tower-two-welder.js";
import { GATHER_SECONDS } from "../../main-site/js/explore/secret-way.js";
import { farView } from "../../main-site/js/explore/view-far.js";
import * as THREE from "../../main-site/vendor/three/three.site.r187b.min.js";

const FRAME = 1 / 60;
const HOME = mapById("tower-two");
const RAIL = { x: 12, y: 1.7, z: 33 };
const BY_HAND = { isReduced: false, isGliding: false, isShut: false };

function placeOf({ at }) {
  return { x: at[0], y: at[1], z: at[2] };
}

// How far a place is from the ruin.
function farFrom(place) {
  const nearest = {};
  toOldTower(place, nearest);
  return nearest.distance;
}

// Flies from one place straight to another, some metres a second. Returns what the way
// said: { hints, throughAt, seconds, most }.
function fly(way, from, to, speed, how = BY_HAND) {
  const long = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
  const place = { ...from };
  const story = { hints: 0, throughAt: null, seconds: 0, most: 0 };
  let done = 0;
  while (done < long && story.throughAt === null) {
    done += speed * farSpeedScale(gapTo(HOME, place.x, place.y, place.z)) * FRAME;
    story.seconds += FRAME;
    const share = Math.min(done / long, 1);
    for (const axis of ["x", "y", "z"]) {
      place[axis] = from[axis] + (to[axis] - from[axis]) * share;
    }
    const { isNear, isThrough, share: light } = way.feel(place, FRAME, how);
    story.hints += Number(isNear);
    story.most = Math.max(story.most, light);
    if (isThrough) {
      story.throughAt = { ...place };
    }
  }
  return story;
}

const [middleX, middleY, middleZ] = fromOld([0, 60, 0]);
const MIDDLE = { x: middleX, y: middleY, z: middleZ };

// From the Courtyard's rail straight to the ruin: a hint, then the light, then through.
export function testFlightToTheOldTower() {
  assert.equal(OLD_TOWER_MAP_ID, "tower-one");
  assert.ok(openMaps().includes(mapById(OLD_TOWER_MAP_ID)) && openMaps().includes(HOME), "both stay in the list");
  assert.ok(!/secret|galaxy/i.test(OLD_TOWER_HINT) && !OLD_TOWER_HINT.includes("\u2014"));
  for (const isReduced of [false, true]) {
    const calm = fly(createOldTowerWay("tower-two"), RAIL, MIDDLE, CRUISE_SPEED, { ...BY_HAND, isReduced });
    assert.equal(calm.hints, 1, "told once");
    assert.ok(calm.throughAt !== null, "it goes through");
    assert.ok(calm.seconds > 15 && calm.seconds < 50, `after ${calm.seconds.toFixed(1)} s`);
    const racing = fly(createOldTowerWay("tower-two"), RAIL, MIDDLE, CRUISE_SPEED * 2.5, { ...BY_HAND, isReduced });
    assert.ok(racing.throughAt !== null && racing.seconds < 22, `racing ${racing.seconds.toFixed(1)} s`);
  }
  for (const map of EXPLORE_MAPS) {
    assert.equal(createOldTowerWay(map.id) !== null, map === HOME, map.id);
  }
  assert.equal(createOldTowerWay("__proto__"), null);
}

// Starts and spots are well away, and a glide or a jump there does nothing.
export function testNobodyGoesByAccident() {
  for (const place of [...HOME.starts, ...HOME.spots]) {
    assert.ok(farFrom(placeOf(place)) > HINT_DISTANCE + 5, `${place.at} is ${Math.round(farFrom(placeOf(place)))} m away`);
  }
  const beside = { x: MIDDLE.x - 50, y: MIDDLE.y, z: MIDDLE.z };
  assert.ok(farFrom(beside) < OLD_TOWER_DISTANCE);
  // A glide right across it, and then resting beside it.
  const glided = createOldTowerWay("tower-two");
  const story = fly(glided, RAIL, beside, 80, { ...BY_HAND, isGliding: true });
  assert.deepEqual([story.hints, story.throughAt, story.most], [0, null, 0]);
  for (let time = 0; time < 4; time += FRAME) {
    assert.equal(glided.feel(beside, FRAME, BY_HAND).share, 0, "asleep after a glide");
  }
  // Out and back by hand wakes it.
  fly(glided, beside, RAIL, 20);
  assert.ok(fly(glided, RAIL, MIDDLE, 20).throughAt !== null);
  // A jump, as with reduced motion.
  const jumped = createOldTowerWay("tower-two");
  jumped.feel(RAIL, FRAME, BY_HAND);
  for (let time = 0; time < 4; time += FRAME) {
    assert.equal(jumped.feel(beside, FRAME, BY_HAND).share, 0, "asleep after a jump");
  }
  // Turning round in time.
  const turned = createOldTowerWay("tower-two");
  turned.feel({ x: beside.x - 60, y: beside.y, z: beside.z }, FRAME, BY_HAND);
  fly(turned, { x: beside.x - 45, y: beside.y, z: beside.z }, beside, 60);
  for (let time = 0; time < GATHER_SECONDS * 0.4; time += FRAME) {
    assert.equal(turned.feel(beside, FRAME, BY_HAND).isThrough, false);
  }
  assert.ok(fly(turned, beside, RAIL, 40).throughAt === null);
  assert.equal(turned.feel(RAIL, FRAME, BY_HAND).share, 0, "the light goes again");
}

// A guest of a party is told, but only the host goes, and takes everybody along.
export function testOldTowerIsShutForGuests() {
  const way = createOldTowerWay("tower-two");
  const story = fly(way, RAIL, MIDDLE, CRUISE_SPEED * 2, { ...BY_HAND, isShut: true });
  assert.deepEqual([story.hints, story.throughAt, story.most], [1, null, 0]);
}

// It stands on the wall, in the east, and what is drawn is where the light gathers.
export function testOldTowerStandsOnTheWall() {
  const [x, , z] = OLD_TOWER.foot;
  assert.ok(Math.abs(Math.hypot(x, z - WALL.z) - WALL.radius) < 20, "on the ring of the wall");
  assert.ok(x > 200, "to the left of the City");
  const back = intoOld(fromOld([3, 50, -7]));
  assert.ok(Math.hypot(back[0] - 3, back[1] - 50, back[2] + 7) < 0.0001);
  assert.ok(fromOld([0, 0, 10])[2] > OLD_TOWER.foot[2] && fromOld([0, 100, 0])[2] < OLD_TOWER.foot[2], "it leans away from the City");
  assert.ok(wallsAt(0)[0] > wallsAt(119)[0], "narrower to its top");
  const most = { 0: 3200, 1: 6400, 2: 24000 };
  for (const [detail, limit] of Object.entries(most)) {
    const welder = createWelder(Number(detail));
    const shine = buildOldTower(welder);
    assert.ok(welder.count() < limit, `detail ${detail}: ${welder.count()} triangles`);
    assert.ok(shine.flat().every(Number.isFinite));
    const { array } = welder.finish(THREE).getAttribute("position");
    assert.ok(array.every(Number.isFinite));
  }
}

// From anywhere, the far plane lies behind the last mountain of both Towers.
export function testTowersAreNotCutOff() {
  for (const [id, makeFar] of [["tower-one", makeFarOne], ["tower-two", makeFarTwo]]) {
    const map = mapById(id);
    const { array } = makeFar(THREE, 0).getAttribute("position");
    let reach = 0;
    for (let index = 0; index < array.length; index += 3) {
      reach = Math.max(reach, Math.hypot(array[index] - map.centre[0], array[index + 1] - map.centre[1], array[index + 2] - map.centre[2]));
    }
    assert.ok(map.backdropReach >= reach, `${id}: scenery up to ${Math.round(reach)} m, but backdropReach is ${map.backdropReach}`);
    for (const out of [0, 100, 240, 1000, 5000, 20000, 90000]) {
      const eye = { x: map.centre[0], y: map.centre[1] + out * 0.6, z: map.centre[2] - out * 0.8 };
      assert.ok(farView(eye, map).far > (reach + out) * 1.02, `${id} from ${out} m`);
    }
  }
}
