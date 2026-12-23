// Fishing: the poukas of the Pouka Pond (see ponds/neomuna-pouka-pond.js): small creatures
// of dark, polished metal with a round, domed face of thick plates, ringed eyes and broad
// plated wings. Some fly round over the pond and some glide as shadows under the water. They live
// here: nobody catches them. Now and then one leaves its round and hovers in front of the
// player for a while (pouka-visits.js).
//
// A wing is not a stiff board: it is bent in the vertex shader as a chain from the body to
// its tip, each part following the one before it a little late, and its back edge later
// than its front, so a beat runs out along it like a ripple. They beat hard to climb and
// then glide, lean into their turns, and bob against each beat (flightAt()).
//
// Nothing in the scene lights them. The metal mirrors a sketch of the room that is written
// into the fragment shader: the daylight behind the player, the gold lights in the
// alcoves, the painted ceiling and the green water.

import { VISIT_MILLISECONDS, poukaVisitAt } from "../pouka-visits.js";
import { makeShownMaterial } from "../scene-paintings.js";
import { WATER_LEVEL, smoothStep } from "../scene-terrain.js";
import { sharedClock } from "../shared-clock.js";
import { addSheet, blend, geometryOf, makePile, noLight } from "./neomuna-pouka-pond-shapes.js";

const METAL_DARK = [18, 20, 28];
const METAL_LIT = [40, 48, 60];
const EYE_RING = [132, 228, 248];

const PLATE = [34, 44, 54];
const INNER_PLATE = [46, 72, 84];
const PLATE_WALL = [14, 18, 26];
const COPPER = [34, 20, 24];

// What `flex` holds for a part that isn't a wing: no side, how much its edge catches the
// light, how much it is copper (or, below 0, how dull its polish is), and how much it is
// metal.
const BODY_FLEX = [0, 0, 0, 1];
const PLATE_FLEX = [0, 0, -1, 1];
const EDGE_FLEX = [0, 1, -0.4, 1];
const LIP_FLEX = [0, 0.3, 0.5, 1];
const COPPER_FLEX = [0, 0, 1, 1];
const GLOWING_FLEX = [0, 0, 0, 0];

// The face: how far it reaches (metres), how far its middle bulges out, and how wide half
// of the slot down the middle is.
const FACE_REACH = 0.235;
const FACE_BULGE = 0.062;
const SLOT_HALF = 0.032;
// How far below the plates the floor of the slot and the gaps is.
const FACE_FLOOR = -0.045;

// How finely one is built at each quality: the rows of a wing, the sides of an eye, of a rod
// and of the lip, the steps along the rims of the upper and the lower plates, the pieces of
// each side of the plates on top, and the rows of a plate and of a lens.
const DETAILS = {
  high: { wingRows: 10, eyeSides: 16, rodSides: 6, lipSides: 28, upperSteps: 7, lowerSteps: 12, perSide: 2, plateRows: 3, lensRows: 2 },
  medium: { wingRows: 10, eyeSides: 11, rodSides: 4, lipSides: 24, upperSteps: 4, lowerSteps: 8, perSide: 1, plateRows: 1, lensRows: 1 },
  low: { wingRows: 6, eyeSides: 8, rodSides: 3, lipSides: 18, upperSteps: 3, lowerSteps: 6, perSide: 1, plateRows: 1, lensRows: 1 },
};

// Where each goes round: the middle of its loop, how far that reaches ([across, up, away]),
// how much lower it is where it comes past the player, how many turns of it a second (in
// radians; below 0 is the other way round), its size, where it starts, how much of a wobble
// the loop has, and whether it is under the water.
// The ones in the air go round after each other at the same pace, so they never meet.
const POUKAS = [
  { middle: [0.2, 3.9, -11.0], reach: [6.8, 0.3, 4.9], dip: 0.85, speed: 0.22, size: 1, phase: 0.5, wobble: 0.1 },
  { middle: [0.8, 4.3, -11.4], reach: [7.6, 0.35, 4.7], dip: 1.0, speed: 0.22, size: 0.9, phase: 2.6, wobble: 0.12 },
  { middle: [-0.5, 4.6, -11.8], reach: [6.4, 0.3, 4.6], dip: 1.1, speed: 0.22, size: 0.78, phase: 4.7, wobble: 0.1 },
  { middle: [-8.6, WATER_LEVEL + 0.045, -13.7], reach: [1.4, 0, 0.9], dip: 0, speed: 0.24, size: 0.9, phase: 1.2, wobble: 0.1, isUnder: true },
  { middle: [7.3, WATER_LEVEL + 0.045, -14.6], reach: [1.3, 0, 1.1], dip: 0, speed: -0.21, size: 1, phase: 3.1, wobble: 0.1, isUnder: true },
];

