// Fishing: eight of our own fish with armour, spines or teeth. Two small
// sharks, a sturgeon, a coelacanth, a spadefish, a piranha, a lionfish and a
// puffer, each wearing the colours of the Destiny 2 weapon it is named after.
//
// Every fish here is built the same way, by buildArmouredFish() at the end:
//   1. a smooth body lofted from the family's shape table, with its skin
//      painted pixel by pixel by the fish's own paint function
//   2. fins: thin sheets that are thick at the root and sharp at the edge,
//      stretched between a base line and an edge line
//   3. solid parts (spines, plates, rings) and glowing parts, by vertex colour
//   4. eyes
// All parts of one kind are joined into one mesh for the front half and one
// for the rear half, so a fish is only a handful of draw calls.
//
// The colours of the paint functions are [red, green, blue] from 0 to 255.
// The numbers of a fish are in model units: x along the body from -0.5 (root
// of the tail) to 0.5 (nose), y up, z towards its left flank.

const BODY_SEGMENTS = 34;
const BODY_RINGS = 18;
const JOINT_ROWS = 4;
const SKIN_WIDTH = 384;
const SKIN_HEIGHT = 192;
const FIN_PAINT_WIDTH = 96;
const FIN_PAINT_HEIGHT = 48;
const HALF_TURN = Math.PI;
const QUARTER_TURN = Math.PI / 2;

/* ------------------------------------------------------------------ */
/* Small helpers for numbers and colours                                */
/* ------------------------------------------------------------------ */

// Turns "#rrggbb" into [red, green, blue], each 0 to 255.
function paintColour(hexText) {
  const whole = parseInt(hexText.slice(1), 16);
  return [(whole >> 16) & 255, (whole >> 8) & 255, whole & 255];
}

// Moves the colour `output` towards `target` by `amount` (0 to 1).
function mixPaint(output, target, amount) {
  if (amount <= 0) {
    return;
  }
  const share = Math.min(amount, 1);
  for (let channel = 0; channel < 3; channel += 1) {
    output[channel] = output[channel] + (target[channel] - output[channel]) * share;
  }
}

// Fills in a colour table: every "#rrggbb" of `hexTable` as paint numbers.
function paintTable(hexTable) {
  const table = {};
  for (const name of Object.keys(hexTable)) {
    table[name] = paintColour(hexTable[name]);
  }
  return table;
}

// A "#rrggbb" as the linear [red, green, blue] (0 to 1) of vertex colours.
function vertexColour(THREE, hexText) {
  const colour = new THREE.Color(hexText);
  return [colour.r, colour.g, colour.b];
}

// A line of width `width` at distance 0: 1 on the line, 0 away from it.
function lineAmount(kit, distance, width) {
  return 1 - kit.smoothStep(width * 0.5, width, Math.abs(distance));
}

// 1 between `low` and `high`, 0 outside, with soft edges `softness` wide.
function bandAmount(kit, value, low, high, softness) {
  return kit.smoothStep(low - softness, low + softness, value) * (1 - kit.smoothStep(high - softness, high + softness, value));
}

// A point on a smooth curve through `points` ([x, y] or [x, y, z]), with
// `unit` from 0 (first point) to 1 (last point).
function sampleCurve(points, unit) {
  const lastIndex = points.length - 1;
  const place = Math.min(Math.max(unit, 0), 1) * lastIndex;
  const index = Math.min(Math.floor(place), lastIndex - 1);
  const blend = place - index;
  const start = points[index];
  const end = points[index + 1];
  const before = points[Math.max(index - 1, 0)];
  const after = points[Math.min(index + 2, lastIndex)];
  const squared = blend * blend;
  const cubed = squared * blend;
  const result = [0, 0, 0];
  for (let axis = 0; axis < start.length; axis += 1) {
    const tangentStart = (end[axis] - before[axis]) * 0.5;
    const tangentEnd = (after[axis] - start[axis]) * 0.5;
    result[axis] = (2 * cubed - 3 * squared + 1) * start[axis] + (cubed - 2 * squared + blend) * tangentStart
      + (3 * squared - 2 * cubed) * end[axis] + (cubed - squared) * tangentEnd;
  }
  return result;
}

// The point `amount` of the way from `start` to `end`.
function between(start, end, amount) {
  return [
    start[0] + (end[0] - start[0]) * amount,
    start[1] + (end[1] - start[1]) * amount,
    start[2] + (end[2] - start[2]) * amount,
  ];
}

// `direction` scaled to length 1.
function unitLength(direction) {
  let length = Math.hypot(direction[0], direction[1], direction[2]);
  if (length === 0) {
    length = 1;
  }
  return [direction[0] / length, direction[1] / length, direction[2] / length];
}

// The direction square to both given directions, with length 1.
function crossDirection(first, second) {
  return unitLength([
    first[1] * second[2] - first[2] * second[1],
    first[2] * second[0] - first[0] * second[2],
    first[0] * second[1] - first[1] * second[0],
  ]);
}

// The same point on the other flank (or on this one when `sign` is 1).
function mirrored(point, sign) {
  let depth = 0;
  if (point.length > 2) {
    depth = point[2];
  }
  return [point[0], point[1], depth * sign];
}

/* ------------------------------------------------------------------ */
/* Collecting triangles                                                 */
/* ------------------------------------------------------------------ */

// A growing list of vertices and triangles that ends up as one mesh.
function makeSurface() {
  return { positions: [], uvs: [], colours: [], indices: [], count: 0 };
}

// Adds one vertex and returns its number. `colour` is a vertex colour.
function addVertex(surface, point, uv, colour) {
  surface.positions.push(point[0], point[1], point[2]);
  surface.uvs.push(uv[0], uv[1]);
  surface.colours.push(colour[0], colour[1], colour[2]);
  surface.count = surface.count + 1;
  return surface.count - 1;
}

const NO_UV = [0, 0];
const WHITE = [1, 1, 1];

// Adds a grid of `rowCount` by `columnCount` quads. getVertex(row, column)
// returns { point, uv, colour }; the faces point along columns x rows.
function addGrid(surface, rowCount, columnCount, getVertex) {
  const first = surface.count;
  for (let row = 0; row <= rowCount; row += 1) {
    for (let column = 0; column <= columnCount; column += 1) {
      const vertex = getVertex(row, column);
      let uv = NO_UV;
      if (vertex.uv !== undefined) {
        uv = vertex.uv;
      }
      let colour = WHITE;
      if (vertex.colour !== undefined) {
        colour = vertex.colour;
      }
      addVertex(surface, vertex.point, uv, colour);
    }
  }
  const rowLength = columnCount + 1;
  for (let row = 0; row < rowCount; row += 1) {
    for (let column = 0; column < columnCount; column += 1) {
      const corner = first + row * rowLength + column;
      surface.indices.push(corner, corner + rowLength, corner + 1, corner + 1, corner + rowLength, corner + rowLength + 1);
    }
  }
}

// Adds one flat triangle in one colour.
function addTriangle(surface, first, second, third, colour) {
  const start = addVertex(surface, first, NO_UV, colour);
  addVertex(surface, second, NO_UV, colour);
  addVertex(surface, third, NO_UV, colour);
  surface.indices.push(start, start + 1, start + 2);
}

// Turns a surface into a mesh with `material`, or null when it is empty.
function finishSurface(THREE, surface, material) {
  if (surface.count === 0) {
    return null;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(surface.positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(surface.uvs), 2));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(surface.colours), 3));
  geometry.setIndex(surface.indices);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

// Adds a round tube through `points`. `radii` are the thicknesses along it
// and getColour(unit) gives its vertex colour from the first point (0) to
// the last (1).
function addTube(surface, points, radii, getColour, stepCount, sideCount) {
  const radiusPoints = radii.map((radius) => {
    return [radius];
  });
  addGrid(surface, stepCount, sideCount, (step, side) => {
    const unit = step / stepCount;
    const centre = sampleCurve(points, unit);
    const ahead = sampleCurve(points, Math.min(unit + 0.02, 1));
    const behind = sampleCurve(points, Math.max(unit - 0.02, 0));
    const direction = unitLength([ahead[0] - behind[0], ahead[1] - behind[1], ahead[2] - behind[2]]);
    let reference = [0, 0, 1];
    if (Math.abs(direction[2]) > 0.8) {
      reference = [0, 1, 0];
    }
    const across = crossDirection(direction, reference);
    const upward = crossDirection(across, direction);
    const radius = Math.max(sampleCurve(radiusPoints, unit)[0], 0.0002);
    const angle = (side / sideCount) * HALF_TURN * 2;
    const cosine = Math.cos(angle) * radius;
    const sine = Math.sin(angle) * radius;
    return {
      point: [
        centre[0] + across[0] * cosine + upward[0] * sine,
        centre[1] + across[1] * cosine + upward[1] * sine,
        centre[2] + across[2] * cosine + upward[2] * sine,
      ],
      colour: getColour(unit),
    };
  });
}

// Adds a stretched ball. getColour(up) gets -1 (bottom) to 1 (top).
function addBall(surface, centre, radii, getColour, rowCount, columnCount) {
  addGrid(surface, rowCount, columnCount, (row, column) => {
    const polar = (row / rowCount) * HALF_TURN;
    const angle = (column / columnCount) * HALF_TURN * 2;
    const up = Math.cos(polar);
    return {
      point: [
        centre[0] + Math.sin(polar) * Math.cos(angle) * radii[0],
        centre[1] + up * radii[1],
        centre[2] - Math.sin(polar) * Math.sin(angle) * radii[2],
      ],
      colour: getColour(up),
    };
  });
}

/* ------------------------------------------------------------------ */
/* The body                                                             */
/* ------------------------------------------------------------------ */

// The body's measures at `along`: { top, bottom, halfWidth, level }, where
// level is the height of its middle line. Rows of spec.level are [along,
// height]; heights may be negative, which kit.sampleRows doesn't allow, so
// they are read 1 higher.
function bodyMeasures(kit, spec, along) {
  const values = kit.sampleRows(spec.profile, along);
  let level = 0;
  if (spec.level !== undefined) {
    const raised = spec.level.map((row) => {
      return [row[0], row[1] + 1];
    });
    level = kit.sampleRows(raised, along)[0] - 1;
  }
  return { top: values[0], bottom: values[1], halfWidth: values[2], level };
}

// A point on the skin. `angle` runs from 0 (left flank) over a quarter turn
// (back) and a half turn (right flank) to three quarters (belly). Roundness
// below 1 makes that half boxier, above 1 more like a keel.
function skinPoint(spec, measures, along, angle) {
  const sine = Math.sin(angle);
  const cosine = Math.cos(angle);
  let height = measures.top;
  let roundness = 1;
  if (spec.roundTop !== undefined) {
    roundness = spec.roundTop;
  }
  if (sine < 0) {
    height = measures.bottom;
    roundness = 1;
    if (spec.roundBottom !== undefined) {
      roundness = spec.roundBottom;
    }
  }
  const upward = Math.sign(sine) * Math.pow(Math.abs(sine), roundness);
  const sideways = Math.sign(cosine) * Math.pow(Math.abs(cosine), roundness);
  const point = [along - 0.5, measures.level + upward * height, sideways * measures.halfWidth];
  if (spec.shapeSkin !== undefined) {
    spec.shapeSkin(point, along, sine, Math.sign(cosine));
  }
  return point;
}

// A skin point found from scratch, for placing eyes, plates and rings.
function pointOnBody(kit, spec, along, angle) {
  return skinPoint(spec, bodyMeasures(kit, spec, along), along, angle);
}

// The way the skin faces at a place on the body.
function normalOnBody(kit, spec, along, angle) {
  const step = 0.02;
  const forward = pointOnBody(kit, spec, Math.min(along + step, 1), angle);
  const backward = pointOnBody(kit, spec, Math.max(along - step, 0), angle);
  const upper = pointOnBody(kit, spec, along, angle + step);
  const lower = pointOnBody(kit, spec, along, angle - step);
  return crossDirection(
    [forward[0] - backward[0], forward[1] - backward[1], forward[2] - backward[2]],
    [upper[0] - lower[0], upper[1] - lower[1], upper[2] - lower[2]],
  );
}

// A place on the skin pushed out by `lift`.
function raisedPoint(kit, spec, along, angle, lift) {
  const point = pointOnBody(kit, spec, along, angle);
  const normal = normalOnBody(kit, spec, along, angle);
  return [point[0] + normal[0] * lift, point[1] + normal[1] * lift, point[2] + normal[2] * lift];
}

// The points of the back (side "top") or belly line from `from` to `to`,
// sunk `depth` into the body: the root of a fin.
function ridgeLine(kit, spec, side, from, to, depth) {
  const points = [];
  for (let step = 0; step <= 6; step += 1) {
    const along = kit.lerp(from, to, step / 6);
    const measures = bodyMeasures(kit, spec, along);
    if (side === "top") {
      points.push([along - 0.5, measures.level + measures.top - depth]);
    } else {
      points.push([along - 0.5, measures.level - measures.bottom + depth]);
    }
  }
  return points;
}

// How far along the body segment number `segment` is. The segments crowd
// together near the nose, where blunt faces curve the most. The first and
// last segments are the lids that close the body at both ends.
function segmentAlong(segment) {
  if (segment === 0) {
    return 0;
  }
  if (segment === BODY_SEGMENTS) {
    return 1;
  }
  const unit = 0.001 + ((segment - 1) / (BODY_SEGMENTS - 2)) * 0.98;
  return unit * 0.45 + Math.sin(unit * QUARTER_TURN) * 0.55;
}

