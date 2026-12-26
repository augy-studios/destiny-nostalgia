// Explore: the two rooms beside the green hall, each with a split sword that
// hangs over a glowing lattice in the floor: a yellow one with a wall of
// crystals, and a blue one with long slits of light. After pictures of the real
// ones; the wall behind you in the blue one is in none. What stands only in the
// yellow room is in warpriest-yellow.js.
//
// Each is built in a space of its own (see SWORD_ROOMS in warpriest-plan.js):
// the way in at +z, the far wall at -z.
import { addTurned } from "../../play/warpriest-scene-hall.js";
import { createBuilder, tidy } from "./warpriest-builder.js";
import { archPlace } from "./warpriest-cave.js";
import { addWheel } from "./warpriest-lattice.js";
import { ARCH, CAVE, FLOOR, LATTICE, ROOM, SHIFT, SWORD_ROOMS, moveOut, placeOut, roomGround, smooth, wetStripAt } from "./warpriest-plan.js";
import { MIST, createStone } from "./warpriest-stone.js";
import { addYellow, makeSmoke } from "./warpriest-yellow.js";

const TO_NEAR = [-1, 0, 0];
const TO_FAR = [1, 0, 0];
// How high over the lattice the sword's collar hangs, where blade and hilt meet.
const COLLAR = 7;
// Half of the sword, as [across, up] from the collar, in shares of its size.
const BLADE = [[0.13, 0.1], [0.13, -4.8], [0.26, -5.7], [0.5, -4.6], [0.62, -2.4], [0.9, -0.3], [0.9, 0.1]];
const HILT = [[0.1, 0.1], [0.98, 0.1], [0.92, 0.6], [1.35, 1.05], [2, 1], [2.9, 0.5], [2.35, 1.35], [1.75, 1.85], [1.4, 2.4], [1.45, 3.1], [1.85, 4.3], [1.15, 3.6], [0.7, 2.7], [0.5, 1.7], [0.1, 1.3]];

const LOOKS = {
  yellow: {
    colours: { wall: 0x8a8c74, carved: 0x9a9c80, trim: 0xaeb08e, dark: 0x4c4f3c, sand: 0xb8b294, rock: 0x74725e, gate: 0x1b1d16, arch: 0x22241b },
    great: { at: [-15, 15, -7], aim: [6, -6, 7], wide: 124, light: [6, 5.5, 3.5] },
    lamps: [
      { at: [0, -1.6, 0], light: [0.7, 0.8, 0.9], reach: 9 },
      { at: [-14.6, 15, -9], light: [3.6, 3.5, 1.7], reach: 15 },
      { at: [-4.2, FLOOR + 6.7, 25.6], light: [1.6, 1.6, 0.6], reach: 8 },
      { at: [4.2, FLOOR + 6.7, 25.6], light: [1.6, 1.6, 0.6], reach: 8 },
      { at: [0, 3, 4], light: [0.62, 0.6, 0.4], reach: 15 },
      { at: [0, 4.4, -7.4], light: [2.6, 2.9, 0.9], reach: 11 },
      { at: [0, 1.4, 35.6], light: [0.7, 2.1, 0.55], reach: 9 },
    ],
    above: [0.018, 0.05, 0.05],
    below: [0.008, 0.024, 0.024],
    grey: 0.7,
    wear: [0.4, 0.7],
    moss: [0.085, 0.09, 0.034],
    groundAt: FLOOR + SHIFT.y - 0.6,
    darkAbove: [9, 20, 0.2],
    hasLampShine: true,
    mist: [0.012, 0.046, 0.04],
    mistHigh: [0.008, 0.014, 0.011],
    mistFar: [0.15, 0.175, 0.06],
    mistBack: { way: [0, 0, 1], light: [0.082, 0.07, -0.012], dim: 0.93, thick: 1.6 },
    murk: 1,
    density: 0.021,
    glow: { at: [-12, 9, -11], light: [1.0, 0.92, 0.4], wide: 3 },
    soft: { at: [3, 6, -13], light: [0.5, 0.62, 0.07], wide: 8 },
    lattice: 0x647f8a,
  },
  blue: {
    colours: { wall: 0x647d81, carved: 0x7f979a, trim: 0x90a8a8, dark: 0x3e4a50, sand: 0xa0adb4, rock: 0x66757c, gate: 0x647d81, arch: 0x7f979a },
    great: { at: [5.5, 19, -13.4], aim: [-2, -6, 5], wide: 124, light: [1.45, 2.9, 3.5] },
    lamps: [
      { at: [0, -1.4, 0], light: [1.7, 2, 2.2], reach: 11 },
      { at: [5.6, 16, -13], light: [1.1, 2.5, 2.7], reach: 17 },
      { at: [-5, 18, -13], light: [0.7, 1.6, 1.8], reach: 14 },
      { at: [-14, 3, -5.4], light: [2, 1.4, 0.6], reach: 6 },
      { at: [0, 9, 13], light: [0.08, 0.22, 0.3], reach: 21 },
      { at: [0, 1, 26], light: [0.7, 1.5, 0.8], reach: 10 },
    ],
    above: [0.02, 0.056, 0.073],
    below: [0.013, 0.031, 0.043],
    grey: 0.8,
    wear: [0.3, 0.9],
    moss: [0.045, 0.1, 0.09],
    groundAt: FLOOR + SHIFT.y,
    mist: [0.01, 0.037, 0.056],
    mistHigh: [0.004, 0.022, 0.026],
    mistFar: [0.09, 0.2, 0.055],
    density: 0.02,
    glow: { at: [4.4, 16, -14.6], light: [0.24, 0.94, 1.1], wide: 2.4 },
    lattice: 0x8fb4cc,
  },
};

