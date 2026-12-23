// Warpriest: the broken rocks of his hall, modelled in clay (see clay.mjs for the tools). Where each of them lies is in
// main-site/js/play/warpriest-scene-hall.js.

import { ball, joined, mould, wedge } from "./clay.mjs";
import { makeRandom, smoothStep } from "../../main-site/js/play/warpriest-scene-paint.js";
import { boulderCuts, cutThrough, slabCuts, splinterCuts } from "../../main-site/js/play/warpriest-scene-shapes.js";

// Where each kind of rock starts in the row of random numbers. With others every rock would look different.
const MOUND_SEED = 515;
const SPLINTER_SEED = 3333988832;
const RUBBLE_SEED = 1010789947;
const SLAB_SEED = 77;
// The fingers of the mound at a slab's foot: [x, z, how high, half as wide as]. The highest stand in the middle, inside the
// slab, and are what is left of it when it has gone.
const FINGERS = [
  [-0.1, 0.1, 7.0, 0.86], [-1.15, -0.25, 5.7, 0.84], [1.1, 0.05, 6.0, 0.8], [0.45, -0.95, 4.9, 0.8], [-0.55, 0.95, 4.5, 0.78], [-2.15, 0.2, 3.7, 0.84], [2.1, -0.35, 3.9, 0.86], [1.65, 1.0, 2.9, 0.8], [-1.7, -1.2, 2.7, 0.85], [0.3, 1.75, 2.1, 0.8],
];
// The splinters at the foot of the great pillar: [height, half width].
const SPLINTERS = [[6, 1.1], [4.2, 1], [3.1, 0.8]];
// The rubble on the terrace: how big each piece is.
const RUBBLE = [0.5, 0.36, 0.3, 0.26, 0.4];
// The slabs that stand by the columns of bone, and the boulders by the middle plate: [height, half width].
const SLABS = [[6.3, 0.72], [5.9, 0.55], [3.4, 0.5], [2.9, 0.95]];
const BOULDERS = [[3.9, 1.9], [3.3, 0.95], [3.7, 1.85], [3, 1.2], [1.4, 0.8]];

