// Explore: the wall between the green hall and the Warpriest's, with the tall slit
// door in it: dark side faces with shining signs and cracks, stone bowls full of
// glowing splinters, bent buttresses, black folded feet of stone, and
// a balcony on each side. The film in the door is in warpriest-green.js.
import { addTurned } from "../../play/warpriest-scene-hall.js";
import { BALCONY, FLOOR, GREEN, SLIT, smooth } from "./warpriest-plan.js";

const X = GREEN.x;
const LEFT = GREEN.x - GREEN.half;
const RIGHT = GREEN.x + GREEN.half;
const PALE = 0xb4bfa6;
const STONE = 0x8d9a86;
const DARK = 0x56645a;
const TEAL = 0x7fe0c8;
// Which way a bar faces: into the green hall.
const TO_NEAR = [-1, 0, 0];

// Signs for the side faces, each a few strokes [from x, from y, to x, to y] in a square
// from -1 to 1. No two on one side are alike.
const SIGNS = [
  [[-0.9, -0.6, 0.9, 0.6], [-0.9, 0.6, 0.9, -0.6], [-0.55, 0, 0.55, 0], [0, 0.35, 0, 0.95], [0, -0.35, 0, -0.95]],
  [[-0.9, 0.45, 0.9, 0.45], [-0.5, 0.45, -0.85, -0.7], [0.5, 0.45, 0.85, -0.7], [-0.35, 0.05, 0.35, 0.05], [-0.2, 0.8, 0.2, 0.8]],
  [[-0.8, -0.75, 0, 0.1], [0.8, -0.75, 0, 0.1], [0, 0.1, 0, 0.9], [-0.75, 0.5, -0.25, 0.75], [0.75, 0.5, 0.25, 0.75], [-0.4, -0.75, 0.4, -0.75]],
  [[-0.85, 0.25, -0.3, 0.7], [-0.3, 0.7, 0.3, 0.7], [0.3, 0.7, 0.85, 0.25], [-0.85, 0.25, 0.85, 0.25], [0, 0.25, 0, -0.85], [-0.35, -0.5, 0.35, -0.5]],
  [[-0.7, 0.9, -0.7, -0.4], [0.7, 0.9, 0.7, -0.4], [-0.7, 0.2, 0.7, 0.2], [-0.7, -0.4, 0, -0.9], [0.7, -0.4, 0, -0.9]],
  [[-0.9, 0, 0.9, 0], [-0.55, 0.55, 0.55, 0.55], [-0.55, -0.55, 0.55, -0.55], [0, 0.95, 0, 0.55], [0, -0.55, 0, -0.95], [-0.3, 0, 0, 0.3], [0.3, 0, 0, 0.3]],
  [[0, 0.95, -0.7, -0.35], [0, 0.95, 0.7, -0.35], [-0.95, -0.35, 0.95, -0.35], [-0.3, -0.8, 0.3, -0.8]],
  [[-0.8, 0.8, 0.8, -0.2], [0.8, 0.8, -0.8, -0.2], [0, 0.3, 0, -0.9], [-0.5, -0.9, 0.5, -0.9]],
];