// Bends the wings and the tail. `flex` is [which side a wing is on, how far out along it,
// how far forward across it, how much it is metal]; `beat` is how far through its beat
// the pouka is, `effort` how hard it beats and `sway` how far its tail swings.
const BEND_CODE = `
  attribute vec4 flex;
  uniform float beat;
  uniform float effort;
  uniform float sway;
  varying vec3 metalNormal;
  varying vec3 metalPlace;
  varying vec3 metalOutward;
  varying vec4 metalFlex;

  // Where a spot of a wing is: joints from the body outward, each bent by the beat as it
  // was a moment before.
  vec3 wingPlace(float side, float outward, float forward) {
    float front = 0.17 + 0.36 * pow(outward, 1.25);
    float back = -0.15 - 0.34 * pow(outward, 1.15);
    float span = 0.72 * outward * (1.0 - 0.1 * outward * sin(forward * 3.14159));
    float late = beat - 0.75 * (1.0 - forward);
    float height = 0.05;
    float reach = 0.09;
    float step = span / 6.0;
    for (int joint = 0; joint < 6; joint += 1) {
      float along = (float(joint) + 0.5) / 6.0 * outward;
      float when = late - along * 2.1;
      float bend = 0.2 - 0.3 * along + effort * (0.44 + 0.85 * along) * sin(when + 0.35 * sin(when));
      bend += 0.09 * along * sin(beat * 0.37 + along * 4.0 + forward * 2.0);
      height += sin(bend) * step;
      reach += cos(bend) * step;
    }
    float sweep = 0.09 * effort * outward * cos(late - outward);
    return vec3(mix(back, front, forward) - sweep, height, side * reach);
  }

  // The body swings from the face back, like a fish's.
  vec3 swayed(vec3 place) {
    float behind = max(0.0, 0.12 - place.x);
    place.z += sway * behind * behind * sin(beat * 0.5 + place.x * 3.0) * 0.7;
    place.y += effort * behind * behind * sin(beat + 0.6 + place.x * 2.5) * 0.45;
    return place;
  }
`;

const BEND_PLACE = `
  vec3 facing = normal;
  metalOutward = vec3(0.0, 0.0, 1.0);
  if (abs(flex.x) > 0.5) {
    float small = 0.04;
    transformed = wingPlace(flex.x, flex.y, flex.z);
    vec3 acrossWing = wingPlace(flex.x, flex.y, flex.z + small) - transformed;
    vec3 alongWing = wingPlace(flex.x, flex.y + small, flex.z) - transformed;
    facing = normalize(cross(alongWing, acrossWing)) * flex.x;
    metalOutward = normalize(alongWing);
  } else {
    transformed = swayed(transformed);
  }
  metalNormal = mat3(modelMatrix) * facing;
  metalOutward = mat3(modelMatrix) * metalOutward;
  metalPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;
  metalFlex = flex;
`;

