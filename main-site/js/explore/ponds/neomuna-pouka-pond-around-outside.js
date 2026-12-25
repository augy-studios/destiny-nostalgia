// Explore: the outside of the Hall of Heroes (see neomuna-pouka-pond-around.js): its
// roofs with the long skylight, its walls and the tower it stands on, the landing deck
// before the way in, the city of Neomuna round it, and Neptune's sky.
//
// No picture shows the hall from outside. Its roofs follow the deck at the Striders'
// Gate, and the city the game's own wide views of Neomuna.

import { shownCode } from "../../fishing/scene-paintings.js";
import { neomunaPoukaPondLook } from "../../fishing/ponds/neomuna-pouka-pond-look.js";
import { HALL, MEMORIAL, PASSAGE, SKYLIGHT } from "./neomuna-pouka-pond-around-plan.js";
import { VEIL } from "./neomuna-pouka-pond-around-look.js";
import { KIND, ZONE, frameRound, fillOutline, lookLike, planeOf, roundedOutline, shade } from "./neomuna-pouka-pond-around-shapes.js";

const FULL_TURN = Math.PI * 2;
// How far down the hall's tower goes, into the haze.
const TOWER_FOOT = -118;
export const ROOF = { hall: 10.9, memorial: 28.6, passage: 7.2, skylight: 12.86 };
// The landing deck before the way in: [from x, to x, from z, to z].
export const DECK = [-63, -33.4, -9, 25];

const PLATE = { colour: [170, 176, 192], kind: KIND.grain, tile: 3.2, zone: ZONE.outside };
const PLATE_DARK = lookLike(PLATE, { colour: [74, 72, 96] });
const JOINT = lookLike(PLATE, { colour: [38, 38, 54] });
// The gaps between roof plates are paler than those in walls, or they flicker from afar.
const ROOF_JOINT = lookLike(PLATE, { colour: [98, 100, 134] });
const QUILT = { colour: [150, 156, 204], kind: KIND.mat, tile: 4.4, zone: ZONE.outside };
const RED = lookLike(PLATE, { colour: [164, 62, 84] });
const NEON = { colour: [84, 240, 236], kind: KIND.grain, tile: 9, zone: ZONE.glowing };
const NEON_PINK = lookLike(NEON, { colour: [255, 84, 150] });
const NEON_ORANGE = lookLike(NEON, { colour: [255, 128, 62] });

// A look with its colour made `times` as bright.
function shadeLook(look, times) {
  return lookLike(look, { colour: shade(look.colour, times) });
}

/* ------------------------------------------------------------------ */
/* Roofs and walls                                                      */
/* ------------------------------------------------------------------ */

// A roof of large plates with joints between them, each a little higher or lower. Holes
// are left out: `isOpen(x, z)` tells where.
function addPlatedRoof(works, area, top, size, isOpen) {
  const [fromX, toX, fromZ, toZ] = area;
  const columns = Math.max(1, Math.round((toX - fromX) / size));
  const rows = Math.max(1, Math.round((toZ - fromZ) / size));
  const wide = (toX - fromX) / columns;
  const deep = (toZ - fromZ) / rows;
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      const x = fromX + column * wide;
      const z = fromZ + row * deep;
      if (isOpen(x + wide / 2, z + deep / 2)) {
        continue;
      }
      let look = QUILT;
      const chance = works.random();
      if (chance < 0.2) {
        look = PLATE;
      } else if (chance < 0.27) {
        look = PLATE_DARK;
      }
      const up = top + works.random() * 0.07;
      works.box([x + 0.04, top - 0.3, z + 0.04], [x + wide - 0.04, up, z + deep - 0.04], shadeLook(look, 0.86 + works.random() * 0.24), 0.05);
    }
  }
  works.flat([[fromX, top - 0.1, fromZ], [toX, top - 0.1, fromZ], [toX, top - 0.1, toZ], [fromX, top - 0.1, toZ]], ROOF_JOINT);
}

// An outer wall between two heights along one side of a block: plates of uneven width that
// stand out by turns, joints, ribs, vents and a few strips of light.
function addOuterWall(works, plane, long, foot, top) {
  works.flat([plane.at(0, foot, 0), plane.at(long, foot, 0), plane.at(long, top, 0), plane.at(0, top, 0)], PLATE_DARK);
  // Larger plates where the picture has to be cheap.
  const stretch = works.pick(1.85, 2.6, 5.6);
  let place = 0;
  while (place < long - 0.4) {
    const wide = Math.min(long - place, (2.4 + works.random() * 4.4) * stretch);
    let up = foot;
    while (up < top - 0.4) {
      const high = Math.min(top - up, (1.8 + works.random() * 5) * stretch);
      const chance = works.random();
      const out = 0.1 + works.random() * 0.34;
      if (chance < 0.1) {
        // A deep bay with a grille in it.
        works.box(plane.at(place + 0.3, up + 0.3, 0), plane.at(place + wide - 0.3, up + high - 0.2, 0.06), JOINT, 0.02);
        const bars = works.pick(6, 3, 0);
        for (let bar = 0; bar < bars; bar += 1) {
          const at = up + 0.45 + (bar / bars) * (high - 0.8);
          works.box(plane.at(place + 0.35, at, 0.05), plane.at(place + wide - 0.35, at + 0.12, 0.3), PLATE_DARK, 0.03);
        }
      } else {
        let look = PLATE;
        if (chance < 0.34) {
          look = PLATE_DARK;
        } else if (chance < 0.4 && wide * high < 45) {
          look = RED;
        }
        works.box(plane.at(place + 0.05, up + 0.05, -0.1), plane.at(place + wide - 0.05, up + high - 0.05, out), shadeLook(look, 0.78 + works.random() * 0.34), 0.07);
        if (works.detail > 0 && works.random() < 0.25 && high > 2) {
          const across = place + 0.5 + works.random() * Math.max(0.1, wide - 1);
          works.box(plane.at(across - 0.12, up + 0.3, out), plane.at(across + 0.12, up + high - 0.3, out + 0.12), PLATE_DARK, 0.03);
        }
      }
      up += high;
    }
    place += wide;
  }
}

