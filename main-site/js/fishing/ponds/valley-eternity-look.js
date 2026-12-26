// Fishing: how Valley, in Eternity, looks and sounds (see ponds/looks.js).
// Unknown Space: a still blue lake between bleached white cliffs, under a black
// sky with a huge planet and a star.
export const valleyEternityLook = {
  scene: {
    // Looks a little down, so that a landed fish is clear of the buttons.
    seed: 47, cameraPitch: -0.11, fishBankZ: -3.55,
    hasGrass: false, lake: [190, 60], deck: { farZ: -5.05, halfWidth: 19, wings: [[-19, -7.6, -4.9], [7.6, 19, -4.9]], rise: [-3.05, 0.16, 0.5] },
    toneMapping: "aces", exposure: 1.05,
    sunDirection: [-0.3, 0.75, -0.55], sunColour: "#e8f3f9", sunIntensity: 2.0,
    hemisphereSky: "#b8d2ec", hemisphereGround: "#7ba6cc", hemisphereIntensity: 1.7,
    zenith: "#02080f", horizon: "#0b1a33", hazeColour: "#3a6ca4", hazeFalloff: 9.0,
    glowColour: "#b6d2e8", glowStrength: 0.1, sunDisc: 0,
    cloudLit: "#33609d", cloudShade: "#0b172d", cumulus: 0, cirrus: 0, cloudCoverage: 0.1,
    fogColour: "#6f9fd0", fogDensity: 0.001, landmarkHaze: 0.3,
    rainCloudLit: "#3d5f8c", rainCloudShade: "#101d33", rainFog: "#54799f",
    grassLow: "#8fb2d2", grassHigh: "#d6e8f1", grassDry: "#c4dcea",
    dirtLow: "#8fb2d2", dirtHigh: "#d6e8f1", mudLow: "#7aa6c8", mudHigh: "#b8d6e8",
    rockLow: "#6f9ac2", rockHigh: "#dfedf6", moss: "#a4dbd7", litter: ["#cfe0ec", "#b4cfe2", "#8fb2d0"],
    dirtAmount: 0.4, pondDepth: 4.0, hillHeight: 0, bumpHeight: 0.05,
    tuftBase: "#8fb2d2", tuftTip: "#d6e8f1", reedBase: "#8fb2d2", reedTip: "#d6e8f1", reedHead: "#b4cfe2",
    shoreColour: "#5c8fc0",
  },
  water: {
    deep: "#1b6093", shallow: "#4fa6d0", bottom: "#a8d8ec", bottomAmount: 0.3, foam: "#e4f2fa",
    glint: 0.15, shoreHeight: 24, shoreAmount: 0.7,
    swell: [[0.8, 0.6, 6.0, 0.006], [0.35, 0.95, 3.4, 0.004], [-0.5, 0.85, 1.9, 0.002]],
    chop: 0.008, clarity: 0.5, foamAmount: 0.1, shoreWave: [4.6, 0.014, 0.4, 2.6],
    // The edge you stand on is a straight drop (scene-wall.js).
    wall: { line: [[-13, -4.93], [13, -4.93]], top: 0.16 },
    glowColour: "#000000", glowAmount: 0, sheenColour: "#7cc4e4", sheenAmount: 0.05,
    scumColour: "#8fc4dc", scumAmount: 0, arcColour: "#ffffff", arcAmount: 0,
  },
  post: {
    bloomStrength: 0.7, bloomThreshold: 0.9,
    shaftStrength: 0.12, shaftColour: "#d6e8f8", skyFrom: 0.55, skyTo: 1.05,
    warmth: [0.99, 1.0, 1.02], shadowTint: [0.0, 0.002, 0.006],
    saturation: 1.0, contrast: 1.04, vignette: 0.32, sharpness: 0.35,
  },
  ambience: {
    layers: [
      { rate: 0.72, cutoff: 1500, gain: 0.2, pan: 0, offset: 0 },
      { rate: 0.5, cutoff: 380, gain: 0.26, pan: -0.2, offset: 0.5 },
    ],
    echo: null,
    drips: null,
    bubbles: null,
    wave: { rate: 0.86, cutoff: 3200, level: 0.7 },
    rainShelf: 0,
  },
};
