// Explore: the Courtyard in the Tower of Destiny 2: its painted floor, the bridge over the
// landing, and the balcony where Zavala stands. What is in its middle is in
// tower-two-court-monument.js and tower-two-court-garden.js.
import { BAY, BRIDGE, COURT, GALLERY, LEVELS, ZAVALA } from "./tower-two-plan.js";
import { DECK, GARDEN, MONUMENT, gardenEast, hollowAt } from "./tower-two-court-plan.js";
import { add } from "./tower-two-welder.js";
import { PAINTS, barrel, ceilingLamp, cone, crate, flags, flatRing, girder, look, lump, parapet, pipes, plane, sign, slab, stairs } from "./tower-two-parts.js";


// The west edge of the sunken bay at this z.
function bayEdge(z) {
  const away = Math.max(BAY.radius ** 2 - (z - BAY.z) ** 2, 0);
  return BAY.x - Math.sqrt(away);
}

// The floor in one level, open where the monument and the garden go down.
export function buildFloor(w) {
  const plaza = look("plaza", [0.6, 0.535, 0.555]);
  const { left, right, back, front } = COURT;
  slab(w, GALLERY.front, right, back, BAY.back, 0, plaza);
  slab(w, left, GALLERY.front, back, GALLERY.north, 0, PAINTS.court());
  // From here on in rows, whose edges follow the hollow, the hedges and the sunken bay.
  const hollow = [6, 9, 14][w.detail];
  const rows = [BAY.back, GARDEN.back, 14, 17, BAY.front, BAY.front + 0.001, 24, front];
  for (let index = 0; index <= hollow; index += 1) {
    const z = MONUMENT.z - MONUMENT.outer * Math.cos((index / hollow) * Math.PI);
    if (z < GARDEN.back) {
      rows.push(z);
    }
  }
  rows.sort((one, two) => {
    return one - two;
  });
  const westAt = (z, isBelow) => {
    if (z > GARDEN.back || (z === GARDEN.back && isBelow)) {
      return GARDEN.west;
    }
    return MONUMENT.x - hollowAt(z);
  };
  const eastAt = (z, isBelow) => {
    if (z > GARDEN.back || (z === GARDEN.back && isBelow)) {
      return gardenEast(z);
    }
    return MONUMENT.x + hollowAt(z);
  };
  const farAt = (z) => {
    if (z > BAY.front) {
      return right;
    }
    return bayEdge(z);
  };
  const piece = (from, to, edges) => {
    const places = [[edges[0], 0, to], [edges[1], 0, to], [edges[2], 0, from], [edges[3], 0, from]];
    w.quad(...places, plaza, places.map((place) => {
      return [place[0], place[2]];
    }));
  };
  for (let index = 0; index < rows.length - 1; index += 1) {
    const [from, to] = [rows[index], rows[index + 1]];
    piece(from, to, [GALLERY.front, westAt(to, false), westAt(from, true), GALLERY.front]);
    piece(from, to, [eastAt(to, false), farAt(to), farAt(from), eastAt(from, true)]);
  }
  slab(w, DECK.right, GALLERY.front, 29.2, front, 0.004, plaza);

  // Round lids in the floor.
  for (const [x, z] of [[-10.6, -5.6], [8.2, -6], [11.8, 32.6], [-3, -23], [12, -24]]) {
    flatRing(w, [x, 0.012, z], 0.02, 0.6, 0, Math.PI * 2, 18, PAINTS.dark());
    flatRing(w, [x, 0.02, z], 0.44, 0.5, 0, Math.PI * 2, 18, PAINTS.steel());
  }
  // The ochre path to the Hangar, with orange edges and a grating on both sides.
  const door = -13;
  slab(w, 21.2, right, door - 2.24, door + 2.24, 0.02, look("deck", [0.5, 0.33, 0.1]));
  for (const side of [-1, 1]) {
    slab(w, 21.2, right, door + side * 2.57 - 0.33, door + side * 2.57 + 0.33, 0.022, look("deck", [0.62, 0.62, 0.6]));
    slab(w, 21.2, right, door + side * 3.6 - 0.66, door + side * 3.6 + 0.66, 0.02, PAINTS.grate());
    w.box([(21.2 + right) / 2, 0.05, door + side * 4.4], [right - 21.2, 0.14, 0.18], PAINTS.rail(), "bottom");
  }
}

