// The secret place of Explore: that nothing gives it away, that nobody gets there
// by accident, that the way there and back works, and the place itself.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { exploreOptions } from "../../main-site/js/explore/options.js";
import { EXPLORE_MAPS, mapById, mapPicture, mapsToShow, openMaps } from "../../main-site/js/explore/places.js";
import { ARM_END, BEAM, BLADE, DAIS_HEIGHT, POOL_REACH, WATER_HEIGHT, isInPool, stoneHeightAt } from "../../main-site/js/explore/rooms/galaxy-pools-plan.js";
import { makeQuarter } from "../../main-site/js/explore/rooms/galaxy-pools-stone.js";
import { room } from "../../main-site/js/explore/rooms/galaxy-pools.js";
import { GATHER_SECONDS, SECRET_MAP_ID, SHARD_DISTANCE, SHARD_PLACES, createSecretWay, hasSecretButton } from "../../main-site/js/explore/secret-way.js";
import * as THREE from "../../main-site/vendor/three/three.site.r187b.min.js";

const FRAME = 1 / 60;
const HOME = mapById("edz");
const SECRET = mapById(SECRET_MAP_ID);

// Reads a file of the project.
function readProject(path) {
  return readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
}

// Feels the way from one place for some seconds, as a hovering orb would.
// Returns how light it was at most and whether it went through.
function hover(way, place, seconds, isReduced = false) {
  const orb = { ...place };
  let most = 0;
  let throughAfter = null;
  for (let time = 0; time < seconds; time += FRAME) {
    const { share, moveX, moveY, moveZ, isThrough } = way.feel(orb, FRAME, isReduced);
    orb.x += moveX;
    orb.y += moveY;
    orb.z += moveZ;
    most = Math.max(most, share);
    if (isThrough) {
      assert.equal(throughAfter, null, "it says so once");
      throughAfter = time;
    }
  }
  return { most, throughAfter, orb };
}

function placeOf({ at }) {
  return { x: at[0], y: at[1], z: at[2] };
}

// No list has it before it is found, and nothing public names it.
export function testSecrecy() {
  assert.equal(SECRET.isSecret, true);
  assert.equal(EXPLORE_MAPS.filter((map) => { return map.isSecret === true; }).length, 1);
  assert.ok(!openMaps().includes(SECRET));
  for (const nothing of [false, undefined, null, "yes", 1]) {
    assert.deepEqual(mapsToShow(nothing), openMaps());
  }
  assert.deepEqual(mapsToShow(true), [...openMaps(), SECRET]);
  assert.equal(exploreOptions.get().hasFoundSecret, false);
  for (const file of ["README.md", "scripts/README.md", "main-site/index.html", "main-site/js/explore/picker.js", "main-site/js/party.js", "main-site/api/page.js", "main-site/js/games/soundtrack-places.js"]) {
    if (existsSync(fileURLToPath(new URL(`../../${file}`, import.meta.url)))) {
      const text = readProject(file);
      assert.ok(!/galaxy.?pools/i.test(text), `${file} doesn't mention it`);
    }
  }
  assert.ok(existsSync(fileURLToPath(new URL(`../../main-site${mapPicture(SECRET)}`, import.meta.url))));
}

// None of the usual places is anywhere near it, and flying past at the greatest
// speed, or turning round in time, does nothing.
export function testNoAccident() {
  for (const place of [...HOME.starts, ...HOME.spots]) {
    const orb = placeOf(place);
    const nearest = Math.min(...SHARD_PLACES.map(([x, y, z]) => { return Math.hypot(x - orb.x, y - orb.y, z - orb.z); }));
    assert.ok(nearest > 200, `${place.at} is ${Math.round(nearest)} m away`);
    assert.equal(hover(createSecretWay("edz"), orb, 4).most, 0);
  }
  const [x, y, z] = SHARD_PLACES[SHARD_PLACES.length >> 1];
  // Somebody set down right there by a jump, and never away from it.
  assert.equal(hover(createSecretWay("edz"), { x, y, z }, 6).most, 0, "asleep at first");
  const way = createSecretWay("edz");
  hover(way, placeOf(HOME.starts[0]), 1);
  assert.equal(hover(way, { x, y, z }, GATHER_SECONDS * 0.6).throughAfter, null, "it takes its time");
  assert.equal(hover(way, placeOf(HOME.starts[0]), 1).throughAfter, null);
  assert.equal(way.feel(placeOf(HOME.starts[0]), FRAME, false).share, 0, "the light goes again");
  for (const map of EXPLORE_MAPS) {
    if (map !== HOME && map !== SECRET) {
      assert.equal(createSecretWay(map.id), null, map.id);
    }
  }
  assert.equal(createSecretWay("__proto__"), null);
}

