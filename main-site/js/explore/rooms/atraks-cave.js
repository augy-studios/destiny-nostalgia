// Explore: the cave under Clarity Control, where the tall dark statue stands that
// speaks. A broken shell of scaly ice bends over it; on both sides are galleries
// of trusses with yellow tarpaulins, small huts, and a white wall behind it.
import { PAINTS, paintOf } from "./atraks-paints.js";
import { REGIONS } from "./atraks-pictures.js";
import { CAVE, DECK, LINK, PASSAGE, STATUE, caveFloorAt } from "./atraks-plan.js";
import { INK, doorPanel, railing, softShadow, stripLamp, tarpaulin, truss, wallMark } from "./atraks-things.js";

const VEIL = paintOf("#54352c", { gloss: 0.72 });
const VEIL_EDGE = paintOf("#7d5a4d", { gloss: 0.6 });
const SHELL = paintOf("#4a5062", { gloss: 0.62, kind: "scales" });
const HUT = paintOf("#55504a", { gloss: 0.3, kind: "plates" });
const HUT_LIGHT = paintOf("#ffd9a0", { glow: 1.1 });
const ORANGE_SCREEN = paintOf("#ffffff", { kind: "screen", glow: 2.6 });

// Numbers from -1 to 1 that change slowly with x and y.
function wander(x, y) {
  return Math.sin(x * 1.7 + y * 0.9) * 0.5 + Math.sin(x * 3.1 - y * 2.3 + 1.7) * 0.3 + Math.sin(x * 6.3 + y * 4.1 + 0.6) * 0.2;
}

// The rock keeps above this height at the gate.
const GATE_TOP = 4.4;

// The figure: a cloak that falls from the crown of the head to the floor.
function buildStatue(set) {
  const { solid } = set;
  const foot = STATUE.y + 0.62;
  // How wide the cloak is at a height, from the floor up.
  const shape = [[0, 2.35, 1.7], [0.12, 2.55, 1.7], [0.3, 2.35, 1.5], [0.5, 1.78, 1.2], [0.66, 1.3, 0.95], [0.76, 1.12, 0.8], [0.815, 0.86, 0.66], [0.85, 0.6, 0.55], [0.9, 0.55, 0.56], [0.95, 0.47, 0.49], [0.985, 0.27, 0.29], [1, 0.01, 0.01]];
  function wideAt(share) {
    for (let index = 0; index < shape.length - 1; index += 1) {
      const [from, wide, deep] = shape[index];
      const [to, nextWide, nextDeep] = shape[index + 1];
      if (share <= to) {
        const part = (share - from) / (to - from);
        return [wide + (nextWide - wide) * part, deep + (nextDeep - deep) * part];
      }
    }
    return [0.01, 0.01];
  }
  const columns = solid.pieces(132, 48);
  const rows = solid.pieces(76, 26);
  solid.skin(columns, rows, (across, along) => {
    const angle = -across * Math.PI * 2;
    const share = along ** 0.86;
    const [wide, deep] = wideAt(share);
    // Folds run down from the shoulders and get deeper towards the floor.
    const loose = Math.min(1, Math.max(0, 0.93 - share) / 0.5);
    const bent = angle + wander(angle, share * 1.6) * 0.1;
    const folds = Math.sin(bent * 13) * 0.06 + Math.sin(bent * 24 + 1.2) * 0.045 + Math.sin(bent * 7 + 0.4) * 0.05;
    const front = Math.max(Math.cos(angle + Math.PI / 2 + Math.PI), 0);
    const reach = 1 + folds * loose * 1.25 + front * front * loose * 0.05;
    const hem = Math.sin(angle * 11 + 1) * 0.06 * Math.max(0, 1 - share * 12);
    return [STATUE.x + Math.cos(angle) * wide * reach, foot + share * 9.1 + hem, STATUE.z + Math.sin(angle) * deep * reach];
  }, VEIL, { shadeAt(across, along) { return 0.55 + 0.45 * Math.min(1, along * 3); } });
  // The two long hems of the open cloak in front, and beads down the middle.
  for (const side of [-1, 1]) {
    const line = [];
    for (let step = 0; step <= 26; step += 1) {
      const share = 0.02 + (step / 26) * 0.76;
      const [, deep] = wideAt(share);
      line.push([STATUE.x + side * (0.3 + 0.32 * (1 - share) + 0.03 * Math.sin(step)), foot + share * 9.1, STATUE.z - deep * (1.04 + 0.04 * Math.sin(step * 0.8))]);
    }
    solid.pipe(line, 0.045, 7, VEIL_EDGE);
  }
  // Thin wet threads that run down between the hems.
  for (const [aside, top, low] of [[-0.42, 0.88, 0.34], [-0.2, 0.93, 0.1], [-0.05, 0.9, 0.28], [0.14, 0.94, 0.16], [0.34, 0.87, 0.4]]) {
    const line = [];
    for (let step = 0; step <= 18; step += 1) {
      const share = low + ((top - low) * step) / 18;
      const [wide, deep] = wideAt(share);
      const slant = Math.min(Math.abs(aside) / wide, 0.9);
      line.push([STATUE.x + aside * (1.3 - share * 0.5), foot + share * 9.1, STATUE.z - deep * Math.sqrt(1 - slant * slant) * 1.075]);
    }
    solid.pipe(line, 0.028, 5, VEIL_EDGE);
  }
}

