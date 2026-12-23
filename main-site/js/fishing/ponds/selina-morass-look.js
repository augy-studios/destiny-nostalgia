// Fishing: how Selina Morass looks and sounds (see ponds/looks.js).
// Venus: a still, misty channel between two overgrown banks at night, with a
// lit hut half swallowed by moss.
export const selinaMorassLook = {
  scene: {
    // Looks a little lower than the drawing in selina-morass-parts.js, so that a
    // landed fish is clear of the buttons.
    seed: 118, cameraPitch: -0.11, fishBankZ: -3.55, lake: [60, 62],
    castLimits: [-5, 4], hasGrass: false, groundDetail: 0.75,
    toneMapping: "aces", exposure: 1.2,
    sunDirection: [-0.36, 0.9, 0.24], sunColour: "#a8d8e8", sunIntensity: 2.0,
    hemisphereSky: "#8fbccb", hemisphereGround: "#3a5a58", hemisphereIntensity: 1.5,
    zenith: "#28585f", horizon: "#47828a", hazeColour: "#3a7484", hazeFalloff: 5.0,
    glowColour: "#8fe0e4", glowStrength: 0.3, sunDisc: 0,
    cloudLit: "#5a8c9c", cloudShade: "#234a58", cumulus: 0.3, cirrus: 0.4, cloudCoverage: 0.5,
    fogColour: "#33687a", fogDensity: 0.006, landmarkHaze: 0.55,
    rainCloudLit: "#3a5f63", rainCloudShade: "#152d31", rainFog: "#28555a",
    grassLow: "#10251f", grassHigh: "#2a5442", grassDry: "#3a6050",
    dirtLow: "#1c2a22", dirtHigh: "#3a4a38", mudLow: "#34463f", mudHigh: "#4c5f54",
    rockLow: "#3a4a4a", rockHigh: "#8a9c98", moss: "#55805a", litter: ["#2a4a3a", "#3a5a48", "#1c3028"],
    dirtAmount: 0.15, pondDepth: 2.0, hillHeight: 2, bumpHeight: 0.26,
    tuftBase: "#1a3a28", tuftTip: "#78b07c", reedBase: "#173a28", reedTip: "#5fa078", reedHead: "#4c4632",
    shoreColour: "#0c2a2c",
  },
  water: {
    deep: "#081d1e", shallow: "#0f2829", bottom: "#16302c", bottomAmount: 0.15, foam: "#8ab8bc",
    glint: 0.4, shoreHeight: 70, shoreAmount: 0.94,
    swell: [[1.0, 0.2, 3.4, 0.004], [0.4, -0.9, 2.2, 0.003], [-0.5, 0.85, 1.4, 0.002]],
    chop: 0.005, clarity: 1.3, foamAmount: 0.05, shoreWave: [6.5, 0.028, 0.4, 2.6],
    glowColour: "#3fb0b8", glowAmount: 0.05, sheenColour: "#6fa8b8", sheenAmount: 0.03,
    scumColour: "#3a4020", scumAmount: 0, arcColour: "#ffffff", arcAmount: 0,
  },
  post: {
    bloomStrength: 1.2, bloomThreshold: 0.72,
    shaftStrength: 0.2, shaftColour: "#8fe0e0", skyFrom: 0.2, skyTo: 0.7,
    warmth: [0.96, 1.01, 1.03], shadowTint: [0.0, 0.005, 0.006],
    saturation: 1.0, contrast: 1.1, vignette: 0.34, sharpness: 0.35,
  },
  ambience: {
    layers: [
      { rate: 0.8, cutoff: 1100, gain: 0.3, pan: 0, offset: 0 },
      { rate: 0.72, cutoff: 440, gain: 0.13, pan: 0.2, offset: 0.5 },
    ],
    echo: null,
    drips: null,
    bubbles: { minimumMilliseconds: 4000, maximumMilliseconds: 9000 },
    wave: { rate: 0.85, cutoff: 2200, level: 0.9 },
    rainShelf: 0,
  },
};
