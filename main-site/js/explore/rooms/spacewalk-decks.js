// Explore: the two broad decks of the Morning Star, under teal lamps: plates of
// dark metal with a strip of net along the open side, a white tank, the wall marked
// 68, and beyond a gap with dishes and dark bridges the second one, with its two
// tanks, its pillar and the star on the wall. Towers of girders stand beside them.
import { DECKS } from "./spacewalk-plan.js";
import { KINDS } from "./spacewalk-welder.js";
import { DARK, FRAME, GREY, RIBS, RUST, WHITE, lampLook, plateEdge } from "./spacewalk-hull.js";
import {
  BLACK, GREEN, HAZARD, LIGHT, PAINT, RED_LAMP, buildBeam, buildCable, buildClutter, buildCrate, buildDeck, buildLadder, buildMast, buildTank, sideways,
} from "./spacewalk-parts.js";
import { buildRingWalk, buildRoofLamp, buildRoofWork } from "./spacewalk-start.js";

const PLATE = { colour: [0.33, 0.37, 0.37], kind: KINDS.hull, open: 1 };
const NET_FLOOR = { colour: [0.5, 0.56, 0.55], kind: KINDS.mesh, open: 1 };
const BROWN = { colour: [0.2, 0.13, 0.1], kind: KINDS.steel, open: 1 };

// The floor of a broad deck: big plates, and along its open side a strip of net
// between ribbed rims, `strip` metres wide, with girders under it.
function buildPlates(welder, box, strip) {
  const { detail } = welder;
  const [left, right, front, back, height] = box;
  const edge = left + strip;
  welder.quad([edge, height, front], [right, height, front], [right, height, back], [edge, height, back], PLATE, [[edge, -front], [right, -front], [right, -back], [edge, -back]]);
  welder.quad([left, height - 0.04, front], [edge, height - 0.04, front], [edge, height - 0.04, back], [left, height - 0.04, back], NET_FLOOR, [[0, 0], [strip, 0], [strip, front - back], [0, front - back]]);
  // Rims: a broad ribbed one between plates and net, a lower one outside.
  for (const [x, wide] of [[edge, 0.7], [left, 0.5]]) {
    welder.bar([x, height + 0.02, front], [x, height + 0.02, back], wide, 0.24, LIGHT, { hasEnds: true });
    if (detail > 0) {
      welder.bar([x, height + 0.16, front - 0.2], [x, height + 0.16, back + 0.2], wide * 0.34, 0.06, DARK);
    }
  }
  for (const z of [front, back]) {
    welder.bar([left, height - 0.06, z], [right, height - 0.06, z], 0.36, 0.3, LIGHT, { hasEnds: true });
  }
  for (let z = front - 5; z > back + 1; z -= 5.4) {
    welder.bar([left, height + 0.01, z], [edge, height + 0.01, z], 0.42, 0.18, LIGHT);
  }
  for (let z = front - 2; z > back; z -= [8, 4, 2.7][detail]) {
    welder.bar([left, height - 0.34, z], [edge, height - 0.34, z], 0.16, 0.44, FRAME);
  }
  welder.bar([left + strip / 2, height - 0.5, front], [left + strip / 2, height - 0.5, back], 0.24, 0.5, FRAME);
}

// A sunk strip in the plates: a pale pipe under a grid, with a rim.
function buildSunk(welder, x, wide, front, back, height) {
  const { detail } = welder;
  const middle = (front + back) / 2;
  const long = front - back;
  welder.box([x, height + 0.02, middle], [wide, 0.06, long], BLACK, "bottom");
  welder.turned([x, height - 0.1, front - 0.2], [0, 0, -1], [[0, 0.02], [0, 0.36], [long - 0.4, 0.36], [long - 0.4, 0.02]], 8 + detail * 6, WHITE);
  const net = { ...NET_FLOOR, colour: [0.2, 0.23, 0.23] };
  welder.quad([x - wide / 2, height + 0.3, front], [x + wide / 2, height + 0.3, front], [x + wide / 2, height + 0.3, back], [x - wide / 2, height + 0.3, back], net, [[0, 0], [wide, 0], [wide, long], [0, long]]);
  for (const side of [-1, 1]) {
    welder.box([x + (side * wide) / 2, height + 0.16, middle], [0.34, 0.32, long], LIGHT, "bottom");
  }
  for (const z of [front, back]) {
    welder.box([x, height + 0.16, z], [wide + 0.34, 0.32, 0.3], LIGHT, "bottom");
  }
}

