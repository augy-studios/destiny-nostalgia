// Fishing: our own long, thin fish. A trumpetfish, a tusk, a rock gunnel, a
// garfish, a garden eel, a ballyhoo, a green moray and a great barracuda, each
// wearing something of the Destiny 2 weapon it is named after.
//
// They are built the way long.js builds its fish: every body is a loft along a
// curved spine with a painted skin, fins are thin sheets with rays, and small
// solid things (jaws, teeth, eyes) share one mesh, as do the glowing ones. So a
// whole fish is only three or four meshes.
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

// How steeply a profile's `column` changes at one row, from its neighbours on
// both sides. Rows that lie closer together count for more, so a body stays
// smooth where a long stretch meets a short one.
function profileSlope(profile, index, column) {
  const row = profile[index];
  if (index === 0) {
    return (profile[1][column] - row[column]) / (profile[1][0] - row[0]);
  }
  const before = profile[index - 1];
  const stepBefore = row[0] - before[0];
  const slopeBefore = (row[column] - before[column]) / stepBefore;
  if (index === profile.length - 1) {
    return slopeBefore;
  }
  const after = profile[index + 1];
  const stepAfter = after[0] - row[0];
  const slopeAfter = (after[column] - row[column]) / stepAfter;
  return (slopeBefore * stepAfter + slopeAfter * stepBefore) / (stepBefore + stepAfter);
}

// Reads a profile at `along` with a smooth curve through its rows. Returns the
// values of a row without its first number.
function sampleProfile(profile, along) {
  let index = 0;
  while (index < profile.length - 2 && along > profile[index + 1][0]) {
    index += 1;
  }
  const start = profile[index];
  const end = profile[index + 1];
  const step = end[0] - start[0];
  const blend = (along - start[0]) / step;
  const squared = blend * blend;
  const cubed = squared * blend;
  const values = [];
  for (let column = 1; column < start.length; column += 1) {
    const value = (2 * cubed - 3 * squared + 1) * start[column] + (cubed - 2 * squared + blend) * step * profileSlope(profile, index, column)
      + (-2 * cubed + 3 * squared) * end[column] + (cubed - squared) * step * profileSlope(profile, index + 1, column);
    values.push(Math.max(value, 0.0005));
  }
  return values;
}

