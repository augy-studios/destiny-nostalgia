// Fishing: the copper at the Landing (see ponds/the-landing.js): the woman who carries a jug
// on her head, with ivy down her front, and the big balls on the wall and the grass. All of
// it is solid. Colours are written as they should look on the screen (scene-paintings.js).

import { blend } from "../scene-cave.js";
import { makeShownMaterial, textureFrom } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { joinGeometries } from "../scene-plants.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { addPicturedReflection, pushLeaf, shapeOf } from "./the-landing-shapes.js";

// Where the middle of her feet is, and how tall she and her jug are together (metres).
export const STATUE = { x: 0.5, foot: 0.79, z: -14.15, tall: 4.05 };

// The big copper balls: [x, y, z, radius] each.
const BALLS = [[-3.75, 2.44, -13.75, 0.45], [-6.9, 2.16, -15.5, 0.46], [-6.4, 2.3, -17.2, 0.42]];

// Copper from its darkest to its lightest.
const COPPER = [[24, 11, 12], [60, 27, 25], [106, 52, 43], [152, 82, 67], [198, 124, 105], [240, 190, 170]];
// The way to the sun.
const SUN = [-0.52, 0.68, 0.52];

// Her body in level rings from the hem up: how high (a share of the whole), its middle
// across and out, half its width and depth, and how deep the folds of her dress are there.
const BODY = [
  [0, 0.02, 0, 0.082, 0.07, 0.13], [0.02, 0.02, 0, 0.078, 0.066, 0.13], [0.08, 0.018, 0, 0.07, 0.06, 0.12], [0.2, 0.012, 0.004, 0.071, 0.06, 0.11], [0.32, 0.004, 0.008, 0.08, 0.066, 0.11], [0.42, -0.004, 0.008, 0.088, 0.07, 0.105],
  [0.47, -0.008, 0.006, 0.086, 0.068, 0.095], [0.53, -0.014, 0.004, 0.077, 0.06, 0.085], [0.575, -0.018, 0.004, 0.066, 0.052, 0.05], [0.615, -0.02, 0.006, 0.071, 0.057, 0.03], [0.65, -0.021, 0.008, 0.077, 0.061, 0.014], [0.68, -0.022, 0.006, 0.079, 0.054, 0.004],
  [0.698, -0.022, 0.002, 0.07, 0.045, 0], [0.712, -0.021, 0, 0.043, 0.034, 0], [0.728, -0.019, 0.002, 0.024, 0.024, 0], [0.772, -0.016, 0.005, 0.0215, 0.022, 0],
];
// The same, each number by itself, as [how high, number] rows.
const BODY_LINES = [1, 2, 3, 4, 5].map((part) => {
  return BODY.map((row) => {
    return [row[0], row[part]];
  });
});

// How bright what the copper mirrors is, in the direction [x, y, z] (0 to 1): a dark garden
// below, a pale sky above with dark trees and pillars standing up into it, and the sun.
function mirroredLight(tile, x, y, z) {
  const around = Math.atan2(x, z);
  const trees = noiseAt(tile, around * 26 + 90, 30) * 0.5 + noiseAt(tile, around * 60 + 20, 70) * 0.2;
  const sky = smoothStep(trees - 0.34, trees + 0.1, y);
  let light = 0.1 + 0.05 * noiseAt(tile, around * 30, y * 40 + 60) + sky * (0.5 - 0.16 * Math.max(0, y));
  const sun = Math.max(0, x * SUN[0] + y * SUN[1] + z * SUN[2]);
  // Two bright gaps between the pillars behind the player, that run down it as streaks.
  for (const [middle, wide, strength] of [[0.62, 0.2, 0.62], [-1.15, 0.3, 0.34]]) {
    light += strength * Math.exp(-Math.pow((around - middle) / wide, 2)) * smoothStep(-0.75, -0.2, y) * smoothStep(0.85, 0.3, y);
  }
  light += 0.7 * Math.pow(sun, 26) + 0.2 * Math.pow(sun, 5);
  return light;
}

