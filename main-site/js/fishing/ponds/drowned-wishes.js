// Fishing: the Bay of Drowned Wishes, in the Dreaming City. A wide lake lost
// in glowing lavender mist; great leaning boulders rise out of it, each
// gripped by a twisted, wind-bent tree with flat pads of rust-pink leaves. A
// tall Awoken spire stands pale in the distance, low mud bars break the
// water, and the beach is cracked mud with puddles in it. Small dark motes
// drift upward.
//
// Everything stands in world metres, with the wind blowing toward -x.

import { WATER_LEVEL, fractalNoise, makeStoneMaterial, smoothStep } from "../scene-terrain.js";
import { addSway, joinGeometries, makeCardMaterial, makeGrassMaterial, makeTuftGeometry, placeMany, shadeByHeight, taperedTube } from "../scene-plants.js";
import { addRidges, addRocks, capFog, countFor, isInPlayLane, landmarkMaterial, shadeColour } from "../scene-parts.js";

// Where the near boulders stand: place, half width, height, turn, which
// boulder shape, and which tree (and how big) grows on it. They all lean
// into the wind, so none is turned far.
const BOULDERS = [
  { x: 4.6, z: -43, width: 5.2, height: 7.2, rotation: 0.15, shape: 0, tree: 0, treeSize: 1.02 },
  { x: -22, z: -40, width: 7.4, height: 7.8, rotation: -0.25, shape: 1, tree: 1, treeSize: 0.86 },
  { x: 26, z: -40, width: 5.6, height: 7.6, rotation: 0.4, shape: 1, tree: 2, treeSize: 1.15 },
  { x: -48, z: -52, width: 8, height: 10.5, rotation: 0.3, shape: 0, tree: 0, treeSize: 1.3 },
  { x: 54, z: -57, width: 8, height: 11, rotation: -0.3, shape: 0, tree: 1, treeSize: 1.2 },
  { x: 21, z: -80, width: 7, height: 10, rotation: -0.1, shape: 1, tree: 2, treeSize: 1.25 },
  { x: -39, z: -88, width: 8.5, height: 13, rotation: 0.5, shape: 0, tree: 1, treeSize: 1.35 },
];

// Low bare rocks at the feet of the boulders and out in the mist: x, z, half
// width, height, turn, shape.
const FOOT_ROCKS = [
  [-4.5, -47, 2.6, 2.6, 0.4, 1], [12.4, -44, 2.6, 3.6, -0.3, 0], [-13.5, -33, 3.6, 2.8, 0.5, 0], [-31, -31, 4.0, 3.8, 3.3, 1],
  [19.5, -35, 2.8, 2.2, 5.0, 1], [36, -35, 4.0, 4.0, 0.9, 0], [-12, -64, 4.4, 4.2, 2.8, 1], [41, -58, 4.2, 4.5, 0.4, 0],
];

// The flat faces each boulder shape is cut by, as [x, y, z, distance]: which
// way a face looks and how far out from the middle of the foot it lies. A
// steep side into the wind (-x), a long slope behind, and broken corners.
const BOULDER_FACES = [
  [[-1, 0.05, 0.15, 0.66], [0.7, 0.62, 0.12, 0.68], [-0.12, 1, 0.05, 0.8], [0.3, 0.32, 0.9, 0.7], [-0.6, 0.35, 0.8, 0.68], [0.2, 0.4, -0.9, 0.7], [-0.6, 0.3, -0.7, 0.7], [0.95, 0.2, 0.4, 0.86], [0.05, 0.85, 0.6, 0.86]],
  [[-0.95, 0.22, 0.1, 0.72], [0.55, 0.8, 0.2, 0.72], [-0.06, 1, -0.1, 0.8], [-0.15, 0.25, 0.95, 0.66], [0.65, 0.3, 0.75, 0.76], [0.1, 0.5, -0.9, 0.72], [-0.7, 0.6, 0.4, 0.79], [1, 0.3, -0.1, 0.92], [-0.45, 0.8, 0.5, 0.84]],
];

// The trees' trunks, [x, y, z] from the root up, and how many boughs each has.
const TREE_SHAPES = [
  // Rises, then lies down along the wind.
  { limbs: 9, rows: [[0.6, -0.6, 0], [0.5, 1.0, 0.1], [0.9, 2.4, 0.2], [0.1, 3.6, 0], [-1.8, 4.3, -0.2], [-3.8, 4.9, 0.1]] },
  // A tall S.
  { limbs: 10, rows: [[0, -0.6, 0], [-0.9, 1.0, 0], [-0.5, 2.5, 0.3], [0.7, 3.8, 0.2], [0.2, 5.3, -0.2], [-1.9, 6.3, 0]] },
  // Low and long, dipping before it lifts.
  { limbs: 8, rows: [[1.0, -0.6, 0], [1.3, 0.9, 0], [0.4, 2.2, 0.2], [-1.5, 2.3, 0.3], [-3.2, 2.7, 0], [-4.8, 3.9, -0.2]] },
];

// The leaves: rust and dusty pink, paler where the light catches them.
const LEAF_COLOURS = ["#a3643c", "#cc8f62", "#ecc097", "#b9754f"];

/* ------------------------------------------------------------------ */
/* Stone                                                                */
/* ------------------------------------------------------------------ */

// Hides the foot of things in the mist: below about `top` metres a material
// fades to the fog's colour, more the further out it is. Costs one line a
// pixel, unlike real volumetric mist. Wraps any onBeforeCompile already there.
function sinkInMist(material, mist) {
  const earlier = material.onBeforeCompile;
  const earlierKey = material.customProgramCacheKey();
  material.onBeforeCompile = function addMistLine(shader, renderer) {
    earlier.call(material, shader, renderer);
    shader.uniforms.mistTop = mist.top;
    shader.uniforms.mistColour = mist.colour;
    shader.vertexShader = "varying vec3 mistPoint;\n" + shader.vertexShader.replace(
      "#include <project_vertex>",
      [
        "#include <project_vertex>",
        "vec4 mistWorld = vec4(transformed, 1.0);",
        "#ifdef USE_INSTANCING",
        "  mistWorld = instanceMatrix * mistWorld;",
        "#endif",
        "mistPoint = (modelMatrix * mistWorld).xyz;",
      ].join("\n"),
    );
    shader.fragmentShader = "uniform float mistTop;\nuniform vec3 mistColour;\nvarying vec3 mistPoint;\n" + shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      [
        "#include <opaque_fragment>",
        "float mistRipple = sin(mistPoint.x * 0.31) * 0.5 + sin(mistPoint.x * 0.13 + mistPoint.z * 0.2) * 0.7;",
        "float mistDepth = 1.0 - smoothstep(0.0, mistTop, mistPoint.y + mistRipple);",
        "float mistFar = smoothstep(16.0, 46.0, -mistPoint.z);",
        "gl_FragColor.rgb = mix(gl_FragColor.rgb, mistColour, mistDepth * mistDepth * mistFar * 0.94);",
      ].join("\n"),
    );
  };
  material.customProgramCacheKey = function cacheKey() {
    return "drowned-mist-" + earlierKey;
  };
  return material;
}

