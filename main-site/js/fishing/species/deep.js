// Fishing: our own fish that need a body of their own: the seahorse, the
// blobfish, the anglerfish and the ocean sunfish. None of them can be said
// with the tables in fish-models.js, so each has its own build().
//
// All four use the same few tools, which come first: a "loft" (a smooth skin
// stretched over a row of oval sections, which may bend, lean or fold back on
// itself), a painter for its skin, and a fin with real rays. Then comes one
// part for each animal: its table of sections, its paint, its build() and how
// it flops. The recipes are at the end.
//
// The colours and details come from the weapon each fish is named after:
//   The Fourth Horseman   walnut stock, gold engraving, four steel barrels
//   Mob Justice           gold and white body, black grips
//   Rake Angle            grey blade with slashes, orange, dark green, ice
//   West of Sunfall 7     dark green, copper bands, white cord, red gem

const FULL_TURN = Math.PI * 2;

/* ------------------------------------------------------------------ */
/* Shared tools                                                         */
/* ------------------------------------------------------------------ */

// Reads a table of rows at `position` with a smooth curve through them. Each
// row is [position, value, value, ...] and the values may be negative.
// Returns an array of the values.
function readRows(rows, position) {
  const lastIndex = rows.length - 1;
  let index = 0;
  while (index < lastIndex - 1 && position > rows[index + 1][0]) {
    index = index + 1;
  }
  const before = rows[Math.max(index - 1, 0)];
  const start = rows[index];
  const end = rows[index + 1];
  const after = rows[Math.min(index + 2, lastIndex)];
  const gap = end[0] - start[0];
  const blend = Math.min(Math.max((position - start[0]) / gap, 0), 1);
  const squared = blend * blend;
  const cubed = squared * blend;
  const values = [];
  for (let column = 1; column < start.length; column += 1) {
    const slopeStart = ((end[column] - before[column]) / (end[0] - before[0])) * gap;
    const slopeEnd = ((after[column] - start[column]) / (after[0] - start[0])) * gap;
    values.push((2 * cubed - 3 * squared + 1) * start[column] + (cubed - 2 * squared + blend) * slopeStart
      + (3 * squared - 2 * cubed) * end[column] + (cubed - squared) * slopeEnd);
  }
  return values;
}

// One section of a loft. A loft is { rows, isBent, shape, push }; shape and
// push are optional functions of (along, angle): shape gives a factor that
// swells the skin, push a distance that slides it forward. Each row is
// [along, x, y, back, belly, half width], and one more, the lean of the
// section, unless isBent is true (then every section stands square across the
// line through the middles). `along` runs 0 at the tail to 1 at the head.
function sectionAt(loft, along) {
  const values = readRows(loft.rows, along);
  let lean = values[5];
  if (loft.isBent === true) {
    const behind = readRows(loft.rows, Math.max(along - 0.004, 0));
    const ahead = readRows(loft.rows, Math.min(along + 0.004, 1));
    lean = Math.atan2(ahead[1] - behind[1], ahead[0] - behind[0]);
  }
  return {
    x: values[0], y: values[1], back: Math.max(values[2], 0), belly: Math.max(values[3], 0), width: Math.max(values[4], 0),
    alongX: Math.cos(lean), alongY: Math.sin(lean),
  };
}

// A point on the skin of a loft: `angle` goes round the body, 0 on one flank,
// a quarter turn on the back, a half turn on the other flank, three quarters
// on the belly. Returns [x, y, z].
function skinPoint(loft, along, angle) {
  const section = sectionAt(loft, along);
  const sine = Math.sin(angle);
  let height = section.back;
  if (sine < 0) {
    height = section.belly;
  }
  let factor = 1;
  if (loft.shape !== undefined) {
    factor = loft.shape(along, angle);
  }
  let forward = 0;
  if (loft.push !== undefined) {
    forward = loft.push(along, angle);
  }
  const outward = sine * height * factor;
  return [section.x - section.alongY * outward + section.alongX * forward, section.y + section.alongX * outward + section.alongY * forward, Math.cos(angle) * section.width * factor];
}

// The direction a loft's skin faces at a point, as [x, y, z].
function skinNormal(loft, along, angle) {
  const safeAlong = Math.min(Math.max(along, 0.004), 0.996);
  const behind = skinPoint(loft, safeAlong - 0.0015, angle);
  const ahead = skinPoint(loft, safeAlong + 0.0015, angle);
  const below = skinPoint(loft, safeAlong, angle - 0.02);
  const above = skinPoint(loft, safeAlong, angle + 0.02);
  const forward = [ahead[0] - behind[0], ahead[1] - behind[1], ahead[2] - behind[2]];
  const around = [above[0] - below[0], above[1] - below[1], above[2] - below[2]];
  const normal = [
    forward[1] * around[2] - forward[2] * around[1],
    forward[2] * around[0] - forward[0] * around[2],
    forward[0] * around[1] - forward[1] * around[0],
  ];
  let length = Math.hypot(normal[0], normal[1], normal[2]);
  if (length === 0) {
    length = 1;
  }
  return [normal[0] / length, normal[1] / length, normal[2] / length];
}

// The skin of a loft between `from` and `to` as a geometry, `segments` long
// and `rings` round. `origin` is the place of the group it goes in. With
// `domeFrom` or `domeTo` that end is closed by a dome of that depth, which
// sits inside the next piece, so no gap opens when the piece swings.
function makeSkinGeometry(THREE, loft, options) {
  const { from, to, segments, rings } = options;
  const origin = options.origin;
  const stations = [];
  if (options.domeFrom !== undefined) {
    for (const turn of [1, 0.75, 0.4]) {
      stations.push({ along: from, turn, depth: -options.domeFrom });
    }
  }
  for (let segment = 0; segment <= segments; segment += 1) {
    stations.push({ along: from + ((to - from) * segment) / segments, turn: 0, depth: 0 });
  }
  if (options.domeTo !== undefined) {
    for (const turn of [0.4, 0.75, 1]) {
      stations.push({ along: to, turn, depth: options.domeTo });
    }
  }
  const positions = [];
  const normals = [];
  const uvs = [];
  for (const station of stations) {
    const section = sectionAt(loft, station.along);
    const shrink = Math.cos(station.turn * Math.PI * 0.5) * 0.985;
    const push = Math.sin(station.turn * Math.PI * 0.5) * station.depth;
    for (let ring = 0; ring <= rings; ring += 1) {
      const angle = (ring / rings) * FULL_TURN;
      let point = skinPoint(loft, station.along, angle);
      if (station.turn > 0) {
        point = [
          section.x + (point[0] - section.x) * shrink + section.alongX * push,
          section.y + (point[1] - section.y) * shrink + section.alongY * push,
          point[2] * shrink,
        ];
      }
      positions.push(point[0] - origin[0], point[1] - origin[1], point[2]);
      normals.push(...skinNormal(loft, station.along, angle));
      uvs.push(station.along, ring / rings);
    }
  }
  const rowLength = rings + 1;
  const indices = [];
  for (let station = 0; station < stations.length - 1; station += 1) {
    for (let ring = 0; ring < rings; ring += 1) {
      const corner = station * rowLength + ring;
      indices.push(corner, corner + rowLength, corner + 1, corner + 1, corner + rowLength, corner + rowLength + 1);
    }
  }
  return makeGeometry(THREE, positions, normals, uvs, null, indices);
}

// Puts lists of numbers into a geometry. `uvs`, `colours` and `normals` may
// be null; missing normals are worked out from the faces.
function makeGeometry(THREE, positions, normals, uvs, colours, indices) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  if (uvs !== null) {
    geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  }
  if (colours !== null) {
    geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  }
  geometry.setIndex(indices);
  if (normals !== null) {
    geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
  } else {
    geometry.computeVertexNormals();
  }
  return geometry;
}

