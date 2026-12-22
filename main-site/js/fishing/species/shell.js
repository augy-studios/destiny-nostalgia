// Fishing: our own animals that aren't fish at all. A starfish, a blue crab,
// a cannonball jellyfish, a cuttlefish and a peacock mantis shrimp, each built
// whole here (the "build" kind of family in index.js) with the colours of the
// Destiny 2 weapon in its name.
//
// Everything is made of two things: a grid of points bent into a surface
// (makeGrid), and a tapering limb along a curve (makeLimb). Small pieces are
// joined into one mesh, so an animal with a hundred spines is still only a
// few things to draw.

/* ------------------------------------------------------------------ */
/* Building blocks                                                      */
/* ------------------------------------------------------------------ */

const FULL_TURN = Math.PI * 2;

// Returns `value`, or `fallback` when the value is undefined.
function valueOr(value, fallback) {
  if (value === undefined) {
    return fallback;
  }
  return value;
}

// Gives points that sit in the same place the same normal, so no line shows
// where two pieces of a surface meet.
function weldNormals(geometry) {
  const positions = geometry.getAttribute("position");
  const normals = geometry.getAttribute("normal");
  const sums = new Map();
  const keys = [];
  for (let index = 0; index < positions.count; index += 1) {
    const key = [positions.getX(index), positions.getY(index), positions.getZ(index)].map((value) => {
      return Math.round(value * 20000);
    }).join(",");
    keys.push(key);
    if (!sums.has(key)) {
      sums.set(key, [0, 0, 0]);
    }
    const sum = sums.get(key);
    sum[0] += normals.getX(index);
    sum[1] += normals.getY(index);
    sum[2] += normals.getZ(index);
  }
  for (let index = 0; index < positions.count; index += 1) {
    const sum = sums.get(keys[index]);
    const length = Math.hypot(sum[0], sum[1], sum[2]);
    if (length > 0.0001) {
      normals.setXYZ(index, sum[0] / length, sum[1] / length, sum[2] / length);
    }
  }
}

// How much space a triangle list encloses: negative when it is inside out.
function enclosedVolume(positions, indices) {
  let volume = 0;
  for (let corner = 0; corner < indices.length; corner += 3) {
    const first = indices[corner] * 3;
    const second = indices[corner + 1] * 3;
    const third = indices[corner + 2] * 3;
    volume += positions[first] * (positions[second + 1] * positions[third + 2] - positions[second + 2] * positions[third + 1])
      - positions[first + 1] * (positions[second] * positions[third + 2] - positions[second + 2] * positions[third])
      + positions[first + 2] * (positions[second] * positions[third + 1] - positions[second + 1] * positions[third]);
  }
  return volume;
}

// Whether the triangles of an open sheet face up (+y) more than down.
function isMostlyFacingUp(positions, indices) {
  let upward = 0;
  for (let corner = 0; corner < indices.length; corner += 3) {
    const first = indices[corner] * 3;
    const second = indices[corner + 1] * 3;
    const third = indices[corner + 2] * 3;
    upward += (positions[second + 2] - positions[first + 2]) * (positions[third] - positions[first])
      - (positions[second] - positions[first]) * (positions[third + 2] - positions[first + 2]);
  }
  return upward > 0;
}

// A surface of `columnCount` by `rowCount` squares. placeAt(column, row,
// output) is given both as 0 to 1 and writes x, y and z to output[0] to [2];
// output[3] and [4] are the place on the skin, the column and row themselves
// unless it changes them. Closed shapes always come out facing outward; an
// open sheet has no outside, so say with isFacingUp which way it should face.
function makeGrid(THREE, columnCount, rowCount, placeAt, isFacingUp) {
  const rowLength = rowCount + 1;
  const pointCount = (columnCount + 1) * rowLength;
  const positions = new Float32Array(pointCount * 3);
  const skinPlaces = new Float32Array(pointCount * 2);
  const output = [0, 0, 0, 0, 0];
  for (let column = 0; column <= columnCount; column += 1) {
    for (let row = 0; row <= rowCount; row += 1) {
      output[3] = column / columnCount;
      output[4] = row / rowCount;
      placeAt(column / columnCount, row / rowCount, output);
      const point = column * rowLength + row;
      positions.set([output[0], output[1], output[2]], point * 3);
      skinPlaces.set([output[3], output[4]], point * 2);
    }
  }
  const indices = [];
  for (let column = 0; column < columnCount; column += 1) {
    for (let row = 0; row < rowCount; row += 1) {
      const first = column * rowLength + row;
      const third = first + rowLength;
      indices.push(first, third, first + 1, first + 1, third, third + 1);
    }
  }
  let shouldFlip = enclosedVolume(positions, indices) < 0;
  if (isFacingUp !== undefined) {
    shouldFlip = isMostlyFacingUp(positions, indices) !== isFacingUp;
  }
  if (shouldFlip) {
    for (let corner = 0; corner < indices.length; corner += 3) {
      const kept = indices[corner + 1];
      indices[corner + 1] = indices[corner + 2];
      indices[corner + 2] = kept;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(skinPlaces, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  weldNormals(geometry);
  return geometry;
}

// A limb, fin or plate that follows a curve through `points`. `sizes` rows are
// [place along the curve 0 to 1, half width, half height], and `up` says which
// way its height runs, so a flat paddle is just a limb with little height.
function makeLimb(THREE, kit, options) {
  const vectors = [];
  for (const point of options.points) {
    vectors.push(new THREE.Vector3(point[0], point[1], point[2]));
  }
  const curve = new THREE.CatmullRomCurve3(vectors, false, "centripetal");
  const up = new THREE.Vector3(...valueOr(options.up, [0, 1, 0])).normalize();
  const centre = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const across = new THREE.Vector3();
  const upward = new THREE.Vector3();
  return makeGrid(THREE, options.segments, options.sides, (along, around, output) => {
    curve.getPoint(along, centre);
    curve.getTangent(along, forward);
    across.crossVectors(forward, up).normalize();
    upward.crossVectors(across, forward).normalize();
    const size = kit.sampleRows(options.sizes, along);
    const angle = around * FULL_TURN;
    const widthPart = Math.cos(angle) * size[0];
    const heightPart = Math.sin(angle) * size[1];
    output[0] = centre.x + across.x * widthPart + upward.x * heightPart;
    output[1] = centre.y + across.y * widthPart + upward.y * heightPart;
    output[2] = centre.z + across.z * widthPart + upward.z * heightPart;
  });
}

// The first value of a row table, worked out once for 256 places. Painting asks
// for it tens of thousands of times, and reading the table each time is slow.
function makeQuickRows(kit, rows) {
  const values = new Float32Array(257);
  for (let index = 0; index <= 256; index += 1) {
    values[index] = kit.sampleRows(rows, index / 256)[0];
  }
  return (along) => {
    return values[Math.round(along * 256)];
  };
}

// Adds a geometry to a list of parts that will become one mesh. `colour` is a
// Color, or colourAt(along, around, target, pointX, pointY, pointZ) which writes the colour
// of one point. `place` may hold position, rotation and scale (three numbers each).
function addPart(THREE, parts, geometry, colour, place) {
  if (place !== undefined) {
    const matrix = new THREE.Matrix4();
    matrix.compose(
      new THREE.Vector3(...valueOr(place.position, [0, 0, 0])),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...valueOr(place.rotation, [0, 0, 0]))),
      new THREE.Vector3(...valueOr(place.scale, [1, 1, 1])),
    );
    geometry.applyMatrix4(matrix);
  }
  parts.push({ geometry, colour });
}

// Joins the parts of a list into one geometry with a colour at every point,
// and frees the pieces.
function joinParts(THREE, parts) {
  let pointCount = 0;
  for (const part of parts) {
    pointCount += part.geometry.getAttribute("position").count;
  }
  const positions = new Float32Array(pointCount * 3);
  const normals = new Float32Array(pointCount * 3);
  const colours = new Float32Array(pointCount * 3);
  const skinPlaces = new Float32Array(pointCount * 2);
  const indices = [];
  const scratch = new THREE.Color();
  let start = 0;
  for (const part of parts) {
    const place = part.geometry.getAttribute("position");
    const skinPlace = part.geometry.getAttribute("uv");
    positions.set(place.array, start * 3);
    normals.set(part.geometry.getAttribute("normal").array, start * 3);
    skinPlaces.set(skinPlace.array, start * 2);
    for (let index = 0; index < place.count; index += 1) {
      if (typeof part.colour === "function") {
        part.colour(skinPlace.getX(index), skinPlace.getY(index), scratch, place.getX(index), place.getY(index), place.getZ(index));
      } else {
        scratch.copy(part.colour);
      }
      colours.set([scratch.r, scratch.g, scratch.b], (start + index) * 3);
    }
    if (part.geometry.index === null) {
      for (let index = 0; index < place.count; index += 1) {
        indices.push(start + index);
      }
    } else {
      for (const corner of part.geometry.index.array) {
        indices.push(start + corner);
      }
    }
    start += place.count;
    part.geometry.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(skinPlaces, 2));
  geometry.setIndex(indices);
  return geometry;
}

// Paints a skin: colourAt(across, up, target) gives the colour of each dot,
// both 0 to 1 and laid out like a grid's own skin places.
function paintSkin(THREE, width, height, colourAt) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  const image = context.createImageData(width, height);
  const scratch = new THREE.Color();
  const output = { r: 0, g: 0, b: 0 };
  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      colourAt((column + 0.5) / width, 1 - (row + 0.5) / height, scratch);
      scratch.getRGB(output, THREE.SRGBColorSpace);
      const base = (row * width + column) * 4;
      image.data[base] = Math.round(Math.min(Math.max(output.r, 0), 1) * 255);
      image.data[base + 1] = Math.round(Math.min(Math.max(output.g, 0), 1) * 255);
      image.data[base + 2] = Math.round(Math.min(Math.max(output.b, 0), 1) * 255);
      image.data[base + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Lets parts of a material shine by themselves, as painted in `glowTexture`
// (black where nothing shines). The model's own dispose() only frees a
// material's main texture, so this one goes when its material does.
function setGlowSkin(THREE, material, glowTexture, strength) {
  material.emissive = new THREE.Color("#ffffff");
  material.emissiveMap = glowTexture;
  material.emissiveIntensity = strength;
  material.addEventListener("dispose", () => {
    glowTexture.dispose();
  });
}

// Gives a material a sheen of colour that shows where the surface turns away
// from the eye, sliding from `nearColour` to `edgeColour` like oil on water.
function setSheen(THREE, material, nearColour, edgeColour, strength) {
  const near = new THREE.Color(nearColour);
  const edge = new THREE.Color(edgeColour);
  const nearText = near.toArray().map(toShaderNumber).join(", ");
  const edgeText = edge.toArray().map(toShaderNumber).join(", ");
  const line = "float turnedAway = 1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0);\n"
    + "totalEmissiveRadiance += mix(vec3(" + nearText + "), vec3(" + edgeText + "), smoothstep(0.35, 0.85, turnedAway)) * smoothstep(0.15, 1.0, turnedAway) * "
    + toShaderNumber(strength) + ";";
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n" + line);
  };
  material.customProgramCacheKey = () => {
    return line;
  };
}

// A number as shader text (it must have a decimal point).
function toShaderNumber(value) {
  return value.toFixed(4);
}

// Makes a mesh, adds it to a group and returns it. A mesh with hasRim gets the
// rarity's glow round it.
function addMesh(THREE, group, geometry, material, hasRim) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.userData.hasRim = hasRim;
  group.add(mesh);
  return mesh;
}