// The look of a room with all its lamps moved to where the room stands.
function lookInPlace(room, look) {
  function lampAt(lamp) {
    return Object.assign({}, lamp, { at: placeOut(room, lamp.at) });
  }
  const middle = placeOut(room, [0, 0, (room.near + ROOM.far) / 2]);
  const more = {};
  if (look.soft !== undefined) {
    more.soft = lampAt(look.soft);
    const [from, to] = [placeOut(room, [0, 0, 0]), placeOut(room, look.mistBack.way)];
    more.mistBack = { way: [to[0] - from[0], to[1] - from[1], to[2] - from[2]], light: look.mistBack.light, dim: look.mistBack.dim, thick: look.mistBack.thick };
  }
  return Object.assign({}, look, more, {
    walls: [middle[0], middle[2], (room.near - ROOM.far) / 2, ROOM.half],
    great: Object.assign(lampAt(look.great), { aim: placeOut(room, look.great.aim) }),
    lamps: look.lamps.map(lampAt),
    glow: lampAt(look.glow),
  });
}

// Walls, the leaning roof and the wall with the arch, by which you come in.
function addShell(builder, room, colours) {
  const { batch, bar, THREE, amount } = builder;
  const plaster = batch("plaster");
  const run = room.near - ROOM.far;
  const tall = ROOM.tall - FLOOR + 1.6;
  const middleY = (ROOM.tall + FLOOR - 1.6) / 2;
  const middleZ = (room.near + ROOM.far) / 2;
  const floor = FLOOR - CAVE.drop;
  for (const side of [-1, 1]) {
    plaster.box(1, tall, run + 2, { at: [side * (ROOM.half + 0.5), middleY, middleZ], colour: colours.wall, shine: 0.3 });
    // The roof leans in from the sides.
    batch("flagstone").box(0.8, 17, run + 1, { at: [side * (ROOM.half - 4.6), 24.6, middleZ], turn: [0, 0, side * 0.62], colour: colours.wall });
  }
  // The wall with the arch, like a D that lies on its flat side.
  const outline = new THREE.Shape([[-ROOM.half - 0.4, floor - 1], [ROOM.half + 0.4, floor - 1], [ROOM.half + 0.4, ROOM.tall], [-ROOM.half - 0.4, ROOM.tall]].map(([x, y]) => { return new THREE.Vector2(x, y); }));
  const corners = amount(34, 24, 16);
  const hole = [];
  for (let index = 0; index <= corners; index += 1) {
    const [x, y] = archPlace(index / corners, ARCH.half, ARCH.tall);
    hole.push(new THREE.Vector2(x, floor + y));
  }
  hole.push(new THREE.Vector2(ARCH.half, floor - 0.6), new THREE.Vector2(-ARCH.half, floor - 0.6));
  outline.holes.push(new THREE.Shape(hole));
  plaster.add(new THREE.ExtrudeGeometry(outline, { depth: 0.06, bevelEnabled: false }), { at: [0, 0, room.near + 0.06], turn: [0, Math.PI, 0], colour: colours.gate, shine: 0.85 });
  // Mouldings round the arch, each a step further out.
  for (const [more, out, wide, strip] of [[0.1, 0.1, 0.3, "lips"], [0.62, 0.3, 0.34, "frieze"], [1.2, 0.16, 0.26, "lips"]]) {
    const line = [];
    for (let index = 0; index <= corners; index += 1) {
      const [x, y] = archPlace(index / corners, ARCH.half + more, ARCH.tall + more);
      line.push([x, floor + y, room.near - out]);
    }
    bar("trim", line, [0, 0, 1], { wide: out + 0.12, deep: wide * 0.8, colour: colours.arch, strip });
  }
}

