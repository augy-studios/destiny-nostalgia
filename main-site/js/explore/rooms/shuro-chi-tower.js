// Explore: the tower of the First Spire (see shuro-chi.js): the floors, the
// arches at their rims, the pergolas, and the drum with its three halls.

import { BOWLS, BOWL_REACH, DAIS_REACH, DOORS, DOOR_HALF, DOOR_HEIGHT, DRUM, DRUM_TOP, FLOORS, HOLE_REACH, LOBE_REACH, MAIN_REACH, PERGOLAS, PLATE_STEP, PLATFORMS, RINGS, SLAB, angleOf, rimAt } from "./shuro-chi-plan.js";
import { KIND, addArch, addBox, addDisc, addDoorFrame, addDrawn, addFootBlade, addPanel, addPost, addRoundWall, addTube, addTurned, joinRows } from "./shuro-chi-shapes.js";

const FULL = Math.PI * 2;
// Where the pictures are on their sheet: [left, foot, width, height].
export const RECTS = {
  dais: [0, 0.5, 0.5, 0.5],
  stars: [0.5, 0.5, 0.5, 0.5],
  panel: [0.004, 0.004, 0.152, 0.492],
  window: [0.17, 0.004, 0.152, 0.492],
  gate: [0.336, 0.004, 0.152, 0.492],
  // The plain plaster over the blind door of a window.
  plaster: [0.17, 0.31, 0.152, 0.186],
  snake: [0.5, 0.25, 0.25, 0.25],
  fish: [0.75, 0, 0.25, 0.25],
  plate: [0.75, 0.25, 0.25, 0.25],
  orbits: [0.5, 0, 0.25, 0.25],
};

// A floor: its upper side with the inlaid lines, and the ceiling under it.
export function addFloors(heap, detail) {
  const around = Math.round(60 + 60 * detail);
  const shares = [0, 0.5, 0.88, 1];
  FLOORS.forEach((height, floor) => {
    [[0, KIND.floor], [-SLAB, KIND.ceiling]].forEach(([shift, kind], layer) => {
      if (layer === 1 && floor === 0) {
        return;
      }
      const rows = shares.map((share) => {
        const row = [];
        for (let side = 0; side <= around; side += 1) {
          const angle = (side / around) * FULL;
          const reach = (rimAt(angle) - 0.02) * share;
          row.push(heap.corner(Math.cos(angle) * reach, height + shift, -Math.sin(angle) * reach, [kind, 1, 0, 1], floor, 0));
        }
        return row;
      });
      for (let index = 1; index < rows.length; index += 1) {
        if (layer === 0) {
          joinRows(heap, rows[index], rows[index - 1]);
        } else {
          joinRows(heap, rows[index - 1], rows[index]);
        }
      }
    });
  });
}

// The rim of every floor: a pale lip, a deep band of blue marble, and under the
// lowest floor two broad steps.
function addRims(heap, detail) {
  const line = [];
  const around = Math.round(66 + 118 * detail);
  for (let side = 0; side < around; side += 1) {
    const angle = (side / around) * FULL;
    const reach = rimAt(angle);
    line.push([Math.cos(angle) * reach, 0, -Math.sin(angle) * reach]);
  }
  // Draws the same outline at another height, `out` metres further out.
  function ring(height, profile, kind, tone) {
    addDrawn(heap, line.map((point) => {
      return [point[0], height, point[2]];
    }), profile, { kind, tone, moss: 0, open: 1, isClosed: true });
  }
  FLOORS.forEach((height, floor) => {
    ring(height, [[-0.5, 0], [-0.46, 0.08], [0.12, 0.08, true], [0.2, 0], [0.2, -0.1], [0.1, -0.16]], KIND.cream, 1.05);
    ring(height, [[0.1, -0.16], [0.14, -1.6], [0.04, -2.5]], KIND.teal, 1);
    ring(height, [[0.04, -2.5], [0.22, -2.54], [0.22, -2.66], [0.04, -2.86]], KIND.cream, 1);
    if (floor > 0) {
      ring(height, [[0.04, -2.86], [-0.5, -2.95], [-1.1, -2.6], [-1.6, -SLAB]], KIND.teal, 0.7);
      return;
    }
    ring(height, [[0.04, -2.86], [1.5, -2.88], [1.75, -2.96], [1.75, -3.14], [1.6, -3.2]], KIND.cream, 0.95);
    ring(height, [[1.6, -3.2], [1.6, -5.6], [1.4, -7]], KIND.teal, 0.9);
  });
}

