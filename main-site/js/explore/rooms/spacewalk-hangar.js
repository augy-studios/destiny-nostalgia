// Explore: the hangar at the end of the way outside: a long hall behind a round
// hatch, with leaning white ribs, a bench along each wall, crates, and a machine
// on a table. The door at its far end leads on into the station.
import { HANGAR } from "./spacewalk-plan.js";
import { KINDS } from "./spacewalk-welder.js";
import { DARK, FRAME, GREY, WHITE, lampLook } from "./spacewalk-hull.js";

const PALE = { colour: [0.72, 0.74, 0.77], kind: KINDS.hull, open: 1 };
const PANEL = { colour: [0.5, 0.52, 0.56], kind: KINDS.hull, open: 1 };
const FLOOR = { colour: [0.31, 0.35, 0.35], kind: KINDS.hull, open: 1 };
const BLACK = { colour: [0.05, 0.055, 0.065], kind: KINDS.steel, open: 1 };
const PAINT = { colour: [0.9, 0.93, 0.93], kind: KINDS.steel, open: 1 };

// A flat end that looks along z: its plates run up and across.
function upright([x, y]) {
  return [x, y];
}

// The hall from outside: a white block with the round hatch in its mouth.
function buildShell(welder, ring) {
  const { left, right, floor, roof, front, back } = HANGAR;
  const { detail } = welder;
  const sides = [16, 24, 40][detail];
  // Its white shell, with a mouth round the hatch.
  const outline = [
    [left - 3, floor - 4.6], [left - 5.4, floor - 1.6], [left - 5.6, roof - 1.4], [left - 2, roof + 5.4], [-5, roof + 8.4], [right + 2, roof + 9.4], [right + 15, roof + 4], [right + 17, floor - 1], [right + 12, floor - 5.6],
  ];
  const middle = [0, -0.2];
  const rows = [[front + 2.6, 0.7], [front, 0.93], [front - 3, 1], [back + 2, 1], [back - 4, 1.04], [back - 16, 1.3]].map(([z, share]) => {
    return outline.map(([x, y]) => {
      return [middle[0] + (x - middle[0]) * share, middle[1] + (y - middle[1]) * share, z];
    });
  });
  welder.skin(rows, WHITE, { isRound: true, sharp: 0.8 });
  // From its mouth to the round frame of the hatch.
  const hatch = 2.9;
  const mouth = [];
  for (let index = 0; index < sides; index += 1) {
    const angle = (index / sides) * Math.PI * 2;
    const way = [Math.cos(angle), Math.sin(angle)];
    ring.push([way[0] * hatch, middle[1] + way[1] * hatch, front + 2.2]);
    let far = 40;
    outline.forEach(([x, y], corner) => {
      const next = outline[(corner + 1) % outline.length];
      const one = [x * 0.7, (y - middle[1]) * 0.7];
      const edge = [next[0] * 0.7 - one[0], (next[1] - middle[1]) * 0.7 - one[1]];
      const under = way[0] * edge[1] - way[1] * edge[0];
      if (Math.abs(under) < 0.0001) {
        return;
      }
      const reach = (one[0] * edge[1] - one[1] * edge[0]) / under;
      const share = (one[0] * way[1] - one[1] * way[0]) / under;
      if (reach > 0 && share >= -0.001 && share <= 1.001) {
        far = Math.min(far, reach);
      }
    });
    mouth.push([way[0] * far, middle[1] + way[1] * far, front + 2.6]);
  }
  welder.skin([mouth, ring], GREY, { isRound: true, sharp: 0.9, sheetAt: upright });
  welder.turned([0, middle[1], front + 2.9], [0, 0, -1], [[0, 3.5], [0, 2.95], [0.5, 2.8], [2.9, 2.8], [3, 3.5]], sides, { colour: [0.5, 0.53, 0.58], kind: KINDS.steel, open: 1 });
  welder.turned([0, middle[1], front + 2.98], [0, 0, 1], [[-0.1, 3.86], [0.1, 3.8], [0.1, 3.5]], sides, DARK);
  // The door has rolled aside: half of its round leaf shows.
  welder.turned([4.6, middle[1], front + 1.2], [0, 0, 1], [[0, 0.02], [0, 2.8], [0.4, 2.8], [0.46, 1.9], [0.3, 1.8], [0.3, 0.02]], sides, GREY, { sheetAt: upright });
}