// The dark faces at both sides of the slit. They open towards the hall.
function addSideFaces(builder) {
  const { batch, random, amount } = builder;
  const tall = SLIT.top - FLOOR;
  const [wide, out] = [1.36, 1];
  const long = Math.hypot(wide, out);
  for (const side of [-1, 1]) {
    // From the edge of the slit, a place on the face: `across` metres out along it, at a height, and lifted off it.
    const inner = [SLIT.x + side * (SLIT.half + 0.02), GREEN.far + 0.05];
    const way = [(side * wide) / long, out / long];
    const facing = [-side * way[1], side * way[0]];
    const turn = Math.atan2(facing[0], facing[1]);
    function onFace(across, y, lift) {
      return [inner[0] + way[0] * across + facing[0] * lift, y, inner[1] + way[1] * across + facing[1] * lift];
    }
    batch("slate").box(long + 0.1, tall + 1.4, 0.3, { at: onFace(long / 2, (SLIT.top + FLOOR) / 2, -0.15), turn: [0, turn, 0], colour: 0x101c16, shine: 2 });
    for (const edge of [0.07, long - 0.07]) {
      batch("trim").box(0.13, tall + 1, 0.12, { at: onFace(edge, (SLIT.top + FLOOR) / 2, 0.04), turn: [0, turn, 0], colour: 0x2c4033, strip: "lips", shine: 2 });
    }
    // A thin line of light from one place on the face to another.
    function line([fromX, fromY], [toX, toY], thick, colour) {
      const span = Math.hypot(toX - fromX, toY - fromY);
      const roll = Math.atan2(toY - fromY, toX - fromX);
      let lean = roll;
      if (side < 0) {
        // The face at the left is counted from its other edge.
        lean = Math.PI - roll;
      }
      batch("shine").box(span + thick * 0.5, thick, 0.02, { at: onFace((fromX + toX) / 2, (fromY + toY) / 2, 0.025), turn: [0, turn, lean, "YXZ"], colour, worn: 0 });
    }
    SIGNS.forEach((strokes, index) => {
      const middle = [long / 2, FLOOR + 2.2 + index * 2.32];
      let sign = strokes;
      if (side > 0) {
        sign = SIGNS[(index + 3) % SIGNS.length];
      }
      for (const [fromX, fromY, toX, toY] of sign) {
        line([middle[0] + fromX * 0.33, middle[1] + fromY * 0.33], [middle[0] + toX * 0.33, middle[1] + toY * 0.33], 0.055, TEAL);
      }
    });
    // Cracks run between the signs, each a chain of short dim lines.
    for (let crack = 0; crack < amount(11, 8, 5); crack += 1) {
      let place = [0.15 + random() * (long - 0.3), FLOOR + 1 + random() * (tall - 2)];
      let course = random() * 6.28;
      for (let step = 0; step < amount(8, 6, 4); step += 1) {
        course += (random() - 0.5) * 1.5;
        const span = 0.12 + random() * 0.3;
        const next = [Math.min(long - 0.12, Math.max(0.12, place[0] + Math.cos(course) * span)), place[1] + Math.sin(course) * span];
        line(place, next, 0.014 + random() * 0.012, [0x2f6d60, 0x4b9c8a][step % 2]);
        place = next;
      }
    }
  }
}

// The pale strip outside of the dark faces, with a rough edge of short ribs, and
// the panels of plaster beside it, whose seams lean away from the door.
function addStrips(builder) {
  const { batch, bar, net, random, amount } = builder;
  const tall = SLIT.top - FLOOR;
  for (const side of [-1, 1]) {
    const x = SLIT.x + side * (SLIT.half + 1.98);
    batch("plaster").box(1.16, tall + 1.2, 1.06, { at: [x, (SLIT.top + FLOOR) / 2, GREEN.far + 0.5], colour: 0x7f8b74, shine: 0.6 });
    batch("trim").box(0.2, tall + 1, 0.12, { at: [x - side * 0.48, (SLIT.top + FLOOR) / 2, GREEN.far + 1.05], colour: PALE, strip: "lips" });
    const ribs = amount(86, 50, 16);
    for (let rib = 0; rib < ribs; rib += 1) {
      const long = 0.22 + random() ** 2 * 0.55;
      batch("trim").box(long, (tall / ribs) * (0.45 + random() * 0.35), 0.16 + random() * 0.18, { at: [x + side * (0.5 + long * 0.32), FLOOR + ((rib + 0.5) / ribs) * tall, GREEN.far + 0.98], colour: [PALE, STONE, 0x74826e][rib % 3], strip: ["lips", "pocked"][rib % 2] });
    }
    // At their foot the panels flare out into the hall.
    net("plaster", amount(8, 6, 4), amount(9, 7, 5), (across, up) => {
      const low = (1 - up) ** 2.4;
      return [X + side * (4.9 + across * 8.6), FLOOR - 0.5 + up * 9, GREEN.far + 0.03 + low * (1.5 - across * 0.5)];
    }, [X, FLOOR + 3, 80], { colour: 0x78856e, shine: 0.8 });
    for (const [from, to, high] of [[5.8, 8.4, 5.5], [8.2, 12.6, 5.6], [6, 7.2, 13], [7.6, 11.4, 14], [10.4, 15, 13]]) {
      const start = [X + side * from, FLOOR + 0.2 + Math.max(0, high - 6), GREEN.far + 0.2];
      const steps = 4;
      const line = [];
      for (let step = 0; step <= steps; step += 1) {
        const share = step / steps;
        const y = start[1] + share * 8.4;
        const low = Math.max(0, 1 - (y - FLOOR + 0.5) / 9) ** 2.4;
        line.push([start[0] + side * (to - from) * share, y, GREEN.far + 0.06 + low * 1.35]);
      }
      bar("trim", line, TO_NEAR, { wide: 0.13, deep: 0.12, colour: STONE, strip: "lips" });
    }
  }
}

