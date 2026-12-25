// The ponds: the wakes still know where they go in the shader of Fishing's
// water, and every orb gets its slot and its rings.
import assert from "node:assert/strict";
import * as THREE from "../../main-site/vendor/three/three.site.r187b.min.js";
import { readFileSync } from "node:fs";
import { RIPPLE_GAP_SECONDS, WAKE_ORBS, WAKE_ORBS_LOW } from "../../main-site/js/explore/limits.js";
import { SHADE_LINE, WAKE_LINE, lendWakes, patchWaterShader } from "../../main-site/js/explore/pond-wake.js";

const script = new URL("../../main-site/js/", import.meta.url);

function read(path) {
  return readFileSync(new URL(path, script), "utf8");
}

const SHADER = ["uniform vec3 uFoam;", "void main() {", "  vec3 normal;", WAKE_LINE, SHADE_LINE, "}"].join("\n");

// Water that only writes down what it is asked for.
function fakeWater() {
  const asked = { rings: 0, splashes: 0 };
  const materials = [0, 1].map(() => {
    return { fragmentShader: SHADER, uniforms: {}, needsUpdate: false };
  });
  return {
    asked,
    mesh: { material: materials },
    ripple() {
      asked.rings += 1;
    },
    splash() {
      asked.splashes += 1;
    },
  };
}

// Fishing's water has each line the wakes hang on exactly once.
export function testWakeLines() {
  const lines = read("fishing/scene-water.js").split("\n");
  for (const wanted of [WAKE_LINE, SHADE_LINE]) {
    const found = lines.filter((line) => {
      return line.includes(JSON.stringify(wanted));
    });
    assert.equal(found.length, 1, `once in scene-water.js: ${wanted}`);
  }
}

export function testWakePatch() {
  const patched = patchWaterShader(SHADER).split("\n");
  assert.ok(patched.findIndex((line) => { return line.includes("addOrbWakes(point"); }) === patched.indexOf(WAKE_LINE) - 1);
  assert.ok(patched.findIndex((line) => { return line.includes("colour = shadeWakes"); }) === patched.indexOf(SHADE_LINE) - 1);
  for (const line of [WAKE_LINE, SHADE_LINE, "void main() {"]) {
    assert.throws(() => { patchWaterShader(SHADER.replace(line, "")); }, "a line is gone");
    assert.throws(() => { patchWaterShader(`${SHADER}\n${line}`); }, "a line is there twice");
  }
}

export function testWakeSlots() {
  const water = fakeWater();
  const wakes = lendWakes(water);
  assert.ok(wakes.hasShader);
  const moment = { deltaSeconds: 1 / 30, eye: { x: 0, z: 0 }, quality: "high" };
  const people = Array.from({ length: 14 }, (unused, index) => {
    return { id: `p${index}`, x: index, y: -0.2, z: 0, depth: 1, isOwn: index === 0 };
  });
  const strengths = water.mesh.material[0].uniforms.uOrbStrength.value;
  function drawnCount() {
    return strengths.filter((strength) => { return strength > 0; }).length;
  }
  wakes.setOrbs(people, moment);
  assert.equal(drawnCount(), WAKE_ORBS);
  assert.equal(water.mesh.material[0].uniforms.uOrbs, water.mesh.material[1].uniforms.uOrbs, "both materials read the same places");
  wakes.setOrbs(people, { ...moment, quality: "low" });
  assert.equal(drawnCount(), WAKE_ORBS_LOW);
  wakes.setOrbs([], moment);
  assert.equal(drawnCount(), 0);
}

export function testWakeRings() {
  const water = fakeWater();
  const wakes = lendWakes(water);
  const orb = { id: "me", x: 0, y: 3, z: 0, depth: 0, isOwn: true };
  const moment = { deltaSeconds: 1 / 30, eye: { x: 0, z: 0 }, quality: "high" };
  function step(seconds, speedX, y) {
    for (let time = 0; time < seconds; time += moment.deltaSeconds) {
      orb.x += speedX * moment.deltaSeconds;
      orb.y = Math.max(y, orb.y - 4 * moment.deltaSeconds);
      if (orb.y < 0.1) {
        orb.depth = 1;
      } else {
        orb.depth = 0;
      }
      moment.eye.x = orb.x;
      wakes.setOrbs([orb], moment);
    }
  }
  step(1.2, 0, -0.2);
  assert.deepEqual(water.asked, { rings: 1, splashes: 1 }, "a dive in gives one splash and one ring");
  step(2, 5, -0.2);
  assert.equal(water.asked.rings, 1, "straight on: the wake, no rings");
  step(2, 0, -0.2);
  assert.equal(water.asked.rings, 2, "a stop gives one ring");
  // Put somewhere else: no splash, no wake across the pond.
  orb.x += 90;
  orb.y = -0.2;
  step(0.1, 0, -0.2);
  const speeds = water.mesh.material[0].uniforms.uOrbs.value;
  assert.ok(Math.hypot(speeds[2], speeds[3]) < 0.5, "a jump leaves no wake");
  assert.equal(water.asked.splashes, 1);
  // Shaking to and fro never uses up all of the water's rings.
  const before = water.asked.rings;
  for (let turn = 0; turn < 12; turn += 1) {
    step(RIPPLE_GAP_SECONDS + 0.05, 5 * Math.cos(turn * Math.PI), -0.2);
  }
  assert.ok(water.asked.rings - before <= 6);
}

// The small Three.js of the site has everything the ponds ask for.
export function testPondThree() {
  for (const file of ["pond-world.js", "pond-wake.js", "mist-sea.js"]) {
    for (const [, name] of read(`explore/${file}`).matchAll(/THREE\.([A-Z]\w+)/g)) {
      assert.ok(name in THREE, `${file}: ${name} isn't in the site's Three.js`);
    }
  }
}
