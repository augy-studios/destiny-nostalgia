// Fishing: how the Well of Infinitude looks and sounds (see ponds/looks.js).
// Europa, underground: a pale lake of Vex milk in an amber cavern, with a
// huge Vex structure rising out of it.
export const wellOfInfinitudeLook = {
  scene: {
    seed: 80, cameraPitch: 0.03, fishBankZ: -4.8,
    // The builder's own floor of plates stands in for the bank. It runs further
    // out to each side (FLOOR_OUTLINE), so casts stay between the two sides.
    deck: { halfWidth: 17, farZ: -5.2, wings: [[-17, -5.0, -9.6], [5.7, 17, -10.2]] },
    castLimits: [-4.6, 5.3],
    hasGrass: false, lake: [110, 78],
    toneMapping: "aces", exposure: 1.1,
    sunDirection: [-0.72, 0.5, 0.42], sunColour: "#ffd9ac", sunIntensity: 3.2,
    hemisphereSky: "#b8986c", hemisphereGround: "#9cc4a0", hemisphereIntensity: 1.1,
    zenith: "#8a9c88", horizon: "#c4d2b4", hazeColour: "#a07a48", hazeFalloff: 5.0,
    glowColour: "#ffd49a", glowStrength: 0, sunDisc: 0,
    cloudLit: "#8a5c30", cloudShade: "#3a2412", cumulus: 0, cirrus: 0, cloudCoverage: 0.3,
    fogColour: "#bccaa6", fogDensity: 0.019, landmarkHaze: 0.6,
    rainCloudLit: "#6a4c2c", rainCloudShade: "#2c1c10", rainFog: "#8c9870",
    grassLow: "#3d3428", grassHigh: "#5e5242", grassDry: "#6a5c4a",
    dirtLow: "#322d26", dirtHigh: "#5f584d", mudLow: "#292520", mudHigh: "#474138",
    rockLow: "#4a4034", rockHigh: "#a3937a", moss: "#6a5a34", litter: ["#6a6256", "#857b6a", "#443e34"],
    dirtAmount: 0.6, pondDepth: 3.2, hillHeight: 8, bumpHeight: 0.3,
    tuftBase: "#4a3a22", tuftTip: "#9a8450", reedBase: "#4a3a22", reedTip: "#9a8450", reedHead: "#5a4028",
    shoreColour: "#93a48a",
  },
  water: {
    deep: "#7c957e", shallow: "#98ad94", bottom: "#b8a47c", bottomAmount: 0, foam: "#fbfff4",
    glint: 0.5, shoreHeight: 14, shoreAmount: 0.55,
    swell: [[1.0, 0.2, 6.8, 0.022], [0.4, -0.9, 3.6, 0.012], [-0.5, 0.85, 1.1, 0.005]],
    chop: 0.05, clarity: 0.5, foamAmount: 0.25, shoreWave: [6.0, 0.012, 0.2, 1.6],
    // The edge you stand on is a straight drop (scene-wall.js).
    wall: { line: [[-9, -9.72], [-4.88, -9.72], [-4.88, -5.32], [5.58, -5.32], [5.58, -10.32], [9.5, -10.32]], top: 0 },
    glowColour: "#b8f0d0", glowAmount: 0.24, sheenColour: "#fbfff6", sheenAmount: 0.12,
    scumColour: "#3a4020", scumAmount: 0, arcColour: "#eafff6", arcAmount: 0.02,
  },
  post: {
    bloomStrength: 1.3, bloomThreshold: 0.78,
    shaftStrength: 0.0, shaftColour: "#ffd9a0", skyFrom: 0.5, skyTo: 1.1,
    warmth: [1.02, 1.0, 0.98], shadowTint: [0.008, 0.003, 0.012],
    saturation: 0.96, contrast: 1.1, vignette: 0.34, sharpness: 0.35,
  },
  ambience: {
    layers: [
      { rate: 0.8, cutoff: 1300, gain: 0.3, pan: 0, offset: 0 },
      { rate: 0.7, cutoff: 420, gain: 0.16, pan: 0.2, offset: 0.5 },
    ],
    echo: { delaySeconds: 0.33, feedback: 0.36, cutoff: 1300, wet: 0.34 },
    drips: { minimumMilliseconds: 3000, maximumMilliseconds: 8000 },
    bubbles: null,
    wave: { rate: 0.86, cutoff: 2800, level: 0.9 },
    rainShelf: 0,
  },
};
