// Fishing: how the Bay of Drowned Wishes looks and sounds (see
// ponds/looks.js). The Dreaming City: lavender mist over a wide, still lake,
// warm boulders with rust-pink trees, and a beach of cracked mud.
export const drownedWishesLook = {
  scene: {
    seed: 55,
    hasGrass: false,
    lake: [95, 52],
    toneMapping: "aces", exposure: 1.12,
    sunDirection: [-0.8, 0.45, 0.1], sunColour: "#ffe2d2", sunIntensity: 2.1,
    hemisphereSky: "#c9c9e6", hemisphereGround: "#5a4a48", hemisphereIntensity: 1.3,
    zenith: "#426072", horizon: "#9db0cb", hazeColour: "#b4b8e2", hazeFalloff: 6.0,
    glowColour: "#f4dce8", glowStrength: 0.4, sunDisc: 0,
    cloudLit: "#aebccb", cloudShade: "#4c6476", cumulus: 0.7, cirrus: 0.9, cloudCoverage: 0.6,
    fogColour: "#b4b8e0", fogDensity: 0.013, landmarkHaze: 0.6,
    rainCloudLit: "#8b91a6", rainCloudShade: "#4a5064", rainFog: "#8a8cae",
    grassLow: "#8a7a70", grassHigh: "#c2aea0", grassDry: "#c4b2a4",
    dirtLow: "#85736a", dirtHigh: "#c4ac9e", mudLow: "#6e6060", mudHigh: "#a49290",
    rockLow: "#62564f", rockHigh: "#cdbcae", moss: "#8c8076", litter: ["#a08c82", "#b09a8e", "#8c7a72"],
    dirtAmount: 0.7, pondDepth: 2.2, hillHeight: 5, bumpHeight: 0.2,
    tuftBase: "#4a3a30", tuftTip: "#a88a6a", reedBase: "#4a4038", reedTip: "#a89478", reedHead: "#6a5048",
    shoreColour: "#4a4660",
  },
  water: {
    deep: "#474866", shallow: "#777596", bottom: "#6e5c5a", bottomAmount: 0.3, foam: "#f0eeff",
    glint: 1.0, shoreHeight: 8, shoreAmount: 0.5,
    swell: [[1.0, 0.2, 3.4, 0.008], [0.4, -0.9, 2.2, 0.006], [-0.5, 0.85, 1.4, 0.004]],
    chop: 0.007, clarity: 0.8, foamAmount: 0.8, shoreWave: [6.2, 0.032, 0.44, 2.8],
    glowColour: "#b8b0ff", glowAmount: 0.06, sheenColour: "#d8d4ff", sheenAmount: 0.08,
    scumColour: "#3a4020", scumAmount: 0, arcColour: "#ffffff", arcAmount: 0,
  },
  post: {
    bloomStrength: 1.05, bloomThreshold: 0.8,
    shaftStrength: 0.18, shaftColour: "#ffe6dc", skyFrom: 0.5, skyTo: 1.0,
    warmth: [1.02, 0.99, 1.03], shadowTint: [0.003, 0.001, 0.006],
    saturation: 1.08, contrast: 1.1, vignette: 0.28, sharpness: 0.35,
  },
  ambience: {
    layers: [
      { rate: 0.86, cutoff: 1700, gain: 0.27, pan: 0, offset: 0 },
      { rate: 0.76, cutoff: 560, gain: 0.14, pan: 0.2, offset: 0.5 },
    ],
    echo: null,
    drips: null,
    bubbles: null,
    wave: { rate: 0.9, cutoff: 3200, level: 0.9 },
    rainShelf: 1,
  },
};
