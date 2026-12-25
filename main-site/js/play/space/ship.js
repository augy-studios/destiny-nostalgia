// The player's ship in Destinillion's flight: a small courier of our own
// design, about 1.6 units long, nose along +z. A blunt arrowhead hull with
// a dark glass canopy, short swept-back wings, two engine pods and a tail
// fin. It is not a copy of any ship in Destiny.
//
// The whole ship is one mesh. Its shader lights it as the worlds are lit: one
// white Sun with hard shadows (the pods, the fin and the hull shade one another),
// sunlight thrown back by the world beside it, a thin rim so it never
// sinks into the black, and the reflection of that world in glass and metal.

import { createGlowTexture } from "./particles.js";
import { NOISE_GLSL } from "./noise.js";

// What a piece of the ship is made of (the first number of the "make"
// attribute), and which piece it is (the second), so that no piece casts a
// shadow on itself.
const PAINT = 0;
const TRIM = 1;
const GLASS = 2;
const NOZZLE = 3;
const FIRE = 4;
const HULL_PART = 0;
const WING_PART = 1;
const FIN_PART = 2;
const POD_PART = 3;

// The pods lie this far out from the middle, and this high.
const POD_ACROSS = 0.25;
const POD_HEIGHT = -0.01;

// How many corners go round the hull and the canopy, and round a pod.
const HULL_CORNERS = 32;
const POD_CORNERS = 32;

// The hull from nose to tail: [place along z, half width, height above the
// middle, depth below it].
const HULL_STATIONS = [
  [0.8, 0.001, 0.001, 0.001],
  [0.79, 0.011, 0.008, 0.008],
  [0.76, 0.02, 0.014, 0.013],
  [0.68, 0.036, 0.024, 0.021],
  [0.55, 0.06, 0.036, 0.03],
  [0.38, 0.088, 0.048, 0.038],
  [0.18, 0.12, 0.06, 0.046],
  [-0.02, 0.15, 0.07, 0.052],
  [-0.22, 0.176, 0.076, 0.056],
  [-0.42, 0.196, 0.077, 0.057],
  [-0.6, 0.204, 0.072, 0.054],
  [-0.72, 0.196, 0.062, 0.048],
  [-0.77, 0.184, 0.054, 0.043],
];

// An engine pod from its rounded front to the lip of its nozzle: [place along z,
// radius, what it is made of]. A change of material starts a new surface.
const POD_STATIONS = [
  [
    PAINT,
    [-0.13, 0.001],
    [-0.134, 0.022],
    [-0.15, 0.044],
    [-0.185, 0.069],
    [-0.24, 0.089],
    [-0.32, 0.1],
    [-0.44, 0.106],
    [-0.565, 0.107],
  ],
  [TRIM, [-0.565, 0.107], [-0.568, 0.112], [-0.6, 0.113], [-0.604, 0.107]],
  [NOZZLE, [-0.604, 0.104], [-0.66, 0.103], [-0.73, 0.098], [-0.8, 0.09], [-0.812, 0.086], [-0.812, 0.08], [-0.8, 0.077]],
  [FIRE, [-0.8, 0.077], [-0.74, 0.066], [-0.705, 0.062], [-0.7, 0.046], [-0.715, 0.044], [-0.72, 0.04], [-0.7, 0.036], [-0.69, 0.001]],
];

/* The shape. */

