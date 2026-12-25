// Explore: what the houses of Ishtar Chronoscopic Analysis have where the game
// never looks: their back walls, the shell of the tunnel, and what stands on
// their roofs and beside them in the pictures of the real place.
import { crate, drum, lattice, lyingTank, scatter } from "../../play/reestablish-power-scene-parts.js";
import { createRandom } from "../../play/reestablish-power-scene-paint.js";
import { BUILDINGS, ROOF, groundAt } from "../../play/reestablish-power-scene-town.js";
import { LIP_START, lipGroundAt } from "./reestablish-power-around.js";

// How high the cabins at the canyon end go, and the foot of the mast on them.
export const CABIN_TOP = 13.6;
const MAST = [-18.6, CABIN_TOP, 46.4];
const MAST_DARK = [0.13, 0.125, 0.13];
const MAST_STEEL = [0.27, 0.27, 0.28];
const FRAME = [0.34, 0.3, 0.27];
const CREAM = [1.42, 1.5, 1.42];
const DARK = [0.62, 0.62, 0.64];

// The outer wall behind one house: plates between posts, a plinth, a rail of
// pipes, vents and a hatch, with short returns to the walls beside it.
function buildBack(shaper, { side, back, near, far }, openings) {
  const outX = side * (back - 0.35);
  let from = near + 1.5;
  const end = far - 1.5;
  const parts = [];
  for (const [start, stop] of openings) {
    parts.push([from, start]);
    from = stop;
  }
  parts.push([from, end]);
  for (const [start, stop] of parts) {
    const long = stop - start;
    const middle = (start + stop) / 2;
    shaper.use("dark", [1, 1, 1], 0.05);
    shaper.box([outX, 2.1, middle], [0.3, 5.7, long]);
    shaper.use("steel", [0.34, 0.3, 0.27], 0.15);
    shaper.box([outX + side * 0.2, 0.2, middle], [0.3, 0.7, long]);
    shaper.box([outX + side * 0.18, 4.3, middle], [0.24, 0.24, long]);
    const posts = Math.max(2, Math.round(long / 3.4));
    for (let post = 0; post <= posts; post += 1) {
      const z = start + (long * post) / posts;
      let tint = [0.62, 0.55, 0.49];
      if (post % 3 === 1) {
        tint = [1.3, 0.9, 0.42];
      }
      shaper.use("steel", tint, 0.06);
      shaper.box([outX + side * 0.18, 2.2, z], [0.3, 4.8, 0.34], { bevel: 0.04 });
      if (post < posts && post % 2 === 0) {
        shaper.use("steel", [0.5, 0.46, 0.42], 0.1);
        shaper.box([outX + side * 0.24, 1.3, z + long / posts / 2], [0.22, 1, 1.5], { bevel: 0.05 });
        for (const up of [1.05, 1.3, 1.55]) {
          shaper.use("steel", [0.2, 0.19, 0.18]);
          shaper.box([outX + side * 0.37, up, z + long / posts / 2], [0.06, 0.1, 1.2]);
        }
      }
    }
    // Two pipes run along under the rail, on small brackets.
    shaper.use("steel", [0.75, 0.6, 0.42], 0.08);
    for (const [up, width] of [[3.5, 0.13], [3.12, 0.08]]) {
      shaper.tube([[outX + side * 0.5, up, start + 0.2], [outX + side * 0.5, up, middle], [outX + side * 0.5, up, stop - 0.2]], width, { sides: 8 });
    }
  }
  // Round both corners, back to the walls at the ends of the hall.
  for (const z of [near + 1.5, far - 1.5]) {
    shaper.use("dark", [1, 1, 1], 0.05);
    shaper.box([outX - side * 2, 2.1, z], [4, 5.7, 0.3]);
  }
}