// Gives every corner of a shape its place in the copper's picture, by the way it faces: the
// picture is of a copper ball, so each bit of the shape shows what a ball would there. The
// left half is for the statue and the right one, `cell` 1, for the balls with their seams.
function shineCopper(THREE, geometry, tile, cell, bright) {
  geometry.computeVertexNormals();
  const normal = geometry.getAttribute("normal");
  const position = geometry.getAttribute("position");
  const colours = new Float32Array(normal.count * 3);
  const places = new Float32Array(normal.count * 2);
  for (let index = 0; index < normal.count; index += 1) {
    places[index * 2] = (cell + 0.5 + normal.getX(index) * 0.485) / 2;
    places[index * 2 + 1] = 0.5 + normal.getY(index) * 0.485;
    const patina = noiseAt(tile, position.getX(index) * 40 + 30, position.getY(index) * 40 + position.getZ(index) * 20) - 0.5;
    colours.fill(bright * (1 + patina * 0.3), index * 3, index * 3 + 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(places, 2));
  return geometry;
}

// A closed skin over level rings: `ringAt(share)` gives a ring's middle [x, y, z], half its
// width and half its depth, and reachAt(turn, share) how far out it goes there (about 1).
function skinGeometry(THREE, rows, sides, ringAt, reachAt) {
  const positions = [];
  const indices = [];
  for (let row = 0; row <= rows; row += 1) {
    const { middle, wide, deep } = ringAt(row / rows);
    for (let side = 0; side <= sides; side += 1) {
      const turn = (side / sides) * Math.PI * 2;
      const reach = reachAt(turn, row / rows);
      positions.push(middle[0] + Math.sin(turn) * wide * reach, middle[1], middle[2] + Math.cos(turn) * deep * reach);
      if (row > 0 && side > 0) {
        const corner = row * (sides + 1) + side;
        const under = corner - sides - 1;
        indices.push(under - 1, under, corner, under - 1, corner, corner - 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  return geometry;
}

// Her body's ring at a height (a share of the whole), in metres.
function bodyRing(high) {
  const values = BODY_LINES.map((line) => {
    return stepBetween(line, high);
  });
  return {
    middle: [STATUE.x + values[0] * STATUE.tall, STATUE.foot + high * STATUE.tall, STATUE.z + values[1] * STATUE.tall],
    wide: values[2] * STATUE.tall * 1.12, deep: values[3] * STATUE.tall, folds: values[4],
  };
}

// How far out her dress goes at `turn` (0 toward the player), with its long hanging folds.
function dressReach(turn, high) {
  const { folds } = bodyRing(high);
  const sway = Math.sin(high * 7) * 0.5;
  let reach = 1 + folds * (0.62 * Math.sin(turn * 7 + sway) + 0.42 * Math.sin(turn * 13 + 1.4 - sway * 2) + 0.2 * Math.sin(turn * 23));
  // One knee is a little forward, and her chest.
  reach += 0.12 * Math.exp(-Math.pow((turn - 0.5) / 0.4, 2) - Math.pow((high - 0.24) / 0.09, 2));
  for (const side of [0.55, Math.PI * 2 - 0.55]) {
    reach += 0.17 * Math.exp(-Math.pow((turn - side) / 0.42, 2) - Math.pow((high - 0.646) / 0.034, 2));
  }
  return reach;
}

// The place `high` up on the dress at `turn`, `out` metres in front of it.
function onDress(turn, high, out) {
  const { middle, wide, deep } = bodyRing(high);
  const reach = dressReach(turn, high);
  return [middle[0] + Math.sin(turn) * (wide * reach + out), middle[1], middle[2] + Math.cos(turn) * (deep * reach + out)];
}

// A place given in shares of her height, across, up and out, in metres.
function placeOf(point) {
  return [STATUE.x + point[0] * STATUE.tall, STATUE.foot + point[1] * STATUE.tall, STATUE.z + point[2] * STATUE.tall];
}

// A thing turned on a wheel, laid along an axis from `from` to `to` (shares of her height).
// `profile` holds [share along, radius] rows.
function turnedGeometry(THREE, from, to, profile, rows, sides) {
  const start = new THREE.Vector3(...placeOf(from));
  const way = new THREE.Vector3(...placeOf(to)).sub(start);
  const upright = new THREE.Vector3(0, 1, 0);
  const turn = new THREE.Quaternion().setFromUnitVectors(upright, way.clone().normalize());
  const long = way.length();
  const geometry = skinGeometry(THREE, rows, sides, (share) => {
    const radius = stepBetween(profile, share) * STATUE.tall;
    return { middle: [0, share * long, 0], wide: radius, deep: radius };
  }, () => {
    return 1;
  });
  geometry.applyQuaternion(turn);
  geometry.translate(start.x, start.y, start.z);
  return geometry;
}

// A limb through `points` (shares of her height), smooth, with its radius along it given by
// `profile` ([share along, radius] rows) and `flat` how thick it is from front to back as a
// share of its width.
function limbGeometry(THREE, points, profile, flat, rows, sides) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => {
    return new THREE.Vector3(...placeOf(point));
  }));
  const positions = [];
  const indices = [];
  for (let row = 0; row <= rows; row += 1) {
    const share = row / rows;
    const middle = curve.getPoint(share);
    const ahead = curve.getPoint(Math.min(1, share + 0.02));
    const behind = curve.getPoint(Math.max(0, share - 0.02));
    // The limbs lie about in one upright plane, so their front is always toward the player.
    const long = Math.max(0.0001, Math.hypot(ahead.x - behind.x, ahead.y - behind.y));
    const aside = [(ahead.y - behind.y) / long, -(ahead.x - behind.x) / long];
    const radius = stepBetween(profile, share) * STATUE.tall;
    for (let side = 0; side <= sides; side += 1) {
      const turn = (side / sides) * Math.PI * 2;
      positions.push(middle.x + aside[0] * Math.sin(turn) * radius, middle.y + aside[1] * Math.sin(turn) * radius, middle.z + Math.cos(turn) * radius * flat);
      if (row > 0 && side > 0) {
        const corner = row * (sides + 1) + side;
        const under = corner - sides - 1;
        indices.push(under - 1, under, corner, under - 1, corner, corner - 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  return geometry;
}

// The woman herself with her jug, as one copper shape.
function womanGeometry(THREE, tile, quality) {
  const sides = countFor(quality, 48, 32, 20);
  const rows = countFor(quality, 36, 24, 16);
  const small = countFor(quality, 14, 10, 7);
  const pieces = [];
  pieces.push(skinGeometry(THREE, rows, sides, (share) => {
    return bodyRing(share * 0.772);
  }, (turn, share) => {
    return dressReach(turn, share * 0.772);
  }));
  // Her head, with a nose, a brow and hair drawn back into a knot.
  pieces.push(skinGeometry(THREE, small * 2, small * 2, (share) => {
    const up = share * 2 - 1;
    const round = Math.sqrt(Math.max(0, 1 - up * up));
    const chin = 1 - 0.24 * smoothStep(0.1, -1, up);
    return { middle: placeOf([-0.014, 0.803 + up * 0.049, 0.01]), wide: round * chin * 0.0355 * STATUE.tall, deep: round * chin * 0.042 * STATUE.tall };
  }, (turn, share) => {
    const front = Math.min(turn, Math.PI * 2 - turn);
    let reach = 1 + 0.24 * Math.exp(-Math.pow(front / 0.14, 2) - Math.pow((share - 0.44) / 0.075, 2));
    reach -= 0.14 * Math.exp(-Math.pow((front - 0.42) / 0.2, 2) - Math.pow((share - 0.53) / 0.05, 2));
    reach += 0.06 * Math.exp(-Math.pow(front / 0.6, 2) - Math.pow((share - 0.62) / 0.05, 2));
    reach += 0.08 * Math.exp(-Math.pow(front / 0.2, 2) - Math.pow((share - 0.26) / 0.035, 2));
    reach += 0.07 * Math.exp(-Math.pow(front / 0.3, 2) - Math.pow((share - 0.12) / 0.06, 2));
    return reach + 0.09 * smoothStep(1.1, 1.5, front) * (1 + 0.3 * Math.sin(share * 60));
  }));
  // The jug stands on her head, leaning only a little.
  const jug = [[0, 0.018], [0.05, 0.03], [0.16, 0.046], [0.3, 0.056], [0.44, 0.058], [0.58, 0.05], [0.7, 0.034], [0.78, 0.023], [0.87, 0.021], [0.93, 0.028], [0.97, 0.035], [1, 0.034]];
  pieces.push(turnedGeometry(THREE, [-0.022, 0.842, 0.004], [0.004, 1.0, 0.008], jug, small * 2, small * 2));
  // Her arms: one bent out wide with its hand on the jug's belly, one up to its neck.
  const arms = [
    { points: [[-0.074, 0.676, 0.004], [-0.122, 0.69, 0.014], [-0.186, 0.742, 0.022], [-0.15, 0.8, 0.03], [-0.082, 0.876, 0.034]], hand: [[-0.082, 0.876, 0.034], [-0.05, 0.918, 0.04]] },
    { points: [[0.036, 0.678, 0.002], [0.074, 0.724, 0.01], [0.112, 0.806, 0.016], [0.088, 0.87, 0.024], [0.044, 0.93, 0.028]], hand: [[0.044, 0.93, 0.028], [0.014, 0.968, 0.034]] },
  ];
  for (const { points, hand } of arms) {
    // Upper arm, elbow, forearm and a thin wrist.
    pieces.push(limbGeometry(THREE, points, [[0, 0.025], [0.12, 0.024], [0.34, 0.019], [0.5, 0.0165], [0.56, 0.0172], [0.7, 0.0175], [0.86, 0.0125], [1, 0.0098]], 1, small * 2, small));
    // A flat hand, and four fingers that lie side by side on the copper.
    pieces.push(limbGeometry(THREE, [hand[0], [(hand[0][0] + hand[1][0]) / 2, (hand[0][1] + hand[1][1]) / 2, hand[0][2] + 0.003], hand[1]], [[0, 0.0098], [0.3, 0.0155], [0.6, 0.017], [0.66, 0.009], [1, 0.002]], 0.5, small, small));
    const way = [hand[1][0] - hand[0][0], hand[1][1] - hand[0][1]];
    for (let finger = 0; finger < countFor(quality, 4, 4, 0); finger += 1) {
      const aside = (finger - 1.5) * 0.17;
      const root = [hand[0][0] + way[0] * 0.5 - way[1] * aside, hand[0][1] + way[1] * 0.5 + way[0] * aside, hand[0][2] + 0.003];
      const reach = 0.62 + 0.14 * Math.sin(finger * 1.2 + 0.4);
      pieces.push(limbGeometry(THREE, [root, [root[0] + way[0] * reach * 0.5, root[1] + way[1] * reach * 0.5, root[2] + 0.006], [root[0] + way[0] * reach, root[1] + way[1] * reach, root[2] + 0.001]], [[0, 0.0042], [0.7, 0.0038], [1, 0.0016]], 0.9, 4, 5));
    }
  }
  for (const place of [[-0.072, 0.68, 0.002], [0.034, 0.682, 0]]) {
    const shoulder = new THREE.SphereGeometry(1, small, Math.round(small * 0.6));
    shoulder.scale(0.028 * STATUE.tall, 0.024 * STATUE.tall, 0.027 * STATUE.tall);
    shoulder.translate(...placeOf(place));
    pieces.push(shoulder);
  }
  return pieces.map((piece) => {
    return shineCopper(THREE, piece, tile, 0, 0.68);
  });
}

// The copper's picture: two balls side by side, as shineCopper() reads them. The right one
// has the seams of the plates that the big balls are made of.
function paintCopper(tile, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size * 2;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size * 2, size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size * 2; column += 1) {
      const isBall = column >= size;
      let x = (((column % size) + 0.5) / size - 0.5) / 0.485;
      let y = (0.5 - (row + 0.5) / size) / 0.485;
      const out = Math.hypot(x, y);
      if (out > 1) {
        x /= out;
        y /= out;
      }
      const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
      // What is mirrored there, a little blurred by the hammered copper.
      let light = 0;
      for (const [aside, under] of [[0, 0], [0.09, 0.02], [-0.09, 0.03], [0.02, 0.1], [-0.03, -0.1]]) {
        light += mirroredLight(tile, 2 * z * (x + aside), 2 * z * (y + under), 2 * z * z - 1) / 5;
      }
      let level = 0.1 + light * 1.02;
      if (isBall) {
        // A rougher, evenly lit skin.
        const facing = Math.max(0, x * SUN[0] + y * SUN[1] + z * SUN[2]);
        level = 0.24 + 0.5 * facing + 0.24 * light + 0.3 * Math.pow(facing, 12) + (noiseAt(tile, x * 60 + 90, y * 60 + 90) - 0.5) * 0.14;
        // The plates: two level seams and slanting ones between them, that bend round it.
        const high = Math.asin(Math.min(1, Math.max(-1, y * 0.94 - x * 0.2)));
        const turn = Math.atan2(x, z + 0.001) + high * 0.3;
        const upright = Math.abs(((((turn + 9) / 0.72) % 1) + 1) % 1 - 0.5) * 0.72 * Math.cos(high);
        const seam = Math.min(Math.abs(high - 0.42), Math.abs(high + 0.3), upright);
        level *= 1 - 0.42 * smoothStep(0.022, 0.004, seam);
        level += 0.08 * smoothStep(0.02, 0.03, seam) * smoothStep(0.05, 0.03, seam);
      }
      const spot = Math.min(COPPER.length - 1.001, Math.max(0, level * (COPPER.length - 1)));
      const colour = blend(COPPER[Math.floor(spot)], COPPER[Math.floor(spot) + 1], spot - Math.floor(spot));
      image.data.set([colour[0], colour[1], colour[2], 255], (row * size * 2 + column) * 4);
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

// Ivy that grows out of the jug, past the left half of her face and down her front to the hem.
function ivyGeometry(THREE, random, count) {
  const shape = shapeOf();
  const low = [[16, 28, 12], [30, 50, 20], [52, 78, 30]];
  const high = [[54, 80, 32], [94, 122, 50], [140, 164, 80]];
  // Its trail: how high, and how far round from the front it runs there, and how wide.
  const trail = [[0.1, -0.9, 0.1], [0.2, -0.4, 0.3], [0.28, -0.1, 0.42], [0.38, -0.3, 0.62], [0.5, -0.46, 0.5], [0.6, -0.7, 0.36], [0.66, -0.9, 0.26], [0.7, -0.6, 0.24]];
  for (let leaf = 0; leaf < count; leaf += 1) {
    let place;
    if (leaf % 4 === 0) {
      // Over the jug's neck and down before her face.
      const share = Math.pow(random(), 0.8);
      place = placeOf([-0.006 - 0.05 * smoothStep(0.1, 0.55, share) + (random() - 0.5) * (0.044 - 0.014 * share), 0.995 - share * 0.3, 0.036 + 0.026 * Math.sin(share * 3) + random() * 0.012]);
    } else if (leaf % 9 === 1) {
      // A thin trail down her other side.
      const up = 0.24 + random() * 0.36;
      place = onDress(0.95 + (random() - 0.5) * 0.3, up, 0.03 + random() * 0.05);
    } else {
      const up = 0.1 + Math.pow(random(), 0.6) * 0.62;
      const middle = stepBetween(trail.map((row) => {
        return [row[0], row[1]];
      }), up);
      const wide = stepBetween(trail.map((row) => {
        return [row[0], row[2]];
      }), up);
      place = onDress(middle + (random() + random() - 1) * wide, up, 0.015 + random() * 0.09);
    }
    const tone = Math.floor(random() * 3);
    pushLeaf(shape, random, place, 0.055 + random() * 0.07, [(random() - 0.5) * 1.5, -0.9, 0.5], low[tone], high[Math.floor(random() * 3)]);
  }
  return shape.finish(THREE);
}

// The statue and the balls together, as fine as `quality` asks for, with so many `sides` to
// each ball.
function copperGeometry(THREE, tile, quality, sides) {
  const pieces = womanGeometry(THREE, tile, quality);
  for (const [x, y, z, radius] of BALLS) {
    const ball = new THREE.SphereGeometry(radius, sides, Math.round(sides * 0.6));
    ball.translate(x, y, z);
    pieces.push(shineCopper(THREE, ball, tile, 1, 0.94));
  }
  return joinGeometries(THREE, pieces);
}

// Puts up the statue and the balls, with their picture in the water. `time` is the mirror's.
// Returns the shape of the ivy on her.
export function addCopper(THREE, context, day, tile, time) {
  const { group, settings, random, quality } = context;
  const geometry = copperGeometry(THREE, tile, quality, countFor(quality, 34, 28, 22));
  const map = textureFrom(THREE, paintCopper(tile, countFor(quality, 512, 384, 256)), false, countFor(quality, 4, 2, 1));
  const copper = new THREE.Mesh(geometry, makeShownMaterial(THREE, settings, day, 0.05, { map, vertexColors: true, side: THREE.DoubleSide }));
  copper.name = "copper";
  group.add(copper);
  // Broken by ripples as it is, its picture in the water needs fewer corners.
  let less = "medium";
  if (quality !== "high") {
    less = "low";
  }
  addPicturedReflection(THREE, context, day, copperGeometry(THREE, tile, less, countFor(quality, 30, 26, 22)), map, [0.5, 0.56, 0.54], time, false, 1.24);
  return ivyGeometry(THREE, random, countFor(quality, 1400, 800, 420));
}