// Collects the ship's surfaces into one geometry.
function createHullBuilder(THREE) {
  const positions = [];
  const normals = [];
  const makes = [];
  const indices = [];
  const corner = new THREE.Vector3();
  const sideA = new THREE.Vector3();
  const sideB = new THREE.Vector3();

  // Adds a smooth sheet through rows of points ([x, y, z], the same number in
  // each row). `isClosed` joins the end of every row to its start. The sheet
  // faces outward when, seen from outside, the rows run onward and the points to the
  // right; `isFlipped` turns it round.
  function addSheet(rows, isClosed, isFlipped, material, part) {
    const start = positions.length / 3;
    const across = rows[0].length;
    let cells = across - 1;
    if (isClosed) {
      cells = across;
    }
    const sums = [];
    for (const row of rows) {
      for (const point of row) {
        positions.push(point[0], point[1], point[2]);
        makes.push(material, part);
        sums.push(new THREE.Vector3());
      }
    }
    // Adds one triangle, and its direction to those of its three corners.
    function addTriangle(first, second, third) {
      let last = third;
      let middle = second;
      if (isFlipped) {
        last = second;
        middle = third;
      }
      corner.fromArray(positions, (start + first) * 3);
      sideA.fromArray(positions, (start + middle) * 3).sub(corner);
      sideB.fromArray(positions, (start + last) * 3).sub(corner);
      sideA.cross(sideB);
      sums[first].add(sideA);
      sums[middle].add(sideA);
      sums[last].add(sideA);
      indices.push(start + first, start + middle, start + last);
    }
    for (let rowIndex = 0; rowIndex < rows.length - 1; rowIndex += 1) {
      for (let index = 0; index < cells; index += 1) {
        const next = (index + 1) % across;
        const here = rowIndex * across;
        const onward = here + across;
        addTriangle(here + index, here + next, onward + index);
        addTriangle(here + next, onward + next, onward + index);
      }
    }
    for (const sum of sums) {
      sum.normalize();
      normals.push(sum.x, sum.y, sum.z);
    }
  }

  return {
    addSheet,
    build() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
      geometry.setAttribute("make", new THREE.BufferAttribute(new Float32Array(makes), 2));
      geometry.setIndex(indices);
      return geometry;
    },
  };
}

// A ring of points round (0, middle, z): an oval that is `up` high above
// the middle and `down` deep below it. `squareness` 1 is a true oval, 0.5 a
// rounded box.
function ovalRing(z, halfWidth, middle, up, down, squareness) {
  const ring = [];
  for (let index = 0; index < HULL_CORNERS; index += 1) {
    const angle = (index / HULL_CORNERS) * Math.PI * 2;
    const sine = Math.sin(angle);
    const cosine = Math.cos(angle);
    const across = Math.sign(cosine) * Math.pow(Math.abs(cosine), squareness);
    let height = Math.sign(sine) * Math.pow(Math.abs(sine), squareness) * up;
    if (sine < 0) {
      height = height * (down / up);
    }
    ring.push([across * halfWidth, middle + height, z]);
  }
  return ring;
}

// The outline of a wing or fin cut across: from its back edge over one side,
// round the rounded front and along the other side to the back edge again.
// `place(along, side)` turns a share of the chord (0 front, 1 back) and a
// thickness (-1 to 1) into a point.
function bladeOutline(place) {
  const outline = [];
  const steps = 12;
  for (let index = -steps; index <= steps; index += 1) {
    const share = Math.abs(index) / steps;
    // More points near the front, where the blade is round.
    const along = share * share;
    const thickness = 1.9 * (Math.sqrt(along) - along) * (1 + 0.55 * (1 - along));
    outline.push(place(along, Math.sign(index) * thickness * 0.62));
  }
  return outline;
}

