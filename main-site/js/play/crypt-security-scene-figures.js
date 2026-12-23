// Crypt Security: the two enemies of the 3D rooms (see crypt-security-scene.js): the Hacker Vandal
// with the Scanner's yellow hologram on his back, and the Sentinel Servitor with its violet eye.
// Both are modelled on pictures of the raid, standing at 0, 0, 0 and facing the front.

import { pick } from "./crypt-security-scene-kit.js";
import { makeRandom } from "./crypt-security-scene-paint.js";

const CLOTH = "#8b7c74";
const LEATHER = "#7a5a48";
const BONE = "#b9b0a4";
const FUR = "#dcd8d2";
const PLATE = "#a09a92";

// A limb: a tube through its joints that thins out towards the end.
function addLimb(model, points, thick, thin, colour, pieces = 14) {
  model.use({ map: "floor", colour, metres: 1.4 });
  model.tube(points, (share) => {
    return thick + (thin - thick) * share + Math.sin(share * Math.PI * 2) * thick * 0.12;
  }, { sides: 9, pieces });
}

// The Vandal, bent forward on two legs, with four arms, a furred collar, a long narrow mask with
// blue eyes, and a shock rifle. A simple one has fewer tufts of fur and plainer hands and feet.
export function addVandal(model, isSimple = false) {
  const jointPieces = pick(isSimple, 8, 14);
  const smallPieces = pick(isSimple, 4, 14);
  const furRings = pick(isSimple, [0, 2, 3], [0, 1, 2, 3]);
  const tufts = pick(isSimple, 13, 22);
  const tuftWidth = pick(isSimple, 0.038, 0.026);
  const random = makeRandom(19);
  model.at(0, 0, 0);
  for (const side of [-1, 1]) {
    // Legs that bend back at the ankle, with wrappings, knee plates and split feet.
    addLimb(model, [[side * 0.16, 0.92, -0.06], [side * 0.27, 0.62, 0.2], [side * 0.25, 0.34, -0.08], [side * 0.26, 0.06, 0.02]], 0.125, 0.052, CLOTH, jointPieces);
    model.use({ map: "floor", colour: LEATHER, metres: 1 });
    for (const [height, shift] of [[0.28, -0.06], [0.22, -0.04], [0.16, -0.02]]) {
      model.lathe(side * 0.255, height, shift, [[0.062, 0], [0.076, 0.016], [0.062, 0.034]], { segments: 9 });
    }
    model.use({ map: "metal", colour: PLATE, metres: 1 });
    model.at(side * 0.275, 0.54, 0.24, side * 0.3, 0.3);
    model.block(0, 0, 0, 0.15, 0.2, 0.07, { corner: 0.05, bevel: 0.03, steps: 2, taper: 0.7 });
    model.at(0, 0, 0);
    for (const toe of [-0.07, 0.05]) {
      addLimb(model, [[side * 0.26 + toe * 0.5, 0.06, 0], [side * 0.27 + toe, 0.05, 0.12], [side * 0.28 + toe * 1.4, 0.015, 0.24]], 0.042, 0.016, BONE, smallPieces);
    }
    // Upper arms hold the rifle.
    addLimb(model, [[side * 0.27, 1.4, 0.1], [side * 0.42, 1.18, 0.16], [side * (0.3 - side * 0.04), 1.02, 0.42], [side * 0.1 + 0.08, 1.08, 0.5 + side * 0.12]], 0.082, 0.036, CLOTH, jointPieces);
    // Lower arms hang down with claws.
    addLimb(model, [[side * 0.22, 1.16, 0.06], [side * 0.4, 0.94, 0.02], [side * 0.42, 0.72, 0.2], [side * 0.39, 0.62, 0.3]], 0.062, 0.028, LEATHER, jointPieces);
    for (const finger of [-0.035, 0, 0.035]) {
      addLimb(model, [[side * 0.39, 0.62, 0.3], [side * 0.39 + finger, 0.55, 0.35], [side * 0.39 + finger * 1.5, 0.49, 0.33]], 0.015, 0.005, BONE, smallPieces);
    }
    // Shoulder plates.
    model.at(side * 0.36, 1.33, 0.1, side * 0.5, 0.1, -side * 0.5);
    model.use({ map: "metal", colour: PLATE, metres: 1 });
    model.block(0, 0, 0, 0.23, 0.13, 0.25, { corner: 0.09, bevel: 0.05, steps: 3, taper: 0.72 });
    model.use({ map: "metal", colour: "#8a5b34", metres: 1 });
    model.block(0, -0.03, 0.02, 0.25, 0.035, 0.27, { corner: 0.09, bevel: 0.01, steps: 3 });
    model.at(0, 0, 0);
  }
  // The body: hips, a ribbed chest and a belt with pouches.
  addLimb(model, [[0, 0.86, -0.06], [0, 1.08, -0.03], [0, 1.3, 0.05], [0, 1.44, 0.14]], 0.17, 0.2, CLOTH);
  model.use({ map: "metal", colour: PLATE, metres: 1 });
  for (let row = 0; row < 4; row += 1) {
    model.at(0, 1.08 + row * 0.085, 0.13 + row * 0.022, 0, 0.24);
    model.block(0, 0, 0, 0.29 - Math.abs(row - 2) * 0.03, 0.07, 0.1, { corner: 0.045, bevel: 0.02, steps: 2 });
  }
  model.at(0, 0, 0);
  model.use({ map: "floor", colour: LEATHER, metres: 1 });
  model.lathe(0, 0.87, -0.05, [[0.17, 0], [0.205, 0.02], [0.205, 0.07], [0.18, 0.09]], { segments: 16 });
  for (const [angle, size] of [[0.7, 0.09], [-0.7, 0.1], [2.2, 0.12], [-2.4, 0.1]]) {
    model.at(Math.sin(angle) * 0.2, 0.83, -0.05 + Math.cos(angle) * 0.2, angle);
    model.block(0, 0, 0, size, 0.1, 0.06, { corner: 0.02, bevel: 0.015 });
  }
  // Torn cloth hanging from the belt.
  for (let index = 0; index < 9; index += 1) {
    const angle = Math.PI + (index - 4) * 0.33;
    const long = 0.34 + random() * 0.24;
    model.at(Math.sin(angle) * 0.2, 0.9, -0.05 + Math.cos(angle) * 0.2, angle, -0.12);
    model.use({ map: "floor", colour: pick(index % 2 === 0, "#94807a", "#6d5e5a"), metres: 1 });
    model.quad([-0.075, -long, 0.06 + random() * 0.06], [0.075, -long * (0.75 + random() * 0.4), 0.05], [0.085, 0, 0], [-0.085, 0, 0], { largest: 0.2 });
  }
  // The fur collar: rows of short tufts round the shoulders.
  for (const ring of furRings) {
    for (let index = 0; index < tufts; index += 1) {
      const angle = (index + ring * 0.5) * ((Math.PI * 2) / tufts);
      const reach = 0.15 + ring * 0.04;
      const x = Math.sin(angle) * reach * 1.45;
      const z = 0.13 + Math.cos(angle) * reach * 0.95;
      const y = 1.54 - ring * 0.042 + Math.cos(angle) * 0.02;
      const shade = 0.72 + random() * 0.28;
      model.at(0, 0, 0);
      model.use({ map: "floor", colour: [0.53 * shade, 0.51 * shade, 0.49 * shade], metres: 1 });
      const long = 0.09 + random() * 0.05;
      model.tube([[x, y, z], [x + Math.sin(angle) * long * 0.7, y - long * 0.25, z + Math.cos(angle) * long * 0.7], [x + Math.sin(angle) * long, y - long * 0.95, z + Math.cos(angle) * long]], (share) => { return tuftWidth * (1 - share * 0.85); }, { sides: 5, pieces: 3 });
    }
  }
  model.use({ map: "floor", colour: FUR, metres: 1 });
  model.at(0, 1.46, 0.12);
  model.lathe(0, 0, 0, [[0.2, 0], [0.19, 0.06], [0.12, 0.11], [0.07, 0.13]], { segments: 14 });
  // The head: a long mask with a breathing plate, four blue eyes and a crest.
  model.at(0, 1.62, 0.26, 0, 0.18);
  model.use({ map: "metal", colour: "#8f867b", metres: 1 });
  model.block(0, -0.06, 0, 0.17, 0.22, 0.24, { corner: 0.07, bevel: 0.06, steps: 3, taper: 0.8 });
  model.block(0, -0.12, 0.1, 0.12, 0.13, 0.13, { corner: 0.04, bevel: 0.03, steps: 2 });
  model.use({ map: "metal", colour: "#33302e", metres: 1 });
  for (const side of [-1, 0, 1]) {
    model.block(side * 0.032, -0.11, 0.168, 0.018, 0.09, 0.014, { corner: 0.004 });
  }
  model.block(0, 0.12, -0.03, 0.05, 0.09, 0.24, { corner: 0.02, bevel: 0.03, taper: 0.7 });
  model.use({ map: "plain", colour: "#7fe0ff", glow: 6 });
  for (const side of [-1, 1]) {
    model.lathe(side * 0.052, 0.055, 0.112, [[0, 0], [0.017, 0.012], [0, 0.024]], { segments: 8 });
    model.lathe(side * 0.036, 0.015, 0.12, [[0, 0], [0.012, 0.009], [0, 0.018]], { segments: 8 });
  }
  model.at(0, 0, 0);
  model.halo(0, 1.665, 0.42, 0.5, "#49c8ff", 0.8, { wide: 1.5 });
  // The shock rifle, held across.
  model.at(0.02, 1.06, 0.56, -1.05, 0, 0.12);
  model.use({ map: "metal", colour: "#4c4a4a", metres: 1 });
  model.block(0, 0, 0, 0.5, 0.09, 0.06, { corner: 0.02, bevel: 0.02 });
  model.block(-0.3, -0.05, 0, 0.2, 0.13, 0.05, { corner: 0.03, bevel: 0.02, steps: 2 });
  model.tube([[0.24, 0.05, 0], [0.8, 0.05, 0]], 0.018, { sides: 7, isStraight: true });
  model.tube([[0.24, 0.02, 0], [0.62, 0.015, 0]], 0.012, { sides: 6, isStraight: true });
  model.use({ map: "plain", colour: "#6fd4ff", glow: 3 });
  model.block(0.05, 0.085, 0, 0.16, 0.02, 0.03);
  // The pack on his back that throws the hologram.
  model.at(0, 1.24, -0.17);
  model.use({ map: "metal", colour: "#7a756c", metres: 1 });
  model.block(0, 0, 0, 0.26, 0.26, 0.14, { corner: 0.05, bevel: 0.03, steps: 2 });
  model.use({ map: "plain", colour: "#ffd267", glow: 5 });
  model.lathe(0, 0.26, 0, [[0.05, 0], [0.05, 0.015], [0, 0.02]], { segments: 12 });
  model.at(0, 0, 0);
}

