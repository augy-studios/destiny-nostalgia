// Explore: the great things behind the Sinking Docks: the glass dome of the New Pacific
// Arcology on its ribs and arches, the Hive's grey growth that eats its end, and the
// second dome, broken and sunk, in the haze to the south.
//
// All of it is one mesh with a painted look of its own. A corner carries what it is
// made of (`kind`) and where it lies on its surface in metres (`spot`).

import { countFor } from "../../fishing/scene-parts.js";

const [CONCRETE, GLASS, ROCK, SHELL] = [0, 1, 2, 3];
// The dome's middle, half its length and half its depth, and how high its rim stands.
const MIDDLE = [-60, -770];
const [HALF_LONG, HALF_DEEP] = [440, 490];
const RIM = 108;
const CREST = 212;
// Dome and growth are built due north of the docks and then turned round them, against
// the clock as seen from above, so that they fill the north-west.
const TURNED = 32 / 180 * Math.PI;

/* ------------------------------------------------------------------ */
/* Shapes                                                               */
/* ------------------------------------------------------------------ */

function makeShapes() {
  return { positions: [], kinds: [], spots: [], indices: [] };
}

// One corner. Returns its number.
function addCorner(shapes, place, kind, across, up) {
  shapes.positions.push(place[0], place[1], place[2]);
  shapes.kinds.push(kind);
  shapes.spots.push(across, up);
  return shapes.kinds.length - 1;
}

// A sheet of `columns` by `rows` cells; placeAt(column, row) gives { place, across, up }.
function addSheet(shapes, columns, rows, kind, placeAt) {
  const first = shapes.kinds.length;
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const { place, across, up } = placeAt(column, row);
      addCorner(shapes, place, kind, across, up);
    }
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const here = first + row * (columns + 1) + column;
      shapes.indices.push(here, here + 1, here + columns + 2, here, here + columns + 2, here + columns + 1);
    }
  }
}

// A place that was built in the north, turned to where it belongs.
function turnedPlace(place) {
  const [cosine, sine] = [Math.cos(TURNED), Math.sin(TURNED)];
  return [place[0] * cosine + place[2] * sine, place[1], place[2] * cosine - place[0] * sine];
}

// The place on the dome's plan at an angle, `inward` metres in from its rim.
function onRim(angle, inward) {
  return [MIDDLE[0] + Math.cos(angle) * (HALF_LONG - inward), MIDDLE[1] + Math.sin(angle) * (HALF_DEEP - inward)];
}

/* ------------------------------------------------------------------ */
/* The Arcology                                                         */
/* ------------------------------------------------------------------ */