// Builds the front and rear halves of the body. They meet at spec.split, and
// a ball joint inside that place keeps the gap closed when the tail swings.
function buildBody(THREE, kit, spec, groups, material) {
  let splitSegment = 1;
  while (segmentAlong(splitSegment) < spec.split) {
    splitSegment = splitSegment + 1;
  }
  const splitAlong = segmentAlong(splitSegment);
  const splitX = splitAlong - 0.5;
  const whole = makeSurface();
  addGrid(whole, BODY_SEGMENTS, BODY_RINGS, (segment, ring) => {
    const along = segmentAlong(segment);
    const angle = (ring / BODY_RINGS) * HALF_TURN * 2;
    const measures = bodyMeasures(kit, spec, along);
    if (segment === 0 || segment === BODY_SEGMENTS) {
      return { point: [along - 0.5, measures.level, 0], uv: [along, ring / BODY_RINGS] };
    }
    return { point: skinPoint(spec, measures, along, angle), uv: [along, ring / BODY_RINGS] };
  });
  const wholeMesh = finishSurface(THREE, whole, material);
  joinSeam(wholeMesh.geometry);
  const frontMesh = new THREE.Mesh(sliceRows(THREE, wholeMesh.geometry, splitSegment, BODY_SEGMENTS), material);
  const rearMesh = new THREE.Mesh(sliceRows(THREE, wholeMesh.geometry, 0, splitSegment), material);
  wholeMesh.geometry.dispose();
  rearMesh.position.x = -splitX;
  groups.rear.position.set(splitX, 0, 0);
  for (const mesh of [frontMesh, rearMesh]) {
    mesh.userData.hasRim = true;
  }
  groups.front.add(frontMesh);
  groups.rear.add(rearMesh);

  const joint = makeSurface();
  const measures = bodyMeasures(kit, spec, splitAlong);
  addGrid(joint, JOINT_ROWS, BODY_RINGS, (row, ring) => {
    const lean = kit.lerp(-QUARTER_TURN, QUARTER_TURN, row / JOINT_ROWS);
    const angle = (ring / BODY_RINGS) * HALF_TURN * 2;
    const point = skinPoint(spec, measures, splitAlong, angle);
    const size = Math.cos(lean) * 0.985;
    return {
      point: [splitX + Math.sin(lean) * measures.halfWidth * 0.985, measures.level + (point[1] - measures.level) * size, point[2] * size],
      uv: [splitAlong, ring / BODY_RINGS],
    };
  });
  groups.front.add(finishSurface(THREE, joint, material));
  return splitX;
}

// The first and last points round the body are the same place; giving them
// the same normal hides the seam.
function joinSeam(geometry) {
  const normals = geometry.getAttribute("normal");
  const rowLength = BODY_RINGS + 1;
  for (let first = 0; first < normals.count; first += rowLength) {
    const last = first + BODY_RINGS;
    const joined = unitLength([
      normals.getX(first) + normals.getX(last), normals.getY(first) + normals.getY(last), normals.getZ(first) + normals.getZ(last),
    ]);
    normals.setXYZ(first, joined[0], joined[1], joined[2]);
    normals.setXYZ(last, joined[0], joined[1], joined[2]);
  }
}

// A copy of the body from one segment to another.
function sliceRows(THREE, geometry, firstSegment, lastSegment) {
  const rowLength = BODY_RINGS + 1;
  const sliced = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "uv"]) {
    const source = geometry.getAttribute(name);
    const size = source.itemSize;
    const values = source.array.slice(firstSegment * rowLength * size, (lastSegment + 1) * rowLength * size);
    sliced.setAttribute(name, new THREE.BufferAttribute(values, size));
  }
  const indexCount = (lastSegment - firstSegment) * BODY_RINGS * 6;
  sliced.setIndex(Array.from(geometry.index.array.slice(0, indexCount)));
  return sliced;
}

/* ------------------------------------------------------------------ */
/* Painting                                                             */
/* ------------------------------------------------------------------ */

// Paints a canvas with paintPixel(column, row, output) and returns it as a
// texture. Row 0 is the bottom, as in uv.
function paintTexture(THREE, width, height, paintPixel) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  const image = context.createImageData(width, height);
  const output = [0, 0, 0];
  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      paintPixel(column, row, output);
      const base = ((height - 1 - row) * width + column) * 4;
      image.data[base] = output[0];
      image.data[base + 1] = output[1];
      image.data[base + 2] = output[2];
      image.data[base + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Paints the skin, and the light it gives off when the fish glows. The
// fish's paint(place, output, glow) gets { along, x, y, z, fold, side },
// where fold runs from -1 (belly) over 0 (flank) to 1 (back).
function paintSkin(THREE, kit, spec, paint, hasGlow) {
  const columns = [];
  for (let column = 0; column < SKIN_WIDTH; column += 1) {
    columns.push(bodyMeasures(kit, spec, (column + 0.5) / SKIN_WIDTH));
  }
  const glows = new Uint8ClampedArray(SKIN_WIDTH * SKIN_HEIGHT * 3);
  const glow = [0, 0, 0];
  const skin = paintTexture(THREE, SKIN_WIDTH, SKIN_HEIGHT, (column, row, output) => {
    const angle = ((row + 0.5) / SKIN_HEIGHT) * HALF_TURN * 2;
    const along = (column + 0.5) / SKIN_WIDTH;
    const point = skinPoint(spec, columns[column], along, angle);
    let side = 1;
    if (point[2] < 0) {
      side = -1;
    }
    const place = { along, x: point[0], y: point[1], z: point[2], fold: Math.asin(Math.sin(angle)) / QUARTER_TURN, side };
    glow.fill(0);
    paint(place, output, glow);
    glows.set(glow, (row * SKIN_WIDTH + column) * 3);
  });
  let glowMap = null;
  if (hasGlow) {
    glowMap = paintTexture(THREE, SKIN_WIDTH, SKIN_HEIGHT, (column, row, output) => {
      const base = (row * SKIN_WIDTH + column) * 3;
      output[0] = glows[base];
      output[1] = glows[base + 1];
      output[2] = glows[base + 2];
    });
  }
  return { skin, glowMap };
}

// Gives a material a coloured shine that shows where the surface turns away
// from the viewer, like oiled metal or a pearl.
function addSheen(THREE, material, hexText, strength) {
  const sheenColour = { value: new THREE.Color(hexText).multiplyScalar(strength) };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.sheenColour = sheenColour;
    shader.fragmentShader = "uniform vec3 sheenColour;\n" + shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      "#include <emissivemap_fragment>\nfloat sheenTurn = 1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);\ntotalEmissiveRadiance += sheenColour * pow(sheenTurn, 2.2);",
    );
  };
  material.customProgramCacheKey = () => {
    return "armoured-sheen";
  };
}

// The usual look of a fin: a colour at the root and one at the edge, darker
// rays between them, and an optional trim along the edge.
function finPainter(kit, options) {
  const root = paintColour(options.root);
  const tip = paintColour(options.tip);
  let ray = null;
  if (options.ray !== undefined) {
    ray = paintColour(options.ray);
  }
  let trim = null;
  if (options.trim !== undefined) {
    trim = paintColour(options.trim);
  }
  return (across, out, output) => {
    output[0] = root[0];
    output[1] = root[1];
    output[2] = root[2];
    mixPaint(output, tip, kit.smoothStep(0.15, 0.9, out));
    if (ray !== null) {
      const wave = Math.cos(across * options.rays * HALF_TURN * 2) * 0.5 + 0.5;
      mixPaint(output, ray, Math.pow(wave, 3) * options.rayStrength * kit.smoothStep(0.02, 0.3, out));
    }
    if (trim !== null) {
      mixPaint(output, trim, kit.smoothStep(options.trimFrom - 0.02, options.trimFrom + 0.02, out));
    }
  };
}

/* ------------------------------------------------------------------ */
/* Fins                                                                 */
/* ------------------------------------------------------------------ */

// Adds one fin. fin is
//   base, edge     lines of points, both running the same way along the fin
//   middle         a line between them, for a fin that curves on its way out
//   paint          the number of its painter in the fish's list of them
//   thickness      half its thickness at the root
//   steps          columns for each part of the edge line (2 when left out)
//   isPaired       true for one on each flank
function addFin(surface, fin, paintCount) {
  let signs = [1];
  if (fin.isPaired === true) {
    signs = [1, -1];
  }
  let steps = 2;
  if (fin.steps !== undefined) {
    steps = fin.steps;
  }
  const lines = [fin.base];
  if (fin.middle !== undefined) {
    lines.push(fin.middle);
  }
  lines.push(fin.edge);
  const columnCount = (fin.edge.length - 1) * steps;
  const rowCount = 3;
  const rootStart = mirrored(fin.base[0], 1);
  const rootEnd = mirrored(fin.base[fin.base.length - 1], 1);
  const rootMiddle = sampleCurve(fin.base, 0.5);
  const edgeMiddle = sampleCurve(fin.edge, 0.5);
  let flatNormal = [0, 0, 1];
  if (fin.isPaired === true) {
    flatNormal = crossDirection(
      [rootEnd[0] - rootStart[0], rootEnd[1] - rootStart[1], rootEnd[2] - rootStart[2]],
      [edgeMiddle[0] - rootMiddle[0], edgeMiddle[1] - rootMiddle[1], edgeMiddle[2] - rootMiddle[2]],
    );
  }
  for (const sign of signs) {
    for (const face of [1, -1]) {
      addGrid(surface, rowCount, columnCount, (row, column) => {
        const across = column / columnCount;
        const out = row / rowCount;
        const line = lines.map((points) => {
          return sampleCurve(points, across);
        });
        const point = sampleCurve(line, out);
        const roundness = Math.sqrt(Math.max(1 - Math.pow(Math.abs(across * 2 - 1), 3), 0));
        const push = face * fin.thickness * (1 - out * 0.96) * roundness;
        const vertical = (fin.paint + stripPlace(out)) / paintCount;
        return {
          point: mirrored([point[0] + flatNormal[0] * push, point[1] + flatNormal[1] * push, point[2] + flatNormal[2] * push], sign),
          uv: [across, vertical],
        };
      });
    }
  }
}

// Keeps a fin's paint a little inside its own strip of the shared picture,
// so the colours of the next strip don't bleed in.
function stripPlace(out) {
  return 0.03 + out * 0.94;
}

// Paints every fin painter of a fish into one tall picture.
function paintFins(THREE, painters) {
  return paintTexture(THREE, FIN_PAINT_WIDTH, FIN_PAINT_HEIGHT * painters.length, (column, row, output) => {
    const index = Math.floor(row / FIN_PAINT_HEIGHT);
    const out = (row - index * FIN_PAINT_HEIGHT + 0.5) / FIN_PAINT_HEIGHT;
    painters[index]((column + 0.5) / FIN_PAINT_WIDTH, (out - 0.03) / 0.94, output);
  });
}

/* ------------------------------------------------------------------ */
/* Eyes                                                                 */
/* ------------------------------------------------------------------ */

