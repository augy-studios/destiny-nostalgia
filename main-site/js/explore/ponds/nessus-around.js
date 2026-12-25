// Explore: the whole of the Cistern round its fishing raft, as it is in the
// game: a slab of pale stone and Vex milk on cliffs high above the clouds.
//
// Behind the raft there is open milk that runs over a straight edge. In the
// west stand the cracked column and long walls with flat tops of moss, in the
// north the great tower, the island with the flat tree, a cut drum and brown
// mushroom rocks, in the east the pillar, terraces with pale balls, the Hull
// with its red glow, and the wall with the second star.
//
//   nessus-around-look.js       what everything is painted with
//   nessus-around-stone.js      the mason that cuts the stones
//   nessus-around-landmarks.js  the tower, column, pillar, island, west walls,
//                               mushroom rocks and terraces
//   nessus-around-hull.js       the Hull, the wall with the star, the corner
//   nessus-around-edge.js       the cliffs, the underside, the falls, far off
//   nessus-around-clouds.js     the clouds below
//
// The pond's four painted sheets are only right from the raft. They fade out
// when you leave it, and the solid stones behind them are what stays.

import { seededRandom } from "../../fishing/fish-models.js";
import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { countFor, shadeColour } from "../../fishing/scene-parts.js";
import { joinGeometries, makeCardMaterial, makeCrossedQuads, makeGrassMaterial, makeSwayUniforms, makeTuftGeometry, makeUmbrellaTree, placeMany } from "../../fishing/scene-plants.js";
import { keepCardNormals } from "../../fishing/ponds/edz-backdrop.js";
import { contentQualityFor, disposeAround, distanceToPath, findGround, findSheets, makePacer } from "./around-kit.js";
import { makeLeafPicture, makeMilkMaterial, makeSolidMaterial, paintSurfaces } from "./nessus-around-look.js";
import { EARTH, lookOf, makeMason } from "./nessus-around-stone.js";
import { MILK_LEVEL, MUSHROOMS, TOWER_STAR, addColumn, addIsland, addMushrooms, addPillar, addTerraces, addTower, addWestWalls } from "./nessus-around-landmarks.js";
import { addCorner, addHull, addRingWall, makeStarGlow } from "./nessus-around-hull.js";
import { makeCloudBanks, paintCloudCover } from "./nessus-around-clouds.js";
import { LIP, RIM, addCliffs, addFarCliffs, addLipStones, addUnderside, makeFalls } from "./nessus-around-edge.js";

const SEED = 5309;
const FULL_TURN = Math.PI * 2;
// The clouds under the Cistern (see mist-sea.js): how far below the lake they
// lie, the block of cliffs they lie against, and their colours.
export const MIST_SEA = { level: 50, halfWidth: 132, halfDepth: 128, middleZ: -18, white: "#e4f6ef", gap: "#57b885", paintClouds: paintCloudCover };
// Every solid thing keeps this much of its own look, however far off it is.
const MOST_HAZE = 0.62;
// Seen from further than this from the raft, the painted sheets are gone.
const SHEET_NEAR = 9;
const SHEET_FAR = 17;
const RAFT_EYE = [0, 1.7, 0.2];
// The dirt path in front of the Hull, and its side way to the wall.
const PATH = [[45, -41], [54, -31], [53, -18], [50, -5], [56, 9], [66, 19], [78, 27], [88, 33], [95, 40]];
const SIDE_PATH = [[56, 9], [52, 22], [58, 34], [66, 46], [64, 58]];

/* ------------------------------------------------------------------ */
/* The lie of the land                                                  */
/* ------------------------------------------------------------------ */

// Whether a place is inside the rim, or inside the hollow of the lip.
function isOnSlab(pointX, pointZ) {
  if (pointX > LIP.fromX && pointX < LIP.toX && pointZ > 30) {
    return pointZ < LIP.z + 0.6;
  }
  let isInside = false;
  for (let index = 0; index < RIM.length; index += 1) {
    const here = RIM[index];
    const next = RIM[(index + 1) % RIM.length];
    if ((here[1] > pointZ) !== (next[1] > pointZ) && pointX < (next[0] - here[0]) * (pointZ - here[1]) / (next[1] - here[1]) + here[0]) {
      isInside = !isInside;
    }
  }
  return isInside;
}

// The x where the eastern land comes out of the milk.
function shoreAt(pointZ) {
  let shore = 41;
  if (pointZ < -36) {
    // The milk goes on behind the pillar.
    shore = 41 + 13 * smoothStep(-36, -58, pointZ);
  }
  shore -= 9 * smoothStep(-8, 26, pointZ);
  shore -= 6 * smoothStep(20, 40, pointZ);
  return shore + (fractalNoise(pointZ * 0.09 + 50, 8, SEED, 3) - 0.5) * 9;
}