// A slim square pillar. `pillar`: { x, y, z, turn, tall, half, tone, open, top }.
export function addPillar(heap, pillar, detail) {
  addPost(heap, Object.assign({ isPlain: detail < 0.5 }, pillar));
}

// The arches that carry the rim of the floors above. They stop where a pergola
// or the drum stands at the rim.
function addArcades(heap, detail) {
  const reach = MAIN_REACH - 1.1;
  const stops = [[PERGOLAS.south, LOBE_REACH - 0.9], [PERGOLAS.east, LOBE_REACH - 0.9], [PERGOLAS.north, LOBE_REACH - 0.9], [DRUM, DRUM.outer - 0.2]];
  const free = [];
  const count = 720;
  for (let step = 0; step < count; step += 1) {
    const angle = (step / count) * FULL;
    const x = Math.cos(angle) * reach;
    const z = -Math.sin(angle) * reach;
    free.push(!stops.some(([middle, radius]) => {
      return Math.hypot(x - middle.x, z - middle.z) < radius;
    }));
  }
  const spans = [];
  for (let step = 0; step < count; step += 1) {
    if (free[step] && !free[(step + count - 1) % count]) {
      let long = 0;
      while (free[(step + long) % count]) {
        long += 1;
      }
      spans.push([(step / count) * FULL, (long / count) * FULL]);
    }
  }
  const steps = Math.round(14 * detail) + 5;
  for (const floor of [0, 1]) {
    for (const [from, wide] of spans) {
      const bays = Math.max(1, Math.round((wide * reach) / 12.5));
      for (let bay = 0; bay <= bays; bay += 1) {
        const angle = from + (wide * bay) / bays;
        addPillar(heap, { x: Math.cos(angle) * reach, y: FLOORS[floor], z: -Math.sin(angle) * reach, turn: angle, tall: 8.5, half: 0.3, tone: 1, open: 1 }, detail);
        if (bay === bays) {
          continue;
        }
        const next = from + (wide * (bay + 1)) / bays;
        addArch(heap, (share) => {
          const here = angle + (next - angle) * share;
          return [Math.cos(here) * reach, -Math.sin(here) * reach, Math.cos(here), -Math.sin(here)];
        }, { spring: FLOORS[floor] + 7.2, rise: 5.4, top: FLOORS[floor + 1] - 2.7, thick: 0.62, steps, tone: 1, open: 1 });
      }
    }
  }
}

// Round steps about a middle: `levels` is [reach, height], from the lowest up.
// `clip(x, z)` gives how far a corner may be moved to stay on the floor.
function addSteps(heap, middle, base, levels, around, clip) {
  let below = 0;
  for (const [reach, top] of levels) {
    const rows = [[reach + 0.02, below - 0.05], [reach, top - 0.16], [reach + 0.12, top - 0.15], [reach + 0.12, top - 0.02], [reach, top], [reach - 0.5, top + 0.004], [Math.max(0.05, reach - 4.2), top + 0.004]];
    let former = null;
    rows.forEach(([radius, height], index) => {
      const row = [];
      let kind = KIND.cream;
      let tone = 1;
      if (index < 2) {
        kind = KIND.teal;
        tone = 0.8;
      }
      if (index > 4) {
        kind = KIND.floor;
      }
      for (let side = 0; side <= around; side += 1) {
        const angle = (side / around) * FULL;
        const [x, z] = clip(middle.x + Math.cos(angle) * radius, middle.z - Math.sin(angle) * radius);
        row.push(heap.corner(x, base + height, z, [kind, tone, 0, 1], 5, 0));
      }
      // The kind changes only at an edge, so that no face is half one thing.
      if (former !== null && index !== 2 && index !== 5) {
        joinRows(heap, former, row);
      }
      former = row;
    });
    below = top;
  }
}

// Keeps a corner on its floor: what would hang over the rim is moved back to it.
function clipToRim(x, z) {
  const long = Math.hypot(x, z);
  const most = rimAt(angleOf(x, z)) - 0.05;
  if (long > most) {
    return [(x * most) / long, (z * most) / long];
  }
  return [x, z];
}

// Keeps a corner out of the drum.
function clipToDrum(x, z) {
  const long = Math.hypot(x - DRUM.x, z - DRUM.z);
  const least = DRUM.outer - 0.1;
  if (long < least && long > 0.01) {
    return [DRUM.x + ((x - DRUM.x) * least) / long, DRUM.z + ((z - DRUM.z) * least) / long];
  }
  return [x, z];
}