// The plain material for joined parts, coloured point by point.
function makePartMaterial(THREE, roughness, metalness) {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, side: THREE.DoubleSide });
}

// Turns a table of named colour codes into Color objects.
function makeColours(THREE, codes) {
  const colours = {};
  for (const name of Object.keys(codes)) {
    colours[name] = new THREE.Color(codes[name]);
  }
  return colours;
}

// Remembers a mesh's shape, so bendMesh can always start from it.
function keepRestShape(mesh) {
  mesh.userData.restPositions = mesh.geometry.getAttribute("position").array.slice();
  mesh.userData.isBent = false;
}

// Moves every point of the meshes in a group: moveAt(pointX, pointY, pointZ, output) is given
// the place at rest and writes the new one. With isResting they go back.
function bendMeshes(group, isResting, moveAt) {
  const output = [0, 0, 0];
  group.traverse((object) => {
    const rest = object.userData.restPositions;
    if (rest === undefined) {
      return;
    }
    if (isResting && !object.userData.isBent) {
      return;
    }
    const positions = object.geometry.getAttribute("position");
    if (isResting) {
      positions.array.set(rest);
    } else {
      for (let start = 0; start < rest.length; start += 3) {
        output[0] = rest[start];
        output[1] = rest[start + 1];
        output[2] = rest[start + 2];
        moveAt(rest[start], rest[start + 1], rest[start + 2], output);
        positions.array[start] = output[0];
        positions.array[start + 1] = output[1];
        positions.array[start + 2] = output[2];
      }
    }
    positions.needsUpdate = true;
    object.userData.isBent = !isResting;
  });
}

/* ------------------------------------------------------------------ */
/* Starfish: five plump arms, each a wedge of the disc that grows out    */
/* ------------------------------------------------------------------ */

const STAR_ARM_COUNT = 5;
const STAR_REACH = 0.5;
const STAR_HEIGHT = 0.1;
const STAR_WEDGE = Math.tan(Math.PI / STAR_ARM_COUNT);
// How far each arm leans round and how high its tip curls.
const STAR_ARMS = [
  { lean: 0.14, curl: 0.075 },
  { lean: -0.2, curl: 0.03 },
  { lean: 0.1, curl: 0.1 },
  { lean: 0.24, curl: 0.02 },
  { lean: -0.1, curl: 0.06 },
];
// [place along the arm, half width]: it flares into the web at the disc.
const STAR_WIDTHS = [[0, 0.5], [0.16, 0.32], [0.28, 0.185], [0.38, 0.13], [0.5, 0.106], [0.65, 0.088], [0.8, 0.066], [0.92, 0.043], [0.98, 0.022], [1, 0.0005]];
const STAR_HEIGHTS = [[0, 0.105], [0.2, 0.1], [0.45, 0.082], [0.7, 0.062], [0.9, 0.04], [0.98, 0.02], [1, 0.0005]];

// How far along the arms part from each other (where the wedge is as wide as the arm).
const STAR_PARTING = 0.3693;

// Where a point of an arm is: `along` the arm, `sideways` in model units,
// `height` above the middle. Writes x, y and z to output.
function placeOnStarArm(kit, armIndex, along, sideways, height, output) {
  const arm = STAR_ARMS[armIndex];
  const turn = (armIndex / STAR_ARM_COUNT) * FULL_TURN + arm.lean * Math.pow(Math.max(along - STAR_PARTING, 0), 2) * 2.2;
  const radius = along * STAR_REACH;
  output[0] = Math.cos(turn) * radius - Math.sin(turn) * sideways;
  output[1] = STAR_HEIGHT + height + arm.curl * kit.smoothStep(0.45, 1.05, along) * 1.4;
  output[2] = Math.sin(turn) * radius + Math.cos(turn) * sideways;
}

// The height of the arm's skin `sideways` from its middle line.
function starHeight(kit, along, sideways) {
  const width = kit.sampleRows(STAR_WIDTHS, along)[0];
  const share = Math.min(Math.abs(sideways) / width, 1);
  return kit.sampleRows(STAR_HEIGHTS, along)[0] * Math.sqrt(1 - share * share);
}

// One arm's top or underside.
function makeStarArm(THREE, kit, armIndex, isTop) {
  let rowCount = 8;
  if (!isTop) {
    rowCount = 4;
  }
  return makeGrid(THREE, 18, rowCount, (column, row, output) => {
    let along = (column / 0.3334) * STAR_PARTING;
    if (column > 0.3334) {
      along = STAR_PARTING + (1 - STAR_PARTING) * (1 - Math.pow((1 - column) / 0.6666, 1.3));
    }
    const width = kit.sampleRows(STAR_WIDTHS, along)[0];
    const reach = Math.min(along * STAR_REACH * STAR_WEDGE, width);
    const sideways = Math.sin((row - 0.5) * Math.PI) * reach;
    let height = starHeight(kit, along, sideways);
    if (!isTop) {
      height = -height * 0.3;
    }
    placeOnStarArm(kit, armIndex, along, sideways, height, output);
    output[3] = along;
    output[4] = 0.04 + (sideways / width + 1) * 0.31;
    if (!isTop) {
      output[4] = 0.72 + (sideways / width + 1) * 0.12;
    }
  }, isTop);
}

// How strongly the Daystar's lit slots show at a point `sideways` (in model
// units) from the middle line of an arm.
function starSlotAmount(kit, along, sideways) {
  if (along < 0.2 || along > 0.86) {
    return 0;
  }
  const slot = (along - 0.2) / 0.11;
  const gap = Math.abs(slot - Math.floor(slot) - 0.5) * 2;
  return (1 - kit.smoothStep(0.72, 0.84, gap)) * (1 - kit.smoothStep(0.006, 0.0095, Math.abs(sideways)));
}

// Paints an arm: maroon at the edges like the Daystar's shell, orange on top,
// a net of pale spines, and the dark groove of its lit slots.
function paintStar(THREE, kit, colours, seed) {
  const widthAt = makeQuickRows(kit, STAR_WIDTHS);
  return paintSkin(THREE, 256, 256, (along, up, target) => {
    if (up > 0.69) {
      const share = Math.abs((up - 0.72) / 0.12 - 1);
      target.copy(colours.under);
      target.lerp(colours.edge, kit.smoothStep(0.75, 1, share) * 0.6);
      target.lerp(colours.groove, (1 - kit.smoothStep(0.05, 0.22, share)) * 0.45);
      return;
    }
    const share = (up - 0.04) / 0.31 - 1;
    const sideways = share * widthAt(along);
    const noise = kit.valueNoise(along * 16, share * 5 + 9, seed);
    target.copy(colours.back);
    target.lerp(colours.light, (1 - kit.smoothStep(0, 0.7, Math.abs(share))) * (0.35 + noise * 0.5));
    target.lerp(colours.edge, kit.smoothStep(0.5, 1, Math.abs(share)) * 0.85);
    target.lerp(colours.edge, (1 - kit.smoothStep(0.05, 0.3, along)) * 0.35);
    const cell = 0.021;
    const line = Math.round((along * STAR_REACH) / cell);
    const shift = (Math.abs(line) % 2) * 0.5;
    const across = sideways / cell + shift;
    const distance = Math.hypot((along * STAR_REACH) / cell - line, across - Math.round(across));
    target.lerp(colours.spine, (1 - kit.smoothStep(0.16, 0.3, distance)) * 0.75);
    target.lerp(colours.groove, (1 - kit.smoothStep(0.013, 0.019, Math.abs(sideways))) * kit.smoothStep(0.15, 0.19, along) * (1 - kit.smoothStep(0.86, 0.9, along)) * 0.9);
    target.lerp(colours.lit, starSlotAmount(kit, along, sideways));
  });
}

// Builds the starfish.
function buildStarfish(THREE, kit, parts) {
  const colours = makeColours(THREE, parts.recipe.starColours);
  const skin = [];
  const small = [];
  const random = kit.seededRandom(parts.seed);
  const place = [0, 0, 0];
  for (let armIndex = 0; armIndex < STAR_ARM_COUNT; armIndex += 1) {
    addPart(THREE, skin, makeStarArm(THREE, kit, armIndex, true), colours.back);
    addPart(THREE, skin, makeStarArm(THREE, kit, armIndex, false), colours.under);
    // Rows of blunt spines beside the lit line and along both edges.
    for (const share of [-0.93, -0.42, 0.42, 0.93]) {
      for (let count = 0; count < 9; count += 1) {
        const along = 0.27 + count * 0.077 + random() * 0.02;
        const width = kit.sampleRows(STAR_WIDTHS, along)[0];
        const sideways = share * Math.min(width, along * STAR_REACH * STAR_WEDGE);
        placeOnStarArm(kit, armIndex, along, sideways, starHeight(kit, along, sideways), place);
        const turn = (armIndex / STAR_ARM_COUNT) * FULL_TURN;
        const lean = share * 1.15;
        const spine = new THREE.ConeGeometry(0.0085, 0.024, 4, 1, true);
        addPart(THREE, small, spine, colours.spine, { position: [place[0], place[1] + 0.005, place[2]], rotation: [Math.cos(turn) * lean, 0, Math.sin(turn) * lean] });
      }
    }
    // Two rows of tube feet underneath.
    for (let count = 0; count < 12; count += 1) {
      const along = 0.3 + Math.floor(count / 2) * 0.1;
      const sideways = ((count % 2) - 0.5) * 0.04;
      placeOnStarArm(kit, armIndex, along, sideways, -starHeight(kit, along, sideways) * 0.3, place);
      addPart(THREE, small, new THREE.ConeGeometry(0.008, 0.022, 3, 1, true), colours.foot, { position: [place[0], place[1] - 0.007, place[2]], rotation: [Math.PI, 0, 0] });
    }
  }
  const body = joinParts(THREE, skin);
  weldNormals(body);
  const material = new THREE.MeshStandardMaterial({ map: paintStar(THREE, kit, colours, parts.seed), roughness: 0.62, metalness: 0 });
  const widthAt = makeQuickRows(kit, STAR_WIDTHS);
  setGlowSkin(THREE, material, paintSkin(THREE, 256, 128, (along, up, target) => {
    target.setRGB(0, 0, 0);
    if (up < 0.68) {
      target.copy(colours.lit).multiplyScalar(starSlotAmount(kit, along, ((up - 0.04) / 0.31 - 1) * widthAt(along)));
    }
  }), 1.1);
  keepRestShape(addMesh(THREE, parts.groups.front, body, material, true));
  keepRestShape(addMesh(THREE, parts.groups.front, joinParts(THREE, small), makePartMaterial(THREE, 0.7, 0), false));
  addStarLens(THREE, kit, parts, colours);
}

