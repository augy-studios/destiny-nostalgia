// Explore: the ships in the Hangar of the Tower of Destiny 2: a white jumpship that
// hangs over the dock, another on its landing place, the Gray Pigeon of Saint-14, whose
// back stands open, and a silver one like claws and bones under the roof.
import { LEVELS } from "./tower-two-plan.js";
import { add, unitOf } from "./spacewalk-welder.js";
import { PAINTS, look } from "./tower-two-parts.js";

// The hull from cross sections [z, half width, bottom, middle, top, half width of top].
function hull(w, sections, upper, lower) {
  const over = sections.map(([z, half, , middle, high, narrow]) => {
    return [[-half, middle, z], [-narrow, high, z], [narrow, high, z], [half, middle, z]];
  });
  const under = sections.map(([z, half, low, middle]) => {
    return [[half, middle, z], [half * 0.6, low, z], [-half * 0.6, low, z], [-half, middle, z]];
  });
  w.skin(over, upper, { sharp: 0.9 });
  w.skin(under, lower, { sharp: 0.9 });
  for (const rows of [over, under]) {
    for (const row of [rows[0], rows[rows.length - 1]]) {
      w.quad(row[0], row[1], row[2], row[3], lower);
    }
  }
}

// A flat wing with a thick root: corners [x, y, z] of its front and back edge.
function wing(w, rootFront, rootBack, tipFront, tipBack, [thick, thin], paint) {
  const [a, b, c, d] = [rootFront, rootBack, tipBack, tipFront];
  const up = ([x, y, z], high) => {
    return [x, y + high, z];
  };
  w.quad(up(a, thick), up(b, thick), up(c, thin), up(d, thin), paint);
  w.quad(up(a, -thick), up(b, -thick), up(c, -thin), up(d, -thin), paint);
  w.quad(up(a, thick), up(a, -thick), up(d, -thin), up(d, thin), paint);
  w.quad(up(b, thick), up(b, -thick), up(c, -thin), up(c, thin), paint);
  w.quad(up(c, thin), up(c, -thin), up(d, -thin), up(d, thin), paint);
}

// An engine along z with a glow or a dark mouth at its back.
function engine(w, [x, y, z], radius, long, paint, glow) {
  const sides = [8, 12, 18][w.detail];
  w.turned([x, y, z], [0, 0, 1], [[0, radius * 0.6], [long * 0.1, radius], [long * 0.6, radius * 1.05], [long * 0.8, radius * 0.86], [long, radius * 0.7], [long, radius * 0.56], [long * 0.86, radius * 0.4], [long * 0.86, 0.01]], sides, paint);
  w.turned([x, y, z + long * 0.87], [0, 0, 1], [[0, radius * 0.38], [0.02, 0.01]], sides, look("lamp", glow, 0.5));
}

