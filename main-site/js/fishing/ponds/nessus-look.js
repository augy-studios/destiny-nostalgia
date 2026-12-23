// Fishing: how the Cistern looks and sounds (see ponds/looks.js). Nessus: a
// lake of lilac-grey Vex milk under a colossal pale tower and an emerald sky.

import { RAFT_WALL } from "./raft-edge.js";

export const nessusLook = {
  scene: {
    // Looks up a little more than elsewhere, for the tower.
    seed: 23, cameraPitch: -0.12, fishBankZ: -3.6, hasGrass: false, stars: 0.5,
    lake: [104, 50],
    // The raft of fishing-set.js, afloat over the bank.
    deck: { isAfloat: true, farZ: -4.5, halfWidth: 12, clearFarZ: -10, clearHalfWidth: 13 },
    toneMapping: "neutral", exposure: 1.0,
    sunDirection: [-0.58, 0.74, 0.34], sunColour: "#e8fff4", sunIntensity: 2.9,
    hemisphereSky: "#d2f0e2", hemisphereGround: "#8f9c98", hemisphereIntensity: 1.5,
    zenith: "#007a3c", horizon: "#58c795", hazeColour: "#8fd8b6", hazeFalloff: 7.5,
    glowColour: "#f0fff8", glowStrength: 0.55, sunDisc: 0.0,
    cloudLit: "#eafff6", cloudShade: "#6fc7a6", cumulus: 0.4, cirrus: 0.05, cloudCoverage: 0.2,
    fogColour: "#8fcfb2", fogDensity: 0.0085, landmarkHaze: 0.5,
    // Its storms are electric, not thunderclouds: the sky stays mint, and a
    // strike lights it mint-white.
    rainCloudLit: "#8fc4b0", rainCloudShade: "#3d7565", rainFog: "#5fa891", stormGreyness: 0.35, flashColour: [0.72, 1.0, 0.88],
    grassLow: "#3a0c12", grassHigh: "#9c2c30", grassDry: "#c8643a",
    dirtLow: "#5a4636", dirtHigh: "#8f7a62", mudLow: "#3a3228", mudHigh: "#5d5040",
    rockLow: "#8c9a90", rockHigh: "#d4dbd2", moss: "#a84a2c", litter: ["#d9703a", "#b8452c", "#e08a3a"],
    dirtAmount: 0.15, pondDepth: 3.2, hillHeight: 1.6, bumpHeight: 0.12,
    tuftBase: "#3a0c10", tuftTip: "#c8462c", reedBase: "#6f9a86", reedTip: "#c8462c", reedHead: "#c8462c",
    foliage: ["#c8462c", "#e0703a", "#8a2a22", "#d9703a"],
    shoreColour: "#3f6e62",
  },
  water: {
    deep: "#8b979f", shallow: "#a9b4bb", bottom: "#aab2b8", bottomAmount: 0.45, foam: "#effff8",
    zenith: "#83968f", horizon: "#9cafa9",
    sunDirection: [-0.58, 0.74, 0.34], sunColour: "#e8fff4", glowStrength: 0.55, glint: 1.0,
    shoreColour: "#8fa89c", shoreHeight: 5, shoreAmount: 0.22,
    swell: [[1.0, 0.2, 3.4, 0.008], [0.4, -0.9, 2.2, 0.006], [-0.5, 0.85, 1.4, 0.004]],
    chop: 0.009, clarity: 0.45, foamAmount: 0.9, shoreWave: [5.8, 0.036, 0.46, 3.0],
    // The edge you stand on is a straight drop (scene-wall.js).
    wall: RAFT_WALL,
    glowColour: "#c8cfdc", glowAmount: 0.16, sheenColour: "#eef2f6", sheenAmount: 0.18,
    scumColour: "#3a4020", scumAmount: 0, arcColour: "#e6fffa", arcAmount: 0.42,
  },
  post: {
    bloomStrength: 1.2, bloomThreshold: 0.8,
    shaftStrength: 0.2, shaftColour: "#d8fff0", skyFrom: 0.5, skyTo: 1.1,
    warmth: [1.02, 1.0, 1.0], shadowTint: [0.0, 0.003, 0.004],
    saturation: 1.05, contrast: 1.09, vignette: 0.24, sharpness: 0.35,
  },
  ambience: {
    layers: [
      { rate: 0.88, cutoff: 1800, gain: 0.27, pan: 0, offset: 0 },
      { rate: 0.8, cutoff: 600, gain: 0.12, pan: -0.2, offset: 0.5 },
    ],
    echo: { delaySeconds: 0.19, feedback: 0.28, cutoff: 1500, wet: 0.25 },
    drips: { minimumMilliseconds: 3000, maximumMilliseconds: 8000 },
    bubbles: null,
    wave: { rate: 0.94, cutoff: 3600, level: 0.9 },
    rainShelf: 0,
  },
};