// Paints a skin texture. `paint(along, angle, colour)` sets the colour of one
// dot; the picture is laid out like makeSkinGeometry's uv.
function paintSkin(THREE, width, height, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  const image = context.createImageData(width, height);
  const colour = new THREE.Color();
  const shown = { r: 0, g: 0, b: 0 };
  for (let row = 0; row < height; row += 1) {
    const angle = ((height - row - 0.5) / height) * FULL_TURN;
    for (let column = 0; column < width; column += 1) {
      paint((column + 0.5) / width, angle, colour);
      colour.getRGB(shown, THREE.SRGBColorSpace);
      const base = (row * width + column) * 4;
      // The canvas itself keeps every value between 0 and 255.
      image.data[base] = shown.r * 255;
      image.data[base + 1] = shown.g * 255;
      image.data[base + 2] = shown.b * 255;
      image.data[base + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// A place on a list of points, `share` of the way along it (0 to 1).
function pointOnPath(path, share) {
  const place = share * (path.length - 1);
  const index = Math.min(Math.floor(place), path.length - 2);
  const blend = place - index;
  const start = path[index];
  const end = path[index + 1];
  return [start[0] + (end[0] - start[0]) * blend, start[1] + (end[1] - start[1]) * blend];
}

// A fin with rays, as a thin pleated sheet in the x and y plane. `base` and
// `edge` are lists of [x, y] points along its root and its outer edge; `rays`
// is how many rays run from one to the other. The colours are Color objects:
// `ray`, `web` between the rays, and `tip`, which both turn to at the edge.
// `notch` pulls the web in between the ray tips (0.1 is a tenth of the fin).
function makeRayFin(THREE, kit, options) {
  const { base, edge, rays, ray, web, tip } = options;
  let notch = 0.08;
  if (options.notch !== undefined) {
    notch = options.notch;
  }
  let tipFrom = 0.55;
  if (options.tipFrom !== undefined) {
    tipFrom = options.tipFrom;
  }
  const columns = rays * 2;
  const steps = 3;
  const positions = [];
  const colours = [];
  const indices = [];
  const colour = new THREE.Color();
  for (let column = 0; column <= columns; column += 1) {
    const isRay = column % 2 === 0;
    const root = pointOnPath(base, column / columns);
    const end = pointOnPath(edge, column / columns);
    let reach = 1;
    let pleat = 0.006;
    if (!isRay) {
      reach = 1 - notch;
      pleat = -0.006;
    }
    for (let step = 0; step <= steps; step += 1) {
      const share = step / steps;
      positions.push(root[0] + (end[0] - root[0]) * share * reach, root[1] + (end[1] - root[1]) * share * reach, pleat * share);
      colour.copy(web);
      if (isRay) {
        colour.copy(ray);
      }
      colour.lerp(tip, kit.smoothStep(tipFrom, 1, share));
      colours.push(colour.r, colour.g, colour.b);
      if (column < columns && step < steps) {
        const corner = column * (steps + 1) + step;
        indices.push(corner, corner + steps + 1, corner + 1, corner + 1, corner + steps + 1, corner + steps + 2);
      }
    }
  }
  return kit.finMesh(THREE, makeGeometry(THREE, positions, null, null, colours, indices), options.isTranslucent === true);
}

// A clear eye looking out to one side: a coloured ball, a dark pupil and a
// small glint. `sign` is 1 or -1 for the two sides.
function makeEye(THREE, options) {
  const { radius, colour, sign } = options;
  const eye = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 7), new THREE.MeshStandardMaterial({ color: colour, roughness: 0.25, metalness: 0.1 }));
  eye.add(ball);
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(radius * options.pupil, 8, 6), new THREE.MeshBasicMaterial({ color: "#07080a" }));
  // Pushed out far enough to stand proud of the ball all round its edge.
  const push = radius * (1.06 - options.pupil * 0.72);
  pupil.position.set(push * 0.35, 0, sign * push * 0.93);
  eye.add(pupil);
  const glint = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.17, 5, 4), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
  glint.position.set(radius * 0.52, radius * 0.42, sign * radius * 0.84);
  eye.add(glint);
  return eye;
}

// A soft ball of light, bright in the middle and gone at its edge. It is
// marked as a shell, so it is left out of the dark shape of a fish that is
// not caught yet (applySilhouette).
function makeGlowBall(THREE, radius, colour, strength) {
  const material = new THREE.ShaderMaterial({
    uniforms: { glowColour: { value: new THREE.Color(colour) }, strength: { value: strength } },
    vertexShader: "varying vec3 vNormalView; void main() { vNormalView = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform vec3 glowColour; uniform float strength; varying vec3 vNormalView; void main() { float middle = clamp(vNormalView.z, 0.0, 1.0); gl_FragColor = vec4(glowColour, pow(middle, 3.0) * strength); }",
    transparent: true,
    depthWrite: false,
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(radius, 14, 8), material);
  ball.userData.isShell = true;
  ball.renderOrder = 2;
  return ball;
}

/* ------------------------------------------------------------------ */
/* The Fourth Seahorseman: a lined seahorse                             */
/* ------------------------------------------------------------------ */

const SEAHORSE_SPLIT = 0.6;
const SEAHORSE_TAIL_RINGS = 20;
const SEAHORSE_BODY_RINGS = 10;

// From the tip of the curled tail (0) up the body to the top of the neck (1).
const SEAHORSE_ROWS = [
  [0, 0.14, -0.307, 0.0046, 0.0046, 0.0046], [0.04, 0.117, -0.337, 0.0125, 0.0125, 0.0114], [0.09, 0.08, -0.321, 0.016, 0.016, 0.0148],
  [0.14, 0.083, -0.272, 0.0194, 0.0194, 0.0182], [0.2, 0.14, -0.244, 0.0239, 0.0239, 0.0217], [0.26, 0.196, -0.293, 0.0285, 0.0285, 0.0251],
  [0.32, 0.17, -0.374, 0.0331, 0.0331, 0.0296], [0.39, 0.07, -0.411, 0.0388, 0.0388, 0.0353], [0.46, -0.02, -0.344, 0.0467, 0.0467, 0.0422],
  [0.53, -0.056, -0.233, 0.0559, 0.057, 0.049], [0.6, -0.06, -0.126, 0.0661, 0.073, 0.057], [0.68, -0.048, -0.037, 0.0775, 0.1003, 0.0707],
  [0.76, -0.038, 0.047, 0.0855, 0.1186, 0.0809], [0.84, -0.04, 0.13, 0.0832, 0.1026, 0.0764], [0.91, -0.048, 0.205, 0.0661, 0.0684, 0.057],
  [0.96, -0.036, 0.265, 0.057, 0.0536, 0.0479], [1, -0.002, 0.312, 0.0513, 0.0479, 0.0433],
];

// The head, from the back of the skull to the end of the snout, lying level
// (it is turned down when it is put on the neck).
const SEAHORSE_HEAD_ROWS = [
  [0, -0.075, 0.004, 0.002, 0.002, 0.002, 0], [0.06, -0.06, 0.004, 0.034, 0.034, 0.028, 0], [0.18, -0.02, 0.004, 0.058, 0.055, 0.045, 0],
  [0.32, 0.03, 0.002, 0.06, 0.056, 0.047, 0], [0.45, 0.075, 0, 0.044, 0.044, 0.036, 0], [0.55, 0.112, 0, 0.026, 0.029, 0.024, 0],
  [0.7, 0.17, 0, 0.022, 0.023, 0.02, 0], [0.88, 0.245, 0, 0.022, 0.023, 0.02, 0], [0.95, 0.272, 0.001, 0.029, 0.029, 0.025, 0],
  [0.98, 0.284, 0.002, 0.026, 0.025, 0.022, 0], [1, 0.262, 0.002, 0.001, 0.001, 0.001, 0],
];

// Where a place on the seahorse's body lies between two of its bony rings:
// 1 on a ring's ridge, 0 half way to the next.
function seahorseRing(along) {
  let place = (along / SEAHORSE_SPLIT) * SEAHORSE_TAIL_RINGS;
  if (along > SEAHORSE_SPLIT) {
    place = ((along - SEAHORSE_SPLIT) / (1 - SEAHORSE_SPLIT)) * SEAHORSE_BODY_RINGS;
  }
  return 0.5 + 0.5 * Math.cos(place * FULL_TURN);
}

// How strongly the long ridges stand out: six round the body, four round
// the tail. 1 on a ridge, 0 between two.
function seahorseRidge(along, angle) {
  let ridges = 4;
  let start = Math.PI / 4;
  if (along > SEAHORSE_SPLIT) {
    ridges = 6;
    start = -Math.PI / 2;
  }
  return 0.5 + 0.5 * Math.cos((angle - start) * ridges);
}

// The bony plates: the skin swells on each ring, most where a ridge crosses it.
function seahorseShape(along, angle) {
  const ring = seahorseRing(along);
  const ridge = seahorseRidge(along, angle);
  const nearSplit = Math.min(Math.abs(along - SEAHORSE_SPLIT) / 0.03, 1);
  return 0.93 + ring * 0.07 + ridge * nearSplit * (0.03 + ring * 0.13);
}

// Paints the seahorse's body: walnut with a grain, gold on the plates, and
// the pale lines a lined seahorse has down its neck.
function paintSeahorseBody(THREE, kit, palette, seed) {
  const gold = palette.cache["#d9a93f"];
  const pale = palette.cache["#f0d9a4"];
  const dark = palette.cache["#2a150a"];
  return paintSkin(THREE, 512, 96, (along, angle, colour) => {
    const vertical = Math.sin(angle);
    const ring = seahorseRing(along);
    const ridge = seahorseRidge(along, angle);
    colour.copy(palette.flank);
    colour.lerp(palette.back, kit.smoothStep(0.1, 0.95, vertical));
    colour.lerp(palette.belly, kit.smoothStep(-0.35, -0.95, vertical) * 0.8);
    const grain = kit.valueNoise(along * 26, vertical * 9 + Math.sign(Math.cos(angle)) * 20, seed);
    colour.lerp(dark, kit.smoothStep(0.45, 0.9, grain) * 0.45);
    colour.lerp(dark, kit.smoothStep(0.45, 0, ring) * 0.5);
    if (along > 0.78) {
      const line = Math.cos(angle * 14 + Math.sin(along * 60) * 0.5);
      colour.lerp(pale, kit.smoothStep(0.55, 0.9, line) * kit.smoothStep(0.78, 0.86, along) * 0.75);
    }
    colour.lerp(gold, kit.smoothStep(0.5, 0.85, ring * (0.35 + ridge * 0.65)));
  });
}

// Paints the seahorse's head: a walnut cheek with gold scrollwork like the
// gun's engraved receiver, a gold collar, and a steel snout.
function paintSeahorseHead(THREE, kit, palette, seed) {
  const gold = palette.cache["#d9a93f"];
  const pale = palette.cache["#f0d9a4"];
  const steel = palette.cache["#77828f"];
  const steelDark = new THREE.Color("#38414c");
  const bore = new THREE.Color("#0b0c10");
  return paintSkin(THREE, 256, 128, (along, angle, colour) => {
    const vertical = Math.sin(angle);
    colour.copy(palette.flank);
    colour.lerp(palette.back, kit.smoothStep(0.2, 0.95, vertical));
    colour.lerp(palette.belly, kit.smoothStep(-0.3, -0.95, vertical) * 0.7);
    const grain = kit.valueNoise(along * 30, vertical * 8, seed + 5);
    colour.lerp(palette.back, kit.smoothStep(0.5, 0.9, grain) * 0.5);
    // Two scrolls behind the eye, drawn as rings round their middles.
    for (const scroll of [[0.13, -0.3, 0.05], [0.24, -0.62, 0.045], [0.4, -0.3, 0.04]]) {
      const distance = Math.hypot(along - scroll[0], (vertical - scroll[1]) * 0.16) / scroll[2];
      const line = Math.min(Math.abs(distance - 1), Math.abs(distance - 0.45));
      colour.lerp(gold, (1 - kit.smoothStep(0.1, 0.24, line)) * 0.95);
    }
    const stripe = Math.cos(angle * 10);
    colour.lerp(pale, kit.smoothStep(0.8, 0.98, stripe) * kit.smoothStep(0.15, 0.6, vertical) * (1 - kit.smoothStep(0.36, 0.42, along)) * 0.7);
    if (along > 0.53) {
      colour.copy(steel);
      colour.lerp(steelDark, kit.smoothStep(0.1, -0.7, vertical) * 0.8 + kit.smoothStep(0.6, 1, vertical) * 0.25);
    }
    const collar = Math.min(Math.abs(along - 0.525) / 0.03, Math.abs(along - 0.955) / 0.028);
    if (collar < 1) {
      colour.copy(gold);
    }
    if (along > 0.982) {
      colour.copy(bore);
    }
  });
}

// The seahorse's crown: four short gun barrels held by a gold band.
function addSeahorseCrown(THREE, palette, head) {
  const steelMaterial = new THREE.MeshStandardMaterial({ color: "#8b96a3", roughness: 0.32, metalness: 0.35 });
  const goldMaterial = new THREE.MeshStandardMaterial({ color: palette.cache["#d9a93f"], roughness: 0.32, metalness: 0.3 });
  const boreMaterial = new THREE.MeshBasicMaterial({ color: "#08090c" });
  const barrelGeometry = new THREE.CylinderGeometry(0.0155, 0.0145, 0.085, 10, 1, true);
  const lipGeometry = new THREE.RingGeometry(0.0095, 0.0155, 10);
  const boreGeometry = new THREE.CircleGeometry(0.0098, 10);
  const crown = new THREE.Group();
  for (const place of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const barrel = new THREE.Group();
    barrel.add(new THREE.Mesh(barrelGeometry, steelMaterial));
    const lip = new THREE.Mesh(lipGeometry, goldMaterial);
    lip.rotation.x = -Math.PI / 2;
    lip.position.y = 0.0425;
    barrel.add(lip);
    const bore = new THREE.Mesh(boreGeometry, boreMaterial);
    bore.rotation.x = -Math.PI / 2;
    bore.position.y = 0.039;
    barrel.add(bore);
    barrel.position.set(place[0] * 0.0165, 0.03, place[1] * 0.0165);
    barrel.rotation.set(place[1] * 0.16, 0, -place[0] * 0.16);
    crown.add(barrel);
  }
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0375, 0.043, 0.02, 14, 1), goldMaterial);
  band.position.y = 0.003;
  crown.add(band);
  crown.position.set(-0.012, 0.062, 0);
  crown.rotation.z = 0.32;
  crown.scale.setScalar(0.88);
  head.add(crown);
}

