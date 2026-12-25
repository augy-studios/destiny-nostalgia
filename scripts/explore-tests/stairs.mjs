// The way down in Restricted: an unbroken floor from both halves of the hall
// through the red passage and down to the basement, doors that open and shut for
// the eye, and a game that never hears of any of it.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createFlight } from "../../main-site/js/explore/flight.js";
import { mapById } from "../../main-site/js/explore/places.js";
import { room } from "../../main-site/js/explore/rooms/crypt-security.js";
import {
  ceilingAt, depthShareAt, DIP, DOORS, FOOT, HEAD, isDoorWanted, MOUTH, ownAirAt, partAt, slopeAt, TUNNEL,
} from "../../main-site/js/explore/rooms/crypt-security-stairs-plan.js";
import { basementLight } from "../../main-site/js/play/crypt-security-scene-basement.js";
import { BASEMENT_CEILING, BASEMENT_FLOOR, PILLAR, WAY_DOWN } from "../../main-site/js/play/crypt-security-scene-plan.js";

const PLAY = new URL("../../main-site/js/play/", import.meta.url);
// From the hall through a round door, down the stairs and the tunnel, past the
// terminal and round the end of the long wall into one half of the basement.
const WAY = [[6.5, 19.7], [0, 19.7], [0, 5], [3.4, 0], [3.4, -5.6], [9, -6.5]];
// The most the ground may rise or fall within five centimetres.
const MOST_STEP = 0.06;

// Walks the way on one side and calls check(height, before, name) every few centimetres.
function walk(side, check) {
  const groundAt = room.createGround({});
  let height = 0;
  for (let index = 0; index < WAY.length - 1; index += 1) {
    const [fromX, fromZ] = WAY[index];
    const [toX, toZ] = WAY[index + 1];
    const count = Math.ceil(Math.hypot(toX - fromX, toZ - fromZ) / 0.05);
    for (let step = 0; step <= count; step += 1) {
      const x = side * (fromX + ((toX - fromX) * step) / count);
      const z = fromZ + ((toZ - fromZ) * step) / count;
      const ground = groundAt(x, z, height + 0.6);
      assert.equal(ground.kind, "land", `${x}, ${z} has a floor`);
      check(ground.height, height, `${x.toFixed(2)}, ${z.toFixed(2)}`);
      ({ height } = ground);
    }
  }
  return height;
}

export function testWayDownIsUnbroken() {
  for (const side of [-1, 1]) {
    const end = walk(side, (height, before, name) => {
      assert.ok(Math.abs(height - before) <= MOST_STEP, `${name}: from ${before} to ${height}`);
    });
    assert.equal(end, BASEMENT_FLOOR);
  }
}

// An orb that looks down the stairs and flies ahead follows them to the
// basement, and one that looks up them comes back to the passage.
export function testOrbFliesTheStairs() {
  const map = mapById("restricted");
  const groundAt = room.createGround({});
  function fly(start, isThere) {
    const flight = createFlight({ start, map, groundAt });
    for (let step = 0; step < 900 && !isThere(flight.place); step += 1) {
      flight.input.ahead = 1;
      flight.step(1 / 60, false);
      const { y, z } = flight.place;
      if (z > FOOT && z < HEAD) {
        assert.ok(y > slopeAt(z) + 0.3 && y < ceilingAt(z), `on the stairs at ${z}: ${y}`);
      }
    }
    assert.ok(isThere(flight.place));
  }
  fly({ at: [0, 0.9, 17.8], yaw: 0, pitch: -0.74 }, (place) => { return place.z < 7 && place.y < BASEMENT_FLOOR + 1.6; });
  fly({ at: [0, -4.9, 10.9], yaw: Math.PI, pitch: 0.74 }, (place) => { return place.z > 17.6 && place.y > 0.3; });
}

// Somebody who just flies level through the third door slides down along the
// steps, at every speed; whoever asks to rise still leaves through the floor.
export function testStairsLeadDown() {
  const map = mapById("restricted");
  for (let speedStep = 0; speedStep < 5; speedStep += 1) {
    const flight = createFlight({ start: { at: [0, 1.5, 18.2], yaw: 0, pitch: 0 }, map, groundAt: room.createGround({}) });
    flight.speedStep = speedStep;
    for (let step = 0; step < 1800 && flight.place.z > 8; step += 1) {
      flight.input.ahead = 1;
      flight.step(1 / 30, false);
      const { eye, place } = flight;
      // Further south the leaning wall with the open door is over it.
      if (place.z > MOUTH && place.z < DIP.south + 0.9) {
        assert.ok(eye.y < ceilingAt(place.z), `speed ${speedStep}: the eye is under the ceiling at ${place.z}`);
      }
    }
    assert.ok(flight.place.z <= 8 && flight.place.y < BASEMENT_CEILING - 1);
  }
  const riser = createFlight({ start: { at: [0, -2, 13], yaw: 0, pitch: 0 }, map, groundAt: room.createGround({}) });
  for (let step = 0; step < 120; step += 1) {
    riser.input.rise = 1;
    riser.step(1 / 30, false);
  }
  assert.ok(riser.place.y > 1, "it rose into the hall");
}

