// Explore: the wind-bent trees of the Bay of Drowned Wishes (see
// drowned-wishes-around.js). The great ones are the trees the pond of Fishing
// draws (js/fishing/ponds/drowned-wishes-parts.js), at their true size and
// spread out in depth, so that they are whole trees from every side. The small
// ones on ledges and far off are cut from the same drawings.

import { countFor } from "../../fishing/scene-parts.js";
import { fractalNoise } from "../../fishing/scene-terrain.js";
import { LEFT_TREE, MIDDLE_TREE, RIGHT_TREE, makeDrawnTree } from "../../fishing/ponds/drowned-wishes-parts.js";
import { DOME, LEFT, MIDDLE, RIGHT } from "./drowned-wishes-around-stone.js";

// So far off the drawing's lines of sight are as good as parallel.
const FAR_OFF = -4000;

// The pale slender tree in the chamber, drawn after the picture of it: one bare
// stem in a double bend, a wide crown to the left and a small one high up on the
// right. Limbs and clumps of leaves are given as those of the pond's trees are.
const LAIR_TREE = {
  moss: [],
  limbs: [
    { path: [[1462, 952, 0], [1464, 915, 4], [1470, 878, 8], [1486, 852, 8], [1510, 834, 4], [1514, 806, 0], [1522, 784, 0], [1546, 768, 0], [1576, 754, 0], [1590, 738, 0]], from: 11, to: 3.5, strands: 2 },
    { path: [[1456, 948, 8], [1450, 930, 8], [1462, 905, 6]], from: 6, to: 7, strands: 1 },
    { path: [[1490, 850, 6], [1470, 840, 4], [1440, 830, 0], [1410, 818, 0], [1384, 806, 0]], from: 6, to: 1.8, strands: 1 },
    { path: [[1504, 838, 0], [1500, 812, -10], [1478, 792, -10], [1455, 772, -6], [1440, 748, 0]], from: 5, to: 1.6, strands: 0 },
    { path: [[1480, 844, 2], [1474, 815, 12], [1452, 798, 14], [1420, 786, 14]], from: 4, to: 1.4, strands: 0 },
    { path: [[1440, 830, 0], [1415, 836, 10], [1390, 830, 14], [1368, 836, 12]], from: 3, to: 1.2, strands: 0 },
    { path: [[1514, 806, 0], [1528, 774, 10], [1543, 748, 14], [1552, 726, 10]], from: 4, to: 1.5, strands: 0 },
    { path: [[1550, 766, 0], [1568, 742, -8], [1572, 722, -8]], from: 3, to: 1.4, strands: 0 },
  ],
  pads: [
    [1382, 798, 0, 26, 12, 1400, 816, 0], [1408, 790, 0, 30, 14, 1420, 812, 1], [1440, 762, 0, 32, 15, 1446, 780, 0], [1420, 744, 0, 28, 13, 1442, 760, 5], [1446, 730, 0, 26, 12, 1444, 750, 0],
    [1452, 792, 10, 30, 11, 1460, 808, 1], [1392, 822, 10, 26, 9, 1400, 830, 4], [1424, 812, 8, 28, 9, 1440, 826, 2],
    [1546, 738, 6, 26, 12, 1546, 756, 0], [1572, 728, 0, 28, 13, 1572, 742, 5], [1592, 742, 0, 20, 10, 1586, 750, 1], [1560, 754, 6, 26, 9, 1560, 764, 2],
  ],
  bareTwigs: [[1440, 832, 1400, 850], [1470, 842, 1430, 852], [1410, 820, 1372, 818], [1500, 815, 1476, 770], [1486, 855, 1446, 866], [1540, 772, 1566, 780]],
};

