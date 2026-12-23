// Fishing: the scenery of the Boundless Horizon, in the Black Garden.
//
// You stand on a pale carved rim at the edge of a pool of Vex milk. Three tiers
// of falls come down the cliff at its far end, roots and a great blossom tree
// crowd in from the left, and on the right a bank of white and red flowers runs
// back to a dark wall under leaning trees. A kneeling statue holds its hands up
// beside the pool.
//
// The rim, the flowers, the stones and the statue are solid shapes. The cliffs,
// roots and trees are painted (boundless-horizon-parts.js) on sheets that stand
// at their own depths. Colours are written as they should look on the screen
// (scene-paintings.js).
//
// The milk runs up a beach that is hidden under the rim (scene-shore.js), so the
// rim ends in a raised kerb the breaking waves stay behind, and its two ends
// (where that beach curves away) are higher blocks.

import { smoothStep } from "../scene-terrain.js";
import { joinGeometries } from "../scene-plants.js";
import { countFor } from "../scene-parts.js";
import { addPicture, makeDay, makeShownMaterial, shownCode, textureFrom } from "../scene-paintings.js";
import { FALL_STRANDS, makeNoiseTile, paintBanks, paintCarvedStone, paintCliffs, paintFlowers, paintMossGround, placeInShot } from "./boundless-horizon-parts.js";

/* ------------------------------------------------------------------ */
/* Numbers                                                              */
/* ------------------------------------------------------------------ */

// The rim: where its kerb starts and ends, how high that is, and where the
// higher blocks at both ends start and stop (metres).
const KERB_TOP = 0.16;
const KERB_INNER_Z = -3.05;
const KERB_OUTER_Z = -4.9;
const BLOCK_TOP = 0.5;
const BLOCK_START_X = 7.6;
const BLOCK_END_X = 19;

// How high the flower banks lie over the milk's edge.
const BANK_TOP = 0.04;

// Where the statue kneels, and how high its round plinth is.
const STATUE = { x: 8.3, z: -10.9, plinthTop: 0.95 };

// The colour of the haze that rain brings.
const HAZE_COLOUR = "#4d6a58";

// The way to the sun: high on the right, a little behind the player.
const SUN_WAY = [0.42, 0.74, 0.52];

/* ------------------------------------------------------------------ */
/* The far pictures                                                     */
/* ------------------------------------------------------------------ */

// The painted cliffs and banks, kept between visits because they take a moment
// to paint, and the quality they were painted for.
const painted = { quality: "", pictures: [] };

// The cliffs and the banks in front of them. Lightning (scene-weather.js, drawn
// at 1) strikes behind both; the line and the rain (3 and over) are in front.
function addFarPictures(THREE, context, day, tile) {
  const { settings, random, quality } = context;
  if (painted.quality !== quality) {
    painted.pictures = [paintCliffs(random, countFor(quality, 0.62, 0.48, 0.3), tile), paintBanks(random, countFor(quality, 0.69, 0.52, 0.34), tile)];
    painted.quality = quality;
  }
  const rows = [
    { picture: painted.pictures[0], depth: 64, order: 1.1, haze: 0.9 },
    { picture: painted.pictures[1], depth: 47, order: 1.3, haze: 0.62 },
  ];
  for (const row of rows) {
    const map = textureFrom(THREE, row.picture.canvas, false, countFor(quality, 4, 2, 1));
    const material = makeShownMaterial(THREE, settings, day, row.haze, { map, transparent: true, depthWrite: false });
    addPicture(THREE, context, placeInShot, row.picture, () => { return row.depth; }, row.order, material);
  }
}