// Steps, and the round picture in the middle of a pergola's floor.
function addDais(heap, name, base, detail) {
  const pergola = PERGOLAS[name];
  const around = Math.round(22 + 50 * detail);
  const levels = RINGS[name].concat([[DAIS_REACH, 1]]).map(([reach, share]) => {
    return [reach, pergola.raise * share];
  });
  addSteps(heap, pergola, base, levels, around, clipToRim);
  addDisc(heap, { x: pergola.x, y: base + pergola.raise + 0.012, z: pergola.z, radius: 6.1, around, rect: RECTS.dais, open: 1, kind: KIND.picture });
}

// One pergola: six pillars, arches, and a low dome with a painted sky in it.
function addPergola(heap, name, floor, detail) {
  const pergola = PERGOLAS[name];
  const base = FLOORS[floor] + pergola.raise;
  const reach = 7.3;
  const around = Math.round(14 + 36 * detail);
  const toMiddle = Math.atan2(pergola.z, -pergola.x);
  const isBroken = name === "east" && floor === 2;
  const steps = Math.round(11 * detail) + 4;
  for (let index = 0; index < 6; index += 1) {
    const angle = toMiddle + ((index + 0.5) * Math.PI) / 3;
    addPillar(heap, { x: pergola.x + Math.cos(angle) * reach, y: base, z: pergola.z - Math.sin(angle) * reach, turn: angle, tall: 6.7, half: 0.18, tone: 1, open: 1 }, detail);
    if (detail > 0.5) {
      addFootBlade(heap, pergola.x + Math.cos(angle) * reach, base, pergola.z - Math.sin(angle) * reach, angle, 1);
    }
    if (isBroken && (index === 1 || index === 2)) {
      continue;
    }
    addArch(heap, (share) => {
      const here = angle + (Math.PI / 3) * share;
      return [pergola.x + Math.cos(here) * reach, pergola.z - Math.sin(here) * reach, Math.cos(here), -Math.sin(here)];
    }, { spring: base + 5.6, rise: 3, top: base + 9.3, thick: 0.38, steps, tone: 1, open: 1 });
  }
  const look = { x: pergola.x, y: base, z: pergola.z, moss: 0, open: 1, around };
  if (isBroken) {
    // What is left of the ring: a crooked piece, open to the sky.
    addTurned(heap, [[7, 9.3], [8.3, 9.2], [8.9, 9.7], [8.9, 10.2], [7.6, 10.5], [6.7, 10], [7, 9.3]], Object.assign({ kind: KIND.teal, tone: 0.62, from: toMiddle + Math.PI * 1.02, to: toMiddle + Math.PI * 2.42 }, look));
    return;
  }
  addTurned(heap, [[7.5, 9.3], [8.45, 9.42], [8.6, 9.6]], Object.assign({ kind: KIND.teal, tone: 0.6 }, look));
  addTurned(heap, [[8.6, 9.6], [8.74, 9.64], [8.74, 9.76], [8.56, 9.8]], Object.assign({ kind: KIND.cream, tone: 1 }, look));
  addTurned(heap, [[8.56, 9.8], [8.3, 10.7], [7.7, 11.2], [7.6, 11.36]], Object.assign({ kind: KIND.teal, tone: 0.7 }, look));
  addTurned(heap, [[7.6, 11.36], [7.72, 11.4], [7.7, 11.5], [7.4, 11.55]], Object.assign({ kind: KIND.cream, tone: 1 }, look));
  addTurned(heap, [[7.4, 11.55], [5.6, 12.3], [3.2, 12.95], [1, 13.25], [0.3, 13.5], [0.02, 13.6]], Object.assign({ kind: KIND.teal, tone: 0.66, waves: [24, 0.008] }, look));
  // Inside: a pale ring of light round the stars, with gaps in it.
  const lit = toMiddle + floor * 1.3;
  addTurned(heap, [[7.62, 9.3], [6.9, 9.32], [6.8, 9.6], [6.1, 9.75]], Object.assign({ kind: KIND.dark, tone: 1 }, look));
  addTurned(heap, [[6.1, 9.75], [6.02, 9.66], [5.9, 9.72], [5.92, 9.86]], Object.assign({ kind: KIND.warm, tone: 1 }, look, { from: lit, to: lit + 1.9 }));
  addTurned(heap, [[6.1, 9.75], [6.02, 9.66], [5.9, 9.72], [5.92, 9.86]], Object.assign({ kind: KIND.warm, tone: 1 }, look, { from: lit + 2.6, to: lit + 5.2 }));
  addDisc(heap, { x: pergola.x, y: base + 9.9, z: pergola.z, radius: 6.05, around, rect: RECTS.stars, open: 1, kind: KIND.picture, tone: 1 });
}