// A white crate with a lid, corners and a dark latch.
function buildCrate(welder, x, y, z, wide, deep) {
  welder.box([x, y + 0.36, z], [wide, 0.66, deep], PALE, "bottom");
  welder.box([x, y + 0.74, z], [wide + 0.05, 0.2, deep + 0.05], PAINT);
  welder.box([x, y + 0.62, z], [wide + 0.015, 0.03, deep + 0.015], BLACK);
  welder.box([x, y + 0.05, z], [wide + 0.02, 0.1, deep + 0.02], GREY);
  for (const share of [-0.32, 0.32]) {
    welder.box([x + wide * share, y + 0.58, z], [0.16, 0.2, deep + 0.1], BLACK);
  }
}

// One long wall: a bench over a dark gap, leaning panels, and ribs before them.
function buildWall(welder, sign) {
  const { right, floor, roof, front, back } = HANGAR;
  const { detail } = welder;
  const at = (x, y, z) => {
    return [sign * x, y, z];
  };
  const bench = floor + 1.25;
  const start = front - 0.1;
  welder.quad(at(right - 0.2, floor, start), at(right - 0.2, floor, back), at(right - 0.2, bench, back), at(right - 0.2, bench, start), BLACK);
  // The bench has a rounded edge; short dark legs stand in the gap.
  welder.skin([start, back].map((z) => {
    return [at(right - 1.5, bench - 0.34, z), at(right - 1.86, bench - 0.26, z), at(right - 1.94, bench - 0.12, z), at(right - 1.84, bench, z), at(right - 0.1, bench + 0.06, z)];
  }), PALE, { sharp: 0.5 });
  welder.quad(at(right - 1.5, bench - 0.34, start), at(right - 1.5, bench - 0.34, back), at(right - 0.2, bench - 0.6, back), at(right - 0.2, bench - 0.6, start), BLACK);
  for (let z = start - 1.2; z > back; z -= [5.6, 2.8, 1.4][detail]) {
    welder.bar(at(right - 1.55, bench - 0.34, z), at(right - 0.9, floor, z - 0.3), 0.12, 0.2, FRAME, { up: [0, 0, 1] });
  }
  // The panels, curved in to the ceiling.
  const profile = [[right - 0.1, bench], [right - 0.16, bench + 0.5], [right - 1.5, roof - 2], [right - 2, roof - 1.1], [right - 2.8, roof - 0.35], [right - 3.8, roof]];
  welder.skin([start, back].map((z) => {
    return profile.map(([x, y]) => {
      return at(x, y, z);
    });
  }), PANEL, { sharp: 0.72 });
  // Ribs that grow out of the bench: broad at the foot, bent at the top.
  const spine = [[right - 1.3, bench - 0.02, 1.5], [right - 1.05, bench + 0.5, 1.0], [right - 2.05, roof - 2.1, 0.74], [right - 2.5, roof - 1.2, 0.74], [right - 3.3, roof - 0.5, 0.74], [right - 4.4, roof - 0.1, 0.74]];
  for (let z = start - 3.4; z > back + 2; z -= 6.2) {
    const rows = spine.map(([x, y, wide], index) => {
      const [outX, outY] = profile[index];
      const half = wide / 2;
      return [at(outX, outY, z + half + 0.16), at(x + 0.12, y + 0.02, z + half), at(x, y, z + half - 0.14), at(x, y, z - half + 0.14), at(x + 0.12, y + 0.02, z - half), at(outX, outY, z - half - 0.16)];
    });
    welder.skin(rows, PALE, { sharp: 0.62 });
    // A black case leans at its foot.
    welder.skin([z + 0.95, z + 0.5].map((edge) => {
      return [at(right - 1.5, bench, edge), at(right - 1.35, bench + 0.85, edge), at(right - 0.7, bench + 1.1, edge), at(right - 0.3, bench, edge)];
    }), BLACK, { isRound: true, sharp: 0.9 });
    if (detail > 0) {
      // A handle of bent tube on the bench.
      welder.pipe([at(right - 1.6, bench, z - 2), at(right - 1.65, bench + 0.95, z - 2.05), at(right - 1.65, bench + 1.05, z - 2.2), at(right - 1.65, bench + 1.05, z - 3.6), at(right - 1.65, bench + 0.95, z - 3.75), at(right - 1.6, bench, z - 3.8)], 0.045, FRAME, 6);
      // Slim joints and a cross on the panel between two ribs.
      const height = bench + 1.9;
      const depth = right - 0.75;
      welder.box(at(depth, height, z - 3.1), [0.05, 0.62, 0.14], BLACK);
      welder.box(at(depth, height, z - 3.1), [0.05, 0.14, 0.62], BLACK);
    }
  }
}

