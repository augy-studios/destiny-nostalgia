// Fishing: how the Dark Forest looks and sounds (see ponds/looks.js).
// The European Dead Zone under the Shard of the Traveler: a strong blue marsh in a dead
// wood, under a pale daylight sky.
export const darkForestLook = {
  scene: {
    // Looks only a little down, so that the Shard fits in over the trees.
    seed: 90, cameraPitch: -0.065, fishBankZ: -4.0,
    hasGrass: false, lake: [190, 60], deck: { farZ: -4.95, halfWidth: 19, wings: [[-19, -7.9, -4.8], [7.9, 19, -4.8]], rise: [-3.0, 0.16, 0.5] },
    toneMapping: "aces", exposure: 1.05, castLimits: [-6.4, 6.4],
    sunDirection: [0.22, 0.42, -1], sunColour: "#dcebf0", sunIntensity: 1.7,
    hemisphereSky: "#8fb0c4", hemisphereGround: "#1c3444", hemisphereIntensity: 1.3,
    zenith: "#1a3044", horizon: "#1c3c54", hazeColour: "#6f8ba2", hazeFalloff: 6.0,
    glowColour: "#e8f6fa", glowStrength: 0.1, sunDisc: 0,
    cloudLit: "#5c8098", cloudShade: "#2c4c64", cumulus: 0, cirrus: 0, cloudCoverage: 0.1,
    fogColour: "#3d6d80", fogDensity: 0.003, landmarkHaze: 0.3,
    rainCloudLit: "#8a99a6", rainCloudShade: "#424c5a", rainFog: "#5c7482",
    grassLow: "#0a1a20", grassHigh: "#24444c", grassDry: "#5a6a3c",
    dirtLow: "#0a141a", dirtHigh: "#1e3038", mudLow: "#081218", mudHigh: "#16262e",
    rockLow: "#0e1c26", rockHigh: "#2c4656", moss: "#2c4434", litter: ["#1c2e36", "#2a3e44", "#3a4a34"],
    dirtAmount: 0.8, pondDepth: 3.0, hillHeight: 0, bumpHeight: 0.05,
    tuftBase: "#08141a", tuftTip: "#34504e", reedBase: "#081218", reedTip: "#24424e", reedHead: "#5b7da0",
    shoreColour: "#0f3448",
  },
  water: {
    deep: "#0c3558", shallow: "#154a70", bottom: "#14242c", bottomAmount: 0.25, foam: "#a8c0d0",
    glint: 0.06, shoreHeight: 24, shoreAmount: 0.6,
    swell: [[0.8, 0.6, 4.4, 0.004], [0.35, 0.95, 2.3, 0.003], [-0.5, 0.85, 1.2, 0.002]],
    chop: 0.011, clarity: 0.35, foamAmount: 0.03, shoreWave: [5.2, 0.008, 0.3, 2.2],
    glowColour: "#000000", glowAmount: 0, sheenColour: "#a8c8e0", sheenAmount: 0.03,
    scumColour: "#1c2c28", scumAmount: 0, arcColour: "#c9d8fa", arcAmount: 0,
  },
  post: {
    bloomStrength: 0.6, bloomThreshold: 0.84,
    shaftStrength: 0.3, shaftColour: "#d8ecf4", skyFrom: 0.78, skyTo: 1.08,
    warmth: [1.0, 1.0, 1.0], shadowTint: [0.0, 0.004, 0.01],
    saturation: 1.04, contrast: 1.03, vignette: 0.34, sharpness: 0.4,
  },
  ambience: {
    layers: [
      { rate: 0.55, cutoff: 700, gain: 0.26, pan: 0.2, offset: 0 },
      { rate: 0.3, cutoff: 190, gain: 0.36, pan: -0.2, offset: 0.5 },
    ],
    echo: { delaySeconds: 0.34, feedback: 0.24, cutoff: 1100, wet: 0.16 },
    drips: null,
    bubbles: null,
    wave: { rate: 0.8, cutoff: 2200, level: 0.4 },
    rainShelf: 0,
  },
};
