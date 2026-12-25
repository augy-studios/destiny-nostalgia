// Explore: the gate of Macrocosm, all round. The game built the half of it that
// you walk through; this is the stone behind and above it, so that it closes the
// hall off from wall to wall but for the tall opening, and the strips of light
// that shine on the blue panels between the columns.
import { GATE, HALL } from "./macrocosm-plan.js";
import { seededRandom } from "../../play/macrocosm-scene-paint.js";
import { loft, place, roughen } from "../../play/macrocosm-scene-shapes.js";
import { addRelief } from "./macrocosm-relief.js";

const STRIP = [0.95, 1.3, 1.35];
const AIR = [0.2, 0.5, 0.5];
// The panels between the three columns of each side, along the walkway.
const PANELS = [[40.95, 45], [46.95, 51], [52.95, GATE[1]]];
const BEAM_TOP = 32;

// What the Traveler's moss has left of the statues between the columns: [middle, size,
// how far it is turned].
const FIGURES = [[[11.3, -2.6, 49.1], 1.28, 0.3], [[-11.4, -2.6, 43], 1.05, -0.4], [[-11.6, -2.6, 55], 0.86, 0.2], [[11.6, -2.6, 55.2], 0.8, -0.3]];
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

export function buildGate(kit) {
  const random = seededRandom(512);
  const { block } = kit;
  const [from, to] = GATE;
  for (const side of [-1, 1]) {
    const across = (first, second) => { return [side * first, side * second]; };
    // The mass beside the opening, from the depth up to the beam.
    kit.wedge("gate", [[Math.min(side * 15, side * 34), Math.max(side * 15, side * 34), from + 1, to], 6.95], [[Math.min(side * 17, side * 34), Math.max(side * 17, side * 34), from + 3, to - 2], HALL.bottom], "#2c4058", 12);
    block("gate", across(29.6, HALL.right), [6.95, BEAM_TOP], [from + 1.4, to - 0.6], "#1a2836", 12);
    // Piers up its front and back, uneven, with bands across.
    for (const [x, wide] of [[16.4, 2.2], [21.6, 3.2], [28, 2.4]]) {
      for (const [z, out] of [[from + 0.8, -1], [to - 0.2, 1]]) {
        const deep = 0.9 + random() * 1.1;
        block("gate", across(x, x + wide), [HALL.bottom - random() * 4, 7.6], [z - out * 2.4, z + out * deep], "#3a5068", 10);
        block("gate", across(x + 0.3, x + wide - 0.3), [8.4, BEAM_TOP + 8], [z - out * 1.2, z + out * (deep * 0.55)], "#26394a", 10);
      }
    }
    for (const [level, thick] of [[-6.4, 1.3], [-17, 1.8], [14.6, 0.9], [22.4, 1.4]]) {
      block("gate", across(14.6, HALL.right), [level - thick, level], [from + 0.1, to + 0.7], "#465d72", 9);
    }
    // Seen only where the gate is cut open from above: what its inside looks like.
    block("far", across(8, HALL.right), [17.1, 17.45], [from + 1.5, to - 0.8], "#2c3a42", 6);
    addRelief(kit, random, { surface: "gate", colours: ["#3a5068", "#26394a", "#587085"], from: [side * 15.4, -14, from + 0.95], across: [side * 18, 0, 0], up: 44, out: [0, 0, -1], count: 46 });
    addRelief(kit, random, { surface: "gate", colours: ["#3a5068", "#26394a", "#587085"], from: [side * 15.4, -14, to + 0.05], across: [side * 18, 0, 0], up: 44, out: [0, 0, 1], count: 46 });
    // The ledge that the columns stand on, and what carries it.
    block("gate", across(9.1, 15.2), [-3.9, -2.9], [from + 0.4, to], "#465d72", 7);
    kit.wedge("gate", [[Math.min(side * 9.6, side * 15.2), Math.max(side * 9.6, side * 15.2), from + 1, to - 0.6], -3.9], [[Math.min(side * 14.4, side * 15.2), Math.max(side * 14.4, side * 15.2), from + 2, to - 2], -13], "#1c2c3a", 9);
    // The light over each panel, and its fall down the wet wall.
    PANELS.forEach(([first, last]) => {
      const top = side * 12.42;
      const inward = side * 11.7;
      kit.light([[inward, 6.86, first], [inward, 6.86, last], [top, 6.7, last], [top, 6.7, first]], STRIP);
      // Mist hangs in each recess, brightest under the strip.
      for (const [x, strength] of [[10.6, 0.13], [11.7, 0.17]]) {
        kit.fall([[side * x, 6.7, first], [side * x, 6.7, last], [side * (x + 1.4), -2.8, last], [side * (x + 1.4), -2.8, first]], AIR, strength);
      }
    });
  }
  for (const figure of FIGURES) {
    addFigure(kit, random, figure);
  }
  // Over the opening everything closes, in steps.
  for (const [low, inset, colour] of [[BEAM_TOP - 0.4, 0, "#1a2836"], [BEAM_TOP + 5, -1.2, "#26394a"]]) {
    block("gate", [-HALL.right, HALL.right], [low, HALL.top], [from + 1.4 + inset, to - 0.6 - inset], colour, 12);
  }
  for (const [y, thick] of [[BEAM_TOP - 0.6, 0.5], [BEAM_TOP - 1.3, 0.35]]) {
    block("gate", [-7, 7], [y - thick, y], [from + 2.2, to - 1.4], "#465d72", 6);
  }
}
