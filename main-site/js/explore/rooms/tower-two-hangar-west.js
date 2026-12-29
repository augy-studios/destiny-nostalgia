// Explore: the west side of the Hangar in the Tower of Destiny 2, from north to south: tall
// white screens and a bay in teal light under a blue cloth, a white cabin on a red pillar, a
// purple cabin with plants on its roof, three red banners, the crew's red frame with its
// benches, and the lower floor with the white door of the Vanguard.
import { HANGAR } from "./tower-two-plan.js";
import { signSheet } from "./tower-two-paint.js";
import { chanceAt } from "./tower-two-welder.js";
import { PAINTS, barrel, crate, ivy, look, lump, patch, plane, rack, sail, signOn, slab, table } from "./tower-two-parts.js";
import { DARK, GREY, IN, RED, TEAL, YELLOW, banner, heavyRack, onHangarLevel } from "./tower-two-hangar-parts.js";
import { lowerFloor, shipPart } from "./tower-two-hangar-bay.js";
import { vent } from "./tower-two-hangar.js";

const { left, back, front } = HANGAR;
const WHITE = look("plates", [0.8, 0.81, 0.85], 0.2);
const NAVY = look("steel", [0.2, 0.25, 0.44], IN);

// A thick square pillar with a red panel in the north and in the east, a dark hole near the
// top, a ladder in the south, and red light at its foot.
function pillar(w, [x, z]) {
  const shine = [];
  const [wide, deep, high] = [4.4, 3.8, HANGAR.top - 1];
  w.box([x, high / 2, z], [wide, high, deep], look("plates", [0.5, 0.51, 0.55], IN), "top bottom");
  for (const [on, long] of [[plane([x + wide / 2, 0, z - deep / 2], [-1, 0]), wide], [plane([x + wide / 2, 0, z + deep / 2], [0, -1]), deep]]) {
    lump(w, on, [0.6, long - 0.6, 0.1, 13.4], 0, 0.14, RED);
    lump(w, on, [0, 0.55, 0, 13.8], 0, 0.3, GREY);
    lump(w, on, [long - 0.55, long, 0, 13.8], 0, 0.3, GREY);
    vent(w, on, [long / 2, 10.8], 0.95, 0.18);
    w.bar(on(long / 2, 0.2, 0.16), on(long / 2, 9.6, 0.16), 0.05, 0.04, DARK);
    lump(w, on, [0.8, long - 0.8, 0.16, 0.3], 0.14, 0.34, look("lamp", [1, 0.3, 0.16], 0.8));
    shine.push([...on(long / 2, 0.6, 0.7), 3.6, 1, 0.24, 0.12, 0.5]);
  }
  const south = plane([x - wide / 2, 0, z + deep / 2], [1, 0]);
  for (const u of [1.6, 2.6]) {
    w.bar(south(u, 0, 0.3), south(u, 13, 0.3), 0.07, 0.07, DARK);
  }
  for (let index = 0; index < [12, 20, 30][w.detail]; index += 1) {
    const v = 0.4 + (index * 12.4) / [12, 20, 30][w.detail];
    w.bar(south(1.6, v, 0.3), south(2.6, v, 0.3), 0.05, 0.05, DARK);
  }
  w.box([x, 0.2, z], [wide + 0.7, 0.4, deep + 0.7], DARK, "bottom");
  return shine;
}

