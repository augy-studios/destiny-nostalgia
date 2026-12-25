// Explore: what a pod of Clarity Control and the Morning Star passes on its way: the
// brown shaft over the crypt, the scaffold at its mouth, and the lamps under the
// station. In a recording of the real ride each is there for less than a second.
// Every piece is built round 0, 0 and put where the ride needs it.
import { PAINTS, paintOf } from "./atraks-paints.js";
import { SHAFT_RADIUS } from "./atraks-pods.js";
import { truss } from "./atraks-things.js";

const PLATE = paintOf("#6b4a45", { gloss: 0.3 });
const PLATE_DARK = paintOf("#3c2826", { gloss: 0.3 });
const GAP = paintOf("#0b0808", { gloss: 0.3 });
const SHADOW = paintOf("#050507", { gloss: 0.1 });
const LAMP = paintOf("#e6ecff", { glow: 5 });
// The shaft reaches from over the opening in the wall this far up.
export const TUBE = { foot: 4.4, head: 34 };

export function buildTube(set) {
  const { solid } = set;
  const profile = [];
  const bands = [[0.9, PLATE], [0.34, GAP], [0.5, PLATE_DARK], [0.14, GAP], [1.3, PLATE], [0.1, GAP], [0.62, PLATE], [0.5, GAP], [0.8, PLATE_DARK], [0.16, GAP]];
  let height = TUBE.foot;
  let index = 0;
  while (height < TUBE.head) {
    const [tall, paint] = bands[index % bands.length];
    let radius = SHAFT_RADIUS - 0.08;
    if (paint === GAP) {
      radius = SHAFT_RADIUS + 0.12;
    }
    profile.push([radius, height, paint], [radius, height + tall, paint]);
    height += tall;
    index += 1;
  }
  profile.push([SHAFT_RADIUS, height + 0.1, null]);
  solid.lathe(0, 0, profile, 20, { isInside: true });
}

// The mouth of the shaft, at y 0: its edge, and beams against the white sky.
export function buildMouth(set) {
  const { solid } = set;
  solid.lathe(0, 0, [[SHAFT_RADIUS, -3, SHADOW], [SHAFT_RADIUS, 0, SHADOW], [SHAFT_RADIUS + 1.6, 0.05, null]], 20, { isInside: true });
  const look = { paint: SHADOW, bay: 1.1, thick: 0.13 };
  truss(set, [-3.4, 1.5, 2.7], [3.4, 1.5, 2.7], 0.75, look);
  truss(set, [-3.4, 3.3, 2.9], [3.4, 3.3, 2.9], 0.6, look);
  solid.block([-1.75, 0, 2.6], [-1.05, 5.4, 3], SHADOW);
  solid.block([0.7, 1.4, 2.5], [2.6, 2.3, 2.9], SHADOW);
  solid.block([-3, 4.6, 2.6], [0.2, 5.3, 3], SHADOW);
}

// The lamps under the station, round y 0: white tubes across dark beams.
export function buildDock(set) {
  const { solid } = set;
  const look = { paint: PAINTS.dark, bay: 1.4, thick: 0.12 };
  [-2.6, -1.1, 0.4, 1.9, 3.1].forEach((height, index) => {
    const shift = Math.sin(index * 2.3) * 0.45;
    truss(set, [-3.2, height - 0.5, 2.7], [3.2, height - 0.5, 2.7], 0.5, look);
    solid.block([-1.25 + shift, height, 2.28], [1.25 + shift * 0.4, height + 0.075, 2.4], LAMP);
  });
}
