// Fishing: the Miasma, in Savathûn's Throne World, modelled by eye on the
// game's own fishing pond there (its settings are in throne-world-look.js).
//
// A dim, foggy lake. One long cliff of pale bedded limestone runs away from the
// left into the mist, hollow above the water, with a black-green thicket along
// its top and moss hanging from its lip. At the right there is no shore to be
// seen, only ghost trees on a low bank under a white-green glow in the cloud.
// Lily pads lie thick at the right and scum drifts at the left. The player
// stands on the plank raft of fishing-set.js.

import { WATER_LEVEL, fractalNoise, makeStoneMaterial, smoothStep } from "../scene-terrain.js";
import { addMist, countFor } from "../scene-parts.js";
import { joinGeometries, makeCardMaterial, makeGrassMaterial, makeHangingCards, makeReedGeometry, placeMany } from "../scene-plants.js";
import { seededRandom } from "../fish-models.js";
import { addFishingSet } from "./fishing-set.js";
import {
  brokenShelf, layeredWall, lilyMat, metalSheets, paintFarBank, paintGhostTrees, paintGreyPlanks, paintLimestone, paintMistBank, paintMurk,
  paintScales, paintScum, paintSheetMetal, paintStreaks, paintThicket, paintWaterLight, paintedTexture, raftBoards, raftFittings,
} from "./throne-world-parts.js";

const FULL_TURN = Math.PI * 2;
// The foot of the long cliff from the left edge into the mist: x, z and how
// high its rock stands there.
const CLIFF_PATH = [[-40, -10, 9.5], [-30, -24, 9.6], [-24.5, -36, 9.4], [-15, -48, 9], [-6, -56, 8.2], [0, -63, 5.2], [4, -68, 2], [7, -73, 0.3]];
// Metres one tile of the painted stone covers.
const STONE_TILE = 7;
// The skyline of the thicket on top of it: x, z and height.
const SKYLINE = [[-36, -18, 14.4], [-26.4, -26, 13.2], [-26.8, -31, 14], [-25.2, -35, 14], [-23.9, -39, 13.8], [-23, -41, 12.4], [-22, -42.5, 11.8], [-20, -45, 13.8], [-16.2, -49, 13], [-10, -55, 12.8], [-8.2, -57, 11.6], [-4, -60, 11.8], [0.5, -63, 10], [3.5, -65, 6.4], [6, -67, 2.2]];
// Where the ring's floats lie here: x and z, from the left round to the right.
const FLOATS = [[-7.6, -8.6], [-6, -12.7], [-3.7, -16.4], [-0.3, -18.2], [3.5, -17], [6, -12.8], [8.9, -8.9], [10.5, -13.5]];
const FLOAT_SIZE = 0.56;

// Thins the fog on one material to `share` of what it is elsewhere: the real
// cliff stays nearly black a long way into the mist.
function thinFog(material, share) {
  const earlier = material.onBeforeCompile;
  let earlierKey = "plain";
  if (Object.prototype.hasOwnProperty.call(material, "customProgramCacheKey")) {
    earlierKey = material.customProgramCacheKey();
  }
  material.onBeforeCompile = function addThinFog(shader, renderer) {
    earlier.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace("#include <fog_fragment>", [
      "#ifdef USE_FOG",
      "  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, (1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth)) * " + share.toFixed(2) + ");",
      "#endif",
    ].join("\n"));
  };
  material.customProgramCacheKey = function cacheKey() {
    return "miasma-thin-fog-" + share + earlierKey;
  };
}

/* ------------------------------------------------------------------ */
/* The cliff                                                            */
/* ------------------------------------------------------------------ */