// A cabin that sticks out of the wall: its outline leans in under it, and a dark slanted
// window runs along its front. `z` is its two ends, `reach` how far out it comes.
function cabin(w, [from, to], reach, low, high, paint, side) {
  const shine = [];
  const middle = low + (high - low) * 0.3;
  const profile = (z, grow) => {
    return [[left, low - grow, z], [left + reach * 0.84, low - grow, z], [left + reach + grow, middle, z], [left + reach * 0.9 + grow, high + grow, z], [left, high + grow, z]];
  };
  const ends = [profile(from, 0), profile(from + 0.5, 0.16), profile(to - 0.5, 0.16), profile(to, 0)];
  w.skin(ends, paint, { sharp: 0.95 });
  for (const end of [ends[0], ends[3]]) {
    w.quad(end[0], end[1], end[2], [left, end[2][1], end[2][2]], paint);
    w.quad([left, end[2][1], end[2][2]], end[2], end[3], end[4], paint);
  }
  // The window, over the slanted front.
  const at = (z, share, out = 0.2) => {
    return [left + reach * (1 - 0.1 * share) + 0.16 + out, middle + (high - middle) * share, z];
  };
  const glass = look("glass", [0.05, 0.055, 0.07], IN);
  const [one, two] = [from + (to - from) * 0.12, to - (to - from) * 0.12];
  w.quad(at(one, 0.16), at(two, 0.16), at(two - 0.8, 0.84), at(one + 0.8, 0.84), glass, [[0, 0], [0.7, 0], [0.7, 1], [0, 1]]);
  const edge = look("steel", [0.3, 0.31, 0.36], IN);
  const corners = [at(one, 0.16), at(two, 0.16), at(two - 0.8, 0.84), at(one + 0.8, 0.84)];
  corners.forEach((corner, index) => {
    w.bar(corner, corners[(index + 1) % 4], 0.16, 0.12, edge);
  });
  w.bar(at(one + 1.4, 0.62, 0.1), at(one + (to - from) * 0.42, 0.62, 0.1), 0.1, 0.1, look("lamp", [1, 0.16, 0.14], 0.7));
  // Dark lines along its body, and lamps under its edge.
  w.bar([left + reach + 0.2, middle - 0.1, from + 0.5], [left + reach + 0.2, middle - 0.1, to - 0.5], 0.12, 0.1, side);
  w.bar([left + reach * 0.5, low - 0.2, from + 0.6], [left + reach * 0.5, low - 0.2, to - 0.6], 0.2, 0.06, look("lamp", [0.8, 0.88, 1], 0.4));
  shine.push([left + reach * 0.5, low - 0.5, (from + to) / 2, 4, 0.76, 0.84, 1, 0.16]);
  return shine;
}

// Cases of white, dark blue and teal, stacked in rows: [x, z] is the first, and they run
// along z.
function cases(w, [x, z], count, rows, seed) {
  for (let row = 0; row < rows; row += 1) {
    for (let index = 0; index < count; index += 1) {
      if (chanceAt(index, row, seed) < 0.2 * row) {
        continue;
      }
      const paint = [NAVY, WHITE, NAVY, TEAL][Math.floor(chanceAt(index, row, seed + 1) * 3.99)];
      const at = [x + 0.1 * chanceAt(index, row, seed + 2), row * 0.86, z + index * 1.56];
      w.box([at[0], at[1] + 0.42, at[2]], [1, 0.8, 1.46], paint, "bottom");
      w.box([at[0] + 0.51, at[1] + 0.42, at[2]], [0.03, 0.4, 0.6], look("steel", [0.6, 0.62, 0.7], IN));
      for (const side of [-0.66, 0.66]) {
        w.box([at[0], at[1] + 0.42, at[2] + side], [1.06, 0.84, 0.1], GREY, "bottom");
      }
    }
  }
}

