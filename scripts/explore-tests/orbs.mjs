// The orbs: words over an orb go by the clock, a fade asks for pictures, and
// every orb has a trail that keeps its limits. The lightning of Arc comes with
// speed, bursts seldom and strikes only what lies close below.
import assert from "node:assert/strict";
import * as THREE from "../../main-site/vendor/three/three.site.r187b.min.js";
import { ARC, STEADY_NUMBERS, STEADY_SIZE, calmCharge, createCharge, energyAt, moveCharge, writeCharge } from "../../main-site/js/explore/orbs-matterspark.js";
import { COLOURS } from "../../main-site/js/explore/colours.js";
import { createOrbs } from "../../main-site/js/explore/orbs.js";
import {
  TRAIL_LENGTH_MOST, TRAIL_SECONDS, TRAILS_MOST, createChain, moveChain, readChain, restartChain, trailLengthAt, trailReachOf, trailStrengthAt,
} from "../../main-site/js/explore/orbs-trails.js";

// The first of the steady numbers, so that nobody changes them unawares.
const FIRST_STEADY_NUMBERS = [49, 228, 57, 220];

// Just enough of an HTML element for the names and bubbles.
function fakeElement() {
  const element = {
    style: { setProperty() {} }, children: [], hidden: false, textContent: "", className: "", offsetWidth: 40, offsetHeight: 12, clientWidth: 800, clientHeight: 450,
    classList: { toggle() {}, add() {}, remove() {} },
    setAttribute() {},
    remove() {},
    append(...others) {
      element.children.push(...others);
    },
    prepend(...others) {
      element.children.unshift(...others);
    },
    getBoundingClientRect() {
      return { width: 800, height: 450, left: 0, top: 0 };
    },
  };
  return element;
}

// Runs `work` with just enough of a page round it. `work` gets a function that
// sets performance.now().
function withPage(work) {
  const realDocument = globalThis.document;
  const realObserver = globalThis.ResizeObserver;
  const realNow = performance.now;
  let clock = 1000;
  globalThis.document = { createElement: fakeElement };
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
  };
  performance.now = () => { return clock; };
  try {
    work((milliseconds) => { clock += milliseconds; });
  } finally {
    globalThis.document = realDocument;
    globalThis.ResizeObserver = realObserver;
    performance.now = realNow;
  }
}

// Flies a chain along x for some seconds and returns where it ends.
function flyChain(chain, from, speed, seconds) {
  const delta = 1 / 60;
  let x = from;
  for (let step = 0; step < Math.round(seconds * 60); step += 1) {
    x += speed * delta;
    moveChain(chain, x, 1, 0, speed, delta);
  }
  return x;
}

export function testOrbWordsAndFades() {
  withPage((passTime) => {
    const layer = fakeElement();
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 100);
    const orbs = createOrbs(THREE, { scene, layer, quality: "low", hasGlowPass: false, isMotionReduced: true });
    orbs.setPeople([{ id: "a", name: "Ana", colour: 1, isParty: false, isHere: true }]);
    orbs.place("a", { x: 0, y: 0, z: -4, share: 1, speed: 0, isInWater: false });
    assert.equal(orbs.update(0.1, camera), true, "somebody who fades in needs more pictures");
    for (let step = 0; step < 40; step += 1) {
      orbs.update(0.1, camera);
    }
    assert.equal(orbs.update(0.1, camera), false, "then it is calm again");
    const label = layer.children.find((child) => { return child.className.includes("explore-name"); });
    const [bubble] = label.children;
    orbs.say("a", "Hi there!");
    assert.equal(bubble.hidden, false);
    // With reduced motion hardly any picture is drawn in all that time.
    passTime(7000);
    orbs.update(0.1, camera);
    assert.equal(bubble.hidden, true, "the words go by the clock");
    orbs.say("a", "Hi again!");
    orbs.say("a", "");
    assert.equal(bubble.hidden, true, "no words, no bubble");
    // However far away, and whatever stands between: the name stays readable.
    for (const far of [-60, -90, -900]) {
      orbs.place("a", { x: 0, y: 0, z: far, share: 1, speed: 0, isInWater: false });
      orbs.update(0.1, camera);
      assert.notEqual(label.style.display, "none", `a name shows at ${-far} metres`);
      assert.ok(Number(label.style.opacity) >= 0.7, `and can be read at ${-far} metres`);
    }
    orbs.dispose();
    assert.equal(scene.children.length, 0);
  });
}

export function testTrailLength() {
  assert.equal(trailLengthAt(0), 0);
  const cruising = trailLengthAt(5);
  assert.ok(cruising >= 1 && cruising <= 3, "one to three metres at normal speed: " + cruising);
  assert.ok(trailLengthAt(1) < 1, "a hint when drifting");
  assert.ok(trailLengthAt(37) > cruising * 5, "much longer when somebody races");
  assert.equal(trailLengthAt(2000), TRAIL_LENGTH_MOST);
  assert.equal(trailStrengthAt(0.2), 0);
  assert.equal(trailStrengthAt(20), 1);
}