// Adds the cliff, the pale tongue that hangs out of it at the left and the
// ledges at the waterline. Returns the pale stone, which darkens in the rain.
function addCliff(THREE, context) {
  const { group, quality, wetness, textures } = context;
  const size = countFor(quality, 1024, 1024, 512);
  // The stone's picture, its beds running down to the right by `slope`.
  function stoneMap(slope) {
    const picture = paintedTexture(THREE, size, size, function paint(brush, width, height) {
      paintLimestone(brush, width, height, slope);
    });
    picture.wrapS = THREE.RepeatWrapping;
    picture.wrapT = THREE.RepeatWrapping;
    return picture;
  }
  const cliffMap = stoneMap(0.1);
  const stone = makeStoneMaterial(THREE, { map: cliffMap, mossMap: textures.moss, mossAmount: 0.8, mossStart: 0.86, scale: 1 / STONE_TILE, strata: 0, wetBand: 1, colour: "#ffffff", roughness: 0.92, isLow: quality === "low" }, wetness);
  // Nothing else knows this picture, so it goes when the stone does.
  stone.material.addEventListener("dispose", function freeMap() {
    cliffMap.dispose();
  });
  stone.material.vertexColors = true;
  stone.material.color.setRGB(0.21, 0.22, 0.17);
  thinFog(stone.material, 0.42);
  const wall = new THREE.Mesh(layeredWall(THREE, { path: CLIFF_PATH, seed: 71 }, countFor(quality, 160, 120, 80), countFor(quality, 32, 26, 20)), stone.material);
  wall.receiveShadow = true;
  group.add(wall);

  // The pale stone's picture is laid on from the lake, so that its beds keep
  // running down to the right over every step and hollow. Its light is painted in:
  // the glow is behind it, so what falls on this side is soft and even.
  const paleStone = new THREE.MeshBasicMaterial({ map: stoneMap(0.25), vertexColors: true });
  paleStone.color.setRGB(0.42, 0.44, 0.37);
  thinFog(paleStone, 0.6);
  const rocks = [
    // The nose, thick at the left edge, running down to a blunt broken end.
    brokenShelf(THREE, {
      seed: 877, z: -26, depth: 3.4, dip: 0.27, bed: 0.62, steps: 2.6, shade: 1,
      top: [[-36, 11], [-24.8, 8.8], [-21.1, 7.8], [-17.5, 6.7], [-15.6, 6], [-13.8, 5.4], [-12.3, 5]],
      foot: [[-36, 3.6], [-24, 4.1], [-17.7, 3.6], [-14.5, 3], [-12.3, 2.9]],
    }, [countFor(quality, 150, 100, 70), countFor(quality, 58, 40, 28)]),
    // The ledge at the waterline under it, with a long low tail.
    brokenShelf(THREE, {
      seed: 827, z: -23.6, depth: 2.6, dip: 0.12, bed: 0.45, steps: 0.8, shade: 1.5,
      top: [[-34, 2], [-23.5, 1.9], [-20.8, 2], [-19.1, 1.4], [-17.7, 0.9], [-15, 0.6], [-11.6, 0.2]],
      foot: [[-34, -0.9], [-11.6, -0.9]],
    }, [countFor(quality, 100, 70, 46), countFor(quality, 28, 20, 14)]),
    // A low one far down the cliff, nearly lost in the mist.
    brokenShelf(THREE, {
      seed: 853, z: -47, depth: 2, dip: 0.05, bed: 0.6, steps: 1.5, shade: 0.75,
      top: [[-21, 0.5], [-16, 1.7], [-12, 1.5], [-9, 1.9], [-3, 0.2]],
      foot: [[-21, -0.9], [-3, -0.9]],
    }, [countFor(quality, 60, 40, 24), 16]),
  ];
  const ledges = new THREE.Mesh(joinGeometries(THREE, rocks), paleStone);
    group.add(ledges);
  return paleStone;
}

/* ------------------------------------------------------------------ */
/* What grows on it                                                     */
/* ------------------------------------------------------------------ */