// A torn bowl of stone on the wall, full of upright glowing splinters.
function addBowl(builder, side, glows) {
  const { batch, random, amount, THREE, kit } = builder;
  const [x, y, z] = [X + side * 6.1, FLOOR + 1.05, GREEN.far + 1.85];
  addTurned(kit, batch("trim"), [x, 0, z], [[0.08, y - 0.5], [0.2, y - 0.32, "pocked"], [0.36, y, "flutes"], [0.5, y + 0.36, "lips"], [0.42, y + 0.36], [0.3, y + 0.2]], 9, 2, { colour: 0x7d8b76 });
  batch("plaster").box(0.5, 0.5, 1.4, { at: [x, y - 0.2, z - 0.8], turn: [0.5, 0, 0], colour: 0x74826e });
  for (let tooth = 0; tooth < 8; tooth += 1) {
    const angle = (tooth / 8) * 6.28;
    batch("trim").box(0.24, 0.12 + random() * 0.28, 0.1, { at: [x + Math.cos(angle) * 0.46, y + 0.42, z + Math.sin(angle) * 0.46], turn: [0, 1.57 - angle, 0], colour: 0x7d8b76, strip: "pocked" });
  }
  const splinters = amount(30, 20, 12);
  for (let index = 0; index < splinters; index += 1) {
    const angle = random() * 6.28;
    const out = Math.sqrt(random()) * 0.4;
    const tall = 0.45 + (0.5 - out) * 1.1 + random() * 0.35;
    batch("shine").add(new THREE.ConeGeometry(0.035, tall, 4, 1), { at: [x + Math.cos(angle) * out, y + 0.2 + tall / 2, z + Math.sin(angle) * out], turn: [Math.sin(angle) * out * 0.7, 0, -Math.cos(angle) * out * 0.7], colour: [0xffffd2, 0xf6f59a, 0xffffff][index % 3], worn: 0.1 });
  }
  glows.push([x, y + 0.6, z + 0.2, 1.5, [1.1, 1.1, 0.55]], [x, y + 1, z + 0.1, 3.8, [0.3, 0.36, 0.12]]);
}

// The outline of a black foot from its left end to its right one, as [across, out] in shares
// of its width: broad flat faces with sharp folds between them.
const FOLDS = [[-1, -0.3], [-0.88, 0.3], [-0.24, 0.8], [-0.14, 0.42], [0.36, 0.95], [0.46, 0.5], [0.9, 0.4], [1, -0.3]];

// A foot of black stone that stands before the wall: a tall slab, folded like heavy cloth,
// broad below and narrow above, with a few small lights in it. `lean` is how far its top
// stands to the side, and `top` how much of its width is left there.
function addFoot(builder, [x, z], height, wide, top, lean, glows) {
  const { net, batch, random, amount } = builder;
  const shifts = FOLDS.map(() => { return 0.88 + random() * 0.24; });
  // Where one fold stands at a height, from 0 at the ground to 1 at the top.
  function corner(index, up) {
    const [across, out] = FOLDS[index];
    const flare = (1 - up) ** 3.4;
    const width = wide * (top + (1 - top) * ((1 - up) * 0.62 + flare * 0.38));
    const crease = 1 + (index % 2) * 0.08 * flare;
    const place = across * width * crease + Math.sin(up * 3.1 + index * 1.7) * 0.07 * wide * up * (1 - up);
    const reach = (out * shifts[index] * (0.45 + 0.55 * (1 - up)) + 0.1 * flare) * width;
    return [x + place + lean * up ** 1.4, FLOOR - 0.35 + up * (height + 0.35) - Math.abs(across - lean * 0.1) * top * wide * 0.8 * smooth(0.86, 1, up), z + reach - up * 0.5];
  }
  const rows = amount(12, 9, 6);
  for (let face = 0; face < FOLDS.length - 1; face += 1) {
    const [first, second] = [corner(face, 0), corner(face + 1, 0)];
    const eye = [(first[0] + second[0]) / 2 - (second[2] - first[2]) * 40, FLOOR + height * 0.5, (first[2] + second[2]) / 2 + (second[0] - first[0]) * 40];
    net("flagstone", 1, rows, (share, up) => {
      const [left, right] = [corner(face, up), corner(face + 1, up)];
      return [0, 1, 2].map((axis) => { return left[axis] + (right[axis] - left[axis]) * share; });
    }, eye, { colour: [0x0e100c, 0x181a14, 0x11130f][face % 3], shine: -1, worn: 0.5 });
  }
  // Its back is flat.
  net("flagstone", 1, rows, (share, up) => {
    return corner(Math.round(share) * (FOLDS.length - 1), up);
  }, [x, FLOOR + height * 0.5, z - 60], { colour: 0x0e100c, shine: -1 });
  for (const [index, up] of [[2, 0.11], [4, 0.16]]) {
    const at = corner(index, up);
    batch("shine").box(0.05, 0.2, 0.05, { at, colour: 0xffe9a0, worn: 0 });
    glows.push([at[0], at[1], at[2] + 0.1, 0.3, [0.34, 0.31, 0.13]]);
  }
}