// Joins a grid of rings (`rowCount` rings of `columnCount` points, the last
// point next to the first) into a smooth indexed geometry.
function ringGeometry(THREE, positions, columnCount, rowCount) {
  const indices = [];
  for (let row = 0; row < rowCount - 1; row += 1) {
    for (let column = 0; column < columnCount; column += 1) {
      const next = (column + 1) % columnCount;
      const lower = row * columnCount + column;
      const lowerNext = row * columnCount + next;
      const upper = lower + columnCount;
      const upperNext = lowerNext + columnCount;
      indices.push(lower, upper, lowerNext, lowerNext, upper, upperNext);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// A boulder about 1 tall and 1 in half width, standing on y 0 and going a
// little below it: a lump cut by the flat `faces` (see BOULDER_FACES), worn
// round where they meet, creased and leaning toward -x. `seed` makes each
// one its own.
function makeBoulderGeometry(THREE, faces, seed, columnCount, rowCount) {
  const cuts = [];
  for (const face of faces) {
    const length = Math.hypot(face[0], face[1], face[2]);
    cuts.push([face[0] / length, face[1] / length, face[2] / length, face[3]]);
  }
  const positions = [];
  for (let row = 0; row < rowCount; row += 1) {
    const climb = -0.4 + (row / (rowCount - 1)) * (Math.PI / 2 + 0.4);
    for (let column = 0; column < columnCount; column += 1) {
      const angle = (column / columnCount) * Math.PI * 2;
      const across = Math.cos(angle) * Math.cos(climb);
      const up = Math.sin(climb);
      const deep = Math.sin(angle) * Math.cos(climb);
      // The nearest face along this direction. Summing high powers instead of
      // picking the smallest is what rounds the edges off.
      let sum = 0;
      for (const cut of cuts) {
        const facing = across * cut[0] + up * cut[1] + deep * cut[2];
        if (facing > 0.05) {
          sum = sum + Math.pow(facing / cut[3], 24);
        }
      }
      let reach = Math.min(1.25, Math.pow(Math.max(sum, 0.0001), -1 / 24));
      const broad = fractalNoise(across * 1.5 + 20, deep * 1.5 + up * 1.3 + 20, seed, 3) - 0.5;
      const grain = fractalNoise(across * 6 + 70, deep * 6 + up * 5 + 70, seed + 8, 3) - 0.5;
      // Creases: long cracks where a noise ridge passes the middle.
      const ridge = Math.abs(fractalNoise(across * 1.9 + up * 0.9 + 50, deep * 1.9 - up * 0.5 + 50, seed + 3, 2) - 0.5);
      const crease = 1 - smoothStep(0, 0.055, ridge);
      reach = reach * (1 + broad * 0.34 + grain * 0.16 - crease * 0.17);
      positions.push(across * reach - 0.26 * Math.max(0, up * reach), up * reach, deep * reach);
    }
  }
  return ringGeometry(THREE, positions, columnCount, rowCount);
}

// Where a boulder's tree takes root: part of the way in from the highest
// point of its geometry, so the roots have rock on every side.
function rootSpot(geometry) {
  const position = geometry.getAttribute("position");
  let highest = 0;
  for (let index = 0; index < position.count; index += 1) {
    if (position.getY(index) > position.getY(highest)) {
      highest = index;
    }
  }
  // The last ring is the single point over the middle of the boulder.
  const last = position.count - 1;
  const spot = {
    x: (position.getX(highest) + position.getX(last)) / 2,
    y: 0,
    z: (position.getZ(highest) + position.getZ(last)) / 2,
  };
  // The surface there is about as high as the closest point of the geometry.
  let closest = Infinity;
  for (let index = 0; index < position.count; index += 1) {
    const distance = Math.hypot(position.getX(index) - spot.x, position.getZ(index) - spot.z);
    if (position.getY(index) > 0.3 && distance < closest) {
      closest = distance;
      spot.y = position.getY(index);
    }
  }
  return spot;
}

// The near boulders and the low rocks at their feet. Returns where each
// boulder's tree stands (a list in the order of BOULDERS), a little sunk in.
function addBoulders(THREE, context, mist) {
  const { group, quality, textures, wetness } = context;
  const stone = makeStoneMaterial(THREE, { map: textures.rock, mossMap: textures.moss, mossAmount: 0.4, mossStart: 0.82, scale: 0.3, strata: 0, wetBand: 1, colour: "#fff2ea", roughness: 0.92, isLow: quality === "low" }, wetness);
  sinkInMist(stone.material, mist);
  const columnCount = countFor(quality, 46, 32, 20);
  const rowCount = countFor(quality, 24, 17, 11);
  const seats = new Array(BOULDERS.length);
  for (let shape = 0; shape < 2; shape += 1) {
    const geometry = makeBoulderGeometry(THREE, BOULDER_FACES[shape], 211 + shape * 17, columnCount, rowCount);
    const top = rootSpot(geometry);
    const boulders = [];
    for (let index = 0; index < BOULDERS.length; index += 1) {
      const boulder = BOULDERS[index];
      if (boulder.shape !== shape) {
        continue;
      }
      boulders.push({ x: boulder.x, y: WATER_LEVEL - 0.4, z: boulder.z, sx: boulder.width, sy: boulder.height, sz: boulder.width, rotation: boulder.rotation });
      const cosine = Math.cos(boulder.rotation);
      const sine = Math.sin(boulder.rotation);
      seats[index] = {
        x: boulder.x + (top.x * cosine + top.z * sine) * boulder.width,
        y: WATER_LEVEL - 0.4 + top.y * boulder.height - 0.3 * boulder.treeSize,
        z: boulder.z + (top.z * cosine - top.x * sine) * boulder.width,
      };
    }
    const mesh = placeMany(THREE, group, geometry, stone.material, boulders);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const rocks = [];
    for (const rock of FOOT_ROCKS) {
      if (rock[5] === shape) {
        rocks.push({ x: rock[0], y: WATER_LEVEL - 0.3, z: rock[1], sx: rock[2], sy: rock[3], sz: rock[2], rotation: rock[4] });
      }
    }
    // The low rocks are smaller on screen, so half the detail does.
    const foot = placeMany(THREE, group, makeBoulderGeometry(THREE, BOULDER_FACES[shape], 311 + shape * 13, Math.round(columnCount * 0.6), Math.round(rowCount * 0.6)), stone.material, rocks);
    foot.castShadow = true;
    foot.receiveShadow = true;
  }
  return seats;
}

/* ------------------------------------------------------------------ */
/* Trees                                                                */
/* ------------------------------------------------------------------ */

// Adds a flat pad of leaf cards round `centre` to `cards`: a low dome, lit
// on top and dark beneath, thinner at its rim.
function addLeafPad(THREE, random, cards, centre, radius, cardCount) {
  for (let card = 0; card < cardCount; card += 1) {
    const heading = random() * Math.PI * 2;
    const reach = Math.sqrt(random()) * radius;
    const rise = (1 - (reach / radius) * (reach / radius)) * radius * 0.3 * random();
    const size = (0.75 + random() * 0.5) * radius * 0.95;
    const quad = new THREE.PlaneGeometry(size, size * 0.8);
    quad.rotateZ(random() * 6.3);
    // Most lie nearly flat; every third stands up to give the pad a side.
    let tilt = -Math.PI / 2 + (random() - 0.5) * 0.9;
    if (card % 3 === 0) {
      tilt = -0.35 - random() * 0.5;
      quad.scale(1, 0.62, 1);
    }
    quad.rotateX(tilt);
    quad.rotateY(random() * 6.3);
    quad.translate(centre.x + Math.cos(heading) * reach, centre.y + rise, centre.z + Math.sin(heading) * reach);
    const normals = quad.getAttribute("normal");
    const colours = new Float32Array(12);
    const shade = 0.8 + 0.5 * (rise / (radius * 0.3)) + random() * 0.16;
    for (let corner = 0; corner < 4; corner += 1) {
      // Normals lean out and up, so the pad is lit as one soft dome.
      normals.setXYZ(corner, Math.cos(heading) * 0.5 * (reach / radius), 0.86, Math.sin(heading) * 0.5 * (reach / radius));
      colours[corner * 3] = shade;
      colours[corner * 3 + 1] = shade;
      colours[corner * 3 + 2] = shade;
    }
    quad.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    cards.push(quad);
  }
}

// A curve through points given as [x, y, z] rows.
function curveThrough(THREE, rows) {
  const points = [];
  for (const row of rows) {
    points.push(new THREE.Vector3(row[0], row[1], row[2]));
  }
  return new THREE.CatmullRomCurve3(points);
}

// One wind-swept tree about 7 m tall, rooted at the origin and streaming
// toward -x. The trunk is three strands wound round `trunkRows`; `limbs` is
// how many boughs leave it. Returns { crown, wood }.
function makeWindTree(THREE, random, quality, trunkRows, limbs) {
  const wood = [];
  const cards = [];
  const spine = curveThrough(THREE, trunkRows);
  const strandSteps = countFor(quality, 20, 14, 9);
  const roundSteps = countFor(quality, 7, 6, 5);
  const strandCount = countFor(quality, 3, 3, 2);
  const centre = new THREE.Vector3();
  for (let strand = 0; strand < strandCount; strand += 1) {
    const rows = [];
    for (let step = 0; step <= 10; step += 1) {
      const along = step / 10;
      spine.getPointAt(along, centre);
      const turn = along * 6.5 + (strand / strandCount) * Math.PI * 2;
      // Wide apart at the root and again near the crown, tight between.
      const spread = 0.3 + 0.5 * Math.pow(1 - along, 4) + 0.12 * Math.sin(along * 9 + strand * 2);
      rows.push([centre.x + Math.cos(turn) * spread, centre.y + Math.sin(turn) * spread * 0.35, centre.z + Math.sin(turn) * spread]);
    }
    wood.push(taperedTube(THREE, curveThrough(THREE, rows), strandSteps, roundSteps, 0.44 - strand * 0.05, 0.13));
  }
  // Roots, gripping the rock and hanging down its face.
  for (let root = 0; root < 7; root += 1) {
    const heading = root * 0.9 + random() * 0.4;
    const reach = 0.9 + random() * 1.0;
    wood.push(taperedTube(THREE, curveThrough(THREE, [
      [Math.cos(heading) * 0.3, 0.8, Math.sin(heading) * 0.3],
      [Math.cos(heading) * reach * 0.6, 0.3, Math.sin(heading) * reach * 0.6],
      [Math.cos(heading + 0.25) * reach, -0.3, Math.sin(heading + 0.25) * reach],
      [Math.cos(heading + 0.1) * reach * 1.12, -2.2, Math.sin(heading + 0.1) * reach * 1.12],
    ]), countFor(quality, 7, 6, 4), countFor(quality, 5, 5, 4), 0.24, 0.05));
  }
  const padCards = countFor(quality, 15, 12, 9);
  for (let limb = 0; limb < limbs; limb += 1) {
    const along = 0.36 + 0.62 * (limb / (limbs - 1));
    const start = spine.getPointAt(along);
    // Boughs fan to both sides and are all combed back by the wind.
    let side = 1;
    if (limb % 2 === 1) {
      side = -1;
    }
    const reach = 2.3 + random() * 1.9;
    const sideways = side * (0.35 + random() * 0.75) * reach * 0.62;
    const rise = 0.3 + random() * 1.5;
    const downwind = -reach * (0.55 + random() * 0.4);
    const end = [start.x + downwind, start.y + rise, start.z + sideways];
    const bough = curveThrough(THREE, [
      [start.x, start.y, start.z],
      [start.x + downwind * 0.18 + 0.25, start.y + rise * 0.75, start.z + sideways * 0.3],
      [start.x + downwind * 0.55, start.y + rise * 0.45, start.z + sideways * 0.75],
      end,
    ]);
    wood.push(taperedTube(THREE, bough, countFor(quality, 9, 7, 5), countFor(quality, 6, 5, 4), 0.2, 0.045));
    addLeafPad(THREE, random, cards, new THREE.Vector3(end[0], end[1] + 0.18, end[2]), 1.0 + random() * 0.5, padCards);
    // Twigs off each bough, most with a smaller pad, some bare.
    for (let twig = 0; twig < countFor(quality, 4, 4, 3); twig += 1) {
      const from = bough.getPointAt(0.4 + twig * 0.16);
      const lean = (random() - 0.5) * 2.0;
      const length = 0.9 + random() * 1.0;
      const tip = [from.x - length * (0.5 + random() * 0.6), from.y + 0.1 + random() * 0.8, from.z + lean];
      wood.push(taperedTube(THREE, curveThrough(THREE, [
        [from.x, from.y, from.z],
        [from.x - length * 0.25, from.y + 0.3, from.z + lean * 0.6],
        tip,
      ]), countFor(quality, 4, 4, 2), 3, 0.06, 0.012));
      if (twig < 3) {
        addLeafPad(THREE, random, cards, new THREE.Vector3(tip[0], tip[1] + 0.1, tip[2]), 0.6 + random() * 0.4, Math.round(padCards * 0.6));
      }
    }
  }
  const joinedWood = joinGeometries(THREE, wood);
  shadeByHeight(THREE, joinedWood, "#a08474", "#ecd2bc", -1, 4.5);
  return { crown: joinGeometries(THREE, cards), wood: joinedWood };
}

// The leaf cards' material: lit by the pad's own dome normals whichever side
// of a card is seen (a card turned away would otherwise go black).
function makeLeafMaterial(THREE, texture, sway, cacheName) {
  const material = makeCardMaterial(THREE, texture, sway, 0.012, cacheName);
  const earlier = material.onBeforeCompile;
  material.onBeforeCompile = function keepNormals(shader, renderer) {
    earlier.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal = normalize(vNormal);");
  };
  return material;
}

// The trees on the boulders, in three shapes, each at its place in `seats`,
// with dry grass round its foot.
function addTrees(THREE, context, mist, seats) {
  const { group, random, quality, kit, sway } = context;
  const leaves = kit.foliageCard(LEAF_COLOURS, 71);
  const crownMaterial = sinkInMist(makeLeafMaterial(THREE, leaves, sway, "bay-crown"), mist);
  const woodMaterial = sinkInMist(addSway(new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true }), sway, 0.004, "bay-wood"), mist);
  for (let shape = 0; shape < TREE_SHAPES.length; shape += 1) {
    const tree = makeWindTree(THREE, random, quality, TREE_SHAPES[shape].rows, TREE_SHAPES[shape].limbs);
    const items = [];
    for (let index = 0; index < BOULDERS.length; index += 1) {
      if (BOULDERS[index].tree === shape) {
        items.push({ x: seats[index].x, y: seats[index].y, z: seats[index].z, scale: BOULDERS[index].treeSize, rotation: (random() - 0.5) * 0.5, colour: shadeColour(THREE, 0.9 + random() * 0.2) });
      }
    }
    const crown = placeMany(THREE, group, tree.crown, crownMaterial, items);
    const wood = placeMany(THREE, group, tree.wood, woodMaterial, items);
    crown.castShadow = true;
    wood.castShadow = true;
    wood.receiveShadow = true;
  }
  const tuft = makeTuftGeometry(THREE, random, { bladeCount: 9, height: 1, width: 0.08, spread: 0.2, lean: 0.95, baseColour: "#a07c50", tipColour: "#ecd09a" });
  const tufts = [];
  for (const seat of seats) {
    for (let index = 0; index < countFor(quality, 9, 6, 3); index += 1) {
      const heading = random() * Math.PI * 2;
      const reach = 0.5 + random() * 0.7;
      tufts.push({ x: seat.x + Math.cos(heading) * reach, y: seat.y + 0.12, z: seat.z + Math.sin(heading) * reach, scale: 0.7 + random() * 0.5, rotation: random() * 6.3 });
    }
  }
  placeMany(THREE, group, tuft, makeGrassMaterial(THREE, sway, 0.06, "grass"), tufts);
}

/* ------------------------------------------------------------------ */
/* Far away                                                             */
/* ------------------------------------------------------------------ */

// The outline of a pointed arch as [x, y] pairs, from its left foot up to
// the tip and down to its right foot. `halfWidth` is at the widest, a little
// above the foot; `tipX` pushes the tip to one side.
function pointedOutline(halfWidth, height, footY, tipX) {
  const left = [];
  const right = [];
  const steps = 16;
  for (let step = 0; step <= steps; step += 1) {
    const along = step / steps;
    const across = halfWidth * (1 - Math.pow(along, 2.3)) * (0.86 + 0.14 * smoothStep(0, 0.3, along));
    const middle = tipX * along * along;
    const pointY = footY + (height - footY) * along;
    left.push([middle - across, pointY]);
    if (step < steps) {
      right.unshift([middle + across, pointY]);
    }
  }
  return left.concat(right);
}

// A flat piece of the spire: the `outline` cut out `depth` metres thick with
// soft edges, less the `holes` (more outlines), all of it one grey `shade`.
function spirePiece(THREE, outline, holes, depth, shade) {
  const shape = shapeThrough(THREE, outline);
  for (const hole of holes) {
    shape.holes.push(shapeThrough(THREE, hole));
  }
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.3, bevelSegments: 1, curveSegments: 1 });
  geometry.translate(0, 0, -depth / 2);
  const colours = new Float32Array(geometry.getAttribute("position").count * 3).fill(shade);
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  return geometry;
}

