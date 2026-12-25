// Explore: Tower North in the Tower of the first Destiny: the dark round building at
// the left of the plaza, New Monarchy's red lounge, the Outfitter's room, the curved
// gallery over the mountains, and the Speaker's observatory with its turning rings.
import { CLOTHS, GALLERY, LEFT_DOOR, LEFT_LINE, LEVELS, LOBBY, LOUNGE, OBSERVATORY, alongLine } from "./tower-one-plan.js";
import { PAINTS, crate, fern, flatRing, ivy, look, rack, roundWall, sign, signAt, slab, stairs, table, tube } from "./tower-one-parts.js";
import { add, chanceAt } from "./spacewalk-welder.js";

const IN = 0.08;
const PLUM = look("stone", [0.48, 0.38, 0.38], IN);
const REDS = look("cloth", [0.24, 0.045, 0.045], IN);
const TILES = look("mosaic", [0.4, 0.3, 0.2], IN);
const DARK = look("steel", [0.26, 0.25, 0.29], IN);
const CRATE = look("wood", [0.42, 0.32, 0.22], IN);
const PLATE = look("steel", [0.34, 0.31, 0.28], IN);
const IVY = look("leaf", [0.21, 0.25, 0.11]);
// The round front of the building.
const FRONT = { x: -54, z: 6, wall: 10.6, roof: 16 };

// The building from outside.
export function buildLeftFront(w) {
  const flares = [];
  const dim = PAINTS.dim();
  const steel = PAINTS.dark();
  const blue = look("steel", [0.36, 0.38, 0.5]);
  const glass = look("glass", [0.26, 0.34, 0.36]);
  const middle = [FRONT.x, FRONT.z];
  // Two wide round decks with thin edges, and the wall between them.
  roundWall(w, middle, [[2, 6.1], [FRONT.wall, 6.1], [FRONT.roof - 0.4, 6.5], [FRONT.roof, 6.75], [FRONT.roof - 0.3, 7], [FRONT.wall - 1, 7.9], [2, 8]], 0, Math.PI * 2, [28, 40, 56][w.detail], blue);
  roundWall(w, middle, [[FRONT.wall - 0.4, LEVELS.door], [FRONT.wall + 3.4, LEVELS.door - 0.02], [FRONT.wall + 3.7, LEVELS.door - 0.25], [FRONT.wall + 3.2, LEVELS.door - 0.6], [6, -3.4]], 0.42, Math.PI * 1.1, 28, blue);
  roundWall(w, middle, [[FRONT.wall + 0.5, LEVELS.door + 0.01], [FRONT.wall - 1.6, LEVELS.door + 0.01]], -0.5, 0.5, 10, look("deck", [0.44, 0.45, 0.5], 0.6));
  const door = 0.36;
  const sides = 26;
  const span = Math.PI * 2 - door * 2;
  for (let index = 0; index < sides; index += 1) {
    const [one, two] = [index, index + 1].map((step) => {
      return door + (span * step) / sides;
    });
    // Beside the lounge the building runs on, so there is no wall.
    const between = (one + two) / 2;
    if (between > 2.55 && between < 4.45) {
      continue;
    }
    let paint = glass;
    if (index === 0 || index === sides - 1 || index % 5 === 3) {
      paint = dim;
    }
    roundWall(w, middle, [[FRONT.wall + 0.3, LEVELS.door - 0.6], [FRONT.wall, 6.2]], one, two, 1, paint);
    w.bar([FRONT.x + Math.cos(one) * (FRONT.wall + 0.3), LEVELS.door - 0.4, FRONT.z + Math.sin(one) * (FRONT.wall + 0.3)], [FRONT.x + Math.cos(one) * FRONT.wall, 6.2, FRONT.z + Math.sin(one) * FRONT.wall], 0.3, 0.3, steel);
  }
  const edge = [];
  for (let step = 0; step <= 16; step += 1) {
    const angle = 0.5 + (step / 16) * 2.7;
    edge.push([FRONT.x + Math.cos(angle) * (FRONT.wall + 3.3), LEVELS.door, FRONT.z + Math.sin(angle) * (FRONT.wall + 3.3)]);
  }
  w.railing(edge, PAINTS.black(), { step: 1.6, bars: 3 });
  // The steps up to the door, its frame and the sign beside it.
  stairs(w, [-37.6, 0, LEFT_DOOR.z], [-42.6, LEVELS.door, LEFT_DOOR.z], 8.4, 10, PAINTS.paving(), PAINTS.stone());
  for (const side of [-1, 1]) {
    w.box([-40.4, 0.5, LEFT_DOOR.z + side * 4.9], [5.2, 1.6, 1.3], PAINTS.stone(), "bottom");
    w.bar([-43.3, LEVELS.door, LEFT_DOOR.z + side * 3.8], [-43.6, 6.2, LEFT_DOOR.z + side * 3.5], 0.7, 0.7, dim, { up: [0, 0, 1] });
  }
  const angle = -0.52;
  signAt(w, [FRONT.x + Math.cos(angle) * (FRONT.wall + 0.42), 3.7, FRONT.z + Math.sin(angle) * (FRONT.wall + 0.42)], [Math.cos(angle), Math.sin(angle)], 1.9, 1.9, "monarchy", [0.56, 0.53, 0.52]);
  flares.push(tube(w, [-43.6, 5.9, LEFT_DOOR.z - 1.4], [-43.6, 5.9, LEFT_DOOR.z + 1.4], [1, 0.74, 0.5], 0.8, 0.14));

  // The tall overgrown block above, with a small mast on it.
  roundWall(w, middle, [[9.4, 7.8], [8.6, 11], [9.2, 15.6], [8.2, 15.9], [0.1, 15.9]], 0.1, Math.PI * 1.3, [14, 18, 24][w.detail], dim);
  for (let index = 0; index < 9; index += 1) {
    const [one, two] = [index, index + 1].map((step) => {
      const turn = 0.1 + step * 0.42;
      return [FRONT.x + Math.cos(turn) * 9.25, 15.7, FRONT.z + Math.sin(turn) * 9.25];
    });
    const out = 0.3 + index * 0.42;
    ivy(w, one, two, 4.6, [Math.cos(out), 0, Math.sin(out)], IVY, 400 + index);
  }
  w.turned([-50, 15.9, 8], [0, 1, 0], [[0, 1.9], [1.2, 1.6], [1.2, 1.9], [1.6, 1.9], [1.6, 0.9], [3, 0.8], [3, 1.1], [3.3, 0.05]], 10, steel);
  w.bar([-50, 19, 8], [-50, 23.4, 8], 0.08, 0.08, steel);
  w.quad([-50, 22.3, 8], [-47.6, 22.1, 8.5], [-47.6, 22.7, 8.5], [-50, 23.2, 8], look("cloth", [0.3, 0.3, 0.34]));

  // The long curved wing from there to the back of the plaza: stone below, leaning
  // glass, and an open roof of girders.
  const parts = [14, 18, 24][w.detail];
  const lines = [];
  for (let index = 0; index <= parts; index += 1) {
    lines.push(alongLine(LEFT_LINE, 0.34 + (0.66 * index) / parts));
  }
  const inward = (index) => {
    const before = lines[Math.max(index - 1, 0)];
    const after = lines[Math.min(index + 1, parts)];
    const size = Math.hypot(after[0] - before[0], after[1] - before[1]);
    return [(after[1] - before[1]) / size, -(after[0] - before[0]) / size];
  };
  const profile = [[0, -0.2, dim], [0, 1.1, dim], [-0.5, 1.1, steel], [-0.7, 1.4, glass], [-2.2, 5.6, steel], [0.6, 5.8, steel], [0.6, 6.4, steel], [-3.4, 7]];
  for (let level = 0; level < profile.length - 1; level += 1) {
    w.skin([profile[level], profile[level + 1]].map(([out, high]) => {
      return lines.map(([x, z], index) => {
        const [wayX, wayZ] = inward(index);
        return [x - wayX * out, high, z - wayZ * out];
      });
    }), profile[level][2]);
  }
  for (let index = 0; index <= parts; index += 1) {
    const [x, z] = lines[index];
    const [wayX, wayZ] = inward(index);
    const on = (out, high) => {
      return [x - wayX * out, high, z - wayZ * out];
    };
    w.bar(on(0.4, 6.4), on(1.6, 10.2), 0.18, 0.3, steel, { up: [wayX, 0, wayZ] });
    w.bar(on(1.6, 10.2), on(-4, 10.8), 0.18, 0.3, steel);
    w.bar(on(1.4, 9.4), on(-3.4, 7), 0.12, 0.2, steel);
    if (index % 2 === 0) {
      w.bar(on(1.6, 10.3), on(2.3, 11.6), 0.1, 0.16, steel);
    }
    if (index < parts) {
      const [nextX, nextZ] = lines[index + 1];
      const nextIn = inward(index + 1);
      for (const [out, high] of [[1.6, 10.2], [1.5, 9.6], [-1, 10.5], [-4, 10.8]]) {
        w.bar(on(out, high), [nextX - nextIn[0] * out, high, nextZ - nextIn[1] * out], 0.16, 0.22, steel);
      }
    }
  }
  return flares;
}