// A jumpship with a long nose, a canopy, short wings and two tall upright fins.
function jumpship(w, colour, accent) {
  const shell = look("panel", colour, 0.2);
  const belly = look("steel", [0.2, 0.2, 0.24], 0.1);
  const trim = look("steel", accent, 0.2);
  hull(w, [[-9.4, 0.12, -0.1, 0, 0.12, 0.05], [-6, 0.8, -0.44, 0.1, 0.56, 0.36], [-2.6, 1.4, -0.8, 0.14, 1.12, 0.66], [1.4, 1.9, -1, 0.1, 1.44, 0.9], [5, 1.7, -0.9, 0.2, 1.3, 0.9], [7, 1.2, -0.5, 0.2, 0.9, 0.7]], shell, belly);
  // The canopy, and lines of colour on the nose.
  w.skin([[-5.2, 0.24, 0.56, 0.62], [-3.6, 0.44, 0.94, 1.24], [-1.8, 0.5, 1.2, 1.6], [-0.4, 0.36, 1.34, 1.46]].map(([z, half, foot, high]) => {
    return [[-half, foot, z], [-half * 0.6, high, z], [half * 0.6, high, z], [half, foot, z]];
  }), look("glass", [0.06, 0.09, 0.14], 0.4), { sharp: 0.8 });
  for (const side of [-1, 1]) {
    w.bar([side * 0.72, 0.36, -6.4], [side * 1.32, 0.7, -2.6], 0.3, 0.06, trim, { up: [side, 1, 0] });
    // The main wing, with a tip that bends down.
    wing(w, [side * 1.6, 0.2, -0.6], [side * 1.5, 0.2, 4.6], [side * 5.4, -0.1, 2.6], [side * 5.2, -0.1, 5.4], [0.24, 0.08], shell);
    wing(w, [side * 5.3, -0.1, 2.5], [side * 5.1, -0.1, 5.5], [side * 6.4, -1.3, 4], [side * 6.2, -1.3, 5.8], [0.09, 0.04], trim);
    wing(w, [side * 1, 0, -4.8], [side * 1.2, 0, -3.4], [side * 2.5, -0.1, -3.2], [side * 2.5, -0.1, -2.6], [0.08, 0.03], trim);
    // Engines at the roots, and the fins over them.
    engine(w, [side * 2, 0.5, 1.6], 0.74, 6, PAINTS.dark(0.2), [0.4, 0.7, 1]);
    w.skin([[0.9, 3, 6.8, 0.22], [2.6, 4.4, 7, 0.16], [4, 5.8, 7.6, 0.07]].map(([y, fore, aft, thick]) => {
      const x = side * (2 + (y - 0.9) * 0.24);
      return [[x - thick, y, fore], [x + thick, y, fore], [x + thick, y, aft], [x - thick, y, aft]];
    }), shell, { isRound: true, sharp: 0.9 });
    w.box([side * 2.5, 3, 6.2], [0.4, 0.5, 1], trim);
    w.box([side * 1.72, -0.4, 0.4], [0.3, 0.5, 2.4], belly);
    w.bar([side * 0.9, -0.8, -3], [side * 0.9, -0.8, 1], 0.24, 0.3, trim, { hasEnds: true });
  }
  w.box([0, 1.5, 3.2], [0.8, 0.4, 3.4], belly);
  w.box([0, -1.1, 2.6], [1.4, 0.4, 3], belly);
  engine(w, [0, 0.3, 5.6], 0.7, 2.6, PAINTS.dark(0.2), [0.4, 0.7, 1]);
}

// The ship that hangs over the dock, held by two thick arms from the roof.
export function buildHungShip(w) {
  const shine = [];
  const at = [107, 1, 11.6];
  // Its nose points to the west, so that its side is seen from the deck.
  w.within(at, [0, 0, -1], [0, 1, 0], [1, 0, 0], () => {
    jumpship(w, [0.72, 0.64, 0.46], [0.56, 0.12, 0.05]);
  });
  for (const x of [106, 109.6]) {
    w.turned([x, at[1] + 1.4, at[2]], [0, 1, 0], [[0, 0.7], [0.4, 0.7], [0.42, 0.44], [2, 0.44], [2.1, 0.8], [3, 0.8], [3.2, 0.5], [16, 0.5]], [8, 12, 18][w.detail], PAINTS.redSteel(0.1));
    w.turned([x, at[1] + 5, at[2]], [0, 1, 0], [[0, 1], [0.3, 1.06], [1.6, 1.06], [1.9, 0.9]], [8, 12, 18][w.detail], PAINTS.dark(0.1));
    for (const side of [-1.1, 1.1]) {
      shine.push([x + side, at[1] + 5.8, at[2] - 0.6, 1.4, 0.4, 0.6, 1, 0.8]);
    }
  }
  // A work platform beside it.
  w.box([95.4, LEVELS.hangarPit + 3, 14], [4, 0.2, 5], PAINTS.grate(0.2));
  for (const [x, z] of [[93.6, 11.8], [97.2, 11.8], [93.6, 16.2], [97.2, 16.2]]) {
    w.bar([x, LEVELS.hangarPit, z], [x, LEVELS.hangarPit + 3, z], 0.14, 0.14, PAINTS.yellow(0.1));
  }
  w.railing([[93.6, -3.4, 11.8], [93.6, -3.4, 16.2], [97.2, -3.4, 16.2]], PAINTS.yellow(0.1), { high: 1.1, step: 1.6 });
  return shine;
}

// A pale ship on the landing place near the great door, on three legs.
export function buildLandedShip(w) {
  const at = [107, 2.7, -44];
  w.within(at, [0.78, 0, 0.62], [0, 1, 0], [-0.62, 0, 0.78], () => {
    jumpship(w, [0.66, 0.66, 0.7], [0.62, 0.12, 0.2]);
    for (const [x, z] of [[0, -4.4], [-1.9, 3], [1.9, 3]]) {
      w.bar([x, -0.4, z], [x * 1.2, -2.5, z + 0.3], 0.2, 0.26, PAINTS.steel(0.2));
      w.box([x * 1.2, -2.54, z + 0.3], [0.7, 0.16, 1], PAINTS.dark(0.2));
    }
  });
}

