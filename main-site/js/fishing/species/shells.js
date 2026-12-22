// Fishing: more of our own shelled animals. A sea urchin, a tiger prawn, a
// queen conch with its snail peeping out, and a giant clam with a glowing
// mantle, each built whole here (the "build" kind of family in index.js) with
// the colours of the Destiny 2 weapon in its name.
//
// The building blocks are the ones shell.js uses: a grid of points bent into
// a surface (makeGrid), a tapering limb along a curve (makeLimb), and small
// pieces joined into one mesh (addPart and joinParts).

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
/* Sea urchin: a flattened ball under short even spines, with the        */
/* One Earth's six-chamber cylinder where its top plate sits             */
/* ------------------------------------------------------------------ */

const URCHIN_RADIUS = 0.375;
const URCHIN_TOP = 0.265;
const URCHIN_BOTTOM = 0.2;
// An urchin's shell is built of five wide and five narrow bands of plates.
const URCHIN_BANDS = 5;
const URCHIN_CROWN_RADIUS = 0.132;

// The place on the urchin's shell at `turn` (0 to 1 round it) and `down` (0 at
// the top, 1 underneath). Writes x, y and z to output.
function placeOnUrchin(turn, down, output) {
  const angle = down * Math.PI;
  const cosine = Math.cos(angle);
  const radius = Math.pow(Math.max(Math.sin(angle), 0), 0.86) * URCHIN_RADIUS;
  let height = URCHIN_TOP;
  if (cosine < 0) {
    height = URCHIN_BOTTOM;
  }
  output[0] = Math.cos(turn * FULL_TURN) * radius;
  output[1] = cosine * height;
  output[2] = Math.sin(turn * FULL_TURN) * radius;
}

// How far a place at `turn` is into one of the five narrow bands: 1 in its
// middle, 0 in the wide bands between.
function urchinBandAmount(kit, turn) {
  const band = turn * URCHIN_BANDS;
  return 1 - kit.smoothStep(0.13, 0.2, Math.abs(band - Math.round(band)));
}

// Paints the shell: pink-purple with rows of paler knobs from top to bottom,
// and a pale skin with a dark mouth in the middle of the underside.
function paintUrchin(THREE, kit, colours, seed) {
  return paintSkin(THREE, 256, 128, (turn, up, target) => {
    const down = 1 - up;
    const noise = kit.valueNoise(turn * 40, down * 20, seed);
    target.copy(colours.shell);
    target.lerp(colours.shellDark, urchinBandAmount(kit, turn) * 0.6 + noise * 0.2);
    const column = turn * 40;
    const row = down * 22 + (Math.floor(column) % 2) * 0.5;
    const distance = Math.hypot(column - Math.floor(column) - 0.5, row - Math.floor(row) - 0.5);
    target.lerp(colours.knob, (1 - kit.smoothStep(0.16, 0.36, distance)) * 0.8);
    target.lerp(colours.mouthSkin, kit.smoothStep(0.86, 0.89, down));
    target.lerp(colours.mouth, kit.smoothStep(0.955, 0.965, down));
  });
}

// Adds every spine, in staggered rings from the crown to the mouth. Each one
// stands straight out of the shell with a small lean of its own.
function addUrchinSpines(THREE, kit, small, colours, seed) {
  const random = kit.seededRandom(seed);
  const place = [0, 0, 0];
  const beside = [0, 0, 0];
  const below = [0, 0, 0];
  const upright = new THREE.Vector3(0, 1, 0);
  const outward = new THREE.Vector3();
  const leaning = new THREE.Vector3();
  const turned = new THREE.Quaternion();
  const matrix = new THREE.Matrix4();
  const evenSize = new THREE.Vector3(1, 1, 1);
  const ringCount = 14;
  for (let ring = 0; ring < ringCount; ring += 1) {
    const down = kit.lerp(0.158, 0.845, ring / (ringCount - 1));
    placeOnUrchin(0, down, place);
    const spineCount = Math.round((Math.hypot(place[0], place[2]) * FULL_TURN) / 0.069 / 5) * 5;
    for (let count = 0; count < spineCount; count += 1) {
      const turn = (count + (ring % 2) * 0.5 + (random() - 0.5) * 0.24) / spineCount;
      const downHere = down + (random() - 0.5) * 0.014;
      placeOnUrchin(turn, downHere, place);
      placeOnUrchin(turn + 0.002, downHere, beside);
      placeOnUrchin(turn, downHere + 0.004, below);
      outward.set(below[0] - place[0], below[1] - place[1], below[2] - place[2]);
      outward.cross(new THREE.Vector3(beside[0] - place[0], beside[1] - place[1], beside[2] - place[2])).normalize();
      if (outward.x * place[0] + outward.y * place[1] + outward.z * place[2] < 0) {
        outward.negate();
      }
      outward.x += (random() - 0.5) * 0.22;
      outward.y += (random() - 0.5) * 0.22;
      outward.z += (random() - 0.5) * 0.22;
      outward.normalize();
      // Short next to the crown and underneath, longest round the middle.
      const length = (0.07 + 0.034 * kit.smoothStep(0.14, 0.34, down) - 0.045 * kit.smoothStep(0.66, 0.85, down)) * (0.86 + random() * 0.28);
      const spine = new THREE.CylinderGeometry(0.0065, 0.0165, length, 3, 1, true);
      turned.setFromUnitVectors(upright, outward);
      matrix.compose(new THREE.Vector3(place[0], place[1], place[2]).addScaledVector(outward, length * 0.5 - 0.008), turned, evenSize);
      spine.applyMatrix4(matrix);
      // Lit mostly as the shell under it is, or the spines that point at the
      // viewer would be dark needles.
      const normals = spine.getAttribute("normal");
      for (let index = 0; index < normals.count; index += 1) {
        leaning.set(normals.getX(index), normals.getY(index), normals.getZ(index)).multiplyScalar(0.55).add(outward).normalize();
        normals.setXYZ(index, leaning.x, leaning.y, leaning.z);
      }
      const isPaler = random() < 0.3;
      addPart(THREE, small, spine, (around, along, target) => {
        target.copy(colours.spineBase).lerp(colours.spine, kit.smoothStep(0.05, 0.5, along));
        target.lerp(colours.spineTip, kit.smoothStep(0.5, 1, along));
        if (isPaler) {
          target.lerp(colours.spineTip, 0.3);
        }
      });
    }
  }
}

// Thin tube feet that reach out past the spines low on the five narrow bands,
// each with a little sucker at the end, and the five teeth of the mouth.
function addUrchinFeet(THREE, kit, small, colours, seed) {
  const random = kit.seededRandom(seed + 7);
  const place = [0, 0, 0];
  for (let count = 0; count < 15; count += 1) {
    const band = count % URCHIN_BANDS;
    const turn = (band + (random() - 0.5) * 0.22) / URCHIN_BANDS;
    placeOnUrchin(turn, 0.36 + Math.floor(count / URCHIN_BANDS) * 0.1, place);
    const reach = 1.3 + random() * 0.05;
    addPart(THREE, small, makeLimb(THREE, kit, {
      points: [place.slice(), [place[0] * 1.18, place[1] * 1.12 + 0.012, place[2] * 1.18], [place[0] * reach, place[1] * 1.1 - 0.018, place[2] * reach]],
      sizes: [[0, 0.0065, 0.0065], [0.6, 0.0055, 0.0055], [0.9, 0.0105, 0.0105], [1, 0.0095, 0.0095]], segments: 3, sides: 3,
    }), colours.foot);
  }
  for (let count = 0; count < 5; count += 1) {
    const turn = (count / 5) * FULL_TURN;
    addPart(THREE, small, new THREE.ConeGeometry(0.013, 0.05, 4, 1, true), colours.tooth,
      { position: [Math.cos(turn) * 0.017, -URCHIN_BOTTOM - 0.012, Math.sin(turn) * 0.017], rotation: [Math.PI - Math.sin(turn) * 0.45, 0, -Math.cos(turn) * 0.45] });
  }
}

// Paints the end of the revolver's cylinder as seen from above: worn copper,
// six dark chambers with brass rims and the pin in the middle.
function paintUrchinCrown(THREE, kit, colours, seed) {
  return paintSkin(THREE, 128, 128, (across, up, target) => {
    const sideways = (across - 0.5) * 2.2;
    const upright = (up - 0.5) * 2.2;
    const radius = Math.hypot(sideways, upright);
    const noise = kit.valueNoise(across * 18, up * 18, seed + 3);
    target.copy(colours.copper).lerp(colours.copperDark, noise * 0.5);
    target.lerp(colours.copperLight, kit.smoothStep(0.84, 0.9, radius) * (1 - kit.smoothStep(0.95, 1, radius)) * 0.8);
    target.lerp(colours.copperDark, kit.smoothStep(0.97, 1.02, radius) * 0.55);
    const sector = Math.round((Math.atan2(upright, sideways) / FULL_TURN) * 6);
    const turn = (sector / 6) * FULL_TURN;
    const distance = Math.hypot(sideways - Math.cos(turn) * 0.57, upright - Math.sin(turn) * 0.57);
    target.lerp(colours.brass, 1 - kit.smoothStep(0.23, 0.26, distance));
    target.lerp(colours.chamber, 1 - kit.smoothStep(0.175, 0.205, distance));
    target.lerp(colours.gunmetal, 1 - kit.smoothStep(0.19, 0.22, radius));
    target.lerp(colours.brass, 1 - kit.smoothStep(0.07, 0.095, radius));
  });
}

