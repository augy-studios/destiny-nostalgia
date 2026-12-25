// Explore, Restricted: the snow outside the building, from the calm fall of a
// quiet night to a snowstorm like those on Europa: pale blue air that swallows
// everything a way off, and snow that the wind tears along. When it storms comes
// from ../room-weather.js. Here its numbers go to the shaders of
// crypt-security-shades.js, which draw the thick air and the snow that streams
// over the ground and the roof. The flakes and the storm seen through the
// glass of the lab's dome are made here. No snow gets into the building.
import { DRIFT_REPEAT, createStormDrive } from "../room-weather.js";
import { BASEMENT_CEILING } from "../../play/crypt-security-scene-plan.js";
import { PORCH, roofHeightAt, shellGapAt } from "./crypt-security-plan.js";
import { makeRandom } from "./crypt-security-shaper.js";

// How many flakes fall on a calm night, and how many in the thick of a storm.
const FLAKES = { low: 260, medium: 800, high: 1500 };
const STORM_FLAKES = { low: 900, medium: 3200, high: 6000 };
// The rings of driven snow round the eye: how far off each is, in metres.
const GUST_RINGS = { low: [9], medium: [16, 7], high: [26, 13, 6] };
// The fewer rings, the thicker the veils of fine snow on each of them.
const VEIL_SHARES = { low: 0.32, medium: 0.25, high: 0.14 };
const RING_SIDES = 24;
// They come in once this much of the snow is blowing.
const GUSTS_FROM = 0.35;
// The light wind of a calm night, metres a second: across, down and along.
const CALM_WIND = [-3.4, -0.7, -1.3];
// How much faster snow falls when it is driven.
const DRIVEN_FALL = 2.2;
// Whole numbers of both boxes of flakes, which are 28 and 14 metres high.
const DRIFT_REPEAT_DOWN = 2800;
// Reduced motion shows the calm picture of a moment: how far on the snow is.
const STILL_SECONDS = 12;
// Moving on this far from one picture to the next is a jump to another spot.
const JUMP_METRES = 8;
// How much of the wind is heard: between the building's walls, in the hall, on
// the way down and in the basement, and down in the ice.
const OPEN_AIR = { gallery: 0.5, hall: 0.3, basement: 0.12, ice: 0.05 };

// What the glass of the dome shows in a storm: the mountains go, and snow is
// driven past. It is put before the words that lay the hall's haze over it.
const GLASS_FROM = "vec4 haze = hazeTo(vPlace);";
const GLASS_START = `
  uniform float uSnowThick;
  uniform float uGlassBlow;
  uniform vec2 uGlassDrift;
  uniform sampler2D uStrands;
  // One fixed number from 0 to 1 for each cell of a sheet.
  float flakeChance(vec2 cell) {
    vec3 mixed = fract(vec3(cell.xyx) * vec3(0.1031, 0.1030, 0.0973));
    mixed += dot(mixed, mixed.yzx + 33.33);
    return fract((mixed.x + mixed.y) * mixed.z);
  }
  // Snow driven past the glass: one streak to a cell of this size, in metres.
  float drivenPast(vec2 pane, vec2 size) {
    vec2 cell = pane / size;
    cell.x += 41.0 * flakeChance(vec2(floor(cell.y), 7.0));
    vec2 corner = floor(cell);
    vec2 spot = fract(cell) - vec2(0.5, 0.3 + 0.4 * flakeChance(corner + 5.0));
    float chance = flakeChance(corner);
    return smoothstep(1.0, 0.2, length(spot * vec2(2.1, 5.0) / (0.4 + 0.6 * chance))) * step(0.45, chance);
  }
`;
const GLASS_STORM = `
    if (uSnowThick > 0.0) {
      // The glass runs half round the hall: about 70 metres by 10.
      vec2 pane = vUv * vec2(70.0, 10.0);
      float slant = pane.y + pane.x * 0.12;
      float veil = texture2D(uStrands, vec2(slant * 1.4, pane.x * 0.3 - uGlassDrift.x) / 24.0).a;
      float streaks = drivenPast(vec2(pane.x - uGlassDrift.y, slant), vec2(1.7, 0.30)) + 0.6 * drivenPast(vec2(pane.x - uGlassDrift.y * 0.75, slant + 4.0), vec2(0.9, 0.17));
      vec3 driven = vec3(0.50, 0.57, 0.80) * (0.45 + 0.75 * veil + 0.85 * streaks * smoothstep(0.2, 0.7, uGlassBlow));
      colour = mix(colour, driven * vGlow, smoothstep(0.0, 0.8, uSnowThick) * 0.94);
    }
    `;