// Builds the seahorse: an upright body, a bent head and a curled tail.
function buildSeahorse(THREE, kit, parts) {
  const { palette, groups, seed } = parts;
  const body = { rows: SEAHORSE_ROWS, isBent: true, shape: seahorseShape };
  const joint = sectionAt(body, SEAHORSE_SPLIT);
  groups.rear.position.set(joint.x, joint.y, 0);
  const bodyMaterial = new THREE.MeshStandardMaterial({ map: paintSeahorseBody(THREE, kit, palette, seed), roughness: 0.4, metalness: 0.12 });
  const trunk = new THREE.Mesh(makeSkinGeometry(THREE, body, {
    from: SEAHORSE_SPLIT, to: 1, segments: SEAHORSE_BODY_RINGS * 4, rings: 12, origin: [0, 0], domeFrom: 0.03, domeTo: 0.03,
  }), bodyMaterial);
  trunk.userData.hasRim = true;
  groups.front.add(trunk);
  const tail = new THREE.Mesh(makeSkinGeometry(THREE, body, {
    from: 0, to: SEAHORSE_SPLIT, segments: SEAHORSE_TAIL_RINGS * 2, rings: 8, origin: [joint.x, joint.y], domeTo: 0.03,
  }), bodyMaterial);
  tail.userData.hasRim = true;
  groups.rear.add(tail);

  const headLoft = { rows: SEAHORSE_HEAD_ROWS };
  const headMaterial = new THREE.MeshStandardMaterial({ map: paintSeahorseHead(THREE, kit, palette, seed), roughness: 0.34, metalness: 0.15 });
  const head = new THREE.Group();
  head.position.set(0.018, 0.362, 0);
  head.rotation.z = -0.52;
  head.scale.setScalar(1.16);
  const skull = new THREE.Mesh(makeSkinGeometry(THREE, headLoft, { from: 0, to: 1, segments: 20, rings: 12, origin: [0, 0] }), headMaterial);
  skull.userData.hasRim = true;
  head.add(skull);
  addSeahorseCrown(THREE, palette, head);
  const socketMaterial = new THREE.MeshStandardMaterial({ color: palette.cache["#d9a93f"], roughness: 0.35, metalness: 0.25 });
  for (const sign of [1, -1]) {
    const eye = makeEye(THREE, { radius: 0.019, colour: palette.eye, pupil: 0.6, sign });
    eye.position.set(0.034, 0.018, sign * 0.037);
    head.add(eye);
    const socket = new THREE.Mesh(new THREE.TorusGeometry(0.0195, 0.0045, 4, 12), socketMaterial);
    socket.position.set(0.034, 0.018, sign * 0.044);
    socket.rotation.y = sign * 0.2;
    head.add(socket);
  }
  groups.front.add(head);

  // The one fin on its back, and a small one behind each cheek.
  const finColours = { ray: palette.cache["#d9a93f"], web: palette.fin, tip: palette.cache["#f0d9a4"] };
  const backFin = makeRayFin(THREE, kit, {
    base: [[-0.095, 0.11], [-0.1, 0.05], [-0.1, -0.02]], edge: [[-0.17, 0.145], [-0.225, 0.075], [-0.225, -0.01], [-0.17, -0.06]],
    rays: 9, ...finColours, notch: 0.07,
  });
  groups.front.add(backFin);
  for (const sign of [1, -1]) {
    const sideFin = makeRayFin(THREE, kit, {
      base: [[0, 0.016], [0, -0.016]], edge: [[-0.045, 0.04], [-0.068, 0.012], [-0.062, -0.022], [-0.035, -0.04]],
      rays: 6, ...finColours,
    });
    sideFin.position.set(-0.03, 0.265, sign * 0.045);
    sideFin.rotation.y = sign * 0.75;
    groups.front.add(sideFin);
  }
}