// The black-green thicket along the cliff's top, in layers one behind another,
// and moss hanging from the lip under it. Returns the thicket's material.
function addThicket(THREE, context, random) {
  const { group, quality, kit, sway } = context;
  // Metres along the skyline of each of its points.
  const alongs = [0];
  for (let index = 1; index < SKYLINE.length; index += 1) {
    alongs.push(alongs[index - 1] + Math.hypot(SKYLINE[index][0] - SKYLINE[index - 1][0], SKYLINE[index][1] - SKYLINE[index - 1][1]));
  }
  const length = alongs[alongs.length - 1];
  const tall = 17;
  // The skyline let down by `drop` metres.
  function outline(drop) {
    return SKYLINE.map(function toPoint(place, index) {
      return [alongs[index], place[2] - drop];
    });
  }
  const last = alongs.length - 1;
  // The foot of the nearer layers: over the nose at the left, not across it.
  const overRock = [[0, 9.6], [alongs[1], 9.4], [alongs[2], 9.8], [alongs[3], 9.4], [alongs[4], 8.4], [alongs[5], 8], [alongs[7], 4.4], [alongs[9], 3.6], [alongs[12], 2.6], [alongs[last], 0.4]];
  const rows = [
    // At the back, with the crowns that stand out of it.
    { seed: 311, top: outline(0), foot: outline(8), crowns: [[alongs[3] + 1, 0.6], [alongs[7] + 1.5, 1.3], [alongs[10] - 0.6, 1.5]], inks: ["#1b1e10", "#1f2312", "#252914"] },
    { seed: 317, top: outline(1.9), foot: overRock, crowns: [], inks: ["#1a1d0f", "#242814", "#2b3016", "#31361a"] },
    // At the front, spilling over the edge of the rock.
    { seed: 331, top: outline(3.9), foot: overRock, crowns: [], inks: ["#1b1e10", "#262b15", "#2e3318", "#363b1c"] },
  ];
  const picture = paintedTexture(THREE, countFor(quality, 2048, 2048, 1024), countFor(quality, 1536, 1024, 768), function paint(brush, width, height) {
    paintThicket(brush, width, height, rows, { length, height: tall });
  });
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let layer = 0; layer < rows.length; layer += 1) {
    for (let index = 0; index < SKYLINE.length; index += 1) {
      const place = SKYLINE[index];
      // Each layer stands nearer to the lake than the one before it.
      const nearer = 1 - layer * 0.125;
      for (const end of [0, 1]) {
        // Drawn in from the player's eye, so it keeps its place in the view.
        const height = 1.7 + (WATER_LEVEL + end * tall - 1.7) * nearer;
        positions.push(place[0] * nearer, height, place[1] * nearer);
        uvs.push(alongs[index] / length, 1 - (layer + 1 - end) / rows.length);
      }
      if (index > 0) {
        const first = (layer * SKYLINE.length + index) * 2;
        indices.push(first - 2, first, first - 1, first - 1, first, first + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({ map: picture, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  // A little red put back, which the picture's contrast takes out of so dark a green.
  material.color.setRGB(1.6, 1.25, 1.5);
  thinFog(material, 0.3);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 1;
  group.add(mesh);

  // Moss under the nose and from the lip of the cliff.
  const mossPoints = [];
  const mossCount = countFor(quality, 90, 60, 36);
  for (let index = 0; index < mossCount; index += 1) {
    const share = random();
    mossPoints.push(new THREE.Vector3(-26 + share * 11, 4 - share * 0.7, -24.6 - random() * 2.5));
  }
  const mossMaterial = makeCardMaterial(THREE, kit.hangingMoss("#4c5030", 43), sway, 0.006, "miasma-moss");
  mossMaterial.vertexColors = false;
  group.add(new THREE.Mesh(makeHangingCards(THREE, mossPoints, 1.3, 0.8, random), mossMaterial));
  return material;
}

/* ------------------------------------------------------------------ */
/* What stands in the mist                                              */
/* ------------------------------------------------------------------ */

// The ghost trees on their low bank, the mist round their feet and before the
// cliff, and the streaks of far sunset light at the upper left. Returns what
// the weather dims.
function addFarShore(THREE, context, random) {
  const { group } = context;
  // A small picture on purpose: stretched out, its trees blur into the mist.
  const trees = paintedTexture(THREE, 256, 128, paintGhostTrees);
  // Each tree: x, z, height, which of the four, width over height.
  const layers = [
    { colour: "#728a52", opacity: 0.4, list: [[39, -112, 34, 0, 1.0], [14, -114, 20, 2, 0.7], [90, -110, 26, 0, 1.2]] },
    { colour: "#626b44", opacity: 0.23, list: [[25, -96, 19, 2, 0.75], [70, -92, 23, 1, 1.2], [56, -100, 17, 3, 1.1]] },
  ];
  const ghosts = [];
  for (const layer of layers) {
    const cards = [];
    for (const tree of layer.list) {
      const height = tree[2];
      const card = new THREE.PlaneGeometry(height * tree[4], height);
      const uv = card.getAttribute("uv");
      for (let corner = 0; corner < 4; corner += 1) {
        uv.setX(corner, (tree[3] + uv.getX(corner)) / 4);
      }
      card.translate(tree[0], height / 2 - 0.6, tree[1]);
      cards.push(card);
    }
    const material = new THREE.MeshBasicMaterial({ map: trees, color: layer.colour, transparent: true, opacity: layer.opacity, depthWrite: false, fog: false });
    const mesh = new THREE.Mesh(joinGeometries(THREE, cards), material);
    mesh.renderOrder = 1;
    group.add(mesh);
    ghosts.push({ material, colour: material.color.clone() });
  }

  // The low brown bank they stand on, before their feet.
  const shoreMaterial = new THREE.MeshBasicMaterial({ map: paintedTexture(THREE, 512, 128, paintFarBank), color: "#6a6841", transparent: true, depthWrite: false, fog: false });
  const shore = new THREE.Mesh(new THREE.PlaneGeometry(128, 12), shoreMaterial);
  shore.position.set(52, 3.4, -86);
  shore.renderOrder = 1.5;
  group.add(shore);
  ghosts.push({ material: shoreMaterial, colour: shoreMaterial.color.clone() });

  // Standing mist: x, height of its middle, z, width, height, colour, opacity.
  const bank = paintedTexture(THREE, 512, 256, paintMistBank);
  const banks = [];
  for (const mist of [
    [46, 5, -104, 190, 26, "#7a7a52", 0.6], [40, 1.6, -82, 130, 11, "#74714c", 0.7], [9, 2.8, -54, 58, 17, "#737048", 0.95], [-3, 1.2, -47, 34, 8, "#4d4c30", 0.6], [-6, 1.4, -40, 30, 7, "#43492d", 0.5], [34, 0.6, -56, 90, 9, "#6c6843", 0.8], [30, -0.4, -90, 260, 13, "#706d48", 1],
  ]) {
    const material = new THREE.MeshBasicMaterial({ map: bank, color: mist[5], transparent: true, opacity: mist[6], depthWrite: false, fog: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(mist[3], mist[4]), material);
    mesh.position.set(mist[0], mist[1], mist[2]);
    mesh.renderOrder = 2;
    group.add(mesh);
    banks.push({ mesh, x: mist[0], colour: material.color.clone(), opacity: mist[6], phase: random() * FULL_TURN });
  }

  // The glow in the cloud with darker murk drifting before it.
  const murk = new THREE.MeshBasicMaterial({ map: paintedTexture(THREE, 384, 192, paintMurk), transparent: true, depthWrite: false, fog: false });
  const murkMesh = new THREE.Mesh(new THREE.PlaneGeometry(1120, 480), murk);
  murkMesh.position.set(0, 168, -400);
  group.add(murkMesh);

  const streaks = new THREE.MeshBasicMaterial({ map: paintedTexture(THREE, 192, 128, paintStreaks), color: "#b85c34", transparent: true, opacity: 0.38, depthWrite: false, fog: false });
  const streakCards = [];
  // Each streak: x, height, width, length, lean and which of the three it is.
  for (const streak of [[-166, 84, 24, 66, 0.62, 0], [-137, 82, 17, 74, 0.44, 1], [-121, 78, 13, 56, 0.2, 2]]) {
    const card = new THREE.PlaneGeometry(streak[2], streak[3]);
    const uv = card.getAttribute("uv");
    for (let corner = 0; corner < 4; corner += 1) {
      uv.setX(corner, (streak[5] + uv.getX(corner)) / 3);
    }
    card.rotateZ(streak[4]);
    card.translate(streak[0], streak[1], -190);
    streakCards.push(card);
  }
  const streakMesh = new THREE.Mesh(joinGeometries(THREE, streakCards), streaks);
  streakMesh.renderOrder = 1;
  group.add(streakMesh);
  return { banks, streaks, murk, ghosts };
}

/* ------------------------------------------------------------------ */
/* On the water                                                         */
/* ------------------------------------------------------------------ */

// Lily pads: thick at the right and beyond the ring of floats, thin elsewhere,
// none where the bobber lands. Then the scum at the left and the grass blades
// by the raft.
function addWaterPlants(THREE, context, random) {
  const { group, quality, sway } = context;
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const shapes = [];
  for (let shape = 0; shape < 2; shape += 1) {
    shapes.push({ geometry: lilyMat(THREE, random, countFor(quality, 11, 10, 8), countFor(quality, 6, 6, 5)), mats: [] });
  }
  const wanted = countFor(quality, 390, 220, 110);
  let placed = 0;
  for (let tries = 0; tries < 12000 && placed < wanted; tries += 1) {
    const z = -7.2 - Math.pow(random(), 1.5) * 34;
    const x = -24 + random() * 58;
    // The bobber's water, and the raft's own arms.
    const isClear = x > -5.6 && x < 4.2 - (z + 8) * 0.22 && z > -19;
    const isRaft = z > -8.3 && Math.abs(x) < 6.4 + (z + 8.3) * 0.6;
    if (isClear || isRaft) {
      continue;
    }
    // A dense bed at the right, thinning far out; a few elsewhere.
    let share = 0.03;
    let gate = 0.56;
    if (x > 3.6 - (z + 8) * 0.3) {
      share = 1;
      gate = 0.36 + smoothStep(-16, -36, z) * 0.14;
    } else if (z < -19) {
      share = 0.3 - 0.24 * smoothStep(-3, -12, x);
      gate = 0.5;
    }
    if (fractalNoise(x * 0.2 + 50, z * 0.28 + 50, 5, 3) < gate || random() > share) {
      continue;
    }
    const size = 0.85 + random() * 0.55;
    const colour = new THREE.Color("#7b8672");
    if (random() < 0.05) {
      colour.set("#5d4c30");
    }
    colour.multiplyScalar(0.8 + random() * 0.4);
    shapes[placed % 2].mats.push({ x, y: WATER_LEVEL + 0.03 + random() * 0.02, z, sx: size * 1.2, sy: 1, sz: size, rotation: random() * FULL_TURN, colour });
    placed += 1;
  }
  for (const shape of shapes) {
    // Two shapes of mat, so no two neighbours look the same.
    placeMany(THREE, group, shape.geometry, material, shape.mats).receiveShadow = true;
  }

  const scum = new THREE.MeshLambertMaterial({ map: paintedTexture(THREE, 1024, 1024, paintScum), transparent: true, depthWrite: false });
  scum.color.setRGB(1.35, 1.25, 1.25);
  const sheets = [];
  for (const sheet of [[-7.5, -15, 16, 19], [-11, -30, 26, 18], [5, -32, 26, 18]]) {
    const plane = new THREE.PlaneGeometry(sheet[2], sheet[3]);
    plane.rotateX(-Math.PI / 2);
    plane.translate(sheet[0], WATER_LEVEL + 0.045, sheet[1]);
    sheets.push(plane);
  }
  group.add(new THREE.Mesh(joinGeometries(THREE, sheets), scum));
  group.children[group.children.length - 1].renderOrder = 1;

  // The sky's light and the murk on the water, under everything that floats.
  const light = new THREE.MeshBasicMaterial({ map: paintedTexture(THREE, 192, 128, paintWaterLight), transparent: true, opacity: 0.8, depthWrite: false });
  thinFog(light, 0.8);
  const lightPlane = new THREE.PlaneGeometry(52, 24);
  lightPlane.rotateX(-Math.PI / 2);
  lightPlane.translate(-1, WATER_LEVEL + 0.014, -15.6);
  const lightMesh = new THREE.Mesh(lightPlane, light);
  lightMesh.renderOrder = 0.5;
  group.add(lightMesh);

  const blades = makeReedGeometry(THREE, random, { bladeCount: 9, height: 0.8, width: 0.035, baseColour: "#4a5220", tipColour: "#9a9a48", headColour: "#6a5a30", hasHeads: false });
  const reeds = [];
  for (const place of [[-1.35, -4.75, 0.7], [-1.7, -4.85, 0.95], [-1.95, -4.8, 0.75], [-1.0, -4.7, 0.5], [-2.3, -5.1, 0.6], [4.7, -8.4, 0.5], [5.4, -8.3, 0.6], [6.4, -9.8, 0.7], [7, -10.1, 0.8], [7.6, -9.9, 0.6], [9.4, -10.9, 0.8], [-5.2, -8.2, 0.6], [11.6, -13.4, 0.9]]) {
    reeds.push({ x: place[0], y: WATER_LEVEL - 0.08, z: place[1], scale: place[2], rotation: random() * FULL_TURN });
  }
  placeMany(THREE, group, blades, makeGrassMaterial(THREE, sway, 0.05, "miasma-reeds"), reeds);
  return light;
}

/* ------------------------------------------------------------------ */
/* The pond                                                             */
/* ------------------------------------------------------------------ */

// The raft, floats and streamers every such spot had, then what is different
// about them here: a rounder raft of silver-grey boards with metal sheets, small
// floats further out, brown poles and no petals. The set's own parts are found
// by the order it adds them in: raft, lamps, petals, streamers, gear.
function addRaftAndPoles(THREE, context) {
  const { group, quality } = context;
  const before = group.children.length;
  const poles = [
    { x: -5.3, z: -18.6, height: 4.5, lean: -0.1, carps: [{ y: 3.45, length: 1.75, body: "#7d6684", back: "#473850", belly: "#b9a98c" }], ribbons: [[4.05, 1.1, "#a8603c", 1], [2.95, 0.9, "#b3ad92", 0.4]] },
    { x: -0.9, z: -20.4, height: 5.2, lean: 0.03, carps: [{ y: 4.25, length: 2, body: "#404b57", back: "#222b35", belly: "#b5ab8e" }, { y: 2.85, length: 1.65, body: "#74382c", back: "#43201c", belly: "#b99f80" }], ribbons: [[4.85, 1.1, "#8f9a42", 1], [3.75, 1.05, "#3f5679", 0.35], [3.4, 0.95, "#b8b096", 0.2]] },
    { x: 4.9, z: -18.8, height: 4.6, lean: 0.1, carps: [{ y: 3.9, length: 1.9, body: "#3f5c3a", back: "#20351f", belly: "#b5ad88" }], ribbons: [[3.3, 1.0, "#b3ad92", 0.2], [2.95, 1.1, "#7c3340", 1], [2.8, 1.2, "#8f9a42", 1]] },
  ];
  addFishingSet(THREE, context, { poles });
  const [raft, lamps, petals, streamers, gear] = group.children.slice(before);

  raft.geometry.dispose();
  raft.geometry = raftBoards(THREE);
  raft.material.map.dispose();
  raft.material.map = paintedTexture(THREE, 1024, countFor(quality, 2048, 1024, 1024), paintGreyPlanks);
  raft.material.map.wrapT = THREE.RepeatWrapping;
  raft.material.color.setRGB(1.75, 1.7, 2.05);

  const metal = new THREE.MeshStandardMaterial({ map: paintedTexture(THREE, 256, 256, paintSheetMetal), vertexColors: true, roughness: 0.6, metalness: 0.15, side: THREE.DoubleSide });
  const patches = metalSheets(THREE, [
    { x: 1.22, z: -2.95, wide: 0.8, long: 1.5, turn: 9, ridges: 6 },
    { x: 1.55, z: -1.75, wide: 0.7, long: 1.2, turn: 12, ridges: 5 },
    { x: 2.75, z: -2.45, wide: 1.15, long: 1.0, turn: 24, ridges: 8 },
    { x: -3.75, z: -2.95, wide: 0.3, long: 2.1, turn: -31, ridges: 3 },
  ]);
  metal.color.setScalar(1.4);
  const sheets = new THREE.Mesh(joinGeometries(THREE, [patches].concat(raftFittings(THREE, countFor(quality, 14, 10, 8)))), metal);
  sheets.castShadow = true;
  sheets.receiveShadow = true;
  group.add(sheets);

  group.remove(petals);
  petals.geometry.dispose();
  petals.material.dispose();

  // The set's own drums, logs and chairs make way for ours.
  keepTriangles(gear.geometry, function isKept(x, z) {
    return z < -11.9 || Math.abs(x) > 9.2;
  });
  moveFloats(lamps.geometry);
  moveFloats(gear.geometry);
  paintPoles(gear.geometry);

  streamers.material.map = paintedTexture(THREE, 256, 128, paintScales);
  streamers.material.map.wrapS = THREE.RepeatWrapping;
  streamers.material.map.wrapT = THREE.RepeatWrapping;
  streamers.material.color.setScalar(2.2);
  slimCarps(THREE, streamers.geometry, poles, quality);
}

// Keeps only the triangles whose first corner `isKept(x, z)` says to.
function keepTriangles(geometry, isKept) {
  const position = geometry.getAttribute("position");
  const kept = [];
  for (let corner = 0; corner < geometry.index.count; corner += 3) {
    const vertex = geometry.index.getX(corner);
    if (isKept(position.getX(vertex), position.getZ(vertex))) {
      kept.push(vertex, geometry.index.getX(corner + 1), geometry.index.getX(corner + 2));
    }
  }
  geometry.setIndex(kept);
}

// Moves the fishing set's floats (a ring round z -5.5, 12.6 m wide) to where
// FLOATS has them, makes them smaller and closes the gap their lamps glow from.
function moveFloats(geometry) {
  const position = geometry.getAttribute("position");
  const spots = [-78, -56, -33, -12, 9, 31, 52, 74].map(function toSpot(degrees) {
    const angle = degrees / 360 * FULL_TURN;
    return [Math.sin(angle) * 12.6, -5.5 - Math.cos(angle) * 12.6];
  });
  for (let index = 0; index < position.count; index += 1) {
    for (let float = 0; float < spots.length; float += 1) {
      const outX = position.getX(index) - spots[float][0];
      const outZ = position.getZ(index) - spots[float][1];
      if (Math.hypot(outX, outZ) > 0.75) {
        continue;
      }
      let y = position.getY(index) - WATER_LEVEL;
      if (y > 1.03) {
        y = 1.03 + Math.min(y - 1.03, 0.14) * 0.4 + Math.max(0, y - 1.17);
      }
      position.setXYZ(index, FLOATS[float][0] + outX * FLOAT_SIZE, WATER_LEVEL + y * FLOAT_SIZE, FLOATS[float][1] + outZ * FLOAT_SIZE);
      break;
    }
  }
}

// Paints the poles rust brown: they are the only parts the set makes in an
// even, nearly black grey.
function paintPoles(geometry) {
  const colour = geometry.getAttribute("color");
  for (let index = 0; index < colour.count; index += 1) {
    const red = colour.getX(index);
    if (red < 0.08 && red === colour.getY(index) && red === colour.getZ(index)) {
      colour.setXYZ(index, 0.2, 0.105, 0.05);
    }
  }
}

// Makes the carp longer-looking and slimmer, with a cream face, and lets every
// streamer hang at a slight angle. They lie in the geometry in the poles' order.
function slimCarps(THREE, geometry, poles, quality) {
  const position = geometry.getAttribute("position");
  const colour = geometry.getAttribute("color");
  const cream = new THREE.Color("#c9b892");
  const paint = new THREE.Color();
  const segments = countFor(quality, 14, 10, 8);
  // A carp has nine rows round its body, then two fins, an eye and its pupil.
  const bodyCount = 9 * (segments + 1);
  const carpCount = bodyCount + 7 + 16;
  let first = 0;
  for (const pole of poles) {
    for (const carp of pole.carps) {
      const startX = pole.x + pole.lean * carp.y / pole.height + 0.3;
      for (let index = first; index < first + carpCount; index += 1) {
        const share = (position.getX(index) - startX) / carp.length;
        position.setY(index, carp.y + (position.getY(index) - carp.y) * (0.78 - 0.12 * share) - share * carp.length * 0.07);
        position.setZ(index, pole.z + (position.getZ(index) - pole.z) * 0.8);
        if (index < first + bodyCount) {
          paint.setRGB(colour.getX(index), colour.getY(index), colour.getZ(index));
          paint.lerp(cream, 0.7 - 0.7 * smoothStep(0.03, 0.13, share));
          colour.setXYZ(index, paint.r, paint.g, paint.b);
        }
      }
      first += carpCount;
    }
    for (const ribbon of pole.ribbons) {
      for (let index = first; index < first + 18; index += 1) {
        position.setY(index, position.getY(index) - (position.getX(index) - pole.x) * 0.06 * (1 + ribbon[1] % 0.3));
      }
      first += 18;
    }
  }
}

// Leaves out the ground nobody can see: the pond's bed, under water too murky to
// look through (the second of the ground's two parts, see makeTerrain), the bank
// behind the player and far out beside the raft, and the far shore, which is lost
// in the mist but for a line of wet, shining mud.
function trimGround(ground) {
  const land = ground.groups[0];
  const position = ground.getAttribute("position");
  const kept = [];
  for (let corner = land.start; corner < land.start + land.count; corner += 3) {
    const vertex = ground.index.getX(corner);
    const z = position.getZ(vertex);
    if (z < 0.2 && z > -12 && Math.abs(position.getX(vertex)) < 7 - z * 1.4) {
      kept.push(vertex, ground.index.getX(corner + 1), ground.index.getX(corner + 2));
    }
  }
  ground.setIndex(kept);
  ground.clearGroups();
  ground.addGroup(0, kept.length, land.materialIndex);
}

// How much more light the sky gives under rain clouds, as a share of its own,
// how much a storm adds to that, and how much more comes back from the ground,
// which is what trunks and overhangs are seen by.
const RAIN_SKY_LIFT = 0.5;
const STORM_SKY_LIFT = 0.45;
const RAIN_GROUND_LIFT = 1.2;

// Builds the Miasma's pond into `context.group`.
export function build(THREE, context) {
  const random = seededRandom(377);
  trimGround(context.terrain.mesh.geometry);
  const paleStone = addCliff(THREE, context);
  const thicket = addThicket(THREE, context, random);
  const far = addFarShore(THREE, context, random);
  const waterLight = addWaterPlants(THREE, context, random);
  context.extras.mist = addMist(THREE, context, [
    { width: 170, nearZ: -22, farZ: -92, height: 0.35, colour: "#76724e", opacity: 0.22, speed: 0.8 },
  ]);
  addRaftAndPoles(THREE, context);

  const rainMist = new THREE.Color(context.settings.rainFog);
  let skyLight = null;
  let clearGround = null;
  for (const light of context.group.children) {
    if (light.isHemisphereLight === true) {
      skyLight = light;
    }
  }
  // The banks of mist drift a little from side to side.
  context.extras.animate = function animate(clock) {
    for (const bank of far.banks) {
      bank.mesh.position.x = bank.x + Math.sin(clock * 0.05 + bank.phase) * 3;
    }
  };
  // Rain thickens the mist and hides the far sunset light. The sun is all but
  // gone then, so the cloud itself gives more light, soft and even, or trees,
  // rocks and shore would sink into black.
  context.extras.setWeather = function setWeather(look) {
    if (skyLight !== null) {
      // Explore gives the ground's light its own tint once the pond is built, so
      // the clear colour is noted down here, at the first weather.
      if (clearGround === null) {
        clearGround = skyLight.groundColor.clone();
      }
      skyLight.intensity *= 1 + RAIN_SKY_LIFT * look.cloudiness + STORM_SKY_LIFT * look.storminess;
      skyLight.groundColor.copy(clearGround).multiplyScalar(1 + RAIN_GROUND_LIFT * look.cloudiness);
    }
    for (const bank of far.banks) {
      bank.mesh.material.opacity = Math.min(1, bank.opacity * (1 + 0.25 * look.cloudiness));
      bank.mesh.material.color.copy(bank.colour).lerp(rainMist, look.cloudiness).multiplyScalar(1 + 0.6 * Math.min(1, look.lightningGlow));
    }
    for (const ghost of far.ghosts) {
      ghost.material.color.copy(ghost.colour).multiplyScalar(1 - 0.3 * look.cloudiness);
    }
    const flash = 1 + 0.6 * Math.min(1, look.lightningGlow);
    thicket.color.setRGB(1.6, 1.25, 1.5).multiplyScalar((1 - 0.05 * look.cloudiness) * flash);
    paleStone.color.setRGB(0.42, 0.44, 0.37).multiplyScalar((1 - 0.14 * look.cloudiness) * flash);
    waterLight.color.setScalar((1 - 0.25 * look.cloudiness) * flash);
    waterLight.opacity = 0.8 - 0.35 * look.cloudiness;
    far.murk.opacity = 1 - 0.55 * look.cloudiness;
    far.streaks.opacity = 0.38 * (1 - look.cloudiness);
  };
}
