// Fishing: the set-up of a Season of the Deep fishing spot, for the ponds that
// had one: a curved raft of old planks on drums and logs, a ring of rusty
// orange lamp floats joined by red petals, and three poles with carp streamers.
//
// addFishingSet(THREE, context, options) puts it round the player, who stands
// on the raft at height 0. The pond's `deck` setting (see scene-terrain.js)
// sinks the bank under it. Nothing stands where the bobber lands: the floats
// and poles are behind or beside it, and the petals lie flat on the water.

import { WATER_LEVEL, smoothStep } from "../scene-terrain.js";
import { countFor } from "../scene-parts.js";
import { joinGeometries, taperedTube } from "../scene-plants.js";
import { seededRandom } from "../fish-models.js";

const FULL_TURN = Math.PI * 2;
// The raft's inner edge, left half (x, z); the right half mirrors it.
const RAFT_EDGE = [[-6.9, -11.4], [-6.3, -9.8], [-6.1, -8.0], [-6.1, -6.6], [-5.7, -5.5], [-4.8, -4.85], [-2.7, -4.5], [0, -4.45]];
// The planks fan out from here.
const FAN_CENTRE = [0, -15];
// The ring of floats: its middle and its radius.
const RING = { z: -5.5, radius: 12.6 };
const PLANK_STRIPS = 8;

/* ------------------------------------------------------------------ */
/* Painted textures                                                     */
/* ------------------------------------------------------------------ */