// The way in, New Monarchy's lounge and the Outfitter's room.
export function buildNorthRooms(w) {
  const flares = [];
  const y = LEVELS.north;
  const top = y + 3.5;
  // The lobby with its wide wooden stairs.
  const { left, right, front, back } = LOBBY;
  stairs(w, [-43, LEVELS.door, LEFT_DOOR.z], [-46.6, y, LEFT_DOOR.z], 7.4, 6, look("wood", [0.5, 0.3, 0.24], IN), PLUM);
  slab(w, LOUNGE.right, -46.6, back, front, y, look("rug", [0.44, 0.12, 0.1], IN));
  slab(w, left, right, back, front, top, DARK);
  for (const z of [back, front]) {
    w.quad([left, y - 1, z], [right, y - 1, z], [right, top, z], [left, top, z], PLUM);
  }
  for (const side of [-1, 1]) {
    // Round alcoves with dark figures of metal in them.
    const z = LEFT_DOOR.z + side * 4.9;
    for (const x of [-49.6, -54]) {
      w.turned([x, y, z - side * 0.7], [0, 1, 0], [[0, 0.5], [0.3, 0.5], [0.4, 0.26], [1.2, 0.44], [2, 0.3], [2.5, 0.05]], 8, look("brass", [0.36, 0.28, 0.24], IN));
    }
    w.bar([-46.4, LEVELS.door, LEFT_DOOR.z + side * 3.5], [-46.4, top, LEFT_DOOR.z + side * 3.2], 0.4, 0.4, look("steel", [0.36, 0.42, 0.18], IN));
  }
  signAt(w, [-52, y + 2, back + 0.05], [0.0001, 1], 1.6, 1.6, "monarchy", [0.48, 0.38, 0.38], IN);
  for (const x of [-48, -53]) {
    flares.push(tube(w, [x, top - 0.12, LEFT_DOOR.z - 1], [x, top - 0.12, LEFT_DOOR.z + 1], [1, 0.4, 0.3], 0.66, 0.14));
  }

  // The lounge: low red ceiling, tiles, an open side to the west with a rail.
  const room = LOUNGE;
  const low = y + 3.1;
  slab(w, room.left, room.right, room.back, room.front, y, TILES);
  const waves = [];
  // Old red cloth hangs under the ceiling and sags between the lines that hold it.
  const drops = [20, 30, 40][w.detail];
  for (let step = 0; step <= drops; step += 1) {
    const z = room.front + ((room.back - room.front) * step) / drops;
    const bay = (step / 5) % 1;
    const deep = 0.16 + 0.3 * chanceAt(Math.floor(step / 5), 1, 83);
    waves.push([0, 0.14, 0.3, 0.46, 0.62, 0.8, 1].map((share, column) => {
      const sag = deep * Math.sin(bay * Math.PI) * (0.6 + 0.4 * Math.sin(share * Math.PI)) + 0.13 * chanceAt(step, column, 84);
      return [room.left + (room.right - room.left) * share, low + 0.34 - sag, z];
    }));
  }
  w.skin(waves, REDS, { sharp: 0.2 });
  for (let bay = 0; bay <= drops / 5; bay += 1) {
    const z = room.front + ((room.back - room.front) * bay * 5) / drops;
    w.bar([room.left, low + 0.24, z], [room.right, low + 0.24, z], 0.07, 0.07, DARK);
  }
  // The east wall, open to the lobby.
  for (const [from, to] of [[room.back, back], [front - 0.8, room.front]]) {
    w.quad([room.right, y, from], [room.right, y, to], [room.right, top, to], [room.right, top, from], REDS);
  }
  w.quad([room.left, y, room.front], [room.right, y, room.front], [room.right, top, room.front], [room.left, top, room.front], PLUM);
  // The west side: a wall by the observatory, open beside it.
  for (const [from, to] of [[-14, -8.6], [0.6, 4]]) {
    w.quad([room.left, y, from], [room.left, y, to], [room.left, top, to], [room.left, top, from], PLUM);
  }
  for (const [from, to] of [[-20.5, -14], [4, room.front]]) {
    w.railing([[room.left + 0.2, y, from], [room.left + 0.2, y, to]], PAINTS.grey(0.5), { step: 1.6, bars: 2 });
    for (let z = from; z <= to + 0.1; z += (to - from) / 3) {
      w.bar([room.left + 0.1, y, z], [room.left + 0.1, top, z], 0.24, 0.24, DARK);
    }
    w.bar([room.left - 0.6, y - 0.4, from], [room.left - 0.6, y - 0.4, to], 1.6, 0.7, PAINTS.dim());
  }
  // Executor Hideo's corner: a long red seat, a stack of cases with the triangle, a white
  // lamp on the floor, a net under the ceiling, and a frame of girders at the open side.
  const seat = look("cloth", [0.33, 0.055, 0.055], IN);
  function bench(z, wide) {
    w.box([-58.05, y + 0.17, z], [1.2, 0.34, wide], CRATE, "bottom");
    const count = Math.max(2, Math.round(wide / 0.95));
    for (let index = 0; index < count; index += 1) {
      // Cushions with a soft top, each a little askew.
      const at = z - wide / 2 + ((index + 0.5) * wide) / count;
      const half = wide / count / 2 - 0.03;
      const askew = 0.05 * (chanceAt(index, z, 85) - 0.5);
      const pad = (low2, high2, near, far) => {
        w.skin([[low2, 1], [high2 - 0.05, 1], [high2, 0.8]].map(([level, share]) => {
          const middle = (near + far) / 2;
          const deep = ((far - near) / 2) * share;
          return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([one, two]) => {
            return [middle + one * deep + askew * two, y + level, at + two * half * share];
          });
        }), seat, { isRound: true, sharp: 0.3 });
        const [left, right] = [(near + far) / 2 - ((far - near) / 2) * 0.8, (near + far) / 2 + ((far - near) / 2) * 0.8];
        w.quad([left, y + high2, at - half * 0.8], [right, y + high2, at - half * 0.8], [right, y + high2, at + half * 0.8], [left, y + high2, at + half * 0.8], seat);
      };
      pad(0.34, 0.56, -58.62, -57.8);
      pad(0.5, 1.02, -57.86, -57.52);
    }
  }
  for (const [z, wide] of [[-21.2, 3.8], [-11, 4], [-5.4, 4], [-0.8, 3.4]]) {
    bench(z, wide);
  }
  const black = look("steel", [0.17, 0.15, 0.15], IN);
  // The stack: [z, how high it starts, its size along the wall and upwards, whether it
  // is a dark case with the sign].
  for (const [z, from, long, high, isCase] of [[-17.9, 0, 1.3, 1.5, false], [-16.5, 0, 1.4, 1.02, false], [-15, 0, 1.4, 1.02, false], [-16.7, 1.02, 1.1, 1, true], [-15.4, 1.02, 1.1, 0.9, true], [-13.7, 0, 0.9, 0.8, true]]) {
    let paint = CRATE;
    if (isCase) {
      paint = black;
    }
    crate(w, [-58.5, y + from, z], [1.3, high, long], paint, 0.03 * (z % 2));
    if (isCase) {
      signAt(w, [-59.2, y + from + high / 2, z], [-1, 0.0001], 0.62, 0.62, "monarchy", [0.17, 0.15, 0.15], IN);
    } else {
      // Sheets of worn metal in the wooden frame, with a cross of boards.
      w.quad([-59.18, y + 0.14, z - long / 2 + 0.1], [-59.18, y + 0.14, z + long / 2 - 0.1], [-59.18, y + high - 0.1, z + long / 2 - 0.1], [-59.18, y + high - 0.1, z - long / 2 + 0.1], PLATE);
      w.bar([-59.2, y + 0.14, z], [-59.2, y + high - 0.1, z], 0.1, 0.06, CRATE, { up: [1, 0, 0] });
    }
  }
  for (const shift of [-0.08, 0.08]) {
    w.box([-60.3, y + 0.36, -17.2 + shift], [0.1, 0.62, 0.07], look("lamp", [1, 0.95, 0.86], 0.85));
  }
  w.box([-60.3, y + 0.03, -17.2], [0.3, 0.06, 0.4], black);
  flares.push([-60.4, y + 0.4, -17.2, 1.9, 1, 0.92, 0.8, 0.5]);
  w.quad([-66.8, top - 0.1, -20], [-60, top - 0.3, -19], [-61.6, top - 1.3, -14.6], [-66.8, top - 0.7, -14], look("net", [0.09, 0.09, 0.1], IN));
  w.quad([-66.8, top - 0.1, -14], [-62, top - 0.5, -14.6], [-61, top - 1.1, -9.6], [-66.8, top - 0.5, -8.8], look("net", [0.09, 0.09, 0.1], IN));
  for (const [low2, high2] of [[0.62, 1.12]]) {
    const girder = PAINTS.grey(0.3);
    w.truss([room.left + 0.5, y + (low2 + high2) / 2, -20.4], [room.left + 0.5, y + (low2 + high2) / 2, -14.1], { wide: 0.16, high: high2 - low2, bay: 1.05, thick: 0.08, strut: 0.05, look: girder, sides: "left right" });
    for (const z of [-20.4, -17.3, -14.1]) {
      w.bar([room.left + 0.5, y, z], [room.left + 0.5, y + high2, z], 0.1, 0.1, girder);
    }
  }
  // Bags and boxes that stand about.
  for (let index = 0; index < 16; index += 1) {
    const isWest = index % 2 === 0;
    let x = -59.9 + 0.8 * chanceAt(index, 1, 86);
    if (isWest) {
      x = -66.4 + 0.9 * chanceAt(index, 1, 86);
    }
    const z = 9 - 34 * chanceAt(index, 2, 86);
    if ((isWest && z > -9 && z < 1) || (!isWest && z < -12.8 && z > -19)) {
      continue;
    }
    const size = 0.3 + 0.4 * chanceAt(index, 3, 86);
    crate(w, [x, y, z], [size, size * (0.6 + 0.5 * chanceAt(index, 4, 86)), size * 1.3], [CRATE, black, PLATE][index % 3], chanceAt(index, 5, 86) * 2);
  }
  rack(w, [-58, y, -25.2], [-1, 0.0001], [2.4, 2.6], 71, IN);
  rack(w, [-62, y, 10.5], [0.0001, -1], [3.6, 2.6], 73, IN);
  table(w, [-64.4, y, -1.4], [1.2, 0.8, 2.2], CRATE);
  signAt(w, [-57.5, y + 1.8, -8.9], [-1, 0.0001], 1.9, 1.9, "monarchy", [0.34, 0.06, 0.06], IN);
  for (const z of [7, -4, -13, -23]) {
    flares.push(tube(w, [-62, low - 0.1, z - 0.7], [-62, low - 0.1, z + 0.7], [1, 0.72, 0.46], 0.55, 0.1));
  }

  // The Outfitter: rolls of cloth, tables, bright screens and hangings.
  const shop = CLOTHS;
  slab(w, shop.left, shop.right, shop.back, room.back, y, TILES);
  slab(w, room.right, shop.right, room.back, shop.front, y, TILES);
  slab(w, shop.left, shop.right, shop.back, shop.front, top + 0.3, DARK);
  w.quad([shop.left, y, shop.back], [shop.right, y, shop.back], [shop.right, top + 0.3, shop.back], [shop.left, top + 0.3, shop.back], PLUM);
  w.quad([shop.right, y, shop.back], [shop.right, y, shop.front], [shop.right, top + 0.3, shop.front], [shop.right, top + 0.3, shop.back], PLUM);
  w.quad([room.right, y, shop.front], [shop.right, y, shop.front], [shop.right, top + 0.3, shop.front], [room.right, top + 0.3, shop.front], PLUM);
  const tints = [[0.52, 0.2, 0.6], [0.16, 0.5, 0.42], [0.66, 0.42, 0.14], [0.6, 0.12, 0.12], [0.24, 0.28, 0.52], [0.62, 0.56, 0.44]];
  for (let index = 0; index < 22; index += 1) {
    const row = Math.floor(index / 11);
    const at = [-57 + (index % 11) * 0.5, y + 0.9 + row * 0.75, shop.back + 0.5];
    w.turned(at, [0, 0.12, 1], [[0, 0.02], [0, 0.2], [1.5, 0.2], [1.5, 0.02]], 7, look("cloth", tints[(index * 5) % 6], IN + 0.1));
  }
  rack(w, [-46.5, y, -31.4], [-1, 0.0001], [3.4, 2.8], 75, IN);
  w.box([-54.5, y + 0.4, shop.back + 1], [6, 0.8, 1.5], CRATE, "bottom");
  w.box([-54.5, y + 1.55, shop.back + 0.9], [6, 0.08, 1.3], CRATE);
  for (let index = 0; index < 6; index += 1) {
    const x = -65.6 + index * 1.35;
    w.quad([x, y + 0.5, shop.back + 0.15], [x + 1.1, y + 0.5, shop.back + 0.15], [x + 1.1, top, shop.back + 0.15], [x, top, shop.back + 0.15], look("cloth", tints[index], IN));
  }
  table(w, [-51, y, -28], [3.4, 0.95, 1.4], CRATE, 0.2);
  for (const [x, z] of [[-51.8, -28.1], [-50.4, -27.8]]) {
    signAt(w, [x, y + 1.36, z], [-0.2, 1], 0.9, 0.7, "map", [0.9, 0.6, 0.2], 0.3);
    flares.push([x, y + 1.4, z + 0.2, 1.1, 1, 0.66, 0.3, 0.2]);
  }
  table(w, [-48, y, -24], [1.4, 0.9, 3], CRATE);
  w.turned([-48, y + 1.02, -24.6], [0, 0, 1], [[0, 0.02], [0, 0.16], [1.6, 0.16], [1.6, 0.02]], 7, look("cloth", tints[0], IN + 0.1));
  slab(w, -56, -49, -31.4, -25.4, y + 0.02, look("rug", [0.42, 0.14, 0.3], IN));
  for (const x of [-52, -62]) {
    flares.push(tube(w, [x - 1, top + 0.16, -28.6], [x + 1, top + 0.16, -28.6], [1, 0.84, 0.66], 0.7, 0.12));
  }
  // Outside, the rooms are a plain long block with plants on its roof.
  const shell = PAINTS.dim();
  slab(w, shop.left, shop.right, shop.back, shop.front, top + 0.9, shell);
  slab(w, room.left, room.right, room.back, room.front, top + 0.92, look("lawn", [0.34, 0.4, 0.18]));
  for (let index = 0; index < 7; index += 1) {
    fern(w, [-62 + 3 * chanceAt(index, 1, 80), top + 0.9, 9 - index * 5], 1.4, look("leaf", [0.31, 0.37, 0.17]), 420 + index, 4 + w.detail * 2);
  }
  return flares;
}