// The round ribbed plate it stands on, lit red from below.
function buildPlate(set) {
  const { solid } = set;
  const { x, y, z, plate } = STATUE;
  const red = paintOf("#2c1512", { gloss: 0.5 });
  solid.lathe(x, z, [
    [plate + 0.5, y - 1.1, PAINTS.dark, 0.4], [plate + 0.2, y - 0.3, PAINTS.oldSteel], [plate, y - 0.06, PAINTS.oldSteel], [plate - 0.1, y, PAINTS.dark], [plate - 0.8, y, red], [plate - 0.86, y - 0.05, red], [plate - 0.95, y - 0.05, PAINTS.oldSteel], [plate - 0.98, y + 0.06, PAINTS.oldSteel], [plate - 1.3, y + 0.08, PAINTS.dark],
    [3.6, y + 0.1, PAINTS.oldSteel], [3.55, y + 0.34, PAINTS.oldSteel], [3.4, y + 0.36, PAINTS.dark], [3, y + 0.36, red], [2.94, y + 0.34, red], [2.88, y + 0.34, PAINTS.oldSteel], [2.84, y + 0.6, PAINTS.oldSteel], [2.7, y + 0.62, PAINTS.dark], [0, y + 0.62, null],
  ], 72);
  for (let rib = 0; rib < 36; rib += 1) {
    const angle = (rib / 36) * Math.PI * 2;
    solid.push({ at: [x, y, z], turn: angle });
    solid.block([-0.06, 0.03, 3.75], [0.06, 0.11, plate - 1.35], PAINTS.steel, { skip: "y" });
    solid.block([-0.14, -0.02, plate - 0.76], [0.14, 0.05, plate - 0.14], PAINTS.oldSteel, { edge: 0.02, skip: "y" });
    solid.pop();
  }
  softShadow(set, x - 2, z - 1.6, x + 2, z + 1.6, y + 0.62, 0.85, 0.5);
}

// The broken shell of scales over the statue, open to the east and the north.
function buildShell(set) {
  const { solid } = set;
  const radius = 9.4;
  const middle = [0.6, 1.4, STATUE.z + 0.4];
  function ragged(at, seed) {
    return (Math.abs(Math.sin(at * 9 + seed)) * 0.5 + Math.abs(Math.sin(at * 23 + seed * 2)) * 0.3 + Math.abs(Math.sin(at * 47)) * 0.2);
  }
  solid.skin(solid.pieces(72, 24), solid.pieces(46, 16), (across, along) => {
    // From the back round by the east to the front; from under the floor to the top.
    const edge = 0.35 * ragged(along * 3, 1) * Math.max(along, 0.15);
    const from = 1.95 - 0.35 * ragged(along * 3, 4);
    const angle = from + across * (-1.05 + edge - from + 0.55 * along);
    const up = -0.72 + along * (2.08 - 0.32 * ragged(across * 3, 2));
    const lump = 1 + wander(angle * 3, up * 3) * 0.022;
    const flat = Math.cos(up) * radius * lump;
    return [middle[0] + Math.cos(angle) * flat, middle[1] + Math.sin(up) * radius * lump * 1.06, middle[2] + Math.sin(angle) * flat];
  }, SHELL, { isDouble: true });
}

