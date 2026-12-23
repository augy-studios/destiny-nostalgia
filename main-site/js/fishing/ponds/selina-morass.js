// Fishing: the scenery of Selina Morass, on Venus.
//
// A still, black channel winds up between two overgrown banks at night, with mist
// lying on it. On the left a hut like a rusty beehive sits under a great tree
// whose roots run down over it, with a lamp in its barred window and a round lit
// door at the water's edge. On the right another tree stands on thick bare roots
// over a small mossy shell, above a shelf of moss in a pool of moonlight.
//
// The banks, their stones and their small plants are solid shapes. The hut, the
// trees and the mist beyond are painted (selina-morass-parts.js) on sheets that
// stand at their own depths. Colours are written as they should look on the
// screen (scene-paintings.js).

import { WATER_LEVEL, smoothStep } from "../scene-terrain.js";
import { joinGeometries } from "../scene-plants.js";
import { addMist, countFor } from "../scene-parts.js";
import { seededRandom } from "../fish-models.js";
import { cardGeometry, dressStone, slabGeometry } from "../scene-banks.js";
import { addPicture, makeDay, makeShownMaterial, textureFrom } from "../scene-paintings.js";
import { makeNoiseTile, stepBetween } from "../scene-rock-paint.js";
import { PLANT_KINDS, paintBankGround, paintFarMist, paintHut, paintLedge, paintMistBank, paintPlants, paintRootTree, paintShadowBank, placeInShot } from "./selina-morass-parts.js";

/* ------------------------------------------------------------------ */
/* Numbers                                                              */
/* ------------------------------------------------------------------ */

// The colour of the haze that rain brings.
const HAZE_COLOUR = "#2b5359";

// The way to the moon: high on the left.
const MOON_WAY = [-0.36, 0.9, 0.24];

// The middle of the drawing, across.
const DRAWING_MIDDLE = 915;

// Where the channel's two edges run in the drawing, by how far down it. Both
// banks go on outward from there.
const RIGHT_EDGE = [[600, 1130], [612, 1072], [626, 1042], [645, 1030], [680, 985], [710, 968], [745, 1008], [790, 1056], [830, 1050], [880, 1090]];
const LEFT_EDGE = [[600, 800], [612, 760], [626, 706], [650, 652], [690, 606], [720, 566], [760, 530], [800, 520]];

// How far (metres) each bank is drawn aside near the player, to leave the water
// open for casting.
const RIGHT_ASIDE = 5;
const LEFT_ASIDE = 3.4;

// Where a place in the drawing lies on the ground at `height`, as [x, z].
function groundAt(across, down, height) {
  const place = placeInShot(across, down, 1);
  const depth = (height - 1.7) / (place[1] - 1.7);
  const open = smoothStep(20, 10, depth);
  if (across > DRAWING_MIDDLE) {
    return [place[0] * depth + RIGHT_ASIDE * open, 0.2 - depth];
  }
  return [place[0] * depth - LEFT_ASIDE * open, 0.2 - depth];
}

/* ------------------------------------------------------------------ */
/* The far pictures                                                     */
/* ------------------------------------------------------------------ */

// The pictures, kept between visits because they take a moment to paint, and the
// quality they were painted for.
const painted = { quality: "", pictures: [] };

// The mist, the ledge, the hut, the root tree and the black near bank. Lightning
// (scene-weather.js, drawn at 1) strikes behind the ledge; the line and the rain
// (3 and over) are in front of everything.
function addFarPictures(THREE, context, day, tile) {
  const { settings, quality } = context;
  if (painted.quality !== quality) {
    // They have their own chances, so that everything else lands in the same place
    // whether or not they are painted on this visit.
    const chance = seededRandom(settings.seed + 5);
    painted.pictures = [
      paintFarMist(chance, countFor(quality, 0.5, 0.4, 0.25)),
      paintLedge(chance, countFor(quality, 1, 0.75, 0.42), tile),
      paintHut(chance, countFor(quality, 1.2, 0.85, 0.44), tile),
      paintRootTree(chance, countFor(quality, 1.2, 0.8, 0.44), tile),
      paintShadowBank(chance, countFor(quality, 1, 0.75, 0.42)),
    ];
    painted.quality = quality;
  }
  const rows = [
    { depth: 64, order: 0.9, haze: 0.9, aside: 0 },
    { depth: 38, order: 1.1, haze: 0.8, aside: 0 },
    { depth: 22, order: 1.3, haze: 0.5, aside: 0 },
    { depth: 20.5, order: 1.4, haze: 0.45, aside: 0 },
    { depth: 13.5, order: 1.7, haze: 0.3, aside: -1.5 },
  ];
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const map = textureFrom(THREE, painted.pictures[index].canvas, false, countFor(quality, 4, 2, 1));
    const material = makeShownMaterial(THREE, settings, day, row.haze, { map, transparent: true, depthWrite: false });
    addPicture(THREE, context, (across, down, depth) => {
      const place = placeInShot(across, down, depth);
      return [place[0] + row.aside, place[1], place[2]];
    }, painted.pictures[index], () => { return row.depth; }, row.order, material);
  }
}

