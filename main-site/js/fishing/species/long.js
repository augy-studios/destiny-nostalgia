// Fishing: our own long fish. Two eels, a loach, a burbot, an oarfish, a pike,
// a remora and a bullhead, each wearing something of the Destiny 2 weapon it
// is named after.
//
// These are built by hand (see build() in species/index.js) instead of from
// the fin table, because a long fish needs a curved spine. Every body is a
// loft along that curve, with a skin painted at a higher resolution; fins are
// thin sheets with rays; small solid things (eyes, teeth, whiskers) share one
// mesh, and so do the glowing ones. So a whole fish is only four or five meshes.
//
// Along a body, 0 is the tail and 1 the nose. Round a body, angles are in
// degrees on each flank: -90 is the belly, 0 the middle of the side and 90
// the back.

/* ------------------------------------------------------------------ */
/* Body: a curved spine with a size table                               */
/* ------------------------------------------------------------------ */

const HALF_CIRCLE = Math.PI;
const DEGREE = Math.PI / 180;

// A body to loft: `points` is the spine from tail to nose as [x, y] or
// [x, y, z], and a `profile` row is [along, top, bottom, halfWidth, squareness]
// (squareness 1 is round, below 1 is boxy). The two ends are rounded off over
// `noseRound` and `tailRound` of the length. A spine that leaves the x-y plane
// needs an `upward` direction it never points along.
function makeBody(THREE, kit, options) {
  const vectors = [];
  for (const point of options.points) {
    let depth = 0;
    if (point.length > 2) {
      depth = point[2];
    }
    vectors.push(new THREE.Vector3(point[0], point[1], depth));
  }
  const curve = new THREE.CatmullRomCurve3(vectors, false, "centripetal");
  curve.arcLengthDivisions = 120;
  let upward = null;
  if (options.upward !== undefined) {
    upward = new THREE.Vector3(options.upward[0], options.upward[1], options.upward[2]);
  }
  return {
    THREE,
    kit,
    curve,
    profile: options.profile,
    noseRound: options.noseRound,
    tailRound: options.tailRound,
    upward,
  };
}

// The place on the spine at `along`, with the directions forward, up and side
// (side is the +z flank).
function frameAt(body, along) {
  const THREE = body.THREE;
  const unit = body.kit.clamp(along, 0, 1);
  const centre = body.curve.getPointAt(unit);
  const forward = body.curve.getTangentAt(unit).normalize();
  // A flat spine always has its side along z, however far it curls round.
  const side = new THREE.Vector3(0, 0, 1);
  if (body.upward !== null) {
    side.crossVectors(forward, body.upward).normalize();
  }
  const up = new THREE.Vector3().crossVectors(side, forward).normalize();
  return { centre, forward, up, side };
}

// The size of the body at `along`: { top, bottom, halfWidth, squareness }.
function sizeAt(body, along) {
  const unit = body.kit.clamp(along, 0, 1);
  const values = body.kit.sampleRows(body.profile, unit);
  let rounding = 1;
  if (unit > 1 - body.noseRound) {
    const reach = (unit - (1 - body.noseRound)) / body.noseRound;
    rounding = Math.sqrt(Math.max(1 - reach * reach, 0));
  }
  if (unit < body.tailRound) {
    const reach = (body.tailRound - unit) / body.tailRound;
    rounding = Math.sqrt(Math.max(1 - reach * reach, 0));
  }
  let squareness = 1;
  if (values.length > 3) {
    squareness = values[3];
  }
  return { top: values[0] * rounding, bottom: values[1] * rounding, halfWidth: values[2] * rounding, squareness };
}

// A point on the skin at `along` and `radians` round the body (-90 degrees is
// the belly, 0 the +z flank, 90 degrees the back). `depth` 1 is the surface
// and smaller numbers are inside the body.
function ringPoint(frame, size, radians, depth) {
  const sine = Math.sin(radians);
  const cosine = Math.cos(radians);
  let height = size.bottom;
  if (sine >= 0) {
    height = size.top;
  }
  const upAmount = Math.sign(sine) * Math.pow(Math.abs(sine), size.squareness) * height * depth;
  const sideAmount = Math.sign(cosine) * Math.pow(Math.abs(cosine), size.squareness) * size.halfWidth * depth;
  return frame.centre.clone().addScaledVector(frame.up, upAmount).addScaledVector(frame.side, sideAmount);
}

// A point on the skin of one flank (`sign` 1 is +z, -1 is -z).
function skinPoint(body, along, degrees, sign, depth) {
  let radians = degrees * DEGREE;
  if (sign < 0) {
    radians = HALF_CIRCLE - radians;
  }
  return ringPoint(frameAt(body, along), sizeAt(body, along), radians, depth);
}

// The direction the skin faces at a place on one flank.
function skinDirection(body, along, degrees, sign) {
  const here = skinPoint(body, along, degrees, sign, 1);
  const forward = skinPoint(body, along + 0.004, degrees, sign, 1).sub(skinPoint(body, along - 0.004, degrees, sign, 1));
  const around = skinPoint(body, along, degrees + 4, sign, 1).sub(skinPoint(body, along, degrees - 4, sign, 1));
  const direction = forward.cross(around).normalize();
  const outward = here.sub(frameAt(body, along).centre);
  if (direction.dot(outward) < 0) {
    direction.negate();
  }
  return direction;
}

// Where along the body the rings of a loft go: evenly spread, with a few more
// close together on the rounded nose, and one exactly at `headFrom`.
function loftStations(body, stationCount, headFrom) {
  const stations = [];
  const noseStart = 1 - body.noseRound;
  if (body.tailRound > 0) {
    stations.push(0, body.tailRound * 0.35);
  }
  for (let index = 0; index <= stationCount; index += 1) {
    const along = body.kit.lerp(body.tailRound, noseStart, index / stationCount);
    if (index > 0 && stations[stations.length - 1] < headFrom && along > headFrom) {
      stations.push(headFrom);
    }
    stations.push(along);
  }
  for (const step of [0.38, 0.68, 0.88, 0.975, 1]) {
    stations.push(noseStart + body.noseRound * step);
  }
  return stations;
}