// The one round button on a starfish's back (its sieve plate, set off to one
// side as on the real animal), here the Daystar's red lens in a dark ring.
function addStarLens(THREE, kit, parts, colours) {
  const ring = [];
  addPart(THREE, ring, new THREE.TorusGeometry(0.031, 0.009, 6, 16), colours.groove, { rotation: [Math.PI / 2, 0, 0] });
  const turn = Math.PI / STAR_ARM_COUNT;
  const position = [Math.cos(turn) * 0.062, STAR_HEIGHT + 0.099, Math.sin(turn) * 0.062];
  const ringMesh = addMesh(THREE, parts.groups.front, joinParts(THREE, ring), makePartMaterial(THREE, 0.35, 0.4), false);
  ringMesh.position.set(...position);
  ringMesh.rotation.set(0.14, 0, -0.18);
  const lens = new THREE.MeshStandardMaterial({ color: colours.lens, emissive: colours.lit, emissiveIntensity: 0.75, roughness: 0.2 });
  const lensMesh = addMesh(THREE, parts.groups.front, new THREE.SphereGeometry(0.028, 14, 8), lens, false);
  lensMesh.position.set(...position);
  lensMesh.rotation.copy(ringMesh.rotation);
  lensMesh.scale.set(1, 0.62, 1);
}

// A starfish has no tail: its arms lift and fall one after another.
function flopStarfish(groups, seconds, amount) {
  bendMeshes(groups.front, amount === 0, (pointX, pointY, pointZ, output) => {
    const radius = Math.hypot(pointX, pointZ) / STAR_REACH;
    const wave = 0.5 + 0.5 * Math.sin(seconds * 8 + Math.round((Math.atan2(pointZ, pointX) / FULL_TURN) * STAR_ARM_COUNT) * 2.2);
    output[1] = pointY + radius * radius * radius * 0.26 * wave * amount;
  });
}

/* ------------------------------------------------------------------ */
/* Blue crab. Crabs walk sideways, so this one's broad side lies along x */
/* and its face looks to +z, toward whoever is looking at it.               */
/* ------------------------------------------------------------------ */

const CRAB_HALF_WIDTH = 0.3;
const CRAB_LIFT = 0.15;
const CRAB_FRONT = [[0, 0.142], [0.25, 0.138], [0.5, 0.122], [0.75, 0.088], [1, 0.022]];
const CRAB_BACK = [[0, 0.178], [0.3, 0.172], [0.5, 0.14], [0.75, 0.066], [1, 0.0005]];

// The place on the crab's shell at `acrossShell` (-1 to 1, side to side) and
// `aroundShell` (0 to 1: along the top from front to back, then underneath).
function placeOnCrabShell(kit, acrossShell, aroundShell, output) {
  const distance = Math.abs(acrossShell);
  const front = kit.sampleRows(CRAB_FRONT, distance)[0];
  const back = -kit.sampleRows(CRAB_BACK, distance)[0];
  const angle = aroundShell * FULL_TURN;
  const middle = (front + back) * 0.5;
  const roundness = Math.sqrt(Math.max(1 - Math.pow(distance, 2.4), 0));
  let height = Math.pow(Math.abs(Math.sin(angle)), 0.75);
  if (angle < Math.PI) {
    height = height * 0.088 * (0.3 + 0.7 * roundness) * (1 - 0.1 * Math.cos(angle));
  } else {
    height = -height * 0.06 * roundness;
  }
  output[0] = acrossShell * CRAB_HALF_WIDTH;
  output[1] = CRAB_LIFT + height;
  output[2] = middle + Math.cos(angle) * (front - back) * 0.5;
}

// How strongly the woven diamonds of the Spare Rations grip show at a place on
// the shell: 0 none, 1 full. x and z are model units.
function crabWeaveAmount(kit, pointX, pointZ) {
  const across = pointX / 0.078;
  const deep = (pointZ + 0.02) / 0.064;
  const cell = across - Math.round(across);
  if (Math.abs(across) > 2.5 || Math.abs(deep) > 1.15) {
    return 0;
  }
  const size = Math.abs(cell) * 2 + Math.abs(deep);
  const outline = 1 - kit.smoothStep(0.09, 0.15, Math.abs(size - 0.86));
  const inner = 1 - kit.smoothStep(0.26, 0.36, size);
  return Math.max(outline, inner);
}

// Paints the shell: olive with blue-green edges, a copper rim along the teeth,
// the weave across the back, and white underneath.
function paintCrab(THREE, kit, colours, seed) {
  const place = [0, 0, 0];
  return paintSkin(THREE, 256, 256, (acrossUnit, around, target) => {
    const across = acrossUnit * 2 - 1;
    placeOnCrabShell(kit, across, around, place);
    if (around > 0.5) {
      target.copy(colours.under);
      target.lerp(colours.edge, 1 - kit.smoothStep(0.5, 0.56, around));
      target.lerp(colours.edge, kit.smoothStep(0.94, 1, around));
      return;
    }
    const noise = kit.valueNoise(acrossUnit * 22, around * 16, seed);
    const broad = kit.valueNoise(acrossUnit * 7, around * 6, seed + 5);
    target.copy(colours.shell);
    target.lerp(colours.shellLight, broad * 0.55);
    target.lerp(colours.edge, kit.smoothStep(0.45, 0.95, Math.abs(across)) * 0.85);
    target.lerp(colours.edge, kit.smoothStep(0.3, 0.46, around) * 0.6);
    target.lerp(colours.shellDark, kit.smoothStep(0.55, 0.85, noise) * 0.4);
    // The grooves that part the regions of a crab's shell.
    const groove = Math.abs(place[2] - 0.052 + Math.abs(place[0]) * 0.2);
    target.lerp(colours.shellDark, (1 - kit.smoothStep(0.003, 0.011, groove)) * 0.6);
    target.lerp(colours.weave, crabWeaveAmount(kit, place[0], place[2]) * 0.85);
    target.lerp(colours.copper, 1 - kit.smoothStep(0.035, 0.085, around));
  });
}

// One claw arm, from the shell to its two copper fingers. `sign` is 1 for the
// +x side and -1 for the other.
function addCrabClaw(THREE, kit, small, colours, sign) {
  // Bright blue on top, pale underneath.
  const paintArm = (along, around, target) => {
    target.copy(colours.claw);
    target.lerp(colours.clawDark, kit.smoothStep(0.55, 0.95, Math.sin(around * FULL_TURN)) * 0.55);
    target.lerp(colours.under, kit.smoothStep(0.55, 0.68, around) * (1 - kit.smoothStep(0.82, 0.95, around)) * 0.85);
  };
  const addLimb = (points, sizes, segments, colour) => {
    const placed = points.map((point) => {
      return [point[0] * sign, point[1] + CRAB_LIFT, point[2]];
    });
    addPart(THREE, small, makeLimb(THREE, kit, { points: placed, sizes, segments, sides: 7 }), colour);
  };
  addLimb([[0.17, -0.015, 0.06], [0.3, 0.005, 0.135], [0.4, 0.012, 0.165]], [[0, 0.03, 0.026], [0.6, 0.037, 0.032], [0.95, 0.032, 0.03], [1, 0.0005, 0.0005]], 7, paintArm);
  addLimb([[0.36, 0.012, 0.15], [0.41, 0.016, 0.185], [0.425, 0.014, 0.235]], [[0, 0.0005, 0.0005], [0.12, 0.026, 0.024], [0.6, 0.036, 0.034], [1, 0.0005, 0.0005]], 6, paintArm);
  // The palm, then the fixed finger that carries on from it.
  addLimb([[0.425, 0.012, 0.2], [0.395, 0.014, 0.3], [0.33, 0.01, 0.37]],
    [[0, 0.0005, 0.0005], [0.1, 0.028, 0.026], [0.45, 0.046, 0.04], [0.8, 0.042, 0.036], [1, 0.02, 0.018]], 9, paintArm);
  const paintFinger = (along, around, target) => {
    paintArm(along, around, target);
    target.lerp(colours.copper, kit.smoothStep(0.12, 0.38, along));
    target.lerp(colours.metal, kit.smoothStep(0.82, 0.95, along) * 0.7);
  };
  addLimb([[0.365, 0.004, 0.345], [0.315, 0.0, 0.412], [0.21, 0.002, 0.45], [0.165, 0.006, 0.44]],
    [[0, 0.022, 0.02], [0.35, 0.021, 0.018], [0.8, 0.011, 0.01], [1, 0.0005, 0.0005]], 8, paintFinger);
  addLimb([[0.33, 0.022, 0.325], [0.265, 0.034, 0.363], [0.185, 0.026, 0.392], [0.15, 0.012, 0.408]],
    [[0, 0.02, 0.02], [0.35, 0.019, 0.018], [0.8, 0.011, 0.01], [1, 0.0005, 0.0005]], 8, paintFinger);
  // White teeth on the inside of the lower finger, and spines along the arm.
  for (const tooth of [[0.292, 0.012, 0.4], [0.262, 0.013, 0.412], [0.23, 0.012, 0.42]]) {
    addPart(THREE, small, new THREE.ConeGeometry(0.008, 0.026, 4, 1, true), colours.under, { position: [tooth[0] * sign, tooth[1] + CRAB_LIFT, tooth[2]], rotation: [-Math.PI / 2, 0, 0] });
  }
  for (const spine of [[0.26, 0.018, 0.142], [0.315, 0.022, 0.172], [0.365, 0.024, 0.19]]) {
    addPart(THREE, small, new THREE.ConeGeometry(0.009, 0.036, 4, 1, true), colours.metal, { position: [spine[0] * sign, spine[1] + CRAB_LIFT - 0.004, spine[2]], rotation: [Math.PI / 2, 0, 0] });
  }
}