// The four outer walls round a block, each named by the way it looks.
function addBlock(works, area, foot, top, sides) {
  const [fromX, toX, fromZ, toZ] = area;
  const planes = {
    west: [planeOf([fromX, 0, fromZ], [0, 0, 1], [0, 1, 0], [-1, 0, 0]), toZ - fromZ],
    east: [planeOf([toX, 0, fromZ], [0, 0, 1], [0, 1, 0], [1, 0, 0]), toZ - fromZ],
    north: [planeOf([fromX, 0, fromZ], [1, 0, 0], [0, 1, 0], [0, 0, -1]), toX - fromX],
    south: [planeOf([fromX, 0, toZ], [1, 0, 0], [0, 1, 0], [0, 0, 1]), toX - fromX],
  };
  for (const side of sides) {
    addOuterWall(works, planes[side][0], planes[side][1], foot, top);
  }
}

// A low wall with a cap round the edge of a roof, broken by gaps for the drains.
function addParapet(works, area, top) {
  const [fromX, toX, fromZ, toZ] = area;
  for (const [from, to] of [[[fromX, fromZ], [toX, fromZ]], [[toX, fromZ], [toX, toZ]], [[toX, toZ], [fromX, toZ]], [[fromX, toZ], [fromX, fromZ]]]) {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const pieces = Math.round(long / works.pick(7, 7, 16));
    for (let piece = 0; piece < pieces; piece += 1) {
      const start = (piece + 0.01) / pieces;
      const end = (piece + 0.99) / pieces;
      const here = [from[0] + (to[0] - from[0]) * start, from[1] + (to[1] - from[1]) * start];
      const there = [from[0] + (to[0] - from[0]) * end, from[1] + (to[1] - from[1]) * end];
      const high = 0.62 + works.random() * 0.12;
      works.box([Math.min(here[0], there[0]) - 0.24, top - 0.4, Math.min(here[1], there[1]) - 0.24], [Math.max(here[0], there[0]) + 0.24, top + high, Math.max(here[1], there[1]) + 0.24], shadeLook(PLATE, 0.8 + works.random() * 0.26), 0.08);
    }
  }
}

// What stands about on the roofs: boxes with drawers, vents, pipes, masts and plant pots.
function addRoofThings(works) {
  const boxes = [[-11.6, 24, 2.6, 1.5, 1.6, 0.2], [10.4, 27.4, 3.4, 1.1, 2.2, -0.3], [-12.2, -14, 2, 1.8, 3.4, 0], [11.9, -19.5, 4, 1.3, 2.4, 0.1], [-10.9, 27.2, 1.2, 0.9, 1.2, 0.7]];
  for (const [x, z, wide, high, deep, turn] of boxes.slice(0, works.pick(5, 5, 2))) {
    works.box([x - wide / 2, ROOF.hall, z - deep / 2], [x + wide / 2, ROOF.hall + high, z + deep / 2], shadeLook(PLATE, 0.96), 0.1, turn);
    works.box([x - wide / 2 + 0.12, ROOF.hall + high - 0.02, z - deep / 2 + 0.12], [x + wide / 2 - 0.12, ROOF.hall + high + 0.08, z + deep / 2 - 0.12], PLATE_DARK, 0.05, turn);
    for (let drawer = 1; drawer < works.pick(4, 4, 1); drawer += 1) {
      works.box([x - wide / 2 - 0.02, ROOF.hall + (high * drawer) / 4 - 0.02, z - deep / 2 - 0.02], [x + wide / 2 + 0.02, ROOF.hall + (high * drawer) / 4 + 0.02, z + deep / 2 + 0.02], JOINT, 0, turn);
    }
  }
  // Round vents.
  for (const [x, z, radius] of [[-9.4, -20, 1.2], [4.2, -20.8, 1.1], [0.4, 25.2, 1.5]]) {
    works.pot([x, ROOF.hall, z], [[radius, 0, PLATE_DARK], [radius, 0.5, PLATE], [radius * 1.12, 0.58, PLATE], [radius * 1.12, 0.7, PLATE_DARK], [radius * 0.9, 0.74, JOINT], [radius * 0.86, 0.5, JOINT], [0.02, 0.44, undefined]], works.pick(26, 14, 8));
    for (let blade = 0; blade < works.pick(5, 4, 0); blade += 1) {
      const turn = (blade / 5) * FULL_TURN;
      works.box([x - radius * 0.86, ROOF.hall + 0.56, z - 0.06], [x + radius * 0.86, ROOF.hall + 0.62, z + 0.06], PLATE_DARK, 0.01, turn);
    }
  }
  // Pipes along the roof, and masts with lights.
  for (const z of [-24.6, -24.1, -23.7].slice(0, works.pick(3, 3, 1))) {
    works.bar([[-14.8, ROOF.hall + 0.3, z], [-6, ROOF.hall + 0.34, z], [6, ROOF.hall + 0.28, z], [14.6, ROOF.hall + 0.3, z]], 0.14, 0.14, 6, works.pick(8, 6, 5), PLATE_DARK);
  }
  for (const [x, z, foot, high] of [[-14.6, 31.6, ROOF.hall, 9], [14.2, -26, ROOF.hall, 12], [71, -15, ROOF.memorial, 16], [70, 31, ROOF.memorial, 11], [23, 33, ROOF.memorial, 8]].slice(0, works.pick(5, 5, 3))) {
    works.bar([[x, foot, z], [x, foot + high * 0.6, z], [x, foot + high, z]], 0.16, 0.04, 3, 6, PLATE_DARK);
    works.box([x - 0.6, foot + high * 0.5, z - 0.04], [x + 0.6, foot + high * 0.5 + 0.08, z + 0.04], PLATE_DARK);
    works.box([x - 0.08, foot + high, z - 0.08], [x + 0.08, foot + high + 0.18, z + 0.08], NEON_PINK);
  }
}