// Lofts a body. Returns { positions, normals, uvs, indices, alongs, angles }.
// The skin runs from the belly (v 0) up the +z flank (0.25), over the back
// (0.5) and down the other flank, so the seam is hidden under the fish.
function loftBody(body, stationCount, ringCount, headFrom, unwrap) {
  const THREE = body.THREE;
  const stations = loftStations(body, stationCount, headFrom);
  const rowLength = ringCount + 1;
  const positions = [];
  const uvs = [];
  const indices = [];
  const alongs = [];
  const angles = [];
  for (const along of stations) {
    const frame = frameAt(body, along);
    const size = sizeAt(body, along);
    for (let ring = 0; ring <= ringCount; ring += 1) {
      const radians = -HALF_CIRCLE / 2 + (ring / ringCount) * HALF_CIRCLE * 2;
      const point = ringPoint(frame, size, radians, 1);
      positions.push(point.x, point.y, point.z);
      uvs.push(unwrap(along), ring / ringCount);
      alongs.push(along);
      angles.push(radians);
    }
  }
  for (let station = 0; station < stations.length - 1; station += 1) {
    for (let ring = 0; ring < ringCount; ring += 1) {
      const first = station * rowLength + ring;
      const ahead = first + rowLength;
      indices.push(first, ahead, first + 1, first + 1, ahead, ahead + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const normalAttribute = geometry.getAttribute("normal");
  for (let station = 0; station < stations.length; station += 1) {
    const first = station * rowLength;
    const last = first + ringCount;
    const joined = new THREE.Vector3(
      normalAttribute.getX(first) + normalAttribute.getX(last),
      normalAttribute.getY(first) + normalAttribute.getY(last),
      normalAttribute.getZ(first) + normalAttribute.getZ(last),
    ).normalize();
    normalAttribute.setXYZ(first, joined.x, joined.y, joined.z);
    normalAttribute.setXYZ(last, joined.x, joined.y, joined.z);
  }
  const normals = Array.from(normalAttribute.array);
  geometry.dispose();
  return { positions, normals, uvs, indices, alongs, angles };
}

/* ------------------------------------------------------------------ */
/* Skin: a painted canvas, with a second one for what glows             */
/* ------------------------------------------------------------------ */

const SKIN_WIDTH = 512;
const SKIN_HEIGHT = 128;
const HEAD_SHARE = 0.36;

// How the skin is laid out along the fish: the head gets a bigger share of
// the canvas than of the body, because the eye, mouth and gill are small.
function makeUnwrap(headFrom) {
  return function unwrapAlong(along) {
    if (along < headFrom) {
      return (along / headFrom) * (1 - HEAD_SHARE);
    }
    return 1 - HEAD_SHARE + ((along - headFrom) / (1 - headFrom)) * HEAD_SHARE;
  };
}

// The other way round: from a place on the canvas (0 to 1) to along the fish.
function makeRewrap(headFrom) {
  return function rewrapAlong(across) {
    if (across < 1 - HEAD_SHARE) {
      return (across / (1 - HEAD_SHARE)) * headFrom;
    }
    return headFrom + ((across - (1 - HEAD_SHARE)) / HEAD_SHARE) * (1 - headFrom);
  };
}

// A blank canvas of the skin's size, with its drawing context.
function makeSkinCanvas() {
  const canvas = document.createElement("canvas");
  canvas.width = SKIN_WIDTH;
  canvas.height = SKIN_HEIGHT;
  return { canvas, context: canvas.getContext("2d") };
}

// Paints a skin. First every pixel gets the recipe's colours and patterns,
// then `detailAt(place, output)` may change it (place is { along, vertical,
// degrees, sign }; it returns how strongly the pixel glows, 0 to 1), and last
// `drawDetails(pen)` draws clean lines and shapes on top. Returns
// { map, glowMap }; glowMap is null when the fish has no `glow` colour.
function paintSkin(THREE, kit, parts, options) {
  const recipe = parts.recipe;
  const colourCanvas = makeSkinCanvas();
  const glowCanvas = makeSkinCanvas();
  const image = colourCanvas.context.createImageData(SKIN_WIDTH, SKIN_HEIGHT);
  const glowImage = glowCanvas.context.createImageData(SKIN_WIDTH, SKIN_HEIGHT);
  const rewrap = makeRewrap(options.headFrom);
  const hasGlow = recipe.glow !== undefined;
  const glowColour = new THREE.Color("#000000");
  if (hasGlow) {
    glowColour.set(recipe.glow);
  }
  const glowOutput = { r: 0, g: 0, b: 0 };
  glowColour.getRGB(glowOutput, THREE.SRGBColorSpace);
  const scratch = new THREE.Color();
  const output = { r: 0, g: 0, b: 0 };
  for (let row = 0; row < SKIN_HEIGHT; row += 1) {
    const turn = 1 - (row + 0.5) / SKIN_HEIGHT;
    let sign = 1;
    let degrees = turn * 360 - 90;
    if (turn > 0.5) {
      sign = -1;
      degrees = (1 - turn) * 360 - 90;
    }
    const vertical = Math.sin(degrees * DEGREE);
    for (let column = 0; column < SKIN_WIDTH; column += 1) {
      const along = rewrap((column + 0.5) / SKIN_WIDTH);
      kit.bodyColour(recipe, parts.palette, along, vertical, sign, parts.seed, scratch);
      let glow = 0;
      if (options.detailAt !== undefined) {
        glow = options.detailAt({ along, vertical, degrees, sign }, scratch);
      }
      scratch.getRGB(output, THREE.SRGBColorSpace);
      const base = (row * SKIN_WIDTH + column) * 4;
      image.data[base] = Math.round(kit.clamp(output.r, 0, 1) * 255);
      image.data[base + 1] = Math.round(kit.clamp(output.g, 0, 1) * 255);
      image.data[base + 2] = Math.round(kit.clamp(output.b, 0, 1) * 255);
      image.data[base + 3] = 255;
      glowImage.data[base] = Math.round(glowOutput.r * glow * 255);
      glowImage.data[base + 1] = Math.round(glowOutput.g * glow * 255);
      glowImage.data[base + 2] = Math.round(glowOutput.b * glow * 255);
      glowImage.data[base + 3] = 255;
    }
  }
  colourCanvas.context.putImageData(image, 0, 0);
  glowCanvas.context.putImageData(glowImage, 0, 0);
  options.drawDetails(makePen(colourCanvas.context, glowCanvas.context, makeUnwrap(options.headFrom)));
  let glowMap = null;
  if (hasGlow) {
    glowMap = makeSkinTexture(THREE, glowCanvas.canvas);
  }
  return { map: makeSkinTexture(THREE, colourCanvas.canvas), glowMap };
}

// Turns a painted canvas into a texture.
function makeSkinTexture(THREE, canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// The pen for drawDetails: line() and shape() take points as [along, degrees]
// and draw them on both flanks. A line's width is in canvas pixels (about 1 to
// 400 of the body length). With `glow` the same is drawn on the glowing
// canvas in that colour; anything else drawn over a glow puts it out.
function makePen(colourContext, glowContext, unwrap) {
  // Traces the points on one flank as the context's current path.
  function trace(context, points, sign) {
    context.beginPath();
    points.forEach((point, index) => {
      let turn = (point[1] + 90) / 360;
      if (sign < 0) {
        turn = 1 - turn;
      }
      const across = unwrap(point[0]) * SKIN_WIDTH;
      const down = (1 - turn) * SKIN_HEIGHT;
      if (index === 0) {
        context.moveTo(across, down);
      } else {
        context.lineTo(across, down);
      }
    });
  }

  // Runs `draw(context, colour)` for both canvases and both flanks.
  function onBothSides(points, colour, glow, draw) {
    let glowColour = "#000000";
    if (glow !== undefined) {
      glowColour = glow;
    }
    for (const sign of [1, -1]) {
      trace(colourContext, points, sign);
      draw(colourContext, colour);
      trace(glowContext, points, sign);
      draw(glowContext, glowColour);
    }
  }

  return {
    line(points, width, colour, glow) {
      onBothSides(points, colour, glow, (context, chosenColour) => {
        context.strokeStyle = chosenColour;
        context.lineWidth = width;
        context.lineCap = "round";
        context.lineJoin = "round";
        context.stroke();
      });
    },
    shape(points, colour, glow) {
      onBothSides(points, colour, glow, (context, chosenColour) => {
        context.closePath();
        context.fillStyle = chosenColour;
        context.fill();
      });
    },
  };
}

// The points of a ring drawn round [along, degrees]; `alongRadius` and
// `degreesRadius` are its two half-sizes, and `corners` 4 gives a diamond.
function ringOutline(along, degrees, alongRadius, degreesRadius, corners) {
  const points = [];
  for (let corner = 0; corner <= corners; corner += 1) {
    const angle = (corner / corners) * HALF_CIRCLE * 2;
    points.push([along + Math.cos(angle) * alongRadius, degrees + Math.sin(angle) * degreesRadius]);
  }
  return points;
}

// Draws a gill cover's back edge: a dark curve with a light one ahead of it.
// `reach` is how far the curve bows back, `low` and `high` are its ends in degrees.
function drawGill(pen, along, reach, low, high, darkColour, lightColour) {
  const dark = [];
  const light = [];
  for (let step = 0; step <= 10; step += 1) {
    const unit = step / 10;
    const bow = Math.sin(unit * HALF_CIRCLE) * reach;
    const degrees = low + (high - low) * unit;
    dark.push([along - bow, degrees]);
    light.push([along - bow + 0.006, degrees]);
  }
  pen.line(light, 1.6, lightColour);
  pen.line(dark, 2.2, darkColour);
}

/* ------------------------------------------------------------------ */
/* Pieces: fins, whiskers, eyes and teeth, gathered into shared meshes  */
/* ------------------------------------------------------------------ */

// An empty bucket. Everything put in one bucket becomes one mesh.
function makeBucket() {
  return { positions: [], normals: [], colours: [], indices: [] };
}

// Adds a piece ({ positions, normals, indices }) to a bucket; colourAt(index,
// output) gives the colour of each of its corners.
function addPiece(THREE, bucket, piece, colourAt) {
  const offset = bucket.positions.length / 3;
  const scratch = new THREE.Color();
  for (let index = 0; index < piece.positions.length / 3; index += 1) {
    const base = index * 3;
    bucket.positions.push(piece.positions[base], piece.positions[base + 1], piece.positions[base + 2]);
    bucket.normals.push(piece.normals[base], piece.normals[base + 1], piece.normals[base + 2]);
    colourAt(index, scratch);
    bucket.colours.push(scratch.r, scratch.g, scratch.b);
  }
  for (const index of piece.indices) {
    bucket.indices.push(index + offset);
  }
}

// Adds a thin sheet: a grid of `columns` by the rows in `outs` (0 at the root
// of a fin, 1 at its edge). pointAt(unit, out, column) gives each corner and
// colourAt(unit, out, column, output) its colour.
function addSheet(THREE, bucket, columns, outs, pointAt, colourAt) {
  const positions = [];
  const indices = [];
  const places = [];
  const rowLength = outs.length;
  for (let column = 0; column <= columns; column += 1) {
    for (const out of outs) {
      const unit = column / columns;
      const point = pointAt(unit, out, column);
      positions.push(point.x, point.y, point.z);
      places.push({ unit, out, column });
    }
  }
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rowLength - 1; row += 1) {
      const first = column * rowLength + row;
      const ahead = first + rowLength;
      indices.push(first, ahead, first + 1, first + 1, ahead, ahead + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const normals = Array.from(geometry.getAttribute("normal").array);
  geometry.dispose();
  addPiece(THREE, bucket, { positions, normals, indices }, (index, output) => {
    const place = places[index];
    colourAt(place.unit, place.out, place.column, output);
  });
}

// The usual colouring of a fin: `base` at the root, `tip` at the edge, darker
// between the rays, and an optional `edge` colour for the outermost rim.
function makeFinColour(THREE, options) {
  const base = new THREE.Color(options.base);
  const tip = new THREE.Color(options.tip);
  let edge = null;
  if (options.edge !== undefined) {
    edge = new THREE.Color(options.edge);
  }
  let shade = 0.78;
  if (options.shade !== undefined) {
    shade = options.shade;
  }
  return function finColour(unit, out, column, output) {
    output.copy(base);
    output.lerp(tip, out);
    if (column % 2 === 1) {
      output.multiplyScalar(shade);
    }
    if (edge !== null && out > 0.9) {
      output.copy(edge);
    }
  };
}

const FIN_ROWS = [0, 0.45, 0.85, 1];

// A fin along the back ("top") or belly ("bottom") from `from` to `to`.
// `shape` rows are [unit, height factor], unit 0 at the tail end. `lean` pulls
// the edge toward the tail, `wave` ripples it sideways over `waves` ripples.
function addRidgeFin(body, bucket, options) {
  let direction = 1;
  let degrees = 90;
  if (options.side === "bottom") {
    direction = -1;
    degrees = -90;
  }
  // One corner of the fin.
  function pointAt(unit, out, column) {
    const along = body.kit.lerp(options.from, options.to, unit);
    const frame = frameAt(body, along);
    let height = options.height * body.kit.sampleRows(options.shape, unit)[0];
    if (column % 2 === 1) {
      height = height * 0.94;
    }
    const point = ringPoint(frame, sizeAt(body, along), degrees * DEGREE, 0.86);
    point.addScaledVector(frame.up, direction * height * out);
    point.addScaledVector(frame.forward, -options.lean * height * out);
    point.addScaledVector(frame.side, Math.sin(unit * options.waves * HALF_CIRCLE * 2) * options.wave * out);
    return point;
  }
  addSheet(body.THREE, bucket, options.columns, FIN_ROWS, pointAt, options.colourAt);
}

// A fan-shaped fin (a tail, or a paired fin). It grows from `origin` in the
// direction `outward`, spreading over the direction `across`. `lengths` rows
// are [unit, length], unit 0 at the -across end; `spread` is half the opening
// angle in radians, `root` half the width of its base and `cup` bends the
// middle out of its plane.
function addFanFin(THREE, kit, bucket, options) {
  const outward = options.outward.clone().normalize();
  const facing = new THREE.Vector3().crossVectors(outward, options.across).normalize();
  const across = new THREE.Vector3().crossVectors(facing, outward).normalize();
  // One corner of the fan.
  function pointAt(unit, out, column) {
    const signed = unit * 2 - 1;
    let length = kit.sampleRows(options.lengths, unit)[0];
    if (column % 2 === 1) {
      length = length * 0.965;
    }
    const angle = signed * options.spread;
    const point = options.origin.clone();
    point.addScaledVector(across, signed * options.root + Math.sin(angle) * length * out);
    point.addScaledVector(outward, Math.cos(angle) * length * out);
    point.addScaledVector(facing, (1 - signed * signed) * options.cup * out);
    return point;
  }
  addSheet(THREE, bucket, options.columns, FIN_ROWS, pointAt, options.colourAt);
}

// The tail fin at the end of a body.
function addTailFin(body, bucket, options) {
  const frame = frameAt(body, 0);
  const size = sizeAt(body, body.tailRound);
  const start = frameAt(body, options.start);
  addFanFin(body.THREE, body.kit, bucket, {
    origin: start.centre,
    outward: frame.forward.clone().negate(),
    across: frame.up,
    lengths: options.lengths,
    spread: options.spread,
    root: size.top * 0.8,
    cup: options.cup,
    columns: options.columns,
    colourAt: options.colourAt,
  });
}

// A pair of fins on the two flanks. `outward` is [back, up, out] for the +z
// side, and `across` the direction the fin spreads over, in the same terms.
function addPairedFins(body, bucket, options) {
  const THREE = body.THREE;
  const frame = frameAt(body, options.along);
  for (const sign of [1, -1]) {
    // Turns [back, up, out] into a direction in the model.
    const toDirection = (amounts) => {
      return new THREE.Vector3().addScaledVector(frame.forward, -amounts[0]).addScaledVector(frame.up, amounts[1]).addScaledVector(frame.side, amounts[2] * sign);
    };
    addFanFin(THREE, body.kit, bucket, {
      origin: skinPoint(body, options.along, options.degrees, sign, 0.93),
      outward: toDirection(options.outward),
      across: toDirection(options.across),
      lengths: options.lengths,
      spread: options.spread,
      root: options.root,
      cup: options.cup * sign,
      columns: options.columns,
      colourAt: options.colourAt,
    });
  }
}

// A tapering tube (a whisker, a spine, a fin ray) through `points`, `thick`
// at its start and `thin` at its end, blending from `base` to `tip` colour.
function addTube(THREE, kit, bucket, options) {
  const body = makeBody(THREE, kit, {
    points: options.points,
    profile: [[0, options.thick, options.thick, options.thick], [1, options.thin, options.thin, options.thin]],
    noseRound: 0.02,
    tailRound: 0,
    upward: [0.31, 0.27, 0.91],
  });
  const loft = loftBody(body, options.segments, options.rings, 2, (along) => {
    return along;
  });
  // The rounded end of a thin tube needs no rings of its own, so it is one ring.
  const rowLength = options.rings + 1;
  const keptRows = options.segments + 1;
  const lastRow = loft.positions.length / 3 / rowLength - 1;
  const keptPositions = loft.positions.slice(0, keptRows * rowLength * 3).concat(loft.positions.slice(lastRow * rowLength * 3));
  const keptNormals = loft.normals.slice(0, keptRows * rowLength * 3).concat(loft.normals.slice(lastRow * rowLength * 3));
  const keptIndices = loft.indices.slice(0, keptRows * options.rings * 6);
  const base = new THREE.Color(options.base);
  const tip = new THREE.Color(options.tip);
  addPiece(THREE, bucket, { positions: keptPositions, normals: keptNormals, indices: keptIndices }, (index, output) => {
    const row = Math.floor(index / rowLength);
    output.copy(base).lerp(tip, kit.clamp(row / options.segments, 0, 1));
  });
}

// A dome facing `direction`. Each band is [angle from the middle in radians,
// colour], so an eye can have a sharp pupil, iris and rim.
function addDome(THREE, bucket, centre, direction, radius, bands, segments) {
  const facing = direction.clone().normalize();
  let helper = new THREE.Vector3(0, 1, 0);
  if (Math.abs(facing.y) > 0.9) {
    helper = new THREE.Vector3(1, 0, 0);
  }
  const across = new THREE.Vector3().crossVectors(helper, facing).normalize();
  const upward = new THREE.Vector3().crossVectors(facing, across).normalize();
  const positions = [];
  const normals = [];
  const indices = [];
  const colours = [];
  const rowLength = segments + 1;
  for (const band of bands) {
    for (let segment = 0; segment <= segments; segment += 1) {
      const angle = (segment / segments) * HALF_CIRCLE * 2;
      const normal = new THREE.Vector3()
        .addScaledVector(facing, Math.cos(band[0]))
        .addScaledVector(across, Math.sin(band[0]) * Math.cos(angle))
        .addScaledVector(upward, Math.sin(band[0]) * Math.sin(angle));
      normals.push(normal.x, normal.y, normal.z);
      const point = centre.clone().addScaledVector(normal, radius);
      positions.push(point.x, point.y, point.z);
      colours.push(new THREE.Color(band[1]));
    }
  }
  for (let row = 0; row < bands.length - 1; row += 1) {
    for (let segment = 0; segment < segments; segment += 1) {
      const first = row * rowLength + segment;
      const below = first + rowLength;
      if (row > 0) {
        indices.push(first, below, first + 1);
      }
      indices.push(first + 1, below, below + 1);
    }
  }
  addPiece(THREE, bucket, { positions, normals, indices }, (index, output) => {
    output.copy(colours[index]);
  });
}

// Both eyes: a clear iris and pupil in a dark rim, with a small glint. The
// eyes look a little forward. With `isGlowing` the iris shines by itself.
function addEyes(body, buckets, options) {
  const THREE = body.THREE;
  for (const sign of [1, -1]) {
    const frame = frameAt(body, options.along);
    const facing = skinDirection(body, options.along, options.degrees, sign);
    facing.addScaledVector(frame.forward, 0.12).normalize();
    const centre = skinPoint(body, options.along, options.degrees, sign, 1).addScaledVector(facing, -options.radius * options.sunk);
    let bucket = buckets.solid;
    if (options.isGlowing === true) {
      bucket = buckets.glow;
    }
    addDome(THREE, bucket, centre, facing, options.radius, [
      [0, "#050608"], [0.5, "#050608"], [0.58, options.iris], [0.92, options.iris], [1.05, options.rim], [1.55, options.rim],
    ], 14);
    const glint = centre.clone().addScaledVector(facing, options.radius * 0.72).addScaledVector(frame.up, options.radius * 0.34).addScaledVector(frame.forward, options.radius * 0.24);
    addDome(THREE, buckets.glow, glint, facing, options.radius * 0.22, [[0, "#ffffff"], [0.9, "#ffffff"], [1.57, "#dfe8ee"]], 7);
  }
}

// A small pointed tooth from `root`, `length` long toward `direction`.
function addTooth(THREE, bucket, root, direction, radius, length, colour) {
  const geometry = new THREE.ConeGeometry(radius, length, 5, 1, true);
  geometry.translate(0, length * 0.5, 0);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
  geometry.applyQuaternion(turn);
  geometry.translate(root.x, root.y, root.z);
  const chosenColour = new THREE.Color(colour);
  addPiece(THREE, bucket, {
    positions: Array.from(geometry.getAttribute("position").array),
    normals: Array.from(geometry.getAttribute("normal").array),
    indices: Array.from(geometry.index.array),
  }, (index, output) => {
    output.copy(chosenColour);
  });
  geometry.dispose();
}

// A lofted solid (a jaw, a lip) coloured by colourAt(along, degrees, output).
function addLoft(body, bucket, stationCount, ringCount, colourAt) {
  const loft = loftBody(body, stationCount, ringCount, 2, (along) => {
    return along;
  });
  addPiece(body.THREE, bucket, loft, (index, output) => {
    colourAt(loft.alongs[index], Math.asin(Math.sin(loft.angles[index])) / DEGREE, output);
  });
}

/* ------------------------------------------------------------------ */
/* Putting a fish together, and its flop                                */
/* ------------------------------------------------------------------ */

// A bucket's content as a geometry.
function bucketGeometry(THREE, bucket) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(bucket.positions), 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(bucket.normals), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(bucket.colours), 3));
  geometry.setIndex(bucket.indices);
  return geometry;
}

// Writes one normal at length 1. A corner that belongs to no real triangle has
// no direction at all, and is pointed up instead.
function setUnitNormal(normals, index, normalX, normalY, normalZ) {
  const size = Math.sqrt(normalX * normalX + normalY * normalY + normalZ * normalZ);
  if (size < 0.000001) {
    normals.setXYZ(index, 0, 1, 0);
    return;
  }
  normals.setXYZ(index, normalX / size, normalY / size, normalZ / size);
}

// Bends a geometry sideways for good, from x = `from` back to `to`: the tail end
// moves `sway` toward +z and turns `roll` radians about the fish's length.
// A fish seen from above then curves, and shows the flat of its tail.
function poseGeometry(geometry, pose) {
  const positions = geometry.getAttribute("position");
  const normals = geometry.getAttribute("normal");
  for (let index = 0; index < positions.count; index += 1) {
    const reach = Math.max((pose.from - positions.getX(index)) / (pose.from - pose.to), 0);
    const turn = pose.roll * reach * reach;
    const cosine = Math.cos(turn);
    const sine = Math.sin(turn);
    const height = positions.getY(index);
    const depth = positions.getZ(index);
    positions.setY(index, height * cosine - depth * sine);
    positions.setZ(index, height * sine + depth * cosine + pose.sway * reach * reach);
    const normalUp = normals.getY(index) * cosine - normals.getZ(index) * sine;
    const normalOut = normals.getY(index) * sine + normals.getZ(index) * cosine;
    const slope = (-2 * pose.sway * reach) / (pose.from - pose.to);
    const normalAlong = normals.getX(index) - slope * normalOut;
    setUnitNormal(normals, index, normalAlong, normalUp, normalOut);
  }
}

// Builds one long fish into the front group. `options`:
//   body         from makeBody()
//   stations, rings   how fine the loft is
//   headFrom     where the head starts (see makeUnwrap)
//   detailAt, drawDetails   the skin's own details (see paintSkin)
//   addPieces(buckets)      puts fins and small parts in buckets.fin, .solid and .glow
//   roughness, metalness    of the skin
//   pose         for poseGeometry, if the fish does not lie straight
//   bend         { from, swing, wriggle, isOnSide } for flopLongFish
function assembleFish(THREE, kit, parts, options) {
  const front = parts.groups.front;
  const unwrap = makeUnwrap(options.headFrom);
  const loft = loftBody(options.body, options.stations, options.rings, options.headFrom, unwrap);
  const bodyGeometry = new THREE.BufferGeometry();
  bodyGeometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(loft.positions), 3));
  bodyGeometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(loft.normals), 3));
  bodyGeometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(loft.uvs), 2));
  bodyGeometry.setIndex(loft.indices);
  const skin = paintSkin(THREE, kit, parts, options);
  const bodyMaterial = new THREE.MeshStandardMaterial({ map: skin.map, roughness: options.roughness, metalness: options.metalness });
  if (skin.glowMap !== null) {
    bodyMaterial.emissive = new THREE.Color("#ffffff");
    bodyMaterial.emissiveMap = skin.glowMap;
    // The model's dispose() only knows about `map`, so this one goes along.
    bodyMaterial.addEventListener("dispose", () => {
      skin.glowMap.dispose();
    });
  }
  const bodyMesh = new THREE.Mesh(bodyGeometry, bodyMaterial);
  bodyMesh.userData.hasRim = true;
  const meshes = [bodyMesh];
  const buckets = { fin: makeBucket(), solid: makeBucket(), glow: makeBucket() };
  options.addPieces(buckets);
  if (buckets.fin.indices.length > 0) {
    meshes.push(new THREE.Mesh(bucketGeometry(THREE, buckets.fin), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.55, metalness: 0 })));
  }
  if (buckets.solid.indices.length > 0) {
    meshes.push(new THREE.Mesh(bucketGeometry(THREE, buckets.solid), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.1 })));
  }
  if (buckets.glow.indices.length > 0) {
    meshes.push(new THREE.Mesh(bucketGeometry(THREE, buckets.glow), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  }
  const bendable = [];
  let tailX = 0;
  for (const mesh of meshes) {
    front.add(mesh);
    if (options.pose !== undefined) {
      poseGeometry(mesh.geometry, options.pose);
    }
    const positions = mesh.geometry.getAttribute("position");
    bendable.push({ geometry: mesh.geometry, restPositions: positions.array.slice(), restNormals: mesh.geometry.getAttribute("normal").array.slice() });
    mesh.geometry.computeBoundingBox();
    mesh.geometry.computeBoundingSphere();
    // A flop reaches a little further than the fish at rest.
    mesh.geometry.boundingSphere.radius = mesh.geometry.boundingSphere.radius * 1.4;
    tailX = Math.min(tailX, mesh.geometry.boundingBox.min.x);
  }
  front.userData.bend = { ...options.bend, tailX, bendable };
}

// The flop of every fish here: the whole body bends in a wave that grows from
// behind the head to the tail, so there is no joint to see. A fish on its side
// has -z pointing up (+z when it is tipped back), so it slaps up off the bank
// more than down into it.
// `wriggle` bends it up and down its own height as well, as an eel does.
function flopLongFish(groups, seconds, amount) {
  const bend = groups.front.userData.bend;
  if (bend === undefined) {
    return;
  }
  const length = bend.from - bend.tailX;
  for (const part of bend.bendable) {
    const positions = part.geometry.getAttribute("position");
    const normals = part.geometry.getAttribute("normal");
    for (let index = 0; index < positions.count; index += 1) {
      const base = index * 3;
      const restX = part.restPositions[base];
      const reach = Math.max((bend.from - restX) / length, 0);
      const phase = seconds * 15 - reach * 2.4;
      const strength = Math.pow(reach, 1.5) * amount;
      let sway = Math.sin(phase) * bend.swing * strength;
      let slope = -(1.5 * Math.sqrt(reach) * Math.sin(phase) - Math.pow(reach, 1.5) * 2.4 * Math.cos(phase)) * bend.swing * amount / length;
      if (bend.isOnSide) {
        if (sway > 0) {
          sway = sway * 0.1;
          slope = slope * 0.1;
        }
        sway = sway - reach * 0.07 * amount;
        slope = slope + (0.07 * amount) / length;
        if (groups.isTippedBack) {
          sway = -sway;
          slope = -slope;
        }
      }
      const lift = Math.sin(seconds * 11 - reach * 4) * bend.wriggle * strength;
      positions.setXYZ(index, restX, part.restPositions[base + 1] + lift, part.restPositions[base + 2] + sway);
      const normalX = part.restNormals[base] - slope * part.restNormals[base + 2];
      const normalY = part.restNormals[base + 1];
      const normalZ = part.restNormals[base + 2];
      setUnitNormal(normals, index, normalX, normalY, normalZ);
    }
    positions.needsUpdate = true;
    normals.needsUpdate = true;
  }
}

/* ------------------------------------------------------------------ */
/* Eels                                                                 */
/* ------------------------------------------------------------------ */

const EEL_PROFILE = [
  [0, 0.012, 0.012, 0.006], [0.08, 0.026, 0.024, 0.014], [0.25, 0.041, 0.038, 0.031], [0.5, 0.049, 0.047, 0.044], [0.78, 0.05, 0.05, 0.047],
  [0.88, 0.049, 0.05, 0.047], [0.94, 0.041, 0.04, 0.04], [0.975, 0.029, 0.027, 0.03], [1, 0.02, 0.017, 0.022],
];
const EEL_HEAD_FROM = 0.86;

// The one fin of an eel: along the back from `topFrom`, round the tail and
// back under the belly to `bottomFrom`.
function addEelFin(body, bucket, options) {
  const topColumns = 44;
  const tipColumns = 8;
  const bottomColumns = 38;
  const total = topColumns + tipColumns + bottomColumns;
  const kit = body.kit;
  // Where one column of the fin stands and which way it points.
  function placeOf(column) {
    if (column <= topColumns) {
      return { along: options.topFrom * (1 - column / topColumns), turn: 0 };
    }
    if (column <= topColumns + tipColumns) {
      return { along: 0, turn: (column - topColumns) / tipColumns };
    }
    return { along: options.bottomFrom * ((column - topColumns - tipColumns) / bottomColumns), turn: 1 };
  }
  // One corner of the fin.
  function pointAt(unit, out, column) {
    const place = placeOf(column);
    const frame = frameAt(body, place.along);
    const size = sizeAt(body, Math.max(place.along, 0.004));
    const angle = HALF_CIRCLE / 2 + place.turn * HALF_CIRCLE;
    let start = options.topFrom;
    if (place.turn === 1) {
      start = options.bottomFrom;
    }
    let height = options.height * kit.smoothStep(0, 0.16, start - place.along) * kit.lerp(1.35, 0.85, kit.smoothStep(0, 0.3, place.along));
    if (column % 2 === 1) {
      height = height * 0.95;
    }
    const point = frame.centre.clone();
    let rootHeight = size.top;
    if (place.turn === 1) {
      rootHeight = size.bottom;
    }
    point.addScaledVector(frame.up, Math.sin(angle) * (rootHeight * 0.88 + height * out));
    point.addScaledVector(frame.forward, Math.cos(angle) * (0.004 + height * 1.5 * out));
    // The edge trails back toward the tail a little, and ripples.
    point.addScaledVector(frame.forward, -height * 0.4 * out * Math.abs(Math.sin(angle)));
    point.addScaledVector(frame.side, Math.sin(column * 0.55) * 0.006 * out);
    return point;
  }
  addSheet(body.THREE, bucket, total, [0, 0.5, 0.86, 1], pointAt, (unit, out, column, output) => {
    options.colourAt(placeOf(column).along, out, column, output);
  });
}

// The parts both eels share: rounded side fins, eyes, tube nostrils, and the
// lower jaw that reaches past the upper one.
function addEelHead(THREE, kit, body, buckets, options) {
  const finColour = makeFinColour(THREE, { base: options.finBase, tip: options.finTip });
  addPairedFins(body, buckets.fin, {
    along: 0.855, degrees: -14, outward: [0.86, 0.1, 0.5], across: [0.1, 1, 0.1], lengths: [[0, 0.026], [0.15, 0.05], [0.4, 0.066], [0.65, 0.066], [0.88, 0.05], [1, 0.026]],
    spread: 0.7, root: 0.012, cup: 0.008, columns: 12, colourAt: finColour,
  });
  addEyes(body, buckets, { along: 0.961, degrees: 24, radius: 0.0135, sunk: 0.3, iris: options.iris, rim: options.rim });
  const nose = frameAt(body, 1);
  const throat = frameAt(body, 0.935);
  const jaw = makeBody(THREE, kit, {
    points: [
      vectorToArray(throat.centre.clone().addScaledVector(throat.up, -0.02)),
      vectorToArray(nose.centre.clone().addScaledVector(nose.up, -0.0105).addScaledVector(nose.forward, 0.004)),
    ],
    profile: [[0, 0.01, 0.012, 0.024], [0.6, 0.007, 0.0105, 0.021], [1, 0.005, 0.006, 0.0165]],
    noseRound: 0.18,
    tailRound: 0.1,
  });
  const jawColour = new THREE.Color(options.jaw);
  addLoft(jaw, buckets.solid, 5, 10, (along, degrees, output) => {
    output.copy(jawColour);
  });
  for (const sign of [1, -1]) {
    const start = skinPoint(body, 0.992, 28, sign, 0.9);
    const end = start.clone().addScaledVector(nose.forward, 0.006).addScaledVector(nose.up, 0.005).addScaledVector(nose.side, sign * 0.003);
    addTube(THREE, kit, buckets.solid, { points: [vectorToArray(start), vectorToArray(end)], thick: 0.0034, thin: 0.0026, segments: 1, rings: 5, base: options.nostril, tip: options.nostril });
  }
}

// A Vector3 as [x, y, z].
function vectorToArray(vector) {
  return [vector.x, vector.y, vector.z];
}

// The mouth line of an eel, from the snout back to below the eye.
function drawEelMouth(pen, darkColour, lipColour) {
  pen.line([[0.999, -14], [0.985, -16], [0.968, -20], [0.953, -27]], 3.2, lipColour);
  pen.line([[0.999, -10], [0.985, -12], [0.968, -16], [0.952, -24]], 1.8, darkColour);
}

// Fare-Thee-Eel: an American eel with the scout rifle's oxblood receiver as a
// saddle (its scope rail notched along the back), and its black silencer with
// steel rings as the end of the tail.
function buildFareTheeEel(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.5, 0.01], [-0.43, 0.09], [-0.31, 0.15], [-0.17, 0.09], [-0.05, -0.06], [0.07, -0.15], [0.2, -0.12], [0.31, 0.01], [0.41, 0.075], [0.5, 0.06]],
    profile: EEL_PROFILE, noseRound: 0.02, tailRound: 0.01,
  });
  const oxblood = new THREE.Color("#6d1f27");
  const oxbloodDark = new THREE.Color("#451018");
  const black = new THREE.Color("#2f3338");
  const gunmetal = new THREE.Color("#6d767e");
  const steel = new THREE.Color("#b3b9be");
  assembleFish(THREE, kit, parts, {
    body, stations: 50, rings: 16, headFrom: EEL_HEAD_FROM, roughness: 0.32, metalness: 0.05,
    bend: { from: 0.34, swing: 0.17, wriggle: 0.08, isOnSide: true },
    detailAt(place, output) {
      const saddle = kit.smoothStep(0.5, 0.505, place.along) * (1 - kit.smoothStep(0.765, 0.77, place.along));
      const saddleLine = 0.02 + kit.smoothStep(0.5, 0.56, place.along) * -0.16 + kit.smoothStep(0.7, 0.77, place.along) * 0.2;
      const onSaddle = saddle * kit.smoothStep(saddleLine, saddleLine + 0.05, place.vertical);
      output.lerp(oxblood, onSaddle);
      output.lerp(oxbloodDark, onSaddle * kit.smoothStep(0.72, 0.95, place.vertical) * 0.75);
      const onTail = 1 - kit.smoothStep(0.175, 0.18, place.along);
      output.lerp(black, onTail);
      output.lerp(gunmetal, onTail * (1 - kit.smoothStep(-0.5, 0.45, place.vertical)));
      for (const ring of [0.185, 0.21]) {
        output.lerp(steel, 1 - kit.smoothStep(0.0065, 0.009, Math.abs(place.along - ring)));
      }
      return 0;
    },
    drawDetails(pen) {
      drawEelMouth(pen, "#2b2611", "#d8cf86");
      drawGill(pen, 0.876, 0.007, -46, 8, "#3d3a18", "#a7a45a");
      pen.line([[0.505, 2], [0.56, -7], [0.7, -7], [0.768, 6]], 1.4, "#2c0a0f");
      for (let notch = 0; notch < 12; notch += 1) {
        const along = 0.53 + notch * 0.0185;
        pen.line([[along, 74], [along, 90]], 2.4, "#1b1c1e");
      }
      for (const along of [0.54, 0.64, 0.735]) {
        pen.shape(ringOutline(along, 16, 0.0042, 4, 10), "#d3b0a9");
      }
      pen.line([[0.6, 22], [0.68, 22]], 2.6, "#1b1c1e");
    },
    addPieces(buckets) {
      const olive = new THREE.Color("#8f8f3e");
      const pale = new THREE.Color("#c7bf6b");
      addEelFin(body, buckets.fin, {
        topFrom: 0.7, bottomFrom: 0.58, height: 0.034,
        colourAt(along, out, column, output) {
          output.copy(olive).lerp(pale, out);
          if (out > 0.8) {
            output.lerp(oxblood, 0.75);
          }
          const onTail = 1 - kit.smoothStep(0.17, 0.185, along);
          output.lerp(black, onTail);
          output.lerp(gunmetal, onTail * out * 0.9);
          if (column % 2 === 1) {
            output.multiplyScalar(0.82);
          }
        },
      });
      addEelHead(THREE, kit, body, buckets, { finBase: "#8f8f3e", finTip: "#c2b964", iris: "#e8c24a", rim: "#3f3c1a", jaw: "#d6cf8c", nostril: "#8a8743" });
    },
  });
}