// The gallery that curves round the observatory, open to the mountains.
export function buildGallery(w) {
  const flares = [];
  // A little lower than the rooms, whose floors reach over its end.
  const y = LEVELS.north - 0.04;
  const { x, z } = OBSERVATORY;
  const { inner, outer, from, to } = GALLERY;
  const steel = PAINTS.dark(0.7);
  const green = look("steel", [0.36, 0.42, 0.18], 0.7);
  const at = (angle, radius, level) => {
    return [x + Math.cos(angle) * radius, level, z + Math.sin(angle) * radius];
  };
  const sides = [14, 20, 28][w.detail];
  flatRing(w, [x, y, z], inner, outer, to, from, sides, look("mosaic", [0.4, 0.3, 0.2], 0.6));
  roundWall(w, [x, z], [[outer, y], [outer + 0.6, y], [outer + 0.6, y - 1.1], [inner - 0.6, y - 1.6], [inner - 0.6, y], [inner, y]], to, from, sides, PAINTS.dim());
  roundWall(w, [x, z], [[inner + 0.6, y + 5.2], [outer - 1.6, y + 4.2], [outer - 1.2, y + 4.6], [inner, y + 5.8], [inner + 0.6, y + 5.2]], to, from, sides, look("steel", [0.4, 0.4, 0.46], 0.5));
  const outerRail = [];
  const innerRail = [];
  const posts = 12;
  for (let index = 0; index <= posts; index += 1) {
    const angle = from + ((to - from) * index) / posts;
    outerRail.push(at(angle, outer - 0.2, y));
    innerRail.push(at(angle, inner + 0.2, y));
    w.bar(at(angle, outer - 0.3, y), at(angle, outer - 1.7, y + 4.4), 0.26, 0.34, green, { up: [Math.cos(angle), 0, Math.sin(angle)] });
    w.bar(at(angle, inner + 0.3, y), at(angle, inner + 0.6, y + 5.3), 0.4, 0.5, steel, { up: [Math.cos(angle), 0, Math.sin(angle)] });
    if (index < posts && index % 2 === 0) {
      const next = angle + (to - from) / posts;
      flares.push(tube(w, at(angle, inner + 1, y + 5), at(angle + (next - angle) * 0.3, inner + 1, y + 5), [1, 0.76, 0.52], 0.6, 0.1));
    }
  }
  w.railing(outerRail, PAINTS.black(), { step: 1.7, bars: 3 });
  w.railing(innerRail, PAINTS.black(), { step: 1.9, bars: 2 });
  w.railing([at(to, inner, y), at(to, outer, y)], PAINTS.black(), { step: 1.6, bars: 3 });
  for (let index = 0; index < 6; index += 1) {
    const angle = from - 0.2 - index * 0.33;
    crate(w, at(angle, inner + 1.2, y), [1.2, 0.7 + 0.3 * (index % 2), 0.9], look("wood", [0.5, 0.38, 0.26], 0.5), angle);
  }
  return flares;
}