// The button to it is only on the map with the way there, once that was found.
export function testSecretButton() {
  for (const map of EXPLORE_MAPS) {
    assert.equal(hasSecretButton(map.id, true), map === HOME, map.id);
    assert.equal(hasSecretButton(map.id, false), false, map.id);
  }
}

// All over the Shard it takes you, gently, and with reduced motion without a pull.
export function testWayThere() {
  // Where the owner's picture was taken: beside the torn underside.
  const besideIt = SHARD_PLACES.map(([x, y, z]) => { return { x: x + 6, y: y - 8, z: z + 14 }; });
  for (const place of besideIt) {
    for (const isReduced of [false, true]) {
      const way = createSecretWay("edz");
      hover(way, placeOf(HOME.starts[0]), 0.1);
      const { throughAfter, orb } = hover(way, place, 3, isReduced);
      assert.ok(throughAfter > 0.8 && throughAfter < 1.8, `after ${throughAfter} s`);
      const moved = Math.hypot(orb.x - place.x, orb.y - place.y, orb.z - place.z);
      assert.ok(moved < 9, `drawn ${moved.toFixed(1)} m`);
      if (isReduced) {
        assert.equal(moved, 0);
      }
    }
  }
  // Somebody who flew round it finds the way at its dim back as well.
  const behind = createSecretWay("edz");
  hover(behind, placeOf(HOME.starts[0]), 0.1);
  assert.ok(hover(behind, { x: -161, y: 40, z: -490 }, 3).throughAfter !== null, "from behind");
  const [x, y, z] = SHARD_PLACES[0];
  const way = createSecretWay("edz");
  hover(way, placeOf(HOME.starts[0]), 0.1);
  assert.equal(hover(way, { x: x - SHARD_DISTANCE - 3, y, z }, 3).most, 0, "not from further away");
  assert.ok(GATHER_SECONDS >= 1);
}

// The middle of the pool and the beam lead home; the rest of the place doesn't.
export function testWayHome() {
  for (const place of [{ x: 0.4, y: WATER_HEIGHT, z: 0.3 }, { x: 2, y: 90, z: -1 }]) {
    const way = createSecretWay(SECRET_MAP_ID);
    assert.equal(way.to, "edz");
    assert.equal(hover(way, placeOf(SECRET.starts[0]), 1).most, 0);
    assert.ok(hover(way, place, 3).throughAfter !== null);
  }
  for (const place of [...SECRET.starts, ...SECRET.spots]) {
    const way = createSecretWay(SECRET_MAP_ID);
    hover(way, { x: 40, y: 5, z: 40 }, 0.1);
    assert.equal(hover(way, placeOf(place), 4).most, 0, `${place.at}`);
  }
  assert.ok(BEAM.bottom > DAIS_HEIGHT + BLADE.height * 2, "the beam hangs high over the blades");
}

// Where one can stand, and where nothing is.
export function testPoolGround() {
  assert.ok(isInPool(0, 0) && !isInPool(POOL_REACH + 0.2, 0));
  assert.equal(stoneHeightAt(ARM_END * 3, 0), null, "nothing out in the dark");
  const groundAt = room.createGround();
  for (const { at: [x, y, z] } of [...SECRET.starts, ...SECRET.spots]) {
    const ground = groundAt(x, z);
    if (ground.kind !== "none" && y > -5) {
      assert.ok(y - ground.height > 0.5 && y - ground.height < 80, `${[x, y, z]} is above ${ground.height}`);
    }
  }
  assert.equal(groundAt(0, 0).kind, "water");
  // The stairs climb all the way from the channel to the pool.
  let before = groundAt(0, 28).height;
  for (let z = 28; z > POOL_REACH + 0.3; z -= 0.1) {
    const { kind, height } = groundAt(0, z);
    assert.equal(kind, "land");
    assert.ok(height - before > -0.6 && height - before < 0.5, `a step at ${z.toFixed(1)}`);
    before = height;
  }
  // The star is the same from all four sides.
  for (const [x, z] of [[3, 20], [12, 14], [30, 1], [8, 33]]) {
    const heights = [[x, z], [z, -x], [-x, -z], [-z, x]].map(([right, back]) => { return stoneHeightAt(right, back); });
    for (const height of heights) {
      assert.ok(height === heights[0] || Math.abs(height - heights[0]) < 0.001, `${heights}`);
    }
  }
}

// The stone is whole, and light enough for a phone.
export function testPoolStone() {
  const most = { high: 70000, medium: 32000, low: 11000 };
  for (const [quality, limit] of Object.entries(most)) {
    const quarter = makeQuarter(THREE, quality);
    const place = quarter.getAttribute("position");
    assert.ok(place.count / 3 < limit, `${quality}: ${place.count / 3} triangles`);
    for (const name of ["position", "normal", "look"]) {
      assert.ok(quarter.getAttribute(name).array.every(Number.isFinite), `${quality} ${name}`);
      assert.equal(quarter.getAttribute(name).count, place.count);
    }
  }
}