// Tall panels, pillars and doors on the outside of the drum.
function addDrumOutside(heap, detail) {
  const around = Math.round(44 + 72 * detail);
  const look = { x: DRUM.x, z: DRUM.z, moss: 0, open: 1, around };
  const bays = 12;
  [0, 1, 2].forEach((floor) => {
    const low = FLOORS[floor];
    let high = low + 16 - SLAB;
    if (floor === 2) {
      high = DRUM_TOP - 4.6;
    }
    const doors = DOORS.filter((door) => {
      return door[0] === floor;
    }).map((door) => {
      return door[1];
    });
    addRoundWall(heap, { x: DRUM.x, z: DRUM.z, radius: DRUM.outer, low, high, around, kind: KIND.plaster, tone: 1, open: 0.95, doors, doorHalf: DOOR_HALF, doorHeight: DOOR_HEIGHT });
    for (const angle of doors) {
      addDoorFrame(heap, { x: DRUM.x, z: DRUM.z, inner: DRUM.inner, outer: DRUM.outer, angle, doorHalf: DOOR_HALF, doorHeight: DOOR_HEIGHT, low, open: 1 });
    }
    for (let bay = 0; bay < bays; bay += 1) {
      const angle = 0.75 + (bay / bays) * FULL;
      const beside = angle + Math.PI / bays;
      const tall = high - low;
      addPillar(heap, { x: DRUM.x + Math.cos(beside) * (DRUM.outer + 0.2), y: low, z: DRUM.z - Math.sin(beside) * (DRUM.outer + 0.2), turn: beside, tall: tall - 0.02, half: 0.5, tone: 1.15, open: 1, top: 2.6 }, detail);
      const isDoor = doors.some((door) => {
        return Math.abs(Math.atan2(Math.sin(angle - door), Math.cos(angle - door))) < 0.3;
      });
      if (isDoor) {
        continue;
      }
      // Wide arches of plaster with a blind door; on the highest floor tall pale
      // panels stand between them.
      let rect = RECTS.window;
      let height = 12.9;
      let half = 0.222;
      if (floor === 2) {
        rect = RECTS.plaster;
        height = 24;
      }
      if (floor === 2 && bay % 2 === 1) {
        rect = RECTS.panel;
        height = 33.4;
        half = 0.19;
      }
      addPanel(heap, { x: DRUM.x, z: DRUM.z, radius: DRUM.outer, angle, half, low: low + 0.5, height, stand: 0.28, rect, open: 1, steps: Math.round(7 + 7 * detail) });
      addPanelFrame(heap, angle, low, height, half, detail);
    }
  });
  const top = DRUM_TOP - 4.6;
  // The crown: pale lines, a broad band of blue marble that leans out, and a
  // low roof.
  const wall = DRUM.outer;
  for (const [outline, kind, tone] of [
    [[[0, 0], [0.9, 0.05], [1, 0.2], [0.9, 0.32]], KIND.cream, 1],
    [[[0.9, 0.32], [1.4, 2.4], [2.1, 4.6]], KIND.teal, 1.1],
    [[[2.1, 4.6], [2.4, 4.66], [2.42, 4.9], [2, 5], [1.4, 5.3], [1.3, 5.5], [1, 5.55]], KIND.cream, 1],
    [[[1, 5.55], [-3, 7.4], [-9, 9.1], [-16, 10.2], [-19.6, 10.5]], KIND.teal, 0.95],
    [[[-19.6, 10.5], [-19.5, 11], [-20.6, 11.4], [-21.4, 12.6], [-21.98, 14]], KIND.cream, 1],
  ]) {
    addTurned(heap, outline.map(([out, up]) => {
      return [wall + out, top + up];
    }), Object.assign({ y: 0, kind, tone }, look));
  }
}

// The pale moulding round a panel.
function addPanelFrame(heap, angle, low, height, half, detail) {
  const steps = Math.round(8 + 8 * detail);
  const wide = half * DRUM.outer;
  const corners = [];
  // Adds a corner of the moulding: `aside` from -1 to 1, and its height.
  function put(aside, tall) {
    const here = angle + aside * (half + 0.012);
    const reach = DRUM.outer + 0.3;
    corners.push([DRUM.x + Math.cos(here) * reach, low + 0.5 + tall, DRUM.z - Math.sin(here) * reach, 0.2]);
  }
  put(-1, 0);
  for (let step = 0; step <= steps; step += 1) {
    const turn = (step / steps) * Math.PI;
    put(-Math.cos(turn), height - wide + (wide + 0.2) * Math.sin(turn));
  }
  put(1, 0);
  addTube(heap, corners, { kind: KIND.cream, tone: 1.05, moss: 0, open: 1, around: 3 });
}

