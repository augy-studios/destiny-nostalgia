// Explore: the four pods that go between Clarity Control and the Morning Star.
//
// podWall() is what stands still: the white wall with a tall opening for each pod,
// the dark shaft behind it and the pod's white shell, which belong to the hall and
// are lit by it. The inside of a pod is made by buildCabin() and buildDoor(), once
// for all of them, because it goes along on the ride (atraks-ride.js). Inside a pod
// 0, 0 is its middle, y 0 the foot of the wall, and its door is at the south (+z). The
// shapes follow a recording of the real pods.
import { PAINTS, paintOf } from "./atraks-paints.js";

// How far the middle of a pod is behind the wall, the floor and the ceiling inside,
// and how far its door slides up.
// Before it is pressed into its frame the door hangs a little outside.
export const CABIN = { out: 1.75, floor: 0.28, ceiling: 3.5, half: 1.2, front: 1.12, back: -1.02, lift: 2.96, loose: 0.15 };
// The way into a pod, and the door that fills it: half its width, its height over
// the floor of the pod, and between which places it slides.
const WAY = { half: 0.86, height: 2.98, inside: 1.17, outside: 1.29 };
// The window in the door: its corners [x, height over the floor], from the top left
// round with the clock as seen from inside, and the corners of the door that belong
// to them.
const WINDOW = [[0.36, 2.78], [-0.36, 2.78], [-0.4, 2.72], [-0.4, 1.44], [-0.28, 1.18], [-0.28, 0.6], [0.28, 0.6], [0.28, 1.18], [0.4, 1.44], [0.4, 2.72]];
const EDGE = [[0.6, 2.98], [-0.6, 2.98], [-0.86, 2.76], [-0.86, 1.44], [-0.86, 1.18], [-0.86, 0], [0.86, 0], [0.86, 1.18], [0.86, 1.44], [0.86, 2.76]];
// The round shaft a pod stands in.
export const SHAFT_RADIUS = 2.05;

const SHELL = paintOf("#d6dadb", { gloss: 0.5 });
const SHELL_DARK = paintOf("#23262a", { gloss: 0.5 });
const TREAD = paintOf("#8b7a70", { gloss: 0.35 });
const RIBS = paintOf("#30353a", { gloss: 0.4, metal: 0.3 });
const RIBS_DARK = paintOf("#15181b", { gloss: 0.4 });
const PANEL = paintOf("#4f4844", { gloss: 0.32 });
const PANEL_LOW = paintOf("#423c39", { gloss: 0.3 });
const GAP = paintOf("#171414", { gloss: 0.3 });
const DOOR = paintOf("#c3b8b9", { gloss: 0.42 });
const DOOR_GROOVE = paintOf("#564d4f", { gloss: 0.3 });
const FRAME = paintOf("#121417", { gloss: 0.3 });
const LINE = paintOf("#20242a", { gloss: 0.4 });
// Clearer than the panes of the halls: this one is for looking out.
const CLEAR = paintOf("#1c2226", { gloss: 0.3, kind: "glass" });
const PANE = paintOf("#b3a9ab", { gloss: 0.7 });
const AMBER = paintOf("#ffbf6a", { glow: 3 });

// The wall runs into the floor in a curve of this radius, and the openings are cut
// into the curve as well, so that their round feet lie on the floor. A place on it
// is told by how far across it is, and by the way along the curve and up the wall.
const CURVE = 1.6;
const CURVE_LONG = (CURVE * Math.PI) / 2;
// Where an opening begins on that way, and how tall its round foot is.
const FOOT = { from: 0.32, tall: 1.3 };

// A place on the wall and which way it faces: [height, before the wall, facing up,
// facing out].
function onCurve(along) {
  if (along >= CURVE_LONG) {
    return [CURVE + along - CURVE_LONG, 0, 0, 1];
  }
  const angle = along / CURVE;
  return [CURVE - Math.cos(angle) * CURVE, CURVE - Math.sin(angle) * CURVE, Math.cos(angle), Math.sin(angle)];
}

