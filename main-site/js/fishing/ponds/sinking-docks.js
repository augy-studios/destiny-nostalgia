// Fishing: the scenery of the Sinking Docks, on Titan.
//
// You stand on the mesh deck at the edge of the Stormvogel, over the methane
// sea. The rig's own white tower fills the right side; the sinking deck of the
// Kemphaan points out over the swell, with the Poelruiter and an orange town on
// red legs behind it, and the glass dome of the Arcology crosses the sky.
//
// The deck, the tower and the sea are solid shapes. What is further off is
// painted on sheets that stand at their own depths: sinking-docks-arcology.js,
// sinking-docks-rigs.js and sinking-docks-kemphaan.js, in the worn steel of
// sinking-docks-steel.js. sinking-docks-parts.js paints what is close.
// Colours are written as they should look on the screen (scene-paintings.js).
//
// The sea runs up a beach that is hidden under the deck (scene-shore.js), so
// the deck ends in a raised walk the breaking waves stay behind, and its two
// ends (where that beach curves away) are raised platforms.

import { WATER_LEVEL } from "../scene-terrain.js";
import { joinGeometries } from "../scene-plants.js";
import { countFor } from "../scene-parts.js";
import { addPicture, brighten, makeBar, makeBox, makeDay, makeShownMaterial, shadeByLight, shownCode, textureFrom } from "../scene-paintings.js";
import { paintArcology } from "./sinking-docks-arcology.js";
import { paintKemphaan, paintUpperWorks } from "./sinking-docks-kemphaan.js";
import { sinkingDocksLook } from "./sinking-docks-look.js";
import { paintCargo, paintHullWall, paintNetting, paintSteel, paintTowerWall, placeInShot } from "./sinking-docks-parts.js";
import { paintOrangeRig, paintPoelruiter } from "./sinking-docks-rigs.js";
import { makeWear } from "./sinking-docks-steel.js";

/* ------------------------------------------------------------------ */
/* Numbers                                                              */
/* ------------------------------------------------------------------ */

// The deck: where the raised walk along its edge starts and ends, how high it
// is, and where the raised platforms at both ends start and stop (metres).
const WALK_TOP = 0.16;
const WALK_INNER_Z = -3.05;
const WALK_OUTER_Z = -4.9;
const PLATFORM_TOP = 0.5;
const PLATFORM_START_X = 7.6;
const PLATFORM_END_X = 19;

// The white tower: its left side, how round its corner is, its flat front and
// how far that runs (metres).
const TOWER_DEPTH = 16;
const TOWER_LEFT = placeInShot(1515, 600, TOWER_DEPTH)[0];
const TOWER_FRONT_Z = placeInShot(1515, 600, TOWER_DEPTH)[2];
const TOWER_CORNER = 2.3;
const TOWER_SIDE = 5;
// The corner turns this far short of a right angle (radians), so the side wall
// leans away to the right and stays out of the player's view.
const TOWER_LEAN = 0.54;
const TOWER_FRONT = 11.5;

// The colour of the haze that rain brings.
const HAZE_COLOUR = "#55695c";

/* ------------------------------------------------------------------ */
/* The far pictures                                                     */
/* ------------------------------------------------------------------ */

// The dome, the rigs and the works behind the tower, furthest first. Lightning
// (scene-weather.js, drawn at 1) strikes behind all but the dome; the line, the
// drops and the rain (3 and over) are in front. `wear` is the dirt they share.
function addFarPictures(THREE, context, day, wear) {
  const { settings, random, quality } = context;
  const share = countFor(quality, 1.25, 1, 0.62);
  const rows = [
    { picture: paintArcology(random, wear, countFor(quality, 0.8, 0.56, 0.36), countFor(quality, 1.7, 2.6, 4.5)), haze: 1, depthAt() { return 340; } },
    { picture: paintOrangeRig(random, wear, share), haze: 0.85, depthAt() { return 135; } },
    { picture: paintPoelruiter(random, wear, share), haze: 0.7, depthAt() { return 105; } },
    {
      picture: paintKemphaan(random, wear, share),
      haze: 0.42,
      depthAt(down) {
        return 74 - 22 * Math.min(1, Math.max(0, (down - 600) / 160));
      },
    },
    { picture: paintUpperWorks(random, wear, share * 0.8), haze: 0.2, depthAt() { return 25; } },
  ];
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const map = textureFrom(THREE, row.picture.canvas, false, countFor(quality, 4, 2, 1));
    const material = makeShownMaterial(THREE, settings, day, row.haze, { map, transparent: true, depthWrite: false });
    let order = 1.1 + index * 0.05;
    if (index === 0) {
      order = -20;
    }
    addPicture(THREE, context, placeInShot, row.picture, row.depthAt, order, material);
  }
}

/* ------------------------------------------------------------------ */
/* Solid steel                                                          */
/* ------------------------------------------------------------------ */

