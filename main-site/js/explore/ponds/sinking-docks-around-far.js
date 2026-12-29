// Explore: what lies in the west of the Sinking Docks: the long white rig with its barges
// and craft, and the ships that went down beside the foot of the Hive's growth.

import { plainBox, roundedBox } from "./sinking-docks-around-plan.js";
import { LOOKS, band, clutter, dish, house, hull, leg, mast, radome, tinted } from "./sinking-docks-around-kit.js";
import { placedRig } from "./sinking-docks-around-frame.js";

/* ------------------------------------------------------------------ */
/* Things that lie aslant                                               */
/* ------------------------------------------------------------------ */

// Returns a function that puts a place of a tilted thing into the world: `along` it, `up`
// from its keel and `out` to its right. `yaw` turns it, `pitch` lifts its bow and `roll`
// lays it on its side (radians).
function makePlacer(x, y, z, yaw, pitch, roll) {
  const [cosYaw, sinYaw] = [Math.cos(yaw), Math.sin(yaw)];
  const [cosPitch, sinPitch] = [Math.cos(pitch), Math.sin(pitch)];
  const [cosRoll, sinRoll] = [Math.cos(roll), Math.sin(roll)];
  return function placeAt(along, up, out) {
    const sideways = out * cosRoll - up * sinRoll;
    const upward = out * sinRoll + up * cosRoll;
    const ahead = along * cosPitch - upward * sinPitch;
    const height = along * sinPitch + upward * cosPitch;
    return [x + ahead * cosYaw - sideways * sinYaw, y + height, z + ahead * sinYaw + sideways * cosYaw];
  };
}

// A box in a tilted thing, between two corners given as [along, up, out].
function slantBox(rig, place, low, high, look) {
  const { yard } = rig;
  const [a0, u0, o0] = low;
  const [a1, u1, o1] = high;
  const corners = [
    [[a0, u0, o1], [a1, u0, o1], [a1, u1, o1], [a0, u1, o1]], [[a1, u0, o0], [a0, u0, o0], [a0, u1, o0], [a1, u1, o0]],
    [[a1, u0, o1], [a1, u0, o0], [a1, u1, o0], [a1, u1, o1]], [[a0, u0, o0], [a0, u0, o1], [a0, u1, o1], [a0, u1, o0]],
    [[a0, u1, o1], [a1, u1, o1], [a1, u1, o0], [a0, u1, o0]], [[a0, u0, o0], [a1, u0, o0], [a1, u0, o1], [a0, u0, o1]],
  ];
  for (const face of corners) {
    yard.face(face.map((corner) => { return place(corner[0], corner[1], corner[2]); }), look);
  }
}

