// Fishing: our own fish that lie belly down. Flounders and the sole (flatfish,
// with both eyes on top), a skate, a stingray, a manta ray and a sawfish.
//
// None of them suits the round body of fish-models.js, so each is built here
// from thin "sheets": a grid with a domed top and a flat underside that meet
// in a sharp edge. One skin texture is painted for the whole animal, as seen
// from above, in model units (x to the right, z downwards), so a painter can
// put a spot exactly where it belongs on the fish. Eyes, thorns, teeth and
// small fins are joined into one mesh for each kind of material.
//
// Every fish carries the look of the weapon it is named after:
//   Lost and Found       olive green metal and rust-orange scrap plates
//   Thunderlord          black steel, blue bands, white-blue lightning
//   Sole Survivor        dark steel, a bronze barrel with rows of holes, a
//                        cloth with a diamond weave, a teal scope lens
//   Fatebringer          polished gold with amber lights
//   Austringer           brass plates, triangles and round purple gems
//   The Manticore        black chrome with glowing lime green lines
//   Seventh Seraph SAW   gunmetal, yellow-tipped rounds, a petrol blue
//                        ammo box, a gold ring and a red sight
//
// See species/index.js for what a family is.

const HALF_TURN = Math.PI;
const FULL_TURN = Math.PI * 2;

/* ------------------------------------------------------------------ */
/* Skin: one texture for the top (upper three quarters) and the        */
/* underside (the lowest quarter).                                     */
/* ------------------------------------------------------------------ */

const TOP_SHARE = 0.75;

// Makes a canvas of the given size and returns { canvas, context }.
function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return { canvas, context: canvas.getContext("2d") };
}

// Runs a painter with the canvas set up so that it draws in model units
// inside one part of the canvas (from `top`, `height` pixels high).
function paintRegion(context, bounds, top, width, height, paint) {
  context.save();
  context.beginPath();
  context.rect(0, top, width, height);
  context.clip();
  context.translate(0, top);
  context.scale(width / (bounds.maximumX - bounds.minimumX), height / (bounds.maximumZ - bounds.minimumZ));
  context.translate(-bounds.minimumX, -bounds.minimumZ);
  context.lineCap = "round";
  context.lineJoin = "round";
  paint(context);
  context.restore();
}

// Turns a canvas into a texture. The colours in it are ordinary web colours.
function canvasTexture(THREE, canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 4;
  return texture;
}

// Paints the skin and makes its material. `painters` holds paintTop,
// paintBelly and, for a fish with lights in its skin, paintGlow (drawn on
// black). Returns { material, place(x, z, isTop) }, where place() gives the
// texture position of a point of the body.
function makeSkin(THREE, bounds, size, painters, finish) {
  const topHeight = size.height * TOP_SHARE;
  const paper = makeCanvas(size.width, size.height);
  paintRegion(paper.context, bounds, 0, size.width, topHeight, painters.paintTop);
  paintRegion(paper.context, bounds, topHeight, size.width, size.height - topHeight, painters.paintBelly);
  const material = new THREE.MeshStandardMaterial({
    map: canvasTexture(THREE, paper.canvas), roughness: finish.roughness, metalness: finish.metalness,
  });
  if (painters.paintGlow !== undefined) {
    const glowPaper = makeCanvas(size.width / 2, size.height / 2);
    glowPaper.context.fillStyle = "#000000";
    glowPaper.context.fillRect(0, 0, size.width / 2, size.height / 2);
    paintRegion(glowPaper.context, bounds, 0, size.width / 2, topHeight / 2, painters.paintGlow);
    const glowTexture = canvasTexture(THREE, glowPaper.canvas);
    material.emissive = new THREE.Color("#ffffff");
    material.emissiveMap = glowTexture;
    material.emissiveIntensity = finish.glow;
    // The model frees a material and its colour map, so the light map is
    // freed along with the material.
    material.addEventListener("dispose", () => {
      glowTexture.dispose();
    });
  }
  const spanX = bounds.maximumX - bounds.minimumX;
  const spanZ = bounds.maximumZ - bounds.minimumZ;
  return {
    material,
    // The texture position of the body point at x, z.
    place(positionX, positionZ, isTop) {
      const across = (positionZ - bounds.minimumZ) / spanZ;
      let down = across * TOP_SHARE;
      if (!isTop) {
        down = TOP_SHARE + 0.004 + across * (1 - TOP_SHARE - 0.004);
      }
      return [(positionX - bounds.minimumX) / spanX, 1 - down];
    },
  };
}

/* ------------------------------------------------------------------ */
/* Brushes: all of them draw in model units.                           */
/* ------------------------------------------------------------------ */

// Fills the whole painted area with one colour.
function fillAll(context, colour) {
  context.fillStyle = colour;
  context.fillRect(-2, -2, 4, 4);
}

// A soft-edged oval of colour. `softness` 1 fades all the way from the
// middle, 0 has a hard edge. The colour is six hex digits.
function dab(context, colour, centreX, centreZ, radiusX, radiusZ, strength, softness) {
  context.save();
  context.translate(centreX, centreZ);
  context.scale(radiusX, radiusZ);
  const gradient = context.createRadialGradient(0, 0, 0, 0, 0, 1);
  gradient.addColorStop(0, colour);
  gradient.addColorStop(Math.min(1 - softness, 0.96), colour);
  gradient.addColorStop(1, colour + "00");
  context.globalAlpha = strength;
  context.fillStyle = gradient;
  context.beginPath();
  context.arc(0, 0, 1, 0, FULL_TURN);
  context.fill();
  context.restore();
}

// A line through the points.
function stroke(context, colour, width, points, strength) {
  context.save();
  context.globalAlpha = strength;
  context.strokeStyle = colour;
  context.lineWidth = width;
  context.beginPath();
  context.moveTo(points[0][0], points[0][1]);
  for (let index = 1; index < points.length; index += 1) {
    context.lineTo(points[index][0], points[index][1]);
  }
  context.stroke();
  context.restore();
}

// A filled shape with straight edges.
function fillShape(context, colour, points, strength) {
  context.save();
  context.globalAlpha = strength;
  context.fillStyle = colour;
  context.beginPath();
  context.moveTo(points[0][0], points[0][1]);
  for (let index = 1; index < points.length; index += 1) {
    context.lineTo(points[index][0], points[index][1]);
  }
  context.closePath();
  context.fill();
  context.restore();
}

// Scatters soft dabs over an area; `area` is [lowX, highX, lowZ, highZ] and
// `sizes` the [smallest, largest] radius. The same dice always give the
// same places.
function scatter(context, random, colour, count, area, sizes, strength, softness) {
  for (let index = 0; index < count; index += 1) {
    const centreX = area[0] + (area[1] - area[0]) * random();
    const centreZ = area[2] + (area[3] - area[2]) * random();
    const radius = sizes[0] + (sizes[1] - sizes[0]) * random();
    dab(context, colour, centreX, centreZ, radius * (0.9 + random() * 0.5), radius * (0.8 + random() * 0.3), strength * (0.6 + 0.4 * random()), softness);
  }
}

// 0 below `low`, 1 above `high`, a smooth rise between.
function smoothRise(low, high, value) {
  const share = Math.min(Math.max((value - low) / (high - low), 0), 1);
  return share * share * (3 - 2 * share);
}

// Mirrors a list of [x, z] points to the other side of the fish.
function mirrored(points) {
  return points.map((point) => {
    return [point[0], -point[1]];
  });
}

/* ------------------------------------------------------------------ */
/* Shapes                                                              */
/* ------------------------------------------------------------------ */

// Reads a table of [position, value, value, ...] rows as straight-edged
// lines between the rows, for shapes with corners and for numbers below 0.
function readRows(rows, position) {
  const lastIndex = rows.length - 1;
  if (position <= rows[0][0]) {
    return rows[0].slice(1);
  }
  if (position >= rows[lastIndex][0]) {
    return rows[lastIndex].slice(1);
  }
  let segment = 0;
  while (position > rows[segment + 1][0]) {
    segment = segment + 1;
  }
  const start = rows[segment];
  const end = rows[segment + 1];
  const blend = (position - start[0]) / (end[0] - start[0]);
  const values = [];
  for (let column = 1; column < start.length; column += 1) {
    values.push(start[column] + (end[column] - start[column]) * blend);
  }
  return values;
}

// Reads the same kind of table along a smooth curve through the rows.
function readCurve(rows, position) {
  const lastIndex = rows.length - 1;
  if (position <= rows[0][0] || position >= rows[lastIndex][0]) {
    return readRows(rows, position);
  }
  let segment = 0;
  while (position > rows[segment + 1][0]) {
    segment = segment + 1;
  }
  const before = rows[Math.max(segment - 1, 0)];
  const start = rows[segment];
  const end = rows[segment + 1];
  const after = rows[Math.min(segment + 2, lastIndex)];
  const length = end[0] - start[0];
  const blend = (position - start[0]) / length;
  const squared = blend * blend;
  const cubed = squared * blend;
  const values = [];
  for (let column = 1; column < start.length; column += 1) {
    const slopeStart = ((end[column] - before[column]) / (end[0] - before[0])) * length;
    const slopeEnd = ((after[column] - start[column]) / (after[0] - start[0])) * length;
    values.push((2 * cubed - 3 * squared + 1) * start[column] + (cubed - 2 * squared + blend) * slopeStart
      + (3 * squared - 2 * cubed) * end[column] + (cubed - squared) * slopeEnd);
  }
  return values;
}

// The same direction, one unit long.
function unitDirection(outX, outY, outZ) {
  let length = Math.hypot(outX, outY, outZ);
  if (length === 0) {
    length = 1;
  }
  return [outX / length, outY / length, outZ / length];
}