const METAL_CODE = `
  varying vec3 metalNormal;
  varying vec3 metalPlace;
  varying vec3 metalOutward;
  varying vec4 metalFlex;

  // What is seen of the room in the direction \`toward\`.
  vec3 roomSeen(vec3 toward) {
    // The water below, with light rippling on it, the dark walls and the painted ceiling.
    float ripple = 0.5 + 0.5 * sin(toward.x * 11.0 + 2.0 * sin(toward.z * 7.0));
    vec3 water = vec3(0.014, 0.032, 0.038) + vec3(0.1, 0.2, 0.23) * pow(ripple, 5.0);
    vec3 seen = mix(water, vec3(0.012, 0.012, 0.022), smoothstep(-0.5, -0.05, toward.y));
    float panel = smoothstep(0.35, 0.65, 0.5 + 0.5 * sin(toward.x * 9.0) * sin(toward.z * 9.0));
    seen = mix(seen, mix(vec3(0.03, 0.04, 0.048), vec3(0.16, 0.2, 0.22), panel), smoothstep(0.2, 0.6, toward.y));
    // Daylight from high behind the player, soft at the edges and very bright within.
    float day = max(0.0, dot(toward, normalize(vec3(-0.25, 0.6, 0.76))));
    seen += vec3(0.8, 0.82, 1.0) * (0.34 * pow(day, 5.0) + 3.4 * smoothstep(0.93, 0.98, day));
    // The blue glow of the lit water at the player's feet.
    float glow = max(0.0, dot(toward, normalize(vec3(0.3, -0.2, 0.9))));
    seen += vec3(0.1, 0.72, 1.0) * (0.16 * pow(glow, 3.0) + 0.9 * pow(glow, 22.0));
    // The gold lights along the alcoves, left and right.
    float level = (toward.y - 0.2) / 0.07;
    seen += vec3(1.5, 0.78, 0.26) * exp(-level * level) * smoothstep(0.35, 0.7, abs(toward.x));
    // The pale panel with the waterfall.
    seen += vec3(0.3, 0.27, 0.38) * pow(max(0.0, -toward.z), 9.0);
    return seen;
  }

  // A number from 0 to 1 that belongs to one plate.
  float plateNumber(vec2 plate) {
    return fract(sin(dot(plate, vec2(12.7, 78.2))) * 43758.5);
  }

  // The polished metal: \`paint\` is its own colour.
  vec3 metalSeen(vec3 paint) {
    vec3 toEye = normalize(cameraPosition - metalPlace);
    vec3 facing = normalize(metalNormal);
    if (dot(facing, toEye) < 0.0) {
      facing = -facing;
    }
    vec3 outward = normalize(metalOutward);
    float seam = 0.0;
    float edge = 0.0;
    if (abs(metalFlex.x) > 0.5) {
      // Overlapping plates in rows across the wing, each tipped its own way.
      vec2 grid = vec2(metalFlex.z * 6.0, metalFlex.y * 14.0);
      grid.x += 0.5 * mod(floor(grid.y), 2.0);
      vec2 within = fract(grid);
      vec2 blur = fwidth(vec2(metalFlex.z * 6.0, metalFlex.y * 14.0));
      float clear = 1.0 - smoothstep(0.25, 0.7, max(blur.x, blur.y));
      float tilt = plateNumber(floor(grid)) - 0.5;
      facing = normalize(facing + clear * (outward * (0.26 * (within.y - 0.5) + 0.09 * tilt) + cross(facing, outward) * (0.12 * (within.x - 0.5) + 0.12 * tilt)));
      seam = clear * (1.0 - smoothstep(0.0, 0.1 + blur.y, within.y)) + clear * 0.5 * (1.0 - smoothstep(0.0, 0.05 + blur.x, within.x));
      // The rolled rim round the wing.
      float rim = min(metalFlex.z, min(1.0 - metalFlex.z, (1.0 - metalFlex.y) * 1.3));
      edge = 1.0 - smoothstep(0.0, 0.045 + fwidth(rim), rim);
    }
    float isPart = step(abs(metalFlex.x), 0.5);
    float square = clamp(dot(facing, toEye), 0.0, 1.0);
    float glance = pow(1.0 - square, 4.0);
    vec3 mirror = roomSeen(reflect(-toEye, facing));
    // The plates of the face are dull: they show little of the room, and none of it sharply.
    float dull = isPart * max(0.0, -metalFlex.z);
    float copper = isPart * max(0.0, metalFlex.z);
    mirror = mix(mirror, 0.3 * mirror / (0.6 + dot(mirror, vec3(0.33))) + vec3(0.012, 0.02, 0.026), dull);
    // Blue where it faces you, turning violet as it turns away.
    vec3 tint = mix(vec3(0.66, 0.78, 0.92), vec3(0.84, 0.76, 0.94), 1.0 - square);
    tint = mix(tint, vec3(1.0), glance);
    vec3 seen = paint * (0.5 + 0.7 * max(0.0, facing.y)) * (1.0 - 0.75 * min(1.0, seam));
    seen += mirror * tint * (0.8 + 0.2 * glance) * (1.0 - 0.45 * min(1.0, seam));
    // Copper, and the cut edges of the plates, which catch a pale blue light.
    seen *= mix(vec3(1.0), vec3(1.12, 0.76, 0.74), copper);
    vec3 edgeLight = mix(vec3(0.1, 0.26, 0.32), vec3(0.42, 0.27, 0.2), copper);
    seen += isPart * metalFlex.y * edgeLight * (0.55 + 0.45 * facing.y + 1.2 * dot(mirror, vec3(0.33)));
    seen += edge * (vec3(1.0, 0.72, 0.42) * min(1.0, 1.4 * dot(mirror, vec3(0.4))) + vec3(0.1, 0.085, 0.065));
    // The brightest parts run into white instead of being cut off.
    return seen / (1.0 + 0.45 * max(seen.r, max(seen.g, seen.b)));
  }
`;

// Adds a sheet to `pile`, all of it with the same light as painted, and `flexAt(columnShare,
// rowShare)` of each corner to `flexes`.
function addPart(pile, flexes, columns, rows, pointAt, flexAt) {
  addSheet(pile, columns, rows, pointAt, noLight);
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      flexes.push(...flexAt(column / columns, row / rows));
    }
  }
}

// Gives every corner of a part the same `flex`.
function always(flex) {
  return function sameEverywhere() {
    return flex;
  };
}

