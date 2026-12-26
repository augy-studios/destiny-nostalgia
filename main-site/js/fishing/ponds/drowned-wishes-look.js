// Fishing: how the Bay of Drowned Wishes looks and sounds (see
// ponds/looks.js). The Dreaming City at a long sunset: an indigo sky turning
// to teal and rose, bright blue-white mist, a still dark pool, and a low warm
// sun from the right.
export const drownedWishesLook = {
  scene: {
    // Looks up more than elsewhere, for the sky and the trees.
    seed: 55, cameraPitch: -0.1, fishBankZ: -3.55, hasGrass: false,
    lake: [22, 12.5],
    toneMapping: "aces", exposure: 1.1,
    sunDirection: [0.8, 0.42, 0.16], sunColour: "#ffd8bc", sunIntensity: 3.6,
    hemisphereSky: "#b29cb4", hemisphereGround: "#4a3450", hemisphereIntensity: 0.62,
    zenith: "#25243c", horizon: "#8f9cc4", hazeColour: "#cdd6f4", hazeFalloff: 20,
    glowColour: "#d9a59c", glowStrength: 0.0, sunDisc: 0,
    cloudLit: "#a99bb3", cloudShade: "#4a4766", cumulus: 0.5, cirrus: 0.4, cloudCoverage: 0.5,
    fogColour: "#cdd6f6", fogDensity: 0.0075, landmarkHaze: 0.34,
    rainCloudLit: "#8088a4", rainCloudShade: "#3a3e56", rainFog: "#7d84a8",
    grassLow: "#80604f", grassHigh: "#b48f7d", grassDry: "#c09a86",
    dirtLow: "#7a5c50", dirtHigh: "#b08c7c", mudLow: "#5c4844", mudHigh: "#8c7064",
    rockLow: "#6e5448", rockHigh: "#d2ae9a", moss: "#77702c", litter: ["#a0785c", "#8c6a54", "#6f5448"],
    dirtAmount: 0.7, pondDepth: 2.2, hillHeight: 0.5, bumpHeight: 0.14,
    tuftBase: "#4a3a30", tuftTip: "#a88a6a", reedBase: "#4a4038", reedTip: "#a89478", reedHead: "#6a5048",
    shoreColour: "#4a3f5a",
  },
  water: {
    deep: "#252a38", shallow: "#303342", bottom: "#38364a", bottomAmount: 0.4, foam: "#b9bcd8",
    zenith: "#444a5e", horizon: "#9290ac", glowStrength: 0,
    glint: 0.5, shoreHeight: 1.2, shoreAmount: 0.35,
    swell: [[1.0, 0.45, 3.7, 0.0016], [0.55, -0.8, 2.3, 0.0009], [-0.8, 0.5, 1.3, 0.0005]],
    chop: 0.0065, clarity: 0.8, foamAmount: 0.1, shoreWave: [6.2, 0.012, 0.16, 2.2],
    glowColour: "#b8b0ff", glowAmount: 0, sheenColour: "#6a6890", sheenAmount: 0.1,
    scumColour: "#3a4020", scumAmount: 0, arcColour: "#ffffff", arcAmount: 0,
  },
  post: {
    bloomStrength: 0.9, bloomThreshold: 0.86,
    shaftStrength: 0.1, shaftColour: "#ffd9cc", skyFrom: 0.6, skyTo: 1.1,
    warmth: [1.0, 1.0, 1.0], shadowTint: [0.003, 0.0, 0.007],
    saturation: 1.05, contrast: 1.06, vignette: 0.26, sharpness: 0.35,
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
    rainShelf: 0,
  },
};