// The raised rim and the ridge of the skylight, with glass between.
function addSkylightRoof(works, veils) {
  const { fromX, toX, fromZ, toZ } = SKYLIGHT;
  const up = ROOF.skylight;
  // The curb round it stands a finger behind the walls of the shaft in the hall.
  const gap = 0.03;
  for (const [from, to] of [[[fromX - 0.6, fromZ - 0.6], [fromX - gap, toZ + 0.6]], [[toX + gap, fromZ - 0.6], [toX + 0.6, toZ + 0.6]], [[fromX - 0.6, fromZ - 0.6], [toX + 0.6, fromZ - gap]], [[fromX - 0.6, toZ + gap], [toX + 0.6, toZ + 0.6]]]) {
    works.box([from[0], ROOF.hall - 0.3, from[1]], [to[0], up, to[1]], PLATE, 0.1);
  }
  for (const side of [-1, 1]) {
    for (let pane = 0; pane < 6; pane += 1) {
      const from = fromZ + ((toZ - fromZ) * pane) / 6;
      const to = fromZ + ((toZ - fromZ) * (pane + 1)) / 6;
      veils.add([[side * toX, up, from], [side * toX, up, to], [0, up + 1.5, to], [0, up + 1.5, from]], VEIL.glass);
    }
    for (let rib = 0; rib <= 6; rib += 1) {
      const z = fromZ + ((toZ - fromZ) * rib) / 6;
      works.bar([[side * toX, up, z], [side * toX * 0.5, up + 0.75, z], [0, up + 1.5, z]], 0.09, 0.09, 2, 5, PLATE_DARK);
    }
  }
  works.bar([[0, up + 1.52, fromZ - 0.1], [0, up + 1.52, (fromZ + toZ) / 2], [0, up + 1.52, toZ + 0.1]], 0.13, 0.13, 2, 6, PLATE_DARK);
  for (const z of [fromZ, toZ]) {
    veils.add([[fromX, up, z], [toX, up, z], [0.01, up + 1.5, z], [-0.01, up + 1.5, z]], VEIL.glass);
  }
}