// A closed shape through [x, y] pairs.
function shapeThrough(THREE, outline) {
  const shape = new THREE.Shape();
  shape.moveTo(outline[0][0], outline[0][1]);
  for (const point of outline.slice(1)) {
    shape.lineTo(point[0], point[1]);
  }
  shape.closePath();
  return shape;
}

// The points of a circle as [x, y] pairs.
function circleOutline(centreX, centreY, radius, count) {
  const points = [];
  for (let index = 0; index < count; index += 1) {
    const angle = (index / count) * Math.PI * 2;
    points.push([centreX + Math.cos(angle) * radius, centreY + Math.sin(angle) * radius]);
  }
  return points;
}

// The Awoken spire far across the bay: tall pointed shells one inside
// another round a great ring window, and a low arcade running off to the
// left. Pale with distance, its foot lost in the mist.
function addSpire(THREE, context, mist) {
  const { group } = context;
  const parts = [];
  parts.push(spirePiece(THREE, pointedOutline(10, 38, -4, 1.6), [pointedOutline(7.4, 33, -3.4, 1.3)], 5, 1));
  const behind = spirePiece(THREE, pointedOutline(9, 34.5, -4, 1), [pointedOutline(7.2, 30.5, -3.4, 0.8)], 5, 0.8);
  behind.translate(-4.2, 0, -6.2);
  parts.push(behind);
  const inner = spirePiece(THREE, pointedOutline(6.4, 28, -4, 1), [circleOutline(0.3, 15.5, 3.5, 24), pointedOutline(1.3, 8.5, -3.4, 0)], 2.4, 0.66);
  inner.translate(0.3, 0, -0.8);
  parts.push(inner);
  for (const ring of [[3.9, 0.42, 0.95], [2.5, 0.2, 0.8]]) {
    const band = new THREE.TorusGeometry(ring[0], ring[1], 6, 32);
    band.translate(0.6, 15.5, 0.2);
    band.setAttribute("color", new THREE.BufferAttribute(new Float32Array(band.getAttribute("position").count * 3).fill(ring[2]), 3));
    parts.push(band);
  }
  const arcade = spirePiece(THREE, pointedOutline(11, 18, -4, 7), [pointedOutline(1.5, 8.6, -3.4, 0.3).map(shiftBy(-4.6)), pointedOutline(1.8, 12, -3.4, 0.4).map(shiftBy(0)), pointedOutline(1.8, 14, -3.4, 0.4).map(shiftBy(4.8))], 3, 0.9);
  arcade.translate(-17, 0, -2);
  parts.push(arcade);
  const metal = landmarkMaterial(THREE, context, { color: "#c0bfd4", roughness: 0.55, metalness: 0.1, vertexColors: true }, 0.6);
  sinkInMist(metal, { top: { value: 15 }, colour: mist.colour });
  const spire = new THREE.Mesh(joinGeometries(THREE, parts), metal);
  spire.position.set(-19, WATER_LEVEL, -145);
  spire.rotation.y = 0.3;
  group.add(spire);
  // The small teal lights round the window and down the seam.
  const lights = [];
  for (const point of circleOutline(0.6, 15.5, 3.2, 14).concat([[0.7, 10.6], [0.7, 21.2], [0.8, 23], [0.9, 24.8]])) {
    const light = new THREE.CircleGeometry(0.24, 6);
    light.translate(point[0], point[1], 0.75);
    lights.push(light);
  }
  const lit = new THREE.Mesh(joinGeometries(THREE, lights), new THREE.MeshBasicMaterial({ color: "#8fd8dc", fog: false }));
  lit.position.copy(spire.position);
  lit.rotation.copy(spire.rotation);
  group.add(lit);
}