// Unagi's Burden: a Japanese eel, near black over clean white, wearing the
// sniper rifle's white barrel shroud: blue pinstripes that glow faintly, the
// blue dragon roundel and lettering, and the drilled white collar.
function buildUnagisBurden(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.42, -0.17], [-0.49, -0.07], [-0.43, 0.07], [-0.3, 0.13], [-0.17, 0.08], [-0.09, -0.07], [0.02, -0.19], [0.16, -0.19], [0.24, -0.06], [0.31, 0.07], [0.41, 0.125], [0.5, 0.1]],
    profile: EEL_PROFILE, noseRound: 0.02, tailRound: 0.01,
  });
  const white = new THREE.Color("#f4f5f3");
  const black = new THREE.Color("#101216");
  const sheen = new THREE.Color("#3b4a6e");
  assembleFish(THREE, kit, parts, {
    body, stations: 52, rings: 16, headFrom: EEL_HEAD_FROM, roughness: 0.2, metalness: 0.12,
    bend: { from: 0.36, swing: 0.17, wriggle: 0.08, isOnSide: true },
    detailAt(place, output) {
      // The white runs high on the side and ends in a point at each end.
      const middle = kit.smoothStep(0.15, 0.25, place.along) * (1 - kit.smoothStep(0.8, 0.86, place.along));
      const line = kit.lerp(kit.lerp(-1.1, -0.42, kit.smoothStep(0.5, 0.85, place.along)), 0.52, middle);
      output.lerp(white, 1 - kit.smoothStep(line - 0.03, line + 0.03, place.vertical));
      output.lerp(sheen, 0.55 * kit.smoothStep(0.62, 0.8, place.vertical) * (1 - kit.smoothStep(0.8, 0.97, place.vertical)));
      const collar = 1 - kit.smoothStep(0.012, 0.0145, Math.abs(place.along - 0.815));
      output.lerp(white, collar);
      const collarEdge = Math.abs(Math.abs(place.along - 0.815) - 0.017);
      output.lerp(black, 1 - kit.smoothStep(0.002, 0.0045, collarEdge));
      return 0;
    },
    drawDetails(pen) {
      const blue = "#1f4fd6";
      const glow = "#1236b0";
      drawEelMouth(pen, "#050608", "#8d95a3");
      drawGill(pen, 0.878, 0.007, -52, 4, "#050608", "#7d8696");
      for (const degrees of [20, 11, 2]) {
        pen.line([[0.25, degrees], [0.4, degrees]], 1.7, blue, glow);
        pen.line([[0.58, degrees], [0.785, degrees]], 1.7, blue, glow);
      }
      // The roundel: a blue disc with a white dragon curling through it.
      pen.shape(ringOutline(0.49, 1, 0.037, 34, 24), blue, glow);
      pen.line([[0.514, 20], [0.5, 22], [0.488, 10], [0.497, -3], [0.488, -18], [0.468, -18]], 3.4, "#f4f5f3");
      pen.line([[0.514, -8], [0.508, -16]], 2.2, "#f4f5f3");
      pen.line([[0.47, 16], [0.474, 6]], 2.2, "#f4f5f3");
      // Block lettering either side of it.
      for (const along of [0.428, 0.553]) {
        pen.line([[along - 0.009, 14], [along - 0.009, -12]], 2.4, blue, glow);
        pen.line([[along + 0.001, 14], [along + 0.009, 14], [along + 0.009, 1], [along + 0.001, 1], [along + 0.001, -12], [along + 0.009, -12]], 1.8, blue, glow);
      }
      for (const degrees of [-55, -35, -15, 5, 25, 45, 65, 85]) {
        pen.shape(ringOutline(0.815, degrees, 0.0036, 4.2, 10), "#20242c");
      }
    },
    addPieces(buckets) {
      const dark = new THREE.Color("#14161b");
      const slate = new THREE.Color("#3a4256");
      const rim = new THREE.Color("#3f74ff");
      addEelFin(body, buckets.fin, {
        topFrom: 0.66, bottomFrom: 0.56, height: 0.03,
        colourAt(along, out, column, output) {
          output.copy(dark).lerp(slate, out);
          if (column % 2 === 1) {
            output.multiplyScalar(0.7);
          }
          if (out > 0.95) {
            output.copy(rim);
          }
        },
      });
      addEelHead(THREE, kit, body, buckets, { finBase: "#171a20", finTip: "#566079", iris: "#cfd8e6", rim: "#0b0c0f", jaw: "#e4e6e4", nostril: "#2b3038" });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Weather loach                                                        */
/* ------------------------------------------------------------------ */

// Loached Question: a weather loach with ten whiskers. The fusion rifle's
// woven blue shell runs over its back, with orange slashes.
function buildLoach(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.4, 0.045], [-0.22, 0.05], [0.0, -0.01], [0.2, -0.045], [0.36, -0.02], [0.5, 0.0]],
    profile: [
      [0, 0.036, 0.034, 0.013], [0.1, 0.044, 0.042, 0.024], [0.3, 0.062, 0.058, 0.044], [0.55, 0.073, 0.068, 0.057], [0.78, 0.072, 0.064, 0.058],
      [0.88, 0.062, 0.052, 0.053], [0.95, 0.044, 0.036, 0.041], [1, 0.03, 0.026, 0.028],
    ],
    noseRound: 0.045, tailRound: 0.01,
  });
  const orange = "#ff7a1c";
  const blueDark = new THREE.Color("#1f3d6b");
  const speckle = new THREE.Color("#4a3413");
  assembleFish(THREE, kit, parts, {
    body, stations: 34, rings: 18, headFrom: 0.8, roughness: 0.34, metalness: 0.08,
    bend: { from: 0.24, swing: 0.17, wriggle: 0.05, isOnSide: true },
    detailAt(place, output) {
      // The weave of the blue shell: a fine check of lighter and darker threads.
      const weave = Math.sin(place.along * 330) * Math.sin(place.degrees * 0.75);
      const onBlue = kit.smoothStep(0.12, 0.3, place.vertical);
      output.lerp(blueDark, onBlue * kit.clamp(weave, 0, 1) * 0.6);
      const cell = kit.valueNoise(place.along * 95, place.degrees * 0.13 + place.sign * 40, parts.seed);
      output.lerp(speckle, (1 - onBlue) * kit.smoothStep(0.6, 0.7, cell) * kit.smoothStep(-0.75, -0.4, place.vertical) * 0.85);
      return 0;
    },
    drawDetails(pen) {
      for (let slash = 0; slash < 3; slash += 1) {
        const along = 0.585 + slash * 0.052;
        pen.shape([[along, -4], [along + 0.026, -4], [along + 0.068, 48], [along + 0.042, 48]], orange);
      }
      for (let slash = 0; slash < 3; slash += 1) {
        const along = 0.14 + slash * 0.042;
        pen.shape([[along, 4], [along + 0.018, 4], [along + 0.05, 48], [along + 0.032, 48]], orange);
      }
      drawGill(pen, 0.832, 0.014, -55, 28, "#33240d", "#e3bf72");
      pen.line([[0.995, -34], [0.977, -44], [0.962, -58]], 2, "#33240d");
      pen.line([[0.915, 24], [0.985, 12]], 2.4, "#33240d");
    },
    addPieces(buckets) {
      addLoachFins(THREE, kit, body, buckets, orange);
      addEyes(body, buckets, { along: 0.918, degrees: 36, radius: 0.0125, sunk: 0.35, iris: "#ffb347", rim: "#2b1e0a" });
      addLoachWhiskers(THREE, kit, body, buckets);
    },
  });
}

