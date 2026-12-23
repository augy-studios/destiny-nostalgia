// Fishing: how the Miasma looks and sounds (see ponds/looks.js). Savathûn's
// Throne World: a dim swamp lake in brown-green mist, under a white-green glow.

import { RAFT_WALL } from "./raft-edge.js";

export const throneWorldLook = {
  scene: {
    seed: 37, cameraPitch: -0.12, fishBankZ: -3.6, hasGrass: false,
    lake: [104, 50],
    // The raft of fishing-set.js, afloat over the bank.
    deck: { isAfloat: true, farZ: -4.5, halfWidth: 12, clearFarZ: -10, clearHalfWidth: 13 },
    toneMapping: "neutral", exposure: 1.05,
    // Where the glow in the cloud is: high, ahead and to the right.
    sunDirection: [0.45, 0.36, -0.82], sunColour: "#f4f6e6", sunIntensity: 3.0,
    hemisphereSky: "#ccd2bc", hemisphereGround: "#4c4c3a", hemisphereIntensity: 1.9,
    zenith: "#434d30", horizon: "#56633f", hazeColour: "#6f704d", hazeFalloff: 8.0,
    glowColour: "#b4d09c", glowStrength: 1.0, sunDisc: 0.0,
    cloudLit: "#7c9166", cloudShade: "#485434", cumulus: 0.12, cirrus: 0.0, cloudCoverage: 0.4,
    fogColour: "#6f704d", fogDensity: 0.0165, landmarkHaze: 0.5,
    rainCloudLit: "#4a5236", rainCloudShade: "#22281a", rainFog: "#3b4229",
    grassLow: "#2f3a14", grassHigh: "#6f702e", grassDry: "#5a5628",
    dirtLow: "#3a3420", dirtHigh: "#5a5236", mudLow: "#22221a", mudHigh: "#40402a",
    rockLow: "#2f2e24", rockHigh: "#6a6650", moss: "#5c6428",
    dirtAmount: 0.15, pondDepth: 2.4, hillHeight: 1.6, bumpHeight: 0.12,
    tuftBase: "#2a3012", tuftTip: "#8a8a40", reedBase: "#2f3618", reedTip: "#6f7a3a", reedHead: "#3a3020",
    shoreColour: "#2a2f18",
  },
  water: {
    deep: "#3a4028", shallow: "#454629", bottom: "#2a2814", bottomAmount: 0.2, foam: "#9fa67c",
    zenith: "#5a6646", horizon: "#4e5132",
    sunColour: "#c9dca0", glowStrength: 0.45, glint: 0.0,
    shoreColour: "#2c3119", shoreHeight: 6, shoreAmount: 0.5,
    swell: [[1.0, 0.1, 5.0, 0.003], [0.3, -0.95, 3.0, 0.002], [-0.6, 0.8, 1.9, 0.0015]],
    chop: 0.003, clarity: 1.8, foamAmount: 0.12, shoreWave: [6.5, 0.016, 0.3, 2.0],
    // The edge you stand on is a straight drop (scene-wall.js).
    wall: RAFT_WALL,
    glowColour: "#000000", glowAmount: 0, sheenColour: "#5c5a36", sheenAmount: 0.4,
    scumColour: "#5d4f22", scumAmount: 0, arcColour: "#ffffff", arcAmount: 0,
  },
  post: {
    bloomStrength: 0.6, bloomThreshold: 0.8,
    shaftStrength: 0.12, shaftColour: "#cfe6a8", skyFrom: 0.4, skyTo: 0.9,
    warmth: [1.0, 1.0, 1.03], shadowTint: [0.0, 0.003, 0.002],
    saturation: 0.86, contrast: 1.1, vignette: 0.34, sharpness: 0.35,
  },
  ambience: {
    layers: [
      { rate: 0.8, cutoff: 1100, gain: 0.33, pan: 0, offset: 0 },
      { rate: 0.72, cutoff: 450, gain: 0.13, pan: 0.15, offset: 0.5 },
    ],
    echo: null,
    drips: null,
    bubbles: { minimumMilliseconds: 4000, maximumMilliseconds: 9000 },
    wave: { rate: 0.85, cutoff: 2200, level: 1.1 },
    rainShelf: 0,
  },
};