// Returns a function that moves an [x, y] pair sideways, for Array.map.
function shiftBy(distance) {
  return function shift(point) {
    return [point[0] + distance, point[1]];
  };
}

// Far boulders with small trees on them, and the ridges fading out behind.
function addFarShore(THREE, context, mist) {
  const { group, settings, random, quality, textures, wetness, kit, hazeUniforms } = context;
  const haze = { value: settings.landmarkHaze };
  hazeUniforms.push({ uniform: haze, base: settings.landmarkHaze });
  const farStone = makeStoneMaterial(THREE, { map: textures.rock, mossMap: textures.moss, mossAmount: 0.3, mossStart: 0.7, scale: 0.05, strata: 0, wetBand: 0, colour: "#e6dcec", roughness: 0.95, isLow: true }, wetness);
  capFog(sinkInMist(farStone.material, { top: { value: 13 }, colour: mist.colour }), haze);
  const geometry = makeBoulderGeometry(THREE, BOULDER_FACES[1], 263, countFor(quality, 32, 26, 18), countFor(quality, 18, 14, 10));
  const top = rootSpot(geometry);
  // x, z, half width, height, turn, tree size (0 for none).
  const places = [[9, -128, 9, 11, 0.2, 1.3], [64, -120, 17, 23, -0.2, 1.8], [90, -132, 15, 17, 0.6, 1.6], [-70, -110, 15, 20, 0.3, 1.8], [-100, -128, 19, 27, -0.4, 2], [36, -140, 10, 8, 2.8, 0]];
  const boulders = [];
  const farTrees = [];
  for (const place of places) {
    boulders.push({ x: place[0], y: WATER_LEVEL - 0.5, z: place[1], sx: place[2], sy: place[3], sz: place[2] * 0.8, rotation: place[4] });
    if (place[5] > 0) {
      const cosine = Math.cos(place[4]);
      const sine = Math.sin(place[4]);
      const across = top.x * place[2];
      const deep = top.z * place[2] * 0.8;
      farTrees.push({ x: place[0] + across * cosine + deep * sine, y: WATER_LEVEL - 0.5 + top.y * place[3] - 0.35 * place[5], z: place[1] + deep * cosine - across * sine, scale: place[5], rotation: (random() - 0.5) * 0.6 });
    }
  }
  placeMany(THREE, group, geometry, farStone.material, boulders);
  const tree = makeWindTree(THREE, random, "low", TREE_SHAPES[0].rows, 7);
  const farLeaves = capFog(makeLeafMaterial(THREE, kit.foliageCard(LEAF_COLOURS, 72), context.sway, "bay-far-crown"), haze);
  const farWood = capFog(new THREE.MeshLambertMaterial({ color: "#8f7f88", vertexColors: true }), haze);
  placeMany(THREE, group, tree.crown, farLeaves, farTrees);
  placeMany(THREE, group, tree.wood, farWood, farTrees);
  addRidges(THREE, context, "#7d7fa0", [
    { x: 40, y: -4, z: -170, width: 520, baseHeight: 4, amplitude: 44, treeLine: 0.7, haze: 0.8 },
    { x: -30, y: -4, z: -230, width: 680, baseHeight: 12, amplitude: 76, treeLine: 0.5, haze: 0.9 },
  ]);
}