// The loach's small fins: one on the back past the middle, one behind the
// belly, two pairs, and a rounded tail with an orange edge.
function addLoachFins(THREE, kit, body, buckets, orange) {
  const blueFin = makeFinColour(THREE, { base: "#3b6ea8", tip: "#7fa9d6", edge: orange });
  const tanFin = makeFinColour(THREE, { base: "#b98a3a", tip: "#e6c477", edge: orange });
  addRidgeFin(body, buckets.fin, {
    side: "top", from: 0.36, to: 0.46, height: 0.075, shape: [[0, 0.5], [0.4, 0.95], [0.75, 1], [1, 0.25]], lean: 0.45, wave: 0, waves: 0, columns: 12, colourAt: blueFin,
  });
  addRidgeFin(body, buckets.fin, {
    side: "bottom", from: 0.2, to: 0.28, height: 0.055, shape: [[0, 0.5], [0.4, 0.95], [0.75, 1], [1, 0.25]], lean: 0.5, wave: 0, waves: 0, columns: 10, colourAt: tanFin,
  });
  addTailFin(body, buckets.fin, {
    start: 0.012, lengths: [[0, 0.1], [0.25, 0.135], [0.5, 0.145], [0.75, 0.135], [1, 0.1]], spread: 0.5, cup: 0, columns: 18, colourAt: blueFin,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.785, degrees: -42, outward: [0.8, -0.3, 0.55], across: [0.2, 0.9, 0.3], lengths: [[0, 0.036], [0.15, 0.066], [0.45, 0.088], [0.8, 0.074], [1, 0.04]],
    spread: 0.42, root: 0.012, cup: 0.006, columns: 10, colourAt: tanFin,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.42, degrees: -62, outward: [0.85, -0.45, 0.35], across: [0.4, 0.7, 0.3], lengths: [[0, 0.026], [0.2, 0.05], [0.5, 0.06], [0.8, 0.048], [1, 0.026]],
    spread: 0.35, root: 0.008, cup: 0.004, columns: 8, colourAt: tanFin,
  });
}

