// Explore: the half of the Warpriest's hall behind the entrance, which the game
// never shows: the wall with the tall slit, bent buttresses, ribs and fallen
// stone. No picture shows this side, so it is made of what stands on the other.
import { addTurned } from "../../play/warpriest-scene-hall.js";
import { block, limb } from "../../play/warpriest-scene-shapes.js";
import { createBuilder } from "./warpriest-builder.js";
import { addChamberPieces } from "./warpriest-chamber.js";
import { CHAMBER, SLIT, readGround } from "./warpriest-plan.js";

const WALL = 0x44706a;
const CARVED = 0x5b877c;
const PALE = 0x7a9c90;
// The way a bar on this wall faces: into the hall.
const FACING = [1, 0, 0];

// The wall itself, open where the slit is.
function addWall(builder) {
  const { batch, carvedBar, slab, random } = builder;
  const deep = 1;
  const middle = CHAMBER.near + deep / 2;
  const left = SLIT.x - SLIT.half;
  const right = SLIT.x + SLIT.half;
  const plaster = batch("flagstone");
  plaster.box(left + 40, 60, deep, { at: [(left - 40) / 2, 26, middle], colour: 0x3d5f5e });
  plaster.box(40 - right, 60, deep, { at: [(right + 40) / 2, 26, middle], colour: 0x3d5f5e });
  plaster.box(SLIT.half * 2, 56 - SLIT.top, deep, { at: [SLIT.x, (56 + SLIT.top) / 2, middle], colour: 0x3d5f5e });

  // The frame of the slit: pale, thick at the foot, with a carved lintel and a
  // heavy boss that hangs over it.
  for (const side of [-1, 1]) {
    const x = SLIT.x + side * (SLIT.half + 0.9);
    carvedBar([[x + side * 1.3, -2, 39.6], [x + side * 0.4, 1.6, 39.6], [x, 4.5, 39.6], [x, SLIT.top + 1, 39.6]], FACING, { wide: [1.7, 1.25, 0.9, 0.85], deep: 0.7, colour: PALE, trimColour: 0x8aa89a });
    batch("trim").box(0.5, SLIT.top, 0.9, { at: [SLIT.x + side * (SLIT.half + 0.12), SLIT.top / 2, 39.7], colour: 0x6d8a7e, strip: "pocked" });
  }
  batch("trim").box(8.4, 1.2, 1.8, { at: [SLIT.x, SLIT.top + 0.9, 39.3], colour: 0x8aa89a, strip: "frieze" });
  batch("trim").box(9.4, 0.5, 2.2, { at: [SLIT.x, SLIT.top + 1.8, 39.2], colour: CARVED, strip: "lips" });
  addTurned(builder.kit, batch("trim"), [SLIT.x, 0, 39], [[0.3, 19.4], [1.1, 20.2, "frieze"], [1.7, 21.6, "lips"], [1.9, 22.2, "flutes"], [1.2, 25, "lips"], [1.5, 25.6], [0.8, 29]], 10, 3, { colour: PALE });

  // Fluted panels between everything else, no two rows alike.
  const panels = builder.amount(30, 20, 10);
  for (let index = 0; index < panels; index += 1) {
    const x = -38 + (77 / panels) * (index + 0.5);
    if (Math.abs(x - SLIT.x) > 6) {
      const height = 16 + ((index * 7) % 5) * 7;
      batch("trim").box((77 / panels) * 0.82, height, 0.36, { at: [x, height / 2 + 6, 39.95 - (index % 3) * 0.1], colour: [0x3a5a56, 0x46665f, 0x34524f][index % 3], strip: ["flutes", "pocked", "flutes", "frieze"][index % 4] });
    }
  }

  // Buttresses that stand by the slit and bend away from it, as on the other side of the wall.
  for (const side of [-1, 1]) {
    for (const [from, bend, reach, wide, z] of [[8.4, 9, 7.5, 1.1, 38.4], [18.5, 13, 6, 1.4, 37.6], [30, 10, 5, 1.6, 36.8]]) {
      const x = SLIT.x + side * from;
      carvedBar([[x, -0.8, z], [x, bend, z], [x + side * reach, bend + 11, z + 0.6], [x + side * reach * 1.2, 52, z + 1.2]], FACING, { wide: [wide, wide, wide * 1.25, wide * 1.7], deep: [1, 1.1, 0.9, 0.7], colour: WALL, trimColour: CARVED });
    }
    // Leaning shafts with rungs between them, broken off in the dark.
    for (const [from, height] of [[13.6, 34], [24.6, 40]]) {
      const x = SLIT.x + side * from;
      const lean = side * -0.06;
      batch("trim").box(1.1, height, 0.9, { at: [x, height / 2, 39.1], turn: [0.02, 0, lean], colour: CARVED, strip: "flutes" });
      const rungs = builder.amount(20, 13, 6);
      for (let rung = 0; rung < rungs; rung += 1) {
        const y = 1.5 + (rung / rungs) * (height - 3);
        batch("trim").box(3.2 - (rung / rungs) * 1.4, 0.24, 0.5, { at: [x - lean * (y - height / 2), y, 38.7], turn: [0, 0, lean], colour: 0x426b62, strip: "pocked" });
      }
    }
    // A ledge across the wall, over a row of dark niches.
    const span = 24;
    const middleX = SLIT.x + side * (10 + span / 2);
    batch("trim").box(span, 0.7, 1.8, { at: [middleX, 7.6, 39], colour: 0x6d8a7e, strip: "frieze" });
    batch("trim").box(span, 0.3, 2.3, { at: [middleX, 8.1, 38.9], colour: PALE, strip: "lips" });
    for (let niche = 0; niche < 5; niche += 1) {
      const x = SLIT.x + side * (11.5 + niche * 4.8);
      batch("plaster").box(2.4, 5, 0.3, { at: [x, 3.6, 39.95], colour: 0x0c1816 });
      for (const edge of [-1, 1]) {
        batch("trim").box(0.45, 5.6, 0.7, { at: [x + edge * 1.4, 3.6, 39.7], colour: CARVED, strip: "flutes" });
      }
    }
  }

  // Broken rock at its foot.
  for (let index = 0; index < 26; index += 1) {
    const side = Math.sign((index % 2) - 0.5);
    const x = SLIT.x + side * (8 + (index / 26) * 29 + random() * 1.5);
    slab([x, -1, 36.6 + random() * 2.4], [1.6 + random() * 2.2, 3 + random() ** 2 * 17, 1.6 + random()], Math.PI + (random() - 0.5) * 0.7, 0x35534b, { name: "rock", lean: (random() - 0.5) * 0.12 });
  }
}