/* ------------------------------------------------------------------ */
/* Mist                                                                 */
/* ------------------------------------------------------------------ */

// Banks of mist: upright sheets one behind another across the lake, thick
// at the water and frayed on top, drifting at their own pace. Returns the
// list the animation moves.
function addMistBanks(THREE, context, mist) {
  const { group, kit, settings, quality } = context;
  const rows = [
    { z: -26, height: 2.2, opacity: 0.5, speed: 0.5 },
    { z: -37.5, height: 4.4, opacity: 0.95, speed: -0.35 },
    { z: -50, height: 7, opacity: 1.5, speed: 0.4 },
    { z: -82, height: 12, opacity: 1.6, speed: -0.25 },
    { z: -106, height: 17, opacity: 1.7, speed: 0.2 },
  ];
  const texture = kit.mist(settings.seed + 2);
  const banks = [];
  for (let index = 0; index < rows.length; index += 1) {
    // Low quality does without the nearest and the farthest: they cover
    // much of the screen, and the ones between do most of the hiding.
    if (quality === "low" && (index === 0 || index === rows.length - 1)) {
      continue;
    }
    const row = rows[index];
    const width = -row.z * 3.4 + 40;
    const geometry = new THREE.PlaneGeometry(width, row.height, 32, 6);
    const position = geometry.getAttribute("position");
    const uv = geometry.getAttribute("uv");
    const colours = new Float32Array(position.count * 4);
    for (let corner = 0; corner < position.count; corner += 1) {
      const up = position.getY(corner) / row.height + 0.5;
      const across = position.getX(corner);
      const crest = 0.62 + 0.38 * fractalNoise(across * 0.07 + 30, index * 5 + 3, settings.seed + 31, 2) * 1.6;
      const fade = Math.max(0, 1 - up / crest);
      colours[corner * 4] = 1;
      colours[corner * 4 + 1] = 1;
      colours[corner * 4 + 2] = 1;
      colours[corner * 4 + 3] = smoothStep(0, 0.95, fade);
      uv.setXY(corner, across / (row.height * 6) + index * 0.37, up * 0.5);
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colours, 4));
    const map = texture.clone();
    const material = new THREE.MeshBasicMaterial({ map, transparent: true, opacity: row.opacity, depthWrite: false, fog: false, vertexColors: true, side: THREE.DoubleSide });
    material.color = mist.colour.value;
    const bank = new THREE.Mesh(geometry, material);
    bank.position.set(0, WATER_LEVEL + row.height / 2 - 0.1, row.z);
    // Far ones first, so the near ones lie over them.
    bank.renderOrder = 3 + (rows.length - index) * 0.1;
    group.add(bank);
    banks.push({ map, speed: row.speed });
  }
  // A thin floor of mist lying on the far water, so the banks have no foot.
  const depth = 120;
  const floor = new THREE.PlaneGeometry(420, depth, 1, 6);
  const along = floor.getAttribute("position");
  const floorColours = new Float32Array(along.count * 4).fill(1);
  for (let corner = 0; corner < along.count; corner += 1) {
    floorColours[corner * 4 + 3] = smoothStep(0, 0.35, along.getY(corner) / depth + 0.5);
  }
  floor.setAttribute("color", new THREE.BufferAttribute(floorColours, 4));
  floor.rotateX(-Math.PI / 2);
  const floorMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, fog: false, vertexColors: true });
  floorMaterial.color = mist.colour.value;
  const floorMesh = new THREE.Mesh(floor, floorMaterial);
  floorMesh.position.set(0, WATER_LEVEL + 0.12, -24 - depth / 2);
  floorMesh.renderOrder = 2.5;
  group.add(floorMesh);
  return banks;
}

