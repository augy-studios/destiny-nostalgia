// Explore: the three tall bays that open off the Hall of Two Souls, and the tunnel
// that joins them. In a video of the real place each is open to the hall over some
// 14 metres, and its ceiling is lost in the dark. This file has what they share and
// the entrance: a black hall behind two pillars on feet of green marble, with pale
// fins at its sides and great dark loops laid into its floor. The wood is in
// the-vault-wood.js, the rocks are in the-vault-rocks.js.
// Guesses: how deep the bays are, their ceilings and side walls, and the tunnel,
// of which the video only shows one black doorway.
import { add } from "../../play/the-vault-scene-shapes.js";
import { PASSAGE, ROOM, ROOMS, THRESHOLD } from "./the-vault-ground.js";
import { bar, KINDS, placer, some, soft, steps } from "./the-vault-tools.js";

const CREAM = { colour: [0.78, 0.74, 0.62], kind: KINDS.inlay };
const FIN = { colour: [0.80, 0.755, 0.63], kind: KINDS.clean };
const BLACK_WALL = { colour: [0.075, 0.075, 0.062], kind: KINDS.veined };
const RISER = { colour: [0.035, 0.034, 0.028], kind: KINDS.bronze };
const GREEN_MARBLE = { colour: [0.075, 0.098, 0.082], kind: KINDS.greenMarble };
const HOOD = { colour: [0.135, 0.145, 0.125], kind: KINDS.veined };
const SHAFT = { colour: [0.19, 0.19, 0.155], kind: KINDS.veined };
const DARK_PILLAR = { colour: [0.17, 0.175, 0.145], kind: KINDS.veined };
const INLAY = { colour: [0.05, 0.048, 0.038], kind: KINDS.bronze };
const TUNNEL = { colour: [0.13, 0.135, 0.12], kind: KINDS.veined };
const TUNNEL_TRIM = { colour: [0.30, 0.29, 0.235], kind: KINDS.veined };
const GOLD = { colour: [0.42, 0.34, 0.17], kind: KINDS.bronze };

/* ---- What the bays share ---- */

// The tunnel's openings in the side walls of a bay: how far out they begin and end.
const DOOR_MIDDLE = Math.sqrt(PASSAGE.radius ** 2 - ROOM.half ** 2);
export const DOOR = { from: DOOR_MIDDLE - PASSAGE.half * 1.06, to: DOOR_MIDDLE + PASSAGE.half * 1.06, tall: PASSAGE.tall };
// The walls of a bay from the hall to its back, [metres to the side, out].
const SIDE = [[ROOM.mouth, 22.95], [ROOM.mouth + 0.1, 24.2], [ROOM.half - 0.3, 25.4], [ROOM.half, 26.4], [ROOM.half, 28.6], [ROOM.half, DOOR.from], [ROOM.half, DOOR.to], [ROOM.half, 36.4], [ROOM.half, ROOM.far]];

// The walls and the ceiling of a bay, with the openings of the tunnel in its two
// sides.
export function buildShell(shaper, room, look) {
  const place = placer(room.degrees);
  const heights = [0, 2, 4.2, DOOR.tall, 9, 12, ROOM.tall];
  for (const side of [-1, 1]) {
    SIDE.slice(1).forEach(([across, out], index) => {
      const [beforeAcross, beforeOut] = SIDE[index];
      let levels = heights;
      if (beforeOut === DOOR.from) {
        levels = heights.slice(3);
      }
      shaper.grid(levels.map((height) => {
        return [0, 0.5, 1].map((share) => { return place(side * (beforeAcross + (across - beforeAcross) * share), height, beforeOut + (out - beforeOut) * share); });
      }), look);
    });
    // The wall over the round head of the opening.
    const arch = doorArch(side, place, 0);
    shaper.grid([arch, arch.map((spot) => { return [spot[0], DOOR.tall + 0.01, spot[2]]; })], look);
  }
  shaper.grid(heights.map((height) => { return steps(-ROOM.half, ROOM.half, 8).map((right) => { return place(right, height, ROOM.far); }); }), look);
  shaper.grid([22.95, 26, 32, 38, ROOM.far].map((out) => { return steps(-ROOM.half, ROOM.half, 4).map((right) => { return place(right, ROOM.tall, out); }); }), look);
}