// What runs along the ceiling: two rows of pale glass tubes in black hoops, a
// thin line of light, and the lamps.
function buildCeiling(welder) {
  const { right, roof, front, back } = HANGAR;
  const { detail } = welder;
  const start = front - 0.1;
  const edge = right - 3.8;
  const black = { colour: [0.085, 0.09, 0.1], kind: KINDS.hull, open: 1 };
  welder.quad([-edge, roof, start], [edge, roof, start], [edge, roof, back], [-edge, roof, back], black, [[-edge, 0], [edge, 0], [edge, start - back], [-edge, start - back]]);
  for (const sign of [-1, 1]) {
    welder.bar([sign * 1.75, roof - 0.12, start - 1], [sign * 1.75, roof - 0.12, back + 4], 0.18, 0.24, BLACK, { hasEnds: true });
    for (let z = start - 1.4; z > back + 5; z -= 1.9) {
      welder.turned([sign * 1.15, roof - 0.42, z], [0, 0, -1], [[0, 0.02], [0.02, 0.27], [1.5, 0.27], [1.52, 0.02]], [6, 10, 14][detail], lampLook([0.42, 0.74, 0.84], 0.2));
      welder.turned([sign * 1.15, roof - 0.42, z - 1.54], [0, 0, -1], [[0, 0.02], [0, 0.34], [0.32, 0.34], [0.32, 0.02]], [6, 10, 14][detail], BLACK);
    }
  }
  for (let z = start - 2.4; z > back + 5; z -= 5.7) {
    welder.pipe([[-1.75, roof - 0.1, z], [-1.62, roof - 0.86, z], [-1.3, roof - 0.98, z], [1.3, roof - 0.98, z], [1.62, roof - 0.86, z], [1.75, roof - 0.1, z]], 0.07, FRAME, 6);
    welder.box([0, roof - 1.02, z], [2.4, 0.06, 0.14], lampLook([0.66, 1, 0.94], 0.62));
  }
  welder.box([2.6, roof - 0.08, -152], [0.12, 0.1, 30], lampLook([0.6, 1, 0.9], 0.8));
  // The broad lamp over the machine, in two leaves, and smaller ones by the walls.
  for (const [x, y] of [[-0.3, roof - 0.55], [0.4, roof - 0.32]]) {
    welder.box([x, y, -176], [6.4, 0.16, 1.5], BLACK);
    welder.box([x, y - 0.1, -176], [6.2, 0.08, 1.3], lampLook([0.92, 0.96, 1], 0.92));
  }
  for (const [x, z] of [[-6.7, -143], [6.7, -149], [-6.7, -161], [6.7, -167]]) {
    welder.box([x, roof - 0.26, z], [0.7, 0.18, 2.5], GREY);
    welder.box([x, roof - 0.38, z], [0.5, 0.08, 2.2], lampLook([0.94, 0.97, 1], 0.8));
  }
}