// A shell round the tunnel between the left hall and the rock, wide enough that
// it can't be seen from inside the tunnel.
function buildTunnelShell(shaper) {
  shaper.use("dark", [0.9, 0.9, 0.9], 0.1);
  for (const z of [7.9, 16.1]) {
    shaper.box([-34.9, 2.4, z], [13, 6.4, 0.3]);
  }
  shaper.box([-34.9, 5.7, 12], [13, 0.3, 8.6]);
  shaper.use("steel", [0.9, 0.66, 0.34], 0.12);
  for (const x of [-30.5, -34, -37.5, -40.6]) {
    shaper.box([x, 2.7, 7.7], [0.4, 6.2, 0.3], { bevel: 0.05 });
    shaper.box([x, 2.7, 16.3], [0.4, 6.2, 0.3], { bevel: 0.05 });
    shaper.box([x, 5.95, 12], [0.4, 0.3, 8.9], { bevel: 0.05 });
  }
}

/* The cabins on the roofs (01, 10). */

// One wall of a cabin from [x, z] to [x, z], its front on the left-hand side:
// two rows of dark plates with crosses, pale ones at the corners. `cream` says
// how many pale columns stand at its start and its end, `gap` is a doorway:
// [from, to, height] in metres along it.
function buildCabinWall(shaper, from, to, [low, high], { cream = [1, 1], gap = null } = {}) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const right = [(to[0] - from[0]) / long, 0, (to[1] - from[1]) / long];
  const front = [-right[2], 0, right[0]];
  const tall = high - low;
  const count = Math.max(1, Math.round(long / 2.7));
  const wide = long / count;
  shaper.within({ at: [from[0], low, from[1]], right, up: [0, 1, 0], front }, () => {
    for (let column = 0; column < count; column += 1) {
      const middle = (column + 0.5) * wide;
      const isPale = column < cream[0] || column >= count - cream[1];
      for (const row of [0, 1]) {
        const isInGap = gap !== null && middle > gap[0] && middle < gap[1] && row * (tall / 2) < gap[2] - 0.2;
        if (isInGap) {
          continue;
        }
        const at = [middle, (row + 0.5) * (tall / 2), -0.16];
        const size = [wide - 0.05, tall / 2 - 0.06, 0.28];
        if (isPale) {
          shaper.use("yellow", CREAM, 0.03);
          shaper.box(at, size, { bevel: 0.05 });
        } else {
          shaper.use("cells", DARK, 0.03);
          shaper.box(at, size, { bevel: 0.05, cells: { front: "braced", back: "braced" } });
        }
      }
      shaper.use("steel", FRAME, 0.05);
      shaper.box([column * wide, tall / 2, -0.1], [0.14, tall, 0.3]);
    }
    shaper.use("steel", FRAME, 0.05);
    shaper.box([long, tall / 2, -0.1], [0.16, tall, 0.32]);
    for (const [y, thick] of [[tall / 2, 0.12], [tall - 0.1, 0.26]]) {
      shaper.box([long / 2, y, -0.08], [long, thick, 0.32]);
    }
    if (gap === null || gap[0] > 0.1) {
      shaper.box([long / 2, 0.12, -0.06], [long, 0.24, 0.36]);
    }
    // A shut door with its vent, a little left of the middle.
    if (gap === null && count > 3) {
      const x = (Math.floor(count / 2) - 0.5) * wide;
      shaper.use("steel", [0.42, 0.38, 0.35], 0.06);
      shaper.box([x, tall * 0.43, 0.04], [wide * 0.86, tall * 0.8, 0.16], { bevel: 0.05 });
      shaper.use("steel", [0.2, 0.18, 0.17], 0.03);
      shaper.box([x, tall * 0.42, 0.11], [wide * 0.66, tall * 0.66, 0.08]);
      shaper.use("cells", [0.8, 0.76, 0.7]);
      shaper.box([x, tall * 0.9, 0.07], [wide * 0.86, tall * 0.13, 0.2], { cells: { front: "vent" } });
    }
  });
}

// One of the wide black drums with an orange ring on the cabins.
function buildRingDrum(shaper, [x, y, z], radius) {
  shaper.use("steel", [0.17, 0.155, 0.15], 0.03);
  shaper.turned([x, y, z], [[radius * 0.9, 0], [radius * 1.02, 0.35], [radius * 0.98, 0.8], [radius * 0.94, 0.86]], 32);
  shaper.use("steel", [1.9, 0.82, 0.3], 0.04);
  shaper.turned([x, y, z], [[radius * 0.955, 0.86], [radius * 0.965, 1.22]], 32);
  shaper.use("steel", [0.4, 0.34, 0.3], 0.2);
  shaper.turned([x, y, z], [[radius, 1.2], [radius * 1.01, 1.36], [radius * 0.94, 1.42], [radius * 0.6, 1.36], [0.02, 1.34]], 32, { isHard: true });
}

