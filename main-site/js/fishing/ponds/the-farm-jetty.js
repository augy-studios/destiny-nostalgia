// Fishing: the old wooden jetty at the Farm (see ponds/the-farm.js): cross planks
// between pinkish beams, round posts with a rusty band, a park bench on the arm that
// goes off to the left, and what the wind has left on the boards.
//
// The planks and beams are worn, silvery boards (paintGreyPlanks, throne-world-parts.js)
// tinted by the light each piece is given. Lights are [red, green, blue] shares.

import { boxBetween } from "../scene-banks.js";
import { drawLine, makeShownMaterial, textureFrom } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { joinGeometries } from "../scene-plants.js";
import { noiseAt } from "../scene-rock-paint.js";
import { WATER_LEVEL, smoothStep } from "../scene-terrain.js";
import { paintGreyPlanks } from "./throne-world-parts.js";

/* ------------------------------------------------------------------ */
/* Sizes                                                                */
/* ------------------------------------------------------------------ */

// How high the planks and the beams round them are.
const PLANK_TOP = 0.16;
const BEAM_TOP = 0.215;
const EDGE_TOP = 0.25;

// The jetty: how far it reaches to each side, where its front ends, and where the arm on
// its left goes out to (all in metres).
const RIGHT_X = 6.2;
const LEFT_X = -10.6;
const FRONT_Z = -4.5;
const ARM_RIGHT_X = -5.95;
const ARM_FRONT_Z = -9.2;
const BEAM_WIDE = 0.3;

// The two beams along the middle, as wide apart as the real jetty is.
const MIDDLE_BEAM_X = 1.82;

// How deep one plank is, and the gap to the next.
const PLANK_DEEP = 0.165;
const PLANK_GAP = 0.012;

// How many painted boards the picture holds side by side, and metres it covers along
// them.
const STRIPS = 8;
const BOARD_LENGTH = 5;

// The planks' light: greenish tan. The beams': pale and pinkish.
const PLANK_LIGHT = [1.52, 0.96, 0.7];
const BEAM_LIGHT = [2.2, 1.18, 0.92];

// The posts: where each stands, how high its top is, how thick it is, and how far it
// leans over (metres at its top). The two far out in the lake stand either side of the
// view, so that an upright phone shows them too.
const POSTS = [
  { x: 6.78, z: -4.35, top: 1.02, radius: 0.19, leanX: 0.03, leanZ: 0 },
  { x: -5.52, z: -9.35, top: 1.0, radius: 0.15, leanX: 0.02, leanZ: 0 },
  { x: -10.95, z: -9.3, top: 1.05, radius: 0.16, leanX: -0.03, leanZ: 0 },
  { x: -10.98, z: -5.2, top: 0.95, radius: 0.16, leanX: 0.02, leanZ: 0.02 },
  { x: -3.75, z: -17.2, top: 1.8, radius: 0.25, leanX: 0.2, leanZ: 0 },
  { x: 2.6, z: -16.6, top: 1.72, radius: 0.25, leanX: 0.13, leanZ: 0 },
  { x: 8.9, z: -14.6, top: 0.85, radius: 0.19, leanX: -0.05, leanZ: 0 },
  { x: -8.3, z: -13.6, top: 0.75, radius: 0.17, leanX: -0.14, leanZ: 0.05 },
  { x: 6.6, z: -9.4, top: 0.42, radius: 0.16, leanX: 0.08, leanZ: 0 },
  { x: 12.5, z: -19, top: 0.9, radius: 0.18, leanX: 0.07, leanZ: 0 },
];
// Metres of a post, down from its top, that its picture covers.
const POST_TALL = 2.4;

/* ------------------------------------------------------------------ */
/* Boards                                                               */
/* ------------------------------------------------------------------ */