// The three halls in the drum.
function addHalls(heap, detail) {
  const around = Math.round(32 + 48 * detail);
  const look = { x: DRUM.x, z: DRUM.z, moss: 0, around };
  // The outline of the stones before the pillars.
  let stone = [[1.3, 0], [1.3, 0.22, true], [1.12, 0.26], [1.1, 1.7], [1.2, 1.78], [1.2, 1.95], [1.02, 2.35], [0.62, 2.66], [0.02, 2.76]];
  if (detail < 0.5) {
    stone = [[1.25, 0], [1.12, 0.26], [1.14, 1.9], [0.8, 2.55], [0.02, 2.76]];
  }
  [0, 1, 2].forEach((floor) => {
    const low = FLOORS[floor];
    let high = low + 16 - SLAB;
    if (floor === 2) {
      high = low + 14.2;
    }
    const doors = DOORS.filter((door) => {
      return door[0] === floor;
    }).map((door) => {
      return door[1];
    });
    addRoundWall(heap, { x: DRUM.x, z: DRUM.z, radius: DRUM.inner, low, high, around, kind: KIND.plaster, tone: 0.5, open: 0.52, doors, doorHalf: DOOR_HALF, doorHeight: DOOR_HEIGHT });
    for (let index = 0; index < 8; index += 1) {
      const angle = 0.75 + Math.PI / 8 + (index * Math.PI) / 4;
      const x = DRUM.x + Math.cos(angle) * (DRUM.inner - 1.1);
      const z = DRUM.z - Math.sin(angle) * (DRUM.inner - 1.1);
      const tall = high - low;
      addPost(heap, { x, y: low, z, turn: angle, tall, half: 0.82, kind: KIND.dark, tone: 0.75, open: 0.6, top: 1.9, isPlain: detail < 0.5 });
      // A dark rounded stone stands before it, like a tomb.
      const stoneX = DRUM.x + Math.cos(angle) * (DRUM.inner - 2.3);
      const stoneZ = DRUM.z - Math.sin(angle) * (DRUM.inner - 2.3);
      addTurned(heap, stone, { x: stoneX, y: low, z: stoneZ, kind: KIND.dark, tone: 1.15, moss: 0, open: 0.6, around: Math.round(5 + 14 * detail) });
      // A low bronze bench between the pillars.
      const middle = angle + Math.PI / 8;
      const isAtDoor = doors.some((door) => {
        return Math.abs(Math.atan2(Math.sin(middle - door), Math.cos(middle - door))) < 0.3;
      });
      if (!isAtDoor) {
        addTurned(heap, [[DRUM.inner - 1.5, 0.05], [DRUM.inner - 1.5, 0.42], [DRUM.inner - 1.4, 0.5], [DRUM.inner - 0.1, 0.52]], { x: DRUM.x, y: low, z: DRUM.z, kind: KIND.dark, tone: 1.7, moss: 0, open: 0.6, around: 10, from: angle + 0.09, to: angle + Math.PI / 4 - 0.09 });
      }
    }
    // The three great discs high on the walls, in frames like petals.
    [0.75 + Math.PI, 0.75 + Math.PI * 0.5, 0.75 + Math.PI * 1.5].forEach((angle, index) => {
      let turn = angle;
      if (doors.some((door) => {
        return Math.abs(door - angle) < 0.3;
      })) {
        turn = angle - Math.PI / 4;
        if (floor === 2) {
          turn = angle - Math.PI;
        }
      }
      const reach = DRUM.inner - 0.55;
      const place = { x: DRUM.x + Math.cos(turn) * reach, y: low + 8.1, z: DRUM.z - Math.sin(turn) * reach };
      addDisc(heap, Object.assign({ radius: 2.3, around: Math.round(20 + 16 * detail), rect: [RECTS.snake, RECTS.fish, RECTS.snake][(index + floor) % 3], open: 0.6, kind: KIND.picture, wall: turn }, place));
      addCollar(heap, place, turn, low, high, detail);
      const frame = [];
      const petals = Math.round(14 + 16 * detail);
      for (let step = 0; step <= petals; step += 1) {
        const angleHere = (step / petals) * FULL;
        const wave = 3.25 + 0.22 * Math.abs(Math.sin(angleHere * 5));
        frame.push([place.x + Math.sin(turn) * Math.cos(angleHere) * wave, place.y + Math.sin(angleHere) * wave, place.z + Math.cos(turn) * Math.cos(angleHere) * wave, 0.2]);
      }
      if (detail >= 0.5) {
        addTube(heap, frame, { kind: KIND.dark, tone: 1.5, moss: 0, open: 0.6, around: 4 });
      }
    });
    addOrrery(heap, low, floor, detail);
    addPlates(heap, low, detail);
  });
  // The roof of the highest hall: a dark round sky with thin orbits.
  const high = FLOORS[2] + 14.2;
  addTurned(heap, [[DRUM.inner + 0.1, high - 0.1], [DRUM.inner - 1.6, high + 0.4], [14.5, high + 1.5]], Object.assign({ y: 0, kind: KIND.dark, tone: 0.8, open: 0.5 }, look));
  addDisc(heap, { x: DRUM.x, y: high + 1.49, z: DRUM.z, radius: 14.55, around, rect: RECTS.orbits, open: 0.6, kind: KIND.picture });
}