function addArcology(shapes, lamps, quality) {
  const around = countFor(quality, 176, 116, 72);
  // The way round the rim in metres, for even triangles.
  const metres = [0];
  for (let step = 1; step <= around; step += 1) {
    const [before, here] = [onRim((step - 1) / around * Math.PI * 2, 0), onRim(step / around * Math.PI * 2, 0)];
    metres.push(metres[step - 1] + Math.hypot(here[0] - before[0], here[1] - before[1]));
  }
  // The glass: it swells out over the rim, then runs flat to the crest.
  const glass = [[3, RIM], [-5, RIM + 7], [-9, RIM + 16], [-6, RIM + 27], [6, RIM + 39], [28, RIM + 51], [64, RIM + 63], [120, RIM + 75], [205, RIM + 86], [320, RIM + 98], [436, CREST]];
  let up = 0;
  const ups = glass.map((spot, index) => {
    if (index > 0) {
      up += Math.hypot(spot[0] - glass[index - 1][0], spot[1] - glass[index - 1][1]);
    }
    return up;
  });
  addSheet(shapes, around, glass.length - 1, GLASS, (column, row) => {
    const angle = column / around * Math.PI * 2;
    const [x, z] = onRim(angle, glass[row][0]);
    return { place: [x, glass[row][1], z], across: metres[column], up: ups[row] };
  });
  // What carries it, from the lip down and in: shelves of concrete with dark gaps.
  const under = [[88, -14], [86, 20], [70, 25], [68, 47], [50, 51], [47, 70], [26, 76], [22, 89], [4, 95], [-3, 96.5], [-4, RIM - 1.6], [3, RIM]];
  up = 0;
  const underUps = under.map((spot, index) => {
    if (index > 0) {
      up += Math.hypot(spot[0] - under[index - 1][0], spot[1] - under[index - 1][1]);
    }
    return up;
  });
  // Every shelf is a sheet of its own, so that its edges stay sharp.
  for (let row = 0; row < under.length - 1; row += 1) {
    addSheet(shapes, around, 1, CONCRETE, (column, end) => {
      const angle = column / around * Math.PI * 2;
      const spot = under[row + end];
      const [x, z] = onRim(angle, spot[0]);
      return { place: [x, spot[1], z], across: metres[column], up: underUps[row + end] };
    });
  }
  // Bent pillars from its foot out to the rim, and lamps along the rim. Below it all of
  // this is lost in the mist, so nothing down there is lit.
  const pillars = 38;
  for (let index = 0; index < pillars; index += 1) {
    const angle = (index + 0.35) / pillars * Math.PI * 2;
    const line = [[76, -14], [60, 10], [42, 39], [22, 69], [3, 94]];
    const steps = line.length - 1;
    const thick = 0.0062;
    for (const [from, to] of [[[-1, 0], [1, 0]], [[1, 0], [1, 9]], [[-1, 9], [-1, 0]]]) {
      addSheet(shapes, 1, steps, CONCRETE, (column, row) => {
        let end = from;
        if (column === 1) {
          end = to;
        }
        const wide = 1.3 - 0.5 * row / steps;
        const [x, z] = onRim(angle + end[0] * thick * wide, line[row][0] - 7 + end[1]);
        return { place: [x, line[row][1], z], across: index * 31 + column * 8, up: row * 26 };
      });
    }
    const [lampX, lampZ] = onRim(angle, -5.4);
    // Only the side toward the docks needs them.
    if (lampZ > MIDDLE[1] - 60) {
      let colour = "#ff9a52";
      if (index % 3 === 1) {
        colour = "#eafff8";
      }
      lamps.push({ at: [lampX, 98 + (index % 2) * 7, lampZ], colour, size: 1.5, blink: 0 });
    }
  }
  return metres[around];
}

/* ------------------------------------------------------------------ */
/* The Hive's growth                                                    */
/* ------------------------------------------------------------------ */

// How far the rock swells at a place, in shares of a knob's size.
function swellOf(x, y, z) {
  const first = Math.sin(x * 0.09 + Math.sin(z * 0.07) * 2) * Math.sin(y * 0.11 + 1.3) * Math.sin(z * 0.083 + x * 0.03);
  const second = Math.sin(x * 0.23 + 2 + Math.sin(y * 0.19) * 1.6) * Math.sin(y * 0.27) * Math.sin(z * 0.21 + 0.6);
  const third = Math.sin(x * 0.47 + z * 0.2) * Math.sin(y * 0.53 + 1) * Math.sin(z * 0.44 + 2);
  return first * 0.42 + second * 0.36 + third * 0.22;
}

// One knob of rock.
function addKnob(shapes, middle, radius, quality) {
  let sides = countFor(quality, 24, 12, 8);
  if (radius < 14) {
    sides = Math.round(sides * 0.7);
  }
  const rings = Math.round(sides * 0.62);
  addSheet(shapes, sides, rings, ROCK, (column, row) => {
    const round = (column % sides) / sides * Math.PI * 2;
    const down = row / rings * Math.PI;
    const way = [Math.sin(down) * Math.cos(round), Math.cos(down), Math.sin(down) * Math.sin(round)];
    const base = way.map((share, axis) => { return middle[axis] + share * radius; });
    const size = radius * (1 + swellOf(base[0], base[1], base[2]));
    return { place: [middle[0] + way[0] * size, middle[1] + way[1] * size * 0.92, middle[2] + way[2] * size], across: round * radius, up: down * radius };
  });
}

