// Fishing: how the Farm looks and sounds (see ponds/looks.js).
// The European Dead Zone on a bright day: a still teal lake under white cloud, seen from
// an old wooden jetty with the sun high behind it, over the farmhouse.
export const theFarmLook = {
  scene: {
    // Looks a little down, so that a landed fish is clear of the buttons. Casts stay
    // between the jetty's arm and the rocks.
    seed: 71, cameraPitch: -0.09, fishBankZ: -3.55,
    hasGrass: false, lake: [190, 60], deck: { farZ: -4.9, halfWidth: 19, wings: [[-10.9, -5.6, -9.5], [7.2, 19, -4.8]], rise: [1000, 0.16, 0.16] },
    toneMapping: "aces", exposure: 1.05, castLimits: [-4.9, 5.2],
    sunDirection: [0.45, 0.77, 0.45], sunColour: "#fff4de", sunIntensity: 3.0,
    hemisphereSky: "#b4d4e2", hemisphereGround: "#74745f", hemisphereIntensity: 1.7,
    zenith: "#5e9cbe", horizon: "#bcd6d9", hazeColour: "#bcd6d9", hazeFalloff: 7.0,
    glowColour: "#f4fbf8", glowStrength: 0.05, sunDisc: 0,
    cloudLit: "#f4f8f7", cloudShade: "#a9c3cb", cumulus: 0, cirrus: 0, cloudCoverage: 0.1,
    fogColour: "#adc9d0", fogDensity: 0.001, landmarkHaze: 0.3,
    rainCloudLit: "#949da0", rainCloudShade: "#565c62", rainFog: "#87949a",
    grassLow: "#5c6a30", grassHigh: "#8f9c54", grassDry: "#b5b07c",
    dirtLow: "#5e4a3c", dirtHigh: "#a08a74", mudLow: "#4a3d30", mudHigh: "#7b6752",
    rockLow: "#354954", rockHigh: "#4a616e", moss: "#5f7030", litter: ["#c49a2c", "#a0562c", "#8a7838"],
    dirtAmount: 0.6, pondDepth: 3.2, hillHeight: 0, bumpHeight: 0.05,
    tuftBase: "#4c5a26", tuftTip: "#b0ae70", reedBase: "#3c4a20", reedTip: "#9ba258", reedHead: "#6a4a2c",
    shoreColour: "#5f7a72",
  },
  water: {
    deep: "#173236", shallow: "#3a5450", bottom: "#4a4c34", bottomAmount: 0.4, foam: "#dbe8e6",
    glint: 0.25, shoreHeight: 24, shoreAmount: 0.5,
    swell: [[0.8, 0.6, 4.6, 0.004], [0.35, 0.95, 2.6, 0.003], [-0.5, 0.85, 1.4, 0.002]],
    chop: 0.01, clarity: 0.45, foamAmount: 0.03, shoreWave: [5.4, 0.008, 0.3, 2.2],
    // The edge you stand on is a straight drop (scene-wall.js).
    wall: { line: [[-10.6, -9.28], [-5.86, -9.28], [-5.86, -4.6], [6.28, -4.6]], top: 0.16 },
    glowColour: "#000000", glowAmount: 0, sheenColour: "#cfe6ec", sheenAmount: 0.06,
    scumColour: "#4c5a2c", scumAmount: 0, arcColour: "#ffffff", arcAmount: 0,
  },
  post: {
    bloomStrength: 0.3, bloomThreshold: 0.96,
    shaftStrength: 0.08, shaftColour: "#eef8f8", skyFrom: 0.7, skyTo: 1.05,
    warmth: [1.0, 1.0, 1.0], shadowTint: [0.002, 0.005, 0.007],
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