/* ------------------------------------------------------------------ */
/* The bank                                                             */
/* ------------------------------------------------------------------ */

// Mud bars: long low backs of wet clay and broken stone lying in the water
// beyond the play lane and to the sides.
function addMudBars(THREE, context) {
  const { group, random, quality, settings, textures, wetness } = context;
  const clay = makeStoneMaterial(THREE, { map: textures.rock, mossMap: textures.moss, mossAmount: 0, mossStart: 0.9, scale: 0.5, strata: 0, wetBand: 1, colour: "#ffffff", roughness: 0.62, isLow: quality === "low" }, wetness);
  const lump = makeBoulderGeometry(THREE, BOULDER_FACES[1], settings.seed + 21, countFor(quality, 12, 10, 7), countFor(quality, 7, 6, 5));
  const items = [];
  const bars = [[-9, -19.5, 7, 1.1], [9.5, -21, 8, 1.2], [-1, -26, 9, 1.3], [-19, -15, 6, 1.4], [20, -16, 7, 1.4], [-30, -24, 9, 1.6], [31, -26, 9, 1.6], [14, -31, 8, 1.2], [-13, -10, 3, 0.8], [14, -10, 3.4, 0.8]];
  for (const bar of bars) {
    const pieces = countFor(quality, 26, 18, 9);
    for (let piece = 0; piece < pieces; piece += 1) {
      const along = (random() * 2 - 1) * bar[2];
      const taper = 1 - Math.abs(along) / bar[2];
      const pointX = bar[0] + along;
      const pointZ = bar[1] + (random() - 0.5) * bar[3] * 2 + along * 0.06;
      if (isInPlayLane(pointX, pointZ)) {
        continue;
      }
      const size = 0.22 + random() * random() * 1.1 * (0.3 + taper);
      items.push({ x: pointX, y: WATER_LEVEL - size * 0.3, z: pointZ, sx: size * (1.3 + random() * 1.2), sy: size * (0.6 + random() * 0.7), sz: size * (0.8 + random() * 0.6), rotation: random() * 6.3, tiltX: (random() - 0.5) * 0.5, tiltZ: (random() - 0.5) * 0.5 });
    }
  }
  const mesh = placeMany(THREE, group, lump, clay.material, items);
  mesh.receiveShadow = true;
}