function addHiveGrowth(shapes, lamps, quality, random) {
  const heart = [-404, -474];
  // The mass at the dome's end, from the sea up over the glass.
  const knobs = [[0, 10, 6, 46], [30, 26, 22, 40], [-26, 34, -14, 40], [10, 58, 10, 38], [44, 62, 34, 32], [-34, 64, -30, 32], [24, 88, 16, 34], [58, 92, 52, 24], [-14, 100, -16, 32], [76, 108, 30, 25], [40, 118, 0, 26], [104, 124, 10, 21], [12, 128, -40, 24], [138, 136, -14, 17], [-52, 14, 30, 30], [70, 6, 52, 30], [20, 6, 56, 26], [-70, 40, 0, 22], [164, 143, -30, 12], [84, 78, 66, 14], [96, 98, 52, 12]];
  for (const knob of knobs) {
    knob[1] *= 1.36;
    knob[3] *= 1.12;
    const [x, y, z, radius] = knob;
    addKnob(shapes, [heart[0] + x, y, heart[1] + z], radius, quality);
  }
  // The horn that leans out of the sea beside it, thinner toward its tip.
  const horn = [[-500, -6, -342, 44], [-492, 26, -346, 37], [-482, 54, -354, 31], [-470, 82, -362, 25], [-459, 106, -370, 18], [-449, 128, -378, 11.5], [-441, 146, -384, 6.4], [-532, 2, -322, 26], [-474, 4, -314, 24], [-464, 66, -344, 13], [-502, 70, -358, 12]];
  for (const [x, y, z, radius] of horn) {
    addKnob(shapes, [x, y, z], radius, quality);
  }
  // Smaller heaps on the glass further along.
  const heaps = [
    [-168, 130, -304, 19], [-156, 146, -311, 14], [-180, 118, -302, 13], [-146, 126, -303, 13], [-166, 160, -318, 10], [-160, 173, -324, 6.4], [-157, 183, -329, 3.6], [-190, 136, -312, 9],
    [196, 104, -378, 28], [214, 128, -390, 24], [176, 124, -366, 18], [236, 98, -402, 28], [204, 150, -396, 17], [226, 70, -390, 26], [252, 136, -418, 24], [252, 40, -408, 30], [226, 8, -404, 34], [262, 78, -416, 26], [284, 112, -436, 24], [276, 10, -430, 34], [230, 164, -410, 14],
  ];
  for (const [x, y, z, radius] of heaps) {
    addKnob(shapes, [x, y, z], radius, quality);
  }
  // Green lights deep in it.
  for (let glow = 0; glow < 16; glow += 1) {
    const [x, y, z, radius] = knobs[glow];
    lamps.push({ at: [heart[0] + x + radius * (0.5 + random() * 0.4), y + radius * 0.3, heart[1] + z + radius * 0.92], colour: "#38ff9a", size: 2.2 + random() * 3, blink: 0 });
  }
  for (const [x, y, z, radius] of horn.slice(0, 5)) {
    lamps.push({ at: [x + radius * 0.75, y, z + radius * 0.8], colour: "#38ff9a", size: 3, blink: 0 });
  }
  // Dead threads that hang between the horn and the dome.
  const threads = countFor(quality, 46, 30, 12);
  for (let index = 0; index < threads; index += 1) {
    const from = knobs[Math.floor(random() * 14)];
    const start = [heart[0] + from[0] - from[3] * 0.5, from[1] + from[3] * 0.4, heart[1] + from[2] + from[3] * 0.6];
    let end = [start[0] - 40 - random() * 90, start[1] + 10 + random() * 46, start[2] + 20 + random() * 50];
    if (index % 3 === 0) {
      end = [-462 + random() * 30, 80 + random() * 70, -366 + random() * 20];
    }
    const bend = [(random() - 0.5) * 36, 10 + random() * 26, (random() - 0.5) * 36];
    const steps = 6;
    addSheet(shapes, 3, steps, ROCK, (column, row) => {
      const share = row / steps;
      const bow = 4 * share * (1 - share);
      const middle = [0, 1, 2].map((axis) => { return start[axis] + (end[axis] - start[axis]) * share + bend[axis] * bow + Math.sin(share * 11 + index + axis) * 2.4; });
      const thin = 0.7 * (1 - share * 0.8);
      const round = column / 3 * Math.PI * 2;
      return { place: [middle[0] + Math.cos(round) * thin, middle[1] + Math.sin(round) * thin, middle[2] + Math.cos(round) * thin * 0.4], across: column, up: row * 12 };
    });
  }
}

/* ------------------------------------------------------------------ */
/* The sunken dome                                                      */
/* ------------------------------------------------------------------ */