// The size of the body at `along`: { top, bottom, halfWidth, squareness }.
function sizeAt(body, along) {
  const unit = body.kit.clamp(along, 0, 1);
  const values = sampleProfile(body.profile, unit);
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
// close together on the rounded nose. The nearest one is moved to `headFrom`, so
// no two rings are so close that the light on the skin jumps between them.
function loftStations(body, stationCount, headFrom) {
  const stations = [];
  const noseStart = 1 - body.noseRound;
  if (body.tailRound > 0) {
    stations.push(0, body.tailRound * 0.35);
  }
  const spacing = (noseStart - body.tailRound) / stationCount;
  for (let index = 0; index <= stationCount; index += 1) {
    let along = body.tailRound + spacing * index;
    if (Math.abs(along - headFrom) <= spacing * 0.5) {
      along = headFrom;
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

// The rows of a fin: its own `rows`, or the usual ones.
function finRows(options) {
  if (options.rows !== undefined) {
    return options.rows;
  }
  return FIN_ROWS;
}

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
  addSheet(body.THREE, bucket, options.columns, finRows(options), pointAt, options.colourAt);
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
  addSheet(THREE, bucket, options.columns, finRows(options), pointAt, options.colourAt);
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
    rows: options.rows,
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

// Builds one long fish into the front group. `options`:
//   body         from makeBody()
//   stations, rings   how fine the loft is
//   headFrom     where the head starts (see makeUnwrap)
//   detailAt, drawDetails   the skin's own details (see paintSkin)
//   addPieces(buckets)      puts fins and small parts in buckets.fin, .solid and .glow
//   roughness, metalness    of the skin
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
/* Shared parts of the fish below                                       */
/* ------------------------------------------------------------------ */

// A Vector3 as [x, y, z].
function vectorToArray(vector) {
  return [vector.x, vector.y, vector.z];
}

// A place next to the spine at `along`: `up` and `forward` are distances from it.
function besideSpine(body, along, up, forward) {
  const frame = frameAt(body, along);
  return frame.centre.clone().addScaledVector(frame.up, up).addScaledVector(frame.forward, forward);
}

// 1 between `from` and `to`, 0 outside, with an edge `soft` wide.
function insideAmount(kit, from, to, soft, value) {
  return kit.smoothStep(from - soft, from + soft, value) * (1 - kit.smoothStep(to - soft, to + soft, value));
}

// Paint that has chipped off: 1 on the bare spots, 0 where it is whole. More of
// it is gone the higher `wear` is (0 to 1).
function chipAmount(kit, place, seed, wear) {
  const round = place.degrees * 0.07 + place.sign * 37;
  const wide = kit.valueNoise(place.along * 46, round, seed);
  const fine = kit.valueNoise(place.along * 130, round * 2.4, seed + 5);
  const level = wide * 0.65 + fine * 0.35;
  return kit.smoothStep(0.86 - wear * 0.5, 0.9 - wear * 0.5, level);
}

// A tube that follows the skin of both flanks, `lift` out from it. `path` is a
// list of [along, degrees].
function addSkinTubes(THREE, kit, body, bucket, options) {
  for (const sign of [1, -1]) {
    const points = [];
    for (const place of options.path) {
      const point = skinPoint(body, place[0], place[1], sign, 1);
      point.addScaledVector(skinDirection(body, place[0], place[1], sign), options.lift);
      points.push(vectorToArray(point));
    }
    addTube(THREE, kit, bucket, { points, thick: options.radius, thin: options.radius, segments: options.segments, rings: 5, base: options.base, tip: options.tip });
  }
}

// The one fin of an eel: along the back from `topFrom`, round the tail and
// back under the belly to `bottomFrom`.
function addEelFin(body, bucket, options) {
  const topColumns = options.topColumns;
  const tipColumns = 8;
  const bottomColumns = options.bottomColumns;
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
    let rootHeight = size.top;
    if (place.turn === 1) {
      start = options.bottomFrom;
      rootHeight = size.bottom;
    }
    let height = options.height * kit.smoothStep(0, 0.12, start - place.along) * kit.lerp(options.tipHeight, 1, kit.smoothStep(0, 0.2, place.along));
    if (column % 2 === 1) {
      height = height * 0.95;
    }
    const point = frame.centre.clone();
    point.addScaledVector(frame.up, Math.sin(angle) * (rootHeight * 0.88 + height * out));
    point.addScaledVector(frame.forward, Math.cos(angle) * (0.004 + height * 1.5 * out));
    // Round the tip the root starts well inside the body, so no gap shows.
    point.addScaledVector(frame.forward, 0.016 * (1 - out) * (1 - kit.smoothStep(0, 0.02, place.along)));
    // The edge trails back toward the tail a little, and ripples.
    point.addScaledVector(frame.forward, -height * 0.4 * out * Math.abs(Math.sin(angle)));
    point.addScaledVector(frame.side, Math.sin(column * 0.55) * options.wave * out);
    return point;
  }
  addSheet(body.THREE, bucket, total, finRows(options), pointAt, (unit, out, column, output) => {
    options.colourAt(placeOf(column).along, out, column, output);
  });
}

// A flat-sided block standing on the body: `outline` is its shape seen from the
// side as [forward, up] from the spine at `along`, going round, and it is
// `rootWidth` thick at its lowest corner and `tipWidth` at its highest.
function addSlab(body, bucket, options) {
  const THREE = body.THREE;
  const frame = frameAt(body, options.along);
  let lowest = options.outline[0][1];
  let highest = lowest;
  for (const corner of options.outline) {
    lowest = Math.min(lowest, corner[1]);
    highest = Math.max(highest, corner[1]);
  }
  // One corner of the block, on its +z (1) or -z (-1) face.
  function cornerAt(index, sign) {
    const corner = options.outline[index % options.outline.length];
    const width = body.kit.lerp(options.rootWidth, options.tipWidth, (corner[1] - lowest) / (highest - lowest));
    return frame.centre.clone().addScaledVector(frame.forward, corner[0]).addScaledVector(frame.up, corner[1]).addScaledVector(frame.side, sign * width);
  }
  const positions = [];
  const normals = [];
  const indices = [];
  const shades = [];
  // Adds one flat face; `outward` is any direction out of the block there.
  function addFace(corners, outward, shade) {
    const normal = corners[1].clone().sub(corners[0]).cross(corners[2].clone().sub(corners[0])).normalize();
    let ordered = corners;
    if (normal.dot(outward) < 0) {
      normal.negate();
      ordered = corners.slice().reverse();
    }
    const first = positions.length / 3;
    for (const corner of ordered) {
      positions.push(corner.x, corner.y, corner.z);
      normals.push(normal.x, normal.y, normal.z);
      shades.push(shade);
    }
    for (let index = 1; index < ordered.length - 1; index += 1) {
      indices.push(first, first + index, first + index + 1);
    }
  }
  const middle = new THREE.Vector3();
  for (let index = 0; index < options.outline.length; index += 1) {
    middle.add(cornerAt(index, 1)).add(cornerAt(index, -1));
  }
  middle.multiplyScalar(0.5 / options.outline.length);
  for (const sign of [1, -1]) {
    const face = [];
    for (let index = 0; index < options.outline.length; index += 1) {
      face.push(cornerAt(index, sign));
    }
    addFace(face, frame.side.clone().multiplyScalar(sign), 0);
  }
  for (let index = 0; index < options.outline.length; index += 1) {
    const face = [cornerAt(index, 1), cornerAt(index + 1, 1), cornerAt(index + 1, -1), cornerAt(index, -1)];
    const outward = face[0].clone().add(face[1]).add(face[2]).add(face[3]).multiplyScalar(0.25).sub(middle);
    addFace(face, outward, 1);
  }
  const sideColour = new THREE.Color(options.colour);
  const edgeColour = new THREE.Color(options.edge);
  addPiece(THREE, bucket, { positions, normals, indices }, (index, output) => {
    output.copy(sideColour).lerp(edgeColour, shades[index]);
  });
}

// A ring round the body from `from` to `to`, standing `lift` proud of the skin.
// colourAt(unit, degrees, output) colours it, unit 0 at its tail end.
function addCollar(body, bucket, options) {
  const THREE = body.THREE;
  const ringCount = options.rings;
  const rows = [[0, 0.5], [0, 1], [1, 1], [1, 0.5]];
  const positions = [];
  const normals = [];
  const indices = [];
  const places = [];
  const steps = [];
  for (let step = 0; step <= options.steps; step += 1) {
    steps.push([step / options.steps, 1]);
  }
  // The two ends slope down into the skin, so no gap shows.
  const profile = [rows[0]].concat(steps, [rows[3]]);
  profile.forEach((row, rowIndex) => {
    let slope = 0;
    if (rowIndex === 0) {
      slope = -1;
    }
    if (rowIndex === profile.length - 1) {
      slope = 1;
    }
    const along = body.kit.lerp(options.from, options.to, row[0]) + slope * options.bevel;
    const frame = frameAt(body, along);
    const size = sizeAt(body, along);
    let lift = options.lift;
    if (slope !== 0) {
      lift = -0.002;
    }
    const grown = { top: size.top + lift, bottom: size.bottom + lift, halfWidth: size.halfWidth + lift, squareness: size.squareness };
    for (let ring = 0; ring <= ringCount; ring += 1) {
      const radians = -HALF_CIRCLE / 2 + (ring / ringCount) * HALF_CIRCLE * 2;
      const point = ringPoint(frame, grown, radians, 1);
      const normal = new THREE.Vector3().addScaledVector(frame.up, Math.sin(radians) / grown.top).addScaledVector(frame.side, Math.cos(radians) / grown.halfWidth).normalize();
      normal.addScaledVector(frame.forward, slope * 0.8).normalize();
      positions.push(point.x, point.y, point.z);
      normals.push(normal.x, normal.y, normal.z);
      places.push({ unit: row[0], degrees: Math.asin(Math.sin(radians)) / DEGREE });
    }
  });
  const rowLength = ringCount + 1;
  for (let row = 0; row < profile.length - 1; row += 1) {
    for (let ring = 0; ring < ringCount; ring += 1) {
      const first = row * rowLength + ring;
      const ahead = first + rowLength;
      indices.push(first, ahead, first + 1, first + 1, ahead, ahead + 1);
    }
  }
  addPiece(THREE, bucket, { positions, normals, indices }, (index, output) => {
    options.colourAt(places[index].unit, places[index].degrees, output);
  });
}

// Two fin shapes used more than once: a swept back or belly fin as [unit, height],
// unit 0 at the tail end, and the leaf of a paired fin as [unit, length].
const SHAPE_SWEPT = [[0, 0.5], [0.3, 0.42], [0.6, 0.62], [0.88, 1], [1, 0.3]];
const LEAF_LENGTHS = [[0, 0.5], [0.2, 0.84], [0.5, 1], [0.8, 0.84], [1, 0.5]];

// The same row table with every length multiplied by `factor`.
function scaleRows(rows, factor) {
  return rows.map((row) => {
    return [row[0], row[1] * factor];
  });
}

/* ------------------------------------------------------------------ */
/* Atlantic trumpetfish                                                 */
/* ------------------------------------------------------------------ */

// Triumpetfish DX-PR: a stiff brown trumpetfish whose long snout wears the
// rocket launcher's worn purple panels and black muzzle with its ring of dots.
function buildTrumpetfish(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.4, 0.0], [-0.2, 0.03], [0.0, 0.034], [0.2, 0.014], [0.36, -0.014], [0.5, -0.032]],
    profile: [
      [0, 0.016, 0.016, 0.01, 1], [0.06, 0.018, 0.018, 0.014, 1], [0.15, 0.036, 0.036, 0.025, 1], [0.28, 0.048, 0.048, 0.036, 1], [0.48, 0.051, 0.051, 0.043, 1],
      [0.59, 0.049, 0.052, 0.043, 1], [0.66, 0.043, 0.049, 0.041, 1], [0.72, 0.031, 0.037, 0.031, 1], [0.8, 0.0245, 0.028, 0.022, 0.9], [0.92, 0.0255, 0.029, 0.022, 0.8],
      [0.965, 0.035, 0.037, 0.028, 0.7], [1, 0.043, 0.041, 0.034, 0.7],
    ],
    noseRound: 0.012, tailRound: 0.01,
  });
  const purple = new THREE.Color("#8a55c4");
  const purpleLight = new THREE.Color("#b48be0");
  const black = new THREE.Color("#1b191f");
  const metal = new THREE.Color("#7d7a86");
  const mouth = new THREE.Color("#3a1420");
  const pale = new THREE.Color("#ecc99b");
  const dark = new THREE.Color("#2a130b");
  assembleFish(THREE, kit, parts, {
    body, stations: 40, rings: 16, headFrom: 0.62, roughness: 0.4, metalness: 0.05,
    bend: { from: 0.12, swing: 0.13, wriggle: 0.02, isOnSide: true },
    detailAt(place, output) {
      // Pale lines from the gills to the tail, broken up a little.
      const nearest = Math.round((place.degrees - 8) / 28) * 28 + 8;
      const broken = kit.smoothStep(0.12, 0.3, kit.valueNoise(place.along * 17, nearest, parts.seed));
      const onBody = 1 - kit.smoothStep(0.665, 0.7, place.along);
      output.lerp(pale, (1 - kit.smoothStep(2.6, 5, Math.abs(place.degrees - nearest))) * onBody * broken * 0.85);
      // The dark bar at the root of the rear fins.
      output.lerp(dark, insideAmount(kit, 0.17, 0.215, 0.008, place.along) * 0.85);
      // The purple panels, with black seams between and worn edges.
      const onSnout = kit.smoothStep(0.72, 0.725, place.along);
      const step = (place.along - 0.724) / 0.0525;
      const toSeam = Math.abs(step - Math.round(step)) * 0.0525;
      const sideSeam = Math.abs(place.degrees + 12);
      const panel = kit.smoothStep(0.0026, 0.0044, toSeam) * kit.smoothStep(5, 8, sideSeam);
      const isWorn = chipAmount(kit, place, parts.seed + 2, kit.lerp(0.72, 0.36, kit.smoothStep(0.004, 0.014, toSeam)));
      output.lerp(black, onSnout);
      output.lerp(purple, onSnout * panel);
      output.lerp(purpleLight, onSnout * panel * kit.smoothStep(0.55, 0.95, place.vertical) * 0.7);
      output.lerp(metal, onSnout * panel * isWorn * 0.85);
      output.lerp(black, kit.smoothStep(0.93, 0.934, place.along));
      output.lerp(metal, insideAmount(kit, 0.982, 0.989, 0.001, place.along) * 0.6);
      output.lerp(mouth, kit.smoothStep(0.9975, 0.9985, place.along));
      return 0;
    },
    drawDetails(pen) {
      drawGill(pen, 0.622, 0.02, -58, 30, "#2a130b", "#e8c79c");
      for (let dot = 0; dot < 7; dot += 1) {
        pen.shape(ringOutline(0.958, -72 + dot * 24, 0.0048, 7, 10), "#e9def5");
      }
      // Two rows of small black spots on the back and one low on the side.
      for (let spot = 0; spot < 11; spot += 1) {
        pen.shape(ringOutline(0.27 + spot * 0.035, 50, 0.0042, 5, 8), "#1f0e08");
        pen.shape(ringOutline(0.285 + spot * 0.035, -34, 0.0038, 4.5, 8), "#1f0e08");
      }
    },
    addPieces(buckets) {
      addTrumpetfishFins(THREE, kit, body, buckets);
      addEyes(body, buckets, { along: 0.68, degrees: 26, radius: 0.0155, sunk: 0.32, iris: "#e8b85a", rim: "#2a130b" });
      const chin = skinPoint(body, 0.955, -90, 1, 0.9);
      addTube(THREE, kit, buckets.solid, {
        points: [vectorToArray(chin), [chin.x + 0.014, chin.y - 0.024, 0], [chin.x + 0.036, chin.y - 0.042, 0]], thick: 0.006, thin: 0.003, segments: 4, rings: 5, base: "#8a4a2a", tip: "#e8c08a",
      });
      addMuzzleDots(THREE, body, buckets);
    },
  });
}

// The ring of small dots on the face of the muzzle, round the mouth.
function addMuzzleDots(THREE, body, buckets) {
  const frame = frameAt(body, 1);
  for (let dot = 0; dot < 8; dot += 1) {
    const angle = ((dot + 0.5) / 8) * HALF_CIRCLE * 2;
    const centre = frame.centre.clone().addScaledVector(frame.up, Math.sin(angle) * 0.029).addScaledVector(frame.side, Math.cos(angle) * 0.0225).addScaledVector(frame.forward, -0.004);
    addDome(THREE, buckets.solid, centre, frame.forward, 0.0052, [[0, "#f1e7fb"], [0.8, "#e0cff2"], [1.5, "#a78cc4"]], 8);
  }
}