// From the great door in the north to the lower floor.
export const buildHangarWest = onHangarLevel((w) => {
  const shine = [];
  const west = plane([left, 0, front], [0, -1]);
  const at = (z) => {
    return front - z;
  };
  // Tall white screens on legs beside the door, each at its own angle.
  const screens = [[79.4, -50.4], [80.6, -52], [80.4, -54], [82, -55.6], [83.4, -57.2]];
  for (let index = 0; index < screens.length - 1; index += 1) {
    const [one, two] = [screens[index], screens[index + 1]];
    w.bar([one[0], 2.6, one[1]], [two[0], 2.6, two[1]], 0.16, 4.6, look("plates", [0.86, 0.88, 0.95], 0.5), { hasEnds: true });
    w.bar([one[0], 4.92, one[1]], [two[0], 4.92, two[1]], 0.24, 0.1, GREY, { hasEnds: true });
    for (const place of [one, two]) {
      w.bar([place[0] + 0.1, 0, place[1] + 0.1], [place[0] + 0.1, 4.9, place[1] + 0.1], 0.1, 0.1, GREY);
      w.bar([place[0] + 1, 0, place[1] + 0.5], [place[0] + 0.1, 1.8, place[1] + 0.1], 0.07, 0.07, GREY);
    }
  }
  w.box([82, 0.6, -52.6], [1.8, 1.2, 1.4], WHITE, "bottom");
  w.box([82, 1.5, -52.6], [1.4, 0.6, 1], NAVY, "bottom");
  // The teal bay under a roof of steel frames, and the blue cloth with fins over it.
  const teal = look("lamp", [0.05, 0.2, 0.18], 0.5);
  patch(w, west, [at(-47.4), at(-56.4), 0.2, 3.6], teal, 0.12);
  for (const z of [-47.2, -50.2, -53.4, -56.6]) {
    lump(w, west, [at(z) - 0.16, at(z) + 0.16, 0, 7.6], 0.1, 0.5, GREY);
    w.bar([left + 3.6, 0, z], [left + 3.6, 7.6, z], 0.22, 0.22, GREY);
    w.bar([left + 0.3, 7.5, z], [left + 3.6, 7.5, z], 0.22, 0.22, GREY);
    w.bar([left + 0.4, 4, z], [left + 3.6, 7.4, z], 0.12, 0.12, GREY);
  }
  for (const y of [4, 7.5]) {
    w.bar([left + 3.6, y, -47.2], [left + 3.6, y, -56.6], 0.2, 0.24, GREY);
  }
  for (let index = 0; index < 3; index += 1) {
    const z = -47.2 - index * 3.13;
    w.bar([left + 3.6, 4.1, z], [left + 3.6, 7.4, z - 3.1], 0.12, 0.12, GREY);
  }
  slab(w, left, left + 3.7, -56.6, -47.2, 7.66, PAINTS.grate(IN));
  w.railing([[left + 3.6, 7.7, -56.6], [left + 3.6, 7.7, -47.2]], YELLOW, { high: 1, step: 2, bars: 2 });
  const blue = look("cloth", [0.24, 0.28, 0.56], 0.24);
  sail(w, [[79.4, 5.9, -49], [80, 6.1, -52.4], [80, 6, -55.8], [77.2, 6.6, -52.4]], 0.9, blue);
  sail(w, [[79.4, 5.9, -49], [80.6, 4.6, -50.4], [80.8, 4.7, -54], [80, 6, -55.8]], 0.3, blue);
  shine.push([left + 1.4, 3, -50, 5, 0.2, 0.9, 0.76, 0.4], [left + 1.4, 3, -54.4, 5, 0.2, 0.9, 0.76, 0.4]);
  // A bench in teal light, a long teal machine, and a red mat.
  for (const [x, z, long] of [[left + 1.6, -49, 2.6], [left + 1.6, -54.6, 2.8], [78.6, -46, 3]]) {
    w.box([x, 0.7, z], [1.3, 1.4, long], TEAL, "bottom");
    w.box([x, 1.5, z], [1.4, 0.2, long + 0.1], look("steel", [0.52, 0.66, 0.66], IN));
    w.box([x + 0.72, 1.3, z], [0.05, 0.12, long - 0.3], look("lamp", [0.4, 1, 0.86], 0.8));
    shine.push([x + 1, 1.4, z, 2, 0.4, 1, 0.86, 0.5]);
  }
  slab(w, 80.4, 83.2, -50.4, -47.2, 0.06, look("cloth", [0.6, 0.17, 0.12], IN));
  // The pillar in the north and the white cabin on it, with a wrapped neck.
  shine.push(...pillar(w, [81, -33.4]));
  shine.push(...cabin(w, [-45.6, -36.4], 8.2, 4.4, 9.4, WHITE, RED));
  w.railing([[left + 6.6, 9.5, -45], [left + 6.6, 9.5, -37]], YELLOW, { high: 0.9, step: 1.6, bars: 2 });
  w.turned([81.4, 7.4, -36.6], [0, 0, 1], [[-0.4, 0.9], [0, 1.1], [0.6, 1.04], [1.2, 1.16], [1.6, 0.9]], [8, 12, 18][w.detail], look("steel", [0.76, 0.75, 0.74], IN));
  for (const z of [-37.4, -38.8]) {
    w.box([81.4, 9.9, z], [1.1, 1, 1], [WHITE, GREY][Math.round(-z) % 2], "bottom");
  }
  // Under the cabin: cases, a fence of wire, shelves, and cases beside the pillar.
  w.quad([79.6, 0.1, -44.6], [79.6, 0.1, -37.4], [79.6, 3.4, -37.4], [79.6, 3.4, -44.6], look("net", [0.36, 0.37, 0.4], IN));
  for (const z of [-44.6, -41, -37.4]) {
    w.bar([79.6, 0, z], [79.6, 3.5, z], 0.12, 0.12, GREY);
  }
  w.bar([79.6, 3.5, -44.6], [79.6, 3.5, -37.4], 0.12, 0.12, GREY);
  heavyRack(w, [left + 0.9, -41], [1, 0], 5.6, 2, false);
  cases(w, [80.9, -44.6], 5, 3, 420);
  // The purple cabin with plants on its roof, over shelves and screens.
  const purple = look("steel", [0.46, 0.4, 0.58], IN);
  shine.push(...cabin(w, [-29.8, -18.6], 4.8, 5.2, 9.2, WHITE, purple));
  // Its south part is painted, with the crest of the Vanguard.
  const onFront = (z, y, out = 0.24) => {
    return [left + 4.8 * (1 - (0.1 * (y - 6.4)) / 2.8) + 0.16 + out, y, z];
  };
  w.quad(onFront(-18.9, 6.5), onFront(-22, 6.5), onFront(-22, 9), onFront(-18.9, 9), purple);
  w.quad(onFront(-19.5, 6.7, 0.27), onFront(-21.5, 6.7, 0.27), onFront(-21.5, 8.7, 0.27), onFront(-19.5, 8.7, 0.27), look("mark", [0.46, 0.4, 0.58], IN), signSheet("vanguard"));
  ivy(w, [left + 4.5, 9.7, -19], [left + 4.5, 9.7, -29.4], 1.5, [1, 0, 0], look("leaf", [0.3, 0.42, 0.18], 0.3), 7);
  for (let index = 0; index < [4, 7, 12][w.detail]; index += 1) {
    const z = -19.4 - (index * 10) / [4, 7, 12][w.detail];
    w.box([left + 3.8, 9.7, z], [1, 0.6, 0.7], look("leaf", [0.3, 0.44, 0.18], 0.3), "bottom");
  }
  for (const [z, name] of [[-28, "screen"], [-25.4, "screen"]]) {
    lump(w, west, [at(z) - 1.1, at(z) + 1.1, 2, 3.4], 0.6, 0.7, DARK);
    signOn(w, west, [at(z) - 1, at(z) + 1, 2.1, 3.3], 0.72, name, [0.1, 0.2, 0.26], 0.5);
    shine.push([...west(at(z), 2.7, 1.2), 2.4, 0.4, 0.9, 1, 0.36]);
  }
  table(w, [left + 1.3, 0, -26.6], [1.2, 0.95, 5.4], GREY);
  rack(w, [left + 0.7, 0, -21], [1, 0], [3.6, 3.4], 431, IN);
  cases(w, [77.6, -21.6], 2, 2, 425);
  for (const [z, high] of [[-30.4, 2.4], [-31.4, 1.7]]) {
    w.box([left + 1.1, high / 2, z], [1.8, high, 0.9], TEAL, "bottom");
  }
  // Three red banners under a small balcony, with stairs on its side.
  for (const z of [-14, -15.6, -17.2]) {
    banner(w, west, [at(z), 7.4], [1.2, 3.5], 0.2);
  }
  w.box([left + 1.2, 8, -14.8], [2.4, 0.2, 6], PAINTS.grate(IN));
  w.railing([[left + 0.1, 8.1, -11.8], [left + 2.4, 8.1, -11.8], [left + 2.4, 8.1, -17.8], [left + 0.1, 8.1, -17.8]], GREY, { high: 1.1, step: 1.5, bars: 2 });
  for (const z of [-12.8, -17.7]) {
    w.bar([left, 5.4, z], [left + 2.3, 7.9, z], 0.18, 0.18, GREY);
  }
  lump(w, west, [at(-10.2), at(-10.5), 5.6, 6.2], 0, 0.3, look("lamp", [0.8, 0.94, 1], 0.9));
  shine.push([left + 0.7, 5.8, -10.3, 2.4, 0.8, 0.94, 1, 0.5]);
  cases(w, [left + 0.8, -15.6], 3, 2, 427);
  for (const [z, size] of [[-11.6, 0.5], [-12.6, 0.44]]) {
    barrel(w, [left + 1 + size * 2, 0, z], size, 1.3, TEAL);
  }
  return shine;
});

