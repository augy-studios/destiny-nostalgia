// Explore: the two rooms beside the green hall, each with a split sword that
// hangs over a glowing lattice in the floor: a yellow one with a wall of
// crystals, and a blue one with long slits of light. After pictures of the real
// ones; the walls behind you in them, and the passages, are in none.
//
// Each is built in a space of its own (see SWORD_ROOMS in warpriest-plan.js):
// the way in at +z, the far wall at -z.
import { addTurned } from "../../play/warpriest-scene-hall.js";
import { layerCuts } from "../../play/warpriest-scene-shapes.js";
import { createBuilder } from "./warpriest-builder.js";
import { FLOOR, LATTICE, PASSAGE, ROOM, SWORD_ROOMS, placeOut, sandAt } from "./warpriest-plan.js";
import { MIST, createStone } from "./warpriest-stone.js";

const TO_NEAR = [-1, 0, 0];
const TO_FAR = [1, 0, 0];
// How high the sword's collar hangs, where blade and hilt meet.
const COLLAR = LATTICE.top + 7;
// Half of the sword, as [across, up] from the collar, in shares of its size.
const BLADE = [[0.13, 0.1], [0.13, -4.8], [0.26, -5.7], [0.5, -4.6], [0.62, -2.4], [0.9, -0.3], [0.9, 0.1]];
const HILT = [[0.1, 0.1], [0.98, 0.1], [0.92, 0.6], [1.35, 1.05], [2, 1], [2.9, 0.5], [2.35, 1.35], [1.75, 1.85], [1.4, 2.4], [1.45, 3.1], [1.85, 4.3], [1.15, 3.6], [0.7, 2.7], [0.5, 1.7], [0.1, 1.3]];