// A spot on the face: `across` and `up` from its middle, and `lift` above its dome. The
// whole face is tipped up a little.
function onFace(across, up, lift) {
  const away = Math.min(1, Math.hypot(across, up) / FACE_REACH);
  const height = lift + FACE_BULGE * (1 - away * away);
  return [0.27 + 0.96 * height - 0.3 * up, 0.01 + up + 0.29 * height, across];
}

// The spots along `corners` ([across, up] each), a few on every side, and back to the first.
function outlineOf(corners, perSide) {
  const outline = [];
  for (let index = 0; index < corners.length; index += 1) {
    const from = corners[index];
    const to = corners[(index + 1) % corners.length];
    for (let part = 0; part < perSide; part += 1) {
      const share = part / perSide;
      outline.push([from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share]);
    }
  }
  outline.push(outline[0]);
  return outline;
}

// Adds a thick plate to the face: its top at `lift`, a slanted edge that catches the light,
// and walls down to `floor`. `outline` goes round it (see outlineOf()), and `rows` is how many
// rows its top has.
function addPlate(pile, flexes, outline, rows, lift, floor, slant, colour) {
  let middleAcross = 0;
  let middleUp = 0;
  const count = outline.length - 1;
  for (let index = 0; index < count; index += 1) {
    middleAcross += outline[index][0] / count;
    middleUp += outline[index][1] / count;
  }
  // The spot at one corner of the outline, drawn in from it by `inward` metres.
  function drawnIn(columnShare, inward) {
    const corner = outline[Math.round(columnShare * count)];
    const toMiddle = Math.hypot(middleAcross - corner[0], middleUp - corner[1]);
    const share = Math.min(1, inward / toMiddle);
    return [corner[0] + (middleAcross - corner[0]) * share, corner[1] + (middleUp - corner[1]) * share];
  }
  addPart(pile, flexes, count, rows, function onTop(columnShare, rowShare) {
    const rim = drawnIn(columnShare, slant);
    const spot = [middleAcross + (rim[0] - middleAcross) * rowShare, middleUp + (rim[1] - middleUp) * rowShare];
    return { place: onFace(spot[0], spot[1], lift), spot: [0, 0], colour: blend(colour, METAL_LIT, 0.4 * rowShare) };
  }, always(PLATE_FLEX));
  addPart(pile, flexes, count, 1, function onEdge(columnShare, rowShare) {
    const spot = drawnIn(columnShare, slant * (1 - rowShare));
    return { place: onFace(spot[0], spot[1], lift - slant * 0.8 * rowShare), spot: [0, 0], colour };
  }, always(EDGE_FLEX));
  addPart(pile, flexes, count, 1, function onWall(columnShare, rowShare) {
    const spot = drawnIn(columnShare, 0);
    const top = lift - slant * 0.8;
    return { place: onFace(spot[0], spot[1], top + (floor - top) * rowShare), spot: [0, 0], colour: PLATE_WALL };
  }, always(PLATE_FLEX));
}

// Adds an eye at [across, up]: a raised ring that glows, round a bulging lens.
function addEye(pile, flexes, across, up, lift, detail) {
  // [how far from the middle, how high], from the outside in.
  const ring = [[0.0325, 0], [0.0315, 0.006], [0.0275, 0.007], [0.0255, 0.002]];
  addPart(pile, flexes, detail.eyeSides, 3, function onRing(columnShare, rowShare) {
    const [reach, height] = ring[Math.round(rowShare * 3)];
    const around = columnShare * Math.PI * 2;
    return { place: onFace(across + Math.cos(around) * reach, up + Math.sin(around) * reach, lift + height), spot: [0, 0], colour: blend(EYE_RING, [16, 60, 84], [0.8, 0, 0, 0.7][Math.round(rowShare * 3)]) };
  }, always(GLOWING_FLEX));
  addPart(pile, flexes, detail.eyeSides, detail.lensRows, function onLens(columnShare, rowShare) {
    const reach = 0.0265 * rowShare;
    const around = columnShare * Math.PI * 2;
    return { place: onFace(across + Math.cos(around) * reach, up + Math.sin(around) * reach, lift + 0.002 + 0.007 * (1 - rowShare * rowShare)), spot: [0, 0], colour: blend([58, 104, 118], [20, 44, 58], rowShare) };
  }, always(PLATE_FLEX));
}

