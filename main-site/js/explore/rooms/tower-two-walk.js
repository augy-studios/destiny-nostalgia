// Explore: the walk through the old tunnel in the Tower of Destiny 2, from the inner yard
// to the covered hall of the Bazaar: plaster vaults, lanterns, and a bay with a counter.
import { FOYER, LANE, LEVELS } from "./tower-two-plan.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, barrel, crate, lights, look, patch, pipes, plane, rack, slab, table } from "./tower-two-parts.js";
import { HUES, longLantern, pans } from "./tower-two-bazaar-parts.js";

const GROUND = LEVELS.bazaar;
const HALF = (LANE.right - LANE.turn) / 2;
const RISE = 2.25;
const DADO = 1.25;
const BAY = [6.4, 10.6];

// The tunnel: smooth old plaster between dark ribs over a dado, which rises to the north. In
// its right side is a bay with a lit counter.
export function buildLane(w) {
  const shine = [];
  const start = FOYER.back - 0.02;
  const long = start - LANE.front;
  const middle = (LANE.turn + LANE.right) / 2;
  const floorAtFar = (u) => {
    return GROUND + (LANE.rise * u) / long;
  };
  // u to the north, v over the floor, d to the right.
  const on = (u, v, d = 0) => {
    return [middle + d, floorAtFar(u) + v, start - u];
  };
  const steps = [10, 14, 22][w.detail];
  const profile = [];
  for (let index = 0; index <= steps; index += 1) {
    const turn = Math.PI - (Math.PI * index) / steps;
    profile.push([Math.cos(turn) * HALF, DADO + Math.sin(turn) * RISE]);
  }
  const lime = look("lime", [0.3, 0.26, 0.17], 0.12);
  const dado = look("lime", [0.3, 0.28, 0.19], 0.12);
  const stone = look("bazaarFlags", [0.22, 0.16, 0.12], 0.14);
  const kerb = HUES.kerb(0.2);
  const rib = look("steel", [0.2, 0.17, 0.14], 0.16);
  const row = (u, points, inset = 0) => {
    return points.map(([d, v]) => {
      return on(u, v - inset * Math.max((v - DADO) / RISE, 0), d * (1 - inset / HALF));
    });
  };
  // The part of the round ceiling that the bay takes away.
  const cut = profile.filter(([d, v]) => {
    return d < 0 || v > DADO + 1.2;
  });
  for (const [from, to, points] of [[0, BAY[0], profile], [...BAY, cut], [BAY[1], long, profile]]) {
    const pieces = Math.max(1, Math.round((to - from) / 3));
    w.skin(Array.from({ length: pieces + 1 }, (empty, index) => {
      return row(from + ((to - from) * index) / pieces, points);
    }), lime, { sharp: 0.3 });
  }
  for (const side of [-1, 1]) {
    for (const [from, to] of [[0, BAY[0]], BAY, [BAY[1], long]]) {
      if (side > 0 && from === BAY[0]) {
        continue;
      }
      const near = side * (HALF - 0.2);
      w.quad(on(from, 0, near), on(to, 0, near), on(to, DADO, near), on(from, DADO, near), dado, [[from, 0], [to, 0], [to, DADO], [from, DADO]]);
      w.quad(on(from, DADO, near), on(to, DADO, near), on(to, DADO + 0.03, side * HALF), on(from, DADO + 0.03, side * HALF), kerb);
      // A pale kerb along the floor with small white lamps on it.
      const kerbAt = side * (HALF - 0.55);
      w.bar(on(from, 0.02, kerbAt), on(to, 0.02, kerbAt), 0.7, 0.12, kerb, { hasEnds: true });
    }
  }
  for (const [u, side] of [[1.4, -1], [2.4, 1], [5.4, 1], [12, 1], [15.6, 1], [15, -1]]) {
    const at = on(u, 0.2, side * (HALF - 0.42));
    w.box(at, [0.18, 0.22, 0.28], PAINTS.black(0.3), "bottom");
    shine.push([at[0] - side * 0.14, at[1] + 0.02, at[2], 1, 1, 0.97, 0.88, 0.8]);
  }
  w.quad(on(0, 0, HALF), on(long, 0, HALF), on(long, 0, -HALF), on(0, 0, -HALF), stone);
  for (const u of [0.4, 3.2, BAY[0] - 0.16, BAY[1] + 0.16, 13.4, 16.4]) {
    w.skin([row(u - 0.11, profile), row(u - 0.11, profile, 0.09), row(u + 0.11, profile, 0.09), row(u + 0.11, profile)], rib, { sharp: 0.7 });
  }
  // The ends: the wall between the round ceiling and the square openings. The one to the
  // covered hall stops where the wall of the hall begins.
  for (const [u, high] of [[0, 4.4], [long, LANE.roof - 0.35 - floorAtFar(long)]]) {
    for (let index = 0; index < steps; index += 1) {
      const [one, two] = [profile[index], profile[index + 1]];
      w.quad(on(u, one[1], one[0]), on(u, two[1], two[0]), on(u, high, two[0]), on(u, high, one[0]), lime);
    }
  }
  shine.push(...tunnelBay(w, on, cut, lime, dado, kerb, stone));
  // Cables in a bundle along the crown, held by hoops, and strings of small lamps.
  for (let index = 0; index < [3, 5, 7][w.detail]; index += 1) {
    const d = -0.3 + index * 0.1;
    w.bar(on(0, DADO + RISE - 0.1 - 0.04 * (index % 2), d), on(long, DADO + RISE - 0.1 - 0.04 * (index % 2), d), 0.05, 0.05, PAINTS.black(0.2));
  }
  for (let u = 1; u < long; u += 2) {
    w.box(on(u, DADO + RISE - 0.13, 0), [1, 0.07, 0.07], rib);
  }
  const bulb = [1, 0.82, 0.5];
  shine.push(...lights(w, on(0.2, 3.1, -1.2), on(6, 2.9, 1.2), 0.3, bulb, { size: 0.5 }));
  shine.push(...lights(w, on(6, 2.9, 1.2), on(12, 3, -1), 0.3, bulb, { size: 0.5 }));
  shine.push(...lights(w, on(12, 3, -1), on(long, 3, 1), 0.3, bulb, { size: 0.5 }));
  // Lanterns in clusters at the sides.
  for (const [u, v, d, colour, size, strength] of [
    [1.6, 3, -1.7, [0.76, 0.9, 0.3], [0.42, 0.5], 0.6], [2, 2.5, -1.5, [1, 0.88, 0.5], [0.42, 0.46], 0.7], [2.3, 2.9, -1.3, [1, 0.8, 0.4], [0.36, 0.4], 0.8],
    [4.4, 2.9, 1.4, [1, 0.6, 0.26], [0.36, 0.44], 0.7], [4.7, 2.4, 1.6, [1, 0.24, 0.1], [0.22, 0.8], 0.5],
    [8.2, 3, -0.8, [1, 0.24, 0.1], [0.3, 0.6], 0.5], [8.8, 3.1, -0.2, [0.5, 0.9, 0.36], [0.24, 0.4], 0.6],
    [12.6, 2.7, 2, [0.86, 0.8, 0.1], [0.24, 0.9], 0.46], [15.4, 3, 0.9, [1, 0.7, 0.34], [0.32, 0.44], 0.7],
  ]) {
    shine.push(longLantern(w, on(u, v, d), colour, size, strength * 0.5));
  }
  pans(w, on(2.6, 2.3, -2.2), [1, 0], 4, 401, 0.2);
  pans(w, on(12, 2.7, 2.3), [-1, 0], 3, 402, 0.2);
  tunnelLoads(w, on);
  // The roofs over it.
  const over = 3.2;
  slab(w, FOYER.left - 2, FOYER.right, LANE.front - 0.4, FOYER.back, over, PAINTS.shade());
  patch(w, plane([FOYER.right, 0, FOYER.back], [0, -1]), [0, FOYER.back - LANE.back + 2.8, GROUND, over], PAINTS.concrete());
  patch(w, plane([FOYER.right, 0, LANE.back - 2.8], [-1, 0]), [0, FOYER.right + 73, LEVELS.wall, 5.1], PAINTS.concrete());
  crate(w, [-68, over, -5], [3, 1.6, 2.4], PAINTS.white(), 0);
  crate(w, [-64.6, over, -12], [2, 2, 2], PAINTS.steel(), 0.1);
  barrel(w, [-52, over, -8], 1.1, 2.4, PAINTS.steel());
  pipes(w, [[-70, over + 0.3, -1], [-48, over + 0.3, -1]], 3, 0.16, PAINTS.steel(), [0, 0, 0.5]);
  return shine;
}