// A canvas texture painted by `paint(brush, width, height)`.
function paintedTexture(THREE, width, height, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext("2d"), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// Eight weathered planks side by side, the grain running up the picture.
function paintPlanks(brush, width, height) {
  const random = seededRandom(611);
  const strip = width / PLANK_STRIPS;
  const colours = ["#8a7760", "#74634f", "#968369", "#6a5a49", "#81705c", "#917c5f", "#776a5a", "#86705a"];
  for (let plank = 0; plank < PLANK_STRIPS; plank += 1) {
    const left = plank * strip;
    brush.fillStyle = colours[plank];
    brush.fillRect(left, 0, strip, height);
    for (let grain = 0; grain < 170; grain += 1) {
      const across = left + random() * strip;
      let ink = "rgba(38,28,16," + (0.08 + random() * 0.3) + ")";
      if (random() < 0.35) {
        ink = "rgba(196,180,132," + (0.06 + random() * 0.2) + ")";
      }
      brush.strokeStyle = ink;
      brush.lineWidth = 0.6 + random() * 1.8;
      brush.beginPath();
      // The full height, ending where it started, so the picture repeats without a seam.
      brush.moveTo(across, 0);
      brush.bezierCurveTo(across + (random() - 0.5) * 12, height * 0.3, across + (random() - 0.5) * 12, height * 0.7, across, height);
      brush.stroke();
    }
    for (let knot = 0; knot < 1; knot += 1) {
      const across = left + strip * (0.25 + random() * 0.5);
      const along = random() * height;
      for (let ring = 4; ring > 0; ring -= 1) {
        brush.strokeStyle = "rgba(35,24,12,0.45)";
        brush.lineWidth = 1.2;
        brush.beginPath();
        brush.ellipse(across, along, ring * 2, ring * 4.4, 0, 0, FULL_TURN);
        brush.stroke();
      }
    }
    // Damp green stains toward the ends, and dark edges.
    for (let stain = 0; stain < 7; stain += 1) {
      const reach = 30 + random() * 90;
      const along = reach + random() * (height - reach * 2);
      const wash = brush.createRadialGradient(left + strip / 2, along, 2, left + strip / 2, along, reach);
      wash.addColorStop(0, "rgba(74,76,48,0.2)");
      wash.addColorStop(1, "rgba(70,82,38,0)");
      brush.fillStyle = wash;
      brush.fillRect(left, along - reach, strip, reach * 2);
    }
    brush.fillStyle = "rgba(18,13,8,0.75)";
    brush.fillRect(left, 0, 2.5, height);
    brush.fillRect(left + strip - 2.5, 0, 2.5, height);
  }
}

// Peeling orange paint over rust, for the floats (and, tinted, the drums).
function paintRust(brush, width, height) {
  const random = seededRandom(77);
  brush.fillStyle = "#d9d2c4";
  brush.fillRect(0, 0, width, height);
  for (let patch = 0; patch < 300; patch += 1) {
    const size = 1 + random() * random() * 26;
    brush.fillStyle = "rgba(92,52,30," + (0.12 + random() * 0.4) + ")";
    brush.beginPath();
    brush.ellipse(random() * width, random() * height, size * 0.6, size, 0, 0, FULL_TURN);
    brush.fill();
  }
  for (let run = 0; run < 120; run += 1) {
    const across = random() * width;
    const start = random() * height;
    brush.fillStyle = "rgba(60,30,18," + (0.1 + random() * 0.25) + ")";
    brush.fillRect(across, start, 1 + random() * 2.5, 12 + random() * 60);
  }
}

/* ------------------------------------------------------------------ */
/* Shapes                                                               */
/* ------------------------------------------------------------------ */

// A turned shape round the y axis. `rings` is a list of [radius, y, colour].
function turned(THREE, rings, segments) {
  const positions = [];
  const colours = [];
  const uvs = [];
  const indices = [];
  const paint = new THREE.Color();
  for (const ring of rings) {
    paint.set(ring[2]);
    for (let step = 0; step <= segments; step += 1) {
      const angle = (step / segments) * FULL_TURN;
      positions.push(Math.cos(angle) * ring[0], ring[1], Math.sin(angle) * ring[0]);
      colours.push(paint.r, paint.g, paint.b);
      uvs.push(step / segments, ring[1] * 0.6);
    }
  }
  for (let row = 0; row < rings.length - 1; row += 1) {
    for (let step = 0; step < segments; step += 1) {
      const first = row * (segments + 1) + step;
      const above = first + segments + 1;
      indices.push(first, above, first + 1, first + 1, above, above + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// A board from its inner end to its outer end, wider at the outer one.
// `board`: { inner, outer ([x, z]), innerWidth, outerWidth, top, thickness,
// strip (which painted plank), shade }.
function boardGeometry(THREE, board) {
  const alongX = board.outer[0] - board.inner[0];
  const alongZ = board.outer[1] - board.inner[1];
  const length = Math.hypot(alongX, alongZ);
  const sideX = alongZ / length;
  const sideZ = -alongX / length;
  const corners = [];
  for (const y of [board.top - board.thickness, board.top]) {
    for (const end of [[board.inner, board.innerWidth], [board.outer, board.outerWidth]]) {
      for (const side of [-0.5, 0.5]) {
        corners.push([end[0][0] + sideX * end[1] * side, y, end[0][1] + sideZ * end[1] * side]);
      }
    }
  }
  const left = (board.strip + 0.03) / PLANK_STRIPS;
  const right = (board.strip + 0.97) / PLANK_STRIPS;
  const far = board.start + length / 6;
  const faces = [
    { list: [4, 5, 7, 6], uv: [[left, board.start], [right, board.start], [right, far], [left, far]], shade: 1 },
    { list: [0, 1, 5, 4], uv: [[left, 0], [right, 0], [right, 0.02], [left, 0.02]], shade: 0.6 },
    { list: [0, 4, 6, 2], uv: [[left, board.start], [left + 0.01, board.start], [left + 0.01, far], [left, far]], shade: 0.45 },
    { list: [1, 3, 7, 5], uv: [[right, board.start], [right, far], [right - 0.01, far], [right - 0.01, board.start]], shade: 0.45 },
  ];
  const positions = [];
  const colours = [];
  const uvs = [];
  for (const face of faces) {
    // Wound so that the top faces up.
    for (const index of [0, 2, 1, 0, 3, 2]) {
      const corner = corners[face.list[index]];
      positions.push(corner[0], corner[1], corner[2]);
      const shade = board.shade * face.shade;
      colours.push(shade * board.tint[0], shade * board.tint[1], shade * board.tint[2]);
      uvs.push(face.uv[index][0], face.uv[index][1]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.computeVertexNormals();
  return geometry;
}

// Points every `spacing` metres along the raft's whole inner edge.
function edgePoints(spacing) {
  const corners = RAFT_EDGE.slice();
  for (let index = RAFT_EDGE.length - 2; index >= 0; index -= 1) {
    corners.push([-RAFT_EDGE[index][0], RAFT_EDGE[index][1]]);
  }
  const points = [];
  let carried = 0;
  for (let index = 0; index < corners.length - 1; index += 1) {
    const from = corners[index];
    const to = corners[index + 1];
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    while (carried < length) {
      const share = carried / length;
      points.push([from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share]);
      carried += spacing;
    }
    carried -= length;
  }
  return points;
}

// The way a plank runs from a point of the edge, as an angle from straight back
// toward the player: fanned out in the middle, turning sideways on the arms.
function fanAngle(point) {
  const fanned = Math.atan2(point[0] - FAN_CENTRE[0], point[1] - FAN_CENTRE[1]);
  const turned = smoothStep(4.4, 6.1, Math.abs(point[0])) * smoothStep(4.6, 6.8, -point[1]);
  return fanned + (Math.sign(point[0]) * 1.42 - fanned) * turned;
}

/* ------------------------------------------------------------------ */
/* The raft                                                             */
/* ------------------------------------------------------------------ */

function addRaft(THREE, context, random) {
  const { group, quality } = context;
  const boards = [];
  const spacing = 0.3;
  const points = edgePoints(spacing);
  for (let index = 0; index < points.length; index += 1) {
    const point = points[index];
    const angle = fanAngle(point);
    const away = [Math.sin(angle), Math.cos(angle)];
    // How far the next plank turns from this one: what the outer end must fill.
    const spread = Math.abs(fanAngle(points[Math.min(points.length - 1, index + 1)]) - fanAngle(points[Math.max(0, index - 1)])) / 2;
    const isOut = Math.abs(point[0]) > 5.5;
    let length = 7.4;
    let ragged = 0.16;
    if (isOut) {
      length = 4.6 + random() * 0.9;
      ragged = 0.6;
    }
    const start = (random() - 0.5) * ragged;
    const skew = (random() - 0.5) * 0.05;
    const direction = [away[0] - away[1] * skew, away[1] + away[0] * skew];
    const inner = [point[0] + direction[0] * start, point[1] + direction[1] * start];
    const outer = [inner[0] + direction[0] * length, inner[1] + direction[1] * length];
    const width = spacing * (0.9 + random() * 0.07);
    let tint = [1, 1, 1];
    // A few grey-green metal sheets patch the raft at the sides.
    if (Math.abs(point[0]) > 4.3 && random() < 0.28) {
      tint = [0.95, 1.18, 1.35];
    }
    boards.push(boardGeometry(THREE, {
      inner, outer, innerWidth: width, outerWidth: width + spread * length,
      top: -0.012 + random() * 0.022, thickness: 0.07,
      strip: Math.floor(random() * PLANK_STRIPS), start: random(), shade: 0.82 + random() * 0.4, tint,
    }));
  }
  const planks = paintedTexture(THREE, 1024, 1024, paintPlanks);
  planks.wrapT = THREE.RepeatWrapping;
  const material = new THREE.MeshStandardMaterial({ map: planks, vertexColors: true, roughness: 0.88, side: THREE.DoubleSide });
  // Warmed against the green light, or the wood turns olive.
  material.color.setRGB(1.2, 0.98, 0.92);
  const mesh = new THREE.Mesh(joinGeometries(THREE, boards), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  // Drums and logs that carry it, their ends showing under the edge.
  const parts = [];
  const segments = countFor(quality, 18, 12, 8);
  const drum = [[0.02, -0.98, "#59685a"], [0.17, -0.94, "#66776a"], [0.3, -0.78, "#7d8f7f"], [0.33, -0.5, "#71826b"], [0.36, -0.46, "#4c5747"], [0.33, -0.42, "#71826b"], [0.33, 0.42, "#7d8f7f"], [0.36, 0.46, "#4c5747"], [0.33, 0.5, "#71826b"], [0.3, 0.78, "#7d8f7f"], [0.17, 0.94, "#66776a"], [0.02, 0.98, "#59685a"]];
  const log = [[0.01, -0.8, "#8a7048"], [0.17, -0.8, "#a08558"], [0.18, -0.78, "#4a3a24"], [0.19, 0.8, "#4a3a24"]];
  const lift = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
  const outward = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
  for (const place of [[-6.15, -7.6, 0], [-6.6, -10.4, 0], [6.15, -7.9, 0], [6.6, -10.6, 0], [-5.5, -5.3, 1], [-2.9, -4.62, 1], [-0.9, -4.55, 1], [1.6, -4.58, 1], [4.0, -4.7, 1], [5.6, -5.4, 1], [-6.15, -9.1, 1], [6.15, -9.3, 1]]) {
    turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), fanAngle(place));
    let shape = turned(THREE, drum, segments);
    let height = -0.2;
    if (place[2] === 1) {
      shape = turned(THREE, log, Math.max(8, segments - 6));
      turn.multiply(outward);
      height = -0.2;
    } else {
      turn.multiply(flat);
    }
    lift.compose(new THREE.Vector3(place[0], height, place[1]), turn, new THREE.Vector3(1, 1, 1));
    parts.push(shape.applyMatrix4(lift));
  }
  addGear(THREE, parts, segments);
  return parts;
}

// What the fisherfolk left on the raft's arms: two folding chairs, a cool box
// and a pair of lanterns.
function addGear(THREE, parts, segments) {
  // A box of one colour: middle, size, tilt (about x).
  function box(middle, size, tilt, colour) {
    const geometry = new THREE.BoxGeometry(size[0], size[1], size[2]);
    const paint = new THREE.Color(colour);
    const count = geometry.getAttribute("position").count;
    const colours = new Float32Array(count * 3);
    for (let index = 0; index < count; index += 1) {
      colours.set([paint.r, paint.g, paint.b], index * 3);
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    geometry.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, 0, 0)));
    geometry.translate(middle[0], middle[1], middle[2]);
    return geometry;
  }
  // Puts boxes made round the origin at a place on the raft.
  function put(boxes, x, z, turn) {
    for (const piece of boxes) {
      piece.applyMatrix4(new THREE.Matrix4().makeRotationY(turn));
      piece.translate(x, 0, z);
      parts.push(piece);
    }
  }
  for (const chair of [[-7.4, -8.2, 0.9], [7.5, -8.9, -0.7]]) {
    const pieces = [box([0, 0.42, 0], [0.52, 0.04, 0.46], 0, "#e8612c"), box([0, 0.8, -0.3], [0.52, 0.56, 0.04], -0.25, "#e8612c")];
    for (const side of [-0.27, 0.27]) {
      pieces.push(box([side, 0.5, -0.12], [0.035, 1.2, 0.035], -0.3, "#3a3a36"), box([side, 0.24, 0.04], [0.035, 0.62, 0.035], 0.6, "#3a3a36"));
    }
    put(pieces, chair[0], chair[1], chair[2]);
  }
  put([box([0, 0.2, 0], [0.62, 0.36, 0.4], 0, "#3f5a5c"), box([0, 0.41, 0], [0.66, 0.08, 0.44], 0, "#c9cdbf")], -7.2, -7.2, 0.4);
  for (const lantern of [[6.9, -7.6], [7.2, -7.9]]) {
    const shape = turned(THREE, [[0.02, 0, "#2c2c28"], [0.11, 0.01, "#2c2c28"], [0.11, 0.08, "#3c3c36"], [0.09, 0.1, "#f2e6c0"], [0.09, 0.28, "#f2e6c0"], [0.11, 0.3, "#3c3c36"], [0.05, 0.38, "#2c2c28"], [0.01, 0.39, "#2c2c28"]], Math.max(8, segments - 6));
    shape.translate(lantern[0], 0, lantern[1]);
    parts.push(shape);
  }
}

/* ------------------------------------------------------------------ */
/* Floats, petals and streamers                                         */
/* ------------------------------------------------------------------ */

// Where the ring is at `degrees` (0 is straight ahead, positive is right).
function onRing(degrees, further) {
  const angle = (degrees / 180) * Math.PI;
  return [Math.sin(angle) * (RING.radius + further), RING.z - Math.cos(angle) * (RING.radius + further)];
}

function addFloats(THREE, context, random, parts) {
  const { group, quality } = context;
  const segments = countFor(quality, 20, 14, 9);
  const orange = "#f09030";
  const rings = [
    [0.02, -0.3, "#5a1c16"], [0.4, -0.24, "#7a241b"], [0.46, -0.06, "#8a2a20"], [0.4, 0.06, "#6e2018"], [0.29, 0.12, orange], [0.29, 0.34, orange],
    [0.32, 0.36, "#8f5520"], [0.32, 0.42, "#8f5520"], [0.29, 0.44, orange], [0.27, 0.84, "#f8a040"], [0.31, 0.87, "#8f5520"], [0.31, 0.92, "#8f5520"], [0.2, 0.96, "#6b3f1c"],
    [0.19, 1.0, "#5a3820"],
  ];
  const cap = [[0.21, 1.12, "#6b3f1c"], [0.22, 1.16, "#a3642a"], [0.13, 1.22, "#8f5520"], [0.01, 1.23, "#8f5520"]];
  const lamps = [];
  const matrix = new THREE.Matrix4();
  for (const degrees of [-78, -56, -33, -12, 9, 31, 52, 74]) {
    const spot = onRing(degrees, 0);
    const lean = new THREE.Quaternion().setFromEuler(new THREE.Euler((random() - 0.5) * 0.16, random() * 6, (random() - 0.5) * 0.16));
    matrix.compose(new THREE.Vector3(spot[0], WATER_LEVEL, spot[1]), lean, new THREE.Vector3(1.05, 1.05, 1.05));
    parts.push(turned(THREE, rings, segments).applyMatrix4(matrix));
    parts.push(turned(THREE, cap, segments).applyMatrix4(matrix));
    lamps.push(turned(THREE, [[0.17, 1.0, "#ffd9a0"], [0.18, 1.06, "#ffb35c"], [0.18, 1.12, "#ff9238"]], segments).applyMatrix4(matrix));
  }
  const lampMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  lampMaterial.color.setRGB(1.7, 1.5, 1.3);
  group.add(new THREE.Mesh(joinGeometries(THREE, lamps), lampMaterial));
  return lampMaterial;
}

// Red petals lying on the water in a broken ring.
function addPetals(THREE, context, random) {
  const count = countFor(context.quality, 2600, 1500, 700);
  const positions = [];
  const colours = [];
  const paint = new THREE.Color();
  const reds = ["#c8443c", "#a8302c", "#d9604a", "#b53a34", "#e0806a"];
  for (let petal = 0; petal < count; petal += 1) {
    const degrees = -100 + random() * 200;
    // Thin where the ring has its gaps.
    if (Math.sin(degrees * 0.29 + 1) < -0.62 && random() < 0.85) {
      continue;
    }
    const spot = onRing(degrees, (random() + random() - 1) * 1.5);
    const size = 0.09 + random() * 0.13;
    const turn = random() * FULL_TURN;
    const longX = Math.cos(turn) * size;
    const longZ = Math.sin(turn) * size;
    paint.set(reds[Math.floor(random() * reds.length)]);
    const y = WATER_LEVEL + 0.03 + random() * 0.012;
    const corners = [[-longX, -longZ], [longZ * 0.45, -longX * 0.45], [longX, longZ], [-longZ * 0.45, longX * 0.45]];
    for (const index of [0, 2, 1, 0, 3, 2]) {
      positions.push(spot[0] + corners[index][0], y, spot[1] + corners[index][1]);
      colours.push(paint.r, paint.g, paint.b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.renderOrder = 1;
  context.group.add(mesh);
}

// A carp streamer flying to the right from its pole, as one mesh. Its uv.x is
// how far from the pole each point is, for the flutter. `carp`: { x, y, z,
// length, body, back, belly }.
function carpGeometry(THREE, carp, segments) {
  // Along the fish: [share of its length, half height, half width].
  const shape = [[0, 0.1, 0.1], [0.06, 0.135, 0.12], [0.2, 0.16, 0.13], [0.42, 0.14, 0.11], [0.62, 0.095, 0.07], [0.76, 0.05, 0.03], [0.82, 0.06, 0.015], [0.92, 0.14, 0.01], [1, 0.18, 0.006]];
  const positions = [];
  const colours = [];
  const uvs = [];
  const indices = [];
  const back = new THREE.Color(carp.back);
  const body = new THREE.Color(carp.body);
  const belly = new THREE.Color(carp.belly);
  const paint = new THREE.Color();
  for (let row = 0; row < shape.length; row += 1) {
    const [share, tall, wide] = shape[row];
    for (let step = 0; step <= segments; step += 1) {
      const angle = (step / segments) * FULL_TURN;
      const up = Math.sin(angle);
      let notch = 0;
      if (row === shape.length - 1) {
        notch = -(1 - Math.abs(up)) * 0.14 * carp.length;
      }
      positions.push(carp.x + share * carp.length + notch, carp.y + up * tall * carp.length, carp.z + Math.cos(angle) * wide * carp.length);
      if (up > 0) {
        paint.copy(body).lerp(back, up);
      } else {
        paint.copy(body).lerp(belly, -up);
      }
      // Bands of scales, a pale mouth.
      if (row % 2 === 0) {
        paint.multiplyScalar(0.62);
      }
      if ((row + step) % 2 === 0) {
        paint.multiplyScalar(0.7);
      }
      if (row === 0) {
        paint.set(carp.belly);
      }
      colours.push(paint.r, paint.g, paint.b);
      uvs.push(share * carp.length, up);
    }
  }
  for (let row = 0; row < shape.length - 1; row += 1) {
    for (let step = 0; step < segments; step += 1) {
      const first = row * (segments + 1) + step;
      const next = first + segments + 1;
      indices.push(first, first + 1, next, first + 1, next + 1, next);
    }
  }
  // Fins on the back and under the chest, and an eye on the side we see.
  function flat(points, colour) {
    paint.set(colour);
    const first = positions.length / 3;
    for (const point of points) {
      positions.push(carp.x + point[0] * carp.length, carp.y + point[1] * carp.length, carp.z + point[2] * carp.length);
      colours.push(paint.r, paint.g, paint.b);
      uvs.push(point[0] * carp.length, 0);
    }
    for (let corner = 1; corner < points.length - 1; corner += 1) {
      indices.push(first, first + corner, first + corner + 1);
    }
  }
  flat([[0.2, 0.14, 0], [0.32, 0.25, 0], [0.56, 0.19, 0], [0.55, 0.1, 0]], carp.back);
  flat([[0.24, -0.13, 0.08], [0.42, -0.24, 0.1], [0.44, -0.11, 0.06]], carp.back);
  const eye = [];
  const pupil = [];
  for (let step = 0; step < 8; step += 1) {
    const angle = (step / 8) * FULL_TURN;
    eye.push([0.13 + Math.cos(angle) * 0.035, 0.04 + Math.sin(angle) * 0.03, 0.13]);
    pupil.push([0.13 + Math.cos(angle) * 0.017, 0.04 + Math.sin(angle) * 0.015, 0.135]);
  }
  flat(eye, "#e8d9a0");
  flat(pupil, "#14141a");
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// A narrow ribbon flying from a pole, in the same form as carpGeometry's.
function ribbonGeometry(THREE, ribbon) {
  const positions = [];
  const colours = [];
  const uvs = [];
  const indices = [];
  const paint = new THREE.Color(ribbon.colour);
  const pieces = 8;
  for (let step = 0; step <= pieces; step += 1) {
    const share = step / pieces;
    let shade = 1;
    if (step % 2 === 1) {
      shade = ribbon.stripe;
    }
    for (const side of [-0.5, 0.5]) {
      positions.push(ribbon.x + share * ribbon.length, ribbon.y + side * 0.09, ribbon.z);
      colours.push(paint.r * shade, paint.g * shade, paint.b * shade);
      uvs.push(share * ribbon.length, side);
    }
    if (step < pieces) {
      const first = step * 2;
      indices.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// The three poles, their floats, and what flies from them. Pushes the poles
// into `parts` and returns the streamers' { time, wind } uniforms.
function addStreamers(THREE, context, poles, parts) {
  const cloth = [];
  const segments = countFor(context.quality, 14, 10, 8);
  for (const pole of poles) {
    const lean = pole.lean;
    const top = pole.height;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(pole.x, WATER_LEVEL, pole.z), new THREE.Vector3(pole.x + lean * 0.5, top * 0.5, pole.z), new THREE.Vector3(pole.x + lean, top, pole.z),
    ]);
    const shaft = taperedTube(THREE, curve, 6, 6, 0.065, 0.04);
    shaft.setAttribute("color", new THREE.BufferAttribute(new Float32Array(shaft.getAttribute("position").count * 3).fill(0.05), 3));
    parts.push(shaft);
    const foot = turned(THREE, [[0.02, -0.25, "#4a1a14"], [0.45, -0.16, "#6e2018"], [0.45, 0.06, "#7a2a1e"], [0.3, 0.12, "#5a2018"], [0.02, 0.13, "#5a2018"]], 12);
    foot.translate(pole.x, WATER_LEVEL, pole.z);
    parts.push(foot);
    for (let leg = 0; leg < 3; leg += 1) {
      const angle = leg * 2.094 + 0.4;
      const brace = taperedTube(THREE, new THREE.CatmullRomCurve3([
        new THREE.Vector3(pole.x + Math.cos(angle) * 0.34, WATER_LEVEL + 0.1, pole.z + Math.sin(angle) * 0.34), new THREE.Vector3(pole.x + Math.cos(angle) * 0.2, 0.45, pole.z + Math.sin(angle) * 0.2), new THREE.Vector3(pole.x + lean * 0.12, 1.0, pole.z),
      ]), 2, 5, 0.045, 0.04);
      brace.setAttribute("color", new THREE.BufferAttribute(new Float32Array(brace.getAttribute("position").count * 3).fill(0.07), 3));
      parts.push(brace);
    }
    for (const carp of pole.carps) {
      const share = carp.y / top;
      cloth.push(carpGeometry(THREE, { ...carp, x: pole.x + lean * share + 0.3, z: pole.z, length: carp.length }, segments));
    }
    for (const ribbon of pole.ribbons) {
      cloth.push(ribbonGeometry(THREE, { x: pole.x + lean * (ribbon[0] / top) + 0.1, y: ribbon[0], z: pole.z, length: ribbon[1], colour: ribbon[2], stripe: ribbon[3] }));
    }
  }
  const uniforms = { flutterTime: { value: 0 }, flutterWind: { value: 0.35 } };
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
  material.onBeforeCompile = function addFlutter(shader) {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = "uniform float flutterTime;\nuniform float flutterWind;\n" + shader.vertexShader
      .replace("#include <begin_vertex>", [
        "#include <begin_vertex>",
        "float reach = uv.x;",
        "float beat = flutterTime * (3.0 + 4.0 * flutterWind) - reach * 3.4 + position.y * 1.7 + position.z;",
        "transformed.z += sin(beat) * 0.13 * reach;",
        "transformed.y += (sin(beat * 0.6 + 1.0) * 0.07 - 0.16 * (1.0 - flutterWind)) * reach;",
      ].join("\n"));
  };
  material.customProgramCacheKey = function cacheKey() {
    return "fishing-streamers";
  };
  const mesh = new THREE.Mesh(joinGeometries(THREE, cloth), material);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  context.group.add(mesh);
  return uniforms;
}

/* ------------------------------------------------------------------ */
/* All of it                                                            */
/* ------------------------------------------------------------------ */

// Puts the fishing spot together. `options.poles` is a list of { x, z, height,
// lean, carps: [{ y, length, body, back, belly }], ribbons: [[y, length,
// colour, stripe]] }. scene-ponds.js runs the returned animate and setWeather.
export function addFishingSet(THREE, context, options) {
  const random = seededRandom(context.settings.seed + 400);
  const parts = addRaft(THREE, context, random);
  const lamps = addFloats(THREE, context, random, parts);
  addPetals(THREE, context, random);
  const flutter = addStreamers(THREE, context, options.poles, parts);
  const rust = paintedTexture(THREE, 256, 256, paintRust);
  rust.wrapS = THREE.RepeatWrapping;
  rust.wrapT = THREE.RepeatWrapping;
  const gear = new THREE.Mesh(joinGeometries(THREE, parts), new THREE.MeshStandardMaterial({ map: rust, vertexColors: true, roughness: 0.75, metalness: 0.1, side: THREE.DoubleSide }));
  gear.castShadow = true;
  gear.receiveShadow = true;
  context.group.add(gear);
  context.extras.fishingSet = {
    // Flutters the streamers and lets the lamps glow unsteadily.
    animate(clock) {
      flutter.flutterTime.value = clock;
      const glow = 1 + Math.sin(clock * 5.1) * Math.sin(clock * 2.3) * 0.08;
      lamps.color.setRGB(1.7 * glow, 1.5 * glow, 1.3 * glow);
    },
    // Blows the streamers out straighter in a storm.
    setWeather(look) {
      flutter.flutterWind.value = 0.35 + 0.6 * look.storminess;
    },
  };
}