// The face: a dome of four thick plates, two on each side of a slot with a copper spine in
// it. The upper ones have one eye and the lower ones two, on a second plate that lies on top.
function addFace(pile, flexes, detail) {
  const reach = FACE_REACH;
  addPart(pile, flexes, detail.lipSides, 1, function onFloor(columnShare, rowShare) {
    const around = columnShare * Math.PI * 2;
    const [across, up] = [Math.cos(around) * reach * rowShare, Math.sin(around) * reach * rowShare];
    return { place: onFace(across, up, FACE_FLOOR), spot: [0, 0], colour: [7, 8, 12] };
  }, always(BODY_FLEX));
  // The gap between the plates runs up and out from beside the slot, and meets the rim here.
  const upperEnd = 0.84;
  const lowerStart = 0.75;
  for (const side of [-1, 1]) {
    // The rim from one turn (radians, 0 is straight out to the side) to another.
    const alongRim = function alongRim(from, to, steps) {
      const corners = [];
      for (let step = 0; step <= steps; step += 1) {
        const turn = from + ((to - from) * step) / steps;
        corners.push([side * Math.cos(turn) * reach, Math.sin(turn) * reach]);
      }
      return corners;
    };
    const upper = [[side * SLOT_HALF, -0.12 * reach], ...alongRim(upperEnd, Math.acos(SLOT_HALF / reach), detail.upperSteps)];
    addPlate(pile, flexes, outlineOf(upper, 1), detail.plateRows, 0, FACE_FLOOR, 0.006, PLATE);
    const lower = [[side * SLOT_HALF, -0.24 * reach], [side * SLOT_HALF * 0.75, -0.985 * reach], ...alongRim(-Math.acos((SLOT_HALF * 0.75) / reach) + 0.05, lowerStart, detail.lowerSteps)];
    addPlate(pile, flexes, outlineOf(lower, 1), detail.plateRows, -0.004, FACE_FLOOR, 0.006, PLATE);
    const strip = [[0.24, 0.16], [0.52, 0.5], [0.5, 0.74], [0.24, 0.9]];
    const leaf = [[0.21, -0.26], [0.5, 0.06], [0.66, 0.3], [0.86, 0.26], [0.92, 0.02], [0.86, -0.3], [0.66, -0.46], [0.4, -0.46]];
    for (const [corners, lift] of [[strip, 0.011], [leaf, 0.013]]) {
      const placed = corners.map(([across, up]) => {
        return [side * across * reach, up * reach];
      });
      addPlate(pile, flexes, outlineOf(placed, detail.perSide), detail.plateRows, lift, -0.004, 0.004, INNER_PLATE);
    }
    addEye(pile, flexes, side * 0.4 * reach, 0.6 * reach, 0.0115, detail);
    addEye(pile, flexes, side * 0.71 * reach, 0.12 * reach, 0.0135, detail);
    addEye(pile, flexes, side * 0.68 * reach, -0.24 * reach, 0.0135, detail);
    // Two small lights at the foot of the spine.
    addPart(pile, flexes, 1, 1, function onLight(columnShare, rowShare) {
      return { place: onFace(side * (0.004 + columnShare * 0.009), (-0.82 + rowShare * 0.08) * reach, -0.003), spot: [0, 0], colour: EYE_RING };
    }, always(GLOWING_FLEX));
  }
  // The spine: rods end to end, thick and thin: [from, to, how thick].
  for (const [from, to, thick] of [[0.95, 0.74, 0.01], [0.74, 0.66, 0.018], [0.64, 0.36, 0.014], [0.34, 0.24, 0.02], [0.24, -0.34, 0.015], [-0.36, -0.46, 0.02], [-0.48, -0.66, 0.013], [-0.66, -0.92, 0.018]]) {
    addPart(pile, flexes, detail.rodSides, 3, function onRod(columnShare, rowShare) {
      const around = columnShare * Math.PI;
      // The ends of a rod are closed.
      const round = [0, 1, 1, 0][Math.round(rowShare * 3)] * thick;
      const up = [from, from, to, to][Math.round(rowShare * 3)] * reach;
      return { place: onFace(Math.cos(around) * round, up, -0.024 + Math.sin(around) * round), spot: [0, 0], colour: COPPER };
    }, always(COPPER_FLEX));
  }
}

// Gives corners that lie in one spot and face nearly the same way one shared normal, so the
// middles of the plates and the seam of the body don't show in what they mirror.
function smoothSeams(geometry) {
  const places = geometry.getAttribute("position");
  const normals = geometry.getAttribute("normal");
  const spots = new Map();
  for (let index = 0; index < places.count; index += 1) {
    const key = [places.getX(index), places.getY(index), places.getZ(index)].map((part) => {
      return Math.round(part * 20000);
    }).join(" ");
    if (!spots.has(key)) {
      spots.set(key, []);
    }
    spots.get(key).push({ index, facing: [normals.getX(index), normals.getY(index), normals.getZ(index)] });
  }
  for (const corners of spots.values()) {
    for (const { index, facing } of corners) {
      const sum = [0, 0, 0];
      for (const other of corners) {
        const alike = facing[0] * other.facing[0] + facing[1] * other.facing[1] + facing[2] * other.facing[2];
        if (alike > 0.9) {
          for (let axis = 0; axis < 3; axis += 1) {
            sum[axis] += other.facing[axis];
          }
        }
      }
      const long = Math.hypot(...sum);
      if (long > 0) {
        normals.setXYZ(index, sum[0] / long, sum[1] / long, sum[2] / long);
      }
    }
  }
}