// The seahorse flops by curling and uncurling its tail.
function flopSeahorse(groups, seconds, amount) {
  groups.rear.rotation.z = Math.sin(seconds * 11) * 0.42 * amount;
  groups.front.rotation.z = Math.sin(seconds * 11 + 2.4) * 0.12 * amount;
}

/* ------------------------------------------------------------------ */
/* Blob Justice: a blobfish                                             */
/* ------------------------------------------------------------------ */

const BLOBFISH_SPLIT = 0.3;

// From the tail's root (0) along the sagging body to the tip of the nose (1),
// which is the end of the same skin, hanging down over the mouth.
const BLOBFISH_ROWS = [
  [0, -0.4, -0.02, 0.022, 0.022, 0.012, 0], [0.1, -0.33, -0.02, 0.042, 0.04, 0.026, 0], [0.2, -0.24, -0.015, 0.072, 0.07, 0.055, 0],
  [0.3, -0.135, -0.005, 0.112, 0.112, 0.1, 0], [0.4, -0.02, 0, 0.15, 0.155, 0.155, 0], [0.5, 0.09, 0, 0.18, 0.18, 0.198, 0],
  [0.6, 0.19, 0, 0.196, 0.186, 0.22, 0], [0.68, 0.265, 0, 0.186, 0.18, 0.212, 0], [0.74, 0.312, 0.002, 0.156, 0.158, 0.178, 0],
  [0.785, 0.336, 0.006, 0.12, 0.118, 0.13, 0], [0.82, 0.352, 0.006, 0.09, 0.09, 0.088, -0.1], [0.86, 0.382, 0.004, 0.074, 0.076, 0.073, -0.3],
  [0.9, 0.416, -0.012, 0.072, 0.074, 0.072, -0.42], [0.94, 0.445, -0.028, 0.063, 0.065, 0.064, -0.5], [0.975, 0.467, -0.041, 0.041, 0.042, 0.042, -0.55],
  [1, 0.476, -0.046, 0.001, 0.001, 0.001, -0.55],
];

// The loose skin: heavy jowls low on the cheeks, a sagging belly and a brow
// over each eye.
function blobfishShape(along, angle) {
  const sine = Math.sin(angle);
  const jowls = Math.exp(-Math.pow((along - 0.67) / 0.06, 2) - Math.pow((sine + 0.62) / 0.28, 2));
  const brows = Math.exp(-Math.pow((along - 0.7) / 0.035, 2) - Math.pow((sine - 0.66) / 0.17, 2));
  const folds = Math.sin(along * 70 + Math.cos(angle * 2) * 1.6) * Math.exp(-Math.pow((along - 0.42) / 0.12, 2)) * 0.012;
  return 1 + jowls * 0.13 + brows * 0.1 + folds;
}

// Finds where the blobfish's face, not its nose, lies at a height and a
// distance to one side, looking from the front. Returns { along, angle, point, normal }.
function blobfishFaceAt(loft, height, sideways) {
  let along = 0.795;
  let angle = 0;
  while (along > 0.5) {
    const section = sectionAt(loft, along);
    angle = Math.atan2((height - section.y) / section.back, sideways / section.width);
    const point = skinPoint(loft, along, angle);
    if (Math.hypot(point[1] - section.y, point[2]) >= Math.hypot(height - section.y, sideways)) {
      break;
    }
    along = along - 0.004;
  }
  return { along, angle, point: skinPoint(loft, along, angle), normal: skinNormal(loft, along, angle) };
}

// Paints the blobfish: pale jelly pink, rosy on the nose and cheeks, with
// gold run down its back like paint, and a white belly.
function paintBlobfish(THREE, kit, palette, seed) {
  const gold = palette.cache["#e0a526"];
  const goldDark = palette.cache["#a86c12"];
  const goldLight = palette.cache["#ffdf86"];
  const rose = palette.cache["#d9707e"];
  const cream = palette.cache["#ffeef0"];
  return paintSkin(THREE, 320, 192, (along, angle, colour) => {
    const vertical = Math.sin(angle);
    const side = Math.sign(Math.cos(angle));
    colour.copy(palette.flank);
    colour.lerp(palette.back, kit.smoothStep(0.2, 1, vertical) * 0.8);
    colour.lerp(palette.belly, kit.smoothStep(-0.35, -0.95, vertical));
    const cloud = kit.valueNoise(along * 9 + Math.cos(angle) * 2 + 10, vertical * 2.4 + 10, seed);
    colour.lerp(cream, kit.smoothStep(0.5, 0.95, cloud) * 0.5);
    colour.lerp(rose, kit.smoothStep(0.5, 0.05, cloud) * 0.3);
    colour.lerp(rose, kit.smoothStep(0.82, 0.95, along) * 0.55);
    colour.lerp(rose, Math.exp(-Math.pow((along - 0.69) / 0.05, 2) - Math.pow((vertical + 0.12) / 0.25, 2)) * 0.6);
    // The gold: each drip has its own length, and a darker rim.
    if (along < 0.66) {
      const drip = kit.valueNoise(along * 34, side * 7 + 40, seed + 3);
      const forward = kit.smoothStep(0.44, 0.66, along + (kit.valueNoise(Math.cos(angle) * 5 + 20, 3, seed + 8) - 0.5) * 0.1);
      const edge = 0.7 - drip * 0.75 + forward * 0.95;
      colour.lerp(goldDark, kit.smoothStep(edge - 0.07, edge - 0.03, vertical) * 0.7);
      colour.lerp(gold, kit.smoothStep(edge - 0.03, edge + 0.02, vertical));
      colour.lerp(goldLight, kit.smoothStep(edge + 0.12, edge + 0.5, vertical) * 0.22);
    }
  });
}

// A thick lip, its middle under the nose and its ends pulled down. `drop`
// moves it down the face, `lift` out of it.
function makeBlobfishLip(THREE, kit, loft, options) {
  const points = [];
  const steps = 10;
  for (let step = 0; step <= steps; step += 1) {
    const across = (step / steps) * 2 - 1;
    const height = -0.072 - options.drop - Math.pow(Math.abs(across), 1.8) * 0.036;
    const place = blobfishFaceAt(loft, height, across * options.reach);
    const { point, normal } = place;
    points.push([point[0] + normal[0] * options.lift, point[1] + normal[1] * options.lift, point[2] + normal[2] * options.lift]);
  }
  const lip = kit.makeTube(THREE, points, options.radius, options.colour, 12);
  lip.material.roughness = 0.35;
  return lip;
}

// Builds the blobfish: one soft skin with a big hanging nose, a sulky mouth,
// heavy eyes and fan fins edged in black.
function buildBlobfish(THREE, kit, parts) {
  const { palette, groups, seed } = parts;
  const loft = { rows: BLOBFISH_ROWS, shape: blobfishShape };
  const joint = sectionAt(loft, BLOBFISH_SPLIT);
  groups.rear.position.set(joint.x, joint.y, 0);
  const skin = new THREE.MeshStandardMaterial({ map: paintBlobfish(THREE, kit, palette, seed), roughness: 0.28, metalness: 0.03 });
  const front = new THREE.Mesh(makeSkinGeometry(THREE, loft, {
    from: BLOBFISH_SPLIT, to: 1, segments: 28, rings: 18, origin: [0, 0], domeFrom: 0.07,
  }), skin);
  const rear = new THREE.Mesh(makeSkinGeometry(THREE, loft, {
    from: 0, to: BLOBFISH_SPLIT, segments: 8, rings: 18, origin: [joint.x, joint.y], domeTo: 0.07,
  }), skin);
  front.userData.hasRim = true;
  rear.userData.hasRim = true;
  groups.front.add(front);
  groups.rear.add(rear);

  const lipColour = palette.cache["#d9707e"];
  groups.front.add(makeBlobfishLip(THREE, kit, loft, { drop: 0, reach: 0.134, lift: 0.004, radius: 0.0135, colour: lipColour }));
  groups.front.add(makeBlobfishLip(THREE, kit, loft, { drop: 0.027, reach: 0.118, lift: 0.006, radius: 0.0145, colour: lipColour }));
  groups.front.add(makeBlobfishLip(THREE, kit, loft, { drop: 0.013, reach: 0.128, lift: 0.006, radius: 0.007, colour: new THREE.Color("#3a1018") }));
  // A soft fold closes each corner of the mouth.
  const cornerGeometry = new THREE.SphereGeometry(0.026, 9, 6);
  const cornerMaterial = new THREE.MeshStandardMaterial({ color: lipColour, roughness: 0.35 });
  for (const sign of [1, -1]) {
    const corner = new THREE.Mesh(cornerGeometry, cornerMaterial);
    corner.position.set(...blobfishFaceAt(loft, -0.118, sign * 0.129).point);
    corner.scale.set(0.8, 1.1, 0.7);
    groups.front.add(corner);
  }

  const lidMaterial = new THREE.MeshStandardMaterial({ color: palette.back, roughness: 0.35 });
  const goldMaterial = new THREE.MeshStandardMaterial({ color: palette.cache["#e0a526"], roughness: 0.3, metalness: 0.3 });
  for (const sign of [1, -1]) {
    const { point } = blobfishFaceAt(loft, 0.062, sign * 0.128);
    const eye = makeEye(THREE, { radius: 0.027, colour: palette.eye, pupil: 0.56, sign });
    eye.position.set(point[0] - 0.006, point[1], point[2]);
    eye.rotation.y = sign * 0.75;
    groups.front.add(eye);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 4, 0, FULL_TURN, 0, Math.PI * 0.42), lidMaterial);
    lid.position.copy(eye.position);
    lid.rotation.set(sign * 0.35, 0, -0.35);
    groups.front.add(lid);
  }
  // The gun's ring sight, worn as a nose ring.
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0052, 5, 16), goldMaterial);
  ring.position.set(0.415, -0.106, 0);
  ring.rotation.y = Math.PI / 2 - 0.25;
  groups.front.add(ring);

  addBlobfishFins(THREE, kit, palette, groups, joint);
}