// The machine: a black ribbed tank that lies on a white table, with a fat white
// pipe that bends down before it.
function buildMachine(welder) {
  const { floor } = HANGAR;
  const { detail } = welder;
  const sides = [12, 20, 32][detail];
  const table = floor + 1.1;
  welder.box([0, table - 0.12, -167.6], [6.2, 0.26, 10.6], PALE);
  welder.box([0, table + 0.02, -167.6], [6.3, 0.05, 10.7], PAINT);
  for (const x of [-2.6, 0, 2.6]) {
    for (const z of [-163.2, -167.6, -172]) {
      welder.box([x, floor + 0.44, z], [0.5, 0.88, 0.9], GREY);
    }
  }
  const height = table + 1.35;
  const rings = [[0, 0.02], [0, 0.9], [0.2, 1.12], [0.5, 1.2]];
  for (let far = 1.1; far < 6.4; far += 0.9) {
    rings.push([far, 1.2], [far + 0.04, 1.13], [far + 0.14, 1.13], [far + 0.18, 1.2]);
  }
  rings.push([6.8, 1.2], [7.1, 1], [7.1, 0.02]);
  welder.turned([0, height, -165.2], [0, 0, -1], rings, sides, { colour: [0.13, 0.14, 0.16], kind: KINDS.steel, open: 1 });
  welder.turned([0, height, -164.9], [0, 0, -1], [[0, 0.62], [0.1, 1], [0.36, 1.04], [0.4, 0.7]], sides, GREY);
  for (const z of [-166.4, -170.4]) {
    welder.box([0, table + 0.2, z], [2, 0.5, 0.5], GREY);
  }
  // The pipe: out of the tank, round a bend and down on the table.
  const bend = [];
  const rows = [6, 9, 14][detail];
  for (let index = 0; index <= rows; index += 1) {
    const angle = (index / rows) * Math.PI * 0.5;
    const middle = [0, height - 0.85 + Math.cos(angle) * 0.85, -164.6 + Math.sin(angle) * 0.85];
    const line = [];
    for (let side = 0; side < sides; side += 1) {
      const around = (side / sides) * Math.PI * 2;
      const up = Math.sin(around) * 0.55;
      line.push([Math.cos(around) * 0.55, middle[1] + Math.cos(angle) * up, middle[2] + Math.sin(angle) * up]);
    }
    bend.push(line);
  }
  bend.push(bend[bend.length - 1].map(([x, , z]) => {
    return [x, table, z];
  }));
  welder.skin(bend, PAINT, { isRound: true, sharp: 0.4 });
  for (const [x, z] of [[2.2, -164.4], [-2.2, -169]]) {
    buildCrate(welder, x, table + 0.03, z, 1, 0.8);
  }
}