// The crown itself: a fluted disc, laid out from its middle to its rim and
// down its side.
function makeUrchinCrown(THREE, kit) {
  const rings = [[0, 0.055], [0.45, 0.055], [0.88, 0.052], [1, 0.04], [1.02, -0.04]];
  return makeGrid(THREE, 36, rings.length - 1, (turn, row, output) => {
    const ring = rings[Math.round(row * (rings.length - 1))];
    const angle = turn * FULL_TURN;
    const flute = kit.smoothStep(0.45, 1, Math.cos(angle * 6 + Math.PI)) * kit.smoothStep(0.5, 1, ring[0]);
    const share = ring[0] * (1 - flute * 0.12);
    output[0] = Math.cos(angle) * share * URCHIN_CROWN_RADIUS;
    output[1] = URCHIN_TOP + ring[1] - 0.022;
    output[2] = Math.sin(angle) * share * URCHIN_CROWN_RADIUS;
    output[3] = 0.5 + (Math.cos(angle) * share) / 2.2;
    output[4] = 0.5 + (Math.sin(angle) * share) / 2.2;
  });
}

// Builds the sea urchin.
function buildUrchin(THREE, kit, parts) {
  const colours = makeColours(THREE, parts.recipe.urchinColours);
  const front = parts.groups.front;
  const shell = makeGrid(THREE, 26, 12, (column, row, output) => {
    placeOnUrchin(column, row, output);
    output[4] = 1 - row;
  });
  addMesh(THREE, front, shell, new THREE.MeshStandardMaterial({ map: paintUrchin(THREE, kit, colours, parts.seed), roughness: 0.6, metalness: 0 }), true);
  const small = [];
  addUrchinSpines(THREE, kit, small, colours, parts.seed);
  addUrchinFeet(THREE, kit, small, colours, parts.seed);
  keepRestShape(addMesh(THREE, front, joinParts(THREE, small), makePartMaterial(THREE, 0.55, 0), false));
  addMesh(THREE, front, makeUrchinCrown(THREE, kit), new THREE.MeshStandardMaterial({ map: paintUrchinCrown(THREE, kit, colours, parts.seed), roughness: 0.36, metalness: 0.45 }), false);
}

// An urchin can only wave its spines: they lean over in a ripple that runs
// round it, more at the tips than at the roots.
function flopUrchin(groups, seconds, amount) {
  bendMeshes(groups.front, amount === 0, (pointX, pointY, pointZ, output) => {
    let height = URCHIN_TOP;
    if (pointY < 0) {
      height = URCHIN_BOTTOM;
    }
    const outward = Math.max(Math.hypot(pointX / URCHIN_RADIUS, pointY / height, pointZ / URCHIN_RADIUS) - 1, 0);
    const wave = Math.sin(seconds * 13 + Math.atan2(pointZ, pointX) * 3) * Math.min(outward, 0.4) * 0.16 * amount;
    output[0] = pointX - pointZ * wave * 2.6;
    output[1] = pointY + Math.cos(seconds * 13 + pointX * 8) * Math.min(outward, 0.4) * 0.06 * amount;
    output[2] = pointZ + pointX * wave * 2.6;
  });
}

/* ------------------------------------------------------------------ */
/* Giant tiger prawn: a hunched, side-flattened body in banded plates,   */
/* a toothed spike between stalked eyes, and feelers longer than itself  */
/* ------------------------------------------------------------------ */

// The middle line of the body from the tail end to the face, as [x, y].
const PRAWN_LINE = [[-0.385, -0.112], [-0.335, -0.05], [-0.25, 0.018], [-0.14, 0.052], [-0.02, 0.054], [0.11, 0.04], [0.245, 0.03]];
// Where along the body the tail half meets the front shell (0 tail, 1 face).
const PRAWN_WAIST = 0.55;
const PRAWN_PLATES = 6;
// [place from the tail end to the waist, half width, height of the back, depth of the belly]
const PRAWN_ABDOMEN = [[0, 0.022, 0.032, 0.03], [0.2, 0.031, 0.047, 0.043], [0.5, 0.046, 0.066, 0.062], [0.8, 0.055, 0.079, 0.077], [1, 0.057, 0.08, 0.08]];
// The front shell, from its back lip to the face.
const PRAWN_SHELL = [
  [0, 0.0005, 0.0005, 0.0005], [0.025, 0.061, 0.085, 0.086], [0.3, 0.066, 0.091, 0.09], [0.62, 0.058, 0.082, 0.076], [0.86, 0.041, 0.058, 0.05], [0.97, 0.024, 0.034, 0.028], [1, 0.0005, 0.0005, 0.0005],
];
const PRAWN_SHELL_START = 0.52;

// The curve through the middle of the body, and a way to ask it for a place:
// frameAt(along) gives { x, y, forwardX, forwardY }.
function makePrawnFrame(THREE) {
  const vectors = PRAWN_LINE.map((point) => {
    return new THREE.Vector3(point[0], point[1], 0);
  });
  const curve = new THREE.CatmullRomCurve3(vectors, false, "centripetal");
  const place = new THREE.Vector3();
  const forward = new THREE.Vector3();
  return (along) => {
    curve.getPointAt(Math.min(Math.max(along, 0), 1), place);
    curve.getTangentAt(Math.min(Math.max(along, 0), 1), forward);
    return { x: place.x, y: place.y, forwardX: forward.x, forwardY: forward.y };
  };
}

// Writes the place on a ring round the body: `turn` 0 to 1 starts at the +z
// side and goes over the back. The sides are flat and the lower edge square,
// as the side plates hang down past the belly.
function placeOnPrawnRing(frame, turn, size, swell, output) {
  const angle = turn * FULL_TURN;
  const sine = Math.sin(angle);
  const cosine = Math.cos(angle);
  let height = size[1];
  let squareness = 0.95;
  if (sine < 0) {
    height = size[2];
    squareness = 0.7;
  }
  const upward = Math.sign(sine) * Math.pow(Math.abs(sine), squareness) * height * swell;
  output[0] = frame.x - frame.forwardY * upward;
  output[1] = frame.y + frame.forwardX * upward;
  output[2] = Math.sign(cosine) * Math.pow(Math.abs(cosine), 0.8) * size[0] * swell;
}

// How strongly the ribbed orange panel of the Black Tiger shows on the front
// shell: { panel, rib, edge }, each 0 to 1. It is a slanted bar on each side.
function prawnPanelAmount(kit, along, upness) {
  const level = upness - 0.17;
  const slanted = along - level * 0.12;
  const isInside = (1 - kit.smoothStep(0.17, 0.182, Math.abs(level))) * kit.smoothStep(0.2, 0.208, slanted) * (1 - kit.smoothStep(0.71, 0.718, slanted));
  const edge = (1 - kit.smoothStep(0.24, 0.255, Math.abs(level))) * kit.smoothStep(0.17, 0.178, slanted) * (1 - kit.smoothStep(0.74, 0.748, slanted));
  const rib = Math.abs(((slanted * 17) % 1) - 0.5) * 2;
  return { panel: isInside, edge, rib: kit.smoothStep(0.5, 0.8, rib) };
}

// Paints the plates of the tail half: dark and pale tiger bands, one pair to a
// plate, a thin orange line along each side and a near-black belly.
function paintPrawnPlates(THREE, kit, colours, seed) {
  return paintSkin(THREE, 256, 256, (along, around, target) => {
    const upness = Math.sin(around * FULL_TURN);
    const step = (along * PRAWN_PLATES) % 1;
    const wander = (kit.valueNoise(along * 30, around * 14, seed) - 0.5) * 0.12 + upness * 0.07;
    const noise = kit.valueNoise(along * 70, around * 34, seed + 2);
    target.copy(colours.dark).lerp(colours.brown, noise * 0.7);
    const pale = kit.smoothStep(0.42, 0.5, step + wander) * (1 - kit.smoothStep(0.86, 0.93, step + wander));
    target.lerp(colours.pale, pale * (0.88 + noise * 0.12));
    target.lerp(colours.sage, pale * (1 - kit.smoothStep(-0.1, 0.5, upness)) * 0.55);
    target.lerp(colours.black, (1 - kit.smoothStep(0.02, 0.05, step)) * 0.8);
    const line = Math.abs(upness + 0.3);
    target.lerp(colours.black, (1 - kit.smoothStep(0.085, 0.11, line)) * 0.85);
    target.lerp(colours.orange, 1 - kit.smoothStep(0.05, 0.07, line));
    target.lerp(colours.black, (1 - kit.smoothStep(-0.93, -0.8, upness)) * 0.8);
  });
}

// Paints the front shell: the same bands, the orange panel and a dark ridge.
function paintPrawnShell(THREE, kit, colours, seed) {
  return paintSkin(THREE, 256, 256, (along, around, target) => {
    const upness = Math.sin(around * FULL_TURN);
    const wander = (kit.valueNoise(along * 9, around * 12, seed) - 0.5) * 0.07 + upness * 0.05;
    const noise = kit.valueNoise(along * 34, around * 34, seed + 2);
    target.copy(colours.dark).lerp(colours.brown, noise * 0.7);
    for (const band of [[0.1, 0.055], [0.42, 0.075], [0.8, 0.05]]) {
      target.lerp(colours.pale, (1 - kit.smoothStep(band[1] * 0.75, band[1] * 1.1, Math.abs(along + wander - band[0]))) * (0.88 + noise * 0.12));
    }
    target.lerp(colours.sage, (1 - kit.smoothStep(-0.75, -0.3, upness)) * 0.6);
    const amounts = prawnPanelAmount(kit, along, upness);
    target.lerp(colours.black, amounts.edge * 0.92);
    target.lerp(colours.orange, amounts.panel);
    target.lerp(colours.orangeDark, amounts.panel * amounts.rib * 0.85);
    target.lerp(colours.black, 1 - kit.smoothStep(0.028, 0.04, along));
    target.lerp(colours.black, (1 - kit.smoothStep(-0.95, -0.85, upness)) * 0.8);
  });
}