// The pillar in the south with the crew's red frame, and the lower floor west of it.
export const buildHangarCrew = onHangarLevel((w) => {
  const shine = [];
  shine.push(...pillar(w, [81, -2.6]));
  // The red frame: four posts, beams with slanted struts, and a roof of tan plate.
  const frame = { left: 79.8, right: 84.4, back: -0.4, front: 6.4, high: 4.6 };
  const across = [frame.left, frame.right];
  const along = [frame.back, frame.front];
  for (const x of across) {
    for (const z of along) {
      w.bar([x, 0, z], [x, frame.high, z], 0.42, 0.42, RED);
      w.box([x, 0.06, z], [0.8, 0.12, 0.8], RED, "bottom");
      const inX = Math.sign(frame.left + frame.right - x * 2);
      const inZ = Math.sign(frame.back + frame.front - z * 2);
      w.bar([x, frame.high - 1.5, z], [x + inX * 1.4, frame.high - 0.1, z], 0.2, 0.26, RED);
      w.bar([x, frame.high - 1.5, z], [x, frame.high - 0.1, z + inZ * 1.4], 0.2, 0.26, RED);
    }
    w.bar([x, frame.high, frame.back], [x, frame.high, frame.front], 0.36, 0.5, RED, { hasEnds: true });
  }
  for (const z of [frame.back, 3, frame.front]) {
    w.bar([frame.left, frame.high, z], [frame.right, frame.high, z], 0.36, 0.5, RED, { hasEnds: true });
  }
  w.box([(frame.left + frame.right) / 2, frame.high + 0.32, 3], [4.4, 0.1, 6.6], look("plates", [0.4, 0.35, 0.29], IN));
  // The tilted panel of ribs that leans in from the east.
  w.quad([frame.right - 0.1, 1.9, 0.2], [frame.right - 0.1, 1.9, 2.6], [frame.right - 1.5, 4.3, 2.6], [frame.right - 1.5, 4.3, 0.2], look("steel", [0.3, 0.29, 0.28], IN));
  const ribs = [7, 11, 16][w.detail];
  for (let index = 0; index < ribs; index += 1) {
    const share = (index + 0.5) / ribs;
    const [x, y] = [frame.right - 0.1 - 1.4 * share, 1.9 + 2.4 * share];
    w.bar([x, y, 0.2], [x, y, 2.6], 0.16, 0.1, look("steel", [0.74, 0.71, 0.66], 0.3));
  }
  for (const z of [0.1, 2.7]) {
    w.bar([frame.right, 1.8, z], [frame.right - 1.6, 4.5, z], 0.3, 0.36, RED, { hasEnds: true });
  }
  // Benches with tools and white ship parts, green drawers, two screens, a press.
  const bench = look("steel", [0.36, 0.34, 0.31], IN);
  table(w, [83.4, 0, 3.6], [1.2, 0.95, 4.6], bench);
  const green = look("steel", [0.24, 0.42, 0.33], IN);
  w.box([80.7, 0.6, 0.4], [1.9, 1.2, 0.9], green, "bottom");
  for (let index = 0; index < 4; index += 1) {
    w.box([80.7, 0.2 + index * 0.27, 0.86], [1.7, 0.2, 0.05], look("steel", [0.3, 0.5, 0.4], IN));
  }
  for (const x of [80.2, 81.9]) {
    signOn(w, plane([x - 0.75, 0, -0.1], [1, 0]), [0, 1.5, 1.5, 2.6], 0, "screen", [0.1, 0.2, 0.26], 0.6);
    w.box([x, 2.05, -0.16], [1.6, 1.2, 0.08], DARK);
    shine.push([x, 2, 0.4, 1.8, 0.4, 0.9, 1, 0.4]);
  }
  shipPart(w, [83.3, 1.3, 4.2], 1.4, 0.9);
  shipPart(w, [81.4, 0.5, 5], 0.4, 1.1);
  const orange = look("steel", [0.74, 0.27, 0.13], IN);
  w.bar([82.4, 0, 6], [82.4, 1.8, 6], 0.12, 0.12, orange);
  w.bar([82.4, 1.8, 6], [81.4, 1.6, 5.2], 0.1, 0.12, orange);
  w.bar([81.4, 1.6, 5.2], [81.4, 0.8, 5.2], 0.04, 0.04, DARK);
  for (let index = 0; index < 7; index += 1) {
    w.box([83 + 0.8 * chanceAt(index, 1, 440), 1.03, 1.6 + index * 0.64], [0.5, 0.08 + 0.2 * chanceAt(index, 2, 440), 0.24], [orange, GREY, DARK][index % 3], "bottom");
  }
  // Drums and a wire cage of shelves between the frame and the pillar.
  for (const [x, z, paint] of [[84.8, -0.9, TEAL], [85.3, 0.2, TEAL], [84.9, 7.4, TEAL], [79.2, 7.2, PAINTS.blue(IN)]]) {
    barrel(w, [x, 0, z], 0.44, 1.15, paint);
  }
  w.quad([83.4, 0.1, -0.5], [83.4, 0.1, -2.6], [83.4, 3.2, -2.6], [83.4, 3.2, -0.5], look("net", [0.5, 0.5, 0.5], IN));
  rack(w, [83.8, 0, -1.6], [1, 0], [2.2, 3], 441, IN);
  crate(w, [84.4, 0, -3.8], [1.4, 1, 1.2], GREY, 0.1);
  crate(w, [84.4, 1, -3.8], [1, 0.5, 0.9], PAINTS.blue(IN), -0.2);
  // A brown chest with many drawers beside the pillar.
  w.box([84.2, 0.9, -5.4], [1, 1.8, 2.4], look("shutter", [0.3, 0.26, 0.2], IN), "bottom");
  w.pipe([[84.6, 0.05, 1], [86, 0.05, 2.4], [84.9, 0.05, 4.4], [86.6, 0.05, 6.4], [84.4, 0.05, 8.6]], 0.05, PAINTS.black(IN), [4, 5, 7][w.detail]);
  lowerFloor(w, shine);
  return shine;
});