// The bay in the tunnel's right side, with a counter, pots and a warm lamp in it.
function tunnelBay(w, on, cut, lime, dado, kerb, stone) {
  const shine = [];
  const [from, to] = BAY;
  const [near, high] = cut[cut.length - 1];
  const far = HALF + 2.2;
  w.quad(on(from, high, near), on(to, high, near), on(to, high, far), on(from, high, far), lime);
  w.quad(on(from, 0, far), on(to, 0, far), on(to, high, far), on(from, high, far), lime);
  w.quad(on(from, 0.004, HALF - 0.2), on(to, 0.004, HALF - 0.2), on(to, 0.004, far), on(from, 0.004, far), stone);
  for (const u of [from, to]) {
    w.quad(on(u, 0, HALF - 0.2), on(u, 0, far), on(u, high, far), on(u, high, HALF - 0.2), lime);
    w.quad(on(u, 0, HALF - 0.2), on(u, 0, HALF - 0.9), on(u, 0.08, HALF - 0.9), on(u, 0.08, HALF - 0.2), kerb);
  }
  const counter = on((from + to) / 2, 0.5, far - 0.7);
  w.box(counter, [0.9, 1, to - from - 0.8], dado, "bottom");
  w.box(add(counter, [0, 0.54, 0]), [1.1, 0.08, to - from - 0.6], kerb);
  for (let index = 0; index < 7; index += 1) {
    const at = add(counter, [0.3 * (chanceAt(index, 1, 411) - 0.5), 0.58, -1.4 + index * 0.46]);
    w.turned(at, [0, 1, 0], [[0, 0.09], [0.14 + 0.1 * chanceAt(index, 2, 411), 0.14], [0.32, 0.05], [0.36, 0.07], [0.37, 0.01]], [6, 9, 12][w.detail], look("brass", [[0.56, 0.36, 0.2], [0.3, 0.32, 0.3]][index % 2], 0.4));
  }
  const lamp = add(counter, [0, 1.6, 0]);
  shine.push(longLantern(w, add(lamp, [-0.2, 0.1, 0.8]), [1, 0.76, 0.36], [0.3, 0.34], 0.9));
  return shine;
}

