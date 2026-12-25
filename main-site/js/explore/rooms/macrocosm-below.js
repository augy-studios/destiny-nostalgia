// Explore: the underside of Macrocosm. The floor, the terrace and the walkway are
// the tops of one great dark wedge that narrows downwards, as the pictures from
// under the floor show; pale wings flare out where the walkway meets the floor.
import { TRIANGLE_CENTRES } from "../../play/macrocosm-scene-room.js";
import { seededRandom } from "../../play/macrocosm-scene-paint.js";
import { addWindowBlock } from "./macrocosm-walls.js";

const DARK = "#1b2529";
const EDGE = "#4d5d64";

// The wedge under the terrace and the floor, with ledges that run round it.
function addWedge(kit) {
  // Seen from behind it starts at the terrace's own edge, wider than the terrace.
  // Its face slopes in to a blunt end, and below that hangs a second, sharper one.
  kit.wedge("slab", [[-18.4, 18.4, -27.4, -23.4], 2.9], [[-17, 17, -27, -22.6], 1.6], "#5a6f77", 9);
  kit.wedge("slab", [[-17.4, 17.4, -27.2, -22.6], 1.6], [[-15.6, 15.6, -26.6, -21], -0.2], "#3b4c53", 11);
  kit.wedge("slab", [[-15.2, 15.2, -26.4, -21], -0.2], [[-7.4, 7.4, -22.8, -16], -10.6], "#465a62", 13);
  kit.wedge("slab", [[-15.8, 15.8, -26.8, -21], -0.1], [[-15, 15, -26.3, -21], -0.7], "#73878f", 6);
  kit.wedge("slab", [[-11.7, 11.7, -24.8, -18], -5.1], [[-11.1, 11.1, -24.4, -18], -5.7], "#667b84", 6);
  kit.wedge("slab", [[-7.8, 7.8, -23.1, -16], -10.4], [[-7.2, 7.2, -22.6, -16], -11.3], "#73878f", 6);
  kit.wedge("slab", [[-5.8, 7.2, -21.6, -15], -11.3], [[0.6, 2.4, -18.4, -16], -19.4], "#33434a", 9);
  kit.wedge("slab", [[-3, 5.4, -20.4, -15.4], -14.9], [[-2.5, 5, -20, -15.4], -15.5], "#586c75", 6);
  kit.wedge("slab", [[-19, 19, -27.8, -23.2], 3.5], [[-18.6, 18.6, -27.4, -23.4], 2.9], "#8ba0a8", 5);
  kit.wedge("slab", [[-12.5, 12.5, -24.4, -10.6], -1.2], [[-3.4, 3.4, -20.4, -15.6], -17.5], DARK, 9);
  kit.wedge("slab", [[-8.6, 8.6, -11, 7.4], -1.34], [[-2.6, 2.6, -15, -3], -10.4], "#202b30", 9);
  kit.wedge("slab", [[-12.9, 12.9, -24.8, -15.2], -0.9], [[-12.2, 12.2, -24, -15.6], -1.9], EDGE, 5);
  kit.wedge("slab", [[-9.4, 9.4, -20, -11.4], -5.2], [[-8.2, 8.2, -20.4, -12.4], -6.4], "#2b373c", 6);
  kit.wedge("slab", [[-6, 6, -13, 2.6], -5.4], [[-5, 5, -13, 1.4], -6.4], "#2b373c", 6);
  kit.wedge("slab", [[-2.4, 2.4, -19.8, -16.2], -17.5], [[-0.5, 0.5, -18.6, -17.4], -24], "#141c20", 6);
  // Two wings under the terrace's ends, as sharp as blades.
  for (const side of [-1, 1]) {
    const blades = [
      [[18, -27.8], [27.4, -24.8], [25.2, -23.2], [18, -23]], [[17.6, -27.5], [26.6, -24.9], [24, -23.2], [17.6, -23]],
      [[17, -27.1], [24.8, -24.8], [22.6, -23], [17, -22.8]], [[16.4, -26.9], [24, -24.9], [21.6, -22.8], [16.4, -22.6]],
      [[15.6, -26.5], [21.4, -24.7], [19.6, -22.4], [15.6, -22]], [[15, -26.2], [19, -24.8], [17.6, -22], [15, -21.4]],
    ];
    const layers = [[3.5, 0.34, "#8ba0a8"], [3, 0.5, "#3b4c53"], [2.2, 0.3, "#73878f"], [1.8, 0.6, "#33434a"], [0.9, 0.3, "#667b84"], [0.5, 0.8, "#2f3e45"]];
    layers.forEach(([top, deep, colour], index) => {
      kit.slice("slab", blades[index].map(([x, z]) => { return [side * x, z]; }), deep, [0, top, 0], [Math.PI / 2, 0, 0], colour, 5);
    });
    // The great flank that slopes down from the blades to the blunt end.
    kit.slice("slab", [[side * 15.4, -0.2], [side * 19.4, 0.6], [side * 7.2, -11.2], [side * 7, -10.4]], 3.2, [0, 0, -23.4], [0, 0, 0], "#5a6f77", 9);
    kit.slice("slab", [[side * 11.8, -24], [side * 21, -21.6], [side * 12.4, -15.6]], 0.7, [0, -0.6, 0], [Math.PI / 2, 0, 0], "#7d9099", 5);
    kit.slice("slab", [[side * 11.4, -23.4], [side * 18.6, -21.4], [side * 11.8, -16.4]], 1, [0, -1.3, 0], [Math.PI / 2, 0, 0], "#2a353b", 5);
    kit.slice("slab", [[side * 10, -22.6], [side * 15.6, -21], [side * 10.4, -17.2]], 1.5, [0, -2.3, 0], [Math.PI / 2, 0, 0], DARK, 5);
  }
}