// The lip round the face, rolled over from the body.
function addLip(pile, flexes, sides) {
  // [where along the body, how far out]
  const lip = [[0.226, 0.22], [0.23, 0.236], [0.25, 0.2425], [0.266, 0.2405], [0.268, 0.234]];
  addPart(pile, flexes, sides, lip.length - 1, function onLip(columnShare, rowShare) {
    const [x, radius] = lip[Math.round(rowShare * (lip.length - 1))];
    const turn = columnShare * Math.PI * 2;
    return { place: [x - Math.sin(turn) * radius * 0.3, 0.01 + Math.sin(turn) * radius, Math.cos(turn) * radius], spot: [0, 0], colour: METAL_LIT };
  }, always(LIP_FLEX));
}

// One pouka, its face toward +x: a stout tapered body, the face, two long tail fins and the
// wings, which the shader puts in place.
function poukaGeometry(THREE, detail, hasFace) {
  const pile = makePile();
  const flexes = [];
  const outline = [[-0.46, 0.012], [-0.32, 0.055], [-0.14, 0.125], [0.06, 0.18], [0.19, 0.212], [0.232, 0.222]];
  addPart(pile, flexes, 18, outline.length - 1, function onBody(columnShare, rowShare) {
    const [x, radius] = outline[Math.round(rowShare * (outline.length - 1))];
    const turn = columnShare * Math.PI * 2;
    return { place: [x - Math.sin(turn) * radius * 0.3 * rowShare, 0.01 + Math.sin(turn) * radius, Math.cos(turn) * radius], spot: [0, 0], colour: blend(METAL_DARK, METAL_LIT, 0.2 + 0.4 * rowShare) };
  }, always(BODY_FLEX));
  if (hasFace) {
    addLip(pile, flexes, detail.lipSides);
    addFace(pile, flexes, detail);
  }
  for (const side of [-1, 1]) {
    // A broad blade: narrow where it starts, widest past the middle, and pointed.
    addPart(pile, flexes, 3, 6, function onTail(columnShare, rowShare) {
      const width = 0.06 + 0.24 * Math.sin(Math.pow(rowShare, 1.2) * Math.PI) * (1 - 0.2 * rowShare);
      return { place: [-0.22 - rowShare * 0.56, 0.02 + 0.07 * Math.sin(columnShare * Math.PI) - rowShare * 0.04, side * (0.03 + rowShare * 0.26 + (columnShare - 0.4) * width)], spot: [0, 0], colour: blend(METAL_DARK, METAL_LIT, 0.2 + 0.5 * columnShare) };
    }, always(BODY_FLEX));
    addPart(pile, flexes, 6, detail.wingRows, function onWing(columnShare, rowShare) {
      // About where it is with the wings out flat, for the size of the whole.
      return { place: [columnShare - 0.5, 0, side * rowShare * 0.8], spot: [0, 0], colour: blend(METAL_DARK, METAL_LIT, 0.15 + 0.4 * columnShare) };
    }, function flexOfWing(columnShare, rowShare) {
      return [side, rowShare, columnShare, 1];
    });
  }
  const geometry = geometryOf(THREE, pile);
  geometry.setAttribute("flex", new THREE.BufferAttribute(new Float32Array(flexes), 4));
  geometry.computeVertexNormals();
  smoothSeams(geometry);
  return geometry;
}

// The material of one pouka, with its own `bends` (the uniforms of BEND_CODE). The ones
// under the water are only shadows and mirror nothing.
function poukaMaterial(THREE, settings, day, bends, isUnder) {
  const options = { vertexColors: true, side: THREE.DoubleSide };
  if (isUnder) {
    Object.assign(options, { color: "#4d7a7c", transparent: true, opacity: 0.8, depthWrite: false });
  }
  const material = makeShownMaterial(THREE, settings, day, 0.06, options);
  const showAsPainted = material.onBeforeCompile;
  material.onBeforeCompile = function bendAndShine(shader) {
    showAsPainted(shader);
    Object.assign(shader.uniforms, bends);
    shader.vertexShader = BEND_CODE + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n" + BEND_PLACE);
    if (!isUnder) {
      shader.fragmentShader = METAL_CODE + shader.fragmentShader.replace("#include <opaque_fragment>", "if (metalFlex.w > 0.5) { outgoingLight = metalSeen(outgoingLight); }\n#include <opaque_fragment>");
    }
  };
  material.customProgramCacheKey = function cacheKey() {
    return "pouka-" + isUnder + "-" + settings.exposure;
  };
  return material;
}