export function testTrailChain() {
  const eye = { x: 100000, y: 1, z: 0 };
  const numbers = new Float32Array(32 * 2 * 4);
  for (const speed of [2, 5, 37, 2000]) {
    const chain = createChain();
    restartChain(chain, 100000, 1, 0);
    const end = flyChain(chain, 100000, speed, 3);
    const covered = readChain(chain, eye, numbers, 0);
    assert.ok(covered <= TRAIL_LENGTH_MOST + 0.001, "never longer than it may be");
    assert.ok(covered > trailLengthAt(speed) * 0.8, `long enough at ${speed}: ${covered}`);
    assert.ok(Math.abs(numbers[0] - (end - eye.x)) < 0.01, "it begins at the orb");
    for (let sample = 1; sample < 32; sample += 1) {
      const here = sample * 4;
      const step = numbers[here - 4] - numbers[here];
      assert.ok(Math.abs(step - covered / 31) < 0.02 + covered * 0.001, "even steps, straight back");
      assert.ok(numbers[here + 3] <= numbers[here - 1], "the pattern runs backwards");
      assert.ok(numbers[128 + here] >= numbers[128 + here - 4], "the farther back, the older");
    }
  }
}

export function testTrailStopsAndJumps() {
  const chain = createChain();
  let x = flyChain(chain, 0, 5, 2);
  assert.equal(chain.isAlive, true);
  x = flyChain(chain, x, 0, 0.5);
  assert.equal(chain.isAlive, true, "it lingers when the orb stops");
  assert.ok(chain.length > trailLengthAt(5) * 0.5, "and doesn't snap back to the orb");
  x = flyChain(chain, x, 0, TRAIL_SECONDS);
  assert.equal(chain.isAlive, false, "then it is gone");
  x = flyChain(chain, x, 5, 1);
  assert.equal(chain.isAlive, true);
  moveChain(chain, x + 40, 1, 0, 5, 1 / 60);
  assert.equal(chain.isAlive, false, "no line across the map after a jump");
  const numbers = new Float32Array(32 * 2 * 4);
  assert.equal(readChain(chain, { x: 0, y: 0, z: 0 }, numbers, 0), 0);
  assert.ok(numbers.every((number) => { return Number.isFinite(number); }));
}

export function testTrailMeshes() {
  withPage(() => {
    const layer = fakeElement();
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 100);
    const orbs = createOrbs(THREE, { scene, layer, quality: "medium", hasGlowPass: false, isMotionReduced: false });
    const people = [];
    for (let index = 0; index < 16; index += 1) {
      people.push({ id: "p" + index, name: "Ana", colour: index % 7, isParty: false, isHere: true });
    }
    orbs.setPeople(people);
    const trails = scene.children.filter((mesh) => { return mesh.name === "explore-trails"; });
    assert.equal(trails.length, 2, "two draw calls for all trails together");
    let x = 0;
    // Everybody flies on for some pictures; "p0" can be hidden.
    function fly(count, speed, isFirstHidden) {
      let isFading = false;
      for (let step = 0; step < count; step += 1) {
        x += speed / 60;
        for (let index = 0; index < people.length; index += 1) {
          orbs.place("p" + index, { x, y: index * 0.5, z: -6 - index, share: 1, speed });
        }
        if (isFirstHidden) {
          orbs.place("p0", null);
        }
        isFading = orbs.update(1 / 60, camera);
      }
      return isFading;
    }
    const perTrail = () => { return trails[0].geometry.index.count / TRAILS_MOST; };
    fly(90, 5, false);
    assert.equal(trails[0].geometry.drawRange.count, perTrail() * (TRAILS_MOST - 1), "the nearest ones, with one place kept for your own");
    const { geometry } = trails[0];
    orbs.setQuality("low", false);
    assert.notEqual(trails[0].geometry, geometry);
    assert.ok(perTrail() < geometry.index.count / TRAILS_MOST / 2, "far simpler at low quality");
    fly(1, 5, false);
    assert.equal(trails[0].visible, true, "the trails stay through a change of quality");
    orbs.setMotionReduced(true);
    fly(60, 5, false);
    assert.equal(trails[0].visible, true, "reduced motion keeps a still trail");
    assert.equal(trails[0].material.uniforms.uMotion.value, 0);
    orbs.setPeople(people.slice(0, 1));
    fly(60, 5, false);
    assert.equal(trails[0].geometry.drawRange.count, perTrail());
    fly(60, 5, true);
    assert.equal(trails[0].visible, false, "no trail for somebody out of sight");
    fly(60, 5, false);
    assert.equal(fly(6, 0, false), true, "a trail that dissolves asks for pictures");
    assert.equal(fly(200, 0, false), false, "and then it is calm");
    assert.equal(trails[0].visible, false);
    orbs.dispose();
    assert.equal(scene.children.length, 0);
  });
}