// A ship's hull, `long` and `wide` metres, dark above and orange below, with a deck.
function buildShip(rig, place, long, wide, high) {
  const { yard } = rig;
  // How wide the ship is at each station from stern to bow.
  const stations = [[-0.5, 0.74], [-0.42, 0.94], [-0.2, 1], [0.12, 1], [0.32, 0.86], [0.44, 0.5], [0.52, 0.06]];
  const rings = stations.map(([share, breadth]) => {
    const half = wide / 2 * breadth;
    const lift = high * 0.4 * Math.max(0, share) * Math.max(0, share) * 4;
    return [[share * long, 0, 0], [share * long * 0.98, high * 0.12, half * 0.62], [share * long, high * 0.56, half * 0.98], [share * long, high * 0.62, half], [share * long, high + lift, half * 1.04]];
  });
  const looks = [LOOKS.rust, tinted(LOOKS.orange, 0.9, 0.72, 0.6), LOOKS.cream, LOOKS.dark];
  for (let station = 0; station < rings.length - 1; station += 1) {
    const [here, next] = [rings[station], rings[station + 1]];
    for (let level = 0; level < 4; level += 1) {
      for (const side of [1, -1]) {
        const face = [here[level], next[level], next[level + 1], here[level + 1]].map((corner) => { return place(corner[0], corner[1], corner[2] * side); });
        if (side < 0) {
          face.reverse();
        }
        yard.face(face, looks[level]);
      }
    }
    // The deck, a step under the hull's edge.
    const [hereTop, nextTop] = [here[4], next[4]];
    yard.face([place(hereTop[0], hereTop[1] - 0.9, hereTop[2]), place(nextTop[0], nextTop[1] - 0.9, nextTop[2]), place(nextTop[0], nextTop[1] - 0.9, -nextTop[2]), place(hereTop[0], hereTop[1] - 0.9, -hereTop[2])], LOOKS.deck);
  }
  const stern = rings[0];
  yard.face([place(stern[2][0], 0.4, -stern[1][2]), place(stern[2][0], 0.4, stern[1][2]), place(stern[4][0], stern[4][1], stern[4][2]), place(stern[4][0], stern[4][1], -stern[4][2])], LOOKS.dark);
  // The bridge at the stern, hatches, two masts that lie broken.
  slantBox(rig, place, [-0.44 * long, high - 0.9, -wide * 0.34], [-0.27 * long, high + 4.4, wide * 0.34], LOOKS.white);
  slantBox(rig, place, [-0.42 * long, high + 4.4, -wide * 0.38], [-0.3 * long, high + 6.8, wide * 0.38], LOOKS.white);
  slantBox(rig, place, [-0.3 * long, high + 5, -wide * 0.36], [-0.296 * long, high + 6.2, wide * 0.36], LOOKS.glass);
  slantBox(rig, place, [-0.38 * long, high + 6.8, -1.2], [-0.34 * long, high + 10.4, 1.2], LOOKS.orange);
  for (let hatch = 0; hatch < 3; hatch += 1) {
    const at = (-0.2 + hatch * 0.17) * long;
    slantBox(rig, place, [at, high - 0.9, -wide * 0.28], [at + long * 0.12, high + 0.5, wide * 0.28], LOOKS.iron);
    slantBox(rig, place, [at + 0.3, high + 0.5, -wide * 0.25], [at + long * 0.12 - 0.3, high + 0.7, wide * 0.25], LOOKS.rust);
  }
  yard.bar(place(-0.02 * long, high, 0), place(0.12 * long, high + 12, wide * 0.3), 0.5, 0.5, LOOKS.steel, 0.06);
  yard.bar(place(0.33 * long, high, 0), place(0.28 * long, high + 9, -wide * 0.3), 0.4, 0.4, LOOKS.steel, 0.05);
}

/* ------------------------------------------------------------------ */
/* The white rig and what is moored round it                            */
/* ------------------------------------------------------------------ */