// Adds both eyes: a dome with a pupil, an iris, a dark rim and a small
// white glint. eye is { along, fold, radius, iris, ring, pupilWidth,
// pupilHeight, forward, bulge }.
function addEyes(THREE, kit, spec, surface, eye) {
  const colours = {
    pupil: vertexColour(THREE, "#07090b"),
    iris: vertexColour(THREE, eye.iris),
    ring: vertexColour(THREE, eye.ring),
    glint: vertexColour(THREE, "#ffffff"),
  };
  let bulge = 0.45;
  if (eye.bulge !== undefined) {
    bulge = eye.bulge;
  }
  const rings = [
    { polar: 0, colour: colours.pupil, isPupil: true }, { polar: 0.5, colour: colours.pupil, isPupil: true },
    { polar: 0.5, colour: colours.iris, isPupil: true }, { polar: 1.02, colour: colours.iris, isPupil: false },
    { polar: 1.02, colour: colours.ring, isPupil: false }, { polar: 1.35, colour: colours.ring, isPupil: false },
    { polar: 1.9, colour: colours.ring, isPupil: false },
  ];
  const sideCount = 12;
  for (const sign of [1, -1]) {
    let angle = eye.fold * QUARTER_TURN;
    if (sign < 0) {
      angle = HALF_TURN - angle;
    }
    const skin = pointOnBody(kit, spec, eye.along, angle);
    const outward = normalOnBody(kit, spec, eye.along, angle);
    const axis = unitLength([outward[0] * 0.6 + eye.forward, outward[1] * 0.6, outward[2] * 0.6 + sign * 0.5]);
    const across = crossDirection([0, 1, 0], axis);
    const upward = crossDirection(axis, across);
    const sunk = eye.radius * (1 - bulge);
    const centre = [skin[0] - axis[0] * sunk, skin[1] - axis[1] * sunk, skin[2] - axis[2] * sunk];
    const domePoint = (polar, turn, wide, high, size) => {
      const sideways = Math.sin(polar) * Math.cos(turn) * wide;
      const upwards = Math.sin(polar) * Math.sin(turn) * high;
      const outwards = Math.cos(polar);
      const point = [0, 0, 0];
      for (let index = 0; index < 3; index += 1) {
        point[index] = centre[index] + (across[index] * sideways + upward[index] * upwards + axis[index] * outwards) * size;
      }
      return point;
    };
    addGrid(surface, rings.length - 1, sideCount, (row, column) => {
      const ring = rings[row];
      let wide = 1;
      let high = 1;
      if (ring.isPupil) {
        wide = eye.pupilWidth;
        high = eye.pupilHeight;
      }
      return { point: domePoint(ring.polar, (column / sideCount) * HALF_TURN * 2, wide, high, eye.radius), colour: ring.colour };
    });
    const glintStart = addVertex(surface, domePoint(0.52, 0.9, 1, 1, eye.radius * 1.035), NO_UV, colours.glint);
    for (let corner = 0; corner <= 6; corner += 1) {
      const turn = (corner / 6) * HALF_TURN * 2;
      addVertex(surface, domePoint(0.52 + Math.sin(turn) * 0.16, 0.9 + Math.cos(turn) * 0.33, 1, 1, eye.radius * 1.03), NO_UV, colours.glint);
      if (corner > 0) {
        surface.indices.push(glintStart, glintStart + corner + 1, glintStart + corner);
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Patterns several fish use                                            */
/* ------------------------------------------------------------------ */

// Round spots scattered over a plane, one at most for each square of `size`.
// Returns 1 inside a spot and 0 outside. chance is how many squares have one.
function scatterSpots(kit, first, second, size, chance, radius, seed) {
  const cellFirst = Math.floor(first / size);
  const cellSecond = Math.floor(second / size);
  let amount = 0;
  for (let stepFirst = -1; stepFirst <= 1; stepFirst += 1) {
    for (let stepSecond = -1; stepSecond <= 1; stepSecond += 1) {
      const spotFirst = cellFirst + stepFirst;
      const spotSecond = cellSecond + stepSecond;
      if (kit.cellHash(spotFirst, spotSecond, seed) < chance) {
        const centreFirst = (spotFirst + 0.2 + kit.cellHash(spotFirst, spotSecond, seed + 1) * 0.6) * size;
        const centreSecond = (spotSecond + 0.2 + kit.cellHash(spotFirst, spotSecond, seed + 2) * 0.6) * size;
        const ownRadius = radius * size * (0.55 + kit.cellHash(spotFirst, spotSecond, seed + 3) * 0.75);
        const distance = Math.hypot(first - centreFirst, second - centreSecond);
        amount = Math.max(amount, 1 - kit.smoothStep(ownRadius * 0.7, ownRadius, distance));
      }
    }
  }
  return amount;
}

// The nearest hole of a honeycomb of round holes: { distance, first, second },
// how far its middle is and where that is.
function nearestHole(first, second, size) {
  const rowHeight = size * 0.866;
  const nearest = { distance: 1000, first: 0, second: 0 };
  const middleRow = Math.round(second / rowHeight);
  for (let row = middleRow - 1; row <= middleRow + 1; row += 1) {
    const shift = (Math.abs(row) % 2) * 0.5 * size;
    const column = Math.round((first - shift) / size);
    const distance = Math.hypot(first - column * size - shift, second - row * rowHeight);
    if (distance < nearest.distance) {
      nearest.distance = distance;
      nearest.first = column * size + shift;
      nearest.second = row * rowHeight;
    }
  }
  return nearest;
}

// Overlapping round scales. Returns 0 in a scale's middle to 1 at its edge.
function scaleEdge(first, second, size) {
  const row = Math.floor(second / size);
  const shift = (Math.abs(row) % 2) * 0.5;
  const column = first / size + shift;
  const inColumn = column - Math.floor(column) - 0.5;
  const inRow = second / size - row - 0.5;
  return Math.min(Math.hypot(inColumn, inRow) * 1.6, 1);
}

// Dark gill slits: `count` upright lines from `x` forwards, `gap` apart.
function gillAmount(kit, place, x, gap, count, low, high) {
  const lean = place.x - (place.y - low) * 0.12;
  const index = kit.clamp(Math.round((lean - x) / gap), 0, count - 1);
  const isInside = bandAmount(kit, place.y, low, high, 0.006);
  return lineAmount(kit, lean - x - index * gap, 0.0055) * isInside;
}

/* ------------------------------------------------------------------ */
/* Fussed Shark Mk.21: a small-spotted catshark                         */
/* Worn sage green and khaki with dark holes, as on the shotgun.         */
/* ------------------------------------------------------------------ */

const CATSHARK_SPEC = {
  profile: [[0, 0.014, 0.013, 0.007], [0.12, 0.024, 0.023, 0.016], [0.3, 0.042, 0.038, 0.034], [0.5, 0.064, 0.056, 0.058],
    [0.68, 0.078, 0.066, 0.076], [0.82, 0.076, 0.058, 0.084], [0.91, 0.062, 0.044, 0.078], [0.965, 0.04, 0.03, 0.057], [0.99, 0.02, 0.016, 0.03], [1, 0.004, 0.004, 0.005]],
  level: [[0, 0.012], [0.3, 0], [0.8, 0], [1, -0.012]],
  roundBottom: 0.86,
  split: 0.46,
};

// The catshark's paint, fins and eyes.
function designCatshark(THREE, kit, parts) {
  const spec = parts.spec;
  const colours = paintTable(parts.recipe.colours);
  const worn = paintColour("#a9b48f");
  const pale = paintColour("#d9d6c2");
  const slit = paintColour("#3b3226");
  const blush = paintColour("#b58f7c");
  const paint = (place, output) => {
    output[0] = colours.belly[0];
    output[1] = colours.belly[1];
    output[2] = colours.belly[2];
    mixPaint(output, colours.flank, kit.smoothStep(-0.42, -0.1, place.fold));
    mixPaint(output, colours.back, kit.smoothStep(0.1, 0.8, place.fold));
    const girth = place.fold * 0.11 * place.side;
    const isBack = kit.smoothStep(-0.3, -0.08, place.fold);
    // Sage paint worn off in broad saddles.
    const saddle = Math.sin(place.x * 27 + 1.1) * 0.5 + kit.valueNoise(place.x * 16, girth * 24 + 9, parts.seed) - 0.4;
    mixPaint(output, worn, kit.smoothStep(0.1, 0.6, saddle) * isBack * 0.75);
    mixPaint(output, pale, scatterSpots(kit, place.x + 3, girth + 2, 0.045, 0.35, 0.3, parts.seed + 9) * isBack * 0.55);
    const spots = scatterSpots(kit, place.x + 5, girth + 5, 0.03, 0.85, 0.33, parts.seed);
    const isGillPatch = bandAmount(kit, place.x, 0.196, 0.285, 0.004) * bandAmount(kit, place.y, -0.03, 0.034, 0.004);
    mixPaint(output, colours.pattern, spots * isBack * (1 - isGillPatch) * (1 - kit.smoothStep(0.455, 0.475, place.x)) * 0.95);
    mixPaint(output, slit, gillAmount(kit, place, 0.205, 0.017, 5, -0.022, 0.026) * 0.85);
    if (place.fold < -0.25) {
      const mouth = place.x - 0.432 + place.z * place.z * 16;
      mixPaint(output, slit, lineAmount(kit, mouth, 0.007) * bandAmount(kit, Math.abs(place.z), -1, 0.048, 0.004));
      mixPaint(output, blush, lineAmount(kit, mouth - 0.009, 0.01) * 0.5);
      mixPaint(output, slit, lineAmount(kit, Math.hypot(place.x - 0.462, Math.abs(place.z) - 0.022), 0.006));
    }
  };
  const top = (from, to) => {
    return ridgeLine(kit, spec, "top", from, to, 0.012);
  };
  const bottom = (from, to) => {
    return ridgeLine(kit, spec, "bottom", from, to, 0.012);
  };
  return {
    paint,
    painters: [
      finPainter(kit, { root: "#8f8767", tip: "#9fae88", ray: "#6e6a4e", rays: 9, rayStrength: 0.35, trim: "#dcdccb", trimFrom: 0.9 }),
      finPainter(kit, { root: "#93896a", tip: "#aeb795", ray: "#6e6a4e", rays: 8, rayStrength: 0.3 }),
    ],
    fins: [
      { group: "rear", paint: 0, thickness: 0.007, base: top(0.44, 0.31), edge: [[-0.065, 0.07], [-0.11, 0.115], [-0.155, 0.145], [-0.178, 0.14], [-0.18, 0.1], [-0.2, 0.055]] },
      { group: "rear", paint: 0, thickness: 0.006, base: top(0.24, 0.14), edge: [[-0.265, 0.044], [-0.3, 0.077], [-0.335, 0.098], [-0.352, 0.093], [-0.355, 0.066], [-0.37, 0.036]] },
      { group: "rear", paint: 1, thickness: 0.006, base: bottom(0.35, 0.22), edge: [[-0.155, -0.05], [-0.2, -0.082], [-0.24, -0.09], [-0.262, -0.08], [-0.27, -0.05], [-0.285, -0.032]] },
      { group: "rear", paint: 0, thickness: 0.008, base: [[-0.33, 0.02], [-0.42, 0.016], [-0.49, 0.013], [-0.49, 0.01], [-0.47, 0.008], [-0.43, 0.004], [-0.35, -0.002]],
        edge: [[-0.35, 0.035], [-0.5, 0.055], [-0.64, 0.075], [-0.67, 0.045], [-0.6, 0.004], [-0.47, -0.045], [-0.37, -0.032]] },
      { group: "front", paint: 1, thickness: 0.009, isPaired: true, base: [[0.19, -0.038, 0.055], [0.08, -0.044, 0.048]],
        edge: [[0.175, -0.045, 0.085], [0.12, -0.075, 0.18], [0.065, -0.082, 0.195], [0.045, -0.075, 0.15], [0.065, -0.055, 0.07]] },
      { group: "rear", paint: 1, thickness: 0.007, isPaired: true, base: [[-0.03, -0.044, 0.024], [-0.11, -0.036, 0.018]],
        edge: [[-0.04, -0.056, 0.05], [-0.09, -0.075, 0.095], [-0.135, -0.075, 0.09], [-0.15, -0.06, 0.05], [-0.125, -0.044, 0.024]] },
    ],
    eye: { along: 0.875, fold: 0.42, radius: 0.0225, iris: "#c9c06a", ring: "#4a4030", pupilWidth: 0.95, pupilHeight: 0.42, forward: 0.12 },
    roughness: 0.62,
  };
}

/* ------------------------------------------------------------------ */
/* Gjallarhorn Shark: a horn shark                                      */
/* White shell with gold trim, a steel tail and gold horns.              */
/* ------------------------------------------------------------------ */

const HORN_SHARK_SPEC = {
  profile: [[0, 0.016, 0.014, 0.009], [0.12, 0.034, 0.03, 0.022], [0.3, 0.068, 0.056, 0.05], [0.5, 0.108, 0.08, 0.082],
    [0.68, 0.136, 0.094, 0.108], [0.82, 0.142, 0.094, 0.12], [0.91, 0.122, 0.086, 0.11], [0.96, 0.09, 0.072, 0.088], [0.988, 0.052, 0.048, 0.055], [1, 0.005, 0.005, 0.006]],
  level: [[0, 0.03], [0.25, 0.006], [0.6, 0], [0.85, 0], [1, -0.028]],
  roundBottom: 0.8,
  split: 0.4,
};

// The horn shark's paint, fins, brows, spines and eyes.
function designHornShark(THREE, kit, parts) {
  const spec = parts.spec;
  const colours = paintTable(parts.recipe.colours);
  const gold = paintColour("#c8963a");
  const goldDark = paintColour("#7d5518");
  const steel = paintColour("#4a4f57");
  const steelLight = paintColour("#9aa2ab");
  const red = paintColour("#b3202a");
  const dark = paintColour("#2b2522");
  const paint = (place, output) => {
    output[0] = colours.belly[0];
    output[1] = colours.belly[1];
    output[2] = colours.belly[2];
    mixPaint(output, colours.flank, kit.smoothStep(-0.6, -0.3, place.fold));
    mixPaint(output, colours.back, kit.smoothStep(0.2, 0.9, place.fold));
    // The steel barrel of the tail, with its slanted rifling.
    const steelEdge = -0.2 + place.fold * 0.03;
    const isTail = 1 - kit.smoothStep(steelEdge - 0.003, steelEdge + 0.003, place.x);
    const rifling = Math.sin((place.x * 58) + place.fold * 5.5 * place.side) * 0.5 + 0.5;
    mixPaint(output, steel, isTail);
    mixPaint(output, steelLight, isTail * kit.smoothStep(0.45, 0.8, rifling) * 0.8);
    // Gold seams between the white shell plates.
    const isShell = 1 - isTail;
    const upperSeam = place.fold - 0.3 - Math.sin(place.x * 9 + 0.6) * 0.13;
    const lowerSeam = place.fold + 0.36 + Math.sin(place.x * 7) * 0.06;
    const isBehindHead = 1 - kit.smoothStep(0.2, 0.212, place.x);
    let seams = lineAmount(kit, upperSeam, 0.085) * isBehindHead;
    seams = Math.max(seams, lineAmount(kit, lowerSeam, 0.06) * isBehindHead);
    seams = Math.max(seams, lineAmount(kit, place.x - 0.205 - place.fold * 0.03, 0.014) * kit.smoothStep(-0.42, -0.36, place.fold));
    seams = Math.max(seams, lineAmount(kit, place.x - steelEdge, 0.021));
    // A red plate low on the flank, like the painted cover on the sight.
    const isPlate = bandAmount(kit, place.x + place.fold * 0.05, 0.005, 0.07, 0.003) * bandAmount(kit, place.fold, -0.32, 0.27 + Math.sin(place.x * 9 + 0.6) * 0.13, 0.01);
    mixPaint(output, red, isPlate * 0.95);
    const isStripe = lineAmount(kit, place.x + place.fold * 0.05 - 0.037, 0.011) * isPlate;
    mixPaint(output, colours.flank, isStripe);
    const spots = scatterSpots(kit, place.x + 5, place.fold * 0.16 * place.side + 5, 0.052, 0.72, 0.21, parts.seed);
    mixPaint(output, colours.pattern, spots * isShell * kit.smoothStep(-0.35, -0.25, place.fold) * (1 - seams) * (1 - isPlate));
    mixPaint(output, gold, seams * isShell + seams * isTail);
    mixPaint(output, goldDark, seams * kit.smoothStep(0.5, 0.75, kit.valueNoise(place.x * 90, place.fold * 40, 3)) * 0.6);
    mixPaint(output, dark, gillAmount(kit, place, 0.225, 0.018, 4, -0.04, 0.03) * 0.8);
    // The small low mouth, and the nostrils of a pig's snout.
    if (place.fold < 0.2) {
      const mouth = place.x - 0.462 + place.z * place.z * 11;
      mixPaint(output, dark, lineAmount(kit, mouth, 0.008) * bandAmount(kit, Math.abs(place.z), -1, 0.05, 0.004) * bandAmount(kit, place.y, -1, -0.045, 0.004));
      mixPaint(output, dark, 1 - kit.smoothStep(0.006, 0.01, Math.hypot(place.y + 0.04, Math.abs(place.z) - 0.026)));
    }
  };
  const solids = { front: makeSurface(), rear: makeSurface() };
  const goldLight = vertexColour(THREE, "#e9bf63");
  const goldDeep = vertexColour(THREE, "#a8772a");
  const bone = vertexColour(THREE, "#fffaf0");
  // The raised brow over each eye.
  for (const sign of [1, -1]) {
    const browPoints = [];
    for (const [along, fold, lift] of [[0.755, 0.66, -0.012], [0.815, 0.62, 0.007], [0.88, 0.62, 0.012], [0.93, 0.62, 0.006], [0.965, 0.6, -0.01]]) {
      let angle = fold * QUARTER_TURN;
      if (sign < 0) {
        angle = HALF_TURN - angle;
      }
      browPoints.push(raisedPoint(kit, spec, along, angle, lift));
    }
    addTube(solids.front, browPoints, [0.004, 0.017, 0.021, 0.017, 0.004], (unit) => {
      return between(goldDeep, goldLight, Math.sin(unit * HALF_TURN));
    }, 10, 8);
  }
  // A stout horn in front of each back fin: gold, with a pale tip.
  const hornColour = (unit) => {
    if (unit > 0.72) {
      return bone;
    }
    return between(goldDeep, goldLight, unit / 0.72);
  };
  addTube(solids.front, [[0.185, 0.12], [0.165, 0.18], [0.125, 0.255]], [0.017, 0.013, 0.0005], hornColour, 8, 8);
  addTube(solids.rear, [[-0.145, 0.07], [-0.165, 0.12], [-0.2, 0.178]], [0.013, 0.01, 0.0005], hornColour, 8, 8);
  const top = (from, to) => {
    return ridgeLine(kit, spec, "top", from, to, 0.014);
  };
  const feathered = finPainter(kit, { root: "#f4f0e6", tip: "#e6dfcf", ray: "#c8963a", rays: 6, rayStrength: 0.85, trim: "#c8963a", trimFrom: 0.86 });
  const trimmed = finPainter(kit, { root: "#efeadd", tip: "#f6f2e8", ray: "#bdb6a6", rays: 7, rayStrength: 0.3, trim: "#c8963a", trimFrom: 0.84 });
  return {
    paint,
    solids,
    painters: [
      trimmed,
      feathered,
      finPainter(kit, { root: "#5a6068", tip: "#dfe0dc", ray: "#3c4148", rays: 9, rayStrength: 0.4, trim: "#c8963a", trimFrom: 0.84 }),
    ],
    fins: [
      { group: "front", paint: 0, thickness: 0.013, base: top(0.69, 0.5), edge: [[0.175, 0.14], [0.14, 0.215], [0.085, 0.29], [0.045, 0.3], [0.03, 0.25], [0.03, 0.19], [-0.015, 0.105]] },
      { group: "rear", paint: 0, thickness: 0.01, base: top(0.36, 0.21), edge: [[-0.15, 0.08], [-0.18, 0.145], [-0.235, 0.2], [-0.265, 0.2], [-0.27, 0.155], [-0.275, 0.11], [-0.305, 0.058]] },
      { group: "rear", paint: 1, thickness: 0.008, base: ridgeLine(kit, spec, "bottom", 0.26, 0.16, 0.01), edge: [[-0.245, -0.045], [-0.285, -0.095], [-0.325, -0.115], [-0.34, -0.095], [-0.338, -0.055], [-0.35, -0.022]] },
      { group: "rear", paint: 2, thickness: 0.012, base: [[-0.36, 0.035], [-0.44, 0.034], [-0.49, 0.032], [-0.49, 0.028], [-0.47, 0.024], [-0.43, 0.018], [-0.37, 0.012]],
        edge: [[-0.38, 0.06], [-0.53, 0.16], [-0.665, 0.215], [-0.665, 0.13], [-0.565, 0.02], [-0.515, -0.105], [-0.4, -0.03]] },
      { group: "front", paint: 1, thickness: 0.014, isPaired: true, base: [[0.215, -0.05, 0.075], [0.07, -0.06, 0.06]],
        edge: [[0.2, -0.062, 0.12], [0.145, -0.1, 0.25], [0.06, -0.12, 0.285], [0.0, -0.11, 0.24], [0.015, -0.085, 0.13], [0.05, -0.066, 0.075]] },
      { group: "rear", paint: 1, thickness: 0.009, isPaired: true, base: [[-0.1, -0.052, 0.034], [-0.19, -0.042, 0.024]],
        edge: [[-0.11, -0.066, 0.065], [-0.16, -0.095, 0.13], [-0.215, -0.1, 0.125], [-0.235, -0.08, 0.07], [-0.21, -0.05, 0.03]] },
    ],
    eye: { along: 0.872, fold: 0.41, radius: 0.0235, iris: "#e2b54a", ring: "#5a3f16", pupilWidth: 0.72, pupilHeight: 0.72, forward: 0.12 },
    roughness: 0.34, metalness: 0.12, sheen: "#ffd98a", sheenStrength: 0.4, solidRoughness: 0.3, solidMetalness: 0.35,
  };
}

/* ------------------------------------------------------------------ */
/* Sturmgeon: a white sturgeon                                          */
/* The blue and silver body, red cowl and copper pipes of Sturm.         */
/* ------------------------------------------------------------------ */

const STURGEON_SPEC = {
  profile: [[0, 0.016, 0.014, 0.01], [0.12, 0.028, 0.026, 0.02], [0.3, 0.05, 0.046, 0.042], [0.5, 0.074, 0.066, 0.066],
    [0.66, 0.084, 0.072, 0.078], [0.78, 0.078, 0.066, 0.078], [0.86, 0.062, 0.05, 0.068], [0.93, 0.038, 0.03, 0.05], [0.98, 0.022, 0.017, 0.033], [1, 0.005, 0.005, 0.006]],
  level: [[0, 0.028], [0.2, 0.008], [0.5, 0], [0.8, -0.002], [1, -0.016]],
  roundTop: 1.12,
  roundBottom: 0.84,
  split: 0.44,
};

// The sturgeon's paint, bony plates, whiskers, fins and eyes.
function designSturgeon(THREE, kit, parts) {
  const spec = parts.spec;
  const colours = paintTable(parts.recipe.colours);
  const copper = paintColour("#d08a52");
  const red = paintColour("#cf2a24");
  const dark = paintColour("#1c2430");
  const lip = paintColour("#c9a39a");
  const silver = paintColour("#b4bfca");
  const paint = (place, output) => {
    output[0] = colours.belly[0];
    output[1] = colours.belly[1];
    output[2] = colours.belly[2];
    mixPaint(output, silver, kit.smoothStep(-0.5, -0.12, place.fold));
    const isBlue = kit.smoothStep(0.03, 0.07, place.fold - kit.smoothStep(0.2, 0.44, place.x) * 0.02);
    mixPaint(output, colours.flank, isBlue);
    mixPaint(output, colours.back, kit.smoothStep(0.35, 0.95, place.fold));
    const grain = kit.valueNoise(place.x * 120, place.fold * 26 * place.side + 40, parts.seed);
    mixPaint(output, dark, grain * 0.16);
    // The copper pipe that runs under the side plates.
    const isTrunk = bandAmount(kit, place.x, -0.46, 0.235, 0.01);
    mixPaint(output, copper, lineAmount(kit, place.fold + 0.13, 0.075) * isTrunk);
    // The gill cover: silver, edged in copper.
    const gillEdge = place.x - 0.25 - Math.pow(place.fold - 0.08, 2) * 0.09;
    const isGill = kit.smoothStep(-0.5, -0.35, place.fold) * (1 - kit.smoothStep(0.62, 0.72, place.fold));
    mixPaint(output, silver, bandAmount(kit, gillEdge, 0, 0.055, 0.004) * isGill * 0.75);
    mixPaint(output, copper, lineAmount(kit, gillEdge, 0.012) * isGill);
    // The red cowl over the top of the head.
    const cowl = kit.smoothStep(0.5, 0.56, place.fold - Math.pow((place.x - 0.3) * 7, 2) * 0.35);
    mixPaint(output, red, cowl * bandAmount(kit, place.x, 0.19, 0.42, 0.006));
    if (place.fold < -0.3) {
      const mouth = Math.hypot((place.x - 0.335) * 1.25, place.z);
      mixPaint(output, lip, 1 - kit.smoothStep(0.024, 0.028, mouth));
      mixPaint(output, dark, 1 - kit.smoothStep(0.011, 0.015, mouth));
    }
    mixPaint(output, dark, (1 - kit.smoothStep(0.005, 0.008, Math.hypot(place.x - 0.412, place.y - 0.004))) * 0.9);
  };

  const solids = { front: makeSurface(), rear: makeSurface() };
  const plateLight = vertexColour(THREE, "#f7f9fb");
  const plateShade = vertexColour(THREE, "#aebbc9");
  const copperLight = vertexColour(THREE, "#e09a62");
  // One raised diamond plate with its long way along the body.
  const addPlate = (along, angle, length, width, height) => {
    let surface = solids.front;
    if (along < spec.split) {
      surface = solids.rear;
    }
    const front = raisedPoint(kit, spec, along + length, angle, 0.001);
    const back = raisedPoint(kit, spec, along - length, angle, 0.004);
    const upper = raisedPoint(kit, spec, along, angle + width, 0.001);
    const lower = raisedPoint(kit, spec, along, angle - width, 0.001);
    const peak = raisedPoint(kit, spec, along - length * 0.35, angle, height);
    addTriangle(surface, front, peak, upper, plateLight);
    addTriangle(surface, upper, peak, back, plateShade);
    addTriangle(surface, back, peak, lower, plateShade);
    addTriangle(surface, lower, peak, front, plateLight);
  };
  for (let index = 0; index < 12; index += 1) {
    const along = 0.255 + index * 0.0415;
    const size = kit.lerp(0.62, 1, Math.sin((index / 11) * HALF_TURN * 0.6 + 0.35));
    addPlate(along, QUARTER_TURN, 0.026, 0.42, 0.034 * size);
  }
  for (const sign of [1, -1]) {
    for (let index = 0; index < 20; index += 1) {
      const along = 0.055 + index * 0.0335;
      let angle = 0.11;
      if (sign < 0) {
        angle = HALF_TURN - angle;
      }
      addPlate(along, angle, 0.0165, 0.26, 0.011);
    }
    for (let index = 0; index < 8; index += 1) {
      let angle = -0.95;
      if (sign < 0) {
        angle = HALF_TURN - angle;
      }
      addPlate(0.36 + index * 0.042, angle, 0.019, 0.17, 0.012);
    }
  }
  // Four copper whiskers in front of the mouth.
  for (const depth of [-0.026, -0.009, 0.009, 0.026]) {
    addTube(solids.front, [[0.405, -0.034, depth], [0.413, -0.062, depth * 1.2], [0.402, -0.098, depth * 1.5]], [0.0055, 0.0045, 0.0015], () => {
      return copperLight;
    }, 6, 5);
  }
  const redFin = finPainter(kit, { root: "#c22620", tip: "#e0463a", ray: "#7e1512", rays: 10, rayStrength: 0.5, trim: "#f1f3f5", trimFrom: 0.9 });
  const blueFin = finPainter(kit, { root: "#2458a8", tip: "#4e86cf", ray: "#173a75", rays: 10, rayStrength: 0.5, trim: "#e6ecf2", trimFrom: 0.9 });
  return {
    paint,
    solids,
    painters: [redFin, blueFin],
    fins: [
      { group: "rear", paint: 0, thickness: 0.008, base: ridgeLine(kit, spec, "top", 0.235, 0.11, 0.01), edge: [[-0.27, 0.042], [-0.3, 0.09], [-0.34, 0.128], [-0.365, 0.12], [-0.375, 0.085], [-0.4, 0.045]] },
      { group: "rear", paint: 1, thickness: 0.007, base: ridgeLine(kit, spec, "bottom", 0.21, 0.11, 0.01), edge: [[-0.295, -0.03], [-0.33, -0.07], [-0.37, -0.092], [-0.388, -0.078], [-0.388, -0.04], [-0.4, -0.012]] },
      { group: "rear", paint: 1, thickness: 0.01, base: [[-0.4, 0.034], [-0.46, 0.034], [-0.495, 0.031], [-0.495, 0.027], [-0.47, 0.022], [-0.43, 0.014], [-0.4, 0.01]],
        edge: [[-0.42, 0.05], [-0.56, 0.135], [-0.725, 0.215], [-0.66, 0.105], [-0.56, 0.015], [-0.545, -0.095], [-0.42, -0.012]] },
      { group: "front", paint: 1, thickness: 0.009, isPaired: true, base: [[0.225, -0.045, 0.05], [0.135, -0.05, 0.048]],
        edge: [[0.21, -0.058, 0.085], [0.145, -0.09, 0.175], [0.08, -0.1, 0.19], [0.06, -0.088, 0.14], [0.11, -0.06, 0.06]] },
      { group: "rear", paint: 1, thickness: 0.007, isPaired: true, base: [[-0.13, -0.044, 0.024], [-0.2, -0.036, 0.018]],
        edge: [[-0.14, -0.056, 0.045], [-0.18, -0.08, 0.09], [-0.23, -0.085, 0.09], [-0.24, -0.066, 0.05], [-0.215, -0.042, 0.022]] },
    ],
    eye: { along: 0.868, fold: 0.33, radius: 0.0145, iris: "#e8c27a", ring: "#22303f", pupilWidth: 0.85, pupilHeight: 0.85, forward: 0.1 },
    roughness: 0.32, metalness: 0.15, sheen: "#a9d2ff", sheenStrength: 0.4, solidRoughness: 0.35, solidMetalness: 0.1,
  };
}

/* ------------------------------------------------------------------ */
/* The Wardcliff Coelacanth: a coelacanth                               */
/* The rocket pod's steel dome and copper-rimmed holes on the head, its  */
/* yellow frame on the fins, and the coil round the tail.                */
/* ------------------------------------------------------------------ */

const COELACANTH_SPEC = {
  profile: [[0, 0.014, 0.014, 0.01], [0.1, 0.05, 0.048, 0.022], [0.22, 0.09, 0.088, 0.042], [0.4, 0.135, 0.13, 0.075],
    [0.58, 0.158, 0.15, 0.098], [0.74, 0.155, 0.146, 0.106], [0.86, 0.13, 0.122, 0.096], [0.94, 0.09, 0.086, 0.074], [0.98, 0.05, 0.052, 0.048], [1, 0.006, 0.006, 0.007]],
  level: [[0, 0], [0.7, 0], [0.88, -0.012], [1, -0.04]],
  roundTop: 0.94,
  roundBottom: 0.9,
  split: 0.36,
};

// The coelacanth's paint, fleshy fin lobes, coil, fins and eyes.
function designCoelacanth(THREE, kit, parts) {
  const spec = parts.spec;
  const colours = paintTable(parts.recipe.colours);
  const steel = paintColour("#8d99a5");
  const steelLight = paintColour("#cfd8df");
  const copper = paintColour("#c07a4a");
  const hole = paintColour("#0c1420");
  const edgeDark = paintColour("#12233c");
  const arc = paintColour("#58c8ff");
  const headX = 0.2;
  const paint = (place, output, glow) => {
    output[0] = colours.belly[0];
    output[1] = colours.belly[1];
    output[2] = colours.belly[2];
    mixPaint(output, colours.flank, kit.smoothStep(-0.85, -0.35, place.fold));
    mixPaint(output, colours.back, kit.smoothStep(0.2, 0.9, place.fold));
    const girth = place.fold * 0.2;
    // Big rough scales, each with a dark edge.
    const scale = scaleEdge(place.x + 2, girth + 2, 0.034);
    const blotch = kit.valueNoise(place.x * 19 + place.side * 7, girth * 22 + 30, parts.seed) * 0.7 + kit.valueNoise(place.x * 44, girth * 48 + place.side * 5, parts.seed + 5) * 0.3;
    mixPaint(output, colours.pattern, kit.smoothStep(0.56, 0.61, blotch) * 0.95);
    mixPaint(output, edgeDark, kit.smoothStep(0.72, 1, scale) * 0.6);
    // The steel dome over the head, drilled like the rocket pod.
    const headEdge = headX - Math.pow(place.fold, 2) * 0.05;
    const isHead = kit.smoothStep(headEdge - 0.003, headEdge + 0.003, place.x);
    if (isHead > 0) {
      mixPaint(output, steel, isHead);
      const wear = kit.valueNoise(place.x * 40, girth * 40 + place.side * 3, parts.seed + 8);
      mixPaint(output, steelLight, isHead * (kit.smoothStep(0.3, 0.8, wear) * 0.5 + kit.smoothStep(0.1, 0.8, place.fold) * 0.4));
      const nearest = nearestHole(place.x - 0.262, girth + 0.022, 0.036);
      const holeDistance = nearest.distance;
      let isPod = 0;
      if (Math.abs(nearest.first - 0.004) < 0.04 && nearest.second > -0.08 && nearest.second < 0.12) {
        isPod = 1;
      }
      mixPaint(output, copper, (1 - kit.smoothStep(0.0145, 0.0165, holeDistance)) * isPod);
      const inside = (1 - kit.smoothStep(0.01, 0.012, holeDistance)) * isPod;
      mixPaint(output, hole, inside);
      const spark = 1 - kit.smoothStep(0, 0.0105, holeDistance);
      mixPaint(output, arc, spark * inside * 0.8);
      mixPaint(glow, arc, spark * inside);
      // The mouth line.
      const mouth = place.y + 0.062 + (0.5 - place.x) * 0.22;
      mixPaint(output, hole, lineAmount(kit, mouth, 0.009) * kit.smoothStep(0.33, 0.345, place.x) * 0.9);
    }
    mixPaint(output, copper, lineAmount(kit, place.x - headEdge, 0.015));
  };

  const solids = { front: makeSurface(), rear: makeSurface() };
  const glows = { front: makeSurface(), rear: makeSurface() };
  const flesh = vertexColour(THREE, "#2c4a72");
  const fleshLight = vertexColour(THREE, "#5f7fa6");
  const yellow = vertexColour(THREE, "#d79a1e");
  // The fleshy stalk under a fin: scaly blue with a yellow collar.
  const lobeColour = (unit) => {
    if (unit > 0.8) {
      return yellow;
    }
    return between(flesh, fleshLight, Math.abs(Math.sin(unit * 14)) * 0.5);
  };
  const addLobe = (surface, start, end, radius) => {
    addTube(surface, [start, between(start, end, 0.55), end, between(start, end, 1.12)], [radius * 0.9, radius, radius * 0.72, 0.001], lobeColour, 6, 7);
  };
  for (const sign of [1, -1]) {
    addLobe(solids.front, mirrored([0.16, -0.07, 0.075], sign), mirrored([0.085, -0.115, 0.155], sign), 0.032);
    addLobe(solids.front, mirrored([-0.03, -0.115, 0.035], sign), mirrored([-0.085, -0.175, 0.07], sign), 0.027);
  }
  addLobe(solids.rear, [-0.17, 0.09, 0], [-0.235, 0.15, 0], 0.026);
  addLobe(solids.rear, [-0.17, -0.09, 0], [-0.235, -0.15, 0], 0.026);

  // The coil: copper rings round the root of the tail, with arc light between.
  const copperRing = vertexColour(THREE, "#d98a55");
  const arcLight = vertexColour(THREE, "#7fdcff");
  for (let index = 0; index < 3; index += 1) {
    for (const isGlowing of [false, true]) {
      let surface = solids.rear;
      let radius = 0.0085;
      let along = 0.17 + index * 0.034;
      let colour = copperRing;
      if (isGlowing) {
        surface = glows.rear;
        radius = 0.0045;
        along = along - 0.017;
        colour = arcLight;
      }
      const loop = [];
      for (let step = 0; step <= 12; step += 1) {
        loop.push(raisedPoint(kit, spec, along, (step / 12) * HALF_TURN * 2, 0.003));
      }
      addTube(surface, loop, [radius, radius], () => {
        return colour;
      }, 13, 3);
    }
  }
  const framed = finPainter(kit, { root: "#d79a1e", tip: "#33567f", ray: "#16283f", rays: 10, rayStrength: 0.65, trim: "#e0a62a", trimFrom: 0.93 });
  const blue = finPainter(kit, { root: "#2f5078", tip: "#456c98", ray: "#142640", rays: 11, rayStrength: 0.7, trim: "#e0a62a", trimFrom: 0.92 });
  const light = finPainter(kit, { root: "#2f7fb0", tip: "#b4f0ff", ray: "#1f5f92", rays: 5, rayStrength: 0.4 });
  return {
    paint,
    solids,
    glows,
    hasGlow: true,
    painters: [framed, blue, light],
    fins: [
      { group: "front", paint: 1, thickness: 0.009, base: ridgeLine(kit, spec, "top", 0.64, 0.5, 0.012), edge: [[0.135, 0.16], [0.135, 0.245], [0.075, 0.29], [0.005, 0.28], [-0.045, 0.225], [-0.025, 0.152]] },
      { group: "rear", paint: 0, thickness: 0.009, base: [[-0.215, 0.158], [-0.235, 0.152], [-0.25, 0.136]], edge: [[-0.2, 0.19], [-0.22, 0.27], [-0.285, 0.285], [-0.335, 0.235], [-0.315, 0.165], [-0.27, 0.132]] },
      { group: "rear", paint: 0, thickness: 0.009, base: [[-0.215, -0.158], [-0.235, -0.152], [-0.25, -0.136]], edge: [[-0.2, -0.19], [-0.22, -0.27], [-0.285, -0.285], [-0.335, -0.235], [-0.315, -0.165], [-0.27, -0.132]] },
      { group: "rear", paint: 1, thickness: 0.011, base: [[-0.34, 0.06], [-0.4, 0.035], [-0.45, 0.02], [-0.49, 0.006]], edge: [[-0.37, 0.085], [-0.45, 0.165], [-0.56, 0.195], [-0.605, 0.135], [-0.585, 0.055], [-0.515, 0.014]] },
      { group: "rear", paint: 1, thickness: 0.011, base: [[-0.34, -0.06], [-0.4, -0.035], [-0.45, -0.02], [-0.49, -0.006]], edge: [[-0.37, -0.085], [-0.45, -0.165], [-0.56, -0.195], [-0.605, -0.135], [-0.585, -0.055], [-0.515, -0.014]] },
      { group: "rear", paint: 2, thickness: 0.009, base: [[-0.48, 0.011], [-0.49, 0], [-0.48, -0.011]], edge: [[-0.52, 0.016], [-0.62, 0.036], [-0.68, 0.03], [-0.695, 0], [-0.68, -0.03], [-0.62, -0.036], [-0.52, -0.016]] },
      { group: "front", paint: 0, thickness: 0.009, isPaired: true, base: [[0.1, -0.118, 0.142], [0.085, -0.117, 0.158], [0.075, -0.108, 0.162]],
        edge: [[0.125, -0.145, 0.165], [0.1, -0.2, 0.215], [0.03, -0.21, 0.245], [-0.025, -0.175, 0.25], [-0.015, -0.13, 0.225], [0.05, -0.105, 0.18]] },
      { group: "front", paint: 0, thickness: 0.008, isPaired: true, base: [[-0.075, -0.178, 0.06], [-0.087, -0.178, 0.071], [-0.095, -0.17, 0.076]],
        edge: [[-0.06, -0.205, 0.07], [-0.085, -0.255, 0.1], [-0.14, -0.262, 0.12], [-0.185, -0.225, 0.13], [-0.165, -0.185, 0.115], [-0.11, -0.165, 0.085]] },
    ],
    eye: { along: 0.888, fold: 0.29, radius: 0.034, iris: "#a9f5b8", ring: "#7a4b2c", pupilWidth: 0.95, pupilHeight: 0.95, forward: 0.12, isGlowing: true },
    roughness: 0.4, metalness: 0.2, sheen: "#6fc4ff", sheenStrength: 0.55, solidRoughness: 0.4, solidMetalness: 0.25,
  };
}

/* ------------------------------------------------------------------ */
/* Ace of Spadefish: an Atlantic spadefish                              */
/* White plate, oily blue-black bars, and Cayde's ace on the flank.      */
/* ------------------------------------------------------------------ */

const SPADEFISH_SPEC = {
  profile: [[0, 0.03, 0.03, 0.012], [0.08, 0.05, 0.05, 0.018], [0.2, 0.17, 0.165, 0.034], [0.36, 0.285, 0.275, 0.054],
    [0.54, 0.34, 0.325, 0.07], [0.7, 0.33, 0.305, 0.076], [0.83, 0.262, 0.232, 0.07], [0.92, 0.17, 0.142, 0.056], [0.97, 0.095, 0.075, 0.038], [0.992, 0.045, 0.034, 0.02], [1, 0.006, 0.006, 0.006]],
  level: [[0, 0], [0.7, 0], [1, -0.045]],
  split: 0.13,
};

// How far inside a playing-card spade a point is: 1 inside, 0 outside. The
// spade stands on its stem and is `size` high from its middle to its tip.
function spadeAmount(kit, first, second, size) {
  const across = Math.abs(first) / size;
  const up = second / size;
  const softness = 0.05;
  const lobe = 1 - kit.smoothStep(0.42 - softness, 0.42 + softness, Math.hypot(across - 0.38, up + 0.22));
  let blade = 0;
  if (up > -0.25 && up < 1.05) {
    const limit = 0.8 * Math.pow(Math.max((1 - up) / 1.25, 0), 0.85);
    blade = 1 - kit.smoothStep(limit - softness, limit + softness, across);
  }
  let stem = 0;
  if (up > -1 && up < -0.1) {
    const limit = 0.07 + Math.pow(Math.max(-up - 0.35, 0), 2) * 0.8;
    stem = 1 - kit.smoothStep(limit - softness, limit + softness, across);
  }
  return Math.max(lobe, blade, stem);
}

// The spadefish's paint, fins and eyes.
function designSpadefish(THREE, kit, parts) {
  const spec = parts.spec;
  const colours = paintTable(parts.recipe.colours);
  const shineBlue = paintColour("#2b5f86");
  const shineViolet = paintColour("#4a2a66");
  const grey = paintColour("#9aa6b2");
  const mouthDark = paintColour("#1a1a20");
  // The middle of each black bar at half height, and half its width.
  const bars = [[0.372, 0.03], [0.225, 0.038], [-0.02, 0.1], [-0.225, 0.034], [-0.375, 0.028], [-0.47, 0.016]];
  const paint = (place, output) => {
    output[0] = colours.belly[0];
    output[1] = colours.belly[1];
    output[2] = colours.belly[2];
    mixPaint(output, colours.flank, kit.smoothStep(-0.8, -0.2, place.fold));
    mixPaint(output, colours.back, kit.smoothStep(0.35, 1, place.fold));
    // Rows of tiny scales.
    mixPaint(output, grey, kit.smoothStep(0.75, 1, scaleEdge(place.x + 2, place.y + 2, 0.017)) * 0.3);
    let isBar = 0;
    for (const bar of bars) {
      // Every bar bows a little, following the round body.
      const bow = place.x - bar[0] + Math.pow(place.y, 2) * bar[0] * 1.1;
      const ragged = (kit.valueNoise(place.y * 20, bar[0] * 90, parts.seed) - 0.5) * 0.004;
      isBar = Math.max(isBar, 1 - kit.smoothStep(bar[1] - 0.004, bar[1] + 0.004, Math.abs(bow) + ragged));
    }
    mixPaint(output, colours.pattern, isBar);
    // An oily shine across the black: blue above, violet below.
    const shine = Math.sin(place.y * 15 + place.x * 8 + 0.6) * 0.5 + 0.5;
    mixPaint(output, shineBlue, isBar * kit.smoothStep(0.55, 1, shine) * 0.5);
    mixPaint(output, shineViolet, isBar * (1 - kit.smoothStep(0, 0.45, shine)) * 0.5);
    mixPaint(output, colours.belly, spadeAmount(kit, place.x + 0.02, place.y - 0.035, 0.1));
    // The two slanted white dashes beside the ace on the barrel.
    for (const height of [-0.125, -0.165]) {
      const dash = lineAmount(kit, place.y - height - (place.x + 0.02) * 0.35, 0.021);
      mixPaint(output, colours.belly, dash * bandAmount(kit, place.x, -0.08, 0.04, 0.004));
    }
    // The small mouth.
    mixPaint(output, mouthDark, lineAmount(kit, place.y + 0.058 + (0.5 - place.x) * 0.3, 0.008) * kit.smoothStep(0.462, 0.47, place.x));
    // The edge of the gill cover.
    const gill = Math.hypot((place.x - 0.36) * 1.0, place.y + 0.02) - 0.105;
    mixPaint(output, grey, lineAmount(kit, gill, 0.008) * (1 - kit.smoothStep(0.33, 0.36, place.x)) * 0.8);
  };
  const black = finPainter(kit, { root: "#15151d", tip: "#1f3350", ray: "#3b2a55", rays: 12, rayStrength: 0.7, trim: "#eef1f3", trimFrom: 0.93 });
  const white = finPainter(kit, { root: "#d5dade", tip: "#f3f4f4", ray: "#8e98a3", rays: 10, rayStrength: 0.5, trim: "#1a1a24", trimFrom: 0.86 });
  const pelvic = finPainter(kit, { root: "#1a1a24", tip: "#243a5a", ray: "#0c0c12", rays: 5, rayStrength: 0.5 });
  const spines = finPainter(kit, { root: "#d5dade", tip: "#aeb7c0", ray: "#22222c", rays: 8, rayStrength: 0.9 });
  return {
    paint,
    painters: [black, white, pelvic, spines],
    fins: [
      // The soft back fin and the belly fin sweep back into matching points.
      { group: "front", paint: 0, thickness: 0.009, base: ridgeLine(kit, spec, "top", 0.6, 0.15, 0.014), edge: [[0.075, 0.355], [-0.05, 0.4], [-0.19, 0.46], [-0.37, 0.505], [-0.315, 0.4], [-0.303, 0.28], [-0.325, 0.18], [-0.345, 0.095]] },
      { group: "front", paint: 0, thickness: 0.009, base: ridgeLine(kit, spec, "bottom", 0.56, 0.15, 0.014), edge: [[0.045, -0.34], [-0.06, -0.39], [-0.195, -0.45], [-0.37, -0.495], [-0.315, -0.39], [-0.303, -0.27], [-0.325, -0.17], [-0.345, -0.09]] },
      { group: "front", paint: 3, thickness: 0.007, steps: 2, base: ridgeLine(kit, spec, "top", 0.78, 0.6, 0.014),
        edge: [[0.27, 0.3], [0.245, 0.37], [0.225, 0.345], [0.19, 0.405], [0.175, 0.37], [0.135, 0.41], [0.12, 0.375], [0.085, 0.365]] },
      { group: "rear", paint: 1, thickness: 0.009, base: [[-0.46, 0.036], [-0.485, 0.018], [-0.49, 0], [-0.485, -0.018], [-0.46, -0.036]], edge: [[-0.5, 0.045], [-0.6, 0.13], [-0.705, 0.195], [-0.67, 0.075], [-0.655, 0], [-0.67, -0.075], [-0.705, -0.195], [-0.6, -0.13], [-0.5, -0.045]] },
      { group: "front", paint: 1, thickness: 0.007, isPaired: true, base: [[0.235, -0.06, 0.066], [0.228, -0.1, 0.064]],
        edge: [[0.205, -0.045, 0.09], [0.14, -0.05, 0.125], [0.105, -0.09, 0.135], [0.13, -0.135, 0.125], [0.2, -0.125, 0.088]] },
      { group: "front", paint: 2, thickness: 0.007, isPaired: true, base: [[0.19, -0.265, 0.02], [0.12, -0.3, 0.02]], edge: [[0.18, -0.3, 0.035], [0.115, -0.37, 0.055], [0.045, -0.43, 0.06], [0.07, -0.35, 0.045], [0.1, -0.305, 0.03]] },
    ],
    eye: { along: 0.872, fold: 0.2, radius: 0.034, iris: "#dfe6ea", ring: "#101018", pupilWidth: 1.15, pupilHeight: 1.15, forward: 0.05 },
    roughness: 0.28, metalness: 0.15, sheen: "#7f8fd8", sheenStrength: 0.2,
  };
}

/* ------------------------------------------------------------------ */
/* Piranha's Vow: a red-bellied piranha                                 */
/* Bone plates and black steel over crimson, with a muzzle that glows.   */
/* ------------------------------------------------------------------ */

// Pushes the lower half of the piranha's face forward into an underbite.
function shapePiranhaJaw(point, along, sine) {
  if (along < 0.84 || sine > -0.3) {
    return;
  }
  // All the way at the nose every point is the same one, so none may move.
  const tip = Math.max((along - 0.93) / 0.07, 0);
  const forward = Math.sin(Math.min((along - 0.84) / 0.09, 1) * QUARTER_TURN) * (1 - tip * tip);
  const low = Math.min((-0.3 - sine) / 0.16, 1);
  const chin = 1 - Math.max((-sine - 0.6) / 0.4, 0) * 0.35;
  point[0] = point[0] + forward * low * chin * 0.036;
  point[2] = point[2] * (1 + forward * low * 0.12);
}

const PIRANHA_SPEC = {
  shapeSkin: shapePiranhaJaw,
  profile: [[0, 0.026, 0.026, 0.012], [0.08, 0.042, 0.042, 0.02], [0.2, 0.115, 0.115, 0.036], [0.38, 0.212, 0.205, 0.066],
    [0.56, 0.25, 0.24, 0.09], [0.7, 0.232, 0.232, 0.1], [0.82, 0.196, 0.196, 0.1], [0.91, 0.153, 0.152, 0.09], [0.96, 0.116, 0.112, 0.074], [0.988, 0.072, 0.07, 0.05], [1, 0.006, 0.006, 0.007]],
  level: [[0, 0.01], [0.5, 0], [0.8, -0.012], [1, -0.03]],
  split: 0.2,
};

// The piranha's paint, teeth, fins and eyes.
function designPiranha(THREE, kit, parts) {
  const spec = parts.spec;
  const colours = paintTable(parts.recipe.colours);
  const bone = paintColour("#e3d6b4");
  const gold = paintColour("#e8c45a");
  const ember = paintColour("#ff7a2a");
  const dark = paintColour("#170f10");
  const paint = (place, output, glow) => {
    // Crimson from the throat along the belly.
    const redLine = -0.055 - kit.smoothStep(0.1, -0.35, place.x) * 0.02 + kit.smoothStep(0.2, 0.42, place.x) * 0.035;
    const ripple = (kit.valueNoise(place.x * 30, place.y * 30, parts.seed) - 0.5) * 0.03;
    output[0] = colours.back[0];
    output[1] = colours.back[1];
    output[2] = colours.back[2];
    mixPaint(output, colours.flank, 1 - kit.smoothStep(0.05, 0.19, place.y - ripple));
    const scale = scaleEdge(place.x + 2, place.y + 2, 0.02);
    mixPaint(output, dark, kit.smoothStep(0.7, 1, scale) * 0.35);
    const darkSpots = scatterSpots(kit, place.x + 5, place.y + 5, 0.05, 0.6, 0.24, parts.seed + 4);
    mixPaint(output, colours.pattern, darkSpots * kit.smoothStep(-0.02, 0.04, place.y) * 0.65);
    const isRed = 1 - kit.smoothStep(redLine - 0.045, redLine + 0.03, place.y + ripple);
    mixPaint(output, colours.belly, isRed);
    // Glittering gold flecks.
    const fleck = scatterSpots(kit, place.x + 9, place.y + 9, 0.021, 0.42, 0.2, parts.seed + 20);
    const isBody = 1 - kit.smoothStep(0.2, 0.23, place.x);
    mixPaint(output, gold, fleck * isBody * (1 - isRed * 0.6));
    // The bone plate over the gills, with the foundry's crossed mark.
    const plateEdge = Math.hypot((place.x - 0.29) * 1.02, place.y * 0.72) - 0.128;
    const isPlate = (1 - kit.smoothStep(-0.004, 0.004, plateEdge)) * (1 - kit.smoothStep(-0.003, 0.003, place.x - 0.272 - Math.pow(place.y - 0.02, 2) * 2.2)) * kit.smoothStep(-0.105, -0.1, place.y);
    mixPaint(output, bone, isPlate);
    const markFirst = (place.x - 0.222) + (place.y - 0.0);
    const markSecond = (place.x - 0.222) - (place.y - 0.0);
    const isMark = Math.max(Math.abs(markFirst), Math.abs(markSecond));
    if (isMark < 0.05) {
      const cross = Math.max(lineAmount(kit, Math.abs(markFirst) - 0.02, 0.013), lineAmount(kit, Math.abs(markSecond) - 0.02, 0.013));
      mixPaint(output, dark, cross * isPlate * 0.85);
    }
    // Hot metal along the back edge of the plate.
    const heat = lineAmount(kit, plateEdge - 0.007, 0.012) * (1 - kit.smoothStep(0.26, 0.3, place.x)) * bandAmount(kit, place.y, -0.12, 0.13, 0.01);
    mixPaint(output, ember, heat);
    mixPaint(glow, ember, heat * 0.9);
    // The mouth: dark inside, curving down at the back.
    const mouth = place.y + 0.066 + Math.pow(0.5 - place.x, 2) * 3.4;
    const isMouth = kit.smoothStep(0.392, 0.402, place.x);
    mixPaint(output, dark, (1 - kit.smoothStep(0.011, 0.014, Math.abs(mouth))) * isMouth);
  };
  const solids = { front: makeSurface(), rear: makeSurface() };
  const toothColour = vertexColour(THREE, "#fff9ea");
  // Triangular teeth in both jaws, set on the skin along the mouth.
  const mouthHeight = (x) => {
    return -0.066 - Math.pow(0.5 - x, 2) * 3.4;
  };
  // The place on the skin at `along` and height `y`, pushed out by `lift`.
  const onFace = (along, y, sign, lift) => {
    const measures = bodyMeasures(kit, spec, along);
    let half = measures.top;
    if (y < measures.level) {
      half = measures.bottom;
    }
    let angle = Math.asin(kit.clamp((y - measures.level) / half, -1, 1));
    if (sign < 0) {
      angle = HALF_TURN - angle;
    }
    return raisedPoint(kit, spec, along, angle, lift);
  };
  // Walks along the lip from the corner of the mouth to the middle of the
  // face, so the teeth can stand at even distances round the front.
  const lip = [];
  let walked = 0;
  for (let step = 0; step <= 60; step += 1) {
    const along = 0.902 + step * 0.0016;
    let point = onFace(along, mouthHeight(along - 0.5), 1, 0);
    const height = mouthHeight(Math.min(point[0], 0.5));
    point = onFace(along, height, 1, 0);
    if (step > 0) {
      const last = lip[lip.length - 1].point;
      walked = walked + Math.hypot(point[0] - last[0], point[1] - last[1], point[2] - last[2]);
    }
    lip.push({ along, height, point, walked });
    if (point[2] < 0.003) {
      break;
    }
  }
  // The lip `distance` from the corner of the mouth, and which way is out.
  const lipAt = (distance) => {
    let index = 1;
    while (index < lip.length - 1 && lip[index].walked < distance) {
      index = index + 1;
    }
    const before = lip[index - 1];
    const after = lip[index];
    const share = kit.clamp((distance - before.walked) / (after.walked - before.walked), 0, 1);
    const wideBefore = lip[Math.max(index - 4, 0)].point;
    const wideAfter = lip[Math.min(index + 3, lip.length - 1)].point;
    const outward = unitLength([wideBefore[2] - wideAfter[2], 0, wideAfter[0] - wideBefore[0]]);
    return { point: between(before.point, after.point, share), outward };
  };
  // One corner of a tooth, `rise` above the lip and `lift` out of the skin.
  const toothCorner = (distance, rise, lift, sign) => {
    const place = lipAt(distance);
    return mirrored([place.point[0] + place.outward[0] * lift, place.point[1] + rise, place.point[2] + place.outward[2] * lift], sign);
  };
  const toothCount = 7;
  const halfTooth = walked / toothCount / 2;
  for (const sign of [1, -1]) {
    for (let index = 0; index < toothCount; index += 1) {
      const upper = (index * 2 + 1) * halfTooth;
      addTriangle(solids.front, toothCorner(upper - halfTooth, 0.012, 0.0015, sign), toothCorner(upper + halfTooth, 0.012, 0.0015, sign),
        toothCorner(upper, -0.008, 0.0045, sign), toothColour);
      const lower = upper + halfTooth;
      if (index < toothCount - 1) {
        addTriangle(solids.front, toothCorner(lower - halfTooth * 0.9, -0.013, 0.002, sign), toothCorner(lower + halfTooth * 0.9, -0.013, 0.002, sign),
          toothCorner(lower, 0.006, 0.004, sign), toothColour);
      }
    }
  }
  const redFin = finPainter(kit, { root: "#b3191f", tip: "#d8322a", ray: "#5e0c12", rays: 12, rayStrength: 0.65, trim: "#1c1416", trimFrom: 0.9 });
  const blackFin = finPainter(kit, { root: "#3a3436", tip: "#5b5454", ray: "#17120f", rays: 12, rayStrength: 0.7, trim: "#d9c89c", trimFrom: 0.92 });
  const tailFin = finPainter(kit, { root: "#4c4343", tip: "#8c7f70", ray: "#241c1c", rays: 12, rayStrength: 0.7, trim: "#141012", trimFrom: 0.72 });
  return {
    paint,
    solids,
    hasGlow: true,
    painters: [redFin, blackFin, tailFin],
    fins: [
      { group: "front", paint: 1, thickness: 0.009, base: ridgeLine(kit, spec, "top", 0.56, 0.34, 0.014), edge: [[0.045, 0.265], [0.02, 0.34], [-0.045, 0.385], [-0.1, 0.36], [-0.14, 0.29], [-0.175, 0.205]] },
      { group: "front", paint: 1, thickness: 0.008, base: ridgeLine(kit, spec, "top", 0.25, 0.2, 0.012), edge: [[-0.255, 0.155], [-0.285, 0.192], [-0.318, 0.19], [-0.322, 0.16], [-0.305, 0.115]] },
      { group: "front", paint: 0, thickness: 0.009, base: ridgeLine(kit, spec, "bottom", 0.42, 0.13, 0.014), edge: [[-0.065, -0.225], [-0.12, -0.3], [-0.175, -0.315], [-0.24, -0.25], [-0.31, -0.18], [-0.365, -0.13], [-0.375, -0.06]] },
      { group: "rear", paint: 2, thickness: 0.01, base: [[-0.46, 0.04], [-0.485, 0.024], [-0.49, 0.01], [-0.485, -0.004], [-0.46, -0.02]], edge: [[-0.5, 0.05], [-0.59, 0.14], [-0.68, 0.2], [-0.655, 0.09], [-0.635, 0.01], [-0.655, -0.07], [-0.68, -0.18], [-0.59, -0.12], [-0.5, -0.03]] },
      { group: "front", paint: 0, thickness: 0.008, isPaired: true, base: [[0.17, -0.115, 0.082], [0.15, -0.15, 0.076]], edge: [[0.14, -0.12, 0.11], [0.06, -0.14, 0.155], [0.015, -0.18, 0.165], [0.045, -0.215, 0.145], [0.12, -0.185, 0.095]] },
      { group: "front", paint: 0, thickness: 0.007, isPaired: true, base: [[0.02, -0.22, 0.03], [-0.04, -0.21, 0.03]], edge: [[0.005, -0.25, 0.045], [-0.03, -0.3, 0.065], [-0.075, -0.315, 0.07], [-0.08, -0.27, 0.055], [-0.06, -0.22, 0.035]] },
    ],
    eye: { along: 0.862, fold: 0.27, radius: 0.032, iris: "#e2342a", ring: "#1a1214", pupilWidth: 0.9, pupilHeight: 0.9, forward: 0.08, isGlowing: true },
    roughness: 0.36, metalness: 0.2, sheen: "#ff9a6a", sheenStrength: 0.4, solidRoughness: 0.4, solidMetalness: 0,
  };
}

/* ------------------------------------------------------------------ */
/* Fighting Lionfish: a red lionfish                                    */
/* Bronze stripes over blue steel, a mane of spines and ember eyes.      */
/* ------------------------------------------------------------------ */

const LIONFISH_SPEC = {
  profile: [[0, 0.03, 0.03, 0.014], [0.12, 0.048, 0.048, 0.026], [0.3, 0.084, 0.09, 0.048], [0.5, 0.122, 0.122, 0.074],
    [0.66, 0.136, 0.13, 0.09], [0.8, 0.122, 0.114, 0.092], [0.9, 0.086, 0.088, 0.078], [0.96, 0.055, 0.062, 0.058], [0.99, 0.03, 0.036, 0.036], [1, 0.006, 0.006, 0.007]],
  level: [[0, 0.008], [0.6, 0], [0.85, -0.01], [1, -0.03]],
  split: 0.28,
};

// The lionfish's paint, mane, whiskers, fins and eyes.
function designLionfish(THREE, kit, parts) {
  const spec = parts.spec;
  const colours = paintTable(parts.recipe.colours);
  const bronzeLight = paintColour("#c0783c");
  const steel = paintColour("#7f98ad");
  const paint = (place, output) => {
    output[0] = colours.belly[0];
    output[1] = colours.belly[1];
    output[2] = colours.belly[2];
    mixPaint(output, colours.flank, kit.smoothStep(-0.9, -0.3, place.fold));
    mixPaint(output, steel, kit.smoothStep(0.3, 1, place.fold) * 0.55);
    // Stripes, broad and thin by turns, that lean along the head.
    const isHead = kit.smoothStep(0.2, 0.4, place.x);
    const lean = place.x + place.y * kit.lerp(0.1, 0.75, isHead) + (kit.valueNoise(place.x * 9, place.y * 16, parts.seed) - 0.5) * 0.03;
    const spacing = 0.072;
    const position = lean / spacing;
    const broad = Math.abs(position - Math.round(position));
    const thin = 0.5 - broad;
    const isBroad = 1 - kit.smoothStep(0.24, 0.29, broad);
    const isThin = 1 - kit.smoothStep(0.055, 0.09, thin);
    mixPaint(output, colours.pattern, isBroad);
    mixPaint(output, bronzeLight, isBroad * (1 - kit.smoothStep(0.05, 0.14, broad)) * 0.75);
    mixPaint(output, colours.pattern, isThin * 0.9);
    const mouth = place.y + 0.055 + (0.5 - place.x) * 0.45;
    mixPaint(output, colours.pattern, lineAmount(kit, mouth, 0.009) * kit.smoothStep(0.41, 0.42, place.x));
  };
  const solids = { front: makeSurface(), rear: makeSurface() };
  const bronze = vertexColour(THREE, "#7c2f18");
  const pale = vertexColour(THREE, "#e9eef2");
  const steelTip = vertexColour(THREE, "#8fb0c9");
  const banded = (count) => {
    return (unit) => {
      if (unit > 0.94) {
        return steelTip;
      }
      if (Math.floor(unit * count) % 2 === 0) {
        return bronze;
      }
      return pale;
    };
  };
  // Thirteen long separate spines along the back.
  const membraneTips = [];
  for (let index = 0; index < 13; index += 1) {
    const unit = index / 12;
    const x = kit.lerp(0.245, -0.135, unit);
    const measures = bodyMeasures(kit, spec, x + 0.5);
    const rootY = measures.level + measures.top;
    const length = 0.2 + Math.sin(Math.pow(unit, 0.75) * HALF_TURN) * 0.125;
    const slant = kit.lerp(0.02, 0.17, unit);
    const depth = Math.sin(index * 2.4) * 0.018;
    const tip = [x - slant - 0.02, rootY + length, depth];
    addTube(solids.front, [[x, rootY - 0.012, 0], [x - slant * 0.45, rootY + length * 0.55, depth * 0.4], tip], [0.0085, 0.0065, 0.001], banded(7), 7, 3);
    membraneTips.push([x - slant * 0.33, rootY + length * 0.38, depth * 0.3]);
    if (index < 12) {
      membraneTips.push([x - slant * 0.22 - 0.016, rootY + length * 0.17, 0]);
    }
  }
  // Fleshy tentacles over the eyes and round the mouth.
  for (const sign of [1, -1]) {
    addTube(solids.front, [mirrored([0.36, 0.078, 0.05], sign), mirrored([0.372, 0.125, 0.066], sign), mirrored([0.352, 0.168, 0.08], sign)], [0.008, 0.0085, 0.002], banded(5), 5, 4);
    addTube(solids.front, [mirrored([0.465, -0.05, 0.034], sign), mirrored([0.488, -0.078, 0.046], sign), mirrored([0.482, -0.108, 0.054], sign)], [0.006, 0.0065, 0.0015], banded(4), 4, 4);
    addTube(solids.front, [mirrored([0.42, -0.086, 0.044], sign), mirrored([0.432, -0.115, 0.054], sign), mirrored([0.42, -0.14, 0.06], sign)], [0.006, 0.006, 0.0015], banded(4), 4, 4);
  }
  // The great fan of each front fin: every other point of its edge is the
  // tip of a free ray, with a notch in between.
  const fanEdge = [];
  const fanBase = [];
  const rayCount = 12;
  for (let index = 0; index <= rayCount * 2; index += 1) {
    const unit = index / (rayCount * 2);
    const turn = kit.lerp(1.22, -1.75, unit);
    let reach = 1;
    if (index % 2 === 1) {
      reach = 0.66;
    }
    const length = (0.3 + Math.sin(unit * HALF_TURN) * 0.07) * reach;
    fanEdge.push([0.1 - Math.cos(turn) * length * 0.86, -0.045 + Math.sin(turn) * length * 0.95, 0.082 + length * 0.5]);
    fanBase.push([0.1 - Math.cos(turn) * 0.022, -0.045 + Math.sin(turn) * 0.034, 0.066]);
  }
  const wash = paintColour("#dfe8ef");
  const steelBlue = paintColour("#6f93b3");
  const bandPaint = paintColour("#8a3a1c");
  const fanPaint = (across, out, output) => {
    output[0] = wash[0];
    output[1] = wash[1];
    output[2] = wash[2];
    mixPaint(output, steelBlue, kit.smoothStep(0.35, 1, out) * 0.8);
    const ray = Math.pow(Math.cos(across * rayCount * HALF_TURN * 2) * 0.5 + 0.5, 2);
    const wave = Math.sin(out * 27 + Math.cos(across * rayCount * HALF_TURN * 2) * 0.8);
    mixPaint(output, bandPaint, kit.smoothStep(-0.05, 0.25, wave) * (0.5 + ray * 0.5) * 0.95);
  };
  const spotted = (across, out, output) => {
    output[0] = 214;
    output[1] = 224;
    output[2] = 230;
    mixPaint(output, steelBlue, out * 0.35);
    const ray = Math.pow(Math.cos(across * 11 * HALF_TURN * 2) * 0.5 + 0.5, 4);
    mixPaint(output, steelBlue, ray * 0.5);
    mixPaint(output, bandPaint, scatterSpots(kit, across * 11 + 0.5, out * 6 + 2, 1, 0.75, 0.33, 12) * kit.smoothStep(0.1, 0.2, out));
  };
  const webbed = finPainter(kit, { root: "#8a3a1c", tip: "#b46a3a", ray: "#e3e9ee", rays: 12, rayStrength: 0.4 });
  return {
    paint,
    solids,
    painters: [fanPaint, spotted, webbed],
    fins: [
      { group: "front", paint: 0, thickness: 0.006, steps: 1, isPaired: true, base: fanBase, edge: fanEdge },
      { group: "front", paint: 2, thickness: 0.004, steps: 1, base: ridgeLine(kit, spec, "top", 0.745, 0.35, 0.014), edge: membraneTips },
      { group: "rear", paint: 1, thickness: 0.007, base: ridgeLine(kit, spec, "top", 0.33, 0.13, 0.012), edge: [[-0.175, 0.095], [-0.2, 0.19], [-0.27, 0.235], [-0.345, 0.225], [-0.39, 0.165], [-0.385, 0.05]] },
      { group: "rear", paint: 1, thickness: 0.007, base: ridgeLine(kit, spec, "bottom", 0.33, 0.13, 0.012), edge: [[-0.175, -0.095], [-0.2, -0.18], [-0.27, -0.225], [-0.345, -0.21], [-0.39, -0.15], [-0.385, -0.036]] },
      { group: "rear", paint: 1, thickness: 0.009, base: [[-0.46, 0.036], [-0.488, 0.022], [-0.49, 0.008], [-0.488, -0.006], [-0.46, -0.022]], edge: [[-0.5, 0.048], [-0.6, 0.115], [-0.7, 0.115], [-0.745, 0.06], [-0.755, 0.008], [-0.745, -0.044], [-0.7, -0.1], [-0.6, -0.1], [-0.5, -0.032]] },
      { group: "front", paint: 0, thickness: 0.007, isPaired: true, base: [[0.09, -0.115, 0.03], [0.03, -0.12, 0.03]], edge: [[0.07, -0.16, 0.05], [0.03, -0.26, 0.08], [-0.035, -0.31, 0.09], [-0.065, -0.24, 0.075], [-0.02, -0.14, 0.04]] },
    ],
    eye: { along: 0.87, fold: 0.4, radius: 0.0265, iris: "#ff8a2a", ring: "#6b2714", pupilWidth: 0.72, pupilHeight: 0.72, forward: 0.1, isGlowing: true },
    roughness: 0.42, metalness: 0.15, sheen: "#a8c8e6", sheenStrength: 0.4, solidRoughness: 0.45, solidMetalness: 0.1,
  };
}

/* ------------------------------------------------------------------ */
/* Centrifugu: a tiger puffer                                           */
/* Flaking teal paint over charred wood, an orange stripe and arc light. */
/* ------------------------------------------------------------------ */

const PUFFER_SPEC = {
  profile: [[0, 0.03, 0.03, 0.022], [0.08, 0.042, 0.042, 0.034], [0.2, 0.074, 0.09, 0.066], [0.36, 0.124, 0.172, 0.124],
    [0.54, 0.158, 0.222, 0.168], [0.7, 0.162, 0.214, 0.178], [0.83, 0.152, 0.17, 0.168], [0.91, 0.128, 0.124, 0.14], [0.96, 0.094, 0.086, 0.104], [0.988, 0.055, 0.052, 0.062], [1, 0.02, 0.02, 0.022]],
  level: [[0, 0.02], [0.5, 0.01], [0.85, 0], [1, -0.01]],
  roundTop: 0.92,
  split: 0.2,
};

// The puffer's paint, beak, prickles, fins and eyes.
function designPuffer(THREE, kit, parts) {
  const spec = parts.spec;
  const colours = paintTable(parts.recipe.colours);
  const teal = paintColour("#2fb3a2");
  const tealPale = paintColour("#8fded0");
  const wood = paintColour("#6b4a32");
  const arc = paintColour("#6fd4ff");
  const black = paintColour("#0b0d12");
  const white = paintColour("#ffffff");
  const spotX = -0.045;
  const spotY = 0.015;
  const paint = (place, output, glow) => {
    output[0] = colours.belly[0];
    output[1] = colours.belly[1];
    output[2] = colours.belly[2];
    const girth = place.fold * 0.26;
    const grain = kit.valueNoise(place.x * 14, girth * 95 + place.side * 6, parts.seed);
    const edgeNoise = (kit.valueNoise(place.x * 26, place.side * 7 + 3, parts.seed + 2) - 0.5) * 0.14;
    const isBack = kit.smoothStep(-0.13, -0.07, place.fold + edgeNoise);
    // A brown wooden band where the dark back meets the white belly.
    mixPaint(output, wood, kit.smoothStep(-0.25, -0.17, place.fold + edgeNoise) * 0.75);
    mixPaint(output, colours.flank, isBack);
    mixPaint(output, colours.back, isBack * kit.smoothStep(0.35, 0.65, grain) * 0.85);
    // Teal paint, whole on the crown and flaking away down the sides.
    const flake = kit.valueNoise(place.x * 30 + place.side * 3, girth * 42, parts.seed + 6) * 0.6 + kit.valueNoise(place.x * 70, girth * 90 + place.side, parts.seed + 7) * 0.4;
    const isTeal = kit.smoothStep(0.5, 0.56, flake * 0.9 + place.fold * 0.42 - 0.09) * isBack;
    mixPaint(output, teal, isTeal);
    mixPaint(output, tealPale, isTeal * scatterSpots(kit, place.x + 5, girth * place.side + 5, 0.042, 0.65, 0.2, parts.seed + 3) * 0.8);
    // The big ringed spot behind the front fin, lit by the coil.
    const distance = Math.hypot(place.x - spotX, place.y - spotY);
    mixPaint(output, white, 1 - kit.smoothStep(0.066, 0.07, distance));
    mixPaint(output, black, 1 - kit.smoothStep(0.046, 0.05, distance));
    const ringLight = bandAmount(kit, distance, 0.052, 0.06, 0.004);
    mixPaint(output, arc, ringLight);
    mixPaint(glow, arc, ringLight);
    // Arc light jumping out of the ring.
    const turn = Math.atan2(place.y - spotY, place.x - spotX);
    if (distance > 0.055 && distance < 0.125) {
      const jag = (kit.valueNoise(distance * 95, Math.round(turn / (HALF_TURN / 3)) * 7 + 3, 5) - 0.5) * 0.55;
      const branch = turn / (HALF_TURN / 3) + jag;
      const bolt = lineAmount(kit, (branch - Math.round(branch)) * distance, 0.0055) * (1 - kit.smoothStep(0.105, 0.125, distance));
      mixPaint(output, arc, bolt * isBack);
      mixPaint(glow, arc, bolt * isBack);
    }
    // The row of small lit windows along the back of the flank.
    const window = (place.x + 0.165) / -0.046;
    const windowIndex = kit.clamp(Math.round(window), 0, 4);
    const windowX = -0.165 - windowIndex * 0.046;
    const windowY = kit.lerp(0.035, 0.024, windowIndex / 4);
    const isFrame = bandAmount(kit, Math.abs(place.x - windowX + (place.y - windowY) * 0.25), -1, 0.0165, 0.001) * bandAmount(kit, Math.abs(place.y - windowY), -1, 0.0165, 0.001);
    const isLit = bandAmount(kit, Math.abs(place.x - windowX + (place.y - windowY) * 0.25), -1, 0.0105, 0.001) * bandAmount(kit, Math.abs(place.y - windowY), -1, 0.0105, 0.001);
    mixPaint(output, black, isFrame);
    mixPaint(output, arc, isLit * 0.95);
    mixPaint(glow, arc, isLit * 0.8);
  };
  const solids = { front: makeSurface(), rear: makeSurface() };
  const beak = vertexColour(THREE, "#fdf8ea");
  const beakShade = vertexColour(THREE, "#cbbd9c");
  const lipDark = vertexColour(THREE, "#33231c");
  // The beak: an upper and a lower tooth plate, each split down the middle.
  addBall(solids.front, [0.48, -0.01, 0], [0.03, 0.042, 0.052], () => {
    return lipDark;
  }, 6, 12);
  for (const height of [1, -1]) {
    addBall(solids.front, [0.494, -0.01 + height * 0.0165, 0], [0.03, 0.0155, 0.037], (up) => {
      return between(beakShade, beak, kit.clamp(up * height * -0.5 + 0.6, 0, 1));
    }, 6, 14);
    addTube(solids.front, [[0.52, -0.01 + height * 0.005, 0], [0.5245, -0.01 + height * 0.0165, 0], [0.518, -0.01 + height * 0.028, 0]], [0.002, 0.002], () => {
      return lipDark;
    }, 4, 4);
  }
  // Prickles all over the white belly.
  const prickle = vertexColour(THREE, "#f4f2ea");
  const prickleTip = vertexColour(THREE, "#b9ad95");
  for (let row = 0; row < 7; row += 1) {
    for (let column = 0; column < 9; column += 1) {
      const along = 0.33 + column * 0.062 + (row % 2) * 0.031;
      const angle = -QUARTER_TURN + (row - 3) * 0.36;
      if (along > 0.86) {
        continue;
      }
      const tip = raisedPoint(kit, spec, along - 0.012, angle, 0.022);
      const corners = [];
      for (let corner = 0; corner < 3; corner += 1) {
        const turn = (corner / 3) * HALF_TURN * 2;
        corners.push(raisedPoint(kit, spec, along + Math.cos(turn) * 0.0065, angle + Math.sin(turn) * 0.032, -0.001));
      }
      for (let corner = 0; corner < 3; corner += 1) {
        const start = addVertex(solids.front, corners[(corner + 1) % 3], NO_UV, prickle);
        addVertex(solids.front, corners[corner], NO_UV, prickle);
        addVertex(solids.front, tip, NO_UV, prickleTip);
        solids.front.indices.push(start, start + 1, start + 2);
      }
    }
  }
  const woodFin = finPainter(kit, { root: "#4a3324", tip: "#8a5c3a", ray: "#2a1c14", rays: 9, rayStrength: 0.6, trim: "#2fb3a2", trimFrom: 0.88 });
  const paleFin = finPainter(kit, { root: "#e9e4d6", tip: "#fbf8ef", ray: "#b9ad95", rays: 8, rayStrength: 0.5 });
  const orange = paintColour("#e0561c");
  const tailBase = finPainter(kit, { root: "#3a2a20", tip: "#6b4a32", ray: "#241811", rays: 9, rayStrength: 0.6, trim: "#2fb3a2", trimFrom: 0.9 });
  const tailPaint = (across, out, output) => {
    tailBase(across, out, output);
    mixPaint(output, orange, bandAmount(kit, out + across * 0.25, 0.55, 0.72, 0.015));
    mixPaint(output, orange, bandAmount(kit, out + across * 0.25, 0.77, 0.82, 0.015));
  };
  return {
    paint,
    solids,
    hasGlow: true,
    painters: [woodFin, paleFin, tailPaint],
    fins: [
      { group: "front", paint: 0, thickness: 0.012, base: ridgeLine(kit, spec, "top", 0.32, 0.22, 0.014), edge: [[-0.175, 0.125], [-0.2, 0.2], [-0.25, 0.232], [-0.3, 0.215], [-0.31, 0.16], [-0.285, 0.1]] },
      { group: "front", paint: 1, thickness: 0.011, base: ridgeLine(kit, spec, "bottom", 0.3, 0.21, 0.014), edge: [[-0.195, -0.12], [-0.22, -0.185], [-0.27, -0.21], [-0.315, -0.185], [-0.315, -0.125], [-0.295, -0.07]] },
      { group: "rear", paint: 2, thickness: 0.013, base: [[-0.47, 0.042], [-0.49, 0.03], [-0.49, 0.01], [-0.47, -0.002]], edge: [[-0.51, 0.052], [-0.6, 0.098], [-0.695, 0.125], [-0.71, 0.075], [-0.715, 0.02], [-0.71, -0.035], [-0.695, -0.085], [-0.6, -0.058], [-0.51, -0.012]] },
      { group: "front", paint: 0, thickness: 0.011, isPaired: true, base: [[0.225, 0.04, 0.16], [0.215, -0.035, 0.163]],
        edge: [[0.215, 0.06, 0.185], [0.17, 0.07, 0.23], [0.138, 0.04, 0.255], [0.13, -0.01, 0.262], [0.15, -0.05, 0.248], [0.2, -0.05, 0.19]] },
    ],
    eye: { along: 0.845, fold: 0.52, radius: 0.036, iris: "#e8a24a", ring: "#10312e", pupilWidth: 1.0, pupilHeight: 0.85, forward: 0.16, bulge: 0.5 },
    roughness: 0.45, metalness: 0.05, sheen: "#7fe6ff", sheenStrength: 0.4, solidRoughness: 0.4, solidMetalness: 0,
  };
}

/* ------------------------------------------------------------------ */
/* Putting a fish together                                              */
/* ------------------------------------------------------------------ */

// `value`, or `fallback` when the fish's design leaves it out.
function settingOr(value, fallback) {
  if (value === undefined) {
    return fallback;
  }
  return value;
}

// Builds one of these fish. `design` is its design function above: it
// returns the paint, the fins, the solid and glowing parts and the eye.
function buildArmouredFish(THREE, kit, parts, design) {
  const plan = design(THREE, kit, parts);
  const hasGlow = plan.hasGlow === true;
  const pictures = paintSkin(THREE, kit, parts.spec, plan.paint, hasGlow);
  const bodyMaterial = new THREE.MeshStandardMaterial({
    map: pictures.skin, roughness: settingOr(plan.roughness, 0.45), metalness: settingOr(plan.metalness, 0.05),
  });
  if (pictures.glowMap !== null) {
    const glowMap = pictures.glowMap;
    bodyMaterial.emissive = new THREE.Color("#ffffff");
    bodyMaterial.emissiveIntensity = 1.1;
    bodyMaterial.emissiveMap = glowMap;
    // The model's dispose() frees `map` by itself but not this one.
    bodyMaterial.addEventListener("dispose", () => {
      glowMap.dispose();
    });
  }
  if (plan.sheen !== undefined) {
    addSheen(THREE, bodyMaterial, plan.sheen, plan.sheenStrength);
  }
  const splitX = buildBody(THREE, kit, parts.spec, parts.groups, bodyMaterial);

  const finMaterial = new THREE.MeshStandardMaterial({ map: paintFins(THREE, plan.painters), roughness: 0.55, metalness: 0, side: THREE.DoubleSide });
  const solidMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: settingOr(plan.solidRoughness, 0.5), metalness: settingOr(plan.solidMetalness, 0), side: THREE.DoubleSide,
  });
  const glowMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
  for (const name of ["front", "rear"]) {
    const finSurface = makeSurface();
    for (const fin of plan.fins) {
      if (fin.group === name) {
        addFin(finSurface, fin, plan.painters.length);
      }
    }
    const meshes = [finishSurface(THREE, finSurface, finMaterial)];
    if (plan.solids !== undefined) {
      meshes.push(finishSurface(THREE, plan.solids[name], solidMaterial));
    }
    if (plan.glows !== undefined) {
      meshes.push(finishSurface(THREE, plan.glows[name], glowMaterial));
    }
    for (const mesh of meshes) {
      if (mesh !== null) {
        if (name === "rear") {
          mesh.position.x = -splitX;
        }
        parts.groups[name].add(mesh);
      }
    }
  }
  const eyeSurface = makeSurface();
  addEyes(THREE, kit, parts.spec, eyeSurface, plan.eye);
  let eyeMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18, metalness: 0 });
  if (plan.eye.isGlowing === true) {
    eyeMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
  }
  parts.groups.front.add(finishSurface(THREE, eyeSurface, eyeMaterial));
}