// Low banks of mist on the water. Each lies on it at its near end and rises toward
// its far one, so that it has no hard edge anywhere, and drifts a little from side
// to side. Returns them.
function addMistBanks(THREE, context) {
  const { group, random, quality } = context;
  const map = textureFrom(THREE, paintMistBank(random, countFor(quality, 128, 128, 64)), false, 1);
  const banks = [];
  // [x, near end, far end (metres out), height of the far end, width, opacity]
  for (const row of [[1.8, 12, 21.6, 2, 15, 0.55], [0.6, 12, 21, 0.7, 19, 0.8], [2.6, 14, 21.8, 0.7, 10, 0.6]]) {
    const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, opacity: row[5] });
    const long = Math.hypot(row[2] - row[1], row[3]);
    const bank = new THREE.Mesh(new THREE.PlaneGeometry(row[4], long), material);
    bank.rotation.x = Math.atan2(row[3], row[2] - row[1]) - Math.PI / 2;
    bank.position.set(row[0], WATER_LEVEL + 0.04 + row[3] / 2, 0.2 - (row[1] + row[2]) / 2);
    bank.renderOrder = 1.6;
    group.add(bank);
    banks.push({ mesh: bank, x: row[0], opacity: row[5] });
  }
  return banks;
}

/* ------------------------------------------------------------------ */
/* The banks                                                            */
/* ------------------------------------------------------------------ */

// How brightly a place in the drawing is lit on the banks: a pool of moonlight on
// the right-hand shelf, black shade on the left.
function bankLight(across, down) {
  // Hollows and humps of light and shade.
  const patch = 0.42 + 0.95 * smoothStep(-0.5, 0.8, Math.sin(across * 0.031 + down * 0.07) * Math.sin(down * 0.16 - across * 0.012) + 0.4 * Math.sin(across * 0.083 + down * 0.21));
  if (across < DRAWING_MIDDLE) {
    return 0.03 + 0.2 * smoothStep(460, 640, across);
  }
  const pool = Math.exp(-Math.pow((across - 1240) / 260, 2) - Math.pow((down - 735) / 90, 2));
  const back = 0.55 * Math.exp(-Math.pow((across - 1150) / 140, 2) - Math.pow((down - 640) / 34, 2));
  return 0.14 + 1.7 * pool * patch + back;
}

// How high the bank with the water's edge `edge` stands at [x, z], which is `away`
// from that edge and at `down` in the drawing. Its near end goes down into the
// water.
function bankHeight(x, z, away, edge, down) {
  const swell = 0.5 + 0.5 * Math.sin(x * 0.9 + z * 0.5) * Math.sin(z * 0.8 - x * 0.3);
  const height = WATER_LEVEL - 0.12 + 0.36 * smoothStep(0, 34, away) + 0.24 * swell * smoothStep(20, 160, away);
  const first = edge[0][0];
  const last = edge[edge.length - 1][0];
  const sunk = smoothStep(first + 0.76 * (last - first), last, down);
  return height + (WATER_LEVEL - 0.5 - height) * sunk;
}

// One bank, from the water's edge `edge` outward to `far` (across the drawing).
function bankGeometry(THREE, edge, far) {
  const rows = 26;
  const columns = 34;
  const positions = [];
  const places = [];
  const colours = [];
  const indices = [];
  const first = edge[0][0];
  const last = edge[edge.length - 1][0];
  for (let row = 0; row <= rows; row += 1) {
    const down = first + (last - first) * Math.pow(row / rows, 1.3);
    const start = stepBetween(edge, down) + 6 * Math.sin(down * 0.31) + 4 * Math.sin(down * 0.13);
    for (let column = 0; column <= columns; column += 1) {
      const across = start + (far - start) * Math.pow(column / columns, 2.2);
      const place = groundAt(across, down, 0);
      positions.push(place[0], bankHeight(place[0], place[1], Math.abs(across - start), edge, down), place[1]);
      places.push(place[0] / 2.8, place[1] / 2.8);
      const light = bankLight(across, down);
      colours.push(light, light, light);
      if (row > 0 && column > 0) {
        const corner = row * (columns + 1) + column;
        const above = corner - columns - 1;
        indices.push(above - 1, corner - 1, corner, above - 1, corner, above);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places), 2));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setIndex(indices);
  return geometry;
}

