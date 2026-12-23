// Fishing: how the Gardens of Esila look and sound (see ponds/looks.js).
// The Dreaming City: a small, tended water garden, dark and clear, under a violet sky with
// a white-hot ring in it.
export const gardensOfEsilaLook = {
  scene: {
    // Looks a little down, so that a landed fish is clear of the buttons.
    seed: 47, cameraPitch: -0.05, fishBankZ: -3.86,
    hasGrass: false, lake: [190, 60], deck: { farZ: -4.7, halfWidth: 19, wings: [[-19, -8.2, -4.8], [8.2, 19, -4.8]], rise: [1000, 0.06, 0.06] },
    toneMapping: "aces", exposure: 1.05, castLimits: [-5, 4.8],
    sunDirection: [0.11, 0.42, -0.9], sunColour: "#fff0dc", sunIntensity: 1.9,
    hemisphereSky: "#a8a4d0", hemisphereGround: "#7c6450", hemisphereIntensity: 1.6,
    zenith: "#363660", horizon: "#97a5ca", hazeColour: "#97a5ca", hazeFalloff: 6.0,
    glowColour: "#fefefe", glowStrength: 0.1, sunDisc: 0,
    cloudLit: "#c8c4e0", cloudShade: "#5e5a80", cumulus: 0, cirrus: 0, cloudCoverage: 0.1,
    fogColour: "#8c98be", fogDensity: 0.002, landmarkHaze: 0.3,
    rainCloudLit: "#7c7c9c", rainCloudShade: "#3c3a56", rainFog: "#7c84a4",
    grassLow: "#4c3a14", grassHigh: "#a8842c", grassDry: "#c1a13f",
    dirtLow: "#3c2817", dirtHigh: "#7a5c34", mudLow: "#33261c", mudHigh: "#5c4632",
    rockLow: "#3a2830", rockHigh: "#7c5e66", moss: "#7a6424", litter: ["#a26f3a", "#8d4629", "#c49a3c"],
    dirtAmount: 0.6, pondDepth: 3.2, hillHeight: 0, bumpHeight: 0.03,
    tuftBase: "#4c3a14", tuftTip: "#c1a13f", reedBase: "#4c3a14", reedTip: "#c1a13f", reedHead: "#8d4629",
    shoreColour: "#4a3a34",
  },
  water: {
    deep: "#1a1c14", shallow: "#2f3024", bottom: "#4a3c22", bottomAmount: 0.4, foam: "#d8d8e8",
    glint: 0.25, shoreHeight: 24, shoreAmount: 0.6,
    swell: [[0.8, 0.6, 4.6, 0.004], [0.35, 0.95, 2.4, 0.003], [-0.5, 0.85, 1.3, 0.002]],
    chop: 0.01, clarity: 0.45, foamAmount: 0.02, shoreWave: [5.1, 0.008, 0.3, 2.2],
    wall: { line: [[-8.5, -8], [-7.7, -4.62], [-7.4, -4.04], [-5.4, -4.32], [-2.8, -4.55], [0, -4.62], [2.8, -4.55], [5.4, -4.32], [8.3, -3.88], [8.7, -4.6], [10, -8]], top: 0.15, strength: 0.75 },
    glowColour: "#000000", glowAmount: 0, sheenColour: "#c4c8ec", sheenAmount: 0.05,
    scumColour: "#4c4a24", scumAmount: 0, arcColour: "#ffffff", arcAmount: 0,
  },
  post: {
    bloomStrength: 0.5, bloomThreshold: 0.92,
    shaftStrength: 0.3, shaftColour: "#fff0e4", skyFrom: 0.78, skyTo: 1.08,
    warmth: [1.0, 1.0, 1.0], shadowTint: [0.008, 0.002, 0.006],
    saturation: 1.04, contrast: 1.04, vignette: 0.36, sharpness: 0.4,
  },
  ambience: {
    layers: [
      { rate: 0.6, cutoff: 1500, gain: 0.18, pan: -0.2, offset: 0 },
      { rate: 0.5, cutoff: 900, gain: 0.26, pan: 0.45, offset: 0.5 },
    ],
    echo: null,
    drips: { minimumMilliseconds: 3500, maximumMilliseconds: 9000 },
    bubbles: null,
    wave: { rate: 0.8, cutoff: 2800, level: 0.45 },
    rainShelf: 0,
  },
};