// The way along the wall up to a height, for heights over the curve.
function alongTo(height) {
  return height - CURVE + CURVE_LONG;
}

// Half the width of an opening at a place on that way, 0 outside of it.
function openAt({ half, spring }, along) {
  const top = alongTo(spring);
  if (along <= FOOT.from || along >= top + half) {
    return 0;
  }
  if (along < FOOT.from + FOOT.tall) {
    const share = (FOOT.from + FOOT.tall - along) / FOOT.tall;
    return half * Math.sqrt(Math.max(1 - share * share, 0));
  }
  if (along > top) {
    return Math.sqrt(Math.max(half * half - (along - top) * (along - top), 0));
  }
  return half;
}

// The places along the way where the rows of the wall end: close together where the
// opening is round.
function rowsFor({ half, spring }, tall, steps) {
  const top = alongTo(spring);
  const rows = [0, FOOT.from * 0.5];
  for (let step = 0; step <= steps; step += 1) {
    rows.push(FOOT.from + FOOT.tall * (1 - Math.cos((step / steps) * Math.PI * 0.5)));
  }
  rows.push(CURVE_LONG, (CURVE_LONG + top) / 2);
  for (let step = 0; step <= steps; step += 1) {
    rows.push(top + half * Math.sin((step / steps) * Math.PI * 0.5));
  }
  rows.push(alongTo(tall));
  return rows.sort((first, second) => { return first - second; }).filter((row, index, all) => { return index === 0 || row - all[index - 1] > 0.004; });
}

// The wall round one opening at `x`, between `west` and `east`, up to `tall` over
// the foot, with the edge of the opening going back into it.
function wallRound(set, opening, { x, foot, z, west, east, tall, paint }) {
  const { solid } = set;
  const rows = rowsFor(opening, tall, solid.pieces(9, 5));
  const deep = 0.34;
  function at(across, along, back) {
    const [height, out, up, away] = onCurve(along);
    return [across, foot + height - up * back, z + out - away * back];
  }
  for (let row = 0; row < rows.length - 1; row += 1) {
    const [low, high] = [rows[row], rows[row + 1]];
    const [wide, narrow] = [openAt(opening, low), openAt(opening, high)];
    solid.plate([at(west, low, 0), at(x - wide, low, 0), at(x - narrow, high, 0), at(west, high, 0)], paint);
    solid.plate([at(x + wide, low, 0), at(east, low, 0), at(east, high, 0), at(x + narrow, high, 0)], paint);
    if (wide + narrow > 0) {
      // First a soft round edge, then into the wall.
      for (const [from, to, inFrom, inTo, look] of [[0, 0.05, 0, 0.035, SHELL], [0.05, deep, 0.035, 0.05, RIBS]]) {
        solid.plate([at(x - wide + inFrom, low, from), at(x - wide + inTo, low, to), at(x - narrow + inTo, high, to), at(x - narrow + inFrom, high, from)], look);
        solid.plate([at(x + wide - inTo, low, to), at(x + wide - inFrom, low, from), at(x + narrow - inFrom, high, from), at(x + narrow - inTo, high, to)], look);
      }
    }
  }
  // Inside the round foot one looks down into the dark.
  const pit = [];
  for (let step = 0; step <= 12; step += 1) {
    const along = FOOT.from + ((CURVE_LONG - FOOT.from) * step) / 12;
    pit.push([along, openAt(opening, along)]);
  }
  for (let step = 0; step < 12; step += 1) {
    const [low, wide] = pit[step];
    const [high, narrow] = pit[step + 1];
    const near = onCurve(low)[1];
    const far = onCurve(high)[1];
    solid.plate([[x - wide, foot + 0.012, z + near], [x + wide, foot + 0.012, z + near], [x + narrow, foot + 0.012, z + far], [x - narrow, foot + 0.012, z + far]], RIBS_DARK, { shades: [0.3, 0.3, 0.3, 0.3] });
  }
}