// Towers of girders in a row beside a deck, tied to the roof and to one another.
function buildTowers(welder, x, places, height) {
  const { detail } = welder;
  places.forEach((z, index) => {
    const wide = 2 + (index % 2) * 0.5;
    const out = x - (index % 2) * 1.6;
    buildMast(welder, out, z, 13, -30, { wide, hasNet: index % 2 === 0 });
    for (const y of [height - 1.6, height + 6.4, 11.4]) {
      welder.bar([out, y, z], [-10, y + 0.4, z], 0.3, 0.44, GREEN, { hasEnds: true });
    }
    buildLadder(welder, [out + 0.1, height - 8, z - wide / 2 - 0.1], 16, [0, 0, -1], GREEN);
    if (index > 0) {
      const before = places[index - 1];
      welder.bar([out, height + 3, z], [x - ((index - 1) % 2) * 1.6, height + 5.6, before], 0.2, 0.26, GREEN);
      welder.bar([out, height - 4, z], [x - ((index - 1) % 2) * 1.6, height - 6, before], 0.2, 0.26, GREEN);
      if (detail > 0) {
        welder.pipe([[out + 0.5, height + 1.2, z], [out + 0.6, height + 1, (z + before) / 2], [x + 0.5, height + 1.4, before]], 0.14, FRAME, 6);
      }
    }
  });
}

// The first of them.
export function buildBroad(welder) {
  const { detail } = welder;
  const [left, right, front, back, height] = DECKS.broad.box;
  buildPlates(welder, DECKS.broad.box, 3.4);
  welder.moved([0, 0, -53], () => {
    buildMaintenance(welder);
  });
  // The white tank that lies across, on its cradles, and pipes that run into the
  // floor under grids.
  const sides = [12, 22, 36][detail];
  welder.turned([5.6, height + 2.1, -59.6], [-1, 0, 0], [[0, 0.1], [0.1, 1.4], [0.5, 1.68], [1, 1.76], [3.4, 1.76], [3.44, 1.7], [3.56, 1.7], [3.6, 1.76], [6.6, 1.76], [7.1, 1.66], [7.4, 1.3], [7.5, 0.1]], sides, WHITE);
  for (const x of [4.4, -0.6]) {
    welder.turned([x + 0.2, height + 2.1, -59.6], [-1, 0, 0], [[0, 1.8], [0.4, 1.8]], sides, DARK);
    welder.box([x, height + 0.3, -59.6], [0.7, 0.6, 2.6], GREEN);
  }
  welder.pipe([[5.6, height + 3.6, -59.6], [4.8, height + 4.8, -59.6], [4.8, height + 8, -60.4]], 0.16, FRAME, 6 + detail);
  buildSunk(welder, 2.8, 1.7, -51.8, -57, height);
  buildSunk(welder, 0.2, 1.7, -51.8, -57, height);
  buildSunk(welder, 1.2, 1.7, -78, -85.6, height);
  for (const [x, z, wide] of [[-9.6, -83.6, 1.6], [-9.4, -54, 1.2], [3.6, -83, 1.6]]) {
    buildCrate(welder, x, height, z, wide, 1.1);
  }
  buildTowers(welder, -17.4, [-60, -67, -76, -84], height);
  buildRoofWork(welder, -51, -88);
  welder.box([left + 0.2, height + 0.2, back + 0.3], [0.4, 0.24, 0.4], RED_LAMP);
  welder.box([left + 0.2, height + 0.2, front - 0.3], [0.4, 0.24, 0.4], RED_LAMP);
  welder.railing([[right - 1.4, height, front - 0.3], [-3, height, front - 0.3]], GREEN);
}