const LOOKS = {
  yellow: {
    colours: { wall: 0x8f8a72, carved: 0xa09a80, trim: 0xb0a888, dark: 0x57533f, sand: 0xb0a98c, rock: 0x7c7763 },
    great: { at: [-15, 17, -6], aim: [6, -6, 5], wide: 124, light: [3.9, 4, 2.4] },
    lamps: [
      { at: [0, -1.4, 0], light: [1.5, 1.7, 1.9], reach: 11 },
      { at: [-14.6, 15, -9], light: [3, 2.7, 1.5], reach: 14 },
      { at: [-5.4, 9.6, -1.4], light: [1.6, 1.5, 0.6], reach: 8 },
      { at: [5.4, 9.6, -1.4], light: [1.6, 1.5, 0.6], reach: 8 },
      { at: [0, 9, 13], light: [0.7, 0.68, 0.42], reach: 21 },
      { at: [0, 4.4, -7.4], light: [4.4, 4, 2.6], reach: 10 },
      { at: [0, 0.6, 29], light: [0.9, 1.5, 0.8], reach: 6.5 },
    ],
    above: [0.08, 0.08, 0.047],
    below: [0.045, 0.04, 0.025],
    grey: 0.25,
    darkAbove: [8.5, 19, 0.16],
    mist: [0.044, 0.051, 0.024],
    mistHigh: [0.006, 0.006, 0.004],
    density: 0.021,
    glow: { at: [-15, 14, -10], light: [0.62, 0.68, 0.3], wide: 3 },
    lattice: 0x647f8a,
  },
  blue: {
    colours: { wall: 0x647d81, carved: 0x7f979a, trim: 0x90a8a8, dark: 0x3e4a50, sand: 0xa0adb4, rock: 0x66757c },
    great: { at: [5.5, 19, -13.4], aim: [-2, -6, 5], wide: 124, light: [1.45, 2.9, 3.5] },
    lamps: [
      { at: [0, -1.4, 0], light: [1.7, 2, 2.2], reach: 11 },
      { at: [5.6, 16, -13], light: [1.1, 2.5, 2.7], reach: 17 },
      { at: [-5, 18, -13], light: [0.7, 1.6, 1.8], reach: 14 },
      { at: [-14, 3, -5.4], light: [2, 1.4, 0.6], reach: 6 },
      { at: [0, 9, 13], light: [0.08, 0.22, 0.3], reach: 21 },
      { at: [0, 0.6, 29], light: [0.9, 1.5, 0.8], reach: 6.5 },
    ],
    above: [0.02, 0.056, 0.073],
    below: [0.013, 0.031, 0.043],
    grey: 0.8,
    mist: [0.01, 0.037, 0.056],
    mistHigh: [0.004, 0.022, 0.026],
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
  const middle = placeOut(room, [0, 0, (ROOM.near + ROOM.far) / 2]);
  return Object.assign({}, look, {
    walls: [middle[0], middle[2], (ROOM.near - ROOM.far) / 2, ROOM.half],
    great: Object.assign(lampAt(look.great), { aim: placeOut(room, look.great.aim) }),
    lamps: look.lamps.map(lampAt),
    glow: lampAt(look.glow),
  });
}

// Walls, the leaning roof and the passage to the green hall.
function addShell(builder, colours) {
  const { batch, carvedBar } = builder;
  const plaster = batch("plaster");
  const trim = batch("trim");
  const run = ROOM.near - ROOM.far;
  const tall = ROOM.tall - FLOOR + 1;
  const middleY = (ROOM.tall + FLOOR - 1) / 2;
  const middleZ = (ROOM.near + ROOM.far) / 2;
  const mouth = FLOOR + PASSAGE.tall;
  for (const side of [-1, 1]) {
    plaster.box(1, tall, run + 2, { at: [side * (ROOM.half + 0.5), middleY, middleZ], colour: colours.wall });
    const span = ROOM.half - PASSAGE.half + 1;
    plaster.box(span, tall, 1, { at: [side * (PASSAGE.half + span / 2), middleY, ROOM.near + 0.5], colour: colours.wall });
    // The passage.
    plaster.box(1, PASSAGE.tall + 1.6, PASSAGE.length - 1, { at: [side * (PASSAGE.half + 0.5), FLOOR + PASSAGE.tall / 2, ROOM.near + 0.5 + PASSAGE.length / 2], colour: colours.wall });
    for (let rib = 0; rib < 3; rib += 1) {
      trim.box(0.5, PASSAGE.tall, 0.8, { at: [side * (PASSAGE.half - 0.12), FLOOR + PASSAGE.tall / 2, ROOM.near + 1.8 + rib * 2.4], turn: [0, 0, side * 0.07], colour: colours.trim, strip: ["frieze", "flutes"][rib % 2] });
    }
    trim.box(0.9, PASSAGE.tall + 0.6, 0.9, { at: [side * (PASSAGE.half + 0.4), FLOOR + PASSAGE.tall / 2, ROOM.near - 0.2], turn: [0, 0, side * 0.05], colour: colours.trim, strip: "frieze" });
    // The roof leans in from the sides.
    const lean = side * 0.62;
    batch("flagstone").box(0.8, 17, run + 1, { at: [side * (ROOM.half - 4.6), 24.6, middleZ], turn: [0, 0, lean], colour: colours.wall });
  }
  plaster.box(PASSAGE.half * 2, ROOM.tall - mouth, 1, { at: [0, (ROOM.tall + mouth) / 2, ROOM.near + 0.5], colour: colours.wall });
  plaster.box(PASSAGE.half * 2 + 2, 0.9, PASSAGE.length - 1, { at: [0, mouth + 0.45, ROOM.near + 0.5 + PASSAGE.length / 2], colour: colours.dark });
  batch("flagstone").box(PASSAGE.half * 2, 0.8, PASSAGE.length + 1.4, { at: [0, FLOOR - 0.36, ROOM.near + PASSAGE.length / 2], colour: colours.sand });
  trim.box(PASSAGE.half * 2 + 2, 0.8, 1, { at: [0, mouth + 0.4, ROOM.near - 0.2], colour: colours.trim, strip: "frieze" });
  // Bent bars on the wall behind you, and a ledge with niches.
  const behind = ROOM.near - 0.9;
  for (const side of [-1, 1]) {
    carvedBar([[side * 5, FLOOR - 0.4, behind], [side * 5, 6, behind], [side * 8.4, 13, behind], [side * 9.4, 32, behind]], TO_FAR, { wide: [0.9, 0.9, 1.1, 1.6], deep: 0.8, colour: colours.carved, trimColour: colours.trim });
    trim.box(9.6, 0.8, 1.5, { at: [side * 12, 3.4, behind + 0.1], colour: colours.trim, strip: "frieze" });
    for (const x of [9.4, 13.4]) {
      plaster.box(2.2, 4, 0.2, { at: [side * x, 0.2, behind + 0.86], colour: 0x141a18 });
      for (const edge of [-1, 1]) {
        trim.box(0.4, 4.6, 0.6, { at: [side * x + edge * 1.3, 0.2, behind + 0.6], colour: colours.carved, strip: "flutes" });
      }
    }
  }
}

// The ground and the lattice in it: dark bars over light from below.
function addLattice(builder, room, look) {
  const { batch, ground, kit, amount } = builder;
  const { colours } = look;
  function heightAt(x, z) {
    const [worldX, , worldZ] = placeOut(room, [x, 0, z]);
    return sandAt(worldX, worldZ);
  }
  ground("flagstone", [-ROOM.half, ROOM.half, ROOM.far, ROOM.near], amount(1.3, 1.8, 2.8), (x, z) => { return heightAt(x, z) - 0.02; }, colours.sand);
  const middle = [0, 0, 0];
  const top = LATTICE.top;
  addTurned(kit, batch("trim"), middle, [[6.7, FLOOR - 0.15], [6.5, top - 0.1, "pocked"], [6, top - 0.06, "lips"], [5.6, top - 0.02, "frieze"], [4.6, top - 0.03, "lips"], [4.05, top + 0.03]], 72, 3, { colour: colours.trim });
  batch("shine").add(new kit.THREE.RingGeometry(0.1, 4, 40, 3), { at: [0, top - 0.24, 0], turn: [-Math.PI / 2, 0, 0], colour: look.lattice, worn: 0.45 });
  const metal = 0x5b5a50;
  for (const [radius, thick] of [[0.42, 0.07], [0.95, 0.05], [1.6, 0.06], [2.3, 0.05], [3.1, 0.06], [3.98, 0.1]]) {
    batch("trim").hoop(radius, thick, 48, { at: [0, top - 0.06, 0], turn: [Math.PI / 2, 0, 0], colour: metal });
  }
  const spokes = amount(32, 24, 16);
  for (let index = 0; index < spokes; index += 1) {
    const angle = (index / spokes) * Math.PI * 2;
    let from = 0.95;
    let thick = 0.05;
    if (index % 4 === 0) {
      from = 0.3;
      thick = 0.12;
    }
    const long = 4 - from;
    batch("trim").box(long, 0.1, thick, { at: [Math.cos(angle) * (from + long / 2), top - 0.05, Math.sin(angle) * (from + long / 2)], turn: [0, -angle, 0], colour: metal, strip: "lips" });
  }
  // Four broad arms lie over the rim.
  for (let index = 0; index < 8; index += 1) {
    const angle = ((index + 0.5) / 8) * Math.PI * 2;
    batch("trim").box(2.7, 0.16, 0.3, { at: [Math.cos(angle) * 5.3, top + 0.02, Math.sin(angle) * 5.3], turn: [0, -angle, 0], colour: colours.dark, strip: "frieze" });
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
    batch.add(body, Object.assign({ worn: 0.3 }, options));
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
  const shape = batch.join();
  for (const unused of ["joint", "sway", "shine"]) {
    shape.deleteAttribute(unused);
  }
  const mesh = new THREE.Mesh(shape, stone.stone("slate"));
  mesh.position.y = COLLAR;
  mesh.userData.stopsLight = true;
  return mesh;
}

// A bar that stands up straight and then bends away to `side`.
function addBent(builder, colours, [x, z], side, { bend, reach, wide, facing = TO_NEAR }) {
  builder.carvedBar([[x, FLOOR - 0.6, z], [x, bend, z], [x + side * reach, bend + reach * 1.45, z], [x + side * reach * 1.12, 32, z]], facing, { wide: [wide, wide, wide * 1.1, wide * 1.5], deep: [wide * 0.95, wide * 0.95, wide * 0.85, wide * 0.8], colour: colours.carved, trimColour: colours.trim, band: 0.24, isBothSides: true });
}

// What stands only in the yellow room.
function addYellow(builder, colours, heightAt, glows) {
  const { batch, splinter, boulder, carvedBar, brightShards, random, amount, rock } = builder;
  const trim = batch("trim");
  // The far wall is fluted from floor to roof.
  batch("plaster").box(36, 35, 1, { at: [0, 14, ROOM.far - 0.5], colour: colours.wall });
  const panels = amount(26, 18, 10);
  for (let index = 0; index < panels; index += 1) {
    const x = -16.5 + (33 / panels) * (index + 0.5);
    trim.box((33 / panels) * 0.8, 33, 0.5, { at: [x, 13.4, ROOM.far + 0.2 + (index % 2) * 0.12], colour: colours.wall, strip: ["flutes", "pocked", "flutes", "frieze"][index % 4] });
  }
  // Two carved uprights with a wall of tall crystals between them.
  for (const side of [-1, 1]) {
    carvedBar([[side * 5.6, FLOOR - 0.4, -11.8], [side * 5, 6, -12], [side * 5, 32, -12.4]], TO_NEAR, { wide: 0.8, deep: 0.7, colour: colours.carved, trimColour: colours.trim });
    carvedBar([[side * 9.6, FLOOR - 0.4, -13.2], [side * 9, 5, -13.4], [side * 8.4, 9, -13.6], [side * 8.4, 32, -14]], TO_NEAR, { wide: 0.7, deep: 0.6, colour: colours.carved, trimColour: colours.trim });
  }
  for (const [count, low, high, left, right, z] of [[15, 5.5, 12.5, -4.4, 4.4, -12.6], [14, 3, 8.4, -4.4, 4.4, -11.4], [11, 1.4, 4.2, -4.2, 4.2, -10.4], [9, 3, 9.6, 6.6, 15.8, -13], [6, 2, 5, 6.6, 15.8, -11.6]]) {
    for (let index = 0; index < count; index += 1) {
      const x = left + ((right - left) * (index + 0.5)) / count;
      const height = low + (high - low) * random();
      const wide = 0.5 + random() * 0.45;
      rock("slate", layerCuts(random, [-wide, 0, -wide], [wide, height, wide], (random() - 0.5) * 3), { at: [x, FLOOR - 0.3, z + random() * 0.7], turn: [0.04, random() * 6, (random() - 0.5) * 0.1], colour: 0xb3a486, bevel: 0.05 });
    }
  }
  // Four buttresses, their feet in broken rock; the inner two carry lamps.
  for (const side of [-1, 1]) {
    addBent(builder, colours, [side * 6.9, -2.6], side, { bend: 8.2, reach: 4.6, wide: 0.95 });
    addBent(builder, colours, [side * 13, 7], side, { bend: 6.6, reach: 3.4, wide: 1.25 });
    brightShards([side * 5.9, 9.2, -1.5], 3, 0.5, 0xfff0a8);
    glows.push([side * 5.9, 9.3, -1.3, 2.2, [0.7, 0.66, 0.24]]);
    for (const [x, z, count] of [[6.9, -2.6, 6], [13, 7, 11]]) {
      for (let index = 0; index < count; index += 1) {
        const angle = (index / count) * 6.28 + random();
        const at = [side * x + Math.cos(angle) * 1.5, z + Math.sin(angle) * 1.4];
        splinter([at[0], heightAt(...at) - 0.3, at[1]], 1.2 + random() * 2.6, 0.7 + random() * 0.4, 0x83755c);
      }
    }
  }
  // A ledge at the left, two long lamps on the wall over it, and a slab beside it.
  trim.box(8.6, 0.5, 5, { at: [-13, 3.6, -13.6], colour: colours.trim, strip: "lips" });
  trim.box(8.6, 1.1, 0.5, { at: [-13, 2.9, -11.3], colour: colours.trim, strip: "frieze" });
  batch("plaster").box(8, 6, 4.4, { at: [-13, 0, -14], colour: colours.wall });
  trim.box(9, 0.5, 4, { at: [13.4, 4.2, -14.4], colour: colours.trim, strip: "lips" });
  for (const [y, z] of [[17, -10.6], [13.6, -9.9]]) {
    batch("shine").box(0.3, 2.2, 0.34, { at: [-16.6, y, z], colour: 0xfff2c4, worn: 0 });
    glows.push([-16.2, y, z, 5, [0.95, 0.85, 0.42]]);
  }
  for (let index = 0; index < 7; index += 1) {
    carvedBar([[-16.6, FLOOR, 18 - index * 4.4], [-16.6, 9, 18 - index * 4.4], [-15.4, 32, 18 - index * 4.4]], [0, 0, 1], { wide: 0.5, deep: 0.5, colour: colours.carved, trimColour: colours.trim, band: 0.16 });
    carvedBar([[16.6, FLOOR, 18 - index * 4.4], [16.6, 9, 18 - index * 4.4], [15.4, 32, 18 - index * 4.4]], [0, 0, -1], { wide: 0.5, deep: 0.5, colour: colours.carved, trimColour: colours.trim, band: 0.16 });
  }
  boulder([-10.6, heightAt(-10.6, -4.6), -4.6], 2.6, 0x9a927a, "rock");
  boulder([-11.4, heightAt(-11.4, 1), 1], 1.3, 0x83755c);
  // Two stones stand by the way to the sword, which goes up by worn steps.
  for (const side of [-1, 1]) {
    splinter([side * 3.5, heightAt(side * 3.5, 9.4) - 0.3, 9.4], 3, 0.72, 0x83755c, "slate", [0, side * 0.6, side * -0.05]);
    splinter([side * 3.1, heightAt(side * 3.1, 10.3) - 0.3, 10], 1.1, 0.55, 0x83755c);
  }
  for (let step = 0; step < 4; step += 1) {
    trim.box(4.4, 0.3, 0.5, { at: [0, heightAt(0, 8.4 + step * 1.7) + 0.02, 8.4 + step * 1.7], colour: colours.trim, strip: "frieze" });
  }
  for (const [x, z, height, wide] of [[14.6, -3, 6.4, 1.7], [15.4, -1, 4.2, 1.5], [13.6, -5, 3, 1.2]]) {
    splinter([x, heightAt(x, z) - 0.4, z], height, wide, 0x83755c);
  }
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
  addAltar(builder, [-5.6, -1.7], 0.2, LATTICE.top - 0.1, false);
  addAltar(builder, [4.6, 1.2], -0.15, LATTICE.top - 0.1, false);
  addAltar(builder, [-3, 4.8], 0.35, LATTICE.top - 0.1, true);
  // Bent bars round it, and two great beams that meet high over the way in.
  addBent(builder, colours, [-10, 2.4], -1, { bend: 1.4, reach: 5.6, wide: 0.95 });
  addBent(builder, colours, [-7.6, -11], -1, { bend: 3, reach: 4.4, wide: 0.7 });
  addBent(builder, colours, [8.8, -10.6], 1, { bend: 4.6, reach: 3.6, wide: 0.75 });
  addBent(builder, colours, [13.4, 12], 1, { bend: 4, reach: 2.4, wide: 1.4 });
  addBent(builder, colours, [-13.6, 13], -1, { bend: 7, reach: 1.9, wide: 1.1 });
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
// is the light that falls into the blue one, and null in the other.
export async function createSwordRoom(name, { kit, quality, renderer, rest }) {
  const { THREE } = kit;
  const room = SWORD_ROOMS[name];
  const look = LOOKS[name];
  const { colours } = look;
  const group = new THREE.Group();
  group.position.set(room.x, 0, room.z);
  group.rotation.y = room.turn;
  const stone = createStone(kit, quality, lookInPlace(room, look));
  const builder = Object.assign(createBuilder(kit, quality, 7300 + name.length), { kit });
  const { scatter, boulder, amount, random } = builder;
  const glows = [[0, LATTICE.top + 0.5, 0, 7, [0.12, 0.16, 0.2]]];
  addShell(builder, colours);
  await rest();
  const heightAt = addLattice(builder, room, look);
  await rest();
  if (name === "yellow") {
    addYellow(builder, colours, heightAt, glows);
  } else {
    addBlue(builder, colours, heightAt, glows);
  }
  await rest();
  function openGround(next) {
    const x = (next() - 0.5) * 32;
    const z = ROOM.far + 4 + next() * (ROOM.near - ROOM.far - 5);
    if (Math.hypot(x, z) < LATTICE.rim + 0.4 || (Math.abs(x) < 2.4 && z > 0)) {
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
  builder.batch("flagstone").add(new THREE.PlaneGeometry(ROOM.half * 2, ROOM.near - ROOM.far + 1), { at: [0, ROOM.tall - 0.4, (ROOM.near + ROOM.far) / 2], turn: [Math.PI / 2, 0, 0], colour: colours.dark });
  builder.finish(group, stone);
  await rest();
  const sword = makeSword(kit, stone);
  group.add(sword);
  const glowMesh = stone.makeGlows(glows);
  group.add(glowMesh);
  let shaft = null;
  if (name === "blue") {
    shaft = makeShaft(kit, quality, stone);
    group.add(shaft);
  }
  stone.drawSight(renderer, group);

  return {
    group,
    stone,
    shaft,
    update(seconds) {
      // It hangs in the air, and never quite still.
      sword.position.y = COLLAR + Math.sin(seconds * 0.7) * 0.07;
      if (shaft !== null) {
        shaft.material.uniforms.uMoment.value = seconds;
      }
    },
    dispose() {
      stone.dispose();
    },
  };
}