// A cabin: its walls, a flat roof with a rim and the drums on it.
function buildCabin(shaper, [left, right, near, far], top, { canyon, spire, street, back, drums }) {
  const levels = [ROOF, top];
  buildCabinWall(shaper, [left, far], [right, far], levels, canyon);
  buildCabinWall(shaper, [right, near], [left, near], levels, spire);
  buildCabinWall(shaper, [right, far], [right, near], levels, back);
  buildCabinWall(shaper, [left, near], [left, far], levels, street);
  const middle = [(left + right) / 2, top, (near + far) / 2];
  shaper.use("slab", [0.92, 0.86, 0.78], 0.24);
  shaper.box(middle, [right - left - 0.1, 0.24, far - near - 0.1]);
  shaper.use("steel", [0.5, 0.43, 0.36], 0.14);
  for (const [x, z, wide, long] of [[left, middle[2], 0.4, far - near + 0.4], [right, middle[2], 0.4, far - near + 0.4], [middle[0], near, right - left + 0.4, 0.4], [middle[0], far, right - left + 0.4, 0.4]]) {
    shaper.box([x, top + 0.1, z], [wide, 0.36, long], { bevel: 0.08 });
  }
  for (const [x, z, radius] of drums) {
    buildRingDrum(shaper, [x, top + 0.1, z], radius);
  }
}

// Two dark plates side by side that lean out of the mast, ribbed, on two arms.
function buildMastPlates(shaper, wide) {
  shaper.use("steel", MAST_DARK, 0.02);
  for (const side of [-1, 1]) {
    shaper.within({ at: [(side * wide) / 4, 0, 0], yaw: side * 9 }, () => {
      shaper.use("steel", MAST_DARK, 0.02);
      shaper.box([0, 0, 0], [wide / 2 - 0.08, 2.9, 0.34], { bevel: 0.07 });
      shaper.use("steel", [0.27, 0.26, 0.26], 0.02);
      for (const edge of [-1, 1]) {
        shaper.box([edge * (wide / 4 - 0.16), 0, 0.2], [0.14, 2.94, 0.14]);
        shaper.box([0, edge * 1.4, 0.2], [wide / 2, 0.13, 0.14]);
      }
      shaper.beam([0, 0.7, -0.1], [side * 0.3, 0.5, -1.5], 0.17);
      shaper.beam([0, -0.8, -0.1], [side * 0.3, -0.2, -1.5], 0.13);
    });
  }
}