// Both banks, wet blue-grey stones along the right one, and leaves that float on
// the water.
function addBanks(THREE, context, day, tile) {
  const { group, settings, random, quality } = context;
  const parts = [bankGeometry(THREE, RIGHT_EDGE, 3150), bankGeometry(THREE, LEFT_EDGE, -1350)];
  for (let leaf = 0; leaf < countFor(quality, 90, 60, 30); leaf += 1) {
    const down = 626 + Math.pow(random(), 1.4) * 150;
    const left = stepBetween(LEFT_EDGE, down);
    const right = stepBetween(RIGHT_EDGE, down);
    // Most of them have drifted to one side.
    const across = right - 8 - Math.pow(random(), 1.8) * (right - left - 20);
    const place = groundAt(across, down, WATER_LEVEL);
    const round = new THREE.CircleGeometry(0.05 + random() * 0.09, 6);
    round.rotateX(-Math.PI / 2);
    round.rotateY(random() * 6);
    round.translate(place[0], WATER_LEVEL + 0.02, place[1]);
    const colours = new Float32Array(round.getAttribute("position").count * 3);
    colours.fill(0.35 + random() * 0.5);
    round.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    parts.push(round);
  }
  const ground = textureFrom(THREE, paintBankGround(tile, countFor(quality, 512, 512, 256)), true, countFor(quality, 8, 4, 2));
  group.add(new THREE.Mesh(joinGeometries(THREE, parts), makeShownMaterial(THREE, settings, day, 0.2, { map: ground, vertexColors: true, side: THREE.DoubleSide })));

  const stones = [];
  for (let stone = 0; stone < 34; stone += 1) {
    const share = (stone + random() * 0.7) / 34;
    const down = 616 + share * 250;
    const across = stepBetween(RIGHT_EDGE, down) + 8 + random() * random() * 160;
    const place = groundAt(across, down, 0);
    const size = 0.5 + random() * 0.9;
    const points = [];
    for (let side = 0; side < 9; side += 1) {
      const turn = -(side / 9) * Math.PI * 2 + random() * 0.4;
      const reach = size * (0.42 + random() * 0.22);
      points.push([place[0] + Math.cos(turn) * reach * 1.3, place[1] + Math.sin(turn) * reach]);
    }
    const light = bankLight(across, down);
    stones.push(dressStone(THREE, slabGeometry(THREE, points, 0.06 + random() * 0.26, 0.7), { stone: "#a9c4f0", moss: "#5c9a6c", mossy: 0.26, bright: 1.7 + 0.9 * light, tile: 1.7, sunWay: MOON_WAY }));
  }
  group.add(new THREE.Mesh(joinGeometries(THREE, stones), makeShownMaterial(THREE, settings, day, 0.2, { map: ground, vertexColors: true })));
}