// Builds the geometry of the whole ship.
function buildShipGeometry(THREE) {
  const builder = createHullBuilder(THREE);

  // The hull, and the plate that closes its tail a little inside the rim.
  const hullRows = HULL_STATIONS.map((station) => {
    return ovalRing(station[0], station[1], 0, station[2], station[3], 0.86);
  });
  builder.addSheet(hullRows, true, true, PAINT, HULL_PART);
  const tail = HULL_STATIONS[HULL_STATIONS.length - 1];
  const tailRows = [
    ovalRing(tail[0], tail[1], 0, tail[2], tail[3], 0.86),
    ovalRing(tail[0] - 0.006, tail[1] * 0.97, 0, tail[2] * 0.93, tail[3] * 0.93, 0.86),
    ovalRing(tail[0] - 0.004, tail[1] * 0.93, 0, tail[2] * 0.82, tail[3] * 0.82, 0.86),
    ovalRing(tail[0] + 0.03, tail[1] * 0.9, 0, tail[2] * 0.74, tail[3] * 0.74, 0.86),
    ovalRing(tail[0] + 0.032, 0.001, 0, 0.001, 0.001, 0.86),
  ];
  builder.addSheet(tailRows, true, true, TRIM, HULL_PART);

  // The canopy: the top of a long egg, rising out of the hull.
  const canopyRows = [];
  for (let index = 0; index <= 18; index += 1) {
    const angle = (index / 18) * Math.PI;
    const along = Math.cos(angle);
    const size = Math.max(Math.sqrt(1 - Math.pow(Math.abs(along), 2.7)), 0.002);
    canopyRows.push(ovalRing(0.15 + 0.27 * along, 0.07 * size, 0.03, 0.084 * size, 0.01 * size, 1));
  }
  builder.addSheet(canopyRows, true, true, GLASS, HULL_PART);

  // The raised spine, starting behind the glass and running into the tail.
  const spineRows = [
    ovalRing(-0.1, 0.004, 0.06, 0.004, 0.02, 0.6),
    ovalRing(-0.115, 0.03, 0.06, 0.026, 0.02, 0.6),
    ovalRing(-0.16, 0.042, 0.06, 0.036, 0.02, 0.6),
    ovalRing(-0.4, 0.04, 0.06, 0.038, 0.02, 0.6),
    ovalRing(-0.62, 0.03, 0.05, 0.034, 0.02, 0.6),
    ovalRing(-0.7, 0.012, 0.045, 0.018, 0.02, 0.6),
    ovalRing(-0.715, 0.002, 0.045, 0.004, 0.02, 0.6),
  ];
  builder.addSheet(spineRows, true, true, TRIM, HULL_PART);

  // The wings: thin and swept back, their roots inside the hull, rising a
  // little toward the tips. The left one is the right one mirrored.
  for (const sideSign of [-1, 1]) {
    const rows = [];
    const spans = 10;
    for (let index = 0; index <= spans + 2; index += 1) {
      const span = Math.min(index / spans, 1);
      // Two more rows close the tip.
      let closing = 1;
      if (index > spans) {
        closing = 1 - (index - spans) * 0.5;
      }
      const across = 0.06 + 0.76 * span + (1 - closing) * 0.012;
      const front = 0.16 - 0.66 * span - (1 - closing) * 0.02;
      const back = -0.62 - 0.06 * span + (1 - closing) * 0.01;
      const thickness = (0.03 - 0.021 * span) * closing;
      const height = -0.03 + 0.05 * span;
      rows.push(
        bladeOutline((along, side) => {
          return [sideSign * across, height + side * thickness, front + (back - front) * along];
        })
      );
    }
    builder.addSheet(rows, false, sideSign > 0, PAINT, WING_PART);
  }

  // The tail fin, leaning back.
  const finRows = [];
  for (let index = 0; index <= 8; index += 1) {
    const span = Math.min(index / 6, 1);
    let closing = 1;
    if (index > 6) {
      closing = 1 - (index - 6) * 0.5;
    }
    const height = 0.05 + 0.19 * span + (1 - closing) * 0.006;
    const front = -0.36 - 0.17 * span;
    const back = -0.67 - 0.05 * span;
    const thickness = (0.014 - 0.007 * span) * closing;
    finRows.push(
      bladeOutline((along, side) => {
        return [side * thickness, height, front + (back - front) * along];
      })
    );
  }
  builder.addSheet(finRows, false, false, TRIM, FIN_PART);

  // The engine pods.
  for (const sideSign of [-1, 1]) {
    for (const surface of POD_STATIONS) {
      const material = surface[0];
      const rows = surface.slice(1).map((station) => {
        const ring = [];
        for (let index = 0; index < POD_CORNERS; index += 1) {
          const angle = (index / POD_CORNERS) * Math.PI * 2;
          ring.push([sideSign * POD_ACROSS + Math.cos(angle) * station[1], POD_HEIGHT + Math.sin(angle) * station[1], station[0]]);
        }
        return ring;
      });
      builder.addSheet(rows, true, true, material, POD_PART);
    }
  }
  return builder.build();
}

/* The light. */

