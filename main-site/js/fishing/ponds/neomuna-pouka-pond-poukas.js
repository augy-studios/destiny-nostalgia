// Fishing: the poukas of the Pouka Pond (see ponds/neomuna-pouka-pond.js): small fish of
// dark metal with a round mask for a face, ringed eyes and broad fins like a butterfly's.
// Some swim in the air over the pond and some as shadows under the water. They live here:
// nobody catches them.

import { makeShownMaterial } from "../scene-paintings.js";
import { joinGeometries } from "../scene-plants.js";
import { WATER_LEVEL } from "../scene-terrain.js";
import { addSheet, blend, dimmed, geometryOf, makePile, noLight } from "./neomuna-pouka-pond-shapes.js";

const METAL_DARK = [22, 25, 33];
const METAL_LIT = [44, 56, 70];

// Where each swims: the middle of its path, how far it strays, how quick and big it is, and
// whether it is under the water.
const POUKAS = [
  { middle: [-9.4, 4.7, -19.5], reach: [1.7, 0.4, 0.9], speed: 0.21, size: 0.95, phase: 0.4 },
  { middle: [11.9, 5.7, -17.2], reach: [1.3, 0.5, 1.0], speed: 0.17, size: 0.85, phase: 2.6 },
  { middle: [-2.6, 6.4, -23.8], reach: [1.0, 0.5, 0.5], speed: 0.24, size: 0.62, phase: 4.4 },
  { middle: [-8.6, WATER_LEVEL + 0.045, -13.7], reach: [1.2, 0, 0.8], speed: 0.16, size: 0.9, phase: 1.2, isUnder: true },
  { middle: [7.3, WATER_LEVEL + 0.045, -14.6], reach: [1.1, 0, 1.0], speed: 0.14, size: 1.0, phase: 3.1, isUnder: true },
];

// Colour by how much a part of the body faces up.
function shadeMetal(normal, place, colour) {
  return dimmed(colour, 0.7 + 0.5 * Math.max(0, normal[1]) + 0.2 * Math.max(0, normal[2]));
}

// The body, head toward +x: a stout tapered tube, the round mask and two tail fins.
function bodyGeometry(THREE) {
  const pile = makePile();
  const outline = [[-0.42, 0.012], [-0.3, 0.05], [-0.12, 0.11], [0.08, 0.15], [0.22, 0.15], [0.27, 0.17], [0.3, 0.17]];
  addSheet(pile, 10, outline.length - 1, function onBody(columnShare, rowShare) {
    const row = outline[Math.round(rowShare * (outline.length - 1))];
    const turn = columnShare * Math.PI * 2;
    return { place: [row[0], Math.sin(turn) * row[1], Math.cos(turn) * row[1]], spot: [0, 0], colour: blend(METAL_DARK, METAL_LIT, 0.35 + 0.4 * rowShare) };
  }, shadeMetal);
  // The mask, tipped back a little, with its ringed eyes in two rows.
  function onMask(radius, turn, lift) {
    return [0.3 + lift - Math.sin(turn) * radius * 0.25, Math.sin(turn) * radius, Math.cos(turn) * radius];
  }
  addSheet(pile, 16, 2, function onFace(columnShare, rowShare) {
    return { place: onMask(0.19 * rowShare, columnShare * Math.PI * 2, 0.03 - 0.03 * rowShare), spot: [0, 0], colour: blend([126, 176, 190], [70, 100, 114], rowShare) };
  }, noLight);
  for (let eye = 0; eye < 6; eye += 1) {
    const turn = 0.4 + (eye / 6) * Math.PI * 2;
    const middle = onMask(0.12, turn, 0.022);
    for (const ring of [[0.036, 0, [190, 248, 252]], [0.02, 0.006, [30, 46, 58]]]) {
      addSheet(pile, 8, 1, function onEye(columnShare, rowShare) {
        const around = columnShare * Math.PI * 2;
        return { place: [middle[0] + ring[1], middle[1] + Math.sin(around) * ring[0] * rowShare, middle[2] + Math.cos(around) * ring[0] * rowShare], spot: [0, 0], colour: ring[2] };
      }, noLight);
    }
  }
  for (const side of [-1, 1]) {
    addSheet(pile, 2, 3, function onTail(columnShare, rowShare) {
      const x = -0.32 - rowShare * 0.46;
      return { place: [x, 0.02 + rowShare * 0.05, side * (0.02 + rowShare * (0.12 + 0.18 * columnShare))], spot: [0, 0], colour: blend(METAL_DARK, METAL_LIT, 0.2 + 0.5 * columnShare) };
    }, shadeMetal);
  }
  return geometryOf(THREE, pile);
}

