// Everybody in Solve the Riddle's rooms: the Truthspeaker (a Grim, one of the bat-like Dread),
// the Lens Bearers (Subjugators), the Tormentor with his scythe, and your friends. The
// Truthspeaker follows a busy screenshot of the fight; there is no picture of the others from this
// encounter, so they are built from what these foes generally look like.
//
// Every figure stands at 0, 0, 0 and looks towards +z.

const DARK = [0.8, 0.76, 0.88, 0];
const BONE = [1.15, 1.1, 1.15, 0];

// Calls build once for the left and once for the right, with -1 and 1.
function both(build) {
  build(-1);
  build(1);
}

// A bent line of limbs through all points, getting thinner from `start` to `end`.
function bentLimb(mason, surface, points, start, end, options) {
  for (let index = 1; index < points.length; index += 1) {
    const before = start + (end - start) * ((index - 1) / (points.length - 1));
    const now = start + (end - start) * (index / (points.length - 1));
    mason.limb(surface, points[index - 1], points[index], before, now, options);
  }
}

// A crack of light over a body: a thin line that jumps from side to side.
function crack(mason, points, thick, tint) {
  bentLimb(mason, "lamp", points, thick, thick * 0.3, { segments: 4, tint });
}

// A curved plate of armour, like a piece cut out of a bowl. `middle` is the bowl's middle, `radii`
// its three half sizes, and `way` and `tilt` are how far round and how high the plate sits.
function curvedPlate(mason, middle, radii, { way, wide, tilt, tall }, tint) {
  mason.patch("metal", 6, 4, (u, v) => {
    const round = way + (u - 0.5) * wide;
    // The lower edge comes to a point.
    const high = tilt + (v - 0.5) * tall - (1 - v) * 0.22 * (1 - Math.abs(u * 2 - 1));
    return [middle[0] + Math.sin(round) * Math.cos(high) * radii[0], middle[1] + Math.sin(high) * radii[1], middle[2] + Math.cos(round) * Math.cos(high) * radii[2]];
  }, (u, v) => {
    // Paler along the lower edge, where it is worn.
    const wear = 0.75 + (1 - v) ** 4 * 0.9;
    return [tint[0] * wear, tint[1] * wear, tint[2] * wear, 0];
  });
}

// A blade bent like a sickle: `pointAt(way)` is its back edge from 0 to 1, `outAt(way)` the
// direction of its sharp side and `width` how wide it is at its widest.
function bentBlade(mason, pointAt, outAt, width, { tint, edge }) {
  function placeAt(u, v) {
    const spot = pointAt(u);
    const out = outAt(u);
    const wide = width * Math.sin(Math.min(u * 1.9 + 0.35, 1.5708)) * Math.sqrt(Math.max(1.015 - u, 0.004)) * v;
    return [spot[0] + out[0] * wide, spot[1] + out[1] * wide, spot[2] + Math.sin(v * Math.PI) * 0.03];
  }
  mason.patch("metal", 14, 2, placeAt, (u, v) => {
    const shine = 0.7 + v * 1.1;
    return [tint[0] * shine, tint[1] * shine, tint[2] * shine, 0];
  });
  const line = [];
  for (let step = 0; step <= 12; step += 1) {
    line.push(placeAt(step / 12, 1));
  }
  bentLimb(mason, "lamp", line, 0.012, 0.007, { segments: 4, tint: edge });
}

