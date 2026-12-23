// Fishing: how the Pouka Pond looks and sounds (see ponds/looks.js).
// The Hall of Heroes in Neomuna: a turquoise garden pond in a lilac room, with one thin
// waterfall out of the wall, under a painted ceiling.
export const neomunaPoukaPondLook = {
  scene: {
    // Looks a little up, for the painted ceiling, so the fish lies further out than elsewhere.
    seed: 47, cameraPitch: 0.05, fishBankZ: -5.85,
    // The rim runs out to a seat on the left, so casts stay to the right of that.
    hasGrass: false, lake: [190, 60], deck: { farZ: -6.5, halfWidth: 17, wings: [[-17, -5.1, -10.4], [6.6, 17, -5.6]], rise: [-6.9, 0.13, 0.4] },
    toneMapping: "aces", exposure: 1.05, castLimits: [-4.4, 5.6],
    sunDirection: [-0.25, 0.72, 0.65], sunColour: "#f2ecf5", sunIntensity: 1.9,
    hemisphereSky: "#cfc6d6", hemisphereGround: "#7c9a96", hemisphereIntensity: 1.6,
    zenith: "#8f8694", horizon: "#9a90a2", hazeColour: "#9a90a2", hazeFalloff: 6.0,
    glowColour: "#efe6f2", glowStrength: 0, sunDisc: 0,
    cloudLit: "#8f8694", cloudShade: "#5c5a62", cumulus: 0, cirrus: 0, cloudCoverage: 0.1,
    fogColour: "#93889b", fogDensity: 0.002, landmarkHaze: 0.3,
    rainCloudLit: "#6e6a78", rainCloudShade: "#3a3844", rainFog: "#6f6c7c",
    grassLow: "#3c4a2a", grassHigh: "#94964a", grassDry: "#a6a852",
    dirtLow: "#5c5364", dirtHigh: "#a79dac", mudLow: "#4c4654", mudHigh: "#807283",
    rockLow: "#5c5a62", rockHigh: "#9f93a3", moss: "#565931", litter: ["#4a3f36", "#5e5140", "#332c30"],
    dirtAmount: 0.8, pondDepth: 2.4, hillHeight: 0, bumpHeight: 0.02,
    tuftBase: "#3c4a2a", tuftTip: "#a6a852", reedBase: "#3c4a2a", reedTip: "#94964a", reedHead: "#7e1532",
    shoreColour: "#8c8291",
  },
  water: {
    deep: "#3f8076", shallow: "#5c988c", bottom: "#6f9c92", bottomAmount: 0.1, foam: "#eef4f4",
    glint: 0.1, shoreHeight: 12, shoreAmount: 0.7,
    swell: [[0.8, 0.6, 4.6, 0.003], [0.35, 0.95, 2.4, 0.002], [-0.5, 0.85, 1.3, 0.0015]],
    chop: 0.008, clarity: 0.4, foamAmount: 0.02, shoreWave: [5.2, 0.006, 0.2, 1.6],
    wall: { line: [[-5.1, -7.2], [-4.4, -6.7], [-3.2, -6.5], [5.2, -6.5], [6.6, -6.3], [7.6, -5.4], [8.6, -4.4], [10.2, -4.1], [12, -4.3]], top: 0.13, strength: 0.42 },
    glowColour: "#000000", glowAmount: 0, sheenColour: "#c8e4e0", sheenAmount: 0.03,
    scumColour: "#4a5a30", scumAmount: 0, arcColour: "#ffffff", arcAmount: 0,
  },
  post: {
    bloomStrength: 0.7, bloomThreshold: 0.86,
    shaftStrength: 0, shaftColour: "#e6dcec", skyFrom: 0.8, skyTo: 1.1,
    warmth: [1.0, 1.0, 1.0], shadowTint: [0.003, 0.002, 0.006],
    saturation: 1.06, contrast: 1.05, vignette: 0.56, sharpness: 0.4,
  },
  ambience: {
    layers: [
      { rate: 1.0, cutoff: 2400, gain: 0.26, pan: 0, offset: 0 },
      { rate: 0.5, cutoff: 360, gain: 0.2, pan: 0.2, offset: 0.5 },
    ],
    echo: { delaySeconds: 0.24, feedback: 0.28, cutoff: 2000, wet: 0.24 },
    drips: { minimumMilliseconds: 5000, maximumMilliseconds: 13000 },
    bubbles: null,
    wave: { rate: 1.1, cutoff: 3000, level: 0.4 },
    rainShelf: -10,
  },
};