// Lays a texture over joined steel by where each point stands, a metre and a
// half to a tile, so nothing is stretched along the long pipes.
function layByPlace(THREE, geometry) {
  const position = geometry.getAttribute("position");
  const places = new Float32Array(position.count * 2);
  for (let index = 0; index < position.count; index += 1) {
    places[index * 2] = (position.getX(index) + position.getZ(index) * 0.35) / 1.5;
    places[index * 2 + 1] = (position.getY(index) * 1.6 + position.getZ(index) * 0.94) / 1.5;
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(places, 2));
  return geometry;
}

// A flat sheet of netting (metres to a side of its tile: 4) through four
// corners given anticlockwise from the near left, `light` bright.
function makeNet(THREE, corners, light) {
  const geometry = new THREE.BufferGeometry();
  const positions = [];
  const places = [];
  const colours = [];
  for (const corner of corners) {
    positions.push(corner[0], corner[1], corner[2]);
    places.push(corner[0] / 4, (corner[1] - corner[2]) / 4);
    colours.push(light, light, light);
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places), 2));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.computeVertexNormals();
  return geometry;
}

// The deck under the player: netting on steel frames, a raised walk along the
// edge between two thick pipes, and folding frames that hold three slack black
// cables out over the water. Its ends are higher platforms with cargo on them.
function addDeck(THREE, context, day, wear) {
  const { group, settings, random, quality } = context;
  const nets = [
    makeNet(THREE, [[-PLATFORM_START_X, 0, 1.4], [PLATFORM_START_X, 0, 1.4], [PLATFORM_START_X, 0, WALK_INNER_Z], [-PLATFORM_START_X, 0, WALK_INNER_Z]], 0.72),
    makeNet(THREE, [[-PLATFORM_START_X, WALK_TOP, WALK_INNER_Z], [PLATFORM_START_X, WALK_TOP, WALK_INNER_Z], [PLATFORM_START_X, WALK_TOP, WALK_OUTER_Z], [-PLATFORM_START_X, WALK_TOP, WALK_OUTER_Z]], 0.95),
  ];
  const steel = [];
  // The face of the walk toward the player, and its hull over the water.
  steel.push(makeBox(THREE, [-PLATFORM_START_X, -0.02, WALK_INNER_Z - 0.03], [PLATFORM_START_X, WALK_TOP - 0.005, WALK_INNER_Z], "#4a4228"));
  steel.push(makeBox(THREE, [-PLATFORM_END_X, -1.4, WALK_OUTER_Z], [PLATFORM_END_X, WALK_TOP - 0.01, WALK_OUTER_Z + 0.05], "#33301d"));
  // The two long pipes, in lengths joined by collars.
  steel.push(makeBar(THREE, [[-PLATFORM_START_X, WALK_TOP + 0.03, WALK_INNER_Z], [0, WALK_TOP + 0.035, WALK_INNER_Z], [PLATFORM_START_X, WALK_TOP + 0.03, WALK_INNER_Z]], 0.075, 6, 12, "#77704a"));
  steel.push(makeBar(THREE, [[-PLATFORM_START_X, WALK_TOP + 0.05, WALK_OUTER_Z + 0.1], [0, WALK_TOP + 0.06, WALK_OUTER_Z + 0.1], [PLATFORM_START_X, WALK_TOP + 0.05, WALK_OUTER_Z + 0.1]], 0.12, 6, 14, "#6f6945"));
  for (let across = -6.6; across < PLATFORM_START_X; across += 2.2) {
    steel.push(makeBar(THREE, [[across, WALK_TOP + 0.055, WALK_OUTER_Z + 0.1], [across + 0.16, WALK_TOP + 0.055, WALK_OUTER_Z + 0.1]], 0.15, 1, 14, "#857d55"));
    steel.push(makeBar(THREE, [[across + 0.9, WALK_TOP + 0.03, WALK_INNER_Z], [across + 1.0, WALK_TOP + 0.03, WALK_INNER_Z]], 0.096, 1, 12, "#857d55"));
  }
  // Frames across the deck, and the arms that hold the cables.
  const arms = [];
  for (let across = -8.2; across < 9; across += 2.75) {
    arms.push(across);
    if (Math.abs(across) < PLATFORM_START_X) {
      steel.push(makeBox(THREE, [across - 0.07, 0.0, WALK_INNER_Z], [across + 0.07, 0.025, 1.4], "#7a7148"));
      steel.push(makeBox(THREE, [across - 0.06, WALK_TOP, WALK_OUTER_Z], [across + 0.06, WALK_TOP + 0.025, WALK_INNER_Z], "#857b50"));
    }
    for (const side of [-0.09, 0.09]) {
      steel.push(makeBar(THREE, [[across + side, WALK_TOP + 0.02, WALK_OUTER_Z + 0.2], [across + side * 0.8, WALK_TOP + 0.03, -5.7], [across + side * 0.5, WALK_TOP + 0.05, -6.5]], 0.034, 4, 6, "#8a8052"));
    }
    for (const out of [-5.35, -5.9, -6.42]) {
      steel.push(makeBar(THREE, [[across - 0.13, WALK_TOP + 0.06, out], [across + 0.13, WALK_TOP + 0.06, out]], 0.045, 1, 7, "#4e4a30"));
    }
  }
  const segments = countFor(quality, 12, 8, 6);
  for (let index = 0; index + 1 < arms.length; index += 1) {
    for (const out of [-5.35, -5.9, -6.42]) {
      const from = arms[index];
      const to = arms[index + 1];
      const sag = 0.1 + random() * 0.09;
      const points = [];
      for (let step = 0; step <= 6; step += 1) {
        const along = step / 6;
        points.push([from + (to - from) * along, WALK_TOP + 0.07 - sag * 4 * along * (1 - along), out + 0.05 * Math.sin(along * Math.PI)]);
      }
      steel.push(makeBar(THREE, points, 0.022, segments, 5, "#0d0e09"));
    }
  }
  // A scrap of yellow netting left hanging over the inner pipe.
  for (let strand = 0; strand < 6; strand += 1) {
    const points = [];
    for (let step = 0; step <= 12; step += 1) {
      const along = step / 12;
      points.push([2.5 + along * 2.9, WALK_TOP + 0.09 + 0.05 * Math.sin(along * 17 + strand * 1.05), WALK_INNER_Z - 0.07 + 0.13 * Math.sin(along * 25 + strand * 2.1)]);
    }
    steel.push(makeBar(THREE, points, 0.011, countFor(quality, 40, 30, 20), 4, "#b9ab3c"));
  }
  // The raised platforms at the ends.
  for (const side of [-1, 1]) {
    const near = side * PLATFORM_START_X;
    const far = side * PLATFORM_END_X;
    const left = Math.min(near, far);
    const right = Math.max(near, far);
    nets.push(makeNet(THREE, [[left, PLATFORM_TOP, 1.4], [right, PLATFORM_TOP, 1.4], [right, PLATFORM_TOP, WALK_OUTER_Z], [left, PLATFORM_TOP, WALK_OUTER_Z]], 1));
    steel.push(makeBox(THREE, [left, -1.2, WALK_OUTER_Z - 0.02], [right, PLATFORM_TOP - 0.01, 1.4], "#3c3722"));
    steel.push(makeBar(THREE, [[near, PLATFORM_TOP + 0.02, 1.4], [near, PLATFORM_TOP + 0.02, WALK_OUTER_Z]], 0.07, 1, 10, "#857b50"));
    steel.push(makeBar(THREE, [[near, PLATFORM_TOP + 0.03, WALK_OUTER_Z], [far, PLATFORM_TOP + 0.03, WALK_OUTER_Z]], 0.1, 1, 10, "#77704a"));
  }
  const anisotropy = countFor(quality, 8, 4, 2);
  const netMap = textureFrom(THREE, paintNetting(random, countFor(quality, 1024, 1024, 512)), true, anisotropy);
  group.add(new THREE.Mesh(joinGeometries(THREE, nets), makeShownMaterial(THREE, settings, day, 0, { map: netMap, vertexColors: true })));

  // Two scratched cargo boxes on the platforms.
  for (const box of [[-10.6, -3.4, 1.9, "S24", 0.25], [11.2, -3.2, 1.7, "K-03", -0.3]]) {
    const geometry = new THREE.BoxGeometry(box[2] * 1.3, box[2], box[2]);
    shadeByLight(THREE, geometry, "#ffffff");
    geometry.rotateY(box[4]);
    geometry.translate(box[0], PLATFORM_TOP + box[2] / 2, box[1]);
    const map = textureFrom(THREE, paintCargo(random, wear, countFor(quality, 512, 256, 128), box[3]), false, 2);
    group.add(new THREE.Mesh(geometry, makeShownMaterial(THREE, settings, day, 0, { map, vertexColors: true })));
  }
  return steel;
}