// The Gray Pigeon: a broad grey ship with thick wings. Its back is open, and slanted
// tubes of light shine in its pale hold.
export function buildGrayPigeon(w) {
  const shine = [];
  const at = [117, 0.2, -17.4];
  const grey = look("panel", [0.4, 0.42, 0.47], 0.12);
  const dark = PAINTS.dark(0.1);
  const pale = look("panel", [0.66, 0.64, 0.56], 0.05);
  const purple = look("steel", [0.26, 0.12, 0.36], 0.12);
  // Its nose points east, and its ramp west to the middle of the Hangar.
  w.within(at, [0, 0, 1], [0, 1, 0], [-1, 0, 0], () => {
    // The hold is a hollow box from z -4.6 to 5; the outer shell lies round it.
    const [half, foot, head, start, end] = [1.9, 1.3, 4.4, -4.6, 5];
    const profile = (grow, z, lift = 0) => {
      return [[-half - grow, foot - grow + lift, z], [-half - grow - 0.4 * grow, (foot + head) / 2, z], [-half * 0.7 - grow * 0.8, head + grow, z], [half * 0.7 + grow * 0.8, head + grow, z], [half + grow + 0.4 * grow, (foot + head) / 2, z], [half + grow, foot - grow + lift, z]];
    };
    w.skin([profile(0, start), profile(0, end)], pale, { isRound: true, sharp: 0.95 });
    w.quad([-half, foot, start], [half, foot, start], [half * 0.7, head, start], [-half * 0.7, head, start], pale);
    w.quad([-half, foot + 0.02, start], [half, foot + 0.02, start], [half, foot + 0.02, end], [-half, foot + 0.02, end], PAINTS.grate(0.05));
    w.skin([profile(0.6, end), profile(0.7, 2), profile(0.7, -3), profile(0.4, -6, 0.2), profile(-0.5, -9.4, 0.8), profile(-1.2, -11, 1.6)], grey, { isRound: true, sharp: 0.95 });
    const nose = profile(-1.2, -11, 1.6);
    w.quad(nose[0], nose[2], nose[3], nose[5], dark);
    const [outer, inner] = [profile(0.6, end), profile(0, end)];
    for (let index = 0; index < 6; index += 1) {
      const next = (index + 1) % 6;
      w.quad(outer[index], outer[next], inner[next], inner[index], dark);
    }
    // The ramp down to the deck.
    w.quad([-half, foot, end], [half, foot, end], [half, -0.1, end + 3.6], [-half, -0.1, end + 3.6], PAINTS.grate(0.1));
    w.quad([-half, foot - 0.26, end], [half, foot - 0.26, end], [half, -0.14, end + 3.6], [-half, -0.14, end + 3.6], dark);
    for (const side of [-1, 1]) {
      w.bar([side * (half + 0.1), foot + 0.1, end], [side * (half + 0.1), 0.04, end + 3.6], 0.2, 0.24, look("hazard", [0.7, 0.56, 0.12], 0.1));
      // Slanted tubes of light, racks and seats inside.
      for (let index = 0; index < 4; index += 1) {
        const z = -3.4 + index * 2.3;
        w.bar([side * (half - 0.06), foot + 1, z], [side * (half * 0.8), head - 0.4, z + 0.7], 0.12, 0.1, look("lamp", [1, 0.8, 0.62], 1));
        shine.push([at[0] - z - 0.3, at[1] + 3, at[2] + side * (half - 0.4), 2.6, 1, 0.8, 0.6, 0.6]);
        w.box([side * (half - 0.4), foot + 0.4, z + 0.8], [0.7, 0.7, 1.2], [dark, purple][index % 2], "bottom");
      }
      // Thick wings with an engine at their middle, and a stripe of purple.
      wing(w, [side * 2.4, 3.6, -4.4], [side * 2.4, 3.6, 3], [side * 6.6, 3, -1.6], [side * 6.6, 3, 3.4], [0.5, 0.24], grey);
      wing(w, [side * 6.6, 3, -1.6], [side * 6.6, 3, 3.4], [side * 8.2, 1.4, 0.8], [side * 8.2, 1.4, 3.8], [0.24, 0.1], purple);
      engine(w, [side * 4.4, 3.1, -3], 1.06, 6.6, dark, [0.7, 0.5, 1]);
      w.box([side * 2.7, 4.6, 1.6], [0.7, 0.9, 3.4], grey);
      w.bar([side * 2.2, 0.9, -1], [side * 2.7, 0, -1], 0.36, 0.5, dark);
      w.box([side * 2.7, -0.08, -1], [0.9, 0.2, 1.5], dark);
    }
    w.bar([0, 1, -8], [0, 0, -8.4], 0.3, 0.4, dark);
    w.box([0, -0.08, -8.4], [0.8, 0.2, 1.2], dark);
    // The cockpit window, and a tall fin.
    w.quad([-1.2, 3.5, -7.6], [1.2, 3.5, -7.6], [0.9, 4.72, -5.9], [-0.9, 4.72, -5.9], look("glass", [0.08, 0.12, 0.2], 0.2));
    w.skin([[4.8, 0, 4.6, 0.3], [6.6, 2.4, 5, 0.12]].map(([y, fore, aft, thick]) => {
      return [[-thick, y, fore], [thick, y, fore], [thick, y, aft], [-thick, y, aft]];
    }), purple, { isRound: true, sharp: 0.9 });
  });
  shine.push([at[0] - 1, at[1] + 3.6, at[2], 5, 1, 0.86, 0.66, 0.34]);
  return shine;
}

