// Explore: the ride in a pod between Clarity Control and the Morning Star.
//
// The rider sits in a small room behind the wall and sees everything through the
// window in its door. That room never moves: the hall, the shaft, the sky and the
// station are moved past it (atraks-ride-path.js), one after the other, so that never
// more is drawn than can be seen. In the darkness under the station the pod changes
// to its place in the other hall. As long as nobody rides, each of the four openings
// shows the same room with its door up.
//
// ../ride.js starts and ends a ride and holds the orb in its pod.
import { createBuilder } from "./atraks-builder.js";
import { CABIN, buildCabin, buildDoor } from "./atraks-pods.js";
import { CRYPT, PODS, STATION } from "./atraks-plan.js";
import {
  CALM_SECONDS, CALM_WAIT, CALM_WAYS, FLIGHT_SECONDS, OPEN_SECONDS, SHUT_SECONDS, berthOf, darkAt, dockHeightAt, doorAt, doorOpeningAt, heightAt, intoPod, keepInPod, lightAt, outOfPod, partAt, shakeAt, skyAt, smooth,
} from "./atraks-ride-path.js";
import { rideSky } from "./atraks-ride-sky.js";
import { TUBE, buildDock, buildMouth, buildTube } from "./atraks-ride-tube.js";
import { lamp, zone } from "./atraks-zones.js";

// The light in a pod: a gold lamp over the way in as long as it waits, what comes in
// from the hall, and what lies on the inside of the door.
const GOLD = 0;
const HALL_LIGHT = 1;
const INSIDE = 2;
const CABIN_ZONE = zone({
  room: [[-1.3, 0, -1.2], [1.3, CABIN.ceiling, 1.4]],
  lamps: [
    lamp([0, 3.2, 0.7], [0, 3.2, 0.7], 5.2, [1, 1, 1], [0, -0.93, -0.37], 0.6),
    lamp([0, 2.2, 2.6], [0, 2.2, 2.6], 4.4, [1, 1, 1]),
    lamp([0, 1, -0.75], [0, 3, -0.75], 3.6, [1, 1, 1]),
  ],
  above: [0.05, 0.05, 0.05],
  below: [0.03, 0.03, 0.03],
  air: [0, 0, 0],
  density: 0,
});
const GOLD_LIGHT = [5.8, 3.7, 0.95];
const TUBE_ZONE = zone({
  room: [[-9, -40, -9], [9, 60, 9]],
  lamps: [lamp([0, TUBE.foot + 1, 0], [0, 24, 0], 6, [0.4, 0.27, 0.24])],
  above: [0.012, 0.007, 0.006],
  below: [0.012, 0.007, 0.006],
  air: [0, 0, 0],
  density: 0,
});
const CALM_FADE = 0.36;
const SHAKE = 0.012;