// The legs of one side: three pointed walking legs in `small`, and the paddle
// at the back.
function addCrabLegs(THREE, kit, small, colours, sign) {
  const paintLeg = (along, around, target) => {
    target.copy(colours.leg);
    target.lerp(colours.claw, kit.smoothStep(0.3, 0.75, along) * 0.8);
    target.lerp(colours.copper, kit.smoothStep(0.86, 0.95, along));
  };
  const starts = [[0.2, -0.01], [0.19, -0.055], [0.16, -0.095]];
  const reaches = [[0.48, -0.035], [0.49, -0.13], [0.43, -0.215]];
  for (let count = 0; count < 3; count += 1) {
    const start = starts[count];
    const reach = reaches[count];
    const middleX = start[0] + (reach[0] - start[0]) * 0.55;
    const middleZ = start[1] + (reach[1] - start[1]) * 0.55;
    const points = [
      [start[0] * sign, CRAB_LIFT - 0.02, start[1]],
      [middleX * sign, CRAB_LIFT + 0.016, middleZ],
      [(reach[0] - 0.035) * sign, CRAB_LIFT - 0.01, reach[1] - 0.012],
      [reach[0] * sign, CRAB_LIFT - 0.085, reach[1] - 0.03],
    ];
    addPart(THREE, small, makeLimb(THREE, kit, {
      points, segments: 9, sides: 5, up: [0, 0, 1],
      sizes: [[0, 0.014, 0.017], [0.3, 0.014, 0.018], [0.42, 0.011, 0.014], [0.55, 0.012, 0.016], [0.74, 0.008, 0.011], [1, 0.0005, 0.0005]],
    }), paintLeg);
  }
  const back = [[0.13, CRAB_LIFT - 0.01, -0.125], [0.2, CRAB_LIFT + 0.03, -0.215], [0.255, CRAB_LIFT + 0.03, -0.275]];
  const placed = back.map((point) => {
    return [point[0] * sign, point[1], point[2]];
  });
  addPart(THREE, small, makeLimb(THREE, kit, { points: placed, segments: 6, sides: 6, sizes: [[0, 0.014, 0.013], [0.5, 0.02, 0.013], [1, 0.012, 0.007]] }), paintLeg);
  const paddle = [[0.245, CRAB_LIFT + 0.031, -0.262], [0.29, CRAB_LIFT + 0.034, -0.315], [0.335, CRAB_LIFT + 0.026, -0.385]].map((point) => {
    return [point[0] * sign, point[1], point[2]];
  });
  addPart(THREE, small, makeLimb(THREE, kit, {
    points: paddle, segments: 7, sides: 8, sizes: [[0, 0.008, 0.006], [0.25, 0.028, 0.008], [0.6, 0.036, 0.007], [0.9, 0.018, 0.005], [1, 0.0005, 0.0005]],
  }), (along, around, target) => {
    target.copy(colours.claw).lerp(colours.edge, 0.35);
    target.lerp(colours.under, kit.smoothStep(0.72, 0.98, along) * 0.5);
  });
}

// Builds the crab.
function buildCrab(THREE, kit, parts) {
  const colours = makeColours(THREE, parts.recipe.crabColours);
  const shell = makeGrid(THREE, 28, 14, (column, row, output) => {
    // More of the columns near the sides, where the outline turns fastest.
    const across = Math.sin((column - 0.5) * Math.PI * 0.96) / Math.sin(Math.PI * 0.48);
    placeOnCrabShell(kit, across, row, output);
    output[3] = (across + 1) * 0.5;
  });
  const shellMaterial = new THREE.MeshStandardMaterial({ map: paintCrab(THREE, kit, colours, parts.seed), roughness: 0.36, metalness: 0.12 });
  addMesh(THREE, parts.groups.front, shell, shellMaterial, true);
  const small = [];
  const legs = [];
  for (const sign of [1, -1]) {
    addCrabClaw(THREE, kit, small, colours, sign);
    addCrabLegs(THREE, kit, legs, colours, sign);
    // The long spike at each side, from the shell's edge out.
    addPart(THREE, small, makeLimb(THREE, kit, {
      points: [[sign * 0.235, CRAB_LIFT + 0.012, 0.03], [sign * 0.315, CRAB_LIFT + 0.02, 0.026], [sign * 0.425, CRAB_LIFT + 0.034, 0.036]],
      sizes: [[0, 0.036, 0.026], [0.4, 0.024, 0.02], [1, 0.0005, 0.0005]], segments: 5, sides: 7,
    }), (along, around, target) => {
      target.copy(colours.edge).lerp(colours.copper, kit.smoothStep(0.35, 0.62, along)).lerp(colours.metal, kit.smoothStep(0.85, 1, along) * 0.5);
    });
    // Eight small teeth along the front edge.
    for (let count = 0; count < 8; count += 1) {
      const across = 0.29 + count * 0.082;
      const front = kit.sampleRows(CRAB_FRONT, across)[0];
      addPart(THREE, small, new THREE.ConeGeometry(0.0125, 0.034, 4, 1, true), colours.copper,
        { position: [sign * across * CRAB_HALF_WIDTH, CRAB_LIFT + 0.006, front + 0.006], rotation: [Math.PI / 2, 0, -sign * across * 0.75] });
    }
    // Short stalks, glossy eyes and a dot of light on each.
    addPart(THREE, small, makeLimb(THREE, kit, {
      points: [[sign * 0.045, CRAB_LIFT + 0.014, 0.125], [sign * 0.06, CRAB_LIFT + 0.036, 0.158]], up: [1, 0, 0],
      sizes: [[0, 0.013, 0.013], [1, 0.012, 0.012]], segments: 2, sides: 6,
    }), colours.claw);
    addPart(THREE, small, new THREE.SphereGeometry(0.02, 10, 8), colours.eye, { position: [sign * 0.063, CRAB_LIFT + 0.044, 0.165] });
    addPart(THREE, small, new THREE.SphereGeometry(0.0055, 6, 4), colours.white, { position: [sign * 0.063 - 0.004, CRAB_LIFT + 0.059, 0.177] });
  }
  // The mouth plates between the claws.
  addPart(THREE, small, new THREE.SphereGeometry(1, 10, 6), colours.under, { position: [0, CRAB_LIFT - 0.018, 0.108], scale: [0.062, 0.027, 0.03] });
  addMesh(THREE, parts.groups.front, joinParts(THREE, small), makePartMaterial(THREE, 0.38, 0.12), false);
  keepRestShape(addMesh(THREE, parts.groups.rear, joinParts(THREE, legs), makePartMaterial(THREE, 0.42, 0.08), false));
}

// A crab on its belly kicks with its legs, one side against the other.
function flopCrab(groups, seconds, amount) {
  bendMeshes(groups.rear, amount === 0, (pointX, pointY, pointZ, output) => {
    const reach = Math.max(Math.abs(pointX) - 0.16, 0) / 0.32;
    const beat = Math.sin(seconds * 15 + pointZ * 26 + Math.sign(pointX) * 1.6);
    output[1] = pointY + reach * 0.06 * beat * amount;
    output[2] = pointZ + reach * 0.05 * Math.cos(seconds * 15 + pointZ * 26) * amount;
  });
}

/* ------------------------------------------------------------------ */
/* Cannonball jellyfish: a firm bell that swims bell first (up to +x),   */
/* with a stubby bunch of forked arms behind it                          */
/* ------------------------------------------------------------------ */

// The bell's outline from its top, down the outside, round the rim and up
// inside: [distance from the middle line, height].
const JELLY_OUTLINE = [
  [0, 0.3], [0.095, 0.291], [0.185, 0.261], [0.258, 0.205], [0.303, 0.128], [0.319, 0.044], [0.314, -0.032], [0.294, -0.092],
  [0.27, -0.125], [0.248, -0.12], [0.232, -0.07], [0.19, 0.0], [0.11, 0.05], [0, 0.06],
];
const JELLY_COLUMNS = 36;
const JELLY_ROWS = 20;
// Where along the outline (0 to 1) the rim is.
const JELLY_RIM = 0.62;
const JELLY_TILT = -0.68;
// The bunch hangs a good way out of the bell, or the animal is just a ball.
const JELLY_ARM_WIDTH = 1.3;
const JELLY_ARM_LENGTH = 1.42;
const JELLY_TURN = 0.5;

// A point list along the bell's outline, smooth between its corners.
function jellyOutlinePoints(THREE) {
  const vectors = JELLY_OUTLINE.map((point) => {
    return new THREE.Vector3(point[0], point[1], 0);
  });
  return new THREE.CatmullRomCurve3(vectors, false, "centripetal").getPoints(JELLY_ROWS);
}

// How strongly a painted panel shows at `turn` (0 to 1 round the bell) and
// `down` (along its outline): 1 inside, 0 outside, with a crisp edge.
function jellyPanelAmount(kit, turn, down, panel) {
  const slanted = turn - (down - panel.down) * valueOr(panel.slant, 0);
  const sideways = Math.abs(slanted - panel.turn) - panel.halfTurn;
  const upright = Math.abs(down - panel.down) - panel.halfDown;
  return (1 - kit.smoothStep(-0.004, 0.002, sideways)) * (1 - kit.smoothStep(-0.006, 0.003, upright));
}

// Paints the bell: milky white with the Tractor Cannon's blue panels and black
// lines, the brown band every cannonball jelly wears, and dark violet inside.
function paintJelly(THREE, kit, colours, seed) {
  const repeat = 3;
  return paintSkin(THREE, 512, 256, (turn, down, target) => {
    if (down > JELLY_RIM) {
      target.copy(colours.inside);
      target.lerp(colours.band, 1 - kit.smoothStep(JELLY_RIM, JELLY_RIM + 0.06, down));
      return;
    }
    const noise = kit.valueNoise(turn * 26, down * 22, seed);
    target.copy(colours.bell);
    target.lerp(colours.bellShade, kit.smoothStep(0.1, 0.5, down) * 0.4 + noise * 0.14);
    // The same markings three times round, so one always faces the eye.
    const third = (turn * repeat) % 1;
    const local = third / repeat;
    const panels = [
      { turn: 0.13, halfTurn: 0.072, down: 0.35, halfDown: 0.033, colour: colours.panel },
      { turn: 0.245, halfTurn: 0.022, down: 0.35, halfDown: 0.033, slant: 0.5, colour: colours.panel },
      { turn: 0.29, halfTurn: 0.007, down: 0.35, halfDown: 0.033, slant: 0.5, colour: colours.line },
      { turn: 0.13, halfTurn: 0.072, down: 0.4, halfDown: 0.007, colour: colours.line },
      { turn: 0.05, halfTurn: 0.012, down: 0.262, halfDown: 0.012, colour: colours.warning },
    ];
    for (const panel of panels) {
      target.lerp(panel.colour, jellyPanelAmount(kit, local, down, panel));
    }
    target.lerp(colours.line, (1 - kit.smoothStep(0.004, 0.008, Math.abs(down - 0.17))) * 0.75);
    // The band has a broken upper edge and pale streaks, as on the real one.
    const edge = 0.455 + (kit.valueNoise(turn * 40, 3, seed + 8) - 0.5) * 0.02;
    const band = kit.smoothStep(edge - 0.008, edge + 0.008, down);
    target.lerp(colours.band, band);
    const streak = Math.abs(((turn * JELLY_COLUMNS) % 1) - 0.5) * 2;
    target.lerp(colours.bandLight, band * kit.smoothStep(0.62, 0.9, streak) * 0.75);
    target.lerp(colours.line, (1 - kit.smoothStep(0.005, 0.01, Math.abs(down - edge))) * 0.8);
  });
}

