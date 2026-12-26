// Explore: the side of the Warpriest's hall with its entrance, which the game never
// shows: the wall with the tall slit, bent buttresses and fallen stone. The door
// stands much closer to the middle plate than the game's own hall goes, and one
// level floor runs through it, as in the real place. The wall beside it is in no
// picture, so it is made of what stands on the other side.
import { addTurned } from "../../play/warpriest-scene-hall.js";
import { createBuilder } from "./warpriest-builder.js";
import { addChamberPieces } from "./warpriest-chamber.js";
import { CHAMBER, SHIFT, SLIT, chamberGround, levelAt, readGround } from "./warpriest-plan.js";

const WALL = 0x44706a;
const CARVED = 0x5b877c;
const PALE = 0x7a9c90;
// The way a bar on this wall faces: into the hall.
const FACING = [1, 0, 0];
// Where the wall stands.
const NEAR = CHAMBER.near;
// How high the slit is here.
const SLIT_TOP = SLIT.top + SHIFT.y;

// Folds the game's hall at the new wall: whatever lies behind it goes, and the ground
// before the door becomes level. Only the ground itself does: the rocks on it keep their
// shape. The game itself never does this. `chamber` holds all of its scenery.
export function openDoor(chamber) {
  const wall = CHAMBER.near + 0.4;
  chamber.traverse((thing) => {
    if (thing.isMesh !== true || thing.isInstancedMesh === true || thing.geometry.index === null) {
      return;
    }
    const place = thing.geometry.attributes.position;
    const former = thing.geometry.index;
    const kept = [];
    for (let index = 0; index < former.count; index += 3) {
      const corners = [former.getX(index), former.getX(index + 1), former.getX(index + 2)];
      if (corners.some((corner) => { return place.getZ(corner) < wall; })) {
        kept.push(...corners);
      }
    }
    if (kept.length < former.count) {
      thing.geometry.setIndex(kept);
    }
    for (let index = 0; index < place.count; index += 1) {
      const [x, y, z] = [place.getX(index), place.getY(index), place.getZ(index)];
      if (z > wall) {
        place.setZ(index, wall);
      }
      if (z > 7 && Math.abs(y - chamberGround(x, z)) < 0.004) {
        place.setY(index, y + (-0.05 - y) * levelAt(x, z));
      }
    }
    place.needsUpdate = true;
  });
}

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
  plaster.box(SLIT.half * 2, 56 - SLIT_TOP, deep, { at: [SLIT.x, (56 + SLIT_TOP) / 2, middle], colour: 0x3d5f5e });

  // The frame of the slit: pale, thick at the foot, with a carved lintel and a
  // heavy boss that hangs over it.
  for (const side of [-1, 1]) {
    const x = SLIT.x + side * (SLIT.half + 0.9);
    carvedBar([[x + side * 1.3, -2, NEAR - 0.4], [x + side * 0.4, 1.6, NEAR - 0.4], [x, 4.5, NEAR - 0.4], [x, SLIT_TOP + 1, NEAR - 0.4]], FACING, { wide: [1.7, 1.25, 0.9, 0.85], deep: 0.7, colour: PALE, trimColour: 0x8aa89a });
    batch("trim").box(0.5, SLIT_TOP, 0.9, { at: [SLIT.x + side * (SLIT.half + 0.12), SLIT_TOP / 2, NEAR - 0.3], colour: 0x6d8a7e, strip: "pocked" });
  }
  batch("trim").box(8.4, 1.2, 1.8, { at: [SLIT.x, SLIT_TOP + 0.9, NEAR - 0.7], colour: 0x8aa89a, strip: "frieze" });
  batch("trim").box(9.4, 0.5, 2.2, { at: [SLIT.x, SLIT_TOP + 1.8, NEAR - 0.8], colour: CARVED, strip: "lips" });
  addTurned(builder.kit, batch("trim"), [SLIT.x, 0, NEAR - 1], [[0.3, 22.4], [1.1, 23.2, "frieze"], [1.7, 24.6, "lips"], [1.9, 25.2, "flutes"], [1.2, 28, "lips"], [1.5, 28.6], [0.8, 32]], 10, 3, { colour: PALE });

  // Fluted panels between everything else, no two rows alike.
  const panels = builder.amount(30, 20, 10);
  for (let index = 0; index < panels; index += 1) {
    const x = -38 + (77 / panels) * (index + 0.5);
    if (Math.abs(x - SLIT.x) > 6) {
      const height = 16 + ((index * 7) % 5) * 7;
      batch("trim").box((77 / panels) * 0.82, height, 0.36, { at: [x, height / 2 + 6, NEAR - 0.05 - (index % 3) * 0.1], colour: [0x3a5a56, 0x46665f, 0x34524f][index % 3], strip: ["flutes", "pocked", "flutes", "frieze"][index % 4] });
    }
  }

  // Buttresses that stand by the slit and bend away from it, as on the other side of the wall.
  for (const side of [-1, 1]) {
    for (const [from, bend, reach, wide, z] of [[8.4, 9, 7.5, 1.1, NEAR - 1.6], [18.5, 13, 6, 1.4, NEAR - 2.4], [30, 10, 5, 1.6, NEAR - 3.2]]) {
      const x = SLIT.x + side * from;
      carvedBar([[x, -0.8, z], [x, bend, z], [x + side * reach, bend + 11, z + 0.6], [x + side * reach * 1.2, 52, z + 1.2]], FACING, { wide: [wide, wide, wide * 1.25, wide * 1.7], deep: [1, 1.1, 0.9, 0.7], colour: WALL, trimColour: CARVED });
    }
    // Leaning shafts with rungs between them, broken off in the dark.
    for (const [from, height] of [[13.6, 34], [24.6, 40]]) {
      const x = SLIT.x + side * from;
      const lean = side * -0.06;
      batch("trim").box(1.1, height, 0.9, { at: [x, height / 2, NEAR - 0.9], turn: [0.02, 0, lean], colour: CARVED, strip: "flutes" });
      const rungs = builder.amount(20, 13, 6);
      for (let rung = 0; rung < rungs; rung += 1) {
        const y = 1.5 + (rung / rungs) * (height - 3);
        batch("trim").box(3.2 - (rung / rungs) * 1.4, 0.24, 0.5, { at: [x - lean * (y - height / 2), y, NEAR - 1.3], turn: [0, 0, lean], colour: 0x426b62, strip: "pocked" });
      }
    }
    // A ledge across the wall, over a row of dark niches.
    const span = 24;
    const middleX = SLIT.x + side * (10 + span / 2);
    batch("trim").box(span, 0.7, 1.8, { at: [middleX, 7.6, NEAR - 1], colour: 0x6d8a7e, strip: "frieze" });
    batch("trim").box(span, 0.3, 2.3, { at: [middleX, 8.1, NEAR - 1.1], colour: PALE, strip: "lips" });
    for (let niche = 0; niche < 5; niche += 1) {
      const x = SLIT.x + side * (11.5 + niche * 4.8);
      batch("plaster").box(2.4, 5, 0.3, { at: [x, 3.6, NEAR - 0.05], colour: 0x0c1816 });
      for (const edge of [-1, 1]) {
        batch("trim").box(0.45, 5.6, 0.7, { at: [x + edge * 1.4, 3.6, NEAR - 0.3], colour: CARVED, strip: "flutes" });
      }
    }
  }

  // Broken rock at its foot.
  for (let index = 0; index < 26; index += 1) {
    const side = Math.sign((index % 2) - 0.5);
    const x = SLIT.x + side * (8 + (index / 26) * 29 + random() * 1.5);
    slab([x, -1, NEAR - 3.4 + random() * 2.4], [1.6 + random() * 2.2, 3 + random() ** 2 * 17, 1.6 + random()], Math.PI + (random() - 0.5) * 0.7, 0x35534b, { name: "rock", lean: (random() - 0.5) * 0.12 });
  }
}