// One broad fin, hinged along the body: swept to a high point in front and a trailing one
// behind, in overlapping plates with a pale rim. `side` 1 is toward +z.
function finGeometry(THREE, side) {
  const pile = makePile();
  addSheet(pile, 6, 8, function onFin(columnShare, rowShare) {
    const out = rowShare;
    const front = 0.2 + 0.24 * Math.sin(out * 1.9);
    const back = -0.16 - 0.44 * Math.pow(out, 1.6) + 0.12 * Math.sin(out * Math.PI);
    const x = back + (front - back) * columnShare;
    const plate = (rowShare * 8) % 2;
    let colour = blend(METAL_DARK, METAL_LIT, 0.16 + 0.4 * columnShare + 0.12 * plate);
    if (columnShare > 0.95 || rowShare > 0.95) {
      colour = [70, 88, 98];
    }
    return { place: [x, 0.05 + 0.1 * Math.sin(out * 2.4), side * (0.08 + out * 0.62)], spot: [0, 0], colour };
  }, shadeMetal);
  return geometryOf(THREE, pile);
}

// Adds the poukas. Returns move(clock, haste): where they are at `clock` seconds, `haste`
// being 0 on a quiet day and 1 when a storm makes them dart about.
export function addPoukas(THREE, context, day) {
  const { group, settings } = context;
  const inAir = makeShownMaterial(THREE, settings, day, 0.1, { vertexColors: true, side: THREE.DoubleSide });
  const underWater = makeShownMaterial(THREE, settings, day, 0.1, { color: "#4d7a7c", vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.8, depthWrite: false });
  const body = bodyGeometry(THREE);
  const fins = [finGeometry(THREE, 1), finGeometry(THREE, -1)];
  // Under the water they are only shadows, all of one piece.
  const joined = joinGeometries(THREE, [body, fins[0], fins[1]]);
  const swimmers = [];
  for (const pouka of POUKAS) {
    let material = inAir;
    const root = new THREE.Group();
    root.scale.set(pouka.size, pouka.size, pouka.size);
    if (pouka.isUnder === true) {
      material = underWater;
      root.scale.y = pouka.size * 0.02;
    }
    const parts = [];
    let shapes = [body, fins[0], fins[1]];
    if (pouka.isUnder === true) {
      shapes = [joined];
    }
    for (const geometry of shapes) {
      const part = new THREE.Mesh(geometry, material);
      part.renderOrder = 0.93;
      root.add(part);
      parts.push(part);
    }
    group.add(root);
    swimmers.push({ pouka, root, parts });
  }
  let swum = 0;
  let lastClock = 0;
  return function move(clock, haste) {
    swum += Math.max(0, Math.min(0.5, clock - lastClock)) * (1 + 2.4 * haste);
    lastClock = clock;
    for (const swimmer of swimmers) {
      const { pouka, root, parts } = swimmer;
      const turn = pouka.phase + swum * pouka.speed * 2;
      const { middle, reach } = pouka;
      root.position.set(middle[0] + Math.cos(turn) * reach[0], middle[1] + Math.sin(turn * 1.7) * reach[1], middle[2] + Math.sin(turn) * reach[2]);
      root.rotation.y = Math.atan2(-Math.cos(turn) * reach[2], -Math.sin(turn) * reach[0]);
      if (parts.length < 3) {
        continue;
      }
      const flap = Math.sin(swum * 3.1 + pouka.phase * 3) * 0.55 + 0.12;
      parts[1].rotation.x = -flap;
      parts[2].rotation.x = flap;
    }
  };
}