function buildWhiteRig(rig) {
  const { yard, random } = rig;
  const deck = 15;
  const box = roundedBox(-394, -262, -330.5, -236, 3, rig.level + 1);
  hull(rig, roundedBox(-400, -268, -331, -230, 6, 2), deck, { depth: 5, inset: 3, look: LOOKS.dark, belt: 0, ports: false });
  const top = deck + 17;
  house(rig, box, deck, top, 1, LOOKS.white, { rim: LOOKS.steel });
  band(rig, box, deck + 0.1, deck + 1.8, deck, top, 1, LOOKS.dark, 0.08);
  // Tall lit slits in a row, on both long sides.
  for (let x = -388; x <= -338; x += 6.4) {
    for (const [z, way] of [[-235.4, 1], [-262.6, -1]]) {
      yard.box([x, deck + 4.6, z - way * 0.7], 1.3, 6.4, 0.5, 0, LOOKS.iron);
      yard.box([x, deck + 5, z - way * 0.4], 0.7, 5.6, 0.3, 0, tinted(LOOKS.lamp, 0.86, 1, 0.98));
    }
  }
  house(rig, plainBox(-388, -258, -362, -242), top, top + 5, 0.6, LOOKS.dull, { rim: LOOKS.steel });
  clutter(rig, [-392, -258, -334, -240], top, 12);
  for (const [x, z, tall] of [[-384, -250, 22], [-376, -245, 16], [-352, -250, 18]]) {
    mast(rig, x, z, top, tall, 1.8, 5);
  }
  radome(rig, -368, top + 5, -250, 3);
  radome(rig, -345, top, -247, 2.6);
  dish(rig, [-340, top + 5, -252], 4, 0.7, 0.4);
  for (const [x, z] of [[-390, -258], [-390, -240], [-366, -249], [-342, -258], [-342, -240]]) {
    leg(rig, x, z, deck - 5.4, 2.6, { look: LOOKS.dark });
  }
  for (const x of [-392, -372, -352, -334]) {
    rig.lamps.push({ at: [x, top + 1.4, -235], colour: "#eaffff", size: 2.4, blink: 0 });
  }
  // Long floating quays, some of them orange, with lamps, and white craft on them.
  const quays = [[-352, -196, 52, 14, 0.16], [-398, -188, 44, 11, -0.12], [-300, -214, 40, 12, 0.5], [-430, -214, 60, 12, 0.3], [-306, -176, 30, 11, -0.4], [-372, -160, 34, 9, 0.7]];
  quays.forEach(([x, z, long, wide, yaw], index) => {
    const place = makePlacer(x, -1.8, z, yaw, (random() - 0.5) * 0.03, (random() - 0.5) * 0.05);
    let look = LOOKS.dull;
    if (index % 3 === 2) {
      look = tinted(LOOKS.orange, 0.8, 0.75, 0.7);
    }
    slantBox(rig, place, [-long / 2, 0, -wide / 2], [long / 2, 3.6, wide / 2], look);
    slantBox(rig, place, [-long / 2 + 0.6, 3.6, -wide / 2 + 0.6], [long / 2 - 0.6, 3.8, wide / 2 - 0.6], LOOKS.deck);
    for (let lamp = 0; lamp < 4; lamp += 1) {
      const at = place(-long / 2 + (lamp + 0.5) * long / 4, 4.4, wide / 2 - 0.8);
      let colour = "#ffd79a";
      if (lamp % 2 === 0) {
        colour = "#ecffff";
      }
      rig.lamps.push({ at, colour, size: 0.9, blink: 0 });
      slantBox(rig, place, [-long / 2 + lamp * long / 4 + 2, 3.8, -wide / 2 + 1.4], [-long / 2 + lamp * long / 4 + 4 + random() * 3, 5.4 + random() * 1.6, -wide / 2 + 4], LOOKS.cargo);
    }
    if (index < 3) {
      // A slim white craft with swept wings.
      const craft = makePlacer(...place(3, 5.6, 0), yaw + 0.16, 0.04, 0);
      yard.face([craft(12, 0, 0), craft(-8, 0.4, -1.8), craft(-9, 2, 0), craft(-6, 2.2, 0)], LOOKS.cream);
      yard.face([craft(-6, 2.2, 0), craft(-9, 2, 0), craft(-8, 0.4, 1.8), craft(12, 0, 0)], LOOKS.cream);
      yard.face([craft(12, 0, 0), craft(-8, 0.4, 1.8), craft(-8, 0.4, -1.8)], LOOKS.dull);
      for (const side of [-1, 1]) {
        const wing = [craft(2, 0.8, side), craft(-9, 1, side * 8.4), craft(-11, 1, side * 8.2), craft(-7, 0.9, side)];
        yard.face(wing, LOOKS.cream);
        yard.face(wing.map(([x, y, z]) => { return [x, y - 0.1, z]; }).reverse(), LOOKS.dull);
      }
    }
  });
}

export async function buildFar(base, breathe) {
  const { yard, cut } = base;
  yard.within("far");
  cut.within("far");
  yard.shiftBy(0.44);
  // The ships that went down, their decks still over the waves.
  const wrecks = [[-292, -54, 0.35, 0.05, 0.22, 66], [-332, -16, -0.2, -0.09, -0.34, 78], [-275, 6, 0.9, 0.13, 0.5, 54], [-342, -90, 1.2, -0.05, 0.16, 60], [-352, 36, -0.6, 0.2, -0.2, 46]];
  for (const [x, z, yaw, pitch, roll, long] of wrecks) {
    buildShip(base, makePlacer(x, -5.4, z, yaw, pitch, roll), long, long * 0.2, 7.4);
    await breathe();
  }
  yard.shiftBy(0.17);
  // Its quays lie toward the docks.
  buildWhiteRig(placedRig(base, { x: -41, z: -272, turn: -Math.PI / 2 }));
  yard.shiftBy(0);
  yard.within(null);
  cut.within(null);
  await breathe();
}