// Makes the ride of a room. `halves` are its two groups of scenery and `mists` the
// clouds of light in them, which can't be moved. Returns what ../ride.js needs, and
//   showHalf(half)   stands all pods open in this half
//   dispose()
export function createPodRide(THREE, { shared, shades, halves, mists, detail }) {
  const sky = rideSky(THREE, shared);
  const state = { isOn: false, isUp: true, pod: 0, half: CRYPT, way: 0, seconds: 0, stage: "none", isReduced: false, shown: 0 };
  // Sounds that happen once: "shut", "seal", "launch", "dock", "open".
  const knocks = [];

  // Builds one mesh, and one more for its marks when it has any.
  function make(build, light, materials = shades.zone(light)) {
    const set = { solid: createBuilder(detail), marks: createBuilder(detail) };
    build(set);
    const parts = [new THREE.Mesh(set.solid.build(THREE), materials.solid)];
    if (!set.marks.isEmpty()) {
      const marks = new THREE.Mesh(set.marks.build(THREE), materials.marks);
      marks.renderOrder = 2;
      parts.push(marks);
    }
    return { parts, materials };
  }

  const cabin = make(buildCabin, CABIN_ZONE);
  // Both have the same light, so that it changes for both at once.
  const door = make(buildDoor, CABIN_ZONE, cabin.materials);
  const { uLampLight, uAbove, uBelow } = cabin.materials.uniforms;

  // The four pods. They share their geometry.
  const pods = PODS.map(() => {
    const group = new THREE.Group();
    const slide = new THREE.Group();
    for (const part of cabin.parts) {
      group.add(new THREE.Mesh(part.geometry, part.material));
    }
    for (const part of door.parts) {
      const copy = new THREE.Mesh(part.geometry, part.material);
      copy.renderOrder = part.renderOrder;
      slide.add(copy);
    }
    group.add(slide);
    return { group, slide };
  });
  // What only a ride shows. It stands where the pod is.
  const tube = make(buildTube, TUBE_ZONE).parts;
  const dark = shades.zone(TUBE_ZONE);
  const mouth = make(buildMouth, TUBE_ZONE, dark).parts;
  const dock = make(buildDock, TUBE_ZONE, dark).parts;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), sky.sky);
  dome.renderOrder = 1;
  dome.frustumCulled = false;
  const veil = new THREE.Mesh(new THREE.SphereGeometry(2.7, 20, 12), sky.veil);
  veil.renderOrder = 4;
  const journey = [...tube, ...mouth, ...dock, dome, veil];

  // Adds what isn't part of a half to the scene.
  function addTo(scene) {
    for (const { group } of pods) {
      scene.add(group);
    }
    for (const thing of journey) {
      scene.add(thing);
    }
  }

  function setAll(things, isShown) {
    for (const thing of things) {
      thing.visible = isShown;
    }
  }

  // Puts the pods where they stand in a half.
  function standIn(half) {
    pods.forEach(({ group }, pod) => {
      const berth = berthOf(half, pod);
      group.position.set(...berth.at);
      group.rotation.y = berth.turn;
    });
  }

  // How far up a door is, and how far out of its frame, both from 0 to 1.
  function setDoor(pod, { up, out }) {
    pods[pod].slide.position.set(0, CABIN.lift * up, CABIN.loose * out);
  }

  // The light in all pods: how much of the gold lamp, and what else there is.
  function setLight(gold, light) {
    const lights = uLampLight.value;
    for (let axis = 0; axis < 3; axis += 1) {
      lights[GOLD * 3 + axis] = GOLD_LIGHT[axis] * gold;
      lights[HALL_LIGHT * 3 + axis] = light[axis] * 1.1;
      lights[INSIDE * 3 + axis] = light[axis] * 0.56;
    }
    uAbove.value.set(...light).multiplyScalar(0.1);
    uBelow.value.set(...light).multiplyScalar(0.07);
  }

  function showHalf(half) {
    state.isOn = false;
    state.stage = "none";
    state.half = half;
    knocks.length = 0;
    halves.forEach((group, index) => {
      group.visible = index === half;
      group.position.y = 0;
    });
    setAll(mists, true);
    setAll(journey, false);
    standIn(half);
    pods.forEach(({ group }, pod) => {
      group.visible = true;
      setDoor(pod, { up: 1, out: 1 });
    });
    setLight(1, lightAt([0, FLIGHT_SECONDS][half]));
  }

  // Shows what is outside at this point of the way, and nothing else.
  function showOutside() {
    const { way, pod, half } = state;
    const { at, turn } = berthOf(half, pod);
    const part = partAt(way);
    const height = heightAt(way);
    const isStill = state.stage !== "fly";
    // The halls are gone from the window after half a second.
    const isHall = part !== "sky" && Math.abs(height) < 9;
    halves.forEach((group, index) => {
      group.visible = isHall && index === half;
      group.position.y = -height;
    });
    setAll(mists, isStill);
    setAll(tube, part !== "station" && !isStill);
    setAll(mouth, part === "sky" && way < 3);
    setAll(dock, part === "sky" && way > 4.6);
    dome.visible = part === "sky";
    let tubeAt = -height;
    if (part === "sky") {
      // It ends at the mouth.
      tubeAt = -height - TUBE.head;
    }
    for (const [things, rise] of [[tube, tubeAt], [mouth, -height], [dock, -dockHeightAt(way)], [[veil], 1.6]]) {
      for (const thing of things) {
        thing.position.set(at[0], at[1] + rise, at[2]);
        thing.rotation.y = turn;
      }
    }
    sky.setSky(skyAt(way));
    pods.forEach((other, index) => {
      other.group.visible = index === pod || (isHall && isStill);
    });
  }

  // The seconds of the way at a moment of the calm flight, and how much of the
  // darkness between two still views is there.
  function calmAt(seconds) {
    const index = Math.min(Math.floor(seconds / CALM_SECONDS), CALM_WAYS.length - 1);
    const inside = seconds - index * CALM_SECONDS;
    const fade = Math.max(1 - inside / CALM_FADE, 1 - (CALM_SECONDS - inside) / CALM_FADE, 0);
    let way = CALM_WAYS[index];
    if (!state.isUp) {
      way = CALM_WAYS[CALM_WAYS.length - 1 - index];
    }
    return { way, fade: Math.min(fade, 1), isOver: seconds >= CALM_SECONDS * CALM_WAYS.length };
  }

  function start({ pod, isUp }) {
    state.isOn = true;
    state.isUp = isUp;
    state.pod = pod;
    state.half = STATION;
    state.way = FLIGHT_SECONDS;
    if (isUp) {
      state.half = CRYPT;
      state.way = 0;
    }
    state.seconds = 0;
    state.stage = "shut";
    state.hasShut = false;
    state.hasSealed = false;
    knocks.length = 0;
    standIn(state.half);
  }

  // The pod is now in the other half. Only in the dark.
  function changeHalf() {
    state.half = 1 - state.half;
    standIn(state.half);
  }

  function hasArrived() {
    const goal = [CRYPT, STATION][Number(state.isUp)];
    return state.half === goal;
  }

  // The door shuts, or with reduced motion is shut. Returns how dark it is.
  function moveShutting(delta, isReduced) {
    if (isReduced) {
      state.seconds += delta * (1 / CALM_WAIT - 1);
    }
    let where = doorAt(state.seconds);
    if (isReduced) {
      where = { up: 0, out: 0 };
    }
    setDoor(state.pod, where);
    if (!state.hasShut && state.seconds > 1.3) {
      state.hasShut = true;
      knocks.push("shut");
    }
    if (!state.hasSealed && state.seconds > 2.75) {
      state.hasSealed = true;
      knocks.push("seal");
    }
    if (state.seconds >= SHUT_SECONDS) {
      state.stage = "fly";
      state.seconds = 0;
      knocks.push("launch");
    }
    if (isReduced && state.stage === "shut") {
      return smooth(0.7, 1, state.seconds / SHUT_SECONDS);
    }
    return Number(isReduced);
  }

  // The flight. Returns how dark it is besides what the way says.
  function moveFlying(isReduced) {
    let isOver = false;
    let cover = 0;
    if (isReduced) {
      const calm = calmAt(state.seconds);
      cover = calm.fade;
      state.way = calm.way;
      isOver = calm.isOver;
    } else {
      state.way = state.seconds;
      if (!state.isUp) {
        state.way = FLIGHT_SECONDS - state.seconds;
      }
      isOver = state.seconds >= FLIGHT_SECONDS;
    }
    if (isOver) {
      state.way = Number(state.isUp) * FLIGHT_SECONDS;
      state.stage = "open";
      state.seconds = 0;
      state.hasOpened = false;
      knocks.push("dock");
    }
    return cover;
  }

  function moveOpening(delta, isReduced) {
    if (isReduced) {
      state.seconds += delta * (1 / CALM_WAIT - 1);
      setDoor(state.pod, { up: 1, out: 1 });
    } else {
      setDoor(state.pod, doorOpeningAt(state.seconds));
    }
    if (!state.hasOpened && state.seconds > 1.9) {
      state.hasOpened = true;
      knocks.push("open");
    }
    if (isReduced) {
      return 1 - smooth(0, 0.6, state.seconds / OPEN_SECONDS);
    }
    return 0;
  }

  // Moves the ride on. Returns "arrived" in the moment the pod changes its half,
  // "over" when the door is open, and else "riding".
  function move(delta, isReduced) {
    state.seconds += delta;
    state.shown += delta;
    const wasShut = state.stage === "shut";
    let cover = 0;
    if (state.stage === "shut") {
      cover = moveShutting(delta, isReduced);
    } else if (state.stage === "fly") {
      cover = moveFlying(isReduced);
    } else {
      cover = moveOpening(delta, isReduced);
    }
    let answer = "riding";
    const goalPart = ["crypt", "station"][Number(state.isUp)];
    if (!hasArrived() && state.stage !== "shut" && partAt(state.way) === goalPart) {
      changeHalf();
      answer = "arrived";
    } else if (state.stage === "open" && state.seconds >= OPEN_SECONDS) {
      answer = "over";
    }
    const isDark = Math.max(darkAt(state.way), cover);
    showOutside();
    veil.visible = isDark > 0.001;
    sky.setDark(isDark);
    let gold = 0;
    if (wasShut) {
      gold = 1 - smooth(0.1, 0.7, state.seconds);
    } else if (state.stage === "open") {
      gold = 0.35 * smooth(2.2, 2.8, state.seconds);
    }
    setLight(gold, lightAt(state.way).map((value) => { return value * (1 - cover); }));
    return answer;
  }

  // How far the eye trembles now: [x, y, z] in metres.
  function shake() {
    if (state.stage !== "fly") {
      return [0, 0, 0];
    }
    const power = SHAKE * shakeAt(state.way, state.isUp);
    const at = state.shown;
    return [Math.sin(at * 71) * power * 0.55, (Math.sin(at * 93 + 1) + Math.sin(at * 57)) * power * 0.7, Math.sin(at * 64 + 2) * power * 0.3];
  }

  return {
    start,
    move,
    shake,
    // Where the rider is taken to when the door shuts: before the window.
    seat() {
      const berth = berthOf(state.half, state.pod);
      const { x, y, z } = outOfPod(berth, { x: 0, y: CABIN.floor + 1.42, z: -0.42 });
      return { at: [x, y, z], yaw: Math.PI + berth.turn, pitch: 0 };
    },
    // Holds a place on the map inside the pod.
    keepIn(place) {
      const berth = berthOf(state.half, state.pod);
      const inside = intoPod(berth, place);
      if (keepInPod(inside)) {
        Object.assign(place, outOfPod(berth, inside));
      }
    },
    // The same place in the pod after it changed its half ("arrived").
    placeAfter(place) {
      const from = berthOf(1 - state.half, state.pod);
      return outOfPod(berthOf(state.half, state.pod), intoPod(from, place));
    },
    // What is heard: levels from 0 to 1, and the knocks since the last time.
    heard() {
      let flying = 0;
      let air = 0;
      if (state.stage === "fly") {
        flying = 0.3 + 0.7 * shakeAt(state.way, state.isUp);
        air = smooth(2, 2.4, state.way) * (1 - smooth(2.7, 4.2, state.way));
      }
      return { rumble: flying, air, hum: Number(state.isOn), knocks: knocks.splice(0) };
    },
    addTo,
    showHalf,
    dispose() {
      sky.dispose();
    },
  };
}