// Round dark dishes that hang in a row from a bar.
function buildDishes(welder, places) {
  const { detail } = welder;
  for (const [x, y, z] of places) {
    welder.pipe([[x, y, z], [x, y - 0.8, z]], 0.12, DARK, 6);
    welder.turned([x, y - 0.8, z], [0.24, -0.9, 0.36], [[0, 0.16], [0.3, 0.5], [0.5, 1.16], [0.62, 1.3], [0.66, 1.26], [0.5, 0.9], [0.4, 0.04]], [10, 16, 26][detail], GREY);
  }
}

// Over the gap: the bar with dishes, the dark bridge, and the low walkway.
export function buildGap(welder) {
  const { detail } = welder;
  const [left, right, front, back, height] = DECKS.dishes.box;
  const middle = (front + back) / 2;
  buildDeck(welder, DECKS.dishes);
  welder.truss([right + 5, height - 0.8, middle], [left - 5, height - 0.8, middle], { wide: 2.4, high: 1.2, bay: [4, 2.6, 1.9][detail], thick: 0.2, strut: 0.13, look: GREEN });
  buildDishes(welder, [[-10, height - 1.4, front], [-7, height - 1.4, front], [-4, height - 1.4, front], [-8.6, height - 1.4, back], [-5.6, height - 1.4, back]]);
  welder.railing([[left, height, front - 0.1], [-4, height, front - 0.1]], GREEN);
  const [darkLeft, darkRight, darkFront, darkBack, darkHeight] = DECKS.black.box;
  buildDeck(welder, DECKS.black);
  for (const z of [darkFront, darkBack]) {
    welder.truss([darkRight, darkHeight - 1, z], [darkLeft, darkHeight - 1, z], { wide: 0.4, high: 1.4, bay: [4, 2.8, 2.2][detail], thick: 0.22, strut: 0.16, look: DARK, sides: "left right" });
  }
  for (const x of [darkLeft + 0.3, darkRight - 0.3]) {
    welder.bar([x, darkHeight - 1.6, darkFront], [x + 4, 13, darkFront + 9], 0.3, 0.4, DARK);
    welder.bar([x, darkHeight - 1.6, darkBack], [x + 4, 13, darkBack - 9], 0.3, 0.4, DARK);
  }
  welder.railing([[darkRight, darkHeight, darkBack + 0.1], [-1, darkHeight, darkBack + 0.1]], DARK);
  // The low walkway, held by long rods from the roof.
  const [lowLeft, lowRight, lowFront, lowBack, low] = DECKS.low.box;
  const x = (lowLeft + lowRight) / 2;
  buildBeam(welder, [x, low, lowFront], [x, low, lowBack], lowRight - lowLeft, { look: LIGHT });
  for (const z of [-114, -121, -128]) {
    welder.pipe([[lowLeft, low, z], [lowLeft - 3, 11, z + 2]], 0.09, FRAME, 5);
    welder.pipe([[lowRight, low, z], [lowRight + 3, 13, z + 2]], 0.09, FRAME, 5);
  }
  welder.box([x, low + 0.3, lowFront], [1.2, 0.2, 0.2], RED_LAMP);
  // A mast on each side with thick cables between, so that the gap is not bare.
  buildMast(welder, -18.6, -97, 13, -34, { wide: 2.4 });
  buildMast(welder, 11, -98, 16, -26, { wide: 2, hasNet: false });
  buildMast(welder, -20, -118, 15, -30, { wide: 2, hasNet: false });
  for (const [from, to, sag] of [[[-18.6, 5, -97], [-20, 4, -118], 2], [[-18, 1, -97], [-17, -2, -136], 4], [[11, 3, -98], [6, 1, -136], 2.6]]) {
    buildCable(welder, from, to, sag, 0.07);
  }
  // Pipes and a duct along the pale hull above.
  for (const [pipeX, y, radius] of [[4, 10.6, 0.4], [6, 11.2, 0.26], [-4, 10, 0.3]]) {
    welder.pipe([[pipeX, y, -98], [pipeX, y, -128]], radius, GREY, 6 + detail * 3);
  }
}