// The Servitor: a dark ball of plates 1.6 m wide, a face with rings of violet light, and struts.
export function addServitor(model) {
  const radius = 0.8;
  const shell = [];
  // The ball is cut off in front, where the face sits.
  for (let index = 0; index <= 14; index += 1) {
    const angle = -Math.PI / 2 + (index / 14) * (Math.PI / 2 + 0.56);
    shell.push([Math.max(0.001, Math.cos(angle) * radius), Math.sin(angle) * radius]);
  }
  model.at(0, 0, 0, 0, Math.PI / 2);
  model.use({ map: "metal", colour: "#4c4552", metres: 1.4 });
  model.lathe(0, 0, 0, shell, { segments: 36 });
  // Bands and plates round it.
  model.use({ map: "metal", colour: "#6a6170", metres: 1.2 });
  for (const [height, reach] of [[0.3, 0.755], [0, 0.815], [-0.32, 0.75], [-0.58, 0.57]]) {
    model.lathe(0, height, 0, [[reach - 0.05, -0.05], [reach + 0.02, -0.04], [reach + 0.02, 0.04], [reach - 0.05, 0.05]], { segments: 36 });
  }
  for (let index = 0; index < 10; index += 1) {
    const angle = (index * Math.PI) / 5;
    model.at(Math.sin(angle) * 0.79, Math.cos(angle) * 0.79, 0.06, 0, 0, -angle);
    model.use({ map: "metal", colour: pick(index % 3 === 0, "#7a4f3a", "#5d5566"), metres: 1 });
    model.block(0, -0.03, 0, 0.27, 0.08, 0.42, { corner: 0.05, bevel: 0.025, steps: 2 });
  }
  // The face, a little sunk in a rim.
  model.at(0, 0, 0, 0, Math.PI / 2);
  model.use({ map: "metal", colour: "#57505e", metres: 1 });
  model.lathe(0, 0, 0, [[0.76, 0.32], [0.74, 0.5], [0.68, 0.53], [0.64, 0.47]], { segments: 36 });
  model.at(0, 0, 0);
  model.use({ map: "sheet", colour: "#55505c", glow: 1.7 });
  model.decal("servitor", 0, 0, 0.47, 1.32, 1.32, 0.3);
  model.use({ map: "plain", colour: "#f2e8ff", glow: 4 });
  model.at(0, 0, 0.46, 0, Math.PI / 2);
  model.lathe(0, 0, 0, [[0.075, 0], [0.062, 0.035], [0.035, 0.055], [0, 0.06]], { segments: 18 });
  // Struts that cross the rim, and two short aerials.
  model.at(0, 0, 0);
  model.use({ map: "metal", colour: "#7d523a", metres: 1 });
  model.bar([-0.52, 0.66, 0.42], [-0.2, 0.2, 0.52], 0.07, 0.05);
  model.use({ map: "metal", colour: "#3c3642", metres: 1 });
  model.bar([0.3, 0, 0.5], [0.86, 0.09, 0.3], 0.06, 0.05);
  model.bar([-0.1, -0.24, 0.52], [-0.22, -0.8, 0.34], 0.05, 0.05);
  model.tube([[0.3, 0.72, -0.1], [0.42, 1, -0.3], [0.44, 1.16, -0.46]], 0.018, { sides: 6 });
  model.tube([[-0.24, 0.74, -0.2], [-0.3, 0.98, -0.4]], 0.016, { sides: 6 });
  model.halo(0, 0, 0.6, 1, "#ffffff", 0.35);
  model.halo(0, 0, 0.5, 3.2, "#7d3cff", 0.16);
}
