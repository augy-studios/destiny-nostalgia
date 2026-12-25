// The rides in the pods of Clarity Control: they lead from one hall to the other and
// back, nothing outside jumps on the way, the orb stays inside its pod, and whoever
// skips or leaves one is free again.
import assert from "node:assert/strict";
import { createFlight } from "../../main-site/js/explore/flight.js";
import { AREA_COUNT } from "../../main-site/js/explore/limits.js";
import { mapById } from "../../main-site/js/explore/places.js";
import { createRides } from "../../main-site/js/explore/ride.js";
import { CABIN } from "../../main-site/js/explore/rooms/atraks-pods.js";
import { CRYPT, HALL, LEDGE_SOUTH, PODS, STATION, UPPER, cryptFloorAt, isRideArea, podAt, rideAreaOf, stationFloorAt } from "../../main-site/js/explore/rooms/atraks-plan.js";
import { CALM_SECONDS, CALM_WAYS, FLIGHT_SECONDS, OPEN_SECONDS, SHUT_SECONDS, berthOf, darkAt, doorAt, doorOpeningAt, heightAt, intoPod, keepInPod, lightAt, outOfPod, partAt, shakeAt, skyAt } from "../../main-site/js/explore/rooms/atraks-ride-path.js";

export function testRideDoors() {
  PODS.forEach((x, pod) => {
    const up = podAt(CRYPT, { x, y: HALL.ledge + 1.5, z: HALL.north - 1.4 });
    assert.equal(up.area, STATION);
    assert.deepEqual(up.ride, { area: rideAreaOf(pod, true), pod, isUp: true });
    const down = podAt(STATION, { x, y: UPPER + 1.5, z: LEDGE_SOUTH + 1.4 });
    assert.equal(down.area, CRYPT);
    assert.deepEqual(down.ride, { area: rideAreaOf(pod, false), pod, isUp: false });
    // Both come out on solid ground, clear of the doors.
    assert.ok(stationFloorAt(...[0, 2].map((axis) => { return up.at[axis]; }), up.at[1]) !== null, "a floor before the pods of the station");
    assert.ok(cryptFloorAt(down.at[0], down.at[2], down.at[1]) !== null, "a floor before the pods of the crypt");
    for (const { area, at } of [up, down]) {
      assert.equal(podAt(area, { x: at[0], y: at[1], z: at[2] }), null, "nobody comes out into the next ride");
    }
    // Nobody takes a ride out of a ride.
    assert.equal(podAt(up.ride.area, { x, y: HALL.ledge + 1.5, z: HALL.north - 1.4 }), null);
  });
  assert.equal(podAt(CRYPT, { x: 0, y: 2, z: HALL.north - 1.4 }), null, "between two pods is a wall");
  const areas = [true, false].flatMap((isUp) => { return PODS.map((x, pod) => { return rideAreaOf(pod, isUp); }); });
  assert.equal(new Set(areas).size, PODS.length * 2, "every pod has its own area");
  assert.ok(areas.every((area) => { return isRideArea(area) && area < AREA_COUNT; }), "the others can be told of it");
  assert.ok(!isRideArea(CRYPT) && !isRideArea(STATION));
}

export function testRidePath() {
  PODS.forEach((x, pod) => {
    for (const half of [CRYPT, STATION]) {
      const berth = berthOf(half, pod);
      const { x: side, y, z } = intoPod(berth, outOfPod(berth, { x: 0.3, y: 1.4, z: -0.2 }));
      assert.ok(Math.abs(side - 0.3) + Math.abs(y - 1.4) + Math.abs(z + 0.2) < 0.001);
    }
  });
  assert.equal(heightAt(0), 0, "the hall stands still at the start");
  assert.ok(Math.abs(heightAt(FLIGHT_SECONDS)) < 0.001, "and the station at the end");
  assert.equal(partAt(0), "crypt");
  assert.equal(partAt(FLIGHT_SECONDS), "station");
  // The pod always goes up, and what is outside only changes in full darkness.
  const parts = new Set();
  for (let step = 1; step <= FLIGHT_SECONDS * 60; step += 1) {
    const [before, way] = [(step - 1) / 60, step / 60];
    parts.add(partAt(way));
    if (partAt(before) === partAt(way)) {
      const risen = heightAt(way) - heightAt(before);
      assert.ok(risen >= 0 && risen < 0.5, `no jump at ${way.toFixed(2)} s`);
      assert.ok(Math.abs(skyAt(way).horizon - skyAt(before).horizon) < 0.02, `the horizon sinks evenly at ${way.toFixed(2)} s`);
    } else {
      assert.equal(darkAt(before), 1);
      assert.equal(darkAt(way), 1, "the change is hidden");
    }
  }
  assert.deepEqual([...parts], ["crypt", "sky", "station"]);
  assert.equal(darkAt(0) + darkAt(FLIGHT_SECONDS), 0);
  const whole = SHUT_SECONDS + FLIGHT_SECONDS + OPEN_SECONDS;
  assert.ok(whole > 12 && whole < 14.5, "as long as the real one");
  assert.ok(CALM_SECONDS * CALM_WAYS.length < 6, "the calm one is shorter");
  assert.ok(CALM_WAYS.every((way) => { return darkAt(way) === 0 && partAt(way) === "sky"; }), "and shows something");
}

