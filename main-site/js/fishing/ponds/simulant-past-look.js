// Fishing: how the Simulant Past looks and sounds (see ponds/looks.js).
// Mercury long ago: a milky turquoise lake in golden dunes, facing the low sun.
export const simulantPastLook = {
  scene: {
    // Looks a little down, so that a landed fish is clear of the buttons.
    seed: 61, cameraPitch: -0.1, fishBankZ: -3.55,
    hasGrass: false, lake: [190, 60], deck: { farZ: -4.95, halfWidth: 19, wings: [[-19, -7.9, -4.8], [7.9, 19, -4.8]], rise: [-3.0, 0.16, 0.5] },
    toneMapping: "aces", exposure: 1.05, castLimits: [-7.2, 7.2],
    sunDirection: [-0.06, 0.3, -1], sunColour: "#fff1d8", sunIntensity: 2.2,
    hemisphereSky: "#e6d4dc", hemisphereGround: "#c89a6a", hemisphereIntensity: 1.8,
    zenith: "#5c9c9c", horizon: "#98c0b8", hazeColour: "#d8c4bc", hazeFalloff: 7.0,
    glowColour: "#ffe9c8", glowStrength: 0.2, sunDisc: 0,
    cloudLit: "#fbe7cf", cloudShade: "#b1a8be", cumulus: 0, cirrus: 0, cloudCoverage: 0.1,
    fogColour: "#e0c4b8", fogDensity: 0.001, landmarkHaze: 0.3,
    rainCloudLit: "#c0a4a4", rainCloudShade: "#6c5c74", rainFog: "#c6a4a2",
    grassLow: "#9a6a28", grassHigh: "#d4a145", grassDry: "#e6bc66",
    dirtLow: "#5c4438", dirtHigh: "#b07c54", mudLow: "#5c4a42", mudHigh: "#8c7262",
    rockLow: "#524446", rockHigh: "#998c89", moss: "#a8803c", litter: ["#d48c9c", "#f0c0c0", "#b07c54"],
    dirtAmount: 0.6, pondDepth: 3.4, hillHeight: 0, bumpHeight: 0.05,
    tuftBase: "#9a6a28", tuftTip: "#f0c468", reedBase: "#8a4c34", reedTip: "#d08c64", reedHead: "#a06c50",
    shoreColour: "#7fb0a8",
  },
  water: {
    deep: "#3f9296", shallow: "#86c4b8", bottom: "#a8c8b0", bottomAmount: 0.4, foam: "#f4f0e0",
    glint: 0.5, shoreHeight: 24, shoreAmount: 0.5,
    swell: [[0.8, 0.6, 5.0, 0.006], [0.35, 0.95, 2.9, 0.004], [-0.5, 0.85, 1.6, 0.002]],
    chop: 0.012, clarity: 0.4, foamAmount: 0.08, shoreWave: [4.6, 0.014, 0.35, 2.6],
    glowColour: "#000000", glowAmount: 0, sheenColour: "#ffe0b8", sheenAmount: 0.12,
    scumColour: "#4c5a3c", scumAmount: 0, arcColour: "#ffffff", arcAmount: 0,
  },
  post: {
    bloomStrength: 0.5, bloomThreshold: 0.92,
    shaftStrength: 0.3, shaftColour: "#ffeacb", skyFrom: 0.7, skyTo: 1.05,
    warmth: [1.0, 1.0, 1.0], shadowTint: [0.008, 0.002, 0.006],
    saturation: 1.05, contrast: 1.03, vignette: 0.3, sharpness: 0.4,
  },
  ambience: {
    layers: [
      { rate: 0.7, cutoff: 1500, gain: 0.2, pan: 0, offset: 0 },
      { rate: 0.34, cutoff: 220, gain: 0.34, pan: -0.3, offset: 0.5 },
    ],
    echo: null,
    drips: null,
    bubbles: null,
    wave: { rate: 1.0, cutoff: 3600, level: 0.6 },
    rainShelf: 3,
  },
};