function eastHeight(pointX, pointZ) {
  const inland = pointX - shoreAt(pointZ);
  const rough = fractalNoise(pointX * 0.11 + 30, pointZ * 0.11 + 40, SEED + 1, 3) - 0.5;
  let height = -1.4 + 2.1 * smoothStep(-5, 7, inland) + 3.4 * smoothStep(6, 58, inland) + rough * 2.1 * smoothStep(-4, 12, inland);
  // Worn down where the path runs.
  const onPath = Math.min(distanceToPath(PATH, pointX, pointZ), distanceToPath(SIDE_PATH, pointX, pointZ));
  height -= 0.35 * smoothStep(3.4, 1.4, onPath);
  // Level under the Hull and up to the wall.
  return height;
}

// The two low humps of the island, and the mud round them.
function islandHeight(pointX, pointZ) {
  const first = 1 - Math.hypot((pointX + 4) / 21, (pointZ + 53.6) / 12.4);
  const second = 1 - Math.hypot((pointX + 24) / 13, (pointZ + 50) / 8.4);
  const share = Math.max(first, second);
  const rough = fractalNoise(pointX * 0.2 + 70, pointZ * 0.2 + 12, SEED + 3, 3) - 0.5;
  return -1.5 + 2.9 * smoothStep(-0.16, 0.62, share + rough * 0.36);
}

// The mud and tiles round the column's foot.
function columnHeight(pointX, pointZ) {
  const away = Math.hypot(pointX + 47, pointZ + 52);
  const rough = fractalNoise(pointX * 0.17 + 90, pointZ * 0.17 + 60, SEED + 4, 3) - 0.5;
  return -1.6 + 1.9 * smoothStep(19, 9, away + rough * 13);
}

// The highest land at a place, which may lie under the milk.
function landHeight(pointX, pointZ) {
  return Math.max(eastHeight(pointX, pointZ), islandHeight(pointX, pointZ), columnHeight(pointX, pointZ));
}

/* ------------------------------------------------------------------ */
/* The ground                                                           */
/* ------------------------------------------------------------------ */

// The earth of the eastern land and the island: red moss, brown mud at the
// milk, and the pale path.
function addGround(mason, quality) {
  const { random } = mason;
  const mud = [0.4, 0.285, 0.18];
  const wine = [0.34, 0.08, 0.07];
  const dust = [1.75, 1.66, 1.5];
  const olive = [0.2, 0.17, 0.075];
  // Mixes two colours.
  function mix(first, second, share) {
    return [0, 1, 2].map(function toPart(part) {
      return first[part] + (second[part] - first[part]) * share;
    });
  }
  // The look of a place on the ground.
  function lookAt(along, up, point, look) {
    const [pointX, height, pointZ] = point;
    const patch = fractalNoise(pointX * 0.13 + 15, pointZ * 0.13 + 25, SEED + 6, 3);
    let tint = mix(wine, olive, smoothStep(0.5, 0.66, patch));
    tint = mix(tint, mud, smoothStep(0.44, 0.34, patch));
    tint = mix(tint, mud, smoothStep(0.85, 0.2, height + (patch - 0.5)));
    if (pointX > 24) {
      const away = Math.min(distanceToPath(PATH, pointX, pointZ), distanceToPath(SIDE_PATH, pointX, pointZ));
      tint = mix(tint, dust, 0.92 * smoothStep(2.9 + (patch - 0.5) * 3.6, 1.3, away));
    }
    const light = 0.8 + patch * 0.4;
    return Object.assign({}, look, { tint: [tint[0] * light, tint[1] * light, tint[2] * light] });
  }
  const earth = lookOf({ picture: EARTH, shade: 0 });
  mason.begin("ground");
  // One patch of ground over a rectangle; nothing where the milk covers it.
  function lay(fromX, toX, fromZ, toZ, cell, height) {
    const columns = Math.round((toX - fromX) / cell);
    const rows = Math.round((toZ - fromZ) / cell);
    mason.sheet({ columns, rows, isLevel: true, top: 60, foot: -60, lookAt }, earth, function onGround(along, up) {
      const pointX = fromX + (toX - fromX) * along;
      const pointZ = fromZ + (toZ - fromZ) * up;
      const level = height(pointX, pointZ);
      if (level < -1.2 || !isOnSlab(pointX, pointZ)) {
        return null;
      }
      return [pointX, level + (random() - 0.5) * 0.06, pointZ];
    });
  }
  lay(24, 126, -134, 98, countFor(quality, 2.35, 4.25, 11), eastHeight);
  lay(-44, 22, -69, -38, countFor(quality, 1.1, 1.8, 3.8), islandHeight);
  lay(-74, -26, -74, -26, countFor(quality, 1.6, 2.6, 6), columnHeight);
}

/* ------------------------------------------------------------------ */
/* The milk                                                             */
/* ------------------------------------------------------------------ */