// The Grim, all of golden light in the pictures: wings that arch like a torn umbrella over
// several thin ribs, a small swept head and a body that tapers to a tail. His middle hangs at
// 0, 0, 0.
function buildSpeaker(mason) {
  const ribs = 6;
  const bone = [2.6, 1.7, 0.7, 1.5];
  // A spot of a wing: `u` goes from its upper rib to its lowest one, `v` from the back outwards.
  function wingAt(side, u, v) {
    const angle = 0.62 - u * 1.75;
    const between = Math.abs(Math.sin(u * (ribs - 1) * Math.PI));
    const long = (1.62 - u * 0.62) * (1 - 0.17 * between);
    const out = v * long;
    const droop = v * v * (0.85 - u * 0.4);
    return [
      side * (0.1 + Math.cos(angle) * out),
      0.36 + Math.sin(angle) * out + Math.sin(v * 2.4) * 0.36 - droop,
      -0.16 + Math.sin(v * 2.6) * -0.2 + v * v * 0.42 - between * v * 0.13,
    ];
  }
  both((side) => {
    mason.patch("skin", 30, 7, (u, v) => {
      return wingAt(side, u, v);
    }, (u, v) => {
      // Light runs through the skin in folds, and gathers at the ribs and the torn edge.
      const near = 1 - Math.abs(Math.sin(u * (ribs - 1) * Math.PI));
      const fold = 0.5 + 0.5 * Math.sin(u * 47 + v * 5 + Math.sin(v * 9) * 1.5);
      const light = 0.12 + near * near * 0.5 + fold * fold * 0.35 + v ** 5 * 0.5;
      return [1.5 * light + 0.16, 0.86 * light + 0.07, 0.26 * light + 0.03, 0.4 + light * 1.5];
    });
    for (let rib = 0; rib < ribs; rib += 1) {
      const line = [];
      for (let step = 0; step <= 6; step += 1) {
        line.push(wingAt(side, rib / (ribs - 1), step / 6 * 1.05));
      }
      bentLimb(mason, "skin", line, 0.042 - rib * 0.003, 0.009, { segments: 5, tint: bone });
    }
    // Small arms folded in front, and the crest.
    bentLimb(mason, "skin", [[side * 0.13, 0.4, 0.08], [side * 0.3, 0.16, 0.2], [side * 0.12, 0.02, 0.36]], 0.045, 0.018, { segments: 6, tint: bone });
    bentLimb(mason, "skin", [[side * 0.05, 0.78, 0.04], [side * 0.16, 0.8, -0.14], [side * 0.22, 0.88, -0.36]], 0.045, 0.008, { segments: 6, tint: bone });
    for (let rib = 0; rib < 5; rib += 1) {
      const up = 0.36 - rib * 0.13;
      const wide = 0.17 - rib * 0.02;
      bentLimb(mason, "skin", [[side * 0.02, up - 0.05, wide * 1.05], [side * wide * 0.8, up, wide * 0.75], [side * wide, up + 0.05, -0.02]], 0.017, 0.011, { segments: 5, tint: [3.2, 2.1, 0.9, 2] });
    }
    mason.block("lamp", { at: [side * 0.045, 0.72, 0.28], size: [0.05, 0.025, 0.03], tint: [1, 0.8, 0.45, 5] });
  });
  bentLimb(mason, "skin", [[0, 0.74, 0.1], [0, 0.56, 0], [0, 0.4, 0]], 0.06, 0.1, { segments: 8, tint: bone });
  bentLimb(mason, "skin", [[0, 0.46, 0], [0, 0.05, 0.04], [0.02, -0.34, 0], [0.09, -0.68, -0.08], [0.06, -0.98, -0.04], [-0.05, -1.2, 0.1], [-0.18, -1.34, 0.2]], 0.15, 0.004, { segments: 9, tint: [1.5, 0.95, 0.4, 0.8] });
  mason.limb("skin", [0, 0.68, 0.2], [0, 0.86, -0.04], 0.095, 0.1, { segments: 9, tint: bone });
  bentLimb(mason, "skin", [[0, 0.86, -0.02], [0, 0.98, -0.2], [0, 1.04, -0.5]], 0.085, 0.008, { segments: 7, tint: bone });
}