// Over the stairs lies the hall, and beside them the basement, as before.
export function testRestIsAsBefore() {
  const groundAt = room.createGround({});
  assert.equal(groundAt(2, 13, 0.6).height, 0);
  assert.equal(groundAt(4, 13, -4).height, BASEMENT_FLOOR);
  assert.equal(groundAt(-9, 3, 0.6).height, 0);
}

// The openings in both floors are just where the stairs go through, and the
// stairs stay under the hall's floor until they are behind the slanting slab.
export function testOpeningsFit() {
  const { hallOpening, ceilingOpening } = WAY_DOWN;
  assert.equal(hallOpening.south, HEAD);
  assert.ok(ceilingAt(hallOpening.north) < 0);
  assert.ok(Math.abs(ceilingOpening.north - MOUTH) < 0.02);
  assert.ok(Math.abs(slopeAt(ceilingOpening.south) - BASEMENT_CEILING) < 0.02);
  // The slab leans from z 14 at the floor to 15.6 at 5.7 metres.
  for (let z = DIP.north; z <= DIP.south; z += 0.05) {
    assert.ok(z - 14 > ceilingAt(z) * (1.6 / 5.7), `the stairs stay behind the slab at ${z}`);
  }
  // Two metres of room everywhere over the steps.
  for (let z = FOOT; z < HEAD - 0.6; z += 0.05) {
    assert.ok(ceilingAt(z) - slopeAt(z) > 2, `room over the steps at ${z}`);
  }
}

// Every part of the way is known as itself, and its neighbours are not.
export function testPartsAreKnown() {
  assert.equal(partAt({ x: 0, y: 1.3, z: 19.5 }), "passage");
  assert.equal(partAt({ x: 0, y: -1, z: 14.6 }), "stairs");
  assert.equal(partAt({ x: 0, y: -4.4, z: 9 }), "tunnel");
  assert.equal(partAt({ x: 6, y: 1.3, z: 19.7 }), null);
  assert.equal(partAt({ x: 0, y: -4.4, z: 5 }), null);
  assert.equal(partAt({ x: 4, y: -4.4, z: 9 }), null);
  assert.equal(partAt({ x: 1, y: 1.3, z: 12 }), null);
  // The way is known without a gap from the passage to the tunnel's door.
  for (let z = 19; z > DOORS.basement.at[2]; z -= 0.05) {
    assert.notEqual(partAt({ x: 0, y: slopeAt(z) + 1.1, z }), null, `at ${z}`);
  }
  assert.ok(TUNNEL.south > FOOT);
}

export function testDoorsAndAir() {
  assert.ok(isDoorWanted("east", { x: 6.5, y: 1.5, z: 19.7 }, false));
  assert.ok(!isDoorWanted("west", { x: 6.5, y: 1.5, z: 19.7 }, false));
  assert.ok(!isDoorWanted("east", { x: 15, y: 1.5, z: 12 }, true));
  // In the middle of the passage only the third door opens.
  const middle = { x: 0, y: 1.4, z: 19 };
  assert.deepEqual(Object.keys(DOORS).filter((name) => { return isDoorWanted(name, middle, false); }), ["stairs"]);
  // Nobody in the hall opens the doors under or behind its walls.
  assert.ok(!isDoorWanted("stairs", { x: 1, y: 1.4, z: 13.8 }, false));
  assert.ok(!isDoorWanted("basement", { x: 0.8, y: -1.4, z: 6 }, false));
  assert.ok(isDoorWanted("basement", { x: 0, y: -4.4, z: 3 }, false));
  assert.equal(depthShareAt(1.05), 0);
  assert.equal(depthShareAt(BASEMENT_CEILING), 1);
  assert.equal(ownAirAt({ x: 3.35, z: 19.7 }), 0);
  assert.equal(ownAirAt({ x: 0, z: 14 }), 1);
  assert.equal(ownAirAt({ x: 0, z: 6.4 }), 0);
}

// The game's scene keeps its floors, its basement and its own doors.
export async function testGameSceneIsUnchanged() {
  const scene = await readFile(new URL("crypt-security-scene.js", PLAY), "utf8");
  assert.match(scene, /let wayDown = null;\s+if \(explorer !== null\) \{\s+wayDown = WAY_DOWN;/);
  assert.match(scene, /of pick\(explorer === null, vaults, \[\]\)/);
  const upstairs = await readFile(new URL("crypt-security-scene-upstairs.js", PLAY), "utf8");
  assert.match(upstairs, /if \(wayDown === null\) \{\s+addShortWay\(model, door\);/);
  assert.deepEqual(PILLAR, [0, 4.4]);
  // The game lights its own middle with three lamps, Explore with those of the way down.
  const shared = basementLight().lamps.length - 3;
  assert.equal(shared, 29);
  assert.equal(basementLight(WAY_DOWN).lamps.length, shared + WAY_DOWN.lamps.length);
}