// The trumpetfish's fins: a row of ten separate spines, matching soft fins far
// back with a black bar at the root, and a rounded tail with two dark spots.
function addTrumpetfishFins(THREE, kit, body, buckets) {
  const amber = new THREE.Color("#c98a4e");
  const pale = new THREE.Color("#f0d3a2");
  const dark = new THREE.Color("#2a130b");
  // A clear fin with rays and a dark root.
  const softColour = (unit, out, column, output) => {
    output.copy(amber).lerp(pale, out);
    if (column % 2 === 1) {
      output.multiplyScalar(0.8);
    }
    if (out < 0.35) {
      output.copy(dark);
    }
  };
  for (const side of ["top", "bottom"]) {
    addRidgeFin(body, buckets.fin, {
      side, from: 0.15, to: 0.275, height: 0.1, shape: [[0, 0.4], [0.4, 0.75], [0.8, 1], [1, 0.45]], lean: 0.55, wave: 0, waves: 0, columns: 14, rows: [0, 0.3, 0.42, 0.8, 1], colourAt: softColour,
    });
  }
  const spineColour = makeFinColour(THREE, { base: "#8c4526", tip: "#f2cf9a", shade: 1 });
  for (let spine = 0; spine < 10; spine += 1) {
    const from = 0.31 + spine * 0.0285;
    addRidgeFin(body, buckets.fin, {
      side: "top", from, to: from + 0.02, height: 0.046, shape: [[0, 0.12], [0.5, 0.5], [1, 1]], lean: 0.75, wave: 0, waves: 0, columns: 2, rows: [0, 0.5, 1], colourAt: spineColour,
    });
  }
  addTailFin(body, buckets.fin, {
    start: 0.012, lengths: [[0, 0.075], [0.25, 0.105], [0.5, 0.125], [0.75, 0.105], [1, 0.075]], spread: 0.56, cup: 0, columns: 18, rows: [0, 0.3, 0.42, 0.62, 0.72, 1],
    colourAt(unit, out, column, output) {
      output.copy(amber).lerp(pale, out);
      if (column % 2 === 1) {
        output.multiplyScalar(0.82);
      }
      if (Math.abs(Math.abs(unit - 0.5) - 0.25) < 0.09 && out > 0.35 && out < 0.65) {
        output.copy(dark);
      }
    },
  });
  const clearFin = makeFinColour(THREE, { base: "#a86438", tip: "#f0cf9c" });
  addPairedFins(body, buckets.fin, {
    along: 0.59, degrees: -8, outward: [0.85, 0.05, 0.5], across: [0.1, 1, 0.1], lengths: scaleRows(LEAF_LENGTHS, 0.066), spread: 0.6, root: 0.012, cup: 0.006, columns: 10, rows: [0, 0.6, 1], colourAt: clearFin,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.42, degrees: -66, outward: [0.8, -0.5, 0.35], across: [0.4, 0.7, 0.3], lengths: scaleRows(LEAF_LENGTHS, 0.05), spread: 0.4, root: 0.008, cup: 0.003, columns: 6, rows: [0, 0.6, 1], colourAt: clearFin,
  });
}

/* ------------------------------------------------------------------ */
/* Tusk                                                                 */
/* ------------------------------------------------------------------ */

// Tusk of the Pit: a tusk with the Hive husk's pitted bone for a jaw, and its
// two long blades as the tusks the real fish doesn't have.
function buildTusk(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.4, 0.035], [-0.26, 0.04], [-0.08, 0.004], [0.12, -0.012], [0.3, 0.0], [0.46, 0.0]],
    profile: [
      [0, 0.026, 0.026, 0.01], [0.08, 0.036, 0.037, 0.021], [0.3, 0.066, 0.068, 0.046], [0.55, 0.086, 0.092, 0.068], [0.74, 0.089, 0.096, 0.078],
      [0.86, 0.081, 0.08, 0.08], [0.94, 0.064, 0.062, 0.071], [1, 0.042, 0.044, 0.052],
    ],
    noseRound: 0.055, tailRound: 0.01,
  });
  const bone = new THREE.Color("#efe5ca");
  const boneShade = new THREE.Color("#a5977a");
  const pit = new THREE.Color("#3a3024");
  const blotch = new THREE.Color("#54402a");
  assembleFish(THREE, kit, parts, {
    body, stations: 32, rings: 18, headFrom: 0.72, roughness: 0.36, metalness: 0.05,
    bend: { from: 0.14, swing: 0.16, wriggle: 0.04, isOnSide: true },
    detailAt(place, output) {
      const wide = kit.valueNoise(place.along * 13, place.degrees * 0.03 + place.sign * 21, parts.seed);
      output.lerp(blotch, kit.smoothStep(0.52, 0.7, wide) * kit.smoothStep(-0.5, 0.1, place.vertical) * 0.45);
      // The bone covers the jaw and cheek; its upper edge is jagged.
      const step = place.along / 0.036;
      const saw = Math.abs(step - Math.floor(step) - 0.5) * 2;
      const edge = kit.lerp(-52, 0, kit.smoothStep(0.765, 0.85, place.along)) + saw * 15;
      const onBone = kit.smoothStep(0.765, 0.772, place.along) * (1 - kit.smoothStep(edge - 1.5, edge + 1.5, place.degrees));
      const nearEdge = onBone * kit.smoothStep(edge - 8, edge - 3, place.degrees);
      output.lerp(bone, onBone);
      const grain = kit.valueNoise(place.along * 60, place.degrees * 0.06, parts.seed + 4);
      output.lerp(boneShade, onBone * kit.smoothStep(0.45, 0.85, grain) * 0.7);
      output.lerp(pit, nearEdge * 0.55);
      return 0;
    },
    drawDetails(pen) {
      drawGill(pen, 0.752, 0.018, -66, 36, "#33271a", "#d9c49a");
      const holes = [[0.798, -46, 1], [0.818, -26, 1.1], [0.826, -56, 1.1], [0.845, -38, 1.3], [0.85, -12, 1.2], [0.872, -58, 1.2], [0.876, -28, 1.3], [0.9, -46, 1.1], [0.905, -72, 1], [0.928, -58, 1], [0.846, -80, 1.1], [0.952, -66, 0.8], [0.93, -34, 0.9]];
      for (const hole of holes) {
        pen.shape(ringOutline(hole[0], hole[1], 0.0078 * hole[2], 6.4 * hole[2], 10), "#8c7d60");
        pen.shape(ringOutline(hole[0] + 0.001, hole[1] + 1, 0.0056 * hole[2], 4.7 * hole[2], 10), "#231b12");
      }
      pen.line([[0.997, -6], [0.965, -10], [0.93, -13], [0.9, -20]], 3.4, "#241a10");
      pen.line([[0.997, 2], [0.965, -2], [0.93, -5], [0.9, -12]], 2.2, "#c9ae7c");
    },
    addPieces(buckets) {
      addTuskFins(THREE, kit, body, buckets);
      addEyes(body, buckets, { along: 0.905, degrees: 36, radius: 0.0215, sunk: 0.36, iris: "#d9b765", rim: "#2c2115" });
      const chin = skinPoint(body, 0.955, -90, 1, 0.9);
      addTube(THREE, kit, buckets.solid, {
        points: [vectorToArray(chin), [chin.x + 0.008, chin.y - 0.034, 0], [chin.x + 0.032, chin.y - 0.066, 0]], thick: 0.0075, thin: 0.0024, segments: 5, rings: 6, base: "#8d6f47", tip: "#e8d2a4",
      });
      for (const sign of [1, -1]) {
        const root = skinPoint(body, 0.932, -34, sign, 0.8);
        addTube(THREE, kit, buckets.solid, {
          points: [vectorToArray(root), [root.x + 0.024, root.y - 0.006, root.z + sign * 0.026], [root.x + 0.046, root.y + 0.026, root.z + sign * 0.038], [root.x + 0.044, root.y + 0.078, root.z + sign * 0.034]],
          thick: 0.018, thin: 0.0012, segments: 8, rings: 8, base: "#9c8b69", tip: "#fbf5e2",
        });
      }
    },
  });
}

// The tusk's fins: one low fin along the back and one below that both nearly
// reach the round tail, all three with a dark band and a bright white edge.
function addTuskFins(THREE, kit, body, buckets) {
  const rows = [0, 0.42, 0.52, 0.76, 0.8, 1];
  const base = new THREE.Color("#96784d");
  const dark = new THREE.Color("#241c14");
  const white = new THREE.Color("#fbfaf2");
  const bandedColour = (unit, out, column, output) => {
    output.copy(base);
    if (column % 2 === 1) {
      output.multiplyScalar(0.8);
    }
    if (out > 0.45) {
      output.copy(dark);
    }
    if (out > 0.78) {
      output.copy(white);
    }
  };
  addRidgeFin(body, buckets.fin, {
    side: "top", from: 0.035, to: 0.72, height: 0.062, shape: [[0, 0.75], [0.1, 1], [0.6, 0.95], [0.92, 0.85], [1, 0.2]], lean: 0.35, wave: 0.004, waves: 4, columns: 34, rows, colourAt: bandedColour,
  });
  addRidgeFin(body, buckets.fin, {
    side: "bottom", from: 0.035, to: 0.46, height: 0.058, shape: [[0, 0.75], [0.15, 1], [0.6, 0.95], [0.92, 0.8], [1, 0.2]], lean: 0.35, wave: 0.004, waves: 3, columns: 22, rows, colourAt: bandedColour,
  });
  addTailFin(body, buckets.fin, {
    start: 0.014, lengths: [[0, 0.082], [0.25, 0.112], [0.5, 0.124], [0.75, 0.112], [1, 0.082]], spread: 0.72, cup: 0, columns: 18, rows, colourAt: bandedColour,
  });
  const plain = makeFinColour(THREE, { base: "#86693f", tip: "#d9bf8c" });
  addPairedFins(body, buckets.fin, {
    along: 0.715, degrees: -14, outward: [0.85, -0.02, 0.5], across: [0.1, 1, 0.15], lengths: scaleRows(LEAF_LENGTHS, 0.11), spread: 0.62, root: 0.016, cup: 0.01, columns: 12, rows: [0, 0.6, 1], colourAt: plain,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.765, degrees: -70, outward: [0.75, -0.6, 0.35], across: [0.5, 0.6, 0.3], lengths: scaleRows(LEAF_LENGTHS, 0.075), spread: 0.32, root: 0.008, cup: 0.003, columns: 6, rows: [0, 0.6, 1], colourAt: plain,
  });
}

