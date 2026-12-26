// Fishing: how the Forgotten Shore looks and sounds (see ponds/looks.js).
// The Cosmodrome: a dark creek between shaded sand banks, with rusted ships in the
// late sunlight beyond and a misty sea.
export const forgottenShoreLook = {
  scene: {
    // Looks a little below the horizon, so that a landed fish is clear of the
    // buttons.
    seed: 99, cameraPitch: -0.1, fishBankZ: -3.55, groundDetail: 0.75,
    castLimits: [-5, 4.4],
    lake: [220, 150],
    toneMapping: "aces", exposure: 1.1,
    sunDirection: [-0.75, 0.3, 0.45], sunColour: "#ffdcb4", sunIntensity: 1.1,
    hemisphereSky: "#aab8c8", hemisphereGround: "#857a6c", hemisphereIntensity: 1.1,
    zenith: "#6a7f9c", horizon: "#a9b6bb", hazeColour: "#c6c4c0", hazeFalloff: 17.0,
    glowColour: "#fff2dc", glowStrength: 0.5, sunDisc: 0,
    cloudLit: "#efe2d0", cloudShade: "#858f9d", cumulus: 0.4, cirrus: 0.3, cloudCoverage: 0.6,
    fogColour: "#b3b9bb", fogDensity: 0.003, landmarkHaze: 0.5,
    rainCloudLit: "#93989e", rainCloudShade: "#50555e", rainFog: "#949da2",
    grassLow: "#5a4a38", grassHigh: "#8c7356", grassDry: "#7c654a",
    dirtLow: "#5a4a38", dirtHigh: "#80694e", mudLow: "#54473a", mudHigh: "#6c5c4a",
    rockLow: "#6a5a4c", rockHigh: "#b8a48e", moss: "#6a5a40", hasGrass: false,
    dirtAmount: 0.55, pondDepth: 3.4, hillHeight: 4, bumpHeight: 0.4,
    tuftBase: "#4a4426", tuftTip: "#a89a5c", reedBase: "#6a6238", reedTip: "#c0ac70", reedHead: "#7a5a38",
    shoreColour: "#1d2731",
  },
  water: {
    deep: "#141d25", shallow: "#2a3436", bottom: "#6e543c", bottomAmount: 0.55, foam: "#c8ccc8",
    glint: 0.5, shoreHeight: 70, shoreAmount: 0.95,
    swell: [[0.9, 0.5, 9.0, 0.03], [0.4, 0.9, 5.2, 0.016], [-0.5, 0.85, 2.6, 0.008]],
    chop: 0.022, clarity: 0.7, foamAmount: 0.06, shoreWave: [5.0, 0.055, 0.6, 3.6],
    glowColour: "#000000", glowAmount: 0, sheenColour: "#6d8f94", sheenAmount: 0.02,
    scumColour: "#3a4020", scumAmount: 0, arcColour: "#ffffff", arcAmount: 0,
  },
  post: {
    bloomStrength: 0.7, bloomThreshold: 0.88,
    shaftStrength: 0.14, shaftColour: "#fff0d2", skyFrom: 0.55, skyTo: 1.05,
    warmth: [1.04, 1.0, 0.95], shadowTint: [0.002, 0.001, 0.003],
    saturation: 1.0, contrast: 1.12, vignette: 0.3, sharpness: 0.35,
  },
  ambience: {
    layers: [
      { rate: 1.0, cutoff: 3200, gain: 0.34, pan: 0, offset: 0 },
      { rate: 0.84, cutoff: 700, gain: 0.2, pan: 0.2, offset: 0.5 },
    ],
    echo: null,
    drips: null,
    bubbles: null,
    wave: { rate: 0.96, cutoff: 5200, level: 1.2 },
    rainShelf: 0,
  },
};