// The door is up when somebody comes in and goes out, and shut in between; light and
// shaking stay within bounds.
export function testRideDoorAndLight() {
  assert.deepEqual(doorAt(0), { up: 1, out: 1 });
  assert.deepEqual(doorAt(SHUT_SECONDS), { up: 0, out: 0 });
  assert.deepEqual(doorOpeningAt(0), { up: 0, out: 0 });
  assert.deepEqual(doorOpeningAt(OPEN_SECONDS), { up: 1, out: 1 });
  for (let way = 0; way <= FLIGHT_SECONDS; way += 0.05) {
    assert.ok(lightAt(way).every((value) => { return value >= 0 && value < 1; }));
    for (const isUp of [true, false]) {
      const power = shakeAt(way, isUp);
      assert.ok(power >= 0 && power <= 1);
    }
  }
}

export function testRidePodHolds() {
  const place = { x: 4, y: -3, z: 9 };
  assert.equal(keepInPod(place), true);
  assert.ok(Math.abs(place.x) < CABIN.half && place.y > CABIN.floor && place.z < CABIN.front && place.y < CABIN.ceiling);
  assert.equal(keepInPod({ ...place }), false, "it stays where it is then");
}

// A small ride through the real flight: into the pod, over, and out; then skipped.
export function testRideFromDoorToDoor() {
  const map = mapById("clarity-control");
  const areas = [];
  let area = CRYPT;
  let left = 0;
  const inPod = berthOf(CRYPT, 1);
  const flight = createFlight({ start: { at: [PODS[1], 2.4, HALL.north - 1.4], yaw: 0, pitch: 0 }, map, groundAt: () => { return { height: 0, still: 0, kind: "none" }; } });
  const camera = { position: { set() {} }, rotation: { set() {} } };
  const show = {
    start() { left = 60; },
    move() {
      left -= 1;
      if (left === 10) {
        return "arrived";
      }
      if (left <= 0) {
        return "over";
      }
      return "riding";
    },
    seat() { return { at: [PODS[1], 2.4, HALL.north - 1.75], yaw: Math.PI, pitch: 0 }; },
    keepIn(place) {
      const inside = intoPod(inPod, place);
      if (left > 10 && keepInPod(inside)) {
        Object.assign(place, outOfPod(inPod, inside));
      }
    },
    placeAfter(place) { return outOfPod(berthOf(STATION, 1), intoPod(inPod, place)); },
    shake() { return [0, 0, 0]; },
    heard() { return { rumble: 0, air: 0, hum: 1, knocks: [] }; },
  };
  const rides = createRides({ show, doorAt: podAt, camera, getFlight() { return flight; }, setArea(next) { area = next; areas.push(next); } });
  assert.equal(rides.heard(), null);
  assert.equal(rides.watch(area), true);
  assert.ok(rides.isOn && isRideArea(area) && flight.keepIn !== null);
  const input = { side: 1, ahead: 1, lift: 0, turn: 0, tilt: 0, isFast: true };
  let steps = 0;
  while (rides.isOn && steps < 200) {
    flight.step(1 / 60, input, false);
    if (left > 10) {
      const inside = intoPod(inPod, flight.place);
      assert.equal(keepInPod(inside), false, "nobody flies out of a pod on its way");
    }
    rides.move(1 / 60, false);
    steps += 1;
  }
  assert.deepEqual(areas, [rideAreaOf(1, true), STATION]);
  assert.equal(flight.keepIn, null);
  // Still inside the door it came out of, and not on the way back at once.
  flight.place.x = PODS[1];
  flight.place.y = UPPER + 1.5;
  flight.place.z = LEDGE_SOUTH + 1.4;
  assert.equal(rides.watch(area), false);
  flight.place.z = LEDGE_SOUTH - 3;
  assert.equal(rides.watch(area), false);
  flight.place.z = LEDGE_SOUTH + 1.4;
  assert.equal(rides.watch(area), true, "but later it can go back");
  assert.equal(rides.way.area, CRYPT);
  rides.stop();
  assert.ok(!rides.isOn && flight.keepIn === null);
}