// Collects boards into one shape. addTop() lays one along x, from `left` to `right`,
// `deep` metres wide at `z`; addLongTop() lays one along z, addFace() stands
// one up between two places on the ground, and finish() gives the shape.
function startBoards(random, tile) {
  const positions = [];
  const places = [];
  const colours = [];
  const indices = [];

  // Adds one strip of the picture between two edges, given as functions of how far along
  // it is (0 to 1), `long` metres in all.
  function addStrip(long, nearAt, farAt, lightAt) {
    const steps = Math.max(1, Math.ceil(long / 0.7));
    const strip = Math.floor(random() * STRIPS);
    const start = random();
    const first = positions.length / 3;
    for (let step = 0; step <= steps; step += 1) {
      const share = step / steps;
      for (const edge of [0, 1]) {
        let place = nearAt(share);
        if (edge === 1) {
          place = farAt(share);
        }
        positions.push(place[0], place[1], place[2]);
        places.push((strip + 0.04 + edge * 0.92) / STRIPS, start + (share * long) / BOARD_LENGTH);
        colours.push(...lightAt(place));
      }
      if (step > 0) {
        const corner = first + step * 2;
        indices.push(corner - 2, corner, corner - 1, corner, corner + 1, corner - 1);
      }
    }
  }

  // The wear of a board at a place: damp, dirt and moss that run across several.
  function wornLight(light, bright, place) {
    const damp = noiseAt(tile, place[0] * 11 + 60, place[2] * 15 + 20);
    const moss = noiseAt(tile, place[0] * 17 + 130, place[2] * 21 + 90);
    const green = 0.36 * smoothStep(0.5, 0.72, moss);
    const level = bright * (0.5 + 0.9 * damp);
    return [light[0] * level * (1 - 0.16 * green), light[1] * level * (1 + 0.02 * green), light[2] * level * (1 - 0.42 * green)];
  }

  return {
    addTop(left, right, z, deep, height, light) {
      const bright = 0.76 + random() * 0.44;
      const tilt = (random() - 0.5) * 0.012;
      addStrip(right - left, (share) => {
        return [left + (right - left) * share, height + tilt, z + deep / 2];
      }, (share) => {
        return [left + (right - left) * share, height - tilt, z - deep / 2];
      }, (place) => {
        return wornLight(light, bright, place);
      });
    },
    // The top of a beam that runs along z.
    addLongTop(near, far, x, wide, height, light) {
      addStrip(near - far, (share) => {
        return [x + wide / 2, height, near + (far - near) * share];
      }, (share) => {
        return [x - wide / 2, height, near + (far - near) * share];
      }, (place) => {
        return wornLight(light, 1, place);
      });
    },
    // An upright face from one place on the ground plan ([x, z]) to another, seen from
    // the side where `from` is on the left.
    addFace(from, to, low, high, light) {
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
      addStrip(long, (share) => {
        return [from[0] + (to[0] - from[0]) * share, low, from[1] + (to[1] - from[1]) * share];
      }, (share) => {
        return [from[0] + (to[0] - from[0]) * share, high, from[1] + (to[1] - from[1]) * share];
      }, () => {
        return light;
      });
    },
    finish(THREE) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places), 2));
      geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
      geometry.setIndex(indices);
      return geometry;
    },
  };
}

// A light, `times` as bright.
function dimmed(light, times) {
  return [light[0] * times, light[1] * times, light[2] * times];
}

