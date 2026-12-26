// The doors in Restricted are heard: once when they open and once when they shut,
// softer the further off they are, and never without the page's own mixer.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createDoorSounds, hasDoorSounds, hearDoor } from "../../main-site/js/explore/door-sounds.js";
import { EXPLORE_MAPS } from "../../main-site/js/explore/places.js";
import { DOORS } from "../../main-site/js/explore/rooms/crypt-security-stairs-plan.js";

const MAP = { kind: "room", sceneId: "crypt-security" };
const SITE = fileURLToPath(new URL("../../main-site", import.meta.url));

// A stand-in for the browser's audio context that notes what is started.
function makeContext() {
  const started = [];
  let open = 0;
  function param() {
    return { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime(value) { this.value = value; }, cancelScheduledValues() {} };
  }
  function node(more) {
    open += 1;
    return { connect() {}, disconnect() { open -= 1; }, ...more };
  }
  return {
    started,
    openNodes() { return open; },
    state: "running",
    currentTime: 1,
    destination: {},
    decodeAudioData(bytes) { return Promise.resolve({ duration: 3.26, bytes }); },
    createGain() { return node({ gain: param() }); },
    createStereoPanner() { return node({ pan: param() }); },
    createBiquadFilter() { return node({ frequency: param(), Q: param() }); },
    createBufferSource() {
      return node({
        onended: null,
        start(when, from, long) { started.push({ when, from, long, source: this }); },
        stop() {},
      });
    },
  };
}

// Waits until what has been asked for has come.
function settle() {
  return new Promise((resolve) => { setTimeout(resolve, 0); });
}

export async function testDoorsAreHeard() {
  const context = makeContext();
  const asked = [];
  let mixer = null;
  const doors = createDoorSounds(() => { return mixer; }, (address) => {
    asked.push(address);
    return Promise.resolve(new ArrayBuffer(4));
  });
  const away = { x: 15, y: 1.5, z: 12, yaw: 0 };
  const beside = { x: 6.5, y: 1.5, z: 19.7, yaw: 0 };
  doors.listen(MAP, away);
  assert.equal(asked.length, 0, "nothing is loaded while no sound may play");
  mixer = { context, destination: context.destination };
  doors.listen(MAP, away);
  await settle();
  assert.equal(asked.length, 1);
  assert.ok(existsSync(SITE + asked[0]), asked[0]);
  assert.ok(doors.getStatus().isLoaded);
  assert.equal(context.started.length, 0, "a shut door is silent");
  doors.listen(MAP, beside);
  const opening = context.started.length;
  assert.ok(opening > 0);
  assert.deepEqual(doors.getStatus().playing, ["east"]);
  doors.listen(MAP, beside);
  assert.equal(context.started.length, opening, "a door knocks only once");
  for (const { from, long } of context.started) {
    assert.ok(from + long <= 3.26, "within the recording");
  }
  // Shutting cuts what is left of the opening, and in the end every node goes.
  doors.listen(MAP, away);
  assert.ok(context.started.length > opening);
  assert.deepEqual(doors.getStatus().playing, ["east"]);
  for (const { source } of context.started) {
    if (source.onended !== null) {
      source.onended();
    }
  }
  assert.deepEqual(doors.getStatus().playing, []);
  assert.equal(context.openNodes(), 0, "nothing is left behind");
  // Whoever leaves comes back to shut doors.
  doors.listen(MAP, beside);
  doors.forget();
  assert.deepEqual(doors.getStatus(), { isLoaded: true, playing: [], open: {} });
}

export function testDoorsGetSofter() {
  const [x, y, z] = DOORS.stairs.at;
  let before = Infinity;
  for (const metres of [0.5, 3, 6, 12, 24, 31]) {
    const { level, cutoff } = hearDoor([x, y, z], { x, y, z: z + metres, yaw: 0 });
    assert.ok(level < before && level > 0, `${metres} metres: ${level}`);
    assert.ok(cutoff > 0);
    before = level;
  }
  assert.equal(hearDoor([x, y, z], { x, y, z: z + 60, yaw: 0 }).level, 0);
  assert.ok(hearDoor([4, 0, 0], { x: 0, y: 0, z: 0, yaw: 0 }).pan > 0.3, "to the right");
  assert.ok(hearDoor([4, 0, 0], { x: 0, y: 0, z: 0, yaw: Math.PI }).pan < -0.3, "to the left");
}

export function testOnlyRestrictedHasThem() {
  assert.deepEqual(EXPLORE_MAPS.filter(hasDoorSounds).map(({ id }) => { return id; }), ["restricted"]);
}