// The round head of a tunnel's opening in a side wall, from one foot to the
// other: pinched in a little below its curve, like a horseshoe. `inset` is how
// far it stands off the wall into the bay.
export function doorArch(side, place, inset, grown = 0) {
  const half = (DOOR.to - DOOR.from) / 2;
  const spring = DOOR.tall - half * 1.05;
  const line = [[-1, 0], [-1, spring * 0.5], [-1, spring - 1.3], [-0.975, spring - 0.9], [-0.92, spring - 0.6]];
  const curve = steps(205, -25, 14).map((degrees) => {
    const angle = (degrees * Math.PI) / 180;
    return [Math.cos(angle) * 1.0, spring + 0.25 + Math.sin(angle) * (half * 0.92 + grown)];
  });
  const outline = [...line, ...curve, ...line.slice().reverse().map(([share, height]) => { return [-share, height]; })];
  return outline.map(([share, height]) => { return place(side * (ROOM.half - inset), Math.min(DOOR.tall + grown, height), (DOOR.from + DOOR.to) / 2 + share * (half + grown)); });
}

// The tunnel from bay to bay: a tall round vault, ribbed, with a kerb.
function buildTunnel(shaper, fine) {
  const { radius, half, tall } = PASSAGE;
  const outline = [[1, 0], [1, 0.4], [1, 0.74], [0.86, 0.87], [0.5, 0.97], [0, 1], [-0.5, 0.97], [-0.86, 0.87], [-1, 0.74], [-1, 0.4], [-1, 0]];
  const at = (turn, across, height) => { return [Math.sin(turn) * (radius + across * half), height * tall, Math.cos(turn) * (radius + across * half)]; };
  for (const degrees of [0, 120, 240]) {
    // Every line along it ends right at the wall of the bay.
    const from = (across) => { return (degrees * Math.PI) / 180 + Math.asin((ROOM.half + 0.03) / (radius + across * half)); };
    const to = (across) => { return ((degrees + 120) * Math.PI) / 180 - Math.asin((ROOM.half + 0.03) / (radius + across * half)); };
    const along = (across, height) => { return steps(from(across), to(across), some(32, fine, 14)).map((turn) => { return at(turn, across, height); }); };
    shaper.grid(outline.map(([across, height]) => { return along(across, height); }), TUNNEL);
    shaper.grid([1, -1].map((across) => { return along(across, 0.003); }), TUNNEL);
    for (let rib = degrees + 22.5; rib < degrees + 100; rib += 15) {
      shaper.tube(outline.map(([across, height]) => { return at((rib * Math.PI) / 180, across * 0.95, height * 0.985); }), 0.12, TUNNEL_TRIM, { sides: 5 });
    }
  }
}

// The small green lamps in the tunnel, on its outer side.
function lampSpots() {
  const spots = [];
  for (let degrees = 15; degrees < 360; degrees += 15) {
    if (degrees % 120 > 20 && degrees % 120 < 100) {
      const angle = (degrees * Math.PI) / 180;
      spots.push([Math.sin(angle) * 35.05, 2.5, Math.cos(angle) * 35.05]);
    }
  }
  return spots;
}

/* ---- The entrance ---- */