// Lays the planks and the beams. Returns the shape.
function boardGeometry(THREE, random, tile) {
  const boards = startBoards(random, tile);
  const step = PLANK_DEEP + PLANK_GAP;
  const beamHalf = BEAM_WIDE / 2;
  for (let z = 0.7; z > ARM_FRONT_Z + PLANK_DEEP / 2; z -= step) {
    const lift = PLANK_TOP + (random() - 0.5) * 0.008;
    boards.addTop(LEFT_X, ARM_RIGHT_X, z, PLANK_DEEP, lift, PLANK_LIGHT);
    if (z > FRONT_Z) {
      boards.addTop(ARM_RIGHT_X + BEAM_WIDE, -MIDDLE_BEAM_X - beamHalf, z, PLANK_DEEP, lift + (random() - 0.5) * 0.008, PLANK_LIGHT);
      boards.addTop(-MIDDLE_BEAM_X + beamHalf, MIDDLE_BEAM_X - beamHalf, z, PLANK_DEEP, lift, PLANK_LIGHT);
      boards.addTop(MIDDLE_BEAM_X + beamHalf, RIGHT_X, z, PLANK_DEEP, lift + (random() - 0.5) * 0.008, PLANK_LIGHT);
    }
  }
  // Beams that run out toward the lake, with their sides.
  const longBeams = [
    [-MIDDLE_BEAM_X, 0.7, FRONT_Z, BEAM_TOP], [MIDDLE_BEAM_X, 0.7, FRONT_Z, BEAM_TOP], [RIGHT_X + beamHalf, 0.7, FRONT_Z - BEAM_WIDE, EDGE_TOP],
    [ARM_RIGHT_X + beamHalf, 0.7, ARM_FRONT_Z - BEAM_WIDE, EDGE_TOP], [LEFT_X - beamHalf, 0.7, ARM_FRONT_Z - BEAM_WIDE, EDGE_TOP],
  ];
  for (const beam of longBeams) {
    const [x, near, far, top] = beam;
    boards.addLongTop(near, far, x, BEAM_WIDE, top, BEAM_LIGHT);
    boards.addFace([x - beamHalf, far], [x - beamHalf, near], PLANK_TOP - 0.02, top, dimmed(BEAM_LIGHT, 0.42));
    boards.addFace([x + beamHalf, near], [x + beamHalf, far], PLANK_TOP - 0.02, top, dimmed(BEAM_LIGHT, 0.42));
  }
  // Beams along the ends, whose near sides are in shade.
  for (const beam of [[ARM_RIGHT_X + BEAM_WIDE, RIGHT_X, FRONT_Z], [LEFT_X, ARM_RIGHT_X, ARM_FRONT_Z]]) {
    const [left, right, near] = beam;
    boards.addTop(left, right, near - beamHalf, BEAM_WIDE, EDGE_TOP, BEAM_LIGHT);
    boards.addFace([left, near], [right, near], PLANK_TOP - 0.02, EDGE_TOP, dimmed(BEAM_LIGHT, 0.36));
  }
  // The right sides of the arm and of the jetty, down to the water: a deep beam under the
  // planks.
  const outer = dimmed([1.3, 0.8, 0.52], 0.5);
  boards.addFace([ARM_RIGHT_X + BEAM_WIDE, FRONT_Z - BEAM_WIDE], [ARM_RIGHT_X + BEAM_WIDE, ARM_FRONT_Z - BEAM_WIDE], 0, PLANK_TOP - 0.02, outer);
  boards.addFace([RIGHT_X + BEAM_WIDE, 0.7], [RIGHT_X + BEAM_WIDE, FRONT_Z - BEAM_WIDE], -0.02, PLANK_TOP - 0.02, outer);
  return boards.finish(THREE);
}

// The dark under the jetty and under its arm.
function underGeometry(THREE) {
  const parts = [
    boxBetween(THREE, [LEFT_X - 0.1, -0.5, FRONT_Z - 0.16], [RIGHT_X + 0.16, 0.13, 0.9]),
    boxBetween(THREE, [LEFT_X - 0.1, -0.5, ARM_FRONT_Z - 0.12], [ARM_RIGHT_X + 0.1, 0.13, FRONT_Z]),
  ];
  return joinGeometries(THREE, parts);
}

/* ------------------------------------------------------------------ */
/* Posts                                                                */
/* ------------------------------------------------------------------ */

