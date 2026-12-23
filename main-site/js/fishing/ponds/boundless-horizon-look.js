// Fishing: how the Boundless Horizon looks and sounds (see ponds/looks.js).
// The Black Garden: white Vex milk under tall falls, mossy cliffs and pink
// blossom under a dark green sky.
export const boundlessHorizonLook = {
  scene: {
    // Looks nearly level (the pitch in boundless-horizon-parts.js).
    seed: 42, cameraPitch: -0.072, fishBankZ: -3.9, hasGrass: false, lake: [190, 68],
    castLimits: [-5.4, 4.7],
    deck: { farZ: -5.05, halfWidth: 19, wings: [[-19, -7.6, -6], [7.6, 19, -4.9]], rise: [-3.05, 0.16, 0.5] },
    toneMapping: "aces", exposure: 1.15,
    sunDirection: [0.46, 0.62, 0.5], sunColour: "#fff0cc", sunIntensity: 2.9,
    hemisphereSky: "#b4c8b8", hemisphereGround: "#4a4c30", hemisphereIntensity: 1.35,
    zenith: "#0a2426", horizon: "#235448", hazeColour: "#2f7460", hazeFalloff: 7.0,
    glowColour: "#cfe8b0", glowStrength: 0.35, sunDisc: 0,
    cloudLit: "#2f5a50", cloudShade: "#123430", cumulus: 0.3, cirrus: 0.2, cloudCoverage: 0.4,
    fogColour: "#2f6e5c", fogDensity: 0.006, landmarkHaze: 0.5,
    rainCloudLit: "#56756a", rainCloudShade: "#24403a", rainFog: "#3c6353",
    grassLow: "#2c3a14", grassHigh: "#6a842e", grassDry: "#92a044",
    dirtLow: "#2f2a1a", dirtHigh: "#5a5030", mudLow: "#3a3c24", mudHigh: "#6c6a48",
    rockLow: "#383c2c", rockHigh: "#8f8c6c", moss: "#6c862a", litter: ["#e8b8c4", "#d98a9c", "#b8d080"],
    dirtAmount: 0.12, pondDepth: 2.4, hillHeight: 3, bumpHeight: 0.24,
    tuftBase: "#435420", tuftTip: "#a0b848", reedBase: "#2f4a1c", reedTip: "#8fa650", reedHead: "#d8c8b0",
    // The milk mirrors pale mist, not the dark cliffs.
    shoreColour: "#c6d6cf",
  },
  water: {
    deep: "#b4c5c4", shallow: "#dbe6e6", bottom: "#cfd8c8", bottomAmount: 0.3, foam: "#ffffff",
    glint: 0.9, shoreHeight: 70, shoreAmount: 0.75,
    swell: [[1.0, 0.2, 3.4, 0.008], [0.4, -0.9, 2.2, 0.006], [-0.5, 0.85, 1.4, 0.004]],
    chop: 0.009, clarity: 0.6, foamAmount: 0.9, shoreWave: [5.8, 0.036, 0.46, 3.0],
    // The edge you stand on is a straight drop (scene-wall.js).
    wall: { line: [[-13, -4.93], [13, -4.93]], top: 0.16 },
    glowColour: "#d8fff0", glowAmount: 0.1, sheenColour: "#ffffff", sheenAmount: 0.25,
    scumColour: "#3a4020", scumAmount: 0, arcColour: "#e6fffa", arcAmount: 0,
  },
  post: {
    bloomStrength: 1.15, bloomThreshold: 0.82,
    shaftStrength: 0.22, shaftColour: "#d8f0b8", skyFrom: 0.3, skyTo: 0.9,
    warmth: [1.0, 1.02, 0.97], shadowTint: [0.0, 0.004, 0.003],
    saturation: 0.98, contrast: 1.06, vignette: 0.3, sharpness: 0.35,
  },
  ambience: {
    layers: [
      { rate: 0.95, cutoff: 2400, gain: 0.32, pan: 0, offset: 0 },
      { rate: 0.82, cutoff: 700, gain: 0.16, pan: 0.2, offset: 0.5 },
    ],
    echo: { delaySeconds: 0.24, feedback: 0.22, cutoff: 1800, wet: 0.18 },
    drips: null,
    bubbles: null,
    wave: { rate: 0.94, cutoff: 3600, level: 0.9 },
    rainShelf: 0,
  },
};
