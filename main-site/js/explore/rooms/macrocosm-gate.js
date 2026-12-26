// Explore: the gate of Macrocosm. The video of the raid only shows it from the floor:
// leaning dark piers on both sides of the walkway, one every nine metres, and between them
// recesses lit from above. What it is like inside follows older pictures: wet teal stone
// with a dark slot in each pier, and what the moss has left of statues.
import { GATE, GATE_BAY, HALL } from "./macrocosm-plan.js";
import { seededRandom } from "../../play/macrocosm-scene-paint.js";
import { loft, place, roughen } from "../../play/macrocosm-scene-shapes.js";
import { addRelief } from "./macrocosm-relief.js";

const STRIP = [0.95, 1.3, 1.35];
const AIR = [0.2, 0.5, 0.5];
// The lit part of the recesses ends this high over the walkway.
const LIT_TOP = 5.5;
const BEAM_TOP = 32;
const PIER_DEPTH = 2.3;
const BAYS = Math.round((GATE[1] - GATE[0]) / GATE_BAY);

// What the Traveler's moss has left of the statues between the columns: [middle, size,
// how far it is turned].
const FIGURES = [[[11.4, -2.6, 84.4], 1.1, 0.3], [[-11.5, -2.6, 75.4], 0.95, -0.4], [[-11.6, -2.6, 102.6], 0.86, 0.2], [[11.6, -2.6, 111], 0.8, -0.3]];
const MOSS = ["#a9bfae", "#93ab9b", "#bccfbd"];

// One broken figure on its heap of rubble: a chest with folds of cloth that hang in
// layers, a stump of a neck, and an arm that ends in the air.
function addFigure(kit, random, [[x, y, z], size, turned]) {
  const { THREE } = kit;
  const sides = kit.steps(22, 8);
  const smooth = kit.steps(5, 2);
  // Its front looks at the walkway.
  const front = -Math.sign(x);
  const lump = (sections, rough, colour, at = [0, 0, 0], turn = [0, 0, 0]) => {
    const geometry = roughen(roughen(loft(THREE, sections, { sides, square: 0.7, smooth }), rough, 1.2, x * 3 + z), rough * 0.45, 4.6, z);
    kit.add("moss", geometry, { matrix: place(THREE, [x + at[0] * size, y + at[1] * size, z + at[2] * size], [turn[0], turned, turn[2]], [size, size, size]), colour, scale: 4.5 });
  };
  lump([[0, -1, 0, 1.2, 1.9], [0, 0.4, 0, 1.15, 1.75], [0, 1.4, 0.1, 0.95, 1.4], [0, 2, 0.1, 0.7, 1]], 0.42, MOSS[0]);
  // Hips, waist, chest and neck, bent forward over the walkway.
  lump([[0, 1.3, 0, 0.82, 1.12], [front * 0.1, 2.1, 0, 0.6, 0.76], [front * 0.2, 3, 0, 0.78, 1.16], [front * 0.32, 3.9, 0, 0.84, 1.46], [front * 0.4, 4.4, 0, 0.62, 1.2], [front * 0.5, 4.7, 0.1, 0.36, 0.44], [front * 0.62, 5.25, 0.14, 0.27, 0.32]], 0.2, MOSS[1]);
  // One arm is held out over the ledge as far as the wrist, the other is torn off.
  lump([[0, 0, 0, 0.36, 0.38], [0, 0.7, 0.05, 0.3, 0.32], [0, 1.3, 0.02, 0.27, 0.28], [0, 1.9, 0, 0.12, 0.14]], 0.13, MOSS[2], [front * 0.35, 4, 1.05], [0, 0, front * -1.75]);
  lump([[0, 0, 0, 0.4, 0.42], [0, 0.5, 0, 0.26, 0.28], [0, 0.8, 0, 0.08, 0.1]], 0.16, MOSS[2], [front * 0.3, 4.1, -1.15], [-1.5, 0, 0]);
  // Folds of cloth in layers round the body, each torn off at another height.
  for (let fold = 0; fold < kit.steps(9, 4); fold += 1) {
    const height = 1.2 + fold * 0.36 + random() * 0.24;
    // As wide as the body is there: narrow at the waist, wide at the chest.
    const chest = Math.min(1, Math.abs(height - 2.1) / 1.8);
    const [deep, wide] = [0.58 + chest * 0.24, 0.74 + chest * 0.66];
    const shape = new THREE.TorusGeometry(1, 0.13 + random() * 0.07, kit.steps(6, 4), kit.steps(20, 8), 1.5 + random() * 1.8);
    kit.add("moss", roughen(shape, 0.1, 3, fold * 3 + z), { matrix: place(THREE, [x + front * Math.max(0, height - 1.6) * 0.14 * size, y + height * size, z], [Math.PI / 2 + (random() - 0.5) * 0.24, turned, 0], [size * deep, size * wide, size]), colour: MOSS[fold % 3], scale: 4 });
  }
}

// A long slab along the walkway, given by its outline across it: [x, y] corners on the right.
function slabAlong(kit, side, outline, from, to, colour, scale, surface = "gate") {
  kit.slice(surface, outline.map(([x, y]) => { return [side * x, y]; }), to - from, [0, 0, from], [0, 0, 0], colour, scale);
}