// Sacks, dark chests and boxes on the left of the tunnel.
function tunnelLoads(w, on) {
  const sack = look("cloth", [0.46, 0.36, 0.25], 0.2);
  const chest = look("steel", [0.16, 0.13, 0.12], 0.2);
  for (const [u, v, d, size] of [[8.4, 0.08, -1.9, [1.1, 0.9, 1.9]], [8.5, 0.98, -1.9, [1, 0.86, 1.8]], [13.8, 0.08, -2, [0.9, 0.7, 1.3]]]) {
    crate(w, on(u, v, d), size, chest, 0);
  }
  for (const [u, v, d, turn] of [[8.6, 1.86, -1.9, 0.1], [8.2, 2.1, -1.9, -0.1], [6.8, 0.1, -1.9, 0.2], [6.9, 0.36, -2, 0], [6.7, 0.6, -1.9, 0.14], [10.2, 0.1, -2, -0.1], [10.3, 0.36, -2, 0.1], [11, 0.1, -1.8, 0.3]]) {
    const at = on(u, v + 0.12, d);
    w.within(at, [Math.cos(turn), 0, Math.sin(turn)], [0, 1, 0], [-Math.sin(turn), 0, Math.cos(turn)], () => {
      w.skin([-0.62, -0.5, 0, 0.5, 0.62].map((along) => {
        const size = 1 - 0.7 * (Math.abs(along) / 0.62) ** 6;
        return [[-0.3, -0.08], [-0.3, 0.08], [0, 0.15], [0.3, 0.08], [0.3, -0.08], [0, -0.13]].map(([side, up]) => {
          return [side * size, up * size, along];
        });
      }), sack, { isRound: true, sharp: 0.1 });
    });
  }
  table(w, on(3.6, 0.06, 1.9), [0.8, 0.7, 1.3], PAINTS.steel(0.3));
  crate(w, on(5, 0.06, 1.95), [0.7, 0.5, 0.9], look("steel", [0.4, 0.08, 0.06], 0.3), 0);
  rack(w, on(14.6, 0.06, 2.1), [-1, 0], [2, 2], 421, 0.2);
}