// The bunch of arms: eight stems that each fork in two and end in frills.
function addJellyArms(THREE, kit, small, glowing, colours, seed) {
  const random = kit.seededRandom(seed);
  addPart(THREE, small, makeLimb(THREE, kit, {
    points: [[0, 0.09, 0], [0, -0.04, 0], [0, -0.17, 0]], up: [1, 0, 0],
    sizes: [[0, 0.1, 0.1], [0.5, 0.085, 0.085], [0.75, 0.098, 0.098], [0.92, 0.055, 0.055], [1, 0.0005, 0.0005]], segments: 7, sides: 10,
  }), colours.arm);
  const paintArm = (along, around, target) => {
    target.copy(colours.arm).lerp(colours.armTip, kit.smoothStep(0.35, 1, along));
  };
  const paintFork = (along, around, target) => {
    paintArm(along, around, target);
    target.lerp(colours.glow, kit.smoothStep(0.55, 0.95, along) * 0.9);
  };
  for (let stem = 0; stem < 8; stem += 1) {
    const turn = (stem / 8) * FULL_TURN;
    const onRing = (radius, height, turnMore) => {
      return [Math.cos(turn + turnMore) * radius, height, Math.sin(turn + turnMore) * radius];
    };
    const drop = random() * 0.03;
    addPart(THREE, small, makeLimb(THREE, kit, {
      points: [onRing(0.055, -0.03, 0), onRing(0.1, -0.13, 0), onRing(0.128, -0.245 - drop, 0)], up: [-Math.sin(turn), 0, Math.cos(turn)],
      sizes: [[0, 0.036, 0.046], [0.75, 0.042, 0.054], [1, 0.0005, 0.0005]], segments: 4, sides: 6,
    }), paintArm);
    for (const side of [1, -1]) {
      const spread = side * (0.2 + random() * 0.05);
      const low = -0.325 - drop - random() * 0.025;
      addPart(THREE, small, makeLimb(THREE, kit, {
        points: [onRing(0.115, -0.185 - drop, side * 0.1), onRing(0.152, -0.26 - drop, spread), onRing(0.178, low, spread * 1.15)],
        up: [-Math.sin(turn), 0, Math.cos(turn)], sizes: [[0, 0.034, 0.036], [0.6, 0.039, 0.04], [0.9, 0.024, 0.026], [1, 0.0005, 0.0005]], segments: 4, sides: 5,
      }), paintFork);
      // Frills: small knobs up the outside of each fork, the last one lit.
      for (let knob = 0; knob < 3; knob += 1) {
        const share = knob / 2;
        const position = onRing(0.148 + share * 0.034, kit.lerp(-0.2, low + 0.006, share), spread * (0.8 + share * 0.35) + side * 0.12 * (1 - share));
        let size = 0.028 + random() * 0.006;
        if (knob === 2) {
          size = 0.0135;
        }
        const shape = new THREE.IcosahedronGeometry(size, 0);
        weldNormals(shape);
        if (knob === 2) {
          addPart(THREE, glowing, shape, colours.glow, { position });
        } else {
          addPart(THREE, small, shape, paintKnob(colours, share), { position, rotation: [random() * 3, random() * 3, 0] });
        }
      }
    }
  }
}

// The colour of a frill, browner toward the arm's end.
function paintKnob(colours, share) {
  return colours.arm.clone().lerp(colours.frill, 0.45 + share * 0.55);
}

// Builds the jellyfish. Both halves sit in a tilted group of their own, so
// the usual turning of the rear group stays about the model's own axes.
function buildJellyfish(THREE, kit, parts) {
  const colours = makeColours(THREE, parts.recipe.jellyColours);
  const outline = jellyOutlinePoints(THREE);
  const bell = makeGrid(THREE, JELLY_COLUMNS, JELLY_ROWS, (column, row, output) => {
    const point = outline[Math.round(row * JELLY_ROWS)];
    const angle = column * FULL_TURN;
    const nearRim = 1 - kit.smoothStep(0, 0.09, Math.abs(row - JELLY_RIM));
    const lobe = Math.abs(Math.sin(column * Math.PI * JELLY_COLUMNS / 3));
    output[0] = Math.cos(angle) * point.x;
    output[1] = point.y + nearRim * (0.5 - lobe) * 0.022;
    output[2] = Math.sin(angle) * point.x;
  });
  const material = new THREE.MeshStandardMaterial({ map: paintJelly(THREE, kit, colours, parts.seed), roughness: 0.3, metalness: 0 });
  setGlowSkin(THREE, material, paintSkin(THREE, 16, 128, (turn, down, target) => {
    // Violet light from inside the bell, strongest in the middle.
    target.copy(colours.glow).multiplyScalar(kit.smoothStep(JELLY_RIM + 0.03, 0.95, down));
  }), 0.9);
  setSheen(THREE, material, parts.recipe.jellyColours.glow, "#9fb8ff", 0.24);
  const tiltedBell = new THREE.Group();
  tiltedBell.rotation.set(0, JELLY_TURN, JELLY_TILT, "YXZ");
  tiltedBell.scale.setScalar(1.08);
  parts.groups.front.add(tiltedBell);
  keepRestShape(addMesh(THREE, tiltedBell, bell, material, true));
  const small = [];
  const glowing = [];
  addJellyArms(THREE, kit, small, glowing, colours, parts.seed);
  const tiltedArms = new THREE.Group();
  tiltedArms.rotation.set(0, JELLY_TURN, JELLY_TILT, "YXZ");
  tiltedArms.scale.set(JELLY_ARM_WIDTH, JELLY_ARM_LENGTH, JELLY_ARM_WIDTH);
  parts.groups.rear.add(tiltedArms);
  addMesh(THREE, tiltedArms, joinParts(THREE, small), makePartMaterial(THREE, 0.5, 0), false);
  const glowMaterial = new THREE.MeshStandardMaterial({ color: colours.glow, emissive: colours.glow, emissiveIntensity: 0.8, roughness: 0.4 });
  addMesh(THREE, tiltedArms, joinParts(THREE, glowing), glowMaterial, false);
}

// A jellyfish pulses: the bell's rim closes and opens, and the arms sway.
function flopJellyfish(groups, seconds, amount) {
  const squeeze = (0.5 - 0.5 * Math.cos(seconds * 9)) * amount;
  bendMeshes(groups.front, amount === 0, (pointX, pointY, pointZ, output) => {
    const low = Math.max(0.3 - pointY, 0) / 0.42;
    const width = 1 - low * low * 0.24 * squeeze;
    output[0] = pointX * width;
    output[1] = pointY + low * -0.05 * squeeze;
    output[2] = pointZ * width;
  });
  groups.rear.rotation.z = Math.sin(seconds * 9) * 0.12 * amount;
  groups.rear.rotation.y = Math.sin(seconds * 7) * 0.22 * amount;
}

/* ------------------------------------------------------------------ */
/* Cuttlefish: a broad flat mantle with a rippling skirt, a big head and */
/* a bunch of eight arms held forward                                    */
/* ------------------------------------------------------------------ */

const CUTTLE_LIFT = 0.07;
// [place from tail to collar, half width, height of the back, depth of the belly]
const CUTTLE_MANTLE = [
  [0, 0.0005, 0.0005, 0.0005], [0.04, 0.052, 0.026, 0.02], [0.14, 0.108, 0.052, 0.038], [0.35, 0.166, 0.082, 0.056], [0.6, 0.18, 0.094, 0.062],
  [0.82, 0.158, 0.09, 0.058], [0.94, 0.132, 0.078, 0.05], [0.985, 0.108, 0.06, 0.036], [1, 0.0005, 0.0005, 0.0005],
];
const CUTTLE_TAIL_X = -0.47;
const CUTTLE_COLLAR_X = 0.13;
const CUTTLE_HEAD = [[0, 0.0005, 0.0005, 0.0005], [0.06, 0.09, 0.052, 0.036], [0.35, 0.118, 0.068, 0.05], [0.6, 0.118, 0.07, 0.052], [0.85, 0.09, 0.058, 0.044], [1, 0.062, 0.042, 0.034]];

// A closed body from a table like the one above, between two x places. Its
// skin runs tail to nose by once round, starting at the right-hand edge.
function makeCuttleBody(THREE, kit, table, startX, endX, segments) {
  return makeGrid(THREE, segments, 14, (column, row, output) => {
    // Slower at both ends, where the outline turns fastest.
    const along = column + Math.sin(column * FULL_TURN) * -0.09;
    const size = kit.sampleRows(table, along);
    const angle = row * FULL_TURN;
    let height = size[1];
    if (Math.sin(angle) < 0) {
      height = size[2];
    }
    output[0] = kit.lerp(startX, endX, along);
    output[1] = CUTTLE_LIFT + Math.sin(angle) * height;
    output[2] = Math.cos(angle) * size[0];
    output[3] = along;
  });
}

// Where the zebra stripes are: 1 on a dark stripe, 0 on a pale one.
function cuttleStripeAmount(kit, pointX, pointZ, seed) {
  const bend = (kit.valueNoise(pointX * 7 + 40, pointZ * 9 + 40, seed) - 0.5) * 1.7;
  const wave = Math.sin(pointX * 62 + Math.abs(pointZ) * 11 + bend * 3.2);
  const broken = kit.valueNoise(pointX * 13 + 80, pointZ * 15 + 80, seed + 3);
  return kit.smoothStep(-0.05, 0.3, wave) * kit.smoothStep(0.16, 0.3, broken);
}

// Paints a cuttlefish's body: navy zebra stripes on the grey of the Cut and
// Run's barrel shroud, sky-blue camouflage blots, and a pale belly.
function paintCuttle(THREE, kit, colours, seed, table, startX, endX) {
  const widthAt = makeQuickRows(kit, table);
  return paintSkin(THREE, 256, 256, (along, around, target) => {
    const pointX = kit.lerp(startX, endX, along);
    const angle = around * FULL_TURN;
    const pointZ = Math.cos(angle) * widthAt(along);
    const upness = Math.sin(angle);
    const noise = kit.valueNoise(pointX * 60 + 90, pointZ * 60 + 90, seed + 6);
    target.copy(colours.pale);
    target.lerp(colours.sand, 0.25 + noise * 0.5);
    const blot = kit.valueNoise(pointX * 11 + 60, pointZ * 13 + 60, seed + 11);
    target.lerp(colours.sky, kit.smoothStep(0.56, 0.62, blot) * 0.9);
    target.lerp(colours.navy, cuttleStripeAmount(kit, pointX, pointZ, seed) * 0.94);
    target.lerp(colours.belly, 1 - kit.smoothStep(-0.3, 0.12, upness));
  });
}

// The skirt along one side of the mantle: a thin rippling sheet with a pale
// line near its edge.
function makeCuttleSkirt(THREE, kit, sign) {
  return makeGrid(THREE, 40, 2, (column, row, output) => {
    const along = 0.012 + column * 0.93;
    const size = kit.sampleRows(CUTTLE_MANTLE, along);
    const reach = 0.074 * kit.smoothStep(0, 0.1, column) * (1 - kit.smoothStep(0.8, 1, column) * 0.95) + 0.004;
    // Straight out at the sides, and backward round the tail.
    const backward = 1 - kit.smoothStep(0, 0.2, column);
    const inner = size[0] * 0.95;
    output[0] = kit.lerp(CUTTLE_TAIL_X, CUTTLE_COLLAR_X, along) - row * reach * backward * 0.8;
    output[1] = CUTTLE_LIFT - 0.004 + Math.sin(column * 34) * 0.017 * row * row;
    output[2] = sign * (inner + row * (reach + 0.008) * (1 - backward * 0.35));
  }, true);
}

