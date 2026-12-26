// Fishing: how Midtown looks and sounds (see ponds/looks.js).
// The Last City: a dark, glassy canal between pale walls, under a lilac evening sky.
export const midtownLook = {
  scene: {
    // Looks a little down, so that a landed fish is clear of the buttons.
    seed: 53, cameraPitch: -0.1, fishBankZ: -3.55,
    hasGrass: false, lake: [190, 60], deck: { farZ: -5.05, halfWidth: 19, wings: [[-19, -7.6, -4.9], [7.6, 19, -4.9]], rise: [-3.05, 0.16, 0.5] },
    toneMapping: "aces", exposure: 1.05, castLimits: [-7.4, 7.6],
    sunDirection: [0.8, 0.55, -0.1], sunColour: "#fff1dc", sunIntensity: 2.1,
    hemisphereSky: "#b4c2e0", hemisphereGround: "#7c84a4", hemisphereIntensity: 1.6,
    zenith: "#20253c", horizon: "#3a4260", hazeColour: "#4a5478", hazeFalloff: 7.0,
    glowColour: "#f2dcc8", glowStrength: 0.1, sunDisc: 0,
    cloudLit: "#c8d2d4", cloudShade: "#8a94aa", cumulus: 0, cirrus: 0, cloudCoverage: 0.1,
    fogColour: "#93a4c4", fogDensity: 0.001, landmarkHaze: 0.3,
    rainCloudLit: "#7d889e", rainCloudShade: "#3a4258", rainFog: "#7d8aa6",
    grassLow: "#4a4526", grassHigh: "#8f8440", grassDry: "#b09c56",
    dirtLow: "#5c5648", dirtHigh: "#8c8474", mudLow: "#4c4a4e", mudHigh: "#7c7a80",
    rockLow: "#8a8fa6", rockHigh: "#dcdde6", moss: "#7c7a3c", litter: ["#d8dae2", "#a8acbc", "#8b8ea4"],
    dirtAmount: 0.4, pondDepth: 4.0, hillHeight: 0, bumpHeight: 0.05,
    tuftBase: "#4a4526", tuftTip: "#a39448", reedBase: "#4a4526", reedTip: "#a39448", reedHead: "#7c6a48",
    shoreColour: "#3c4a74",
  },
  water: {
    deep: "#1a2036", shallow: "#262e4a", bottom: "#343a52", bottomAmount: 0.15, foam: "#ccd2e0",
    glint: 0.25, shoreHeight: 24, shoreAmount: 0.7,
    swell: [[0.8, 0.6, 5.0, 0.006], [0.35, 0.95, 2.9, 0.004], [-0.5, 0.85, 1.6, 0.002]],
    chop: 0.01, clarity: 0.3, foamAmount: 0.05, shoreWave: [4.6, 0.014, 0.35, 2.6],
    // The edge you stand on is a straight drop (scene-wall.js).
    wall: { line: [[-13, -4.93], [13, -4.93]], top: 0.16 },
    glowColour: "#000000", glowAmount: 0, sheenColour: "#8c6a70", sheenAmount: 0.06,
    scumColour: "#4c5a3c", scumAmount: 0, arcColour: "#ffffff", arcAmount: 0,
  },
  post: {
    bloomStrength: 0.45, bloomThreshold: 0.92,
    shaftStrength: 0.14, shaftColour: "#ffe9d2", skyFrom: 0.6, skyTo: 1.05,
    warmth: [1.0, 1.0, 1.01], shadowTint: [0.002, 0.002, 0.01],
    saturation: 1.04, contrast: 1.05, vignette: 0.34, sharpness: 0.4,
  },
  ambience: {
    layers: [
      { rate: 0.78, cutoff: 1300, gain: 0.24, pan: 0, offset: 0 },
      { rate: 0.4, cutoff: 260, gain: 0.3, pan: 0.2, offset: 0.5 },
    ],
    echo: null,
    drips: null,
    bubbles: null,
    wave: { rate: 0.9, cutoff: 3400, level: 0.75 },
    rainShelf: 0,
  },
};
