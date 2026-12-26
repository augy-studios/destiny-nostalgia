// Fishing: how the Farm looks and sounds (see ponds/looks.js).
// The European Dead Zone at dawn: a still brown lake under gold mackerel cloud, seen
// from an old wooden jetty.
export const theFarmLook = {
  scene: {
    // Looks a little down, so that a landed fish is clear of the buttons. Casts stay
    // between the jetty's arm and the rocks.
    seed: 71, cameraPitch: -0.09, fishBankZ: -3.55,
    hasGrass: false, lake: [190, 60], deck: { farZ: -4.9, halfWidth: 19, wings: [[-10.9, -5.6, -9.5], [7.2, 19, -4.8]], rise: [1000, 0.16, 0.16] },
    toneMapping: "aces", exposure: 1.05, castLimits: [-4.9, 5.2],
    sunDirection: [-0.07, 0.2, -1], sunColour: "#ffe6c4", sunIntensity: 2.0,
    hemisphereSky: "#d8c4b0", hemisphereGround: "#8c7256", hemisphereIntensity: 1.8,
    zenith: "#a4866a", horizon: "#a88c7c", hazeColour: "#b49a8c", hazeFalloff: 7.0,
    glowColour: "#ffe4bc", glowStrength: 0.2, sunDisc: 0,
    cloudLit: "#f0d0a8", cloudShade: "#94806e", cumulus: 0, cirrus: 0, cloudCoverage: 0.1,
    fogColour: "#a88c80", fogDensity: 0.001, landmarkHaze: 0.3,
    rainCloudLit: "#9a928c", rainCloudShade: "#5a5658", rainFog: "#8e8684",
    grassLow: "#564a21", grassHigh: "#8a7838", grassDry: "#a08c50",
    dirtLow: "#3c2a1c", dirtHigh: "#74553a", mudLow: "#33261c", mudHigh: "#5c4632",
    rockLow: "#354954", rockHigh: "#4a616e", moss: "#4c5a24", litter: ["#c49a2c", "#a0562c", "#8a7838"],
    dirtAmount: 0.6, pondDepth: 3.2, hillHeight: 0, bumpHeight: 0.05,
    tuftBase: "#3c3418", tuftTip: "#a08c50", reedBase: "#2c2412", reedTip: "#94783c", reedHead: "#5a3c22",
    shoreColour: "#6c5248",
  },
  water: {
    deep: "#2e2420", shallow: "#4c3c30", bottom: "#4a3a26", bottomAmount: 0.4, foam: "#d8c8b4",
    glint: 0.25, shoreHeight: 24, shoreAmount: 0.5,
    swell: [[0.8, 0.6, 4.6, 0.004], [0.35, 0.95, 2.6, 0.003], [-0.5, 0.85, 1.4, 0.002]],
    chop: 0.01, clarity: 0.45, foamAmount: 0.03, shoreWave: [5.4, 0.008, 0.3, 2.2],
    // The edge you stand on is a straight drop (scene-wall.js).
    wall: { line: [[-10.6, -9.28], [-5.86, -9.28], [-5.86, -4.6], [6.28, -4.6]], top: 0.16 },
    glowColour: "#000000", glowAmount: 0, sheenColour: "#ffd8a8", sheenAmount: 0.06,
    scumColour: "#4c4a24", scumAmount: 0, arcColour: "#ffffff", arcAmount: 0,
  },
  post: {
    bloomStrength: 0.45, bloomThreshold: 0.92,
    shaftStrength: 0.24, shaftColour: "#ffe4be", skyFrom: 0.7, skyTo: 1.05,
    warmth: [1.0, 1.0, 1.0], shadowTint: [0.006, 0.003, 0.002],
    saturation: 1.04, contrast: 1.04, vignette: 0.34, sharpness: 0.4,
  },
  ambience: {
    layers: [
      { rate: 0.8, cutoff: 1800, gain: 0.2, pan: 0.2, offset: 0 },
      { rate: 0.4, cutoff: 360, gain: 0.28, pan: -0.2, offset: 0.5 },
    ],
    echo: null,
    drips: null,
    bubbles: null,
    wave: { rate: 0.9, cutoff: 2600, level: 0.5 },
    rainShelf: 0,
  },
};