// Where the lattice of the observatory stands open towards the gallery.
const GAP = [-2.35, -1.25];
// The parts of the round wall between the fins that are open to the City.
const WINDOW = [1, 2, 3];

// The Speaker's observatory without its rings.
export function buildObservatory(w) {
  const flares = [];
  const y = LEVELS.north;
  const { x, z, radius, pit, height } = OBSERVATORY;
  const middle = [x, z];
  const top = y + height;
  const inside = 0.35;
  const stone = look("stone", [0.7, 0.62, 0.6], 0.6);
  const boards = look("wood", [0.42, 0.29, 0.24], 0.2);
  const sides = [30, 44, 60][w.detail];
  const at = (angle, far, level) => {
    return [x + Math.cos(angle) * far, level, z + Math.sin(angle) * far];
  };
  // The floor, the pit with its dark grids, and the round drum they stand on.
  flatRing(w, [x, y, z], pit, radius, 0, Math.PI * 2, sides, boards);
  roundWall(w, middle, [[pit, y], [pit, y - 1.2], [pit - 0.4, y - 1.4], [pit - 0.8, y - 5]], 0, Math.PI * 2, sides, look("steel", [0.3, 0.28, 0.3], 0.3));
  const deep = look("steel", [0.2, 0.25, 0.34], 0.4);
  flatRing(w, [x, y - 1.5, z], 0.05, pit - 0.5, 0, Math.PI * 2, 24, deep);
  // Rows of pointed studs cover its floor.
  const gap = [1.5, 1.05, 0.8][w.detail];
  const reach = Math.floor(pit / gap);
  for (let row = -reach; row <= reach; row += 1) {
    for (let column = -reach; column <= reach; column += 1) {
      const [studX, studZ] = [(column + (row % 2) * 0.5) * gap, row * gap];
      if (Math.hypot(studX, studZ) < pit - 0.9) {
        w.turned([x + studX, y - 1.5, z + studZ], [0, 1, 0], [[0, gap * 0.62], [gap * 0.75, 0.02]], 4, deep);
      }
    }
  }
  for (let index = 0; index < 10; index += 1) {
    const spot = at((index / 10) * Math.PI * 2, pit - 0.12, y - 0.5);
    w.box(spot, [0.12, 0.12, 0.12], look("lamp", [0.6, 0.85, 1], 0.9));
    flares.push([...spot, 1, 0.5, 0.76, 1, 0.4]);
  }
  roundWall(w, middle, [[radius + 0.9, y + 1.1], [radius + 1, y - 2], [radius - 1.4, y - 4.6], [radius - 6, y - 8], [3, y - 11.5], [0.1, y - 12]], 0, Math.PI * 2, sides, PAINTS.stone());
  roundWall(w, middle, [[radius + 0.9, y + 1.1], [radius + 0.1, y + 1.1], [radius + 0.1, y]], 0.32, Math.PI * 2 - 0.32, sides, stone);
  const ring = [];
  for (let step = 0; step <= 28; step += 1) {
    ring.push(at((step / 28) * Math.PI * 2, pit + 0.4, y));
  }
  w.railing(ring, look("brass", [0.5, 0.34, 0.22], inside), { step: 2.4, bars: 2, high: 0.95 });
  // Stone fins between the lattices, bending in at the top.
  const fins = 12;
  for (let index = 0; index < fins; index += 1) {
    if (index === 2 || index === 3) {
      // None stands in the window to the City.
      continue;
    }
    const angle = 0.262 + (index / fins) * Math.PI * 2;
    const way = [Math.cos(angle), 0, Math.sin(angle)];
    const across = [-way[2], 0, way[0]];
    const rows = [[y - 1, 0.5, 1.4], [y + 6, 0.2, 1.1], [y + 12, -0.6, 0.9], [top, -2.6, 0.6]].map(([level, out, half]) => {
      const base = at(angle, radius + out, level);
      return [add(add(base, across, -half), way, -0.4), add(add(base, across, half), way, -0.4), add(add(base, across, half * 0.7), way, 0.7), add(add(base, across, -half * 0.7), way, 0.7)];
    });
    w.skin(rows, stone, { isRound: true });
  }
  // The crown: rings of steel, and ribs over the middle.
  const crown = look("steel", [0.4, 0.36, 0.38], 0.7);
  roundWall(w, middle, [[radius - 2, top - 0.5], [radius - 1.6, top + 0.5], [radius - 3.4, top + 0.6], [radius - 3.6, top - 0.4], [radius - 2, top - 0.5]], 0, Math.PI * 2, sides, crown);
  for (let index = 0; index < fins; index += 1) {
    const angle = 0.262 + (index / fins) * Math.PI * 2;
    w.bar(at(angle, radius - 3, top), at(angle, 4, top + 3.4), 0.24, 0.4, crown);
  }
  roundWall(w, middle, [[4.4, top + 3], [4.4, top + 3.8], [3.6, top + 3.8], [3.6, top + 3], [4.4, top + 3]], 0, Math.PI * 2, 24, crown);

  // Red curtains with the Speaker's sign, tall bookshelves, and lamps on the fins.
  for (const angle of [0.52, 2.62, -0.52, 3.67]) {
    const half = 0.1;
    w.skin([y + 2.2, y + 9, y + 15].map((level, index) => {
      return [-1, -0.33, 0.33, 1].map((share) => {
        return at(angle + share * half, radius - 0.7 - index * 0.35 - 0.12 * Math.abs(share), level);
      });
    }), look("cloth", [0.33, 0.06, 0.07], inside));
    const spot = at(angle, radius - 1.18, y + 9.4);
    signAt(w, spot, [-Math.cos(angle), -Math.sin(angle)], 2.8, 2.8, "speaker", [0.33, 0.06, 0.07], inside);
  }
  for (let index = 0; index < fins; index += 1) {
    if (index === 2 || index === 3) {
      continue;
    }
    const angle = 0.262 + (index / fins) * Math.PI * 2;
    const spot = at(angle, radius - 0.5, y + 4.4);
    w.box(spot, [0.24, 0.5, 0.24], look("lamp", [1, 0.84, 0.62], 0.8));
    flares.push([...spot, 1.7, 1, 0.8, 0.56, 0.4]);
  }
  return flares;
}