/* ------------------------------------------------------------------ */
/* Rock gunnel (butterfish)                                             */
/* ------------------------------------------------------------------ */

const GUNNEL_SPOTS = 12;
const GUNNEL_SPOT_FROM = 0.12;
const GUNNEL_SPOT_STEP = 0.058;

// Butlerfish RS/2: a ribbon-flat gunnel with its row of ringed black spots,
// wrapped in the machine gun's olive barrel bands, with the carry handle
// standing on its back between them.
function buildGunnel(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.5, -0.09], [-0.42, -0.02], [-0.3, 0.05], [-0.15, 0.04], [0.0, -0.035], [0.14, -0.075], [0.28, -0.045], [0.4, 0.015], [0.5, 0.03]],
    profile: [
      [0, 0.026, 0.026, 0.008], [0.1, 0.042, 0.042, 0.015], [0.35, 0.062, 0.062, 0.025], [0.7, 0.066, 0.066, 0.032], [0.86, 0.058, 0.058, 0.033],
      [0.94, 0.045, 0.043, 0.03], [1, 0.03, 0.025, 0.021],
    ],
    noseRound: 0.035, tailRound: 0.01,
  });
  const olive = new THREE.Color("#6f7d3a");
  const oliveLight = new THREE.Color("#94a354");
  const black = new THREE.Color("#1d1f1b");
  const metal = new THREE.Color("#9aa0a0");
  const crimson = new THREE.Color("#8f3018");
  assembleFish(THREE, kit, parts, {
    body, stations: 44, rings: 16, headFrom: 0.84, roughness: 0.3, metalness: 0.05,
    bend: { from: 0.3, swing: 0.16, wriggle: 0.07, isOnSide: true },
    detailAt(place, output) {
      // Soft crimson bars and freckles, as on a gunnel among the weed.
      const bar = Math.sin(place.along * 105 + place.degrees * 0.018);
      const cloud = kit.valueNoise(place.along * 40, place.degrees * 0.05 + place.sign * 17, parts.seed);
      output.lerp(crimson, kit.smoothStep(0.15, 0.95, bar) * (0.22 + cloud * 0.5) * kit.smoothStep(-0.85, -0.2, place.vertical) * (1 - kit.smoothStep(0.86, 0.9, place.along)));
      for (const band of [[0.335, 0.4], [0.61, 0.675]]) {
        const onBand = insideAmount(kit, band[0], band[1], 0.0012, place.along);
        const onRim = onBand - insideAmount(kit, band[0] + 0.009, band[1] - 0.009, 0.0012, place.along);
        const isWorn = chipAmount(kit, place, parts.seed + 3, 0.32);
        output.lerp(olive, onBand);
        output.lerp(oliveLight, onBand * insideAmount(kit, 0.1, 0.62, 0.15, place.vertical) * 0.8);
        output.lerp(metal, onBand * isWorn * 0.75);
        output.lerp(black, onRim);
      }
      return 0;
    },
    drawDetails(pen) {
      for (let spot = 0; spot < GUNNEL_SPOTS; spot += 1) {
        const along = GUNNEL_SPOT_FROM + spot * GUNNEL_SPOT_STEP;
        const isOnBand = (along > 0.32 && along < 0.415) || (along > 0.595 && along < 0.69);
        if (!isOnBand) {
          pen.shape(ringOutline(along, 57, 0.0165, 24, 16), "#fff8e6");
          pen.shape(ringOutline(along, 58, 0.0112, 17, 16), "#120d0a");
        }
      }
      for (const along of [0.3675, 0.6425]) {
        pen.shape(ringOutline(along, 4, 0.008, 9, 12), "#1d1f1b");
        pen.shape(ringOutline(along, 4, 0.0045, 5, 12), "#b7bdbb");
      }
      drawGill(pen, 0.862, 0.012, -58, 34, "#4a1c0c", "#f3c676");
      pen.line([[0.955, 78], [0.95, 40], [0.944, 0], [0.934, -46]], 5, "#5c2412");
      pen.line([[0.999, 4], [0.986, -6], [0.976, -20]], 2.6, "#3a1408");
    },
    addPieces(buckets) {
      addGunnelFins(THREE, kit, body, buckets);
      addEyes(body, buckets, { along: 0.95, degrees: 26, radius: 0.0155, sunk: 0.3, iris: "#ffce5a", rim: "#3a1408" });
      addCarryHandle(THREE, kit, body, buckets);
    },
  });
}

// The machine gun's carry handle: two metal posts out of the back, and a black
// grip with metal ends between them.
function addCarryHandle(THREE, kit, body, buckets) {
  const points = [];
  for (const place of [[0.418, 0.045], [0.426, 0.105], [0.446, 0.128], [0.505, 0.128], [0.564, 0.128], [0.584, 0.105], [0.592, 0.045]]) {
    points.push(vectorToArray(besideSpine(body, place[0], place[1], 0)));
  }
  addTube(THREE, kit, buckets.solid, { points, thick: 0.0085, thin: 0.0085, segments: 22, rings: 7, base: "#a5abab", tip: "#a5abab" });
  const grip = [];
  for (const along of [0.462, 0.505, 0.548]) {
    grip.push(vectorToArray(besideSpine(body, along, 0.128, 0)));
  }
  addTube(THREE, kit, buckets.solid, { points: grip, thick: 0.0125, thin: 0.0125, segments: 3, rings: 8, base: "#23251f", tip: "#23251f" });
}

// The gunnel's fins: a low spiny one the whole length of the back, one under the rear half, a small round tail and tiny
// side fins.
function addGunnelFins(THREE, kit, body, buckets) {
  const amber = new THREE.Color("#a8621f");
  const gold = new THREE.Color("#efc468");
  addRidgeFin(body, buckets.fin, {
    side: "top", from: 0.02, to: 0.87, height: 0.03, shape: [[0, 0.8], [0.1, 1], [0.9, 0.9], [1, 0.3]], lean: 0.5, wave: 0.003, waves: 5, columns: 68, rows: [0, 0.6, 1],
    colourAt(unit, out, column, output) {
      output.copy(amber).lerp(gold, out);
      if (column % 2 === 1) {
        output.multiplyScalar(0.78);
      }
    },
  });
  const lowerFin = makeFinColour(THREE, { base: "#a8621f", tip: "#efc468" });
  addRidgeFin(body, buckets.fin, {
    side: "bottom", from: 0.02, to: 0.47, height: 0.028, shape: [[0, 0.8], [0.1, 1], [0.9, 0.9], [1, 0.3]], lean: 0.5, wave: 0.003, waves: 3, columns: 32, rows: [0, 0.6, 1], colourAt: lowerFin,
  });
  addTailFin(body, buckets.fin, {
    start: 0.012, lengths: [[0, 0.058], [0.25, 0.076], [0.5, 0.083], [0.75, 0.076], [1, 0.058]], spread: 0.55, cup: 0, columns: 14, rows: [0, 0.6, 1], colourAt: lowerFin,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.84, degrees: -26, outward: [0.85, -0.1, 0.5], across: [0.1, 1, 0.1], lengths: scaleRows(LEAF_LENGTHS, 0.055), spread: 0.6, root: 0.01, cup: 0.006, columns: 8, rows: [0, 0.6, 1], colourAt: lowerFin,
  });
}

/* ------------------------------------------------------------------ */
/* Garfish and ballyhoo                                                 */
/* ------------------------------------------------------------------ */

// Garfish-C: a green-backed silver garfish with its green beak a little open,
// plated behind the gills like the auto rifle: scuffed white with an orange
// flash and dark brown metal at both ends.
function buildGarfish(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.4, 0.03], [-0.22, 0.022], [0.0, 0.002], [0.2, -0.004], [0.36, 0.008], [0.52, 0.03]],
    profile: [
      [0, 0.014, 0.014, 0.009], [0.07, 0.02, 0.02, 0.014], [0.2, 0.037, 0.038, 0.025], [0.42, 0.048, 0.05, 0.038], [0.6, 0.049, 0.051, 0.041],
      [0.69, 0.046, 0.046, 0.039], [0.745, 0.036, 0.027, 0.033], [0.785, 0.022, 0.011, 0.023], [0.84, 0.0135, 0.007, 0.0155], [0.93, 0.009, 0.005, 0.0105], [1, 0.005, 0.003, 0.0055],
    ],
    noseRound: 0.012, tailRound: 0.01,
  });
  const teal = new THREE.Color("#0f8f80");
  const silver = new THREE.Color("#dfeaec");
  const shine = new THREE.Color("#ffffff");
  const white = new THREE.Color("#f2efe6");
  const orange = new THREE.Color("#ea4d1b");
  const brown = new THREE.Color("#3c2a21");
  const bone = new THREE.Color("#35b48c");
  assembleFish(THREE, kit, parts, {
    body, stations: 42, rings: 16, headFrom: 0.64, roughness: 0.22, metalness: 0.12,
    bend: { from: 0.12, swing: 0.15, wriggle: 0.02, isOnSide: true },
    detailAt(place, output) {
      // A sharp line between the green back and the silver side.
      const line = 0.42 + Math.sin(place.along * 60) * 0.015;
      const onBack = kit.smoothStep(line - 0.05, line + 0.05, place.vertical);
      output.lerp(silver, (1 - onBack) * kit.smoothStep(-0.75, -0.3, place.vertical));
      output.lerp(shine, insideAmount(kit, 0.02, 0.2, 0.06, place.vertical) * 0.7);
      output.lerp(teal, onBack);
      output.lerp(bone, kit.smoothStep(0.745, 0.8, place.along) * (0.4 + 0.6 * (1 - onBack)));
      const onPlate = insideAmount(kit, 0.4, 0.6, 0.0014, place.along);
      const onEnds = insideAmount(kit, 0.388, 0.402, 0.0012, place.along) + insideAmount(kit, 0.598, 0.612, 0.0012, place.along);
      const isWorn = chipAmount(kit, place, parts.seed, 0.3);
      output.lerp(white, onPlate);
      // The flash slants with the plate's front edge.
      const slant = place.along - place.degrees * 0.00028;
      const onFlash = insideAmount(kit, 0.488, 0.542, 0.0014, slant) * onPlate;
      output.lerp(orange, onFlash);
      output.lerp(brown, onPlate * isWorn * 0.75);
      output.lerp(brown, kit.clamp(onEnds, 0, 1));
      return 0;
    },
    drawDetails(pen) {
      drawGill(pen, 0.655, 0.014, -64, 40, "#1f4a4a", "#ffffff");
      pen.line([[0.404, -24], [0.596, -24]], 1.6, "#6d5b4c");
      pen.line([[0.404, 52], [0.48, 52]], 1.6, "#6d5b4c");
      for (const along of [0.414, 0.586]) {
        for (const degrees of [-48, 6, 60]) {
          pen.shape(ringOutline(along, degrees, 0.0036, 4.6, 8), "#5b4334");
        }
      }
      pen.line([[0.778, -40], [0.752, -30], [0.735, -34]], 2.2, "#15443e");
    },
    addPieces(buckets) {
      addGarfishFins(THREE, kit, body, buckets);
      addEyes(body, buckets, { along: 0.712, degrees: 24, radius: 0.0195, sunk: 0.34, iris: "#f4e6a4", rim: "#0e3f3c" });
      addGarfishBeak(THREE, kit, body, buckets);
    },
  });
}