// The bridge from the gallery to the upper level in the east, which carries the big
// orange girder, and the landing under it.
export function buildBridge(w) {
  const shine = [];
  const { left, right, back, front, low, top } = BRIDGE;
  const cast = PAINTS.concrete();
  const under = PAINTS.shade(0.3);
  // Its deck and its dark belly with beams across.
  slab(w, left - 6, right + 6, back, front, top, look("deck", [0.36, 0.36, 0.38]));
  slab(w, left - 5, right + 5, back, front, low + 0.7, under);
  for (let index = -1; index <= 12; index += 1) {
    const x = left + ((right - left) * index) / 11;
    w.box([x, low + 0.38, (back + front) / 2], [0.34, 0.64, front - back - 0.6], PAINTS.dark(0.35), "top");
  }
  for (const z of [back + 2.6, (back + front) / 2, front - 2.6]) {
    w.box([(left + right) / 2, low + 0.22, z], [right - left + 9, 0.36, 0.5], PAINTS.dark(0.35), "top");
  }
  for (const x of [-11, -3.4, 4, 11.4]) {
    shine.push(ceilingLamp(w, [x, low + 0.03, front - 1.4], [1.5, 0.24], [1, 0.95, 0.86], { open: 0.4 }));
    shine.push(ceilingLamp(w, [x, low + 0.03, back + 1.6], [1.5, 0.24], [1, 0.95, 0.86], { open: 0.4 }));
  }
  // Its two faces: an orange girder with ribs over a grey beam.
  for (const [z, way] of [[front, 1], [back, -1]]) {
    const on = plane([left, 0, z], [way, 0]);
    const flip = (u) => {
      if (way > 0) {
        return u;
      }
      return -u;
    };
    const span = (one, two) => {
      return [Math.min(flip(one), flip(two)), Math.max(flip(one), flip(two))];
    };
    const long = right - left;
    lump(w, on, [...span(-4.9, long + 4.9), low, low + 0.52], -0.4, 0.24, PAINTS.shade());
    lump(w, on, [...span(-4.9, long + 4.9), low + 0.5, top + 0.28], -0.42, 0.06, PAINTS.orange());
    lump(w, on, [...span(-4.9, long + 4.9), top + 0.24, top + 0.44], -0.5, 0.3, PAINTS.dark());
    lump(w, on, [...span(-4.9, long + 4.9), low + 0.46, low + 0.58], -0.2, 0.34, PAINTS.dark());
    for (let index = 0; index <= 12; index += 1) {
      const u = (long * index) / 12;
      lump(w, on, [...span(u - 0.09, u + 0.09), low + 0.58, top + 0.24], 0, 0.26, PAINTS.orange());
    }
    pipes(w, [on(flip(-4.8), low + 0.14, 0.42), on(flip(long + 4.8), low + 0.14, 0.42)], 2, 0.07, PAINTS.steel());
    // The rail on top.
    w.railing([[left - 5, top, z - way * 0.24], [right + 5, top, z - way * 0.24]], PAINTS.rail(), { high: 1.15, step: 2.4, bars: 3 });
  }
  // Its feet: slanted piers at both edges that lean in under it, with bands of white and
  // orange over a grey foot of ribbed steel. Between them it is open, so that the way from
  // the Hangar leads straight on into the Courtyard.
  const pale = look("concrete", [0.68, 0.68, 0.67]);
  const orange = look("concrete", [0.72, 0.19, 0.09]);
  const height = low + 0.6;
  for (const side of [-1, 1]) {
    let edge = right;
    if (side < 0) {
      edge = left;
    }
    for (const [from, way, reach, thick] of [[front - 0.2, 1, 3.1, 2.1], [back + 0.2, -1, 0.9, 1.1]]) {
      const ring = (y) => {
        const share = 1 - y / height;
        const lean = share * reach;
        const inner = edge - side * (0.9 + share * 0.9);
        const outer = edge + side * (3.3 + share * 0.5);
        const [near, far] = [from + way * lean, from + way * (lean * 0.8 - thick)];
        return [[outer, y, near], [inner, y, near], [inner, y, far], [outer, y, far]];
      };
      for (const [foot, head, paint] of [[0, 1.7, look("container", [0.42, 0.44, 0.48])], [1.7, 2.7, pale], [2.7, height, orange]]) {
        w.skin([ring(foot), ring(head)], paint, { isRound: true, sharp: 0.95 });
      }
      // A thick edge of steel runs up its corner on the open side.
      const place = (y) => {
        return add(ring(y)[1], [-side * 0.02, 0, way * 0.02]);
      };
      w.bar(place(0), place(height - 0.05), 0.24, 0.24, PAINTS.steel());
      const lamp = ring(2.3)[1];
      w.box([lamp[0], 2.3, lamp[2] - way * 0.7], [0.3, 0.36, 0.3], PAINTS.white());
    }
    // Boxes and pipes against its foot.
    crate(w, [edge + side * 1.2, 0, front + 4], [1.4, 1.1, 1], PAINTS.blue(0.8), 0.1);
    crate(w, [edge + side * 3, 0, front + 4.1], [1.2, 0.9, 1.6], PAINTS.white(0.8), 0.06);
  }
  // Up on the deck: bottles of gas, crates, poles with aerials, and flags.
  for (let index = 0; index < 9; index += 1) {
    barrel(w, [-10.6 + index * 0.62, top, back + 1.2 + (index % 2) * 0.4], 0.25, 1.5 + 0.2 * (index % 3), [PAINTS.white(), PAINTS.yellow(), PAINTS.orange()][index % 3]);
  }
  crate(w, [-3.4, top, back + 1.8], [2.4, 1.6, 1.8], PAINTS.orange(), 0.04);
  crate(w, [-3.6, top + 1.6, back + 1.9], [1.7, 0.9, 1.3], PAINTS.white(), 0.2);
  crate(w, [3.6, top, back + 1.7], [3, 1.3, 1.6], PAINTS.blue(), -0.03);
  crate(w, [8.2, top, front - 2], [1.6, 1.1, 1.2], PAINTS.white(), 0.3);
  for (const [x, z, high] of [[-13, back + 0.8, 6], [1, back + 0.7, 7.4], [12.6, back + 0.9, 5.2], [13.4, front - 0.9, 6.6]]) {
    w.turned([x, top, z], [0, 1, 0], [[0, 0.1], [high * 0.6, 0.07], [high, 0.03]], 6, PAINTS.dark());
    for (const level of [0.62, 0.8, 0.92]) {
      w.bar([x - 0.7 * (1.4 - level), top + high * level, z], [x + 0.7 * (1.4 - level), top + high * level, z], 0.05, 0.05, PAINTS.dark());
    }
  }
  const pole = [1, top + 6, back + 0.72];
  sign(w, [add(pole, [0.06, -1.1, 0]), add(pole, [2.3, -1.2, 0.2]), add(pole, [2.3, 0.1, 0.2]), add(pole, [0.06, 0.1, 0])], "vanguard", [0.6, 0.07, 0.06]);
  flags(w, [13.4, top + 6.2, front - 0.9], [20.5, 9.4, 1], 1.1, 3);

  // The open edge in the north, where ships came in.
  const edge = COURT.back;
  w.box([(COURT.left + COURT.right) / 2, -0.25, edge - 0.3], [COURT.right - COURT.left, 0.7, 0.6], PAINTS.steel());
  w.box([-2.2, 0.16, edge + 0.2], [35, 0.16, 0.5], look("hazard", [0.7, 0.5, 0.08]), "bottom");
  for (const x of [-18.6, 14.6]) {
    w.box([x, 1.1, edge + 0.8], [1.6, 2.2, 1.6], cast, "bottom");
    w.box([x, 2.32, edge + 0.8], [1.8, 0.24, 1.8], PAINTS.dark());
    shine.push([x, 2.7, edge + 0.8, 2.2, 1, 0.3, 0.16, -0.8]);
    w.box([x, 2.56, edge + 0.8], [0.3, 0.24, 0.3], look("lamp", [1, 0.25, 0.14], 0.8), "bottom");
  }
  w.railing([[COURT.left, 0, edge + 0.4], [-19.6, 0, edge + 0.4]], PAINTS.rail(), { high: 1.1, step: 2.2 });
  w.railing([[15.6, 0, edge + 0.4], [COURT.right, 0, edge + 0.4]], PAINTS.rail(), { high: 1.1, step: 2.2 });
  for (let index = 0; index < 6; index += 1) {
    shine.push([-15 + index * 5.4, 0.36, edge + 0.2, 1.1, 1, 0.8, 0.4, 0.5]);
  }
  for (const [x, z] of [[-15.6, -25.4], [-14.4, -25.9], [12.4, -25.2], [-20.6, -7.4]]) {
    cone(w, [x, 0, z], 1);
  }
  return shine;
}

