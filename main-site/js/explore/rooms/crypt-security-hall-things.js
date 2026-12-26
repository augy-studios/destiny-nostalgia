// Explore, Restricted: what stands about in the hall, after a video of the raid:
// the dark half's cable drums, servers and trolleys, and the light half's cabinets,
// bench, container and the machines on its platform. Most of it is the game's own
// furniture in the places where the raid has it.
import { roundRing } from "../../play/crypt-security-scene-kit.js";
import { SUNKEN_FLOOR } from "../../play/crypt-security-scene-plan.js";
import { addDashColumn, addHose } from "../../play/crypt-security-scene-things.js";
import { hallGroundAt, PLATFORM_TOP, UPPER_DECK } from "./crypt-security-hall-plan.js";

const QUARTER = Math.PI / 2;
const PIT = SUNKEN_FLOOR;

// Rounded crates: x, floor, z, turn, width, depth, height.
export const HALL_CRATES = [
  [5.9, 0, -15.8, 0.3, 1.7, 1.2, 1.5], [9.3, PLATFORM_TOP, -18.6, -0.2, 1.8, 1.3, 1.5], [14.4, PLATFORM_TOP, -20.2, 0.9, 1.7, 1.2, 1.5], [17.5, PIT, -1.2, 0.3, 1.5, 1.1, 1.1],
  [22.6, 0, 9.4, 0.8, 1.6, 1.1, 1.3], [12.2, PIT, -15.4, 0.2, 1.5, 1.1, 0.7], [-23.6, 0, 3.2, 0.2, 1.5, 1.1, 1.2], [-6.8, 0, 13.6, 0.9, 1.5, 1.1, 1.2],
];
// What the game's own maker of clutter (addClutter) puts where here.
export const HALL_CLUTTER = {
  ledgeFrom: -18.6,
  crates: HALL_CRATES,
  carts: [[10.6, 0, -6.5, -0.7], [9.4, 0, -6.4, -0.5], [21.6, 0, 3.8, -1.2], [8.9, PIT, -14.9, 0.1], [10, PIT, -15.1, 0.1], [18.4, PIT, -14.3, -0.5], [19.4, PIT, -13.6, -0.7], [-22.7, 0, 8.8, 1.2]],
  trolleys: [[2.6, 0, -3.6, 1.7, 5], [13.2, PLATFORM_TOP, -20.4, 0.1, 31], [22.4, 0, 6.4, -1.4, 9], [15.7, PIT, 0.9, 0.4, 12], [-4.6, 0, 9.6, -1.6, 21], [-23.5, UPPER_DECK, -12.8, QUARTER, 25]],
  sheetings: [[7.6, 17.2, 4.6, 3, "#cfe0e4"], [-8.4, 18.2, 3.8, 2.6, "#6b6068"]],
  hoses: [
    [[[8.6, 0.05, -5.8], [8, 0.05, -5.1], [8.8, 0.06, -4.8], [9, 0.06, -5.6], [8.2, 0.07, -5.7], [8.1, 0.07, -5], [8.9, 0.05, -5.2], [7.4, 0.05, -4.4], [6.4, 0.05, -4.9]], 0.05, "#2a2f31"],
    [[[13, PIT + 0.05, -16.2], [13.8, PIT + 0.05, -15], [13, PIT + 0.05, -14], [11.6, PIT + 0.05, -14.3], [10.8, PIT + 0.05, -13]], 0.045, "#1f2527"],
    [[[-3, 0.04, 9], [-4.8, 0.04, 8.2], [-6, 0.04, 9.4], [-8, 0.04, 9]], 0.04, "#1a1518"],
    // From the two small red reels by the south deck.
    [[[-13.6, 0.04, 11.4], [-12.6, 0.04, 10.6], [-13.4, 0.04, 9.4], [-12.4, 0.04, 8.8], [-12.2, 0.04, 9.8]], 0.035, "#a8252c"],
    [[[-22.9, UPPER_DECK + 0.04, -13.9], [-22, UPPER_DECK + 0.04, -14.4], [-22.6, UPPER_DECK + 0.04, -15.2], [-21.6, UPPER_DECK + 0.04, -15.8]], 0.035, "#1a1518"],
  ],
  heightAt: hallGroundAt,
};