// The shell of the hall, the memorial room and the passage, and the tower under them.
function addShellOutside(works, veils) {
  works.use("outside", true, true);
  const out = 0.95;
  const hall = [-HALL.sideX - out, HALL.sideX + out, HALL.pondBackZ - out, HALL.backZ + out];
  const memorial = [MEMORIAL.fromX - 0.55, MEMORIAL.toX + 1, MEMORIAL.z - MEMORIAL.halfWide - 1, MEMORIAL.z + MEMORIAL.halfWide + 1];
  const passage = [PASSAGE.fromX - 0.4, -HALL.sideX - out, PASSAGE.z - PASSAGE.halfWide - 0.45, PASSAGE.z + PASSAGE.halfWide + 0.45];
  addPlatedRoof(works, hall, ROOF.hall, works.pick(4, 5, 10), (x, z) => { return x > SKYLIGHT.fromX - 1.2 && x < SKYLIGHT.toX + 1.2 && z > SKYLIGHT.fromZ - 1.2 && z < SKYLIGHT.toZ + 1.2; });
  addPlatedRoof(works, passage, ROOF.passage, 4, () => { return false; });
  addPlatedRoof(works, memorial, ROOF.memorial, works.pick(5.6, 7, 14), (x, z) => { return Math.hypot(x - 47, z - MEMORIAL.z) < 11.4; });
  addBlock(works, hall, TOWER_FOOT * 0.16, ROOF.hall - 0.02, ["north", "south"]);
  // The west side stands open where the passage joins it.
  const west = [hall[0], hall[0] + 1];
  addBlock(works, west.concat([hall[2], passage[2]]), TOWER_FOOT * 0.16, ROOF.hall - 0.02, ["west"]);
  addBlock(works, west.concat([passage[3], hall[3]]), TOWER_FOOT * 0.16, ROOF.hall - 0.02, ["west"]);
  addBlock(works, west.concat([passage[2], passage[3]]), ROOF.passage - 0.3, ROOF.hall - 0.02, ["west"]);
  addBlock(works, memorial, TOWER_FOOT * 0.16, ROOF.memorial - 0.02, ["east", "north", "south"]);
  addBlock(works, memorial, ROOF.hall, ROOF.memorial - 0.02, ["west"]);
  addBlock(works, passage, -6, ROOF.passage - 0.02, ["north", "south"]);
  // The hall reaches further north than the memorial room, which reaches further south.
  const step = memorial[0] - 0.12;
  addBlock(works, [hall[1] - 0.1, step, hall[2], memorial[2] + 0.5], TOWER_FOOT * 0.16, ROOF.hall - 0.02, ["north", "east"]);
  works.box([hall[1] - 0.2, ROOF.hall - 0.6, hall[2]], [step, ROOF.hall - 0.04, memorial[2]], PLATE_DARK);
  addBlock(works, [memorial[0], memorial[0] + 1, hall[3] - 0.1, memorial[3]], TOWER_FOOT * 0.16, ROOF.hall, ["west"]);
  // The gap between the hall and the memorial room, roofed over.
  works.box([hall[1] - 0.2, ROOF.hall - 0.6, memorial[2]], [memorial[0] + 0.2, ROOF.hall - 0.04, hall[3]], PLATE_DARK);
  for (const z of [memorial[2] + 0.4, hall[3]]) {
    works.flat([[hall[1] - 0.1, TOWER_FOOT * 0.16, z], [memorial[0] + 0.1, TOWER_FOOT * 0.16, z], [memorial[0] + 0.1, ROOF.hall, z], [hall[1] - 0.1, ROOF.hall, z]], PLATE_DARK);
  }
  addParapet(works, hall, ROOF.hall);
  addParapet(works, memorial, ROOF.memorial);
  addSkylightRoof(works, veils);
  // The round light of the memorial room, under a flat dome of glass.
  const sides = works.pick(40, 28, 16);
  works.pot([47, 0, MEMORIAL.z], [[14.6, ROOF.memorial - 0.6, PLATE], [14.4, ROOF.memorial + 0.7, PLATE], [14.0, ROOF.memorial + 0.9, PLATE_DARK], [12.6, ROOF.memorial + 0.9, NEON], [12.5, ROOF.memorial + 0.8, undefined]], sides);
  for (let pane = 0; pane < 12; pane += 1) {
    const from = (pane / 12) * FULL_TURN;
    const to = ((pane + 1) / 12) * FULL_TURN;
    const rim = [from, to].map((turn) => { return [47 + Math.cos(turn) * 12.6, ROOF.memorial + 0.85, MEMORIAL.z + Math.sin(turn) * 12.6]; });
    const top = [to, from].map((turn) => { return [47 + Math.cos(turn) * 2.4, ROOF.memorial + 3.2, MEMORIAL.z + Math.sin(turn) * 2.4]; });
    veils.add([rim[0], rim[1], top[0], top[1]], VEIL.glass);
    works.bar([rim[0], [(rim[0][0] + top[1][0]) / 2, ROOF.memorial + 2.4, (rim[0][2] + top[1][2]) / 2], top[1]], 0.11, 0.09, 3, 5, PLATE_DARK);
  }
  works.pot([47, ROOF.memorial, MEMORIAL.z], [[2.6, 3.0, PLATE_DARK], [2.6, 3.4, PLATE], [1.9, 3.7, PLATE_DARK], [0.02, 3.8, undefined]], works.pick(24, 16, 10));
  addRoofThings(works);
  // Strips of light along the edges, and the broad tower that it all stands on.
  works.box([hall[0] - 0.52, 8.4, hall[2]], [hall[0] - 0.4, 8.56, -1], NEON);
  works.box([memorial[0] - 0.5, 25.4, memorial[2] + 2], [memorial[0] - 0.36, 25.6, memorial[3] - 2], NEON);
  works.box([memorial[0] + 4, 24.0, memorial[3] + 0.36], [memorial[1] - 8, 24.24, memorial[3] + 0.5], NEON_PINK);
  const windows = lookLike(PLATE, { colour: [62, 60, 86], kind: KIND.windows, tile: 3.4 });
  const middle = [28, 5];
  for (const [halfX, halfZ, foot, top] of [[50, 33, -40, -18.6], [44, 28, -82, -40], [52, 36, TOWER_FOOT, -82]]) {
    const outline = [[halfX, halfZ - 9], [halfX - 9, halfZ], [-halfX + 9, halfZ], [-halfX, halfZ - 9], [-halfX, -halfZ + 9], [-halfX + 9, -halfZ], [halfX - 9, -halfZ], [halfX, -halfZ + 9]].map((place) => { return [middle[0] + place[0], middle[1] + place[1]]; });
    works.prism(outline, foot, top, windows, 0, PLATE_DARK);
    works.prism(outline.map((place) => { return [middle[0] + (place[0] - middle[0]) * 1.02, middle[1] + (place[1] - middle[1]) * 1.03]; }), top - 1.2, top, PLATE, 0.2);
  }
}