// A ship like the bones of a claw: long bent blades of silver round a ribbed heart. It
// hangs from cables in the north-west of the Hangar.
export function buildClawShip(w) {
  const shine = [];
  const at = [84.6, 11.4, -47];
  const silver = look("steel", [0.74, 0.76, 0.8], 0.3);
  const bone = look("steel", [0.4, 0.42, 0.46], 0.2);
  const steps = [6, 10, 16][w.detail];
  // A blade from its root to its point: thick in the middle and sharp at its edges.
  function blade(root, bend, tip, wide, lean) {
    const rows = [];
    for (let index = 0; index <= steps; index += 1) {
      const share = index / steps;
      const place = root.map((value, axis) => {
        return value * (1 - share) ** 2 + 2 * bend[axis] * share * (1 - share) + tip[axis] * share ** 2;
      });
      const half = wide * (1 - share) ** 0.7 * (0.8 + 0.5 * Math.sin(share * 3)) + 0.02;
      const thick = 0.3 * half;
      rows.push([add(place, lean, half), add(place, [0, 1, 0], thick), add(place, lean, -half), add(place, [0, 1, 0], -thick)]);
    }
    w.skin(rows, silver, { isRound: true, sharp: 0.5 });
  }
  w.within(at, unitOf([0.8, 0, -0.6]), [0, 1, 0], unitOf([0.6, 0, 0.8]), () => {
    for (const side of [-1, 1]) {
      blade([side * 0.5, 0.2, -1], [side * 2.4, 1.6, 3], [side * 0.6, -0.8, 8.4], 0.8, unitOf([1, side * 0.4, 0]));
      blade([side * 0.8, 0, -1.6], [side * 5, 1.2, -1], [side * 6.4, -2, 4.4], 1, unitOf([0.4, 0, 1]));
      blade([side * 0.4, 0.6, -2], [side * 1.6, 3.6, -4], [side * 2.4, 3.2, -8], 0.7, unitOf([1, side * -0.6, 0]));
    }
    blade([0, -0.4, 0], [0, -1.6, 4], [0, -1, 6.4], 0.5, [1, 0, 0]);
    const ribs = [5, 8, 11][w.detail];
    for (let index = 0; index < ribs; index += 1) {
      const z = -3 + (index * 6) / ribs;
      w.turned([0, 0.1, z], [0, 0, 1], [[0, 0.3], [0.1, 0.86 - 0.04 * index], [0.34, 0.86 - 0.04 * index], [0.44, 0.3]], [8, 10, 14][w.detail], bone);
    }
  });
  for (const [x, z] of [[-2, -2], [2, 2.4]]) {
    w.bar([at[0] + x, at[1] + 0.6, at[2] + z], [at[0] + x * 1.2, 19.4, at[2] + z * 1.2], 0.08, 0.08, PAINTS.black(0.1));
  }
  shine.push([at[0], at[1] - 1.4, at[2] + 1, 6, 0.8, 0.9, 1, 0.16]);
  return shine;
}