// A Subjugator: very tall and slim, with long limbs, armour in layers that overlap like scales,
// a smooth swept head and a glaive with a curved blade.
function buildBearer(mason) {
  const plate = [3.8, 3.4, 4.1, 0];
  const long = { segments: 9, tint: DARK };
  both((side) => {
    bentLimb(mason, "skin", [[side * 0.14, 1.56, 0], [side * 0.27, 0.98, 0.2], [side * 0.25, 0.5, 0], [side * 0.24, 0.12, 0.02]], 0.13, 0.05, long);
    curvedPlate(mason, [side * 0.21, 1.2, 0.1], [0.15, 0.4, 0.17], { way: side * 0.4, wide: 2.6, tilt: 0.2, tall: 1.6 }, plate);
    curvedPlate(mason, [side * 0.25, 0.52, 0.02], [0.1, 0.42, 0.13], { way: side * 0.2, wide: 2.8, tilt: 0.1, tall: 1.9 }, plate);
    mason.block("metal", { at: [side * 0.25, 0, 0.1], size: [0.14, 0.13, 0.42], top: [0.7, 0.45], tint: plate });
    // Three layers on each shoulder, the upper ones wider.
    for (let layer = 0; layer < 3; layer += 1) {
      curvedPlate(mason, [side * (0.34 + layer * 0.05), 2.2 - layer * 0.13, 0], [0.27 - layer * 0.02, 0.23, 0.25 - layer * 0.02], { way: side * 1.35, wide: 3, tilt: 0.62, tall: 1.3 }, plate);
    }
    // Plates that hang from the hip.
    for (let layer = 0; layer < 2; layer += 1) {
      curvedPlate(mason, [side * 0.04, 1.5 - layer * 0.24, 0], [0.3 + layer * 0.03, 0.34, 0.24 + layer * 0.02], { way: side * 1.1, wide: 1.5, tilt: -0.25, tall: 1.2 }, plate);
    }
    mason.block("lamp", { at: [side * 0.055, 2.66, 0.24], size: [0.055, 0.022, 0.02], tint: [0.65, 0.9, 1, 4] });
  });
  bentLimb(mason, "skin", [[0, 1.5, 0], [0, 1.86, -0.03], [0, 2.26, 0.02]], 0.15, 0.24, { segments: 11, tint: DARK });
  for (let layer = 0; layer < 4; layer += 1) {
    curvedPlate(mason, [0, 1.66 + layer * 0.16, 0], [0.21 + layer * 0.035, 0.26, 0.2 + layer * 0.03], { way: 0, wide: 2.5, tilt: 0.1, tall: 1 }, plate);
  }
  bentLimb(mason, "skin", [[0, 2.28, 0.02], [0, 2.46, 0.08], [0, 2.6, 0.12]], 0.09, 0.08, long);
  // The head: a long smooth hood that sweeps back and up.
  mason.limb("skin", [0, 2.6, 0.16], [0, 2.8, 0.02], 0.1, 0.125, { segments: 10, tint: BONE });
  bentLimb(mason, "skin", [[0, 2.82, 0], [0, 3.0, -0.12], [0, 3.14, -0.34]], 0.12, 0.02, { segments: 9, tint: BONE });
  curvedPlate(mason, [0, 2.78, 0.02], [0.15, 0.24, 0.17], { way: 0, wide: 2.2, tilt: 0.55, tall: 0.9 }, plate);
  // Cloth between the legs, in folds.
  for (const z of [0.16, -0.16]) {
    mason.patch("skin", 9, 5, (u, v) => {
      const across = u * 2 - 1;
      return [across * (0.13 + (1 - v) * 0.06), 0.42 + v * 1.12 + Math.abs(across) * 0.12 * (1 - v), z * (1 + (1 - v) * 0.7) + Math.sin(u * 14) * 0.02];
    }, () => {
      return [0.62, 0.32, 0.46, 0];
    });
  }
  // The spare lens on his chest: a small disc of gold glass.
  mason.lathe("gold", [[0.1, 0], [0.13, 0.025], [0.1, 0.05]], { segments: 18, at: [0, 1.96, 0.33] });
  mason.limb("lamp", [0, 1.97, 0.36], [0, 2.0, 0.36], 0.07, 0.07, { segments: 10, tint: [1, 0.62, 0.2, 1.4] });
  // Long arms and the glaive, which stands beside him.
  bentLimb(mason, "skin", [[-0.42, 2.18, 0], [-0.66, 1.72, 0.12], [-0.64, 1.64, 0.56]], 0.08, 0.045, long);
  bentLimb(mason, "skin", [[0.42, 2.18, 0], [0.64, 1.68, 0.02], [0.52, 1.24, 0.24]], 0.08, 0.04, long);
  both((side) => {
    curvedPlate(mason, [side * 0.56, 1.84, 0.06], [0.11, 0.24, 0.12], { way: side * 1.2, wide: 3, tilt: 0, tall: 1.8 }, plate);
  });
  mason.limb("metal", [-0.68, 0.06, 0.62], [-0.64, 2.6, 0.54], 0.028, 0.03, { segments: 7, tint: [2.4, 2.2, 2.4, 0] });
  bentBlade(mason, (way) => {
    return [-0.62 - Math.sin(way * 1.7) * 0.16 + way * way * 0.36, 2.5 + way * 1.05, 0.54];
  }, (way) => {
    return [-Math.cos(way * 0.9), Math.sin(way * 0.9) * 0.5];
  }, 0.25, { tint: [3.2, 3, 3.6], edge: [0.4, 0.5, 0.7, 0.5] });
  // The smaller blade at its other end.
  bentBlade(mason, (way) => {
    return [-0.68 + way * 0.1, 0.34 - way * 0.32, 0.62];
  }, () => {
    return [-1, 0];
  }, 0.12, { tint: [3.2, 3, 3.6], edge: [0.4, 0.5, 0.7, 0.4] });
}

