// Fishing: how the Forgotten Shore looks and sounds (see ponds/looks.js).
// The Cosmodrome: a sandy beach with dry grass, mooring posts and rusted
// ships beside an open grey-blue sea. Its builder lays its own sand over the
// ground's grass and places its own dry tufts (hasGrass is false), and the
// moss is sand too: it lies on top of the rocks.
export const forgottenShoreLook = {
  scene: {
    seed: 99,
    lake: [220, 150],
    toneMapping: "aces", exposure: 1.16,
    sunDirection: [-0.64, 0.5, 0.5], sunColour: "#ffe8c6", sunIntensity: 2.5,
    hemisphereSky: "#cfdbe4", hemisphereGround: "#8c7a66", hemisphereIntensity: 1.7,
    zenith: "#3f78b0", horizon: "#a4c2d4", hazeColour: "#cdd6da", hazeFalloff: 17.0,
    glowColour: "#fff2dc", glowStrength: 0.5, sunDisc: 0,
    cloudLit: "#fbf8f2", cloudShade: "#9aa6b0", cumulus: 0.95, cirrus: 0.25, cloudCoverage: 0.46,
    fogColour: "#c4ced2", fogDensity: 0.0085, landmarkHaze: 0.5,
    rainCloudLit: "#93989e", rainCloudShade: "#50555e", rainFog: "#949da2",
    grassLow: "#8c755f", grassHigh: "#ccb295", grassDry: "#c0a684",
    dirtLow: "#85705a", dirtHigh: "#ab9478", mudLow: "#6a5948", mudHigh: "#8e7a62",
    rockLow: "#5e534b", rockHigh: "#a89a8c", moss: "#ab9a84", hasGrass: false,
    dirtAmount: 0.35, pondDepth: 3.4, hillHeight: 4, bumpHeight: 0.24,
    tuftBase: "#6e6038", tuftTip: "#ccb878", reedBase: "#6a6238", reedTip: "#c0ac70", reedHead: "#7a5a38",
    shoreColour: "#5a5a50",
  },
  water: {
    // Greyer than the sky overhead (build() hands zenith and horizon on).
    deep: "#1d3d4c", shallow: "#567f8a", zenith: "#466a84", horizon: "#a3b6be", bottom: "#a88a64", bottomAmount: 0.4, foam: "#f4f8f8",
    glint: 0.9, shoreHeight: 4, shoreAmount: 0.25,
    swell: [[0.9, 0.5, 9.0, 0.03], [0.4, 0.9, 5.2, 0.016], [-0.5, 0.85, 2.6, 0.008]],
    chop: 0.016, clarity: 0.7, foamAmount: 1, shoreWave: [5.0, 0.055, 0.6, 3.6],
    glowColour: "#000000", glowAmount: 0, sheenColour: "#6d8f94", sheenAmount: 0.05,
    scumColour: "#3a4020", scumAmount: 0, arcColour: "#ffffff", arcAmount: 0,
  },
  post: {
    bloomStrength: 1.0, bloomThreshold: 0.82,
    shaftStrength: 0.14, shaftColour: "#fff0d2", skyFrom: 0.55, skyTo: 1.05,
    warmth: [1.03, 1.0, 0.97], shadowTint: [0.002, 0.001, 0.003],
    saturation: 1.0, contrast: 1.06, vignette: 0.26, sharpness: 0.35,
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
    rainShelf: 3,
  },
};
