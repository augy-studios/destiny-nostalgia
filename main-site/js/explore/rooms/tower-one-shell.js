// Explore: what holds the Tower of the first Destiny up, seen from outside: the thick
// round edge under the plaza, the backs and roofs of the buildings, the docks that
// stick out over the City, the curved pillar, and the gigantic ribbed wall below.
import { CULT, HANGAR, HALL, LEVELS, LOUNGE, RAIL, RIGHT_LINE, arcAt, alongLine } from "./tower-one-plan.js";
import { flatRing, floorOf, look, roundWall, slab, tube } from "./tower-one-parts.js";
import { add, chanceAt } from "./spacewalk-welder.js";

const DIM = look("stone", [0.44, 0.41, 0.4]);
const HULL = look("stone", [0.38, 0.37, 0.41]);
const STEEL = look("steel", [0.3, 0.31, 0.36]);

// The underside of the plaza and of the deck over the Hall.
export function buildUnderside(w) {
  const parts = [14, 20, 28][w.detail];
  const rim = [];
  for (let index = 0; index <= parts; index += 1) {
    const x = -38 + (76 * index) / parts;
    rim.push([x, arcAt(RAIL.z, RAIL.radius, x, 1)]);
  }
  // From the rail down and back in, in three broad steps.
  const profile = [[0.1, -1.3], [0.7, -1.7], [0.4, -4.2], [-5, -6.4], [-5.4, -8.6], [-15, -11.4], [-16, -14.5], [-26, -18]];
  w.skin(profile.map(([out, y]) => {
    return rim.map(([x, z]) => {
      const share = 1 + out / RAIL.radius;
      const narrow = 1 + Math.min(out, 0) / 60;
      return [x * narrow, y, RAIL.z + (z - RAIL.z) * share];
    });
  }), HULL);
  for (let index = 0; index <= parts; index += 2) {
    const [x, z] = rim[index];
    w.bar([x, -2, z + 0.6], [x * 0.9, -7.4, z - 6], 0.5, 0.9, STEEL);
  }
  // The sides of the plaza under the buildings, and the long keel under the Hall.
  for (const side of [-1, 1]) {
    w.skin([[-0.3, 46, 40], [-4, 46, 37], [-9, 40, 30], [-18, 26, 18]].map(([y, x]) => {
      return [30, 10, -10, -28].map((z) => {
        return [side * (x + (z - 1) * -0.06), y, z * (1 + y * 0.012)];
      });
    }), HULL);
  }
  const half = HALL.side + 1.4;
  w.skin([[0.3, half + 6], [-1.6, half + 4], [-7.6, half], [-9.8, half - 2], [-13, 6]].map(([y, wide]) => {
    return [[-wide, -29], [-wide, HALL.back + 2.4], [wide, HALL.back + 2.4], [wide, -29]].map(([x, z]) => {
      return [x, y, z];
    });
  }), HULL);
  slab(w, -6, 6, HALL.back + 2.4, -29, -13, HULL);
  for (let z = -34; z > HALL.back; z -= 9) {
    for (const side of [-1, 1]) {
      w.bar([side * (half + 5), -0.6, z], [side * 5, -15.6, z + 3], 0.8, 1.4, STEEL, { up: [0, 0, 1] });
    }
  }
  // The arms that carry the two wings of the Walk.
  for (const side of [-1, 1]) {
    w.skin([[0.3, 20, 35.4, -73.4, -52.6], [-2.4, 20, 35, -73, -53], [-9, 15, 22, -68, -58]].map(([y, inner, outer, back, front]) => {
      return [[inner, front], [outer, front], [outer, back], [inner, back]].map(([x, z]) => {
        return [side * x, y, z];
      });
    }), HULL);
  }
}