// The pale wings on both sides of the walkway's end: stepped plates with a
// notched outer edge.
function addWings(kit, random) {
  for (const side of [-1, 1]) {
    const layers = [
      [[[5.8, 7.4], [10.6, 7.4], [12, 9.6], [9.8, 12.2], [5.8, 14.6]], 0.24, -0.3, "#8597a0"],
      [[[5.8, 7.4], [11.4, 7.4], [12.8, 9.9], [10.3, 13], [5.8, 15.6]], 0.34, -0.54, "#5d6e76"],
      [[[5.8, 7.4], [10.8, 7.4], [11.9, 9.6], [9.6, 12.2], [5.8, 14.6]], 0.8, -0.88, "#2a353b"],
      [[[5.8, 7.4], [9, 7.4], [9.6, 9], [8, 10.8], [5.8, 12.4]], 1.4, -1.68, DARK],
    ];
    for (const [outline, deep, top, colour] of layers) {
      // Turned flat, an outline's second number runs along the hall.
      kit.slice("slab", outline.map(([x, z]) => { return [side * x, z]; }), deep, [0, top, 0], [Math.PI / 2, 0, 0], colour, 4);
    }
    const edge = [[12.4, 9.8], [10.1, 12.6]];
    for (let notch = 0; notch < 6; notch += 1) {
      const share = (notch + 0.5) / 6;
      const x = edge[0][0] + (edge[1][0] - edge[0][0]) * share;
      const z = edge[0][1] + (edge[1][1] - edge[0][1]) * share;
      kit.turned("slab", [side * x, -0.4 - random() * 0.08, z], [0.46 + random() * 0.3, 0.2, 0.42], [0, side * 0.9, 0], "#93a5ac", 2);
    }
  }
}

// Paler kerbs along the walkway, in worn pieces, with the small lamps on them.
function addKerbs(kit, random) {
  for (const side of [-1, 1]) {
    for (let z = 7.6; z < 96;) {
      const long = Math.min(96 - z, 3 + random() * 3.4);
      kit.block("slab", [side * 4.74, side * (5.72 + random() * 0.06)], [-0.1, 0.2 + random() * 0.035], [z + 0.03, z + long - 0.03], ["#93a09c", "#87958f", "#a0aaa2"][Math.floor(random() * 3)], 3);
      z += long;
    }
    kit.block("slab", [side * 4.6, side * 4.74], [-0.1, 0.07], [7.6, 96], "#4a4f3c", 2);
  }
}

// The walkway is a long beam: ribs across it, a keel below, and struts at the gate.
function addWalkway(kit) {
  kit.wedge("slab", [[-5.4, 5.4, 7.4, 100], -1.4], [[-2, 2, 9.4, 100], -4.6], DARK, 8);
  kit.wedge("slab", [[-1.6, 1.6, 10, 100], -4.6], [[-0.7, 0.7, 11.4, 100], -6.2], "#141c20", 8);
  for (let z = 12; z < 97; z += 9) {
    kit.wedge("slab", [[-6.4, 6.4, z - 0.7, z + 0.7], -0.9], [[-2.6, 2.6, z - 0.5, z + 0.5], -5.2], "#35434a", 4);
    for (const side of [-1, 1]) {
      kit.block("slab", [side * 5.9, side * 6.7], [-1.5, 0.05], [z - 0.8, z + 0.8], EDGE, 3);
    }
  }
}

export function buildBelow(kit) {
  const random = seededRandom(97);
  addWedge(kit);
  addWings(kit, random);
  addWalkway(kit);
  addKerbs(kit, random);
  // Under each triangle hangs a block with a lit window, towards the middle.
  TRIANGLE_CENTRES.forEach(([x, y, z], index) => {
    const side = Math.sign(x);
    addWindowBlock(kit, [x - side * (0.6 + (index % 2) * 0.7), y - 3.1, z - 0.4 + (index % 3) * 0.8], side);
  });
}