// The second one, on a dark rounded body.
export function buildSecondDeck(welder) {
  const { detail } = welder;
  const sides = [12, 24, 40][detail];
  const [left, right, front, back, height] = DECKS.second.box;
  buildPlates(welder, DECKS.second.box, 3.4);
  const body = [[right, -0.5], [left + 1.4, -0.5], [left + 1, -1.2], [left + 2.2, -5.4], [left + 4.4, -7.4], [2, -8.4], [right, -8.2]];
  const rows = [[front - 0.4, 0.9], [front - 2.4, 1], [back + 2.4, 1], [back + 0.4, 0.9]].map(([z, share]) => {
    return body.map(([x, y]) => {
      return [right + (x - right) * share, height - 4 + (y + 4) * share, z];
    });
  });
  const dark = { colour: [0.13, 0.14, 0.16], kind: KINDS.hull, open: 1 };
  welder.skin(rows, dark, { isRound: true, sharp: 0.7 });
  for (const row of [rows[0], rows[rows.length - 1]]) {
    welder.skin([row, row.map(([, , z]) => {
      return [-4, height - 4, z];
    })], dark, {
      isRound: true,
      sheetAt([x, y]) {
        return [x, y];
      },
    });
  }
  for (let z = front - 5; z > back + 3; z -= 7) {
    welder.box([left + 1.4, height - 3, z], [0.9, 0.5, 4], GREY);
    welder.pipe([[left + 2.6, height - 6, z], [left - 1, height - 4.6, z - 1], [left - 1, height - 0.7, z - 1]], 0.14, FRAME, 6 + detail);
  }
  welder.box([-6, height - 6.4, front + 0.2], [3, 0.3, 0.5], RED_LAMP);
  // Two tanks that stand as high as a house, with collars of net and ladders.
  for (const [x, z] of [[-8.6, -141.4], [-0.6, -141.4]]) {
    welder.turned([x, height, z], [0, 1, 0], [[0, 2], [0.3, 2.1], [0.6, 1.7], [5.6, 1.7], [5.9, 1.5], [6.3, 0.9], [6.4, 0.1]], sides, LIGHT);
    for (const y of [1.6, 3.4]) {
      welder.turned([x, height + y, z], [0, 1, 0], [[0, 1.76], [0.16, 1.76]], sides, GREEN);
    }
    buildRingWalk(welder, [x, z], 2.8, height + 5, 1.7, GREEN);
    buildLadder(welder, [x, height, z + 1.95], 5, [0, 0, 1], GREEN);
    welder.pipe([[x, height + 6.2, z], [x, 8.4, z]], 0.4, GREEN, 8 + detail * 3);
    welder.pipe([[x + 1.8, height + 0.6, z], [x + 2.8, height + 0.6, z - 1], [x + 2.8, height + 0.4, z - 3]], 0.16, FRAME, 6 + detail);
  }
  // The pillar between them that carries the roof: a hatch, ribs, a lamp.
  welder.box([-4.6, height + 6, -146.6], [4.8, 12.4, 5], PLATE);
  for (const x of [-7.1, -2.1]) {
    welder.box([x, height + 6, -144.2], [0.5, 12.4, 0.6], GREEN);
  }
  welder.box([-4.6, height + 1.8, -144], [2.4, 3.2, 0.3], DARK);
  welder.box([-4.6, height + 3.7, -143.94], [1.8, 0.16, 0.24], lampLook([0.6, 1, 0.85], 0.9));
  welder.box([-4.6, height + 6, -144], [3.4, 1, 0.3], GREY);
  for (const y of [height + 8, height + 10]) {
    welder.box([-4.6, y, -146.6], [5.4, 0.4, 5.6], GREEN);
  }
  buildClutter(welder, 16, 37, (along, up) => {
    return [-6.4 + along * 3.6, height + 4.6 + up * 5, -144.04];
  }, "z", [GREY, DARK, GREEN]);
  // White lines on the plates, worn by many boots.
  const line = (x, z, wide, long) => {
    welder.box([x, height + 0.03, z], [wide, 0.03, long], PAINT, "bottom");
  };
  for (const [middleX, middleZ, wide, long] of [[-4, -154.6, 9, 7], [0.4, -166, 6, 6]]) {
    line(middleX - wide / 2, middleZ, 0.16, long);
    line(middleX + wide / 2, middleZ, 0.16, long);
    line(middleX, middleZ - long / 2, wide, 0.16);
    line(middleX, middleZ + long / 2, wide, 0.16);
  }
  // The teal wall at the right: its panels, a slanting brown stripe, the star of
  // the house that built it, and arrows on a brown field.
  const wall = 5.86;
  for (const [z, long] of [[-140.4, 7], [-149.4, 10], [-160.4, 11], [-169.6, 6.6]]) {
    welder.box([wall, height + 4.6, z], [0.4, 8.6, long], { ...WHITE, colour: [0.5, 0.56, 0.56] }, "right");
  }
  const flat = (corners, look) => {
    welder.quad(...corners.map(([z, y]) => {
      return [wall - 0.24, height + y, z];
    }), look);
  };
  flat([[-154.9, 1], [-165.8, 2.6], [-165.8, 3.5], [-154.9, 1.9]], BROWN);
  flat([[-144.5, 0.6], [-154.3, 1], [-154.3, 1.9], [-144.5, 1.5]], BROWN);
  flat([[-157, 5], [-161.6, 5], [-161.6, 6.4], [-157, 6.4]], BROWN);
  for (const z of [-157.8, -159, -160.2]) {
    welder.quad([wall - 0.28, height + 5.2, z], [wall - 0.28, height + 5.7, z - 0.6], [wall - 0.28, height + 5.7, z - 0.95], [wall - 0.28, height + 5.2, z - 0.35], PAINT);
    welder.quad([wall - 0.28, height + 6.2, z], [wall - 0.28, height + 5.7, z - 0.6], [wall - 0.28, height + 5.7, z - 0.95], [wall - 0.28, height + 6.2, z - 0.35], PAINT);
  }
  const star = [[0, 1.9], [0.34, 0.34], [1.5, 0], [0.34, -0.34], [0, -1.9], [-0.34, -0.34], [-1.5, 0], [-0.34, 0.34]];
  star.forEach(([aside, up], index) => {
    const [nextAside, nextUp] = star[(index + 1) % star.length];
    const at = (one, two) => {
      return [wall - 0.24, height + 5.6 + two, -149.4 - one];
    };
    welder.quad(at(0, 0), at(aside, up), at((aside + nextAside) / 2, (up + nextUp) / 2), at(nextAside, nextUp), BROWN);
  });
  buildRoofWork(welder, -134, -172);
  for (const [x, z] of [[-10.6, -138], [0.6, -152], [-10.6, -160], [-1, -168]]) {
    buildRoofLamp(welder, x, 7.4, z, 2, 1);
  }
  for (const z of [-137, -151, -164]) {
    welder.truss([5.4, 6.8, z], [-15.6, 6.8, z], { wide: 0.6, high: 1.4, bay: [5, 3.4, 3.4][detail], thick: 0.24, strut: 0.18, look: PAINT, sides: "left right" });
  }
  buildTowers(welder, -19.6, [-146, -155, -165], height);
  buildTank(welder, [2.6, height + 1.2, -156], [0, 0, 1], 1.1, 4.4);
  for (const [x, z] of [[3.4, -162], [-11.6, -150], [-11.4, -169.4]]) {
    buildCrate(welder, x, height, z, 1.6, 1.2);
  }
  welder.box([left + 0.2, height + 0.2, back + 0.3], [0.4, 0.24, 0.4], RED_LAMP);
  welder.box([left + 0.2, height + 0.2, front - 0.3], [0.4, 0.24, 0.4], RED_LAMP);
}

