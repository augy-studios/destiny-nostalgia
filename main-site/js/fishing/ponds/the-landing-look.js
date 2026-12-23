// Fishing: how the Landing looks and sounds (see ponds/looks.js).
// The Pale Heart, inside the Traveler: a green garden pond on a clear day, under a copper
// statue, tiled walls, and the broken Tower hanging in blue haze.
export const theLandingLook = {
  scene: {
    // Looks a little down, so that a landed fish is clear of the buttons. Casts stay
    // between the grassy bank and the round planter.
    seed: 47, cameraPitch: -0.075, fishBankZ: -3.55,
    hasGrass: false, lake: [190, 60], deck: { farZ: -4.95, halfWidth: 19, wings: [[-19, -7.9, -4.8], [7.9, 19, -4.8]], rise: [-3.0, 0.16, 0.4] },
    toneMapping: "aces", exposure: 1.05, castLimits: [-4.9, 4.0],
    sunDirection: [-0.5, 0.72, 0.48], sunColour: "#fff3e0", sunIntensity: 2.3,
    hemisphereSky: "#b4c8dc", hemisphereGround: "#6c7050", hemisphereIntensity: 1.7,
    zenith: "#33557c", horizon: "#a4b8cb", hazeColour: "#aebfd0", hazeFalloff: 7.0,
    glowColour: "#fff3e0", glowStrength: 0.05, sunDisc: 0,
    cloudLit: "#e4ecf4", cloudShade: "#8ca0b8", cumulus: 0, cirrus: 0, cloudCoverage: 0.1,
    fogColour: "#9cb0c2", fogDensity: 0.001, landmarkHaze: 0.3,
    rainCloudLit: "#9cacc0", rainCloudShade: "#4c5c74", rainFog: "#8c9cb0",
    grassLow: "#3c5626", grassHigh: "#738948", grassDry: "#94944c",
    dirtLow: "#3c2f22", dirtHigh: "#7c6446", mudLow: "#33291c", mudHigh: "#5f503b",
    rockLow: "#3c4640", rockHigh: "#8c928a", moss: "#4c6a34", litter: ["#c06a4c", "#c98a9c", "#5a8b21"],
    dirtAmount: 0.6, pondDepth: 3.2, hillHeight: 0, bumpHeight: 0.05,
    tuftBase: "#2b4220", tuftTip: "#738948", reedBase: "#244e3b", reedTip: "#64ba9d", reedHead: "#5c4030",
    shoreColour: "#4c5c44",
  },
  water: {
    deep: "#12383a", shallow: "#244f48", bottom: "#34523f", bottomAmount: 0.45, foam: "#e4f0ec",
    glint: 0.3, shoreHeight: 24, shoreAmount: 0.5,
    swell: [[0.8, 0.6, 4.2, 0.005], [0.35, 0.95, 2.2, 0.004], [-0.5, 0.85, 1.2, 0.003]],
    chop: 0.012, clarity: 0.55, foamAmount: 0.04, shoreWave: [5.2, 0.01, 0.3, 2.2],
    glowColour: "#000000", glowAmount: 0, sheenColour: "#c4dcec", sheenAmount: 0.06,
    scumColour: "#5a8b21", scumAmount: 0, arcColour: "#ffffff", arcAmount: 0,
  },
  post: {
    bloomStrength: 0.4, bloomThreshold: 0.92,
    shaftStrength: 0.12, shaftColour: "#e8f0f8", skyFrom: 0.8, skyTo: 1.1,
    warmth: [1.0, 1.0, 1.0], shadowTint: [0.002, 0.004, 0.01],
    saturation: 0.98, contrast: 1.08, vignette: 0.36, sharpness: 0.45,
  },
  ambience: {
    layers: [
      { rate: 1.1, cutoff: 3000, gain: 0.22, pan: 0.1, offset: 0 },
      { rate: 0.55, cutoff: 900, gain: 0.16, pan: -0.45, offset: 0.5 },
    ],
    echo: null,
    drips: null,
    bubbles: null,
    wave: { rate: 1.0, cutoff: 3000, level: 0.45 },
    rainShelf: 1,
  },
};
