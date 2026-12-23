// Fishing: how the Sunken Lair looks and sounds (see ponds/looks.js).
// The Cosmodrome, underground: a slate blue lake in a dark red cave, lit through one
// great hole in its roof.
export const sunkenLairLook = {
  scene: {
    // Looks a little down, so that a landed fish is clear of the buttons.
    seed: 47, cameraPitch: -0.1, fishBankZ: -3.55,
    hasGrass: false, lake: [190, 60], deck: { farZ: -4.95, halfWidth: 19, wings: [[-19, -7.9, -4.8], [7.9, 19, -4.8]], rise: [-3.0, 0.16, 0.5] },
    toneMapping: "aces", exposure: 1.05, castLimits: [-7.2, 7.2],
    sunDirection: [0.16, 0.62, -0.77], sunColour: "#fff0de", sunIntensity: 1.7,
    hemisphereSky: "#8c92b4", hemisphereGround: "#8a5a44", hemisphereIntensity: 1.5,
    zenith: "#39456c", horizon: "#5e6c91", hazeColour: "#5e6a92", hazeFalloff: 6.0,
    glowColour: "#e8e4ec", glowStrength: 0.1, sunDisc: 0,
    cloudLit: "#6c7090", cloudShade: "#2c2a3c", cumulus: 0, cirrus: 0, cloudCoverage: 0.1,
    fogColour: "#56628a", fogDensity: 0.004, landmarkHaze: 0.3,
    rainCloudLit: "#5a6080", rainCloudShade: "#24222f", rainFog: "#5a6486",
    grassLow: "#5a3c26", grassHigh: "#8c6a42", grassDry: "#a88a58",
    dirtLow: "#4a2a1e", dirtHigh: "#a46844", mudLow: "#3a2620", mudHigh: "#6c4636",
    rockLow: "#30262c", rockHigh: "#7c6462", moss: "#4c4a2c", litter: ["#7e4429", "#a46844", "#4c3a34"],
    dirtAmount: 0.8, pondDepth: 3.2, hillHeight: 0, bumpHeight: 0.05,
    tuftBase: "#4a3422", tuftTip: "#a88a58", reedBase: "#4a3422", reedTip: "#8c7048", reedHead: "#5c4030",
    shoreColour: "#46527a",
  },
  water: {
    deep: "#1c2840", shallow: "#34425e", bottom: "#4a4038", bottomAmount: 0.3, foam: "#c8cede",
    glint: 0.2, shoreHeight: 24, shoreAmount: 0.6,
    swell: [[0.8, 0.6, 4.6, 0.004], [0.35, 0.95, 2.4, 0.003], [-0.5, 0.85, 1.3, 0.002]],
    chop: 0.01, clarity: 0.4, foamAmount: 0.05, shoreWave: [5.2, 0.01, 0.3, 2.2],
    glowColour: "#000000", glowAmount: 0, sheenColour: "#c8cce4", sheenAmount: 0.05,
    scumColour: "#2c3028", scumAmount: 0, arcColour: "#ffffff", arcAmount: 0,
  },
  post: {
    bloomStrength: 0.55, bloomThreshold: 0.9,
    shaftStrength: 0.25, shaftColour: "#e8dcdc", skyFrom: 0.8, skyTo: 1.1,
    warmth: [1.0, 1.0, 1.0], shadowTint: [0.004, 0.002, 0.008],
    saturation: 1.04, contrast: 1.04, vignette: 0.34, sharpness: 0.4,
  },
  ambience: {
    layers: [
      { rate: 0.7, cutoff: 1300, gain: 0.2, pan: 0, offset: 0 },
      { rate: 0.5, cutoff: 700, gain: 0.3, pan: 0.35, offset: 0.5 },
    ],
    echo: { delaySeconds: 0.38, feedback: 0.4, cutoff: 1400, wet: 0.36 },
    drips: { minimumMilliseconds: 2500, maximumMilliseconds: 7000 },
    bubbles: null,
    wave: { rate: 0.9, cutoff: 2800, level: 0.6 },
    rainShelf: -6,
  },
};