// The deck before the way in, as at the Striders' Gate: quilted plates, long rails set in
// the floor, a low glass edge, a box with drawers, and pots with glowing palms.
function addLandingDeck(works, veils) {
  works.use("outside", true, true);
  const [fromX, toX, fromZ, toZ] = DECK;
  addPlatedRoof(works, DECK, 0.0, works.pick(3.8, 5, 12), () => { return false; });
  for (const z of [PASSAGE.z - 2.4, PASSAGE.z + 2.4]) {
    works.box([fromX + 1, -0.1, z - 0.24], [toX, 0.12, z + 0.24], PLATE_DARK, 0.04);
    works.box([fromX + 1, 0.0, z - 0.05], [toX, 0.14, z + 0.05], lookLike(NEON, { colour: [150, 160, 230] }));
  }
  addBlock(works, DECK, -9, -0.32, ["west", "north", "south"]);
  works.prism([[fromX + 6, fromZ + 5], [toX + 6, fromZ + 5], [toX + 6, toZ - 5], [fromX + 6, toZ - 5]], -30, -9, PLATE_DARK, 0);
  works.flat([[fromX, -9, fromZ], [toX, -9, fromZ], [toX, -9, toZ], [fromX, -9, toZ]], JOINT);
  // Posts with glass between them, along three sides.
  const edge = [[toX, fromZ], [fromX, fromZ], [fromX, toZ], [toX, toZ]];
  for (let side = 0; side < 3; side += 1) {
    const here = edge[side];
    const there = edge[side + 1];
    const long = Math.hypot(there[0] - here[0], there[1] - here[1]);
    const posts = Math.round(long / works.pick(3.6, 3.6, 9));
    for (let post = 0; post <= posts; post += 1) {
      const place = [here[0] + ((there[0] - here[0]) * post) / posts, here[1] + ((there[1] - here[1]) * post) / posts];
      works.box([place[0] - 0.08, 0, place[1] - 0.08], [place[0] + 0.08, 1.12, place[1] + 0.08], PLATE_DARK, 0.03);
      if (post < posts && works.random() > 0.1) {
        const next = [here[0] + ((there[0] - here[0]) * (post + 1)) / posts, here[1] + ((there[1] - here[1]) * (post + 1)) / posts];
        veils.add([[place[0], 0.12, place[1]], [next[0], 0.12, next[1]], [next[0], 1.02, next[1]], [place[0], 1.02, place[1]]], VEIL.glass);
      }
    }
    works.bar([[here[0], 1.14, here[1]], [(here[0] + there[0]) / 2, 1.14, (here[1] + there[1]) / 2], [there[0], 1.14, there[1]]], 0.05, 0.05, 2, 5, PLATE);
  }
  // The box with drawers on wheels, and crates.
  works.box([-44.2, 0.16, 1.2], [-42.4, 1.5, 2.6], PLATE_DARK, 0.06, 0.4);
  works.box([-44.1, 0.3, 1.14], [-42.5, 1.42, 2.66], shadeLook(PLATE, 1.2), 0.04, 0.4);
  works.box([-44.25, 1.48, 1.15], [-42.35, 1.6, 2.65], PLATE, 0.05, 0.4);
  for (let drawer = 1; drawer < works.pick(5, 5, 1); drawer += 1) {
    works.box([-44.12, 0.3 + drawer * 0.22, 1.12], [-42.48, 0.32 + drawer * 0.22, 2.68], JOINT, 0, 0.4);
  }
  for (const [x, z, size, turn] of [[-58, 20, 1.6, 0.2], [-56.2, 21.2, 1.1, 0.7], [-58.2, 20.2, 0.9, 1.0], [-37, -6, 1.4, 0.1], [-36, 21.6, 1.2, 0.5]]) {
    works.box([x - size / 2, 0, z - size / 2], [x + size / 2, size * 0.8, z + size / 2], shadeLook(RED, 0.8 + works.random() * 0.5), 0.1, turn);
  }
  // Palms of light in round tubs.
  const palm = lookLike(NEON, { colour: [150, 236, 250] });
  const palms = [[-36.4, 1.0], [-36.4, 15], [-60, -6], [-60, 22]];
  for (const [x, z] of palms.slice(0, works.pick(4, 4, 2))) {
    works.pot([x, 0, z], [[1.5, 0, PLATE_DARK], [1.5, 0.5, PLATE_DARK], [1.4, 0.56, PLATE_DARK], [1.0, 0.56, PLATE_DARK], [0.9, 1.0, JOINT], [0.02, 1.0, undefined]], works.pick(24, 16, 9));
    works.pot([x, 0, z], [[1.62, 0.02, NEON], [1.62, 0.08, undefined]], works.pick(24, 16, 9));
    works.bar([[x, 0.9, z], [x + 0.1, 2.2, z], [x - 0.05, 3.4, z + 0.05]], 0.14, 0.08, 4, 6, palm);
    const fronds = works.pick(26, 14, 7);
    for (let frond = 0; frond < fronds; frond += 1) {
      const turn = (frond / fronds) * FULL_TURN * 2.38;
      const lift = 0.7 - (frond / fronds) * 1.5;
      const way = [Math.cos(turn), Math.sin(turn)];
      const long = 1.1 + works.random() * 0.5;
      const middle = [x + way[0] * long * 0.6, 3.5 + lift * 0.8 + 0.1, z + way[1] * long * 0.6];
      works.flat([[x, 3.4, z], [middle[0] - way[1] * 0.13, middle[1], middle[2] + way[0] * 0.13], [x + way[0] * long, 3.4 + lift - 0.2, z + way[1] * long], [middle[0] + way[1] * 0.13, middle[1], middle[2] - way[0] * 0.13]], shadeLook(palm, 0.6 + works.random() * 0.4));
    }
  }
  // The square frame of the door in the passage's outer wall, and lamps beside it.
  const plane = planeOf([PASSAGE.fromX - 0.4, 0, 0], [0, 0, 1], [0, 1, 0], [-1, 0, 0]);
  const door = roundedOutline(1.95, 1.95, 0.5, 4).map((place) => { return [PASSAGE.z + place[0], 1.95 + place[1]]; });
  frameRound(works, plane, door, [[0.6, 0, PLATE_DARK], [0.56, 0.4, PLATE_DARK], [0.3, 0.46, PLATE], [0.05, 0.4, JOINT], [-0.05, 0.1, undefined]]);
  for (const side of [-1, 1]) {
    const lamp = roundedOutline(0.09, 1.3, 0.09, 2).map((place) => { return [PASSAGE.z + side * 3.3 + place[0], 2.2 + place[1]]; });
    frameRound(works, plane, lamp, [[0.08, 0, PLATE_DARK], [0.06, 0.1, PLATE_DARK], [0, 0.06, undefined]]);
    fillOutline(works, plane, lamp, 0.05, NEON);
  }
}