// A red cable drum that lies on a frame of bent pipe.
function addDrum(model, x, y, z, turn, colour) {
  model.at(x, y + 0.62, z, turn, QUARTER);
  model.use({ map: "metal", colour });
  model.lathe(0, -0.42, 0, [[0.3, 0], [0.32, 0.03], [0.32, 0.81], [0.3, 0.84]], { segments: 18 });
  model.use({ map: "metal", colour: "#2a2328" });
  for (const end of [-0.5, 0.42]) {
    model.lathe(0, end, 0, [[0, 0], [0.46, 0], [0.48, 0.03], [0.46, 0.08], [0, 0.08]], { segments: 20 });
  }
  model.at(x, y, z, turn);
  model.use({ map: "metal", colour: "#4b4148" });
  for (const side of [-1, 1]) {
    model.tube([[side * 0.62, 0.04, -0.72], [side * 0.62, 1.02, -0.66], [side * 0.62, 1.12, -0.5], [side * 0.62, 1.12, 0.5], [side * 0.62, 1.02, 0.66], [side * 0.62, 0.04, 0.72]], 0.032, { sides: 6 });
  }
  for (const front of [-0.72, 0.72]) {
    model.bar([-0.62, 0.05, front], [0.62, 0.05, front], 0.05);
    model.bar([-0.62, 1, front * 0.92], [0.62, 1, front * 0.92], 0.045);
  }
  model.at(0, 0, 0);
}

// A small reel that stands on its end.
function addReel(model, x, y, z, size) {
  model.at(x, y, z);
  model.use({ map: "metal", colour: "#a8252c" });
  model.lathe(0, 0.04, 0, [[size * 0.62, 0], [size * 0.66, size * 0.6], [size * 0.62, size * 1.2]], { segments: 14 });
  model.use({ map: "metal", colour: "#cfc3c8" });
  for (const up of [0, size * 1.2]) {
    model.lathe(0, up, 0, [[0, 0], [size, 0], [size, 0.04], [0, 0.05]], { segments: 16 });
  }
  model.at(0, 0, 0);
}

// A round fan in a ring, on two feet.
function addFan(model, x, y, z, turn) {
  model.at(x, y + 0.62, z, turn, QUARTER);
  model.use({ map: "metal", colour: "#574b54" });
  model.lathe(0, -0.13, 0, [[0.5, 0], [0.56, 0.02], [0.56, 0.24], [0.5, 0.26], [0.48, 0.13], [0.5, 0]], { segments: 26 });
  model.use({ map: "metal", colour: "#241e24" });
  model.lathe(0, -0.05, 0, [[0, 0.12], [0.12, 0.1], [0.13, 0]], { segments: 14 });
  for (let blade = 0; blade < 6; blade += 1) {
    const angle = (blade / 6) * Math.PI * 2;
    const next = angle + 0.62;
    model.quad([Math.cos(angle) * 0.12, 0, Math.sin(angle) * 0.12], [Math.cos(next) * 0.12, 0.05, Math.sin(next) * 0.12], [Math.cos(next) * 0.47, 0.07, Math.sin(next) * 0.47], [Math.cos(angle) * 0.47, -0.02, Math.sin(angle) * 0.47], { largest: 2 });
  }
  model.at(x, y, z, turn);
  model.use({ map: "metal", colour: "#3a3138" });
  for (const side of [-1, 1]) {
    model.bar([side * 0.42, 0, -0.24], [side * 0.42, 0.32, 0], 0.05);
    model.bar([side * 0.42, 0, 0.24], [side * 0.42, 0.32, 0], 0.05);
  }
  model.at(0, 0, 0);
}

// Dark red ribbed hoses in a white tray under the glass round column 1.
function addHoseTray(model) {
  const [x, z] = [-10.1, 8.72];
  model.at(x, -0.52, z);
  model.use({ map: "metal", colour: "#cfc4d2", glow: 0.05 });
  model.block(0, 0, 0, 2.5, 0.1, 0.78, { corner: 0.05, bevel: 0.03 });
  for (const front of [-0.36, 0.36]) {
    model.block(0, 0.1, front, 2.5, 0.16, 0.07, { corner: 0.02, bevel: 0.02 });
  }
  model.use({ map: "metal", colour: "#8c1f28", metres: 2 });
  let pieces = 44;
  if (model.isCoarse()) {
    pieces = 12;
  }
  for (const row of [-0.21, -0.07, 0.07, 0.21]) {
    model.tube([[-1.2, 0.17, row], [1.2, 0.17, row]], (share) => { return 0.058 + 0.012 * (Math.round(share * pieces) % 2); }, { sides: 7, pieces });
  }
  model.at(0, 0, 0);
}