// The eight arms, side by side in two layers, and their banding.
function addCuttleArms(THREE, kit, small, colours) {
  for (let count = 0; count < 8; count += 1) {
    const sign = 1 - (count % 2) * 2;
    const pair = Math.floor(count / 2);
    const across = [0.017, 0.043, 0.062, 0.03][pair];
    const height = [0.03, 0.016, -0.008, -0.022][pair];
    const spread = [0.016, 0.05, 0.078, 0.034][pair];
    const reach = [0.53, 0.505, 0.46, 0.49][pair];
    const tipDrop = [-0.012, -0.03, -0.045, -0.05][pair];
    const points = [
      [0.255, CUTTLE_LIFT + height, sign * across * 0.92], [0.35, CUTTLE_LIFT + height + 0.008, sign * (across + (spread - across) * 0.5)],
      [0.43, CUTTLE_LIFT + height * 0.5 + tipDrop * 0.4, sign * spread], [reach, CUTTLE_LIFT + tipDrop, sign * spread * 0.86],
    ];
    addPart(THREE, small, makeLimb(THREE, kit, {
      points, segments: 10, sides: 6, sizes: [[0, 0.0005, 0.0005], [0.1, 0.026, 0.026], [0.35, 0.024, 0.023], [0.7, 0.014, 0.014], [0.93, 0.004, 0.004], [1, 0.0005, 0.0005]],
    }), (along, around, target) => {
      const upness = Math.sin(around * FULL_TURN);
      target.copy(colours.pale).lerp(colours.sand, 0.35);
      // One broad band near the head, a narrow one, then a navy tip.
      const place = Math.round(along * 10);
      if (place === 2 || place === 3 || place === 5 || (place > 7 && pair !== 0)) {
        target.lerp(colours.navy, 0.92);
      }
      if (pair === 0) {
        target.lerp(colours.sky, kit.smoothStep(0.72, 0.95, along));
      }
      target.lerp(colours.belly, 1 - kit.smoothStep(-0.8, -0.2, upness));
    });
  }
}

// How far a point is from the W a cuttlefish has for a pupil. Both run -1 to 1.
function cuttlePupilDistance(across, up) {
  const fold = Math.abs(Math.abs(across) - 0.42);
  return Math.abs(up - (fold * 1.15 - 0.3));
}

// One eye on the side of the head, gold with a dark W, under a lid of skin.
function addCuttleEye(THREE, kit, parts, colours, eyeMaterial, sign) {
  const eye = makeGrid(THREE, 14, 8, (column, row, output) => {
    const turn = column * FULL_TURN;
    // Past the widest part, so the ball has no open back; the painted eye ends there.
    const open = row * Math.PI * 0.78;
    let skinRadius = 0.5;
    if (open < Math.PI * 0.5) {
      skinRadius = Math.sin(open) * 0.5;
    }
    output[0] = Math.cos(turn) * Math.sin(open) * 0.04;
    output[1] = Math.sin(turn) * Math.sin(open) * 0.034;
    output[2] = Math.cos(open) * 0.026 * sign;
    output[3] = 0.5 + Math.cos(turn) * skinRadius;
    output[4] = 0.5 + Math.sin(turn) * skinRadius;
  });
  const mesh = addMesh(THREE, parts.groups.front, eye, eyeMaterial, false);
  mesh.position.set(0.218, CUTTLE_LIFT + 0.034, sign * 0.098);
  mesh.rotation.set(-sign * 0.62, sign * 0.16, 0);
}

// Builds the cuttlefish.
function buildCuttlefish(THREE, kit, parts) {
  const colours = makeColours(THREE, parts.recipe.cuttleColours);
  const front = parts.groups.front;
  const mantleMaterial = new THREE.MeshStandardMaterial({ map: paintCuttle(THREE, kit, colours, parts.seed, CUTTLE_MANTLE, CUTTLE_TAIL_X, CUTTLE_COLLAR_X), roughness: 0.4, metalness: 0.05 });
  addMesh(THREE, front, makeCuttleBody(THREE, kit, CUTTLE_MANTLE, CUTTLE_TAIL_X, CUTTLE_COLLAR_X, 26), mantleMaterial, true);
  const headMaterial = new THREE.MeshStandardMaterial({ map: paintCuttle(THREE, kit, colours, parts.seed + 40, CUTTLE_HEAD, 0.08, 0.3), roughness: 0.4, metalness: 0.05 });
  addMesh(THREE, front, makeCuttleBody(THREE, kit, CUTTLE_HEAD, 0.08, 0.3, 12), headMaterial, true);
  const small = [];
  addCuttleArms(THREE, kit, small, colours);
  addMesh(THREE, front, joinParts(THREE, small), makePartMaterial(THREE, 0.45, 0), false);
  const skirts = [];
  for (const sign of [1, -1]) {
    addPart(THREE, skirts, makeCuttleSkirt(THREE, kit, sign), (along, across, target) => {
      target.copy(colours.sand).lerp(colours.sky, 0.35);
      if (across > 0.75) {
        target.copy(colours.edge);
      }
    });
  }
  keepRestShape(addMesh(THREE, parts.groups.rear, joinParts(THREE, skirts), makePartMaterial(THREE, 0.45, 0), false));
  const eyeMaterial = new THREE.MeshStandardMaterial({
    map: paintSkin(THREE, 96, 96, (across, up, target) => {
      const sideways = across * 2 - 1;
      const upright = up * 2 - 1;
      const distance = Math.hypot(sideways, upright);
      target.copy(colours.iris).lerp(colours.irisEdge, kit.smoothStep(0.5, 0.85, distance));
      if (Math.abs(sideways) < 0.78) {
        target.lerp(colours.pupil, 1 - kit.smoothStep(0.16, 0.22, cuttlePupilDistance(sideways, upright)));
      }
      target.lerp(colours.navy, kit.smoothStep(0.84, 0.9, distance));
    }),
    roughness: 0.12, metalness: 0,
  });
  for (const sign of [1, -1]) {
    addCuttleEye(THREE, kit, parts, colours, eyeMaterial, sign);
  }
}

// A cuttlefish has no tail to beat: waves run down its skirt.
function flopCuttlefish(groups, seconds, amount) {
  bendMeshes(groups.rear, amount === 0, (pointX, pointY, pointZ, output) => {
    const along = (pointX - CUTTLE_TAIL_X) / (CUTTLE_COLLAR_X - CUTTLE_TAIL_X);
    const outward = Math.abs(pointY - (CUTTLE_LIFT - 0.004)) + 0.012;
    output[1] = pointY + Math.sin(along * 20 - seconds * 18) * Math.min(outward * 1.6, 0.03) * amount;
  });
}

/* ------------------------------------------------------------------ */
/* Peacock mantis shrimp: an armoured body in plates, eyes on stalks,    */
/* bone clubs folded under the head and a wide tail fan                  */
/* ------------------------------------------------------------------ */

const MANTIS_TAIL_X = -0.33;
const MANTIS_WAIST_X = 0.03;
const MANTIS_CHEST_X = 0.15;
const MANTIS_PLATES = 6;
// [place from the tail end to the waist, half width, height of the back, depth of the belly]
const MANTIS_ABDOMEN = [[0, 0.084, 0.056, 0.04], [0.3, 0.1, 0.072, 0.048], [0.7, 0.104, 0.08, 0.052], [1, 0.094, 0.076, 0.052]];
const MANTIS_CHEST = [[0, 0.094, 0.076, 0.052], [1, 0.08, 0.072, 0.05]];
// The front shell, from its back lip to the head.
const MANTIS_SHELL = [
  [0, 0.0005, 0.0005, 0.0005], [0.03, 0.099, 0.09, 0.058], [0.3, 0.102, 0.094, 0.062], [0.65, 0.09, 0.086, 0.058], [0.88, 0.064, 0.062, 0.042], [0.97, 0.04, 0.038, 0.026], [1, 0.0005, 0.0005, 0.0005],
];
const MANTIS_SHELL_START = 0.115;
const MANTIS_SHELL_END = 0.33;

// The height of the body's middle line: the head is held up, the tail low.
function mantisMiddle(kit, pointX) {
  return 0.005 + 0.052 * kit.smoothStep(-0.05, 0.34, pointX) - 0.02 * kit.smoothStep(0.05, 0.4, -pointX);
}

// A row of overlapping plates from startX to endX: each one widens toward its
// back edge and steps in under the next. The skin runs 0 to 1 along the row.
function makeMantisPlates(THREE, kit, table, startX, endX, plateCount) {
  const steps = [0, 0.09, 0.4, 0.75];
  const places = [];
  for (let plate = 0; plate < plateCount; plate += 1) {
    for (const step of steps) {
      places.push({ along: (plate + step) / plateCount, step });
    }
  }
  places.push({ along: 1, step: 1 });
  return makeGrid(THREE, places.length - 1, 12, (column, row, output) => {
    const place = places[Math.round(column * (places.length - 1))];
    const size = kit.sampleRows(table, place.along);
    let swell = 1.085 - place.step * 0.1;
    if (place.step === 0) {
      swell = 0.97;
    }
    const angle = row * FULL_TURN;
    const sine = Math.sin(angle);
    let height = size[1];
    if (sine < 0) {
      height = size[2];
    }
    const pointX = kit.lerp(startX, endX, place.along);
    output[0] = pointX;
    output[1] = mantisMiddle(kit, pointX) + Math.sign(sine) * Math.pow(Math.abs(sine), 0.85) * height * swell;
    output[2] = Math.cos(angle) * size[0] * swell;
    output[3] = place.along;
  });
}

// Mixes the oil-on-water colours of the Wicked Implement's stock into a
// colour: bands of crimson, violet, gold and teal that wander over the shell.
// colours.mixed is only a place to work in.
function mixOilSlick(kit, colours, across, up, seed, amount, target) {
  const drift = kit.valueNoise(across * 5 + 30, up * 4 + 30, seed) * 5.2 + kit.valueNoise(across * 14 + 30, up * 11 + 30, seed + 4) * 1.1;
  const slick = [colours.teal, colours.green, colours.violet, colours.crimson, colours.gold, colours.green, colours.blue, colours.teal];
  const place = drift % (slick.length - 1);
  const start = Math.floor(place);
  colours.mixed.copy(slick[start]).lerp(slick[start + 1], kit.smoothStep(0.2, 0.8, place - start));
  target.lerp(colours.mixed, amount);
}

