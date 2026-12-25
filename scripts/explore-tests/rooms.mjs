// The five rooms of the raid games: their calm moments still have the shape
// the scenes draw, everybody starts and lands on solid ground inside, the
// doors lead there and back, and the scenes still say the words we change.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setupState } from "../../main-site/js/engine/rules.js";
import { seedFromNumber } from "../../main-site/js/engine/seed.js";
import { EXPLORE_MAPS } from "../../main-site/js/explore/places.js";
import { PLACES } from "../../main-site/js/play/solve-the-riddle-scene-places.js";

const PLAY = new URL("../../main-site/js/play/", import.meta.url);
// The rooms of the games. The secret place has no game (secret.mjs tests it).
const ROOM_MAPS = EXPLORE_MAPS.filter(({ kind, hasOwnScene }) => {
  return kind === "room" && hasOwnScene !== true;
});
// Below this the eye of an orb would be in the floor, metres.
const LEAST_CLEARANCE = 0.3;

// Runs `check(map, room)` for each of them.
async function forEachRoom(check) {
  assert.ok(ROOM_MAPS.length >= 5, "the rooms are found");
  for (const map of ROOM_MAPS) {
    const { room } = await import(`../../main-site/js/explore/rooms/${map.sceneId}.js`);
    await check(map, room);
  }
}

// The names in a value and what kind of thing each is, without the numbers.
function shapeOf(value) {
  if (Array.isArray(value)) {
    return "list";
  }
  if (value === null || typeof value !== "object") {
    return "value";
  }
  return Object.fromEntries(Object.entries(value).map(([name, part]) => {
    return [name, shapeOf(part)];
  }));
}

// When a game's viewFor() gains or loses a field, its room has to follow.
export async function testCalmViews() {
  await forEachRoom(async ({ sceneId }, room) => {
    const { default: game } = await import(`../../main-site/js/games/${sceneId}.js`);
    const { viewFor } = await import(`../../main-site/js/games/${sceneId}-view.js`);
    const now = viewFor(setupState(game, seedFromNumber(game.code, 1), {}), 0, 0);
    assert.deepEqual(Object.keys(room.view).sort(), Object.keys(JSON.parse(JSON.stringify(now))).sort(), `${sceneId}: the same fields`);
    for (const [name, part] of Object.entries(room.view)) {
      if (part !== null && now[name] !== null) {
        assert.deepEqual(shapeOf(part), shapeOf(JSON.parse(JSON.stringify(now[name]))), `${sceneId}: ${name}`);
      }
    }
  });
}

// room-world.js changes the haze by its words, so they have to be there.
export async function testRoomWords() {
  await forEachRoom(async ({ sceneId }, room) => {
    if (room.air === null) {
      return;
    }
    const names = { iatros: "iatros-scene-shade.js", "the-vault": "the-vault-scene-light.js" };
    const text = await readFile(new URL(names[sceneId], PLAY), "utf8");
    assert.equal(text.split(room.air.from).length, 2, `${sceneId}: the haze once`);
  });
}

// Spots that are outside the walls on purpose, to see the place from there.
const SPOTS_OUTSIDE = ["above", "outside", "court", "valley"];

// Starts and spots lie inside the room, above its ground and not in it.
export async function testRoomGround() {
  await forEachRoom(async (map, room) => {
    let area = 0;
    const groundAt = room.createGround({
      readArea() {
        return area;
      },
      isBlockedAt() {
        return false;
      },
    });
    for (const place of [...map.starts, ...map.spots]) {
      ({ area } = place);
      const [x, y, z] = place.at;
      const ground = groundAt(x, z, y);
      if (ground.kind === "land") {
        assert.ok(y - ground.height > LEAST_CLEARANCE, `${map.id}: ${place.at} is above the ground at ${ground.height}`);
      }
      const cut = room.cutFor(area);
      if (cut !== null && !SPOTS_OUTSIDE.includes(place.id)) {
        assert.ok(cut.planes.length <= 10);
        for (const [acrossX, acrossY, acrossZ, far, from = far] of cut.planes) {
          assert.ok(acrossX * x + acrossY * y + acrossZ * z < from, `${map.id}: ${place.at} is inside`);
        }
      }
    }
  });
}

// Each door leads to the hall it says, and its way out doesn't lead straight back.
export async function testRoomDoors() {
  const { room } = await import("../../main-site/js/explore/rooms/solve-the-riddle.js");
  let count = 0;
  Object.values(PLACES).forEach(({ doors }, area) => {
    for (const { to, at } of doors) {
      const door = room.doorAt(area, { x: at[0], y: 1.7, z: at[1] });
      assert.equal(door.area, to);
      const [x, y, z] = door.at;
      assert.equal(room.doorAt(to, { x, y, z }), null, `from ${area} to ${to} and not back`);
      for (const [acrossX, , acrossZ, far] of room.cutFor(to).planes.slice(0, -2)) {
        assert.ok(acrossX * x + acrossZ * z < far, `from ${area} to ${to}: inside`);
      }
      const back = PLACES[to].doors.some((other) => {
        return other.to === area;
      });
      assert.ok(back, `${to} has a door to ${area}`);
      count += 1;
    }
  });
  assert.ok(count >= 14);
  assert.equal(room.doorAt(0, { x: 0, y: 20, z: 0 }), null);
}
