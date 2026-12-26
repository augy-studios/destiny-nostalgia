// Explore: the underside of Macrocosm. The raid's video never looks down there, so this
// stays quiet: the floor, the lane and the terrace are the tops of dark stepped wedges
// that narrow downwards, and under every platform hangs a block with a lit window.
import { seededRandom } from "../../play/macrocosm-scene-paint.js";
import { PLATFORM, TRIANGLES } from "./macrocosm-plan.js";
import { addWindowBlock } from "./macrocosm-walls.js";

const DARK = "#1b2529";
const EDGE = "#4d5d64";

// The wedges under the floor round the plates, the lane and the terrace.
function addWedges(kit) {
  // From behind, the terrace is a dark front with two ledges across it.
  kit.wedge("slab", [[-21.4, 21.4, -56.9, -34], -1.4], [[-16, 16, -51, -34], -13], "#2c393f", 11);
  kit.wedge("slab", [[-21.8, 21.8, -57.3, -36], -2.4], [[-21, 21, -56.6, -36], -3.3], EDGE, 6);
  kit.wedge("slab", [[-17, 17, -52.6, -36], -9.6], [[-16.2, 16.2, -51.8, -36], -10.6], "#38474e", 6);
  // Under the lane and the side floors.
  kit.wedge("slab", [[-19, 19, -50, -0.4], -1.4], [[-9, 9, -40, -9], -15], DARK, 10);
  kit.wedge("slab", [[-19.6, 19.6, -30, 0.2], -1.1], [[-18.6, 18.6, -29, -0.6], -2.4], "#38474e", 6);
  kit.wedge("slab", [[-13.8, 13.8, -40, -4], -7.6], [[-12.8, 12.8, -39, -5], -8.8], "#2b373c", 7);
  kit.wedge("slab", [[-9, 9, -40, -9], -15], [[-1.6, 1.6, -27, -20], -30], "#141c20", 9);
  // The thin rim of the outer floor rests on flat brackets.
  for (const side of [-1, 1]) {
    kit.slice("slab", [[side * 18, -10], [side * 22.4, -20], [side * 25.8, -38], [side * 22.8, -48.4], [side * 19.4, -56.4], [side * 16, -52]], 1.4, [0, -0.3, 0], [Math.PI / 2, 0, 0], "#26333a", 6);
    kit.slice("slab", [[side * 17, -14], [side * 20.8, -24], [side * 23, -38], [side * 20.4, -46], [side * 15, -48]], 2.2, [0, -1.7, 0], [Math.PI / 2, 0, 0], DARK, 6);
  }
  // What carries the front of the floor between the two decks.
  kit.wedge("slab", [[-9, 9, -3, 6.6], -1.2], [[-4, 4, -8, 2], -9.6], "#202b30", 8);
}

// Builds all that hangs under the floors.
export function buildBelow(kit) {
  const random = seededRandom(97);
  addWedges(kit);
  // Under each triangle hangs a block with a lit window, towards the middle.
  TRIANGLES.forEach(([x, y, z], index) => {
    const side = Math.sign(x);
    addWindowBlock(kit, [x - side * (1.4 + (index % 2) * 1.2), y - 8, z - 0.4 + (index % 3) * 1.4], side, 1.5);
  });
  for (const side of [-1, 1]) {
    addWindowBlock(kit, [side * (PLATFORM.fromX + 9), PLATFORM.y - 8.2, -15 - random() * 3], side, 1.5);
  }
}