// The Tormentor: huge, his back bent so far that his head hangs before his chest, shoulders like
// boulders, and cracks of light where his armour has split.
function buildTormentor(mason) {
  const ash = [1.15, 1.12, 1.25, 0];
  const plate = [4.2, 4, 4.5, 0];
  const light = [1, 0.46, 0.18, 1.7];
  both((side) => {
    bentLimb(mason, "skin", [[side * 0.3, 1.5, -0.2], [side * 0.56, 0.92, 0.28], [side * 0.5, 0.5, 0], [side * 0.52, 0.14, 0]], 0.29, 0.12, { segments: 10, tint: ash });
    curvedPlate(mason, [side * 0.48, 1.12, 0.12], [0.3, 0.5, 0.34], { way: side * 0.5, wide: 2.6, tilt: 0.15, tall: 1.5 }, plate);
    curvedPlate(mason, [side * 0.52, 0.5, 0.02], [0.2, 0.42, 0.24], { way: side * 0.2, wide: 2.6, tilt: 0.1, tall: 1.7 }, plate);
    mason.block("metal", { at: [side * 0.52, 0, 0.14], size: [0.32, 0.2, 0.62], top: [0.75, 0.5], tint: plate });
    // The shoulders: domes of plates, one over the other.
    for (let layer = 0; layer < 4; layer += 1) {
      curvedPlate(mason, [side * (0.7 + layer * 0.09), 2.62 - layer * 0.17, 0.02], [0.52 - layer * 0.04, 0.44, 0.54 - layer * 0.04], { way: side * 1.2, wide: 3.7, tilt: 0.66, tall: 1.5 }, plate);
    }
    mason.limb("skin", [side * 0.6, 2.42, 0.04], [side * 0.92, 2.5, 0.04], 0.36, 0.3, { segments: 11, tint: ash });
    crack(mason, [[side * 0.5, 2.62, 0.5], [side * 0.66, 2.7, 0.5], [side * 0.76, 2.58, 0.52], [side * 0.93, 2.62, 0.47], [side * 1.02, 2.45, 0.42]], 0.018, light);
    crack(mason, [[side * 0.76, 2.58, 0.52], [side * 0.74, 2.42, 0.52], [side * 0.84, 2.3, 0.47]], 0.013, light);
    // Spines that lean back out of the shoulders.
    bentLimb(mason, "metal", [[side * 0.6, 2.9, -0.24], [side * 0.8, 3.22, -0.46], [side * 0.82, 3.44, -0.8]], 0.1, 0.01, { segments: 7, tint: plate });
    crack(mason, [[side * 0.06, 2.3, 0.66], [side * 0.18, 2.16, 0.64], [side * 0.15, 2.02, 0.6], [side * 0.3, 1.86, 0.48]], 0.018, light);
    crack(mason, [[side * 0.18, 2.16, 0.64], [side * 0.34, 2.18, 0.57], [side * 0.42, 2.06, 0.48]], 0.013, light);
  });
  // Hips, the belly and the bent back.
  mason.limb("skin", [0, 1.4, -0.2], [0, 1.8, 0], 0.36, 0.42, { segments: 13, tint: ash });
  mason.limb("skin", [0, 1.8, 0], [0, 2.46, 0.2], 0.44, 0.58, { segments: 14, tint: ash });
  mason.limb("skin", [0, 2.34, -0.2], [0, 2.84, 0.06], 0.42, 0.4, { segments: 13, tint: ash });
  for (let layer = 0; layer < 4; layer += 1) {
    curvedPlate(mason, [0, 1.62 + layer * 0.2, 0.02 + layer * 0.05], [0.44 + layer * 0.05, 0.3, 0.42 + layer * 0.045], { way: 0, wide: 2.1, tilt: 0.05, tall: 0.95 }, plate);
    curvedPlate(mason, [0, 2.12 + layer * 0.23, -0.24 + layer * 0.08], [0.5, 0.3, 0.4], { way: Math.PI, wide: 2.4, tilt: 0.3, tall: 1 }, plate);
  }
  crack(mason, [[0, 2.42, 0.72], [-0.06, 2.3, 0.7], [0.05, 2.16, 0.68], [-0.03, 2.0, 0.62], [0.04, 1.82, 0.54]], 0.022, light);
  // The head hangs low in front, a smooth hood without a face.
  bentLimb(mason, "skin", [[0, 2.62, 0.3], [0, 2.7, 0.6], [0, 2.62, 0.78]], 0.24, 0.17, { segments: 10, tint: ash });
  mason.limb("skin", [0, 2.5, 0.88], [0, 2.86, 0.72], 0.15, 0.2, { segments: 12, tint: [0.95, 0.92, 0.95, 0] });
  bentLimb(mason, "skin", [[0, 2.9, 0.7], [0, 3.06, 0.5], [0, 3.1, 0.24]], 0.19, 0.03, { segments: 10, tint: [0.95, 0.92, 0.95, 0] });
  // Torn cloth behind the legs.
  mason.patch("skin", 14, 6, (u, v) => {
    const across = u * 2 - 1;
    const torn = 0.22 * Math.abs(Math.sin(u * 11)) + 0.12 * Math.sin(u * 29);
    return [across * (0.44 + (1 - v) * 0.16), 0.3 + torn * (1 - v) + v * 1.3, -0.4 - (1 - v) * 0.16 + Math.sin(u * 19) * 0.05];
  }, () => {
    return [0.3, 0.27, 0.34, 0];
  });
}

