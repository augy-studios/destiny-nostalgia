// Explore: how each picture is finished, place by place. finish.js does it; the
// numbers are here, matched by eye against pictures of the real places.
// Brightness is counted after the place's exposure, 1 being white.
//   glowStrength    how much soft light the brightest spots spill
//   glowFrom        how bright a spot must be to spill any
//   sun             the way to the sun, for its shafts, or null. A pond brings its own
//   shaftStrength, shaftColour   the light that streams from the sun
//   shaftFrom, shaftTo           the brightness that starts, and fully feeds, a shaft
//   lamps           great lamps, { at, reach }: within `reach` metres the shafts
//                   come from the lamp instead of the sun
//   lampStrength, lampColour     the light that streams from them
//   warmth          multiplies red, green and blue
//   shadowTint      added to the darkest parts
//   saturation      1 leaves the colours alone
//   contrast        1 leaves it alone; more deepens darks and lifts lights
//   vignette        how much darker the far corners are
//   sharpness       0 for none
//   burn            how much of their colour the very brightest spots lose (rooms)
//   darkTone, lightTone          multiply the dark and the light parts at the end
//   depth           pulls dark and light apart round the middle, 0 for none
// A place only names what differs from this.
const PLAIN_LOOK = {
  glowStrength: 0.8, glowFrom: 0.85,
  sun: null, shaftStrength: 0, shaftColour: "#ffffff", shaftFrom: 0.6, shaftTo: 1.1,
  lamps: [], lampStrength: 0, lampColour: "#ffffff",
  warmth: [1, 1, 1], shadowTint: [0, 0, 0], saturation: 1, contrast: 1, vignette: 0.28, sharpness: 0.35,
  burn: 0.55, darkTone: [1, 1, 1], lightTone: [1, 1, 1], depth: 0,
};