// Gives a drawn tree its depth. A limb leaves the drawing's plane the more the
// further it is from the root [across, down], this way or that; leaves and twigs
// go with the limbs beside them.
function spreadOut(tree, root, deep, seed) {
  // How far a place of the drawing comes out of its plane.
  function outAt(across, down, out) {
    const away = Math.hypot(across - root[0], down - root[1]);
    const swing = fractalNoise(across * 0.011 + 30, down * 0.017 + 30, seed, 2) - 0.5;
    return out * 0.6 + swing * 2.7 * Math.min(deep, away * 0.75);
  }
  // A point of a limb with its depth.
  function bendPoint(point) {
    let out = 0;
    if (point.length > 2) {
      out = point[2];
    }
    return [point[0], point[1], outAt(point[0], point[1], out)];
  }
  const limbs = tree.limbs.map((limb) => {
    return { ...limb, path: limb.path.map(bendPoint) };
  });
  const pads = [];
  tree.pads.forEach((pad, index) => {
    const out = outAt(pad[5], pad[6], pad[2]);
    pads.push([pad[0], pad[1], out, pad[3] * 1.3, pad[4] * 0.62, pad[5], pad[6], pad[7]]);
    // Every clump has one behind it or in front, or the crown would be a wall.
    let side = 1;
    if (index % 2 === 0) {
      side = -1;
    }
    pads.push([pad[0] + pad[3] * 0.35 * side, pad[1] + pad[4] * 0.3, out + side * (pad[3] * 0.9 + 10), pad[3] * 1.15, pad[4] * 0.56, pad[5], pad[6], (pad[7] + 1) % 4]);
  });
  // The bare twigs become thin limbs, so that they stay on the tree.
  let whips = [];
  if (tree.whips !== undefined) {
    whips = tree.whips;
  }
  for (const whip of whips) {
    limbs.push({ path: whip.map(bendPoint), from: 1.9, to: 0.7, strands: 0 });
  }
  for (const twig of tree.bareTwigs) {
    const start = bendPoint([twig[0], twig[1]]);
    const end = bendPoint([twig[2], twig[3]]);
    // Crooked, as old wood is.
    const bend = Math.hypot(end[0] - start[0], end[1] - start[1]) * 0.16;
    limbs.push({ path: [start, [start[0] * 0.66 + end[0] * 0.34 + bend * 0.5, start[1] * 0.66 + end[1] * 0.34 - bend, start[2] * 0.7 + end[2] * 0.3 + bend], [start[0] * 0.3 + end[0] * 0.7 - bend * 0.5, start[1] * 0.3 + end[1] * 0.7 + bend * 0.5, start[2] * 0.3 + end[2] * 0.7 - bend], end], from: 1.7, to: 0.5, strands: 0 });
  }
  return { moss: tree.moss, limbs, pads, bareTwigs: [] };
}

// Trees by the piece, gathered into meshes of wood and of leaves. Those the
// pool mirrors ("great") are kept apart from the rest ("small").
export function makeGrove(THREE) {
  const lists = { great: [[], []], small: [[], []] };
  const crownSpots = [];
  return {
    crownSpots,
    // Adds a tree's geometries, moved by `matrix`. `light` is a fixed share of
    // the sun, or null to have it worked out; `tint` the colour of its leaves.
    // `paleness` is how light its bark is, 1 for most.
    add(kind, tree, matrix, light, tint, paleness) {
      lists[kind][0].push({ geometry: tree.wood, matrix, light, tint: [paleness, 1, 1] });
      lists[kind][1].push({ geometry: tree.crown, matrix, light, tint });
      const spot = new THREE.Vector3();
      const scale = new THREE.Vector3().setFromMatrixColumn(matrix, 0).length();
      for (const pad of tree.pads) {
        spot.set(pad[0], pad[1], pad[2]).applyMatrix4(matrix);
        crownSpots.push([spot.x, spot.y, spot.z, pad[3] * scale, pad[4] * scale]);
      }
    },
    // Joins those of one kind. Returns [wood, leaves] as geometries with their
    // light.
    async finish(kind, shade, breathe) {
      const [wood, crowns] = lists[kind];
      return [await joinTrees(THREE, wood, false, shade, breathe), await joinTrees(THREE, crowns, true, shade, breathe)];
    },
  };
}