// Everything is worked out in the ship's own space, where the shapes that
// cast shadows are simple.
const SHIP_VERTEX_GLSL = `
attribute vec2 make;
uniform vec3 sunDirection;
uniform vec3 worldDirection;
uniform vec3 rimDirection;
varying vec3 vPoint;
varying vec3 vNormalLocal;
varying vec3 vCamera;
varying vec3 vSun;
varying vec3 vWorld;
varying vec3 vRim;
varying vec2 vMake;
void main() {
  mat3 toLocal = transpose(mat3(modelMatrix));
  vPoint = position;
  vNormalLocal = normal;
  vCamera = toLocal * (cameraPosition - modelMatrix[3].xyz);
  vSun = toLocal * sunDirection;
  vWorld = toLocal * worldDirection;
  vRim = toLocal * rimDirection;
  vMake = make;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SHIP_FRAGMENT_GLSL = `
uniform vec3 sunColour;
uniform vec3 bounceColour;
uniform float bounceStrength;
uniform float worldSize;
uniform vec3 rimColour;
uniform float rimStrength;
uniform vec3 accentColour;
uniform float heat;
varying vec3 vPoint;
varying vec3 vNormalLocal;
varying vec3 vCamera;
varying vec3 vSun;
varying vec3 vWorld;
varying vec3 vRim;
varying vec2 vMake;

const vec2 POD = vec2(${POD_ACROSS.toFixed(3)}, ${POD_HEIGHT.toFixed(3)});

float hashOf(vec2 cell) {
  return hash13(vec3(cell, 4.7));
}

// Where a line of uneven plates stands: x is the plate's number, y how
// far the nearest joint is.
vec2 plateAlong(float place, float size, float seed) {
  float number = floor(place / size);
  float edge = (number + 0.5 * hashOf(vec2(number, seed))) * size;
  if (place < edge) {
    number -= 1.0;
    edge = (number + 0.5 * hashOf(vec2(number, seed))) * size;
  }
  float next = (number + 1.0 + 0.5 * hashOf(vec2(number + 1.0, seed))) * size;
  return vec2(number, min(place - edge, next - place));
}

// How much sunlight gets past an engine pod. side is 1 or -1.
float podShadow(vec3 point, vec3 sun, float side) {
  vec2 from = point.xy - vec2(POD.x * side, POD.y);
  float turn = max(dot(sun.xy, sun.xy), 0.0001);
  float along = -dot(from, sun.xy) / turn;
  if (along <= 0.0) {
    return 1.0;
  }
  float miss = length(from + sun.xy * along);
  float enter = along - sqrt(max(0.0114 - miss * miss, 0.0) / turn);
  float place = point.z + sun.z * enter;
  float inside = smoothstep(-0.82, -0.8, place) * (1.0 - smoothstep(-0.17, -0.14, place));
  return 1.0 - inside * (1.0 - smoothstep(0.101, 0.11, miss));
}

// How much sunlight gets past an egg shape.
float eggShadow(vec3 point, vec3 sun, vec3 centre, vec3 size) {
  vec3 from = (point - centre) / size;
  vec3 toward = sun / size;
  float along = -dot(from, toward) / dot(toward, toward);
  if (along <= 0.0) {
    return 1.0;
  }
  return smoothstep(0.93, 1.02, length(from + toward * along));
}

// How much sunlight gets past the tail fin.
float finShadow(vec3 point, vec3 sun) {
  if (abs(sun.x) < 0.001) {
    return 1.0;
  }
  float along = -point.x / sun.x;
  if (along < 0.02) {
    return 1.0;
  }
  vec3 crossing = point + sun * along;
  float up = clamp((crossing.y - 0.05) / 0.19, 0.0, 1.0);
  float soft = 0.004 + along * 0.02;
  float inside = smoothstep(-soft, soft, 0.24 - crossing.y) * smoothstep(-soft, soft, crossing.y - 0.04);
  inside *= smoothstep(-soft, soft, crossing.z - (-0.67 - 0.05 * up)) * smoothstep(-soft, soft, (-0.36 - 0.17 * up) - crossing.z);
  return 1.0 - inside;
}