// What is round a disc on the wall: a sloping dark collar, and the tapering panel
// it hangs on, between two ribs.
function addCollar(heap, place, turn, low, high, detail) {
  const around = Math.round(16 + 24 * detail);
  const mark = [KIND.dark, 1.25, 0, 0.6];
  const rows = [[2.3, 0], [2.42, 0.16], [2.7, 0.22], [3.2, 0.05], [3.5, -0.4]].map(([radius, out]) => {
    const row = [];
    for (let side = 0; side <= around; side += 1) {
      const angle = (side / around) * FULL;
      const beside = Math.cos(angle) * radius;
      row.push(heap.corner(place.x + Math.sin(turn) * beside - Math.cos(turn) * out, place.y + Math.sin(angle) * radius, place.z + Math.cos(turn) * beside + Math.sin(turn) * out, mark, side, radius));
    }
    return row;
  });
  for (let index = 1; index < rows.length; index += 1) {
    joinRows(heap, rows[index - 1], rows[index]);
  }
  // [height, how far to each side] of the panel.
  const outline = [[0.05, 1.5], [2.6, 1.7], [4.6, 3.1], [7.6, 3.9], [11, 3.6], [high - low - 0.05, 2.6]];
  for (const side of [-1, 1]) {
    addTube(heap, outline.map(([height, wide]) => {
      const beside = side * wide;
      const away = DRUM.inner - Math.sqrt(DRUM.inner * DRUM.inner - wide * wide) + 0.14;
      const reach = DRUM.inner - away;
      return [DRUM.x + Math.cos(turn) * reach + Math.sin(turn) * beside, low + height, DRUM.z - Math.sin(turn) * reach + Math.cos(turn) * beside, 0.24];
    }), { kind: KIND.dark, tone: 1.1, moss: 0, open: 0.6, around: 4 });
  }
}