// The overlapping plates of the tail half, each stepping in under the next.
function makePrawnPlates(THREE, kit, frameAt) {
  const steps = [0, 0.09, 0.42, 0.78];
  const places = [];
  for (let plate = 0; plate < PRAWN_PLATES; plate += 1) {
    for (const step of steps) {
      places.push({ along: (plate + step) / PRAWN_PLATES, step });
    }
  }
  places.push({ along: 1, step: 1 });
  return makeGrid(THREE, places.length - 1, 12, (column, row, output) => {
    const place = places[Math.round(column * (places.length - 1))];
    let swell = 1.07 - place.step * 0.08;
    if (place.step === 0) {
      swell = 0.95;
    }
    placeOnPrawnRing(frameAt(place.along * PRAWN_WAIST), row, kit.sampleRows(PRAWN_ABDOMEN, place.along), swell, output);
    output[3] = place.along;
  });
}

// The toothed spike: a silver blade, squared like the rifle's barrel, that
// grows out of a keel on the shell and turns up at the end.
function addPrawnSpike(THREE, kit, small, colours) {
  const points = [[0.045, 0.122, 0], [0.14, 0.119, 0], [0.24, 0.092, 0], [0.34, 0.098, 0], [0.47, 0.148, 0]];
  addPart(THREE, small, makeLimb(THREE, kit, {
    points, segments: 12, sides: 6, sizes: [[0, 0.003, 0.003], [0.2, 0.007, 0.013], [0.5, 0.01, 0.021], [0.8, 0.0075, 0.014], [1, 0.0005, 0.0005]],
  }), (along, around, target) => {
    target.copy(colours.dark).lerp(colours.silver, kit.smoothStep(0.3, 0.46, along));
    const upness = Math.sin(around * FULL_TURN);
    target.lerp(colours.steel, (1 - kit.smoothStep(-0.5, 0.1, upness)) * kit.smoothStep(0.3, 0.46, along) * 0.75);
  });
  // Seven teeth along the top and three below, all leaning forward.
  const upper = [[0.1, 0.13], [0.15, 0.13], [0.197, 0.12], [0.242, 0.112], [0.285, 0.109], [0.328, 0.113], [0.372, 0.124]];
  for (const tooth of upper) {
    addPart(THREE, small, new THREE.ConeGeometry(0.0085, 0.036, 4, 1, true), colours.silver, { position: [tooth[0] + 0.006, tooth[1] + 0.009, 0], rotation: [0, 0, -0.85], scale: [1, 1, 0.7] });
  }
  for (const tooth of [[0.33, 0.081], [0.368, 0.094], [0.404, 0.108]]) {
    addPart(THREE, small, new THREE.ConeGeometry(0.007, 0.026, 4, 1, true), colours.steel, { position: [tooth[0] + 0.005, tooth[1] - 0.003, 0], rotation: [0, 0, -2.2], scale: [1, 1, 0.7] });
  }
}

// Everything on one side of the head: eye stalk, the flat scale beside the
// face, the feelers, the mouth legs and the five walking legs.
function addPrawnHeadLimbs(THREE, kit, small, colours, sign) {
  const addLimb = (points, sizes, segments, sides, colour, up) => {
    const placed = points.map((point) => {
      return [point[0], point[1], point[2] * sign];
    });
    addPart(THREE, small, makeLimb(THREE, kit, { points: placed, sizes, segments, sides, up: valueOr(up, [0, 1, 0]) }), colour);
  };
  addLimb([[0.215, 0.056, 0.016], [0.25, 0.072, 0.04], [0.268, 0.08, 0.056]], [[0, 0.012, 0.012], [1, 0.013, 0.013]], 2, 5, colours.brown);
  // The scale: a pale blade edged in orange.
  addLimb([[0.225, 0.028, 0.03], [0.3, 0.026, 0.058], [0.395, 0.03, 0.07]], [[0, 0.01, 0.008], [0.35, 0.023, 0.006], [0.8, 0.019, 0.004], [1, 0.0005, 0.0005]], 5, 6, (along, around, target) => {
    target.copy(colours.brown).lerp(colours.pale, kit.smoothStep(0.25, 0.45, along) * (1 - kit.smoothStep(0.62, 0.75, along)));
    target.lerp(colours.orange, kit.smoothStep(0.8, 1, along));
  }, [0, 1, 0.5]);
  // The long feeler sweeps forward, then all the way back over the body.
  addLimb([[0.225, 0.008, 0.03], [0.31, -0.004, 0.055]], [[0, 0.013, 0.013], [0.8, 0.011, 0.011], [1, 0.006, 0.006]], 2, 5, colours.brown);
  addLimb([[0.3, -0.003, 0.053], [0.42, 0.014, 0.082], [0.462, 0.1, 0.098], [0.36, 0.205, 0.092], [0.1, 0.265, 0.08], [-0.2, 0.255, 0.075], [-0.48, 0.175, 0.095]],
    [[0, 0.0065, 0.0065], [0.4, 0.0052, 0.0052], [1, 0.0022, 0.0022]], 22, 3, (along, around, target) => {
      target.copy(colours.feeler).lerp(colours.orange, (1 - kit.smoothStep(0.05, 0.25, along)) * 0.7);
    }, [0, 0, 1]);
  for (const feeler of [[0.5, 0.055, 0.035], [0.485, 0.005, 0.05]]) {
    addLimb([[0.235, 0.036, 0.012], [0.33, 0.042, 0.02], feeler], [[0, 0.008, 0.008], [0.4, 0.0055, 0.0055], [1, 0.0022, 0.0022]], 4, 3, colours.feeler);
  }
  // The hairy mouth leg that hangs under the face.
  addLimb([[0.19, -0.02, 0.024], [0.27, -0.055, 0.034], [0.285, -0.095, 0.032]], [[0, 0.013, 0.013], [0.6, 0.011, 0.012], [1, 0.0005, 0.0005]], 4, 4, (along, around, target) => {
    target.copy(colours.brown).lerp(colours.red, kit.smoothStep(0.4, 0.9, along));
  }, [0, 0, 1]);
  // Three short legs with tiny pincers, then two longer walking legs.
  const reaches = [[0.2, 0.245, -0.165], [0.165, 0.2, -0.185], [0.13, 0.155, -0.198], [0.095, 0.08, -0.202], [0.06, 0.012, -0.192]];
  for (const reach of reaches) {
    addLimb([[reach[0], -0.022, 0.034], [kit.lerp(reach[0], reach[1], 0.5) + 0.016, -0.082, 0.072], [reach[1] - 0.006, -0.135, 0.076], [reach[1] + 0.012, reach[2], 0.084]],
      [[0, 0.011, 0.012], [0.35, 0.0095, 0.0105], [0.7, 0.0065, 0.0075], [1, 0.0005, 0.0005]], 6, 4, (along, around, target) => {
        target.copy(colours.brown).lerp(colours.pale, kit.smoothStep(0.42, 0.5, along) * (1 - kit.smoothStep(0.6, 0.68, along)) * 0.9);
        target.lerp(colours.red, kit.smoothStep(0.7, 0.95, along));
      }, [1, 0, 0]);
  }
}

// The tail fan (a pointed middle spike between two pairs of banded paddles)
// and the five pairs of swimming paddles under the plates.
function addPrawnTail(THREE, kit, small, colours, frameAt) {
  const end = frameAt(0);
  // A place `back` behind the end of the body, `up` above its line.
  const behind = (back, up, side) => {
    return [end.x - end.forwardX * back - end.forwardY * up, end.y - end.forwardY * back + end.forwardX * up, side];
  };
  const upward = [-end.forwardY, end.forwardX, 0];
  addPart(THREE, small, makeLimb(THREE, kit, {
    points: [behind(-0.02, 0.012, 0), behind(0.05, 0.014, 0), behind(0.135, 0.004, 0)], up: upward,
    sizes: [[0, 0.02, 0.02], [0.4, 0.017, 0.013], [1, 0.0005, 0.0005]], segments: 4, sides: 6,
  }), (along, around, target) => {
    target.copy(colours.dark).lerp(colours.silver, kit.smoothStep(0.35, 0.8, along));
  });
  for (const sign of [1, -1]) {
    const paddles = [
      { points: [behind(-0.012, 0.0, sign * 0.012), behind(0.06, -0.002, sign * 0.036), behind(0.165, -0.012, sign * 0.056)], lift: 0.25 },
      { points: [behind(-0.016, -0.008, sign * 0.018), behind(0.045, -0.014, sign * 0.07), behind(0.13, -0.028, sign * 0.122)], lift: 0.55 },
    ];
    for (const paddle of paddles) {
      addPart(THREE, small, makeLimb(THREE, kit, {
        points: paddle.points, up: [upward[0], upward[1], sign * paddle.lift], segments: 6, sides: 6,
        sizes: [[0, 0.011, 0.011], [0.3, 0.023, 0.009], [0.65, 0.031, 0.006], [0.92, 0.022, 0.004], [1, 0.0005, 0.0005]],
      }), (along, around, target) => {
        target.copy(colours.dark).lerp(colours.pale, kit.smoothStep(0.22, 0.32, along) * (1 - kit.smoothStep(0.5, 0.6, along)));
        target.lerp(colours.orange, kit.smoothStep(0.68, 0.85, along));
      });
    }
    for (let plate = 1; plate < PRAWN_PLATES; plate += 1) {
      const along = (plate + 0.5) / PRAWN_PLATES;
      const frame = frameAt(along * PRAWN_WAIST);
      const size = kit.sampleRows(PRAWN_ABDOMEN, along);
      const root = [frame.x + frame.forwardY * size[2] * 0.75, frame.y - frame.forwardX * size[2] * 0.75];
      addPart(THREE, small, makeLimb(THREE, kit, {
        points: [[root[0], root[1], sign * size[0] * 0.55], [root[0] - 0.002, root[1] - 0.045, sign * size[0] * 0.8], [root[0] - 0.028, root[1] - 0.09, sign * size[0] * 0.75]], up: [1, 0, 0],
        sizes: [[0, 0.009, 0.013], [0.45, 0.008, 0.018], [0.8, 0.005, 0.016], [1, 0.0005, 0.0005]], segments: 4, sides: 5,
      }), (alongLimb, around, target) => {
        target.copy(colours.brown).lerp(colours.pale, kit.smoothStep(0.35, 0.45, alongLimb) * (1 - kit.smoothStep(0.55, 0.65, alongLimb)) * 0.8);
        target.lerp(colours.red, kit.smoothStep(0.65, 0.9, alongLimb));
      });
    }
  }
}

