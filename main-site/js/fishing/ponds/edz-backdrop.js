// What stands far behind the Trostland (addEdzBackdrop() adds all of it):
//   the Shard of the Traveler  a colossal broken slice of the Traveler's white
//                     shell, leaning over the hills in one long arc
//   the green hill    behind the church's nave, with a rock face, trees along
//                     its foot and three tall spruces on top
//   the pylons        rust-red lattice towers on the hill
//
// All of it is modelled and painted here by us, after the look of the real
// place in Destiny 2. Nothing is taken from the game's own files.
//
// The Shard stands in its own haze, out of the sun, and in the rain there is no
// sun at all. The relief of everything here is therefore shaded into the vertex
// colours too, as if by soft light from the upper left.
//
// "Share" in this file means metres to the side, or metres up, for each metre
// away from the player: the same share is the same place in the picture at any
// distance.

import { fractalNoise, smoothStep } from "../scene-terrain.js";
import { countFor, landmarkMaterial } from "../scene-parts.js";
import { joinGeometries, makeCrossedQuads } from "../scene-plants.js";

const SEED = 611;
// Where the made-up soft light comes from (a direction of length 1).
const RELIEF_LIGHT = [-0.58, 0.58, 0.57];

/* ------------------------------------------------------------------ */
/* Shared helpers                                                       */
/* ------------------------------------------------------------------ */

// The canvases painted so far, kept so the pond opens faster next time.
const paintedCanvases = new Map();