// A server whose foot stands in a white moulded skirt; for small phones the skirt
// is made of plain boxes.
function addSkirtedServer(model, x, y, z, height) {
  const isCoarse = model.isCoarse();
  addDashColumn(model, x, y, z, height, 0, { hasSkirt: !isCoarse });
  if (!isCoarse) {
    return;
  }
  model.at(x, y, z);
  model.use({ map: "metal", colour: "#d9cfe0" });
  model.block(0, 0, 0, 2.6, 0.07, 2.6, { corner: 0.3, bevel: 0 });
  model.block(0, 0.05, 0, 1.86, 0.8, 1.76, { corner: 0.07, bevel: 0 });
  for (const side of [-1, 1]) {
    model.block(side * 0.85, 0.8, 0, 0.16, 1, 1.76, { corner: 0.05, bevel: 0 });
  }
  model.at(0, 0, 0);
}

// All that the dark half has besides the game's furniture.
export function addDarkThings(model) {
  // The two servers with white skirts stand on the floor before the north deck.
  for (const x of [-17.9, -15.7]) {
    addSkirtedServer(model, x, 0, -16.12, 5.6);
  }
  addDashColumn(model, -20.3, 0, -2.35, 3.6, 0);
  // Two more far back on the north deck.
  addSkirtedServer(model, -9.6, UPPER_DECK, -20.3, 3.6);
  addSkirtedServer(model, -5.4, UPPER_DECK, -20.3, 3.6);
  addDrum(model, -23.6, UPPER_DECK, -11.35, 0, "#a8252c");
  addDrum(model, -23.6, UPPER_DECK, -14.2, 0, "#97222a");
  addFan(model, -20.9, UPPER_DECK, -18.6, 0.9);
  addReel(model, -13.9, 0, 11.7, 0.26);
  addReel(model, -14.5, 0, 12.1, 0.26);
  addHoseTray(model);
}

// A low bench: a bent seat of steel on two feet.
function addBench(model, x, y, z, turn) {
  model.at(x, y, z, turn);
  model.use({ map: "metal", colour: "#9db9bd" });
  model.sweep([[-1.35, 0], [1.35, 0]], [[-0.3, 0.78], [-0.24, 0.46], [-0.16, 0.42], [0.26, 0.42], [0.31, 0.38], [0.29, 0.33]], { largest: 1 });
  model.use({ map: "metal", colour: "#3d5257" });
  for (const side of [-1, 1]) {
    model.bar([side * 0.95, 0, -0.18], [side * 0.95, 0.4, -0.12], 0.08, 0.1);
    model.bar([side * 0.95, 0, 0.24], [side * 0.95, 0.4, 0.18], 0.08, 0.1);
    model.bar([side * 0.95, 0.04, -0.24], [side * 0.95, 0.04, 0.3], 0.07);
  }
  model.at(0, 0, 0);
}

// The big teal container with rounded edges and a raised lid.
function addContainer(model, x, y, z, turn) {
  model.at(x, y, z, turn);
  model.use({ map: "metal", colour: "#2f9c98" });
  model.block(0, 0.14, 0, 2.5, 1.5, 1.5, { corner: 0.2, bevel: 0.14, steps: 3 });
  model.use({ map: "metal", colour: "#3fb4ae" });
  model.block(0, 0.34, 0.71, 2, 1.06, 0.1, { corner: 0.03, bevel: 0.05 });
  model.block(0, 0.34, -0.71, 2, 1.06, 0.1, { corner: 0.03, bevel: 0.05 });
  model.use({ map: "metal", colour: "#24383b" });
  for (const side of [-1, 1]) {
    model.block(side * 0.92, 0, 0, 0.3, 0.2, 1.4, { corner: 0.04 });
    model.block(side * 0.5, 1.05, 0.78, 0.24, 0.12, 0.05, { corner: 0.02 });
  }
  model.at(0, 0, 0);
}