// Builds the tiger prawn.
function buildPrawn(THREE, kit, parts) {
  const colours = makeColours(THREE, parts.recipe.prawnColours);
  const groups = parts.groups;
  const frameAt = makePrawnFrame(THREE);
  const plateMaterial = new THREE.MeshStandardMaterial({ map: paintPrawnPlates(THREE, kit, colours, parts.seed), roughness: 0.3, metalness: 0.15 });
  setSheen(THREE, plateMaterial, parts.recipe.prawnColours.sage, parts.recipe.prawnColours.silver, 0.22);
  keepRestShape(addMesh(THREE, groups.rear, makePrawnPlates(THREE, kit, frameAt), plateMaterial, true));
  const shellMaterial = new THREE.MeshStandardMaterial({ map: paintPrawnShell(THREE, kit, colours, parts.seed), roughness: 0.28, metalness: 0.15 });
  setSheen(THREE, shellMaterial, parts.recipe.prawnColours.sage, parts.recipe.prawnColours.silver, 0.22);
  const shell = makeGrid(THREE, 12, 14, (column, row, output) => {
    const along = column + Math.sin(column * FULL_TURN) * -0.1;
    placeOnPrawnRing(frameAt(kit.lerp(PRAWN_SHELL_START, 1, along)), row, kit.sampleRows(PRAWN_SHELL, along), 1, output);
    output[3] = along;
  });
  addMesh(THREE, groups.front, shell, shellMaterial, true);
  const small = [];
  addPrawnSpike(THREE, kit, small, colours);
  for (const sign of [1, -1]) {
    addPrawnHeadLimbs(THREE, kit, small, colours, sign);
    addPart(THREE, small, new THREE.SphereGeometry(0.0225, 10, 7), colours.eye, { position: [0.274, 0.083, sign * 0.062] });
    addPart(THREE, small, new THREE.SphereGeometry(0.006, 5, 3), colours.silver, { position: [0.279, 0.099, sign * 0.076] });
  }
  addMesh(THREE, groups.front, joinParts(THREE, small), makePartMaterial(THREE, 0.34, 0.12), false);
  const tail = [];
  addPrawnTail(THREE, kit, tail, colours, frameAt);
  keepRestShape(addMesh(THREE, groups.rear, joinParts(THREE, tail), makePartMaterial(THREE, 0.36, 0.1), false));
}

// A prawn jumps by snapping its tail under itself, so the plates bend along a
// curve that starts at the waist instead of swinging stiffly.
function flopPrawn(groups, seconds, amount) {
  const waistX = 0.02;
  const waistY = 0.05;
  const curl = (1.7 - 2.3 * Math.cos(seconds * 11)) * amount;
  const sway = Math.sin(seconds * 15) * 0.4 * amount;
  bendMeshes(groups.rear, amount === 0, (pointX, pointY, pointZ, output) => {
    const back = waistX - pointX;
    if (back <= 0) {
      return;
    }
    const angle = curl * back;
    const cosine = Math.cos(angle * 0.5);
    const sine = Math.sin(angle * 0.5);
    const height = pointY - waistY;
    // The middle line turns by half the angle, the plates by all of it.
    output[0] = waistX - back * cosine - Math.sin(angle) * height;
    output[1] = waistY - back * sine + Math.cos(angle) * height;
    output[2] = pointZ + sway * back * back;
  });
}

/* ------------------------------------------------------------------ */
/* Queen conch: it lies on its back with the pink opening up, the spire  */
/* to the tail side (-x), and the snail peeping out of the front          */
/* ------------------------------------------------------------------ */

// The shell's reach from its middle line, from the tip of the spire (0) to
// the front end (1).
const CONCH_START_X = -0.6;
const CONCH_END_X = 0.36;
const CONCH_RADIUS = [[0, 0.003], [0.08, 0.032], [0.2, 0.082], [0.32, 0.14], [0.4, 0.182], [0.46, 0.19], [0.56, 0.176], [0.7, 0.138], [0.84, 0.09], [0.94, 0.058], [0.985, 0.036], [1, 0.0005]];
// How open the shell is (0 a plain tube, 1 a full opening), and how far the lip spreads.
const CONCH_OPENING = [[0, 0.0005], [0.3, 0.0005], [0.4, 0.6], [0.48, 1], [0.86, 1], [0.96, 0.75], [1, 0.4]];
const CONCH_LIP = [[0, 0.0005], [0.29, 0.0005], [0.33, 0.055], [0.37, 0.115], [0.42, 0.166], [0.48, 0.203], [0.55, 0.226], [0.63, 0.235], [0.71, 0.227], [0.79, 0.2], [0.86, 0.156], [0.92, 0.098], [0.97, 0.035], [1, 0.0005]];
// How far the conch is turned to its side, and its size: shell and snail
// together are about 1 long.
const CONCH_TURN = 0.3;
const CONCH_SCALE = 0.92;
const CONCH_WHORLS = 3.4;
const CONCH_SPIRE_END = 0.4;
// Where on the spire the black collar sits.
const CONCH_COLLAR = 0.195;
// Going round the shell, the outside takes this share and the rest is the
// inside of the lip and the opening.
const CONCH_OUTSIDE = 0.62;
const CONCH_FIRST_ANGLE = Math.PI / 3;
// Where the round trip bends in the open part, as [z, y] in shell reaches, and
// how much of the lip's spread is added to each: down the near side, under
// the shell, up the far side, out along the lip, and back in over the pink.
const CONCH_OPEN_CORNERS = [
  [0.5, 0.87, 0], [0.88, 0.5, 0], [1, 0, 0], [0.72, -0.72, 0], [0, -1.02, 0], [-0.76, -0.76, 0], [-1.08, -0.18, 0.04], [-1.12, 0.28, 0.28], [-1.08, 0.5, 0.7],
  [-1.06, 0.5, 1], [-1.02, 0.62, 0.96], [-0.98, 0.64, 0.6], [-0.9, 0.42, 0.2], [-0.72, 0.02, 0.03], [-0.34, -0.2, 0], [0, 0.22, 0], [0.24, 0.76, 0], [0.5, 0.87, 0],
];

// How deep the groove between two turns of the spire is at a place: 0 on a
// ledge, 1 in the groove.
function conchGroove(kit, along, angle) {
  if (along > CONCH_SPIRE_END + 0.03) {
    return 0;
  }
  const place = (along / CONCH_SPIRE_END) * CONCH_WHORLS + angle / FULL_TURN + 10;
  const step = place - Math.floor(place);
  return (1 - kit.smoothStep(0, 0.42, step)) * (1 - kit.smoothStep(CONCH_SPIRE_END - 0.03, CONCH_SPIRE_END + 0.03, along));
}

// A way to ask for a place on the shell: placeAt(along, around, output)
// writes x, y and z. `around` runs 0 to CONCH_OUTSIDE over the outside, then
// to 1 over the inside of the lip and the opening.
function makeConchPlacer(THREE, kit) {
  const cornerCount = CONCH_OPEN_CORNERS.length - 1;
  const makeCurve = (scaleColumn) => {
    return new THREE.CatmullRomCurve3(CONCH_OPEN_CORNERS.map((corner) => {
      if (scaleColumn) {
        return new THREE.Vector3(corner[2], 0, 0);
      }
      return new THREE.Vector3(corner[0], corner[1], 0);
    }), false, "catmullrom", 0.4);
  };
  const corners = makeCurve(false);
  const spreads = makeCurve(true);
  const corner = new THREE.Vector3();
  const spread = new THREE.Vector3();
  // The outside ends at the lip's edge, corner 9 of the table.
  const edgeShare = 9 / cornerCount;
  return (along, around, output) => {
    const radius = kit.sampleRows(CONCH_RADIUS, along)[0];
    const opening = kit.sampleRows(CONCH_OPENING, along)[0];
    const lip = kit.sampleRows(CONCH_LIP, along)[0];
    let share = (around / CONCH_OUTSIDE) * edgeShare;
    let angle = CONCH_FIRST_ANGLE - (around / CONCH_OUTSIDE) * Math.PI * 1.36;
    if (around > CONCH_OUTSIDE) {
      const inner = (around - CONCH_OUTSIDE) / (1 - CONCH_OUTSIDE);
      share = edgeShare + inner * (1 - edgeShare);
      angle = CONCH_FIRST_ANGLE - Math.PI * 1.36 - inner * Math.PI * 0.64;
    }
    corners.getPoint(share, corner);
    spreads.getPoint(share, spread);
    const reach = Math.max(spread.x, 0);
    const groove = 1 - conchGroove(kit, along, angle) * 0.24;
    const closedSide = Math.cos(angle) * radius * groove;
    const closedUp = Math.sin(angle) * radius * groove;
    const ripple = Math.sin(along * 34) * 0.012 * reach * opening;
    output[0] = kit.lerp(CONCH_START_X, CONCH_END_X, along) + (along - 0.52) * reach * lip * 0.85;
    output[1] = kit.lerp(closedUp, corner.y * radius + reach * lip * 0.16 + ripple, opening);
    output[2] = kit.lerp(closedSide, corner.x * radius - reach * lip, opening);
  };
}