// The blobfish's fins: low soft ones above and below, a small round tail, and
// wide fans at the sides, pink with gold rays and black edges.
function addBlobfishFins(THREE, kit, palette, groups, joint) {
  const colours = { ray: palette.cache["#e0a526"], web: palette.fin, tip: palette.cache["#ffeef0"] };
  const tail = makeRayFin(THREE, kit, {
    base: [[-0.385, 0.004], [-0.385, -0.042]], edge: [[-0.45, 0.075], [-0.515, 0.055], [-0.535, -0.02], [-0.515, -0.092], [-0.45, -0.11]], rays: 9, ...colours,
  });
  const anal = makeRayFin(THREE, kit, {
    base: [[-0.09, -0.1], [-0.2, -0.075], [-0.32, -0.05]], edge: [[-0.13, -0.165], [-0.25, -0.145], [-0.36, -0.09]], rays: 8, ...colours,
  });
  const dorsal = makeRayFin(THREE, kit, {
    base: [[0.0, 0.13], [-0.15, 0.09], [-0.32, 0.018]], edge: [[-0.02, 0.2], [-0.1, 0.195], [-0.23, 0.145], [-0.365, 0.07]], rays: 11, ...colours,
  });
  for (const fin of [tail, anal, dorsal]) {
    fin.position.set(-joint.x, -joint.y, 0);
    groups.rear.add(fin);
  }
  for (const sign of [1, -1]) {
    const fan = makeRayFin(THREE, kit, {
      base: [[0, 0.05], [0.012, 0], [0, -0.05]], edge: [[-0.07, 0.11], [-0.16, 0.085], [-0.195, 0], [-0.165, -0.085], [-0.075, -0.115]],
      rays: 11, ray: colours.ray, web: palette.fin, tip: palette.cache["#17171c"], tipFrom: 0.72,
    });
    fan.position.set(0.1, -0.075, sign * 0.17);
    fan.rotation.set(sign * 0.25, sign * 0.95, 0.12);
    groups.front.add(fan);
  }
}

// The blobfish flops by wobbling like the jelly it is. It is set down on its
// belly, so its face shows.
function flopBlobfish(groups, seconds, amount) {
  const wobble = Math.sin(seconds * 13) * 0.11 * amount;
  const sway = Math.sin(seconds * 13 + 1.1) * 0.07 * amount;
  groups.front.scale.set(1 + sway, 1 + wobble, 1 - wobble * 0.7);
  groups.rear.scale.set(1 + sway, 1 + wobble, 1 - wobble * 0.7);
  groups.rear.rotation.y = Math.sin(seconds * 9) * 0.35 * amount;
}

/* ------------------------------------------------------------------ */
/* Rake Anglerfish: a humpback anglerfish                               */
/* ------------------------------------------------------------------ */

const ANGLERFISH_SPLIT = 0.15;
const ANGLERFISH_LIP = 0.815;

// From the tail's root (0) round the ball of a body to the lips (about 0.8),
// where the skin folds back on itself and runs down the throat (1).
const ANGLERFISH_ROWS = [
  [0, -0.36, -0.01, 0.032, 0.032, 0.014, 0], [0.09, -0.3, -0.01, 0.056, 0.053, 0.034, 0], [0.2, -0.21, 0, 0.122, 0.115, 0.082, 0],
  [0.34, -0.08, 0.005, 0.2, 0.195, 0.15, 0], [0.48, 0.05, 0.005, 0.238, 0.235, 0.19, 0], [0.6, 0.15, -0.005, 0.228, 0.245, 0.2, 0.14],
  [0.71, 0.232, -0.02, 0.19, 0.24, 0.192, 0.32], [0.78, 0.278, -0.03, 0.166, 0.225, 0.177, 0.44], [0.815, 0.29, -0.03, 0.15, 0.208, 0.162, 0.46],
  [0.84, 0.276, -0.03, 0.134, 0.188, 0.146, 0.46], [0.89, 0.21, -0.025, 0.115, 0.155, 0.125, 0.4], [0.95, 0.12, -0.02, 0.08, 0.1, 0.085, 0.2],
  [1, 0.07, -0.02, 0.001, 0.001, 0.001, 0],
];

// Draws the corners of the anglerfish's mouth back along its cheeks, so the
// open jaws show from the side too.
function anglerfishPush(along, angle) {
  const rise = Math.min(Math.max((along - 0.55) / (ANGLERFISH_LIP - 0.55), 0), 1);
  const fall = Math.min(Math.max((1 - along) / (1 - ANGLERFISH_LIP), 0), 1);
  return -0.085 * Math.pow(Math.abs(Math.cos(angle)), 1.6) * rise * rise * fall;
}

// Paints the anglerfish: black-brown skin, the glaive's pale slashes and
// orange edge toward the tail, a cold light on the brow under the lure, and
// a dark red throat.
function paintAnglerfish(THREE, kit, palette, seed) {
  const orange = palette.cache["#f0692a"];
  const blade = palette.cache["#dfe4e4"];
  const ice = palette.cache["#7fdcf5"];
  const throat = new THREE.Color("#4a1216");
  const deep = new THREE.Color("#090304");
  return paintSkin(THREE, 384, 160, (along, angle, colour) => {
    const vertical = Math.sin(angle);
    const flank = Math.cos(angle);
    colour.copy(palette.flank);
    colour.lerp(palette.back, kit.smoothStep(0.1, 0.9, vertical));
    colour.lerp(palette.belly, kit.smoothStep(-0.3, -0.95, vertical) * 0.8);
    const cloud = kit.valueNoise(along * 14 + flank * 3 + 10, vertical * 4 + 10, seed);
    colour.lerp(palette.back, kit.smoothStep(0.4, 0.8, cloud) * 0.6);
    // Slashes across the hind flank, inside an orange-edged panel.
    const slant = along - vertical * 0.045;
    if (slant > 0.13 && slant < 0.45) {
      const inPanel = kit.smoothStep(-0.62, -0.56, vertical) * (1 - kit.smoothStep(0.56, 0.62, vertical));
      const place = (slant - 0.13) / 0.064;
      const distance = Math.abs(place - Math.floor(place) - 0.5);
      let mark = blade;
      if (slant > 0.386) {
        mark = orange;
      }
      colour.lerp(mark, (1 - kit.smoothStep(0.19, 0.25, distance)) * inPanel);
    }
    // Pale sense pits in a line over the cheek.
    const pit = Math.abs((along - 0.5) / 0.045 - Math.round((along - 0.5) / 0.045));
    if (along > 0.47 && along < 0.75) {
      const height = 0.42 + Math.sin(along * 14) * 0.12;
      colour.lerp(ice, (1 - kit.smoothStep(0.12, 0.2, Math.hypot(pit, (vertical - height) * 2.6))) * 0.8);
    }
    colour.lerp(ice, kit.smoothStep(0.6, 0.8, along) * kit.smoothStep(0.2, 1, vertical) * 0.3);
    colour.lerp(orange, kit.smoothStep(0.79, 0.805, along) * 0.75);
    if (along > 0.822) {
      colour.copy(throat);
      colour.lerp(deep, kit.smoothStep(0.83, 0.92, along));
    }
  });
}

