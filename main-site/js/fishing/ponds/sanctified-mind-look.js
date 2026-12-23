// Fishing: how the Sanctified Mind's pond looks and sounds (see ponds/looks.js).
// The Black Garden at night: a wide lake of lavender-white Vex milk round a
// floor of pale stone slabs, under a black sky full of small stars.
export const sanctifiedMindLook = {
  scene: {
    seed: 22,
    // Looks only a little down, so that the Mind and the cliffs have the sky above
    // them and a landed fish is clear of the buttons.
    cameraPitch: -0.11, fishBankZ: -3.55,
    // Between the terraces.
    castLimits: [-6.2, 7.8],
    hasGrass: false, lake: [104, 74], stars: 1,
    toneMapping: "aces", exposure: 1.1,
    // The key light is behind you and to your left, cool and dim.
    sunDirection: [-0.62, 0.5, 0.6], sunColour: "#cfeaf0", sunIntensity: 2.5,
    hemisphereSky: "#7fa6b0", hemisphereGround: "#5f6f86", hemisphereIntensity: 0.95,
    zenith: "#05090b", horizon: "#234242", hazeColour: "#3f6768", hazeFalloff: 6.5,
    glowColour: "#6f9aa0", glowStrength: 0.0, sunDisc: 0,
    cloudLit: "#17302f", cloudShade: "#081213", cumulus: 0.1, cirrus: 0.05, cloudCoverage: 0.2,
    fogColour: "#29474a", fogDensity: 0.0085, landmarkHaze: 0.5,
    // Its storms are electric: the sky stays dark, and a strike lights it from
    // the machines, blue-white.
    rainCloudLit: "#1d3536", rainCloudShade: "#0a1617", rainFog: "#2a4448", stormGreyness: 0.4, flashColour: [0.36, 0.5, 0.58],
    grassLow: "#23431f", grassHigh: "#5c7f38", grassDry: "#7f9448",
    dirtLow: "#33463f", dirtHigh: "#6b8480", mudLow: "#3c4f50", mudHigh: "#66807f",
    rockLow: "#2c3b36", rockHigh: "#7f958c", moss: "#5f8a34", litter: ["#5f7f7c", "#7fa09c", "#3f5a50"],
    dirtAmount: 0.2, pondDepth: 2.8, hillHeight: 0, bumpHeight: 0,
    tuftBase: "#5a7a34", tuftTip: "#d3e070", reedBase: "#2f4d22", reedTip: "#a3b84e", reedHead: "#5a5a3a",
    shoreColour: "#16302e",
  },
  water: {
    // The sky the milk mirrors: brighter than the real one, so that the far
    // milk stays pale.
    zenith: "#16262e", horizon: "#66808e",
    deep: "#3f5c6e", shallow: "#7f96a8", bottom: "#93a5b2", bottomAmount: 0.25, foam: "#f3f2ff",
    glint: 0.16, shoreHeight: 12, shoreAmount: 0.6,
    swell: [[1.0, 0.2, 3.8, 0.009], [0.4, -0.9, 2.4, 0.006], [-0.5, 0.85, 1.5, 0.004]],
    chop: 0.009, clarity: 0.5, foamAmount: 0.6, shoreWave: [6.0, 0.034, 0.46, 3.0],
    glowColour: "#b9b8f0", glowAmount: 0.12, sheenColour: "#ccdae6", sheenAmount: 0.75,
    scumColour: "#4a697e", scumAmount: 0, arcColour: "#eef0ff", arcAmount: 0.13,
  },
  post: {
    bloomStrength: 1.2, bloomThreshold: 0.8,
    shaftStrength: 0, shaftColour: "#cfe4f0", skyFrom: 0.5, skyTo: 1.1,
    warmth: [0.98, 1.0, 1.02], shadowTint: [0.0, 0.003, 0.004],
    saturation: 1.06, contrast: 1.12, vignette: 0.36, sharpness: 0.35,
  },
  ambience: {
    layers: [
      { rate: 0.82, cutoff: 1500, gain: 0.3, pan: 0, offset: 0 },
      { rate: 0.66, cutoff: 380, gain: 0.18, pan: -0.2, offset: 0.5 },
    ],
    echo: { delaySeconds: 0.38, feedback: 0.26, cutoff: 1500, wet: 0.2 },
    drips: null,
    bubbles: null,
    wave: { rate: 0.88, cutoff: 3000, level: 0.9 },
    rainShelf: 0,
  },
};