// The garfish's lower jaw, a needle held a little open, and the small sharp
// teeth of both jaws.
function addGarfishBeak(THREE, kit, body, buckets) {
  const start = besideSpine(body, 0.715, -0.02, 0);
  const middle = besideSpine(body, 0.82, -0.0235, 0);
  const end = besideSpine(body, 1, -0.0335, 0.014);
  const jaw = makeBody(THREE, kit, {
    points: [vectorToArray(start), vectorToArray(middle), vectorToArray(end)],
    profile: [[0, 0.014, 0.022, 0.033], [0.2, 0.008, 0.014, 0.024], [0.45, 0.005, 0.0085, 0.0145], [1, 0.0035, 0.004, 0.0055]],
    noseRound: 0.03,
    tailRound: 0.08,
  });
  const green = new THREE.Color("#4cc79c");
  const pale = new THREE.Color("#eef6ee");
  const inside = new THREE.Color("#b8566a");
  addLoft(jaw, buckets.solid, 9, 10, (along, degrees, output) => {
    output.copy(pale).lerp(green, kit.smoothStep(0.15, 0.45, along));
    if (degrees > 45) {
      output.copy(inside);
    }
  });
  const upward = new THREE.Vector3(0.12, 1, 0);
  const downward = new THREE.Vector3(0.12, -1, 0);
  for (const sign of [1, -1]) {
    for (let tooth = 0; tooth < 9; tooth += 1) {
      const unit = tooth / 8;
      let length = kit.lerp(0.0125, 0.0085, unit);
      if (tooth % 2 === 1) {
        length = length * 0.72;
      }
      addTooth(THREE, buckets.solid, skinPoint(jaw, kit.lerp(0.36, 0.95, unit), 20, sign, 0.85), upward, 0.0022, length, "#ffffff");
      addTooth(THREE, buckets.solid, skinPoint(body, kit.lerp(0.81, 0.975, unit), -20, sign, 0.85), downward, 0.0022, length, "#ffffff");
    }
  }
}

// The garfish's fins: matching swept fins far back near a forked tail, and two
// small pairs.
function addGarfishFins(THREE, kit, body, buckets) {
  const green = makeFinColour(THREE, { base: "#17857a", tip: "#7fcfc0" });
  const clear = makeFinColour(THREE, { base: "#9cc7c4", tip: "#eef7f5" });
  addRidgeFin(body, buckets.fin, {
    side: "top", from: 0.065, to: 0.215, height: 0.082, shape: SHAPE_SWEPT, lean: 0.6, wave: 0, waves: 0, columns: 16, colourAt: green,
  });
  addRidgeFin(body, buckets.fin, {
    side: "bottom", from: 0.065, to: 0.235, height: 0.086, shape: SHAPE_SWEPT, lean: 0.6, wave: 0, waves: 0, columns: 16, colourAt: clear,
  });
  addTailFin(body, buckets.fin, {
    start: 0.012, lengths: [[0, 0.16], [0.1, 0.165], [0.3, 0.105], [0.5, 0.068], [0.7, 0.1], [0.9, 0.148], [1, 0.144]], spread: 0.7, cup: 0, columns: 24, colourAt: green,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.632, degrees: 6, outward: [0.82, 0.22, 0.5], across: [0.2, 1, 0.1], lengths: scaleRows(LEAF_LENGTHS, 0.075), spread: 0.36, root: 0.009, cup: 0.004, columns: 8, rows: [0, 0.6, 1], colourAt: clear,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.33, degrees: -64, outward: [0.8, -0.5, 0.35], across: [0.4, 0.7, 0.3], lengths: scaleRows(LEAF_LENGTHS, 0.052), spread: 0.34, root: 0.007, cup: 0.003, columns: 6, rows: [0, 0.6, 1], colourAt: clear,
  });
}

// Ballyhooked Mk.27: a silver ballyhoo with a red-tipped lower jaw far longer
// than the upper one. Its back wears the hand cannon's chipped teal paint, and
// a riveted metal shroud goes round the middle.
function buildBallyhoo(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.34, 0.012], [-0.2, 0.018], [-0.04, 0.012], [0.1, 0.0], [0.2, -0.006], [0.29, -0.01]],
    profile: [
      [0, 0.018, 0.018, 0.011], [0.08, 0.026, 0.026, 0.017], [0.28, 0.05, 0.052, 0.034], [0.55, 0.061, 0.065, 0.044], [0.76, 0.058, 0.061, 0.044],
      [0.87, 0.049, 0.046, 0.039], [0.93, 0.032, 0.02, 0.028], [0.97, 0.017, 0.01, 0.018], [1, 0.008, 0.006, 0.01],
    ],
    noseRound: 0.02, tailRound: 0.01,
  });
  const teal = new THREE.Color("#1f9aa2");
  const tealDark = new THREE.Color("#0d5a6b");
  const silver = new THREE.Color("#e2ebf0");
  const shine = new THREE.Color("#ffffff");
  const metal = new THREE.Color("#8b98a0");
  assembleFish(THREE, kit, parts, {
    body, stations: 34, rings: 16, headFrom: 0.72, roughness: 0.2, metalness: 0.15,
    bend: { from: 0.02, swing: 0.16, wriggle: 0.02, isOnSide: true },
    detailAt(place, output) {
      const line = 0.4;
      const onBack = kit.smoothStep(line - 0.04, line + 0.04, place.vertical);
      output.lerp(silver, (1 - onBack) * kit.smoothStep(-0.8, -0.35, place.vertical));
      output.lerp(shine, insideAmount(kit, 0.0, 0.2, 0.06, place.vertical) * 0.8);
      output.lerp(teal, onBack);
      output.lerp(tealDark, onBack * kit.smoothStep(0.72, 0.95, place.vertical) * 0.8);
      // Fine scales, as a lattice of lighter edges on the silver.
      const lattice = Math.sin(place.along * 250 + place.degrees * 0.16) * Math.sin(place.along * 250 - place.degrees * 0.16);
      output.lerp(metal, (1 - onBack) * kit.smoothStep(0.35, 0.8, lattice) * 0.3 * (1 - kit.smoothStep(0.78, 0.82, place.along)));
      // Chips along the edge of the paint, fewer higher up.
      const wear = kit.lerp(0.62, 0.2, kit.smoothStep(line, 0.85, place.vertical));
      output.lerp(metal, onBack * chipAmount(kit, place, parts.seed, wear) * 0.9);
      return 0;
    },
    drawDetails(pen) {
      drawGill(pen, 0.785, 0.022, -62, 30, "#33505e", "#ffffff");
      pen.line([[0.985, -30], [0.955, -28], [0.93, -36]], 2.4, "#28414d");
      // The dark line where paint meets silver.
      pen.line([[0.04, 23], [0.4, 23], [0.77, 22]], 1.4, "#0b4654");
    },
    addPieces(buckets) {
      addBallyhooFins(THREE, kit, body, buckets);
      addEyes(body, buckets, { along: 0.887, degrees: 18, radius: 0.024, sunk: 0.34, iris: "#f1f0d8", rim: "#17333d" });
      addBallyhooJaw(THREE, kit, body, buckets);
      addShroud(THREE, kit, body, buckets);
    },
  });
}

// The riveted grey-brown shroud round the ballyhoo's middle: a plate with
// darker rims and two rows of rivets.
function addShroud(THREE, kit, body, buckets) {
  const brown = new THREE.Color("#8a715a");
  const brownLight = new THREE.Color("#b39a7d");
  const rim = new THREE.Color("#4b3a2e");
  addCollar(body, buckets.solid, {
    from: 0.42, to: 0.565, lift: 0.0035, bevel: 0.006, steps: 8, rings: 20,
    colourAt(unit, degrees, output) {
      output.copy(brown).lerp(brownLight, insideAmount(kit, 0, 45, 25, degrees));
      if (unit < 0.05 || unit > 0.95) {
        output.copy(rim);
      }
    },
  });
  for (const along of [0.4485, 0.5365]) {
    for (const degrees of [-45, -15, 15, 45]) {
      for (const sign of [1, -1]) {
        const facing = skinDirection(body, along, degrees, sign);
        const centre = skinPoint(body, along, degrees, sign, 1).addScaledVector(facing, 0.0022);
        addDome(THREE, buckets.solid, centre, facing, 0.0056, [[0, "#f0dfc2"], [0.7, "#d9c3a2"], [1.5, "#5a4636"]], 5);
      }
    }
  }
}