// The dark ribbed shaft a pod came through, open to the south.
function shaft(solid, tall) {
  const count = Math.max(4, solid.pieces(12, 5));
  const ring = [];
  for (let rib = 0; rib < count; rib += 1) {
    const from = -0.2 + (rib / count) * tall;
    const step = tall / count;
    ring.push([SHAFT_RADIUS, from, RIBS_DARK, 0.5], [SHAFT_RADIUS, from + step * 0.62, RIBS, 0.7], [SHAFT_RADIUS - 0.1, from + step * 0.66, RIBS, 0.9], [SHAFT_RADIUS - 0.1, from + step * 0.94, RIBS_DARK, 0.7]);
  }
  ring.push([SHAFT_RADIUS, tall - 0.2, null]);
  // From the south-west round the north to the south-east, and on both sides from
  // there to the wall.
  solid.lathe(0, 0, ring, 26, { from: Math.PI * 0.84, to: Math.PI * 2.16, isInside: true });
  const [edge, near] = [Math.cos(Math.PI * 0.16) * SHAFT_RADIUS, Math.sin(Math.PI * 0.16) * SHAFT_RADIUS];
  solid.plate([[-edge, -0.2, CABIN.out - 0.3], [-edge, -0.2, near], [-edge, tall - 0.2, near], [-edge, tall - 0.2, CABIN.out - 0.3]], RIBS_DARK);
  solid.plate([[edge, -0.2, near], [edge, -0.2, CABIN.out - 0.3], [edge, tall - 0.2, CABIN.out - 0.3], [edge, tall - 0.2, near]], RIBS_DARK);
  // The floor round the pod. There is none under it: it would pass through the pod
  // when that sets off or comes to rest.
  for (const [west, east, north, south] of [[-1.9, 1.9, 1.34, 1.75], [-1.9, -1.24, -1.9, 1.34], [1.24, 1.9, -1.9, 1.34]]) {
    solid.floor([[west, south], [east, south], [east, north], [west, north]], -0.03, PAINTS.grate, { shade: 0.5 });
  }
}