// One gallery along a side of the cave, as the eastern one lies.
function buildGallery(set, isEast) {
  const { solid } = set;
  const inner = 10.6;
  const outer = 17.6;
  const from = DECK.south;
  const to = 71;
  for (const height of [-1.4]) {
    solid.block([inner, height - 0.2, from - 1], [outer, height, to], PAINTS.darkPlain, { top: PAINTS.grate });
    truss(set, [inner + 0.08, height - 0.16, from], [inner + 0.08, height - 0.16, to], 0.8, { paint: PAINTS.oldSteel, bay: 1.3, thick: 0.12 });
    railing(set, [[inner + 0.1, from], [inner + 0.1, to]], height, { paint: PAINTS.oldSteel, gap: 2 });
  }
  // Posts, and heavy trusses overhead with tarpaulins slung between them.
  for (let z = from + 0.4; z < to; z += 5.2) {
    for (const x of [inner + 0.3, outer - 0.3]) {
      solid.block([x - 0.16, caveFloorAt(x, z) - 0.6, z - 0.16], [x + 0.16, 9.4, z + 0.16], PAINTS.oldSteel, { skip: "yY" });
      solid.block([x - 0.26, 3.9, z - 0.26], [x + 0.26, 4.3, z + 0.26], PAINTS.oldSteel, { edge: 0.05 });
    }
    truss(set, [inner + 0.3, 8.9, z], [outer - 0.3, 8.9, z], 1.2, { paint: PAINTS.oldSteel, bay: 1.4, thick: 0.13 });
  }
  for (const [height, tall] of [[4.2, 1.5], [6.4, 1.1], [9, 1.2]]) {
    truss(set, [inner + 0.3, height, from], [inner + 0.3, height, to], tall, { paint: PAINTS.oldSteel, bay: 1.9, thick: 0.16 });
  }
  solid.pipe([[inner + 0.9, 7.3, from], [inner + 0.9, 7.2, 55], [inner + 1.1, 7.4, to]], 0.2, 12, paintOf("#24433c", { gloss: 0.5 }));
  solid.pipe([[inner + 1.5, 7.7, from], [inner + 1.5, 7.6, 58], [inner + 1.4, 7.8, to]], 0.12, 10, PAINTS.oldSteel);
  for (let z = from + 0.4; z < to - 5; z += 5.2) {
    const seed = z * 1.3 + Number(isEast);
    solid.skin(solid.pieces(16, 7), solid.pieces(12, 6), (across, along) => {
      const sag = Math.sin(across * Math.PI) * (0.9 + 0.3 * Math.sin(seed)) * (0.6 + 0.4 * Math.sin(along * Math.PI));
      return [inner + 0.4 + along * (outer - inner - 0.6), 9 - sag + wander(across * 5 + seed, along * 5) * 0.12, z + across * 5.2];
    }, PAINTS.yellowCloth, { isDouble: true });
  }
  // The huts: low houses for the workers, with a lit window or two.
  for (const [z, wide, tall, isLit] of [[46.6, 3.4, 1.9, true], [52, 4.6, 2.3, false], [59, 4.2, 2, true], [65.6, 4.8, 2.4, false]]) {
    const x = inner + 1.5;
    solid.block([x, -1.4, z - wide / 2], [outer - 0.2, -1.4 + tall, z + wide / 2], HUT, { edge: 0.06, skip: "y" });
    solid.block([x - 0.3, -1.4 + tall, z - wide / 2 - 0.3], [outer, -1.24 + tall, z + wide / 2 + 0.3], PAINTS.darkPlain, { edge: 0.05 });
    solid.block([x + 0.8, -1.24 + tall, z - 0.7], [x + 2.2, -0.8 + tall, z + 0.6], PAINTS.oldSteel, { edge: 0.05, skip: "y" });
    solid.block([x - 0.05, -1.4, z - 0.45], [x + 0.02, 0.2, z + 0.45], PAINTS.darkPlain, { skip: "yX" });
    for (const side of [-1, 1]) {
      let glass = PAINTS.black;
      if (isLit && side > 0) {
        glass = HUT_LIGHT;
      }
      solid.block([x - 0.06, -0.7, z + side * wide * 0.32 - 0.4], [x + 0.02, 0, z + side * wide * 0.32 + 0.4], glass, { skip: "X" });
      solid.block([x - 0.09, -0.78, z + side * wide * 0.32 - 0.48], [x - 0.02, -0.7, z + side * wide * 0.32 + 0.48], HUT, { skip: "X" });
    }
  }
  tarpaulin(set, { x: inner + 0.95, y: -1.4, z: 49.2, wide: 1.1, deep: 1.4, tall: 1, seed: 2 });
}