// The floor of the entrance, one low step over the hall: a black riser, then the
// inlaid cream (the loops are painted by the light's shader).
function buildEntranceFloor(shaper, fine) {
  const { floor } = ROOMS[0];
  const place = placer(0);
  const count = some(40, fine, 16);
  const edge = steps(-THRESHOLD.degrees, THRESHOLD.degrees, count).map((degrees) => { return (degrees * Math.PI) / 180; });
  const arc = (radius, height) => { return edge.map((turn) => { return [Math.sin(turn) * radius, height, Math.cos(turn) * radius]; }); };
  shaper.grid([arc(THRESHOLD.radius, 0), arc(THRESHOLD.radius, floor - 0.05)], RISER);
  shaper.grid([arc(THRESHOLD.radius, floor - 0.05), arc(THRESHOLD.radius - 0.05, floor - 0.045), arc(THRESHOLD.radius - 0.05, floor - 0.005), arc(THRESHOLD.radius + 0.01, floor)], FIN);
  shaper.grid([arc(THRESHOLD.radius + 0.01, floor), arc(22.6, floor), arc(23.4, floor), arc(24.3, floor)], CREAM);
  shaper.grid([23.9, 25.5, 28, 32, 37, ROOM.far].map((out) => { return steps(-ROOM.half, ROOM.half, 10).map((right) => { return place(right, floor - 0.012, out); }); }), CREAM);
}

// Rows of a square pillar with round corners: [height, half its width] from the foot up.
function squareRows(place, [right, foot, out], profile, columns, roundness = 5) {
  return profile.map(([height, half]) => {
    return Array.from({ length: columns }, (unused, column) => {
      const angle = (column / columns) * Math.PI * 2 + Math.PI / columns;
      const [across, deep] = [Math.sin(angle), Math.cos(angle)];
      const reach = half / (Math.abs(across) ** roundness + Math.abs(deep) ** roundness) ** (1 / roundness);
      return place(right + across * reach, foot + height, out + deep * reach);
    });
  });
}

// One of the two great pillars: a foot of green marble that bulges like a bell,
// under a hood of grey bronze with a V in front, four points at its neck, and a
// shaft of round bars that goes up into the dark.
function buildGreatPillar(shaper, place, at, fine) {
  const columns = some(32, fine, 16);
  const [right, foot, out] = at;
  shaper.grid(squareRows(place, at, [[0, 1.0], [0.14, 1.0], [0.18, 0.95]], columns), HOOD, { isRound: true });
  shaper.grid(squareRows(place, at, [[0.18, 0.90], [0.6, 0.925], [1.1, 0.925], [1.5, 0.88], [1.8, 0.74]], columns), GREEN_MARBLE, { isRound: true });
  shaper.grid(squareRows(place, at, [[1.42, 0.93], [1.62, 0.915], [1.86, 0.80], [2.02, 0.62], [2.14, 0.50], [2.32, 0.44], [2.42, 0.40]], columns), HOOD, { isRound: true });
  const facings = [[0, -1], [0, 1], [-1, 0], [1, 0]];
  for (const [across, deep] of facings) {
    // Places on this face: metres along it, height, metres off the middle.
    const on = (along, height, off) => { return place(right + across * off + deep * along, foot + height, out + deep * off - across * along); };
    const facing = () => { return add(on(0, 0, 1), on(0, 0, 0), -1); };
    // The panel's frame: two round heads that meet in the middle of the face, and
    // the V that comes down between them.
    for (const side of [-1, 1]) {
      const frame = [[0.80, 0.18, 0.89], [0.80, 1.0, 0.905], [0.74, 1.38, 0.885], [0.56, 1.58, 0.86], [0.34, 1.56, 0.87], [0.17, 1.40, 0.885], [0.09, 1.10, 0.90], [0.09, 0.18, 0.885]];
      bar(shaper, soft(shaper, frame.map(([along, height, off]) => { return on(side * along, height, off); }), 22, fine), 0.19, 0.12, HOOD, facing);
    }
    bar(shaper, soft(shaper, [[-0.52, 2.02, 0.68], [-0.30, 1.78, 0.86], [-0.07, 1.50, 0.955], [0, 1.44, 0.96], [0.07, 1.50, 0.955], [0.30, 1.78, 0.86], [0.52, 2.02, 0.68]].map(([along, height, off]) => { return on(along, height, off); }), 16, fine), 0.17, 0.12, SHAFT, facing);
  }
  for (const across of [-1, 1]) {
    for (const deep of [-1, 1]) {
      // A point at each corner of the neck.
      shaper.tube([[0.44, 2.05], [0.43, 2.30], [0.40, 2.52], [0.37, 2.66]].map(([off, height]) => { return place(right + across * off, foot + height, out + deep * off); }), (part) => { return 0.17 * (1 - part * 0.93); }, HOOD, { sides: 6 });
      shaper.tube([2.2, 6, 10, ROOM.tall].map((height) => { return place(right + across * 0.21, foot + height, out + deep * 0.21); }), 0.20, SHAFT, { sides: 9 });
    }
  }
  for (const [across, deep] of facings) {
    shaper.tube([2.2, 8, ROOM.tall].map((height) => { return place(right + across * 0.36, foot + height, out + deep * 0.36); }), 0.075, SHAFT, { sides: 6 });
  }
}