// The falls: sheets of thin white threads running down, thicker in the middle
// and torn at the edges, over the painted cliff. Returns their clock.
function addFalls(THREE, context, day) {
  const { group, settings } = context;
  const positions = [];
  const places = [];
  const lags = [];
  const indices = [];
  for (const strand of FALL_STRANDS) {
    const rows = 7;
    for (let row = 0; row <= rows; row += 1) {
      const share = row / rows;
      // The water shoots out at the lip, then falls straight.
      const ease = 1 - Math.pow(1 - share, 2);
      const down = strand.top[2] + (strand.foot[2] - strand.top[2]) * share;
      for (let side = 0; side < 2; side += 1) {
        const across = strand.top[side] + (strand.foot[side] - strand.top[side]) * ease;
        positions.push(...placeInShot(across, down, 63.5));
        places.push(side, (down - strand.top[2]) / 100);
        lags.push(strand.lag, share);
      }
      if (row > 0) {
        const last = positions.length / 3 - 2;
        indices.push(last - 2, last, last + 1, last - 2, last + 1, last - 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places), 2));
  geometry.setAttribute("lag", new THREE.BufferAttribute(new Float32Array(lags), 2));
  geometry.setIndex(indices);
  const uniforms = Object.assign({ time: { value: 0 } }, day);
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "attribute vec2 lag; varying vec2 fallPlace; varying vec2 fallLag; void main() { fallPlace = uv; fallLag = lag; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: shownCode(settings) + [
      "uniform float time;",
      "varying vec2 fallPlace;",
      "varying vec2 fallLag;",
      "float fallHash(vec2 point) {",
      "  return fract(sin(dot(point, vec2(41.3, 289.1))) * 43758.5453);",
      "}",
      "float fallNoise(vec2 point) {",
      "  vec2 cell = floor(point);",
      "  vec2 blend = fract(point);",
      "  blend = blend * blend * (3.0 - 2.0 * blend);",
      "  return mix(mix(fallHash(cell), fallHash(cell + vec2(1.0, 0.0)), blend.x), mix(fallHash(cell + vec2(0.0, 1.0)), fallHash(cell + vec2(1.0, 1.0)), blend.x), blend.y);",
      "}",
      "void main() {",
      "  float own = fallLag.x * 37.0;",
      "  float drop = fallPlace.y * 1.6 - time * 0.85;",
      "  float broad = fallNoise(vec2(fallPlace.x * 4.0 + own, drop * 0.7));",
      "  float thread = fallNoise(vec2(fallPlace.x * 13.0 + own * 2.0, drop * 1.5 + broad));",
      "  float fine = fallNoise(vec2(fallPlace.x * 30.0 + own, drop * 4.0));",
      "  float water = broad * 0.35 + thread * 0.45 + fine * 0.2;",
      "  float edge = 1.0 - abs(fallPlace.x * 2.0 - 1.0);",
      "  float body = smoothstep(0.06, 0.75, edge + (thread - 0.5) * 0.6);",
      "  float cover = body * (0.68 + 0.4 * smoothstep(0.25, 0.65, water)) * smoothstep(0.0, 0.03, fallLag.y);",
      "  cover *= 1.0 - 0.45 * smoothstep(0.75, 1.0, fallLag.y);",
      "  vec3 shown = mix(vec3(0.7, 0.79, 0.76), vec3(0.89, 0.93, 0.93), smoothstep(0.2, 0.75, water + 0.12 * edge));",
      "  gl_FragColor = vec4(showInWeather(shown, 0.8), clamp(cover, 0.0, 1.0));",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const falls = new THREE.Mesh(geometry, material);
  falls.renderOrder = 1.2;
  group.add(falls);
  return uniforms.time;
}

/* ------------------------------------------------------------------ */
/* Stone                                                                */
/* ------------------------------------------------------------------ */

// Colours a shape by how it faces the sun: `stone` where it is bare, `moss` over
// `mossy` of what faces up, all `bright` times. Lays its texture by place, `tile`
// metres to a side.
function dressStone(THREE, geometry, look) {
  const { stone, moss, mossy, bright, tile } = look;
  const stoneColour = new THREE.Color(stone);
  const mossColour = new THREE.Color(moss);
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const colours = new Float32Array(position.count * 3);
  const places = new Float32Array(position.count * 2);
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const y = position.getY(index);
    const z = position.getZ(index);
    const up = normal.getY(index);
    const facing = normal.getX(index) * SUN_WAY[0] + up * SUN_WAY[1] + normal.getZ(index) * SUN_WAY[2];
    const light = bright * (0.3 + 0.74 * Math.max(0, facing));
    const patch = 0.5 + 0.5 * Math.sin(x * 2.3 + Math.sin(z * 1.7) * 2) * Math.sin(z * 2.9 + y * 3.1 + 1);
    const green = smoothStep(1.05 - mossy, 1.35 - mossy, up * 0.6 + patch * 0.55);
    colours[index * 3] = (stoneColour.r + (mossColour.r - stoneColour.r) * green) * light;
    colours[index * 3 + 1] = (stoneColour.g + (mossColour.g - stoneColour.g) * green) * light;
    colours[index * 3 + 2] = (stoneColour.b + (mossColour.b - stoneColour.b) * green) * light;
    if (Math.abs(up) > 0.6) {
      places[index * 2] = x / tile;
      places[index * 2 + 1] = -z / tile;
    } else if (Math.abs(normal.getX(index)) > Math.abs(normal.getZ(index))) {
      places[index * 2] = -z / tile;
      places[index * 2 + 1] = y / tile;
    } else {
      places[index * 2] = x / tile;
      places[index * 2 + 1] = y / tile;
    }
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(places, 2));
  return geometry;
}