export function buildHangar(welder) {
  const ring = [];
  buildShell(welder, ring);
  const { left, right, floor, roof, front, back } = HANGAR;
  const { detail } = welder;
  const start = front - 0.1;
  welder.quad([left, floor, start], [right, floor, start], [right, floor, back], [left, floor, back], FLOOR, [[left, 0], [right, 0], [right, start - back], [left, start - back]]);
  buildWall(welder, -1);
  buildWall(welder, 1);
  buildCeiling(welder);
  buildMachine(welder);
  // Both ends, with a round hole in each; the far one is filled by the door.
  const middleY = -0.2;
  for (const z of [start - 0.05, back]) {
    const hole = ring.map(([x, y]) => {
      return [x, y, z];
    });
    const outer = ring.map(([x, y]) => {
      const wayY = y - middleY;
      let reach = right / Math.max(Math.abs(x), 0.001);
      if (wayY > 0) {
        reach = Math.min(reach, (roof + 0.1 - middleY) / wayY);
      } else {
        reach = Math.min(reach, (middleY - floor) / Math.max(-wayY, 0.001));
      }
      return [x * reach, middleY + wayY * reach, z];
    });
    welder.skin([hole, outer], PANEL, { isRound: true, sharp: 0.99, sheetAt: upright });
  }
  welder.box([0, middleY, back + 0.02], [6, 6, 0.1], GREY);
  welder.box([0, floor + 1.7, back + 0.2], [3.4, 3.4, 0.5], PALE);
  welder.box([0, floor + 1.55, back + 0.42], [2.5, 2.9, 0.12], BLACK);
  welder.box([0, floor + 1.45, back + 0.5], [0.06, 2.7, 0.06], GREY);
  welder.box([0, floor + 3.2, back + 0.5], [2.6, 0.1, 0.1], lampLook([1, 0.2, 0.13], 0.9));
  for (const x of [-7.4, -5, 5, 7.4]) {
    welder.box([x, 0.6, back + 0.08], [0.14, 0.66, 0.06], BLACK);
    welder.box([x, 0.6, back + 0.08], [0.66, 0.14, 0.06], BLACK);
  }
  // White marks on the floor: a bar whose end is cut into arrows, and an anchor.
  const high = floor + 0.012;
  const flat = (corners, look) => {
    const [one, two, three, four] = corners.map(([x, z]) => {
      return [x, high, z];
    });
    welder.quad(one, two, three, four, look);
  };
  flat([[-1.9, -145], [2.6, -145], [2.6, -146], [-1.9, -146]], PAINT);
  for (const x of [-2.2, -2.75, -3.3]) {
    flat([[x, -145], [x + 0.28, -145], [x - 0.12, -145.5], [x - 0.4, -145.5]], PAINT);
    flat([[x - 0.4, -145.5], [x - 0.12, -145.5], [x + 0.28, -146], [x, -146]], PAINT);
  }
  flat([[0.36, -146], [0.64, -146], [0.6, -149], [0.4, -149]], PAINT);
  flat([[-0.9, -149.5], [0.5, -148.9], [1.9, -149.5], [0.5, -149.9]], PAINT);
  // Sunk grids in the floor.
  for (const [x, z, wide, long] of [[-6, -138.4, 4.2, 6], [4.6, -153, 3.4, 5], [-4.8, -158, 3, 4]]) {
    flat([[x - wide / 2, z + long / 2], [x + wide / 2, z + long / 2], [x + wide / 2, z - long / 2], [x - wide / 2, z - long / 2]], { colour: [0.02, 0.022, 0.026], kind: KINDS.steel, open: 1 });
    welder.quad([x - wide / 2, high + 0.02, z + long / 2], [x + wide / 2, high + 0.02, z + long / 2], [x + wide / 2, high + 0.02, z - long / 2], [x - wide / 2, high + 0.02, z - long / 2], { ...FLOOR, kind: KINDS.slots }, [[0, 0], [0, wide], [long, wide], [long, 0]]);
  }
  // Crates in stacks: how far from the middle, how high up, where, and their size.
  const crates = [
    [-6.4, 0, -147, 2, 1.4], [-6.4, 1, -147, 2, 1.4], [-4.2, 0, -147.4, 1.6, 1.2], [-4.2, 1, -147.4, 1.6, 1.2], [-4.6, 0, -150, 1.5, 1.1], [6.4, 0, -145, 3, 1.4], [6.4, 1, -145.1, 3, 1.3], [6.8, 0, -147.4, 2, 1.4],
    [6.8, 1, -147.4, 2, 1.4], [6.8, 0, -149.2, 2, 1.4], [6.8, 1, -149.2, 2, 1.4], [7, 0, -160, 2, 1.4], [5.6, 0, -161.8, 1.5, 1.1], [-7, 0, -163, 2, 1.4], [-7, 1, -163, 2, 1.4], [-5.8, 0, -174, 2.2, 1.4], [6.6, 0, -176, 2.2, 1.4], [6.6, 1, -176, 2.2, 1.4],
  ];
  for (const [x, up, z, wide, deep] of crates) {
    buildCrate(welder, x, floor + up * 0.85, z, wide, deep);
  }
  if (detail > 0) {
    // Small things on the benches.
    for (let index = 0; index < 8; index += 1) {
      const x = (index % 2) * 2 - 1;
      welder.box([x * (right - 1.05), floor + 1.45, front - 6.4 - index * 6.1], [0.5, 0.3, 0.8], GREY);
    }
  }
}