// A pale fin at the end of the hall's wall: thin, tall, and swept out at its foot
// into the opening. `side` is 1 for the right as seen from the hall.
function buildFin(shaper, side, { fine, spots }) {
  const place = placer(0);
  const { floor } = ROOMS[0];
  // [height, the edge at the wall, the edge in the opening], metres from the middle.
  const outline = [[0, 7.62, 5.55], [0.25, 7.62, 5.60], [0.8, 7.60, 5.78], [1.5, 7.56, 6.08], [2.4, 7.48, 6.48], [3.4, 7.38, 6.80], [4.5, 7.27, 6.98], [5.4, 7.20, 7.04], [5.75, 7.16, 7.07]];
  const face = (deep) => {
    return outline.map(([height, wall, open]) => {
      return steps(0, 1, 5).map((share) => {
        const across = open + (wall - open) * share;
        return place(side * across, floor + height, 22.55 + (across - 5.55) * -0.22 + deep + 0.10 * Math.sin(share * Math.PI));
      });
    });
  };
  const [near, far] = [face(0), face(0.30)];
  shaper.grid(near, FIN);
  shaper.grid(far, FIN);
  for (const column of [0, 5]) {
    shaper.grid([near.map((row) => { return row[column]; }), far.map((row) => { return row[column]; })], FIN);
  }
  shaper.grid([near[near.length - 1], far[far.length - 1]], FIN);
  // Two dark lines laid into its face, one that follows the wall and one that
  // sweeps away from it.
  const onFace = (row, share) => {
    const [height, wall, open] = outline[row];
    const across = open + (wall - open) * share;
    return place(side * across, floor + height, 22.55 + (across - 5.55) * -0.22 + 0.10 * Math.sin(share * Math.PI) - 0.004);
  };
  shaper.tube(soft(shaper, outline.map((unused, row) => { return onFace(row, 0.70 - row * 0.02); }), 20, fine), 0.022, INLAY, { sides: 4 });
  shaper.tube(soft(shaper, [0, 1, 2, 3, 4].map((row) => { return onFace(row, 0.22 + row * row * 0.028); }), 16, fine), 0.010, INLAY, { sides: 4 });
  // On the wall's side it stands on a dark lattice with a small white lamp in it.
  const net = (along, height) => { return place(side * (7.70 + along * 0.55 * (1 - height / 7)), floor + height, 22.32 + along * 0.32); };
  for (let row = 0; row < 7; row += 1) {
    const low = row * 0.62;
    shaper.tube([net(0, low), net(1, low + 0.62)], 0.022, INLAY, { sides: 4 });
    shaper.tube([net(1, low), net(0, low + 0.62)], 0.022, INLAY, { sides: 4 });
  }
  shaper.tube([net(1, 0), net(1, 2.4), net(1, 4.4)], 0.045, INLAY, { sides: 5 });
  shaper.grid([[net(0, 0), net(1, 0)], [net(0, 4.4), net(1, 4.4)]].map((row) => { return row.map((spot) => { return add(spot, [0, 0, 0.14]); }); }), RISER);
  spots.sparks.push({ at: add(net(0.5, 0.62), [0, 0, -0.12]), size: 0.62, colour: [0.80, 0.90, 1.0] });
}

