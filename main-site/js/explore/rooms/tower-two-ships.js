// Explore: the ships of the Hangar in the Tower of Destiny 2: a dark jumpship over the
// landing place in the north, the Gray Pigeon of Saint-14, whose back stands open, a long
// blue grey one beside the crew, and a white one that hangs outside the south door.
import { PAINTS, look, slab } from "./tower-two-parts.js";
import { onHangarLevel } from "./tower-two-hangar-parts.js";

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

// The dark ship that hangs over the landing place in the north, on arms from the roof.
export const buildDarkShip = onHangarLevel((w) => {
  const at = [107, 11, -41];
  w.within(at, [0.3, 0, 0.95], [0, 1, 0], [-0.95, 0, 0.3], () => {
    jumpship(w, [0.26, 0.25, 0.3], [0.42, 0.24, 0.12]);
  });
  for (const [x, z] of [[108.4, -41.6], [105.4, -40.4]]) {
    w.turned([x, 12.4, z], [0, 1, 0], [[0, 0.6], [0.5, 0.6], [0.52, 0.34], [5, 0.34], [5.1, 0.6], [8, 0.6]], [7, 10, 14][w.detail], PAINTS.dark(0.1));
  }
  return [];
});

// The Gray Pigeon: a broad grey ship with thick wings. Its back is open, and slanted
// tubes of light shine in its pale hold.
export const buildGrayPigeon = onHangarLevel((w) => {
  const shine = [];
  const at = [121.4, 0.2, -17.6];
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
});

// The long blue grey ship beside the crew's place, on cradles over a red mat, and parts of
// a sky blue one on hooks above it.
export const buildLongShip = onHangarLevel((w) => {
  const shine = [];
  const shell = look("plates", [0.5, 0.54, 0.64], 0.2);
  const dark = look("panel", [0.36, 0.39, 0.47], 0.2);
  const sky = look("steel", [0.34, 0.66, 0.88], 0.26);
  const sides = [8, 12, 18][w.detail];
  slab(w, 78.9, 83.4, 8.4, 19.4, 0.04, look("cloth", [0.58, 0.13, 0.12], 0.1));
  w.within([81, 2.5, 14], [1, 0, 0], [0, 1, 0], [0, 0, 1], () => {
    // Its nose points north, and three engines lie side by side at its back.
    hull(w, [[-6.8, 0.1, -0.1, 0, 0.1, 0.06], [-4.6, 0.7, -0.5, 0, 0.4, 0.4], [-1.6, 1.3, -0.9, 0, 0.8, 0.8], [2, 1.5, -1, 0.1, 1.1, 1], [4.4, 1.4, -0.9, 0.1, 1, 0.9]], shell, dark);
    for (const [x, y, radius] of [[-1.5, -0.3, 0.6], [1.5, -0.3, 0.6], [-0.8, 0.8, 0.5], [0.8, 0.8, 0.5]]) {
      w.turned([x, y, -0.6], [0, 0, 1], [[0, radius * 0.5], [0.5, radius * 0.86], [1.6, radius], [5, radius], [5.4, radius * 0.9], [5.4, radius * 0.7], [4.6, radius * 0.5], [4.6, 0.02]], sides, shell);
      w.turned([x, y, 1.2], [0, 0, 1], [[0, radius * 1.03], [0.7, radius * 1.03]], sides, dark);
    }
    for (const side of [-1, 1]) {
      wing(w, [side * 1.3, 0.1, -1.4], [side * 1.4, 0.1, 3.4], [side * 2.5, -0.2, 0.8], [side * 2.5, -0.2, 3.4], [0.2, 0.06], shell);
      w.box([side * 0.9, 1.1, -1.4], [0.4, 0.12, 1.6], look("steel", [0.52, 0.55, 0.62], 0.2));
    }
    w.skin([[-3.6, 0.2, 0.36, 0.5], [-2.4, 0.4, 0.6, 1.1], [-1, 0.3, 0.8, 1.1]].map(([z, half, foot, high]) => {
      return [[-half, foot, z], [-half * 0.6, high, z], [half * 0.6, high, z], [half, foot, z]];
    }), look("glass", [0.06, 0.09, 0.14], 0.3), { sharp: 0.8 });
  });
  for (const z of [11.4, 16.6]) {
    w.box([81, 0.7, z], [2.4, 0.3, 0.5], PAINTS.yellow(0.1));
    for (const side of [-1, 1]) {
      w.bar([81 + side * 1.4, 0, z], [81 + side * 0.8, 1.5, z], 0.2, 0.3, PAINTS.yellow(0.1));
    }
  }
  // A sky blue hull, a wing, and a bell that hang from the roof.
  w.within([83, 7.4, 12], [1, 0, 0], [0, 1, 0], [0, 0, 1], () => {
    hull(w, [[-3.4, 0.4, -0.3, 0.1, 0.5, 0.3], [-1.4, 0.9, -0.7, 0.1, 0.8, 0.6], [3, 1, -0.7, 0.1, 0.9, 0.7]], sky, shell);
    wing(w, [0.8, 0.2, -0.6], [0.9, 0.2, 2.4], [4.4, -0.5, 1], [4.2, -0.5, 2.4], [0.16, 0.05], sky);
    wing(w, [-0.8, 0.2, -0.6], [-0.9, 0.2, 2.4], [-3.4, -0.4, 1], [-3.2, -0.4, 2.4], [0.16, 0.05], sky);
    w.box([1.02, 0.3, 1.6], [0.05, 0.5, 1.2], PAINTS.white(0.2));
  });
  const black = PAINTS.black(0.1);
  for (const [x, z] of [[82.4, 9.8], [83.6, 14]]) {
    w.bar([x, 8.2, z], [x, 18, z], 0.08, 0.08, black);
  }
  w.bar([84.6, 17, 3.2], [84.6, 9, 3.2], 0.07, 0.07, black);
  w.turned([84.6, 7.7, 3.2], [0, 1, 0], [[0, 0.56], [0.5, 0.42], [0.9, 0.12], [1.2, 0.1]], sides, sky);
  shine.push([81, 1.2, 14, 4, 1, 0.8, 0.6, 0.2]);
  return shine;
});

