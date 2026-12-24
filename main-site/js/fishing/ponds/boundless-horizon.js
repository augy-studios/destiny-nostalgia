// Fishing: the scenery of the Boundless Horizon, in the Black Garden.
//
// You stand on a pale carved rim at the edge of a pool of Vex milk. Three tiers
// of falls come down the cliff at its far end, roots and a great blossom tree
// crowd in from the left, and on the right a bank of white and red flowers runs
// back to a dark wall under leaning trees. A kneeling statue holds its hands up
// beside the pool.
//
// The rim, the flowers, the stones and the statue are solid shapes. The cliffs,
// roots and trees are painted (boundless-horizon-cliffs.js and -banks.js) on sheets
// that stand at their own depths. Colours are written as they should look on the screen
// (scene-paintings.js).
//
// The milk runs up a beach that is hidden under the rim (scene-shore.js), so the
// rim ends in a raised kerb the breaking waves stay behind, and its two ends
// (where that beach curves away) are higher blocks.

import { smoothStep } from "../scene-terrain.js";
import { joinGeometries } from "../scene-plants.js";
import { countFor } from "../scene-parts.js";
import { boxBetween, cardGeometry, dressStone, groundGeometry, isInside, slabGeometry } from "../scene-banks.js";
import { addPicture, makeDay, makeShownMaterial, textureFrom } from "../scene-paintings.js";
import { makeNoiseTile, noiseAt } from "../scene-rock-paint.js";
import { paintBanks } from "./boundless-horizon-banks.js";
import { paintCliffs } from "./boundless-horizon-cliffs.js";
import { addFalls } from "./boundless-horizon-falls.js";
import { paintCarvedStone, paintFlowers, paintMossGround, placeInShot } from "./boundless-horizon-parts.js";
import { STATUE, addStatue, weatherStone } from "./boundless-horizon-statue.js";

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
    painted.pictures = [paintCliffs(random, countFor(quality, 0.62, 0.46, 0.3), tile), paintBanks(random, countFor(quality, 0.69, 0.52, 0.34), tile)];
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

/* ------------------------------------------------------------------ */
/* Stone                                                                */
/* ------------------------------------------------------------------ */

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
  const pale = { stone: "#ffffff", moss: "#66803a", mossy: 0.06, bright: 1.12, tile: 5.3, sunWay: SUN_WAY };
  const shaded = { stone: "#a8c4a6", moss: "#5c7c42", mossy: 0.12, bright: 0.86, tile: 5.3, sunWay: SUN_WAY };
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
  stones.push(dressStone(THREE, boxBetween(THREE, [-BLOCK_START_X, -0.02, KERB_INNER_Z - 0.78], [BLOCK_START_X, KERB_TOP - 0.07, KERB_INNER_Z - 0.6]), { stone: "#59664e", moss: "#59664e", mossy: 0, bright: 0.7, tile: 3.2, sunWay: SUN_WAY }));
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
const LEFT_BANK = [[-1800, 800], [300, 796], [520, 800], [664, 806], [676, 818], [610, 826], [480, 832], [200, 838], [-500, 841], [-1800, 846]];

// How red the flowers are at a place in the drawing (0 to 1).
function redness(across, down) {
  const main = smoothStep(1740, 1880, across) * smoothStep(804, 814, down) * smoothStep(858 + (across - 1900) * 0.05, 842 + (across - 1900) * 0.05, down);
  const far = smoothStep(1180, 1240, across) * smoothStep(1500, 1480, across) * smoothStep(799, 795, down);
  const left = smoothStep(420, 200, across) * smoothStep(822, 816, down);
  return Math.max(main, far, left);
}

// The faces the boulder broke along: which way each looks and how far out it lies.
const BOULDER_FACES = [[-0.52, 0.82, 0.24, 0.74], [0.2, 0.95, 0.24, 0.7], [0.9, 0.2, 0.39, 0.84], [-0.3, 0.3, 0.9, 0.78], [0.42, 0.34, 0.84, 0.72], [-0.93, 0.1, 0.35, 0.86]];

// Where the boulder's surface is along `way` from its middle: a lump of rock with
// worn-down broken faces.
function boulderAt(tile, way) {
  const long = Math.hypot(...way);
  const [x, y, z] = way.map((part) => { return part / long; });
  let reach = 1;
  for (const face of BOULDER_FACES) {
    const toward = x * face[0] + y * face[1] + z * face[2];
    if (toward > 0.2) {
      const flat = face[3] / toward;
      // The edges between the faces are worn round.
      const near = Math.max(0, 0.12 - Math.abs(flat - reach)) / 0.12;
      reach = Math.min(reach, flat) - near * near * 0.03;
    }
  }
  reach *= 0.72 + 0.52 * noiseAt(tile, x * 58 + z * 41 + 60, y * 66 + z * 17) + 0.2 * noiseAt(tile, x * 118 + 20, y * 124 + z * 91);
  return [x * reach * 1.85, y * reach * 1.25, z * reach * 1.2];
}