// Paints the plates: green with an oil slick on the back, orange-red skirts,
// and at the back edge of each plate a red band with a lit ice-blue line.
function paintMantisPlates(THREE, kit, colours, seed, isGlow) {
  let width = 384;
  if (isGlow) {
    width = 256;
  }
  return paintSkin(THREE, width, 128, (along, around, target) => {
    const upness = Math.sin(around * FULL_TURN);
    const step = (along * MANTIS_PLATES) % 1;
    const line = 1 - kit.smoothStep(0.028, 0.05, Math.abs(step - 0.235));
    const isAbove = kit.smoothStep(-0.05, 0.12, upness);
    if (isGlow) {
      target.copy(colours.ice).multiplyScalar(line * isAbove);
      return;
    }
    target.copy(colours.green);
    target.lerp(colours.olive, kit.valueNoise(along * 34, around * 24, seed + 2) * 0.45);
    mixOilSlick(kit, colours, along * 2.2, around * 2, seed, 0.15 + 0.6 * kit.smoothStep(0.25, 0.9, upness), target);
    target.lerp(colours.edge, (1 - kit.smoothStep(0.15, 0.19, step)) * 0.95);
    target.lerp(colours.edge, (1 - kit.smoothStep(-0.02, 0.16, upness)) * 0.85);
    target.lerp(colours.shade, (1 - kit.smoothStep(0.03, 0.06, Math.abs(step - 0.235))) * 0.7);
    target.lerp(colours.ice, line * isAbove);
    // A pale spot low on each plate's side.
    const spot = Math.hypot((step - 0.6) * 1.1, (upness - 0.28) * 1.6);
    target.lerp(colours.bone, 1 - kit.smoothStep(0.1, 0.15, spot));
    target.lerp(colours.under, 1 - kit.smoothStep(-0.55, -0.15, upness));
  });
}

// Paints the front shell: the same green and oil slick, with the leopard
// spots a peacock mantis shrimp wears on its cheeks.
function paintMantisShell(THREE, kit, colours, seed) {
  return paintSkin(THREE, 256, 256, (along, around, target) => {
    const angle = around * FULL_TURN;
    const upness = Math.sin(angle);
    target.copy(colours.green);
    target.lerp(colours.olive, kit.valueNoise(along * 14, around * 24, seed + 2) * 0.55);
    mixOilSlick(kit, colours, along * 0.9, around * 2, seed + 9, 0.2 + 0.6 * kit.smoothStep(0.45, 0.9, upness), target);
    // Spots in staggered rows: bone in the middle, dark round the outside.
    const sideAngle = Math.asin(Math.min(Math.max(upness, -1), 1));
    const rowPlace = (sideAngle + 0.42) / 0.33;
    const spotRow = Math.floor(rowPlace);
    if (spotRow >= 0 && spotRow < 4) {
      const columnPlace = along * 7 + (spotRow % 2) * 0.5;
      const spotColumn = Math.floor(columnPlace);
      const distance = Math.hypot(columnPlace - spotColumn - 0.5, (rowPlace - spotRow - 0.5) * 0.95);
      if (along > 0.09 && along < 0.9) {
        target.lerp(colours.shade, 1 - kit.smoothStep(0.37, 0.44, distance));
        target.lerp(colours.bone, 1 - kit.smoothStep(0.21, 0.28, distance));
      }
    }
    target.lerp(colours.edge, 1 - kit.smoothStep(0.045, 0.06, along));
    target.lerp(colours.ice, 1 - kit.smoothStep(0.008, 0.014, Math.abs(along - 0.073)));
    target.lerp(colours.edge, kit.smoothStep(0.86, 0.95, along) * 0.8);
    target.lerp(colours.under, 1 - kit.smoothStep(-0.75, -0.5, upness));
  });
}

// The clubs, the walking legs and the head's own parts on one side.
function addMantisLimbs(THREE, kit, small, colours, sign) {
  const addLimb = (points, sizes, segments, sides, colour, up) => {
    const placed = points.map((point) => {
      return [point[0], point[1], point[2] * sign];
    });
    addPart(THREE, small, makeLimb(THREE, kit, { points: placed, sizes, segments, sides, up: valueOr(up, [0, 1, 0]) }), colour);
  };
  // Upper arm forward, forearm folded back under it, and the bone club at the
  // elbow with a spear point like the rifle's.
  addLimb([[0.2, 0.008, 0.085], [0.285, -0.012, 0.104], [0.36, 0.004, 0.102]], [[0, 0.02, 0.024], [0.5, 0.028, 0.036], [0.9, 0.023, 0.028], [1, 0.0005, 0.0005]], 6, 6, (along, around, target) => {
    target.copy(colours.green).lerp(colours.edge, kit.smoothStep(0.5, 0.95, along));
  });
  addLimb([[0.352, 0.002, 0.102], [0.385, -0.038, 0.104], [0.35, -0.084, 0.104], [0.24, -0.098, 0.1]],
    [[0, 0.02, 0.022], [0.4, 0.023, 0.026], [0.75, 0.021, 0.024], [1, 0.0005, 0.0005]], 8, 6, (along, around, target) => {
      target.copy(colours.edge).lerp(colours.bone, kit.smoothStep(0.3, 0.55, along));
    });
  addLimb([[0.315, -0.09, 0.106], [0.365, -0.086, 0.107], [0.41, -0.074, 0.107], [0.45, -0.064, 0.106], [0.5, -0.054, 0.103]],
    [[0, 0.0005, 0.0005], [0.12, 0.031, 0.034], [0.32, 0.037, 0.042], [0.5, 0.02, 0.022], [0.58, 0.009, 0.01], [0.66, 0.014, 0.014], [0.74, 0.011, 0.011], [1, 0.0005, 0.0005]], 11, 7, (along, around, target) => {
      target.copy(colours.bone).lerp(colours.boneDark, kit.smoothStep(0.5, 0.6, along) * (1 - kit.smoothStep(0.62, 0.7, along)) * 0.8);
    });
  // Three thin walking legs.
  for (let count = 0; count < 3; count += 1) {
    const pointX = 0.052 + count * 0.04;
    const lean = (count - 1) * 0.022;
    const top = mantisMiddle(kit, pointX) - 0.02;
    addLimb([[pointX, top, 0.07], [pointX + lean + 0.012, top - 0.02, 0.122], [pointX + lean * 1.6 - 0.004, top - 0.088, 0.13], [pointX + lean * 2 + 0.012, -0.142, 0.142]],
      [[0, 0.013, 0.013], [0.35, 0.012, 0.012], [0.7, 0.008, 0.008], [1, 0.0005, 0.0005]], 7, 4, (along, around, target) => {
        target.copy(colours.leg).lerp(colours.bone, kit.smoothStep(0.72, 0.95, along));
      }, [1, 0, 0]);
  }
  // The paddle beside the head, orange with a crimson edge and a pale fringe.
  addLimb([[0.3, 0.03, 0.05], [0.36, 0.034, 0.088], [0.45, 0.046, 0.125]], [[0, 0.008, 0.008], [0.3, 0.012, 0.007], [0.5, 0.032, 0.006], [0.8, 0.035, 0.005], [0.97, 0.014, 0.004], [1, 0.0005, 0.0005]], 8, 6, (along, around, target) => {
    const rim = Math.abs(Math.cos(around * FULL_TURN));
    target.copy(colours.gold).lerp(colours.leg, 0.45);
    target.lerp(colours.crimson, kit.smoothStep(0.55, 0.9, rim) * kit.smoothStep(0.35, 0.5, along));
    target.lerp(colours.ice, kit.smoothStep(0.9, 1, along) * 0.8);
  }, [0, 1, 0.35]);
  // Three feelers.
  for (const feeler of [[0.62, 0.15, 0.03], [0.6, 0.1, 0.075], [0.585, 0.045, 0.05]]) {
    addLimb([[0.325, 0.052, 0.014], [0.4, 0.058 + (feeler[1] - 0.09) * 0.3, 0.02 + feeler[2] * 0.2], [feeler[0], feeler[1], feeler[2]]],
      [[0, 0.007, 0.007], [0.35, 0.005, 0.005], [1, 0.002, 0.002]], 5, 3, (along, around, target) => {
        target.copy(colours.leg).lerp(colours.crimson, kit.smoothStep(0.3, 0.8, along));
      });
  }
  // The eye's stalk, and the small mouth limbs.
  addLimb([[0.312, 0.08, 0.014], [0.345, 0.1, 0.034], [0.366, 0.118, 0.045]], [[0, 0.015, 0.015], [1, 0.014, 0.014]], 2, 5, colours.leg, [0, 0, 1]);
  addLimb([[0.29, 0.02, 0.03], [0.33, -0.015, 0.036], [0.318, -0.048, 0.034]], [[0, 0.012, 0.012], [0.6, 0.011, 0.012], [1, 0.0005, 0.0005]], 4, 4, colours.bone, [0, 0, 1]);
}

// The big ovals on stalks: blue to purple, with the lit band across the middle
// that a mantis shrimp's eye really has.
function addMantisEyes(THREE, kit, parts, colours) {
  const bandAmount = (up) => {
    return 1 - kit.smoothStep(0.045, 0.07, Math.abs(up - 0.5));
  };
  const material = new THREE.MeshStandardMaterial({
    map: paintSkin(THREE, 32, 128, (across, up, target) => {
      target.copy(colours.eyeLow).lerp(colours.eyeHigh, kit.smoothStep(0.25, 0.75, up));
      target.lerp(colours.shade, 1 - kit.smoothStep(0.075, 0.1, Math.abs(up - 0.5)));
      target.lerp(colours.ice, bandAmount(up));
    }),
    roughness: 0.14, metalness: 0.1,
  });
  setGlowSkin(THREE, material, paintSkin(THREE, 4, 128, (across, up, target) => {
    target.copy(colours.ice).multiplyScalar(bandAmount(up));
  }), 0.9);
  const eyes = [];
  for (const sign of [1, -1]) {
    addPart(THREE, eyes, new THREE.SphereGeometry(1, 12, 8), colours.eyeHigh,
      { position: [0.376, 0.136, sign * 0.053], rotation: [sign * 0.35, 0, -0.35], scale: [0.036, 0.046, 0.036] });
  }
  addMesh(THREE, parts.groups.front, joinParts(THREE, eyes), material, false);
}

