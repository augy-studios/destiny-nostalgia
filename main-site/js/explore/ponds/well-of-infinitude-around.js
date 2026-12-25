// Explore: the whole of the Well of Infinitude round its fishing spot, on Europa: a
// lake of Vex milk in an amber cavern, with a colossal prow of bronze slabs and a
// crown of blocky arms rising out of it.
//
// One stands on the edge of a floor of Vex plates, with curved bases and heaps of
// blocks on both sides. Behind it a tall wall with a gateway leads into a golden hall
// full of machines, and behind that a passage through the ice comes out in a blue
// canyon. From outside the place is a hill of ice and dark rock in a sea of mist.
//
// The pond (js/fishing/ponds/well-of-infinitude.js) paints most of that flat for one
// who stands still. Here only its water, its sky and its light stay; everything else
// is built again, whole and in its true size.
//
// Called by pond-world.js; around-kit.js says what goes in and what comes out.

import { countFor } from "../../fishing/scene-parts.js";
import { addSparks } from "../../fishing/scene-sparks.js";
import { seededRandom } from "../../fishing/fish-models.js";
import { contentQualityFor, disposeAround, makePacer } from "./around-kit.js";
import { ROCK, buildBanks, buildCavern, buildFarHills, buildHill, buildIcicles, buildOutside, buildPassage, rockDepthAt } from "./well-of-infinitude-around-cavern.js";
import { buildFloor, buildHall, buildTallWall } from "./well-of-infinitude-around-floor.js";
import { makeGroundAt } from "./well-of-infinitude-around-ground.js";
import { AIR_GLSL, makeAir, makeSolidMaterial, makeSurfaces } from "./well-of-infinitude-around-look.js";
import { LAKE_LEVEL, hillAt, inPassageBy, insideBy, mix, roofAt, smooth, turnOf, wallAt } from "./well-of-infinitude-around-plan.js";
import { buildArms, buildLakeThings, buildProw } from "./well-of-infinitude-around-prow.js";
import { makeTilingNoise } from "./sunken-lair-around-look.js";
import { makeWorks } from "./sunken-lair-around-shapes.js";

// The hill stands in the mist, which lies this far below the lake.
export const MIST_SEA = { level: 38, halfWidth: 215, halfDepth: 235, middleZ: -10, white: "#8fa0b2", gap: "#5d7086", paintClouds };
// How far there is anything to stand on.
const LAND_REACH = 330;