// The wall behind you in the blue room: bent bars, and a ledge with niches. No
// picture shows it.
function addBlueWall(builder, room, colours) {
  const { batch, carvedBar } = builder;
  const behind = room.near - 0.9;
  for (const side of [-1, 1]) {
    carvedBar([[side * 8.7, FLOOR - 0.8, behind], [side * 8.7, 6, behind], [side * 10, 13, behind], [side * 10.6, 32, behind]], TO_FAR, { wide: [0.9, 0.9, 1.1, 1.6], deep: 0.8, colour: colours.carved, trimColour: colours.trim });
    batch("trim").box(6.6, 0.8, 1.5, { at: [side * 13.4, 3.4, behind + 0.1], colour: colours.trim, strip: "frieze" });
    batch("plaster").box(2.2, 4, 0.2, { at: [side * 13.4, 0.2, behind + 0.76], colour: 0x141a18 });
    for (const edge of [-1, 1]) {
      batch("trim").box(0.4, 4.6, 0.6, { at: [side * 13.4 + edge * 1.3, 0.2, behind + 0.5], colour: colours.carved, strip: "flutes" });
    }
  }
}

// The ground and the lattice in it: dark bars over light from below. Gives back how
// high the ground is at a place.
function addLattice(builder, name, look) {
  const { batch, ground, groundWithPiece, kit, amount } = builder;
  const { colours } = look;
  const room = SWORD_ROOMS[name];
  const top = room.lattice;
  function heightAt(x, z) {
    return roomGround(name, x, z);
  }
  const more = {};
  if (name === "yellow") {
    // Dark and wet in the hollow behind the arch, and pale on the sand.
    more.toneAt = (x, z) => { return 0.12 + 0.88 * Math.min(1, Math.max(0, (roomGround(name, x, z) - FLOOR + 0.62) / 0.5)) * (1 - 0.75 * smooth(13.5, 16, z)); };
    more.kindAt = (x, z) => { return Math.max(Math.min(1, Math.max(0, (z - 13) / 3)) * 0.35, smooth(0.05, 0.4, wetStripAt(x, z)) * 2); };
  }
  const area = [-ROOM.half, ROOM.half, ROOM.far, room.near + 0.6];
  const cell = amount(1.05, 1.5, 2.4);
  function groundHeight(x, z) {
    return heightAt(x, z) - 0.02;
  }
  if (name === "yellow") {
    // Finer round the water, so that its edge is soft.
    groundWithPiece("flagstone", area, cell, groundHeight, colours.sand, [-8.4, 8.4, 13.6, 30.4], more);
  } else {
    ground("flagstone", area, cell, groundHeight, colours.sand, more);
  }
  const middle = [0, 0, 0];
  let foot = [[6.7, FLOOR - 0.15]];
  if (name === "yellow") {
    // The sand ends in a lip, and the lattice lies a step lower.
    foot = [[8.6, FLOOR - 0.12], [7.9, FLOOR + 0.1], [6.95, FLOOR + 0.13, "pocked"], [6.6, FLOOR + 0.08, "lips"]];
  }
  addTurned(kit, batch("trim"), middle, [...foot, [6.5, top - 0.1, "pocked"], [6, top - 0.06, "lips"], [5.6, top - 0.02, "frieze"], [4.6, top - 0.03, "lips"], [4.05, top + 0.03]], 72, 3, { colour: colours.trim });
  addWheel(builder, [0, top - 0.02, 0], LATTICE.radius, { metal: 0x5b5a50, light: look.lattice });
  // Broad arms lie over the rim.
  for (let index = 0; index < 8; index += 1) {
    const angle = ((index + 0.5) / 8) * Math.PI * 2;
    batch("trim").box(2.4, 0.16, 0.3, { at: [Math.cos(angle) * 5.3, top + 0.02, Math.sin(angle) * 5.3], turn: [0, -angle, 0], colour: colours.dark, strip: "frieze" });
  }
  return heightAt;
}

