// Explore, Restricted: everything the game's scene never shows. Outside, the
// building on Europa as it stood before the crash, in snow and ice under
// Jupiter. Below, the game's own basement, which is only drawn while you are
// down there, on the stairs, or look at it from above through the floor windows.
import { BASEMENT_PARTS } from "../../play/crypt-security-scene-basement.js";
import { UPSTAIRS_PARTS } from "../../play/crypt-security-scene-upstairs.js";
import { BASEMENT_CEILING, isInside, outlinePoints } from "../../play/crypt-security-scene-plan.js";
import { BELOW_PARTS } from "./crypt-security-below.js";
import { buildBuilding } from "./crypt-security-building.js";
import { buildCourt } from "./crypt-security-court.js";
import { createGrain } from "./crypt-security-grain.js";
import { buildLand, landAt, rootAt } from "./crypt-security-land.js";
import { ROOF, shellGapAt } from "./crypt-security-plan.js";
import { depthShareAt } from "./crypt-security-stairs-plan.js";
import { createShades, LAMP, RED_LAMP, STORM_AIR } from "./crypt-security-shades.js";
import { createShaper } from "./crypt-security-shaper.js";
import { createStairs } from "./crypt-security-stairs.js";
import { createSnow } from "./crypt-security-storm.js";

const HALL = outlinePoints(0.3, 24);
const HALL_LOW = -5.75;
const DOME_FOOT = 6.7;
const DOME_TALL = 9.2;
// The building opens when the eye is over it, this far above its roof. From
// every other side it stays whole.
const OPEN_ABOVE = 2.5;
const OPEN_WITHIN = 8;
// How much of the lab's haze is left when you look into it from outside.
const OUTSIDE_HAZE = 0.04;
// Its underside can only be seen from below this height.
const ROOT_FROM = -30;
const OPEN_SECONDS = 0.5;
// How much of the storm lies between the lab and an eye that looks into it from above.
const STORM_HAZE = 0.012;
// The haze downstairs, as the game has it: light half, dark half, thickness.
const LOW_HAZE = { light: [0.052, 0.082, 0.088], dark: [0.085, 0.062, 0.115], amount: [0.044, 0.036] };
// The air on the stairs and in the tunnel: dark, with some red in it.
const STAIR_HAZE = [0.03, 0.014, 0.011];

// Lets the page breathe between two pieces of building.
function rest() {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

// Whether a place is inside the lab: upstairs under the dome, or downstairs.
export function isInLab(x, y, z) {
  if (y < HALL_LOW || y > DOME_FOOT + DOME_TALL) {
    return false;
  }
  const share = Math.max(0, (y - DOME_FOOT) / DOME_TALL);
  const narrow = Math.sqrt(1 - share * share) * 0.8 + 0.2;
  return isInside(HALL, x / narrow, z / narrow);
}

// The lab's own groups, by the order its scene adds them in: upstairs first,
// then the basement, then the things that move.
function labOf(scene) {
  const children = [...scene.children];
  const upstairs = Object.keys(UPSTAIRS_PARTS);
  const basement = Object.keys(BASEMENT_PARTS);
  return {
    all: children,
    upstairs: children.slice(0, upstairs.length),
    basement: children.slice(upstairs.length, upstairs.length + basement.length),
    moving: children.slice(upstairs.length + basement.length),
  };
}

// The numbers the lab's materials share, from the first one that has them.
function sharedOf(group) {
  for (const { material } of group.children) {
    if (material.uniforms !== undefined && material.uniforms.isBelow !== undefined) {
      return material.uniforms;
    }
  }
  throw new Error("the lab's materials have no isBelow any more: see rooms/crypt-security-outside.js");
}

// The lamps' gleams: four corners round each, with its size across and up.
function makeGleams(THREE, material) {
  const lamps = [[LAMP, [1, 0.62, 0.24], 4], [RED_LAMP, [1, 0.12, 0.05], 2.6], [[-2.8, 29.85, -18.4], [1, 0.10, 0.06], 1.2]];
  const places = [];
  const spots = [];
  const tints = [];
  for (const [at, tint, size] of lamps) {
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      places.push(...at);
      spots.push(x, y, size, size);
      tints.push(...tint);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(places), 3));
  geometry.setAttribute("spot", new THREE.BufferAttribute(new Float32Array(spots), 4));
  geometry.setAttribute("tint", new THREE.BufferAttribute(new Float32Array(tints), 3));
  const gleams = new THREE.Mesh(geometry, material);
  gleams.frustumCulled = false;
  gleams.renderOrder = 1002;
  return gleams;
}