// Joins trees into one geometry with `mark` and `lit` (see the look file).
async function joinTrees(THREE, list, isCrown, shade, breathe) {
  let corners = 0;
  let faces = 0;
  for (const item of list) {
    corners += item.geometry.getAttribute("position").count;
    faces += item.geometry.getIndex().count;
  }
  const positions = new Float32Array(corners * 3);
  const normals = new Float32Array(corners * 3);
  const places = new Float32Array(corners * 2);
  const marks = new Uint8Array(corners * 4);
  const lit = new Uint8Array(corners * 4);
  const indices = new Uint32Array(faces);
  const spot = new THREE.Vector3();
  const upward = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  let corner = 0;
  let face = 0;
  let sinceBreak = 0;
  for (const item of list) {
    const { geometry, matrix, tint } = item;
    const position = geometry.getAttribute("position");
    const normal = geometry.getAttribute("normal");
    const colour = geometry.getAttribute("color");
    const uv = geometry.getAttribute("uv");
    matrix.decompose(spot, turn, scale);
    for (let index = 0; index < position.count; index += 1) {
      const here = corner + index;
      spot.fromBufferAttribute(position, index).applyMatrix4(matrix);
      upward.fromBufferAttribute(normal, index).applyQuaternion(turn).normalize();
      positions.set([spot.x, spot.y, spot.z], here * 3);
      normals.set([upward.x, upward.y, upward.z], here * 3);
      places.set([uv.getX(index), uv.getY(index)], here * 2);
      const red = colour.getX(index);
      const green = colour.getY(index);
      const blue = colour.getZ(index);
      if (isCrown) {
        // The colour's three parts go where the kind, tone and moss do.
        marks.set([Math.min(255, blue * tint[2] * 128), Math.min(255, red * tint[0] * 128), Math.min(255, green * tint[1] * 128), Math.min(255, 110 + 90 * red)], here * 4);
      } else {
        const mossy = Math.max(0, Math.min(1, (0.9 - blue / Math.max(0.01, red)) / 0.42));
        marks.set([0, Math.min(250, red * tint[0] * 128), mossy * 255, 200], here * 4);
      }
      let sun = item.light;
      if (sun === null) {
        // Corners of one card, or of one ring, stand close: every second is asked.
        if (index % 2 === 1) {
          sun = lit[(here - 1) * 4] / 255;
        } else {
          sun = shade.sunAt(spot.x, spot.y, spot.z, 1.4);
          sinceBreak += 1;
        }
      }
      lit[here * 4] = sun * 255;
      if (sinceBreak > 700) {
        sinceBreak = 0;
        await breathe();
      }
    }
    const index = geometry.getIndex();
    for (let place = 0; place < index.count; place += 1) {
      indices[face + place] = index.getX(place) + corner;
    }
    corner += position.count;
    face += index.count;
  }
  const joined = new THREE.BufferGeometry();
  joined.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  joined.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  joined.setAttribute("uv", new THREE.BufferAttribute(places, 2));
  joined.setAttribute("mark", new THREE.BufferAttribute(marks, 4));
  joined.setAttribute("lit", new THREE.BufferAttribute(lit, 4));
  joined.setIndex(new THREE.BufferAttribute(indices, 1));
  joined.computeBoundingSphere();
  for (const item of list) {
    item.geometry.dispose();
  }
  return joined;
}

// Builds a tree with its root at 0, a drawing's unit being `size` metres.
function buildTree(THREE, tree, root, size, deep, counts, random, seed) {
  const spread = spreadOut(tree, root, deep, seed);
  const made = makeDrawnTree(THREE, spread, { x: 0, y: 0, z: FAR_OFF, across: root[0], down: root[1], size }, counts, random);
  made.wood.translate(0, 0, -FAR_OFF);
  made.crown.translate(0, 0, -FAR_OFF);
  const pads = spread.pads.map((pad) => {
    return [(pad[0] - root[0]) * size, (root[1] - pad[1]) * size, pad[2] * size, pad[3] * size, pad[4] * size];
  });
  return { ...made, pads };
}

// Where small trees stand: x, y (null: on the rock there), z, height in metres,
// turn, which of the three shapes, tint.
const ORANGE = [1.18, 0.86, 0.62];
const OLIVE = [0.92, 0.96, 0.74];
const PALE = [1.25, 1.12, 0.95];
const SMALL_TREES = [
  // The cleft behind the pinnacle, and its ledges.
  [74, null, -51, 7, 0.4, 0, ORANGE], [74, 30, -63, 6, 2.6, 1, ORANGE], [77, 15, -70, 5, 3.4, 0, OLIVE], [72.5, 38, -53, 6, 1.9, 1, ORANGE],
  // The heap at the cliff's foot, and over the player's left at the back.
  [56, null, -12, 6, 0.2, 1, ORANGE], [53, null, -17, 3.6, 2.2, 0, OLIVE],
  // Along the edge of the cliff's top.
  [84, null, -78, 8, 0.2, 0, ORANGE], [81, null, -100, 7, 0.3, 1, ORANGE], [89, null, -126, 8, 0.5, 0, ORANGE], [83, null, -137, 7, 0, 2, OLIVE], [80, null, -34, 9, 0.1, 1, ORANGE],
  [70, null, 0, 8, 0.6, 0, ORANGE], [58, null, 26, 8, 0.9, 1, OLIVE], [36, null, 57, 8, 1.4, 0, ORANGE], [16, null, 76, 7, 1.7, 2, ORANGE], [-10, null, 74, 7, 1.2, 1, OLIVE], [-28, null, 86, 6, 1.6, 0, ORANGE],
  [112, null, -60, 9, 2, 1, ORANGE], [104, null, 10, 9, 0.7, 2, OLIVE], [138, null, -124, 8, 2.5, 0, ORANGE], [58, null, 72, 8, 4, 2, ORANGE], [132, null, -86, 8, 5, 0, OLIVE],
  // The low shelf at the far end.
  [84, null, -160, 8, 0.2, 0, ORANGE], [90, null, -172, 9, 0.4, 1, ORANGE], [88, null, -184, 8, 6, 2, OLIVE], [98, null, -200, 9, 0.3, 0, ORANGE], [104, null, -186, 8, 1, 1, OLIVE],
  // The dark rock on the far left of it, and the hill far out.
  [6, null, -146, 6, 0.1, 1, OLIVE], [12, null, -142, 5, 2.8, 0, OLIVE],
];
export const FAR_HILL = { x: -74, z: -166 };