// Ten whiskers round the mouth: six from the upper lip, four from the chin.
function addLoachWhiskers(THREE, kit, body, buckets) {
  const whiskers = [
    { along: 0.99, degrees: 4, forward: 0.075, down: 0.012, out: 0.03 },
    { along: 0.982, degrees: -12, forward: 0.06, down: 0.042, out: 0.045 },
    { along: 0.968, degrees: -26, forward: 0.03, down: 0.062, out: 0.05 },
    { along: 0.985, degrees: -58, forward: 0.035, down: 0.055, out: 0.012 },
    { along: 0.968, degrees: -62, forward: 0.012, down: 0.055, out: 0.026 },
  ];
  const frame = frameAt(body, 0.98);
  for (const whisker of whiskers) {
    for (const sign of [1, -1]) {
      const start = skinPoint(body, whisker.along, whisker.degrees, sign, 0.94);
      const middle = start.clone().addScaledVector(frame.forward, whisker.forward * 0.65).addScaledVector(frame.up, -whisker.down * 0.3).addScaledVector(frame.side, sign * whisker.out * 0.6);
      const end = start.clone().addScaledVector(frame.forward, whisker.forward).addScaledVector(frame.up, -whisker.down).addScaledVector(frame.side, sign * whisker.out);
      addTube(THREE, kit, buckets.solid, {
        points: [vectorToArray(start), vectorToArray(middle), vectorToArray(end)], thick: 0.0052, thin: 0.0018, segments: 4, rings: 5, base: "#c08d3a", tip: "#ff9a45",
      });
    }
  }
}

/* ------------------------------------------------------------------ */
/* Burbot                                                               */
/* ------------------------------------------------------------------ */

// Vexcaliburbot: a burbot whose marbling is Vex light. The long back fin is
// the glaive's blade, bright along its edge; the round sight sits on the
// shoulder and the pommel's nested diamonds near the tail.
function buildBurbot(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.42, 0.05], [-0.28, 0.055], [-0.1, 0.005], [0.12, -0.02], [0.3, -0.005], [0.5, -0.01]],
    profile: [
      [0, 0.016, 0.016, 0.008], [0.1, 0.028, 0.03, 0.017], [0.3, 0.046, 0.05, 0.036], [0.5, 0.062, 0.071, 0.056], [0.68, 0.071, 0.083, 0.074],
      [0.8, 0.063, 0.07, 0.086], [0.9, 0.046, 0.05, 0.086], [0.96, 0.033, 0.038, 0.073], [1, 0.024, 0.027, 0.054],
    ],
    noseRound: 0.05, tailRound: 0.01,
  });
  const veinColour = new THREE.Color("#7df3ee");
  const blotch = new THREE.Color("#17251f");
  assembleFish(THREE, kit, parts, {
    body, stations: 36, rings: 20, headFrom: 0.74, roughness: 0.26, metalness: 0.12,
    bend: { from: 0.18, swing: 0.17, wriggle: 0.04, isOnSide: true },
    detailAt(place, output) {
      const round = place.degrees * 0.052 + place.sign * 30;
      const wide = kit.valueNoise(place.along * 17, round, parts.seed);
      const fine = kit.valueNoise(place.along * 38, round * 2.2, parts.seed + 9);
      const marble = wide * 0.72 + fine * 0.28;
      const upper = kit.smoothStep(-0.72, -0.35, place.vertical);
      output.lerp(blotch, upper * kit.smoothStep(0.5, 0.58, marble) * 0.8);
      const distance = Math.abs(marble - 0.5);
      const onFace = 1 - kit.smoothStep(0.86, 0.93, place.along);
      const vein = (1 - kit.smoothStep(0.016, 0.052, distance)) * upper * onFace;
      output.lerp(veinColour, vein * 0.85);
      return vein * vein * 0.8;
    },
    drawDetails(pen) {
      const light = "#9ffcf4";
      const glow = "#35c9c6";
      const deep = "#0b3440";
      // The sight on the shoulder.
      pen.shape(ringOutline(0.615, 14, 0.05, 36, 28), deep);
      pen.line(ringOutline(0.615, 14, 0.046, 33, 28), 1.6, light, glow);
      pen.shape(ringOutline(0.615, 14, 0.031, 22, 24), "#8df0e4", "#4fd8cb");
      pen.line(ringOutline(0.615, 14, 0.022, 16, 24), 1.2, "#e8fffb", "#8ff5ea");
      // The pommel's nested diamonds near the tail.
      pen.shape(ringOutline(0.24, 0, 0.044, 52, 4), deep);
      pen.line(ringOutline(0.24, 0, 0.04, 47, 4), 1.6, light, glow);
      pen.line(ringOutline(0.24, 0, 0.026, 31, 4), 1.5, light, glow);
      pen.shape(ringOutline(0.24, 0, 0.012, 14, 4), light, glow);
      drawGill(pen, 0.785, 0.018, -62, 34, "#071d24", "#5fb9b8");
      pen.line([[0.995, -20], [0.96, -27], [0.925, -33], [0.9, -42]], 2.4, "#071d24");
      pen.line([[0.995, -27], [0.96, -34], [0.925, -40]], 2, "#d9e6cf");
    },
    addPieces(buckets) {
      addBurbotFins(THREE, kit, body, buckets);
      addEyes(body, buckets, { along: 0.918, degrees: 47, radius: 0.0155, sunk: 0.35, iris: "#7dfff2", rim: "#0a222a", isGlowing: true });
      const chin = skinPoint(body, 0.955, -90, 1, 0.9);
      addTube(THREE, kit, buckets.solid, {
        points: [vectorToArray(chin), [chin.x + 0.01, chin.y - 0.035, 0], [chin.x + 0.036, chin.y - 0.068, 0.004]], thick: 0.0062, thin: 0.002, segments: 5, rings: 6, base: "#2b6d70", tip: "#9ffcf4",
      });
      for (const sign of [1, -1]) {
        const start = skinPoint(body, 0.972, 38, sign, 0.92);
        addTube(THREE, kit, buckets.solid, { points: [vectorToArray(start), [start.x + 0.008, start.y + 0.013, start.z + sign * 0.002]], thick: 0.0038, thin: 0.0024, segments: 1, rings: 5, base: "#2b6d70", tip: "#6fd6d0" });
      }
    },
  });
}

// The burbot's fins: a short one and then a very long one on the back, a long
// one below, a small round tail, broad side fins and thin ones at the throat.
function addBurbotFins(THREE, kit, body, buckets) {
  const plain = makeFinColour(THREE, { base: "#4a5a34", tip: "#2f8f8c", edge: "#a8fff6" });
  const root = new THREE.Color("#0d3a46");
  const middle = new THREE.Color("#1f8790");
  const bright = new THREE.Color("#e2fffb");
  // The blade: dark at the root, turning to white light at the cutting edge.
  const blade = (unit, out, column, output) => {
    output.copy(root).lerp(middle, kit.smoothStep(0, 0.6, out)).lerp(bright, kit.smoothStep(0.6, 1, out));
    if (column % 2 === 1) {
      output.multiplyScalar(0.86);
    }
  };
  addRidgeFin(body, buckets.fin, {
    side: "top", from: 0.6, to: 0.685, height: 0.052, shape: [[0, 0.5], [0.4, 0.95], [0.75, 1], [1, 0.3]], lean: 0.5, wave: 0, waves: 0, columns: 10, colourAt: plain,
  });
  addRidgeFin(body, buckets.glow, {
    side: "top", from: 0.045, to: 0.575, height: 0.06, shape: [[0, 0.72], [0.1, 0.95], [0.5, 0.9], [0.9, 1], [1, 0.3]], lean: 0.45, wave: 0.006, waves: 3, columns: 44, colourAt: blade,
  });
  addRidgeFin(body, buckets.fin, {
    side: "bottom", from: 0.045, to: 0.5, height: 0.048, shape: [[0, 0.72], [0.1, 0.95], [0.5, 0.9], [0.9, 1], [1, 0.3]], lean: 0.45, wave: 0.005, waves: 3, columns: 36, colourAt: plain,
  });
  addTailFin(body, buckets.fin, {
    start: 0.012, lengths: [[0, 0.05], [0.2, 0.085], [0.5, 0.1], [0.8, 0.085], [1, 0.05]], spread: 0.7, cup: 0, columns: 16, colourAt: plain,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.745, degrees: -14, outward: [0.78, 0.02, 0.62], across: [0.15, 1, 0.1], lengths: [[0, 0.05], [0.15, 0.085], [0.45, 0.112], [0.75, 0.1], [1, 0.05]],
    spread: 0.62, root: 0.016, cup: 0.012, columns: 14, colourAt: plain,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.82, degrees: -62, outward: [0.7, -0.62, 0.38], across: [0.6, 0.6, 0.2], lengths: [[0, 0.04], [0.5, 0.085], [0.8, 0.06], [1, 0.035]],
    spread: 0.2, root: 0.008, cup: 0.003, columns: 6, colourAt: plain,
  });
}

/* ------------------------------------------------------------------ */
/* Oarfish                                                              */
/* ------------------------------------------------------------------ */