// The black hall behind: a few pillars that are only just made out, a round arch,
// a ring on one of the pillars and warm sparks low down.
function buildBlackHall(shaper, { fine, spots, random }) {
  const place = placer(0);
  const { floor } = ROOMS[0];
  const columns = some(16, fine, 10);
  for (const [right, out] of [[-8.0, 29.4], [8.0, 29.4], [-3.6, 33.4], [3.6, 33.4], [-7.0, 38.2], [7.0, 38.2]]) {
    shaper.grid(squareRows(place, [right, floor, out], [[0, 0.8], [0.5, 0.8], [1.5, 0.76], [1.9, 0.5], [2.2, 0.36], [3, 0.33], [9, 0.31], [ROOM.tall, 0.31]], columns), DARK_PILLAR, { isRound: true });
  }
  shaper.hoop(place(-3.6, 4.6, 33.02), [0, 0, 1], 0.42, 0.05, SHAFT, { steps: 24, sides: 5 });
  shaper.hoop(place(-3.6, 4.6, 33.02), [0, 0, 1], 0.24, 0.035, SHAFT, { steps: 18, sides: 5 });
  const arch = (half, top) => {
    const spring = top - half;
    return [place(-half, floor, 30.4), place(-half, spring * 0.5, 30.4), ...steps(180, 0, some(26, fine, 12)).map((degrees) => {
      const angle = (degrees * Math.PI) / 180;
      return place(Math.cos(angle) * half, spring + Math.sin(angle) * half, 30.4);
    }), place(half, spring * 0.5, 30.4), place(half, floor, 30.4)];
  };
  const facing = () => { return [0, 0, -1]; };
  bar(shaper, arch(5.0, 11.0), 0.5, 0.6, DARK_PILLAR, facing);
  bar(shaper, arch(4.55, 10.5), 0.16, 0.36, SHAFT, facing);
  // Blind arches on the back wall, one great one between two lower ones.
  const blind = (middle, half, top) => {
    const spring = top - half;
    return [place(middle - half, floor, 42.2), place(middle - half, spring, 42.2), ...steps(172, 8, some(18, fine, 10)).map((degrees) => {
      const angle = (degrees * Math.PI) / 180;
      return place(middle + Math.cos(angle) * half, spring + Math.sin(angle) * half, 42.2);
    }), place(middle + half, spring, 42.2), place(middle + half, floor, 42.2)];
  };
  for (const [middle, half, top] of [[0, 3.0, 9.4], [-6.6, 2.0, 7.0], [6.6, 2.0, 7.0]]) {
    bar(shaper, blind(middle, half, top), 0.55, 0.5, DARK_PILLAR, facing, false);
    bar(shaper, blind(middle, half - 0.55, top - 0.55), 0.14, 0.30, SHAFT, facing, false);
  }
  for (let index = 0; index < 9; index += 1) {
    spots.sparks.push({ at: place((random() - 0.5) * 11, floor + 0.3 + random() ** 2 * 2.2, 29 + random() * 9), size: 0.20 + random() * 0.26, colour: [1.0, 0.72, 0.42] });
  }
}

// Adds the entrance and the tunnel. `solid` holds what throws a shadow, `plain`
// what doesn't.
export function buildEntrance({ solid, plain }, tools) {
  const { fine } = tools;
  buildShell(plain, ROOMS[0], BLACK_WALL);
  buildEntranceFloor(plain, fine);
  const place = placer(0);
  for (const side of [-1, 1]) {
    buildGreatPillar(solid, place, [side * 4.5, ROOMS[0].floor, 24.6], fine);
    buildFin(solid, side, tools);
  }
  buildBlackHall(solid, tools);
}

// Adds the tunnel with its lamps.
export function buildPassages(plain, { fine, spots }) {
  buildTunnel(plain, fine);
  for (const at of lampSpots()) {
    const far = Math.hypot(at[0], at[2]);
    plain.ball(at, 0.09, GOLD, 1);
    plain.tube([at, [(at[0] * 35.4) / far, 2.2, (at[2] * 35.4) / far]], 0.03, GOLD, { sides: 4 });
    spots.sparks.push({ at, size: 1.1, colour: [0.62, 1.0, 0.86] });
  }
}