// The dark mast over the canyon end of the left row: an open frame on four
// legs, rows of tilted plates on three sides of it, and on the corner nearest
// to the street a thin lattice with a bundle of plates, held by stays (01, 02).
function buildMast(shaper, [x, foot, z]) {
  const [half, tall] = [2.9, 15];
  shaper.within({ at: [x, foot, z], yaw: 9 }, () => {
    shaper.use("steel", MAST_STEEL);
    const corners = [[-half, -half], [half, -half], [half, half], [-half, half]];
    corners.forEach(([cornerX, cornerZ]) => {
      const inX = cornerX - Math.sign(cornerX) * 0.95;
      shaper.beam([cornerX, 0, cornerZ], [cornerX, tall, cornerZ], 0.32);
      shaper.beam([inX, 0, cornerZ], [inX, tall, cornerZ], 0.16);
      for (let step = 0; step < 13; step += 1) {
        const [low, high] = [(step * tall) / 13, ((step + 1) * tall) / 13];
        shaper.beam([cornerX, low, cornerZ], [inX, high, cornerZ], 0.09);
        shaper.beam([cornerX, high, cornerZ], [inX, high, cornerZ], 0.09);
      }
    });
    for (const y of [1.1, 7.6, 13.6, tall]) {
      for (const side of [-half, half]) {
        shaper.beam([-half, y, side], [half, y, side], 0.28);
        shaper.beam([side, y, -half], [side, y, half], 0.28);
      }
    }
    shaper.beam([-half, tall, -half], [half, tall, half], 0.18);
    // The sides that carry plates; the one to the canyon stays open.
    for (const y of [0.7, 6.1, 12.2]) {
      for (const turned of [-104, 180, 104]) {
        shaper.within({ at: [0, y, 0], yaw: turned }, () => {
          shaper.within({ at: [0, 0, half + 1.25], tilt: 11 }, () => { buildMastPlates(shaper, 5.2); });
        });
      }
    }
    // The thin lattice on the corner, its stays and the bundle of plates.
    const [topX, topZ] = [half - 0.5, half - 0.6];
    shaper.use("steel", MAST_STEEL);
    lattice(shaper, [topX, tall, topZ], [topX, tall + 3.4, topZ], 0.9, 4, 0.12);
    for (const [cornerX, cornerZ] of [[-half, half], [-half, -half], [half, -half]]) {
      shaper.beam([cornerX, tall, cornerZ], [topX, tall + 3.1, topZ], 0.13);
    }
    for (let side = 0; side < 6; side += 1) {
      for (const y of [tall + 4.7, tall + 7.4]) {
        shaper.within({ at: [topX, y, topZ], yaw: side * 60 }, () => {
          shaper.use("steel", MAST_DARK, 0.02);
          shaper.box([0, 0, 1.02], [1.08, 2.55, 0.24], { bevel: 0.06 });
          shaper.use("steel", [0.27, 0.26, 0.26], 0.02);
          shaper.box([0, 0, 1.16], [0.1, 2.5, 0.08]);
        });
      }
    }
    shaper.use("steel", MAST_DARK, 0.02);
    shaper.box([topX, tall + 6, topZ], [1.3, 5.6, 1.3]);
    shaper.use("glow", [0.55, 0.85, 2.6]);
    for (const y of [1.1, 7.6, 13.6]) {
      for (const side of [-half, half]) {
        shaper.box([side, y, half + 0.22], [0.15, 0.15, 0.15]);
        shaper.box([side, y, -half - 0.22], [0.15, 0.15, 0.15]);
      }
    }
  });
}

/* What stands beside the houses. */

// A low house without rooms behind the right row (10, at its left edge): dark
// plates below, a bent yellow band with cut corners, and a flat roof.
function buildAnnexe(shaper, [left, right, near, far], high) {
  const ring = (out, y) => {
    const [west, east, north, south] = [left - out, right + out, near - out, far + out];
    const cut = 2.2 + out * 0.6;
    return [[west + cut, y, south], [east - cut, y, south], [east, y, south - cut], [east, y, north + cut], [east - cut, y, north], [west + cut, y, north], [west, y, north + cut], [west, y, south - cut]];
  };
  shaper.use("yellow", [1.05, 1.05, 1], 0.03);
  shaper.grid([ring(0, high - 2.2), ring(1.2, high - 2.1), ring(1.35, high - 0.9), ring(0.5, high)], { isRound: true, isHard: true, isLevel: true });
  shaper.use("pressed", [1, 1, 1], 0.03);
  shaper.grid([ring(0.3, high - 0.05), ring(0.3, high + 0.6), ring(0.05, high + 0.6), ring(0.05, high - 0.1)], { isRound: true, isHard: true });
  shaper.use("slab", [1.05, 1, 0.92], 0.55);
  shaper.box([(left + right) / 2, high - 0.1, (near + far) / 2], [right - left - 0.1, 0.24, far - near - 0.1]);
  for (const [from, to] of [[[left, far], [right, far]], [[right, far], [right, near]], [[right, near], [left, near]], [[left, near], [left, far]]]) {
    buildCabinWall(shaper, from, to, [-0.8, high - 2], { cream: [0, 0] });
  }
}