export const FINISH_LOOKS = {
  // Cool stone and milk so bright that it glows, under a deep green-blue sky.
  nessus: {
    glowStrength: 1.2, glowFrom: 0.8, shaftStrength: 0.2, shaftColour: "#d8fff0", shaftFrom: 0.5, shaftTo: 1.1,
    warmth: [1.02, 1, 1], shadowTint: [0, 0.003, 0.004], saturation: 1.08, contrast: 1.16, vignette: 0.28, darkTone: [0.95, 1, 1.02], depth: 0.24,
  },
  // An overcast day with warm grass and dark firs.
  edz: {
    glowStrength: 1, glowFrom: 0.8, shaftStrength: 0.14, shaftColour: "#ffe9c4", shaftFrom: 0.5, shaftTo: 1,
    warmth: [1.04, 1, 0.95], shadowTint: [0, 0.002, 0.004], saturation: 1.1, contrast: 1.04, vignette: 0.22,
    darkTone: [0.98, 1, 1.03], lightTone: [1.03, 1, 0.98], depth: 0.18,
  },
  // Sickly green light through cloud, and brown shadows.
  "throne-world": {
    glowStrength: 0.7, glowFrom: 0.75, shaftStrength: 0.16, shaftColour: "#cfe6a8", shaftFrom: 0.4, shaftTo: 0.9,
    warmth: [1, 1, 1], shadowTint: [0, 0.003, 0.002], saturation: 0.96, contrast: 1.12, vignette: 0.34, lightTone: [1.03, 1, 0.95], depth: 0.2,
  },
  // Night: glowing milk and wires, everything else dark and blue-green.
  "sanctified-mind": {
    glowStrength: 1.2, glowFrom: 0.8,
    warmth: [0.98, 1, 1.02], shadowTint: [0, 0.003, 0.004], saturation: 1.08, contrast: 1.12, vignette: 0.36, darkTone: [0.94, 1.02, 1], depth: 0.12,
  },
  // Green air, white falls and pink blossom.
  "boundless-horizon": {
    glowStrength: 1, glowFrom: 0.88, shaftStrength: 0.22, shaftColour: "#d8f0b8", shaftFrom: 0.3, shaftTo: 0.9,
    warmth: [1, 1.02, 0.97], shadowTint: [0, 0.004, 0.003], saturation: 1.04, contrast: 1.1, vignette: 0.32,
    darkTone: [0.94, 1.02, 1.02], lightTone: [0.98, 1, 0.99], depth: 0.16,
  },
  // A bright day over a wide valley: clear light, cool shadows.
  "the-farm": {
    glowStrength: 0.3, glowFrom: 0.95, shaftStrength: 0.08, shaftColour: "#eef8f8", shaftFrom: 0.72, shaftTo: 1.05,
    shadowTint: [0.002, 0.005, 0.007], saturation: 1.06, contrast: 1.06, vignette: 0.24, sharpness: 0.4,
    lightTone: [1.01, 1, 0.98], depth: 0.16,
  },
  // Indoors: lamps along the ceiling, violet stone and turquoise water.
  "neomuna-pouka-pond": {
    glowStrength: 0.8, glowFrom: 0.84, shadowTint: [0.003, 0.002, 0.006], saturation: 1.1, contrast: 1.1, vignette: 0.4, sharpness: 0.4,
    lightTone: [1.02, 1, 1], depth: 0.2,
  },
  // A bright, clear day with big white clouds that must not turn into glare.
  mothyards: {
    glowStrength: 0.35, glowFrom: 0.94, shaftStrength: 0.08, shaftColour: "#fff0dc", shaftFrom: 0.7, shaftTo: 1.05,
    shadowTint: [0.002, 0.003, 0.006], saturation: 1.12, contrast: 1.12, vignette: 0.3, sharpness: 0.4,
    darkTone: [0.96, 1, 1.05], lightTone: [1.02, 1, 0.97], depth: 0.2,
  },
  // Clear sun between tall houses: blue shade, lilac haze, glowing signs.
  midtown: {
    glowStrength: 0.45, glowFrom: 0.94, sun: [0.6375, 0.5878, 0.498], shaftStrength: 0.08, shaftColour: "#fff0dc", shaftFrom: 0.72, shaftTo: 1.05,
    shadowTint: [0.002, 0.003, 0.008], saturation: 0.98, contrast: 1.12, vignette: 0.36, sharpness: 0.4,
    darkTone: [0.95, 0.99, 1.07], lightTone: [1.02, 1, 0.98], depth: 0.2,
  },
  // White stone under a dark blue sky: the whites stay clear, the star glows.
  "valley-eternity": {
    glowStrength: 0.42, glowFrom: 0.93, shaftStrength: 0.05, shaftColour: "#d6e8f8", shaftFrom: 0.75, shaftTo: 1.05,
    shadowTint: [0, 0.001, 0.004], saturation: 1.04, contrast: 1.03, vignette: 0.22, sharpness: 0.4,
    darkTone: [0.98, 1, 1.03], lightTone: [1, 1, 1], depth: 0.1,
  },
  // A navy cave under a hole that burns white, warm lamps, a red balloon in the glare.
  "sunken-lair": {
    glowStrength: 0.9, glowFrom: 0.86, lamps: [{ at: [26, 54, -130], reach: 150 }], lampStrength: 0.32, lampColour: "#ffeedd", shaftFrom: 0.8, shaftTo: 1.2,
    saturation: 1.02, contrast: 1.02, vignette: 0.34, darkTone: [1, 0.98, 1.04], lightTone: [1.03, 1, 0.97], depth: 0.1,
  },
  // A long sunset: rust in the sun, violet in the shade, bright blue-white mist.
  "drowned-wishes": {
    glowStrength: 0.36, glowFrom: 1, sun: [0.668, 0.5, -0.551], shaftStrength: 0.12, shaftColour: "#ffd2c4", shaftFrom: 0.72, shaftTo: 1.1,
    shadowTint: [0.003, 0, 0.008], saturation: 1.06, contrast: 1.08, vignette: 0.32, sharpness: 0.35,
    darkTone: [0.97, 0.95, 1.08], lightTone: [1.02, 0.99, 1.01], depth: 0.08,
  },
  // A white-gold sun as wide as a hill: gold grass, violet shade, turquoise water.
  "simulant-past": {
    glowStrength: 0.5, glowFrom: 0.95, sun: [-0.06, 0.05, -1], shaftStrength: 0.12, shaftColour: "#ffeacb", shaftFrom: 0.74, shaftTo: 1.1,
    shadowTint: [0.004, 0.001, 0.008], saturation: 1.06, contrast: 1.08, vignette: 0.34, sharpness: 0.4,
    darkTone: [0.98, 0.95, 1.07], lightTone: [1.02, 1, 0.98], depth: 0.1,
  },
  // Pale teal mist behind near black rock, with one warm door.
  "selina-morass": {
    glowStrength: 0.6, glowFrom: 0.8, sun: [-0.36, 0.9, 0.24], shaftStrength: 0.05, shaftColour: "#8fe0e0", shaftFrom: 0.7, shaftTo: 1.05,
    shadowTint: [0.010, 0.011, 0.012], saturation: 1.06, contrast: 1.15, vignette: 0.42, sharpness: 0.4,
    darkTone: [0.92, 1, 1.06], lightTone: [0.98, 1.02, 1], depth: 0.18,
  },
  // A garden in soft sun with deep blue shade, the storm dark over its shoulder.
  "the-landing": {
    glowStrength: 0.42, glowFrom: 0.93, sun: [-0.5003, 0.7205, 0.4803], shaftStrength: 0.06, shaftColour: "#fff0dc", shaftFrom: 0.74, shaftTo: 1.05,
    shadowTint: [0.001, 0.003, 0.008], saturation: 0.94, contrast: 1.15, vignette: 0.4, sharpness: 0.4,
    darkTone: [0.95, 0.99, 1.07], lightTone: [1.02, 1, 0.97], depth: 0.16,
  },
  // Teal air over olive mist; the light comes through torn cloud in the south-east.
  "sinking-docks": {
    glowStrength: 0.5, glowFrom: 0.92, sun: [0.45, 0.72, 0.53], shaftStrength: 0.06, shaftColour: "#eaf6d8", shaftFrom: 0.74, shaftTo: 1.1,
    shadowTint: [0.001, 0.004, 0.003], saturation: 1.1, contrast: 1.17, vignette: 0.46, sharpness: 0.42,
    darkTone: [0.95, 1.02, 0.99], lightTone: [1.01, 1.01, 0.97], depth: 0.2,
  },
  // Pale milk under an amber haze, dark bronze, and white light in the gaps.
  "well-of-infinitude": {
    glowStrength: 0.62, glowFrom: 0.92, sun: [-0.7, 0.3, 0.64], shaftStrength: 0,
    shadowTint: [0.003, 0.002, 0], saturation: 1.02, contrast: 1.08, vignette: 0.42, sharpness: 0.25,
    darkTone: [1.02, 0.98, 0.94], lightTone: [1.01, 1.01, 0.97], depth: 0.02,
  },
  // A white ring in a violet sky: gold moss, white stone, deep violet shade.
  "gardens-of-esila": {
    glowStrength: 0.42, glowFrom: 1, sun: [0.2435, 0.6157, -0.7494], shaftStrength: 0.12, shaftColour: "#f0ecff", shaftFrom: 0.74, shaftTo: 1.1,
    shadowTint: [0.004, 0.002, 0.007], saturation: 0.94, contrast: 1.12, vignette: 0.4, sharpness: 0.4,
    darkTone: [0.99, 0.98, 1.04], lightTone: [1.02, 1, 0.99], depth: 0.12,
  },
  // Low warm sun through heaped cloud: dark, blue-brown shade, rust and pale sand.
  "forgotten-shore": {
    glowStrength: 0.4, glowFrom: 0.93, shaftStrength: 0.08, shaftColour: "#fff0dc", shaftFrom: 0.7, shaftTo: 1.05,
    shadowTint: [0.002, 0.003, 0.007], saturation: 1.04, contrast: 1.08, vignette: 0.34, sharpness: 0.4,
    darkTone: [0.96, 1, 1.06], lightTone: [1.02, 1, 0.97], depth: 0.2,
  },
  // Low sun on yellow metal, blue-green shadows, a rust-coloured sky.
  "ishtar-chronoscopic-analysis": {
    glowStrength: 0.55, glowFrom: 1, sun: [-0.6, 0.6, 0.45], shaftStrength: 0.12, shaftColour: "#ffcf96",
    saturation: 1, contrast: 1.03, vignette: 0.42,
    darkTone: [0.9, 0.95, 1.1], lightTone: [1.03, 1, 0.94], depth: 0.3,
  },
  // One half turquoise light, one half near black, and tubes that shine.
  restricted: {
    glowStrength: 0.85, glowFrom: 0.85, sun: [0.413, 0.537, -0.735], shaftStrength: 0.06, shaftColour: "#cfe8f4",
    saturation: 1.14, contrast: 1.03, vignette: 0.5, burn: 0, depth: 0.16,
  },
  // Blue haze, with a column of light down from the hole in the roof.
  "the-chambers": {
    glowStrength: 0.95, glowFrom: 0.85, sun: [-0.62, 0.37, 0.692], shaftStrength: 0.08, shaftColour: "#d8ead2", shaftFrom: 0.5, shaftTo: 1.2,
    lamps: [{ at: [14, 60, -50], reach: 120 }], lampStrength: 0.22, lampColour: "#a9cdff",
    saturation: 1.04, contrast: 1.05, vignette: 0.44, darkTone: [0.98, 0.98, 1], lightTone: [0.98, 1.02, 1], depth: 0.16,
  },
  // Teal haze on the left, clear dark on the right, and cold light from the back.
  macrocosm: {
    glowStrength: 0.8, glowFrom: 0.8, sun: [0.12, 0.62, -0.775], shaftStrength: 0.1, shaftColour: "#cfeef4", shaftFrom: 0.55, shaftTo: 1.1,
    lamps: [{ at: [-26, 30, -58], reach: 130 }], lampStrength: 0.2, lampColour: "#a9e2ee",
    saturation: 0.9, contrast: 1, vignette: 0.42, darkTone: [0.97, 1, 1.02], lightTone: [1, 1.01, 1], depth: 0.16,
  },
  // Red and blue light in one dusty room, and rings of light over a dim desert.
  hexahedron: {
    glowStrength: 1, glowFrom: 0.85, sun: [0.744, 0.5, -0.443], shaftStrength: 0.06, shaftColour: "#cfe8ff", shaftFrom: 0.6, shaftTo: 1.1,
    saturation: 1.12, contrast: 1.12, vignette: 0.5, darkTone: [0.98, 0.99, 1.03], lightTone: [1.01, 1, 1], depth: 0.14,
  },
  // One golden globe that burns out to white, and olive shadows round it.
  "hall-of-two-souls": {
    glowStrength: 1.3, glowFrom: 0.85, sun: [-0.865, 0.45, 0.222], shaftStrength: 0.08, shaftColour: "#fff2cc",
    lamps: [{ at: [0, 12.4, 0], reach: 44 }], lampStrength: 0.4, lampColour: "#ffdc92", shaftFrom: 0.75, shaftTo: 1.5,
    contrast: 1.04, vignette: 0.46, darkTone: [1, 1, 0.95], lightTone: [1.02, 1, 0.94], depth: 0.16,
  },
  // Green water under a long slit of daylight; amber beams in the great hall.
  "flooded-inspection": {
    glowStrength: 0.95, glowFrom: 0.85, sun: [0.3, 0.62, -0.72], shaftStrength: 0.08, shaftColour: "#d9f0c8",
    lamps: [{ at: [0, 20, 90], reach: 46 }], lampStrength: 0.14, lampColour: "#d6ecd0",
    saturation: 1.08, contrast: 1.04, vignette: 0.34, lightTone: [1.02, 1.01, 0.96], depth: 0.14,
  },
  // Low golden light on pale stone and blue marble, with teal haze behind it.
  "the-first-spire": {
    glowStrength: 0.8, glowFrom: 0.9, sun: [-0.887, 0.433, 0.165], shaftStrength: 0.2, shaftColour: "#fff0c4", shaftFrom: 0.85, shaftTo: 1.4,
    shadowTint: [0, 0.002, 0.004], saturation: 1, contrast: 1.16, vignette: 0.42, lightTone: [1.04, 1, 0.92], sharpness: 0.35, depth: 0.16,
  },
  // Dark stone in teal, green, yellow and blue mist, with one orange lamp.
  basilica: {
    glowStrength: 0.9, glowFrom: 0.82, lamps: [{ at: [4.5, 38, -31.5], reach: 60 }], lampStrength: 0.12, lampColour: "#ffd9a8",
    shadowTint: [0.001, 0.005, 0.005], saturation: 0.95, contrast: 1.12, vignette: 0.5, darkTone: [0.97, 1, 1.01], lightTone: [1.02, 1.01, 0.96], depth: 0.1,
  },
  // Pale stone in the dark, a red shaft of light and fire far below.
  dominion: {
    glowStrength: 0.8, glowFrom: 0.74, shadowTint: [0.002, 0.001, 0.003], saturation: 1.04, contrast: 1.04, vignette: 0.42, burn: 0.3, sharpness: 0.45,
  },
  // White rooms in cold teal light, one red and one yellow, over a black cave.
  "clarity-control": {
    glowStrength: 0.9, glowFrom: 0.86, shadowTint: [0, 0.002, 0.003], saturation: 1.02, contrast: 1.08, vignette: 0.42, sharpness: 0.4, burn: 0.3, depth: 0.1,
  },
  // Late sun on pale stone, pink clouds and warm lamps under a high roof.
  "tower-one": {
    glowStrength: 0.7, glowFrom: 0.9, sun: [-0.7, 0.25, 0.62], shaftStrength: 0.16, shaftColour: "#ffd9a8", shaftFrom: 1.1, shaftTo: 2.4,
    shadowTint: [0.002, 0, 0.004], saturation: 1.04, contrast: 1.12, vignette: 0.36, sharpness: 0.4,
  },
  // Clear daylight high over the Last City, with bright haze and a pale Traveler.
  "tower-two": {
    glowStrength: 0.66, glowFrom: 0.95, sun: [-0.46, 0.62, 0.6], shaftStrength: 0.1, shaftColour: "#fff0d8", shaftFrom: 1.2, shaftTo: 2.4,
    shadowTint: [0.002, 0.001, 0.006], saturation: 0.88, contrast: 1.14, vignette: 0.42, sharpness: 0.4,
  },
  // Lamps, water and a galaxy that shine softly into deep violet darkness.
  "galaxy-pools": {
    glowStrength: 1.1, glowFrom: 0.62, shadowTint: [0.001, 0, 0.003], saturation: 1.08, contrast: 1.03, vignette: 0.34, burn: 0.5, sharpness: 0.3,
  },
  // Hard light and black shade in space, teal lamps, and a flare beside Jupiter.
  "morning-star": {
    glowStrength: 0.95, glowFrom: 0.8, sun: [0.68, 0.47, -0.56], shaftStrength: 0.12, shaftColour: "#bcd4ff", shaftFrom: 0.95, shaftTo: 1.6,
    shadowTint: [0, 0.002, 0.007], saturation: 1.05, contrast: 1.06, vignette: 0.36, sharpness: 0.4,
  },
  // Near black trees before blue-green mist, and a glare behind the broken Shard.
  "dark-forest": {
    glowStrength: 0.7, glowFrom: 0.84, sun: [0.34, 0.2, -0.92], shaftStrength: 0.26, shaftColour: "#d8ecf4", shaftFrom: 0.78, shaftTo: 1.2,
    shadowTint: [0, 0.004, 0.01], saturation: 1.1, contrast: 1.09, vignette: 0.34, sharpness: 0.4, depth: 0.2,
  },
};

// How to finish the pictures of `map` (places.js). `sun` is the way to the sun
// where the place itself knows it; a place without a row gets the plain look.
export function finishLookFor(map, sun = null) {
  const look = { ...PLAIN_LOOK, ...FINISH_LOOKS[map.id] };
  if (look.sun === null) {
    look.sun = sun;
  }
  return look;
}