// His arms and the scythe, which swing from the shoulders (0, 2.5, 0).
function buildScythe(mason) {
  const ash = [1.15, 1.12, 1.25, 0];
  const plate = [4.2, 4, 4.5, 0];
  both((side) => {
    curvedPlate(mason, [side * 1.13, -0.56, 0.36], [0.2, 0.34, 0.22], { way: side * 1.1, wide: 3.2, tilt: 0, tall: 1.7 }, plate);
  });
  bentLimb(mason, "skin", [[-0.96, 0, 0], [-1.18, -0.64, 0.4], [-0.62, -0.86, 0.96]], 0.22, 0.1, { segments: 9, tint: ash });
  bentLimb(mason, "skin", [[0.96, 0, 0], [1.14, -0.68, 0.36], [0.5, -0.66, 1]], 0.22, 0.1, { segments: 9, tint: ash });
  bentLimb(mason, "metal", [[-1.7, -1.34, 0.96], [-0.4, -0.86, 1], [0.7, -0.52, 1], [1.62, -0.16, 0.98]], 0.055, 0.06, { segments: 8, tint: [2.4, 2.3, 2.5, 0] });
  // The wide blade: it hangs from the end of the shaft, and stands over his head once raised.
  bentBlade(mason, (way) => {
    const angle = way * 2;
    return [0.62 + Math.cos(angle), -0.16 - Math.sin(angle) * 1.5, 0.98];
  }, (way) => {
    const angle = way * 2;
    return [-Math.cos(angle), Math.sin(angle)];
  }, 0.62, { tint: [3.4, 3.2, 3.8], edge: [0.8, 0.66, 0.9, 1] });
}