/* ------------------------------------------------------------------ */
/* The city                                                             */
/* ------------------------------------------------------------------ */

// Paint for towers: all dark, tinted, so that the lit windows show.
const TOWER_PAINTS = [[46, 52, 82], [60, 50, 76], [40, 54, 84], [88, 56, 74], [52, 64, 94], [58, 46, 64]];

// A round tower of tall half drums with a gap between them, fins, and a cap.
function addDrumTower(works, x, z, foot, top, radius, paint) {
  const windows = lookLike(PLATE, { colour: paint, kind: KIND.windows, tile: 2.9 });
  const dark = lookLike(PLATE, { colour: shade(paint, 0.9), tile: 12 });
  const turned = works.random() * 6;
  const sides = works.pick(8, 5, 4);
  for (const half of [0, 1]) {
    const from = turned + half * Math.PI + 0.13;
    const high = top - half * (top - foot) * 0.06 * (1 + works.random());
    works.pot([x, 0, z], [[radius, foot, windows], [radius, high - radius * 0.35, dark], [radius * 1.05, high - radius * 0.3, dark], [radius * 1.05, high - radius * 0.1, dark], [radius * 0.84, high, dark], [0.1, high + radius * 0.1, undefined]], sides, [from, from + Math.PI - 0.26]);
    works.flat([0, 1, 2, 3].map((corner) => {
      const turn = from + [0, Math.PI - 0.26, Math.PI - 0.26, 0][corner];
      return [x + Math.cos(turn) * radius, [foot, foot, high, high][corner], z + Math.sin(turn) * radius];
    }), dark);
  }
  // A tall sign in the gap.
  const neon = [NEON, NEON_PINK, NEON_ORANGE, lookLike(NEON, { colour: [96, 120, 255] })][Math.floor(works.random() * 4)];
  works.box([x - radius * 0.99, foot, z - radius * 0.1], [x + radius * 0.99, top - radius, z + radius * 0.1], shadeLook(neon, 0.5), 0, -turned);
  const fins = works.pick(4, 2, 0);
  for (let fin = 0; fin < fins; fin += 1) {
    const turn = turned + 0.4 + (fin / fins) * FULL_TURN;
    const at = [x + Math.cos(turn) * radius, z + Math.sin(turn) * radius];
    works.box([at[0] - radius * 0.06, foot, at[1] - radius * 0.05], [at[0] + radius * 0.06, top - radius * (0.2 + works.random() * 0.8), at[1] + radius * 0.05], dark, 0, -turn);
  }
}

// A square tower of two or three slabs of different height, with a bright panel.
function addSlabTower(works, x, z, foot, top, half, paint) {
  const windows = lookLike(PLATE, { colour: paint, kind: KIND.windows, tile: 2.8 });
  const dark = lookLike(PLATE, { colour: shade(paint, 0.85), tile: 12 });
  const turn = Math.floor(works.random() * 4) * 0.4;
  const slabs = 2 + Math.floor(works.random() * 2);
  for (let slab = 0; slab < slabs; slab += 1) {
    const shift = (slab - (slabs - 1) / 2) * half * 0.95;
    const deep = half * (0.7 + works.random() * 0.5);
    const high = top - Math.abs(slab - 0.7) * (top - foot) * 0.13;
    const at = [x + Math.cos(turn) * shift, z - Math.sin(turn) * shift];
    works.box([at[0] - half * 0.42, foot, at[1] - deep], [at[0] + half * 0.42, high, at[1] + deep], windows, 0, turn);
    works.box([at[0] - half * 0.47, high, at[1] - deep * 1.05], [at[0] + half * 0.47, high + half * 0.16, at[1] + deep * 1.05], dark, half * 0.05, turn);
    if (works.random() < 0.6) {
      works.box([at[0] - half * 0.2, high, at[1] - deep * 0.4], [at[0] + half * 0.2, high + half * 0.5, at[1] + deep * 0.3], dark, 0, turn);
    }
    if (works.random() < 0.55) {
      works.bar([[at[0], high, at[1]], [at[0], high + half * 0.7, at[1]], [at[0], high + half * 1.5, at[1]]], half * 0.03, half * 0.01, 2, 4, dark);
    }
  }
  const sign = [NEON, NEON_PINK, NEON_ORANGE][Math.floor(works.random() * 3)];
  if (works.random() < 0.62) {
    const up = foot + (top - foot) * (0.45 + works.random() * 0.35);
    const face = half * 1.24;
    const plane = planeOf([x + Math.sin(turn) * face, up, z + Math.cos(turn) * face], [Math.cos(turn), 0, -Math.sin(turn)], [0, 1, 0], [Math.sin(turn), 0, Math.cos(turn)]);
    works.box([x - half * 0.4, up - half * 0.52, z - face], [x + half * 0.4, up + half * 0.52, z + face], shadeLook(sign, 0.55), 0, turn);
    for (let mark = 0; mark < works.pick(5, 3, 0); mark += 1) {
      const across = (works.random() - 0.5) * half * 0.6;
      const at = (works.random() - 0.5) * half * 0.8;
      works.flat([plane.at(across - half * 0.12, at, 0.3), plane.at(across + half * 0.12, at, 0.3), plane.at(across + half * 0.12, at + half * 0.07, 0.3), plane.at(across - half * 0.12, at + half * 0.07, 0.3)], shadeLook(sign, 1));
    }
  }
}

