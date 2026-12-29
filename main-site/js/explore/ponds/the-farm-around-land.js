// Explore: the lie of the land round the Farm: the shore with its headland, the
// yard, the block of rock with the wood on it, the ditch, the field and the
// valley behind that rolls away into the mist.
//
// It is one mesh, close-knit where the farm stands and wider and wider outside. The
// garden before the garage lies about two metres lower than the yard.

import { countFor } from "../../fishing/scene-parts.js";
import { WATER_LEVEL, fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { distanceToPath, findGround } from "./around-kit.js";
import { addAir } from "./the-farm-around-look.js";

const SEED = 407;

// How far away (metres) the land and the lake end, behind the mountains' feet.
export const LAND_REACH = 1500;

// The shore: how far back (z) the water comes at each x. The headland with the
// tall pines sticks out at x -52, the jetty begins at x 0.
const SHORE = [
  [-1500, -170], [-600, -76], [-300, -28], [-190, -17], [-120, -14], [-92, -18], [-78, -26], [-67, -37], [-54, -42], [-44, -36], [-36, -23], [-28, -13], [-18, -7.5], [-11.5, -2.6], [7, -2.6],
  [10, -8], [14, -13], [24, -17], [40, -19], [70, -18], [96, -22], [122, 4], [142, 50], [172, 110], [250, 176], [500, 240], [1500, 520],
];

// The foot of the block of rock right of the yard, all the way round. The first
// ones are its bare face over the yard, then the back, then the side that falls
// into the lake.
export const CLIFF = [
  [-13, 66], [-11, 57], [-4, 50], [-3, 42], [1, 35], [3, 27], [9, 20], [12, 12], [19, 5], [28, 1], [40, -3], [54, -2], [70, -6], [88, -4], [100, 10], [106, 30], [116, 52], [108, 76], [90, 92], [66, 104], [40, 110], [18, 104], [2, 94], [-8, 80],
];
export const CLIFF_TOP = 15;

// The ditch between the yard and the field, its half width and its water.
export const DITCH = [[-10, 71], [-24, 73], [-36, 76.5], [-50, 78.5], [-64, 83], [-82, 84], [-104, 92], [-136, 88], [-190, 108], [-260, 104]];
export const DITCH_HALF = 2.7;
export const DITCH_WATER = 1.15;

// The football field: its middle and half sizes.
export const FIELD = { x: -66, z: 116, halfX: 33, halfZ: 19 };

// The rutted track: from the shore past the barn, round the garden's wall and over
// the bridge, straight on to the gate, and then as it always went. Its branch turns
// off into the garage.
export const TRACK = [[-46, -4], [-49, 10], [-50, 24], [-52.4, 38], [-55.4, 45], [-58.4, 52], [-61.6, 60], [-65, 70], [-66, 78], [-66, 90], [-67, 98], [-68, 112], [-68, 126], [-70, 139], [-84, 145], [-110, 146], [-150, 150], [-240, 190]];
export const TRACK_BRANCH = [[-50, 22], [-47.6, 30], [-43, 36], [-37, 39.6], [-29, 40.2]];
// Worn footpaths.
const PATHS = [
  [[-2, 2], [-5, 9], [-14, 13], [-25, 11], [-38, 13], [-46, 20]],
  [[-48, 40], [-48, 48], [-46.4, 56], [-42, 60], [-41, 62]],
  [[-46.4, 56], [-50, 64], [-53, 72]],
  [[-49, 8], [-46, -8], [-48, -20]],
  [[-70, 60], [-92, 63], [-112, 70], [-150, 72], [-220, 80]],
];
// Bare hollows with stones in them: [x, z, radius, depth].
const HOLLOWS = [[-92, 74, 5, 0.9], [-101, 58, 5, 0.9]];

// How high the yard and the floor of the sunken garden lie.
export const YARD_LEVEL = 3.2;
export const GARDEN_LEVEL = 1.35;
// The wall that holds the yard up round the garden: first from the garage to the
// steps, then from the steps along the track, where it falls to pieces.
export const GARDEN_WALLS = [
  [[-30.6, 43.2], [-38, 41.4], [-44, 42], [-46, 42]],
  [[-50, 42], [-52, 44], [-54, 47], [-57, 56], [-60, 66], [-62, 73]],
];
// The garden's steps: from x to x, and from the top (z) to the foot.
export const GARDEN_STEPS = { fromX: -50, toX: -46, topZ: 42, footZ: 46 };
const GARDEN = [[-23.4, 43.2], [-30.6, 43.2], [-38, 41.4], [-44, 42], [-46, 42], [-50, 42], [-52, 44], [-54, 47], [-57, 56], [-60, 66], [-62, 73], [-61, 76], [-22, 76], [-15, 64], [-17, 50]];
const GARDEN_EDGE = GARDEN.slice(0, 11);
const GARDEN_SLOPE = [GARDEN[0], [-17, 50], [-15, 64], [-22, 76]];
// Where the land is cut finer: the yard and the garden.
const FINE = { fromX: -70, toX: -15, fromZ: 6, toZ: 80 };

// Reads a list of [across, height] corners between its corners.
function readLine(line, across) {
  for (let index = 1; index < line.length; index += 1) {
    if (across <= line[index][0]) {
      const from = line[index - 1];
      const share = Math.min(1, Math.max(0, (across - from[0]) / (line[index][0] - from[0])));
      return from[1] + (line[index][1] - from[1]) * share;
    }
  }
  return line[line.length - 1][1];
}

// Whether a place is inside a closed outline of [x, z] corners.
function isInsideShape(shape, pointX, pointZ) {
  let isInside = false;
  let previous = shape[shape.length - 1];
  for (const corner of shape) {
    if ((corner[1] > pointZ) !== (previous[1] > pointZ) && pointX < ((previous[0] - corner[0]) * (pointZ - corner[1])) / (previous[1] - corner[1]) + corner[0]) {
      isInside = !isInside;
    }
    previous = corner;
  }
  return isInside;
}

// How far inside the foot of the cliff a place is (metres); below 0 is outside.
export function insideCliff(pointX, pointZ) {
  const away = distanceToPath(CLIFF.concat([CLIFF[0]]), pointX, pointZ);
  if (isInsideShape(CLIFF, pointX, pointZ)) {
    return away;
  }
  return -away;
}

// How much of a place belongs to the sunken garden, 0 to 1. It begins sharply at
// its wall and slopes up slowly toward the cliff.
export function gardenShare(pointX, pointZ) {
  if (pointX < -64 || pointX > -13 || pointZ < 40 || pointZ > 78) {
    return 0;
  }
  let toWall = distanceToPath(GARDEN_EDGE, pointX, pointZ);
  if (!isInsideShape(GARDEN, pointX, pointZ)) {
    toWall = -toWall;
  }
  return smoothStep(-0.4, 0.25, toWall) * smoothStep(0, 7, distanceToPath(GARDEN_SLOPE, pointX, pointZ));
}

// How high the wood on the cliff stands at a place.
export function cliffTopAt(pointX, pointZ) {
  return CLIFF_TOP + 3.4 * (fractalNoise(pointX * 0.045 + 9, pointZ * 0.045 + 4, SEED + 5, 3) - 0.42) + 2.4 * smoothStep(0, 26, insideCliff(pointX, pointZ));
}

// How bare the ground is at a place, 0 to 1: tracks, paths, hollows and edges.
export function bareShare(pointX, pointZ) {
  let bare = 0;
  if (pointX > -270 && pointX < 30 && pointZ < 210) {
    const wander = 0.9 * (fractalNoise(pointX * 0.3, pointZ * 0.3, SEED + 40, 2) - 0.5);
    for (const track of [TRACK, TRACK_BRANCH]) {
      bare = Math.max(bare, smoothStep(2.9, 1.9, distanceToPath(track, pointX, pointZ) + wander));
    }
    // Earth under the barn's roof, and before it.
    bare = Math.max(bare, 0.85 * smoothStep(0, 1.5, Math.min(pointX + 86, -60.5 - pointX, pointZ - 28, 52 - pointZ) + wander));
    for (const path of PATHS) {
      bare = Math.max(bare, 0.72 * smoothStep(1.8, 0.5, distanceToPath(path, pointX, pointZ) + wander));
    }
    for (const [middleX, middleZ, radius] of HOLLOWS) {
      bare = Math.max(bare, 0.95 * smoothStep(radius * 1.15, radius * 0.6, Math.hypot(pointX - middleX, pointZ - middleZ) + wander));
    }
    bare = Math.max(bare, 0.8 * smoothStep(DITCH_HALF + 1.6, DITCH_HALF + 0.3, distanceToPath(DITCH, pointX, pointZ) + wander));
  }
  return bare;
}

// How much clover grows at a place, 0 to 1: patches a few metres wide.
export function cloverShare(pointX, pointZ) {
  return smoothStep(0.44, 0.6, fractalNoise(pointX * 0.19 + 40, pointZ * 0.19, SEED + 90, 2));
}

// How far (metres) a place is from the barn and the house, 0 inside them.
function distanceToBuildings(pointX, pointZ) {
  const toBarn = Math.max(-87 - pointX, pointX + 60, 27 - pointZ, pointZ - 53, 0);
  const toHouse = Math.max(-37 - pointX, pointX + 20, 13 - pointZ, pointZ - 44, 0);
  return Math.min(toBarn, toHouse);
}

// The height of the land at a place, before the mesh rounds it off.
function wantedHeight(pointX, pointZ) {
  const inland = pointZ - readLine(SHORE, pointX);
  if (inland < 0) {
    return WATER_LEVEL - 0.05 - 3 * smoothStep(0, 14, -inland);
  }
  const fromHouse = Math.hypot(pointX + 45, pointZ - 45);
  // The shelf the farm stands on, a little higher on the headland.
  const headland = smoothStep(30, 12, Math.hypot(pointX + 55, (pointZ + 26) * 0.8));
  let plateau = 2.5 + 2.7 * headland + 0.9 * smoothStep(-72, -110, pointX) * smoothStep(20, -10, pointZ);
  plateau += (fractalNoise(pointX * 0.07, pointZ * 0.07, SEED, 3) - 0.5) * 1.1;
  // The valley: hills that swell and rise the further off they are.
  const away = smoothStep(95, 260, fromHouse);
  const rolling = fractalNoise(pointX * 0.0085 + 3, pointZ * 0.0085 + 8, SEED + 11, 3);
  const broad = fractalNoise(pointX * 0.0026 + 30, pointZ * 0.0026 + 60, SEED + 12, 2);
  const rise = Math.max(0, fromHouse - 180);
  let valley = 1.5 + (rolling - 0.36) * (16 + rise * 0.03) + (broad - 0.4) * rise * 0.17 + rise * 0.035;
  // Higher ground where the wind turbines stand.
  valley += 6 * smoothStep(70, 0, Math.hypot(pointX + 150, (pointZ - 130) * 0.8));
  valley = Math.max(valley, 0.7 + rolling);
  let height = plateau + (valley - plateau) * away;
  // The yard is nearly level, and quite level where the buildings stand.
  const yard = smoothStep(0, 9, Math.min(pointX + 94, -14 - pointX, pointZ - 2, 64 - pointZ));
  height += (YARD_LEVEL + 0.22 * (fractalNoise(pointX * 0.11 + 5, pointZ * 0.11, SEED + 2, 2) - 0.5) * smoothStep(0, 4, distanceToBuildings(pointX, pointZ)) - height) * yard;
  // The lawn runs level from the house to the lake.
  const lawn = smoothStep(0, 6, Math.min(pointX + 47, -11 - pointX, 12 - pointZ, pointZ + 26));
  height += (2.95 + 0.3 * (fractalNoise(pointX * 0.09, pointZ * 0.09 + 3, SEED + 6, 2) - 0.5) - height) * lawn;
  // The field is level.
  const field = Math.hypot((pointX - FIELD.x) / FIELD.halfX, (pointZ - FIELD.z) / FIELD.halfZ);
  height += (2.9 - height) * smoothStep(1.35, 1, field);
  // Up from the water: slowly at the jetty, steeply at the headland.
  let bank = 7;
  if (pointX > -16 && pointX < 9) {
    bank = 17;
  }
  bank = bank + (3.6 - bank) * headland;
  height = WATER_LEVEL + (height - WATER_LEVEL) * smoothStep(0, bank * (1 + 3 * smoothStep(300, 700, Math.abs(pointX))), inland);
  for (const [middleX, middleZ, radius, depth] of HOLLOWS) {
    height -= depth * smoothStep(radius, radius * 0.3, Math.hypot(pointX - middleX, pointZ - middleZ));
  }
  if (pointX < 0 && pointX > -270) {
    const ditch = distanceToPath(DITCH, pointX, pointZ);
    height += (DITCH_WATER - 0.7 - height) * smoothStep(DITCH_HALF + 1.7, DITCH_HALF - 0.5, ditch);
  }
  // The garden lies lower, with a slope under its steps.
  const garden = gardenShare(pointX, pointZ);
  if (garden > 0) {
    let floor = Math.min(height, GARDEN_LEVEL + 0.26 * (fractalNoise(pointX * 0.17, pointZ * 0.17 + 8, SEED + 9, 2) - 0.45));
    const steps = GARDEN_STEPS;
    if (pointX > steps.fromX - 0.8 && pointX < steps.toX + 0.8 && pointZ < steps.footZ) {
      floor = Math.max(floor, YARD_LEVEL - 0.5 - (YARD_LEVEL - GARDEN_LEVEL) * ((pointZ - steps.topZ) / (steps.footZ - steps.topZ)));
    }
    height += (floor - height) * garden;
  }
  // Under the wood the land stands as high as the rock face round it.
  if (pointX > -22 && pointX < 130 && pointZ > -16 && pointZ < 122) {
    const inside = insideCliff(pointX, pointZ);
    if (inside > 0) {
      height += (cliffTopAt(pointX, pointZ) - height) * smoothStep(4, 6.4, inside);
    }
  }
  return height;
}

// Grid lines from `from` to `to`, `step` apart, and on to `least` and `most` with
// steps that grow by `growth` each.
function gridLines(least, from, to, second, most, step, growth) {
  const lines = [];
  for (let place = from; place <= to; place += step) {
    lines.push(place);
  }
  // Up to `second` the steps are twice as wide, then they grow.
  while (lines[lines.length - 1] < second) {
    lines.push(lines[lines.length - 1] + step * 1.8);
  }
  let wide = step * 1.8;
  while (lines[lines.length - 1] < most) {
    wide *= growth;
    lines.push(Math.min(most, lines[lines.length - 1] + wide));
  }
  wide = step;
  while (lines[0] > least) {
    wide *= growth;
    lines.unshift(Math.max(least, lines[0] - wide));
  }
  return new Float32Array(lines);
}

// The colour of the ground at a place, as shares, with how bare it is.
function tintAt(pointX, pointZ, height) {
  const bare = bareShare(pointX, pointZ);
  const patch = fractalNoise(pointX * 0.05 + 70, pointZ * 0.05 + 20, SEED + 21, 3);
  const small = fractalNoise(pointX * 0.21 + 7, pointZ * 0.21 + 2, SEED + 22, 2);
  const away = smoothStep(140, 420, Math.hypot(pointX + 45, pointZ - 45));
  const wood = smoothStep(0.5, 0.68, fractalNoise(pointX * 0.006 + 5, pointZ * 0.006 + 2, SEED + 31, 3));
  let light = 1 + 0.36 * (patch - 0.5) + 0.3 * (small - 0.5);
  light *= 1 - 0.36 * wood * away;
  // Out of the sun and the rain under the barn's roof.
  const inBarn = smoothStep(-0.5, 2.5, Math.min(pointX + 86, -61.5 - pointX, pointZ - 28, 51.5 - pointZ));
  light *= 1 - 0.55 * inBarn;
  // Fresh green in some places, dry and yellow in others.
  const green = [1.06 + 0.34 * patch, 1.1, 1.12 - 0.2 * small];
  const earth = [1, 0.96, 0.94];
  const grown = Math.max(bare, 0.62 * smoothStep(0.56, 0.68, small * 0.45 + patch * 0.55));
  const share = Math.max(grown, 0.9 * smoothStep(0.7, 0.1, height + small * 0.5));
  const tint = [];
  for (let channel = 0; channel < 3; channel += 1) {
    tint.push(light * (green[channel] + (earth[channel] - green[channel]) * share));
  }
  return { tint, bare: share };
}

// Where a place lies on a track: how far to its left or right (metres, 20 at most),
// and how far along it.
function placeOnTrack(track, pointX, pointZ) {
  let nearest = 1000;
  let across = 20;
  let along = 0;
  let passed = 0;
  for (let index = 1; index < track.length; index += 1) {
    const from = track[index - 1];
    const wayX = track[index][0] - from[0];
    const wayZ = track[index][1] - from[1];
    const long = Math.hypot(wayX, wayZ);
    const share = Math.min(1, Math.max(0, ((pointX - from[0]) * wayX + (pointZ - from[1]) * wayZ) / (long * long)));
    const away = Math.hypot(pointX - from[0] - wayX * share, pointZ - from[1] - wayZ * share);
    if (away < nearest) {
      nearest = away;
      along = passed + share * long;
      const side = (pointX - from[0]) * wayZ - (pointZ - from[1]) * wayX;
      across = Math.min(20, away);
      if (side < 0) {
        across = -across;
      }
    }
    passed += long;
  }
  return [across, along];
}

// Shader code: how deep in a rut a place on the track is (x), and the marks that
// tyres left in it (y). `place` is how far across the track and how far along.
const RUT_CODE = [
  "vec2 rutsAt(vec2 place) {",
  "  float across = place.x + 0.22 * sin(place.y * 0.31) + 0.08 * sin(place.y * 1.3);",
  "  vec4 aside = abs(vec4(across + 1.62, across + 0.62, across - 0.3, across - 1.36));",
  "  float nearest = min(min(aside.x, aside.y), min(aside.z, aside.w));",
  "  float deep = smoothstep(0.32, 0.17, nearest);",
  "  float marks = step(0.0, sin(place.y * 24.0 + nearest * 26.0)) * deep;",
  "  return vec2(deep, marks);",
  "}",
  "",
].join("\n");

// The pond's own ground shader, lent to a new material: grass, earth, mud and
// rock from the same pictures, with the air in front and bare earth where the
// tracks are.
function makeLandMaterial(THREE, pond, air, quality, painted) {
  let source = null;
  pond.group.traverse(function look(object) {
    if (object.isMesh === true && object.name === "ground" && Array.isArray(object.material)) {
      source = object.material[0];
    }
  });
  if (source === null) {
    source = findGround(pond).material;
  }
  let material = new THREE.MeshLambertMaterial({ vertexColors: true });
  if (source.isMeshStandardMaterial === true) {
    material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 });
  }
  material.defines = Object.assign({}, material.defines, source.defines);
  return addAir(material, air, "land-" + quality, function addGround(shader) {
    source.onBeforeCompile(shader);
    shader.uniforms.turfMap = { value: painted.turf };
    shader.uniforms.cloverMap = { value: painted.clover };
    shader.vertexShader = "attribute vec2 bareness;\nattribute vec4 rutPlace;\nvarying vec2 landBareness;\nvarying vec4 landRuts;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nlandBareness = bareness;\nlandRuts = rutPlace;");
    shader.fragmentShader = "varying vec2 landBareness;\nvarying vec4 landRuts;\nuniform sampler2D turfMap;\nuniform sampler2D cloverMap;\n" + RUT_CODE + shader.fragmentShader
      .replace("vec3 landColour = mix(", [
        "float landBare = landBareness.x;",
        "dirtWeight = clamp(max(dirtWeight * 0.25, landBare + (macro.g - 0.5) * 0.7 * smoothstep(0.0, 0.4, landBare)), 0.0, 1.0);",
        "rockWeight = smoothstep(0.24, 0.46, slope + macro.r * 0.08);",
        "vec3 landColour = mix(",
      ].join("\n"))
      // Far off the grass is read again much broader, or its tile would show.
      .replace("landColour *= mottle", [
        "float broadly = smoothstep(26.0, 90.0, length(cameraPosition - groundWorld));",
        "vec3 meadow = mix(texture2D(grassMap, groundPoint, 6.0).rgb, texture2D(dirtMap, groundPoint, 6.0).rgb, dirtWeight * 0.7);",
        "meadow *= 0.55 + 0.9 * texture2D(noiseMap, groundWorld.xz * 0.017).r * mix(0.7, 1.25, texture2D(noiseMap, groundWorld.zx * 0.0043).b);",
        // Close by the ground is turf and clover, read twice at sizes that never meet, so
        // that no tile shows. Bare earth looks through between the blades at its edges.
        "vec3 turf = mix(texture2D(turfMap, groundWorld.xz * 0.43).rgb, texture2D(turfMap, vec2(groundWorld.x * 0.61 - groundWorld.z * 0.37, groundWorld.x * 0.37 + groundWorld.z * 0.61) * 0.37).rgb, 0.42);",
        "vec3 leaves = texture2D(cloverMap, vec2(groundWorld.x * 0.83 + groundWorld.z * 0.4, groundWorld.z * 0.83 - groundWorld.x * 0.4) * 0.62).rgb;",
        "float cloverHere = smoothstep(0.42, 0.62, landBareness.y + (leaves.g - 0.16) * 1.6 + (macro.g - 0.5) * 0.5);",
        "turf = mix(turf * 1.25, leaves * 1.15, cloverHere * 0.9) * (0.72 + 0.56 * texture2D(noiseMap, groundWorld.xz * 0.061).r);",
        "float turfy = (1.0 - smoothstep(0.24, 0.62, dirtWeight + (0.22 - turf.g) * 1.2)) * (1.0 - shoreWeight) * (1.0 - rockWeight);",
        "landColour = mix(landColour, turf, turfy * (1.0 - smoothstep(16.0, 58.0, length(cameraPosition - groundWorld))) * 0.92);",
        "vec2 pressed = max(rutsAt(landRuts.xy), rutsAt(landRuts.zw));",
        "landColour = mix(landColour, landColour * vec3(0.6, 0.57, 0.55), pressed.x * landBare);",
        "landColour *= 1.0 + (pressed.y - 0.4 * pressed.x) * 0.26 * landBare * (1.0 - smoothstep(14.0, 40.0, length(cameraPosition - groundWorld)));",
        "landColour = mix(landColour, meadow, broadly * (1.0 - shoreWeight) * (1.0 - 0.7 * rockWeight));",
        // The pond's own rock is blue; here it is as brown as the cliff.
        "landColour = mix(landColour, dot(landColour, vec3(0.333)) * vec3(1.16, 1.0, 0.8), rockWeight * 0.95);",
        "landColour *= mottle",
      ].join("\n"));
  });
}