// A tiling texture painted once by `paint(context, width, height)`. It is freed
// with the pond, as the map of a material in the pond's group.
function paintedTexture(THREE, name, width, height, paint) {
  const key = name + "/" + width;
  let canvas = paintedCanvases.get(key);
  if (canvas === undefined) {
    canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    paint(canvas.getContext("2d"), width, height);
    paintedCanvases.set(key, canvas);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// A repeatable list of random numbers from 0 to 1, for the painters.
function makePainterRandom(seed) {
  let state = seed;
  return function next() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// How brightly the made-up soft light falls on a surface facing (x, y, z).
function reliefLight(normalX, normalY, normalZ) {
  const facing = normalX * RELIEF_LIGHT[0] + normalY * RELIEF_LIGHT[1] + normalZ * RELIEF_LIGHT[2];
  return 0.62 + 0.62 * Math.max(0, facing);
}

// Multiplies a geometry's vertex colours by the made-up soft light.
function shadeRelief(geometry) {
  const normal = geometry.getAttribute("normal");
  const colour = geometry.getAttribute("color");
  for (let index = 0; index < normal.count; index += 1) {
    const light = reliefLight(normal.getX(index), normal.getY(index), normal.getZ(index));
    colour.setXYZ(index, colour.getX(index) * light, colour.getY(index) * light, colour.getZ(index) * light);
  }
}

// A geometry from plain lists. `uvs` may be null.
function geometryFromLists(THREE, positions, colours, uvs, indices) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  if (uvs !== null) {
    geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  }
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Makes a landmark material sink into the haze toward its foot: all haze at
// `lowY` metres and below, none extra at `highY`. It uses the fog's own colour,
// so it follows the weather.
function addFootHaze(material, lowY, highY) {
  const earlier = material.onBeforeCompile;
  material.onBeforeCompile = function addFootHazeShader(shader, renderer) {
    earlier.call(material, shader, renderer);
    shader.vertexShader = "varying float footHeight;\n" + shader.vertexShader.replace(
      "#include <fog_vertex>",
      "#include <fog_vertex>\nfootHeight = (modelMatrix * vec4(transformed, 1.0)).y;",
    );
    // The haze cap's last line closes the fog block: go in just before it.
    const start = shader.fragmentShader.lastIndexOf("gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor");
    const end = shader.fragmentShader.indexOf("\n", start) + 1;
    shader.fragmentShader = "varying float footHeight;\n" + shader.fragmentShader.slice(0, end)
      + "gl_FragColor.rgb = mix(fogColor, gl_FragColor.rgb, smoothstep(" + lowY.toFixed(1) + ", " + highY.toFixed(1) + ", footHeight));\n"
      + shader.fragmentShader.slice(end);
  };
  material.customProgramCacheKey = function cacheKey() {
    return "fishing-foot-haze-" + lowY + "-" + highY;
  };
  return material;
}

// Lights leaf and needle cards by their plant's own normals, whichever side of
// a card is seen (a card turned away from the sun would otherwise go black).
export function keepCardNormals(material) {
  const earlier = material.onBeforeCompile;
  let earlierKey = "plain";
  if (Object.prototype.hasOwnProperty.call(material, "customProgramCacheKey")) {
    earlierKey = material.customProgramCacheKey();
  }
  material.onBeforeCompile = function addCardNormals(shader, renderer) {
    earlier.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal = normalize(vNormal);");
  };
  material.customProgramCacheKey = function cacheKey() {
    return "outskirts-" + earlierKey;
  };
  return material;
}

// Crossed quads, 1 m wide and high, for a painted far tree. Every corner faces
// mostly up, so a whole forest is lit alike instead of each quad going bright
// or black as it happens to be turned.
export function makeSkyLitQuads(THREE) {
  const geometry = makeCrossedQuads(THREE, 1, 1);
  const normal = geometry.getAttribute("normal");
  const facing = new THREE.Vector3(0, 0.75, 0.66).normalize();
  for (let index = 0; index < normal.count; index += 1) {
    normal.setXYZ(index, facing.x, facing.y, facing.z);
  }
  return geometry;
}

/* ------------------------------------------------------------------ */
/* The Shard of the Traveler                                            */
/* ------------------------------------------------------------------ */

// Where the Shard stands: the shares its picture runs across and up to, how
// far away it is (metres), and the height of the player's eye. Everything on
// it is placed in its own picture: `across` 0 (the ragged tip, on the left) to
// 1 (where it sinks behind the hill), `up` 0 (eye height) to 1 (the crest).
const SHARD = { leftShare: -0.75, rightShare: 0.035, topShare: 0.31, away: 430, eyeHeight: 1.7 };

// The outer edge of the broken shell and its inner lip, from the crest down to
// the foot on the right, as [across, up]. Shell plates lie between the two:
// `along` runs from 0 to 1 down the arc, `inward` from 0 (outer) to 1 (lip).
const SHELL_OUTER = [[0.33, 0.97], [0.425, 0.945], [0.535, 0.885], [0.65, 0.81], [0.76, 0.7], [0.86, 0.55], [0.94, 0.37], [0.995, 0.17], [1.03, -0.02]];
const SHELL_LIP = [[0.36, 0.9], [0.41, 0.81], [0.465, 0.69], [0.53, 0.565], [0.6, 0.43], [0.665, 0.305], [0.72, 0.18], [0.765, 0.06], [0.8, -0.05]];

// The dim hollow body under the arc: its upper edge as [across, up], and its
// ragged left edge as [share of the way down, across].
const BODY_TOP = [[0.05, 0.9], [0.1, 0.965], [0.19, 0.985], [0.27, 0.955], [0.35, 0.92], [0.45, 0.78], [0.56, 0.6], [0.68, 0.38], [0.86, 0.12]];
const BODY_LEFT = [[0, 0.14], [0.12, 0.17], [0.24, 0.215], [0.32, 0.19], [0.44, 0.18], [0.53, 0.165], [0.6, 0.21], [0.66, 0.15], [0.76, 0.09], [1, 0.03]];

// A smooth value read off a list of [position, value] pairs in rising order.
function readCurve(points, position) {
  if (position <= points[0][0]) {
    return points[0][1];
  }
  for (let index = 1; index < points.length; index += 1) {
    if (position <= points[index][0]) {
      const before = points[index - 1];
      const blend = (position - before[0]) / (points[index][0] - before[0]);
      return before[1] + (points[index][1] - before[1]) * blend;
    }
  }
  return points[points.length - 1][1];
}

// A point `along` (0 to 1) a list of evenly spaced [across, up] points, on a
// smooth curve through all of them.
function pointOnCurve(points, along) {
  const place = Math.min(0.9999, Math.max(0, along)) * (points.length - 1);
  const index = Math.floor(place);
  const blend = place - index;
  const before = points[Math.max(0, index - 1)];
  const start = points[index];
  const end = points[index + 1];
  const after = points[Math.min(points.length - 1, index + 2)];
  const result = [];
  for (let axis = 0; axis < 2; axis += 1) {
    const lean = (end[axis] - before[axis]) * 0.5;
    const nextLean = (after[axis] - start[axis]) * 0.5;
    const rise = end[axis] - start[axis];
    result.push(start[axis] + blend * (lean + blend * ((3 * rise - 2 * lean - nextLean) + blend * (lean + nextLean - 2 * rise))));
  }
  return result;
}

// A place in the Shard's picture, `nearer` metres in front of its usual
// distance, as [x, y, z] in the world.
function shardPoint(across, up, nearer) {
  const away = SHARD.away - nearer;
  return [
    (SHARD.leftShare + (SHARD.rightShare - SHARD.leftShare) * across) * away,
    SHARD.eyeHeight + up * SHARD.topShare * away,
    0.2 - away,
  ];
}

// A place on the shell (see SHELL_OUTER), `lift` metres out from it. The shell
// is round, so its lip is nearer the player than its outer edge.
function shellPoint(along, inward, lift) {
  const outer = pointOnCurve(SHELL_OUTER, along);
  const lip = pointOnCurve(SHELL_LIP, along);
  const across = outer[0] + (lip[0] - outer[0]) * inward;
  const up = outer[1] + (lip[1] - outer[1]) * inward;
  return shardPoint(across, up, 90 * Math.sin(inward * 1.45) + lift);
}

// Paints the shell: worn white plating with a few long grooves running down the
// arc, seams between the plates, and dull streaks. Across the picture is along
// the arc.
function paintShell(context, width, height) {
  const random = makePainterRandom(SEED);
  context.fillStyle = "#e2e2e2";
  context.fillRect(0, 0, width, height);
  for (let cloud = 0; cloud < 90; cloud += 1) {
    const isPale = random() < 0.5;
    let colour = "rgba(255,255,255,";
    if (!isPale) {
      colour = "rgba(150,158,170,";
    }
    context.fillStyle = colour + (0.04 + random() * 0.1) + ")";
    context.beginPath();
    context.ellipse(random() * width, random() * height, 40 + random() * 160, 6 + random() * 26, 0, 0, Math.PI * 2);
    context.fill();
  }
  for (let streak = 0; streak < 170; streak += 1) {
    const isPale = random() < 0.55;
    let colour = "rgba(255,255,255,";
    if (!isPale) {
      colour = "rgba(120,128,140,";
    }
    context.fillStyle = colour + (0.05 + random() * 0.14) + ")";
    context.fillRect(random() * width - 60, random() * height, 60 + random() * 400, 1 + random() * 4);
  }
  // Courses of long plates, each its own shade, with a dark seam under a
  // bright edge.
  const courses = 6;
  for (let course = 0; course < courses; course += 1) {
    const top = (course + 0.2 + random() * 0.6) * (height / courses);
    const tall = (height / courses) * (0.4 + random() * 0.4);
    let left = -random() * 200;
    while (left < width) {
      const long = 160 + random() * 380;
      const grey = Math.round(165 + random() * 90);
      context.fillStyle = "rgba(" + grey + "," + grey + "," + (grey + 4) + ",0.28)";
      context.fillRect(left, top, long, tall);
      // The dark edge only runs along some of them.
      if (random() < 0.6) {
        context.fillStyle = "rgba(74,82,96,0.6)";
        context.fillRect(left, top, long * (0.4 + random() * 0.6), 2 + random() * 3);
        context.fillStyle = "rgba(255,255,255,0.7)";
        context.fillRect(left, top - 2, long, 2);
      }
      left = left + long;
    }
  }
  // Short gouges and chips where the outer skin has come away.
  for (let chip = 0; chip < 34; chip += 1) {
    const isPale = random() < 0.45;
    context.fillStyle = "rgba(92,102,118,0.55)";
    if (isPale) {
      context.fillStyle = "rgba(255,255,255,0.85)";
    }
    const left = random() * width;
    const top = random() * height;
    const long = 14 + random() * 60;
    context.beginPath();
    context.moveTo(left, top);
    context.lineTo(left + long, top + 2);
    context.lineTo(left + long * 0.8, top + 4 + random() * 5);
    context.lineTo(left + long * 0.15, top + 3 + random() * 3);
    context.fill();
  }
}

// One plate of the shell: a sheet between two places `along` the arc and two
// `inward` from its outer edge, lifted off what is behind it. Its ends are torn
// and its lower edge is thick, so it throws a dark line under itself. `colour`
// is [red, green, blue].
function makeShellPlate(THREE, plate, columns, rows, number) {
  const positions = [];
  const colours = [];
  const uvs = [];
  const indices = [];
  const lines = rows + 2;
  for (let row = 0; row <= lines; row += 1) {
    const isUnderside = row === lines;
    const down = Math.min(1, row / rows);
    // Every row is torn off at its own place.
    const tornStart = (fractalNoise(row * 1.7 + number * 9, 3, SEED + 5, 2) - 0.5) * plate.torn;
    const tornEnd = (fractalNoise(row * 1.9 + number * 7, 8, SEED + 6, 2) - 0.5) * plate.torn;
    for (let column = 0; column <= columns; column += 1) {
      const share = column / columns;
      const start = plate.start + tornStart;
      const end = plate.end + tornEnd;
      const along = start + (end - start) * share;
      let ragged = (fractalNoise(along * 60 + number * 5, 2, SEED + 11, 2) - 0.5) * plate.rough;
      if (row > 0 && row < rows) {
        ragged = 0;
      }
      // Plates narrow to a point at a torn end.
      const taper = 1 - plate.taper * smoothStep(0.25, 0, share) - plate.taper * 0.5 * smoothStep(0.85, 1, share);
      const middle = (plate.top + plate.bottom) / 2;
      const inward = middle + (plate.top + (plate.bottom - plate.top) * down - middle) * taper + ragged;
      let lift = plate.lift;
      if (row > rows) {
        lift = 0;
      }
      const point = shellPoint(along, Math.max(-0.015, inward), lift);
      positions.push(point[0], point[1], point[2]);
      let shade = plate.shade * (1 - plate.dim * down);
      if (row === 0) {
        shade = shade * 1.12;
      }
      if (isUnderside || row === rows + 1) {
        shade = 0.78;
      }
      colours.push(shade * plate.colour[0], shade * plate.colour[1], shade * plate.colour[2]);
      uvs.push(along * 1.5 + number * 0.37, 1 - inward * 0.8 + number * 0.13);
      if (row < lines && column < columns) {
        const here = row * (columns + 1) + column;
        const below = here + columns + 1;
        indices.push(here, below, here + 1, here + 1, below, below + 1);
      }
    }
  }
  return geometryFromLists(THREE, positions, colours, uvs, indices);
}

// The shell's colours, as [red, green, blue]: clean plating, the duller outer
// edge, worn plating, and what lies in shadow between the plates.
const WHITE_SHELL = [1.04, 0.985, 0.94];
const OUTER_SHELL = [1.05, 0.98, 0.95];
const GREY_SHELL = [0.9, 0.86, 0.85];
const BLUE_SHADE = [0.62, 0.72, 0.84];

// The large plates, from the back to the front. The first is the dark frame
// that shows between all the others.
const SHELL_PLATES = [
  { start: 0.03, end: 1, top: 0.03, bottom: 0.99, lift: -5, shade: 0.5, dim: 0.1, torn: 0.04, rough: 0.03, taper: 0.3, colour: BLUE_SHADE },
  // The smooth outer band: a thin edge, duller than the white plate below it so
  // that the arc stands out from a pale sky, and that plate.
  { start: 0.05, end: 1, top: 0, bottom: 0.11, lift: 2, shade: 2.7, dim: -0.1, torn: 0.05, rough: 0.008, taper: 0.5, colour: OUTER_SHELL },
  { start: 0.13, end: 1, top: 0.085, bottom: 0.4, lift: 5, shade: 3.3, dim: 0.36, torn: 0.06, rough: 0.02, taper: 0.7, colour: WHITE_SHELL },
  { start: 0.36, end: 1, top: 0.4, bottom: 0.5, lift: 3, shade: 1.3, dim: 0.14, torn: 0.05, rough: 0.02, taper: 0.8, colour: GREY_SHELL },
  // Below a long dark gap, two narrow strips and the inner lip.
  { start: 0.2, end: 1, top: 0.56, bottom: 0.65, lift: 4, shade: 1.15, dim: 0.16, torn: 0.05, rough: 0.03, taper: 0.8, colour: GREY_SHELL },
  { start: 0.24, end: 1, top: 0.74, bottom: 0.99, lift: 7, shade: 1.3, dim: 0.22, torn: 0.06, rough: 0.05, taper: 0.6, colour: GREY_SHELL },
];

// The smaller plates lying on the large ones, a few of them bent up or fallen
// aside.
function makeLoosePlates(THREE, random, count, columns) {
  const plates = [];
  for (let index = 0; index < count; index += 1) {
    const start = 0.08 + random() * 0.66;
    // Few lie on the smooth outer band.
    const top = 0.1 + Math.sqrt(random()) * 0.78;
    const isBright = top < 0.45;
    let colour = GREY_SHELL;
    let shade = 1.0 + random() * 0.25;
    if (isBright) {
      colour = WHITE_SHELL;
      shade = 2.2 + random() * 0.6;
    }
    plates.push(makeShellPlate(THREE, {
      start, end: start + 0.05 + random() * 0.22, top, bottom: top + 0.035 + random() * 0.05, lift: 7 + random() * 3,
      shade, dim: 0.15, torn: 0.03, rough: 0.02, taper: 0.75, colour,
    }, columns, 1, index + 20));
  }
  return plates;
}

// A broken block of shell, knocked out of true, at a place in the Shard's
// picture. `size` is in metres.
function makeFragment(THREE, random, place, size, shade) {
  const block = new THREE.BoxGeometry(size * (0.9 + random() * 1.5), size * (0.2 + random() * 0.4), size * (0.6 + random() * 0.7));
  const position = block.getAttribute("position");
  // Pull the corners about, each corner's three copies alike.
  for (let index = 0; index < position.count; index += 1) {
    const cornerX = position.getX(index);
    const cornerY = position.getY(index);
    const pull = fractalNoise(cornerX * 3 + place[0] * 90, cornerY * 3 + position.getZ(index) * 2, SEED + 71, 1) - 0.5;
    position.setXY(index, cornerX * (1 + pull), cornerY * (1 - pull * 1.2));
  }
  block.computeVertexNormals();
  block.rotateX((random() - 0.5) * 0.8);
  block.rotateY((random() - 0.5) * 1.2);
  block.rotateZ(-0.4 + (random() - 0.5) * 0.7);
  const point = shardPoint(place[0], place[1], place[2]);
  block.translate(point[0], point[1], point[2]);
  const colours = new Float32Array(position.count * 3);
  for (let index = 0; index < colours.length; index += 3) {
    colours[index] = shade * 0.96;
    colours[index + 1] = shade * 0.98;
    colours[index + 2] = shade;
  }
  block.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  return block;
}

// The torn terraces where the shell broke, between the crest and the lip, and
// the loose pieces hanging by the tip and over the crest.
function makeFragments(THREE, random, count) {
  const fragments = [];
  for (let index = 0; index < count; index += 1) {
    const along = 0.02 + random() * random() * 0.4;
    // Further down the arc they keep off the smooth outer plates.
    const inward = 0.2 + 0.5 * along + random() * (0.72 - 0.5 * along);
    const outer = pointOnCurve(SHELL_OUTER, along);
    const lip = pointOnCurve(SHELL_LIP, along);
    const place = [outer[0] + (lip[0] - outer[0]) * inward, outer[1] + (lip[1] - outer[1]) * inward, 100];
    let shade = 0.75 + random() * 0.4;
    if (random() < 0.3) {
      shade = 1.7;
    }
    fragments.push(makeFragment(THREE, random, place, 1.6 + random() * random() * 3.2, shade));
  }
  for (const place of [[-0.022, 0.985], [-0.008, 1.0], [0.012, 1.012], [0.035, 1.018], [0.1, 1.035], [0.12, 1.025], [0.028, 0.92], [0.055, 0.86], [0.09, 0.79], [0.34, 1.0], [0.352, 0.985], [0.365, 0.965], [0.5, 0.905], [0.515, 0.895], [0.53, 0.885]]) {
    fragments.push(makeFragment(THREE, random, [place[0], place[1], 10], 1.2 + random() * 2, 0.7 + random() * 0.4));
  }
  return fragments;
}

// A ribbon along a bent line of [across, up] points, `thickness` (in the same
// measure as `up`) at its middle and pointed at both ends.
function makeRibbon(THREE, points, thickness, nearer, colour, steps) {
  const positions = [];
  const colours = [];
  const indices = [];
  for (let step = 0; step <= steps; step += 1) {
    const along = step / steps;
    const here = pointOnCurve(points, along);
    const next = pointOnCurve(points, Math.min(1, along + 0.02));
    const back = pointOnCurve(points, Math.max(0, along - 0.02));
    // `across` covers 3.5 times as much of the picture as `up` does.
    const leanX = (next[0] - back[0]) * 3.5;
    const leanY = next[1] - back[1];
    const length = Math.max(0.0001, Math.sqrt(leanX * leanX + leanY * leanY));
    const half = thickness * 0.5 * (0.25 + 0.75 * Math.sin(Math.PI * Math.min(1, 0.12 + along * 0.88)));
    for (const side of [1, -1]) {
      const point = shardPoint(here[0] - (leanY / length) * half * side / 3.5, here[1] + (leanX / length) * half * side, nearer);
      positions.push(point[0], point[1], point[2]);
      colours.push(colour[0], colour[1], colour[2]);
    }
    if (step < steps) {
      const start = step * 2;
      indices.push(start, start + 1, start + 2, start + 1, start + 3, start + 2);
    }
  }
  return geometryFromLists(THREE, positions, colours, null, indices);
}

// The skin of the ragged tip, behind its ribs: a sheet in long grooves that
// bends down with them, torn into teeth along its foot and, if `hasSlots`, full
// of slots near its point.
function makeTipSkin(THREE, columns, rows, hasSlots) {
  const outer = [[-0.004, 0.99], [0.045, 0.93], [0.09, 0.85], [0.135, 0.775], [0.18, 0.72]];
  const inner = [[0.3, 0.955], [0.29, 0.9], [0.285, 0.85], [0.292, 0.8], [0.305, 0.74]];
  const positions = [];
  const colours = [];
  const indices = [];
  for (let column = 0; column <= columns; column += 1) {
    const inside = column / columns;
    // Every strip is torn off at its own length.
    const length = 0.72 + 0.28 * fractalNoise(column * 0.9, 4, SEED + 91, 2) + 0.12 * inside;
    const groove = 0.86 + 0.26 * fractalNoise(column * 0.75, 9, SEED + 93, 2);
    for (let row = 0; row <= rows; row += 1) {
      const down = (row / rows) * Math.min(1, length);
      const from = pointOnCurve(outer, down);
      const to = pointOnCurve(inner, down);
      // The crest stands a little higher than a straight line across.
      const crown = 0.03 * Math.sin(inside * Math.PI) * (1 - down);
      const point = shardPoint(from[0] + (to[0] - from[0]) * inside, from[1] + (to[1] - from[1]) * inside + crown, 2);
      positions.push(point[0], point[1], point[2]);
      const shade = groove * (1.6 - 0.35 * down + 0.25 * (1 - inside));
      colours.push(shade * 0.82, shade * 0.93, shade * 1.05);
      if (column < columns && row < rows) {
        const isSlot = hasSlots && inside < 0.4 && column % 2 === 1 && fractalNoise(column * 3.1, down * 7, SEED + 97, 2) > 0.42 + inside * 0.4;
        if (!isSlot) {
          const here = column * (rows + 1) + row;
          const beside = here + rows + 1;
          indices.push(here, here + 1, beside, beside, here + 1, beside + 1);
        }
      }
    }
  }
  return geometryFromLists(THREE, positions, colours, null, indices);
}

// The ragged tip's ribs, one inside the next like the bars of a comb, with short
// cross-pieces between them.
function makeTipRibs(THREE, random, count, steps) {
  const ribs = [];
  for (let rib = 0; rib < count; rib += 1) {
    const inside = rib / (count - 1);
    const wobble = (random() - 0.5) * 0.012;
    const reach = 0.72 + random() * 0.28;
    const points = [
      [0.0 + inside * 0.19, 0.985 + Math.sin(inside * 3) * 0.02],
      [0.04 + inside * 0.145 + wobble, 0.935],
      [0.085 + inside * 0.13, 0.845 + inside * 0.03 + wobble],
      [0.085 + inside * 0.13 + (0.055 - inside * 0.03) * reach, 0.845 + inside * 0.03 - (0.09 - inside * 0.03) * reach],
      [0.085 + inside * 0.13 + (0.115 - inside * 0.05) * reach, 0.845 + inside * 0.03 - (0.14 - inside * 0.04) * reach],
    ];
    const shade = 1.7 + random() * 0.6;
    const colour = [shade * 0.86, shade * 0.94, shade * 1.03];
    ribs.push(makeRibbon(THREE, points, 0.012 + inside * 0.012, 14 - rib, colour, steps));
    if (rib === 0) {
      continue;
    }
    // A cross-piece to the next rib outward.
    const along = 0.05 + random() * 0.85;
    const here = pointOnCurve(points, along);
    const gap = 0.16 / (count - 1);
    ribs.push(makeRibbon(THREE, [here, [here[0] - gap * 0.5, here[1] - 0.004], [here[0] - gap, here[1] - 0.012]], 0.016 + random() * random() * 0.05, 13 - rib, colour, 1));
  }
  // The crest the ribs hang from, and the pointed end.
  ribs.push(makeRibbon(THREE, [[-0.004, 0.984], [0.07, 1.0], [0.13, 1.003], [0.22, 0.985], [0.36, 0.935]], 0.022, 16, [0.95, 1.02, 1.12], steps * 2));
  // A bright gash where the light comes through the crest.
  ribs.push(makeRibbon(THREE, [[0.256, 0.945], [0.259, 0.91], [0.264, 0.87], [0.274, 0.825]], 0.03, 20, [2.2, 2.25, 2.3], 6));
  return ribs;
}

// The great torn sheets that hang down inside the arc.
function makeHangingSheets(THREE, columns) {
  const sheets = [];
  const shapes = [
    { left: [[0.41, 0.74], [0.4, 0.6], [0.385, 0.46], [0.36, 0.28]], right: [[0.45, 0.77], [0.45, 0.6], [0.425, 0.43], [0.362, 0.27]], nearer: 40, pale: 2.2, dark: 1.35 },
    { left: [[0.25, 0.955], [0.295, 0.82], [0.325, 0.72], [0.352, 0.655]], right: [[0.43, 0.925], [0.405, 0.8], [0.392, 0.69], [0.37, 0.6]], nearer: 30, pale: 1.75, dark: 1.5 },
    { left: [[0.445, 0.66], [0.47, 0.6], [0.5, 0.52], [0.53, 0.44]], right: [[0.5, 0.68], [0.53, 0.61], [0.55, 0.54], [0.57, 0.46]], nearer: 45, pale: 1.7, dark: 1.4 },
  ];
  const rows = 8;
  for (const shape of shapes) {
    const positions = [];
    const colours = [];
    const uvs = [];
    const indices = [];
    for (let row = 0; row <= rows; row += 1) {
      const left = pointOnCurve(shape.left, row / rows);
      const right = pointOnCurve(shape.right, row / rows);
      for (let column = 0; column <= columns; column += 1) {
        const share = column / columns;
        const point = shardPoint(left[0] + (right[0] - left[0]) * share, left[1] + (right[1] - left[1]) * share, shape.nearer + 4 * Math.sin(share * 3));
        positions.push(point[0], point[1], point[2]);
        const shade = shape.dark + (shape.pale - shape.dark) * share * share;
        colours.push(shade * 0.84, shade * 0.94, shade * 1.04);
        uvs.push(share * 0.1, row / rows * 0.1);
        if (row < rows && column < columns) {
          const here = row * (columns + 1) + column;
          const below = here + columns + 1;
          indices.push(here, below, here + 1, here + 1, below, below + 1);
        }
      }
    }
    sheets.push(geometryFromLists(THREE, positions, colours, uvs, indices));
  }
  return sheets;
}

// The dim body under the arc, a hollow sheet in shadow. It has its own opacity
// at every corner, so it thins out into the haze toward its foot and its left.
function makeShardBody(THREE, columns, rows) {
  const positions = [];
  const colours = [];
  const indices = [];
  for (let row = 0; row <= rows; row += 1) {
    const down = row / rows;
    const jag = (fractalNoise(down * 22, 5, SEED + 81, 3) - 0.5) * 0.05;
    const left = readCurve(BODY_LEFT, down) + jag;
    for (let column = 0; column <= columns; column += 1) {
      const share = column / columns;
      const across = left + (0.84 - left) * share;
      const top = readCurve(BODY_TOP, across);
      const up = top * (1 - down) - 0.1 * down;
      const point = shardPoint(across, up, -20 + 24 * Math.sin(across * 9));
      positions.push(point[0], point[1], point[2]);
      // Broad upright folds, darker right under the shell and the crest.
      const fold = fractalNoise(across * 13 + up * 1.4, up * 1.2, SEED + 83, 3) - 0.5;
      const shade = 0.62 + fold * 0.34 - 0.1 * smoothStep(0.45, 0.05, down) + 0.12 * smoothStep(0.35, 0.1, across);
      colours.push(shade * 0.7, shade * 0.86, shade * 1.04);
      const rise = smoothStep(0.1, 0.72, up + 0.12 * fold + 0.18 * smoothStep(0.3, 0.55, across));
      // To the left it is only a pale shape in the haze, with a torn edge.
      colours.push(rise * smoothStep(0, 0.02, share) * (0.3 + 0.7 * smoothStep(0.2, 0.42, across)));
      if (row < rows && column < columns) {
        const here = row * (columns + 1) + column;
        const below = here + columns + 1;
        indices.push(here, below, here + 1, here + 1, below, below + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// The lightning that never stops round the Shard's torn tip, whatever the
// weather: places it jumps from, on the underside of the shell, and where it
// comes down behind the town. All in the Shard's picture, [across, up].
const BOLT_PLACES = [
  { from: [0.115, 0.79], to: [0.03, 0.34], width: 0.012 },
  { from: [0.16, 0.72], to: [0.115, 0.36], width: 0.01 },
  { from: [0.07, 0.86], to: [-0.005, 0.38], width: 0.009 },
  { from: [0.2, 0.74], to: [0.165, 0.34], width: 0.01 },
  { from: [0.135, 0.76], to: [0.075, 0.33], width: 0.012 },
  { from: [0.24, 0.76], to: [0.2, 0.36], width: 0.009 },
];
// How many strike at a time, and how long each lasts (seconds).
const BOLTS_AT_ONCE = 2;
const BOLT_SECONDS = [0.9, 1.3];

// One jagged bolt with its forks, from top to bottom: a bright core in a wide
// pale glow.
function makeShardBolt(THREE, random, place) {
  const ribbons = [];

  // A bent line between two places, `sway` out of true.
  function bentLine(from, to, steps, sway) {
    const points = [];
    for (let step = 0; step <= steps; step += 1) {
      const share = step / steps;
      const loose = sway * Math.min(1, step);
      points.push([
        from[0] + (to[0] - from[0]) * share + (random() - 0.5) * loose,
        from[1] + (to[1] - from[1]) * share + (random() - 0.5) * loose * 0.9,
      ]);
    }
    return points;
  }

  // Adds a line's glow and its core.
  function pushLine(points, width, nearer) {
    const steps = (points.length - 1) * 2;
    ribbons.push(makeRibbon(THREE, points, width * 3.6, nearer, [0.5, 0.66, 0.95], steps));
    ribbons.push(makeRibbon(THREE, points, width, nearer + 2, [1, 1, 1], steps));
  }

  const main = bentLine(place.from, place.to, 11, 0.02);
  pushLine(main, place.width, 0);
  for (const root of [3, 5, 8]) {
    const side = Math.sign(random() - 0.4);
    const tip = [main[root][0] + side * (0.018 + random() * 0.024), main[root][1] - 0.09 - random() * 0.1];
    pushLine(bentLine(main[root], tip, 4, 0.011), place.width * 0.55, 0);
  }
  return ribbons;
}

// Hangs the bolts, and returns animate(clockSeconds), which keeps two striking
// at any time, each at its own pace. With the clock at 0 (reduced motion) two
// of them stand still.
function addShardLightning(THREE, group, random) {
  const bolts = [];
  for (const place of BOLT_PLACES) {
    // The glow is drawn first and the core over it: a geometry keeps its order.
    const lines = makeShardBolt(THREE, random, place);
    const glows = lines.filter((line, index) => {
      return index % 2 === 0;
    });
    const cores = lines.filter((line, index) => {
      return index % 2 === 1;
    });
    const meshes = [];
    for (const [parts, strength] of [[glows, 0.3], [cores, 0.95]]) {
      const material = new THREE.MeshBasicMaterial({ color: "#ffffff", vertexColors: true, transparent: true, opacity: strength, depthWrite: false, fog: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(joinGeometries(THREE, parts), material);
      mesh.renderOrder = -1;
      mesh.visible = false;
      group.add(mesh);
      meshes.push({ mesh, material, strength });
    }
    bolts.push(meshes);
  }

  return function animate(clockSeconds) {
    for (let index = 0; index < bolts.length; index += 1) {
      // Every other bolt belongs to the same turn-taking group.
      const lane = index % BOLTS_AT_ONCE;
      const laneSize = bolts.length / BOLTS_AT_ONCE;
      const turns = clockSeconds / BOLT_SECONDS[lane] + lane * 0.4;
      const inTurn = turns - Math.floor(turns);
      const isShown = Math.floor(turns) % laneSize === Math.floor(index / BOLTS_AT_ONCE);
      let bright = 1;
      if (clockSeconds > 0) {
        // It flares up, trembles, and is nearly gone when the next one comes.
        const tremble = 0.5 + 0.5 * Math.sin(clockSeconds * 23 + index * 2.1) * Math.sin(clockSeconds * 9.7 + index);
        bright = smoothStep(0, 0.08, inTurn) * (1 - 0.7 * smoothStep(0.45, 1, inTurn)) * (0.7 + 0.3 * tremble);
      }
      for (const part of bolts[index]) {
        part.mesh.visible = isShown;
        part.material.opacity = part.strength * bright;
      }
    }
  };
}

// Turns every normal of a geometry toward the player and out of the sun, so
// that only sky light falls on it. Without this, edges that happen to be turned
// to the sun glitter as single white dots.
function turnFromSun(geometry, sunDirection) {
  const normal = geometry.getAttribute("normal");
  const size = Math.hypot(sunDirection[0], sunDirection[1], sunDirection[2]);
  const sun = [sunDirection[0] / size, sunDirection[1] / size, sunDirection[2] / size];
  for (let index = 0; index < normal.count; index += 1) {
    let facing = [normal.getX(index), normal.getY(index), normal.getZ(index)];
    if (facing[2] < 0) {
      facing = [-facing[0], -facing[1], -facing[2]];
    }
    const sunlit = Math.max(0, facing[0] * sun[0] + facing[1] * sun[1] + facing[2] * sun[2]);
    const turned = [facing[0] - sun[0] * sunlit, facing[1] - sun[1] * sunlit, facing[2] - sun[2] * sunlit];
    const length = Math.max(0.0001, Math.hypot(turned[0], turned[1], turned[2]));
    normal.setXYZ(index, turned[0] / length, turned[1] / length, turned[2] / length);
  }
}

// Adds the Shard: its shell, the dim body behind it and the lightning.
// The sky is drawn after everything solid and behind it (scene-sky.js), and
// see-through things after that, so the body lets the real sky through.
function addShardOfTheTraveler(THREE, context) {
  const { group, settings, random, quality } = context;
  const bodyMaterial = landmarkMaterial(THREE, context, { vertexColors: true, roughness: 1, transparent: true, depthWrite: false, side: THREE.DoubleSide }, 0.5);
  const bodyGeometry = makeShardBody(THREE, countFor(quality, 40, 30, 20), countFor(quality, 26, 20, 14));
  turnFromSun(bodyGeometry, settings.sunDirection);
  const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
  body.renderOrder = -2;
  group.add(body);

  const columns = countFor(quality, 64, 44, 26);
  let parts = [];
  for (let index = 0; index < SHELL_PLATES.length; index += 1) {
    parts.push(makeShellPlate(THREE, SHELL_PLATES[index], columns, countFor(quality, 6, 4, 2), index));
  }
  parts = parts.concat(
    makeLoosePlates(THREE, random, countFor(quality, 18, 13, 8), countFor(quality, 12, 8, 5)),
    makeFragments(THREE, random, countFor(quality, 70, 46, 24)),
    [makeTipSkin(THREE, countFor(quality, 24, 18, 12), countFor(quality, 9, 7, 5), quality !== "low")],
    makeTipRibs(THREE, random, countFor(quality, 10, 8, 6), countFor(quality, 14, 10, 7)),
    makeHangingSheets(THREE, countFor(quality, 8, 6, 4)),
  );
  const geometry = joinGeometries(THREE, parts);
  turnFromSun(geometry, settings.sunDirection);
  shadeRelief(geometry);
  const map = paintedTexture(THREE, "shell", countFor(quality, 1024, 1024, 512), countFor(quality, 512, 512, 256), paintShell);
  const material = landmarkMaterial(THREE, context, { map, vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }, 0.53);
  addFootHaze(material, -12, 48);
  keepCardNormals(material);
  group.add(new THREE.Mesh(geometry, material));

  const animate = addShardLightning(THREE, group, random);
  animate(0);
  context.extras.animate = animate;
}

/* ------------------------------------------------------------------ */
/* The green hill                                                       */
/* ------------------------------------------------------------------ */

// The hill is two rounded domes run together: the high one right behind the
// church's nave, and a long low shoulder to the left of it.
const HILL = { left: -78, right: 68, near: -126, far: -200, crest: -166, height: 27 };
const HILL_DOMES = [
  { x: 14, z: -168, halfWidth: 36, halfDepth: 42, height: 29 },
  { x: -28, z: -164, halfWidth: 50, halfDepth: 38, height: 17 },
];

// The height of the two domes run together at a point, before any rock.
function hillDomeAt(pointX, pointZ) {
  let total = 0;
  for (const dome of HILL_DOMES) {
    const across = (pointX - dome.x) / dome.halfWidth;
    const along = (pointZ - dome.z) / dome.halfDepth;
    const wander = fractalNoise(pointX * 0.03 + 12, pointZ * 0.03 + 12, SEED + 31, 3) - 0.5;
    const away = across * across + along * along + wander * 0.22;
    const height = dome.height * Math.pow(Math.max(0, 1 - away), 0.8);
    total = total + Math.pow(height, 3);
  }
  return Math.cbrt(total);
}

// The hill's height above its foot at a point (world metres), with a rock face
// cut into the flank toward the player.
function hillHeightAt(pointX, pointZ) {
  let height = hillDomeAt(pointX, pointZ);
  const crest = Math.max(1, hillDomeAt(pointX, HILL.crest));
  const relative = Math.min(1, height / crest);
  // The rock face: the slope is held back, then climbs all at once.
  const isNear = smoothStep(HILL.crest + 1, HILL.crest + 9, pointZ);
  const face = isNear * smoothStep(-64, -50, pointX) * (1 - smoothStep(26, 40, pointX));
  const jag = fractalNoise(pointX * 0.16, pointZ * 0.05, SEED + 37, 3) - 0.5;
  const cut = smoothStep(0.5, 0.62, relative + jag * 0.22);
  const stepped = relative * 0.4 + 0.36 * cut + 0.24 * smoothStep(0.55, 1, relative);
  height = height + (stepped * crest - height) * face;
  const lumps = fractalNoise(pointX * 0.11 + 50, pointZ * 0.11 + 50, SEED + 41, 3) - 0.5;
  return height + lumps * 2.6 * smoothStep(0, 4, height);
}

// Paints fine tufts for the hill, in greys that the vertex colours tint.
function paintTufts(context, width, height) {
  const random = makePainterRandom(SEED + 5);
  context.fillStyle = "#c4c4c4";
  context.fillRect(0, 0, width, height);
  for (let mark = 0; mark < 5200; mark += 1) {
    const grey = Math.round(110 + random() * 145);
    context.fillStyle = "rgba(" + grey + "," + grey + "," + grey + ",0.35)";
    context.fillRect(random() * width, random() * height, 1 + random() * 3, 2 + random() * 7);
  }
}

// How far (metres) the rock face juts out toward the player at a point on it:
// upright buttresses with gullies between them, crossed by thin ledges.
function rockLedge(pointX, pointY) {
  const buttress = Math.abs(fractalNoise(pointX * 0.13 + 5, pointY * 0.13, SEED + 53, 4) - 0.5) * 2;
  const bed = pointY * 0.42 + fractalNoise(pointX * 0.08, 3, SEED + 59, 2) * 2;
  const ledge = 1 - (bed - Math.floor(bed));
  return (0.5 - buttress) * 6 + ledge * 3.4;
}

// The hill's ground: grass on the gentle slopes, bedded brown rock on the
// steep ones, dark in the hollows and light on the brows.
function makeHillGeometry(THREE, columns, rows) {
  const positions = [];
  const uvs = [];
  const colours = [];
  const indices = [];
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const pointX = HILL.left + (column / columns) * (HILL.right - HILL.left);
      const pointZ = HILL.near + Math.pow(row / rows, 0.9) * (HILL.far - HILL.near);
      let height = hillHeightAt(pointX, pointZ);
      if (row === 0) {
        // The near edge goes down into the pond's own ground, which runs on to
        // z -200 (scene-terrain.js).
        height = -8;
      }
      const steepness = smoothStep(0.8, 1.6, Math.abs(hillHeightAt(pointX, pointZ - 1.5) - hillHeightAt(pointX, pointZ + 1.5)) / 3);
      positions.push(pointX, height, pointZ + steepness * rockLedge(pointX, height));
      uvs.push(pointX / 9, (pointZ - height * 1.6) / 9);
      colours.push(1, 1, 1);
      if (row < rows && column < columns) {
        const near = row * (columns + 1) + column;
        const far = near + columns + 1;
        indices.push(near, near + 1, far, near + 1, far + 1, far);
      }
    }
  }
  const geometry = geometryFromLists(THREE, positions, colours, uvs, indices);
  const normal = geometry.getAttribute("normal");
  const colour = geometry.getAttribute("color");
  const lowGrass = new THREE.Color("#4f6d2a");
  const highGrass = new THREE.Color("#8fae43");
  const darkRock = new THREE.Color("#5d5548");
  const lightRock = new THREE.Color("#a89a82");
  const mixed = new THREE.Color();
  const rock = new THREE.Color();
  for (let index = 0; index < normal.count; index += 1) {
    const pointX = positions[index * 3];
    const pointY = positions[index * 3 + 1];
    const pointZ = positions[index * 3 + 2];
    const patches = fractalNoise(pointX * 0.07, pointZ * 0.07, SEED + 43, 3);
    mixed.copy(lowGrass).lerp(highGrass, Math.min(1, Math.max(0, 0.3 + 0.55 * (pointY / HILL.height) + (patches - 0.45) * 0.9)));
    const beds = 0.5 + 0.5 * Math.sin(pointY * 2.6 + patches * 5);
    const cracks = fractalNoise(pointX * 0.7, pointY * 0.12, SEED + 47, 2) + (rockLedge(pointX, pointY) - 1.5) * 0.07;
    rock.copy(darkRock).lerp(lightRock, Math.min(1, Math.max(0, beds * 0.55 + (cracks - 0.4) * 2.4)));
    mixed.lerp(rock, 1 - smoothStep(0.5, 0.7, normal.getY(index) + (patches - 0.5) * 0.12));
    // Higher than its surroundings is a brow, lower a hollow.
    const around = (hillHeightAt(pointX - 5, pointZ) + hillHeightAt(pointX + 5, pointZ) + hillHeightAt(pointX, pointZ + 5) + hillHeightAt(pointX, pointZ - 5)) / 4;
    const hollow = Math.min(1.25, Math.max(0.55, 1 + (pointY - around) * 0.2));
    colour.setXYZ(index, mixed.r * hollow, mixed.g * hollow, mixed.b * hollow);
  }
  shadeRelief(geometry);
  return geometry;
}

// About how bright the pond's painted stone is on average (linear).
const CLIFF_STONE_BRIGHTNESS = 0.235;

// Draws real rock on the hill's cliff: the pond's own painted stone, read from
// the front and stretched upright, wherever the ground is steep. The gentle
// slopes get broad patches of it, as scrub in the grass.
function addCliffRock(material, rockTexture) {
  const earlier = material.onBeforeCompile;
  material.onBeforeCompile = function addCliffShader(shader, renderer) {
    earlier.call(material, shader, renderer);
    shader.uniforms.cliffMap = { value: rockTexture };
    shader.vertexShader = "varying vec3 cliffPoint;\nvarying float cliffSteepness;\n" + shader.vertexShader.replace(
      "#include <fog_vertex>",
      "#include <fog_vertex>\ncliffPoint = transformed;\ncliffSteepness = 1.0 - smoothstep(0.5, 0.82, normalize(objectNormal).y);",
    );
    shader.fragmentShader = "uniform sampler2D cliffMap;\nvarying vec3 cliffPoint;\nvarying float cliffSteepness;\n" + shader.fragmentShader.replace(
      "#include <color_fragment>",
      [
        "#include <color_fragment>",
        "vec2 facePoint = vec2(cliffPoint.x + cliffPoint.z * 0.4, cliffPoint.y);",
        "float coarse = dot(texture2D(cliffMap, facePoint * vec2(0.13, 0.06)).rgb, vec3(0.3333));",
        "float fine = dot(texture2D(cliffMap, facePoint * vec2(0.11, 0.33) + 0.37).rgb, vec3(0.3333));",
        "float relief = clamp((coarse * 0.6 + fine * 0.4) / " + CLIFF_STONE_BRIGHTNESS.toFixed(3) + ", 0.0, 2.0);",
        "float scrub = dot(texture2D(cliffMap, cliffPoint.xz * vec2(0.05, 0.03)).rgb, vec3(0.3333)) / " + CLIFF_STONE_BRIGHTNESS.toFixed(3) + ";",
        "float grassShade = clamp(0.35 + scrub * 0.65, 0.72, 1.25);",
        "diffuseColor.rgb *= mix(grassShade, clamp(pow(relief, 3.0) * 1.25, 0.25, 2.4), cliffSteepness);",
      ].join("\n"),
    );
  };
  material.customProgramCacheKey = function cacheKey() {
    return "fishing-cliff-haze";
  };
  return material;
}

// How high the foot of the hill stands: a little under the ground there.
function hillFoot(context) {
  return context.terrain.heightAt(0, HILL.near) - 3;
}

// The tall thin spruces that stand together on the hilltop: [x, z, height].
const HILLTOP_SPRUCES = [[13.2, -165, 9.5], [15.6, -166, 7.4], [11, -167, 5.8]];

// One tall ragged spruce with its foot at a point: a thin trunk and whorls of
// drooping boughs, some of them missing. The painted trees are too coarse to
// stand against the bare sky.
function makeRaggedSpruce(THREE, random, foot, height, whorls) {
  const positions = [];
  const colours = [];
  const indices = [];
  // Adds a triangle in a shade of dark spruce green.
  function addTriangle(points, shade) {
    for (const point of points) {
      indices.push(positions.length / 3);
      positions.push(foot[0] + point[0], foot[1] + point[1], foot[2] + point[2]);
      colours.push(0.05 * shade, 0.085 * shade, 0.042 * shade);
    }
  }
  const girth = height * 0.012;
  addTriangle([[-girth, 0, 0], [girth, 0, 0], [0, height, 0]], 0.9);
  addTriangle([[0, 0, -girth], [0, 0, girth], [0, height, 0]], 0.9);
  for (let whorl = 0; whorl < whorls; whorl += 1) {
    const share = 0.16 + (0.82 * whorl) / whorls;
    const reach = height * 0.19 * Math.pow(1 - share, 0.75) + height * 0.014;
    for (let bough = 0; bough < 5; bough += 1) {
      if (random() < 0.16) {
        continue;
      }
      const turn = bough * 1.257 + whorl * 0.7 + random() * 0.5;
      const long = reach * (0.6 + random() * 0.6);
      const base = share * height;
      const droop = long * (0.25 + random() * 0.3);
      const tip = [Math.cos(turn) * long, base - droop, Math.sin(turn) * long];
      const thick = height * 0.034;
      addTriangle([[0, base + thick, 0], [0, base - thick, 0], tip], 0.8 + random() * 0.7);
      addTriangle([[0, base, 0], [tip[0] * 0.7 - Math.sin(turn) * thick, tip[1] + droop * 0.2, tip[2] * 0.7 + Math.cos(turn) * thick], [tip[0] * 0.7 + Math.sin(turn) * thick, tip[1] + droop * 0.1, tip[2] * 0.7 - Math.cos(turn) * thick]], 1 + random() * 0.8);
    }
  }
  const geometry = geometryFromLists(THREE, positions, colours, null, indices);
  const normal = geometry.getAttribute("normal");
  for (let index = 0; index < normal.count; index += 1) {
    normal.setXYZ(index, 0, 0.75, 0.66);
  }
  return geometry;
}

// A leafy thicket on the hill's flank, about `size` metres across, with its foot
// at a point: `leaves` ragged tufts heaped into a dome, darker toward the ground.
// They are solid, for a painted cut-out would break up into dots this far away.
function makeThicket(THREE, random, foot, size, leaves) {
  const positions = [];
  const colours = [];
  const indices = [];
  const shade = 0.75 + random() * 0.5;
  // Some of them have begun to turn.
  const yellow = random() * random();
  for (let leaf = 0; leaf < leaves; leaf += 1) {
    const turn = random() * Math.PI * 2;
    const away = Math.sqrt(random()) * 0.5;
    const middleX = Math.cos(turn) * away * size * 1.25;
    const middleY = random() * Math.sqrt(1 - away * away * 3.6) * size * 0.62;
    const middleZ = Math.sin(turn) * away * size * 0.6;
    const reach = size * (0.09 + random() * 0.09);
    const spin = random() * Math.PI * 2;
    const light = shade * (0.5 + (0.9 * middleY) / size) * (0.7 + random() * 0.6);
    for (let corner = 0; corner < 3; corner += 1) {
      const angle = spin + corner * 2.1;
      indices.push(positions.length / 3);
      positions.push(foot[0] + middleX + Math.cos(angle) * reach, foot[1] + middleY + Math.sin(angle) * reach, foot[2] + middleZ + (random() - 0.5) * reach);
      colours.push((0.12 + yellow * 0.12) * light, (0.18 + yellow * 0.03) * light, 0.05 * light);
    }
  }
  const thicket = geometryFromLists(THREE, positions, colours, null, indices);
  const normal = thicket.getAttribute("normal");
  for (let index = 0; index < normal.count; index += 1) {
    normal.setXYZ(index, 0, 0.75, 0.66);
  }
  return thicket;
}

// Adds the hill, the wood on its flank and the spruces on top.
function addGreenHill(THREE, context) {
  const { group, random, quality } = context;
  const foot = hillFoot(context);
  const material = landmarkMaterial(THREE, context, { map: paintedTexture(THREE, "tufts", 256, 256, paintTufts), vertexColors: true, roughness: 0.95 }, 0.34);
  addCliffRock(material, context.textures.rock);
  const hill = new THREE.Mesh(makeHillGeometry(THREE, countFor(quality, 96, 68, 46), countFor(quality, 42, 32, 22)), material);
  hill.position.y = foot;
  group.add(hill);
  // A wood along the lower slope, thick and tall at the foot of the hill and
  // thinning out to scrub higher up.
  const wood = [];
  const wanted = countFor(quality, 150, 90, 22);
  const leaves = countFor(quality, 46, 38, 24);
  for (let tree = 0; tree < wanted; tree += 1) {
    const pointX = -66 + random() * 104;
    const height = HILL.height * (0.04 + 0.66 * Math.pow(random(), 1.3));
    // Up the near slope until the ground is that high. A little toward the
    // player there, or the jutting rock would swallow the plant.
    let pointZ = HILL.near;
    while (pointZ > HILL.crest && hillHeightAt(pointX, pointZ) < height) {
      pointZ = pointZ - 0.8;
    }
    if (pointZ <= HILL.crest) {
      continue;
    }
    const climb = height / HILL.height;
    const place = [pointX, foot + height - 0.6, pointZ + 4 * smoothStep(0.15, 0.3, climb)];
    const size = (4.5 + random() * 3.5) * (1 - climb * 0.55);
    if (random() < 0.3) {
      wood.push(makeRaggedSpruce(THREE, random, place, size * 1.15, countFor(quality, 9, 7, 5)));
    } else {
      wood.push(makeThicket(THREE, random, place, size, leaves));
    }
  }
  const tall = [];
  for (const place of HILLTOP_SPRUCES) {
    const ground = foot + hillHeightAt(place[0], place[1]) - 0.3;
    tall.push(makeRaggedSpruce(THREE, random, [place[0], ground, place[1]], place[2], countFor(quality, 17, 14, 10)));
  }
  const woodMaterial = keepCardNormals(landmarkMaterial(THREE, context, { vertexColors: true, roughness: 1, side: THREE.DoubleSide }, 0.36));
  group.add(new THREE.Mesh(joinGeometries(THREE, tall.concat(wood)), woodMaterial));
}

/* ------------------------------------------------------------------ */
/* The pylons                                                           */
/* ------------------------------------------------------------------ */

// Where the pylons stand on the hill, how tall they are and which way they
// turn. The first is left of the church; neither reaches as high in the picture
// as the church's crown.
const PYLONS = [
  { x: -8, z: -164, height: 26, turn: 0.35 },
  { x: -51, z: -168, height: 23, turn: 0.6 },
];

// The stepped cross-arms: how high up they are, and how far they reach from the
// middle, as shares of the pylon's height.
const PYLON_ARMS = [[0.46, 0.135], [0.6, 0.145], [0.73, 0.115], [0.85, 0.07]];

// A thin square bar between two points, without end caps, in a rust shade.
function makeBar(THREE, from, to, thickness, shade) {
  const start = new THREE.Vector3(from[0], from[1], from[2]);
  const end = new THREE.Vector3(to[0], to[1], to[2]);
  const direction = end.clone().sub(start);
  const length = direction.length();
  const bar = new THREE.CylinderGeometry(thickness * 0.7, thickness * 0.7, length, 4, 1, true);
  bar.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()));
  bar.translate((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
  const colours = new Float32Array(bar.getAttribute("position").count * 3);
  for (let index = 0; index < colours.length; index += 3) {
    colours[index] = 0.27 * shade;
    colours[index + 1] = 0.085 * shade;
    colours[index + 2] = 0.055 * shade;
  }
  bar.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  return bar;
}

// Half the width of a pylon at a share of its height, as a share of its height:
// splayed legs, a nearly straight body, and a long pointed top.
function pylonHalfWidth(share) {
  if (share < 0.25) {
    return 0.105 - 0.208 * share;
  }
  if (share < 0.75) {
    return 0.053 - 0.026 * (share - 0.25);
  }
  return 0.04 * (1 - (share - 0.75) / 0.25) + 0.003;
}

// One lattice pylon, standing on y 0 on a concrete block: four legs, crossed
// braces, and four pairs of short pointed cross-arms one above the other.
function makePylon(THREE, random, height, levels) {
  const bars = [];
  // Adds a bar in a slightly different rust each time.
  function add(from, to, thickness) {
    bars.push(makeBar(THREE, from, to, thickness * height, 0.95 + random() * 0.5));
  }
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let level = 0; level < levels; level += 1) {
    // The panels get shorter as the mast narrows.
    const low = 1 - Math.pow(1 - level / levels, 1.25);
    const high = 1 - Math.pow(1 - (level + 1) / levels, 1.25);
    const lowHalf = pylonHalfWidth(low) * height;
    const highHalf = pylonHalfWidth(high) * height;
    for (let side = 0; side < 4; side += 1) {
      const here = corners[side];
      const next = corners[(side + 1) % 4];
      add([here[0] * lowHalf, low * height, here[1] * lowHalf], [here[0] * highHalf, high * height, here[1] * highHalf], 0.016);
      add([here[0] * lowHalf, low * height, here[1] * lowHalf], [next[0] * highHalf, high * height, next[1] * highHalf], 0.008);
      add([next[0] * lowHalf, low * height, next[1] * lowHalf], [here[0] * highHalf, high * height, here[1] * highHalf], 0.008);
      add([here[0] * highHalf, high * height, here[1] * highHalf], [next[0] * highHalf, high * height, next[1] * highHalf], 0.009);
    }
  }
  for (const arm of PYLON_ARMS) {
    const top = arm[0] * height;
    const half = pylonHalfWidth(arm[0]) * height;
    const lowHalf = pylonHalfWidth(arm[0] - 0.055) * height;
    for (const side of [-1, 1]) {
      const tip = [side * arm[1] * height, top - 0.012 * height, 0];
      for (const depth of [-1, 1]) {
        // The flat top of the arm, and the brace that climbs to its tip.
        add([side * half, top + 0.02 * height, depth * half], tip, 0.016);
        add([side * lowHalf, top - 0.055 * height, depth * lowHalf], tip, 0.014);
        const middle = side * (half + arm[1] * height) * 0.5;
        add([middle, top, depth * half * 0.5], [side * half, top - 0.03 * height, depth * half], 0.008);
      }
    }
  }
  const base = new THREE.BoxGeometry(0.24 * height, 0.06 * height, 0.24 * height);
  base.translate(0, -0.03 * height, 0);
  const colours = new Float32Array(base.getAttribute("position").count * 3);
  colours.fill(0.42);
  base.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  bars.push(base);
  return joinGeometries(THREE, bars);
}

// Adds the pylons, joined into one mesh.
function addPylons(THREE, context) {
  const { group, random, quality } = context;
  const made = [];
  for (const place of PYLONS) {
    const pylon = makePylon(THREE, random, place.height, countFor(quality, 9, 7, 5));
    pylon.rotateY(place.turn);
    pylon.translate(place.x, hillFoot(context) + hillHeightAt(place.x, place.z), place.z);
    made.push(pylon);
  }
  const geometry = joinGeometries(THREE, made);
  shadeRelief(geometry);
  const material = landmarkMaterial(THREE, context, { vertexColors: true, roughness: 0.75, metalness: 0.15 }, 0.32);
  group.add(new THREE.Mesh(geometry, material));
}

// Adds everything far behind the Trostland (see the top of this file).
// Only the lightning moves, and it stands still when the clock does (reduced
// motion).
export function addEdzBackdrop(THREE, context) {
  addShardOfTheTraveler(THREE, context);
  addGreenHill(THREE, context);
  addPylons(THREE, context);
}