// The family entry for one shape table and one design function. `restHeight`
// is how high its middle lies on the bank: a stout fish needs more than most.
function armouredFamily(spec, design, restHeight) {
  return {
    spec,
    restHeight,
    build(THREE, kit, parts) {
      buildArmouredFish(THREE, kit, parts, design);
    },
  };
}

export const families = {
  "armoured-catshark": armouredFamily(CATSHARK_SPEC, designCatshark),
  "armoured-horn-shark": armouredFamily(HORN_SHARK_SPEC, designHornShark, 0.1),
  "armoured-sturgeon": armouredFamily(STURGEON_SPEC, designSturgeon),
  "armoured-coelacanth": armouredFamily(COELACANTH_SPEC, designCoelacanth, 0.09),
  "armoured-spadefish": armouredFamily(SPADEFISH_SPEC, designSpadefish, 0.09),
  "armoured-piranha": armouredFamily(PIRANHA_SPEC, designPiranha, 0.09),
  "armoured-lionfish": armouredFamily(LIONFISH_SPEC, designLionfish, 0.1),
  "armoured-puffer": armouredFamily(PUFFER_SPEC, designPuffer, 0.13),
};

// The main colours of each fish. Its patterns are painted by its design
// function above, so the list of table patterns stays empty.
export const recipes = {
  "fussed-shark-mk-21": {
    family: "armoured-catshark", rarity: "uncommon", patterns: [],
    colours: { back: "#7d7352", flank: "#a4987a", belly: "#ece6d2", fin: "#8f8767", pattern: "#37291a", eye: "#c9c06a" },
  },
  "gjallarhorn-shark": {
    family: "armoured-horn-shark", rarity: "legendary", patterns: [],
    colours: { back: "#e9e4d8", flank: "#f4f1e8", belly: "#fffdf6", fin: "#efeadd", pattern: "#26231f", eye: "#e2b54a" },
  },
  "sturmgeon": {
    family: "armoured-sturgeon", rarity: "legendary", patterns: [],
    colours: { back: "#153a7e", flank: "#2a62b8", belly: "#f4f6f8", fin: "#2458a8", pattern: "#d08a52", eye: "#e8c27a" },
  },
  "the-wardcliff-coelacanth": {
    family: "armoured-coelacanth", rarity: "exotic", patterns: [],
    colours: { back: "#1d3558", flank: "#33567f", belly: "#5f7c9a", fin: "#2f5078", pattern: "#e4eaee", eye: "#a9f5b8" },
  },
  "ace-of-spadefish": {
    family: "armoured-spadefish", rarity: "legendary", patterns: [],
    colours: { back: "#c3ccd4", flank: "#e2e7ea", belly: "#fbfbf8", fin: "#15151d", pattern: "#12121a", eye: "#c9d3da" },
  },
  "piranha-s-vow": {
    family: "armoured-piranha", rarity: "legendary", patterns: [],
    colours: { back: "#2c2829", flank: "#a39b8c", belly: "#cf2420", fin: "#b3191f", pattern: "#1c1718", eye: "#e2342a" },
  },
  "fighting-lionfish": {
    family: "armoured-lionfish", rarity: "legendary", patterns: [],
    colours: { back: "#8fa6b8", flank: "#dfe7ed", belly: "#f4f6f7", fin: "#6f93b3", pattern: "#7c2f18", eye: "#ff8a2a" },
  },
  "centrifugu": {
    family: "armoured-puffer", rarity: "legendary", patterns: [],
    colours: { back: "#15181c", flank: "#33383b", belly: "#f7f6f1", fin: "#4a3324", pattern: "#6fd4ff", eye: "#e8a24a" },
  },
};