// The sword, as one piece that hangs in the air.
function makeSword(kit, stone) {
  const { THREE } = kit;
  const batch = kit.makeBatch(2.2);
  const size = 0.68;
  function plate(outline, thick, options) {
    const shape = new THREE.Shape(outline.map(([x, y]) => { return new THREE.Vector2(x * size, y * size); }));
    const body = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelOffset: -0.05, bevelSegments: 1, curveSegments: 1 });
    body.applyMatrix4(new THREE.Matrix4().setPosition(0, 0, -thick / 2));
    batch.add(body, Object.assign({ worn: 0.3, shine: -1 }, options));
  }
  for (const side of [0, Math.PI]) {
    plate(BLADE, 0.2, { turn: [0, side, 0], colour: 0x8b9ca0 });
    plate(HILT, 0.28, { turn: [0, side, 0], colour: 0x9aa9aa });
    // The same horns once more across it, smaller.
    plate(HILT, 0.22, { turn: [0, side + Math.PI / 2, 0], size: [0.62, 0.86, 0.8], colour: 0x7b8b8f });
    for (const y of [0.15, 0.5, 1.1]) {
      batch.box(0.62, 0.08, 0.4, { at: [Math.cos(side) * 0.37, y * size, 0], colour: 0xa8b8b8 });
    }
  }
  const mesh = new THREE.Mesh(tidy(batch.join()), stone.stone("slate"));
  mesh.userData.stopsLight = true;
  return mesh;
}

// A bar that stands up straight and then bends away to `side`.
function addBent(builder, colours, [x, z], side, { bend, reach, wide, facing = TO_NEAR }) {
  builder.carvedBar([[x, FLOOR - 0.6, z], [x, bend, z], [x + side * reach, bend + reach * 1.45, z], [x + side * reach * 1.12, 32, z]], facing, { wide: [wide, wide, wide * 1.1, wide * 1.5], deep: [wide * 0.95, wide * 0.95, wide * 0.85, wide * 0.8], colour: colours.carved, trimColour: colours.trim, band: 0.24, isBothSides: true });
}

// A squat altar with a flared foot and a crown of broken pipes.
function addAltar(builder, [x, z], turn, floor, isTopped) {
  const { batch, random, amount } = builder;
  const trim = batch("trim");
  const colour = 0x46545a;
  builder.bar("trim", [[x, floor - 0.2, z], [x, floor + 0.5, z], [x, floor + 1.4, z], [x, floor + 3.3, z]], [Math.cos(turn), 0, -Math.sin(turn)], { wide: [1.75, 1.45, 1.2, 1.15], deep: [1.5, 1.2, 1, 0.95], colour, strip: "flutes" });
  trim.box(2.6, 0.34, 2.2, { at: [x, floor + 3.3, z], turn: [0, turn, 0], colour, strip: "lips" });
  trim.box(2.55, 0.3, 2.15, { at: [x, floor + 1.5, z], turn: [0, turn, 0], colour, strip: "frieze" });
  if (isTopped) {
    batch("flagstone").box(3, 0.4, 2.3, { at: [x, floor + 3.7, z], turn: [0, turn, 0.02], colour: 0x9fb0b4 });
    return;
  }
  const crown = amount(16, 12, 7);
  for (let index = 0; index < crown; index += 1) {
    const angle = (index / crown) * 6.28;
    trim.box(0.32, 0.4 + random() ** 2 * 2.2, 0.22, { at: [x + Math.cos(angle) * 1.05, floor + 3.8, z + Math.sin(angle) * 0.86], turn: [0, -angle, 0], colour, strip: "pocked" });
  }
}