// Low blocks between the towers, whose roofs just rise out of the haze.
function addLowBlock(works, x, z, half, top, paint) {
  const windows = lookLike(PLATE, { colour: paint, kind: KIND.windows, tile: 4 });
  const dark = lookLike(PLATE, { colour: shade(paint, 1.3), tile: 12 });
  const turn = works.random() * 1.5;
  works.box([x - half, -112, z - half * 0.7], [x + half, top, z + half * 0.7], windows, 0, turn);
  works.box([x - half * 1.03, top, z - half * 0.73], [x + half * 1.03, top + 1.4, z + half * 0.73], dark, 0.5, turn);
  works.box([x - half * 0.4, top + 1, z - half * 0.3], [x + half * 0.2, top + 5 + works.random() * 5, z + half * 0.3], dark, 0, turn);
}

// Neomuna, all round: a cluster of high towers to the north-east, single ones elsewhere,
// low roofs between them, the round red stadium and the airships.
function addCity(works) {
  works.use("city", true, true);
  const taken = [];
  // A free place at this distance, or null after a few tries.
  function placeFor(near, far, gap, around) {
    for (let attempt = 0; attempt < 14; attempt += 1) {
      let turn = works.random() * FULL_TURN;
      if (around !== undefined) {
        turn = around + (works.random() + works.random() - 1) * 0.62;
      }
      const away = near + (far - near) * Math.sqrt(works.random());
      const x = 28 + Math.cos(turn) * away;
      const z = 5 + Math.sin(turn) * away;
      if (taken.every((other) => { return Math.hypot(other[0] - x, other[1] - z) > gap + other[2]; })) {
        taken.push([x, z, gap]);
        return [x, z, away];
      }
    }
    return null;
  }
  const paints = TOWER_PAINTS;
  // How many of a kind stand at which distance, how high and how wide.
  const crowds = [
    [works.pick(7, 6, 2), 120, 200, 18, [-26, 34], [10, 15], undefined], [works.pick(18, 11, 4), 190, 360, 22, [-10, 92], [12, 21], -0.9], [works.pick(18, 9, 3), 190, 420, 22, [-30, 56], [11, 19], undefined], [works.pick(30, 12, 6), 400, 640, 26, [10, 150], [14, 26], undefined],
  ];
  for (const [count, near, far, gap, tops, sizes, around] of crowds) {
    for (let tower = 0; tower < count; tower += 1) {
      const place = placeFor(near, far, gap, around);
      if (place === null) {
        continue;
      }
      const share = works.random();
      const top = tops[0] + (tops[1] - tops[0]) * share * share;
      const size = sizes[0] + (sizes[1] - sizes[0]) * works.random();
      const paint = shade(paints[Math.floor(works.random() * paints.length)], 0.86 + works.random() * 0.3);
      if (works.random() < 0.48) {
        addDrumTower(works, place[0], place[1], -112, top, size * 0.85, paint);
      } else {
        addSlabTower(works, place[0], place[1], -112, top, size, paint);
      }
    }
  }
  for (let block = 0; block < works.pick(80, 32, 7); block += 1) {
    const place = placeFor(92, 420, 11, undefined);
    if (place !== null) {
      addLowBlock(works, place[0], place[1], 12 + works.random() * 14, -92 + works.random() * 34, paints[block % paints.length]);
    }
  }
  // The stadium, round and red like a cushion, far to the south-west.
  const red = lookLike(PLATE, { colour: [196, 52, 58], tile: 9 });
  works.pot([-150, -70, 210], [[34, -30, PLATE_DARK], [38, 0, red], [46, 5, red], [49, 12, red], [46, 19, red], [36, 23, PLATE_DARK], [28, 18, undefined]], works.pick(40, 28, 16));
  works.pot([-150, -70, 210], [[38.4, -1.4, NEON_PINK], [38.4, -0.2, undefined]], works.pick(40, 28, 16));
  // Airships like flat lozenges, with a light under each.
  for (const [x, y, z, size] of [[150, 70, -210, 11], [-190, 46, -120, 9], [220, 58, 150, 10], [-90, 82, 260, 8]]) {
    works.pot([x, y, z], [[0.1, -size * 0.45, NEON], [size * 0.3, -size * 0.42, PLATE_DARK], [size, -size * 0.08, PLATE], [size, size * 0.06, PLATE_DARK], [size * 0.4, size * 0.4, PLATE_DARK], [0.1, size * 0.46, undefined]], works.pick(16, 12, 8));
  }
}

/* ------------------------------------------------------------------ */
/* The sky                                                              */
/* ------------------------------------------------------------------ */