function addSunkenDome(shapes, quality) {
  const middle = [-400, 650];
  const columns = countFor(quality, 56, 40, 26);
  const rows = countFor(quality, 18, 13, 9);
  const [cosTilt, sinTilt] = [Math.cos(0.2), Math.sin(0.2)];
  const [cosYaw, sinYaw] = [Math.cos(0.587), Math.sin(0.587)];
  addSheet(shapes, columns, rows, SHELL, (column, row) => {
    const round = column / columns * Math.PI * 2;
    const down = (row / rows) * 1.75;
    const long = Math.sin(down) * Math.cos(round) * 320;
    const high = Math.cos(down) * 84;
    const deep = Math.sin(down) * Math.sin(round) * 190;
    const ahead = long * cosTilt - high * sinTilt;
    const upward = long * sinTilt + high * cosTilt;
    return { place: [middle[0] + ahead * cosYaw - deep * sinYaw, upward + 14, middle[1] + ahead * sinYaw + deep * cosYaw], across: round * 250, up: down * 200 };
  });
}

/* ------------------------------------------------------------------ */
/* The look                                                             */
/* ------------------------------------------------------------------ */

const FAR_CODE = [
  "varying float ofKind;",
  "varying vec2 onSpot;",
  "varying vec3 farPlace;",
  "varying vec3 farNormal;",
  // The dome's glass: smooth, wet and emerald, streaked all over by water that runs down
  // it, with a fine net of frames only along its foot and light from inside behind that.
  "vec3 glassAt(vec2 spot, vec3 normal, vec3 way) {",
  "  float broad = texture2D(noiseMap, spot * 0.0031).r;",
  "  float runs = texture2D(noiseMap, vec2(spot.x * 0.031, spot.y * 0.0062)).r;",
  "  float threads = texture2D(noiseMap, vec2(spot.x * 0.11, spot.y * 0.017) + 0.3).g;",
  "  float drops = texture2D(noiseMap, spot * vec2(0.071, 0.052)).g;",
  "  float farOff = clamp(max(fwidth(spot.x), fwidth(spot.y)) / 5.0, 0.0, 1.0);",
  "  float wet = mix(threads * 0.5 + drops * 0.5, 0.5, 0.6 * farOff);",
  "  vec3 colour = mix(vec3(0.014, 0.085, 0.05), vec3(0.05, 0.33, 0.225), clamp(broad * 0.5 + runs * 0.7 - 0.12, 0.0, 1.0));",
  "  colour = mix(colour, vec3(0.17, 0.72, 0.52), smoothstep(0.52, 0.86, wet + (runs - 0.5) * 0.5) * 0.7);",
  "  colour *= mix(1.0, 0.45, smoothstep(0.62, 0.78, texture2D(noiseMap, spot * vec2(0.0067, 0.011) + 0.6).r));",
  // Brighter toward its long flat back, where the sky lies in it.
  "  float back = smoothstep(52.0, 150.0, spot.y);",
  "  colour = mix(colour, colour * 1.35 + vec3(0.01, 0.07, 0.05), back);",
  // The net at its foot.
  "  vec2 net = spot / 3.4;",
  "  net.x += floor(net.y) * 0.5;",
  "  vec2 inside = fract(net);",
  "  float slanted = min(abs(inside.x - 0.5 - 0.5 * inside.y), abs(inside.x - 0.5 + 0.5 * inside.y)) * 0.89;",
  "  float blur = clamp(max(fwidth(net.x), fwidth(net.y)), 0.0, 1.0);",
  "  float frame = 1.0 - smoothstep(0.03, 0.06 + blur, min(slanted, 0.5 - abs(inside.y - 0.5)));",
  "  float low = smoothstep(27.0, 7.0, spot.y + (broad - 0.5) * 30.0);",
  "  vec2 cell = floor(net);",
  "  float lit = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);",
  "  colour = mix(colour, mix(vec3(0.05, 0.3, 0.2), vec3(0.3, 0.86, 0.66), mix(lit, 0.5, blur)), low * 0.62 * smoothstep(0.3, 0.6, runs));",
  "  colour = mix(colour, vec3(0.012, 0.05, 0.034), frame * low * (1.0 - smoothstep(0.35, 0.9, blur)));",
  // Slime that hangs over the rim, and long faint ribs.
  "  colour = mix(colour, vec3(0.016, 0.07, 0.036), 0.7 * smoothstep(0.55, 0.72, broad + (drops - 0.5) * 0.3) * smoothstep(90.0, 10.0, spot.y));",
  "  float rib = abs(fract(spot.x / 96.0 + 0.37) - 0.5) * 96.0;",
  "  colour *= 1.0 - 0.3 * smoothstep(1.4, 0.4, rib);",
  // The sky in the glass, and a thin bright line where the back turns away.
  "  float shine = pow(1.0 - clamp(dot(normal, -way), 0.0, 1.0), 4.0);",
  "  colour += vec3(0.42, 0.72, 0.6) * pow(max(0.0, texture2D(noiseMap, spot * vec2(0.017, 0.06)).g - 0.52) * 2.4, 2.0) * smoothstep(40.0, 120.0, spot.y);",
  "  return colour * (1.25 + 0.7 * max(0.0, normal.y)) + vec3(0.14, 0.62, 0.46) * shine * (0.45 + 0.4 * wet);",
  "}",
  "vec3 concreteAt(vec2 spot, vec3 normal) {",
  "  float broad = texture2D(noiseMap, spot * 0.0071).r;",
  "  float runs = texture2D(noiseMap, spot * vec2(0.021, 0.0061)).r;",
  "  float fine = texture2D(noiseMap, spot * 0.029).g;",
  "  vec3 colour = mix(vec3(0.008, 0.032, 0.022), vec3(0.03, 0.085, 0.055), broad * 0.65 + fine * 0.35);",
  "  colour *= 0.72 + 0.5 * smoothstep(0.3, 0.7, runs);",
  // Upright ribs and long joints.
  "  float blur = max(fwidth(spot.x), fwidth(spot.y));",
  "  float upright = smoothstep(0.4, 0.3 - 0.001, abs(fract(spot.x / 11.0) - 0.5)) ;",
  "  colour *= mix(1.0, 0.93 + 0.07 * upright, 1.0 - smoothstep(4.0, 12.0, blur));",
  "  colour *= (0.86 + 0.24 * fract(spot.y / 27.0)) * (1.0 - 0.3 * smoothstep(0.7, 0.2, abs(fract(spot.y / 13.5) - 0.5) * 13.5) * (1.0 - smoothstep(1.0, 5.0, blur)));",
  "  return colour * (0.62 + 0.4 * max(0.0, normal.z) + 0.3 * max(0.0, normal.y));",
  "}",
  "vec3 rockAt(vec3 place, vec3 normal) {",
  "  vec3 weight = pow(abs(normal), vec3(3.0));",
  "  weight /= weight.x + weight.y + weight.z;",
  "  float broad = texture2D(noiseMap, place.zy * 0.013).r * weight.x + texture2D(noiseMap, place.xz * 0.013).r * weight.y + texture2D(noiseMap, place.xy * 0.013).r * weight.z;",
  "  float fine = texture2D(noiseMap, place.zy * 0.034).g * weight.x + texture2D(noiseMap, place.xz * 0.034).g * weight.y + texture2D(noiseMap, place.xy * 0.034).g * weight.z;",
  "  float folds = texture2D(noiseMap, place.zy * 0.021).b * weight.x + texture2D(noiseMap, place.xz * 0.021).b * weight.y + texture2D(noiseMap, place.xy * 0.021).b * weight.z;",
  "  vec3 colour = mix(vec3(0.012, 0.03, 0.024), vec3(0.1, 0.17, 0.125), broad * 0.4 + fine * 0.6);",
  "  colour *= 1.0 - 0.5 * smoothstep(0.78, 0.96, folds);",
  "  float sunny = max(0.0, dot(normal, normalize(sunWay)));",
  "  return colour * (0.42 + 0.3 * normal.y + 0.85 * sunny);",
  "}",
  "vec3 shellAt(vec2 spot, vec3 normal) {",
  "  float broad = texture2D(noiseMap, spot * 0.0021 + 0.4).r;",
  "  float torn = texture2D(noiseMap, spot * 0.0062).r * 0.7 + texture2D(noiseMap, spot * 0.0087).g * 0.3;",
  "  if (torn > 0.67 - 0.1 * smoothstep(110.0, 10.0, spot.y) - 0.12 * smoothstep(230.0, 300.0, spot.y)) {",
  "    discard;",
  "  }",
  "  vec3 colour = mix(vec3(0.24, 0.5, 0.44), vec3(1.0, 1.25, 1.1), smoothstep(0.3, 0.75, broad * 0.6 + torn * 0.5));",
  "  colour *= 1.0 - 0.8 * smoothstep(0.54, 0.64, torn);",
  "  vec2 seam = abs(fract(spot / vec2(46.0, 38.0)) - 0.5);",
  "  colour *= 1.0 - 0.3 * smoothstep(0.47, 0.49, max(seam.x, seam.y));",
  "  return colour * (0.55 + 0.4 * max(0.0, dot(normal, normalize(sunWay))) + 0.2 * normal.y);",
  "}",
  "",
].join("\n");