// Paints the cloud of the mist: red is how high it stands, green how light it is.
function paintClouds(THREE, quality) {
  const size = countFor(quality, 256, 192, 128);
  const random = seededRandom(3127);
  const layers = [[4, 0.5], [9, 0.28], [21, 0.15], [46, 0.07]].map(([cells, share]) => {
    return [makeTilingNoise(random, cells), share];
  });
  const heightAt = (across, down) => {
    return layers.reduce((total, [noiseAt, share]) => {
      return total + noiseAt(across, down) * share;
    }, 0);
  };
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const height = heightAt(column / size, row / size);
      const light = 0.5 + (height - heightAt((column + 3) / size, (row - 2) / size)) * 4.4;
      const spot = (row * size + column) * 4;
      image.data[spot] = 255 * Math.min(1, Math.max(0, height * 1.5 - 0.25));
      image.data[spot + 1] = 255 * Math.min(1, Math.max(0, light));
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// Puts away what the pond only painted, or built small for one point of view.
function clearPond(pond) {
  pond.group.traverse((object) => {
    if (object.isMesh === true && object !== pond.sky.mesh) {
      object.visible = false;
    }
  });
}

/* ------------------------------------------------------------------ */
/* The lake of milk                                                     */
/* ------------------------------------------------------------------ */

// What the milk mirrors: the glowing haze low over the lake, the dark roof above.
const MIRRORED = `vec3 mirroredSky(vec3 direction, vec3 origin) {
  vec3 low = mix(vec3(0.33, 0.335, 0.20), vec3(0.20, 0.155, 0.08), smoothstep(0.02, 0.34, direction.y));
  return mix(low, vec3(0.055, 0.036, 0.02), smoothstep(0.24, 0.8, direction.y));
}
vec3 oldMirroredSky(vec3 direction, vec3 origin) {`;

// The milk itself, laid over what the pond's water came out as: cream with bright
// curls that drift, seen through the cavern's own air.
const MILK = `
  float milkAway = length(cameraPosition - vWorld);
  vec2 drift = vec2(uWaterTime * 0.012, uWaterTime * 0.007);
  vec2 milkSpot = vec2(vWorld.x * 0.8, vWorld.z * 1.25) / 9.5;
  float curl = texture2D(milkMap, milkSpot + drift).b;
  curl = max(curl, 0.75 * texture2D(milkMap, milkSpot.yx * 0.43 - drift * 0.7 + 0.31).b);
  curl += 0.5 * texture2D(milkMap, milkSpot * 2.7 - drift * 1.7 + 0.6).b;
  curl += 0.35 * texture2D(milkMap, milkSpot * 7.3 + drift * 2.9 + 0.2).b * (1.0 - smoothstep(14.0, 60.0, milkAway));
  vec3 cream = mix(vec3(0.250, 0.325, 0.262), vec3(0.80, 0.90, 0.78), clamp(curl * 0.95, 0.0, 1.0));
  cream *= mix(0.80, 1.12, smoothstep(8.0, 60.0, milkAway));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, cream, 0.68) * (1.0 + 0.5 * uFlash);
  gl_FragColor.rgb = throughAir(gl_FragColor.rgb, vWorld);
  float fogAmount = 0.0 *`;

// The milk fills the cavern from wall to wall and runs in beside the platform, which
// the pond's own sheet does not, so this one takes its place, in the same material
// without the pond's near shore. Returns { mesh, follow(scene) }; follow() keeps up
// with the pond's own water.
function makeLake(THREE, quality, air, milkMap) {
  const cell = countFor(quality, 3, 4.2, 7);
  const [left, far] = [-96, -148];
  const across = Math.ceil(192 / cell);
  const back = Math.ceil(236 / cell);
  const positions = [];
  const indices = [];
  for (let row = 0; row <= back; row += 1) {
    for (let column = 0; column <= across; column += 1) {
      positions.push(left + column * cell, 0, far + row * cell);
    }
  }
  for (let row = 0; row < back; row += 1) {
    for (let column = 0; column < across; column += 1) {
      const [x, z] = [left + (column + 0.5) * cell, far + (row + 0.5) * cell];
      // Not under the floor, and not in the rock.
      const isUnderFloor = z > -4 && z < 78 && x > -26 && x < 24;
      if (insideBy(x, z) < -4 - cell || isUnderFloor) {
        continue;
      }
      const here = row * (across + 1) + column;
      indices.push(here, here + across + 1, here + 1, here + 1, here + across + 1, here + across + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  mesh.name = "around-lake";
  mesh.position.y = LAKE_LEVEL;
  let source = null;

  // Makes the material out of the pond's own, whose shore it leaves out.
  function takeMaterial(material) {
    const old = mesh.material;
    const openWater = (shader) => {
      return shader
        .replace(/float waterShoreDistance\(vec2 point\) \{/, "float waterShoreDistance(vec2 point) {\n  return 40.0;")
        .replace(/float waterNearShore\(vec2 point\) \{/, "float waterNearShore(vec2 point) {\n  return 0.0;");
    };
    const fragment = openWater(material.fragmentShader)
      .replace("void main() {", AIR_GLSL + "uniform sampler2D milkMap;\nvoid main() {")
      .replace("vec3 mirroredSky(vec3 direction, vec3 origin) {", MIRRORED)
      .replace("float fogAmount =", MILK);
    mesh.material = new THREE.ShaderMaterial({ uniforms: Object.assign({}, material.uniforms, air, { milkMap: { value: milkMap } }), vertexShader: openWater(material.vertexShader), fragmentShader: fragment, defines: Object.assign({}, material.defines), side: THREE.DoubleSide });
    old.dispose();
  }

  // Finds the pond's water once it is there, puts it away, follows its quality.
  function follow(scene) {
    if (source === null && scene !== null) {
      scene.traverse((object) => {
        if (object !== mesh && object.isMesh === true && Array.isArray(object.material) && object.material[0].uniforms !== undefined && object.material[0].uniforms.uWaterTime !== undefined) {
          source = object;
        }
      });
      if (source !== null) {
        source.updateWorldMatrix(true, false);
        mesh.position.y = source.matrixWorld.elements[13];
      }
    }
    if (source === null) {
      return;
    }
    source.visible = false;
    const wanted = source.material[0];
    if (mesh.material.isShaderMaterial !== true || JSON.stringify(mesh.material.defines) !== JSON.stringify(wanted.defines)) {
      takeMaterial(wanted);
    }
  }
  return { mesh, follow };
}

/* ------------------------------------------------------------------ */
/* Lights                                                               */
/* ------------------------------------------------------------------ */

// The green lamp on the prow and the tiny blue-white lights on the arms: soft points
// that always face the eye. [x, y, z, size, red, green, blue].
const LAMPS = [
  [-14.5, 18.5, -56.2, 4, 0.22, 0.56, 0.47], [-17, 12, -57, 19, 0.035, 0.10, 0.075], [-19, 6.5, -57.5, 17, 0.035, 0.09, 0.07], [-14.5, 18.5, -56.2, 1.0, 0.8, 1.6, 1.5],
  [-42.5, 27.9, -78, 1.9, 0.4, 0.9, 1.0], [-12.6, 44, -78, 1.9, 0.4, 0.9, 1.0], [6.4, 33.1, -72, 1.7, 0.4, 0.9, 1.0], [26.2, 33.8, -76, 1.9, 0.4, 0.9, 1.0], [34.1, 38, -76, 2, 0.4, 0.9, 1.0], [14.8, 23.2, -62, 1.9, 0.4, 0.9, 1.0], [34.4, 34.5, -76, 1.2, 0.4, 0.9, 1.0], [-27.1, 27.3, -74, 1.3, 0.4, 0.9, 1.0], [44.7, 54.8, -82, 1.4, 0.4, 0.9, 1.0],
  [0, 21.4, 34, 1.4, 0.5, 0.95, 1.0], [-28, 18, 35, 1.3, 0.5, 0.95, 1.0], [19, 22.4, 35, 1.3, 0.5, 0.95, 1.0],
];

const LAMP_VERTEX = `
attribute vec3 tone;
attribute vec3 corner;
varying vec2 vCorner;
varying vec3 vTone;
varying vec3 vWorld;
void main() {
  vCorner = corner.xy;
  vTone = tone;
  vWorld = position;
  vec4 seen = viewMatrix * vec4(position, 1.0);
  // They never get smaller than a point, however far off they are.
  float size = max(corner.z, 0.009 * -seen.z);
  seen.xy += corner.xy * size * 0.5;
  seen.z += min(1.5, corner.z);
  gl_Position = projectionMatrix * seen;
}
`;

const LAMP_FRAGMENT = `
precision highp float;
varying vec2 vCorner;
varying vec3 vTone;
varying vec3 vWorld;
uniform float uCharge;
${AIR_GLSL}
void main() {
  float away = length(vCorner);
  float glow = exp(-away * away * 5.0) * 0.45 + exp(-away * away * 60.0) * 1.8;
  glow *= smoothstep(1.0, 0.7, away) * (1.0 + 0.7 * uCharge + uFlash) * exp(-length(vWorld - cameraPosition) * 0.006);
  gl_FragColor = vec4(vTone * glow, 1.0);
}
`;

// One mesh with all the lamps.
function makeLamps(THREE, air) {
  const [positions, tones, corners, indices] = [[], [], [], []];
  LAMPS.forEach(([x, y, z, size, red, green, blue], index) => {
    for (const [across, up] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      positions.push(x, y, z);
      tones.push(red, green, blue);
      corners.push(across, up, size);
    }
    const first = index * 4;
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("tone", new THREE.BufferAttribute(new Float32Array(tones), 3));
  geometry.setAttribute("corner", new THREE.BufferAttribute(new Float32Array(corners), 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  const material = new THREE.ShaderMaterial({ uniforms: air, vertexShader: LAMP_VERTEX, fragmentShader: LAMP_FRAGMENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-lamps";
  return mesh;
}

// Light that comes down through the dust: [from, to, how wide at both, colour]. The
// first falls into the ice cave from its right (as SHAFT_FROM in -look.js has it),
// the others into the hall.
const SHAFTS = [
  [[-18, 19, 123], [1.6, 1.6, 110.5], [5.2, 8.5], [0.46, 0.70, 0.78]], [[-15.6, 20, 119], [2.8, 2.6, 106.5], [2.2, 3.6], [0.34, 0.54, 0.60]],
  [[16, 37, 60], [2, -1, 55], [6, 12], [0.66, 0.46, 0.20]], [[22, 36, 50], [8, -1, 48], [4, 8], [0.52, 0.36, 0.16]], [[4, 38, 68], [-10, -1, 60], [5, 10], [0.46, 0.33, 0.15]],
];

const SHAFT_VERTEX = `
attribute vec3 other;
attribute vec3 tone;
attribute vec3 corner;
varying vec3 vCorner;
varying vec3 vTone;
varying vec3 vWorld;
void main() {
  // A flat strip that always turns its broad side to the eye.
  vec3 along = normalize(other - position) * (1.0 - 2.0 * corner.y);
  vec3 toEye = normalize(cameraPosition - position);
  vec3 aside = cross(along, toEye);
  float broad = length(aside);
  vWorld = position + aside / max(broad, 0.05) * corner.x * corner.z;
  vCorner = vec3(corner.xy, smoothstep(0.1, 0.45, broad));
  vTone = tone;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;

const SHAFT_FRAGMENT = `
precision highp float;
varying vec3 vCorner;
varying vec3 vTone;
varying vec3 vWorld;
uniform float uTime;
uniform float uCameraOut;
void main() {
  float aside = 1.0 - vCorner.x * vCorner.x;
  float streaks = 0.72 + 0.28 * sin(vCorner.x * 9.0 + sin(vCorner.x * 5.0 + uTime * 0.11) * 2.0);
  float ends = smoothstep(0.0, 0.10, vCorner.y) * smoothstep(1.0, 0.45, vCorner.y);
  // Nobody runs into it as into a wall.
  float close = smoothstep(1.0, 9.0, length(vWorld - cameraPosition));
  gl_FragColor = vec4(vTone * aside * aside * streaks * ends * close * vCorner.z * 0.42 * (1.0 - uCameraOut), 1.0);
}
`;

// One mesh with all the light that falls through the dust.
function makeShafts(THREE, air) {
  const [positions, others, tones, corners, indices] = [[], [], [], [], []];
  SHAFTS.forEach(([from, to, wide, tone], index) => {
    for (const [aside, end] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
      const ends = [from, to];
      positions.push(...ends[end]);
      others.push(...ends[1 - end]);
      tones.push(...tone);
      corners.push(aside, end, wide[end]);
    }
    const first = index * 4;
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  });
  const geometry = new THREE.BufferGeometry();
  for (const [name, numbers] of [["position", positions], ["other", others], ["tone", tones], ["corner", corners]]) {
    geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(numbers), 3));
  }
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius += 14;
  const material = new THREE.ShaderMaterial({ uniforms: air, vertexShader: SHAFT_VERTEX, fragmentShader: SHAFT_FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-shafts";
  return mesh;
}

// The arcs of a storm, as the pond has them: three strikes between the arms, and
// small crackles on the prow. [from, middle, to, width].
const ARCS = [
  [[-33, 47, -78], [-6, 60, -66], [24, 52, -78], 0.5], [[-55, 26, -84], [-32, 26, -64], [-9, 44, -72], 0.5], [[6, 45, -70], [28, 28, -62], [49, 36, -80], 0.5],
  [[-14, 15, -52], [-20, 9, -48], [-22, 2, -52], 0.2], [[14, 20, -58], [20, 27, -60], [27, 30, -73], 0.2], [[-3, 26, -54], [0, 19, -49], [3, 14, -50], 0.2], [[24, 9, -57], [28, 5, -52], [33, 6, -57], 0.2],
];

/* ------------------------------------------------------------------ */
/* All of it                                                            */
/* ------------------------------------------------------------------ */

// How far out of the cavern a place is: 0 in it or in its rock, 1 outside.
function outsideAt(place) {
  const hill = hillAt(place.x, place.z);
  const over = smooth(hill - 5, hill + 1, place.y);
  if (insideBy(place.x, place.z) > 0 && place.y < 60) {
    return 0;
  }
  // The end of the passage is half in the open.
  const mouth = smooth(140, 156, place.z);
  if (inPassageBy(place.x, place.y, place.z) > -4) {
    return mouth;
  }
  return over;
}

// The stone close round someone who flies through the rock itself, so that there is
// never a hollow shell to look into. The deeper one is, the closer it comes. It is
// always drawn, tiny where it is not needed, and so it also tells where the eye is.
// Returns { mesh, eye }.
function makeStoneAround(THREE, solid) {
  const eye = new THREE.Vector3(0, 4, 0);
  const works = makeWorks(THREE, 1);
  works.into("stone");
  works.stone([0, 0, 0], [2, 2, 2], ROCK, 12, 2);
  const mesh = works.build(solid)[0];
  mesh.frustumCulled = false;
  mesh.onBeforeRender = (renderer, scene, camera) => {
    eye.setFromMatrixPosition(camera.matrixWorld);
    const deep = rockDepthAt(eye);
    let size = 0.0001;
    if (deep > 0) {
      size = mix(110, 7, smooth(0, 7, deep));
    }
    mesh.matrixWorld.makeScale(size, size, size).setPosition(eye);
  };
  return { mesh, eye };
}

// A number from the weather, or `other` where it says nothing.
function numberOr(value, other) {
  if (Number.isFinite(value)) {
    return value;
  }
  return other;
}

// Called by pond-world.js; see around-kit.js for what goes in and comes out.
export async function buildAround(THREE, options) {
  const { pond, onProgress } = options;
  const quality = contentQualityFor(options.quality);
  let isStill = options.isMotionReduced === true;
  const breathe = makePacer(options.rest);
  const group = new THREE.Group();
  group.name = "around-well-of-infinitude";
  clearPond(pond);

  const surfaces = await makeSurfaces(THREE, quality, breathe);
  onProgress(0.3);
  const air = makeAir(THREE);
  const solid = makeSolidMaterial(THREE, surfaces, air, quality);
  const works = makeWorks(THREE, countFor(quality, 2, 1, 0));
  const steps = [buildCavern, buildIcicles, buildBanks, buildPassage, buildHill, buildOutside, buildFarHills, buildProw, buildArms, buildLakeThings, buildFloor, buildTallWall, buildHall];
  for (let index = 0; index < steps.length; index += 1) {
    steps[index](works);
    await breathe();
    onProgress(0.3 + (0.5 * (index + 1)) / steps.length);
  }
  const groundAt = makeGroundAt(works);
  await breathe();
  const { mesh: stone, eye } = makeStoneAround(THREE, solid);
  group.add(stone);
  const outer = [];
  const inner = [];
  for (const mesh of works.build(solid)) {
    if (mesh.name.includes("-hill")) {
      outer.push(mesh);
    } else if (!mesh.name.includes("passage")) {
      inner.push(mesh);
    }
    group.add(mesh);
  }
  const lamps = makeLamps(THREE, Object.assign({}, air));
  group.add(lamps);
  const shafts = makeShafts(THREE, Object.assign({}, air));
  group.add(shafts);
  inner.push(lamps, shafts);
  onProgress(0.9);
  const lake = makeLake(THREE, quality, air, surfaces[3]);
  group.add(lake.mesh);
  lake.follow(pond.group.parent);
  const sparks = addSparks(THREE, { group }, ARCS.map(([start, middle, end, width]) => {
    return { start: new THREE.Vector3(...start), middle: new THREE.Vector3(...middle), end: new THREE.Vector3(...end), width };
  }), { random: options.random, strikeCount: 3 });
  onProgress(1);

  // The pond hides its sky behind the cavern's walls; outside there is one.
  const sky = pond.sky.uniforms;
  const cavernAir = new THREE.Color("#8f8c66");
  const outsideAir = air.uOutsideAir.value;
  const nightTop = new THREE.Color("#454668");
  const nightLow = new THREE.Color("#bdb2cc");
  const nightCloud = new THREE.Color("#a79fbe");
  const plainDensity = pond.fog.density;
  let clock = 0;
  return {
    group,
    sheets: [],
    groundAt,
    groundReach: LAND_REACH,
    // Milk drips from the cavern's roof only: how far a place is out of that, 0 to 1.
    drynessAt: outsideAt,
    // Moves the milk and the lights, lets a storm charge them, and changes the air
    // between the cavern and the open ice.
    update(seconds, weather) {
      lake.follow(group.parent);
      if (!isStill) {
        clock = seconds;
      }
      air.uTime.value = clock;
      let flash = 0;
      let storminess = 0;
      let wetness = 0;
      if (weather !== null && weather !== undefined) {
        storminess = numberOr(weather.storminess, 0);
        wetness = numberOr(weather.wetness, 0);
        if (weather.strike) {
          flash = numberOr(weather.flash, 0) * (0.5 + 0.5 * numberOr(weather.strike.near, 1));
        }
      }
      const outside = outsideAt(eye);
      air.uCharge.value = Math.min(1, storminess * 0.8 + wetness * 0.1);
      air.uFlash.value = flash * (1 - outside);
      air.uCloudy.value = Math.min(1, wetness);
      sparks.setWeather({ storminess, lightningGlow: flash });
      sparks.animate(clock);
      air.uCameraOut.value = outside;
      air.uAir.value = Math.min(1.35, Math.max(0.5, pond.fog.density / Math.max(0.0001, plainDensity)));
      // Nobody in the cavern sees the hill, and nobody outside sees the cavern.
      const isFarIn = insideBy(eye.x, eye.z) > 6 && eye.y < roofAt(wallAt(turnOf(eye.x, eye.z)).bend, 0.3) - 6 && eye.z < 76;
      for (const mesh of outer) {
        mesh.visible = !isFarIn;
      }
      for (const mesh of inner) {
        mesh.visible = outside < 0.98;
      }
      lake.mesh.visible = outside < 0.98;
      pond.sky.mesh.visible = !isFarIn;
      pond.fog.color.copy(cavernAir).lerp(outsideAir, outside);
      sky.zenithColour.value.copy(nightTop);
      sky.horizonColour.value.copy(nightLow);
      sky.hazeColour.value.copy(nightLow);
      sky.cumulusAmount.value = 0.45;
      sky.cirrusAmount.value = 0.7;
      sky.cloudLit.value.copy(nightCloud);
      sky.glowStrength.value = 0;
    },
    // Everything is one mesh for each part of the cavern, so there is nothing to
    // thin out on a device that turns out to be slow.
    setQuality() {},
    setMotionReduced(flag) {
      isStill = flag;
    },
    dispose() {
      // The lake's uniforms are the pond's own, so only its material goes.
      disposeAround(group);
    },
  };
}