// Builds one geometry of curved fangs. Each fang is { base, direction, bend,
// length, radius }: it starts at `base`, runs along `direction` and curves by
// `bend` toward its point (all [x, y, z]).
function makeFangs(THREE, fangs) {
  const sides = 5;
  const positions = [];
  const indices = [];
  for (const fang of fangs) {
    const direction = new THREE.Vector3(...fang.direction).normalize();
    const across = new THREE.Vector3(0.3, 0.1, 1).cross(direction).normalize();
    const other = new THREE.Vector3().crossVectors(direction, across);
    const first = positions.length / 3;
    for (let step = 0; step < 3; step += 1) {
      const share = step / 3;
      const thick = fang.radius * (1 - share * 0.85);
      for (let side = 0; side < sides; side += 1) {
        const angle = (side / sides) * FULL_TURN;
        for (const axis of ["x", "y", "z"]) {
          const index = ["x", "y", "z"].indexOf(axis);
          positions.push(fang.base[index] + direction[axis] * share * fang.length + fang.bend[index] * share * share
            + (across[axis] * Math.cos(angle) + other[axis] * Math.sin(angle)) * thick);
        }
        const next = (side + 1) % sides;
        const corner = first + step * sides;
        if (step < 2) {
          indices.push(corner + side, corner + next, corner + side + sides, corner + next, corner + next + sides, corner + side + sides);
        } else {
          indices.push(corner + side, corner + next, first + sides * 3);
        }
      }
    }
    positions.push(
      fang.base[0] + direction.x * fang.length + fang.bend[0],
      fang.base[1] + direction.y * fang.length + fang.bend[1],
      fang.base[2] + direction.z * fang.length + fang.bend[2],
    );
  }
  return makeGeometry(THREE, positions, null, null, null, indices);
}

// The anglerfish's teeth: long uneven fangs along both lips, leaning over the
// open mouth.
function addAnglerfishTeeth(THREE, kit, loft, groups, seed) {
  const random = kit.seededRandom(seed);
  const middle = sectionAt(loft, ANGLERFISH_LIP);
  const fangs = [];
  for (const row of [{ from: 0.12, to: 0.88, count: 9, sign: -1 }, { from: 1.1, to: 1.9, count: 10, sign: 1 }]) {
    for (let index = 0; index < row.count; index += 1) {
      const share = (index + 0.5) / row.count;
      const angle = Math.PI * (row.from + (row.to - row.from) * share);
      const base = skinPoint(loft, ANGLERFISH_LIP + 0.006, angle);
      let length = 0.055 + random() * 0.035;
      if (index % 2 === row.count % 2) {
        length = length + 0.05;
      }
      // Up or down along the lean of the mouth, a little toward its middle.
      const direction = [-middle.alongY * row.sign + 0.18, middle.alongX * row.sign, -base[2] * 1.6 + (random() - 0.5) * 0.2];
      fangs.push({ base, direction, bend: [-0.02, 0, 0], length, radius: 0.0085 + length * 0.03 });
    }
  }
  const material = new THREE.MeshStandardMaterial({ color: "#e9f3f5", roughness: 0.18, metalness: 0.1, emissive: "#1d4350", emissiveIntensity: 0.7, side: THREE.DoubleSide });
  groups.front.add(new THREE.Mesh(makeFangs(THREE, fangs), material));
}

// The anglerfish's rod and its lure: a dark green pole with an orange grip
// and pale rings, and a lump of glowing ice at the end.
function addAnglerfishLure(THREE, kit, palette, groups) {
  const pole = new THREE.Color("#2f5347");
  const pale = palette.cache["#dfe4e4"];
  const orange = palette.cache["#f0692a"];
  const path = [[0.11, 0.2, 0], [0.13, 0.3, 0], [0.2, 0.385, 0], [0.31, 0.415, 0], [0.4, 0.385, 0], [0.432, 0.325, 0]];
  groups.front.add(kit.makeTube(THREE, path, 0.0095, pole, 20));
  const curve = new THREE.CatmullRomCurve3(path.map((point) => { return new THREE.Vector3(...point); }));
  for (const piece of [[0.3, 0.44, 0.0125, orange], [0.28, 0.3, 0.0155, pale], [0.44, 0.46, 0.0155, pale]]) {
    const points = [];
    for (const share of [0, 0.5, 1]) {
      const place = curve.getPoint(piece[0] + (piece[1] - piece[0]) * share);
      points.push([place.x, place.y, place.z]);
    }
    groups.front.add(kit.makeTube(THREE, points, piece[2], piece[3], 4));
  }
  const lure = new THREE.Group();
  lure.position.set(0.436, 0.285, 0);
  const ice = new THREE.MeshStandardMaterial({ color: "#dffaff", emissive: "#59d2f5", emissiveIntensity: 0.95, roughness: 0.15, flatShading: true });
  const lump = new THREE.Mesh(new THREE.IcosahedronGeometry(0.042, 1), ice);
  lump.scale.set(0.95, 1.12, 0.95);
  lure.add(lump);
  for (const tendril of [[-0.03, -0.1, 0.022], [0.012, -0.125, -0.012], [0.042, -0.085, 0.016]]) {
    lure.add(kit.makeTube(THREE, [[0, -0.03, 0], [tendril[0] * 0.4, tendril[1] * 0.6, tendril[2]], tendril], 0.0035, new THREE.Color("#8fd9e8"), 5));
    const bead = new THREE.Mesh(new THREE.IcosahedronGeometry(0.0095, 0), ice);
    bead.position.set(...tendril);
    lure.add(bead);
  }
  lure.add(makeGlowBall(THREE, 0.105, "#8fe9ff", 0.62));
  groups.front.add(lure);
}

// Builds the anglerfish: a ball of a body that is mostly mouth, with its rod.
function buildAnglerfish(THREE, kit, parts) {
  const { palette, groups, seed } = parts;
  const loft = { rows: ANGLERFISH_ROWS, push: anglerfishPush };
  const joint = sectionAt(loft, ANGLERFISH_SPLIT);
  groups.rear.position.set(joint.x, joint.y, 0);
  const skin = new THREE.MeshStandardMaterial({ map: paintAnglerfish(THREE, kit, palette, seed), roughness: 0.5, metalness: 0.08 });
  const front = new THREE.Mesh(makeSkinGeometry(THREE, loft, {
    from: ANGLERFISH_SPLIT, to: 1, segments: 30, rings: 18, origin: [0, 0], domeFrom: 0.045,
  }), skin);
  const rear = new THREE.Mesh(makeSkinGeometry(THREE, loft, {
    from: 0, to: ANGLERFISH_SPLIT, segments: 4, rings: 18, origin: [joint.x, joint.y], domeTo: 0.045,
  }), skin);
  front.userData.hasRim = true;
  rear.userData.hasRim = true;
  groups.front.add(front);
  groups.rear.add(rear);
  addAnglerfishTeeth(THREE, kit, loft, groups, seed);
  addAnglerfishLure(THREE, kit, palette, groups);
  for (const sign of [1, -1]) {
    let angle = 0.72;
    if (sign < 0) {
      angle = Math.PI - 0.72;
    }
    const place = skinPoint(loft, 0.62, angle);
    const eye = makeEye(THREE, { radius: 0.021, colour: palette.eye, pupil: 0.56, sign });
    eye.position.set(place[0], place[1], place[2] - sign * 0.004);
    eye.rotation.set(-sign * 0.35, sign * 0.35, 0);
    groups.front.add(eye);
  }

  const colours = { ray: palette.cache["#f0692a"], web: palette.fin, tip: palette.cache["#dfe4e4"], notch: 0.24, tipFrom: 0.6 };
  const tail = makeRayFin(THREE, kit, {
    base: [[-0.345, 0.02], [-0.345, -0.04]], edge: [[-0.42, 0.13], [-0.51, 0.12], [-0.545, -0.01], [-0.51, -0.14], [-0.42, -0.15]], rays: 9, ...colours,
  });
  const dorsal = makeRayFin(THREE, kit, {
    base: [[-0.225, 0.095], [-0.325, 0.025]], edge: [[-0.225, 0.205], [-0.31, 0.2], [-0.385, 0.105]], rays: 6, ...colours,
  });
  const anal = makeRayFin(THREE, kit, {
    base: [[-0.225, -0.09], [-0.325, -0.035]], edge: [[-0.225, -0.2], [-0.31, -0.195], [-0.385, -0.115]], rays: 6, ...colours,
  });
  for (const fin of [tail, dorsal, anal]) {
    fin.position.set(-joint.x, -joint.y, 0);
    groups.rear.add(fin);
  }
  for (const sign of [1, -1]) {
    const paddle = makeRayFin(THREE, kit, {
      base: [[0, 0.028], [0, -0.028]], edge: [[-0.055, 0.062], [-0.115, 0.04], [-0.12, -0.02], [-0.065, -0.058]], rays: 7, ...colours,
    });
    paddle.position.set(-0.02, -0.055, sign * 0.165);
    paddle.rotation.set(sign * 0.15, sign * 0.8, 0.1);
    groups.front.add(paddle);
  }
}