// The black drum on its frame, by the door in the corner.
function addBlackDrum(model, x, y, z, turn) {
  addDrum(model, x, y, z, turn, "#2b2f31");
  model.at(x, y, z, turn);
  model.use({ map: "plain", colour: "#ff4a3c", glow: 1.6 });
  for (const side of [-0.1, 0, 0.1]) {
    model.block(side, 1.16, 0.4, 0.03, 0.03, 0.03);
  }
  model.at(0, 0, 0);
}

// A white capsule in a case of dark glass.
function addCapsule(model, x, y, z, turn) {
  model.at(x, y, z, turn);
  model.use({ map: "metal", colour: "#3d4d51" });
  model.block(0, 0, 0, 1.5, 0.5, 0.95, { corner: 0.12, bevel: 0.05, steps: 2 });
  model.use({ map: "metal", colour: "#eaf1f1" });
  model.at(x, y + 0.86, z, turn, 0, QUARTER);
  model.lathe(0, -0.5, 0, [[0, 0], [0.14, 0.03], [0.24, 0.13], [0.26, 0.26], [0.26, 0.74], [0.24, 0.87], [0.14, 0.97], [0, 1]], { segments: 18 });
  model.at(x, y, z, turn);
  model.use({ map: "metal", colour: "#7d9598" });
  model.loft([roundRing(0, 0.92, 0.46, 1.4, 0.86, 0.16, 4), roundRing(0, 0.92, 0.49, 1.4, 0.86, 0.16, 4), roundRing(0, 0.92, 0.49, 1.26, 0.72, 0.12, 4), roundRing(0, 0.92, 0.46, 1.26, 0.72, 0.12, 4)]);
  model.use({ map: "frost", mode: "blend", colour: "#1c3034", alpha: 0.35, metres: 3 });
  model.quad([-0.62, 0.56, 0.47], [0.62, 0.56, 0.47], [0.62, 1.27, 0.47], [-0.62, 1.27, 0.47]);
  model.at(0, 0, 0);
}

// An open trolley with instruments, low and wide.
function addInstruments(model, x, y, z, turn) {
  model.at(x, y, z, turn);
  model.use({ map: "metal", colour: "#5b7074" });
  for (const up of [0.24, 0.86]) {
    model.block(0, up, 0, 1.7, 0.05, 0.72, { corner: 0.06 });
  }
  for (const side of [-1, 1]) {
    for (const front of [-1, 1]) {
      model.bar([side * 0.8, 0.1, front * 0.32], [side * 0.8, 1.02, front * 0.32], 0.045);
      model.lathe(side * 0.8, 0, front * 0.32, [[0.02, 0], [0.07, 0.02], [0.07, 0.11], [0.02, 0.13]], { segments: 8 });
    }
    model.bar([side * 0.8, 1.02, -0.32], [side * 0.8, 1.02, 0.32], 0.04);
  }
  model.use({ map: "metal", colour: "#22292b" });
  model.block(-0.45, 0.91, 0, 0.55, 0.34, 0.4, { corner: 0.03, bevel: 0.03 });
  model.block(0.2, 0.91, 0.05, 0.42, 0.14, 0.34, { corner: 0.02 });
  model.block(-0.2, 0.29, 0, 0.8, 0.4, 0.46, { corner: 0.03, bevel: 0.03 });
  model.use({ map: "plain", colour: "#a6f4ec", glow: 0.8 });
  model.quad([-0.66, 1.0, 0.206], [-0.26, 1.0, 0.206], [-0.26, 1.2, 0.206], [-0.66, 1.2, 0.206]);
  model.at(0, 0, 0);
}

// All that the light half has besides the game's furniture.
export function addLightThings(model) {
  addBench(model, 6.72, PIT, 9.6, QUARTER);
  addContainer(model, 19.6, PIT, -7.6, -0.12);
  addInstruments(model, 17, PIT, -8.4, 0.35);
  addBlackDrum(model, 22.6, PLATFORM_TOP, -16.2, 0.5);
  addCapsule(model, 18.6, PLATFORM_TOP, -20.2, 0.25);
  addHose(model, [[22, PLATFORM_TOP + 0.05, -16.9], [21, PLATFORM_TOP + 0.05, -17.6], [21.4, PLATFORM_TOP + 0.05, -18.6], [20.2, PLATFORM_TOP + 0.05, -19.4]], 0.045, "#1f2527");
}