// What lies about on the floor there. The way from the door to the plates is clear.
function addFloor(builder, floorAt) {
  const { boulder, splinter, scatter, random, amount } = builder;
  for (const [x, z, height, wide] of [[-9.4, 14.6, 4.6, 1.5], [-8.2, 15.6, 2.8, 1.1], [12.4, 15.4, 5, 1.6], [28.4, 13, 9, 2.2], [31, 12, 6, 1.8], [-27, 14.4, 8, 2], [-31, 11, 5, 1.7]]) {
    splinter([x, floorAt(x, z) - 0.4, z], height, wide, 0x6d8a7e);
  }
  const stones = amount(30, 20, 9);
  for (let index = 0; index < stones; index += 1) {
    const side = Math.sign((index % 2) - 0.5);
    const x = SLIT.x + side * (5.4 + random() ** 0.8 * 28);
    const z = 11 + random() * 6;
    if (Math.hypot(x + 17, z - 5) > 8 && Math.hypot(x - 19.6, z - 7) > 8) {
      boulder([x, floorAt(x, z), z], 0.2 + random() ** 3 * 1.3, 0x5a7a72);
    }
  }
  scatter("crystal", amount(500, 260, 80), (next) => {
    const x = (next() - 0.5) * 74;
    const z = 9 + next() * 8.4;
    if (Math.abs(x - SLIT.x) < 2.4 + next() * 4 || Math.hypot(x + 17, z - 5) < 8 || Math.hypot(x - 19.6, z - 7) < 8) {
      return null;
    }
    return [x, z];
  }, floorAt, [0x8f9c80, 0x6f8a78, 0x9aa58a]);
}

// Builds it into `group` in the light of the hall's own lamps. Gives back the small
// things on the wall, which weaker devices leave out when you look in from above.
export function addBackHalf(kit, quality, group) {
  const builder = Object.assign(createBuilder(kit, quality, 7100), { kit });
  const ground = { height: 0, kind: "land" };
  function floorAt(x, z) {
    return readGround(ground, x, z, 0).height;
  }
  addWall(builder);
  addFloor(builder, floorAt);
  addChamberPieces(builder);
  const before = new Set(group.children);
  builder.finish(group, {
    stone(name) {
      return kit.surface(name, true, {}).material;
    },
    shine: null,
  });
  const small = [];
  for (const mesh of group.children) {
    if (!before.has(mesh)) {
      kit.lamps.addStill(mesh);
      if (mesh.name !== "flagstone") {
        small.push(mesh);
      }
    }
  }
  return small;
}