// Rings that cross each other high in a hall, some of violet light, with dark
// curves that hang between them and little lamps.
function addOrrery(heap, low, floor, detail) {
  const steps = Math.round(16 + 36 * detail);
  const middle = [DRUM.x, low + 10.6, DRUM.z];
  // [reach, how it leans, its turn, thickness, kind, from, to]
  const rings = [
    [11.4, 0.3, 0.4, 0.05, KIND.violet, 0, 1], [10.2, -0.34, 2.2, 0.13, KIND.dark, 0, 1], [8.4, 0.44, 4.1, 0.045, KIND.violet, 0.1, 0.72], [12.8, 0.18, 5.6, 0.1, KIND.dark, 0, 1],
    [7.4, 0.22, 1.2, 0.12, KIND.dark, 0, 1], [5.6, -0.6, 5.3, 0.045, KIND.violet, 0.3, 0.9], [4.6, 0.75, 3, 0.1, KIND.dark, 0, 1], [13.6, -0.14, 1.9, 0.09, KIND.dark, 0.05, 0.8], [9.4, -0.12, 0.9, 0.04, KIND.violet, 0.45, 0.98],
  ];
  // A place on a ring.
  function placeOn([radius, tilt, turn], angle) {
    const spin = turn + floor * 1.7;
    const across = Math.cos(angle) * radius;
    const along = Math.sin(angle) * radius;
    return [middle[0] + across * Math.cos(spin) - along * Math.sin(spin), middle[1] + across * Math.sin(tilt), middle[2] - across * Math.sin(spin) - along * Math.cos(spin)];
  }
  for (const ring of rings) {
    const [, , , thick, kind, from, to] = ring;
    const corners = [];
    for (let step = 0; step <= steps; step += 1) {
      corners.push(placeOn(ring, (from + ((to - from) * step) / steps) * FULL).concat(thick));
    }
    addTube(heap, corners, { kind, tone: 1.4, moss: 0, open: 0.6, around: 3 });
    // Two of the strips of light are pairs, with short rungs between them.
    if (thick === 0.05 || thick === 0.045) {
      addTube(heap, corners.map(([x, y, z, wide]) => {
        return [x, y + 0.42, z, wide * 0.7];
      }), { kind, tone: 1.4, moss: 0, open: 0.6, around: 3 });
      const every = Math.max(6, Math.round(steps / 14));
      for (let step = 0; step < steps; step += every) {
        const [x, y, z] = corners[step];
        addTube(heap, [[x, y - 0.3, z, 0.025], [x, y + 0.42, z, 0.025]], { kind, tone: 1.4, moss: 0, open: 0.6, around: 3 });
      }
    }
  }
  // Fine curves that sag from the ceiling.
  const curves = Math.round(3 + 5 * detail);
  const bends = Math.round(7 + 8 * detail);
  for (let curve = 0; curve < curves; curve += 1) {
    const from = curve * 1.9 + floor;
    const to = from + 1.7 + (curve % 3) * 0.5;
    const corners = [];
    for (let step = 0; step <= bends; step += 1) {
      const share = step / bends;
      const x = Math.cos(from) * 15 * (1 - share) + Math.cos(to) * 15 * share;
      const z = Math.sin(from) * 15 * (1 - share) + Math.sin(to) * 15 * share;
      corners.push([middle[0] + x, low + 14.2 - (4.4 + (curve % 4)) * Math.sin(share * Math.PI), middle[2] - z, 0.05]);
    }
    addTube(heap, corners, { kind: KIND.dark, tone: 1.2, moss: 0, open: 0.6, around: 3 });
  }
  // The stem, small worlds on the rings, and the lamps.
  addTurned(heap, [[0.12, -3.4], [0.5, -3], [0.16, -2.4], [0.16, 2.6], [0.7, 3.9]], { x: middle[0], y: middle[1], z: middle[2], kind: KIND.dark, tone: 1.5, moss: 0, open: 0.6, around: 6 });
  [[1, 0.7, 0.42, KIND.dark], [4, 3.6, 0.6, KIND.dark], [0, 5, 0.34, KIND.dark], [3, 1.4, 0.13, KIND.warm], [1, 2.6, 0.13, KIND.warm], [3, 4.4, 0.13, KIND.warm], [7, 2.2, 0.13, KIND.warm], [1, 5.2, 0.13, KIND.warm]].forEach(([index, angle, size, kind]) => {
    addBall(heap, placeOn(rings[index], angle + floor), size, kind, 1.7, 0.7, 6);
  });
}

// A ball.
export function addBall(heap, place, radius, kind, tone, open, around) {
  const outline = [];
  const rows = Math.max(5, Math.round(around * 0.7));
  for (let row = 0; row <= rows; row += 1) {
    const turn = -Math.PI / 2 + (row / rows) * Math.PI;
    outline.push([Math.max(0.005, Math.cos(turn) * radius), Math.sin(turn) * radius]);
  }
  addTurned(heap, outline, { x: place[0], y: place[1], z: place[2], kind, tone, moss: 0, open, around });
}

// Nine plates that glow, three by three: a low dark round with a picture of light
// on it, and a crown of thin upright needles that hovers over its rim.
function addPlates(heap, low, detail) {
  const around = Math.round(10 + 22 * detail);
  const needles = Math.round(8 + 40 * detail);
  for (let row = -1; row <= 1; row += 1) {
    for (let column = -1; column <= 1; column += 1) {
      const x = DRUM.x + (row + column) * PLATE_STEP;
      const z = DRUM.z + (row - column) * PLATE_STEP;
      addTurned(heap, [[1.62, 0], [1.6, 0.1], [1.42, 0.17], [1.3, 0.17]], { x, y: low, z, kind: KIND.dark, tone: 1.6, moss: 0, open: 0.8, around });
      addDisc(heap, { x, y: low + 0.17, z, radius: 1.31, around, rect: RECTS.plate, open: 0.8, kind: KIND.picture });
      addCrown(heap, x, low + 1.35, z, around, needles);
    }
  }
}