// Zavala's balcony over the City, and the steps down to it.
export function buildEdge(w) {
  const shine = [];
  const { front } = COURT;
  const cast = PAINTS.cast();
  // Zavala's balcony: a plate of cast stone with a parapet, reached by broad steps
  // that come down from the left and from behind.
  const { left, right: far, back, front: end } = ZAVALA;
  const y = LEVELS.zavala;
  const middle = [(left + far) / 2, (back + end) / 2 + 0.3];
  slab(w, left, far, back, end, y, look("stone", [0.5, 0.46, 0.43]));
  w.box([(left + far) / 2, y - 0.9, (front + end) / 2 + 0.6], [far - left + 0.6, 1.7, end - front + 0.2], PAINTS.concrete(), "top");
  const half = 3.5;
  sign(w, [[middle[0] - half, y + 0.012, middle[1] + half], [middle[0] + half, y + 0.012, middle[1] + half], [middle[0] + half, y + 0.012, middle[1] - half], [middle[0] - half, y + 0.012, middle[1] - half]], "rosette", [0.46, 0.4, 0.36]);
  stairs(w, [(left + far) / 2, 0, front], [(left + far) / 2, y, back], far - left, 7, PAINTS.pale(), cast, y);
  shine.push(...parapet(w, [[left, y, back - 0.6], [left, y, end - 2.4], [left + 2.4, y, end], [far - 2.4, y, end], [far, y, end - 2.4], [far, y, back - 0.6]], cast, { high: 0.86, thick: 0.4, lamps: 2 }));
  // Its leaning rail, held away from the parapet by struts.
  const rails = [[left - 0.1, end - 2.4], [left + 2.4, end + 0.1], [far - 2.4, end + 0.1], [far + 0.1, end - 2.4]];
  for (let index = 0; index < 3; index += 1) {
    const [from, to] = [rails[index], rails[index + 1]];
    w.bar([from[0], y + 1.28, from[1]], [to[0], y + 1.28, to[1]], 0.26, 0.08, PAINTS.dark(), { hasEnds: true });
    for (const share of [0.1, 0.5, 0.9]) {
      const at = [from[0] + (to[0] - from[0]) * share, y + 1, from[1] + (to[1] - from[1]) * share];
      w.bar(at, add(at, [0, 0.28, 0]), 0.06, 0.06, PAINTS.dark());
    }
  }
  crate(w, [left + 0.9, y, back + 0.9], [1.2, 0.8, 0.8], PAINTS.blue(), 0.1);
  // The braces that carry it out over the City.
  for (const x of [left + 1, (left + far) / 2, far - 1]) {
    girder(w, [x, y - 1.6, end - 0.6], [x, -15, front - 0.4], 0.8, PAINTS.dark());
  }
  return shine;
}
