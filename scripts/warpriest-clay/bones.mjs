// Warpriest: the bones he wears, each modelled as one body in clay (see clay.mjs for the tools and
// main-site/js/play/warpriest-scene-boss.js for how he is put together).
//
// Every part is made for his left side, in the space of the joint it hangs on: +x is his left, +y up, +z ahead.
// makeBones(quality, noise) gives { head, tusks, breast, shoulder, thigh, knee, shin, boot, forearm, vertebra }, functions
// that each model one of them.

import { ARMOUR_CELLS } from "../../main-site/js/play/warpriest-scene-armour.js";
import { ball, block, bow, joined, mirrored, mould, outlineDistance, rod, slab, softMost, wedge, within, without } from "./clay.mjs";
import { clamp, smoothStep } from "../../main-site/js/play/warpriest-scene-paint.js";

// Outlines as seen from the front, only their left halves where both halves are alike.
const BREAST = [[0, -0.09], [0.13, -0.05], [0.26, 0.06], [0.35, 0.2], [0.41, 0.3], [0.31, 0.225], [0.21, 0.31], [0.1, 0.19], [0, 0.25], [-0.1, 0.19], [-0.21, 0.31], [-0.31, 0.225], [-0.41, 0.3], [-0.35, 0.2], [-0.26, 0.06], [-0.13, -0.05]];
const BREAST_KEELS = [[0, -0.07, 0, 0.25], [0.05, -0.02, 0.21, 0.31], [0.17, 0.04, 0.41, 0.3]];
const UNDER_BREAST = [[0, -0.17], [0.15, -0.16], [0.27, -0.04], [0.33, 0.14], [0.2, 0.2], [-0.2, 0.2], [-0.33, 0.14], [-0.27, -0.04], [-0.15, -0.16]];
const THIGH = [[0.0, -0.44], [0.13, -0.35], [0.2, -0.17], [0.175, 0.01], [0.09, 0.17], [0.0, 0.27], [-0.09, 0.15], [-0.15, -0.05], [-0.12, -0.33]];
const KNEE = [[-0.03, -0.17], [0.09, -0.14], [0.135, -0.03], [0.1, 0.07], [0.02, 0.13], [-0.075, 0.24], [-0.13, 0.08], [-0.12, -0.08]];
const FOREARM = [[-0.05, -0.34], [0.06, -0.33], [0.14, -0.14], [0.18, 0.06], [0.17, 0.33], [0.07, 0.19], [-0.05, 0.09], [-0.11, -0.1]];

// How far a place is from the line between two others, on a sheet.
function nearLine(x, y, line) {
  const [startX, startY, endX, endY] = line;
  const wide = endX - startX;
  const tall = endY - startY;
  const share = clamp(((x - startX) * wide + (y - startY) * tall) / (wide * wide + tall * tall), 0, 1);
  return Math.hypot(x - startX - wide * share, y - startY - tall * share);
}