// Where a pouka is on its loop at `time` seconds.
function placeAt(pouka, time, place) {
  const { middle, reach, dip, speed, phase, wobble } = pouka;
  // It takes its time where it comes past the player, and hurries round the far side.
  const even = phase + time * speed;
  const turn = even + 0.3 * Math.cos(even);
  const wide = 1 + wobble * Math.sin(turn * 2 + phase * 3);
  place.set(
    middle[0] + Math.cos(turn) * reach[0] * wide,
    middle[1] - dip * Math.sin(turn) + reach[1] * (0.75 * Math.sin(turn * 2 + phase) + 0.25 * Math.sin(turn * 5 + phase * 2)),
    middle[2] + Math.sin(turn) * reach[2] * (1 + wobble * Math.cos(turn * 3 + phase)),
  );
}

// How long a visiting pouka takes to come over and to go back, in seconds.
const VISIT_WAY = 6;

// How close a visiting pouka is, from 0 (still on its round) to 1 (in front of the player),
// `since` seconds into its visit. With reduced motion (`isStill`) it is simply there.
function closenessAt(since, isStill) {
  if (isStill) {
    return 1;
  }
  // It sets off and is back a moment inside the visit, since fly() looks a little ahead
  // and back.
  const left = VISIT_MILLISECONDS / 1000 - since;
  return smoothStep(0.3, VISIT_WAY, Math.min(since, left));
}

// Moves `place` from the round towards where a visiting pouka hovers: a little above the
// player's eyes (`viewer`) and to the left of the middle, clear of the rod and the bobber.
// It stays nearer to the middle in an upright view (`isNarrow`).
function comeClose(place, viewer, isNarrow, clock, closeness) {
  let across = viewer.x - 0.62 + 0.42 * Math.sin(clock * 0.55);
  if (isNarrow) {
    across = viewer.x - 0.12 + 0.22 * Math.sin(clock * 0.55);
  }
  const up = viewer.y + 0.86 + 0.12 * Math.sin(clock * 0.83 + 1);
  const away = viewer.z - 3.5 + 0.35 * Math.sin(clock * 0.41 + 2);
  place.set(
    place.x + (across - place.x) * closeness,
    place.y + (up - place.y) * closeness,
    place.z + (away - place.z) * closeness,
  );
}

