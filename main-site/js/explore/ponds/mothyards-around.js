// Explore: the whole of the Mothyards round its fishing spot, as it is in the
// game: a shelf of brown sandstone on a deep blue lake, strewn with rusted
// airliners.
//
// In front the lake, and beyond it the endless wall. On the left the wrecks,
// inland behind them the bowl, the colony ship between its two launch towers,
// and the radar station on its hill; on the right the high rock with the dome
// building, and far out the plain with its domes, ruined towers and mountain.
//
// The pond (js/fishing/ponds/mothyards.js) paints most of that on flat sheets for
// one who stands still, and gives its rock underfoot a back that ends in the air.
// Here only its water, its sky and its light stay; everything else is built again,
// whole and in its true size.
//
// Called by pond-world.js; around-kit.js says what goes in and what comes out.

import { countFor } from "../../fishing/scene-parts.js";
import { makeSwayUniforms } from "../../fishing/scene-plants.js";
import { smoothStep } from "../../fishing/scene-terrain.js";
import { seededRandom } from "../../fishing/fish-models.js";
import { contentQualityFor, disposeAround, makePacer } from "./around-kit.js";
import { addCliffRocks } from "./mothyards-around-cliffs.js";
import { addHouses, isOnHouse } from "./mothyards-around-houses.js";
import { LAND_REACH, addMountains, addRocks, makeGround } from "./mothyards-around-land.js";
import { makeSolidMaterial, paintSurfaces, paintWays } from "./mothyards-around-look.js";
import { CAVE, CROWN, HILL_TOP, awayFromRoad, awayFromTracks, crownTopAt, insideOf, insidePlatform, isOnLowerBlocks } from "./mothyards-around-plan.js";
import { addWrecks, isOnWreck } from "./mothyards-around-planes.js";
import { addPlants } from "./mothyards-around-plants.js";
import { addLaunchPad } from "./mothyards-around-ship.js";
import { addFallenShips, addPlain, addWall } from "./mothyards-around-wall.js";
import { makeYard } from "./mothyards-around-yard.js";

const SEED = 20451;
const LAKE_LEVEL = -0.2;
// The lake ends under the hills.
const LAKE_REACH = 2050;
// The land goes on to the horizon, so the sea of cloud lies out of sight under it.
export const MIST_SEA = { level: 90, halfWidth: 300, halfDepth: 300, middleZ: 0, white: "#c0c9c8", gap: "#aab4b6", paintClouds: paintNoClouds };