// The white ship with red stripes that hangs outside, west of the south door. An engine as
// tall as three people stands upright beside its back, and dark arms hold it from above.
export const buildWhiteShip = onHangarLevel((w) => {
  const shine = [];
  const white = look("plates", [0.92, 0.91, 0.93], 1);
  const trim = look("steel", [0.86, 0.2, 0.13], 1);
  const dark = PAINTS.dark(0.8);
  const at = [80.4, 6, 37];
  const sides = [8, 12, 18][w.detail];
  // Its nose points to the west.
  w.within(at, [0, 0, -1], [0, 1, 0], [1, 0, 0], () => {
    hull(w, [[-11, 0.2, -0.2, 0, 0.2, 0.1], [-7.4, 1.2, -0.8, 0.1, 0.8, 0.6], [-3, 2, -1.2, 0.1, 1.5, 1], [2, 2.2, -1.2, 0.2, 1.6, 1.1], [5, 1.4, -0.7, 0.3, 1.1, 0.7], [9.4, 0.4, 0.1, 0.5, 0.9, 0.3]], white, look("panel", [0.42, 0.44, 0.5], 0.8));
    w.skin([[-8.4, 0.4, 0.6, 0.8], [-6.4, 0.7, 0.9, 1.5], [-4, 0.6, 1.2, 1.7]].map(([z, half, foot, high]) => {
      return [[-half, foot, z], [-half * 0.6, high, z], [half * 0.6, high, z], [half, foot, z]];
    }), look("glass", [0.06, 0.09, 0.14], 0.8), { sharp: 0.8 });
    for (const side of [-1, 1]) {
      // The upright engines, with a red band and a dark mouth at the top.
      const x = side * 4;
      w.skin([[-3.4, 0.5, 0.7], [-2.2, 0.9, 1.1], [1, 1.15, 1.4], [3.4, 1.05, 1.3], [4.2, 0.8, 1]].map(([y, half, deep]) => {
        return [[x - half, y, 2.4 - deep * 0.5], [x - half * 0.5, y, 2.4 - deep], [x + half * 0.5, y, 2.4 - deep], [x + half, y, 2.4 - deep * 0.5], [x + half, y, 2.4 + deep * 0.5], [x + half * 0.5, y, 2.4 + deep], [x - half * 0.5, y, 2.4 + deep], [x - half, y, 2.4 + deep * 0.5]];
      }), white, { isRound: true, sharp: 0.8, lookAt(row) {
        return [white, white, white, trim][row];
      } });
      w.turned([x, 4.1, 2.4], [0, 1, 0], [[0, 0.8], [0.7, 0.66], [0.72, 0.5], [0.2, 0.3], [0.2, 0.02]], sides, dark);
      w.box([x + side * 1.12, 0, 2.4], [0.14, 3.6, 0.5], dark);
      wing(w, [side * 1.9, 0.4, 0], [side * 1.9, 0.4, 4.4], [side * 2.8, 0.3, 1.4], [side * 2.8, 0.3, 3.4], [0.4, 0.3], white);
      wing(w, [side * 1.6, 0.1, -5], [side * 1.9, 0.1, -1.4], [side * 5, -0.3, -2.4], [side * 5, -0.3, -1], [0.2, 0.06], white);
      w.bar([side * 1.5, 0.9, -6], [side * 2, 1, -1], 0.36, 0.08, trim, { up: [side, 1, 0] });
      // Two slanted fins on the tail.
      w.quad([side * 0.3, 0.6, 7.6], [side * 0.3, 0.6, 9.4], [side * 1.5, 3.2, 10.4], [side * 1.4, 3.2, 9.4], white);
      w.quad([side * 1.4, 3.2, 9.4], [side * 1.5, 3.2, 10.4], [side * 1.6, 3.5, 10.5], [side * 1.5, 3.5, 9.5], trim);
    }
    w.box([0, 1.7, 1.4], [1.5, 0.5, 5], look("panel", [0.42, 0.44, 0.5], 0.8));
  });
  // The arms, with red hoses, from a beam that comes out of the wall.
  for (const x of [78.6, 82]) {
    w.turned([x, at[1] + 1.8, at[2]], [0, 1, 0], [[0, 0.7], [0.4, 0.7], [0.42, 0.4], [1.8, 0.4], [1.9, 0.7], [3.6, 0.7]], sides, PAINTS.redSteel(0.6));
    w.box([x + 0.8, at[1] + 5, at[2] - 0.7], [0.2, 0.2, 0.2], look("lamp", [0.5, 0.64, 1], 1));
    shine.push([x + 0.8, at[1] + 5, at[2] - 0.9, 1.6, 0.5, 0.64, 1, 0.8]);
  }
  w.box([79, at[1] + 6.4, 30.4], [8, 2.2, 15.6], look("panel", [0.24, 0.24, 0.28], 0.7));
  for (let index = 0; index < [3, 5, 7][w.detail]; index += 1) {
    const x = 79 + index * 0.7;
    w.pipe([[x, at[1] + 8, 23.4], [x, at[1] + 8.6, 28], [x + 0.4, at[1] + 7.6, 34], [x, at[1] + 4.6, 36.6]], 0.13, look("steel", [0.42, 0.1, 0.09], 0.7), [4, 5, 7][w.detail]);
  }
  return shine;
});