// The ballyhoo's lower jaw: a long needle with a bright red tip.
function addBallyhooJaw(THREE, kit, body, buckets) {
  const jaw = makeBody(THREE, kit, {
    points: [[0.2, -0.032, 0], [0.27, -0.0275, 0], [0.37, -0.024, 0], [0.53, -0.012, 0]],
    profile: [[0, 0.018, 0.02, 0.031], [0.2, 0.012, 0.0145, 0.022], [0.4, 0.0085, 0.0095, 0.0135], [0.75, 0.0065, 0.0065, 0.0085], [1, 0.005, 0.005, 0.006]],
    noseRound: 0.03,
    tailRound: 0.08,
  });
  const silver = new THREE.Color("#e6eef2");
  const dark = new THREE.Color("#1d6f7c");
  const red = new THREE.Color("#f0231c");
  addLoft(jaw, buckets.solid, 12, 10, (along, degrees, output) => {
    output.copy(silver).lerp(dark, kit.smoothStep(0.2, 0.34, along) * kit.smoothStep(-60, 20, degrees));
    if (along > 0.76) {
      output.copy(red);
    }
  });
}

// The ballyhoo's fins: small matching ones far back, and a deeply forked tail
// with a longer lower lobe and an orange upper one.
function addBallyhooFins(THREE, kit, body, buckets) {
  const clear = makeFinColour(THREE, { base: "#7fb4bb", tip: "#e4f1f3" });
  const orange = new THREE.Color("#ff9420");
  const orangeTip = new THREE.Color("#ffc163");
  const slate = new THREE.Color("#3f8793");
  const slateTip = new THREE.Color("#b9dade");
  for (const side of ["top", "bottom"]) {
    addRidgeFin(body, buckets.fin, {
      side, from: 0.085, to: 0.235, height: 0.07, shape: SHAPE_SWEPT, lean: 0.6, wave: 0, waves: 0, columns: 14, colourAt: clear,
    });
  }
  addTailFin(body, buckets.fin, {
    start: 0.014, lengths: [[0, 0.225], [0.08, 0.235], [0.3, 0.12], [0.5, 0.06], [0.7, 0.1], [0.92, 0.172], [1, 0.166]], spread: 0.76, cup: 0, columns: 26,
    colourAt(unit, out, column, output) {
      if (unit > 0.5) {
        output.copy(orange).lerp(orangeTip, out);
      } else {
        output.copy(slate).lerp(slateTip, out);
      }
      if (column % 2 === 1) {
        output.multiplyScalar(0.8);
      }
    },
  });
  addPairedFins(body, buckets.fin, {
    along: 0.765, degrees: 6, outward: [0.8, 0.3, 0.5], across: [0.3, 1, 0.1], lengths: scaleRows(LEAF_LENGTHS, 0.085), spread: 0.36, root: 0.01, cup: 0.004, columns: 8, rows: [0, 0.6, 1], colourAt: clear,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.34, degrees: -64, outward: [0.8, -0.5, 0.35], across: [0.4, 0.7, 0.3], lengths: scaleRows(LEAF_LENGTHS, 0.058), spread: 0.4, root: 0.008, cup: 0.003, columns: 6, rows: [0, 0.6, 1], colourAt: clear,
  });
}

/* ------------------------------------------------------------------ */
/* Splendid garden eel                                                  */
/* ------------------------------------------------------------------ */

const GARDEN_EEL_BANDS = 25;

// Eelios HC1: a thin orange garden eel with narrow white bands, risen the way
// it stands out of the sand. The hand cannon's teal cylinder is the collar of
// its burrow, round the tail end.
function buildGardenEel(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.5, -0.12], [-0.4, -0.2], [-0.25, -0.235], [-0.1, -0.195], [0.0, -0.09], [0.035, 0.05], [0.09, 0.18], [0.2, 0.245], [0.32, 0.225], [0.41, 0.165]],
    profile: [[0, 0.009, 0.009, 0.009], [0.08, 0.019, 0.019, 0.018], [0.3, 0.026, 0.026, 0.025], [0.8, 0.0285, 0.0285, 0.028], [0.93, 0.032, 0.031, 0.031], [0.97, 0.029, 0.029, 0.029], [1, 0.022, 0.023, 0.023]],
    noseRound: 0.022, tailRound: 0.015,
  });
  const white = new THREE.Color("#fffdf2");
  const amber = new THREE.Color("#c4570c");
  const tailTip = new THREE.Color("#ffd98a");
  assembleFish(THREE, kit, parts, {
    body, stations: 60, rings: 14, headFrom: 0.88, roughness: 0.32, metalness: 0,
    bend: { from: 0.24, swing: 0.15, wriggle: 0.05, isOnSide: true },
    detailAt(place, output) {
      const step = place.along * GARDEN_EEL_BANDS + Math.sin(place.degrees * DEGREE) * 0.06;
      const distance = Math.abs(step - Math.round(step));
      const onBody = 1 - kit.smoothStep(0.965, 0.97, place.along);
      output.lerp(amber, (1 - kit.smoothStep(0.2, 0.27, distance)) * onBody * 0.75);
      output.lerp(white, (1 - kit.smoothStep(0.13, 0.17, distance)) * onBody);
      output.lerp(tailTip, 1 - kit.smoothStep(0.015, 0.03, place.along));
      return 0;
    },
    drawDetails(pen) {
      // The short mouth, turned up at the front.
      pen.line([[0.9995, 18], [0.99, -8], [0.977, -24]], 3, "#6a2c06");
      pen.shape(ringOutline(0.912, -12, 0.0032, 9, 10), "#6a2c06");
    },
    addPieces(buckets) {
      const pale = new THREE.Color("#ffd98a");
      const clear = new THREE.Color("#fff3cf");
      addEelFin(body, buckets.fin, {
        topFrom: 0.88, bottomFrom: 0.5, height: 0.0125, tipHeight: 1.3, wave: 0.0015, topColumns: 52, bottomColumns: 28, rows: [0, 1],
        colourAt(along, out, column, output) {
          output.copy(pale).lerp(clear, out);
          if (column % 2 === 1) {
            output.multiplyScalar(0.88);
          }
        },
      });
      const clearFin = makeFinColour(THREE, { base: "#ffc766", tip: "#fff0c4" });
      addPairedFins(body, buckets.fin, {
        along: 0.905, degrees: -6, outward: [0.85, 0.05, 0.5], across: [0.1, 1, 0.1], lengths: scaleRows(LEAF_LENGTHS, 0.03), spread: 0.5, root: 0.005, cup: 0.003, columns: 6, rows: [0, 1], colourAt: clearFin,
      });
      addEyes(body, buckets, { along: 0.968, degrees: 24, radius: 0.0165, sunk: 0.28, iris: "#fff6d8", rim: "#4a1d04" });
      addCylinderCollar(THREE, kit, body, buckets);
    },
  });
}

// The hand cannon's cylinder: a shiny teal drum with six flutes, between two
// grey steel rings.
function addCylinderCollar(THREE, kit, body, buckets) {
  const teal = new THREE.Color("#12a894");
  const tealLight = new THREE.Color("#6ff0d6");
  const tealDark = new THREE.Color("#0a5f5a");
  const steel = new THREE.Color("#8f979c");
  const steelLight = new THREE.Color("#cfd6d9");
  addCollar(body, buckets.solid, {
    from: 0.236, to: 0.312, lift: 0.019, bevel: 0.006, steps: 4, rings: 24,
    colourAt(unit, degrees, output) {
      const flute = Math.abs(Math.sin(degrees * DEGREE * 3));
      output.copy(teal).lerp(tealDark, kit.smoothStep(0.55, 0.95, flute));
      output.lerp(tealLight, 1 - kit.smoothStep(0.05, 0.4, flute));
    },
  });
  for (const ring of [[0.216, 0.231], [0.317, 0.332]]) {
    addCollar(body, buckets.solid, {
      from: ring[0], to: ring[1], lift: 0.0245, bevel: 0.004, steps: 1, rings: 20,
      colourAt(unit, degrees, output) {
        output.copy(steel).lerp(steelLight, insideAmount(kit, 5, 50, 20, degrees));
      },
    });
  }
}

/* ------------------------------------------------------------------ */
/* Green moray                                                          */
/* ------------------------------------------------------------------ */