// A box between two corners.
function boxBetween(THREE, from, to) {
  const geometry = new THREE.BoxGeometry(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  geometry.translate((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
  return geometry;
}

// A flat-topped stone with worn edges: `points` are [x, z] places round it, `top`
// how high it is and `thick` how deep it goes.
function slabGeometry(THREE, points, top, thick) {
  const positions = [];
  let middleX = 0;
  let middleZ = 0;
  for (const point of points) {
    middleX += point[0] / points.length;
    middleZ += point[1] / points.length;
  }
  // Rings from the flat top, over the worn edge, down into the water.
  const rings = [[0.8, top], [0.97, top - Math.min(0.1, thick * 0.3)], [1.05, top - thick]];
  // The place of a point on one ring.
  function placeOn(ring, index) {
    const point = points[index % points.length];
    return [middleX + (point[0] - middleX) * rings[ring][0], rings[ring][1], middleZ + (point[1] - middleZ) * rings[ring][0]];
  }
  for (let index = 0; index < points.length; index += 1) {
    positions.push(middleX, top + 0.02, middleZ, ...placeOn(0, index), ...placeOn(0, index + 1));
    for (let ring = 0; ring < 2; ring += 1) {
      positions.push(...placeOn(ring, index), ...placeOn(ring + 1, index + 1), ...placeOn(ring, index + 1));
      positions.push(...placeOn(ring, index), ...placeOn(ring + 1, index), ...placeOn(ring + 1, index + 1));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.computeVertexNormals();
  return geometry;
}

// A flat curved band of stone: round [x, z] `middle` from `inner` to `outer`,
// between two turns, `top` high.
function bandGeometry(THREE, middle, inner, outer, from, to, top) {
  const positions = [];
  const steps = 48;
  // The place at a turn, a reach from the middle and a height.
  function placeOn(step, reach, height) {
    const turn = from + ((to - from) * step) / steps;
    return [middle[0] + Math.sin(turn) * reach, height, middle[1] - Math.cos(turn) * reach];
  }
  for (let step = 0; step < steps; step += 1) {
    const rows = [[outer, 0], [outer, top - 0.015], [outer - 0.03, top], [inner + 0.03, top], [inner, top - 0.015], [inner, 0]];
    for (let row = 0; row + 1 < rows.length; row += 1) {
      const outerStart = placeOn(step, rows[row][0], rows[row][1]);
      const outerEnd = placeOn(step + 1, rows[row][0], rows[row][1]);
      const innerEnd = placeOn(step + 1, rows[row + 1][0], rows[row + 1][1]);
      const innerStart = placeOn(step, rows[row + 1][0], rows[row + 1][1]);
      positions.push(...outerStart, ...innerEnd, ...outerEnd, ...outerStart, ...innerStart, ...innerEnd);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.computeVertexNormals();
  return geometry;
}

// The rim under the player's feet: a paved floor, a low kerb with a groove cut
// along it, and at the ends two higher carved blocks, the left one broken.
function addRim(THREE, stones) {
  const pale = { stone: "#ffffff", moss: "#66803a", mossy: 0.06, bright: 1.12, tile: 5.3 };
  const shaded = { stone: "#a8c4a6", moss: "#5c7c42", mossy: 0.12, bright: 0.86, tile: 5.3 };
  const floor = new THREE.PlaneGeometry(BLOCK_START_X * 2, 1.4 - KERB_INNER_Z, 40, 14);
  floor.rotateX(-Math.PI / 2);
  floor.translate(0, 0, (1.4 + KERB_INNER_Z) / 2);
  stones.push(dressStone(THREE, floor, shaded));
  // The curved edge of the round basin in the terrace, with its groove.
  stones.push(dressStone(THREE, bandGeometry(THREE, [1.7, 1.5], 3.85, 4.3, -1.5, 1.5, 0.06), pale));
  stones.push(dressStone(THREE, bandGeometry(THREE, [1.7, 1.5], 3.45, 3.78, -1.5, 1.5, 0.05), pale));
  const inner = new THREE.BoxGeometry(BLOCK_START_X * 2, KERB_TOP + 0.02, 0.62, 40, 1, 2);
  inner.translate(0, KERB_TOP / 2 - 0.01, KERB_INNER_Z - 0.31);
  stones.push(dressStone(THREE, inner, pale));
  stones.push(dressStone(THREE, boxBetween(THREE, [-BLOCK_START_X, -0.02, KERB_INNER_Z - 0.78], [BLOCK_START_X, KERB_TOP - 0.07, KERB_INNER_Z - 0.6]), { stone: "#59664e", moss: "#59664e", mossy: 0, bright: 0.7, tile: 3.2 }));
  // The kerb's outer part is laid in blocks with thin joints.
  const blocks = 7;
  const wide = (BLOCK_START_X * 2) / blocks;
  for (let block = 0; block < blocks; block += 1) {
    const stone = new THREE.BoxGeometry(wide - 0.035, 1.4, KERB_INNER_Z - 0.76 - KERB_OUTER_Z - (block % 3) * 0.05, 6, 1, 3);
    stone.translate(-BLOCK_START_X + wide * (block + 0.5), KERB_TOP - 0.7 - (block % 2) * 0.012, (KERB_INNER_Z - 0.76 + KERB_OUTER_Z + (block % 3) * 0.05) / 2);
    stones.push(dressStone(THREE, stone, pale));
  }
  // The left block is broken off in a slant; the right one steps up.
  const left = [[-BLOCK_START_X, 1.4], [-BLOCK_START_X + 0.1, -1.2], [-BLOCK_START_X - 0.25, -2.9], [-BLOCK_START_X + 0.05, -4.2], [-BLOCK_START_X - 0.5, -5.3], [-9.4, -6.3], [-11.6, -6.9], [-14.6, -6.4], [-BLOCK_END_X, -6.8], [-BLOCK_END_X, 1.4]];
  stones.push(dressStone(THREE, slabGeometry(THREE, left, BLOCK_TOP - 0.02, 1.9), pale));
  stones.push(dressStone(THREE, boxBetween(THREE, [BLOCK_START_X, -1.2, KERB_OUTER_Z - 0.02], [BLOCK_END_X, BLOCK_TOP, 1.4]), pale));
  stones.push(dressStone(THREE, boxBetween(THREE, [BLOCK_START_X + 1.3, 0, KERB_OUTER_Z + 0.7], [BLOCK_END_X, BLOCK_TOP + 0.02, 1.4]), shaded));
}

/* ------------------------------------------------------------------ */
/* The statue                                                           */
/* ------------------------------------------------------------------ */

// The statue's limbs as stretched balls: [x, y, z, half lengths along x, y and z,
// turn about z, turn about x].
const STATUE_PARTS = [
  [0.42, 0.62, 0.4, 0.86, 0.36, 0.36, 0.22, 0], [0.42, 0.62, -0.4, 0.86, 0.36, 0.36, 0.22, 0],
  [0.2, 0.22, 0.5, 0.98, 0.22, 0.26, -0.04, 0], [0.2, 0.22, -0.5, 0.98, 0.22, 0.26, -0.04, 0],
  [1.12, 0.62, 0.4, 0.3, 0.34, 0.32, 0, 0], [1.12, 0.62, -0.4, 0.3, 0.34, 0.32, 0, 0],
  [-0.88, 0.18, 0.5, 0.34, 0.15, 0.2, 0.1, 0], [-0.88, 0.18, -0.5, 0.34, 0.15, 0.2, 0.1, 0],
  [-0.38, 0.84, 0, 0.5, 0.44, 0.6, 0, 0], [-0.3, 1.3, 0, 0.36, 0.44, 0.42, 0, 0], [-0.16, 1.62, 0, 0.42, 0.34, 0.5, -0.1, 0],
  [-0.12, 2.0, 0.26, 0.5, 0.42, 0.42, -0.12, 0], [-0.12, 2.0, -0.26, 0.5, 0.42, 0.42, -0.12, 0], [-0.4, 2.02, 0, 0.36, 0.5, 0.62, 0, 0],
  [-0.12, 2.24, 0.76, 0.38, 0.36, 0.34, 0, 0], [-0.12, 2.24, -0.76, 0.38, 0.36, 0.34, 0, 0],
  [0.1, 2.6, 0.84, 0.25, 0.5, 0.26, -0.3, -0.12], [0.1, 2.6, -0.84, 0.25, 0.5, 0.26, -0.3, 0.12],
  [0.3, 2.86, 0.5, 0.2, 0.56, 0.21, 0.1, -1.0], [0.3, 2.86, -0.5, 0.2, 0.56, 0.21, 0.1, 1.0],
  [0.2, 3.2, 0.16, 0.17, 0.32, 0.14, 0.1, -0.2], [0.2, 3.2, -0.16, 0.17, 0.32, 0.14, 0.1, 0.2],
  [0.2, 2.5, 0, 0.34, 0.42, 0.3, -0.5, 0],
];

// The kneeling statue with its hands held up over its bowed head, on three round
// steps. Stone gone green, with moss on whatever faces up.
function addStatue(THREE, context, stones) {
  const { quality } = context;
  const mossy = { stone: "#74836a", moss: "#66802f", mossy: 0.5, bright: 0.74, tile: 2.4 };
  const parts = [];
  for (const part of STATUE_PARTS) {
    const ball = new THREE.SphereGeometry(1, countFor(quality, 18, 14, 10), countFor(quality, 12, 10, 7));
    ball.scale(part[3], part[4], part[5]);
    ball.rotateZ(part[6]);
    ball.rotateX(part[7]);
    ball.translate(part[0], part[1], part[2]);
    parts.push(ball);
  }
  // Long pointed fingers.
  for (const hand of [-1, 1]) {
    for (let finger = 0; finger < 4; finger += 1) {
      const cone = new THREE.ConeGeometry(0.06, 0.62, 6);
      cone.rotateZ((finger - 1.5) * -0.16);
      cone.translate(0.2 + (finger - 1.5) * 0.1, 3.66 - Math.abs(finger - 1.5) * 0.06, hand * (0.14 + finger * 0.03));
      parts.push(cone);
    }
  }
  for (const part of parts) {
    // Turned to face the pool and the player.
    part.rotateY(-2.5);
    part.translate(STATUE.x, STATUE.plinthTop, STATUE.z);
    stones.push(dressStone(THREE, part, mossy));
  }
  const steps = [[2.35, -0.9, 0.3], [1.95, 0.3, 0.62], [1.58, 0.62, STATUE.plinthTop]];
  for (const step of steps) {
    const round = new THREE.CylinderGeometry(step[0], step[0] * 1.04, step[2] - step[1], countFor(quality, 40, 28, 18), 1);
    round.translate(STATUE.x, (step[1] + step[2]) / 2, STATUE.z);
    stones.push(dressStone(THREE, round, mossy));
  }
}

/* ------------------------------------------------------------------ */
/* The flower banks                                                     */
/* ------------------------------------------------------------------ */

// Where a place in the drawing lies on the ground at `height`, as [x, z]. Near
// the player the banks are drawn aside, to leave the milk open for casting.
function groundAt(across, down, height) {
  const place = placeInShot(across, down, 1);
  const depth = (height - 1.7) / (place[1] - 1.7);
  const aside = 4 * smoothStep(19, 10, depth);
  return [place[0] * depth + aside, 0.2 - depth];
}

// The banks' outlines in the drawing: the near one on the right, the tongue
// behind it, and the strip under the roots on the left.
const NEAR_BANK = [[1034, 874], [1068, 862], [1104, 850], [1190, 846], [1262, 836], [1290, 824], [1400, 818], [1520, 812], [1700, 806], [2300, 806], [4200, 808], [4200, 1040], [1600, 1030], [1540, 1004], [1420, 984], [1396, 950], [1300, 936], [1190, 926], [1130, 910], [1124, 892]];
const FAR_BANK = [[944, 820], [990, 806], [1080, 799], [1280, 793], [1500, 790], [1700, 800], [1520, 812], [1400, 816], [1260, 822], [1180, 827], [1010, 828]];
const LEFT_BANK = [[-1800, 800], [300, 796], [520, 800], [664, 806], [676, 818], [610, 826], [480, 832], [200, 838], [-1800, 846]];

// Whether a place is inside an outline.
function isInside(outline, across, down) {
  let isWithin = false;
  for (let index = 0; index < outline.length; index += 1) {
    const from = outline[index];
    const to = outline[(index + 1) % outline.length];
    if ((from[1] > down) !== (to[1] > down) && across < ((to[0] - from[0]) * (down - from[1])) / (to[1] - from[1]) + from[0]) {
      isWithin = !isWithin;
    }
  }
  return isWithin;
}

// How red the flowers are at a place in the drawing (0 to 1).
function redness(across, down) {
  const main = smoothStep(1740, 1880, across) * smoothStep(804, 814, down) * smoothStep(858 + (across - 1900) * 0.05, 842 + (across - 1900) * 0.05, down);
  const far = smoothStep(1180, 1240, across) * smoothStep(1500, 1480, across) * smoothStep(799, 795, down);
  const left = smoothStep(420, 200, across) * smoothStep(822, 816, down);
  return Math.max(main, far, left);
}

// The mossy banks, thick with flowers, with broken grey slabs along the edge.
function addBanks(THREE, context, day, tile, stones) {
  const { group, settings, random, quality } = context;
  const grounds = [];
  for (const outline of [NEAR_BANK, FAR_BANK, LEFT_BANK]) {
    const shape = new THREE.Shape();
    for (let index = 0; index < outline.length; index += 1) {
      const place = groundAt(outline[index][0], outline[index][1], BANK_TOP);
      if (index === 0) {
        shape.moveTo(place[0], -place[1]);
      } else {
        shape.lineTo(place[0], -place[1]);
      }
    }
    const ground = new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: false });
    ground.rotateX(-Math.PI / 2);
    ground.translate(0, BANK_TOP - 0.3, 0);
    const position = ground.getAttribute("position");
    const places = new Float32Array(position.count * 2);
    for (let index = 0; index < position.count; index += 1) {
      places[index * 2] = position.getX(index) / 3.5;
      places[index * 2 + 1] = position.getZ(index) / 3.5;
    }
    ground.setAttribute("uv", new THREE.BufferAttribute(places, 2));
    grounds.push(ground);
  }
  const mossMap = textureFrom(THREE, paintMossGround(random, tile, countFor(quality, 512, 512, 256)), true, countFor(quality, 8, 4, 2));
  group.add(new THREE.Mesh(joinGeometries(THREE, grounds), makeShownMaterial(THREE, settings, day, 0.2, { map: mossMap, side: THREE.DoubleSide })));

  // Slabs of broken rock along the milk, in two rows near the player.
  const grey = { stone: "#c9ccb2", moss: "#718c3a", mossy: 0.3, bright: 0.98, tile: 2.6 };
  // Lays one flat rock at a place, `size` across.
  function layRock(x, z, size, top) {
    const points = [];
    const sides = 10;
    for (let side = 0; side < sides; side += 1) {
      const turn = -(side / sides) * Math.PI * 2 + random() * 0.3;
      const reach = size * (0.44 + random() * 0.16);
      points.push([x + Math.cos(turn) * reach * 1.25, z + Math.sin(turn) * reach]);
    }
    stones.push(dressStone(THREE, slabGeometry(THREE, points, top, 0.5), grey));
  }
  for (const edge of [[NEAR_BANK, 11, 19, 1], [NEAR_BANK, 0, 3, 0.8], [FAR_BANK, 7, 10, 0.9], [FAR_BANK, 0, 1, 0.9], [LEFT_BANK, 4, 7, 1]]) {
    const outline = edge[0].concat([edge[0][0]]);
    for (let index = edge[1]; index < edge[2]; index += 1) {
      const from = groundAt(outline[index][0], outline[index][1], BANK_TOP);
      const to = groundAt(outline[index + 1][0], outline[index + 1][1], BANK_TOP);
      const long = Math.min(30, Math.hypot(to[0] - from[0], to[1] - from[1]));
      const count = Math.max(1, Math.round(long / 0.95));
      for (let rock = 0; rock < count; rock += 1) {
        const share = (rock + random() * 0.6) / count;
        layRock(from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, (1.2 + random() * 1.1) * edge[3], BANK_TOP + random() * 0.16);
      }
    }
  }
  // The mossy boulder among the flowers.
  const boulderPlace = groundAt(1380, 862, BANK_TOP);
  const boulder = new THREE.IcosahedronGeometry(1, 3);
  const bumps = boulder.getAttribute("position");
  for (let index = 0; index < bumps.count; index += 1) {
    const reach = 1 + 0.13 * Math.sin(bumps.getX(index) * 4.1 + 1) * Math.sin(bumps.getY(index) * 5.3) + 0.09 * Math.sin(bumps.getZ(index) * 7.7 + bumps.getX(index) * 3);
    bumps.setXYZ(index, bumps.getX(index) * reach * 1.75, bumps.getY(index) * reach * 0.95 + 0.1, bumps.getZ(index) * reach * 1.1);
  }
  boulder.computeVertexNormals();
  boulder.translate(boulderPlace[0], BANK_TOP, boulderPlace[1]);
  stones.push(dressStone(THREE, boulder, { stone: "#8c8e6c", moss: "#6c8a30", mossy: 0.62, bright: 0.85, tile: 2.6 }));

  // The flowers: clumps on upright cards, as many to each part of the view.
  const wanted = countFor(quality, 7600, 4200, 2000);
  const clumps = [];
  let tries = 0;
  while (clumps.length < wanted && tries < wanted * 6) {
    tries += 1;
    const across = -1800 + random() * 6000;
    const down = 790 + random() * 200;
    const isNear = isInside(NEAR_BANK, across, down);
    if (!isNear && !isInside(FAR_BANK, across, down) && !isInside(LEFT_BANK, across, down)) {
      continue;
    }
    // Bare moss shows along the edge of the near bank.
    if (isNear && !isInside(NEAR_BANK, across - 46, down + 16)) {
      continue;
    }
    const place = groundAt(across, down, BANK_TOP);
    // Bare patches of moss between the flowers.
    if (Math.sin(place[0] * 0.9 + Math.sin(place[1] * 0.6) * 1.7) * Math.sin(place[1] * 1.1 + place[0] * 0.3) > 0.3 + random() * 0.5) {
      continue;
    }
    if (Math.hypot(place[0] - STATUE.x, place[1] - STATUE.z) < 2.6 || Math.hypot(place[0] - boulderPlace[0], (place[1] - boulderPlace[1]) * 1.4) < 1.6) {
      continue;
    }
    clumps.push({ x: place[0], z: place[1], isRed: random() < redness(across, down) });
  }
  const positions = new Float32Array(clumps.length * 12);
  const places = new Float32Array(clumps.length * 8);
  const colours = new Float32Array(clumps.length * 12);
  const indices = [];
  for (let index = 0; index < clumps.length; index += 1) {
    const clump = clumps[index];
    const depth = 0.2 - clump.z;
    const half = 0.2 + 0.006 * depth + random() * 0.1;
    const tall = 0.24 + 0.004 * depth + random() * 0.12;
    const turn = (random() - 0.5) * 1.1;
    let left = 0;
    if (clump.isRed) {
      left = 0.5;
    }
    const tone = 0.74 + random() * 0.36;
    for (let corner = 0; corner < 4; corner += 1) {
      const side = (corner % 2) * 2 - 1;
      const up = Math.floor(corner / 2);
      positions[index * 12 + corner * 3] = clump.x + Math.cos(turn) * half * side;
      positions[index * 12 + corner * 3 + 1] = BANK_TOP - 0.03 + tall * up;
      positions[index * 12 + corner * 3 + 2] = clump.z + Math.sin(turn) * half * side;
      places[index * 8 + corner * 2] = left + 0.01 + (side * 0.5 + 0.5) * 0.48;
      places[index * 8 + corner * 2 + 1] = up;
      colours.fill(tone, index * 12 + corner * 3, index * 12 + corner * 3 + 3);
    }
    indices.push(index * 4, index * 4 + 1, index * 4 + 3, index * 4, index * 4 + 3, index * 4 + 2);
  }
  const flowers = new THREE.BufferGeometry();
  flowers.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  flowers.setAttribute("uv", new THREE.BufferAttribute(places, 2));
  flowers.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  flowers.setIndex(indices);
  const flowerMap = textureFrom(THREE, paintFlowers(random, countFor(quality, 256, 256, 128)), false, 2);
  group.add(new THREE.Mesh(flowers, makeShownMaterial(THREE, settings, day, 0.2, { map: flowerMap, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide })));
}

/* ------------------------------------------------------------------ */
/* The air                                                              */
/* ------------------------------------------------------------------ */

// Faint motes of light drifting in the air over the milk and up in the sky.
// Returns the clock that moves them.
function addMotes(THREE, context) {
  const { group, random, quality } = context;
  const count = countFor(quality, 90, 60, 34);
  const positions = new Float32Array(count * 3);
  const colours = new Float32Array(count * 3);
  for (let mote = 0; mote < count; mote += 1) {
    const depth = 9 + random() * 46;
    positions[mote * 3] = (random() - 0.5) * depth * 1.7;
    // Most hang low; some high up, where a tall phone screen sees the sky.
    let reach = 0.32;
    if (mote % 3 === 0) {
      reach = 0.8;
    }
    positions[mote * 3 + 1] = 0.8 + random() * depth * reach;
    positions[mote * 3 + 2] = -depth;
    colours[mote * 3] = random();
    colours[mote * 3 + 1] = 0.3 + random() * 0.7;
    colours[mote * 3 + 2] = 1;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  const material = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: "uniform float time; varying float moteLight; void main() { vec3 moved = position; float own = color.x * 60.0; moved.x += sin(time * 0.13 + own) * 1.2; moved.y += sin(time * 0.21 + own * 1.7) * 0.7; moteLight = color.y * (0.6 + 0.4 * sin(time * 0.8 + own * 2.3)); vec4 seen = modelViewMatrix * vec4(moved, 1.0); gl_PointSize = clamp(70.0 / -seen.z, 2.0, 7.0); gl_Position = projectionMatrix * seen; }",
    fragmentShader: "varying float moteLight; void main() { float far = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.62, 1.0, 0.82), pow(max(0.0, 1.0 - far), 1.6) * moteLight * 0.7); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}",
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(geometry, material);
  motes.renderOrder = 4;
  group.add(motes);
  return material.uniforms.time;
}

// Long, faint green beams leaning across the dark sky, as one mesh.
function addSkyBeams(THREE, context) {
  const { group, kit, extras } = context;
  const beams = [];
  for (const beam of [[-24, -84, 9, -0.42], [-6, -88, 14, -0.5], [20, -86, 8, -0.36]]) {
    const plane = new THREE.PlaneGeometry(beam[2], 80);
    plane.rotateZ(-beam[3]);
    plane.translate(beam[0], 34, beam[1]);
    beams.push(plane);
  }
  const material = new THREE.MeshBasicMaterial({ map: kit.lightShaft(), color: "#a8c860", transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(joinGeometries(THREE, beams), material);
  mesh.renderOrder = 3;
  group.add(mesh);
  extras.shafts = { material, opacity: 0.1 };
}

/* ------------------------------------------------------------------ */
/* The builder                                                          */
/* ------------------------------------------------------------------ */

// Builds the pool (see scene-parts.js for `context`).
export function build(THREE, context) {
  const { group, settings, random, quality, extras } = context;
  const day = makeDay(THREE, HAZE_COLOUR);
  const tile = makeNoiseTile(random);
  addFarPictures(THREE, context, day, tile);
  const fallsClock = addFalls(THREE, context, day);
  const stones = [];
  addRim(THREE, stones);
  addStatue(THREE, context, stones);
  addBanks(THREE, context, day, tile, stones);
  const stoneMap = textureFrom(THREE, paintCarvedStone(random, tile, countFor(quality, 1024, 768, 512)), true, countFor(quality, 8, 4, 2));
  group.add(new THREE.Mesh(joinGeometries(THREE, stones), makeShownMaterial(THREE, settings, day, 0.05, { map: stoneMap, vertexColors: true })));
  const motesClock = addMotes(THREE, context);
  addSkyBeams(THREE, context);

  // A landed fish lies on the kerb.
  extras.bankHeightAt = function bankHeightAt(x, z) {
    if (z < KERB_INNER_Z) {
      return KERB_TOP;
    }
    return 0;
  };
  // The statue's plinth and the flower bank behind it.
  extras.isDryAt = function isDryAt(x, z) {
    return x > STATUE.x - 3 || (z < -14 && x > -1.2);
  };
  extras.animate = function animate(clock) {
    fallsClock.value = clock;
    motesClock.value = clock;
  };
  extras.setWeather = function setWeather(weather) {
    day.dayLight.value = 1 - 0.36 * weather.cloudiness - 0.08 * weather.storminess;
    day.dayHaze.value = 0.46 * weather.cloudiness + 0.12 * weather.storminess;
    day.dayFlash.value = weather.lightningGlow;
    day.hazeColour.value.set(HAZE_COLOUR).multiplyScalar(1 - 0.4 * weather.storminess);
  };
}