// The picture a mirror shows in a direction: black space, and the sunlit
// side of the world beside the ship. blur softens its edge.
vec3 mirrored(vec3 direction, vec3 world, vec3 sun, float blur) {
  float lean = dot(direction, world);
  float limb = sqrt(1.0 - worldSize * worldSize);
  float cover = smoothstep(limb - blur, limb + blur * 0.3, lean);
  float depth = sqrt(max(worldSize * worldSize - (1.0 - lean * lean), 0.0));
  vec3 upright = (direction * (lean - depth) - world) / worldSize;
  return bounceColour * cover * smoothstep(0.0, 0.7, dot(upright, sun)) * 0.7;
}

void main() {
  vec3 sun = normalize(vSun);
  vec3 world = normalize(vWorld);
  vec3 toEye = normalize(vCamera - vPoint);
  vec3 level = normalize(vNormalLocal);
  int kind = int(vMake.x + 0.5);
  int part = int(vMake.y + 0.5);
  float side = 1.0;
  if (vPoint.x < 0.0) {
    side = -1.0;
  }
  float pixel = max(length(dFdx(vPoint)), length(dFdy(vPoint)));
  vec2 podAway = vec2(abs(vPoint.x) - POD.x, vPoint.y - POD.y);

  // The plates: a little different in shade, gloss and lie, with thin joints.
  vec2 place = vec2(vPoint.x + vPoint.y * 0.6, vPoint.z);
  if (part == 3) {
    place.x = atan(podAway.y, podAway.x) * 0.1;
  }
  vec2 row = plateAlong(place.y, 0.19, 3.0 + float(part));
  vec2 column = plateAlong(place.x, 0.13, row.x + 17.0 * float(part));
  float plate = hashOf(vec2(row.x, column.x) + float(part) * 9.0);
  float jointWidth = max(0.0022, pixel * 0.8);
  float joint = (1.0 - smoothstep(jointWidth * 0.4, jointWidth, min(row.y, column.y))) * 0.0022 / jointWidth;

  // What it is made of.
  float grime = fbm(vec3(vPoint.x * 9.0, vPoint.y * 9.0, vPoint.z * 2.6) + 5.0);
  float speckle = valueNoise(vPoint * vec3(60.0, 60.0, 34.0));
  vec3 albedo = vec3(0.44, 0.445, 0.455);
  vec3 mirrorColour = vec3(0.045);
  float roughness = 0.42 + 0.16 * (plate - 0.5) + 0.16 * (grime - 0.5);
  float plateShown = 1.0;
  if (kind == 1) {
    albedo = vec3(0.045, 0.048, 0.055);
    mirrorColour = vec3(0.09);
    roughness = 0.5 + 0.15 * (grime - 0.5);
  } else if (kind == 2) {
    albedo = vec3(0.002) + accentColour * 0.012;
    mirrorColour = vec3(0.05);
    roughness = 0.08;
    plateShown = 0.0;
    // Two thin frames across the glass, and its seat in the hull.
    float frame = min(abs(vPoint.z - 0.24), abs(vPoint.z - 0.02));
    float seat = vPoint.y - 0.03 - 0.022 * smoothstep(0.42, 0.0, vPoint.z);
    float metal = max(1.0 - smoothstep(0.004, 0.004 + pixel, frame), 1.0 - smoothstep(0.004, 0.004 + pixel, seat));
    albedo = mix(albedo, vec3(0.05), metal);
    roughness = mix(roughness, 0.45, metal);
  } else if (kind >= 3) {
    albedo = vec3(0.02);
    mirrorColour = vec3(0.3, 0.27, 0.24) * (0.6 + 0.6 * grime);
    roughness = 0.36 + 0.2 * grime;
    plateShown = 0.0;
  }
  if (kind < 2) {
    albedo *= 0.9 + 0.2 * plate;
    albedo *= 0.86 + 0.22 * grime + 0.1 * (speckle - 0.5);
    albedo *= 1.0 - 0.7 * joint;
  }
  // The coloured stripe across each wing near its tip.
  if (part == 1) {
    float stripe = smoothstep(0.03 + pixel * 0.5, 0.03 - pixel * 0.5, abs(abs(vPoint.x) - 0.72));
    albedo = mix(albedo, accentColour * (0.7 + 0.25 * grime), stripe);
  }
  // Soot blown over the tail from the nozzles.
  float soot = smoothstep(-0.42, -0.78, vPoint.z) * exp(-max(length(podAway) - 0.1, 0.0) * 9.0) * smoothstep(0.25, 0.7, grime + 0.12);
  if (kind < 2) {
    albedo *= 1.0 - 0.75 * soot;
    roughness += 0.2 * soot;
  }

  vec3 tilt = vec3(hashOf(vec2(plate, 1.0)), hashOf(vec2(plate, 2.0)), hashOf(vec2(plate, 3.0))) - 0.5;
  vec3 normal = normalize(level + tilt * 0.05 * plateShown);
  roughness = clamp(roughness, 0.06, 1.0);

  // Corners where two parts meet see less of the sky.
  float open = 1.0;
  if (part < 3) {
    float beside = smoothstep(-0.86, -0.78, vPoint.z) * (1.0 - smoothstep(-0.2, -0.1, vPoint.z));
    open *= 1.0 - 0.75 * beside * exp(-max(length(podAway) - 0.106, 0.0) / 0.035);
  } else if (kind < 3) {
    open *= 1.0 - 0.6 * exp(-abs(vPoint.y + 0.02) / 0.028);
  }
  if (part == 1) {
    open *= 1.0 - 0.6 * exp(-max(abs(vPoint.x) - 0.12 * (0.95 - vPoint.z), 0.0) / 0.03);
  }

  // Hard sunlight.
  float toSun = dot(normal, sun);
  float lit = max(toSun, 0.0) * smoothstep(-0.02, 0.04, dot(level, sun));
  if (lit > 0.0) {
    if (part != 3 || side < 0.0) {
      lit *= podShadow(vPoint, sun, 1.0);
    }
    if (part != 3 || side > 0.0) {
      lit *= podShadow(vPoint, sun, -1.0);
    }
    if (part != 0) {
      lit *= eggShadow(vPoint, sun, vec3(0.0, 0.008, -0.28), vec3(0.2, 0.066, 0.98));
    }
    if (part != 2) {
      lit *= finShadow(vPoint, sun);
    }
    if (kind == 0) {
      lit *= eggShadow(vPoint, sun, vec3(0.0, 0.03, 0.15), vec3(0.07, 0.084, 0.27));
    }
    lit *= mix(1.0, open, 0.5);
  }
  float eyeLean = clamp(dot(normal, toEye), 0.02, 1.0);
  vec3 halfway = normalize(sun + toEye);
  float halfLean = max(dot(normal, halfway), 0.0);
  float gloss = roughness * roughness;
  // Where the surface bends within one pixel, the shine is spread wider, so
  // that it neither sparkles nor slips between two pixels.
  vec3 bend = fwidth(level);
  float glossSquared = min(gloss * gloss + min(dot(bend, bend) * 0.5, 0.2), 1.0);
  float spread = halfLean * halfLean * (glossSquared - 1.0) + 1.0;
  float facets = glossSquared / (spread * spread);
  float hidden = 0.5 / mix(max(toSun, 0.0) * eyeLean * 2.0 + 0.02, max(toSun, 0.0) + eyeLean, gloss);
  vec3 shine = mirrorColour + (1.0 - mirrorColour) * pow(max(1.0 - max(dot(halfway, toEye), 0.0), 0.0), 5.0);
  vec3 color = (albedo + shine * min(facets * hidden, 160.0)) * lit * sunColour;

  // Sunlight thrown back by the world beside the ship: over the whole of the
  // side that faces it, and as a reflection.
  float facing = 0.6 + 0.4 * dot(normal, world);
  color += albedo * bounceColour * bounceStrength * facing * open;
  vec3 edgeShine = mirrorColour + (max(vec3(1.0 - roughness), mirrorColour) - mirrorColour) * pow(1.0 - eyeLean, 5.0);
  color += edgeShine * mirrored(reflect(-toEye, normal), world, sun, 0.02 + roughness * 0.6) * open * smoothstep(0.0, 0.05, bounceStrength);

  // The thin rim.
  float rim = pow(1.0 - eyeLean, 4.5) * (0.3 + 0.7 * max(dot(normal, normalize(vRim)), 0.0));
  color += rimColour * rimStrength * rim * open;

  // The glowing inside of the nozzles, and its light on what is near them.
  if (kind == 4) {
    float middle = length(podAway) / 0.077;
    float depth = smoothstep(-0.81, -0.7, vPoint.z);
    vec3 glow = mix(vec3(0.75, 0.2, 0.05), vec3(1.0, 0.72, 0.42), depth * (1.0 - 0.4 * middle));
    color += glow * (0.12 + 0.88 * depth * depth) * (0.1 + 1.15 * heat);
  } else {
    float near = exp(-length(vec3(podAway, vPoint.z + 0.86)) * 14.0);
    color += (albedo + mirrorColour) * vec3(1.0, 0.45, 0.16) * near * heat * 0.45;
  }
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/* The ship. */

// Builds the ship. `accentColour` is a CSS colour (the player's), `glowOrder` when
// its flames are drawn, `ownedTextures` a list its flame picture is added to so
// that it is freed. Returns the group, the two nozzle points for the contrails, and
// controls for the flame, the tier glow, the accent colour and the light.
export function buildShip(THREE, accentColour, glowOrder, ownedTextures) {
  const group = new THREE.Group();
  group.name = "ship";
  const inputs = {
    sunDirection: { value: new THREE.Vector3(1, 0, 0) },
    sunColour: { value: new THREE.Color(0xffffff) },
    worldDirection: { value: new THREE.Vector3(0, 1, 0) },
    worldSize: { value: 0.1 },
    bounceColour: { value: new THREE.Color(0x000000) },
    bounceStrength: { value: 0 },
    rimDirection: { value: new THREE.Vector3(0, 1, 0) },
    rimColour: { value: new THREE.Color(0x000000) },
    rimStrength: { value: 0 },
    accentColour: { value: new THREE.Color(accentColour) },
    heat: { value: 0.35 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms: inputs,
    defines: { OCTAVES: 3, FINE_OCTAVES: 0 },
    vertexShader: SHIP_VERTEX_GLSL,
    fragmentShader: NOISE_GLSL + SHIP_FRAGMENT_GLSL,
  });
  group.add(new THREE.Mesh(buildShipGeometry(THREE), material));

  // The plume: an open cone pointing back from each nozzle, hot at the
  // nozzle and fading along its length. Its length follows the throttle.
  const plumeGeometry = new THREE.CylinderGeometry(0.07, 0.012, 1, 24, 1, true);
  plumeGeometry.translate(0, -0.5, 0);
  plumeGeometry.rotateX(Math.PI / 2);
  const plumeMaterial = new THREE.ShaderMaterial({
    uniforms: { heat: { value: 1 } },
    vertexShader: `
      varying float along;
      varying vec3 viewNormal;
      varying vec3 viewPosition;
      void main() {
        along = clamp(-position.z, 0.0, 1.0);
        viewNormal = normalize(normalMatrix * normal);
        vec4 placed = modelViewMatrix * vec4(position, 1.0);
        viewPosition = placed.xyz;
        gl_Position = projectionMatrix * placed;
      }`,
    fragmentShader: `
      uniform float heat;
      varying float along;
      varying vec3 viewNormal;
      varying vec3 viewPosition;
      void main() {
        float facing = abs(dot(normalize(viewNormal), normalize(-viewPosition)));
        float core = facing * facing;
        float fade = pow(max(1.0 - along, 0.0), 2.2);
        vec3 hot = mix(vec3(1.0, 0.45, 0.18), vec3(1.0, 0.9, 0.78), core * (1.0 - along));
        gl_FragColor = vec4(hot * fade * core * heat, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const flameTexture = createGlowTexture(THREE, [
    [0, "rgba(255,240,215,1)"],
    [0.15, "rgba(255,215,150,0.7)"],
    [0.4, "rgba(255,140,70,0.2)"],
    [0.7, "rgba(255,110,50,0.04)"],
    [1, "rgba(255,90,40,0)"],
  ]);
  ownedTextures.push(flameTexture);
  const flameMaterial = new THREE.SpriteMaterial({ map: flameTexture, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false });
  // The tier glow: a soft coloured halo at the nozzles for uncommon and up.
  const glowMaterial = new THREE.SpriteMaterial({ map: flameTexture, color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, toneMapped: false });
  const plumes = [];
  const flames = [];
  const nozzles = [];
  const glows = [];
  for (const sideSign of [-1, 1]) {
    const nozzle = new THREE.Group();
    nozzle.position.set(sideSign * POD_ACROSS, POD_HEIGHT, -0.815);
    group.add(nozzle);
    nozzles.push(nozzle);
    const flame = new THREE.Sprite(flameMaterial);
    flame.position.z = -0.045;
    flame.renderOrder = glowOrder;
    nozzle.add(flame);
    flames.push(flame);
    const plume = new THREE.Mesh(plumeGeometry, plumeMaterial);
    plume.position.z = 0.03;
    plume.renderOrder = glowOrder;
    nozzle.add(plume);
    plumes.push(plume);
    const glow = new THREE.Sprite(glowMaterial);
    glow.position.z = -0.135;
    glow.scale.setScalar(0.7);
    glow.renderOrder = glowOrder;
    nozzle.add(glow);
    glows.push(glow);
  }

  let glowTarget = 0;

  return {
    group,
    leftNozzle: nozzles[0],
    rightNozzle: nozzles[1],
    // Sizes the flames for `throttle` (0 off, 0.35 idle, 1 and up full
    // burn). The flicker is a smooth wobble, never a flash, and is off when
    // `isSteady`.
    setThrottle(throttle, elapsedSeconds, isSteady) {
      let flicker = 1;
      if (!isSteady) {
        flicker = 1 + 0.07 * Math.sin(elapsedSeconds * 31) + 0.04 * Math.sin(elapsedSeconds * 47);
      }
      const burn = Math.min(1.6, throttle);
      const size = (0.12 + 0.3 * burn) * flicker;
      for (const flame of flames) {
        flame.scale.setScalar(size);
        flame.visible = throttle > 0.01;
      }
      flameMaterial.opacity = Math.min(1, throttle * throttle * 1.4 + throttle * 0.25);
      for (const plume of plumes) {
        plume.scale.set(1, 1, Math.max(0.01, (0.15 + 0.75 * burn) * flicker));
        plume.visible = throttle > 0.01;
      }
      plumeMaterial.uniforms.heat.value = Math.min(1, 0.1 + throttle);
      inputs.heat.value = Math.min(1, throttle);
      glowMaterial.opacity = glowTarget * Math.min(1, Math.max(0, throttle - 0.4)) * 0.6;
      for (const glow of glows) {
        glow.visible = glowMaterial.opacity > 0.01;
      }
    },
    // The tier glow at the nozzles (uncommon and up), in `colour`.
    setGlow(isOn, colour) {
      if (isOn) {
        glowTarget = 1;
      } else {
        glowTarget = 0;
      }
      glowMaterial.color.copy(colour);
    },
    setAccentColor(colour) {
      inputs.accentColour.value.set(colour);
    },
    // The light on the ship. `grade` is a place's grade (makeGrade in
    // destinillion-journey.js); `sunDirection`, `worldDirection` and
    // `rimDirection` point from the ship toward the Sun, toward the worlds that
    // throw light back at it and toward the rim light, in world space.
    // `worldSize` is the radius of the nearest of them divided by its distance.
    setLight(grade, sunDirection, worldDirection, worldSize, rimDirection) {
      inputs.sunDirection.value.copy(sunDirection);
      inputs.sunColour.value.copy(grade.sunColour).multiplyScalar(grade.sun);
      inputs.worldDirection.value.copy(worldDirection);
      inputs.worldSize.value = THREE.MathUtils.clamp(worldSize, 0.02, 0.95);
      inputs.bounceColour.value.copy(grade.bounce);
      inputs.bounceStrength.value = grade.bounceStrength;
      inputs.rimColour.value.copy(grade.rim);
      inputs.rimStrength.value = grade.rimStrength;
      inputs.rimDirection.value.copy(rimDirection);
    },
  };
}