// Falling snow: places from 0 to 1 in the box that goes along with the eye.
// `turn` says how far a storm has to build before a flake shows.
function makeFlakes(THREE, material, calmCount, count) {
  const random = makeRandom(12);
  const places = new Float32Array(count * 3).map(() => { return random(); });
  const speeds = new Float32Array(count).map(() => { return 0.5 + random() * 1.4; });
  const turns = new Float32Array(count).map((unused, index) => {
    return Math.max(0, (index + 1 - calmCount) / (count - calmCount)) * 0.97;
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(places, 3));
  geometry.setAttribute("speed", new THREE.BufferAttribute(speeds, 1));
  geometry.setAttribute("turn", new THREE.BufferAttribute(turns, 1));
  const flakes = new THREE.Points(geometry, material);
  flakes.frustumCulled = false;
  flakes.renderOrder = 1001;
  return flakes;
}

// The rings of driven snow round the eye, all in one mesh. The widest comes first,
// so that the nearer ones lie over it.
function makeGusts(THREE, material, wides) {
  const places = [];
  const sizes = [];
  for (const wide of wides) {
    for (let index = 0; index < RING_SIDES; index += 1) {
      const from = (index * Math.PI * 2) / RING_SIDES;
      const to = ((index + 1) * Math.PI * 2) / RING_SIDES;
      for (const [angle, height] of [[from, -1.2], [to, -1.2], [to, 1.2], [from, -1.2], [to, 1.2], [from, 1.2]]) {
        places.push(Math.cos(angle), height, Math.sin(angle));
        sizes.push(wide);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(places), 3));
  geometry.setAttribute("wide", new THREE.BufferAttribute(new Float32Array(sizes), 1));
  const gusts = new THREE.Mesh(geometry, material);
  gusts.frustumCulled = false;
  gusts.renderOrder = 1000.5;
  gusts.visible = false;
  return gusts;
}

// Lets the glass of the dome show the storm. `upstairs` is the lab's groups.
// Returns the numbers it is drawn with.
function dressGlass(THREE, upstairs, strands) {
  const uniforms = { uSnowThick: { value: 0 }, uGlassBlow: { value: 0 }, uGlassDrift: { value: new THREE.Vector2() }, uStrands: { value: strands } };
  for (const group of upstairs) {
    for (const { userData, material } of group.children) {
      if (userData.map === "mountains" && material.uniforms.uSnowThick === undefined) {
        if (!material.fragmentShader.includes(GLASS_FROM)) {
          throw new Error("the glass of the dome has other words now: see GLASS_FROM in rooms/crypt-security-storm.js");
        }
        material.fragmentShader = GLASS_START + material.fragmentShader.replace(GLASS_FROM, GLASS_STORM + GLASS_FROM);
        Object.assign(material.uniforms, uniforms);
        material.needsUpdate = true;
      }
    }
  }
  return uniforms;
}

// Makes the snow. `shades` is createShades() of crypt-security-shades.js, `grain`
// its textures. isInLab(x, y, z) says what the lab is. Returns
//   things     the falling and the driven snow, to be put into the scene
//   update({ weather, eye, isUnder, delta })   weather as in ../room-weather.js,
//              or null for a calm night; isUnder is true down in the ice
//   getThickness()  how thick the snow in the air is outside, 0 to 1
//   openAirAt(eye)  how much of the wind is heard at a place, 0 to 1
//   setMotionReduced(flag)
export function createSnow({ THREE, shades, grain, upstairs, quality, isInLab, isMotionReduced }) {
  const { uniforms } = shades;
  const flakes = makeFlakes(THREE, shades.flakes, FLAKES[quality], STORM_FLAKES[quality]);
  const gusts = makeGusts(THREE, shades.gusts, GUST_RINGS[quality]);
  uniforms.uVeilShare.value = VEIL_SHARES[quality];
  const glass = dressGlass(THREE, upstairs, grain.strands);
  const storm = createStormDrive();
  const flakeDrift = uniforms.uFlakeDrift.value;
  let isStill = isMotionReduced;
  let thickness = 0;
  // Where the eye was in the last picture.
  const lastEye = new THREE.Vector3(Infinity, 0, 0);

  // Whether a place is between the walls of the building and the lab.
  function isBetweenWalls({ x, y, z }) {
    return shellGapAt(x, z) < 0 && y < roofHeightAt(x, z) && z > PORCH.back;
  }

  // Lets the flakes fly on with the wind of `drive`.
  function moveFlakes(drive, delta) {
    // Steady snow has most of its wind and its flakes long before the storm.
    const share = Math.min(1, drive.blow * 1.6);
    const way = uniforms.uFlakeWay.value;
    way.set(CALM_WIND[0] + (drive.windX - CALM_WIND[0]) * share, CALM_WIND[1] - DRIVEN_FALL * share, CALM_WIND[2] + (drive.windZ - CALM_WIND[2]) * share);
    if (isStill) {
      flakeDrift.set(...CALM_WIND).multiplyScalar(STILL_SECONDS);
      uniforms.uSeconds.value = STILL_SECONDS;
    } else {
      flakeDrift.addScaledVector(way, delta);
      // Whole boxes of flakes, so that the numbers stay small and nothing jumps.
      flakeDrift.set(flakeDrift.x % DRIFT_REPEAT, flakeDrift.y % DRIFT_REPEAT_DOWN, flakeDrift.z % DRIFT_REPEAT);
    }
    uniforms.uFlakeShare.value = share;
    flakes.geometry.setDrawRange(0, FLAKES[quality] + Math.ceil((STORM_FLAKES[quality] - FLAKES[quality]) * share));
  }

  return {
    things: [gusts, flakes],
    update({ weather, eye, isUnder, delta }) {
      // Indoors, and down in the ice, there is no snow round the eye.
      const isSheltered = isUnder || isInLab(eye.x, eye.y, eye.z) || isBetweenWalls(eye);
      const drive = storm.update(weather, delta, { isStill, isSheltered, isElsewhere: lastEye.distanceTo(eye) > JUMP_METRES });
      lastEye.copy(eye);
      moveFlakes(drive, delta);
      thickness = Math.min(1, drive.thick * (1 + 0.12 * drive.gust));
      uniforms.uSnowfall.value = thickness * drive.shelter;
      uniforms.uSnowBlow.value = drive.blow * drive.shelter;
      uniforms.uSnowDrift.value.set(drive.driftX, drive.driftZ);
      gusts.visible = uniforms.uSnowBlow.value > GUSTS_FROM;
      glass.uSnowThick.value = thickness;
      glass.uGlassBlow.value = drive.blow;
      // Along the glass the snow always goes the way the wind blows across.
      glass.uGlassDrift.value.set(drive.driftX * 0.5, drive.driftX);
    },
    getThickness() {
      return thickness;
    },
    openAirAt(eye) {
      if (isInLab(eye.x, eye.y, eye.z)) {
        if (eye.y < BASEMENT_CEILING) {
          return OPEN_AIR.basement;
        }
        return OPEN_AIR.hall;
      }
      if (uniforms.uIsUnder.value > 0.5) {
        return OPEN_AIR.ice;
      }
      if (isBetweenWalls(eye)) {
        return OPEN_AIR.gallery;
      }
      return 1;
    },
    setMotionReduced(flag) {
      isStill = flag;
    },
  };
}