// Paints the cracks of drying clay: a wrapped scatter of points, and dark
// lines where two of them are equally near. Returns a canvas texture with
// clear plates and dark cracks.
function paintCracks(THREE, random, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  const cells = 9;
  const points = [];
  for (let cell = 0; cell < cells * cells; cell += 1) {
    points.push([(cell % cells) + 0.12 + random() * 0.76, Math.floor(cell / cells) + 0.12 + random() * 0.76]);
  }
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      // Bent a little, so the plates have crooked sides.
      const bendX = 0.1 * Math.sin((row / size) * Math.PI * 14) + 0.05 * Math.sin((column / size) * Math.PI * 34);
      const bendY = 0.1 * Math.sin((column / size) * Math.PI * 12) + 0.05 * Math.sin((row / size) * Math.PI * 30);
      const across = (column / size) * cells + bendX;
      const down = (row / size) * cells + bendY;
      const homeX = Math.floor(across);
      const homeY = Math.floor(down);
      let nearest = 9;
      let second = 9;
      for (let stepY = -1; stepY <= 1; stepY += 1) {
        for (let stepX = -1; stepX <= 1; stepX += 1) {
          const cellX = homeX + stepX;
          const cellY = homeY + stepY;
          const wrappedX = (cellX + cells) % cells;
          const wrappedY = (cellY + cells) % cells;
          const point = points[wrappedY * cells + wrappedX];
          const distance = Math.hypot(point[0] - wrappedX + cellX - across, point[1] - wrappedY + cellY - down);
          if (distance < nearest) {
            second = nearest;
            nearest = distance;
          } else if (distance < second) {
            second = distance;
          }
        }
      }
      const gap = second - nearest;
      const crack = 1 - smoothStep(0.025, 0.085, gap);
      const lip = (1 - smoothStep(0.08, 0.2, gap)) * (1 - crack);
      const index = (row * size + column) * 4;
      // Dark in the crack, pale and faint on the curled lip beside it.
      image.data[index] = 44 + 170 * lip;
      image.data[index + 1] = 34 + 140 * lip;
      image.data[index + 2] = 36 + 132 * lip;
      image.data[index + 3] = Math.round(255 * Math.max(crack * 0.86, lip * 0.34));
    }
  }
  pen.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

// The cracked clay: a skin laid just over the bank, clear but for the
// cracks, fading out toward the wet sand and in patches.
function addCrackedClay(THREE, context) {
  const { group, random, quality, settings, terrain } = context;
  const columns = countFor(quality, 90, 60, 40);
  const rows = countFor(quality, 26, 18, 12);
  const geometry = new THREE.PlaneGeometry(1, 1, columns, rows);
  const position = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  const normal = geometry.getAttribute("normal");
  const colours = new Float32Array(position.count * 4);
  for (let index = 0; index < position.count; index += 1) {
    const pointX = position.getX(index) * 34;
    const pointZ = -3.2 + position.getY(index) * -7;
    const distance = terrain.shoreDistance(pointX, pointZ);
    position.setXYZ(index, pointX, terrain.heightAt(pointX, pointZ) + 0.012, pointZ);
    normal.setXYZ(index, 0, 1, 0);
    uv.setXY(index, pointX * 0.42, pointZ * 0.42);
    const patches = smoothStep(0.34, 0.56, fractalNoise(pointX * 0.5 + 9, pointZ * 0.5 + 9, settings.seed + 14, 2));
    colours[index * 4] = 1;
    colours[index * 4 + 1] = 1;
    colours[index * 4 + 2] = 1;
    colours[index * 4 + 3] = smoothStep(0.25, 0.9, distance) * (0.35 + 0.65 * patches);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 4));
  const material = new THREE.MeshLambertMaterial({ map: paintCracks(THREE, random, countFor(quality, 512, 384, 256)), transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide });
  const skin = new THREE.Mesh(geometry, material);
  skin.receiveShadow = true;
  skin.renderOrder = 1;
  group.add(skin);
}

