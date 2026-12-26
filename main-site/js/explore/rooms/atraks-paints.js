// Explore: what things in Clarity Control and on the Morning Star are made of.
// A paint is { tint, gloss, glow, kind, metal }, as the numbers from 0 to 255 that
// each corner of a mesh carries (atraks-builder.js). The kinds are drawn by the
// shader in atraks-shades.js.

export const KINDS = {
  // Nothing but the colour, a little grain and dirt.
  plain: 0,
  // Large moulded plates with thin joints and rivets.
  plates: 1,
  // Dark machinery: small blocks, slots and lines.
  machine: 2,
  // A walkway with rows of slots.
  grate: 3,
  cloth: 4,
  // Ice in scales, as in the cave.
  scales: 5,
  // Rows of short white lamps, as on the columns of the side rooms.
  dashes: 6,
  // Snow and ice outside.
  snow: 7,
  // A picture of the sheet that shines by itself.
  screen: 8,
  // Strips like the slats of a blind.
  slats: 9,
  // Clear glass with a gleam.
  glass: 10,
  // Old tread plates under patches of moss.
  moss: 11,
  // A pale floor under years of dirt, with big square plates.
  filth: 12,
  // A white deck with scuffs, dust and dark joints.
  scuffed: 13,
};
// How far apart the kinds are in their byte: 14 of them fit under 256.
export const KIND_STEP = 18;
// Light above this is what a glow of 255 gives.
export const BRIGHTEST_GLOW = 8;

// One channel of a colour, from the numbers of a screen to light.
function lightOf(value) {
  if (value <= 0.04045) {
    return value / 12.92;
  }
  return ((value + 0.055) / 1.055) ** 2.4;
}

// The paint between two others: `share` 0 is the first.
export function mixPaints(from, to, share) {
  const part = Math.min(Math.max(share, 0), 1);
  return { ...from, tint: from.tint.map((value, index) => { return Math.round(value + (to.tint[index] - value) * part); }) };
}

// Makes a paint. `colour` is "#rrggbb"; the shares run from 0 to 1, and `glow` is
// how much light it gives by itself, up to BRIGHTEST_GLOW. The tint is kept as the
// square root of its light, so that dark colours stay fine.
export function paintOf(colour, { gloss = 0.3, glow = 0, kind = "plain", metal = 0 } = {}) {
  const tint = [1, 3, 5].map((from) => {
    return Math.round(Math.sqrt(lightOf(parseInt(colour.slice(from, from + 2), 16) / 255)) * 255);
  });
  return { tint, gloss: Math.round(gloss * 255), glow: Math.round(Math.sqrt(Math.min(glow / BRIGHTEST_GLOW, 1)) * 255), kind: KINDS[kind] * KIND_STEP, metal: Math.round(metal * 255) };
}

export const PAINTS = {
  white: paintOf("#d9dcdc", { gloss: 0.42, kind: "plates" }),
  whitePlain: paintOf("#dde0e0", { gloss: 0.45 }),
  whiteFloor: paintOf("#c4cacb", { gloss: 0.5, kind: "plates" }),
  grey: paintOf("#8d9394", { gloss: 0.36, kind: "plates" }),
  greyPlain: paintOf("#7b8182", { gloss: 0.36 }),
  dark: paintOf("#2b2f33", { gloss: 0.42, kind: "plates" }),
  darkPlain: paintOf("#1d2023", { gloss: 0.45 }),
  black: paintOf("#0d0e10", { gloss: 0.5 }),
  machine: paintOf("#2c3033", { gloss: 0.45, kind: "machine", metal: 0.3 }),
  steel: paintOf("#6c7173", { gloss: 0.62, metal: 0.7 }),
  oldSteel: paintOf("#514d47", { gloss: 0.42, metal: 0.45 }),
  brass: paintOf("#8a7340", { gloss: 0.6, metal: 0.75 }),
  grate: paintOf("#3f4548", { gloss: 0.45, kind: "grate", metal: 0.4 }),
  slats: paintOf("#5b6163", { gloss: 0.4, kind: "slats" }),
  red: paintOf("#b8240f", { gloss: 0.38 }),
  redPlates: paintOf("#b5261c", { gloss: 0.58, kind: "plates" }),
  redFloor: paintOf("#7d2216", { gloss: 0.44, kind: "plates" }),
  darkRed: paintOf("#5a1511", { gloss: 0.4, kind: "plates" }),
  maroon: paintOf("#4a211c", { gloss: 0.4, kind: "plates" }),
  yellow: paintOf("#e6c400", { gloss: 0.42 }),
  yellowPlates: paintOf("#c4a200", { gloss: 0.58, kind: "plates" }),
  orange: paintOf("#c8701a", { gloss: 0.5 }),
  orangeFloor: paintOf("#c4651a", { gloss: 0.6, kind: "plates" }),
  hose: paintOf("#a5525a", { gloss: 0.35 }),
  hoseDark: paintOf("#4a2a1c", { gloss: 0.3 }),
  cable: paintOf("#17181a", { gloss: 0.3 }),
  cloth: paintOf("#5e463c", { gloss: 0.12, kind: "cloth" }),
  yellowCloth: paintOf("#8b6a18", { gloss: 0.15, kind: "cloth" }),
  dashes: paintOf("#23282d", { gloss: 0.4, kind: "dashes" }),
  glass: paintOf("#9fc4c8", { gloss: 0.95, kind: "glass" }),
  screen: paintOf("#ffffff", { gloss: 0.6, kind: "screen", glow: 0.42 }),
  brightScreen: paintOf("#ffffff", { gloss: 0.6, kind: "screen", glow: 1.7 }),
  moss: paintOf("#6b6d38", { gloss: 0.34, kind: "moss" }),
  filth: paintOf("#a9aca4", { gloss: 0.4, kind: "filth" }),
  yellowCase: paintOf("#c9a800", { gloss: 0.45 }),
  orangeCase: paintOf("#b9660f", { gloss: 0.45 }),
  hoseYellow: paintOf("#a07a20", { gloss: 0.32 }),
  redCable: paintOf("#c02a1c", { gloss: 0.4 }),
  redBrown: paintOf("#5e2418", { gloss: 0.45 }),
  mark: paintOf("#ffffff", { gloss: 0.35 }),
  lamp: paintOf("#eaf4ff", { glow: 5 }),
  softLamp: paintOf("#eaf4ff", { glow: 1.5 }),
  tealLamp: paintOf("#9ff2f0", { glow: 2.6 }),
  redLamp: paintOf("#ff2a18", { glow: 4 }),
  yellowLamp: paintOf("#ffc24a", { glow: 2.4 }),
  blueLamp: paintOf("#6f8cff", { glow: 3 }),
  ice: paintOf("#31465e", { gloss: 0.72, kind: "scales" }),
  rock: paintOf("#23282f", { gloss: 0.3, kind: "scales" }),
  snow: paintOf("#aebccb", { gloss: 0.25, kind: "snow" }),
  veil: paintOf("#0a090b", { gloss: 0.8 }),
};