// The part of the tower's outline (rows of [x, z, metres along, light]) up to `limit`
// metres along it, each with the way it faces: [x, z, light, faceX, faceZ].
function outlineUpTo(outline, limit) {
  const places = [];
  for (let index = 0; index < outline.length; index += 1) {
    const before = outline[Math.max(0, index - 1)];
    const after = outline[Math.min(outline.length - 1, index + 1)];
    const long = Math.hypot(after[0] - before[0], after[1] - before[1]);
    const face = [-(after[1] - before[1]) / long, (after[0] - before[0]) / long];
    const point = outline[index];
    if (index > 0 && point[2] > limit) {
      const share = (limit - before[2]) / (point[2] - before[2]);
      places.push([before[0] + (point[0] - before[0]) * share, before[1] + (point[1] - before[1]) * share, before[3], face[0], face[1]]);
      break;
    }
    places.push([point[0], point[1], point[3], face[0], face[1]]);
  }
  return places;
}

// A ledge that runs round the tower's wall at a height, `out` metres proud of it: its
// face, its top in the light and its underside in the dark. `places` is what
// outlineUpTo() gave.
function makeLedge(THREE, places, low, high, out, hex) {
  const colour = new THREE.Color(hex);
  const positions = [];
  const normals = [];
  const colours = [];
  const indices = [];
  // Each strip runs between two edges, [how far out, how high] each.
  const strips = [[[out, low], [out, high], 1, 0], [[out, high], [-0.02, high], 1.12, 1], [[-0.02, low], [out, low], 0.26, -1]];
  for (const strip of strips) {
    const first = positions.length / 3;
    for (const place of places) {
      for (const edge of [strip[0], strip[1]]) {
        positions.push(place[0] + place[3] * edge[0], edge[1], place[1] + place[4] * edge[0]);
        normals.push(place[3] * (1 - Math.abs(strip[3])), strip[3], place[4] * (1 - Math.abs(strip[3])));
        const light = place[2] * strip[2];
        colours.push(colour.r * light, colour.g * light, colour.b * light);
      }
    }
    for (let index = 1; index < places.length; index += 1) {
      const last = first + index * 2;
      indices.push(last - 2, last, last + 1, last - 2, last + 1, last - 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setIndex(indices);
  // The steel laid over it is darker than the wall.
  return brighten(geometry, 1.7);
}

// What stands proud of the tower's wall: hoods and sills round its window bands, a rim
// at its foot, and a trim of small braces under the roof (every `every`th of them).
function addTrim(THREE, steel, outline, foot, tall, heights, every) {
  const corner = TOWER_SIDE + TOWER_CORNER * (Math.PI / 2 - TOWER_LEAN);
  const along = outlineUpTo(outline, corner + 3.78);
  for (const band of heights.bands) {
    steel.push(makeLedge(THREE, along, foot + band[1] - 0.01, foot + band[1] + 0.026, 0.055, "#d8ead6"));
    steel.push(makeLedge(THREE, along, foot + band[0] - 0.022, foot + band[0] + 0.005, 0.045, "#d8ead6"));
  }
  const round = outlineUpTo(outline, corner + TOWER_FRONT);
  steel.push(makeLedge(THREE, round, foot - 0.02, foot + 0.05, 0.12, "#8f8a5c"));
  const top = foot + tall;
  steel.push(makeLedge(THREE, round, top - 0.05, top - 0.01, 0.11, "#b6c2a4"));
  steel.push(makeLedge(THREE, round, top + 0.2, top + 0.25, 0.13, "#c0ccae"));
  // The braces go to and fro between those two rims, round the corner and along.
  let isUp = true;
  let last = null;
  let count = 0;
  for (let at = TOWER_SIDE * 0.4; at < corner + 7; at += 0.2) {
    const end = outlineUpTo(outline, at).pop();
    const place = [end[0] + end[3] * 0.09, end[1] + end[4] * 0.09];
    let height = top - 0.02;
    if (isUp) {
      height = top + 0.21;
    }
    if (last !== null && count % every === 0) {
      steel.push(makeBar(THREE, [last, [place[0], height, place[1]]], 0.017, 1, 4, "#e4e2b8"));
    }
    last = [place[0], height, place[1]];
    isUp = !isUp;
    count += 1;
  }
}

// A walkway hung on the tower's front from one corner to another: a grating seen from
// below, on brackets with braces between them, and a thin railing.
function addWalkway(THREE, steel, from, to) {
  const [left, up, back] = from;
  const [right, , front] = to;
  // The rust-red slats of its floor, with gaps to the dark between them.
  steel.push(makeBox(THREE, [left, up + 0.05, back], [right, up + 0.07, front], "#1a140b"));
  for (let slat = 0; slat < 13; slat += 1) {
    const out = back + 0.05 + slat * ((front - back - 0.08) / 13);
    steel.push(brighten(makeBox(THREE, [left, up + 0.015, out], [right, up + 0.045, out + 0.038], "#8a5236"), 2.2));
  }
  // The beams it lies on, lit along their front.
  steel.push(makeBox(THREE, [left - 0.04, up - 0.02, front - 0.04], [right, up + 0.14, front + 0.03], "#d0cfa6"));
  steel.push(makeBox(THREE, [left - 0.04, up - 0.02, back], [left + 0.03, up + 0.14, front], "#d8d6ae"));
  const bay = (right - left) / Math.round((right - left) / 1.9);
  for (let across = left; across < right - 0.1; across += bay) {
    steel.push(makeBox(THREE, [across, up - 0.07, back], [across + 0.07, up + 0.02, front], "#6b5a3a"));
    steel.push(makeBar(THREE, [[across + 0.07, up - 0.03, back + 0.04], [across + bay / 2, up - 0.03, front - 0.08]], 0.028, 1, 5, "#574a2f"));
    steel.push(makeBar(THREE, [[across + bay / 2, up - 0.03, front - 0.08], [across + bay, up - 0.03, back + 0.04]], 0.028, 1, 5, "#574a2f"));
  }
  // The railing, whose posts stand at uneven distances.
  for (const rise of [0.3, 0.5, 0.72, 0.9]) {
    steel.push(brighten(makeBar(THREE, [[left, up + rise, front], [(left + right) / 2, up + rise - 0.012, front], [right, up + rise, front]], 0.013, 6, 4, "#b9ab86"), 1.4));
    steel.push(brighten(makeBar(THREE, [[left, up + rise, back], [left, up + rise, front]], 0.013, 1, 4, "#b9ab86"), 1.4));
  }
  let post = left;
  let step = 0;
  while (post < right) {
    steel.push(brighten(makeBar(THREE, [[post, up + 0.1, front], [post, up + 0.92, front]], 0.017, 1, 5, "#c6bc94"), 1.4));
    step += 1;
    post += 1.15 + 0.4 * Math.sin(step * 2.3);
  }
}

// The white tower: one wall bent round its corner, with the truss roof over it
// and a ledge and red hull under it.
function addTower(THREE, context, day, wear, steel) {
  const { group, settings, random, quality } = context;
  // How high a line of the drawing is on the tower's front.
  function heightOf(down) {
    return placeInShot(1700, down, TOWER_DEPTH)[1];
  }
  const foot = heightOf(893);
  const tall = heightOf(90) - foot;
  const roundLength = TOWER_CORNER * (Math.PI / 2 - TOWER_LEAN);
  // The wall's outline from above: [x, z, metres along, light].
  const outline = [];
  const cornerX = TOWER_LEFT + TOWER_CORNER * Math.cos(TOWER_LEAN);
  const cornerZ = TOWER_FRONT_Z - TOWER_CORNER;
  outline.push([TOWER_LEFT + TOWER_SIDE * Math.sin(TOWER_LEAN), cornerZ + TOWER_CORNER * Math.sin(TOWER_LEAN) - TOWER_SIDE * Math.cos(TOWER_LEAN), 0, 0.7]);
  for (let step = 0; step <= 10; step += 1) {
    const turn = TOWER_LEAN + (step / 10) * (Math.PI / 2 - TOWER_LEAN);
    outline.push([cornerX - TOWER_CORNER * Math.cos(turn), cornerZ + TOWER_CORNER * Math.sin(turn), TOWER_SIDE + (step / 10) * roundLength, 0.8 + 0.22 * Math.sin((step / 10) * 2.3)]);
  }
  const frontEnd = cornerX + TOWER_FRONT;
  outline.push([frontEnd, TOWER_FRONT_Z, TOWER_SIDE + roundLength + TOWER_FRONT, 0.95]);
  for (let step = 1; step <= 6; step += 1) {
    const turn = (step / 6) * (Math.PI / 2);
    outline.push([frontEnd + 1.3 * Math.sin(turn), TOWER_FRONT_Z - 1.3 * (1 - Math.cos(turn)), TOWER_SIDE + roundLength + TOWER_FRONT + (step / 6) * 2, 0.95 - 0.5 * (step / 6)]);
  }
  const wide = TOWER_SIDE + roundLength + TOWER_FRONT + 2 + 5;
  outline.push([frontEnd + 1.3, TOWER_FRONT_Z - 6.3, wide, 0.42]);
  const positions = [];
  const places = [];
  const colours = [];
  const indices = [];
  for (let index = 0; index < outline.length; index += 1) {
    const point = outline[index];
    for (const up of [0, 1]) {
      positions.push(point[0], foot + tall * up, point[1]);
      places.push(point[2] / wide, up);
      colours.push(point[3], point[3], point[3]);
    }
    if (index > 0) {
      const last = index * 2;
      indices.push(last - 2, last, last + 1, last - 2, last + 1, last - 1);
    }
  }
  const wall = new THREE.BufferGeometry();
  wall.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  wall.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places), 2));
  wall.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  wall.setIndex(indices);
  wall.computeVertexNormals();
  const walkUp = heightOf(196);
  const heights = {
    walk: [walkUp - foot, TOWER_SIDE + roundLength + 0.3, TOWER_SIDE + roundLength + TOWER_FRONT - 1.2],
    bands: [[heightOf(280) - foot, heightOf(248) - foot], [heightOf(383) - foot, heightOf(344) - foot]],
    seams: [heightOf(298) - foot, heightOf(490) - foot, heightOf(668) - foot],
    olive: heightOf(813) - foot,
    red: heightOf(866) - foot,
  };
  const map = textureFrom(THREE, paintTowerWall(random, wear, wide, tall, TOWER_SIDE + roundLength, heights, countFor(quality, 2048, 1536, 1024)), false, countFor(quality, 8, 4, 2));
  group.add(new THREE.Mesh(wall, makeShownMaterial(THREE, settings, day, 0.08, { map, vertexColors: true })));

  // The ledge of mesh and frames round its foot, and the truss roof above.
  const ledgeZ = TOWER_FRONT_Z + 1.5;
  steel.push(makeBox(THREE, [TOWER_LEFT - 1.2, foot - 0.16, TOWER_FRONT_Z - 9], [frontEnd + 20, foot - 0.02, ledgeZ], "#5e5738"));
  steel.push(makeBar(THREE, [[TOWER_LEFT - 1.2, foot + 0.04, ledgeZ], [frontEnd + 20, foot + 0.04, ledgeZ]], 0.07, 1, 8, "#8a8052"));
  steel.push(makeBar(THREE, [[TOWER_LEFT - 1.2, foot + 0.04, TOWER_FRONT_Z - 9], [TOWER_LEFT - 1.2, foot + 0.04, ledgeZ]], 0.07, 1, 8, "#8a8052"));
  steel.push(makeBar(THREE, [[TOWER_LEFT - 0.05, foot + 0.05, TOWER_FRONT_Z + 0.12], [frontEnd, foot + 0.05, TOWER_FRONT_Z + 0.12]], 0.06, 1, 8, "#6f6945"));
  const top = foot + tall;
  steel.push(makeBox(THREE, [cornerX - 0.6, top, TOWER_FRONT_Z - 1.6], [frontEnd + 1, top + 0.16, TOWER_FRONT_Z + 0.05], "#b9b68e"));
  steel.push(makeBox(THREE, [cornerX - 0.6, top + 1.1, TOWER_FRONT_Z - 2], [frontEnd + 3, top + 1.5, TOWER_FRONT_Z + 0.6], "#3a3825"));
  addWalkway(THREE, steel, [cornerX + 0.3, walkUp, TOWER_FRONT_Z], [frontEnd - 1.2, walkUp, TOWER_FRONT_Z + 0.95]);
  addTrim(THREE, steel, outline, foot, tall, heights, countFor(quality, 1, 1, 2));
  for (let bay = 0; bay < 9; bay += 1) {
    const across = cornerX - 0.6 + bay * 1.3;
    steel.push(makeBar(THREE, [[across, top + 1.15, TOWER_FRONT_Z + 0.5], [across + 0.65, top + 0.1, TOWER_FRONT_Z + 0.2]], 0.045, 1, 5, "#8d855c"));
    steel.push(makeBar(THREE, [[across + 1.3, top + 1.15, TOWER_FRONT_Z + 0.5], [across + 0.65, top + 0.1, TOWER_FRONT_Z + 0.2]], 0.045, 1, 5, "#8d855c"));
  }

  // The hull down to the sea, and a red wing of it beyond the tower.
  const hullWide = 24;
  const hullTall = foot + 0.2 + 1.6;
  const hullMap = textureFrom(THREE, paintHullWall(random, wear, hullWide, hullTall, "STORMVOGEL", countFor(quality, 1536, 1024, 512)), true, 2);
  const front = new THREE.PlaneGeometry(hullWide * 1.5, hullTall);
  front.setAttribute("uv", stretchPlaces(THREE, front, 1.5));
  front.translate(TOWER_LEFT - 1.0 + hullWide * 0.75, foot - 0.12 - hullTall / 2, ledgeZ - 0.2);
  const side = new THREE.PlaneGeometry(8, hullTall);
  side.setAttribute("uv", stretchPlaces(THREE, side, 8 / hullWide));
  side.rotateY(-Math.PI / 2);
  side.translate(TOWER_LEFT - 1.0, foot - 0.12 - hullTall / 2, ledgeZ - 4.2);
  const wing = new THREE.PlaneGeometry(24, 9);
  wing.setAttribute("uv", stretchPlaces(THREE, wing, 0.3));
  wing.translate(frontEnd + 13, foot + 4.4, TOWER_FRONT_Z - 3.2);
  const hulls = [];
  for (const part of [[front, 0.9], [side, 0.5], [wing, 1.35]]) {
    const colour = new Float32Array(part[0].getAttribute("position").count * 3).fill(part[1]);
    part[0].setAttribute("color", new THREE.BufferAttribute(colour, 3));
    hulls.push(part[0]);
  }
  group.add(new THREE.Mesh(joinGeometries(THREE, hulls), makeShownMaterial(THREE, settings, day, 0.08, { map: hullMap, vertexColors: true })));
}