// The white shell of a pod, seen through the opening: its face with the way in, the
// rails its door runs on, latches, handles, a dark collar, and the steps that fold
// out over the edge.
function shell(solid) {
  const { floor } = CABIN;
  const face = 1.2;
  const wide = 1.22;
  const tall = 4.3;
  const top = floor + WAY.height + 0.08;
  const side = WAY.half + 0.05;
  for (const end of [-1, 1]) {
    solid.at({ isMirrored: end > 0 }, () => {
      solid.plate([[-wide, 0, face], [-side, 0, face], [-side, tall, face], [-wide, tall, face]], SHELL);
      solid.plate([[-1.52, 0, 0.5], [-wide, 0, face], [-wide, tall, face], [-1.52, tall, 0.5]], SHELL);
      solid.plate([[-1.6, 0, -0.6], [-1.52, 0, 0.5], [-1.52, tall, 0.5], [-1.6, tall, -0.6]], SHELL, { shades: [0.5, 0.9, 0.9, 0.5] });
      // The corner over the way in is cut off.
      solid.plate([[-side, top - 0.26, face], [-side + 0.26, top, face], [-side + 0.26, top, face], [-side, top, face]], SHELL);
      solid.block([-side - 0.16, floor, face], [-side - 0.04, tall, face + 0.13], PAINTS.steel, { edge: 0.02, skip: "yz" });
      for (const height of [0.9, 2.3]) {
        solid.block([-wide - 0.1, height, face - 0.12], [-side - 0.17, height + 0.2, face + 0.1], SHELL_DARK, { edge: 0.03, skip: "z" });
      }
      solid.pipe([[-wide - 0.02, 1.2, face], [-wide - 0.02, 1.2, face + 0.2], [-wide - 0.02, 2.18, face + 0.2], [-wide - 0.02, 2.18, face]], 0.028, 6, SHELL);
    });
  }
  // The dark hood over the way in, where the door goes.
  const hood = face + 0.34;
  solid.plate([[-side, top - 0.06, hood], [side, top - 0.06, hood], [side, tall, hood], [-side, tall, hood]], SHELL_DARK, { shades: [1, 1, 0.4, 0.4] });
  solid.block([-side - 0.02, top - 0.1, hood - 0.02], [side + 0.02, top, hood + 0.04], SHELL, { edge: 0.02 });
  for (const end of [-1, 1]) {
    solid.block([end * side - 0.05, top - 0.1, face], [end * side + 0.05, tall, hood + 0.05], SHELL, { edge: 0.02, skip: "z" });
  }
  solid.plate([[-side, 0, face], [side, 0, face], [side, floor - 0.02, face], [-side, floor - 0.02, face]], SHELL);
  solid.block([-1.56, 3.52, 0.3], [1.56, 3.8, face + 0.06], SHELL_DARK, { edge: 0.05, skip: "zyY" });
  // The steps, folded down to the floor over the round foot of the opening: a white
  // frame with a gap in its middle and five treads across it.
  const from = [floor - 0.01, face + 0.08];
  const to = [0.1, CABIN.out + 1];
  function onSteps(share, up) {
    return [from[0] + (to[0] - from[0]) * share + up, from[1] + (to[1] - from[1]) * share];
  }
  for (const end of [-1, 1]) {
    solid.at({ isMirrored: end > 0 }, () => {
      const [topY, topZ] = onSteps(0, 0);
      const [lowY, lowZ] = onSteps(1, 0);
      const outer = [[-0.52, topY, topZ], [-0.66, lowY, lowZ]];
      const inner = [[-0.2, topY, topZ], [-0.26, lowY, lowZ]];
      solid.plate([outer[1], inner[1], inner[0], outer[0]], SHELL);
      solid.plate([[outer[1][0], 0, lowZ], outer[1], outer[0], [outer[0][0], 0, topZ]], SHELL, { shades: [0.6, 1, 1, 0.6] });
      solid.plate([[outer[1][0], 0, lowZ], [inner[1][0], 0, lowZ], inner[1], outer[1]], SHELL);
    });
  }
  for (let tread = 0; tread < 5; tread += 1) {
    const [y, z] = onSteps((tread + 0.5) / 5, 0);
    solid.block([-0.5, y + 0.01, z - 0.075], [0.5, y + 0.055, z + 0.075], TREAD, { edge: 0.012 });
  }
}

// The wall with the four pods, seen from the south. The openings stand at `places`
// on `foot`; the wall runs from `west` to `east` up to `head`. Only the part with the
// pods curves into the floor.
export function podWall(set, { places, half, spring, foot, head, west, east, z, paint }) {
  const { solid } = set;
  const ends = [places[0] - 2.3, places[places.length - 1] + 2.3];
  places.forEach((x, index) => {
    let [from, to] = ends;
    if (index > 0) {
      from = (places[index - 1] + x) / 2;
    }
    if (index < places.length - 1) {
      to = (x + places[index + 1]) / 2;
    }
    wallRound(set, { half, spring }, { x, foot, z, west: from, east: to, tall: head - foot, paint });
    solid.at({ at: [x, foot, z - CABIN.out] }, () => {
      shaft(solid, head - foot + 1);
      shell(solid);
    });
  });
  // On both sides the wall is flat, and the curve ends in a white cheek.
  const cheek = [[0, 0]];
  for (let step = 0; step <= 8; step += 1) {
    const [height, out] = onCurve((CURVE_LONG * step) / 8);
    cheek.push([height, out]);
  }
  for (const [from, to, end, side] of [[west, ends[0], ends[0], -1], [ends[1], east, ends[1], 1]]) {
    solid.plate([[from, foot, z], [to, foot, z], [to, head, z], [from, head, z]], paint);
    for (let step = 1; step < cheek.length - 1; step += 1) {
      const corners = [[end, foot, z], [end, foot + cheek[step][0], z + cheek[step][1]], [end, foot + cheek[step + 1][0], z + cheek[step + 1][1]], [end, foot + cheek[step + 1][0], z + cheek[step + 1][1]]];
      if (side < 0) {
        corners.reverse();
      }
      solid.plate(corners, paint);
    }
  }
}

