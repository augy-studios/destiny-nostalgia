// The way down under the street of Ishtar Chronoscopic Analysis: the door
// opens and shuts by itself, an orb flies down without a hole in the floor,
// only what can be seen is drawn, and nothing sticks out where it shouldn't.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createFlight } from "../../main-site/js/explore/flight.js";
import { HOVER_HEIGHT } from "../../main-site/js/explore/limits.js";
import { mapById } from "../../main-site/js/explore/places.js";
import { room } from "../../main-site/js/explore/rooms/reestablish-power.js";
import { createShaft } from "../../main-site/js/explore/rooms/reestablish-power-shaft.js";
import { buildHall } from "../../main-site/js/explore/rooms/reestablish-power-shaft-hall.js";
import { COLLAR, HALL, LANDING, LOW_FLOOR, SHAFT, VENT, isInShaft, roomAt } from "../../main-site/js/explore/rooms/reestablish-power-shaft-plan.js";
import { buildSlope } from "../../main-site/js/explore/rooms/reestablish-power-shaft-slope.js";
import { hatchLeaves } from "../../main-site/js/play/reestablish-power-scene-cables.js";
import { createRandom } from "../../main-site/js/play/reestablish-power-scene-paint.js";
import { createShaper } from "../../main-site/js/play/reestablish-power-scene-shapes.js";

const PLAY = new URL("../../main-site/js/play/", import.meta.url);
const THREE_FOLDER = new URL("../../main-site/vendor/three/", import.meta.url);
const FRAME = 1 / 30;
const map = mapById("ishtar-chronoscopic-analysis");

// Lets an eye stay at a place for some seconds.
function stay(shaft, eye, seconds) {
  for (let time = 0; time < seconds; time += FRAME) {
    shaft.step(eye, FRAME);
  }
}

export function testShaftDoor() {
  const shaft = createShaft();
  const far = { x: 1, y: 1.8, z: 60 };
  const near = { x: 1, y: 1.8, z: 14 };
  stay(shaft, far, 1);
  assert.equal(shaft.travel, 0, "shut from down the street");
  const spot = map.spots.find(({ id }) => { return id === "hatch"; });
  stay(shaft, { x: spot.at[0], y: spot.at[1] + 0.45, z: spot.at[2] }, 2);
  assert.equal(shaft.travel, 0, "still shut where one lands to look at it");
  assert.equal(shaft.floorAt(0, 7, 1), undefined, "the shut door is street");
  stay(shaft, near, 0.5);
  assert.ok(shaft.travel > 0 && shaft.travel < 0.5, "it slides, it doesn't jump");
  stay(shaft, near, 3);
  assert.equal(shaft.travel, 1);
  assert.ok(shaft.floorAt(0, 7, 1) < -5, "nothing holds an orb over the open door");
  stay(shaft, { x: 0, y: LOW_FLOOR + 2, z: -30 }, 20);
  assert.equal(shaft.travel, 1, "open while one is below");
  stay(shaft, far, 1);
  assert.equal(shaft.travel, 1, "it waits a little");
  stay(shaft, far, 5);
  assert.equal(shaft.travel, 0, "and shuts");
  // Somebody who only brushes past never leaves it half open.
  const between = { x: 0, y: 1.8, z: 17 };
  stay(shaft, near, 1);
  stay(shaft, between, 5);
  assert.equal(shaft.travel, 1, "it opens all the way once it has begun");
  stay(shaft, far, 3.5);
  assert.ok(shaft.travel > 0 && shaft.travel < 1, "on its way shut");
  stay(shaft, between, 5);
  assert.equal(shaft.travel, 0, "it shuts all the way once it has begun");
  // Calm motion: open or shut, nothing between.
  shaft.setMotionReduced(true);
  shaft.step(near, FRAME);
  assert.equal(shaft.travel, 1);
  shaft.step(far, FRAME);
  assert.equal(shaft.travel, 0);
}

// Every place on the way down has a floor, and it never jumps on the slope.
export function testShaftFloor() {
  const shaft = createShaft();
  for (let across = -SHAFT.half + 0.05; across < SHAFT.half; across += 0.4) {
    let last = null;
    for (let z = COLLAR.far - 0.02; z > HALL.far; z -= 0.1) {
      const room = roomAt(across, z);
      assert.notEqual(room, null, `a hole at ${across}, ${z}`);
      const eye = { x: across, y: room[0] + 1, z };
      shaft.step(eye, FRAME);
      assert.ok(isInShaft(eye) && shaft.isInside, `outside at ${across}, ${z}`);
      const floor = shaft.floorAt(across, z, room[0] + HOVER_HEIGHT);
      assert.equal(floor, room[0], `no floor at ${across}, ${z}`);
      if (last !== null) {
        assert.ok(Math.abs(floor - last) <= 0.1 * SHAFT.steepness + 0.001, `a step at ${z}`);
      }
      last = floor;
    }
    assert.equal(last, LOW_FLOOR);
  }
}