// Witheroarfish: a giant oarfish, a silver ribbon with its red crest and
// oars, being eaten by the launcher's blight. Black creeps in from the tail
// and up from the belly, and its edge and blisters burn teal.
function buildOarfish(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.5, -0.12], [-0.42, -0.19], [-0.3, -0.16], [-0.18, -0.03], [-0.05, 0.05], [0.09, 0.0], [0.21, -0.09], [0.34, -0.09], [0.44, -0.035]],
    profile: [
      [0, 0.004, 0.004, 0.0025], [0.1, 0.014, 0.014, 0.006], [0.3, 0.029, 0.029, 0.0105], [0.6, 0.043, 0.043, 0.0145], [0.82, 0.051, 0.052, 0.018],
      [0.92, 0.05, 0.05, 0.0215], [0.965, 0.04, 0.036, 0.02], [1, 0.024, 0.022, 0.014],
    ],
    noseRound: 0.022, tailRound: 0.004,
  });
  const blight = new THREE.Color("#11151a");
  const teal = new THREE.Color("#7dfbe0");
  const squiggle = new THREE.Color("#4c5a68");
  const blueHead = new THREE.Color("#4f7fb0");
  assembleFish(THREE, kit, parts, {
    body, stations: 50, rings: 14, headFrom: 0.86, roughness: 0.2, metalness: 0.22,
    bend: { from: 0.36, swing: 0.2, wriggle: 0.09, isOnSide: true },
    detailAt(place, output) {
      output.lerp(blueHead, 0.8 * kit.smoothStep(0.9, 0.945, place.along));
      const wander = kit.valueNoise(place.along * 120, place.degrees * 0.055 + place.sign * 20, parts.seed);
      const mark = 1 - kit.smoothStep(0.03, 0.07, Math.abs(wander - 0.5));
      output.lerp(squiggle, mark * 0.5 * (1 - kit.smoothStep(0.86, 0.92, place.along)) * kit.smoothStep(-0.9, -0.5, place.vertical));
      // How far the blight has got here: all of the tail, less toward the head.
      const noise = kit.valueNoise(place.along * 34, place.degrees * 0.04 + place.sign * 11, parts.seed + 5) * 0.65
        + kit.valueNoise(place.along * 90, place.degrees * 0.1 + place.sign * 7, parts.seed + 6) * 0.35;
      const reach = 1.18 - place.along * 1.02 - place.vertical * 0.2 - noise * 0.62;
      output.lerp(blight, kit.smoothStep(0.29, 0.32, reach));
      const rim = 1 - kit.smoothStep(0.008, 0.04, Math.abs(reach - 0.3));
      output.lerp(teal, rim);
      const blister = kit.smoothStep(0.69, 0.76, noise) * kit.smoothStep(0.32, 0.36, reach);
      output.lerp(teal, blister * 0.9);
      return Math.max(rim, blister) * 0.85;
    },
    drawDetails(pen) {
      drawGill(pen, 0.925, 0.012, -60, 40, "#1d3247", "#c4d8e8");
      pen.line([[0.999, -10], [0.988, -22], [0.98, -42]], 2.6, "#1d2f40");
    },
    addPieces(buckets) {
      addOarfishFins(THREE, kit, body, buckets);
      addEyes(body, buckets, { along: 0.968, degrees: 16, radius: 0.0165, sunk: 0.5, iris: "#8dffe6", rim: "#14202b", isGlowing: true });
    },
  });
}

// One long red ray with a leaf at its end, lit teal by the blight: used for
// the crest on the head and for the two oars.
function addOar(THREE, kit, buckets, options) {
  const red = "#e3202c";
  addTube(THREE, kit, buckets.solid, { points: options.points, thick: options.thick, thin: options.thick * 0.5, segments: options.segments, rings: 4, base: red, tip: "#ff4a45" });
  const last = options.points[options.points.length - 1];
  const before = options.points[options.points.length - 2];
  const end = new THREE.Vector3(last[0], last[1], last[2]);
  const direction = end.clone().sub(new THREE.Vector3(before[0], before[1], before[2])).normalize();
  const across = new THREE.Vector3(-direction.y, direction.x, 0).normalize();
  const start = end.clone().addScaledVector(direction, -0.006);
  const inner = new THREE.Color("#ff3b3b");
  const glowing = new THREE.Color("#8dffe6");
  addSheet(THREE, buckets.glow, 6, [-1, 0, 1], (unit, out) => {
    const width = Math.sin(Math.pow(unit, 0.75) * HALF_CIRCLE) * options.leafWidth;
    return start.clone().addScaledVector(direction, unit * options.leafLength).addScaledVector(across, out * width);
  }, (unit, out, column, output) => {
    output.copy(inner).lerp(glowing, kit.smoothStep(0.15, 0.6, unit));
  });
}

// The oarfish's fins: a red ribbon the whole length of the back, the tall
// crest it rises into, the two oars under the throat and tiny side fins.
function addOarfishFins(THREE, kit, body, buckets) {
  const base = new THREE.Color("#c4141f");
  const tip = new THREE.Color("#ff5a4a");
  const burnt = new THREE.Color("#1b0a0d");
  addRidgeFin(body, buckets.fin, {
    side: "top", from: 0.015, to: 0.955, height: 0.046, shape: [[0, 0.3], [0.15, 0.7], [0.5, 0.9], [0.9, 1], [1, 1.1]], lean: 0.35, wave: 0.008, waves: 9, columns: 84,
    colourAt(unit, out, column, output) {
      output.copy(base).lerp(tip, out);
      output.lerp(burnt, (1 - kit.smoothStep(0.06, 0.4, unit)) * kit.lerp(0.9, 0.35, out));
      if (column % 2 === 1) {
        output.multiplyScalar(0.72);
      }
    },
  });
  // The crest: rays fanning up and back from the top of the head.
  const rays = [
    { along: 0.985, back: -0.045, height: 0.2 }, { along: 0.977, back: 0.0, height: 0.235 }, { along: 0.968, back: 0.048, height: 0.24 },
    { along: 0.958, back: 0.098, height: 0.225 }, { along: 0.947, back: 0.145, height: 0.195 }, { along: 0.935, back: 0.18, height: 0.15 },
  ];
  rays.forEach((ray, index) => {
    const start = skinPoint(body, ray.along, 90, 1, 0.8);
    const lean = (index % 2) * 0.012 - 0.006;
    addOar(THREE, kit, buckets, {
      points: [
        vectorToArray(start), [start.x - ray.back * 0.35 + 0.006, start.y + ray.height * 0.5, lean * 0.5], [start.x - ray.back, start.y + ray.height, lean],
      ],
      thick: 0.0052, segments: 6, leafLength: 0.05, leafWidth: 0.014,
    });
  });
  // A web between the feet of the rays, so the crest grows out of the fin.
  addSheet(THREE, buckets.fin, 10, [0, 0.5, 1], (unit, out, column) => {
    const ray = rays[Math.min(Math.round(unit * 5), 5)];
    const along = kit.lerp(0.984, 0.93, unit);
    const start = skinPoint(body, along, 90, 1, 0.8);
    const height = kit.lerp(0.11, 0.07, unit) * (1 - (column % 2) * 0.14);
    return new THREE.Vector3(start.x - ray.back * 0.3 * out + 0.007 * out, start.y + height * out, Math.sin(column * 1.7) * 0.002);
  }, makeFinColour(THREE, { base: "#c4141f", tip: "#ff5a4a" }));
  for (const sign of [1, -1]) {
    const start = skinPoint(body, 0.9, -70, sign, 0.9);
    addOar(THREE, kit, buckets, {
      points: [
        vectorToArray(start), [start.x - 0.03, start.y - 0.07, start.z + sign * 0.03], [start.x - 0.1 - sign * 0.015, start.y - 0.13, start.z + sign * 0.05],
        [start.x - 0.2 - sign * 0.03, start.y - 0.145 - sign * 0.012, start.z + sign * 0.055], [start.x - 0.25 - sign * 0.035, start.y - 0.14 - sign * 0.012, start.z + sign * 0.055],
      ],
      thick: 0.005, segments: 9, leafLength: 0.075, leafWidth: 0.02,
    });
  }
  addPairedFins(body, buckets.fin, {
    along: 0.9, degrees: -30, outward: [0.8, 0.25, 0.4], across: [0.1, 1, 0.1], lengths: [[0, 0.014], [0.2, 0.03], [0.5, 0.038], [0.8, 0.03], [1, 0.014]],
    spread: 0.55, root: 0.007, cup: 0.003, columns: 10, colourAt: makeFinColour(THREE, { base: "#c4141f", tip: "#ff8a78" }),
  });
}

/* ------------------------------------------------------------------ */
/* Pike                                                                 */
/* ------------------------------------------------------------------ */

// PIKELOS_SG_v1.0.3: a northern pike with its pale bean spots. The Warmind
// shotgun gives the plum weave over the back, the bronze sides, the white
// mark on the shoulder, and the row of four coral heat cells under white wire.
function buildPike(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.37, 0.03], [-0.2, 0.025], [0.0, 0.0], [0.2, -0.012], [0.35, -0.005], [0.5, 0.0]],
    profile: [
      [0, 0.026, 0.026, 0.013], [0.1, 0.033, 0.033, 0.022], [0.24, 0.058, 0.058, 0.041], [0.45, 0.074, 0.076, 0.057], [0.65, 0.074, 0.075, 0.06],
      [0.76, 0.067, 0.064, 0.057], [0.84, 0.05, 0.03, 0.048], [0.9, 0.03, 0.013, 0.041], [0.96, 0.02, 0.009, 0.038], [1, 0.015, 0.007, 0.031],
    ],
    noseRound: 0.03, tailRound: 0.01,
  });
  const plum = new THREE.Color("#5b3a46");
  const plumDark = new THREE.Color("#3a232d");
  const mouthRed = new THREE.Color("#7d2f33");
  assembleFish(THREE, kit, parts, {
    body, stations: 36, rings: 18, headFrom: 0.72, roughness: 0.34, metalness: 0.12,
    bend: { from: 0.14, swing: 0.17, wriggle: 0.03, isOnSide: true },
    detailAt(place, output) {
      const weave = Math.sin(place.along * 300 + place.degrees * 0.55) * Math.sin(place.along * 300 - place.degrees * 0.55);
      const onBack = kit.smoothStep(0.52, 0.68, place.vertical);
      output.lerp(plum, onBack);
      output.lerp(plumDark, onBack * kit.clamp(weave * 1.4, 0, 1) * 0.75);
      output.lerp(mouthRed, kit.smoothStep(0.84, 0.87, place.along) * (1 - kit.smoothStep(-0.75, -0.6, place.vertical)));
      return 0;
    },
    drawDetails(pen) {
      // The four heat cells, each under a cross of white wire.
      for (let cell = 0; cell < 4; cell += 1) {
        const along = 0.36 + cell * 0.062;
        pen.line([[along - 0.021, 57], [along + 0.021, 22]], 2, "#e9e4da");
        pen.line([[along + 0.021, 57], [along - 0.021, 22]], 2, "#e9e4da");
        pen.shape([[along - 0.0155, 34], [along + 0.0155, 34], [along + 0.0155, 8], [along - 0.0155, 8]], "#3a1c1c");
        pen.shape([[along - 0.0125, 31], [along + 0.0125, 31], [along + 0.0125, 11], [along - 0.0125, 11]], "#ff8d70", "#e8583c");
        pen.shape([[along - 0.007, 27], [along + 0.003, 27], [along + 0.003, 21], [along - 0.007, 21]], "#ffd9c8", "#ff9a80");
      }
      // The Warmind mark: a diamond in a diamond.
      pen.line(ringOutline(0.665, 22, 0.021, 21, 4), 2, "#efe9de");
      pen.shape(ringOutline(0.665, 22, 0.009, 9, 4), "#efe9de");
      drawGill(pen, 0.752, 0.02, -58, 40, "#25280f", "#c3bd6d");
      pen.line([[0.905, 14], [0.86, -4], [0.835, -28]], 2, "#25280f");
      pen.line([[0.99, 30], [0.975, 32]], 2.4, "#2a1a1e");
    },
    addPieces(buckets) {
      addPikeFins(THREE, kit, body, buckets);
      addPikeJaw(THREE, kit, body, buckets);
      addEyes(body, buckets, { along: 0.882, degrees: 44, radius: 0.0165, sunk: 0.35, iris: "#ffd45c", rim: "#2b2613" });
    },
  });
}

// The pike's fins, orange-red with dark blotches: one above and one below
// near the forked tail, and two low pairs.
function addPikeFins(THREE, kit, body, buckets) {
  const base = new THREE.Color("#c2562b");
  const tip = new THREE.Color("#f08a48");
  const dark = new THREE.Color("#4a1f1c");
  const finColour = (unit, out, column, output) => {
    output.copy(base).lerp(tip, out);
    const blotch = Math.sin(unit * 17 + out * 4) * Math.sin(out * 8.5 + unit * 5);
    output.lerp(dark, kit.smoothStep(0.25, 0.6, blotch) * 0.8);
    if (column % 2 === 1) {
      output.multiplyScalar(0.84);
    }
  };
  addRidgeFin(body, buckets.fin, {
    side: "top", from: 0.13, to: 0.27, height: 0.088, shape: [[0, 0.55], [0.35, 0.9], [0.7, 1], [0.92, 0.75], [1, 0.25]], lean: 0.6, wave: 0, waves: 0, columns: 16, colourAt: finColour,
  });
  addRidgeFin(body, buckets.fin, {
    side: "bottom", from: 0.12, to: 0.24, height: 0.08, shape: [[0, 0.55], [0.35, 0.9], [0.7, 1], [0.92, 0.75], [1, 0.25]], lean: 0.6, wave: 0, waves: 0, columns: 14, colourAt: finColour,
  });
  addTailFin(body, buckets.fin, {
    start: 0.012, lengths: [[0, 0.17], [0.1, 0.182], [0.3, 0.135], [0.5, 0.096], [0.7, 0.135], [0.9, 0.182], [1, 0.17]], spread: 0.72, cup: 0, columns: 26, colourAt: finColour,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.715, degrees: -58, outward: [0.8, -0.35, 0.5], across: [0.3, 0.8, 0.4], lengths: [[0, 0.045], [0.2, 0.08], [0.5, 0.1], [0.8, 0.085], [1, 0.045]],
    spread: 0.4, root: 0.012, cup: 0.006, columns: 12, colourAt: finColour,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.44, degrees: -68, outward: [0.8, -0.45, 0.4], across: [0.4, 0.7, 0.4], lengths: [[0, 0.04], [0.2, 0.072], [0.5, 0.088], [0.8, 0.075], [1, 0.04]],
    spread: 0.4, root: 0.01, cup: 0.005, columns: 10, colourAt: finColour,
  });
}