// Puddles on the bank: flat pools with wandering edges, showing the sky
// more the flatter they are seen. All in one mesh. `mist` lends its colour,
// so they dull with the weather.
function addPuddles(THREE, context, mist) {
  const { group, random, terrain, kit, settings } = context;
  const spots = [[-2.3, -2.1, 0.5], [2.6, -2.35, 0.55], [0.85, -2.85, 0.24], [4.6, -2.2, 0.55], [-4.6, -2.5, 0.6], [-0.9, -2.95, 0.2], [-7, -2.4, 0.9], [7.2, -2.3, 0.9]];
  const parts = [];
  const pointCount = 26;
  for (const spot of spots) {
    const positions = [0, 0, 0];
    const colours = [1, 1, 1];
    const indices = [];
    const phase = random() * 6.3;
    for (let ring = 1; ring <= 2; ring += 1) {
      for (let point = 0; point < pointCount; point += 1) {
        const angle = (point / pointCount) * Math.PI * 2;
        const wobble = 1 + 0.2 * Math.sin(angle * 2 + phase) + 0.14 * Math.sin(angle * 3 - phase * 2) + 0.07 * Math.sin(angle * 7 + phase);
        const reach = spot[2] * wobble * (0.72 + 0.4 * (ring - 1));
        const rim = 2 - ring;
        positions.push(Math.cos(angle) * reach * 1.5, 0, Math.sin(angle) * reach * 0.62);
        colours.push(rim, rim, rim);
        const next = (point + 1) % pointCount;
        const inner = 1 + (ring - 1) * pointCount;
        if (ring === 1) {
          indices.push(0, 1 + next, 1 + point);
        } else {
          indices.push(inner - pointCount + point, inner - pointCount + next, inner + point, inner - pointCount + next, inner + next, inner + point);
        }
      }
    }
    const pool = new THREE.BufferGeometry();
    pool.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
    pool.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
    pool.setIndex(indices);
    pool.computeVertexNormals();
    pool.translate(spot[0], terrain.heightAt(spot[0], spot[1]) + 0.02, spot[1]);
    parts.push(pool);
    terrain.darkenAround(spot[0], spot[1], spot[2] * 1.7, 0.45);
  }
  const material = new THREE.ShaderMaterial({
    uniforms: { skyColour: mist.colour, mudColour: { value: new THREE.Color("#33272b") }, cloudMap: { value: kit.mist(settings.seed + 2) } },
    vertexShader: [
      "attribute vec3 color;",
      "varying float rim;",
      "varying vec3 poolPoint;",
      "void main() {",
      "  rim = color.r;",
      "  poolPoint = (modelMatrix * vec4(position, 1.0)).xyz;",
      "  gl_Position = projectionMatrix * viewMatrix * vec4(poolPoint, 1.0);",
      "}",
    ].join("\n"),
    fragmentShader: [
      "uniform vec3 skyColour;",
      "uniform vec3 mudColour;",
      "uniform sampler2D cloudMap;",
      "varying float rim;",
      "varying vec3 poolPoint;",
      "void main() {",
      "  // How deep it is here: the rim is bitten into by noise, as mud would be.",
      "  float ragged = texture2D(cloudMap, poolPoint.xz * vec2(0.9, 1.6)).a - 0.5;",
      "  float depth = rim + ragged * 0.55 * (1.0 - rim);",
      "  vec3 view = normalize(cameraPosition - poolPoint);",
      "  // Where the mirrored view meets the clouds, so they slide as you move.",
      "  vec2 cloudPoint = poolPoint.xz * vec2(0.16, 0.4) - view.xz / max(view.y, 0.1) * 0.16;",
      "  float cloud = smoothstep(0.35, 0.8, texture2D(cloudMap, cloudPoint, -1.0).a);",
      "  float mirror = 0.1 + 0.9 * pow(1.0 - view.y, 1.7);",
      "  vec3 colour = mix(mudColour, skyColour * (0.38 + 0.8 * cloud), mirror);",
      "  // Shallow, muddy water toward the rim, and wet clay just past it.",
      "  colour = mix(mudColour * 0.8, colour, smoothstep(0.24, 0.42, depth));",
      "  gl_FragColor = vec4(colour, smoothstep(0.14, 0.26, depth) * 0.92);",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
    transparent: true,
    depthWrite: false,
  });
  const pools = new THREE.Mesh(joinGeometries(THREE, parts), material);
  pools.renderOrder = 1.5;
  group.add(pools);
}

/* ------------------------------------------------------------------ */
/* Motes on the air                                                     */
/* ------------------------------------------------------------------ */

// Small dark motes drifting up out of the bay, turning as they go: one set
// of points moved in the vertex shader. Returns the time uniform.
function addMotes(THREE, context) {
  const { group, random, quality } = context;
  const count = countFor(quality, 80, 54, 34);
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  for (let index = 0; index < count; index += 1) {
    const depth = 7 + random() * 34;
    positions[index * 3] = (random() * 2 - 1) * depth * 1.1;
    positions[index * 3 + 1] = random() * 16;
    positions[index * 3 + 2] = -depth;
    phases[index] = random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("phase", new THREE.BufferAttribute(phases, 1));
  const time = { value: 0 };
  const material = new THREE.ShaderMaterial({
    uniforms: { time },
    vertexShader: [
      "attribute float phase;",
      "uniform float time;",
      "varying float turn;",
      "varying float strength;",
      "void main() {",
      "  vec3 point = position;",
      "  float height = mod(point.y + time * (0.16 + 0.22 * phase), 16.0);",
      "  point.y = height;",
      "  point.x += sin(time * 0.3 + phase * 40.0) * 0.7;",
      "  turn = phase * 6.28 + time * (phase - 0.5) * 1.6;",
      "  strength = smoothstep(0.0, 1.5, height) * (1.0 - smoothstep(12.0, 16.0, height));",
      "  vec4 viewPoint = modelViewMatrix * vec4(point, 1.0);",
      "  gl_Position = projectionMatrix * viewPoint;",
      "  gl_PointSize = clamp((60.0 + 70.0 * phase) / -viewPoint.z, 2.0, 12.0);",
      "}",
    ].join("\n"),
    fragmentShader: [
      "varying float turn;",
      "varying float strength;",
      "void main() {",
      "  vec2 spot = gl_PointCoord - 0.5;",
      "  spot = vec2(spot.x * cos(turn) - spot.y * sin(turn), spot.x * sin(turn) + spot.y * cos(turn));",
      "  float shape = length(spot * vec2(3.4, 1.0));",
      "  gl_FragColor = vec4(0.07, 0.03, 0.05, (1.0 - smoothstep(0.32, 0.5, shape)) * strength * 0.85);",
      "}",
    ].join("\n"),
    transparent: true,
    depthWrite: false,
  });
  const motes = new THREE.Points(geometry, material);
  motes.renderOrder = 6;
  motes.frustumCulled = false;
  group.add(motes);
  return time;
}

/* ------------------------------------------------------------------ */
/* The builder                                                          */
/* ------------------------------------------------------------------ */

// Builds the whole bay (see scene-parts.js for `context`).
export function build(THREE, context) {
  const { quality, extras, sky } = context;
  // The mist's height, and its colour: the haze the sky works out for the
  // weather, a little brighter, so it seems to glow and dulls with the sky.
  const mist = { top: { value: 6 }, colour: { value: new THREE.Color() } };
  const white = new THREE.Color("#ffffff");
  // Takes the mist's colour from the sky's haze.
  function tintMist(cloudiness) {
    mist.colour.value.copy(sky.uniforms.hazeColour.value).lerp(white, 0.3 * (1 - 0.7 * cloudiness));
  }
  tintMist(0);
  const seats = addBoulders(THREE, context, mist);
  addTrees(THREE, context, mist, seats);
  addFarShore(THREE, context, mist);
  addSpire(THREE, context, mist);
  const banks = addMistBanks(THREE, context, mist);
  addMudBars(THREE, context);
  addRocks(THREE, context, { water: 5, shore: countFor(quality, 16, 10, 7), bank: 4, isBankClear: true, pebbles: countFor(quality, 30, 22, 12) });
  addCrackedClay(THREE, context);
  addPuddles(THREE, context, mist);
  const moteTime = addMotes(THREE, context);

  // Drifts the mist banks and lifts the motes.
  extras.animate = function animate(clock) {
    moteTime.value = clock;
    for (const bank of banks) {
      bank.map.offset.x = clock * 0.006 * bank.speed;
    }
  };
  // Wet weather lets the mist climb the boulders.
  extras.setWeather = function setWeather(weather) {
    mist.top.value = 6 + 2.5 * weather.cloudiness;
    tintMist(weather.cloudiness);
  };
}