// Commemoraytion: a thick green moray, mouth open, with the machine gun's white
// rails along both flanks, held by black clamps, and its mint light glowing
// under them and along the edge of the fin.
function buildMoray(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.46, 0.03], [-0.44, 0.13], [-0.34, 0.185], [-0.23, 0.12], [-0.14, -0.03], [-0.02, -0.135], [0.12, -0.13], [0.22, -0.03], [0.29, 0.075], [0.38, 0.125], [0.49, 0.12]],
    profile: [
      [0, 0.014, 0.014, 0.007], [0.06, 0.03, 0.03, 0.016], [0.25, 0.052, 0.052, 0.037], [0.5, 0.067, 0.066, 0.049], [0.72, 0.076, 0.073, 0.053],
      [0.82, 0.081, 0.068, 0.051], [0.89, 0.066, 0.045, 0.045], [0.94, 0.046, 0.022, 0.035], [0.975, 0.034, 0.014, 0.027], [1, 0.025, 0.012, 0.021],
    ],
    noseRound: 0.022, tailRound: 0.012,
  });
  const lime = new THREE.Color("#a9cf4e");
  const deep = new THREE.Color("#23481f");
  const palate = new THREE.Color("#c9686f");
  const mint = new THREE.Color("#8dffce");
  assembleFish(THREE, kit, parts, {
    body, stations: 46, rings: 16, headFrom: 0.8, roughness: 0.24, metalness: 0.08,
    bend: { from: 0.3, swing: 0.17, wriggle: 0.07, isOnSide: true },
    detailAt(place, output) {
      const cloud = kit.valueNoise(place.along * 22, place.degrees * 0.04 + place.sign * 13, parts.seed);
      output.lerp(lime, kit.smoothStep(0.5, 0.85, cloud) * 0.28);
      output.lerp(deep, kit.smoothStep(0.8, 0.98, place.vertical) * 0.6);
      // The roof of the open mouth.
      output.lerp(palate, kit.smoothStep(0.905, 0.915, place.along) * (1 - kit.smoothStep(-46, -40, place.degrees)));
      // The light under the rail, brightest at its middle line.
      const onStrip = insideAmount(kit, 0.1, 0.79, 0.008, place.along);
      const distance = Math.abs(place.degrees + 7);
      const core = (1 - kit.smoothStep(3.4, 6, distance)) * onStrip;
      const spread = (1 - kit.smoothStep(5, 26, distance)) * onStrip;
      output.lerp(mint, core);
      return Math.max(core, spread * 0.26);
    },
    drawDetails(pen) {
      const black = "#12161a";
      // Black clamps that hold the rail, each with a pale ice-blue panel.
      for (const along of [0.17, 0.33, 0.49, 0.65]) {
        pen.shape([[along, -20], [along + 0.05, -20], [along + 0.066, 50], [along + 0.016, 50]], black);
        pen.shape([[along + 0.0155, 20], [along + 0.0485, 20], [along + 0.0575, 44], [along + 0.0225, 44]], "#bfe6f7", "#24424f");
      }
      // The small round gill hole, and the folds behind the jaw.
      pen.shape(ringOutline(0.835, -4, 0.0085, 9, 14), "#0f1f10");
      pen.line([[0.868, -52], [0.862, -34], [0.866, -16]], 1.8, "#2c5426");
      pen.line([[0.883, -50], [0.878, -36], [0.881, -22]], 1.6, "#2c5426");
      pen.line([[0.999, -26], [0.97, -32], [0.93, -34], [0.9, -40]], 3, "#1c3a1a");
    },
    addPieces(buckets) {
      const green = new THREE.Color("#4f8a34");
      const pale = new THREE.Color("#b6e07a");
      addEelFin(body, buckets.fin, {
        topFrom: 0.835, bottomFrom: 0.52, height: 0.038, tipHeight: 0.75, wave: 0.006, topColumns: 50, bottomColumns: 30, rows: [0, 0.88, 1],
        colourAt(along, out, column, output) {
          output.copy(green).lerp(pale, out * 0.7);
          if (column % 2 === 1) {
            output.multiplyScalar(0.8);
          }
          if (out > 0.95) {
            output.copy(mint);
          }
        },
      });
      const rail = [];
      for (let step = 0; step <= 14; step += 1) {
        rail.push([kit.lerp(0.1, 0.79, step / 14), 8]);
      }
      addSkinTubes(THREE, kit, body, buckets.solid, { path: rail, lift: 0.0035, radius: 0.0088, segments: 30, base: "#eef3f2", tip: "#ffffff" });
      addEyes(body, buckets, { along: 0.952, degrees: 30, radius: 0.0145, sunk: 0.3, iris: "#9dffd6", rim: "#14240f", isGlowing: true });
      addMorayJaw(THREE, kit, body, buckets);
    },
  });
}

// The moray's open lower jaw with its pointed teeth, the upper teeth, and the
// two short tubes of its nostrils.
function addMorayJaw(THREE, kit, body, buckets) {
  const jaw = makeBody(THREE, kit, {
    points: [vectorToArray(besideSpine(body, 0.84, -0.03, 0)), vectorToArray(besideSpine(body, 0.92, -0.043, 0)), vectorToArray(besideSpine(body, 1, -0.062, -0.004))],
    profile: [[0, 0.02, 0.026, 0.038], [0.35, 0.014, 0.024, 0.036], [0.7, 0.008, 0.017, 0.028], [1, 0.006, 0.011, 0.018]],
    noseRound: 0.12,
    tailRound: 0.12,
  });
  const green = new THREE.Color("#7fae3c");
  const lip = new THREE.Color("#47782c");
  const inside = new THREE.Color("#b9525c");
  addLoft(jaw, buckets.solid, 8, 14, (along, degrees, output) => {
    output.copy(green).lerp(lip, kit.smoothStep(-40, 15, degrees));
    if (degrees > 40) {
      output.copy(inside);
    }
  });
  const upward = new THREE.Vector3(-0.15, 1, 0);
  const downward = new THREE.Vector3(-0.25, -1, 0);
  for (const sign of [1, -1]) {
    for (let tooth = 0; tooth < 6; tooth += 1) {
      const unit = tooth / 5;
      let length = 0.013;
      if (tooth % 2 === 1) {
        length = 0.02;
      }
      addTooth(THREE, buckets.solid, skinPoint(jaw, kit.lerp(0.5, 0.95, unit), 24, sign, 0.86), upward, 0.0036, length, "#fffdf0");
      addTooth(THREE, buckets.solid, skinPoint(body, kit.lerp(0.925, 0.992, unit), -34, sign, 0.86), downward, 0.0036, length, "#fffdf0");
    }
    const start = skinPoint(body, 0.99, 30, sign, 0.9);
    addTube(THREE, kit, buckets.solid, { points: [vectorToArray(start), [start.x + 0.01, start.y + 0.012, start.z + sign * 0.003]], thick: 0.0046, thin: 0.0034, segments: 1, rings: 5, base: "#5f9a36", tip: "#c6e87a" });
  }
}

/* ------------------------------------------------------------------ */
/* Great barracuda                                                      */
/* ------------------------------------------------------------------ */

// Forbearracuda: a great barracuda with the grenade launcher's jagged black
// slabs as a ridge down its back, its silver wire rails along the flanks and
// its one orange-red panel as the gill cover.
function buildBarracuda(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.36, 0.012], [-0.2, 0.014], [0.0, 0.006], [0.2, 0.0], [0.36, 0.0], [0.5, 0.004]],
    profile: [
      [0, 0.023, 0.023, 0.013], [0.08, 0.029, 0.029, 0.021], [0.28, 0.052, 0.052, 0.041], [0.52, 0.067, 0.066, 0.056], [0.7, 0.068, 0.065, 0.058],
      [0.79, 0.061, 0.053, 0.053], [0.86, 0.048, 0.032, 0.044], [0.92, 0.034, 0.018, 0.034], [0.97, 0.02, 0.01, 0.023], [1, 0.012, 0.006, 0.015],
    ],
    noseRound: 0.02, tailRound: 0.01,
  });
  const steel = new THREE.Color("#5f7f92");
  const silver = new THREE.Color("#dce6ea");
  const shine = new THREE.Color("#ffffff");
  const bar = new THREE.Color("#1d2b35");
  const orange = new THREE.Color("#ff5326");
  const orangeDark = new THREE.Color("#c22e10");
  assembleFish(THREE, kit, parts, {
    body, stations: 38, rings: 16, headFrom: 0.68, roughness: 0.2, metalness: 0.16,
    bend: { from: 0.12, swing: 0.16, wriggle: 0.02, isOnSide: true },
    detailAt(place, output) {
      const onBack = kit.smoothStep(0.3, 0.6, place.vertical);
      output.lerp(silver, (1 - onBack) * kit.smoothStep(-0.8, -0.4, place.vertical));
      output.lerp(steel, onBack * 0.5);
      output.lerp(shine, insideAmount(kit, -0.06, 0.12, 0.07, place.vertical) * 0.75);
      // About twenty dark bars that slant back as they go down the upper side.
      const step = (place.along + place.degrees * -0.00022) * 27;
      const distance = Math.abs(step - Math.round(step));
      const onBars = insideAmount(kit, 0.05, 0.7, 0.02, place.along) * kit.smoothStep(4, 16, place.degrees);
      output.lerp(bar, (1 - kit.smoothStep(0.17, 0.27, distance)) * onBars * 0.88);
      // The gill cover: smooth orange-red with a rounded back edge.
      const bow = 0.745 - Math.cos(kit.clamp((place.degrees + 8) / 58, -1, 1) * HALF_CIRCLE * 0.5) * 0.045;
      const onPanel = insideAmount(kit, bow, 0.812, 0.0014, place.along) * insideAmount(kit, -58, 40, 2, place.degrees);
      output.lerp(orangeDark, onPanel);
      output.lerp(orange, onPanel * insideAmount(kit, -44, 30, 8, place.degrees));
      return onPanel * 0.5;
    },
    drawDetails(pen) {
      const black = "#12161a";
      // Black blotches low toward the tail, no two sides of the row alike.
      const blotches = [[0.13, -28, 1], [0.19, -12, 0.8], [0.225, -40, 1.2], [0.29, -22, 1], [0.35, -46, 0.8], [0.385, -14, 1.1], [0.455, -36, 0.9], [0.52, -20, 0.7]];
      for (const blotch of blotches) {
        pen.shape(ringOutline(blotch[0], blotch[1], 0.0105 * blotch[2], 8.5 * blotch[2], 7), black);
      }
      pen.line([[0.812, 40], [0.816, 0], [0.812, -58]], 1.8, black);
      pen.line([[0.73, 36], [0.708, 16], [0.7, -8], [0.708, -34], [0.73, -56]], 2.2, black);
      pen.line([[0.726, 10], [0.797, 4]], 1.4, "#ffb08c", "#c2502a");
      pen.line([[0.999, -14], [0.95, -20], [0.9, -26], [0.862, -36]], 2.6, black);
    },
    addPieces(buckets) {
      addBarracudaFins(THREE, kit, body, buckets);
      addSlabRidge(body, buckets);
      const rail = [];
      for (let step = 0; step <= 8; step += 1) {
        rail.push([kit.lerp(0.13, 0.69, step / 8), 13]);
      }
      addSkinTubes(THREE, kit, body, buckets.solid, { path: rail, lift: 0.003, radius: 0.0046, segments: 14, base: "#f4f7f8", tip: "#ffffff" });
      addEyes(body, buckets, { along: 0.862, degrees: 30, radius: 0.0215, sunk: 0.34, iris: "#ffb24a", rim: "#0e1317" });
      addBarracudaJaw(THREE, kit, body, buckets);
    },
  });
}