// Flies a charge along x for some seconds. Returns how many bursts and bolts to
// the ground began, and the largest change of light between two pictures.
function flyCharge(charge, target, speed, seconds, isStill) {
  const delta = 1 / 60;
  const seen = { bursts: 0, discharges: 0, largestStep: 0 };
  for (let step = 0; step < Math.round(seconds * 60); step += 1) {
    const { burst, discharge, dischargeNumber } = charge;
    target.speed = speed;
    target.x += speed * delta;
    moveCharge(charge, target, delta, isStill);
    if (charge.burst > burst) {
      seen.bursts += 1;
    }
    if (charge.dischargeNumber > dischargeNumber) {
      seen.discharges += 1;
    }
    seen.largestStep = Math.max(seen.largestStep, Math.abs(charge.discharge - discharge));
    assert.ok(charge.energy >= 0 && charge.energy <= 1 && charge.discharge >= 0 && charge.discharge <= 1);
  }
  return seen;
}

// An orb this high over the water.
function targetAt(height) {
  return { x: 0, y: height, z: 0, speed: 0, surface: 0, surfaceKind: 2, slopeX: 0, slopeZ: 0 };
}

export function testArcCharge() {
  assert.equal(COLOURS[ARC].id, "arc");
  assert.equal(energyAt(1), 0, "no lightning when drifting");
  assert.ok(energyAt(5) > 0.2 && energyAt(5) < 0.7, "some at normal speed");
  assert.ok(energyAt(12.5) > 0.9, "all of it when racing");
  const charge = createCharge(0.4);
  const target = targetAt(20);
  calmCharge(charge, target);
  assert.equal(flyCharge(charge, target, 5, 4, false).bursts, 0, "no burst at normal speed");
  assert.equal(flyCharge(charge, target, 12.5, 6, false).bursts, 1, "one when it starts to race");
  assert.equal(charge.burst, 0, "which passes");
  assert.ok(charge.headingX > 0.99, "it knows which way it flies");
  flyCharge(charge, target, 0, 1, false);
  assert.ok(charge.energy < 0.05, "the bolts are gone long before the trail");
  let bursts = 0;
  for (let turn = 0; turn < 20; turn += 1) {
    bursts += flyCharge(charge, target, 0, 0.3, false).bursts + flyCharge(charge, target, 20, 0.3, false).bursts;
  }
  assert.ok(bursts <= 7, "never more often than every two seconds: " + bursts);
}

export function testArcDischarges() {
  const high = flyCharge(createCharge(0.4), targetAt(6), 5, 10, false);
  assert.equal(high.discharges, 0, "nothing to strike far below");
  const low = flyCharge(createCharge(0.4), targetAt(1), 5, 20, false);
  assert.ok(low.discharges >= 8 && low.discharges <= 30, "about one a second close above the water: " + low.discharges);
  assert.ok(low.largestStep < 0.45, "it swells and fades: " + low.largestStep);
  const still = createCharge(0.4);
  const calm = flyCharge(still, targetAt(1), 20, 10, true);
  assert.equal(calm.discharges + calm.bursts + still.discharge + still.burst, 0, "reduced motion has neither");
  const charge = createCharge(0.4);
  const target = targetAt(1);
  flyCharge(charge, target, 0, 0.6, false);
  const numbers = new Float32Array(12);
  writeCharge(charge, { x: 0, y: 2, z: 0 }, numbers, 0);
  assert.ok(Math.abs(numbers[1] + 1.98) < 0.001, "it ends on the water, seen from the eye");
  assert.ok(Math.hypot(numbers[0], numbers[2]) < 1, "right below the orb");
  assert.ok(numbers.every((number) => { return Number.isFinite(number); }));
  // A racing orb takes its bolt along, and the number of corners stays.
  const racing = createCharge(0.4);
  const racer = targetAt(1);
  let corners = 0;
  let boltNumber = -1;
  for (let step = 0; step < 300; step += 1) {
    flyCharge(racing, racer, 20, 1 / 60, false);
    if (racing.discharge > 0) {
      assert.ok(Math.abs(racing.fromX - racer.x) < 0.001, "the bolt begins at the orb");
      assert.ok(Math.abs(racing.toX - racer.x) < 3.5, "its foot is not left far behind");
      if (racing.dischargeNumber === boltNumber) {
        assert.equal(racing.dischargeCorners, corners, "it keeps its shape");
      }
      corners = racing.dischargeCorners;
      boltNumber = racing.dischargeNumber;
    }
  }
  assert.ok(boltNumber >= 0, "there was a bolt to look at");
}

export function testOnlyArcIsCharged() {
  assert.equal(STEADY_NUMBERS.length, STEADY_SIZE * STEADY_SIZE * 4);
  assert.deepEqual([...STEADY_NUMBERS.slice(0, 4)], FIRST_STEADY_NUMBERS, "the same numbers everywhere, always");
  for (let colour = 0; colour < COLOURS.length; colour += 1) {
    if (colour === ARC) {
      assert.ok(trailReachOf(colour) > 1);
    } else {
      assert.equal(trailReachOf(colour), 1, "the other trails keep their length");
    }
  }
  const chain = createChain();
  chain.reach = trailReachOf(ARC);
  flyChain(chain, 0, 500, 3);
  assert.ok(chain.length <= TRAIL_LENGTH_MOST, "Arc keeps to the limit as well");
}