// What stands only in the blue room.
function addBlue(builder, colours, heightAt, glows) {
  const { batch, slab, boulder, carvedBar, random, amount, THREE, bar } = builder;
  const trim = batch("trim");
  // The far wall is one great curve, with long slits of light cut into it.
  const sides = amount(16, 12, 8);
  const reach = 17;
  const from = Math.PI * 1.02;
  const span = Math.PI * 0.96;
  for (let index = 0; index < sides; index += 1) {
    const angle = from + ((index + 0.5) / sides) * span;
    const wide = 2 * reach * Math.tan(span / sides / 2) + 0.16;
    batch("plaster").box(wide, 35, 0.8, { at: [Math.cos(angle) * reach, 14, Math.sin(angle) * reach], turn: [0, -angle - Math.PI / 2, 0], colour: colours.wall });
  }
  batch("plaster").box(36, 35, 1, { at: [0, 14, ROOM.far - 0.9], colour: colours.dark });
  for (const [degrees, low, high] of [[-24, 11, 27], [-20.4, 13, 28], [4.5, 9, 29], [16, 8.4, 29], [20.5, 8, 29], [25, 10.6, 29]]) {
    const angle = (degrees * Math.PI) / 180 - Math.PI / 2;
    const at = [Math.cos(angle) * (reach - 0.48), (low + high) / 2, Math.sin(angle) * (reach - 0.48)];
    batch("shine").box(0.32, high - low, 0.16, { at, turn: [0, -angle - Math.PI / 2, 0], colour: 0xd8fbff, worn: 0 });
    for (const edge of [-1, 1]) {
      trim.box(0.14, high - low + 0.5, 0.26, { at: [at[0] - Math.sin(angle) * 0.24 * edge, at[1], at[2] + Math.cos(angle) * 0.24 * edge], turn: [0, -angle - Math.PI / 2, 0], colour: colours.trim, strip: "lips" });
    }
    for (let step = 0; step < 4; step += 1) {
      glows.push([at[0], low + ((high - low) * (step + 0.5)) / 4, at[2] + 0.4, 3.2, [0.2, 0.42, 0.46]]);
    }
  }
  // The great pillar behind the sword, which leans over into the roof.
  bar("plaster", [[3.4, FLOOR - 0.5, -6.6], [3.4, 11, -6.6], [4.4, 17, -6.9], [7.4, 32, -8]], TO_NEAR, { wide: [1.35, 1.2, 0.95, 1.8], deep: [1.35, 1.2, 0.95, 1.6], colour: 0x93a5ab, chamfer: 0.45 });
  bar("trim", [[3.4, 10.4, -6.6], [3.4, 11.4, -6.6]], TO_NEAR, { wide: 1.34, deep: 1.34, colour: colours.trim, strip: "frieze", chamfer: 0.45 });
  bar("trim", [[3.4, FLOOR - 0.3, -6.6], [3.4, FLOOR + 0.7, -6.6]], TO_NEAR, { wide: 1.7, deep: 1.7, colour: colours.trim, strip: "lips", chamfer: 0.45 });
  bar("trim", [[3.5, 11.4, -5.5], [4.3, 17, -5.9], [7.2, 32, -6.4]], TO_NEAR, { wide: 0.3, deep: 0.16, colour: colours.trim, strip: "pocked" });
  addAltar(builder, [-5.6, -1.7], 0.2, SWORD_ROOMS.blue.lattice - 0.1, false);
  addAltar(builder, [4.6, 1.2], -0.15, SWORD_ROOMS.blue.lattice - 0.1, false);
  addAltar(builder, [-3, 4.8], 0.35, SWORD_ROOMS.blue.lattice - 0.1, true);
  // Bent bars round it, and two great beams that meet high over the way in.
  addBent(builder, colours, [-10, 2.4], -1, { bend: 1.4, reach: 5.6, wide: 0.95 });
  addBent(builder, colours, [-7.6, -11], -1, { bend: 3, reach: 4.4, wide: 0.7 });
  addBent(builder, colours, [8.8, -10.6], 1, { bend: 4.6, reach: 3.6, wide: 0.75 });
  addBent(builder, colours, [13.8, 11], 1, { bend: 4, reach: 2.4, wide: 1.4 });
  addBent(builder, colours, [-13.9, 12], -1, { bend: 7, reach: 1.9, wide: 1.1 });
  for (const side of [-1, 1]) {
    carvedBar([[side * 17, 8, 5], [0, 29.5, 1]], TO_NEAR, { wide: 1.7, deep: 1, colour: colours.carved, trimColour: colours.trim, band: 0.34, isBothSides: true });
    carvedBar([[side * 17, 11, 12.4], [side * 1.4, 31, 11]], TO_NEAR, { wide: 1.4, deep: 0.8, colour: colours.carved, trimColour: colours.trim, band: 0.3, isBothSides: true });
  }
  // A broad low beam climbs along the right wall, half buried.
  carvedBar([[10.4, FLOOR - 1.6, -8], [17.4, 5.6, -3.4]], [0, 0, 1], { wide: 1.7, deep: 0.9, colour: colours.carved, trimColour: colours.trim, isBothSides: true });
  bar("plaster", [[6.2, FLOOR - 0.6, -9.6], [6.9, 3.6, -9.9], [7.3, 7.2, -10.2]], TO_NEAR, { wide: [1.5, 1.2, 0.3], deep: [1, 0.8, 0.4], colour: 0x93a5ab });
  // The stepped platform at the left, with its columns and one warm lamp.
  for (const [wide, top, deep] of [[7.4, 0.5, 10.4], [6.2, 1.1, 9.2]]) {
    batch("flagstone").box(wide, top + 1, deep, { at: [-17 + wide / 2, FLOOR + top - (top + 1) / 2, -5], colour: 0x93a0a6 });
    trim.box(0.24, 0.3, deep, { at: [-17 + wide, FLOOR + top - 0.12, -5], colour: colours.trim, strip: "frieze" });
    trim.box(wide, 0.3, 0.24, { at: [-17 + wide / 2, FLOOR + top - 0.12, -5 + deep / 2], colour: colours.trim, strip: "frieze" });
  }
  for (const [x, z] of [[-11.4, -1], [-11.4, -3.4], [-11.4, -9], [-15.4, -1]]) {
    bar("trim", [[x, FLOOR + 1, z], [x, 6.6, z], [x - 0.8, 12, z]], TO_NEAR, { wide: 0.5, deep: 0.5, colour: colours.trim, strip: "flutes" });
  }
  trim.box(6.6, 1, 9.6, { at: [-14, 7, -5], colour: colours.carved, strip: "lips" });
  batch("shine").box(0.2, 0.6, 0.2, { at: [-14, 3.4, -6], colour: 0xffd9a0, worn: 0 });
  glows.push([-14, 3.4, -5.8, 2, [0.8, 0.55, 0.24]]);
  for (let index = 0; index < 7; index += 1) {
    const side = Math.sign((index % 2) - 0.5);
    slab([side * (14.6 + random() * 1.4), FLOOR - 0.6, 14 - index * 2.2], [1.8 + random() * 1.6, 2.6 + random() ** 2 * 8, 1.6], side * -1.57 + (random() - 0.5), colours.rock, { name: "slate" });
  }
  boulder([-6.4, heightAt(-6.4, 11.4), 11.4], 1.7, 0xa8b6ba, "rock");
  boulder([10.6, heightAt(10.6, 11), 11], 1.1, colours.rock);
  // A fallen, ribbed panel lies in the sand at the right.
  batch("trim").add(new THREE.BoxGeometry(4.4, 0.4, 3), { at: [10.6, FLOOR + 0.5, 1.6], turn: [0.24, 0.5, 0.16], colour: colours.dark, strip: "flutes" });
}

