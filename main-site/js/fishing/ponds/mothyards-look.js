// Fishing: how the Mothyards looks and sounds (see ponds/looks.js).
// The Cosmodrome by day: a deep blue lake under cream clouds, rusty planes and a long pale
// wall in the haze.
export const mothyardsLook = {
  scene: {
    // Looks a little down, so that a landed fish is clear of the buttons.
    seed: 71, cameraPitch: -0.07, fishBankZ: -3.55,
    hasGrass: false, lake: [190, 60], deck: { farZ: -4.9, halfWidth: 19, wings: [[-19, -8, -4.8], [8, 19, -4.8]], rise: [1000, 0.16, 0.16] },
    toneMapping: "aces", exposure: 1.05, castLimits: [-5.4, 6],
    sunDirection: [0.62, 0.62, 0.48], sunColour: "#fff0dc", sunIntensity: 2.4,
    hemisphereSky: "#b8ccdc", hemisphereGround: "#a08468", hemisphereIntensity: 1.6,
    zenith: "#7f9eb5", horizon: "#babcb8", hazeColour: "#c0c9c8", hazeFalloff: 7.0,
    glowColour: "#fff0dc", glowStrength: 0.1, sunDisc: 0,
    cloudLit: "#e2dcd0", cloudShade: "#96a3ae", cumulus: 0, cirrus: 0, cloudCoverage: 0.1,
    fogColour: "#c0c9c8", fogDensity: 0.001, landmarkHaze: 0.3,
    rainCloudLit: "#a0a8ac", rainCloudShade: "#5a626a", rainFog: "#98a2a6",
    grassLow: "#685a30", grassHigh: "#8c7c4a", grassDry: "#a8965c",
    dirtLow: "#6a4a34", dirtHigh: "#a26f4b", mudLow: "#54443a", mudHigh: "#7c6450",
    rockLow: "#906247", rockHigh: "#c28d67", moss: "#8c7c4a", litter: ["#a26f4b", "#8c7c4a", "#6a4a34"],
    dirtAmount: 0.8, pondDepth: 3.4, hillHeight: 0, bumpHeight: 0.05,
    tuftBase: "#4a4024", tuftTip: "#a8965c", reedBase: "#4a4024", reedTip: "#a8965c", reedHead: "#7a5a38",
    shoreColour: "#51748c",
  },
  water: {
    deep: "#0a1c30", shallow: "#16304a", bottom: "#4c5a58", bottomAmount: 0.35, foam: "#d4e0e4",
    glint: 0.3, shoreHeight: 24, shoreAmount: 0.5,
    swell: [[0.8, 0.6, 5.2, 0.006], [0.35, 0.95, 2.8, 0.004], [-0.5, 0.85, 1.5, 0.003]],
    chop: 0.012, clarity: 0.45, foamAmount: 0.03, shoreWave: [5.4, 0.01, 0.32, 2.4],
    glowColour: "#000000", glowAmount: 0, sheenColour: "#a8c0d0", sheenAmount: 0.02,
    scumColour: "#3a4030", scumAmount: 0, arcColour: "#ffffff", arcAmount: 0,
  },
  post: {
    bloomStrength: 0.3, bloomThreshold: 0.94,
    shaftStrength: 0.06, shaftColour: "#fff0dc", skyFrom: 0.7, skyTo: 1.05,
    warmth: [1.0, 1.0, 1.0], shadowTint: [0.002, 0.003, 0.006],
    saturation: 0.98, contrast: 1.1, vignette: 0.3, sharpness: 0.4,
  },
  ambience: {
    layers: [
      { rate: 1.0, cutoff: 2400, gain: 0.3, pan: 0.2, offset: 0 },
      { rate: 0.6, cutoff: 420, gain: 0.26, pan: -0.3, offset: 0.5 },
    ],
    echo: null,
    drips: null,
    bubbles: null,
    wave: { rate: 0.92, cutoff: 2800, level: 0.6 },
    rainShelf: 0,
  },
};
