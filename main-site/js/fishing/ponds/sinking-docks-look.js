// Fishing: how the Sinking Docks looks and sounds (see ponds/looks.js).
// Titan: a mesh deck over a rough blue-green methane sea, under the glass dome of the
// Arcology, in teal and olive mist.
export const sinkingDocksLook = {
  scene: {
    // Looks nearly level (the pitch in sinking-docks-parts.js).
    seed: 61, cameraPitch: -0.05, fishBankZ: -3.9,
    hasGrass: false, lake: [190, 60], deck: { farZ: -5.05, halfWidth: 19, wings: [[-19, -7.6, -4.9], [7.6, 19, -4.9]], rise: [-3.05, 0.16, 0.5] },
    toneMapping: "aces", exposure: 1.08,
    sunDirection: [-0.42, 0.6, 0.52], sunColour: "#e6f2dc", sunIntensity: 2.3,
    hemisphereSky: "#b9ccc0", hemisphereGround: "#2f4a40", hemisphereIntensity: 1.6,
    zenith: "#1c5f66", horizon: "#4f9c88", hazeColour: "#4a947f", hazeFalloff: 7.0,
    glowColour: "#e8f4e0", glowStrength: 0.05, sunDisc: 0,
    cloudLit: "#74c0a6", cloudShade: "#35786f", cumulus: 0.8, cirrus: 0.5, cloudCoverage: 0.6,
    fogColour: "#7fb0a0", fogDensity: 0.0105, landmarkHaze: 0.55,
    rainCloudLit: "#7e9087", rainCloudShade: "#2b3834", rainFog: "#61766a",
    grassLow: "#3a423c", grassHigh: "#6a7468", grassDry: "#8a8a78",
    dirtLow: "#33332c", dirtHigh: "#5a5a4e", mudLow: "#20241f", mudHigh: "#3a4038",
    rockLow: "#4a524c", rockHigh: "#8a958c", moss: "#4a6a4a", litter: ["#5a4a3a", "#6a5a4a", "#3a3a34"],
    dirtAmount: 0.4, pondDepth: 6.0, hillHeight: 0, bumpHeight: 0.05,
    tuftBase: "#33402f", tuftTip: "#7a8a66", reedBase: "#33402f", reedTip: "#7a8a66", reedHead: "#4a4a3a",
    shoreColour: "#1f3a33",
  },
  water: {
    deep: "#07171c", shallow: "#0d2f36", bottom: "#1a2a26", bottomAmount: 0.1, foam: "#a4c8c0",
    // The sky the sea mirrors and the way to its glint (build() hands them on).
    glint: 0.4, sunDirection: [0.4, 0.42, -0.8], zenith: "#0d2426", horizon: "#1f4644",
    shoreHeight: 9, shoreAmount: 0.16,
    swell: [[0.8, 0.6, 13.0, 0.1], [0.35, 0.95, 6.4, 0.034], [-0.5, 0.85, 3.1, 0.011]],
    chop: 0.022, clarity: 1.2, foamAmount: 1, shoreWave: [4.4, 0.046, 0.5, 3.6],
    // The edge you stand on is a straight drop (scene-wall.js).
    wall: { line: [[-13, -4.93], [13, -4.93]], top: 0.16 },
    glowColour: "#000000", glowAmount: 0, sheenColour: "#4a8a76", sheenAmount: 0.02,
    scumColour: "#5d9080", scumAmount: 0, arcColour: "#ffffff", arcAmount: 0,
  },
  post: {
    bloomStrength: 0.5, bloomThreshold: 0.9,
    shaftStrength: 0.12, shaftColour: "#e8f4e0", skyFrom: 0.55, skyTo: 1.05,
    warmth: [0.98, 1.02, 0.98], shadowTint: [0.0, 0.004, 0.003],
    saturation: 1.02, contrast: 1.03, vignette: 0.3, sharpness: 0.35,
  },
  ambience: {
    layers: [
      { rate: 1.0, cutoff: 3000, gain: 0.36, pan: 0, offset: 0 },
      { rate: 0.78, cutoff: 520, gain: 0.24, pan: 0.2, offset: 0.5 },
    ],
    echo: null,
    drips: null,
    bubbles: null,
    wave: { rate: 0.9, cutoff: 4600, level: 1.25 },
    rainShelf: 0,
  },
};