// The pike's long lower jaw, a little open, with teeth in both jaws.
function addPikeJaw(THREE, kit, body, buckets) {
  const jaw = makeBody(THREE, kit, {
    points: [[0.262, -0.04], [0.33, -0.037], [0.42, -0.035], [0.516, -0.026]],
    profile: [[0, 0.02, 0.026, 0.05], [0.35, 0.011, 0.02, 0.043], [0.75, 0.007, 0.013, 0.037], [1, 0.006, 0.009, 0.03]],
    noseRound: 0.14,
    tailRound: 0.1,
  });
  const cream = new THREE.Color("#efe6bd");
  const olive = new THREE.Color("#8a8a42");
  const inside = new THREE.Color("#7d2f33");
  addLoft(jaw, buckets.solid, 8, 14, (along, degrees, output) => {
    output.copy(cream).lerp(olive, kit.smoothStep(-50, 0, degrees));
    if (degrees > 40) {
      output.copy(inside);
    }
  });
  const upward = new THREE.Vector3(0.05, 1, 0);
  const downward = new THREE.Vector3(-0.05, -1, 0);
  for (const sign of [1, -1]) {
    for (let tooth = 0; tooth < 7; tooth += 1) {
      const unit = tooth / 6;
      let length = 0.015;
      if (tooth % 2 === 1) {
        length = 0.021;
      }
      addTooth(THREE, buckets.solid, skinPoint(jaw, kit.lerp(0.44, 0.92, unit), 24, sign, 0.9), upward, 0.0034, length, "#fbf7e6");
      if (tooth < 6) {
        addTooth(THREE, buckets.solid, skinPoint(body, kit.lerp(0.905, 0.985, unit), -28, sign, 0.88), downward, 0.003, length * 0.72, "#fbf7e6");
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Remora                                                               */
/* ------------------------------------------------------------------ */

// Without Remora: a dark remora, belly down so its sucker disc shows. The
// disc is worked in the shotgun's gold, its black sides wear the same clawed
// gold ribs, and magenta gems glow between them.
function buildRemora(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.38, 0.015], [-0.2, 0.006], [0.0, 0.0], [0.2, 0.0], [0.35, 0.0], [0.48, 0.0]],
    profile: [
      [0, 0.02, 0.02, 0.016, 1], [0.1, 0.03, 0.03, 0.028, 1], [0.3, 0.054, 0.056, 0.055, 1], [0.5, 0.066, 0.074, 0.078, 1], [0.68, 0.062, 0.076, 0.09, 0.85],
      [0.8, 0.052, 0.066, 0.089, 0.72], [0.9, 0.044, 0.047, 0.081, 0.64], [0.96, 0.037, 0.032, 0.069, 0.66], [1, 0.03, 0.022, 0.054, 0.75],
    ],
    noseRound: 0.05, tailRound: 0.01,
  });
  const gold = new THREE.Color("#e0ad3c");
  const goldDark = new THREE.Color("#7a5310");
  assembleFish(THREE, kit, parts, {
    body, stations: 32, rings: 18, headFrom: 0.68, roughness: 0.33, metalness: 0.15,
    pose: { from: 0.1, to: -0.5, sway: 0.1, roll: -0.4 },
    bend: { from: 0.12, swing: 0.17, wriggle: 0.0, isOnSide: false },
    detailAt(place, output) {
      // Gold ribs that hook backward down the sides, thinner toward the ends.
      const wobble = kit.valueNoise(place.along * 26, place.degrees * 0.05 + place.sign * 9, parts.seed) * 0.016;
      const slanted = place.along + Math.cos(place.degrees * DEGREE) * 0.035 + wobble;
      const step = slanted / 0.034;
      const distance = Math.abs(step - Math.round(step));
      const area = kit.smoothStep(0.17, 0.34, place.along) * (1 - kit.smoothStep(0.6, 0.66, place.along));
      const taper = area * kit.smoothStep(-62, -10, place.degrees) * (1 - kit.smoothStep(58, 84, place.degrees));
      const rib = 1 - kit.smoothStep(0.26 * taper - 0.02, 0.26 * taper + 0.07, distance);
      const amount = rib * kit.smoothStep(0.05, 0.25, taper);
      output.lerp(goldDark, amount);
      output.lerp(gold, amount * kit.smoothStep(0.45, 0.95, 1 - distance * 2.2));
      return 0;
    },
    drawDetails(pen) {
      for (const gem of [[0.3, 34], [0.36, 12], [0.425, 40], [0.49, 14], [0.555, 38]]) {
        pen.shape(ringOutline(gem[0], gem[1], 0.0125, 11, 6), "#3b0618");
        pen.shape(ringOutline(gem[0], gem[1], 0.0095, 8, 6), "#ff2f6d", "#e01250");
        pen.shape(ringOutline(gem[0] + 0.002, gem[1] + 2.5, 0.0035, 3, 6), "#ffc2d3", "#ff7ba2");
      }
      drawGill(pen, 0.7, 0.012, -58, 18, "#08080a", "#4d4444");
      pen.line([[0.998, -16], [0.96, -22], [0.925, -30]], 2.4, "#08080a");
    },
    addPieces(buckets) {
      addRemoraFins(THREE, kit, body, buckets);
      addRemoraDisc(THREE, kit, body, buckets);
      addEyes(body, buckets, { along: 0.885, degrees: 4, radius: 0.0135, sunk: 0.35, iris: "#ffcf5c", rim: "#0c0a0b" });
      // The lower jaw juts out past the disc, steel like the bayonet.
      const jaw = makeBody(THREE, kit, {
        points: [[0.37, -0.028, 0], [0.44, -0.024, 0], [0.515, -0.013, 0]],
        profile: [[0, 0.016, 0.018, 0.066], [0.5, 0.01, 0.014, 0.056], [1, 0.006, 0.008, 0.036]], noseRound: 0.3, tailRound: 0.1,
      });
      const dark = new THREE.Color("#241d1f");
      const steel = new THREE.Color("#b4b8be");
      addLoft(jaw, buckets.solid, 6, 12, (along, degrees, output) => {
        output.copy(dark).lerp(steel, kit.smoothStep(0.72, 0.97, along) * 0.9);
      });
    },
  });
}

// The remora's fins, dark with a gold edge: a low mirrored pair above and
// below near the tail, a barely notched tail, and two pairs in front.
function addRemoraFins(THREE, kit, body, buckets) {
  const finColour = makeFinColour(THREE, { base: "#241d1f", tip: "#6e5848", edge: "#f0bd50", shade: 0.7 });
  const shape = [[0, 0.35], [0.3, 0.55], [0.7, 0.85], [0.92, 1], [1, 0.3]];
  for (const side of ["top", "bottom"]) {
    addRidgeFin(body, buckets.fin, { side, from: 0.08, to: 0.4, height: 0.055, shape, lean: 0.55, wave: 0.003, waves: 2, columns: 26, colourAt: finColour });
  }
  addTailFin(body, buckets.fin, {
    start: 0.012, lengths: [[0, 0.115], [0.12, 0.13], [0.3, 0.12], [0.5, 0.108], [0.7, 0.12], [0.88, 0.13], [1, 0.115]], spread: 0.62, cup: 0.004, columns: 20, colourAt: finColour,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.665, degrees: 8, outward: [0.62, -0.16, 0.8], across: [-0.8, 0.45, 0.6], lengths: [[0, 0.055], [0.25, 0.1], [0.6, 0.135], [0.85, 0.13], [1, 0.08]],
    spread: 0.42, root: 0.018, cup: 0.008, columns: 14, colourAt: finColour,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.6, degrees: -60, outward: [0.8, -0.2, 0.55], across: [-0.6, 0.05, 0.8], lengths: [[0, 0.045], [0.4, 0.09], [0.8, 0.085], [1, 0.045]],
    spread: 0.36, root: 0.012, cup: 0.004, columns: 10, colourAt: finColour,
  });
}

// The sucker disc: an oval gold rim round two rows of slanted slats.
function addRemoraDisc(THREE, kit, body, buckets) {
  const from = 0.655;
  const to = 0.965;
  const halfWidth = 0.062;
  // The height of the disc's floor, just clear of the flat top of the head.
  function floorAt(along) {
    return frameAt(body, along).centre.y + sizeAt(body, Math.min(along, 0.955)).top + 0.004;
  }
  // The half-width of the oval at `unit` (0 at its back end, 1 at its front).
  function ovalAt(unit) {
    const signed = kit.clamp(unit * 2 - 1, -1, 1);
    return halfWidth * Math.pow(1 - Math.pow(Math.abs(signed), 2.5), 0.5) * kit.lerp(0.95, 1, unit);
  }
  // A point of the disc, `height` above its floor.
  function discPoint(unit, across, height) {
    const along = kit.lerp(from, to, unit);
    return new THREE.Vector3(frameAt(body, along).centre.x, floorAt(along) + height, across);
  }
  const floorColour = new THREE.Color("#2a1a10");
  addSheet(THREE, buckets.fin, 18, [-1, 1], (unit, out) => {
    return discPoint(unit, ovalAt(unit) * out, 0);
  }, (unit, out, column, output) => {
    output.copy(floorColour);
  });
  // The rim: a raised band all the way round, sloping down to the head.
  const rimColours = [new THREE.Color("#8a5f18"), new THREE.Color("#ffd675"), new THREE.Color("#f0bd4e"), new THREE.Color("#8a5f18")];
  const rimRows = [[1.16, -0.013], [1.1, 0.0045], [0.98, 0.0065], [0.9, -0.001]];
  addSheet(THREE, buckets.fin, 40, [0, 1, 2, 3], (unit, out) => {
    const angle = unit * HALF_CIRCLE * 2;
    const row = rimRows[out];
    const lengthwise = 0.5 + Math.sign(Math.cos(angle)) * Math.pow(Math.abs(Math.cos(angle)), 0.85) * 0.5 * (1 + (row[0] - 1) * 0.55);
    const crosswise = Math.sign(Math.sin(angle)) * Math.pow(Math.abs(Math.sin(angle)), 0.85) * halfWidth * row[0];
    return discPoint(lengthwise, crosswise, row[1]);
  }, (unit, out, column, output) => {
    output.copy(rimColours[out]);
  });
  // The slats: ridges that lean back, split down the middle.
  const slatLow = new THREE.Color("#6e4a12");
  const slatHigh = new THREE.Color("#ffd880");
  const slatCount = 17;
  for (let slat = 0; slat < slatCount; slat += 1) {
    const unit = kit.lerp(0.075, 0.915, slat / (slatCount - 1));
    for (const sign of [1, -1]) {
      const reach = ovalAt(unit + 0.005) * 0.93;
      addSheet(THREE, buckets.fin, 2, [0, 1, 2], (sideways, out) => {
        const across = kit.lerp(0.0045, reach, sideways) * sign;
        const heights = [0.001, 0.0085, 0.001];
        const offsets = [0.019, -0.004, -0.013];
        return discPoint(kit.clamp(unit + offsets[out] - sideways * 0.03, 0, 1), across, heights[out]);
      }, (sideways, out, column, output) => {
        output.copy(slatLow);
        if (out === 1) {
          output.copy(slatHigh);
        }
      });
    }
  }
  const ridge = new THREE.Color("#ffe19a");
  addSheet(THREE, buckets.fin, 6, [-1, 0, 1], (unit, out) => {
    return discPoint(kit.lerp(0.04, 0.95, unit), out * 0.0055, 0.0095 - Math.abs(out) * 0.0085);
  }, (unit, out, column, output) => {
    output.copy(ridge);
  });
}

/* ------------------------------------------------------------------ */
/* Bullhead                                                             */
/* ------------------------------------------------------------------ */