export function makeBones(quality, noise) {
  const cells = ARMOUR_CELLS;

  // How wide the cells of the net are and how many faces are kept: `cell` and `faces` are for a middling device.
  function finely(cell, faces) {
    if (quality === "high") {
      return { cell: cell * 0.78, faces: faces * 2 };
    }
    if (quality === "low") {
      return { cell: cell * 1.3, faces: Math.round(faces * 0.28) };
    }
    return { cell, faces: Math.round(faces * 0.78) };
  }

  // Bone is never quite smooth: metres its skin swells and sinks, in lumps about `size` across.
  function lumpy(amount, size) {
    return (x, y, z) => {
      return (noise.cloud(x / size + (z / size) * 0.7 + 40, y / size + (z / size) * 0.5 + 60) - 0.5) * 2 * amount;
    };
  }

  // Makes one bone inside a box. `picture` is the part of the armour picture it shows, `front` another for its front.
  function bone(form, low, high, cell, faces, picture, options = {}) {
    let front = null;
    if (options.front !== undefined) {
      front = options.front;
    }
    return mould(form, Object.assign({ low, high, push: lumpy(0.005, 0.11), picture: { low, high, cell: picture, front } }, finely(cell, faces), options));
  }

  // His skull: one compact hammer of bone. Its face is short and blunt, like the end of an anvil, stands up into a point and
  // ends in a brow over his open mouth. A smooth cap lies over the back of it, with a corner hanging down on each side, and
  // folds of old bone are packed behind that at his temples.
  function head() {
    const prow = wedge([
      [[0.05, 0.3, 0.365], [0.6, -0.13, 0.79]], [[0, 0.3, 0.352], [0, -0.17, 1]], [[0.24, 0.12, 0], [1, 0.42, 0.12]], [[0, 0.375, 0.1], [0.75, 1, 0.02]], [[0, 0.3, -0.16], [0, 0.3, -1]], [[0, 0.085, 0.3], [-0.28, -1, 0.1]],
    ], 0.03);
    // How high the lower edge of the cap is, from the point backwards.
    function capEdge(z) {
      if (z > 0.05) {
        return 0.165 + (z - 0.05) * 0.6;
      }
      return 0.165 + Math.min(1, (0.05 - z) / 0.07) * 0.09 + Math.max(0, -0.02 - z) * 0.3;
    }
    const tip = rod([0, 0.3, 0.25], [0, 0.455, 0.365], 0.115, 0.012);
    const crown = rod([0, 0.34, -0.06], [0, 0.41, -0.25], 0.06, 0.016);
    function cap(x, y, z) {
      const over = Math.min(prow(x, y, z), tip(x, y, z) + 0.004) - 0.018;
      return softMost(over, (capEdge(z) - y) * 0.84, 0.008);
    }
    const folds = joined(0.01,
      bow([[0.13, 0.27, 0.0, 0.045], [0.222, 0.19, 0.005, 0.066], [0.268, 0.09, 0.03, 0.07], [0.225, 0.0, 0.055, 0.04]], 0.03),
      bow([[0.1, 0.31, -0.1, 0.05], [0.212, 0.22, -0.115, 0.072], [0.265, 0.1, -0.1, 0.08], [0.21, 0.0, -0.06, 0.05]], 0.03),
      bow([[0.06, 0.32, -0.19, 0.05], [0.16, 0.23, -0.225, 0.08], [0.2, 0.13, -0.215, 0.085], [0.14, 0.0, -0.17, 0.055]], 0.03),
      bow([[0.0, 0.33, -0.24, 0.06], [0.05, 0.2, -0.29, 0.085], [0.05, 0.05, -0.27, 0.07]], 0.03));
    const skull = ball([0, 0.17, -0.09], [0.19, 0.2, 0.19]);
    const whole = mirrored(joined(0.012, joined(0.05, prow, tip), cap, folds, skull, crown));
    const wrinkles = lumpy(0.016, 0.09);
    const grain = lumpy(0.005, 0.06);
    return bone(whole, [-0.36, -0.1, -0.4], [0.36, 0.52, 0.49], 0.021, 2100, cells.bone, {
      isEven: true,
      push(x, y, z) {
        // The folds are wrinkled and the wedge is chipped, but the cap is almost smooth.
        if (y > capEdge(z) + 0.01 && Math.abs(x) < 0.26 && z > -0.14) {
          return grain(x, y, z) * 0.5;
        }
        if (z < 0.08) {
          return wrinkles(x, y, z);
        }
        return grain(x, y, z) * 1.6;
      },
      tone(x, y, z, facing, hollowness) {
        let tone = 1 - hollowness * 0.75;
        if (y > capEdge(z) + 0.008 && z > -0.16) {
          tone *= 1.32;
        } else if (z < 0.08) {
          tone *= 0.72;
        }
        // It darkens towards its chin and inside. Its face is scoured a little paler, in soft blotches.
        const isFace = smoothStep(0.3, 0.6, facing[2]) * smoothStep(0.1, 0.2, z);
        const rubbed = (0.75 + 0.9 * smoothStep(0.35, 0.75, noise.at(y * 15 + 3, x * 15 + 9))) * (0.55 + 0.6 * smoothStep(0.0, 0.3, y));
        return tone * (0.45 + 0.55 * smoothStep(-0.08, 0.2, y)) * (1 - isFace) + (1 - hollowness * 0.6) * rubbed * (0.75 + 0.8 * smoothStep(0.1, 0.3, y)) * isFace;
      },
      wear(x, y, z, facing, worn) {
        if (z < 0.04 && y < 0.36) {
          return worn * 0.5;
        }
        // The front of it is rounded off, not chipped.
        return worn * 0.62 * smoothStep(0.03, 0.12, Math.abs(x));
      },
    });
  }

  // His lower jaw: two tusks that stand up beside his mouth and run together under it into his chin, with a row of teeth
  // along the edge between them.
  function tusks() {
    const line = [[0.215, 0.205, 0.2, 0.01], [0.226, 0.13, 0.17, 0.042], [0.206, 0.04, 0.15, 0.062], [0.145, -0.02, 0.21, 0.048], [0.075, -0.052, 0.27, 0.042], [0, -0.06, 0.295, 0.046]];
    const teeth = [];
    for (const [x, y, z, tall] of [[0.178, 0.07, 0.205, 0.04], [0.148, 0.042, 0.232, 0.036], [0.116, 0.018, 0.258, 0.046], [0.084, 0.002, 0.282, 0.036], [0.05, -0.008, 0.303, 0.044], [0.016, -0.012, 0.315, 0.036]]) {
      teeth.push(rod([x, y - 0.012, z], [x * 0.95, y + tall, z + 0.012], 0.019, 0.005));
    }
    const chin = wedge([[[0, -0.055, 0.335], [0.6, -0.3, 0.8]], [[0, -0.105, 0.3], [0.2, -1, 0.1]], [[0.09, -0.055, 0.3], [1, 0.1, 0.1]], [[0, -0.025, 0.3], [0, 1, 0]], [[0, -0.055, 0.22], [0, 0, -1]]], 0.02);
    const form = mirrored(joined(0.014, bow(line, 0.05), chin, ...teeth));
    let cell = 0.0165;
    if (quality === "low") {
      cell = 0.019;
    }
    return bone(form, [-0.31, -0.15, 0.05], [0.31, 0.24, 0.42], cell, 1000, cells.holes, { isEven: true, push: lumpy(0.004, 0.05), wornAt: 0.014 });
  }

  // The plate over his breast is short. Its upper edge stands up in five points, and a hard crease runs down from each. Under it
  // come the folds of the bone below.
  function breast() {
    function keel(x, y) {
      let most = 0;
      for (const line of BREAST_KEELS) {
        most = Math.max(most, 1 - nearLine(Math.abs(x), y, line) / 0.1);
      }
      return Math.max(0, most);
    }
    const plate = slab(BREAST, 0.045, 0.014, (x, y) => {
      return 0.262 - 1.15 * x * x + keel(x, y) * 0.055 + (y - 0.1) * 0.12;
    });
    const under = slab(UNDER_BREAST, 0.05, 0.02, (x, y) => {
      const fold = Math.sin((y - Math.abs(x) * 0.75) * 74);
      return 0.225 - 1.35 * x * x + fold * 0.016 * smoothStep(0.03, 0.1, Math.abs(x)) + (y - 0.05) * 0.1;
    });
    return bone(joined(0.006, plate, under), [-0.44, -0.2, -0.06], [0.44, 0.46, 0.4], 0.0205, 1700, cells.plate, {
      isEven: true,
      push: lumpy(0.004, 0.1),
      tone(x, y, z, facing, hollow) {
        const isUnder = smoothStep(-0.02, 0.02, 0.215 - 1.25 * x * x + (y - 0.05) * 0.1 - z + 0.02);
        const streak = smoothStep(0.022, 0.006, nearLine(Math.abs(x), y, BREAST_KEELS[1])) + smoothStep(0.02, 0.005, Math.abs(x));
        return (1 - hollow * 0.75) * (1 - isUnder * 0.55) * 0.92 * (1 + streak * 0.35) * (0.7 + 0.5 * smoothStep(-0.1, 0.35, y));
      },
    });
  }

  // A shoulder: a compact three-cornered shield that hangs low beside his neck, with a short horn at its upper corner. A second layer lies
  // over its upper half.
  function shoulder() {
    const body = wedge([
      [[-0.17, 0.1, 0], [-0.96, -0.27, 0]], [[-0.04, -0.37, 0], [0.9, -0.42, 0]], [[-0.16, 0.2, 0], [-0.27, 0.96, 0]], [[-0.05, 0, 0.215], [0.4, -0.16, 0.9]], [[-0.1, 0.0, 0.2], [-0.35, 0.05, 0.93]],
      [[-0.05, 0, -0.2], [0.4, -0.1, -0.9]], [[0, 0.2, 0.1], [-0.12, 0.74, 0.66]], [[0, 0.2, -0.1], [-0.12, 0.74, -0.66]],
    ], 0.018);
    const horn = joined(0.03, rod([0.09, 0.17, 0], [0.215, 0.43, 0], 0.075, 0.008), rod([0.04, 0.12, 0], [0.13, 0.24, 0], 0.12, 0.055));
    const whole = joined(0.05, body, horn);
    // The layer ends in a jagged line above the slits.
    function layer(x, y, z) {
      const edge = 0.075 + x * 0.32 + Math.abs(((x * 7 + 10.2) % 1) - 0.5) * 0.05;
      return softMost(whole(x, y, z) - 0.014, (edge - y) * 0.9, 0.006);
    }
    return bone(joined(0.004, whole, layer), [-0.24, -0.4, -0.27], [0.36, 0.5, 0.27], 0.022, 1350, cells.bone, {
      front: cells.slits,
      tone(x, y, z, facing, hollow) {
        // Pale bands run over it, as if light fell through a grating.
        const band = smoothStep(0.03, 0.012, Math.abs(x - 0.02 - (y - 0.1) * 0.2)) + smoothStep(0.024, 0.01, Math.abs(x - 0.21 - y * 0.12)) * 0.8;
        return (1 - hollow * 0.6) * (0.62 + 0.42 * smoothStep(-0.3, 0.2, y)) * (1 + band * 0.5 * smoothStep(0.0, 0.1, y));
      },
    });
  }

  // The thigh: a tall, swelling shield that comes to a point over his hip. Its lower half has split away along a slanting line
  // and lies a little deeper.
  function thigh() {
    const form = slab(THIGH, 0.05, 0.016, (x, y) => {
      const lower = smoothStep(0.0, 0.016, -0.09 - x * 0.55 - y);
      return 0.15 - 3.5 * x * x - 0.42 * (y + 0.1) * (y + 0.1) - lower * 0.018 - 0.05 * Math.abs(x);
    });
    return bone(form, [-0.2, -0.47, -0.06], [0.23, 0.3, 0.2], 0.0215, 760, cells.plate, {
      tone(x, y, z, facing, hollow) {
        return (1 - hollow * 0.7) * (0.68 + 0.5 * smoothStep(-0.42, 0.12, y));
      },
    });
  }

  // The knee: a lump of paler bone with a horn at its upper edge, eaten out by a few deep holes.
  function knee() {
    const body = slab(KNEE, 0.06, 0.03, (x, y) => {
      return 0.075 - 3.6 * x * x - 1.5 * (y + 0.02) * (y + 0.02);
    });
    const lump = ball([0.01, -0.04, 0.035], [0.11, 0.1, 0.075]);
    const holes = [[0.045, -0.02, 0.12, 0.024], [-0.035, 0.03, 0.115, 0.017], [0.07, -0.08, 0.095, 0.015], [-0.055, -0.07, 0.095, 0.014]].map(([x, y, z, radius]) => {
      return ball([x, y, z], [radius, radius * 0.8, radius * 1.3]);
    });
    return bone(without(0.012, joined(0.04, body, lump), ...holes), [-0.16, -0.19, -0.09], [0.16, 0.26, 0.14], 0.0165, 560, cells.bone, { push: lumpy(0.008, 0.06), wornAt: 0.014 });
  }

  // The shin: a heavy greave that flares at both ends, with folds across it where it bends and an edge down its front.
  function shin() {
    const body = joined(0.05, rod([0.0, -0.04, 0.0], [0, -0.2, 0.004], 0.112, 0.092), rod([0, -0.2, 0.004], [0.0, -0.4, 0.01], 0.092, 0.118), rod([0, -0.02, 0.07], [0, -0.38, 0.09], 0.05, 0.034));
    const cut = wedge([[[0, 0.01, 0], [0.1, 1, 0.35]], [[0, -0.43, 0], [0.12, -1, 0.1]], [[0, 0, -0.105], [0, 0, -1]], [[0.108, 0, 0], [1, 0, 0.12]], [[-0.1, 0, 0], [-1, 0, 0.1]]], 0.02);
    return bone(within(0.02, body, cut), [-0.16, -0.48, -0.14], [0.16, 0.05, 0.16], 0.0215, 640, cells.bone, {
      push(x, y, z) {
        const fold = noise.at(x * 6 + z * 5 + 30, y * 24 + x * 5 + 40) - 0.5;
        return fold * 0.034 + (noise.at(x * 9 + 12, y * 8 + z * 9 + 30) - 0.5) * 0.02;
      },
      tone(x, y, z, facing, hollow) {
        return (1 - hollow * 0.8) * (0.72 + 0.36 * smoothStep(-0.46, -0.1, y));
      },
    });
  }

  // An armoured boot: a tall cuff, a steep instep under three plates that lie over each other, and one broad, blunt cap over the
  // toes. Its sole is flat and stands out all round.
  function boot() {
    const last = wedge([
      [[0, -0.05, 0.25], [0.1, 0.24, 1]], [[0.076, -0.05, 0.225], [0.8, 0.16, 0.7]], [[0.104, 0, 0], [1, 0.3, 0]], [[0, 0.035, 0.09], [0.12, 1, 0.62]], [[0, 0, -0.17], [0, 0.1, -1]], [[0, 0.12, 0], [0, 1, 0]], [[0, -0.075, 0], [0, -1, 0]],
    ], 0.026);
    // Each plate of the instep ends in a step over the next one.
    function plates(x, y, z) {
      const steps = Math.floor((z + 0.04) / 0.075);
      const part = (z + 0.04) / 0.075 - steps;
      let height = 0;
      if (steps >= 0 && steps < 3) {
        height = 0.011 * part;
      }
      return last(x, y, z) - height;
    }
    const sole = within(0.008, wedge([[[0, -0.05, 0.256], [0.12, 0.1, 1]], [[0.08, 0, 0.232], [0.75, 0, 0.7]], [[0.116, 0, 0], [1, 0, 0]], [[0, 0, -0.19], [0, 0, -1]]], 0.03), block([0, -0.055, 0.05], [0.2, 0.02, 0.4], 0.006));
    const cuff = rod([0, 0.0, -0.045], [0, 0.11, -0.03], 0.1, 0.112);
    const form = mirrored(within(0.008, joined(0.02, plates, cuff), wedge([[[0, -0.075, 0], [0, -1, 0]], [[0, 0.13, 0], [0, 1, 0.1]]], 0.01)));
    return bone(joined(0.004, form, mirrored(sole)), [-0.16, -0.1, -0.23], [0.16, 0.16, 0.33], 0.0175, 760, cells.gun, {
      isEven: true,
      push: lumpy(0.003, 0.07),
      wear(x, y, z, facing, worn) {
        return worn * 0.5;
      },
      tone(x, y, z, facing, hollow) {
        return (1 - hollow * 0.85) * (0.82 - 0.3 * smoothStep(0.0, 0.6, facing[1]));
      },
    });
  }

  // The guard on his left forearm: one great leaf of bone that stands up past his elbow in a point, ribbed along one side, with
  // a shorter one grown onto it.
  function forearm() {
    const leaf = slab(FOREARM, 0.045, 0.014, (x, y) => {
      const field = smoothStep(0.075, 0.04, x) * smoothStep(0.13, 0.05, y) * smoothStep(-0.31, -0.26, y);
      return 0.09 - 3.6 * (x - 0.05) * (x - 0.05) + 0.02 * Math.max(0, 1 - Math.abs(x - 0.06) / 0.03) - field * (0.5 + 0.5 * Math.sin((y + x * 0.3) * 118)) * 0.01;
    });
    const spur = wedge([[[0.13, -0.1, 0.07], [0.2, 0.1, 1]], [[0.13, -0.1, -0.0], [0, 0, -1]], [[0.2, -0.1, 0], [1, 0.16, 0]], [[0.09, 0.0, 0], [-0.9, 0.3, 0]], [[0.12, -0.32, 0], [0.5, -1, 0]]], 0.014);
    return bone(joined(0.012, leaf, spur), [-0.14, -0.38, -0.1], [0.27, 0.36, 0.15], 0.0185, 1000, cells.plate, { push: lumpy(0.003, 0.08), wornAt: 0.014 });
  }

  // One bone of the collar round his neck, lying across: thick at both ends, with a comb along its back.
  function vertebra() {
    const form = joined(0.008, block([-0.022, 0, 0.0], [0.024, 0.024, 0.026], 0.008), block([0.024, 0.002, -0.004], [0.024, 0.021, 0.024], 0.008), wedge([[[0, 0.012, 0], [0, 1, 0.3]], [[0, -0.012, 0], [0, -1, 0.3]], [[0.04, 0, 0], [1, 0, 0.6]], [[-0.04, 0, 0], [-1, 0, 0.6]], [[0, 0, 0.036], [0, 0, 1]], [[0, 0, 0], [0, 0, -1]]], 0.004));
    let faces = 48;
    if (quality === "high") {
      faces = 84;
    } else if (quality === "low") {
      faces = 22;
    }
    const low = [-0.056, -0.03, -0.032];
    const high = [0.056, 0.03, 0.044];
    return mould(form, { low, high, cell: 0.0105, faces, longest: 9, wornAt: 0.012, picture: { low, high, cell: cells.plate, front: null } });
  }

  return { head, tusks, breast, shoulder, thigh, knee, shin, boot, forearm, vertebra };
}