// The pond's own sheet of milk ends at the pond's shore. This is the same milk,
// with the same waves, wakes and weather (it shares the uniforms), over the
// whole slab up to the lip.
function makeMilkSheet(THREE, quality) {
  const cell = countFor(quality, 3.8, 5.8, 10);
  const positions = [];
  const indices = [];
  const fromX = -80;
  const toX = 74;
  const fromZ = -133;
  const columns = Math.round((toX - fromX) / cell);
  const rows = Math.round((LIP.z - 1.6 - fromZ) / cell);
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      positions.push(fromX + (toX - fromX) * column / columns, 0, fromZ + (LIP.z - 1.6 - fromZ) * row / rows);
    }
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const middleX = fromX + (toX - fromX) * (column + 0.5) / columns;
      const middleZ = fromZ + (LIP.z - fromZ) * (row + 0.5) / rows;
      const isCovered = middleX > 24 && eastHeight(middleX, middleZ) > 1.6;
      if (isCovered || (middleZ > 30 && middleX > LIP.toX) || (middleZ < 30 && !isOnSlab(middleX, middleZ))) {
        continue;
      }
      const here = row * (columns + 1) + column;
      indices.push(here, here + columns + 1, here + 1, here + 1, here + columns + 1, here + columns + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  mesh.name = "around-milk";
  mesh.frustumCulled = false;
  let source = null;

  // Makes the material out of the pond's own, whose shore it leaves out.
  function takeMaterial(material) {
    const old = mesh.material;
    let fragment = material.fragmentShader;
    fragment = fragment.replace(/float waterShoreDistance\(vec2 point\) \{/, "float waterShoreDistance(vec2 point) {\n  return 40.0;");
    fragment = fragment.replace(/float waterNearShore\(vec2 point\) \{/, "float waterNearShore(vec2 point) {\n  return 0.0;");
    fragment = fragment.replace("if (uShoreAmount <= 0.0 ||", "if (length((origin.xz - uPondCentre) / uPondRadii) > 0.9 || uShoreAmount <= 0.0 ||");
    fragment = fragment.replace("float fogAmount = fogOver(distanceToCamera);", "float fogAmount = min(fogOver(distanceToCamera), " + MOST_HAZE.toFixed(2) + ");");
    // Looked at from high up the milk is one pale sheet.
    fragment = fragment.replace("float fogAmount =", "gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.80, 0.87, 0.87) * clamp(gl_FragColor.g * 1.5, 0.45, 1.08), 0.9 * smoothstep(12.0, 80.0, distanceToCamera) * smoothstep(0.03, 0.3, toCamera.y));\n  float fogAmount =");
    let vertex = material.vertexShader;
    vertex = vertex.replace(/float waterShoreDistance\(vec2 point\) \{/, "float waterShoreDistance(vec2 point) {\n  return 40.0;");
    vertex = vertex.replace(/float waterNearShore\(vec2 point\) \{/, "float waterNearShore(vec2 point) {\n  return 0.0;");
    mesh.material = new THREE.ShaderMaterial({ uniforms: material.uniforms, vertexShader: vertex, fragmentShader: fragment, defines: Object.assign({}, material.defines), side: THREE.DoubleSide });
    old.dispose();
  }

  // Finds the pond's water once it is there, puts it away and follows its
  // quality.
  function follow(scene) {
    if (source === null && scene !== null) {
      scene.traverse(function look(object) {
        if (object !== mesh && object.isMesh === true && Array.isArray(object.material) && object.material[0].uniforms !== undefined && object.material[0].uniforms.uWaterTime !== undefined) {
          source = object;
        }
      });
      if (source !== null) {
        source.updateWorldMatrix(true, false);
        mesh.position.y = source.matrixWorld.elements[13];
      }
    }
    if (source === null) {
      return;
    }
    source.visible = false;
    const wanted = source.material[0];
    if (mesh.material.isShaderMaterial !== true || JSON.stringify(mesh.material.defines) !== JSON.stringify(wanted.defines)) {
      takeMaterial(wanted);
    }
  }
  return { mesh, follow };
}

/* ------------------------------------------------------------------ */
/* Plants                                                               */
/* ------------------------------------------------------------------ */

// The trunk of a small tree: a few bends, as thin as may be.
function makeTrunk(THREE) {
  const geometry = new THREE.CylinderGeometry(0.06, 0.17, 3.4, 4, 2, true);
  const places = geometry.getAttribute("position");
  const colours = [];
  const shade = new THREE.Color("#3a2a22");
  for (let index = 0; index < places.count; index += 1) {
    const height = places.getY(index) + 1.7;
    places.setXYZ(index, places.getX(index) + Math.sin(height * 1.9) * 0.16, height, places.getZ(index) + Math.sin(height * 1.3 + 1) * 0.1);
    colours.push(shade.r, shade.g, shade.b);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.computeVertexNormals();
  return geometry;
}

// A low round bush: cards that lean out from its middle all round, and one that
// lies on top of them.
function makeBush(THREE, random, cardCount) {
  const cards = [];
  for (let index = 0; index < cardCount; index += 1) {
    const card = new THREE.PlaneGeometry(1.9 + random() * 0.8, 1.5 + random() * 0.6);
    const turn = index / cardCount * FULL_TURN + random() * 0.5;
    card.rotateX(-0.35 - random() * 0.55);
    card.translate(0, 0.5 + random() * 0.25, 0.3 + random() * 0.3);
    card.rotateY(turn);
    cards.push(card);
  }
  const lid = new THREE.PlaneGeometry(2, 2);
  lid.rotateX(-Math.PI / 2 + 0.2);
  lid.translate(0, 1.02, 0);
  cards.push(lid);
  for (const card of cards) {
    const places = card.getAttribute("position");
    const normals = card.getAttribute("normal");
    const colours = [];
    for (let index = 0; index < places.count; index += 1) {
      const light = 0.45 + 0.6 * Math.min(1, Math.max(0, places.getY(index) / 1.2));
      colours.push(light, light, light);
      // Lit as one round thing.
      const long = Math.max(0.01, Math.hypot(places.getX(index), places.getY(index) + 0.3, places.getZ(index)));
      normals.setXYZ(index, places.getX(index) / long, (places.getY(index) + 0.3) / long, places.getZ(index) / long);
    }
    card.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  }
  return joinGeometries(THREE, cards);
}

// Red-orange trees on the mushroom rocks and terraces, the dark flat tree of
// the island, bushes and red grass.
async function addPlants(THREE, tools) {
  const { group, random, quality, sway, floors, breathe } = tools;
  const tree = makeUmbrellaTree(THREE, random, {
    height: 3.4, trunkRadius: 0.17, radius: 2.5, cardsPerLayer: countFor(quality, 16, 8, 5), cardSize: countFor(quality, 1.25, 1.65, 2.1), barkColour: "#2c211c",
  });
  // A few upright cards among the level ones, so that a crown has a side.
  const cards = [tree.crown];
  for (let index = 0; index < countFor(quality, 5, 3, 2); index += 1) {
    const upright = makeCrossedQuads(THREE, 2 + random() * 1.4, 1.1 + random() * 0.4);
    const angle = index * 2.4;
    const out = 0.3 + index * 0.3;
    upright.rotateY(random() * 3);
    upright.translate(Math.cos(angle) * out, 2.9, Math.sin(angle) * out);
    upright.setAttribute("color", new THREE.BufferAttribute(new Float32Array(upright.getAttribute("position").count * 3).fill(0.8), 3));
    cards.push(upright);
  }
  const leaves = joinGeometries(THREE, cards);
  const rust = keepCardNormals(makeCardMaterial(THREE, makeLeafPicture(THREE, quality, ["#7a2a1c", "#a5432c", "#c05f40", "#d08860"], 41), sway, 0.05, "explore-cistern-rust"));
  const dark = keepCardNormals(makeCardMaterial(THREE, makeLeafPicture(THREE, quality, ["#1b1413", "#2a1715", "#43201b", "#6b2a21"], 42), sway, 0.05, "explore-cistern-dark"));
  const bark = new THREE.MeshLambertMaterial({ vertexColors: true });
  const rustTrees = [];
  const darkTrees = [];
  const bushes = [];
  // Plants one tree.
  function plant(list, pointX, pointY, pointZ, scale) {
    let light = 0.62 + random() * 0.4;
    if (list !== rustTrees) {
      light *= 0.8;
    }
    list.push({ x: pointX, y: pointY - 0.15, z: pointZ, sx: scale * (0.9 + random() * 0.3), sy: scale * (0.75 + random() * 0.5), sz: scale * (0.9 + random() * 0.3), rotation: random() * FULL_TURN, tiltX: (random() - 0.5) * 0.16, colour: shadeColour(THREE, light) });
  }
  for (const rock of MUSHROOMS) {
    for (let index = 0; index < countFor(quality, 9, 6, 3); index += 1) {
      const angle = random() * FULL_TURN;
      const out = Math.sqrt(random()) * 0.78;
      const sideX = Math.cos(angle) * out * rock[4];
      const sideZ = Math.sin(angle) * out * rock[5];
      plant(rustTrees, rock[0] + sideX * Math.cos(rock[6]) + sideZ * Math.sin(rock[6]), rock[3] + 0.3, rock[1] - sideX * Math.sin(rock[6]) + sideZ * Math.cos(rock[6]), 0.7 + random() * 0.8);
    }
  }
  // On the red ground, away from the path and the stones.
  let tries = 0;
  const wanted = countFor(quality, 66, 36, 9);
  while (rustTrees.length < wanted && tries < 900) {
    tries += 1;
    const pointX = 40 + random() * 76;
    const pointZ = -128 + random() * 200;
    const height = eastHeight(pointX, pointZ);
    const away = Math.min(distanceToPath(PATH, pointX, pointZ), distanceToPath(SIDE_PATH, pointX, pointZ));
    if (height < 0.6 || away < 3.4 || !isOnSlab(pointX, pointZ) || topOfStones(floors, pointX, pointZ, 200) !== null) {
      continue;
    }
    plant(rustTrees, pointX, height, pointZ, 0.35 + random() * random() * 1.1);
  }
  await breathe();
  // The crown of the great flat tree, and the bushes on the island.
  const crown = [];
  for (let index = 0; index < countFor(quality, 17, 12, 6); index += 1) {
    const angle = random() * FULL_TURN;
    const out = Math.sqrt((index + 0.3) / countFor(quality, 17, 12, 6));
    crown.push({ x: -2 + Math.cos(angle) * out * 7.2, y: 5.7 + random() * 0.8 - out * 0.4, z: -53 + Math.sin(angle) * out * 5.6, sx: 1.25, sy: 1, sz: 1.25, rotation: random() * FULL_TURN, colour: shadeColour(THREE, 0.42 + random() * 0.34) });
  }
  // Low dark bushes, thick on the island and in patches on the east shore
  // (picture 02).
  for (let index = 0; index < countFor(quality, 150, 78, 14); index += 1) {
    const pointX = -36 + random() * 56;
    const pointZ = -61 + random() * 17;
    const height = islandHeight(pointX, pointZ);
    if (height < 0.25) {
      continue;
    }
    plant(bushes, pointX, height, pointZ, 0.5 + random() * 0.8);
  }
  // Banks of them: a few big low ones that grow into each other, with small ones
  // at their rims, so that nothing stands about as a single ball.
  const eastBushes = bushes.length + countFor(quality, 200, 104, 16);
  for (let bank = 0; bank < 160 && bushes.length < eastBushes; bank += 1) {
    const bankX = 34 + random() * 52;
    const bankZ = -36 + random() * 84;
    const way = random() * FULL_TURN;
    const members = 4 + Math.floor(random() * 6);
    for (let member = 0; member < members; member += 1) {
      const along = (member - members / 2) * 1.3 + random();
      const pointX = bankX + Math.cos(way) * along + (random() - 0.5) * 2.4;
      const pointZ = bankZ + Math.sin(way) * along + (random() - 0.5) * 2.4;
      const away = Math.min(distanceToPath(PATH, pointX, pointZ), distanceToPath(SIDE_PATH, pointX, pointZ));
      const height = eastHeight(pointX, pointZ);
      if (height < 0.2 || away < 3.6 || topOfStones(floors, pointX, pointZ, 200) !== null) {
        continue;
      }
      plant(bushes, pointX, height, pointZ, 0.7 + random() * random() * 1.5);
      const last = bushes[bushes.length - 1];
      last.sx *= 0.9 + random() * 0.8;
      last.sy *= 0.6 + random() * 0.5;
    }
  }
  for (const place of [[36, 16.9, -56], [33, 17.4, -60], [41, 16.2, -58], [-82, 7, -36], [-90, 8.6, -58], [-68, 6, 12]]) {
    plant(darkTrees, place[0], place[1], place[2], 0.5 + random() * 0.4);
  }
  const crowns = [placeMany(THREE, group, leaves, rust, rustTrees), placeMany(THREE, group, leaves, dark, darkTrees.concat(crown))];
  tree.trunk.dispose();
  const shrubs = placeMany(THREE, group, makeBush(THREE, random, countFor(quality, 8, 6, 4)), dark, bushes);
  shrubs.name = "around-bushes";
  const trunks = placeMany(THREE, group, makeTrunk(THREE), bark, rustTrees.concat(darkTrees));
  crowns[0].name = "around-red-trees";
  crowns[1].name = "around-dark-trees";
  trunks.name = "around-trunks";
  await breathe();
  const tuft = makeTuftGeometry(THREE, random, { bladeCount: countFor(quality, 6, 4, 3), height: 0.42, width: 0.075, spread: 0.24, lean: 0.8, baseColour: "#2a0808", tipColour: "#9c2a1e" });
  const tufts = [];
  tries = 0;
  const tuftCount = countFor(quality, 240, 92, 16);
  while (tufts.length < tuftCount && tries < tuftCount * 5) {
    tries += 1;
    let pointX = -34 + random() * 54;
    let pointZ = -61 + random() * 19;
    if (random() < 0.7) {
      pointX = 32 + random() * 56;
      pointZ = -46 + random() * 104;
    }
    const height = landHeight(pointX, pointZ);
    const patch = fractalNoise(pointX * 0.13 + 15, pointZ * 0.13 + 25, SEED + 6, 3);
    const away = Math.min(distanceToPath(PATH, pointX, pointZ), distanceToPath(SIDE_PATH, pointX, pointZ));
    if (height < 0.12 || patch < 0.42 || away < 2.6 || topOfStones(floors, pointX, pointZ, 200) !== null) {
      continue;
    }
    tufts.push({ x: pointX, y: height - 0.04, z: pointZ, scale: 0.6 + random() * random() * 2.6, rotation: random() * FULL_TURN, colour: shadeColour(THREE, 0.7 + random() * 0.6) });
  }
  const grass = placeMany(THREE, group, tuft, makeGrassMaterial(THREE, sway, 0.1, "grass"), tufts);
  grass.name = "around-red-grass";
}

/* ------------------------------------------------------------------ */
/* What is under a place                                                */
/* ------------------------------------------------------------------ */

// The top of the highest stone at a place that is not above `most`, or null.
function topOfStones(floors, pointX, pointZ, most) {
  let best = null;
  for (const floor of floors) {
    if (floor.top > most || (best !== null && floor.top <= best)) {
      continue;
    }
    const sideX = pointX - floor.x;
    const sideZ = pointZ - floor.z;
    if (Math.abs(sideX) > floor.reach || Math.abs(sideZ) > floor.reach) {
      continue;
    }
    if (floor.isRound) {
      if (sideX * sideX + sideZ * sideZ < floor.halfWide * floor.halfWide) {
        best = floor.top;
      }
      continue;
    }
    const localX = sideX * floor.cosine - sideZ * floor.sine;
    const localZ = sideX * floor.sine + sideZ * floor.cosine;
    if (Math.abs(localX) < floor.halfWide && Math.abs(localZ) < floor.halfDeep) {
      best = floor.top;
    }
  }
  return best;
}

// The height of a slab's upper edge `across` metres from its middle, or null
// beside it.
function edgeOfSlab(outline, across) {
  let height = null;
  for (let index = 0; index < outline.length; index += 1) {
    const here = outline[index];
    const next = outline[(index + 1) % outline.length];
    if ((here[0] <= across) === (next[0] <= across)) {
      continue;
    }
    const crossing = here[1] + (next[1] - here[1]) * (across - here[0]) / (next[0] - here[0]);
    if (height === null || crossing > height) {
      height = crossing;
    }
  }
  return height;
}

// The top of the highest upright slab at a place that is not above `most`, or
// null.
function topOfSlabs(slabs, pointX, pointZ, most) {
  let best = null;
  for (const slab of slabs) {
    const sideX = pointX - slab.x;
    const sideZ = pointZ - slab.z;
    if (Math.abs(sideX) > slab.reach || Math.abs(sideZ) > slab.reach || (best !== null && slab.top <= best)) {
      continue;
    }
    const localZ = sideX * slab.sine + sideZ * slab.cosine;
    if (Math.abs(localZ) > slab.halfDeep) {
      continue;
    }
    const top = edgeOfSlab(slab.outline, sideX * slab.cosine - sideZ * slab.sine);
    if (top !== null && top <= most && (best === null || top > best)) {
      best = top;
    }
  }
  return best;
}

// Makes groundAt(x, z, nearY). A stone or the slab itself only counts for those
// who are above it, so one can fly under the Hull and under the lip.
function makeCisternGround(floors, slabs) {
  const answer = { height: 0, kind: "none", still: undefined };
  return function groundAt(pointX, pointZ, nearY) {
    let eyeHeight = 400;
    if (Number.isFinite(nearY)) {
      eyeHeight = nearY;
    }
    answer.kind = "none";
    answer.height = -60;
    if (eyeHeight > -3 && isOnSlab(pointX, pointZ)) {
      answer.kind = "water";
      answer.height = MILK_LEVEL;
      const land = landHeight(pointX, pointZ);
      if (land > MILK_LEVEL) {
        answer.kind = "land";
        answer.height = land;
      }
    }
    let top = topOfStones(floors, pointX, pointZ, eyeHeight + 1.1);
    const slabTop = topOfSlabs(slabs, pointX, pointZ, eyeHeight + 1.1);
    if (slabTop !== null && (top === null || slabTop > top)) {
      top = slabTop;
    }
    if (top !== null && (answer.kind === "none" || top > answer.height)) {
      answer.kind = "land";
      answer.height = top;
    }
    return answer;
  };
}

/* ------------------------------------------------------------------ */
/* The pond's own things                                                */
/* ------------------------------------------------------------------ */

// Whether a mesh of the pond is one of its big painted sheets.
function isPaintedSheet(object, box) {
  const wide = box.max.x - box.min.x;
  const deep = box.max.z - box.min.z;
  return object.material.map !== undefined && object.material.map !== null && wide > 30 && deep < 1.5 && box.max.y - box.min.y > 8 && box.min.z > -52 && box.min.z < -38;
}

// The pond's low fall hangs before a painted rock and has to go with it. It
// shares its material with the star's strands, so it gets one of its own.
// Returns its name in a list, or an empty list.
function nameLowFall(THREE, pond) {
  const names = [];
  const box = new THREE.Box3();
  pond.group.traverse(function look(object) {
    if (object.isMesh !== true || object.material.transparent !== true) {
      return;
    }
    object.updateWorldMatrix(true, false);
    box.setFromObject(object);
    if (box.min.z > -44 && box.max.z < -42 && box.max.y < 5 && box.max.x - box.min.x < 3 && box.min.x > 10) {
      object.material = object.material.clone();
      object.name = "nessus-low-fall";
      names.push(object.name);
    }
  });
  return names;
}

// Lets the painted sheets go as the eye leaves the raft. pond-world.js fades
// them by the angle; this fades them by the distance, on top of that.
function fadeWithDistance(pond, names) {
  const sheets = [];
  pond.group.traverse(function look(object) {
    if (names.includes(object.name)) {
      sheets.push(object);
    }
  });
  for (const sheet of sheets) {
    let ownOpacity = 1;
    sheet.onBeforeRender = function thin(renderer, scene, camera) {
      const place = camera.matrixWorld.elements;
      const away = Math.hypot(place[12] - RAFT_EYE[0], (place[13] - RAFT_EYE[1]) * 1.6, place[14] - RAFT_EYE[2]);
      ownOpacity = sheet.material.opacity;
      sheet.material.opacity = ownOpacity * smoothStep(SHEET_FAR, SHEET_NEAR, away);
    };
    sheet.onAfterRender = function thicken() {
      sheet.material.opacity = ownOpacity;
    };
  }
}

// The pond only has the front of the tower, squarely turned to the raft. Here the
// whole tower stands turned as in the game (addTower), so the pond's goes, and
// its star moves straight back from the raft until it hangs in the new corner:
// from the raft it looks the same.
function clearTower(THREE, pond) {
  const box = new THREE.Box3();
  pond.group.traverse(function look(object) {
    if (object.isMesh !== true || object === pond.sky.mesh) {
      return;
    }
    object.updateWorldMatrix(true, false);
    box.setFromObject(object);
    const middleX = (box.min.x + box.max.x) / 2;
    const isTowerStone = box.max.z < -60 && box.min.z < -80 && box.max.y < 60 && box.max.x - box.min.x < 60;
    const isStar = Math.abs(middleX - TOWER_STAR.old[0]) < 6 && box.max.z < -62 && box.min.z > -69 && box.max.x - box.min.x < 20;
    if (isTowerStone) {
      object.visible = false;
    } else if (isStar) {
      const share = TOWER_STAR.share;
      object.scale.multiplyScalar(share);
      object.position.set(
        RAFT_EYE[0] + (object.position.x - RAFT_EYE[0]) * share,
        RAFT_EYE[1] + (object.position.y - RAFT_EYE[1]) * share,
        RAFT_EYE[2] + (object.position.z - RAFT_EYE[2]) * share,
      );
    }
  });
}

/* ------------------------------------------------------------------ */
/* All of it                                                            */
/* ------------------------------------------------------------------ */

// Which parts share a mesh: neighbours, so that what is out of sight can still be
// left out. A poor device gets fewer, bigger meshes.
function joinedParts(quality) {
  const joined = {
    column: "west", tower: "north", island: "north", mushrooms: "north", terraces: "east", pillar: "east", ground: "east", corner: "south-east", "ring-wall": "south-east", underside: "south", lip: "south", "cliff-1": "cliff-0",
    "cliff-3": "cliff-2",
  };
  if (quality === "high") {
    delete joined["cliff-1"];
    delete joined["cliff-3"];
    joined.terraces = "terraces";
    joined.mushrooms = "mushrooms";
  }
  if (quality === "low") {
    Object.assign(joined, { west: "north", column: "north", hull: "east", corner: "east", "ring-wall": "east", "cliff-0": "south", "cliff-1": "south", "cliff-2": "south", "cliff-3": "south" });
  }
  return joined;
}

// Called by pond-world.js; see around-kit.js for what goes in and comes out.
export async function buildAround(THREE, options) {
  const { pond } = options;
  const quality = contentQualityFor(options.quality);
  let isStill = options.isMotionReduced === true;
  const breathe = makePacer(options.rest);
  const { onProgress } = options;
  const random = seededRandom(SEED);
  const group = new THREE.Group();
  group.name = "around-nessus";
  const sheets = findSheets(THREE, pond, "nessus-sheet", isPaintedSheet);
  fadeWithDistance(pond, sheets.concat(nameLowFall(THREE, pond)));
  // There is no shore behind the raft: it floats in the open milk.
  const oldGround = findGround(pond);
  oldGround.visible = false;
  clearTower(THREE, pond);

  const wetness = { value: 0 };
  const haze = { value: MOST_HAZE };
  const milkTime = { value: 0 };
  const milkLight = { value: 1 };
  const surfaces = await paintSurfaces(THREE, quality, breathe);
  onProgress(0.25);

  const mason = makeMason(THREE, random, countFor(quality, 2, 1, 0), joinedParts(quality));
  addGround(mason, quality);
  await breathe();
  for (const add of [addTower, addColumn, addPillar, addIsland, addWestWalls, addMushrooms, addTerraces, addHull, addRingWall, addCorner, addCliffs, addUnderside, addLipStones, addFarCliffs]) {
    add(mason, quality, landHeight);
    await breathe();
  }
  onProgress(0.6);
  const solid = makeSolidMaterial(THREE, { surfaces: surfaces.list, wetness, haze, seaColour: MIST_SEA.white });
  for (const mesh of mason.build(solid)) {
    group.add(mesh);
  }
  await breathe();
  const milkMaterial = makeMilkMaterial(THREE, { time: milkTime, light: milkLight, threads: surfaces.list[0], haze, seaColour: MIST_SEA.white });
  const falls = new THREE.Mesh(makeFalls(THREE, quality, [
    // From the tower's star, for all who see it from the side.
    { x: -15.6, z: -74.8, wide: 4.4, top: 27.6, foot: 0, turn: Math.PI / 2, out: 0, narrow: 0.1, solid: 0.52, thins: 0.4 },
    { x: -18.4, z: -78.4, wide: 4.4, top: 22, foot: 3, turn: Math.PI / 2, out: 0, narrow: 0.3, solid: 0.44, thins: 0.5 },
    { x: -17.6, z: -76.6, wide: 5, top: 25, foot: 1, turn: 0.698, out: 0, narrow: 0.2, solid: 0.45, thins: 0.5 },
    // Down the ledges beside the island.
    { x: 15.4, z: -55.6, wide: 2.3, top: 2.5, foot: -0.4, turn: 0.2, out: 0.9, narrow: -0.3, solid: 0.72, thins: 0.15 },
    { x: 20.8, z: -55, wide: 1.9, top: 2, foot: -0.4, turn: -0.15, out: 0.9, narrow: -0.3, solid: 0.72, thins: 0.15 },
    // Under the wall with the second star.
    { x: 97.6, z: 34.4, wide: 0.8, top: 9.6, foot: 2, turn: -1.918, out: 0, narrow: 0, solid: 1.05, thins: 0.1 },
    { x: 94.6, z: 43, wide: 0.9, top: 8.6, foot: 2, turn: -1.918, out: 0, narrow: 0, solid: 1.05, thins: 0.1 },
    // The thin glowing one under the lip (picture 08).
    { x: -15, z: 36, wide: 1.1, top: -8, foot: -56, turn: 0.4, out: 0, narrow: 0, solid: 1.1, thins: 0.3 },
  ]), milkMaterial);
  falls.name = "around-falls";
  group.add(falls);
  await breathe();
  const clouds = makeCloudBanks(THREE, quality, MIST_SEA);
  group.add(clouds.mesh);
  if (quality !== "low") {
    group.add(makeStarGlow(THREE));
  }
  await breathe();
  const milk = makeMilkSheet(THREE, quality);
  group.add(milk.mesh);
  milk.follow(pond.group.parent);
  onProgress(0.75);
  await breathe();

  const sway = makeSwayUniforms();
  await addPlants(THREE, { group, random, quality, sway, floors: mason.floors, breathe });
  onProgress(1);

  return {
    group,
    sheets,
    groundAt: makeCisternGround(mason.floors, mason.slabs),
    // From the map's centre to the furthest corner of the slab.
    groundReach: 175,
    // Moves the milk and the leaves and wets the stone. `weather` is
    // weather.js's snapshot, or null for a clear day.
    update(seconds, weather) {
      milk.follow(group.parent);
      sway.swayTime.value = seconds;
      milkTime.value = seconds;
      clouds.update(seconds);
      if (isStill) {
        clouds.update(0);
        sway.swayTime.value = 0;
        milkTime.value = 0;
      }
      let rain = 0;
      let gust = 0;
      if (weather !== null && weather !== undefined) {
        if (Number.isFinite(weather.wetness)) {
          rain = weather.wetness;
        }
        if (weather.wind !== undefined && Number.isFinite(weather.wind.gust)) {
          gust = weather.wind.gust;
        }
      }
      wetness.value = rain;
      milkLight.value = 1 - 0.3 * rain;
      sway.swayRain.value = rain;
      sway.swayGust.value = gust;
    },
    // Thins the grass out on a device that turns out to be slow.
    setQuality(nextQuality) {
      if (nextQuality !== "low") {
        return;
      }
      group.traverse(function thinOut(object) {
        if (object.name === "around-red-grass") {
          object.count = Math.ceil(object.count * 0.3);
        }
      });
    },
    setMotionReduced(flag) {
      isStill = flag;
    },
    dispose() {
      // The milk's uniforms are the pond's own, so only its material goes.
      disposeAround(group);
    },
  };
}