// How strongly the Ringing Nail's red panels show on the outside: { panel,
// frame }, each 0 to 1. They lie in the hollows between the shell's ridges.
function conchPanelAmount(kit, along, around) {
  const amounts = { panel: 0, frame: 0 };
  const slanted = along + (around - 0.1) * 0.12;
  for (const row of [{ along: 0.545, start: 0.045, end: 0.34 }, { along: 0.65, start: 0.03, end: 0.25 }, { along: 0.755, start: 0.06, end: 0.31 }]) {
    const across = Math.abs(slanted - row.along);
    // Both ends are cut on a slant.
    const lengthways = Math.abs(around + (slanted - row.along) * 0.5 - (row.start + row.end) * 0.5) - (row.end - row.start) * 0.5;
    const frame = (1 - kit.smoothStep(0.031, 0.036, across)) * (1 - kit.smoothStep(0.012, 0.018, lengthways));
    const panel = (1 - kit.smoothStep(0.018, 0.023, across)) * (1 - kit.smoothStep(-0.003, 0.003, lengthways));
    amounts.frame = Math.max(amounts.frame, frame);
    amounts.panel = Math.max(amounts.panel, panel);
  }
  return amounts;
}

// Paints the shell: sandy tan outside with worn patches and red panels, and
// inside a glossy pink that turns to peach at the lip and to rose deep down.
function paintConch(THREE, kit, colours, seed) {
  const openingAt = makeQuickRows(kit, CONCH_OPENING);
  return paintSkin(THREE, 256, 256, (along, around, target) => {
    const noise = kit.valueNoise(along * 26, around * 30, seed);
    const broad = kit.valueNoise(along * 8, around * 9, seed + 4);
    target.copy(colours.sand).lerp(colours.tan, broad * 0.75);
    // Fine cords run round the shell, and growth lines run along it.
    const cord = Math.abs(((along * 52 + around * 5) % 1) - 0.5) * 2;
    target.lerp(colours.brown, kit.smoothStep(0.5, 0.95, cord) * 0.26);
    target.lerp(colours.cream, kit.smoothStep(0.58, 0.8, noise) * 0.6);
    let angle = CONCH_FIRST_ANGLE - (around / CONCH_OUTSIDE) * Math.PI * 1.36;
    if (around > CONCH_OUTSIDE) {
      angle = CONCH_FIRST_ANGLE - Math.PI * 1.36 - ((around - CONCH_OUTSIDE) / (1 - CONCH_OUTSIDE)) * Math.PI * 0.64;
    }
    target.lerp(colours.brown, kit.smoothStep(0.45, 0.95, conchGroove(kit, along, angle)) * 0.8);
    const amounts = conchPanelAmount(kit, along, around);
    target.lerp(colours.black, amounts.frame * 0.95);
    target.lerp(colours.red, amounts.panel);
    const opening = kit.smoothStep(0.3, 0.75, openingAt(along));
    const inner = (around - CONCH_OUTSIDE) / (1 - CONCH_OUTSIDE);
    if (inner > -0.05) {
      colours.mixed.copy(colours.peach).lerp(colours.pink, kit.smoothStep(0.04, 0.26, inner));
      colours.mixed.lerp(colours.rose, kit.smoothStep(0.26, 0.5, inner));
      colours.mixed.lerp(colours.pink, kit.smoothStep(0.66, 0.78, inner) * 0.9);
      colours.mixed.lerp(colours.peach, kit.smoothStep(0.86, 0.98, inner) * 0.8);
      colours.mixed.lerp(colours.cream, (0.5 + 0.5 * Math.sin(along * 95 + noise * 3)) * (1 - kit.smoothStep(0.1, 0.3, inner)) * 0.18);
      target.lerp(colours.mixed, opening * kit.smoothStep(-0.05, 0.0, inner));
    }
  });
}

// Adds the blunt spikes: a ring of big ones on the shoulder of the last turn
// and small ones that wind up the spire.
function addConchSpikes(THREE, kit, small, colours, placeAt) {
  const place = [0, 0, 0];
  const paintSpike = (along, around, target) => {
    target.copy(colours.tan).lerp(colours.sand, kit.smoothStep(0.1, 0.5, along)).lerp(colours.cream, kit.smoothStep(0.6, 1, along) * 0.6);
  };
  for (let count = 0; count < 7; count += 1) {
    const around = 0.012 + count * 0.068;
    const along = 0.435 - around * 0.08;
    placeAt(along, around, place);
    const distance = Math.hypot(place[1], place[2]);
    const outward = [-0.42, place[1] / distance, place[2] / distance];
    const length = 0.072 - Math.abs(count - 2) * 0.006;
    const points = [-0.02, length * 0.5, length].map((reach) => {
      return [place[0] + outward[0] * reach, place[1] + outward[1] * reach, place[2] + outward[2] * reach];
    });
    addPart(THREE, small, makeLimb(THREE, kit, { points, up: [1, 0, 0], sizes: [[0, 0.036, 0.042], [0.5, 0.023, 0.026], [0.88, 0.012, 0.013], [1, 0.0005, 0.0005]], segments: 4, sides: 6 }), paintSpike);
  }
  // Along the spire, each spike sits in the middle of a turn's ledge.
  for (let count = 0; count < 22; count += 1) {
    const turn = 0.75 + count * 0.115;
    const along = (turn / CONCH_WHORLS) * CONCH_SPIRE_END;
    if (Math.abs(along - CONCH_COLLAR) < 0.045) {
      // The collar sits here.
      continue;
    }
    const angle = (0.72 - turn) * FULL_TURN;
    const radius = kit.sampleRows(CONCH_RADIUS, along)[0];
    const size = 0.35 + radius * 5.2;
    const spike = new THREE.ConeGeometry(0.021 * size, 0.042 * size, 6, 1, true);
    spike.translate(0, 0.008 * size, 0);
    addPart(THREE, small, spike, (around, up, target) => {
      paintSpike(up, around, target);
    }, { position: [kit.lerp(CONCH_START_X, CONCH_END_X, along), Math.sin(angle) * radius, Math.cos(angle) * radius], rotation: [Math.PI / 2 - angle, 0, 0] });
  }
}

// The square black muzzle collar of the rifle, worn round the spire, with a
// lit red slot in each face.
function addConchCollar(THREE, kit, group, colours) {
  const middleX = kit.lerp(CONCH_START_X, CONCH_END_X, CONCH_COLLAR);
  const rings = [[-0.022, 0.05], [-0.022, 0.081], [-0.016, 0.088], [0.016, 0.088], [0.022, 0.081], [0.022, 0.05]];
  const collar = [];
  addPart(THREE, collar, makeGrid(THREE, 24, rings.length - 1, (turn, row, output) => {
    const ring = rings[Math.round(row * (rings.length - 1))];
    const angle = (turn + 0.125) * FULL_TURN;
    // A square with cut corners: the nearer of the flat sides and the corner.
    const quarter = Math.abs(((turn * 4) % 1) - 0.5) * (Math.PI / 2);
    const reach = Math.min(ring[1] / Math.cos(quarter), ring[1] * 1.2);
    output[0] = middleX + ring[0];
    output[1] = Math.sin(angle) * reach;
    output[2] = Math.cos(angle) * reach;
  }), (turn, row, target) => {
    target.copy(colours.black).lerp(colours.steel, kit.smoothStep(0.1, 0.3, row) * (1 - kit.smoothStep(0.3, 0.42, row)) * 0.6);
  });
  addMesh(THREE, group, joinParts(THREE, collar), makePartMaterial(THREE, 0.32, 0.4), false);
  const slots = [];
  for (let side = 0; side < 4; side += 1) {
    const angle = (side / 4) * FULL_TURN;
    addPart(THREE, slots, new THREE.BoxGeometry(0.014, 0.008, 0.092), colours.red,
      { position: [middleX, Math.cos(angle) * 0.0865, Math.sin(angle) * 0.0865], rotation: [angle, 0, 0] });
  }
  addMesh(THREE, group, joinParts(THREE, slots), new THREE.MeshStandardMaterial({ color: colours.red, emissive: colours.lit, emissiveIntensity: 0.9, roughness: 0.3 }), false);
}

// Paints the snail's skin, which every one of its limbs wears once: grey-brown
// with dark blotches and pale flecks. Point colours tint it further.
function paintConchFlesh(THREE, kit, colours, seed) {
  return paintSkin(THREE, 128, 128, (along, around, target) => {
    // Round the limb the noise runs up and back down, so no seam shows.
    const fold = Math.abs(around * 2 - 1);
    const blotch = kit.valueNoise(along * 13 + 20, fold * 6 + 20, seed) * 0.7 + kit.valueNoise(along * 34 + 20, fold * 15 + 20, seed + 3) * 0.3;
    const fleck = kit.valueNoise(along * 30 + 60, fold * 13 + 60, seed + 9);
    target.copy(colours.flesh).lerp(colours.fleshDark, kit.smoothStep(0.4, 0.68, blotch) * 0.8);
    target.lerp(colours.cream, kit.smoothStep(0.62, 0.85, fleck) * 0.6);
  });
}