// The ridge of overlapping black slabs, before and behind the first back fin.
// Each leans back over the next one, and they are not quite the same size.
function addSlabRidge(body, buckets) {
  const slabs = [
    [0.785, 0.03, 0.8], [0.745, 0.05, 1], [0.7, 0.038, 1.05], [0.655, 0.056, 1], [0.612, 0.04, 0.95],
    [0.47, 0.05, 0.95], [0.43, 0.034, 0.95], [0.388, 0.042, 0.85], [0.35, 0.024, 0.8],
  ];
  for (const slab of slabs) {
    const root = sizeAt(body, slab[0]).top * 0.82;
    const reach = sizeAt(body, slab[0]).top - root + slab[1];
    const long = 0.026 * slab[2];
    addSlab(body, buckets.solid, {
      along: slab[0],
      outline: [[long, root], [long * 0.7, root + reach * 0.5], [-long * 0.5, root + reach], [-long * 1.65, root + reach * 0.92], [-long * 1.1, root + reach * 0.4], [-long * 1.2, root]],
      rootWidth: 0.0205 * slab[2],
      tipWidth: 0.0065 * slab[2],
      colour: "#3a4149",
      edge: "#8d99a2",
    });
  }
}

// The barracuda's fins, dark with pale tips: two far apart on the back, the
// rear one over the matching fin below, small pairs, and a broad forked tail
// with a double-curved rear edge.
function addBarracudaFins(THREE, kit, body, buckets) {
  const finColour = makeFinColour(THREE, { base: "#3f5563", tip: "#587283", edge: "#f7faf9", shade: 0.72 });
  const rows = [0, 0.82, 0.9, 1];
  addRidgeFin(body, buckets.fin, {
    side: "top", from: 0.505, to: 0.585, height: 0.085, shape: [[0, 0.3], [0.5, 0.65], [0.9, 1], [1, 0.5]], lean: 0.6, wave: 0, waves: 0, columns: 10, rows, colourAt: finColour,
  });
  for (const side of ["top", "bottom"]) {
    addRidgeFin(body, buckets.fin, {
      side, from: 0.18, to: 0.3, height: 0.095, shape: [[0, 0.5], [0.3, 0.44], [0.6, 0.64], [0.88, 1], [1, 0.3]], lean: 0.6, wave: 0, waves: 0, columns: 14, rows, colourAt: finColour,
    });
  }
  addTailFin(body, buckets.fin, {
    start: 0.014, lengths: [[0, 0.21], [0.08, 0.218], [0.22, 0.158], [0.34, 0.142], [0.44, 0.122], [0.5, 0.098], [0.56, 0.122], [0.66, 0.142], [0.78, 0.158], [0.92, 0.218], [1, 0.21]],
    spread: 0.78, cup: 0, columns: 28, rows, colourAt: finColour,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.665, degrees: -20, outward: [0.85, -0.1, 0.45], across: [0.15, 1, 0.1], lengths: scaleRows(LEAF_LENGTHS, 0.085), spread: 0.4, root: 0.011, cup: 0.005, columns: 8, rows: [0, 0.8, 0.92, 1], colourAt: finColour,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.56, degrees: -68, outward: [0.8, -0.5, 0.35], across: [0.4, 0.7, 0.3], lengths: scaleRows(LEAF_LENGTHS, 0.066), spread: 0.36, root: 0.008, cup: 0.003, columns: 6, rows: [0, 0.8, 0.92, 1], colourAt: finColour,
  });
}

// The barracuda's lower jaw, jutting past the upper one, and the large uneven
// fangs of both.
function addBarracudaJaw(THREE, kit, body, buckets) {
  const jaw = makeBody(THREE, kit, {
    points: [[0.29, -0.028, 0], [0.37, -0.033, 0], [0.45, -0.031, 0], [0.532, -0.021, 0]],
    profile: [[0, 0.02, 0.022, 0.044], [0.4, 0.011, 0.02, 0.037], [0.75, 0.0075, 0.014, 0.027], [1, 0.006, 0.01, 0.018]],
    noseRound: 0.13,
    tailRound: 0.1,
  });
  const silver = new THREE.Color("#dfe8ea");
  const grey = new THREE.Color("#5b7280");
  const inside = new THREE.Color("#8a2f38");
  addLoft(jaw, buckets.solid, 8, 14, (along, degrees, output) => {
    output.copy(silver).lerp(grey, kit.smoothStep(-40, 10, degrees));
    if (degrees > 42) {
      output.copy(inside);
    }
  });
  const upward = new THREE.Vector3(0.1, 1, 0);
  const downward = new THREE.Vector3(-0.1, -1, 0);
  const fangs = [0.013, 0.021, 0.015, 0.026, 0.014, 0.03];
  for (const sign of [1, -1]) {
    fangs.forEach((length, index) => {
      const unit = index / (fangs.length - 1);
      addTooth(THREE, buckets.solid, skinPoint(jaw, kit.lerp(0.45, 0.94, unit), 26, sign, 0.84), upward, 0.0038, length, "#ffffff");
      addTooth(THREE, buckets.solid, skinPoint(body, kit.lerp(0.9, 0.985, unit), -26, sign, 0.84), downward, 0.0036, length * 0.72, "#ffffff");
    });
  }
}

// The fish whose bodies wind up and down lie flat on their sides: tipped any
// further, the ends of the winds would sink into the bank.
const LIES_FLAT = Math.PI / 2;

export const families = {
  "slim-trumpetfish": { build: buildTrumpetfish, flop: flopLongFish },
  "slim-tusk": { build: buildTusk, flop: flopLongFish },
  "slim-gunnel": { build: buildGunnel, flop: flopLongFish, restTilt: LIES_FLAT, restHeight: 0.05 },
  "slim-garfish": { build: buildGarfish, flop: flopLongFish },
  "slim-garden-eel": { build: buildGardenEel, flop: flopLongFish, restTilt: LIES_FLAT, restHeight: 0.045 },
  "slim-ballyhoo": { build: buildBallyhoo, flop: flopLongFish },
  "slim-moray": { build: buildMoray, flop: flopLongFish, restTilt: LIES_FLAT, restHeight: 0.06 },
  "slim-barracuda": { build: buildBarracuda, flop: flopLongFish },
};

export const recipes = {
  "triumpetfish-dx-pr": {
    family: "slim-trumpetfish",
    colours: { back: "#7a3a1f", flank: "#a4552f", belly: "#d09a66", fin: "#c98a4e", pattern: "#8a55c4", eye: "#e8b85a" },
    patterns: [{ type: "mottle", colour: "#5c2a16", strength: 0.45, frequency: 9 }],
  },
  "tusk-of-the-pit": {
    family: "slim-tusk",
    colours: { back: "#7a5c36", flank: "#a88756", belly: "#e4d3a8", fin: "#96784d", pattern: "#ddd2b6", eye: "#d9b765" },
    patterns: [],
  },
  "butlerfish-rs-2": {
    family: "slim-gunnel",
    colours: { back: "#8a4a1c", flank: "#c08a2e", belly: "#ecd07c", fin: "#a8621f", pattern: "#6f7d3a", eye: "#ffce5a" },
    patterns: [],
  },
  "garfish-c": {
    family: "slim-garfish",
    colours: { back: "#0f8f80", flank: "#cfdee2", belly: "#fbfdfc", fin: "#17857a", pattern: "#ea4d1b", eye: "#f4e6a4" },
    patterns: [],
  },
  "eelios-hc1": {
    family: "slim-garden-eel",
    colours: { back: "#f28a12", flank: "#ffa928", belly: "#ffd06a", fin: "#ffd98a", pattern: "#12a894", eye: "#fff6d8" },
    patterns: [],
  },
  "ballyhooked-mk-27": {
    family: "slim-ballyhoo",
    colours: { back: "#1f9aa2", flank: "#d6e2e8", belly: "#fbfdfd", fin: "#ff9420", pattern: "#8a715a", eye: "#f1f0d8" },
    patterns: [],
  },
  "commemoraytion": {
    family: "slim-moray",
    colours: { back: "#3f7a2c", flank: "#5f9a36", belly: "#a6c558", fin: "#4f8a34", pattern: "#8dffce", eye: "#9dffd6" },
    patterns: [],
    glow: "#5cffb4",
  },
  "forbearracuda": {
    family: "slim-barracuda",
    colours: { back: "#466478", flank: "#c9d6dc", belly: "#f7fafa", fin: "#2a3942", pattern: "#ff5326", eye: "#ffb24a" },
    patterns: [],
    glow: "#ff3c12",
  },
};

// The tools above that garden.js and pools.js build their fish with as well.
export {
  addDome, addEelFin, addEyes, addLoft, addPairedFins, addRidgeFin, addSheet, addSkinTubes, addTailFin, addTooth, addTube, assembleFish,
  chipAmount, drawGill, flopLongFish, frameAt, insideAmount, LEAF_LENGTHS, makeBody, makeFinColour, ringOutline, scaleRows, skinPoint, vectorToArray,
};