// The mossy banks, thick with flowers, with broken grey slabs along the edge.
function addBanks(THREE, context, day, tile, stones) {
  const { group, settings, random, quality } = context;
  const ground = groundGeometry(THREE, [NEAR_BANK, FAR_BANK, LEFT_BANK], groundAt, BANK_TOP);
  const mossMap = textureFrom(THREE, paintMossGround(random, tile, countFor(quality, 512, 512, 256)), true, countFor(quality, 8, 4, 2));
  group.add(new THREE.Mesh(ground, makeShownMaterial(THREE, settings, day, 0.2, { map: mossMap, side: THREE.DoubleSide })));

  // Slabs of broken rock along the milk, in two rows near the player.
  const grey = { stone: "#c9ccb2", moss: "#718c3a", mossy: 0.3, bright: 0.98, tile: 2.6, sunWay: SUN_WAY };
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
  for (const edge of [[NEAR_BANK, 11, 19, 1], [NEAR_BANK, 0, 3, 0.8], [FAR_BANK, 7, 10, 0.9], [FAR_BANK, 0, 1, 0.9], [LEFT_BANK, 4, 8, 1]]) {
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
  const boulder = new THREE.IcosahedronGeometry(1, 9);
  const bumps = boulder.getAttribute("position");
  const ways = boulder.getAttribute("normal");
  for (let index = 0; index < bumps.count; index += 1) {
    const way = [bumps.getX(index), bumps.getY(index), bumps.getZ(index)];
    const place = boulderAt(tile, way);
    // Two steps along its surface give the way it faces there.
    const aside = [way[2] + 0.001, 0, -way[0]];
    const over = [way[1] * aside[2], way[2] * aside[0] - way[0] * aside[2], -way[1] * aside[0]];
    const right = boulderAt(tile, way.map((part, axis) => { return part + aside[axis] * 0.05; }));
    const back = boulderAt(tile, way.map((part, axis) => { return part + over[axis] * 0.05; }));
    const first = right.map((part, axis) => { return part - place[axis]; });
    const second = back.map((part, axis) => { return part - place[axis]; });
    const facing = [first[1] * second[2] - first[2] * second[1], first[2] * second[0] - first[0] * second[2], first[0] * second[1] - first[1] * second[0]];
    // Turned outward.
    let long = Math.max(1e-12, Math.hypot(...facing));
    if (facing[0] * way[0] + facing[1] * way[1] + facing[2] * way[2] < 0) {
      long = -long;
    }
    bumps.setXYZ(index, ...place);
    ways.setXYZ(index, facing[0] / long, facing[1] / long, facing[2] / long);
  }
  // Its foot sinks into the shade of the flowers.
  weatherStone(THREE, boulder, tile, SUN_WAY, (x, y) => { return 0.45 + 0.55 * smoothStep(0.1, 0.55, y); });
  boulder.translate(boulderPlace[0], BANK_TOP, boulderPlace[1]);
  stones.push(boulder);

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
    const depth = 0.2 - place[1];
    const clump = { x: place[0], y: BANK_TOP - 0.03, z: place[1], kind: 0, half: 0.2 + 0.006 * depth + random() * 0.1, tall: 0.24 + 0.004 * depth + random() * 0.12, tone: 0.74 + random() * 0.36 };
    if (random() < redness(across, down)) {
      clump.kind = 1;
    }
    clumps.push(clump);
  }
  const flowers = cardGeometry(THREE, random, clumps, 2);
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
    uniforms: { time: { value: 0 }, pixelsPerDot: { value: 1 } },
    vertexShader: "uniform float time; uniform float pixelsPerDot; varying float moteLight; void main() { vec3 moved = position; float own = color.x * 60.0; moved.x += sin(time * 0.13 + own) * 1.2; moved.y += sin(time * 0.21 + own * 1.7) * 0.7; moteLight = color.y * (0.6 + 0.4 * sin(time * 0.8 + own * 2.3)); vec4 seen = modelViewMatrix * vec4(moved, 1.0); gl_PointSize = clamp(70.0 / -seen.z, 2.0, 7.0) * pixelsPerDot; gl_Position = projectionMatrix * seen; }",
    fragmentShader: "varying float moteLight; void main() { float far = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.62, 1.0, 0.82), pow(max(0.0, 1.0 - far), 1.6) * moteLight * 0.7); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}",
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(geometry, material);
  motes.renderOrder = 4;
  // The specks are sized in pixels, so on a sharper screen, or in a saved picture, they
  // need more of them to look as big.
  motes.onBeforeRender = function matchPixels(renderer) {
    material.uniforms.pixelsPerDot.value = Math.max(1, renderer.getPixelRatio());
  };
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
  addStatue(THREE, context, tile, SUN_WAY, stones);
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