// The picture for the posts: on the left the round side, split old wood with a rusty
// band at its top, and on the right the sawn end, both `size` points high.
function paintPosts(random, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const scale = size / 100;
  pen.setTransform(scale, 0, 0, scale, 0, 0);
  pen.fillStyle = "#9c7050";
  pen.fillRect(0, 0, 100, 100);
  for (let grain = 0; grain < 420; grain += 1) {
    const across = random() * 74;
    const top = 5 + random() * 90;
    const long = 5 + random() * 34;
    let ink = "rgba(44, 24, 14, " + (0.12 + random() * 0.4).toFixed(2) + ")";
    if (random() < 0.4) {
      ink = "rgba(214, 170, 130, " + (0.1 + random() * 0.3).toFixed(2) + ")";
    }
    drawLine(pen, [[across, top], [across + (random() - 0.5) * 1.4, top + long / 2], [across + (random() - 0.5) * 1.6, top + long]], 0.15 + random() * 0.6, ink);
  }
  for (let split = 0; split < 9; split += 1) {
    const across = random() * 74;
    const top = 7 + random() * 60;
    drawLine(pen, [[across, top], [across + random() - 0.5, top + 10 + random() * 24]], 0.5 + random() * 0.6, "rgba(20, 10, 6, 0.75)");
  }
  // Damp and weed low down.
  const damp = pen.createLinearGradient(0, 40, 0, 74);
  damp.addColorStop(0, "rgba(30, 24, 14, 0)");
  damp.addColorStop(1, "rgba(30, 28, 16, 0.75)");
  pen.fillStyle = damp;
  pen.fillRect(0, 40, 75, 60);
  // The rusty band.
  pen.fillStyle = "#74392a";
  pen.fillRect(0, 0, 75, 5);
  // Its lower edge is worn, and the wood shows through in places.
  for (let across = 0; across < 75; across += 1.5) {
    pen.fillRect(across, 4.8, 1.6, random() * 2.4);
  }
  for (let patch = 0; patch < 16; patch += 1) {
    pen.fillStyle = "rgba(112, 78, 54, " + (0.4 + random() * 0.4).toFixed(2) + ")";
    pen.fillRect(random() * 74, 1 + random() * 5, 1 + random() * 4, 0.4 + random() * 1.4);
  }
  for (let fleck = 0; fleck < 260; fleck += 1) {
    pen.fillStyle = "rgba(" + ["74, 28, 18", "206, 112, 70", "120, 52, 32"][fleck % 3] + ", " + (0.15 + random() * 0.4).toFixed(2) + ")";
    pen.fillRect(random() * 74, random() * 6, 0.4 + random() * 2, 0.3 + random() * 1);
  }
  // The sawn end: rings and cracks.
  pen.fillStyle = "#c08c6c";
  pen.fillRect(75, 0, 25, 100);
  for (let ring = 1; ring < 9; ring += 1) {
    pen.strokeStyle = "rgba(90, 48, 32, " + (0.2 + random() * 0.3).toFixed(2) + ")";
    pen.lineWidth = 0.3;
    pen.beginPath();
    pen.arc(87.5, 12.5, ring * 1.4, 0, Math.PI * 2);
    pen.stroke();
  }
  for (let crack = 0; crack < 7; crack += 1) {
    const turn = random() * 6.283;
    drawLine(pen, [[87.5 + Math.cos(turn) * 1.5, 12.5 + Math.sin(turn) * 1.5], [87.5 + Math.cos(turn + 0.2) * 11, 12.5 + Math.sin(turn + 0.2) * 11]], 0.5, "rgba(50, 22, 14, 0.6)");
  }
  return canvas;
}