// A plain picture for the cloud nobody sees.
function paintNoClouds(THREE) {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 4;
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#808080";
  pen.fillRect(0, 0, 4, 4);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// How far a place is from the rock one starts on, 0 on it.
function awayFromStart(pointX, pointZ) {
  return Math.hypot(Math.max(0, Math.abs(pointX) - 19), Math.max(0, pointZ - 1.4, -5 - pointZ));
}

// Names the square of land a place belongs to: what stands in one is drawn together,
// so that a square behind one's back costs nothing. Far things go by quarters.
function squareNamer(quality) {
  let wide = 100;
  if (quality === "low") {
    wide = 300;
  }
  return function nameOf(pointX, pointZ) {
    if (pointX > -330 && pointX < 270 && pointZ > -150 && pointZ < 450) {
      return "near-" + Math.floor((pointX + 330) / wide) + "-" + Math.floor((pointZ + 150) / wide);
    }
    if (Math.abs(pointX) > Math.abs(pointZ - 20)) {
      return "far-" + Math.sign(pointX);
    }
    return "far-" + Math.sign(pointZ - 20) * 2;
  };
}

// Puts away what the pond only painted, or built small for one point of view.
function clearPond(pond) {
  pond.group.traverse(function look(object) {
    if (object.isMesh !== true || object === pond.sky.mesh) {
      return;
    }
    object.visible = false;
  });
}

// Heaps the sky's clouds as in the game: round and soft, big overhead and small
// towards the horizon, with a shaded side. Only this map's own sky is changed.
function heapClouds(pond, quality) {
  const material = pond.sky.mesh.material;
  const calls = [
    ["vec2 plane = direction.xz / max(up, 0.03);", "vec2 plane = direction.xz / (up + 0.24) * 0.95;"],
    ["float billow = fractalNoise(point * 1.7 + vec2(time * 0.02, -time * 0.015));", "vec2 puff = point * 1.5 + vec2(time * 0.01, -time * 0.008);\n  float billow = 0.62 * abs(noise(puff) * 2.0 - 1.0) + 0.42 * abs(noise(puff.yx * 2.2 + 4.0) * 2.0 - 1.0) + 0.26 * abs(noise(puff * 4.7 + 9.0) * 2.0 - 1.0) + 0.1 * noise(puff.yx * 11.0);"],
    ["float body = smoothstep(0.5, 0.6, density);", "float body = smoothstep(0.47, 0.64, density);"],
    ["float horizonFade = smoothstep(0.0, 0.12, up);", "float horizonFade = smoothstep(0.0, 0.07, up);"],
  ];
  if (quality !== "low") {
    calls.push(["float under = smoothstep(0.55, 0.85, density) * 0.8;", "float under = smoothstep(-0.12, 0.2, cumulus(low + vec2(-0.16, -0.11)) - density + 0.35 * (density - 0.6));"]);
    calls.push(["float upper = cumulus(low - normalize(plane + vec2(0.0001)) * 0.35);", "float upper = cumulus(low + vec2(-0.16, -0.11)) + 0.35 * (density - 0.6);"]);
    calls.push(["float under = smoothstep(-0.02, 0.12, upper - density);", "float under = smoothstep(-0.12, 0.2, upper - density);"]);
  }
  for (const call of calls) {
    material.fragmentShader = material.fragmentShader.replace(call[0], call[1]);
  }
  material.needsUpdate = true;
}

/* ------------------------------------------------------------------ */
/* The lake                                                             */
/* ------------------------------------------------------------------ */

// The grid lines of the lake along one axis, wider and wider away from 0.
function lakeLines(from, to, cell) {
  const lines = [0];
  let step = cell;
  while (lines[lines.length - 1] < to) {
    lines.push(Math.min(to, lines[lines.length - 1] + step));
    if (lines[lines.length - 1] > 60) {
      step *= 1.3;
    }
  }
  step = cell;
  while (lines[0] > from) {
    lines.unshift(Math.max(from, lines[0] - step));
    if (lines[0] < -110) {
      step *= 1.3;
    }
  }
  return lines;
}

// The lowest land in one cell of the lake, looked for all over it, as the far
// cells are long.
function lowestIn(ground, left, right, near, far) {
  let lowest = Infinity;
  const steps = Math.min(8, Math.max(2, Math.ceil((right - left) / 16)));
  for (let across = 0; across <= steps; across += 1) {
    for (let back = 0; back <= 3; back += 1) {
      const pointX = left + (right - left - 0.01) * across / steps;
      const pointZ = near + (far - near - 0.01) * back / 3;
      lowest = Math.min(lowest, ground.heightAt(pointX, pointZ));
    }
  }
  return lowest;
}

// The lake is far bigger than the pond's sheet of water, so this one takes its
// place, in the same material without the pond's near shore. Returns { mesh,
// follow(scene) }; follow() keeps up with the pond's own water.
function makeLake(THREE, quality, ground) {
  const cell = countFor(quality, 4.2, 6.4, 13);
  const xs = lakeLines(-LAKE_REACH, LAKE_REACH, cell);
  const zs = lakeLines(-440, 74, cell);
  const positions = [];
  const indices = [];
  for (const pointZ of zs) {
    for (const pointX of xs) {
      positions.push(pointX, 0, pointZ);
    }
  }
  for (let row = 0; row < zs.length - 1; row += 1) {
    for (let column = 0; column < xs.length - 1; column += 1) {
      const lowest = lowestIn(ground, xs[column], xs[column + 1], zs[row], zs[row + 1]);
      if (lowest > LAKE_LEVEL + 0.6 || Math.max(Math.abs(xs[column]), Math.abs(xs[column + 1])) > LAKE_REACH) {
        continue;
      }
      const here = row * xs.length + column;
      indices.push(here, here + xs.length, here + 1, here + 1, here + xs.length, here + xs.length + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  mesh.name = "around-lake";
  mesh.frustumCulled = false;
  let source = null;

  // Makes the material out of the pond's own, whose shore it leaves out.
  function takeMaterial(material) {
    const old = mesh.material;
    function openWater(shader) {
      return shader
        .replace(/float waterShoreDistance\(vec2 point\) \{/, "float waterShoreDistance(vec2 point) {\n  return 40.0;")
        .replace(/float waterNearShore\(vec2 point\) \{/, "float waterNearShore(vec2 point) {\n  return 0.0;");
    }
    const fragment = openWater(material.fragmentShader)
      // Deep blue from above and near by, pale grey-teal with the distance.
      .replace("float fogAmount =", "gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.018, 0.052, 0.112) * clamp(gl_FragColor.g * 9.0, 0.35, 1.1), 0.55 * smoothstep(0.08, 0.5, toCamera.y));\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.135, 0.235, 0.285) * clamp(0.6 + gl_FragColor.g * 3.0, 0.6, 1.4), 0.72 * smoothstep(40.0, 230.0, distanceToCamera));\n  float fogAmount =");
    mesh.material = new THREE.ShaderMaterial({ uniforms: material.uniforms, vertexShader: openWater(material.vertexShader), fragmentShader: fragment, defines: Object.assign({}, material.defines), side: THREE.DoubleSide });
    old.dispose();
  }

  // Finds the pond's water once it is there, puts it away, follows its quality.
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
/* What is under a place                                                */
/* ------------------------------------------------------------------ */

// The top of one solid thing at a place, or null beside it. `floor` is a flat top
// (a stone, a roof), a hull ({ isHull, from, to, radius }) or the hill's crown.
function topOf(floor, pointX, pointZ) {
  if (floor.isCrown === true) {
    return crownTopAt(pointX, pointZ);
  }
  if (floor.isHull === true) {
    const wayX = floor.to[0] - floor.from[0];
    const wayZ = floor.to[2] - floor.from[2];
    const along = ((pointX - floor.from[0]) * wayX + (pointZ - floor.from[2]) * wayZ) / (wayX * wayX + wayZ * wayZ);
    if (along < 0 || along > 1) {
      return null;
    }
    const aside = Math.hypot(pointX - floor.from[0] - wayX * along, pointZ - floor.from[2] - wayZ * along);
    if (aside > floor.radius * 0.92) {
      return null;
    }
    return floor.from[1] + (floor.to[1] - floor.from[1]) * along + Math.sqrt(floor.radius * floor.radius - aside * aside);
  }
  const sideX = pointX - floor.x;
  const sideZ = pointZ - floor.z;
  const across = Math.abs(sideX * Math.cos(floor.turn) - sideZ * Math.sin(floor.turn)) / floor.halfWide;
  const deep = Math.abs(sideX * Math.sin(floor.turn) + sideZ * Math.cos(floor.turn)) / floor.halfDeep;
  if (floor.isRound && across * across + deep * deep < 1) {
    return floor.top;
  }
  if (!floor.isRound && across < 1 && deep < 1) {
    return floor.top;
  }
  return null;
}

// Makes drynessAt(eye), 0 to 1: no rain falls in the hill's cave and in the hulls.
function makeDrynessAt(floors) {
  const hulls = floors.filter((floor) => {
    return floor.isHull === true;
  });
  return function drynessAt(eye) {
    // The cave's mouths hang over a little way in front of the hill's foot.
    if (eye.y > HILL_TOP - 3 && eye.y < HILL_TOP + 8 && CAVE.near(eye.x, eye.z).away < 5) {
      return smoothStep(-3.6, -1.4, insideOf(CROWN, eye.x, eye.z));
    }
    let dryness = 0;
    for (const hull of hulls) {
      const top = topOf(hull, eye.x, eye.z);
      if (top === null || eye.y > top || eye.y < top - hull.radius * 2.2) {
        continue;
      }
      // Dry from a step or two inside the torn end.
      const fromStart = Math.hypot(eye.x - hull.from[0], eye.z - hull.from[2]);
      const fromEnd = Math.hypot(eye.x - hull.to[0], eye.z - hull.to[2]);
      dryness = Math.max(dryness, smoothStep(0.3, 2.4, Math.min(fromStart, fromEnd)));
    }
    return dryness;
  };
}

// Makes groundAt(x, z, nearY). A roof or a hull only counts for those above it,
// so one can fly through the hulls.
function makeGroundAt(ground, floors) {
  const answer = { height: 0, kind: "none", still: undefined };
  // Sorted into squares of 16 m, so that few are looked at each time.
  const squares = new Map();
  for (const floor of floors) {
    let box = null;
    if (floor.isHull === true) {
      box = [Math.min(floor.from[0], floor.to[0]) - 3, Math.max(floor.from[0], floor.to[0]) + 3, Math.min(floor.from[2], floor.to[2]) - 3, Math.max(floor.from[2], floor.to[2]) + 3];
    } else {
      const reach = Math.hypot(floor.halfWide, floor.halfDeep);
      box = [floor.x - reach, floor.x + reach, floor.z - reach, floor.z + reach];
    }
    for (let column = Math.floor(box[0] / 16); column <= Math.floor(box[1] / 16); column += 1) {
      for (let row = Math.floor(box[2] / 16); row <= Math.floor(box[3] / 16); row += 1) {
        const key = column + ":" + row;
        if (!squares.has(key)) {
          squares.set(key, []);
        }
        squares.get(key).push(floor);
      }
    }
  }
  return function groundAt(pointX, pointZ, nearY) {
    let eyeHeight = 400;
    if (Number.isFinite(nearY)) {
      eyeHeight = nearY;
    }
    if (Math.max(Math.abs(pointX), Math.abs(pointZ)) >= LAND_REACH) {
      answer.kind = "none";
      answer.height = -60;
      return answer;
    }
    let height = ground.heightAt(pointX, pointZ);
    for (const floor of squares.get(Math.floor(pointX / 16) + ":" + Math.floor(pointZ / 16)) || []) {
      const top = topOf(floor, pointX, pointZ);
      // Rock is solid: whoever comes at it from the side rises over it.
      let room = 0.9;
      if (floor.isRound === true) {
        room = 3.6;
      }
      if (floor.isCrown === true && CAVE.near(pointX, pointZ).away > 8) {
        // All of the hill's crown is solid but for the cave.
        room = Infinity;
      }
      if (top !== null && top > height && top < eyeHeight + room) {
        height = top;
      }
    }
    answer.kind = "land";
    answer.height = height;
    if (height <= LAKE_LEVEL + 0.05) {
      answer.kind = "water";
      answer.height = LAKE_LEVEL;
    }
    return answer;
  };
}

/* ------------------------------------------------------------------ */
/* All of it                                                            */
/* ------------------------------------------------------------------ */

// Called by pond-world.js; see around-kit.js for what goes in and comes out.
export async function buildAround(THREE, options) {
  const { pond, onProgress } = options;
  const quality = contentQualityFor(options.quality);
  let isStill = options.isMotionReduced === true;
  const breathe = makePacer(options.rest);
  const random = seededRandom(SEED);
  const group = new THREE.Group();
  group.name = "around-mothyards";
  clearPond(pond);
  heapClouds(pond, quality);

  const wetness = { value: 0 };
  const surfaces = await paintSurfaces(THREE, quality, breathe);
  const ways = await paintWays(THREE, awayFromTracks, awayFromRoad, breathe);
  onProgress(0.2);
  const ground = await makeGround(quality, breathe);
  onProgress(0.4);

  const yard = makeYard(THREE, squareNamer(quality));
  const floors = [];
  // Dark spots on the ground: [x, z, reach, strength].
  const shadows = [];
  function isFree(pointX, pointZ, room) {
    return !isOnWreck(pointX, pointZ, room) && !isOnHouse(pointX, pointZ, room) && insidePlatform(pointX, pointZ) < -room - 1 && awayFromRoad(pointX, pointZ) > 4 + room && !isOnLowerBlocks(pointX, pointZ, room) && (pointZ < 280 || (CAVE.near(pointX, pointZ).away > 6 + room && insideOf(CROWN, pointX, pointZ) < -2 - room));
  }
  await addWrecks(yard, random, quality, ground, floors, shadows, breathe);
  await addHouses(yard, random, quality, ground, floors, shadows, breathe);
  await addRocks(yard, random, quality, ground, floors, isFree, breathe);
  await addCliffRocks(yard, random, quality, ground, floors, isFree, breathe);
  onProgress(0.6);
  await addLaunchPad(yard, random, quality, breathe);
  await addWall(yard, random, quality, ground, breathe);
  await addPlain(yard, random, quality, ground, breathe);
  addMountains(yard, quality);
  addFallenShips(yard, random, quality);
  await breathe();
  for (const floor of floors) {
    if (floor.isRound === true && floor.halfWide > 1.5) {
      shadows.push([floor.x - 1, floor.z - 0.8, floor.halfWide * 1.15, 0.4]);
    }
  }
  ground.lay(yard, function shadeAt(pointX, pointZ) {
    let light = 1;
    for (const spot of shadows) {
      const offX = pointX - spot[0];
      const offZ = pointZ - spot[1];
      const reach = Math.max(spot[2], ground.cell * 0.8);
      if (Math.abs(offX) < reach * 2 && Math.abs(offZ) < reach * 2) {
        light = Math.min(light, 1 - spot[3] * Math.exp(-(offX * offX + offZ * offZ) / (reach * reach)));
      }
    }
    return light;
  });
  await breathe();
  for (const mesh of yard.build(makeSolidMaterial(THREE, { surfaces, ways, wetness }))) {
    group.add(mesh);
  }
  onProgress(0.8);
  await breathe();
  const lake = makeLake(THREE, quality, ground);
  group.add(lake.mesh);
  lake.follow(pond.group.parent);
  await breathe();
  const sway = makeSwayUniforms();
  await addPlants(THREE, { group, random, quality, ground, sway, isFree, awayFromStart, floors, breathe });
  onProgress(1);

  const sky = pond.sky.uniforms;
  // The game's sky here: clear blue overhead, cream clouds with grey-violet sides.
  const blue = new THREE.Color("#6d96c6");
  const paleBlue = new THREE.Color("#a9c3d6");
  const cream = new THREE.Color("#f6efe2");
  const violet = new THREE.Color("#97a0b4");
  return {
    group,
    sheets: [],
    groundAt: makeGroundAt(ground, floors),
    groundReach: LAND_REACH,
    drynessAt: makeDrynessAt(floors),
    // Moves the leaves, wets the stone and heaps the clouds. `weather` is
    // weather.js's snapshot, or null for a clear day.
    update(seconds, weather) {
      lake.follow(group.parent);
      sway.swayTime.value = seconds;
      if (isStill) {
        sway.swayTime.value = 0;
      }
      let rain = 0;
      let gust = 0;
      let cloudiness = 0;
      if (weather !== null && weather !== undefined) {
        if (Number.isFinite(weather.wetness)) {
          rain = weather.wetness;
        }
        if (Number.isFinite(weather.cloudiness)) {
          cloudiness = weather.cloudiness;
        }
        if (weather.wind !== undefined && Number.isFinite(weather.wind.gust)) {
          gust = weather.wind.gust;
        }
      }
      wetness.value = rain;
      sway.swayRain.value = rain;
      sway.swayGust.value = gust;
      // Heaps of cream cloud with blue between them, all round (pictures 01 to 04).
      const clear = 1 - smoothStep(0.2, 0.9, cloudiness);
      sky.cumulusAmount.value = Math.max(sky.cumulusAmount.value, 0.92 * clear);
      sky.cloudCoverage.value = 0.1 + 0.5 * clear;
      sky.zenithColour.value.lerp(blue, 0.8 * clear);
      sky.horizonColour.value.lerp(paleBlue, 0.7 * clear);
      sky.cloudLit.value.lerp(cream, clear);
      sky.cloudShade.value.lerp(violet, clear);
    },
    // Thins the grass out on a device that turns out to be slow.
    setQuality(nextQuality) {
      if (nextQuality !== "low") {
        return;
      }
      group.traverse(function thinOut(object) {
        if (object.name === "around-grass" || object.name === "around-bushes") {
          object.count = Math.ceil(object.count * 0.4);
        }
      });
    },
    setMotionReduced(flag) {
      isStill = flag;
    },
    dispose() {
      // The lake's uniforms are the pond's own, so only its material goes.
      disposeAround(group);
    },
  };
}