// A crown of light: two thin rings with needles between them.
function addCrown(heap, x, y, z, around, needles) {
  const look = { x, y, z, kind: KIND.green, tone: 1, moss: 0, open: 1, around };
  addTurned(heap, [[1.22, 0], [1.22, 0.022]], look);
  addTurned(heap, [[1.22, 0.24], [1.22, 0.262]], look);
  const mark = [KIND.green, 1, 0, 1];
  for (let needle = 0; needle < needles; needle += 1) {
    const angle = (needle / needles) * FULL;
    let half = 0.011;
    let tall = 0.13;
    if (needle % 4 === 0) {
      half = 0.022;
      tall = 0.24;
    }
    const places = [[-half, 0], [half, 0], [0, tall]].map(([aside, up]) => {
      return heap.corner(x + Math.cos(angle) * 1.22 - Math.sin(angle) * aside, y + up, z - Math.sin(angle) * 1.22 - Math.cos(angle) * aside, mark, 0, 0);
    });
    heap.face(places[0], places[1], places[2]);
  }
}

// The floating bowls that lead up through the halls, and the lips of the holes.
function addBowls(heap, detail) {
  const around = Math.round(10 + 22 * detail);
  BOWLS.forEach((bowls, floor) => {
    bowls.forEach(([x, z, share]) => {
      const y = FLOORS[floor] + share * 16;
      const look = { x: DRUM.x + x, y, z: DRUM.z + z, moss: 0, open: 0.75, around };
      addTurned(heap, [[0.02, -1.9], [0.9, -1.78], [1.62, -1.36], [2.06, -0.66], [2.2, -0.14], [2.3, -0.1], [BOWL_REACH, 0]], Object.assign({ kind: KIND.dark, tone: 1.1 }, look));
      addTurned(heap, [[BOWL_REACH, 0], [BOWL_REACH + 0.06, 0.1], [2.3, 0.14], [2.24, 0.02]], Object.assign({ kind: KIND.dark, tone: 2 }, look));
      addDisc(heap, { x: look.x, y: y + 0.02, z: look.z, radius: 2.26, around, rect: RECTS.dais, open: 0.7, kind: KIND.picture });
      // Three lines of violet light round its belly.
      for (const [reach, height] of [[1.78, -1.2], [1.88, -1.08], [1.96, -0.96]]) {
        addTurned(heap, [[reach, height], [reach + 0.02, height + 0.045]], Object.assign({ kind: KIND.violet, tone: 1 }, look));
      }
      // Zigzags under its lip.
      const teeth = Math.round(4 + 22 * detail);
      const line = [];
      for (let tooth = 0; tooth <= teeth * 2; tooth += 1) {
        const angle = (tooth / (teeth * 2)) * FULL;
        let reach = 2.23;
        let height = -0.2;
        if (tooth % 2 === 1) {
          reach = 2.14;
          height = -0.52;
        }
        line.push([look.x + Math.cos(angle) * reach, y + height, look.z - Math.sin(angle) * reach, 0.03]);
      }
      addTube(heap, line, { kind: KIND.dark, tone: 1.99, moss: 0, open: 0.75, around: 3 });
    });
    const last = bowls[3];
    addTurned(heap, [[HOLE_REACH, -SLAB], [HOLE_REACH - 0.05, -0.1], [HOLE_REACH, 0.12], [HOLE_REACH + 0.4, 0.12], [HOLE_REACH + 0.45, 0]], { x: DRUM.x + last[0], y: FLOORS[floor + 1], z: DRUM.z + last[1], kind: KIND.cream, tone: 0.9, moss: 0, open: 0.8, around: around + 8 });
  });
}

// Builds the whole tower into a heap.
export function addTower(heap, detail) {
  addRims(heap, detail);
  addArcades(heap, detail);
  for (const floor of [0, 1, 2]) {
    for (const name of ["south", "east", "north"]) {
      addDais(heap, name, FLOORS[floor], detail);
      addPergola(heap, name, floor, detail);
    }
  }
  addDrumOutside(heap, detail);
}
export function addInside(heap, detail) {
  addHalls(heap, detail);
  addBowls(heap, detail);
  // Low round steps before the drum, on every floor.
  for (const low of FLOORS) {
    for (const [x, z, reach, height] of PLATFORMS) {
      addSteps(heap, { x, z }, low, [[reach, height]], Math.round(26 + 40 * detail), clipToDrum);
    }
  }
}