// The uv of a plane with its picture repeated `times` along it.
function stretchPlaces(THREE, geometry, times) {
  const uv = geometry.getAttribute("uv");
  const places = new Float32Array(uv.count * 2);
  for (let index = 0; index < uv.count; index += 1) {
    places[index * 2] = uv.getX(index) * times;
    places[index * 2 + 1] = uv.getY(index);
  }
  return new THREE.BufferAttribute(places, 2);
}

/* ------------------------------------------------------------------ */
/* The sea                                                              */
/* ------------------------------------------------------------------ */

// The great swells further out: steep hills of deep blue-green water that rise out of the
// flat sea in front of them and hide the feet of the rigs, with a lacy net of
// foam on their backs. Returns its uniforms.
function addSwells(THREE, context, day) {
  const { group, settings, quality } = context;
  const columns = countFor(quality, 110, 72, 44);
  const rows = countFor(quality, 70, 48, 30);
  const geometry = new THREE.PlaneGeometry(1, 1, columns, rows);
  const position = geometry.getAttribute("position");
  for (let index = 0; index < position.count; index += 1) {
    const along = position.getY(index) + 0.5;
    const away = 13 + 92 * Math.pow(along, 1.7);
    position.setXYZ(index, position.getX(index) * 2 * (away * 1.95 + 7), 0, -away);
  }
  geometry.computeBoundingSphere();
  const uniforms = Object.assign({
    time: { value: 0 },
    rough: { value: 0 },
    wetness: { value: 0 },
    deepColour: { value: new THREE.Color("#0a2a31") },
    crestColour: { value: new THREE.Color("#20666f") },
    foamColour: { value: new THREE.Color("#8fc4be") },
    glintColour: { value: new THREE.Color("#4fa6a8") },
    mistColour: { value: new THREE.Color("#4b633c") },
  }, day);
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: [
      "uniform float time;",
      "uniform float rough;",
      "varying vec3 seaPoint;",
      "varying vec3 seaNormal;",
      "varying float seaRise;",
      "// One long wave: its way, its length, its height and its speed.",
      "float swellAt(vec2 spot, vec2 way, float size, float speed, float lag) {",
      "  float turn = sin(dot(spot, normalize(way)) * 6.2832 / size + time * speed + lag);",
      "  float raised = turn * 0.5 + 0.5;",
      // Long hollows and sharp crests.
      "  return 1.9 * raised * raised * (0.55 + 0.45 * raised) - 0.72;",
      "}",
      "float seaHeight(vec2 spot) {",
      "  float away = -spot.y;",
      "  float grown = smoothstep(14.0, 44.0, away);",
      "  float waves = 1.5 * swellAt(spot, vec2(0.45, 1.0), 43.0, 0.42, 0.6) + 0.8 * swellAt(spot, vec2(-0.7, 1.0), 25.0, 0.62, 2.1) + 0.3 * swellAt(spot, vec2(0.2, 1.0), 11.0, 0.95, 4.0);",
      "  return " + WATER_LEVEL.toFixed(2) + " + mix(-0.75, 1.15 + 0.016 * clamp(spot.x, -40.0, 40.0), grown) + waves * mix(0.1, 1.0 + 0.3 * rough, grown);",
      "}",
      "void main() {",
      "  vec3 point = position;",
      "  point.y = seaHeight(point.xz);",
      "  float right = seaHeight(point.xz + vec2(0.6, 0.0));",
      "  float near = seaHeight(point.xz + vec2(0.0, 0.6));",
      "  seaNormal = normalize(vec3(point.y - right, 0.6, point.y - near));",
      "  seaPoint = point;",
      "  seaRise = point.y;",
      "  gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.0);",
      "}",
    ].join("\n"),
    fragmentShader: shownCode(settings) + [
      "uniform float time;",
      "uniform float rough;",
      "uniform float wetness;",
      "uniform vec3 deepColour;",
      "uniform vec3 crestColour;",
      "uniform vec3 foamColour;",
      "uniform vec3 glintColour;",
      "uniform vec3 mistColour;",
      "varying vec3 seaPoint;",
      "varying vec3 seaNormal;",
      "varying float seaRise;",
      "float seaHash(vec2 point) {",
      "  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);",
      "}",
      "float seaNoise(vec2 point) {",
      "  vec2 cell = floor(point);",
      "  vec2 blend = fract(point);",
      "  blend = blend * blend * (3.0 - 2.0 * blend);",
      "  return mix(mix(seaHash(cell), seaHash(cell + vec2(1.0, 0.0)), blend.x), mix(seaHash(cell + vec2(0.0, 1.0)), seaHash(cell + vec2(1.0, 1.0)), blend.x), blend.y);",
      "}",
      "// Thin bright lines where the noise crosses its middle: a net of foam.",
      "float seaLace(vec2 point) {",
      "  float bent = seaNoise(point * 0.6 + 7.0);",
      "  float broad = 1.0 - abs(seaNoise(point + bent * 1.7) * 2.0 - 1.0);",
      "  float fine = 1.0 - abs(seaNoise(point * 2.7 - bent * 2.1 + 19.0) * 2.0 - 1.0);",
      "  return pow(broad, 7.0) * 0.8 + pow(fine, 8.0) * 0.6;",
      "}",
      "void main() {",
      "  float away = length(seaPoint.xz);",
      "  vec3 normal = normalize(seaNormal);",
      "  vec2 drift = seaPoint.xz * vec2(0.42, 0.3) + vec2(time * 0.05, time * 0.11);",
      "  float ripple = seaNoise(drift * vec2(2.4, 5.0)) - 0.5;",
      "  float small = seaNoise(drift * vec2(6.0, 13.0) + 5.0) - 0.5;",
      "  // The side toward the player is nearly black; the backs and tops pale.",
      "  float light = clamp(0.38 - normal.z * 1.9 + (seaRise - 1.0) * 0.16 + ripple * 0.5 + small * 0.35, 0.0, 1.0);",
      "  vec3 colour = mix(deepColour, crestColour, light);",
      "  float patches = smoothstep(0.42, 0.78, 0.6 * seaNoise(seaPoint.xz * vec2(0.17, 0.3) + 40.0) + 0.5 * seaNoise(seaPoint.xz * vec2(0.055, 0.09) + vec2(3.0, time * 0.015)));",
      "  float torn = smoothstep(0.32, 0.75, seaNoise(drift * vec2(5.0, 9.0) + 31.0));",
      "  float lace = seaLace(drift * vec2(2.3, 3.4)) * torn * patches * (0.45 + 0.55 * light) * (1.0 + 0.7 * rough);",
      "  colour = mix(colour, foamColour, clamp(lace * 0.62, 0.0, 0.6) * (1.0 - smoothstep(30.0, 105.0, away)));",
      "  float spark = smoothstep(0.8, 0.97, seaNoise(drift * vec2(9.0, 17.0) - time * 0.35)) * patches;",
      "  colour += glintColour * spark * 0.35 * light;",
      "  colour = mix(colour, vec3(dot(colour, vec3(0.3, 0.5, 0.2))) * vec3(0.85, 1.05, 0.98), wetness * 0.35);",
      "  float mist = smoothstep(26.0, 100.0, away);",
      "  colour = mix(colour, mistColour, mist * 0.94);",
      "  gl_FragColor = vec4(showInWeather(colour, 0.12 + 0.88 * mist), 1.0);",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
  });
  const sea = new THREE.Mesh(geometry, material);
  sea.frustumCulled = false;
  group.add(sea);
  return uniforms;
}