// The shaft of light that falls from the slits of the blue room on to the lattice:
// a few sheets one behind the other, thick in their middle and torn into rays.
const SHAFT_FRAGMENT = `
  varying vec2 vMap;
  varying vec3 vPlace;
  uniform sampler2D uGrain;
  uniform float uMoment;
  uniform float uStrength;
  ${MIST}
  void main() {
    float across = vMap.x * 2.0 - 1.0;
    float soft = max(0.0, 1.0 - across * across);
    float ray = texture2D(uGrain, vec2(vMap.x * 0.8 + vPlace.z * 0.031, 0.37 + uMoment * 0.002)).g;
    float fall = smoothstep(0.0, 0.12, vMap.y) * (0.45 + 0.55 * vMap.y);
    float light = soft * soft * fall * (0.55 + 0.9 * ray);
    gl_FragColor = vec4(vec3(0.036, 0.112, 0.138) * light * uStrength * uMistShare, 1.0);
  }
`;
function makeShaft(kit, quality, stone) {
  const { THREE } = kit;
  const places = [];
  const maps = [];
  const indices = [];
  const sheets = { high: 5, medium: 4, low: 2 }[quality];
  for (let sheet = 0; sheet < sheets; sheet += 1) {
    const share = (sheet + 0.5) / sheets - 0.5;
    // Its head at the slits, and its foot behind the pillar, so that no sheet cuts anything.
    const head = [5.2, 30, -14.2 + share];
    const foot = [-1.2, FLOOR, -8.6 + share * 1.6];
    for (const [end, half, up] of [[head, 4.2, 1], [foot, 8.6, 0]]) {
      places.push(end[0] - half, end[1], end[2], end[0] + half, end[1], end[2]);
      maps.push(0, up, 1, up);
    }
    const first = sheet * 4;
    indices.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
  }
  const shape = stone.own(new THREE.BufferGeometry());
  shape.setAttribute("position", new THREE.BufferAttribute(new Float32Array(places), 3));
  shape.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(maps), 2));
  shape.setIndex(indices);
  const material = stone.own(new THREE.ShaderMaterial({
    uniforms: Object.assign({ uMoment: { value: 0 }, uGrain: { value: kit.textures.rock }, uStrength: { value: 5 / sheets } }, stone.mist),
    vertexShader: "varying vec2 vMap; varying vec3 vPlace; void main() { vMap = uv; vec4 place = modelMatrix * vec4(position, 1.0); vPlace = place.xyz; gl_Position = projectionMatrix * viewMatrix * place; }",
    fragmentShader: SHAFT_FRAGMENT,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  const mesh = new THREE.Mesh(shape, material);
  mesh.renderOrder = 5;
  return mesh;
}

// Builds one of the two rooms by its name. Returns { group, stone, shaft, update(seconds), dispose() }; `shaft`
// is the light that falls into the blue one, or the smoke in the yellow one.
export async function createSwordRoom(name, { kit, quality, renderer, rest }) {
  const { THREE } = kit;
  const room = SWORD_ROOMS[name];
  const look = LOOKS[name];
  const { colours } = look;
  const group = new THREE.Group();
  group.position.set(...moveOut([room.x, 0, room.z]));
  group.rotation.y = room.turn;
  const stone = createStone(kit, quality, lookInPlace(room, look));
  const builder = Object.assign(createBuilder(kit, quality, 7300 + name.length), { kit });
  const { scatter, boulder, amount, random } = builder;
  const glows = [[0, room.lattice + 0.5, 0, 6.4, [0.11, 0.14, 0.17]]];
  addShell(builder, room, colours);
  await rest();
  const heightAt = addLattice(builder, name, look);
  await rest();
  if (name === "yellow") {
    addYellow(builder, colours, heightAt, glows);
  } else {
    addBlueWall(builder, room, colours);
    addBlue(builder, colours, heightAt, glows);
  }
  await rest();
  function openGround(next) {
    const x = (next() - 0.5) * 32;
    const z = ROOM.far + 4 + next() * (room.near - ROOM.far - 6);
    if (Math.hypot(x, z) < LATTICE.rim + 1.4 || (Math.abs(x) < 2.4 && z > 0)) {
      return null;
    }
    return [x, z];
  }
  scatter("crystal", amount(700, 340, 100), openGround, heightAt, [colours.rock, colours.dark, colours.carved]);
  scatter("grass", amount(260, 130, 0), openGround, heightAt, [colours.dark, colours.rock]);
  for (let index = 0; index < amount(24, 15, 6); index += 1) {
    const place = openGround(random);
    if (place !== null) {
      boulder([place[0], heightAt(...place), place[1]], 0.16 + random() ** 3, colours.rock);
    }
  }
  // The roof only shows from below, so that you can look in from above.
  builder.batch("flagstone").add(new THREE.PlaneGeometry(ROOM.half * 2, room.near - ROOM.far + 1), { at: [0, ROOM.tall - 0.4, (room.near + ROOM.far) / 2], turn: [Math.PI / 2, 0, 0], colour: colours.dark });
  builder.finish(group, stone);
  await rest();
  const sword = makeSword(kit, stone);
  sword.position.y = room.lattice + COLLAR;
  group.add(sword);
  group.add(stone.makeGlows(glows));
  let shaft = null;
  if (name === "blue") {
    shaft = makeShaft(kit, quality, stone);
  } else {
    shaft = makeSmoke(kit, quality, stone);
  }
  group.add(shaft);
  stone.drawSight(renderer, group);

  return {
    group,
    stone,
    shaft,
    update(seconds) {
      // It hangs in the air, and never quite still.
      sword.position.y = room.lattice + COLLAR + Math.sin(seconds * 0.7) * 0.07;
      shaft.material.uniforms.uMoment.value = seconds;
    },
    dispose() {
      stone.dispose();
    },
  };
}