// Plants all the trees. `groundOf(x, z)` is the top of the rock at a place.
export async function plantTrees(THREE, { grove, random, quality, groundOf, lairFloor, breathe }) {
  const great = {
    along: countFor(quality, 1.9, 1.5, 0.9), around: countFor(quality, 8, 6, 5), twigAlong: 2, twigs: countFor(quality, 2, 1, 0), forks: 0, cards: countFor(quality, 30, 17, 8),
  };
  const small = {
    along: countFor(quality, 1.05, 0.62, 0.4), around: countFor(quality, 5, 4, 3), twigAlong: 2, twigs: 0, forks: 0, cards: countFor(quality, 8, 5, 3),
  };
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const upright = new THREE.Vector3(0, 1, 0);

  // Puts a tree down at a place, turned and scaled.
  function putDown(kind, tree, pointX, pointY, pointZ, angle, scale, light, tint, paleness = 1) {
    turn.setFromAxisAngle(upright, angle);
    matrix.compose(new THREE.Vector3(pointX, pointY, pointZ), turn, new THREE.Vector3(scale, scale, scale));
    grove.add(kind, tree, matrix.clone(), light, tint, paleness);
  }

  // The three on the great boulders, right where the drawings have them.
  const heroes = [
    [LEFT_TREE, LEFT, [330, 740], 130, 71, [1.08, 1, 0.92]], [MIDDLE_TREE, MIDDLE, [1580, 890], 60, 73, [1.05, 1, 0.9]], [RIGHT_TREE, RIGHT, [2560, 820], 80, 79, [1.12, 0.96, 0.85]],
  ];
  for (const [drawing, boulder, root, deep, seed, tint] of heroes) {
    const tree = buildTree(THREE, drawing, root, boulder.size, deep, great, random, seed);
    putDown("great", tree, boulder.x + (root[0] - boulder.middle) * boulder.size, (boulder.foot - root[1]) * boulder.size - 0.5, boulder.z, 0, 1, null, tint);
    await breathe();
  }
  // One each side of the dome, reaching out from half way up.
  const domeLeft = buildTree(THREE, MIDDLE_TREE, [1580, 890], 0.027, 60, great, random, 83);
  putDown("small", domeLeft, DOME.x - 4.6, 4.6, DOME.z - 2.6, 0.5, 1, null, [1.2, 0.86, 0.66]);
  const domeRight = buildTree(THREE, MIDDLE_TREE, [1580, 890], 0.025, 70, great, random, 89);
  putDown("small", domeRight, DOME.x + 5, 5.6, DOME.z + 1.6, 3.5, 1, null, [0.9, 0.86, 0.7]);
  await breathe();
  // The pale one in the chamber, on the split boulder.
  const lairTree = buildTree(THREE, LAIR_TREE, [1465, 930], 0.038, 40, great, random, 97);
  putDown("small", lairTree, 128.9, lairFloor + 2.1, -125.2, -Math.PI / 2, 1, 0.8, [1.35, 1.3, 1.15], 2);
  await breathe();

  // The small ones: three shapes, each about 1 metre high, put down many times.
  const shapes = [
    buildTree(THREE, { ...MIDDLE_TREE, bareTwigs: [] }, [1580, 890], 0.0046, 70, small, random, 101),
    buildTree(THREE, { ...RIGHT_TREE, whips: [], bareTwigs: [], limbs: RIGHT_TREE.limbs.filter((limb, index) => { return index === 0 || index > 3; }) }, [2588, 850], 0.0036, 90, small, random, 103),
    buildTree(THREE, { ...LEFT_TREE, whips: [], bareTwigs: [], limbs: LEFT_TREE.limbs.slice(0, 9), pads: LEFT_TREE.pads.slice(0, 20) }, [240, 730], 0.0024, 150, small, random, 107),
  ];
  await breathe();
  for (const row of SMALL_TREES) {
    let height = row[1];
    if (height === null) {
      height = groundOf(row[0], row[2]) - 0.1 * row[3];
    }
    putDown("small", shapes[row[5]], row[0], height, row[2], row[4], row[3], null, row[6]);
  }
  // The tuft of trees on the far hill, dark in the haze.
  for (const row of [[-4, 0, 15, 0.4, 0], [6, 3, 13, 3.4, 2], [0, -6, 12, 1.4, 1]]) {
    putDown("small", shapes[row[4]], FAR_HILL.x + row[0], 17, FAR_HILL.z + row[1], row[3], row[2], 0.4, PALE);
  }
  await breathe();
}