// One bay: a pier that leans in over the walkway, and the lit recess behind it.
function addBay(kit, side, start) {
  slabAlong(kit, side, [[8, 5.8], [9.4, -3], [11.8, -3], [10.4, 5.8]], start, start + PIER_DEPTH, "#33506c", 10);
  // Its wet inner edge, a dark slot and a cross piece.
  slabAlong(kit, side, [[7.95, 5.8], [9.35, -3], [9.47, -3], [8.07, 5.8]], start + PIER_DEPTH - 0.14, start + PIER_DEPTH + 0.04, "#8fb0c4", 10);
  slabAlong(kit, side, [[8.05, 5], [8.95, -0.6], [9.14, -0.6], [8.24, 5]], start + 1, start + 1.28, "#05080c", 2);
  slabAlong(kit, side, [[8.2, 3.6], [8.46, 2.1], [8.72, 2.1], [8.46, 3.6]], start + 0.74, start + 1.54, "#05080c", 2);
  const [first, last] = [start + PIER_DEPTH, start + GATE_BAY];
  const [top, inward] = [side * 12.5, side * 11.7];
  kit.light([[inward, LIT_TOP, first], [inward, LIT_TOP, last], [top, LIT_TOP - 0.15, last], [top, LIT_TOP - 0.15, first]], STRIP);
  // Mist hangs in each recess, brightest under the strip.
  for (const [x, strength] of [[10.6, 0.13], [11.7, 0.17]]) {
    kit.fall([[side * x, LIT_TOP - 0.1, first], [side * x, LIT_TOP - 0.1, last], [side * (x + 1.4), -2.8, last], [side * (x + 1.4), -2.8, first]], AIR, strength);
  }
}

// Builds the gate: its bays, the beam over them, the mass on both sides and the figures.
export function buildGate(kit) {
  const random = seededRandom(512);
  const { block } = kit;
  const [from, to] = GATE;
  for (const side of [-1, 1]) {
    let wall = HALL.right;
    if (side < 0) {
      wall = -HALL.left;
    }
    const across = (first, second) => { return [side * first, side * second]; };
    for (let bay = 0; bay < BAYS; bay += 1) {
      addBay(kit, side, from + bay * GATE_BAY);
    }
    slabAlong(kit, side, [[8, 5.8], [9.4, -3], [11.8, -3], [10.4, 5.8]], to, to + PIER_DEPTH, "#33506c", 10);
    // The wall behind the piers, and the black beam they carry, with a stepped ledge in front.
    slabAlong(kit, side, [[12.5, 5.7], [14, -4], [15, -4], [15, 5.7]], from + 0.8, to + 0.4, "#36507a", 12);
    slabAlong(kit, side, [[7, 6.7], [6.8, 6.1], [8.6, 5.6], [30, 5.6], [30, 6.7]], from - 0.4, to + 2.8, "#2b3a58", 11);
    slabAlong(kit, side, [[4.7, BEAM_TOP], [7.4, 6.7], [30, 6.7], [30, BEAM_TOP]], from, to + 2.4, "#1b2738", 13);
    // The mass beside the opening, from the depth up to the beam.
    kit.wedge("gate", [[Math.min(side * 15, side * wall), Math.max(side * 15, side * wall), from + 1, to], 6], [[Math.min(side * 17, side * wall), Math.max(side * 17, side * wall), from + 5, to - 4], HALL.bottom], "#2c4058", 12);
    block("gate", across(29.6, wall), [6, HALL.top], [from + 1.4, to + 1], "#1a2836", 12);
    for (const [x, wide] of [[16.4, 2.6], [25, 3.6], [37, 3], [50, 4]]) {
      for (const [z, out] of [[from + 0.8, -1], [to + 0.6, 1]]) {
        const deep = 0.9 + random() * 1.4;
        block("gate", across(x, x + wide), [HALL.bottom, 6.8], [z - out * 2.4, z + out * deep], "#3a5068", 10);
        block("gate", across(x + 0.3, x + wide - 0.3), [7.4, HALL.top], [z - out * 1.2, z + out * (deep * 0.55)], "#26394a", 10);
      }
    }
    for (const [level, thick] of [[-6.4, 1.3], [-17, 1.8], [14.6, 0.9], [22.4, 1.4]]) {
      block("gate", across(14.6, wall), [level - thick, level], [from + 0.1, to + 1.6], "#465d72", 9);
    }
    for (const [z, out] of [[from + 0.95, -1], [to + 1.05, 1]]) {
      addRelief(kit, random, { surface: "gate", colours: ["#3a5068", "#26394a", "#587085"], from: [side * 15.4, -14, z], across: [side * 44, 0, 0], up: 44, out: [0, 0, out], count: 50 });
    }
    // The ledge that the piers stand on, and what carries it.
    block("gate", across(9.1, 15.2), [-3.9, -2.9], [from + 0.4, to + 2], "#465d72", 7);
    kit.wedge("gate", [[Math.min(side * 9.6, side * 15.2), Math.max(side * 9.6, side * 15.2), from + 1, to - 0.6], -3.9], [[Math.min(side * 14.4, side * 15.2), Math.max(side * 14.4, side * 15.2), from + 3, to - 3], -13], "#1c2c3a", 9);
  }
  for (const figure of FIGURES) {
    addFigure(kit, random, figure);
  }
  // Over the opening everything closes, in steps.
  for (const [low, inset, colour] of [[BEAM_TOP - 0.4, 0, "#1a2836"], [BEAM_TOP + 5, -1.2, "#26394a"]]) {
    block("gate", [HALL.left, HALL.right], [low, HALL.top], [from + 1.4 + inset, to + 1 - inset], colour, 12);
  }
  for (const [y, thick] of [[BEAM_TOP - 0.6, 0.5], [BEAM_TOP - 1.3, 0.35]]) {
    block("gate", [-7, 7], [y - thick, y], [from + 2.2, to - 1.4], "#465d72", 6);
  }
}