// The lattice windows on their own, because the sun shines through them.
export function buildLattice(w) {
  const { x, z, radius, height } = OBSERVATORY;
  const y = LEVELS.north;
  const top = y + height;
  const paint = look("lattice", [0.4, 0.33, 0.29], 0.7);
  const parts = [2, 3, 4][w.detail];
  for (let index = 0; index < 12; index += 1) {
    const from = 0.262 + (index / 12) * Math.PI * 2;
    const middle = from + 0.262;
    let turned = middle;
    if (turned > Math.PI) {
      turned -= Math.PI * 2;
    }
    // It is open to the gallery, and on the side of the City.
    if ((turned > GAP[0] && turned < GAP[1]) || WINDOW.includes(index)) {
      continue;
    }
    let low = y + 1.1;
    if (index === 11) {
      // Over the way in from the lounge.
      low = y + 3.4;
    }
    roundWall(w, [x, z], [[radius + 0.35, low], [radius + 0.2, y + 6], [radius - 0.5, y + 12], [radius - 2.3, top]], from, from + Math.PI / 6, parts, paint);
  }
  roundWall(w, [x, z], [[radius - 3, top + 0.4], [9, top + 2.1], [4.4, top + 3.6]], 0, Math.PI * 2, 24, paint);
}

// The Speaker's desk and everything that lies round it, and the way in.
export function buildStudy(w) {
  const flares = [];
  const y = LEVELS.north;
  const { x, z, radius, pit } = OBSERVATORY;
  const open = 0.2;
  const wood = look("wood", [0.5, 0.3, 0.2], open);
  const brass = look("brass", [0.7, 0.48, 0.28], open);
  const at = (angle, far, level) => {
    return [x + Math.cos(angle) * far, level, z + Math.sin(angle) * far];
  };
  // From the lounge: a short bridge with walls.
  slab(w, -71.1, LOUNGE.left, -8.6, 0.6, y - 0.03, TILES);
  for (const edge of [-8.6, 0.6]) {
    w.quad([-71.6, y - 1, edge], [LOUNGE.left, y - 1, edge], [LOUNGE.left, y + 3.5, edge], [-71.6, y + 3.5, edge], PLUM);
  }
  slab(w, -72, LOUNGE.left, -8.6, 0.6, y + 3.5, DARK);
  slab(w, -72, LOUNGE.left, -8.6, 0.6, y - 0.9, PAINTS.dim());
  // Desks round the walk beside the pit, crowded with charts, books and lamps.
  const desks = [[0.46, 12.6, 3.4], [0.78, 13, 3.2], [1.12, 12.6, 3], [2.5, 12.8, 3.2], [2.9, 13, 3], [-0.72, 13.4, 2.6]];
  desks.forEach(([angle, far, wide], desk) => {
    const spot = at(angle, far, y);
    const turn = angle + Math.PI / 2;
    table(w, spot, [wide, 0.98, 1.3], wood, turn);
    w.within(spot, [Math.cos(turn), 0, Math.sin(turn)], [0, 1, 0], [-Math.sin(turn), 0, Math.cos(turn)], () => {
      for (let index = 0; index < 4; index += 1) {
        const left = -wide / 2 + 0.4 + index * (wide / 4);
        const tilt = 0.1 * (index % 2);
        sign(w, [[left - 0.3, 0.995 + index * 0.003, 0.4], [left + 0.36, 0.995 + index * 0.003, 0.36], [left + 0.36, 1.02 + tilt, -0.36], [left - 0.3, 1.02 + tilt, -0.32]], "map", [0.7, 0.55, 0.36], open + 0.1);
        if ((index + desk) % 2 === 0) {
          w.box([left, 1.1, -0.44], [0.42, 0.2 + 0.1 * index, 0.3], look("books", [0.4, 0.3, 0.2], open + 0.1));
        }
      }
      w.pipe([[wide / 2 - 0.3, 1, -0.4], [wide / 2 - 0.3, 1.7, -0.4], [wide / 2 - 0.7, 1.9, -0.1]], 0.025, brass, 5);
      w.box([0, 0.45, 0], [wide * 0.4, 0.88, 1.1], wood, "top bottom");
    });
    const lamp = add(at(angle, far - 0.1, y + 1.95), [0.1, 0, 0.1]);
    flares.push(tube(w, add(lamp, [-0.2, 0, 0]), add(lamp, [0.2, 0, 0]), [1, 0.82, 0.54], 0.85, 0.07));
  });
  // Round glasses in frames, telescopes and star globes.
  for (const [angle, far, size] of [[0.62, 11.6, 0.95], [2.7, 11.8, 0.8]]) {
    const spot = at(angle, far, y + 2.6);
    const way = [Math.cos(angle), 0, Math.sin(angle)];
    w.turned(add(spot, way, -0.09), way, [[0, size], [0.18, size], [0.18, size - 0.22], [0, size - 0.22], [0, size]], 18, brass);
    w.pipe([at(angle, far, y), at(angle, far, y + 2.6 - size)], 0.06, brass, 6);
    for (let index = 0; index < 5; index += 1) {
      const turn = (index / 5) * Math.PI * 2;
      const side = [-way[2], 0, way[0]];
      const tip = (radiusOf) => {
        return add(add(spot, side, Math.cos(turn) * radiusOf), [0, 1, 0], Math.sin(turn) * radiusOf);
      };
      w.bar(tip(size - 0.2), tip(size * 0.3), 0.03, 0.05, brass);
    }
  }
  for (const [angle, far] of [[1.5, 10], [-2.9, 10.4], [-0.9, 10]]) {
    const foot = at(angle, far, y);
    const up = add(foot, [0, 1.35, 0]);
    for (let leg = 0; leg < 3; leg += 1) {
      const turn = (leg / 3) * Math.PI * 2;
      w.bar(add(foot, [Math.cos(turn) * 0.5, 0, Math.sin(turn) * 0.5]), up, 0.05, 0.05, wood);
    }
    w.turned(up, [Math.cos(angle), 0.5, Math.sin(angle)], [[-0.7, 0.02], [-0.7, 0.09], [0.2, 0.11], [0.2, 0.15], [1.2, 0.17], [1.2, 0.02]], 9, brass);
  }
  for (const angle of [-1.95, -1.5, 2.1, 0.12]) {
    const spot = at(angle, pit + 1.2, y);
    w.turned(spot, [0, 1, 0], [[0, 0.4], [0.1, 0.4], [0.2, 0.12], [0.86, 0.07], [0.96, 0.17], [1, 0.14]], 10, DARK);
    // A globe of dark glass with a violet storm in it.
    const ball = [];
    for (let step = 0; step <= 12; step += 1) {
      const turn = (step / 12) * Math.PI;
      ball.push([0.36 - Math.cos(turn) * 0.36, Math.max(Math.sin(turn) * 0.36, 0.004)]);
    }
    w.turned(add(spot, [0, 0.96, 0]), [0, 1, 0], ball, [14, 20, 28][w.detail], look("steel", [0.36, 0.22, 0.4], 0.5), { sharp: 0.1 });
    flares.push([spot[0], spot[1] + 1.32, spot[2], 0.9, 1, 0.42, 0.36, 0.7]);
  }
  // Bookshelves on the wall, heaps of books on the floor, and rugs.
  for (const angle of [0.4, 2.62, -0.8]) {
    const half = 0.1;
    const foot = [at(angle - half, radius - 1.3, y), at(angle + half, radius - 1.3, y)];
    w.quad(foot[0], foot[1], add(foot[1], [0, 3.36, 0]), add(foot[0], [0, 3.36, 0]), look("books", [0.4, 0.3, 0.2], open));
    for (const place of foot) {
      w.bar(place, add(place, [0, 3.5, 0]), 0.16, 0.5, wood, { up: [Math.cos(angle), 0, Math.sin(angle)] });
    }
    w.bar(add(foot[0], [0, 3.45, 0]), add(foot[1], [0, 3.45, 0]), 0.6, 0.16, wood);
  }
  for (let index = 0; index < 26; index += 1) {
    const angle = 0.3 + 2.8 * chanceAt(index, 1, 90);
    const spot = at(angle, 14.6 + 1.3 * chanceAt(index, 2, 90), y);
    const high = 0.12 + 0.5 * chanceAt(index, 3, 90);
    w.box(add(spot, [0, high / 2, 0]), [0.42, high, 0.32], look("wood", [0.5 + 0.2 * chanceAt(index, 4, 90), 0.3, 0.2], open), "bottom");
  }
  for (const [angle, far] of [[0.62, 10.9], [2.7, 10.9]]) {
    const [rugX, , rugZ] = at(angle, far, y);
    flatRing(w, [rugX, y + 0.02, rugZ], 0.02, 1.8, 0, Math.PI * 2, 18, look("rug", [0.42, 0.1, 0.1], open));
  }
  return flares;
}