// The low deck of dark steel at the Spire end, with its steps and a cabinet (05, 07).
function buildSpireDeck(shaper) {
  const top = 1.35;
  for (const [left, right, near, far] of [[-23, -6, -26.5, -17.5], [-23, -11, -17.5, -9.4]]) {
    shaper.use("steel", [0.24, 0.22, 0.21], 0.12);
    const [countX, countZ] = [Math.round((right - left) / 2.9), Math.round((far - near) / 2.9)];
    for (let column = 0; column < countX; column += 1) {
      for (let row = 0; row < countZ; row += 1) {
        const at = [left + ((column + 0.5) * (right - left)) / countX, top - 0.06, near + ((row + 0.5) * (far - near)) / countZ];
        shaper.use("steel", [0.2 + 0.05 * ((column + row) % 2), 0.19 + 0.04 * ((column + row) % 2), 0.19], 0.16);
        shaper.box(at, [(right - left) / countX - 0.1, 0.14, (far - near) / countZ - 0.1]);
      }
    }
    shaper.use("steel", [0.3, 0.27, 0.25], 0.06);
    for (const z of [near, (near + far) / 2, far]) {
      shaper.beam([left, top - 0.26, z], [right, top - 0.26, z], 0.26, 0.3);
      for (let x = left + 0.3; x < right; x += 3.9) {
        shaper.beam([x, -2.4, z], [x, top - 0.2, z], 0.22);
        shaper.beam([x, 0, z], [x + 1.3, top - 0.3, z], 0.12);
      }
    }
    shaper.beam([left, top - 0.26, near], [left, top - 0.26, far], 0.26, 0.3);
    shaper.beam([right, top - 0.26, near], [right, top - 0.26, far], 0.26, 0.3);
  }
  // Steps down to the sand, on the side of the street.
  for (let step = 0; step < 5; step += 1) {
    shaper.use("steel", [0.33, 0.3, 0.28], 0.2);
    shaper.box([-5.8 + step * 0.42, top - 0.2 - step * 0.27, -22], [0.4, 0.07, 6.6]);
  }
  for (const z of [-25.4, -22, -18.6]) {
    shaper.beam([-6, top - 0.2, z], [-3.8, -0.1, z], 0.12, 0.3);
  }
  shaper.within({ at: [-13.4, top, -24.2], yaw: 8 }, () => {
    shaper.use("steel", [0.17, 0.16, 0.16], 0.04);
    shaper.box([0, 1.35, 0], [2.1, 2.7, 1.5], { bevel: 0.1 });
    shaper.use("steel", [0.4, 0.37, 0.34], 0.05);
    for (const x of [-0.95, 0.95]) {
      shaper.box([x, 1.35, 0.7], [0.24, 2.6, 0.3], { bevel: 0.05 });
    }
    for (const y of [0.4, 0.9, 1.4, 1.9]) {
      shaper.box([0, y, 0.79], [1.4, 0.16, 0.12]);
    }
    shaper.box([0, 2.78, 0], [1.7, 0.2, 1.2], { bevel: 0.06 });
  });
}

// Crates, stones and bushes at the end of the street (05).
function buildLipThings(shaper) {
  const random = createRandom(31);
  const place = (x, z) => {
    const height = lipGroundAt(x, z);
    if (height === null) {
      return groundAt(x, z);
    }
    return height;
  };
  for (const [x, up, z, yaw, foil] of [[12.6, 0, -11.4, 4, ["front", "left"]], [14.9, 0, -11.8, -3, ["left"]], [13.9, 2, -11.7, 7, ["left", "front"]], [17.4, 0, -11.2, 2, ["back"]], [16.4, 2, -11.6, -5, ["back"]]]) {
    crate(shaper, [x, groundAt(x, z) - 0.1 + up, z], { yaw, foil, sand: 0.04 });
  }
  const isFree = (x, z) => { return place(x, z) > -2 && lipGroundAt(x, Math.min(z, LIP_START - 0.2)) !== null && !(x < -3.5 && x > -23 && z > -27); };
  scatter(shaper, random, [7, 25, -33, -25], { stones: 70, plants: 34 }, place, isFree);
  scatter(shaper, random, [-34, 36, -34, -20], { stones: 60, plants: 34 }, place, isFree);
}