// Whether the building stands open for an eye at this place outside the lab.
function opensFor({ x, y, z }) {
  const gap = shellGapAt(x, z);
  if (gap < 0 && y < ROOF.top + 1) {
    return y > HALL_LOW;
  }
  return gap < OPEN_WITHIN && y > ROOF.top + OPEN_ABOVE;
}

// Builds it all into the room's scene. See `build` in ../room-world.js.
export async function buildOutside({ THREE, scene, camera, renderer, quality, tools, dress, isMotionReduced }) {
  const lab = labOf(scene);
  const shared = sharedOf(lab.upstairs[0]);
  // More things for each half of the basement, lit and shown like the game's own.
  for (const build of Object.values(BELOW_PARTS)) {
    await rest();
    const group = tools.pieceOf(build, tools.zones.down, [0, 0, 0]);
    dress(group);
    lab.basement.push(group);
    lab.all.push(group);
  }
  const stairs = await createStairs({ tools, dress, isMotionReduced });
  lab.all.push(...stairs.things);
  await rest();
  const grain = await createGrain(THREE, quality, rest);
  // The picture is finished afterwards at every quality (../finish.js).
  const shades = createShades(THREE, true, grain);
  const { uniforms } = shades;
  // What throws shadows, on the land and on the building alike.
  const blocks = [];
  // One shaper for each piece that can be out of sight on its own.
  const pieces = Object.fromEntries(["land", "root", "ice", "court", "walls", "roof"].map((name) => { return [name, createShaper(THREE, blocks)]; }));
  await buildLand({ shaper: pieces.land, root: pieces.root, ice: pieces.ice }, quality, rest);
  await rest();
  buildCourt(pieces.court, quality);
  await buildBuilding(pieces.walls, pieces.roof, quality, rest);
  await rest();

  const outside = new THREE.Group();
  const meshes = {};
  for (const [name, piece] of Object.entries(pieces)) {
    let material = shades.land;
    if (name === "walls" || name === "roof") {
      material = shades.building;
    }
    meshes[name] = new THREE.Mesh(await piece.gather(rest), material);
    outside.add(meshes[name]);
  }
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), shades.sky);
  const snow = createSnow({ THREE, shades, grain, upstairs: lab.upstairs, quality, isInLab, isMotionReduced });
  const gleams = makeGleams(THREE, shades.gleams);
  // The sky goes last, so that it is only worked out where it is seen.
  sky.renderOrder = 1000;
  sky.frustumCulled = false;
  outside.add(sky, ...snow.things, gleams);
  scene.add(outside);

  const kept = [];
  const usual = { light: new THREE.Vector3(), dark: new THREE.Vector3(), amount: new THREE.Vector2() };
  const lowHaze = { light: new THREE.Vector3(...LOW_HAZE.light), dark: new THREE.Vector3(...LOW_HAZE.dark), amount: new THREE.Vector2() };
  const stairHaze = new THREE.Vector3(...STAIR_HAZE);
  const stormHaze = { colour: new THREE.Vector3(...STORM_AIR), amount: new THREE.Vector2() };
  let open = 0;
  let lastSeconds = null;
  let airShare = 1;
  let isDisposed = false;

  // Shows or hides a thing for this one picture.
  function show(thing, isShown) {
    kept.push([thing, thing.visible]);
    thing.visible = isShown;
  }

  // Shows the basement; `hasCover` with its ceiling, as seen from inside it.
  function showBasement(hasCover) {
    for (const group of lab.basement) {
      show(group, true);
      for (const mesh of group.children) {
        if (mesh.userData.mode === "cover") {
          show(mesh, hasCover);
        } else if (mesh.userData.mode === "fire") {
          show(mesh, false);
        }
      }
    }
  }

  // In the passage, on the stairs or in the tunnel: only the places one can see
  // through open doors, and the air of the floor above turning into that below.
  function chooseOnTheWay({ x, y, z }, part) {
    const seen = stairs.seenFrom(part);
    if (!seen.has("hall")) {
      for (const thing of [...lab.upstairs, ...lab.moving]) {
        show(thing, false);
      }
    }
    if (seen.has("basement")) {
      showBasement(true);
    }
    stairs.choose(seen, show);
    const share = depthShareAt(y);
    shared.isBelow.value = share;
    shared.fogLight.value.lerp(lowHaze.light, share);
    shared.fogDark.value.lerp(lowHaze.dark, share);
    lowHaze.amount.set(LOW_HAZE.amount[0] * airShare, LOW_HAZE.amount[1] * airShare);
    shared.fogAmount.value.lerp(lowHaze.amount, share);
    const own = stairs.ownAirAt({ x, y, z });
    shared.fogLight.value.lerp(stairHaze, own);
    shared.fogDark.value.lerp(stairHaze, own);
  }

  // Lays the storm over the lab for an eye outside: only haze, nothing falls in.
  function hazeFromStorm() {
    const thickness = snow.getThickness();
    const share = Math.min(1, thickness * 2);
    shared.fogLight.value.lerp(stormHaze.colour, share);
    shared.fogDark.value.lerp(stormHaze.colour, share);
    stormHaze.amount.setScalar(STORM_HAZE * thickness * thickness * airShare);
    shared.fogAmount.value.add(stormHaze.amount);
  }

  // The scene decides what is seen just before each picture; this comes after it.
  scene.onBeforeRender = function choose() {
    const { x, y, z } = camera.position;
    const isInLabNow = isInLab(x, y, z);
    show(outside, outside.visible && !isInLabNow);
    usual.light.copy(shared.fogLight.value);
    usual.dark.copy(shared.fogDark.value);
    usual.amount.copy(shared.fogAmount.value);
    if (!isInLabNow && open <= 0.001) {
      // The building is shut: nothing of the lab can be seen.
      for (const thing of lab.all) {
        show(thing, false);
      }
      return;
    }
    if (!isInLabNow) {
      // Looked into from outside, its haze would lie over it like a lid.
      shared.fogAmount.value.multiplyScalar(OUTSIDE_HAZE);
      hazeFromStorm();
    }
    const part = stairs.partAt(camera.position);
    if (isInLabNow && part !== null) {
      chooseOnTheWay(camera.position, part);
      return;
    }
    let where = "hall";
    if (y < BASEMENT_CEILING) {
      where = "basement";
    }
    stairs.choose(stairs.seenFrom(where), show);
    if (y < BASEMENT_CEILING) {
      for (const thing of [...lab.upstairs, ...lab.moving]) {
        show(thing, false);
      }
      showBasement(isInLabNow);
      shared.isBelow.value = 1;
      shared.fogLight.value.set(...LOW_HAZE.light);
      shared.fogDark.value.set(...LOW_HAZE.dark);
      shared.fogAmount.value.set(LOW_HAZE.amount[0] * airShare, LOW_HAZE.amount[1] * airShare);
    } else if (quality !== "low" && isInLabNow) {
      showBasement(false);
    }
  };
  // Puts everything back, so that the scene finds it as it left it.
  scene.onAfterRender = function putBack() {
    while (kept.length > 0) {
      const [thing, wasShown] = kept.pop();
      thing.visible = wasShown;
    }
    shared.isBelow.value = 0;
    shared.fogLight.value.copy(usual.light);
    shared.fogDark.value.copy(usual.dark);
    shared.fogAmount.value.copy(usual.amount);
  };

  // Follows the eye: the sky, the air, and the side of the shell that opens.
  function update({ eye, view, seconds, delta, weather }) {
    stairs.update(eye, delta);
    airShare = view.airShare;
    uniforms.uAir.value = view.airShare;
    uniforms.uSeconds.value = seconds;
    uniforms.uPixels.value = renderer.domElement.height;
    uniforms.uGleam.value = 0.35 + 0.65 * view.airShare;
    const isUnder = eye.y > rootAt(eye.x, eye.z) && eye.y < landAt(eye.x, eye.z) - 1.2 && (shellGapAt(eye.x, eye.z) > 0 || eye.y < HALL_LOW);
    uniforms.uIsUnder.value = Number(isUnder);
    snow.update({ weather, eye, isUnder, delta });
    sky.position.copy(eye);
    sky.scale.setScalar(view.far * 0.8);
    let step = 1;
    if (lastSeconds !== null) {
      step = Math.max(0.02, seconds - lastSeconds) / OPEN_SECONDS;
    }
    lastSeconds = seconds;
    if (opensFor(eye)) {
      open = Math.min(1, open + step);
    } else {
      open = Math.max(0, open - step);
    }
    // From between the walls the shell stays whole, and the lab opens instead.
    uniforms.uOpen.value = open * Number(eye.y > ROOF.top);
    meshes.roof.visible = uniforms.uOpen.value < 1;
    meshes.root.visible = isUnder || eye.y < ROOT_FROM;
  }

  return {
    update,
    openAirAt: snow.openAirAt,
    setMotionReduced(flag) {
      snow.setMotionReduced(flag);
      stairs.setMotionReduced(flag);
    },
    dispose() {
      if (isDisposed) {
        return;
      }
      isDisposed = true;
      scene.onBeforeRender = function nothing() {};
      scene.onAfterRender = function nothing() {};
      scene.remove(outside);
      for (const thing of [...Object.values(meshes), sky, ...snow.things, gleams]) {
        thing.geometry.dispose();
        thing.material.dispose();
      }
      for (const texture of Object.values(grain)) {
        texture.dispose();
      }
    },
  };
}
