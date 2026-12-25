// The doors between two places of Explore: that each has a way back, that nobody
// falls back through the one they came out of, and that one arrives on a floor.
import assert from "node:assert/strict";
import { MAP_DOORS, arrivalFrom, createMapDoor } from "../../main-site/js/explore/map-doors.js";
import { mapById } from "../../main-site/js/explore/places.js";
import { stationFloorAt } from "../../main-site/js/explore/rooms/atraks-plan.js";
import { floorAt } from "../../main-site/js/explore/rooms/spacewalk-plan.js";

const FLOORS = { "clarity-control": stationFloorAt, "morning-star": floorAt };

// The middle of a box [[left, right], [bottom, top], [back, front]].
function middleOf(box) {
  const [x, y, z] = box.map(([low, high]) => { return (low + high) / 2; });
  return { x, y, z };
}

function placeOf([x, y, z]) {
  return { x, y, z };
}

export function testMapDoorsLeadBothWays() {
  for (const [mapId, door] of Object.entries(MAP_DOORS)) {
    assert.equal(mapById(mapId).isOpen, true, mapId);
    assert.equal(mapById(door.to).isOpen, true, door.to);
    assert.equal(MAP_DOORS[door.to].to, mapId, `${door.to} leads back`);
    assert.ok(door.hint.length < 80 && !door.hint.includes("\u2014"));
  }
  assert.equal(createMapDoor("edz"), null);
  assert.equal(arrivalFrom("edz", "clarity-control"), null);
  assert.equal(arrivalFrom(null, "clarity-control"), null);
  assert.equal(arrivalFrom("clarity-control", "edz"), null);
}

export function testMapDoorTakesOneThrough() {
  for (const [mapId, door] of Object.entries(MAP_DOORS)) {
    const felt = createMapDoor(mapId);
    const inside = middleOf(door.through);
    assert.equal(felt.feel(inside, door.area), "", "asleep until one has been away");
    assert.equal(felt.feel(placeOf(door.out.at), door.area), "");
    assert.equal(felt.feel(inside, door.area + 1), "", "in another hall");
    assert.equal(felt.feel(inside, door.area), "near");
    assert.equal(felt.feel(inside, door.area), "through");
    assert.equal(felt.feel(inside, door.area), "", "only once");
    felt.feel(placeOf(door.out.at), door.area);
    assert.equal(felt.feel(inside, door.area), "near", "and again after leaving");
  }
}

export function testArrivalsStandOnAFloor() {
  for (const [mapId, door] of Object.entries(MAP_DOORS)) {
    const seen = new Set();
    for (let seat = 0; seat < 8; seat += 1) {
      const { at, area, yaw } = arrivalFrom(door.to, mapId, seat);
      const felt = createMapDoor(mapId);
      felt.feel({ x: 9999, y: 0, z: 0 }, area);
      assert.equal(felt.feel(placeOf(at), area), "", `${mapId} seat ${seat} is clear of the door`);
      const floor = FLOORS[mapId](at[0], at[2], at[1]);
      assert.ok(floor !== null && at[1] - floor > 1 && at[1] - floor < 2.2, `${mapId} seat ${seat} over ${floor}`);
      // Away from the door, not into it.
      const door2 = middleOf(door.through);
      assert.ok(-Math.sin(yaw) * (at[0] - door2.x) - Math.cos(yaw) * (at[2] - door2.z) > 0, mapId);
      seen.add(at.join(" "));
    }
    assert.equal(seen.size, 8, `${mapId}: nobody arrives in somebody else`);
  }
}