// The pillar, the ribbed block it stands on, and the docks.
export function buildPillar(w) {
  const flares = [];
  const white = look("stone", [0.66, 0.6, 0.55]);
  const sides = [22, 32, 44][w.detail];
  // The pillar isn't round: a long oval that spreads towards its foot.
  const oval = (y, wide, long, z) => {
    const line = [];
    for (let step = 0; step < sides; step += 1) {
      const angle = (step / sides) * Math.PI * 2;
      line.push([Math.cos(angle) * wide, y, z + Math.sin(angle) * long]);
    }
    return line;
  };
  w.skin([oval(-9, 27, 34, -28), oval(-13, 21, 30, -30), oval(-20, 17, 25, -31), oval(-30, 16, 23, -31), oval(-38, 18, 25, -31), oval(-46, 25, 33, -31), oval(-50, 34, 42, -31)], white, { isRound: true, sharp: 0.4 });
  // Two tall columns side by side on the City's side, from under the rail down past the
  // corner of the wall to the ground.
  const steel = look("stone", [0.36, 0.37, 0.41]);
  for (const side of [-1, 1]) {
    w.skin([[-4, 5, 12], [-50, 5.4, 27], [-160, 6.4, 33], [LEVELS.ground, 8, 40]].map(([y, radius, z]) => {
      const ring = [];
      for (let step = 0; step < sides / 2; step += 1) {
        const angle = (step / (sides / 2)) * Math.PI * 2;
        ring.push([side * radius * 1.04 + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius]);
      }
      return ring;
    }), steel, { isRound: true, sharp: 0.05 });
  }

  // A third one stands before the back corner of the wall and reaches up to the spires.
  w.skin([[-7, 4.4, 20, -88], [-30, 4.6, 26, -112], [-54, 5, 31, -131], [-160, 6, 33, -135], [LEVELS.ground, 8, 35, -142]].map(([y, radius, x, z]) => {
    const ring = [];
    for (let step = 0; step < sides / 2; step += 1) {
      const angle = (step / (sides / 2)) * Math.PI * 2;
      ring.push([x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius]);
    }
    return ring;
  }), steel, { isRound: true, sharp: 0.05 });

  // The wall: broad faces that meet under the pillar, with ribs all the way down.
  const top = -50;
  const low = LEVELS.ground - 4;
  const block = [[-136, -62], [-126, -14], [0, 14], [126, -14], [136, -62], [30, -124], [-96, -100]];
  const grown = (scale, y) => {
    return block.map(([x, z]) => {
      return [x * scale, y, -60 + (z + 60) * scale];
    });
  };
  const wall = look("stone", [0.27, 0.29, 0.33]);
  w.skin([grown(0.97, top), grown(1, top - 5), grown(1.02, top - 60), grown(1.07, low)], wall, { isRound: true });
  const roof = grown(0.97, top);
  for (let index = 1; index < roof.length - 1; index += 1) {
    w.quad(roof[0], roof[index], roof[index + 1], roof[index + 1], HULL, [roof[0], roof[index], roof[index + 1], roof[index + 1]].map((place) => {
      return [place[0], place[2]];
    }));
  }
  const upper = grown(1.004, top + 1);
  const lower = grown(1.076, low);
  const ribs = [14, 22, 30][w.detail];
  const shades = [[0.3, 0.32, 0.36], [0.35, 0.37, 0.4], [0.25, 0.27, 0.32], [0.39, 0.4, 0.42]];
  for (let index = 0; index < block.length; index += 1) {
    const next = (index + 1) % block.length;
    const along = (row, share) => {
      return row[index].map((value, axis) => {
        return value + (row[next][axis] - value) * share;
      });
    };
    for (let rib = 0; rib < ribs; rib += 1) {
      // Upright boards of all widths and shades, some of them deep in the shade.
      const share = (rib + 0.5) / ribs;
      const [from, to] = [along(upper, share), along(lower, share)];
      const kind = chanceAt(rib, index, 141);
      let deep = 1.2;
      if (kind > 0.8) {
        deep = 4.2;
      }
      w.bar(from, to, 2 + 4.6 * chanceAt(rib, index, 142), deep, look("stone", shades[Math.floor(kind * 4) % 4]), { up: [from[0], 0, from[2] + 60] });
      if (rib % 4 === 1) {
        // Lamps shine down the wall from its edge.
        flares.push([from[0] * 1.015, from[1] - 7, from[2] * 1.02, 9, 1, 0.95, 0.82, 0.3]);
      }
    }
    // A girder runs round the top, with struts.
    const [rise, count] = [[0, -5, 0], [10, 20, 30][w.detail]];
    w.bar(upper[index], upper[next], 5, 1.6, STEEL, { hasEnds: true });
    w.bar(add(along(grown(1.02, top), 0), rise), add(along(grown(1.02, top), 1), rise), 1.4, 1, STEEL, { hasEnds: true });
    for (let step = 0; step < count; step += 1) {
      const row = grown(1.02, top);
      w.bar(along(row, step / count), add(along(row, (step + 0.5) / count), rise), 0.8, 0.8, STEEL);
      w.bar(add(along(row, (step + 0.5) / count), rise), along(row, (step + 1) / count), 0.8, 0.8, STEEL);
    }
  }
  // What stands on top of the wall: low blocks, masts and lamps.
  for (let index = 0; index < 34 * (w.detail + 1); index += 1) {
    const x = (chanceAt(index, 1, 140) - 0.5) * 230;
    const z = -112 + chanceAt(index, 2, 140) * 116;
    if (Math.abs(x) / 140 + Math.abs(z + 52) / 100 > 0.86 || Math.hypot(x / 46, (z + 31) / 54) < 1) {
      continue;
    }
    const high = 1 + 4 * chanceAt(index, 3, 140) ** 2;
    w.box([x, top + high / 2, z], [8 + 18 * chanceAt(index, 4, 140), high, 6 + 14 * chanceAt(index, 5, 140)], [HULL, STEEL][index % 2], "bottom");
    if (index % 6 === 0) {
      w.bar([x, top + high, z], [x, top + high + 14, z], 0.4, 0.4, STEEL);
      flares.push([x, top + high + 14, z, 3, 1, 0.3, 0.2, -0.6]);
    }
  }

  // The docks: long tapering arms out over the City, with lamps along them.
  const arms = [[[-34, -9, 16], [-86, -12, 92]], [[34, -9, 16], [92, -13, 84]], [[-58, -8, -30], [-150, -12, -66]]];
  for (const [from, to] of arms) {
    const way = add(to, from, -1);
    const size = Math.hypot(way[0], way[2]);
    const across = [-way[2] / size, 0, way[0] / size];
    w.skin([[0, 7, 3.4], [0.3, 5.4, 2.6], [0.72, 4.2, 1.7], [0.94, 3, 1], [1, 1, 0.4]].map(([share, half, high]) => {
      const middle = add(from, way, share);
      return [add(middle, across, -half), add(add(middle, across, -half * 0.5), [0, -high, 0]), add(add(middle, across, half * 0.5), [0, -high, 0]), add(middle, across, half), add(add(middle, across, half * 0.7), [0, 0.7, 0]), add(add(middle, across, -half * 0.7), [0, 0.7, 0])];
    }), HULL, { isRound: true });
    for (let index = 1; index < 8; index += 1) {
      const spot = add(add(from, way, index / 8), [0, 0.9, 0]);
      for (const side of [-1, 1]) {
        const lamp = add(spot, across, side * (3.2 - index * 0.18));
        w.box(lamp, [0.4, 0.3, 0.4], look("lamp", [1, 0.8, 0.5], 0.8));
        flares.push([...lamp, 2, 1, 0.8, 0.5, 0.3]);
      }
      if (index % 3 === 0) {
        w.box(add(spot, [0, 0.6, 0]), [2.4, 1.8, 2.4], DIM, "bottom");
      }
    }
  }
  return flares;
}