// Flies an orb from the street down to the hall by the keys alone.
export function testShaftFlight() {
  const shaft = createShaft();
  const ground = { height: 0, kind: "land" };
  function groundAt(x, z, nearY) {
    const floor = shaft.floorAt(x, z, nearY);
    ground.height = 0;
    if (floor !== undefined) {
      ground.height = floor;
    }
    return ground;
  }
  const flight = createFlight({ start: { at: [0.5, 1.5, 15], yaw: 0, pitch: -0.87 }, map, groundAt });
  let isThrough = false;
  for (let frame = 0; frame < 60 * 40 && flight.place.z > -34; frame += 1) {
    flight.input.ahead = Number(shaft.travel === 1);
    flight.step(1 / 60, false);
    shaft.step(flight.eye, 1 / 60);
    const room = roomAt(flight.place.x, flight.place.z);
    if (flight.place.y < -0.5) {
      isThrough = true;
      assert.ok(room !== null && flight.place.y >= room[0] + 0.2, `through the floor at ${flight.place.y}, ${flight.place.z}`);
      assert.ok(shaft.isInside || flight.eye.y > -0.5);
    }
  }
  assert.ok(isThrough, "it went through the door");
  assert.ok(Math.abs(flight.place.y - LOW_FLOOR - HOVER_HEIGHT) < 0.2, "it floats over the hall's floor");
}

// What the room shows from where, and that the hall never hangs in the open air.
export function testShaftZones() {
  let zones = null;
  const tools = {
    setZones(names) {
      zones = names;
    },
    setLight() {},
  };
  const view = { isOutside: false };
  function look(x, y, z) {
    room.follow({ x, y, z }, view, tools, 1);
    assert.ok(!zones.includes("shaft"), "the game's own upright shaft stays away");
    return zones;
  }
  assert.ok(look(0, 1.8, 40).includes("hall"));
  assert.deepEqual(look(0, -8, 8), ["outside", "far"], "just below the door the town shows");
  assert.deepEqual(look(0, LOW_FLOOR + 2, -30), [], "deep down nothing of the town does");
  assert.ok(look(23, -3, 38).includes("crawl"), "the crawlspace is as before");
  assert.ok(look(0, 1.8, 40).includes("hall"));
  // Past the cliff's edge: from the open air one stays outside.
  const shaft = createShaft();
  for (let z = -60.1; z < HALL.near - 2; z += 0.4) {
    shaft.step({ x: 0, y: LOW_FLOOR + 8, z }, FRAME);
    assert.equal(shaft.isInside, z > -38, `at ${z}`);
  }
  // Out through the end wall and it's gone; in through the rock and it's there.
  for (let z = -30; z > -60; z -= 0.4) {
    shaft.step({ x: 0, y: LOW_FLOOR + 8, z }, FRAME);
    assert.equal(shaft.isInside, z > HALL.far, `at ${z}`);
  }
  for (let x = -30; x < 0; x += 0.4) {
    shaft.step({ x, y: LOW_FLOOR + 3, z: -30 }, FRAME);
  }
  assert.ok(shaft.isInside, "from the side through the ground");
}

// Everything that is built stays under the street and in its own rooms.
export async function testShaftShape() {
  const file = readdirSync(THREE_FOLDER).find((name) => { return name.endsWith(".js"); });
  const THREE = await import(new URL(file, THREE_FOLDER));
  for (const detail of [1, 0.23]) {
    let triangles = 0;
    for (const build of [buildSlope, buildHall]) {
      const shaper = createShaper(THREE, detail);
      build(shaper, createRandom(77));
      for (const [paint, geometry] of shaper.build()) {
        const { array } = geometry.attributes.position;
        triangles += geometry.index.count / 3;
        for (let index = 0; index < array.length; index += 3) {
          const [x, y, z] = array.subarray(index, index + 3);
          assert.ok(Number.isFinite(x + y + z), `${paint}: a broken place`);
          assert.ok(y < 0.06, `${paint}: over the street at ${x}, ${y}, ${z}`);
          assert.ok(y > LOW_FLOOR - 1.4 && z > HALL.far - 0.6 && z < COLLAR.far + 0.6 && Math.abs(x) < HALL.half + VENT.deep + 0.6, `${paint}: far out at ${x}, ${y}, ${z}`);
          if (y > -20) {
            assert.ok(Math.abs(x) < COLLAR.half + 0.6, `${paint}: under the houses at ${x}, ${y}, ${z}`);
          }
        }
      }
    }
    assert.ok(triangles < 70000 * Math.max(detail, 0.45), `${triangles} triangles at ${detail}`);
  }
  assert.ok(LANDING.start < SHAFT.footZ);
}