// A long wing of the station on the far side of the decks, pale and ribbed, with a
// red line along it. One sees it above the edge of the roof.
export function buildSideHull(welder) {
  const { detail } = welder;
  const outline = [[-27, 17], [-30, 14], [-58, 19], [-63, 23], [-58, 31], [-31, 28]];
  const rows = [[-40, 0.7], [-46, 1], [-100, 1], [-166, 1], [-174, 0.7]].map(([z, share]) => {
    return outline.map(([x, y]) => {
      return [-44 + (x + 44) * share, 22 + (y - 22) * share, z];
    });
  });
  welder.skin(rows, { ...WHITE, colour: [0.4, 0.4, 0.46] }, { isRound: true, sharp: 0.8 });
  for (const row of [rows[0], rows[rows.length - 1]]) {
    welder.skin([row, row.map(([, , z]) => {
      return [-44, 22, z];
    })], GREY, {
      isRound: true,
      sheetAt([x, y]) {
        return [x, y];
      },
    });
  }
  for (let z = -46; z > -160; z -= 20) {
    for (const side of [2, 3, 4, 5]) {
      plateEdge(welder, outline[side], outline[(side + 1) % outline.length], { front: z, back: z - 20, rim: 1 });
    }
  }
  // The red line, ribs under it, and little boxes.
  welder.bar([-36, 14.92, -47], [-36, 14.92, -165], 0.5, 0.3, { colour: [0.62, 0.14, 0.12], kind: KINDS.steel, open: 1 }, { hasEnds: true });
  for (let z = -52; z > -164; z -= [18, 9, 6][detail]) {
    welder.bar([-30.6, 13.9, z], [-57, 18.6, z], 0.5, 0.5, GREY, { hasEnds: true });
    welder.box([-44, 16, z - 2.4], [5, 0.8, 1.6], DARK);
  }
  // Girders tie it to the hull over the way.
  for (const z of [-56, -90, -128, -160]) {
    welder.truss([-10, 13.6, z], [-29, 17, z], { wide: 1.4, high: 1.4, bay: [6, 3, 2][detail], thick: 0.2, strut: 0.12, look: FRAME });
    welder.pipe([[-10, 15.4, z - 2], [-29, 19, z - 2]], 0.3, RUST, 6 + detail * 2);
  }
}