/* ---- The inside ---- */

// One wall panel between two places [x, z] of the floor plan: tall and smooth with
// dark gaps, the wide ones in two halves with folds that point down. The room is to the left of the way from one to the other.
function paddedWall(solid, from, to) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const { floor, ceiling } = CABIN;
  solid.at({ at: [from[0], 0, from[1]], turn: Math.atan2(-(to[1] - from[1]), to[0] - from[0]) }, () => {
    solid.plate([[0, floor, 0], [long, floor, 0], [long, ceiling, 0], [0, ceiling, 0]], GAP);
    if (long < 0.9) {
      solid.block([0.05, floor + 0.1, 0], [long - 0.05, ceiling - 0.14, 0.07], PANEL, { edge: 0.03, skip: "z" });
      return;
    }
    const middle = long / 2;
    for (const [start, end, side] of [[0.05, middle - 0.015, -1], [middle + 0.015, long - 0.05, 1]]) {
      solid.block([start, floor + 0.1, 0], [end, ceiling - 0.14, 0.07], PANEL, { edge: 0.025, skip: "z" });
      for (const height of [1.02, 1.12, 1.22, 1.32]) {
        const [near, far] = [middle + side * 0.07, middle + side * 0.42];
        solid.bar([near, floor + height, 0.072], [far, floor + height + 0.16, 0.072], 0.014, PANEL_LOW);
      }
    }
  });
}

// The room inside a pod, without its door.
export function buildCabin(set) {
  const { solid } = set;
  const { floor, ceiling, half, front, back } = CABIN;
  // Round the room with the clock as seen from above, from the door's one side to
  // the other.
  const plan = [[-1.02, front], [-half, 0.74], [-half, -0.56], [-0.72, back], [0.72, back], [half, -0.56], [half, 0.74], [1.02, front]];
  for (let index = 0; index < plan.length - 1; index += 1) {
    paddedWall(solid, plan[index], plan[index + 1]);
    if (index > 0) {
      const [x, z] = plan[index];
      const long = Math.hypot(x, z);
      const at = [x - (x / long) * 0.05, z - (z / long) * 0.05];
      solid.pipe([[at[0], floor, at[1]], [at[0], ceiling, at[1]]], 0.036, 6, DOOR);
    }
  }
  // The front wall leaves the way out open; its cheeks reach to the door.
  const top = floor + WAY.height;
  for (const end of [-1, 1]) {
    solid.at({ isMirrored: end > 0 }, () => {
      solid.plate([[-WAY.half, floor, front], [-1.02, floor, front], [-1.02, ceiling, front], [-WAY.half, ceiling, front]], DOOR);
      solid.plate([[-WAY.half, floor, WAY.outside], [-WAY.half, floor, front], [-WAY.half, top, front], [-WAY.half, top, WAY.outside]], GAP);
      solid.block([-1.0, floor + 0.3, front - 0.05], [-0.92, ceiling - 0.3, front], PANEL_LOW, { edge: 0.015, skip: "Z" });
      solid.plate([[-WAY.half, top - 0.27, front], [-WAY.half, top, front], [-WAY.half + 0.32, top, front], [-WAY.half + 0.32, top, front]], DOOR);
    });
  }
  solid.plate([[WAY.half, top, front], [-WAY.half, top, front], [-WAY.half, ceiling, front], [WAY.half, ceiling, front]], DOOR);
  solid.plate([[WAY.half, top, WAY.outside], [-WAY.half, top, WAY.outside], [-WAY.half, top, front], [WAY.half, top, front]], GAP);
  // The lamp over the way in, on the outside. It goes along with the pod.
  solid.pipe([[0, floor + 3.3, 1.54], [0, floor + 3.26, 1.72]], 0.09, 8, SHELL_DARK, { isCapped: true });
  solid.block([-0.07, floor + 3.15, 1.6], [0.07, floor + 3.18, 1.72], AMBER);
  // The floor with a pale edge, and the lamp in the ceiling.
  solid.floor(plan, floor, PAINTS.grate);
  solid.floor([[-WAY.half, front], [WAY.half, front], [WAY.half, WAY.outside + 0.04], [-WAY.half, WAY.outside + 0.04]], floor, DOOR);
  solid.floor(plan, ceiling, PANEL_LOW, { isCeiling: true });
  solid.lathe(0, -0.1, [[0.4, ceiling - 0.06, AMBER], [0.44, ceiling - 0.1, AMBER], [0.58, ceiling - 0.09, FRAME], [0.62, ceiling, null]], 20);
  solid.floor(Array.from({ length: 12 }, (_, index) => {
    const angle = (index / 12) * Math.PI * 2;
    return [Math.cos(angle) * 0.42, -0.1 + Math.sin(angle) * 0.42];
  }), ceiling - 0.062, FRAME, { isCeiling: true });
}