// The last of the rising grid lines at or before `value`.
function cellAt(lines, value) {
  let low = 0;
  let high = lines.length - 2;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (lines[middle] <= value) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }
  return low;
}

// The stretch of grid lines from one place to another, each gap cut into `pieces`.
function cutLines(lines, first, last, pieces) {
  const cut = [];
  for (let index = first; index < last; index += 1) {
    for (let piece = 0; piece < pieces; piece += 1) {
      cut.push(lines[index] + ((lines[index + 1] - lines[index]) * piece) / pieces);
    }
  }
  cut.push(lines[last]);
  return new Float32Array(cut);
}

// Builds the land: one wide grid, and a finer one that fills a hole in it where the
// yard and the garden are. Returns { mesh, heightAt(x, z) (just what is drawn, or
// null past its edge), darken(x, z, radius, strength), finish() }.
export async function makeLand(THREE, { pond, quality, air, painted, breathe }) {
  const step = countFor(quality, 2.05, 3.7, 6);
  const growth = countFor(quality, 1.17, 1.24, 1.42);
  const xs = gridLines(-LAND_REACH, -112, 26, 122, LAND_REACH, step, growth);
  const zs = gridLines(-190, -46, 136, 136, LAND_REACH, step, growth);
  const hole = { fromColumn: cellAt(xs, FINE.fromX), toColumn: cellAt(xs, FINE.toX) + 1, fromRow: cellAt(zs, FINE.fromZ), toRow: cellAt(zs, FINE.toZ) + 1 };
  const pieces = countFor(quality, 3, 3, 4);
  const wide = { xs, zs, first: 0, columns: xs.length };
  const fine = { xs: cutLines(xs, hole.fromColumn, hole.toColumn, pieces), zs: cutLines(zs, hole.fromRow, hole.toRow, pieces), first: xs.length * zs.length, columns: 0 };
  fine.columns = fine.xs.length;
  const count = fine.first + fine.columns * fine.zs.length;
  const positions = new Float32Array(count * 3);
  const colours = new Float32Array(count * 3);
  // How bare the ground is, and how much clover grows there.
  const bareness = new Float32Array(count * 2);
  const ruts = new Float32Array(count * 4);

  // The height of the triangle of a grid that is drawn at a place.
  function heightOn(grid, pointX, pointZ) {
    const column = cellAt(grid.xs, pointX);
    const row = cellAt(grid.zs, pointZ);
    const across = (pointX - grid.xs[column]) / (grid.xs[column + 1] - grid.xs[column]);
    const back = (pointZ - grid.zs[row]) / (grid.zs[row + 1] - grid.zs[row]);
    const first = grid.first + row * grid.columns + column;
    const nearRight = positions[(first + 1) * 3 + 1];
    const farLeft = positions[(first + grid.columns) * 3 + 1];
    if (across + back <= 1) {
      const nearLeft = positions[first * 3 + 1];
      return nearLeft + (nearRight - nearLeft) * across + (farLeft - nearLeft) * back;
    }
    const farRight = positions[(first + grid.columns + 1) * 3 + 1];
    return farRight + (farLeft - farRight) * (1 - across) + (nearRight - farRight) * (1 - back);
  }

  // Works out every corner of a grid. The outermost ones of the fine grid lie on
  // the wide one's edges, so that no gap opens between the two.
  async function lay(grid) {
    for (let row = 0; row < grid.zs.length; row += 1) {
      for (let column = 0; column < grid.columns; column += 1) {
        const index = grid.first + row * grid.columns + column;
        const x = grid.xs[column];
        const z = grid.zs[row];
        const isOnEdge = grid === fine && (row === 0 || column === 0 || row === grid.zs.length - 1 || column === grid.columns - 1);
        let height = 0;
        if (isOnEdge) {
          height = heightOn(wide, x, z);
        } else {
          height = wantedHeight(x, z);
        }
        positions.set([x, height, z], index * 3);
        const look = tintAt(x, z, height);
        colours.set(look.tint, index * 3);
        bareness.set([look.bare, cloverShare(x, z)], index * 2);
        ruts.set([20, 0, 20, 0], index * 4);
        if (x > -250 && x < 0 && z < 200) {
          ruts.set(placeOnTrack(TRACK, x, z).concat(placeOnTrack(TRACK_BRANCH, x, z)), index * 4);
        }
      }
      await breathe();
    }
  }
  await lay(wide);
  await lay(fine);

  const indices = [];
  for (const grid of [wide, fine]) {
    for (let row = 0; row < grid.zs.length - 1; row += 1) {
      for (let column = 0; column < grid.columns - 1; column += 1) {
        const near = grid.first + row * grid.columns + column;
        const far = near + grid.columns;
        const highest = Math.max(positions[near * 3 + 1], positions[near * 3 + 4], positions[far * 3 + 1], positions[far * 3 + 4]);
        const isHole = grid === wide && column >= hole.fromColumn && column < hole.toColumn && row >= hole.fromRow && row < hole.toRow;
        // The bed of the deep lake is never seen, and the mountains stand in a ring.
        if (!isHole && highest > -2 && Math.hypot(grid.xs[column], grid.zs[row]) < 1180) {
          indices.push(near, far, near + 1, near + 1, far, far + 1);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.setAttribute("bareness", new THREE.BufferAttribute(bareness, 2));
  geometry.setAttribute("rutPlace", new THREE.BufferAttribute(ruts, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // Along the joint both grids are lit alike.
  const normals = geometry.getAttribute("normal");
  const facing = new THREE.Vector3();
  for (const grid of [wide, fine]) {
    for (let row = 0; row < grid.zs.length; row += 1) {
      for (let column = 0; column < grid.columns; column += 1) {
        const x = grid.xs[column];
        const z = grid.zs[row];
        const isOnJoint = (x === fine.xs[0] || x === fine.xs[fine.columns - 1] || z === fine.zs[0] || z === fine.zs[fine.zs.length - 1]) && x >= fine.xs[0] && x <= fine.xs[fine.columns - 1] && z >= fine.zs[0] && z <= fine.zs[fine.zs.length - 1];
        if (isOnJoint) {
          facing.set(wantedHeight(x - 1, z) - wantedHeight(x + 1, z), 2, wantedHeight(x, z - 1) - wantedHeight(x, z + 1)).normalize();
          normals.setXYZ(grid.first + row * grid.columns + column, facing.x, facing.y, facing.z);
        }
      }
    }
  }
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, makeLandMaterial(THREE, pond, air, quality, painted));
  mesh.name = "around-land";
  mesh.receiveShadow = true;
  await breathe();

  function heightAt(pointX, pointZ) {
    if (Math.abs(pointX) > LAND_REACH || pointZ < zs[0] || pointZ > LAND_REACH) {
      return null;
    }
    if (pointX > fine.xs[0] && pointX < fine.xs[fine.columns - 1] && pointZ > fine.zs[0] && pointZ < fine.zs[fine.zs.length - 1]) {
      return heightOn(fine, pointX, pointZ);
    }
    return heightOn(wide, pointX, pointZ);
  }

  // The soft dark spot under a tree or a wall.
  function darken(pointX, pointZ, radius, strength) {
    for (const grid of [wide, fine]) {
      const firstColumn = cellAt(grid.xs, pointX - radius * 2);
      const lastColumn = Math.min(grid.columns - 1, cellAt(grid.xs, pointX + radius * 2) + 1);
      const firstRow = cellAt(grid.zs, pointZ - radius * 2);
      const lastRow = Math.min(grid.zs.length - 1, cellAt(grid.zs, pointZ + radius * 2) + 1);
      for (let row = firstRow; row <= lastRow; row += 1) {
        for (let column = firstColumn; column <= lastColumn; column += 1) {
          const offset = Math.hypot(grid.xs[column] - pointX, grid.zs[row] - pointZ);
          const shade = 1 - strength * Math.exp(-(offset * offset) / (radius * radius));
          const index = (grid.first + row * grid.columns + column) * 3;
          colours[index] *= shade;
          colours[index + 1] *= shade;
          colours[index + 2] *= shade;
        }
      }
    }
  }

  return {
    mesh,
    heightAt,
    darken,
    finish() {
      geometry.getAttribute("color").needsUpdate = true;
    },
  };
}