// What stands on one side of the door: buttress, black feet, balcony and doorways.
function addWing(builder, side, glows) {
  const { batch, carvedBar, slab, random, amount, doorway, boulder, kit } = builder;
  const trim = batch("trim");
  // A bent buttress: up, away from the door, and up again.
  const x = X + side * 8.2;
  carvedBar([[x, FLOOR - 0.5, 54], [x, 6.6, 54], [x + side * 2.2, 11, 54], [x + side * 5.6, 17.4, 53.9], [x + side * 6.8, 24, 53.8], [x + side * 6.8, 32, 53.8]], TO_NEAR, { wide: [0.85, 0.95, 1, 1.6, 2.3, 2.5], deep: [1, 1, 0.9, 0.9, 0.9, 0.9], colour: 0xa2ae94, trimColour: PALE, band: 0.26 });
  addFoot(builder, [X + side * 8.3, 55.9], 8.8, 2, 0.1, side * 0.3, glows);
  addFoot(builder, [X + side * 13.4, 61.4], 17, 2.3, 0.26, side * 0.9, glows);
  // Two long carved beams slant across the wall over the balcony.
  for (const [from, to] of [[[10.4, 5], [21, 24]], [[14.6, 4], [23.4, 19]]]) {
    carvedBar([[X + side * from[0], from[1], 52.9], [X + side * to[0], to[1], 52.7]], TO_NEAR, { wide: 0.7, deep: 0.5, colour: 0x7f8d78, trimColour: STONE, band: 0.2 });
  }

  const inner = X + side * BALCONY.inner;
  const outer = X + side * GREEN.half;
  const span = Math.abs(outer - inner);
  const middle = (inner + outer) / 2;
  const run = BALCONY.near - GREEN.far;
  batch("flagstone").box(span - 1.4, 0.7, run - 1.2, { at: [middle + side * 0.7, BALCONY.top - 0.35, GREEN.far + (run - 1.2) / 2], colour: 0x9aa690, shine: 0.6 });
  // Its front is broken: thick pieces of uneven length.
  let along = 1.2;
  while (along < span - 0.4) {
    const wide = Math.min(span - along, 1.6 + random() * 2.2);
    const out = BALCONY.near - 0.2 - random() * 0.7;
    const place = inner + side * (along + wide / 2);
    batch("flagstone").box(wide - 0.05, 0.72 + random() * 0.1, 2, { at: [place, BALCONY.top - 0.35 + (random() - 0.5) * 0.06, out - 1], turn: [(random() - 0.5) * 0.03, (random() - 0.5) * 0.06, 0], colour: 0x9aa690, shine: 0.7 });
    trim.box(wide - 0.1, 0.95, 0.4, { at: [place, BALCONY.top - 0.7, out - 0.12], colour: STONE, strip: "frieze" });
    trim.box(wide - 0.1, 0.3, 0.6, { at: [place, BALCONY.top + 0.03, out - 0.1], colour: PALE, strip: "lips" });
    trim.box(wide - 0.05, 0.4, 0.9, { at: [place, BALCONY.top - 1.3, out - 0.5], colour: DARK, strip: "lips" });
    along += wide;
  }
  batch("plaster").box(span, 0.5, 3.4, { at: [middle, BALCONY.top - 1.9, BALCONY.near - 2.2], turn: [-0.5, 0, 0], colour: 0x3a463d, shine: 0.6 });
  // Only dark rock holds it, at its outer end.
  for (const [aside, z, wide, tall] of [[14.4, 55.2, 2, 5.4], [18.6, 56.4, 2.6, 5.4], [21.6, 57, 2.4, 5], [11.2, 53.8, 1.4, 3.6]]) {
    slab([X + side * aside, FLOOR - 0.5, z], [wide, tall, 1.6], (random() - 0.5) * 0.7, 0x3a463d, { name: "rock", lean: -0.04, shine: 0.7 });
  }
  // One shut doorway under it, and one over it.
  doorway([X + side * 11.6, FLOOR - 0.05, GREEN.far + 0.12], 0, [2.5, 4], 2, { hollow: 0x17241b, frame: 0x7f8d78 });
  doorway([X + side * 12.6, BALCONY.top, GREEN.far + 0.12], 0, [2.7, 4.2], 2, { hollow: 0x1b2a20, frame: 0x8a987f });
  // A flared block with a broken top stands on it.
  addTurned(kit, trim, [X + side * 17.4, 0, 56.2], [[2.7, BALCONY.top, "lips"], [2.6, BALCONY.top + 0.3, "flutes"], [1.8, BALCONY.top + 1.3, "frieze"], [1.55, BALCONY.top + 2.2], [0.1, BALCONY.top + 2]], 8, 3, { colour: 0x4c5a50 });
  const crown = amount(9, 7, 4);
  for (let index = 0; index < crown; index += 1) {
    const angle = (index / crown) * 6.28;
    trim.box(0.5, 0.4 + random() * 0.8, 0.3, { at: [X + side * 17.4 + Math.cos(angle) * 1.4, BALCONY.top + 2.3, 56.2 + Math.sin(angle) * 1.4], turn: [0, -angle, 0], colour: 0x4c5a50, strip: "pocked" });
  }
  for (let index = 0; index < 5; index += 1) {
    boulder([inner + side * (2 + random() * 12), BALCONY.top, 55 + random() * 2.2], 0.16 + random() * 0.3, 0x8a987f, "rock");
  }
}