// A Guardian of your party, with a cloak, seen mostly from behind.
function buildFriend(mason) {
  const cloth = [0.85, 0.8, 1.25, 0];
  const plate = [3.4, 3.4, 3.9, 0];
  both((side) => {
    mason.limb("skin", [side * 0.12, 0.92, 0], [side * 0.15, 0.48, 0.05], 0.11, 0.08, { segments: 8, tint: DARK });
    mason.limb("metal", [side * 0.15, 0.48, 0.05], [side * 0.16, 0.1, 0], 0.09, 0.07, { segments: 8, tint: plate });
    mason.block("metal", { at: [side * 0.16, 0, 0.05], size: [0.13, 0.12, 0.3], tint: plate });
    mason.block("metal", { at: [side * 0.29, 1.36, 0], size: [0.2, 0.18, 0.24], top: [0.7, 0.8], tint: plate });
    mason.limb("skin", [side * 0.3, 1.38, 0], [side * 0.36, 1.08, 0.06], 0.075, 0.06, { segments: 7, tint: DARK });
    mason.limb("metal", [side * 0.36, 1.08, 0.06], [side * 0.14, 1.06, 0.36], 0.06, 0.045, { segments: 7, tint: plate });
  });
  mason.limb("metal", [0, 0.92, 0], [0, 1.42, 0], 0.18, 0.21, { segments: 10, tint: plate });
  mason.limb("metal", [0, 1.6, 0.02], [0, 1.72, 0.02], 0.12, 0.12, { segments: 10, tint: plate });
  mason.block("lamp", { at: [0, 1.62, 0.12], size: [0.17, 0.05, 0.04], tint: [0.5, 0.9, 1, 1.6] });
  mason.quad("skin", [[-0.24, 1.46, -0.16], [0.24, 1.46, -0.16], [0.34, 0.42, -0.32], [-0.36, 0.36, -0.28]], { size: [0.6, 1.1], tint: cloth, hasEdge: false });
  mason.limb("metal", [-0.16, 1.02, 0.42], [0.2, 1.12, 0.72], 0.045, 0.03, { segments: 7, tint: [2, 2, 2.2, 0] });
}

// Makes everybody once. Returns { speaker, bearer, tormentor, scythe, friends, dispose() }: groups
// to be put into the scene. The scythe hangs in the Tormentor's group.
export function createFigures(THREE, { surfaces, createMason, random }) {
  const pieces = [];

  function build(shape) {
    const mason = createMason(THREE, random);
    shape(mason);
    const made = mason.finish();
    pieces.push(...made);
    return made;
  }

  function groupOf(made) {
    const group = new THREE.Group();
    for (const { surface, geometry } of made) {
      group.add(new THREE.Mesh(geometry, surfaces.get(surface)));
    }
    return group;
  }
  const speaker = groupOf(build(buildSpeaker));
  const bearer = groupOf(build(buildBearer));
  const tormentor = groupOf(build(buildTormentor));
  const scythe = groupOf(build(buildScythe));
  scythe.position.y = 2.5;
  tormentor.add(scythe);
  const friendPieces = build(buildFriend);
  const friends = [groupOf(friendPieces), groupOf(friendPieces)];
  for (const group of [speaker, bearer, tormentor, ...friends]) {
    group.visible = false;
  }
  return {
    speaker,
    bearer,
    tormentor,
    scythe,
    friends,
    dispose() {
      for (const { geometry } of pieces) {
        geometry.dispose();
      }
    },
  };
}
