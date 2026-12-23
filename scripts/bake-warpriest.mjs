// Models the Warpriest's bones, his gun and the broken rocks of his hall, and writes them into
// main-site/images/warpriest/clay-1-high.bin, clay-1-medium.bin and clay-1-low.bin, which the game's 3D room loads.
// Run it again after every change in scripts/warpriest-clay/:
//
//   node scripts/bake-warpriest.mjs            all three
//   node scripts/bake-warpriest.mjs medium     only that one
//
// Once the site has been published with them, raise CLAY_VERSION in main-site/js/play/warpriest-scene-clay.js first, and change the
// three lines in sw.js.
// How a file is laid out is written in main-site/js/play/warpriest-scene-clay.js.

import { mkdirSync, writeFileSync } from "node:fs";
import { clayAddress } from "../main-site/js/play/warpriest-scene-clay.js";
import { makeNoise } from "../main-site/js/play/warpriest-scene-paint.js";
import { makeBones } from "./warpriest-clay/bones.mjs";
import { makeRocks } from "./warpriest-clay/rocks.mjs";

const SITE = new URL("../main-site/", import.meta.url);
const QUALITIES = ["high", "medium", "low"];
// The largest number that two bytes hold, and the same for one.
const MOST = 65535;
const MOST_BYTE = 255;
// The seed of the noise. The room's own noise has the same (see warpriest-scene-kit.js).
const NOISE_SEED = 77;

// The largest number in a list, and never nothing.
function mostOf(values) {
  return values.reduce((most, value) => {
    return Math.max(most, value);
  }, 0.001);
}

// Rounds the numbers in the list at the head of the file, so that it stays short.
function rounded(values) {
  return values.map((value) => {
    return Math.round(value * 100000) / 100000;
  });
}

// Packs one skin. Returns { entry, bytes }.
function pack(name, skin) {
  const count = skin.places.length / 3;
  const total = skin.faces.length / 3;
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  skin.places.forEach((value, index) => {
    low[index % 3] = Math.min(low[index % 3], value);
    high[index % 3] = Math.max(high[index % 3], value);
  });
  const entry = {
    name, places: count, faces: total, low, high, mostTone: mostOf(skin.tones), mostWear: mostOf(skin.wear), isEven: skin.isEven, onCut: skin.onCut, crease: skin.crease, picture: skin.picture,
  };
  if (skin.picture.low !== undefined) {
    entry.picture = Object.assign({}, skin.picture, { low: rounded(skin.picture.low), high: rounded(skin.picture.high) });
  }
  const bytes = Buffer.alloc(count * 8 + total * 6);
  let at = 0;
  skin.places.forEach((value, index) => {
    const axis = index % 3;
    at = bytes.writeUInt16LE(Math.round(((value - low[axis]) / (high[axis] - low[axis])) * MOST), at);
  });
  for (const corner of skin.faces) {
    at = bytes.writeUInt16LE(corner, at);
  }
  for (const tone of skin.tones) {
    at = bytes.writeUInt8(Math.round((Math.max(0, tone) / entry.mostTone) * MOST_BYTE), at);
  }
  for (const worn of skin.wear) {
    at = bytes.writeUInt8(Math.round((Math.max(0, worn) / entry.mostWear) * MOST_BYTE), at);
  }
  return { entry, bytes };
}

// Models everything for one quality and writes its file.
function bake(quality) {
  const noise = makeNoise(NOISE_SEED);
  const skins = makeRocks(quality, noise);
  for (const [name, model] of Object.entries(makeBones(quality, noise))) {
    skins.push([name, model()]);
  }
  const packed = skins.map(([name, skin]) => {
    return pack(name, skin);
  });
  const list = Buffer.from(JSON.stringify(packed.map(({ entry }) => {
    return entry;
  })));
  const length = Buffer.alloc(4);
  length.writeUInt32LE(list.length);
  const file = Buffer.concat([length, list, ...packed.map(({ bytes }) => {
    return bytes;
  })]);
  writeFileSync(new URL("." + clayAddress(quality), SITE), file);
  const faces = packed.reduce((sum, { entry }) => {
    return sum + entry.faces;
  }, 0);
  console.log(`${clayAddress(quality)}: ${packed.length} shapes, ${faces} faces, ${Math.round(file.length / 1024)} KB`);
}

mkdirSync(new URL("./images/warpriest/", SITE), { recursive: true });
let wanted = process.argv.slice(2);
if (wanted.length === 0) {
  wanted = QUALITIES;
}
for (const quality of wanted) {
  if (!QUALITIES.includes(quality)) {
    console.error("There is no quality called " + quality);
    process.exit(1);
  }
  bake(quality);
}