// The two great bearings that hold the rings, to the left and right as one looks at the
// City. They stand still.
export function buildBearings(w) {
  const y = LEVELS.north;
  const dark = look("steel", [0.31, 0.23, 0.19], 0.4);
  const trim = look("brass", [0.58, 0.39, 0.25], 0.4);
  const plates = look("steel", [0.4, 0.33, 0.29], 0.4);
  const deep = look("steel", [0.14, 0.11, 0.1], 0.25);
  const sides = [18, 28, 40][w.detail];
  w.within([OBSERVATORY.x, y + 7.6, OBSERVATORY.z], [1, 0, 0], [0, 1, 0], [0, 0, 1], () => {
    for (const side of [-1, 1]) {
      const from = [side * 6.9, 0, 0];
      // Shell behind shell, each with its own depth, round a hollow middle.
      w.turned(from, [side, 0, 0], [[1.6, 0.6], [1.5, 1.7], [0.9, 1.8], [0.9, 2.2], [0.5, 2.3], [0.5, 2.7], [0.1, 2.8], [0, 3], [0.1, 3.3], [0.9, 3.5]], sides, dark, { sharp: 0.75 });
      w.turned(from, [side, 0, 0], [[1.5, 0.02], [1.5, 0.9]], sides, deep);
      w.turned(from, [side, 0, 0], [[0.9, 3.5], [1.05, 3.36], [1.3, 3.36], [1.45, 3.62], [2.2, 3.62], [2.35, 3.36], [2.6, 3.36], [2.75, 3.62], [3.5, 3.62], [3.7, 3.2], [4.4, 3], [4.4, 0.1]], sides, dark, { sharp: 0.75 });
      for (const [far, radius] of [[0.3, 3.4], [1.02, 3.52], [2.32, 3.66], [2.68, 3.66], [3.56, 3.6]]) {
        w.turned(add(from, [side * far, 0, 0]), [side, 0, 0], [[0, radius - 0.1], [0.03, radius + 0.08], [0.13, radius + 0.08], [0.16, radius - 0.1]], sides, trim, { sharp: 0.7 });
      }
      for (const [far, radius] of [[0.44, 2.34], [0.84, 1.84]]) {
        w.turned(add(from, [side * far, 0, 0]), [side, 0, 0], [[0, radius + 0.08], [-0.08, radius + 0.06], [-0.08, radius - 0.06], [0, radius - 0.08]], sides, trim, { sharp: 0.7 });
      }
      // Plates bolted round both barrels.
      const count = [12, 18, 24][w.detail];
      for (let index = 0; index < count; index += 1) {
        const angle = (index / count) * Math.PI * 2;
        const [up, aside] = [Math.sin(angle), Math.cos(angle)];
        for (const far of [1.82, 3.12]) {
          if ((index + Math.round(far)) % 4 === 0) {
            continue;
          }
          const middle = [side * (6.9 + far), up * 3.66, aside * 3.66];
          w.within(middle, [1, 0, 0], [0, up, aside], [0, -aside, up], () => {
            w.box([0, 0, 0], [0.62, 0.12, (Math.PI * 2 * 3.62 * 0.72) / count], plates, "bottom");
          });
        }
        // Teeth round the mouth.
        const tooth = [side * 7.1, up * 2.92, aside * 2.92];
        w.within(tooth, [1, 0, 0], [0, up, aside], [0, -aside, up], () => {
          w.box([0, 0, 0], [0.34, 0.16, 0.3], trim);
        });
      }
      // The feet: heavy struts down to the pit's edge and out to the wall.
      for (const lean of [-1, 1]) {
        w.bar([side * 9, -2.6, lean * 1.6], [side * 9.7, -7.8, lean * 3.6], 0.6, 0.8, dark);
        w.bar([side * 10.6, 0.6, lean * 2.8], [side * 14.6, -7.4, lean * 5], 0.34, 0.34, PAINTS.grey(0.4));
        w.bar([side * 10.6, -2.4, lean * 2.4], [side * 14.4, -7.4, lean * 1.4], 0.22, 0.22, PAINTS.grey(0.4));
      }
    }
  });
}