function makeFarMaterial(THREE, air) {
  return new THREE.ShaderMaterial({
    uniforms: air.uniforms,
    vertexShader: [
      "attribute float kind;",
      "attribute vec2 spot;",
      "varying float ofKind;",
      "varying vec2 onSpot;",
      "varying vec3 farPlace;",
      "varying vec3 farNormal;",
      "void main() {",
      "  ofKind = kind;",
      "  onSpot = spot;",
      "  vec4 world = modelMatrix * vec4(position, 1.0);",
      "  farPlace = world.xyz;",
      "  farNormal = normal;",
      "  gl_Position = projectionMatrix * viewMatrix * world;",
      "}",
    ].join("\n"),
    fragmentShader: air.code + FAR_CODE + [
      "void main() {",
      "  vec3 way = normalize(farPlace - cameraPosition);",
      "  vec3 normal = normalize(farNormal);",
      "  if (dot(normal, way) > 0.0) {",
      "    normal = -normal;",
      "  }",
      "  vec3 colour;",
      "  if (ofKind < 0.5) {",
      "    colour = concreteAt(onSpot, normal);",
      "  } else if (ofKind < 1.5) {",
      "    colour = glassAt(onSpot, normal, way);",
      "  } else if (ofKind < 2.5) {",
      "    colour = rockAt(farPlace, normal);",
      "  } else {",
      "    colour = shellAt(onSpot, normal);",
      "  }",
      // The mist lies thick and olive under the rim.
      "  vec3 seen = throughAir(showInWeather(colour, 0.25), farPlace);",
      "  float drowned = smoothstep(105.0, 48.0, farPlace.y + 34.0 * (texture2D(noiseMap, farPlace.xz * 0.0016 + airTime * 0.0004).r - 0.5));",
      "  vec3 mist = mix(vec3(0.048, 0.14, 0.062), vec3(0.065, 0.24, 0.17), smoothstep(20.0, 100.0, farPlace.y));",
      "  gl_FragColor = vec4(mix(seen, showInWeather(mist, 0.8), 0.8 * drowned), 1.0);",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
    side: THREE.DoubleSide,
    fog: false,
  });
}

// Builds all of it as one mesh round the docks' middle. Adds its lamps to `lamps`, and
// returns the mesh.
export async function makeArcology(THREE, { quality, air, random, lamps, breathe }) {
  const shapes = makeShapes();
  const own = [];
  addArcology(shapes, own, quality);
  await breathe();
  addHiveGrowth(shapes, own, quality, random);
  for (let spot = 0; spot < shapes.positions.length; spot += 3) {
    const place = turnedPlace([shapes.positions[spot], shapes.positions[spot + 1], shapes.positions[spot + 2]]);
    shapes.positions[spot] = place[0];
    shapes.positions[spot + 2] = place[2];
  }
  for (const lamp of own) {
    lamps.push(Object.assign({}, lamp, { at: turnedPlace(lamp.at) }));
  }
  addSunkenDome(shapes, quality);
  await breathe();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(shapes.positions), 3));
  geometry.setAttribute("kind", new THREE.BufferAttribute(new Float32Array(shapes.kinds), 1));
  geometry.setAttribute("spot", new THREE.BufferAttribute(new Float32Array(shapes.spots), 2));
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(shapes.indices), 1));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, makeFarMaterial(THREE, air));
  mesh.name = "around-arcology";
  return mesh;
}