// The snail: a mottled neck out of the opening, a long snout, two eyes on
// stalks and the foot with its brown claw.
function addConchSnail(THREE, kit, parts, group, colours) {
  const small = [];
  const addLimb = (points, sizes, segments, sides, colour, up) => {
    addPart(THREE, small, makeLimb(THREE, kit, { points, sizes, segments, sides, up: valueOr(up, [0, 1, 0]) }), colour);
  };
  // Neck and head.
  addLimb([[0.03, -0.07, -0.07], [0.12, -0.005, -0.06], [0.22, 0.075, -0.035], [0.31, 0.108, -0.01], [0.39, 0.1, 0.004]],
    [[0, 0.05, 0.03], [0.25, 0.066, 0.056], [0.6, 0.064, 0.056], [0.8, 0.055, 0.05], [0.94, 0.042, 0.038], [1, 0.0005, 0.0005]], 10, 9, colours.white);
  // Snout, with the pink ring of its mouth at the end.
  addLimb([[0.34, 0.1, 0.0], [0.41, 0.092, 0.01], [0.45, 0.06, 0.016], [0.462, 0.022, 0.018]],
    [[0, 0.038, 0.038], [0.4, 0.031, 0.031], [0.75, 0.027, 0.027], [0.93, 0.033, 0.033], [0.97, 0.026, 0.026], [1, 0.0005, 0.0005]], 9, 8, (along, around, target) => {
      target.copy(colours.white);
      target.lerp(colours.pink, kit.smoothStep(0.76, 0.86, along));
      target.lerp(colours.fleshDark, kit.smoothStep(0.97, 1, along));
    }, [0, 0, 1]);
  // The foot reaches out over the lip, with a claw at the end that kicks.
  addLimb([[0.1, -0.03, -0.1], [0.18, 0.045, -0.135], [0.27, 0.075, -0.165], [0.345, 0.05, -0.19]],
    [[0, 0.036, 0.04], [0.5, 0.05, 0.04], [0.85, 0.038, 0.027], [1, 0.0005, 0.0005]], 8, 7, colours.white);
  const claw = makeLimb(THREE, kit, {
    points: [[0.3, 0.075, -0.178], [0.36, 0.076, -0.2], [0.412, 0.054, -0.196], [0.448, 0.022, -0.17]],
    sizes: [[0, 0.012, 0.008], [0.3, 0.027, 0.012], [0.7, 0.018, 0.009], [1, 0.0005, 0.0005]], segments: 7, sides: 6,
  });
  const plain = [];
  addPart(THREE, plain, claw, (along, around, target) => {
      target.copy(colours.claw).lerp(colours.clawLight, kit.smoothStep(0.1, 0.5, Math.abs(Math.cos(around * FULL_TURN)) * along));
    });
  // Eye stalks: thick, with a thin feeler beside each eye.
  const eyes = [];
  for (const stalk of [{ middle: [0.385, 0.185, 0.055], top: [0.425, 0.232, 0.088] }, { middle: [0.4, 0.18, -0.055], top: [0.452, 0.222, -0.092] }]) {
    addLimb([[0.335, 0.118, stalk.middle[2] * 0.3], stalk.middle, stalk.top], [[0, 0.02, 0.02], [0.5, 0.0155, 0.0155], [0.85, 0.0165, 0.0165], [1, 0.02, 0.02]], 6, 6, colours.white, [0, 0, 1]);
    const side = Math.sign(stalk.middle[2]);
    addLimb([[stalk.middle[0] + 0.012, stalk.middle[1] + 0.016, stalk.middle[2] + side * 0.012], [stalk.top[0] + 0.015, stalk.top[1] - 0.01, stalk.top[2] + side * 0.03], [stalk.top[0] + 0.038, stalk.top[1] + 0.02, stalk.top[2] + side * 0.052]],
      [[0, 0.007, 0.007], [1, 0.0015, 0.0015]], 3, 4, colours.fleshDark, [0, 0, 1]);
    addPart(THREE, eyes, new THREE.SphereGeometry(0.031, 12, 9), colours.white, { rotation: [side * 0.35, 0, -0.75], position: [stalk.top[0] + 0.008, stalk.top[1] + 0.012, stalk.top[2] + side * 0.006] });
  }
  const skin = makePartMaterial(THREE, 0.32, 0);
  skin.map = paintConchFlesh(THREE, kit, colours, parts.seed);
  keepRestShape(addMesh(THREE, group, joinParts(THREE, small), skin, true));
  keepRestShape(addMesh(THREE, group, joinParts(THREE, plain), makePartMaterial(THREE, 0.35, 0), false));
  // Each eye is ringed in gold round a black middle; the top of the ball looks out.
  const eyeMaterial = new THREE.MeshStandardMaterial({
    map: paintSkin(THREE, 4, 64, (across, up, target) => {
      target.copy(colours.cream);
      target.lerp(colours.claw, kit.smoothStep(0.53, 0.56, up));
      target.lerp(colours.gold, kit.smoothStep(0.58, 0.61, up));
      target.lerp(colours.ink, kit.smoothStep(0.74, 0.77, up));
    }),
    roughness: 0.12, metalness: 0,
  });
  keepRestShape(addMesh(THREE, group, joinParts(THREE, eyes), eyeMaterial, false));
}

// Builds the queen conch.
function buildConch(THREE, kit, parts) {
  const colours = makeColours(THREE, parts.recipe.conchColours);
  colours.mixed = new THREE.Color();
  // Both groups hold a stand that turns the conch a little to its side, so the
  // journal's picture shows the spire as well as the opening.
  const groups = { front: new THREE.Group(), rear: new THREE.Group() };
  for (const name of ["front", "rear"]) {
    groups[name].rotation.y = CONCH_TURN;
    groups[name].scale.setScalar(CONCH_SCALE);
    parts.groups[name].add(groups[name]);
  }
  const front = groups.front;
  const placeAt = makeConchPlacer(THREE, kit);
  const shell = makeGrid(THREE, 36, 24, (column, row, output) => {
    // Closer together over the spire, where the turns need the detail.
    const along = column * (0.78 + 0.22 * column);
    placeAt(along, row, output);
    output[3] = along;
  });
  const material = new THREE.MeshStandardMaterial({ map: paintConch(THREE, kit, colours, parts.seed), roughness: 0.3, metalness: 0, side: THREE.DoubleSide });
  setGlowSkin(THREE, material, paintSkin(THREE, 128, 256, (along, around, target) => {
    target.copy(colours.lit).multiplyScalar(conchPanelAmount(kit, along, around).panel);
  }), 0.32);
  setSheen(THREE, material, parts.recipe.conchColours.sheenNear, parts.recipe.conchColours.sheenEdge, 0.13);
  addMesh(THREE, front, shell, material, true);
  const small = [];
  addConchSpikes(THREE, kit, small, colours, placeAt);
  addMesh(THREE, front, joinParts(THREE, small), makePartMaterial(THREE, 0.6, 0), false);
  addConchCollar(THREE, kit, front, colours);
  addConchSnail(THREE, kit, parts, groups.rear, colours);
}

// The heavy shell stays put while the snail cranes about, stretching out and
// pulling back in; the further from the opening, the more it moves.
function flopConch(groups, seconds, amount) {
  bendMeshes(groups.rear, amount === 0, (pointX, pointY, pointZ, output) => {
    const reach = Math.max(pointX - 0.14, 0);
    const swing = Math.sin(seconds * 11 - reach * 5) * amount;
    const pull = (0.5 - 0.5 * Math.cos(seconds * 7)) * amount;
    output[0] = pointX - reach * 0.32 * pull;
    output[1] = pointY + reach * 0.3 * Math.sin(seconds * 14) * amount;
    output[2] = pointZ + reach * 0.55 * swing;
  });
}

/* ------------------------------------------------------------------ */
/* Giant clam: two deeply folded halves that stand on their hinge, and a  */
/* thick wavy mantle with shining rings that spills out between them      */
/* ------------------------------------------------------------------ */

const CLAM_HINGE_Y = -0.23;
// How far the fan of each half opens to either side of straight up.
const CLAM_FAN = 1.62;
// [place from the middle (0) to the end (1), distance from the hinge to the edge]
const CLAM_REACH = [[0, 0.4], [0.25, 0.412], [0.5, 0.45], [0.75, 0.485], [0.92, 0.475], [1, 0.45]];
// [place from the hinge (0) to the edge (1), how far the half bulges out]
const CLAM_BULGE = [[0, 0.0005], [0.12, 0.09], [0.3, 0.165], [0.55, 0.212], [0.8, 0.2], [1, 0.165]];
const CLAM_FOLDS = 5;
const CLAM_MANTLE_END = 0.975;
const CLAM_LEAN = 0.3;
// Turned a little to its side, so the journal's picture shows the whole fan.
const CLAM_TURN = 0.24;
// How far inside the shell the mantle starts, so the white zigzag edge shows.
const CLAM_MANTLE_INSET = 0.036;

// The height of the folds at a place across the shell (-1 to 1): 1 on a
// ridge, -1 in a groove. The ridges of one half meet the grooves of the other.
function clamFold(across) {
  const wave = Math.cos(across * Math.PI * (CLAM_FOLDS - 1));
  return Math.sign(wave) * Math.pow(Math.abs(wave), 0.75);
}

// The place on one half of the shell. `across` is -1 to 1 along the edge,
// `out` 0 at the hinge to 1 at the edge, `side` 1 or -1 for the half, and
// `inset` how far inside the outer face it is.
function placeOnClam(kit, across, out, side, inset, output) {
  const distance = Math.abs(across);
  const angle = across * CLAM_FAN;
  const fold = clamFold(across) * side;
  const ending = Math.sqrt(Math.max(1 - Math.pow(distance, 3.2), 0));
  const foldSize = Math.pow(out, 1.15);
  const reach = kit.sampleRows(CLAM_REACH, distance)[0] * out * (1 + fold * 0.09 * foldSize * ending);
  const bulge = kit.sampleRows(CLAM_BULGE, out)[0] + fold * 0.07 * foldSize;
  output[0] = Math.sin(angle) * reach;
  output[1] = CLAM_HINGE_Y + Math.cos(angle) * reach;
  output[2] = side * Math.max(bulge - inset, 0) * ending;
}