// Bullheadstrong: a brown bullhead with the hand cannon's scuffed oxblood
// frame riveted over its forehead, a black grip wrap round its middle, and
// black fins with steel spines.
function buildBullhead(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.36, 0.03], [-0.2, 0.025], [0.0, 0.0], [0.2, -0.01], [0.35, -0.012], [0.48, -0.012]],
    profile: [
      [0, 0.036, 0.034, 0.014, 1], [0.1, 0.045, 0.045, 0.027, 1], [0.3, 0.078, 0.078, 0.057, 1], [0.5, 0.107, 0.095, 0.087, 1], [0.66, 0.112, 0.092, 0.108, 0.95],
      [0.8, 0.093, 0.076, 0.121, 0.88], [0.9, 0.066, 0.058, 0.114, 0.84], [0.96, 0.046, 0.042, 0.096, 0.84], [1, 0.032, 0.028, 0.073, 0.86],
    ],
    noseRound: 0.06, tailRound: 0.01,
  });
  const oxblood = new THREE.Color("#74222c");
  const scuff = new THREE.Color("#b98a86");
  const blotch = new THREE.Color("#4a3c18");
  const wrap = new THREE.Color("#1d1d1f");
  const wrapLight = new THREE.Color("#3a3a3d");
  // The lower edge of the head plate, in degrees, at a place along the head.
  function plateEdge(along) {
    return kit.lerp(24, 40, kit.smoothStep(0.84, 0.965, along)) - 16 * kit.smoothStep(0.9, 0.7, along);
  }
  assembleFish(THREE, kit, parts, {
    body, stations: 30, rings: 18, headFrom: 0.7, roughness: 0.36, metalness: 0.05,
    bend: { from: 0.12, swing: 0.17, wriggle: 0.03, isOnSide: true },
    detailAt(place, output) {
      const wide = kit.valueNoise(place.along * 24, place.degrees * 0.045 + place.sign * 25, parts.seed);
      const fine = kit.valueNoise(place.along * 62, place.degrees * 0.11 + place.sign * 25, parts.seed + 3);
      output.lerp(blotch, 0.72 * kit.smoothStep(0.5, 0.64, wide * 0.65 + fine * 0.35) * kit.smoothStep(-0.75, -0.35, place.vertical));
      const wrapLine = place.along + Math.sin(place.degrees * 0.05) * 0.006;
      const onWrap = kit.smoothStep(0.395, 0.4, wrapLine) * (1 - kit.smoothStep(0.475, 0.48, wrapLine));
      output.lerp(wrap, onWrap);
      const fold = Math.sin((place.along + place.degrees * 0.0004) * 420);
      output.lerp(wrapLight, onWrap * kit.smoothStep(0.3, 1, fold));
      const edge = plateEdge(place.along);
      const onPlate = kit.smoothStep(0.695, 0.698, place.along) * (1 - kit.smoothStep(0.965, 0.968, place.along)) * kit.smoothStep(edge, edge + 2, place.degrees);
      output.lerp(oxblood, onPlate);
      const wear = kit.valueNoise(place.along * 140, place.degrees * 0.22 + place.sign * 15, parts.seed);
      const nearEdge = 1 - kit.smoothStep(3, 9, place.degrees - edge);
      output.lerp(scuff, onPlate * kit.smoothStep(0.6, 0.76, wear) * kit.lerp(0.1, 0.85, nearEdge));
      return 0;
    },
    drawDetails(pen) {
      const border = [];
      for (let step = 0; step <= 12; step += 1) {
        const along = kit.lerp(0.697, 0.966, step / 12);
        border.push([along, plateEdge(along)]);
      }
      pen.line([[0.697, 90]].concat(border, [[0.966, 90]]), 2, "#2a0b10");
      pen.line([[0.79, 86], [0.79, plateEdge(0.79) + 3]], 1.6, "#3f1118");
      for (const along of [0.722, 0.765, 0.815, 0.86]) {
        pen.shape(ringOutline(along, plateEdge(along) + 11, 0.0062, 4.4, 10), "#2a0b10");
        pen.shape(ringOutline(along, plateEdge(along) + 11.6, 0.0044, 3.2, 10), "#c3c5c8");
      }
      drawGill(pen, 0.715, 0.022, -62, 6, "#2e2710", "#b8a45c");
    },
    addPieces(buckets) {
      addBullheadFins(THREE, kit, body, buckets);
      addBullheadFace(THREE, kit, body, buckets);
      addEyes(body, buckets, { along: 0.9, degrees: 21, radius: 0.0145, sunk: 0.35, iris: "#e5bd4c", rim: "#211b0c" });
    },
  });
}

// The bullhead's fins: a short back fin and side fins with stout spines, a
// fleshy little one before the tail, a long one below, and a square tail.
function addBullheadFins(THREE, kit, body, buckets) {
  const dark = makeFinColour(THREE, { base: "#7a6a3e", tip: "#4f473a", edge: "#b3a273", shade: 0.7 });
  const flesh = makeFinColour(THREE, { base: "#7d6c30", tip: "#4a4220", shade: 1 });
  addRidgeFin(body, buckets.fin, {
    side: "top", from: 0.535, to: 0.625, height: 0.105, shape: [[0, 0.5], [0.4, 0.8], [0.8, 1], [1, 0.95]], lean: 0.5, wave: 0, waves: 0, columns: 10, colourAt: dark,
  });
  addRidgeFin(body, buckets.fin, {
    side: "top", from: 0.17, to: 0.25, height: 0.04, shape: [[0, 0.8], [0.35, 1], [0.7, 0.6], [1, 0.1]], lean: 0.9, wave: 0, waves: 0, columns: 8, colourAt: flesh,
  });
  addRidgeFin(body, buckets.fin, {
    side: "bottom", from: 0.1, to: 0.37, height: 0.068, shape: [[0, 0.55], [0.3, 0.9], [0.7, 1], [1, 0.4]], lean: 0.5, wave: 0.004, waves: 2, columns: 24, colourAt: dark,
  });
  addTailFin(body, buckets.fin, {
    start: 0.012, lengths: [[0, 0.148], [0.12, 0.158], [0.3, 0.142], [0.5, 0.13], [0.7, 0.142], [0.88, 0.158], [1, 0.148]], spread: 0.5, cup: 0, columns: 20, colourAt: dark,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.69, degrees: -36, outward: [0.72, -0.12, 0.68], across: [-0.7, 0.35, 0.6], lengths: [[0, 0.055], [0.3, 0.09], [0.7, 0.12], [1, 0.128]],
    spread: 0.38, root: 0.012, cup: 0.006, columns: 12, colourAt: dark,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.43, degrees: -66, outward: [0.8, -0.4, 0.45], across: [0.4, 0.6, 0.5], lengths: [[0, 0.04], [0.3, 0.07], [0.6, 0.075], [1, 0.04]],
    spread: 0.42, root: 0.01, cup: 0.004, columns: 8, colourAt: dark,
  });
  const spine = frameAt(body, 0.625);
  const root = skinPoint(body, 0.625, 90, 1, 0.9);
  const tip = root.clone().addScaledVector(spine.up, 0.108).addScaledVector(spine.forward, -0.05);
  addTube(THREE, kit, buckets.solid, { points: [vectorToArray(root), vectorToArray(tip)], thick: 0.0075, thin: 0.002, segments: 3, rings: 6, base: "#6d6f73", tip: "#d9dbde" });
  for (const sign of [1, -1]) {
    const shoulder = skinPoint(body, 0.7, -34, sign, 0.9);
    const point = shoulder.clone().add(new THREE.Vector3(-0.062, -0.008, sign * 0.11));
    addTube(THREE, kit, buckets.solid, { points: [vectorToArray(shoulder), vectorToArray(point)], thick: 0.0075, thin: 0.002, segments: 3, rings: 6, base: "#6d6f73", tip: "#d9dbde" });
  }
}

// The bullhead's wide mouth and its eight whiskers: two on the snout, a long
// pair from the corners of the mouth, and four under the chin.
function addBullheadFace(THREE, kit, body, buckets) {
  const lipColour = new THREE.Color("#e6d9a0");
  const mouthColour = new THREE.Color("#2a1712");
  const jaw = makeBody(THREE, kit, {
    points: [[0.32, -0.041], [0.4, -0.038], [0.488, -0.03]],
    profile: [[0, 0.02, 0.022, 0.1], [0.5, 0.015, 0.02, 0.098], [1, 0.011, 0.014, 0.078]], noseRound: 0.42, tailRound: 0.1,
  });
  addLoft(jaw, buckets.solid, 4, 14, (along, degrees, output) => {
    output.copy(lipColour);
    if (degrees > 30) {
      output.copy(mouthColour);
    }
  });
  const whiskers = [
    { along: 0.965, degrees: 40, steps: [[0.016, 0.045, 0.008], [0.006, 0.09, 0.026]], thick: 0.0055 },
    { along: 0.955, degrees: -8, steps: [[0.018, -0.02, 0.05], [-0.015, -0.055, 0.1], [-0.07, -0.08, 0.14]], thick: 0.0078 },
    { along: 0.955, degrees: -58, steps: [[0.03, -0.045, 0.01], [0.035, -0.09, 0.025]], thick: 0.0056 },
    { along: 0.925, degrees: -52, steps: [[0.012, -0.045, 0.025], [-0.002, -0.088, 0.055]], thick: 0.0056 },
  ];
  for (const whisker of whiskers) {
    for (const sign of [1, -1]) {
      const start = skinPoint(body, whisker.along, whisker.degrees, sign, 0.9);
      const points = [vectorToArray(start)];
      for (const step of whisker.steps) {
        points.push([start.x + step[0], start.y + step[1], start.z + sign * step[2]]);
      }
      addTube(THREE, kit, buckets.solid, { points, thick: whisker.thick, thin: 0.0018, segments: 6, rings: 5, base: "#937c49", tip: "#756440" });
    }
  }
}

export const families = {
  "long-fare-eel": { build: buildFareTheeEel, flop: flopLongFish },
  "long-unagi": { build: buildUnagisBurden, flop: flopLongFish },
  "long-loach": { build: buildLoach, flop: flopLongFish },
  "long-burbot": { build: buildBurbot, flop: flopLongFish },
  "long-oarfish": { build: buildOarfish, flop: flopLongFish },
  "long-pike": { build: buildPike, flop: flopLongFish },
  "long-remora": { build: buildRemora, flop: flopLongFish, isFlat: true },
  "long-bullhead": { build: buildBullhead, flop: flopLongFish },
};

export const recipes = {
  "fare-thee-eel": {
    family: "long-fare-eel",
    colours: { back: "#5e6129", flank: "#98974a", belly: "#efe9b4", fin: "#8f8f3e", pattern: "#6d1f27", eye: "#e8c24a" },
    patterns: [{ type: "mottle", colour: "#4b4d1e", frequency: 9, strength: 0.35 }],
  },
  "unagi-s-burden": {
    family: "long-unagi",
    colours: { back: "#14161b", flank: "#1d2129", belly: "#f4f5f3", fin: "#14161b", pattern: "#1f4fd6", eye: "#cfd8e6" },
    patterns: [],
    glow: "#1f4fd6",
  },
  "loached-question": {
    family: "long-loach",
    colours: { back: "#2f5f9c", flank: "#c69a45", belly: "#f3e6bd", fin: "#3b6ea8", pattern: "#ff7a1c", eye: "#ffb347" },
    patterns: [],
  },
  "vexcaliburbot": {
    family: "long-burbot",
    colours: { back: "#2c4a3a", flank: "#838a4e", belly: "#eef0d2", fin: "#17505a", pattern: "#7df3ee", eye: "#7dfff2" },
    patterns: [],
    glow: "#3fd6d2",
  },
  "witheroarfish": {
    family: "long-oarfish",
    colours: { back: "#9fb0bd", flank: "#dfe7ec", belly: "#c9d4db", fin: "#d81b27", pattern: "#7dfbe0", eye: "#8dffe6" },
    patterns: [],
    glow: "#3fe8c4",
  },
  "pikelos-sg-v1-0-3": {
    family: "long-pike",
    colours: { back: "#4d4a26", flank: "#74783a", belly: "#f1e9c4", fin: "#c2562b", pattern: "#ff8d70", eye: "#ffd45c" },
    patterns: [{ type: "spots", colour: "#ecdf8e", cells: 19, rows: 6, minimumVertical: -0.62, maximumVertical: 0.6, radius: 0.4, from: 0.03, to: 0.8, chance: 0.86 }],
    glow: "#ff8d70",
  },
  "without-remora": {
    family: "long-remora",
    colours: { back: "#3f3335", flank: "#372c2f", belly: "#463a3b", fin: "#1c1719", pattern: "#e0ad3c", eye: "#ffcf5c" },
    patterns: [],
    glow: "#ff2f6d",
  },
  "bullheadstrong": {
    family: "long-bullhead",
    colours: { back: "#66582a", flank: "#ad9442", belly: "#f0e5b8", fin: "#2a2618", pattern: "#74222c", eye: "#e5bd4c" },
    patterns: [],
  },
};