// Crates under a dark green sheet that hangs to the ground in folds (01, 06).
function buildSheet(shaper, [x, z], [wide, long, high], yaw) {
  const steps = Math.round(20 + 28 * shaper.detail);
  const ring = (y, out, folds) => {
    return Array.from({ length: steps }, (unused, step) => {
      const angle = (step / steps) * Math.PI * 2;
      const [across, along] = [Math.sin(angle), Math.cos(angle)];
      // A square with round corners, wavy where the cloth hangs free.
      const reach = 1 / (Math.abs(across) ** 5 + Math.abs(along) ** 5) ** 0.2;
      const wave = folds * (Math.sin(angle * 7 + 1.3) * 0.5 + Math.sin(angle * 12.4 + x) * 0.32);
      const sag = 0.07 * Math.sin(angle * 3 + z);
      return [across * reach * (wide / 2 + out) + across * wave, y + sag * Math.min(1, y), along * reach * (long / 2 + out) + along * wave];
    });
  };
  shaper.within({ at: [x, groundAt(x, z) - 0.05, z], yaw }, () => {
    shaper.use("steel", [0.46, 0.66, 0.47], 0.06);
    const rows = [ring(0, 0.62, 0.42), ring(0.12, 0.42, 0.34), ring(high * 0.4, 0.17, 0.2), ring(high * 0.82, 0.05, 0.08), ring(high * 0.97, -0.06, 0.03), ring(high, -0.3, 0), ring(high + 0.02, -wide * 0.35, 0)];
    rows.push(ring(high - 0.03, -wide / 2 + 0.03, 0));
    shaper.grid(rows, { isRound: true });
  });
}

// Two dark flaps that stand up past the band at a corner of a house, on a rod (01).
function buildFlaps(shaper, side, z) {
  for (const [along, lean, low, high] of [[0, 3, 3.9, 8.7], [0.75, -5, 4, 8.3]]) {
    shaper.within({ at: [side * 11.15, 0, z + along], roll: side * lean, yaw: side * 12 }, () => {
      shaper.use("steel", [0.14, 0.13, 0.135], 0.02);
      shaper.box([0, (low + high) / 2, 0], [0.84, high - low, 0.12], { bevel: 0.04 });
      shaper.use("steel", [0.3, 0.28, 0.27], 0.03);
      shaper.box([-0.36, (low + high) / 2, 0.09], [0.08, high - low - 0.1, 0.08]);
      shaper.box([0.36, (low + high) / 2, 0.09], [0.08, high - low - 0.1, 0.08]);
      shaper.box([0, low + 0.9, 0.09], [0.84, 0.1, 0.08]);
      shaper.box([0, high - 0.8, 0.09], [0.84, 0.1, 0.08]);
    });
    shaper.beam([side * 11.3, 6.1, z + along], [side * 12.4, 6.1, z + along], 0.14);
  }
}

// A yellow frame somebody took off a machine, with a hose lying by it (01, 10).
function buildFrame(shaper, [x, z], yaw) {
  const y = groundAt(x, z) + 0.09;
  shaper.within({ at: [x, y, z], yaw }, () => {
    shaper.use("steel", [1.5, 0.92, 0.36], 0.12);
    for (const across of [-0.62, 0.62]) {
      shaper.beam([-1.6, 0, across], [1.6, 0, across], 0.13);
    }
    for (const along of [-1.55, -0.6, 0.35, 1.55]) {
      shaper.beam([along, 0.02, -0.62], [along, 0.02, 0.62], 0.11);
    }
    shaper.beam([-0.6, 0.06, -0.6], [0.35, 0.06, 0.6], 0.09);
    shaper.beam([0.1, 0, 0.4], [0.1, 0.5, 0.4], 0.12);
    shaper.beam([-1.1, 0, -0.3], [-1.1, 0.34, -0.3], 0.12);
    shaper.use("steel", [0.3, 0.29, 0.28], 0.1);
    shaper.box([-0.1, 0.1, 0], [0.9, 0.2, 0.5], { bevel: 0.05, yaw: 14 });
    shaper.use("steel", [0.1, 0.095, 0.095], 0.04);
    const coil = Array.from({ length: 26 }, (unused, step) => {
      const angle = step * 0.62;
      const reach = 0.62 + 0.1 * Math.sin(step * 1.7);
      return [-2.7 + Math.sin(angle) * reach, 0.02 + 0.035 * Math.sin(step * 0.9), Math.cos(angle) * reach * 0.8];
    });
    shaper.tube([...coil, [-1.7, 0.02, 1.1], [-0.4, 0.02, 1.35], [1.2, 0.02, 1.1], [2.6, 0.02, 1.5]], 0.075, { sides: 7 });
  });
}