// One half of the shell: its outer face from the hinge to the edge, over the
// thick edge, and a little way down inside.
function makeClamHalf(THREE, kit, side) {
  const rows = [[0, 0], [0.14, 0], [0.32, 0], [0.52, 0], [0.72, 0], [0.89, 0], [0.985, 0], [1, 0.012], [0.985, 0.032], [0.84, 0.046]];
  return makeGrid(THREE, 48, rows.length - 1, (column, row, output) => {
    const place = rows[Math.round(row * (rows.length - 1))];
    // More of the columns near the ends, where the two halves meet.
    const across = Math.sin((column - 0.5) * Math.PI * 0.8) / Math.sin(Math.PI * 0.4);
    placeOnClam(kit, across, place[0], side, place[1], output);
    output[3] = (across + 1) * 0.5;
    output[4] = place[0] * 0.88;
    if (place[1] > 0) {
      output[4] = 0.88 + place[1] * 2.6;
    }
  });
}

// Paints a half: crusty off-white with growth lines, navy down by the hinge
// and in the grooves, red splashed over the ridges, and the slots of the
// Claymore's pale shroud along the middle ridge.
function paintClamHalf(THREE, kit, colours, seed, side) {
  return paintSkin(THREE, 512, 128, (column, up, target) => {
    const across = column * 2 - 1;
    const out = Math.min(up / 0.88, 1);
    const fold = clamFold(across) * side;
    const noise = kit.valueNoise(column * 46, up * 18, seed + side);
    const broad = kit.valueNoise(column * 12 + 7, up * 5 + 7, seed + side * 3 + 9);
    target.copy(colours.shell).lerp(colours.shellGrey, broad * 0.6);
    // Growth lines dip in the grooves, like ripples in cloth.
    const growth = Math.abs((((out * 13 - fold * 0.5) % 1) + 1) % 1 - 0.5) * 2;
    target.lerp(colours.crust, kit.smoothStep(0.62, 0.95, growth) * 0.4);
    target.lerp(colours.crust, kit.smoothStep(0.62, 0.8, noise) * (1 - out) * 0.7);
    target.lerp(colours.navy, (1 - kit.smoothStep(-0.92, -0.3, fold)) * kit.smoothStep(0.1, 0.35, out) * (1 - kit.smoothStep(0.9, 1, out)));
    target.lerp(colours.navy, (1 - kit.smoothStep(0.1, 0.24, out + (noise - 0.5) * 0.12)) * 0.9);
    // Red paint thrown at the shell: ragged patches with drops round them.
    const warpAcross = (kit.valueNoise(column * 26 + 5, up * 11 + 5, seed + 41) - 0.5) * 0.9;
    const warpUp = (kit.valueNoise(column * 26 + 9, up * 11 + 9, seed + 43) - 0.5) * 0.9;
    const splash = kit.valueNoise(column * 9 + 3 + warpAcross, up * 4.5 + 3 + warpUp, seed + side * 5 + 21) * 0.72 + kit.valueNoise(column * 40, up * 17, seed + side + 33) * 0.24 + kit.valueNoise(column * 90, up * 40, seed + side + 35) * 0.12;
    const isOnRidge = kit.smoothStep(-0.35, 0.05, fold) * kit.smoothStep(0.3, 0.42, out) * (1 - kit.smoothStep(0.93, 0.97, out));
    target.lerp(colours.red, kit.smoothStep(0.57, 0.6, splash) * isOnRidge);
    // The slotted rib: the ridge nearest the middle of this half.
    let ridge = 0;
    if (side < 0) {
      ridge = 0.25;
    }
    const sideways = Math.abs(across - ridge) * out;
    const isRib = (1 - kit.smoothStep(0.05, 0.056, sideways)) * kit.smoothStep(0.24, 0.27, out) * (1 - kit.smoothStep(0.93, 0.95, out));
    target.lerp(colours.shellGrey, isRib);
    const slot = Math.abs((((out - 0.24) * 8.4) % 1) - 0.5);
    target.lerp(colours.navyDark, isRib * (1 - kit.smoothStep(0.024, 0.03, sideways)) * (1 - kit.smoothStep(0.29, 0.35, slot)));
    // Clean white at the edge, pearl inside.
    target.lerp(colours.white, kit.smoothStep(0.95, 1, out) * 0.9);
  });
}

// The place on the mantle: `across` -1 to 1 along the clam, `over` -1 to 1
// from one half to the other. It puffs up near the shell, dips in the middle
// and laps up to the shell's edges in soft waves.
function placeOnMantle(kit, across, over, first, second, output) {
  placeOnClam(kit, across, 0.985, 1, CLAM_MANTLE_INSET, first);
  placeOnClam(kit, across, 0.985, -1, CLAM_MANTLE_INSET, second);
  const share = (over + 1) * 0.5;
  const edge = Math.abs(over);
  const angle = across * CLAM_FAN;
  const ending = 1 - Math.pow(Math.abs(across) / CLAM_MANTLE_END, 6);
  const ripple = Math.sin(across * 46 + Math.sign(over) * 1.4) * 0.012 * Math.pow(edge, 4) * ending;
  // It lies flat and a little inside the shell at both ends of the clam, or it
  // would hang out of them.
  const atEnds = kit.smoothStep(0.66, 0.95, Math.abs(across));
  const puff = -0.07 + 0.105 * kit.smoothStep(0.05, 0.62, edge) - 0.045 * kit.smoothStep(0.78, 1, edge);
  const lift = kit.lerp(puff + ripple, -0.022, atEnds);
  output[0] = kit.lerp(second[0], first[0], share) + Math.sin(angle) * lift;
  output[1] = kit.lerp(second[1], first[1], share) + Math.cos(angle) * lift;
  const hang = kit.smoothStep(0.4, 1, edge) * -0.004 * (1 - atEnds);
  output[2] = kit.lerp(second[2], first[2], share) + Math.sign(over) * (hang + ripple * 1.6);
}

// How much of a shining ring there is at a place on the mantle: { ring, spot },
// each 0 to 1. Rings are packed closest along the edges.
function mantleRingAmount(kit, across, over, seed) {
  const amounts = { ring: 0, spot: 0 };
  const edge = Math.abs(over);
  const scale = kit.lerp(13, 17, kit.smoothStep(0.4, 0.7, edge));
  const pointX = across * scale * 1.9 + 60;
  const pointY = over * scale * 0.46 + 60;
  const row = Math.floor(pointY);
  const shifted = pointX + (row % 2) * 0.5;
  const column = Math.floor(shifted);
  const roll = kit.cellHash(column, row, seed);
  // Fewer toward the middle, where the plain mantle shows.
  if (roll > 0.5 + 0.36 * kit.smoothStep(0.25, 0.65, edge)) {
    return amounts;
  }
  const size = 0.25 + kit.cellHash(column, row, seed + 1) * 0.16;
  const centreX = column + 0.5 + (kit.cellHash(column, row, seed + 2) - 0.5) * 0.24;
  const centreY = row + 0.5 + (kit.cellHash(column, row, seed + 3) - 0.5) * 0.24;
  const distance = Math.hypot(shifted - centreX, pointY - centreY);
  if (roll < 0.3) {
    amounts.ring = 1 - kit.smoothStep(0.09, 0.14, Math.abs(distance - size));
  } else {
    amounts.spot = 1 - kit.smoothStep(size * 0.6, size * 0.95, distance);
  }
  return amounts;
}

// Paints the mantle, or with isGlow only what shines on it.
function paintMantle(THREE, kit, colours, seed, isGlow) {
  let width = 512;
  let height = 192;
  if (isGlow) {
    width = 256;
    height = 128;
  }
  return paintSkin(THREE, width, height, (column, up, target) => {
    const across = column * 2 - 1;
    const over = up * 2 - 1;
    const edge = Math.abs(over);
    const amounts = mantleRingAmount(kit, across, over, seed);
    const line = 1 - kit.smoothStep(0.008, 0.024, Math.abs(edge - 0.95));
    if (isGlow) {
      target.copy(colours.lit).multiplyScalar(amounts.ring * 0.9 + line * 0.75);
      colours.mixed.copy(colours.litBlue).multiplyScalar(amounts.spot * 0.8);
      target.add(colours.mixed);
      return;
    }
    const noise = kit.valueNoise(column * 40, up * 12, seed + 6);
    target.copy(colours.mantle).lerp(colours.mantleGold, kit.valueNoise(column * 14, up * 5, seed + 2) * 0.8);
    target.lerp(colours.mantleDark, noise * 0.35 + (1 - kit.smoothStep(0.03, 0.3, edge)) * 0.5);
    target.lerp(colours.mantleDark, kit.smoothStep(0.72, 0.85, edge) * 0.75);
    target.lerp(colours.lit, amounts.ring);
    target.lerp(colours.litBlue, amounts.spot);
    target.lerp(colours.lit, line);
  });
}