// Red lamps that come on for a moment, on the dish, the masts and the roof.
// Returns their uniforms.
function addBeacons(THREE, context) {
  const places = [[468, 242, 134], [1155, 236, 104], [1332, 183, 104], [1500, 384, 74], [1396, 20, 24.8], [1760, -30, 24.8]];
  const positions = [];
  const lags = [];
  for (let index = 0; index < places.length; index += 1) {
    positions.push(...placeInShot(places[index][0], places[index][1], places[index][2]));
    lags.push(index * 1.7);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("lag", new THREE.BufferAttribute(new Float32Array(lags), 1));
  const uniforms = { time: { value: 0 }, strength: { value: 0.6 }, pixelsPerDot: { value: 1 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: [
      "attribute float lag;",
      "uniform float time;",
      "uniform float pixelsPerDot;",
      "varying float shine;",
      "void main() {",
      "  float beat = max(0.0, sin(time * 2.1 + lag));",
      "  shine = 0.2 + 0.8 * beat * beat;",
      "  vec4 viewPoint = modelViewMatrix * vec4(position, 1.0);",
      "  gl_Position = projectionMatrix * viewPoint;",
      "  gl_PointSize = clamp(900.0 / -viewPoint.z, 7.0, 26.0) * pixelsPerDot;",
      "}",
    ].join("\n"),
    fragmentShader: [
      "uniform float strength;",
      "varying float shine;",
      "void main() {",
      "  float away = length(gl_PointCoord - 0.5) * 2.0;",
      "  float glow = pow(max(0.0, 1.0 - away), 2.5) + 1.0 - smoothstep(0.1, 0.22, away);",
      "  gl_FragColor = vec4(vec3(2.4, 0.16, 0.08) * glow * shine * strength, 1.0);",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beacons = new THREE.Points(geometry, material);
  beacons.frustumCulled = false;
  // The specks are sized in pixels, so on a sharper screen, or in a saved picture, they
  // need more of them to look as big.
  beacons.onBeforeRender = function matchPixels(renderer) {
    uniforms.pixelsPerDot.value = Math.max(1, renderer.getPixelRatio());
  };
  beacons.renderOrder = 1.5;
  context.group.add(beacons);
  return uniforms;
}

/* ------------------------------------------------------------------ */
/* The builder                                                          */
/* ------------------------------------------------------------------ */

// Builds the docks (see scene-parts.js for `context`).
export function build(THREE, context) {
  const { group, settings, random, quality, extras } = context;
  // The sky and the sun are made by now; what is left in the settings is what
  // the water mirrors: darker than the sky overhead, as if it lay under all
  // this steel, with the glint straight ahead.
  const seaLook = sinkingDocksLook.water;
  Object.assign(settings, { zenith: seaLook.zenith, horizon: seaLook.horizon, sunDirection: seaLook.sunDirection });
  const day = makeDay(THREE, HAZE_COLOUR);
  const wear = makeWear(random);
  addFarPictures(THREE, context, day, wear);
  const steel = addDeck(THREE, context, day, wear);
  addTower(THREE, context, day, wear, steel);
  const steelMap = textureFrom(THREE, paintSteel(random, countFor(quality, 256, 256, 128)), true, 2);
  group.add(new THREE.Mesh(layByPlace(THREE, joinGeometries(THREE, steel)), makeShownMaterial(THREE, settings, day, 0.03, { map: steelMap, vertexColors: true })));
  const swells = addSwells(THREE, context, day);
  const beacons = addBeacons(THREE, context);

  // A landed fish lies on the raised walk.
  extras.bankHeightAt = function bankHeightAt(x, z) {
    if (z < WALK_INNER_Z) {
      return WALK_TOP;
    }
    return 0;
  };
  // The tower and its ledge stand in the water on the right.
  extras.isDryAt = function isDryAt(x, z) {
    return x > TOWER_LEFT - 2 && z < TOWER_FRONT_Z + 2.5;
  };
  extras.animate = function animate(clock) {
    swells.time.value = clock;
    beacons.time.value = clock;
  };
  extras.setWeather = function setWeather(weather) {
    day.dayLight.value = 1 - 0.34 * weather.cloudiness;
    day.dayHaze.value = 0.62 * weather.cloudiness + 0.12 * weather.storminess;
    day.dayFlash.value = weather.lightningGlow;
    day.hazeColour.value.set(HAZE_COLOUR).multiplyScalar(1 - 0.42 * weather.storminess);
    swells.rough.value = Math.max(weather.storminess, weather.wetness * 0.5);
    swells.wetness.value = weather.wetness;
    beacons.strength.value = 0.6 + 0.9 * weather.cloudiness;
  };
}