// One turning ring round the middle of the observatory: 0 the widest with its teeth, 1
// the one inside it with the square frame, 2 the small one round the globe of light.
// Measured from their own middle.
export function buildRing(w, which) {
  const brass = look("brass", [0.8, 0.57, 0.38], 0.62);
  const dark = look("steel", [0.46, 0.35, 0.28], 0.6);
  const orange = look("lamp", [0.9, 0.27, 0.05], 0.42);
  const yellow = look("lamp", [0.9, 0.56, 0.08], 0.42);
  const sides = [30, 48, 72][w.detail];
  // A hoop with a band on its inner face, whose panes shine where `paneAt` says so.
  function hoop(radius, wide, thick, paint, paneAt) {
    const line = (far, aside) => {
      const places = [];
      for (let step = 0; step <= sides; step += 1) {
        const angle = (step / sides) * Math.PI * 2;
        places.push([aside, Math.cos(angle) * far, Math.sin(angle) * far]);
      }
      return places;
    };
    // The body, with a raised edge on both sides.
    const edge = Math.min(wide * 0.24, 0.12);
    const rows = [[radius + 0.06, -wide + edge], [radius, -wide + edge], [radius, -wide], [radius + thick, -wide], [radius + thick, wide], [radius, wide], [radius, wide - edge], [radius + 0.06, wide - edge]];
    w.skin(rows.map(([far, aside]) => {
      return line(far, aside);
    }), paint, { sharp: 0.75 });
    w.skin([line(radius + 0.06, wide - edge), line(radius + 0.06, -wide + edge)], dark, {
      lookAt(row, column) {
        return paneAt(column / sides);
      },
    });
    // Thin ribs between the panes.
    const ribs = Math.round(sides / 2);
    for (let index = 0; index < ribs; index += 1) {
      const angle = (index / ribs) * Math.PI * 2;
      w.bar([-wide, Math.cos(angle) * radius, Math.sin(angle) * radius], [wide, Math.cos(angle) * radius, Math.sin(angle) * radius], 0.09, 0.07, paint, { up: [0, Math.cos(angle), Math.sin(angle)] });
    }
  }
  function teeth(radius, aside, count) {
    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2;
      const [up, along] = [Math.cos(angle), Math.sin(angle)];
      w.within([aside, up * radius, along * radius], [1, 0, 0], [0, up, along], [0, -along, up], () => {
        w.box([0, 0, 0], [0.2, 0.2, (radius * Math.PI) / count], dark, "bottom");
      });
    }
  }
  if (which === 0) {
    hoop(5.75, 0.46, 0.4, brass, (share) => {
      if (share > 0.56 && share < 0.72) {
        return yellow;
      }
      return dark;
    });
    teeth(6.2, 0.26, [36, 60, 84][w.detail]);
    // The hubs that sit in the bearings, and clamps on the hoop.
    for (const side of [-1, 1]) {
      w.turned([0, 0, side * 5.9], [0, 0, side], [[0, 0.8], [0.4, 0.8], [0.5, 0.56], [1.8, 0.5], [2, 0.02]], 14, brass);
      w.box([0, side * 6.05, 0], [1.3, 0.5, 0.9], dark);
      w.box([0, side * 6.36, 0], [0.8, 0.2, 0.6], brass);
    }
  } else if (which === 1) {
    hoop(4.95, 0.34, 0.3, brass, (share) => {
      if (share > 0.08 && share < 0.3) {
        return orange;
      }
      return dark;
    });
    // The square frame: two rails a side, with joints at its corners.
    const corners = [[4.95, 0.5], [0.5, 4.95], [-4.95, -0.5], [-0.5, -4.95]];
    corners.forEach(([one, two], index) => {
      const [nextOne, nextTwo] = corners[(index + 1) % 4];
      if (index % 2 === 1) {
        // The short sides stand closer together.
        w.bar([0, one * 0.96, two * 0.96], [0, nextOne * 0.96, nextTwo * 0.96], 0.16, 0.2, dark, { up: [1, 0, 0] });
      }
      for (const aside of [-0.24, 0.24]) {
        w.bar([aside, one, two], [aside, nextOne, nextTwo], 0.12, 0.3, brass, { up: [1, 0, 0] });
      }
      for (let step = 1; step < 8; step += 1) {
        const share = step / 8;
        const at = [0, one + (nextOne - one) * share, two + (nextTwo - two) * share];
        w.bar(add(at, [-0.24, 0, 0]), add(at, [0.24, 0, 0]), 0.09, 0.09, dark);
      }
      w.turned([-0.42, one, two], [1, 0, 0], [[0, 0.02], [0, 0.42], [0.1, 0.5], [0.74, 0.5], [0.84, 0.42], [0.84, 0.02]], 12, brass);
    });
  } else {
    hoop(1.95, 0.24, 0.2, brass, (share) => {
      if (share > 0.1 && share < 0.42) {
        return orange;
      }
      return dark;
    });
    for (const side of [-1, 1]) {
      w.bar([0, side * 2.1, 0], [0, side * 3.4, 0], 0.16, 0.16, brass);
      w.turned([0, side * 2.05, 0], [0, side, 0], [[0, 0.44], [0.2, 0.44], [0.3, 0.2]], 12, dark);
    }
    // The globe: thin lines of light round a faint core.
    const net = look("lamp", [0.08, 0.72, 0.56], 0.42);
    const rows = [8, 10, 12][w.detail];
    const round = [12, 16, 20][w.detail];
    const spot = (row, step, radius) => {
      const rise = (row / rows - 0.5) * Math.PI;
      const angle = (step / round) * Math.PI * 2;
      return [Math.cos(angle) * Math.cos(rise) * radius, Math.sin(rise) * radius, Math.sin(angle) * Math.cos(rise) * radius];
    };
    for (let row = 1; row < rows; row += 1) {
      for (let step = 0; step < round; step += 1) {
        w.bar(spot(row, step, 1.3), spot(row, step + 1, 1.3), 0.022, 0.022, net);
        w.bar(spot(row, step, 1.3), spot(row + 1, step, 1.3), 0.022, 0.022, net);
      }
    }
    w.turned([0, -1, 0], [0, 1, 0], [[0, 0.03], [0.14, 0.51], [0.5, 0.87], [1, 1], [1.5, 0.87], [1.86, 0.51], [2, 0.03]], 16, look("lamp", [0.03, 0.34, 0.28], 0.34), { sharp: 0.1 });
  }
}