// The door with its window, shut. It is seen from both sides.
export function buildDoor(set) {
  const { solid, marks } = set;
  const { floor } = CABIN;
  const { inside, outside } = WAY;
  function at([x, height], z) {
    return [x, floor + height, z];
  }
  // A place a little outside the window's edge.
  function wider([x, height], by) {
    const middle = 1.6;
    return [x + Math.sign(x) * by, height + Math.sign(height - middle) * by * Math.min(1, Math.abs(height - middle) * 1.6)];
  }
  const count = WINDOW.length;
  for (let index = 0; index < count; index += 1) {
    const next = (index + 1) % count;
    const [near, nearNext, far, farNext] = [WINDOW[index], WINDOW[next], EDGE[index], EDGE[next]];
    solid.plate([at(near, inside), at(nearNext, inside), at(farNext, inside), at(far, inside)], DOOR);
    solid.plate([at(nearNext, outside), at(near, outside), at(far, outside), at(farNext, outside)], SHELL);
    solid.plate([at(far, inside), at(farNext, inside), at(farNext, outside), at(far, outside)], DOOR);
    // The thick black frame, standing out on the inside, with a pale line round the
    // glass.
    solid.bar(at(near, inside - 0.047), at(nearNext, inside - 0.047), 0.008, DOOR);
    const outer = wider(near, 0.075);
    const outerNext = wider(nearNext, 0.075);
    solid.plate([at(near, inside - 0.045), at(nearNext, inside - 0.045), at(outerNext, inside - 0.03), at(outer, inside - 0.03)], FRAME);
    solid.plate([at(outer, inside - 0.03), at(outerNext, inside - 0.03), at(outerNext, inside), at(outer, inside)], FRAME);
    solid.plate([at(nearNext, inside - 0.045), at(near, inside - 0.045), at(near, outside + 0.01), at(nearNext, outside + 0.01)], FRAME);
  }
  // The small dark blocks on the frame's edges, the grooves with a screen on the
  // left and a strip of lamps on the right, the white sill.
  for (const side of [-1, 1]) {
    for (const [low, high, x] of [[1.76, 2.1, 0.475], [0.7, 1, 0.355]]) {
      solid.block([Math.min(side * x, side * (x + 0.045)), floor + low, inside - 0.05], [Math.max(side * x, side * (x + 0.045)), floor + high, inside], FRAME, { edge: 0.012, skip: "Z" });
    }
    for (const [low, high] of [[0.5, 1.28], [1.8, 2.62]]) {
      solid.plate([[side * 0.64 + 0.028, floor + low, inside - 0.004], [side * 0.64 - 0.028, floor + low, inside - 0.004], [side * 0.64 - 0.028, floor + high, inside - 0.004], [side * 0.64 + 0.028, floor + high, inside - 0.004]], DOOR_GROOVE, { shades: [0.7, 1, 1, 0.7] });
    }
    solid.plate([[side * 0.8 + 0.005, floor + 0.34, inside - 0.004], [side * 0.8 - 0.005, floor + 0.34, inside - 0.004], [side * 0.8 - 0.005, floor + 2.6, inside - 0.004], [side * 0.8 + 0.005, floor + 2.6, inside - 0.004]], DOOR_GROOVE);
  }
  solid.prism([[-0.29, floor + 0.585], [-0.36, floor + 0.505], [0.36, floor + 0.505], [0.29, floor + 0.585]], inside - 0.1, inside, SHELL);
  // The foot of the door, with corners cut off.
  const low = [[0.8, 0.44], [-0.8, 0.44], [-0.5, 0.3], [0.5, 0.3]];
  for (let index = 0; index < low.length; index += 1) {
    solid.bar(at(low[index], inside - 0.006), at(low[(index + 1) % low.length], inside - 0.006), 0.009, DOOR_GROOVE);
  }
  solid.block([0.55, floor + 1.32, inside - 0.035], [0.74, floor + 1.75, inside], DOOR, { edge: 0.02, skip: "Z" });
  solid.plate([[0.725, floor + 1.36, inside - 0.037], [0.565, floor + 1.36, inside - 0.037], [0.565, floor + 1.71, inside - 0.037], [0.725, floor + 1.71, inside - 0.037]], PANE);
  for (const height of [1.362, 1.702]) {
    solid.block([0.58, floor + height, inside - 0.042], [0.71, floor + height + 0.008, inside - 0.034], SHELL, { skip: "Z" });
  }
  solid.block([-0.695, floor + 1.32, inside - 0.03], [-0.58, floor + 1.75, inside], DOOR, { edge: 0.015, skip: "Z" });
  for (let lamp = 0; lamp < 2; lamp += 1) {
    solid.block([-0.65, floor + 1.57 + lamp * 0.045, inside - 0.036], [-0.626, floor + 1.594 + lamp * 0.045, inside - 0.029], PAINTS.redLamp, { skip: "Z" });
  }
  solid.block([-0.672, floor + 1.38, inside - 0.05], [-0.604, floor + 1.448, inside - 0.029], FRAME, { edge: 0.02, skip: "Z" });
  // Thin lines on the glass, as on the real one.
  const pane = (inside + outside) / 2;
  const lines = [
    [[0.22, 2.76], [0.22, 1.5]], [[0.22, 1.5], [0.15, 1.24]], [[0.15, 1.24], [-0.15, 1.24]], [[-0.15, 1.24], [-0.22, 1.5]], [[-0.22, 1.5], [-0.22, 2.76]],
    [[0.09, 1.24], [0.09, 0.61]], [[-0.09, 1.24], [-0.09, 0.61]],
  ];
  for (const height of [1.62, 1.84, 2.4]) {
    lines.push([[0.39, height], [0.22, height]], [[-0.22, height], [-0.39, height]]);
  }
  for (const [from, to] of lines) {
    solid.bar(at(from, pane + 0.012), at(to, pane + 0.012), 0.009, LINE);
  }
  // The glass, from the window's one side to the other.
  for (const [first, second, third, fourth] of [[0, 1, 2, 9], [9, 2, 3, 8], [8, 3, 4, 7], [7, 4, 5, 6]]) {
    marks.plate([first, second, third, fourth].map((index) => { return at(WINDOW[index], pane); }), CLEAR);
  }
}