export function buildCave(set) {
  const { solid } = set;
  // Rock and ice all round. The way in from the control room stays open.
  const columns = solid.pieces(84, 34);
  const between = (Math.PI * 2 * CAVE.across) / columns;
  const clear = PASSAGE.east + between + 0.3;
  const rows = solid.pieces(40, 18);
  solid.skin(columns, rows, (across, along) => {
    const angle = Math.PI * 2 * across - Math.PI / 2;
    const up = -0.36 + along * (Math.PI / 2 + 0.36);
    // Smooth right at the top, where all columns meet.
    const rough = Math.min((1 - along) * 5, 1);
    const lump = 1 + (wander(angle * 2.4, up * 3) * 0.045 + Math.sin(angle * 13 + up * 9) * 0.008) * rough;
    const x = CAVE.x + Math.cos(angle) * Math.cos(up) * CAVE.across * lump;
    const z = CAVE.z + Math.sin(angle) * Math.cos(up) * CAVE.along * lump;
    const y = CAVE.y + Math.sin(up) * CAVE.up * lump;
    // Lifted clear of the gate, so that the way back stays open to see.
    if (Math.abs(x) < clear && y < GATE_TOP && z < DECK.north + 1) {
      return [x, GATE_TOP, DECK.north];
    }
    // Flat behind the wall beside the gate, so that no splinter comes through it.
    if (Math.abs(x) < clear + between * 3 && z < DECK.north + 2.4) {
      return [x, y, DECK.north];
    }
    return [x, y, Math.max(z, DECK.north)];
  }, PAINTS.rock, { shadeAt(across, along) { return 0.5 + 0.5 * Math.sin(Math.min(along * 1.3, 1) * Math.PI * 0.8); } });
  solid.skin(solid.pieces(54, 24), solid.pieces(48, 20), (across, along) => {
    const x = CAVE.x + (across * 2 - 1) * (CAVE.across + 1);
    const z = CAVE.z - (along * 2 - 1) * (CAVE.along + 1);
    return [x, caveFloorAt(x, z), Math.max(z, DECK.north)];
  }, PAINTS.ice);
  // Loose blocks of ice and stone on the floor.
  for (let index = 0; index < 34; index += 1) {
    const angle = index * 2.39996;
    const far = 6.6 + ((index * 37) % 100) * 0.034;
    const x = STATUE.x + Math.cos(angle) * far;
    const z = STATUE.z + Math.sin(angle) * far;
    const size = 0.25 + ((index * 53) % 100) * 0.008;
    solid.push({ at: [x, caveFloorAt(x, z) + size * 0.25, z], turn: angle * 3, tip: Math.sin(index) * 0.5, roll: Math.cos(index * 2) * 0.4, scale: size });
    solid.block([-0.9, -0.6, -0.7], [0.9, 0.6, 0.8], PAINTS.ice, { edge: 0.4 });
    solid.pop();
  }

  // The deck before it, with railings and the wall it comes out of.
  solid.block([DECK.west, -0.3, DECK.north], [DECK.east, 0, DECK.south], PAINTS.darkPlain, { top: PAINTS.grate });
  truss(set, [DECK.west, -0.2, DECK.south - 0.1], [DECK.east, -0.2, DECK.south - 0.1], 1, { paint: PAINTS.oldSteel, bay: 1.4, thick: 0.12 });
  railing(set, [[-10.5, DECK.south - 0.1], [10.5, DECK.south - 0.1]], 0, { paint: PAINTS.oldSteel, gap: 2 });
  const front = DECK.north + 0.02;
  // The rock under the deck, where the big shell of rock leaves a gap for the gate.
  const under = clear + between + 0.5;
  solid.plate([[-under, -7, front], [under, -7, front], [under, 0, front], [-under, 0, front]], PAINTS.rock, { shade: 0.5 });
  const gate = PASSAGE.east + 0.1;
  for (const [from, to, foot] of [[DECK.west - 4, -gate, 0], [gate, DECK.east + 4, 0], [-gate, gate, PASSAGE.ceiling]]) {
    solid.plate([[from, foot, front], [to, foot, front], [to, 8.6, front], [from, 8.6, front]], PAINTS.grey);
  }
  for (const x of [-9, -5, 5, 9]) {
    solid.block([x - 0.4, 0, front], [x + 0.4, 8.6, front + 0.5], PAINTS.dark, { edge: 0.1, skip: "yYz" });
  }
  stripLamp(set, [-12, 3.4, front + 0.5], [-3, 3.4, front + 0.5], 0.14, PAINTS.softLamp, PAINTS.dark);
  stripLamp(set, [3, 3.4, front + 0.5], [12, 3.4, front + 0.5], 0.14, PAINTS.softLamp, PAINTS.dark);
  doorPanel(set, { x: gate + 0.7, y: 1.5, z: front });

  buildStatue(set);
  buildPlate(set);
  buildGallery(set, true);
  solid.push({ isMirrored: true });
  set.marks.push({ isMirrored: true });
  buildShell(set);
  buildGallery(set, false);
  set.marks.pop();
  solid.pop();

  // The white curved wall behind the statue, its picture and the small screen.
  const middle = [-0.5, STATUE.z - 1.6];
  const radius = 11;
  const steps = solid.pieces(28, 12);
  for (let step = 0; step < steps; step += 1) {
    const [from, to] = [step, step + 1].map((index) => { return 0.56 + (index / steps) * 1.76; });
    const [fromX, fromZ] = [middle[0] + Math.cos(from) * radius, middle[1] + Math.sin(from) * radius];
    const [toX, toZ] = [middle[0] + Math.cos(to) * radius, middle[1] + Math.sin(to) * radius];
    solid.plate([[fromX, -4.4, fromZ], [toX, -4.4, toZ], [toX, 1.5, toZ], [fromX, 1.5, fromZ]], PAINTS.white, { shades: [0.5, 0.5, 1, 1] });
    solid.plate([[fromX, 1.5, fromZ], [toX, 1.5, toZ], [toX * 1.04, 1.9, toZ + 0.5], [fromX * 1.04, 1.9, fromZ + 0.5]], PAINTS.whitePlain);
  }
  wallMark(set, "seated", [6.5, -0.7, middle[1] + 8.1], 4.8, 3.2, INK.black, Math.PI + 0.71);
  // The tall red banner of plates with the company's sign over it.
  solid.block([-1.4, 1.6, middle[1] + 10.7], [5.4, 9.6, middle[1] + 11.2], paintOf("#6b2a20", { gloss: 0.4, kind: "plates" }), { edge: 0.1, skip: "yZ" });
  wallMark(set, "logo", [2, 5.4, middle[1] + 10.68], 5, 3.7, INK.deepRed, Math.PI);
  solid.push({ at: [-4.4, -3.2, middle[1] + 8.6], turn: Math.PI - 0.4 });
  solid.block([-0.75, 0, -0.3], [0.75, 0.9, 0.3], PAINTS.dark, { edge: 0.06, skip: "y" });
  solid.block([-0.8, 0.9, -0.12], [0.8, 1.95, 0.06], PAINTS.black, { edge: 0.05 });
  solid.pop();
  solid.push({ at: [-4.4, -3.2, middle[1] + 8.6], turn: Math.PI - 0.4 });
  solid.picture([0, 1.42, 0.07], [0.68, 0, 0], [0, 0.44, 0], ORANGE_SCREEN, REGIONS.orangeScreen);
  solid.pop();
  // The opening in the east to the shaft, framed.
  // The frame stands a little behind the walls of the link, so that they never share a plane.
  solid.block([19, -4.4, LINK.north - 0.4], [21.4, -4.2 + LINK.height + 0.4, LINK.north - 0.02], PAINTS.dark, { edge: 0.1, skip: "yX" });
  solid.block([19, -4.4, LINK.south + 0.02], [21.4, -4.2 + LINK.height + 0.4, LINK.south + 0.4], PAINTS.dark, { edge: 0.1, skip: "yX" });
}

export function buildCaveMist() {
  const { x, z } = STATUE;
  const clouds = [
    { at: [x, -2, z], size: 7.5, light: [0.075, 0.009, 0.009] }, { at: [x + 1, 4.4, z + 6], size: 7, light: [0.07, 0.02, 0.022] }, { at: [x - 5, 3, z + 5], size: 7, light: [0.034, 0.01, 0.035] },
    { at: [x - 7, 8, z - 1], size: 7, light: [0.016, 0.012, 0.034] }, { at: [x + 9, -1, z - 3], size: 6, light: [0.012, 0.014, 0.018] }, { at: [-4.4, -1.6, z + 7.4], size: 1.8, light: [0.2, 0.085, 0.015], drift: 0.2 },
    { at: [0, 9, 47], size: 6, light: [0.014, 0.03, 0.034] },
  ];
  return clouds;
}