// Builds one sheet: a grid whose lines run along the fish (`stations` are x
// positions) or, with isSpanwise, across it (`stations` are z positions).
// lineAt(station) returns the points of one line as [other position, top
// height, bottom height]; the first and last have the same top and bottom,
// so the edge is closed. `bottomColumns` names the points the plainer
// underside uses (it must hold the first and the last).
function buildSheet(THREE, skin, sheet) {
  const positions = [];
  const places = [];
  const indices = [];
  const lines = sheet.stations.map((station) => {
    return sheet.lineAt(station);
  });
  const columnCount = lines[0].length;
  const topColumns = [];
  for (let column = 0; column < columnCount; column += 1) {
    topColumns.push(column);
  }
  const faces = [{ columns: topColumns, isTop: true }, { columns: sheet.bottomColumns, isTop: false }];
  for (const face of faces) {
    const firstVertex = positions.length / 3;
    const rowLength = face.columns.length;
    for (let row = 0; row < lines.length; row += 1) {
      for (const column of face.columns) {
        const point = lines[row][column];
        let positionX = sheet.stations[row];
        let positionZ = point[0];
        if (sheet.isSpanwise === true) {
          positionX = point[0];
          positionZ = sheet.stations[row];
        }
        let height = point[2];
        if (face.isTop) {
          height = point[1];
        }
        positions.push(positionX, height, positionZ);
        places.push(...skin.place(positionX, positionZ, face.isTop));
      }
    }
    // Which way round the corners go: up for the top, down for the bottom.
    const isTurned = face.isTop === (sheet.isSpanwise === true);
    for (let row = 0; row < lines.length - 1; row += 1) {
      for (let column = 0; column < rowLength - 1; column += 1) {
        const first = firstVertex + row * rowLength + column;
        const next = first + rowLength;
        if (isTurned) {
          indices.push(first, next, first + 1, first + 1, next, next + 1);
        } else {
          indices.push(first, first + 1, next, first + 1, next + 1, next);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  roundSheetEdge(geometry, sheet, lines.length, [columnCount, sheet.bottomColumns.length]);
  return geometry;
}

// Turns the normals along the edge of a sheet outwards, so the edge is lit
// as if it were rounded and the rarity's glow closes round it.
function roundSheetEdge(geometry, sheet, rowCount, rowLengths) {
  const normals = geometry.getAttribute("normal");
  let firstVertex = 0;
  for (const rowLength of rowLengths) {
    for (let row = 0; row < rowCount; row += 1) {
      let along = 0;
      if (row === 0) {
        along = -1;
      } else if (row === rowCount - 1) {
        along = 1;
      }
      for (let column = 0; column < rowLength; column += 1) {
        let across = 0;
        if (column === 0) {
          across = -1;
        } else if (column === rowLength - 1) {
          across = 1;
        }
        if (along === 0 && across === 0) {
          continue;
        }
        const vertex = firstVertex + row * rowLength + column;
        let outX = along;
        let outZ = across;
        if (sheet.isSpanwise === true) {
          outX = across;
          outZ = along;
        }
        let upwards = 0.9;
        if (firstVertex > 0) {
          upwards = -0.9;
        }
        normals.setXYZ(vertex, ...unitDirection(outX * 0.7, upwards, outZ * 0.7));
      }
    }
    firstVertex = firstVertex + rowCount * rowLength;
  }
}

// A tapering tube along `path`; each row is [x, y, z, half width, half
// height]. The curve is smooth, or runs in straight lines from row to row
// with isJagged.
function taperedTube(THREE, path, segmentCount, ringCount, isJagged) {
  const curve = new THREE.CatmullRomCurve3(path.map((row) => {
    return new THREE.Vector3(row[0], row[1], row[2]);
  }));
  const sizes = path.map((row, index) => {
    return [index / (path.length - 1), row[3], row[4]];
  });
  const places = path.map((row, index) => {
    return [index / (path.length - 1), row[0], row[1], row[2]];
  });
  const positions = [];
  const indices = [];
  const upwards = new THREE.Vector3(0, 1, 0);
  const sideways = new THREE.Vector3();
  const over = new THREE.Vector3();
  for (let segment = 0; segment <= segmentCount; segment += 1) {
    const along = segment / segmentCount;
    const centre = curve.getPoint(along);
    if (isJagged === true) {
      centre.set(...readRows(places, along));
    }
    const tangent = curve.getTangent(along);
    sideways.crossVectors(tangent, upwards).normalize();
    over.crossVectors(sideways, tangent).normalize();
    const size = readRows(sizes, along);
    for (let ring = 0; ring <= ringCount; ring += 1) {
      const angle = (ring / ringCount) * FULL_TURN;
      const width = Math.cos(angle) * size[0];
      const height = Math.sin(angle) * size[1];
      positions.push(centre.x + sideways.x * width + over.x * height, centre.y + sideways.y * width + over.y * height,
        centre.z + sideways.z * width + over.z * height);
    }
  }
  for (let segment = 0; segment < segmentCount; segment += 1) {
    for (let ring = 0; ring < ringCount; ring += 1) {
      const first = segment * (ringCount + 1) + ring;
      const next = first + ringCount + 1;
      indices.push(first, first + 1, next, first + 1, next + 1, next);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/* ------------------------------------------------------------------ */
/* Small parts: collected by material and joined into one mesh each.   */
/* ------------------------------------------------------------------ */

// Starts an empty tray of small parts. "matt" is skin and fins, "shiny" is
// metal, gems and eyes, "light" glows by itself.
function makeTray() {
  return { matt: [], shiny: [], light: [] };
}

// Puts one shape on the tray: turned, moved and in one colour (or, when the
// shape brings its own colours, in those). `placing` is { at, turn, size }.
function addPart(THREE, tray, kind, geometry, colour, placing) {
  if (placing !== undefined) {
    if (placing.size !== undefined) {
      geometry.scale(placing.size[0], placing.size[1], placing.size[2]);
    }
    if (placing.turn !== undefined) {
      geometry.rotateX(placing.turn[0]);
      geometry.rotateZ(placing.turn[2]);
      geometry.rotateY(placing.turn[1]);
    }
    if (placing.at !== undefined) {
      geometry.translate(placing.at[0], placing.at[1], placing.at[2]);
    }
  }
  if (geometry.getAttribute("color") === undefined) {
    const paint = new THREE.Color(colour);
    const count = geometry.getAttribute("position").count;
    const colours = new Float32Array(count * 3);
    for (let vertex = 0; vertex < count; vertex += 1) {
      colours[vertex * 3] = paint.r;
      colours[vertex * 3 + 1] = paint.g;
      colours[vertex * 3 + 2] = paint.b;
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  }
  tray[kind].push(geometry);
}

// Joins the shapes into one geometry and frees them.
function joinShapes(THREE, shapes) {
  let vertexCount = 0;
  for (const shape of shapes) {
    vertexCount = vertexCount + shape.getAttribute("position").count;
  }
  const joined = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "color"]) {
    const values = new Float32Array(vertexCount * 3);
    let offset = 0;
    for (const shape of shapes) {
      const source = shape.getAttribute(name).array;
      values.set(source, offset);
      offset = offset + source.length;
    }
    joined.setAttribute(name, new THREE.BufferAttribute(values, 3));
  }
  const indices = [];
  let firstVertex = 0;
  for (const shape of shapes) {
    const count = shape.getAttribute("position").count;
    if (shape.index !== null) {
      for (const index of shape.index.array) {
        indices.push(firstVertex + index);
      }
    } else {
      for (let index = 0; index < count; index += 1) {
        indices.push(firstVertex + index);
      }
    }
    firstVertex = firstVertex + count;
    shape.dispose();
  }
  joined.setIndex(indices);
  return joined;
}

// Makes the meshes of a finished fish: its sheets in the painted skin and
// the tray in its three materials. `bend(point, seconds, amount)` moves one
// point [x, y, z] of the fish when it flops. The optional `pose(point)`
// bends the finished fish once, into the way it lies at rest.
function finishFish(THREE, groups, skin, sheets, tray, bend, pose) {
  const meshes = [];
  for (const sheet of sheets) {
    const mesh = new THREE.Mesh(sheet, skin.material);
    mesh.userData.hasRim = true;
    meshes.push(mesh);
  }
  if (tray.matt.length > 0) {
    meshes.push(new THREE.Mesh(joinShapes(THREE, tray.matt),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, side: THREE.DoubleSide })));
  }
  if (tray.shiny.length > 0) {
    meshes.push(new THREE.Mesh(joinShapes(THREE, tray.shiny),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.3 })));
  }
  if (tray.light.length > 0) {
    meshes.push(new THREE.Mesh(joinShapes(THREE, tray.light), new THREE.MeshBasicMaterial({ vertexColors: true })));
  }
  for (const mesh of meshes) {
    if (pose !== undefined) {
      const places = mesh.geometry.getAttribute("position");
      for (let vertex = 0; vertex < places.count; vertex += 1) {
        const point = [places.getX(vertex), places.getY(vertex), places.getZ(vertex)];
        pose(point);
        places.setXYZ(vertex, ...point);
      }
    }
    groups.front.add(mesh);
  }
  groups.front.userData.meshes = meshes;
  groups.front.userData.bend = bend;
}

// Lifts a wide fish a little, so that when it lies propped up on the bank
// its lower edge rests on the ground instead of reaching into it.
function makeLift(height) {
  return (point) => {
    point[1] = point[1] + height;
  };
}

// Flops a flat fish: bends every point of it a little, since these bodies
// have no tail that could swing on a hinge. An `amount` of 0 puts all back.
function flopFlat(groups, seconds, amount) {
  const meshes = groups.front.userData.meshes;
  const bend = groups.front.userData.bend;
  const point = [0, 0, 0];
  for (const mesh of meshes) {
    const attribute = mesh.geometry.getAttribute("position");
    if (mesh.userData.restPositions === undefined) {
      if (amount === 0) {
        continue;
      }
      mesh.userData.restPositions = attribute.array.slice();
    }
    const rest = mesh.userData.restPositions;
    for (let vertex = 0; vertex < attribute.count; vertex += 1) {
      point[0] = rest[vertex * 3];
      point[1] = rest[vertex * 3 + 1];
      point[2] = rest[vertex * 3 + 2];
      if (amount !== 0) {
        bend(point, seconds, amount);
      }
      attribute.setXYZ(vertex, point[0], point[1], point[2]);
    }
    attribute.needsUpdate = true;
  }
}

// An eye that looks up and a little out: a fleshy bump, a coloured eyeball
// and a dark pupil. `eye` is { at, radius, side, lid, colour, isLit }.
function addTopEye(THREE, tray, eye) {
  const radius = eye.radius;
  addPart(THREE, tray, "matt", new THREE.SphereGeometry(radius * 1.5, 12, 4, 0, FULL_TURN, 0, HALF_TURN * 0.5), eye.lid,
    { size: [1.2, 0.72, 1.05], at: [eye.at[0], eye.at[1] - radius * 0.4, eye.at[2]] });
  let kind = "shiny";
  if (eye.isLit === true) {
    kind = "light";
  }
  addPart(THREE, tray, kind, new THREE.SphereGeometry(radius, 12, 6), eye.colour,
    { size: [1.12, 0.9, 1], at: [eye.at[0], eye.at[1] + radius * 0.24, eye.at[2]] });
  addPart(THREE, tray, "shiny", new THREE.SphereGeometry(radius * 0.6, 10, 4), "#07090b",
    { size: [1.1, 0.5, 0.8], turn: [eye.side * 0.2, 0, 0], at: [eye.at[0] + radius * 0.06, eye.at[1] + radius * 0.93, eye.at[2] + eye.side * radius * 0.2] });
}

// A small fan of a fin that lies along the back, folded like a paper fan so
// that its rays show. It opens towards the tail from its root at the origin;
// `fan` is { length, spread, colours: { root, tip, ray }, tipShare }, where
// the tip colour begins at tipShare of the length.
function addFanFin(THREE, tray, fan, placing) {
  const rayCount = 9;
  const rings = [0.06, fan.tipShare, 1];
  const positions = [];
  const colours = [];
  const indices = [];
  const paint = new THREE.Color();
  const dark = new THREE.Color(fan.colours.ray);
  for (let ray = 0; ray < rayCount * 2 - 1; ray += 1) {
    const share = ray / (rayCount * 2 - 2) - 0.5;
    const isRay = ray % 2 === 0;
    const angle = share * fan.spread;
    let reach = fan.length * (1 - 1.1 * share * share);
    if (!isRay) {
      reach = reach * 0.955;
    }
    for (let ring = 0; ring < rings.length; ring += 1) {
      const distance = reach * rings[ring];
      let fold = -0.0016;
      if (isRay) {
        fold = 0.0016;
      }
      positions.push(-Math.cos(angle) * distance, fold + 0.12 * distance * (1 - rings[ring] * 0.6), Math.sin(angle) * distance);
      paint.set(fan.colours.root);
      if (ring === rings.length - 1) {
        paint.set(fan.colours.tip);
      }
      if (isRay) {
        paint.lerp(dark, 0.6);
      }
      colours.push(paint.r, paint.g, paint.b);
    }
  }
  for (let ray = 0; ray < rayCount * 2 - 2; ray += 1) {
    for (let ring = 0; ring < rings.length - 1; ring += 1) {
      const first = ray * rings.length + ring;
      const next = first + rings.length;
      indices.push(first, first + 1, next, first + 1, next + 1, next);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  addPart(THREE, tray, "matt", geometry, fan.colours.root, placing);
}

/* ------------------------------------------------------------------ */
/* Flatfish: flounders and the sole                                    */
/* ------------------------------------------------------------------ */

// Outlines, seen from above. Rows are [x, back edge, belly edge, back edge
// of the thick body, belly edge of the thick body, height]. Between the
// thick body and the outer edge lies the fringe of fin.
const FLOUNDER_ROWS = [
  [-0.5, 0.098, 0.098, 0.05, 0.05, 0], [-0.485, 0.106, 0.106, 0.045, 0.045, 0.003], [-0.42, 0.082, 0.082, 0.036, 0.036, 0.007],
  [-0.36, 0.05, 0.05, 0.034, 0.034, 0.014], [-0.33, 0.038, 0.038, 0.033, 0.033, 0.019], [-0.305, 0.046, 0.046, 0.036, 0.036, 0.022],
  [-0.27, 0.088, 0.088, 0.052, 0.052, 0.028], [-0.18, 0.175, 0.172, 0.104, 0.102, 0.041], [-0.06, 0.252, 0.246, 0.158, 0.154, 0.053],
  [0.06, 0.272, 0.264, 0.184, 0.178, 0.059], [0.17, 0.238, 0.226, 0.174, 0.168, 0.058], [0.26, 0.186, 0.17, 0.146, 0.15, 0.052],
  [0.34, 0.134, 0.124, 0.112, 0.118, 0.044], [0.41, 0.088, 0.09, 0.08, 0.085, 0.034], [0.46, 0.054, 0.062, 0.051, 0.059, 0.023],
  [0.485, 0.03, 0.04, 0.028, 0.038, 0.013], [0.5, 0.006, 0.012, 0.005, 0.011, 0],
];
const WIDE_FLOUNDER_ROWS = [
  [-0.5, 0.02, 0.02, 0.012, 0.012, 0], [-0.485, 0.076, 0.076, 0.03, 0.03, 0.003], [-0.46, 0.102, 0.102, 0.036, 0.036, 0.005],
  [-0.41, 0.08, 0.08, 0.034, 0.034, 0.009], [-0.355, 0.046, 0.046, 0.034, 0.034, 0.015], [-0.33, 0.039, 0.039, 0.034, 0.034, 0.019],
  [-0.305, 0.05, 0.05, 0.038, 0.038, 0.023], [-0.27, 0.1, 0.1, 0.056, 0.056, 0.029], [-0.18, 0.18, 0.178, 0.112, 0.11, 0.043],
  [-0.06, 0.24, 0.236, 0.16, 0.156, 0.056], [0.06, 0.256, 0.248, 0.18, 0.174, 0.062], [0.17, 0.228, 0.216, 0.172, 0.166, 0.061],
  [0.26, 0.184, 0.168, 0.148, 0.15, 0.055], [0.34, 0.138, 0.13, 0.118, 0.124, 0.046], [0.41, 0.096, 0.104, 0.088, 0.1, 0.036],
  [0.46, 0.058, 0.082, 0.055, 0.079, 0.025], [0.485, 0.032, 0.056, 0.03, 0.054, 0.014], [0.5, 0.006, 0.02, 0.005, 0.019, 0],
];
const SOLE_ROWS = [
  [-0.5, 0.012, 0.012, 0.008, 0.008, 0], [-0.488, 0.044, 0.044, 0.024, 0.024, 0.003], [-0.455, 0.06, 0.06, 0.028, 0.028, 0.006],
  [-0.42, 0.055, 0.055, 0.029, 0.029, 0.011], [-0.395, 0.047, 0.047, 0.03, 0.03, 0.015], [-0.36, 0.068, 0.068, 0.036, 0.036, 0.02],
  [-0.26, 0.112, 0.112, 0.068, 0.068, 0.032], [-0.12, 0.146, 0.146, 0.1, 0.1, 0.044], [0.04, 0.166, 0.166, 0.122, 0.122, 0.051],
  [0.18, 0.17, 0.168, 0.132, 0.132, 0.052], [0.3, 0.158, 0.152, 0.128, 0.13, 0.048], [0.38, 0.136, 0.126, 0.114, 0.118, 0.041],
  [0.44, 0.106, 0.096, 0.092, 0.092, 0.032], [0.475, 0.072, 0.068, 0.064, 0.065, 0.021], [0.493, 0.038, 0.038, 0.034, 0.036, 0.011],
  [0.5, 0.008, 0.008, 0.007, 0.007, 0],
];

const FLATFISH_STATIONS = 54;

// The places along a fish where its grid has a line: closer together near
// both ends, where the outline turns fast.
function spreadStations(count, low, high) {
  const stations = [];
  for (let index = 0; index <= count; index += 1) {
    const even = index / count;
    const eased = 0.5 - 0.5 * Math.cos(even * HALF_TURN);
    stations.push(low + (high - low) * (even * 0.55 + eased * 0.45));
  }
  return stations;
}

// Builds the body sheet of a flatfish. `backSide` is -1 when the back edge
// lies at -z (eyes on the right side of the fish), 1 for a left-eyed one.
function flatfishSheet(THREE, skin, rows, backSide) {
  const stations = spreadStations(FLATFISH_STATIONS, -0.5, 0.5);
  const inside = [-1, -0.9, -0.68, -0.36, 0, 0.36, 0.68, 0.9, 1];
  const stationIndex = new Map();
  stations.forEach((station, index) => {
    stationIndex.set(station, index);
  });
  return buildSheet(THREE, skin, {
    stations,
    bottomColumns: [0, 2, 4, 6, 8, 10, 12],
    // One line across the fish, from -z to +z.
    lineAt(station) {
      const row = readCurve(rows, station);
      let low = { edge: row[0], body: row[2] };
      let high = { edge: row[1], body: row[3] };
      if (backSide > 0) {
        low = { edge: row[1], body: row[3] };
        high = { edge: row[0], body: row[2] };
      }
      // The ends of the fin rays make the fringe slightly ragged.
      const isRayTip = stationIndex.get(station) % 2 === 0;
      const fringe = [];
      for (const side of [low, high]) {
        let edge = side.edge;
        if (isRayTip && edge - side.body > 0.02) {
          edge = edge + 0.005;
        }
        fringe.push(edge);
      }
      const height = Math.max(row[4], 0);
      const isEnd = height === 0;
      const line = [[-fringe[0], 0, 0], [-(fringe[0] + low.body) * 0.5, 0.004, -0.003]];
      for (const share of inside) {
        let across = share * high.body;
        if (share < 0) {
          across = share * low.body;
        }
        const dome = Math.pow(Math.max(1 - share * share, 0), 0.6);
        line.push([across, 0.006 + height * dome, -0.005 - height * 0.18 * dome]);
      }
      line.push([(fringe[1] + high.body) * 0.5, 0.004, -0.003], [fringe[1], 0, 0]);
      if (isEnd) {
        for (const point of line) {
          point[1] = 0;
          point[2] = 0;
        }
      }
      return line;
    },
  });
}

// Paints the rays of the fringe and the tail: fine lines from the thick body
// to the edge.
function paintFinRays(context, rows, backSide, colour, strength) {
  for (let index = 0; index < 78; index += 1) {
    const along = -0.3 + index * 0.0092;
    const row = readCurve(rows, along);
    const lean = 0.016;
    if (row[0] - row[2] > 0.012) {
      stroke(context, colour, 0.0026, [[along, backSide * row[2]], [along - lean, backSide * row[0] * 1.03]], strength);
    }
    if (row[1] - row[3] > 0.012) {
      stroke(context, colour, 0.0026, [[along, -backSide * row[3]], [along - lean, -backSide * row[1] * 1.03]], strength);
    }
  }
  for (let ray = -7; ray <= 7; ray += 1) {
    stroke(context, colour, 0.0028, [[-0.36, ray * 0.0045], [-0.51, ray * 0.0145]], strength);
  }
}

// Paints what every flatfish has: a darker line where the body meets its
// fringe, the lateral line, the gill cover and the small crooked mouth.
function paintFlatfishLines(context, rows, backSide, colours) {
  for (const edge of [[2, backSide], [3, -backSide]]) {
    const border = [];
    for (let step = 0; step <= 40; step += 1) {
      const along = -0.3 + (step / 40) * 0.66;
      border.push([along, edge[1] * readCurve(rows, along)[edge[0]]]);
    }
    stroke(context, colours.shade, 0.008, border, 0.4);
  }
  stroke(context, colours.shade, 0.005, [[-0.36, 0], [0, 0], [0.12, backSide * 0.004], [0.19, backSide * 0.034], [0.26, backSide * 0.042], [0.3, backSide * 0.036]], 0.75);
  const gill = [];
  for (let step = 0; step <= 12; step += 1) {
    const angle = -0.62 + (step / 12) * 1.95;
    gill.push([0.335 - Math.cos(angle) * 0.095, -backSide * (0.012 + Math.sin(angle) * 0.1)]);
  }
  stroke(context, colours.shade, 0.009, gill, 0.65);
}

// The two eyes, the breast fin and the lips of a flatfish. `head` holds the
// places: { upperEye, lowerEye } as [x, distance to the back side].
function addFlatfishParts(THREE, kit, tray, rows, backSide, head, colours) {
  for (const place of [head.upperEye, head.lowerEye]) {
    const row = readCurve(rows, place[0]);
    let halfWidth = row[3];
    if (place[1] > 0) {
      halfWidth = row[2];
    }
    const share = place[1] / halfWidth;
    const height = 0.006 + row[4] * Math.pow(Math.max(1 - share * share, 0), 0.6);
    let side = backSide * 0.5;
    if (place === head.lowerEye) {
      side = -backSide * 0.8;
    }
    addTopEye(THREE, tray, { at: [place[0], height, backSide * place[1]], radius: head.eyeRadius, side, lid: colours.lid, colour: colours.eye });
  }
  const finRow = readCurve(rows, 0.22);
  addFanFin(THREE, tray, { length: head.finLength, spread: 1.15, colours: { root: colours.fin, tip: colours.finTip, ray: colours.shade }, tipShare: 0.62 },
    { turn: [0, backSide * 0.22, -0.1], at: [0.236, finRow[4] * 0.97 + 0.006, -backSide * 0.026] });
  // The lips: a small ridge from the tip of the snout towards the belly side.
  const lips = [];
  for (const point of head.mouth) {
    lips.push([point[0], point[1], -backSide * point[2], 0.0075, 0.0065]);
  }
  lips[0][3] = 0.003;
  lips[lips.length - 1][3] = 0.002;
  addPart(THREE, tray, "matt", taperedTube(THREE, lips, 7, 6), colours.lip);
}

// Bends a flatfish: its tail end and, less, its head slap up and down, and a
// ripple runs along the fringe.
function bendFlatfish(point, seconds, amount) {
  const behind = Math.max(0.1 - point[0], 0);
  const ahead = Math.max(point[0] - 0.15, 0);
  const slap = Math.sin(seconds * 13);
  const ripple = Math.sin(point[0] * 34 + seconds * 19) * 0.24 * Math.max(Math.abs(point[2]) - 0.08, 0);
  point[1] = point[1] + amount * ((slap * 0.5 + 0.22) * behind * behind + (0.25 - slap * 0.35) * ahead * ahead + ripple * 0.5);
}

const FLATFISH_BOUNDS = { minimumX: -0.52, maximumX: 0.52, minimumZ: -0.29, maximumZ: 0.29 };

// Builds one flatfish from its rows, its head and its painters.
function buildFlatfish(THREE, kit, parts, plan) {
  const recipe = parts.recipe;
  const backSide = plan.backSide;
  const rows = plan.rows;
  const random = kit.seededRandom(parts.seed);
  const painters = {
    paintTop(context) {
      plan.paintTop(context, random);
    },
    paintBelly(context) {
      fillAll(context, recipe.colours.belly);
      paintFinRays(context, rows, backSide, plan.colours.bellyRay, 0.4);
    },
  };
  if (plan.paintGlow !== undefined) {
    painters.paintGlow = plan.paintGlow;
  }
  const skin = makeSkin(THREE, FLATFISH_BOUNDS, { width: 512, height: 384 }, painters, plan.finish);
  const tray = makeTray();
  addFlatfishParts(THREE, kit, tray, rows, backSide, plan.head, plan.colours);
  if (plan.addExtras !== undefined) {
    plan.addExtras(tray, random);
  }
  finishFish(THREE, parts.groups, skin, [flatfishSheet(THREE, skin, rows, backSide)], tray, bendFlatfish, makeLift(plan.lift));
}

const FLOUNDER_HEAD = {
  upperEye: [0.375, 0.05], lowerEye: [0.408, -0.012], eyeRadius: 0.0165, finLength: 0.115,
  mouth: [[0.497, 0.004, -0.004], [0.492, 0.008, 0.02], [0.47, 0.013, 0.043], [0.442, 0.016, 0.056]],
};

// Lost and Flounder: an olive European flounder with dull orange spots,
// mended with two plates of rust-orange scrap.
function buildLostFlounder(THREE, kit, parts) {
  const colours = parts.recipe.colours;
  const backSide = -1;
  const rows = FLOUNDER_ROWS;
  // A plate of scrap: an outline, its edge, bolts in the corners.
  function paintPlate(context, corners) {
    fillShape(context, "#2c2414", corners.map((corner) => {
      return [corner[0] - 0.005, corner[1] + 0.007];
    }), 0.55);
    fillShape(context, colours.pattern, corners, 1);
    stroke(context, "#e59a62", 0.004, [corners[3], corners[0], corners[1]], 0.75);
    stroke(context, "#6e3517", 0.004, [corners[1], corners[2], corners[3]], 0.9);
    let middleX = 0;
    let middleZ = 0;
    for (const corner of corners) {
      middleX = middleX + corner[0] / corners.length;
      middleZ = middleZ + corner[1] / corners.length;
    }
    for (const corner of corners) {
      const boltX = corner[0] + (middleX - corner[0]) * 0.24;
      const boltZ = corner[1] + (middleZ - corner[1]) * 0.24;
      dab(context, "#4a2410", boltX, boltZ, 0.0085, 0.0085, 1, 0.1);
      dab(context, "#c9cbb8", boltX - 0.001, boltZ - 0.001, 0.005, 0.005, 1, 0.1);
    }
  }
  buildFlatfish(THREE, kit, parts, {
    rows, backSide, lift: 0.045, head: FLOUNDER_HEAD,
    colours: { shade: "#262b17", lid: colours.back, eye: colours.eye, fin: "#7c7b45", finTip: "#b0713c", lip: "#8d8a58", bellyRay: "#c9c6b6" },
    finish: { roughness: 0.55, metalness: 0.03, glow: 0 },
    paintTop(context, random) {
      fillAll(context, colours.fin);
      dab(context, colours.flank, 0.08, 0, 0.52, 0.26, 1, 0.35);
      scatter(context, random, colours.back, 60, [-0.34, 0.44, -0.2, 0.2], [0.03, 0.062], 0.6, 0.75);
      scatter(context, random, "#2f3419", 34, [-0.3, 0.4, -0.18, 0.18], [0.012, 0.03], 0.75, 0.6);
      scatter(context, random, "#a7a46a", 40, [-0.32, 0.44, -0.2, 0.2], [0.006, 0.016], 0.5, 0.6);
      paintFinRays(context, rows, backSide, "#3c4022", 0.65);
      for (let blotch = 0; blotch < 17; blotch += 1) {
        const along = -0.27 + blotch * 0.036;
        const row = readCurve(rows, along);
        dab(context, "#3a3d1f", along, -(row[0] + row[2]) * 0.5, 0.012, 0.02, 0.6, 0.7);
        dab(context, "#3a3d1f", along + 0.015, (row[1] + row[3]) * 0.5, 0.012, 0.02, 0.6, 0.7);
      }
      for (const spot of [[-0.2, -0.06], [-0.13, 0.085], [-0.07, -0.125], [0.0, 0.05], [0.005, 0.145], [0.075, -0.075], [0.19, -0.12], [0.18, 0.115],
        [0.1, 0.09], [-0.24, 0.03], [-0.02, -0.04], [0.3, -0.085]]) {
        dab(context, "#5a3417", spot[0], spot[1], 0.021, 0.021, 0.6, 0.5);
        dab(context, "#d97a35", spot[0], spot[1], 0.015, 0.015, 0.95, 0.35);
      }
      paintPlate(context, [[-0.075, 0.03], [-0.19, 0.018], [-0.178, 0.09], [-0.09, 0.118]]);
      paintPlate(context, [[0.152, -0.154], [0.045, -0.166], [0.035, -0.09], [0.13, -0.075]]);
      paintFlatfishLines(context, rows, backSide, { shade: "#262b17" });
    },
  });
}

// The zigzag path of one bolt of lightning between two points.
function lightningPath(random, start, end, stepCount, wildness) {
  const points = [];
  for (let step = 0; step <= stepCount; step += 1) {
    const share = step / stepCount;
    let sway = 0;
    if (step > 0 && step < stepCount) {
      sway = (random() - 0.5) * wildness;
      if (step % 2 === 0) {
        sway = sway - wildness * 0.35;
      } else {
        sway = sway + wildness * 0.35;
      }
    }
    points.push([start[0] + (end[0] - start[0]) * share - sway * 0.5, start[1] + (end[1] - start[1]) * share + sway]);
  }
  return points;
}

// Flounderlord: a black southern flounder with Thunderlord's blue bands
// across its back and lightning running over its skin and fins.
function buildFlounderlord(THREE, kit, parts) {
  const colours = parts.recipe.colours;
  const backSide = 1;
  const rows = WIDE_FLOUNDER_ROWS;
  const boltRandom = kit.seededRandom(parts.seed + 7);
  const bolts = [];
  const mainBolt = lightningPath(boltRandom, [0.27, 0.01], [-0.36, 0], 15, 0.04);
  bolts.push({ points: mainBolt, width: 0.009 });
  for (const branch of [[2, 0.2, 0.17], [3, 0.09, -0.19], [6, -0.08, 0.215], [7, -0.1, -0.2], [10, -0.2, 0.15], [11, -0.24, -0.12], [14, -0.49, 0.06], [14, -0.49, -0.06]]) {
    bolts.push({ points: lightningPath(boltRandom, mainBolt[branch[0]], [branch[1], branch[2]], 6, 0.034), width: 0.0055 });
  }
  // One of the blue steel bands over the back, bowed like the edge of a hoop.
  function paintBand(context, along) {
    const row = readCurve(rows, along);
    const points = [];
    for (let step = 0; step <= 12; step += 1) {
      const across = -1 + step / 6;
      let edge = row[2];
      if (across * backSide < 0) {
        edge = row[3];
      }
      points.push([along - 0.02 * across * across, across * edge * 0.98]);
    }
    stroke(context, "#0a0e16", 0.05, points, 0.8);
    stroke(context, colours.pattern, 0.038, points, 1);
    stroke(context, "#7fb0f0", 0.004, points.map((point) => {
      return [point[0] + 0.015, point[1]];
    }), 0.8);
  }
  buildFlatfish(THREE, kit, parts, {
    rows, backSide, lift: 0.04,
    head: {
      upperEye: [0.37, 0.05], lowerEye: [0.4, -0.014], eyeRadius: 0.0175, finLength: 0.125,
      mouth: [[0.497, 0.004, -0.002], [0.49, 0.009, 0.03], [0.462, 0.014, 0.062], [0.42, 0.018, 0.078]],
    },
    colours: { shade: "#0b0d13", lid: "#2b2f3a", eye: colours.eye, fin: "#2d5ca8", finTip: "#8fd8ff", lip: "#565c6b", bellyRay: "#b9bfcb" },
    finish: { roughness: 0.4, metalness: 0.15, glow: 1.5 },
    paintTop(context, random) {
      fillAll(context, colours.fin);
      dab(context, colours.flank, 0.08, 0, 0.54, 0.27, 1, 0.3);
      scatter(context, random, "#5a5650", 46, [-0.34, 0.46, -0.2, 0.2], [0.02, 0.045], 0.6, 0.7);
      scatter(context, random, colours.back, 60, [-0.34, 0.46, -0.2, 0.2], [0.016, 0.04], 0.8, 0.6);
      scatter(context, random, "#8a8478", 46, [-0.34, 0.46, -0.2, 0.2], [0.004, 0.01], 0.45, 0.5);
      paintFinRays(context, rows, backSide, "#0d1524", 0.8);
      for (const along of [-0.2, -0.085, 0.03, 0.145]) {
        paintBand(context, along);
      }
      for (const edge of [[0, 1], [1, -1]]) {
        const rim = [];
        for (let step = 0; step <= 60; step += 1) {
          const along = -0.31 + (step / 60) * 0.7;
          rim.push([along, edge[1] * backSide * (readCurve(rows, along)[edge[0]] + 0.014 * smoothRise(0.26, 0.39, along))]);
        }
        stroke(context, "#3f7fd8", 0.022, rim, 0.9);
      }
      stroke(context, "#3f7fd8", 0.026, [[-0.5, -0.11], [-0.5, 0.11]], 0.9);
      paintFlatfishLines(context, rows, backSide, { shade: "#05070b" });
      for (const bolt of bolts) {
        stroke(context, "#2f7fe0", bolt.width * 2.6, bolt.points, 0.5);
        stroke(context, "#d8f4ff", bolt.width, bolt.points, 1);
      }
    },
    paintGlow(context) {
      for (const bolt of bolts) {
        stroke(context, "#123f80", bolt.width * 4.5, bolt.points, 0.6);
        stroke(context, "#2f86e8", bolt.width * 2.2, bolt.points, 0.9);
        stroke(context, "#d8f4ff", bolt.width, bolt.points, 1);
      }
    },
    addExtras(tray, random) {
      // Three small arcs that leap clear of the back.
      for (const arc of [[0.13, 0.05, 0.02, -0.13], [-0.02, -0.02, -0.15, 0.1], [-0.2, 0.05, -0.32, -0.01]]) {
        const path = [];
        for (let step = 0; step <= 8; step += 1) {
          const share = step / 8;
          const jump = Math.sin(share * HALF_TURN);
          const jitter = (random() - 0.5) * 0.05 * jump;
          path.push([arc[0] + (arc[2] - arc[0]) * share + jitter, 0.035 + jump * 0.075 + (random() - 0.5) * 0.03 * jump, arc[1] + (arc[3] - arc[1]) * share - jitter * 1.4, 0.0042, 0.0042]);
        }
        path[0][3] = 0.001;
        path[0][4] = 0.001;
        path[8][3] = 0.001;
        path[8][4] = 0.001;
        addPart(THREE, tray, "light", taperedTube(THREE, path, 8, 4, true), "#c8eeff");
      }
    },
  });
}

// Dover Sole Survivor: a long dark sole with Sole Survivor's bronze barrel
// and its rows of holes down the middle, and a woven wrap near the tail.
function buildDoverSole(THREE, kit, parts) {
  const colours = parts.recipe.colours;
  const backSide = -1;
  const rows = SOLE_ROWS;
  buildFlatfish(THREE, kit, parts, {
    rows, backSide, lift: 0,
    head: {
      upperEye: [0.392, 0.036], lowerEye: [0.372, -0.018], eyeRadius: 0.0125, finLength: 0.09,
      mouth: [[0.478, 0.014, 0.012], [0.468, 0.017, 0.032], [0.448, 0.019, 0.046], [0.424, 0.02, 0.05]],
    },
    colours: { shade: "#1f1b17", lid: "#4e463c", eye: colours.eye, fin: "#8a7a62", finTip: "#0d0b0a", lip: "#8d7f6c", bellyRay: "#cfc8ba" },
    finish: { roughness: 0.48, metalness: 0.08, glow: 0 },
    paintTop(context, random) {
      fillAll(context, colours.fin);
      dab(context, colours.flank, 0.08, 0, 0.56, 0.17, 1, 0.3);
      scatter(context, random, colours.back, 50, [-0.42, 0.46, -0.13, 0.13], [0.02, 0.045], 0.7, 0.65);
      scatter(context, random, "#a08e74", 44, [-0.42, 0.48, -0.13, 0.13], [0.005, 0.014], 0.45, 0.6);
      scatter(context, random, "#241f1a", 26, [-0.36, 0.4, -0.12, 0.12], [0.01, 0.024], 0.7, 0.5);
      paintFinRays(context, rows, backSide, "#2b251f", 0.6);
      paintFlatfishLines(context, rows, backSide, { shade: "#1c1814" });
      // The small curved mouth, under the lower eye.
      stroke(context, "#1c1814", 0.005, [[0.487, 0.022], [0.479, 0.038], [0.464, 0.051], [0.445, 0.054]], 0.8);
      // The bronze barrel along the lateral line.
      fillShape(context, "#1d1813", [[-0.2, -0.039], [0.2, -0.045], [0.214, 0], [0.2, 0.045], [-0.2, 0.039]], 0.85);
      fillShape(context, colours.pattern, [[-0.2, -0.031], [0.196, -0.037], [0.206, 0], [0.196, 0.037], [-0.2, 0.031]], 1);
      fillShape(context, "#d9945a", [[-0.2, -0.02], [0.199, -0.024], [0.2, -0.011], [-0.2, -0.009]], 0.75);
      for (let hole = 0; hole < 17; hole += 1) {
        const along = -0.178 + hole * 0.0222;
        dab(context, "#17110c", along, 0.004, 0.0068, 0.0068, 1, 0.12);
        dab(context, "#f0d9b8", along + 0.011, 0.019, 0.0048, 0.0048, 1, 0.12);
        dab(context, "#17110c", along + 0.011, -0.013, 0.0044, 0.0044, 0.9, 0.12);
      }
      // The woven cloth: dark, with two rows of pale diamonds.
      fillShape(context, "#1a1a1c", [[-0.335, -0.052], [-0.235, -0.08], [-0.235, 0.08], [-0.335, 0.052]], 1);
      for (let column = 0; column < 4; column += 1) {
        for (let row = -3; row <= 3; row += 1) {
          const centreX = -0.322 + column * 0.0247;
          const centreZ = row * 0.021;
          if (Math.abs(centreZ) > 0.056 + column * 0.006) {
            continue;
          }
          fillShape(context, "#ddd8ca", [[centreX - 0.0105, centreZ], [centreX, centreZ - 0.0092], [centreX + 0.0105, centreZ], [centreX, centreZ + 0.0092]], 1);
          fillShape(context, "#1a1a1c", [[centreX - 0.005, centreZ], [centreX, centreZ - 0.0044], [centreX + 0.005, centreZ], [centreX, centreZ + 0.0044]], 1);
        }
      }
    },
  });
}

/* ------------------------------------------------------------------ */
/* Rays                                                                */
/* ------------------------------------------------------------------ */

// Builds the disc of a ray from a table of [distance from the middle, front
// edge x, rear edge x]. heightAt(x, distance) gives { top, bottom } before
// the edges are thinned out, and riseAt(distance) lifts the wing tips.
function raySheet(THREE, skin, rows, options) {
  const halfSpan = rows[rows.length - 1][0];
  const stations = [];
  for (let index = -options.spanSteps; index <= options.spanSteps; index += 1) {
    // Closer together towards the wing tips, so that they come to a point.
    const share = index / options.spanSteps;
    stations.push(halfSpan * (share * 0.45 + 0.55 * Math.sin(share * HALF_TURN * 0.5)));
  }
  const shares = [];
  for (let step = 0; step <= options.chordSteps; step += 1) {
    const even = step / options.chordSteps;
    shares.push(even * 0.4 + 0.6 * (0.5 - 0.5 * Math.cos(even * HALF_TURN)));
  }
  const bottomColumns = [];
  for (let step = 0; step <= options.chordSteps; step += 2) {
    bottomColumns.push(step);
  }
  return buildSheet(THREE, skin, {
    stations,
    isSpanwise: true,
    bottomColumns,
    // One line from the rear edge to the front edge of the wing.
    lineAt(station) {
      const distance = Math.abs(station);
      const edges = readCurve(rows, distance);
      const rise = options.riseAt(distance);
      const line = [];
      for (const share of shares) {
        const along = edges[1] + (edges[0] - edges[1]) * share;
        let thin = Math.pow(Math.max(1 - Math.pow(2 * share - 1, 2), 0), 0.5);
        if (halfSpan - distance < 0.0001) {
          thin = 0;
        }
        const height = options.heightAt(along, distance);
        line.push([along, rise + height.top * thin, rise - height.bottom * thin]);
      }
      return line;
    },
  });
}

// The height of the back of a ray made by raySheet() at one point.
function raySurface(rows, options, along, across) {
  const distance = Math.abs(across);
  const edges = readCurve(rows, distance);
  const share = Math.min(Math.max((along - edges[1]) / (edges[0] - edges[1]), 0), 1);
  const thin = Math.pow(Math.max(1 - Math.pow(2 * share - 1, 2), 0), 0.5);
  return options.riseAt(distance) + options.heightAt(along, distance).top * thin;
}

// Bends a ray: the wings beat and the tail lashes. `tailStart` is where the
// tail begins and `beat` how strongly the wings move.
function makeRayBend(tailStart, beat) {
  return (point, seconds, amount) => {
    const distance = Math.abs(point[2]);
    const swing = Math.sin(seconds * 10 - point[0] * 3) * 0.62 + 0.34;
    if (point[0] > tailStart) {
      point[1] = point[1] + amount * beat * swing * Math.pow(distance, 1.6);
    } else {
      const behind = tailStart - point[0];
      point[2] = point[2] + amount * Math.sin(seconds * 15 - behind * 5) * 0.75 * Math.pow(behind, 1.4);
    }
  };
}

const SKATE_ROWS = [
  [0, 0.5, -0.09], [0.02, 0.485, -0.092], [0.05, 0.452, -0.098], [0.1, 0.403, -0.112], [0.16, 0.352, -0.112], [0.22, 0.294, -0.09],
  [0.28, 0.214, -0.046], [0.32, 0.142, -0.002], [0.343, 0.084, 0.032], [0.35, 0.058, 0.058],
];
const SKATE_FIN_ROWS = [[0, -0.02, -0.17], [0.03, -0.03, -0.185], [0.07, -0.06, -0.228], [0.1, -0.09, -0.212], [0.12, -0.12, -0.17], [0.13, -0.142, -0.142]];

// Skatebringer: a winter skate in Fatebringer's polished gold, with amber
// lights in its eyespots and gold thorns down its back.
function buildSkate(THREE, kit, parts) {
  const colours = parts.recipe.colours;
  const random = kit.seededRandom(parts.seed);
  const eyespots = [[0.02, 0.19], [0.02, -0.19]];
  const bounds = { minimumX: -0.52, maximumX: 0.52, minimumZ: -0.37, maximumZ: 0.37 };
  // The line along the front edge of one wing.
  function frontEdge(side, inset) {
    const points = [];
    for (let step = 0; step <= 24; step += 1) {
      const distance = (step / 24) * 0.349;
      points.push([readCurve(SKATE_ROWS, distance)[0] - inset, side * distance]);
    }
    return points;
  }
  const skin = makeSkin(THREE, bounds, { width: 512, height: 512 }, {
    paintTop(context) {
      fillAll(context, colours.fin);
      dab(context, colours.flank, 0.14, 0, 0.42, 0.33, 1, 0.45);
      dab(context, colours.back, 0.16, 0, 0.3, 0.15, 0.75, 0.8);
      for (const side of [1, -1]) {
        dab(context, "#e8c776", 0.3, side * 0.06, 0.13, 0.05, 0.55, 0.9);
        for (let ray = 0; ray < 15; ray += 1) {
          const distance = 0.1 + ray * 0.0165;
          const edges = readCurve(SKATE_ROWS, distance);
          stroke(context, "#7d5a22", 0.0035, [[0.12 - ray * 0.005, side * (0.1 + ray * 0.009)], [edges[1] + 0.35 * (edges[0] - edges[1]) * (ray / 15), side * distance * 1.02]], 0.16);
        }
      }
      scatter(context, random, "#caa24e", 70, [-0.1, 0.44, -0.32, 0.32], [0.01, 0.026], 0.5, 0.7);
      scatter(context, random, "#3e2a10", 150, [-0.11, 0.42, -0.33, 0.33], [0.0042, 0.0082], 0.95, 0.25);
      for (const side of [1, -1]) {
        stroke(context, "#6e4a14", 0.034, frontEdge(side, 0), 0.6);
        stroke(context, colours.pattern, 0.024, frontEdge(side, 0), 1);
        stroke(context, "#ffe9a8", 0.006, frontEdge(side, 0.006), 0.9);
      }
      for (const spot of eyespots) {
        dab(context, "#6e4a14", spot[0], spot[1], 0.056, 0.056, 0.7, 0.4);
        dab(context, "#fdf6e2", spot[0], spot[1], 0.044, 0.044, 1, 0.1);
        dab(context, "#1b1208", spot[0], spot[1], 0.032, 0.032, 1, 0.1);
        dab(context, "#ff9a2e", spot[0], spot[1], 0.018, 0.018, 1, 0.4);
        dab(context, "#ffe2a0", spot[0], spot[1], 0.008, 0.008, 1, 0.5);
      }
    },
    paintBelly(context) {
      fillAll(context, colours.belly);
      for (const side of [1, -1]) {
        for (let slit = 0; slit < 5; slit += 1) {
          stroke(context, "#b9a98a", 0.006, [[0.2 - slit * 0.026, side * 0.055], [0.206 - slit * 0.026, side * 0.085]], 0.9);
        }
      }
      stroke(context, "#8a7758", 0.01, [[0.3, -0.045], [0.312, 0], [0.3, 0.045]], 0.9);
    },
    paintGlow(context) {
      for (const spot of eyespots) {
        dab(context, "#ff8a1e", spot[0], spot[1], 0.02, 0.02, 1, 0.5);
      }
    },
  }, { roughness: 0.4, metalness: 0.18, glow: 0.8 });
  const discShape = {
    spanSteps: 17,
    chordSteps: 14,
    // A low hump along the middle, thin wings.
    heightAt(along, distance) {
      const hump = Math.exp(-Math.pow(distance / 0.085, 2)) * (0.052 - 0.22 * Math.pow(along - 0.14, 2));
      return { top: 0.022 * (1 - distance / 0.42) + Math.max(hump, 0), bottom: 0.018 * (1 - distance / 0.4) };
    },
    riseAt(distance) {
      return 0.16 * distance * distance;
    },
  };
  const disc = raySheet(THREE, skin, SKATE_ROWS, discShape);
  const rearFins = raySheet(THREE, skin, SKATE_FIN_ROWS, {
    spanSteps: 7,
    chordSteps: 6,
    heightAt() {
      return { top: 0.012, bottom: 0.01 };
    },
    riseAt() {
      return -0.004;
    },
  });
  const tray = makeTray();
  addPart(THREE, tray, "matt", taperedTube(THREE, [[0.02, 0.012, 0, 0.028, 0.02], [-0.12, 0.006, 0, 0.026, 0.017], [-0.25, 0.004, 0.006, 0.019, 0.013],
    [-0.38, 0.003, 0.004, 0.013, 0.01], [-0.5, 0.004, -0.008, 0.002, 0.002]], 18, 8), "#a87f36");
  for (const place of [-0.375, -0.435]) {
    const outline = kit.smoothOutline(THREE, [[0.026, 0], [0.004, 0.034], [-0.022, 0.044], [-0.028, 0.022], [-0.018, 0]], 14);
    addPart(THREE, tray, "matt", kit.makeFlatFin(THREE, outline, [0, 0], new THREE.Color("#7a5520"), new THREE.Color("#2a1b0a"), { thickness: 0.007 }), "#a87f36",
      { at: [place, 0.006, 0.002] });
  }
  // Gold thorns: a row down the middle of the back and tail, and patches
  // beside the eyes and on the shoulders.
  const thorns = [];
  for (let index = 0; index < 17; index += 1) {
    const along = 0.23 - index * 0.034;
    let height = 0.017;
    if (along > -0.06) {
      height = Math.max(raySurface(SKATE_ROWS, discShape, along, 0), 0.026);
    }
    thorns.push([along, height, 0]);
  }
  for (const side of [1, -1]) {
    for (const place of [[0.345, 0.03], [0.225, 0.034], [0.19, 0.046], [0.155, 0.056], [0.12, 0.062], [0.3, 0.082], [0.265, 0.09]]) {
      thorns.push([place[0], raySurface(SKATE_ROWS, discShape, place[0], place[1]), side * place[1]]);
    }
  }
  for (const thorn of thorns) {
    if (thorn[0] < -0.34) {
      continue;
    }
    addPart(THREE, tray, "shiny", new THREE.ConeGeometry(0.0095, 0.03, 5, 1, true), "#ffd35a", { turn: [0, 0, 0.55], at: [thorn[0], thorn[1] + 0.008, thorn[2]] });
  }
  for (const side of [1, -1]) {
    addTopEye(THREE, tray, { at: [0.29, raySurface(SKATE_ROWS, discShape, 0.29, 0.046), side * 0.046], radius: 0.018, side, lid: "#b98d42", colour: colours.eye });
    addPart(THREE, tray, "matt", new THREE.SphereGeometry(0.012, 8, 5), "#2a1c0c", { size: [1, 0.5, 0.8], at: [0.253, raySurface(SKATE_ROWS, discShape, 0.253, 0.05), side * 0.05] });
  }
  finishFish(THREE, parts.groups, skin, [disc, rearFins], tray, makeRayBend(-0.1, 2.1), makeLift(0.08));
}

const STINGRAY_ROWS = [
  [0, 0.46, -0.08], [0.02, 0.452, -0.082], [0.06, 0.428, -0.092], [0.12, 0.388, -0.1], [0.2, 0.326, -0.082], [0.28, 0.248, -0.036], [0.33, 0.196, 0.016], [0.36, 0.16, 0.066], [0.385, 0.126, 0.118],
];
const STINGRAY_FIN_ROWS = [[0, -0.02, -0.12], [0.03, -0.03, -0.142], [0.06, -0.05, -0.15], [0.08, -0.07, -0.13], [0.088, -0.092, -0.104]];

// Austringray: an olive southern stingray with Austringer's brass along its
// front edges, brass triangles, and round purple gems down its back.
function buildStingray(THREE, kit, parts) {
  const colours = parts.recipe.colours;
  const random = kit.seededRandom(parts.seed);
  const bounds = { minimumX: -0.17, maximumX: 0.48, minimumZ: -0.39, maximumZ: 0.39 };
  // A band inside the front edge of one wing, between two insets.
  function edgeBand(side, outer, inner, from, to) {
    const points = [];
    for (let step = 0; step <= 16; step += 1) {
      const distance = from + (step / 16) * (to - from);
      points.push([readCurve(STINGRAY_ROWS, distance)[0] - outer, side * distance]);
    }
    for (let step = 16; step >= 0; step -= 1) {
      const distance = from + (step / 16) * (to - from);
      points.push([readCurve(STINGRAY_ROWS, distance)[0] - inner, side * distance]);
    }
    return points;
  }
  const skin = makeSkin(THREE, bounds, { width: 512, height: 512 }, {
    paintTop(context) {
      fillAll(context, colours.fin);
      dab(context, colours.flank, 0.17, 0, 0.36, 0.36, 1, 0.5);
      dab(context, colours.back, 0.16, 0, 0.28, 0.13, 0.8, 0.8);
      scatter(context, random, "#8d8a5a", 60, [-0.1, 0.44, -0.34, 0.34], [0.012, 0.035], 0.3, 0.8);
      scatter(context, random, "#33351f", 60, [-0.1, 0.44, -0.34, 0.34], [0.01, 0.03], 0.3, 0.8);
      for (const side of [1, -1]) {
        stroke(context, "#33351f", 0.006, [[0.33, side * 0.09], [0.24, side * 0.115], [0.12, side * 0.115], [0.02, side * 0.085]], 0.35);
        fillShape(context, "#1c1b14", edgeBand(side, -0.03, 0.068, 0, 0.4), 0.85);
        fillShape(context, colours.pattern, edgeBand(side, -0.03, 0.056, 0, 0.4), 1);
        fillShape(context, "#f6dc8c", edgeBand(side, 0.004, 0.014, 0, 0.37), 0.85);
        fillShape(context, "#8a6a24", edgeBand(side, 0.046, 0.056, 0, 0.34), 0.8);
        // The dark cut-out triangles in the brass.
        for (let index = 0; index < 5; index += 1) {
          const distance = 0.1 + index * 0.052;
          const frontX = readCurve(STINGRAY_ROWS, distance)[0];
          const flip = (index % 2) * 2 - 1;
          fillShape(context, "#1c1b14", [[frontX - 0.03 + flip * 0.013, side * (distance - 0.016)], [frontX - 0.037 + flip * 0.013, side * (distance + 0.014)], [frontX - 0.034 - flip * 0.012, side * distance]], 1);
        }
      }
      // A brass strip down the middle that carries the gems.
      fillShape(context, "#1c1b14", [[0.225, -0.022], [0.245, 0], [0.225, 0.022], [-0.03, 0.02], [-0.03, -0.02]], 0.7);
      fillShape(context, colours.pattern, [[0.218, -0.014], [0.234, 0], [0.218, 0.014], [-0.04, 0.012], [-0.04, -0.012]], 1);
    },
    paintBelly(context) {
      fillAll(context, colours.belly);
      for (const side of [1, -1]) {
        for (let slit = 0; slit < 5; slit += 1) {
          stroke(context, "#c2b594", 0.006, [[0.24 - slit * 0.026, side * 0.055], [0.246 - slit * 0.026, side * 0.085]], 0.9);
        }
      }
      stroke(context, "#94866a", 0.01, [[0.335, -0.035], [0.342, 0], [0.335, 0.035]], 0.9);
    },
  }, { roughness: 0.42, metalness: 0.14, glow: 0 });
  const discShape = {
    spanSteps: 17,
    chordSteps: 14,
    // A rounded hump over the middle and thin, flat wings.
    heightAt(along, distance) {
      const hump = Math.exp(-Math.pow(distance / 0.095, 2)) * (0.056 - 0.3 * Math.pow(along - 0.19, 2));
      return { top: 0.022 * (1 - distance / 0.45) + Math.max(hump, 0), bottom: 0.018 * (1 - distance / 0.43) };
    },
    riseAt(distance) {
      return 0.2 * distance * distance;
    },
  };
  const disc = raySheet(THREE, skin, STINGRAY_ROWS, discShape);
  const rearFins = raySheet(THREE, skin, STINGRAY_FIN_ROWS, {
    spanSteps: 6,
    chordSteps: 6,
    heightAt() {
      return { top: 0.011, bottom: 0.009 };
    },
    riseAt() {
      return -0.003;
    },
  });
  const tray = makeTray();
  // The whip tail, longer than the body, lies in a curve.
  const tail = [[0.02, 0.014, 0, 0.022, 0.019], [-0.1, 0.008, 0, 0.018, 0.015], [-0.22, 0.004, 0.012, 0.012, 0.011], [-0.35, 0.004, 0.05, 0.0085, 0.008],
    [-0.46, 0.006, 0.12, 0.0065, 0.006], [-0.52, 0.008, 0.215, 0.005, 0.005], [-0.51, 0.01, 0.31, 0.0035, 0.0035], [-0.44, 0.012, 0.385, 0.001, 0.001]];
  addPart(THREE, tray, "matt", taperedTube(THREE, tail, 40, 6), "#4c4a2c");
  const fold = [[-0.13, -0.004], [-0.2, -0.018], [-0.29, -0.015], [-0.35, -0.004], [-0.24, 0]];
  const foldFin = kit.makeFlatFin(THREE, fold, [-0.13, 0], new THREE.Color("#38361f"), new THREE.Color("#38361f"), { thickness: 0.004 });
  addPart(THREE, tray, "matt", foldFin, "#38361f", { turn: [0, 0.2, 0], at: [0.005, 0.0, -0.018] });
  // The barbed spine in brass, lying on the base of the tail.
  addPart(THREE, tray, "shiny", taperedTube(THREE, [[-0.13, 0.021, 0, 0.003, 0.003], [-0.17, 0.028, 0.002, 0.0085, 0.005], [-0.24, 0.031, 0.01, 0.0065, 0.004], [-0.31, 0.034, 0.02, 0.0006, 0.0006]], 8, 6), colours.pattern);
  // Gems in brass settings.
  for (const gem of [[0.185, 0.021], [0.125, 0.0185], [0.067, 0.016], [0.014, 0.013]]) {
    const height = raySurface(STINGRAY_ROWS, discShape, gem[0], 0) - 0.002;
    addPart(THREE, tray, "shiny", new THREE.CylinderGeometry(gem[1] * 1.12, gem[1] * 1.4, 0.016, 10, 1, false), colours.pattern, { at: [gem[0], height, 0] });
    addPart(THREE, tray, "shiny", new THREE.SphereGeometry(gem[1], 10, 6), "#8a3fd0", { size: [1, 0.8, 1], at: [gem[0], height + 0.008, 0] });
    addPart(THREE, tray, "light", new THREE.SphereGeometry(gem[1] * 0.24, 6, 4), "#f0d6ff", { size: [1.3, 0.4, 1], at: [gem[0] + gem[1] * 0.3, height + 0.007 + gem[1] * 0.7, gem[1] * 0.3] });
  }
  for (const side of [1, -1]) {
    addTopEye(THREE, tray, { at: [0.292, raySurface(STINGRAY_ROWS, discShape, 0.292, 0.052), side * 0.052], radius: 0.0185, side, lid: "#5f5e39", colour: colours.eye });
    addPart(THREE, tray, "matt", new THREE.SphereGeometry(0.015, 8, 5), "#14130c", { size: [1.1, 0.5, 0.8], at: [0.25, raySurface(STINGRAY_ROWS, discShape, 0.25, 0.058), side * 0.058] });
  }
  finishFish(THREE, parts.groups, skin, [disc, rearFins], tray, makeRayBend(-0.11, 2.1), makeLift(0.08));
}

const MANTA_ROWS = [
  [0, 0.3, -0.23], [0.04, 0.302, -0.225], [0.09, 0.298, -0.2], [0.13, 0.28, -0.155], [0.19, 0.258, -0.106], [0.27, 0.23, -0.078], [0.36, 0.182, -0.078],
  [0.45, 0.112, -0.1], [0.52, 0.036, -0.135], [0.565, -0.036, -0.166], [0.588, -0.09, -0.182], [0.602, -0.142, -0.19], [0.61, -0.19, -0.196],
];

// The Mantacore: a giant manta in the Manticore's black chrome, with the
// white shoulder patches of the real fish edged in glowing lime green.
function buildManta(THREE, kit, parts) {
  const colours = parts.recipe.colours;
  const random = kit.seededRandom(parts.seed);
  const bounds = { minimumX: -0.27, maximumX: 0.33, minimumZ: -0.61, maximumZ: 0.61 };
  const patch = [[0.222, 0.075], [0.232, 0.17], [0.196, 0.255], [0.142, 0.285], [0.126, 0.21], [0.112, 0.13], [0.14, 0.078]];
  const seams = [
    [[0.112, 0.055], [0.05, 0.075], [0.03, 0.16], [0.075, 0.27], [0.055, 0.38], [-0.02, 0.47], [-0.1, 0.555]],
    [[0.03, 0.16], [-0.045, 0.2], [-0.06, 0.31], [-0.095, 0.4]],
    [[0.055, 0.38], [0.125, 0.41]],
    [[-0.02, 0.03], [-0.085, 0.05], [-0.15, 0.03]],
  ];
  // Calls `draw` with the points of a shape for each side of the fish.
  function onBothSides(points, draw) {
    draw(points);
    draw(mirrored(points));
  }
  // The front edge of a wing, where the chrome catches the light.
  function frontEdge(inset) {
    const points = [];
    for (let step = 0; step <= 24; step += 1) {
      const distance = 0.12 + (step / 24) * 0.46;
      points.push([readCurve(MANTA_ROWS, distance)[0] - inset, distance]);
    }
    return points;
  }
  const skin = makeSkin(THREE, bounds, { width: 512, height: 1024 }, {
    paintTop(context) {
      fillAll(context, colours.back);
      dab(context, colours.flank, 0.06, 0, 0.3, 0.5, 0.9, 0.9);
      onBothSides([[0.05, 0.075], [0.03, 0.16], [0.075, 0.27], [0.142, 0.285], [0.126, 0.21], [0.112, 0.13]], (points) => {
        fillShape(context, "#4b525d", points, 0.8);
      });
      onBothSides([[0.075, 0.27], [0.055, 0.38], [0.125, 0.41], [0.19, 0.33], [0.196, 0.255], [0.142, 0.285]], (points) => {
        fillShape(context, "#3b424d", points, 0.9);
      });
      onBothSides([[-0.045, 0.2], [-0.06, 0.31], [-0.095, 0.4], [-0.02, 0.47], [0.055, 0.38], [0.075, 0.27], [0.03, 0.16]], (points) => {
        fillShape(context, "#1e2229", points, 0.9);
      });
      scatter(context, random, "#59616d", 50, [-0.2, 0.28, -0.5, 0.5], [0.004, 0.012], 0.3, 0.6);
      onBothSides(frontEdge(0), (points) => {
        stroke(context, "#8f9aa8", 0.026, points, 0.85);
      });
      onBothSides(frontEdge(0.002), (points) => {
        stroke(context, "#d3dbe4", 0.007, points, 0.9);
      });
      onBothSides(patch, (points) => {
        fillShape(context, "#0b0d10", points.map((point) => {
          return [point[0] - 0.006, point[1]];
        }), 0.9);
        fillShape(context, "#f2f5f3", points, 1);
      });
      for (const seam of seams) {
        onBothSides(seam, (points) => {
          stroke(context, "#0a0c0f", 0.014, points, 0.8);
          stroke(context, colours.pattern, 0.0062, points, 1);
        });
      }
      onBothSides([...patch, patch[0]], (points) => {
        stroke(context, colours.pattern, 0.006, points, 1);
      });
    },
    paintBelly(context) {
      fillAll(context, colours.belly);
      for (const side of [1, -1]) {
        dab(context, "#2c3138", -0.2, side * 0.52, 0.2, 0.17, 0.9, 0.7);
        for (let slit = 0; slit < 5; slit += 1) {
          stroke(context, "#59616a", 0.009, [[0.2 - slit * 0.034, side * 0.04], [0.214 - slit * 0.034, side * 0.105]], 0.9);
        }
      }
      scatter(context, random, "#4a5058", 16, [-0.12, 0.1, -0.16, 0.16], [0.012, 0.03], 0.8, 0.3);
    },
    paintGlow(context) {
      for (const seam of [...seams, [...patch, patch[0]]]) {
        onBothSides(seam, (points) => {
          stroke(context, "#1d5a08", 0.022, points, 0.55);
          stroke(context, "#7fe02a", 0.0075, points, 1);
        });
      }
    },
  }, { roughness: 0.3, metalness: 0.3, glow: 1.15 });
  const disc = raySheet(THREE, skin, MANTA_ROWS, {
    spanSteps: 23,
    chordSteps: 14,
    // A thick middle that fades into long wings.
    heightAt(along, distance) {
      const hump = Math.exp(-Math.pow(distance / 0.12, 2)) * 0.052;
      return { top: 0.03 * (1 - distance / 0.64) + hump, bottom: 0.022 * (1 - distance / 0.64) + hump * 0.55 };
    },
    riseAt(distance) {
      return 0.34 * Math.pow(distance, 2.2);
    },
  });
  const tray = makeTray();
  // The wide mouth: a dark slot between two lips on the front edge.
  addPart(THREE, tray, "matt", new THREE.SphereGeometry(1, 14, 8), "#07080a", { size: [0.02, 0.016, 0.088], at: [0.292, -0.004, 0] });
  addPart(THREE, tray, "matt", taperedTube(THREE, [[0.276, 0.012, -0.1, 0.004, 0.004], [0.302, 0.016, -0.05, 0.009, 0.006], [0.307, 0.017, 0, 0.01, 0.007], [0.302, 0.016, 0.05, 0.009, 0.006], [0.276, 0.012, 0.1, 0.004, 0.004]], 12, 6), "#39404a");
  addPart(THREE, tray, "matt", taperedTube(THREE, [[0.27, -0.02, -0.1, 0.004, 0.004], [0.29, -0.024, -0.05, 0.01, 0.007], [0.294, -0.025, 0, 0.011, 0.008], [0.29, -0.024, 0.05, 0.01, 0.007], [0.27, -0.02, 0.1, 0.004, 0.004]], 12, 6), "#c9d0d2");
  for (const side of [1, -1]) {
    // The broad horn fins either side of the mouth.
    addPart(THREE, tray, "matt", taperedTube(THREE, [[0.17, 0.004, side * 0.1, 0.02, 0.012], [0.24, 0.006, side * 0.108, 0.036, 0.018], [0.31, 0.004, side * 0.114, 0.038, 0.015], [0.365, -0.004, side * 0.108, 0.031, 0.012],
      [0.405, -0.013, side * 0.096, 0.018, 0.008], [0.42, -0.017, side * 0.09, 0.004, 0.003]], 14, 8), "#343b46");
    addPart(THREE, tray, "light", taperedTube(THREE, [[0.25, 0.0235, side * 0.109, 0.001, 0.001], [0.29, 0.0225, side * 0.113, 0.004, 0.0025], [0.35, 0.013, side * 0.111, 0.004, 0.0025], [0.398, -0.0015, side * 0.099, 0.001, 0.001]], 8, 4), "#a4f04a");
    // The eyes sit on the sides of the head, behind the horns.
    addPart(THREE, tray, "shiny", new THREE.SphereGeometry(0.017, 10, 6), "#1b1f25", { size: [1.3, 1, 1], at: [0.226, 0.02, side * 0.148] });
    addPart(THREE, tray, "light", new THREE.SphereGeometry(0.0085, 8, 5), colours.eye, { at: [0.23, 0.0325, side * 0.152] });
  }
  addPart(THREE, tray, "matt", taperedTube(THREE, [[-0.16, 0.012, 0, 0.024, 0.02], [-0.24, 0.006, 0, 0.012, 0.011], [-0.32, 0.004, 0.012, 0.007, 0.007], [-0.42, 0.006, 0.034, 0.0045, 0.0045], [-0.5, 0.01, 0.064, 0.001, 0.001]], 16, 6), "#2b3038");
  const backFin = kit.smoothOutline(THREE, [[-0.15, 0.02], [-0.2, 0.064], [-0.236, 0.072], [-0.236, 0.036], [-0.225, 0.006]], 16);
  addPart(THREE, tray, "matt", kit.makeFlatFin(THREE, backFin, [-0.15, 0.02], new THREE.Color("#39404a"), new THREE.Color("#8fd43a"), { thickness: 0.008 }), "#39404a");
  finishFish(THREE, parts.groups, skin, [disc], tray, makeRayBend(-0.235, 0.85), makeLift(0.13));
}

/* ------------------------------------------------------------------ */
/* Sawfish                                                             */
/* ------------------------------------------------------------------ */

// Rows are [x, half width, height above, depth below].
const SAWFISH_ROWS = [
  [-0.44, 0.004, 0, 0], [-0.43, 0.012, 0.014, 0.012], [-0.38, 0.018, 0.021, 0.017], [-0.28, 0.029, 0.03, 0.02], [-0.16, 0.05, 0.043, 0.024], [-0.04, 0.072, 0.053, 0.026],
  [0.06, 0.082, 0.055, 0.027], [0.14, 0.08, 0.049, 0.026], [0.2, 0.066, 0.038, 0.022], [0.24, 0.05, 0.026, 0.016], [0.262, 0.036, 0.014, 0.011], [0.275, 0.026, 0, 0],
];
const SAW_ROWS = [[0.2, 0.032], [0.25, 0.03], [0.4, 0.0235], [0.5, 0.019], [0.522, 0.013], [0.53, 0.003]];
const SAWFISH_WING_ROWS = [[0, 0.2, -0.03], [0.06, 0.19, -0.028], [0.1, 0.158, -0.028], [0.15, 0.106, -0.032], [0.2, 0.044, -0.042], [0.224, 0.0, -0.046], [0.232, -0.032, -0.042]];
const SAWFISH_FIN_ROWS = [[0, -0.1, -0.19], [0.05, -0.115, -0.19], [0.08, -0.145, -0.196], [0.1, -0.172, -0.202], [0.108, -0.19, -0.2]];

// Bends a sawfish: the tail sweeps wide and the saw slashes the other way.
function bendSawfish(point, seconds, amount) {
  const behind = Math.max(0.06 - point[0], 0);
  const ahead = Math.max(point[0] - 0.1, 0);
  const sweep = Math.sin(seconds * 12 - behind * 3);
  point[2] = point[2] + amount * (sweep * 0.85 * behind * behind + Math.sin(seconds * 12 + 0.8) * 0.5 * ahead * ahead);
  const distance = Math.abs(point[2]);
  if (distance > 0.09 && point[0] > -0.06) {
    point[1] = point[1] + amount * (Math.sin(seconds * 9) * 0.5 + 0.3) * (distance - 0.09);
  }
}

// The way a sawfish lies at rest: the tail curves gently to one side, which
// also shows its upright fins to someone looking down on it.
function curveSawfish(point) {
  const behind = Math.max(0.02 - point[0], 0);
  point[2] = point[2] + 0.46 * behind * behind;
}

// Seventh Seraph Sawfish: gunmetal above, with a belt of yellow-tipped
// rounds for the teeth of its saw, a gold ring at the root and petrol blue
// plates like the gun's ammo box.
function buildSawfish(THREE, kit, parts) {
  const colours = parts.recipe.colours;
  const random = kit.seededRandom(parts.seed);
  const bounds = { minimumX: -0.46, maximumX: 0.54, minimumZ: -0.25, maximumZ: 0.25 };
  const skin = makeSkin(THREE, bounds, { width: 1024, height: 512 }, {
    paintTop(context) {
      fillAll(context, colours.flank);
      dab(context, colours.back, -0.06, 0, 0.42, 0.06, 0.95, 0.75);
      scatter(context, random, "#8b9096", 50, [-0.42, 0.22, -0.2, 0.2], [0.006, 0.018], 0.35, 0.7);
      scatter(context, random, "#353a40", 50, [-0.42, 0.22, -0.2, 0.2], [0.006, 0.02], 0.4, 0.7);
      for (const side of [1, -1]) {
        // The blue plates on the wings, with a light edge and rivets.
        const plate = [[0.112, side * 0.092], [0.056, side * 0.153], [-0.008, side * 0.193], [-0.008, side * 0.092]];
        fillShape(context, "#16191d", plate.map((point) => {
          return [point[0] * 1.07 - 0.002, point[1] * 1.03];
        }), 0.8);
        fillShape(context, colours.pattern, plate, 1);
        stroke(context, "#6fb0c4", 0.003, [plate[3], plate[0], plate[1], plate[2]], 0.85);
        for (const rivet of [[0.084, 0.101], [0.046, 0.144], [0.003, 0.172], [0.003, 0.101]]) {
          dab(context, "#c8d6da", rivet[0], side * rivet[1], 0.0042, 0.0042, 1, 0.2);
        }
        stroke(context, "#e8b93a", 0.004, [[-0.022, side * 0.092], [-0.031, side * 0.22]], 0.9);
        stroke(context, "#2a2e33", 0.005, [[0.17, side * 0.052], [0.1, side * 0.068], [0.0, side * 0.066]], 0.5);
      }
      // The number of the seraph on its back.
      for (const line of [[[0.052, -0.02], [0.02, -0.011]], [[0.052, -0.002], [0.02, -0.011]], [[0.052, 0.009], [0.02, 0.009]], [[0.052, 0.02], [0.02, 0.02]]]) {
        stroke(context, "#f1d68a", 0.0048, line, 0.95);
      }
      // The saw: steel, darker at the edges.
      fillShape(context, "#3a3f46", [[0.265, -0.05], [0.54, -0.05], [0.54, 0.05], [0.265, 0.05]], 1);
      fillShape(context, "#79818a", [[0.265, -0.017], [0.52, -0.0095], [0.52, 0.0095], [0.265, 0.017]], 1);
      fillShape(context, "#aab2ba", [[0.265, -0.006], [0.51, -0.003], [0.51, 0.003], [0.265, 0.006]], 0.9);
      // The gold ring at its root.
      fillShape(context, "#1c1a12", [[0.232, -0.08], [0.272, -0.08], [0.272, 0.08], [0.232, 0.08]], 0.9);
      fillShape(context, "#e0ae34", [[0.238, -0.08], [0.267, -0.08], [0.267, 0.08], [0.238, 0.08]], 1);
      fillShape(context, "#fff0b0", [[0.254, -0.08], [0.26, -0.08], [0.26, 0.08], [0.254, 0.08]], 0.9);
    },
    paintBelly(context) {
      fillAll(context, colours.belly);
      for (const side of [1, -1]) {
        for (let slit = 0; slit < 5; slit += 1) {
          stroke(context, "#9aa0a2", 0.005, [[0.09 - slit * 0.02, side * 0.045], [0.096 - slit * 0.02, side * 0.066]], 0.9);
        }
      }
      stroke(context, "#777d80", 0.008, [[0.165, -0.03], [0.17, 0.03]], 0.9);
      fillShape(context, "#8b939b", [[0.262, -0.1], [0.54, -0.1], [0.54, 0.1], [0.262, 0.1]], 1);
    },
    paintGlow(context) {
      for (const side of [1, -1]) {
        stroke(context, "#1c6f8c", 0.0055, [[-0.008, side * 0.092], [0.112, side * 0.092], [0.056, side * 0.153], [-0.008, side * 0.193]], 0.9);
      }
      for (const along of [-0.03, -0.055, -0.08]) {
        dab(context, "#58c8ff", along, 0.0, 0.0075, 0.0055, 1, 0.5);
      }
    },
  }, { roughness: 0.42, metalness: 0.18, glow: 1 });
  const across = [-1, -0.9, -0.64, -0.33, 0, 0.33, 0.64, 0.9, 1];
  const body = buildSheet(THREE, skin, {
    stations: spreadStations(32, -0.44, 0.275),
    bottomColumns: [0, 2, 4, 6, 8],
    lineAt(station) {
      const row = readCurve(SAWFISH_ROWS, station);
      return across.map((share) => {
        const dome = Math.pow(Math.max(1 - share * share, 0), 0.55);
        return [share * row[0], Math.max(row[1], 0) * dome, -Math.max(row[2], 0) * dome];
      });
    },
  });
  const saw = buildSheet(THREE, skin, {
    stations: spreadStations(12, 0.2, 0.53),
    bottomColumns: [0, 1, 2, 3, 4],
    lineAt(station) {
      const halfWidth = readRows(SAW_ROWS, station)[0];
      let thickness = 0.009;
      if (station > 0.529) {
        thickness = 0;
      }
      return [[-halfWidth, 0, 0], [-halfWidth * 0.7, thickness * 0.8, -thickness * 0.8], [0, thickness, -thickness], [halfWidth * 0.7, thickness * 0.8, -thickness * 0.8], [halfWidth, 0, 0]];
    },
  });
  const wingOptions = {
    spanSteps: 10,
    chordSteps: 8,
    heightAt(along, distance) {
      return { top: 0.022 * (1 - distance / 0.26), bottom: 0.014 * (1 - distance / 0.26) };
    },
    riseAt(distance) {
      return -0.006 + distance * 0.02;
    },
  };
  const wings = raySheet(THREE, skin, SAWFISH_WING_ROWS, wingOptions);
  const rearFins = raySheet(THREE, skin, SAWFISH_FIN_ROWS, { ...wingOptions, spanSteps: 6, chordSteps: 6 });
  const tray = makeTray();
  // The two tall back fins and the shark-like tail.
  const finColour = new THREE.Color(colours.fin);
  const finTip = new THREE.Color("#4fa3bd");
  const tallFin = [[0.078, -0.012], [0.046, 0.05], [0.006, 0.108], [-0.026, 0.126], [-0.044, 0.112], [-0.044, 0.06], [-0.064, 0.012], [-0.03, -0.012]];
  for (const place of [[-0.115, 0.036], [-0.295, 0.022]]) {
    const outline = kit.smoothOutline(THREE, tallFin, 24);
    addPart(THREE, tray, "matt", kit.makeFlatFin(THREE, outline, [0.02, 0], finColour, finTip, { thickness: 0.011 }), colours.fin, { at: [place[0], place[1], 0] });
  }
  const tailFin = kit.smoothOutline(THREE, [[-0.345, 0.012], [-0.4, 0.062], [-0.455, 0.128], [-0.51, 0.162], [-0.55, 0.15], [-0.535, 0.085], [-0.5, 0.018], [-0.52, -0.036], [-0.5, -0.062], [-0.445, -0.044], [-0.38, -0.016]], 32);
  addPart(THREE, tray, "matt", kit.makeFlatFin(THREE, tailFin, [-0.39, 0], finColour, finTip, { thickness: 0.01 }), colours.fin);
  // Fourteen pairs of teeth, each a round with a brass case and a yellow tip.
  // They stand well apart, or the saw looks like a brush from a distance.
  for (let index = 0; index < 14; index += 1) {
    const along = 0.286 + index * 0.0174;
    const halfWidth = readRows(SAW_ROWS, along)[0];
    const size = 1.25 + index * 0.02;
    for (const side of [1, -1]) {
      addPart(THREE, tray, "shiny", new THREE.CylinderGeometry(0.0052, 0.0052, 0.013 * size, 6, 1, true), "#8d7a4a",
        { turn: [side * HALF_TURN * 0.5, 0, 0], at: [along, 0, side * (halfWidth + 0.004)] });
      addPart(THREE, tray, "shiny", new THREE.ConeGeometry(0.0052, 0.0165 * size, 6, 1, true), "#ffc42a",
        { turn: [side * HALF_TURN * 0.5, 0, 0], at: [along, 0, side * (halfWidth + 0.004 + 0.0146 * size)] });
    }
  }
  for (const side of [1, -1]) {
    // Eyes like the red sight of the gun, and the breathing holes behind.
    addTopEye(THREE, tray, { at: [0.176, 0.034, side * 0.044], radius: 0.0125, side, lid: "#3c4147", colour: colours.eye, isLit: true });
    addPart(THREE, tray, "matt", new THREE.SphereGeometry(0.0105, 8, 5), "#14171a", { size: [1.3, 0.5, 0.7], at: [0.14, 0.04, side * 0.053] });
  }
  finishFish(THREE, parts.groups, skin, [body, saw, wings, rearFins], tray, bendSawfish, curveSawfish);
}

/* ------------------------------------------------------------------ */
/* The tables for species/index.js                                     */
/* ------------------------------------------------------------------ */

export const families = {
  "flat-flounder": { build: buildLostFlounder, isFlat: true, flop: flopFlat },
  "flat-southern-flounder": { build: buildFlounderlord, isFlat: true, flop: flopFlat },
  "flat-sole": { build: buildDoverSole, isFlat: true, flop: flopFlat },
  "flat-skate": { build: buildSkate, isFlat: true, flop: flopFlat },
  "flat-stingray": { build: buildStingray, isFlat: true, flop: flopFlat },
  "flat-manta": { build: buildManta, isFlat: true, flop: flopFlat },
  "flat-sawfish": { build: buildSawfish, isFlat: true, flop: flopFlat },
};

export const recipes = {
  "lost-and-flounder": {
    family: "flat-flounder",
    colours: { back: "#4b5029", flank: "#7d7d48", belly: "#f3f0e6", fin: "#77774a", pattern: "#b8622c", eye: "#e0b04a" },
    patterns: [],
  },
  "flounderlord": {
    family: "flat-southern-flounder",
    colours: { back: "#23242a", flank: "#4f4b48", belly: "#eef0f3", fin: "#27406e", pattern: "#2f66b8", eye: "#9fe4ff" },
    patterns: [],
  },
  "dover-sole-survivor": {
    family: "flat-sole",
    colours: { back: "#54483b", flank: "#7f6d58", belly: "#f4f1ea", fin: "#8d7b63", pattern: "#a8642f", eye: "#3fd0c4" },
    patterns: [],
  },
  "skatebringer": {
    family: "flat-skate",
    colours: { back: "#a67c34", flank: "#c79e52", belly: "#f7f3e8", fin: "#b98f44", pattern: "#e9b93c", eye: "#ffb03a" },
    patterns: [],
  },
  "austringray": {
    family: "flat-stingray",
    colours: { back: "#474729", flank: "#6b6a42", belly: "#f3ecd8", fin: "#5a5936", pattern: "#cfa140", eye: "#b070f0" },
    patterns: [],
  },
  "the-mantacore": {
    family: "flat-manta",
    colours: { back: "#2a3038", flank: "#454e5b", belly: "#eef1f0", fin: "#2b3038", pattern: "#8fe02e", eye: "#b8ff5a" },
    patterns: [],
  },
  "seventh-seraph-sawfish": {
    family: "flat-sawfish",
    colours: { back: "#474c52", flank: "#646a70", belly: "#eceeec", fin: "#747b82", pattern: "#24596a", eye: "#ff4a32" },
    patterns: [],
  },
};