const SKY_VERTEX = `
  varying vec3 vWay;
  void main() {
    vWay = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT = `
  uniform float time;
  varying vec3 vWay;
  float skyHash(vec2 point) {
    point = fract(point * vec2(123.34, 456.21));
    point += dot(point, point + 45.32);
    return fract(point.x * point.y);
  }
  float skyNoise(vec2 point) {
    vec2 cell = floor(point);
    vec2 blend = fract(point);
    blend = blend * blend * (3.0 - 2.0 * blend);
    return mix(mix(skyHash(cell), skyHash(cell + vec2(1.0, 0.0)), blend.x), mix(skyHash(cell + vec2(0.0, 1.0)), skyHash(cell + vec2(1.0, 1.0)), blend.x), blend.y);
  }
  float layers(vec2 point) {
    float total = 0.0;
    float weight = 0.5;
    for (int layer = 0; layer < 5; layer++) {
      total += weight * skyNoise(point);
      point = mat2(1.6, 1.2, -1.2, 1.6) * point + 3.7;
      weight *= 0.5;
    }
    return total;
  }
  void main() {
    vec3 way = normalize(vWay);
    float up = max(way.y, 0.0);
    // Broad bands of cloud that bend round one another, as if stirred.
    vec2 plan = way.xz / (up + 0.32) * 1.15;
    float turn = 1.4 * exp(-dot(plan - vec2(0.9, -1.1), plan - vec2(0.9, -1.1)) * 0.5);
    plan = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * plan;
    vec2 bend = vec2(layers(plan * 0.9 + time * 0.004), layers(plan * 0.9 + 9.3));
    float bands = layers(vec2(plan.x * 0.7 + plan.y * 0.4, plan.y * 2.1 - plan.x * 0.7) + bend * 2.6);
    float wisps = layers(vec2(plan.x * 1.3 + plan.y, plan.y * 6.0 - plan.x * 2.0) + bend * 4.0);
    vec3 colour = mix(vec3(0.05, 0.075, 0.20), vec3(0.18, 0.25, 0.48), smoothstep(0.32, 0.66, bands));
    colour = mix(colour, vec3(0.62, 0.67, 0.83), 0.72 * smoothstep(0.52, 0.80, bands + 0.24 * (wisps - 0.5)));
    colour = mix(colour, vec3(0.34, 0.28, 0.58), 0.4 * smoothstep(0.46, 0.70, bend.x));
    colour += vec3(0.42, 0.09, 0.15) * smoothstep(0.55, 0.78, bend.y) * smoothstep(0.55, 0.12, up) * 0.7;
    // Pale lavender at the horizon, with a thin bright line over the sea of haze.
    float low = exp(-up * 6.5);
    colour = mix(colour, vec3(0.38, 0.41, 0.58), low * 0.9);
    float fromBand = (up - 0.09) * 26.0;
    colour += vec3(0.20, 0.17, 0.18) * exp(-fromBand * fromBand) * (0.4 + 0.6 * bend.x);
    if (way.y < 0.0) {
      colour = mix(vec3(0.32, 0.345, 0.515), vec3(0.22, 0.25, 0.44), smoothstep(0.0, -0.4, way.y));
    }
    // The far city: three ranks of towers, each behind paler air, with light between them.
    float round = atan(way.z, way.x) / 6.2831853 + 0.5;
    for (int rank = 0; rank < 3; rank++) {
      float depth = float(rank);
      float many = 150.0 - depth * 34.0;
      float place = round * many + depth * 0.37;
      float tower = floor(place);
      float across = abs(fract(place) - 0.5);
      float one = skyHash(vec2(tower, depth + 2.0));
      float crowd = 0.45 + 0.9 * skyNoise(vec2(round * 13.0, depth * 5.0 + 1.0));
      float tall = (0.018 + 0.075 * one * one * one) * crowd * (0.8 + 0.25 * depth);
      float wide = 0.26 + 0.24 * skyHash(vec2(tower, depth + 7.0));
      // A narrower head on some, and a step in the roof on others.
      float head = tall * (1.0 - 0.16 * step(wide * 0.55, across) * step(0.4, fract(one * 9.0)));
      float inside = (1.0 - smoothstep(wide - 0.02, wide + 0.02, across)) * (1.0 - smoothstep(head - 0.001, head + 0.001, way.y));
      vec3 far = mix(vec3(0.33, 0.37, 0.55), vec3(0.15, 0.17, 0.32), depth * 0.5);
      far = mix(far, vec3(0.40, 0.44, 0.62), 0.6 * exp(-max(way.y, 0.0) * 60.0));
      vec2 pane = vec2(fract(place) * 14.0, way.y * 420.0);
      float lamp = step(0.86, skyHash(floor(pane) + tower)) * step(0.3, fract(pane.y)) * step(0.25, fract(pane.x));
      far += mix(vec3(0.25, 0.5, 0.6), vec3(0.7, 0.4, 0.35), step(0.6, one)) * lamp * (0.25 + 0.2 * depth);
      colour = mix(colour, far, inside * step(-0.02, way.y));
      // Shafts of coloured light that stand between the ranks.
      float shaft = pow(skyNoise(vec2(round * 60.0, depth * 9.0)), 5.0) * exp(-max(way.y, 0.0) * 16.0) * 0.5;
      colour += mix(vec3(0.05, 0.35, 0.65), vec3(0.45, 0.12, 0.45), skyNoise(vec2(round * 23.0, depth))) * shaft * step(0.0, way.y);
    }
    gl_FragColor = vec4(undoTone(clamp(colour, 0.0, 1.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Makes the material of Neptune's sky. `time` is a uniform in seconds.
export function makeSkyMaterial(THREE, time) {
  return new THREE.ShaderMaterial({
    uniforms: { time, dayLight: { value: 1 }, dayHaze: { value: 0 }, dayFlash: { value: 0 }, hazeColour: { value: new THREE.Color("#9a90a2") } },
    vertexShader: SKY_VERTEX,
    fragmentShader: shownCode({ exposure: neomunaPoukaPondLook.scene.exposure }) + SKY_FRAGMENT,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
}

// Builds everything out of doors. See-through things go to `veils`.
export async function addOutside(works, veils, breathe) {
  addShellOutside(works, veils);
  await breathe();
  addLandingDeck(works, veils);
  await breathe();
  addCity(works);
  await breathe();
}