// Grass, ferns and blue-green sprigs on the banks, and reeds standing in the
// water on the right.
function addPlants(THREE, context, day) {
  const { group, settings, random, quality, terrain } = context;
  const clumps = [];
  // Adds one clump of a kind at a place in the drawing.
  function plant(across, down, kind, half, tall) {
    const place = groundAt(across, down, 0);
    let edge = RIGHT_EDGE;
    if (across < DRAWING_MIDDLE) {
      edge = LEFT_EDGE;
    }
    const foot = bankHeight(place[0], place[1], Math.abs(across - stepBetween(edge, down)), edge, down);
    if (foot < WATER_LEVEL) {
      return;
    }
    const size = 0.8 + random() * 0.5;
    let light = 0.07 + bankLight(across, down);
    if (kind === 1) {
      light *= 0.6;
    }
    clumps.push({ x: place[0], y: foot - 0.03, z: place[1], kind, half: half * size, tall: tall * size, tone: light * (0.8 + random() * 0.4) });
  }
  for (let clump = 0; clump < countFor(quality, 1500, 850, 380); clump += 1) {
    const down = 612 + Math.pow(random(), 1.3) * 256;
    plant(stepBetween(RIGHT_EDGE, down) + 14 + Math.pow(random(), 1.7) * 1900, down, 0, 0.2, 0.24);
  }
  for (let clump = 0; clump < countFor(quality, 420, 260, 120); clump += 1) {
    const down = 612 + random() * 160;
    plant(stepBetween(LEFT_EDGE, down) - 12 - Math.pow(random(), 1.7) * 900, down, 0, 0.22, 0.26);
  }
  for (let clump = 0; clump < countFor(quality, 34, 24, 14); clump += 1) {
    const down = 618 + random() * 150;
    plant(1150 + Math.pow(random(), 1.4) * 1500, down, 1, 0.2, 0.5);
    plant(stepBetween(LEFT_EDGE, down) - 20 - random() * 110, down, 1, 0.16, 0.36);
    plant(1080 + random() * 1700, down, 2, 0.42, 0.44);
  }
  // Dark grass on the player's own bank, lower in front of them.
  for (let clump = 0; clump < countFor(quality, 900, 520, 240); clump += 1) {
    const x = (random() - 0.5) * 17;
    const z = -0.9 - random() * 3.6;
    const foot = terrain.heightAt(x, z);
    if (foot > WATER_LEVEL + 0.1) {
      const size = 0.45 + 0.55 * smoothStep(1.2, 3.4, Math.abs(x)) * random();
      let kind = 0;
      if (Math.abs(x) > 2.6 && random() < 0.16) {
        kind = 2;
      }
      clumps.push({ x, y: foot - 0.02, z, kind, half: 0.2 * size, tall: 0.24 * size, tone: 0.1 + random() * random() * 0.3 });
    }
  }
  // Reeds, in the shallows past where a cast can land.
  for (const reed of [[1006, 672, 1.7], [992, 664, 1.1], [1016, 690, 1.2], [1010, 652, 0.9], [978, 700, 0.8]]) {
    const place = groundAt(reed[0], reed[1], WATER_LEVEL);
    clumps.push({ x: place[0], y: WATER_LEVEL - 0.05, z: place[1], kind: 3, half: 0.34, tall: reed[2], tone: 0.75 });
  }
  const map = textureFrom(THREE, paintPlants(random, countFor(quality, 256, 256, 128)), false, 2);
  group.add(new THREE.Mesh(cardGeometry(THREE, random, clumps, PLANT_KINDS), makeShownMaterial(THREE, settings, day, 0.2, { map, vertexColors: true, alphaTest: 0.35, side: THREE.DoubleSide })));
}

/* ------------------------------------------------------------------ */
/* The builder                                                          */
/* ------------------------------------------------------------------ */

// Builds the channel (see scene-parts.js for `context`).
export function build(THREE, context) {
  const { random, extras, terrain } = context;
  const day = makeDay(THREE, HAZE_COLOUR);
  const tile = makeNoiseTile(random);
  addFarPictures(THREE, context, day, tile);
  addBanks(THREE, context, day, tile);
  addPlants(THREE, context, day);
  const banks = addMistBanks(THREE, context);
  extras.mist = addMist(THREE, context, [{ colour: "#5a98a4", opacity: 0.2, height: 0.06, nearZ: -12.5, farZ: -23, width: 26, speed: 0.6 }]);

  // Where the banks stand in the water.
  extras.isDryAt = function isDryAt(x, z) {
    if (z > -14) {
      return x > 4.4 || x < -6;
    }
    return x > 3.8 || x < -2.5;
  };
  // Where a landed fish lies.
  extras.bankHeightAt = function bankHeightAt(x, z) {
    return Math.max(terrain.heightAt(x, z), WATER_LEVEL);
  };
  extras.animate = function animate(clock) {
    for (let index = 0; index < banks.length; index += 1) {
      banks[index].mesh.position.x = banks[index].x + Math.sin(clock * 0.05 + index * 2) * 0.7;
    }
  };
  extras.setWeather = function setWeather(weather) {
    day.dayLight.value = 1 - 0.28 * weather.cloudiness - 0.08 * weather.storminess;
    day.dayHaze.value = 0.4 * weather.cloudiness + 0.12 * weather.storminess;
    day.dayFlash.value = weather.lightningGlow;
    day.hazeColour.value.set(HAZE_COLOUR).multiplyScalar(1 - 0.35 * weather.storminess);
    for (const bank of banks) {
      bank.mesh.material.opacity = bank.opacity * (1 - 0.35 * weather.cloudiness);
    }
  };
}