// Adds the poukas. Returns move(clock), which puts them where they are at `clock` seconds.
export function addPoukas(THREE, context, day) {
  const { group, settings, quality } = context;
  const geometry = poukaGeometry(THREE, DETAILS[quality], true);
  // The ones under the water are only shadows.
  const shadowGeometry = poukaGeometry(THREE, DETAILS.low, false);
  const swimmers = [];
  for (const pouka of POUKAS) {
    const isUnder = pouka.isUnder === true;
    const bends = { beat: { value: 0 }, effort: { value: 0 }, sway: { value: 0.5 } };
    let shape = geometry;
    if (isUnder) {
      shape = shadowGeometry;
    }
    const mesh = new THREE.Mesh(shape, poukaMaterial(THREE, settings, day, bends, isUnder));
    mesh.scale.setScalar(pouka.size);
    if (isUnder) {
      mesh.scale.y = pouka.size * 0.02;
    }
    mesh.rotation.order = "YZX";
    // The shader moves the wings outside the shape that the renderer knows about.
    mesh.frustumCulled = false;
    mesh.renderOrder = 0.93;
    group.add(mesh);
    swimmers.push({ pouka, mesh, bends, isUnder });
  }
  // The player's eyes, as the pond was last drawn, and whether that was taller than wide.
  const viewer = new THREE.Vector3(0, 1.7, 0.2);
  let isNarrow = false;
  swimmers[0].mesh.onBeforeRender = function rememberViewer(renderer, scene, camera) {
    viewer.copy(camera.position);
    isNarrow = camera.aspect < 1;
  };
  // The visit going on: which pouka it is and how many seconds it has been, or null.
  let visit = null;
  const before = new THREE.Vector3();
  const here = new THREE.Vector3();
  const after = new THREE.Vector3();

  // Where one is `later` seconds after `clock`, on its round or on its way to the player.
  function whereAt(swimmer, clock, later, place) {
    placeAt(swimmer.pouka, clock + later, place);
    if (visit !== null && visit.swimmer === swimmer) {
      comeClose(place, viewer, isNarrow, clock + later, closenessAt(visit.since + later, visit.isStill));
    }
  }

  // Starts, follows and ends a visit. The one nearest to the player as it starts comes.
  // The clock stands at 0 with reduced motion.
  function followVisit(clock) {
    const since = poukaVisitAt("neomuna-pouka-pond", sharedClock.now());
    if (since === null) {
      visit = null;
      return;
    }
    if (visit === null) {
      let nearest = Infinity;
      for (const swimmer of swimmers) {
        placeAt(swimmer.pouka, clock - since / 1000 + VISIT_WAY / 2, here);
        const metres = here.distanceTo(viewer);
        if (!swimmer.isUnder && metres < nearest) {
          nearest = metres;
          visit = { swimmer, since: 0, isStill: false, swing: 0 };
        }
      }
    }
    visit.since = since / 1000;
    visit.isStill = clock === 0;
  }

  // Turns one the way it flies, leaning into its bend, and beats its wings.
  function fly(swimmer, clock) {
    const { pouka, mesh, bends, isUnder } = swimmer;
    const moment = 0.25;
    whereAt(swimmer, clock, -moment, before);
    whereAt(swimmer, clock, 0, here);
    whereAt(swimmer, clock, moment, after);
    const speedX = (after.x - before.x) / (2 * moment);
    const speedY = (after.y - before.y) / (2 * moment);
    const speedZ = (after.z - before.z) / (2 * moment);
    const heading = Math.atan2(-speedZ, speedX);
    // A few quick beats, then a glide. The beat's own speed goes up and down with it, so
    // it never jumps.
    const bout = clock * 0.62 + pouka.phase * 2;
    const beat = clock * 5.2 + 2.6 * Math.sin(bout) + pouka.phase * 5;
    const pull = 0.5 + 0.5 * Math.cos(bout);
    const effort = Math.min(1, Math.max(0.12, 0.12 + 0.78 * pull * pull + speedY * 0.5));
    bends.beat.value = beat;
    bends.effort.value = effort;
    mesh.position.copy(here);
    if (isUnder) {
      bends.effort.value = effort * 0.7;
      mesh.rotation.set(0, heading, 0);
      return;
    }
    // Pushed up by each beat down, and sinking between them.
    mesh.position.y += Math.sin(beat + 2.15) * 0.085 * effort * pouka.size;
    const pushX = (after.x - 2 * here.x + before.x) / (moment * moment);
    const pushZ = (after.z - 2 * here.z + before.z) / (moment * moment);
    const toTheRight = pushX * Math.sin(heading) + pushZ * Math.cos(heading);
    const lean = Math.max(-0.95, Math.min(0.95, toTheRight * 0.95));
    const climb = Math.atan2(speedY, Math.hypot(speedX, speedZ));
    mesh.rotation.set(lean, heading, climb * 0.8 + 0.1 * effort + 0.05 * effort * Math.sin(beat - 2.56));
    if (visit !== null && visit.swimmer === swimmer) {
      lookAtPlayer(swimmer, clock);
    }
  }

  // Turns the visiting one to face the player as it gets close, tilting its head this way
  // and that, and keeps its wings beating.
  function lookAtPlayer({ mesh, bends }, clock) {
    const turned = smoothStep(0.55, 1, closenessAt(visit.since, visit.isStill));
    const across = viewer.x - mesh.position.x;
    const away = viewer.z - mesh.position.z;
    const toward = Math.atan2(-away, across) + 0.32 * Math.sin(clock * 0.47);
    // How far it has to turn from the way it flies: the short way round while it is there,
    // and on from the last one while it comes and goes, so it never flips to the other side.
    const round = Math.PI * 2;
    let swing = toward - mesh.rotation.y;
    let near = 0;
    if (turned > 0 && turned < 1) {
      near = visit.swing;
    }
    swing -= Math.round((swing - near) / round) * round;
    visit.swing = swing;
    const down = Math.atan2(viewer.y - mesh.position.y, Math.hypot(across, away)) - 0.12;
    const tilt = 0.24 * Math.sin(clock * 0.62 + 1);
    mesh.rotation.set(
      mesh.rotation.x + (tilt - mesh.rotation.x) * turned,
      mesh.rotation.y + swing * turned,
      mesh.rotation.z + (down - mesh.rotation.z) * turned,
    );
    bends.effort.value = Math.max(bends.effort.value, 0.5 * turned);
  }

  return function move(clock) {
    followVisit(clock);
    for (const swimmer of swimmers) {
      fly(swimmer, clock);
    }
  };
}