// Models all the rocks. Returns a list of [name, skin].
export function makeRocks(quality, noise) {
  // Rock that has been broken, not cut: metres to push a place of it out. It has flaked off in thin, level steps, and lumps
  // have gone from its edges. `size` is about how big the lumps are, `upright` how much taller they are than wide.
  function flaky(size, amount, upright) {
    return (x, y, z, facing) => {
      const aside = x * 0.8 + z * 0.6;
      const lump = noise.cloud(aside / size + 40, y / (size * upright) + (z - x) / (size * 2) + 50) - 0.5;
      // Steps: each layer ends in a small ledge.
      const layer = noise.at(aside / (size * 0.6) + 11, y / (size * 0.3) + 23) * 3;
      const step = Math.floor(layer) + smoothStep(0.7, 1, layer - Math.floor(layer));
      // Knobs a third as big, so that no face stays plain.
      const knob = noise.at((aside / size) * 2.6 + 70, (y / (size * upright)) * 3.4 + (z - x) / size + 9) - 0.5;
      return (lump * 1.7 + knob * 0.55 + (step - 1) * 0.09 * (1 - Math.abs(facing[1]))) * amount;
    };
  }

  // How bright rock is: dirt lies in its hollows, and its broken edges are paler.
  function rockTone(x, y, z, facing, hollow) {
    return (1 - hollow * 0.55) * (0.8 + 0.5 * noise.at(x * 1.3 + z + 20, y * 2.6 + 30)) * (0.9 + 0.25 * Math.max(0, facing[1]));
  }

  // How many faces a broken rock may have, from the number for a middling device, and how wide its net is.
  function rockNet(faces, cell) {
    if (quality === "high") {
      return { faces: Math.round(faces * 1.9), cell: cell * 0.8 };
    }
    if (quality === "low") {
      return { faces: Math.round(faces * 0.3), cell: cell * 1.3 };
    }
    return { faces: Math.round(faces * 0.85), cell };
  }

  // A rock with the given cuts as a broken, weathered lump: its edges are chipped away and no face of it is flat.
  function brokenRock(cuts, reach, faces) {
    const [wide, tall, deep] = reach;
    const size = Math.max(wide, tall * 0.5, deep);
    const planes = cuts.map(({ facing, distance }) => {
      return [[facing[0] * distance, facing[1] * distance, facing[2] * distance], facing];
    });
    return mould(wedge(planes, size * 0.07), Object.assign({
      low: [-wide, -0.3, -deep], high: [wide, tall, deep], push: flaky(size * 0.5, size * 0.085, 1.5), longest: 6, crease: 0.62, wornAt: size * 0.05,
      tone: rockTone, picture: { tile: 4.2 },
    }, rockNet(faces, size * 0.085)));
  }

  // The craggy mound round a slab's foot: a handful of blunt, weathered fingers of slate that have grown together below, as
  // one body. It stays when the slab is gone.
  function mound() {
    const random = makeRandom(MOUND_SEED);
    const forms = [ball([0, -0.6, 0], [3.7, 1.7, 2.6])];
    for (const [x, z, high, half] of FINGERS) {
      const cuts = [];
      const sides = 6;
      const start = random() * 6;
      for (let index = 0; index < sides; index += 1) {
        const angle = start + ((index + (random() - 0.5) * 0.5) / sides) * Math.PI * 2;
        const out = half * (0.8 + random() * 0.35);
        // Each side leans in towards the top, some of them twice.
        cuts.push([[x + Math.cos(angle) * out, high * 0.45, z + Math.sin(angle) * out * 0.9], [Math.cos(angle), 0.05 + random() * 0.09, Math.sin(angle)]]);
        if (index % 2 === 0) {
          cuts.push([[x + Math.cos(angle) * out * 0.72, high * (0.8 + random() * 0.12), z + Math.sin(angle) * out * 0.65], [Math.cos(angle), 0.4 + random() * 0.5, Math.sin(angle)]]);
        }
      }
      cuts.push([[x, high, z], [(random() - 0.5) * 0.9, 1, (random() - 0.5) * 0.9]], [[x, -0.6, z], [0, -1, 0]]);
      forms.push(wedge(cuts, 0.12));
    }
    return mould(joined(0.2, ...forms), Object.assign({
      low: [-4.4, -0.35, -3.2], high: [4.4, 7.4, 3.2], push: flaky(0.8, 0.4, 1.9), longest: 5, crease: 0.55, wornAt: 0.2, tone: rockTone, picture: { tile: 3.4 },
    }, rockNet(2300, 0.17)));
  }

  const rocks = [["mound", mound()]];
  const splinterRandom = makeRandom(SPLINTER_SEED);
  SPLINTERS.forEach(([height, width], index) => {
    rocks.push(["splinter" + index, brokenRock(splinterCuts(splinterRandom, height, width, width * 0.9), [width * 1.6, height * 1.1, width * 1.5], 340)]);
  });
  const rubbleRandom = makeRandom(RUBBLE_SEED);
  RUBBLE.forEach((size, index) => {
    rocks.push(["rubble" + index, brokenRock(boulderCuts(rubbleRandom, size, size * 1.7, size * 1.2), [size * 1.3, size * 1.7, size * 1.5], 90)]);
    // One number lies between two of them.
    rubbleRandom();
  });
  const slabRandom = makeRandom(SLAB_SEED);
  SLABS.forEach(([height, width], index) => {
    const cuts = slabCuts(slabRandom, [-width, 0, -width * 0.8], [width, height, width * 0.8], 0.1);
    cuts.push(cutThrough([width * 0.2, height * 0.93, 0], [0.75, 0.62, 0.2]), cutThrough([-width * 0.7, height * 0.9, 0], [-0.8, 0.5, 0.3]), cutThrough([-width * 0.6, height / 2, width * 0.7], [-0.6, 0.02, 0.8]), cutThrough([width * 0.75, height / 2, width * 0.6], [0.75, 0.03, 0.66]));
    rocks.push(["slab" + index, brokenRock(cuts, [width * 1.25, height * 1.05, width * 1.1], 260)]);
  });
  BOULDERS.forEach(([height, width], index) => {
    rocks.push(["boulder" + index, brokenRock(boulderCuts(slabRandom, height, width, width * 0.92), [width * 1.3, height * 1.1, width * 1.3], Math.round(160 + width * 230))]);
    // One number lies between two of them.
    slabRandom();
  });
  return rocks;
}