// Builds the whole wall, as thick as the slit is long.
export function addDoorWall(builder, glows) {
  const { batch, slab, random, kit } = builder;
  const deep = GREEN.far - SLIT.far - 1;
  const middle = SLIT.far + 1 + deep / 2;
  const slitLeft = SLIT.x - SLIT.half;
  const slitRight = SLIT.x + SLIT.half;
  const tall = GREEN.tall + 4;
  const wall = batch("flagstone");
  wall.box(slitLeft - LEFT, tall, deep, { at: [(slitLeft + LEFT) / 2, FLOOR - 1 + tall / 2, middle], colour: 0x8f9c84, shine: 0.5 });
  wall.box(RIGHT - slitRight, tall, deep, { at: [(slitRight + RIGHT) / 2, FLOOR - 1 + tall / 2, middle], colour: 0x8f9c84, shine: 0.5 });
  wall.box(SLIT.half * 2, GREEN.tall - SLIT.top, deep, { at: [SLIT.x, (GREEN.tall + SLIT.top) / 2, middle], colour: 0x8f9c84, shine: 0.5 });
  // The slit is lined with dark panels, and its floor runs level into the next hall.
  for (const side of [-1, 1]) {
    for (let panel = 0; panel < 2; panel += 1) {
      batch("trim").box(0.16, SLIT.top - FLOOR, 2.2, { at: [SLIT.x + side * (SLIT.half - 0.02), (SLIT.top + FLOOR) / 2, SLIT.far + 1.2 + panel * 2.5], colour: 0x2c3a30, strip: ["flutes", "pocked"][panel % 2], shine: 2 });
    }
  }
  wall.box(SLIT.half * 2, 1, deep + 1, { at: [SLIT.x, FLOOR - 0.5, middle - 0.5], colour: 0x6f7d69 });

  addSideFaces(builder);
  addStrips(builder);
  const trim = batch("trim");
  trim.box(11, 1.1, 1.7, { at: [SLIT.x, SLIT.top + 0.62, 52.5], colour: PALE, strip: "frieze" });
  trim.box(12, 0.45, 2.1, { at: [SLIT.x, SLIT.top + 1.4, 52.6], colour: STONE, strip: "lips" });
  // The boss over it, like a lantern of stone.
  addTurned(kit, trim, [SLIT.x, 0, 53.1], [[0.2, 18.6], [0.7, 19.2, "lips"], [1.1, 19.8, "frieze"], [1.75, 22.2, "lips"], [1.85, 22.8, "flutes"], [1.1, 26.4, "lips"], [1.4, 27], [1, 33]], 8, 3, { colour: STONE });
  // Pitted rock shows through the plaster in patches.
  for (const side of [-1, 1]) {
    for (let index = 0; index < 8; index += 1) {
      const x = X + side * (7.4 + random() * 13);
      const y = 11 + random() * 13;
      slab([x, y - 3, 51.6], [2.4 + random() * 3, 4 + random() * 5, 1.2], (random() - 0.5) * 0.3, 0x7d8b76, { name: "rock", lean: 0.05, shine: 1 });
    }
    addBowl(builder, side, glows);
    addWing(builder, side, glows);
  }
}
