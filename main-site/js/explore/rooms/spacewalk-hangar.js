// Explore: the white hall of the Morning Star: a long hall behind a wide mouth,
// with leaning white ribs, a bench along each wall, crates, and a machine on a
// table. It is measured by itself, along its own -z (see HALL in the plan); a door
// on the stage at its end leads on into the station.
import { HALL, MOUTH } from "./spacewalk-plan.js";
import { KINDS } from "./spacewalk-welder.js";
import { FRAME, GREY, lampLook } from "./spacewalk-hull.js";
import { buildCrate, buildDoorway } from "./spacewalk-parts.js";

const PALE = { colour: [0.72, 0.74, 0.77], kind: KINDS.hull, open: 1 };
const PANEL = { colour: [0.5, 0.52, 0.56], kind: KINDS.hull, open: 1 };
const FLOOR = { colour: [0.31, 0.35, 0.35], kind: KINDS.hull, open: 1 };
// How high the stage at the end is, and how far it reaches into the hall.
const STAGE = { high: 0.8, long: 6.4 };
const BLACK = { colour: [0.05, 0.055, 0.065], kind: KINDS.steel, open: 1 };
const PAINT = { colour: [0.9, 0.93, 0.93], kind: KINDS.steel, open: 1 };

// A stretch of one long wall: a bench over a dark gap, leaning panels, and ribs before them.
function buildWall(welder, sign, start, back) {
  const { right, floor, roof } = HALL;
  const { detail } = welder;
  const at = (x, y, z) => {
    return [sign * x, y, z];
  };
  const bench = floor + 1.25;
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
  for (let z = start - 3.4; z > back + 0.9; z -= 6.2) {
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
  const { right, roof, front, back } = HALL;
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
  const { floor } = HALL;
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
  const { left, right, floor, roof, front, back } = HALL;
  const { detail } = welder;
  const start = front - 0.1;
  welder.quad([left, floor, start], [right, floor, start], [right, floor, back], [left, floor, back], FLOOR, [[left, 0], [right, 0], [right, start - back], [left, start - back]]);
  buildWall(welder, -1, start, back);
  buildWall(welder, 1, start, back);
  buildCeiling(welder);
  buildMachine(welder);
  // The mouth at the front, and the wall behind the stage with its door.
  buildDoorway(welder, { middle: [0, floor + MOUTH.high / 2], half: [MOUTH.half, MOUTH.high / 2], round: 0.9, z: start, deep: 1.2, frame: PALE, wall: PANEL, box: [left, right, floor, roof] });
  const high = STAGE.high;
  buildDoorway(welder, { middle: [0, floor + high + 1.8], half: [2.4, 1.78], round: 0.8, z: back, deep: 0.8, frame: BLACK, wall: PANEL, box: [left, right, floor, roof] });
  welder.box([0, floor + high / 2, back + STAGE.long / 2], [right * 2 - 0.4, high, STAGE.long], { ...PALE, colour: [0.76, 0.66, 0.67] });
  welder.box([0, floor + high - 0.05, back + STAGE.long + 0.1], [right * 2 - 3.6, 0.3, 0.4], PAINT);
  for (let x = -8.4; x <= 8.4; x += 1.4) {
    welder.box([x, floor + 0.3, back + STAGE.long + 0.1], [0.16, 0.6, 0.3], FRAME);
  }
  welder.box([0, floor + high + 0.05, back + 2.2], [7.4, 0.1, 2.6], { colour: [0.2, 0.15, 0.15], kind: KINDS.steel, open: 1 });
  welder.box([0, floor + high + 0.12, back + 2.2], [6.8, 0.04, 2], GREY);
  for (const x of [-4, 4]) {
    // A round lock beside the door, half behind the frame.
    welder.turned([x, floor + high + 1.8, back + 0.1], [0, 0, 1], [[0, 1.3], [0.14, 1.26], [0.16, 0.9], [0.1, 0.86], [0.12, 0.3], [0.2, 0.26], [0.2, 0.02]], 10 + detail * 8, GREY);
    welder.box([x, floor + 3.8, back + 0.14], [2, 0.3, 0.2], BLACK);
    welder.box([x * 1.75, floor + high + 0.5, back + 3.4], [1.8, 1, 1.2], PAINT);
  }
  welder.box([0, floor + high + 4.3, back + 0.6], [6.6, 0.2, 0.24], lampLook([1, 0.34, 0.36], 1));
  for (const x of [-7.4, -5, 5, 7.4]) {
    welder.box([x, 0.6, back + 0.08], [0.14, 0.66, 0.06], BLACK);
    welder.box([x, 0.6, back + 0.08], [0.66, 0.14, 0.06], BLACK);
  }
  // White marks on the floor: a bar whose end is cut into arrows, and an anchor.
  const ground = floor + 0.012;
  const flat = (corners, look) => {
    const [one, two, three, four] = corners.map(([x, z]) => {
      return [x, ground, z];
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
  // A long star on the way in, an orange mark, and dark and pale stripes beside
  // the table.
  flat([[-0.5, -134.4], [0.5, -134.4], [0.14, -138], [-0.14, -138]], PAINT);
  flat([[-2.6, -138.6], [0, -138.1], [2.6, -138.6], [0, -139.1]], PAINT);
  flat([[-0.3, -138.6], [0.3, -138.6], [0, -142.6], [0, -142.6]], PAINT);
  flat([[3.4, -135], [4.2, -135], [4.2, -135.8], [3.4, -135.8]], { colour: [0.95, 0.42, 0.08], kind: KINDS.steel, open: 1 });
  for (const sign of [-1, 1]) {
    for (const [out, wide, from] of [[4.4, 0.7, -162], [5.6, 0.5, -163.4], [6.6, 0.8, -162.6]]) {
      flat([[sign * (out + wide), from], [sign * out, from - 0.8], [sign * out, from - 12.6], [sign * (out + wide), from - 11.8]], { colour: [0.5, 0.52, 0.55], kind: KINDS.steel, open: 1 });
    }
  }
  // Sunk grids in the floor.
  for (const [x, z, wide, long] of [[-6, -138.4, 4.2, 6], [4.6, -153, 3.4, 5], [-4.8, -158, 3, 4]]) {
    flat([[x - wide / 2, z + long / 2], [x + wide / 2, z + long / 2], [x + wide / 2, z - long / 2], [x - wide / 2, z - long / 2]], { colour: [0.02, 0.022, 0.026], kind: KINDS.steel, open: 1 });
    welder.quad([x - wide / 2, ground + 0.02, z + long / 2], [x + wide / 2, ground + 0.02, z + long / 2], [x + wide / 2, ground + 0.02, z - long / 2], [x - wide / 2, ground + 0.02, z - long / 2], { ...FLOOR, kind: KINDS.slots }, [[0, 0], [0, wide], [long, wide], [long, 0]]);
  }
  // Crates in stacks: how far from the middle, how high up, where, and their size.
  const crates = [
    [-6.4, 0, -147, 2, 1.4], [-6.4, 1, -147, 2, 1.4], [-4.2, 0, -147.4, 1.6, 1.2], [-4.2, 1, -147.4, 1.6, 1.2], [-4.6, 0, -150, 1.5, 1.1], [6.4, 0, -145, 3, 1.4], [6.4, 1, -145.1, 3, 1.3], [6.8, 0, -147.4, 2, 1.4],
    [6.8, 1, -147.4, 2, 1.4], [6.8, 0, -149.2, 2, 1.4], [6.8, 1, -149.2, 2, 1.4], [7, 0, -160, 2, 1.4], [5.6, 0, -161.8, 1.5, 1.1], [-7, 0, -163, 2, 1.4], [-7, 1, -163, 2, 1.4], [-5.8, 0, -174, 2.2, 1.4], [6.6, 0, -175, 2.2, 1.4], [6.6, 1, -175, 2.2, 1.4],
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