// The anglerfish rolls on its round belly and beats its tail. It is set down
// belly first, with the lure up.
function flopAnglerfish(groups, seconds, amount) {
  groups.rear.rotation.y = Math.sin(seconds * 15) * 0.45 * amount;
  groups.front.rotation.z = Math.sin(seconds * 7.5) * 0.09 * amount;
}

/* ------------------------------------------------------------------ */
/* West of Sunfish 7: an ocean sunfish                                  */
/* ------------------------------------------------------------------ */

// The disc of the body, from its blunt back edge (0) to the mouth (1).
const SUNFISH_ROWS = [
  [0, -0.305, 0, 0.215, 0.215, 0.001, 0], [0.03, -0.3, 0, 0.226, 0.226, 0.014, 0], [0.12, -0.255, 0, 0.255, 0.255, 0.03, 0],
  [0.3, -0.13, 0, 0.29, 0.29, 0.058, 0], [0.5, 0.03, 0, 0.3, 0.303, 0.08, 0], [0.68, 0.17, 0, 0.268, 0.276, 0.086, 0],
  [0.8, 0.258, -0.002, 0.216, 0.226, 0.079, 0], [0.89, 0.323, -0.006, 0.152, 0.162, 0.062, 0], [0.945, 0.36, -0.01, 0.097, 0.103, 0.045, 0],
  [0.98, 0.388, -0.012, 0.046, 0.048, 0.029, 0], [1, 0.402, -0.012, 0.001, 0.001, 0.001, 0],
];

// The tall back fin, from inside the body (0) to its tip (1). The belly fin
// is the same one upside down.
const SUNFISH_FIN_ROWS = [
  [0, -0.165, 0.2, 0.09, 0.1, 0.024], [0.2, -0.175, 0.29, 0.085, 0.085, 0.02], [0.5, -0.205, 0.41, 0.066, 0.055, 0.013],
  [0.8, -0.238, 0.51, 0.043, 0.034, 0.008], [0.95, -0.256, 0.552, 0.02, 0.018, 0.005], [1, -0.262, 0.565, 0.001, 0.001, 0.001],
];

const SUNFISH_EYE = { x: 0.258, y: 0.055, side: 0.0765 };

// The sunfish is so flat that its skin is painted as a side view, pressed on
// from both sides: this is the part of the x and y plane the picture covers.
const SUNFISH_PICTURE = { left: -0.31, bottom: -0.32, width: 0.72, height: 0.64 };

// Round pale blotches scattered over a plane, each a little different in
// size. Returns 0 between them and 1 inside one.
function blotchAt(kit, pointX, pointY, seed) {
  const cellX = Math.floor(pointX);
  const cellY = Math.floor(pointY);
  let strongest = 0;
  for (let column = cellX - 1; column <= cellX + 1; column += 1) {
    for (let row = cellY - 1; row <= cellY + 1; row += 1) {
      const middleX = column + 0.2 + kit.cellHash(column, row, seed) * 0.6;
      const middleY = row + 0.2 + kit.cellHash(column, row, seed + 1) * 0.6;
      const radius = 0.16 + kit.cellHash(column, row, seed + 2) * 0.3;
      const distance = Math.hypot(pointX - middleX, pointY - middleY);
      strongest = Math.max(strongest, 1 - kit.smoothStep(radius * 0.6, radius, distance));
    }
  }
  return strongest;
}

// Paints the sunfish: silver with green on its back, pale blotches and a pale
// belly, a copper sun with seven rays round the eye, and the gun's white cord
// looped on its side. The picture is a side view (SUNFISH_PICTURE), so what
// paintSkin calls the angle is the height here.
function paintSunfish(THREE, kit, palette, seed) {
  const copper = palette.cache["#d9793c"];
  const cord = palette.cache["#f7f6ee"];
  const shade = palette.cache["#2b3326"];
  const silver = palette.cache["#c9d1cb"];
  return paintSkin(THREE, 256, 224, (across, turn, colour) => {
    const pointX = SUNFISH_PICTURE.left + across * SUNFISH_PICTURE.width;
    const pointY = SUNFISH_PICTURE.bottom + (turn / FULL_TURN) * SUNFISH_PICTURE.height;
    colour.copy(palette.flank);
    colour.lerp(palette.back, kit.smoothStep(0.0, 0.27, pointY));
    const cloud = kit.valueNoise(pointX * 11 + 20, pointY * 11 + 20, seed) * 0.6 + kit.valueNoise(pointX * 25 + 20, pointY * 25 + 20, seed + 9) * 0.4;
    colour.lerp(palette.back, kit.smoothStep(0.45, 0.85, cloud) * 0.75);
    colour.lerp(palette.belly, kit.smoothStep(0.0, -0.22, pointY + (cloud - 0.5) * 0.12));
    colour.lerp(silver, blotchAt(kit, pointX * 21 + 40, pointY * 21 + 40, seed) * (0.25 + kit.smoothStep(-0.1, 0.2, pointY) * 0.35));
    // The cord: from the cheek, down in a loop, and back up to the tail edge.
    const share = (pointX + 0.24) / 0.36;
    if (share > 0 && share < 1) {
      const cordY = 0.1 - Math.sin(share * Math.PI) * 0.085 * (1.25 - share * 0.5);
      const slope = (Math.cos(share * Math.PI) * 0.085 * Math.PI) / 0.36;
      const distance = Math.abs(pointY - cordY) / Math.hypot(1, slope);
      colour.lerp(shade, (1 - kit.smoothStep(0.008, 0.017, Math.abs(pointY - cordY + 0.005) / Math.hypot(1, slope))) * 0.6);
      colour.lerp(cord, 1 - kit.smoothStep(0.006, 0.0085, distance));
    }
    for (const end of [[-0.24, 0.1], [0.12, 0.1]]) {
      const distance = Math.hypot(pointX - end[0], pointY - end[1]);
      colour.lerp(copper, 1 - kit.smoothStep(0.017, 0.02, distance));
      colour.lerp(shade, 1 - kit.smoothStep(0.006, 0.009, distance));
    }
    // The sun: a ring with seven rays, one of them pointing straight up.
    const fromEyeX = pointX - SUNFISH_EYE.x;
    const fromEyeY = pointY - SUNFISH_EYE.y;
    const distance = Math.hypot(fromEyeX, fromEyeY);
    if (distance < 0.1) {
      colour.lerp(copper, kit.smoothStep(0.028, 0.03, distance) * (1 - kit.smoothStep(0.042, 0.044, distance)));
      const turn = ((Math.atan2(fromEyeX, fromEyeY) / FULL_TURN) * 7 + 7) % 1;
      const fromRay = (Math.min(turn, 1 - turn) * FULL_TURN * distance) / 7;
      const half = 0.0115 * (1 - (distance - 0.05) / 0.04);
      if (distance > 0.05) {
        colour.lerp(copper, 1 - kit.smoothStep(half - 0.002, half + 0.001, fromRay));
      }
    }
  });
}

// Paints the sunfish's two tall fins: dark green, with a copper front edge
// and tip, and three gold bands. `along` runs from the root to the tip.
function paintSunfishFin(THREE, kit, palette, seed) {
  const copper = palette.cache["#d9793c"];
  const gold = palette.cache["#e3b552"];
  return paintSkin(THREE, 128, 128, (along, angle, colour) => {
    colour.copy(palette.back);
    colour.lerp(palette.fin, kit.smoothStep(0.15, 0.6, along));
    const cloud = kit.valueNoise(along * 16, Math.sin(angle) * 5 + 10, seed + 4);
    colour.lerp(palette.cache["#c9d1cb"], kit.smoothStep(0.5, 0.8, cloud) * 0.4 * (1 - along));
    const edge = -Math.sin(angle);
    colour.lerp(copper, kit.smoothStep(0.55, 0.68, edge));
    colour.lerp(copper, kit.smoothStep(0.79, 0.81, along));
    for (const band of [0.6, 0.67, 0.74]) {
      colour.lerp(gold, 1 - kit.smoothStep(0.009, 0.015, Math.abs(along - band)));
    }
  });
}