// The two openings of the mantle: a raised chimney that water leaves by, and
// a long slit with a frilled rim that it comes in by.
function addClamOpenings(THREE, kit, small, colours) {
  const first = [0, 0, 0];
  const second = [0, 0, 0];
  const place = [0, 0, 0];
  const openings = [
    { across: -0.27, length: 0.042, width: 0.04, height: 0.066, frill: 0 },
    { across: 0.22, length: 0.105, width: 0.032, height: 0.034, frill: 0.14 },
  ];
  for (const opening of openings) {
    // [distance from the middle, height] from the skin up, over the rim and
    // down inside. Every point stands on the mantle under it, so the rim
    // follows its waves.
    const rings = [[1.75, -0.12], [1.25, 0.3], [1.06, 0.9], [0.9, 1], [0.72, 0.8], [0.6, 0.45], [0, 0.35]];
    addPart(THREE, small, makeGrid(THREE, 24, rings.length - 1, (turn, row, output) => {
      const ring = rings[Math.round(row * (rings.length - 1))];
      const angle = turn * FULL_TURN;
      const frill = 1 + Math.sin(angle * 12) * opening.frill * kit.smoothStep(0.3, 0.9, ring[1]);
      const across = opening.across + (Math.cos(angle) * opening.length * ring[0] * frill) / 0.66;
      placeOnMantle(kit, across, (Math.sin(angle) * opening.width * ring[0] * frill) / 0.16, first, second, place);
      output[0] = place[0] + Math.sin(across * CLAM_FAN) * ring[1] * opening.height;
      output[1] = place[1] + Math.cos(across * CLAM_FAN) * ring[1] * opening.height;
      output[2] = place[2];
    }, true), (turn, row, target) => {
      target.copy(colours.mantle).lerp(colours.mantleGold, kit.smoothStep(0.1, 0.3, row));
      target.lerp(colours.lit, kit.smoothStep(0.3, 0.42, row) * (1 - kit.smoothStep(0.55, 0.66, row)));
      target.lerp(colours.navyDark, kit.smoothStep(0.6, 0.8, row));
    });
  }
}

// A few barnacles low on the shell, where an old clam gets crusted over.
function addClamCrust(THREE, kit, small, colours, seed) {
  const random = kit.seededRandom(seed + 11);
  const place = [0, 0, 0];
  const beyond = [0, 0, 0];
  const upright = new THREE.Vector3(0, 1, 0);
  const outward = new THREE.Vector3();
  const turned = new THREE.Quaternion();
  const matrix = new THREE.Matrix4();
  for (let count = 0; count < 8; count += 1) {
    let side = 1;
    if (count % 2 === 1) {
      side = -1;
    }
    const across = (random() * 2 - 1) * 0.5;
    const out = 0.22 + random() * 0.3;
    placeOnClam(kit, across, out, side, 0, place);
    placeOnClam(kit, across, out, side, -0.03, beyond);
    outward.set((beyond[0] - place[0]) * 1 + place[0] * 0.02, -0.006, beyond[2] - place[2]).normalize();
    const size = 0.012 + random() * 0.01;
    const barnacle = new THREE.CylinderGeometry(size * 0.45, size, size * 1.3, 6, 1, true);
    turned.setFromUnitVectors(upright, outward);
    matrix.compose(new THREE.Vector3(...place).addScaledVector(outward, size * 0.4), turned, new THREE.Vector3(1, 1, 1));
    barnacle.applyMatrix4(matrix);
    addPart(THREE, small, barnacle, (around, up, target) => {
      target.copy(colours.crust).lerp(colours.white, up * 0.7);
    });
  }
}

// Builds the giant clam.
function buildClam(THREE, kit, parts) {
  const colours = makeColours(THREE, parts.recipe.clamColours);
  colours.mixed = new THREE.Color();
  // Both groups hold a stand that leans the clam back a little, so its folded
  // side shows as well as the mantle.
  const groups = { front: new THREE.Group(), rear: new THREE.Group() };
  for (const name of ["front", "rear"]) {
    groups[name].rotation.x = -CLAM_LEAN;
    groups[name].rotation.y = CLAM_TURN;
    parts.groups[name].add(groups[name]);
  }
  for (const side of [1, -1]) {
    const material = new THREE.MeshStandardMaterial({ map: paintClamHalf(THREE, kit, colours, parts.seed, side), roughness: 0.55, metalness: 0, side: THREE.DoubleSide });
    keepRestShape(addMesh(THREE, groups.front, makeClamHalf(THREE, kit, side), material, true));
  }
  const first = [0, 0, 0];
  const second = [0, 0, 0];
  const mantle = makeGrid(THREE, 60, 10, (column, row, output) => {
    // More of the rows near both edges, where the mantle curls over.
    const over = Math.sin((row - 0.5) * Math.PI);
    placeOnMantle(kit, (column * 2 - 1) * CLAM_MANTLE_END, over, first, second, output);
    output[4] = (over + 1) * 0.5;
  }, true);
  const material = new THREE.MeshStandardMaterial({ map: paintMantle(THREE, kit, colours, parts.seed, false), roughness: 0.28, metalness: 0.05, side: THREE.DoubleSide });
  setGlowSkin(THREE, material, paintMantle(THREE, kit, colours, parts.seed, true), 0.85);
  setSheen(THREE, material, parts.recipe.clamColours.sheenNear, parts.recipe.clamColours.sheenEdge, 0.32);
  keepRestShape(addMesh(THREE, groups.rear, mantle, material, true));
  const small = [];
  addClamOpenings(THREE, kit, small, colours);
  keepRestShape(addMesh(THREE, groups.rear, joinParts(THREE, small), makePartMaterial(THREE, 0.35, 0), false));
  const crust = [];
  addClamCrust(THREE, kit, crust, colours, parts.seed);
  keepRestShape(addMesh(THREE, groups.front, joinParts(THREE, crust), makePartMaterial(THREE, 0.8, 0), false));
}

// A clam claps: both halves swing in on the hinge and squeeze the mantle, and
// open again more slowly.
function flopClam(groups, seconds, amount) {
  const beat = 0.5 - 0.5 * Math.cos(seconds * 9);
  const closing = Math.pow(beat, 2) * amount;
  for (const group of [groups.front, groups.rear]) {
    bendMeshes(group, amount === 0, (pointX, pointY, pointZ, output) => {
      const height = Math.hypot(pointX, pointY - CLAM_HINGE_Y) / 0.45;
      output[1] = pointY + Math.max(pointY - CLAM_HINGE_Y, 0) * 0.07 * closing;
      output[2] = pointZ * (1 - 0.42 * closing * Math.min(height, 1.15));
    });
  }
}

/* ------------------------------------------------------------------ */
/* Families and recipes                                                 */
/* ------------------------------------------------------------------ */

export const families = {
  "shells-urchin": { build: buildUrchin, flop: flopUrchin, isFlat: true, restTilt: 0.3, restHeight: 0.26 },
  "shells-prawn": { build: buildPrawn, flop: flopPrawn, restTilt: 1.95, restHeight: 0.12 },
  "shells-conch": { build: buildConch, flop: flopConch, isFlat: true, restTilt: 0.3, restHeight: 0.185 },
  "shells-clam": { build: buildClam, flop: flopClam, isFlat: true, restTilt: 0.42, restHeight: 0.22 },
};

export const recipes = {
  // One Earth: a dark green-grey revolver with a worn copper-orange cylinder,
  // which sits on the urchin where its top plate would be.
  "one-urchin": {
    family: "shells-urchin",
    colours: { back: "#a34f86", flank: "#a34f86", belly: "#e8c9b8", fin: "#d99ac0", pattern: "#d9752e", eye: "#101010" },
    patterns: [],
    urchinColours: {
      shell: "#b0588c", shellDark: "#6f2f66", knob: "#efc3d6", spineBase: "#8d3f80", spine: "#c86a9f", spineTip: "#f6cfe0", foot: "#f6b9c4", tooth: "#fff6e6",
      mouthSkin: "#e8c4b4", mouth: "#4a2030", copper: "#e07a30", copperDark: "#8f4218", copperLight: "#ffc07a", brass: "#e8b760", chamber: "#1c211f", gunmetal: "#4a5850",
    },
  },
  // Black Tiger-2sr: worn grey-green and bare silver over a near-black
  // underside, with a ribbed orange panel on its side.
  "black-tiger-shrimp-2sr": {
    family: "shells-prawn",
    colours: { back: "#3b302c", flank: "#5a4a40", belly: "#17191b", fin: "#c2452c", pattern: "#ff7a1a", eye: "#0b0c0e" },
    patterns: [],
    prawnColours: {
      dark: "#2b2523", brown: "#5b4638", pale: "#efe6c8", sage: "#a9b8a4", black: "#121416", orange: "#ff7a1c", orangeDark: "#8f3608", silver: "#d5dbdd", steel: "#5b6468",
      red: "#d8452a", feeler: "#b58a68", eye: "#0c0d10",
    },
  },
  // The Ringing Nail: matte black with glossy red panels, and a square black
  // collar at the muzzle.
  "the-ringing-snail": {
    family: "shells-conch",
    colours: { back: "#c79a63", flank: "#e0bd88", belly: "#f590a0", fin: "#8b7f6c", pattern: "#e01f26", eye: "#f0b030" },
    patterns: [],
    conchColours: {
      sand: "#e8c792", tan: "#cf9f66", brown: "#8a5a34", cream: "#fff0d2", peach: "#ffc59a", pink: "#ff8fa6", rose: "#d9436e", red: "#c90f18", lit: "#ff1a22",
      black: "#15161a", steel: "#5a5e66", flesh: "#b9ab94", fleshDark: "#4d4038", claw: "#5a2f16", clawLight: "#b8793c", gold: "#ffc22e", ink: "#08080a", white: "#ffffff",
      sheenNear: "#ff9ab0", sheenEdge: "#ffd9a0",
    },
  },
  // Redrix's Claymore: navy with pale grey-white plates, a slotted shroud and
  // red splashed over the white.
  "redrix-s-clamore": {
    family: "shells-clam",
    colours: { back: "#e9e6da", flank: "#cfd2d2", belly: "#1c2a4a", fin: "#7d7a34", pattern: "#2ff0d0", eye: "#101010" },
    patterns: [],
    clamColours: {
      shell: "#f0ece0", shellGrey: "#cdd2d4", crust: "#9a907c", white: "#fffdf4", navy: "#1d2c52", navyDark: "#0d1428", red: "#d81e1e",
      mantle: "#6f6d24", mantleGold: "#b08a2c", mantleDark: "#2c3318", lit: "#2df5cf", litBlue: "#2f9bff", sheenNear: "#1fb8a8", sheenEdge: "#5a6cff",
    },
  },
};