// The backs and roofs of the Hangar and of Tower North.
export function buildBacks(w) {
  const flares = [];
  // The Hangar's hull, outside of the hall's own outline.
  const outline = [[59.6, -7], [59.6, 2.4], [65, 9.6], [71.4, 13.8], [92, 14.4], [108.6, 13.8], [115.8, 8.6], [119.4, -7.4], [104, -13.6], [74, -13.6]];
  const [front, back] = [HANGAR.front + 1.2, HANGAR.back - 1.2];
  const steps = 6;
  const open = [-13.4, -49.4];
  for (let side = 0; side < outline.length; side += 1) {
    const [x, y] = outline[side];
    const [nextX, nextY] = outline[(side + 1) % outline.length];
    let cuts = [[front, back]];
    if (side === 5 || side === 6) {
      cuts = [[front, open[0]], [open[1], back]];
    }
    if (side === 0) {
      cuts = [[front, -21.4], [-28.4, HANGAR.nookFront + 0.4], [HANGAR.nookBack - 0.4, back]];
    }
    for (const [from, to] of cuts) {
      w.quad([x, y, from], [x, y, to], [nextX, nextY, to], [nextX, nextY, from], HULL);
    }
  }
  for (const z of [front, back]) {
    const middle = [90, 0, z];
    for (let side = 0; side < outline.length; side += 1) {
      const [x, y] = outline[side];
      const [nextX, nextY] = outline[(side + 1) % outline.length];
      const places = [middle, [x, y, z], [nextX, nextY, z], [nextX, nextY, z]];
      w.quad(...places, HULL, places.map((place) => {
        return [place[0], place[1]];
      }));
    }
  }
  for (let index = 0; index <= steps; index += 1) {
    const z = front + ((back - front) * index) / steps;
    for (let side = 1; side < 5; side += 1) {
      w.bar([outline[side][0], outline[side][1] + 0.3, z], [outline[side + 1][0], outline[side + 1][1] + 0.3, z], 1.4, 0.9, STEEL, { up: [0, 0, 1] });
    }
  }
  w.box([57, -2, (HANGAR.nookFront + HANGAR.nookBack) / 2], [8.6, 8.4, 16.4], HULL, "right");
  for (const [x, z, high] of [[74, -30, 3], [88, -64, 4.4], [100, -40, 2.4], [80, -84, 3.4]]) {
    w.box([x, 14 + high / 2, z], [7, high, 9], DIM, "bottom");
    w.bar([x + 2, 14 + high, z], [x + 2, 24 + high, z], 0.2, 0.2, STEEL);
    flares.push([x + 2, 24 + high, z, 2, 1, 0.3, 0.2, -0.7]);
  }
  // The struts from the hull to the pillar.
  for (const z of [-20, -46, -70]) {
    w.bar([72, -12.6, z], [15, -29, -31 + (z + 45) * 0.4], 3, 4.4, STEEL);
  }
  flares.push([CULT.left, 15, CULT.back - 1.4, 4, 1, 0.9, 0.7, 0.3]);
  // Rows of lit windows and girders on its back and along its foot.
  for (let index = 0; index < 9; index += 1) {
    const x = 68 + index * 5.4;
    w.bar([x - 2.7, -8, back - 0.4], [x - 2.7, 12, back - 0.4], 0.7, 0.7, STEEL, { up: [0, 0, 1] });
    for (const level of [-3.4, 3.2]) {
      if ((index + Math.round(level)) % 3 !== 0) {
        w.box([x, level, back - 0.1], [3, 0.7, 0.3], look("lamp", [1, 0.8, 0.52], 0.5));
      }
    }
  }
  for (const level of [-6, 0, 6.6]) {
    w.bar([64, level, back - 0.5], [114, level, back - 0.5], 0.8, 0.5, STEEL, { hasEnds: true });
  }
  for (let index = 0; index < 7; index += 1) {
    w.box([112, -10.4, -12 - index * 12], [0.5, 0.6, 5], look("lamp", [0.6, 0.76, 1], 0.5));
  }

  // Between the right building's face and the Hangar: a roof and the wall to the City.
  const edge = [0, 0.25, 0.5, 0.75, 1].map((share) => {
    return alongLine(RIGHT_LINE, share);
  }).map(([x, z]) => {
    return [x + 3.9, z];
  });
  const rows = edge.slice().reverse();
  for (let index = 0; index < rows.length - 1; index += 1) {
    const [one, two] = [rows[index], rows[index + 1]];
    w.quad([one[0], 13.19, one[1]], [62, 13.19, one[1]], [62, 13.19, two[1]], [two[0], 13.19, two[1]], look("lawn", [0.3, 0.31, 0.15]));
  }
  const [cornerX, cornerZ] = edge[0];
  w.quad([cornerX - 4, -9, cornerZ], [62, -9, cornerZ - 8], [62, 13.1, cornerZ - 8], [cornerX, 13.1, cornerZ], HULL);
  w.quad([62, -9, cornerZ - 8], [62, -9, front], [62, 13.1, front], [62, 13.1, cornerZ - 8], HULL);
  const [endX, endZ] = edge[4];
  w.quad([endX - 4, -9, endZ], [60, -9, endZ - 6], [60, 13.1, endZ - 6], [endX, 13.1, endZ], HULL);
  w.quad([endX, 13.1, endZ], [62, 13.1, endZ], [60, 13.1, endZ - 6], [60, 13.1, endZ - 6], HULL);
  w.quad([33, -9, 20], [62, -9, 12], [60, -9, -31], [30, -9, -26], HULL);

  // Tower North's underside: a thick plate, struts, and lamps under its rim.
  const under = LEVELS.north - 1.4;
  const north = [[-68, 12], [-68, -36], [-45, -36], [-45, 12]];
  w.skin([[under + 0.4, 1], [under - 2, 0.96], [under - 5, 0.7]].map(([y, scale]) => {
    return north.map(([x, z]) => {
      return [-56 + (x + 56) * scale, y, -12 + (z + 12) * scale];
    });
  }), HULL, { isRound: true });
  slab(w, -64, -49, -28, 4, under - 5, HULL);
  w.quad([LOUNGE.left - 0.1, 0.9, -35], [LOUNGE.left - 0.1, 0.9, -20.6], [LOUNGE.left - 0.1, 6.8, -20.6], [LOUNGE.left - 0.1, 6.8, -35], DIM);
  w.quad([-67, 0.9, -35.1], [-46, 0.9, -35.1], [-46, 6.8, -35.1], [-67, 6.8, -35.1], DIM);
  w.quad([-45.9, 0.9, -35], [-45.9, 0.9, -20.4], [-45.9, 6.8, -20.4], [-45.9, 6.8, -35], DIM);
  w.bar([-88, -9, -4], [-16, -30, -31], 6, 7, HULL);
  w.bar([-66, -4, -20], [-14, -32, -36], 3, 4, STEEL);
  for (let index = 0; index < 5; index += 1) {
    flares.push(tube(w, [-68.2, under, 8 - index * 9], [-68.2, under, 6 - index * 9], [1, 0.86, 0.66], 0.7, 0.3));
    // Two rows of cold windows in the plate below.
    for (const drop of [1, 2.2]) {
      w.box([-68, under - drop, 5 - index * 8], [0.3, 0.6, 5], look("lamp", [0.55, 0.72, 1], 0.42));
    }
    flares.push([-68.6, under - 1.6, 5 - index * 8, 5, 0.4, 0.6, 1, 0.16]);
  }
  return flares;
}

// A thin veil of mist over the foot of the wall is painted by the far shader; here is
// only the round pad that the smaller ships use, under Tower North.
export function buildPad(w) {
  flatRing(w, [-104, -9.4, 34], 0.02, 11, 0, Math.PI * 2, 32, look("deck", [0.44, 0.45, 0.5]));
  roundWall(w, [-104, 34], [[11, -9.4], [11.6, -9.6], [11, -11], [3, -13]], 0, Math.PI * 2, 32, HULL);
  w.bar([-97, -11, 28], [-62, -8, -4], 2.4, 1.6, STEEL);
  floorOf(w, [[-97, 26, 29], [-64, -2, 1]], -8.6, look("deck", [0.44, 0.45, 0.5]));
}