// The deck with the wall marked 68: grids on a rounded white body, a wall with a
// hatch behind it, lamps and girders above.
function buildMaintenance(welder) {
  const { detail } = welder;
  // It is measured as if its front lay at z = 2 (see buildBroad).
  const [left, right, , , height] = DECKS.broad.box;
  const front = 2;
  const back = -34;
  const middleZ = (front + back) / 2;
  // The body under the deck, round at its lower edges.
  const profile = [
    [6.4, -0.5], [left - right + 6, -0.5], [left - right + 5.2, -1.2], [left - right + 5.6, -6.2], [left - right + 6.6, -8.4], [left - right + 9, -9.8], [2, -10.6], [6.4, -10],
  ].map(([x, y]) => {
    return [x, height + y];
  });
  const rows = [[front - 0.4, 0.94], [front - 1.4, 1], [middleZ + 6, 1.02], [middleZ - 6, 1.02], [back + 1.4, 1], [back + 0.4, 0.94]].map(([z, share]) => {
    return profile.map(([x, y]) => {
      return [6 + (x - 6) * share, height - 5 + (y - height + 5) * share, z];
    });
  });
  welder.skin(rows, WHITE, { isRound: true, sharp: 0.55 });
  for (const row of [rows[0], rows[rows.length - 1]]) {
    welder.skin([row, row.map(([x, y, z]) => {
      return [6 + (x - 6) * 0.04, height - 5 + (y - height + 5) * 0.04, z];
    })], WHITE, {
      isRound: true,
      sheetAt([x, y]) {
        return [x, y];
      },
    });
  }
  const face = left - right + 4.62;
  // Dark slits in a row, long vents along the bottom, and little girders that
  // jut out and end in the air.
  for (let z = front - 3; z > back + 2; z -= 2.6) {
    welder.box([face + 0.1, height - 3, z], [0.7, 0.34, 1.4], DARK);
  }
  for (let z = front - 5.5; z > back + 3; z -= 8.6) {
    welder.turned([face + 1.7, height - 8.9, z + 3.6], [0, 0, -1], [[0, 0.5], [7.4, 0.5]], 8, DARK);
  }
  for (const [z, y, long] of [[-4, -4.4, 7], [-21, -4.8, 8.5], [-31, -4.2, 6]]) {
    welder.truss([face + 1, height + y, z], [face - long, height + y - 0.9, z + 1.6], { wide: 1.3, high: 0.9, bay: 1.3, thick: 0.14, strut: 0.08, look: DARK });
  }
  // Slanting stays under the rim of the deck.
  for (let z = front - 1.5; z > back; z -= 4) {
    welder.bar([left + 0.1, height - 0.3, z], [face + 0.2, height - 2.2, z], 0.18, 0.18, GREEN);
  }
  // The wall behind the deck: a tall panel with its hatch, dark posts beside it.
  const wall = 6;
  welder.box([wall - 0.2, height + 5.8, middleZ], [0.7, 11.8, 9.4], LIGHT, "right");
  for (const side of [-1, 1]) {
    welder.box([wall - 0.7, height + 5.8, middleZ + side * 5.4], [1.5, 11.8, 1.5], DARK);
    for (const y of [3.4, 7.2]) {
      welder.box([wall - 1.48, height + y, middleZ + side * 5.4], [0.05, 0.16, 1.5], HAZARD);
    }
  }
  for (const y of [3.4, 7.2]) {
    welder.truss([wall - 0.95, height + y, middleZ - 4.7], [wall - 0.95, height + y, middleZ + 4.7], { wide: 0.6, high: 0.5, bay: 0.7, thick: 0.1, strut: 0.06, look: LIGHT });
  }
  for (const z of [-2.3, 0.2, 2.6]) {
    welder.box([wall - 0.56, height + 8.2, middleZ + z], [0.08, 3.4, 0.05], DARK);
    welder.box([wall - 0.56, height + 5.2, middleZ + z], [0.08, 3, 0.05], DARK);
  }
  const sides = [12, 20, 32][detail];
  welder.box([wall - 0.6, height + 1.5, middleZ], [0.2, 2.1, 5], GREY);
  welder.turned([wall - 0.66, height + 1.5, middleZ], [-1, 0, 0], [[0, 1.1], [0.14, 1.06], [0.16, 0.78], [0.05, 0.74], [0.05, 0.4], [0.2, 0.36], [0.22, 0.01]], sides, LIGHT, { sheetAt: sideways });
  buildNumber(welder, wall - 0.58, height + 0.5, middleZ + 3.6);
  // White panels with nets left and right of it.
  for (const [z, long] of [[-3.4, 9], [-29.6, 8]]) {
    welder.box([wall - 0.05, height + 5.5, z], [0.5, 7, long], WHITE, "right");
    welder.box([wall - 0.34, height + 7.6, z], [0.1, 2, long - 1.4], { colour: [0.12, 0.13, 0.15], kind: KINDS.ribs, open: 1 });
    welder.bar([wall - 0.4, height + 5.2, z - long / 2], [wall - 0.4, height + 5.2, z + long / 2], 0.3, 0.34, WHITE);
    welder.bar([wall - 0.4, height + 4.5, z - long / 2], [wall - 0.4, height + 4.5, z + long / 2], 0.3, 0.34, WHITE);
  }
  // Cable drums and racks that stand along the wall.
  welder.turned([3.4, height + 1.25, -24], [-1, 0, 0], [[0, 0.1], [0, 1.2], [0.24, 1.25], [0.3, 0.84], [1, 0.84], [1.06, 1.25], [1.3, 1.2], [1.34, 0.5], [1.6, 0.4], [1.7, 0.05]], sides, GREY);
  for (let index = 0; index < 3; index += 1) {
    welder.turned([4.6, height, -27 + index * 0.78], [0, 1, 0], [[0, 0.3], [0.1, 0.34], [2.2, 0.34], [2.5, 0.2], [2.7, 0.08]], [6, 10, 14][detail], LIGHT);
  }
  welder.box([4.8, height + 1.1, -26.2], [0.2, 2.4, 2.8], DARK);
  // Bright girders under the roof, with lamps of square cells between them.
  for (const [x, z] of [[-9.6, -4.6], [-0.8, -9.6], [-9.6, -16.4], [-0.8, -22.4], [-9.6, -28.4]]) {
    buildRoofLamp(welder, x, 7, z, 2, 1);
  }
  for (const z of [-1, -13, -26]) {
    welder.truss([5.4, 6.4, z], [-14.8, 6.4, z], { wide: 0.6, high: 1.5, bay: [5, 3.4, 3.4][detail], thick: 0.26, strut: 0.2, look: PAINT, sides: "left right" });
  }
  for (const x of [-14.2, -5.2, 3.6]) {
    welder.truss([x, 7.4, 3], [x, 7.4, -35], { wide: 0.7, high: 1.6, bay: [6, 3.2, 2.2][detail], thick: 0.2, strut: 0.12, look: GREEN });
  }
  // The roof goes on above the open side of the deck.
  welder.skin([[4, 9.5], [-36, 9.5]].map(([z, y]) => {
    return [[-9.4, y - 0.4, z], [-15.6, y - 0.2, z], [-16.4, y + 0.6, z], [-15.8, y + 1.7, z], [-10.4, y + 3.2, z]];
  }), { ...RIBS, open: 0.8 }, { sharp: 0.8 });
  for (const z of [4, -36]) {
    welder.quad([-9.4, 9.1, z], [-15.6, 9.3, z], [-15.8, 11.2, z], [-10.4, 12.7, z], GREY);
  }
  // A crane hook on its cable, before the wall.
  welder.pipe([[-12.4, 9, -20], [-12.4, 1.6, -20]], 0.05, DARK, 5);
  welder.box([-12.4, 1.4, -20], [0.5, 0.6, 0.4], HAZARD);
  welder.pipe([[-12.4, 1.1, -20], [-12.4, 0.6, -20], [-12.1, 0.4, -20], [-11.9, 0.7, -20]], 0.06, FRAME, 6);
}

// "68", as it stands on the wall, from little bars.
function buildNumber(welder, x, y, z) {
  const ink = { colour: [0.02, 0.022, 0.03], kind: KINDS.steel, open: 1 };
  const glyphs = [["top", "left", "lowLeft", "lowRight", "middle", "bottom"], ["top", "left", "right", "lowLeft", "lowRight", "middle", "bottom"]];
  const strokes = {
    top: [0, 0.6, 0.34, 0.09], middle: [0, 0.3, 0.34, 0.09], bottom: [0, 0, 0.34, 0.09],
    left: [0.15, 0.45, 0.09, 0.36], right: [-0.15, 0.45, 0.09, 0.36], lowLeft: [0.15, 0.15, 0.09, 0.36], lowRight: [-0.15, 0.15, 0.09, 0.36],
  };
  glyphs.forEach((names, index) => {
    for (const name of names) {
      const [aside, up, wide, high] = strokes[name];
      // One looks along +x at this wall, so the next figure stands at a bigger z.
      welder.box([x - 0.02, y + up * 1.7, z + (index * 0.56 - 0.28 - aside) * 1.7], [0.06, high * 1.7, wide * 1.7], ink);
    }
  });
}