// A dark plate with a cross pressed into it, lying where it fell (01, 06).
function buildFallenPlate(shaper, [x, z], size, yaw) {
  shaper.within({ at: [x, groundAt(x, z) + 0.07, z], yaw, tilt: 1.5, roll: -1 }, () => {
    shaper.use("steel", [0.17, 0.16, 0.165], 0.16);
    shaper.box([0, 0, 0], [size, 0.2, size], { bevel: 0.05 });
    shaper.use("steel", [0.26, 0.24, 0.24], 0.1);
    const half = size / 2 - 0.12;
    shaper.beam([-half, 0.12, -half], [half, 0.12, half], 0.2, 0.08);
    shaper.beam([-half, 0.12, half], [half, 0.12, -half], 0.2, 0.08);
    for (const edge of [-half, half]) {
      shaper.beam([edge, 0.12, -half], [edge, 0.12, half], 0.14, 0.1);
      shaper.beam([-half, 0.12, edge], [half, 0.12, edge], 0.14, 0.1);
    }
  });
}

// What lies about in the street.
function buildStreetThings(shaper) {
  buildSheet(shaper, [-9.6, 57.4], [4.6, 3.6, 2.3], 14);
  buildSheet(shaper, [10.2, 27], [2.9, 2.5, 1.9], -8);
  for (const [side, z] of [[-1, 47.6], [1, 47.4], [1, 40.2], [-1, 14.4], [1, 14.6]]) {
    buildFlaps(shaper, side, z);
  }
  buildFrame(shaper, [8.2, 46.5], -12);
  buildFrame(shaper, [-8.6, 45], 21);
  for (const [x, z, size, yaw] of [[-5.4, 51, 3, 24], [7.6, 56.4, 3.4, 38], [-15, 60.5, 2.8, 8]]) {
    buildFallenPlate(shaper, [x, z], size, yaw);
  }
}

// Builds it all with the town's own paints.
export function buildTownside(shaper) {
  buildBack(shaper, BUILDINGS.leftSpire, [[9, 15]]);
  buildBack(shaper, BUILDINGS.leftCanyon, []);
  buildBack(shaper, BUILDINGS.rightSpire, []);
  buildBack(shaper, BUILDINGS.rightCanyon, []);
  buildTunnelShell(shaper);
  buildCabin(shaper, [-28.6, -13.9, 43, 49.7], CABIN_TOP, {
    canyon: { cream: [1, 1], gap: [5.4, 10.8, 3.4] }, spire: { cream: [0, 1], gap: [0.1, 12.2, 3.4] }, street: { cream: [0, 0] }, back: { cream: [1, 0] },
    drums: [[-26, 45.4, 2], [-26.4, 48, 0.9]],
  });
  buildMast(shaper, MAST);
  buildCabin(shaper, [13.9, 29.6, 42.2, 49.9], CABIN_TOP, {
    canyon: { cream: [1, 0] }, spire: { cream: [0, 1], gap: [0.1, 15.6, 3.4] }, street: { cream: [0, 1], gap: [0.1, 4.2, 3.4] }, back: { cream: [0, 0] },
    drums: [[17.2, 46.4, 2.1], [23, 46.2, 2.1], [27.8, 46.6, 1.5]],
  });
  buildCabin(shaper, [22.7, 29.5, 25.3, 37], 12.6, {
    canyon: { cream: [0, 1] }, spire: { cream: [2, 0] }, street: { cream: [1, 0] }, back: { cream: [0, 0] },
    drums: [[26, 28.6, 1.8], [26.2, 33.4, 1.8]],
  });
  buildAnnexe(shaper, [34, 45.5, 11, 23], 6.4);
  lyingTank(shaper, [39.6, 6.5, 22.4], 2.7, 10.5, { tint: [0.4, 0.36, 0.33] });
  buildAnnexe(shaper, [33.5, 46.5, 27.5, 48], 7);
  for (const [x, z] of [[37, 31.4], [37.2, 35.6], [37, 39.8]]) {
    drum(shaper, [x, 7, z], 1.7, 1.9);
  }
  buildSpireDeck(shaper);
  buildLipThings(shaper);
  buildStreetThings(shaper);
}