// Adds the sunfish's small round mouth, with the two plates of its beak.
function addSunfishMouth(THREE, palette, front) {
  const lipMaterial = new THREE.MeshStandardMaterial({ color: "#a3aca2", roughness: 0.45 });
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.0225, 0.0095, 6, 12), lipMaterial);
  lip.position.set(0.396, -0.012, 0);
  lip.rotation.y = Math.PI / 2;
  lip.scale.set(0.85, 1.1, 1);
  front.add(lip);
  const inside = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 5), new THREE.MeshBasicMaterial({ color: "#160d0b" }));
  inside.scale.set(0.35, 1.1, 0.85);
  inside.position.set(0.3965, -0.012, 0);
  front.add(inside);
  const beakMaterial = new THREE.MeshStandardMaterial({ color: palette.cache["#f7f6ee"], roughness: 0.3 });
  for (const sign of [1, -1]) {
    const plate = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 8, 5), beakMaterial);
    plate.scale.set(0.75, 0.62, 1);
    plate.position.set(0.402, -0.012 + sign * 0.0125, 0);
    front.add(plate);
  }
}

// Builds the sunfish: a flat disc with two tall fins and, in place of a tail,
// a scalloped copper frill.
function buildSunfish(THREE, kit, parts) {
  const { palette, groups, seed } = parts;
  const loft = { rows: SUNFISH_ROWS };
  groups.rear.position.set(-0.285, 0, 0);
  const skin = new THREE.MeshStandardMaterial({ map: paintSunfish(THREE, kit, palette, seed), roughness: 0.36, metalness: 0.22 });
  const body = new THREE.Mesh(makeSkinGeometry(THREE, loft, { from: 0, to: 1, segments: 28, rings: 20, origin: [0, 0] }), skin);
  pressPicture(body.geometry);
  body.userData.hasRim = true;
  groups.front.add(body);
  addSunfishMouth(THREE, palette, groups.front);

  const copperMaterial = new THREE.MeshStandardMaterial({ color: palette.cache["#d9793c"], roughness: 0.3, metalness: 0.35 });
  const gemMaterial = new THREE.MeshStandardMaterial({ color: "#ff3b30", emissive: "#e01810", emissiveIntensity: 0.9, roughness: 0.15 });
  for (const sign of [1, -1]) {
    const eye = makeEye(THREE, { radius: 0.027, colour: palette.eye, pupil: 0.62, sign });
    eye.position.set(SUNFISH_EYE.x, SUNFISH_EYE.y, sign * (SUNFISH_EYE.side - 0.011));
    eye.rotation.y = sign * 0.2;
    groups.front.add(eye);

    // A red gem in a copper clasp, above the cheek fin,
    // where the cord is fixed.
    const gem = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 8, 6), gemMaterial);
    gem.position.set(0.12, 0.1, sign * 0.081);
    gem.scale.z = 0.7;
    groups.front.add(gem);
    const clasp = new THREE.Mesh(new THREE.TorusGeometry(0.0165, 0.0055, 4, 12), copperMaterial);
    clasp.position.set(0.12, 0.1, sign * 0.0795);
    groups.front.add(clasp);

    const cheekFin = makeRayFin(THREE, kit, {
      base: [[0, 0.03], [0, -0.03]], edge: [[-0.035, 0.066], [-0.085, 0.056], [-0.108, 0.005], [-0.085, -0.045], [-0.035, -0.058]],
      rays: 8, ray: palette.cache["#d9793c"], web: palette.fin, tip: palette.cache["#e3b552"], notch: 0.04,
    });
    cheekFin.position.set(0.12, -0.035, sign * 0.078);
    cheekFin.rotation.y = sign * 0.5;
    groups.front.add(cheekFin);
  }

  const finMaterial = new THREE.MeshStandardMaterial({ map: paintSunfishFin(THREE, kit, palette, seed), roughness: 0.38, metalness: 0.2 });
  const wagging = [];
  for (const sign of [1, -1]) {
    // Upside down, the front and the back of the fin change places.
    const rows = SUNFISH_FIN_ROWS.map((row) => {
      if (sign > 0) {
        return row;
      }
      return [row[0], row[1], -row[2], row[4], row[3], row[5]];
    });
    const pivot = new THREE.Group();
    pivot.position.set(-0.165, sign * 0.22, 0);
    const fin = new THREE.Mesh(makeSkinGeometry(THREE, { rows, isBent: true }, {
      from: 0, to: 1, segments: 9, rings: 10, origin: [-0.165, sign * 0.22],
    }), finMaterial);
    if (sign < 0) {
      turnSkinOver(fin.geometry);
    }
    fin.userData.hasRim = true;
    pivot.add(fin);
    groups.front.add(pivot);
    wagging.push({ pivot, sign });
  }
  groups.front.userData.wagging = wagging;

  // The frill: eight round scallops along the blunt back edge.
  const edge = [];
  for (let step = 0; step <= 48; step += 1) {
    const share = step / 48;
    const scallop = Math.pow(Math.abs(Math.sin(share * Math.PI * 8)), 0.6);
    edge.push([-0.345 - Math.sin(share * Math.PI) * 0.035 - scallop * 0.03, 0.225 - share * 0.45]);
  }
  const frill = makeRayFin(THREE, kit, {
    base: [[-0.285, 0.21], [-0.285, -0.21]], edge, rays: 24, ray: palette.cache["#d9793c"], web: palette.cache["#a9552a"], tip: palette.cache["#e3b552"], notch: 0.02, tipFrom: 0.75,
  });
  frill.position.set(0.285, 0, 0);
  groups.rear.add(frill);
}

// Lays the sunfish's side view on its body, the same from both sides.
function pressPicture(geometry) {
  const place = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  for (let index = 0; index < uv.count; index += 1) {
    uv.setXY(index, (place.getX(index) - SUNFISH_PICTURE.left) / SUNFISH_PICTURE.width, (place.getY(index) - SUNFISH_PICTURE.bottom) / SUNFISH_PICTURE.height);
  }
}

// Swaps the two halves of a skin's picture, so an upside-down fin still has
// its painted front edge at the front.
function turnSkinOver(geometry) {
  const uv = geometry.getAttribute("uv");
  for (let index = 0; index < uv.count; index += 1) {
    uv.setY(index, 1 - uv.getY(index));
  }
}

// The sunfish lies flat on its side and waves its two tall fins together,
// the way it swims.
function flopSunfish(groups, seconds, amount) {
  for (const { pivot, sign } of groups.front.userData.wagging) {
    pivot.rotation.x = Math.sin(seconds * 10) * 0.4 * amount * sign;
  }
  groups.rear.rotation.y = Math.sin(seconds * 10 + 1) * 0.5 * amount;
}

/* ------------------------------------------------------------------ */
/* Families and recipes                                                 */
/* ------------------------------------------------------------------ */

export const families = {
  "deep-seahorse": { build: buildSeahorse, flop: flopSeahorse, restTilt: -1.4, restHeight: 0.1 },
  "deep-blobfish": { build: buildBlobfish, flop: flopBlobfish, restTilt: -0.12, restHeight: 0.14 },
  "deep-anglerfish": { build: buildAnglerfish, flop: flopAnglerfish, restTilt: -0.15, restHeight: 0.21 },
  "deep-sunfish": { build: buildSunfish, flop: flopSunfish, restTilt: -1.35, restHeight: 0.12 },
};

export const recipes = {
  "the-fourth-seahorseman": {
    family: "deep-seahorse",
    colours: { back: "#51301a", flank: "#935a31", belly: "#c08850", fin: "#8a5a2c", pattern: "#d9a93f", eye: "#e8b64a" },
    patterns: [{ colour: "#d9a93f" }, { colour: "#f0d9a4" }, { colour: "#2a150a" }, { colour: "#77828f" }],
  },
  "blob-justice": {
    family: "deep-blobfish",
    colours: { back: "#e08f98", flank: "#f3b6ba", belly: "#fbeceb", fin: "#eda3a8", pattern: "#e0a526", eye: "#c08426" },
    patterns: [{ colour: "#e0a526" }, { colour: "#a86c12" }, { colour: "#ffdf86" }, { colour: "#d9707e" }, { colour: "#ffeef0" }, { colour: "#17171c" }],
  },
  "rake-anglerfish": {
    family: "deep-anglerfish",
    colours: { back: "#362b26", flank: "#625044", belly: "#776354", fin: "#3a322d", pattern: "#f0692a", eye: "#ffb066" },
    patterns: [{ colour: "#f0692a" }, { colour: "#dfe4e4" }, { colour: "#7fdcf5" }],
  },
  "west-of-sunfish-7": {
    family: "deep-sunfish",
    colours: { back: "#6b7d5e", flank: "#a9b4ab", belly: "#e8eae2", fin: "#3f4b36", pattern: "#d9793c", eye: "#e8b45a" },
    patterns: [{ colour: "#d9793c" }, { colour: "#a9552a" }, { colour: "#e3b552" }, { colour: "#f7f6ee" }, { colour: "#2b3326" }, { colour: "#c9d1cb" }],
  },
};