// Every post as one shape. The sun stands ahead, so the side toward the player is in soft
// shade and both edges catch a warm rim.
export function postGeometry(THREE, sides) {
  const parts = [];
  for (const post of POSTS) {
    const foot = WATER_LEVEL - 0.35;
    const tall = post.top - foot;
    const side = new THREE.CylinderGeometry(post.radius * 0.97, post.radius * 1.04, tall, sides, 5, true);
    const cap = new THREE.CircleGeometry(post.radius * 0.97, sides);
    cap.rotateX(-Math.PI / 2);
    cap.translate(0, tall / 2, 0);
    const places = side.getAttribute("uv");
    for (let index = 0; index < places.count; index += 1) {
      const down = (1 - places.getY(index)) * tall;
      places.setXY(index, places.getX(index) * 0.74, 1 - down / POST_TALL);
    }
    const capPlaces = cap.getAttribute("uv");
    for (let index = 0; index < capPlaces.count; index += 1) {
      capPlaces.setXY(index, 0.76 + capPlaces.getX(index) * 0.23, 0.76 + capPlaces.getY(index) * 0.23);
    }
    const whole = joinGeometries(THREE, [side, cap]);
    const position = whole.getAttribute("position");
    const normal = whole.getAttribute("normal");
    const colours = new Float32Array(position.count * 3);
    for (let index = 0; index < position.count; index += 1) {
      const up = position.getY(index) / tall + 0.5;
      let light = 0.17 + 0.05 * normal.getX(index);
      if (post.z < -12) {
        light *= 0.75;
      }
      let warm = 0.95 * smoothStep(0.36, -0.35, normal.getZ(index));
      if (normal.getY(index) > 0.6) {
        light = 0.95;
        warm = 0.2;
      }
      colours[index * 3] = light + warm;
      colours[index * 3 + 1] = light * 0.94 + warm * 0.72;
      colours[index * 3 + 2] = light * 0.9 + warm * 0.44;
      position.setXYZ(index, position.getX(index) + post.x + post.leanX * up, foot + up * tall, position.getZ(index) + post.z + post.leanZ * up);
    }
    whole.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    parts.push(whole);
  }
  return joinGeometries(THREE, parts);
}

/* ------------------------------------------------------------------ */
/* The bench and what lies about                                        */
/* ------------------------------------------------------------------ */