// How far along a ray from `eye` it meets the front of a triangle, or Infinity.
// `corners` holds nine numbers for each triangle.
function firstFront(corners, eye, way) {
  let nearest = Infinity;
  for (let index = 0; index < corners.length; index += 9) {
    const [ax, ay, az] = [corners[index], corners[index + 1], corners[index + 2]];
    const [ex, ey, ez] = [corners[index + 3] - ax, corners[index + 4] - ay, corners[index + 5] - az];
    const [fx, fy, fz] = [corners[index + 6] - ax, corners[index + 7] - ay, corners[index + 8] - az];
    const [px, py, pz] = [way[1] * fz - way[2] * fy, way[2] * fx - way[0] * fz, way[0] * fy - way[1] * fx];
    const facing = ex * px + ey * py + ez * pz;
    if (facing <= 1e-9) {
      continue;
    }
    const [tx, ty, tz] = [eye[0] - ax, eye[1] - ay, eye[2] - az];
    const first = (tx * px + ty * py + tz * pz) / facing;
    const [qx, qy, qz] = [ty * ez - tz * ey, tz * ex - tx * ez, tx * ey - ty * ex];
    const second = (way[0] * qx + way[1] * qy + way[2] * qz) / facing;
    const far = (fx * qx + fy * qy + fz * qz) / facing;
    if (first >= -1e-5 && second >= -1e-5 && first + second <= 1.00001 && far > 0.001 && far < nearest) {
      nearest = far;
    }
  }
  return nearest;
}

// Looks out from many places inside in all directions: every look ends at a
// wall, a floor or a ceiling, but for those up through the open door.
export async function testShaftIsClosed() {
  const file = readdirSync(THREE_FOLDER).find((name) => { return name.endsWith(".js"); });
  const THREE = await import(new URL(file, THREE_FOLDER));
  const shaper = createShaper(THREE, 0.23);
  buildSlope(shaper, createRandom(77));
  buildHall(shaper, createRandom(77));
  const corners = [];
  for (const [, geometry] of shaper.build()) {
    const { array } = geometry.attributes.position;
    for (const point of geometry.index.array) {
      corners.push(array[point * 3], array[point * 3 + 1], array[point * 3 + 2]);
    }
  }
  const triangles = Float64Array.from(corners);
  const eyes = [
    [0, -2.5, 7], [4.9, -4, 11], [-4.9, -4, 3], [0, -10, 4], [3.9, -17, -2], [-3.9, -24, -8], [0, -33, -15],
    [0, LOW_FLOOR + 2, -20], [-4.6, LOW_FLOOR + 7, -25], [0, LOW_FLOOR + 3, -30], [13.9, LOW_FLOOR + 14, -27], [-13.9, LOW_FLOOR + 1, -44],
    [13.9, LOW_FLOOR + 2, -43], [-13.9, LOW_FLOOR + 14, -36], [-HALL.half - 1, LOW_FLOOR + 10.5, -37.8], [-HALL.half - 3.6, LOW_FLOOR + 10.5, -37.8],
  ];
  const random = createRandom(5);
  const holes = [];
  for (const eye of eyes) {
    assert.notEqual(roomAt(eye[0], eye[2]), null);
    for (let look = 0; look < 48; look += 1) {
      const up = random() * 2 - 1;
      const turn = random() * Math.PI * 2;
      const flat = Math.sqrt(1 - up * up);
      const way = [Math.cos(turn) * flat, up, Math.sin(turn) * flat];
      const far = firstFront(triangles, eye, way);
      // Where the look comes to the height of the street, if it goes up.
      const toStreet = -eye[1] / way[1];
      const isSky = way[1] > 0 && far > toStreet && Math.abs(eye[0] + way[0] * toStreet) <= COLLAR.half && Math.abs(eye[2] + way[2] * toStreet - (COLLAR.near + COLLAR.far) / 2) <= COLLAR.half;
      if (isSky) {
        continue;
      }
      // A wall of another room behind a hole doesn't count as closed.
      let outside = 0;
      for (let step = 0.1; step < Math.min(far, 90); step += 0.1) {
        const [x, y, z] = eye.map((value, axis) => { return value + way[axis] * step; });
        const room = roomAt(x, z);
        if (room === null || y < room[0] - 0.05 || y > room[1] + 0.05) {
          outside += 0.1;
        } else {
          outside = 0;
        }
        if (outside > 1) {
          holes.push(`from ${eye} at ${[x, y, z].map((value) => { return value.toFixed(1); })}`);
          break;
        }
      }
    }
  }
  assert.deepEqual(holes, [], "one can look out into nothing");
}

// The raid game has the door and the shaft it always had, and knows nothing of this one.
export async function testShaftGame() {
  const file = readdirSync(THREE_FOLDER).find((name) => { return name.endsWith(".js"); });
  const THREE = await import(new URL(file, THREE_FOLDER));
  assert.deepEqual(hatchLeaves(THREE).map(({ slide }) => { return slide; }), [-1, -1, 1, 1]);
  for (const name of readdirSync(PLAY)) {
    if (name.startsWith("reestablish-power")) {
      const source = readFileSync(new URL(name, PLAY), "utf8");
      assert.ok(!/from "[^"]*explore\//.test(source), `${name} uses nothing of Explore`);
    }
  }
}