// The tail fan (a bone plate with spines between two pairs of red and blue
// paddles) and the swimming flaps under the plates.
function addMantisTail(THREE, kit, small, colours) {
  const middle = mantisMiddle(kit, MANTIS_TAIL_X);
  addPart(THREE, small, makeLimb(THREE, kit, {
    points: [[-0.318, middle + 0.004, 0], [-0.38, middle + 0.002, 0], [-0.45, middle - 0.012, 0]],
    sizes: [[0, 0.07, 0.044], [0.25, 0.078, 0.044], [0.7, 0.068, 0.026], [0.95, 0.036, 0.01], [1, 0.0005, 0.0005]], segments: 7, sides: 10,
  }), (along, around, target, pointX, pointY, pointZ) => {
    target.copy(colours.bone);
    const ridge = Math.abs(Math.abs(pointZ) - 0.026);
    target.lerp(colours.boneDark, (1 - kit.smoothStep(0.004, 0.012, ridge)) * 0.55);
    target.lerp(colours.crimson, 1 - kit.smoothStep(0.1, 0.2, along));
  });
  for (const place of [[-0.44, 0.012], [-0.44, -0.012], [-0.43, 0.036], [-0.43, -0.036], [-0.4, 0.056], [-0.4, -0.056]]) {
    addPart(THREE, small, new THREE.ConeGeometry(0.007, 0.04, 4, 1, true), colours.bone,
      { position: [place[0] - 0.012, middle - 0.01, place[1]], rotation: [0, -place[1] * 9, Math.PI / 2] });
  }
  for (const sign of [1, -1]) {
    const paddles = [
      { points: [[-0.325, middle - 0.006, 0.05], [-0.385, middle - 0.012, 0.1], [-0.47, middle - 0.022, 0.125]], width: 0.034 },
      { points: [[-0.318, middle - 0.012, 0.056], [-0.355, middle - 0.022, 0.125], [-0.415, middle - 0.036, 0.185]], width: 0.034 },
    ];
    for (const paddle of paddles) {
      const placed = paddle.points.map((point) => {
        return [point[0], point[1], point[2] * sign];
      });
      addPart(THREE, small, makeLimb(THREE, kit, {
        points: placed, segments: 7, sides: 6,
        sizes: [[0, 0.013, 0.012], [0.3, 0.018, 0.01], [0.55, paddle.width, 0.007], [0.85, paddle.width * 0.95, 0.005], [0.97, 0.016, 0.004], [1, 0.0005, 0.0005]],
      }), (along, around, target) => {
        const rim = Math.abs(Math.cos(around * FULL_TURN));
        target.copy(colours.crimson).lerp(colours.blue, kit.smoothStep(0.42, 0.62, along));
        target.lerp(colours.leg, kit.smoothStep(0.7, 1, rim) * kit.smoothStep(0.35, 0.5, along) * 0.9);
        target.lerp(colours.ice, kit.smoothStep(0.86, 0.97, along) * 0.85);
      });
    }
    // Swimming flaps, one under each plate but the last.
    for (let plate = 1; plate < MANTIS_PLATES; plate += 1) {
      const pointX = kit.lerp(MANTIS_TAIL_X, MANTIS_WAIST_X, (plate + 0.55) / MANTIS_PLATES);
      const top = mantisMiddle(kit, pointX) - 0.03;
      addPart(THREE, small, makeLimb(THREE, kit, {
        points: [[pointX, top, sign * 0.062], [pointX - 0.012, top - 0.044, sign * 0.08], [pointX - 0.036, top - 0.084, sign * 0.084]], up: [1, 0, 0],
        sizes: [[0, 0.01, 0.01], [0.5, 0.007, 0.02], [0.85, 0.005, 0.017], [1, 0.0005, 0.0005]], segments: 3, sides: 5,
      }), (along, around, target) => {
        target.copy(colours.leg).lerp(colours.gold, kit.smoothStep(0.5, 1, along) * 0.8);
      });
    }
    // Bone barbs along the back, one on each plate, as on the rifle's grip.
    for (let plate = 0; plate < MANTIS_PLATES; plate += 1) {
      const along = (plate + 0.14) / MANTIS_PLATES;
      const pointX = kit.lerp(MANTIS_TAIL_X, MANTIS_WAIST_X, along);
      const size = kit.sampleRows(MANTIS_ABDOMEN, along);
      addPart(THREE, small, new THREE.ConeGeometry(0.0085, 0.04, 5, 1, true), colours.bone,
        { position: [pointX - 0.012, mantisMiddle(kit, pointX) + size[1] * 0.97 + 0.012, sign * size[0] * 0.42], rotation: [sign * 0.35, 0, 0.85] });
    }
  }
}

// Builds the mantis shrimp.
function buildMantisShrimp(THREE, kit, parts) {
  const colours = makeColours(THREE, parts.recipe.mantisColours);
  colours.mixed = new THREE.Color();
  const groups = parts.groups;
  const plateMaterial = new THREE.MeshStandardMaterial({ map: paintMantisPlates(THREE, kit, colours, parts.seed, false), roughness: 0.3, metalness: 0.25 });
  setGlowSkin(THREE, plateMaterial, paintMantisPlates(THREE, kit, colours, parts.seed, true), 0.8);
  setSheen(THREE, plateMaterial, "#1fd6c4", "#e0336a", 0.3);
  const shellMaterial = new THREE.MeshStandardMaterial({ map: paintMantisShell(THREE, kit, colours, parts.seed), roughness: 0.28, metalness: 0.2 });
  setSheen(THREE, shellMaterial, "#1fd6c4", "#e0336a", 0.3);
  keepRestShape(addMesh(THREE, groups.rear, makeMantisPlates(THREE, kit, MANTIS_ABDOMEN, MANTIS_TAIL_X, MANTIS_WAIST_X, MANTIS_PLATES), plateMaterial, true));
  addMesh(THREE, groups.front, makeMantisPlates(THREE, kit, MANTIS_CHEST, MANTIS_WAIST_X - 0.004, MANTIS_CHEST_X, 2), plateMaterial, true);
  const shell = makeGrid(THREE, 12, 12, (column, row, output) => {
    const along = column + Math.sin(column * FULL_TURN) * -0.1;
    const size = kit.sampleRows(MANTIS_SHELL, along);
    const angle = row * FULL_TURN;
    let height = size[1];
    if (Math.sin(angle) < 0) {
      height = size[2];
    }
    const pointX = kit.lerp(MANTIS_SHELL_START, MANTIS_SHELL_END, along);
    output[0] = pointX;
    output[1] = mantisMiddle(kit, pointX) + Math.sin(angle) * height;
    output[2] = Math.cos(angle) * size[0];
    output[3] = along;
  });
  addMesh(THREE, groups.front, shell, shellMaterial, true);
  const small = [];
  for (const sign of [1, -1]) {
    addMantisLimbs(THREE, kit, small, colours, sign);
  }
  addMesh(THREE, groups.front, joinParts(THREE, small), makePartMaterial(THREE, 0.36, 0.08), false);
  const tail = [];
  addMantisTail(THREE, kit, tail, colours);
  keepRestShape(addMesh(THREE, groups.rear, joinParts(THREE, tail), makePartMaterial(THREE, 0.36, 0.08), false));
  addMantisEyes(THREE, kit, parts, colours);
}

// A mantis shrimp flips itself about by curling its tail under and flicking it
// straight, so the plates bend along a curve instead of swinging stiffly.
function flopMantisShrimp(groups, seconds, amount) {
  const curl = (1.5 - 1.5 * Math.cos(seconds * 11)) * amount + 0.0001;
  const sway = Math.sin(seconds * 15) * 0.5 * amount;
  bendMeshes(groups.rear, amount === 0, (pointX, pointY, pointZ, output) => {
    const back = MANTIS_WAIST_X - pointX;
    if (back <= 0) {
      return;
    }
    const angle = curl * back;
    output[0] = MANTIS_WAIST_X - Math.sin(angle) / curl - Math.sin(angle) * pointY;
    output[1] = -(1 - Math.cos(angle)) / curl + Math.cos(angle) * pointY;
    output[2] = pointZ + sway * back * back;
  });
}

/* ------------------------------------------------------------------ */
/* Families and recipes                                                 */
/* ------------------------------------------------------------------ */

export const families = {
  "shell-starfish": { build: buildStarfish, flop: flopStarfish, isFlat: true },
  "shell-crab": { build: buildCrab, flop: flopCrab, isFlat: true },
  "shell-jellyfish": { build: buildJellyfish, flop: flopJellyfish, restTilt: 1.7, restHeight: 0.26 },
  "shell-cuttlefish": { build: buildCuttlefish, flop: flopCuttlefish, isFlat: true },
  "shell-mantis-shrimp": { build: buildMantisShrimp, flop: flopMantisShrimp, restTilt: 0.45, restHeight: 0.12 },
};

export const recipes = {
  // Daystar SMG2: an Omolon gun in worn maroon with orange-red lit slots and
  // one round red lens.
  "daystarfish": {
    family: "shell-starfish",
    colours: { back: "#d9601f", flank: "#d9601f", belly: "#f0d3a6", fin: "#8a2a24", pattern: "#ff4a1c", eye: "#101010" },
    patterns: [],
    starColours: {
      back: "#dd5f1e", light: "#f79a3c", edge: "#7c2226", under: "#f1d2a4", groove: "#2c1214", spine: "#ffe2b4",
      foot: "#f8e6c6", lit: "#ff3c14", lens: "#d81e10",
    },
  },
  // Spare Rations: gunmetal, a copper barrel, and a grip wrapped in woven grey
  // and white diamonds.
  "spare-crustaceans": {
    family: "shell-crab",
    colours: { back: "#56683f", flank: "#3f7f86", belly: "#f0ece0", fin: "#2f7fd6", pattern: "#c8703a", eye: "#101010" },
    patterns: [],
    crabColours: {
      shell: "#55663a", shellLight: "#7c8a4c", shellDark: "#2c3a28", edge: "#2f8088", under: "#f1ede2", weave: "#e4e2d6",
      copper: "#cf6f34", metal: "#33373c", claw: "#2b7be0", clawDark: "#1c4f9e", leg: "#3a97e6", eye: "#0c0d10", white: "#ffffff",
    },
  },
  // Tractor Cannon: a white shell with blue panels, black lines and a scrap of
  // warning orange, and the violet of its gravity beam.
  "tractor-cannonball-jelly": {
    family: "shell-jellyfish",
    colours: { back: "#f2f1ea", flank: "#e3e6ea", belly: "#6a4630", fin: "#d8d3c6", pattern: "#a14dff", eye: "#101010" },
    patterns: [],
    jellyColours: {
      bell: "#f7f5ee", bellShade: "#cfd9e6", band: "#6b3a1f", bandLight: "#a5703f", inside: "#3a1d5e", panel: "#2450a8", line: "#1b1d22",
      warning: "#f0a01e", arm: "#e9e4d8", armTip: "#c9b79c", frill: "#8c6244", glow: "#a848ff",
    },
  },
  // The Cut and Run: navy, a warm grey barrel shroud, and sky-blue camouflage.
  "the-cuttle-and-run": {
    family: "shell-cuttlefish",
    colours: { back: "#24365f", flank: "#8f8878", belly: "#eee9da", fin: "#7f9fc4", pattern: "#6fa8e6", eye: "#e0b23c" },
    patterns: [],
    cuttleColours: {
      navy: "#1b2b57", pale: "#d9d2bf", sand: "#a2957a", sky: "#6ba6ea", belly: "#efeadc", edge: "#f4f2ea",
      iris: "#f0c648", irisEdge: "#c98a24", pupil: "#0b0d14",
    },
  },
  // Wicked Implement: carved bone, a spear point, and a stock that shines
  // crimson, violet, gold and teal like oil on water. It is a Stasis rifle, so
  // what glows is ice blue.
  "wicked-shrimplement": {
    family: "shell-mantis-shrimp",
    colours: { back: "#1f6f52", flank: "#2f8a5c", belly: "#e8c79a", fin: "#e2512a", pattern: "#8fe6ff", eye: "#4b3fd0" },
    patterns: [],
    mantisColours: {
      green: "#1f8a5e", olive: "#7d8a35", teal: "#1f9fa8", crimson: "#a81f33", violet: "#5a2f96", gold: "#d9962c", edge: "#d8432a", leg: "#ee5a26",
      blue: "#2358c8", ice: "#8fe9ff", bone: "#eadfc0", boneDark: "#7b6a4c", shade: "#13241f", under: "#e6b98a", eyeLow: "#2c5fe0", eyeHigh: "#7a35c4",
    },
  },
};