// Ribs and rock along both side walls, from where the game's own end.
function addSides(builder) {
  const { batch, slab, random, THREE } = builder;
  for (const side of [-1, 1]) {
    for (const z of [22, 29, 36]) {
      const line = [];
      for (let step = 0; step < 7; step += 1) {
        const share = step / 6;
        line.push([side * (38 - Math.sin(share * Math.PI * 0.75) * 5.5), share * 40 - 0.5, z + share * 2, 0.85 - share * 0.35]);
      }
      batch("trim").add(limb(THREE, line, builder.amount(6, 5, 3), {}), { colour: 0x4b7068, worn: 0.4 });
    }
    for (let index = 0; index < 8; index += 1) {
      slab([side * (33 + random() * 4), -1, 21 + index * 2.3], [2 + random() * 2, 5 + random() ** 2 * 18, 2], side * -1.57 + (random() - 0.5) * 0.7, 0x35534b, { name: "rock" });
    }
  }
}

// What lies about on the floor there, and a worn way from the slit to the plates.
function addFloor(builder, floorAt) {
  const { batch, ground, boulder, splinter, scatter, random, THREE, amount } = builder;
  // The game's ground ends at z 32.
  ground("flagstone", [-40, 42, 31.4, 40.4], amount(2, 2.6, 4), (x, z) => { return floorAt(x, z) - 0.02; }, 0x7f8f84);
  for (let index = 0; index < 9; index += 1) {
    const z = 38.8 - index * 2.85;
    const wide = 4.6 - (index % 3) * 0.3;
    batch("flagstone").box(wide, 0.34, 2.5, { at: [SLIT.x + Math.sin(index * 2.1) * 0.18, floorAt(SLIT.x, z) + 0.02, z], turn: [(random() - 0.5) * 0.02, (random() - 0.5) * 0.06, (random() - 0.5) * 0.03], colour: 0x93a090 });
  }
  // Pitted columns, one of them fallen over.
  for (const [x, z, half, height, turn] of [[-13, 21, 1.7, 9.4, 0.4], [-21, 27, 2, 6.6, 0.1], [17, 24, 1.8, 11, 0.7], [27, 19, 1.7, 7.2, 0.2], [-29.5, 18, 1.9, 12, 0.5]]) {
    batch("flagstone").add(block(THREE, half, height + 0.6, 0.5, 8.2), { at: [x, floorAt(x, z) - 0.6, z], turn: [0, turn, 0], colour: 0x9aa79a, worn: 0.08, keepsMap: true });
  }
  batch("flagstone").add(block(THREE, 1.5, 9, 0.5, 8.2), { at: [9.4, floorAt(11, 31) + 1.1, 30.4], turn: [0, 0.45, -1.5], colour: 0x9aa79a, worn: 0.08, keepsMap: true });
  for (const [x, z, height, wide] of [[-9.4, 28, 5.6, 1.6], [-8, 29.4, 3.4, 1.2], [21.4, 30.6, 9, 2.2], [23.4, 29.4, 5.4, 1.7], [-25.6, 33, 8, 2], [-16.4, 33.4, 4.6, 1.5], [13, 19.6, 3, 1.2], [31, 27, 10, 2.4]]) {
    splinter([x, floorAt(x, z) - 0.4, z], height, wide, 0x6d8a7e);
  }
  const stones = amount(44, 26, 12);
  for (let index = 0; index < stones; index += 1) {
    const side = Math.sign((index % 2) - 0.5);
    const x = SLIT.x + side * (4.4 + random() ** 0.8 * 30);
    const z = 13 + random() * 24;
    boulder([x, floorAt(x, z), z], 0.25 + random() ** 3 * 2.2, 0x5a7a72);
  }
  scatter("crystal", amount(900, 420, 120), (next) => {
    const x = (next() - 0.5) * 74;
    const z = 9 + next() * 30;
    if (Math.abs(x - SLIT.x) < 3.4 + next() * 5 || Math.hypot(x + 17, z - 5) < 8 || Math.hypot(x - 19.6, z - 7) < 8) {
      return null;
    }
    return [x, z];
  }, floorAt, [0x8f9c80, 0x6f8a78, 0x9aa58a]);
}

// Builds it into `group` in the light of the hall's own lamps.
export function addBackHalf(kit, quality, group) {
  const builder = Object.assign(createBuilder(kit, quality, 7100), { kit });
  const ground = { height: 0, kind: "land" };
  function floorAt(x, z) {
    return readGround(ground, x, z, 0).height;
  }
  addWall(builder);
  addSides(builder);
  addFloor(builder, floorAt);
  addChamberPieces(builder);
  const before = new Set(group.children);
  builder.finish(group, {
    stone(name) {
      return kit.surface(name, true, {}).material;
    },
    shine: null,
  });
  for (const mesh of group.children) {
    if (!before.has(mesh)) {
      kit.lamps.addStill(mesh);
    }
  }
}