// Colours a shape in one light, dimmer on the sides that face the player.
function litAs(THREE, geometry, light) {
  const normal = geometry.getAttribute("normal");
  const colours = new Float32Array(normal.count * 3);
  for (let index = 0; index < normal.count; index += 1) {
    const level = 0.62 + 0.5 * Math.max(0, normal.getY(index)) - 0.16 * Math.max(0, normal.getZ(index)) + 0.3 * Math.max(0, -normal.getZ(index));
    colours[index * 3] = light[0] * level;
    colours[index * 3 + 1] = light[1] * level;
    colours[index * 3 + 2] = light[2] * level;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  return geometry;
}

// The park bench at the end of the arm: wooden slats on two dark iron frames. It faces
// the lake, so the player sees its back.
function benchGeometry(THREE) {
  const parts = [];
  const left = -8.75;
  const right = -6.75;
  const back = -8.05;
  const wood = [0.3, 0.13, 0.06];
  const iron = [0.045, 0.035, 0.03];
  // Seat slats, then the slats of the back, which leans toward the player.
  for (let slat = 0; slat < 5; slat += 1) {
    const z = back - 0.06 - slat * 0.105;
    parts.push(litAs(THREE, boxBetween(THREE, [left, PLANK_TOP + 0.42, z - 0.085], [right, PLANK_TOP + 0.45, z]), wood));
  }
  for (let slat = 0; slat < 5; slat += 1) {
    const low = PLANK_TOP + 0.5 + slat * 0.1;
    const z = back + 0.02 + slat * 0.028;
    parts.push(litAs(THREE, boxBetween(THREE, [left, low, z], [right, low + 0.078, z + 0.03]), [wood[0] * (0.9 + slat * 0.08), wood[1], wood[2]]));
  }
  for (const x of [left + 0.22, right - 0.27]) {
    parts.push(litAs(THREE, boxBetween(THREE, [x, PLANK_TOP, back - 0.02], [x + 0.05, PLANK_TOP + 0.5, back + 0.04]), iron));
    parts.push(litAs(THREE, boxBetween(THREE, [x, PLANK_TOP, back - 0.56], [x + 0.05, PLANK_TOP + 0.62, back - 0.5]), iron));
    parts.push(litAs(THREE, boxBetween(THREE, [x, PLANK_TOP + 0.37, back - 0.56], [x + 0.05, PLANK_TOP + 0.42, back + 0.04]), iron));
    parts.push(litAs(THREE, boxBetween(THREE, [x, PLANK_TOP + 0.6, back - 0.58], [x + 0.05, PLANK_TOP + 0.64, back + 0.1]), iron));
    const upright = boxBetween(THREE, [x, 0, 0], [x + 0.05, 0.58, 0.04]);
    upright.rotateX(0.27);
    upright.translate(0, PLANK_TOP + 0.44, back + 0.02);
    parts.push(litAs(THREE, upright, iron));
  }
  return joinGeometries(THREE, parts);
}

// A round stick through `points`, thinner toward its end.
function stickGeometry(THREE, points, radius, segments, light) {
  const places = [];
  for (const point of points) {
    places.push(new THREE.Vector3(point[0], point[1], point[2]));
  }
  const curve = new THREE.CatmullRomCurve3(places);
  const geometry = new THREE.TubeGeometry(curve, segments, radius, 6, false);
  const position = geometry.getAttribute("position");
  const middle = new THREE.Vector3();
  for (let index = 0; index < position.count; index += 1) {
    const share = Math.floor(index / 7) / segments;
    curve.getPointAt(share, middle);
    const thin = 1 - 0.7 * share;
    position.setXYZ(index, middle.x + (position.getX(index) - middle.x) * thin, middle.y + (position.getY(index) - middle.y) * thin, middle.z + (position.getZ(index) - middle.z) * thin);
  }
  return litAs(THREE, geometry, light);
}

// The dry, bent branch on the planks.
function branchGeometry(THREE, segments) {
  const y = PLANK_TOP + 0.03;
  const light = [0.17, 0.095, 0.06];
  return joinGeometries(THREE, [
    stickGeometry(THREE, [[-3.5, y, -3.8], [-3.0, y + 0.03, -3.9], [-2.62, y + 0.05, -3.9], [-2.1, y + 0.05, -4.05], [-1.6, y + 0.04, -4.08], [-1.05, y, -4.24]], 0.03, segments, light),
    stickGeometry(THREE, [[-2.95, y + 0.03, -3.9], [-2.6, y + 0.08, -4.12], [-2.2, y + 0.05, -4.3]], 0.017, segments, light),
    stickGeometry(THREE, [[-2.2, y + 0.05, -4.02], [-1.85, y + 0.07, -3.84], [-1.4, y, -3.76]], 0.014, segments, [0.26, 0.17, 0.11]),
  ]);
}

// Small fallen leaves as one shape: `spots` are their places ([x, y, z]).
export function leafGeometry(THREE, random, spots, size) {
  const positions = [];
  const colours = [];
  const inks = [[0.78, 0.5, 0.07], [0.66, 0.3, 0.05], [0.5, 0.15, 0.05], [0.6, 0.5, 0.12]];
  for (const spot of spots) {
    const turn = random() * 6.283;
    const long = size * (0.6 + random() * 0.8);
    const wide = long * 0.42;
    const curl = random() * long * 0.3;
    const along = [Math.cos(turn), Math.sin(turn)];
    const tip = [spot[0] + along[0] * long, spot[1] + curl, spot[2] + along[1] * long];
    const foot = [spot[0] - along[0] * long, spot[1], spot[2] - along[1] * long];
    const left = [spot[0] - along[1] * wide, spot[1] + 0.003, spot[2] + along[0] * wide];
    const right = [spot[0] + along[1] * wide, spot[1] + 0.003, spot[2] - along[0] * wide];
    positions.push(...foot, ...left, ...tip, ...foot, ...tip, ...right);
    const ink = inks[Math.floor(random() * inks.length)];
    const light = 0.6 + random() * 0.5;
    for (let corner = 0; corner < 6; corner += 1) {
      colours.push(ink[0] * light, ink[1] * light, ink[2] * light);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  return geometry;
}

/* ------------------------------------------------------------------ */
/* The whole jetty                                                      */
/* ------------------------------------------------------------------ */

// The arm's side over the water, for what the water mirrors of it.
export function armSideGeometry(THREE) {
  const near = FRONT_Z - BEAM_WIDE;
  return litAs(THREE, boxBetween(THREE, [ARM_RIGHT_X + BEAM_WIDE - 0.06, WATER_LEVEL, ARM_FRONT_Z - BEAM_WIDE], [ARM_RIGHT_X + BEAM_WIDE, EDGE_TOP, near]), [0.2, 0.12, 0.08]);
}

// How high the jetty is under something that lies across `x`: its planks, or a beam.
export function jettyHeightAt(x) {
  if (Math.abs(Math.abs(x) - MIDDLE_BEAM_X) < BEAM_WIDE / 2 + 0.3) {
    return BEAM_TOP;
  }
  return PLANK_TOP;
}

// Whether a place is on the jetty or its arm.
export function isOnJetty(x, z) {
  if (x < LEFT_X - BEAM_WIDE || x > RIGHT_X + BEAM_WIDE) {
    return false;
  }
  return z > FRONT_Z - BEAM_WIDE || (x < ARM_RIGHT_X + BEAM_WIDE && z > ARM_FRONT_Z - BEAM_WIDE);
}

// Builds the jetty. Returns the materials that rain makes darker.
export function addJetty(THREE, context, day, tile) {
  const { group, settings, random, quality } = context;
  const canvas = document.createElement("canvas");
  canvas.width = countFor(quality, 1024, 1024, 512);
  canvas.height = countFor(quality, 2048, 1024, 512);
  paintGreyPlanks(canvas.getContext("2d"), canvas.width, canvas.height);
  const planks = textureFrom(THREE, canvas, true, countFor(quality, 8, 4, 2));
  const boardMaterial = makeShownMaterial(THREE, settings, day, 0, { map: planks, vertexColors: true, side: THREE.DoubleSide });
  const boards = new THREE.Mesh(boardGeometry(THREE, random, tile), boardMaterial);
  boards.name = "boards";
  group.add(boards);
  const under = new THREE.Mesh(underGeometry(THREE), makeShownMaterial(THREE, settings, day, 0, { color: "#1c120c" }));
  under.name = "under";
  group.add(under);

  const wood = textureFrom(THREE, paintPosts(random, countFor(quality, 768, 512, 256)), false, countFor(quality, 4, 2, 1));
  const postMaterial = makeShownMaterial(THREE, settings, day, 0.05, { map: wood, vertexColors: true });
  const posts = new THREE.Mesh(postGeometry(THREE, countFor(quality, 20, 14, 9)), postMaterial);
  posts.name = "posts";
  group.add(posts);

  const spots = [];
  while (spots.length < 90) {
    const x = -10 + random() * 16;
    const z = -1.6 - random() * 7.4;
    if (isOnJetty(x, z) && noiseAt(tile, x * 13 + 70, z * 13 + 10) > 0.5) {
      spots.push([x, PLANK_TOP + 0.012, z]);
    }
  }
  const thingMaterial = makeShownMaterial(THREE, settings, day, 0, { vertexColors: true, side: THREE.DoubleSide });
  const things = new THREE.Mesh(joinGeometries(THREE, [benchGeometry(THREE), branchGeometry(THREE, countFor(quality, 26, 18, 10))]), thingMaterial);
  things.name = "bench";
  group.add(things);
  const leaves = new THREE.Mesh(leafGeometry(THREE, random, spots, 0.036), thingMaterial);
  leaves.name = "leaves";
  group.add(leaves);
  return [boardMaterial, postMaterial, thingMaterial];
}
