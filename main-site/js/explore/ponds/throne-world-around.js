// Explore: the swamp all the way round the Miasma's lake.
//
// Everything follows pictures of the real place: the pale cliff with its
// hanging roof and thicket at the left, the gangway, the lily bed with the pale
// pillars, the low bank with its ghostly trees, the giant trunk and the curved
// ruin wall behind the raft, the road with the leaning gate tower and the spiky
// ruin, and the pyramids, needle mesas and castle far off in the green sky.
// The flat pictures of cliff, thicket and trees that Fishing shows from the
// raft are put away here and built again in the round.

import { WATER_LEVEL, fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { countFor } from "../../fishing/scene-parts.js";
import { joinGeometries, makeCardMaterial, makeGrassMaterial, makeReedGeometry, makeSwayUniforms, makeTuftGeometry, placeMany } from "../../fishing/scene-plants.js";
import { keepCardNormals } from "../../fishing/ponds/edz-backdrop.js";
import {
  EDGE_DEPTH, contentQualityFor, disposeAround, distanceToPath, findGround, findSheets, makeGroundAt, makeLand, makePacer, makePile,
  placeInSectors, scatter, settleOnSunkEdge, sinkAtEdge,
} from "./around-kit.js";
import { LOOK, NO_SHEEN, ghostFarLeaves, makePoolTexture, makeSprayTexture, makeSwampMaterial, makeVeilTexture } from "./throne-world-around-look.js";
import { addOuterSwamp, makeSky, makeSkyline, makeStreaks } from "./throne-world-around-far.js";
import { MESAS, addRock, behindLip, lipPoints, makeBoulder, makeTops } from "./throne-world-around-rock.js";
import { layMist, makeMistBanks } from "./throne-world-around-mist.js";
import { DRUM, SPIKES, TOWER, addWorks, gangwayTop } from "./throne-world-around-ruin.js";
import { findWaterline, makeLilies, putAwayLilies } from "./throne-world-around-water.js";
import { addGiantTrunk, addMangrove, addRootMat, addTree, makeLeafClumps, makeLimb, makeVeils } from "./throne-world-around-trees.js";

const FULL_TURN = Math.PI * 2;
const SEED = 377;
// How high the water of the swamp's pools stands: a little above the lake's.
const POOL_LEVEL = -0.1;

// The red-brown road: from the foot of the cliff past the giant trunk and the
// curved wall to the gate tower, and the way up to it from the raft.
const ROAD = [[-19, 2], [-19.5, 8], [-15, 14], [-3, 25], [10, 29], [24, 34], [38, 47], [50, 60], [62, 72], [74, 90]];
const RAFT_WAY = [[0, 3], [2, 14], [6, 27]];
// The giant trunk beside the raft.
const GIANT = { x: -11.8, z: 10.4 };
// The open pool with the lily bed, right of the raft.
const LAGOON = { x: 22.5, z: 11.5, radiusX: 11, radiusZ: 9 };
// The low bank at the right of the lake: x, z, height.
const BANK = [[2, -78, 0], [14, -80, 2.4], [26, -82, 4], [46, -81, 4.8], [70, -72, 4.4], [90, -56, 5], [101, -36, 4.2], [104, -14, 3.4], [99, 3, 1.6]];

/* ------------------------------------------------------------------ */
/* The land                                                             */
/* ------------------------------------------------------------------ */

// How far a place is from the road and the way up to it.
function roadDistance(pointX, pointZ) {
  return Math.min(distanceToPath(ROAD, pointX, pointZ), distanceToPath(RAFT_WAY, pointX, pointZ) + 0.9);
}

// How far inside the lily pool a place is: 1 in the middle, 0 at its rim.
function lagoonShare(pointX, pointZ) {
  const wander = 0.35 * (fractalNoise(pointX * 0.13 + 4, pointZ * 0.13 + 4, SEED + 6, 2) - 0.5);
  return 1 + wander - Math.hypot((pointX - LAGOON.x) / LAGOON.radiusX, (pointZ - LAGOON.z) / LAGOON.radiusZ);
}

// How wet the swamp is at a place: over 0.5 there is a pool.
function poolShare(pointX, pointZ) {
  const broad = fractalNoise(pointX * 0.045 + 12, pointZ * 0.045 + 70, SEED + 5, 3) + 0.1;
  let dry = Math.min(roadDistance(pointX, pointZ) / 3.4 - 0.5, Math.hypot(pointX - GIANT.x, pointZ - GIANT.z) / 3 - 1.4);
  dry = Math.min(dry, Math.abs(Math.hypot(pointX - DRUM.x, pointZ - DRUM.z) - DRUM.radius) / 3 - 0.6, Math.hypot(pointX - TOWER.x, pointZ - TOWER.z) / 5 - 1.4);
  const wet = broad * smoothStep(-0.4, 1.2, dry) * smoothStep(4, 11, pointZ) * smoothStep(0.13, 0.27, insideRim(pointX, pointZ));
  return Math.max(wet, 0.42 + 0.7 * lagoonShare(pointX, pointZ) * smoothStep(3.5, 5.5, pointZ));
}

// The height of the swamp: hummocks, pools between them, and a road that is
// trodden flat.
function landHeight(pointX, pointZ) {
  const pool = smoothStep(0.45, 0.58, poolShare(pointX, pointZ));
  const swell = 1.7 * fractalNoise(pointX * 0.026 + 8, pointZ * 0.026 + 5, SEED + 1, 3);
  const hummock = 0.75 * fractalNoise(pointX * 0.19, pointZ * 0.19, SEED + 2, 4);
  const away = roadDistance(pointX, pointZ);
  // The land beside the road stands a little higher than the road.
  const verge = 0.55 * smoothStep(1.6, 3.4, away) * smoothStep(9, 4, away) * fractalNoise(pointX * 0.3 + 3, pointZ * 0.3 + 3, SEED + 3, 2);
  let height = (0.02 + swell * 0.75 + hummock + verge) * (1 - pool) - 0.75 * pool;
  const road = 1 - smoothStep(1, 3.6, away);
  const rut = 0.12 * fractalNoise(pointX * 0.6, pointZ * 0.6, SEED + 4, 2);
  height += (0.42 + rut - height) * road;
  const yard = 1 - smoothStep(6, 13, Math.hypot(pointX - TOWER.x, pointZ - TOWER.z));
  return height + (0.7 - height) * yard;
}

// The height of the pools' water, which sinks with the land at the rim.
function poolHeight(pointX, pointZ) {
  // None shows right behind the raft.
  const raft = smoothStep(12, 6, Math.abs(pointX)) * smoothStep(12, 6, pointZ);
  return EDGE_DEPTH + (POOL_LEVEL - 0.6 * raft - EDGE_DEPTH) * rimShare(pointX, pointZ);
}

// Takes the triangles out of the land that lie well under the pools or the
// mist, where nobody sees them.
function leaveOutHidden(geometry) {
  const position = geometry.getAttribute("position");
  const kept = [];
  for (let corner = 0; corner < geometry.index.count; corner += 3) {
    let isHidden = true;
    for (let step = 0; step < 3; step += 1) {
      const vertex = geometry.index.getX(corner + step);
      if (position.getZ(vertex) < 12 || position.getY(vertex) > -0.95 && position.getY(vertex) > poolHeight(position.getX(vertex), position.getZ(vertex)) - 0.2) {
        isHidden = false;
      }
    }
    if (!isHidden) {
      kept.push(geometry.index.getX(corner), geometry.index.getX(corner + 1), geometry.index.getX(corner + 2));
    }
  }
  geometry.setIndex(kept);
}

// Dull, mossy ground: darker where it is damp, red-brown on the road, with
// bright yellow moss along its edges.
function landTint(pointX, pointZ) {
  const damp = smoothStep(0.34, 0.5, poolShare(pointX, pointZ));
  const away = roadDistance(pointX, pointZ);
  const patch = fractalNoise(pointX * 0.24 + 3, pointZ * 0.24 + 9, SEED + 8, 3);
  const road = smoothStep(3.4, 1.2, away + (patch - 0.5) * 3);
  // Bare brown mud round the raft and the foot of the giant trunk.
  const mud = smoothStep(17, 9, Math.hypot(pointX + 5, (pointZ - 3) * 0.9) + (patch - 0.5) * 12);
  const yellow = smoothStep(0.46, 0.62, patch) * smoothStep(11, 2, away) * (1 - damp);
  const light = 0.5 + 0.62 * fractalNoise(pointX * 0.16 + 21, pointZ * 0.16 + 2, SEED + 9, 3) - 0.28 * damp;
  const colour = [light * 0.72, light * 0.76, light * 0.52];
  // The low bank across the lake is brown and bare.
  const bare = smoothStep(-30, -50, pointZ) * smoothStep(-10, 8, pointX) + smoothStep(80, 95, pointX) * smoothStep(12, 0, pointZ);
  const target = [[0.95, 0.7, 0.9], [1.6, 1.6, 0.62], [0.74, 0.56, 0.86], [0.38, 0.42, 0.22]];
  for (let channel = 0; channel < 3; channel += 1) {
    colour[channel] += (light * target[3][channel] - colour[channel]) * Math.min(1, bare) * 0.8;
    colour[channel] += (light * target[2][channel] - colour[channel]) * mud * 0.85;
    colour[channel] += (light * target[0][channel] - colour[channel]) * road;
    colour[channel] += (light * target[1][channel] - colour[channel]) * yellow * 0.85;
  }
  // Where the land goes under the mist it is as pale as the mist.
  const rim = 1 - smoothStep(0.3, 0.75, rimShare(pointX, pointZ));
  return colour.map(function pale(value, channel) {
    return value + ([1.1, 1.25, 1.2][channel] - value) * rim;
  });
}

// The shape of the shores: the pond's own ground made less even, with tongues
// of mud and small bays, an islet in front of the lily pool and the long low
// bank at the right. The shore under the raft stays as it is.
function reshape(pointX, pointZ, height) {
  const isAway = smoothStep(8, 15, Math.abs(pointX) + Math.max(0, -pointZ - 12) * 2);
  let shaped = height;
  // Bays and tongues along the near shore.
  const near = smoothStep(-15, -4, pointZ) * smoothStep(3, 1.5, pointZ) * isAway;
  shaped += near * (fractalNoise(pointX * 0.12 + 60, pointZ * 0.14 + 60, SEED + 31, 3) - 0.47) * 2.4;
  // The mud where the gangway ends, and the islet before the lily pool.
  const mud = 1 - Math.hypot((pointX + 18) / 7, (pointZ + 1.5) / 4.5);
  shaped = Math.max(shaped, -0.75 + 1.3 * smoothStep(0, 0.8, mud));
  const islet = 1 - Math.hypot((pointX - 25) / 6, (pointZ + 9) / 3);
  shaped = Math.max(shaped, -0.75 + 1.25 * smoothStep(0, 0.7, islet));
  // Firm mud beside the raft.
  const beside = smoothStep(7.5, 9.5, Math.abs(pointX)) * smoothStep(20, 15, Math.abs(pointX)) * smoothStep(-2.6, -1, pointZ) * smoothStep(3, 1.5, pointZ);
  shaped += (Math.max(shaped, 0.12) - shaped) * beside;
  // The mud comes up to the underside of the planks behind the raft, or a wet
  // black ditch would lie there.
  const behindRaft = smoothStep(-1.4, -0.2, pointZ) * smoothStep(13, 11, Math.abs(pointX));
  shaped += (Math.max(shaped, -0.07) - shaped) * behindRaft;
  // No bay reaches behind the lake's own water.
  shaped += (Math.max(shaped, 0.02) - shaped) * smoothStep(-2.2, -0.9, pointZ) * isAway;
  // The far shore wanders in and out too.
  const far = smoothStep(-66, -80, pointZ) * smoothStep(2, 0.6, Math.abs(height));
  shaped += far * (fractalNoise(pointX * 0.075 + 15, pointZ * 0.075 + 15, SEED + 37, 3) - 0.46) * 3.4;
  // Firm ground behind the low bank: no puddles there.
  const behindBank = smoothStep(-84, -91, pointZ) * smoothStep(8, 24, pointX);
  shaped += (Math.max(shaped, 0.2 + 1.1 * fractalNoise(pointX * 0.07 + 30, pointZ * 0.07 + 30, SEED + 35, 3)) - shaped) * behindBank;
  // The bank, in smooth, layered steps.
  let nearest = Infinity;
  let crest = 0;
  for (let index = 0; index < BANK.length - 1; index += 1) {
    const from = BANK[index];
    const acrossX = BANK[index + 1][0] - from[0];
    const acrossZ = BANK[index + 1][1] - from[1];
    const along = Math.min(1, Math.max(0, ((pointX - from[0]) * acrossX + (pointZ - from[1]) * acrossZ) / (acrossX * acrossX + acrossZ * acrossZ)));
    const away = Math.hypot(pointX - from[0] - acrossX * along, pointZ - from[1] - acrossZ * along);
    if (away < nearest) {
      nearest = away;
      crest = from[2] + (BANK[index + 1][2] - from[2]) * along;
    }
  }
  if (nearest < 15) {
    const rough = fractalNoise(pointX * 0.09 + 80, pointZ * 0.09 + 80, SEED + 33, 3);
    const rise = smoothStep(14, 2, nearest + (rough - 0.5) * 7);
    // Small bites and tongues all along its waterline.
    const bites = (fractalNoise(pointX * 0.24 + 44, pointZ * 0.24 + 44, SEED + 34, 2) - 0.5) * 1.7;
    let level = -1.6 + bites * rise * (1 - rise) * 4 + rise * (crest + 1.6) * (0.75 + 0.5 * rough);
    const steps = level / 0.9;
    level = (Math.floor(steps) + smoothStep(0.35, 0.8, steps - Math.floor(steps))) * 0.9;
    shaped = Math.max(shaped, level);
  }
  return shaped;
}

// How far inside the rim of the map a place is: 0 on the rim, about 1 in the
// middle, below 0 outside. The rim is a wandering oval, so that from above the
// place is an island in the mist and not a square of ground.
function insideRim(pointX, pointZ) {
  const outX = pointX / 128;
  const outZ = (pointZ + 38) / 160;
  const angle = Math.atan2(outZ, outX);
  // The road, the gate tower and the spiky ruin keep firm ground.
  const firm = smoothStep(0.3, 0.75, Math.cos(angle - 0.85));
  const wander = 1 - 0.2 * (1 - firm) * fractalNoise(Math.cos(angle) * 2.1 + 20, Math.sin(angle) * 2.1 + 20, SEED + 14, 3);
  const out = Math.pow(Math.pow(Math.abs(outX), 2.5) + Math.pow(Math.abs(outZ), 2.5), 0.4);
  // Small bites out of the edge, or it would show as a ruled line.
  return wander - out + 0.05 * (fractalNoise(pointX * 0.11 + 50, pointZ * 0.11 + 50, SEED + 15, 3) - 0.5);
}

// 1 on the map and 0 at its rim, where the ground is under the mist.
function rimShare(pointX, pointZ) {
  return smoothStep(0, 0.16, insideRim(pointX, pointZ));
}

// Thick mist along that wandering rim, in the fog's own live `colour`. The sea
// of mist round every map is a plain ring and thins out further off than this
// rim, so the sunk edges of ground and water would show through it as squares.
// The ground itself turns into mist before it gets there: see mistyGround.
function makeRimMist(THREE, colour, quality) {
  // How far inside the rim each row lies, metres further out, height, cover.
  const rows = [[0.15, 0, -0.7, 0], [0.1, 0, -0.62, 0.7], [0.045, 0, -0.56, 1], [0.015, 30, -0.54, 1], [0.015, 70, -0.54, 1]];
  const steps = countFor(quality, 120, 96, 64);
  const positions = [];
  const colours = [];
  const indices = [];
  // The furthest place in a direction that still lies `inside` the rim.
  function reachOf(cosine, sine, inside) {
    let away = 230;
    while (away > 40 && insideRim(cosine * away, sine * away - 38) < inside) {
      away -= 1;
    }
    return away;
  }
  for (let step = 0; step <= steps; step += 1) {
    const angle = ((step % steps) / steps) * FULL_TURN;
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    for (let row = 0; row < rows.length; row += 1) {
      const away = reachOf(cosine, sine, rows[row][0]) + rows[row][1];
      positions.push(cosine * away, rows[row][2], sine * away - 38);
      colours.push(1, 1, 1, rows[row][3]);
      if (step < steps && row < rows.length - 1) {
        const first = step * rows.length + row;
        const next = first + rows.length;
        indices.push(first, next, first + 1, first + 1, next, next + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 4));
  geometry.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  material.color = colour;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-rim-mist";
  mesh.renderOrder = 1.45;
  return mesh;
}

// The pond with its shores reshaped and its ground let down past that rim.
function withRim(pond) {
  return Object.assign({}, pond, {
    heightAt(pointX, pointZ) {
      return EDGE_DEPTH + (reshape(pointX, pointZ, pond.heightAt(pointX, pointZ)) - EDGE_DEPTH) * rimShare(pointX, pointZ);
    },
  });
}

// Lets the corners of the pond's own ground down the same way and gives them
// the colours of the new land, but for the shade under the raft. The mesh
// belongs to this world alone, so Fishing never sees it.
function sinkGroundRim(pond) {
  const positions = findGround(pond).geometry.getAttribute("position");
  const colours = findGround(pond).geometry.getAttribute("color");
  for (let index = 0; index < positions.count; index += 1) {
    const share = rimShare(positions.getX(index), positions.getZ(index));
    positions.setY(index, EDGE_DEPTH + (reshape(positions.getX(index), positions.getZ(index), positions.getY(index)) - EDGE_DEPTH) * share);
    const pointX = positions.getX(index);
    const pointZ = positions.getZ(index);
    const away = Math.max(smoothStep(5.5, 8, Math.abs(pointX)), smoothStep(-1.2, 0.6, pointZ));
    const tint = landTint(pointX, pointZ);
    colours.setXYZ(index, colours.getX(index) + (tint[0] - colours.getX(index)) * away, colours.getY(index) + (tint[1] - colours.getY(index)) * away, colours.getZ(index) + (tint[2] - colours.getZ(index)) * away);
  }
  colours.needsUpdate = true;
  positions.needsUpdate = true;
}

// Keeps a share between 0 and 1.
function clampShare(share) {
  return Math.min(1, Math.max(0, share));
}

// Fishing cuts away all of the pond's own ground but the patch round the raft.
// This lays the shores all round the lake again, on that ground's own corners
// (every other row, or fewer), leaving out the deep bed. Returns { mesh,
// heightAt(x, z), match(landMesh) }: match() reads the corners again after the border has sunk
// and gives this mesh and the land behind the same light along their seam.
function makeShores(THREE, pond, quality) {
  const ground = findGround(pond);
  const source = ground.geometry.getAttribute("position");
  let columnCount = 1;
  while (columnCount < source.count && source.getZ(columnCount) === source.getZ(0)) {
    columnCount += 1;
  }
  const rowCount = Math.round(source.count / columnCount);
  const rows = [0];
  while (rows[rows.length - 1] < rowCount - 1) {
    const last = rows[rows.length - 1];
    let stride = countFor(quality, 3, 3, 6);
    if (source.getZ(last * columnCount) > -6) {
      stride = countFor(quality, 8, 6, 8);
    }
    rows.push(Math.min(rowCount - 1, last + stride));
  }
  const positions = new Float32Array(rows.length * columnCount * 3);
  const colours = new Float32Array(positions.length).fill(1);
  function readCorners() {
    for (let row = 0; row < rows.length; row += 1) {
      for (let column = 0; column < columnCount; column += 1) {
        const from = rows[row] * columnCount + column;
        const to = (row * columnCount + column) * 3;
        positions[to] = source.getX(from);
        positions[to + 1] = source.getY(from);
        positions[to + 2] = source.getZ(from);
        colours.set(landTint(positions[to], positions[to + 2]), to);
      }
    }
  }
  readCorners();
  // True for a corner of the patch that Fishing kept.
  function isKept(corner) {
    const z = positions[corner * 3 + 2];
    return z < 0.1 && z > -11.8 && Math.abs(positions[corner * 3]) < 6.8 - z * 1.4;
  }
  const indices = [];
  for (let row = 0; row < rows.length - 1; row += 1) {
    for (let column = 0; column < columnCount - 1; column += 1) {
      const near = row * columnCount + column;
      const far = near + columnCount;
      const corners = [near, near + 1, far, far + 1];
      const highest = Math.max(...corners.map(function height(corner) {
        return positions[corner * 3 + 1];
      }));
      if (highest < WATER_LEVEL - 1.1 || corners.every(isKept)) {
        continue;
      }
      indices.push(near, near + 1, far, near + 1, far + 1, far);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  let material = ground.material;
  if (Array.isArray(material)) {
    material = material[0];
  }
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-shores";
  mesh.receiveShadow = true;

  // The number of the last place in a list that `isPassed` still says yes to.
  function lastPassed(count, isPassed) {
    let low = 0;
    let high = count - 2;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (isPassed(middle)) {
        low = middle;
      } else {
        high = middle - 1;
      }
    }
    return low;
  }

  // The height of the triangle that is really drawn at a place. The steps in
  // the bank are finer than this mesh, so the pond's own height won't do. In
  // the patch that Fishing kept it does.
  function heightAt(pointX, pointZ) {
    if (pointZ < 0.1 && pointZ > -11.8 && Math.abs(pointX) < 6.8 - pointZ * 1.4) {
      return pond.heightAt(pointX, pointZ);
    }
    const isRising = positions[3] > positions[0];
    const column = lastPassed(columnCount, function isBefore(place) {
      return (positions[place * 3] <= pointX) === isRising;
    });
    const isNearing = positions[columnCount * 3 + 2] > positions[2];
    const row = lastPassed(rows.length, function isBefore(place) {
      return (positions[place * columnCount * 3 + 2] <= pointZ) === isNearing;
    });
    const first = (row * columnCount + column) * 3;
    const beside = first + 3;
    const behind = first + columnCount * 3;
    const across = clampShare((pointX - positions[first]) / (positions[beside] - positions[first]));
    const back = clampShare((pointZ - positions[first + 2]) / (positions[behind + 2] - positions[first + 2]));
    if (across + back <= 1) {
      return positions[first + 1] + (positions[beside + 1] - positions[first + 1]) * across + (positions[behind + 1] - positions[first + 1]) * back;
    }
    const last = behind + 3;
    return positions[last + 1] + (positions[behind + 1] - positions[last + 1]) * (1 - across) + (positions[beside + 1] - positions[last + 1]) * (1 - back);
  }

  return {
    mesh,
    heightAt,
    match(landMesh) {
      readCorners();
      geometry.getAttribute("position").needsUpdate = true;
      geometry.computeVertexNormals();
      geometry.computeBoundingSphere();
      landMesh.geometry.computeVertexNormals();
      const own = geometry.getAttribute("normal");
      const other = landMesh.geometry.getAttribute("normal");
      const landColours = landMesh.geometry.getAttribute("color");
      const normal = new THREE.Vector3();
      const second = new THREE.Vector3();
      for (let column = 0; column < columnCount; column += 1) {
        normal.fromBufferAttribute(own, column);
        second.fromBufferAttribute(other, column);
        normal.add(second);
        if (normal.lengthSq() < 0.0001) {
          normal.set(0, 1, 0);
        }
        normal.normalize();
        own.setXYZ(column, normal.x, normal.y, normal.z);
        other.setXYZ(column, normal.x, normal.y, normal.z);
        // The kit gave the land's first row the old ground's plain colour.
        landColours.setXYZ(column, colours[column * 3], colours[column * 3 + 1], colours[column * 3 + 2]);
      }
      landColours.needsUpdate = true;
      own.needsUpdate = true;
      other.needsUpdate = true;
    },
  };
}

/* ------------------------------------------------------------------ */
/* What grows                                                           */
/* ------------------------------------------------------------------ */

// Where the trees stand. `spots` are placed by hand: [x, z, size, light]; a
// light over 1 is a ghostly, pale tree in the mist.
const TALL_TREES = [
  // The two straight ones beside the ruin's wall, then along the road.
  [30, 36, 1.15, 0.8], [35, 33, 1.3, 0.72], [-14, 33, 0.95, 0.8], [27, 24, 0.8, 0.85], [-27, 44, 1.2, 0.8], [56, 40, 1.1, 0.8], [52, 74, 0.9, 0.8], [76, 70, 1.05, 0.8], [2, 88, 1.2, 0.9], [-52, 56, 1, 0.9], [66, 20, 1.1, 0.9], [-9, 24, 0.7, 0.8],
  // The ghostly ones on the bank at the right.
  [21, -83, 0.72, 1.85], [24.5, -84, 0.95, 1.8], [30, -85, 0.6, 1.95], [43, -81, 1.05, 1.75], [47, -83, 0.8, 1.9], [62, -79, 0.6, 1.9], [66.5, -76, 0.9, 1.8], [78, -69, 0.66, 1.8], [84, -63, 0.9, 1.6], [94, -50, 0.75, 1.6], [101, -36, 0.95, 1.5], [104, -20, 0.7, 1.5], [102, -6, 0.9, 1.4],
  // On top of the cliff and out in the mist to the left.
  [-34, -10, 0.55, 0.62], [-31, -26, 0.5, 0.62], [-22, -44, 0.52, 0.66], [-42, 8, 0.6, 0.66], [-13, -56, 0.5, 0.75], [-36, -34, 0.6, 0.66], [-66, -62, 1.05, 1.1], [-78, -16, 1.1, 1], [-30, -88, 1, 1.4], [-88, 26, 0.95, 1.1],
];
const MANGROVES = [
  [9.5, 31, 1.05, 0.85], [31, -10.5, 0.72, 0.8], [-17.6, -4.6, 0.62, 0.7], [18.4, 24.4, 0.85, 0.8], [36, 28.5, 0.9, 0.8], [-4, 16.5, 0.7, 0.75], [17.4, 3, 0.62, 0.8], [46, -6, 1.1, 0.95], [60, -14, 1.2, 1.15], [-33, 40, 1.1, 0.85], [70, 8, 1.1, 1], [44, 57, 0.9, 0.85], [-30, 30, 0.9, 0.8],
];
// Places people look out from, where no shrub may stand in the way: x, z, how
// far it stays clear. The first is before the lily pool.
const OUTLOOKS = [[13.5, 9, 4.8], [-4.5, 5.5, 4], [5, 25.5, 4], [49, 60.5, 4], [30, -53, 4], [-13, -12, 3]];
// Broken stumps: [x, z, size].
const STUMPS = [[4.6, 32, 0.9], [20.6, 32.4, 0.7], [36.4, 40.6, 1.1], [47, 50, 1.2], [57, 66, 1], [15, 20.5, 0.6], [-24, 26, 1], [66, 84, 1.1], [40, -14, 0.8], [-6.5, 28, 0.5]];

// Everything that grows and stands on the ground. `groundHeight(x, z)` is the
// height of whatever is there, water or not.
async function addPlants(THREE, parts) {
  const { group, random, quality, pond, land, tops, sway, workMaterial, stillLeaves, stillVeils, lip, breathe } = parts;

  // The top of the rock there, or null.
  function rockTop(pointX, pointZ) {
    return tops.topAt(pointX, pointZ, Infinity);
  }
  // The land alone, without the rock on it.
  function bareHeight(pointX, pointZ) {
    if (land.isInside(pointX, pointZ)) {
      return land.heightAt(pointX, pointZ);
    }
    return sinkAtEdge(pointX, pointZ, pond.heightAt(pointX, pointZ));
  }
  function groundHeight(pointX, pointZ) {
    let height = bareHeight(pointX, pointZ);
    const top = rockTop(pointX, pointZ);
    if (top !== null && top > height) {
      height = top;
    }
    return height;
  }
  // The water in front of the raft stays open: the view everybody arrives to.
  function isOpenWater(pointX, pointZ) {
    return pointZ < 3 && pointX > -26 && pointX < 20 - pointZ * 0.5 && pointZ > -84;
  }
  // True where nothing is built and nobody walks.
  function isFreeLand(pointX, pointZ) {
    return roadDistance(pointX, pointZ) > 2.4 && Math.abs(Math.hypot(pointX - DRUM.x, pointZ - DRUM.z) - DRUM.radius) > 2.6 && Math.hypot(pointX - TOWER.x, pointZ - TOWER.z) > 13 && Math.hypot(pointX - GIANT.x, pointZ - GIANT.z) > 5.5 && distanceToPath([SPIKES.from, SPIKES.to], pointX, pointZ) > 2.6;
  }

  const sprayMaterial = layMist(ghostFarLeaves(keepCardNormals(makeCardMaterial(THREE, makeSprayTexture(THREE, quality, random), sway, 0.004, "around-spray")), "spray"), "spray");
  const mossMaterial = layMist(keepCardNormals(makeCardMaterial(THREE, makeVeilTexture(THREE, random), sway, 0.006, "around-veils")), "veils");

  // One stand of trees: a tree built once and placed at every spot.
  function placeStand(tree, spots) {
    const items = [];
    for (const spot of spots) {
      const [pointX, pointZ, size, light] = spot;
      const height = Math.max(-1.7, groundHeight(pointX, pointZ));
      items.push({ x: pointX, y: height - 0.15, z: pointZ, scale: size, rotation: random() * FULL_TURN, tiltX: (random() - 0.5) * 0.08, tiltZ: (random() - 0.5) * 0.08, colour: new THREE.Color().setRGB(light * (1.04 - light * 0.08), light, light * (0.9 + light * 0.06)) });
      if (land.isInside(pointX, pointZ)) {
        land.darken(pointX, pointZ, 2.8 * size, 0.5);
      }
    }
    const pile = makePile(THREE);
    pile.setFootShade(0.4);
    const grown = tree(pile);
    const wood = placeMany(THREE, group, pile.build(workMaterial, "").geometry, workMaterial, items);
    wood.castShadow = true;
    // Leaves and moss go into one mesh for all trees, so no two are alike.
    const matrix = new THREE.Matrix4();
    for (let index = 0; index < items.length; index += 1) {
      wood.getMatrixAt(index, matrix);
      for (const tip of grown.tips) {
        const centre = tip.clone().applyMatrix4(matrix);
        centre.light = Math.min(1.5, items[index].colour.r * 1.1);
        centre.size = items[index].scale;
        stillLeaves.push(centre);
      }
      for (const point of grown.hangPoints) {
        if (random() < countFor(quality, 0.75, 0.45, 0.2)) {
          stillVeils.push(point.clone().applyMatrix4(matrix));
        }
      }
    }
  }
  // More of each kind, wild, where the pictures show swamp forest.
  function wildSpots(count, gap, lowest, highest) {
    return scatter(random, count, { minimumX: -112, maximumX: 112, minimumZ: -160, maximumZ: 104 }, gap, function isWood(pointX, pointZ) {
      if (isOpenWater(pointX, pointZ) || !isFreeLand(pointX, pointZ) || rockTop(pointX, pointZ) !== null || rimShare(pointX, pointZ) < 0.9 || Math.hypot(pointX - 8, pointZ - 6) < 17) {
        return false;
      }
      const height = groundHeight(pointX, pointZ);
      return height > lowest && height < highest && pond.shoreDistance(pointX, pointZ) > -34;
    }).map(function toSpot(spot) {
      // The further, the paler in the mist.
      const away = Math.hypot(spot.x, spot.z);
      return [spot.x, spot.z, 0.65 + random() * 0.6, 0.72 + random() * 0.2 + away * 0.004];
    });
  }

  placeStand(function tall(pile) {
    return addTree(THREE, pile, random, { height: 16, radius: 0.46, lean: 0.05, limbs: countFor(quality, 7, 6, 4), twigs: countFor(quality, 1, 0, 0), crownFrom: 0.6, reach: 0.25, rise: 0.3, isBroken: false, look: LOOK.bark, sides: countFor(quality, 4, 3, 3), segments: countFor(quality, 4, 4, 3) });
  }, TALL_TREES.slice(0, countFor(quality, 40, 40, 24)).concat(wildSpots(countFor(quality, 18, 14, 0), 9, -0.9, 9)));
  await breathe();
  placeStand(function mangrove(pile) {
    return addMangrove(THREE, pile, random, { height: 9, radius: 0.56, roots: countFor(quality, 9, 6, 5), limbs: countFor(quality, 5, 4, 3), sides: countFor(quality, 4, 3, 3), segments: countFor(quality, 5, 4, 3), look: LOOK.bark });
  }, MANGROVES.slice(0, countFor(quality, 20, 20, 8)).concat(wildSpots(countFor(quality, 2, 0, 0), 11, -1.6, 0.4)));
  await breathe();
  // The black-green thicket: thick on top of the cliff and the mesas, in tufts
  // along its lip, and here and there on the swamp's hummocks.
  const shrubs = [];
  function addShrub(pointX, pointZ, size, light) {
    for (const outlook of OUTLOOKS) {
      if (Math.hypot(pointX - outlook[0], pointZ - outlook[1]) < outlook[2]) {
        return;
      }
    }
    shrubs.push({ x: pointX, y: groundHeight(pointX, pointZ) - 0.15, z: pointZ, sx: size * (0.9 + random() * 0.5), sy: size * (0.8 + random() * 0.4), sz: size * (0.9 + random() * 0.5), rotation: random() * FULL_TURN, colour: new THREE.Color().setRGB(light * 1.04, light, light * 0.86) });
  }
  for (const spot of scatter(random, countFor(quality, 240, 160, 110), { minimumX: -62, maximumX: 6, minimumZ: -70, maximumZ: 36 }, countFor(quality, 1.3, 1.6, 2), function isCliffTop(pointX, pointZ) {
    const top = rockTop(pointX, pointZ);
    return top !== null && top > 2.4 && behindLip(pointX, pointZ) > 0.9 && random() < smoothStep(24, 8, Math.hypot(pointX + 22, pointZ + 18) - 16) * 0.7 + 0.3 * fractalNoise(pointX * 0.11, pointZ * 0.11, SEED + 42, 2);
  })) {
    addShrub(spot.x, spot.z, 1.05 + random() * 1.15, 0.4 + random() * 0.35);
  }
  for (const mesa of MESAS) {
    const count = countFor(quality, 11, 7, 3);
    for (let index = 0; index < count; index += 1) {
      const angle = random() * FULL_TURN;
      const out = Math.sqrt(random()) * mesa.radius * 0.72;
      addShrub(mesa.x + Math.cos(angle) * out, mesa.z + Math.sin(angle) * out, 0.9 + random() * 1.5, 0.5 + random() * 0.4);
    }
  }
  for (const spot of [[25, -9, 1.5], [27.5, -8.2, 1.1], [22.6, -9.6, 0.9], [15.4, 4.6, 0.8], [34, 0, 1.2], [-22.6, 0.4, 0.8], [-16.4, 8, 0.7], [-7.4, 13.4, 0.8]]) {
    addShrub(spot[0], spot[1], spot[2], 0.6 + random() * 0.3);
  }
  for (const spot of scatter(random, countFor(quality, 170, 120, 16), { minimumX: -112, maximumX: 112, minimumZ: -172, maximumZ: 104 }, 4.5, function isHummock(pointX, pointZ) {
    return groundHeight(pointX, pointZ) > 0.12 && isFreeLand(pointX, pointZ) && rockTop(pointX, pointZ) === null && Math.hypot(pointX, pointZ - 5) > 13;
  })) {
    addShrub(spot.x, spot.z, 0.8 + random() * 1.2, 0.6 + random() * 0.45);
  }
  const shrub = makeLeafClumps(THREE, random, [new THREE.Vector3(0, 0.82, 0)], { perClump: countFor(quality, 8, 7, 4), size: 1.85, width: 1.5, height: 0.5, isTuft: true });
  placeInSectors(THREE, group, shrub, sprayMaterial, shrubs, countFor(quality, 3, 1, 1), [0, 0]);
  const leaves = new THREE.Mesh(makeLeafClumps(THREE, random, stillLeaves, { perClump: countFor(quality, 8, 6, 3), size: countFor(quality, 2.5, 2.9, 3.6), width: 3.7, height: 0.9 }), sprayMaterial);
  leaves.name = "around-leaves";
  group.add(leaves);
  const veils = new THREE.Mesh(joinGeometries(THREE, [
    makeVeils(THREE, random, stillVeils, countFor(quality, 2, 2, 1), 2.6),
    // The long curtains under the cliff's roof.
    makeVeils(THREE, random, lip, countFor(quality, 4, 3, 2), 4.8),
    // Roots and moss over the rims of the mesas.
    makeVeils(THREE, random, mesaRims(THREE, random, rockTop, countFor(quality, 26, 16, 8)), countFor(quality, 3, 2, 1), 3.4),
  ]), mossMaterial);
  veils.name = "around-veils";
  group.add(veils);
  await breathe();

  await addSedge(THREE, parts, { groundHeight, bareHeight, isOpenWater, isFreeLand, rockTop });
}

// Places round the rims of the mesas where roots hang down, `count` tries for
// each, in uneven groups.
function mesaRims(THREE, random, rockTop, count) {
  const points = [];
  for (const mesa of MESAS) {
    for (let index = 0; index < count; index += 1) {
      const angle = ((index + random() * 0.8) / count) * FULL_TURN;
      if (fractalNoise(Math.cos(angle) * 2.4 + 20, Math.sin(angle) * 2.4 + 20, mesa.seed, 2) < 0.44) {
        continue;
      }
      for (let away = mesa.radius * 1.6; away > mesa.radius * 0.5; away -= 0.5) {
        const pointX = mesa.x + Math.cos(angle) * away;
        const pointZ = mesa.z + Math.sin(angle) * away;
        const top = rockTop(pointX, pointZ);
        if (top !== null && top > mesa.height * 0.75) {
          points.push(new THREE.Vector3(pointX, top - 0.25, pointZ));
          break;
        }
      }
    }
  }
  return points;
}

// Places where rock goes into the water or the ground, `count` tries round each
// mesa and a third as many round each standing stone.
function rockFeet(random, tops, count) {
  const rocks = MESAS.map(function round(mesa) {
    return { x: mesa.x, z: mesa.z, reach: mesa.radius * 1.8, count };
  });
  for (const stone of [[54, 52.5], [29.6, 46], [19, 28.6], [8.6, 22.4], [47.6, 61.4]]) {
    rocks.push({ x: stone[0], z: stone[1], reach: 5, count: Math.round(count / 3) });
  }
  const feet = [];
  for (const rock of rocks) {
    for (let index = 0; index < rock.count; index += 1) {
      const angle = random() * FULL_TURN;
      for (let away = rock.reach; away > 0.4; away -= 0.3) {
        const pointX = rock.x + Math.cos(angle) * away;
        const pointZ = rock.z + Math.sin(angle) * away;
        // Only what already begins under the water counts.
        if (tops.topAt(pointX, pointZ, -1.5) !== null) {
          feet.push({ x: rock.x + Math.cos(angle) * (away + 0.35), z: rock.z + Math.sin(angle) * (away + 0.35) });
          break;
        }
      }
    }
  }
  return feet;
}

// The low green: tussocks, reeds along the water and beds of lilies.
async function addSedge(THREE, parts, places) {
  const { group, random, quality, sway, tops, workMaterial, breathe } = parts;
  const { groundHeight, bareHeight, isOpenWater, isFreeLand, rockTop } = places;
  const tufts = [];
  for (const spot of scatter(random, countFor(quality, 380, 160, 40), { minimumX: -44, maximumX: 66, minimumZ: 0, maximumZ: 78 }, 0, function isDry(pointX, pointZ) {
    // None on the planks of the raft.
    if (Math.abs(pointX) < 10 && pointZ < 2.8) {
      return false;
    }
    return random() < 1.15 - Math.hypot(pointX - 6, pointZ - 12) / 72 && roadDistance(pointX, pointZ) > 0.9 + random() * 1.6 && rockTop(pointX, pointZ) === null && groundHeight(pointX, pointZ) > POOL_LEVEL;
  })) {
    const size = 0.25 + random() * 0.5;
    const light = 0.55 + random() * 0.5;
    let warm = random() * random() * 0.6;
    let tall = 1;
    // By the road some stand waist-high, with orange tips.
    if (roadDistance(spot.x, spot.z) < 6 && random() < 0.3) {
      warm = 0.9 + random() * 0.5;
      tall = 2 + random();
    }
    tufts.push({ x: spot.x, y: groundHeight(spot.x, spot.z) - 0.03, z: spot.z, sx: size * 1.4 * Math.sqrt(tall), sy: size * tall, sz: size * 1.4 * Math.sqrt(tall), rotation: random() * FULL_TURN, colour: new THREE.Color().setRGB(light * (1 + warm), light, light * (1 - warm * 0.5)) });
  }
  // The waterline: tufts, reeds, stones and twigs in uneven groups.
  const edge = findWaterline(random, countFor(quality, 900, 620, 200), [-44, 58, -16, 40], function overWater(pointX, pointZ) {
    let level = WATER_LEVEL;
    if (pointZ > 3) {
      level = POOL_LEVEL;
    }
    return groundHeight(pointX, pointZ) - level;
  }).filter(function isShore(spot) {
    return !(Math.abs(spot.x) < 10.5 && spot.z < 2.8 && spot.z > -10) && rockTop(spot.x, spot.z) === null && fractalNoise(spot.x * 0.3 + 14, spot.z * 0.3 + 14, SEED + 71, 2) > 0.4;
  });
  const stones = [];
  const reeds = [];
  const twigs = [];
  for (const spot of edge) {
    const pick = random();
    const level = groundHeight(spot.x, spot.z);
    if (pick < 0.42) {
      const size = 0.3 + random() * 0.45;
      const light = 0.6 + random() * 0.5;
      tufts.push({ x: spot.x, y: level - 0.04, z: spot.z, sx: size * 1.5, sy: size, sz: size * 1.5, rotation: random() * FULL_TURN, colour: new THREE.Color().setRGB(light * 1.1, light, light * 0.8) });
    } else if (pick < 0.86) {
      const size = 0.1 + random() * random() * 0.5;
      const light = 0.6 + random() * 0.7;
      stones.push({ x: spot.x, y: level + size * 0.1, z: spot.z, sx: size * (1 + random() * 0.6), sy: size * (0.5 + random() * 0.4), sz: size, rotation: random() * FULL_TURN, tiltX: (random() - 0.5) * 0.5, tiltZ: (random() - 0.5) * 0.5, colour: new THREE.Color().setRGB(light, light * 0.98, light * 0.88) });
    } else {
      twigs.push({ x: spot.x, y: level + 0.12, z: spot.z, scale: 0.35 + random() * 0.4, rotation: random() * FULL_TURN });
    }
  }
  // Fallen stones and reeds round the feet of the mesas and standing stones, or
  // they would look cut off where they go into the water.
  for (const foot of rockFeet(random, tops, countFor(quality, 26, 18, 8))) {
    const size = 0.3 + random() * random() * 1.1;
    const light = 0.42 + random() * 0.4;
    stones.push({ x: foot.x, y: Math.max(POOL_LEVEL, bareHeight(foot.x, foot.z)) + size * 0.05, z: foot.z, sx: size * 1.4, sy: size * (0.45 + random() * 0.5), sz: size, rotation: random() * FULL_TURN, tiltX: (random() - 0.5) * 0.6, tiltZ: (random() - 0.5) * 0.6, colour: new THREE.Color().setRGB(light, light * 0.97, light * 0.84) });
    if (random() < 0.3) {
      reeds.push({ x: foot.x + random() - 0.5, y: Math.max(-0.6, bareHeight(foot.x, foot.z)), z: foot.z + random() - 0.5, sx: 1.1, sy: 0.5 + random() * 0.4, sz: 1.1, rotation: random() * FULL_TURN });
    }
  }
  const stonePile = makePile(THREE);
  stonePile.setFootShade(0);
  stonePile.add(makeBoulder(THREE, { seed: 77, size: [1, 1, 1], square: 0.8, bed: 0, rough: 0.8, moss: 0.8, columns: countFor(quality, 8, 6, 5), rows: countFor(quality, 5, 4, 3) }), LOOK.rock, true);
  placeMany(THREE, group, stonePile.build(workMaterial, "").geometry, workMaterial, stones);
  const twigPile = makePile(THREE);
  twigPile.setFootShade(0);
  addRootMat(THREE, twigPile, random, { strands: countFor(quality, 9, 7, 4), sides: 3, segments: 4, look: LOOK.paleBark });
  placeMany(THREE, group, twigPile.build(workMaterial, "").geometry, workMaterial, twigs);
  await breathe();
  const tuft = makeTuftGeometry(THREE, random, { bladeCount: countFor(quality, 9, 8, 7), height: 1, width: 0.05, spread: 0.14, lean: 0.85, baseColour: "#1f2510", tipColour: "#78793c" });
  placeInSectors(THREE, group, tuft, layMist(makeGrassMaterial(THREE, sway, 0.09, "around-sedge"), "sedge"), tufts, countFor(quality, 3, 1, 1), [0, 24]);
  await breathe();
  for (const spot of scatter(random, countFor(quality, 90, 56, 26), { minimumX: -80, maximumX: 104, minimumZ: -92, maximumZ: 70 }, 0.5, function isEdge(pointX, pointZ) {
    if (isOpenWater(pointX, pointZ) && Math.abs(pointX) < 14 || rockTop(pointX, pointZ) !== null || !isFreeLand(pointX, pointZ)) {
      return false;
    }
    const height = groundHeight(pointX, pointZ);
    return height > -0.75 && height < 0.04 && fractalNoise(pointX * 0.12 + 4, pointZ * 0.12 + 8, SEED + 51, 2) > 0.46;
  })) {
    const size = 0.6 + random() * 0.7;
    reeds.push({ x: spot.x, y: Math.max(groundHeight(spot.x, spot.z), -0.6), z: spot.z, sx: size * 1.7, sy: size, sz: size * 1.7, rotation: random() * FULL_TURN });
  }
  const reed = makeReedGeometry(THREE, random, { bladeCount: countFor(quality, 9, 7, 6), height: 1.9, width: 0.04, baseColour: "#262c12", tipColour: "#72723a", headColour: "#4a3320", hasHeads: quality === "high" });
  placeMany(THREE, group, reed, layMist(makeGrassMaterial(THREE, sway, 0.04, "around-reeds"), "reeds"), reeds);
  await breathe();

  group.add(makeLilies(THREE, { random, quality, places: { groundHeight, poolLevel: POOL_LEVEL, isRock(pointX, pointZ) {
    return rockTop(pointX, pointZ) !== null && rockTop(pointX, pointZ) > WATER_LEVEL;
  } } }));
  await breathe();
}

// Dead wood: the giant trunk, fallen mossy logs and mats of roots along the
// shallows. Returns the giant's { hangPoints, tips } in the map's own metres.
function addDeadWood(THREE, pile, { random, quality, land, pond }) {
  function groundHeight(pointX, pointZ) {
    if (land.isInside(pointX, pointZ)) {
      return land.heightAt(pointX, pointZ);
    }
    return pond.heightAt(pointX, pointZ);
  }
  pile.setFootShade(0.35);
  const giantFoot = groundHeight(GIANT.x, GIANT.z);
  pile.moveTo(GIANT.x, giantFoot, GIANT.z);
  const giant = addGiantTrunk(THREE, pile, random, { height: 25, radius: 2.15, sides: countFor(quality, 52, 38, 20), segments: countFor(quality, 26, 18, 10), look: LOOK.bark });
  for (const point of giant.hangPoints.concat(giant.tips)) {
    point.x += GIANT.x;
    point.y += giantFoot;
    point.z += GIANT.z;
  }
  // Broken stumps with splintered tops.
  for (const stump of STUMPS) {
    pile.moveTo(stump[0], groundHeight(stump[0], stump[1]) - 0.15, stump[1], random() * FULL_TURN);
    addTree(THREE, pile, random, { height: 4.4 * stump[2], radius: 0.62 * stump[2], lean: 0.08, limbs: 0, twigs: 0, crownFrom: 0.6, reach: 0.2, rise: 0.3, isBroken: true, look: LOOK.bark, sides: countFor(quality, 6, 4, 3), segments: countFor(quality, 5, 3, 2) });
  }
  // Fallen logs: x, z, turn, length, thickness.
  for (const log of [[14.6, 30.6, 0.35, 10, 0.55], [-8.4, 17.8, 1.2, 6, 0.36], [30, 43, 2.5, 8, 0.45], [-22, 14, 2, 7, 0.4], [55, 57, 0.4, 9, 0.5], [17, 2.4, 0.2, 5, 0.26], [29, 5, 1.9, 6, 0.24]]) {
    pile.moveTo(log[0], groundHeight(log[0], log[1]) + log[4] * 0.55, log[1], log[2], 0, 0.05);
    const half = log[3] / 2;
    pile.add(makeLimb(THREE, [new THREE.Vector3(-half, 0, 0), new THREE.Vector3(-half * 0.3, 0.14, 0.16), new THREE.Vector3(half * 0.4, 0, -0.14), new THREE.Vector3(half, 0.16, 0.12)], {
      // Round, and closed to a blunt end on both sides.
      radiusAt(share) {
        return log[4] * (1 - 0.35 * share) * Math.sqrt(Math.max(0.001, 1 - Math.pow(Math.abs(share * 2 - 1), 18)));
      },
      sides: countFor(quality, 12, 7, 5), segments: countFor(quality, 16, 8, 6),
    }), LOOK.bark, true);
    for (const twig of [[0.3, 0.55, 1.1, 0.5], [-0.25, -0.12, 0.85, -0.7]]) {
      pile.add(makeLimb(THREE, [new THREE.Vector3(half * twig[0], 0.1, 0), new THREE.Vector3(half * twig[1], twig[2] * 0.7, twig[3] * 0.6), new THREE.Vector3(half * twig[1] * 1.2, twig[2] * 1.5, twig[3] * 1.4)], {
        radiusAt(share) {
          return log[4] * 0.32 * (1 - 0.8 * share);
        },
        sides: 4, segments: 4,
      }), LOOK.bark, true);
    }
  }
  pile.setFootShade(0);
  const mats = [[-12.8, -5.2], [-15.4, -5.4], [-12, 4], [-19.4, -7], [14.5, -2.8], [19, -4], [28.6, -7.4], [21.6, -7.8], [15.8, 7.6], [25.6, 3.6], [-16, 5.2], [36, -7], [-9.4, 5]];
  for (let index = 0; index < countFor(quality, 11, 7, 4); index += 1) {
    pile.moveTo(mats[index][0], Math.max(WATER_LEVEL - 0.1, groundHeight(mats[index][0], mats[index][1])), mats[index][1], random() * FULL_TURN);
    addRootMat(THREE, pile, random, { strands: countFor(quality, 13, 8, 6), sides: 3, segments: countFor(quality, 5, 4, 3), look: [LOOK.paleBark, LOOK.bark][index % 2] });
  }
  return giant;
}

/* ------------------------------------------------------------------ */
/* What Fishing already has                                             */
/* ------------------------------------------------------------------ */

// Notes for each corner of a ground mesh how much of it is mist already: 0 on
// the map, 1 along its rim. mistyGround reads it.
function noteRim(THREE, geometry) {
  const places = geometry.getAttribute("position");
  const shares = new Float32Array(places.count);
  for (let index = 0; index < places.count; index += 1) {
    const inside = rimShare(places.getX(index), places.getZ(index));
    shares[index] = 1 - smoothStep(0.45, 0.97, inside);
    if (inside < 0.995 || Math.abs(places.getX(index)) > 108) {
      // However it came down there: what is low is deep in the mist.
      shares[index] = Math.max(shares[index], smoothStep(0.1, -0.45, places.getY(index)));
    }
  }
  geometry.setAttribute("rimMist", new THREE.BufferAttribute(shares, 1));
}

// Shader text for what the ground's broad colours lack close by: grit and
// crumbs, small cushions of yellow moss and a dark, wet edge along the water.
const GROUND_DETAIL = [
  "float grit = layerNoise(layerPlace.xz * 17.0);",
  "float crumbs = layerNoise(layerPlace.xz * 5.3 + 4.0);",
  // Turned against each other, or their nets of squares would show.
  "vec2 turned = vec2(layerPlace.x * 0.8 + layerPlace.z * 0.6, layerPlace.z * 0.8 - layerPlace.x * 0.6);",
  "float cushions = 0.6 * layerNoise(turned * 1.1 + 9.0) + 0.4 * layerNoise(turned * 2.7 + layerPlace.zx * 0.9);",
  "float fineMoss = layerNoise(turned * 31.0);",
  "diffuseColor.rgb *= 0.55 + 0.5 * grit + 0.45 * crumbs;",
  "float mossMark = smoothstep(0.44, 0.78, cushions * 0.7 + crumbs * 0.2 + fineMoss * 0.16) * smoothstep(0.05, 0.4, layerPlace.y) * smoothstep(0.22, 0.5, vColor.g);",
  "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.27, 0.29, 0.05) * (0.4 + 0.45 * grit + 0.45 * fineMoss), mossMark * 0.6);",
  "float wetEdge = 1.0 - smoothstep(-0.02, 0.3, layerPlace.y + (crumbs - 0.5) * 0.3);",
  "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.07, 0.042) * (0.6 + 0.8 * grit), wetEdge * 0.75);",
].join("\n");

// Shader text that floods the lowest ground by the still pools with a film of
// their own shine, in a ragged line, so that no straight edge of the land shows.
const FLOODED_EDGE = [
  "#ifdef USE_FOG",
  "float film = (1.0 - smoothstep(-0.02, 0.05, layerPlace.y - 0.3 * layerNoise(layerPlace.xz * 1.1 + 5.0) + 0.16 * layerNoise(layerPlace.zx * 3.7))) * smoothstep(3.0, 8.0, layerPlace.z);",
  "float filmShine = pow(max(1.0 - abs(normalize(cameraPosition - layerPlace).y), 0.0), 4.0) * 0.62;",
  "gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(vec3(0.045, 0.05, 0.022), fogColor * vec3(1.35, 1.6, 1.5), filmShine), film * 0.9);",
  "#endif",
  "#include <fog_fragment>",
].join("\n");

// A copy of the ground's material that turns into mist along the rim, so that
// no edge shows there. On the best quality its mud is damp but never shines.
// The ground's shader changes and pictures are shared with the original.
function mistyGround(material, isDull) {
  const misty = material.clone();
  misty.onBeforeCompile = function addMist(shader, renderer) {
    material.onBeforeCompile.call(misty, shader, renderer);
    shader.vertexShader = "attribute float rimMist;\nvarying float rimMistShare;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nrimMistShare = rimMist;");
    shader.fragmentShader = "varying float rimMistShare;\n" + shader.fragmentShader.replace("#include <fog_fragment>", "#include <fog_fragment>\n#ifdef USE_FOG\ngl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, rimMistShare);\n#endif");
    shader.fragmentShader = shader.fragmentShader.replace("#include <fog_fragment>", FLOODED_EDGE).replace("#include <normal_fragment_begin>", GROUND_DETAIL + "\n#include <normal_fragment_begin>");
    if (isDull) {
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <metalnessmap_fragment>", "roughnessFactor = 1.0;\n#include <metalnessmap_fragment>")
        .replace("#include <lights_physical_fragment>", NO_SHEEN);
    }
  };
  misty.customProgramCacheKey = function cacheKey() {
    return "around-misty-ground-" + isDull + material.customProgramCacheKey();
  };
  return layMist(misty, "ground");
}

// Gives the still pools the pale shine of the mist where you look flat over
// them, broken by slow streaks.
function mirrorMist(material) {
  material.onBeforeCompile = function addShine(shader) {
    shader.fragmentShader = shader.fragmentShader.replace("#include <fog_fragment>", [
      "#ifdef USE_FOG",
      "float overhead = abs(normalize(cameraPosition - layerPlace).y);",
      "float streaky = layerNoise(vec2(layerPlace.x * 0.5 + layerPlace.z * 0.2, layerPlace.z * 2.1)) * 0.6 + layerNoise(layerPlace.xz * vec2(1.7, 6.3)) * 0.4;",
      "float shine = pow(max(1.0 - overhead, 0.0), 4.0) * (0.35 + 0.75 * streaky);",
      "gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * vec3(1.35, 1.6, 1.5), min(0.85, shine));",
      "#endif",
      "#include <fog_fragment>",
    ].join("\n"));
  };
  material.customProgramCacheKey = function cacheKey() {
    return "around-pool-shine";
  };
  return material;
}

// Lets a painted bank of mist go as the eye climbs, for from above it would be
// a stripe across the lake, and as the eye comes near it, where its foot would
// cut the water in a ruled line.
function fadeFromAbove(material) {
  material.onBeforeCompile = function addFade(shader) {
    shader.vertexShader = "varying float mistDepth;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nmistDepth = (modelMatrix * vec4(transformed, 1.0)).z;");
    shader.fragmentShader = "varying float mistDepth;\n" + shader.fragmentShader.replace("#include <map_fragment>", [
      "#include <map_fragment>",
      "diffuseColor.a *= 1.0 - smoothstep(9.0, 24.0, cameraPosition.y);",
      "diffuseColor.a *= smoothstep(12.0, 38.0, cameraPosition.z - mistDepth);",
    ].join("\n"));
  };
  material.customProgramCacheKey = function cacheKey() {
    return "around-fade-from-above";
  };
  material.needsUpdate = true;
}

// Puts away what Fishing paints for one point of view and what is built in the
// round here: the cliff, its ledges, thicket and moss, the flat trees, the far
// bank, the murk and the streaks. Returns the pictures that are used again:
// { plank, streaks }.
function putAwayFlatScenery(THREE, pond) {
  const pictures = { plank: null, streaks: null };
  pond.group.updateMatrixWorld(true);
  const box = new THREE.Box3();
  pond.group.traverse(function look(object) {
    if (object.isMesh !== true || object.isInstancedMesh === true || Array.isArray(object.material) || object.material.isShaderMaterial === true || object.name === "ground") {
      return;
    }
    box.setFromObject(object);
    const wide = box.max.x - box.min.x;
    const tall = box.max.y - box.min.y;
    let isFlat = false;
    if (box.max.x < 12 && box.min.x < -14 && box.min.z < -27 && box.max.y > 3 && object.material.fog !== false) {
      // The cliff and all that is on it.
      isFlat = wide < 60 && tall > 2;
    }
    if (object.renderOrder === 1 && tall > 20 || object.renderOrder === 1.5) {
      // Ghost trees, streaks and the far bank.
      isFlat = true;
    }
    if (box.min.z === -190 && object.material.map !== null) {
      pictures.streaks = object.material.map;
    }
    if (object.position.z === -400) {
      isFlat = true;
    }
    if (object.material.isMeshStandardMaterial === true && box.max.z > 2 && wide < 20 && object.material.map !== null) {
      pictures.plank = object.material.map;
    }
    if (isFlat) {
      object.visible = false;
    }
  });
  return pictures;
}

// True for the pond's upright painted sheets: the banks of mist.
function isPaintedSheet(mesh, box) {
  return mesh.visible && !Array.isArray(mesh.material) && mesh.material.transparent === true && box.max.y - box.min.y > 3 && box.min.z < -17;
}

/* ------------------------------------------------------------------ */
/* All of it                                                            */
/* ------------------------------------------------------------------ */

// How much greener the mist of the real place is than the one painted for
// Fishing's one view: shares of its red, green and blue.
const MIST_TINT = [0.8, 1.03, 0.86];

// How much more light the sky gives here than in Fishing.
const SHADE_LIFT = 1.8;

// Makes the mist greener, right after the pond has coloured it for the weather,
// so that the water and the mist sea follow. This pond belongs to this world
// alone: Fishing builds its own.
function makeMistGreener(pond) {
  const setLook = pond.setWeatherLook;
  let skyLight = null;
  pond.group.traverse(function look(object) {
    if (object.isHemisphereLight === true) {
      skyLight = object;
      skyLight.groundColor.b *= 1.4;
    }
  });
  function tint(colour) {
    colour.setRGB(colour.r * MIST_TINT[0], colour.g * MIST_TINT[1], colour.b * MIST_TINT[2]);
  }
  function tintAll() {
    // The shadows of the real swamp are softer and greyer than in Fishing's
    // one view: everything behind the raft lies in them.
    if (skyLight !== null) {
      skyLight.intensity *= SHADE_LIFT;
      skyLight.color.b *= 1.2;
    }
    tint(pond.fog.color);
    tint(pond.sky.uniforms.hazeColour.value);
  }
  pond.setWeatherLook = function setGreenerLook(look) {
    setLook(look);
    tintAll();
  };
  tintAll();
}

// How strong the orange streaks beside the pyramid are on a clear day.
const STREAK_STRENGTH = 0.66;

// Small mossy boulders all over the swamp: { x, y, z, size, turn }.
function boulderSpots(random, quality, land) {
  return scatter(random, countFor(quality, 42, 22, 6), { minimumX: -86, maximumX: 90, minimumZ: 5, maximumZ: 98 }, 3.4, function isOpen(pointX, pointZ) {
    return roadDistance(pointX, pointZ) > 1.9 && Math.hypot(pointX - GIANT.x, pointZ - GIANT.z) > 5 && rimShare(pointX, pointZ) > 0.95;
  }).map(function toRock(spot) {
    const size = 0.35 + random() * random() * 1.7;
    return { x: spot.x, y: land.heightAt(spot.x, spot.z) + size * 0.1, z: spot.z, size, turn: random() * FULL_TURN, tall: 0.8 };
  }).concat(scatter(random, countFor(quality, 46, 30, 8), { minimumX: -24, maximumX: 72, minimumZ: 5, maximumZ: 84 }, 1.8, function isVerge(pointX, pointZ) {
    // Flat slabs of bare rock, half sunk in the moss along the road.
    const away = roadDistance(pointX, pointZ);
    return away > 1.3 && away < 4.2 && Math.hypot(pointX - GIANT.x, pointZ - GIANT.z) > 5.5 && Math.hypot(pointX - TOWER.x, pointZ - TOWER.z) > 7;
  }).map(function toSlab(spot) {
    const size = 0.7 + random() * 1.1;
    return { x: spot.x, y: land.heightAt(spot.x, spot.z) + 0.04, z: spot.z, size, turn: random() * FULL_TURN, tall: 0.2 + random() * 0.12 };
  }));
}

// Builds the scenery round the Miasma's lake. `options`: { pond (from
// buildPond), quality, isMotionReduced, random (seeded), rest (async, a break
// for the page), onProgress(share) }. Returns what SPEC.md section 9 asks for:
// { group, sheets, groundAt, groundReach, update(seconds, weather),
// setQuality(quality), setMotionReduced(flag), dispose() }.
export async function buildAround(THREE, options) {
  const { random, rest } = options;
  const pond = withRim(options.pond);
  const quality = contentQualityFor(options.quality);
  let onProgress = function ignore() {};
  if (options.onProgress !== undefined) {
    onProgress = options.onProgress;
  }
  let isStill = options.isMotionReduced === true;
  const breathe = makePacer(rest);
  const group = new THREE.Group();
  group.name = "around-throne-world";
  const wetness = { value: 0 };
  const sway = makeSwayUniforms();

  makeMistGreener(options.pond);
  settleOnSunkEdge(THREE, options.pond);
  sinkGroundRim(pond);
  const pictures = putAwayFlatScenery(THREE, pond);
  putAwayLilies(THREE, pond);
  const sheets = findSheets(THREE, pond, "throne-world-sheet", isPaintedSheet);
  pond.group.traverse(function soften(object) {
    if (object.isMesh === true && sheets.includes(object.name) && object.material.fog === false) {
      fadeFromAbove(object.material);
      const colour = object.material.color;
      colour.setRGB(colour.r * MIST_TINT[0], colour.g * MIST_TINT[1], colour.b * MIST_TINT[2]);
    }
  });
  await breathe();
  onProgress(0.1);

  const land = await makeLand(THREE, { pond, quality, seed: SEED, heightAt(pointX, pointZ) {
    return EDGE_DEPTH + (landHeight(pointX, pointZ) - EDGE_DEPTH) * rimShare(pointX, pointZ);
  }, tintAt: landTint, blend: 7, breathe });
  leaveOutHidden(land.mesh.geometry);
  group.add(land.mesh);
  const shores = makeShores(THREE, pond, quality);
  group.add(shores.mesh);
  // Whatever stands on the shores stands on the ground as it is drawn.
  const drawnPond = Object.assign({}, pond, { heightAt: shores.heightAt });
  group.add(makeRimMist(THREE, options.pond.fog.color, quality));
  const poolMap = makePoolTexture(THREE, quality, random);
  const poolGeometry = new THREE.PlaneGeometry(210, 103, countFor(quality, 36, 28, 14), countFor(quality, 18, 14, 7));
  poolGeometry.rotateX(-Math.PI / 2);
  poolGeometry.translate(0, POOL_LEVEL, 54.5);
  const poolUv = poolGeometry.getAttribute("uv");
  const poolPlaces = poolGeometry.getAttribute("position");
  for (let index = 0; index < poolUv.count; index += 1) {
    poolUv.setXY(index, poolUv.getX(index) * 15, poolUv.getY(index) * 7);
    // It goes down under the mist with the land's rim.
    poolPlaces.setY(index, poolHeight(poolPlaces.getX(index), poolPlaces.getZ(index)));
  }
  const poolMaterial = layMist(mirrorMist(new THREE.MeshLambertMaterial({ map: poolMap })), "pools");
  const pools = new THREE.Mesh(poolGeometry, poolMaterial);
  pools.name = "around-pools";
  pools.receiveShadow = true;
  group.add(pools);
  await breathe();
  onProgress(0.3);

  const sky = await makeSky(THREE, { quality, random, breathe });
  group.add(sky.mesh);
  onProgress(0.4);

  const workMaterial = await makeSwampMaterial(THREE, { quality, random, wetness, borrowed: pictures, breathe });
  onProgress(0.5);
  const pile = makePile(THREE);
  const pieces = await addRock(THREE, pile, { quality, scatterRocks: boulderSpots(random, quality, land), breathe });
  const giant = addDeadWood(THREE, pile, { random, quality, land, pond: drawnPond });
  await breathe();
  await addWorks(THREE, pile, { random, quality, land, breathe });
  const solid = pile.build(workMaterial, "around-solid");
  group.add(solid);
  await breathe();
  const tops = makeTops();
  await tops.add(solid, pieces, breathe);
  land.darken(GIANT.x, GIANT.z, 5, 0.5);
  for (const mesa of MESAS) {
    land.darken(mesa.x, mesa.z, mesa.radius * 1.1, 0.5);
  }
  for (let step = 0; step < 24; step += 1) {
    const turn = (step / 23 - 0.5) * 4;
    land.darken(DRUM.x - Math.sin(turn) * (DRUM.radius + 0.6), DRUM.z - Math.cos(turn) * (DRUM.radius + 0.6), 3, 0.25);
  }
  await breathe();
  onProgress(0.7);

  group.add(makeSkyline(THREE, quality));
  const streaks = makeStreaks(THREE, pictures.streaks);
  group.add(streaks.mesh);
  addOuterSwamp(THREE, group, { quality, random });
  await breathe();
  onProgress(0.8);

  const lip = lipPoints(THREE, random, countFor(quality, 0.3, 0.4, 0.9));
  await addPlants(THREE, { group, random, quality, pond: drawnPond, land, tops, sway, workMaterial, stillLeaves: giant.tips, stillVeils: giant.hangPoints, lip, breathe });
  land.finish();
  group.add(makeMistBanks(THREE, { random, quality, colour: options.pond.fog.color, time: sway.swayTime }));
  onProgress(1);

  // The pools hold you up like ground: they are only a hand deep.
  function poolTop(pointX, pointZ) {
    if (!land.isInside(pointX, pointZ) || pointZ < 3 || pointZ > 105 || Math.abs(pointX) > 104) {
      return null;
    }
    return poolHeight(pointX, pointZ);
  }
  // The rock at the height of whoever asks: you fly under the roof, or over it.
  let askedHeight = Infinity;
  function rockTop(pointX, pointZ) {
    return tops.topAt(pointX, pointZ, askedHeight);
  }
  const findGroundAt = makeGroundAt(drawnPond, land, [poolTop, gangwayTop, rockTop]);

  // On the best quality whatever faces the glow in the sky would shine white,
  // like snow, so the copy is dull there.
  const groundMaterial = land.mesh.material;
  noteRim(THREE, shores.mesh.geometry);
  noteRim(THREE, land.mesh.geometry);
  shores.mesh.material = mistyGround(groundMaterial, quality === "high");
  land.mesh.material = shores.mesh.material;

  // The lake's sheet of water is a rectangle, wider than the lake. Its corners
  // go down under the mist with the rim of the land. water.setQuality makes a
  // new sheet, so this looks again every frame.
  let lakeSheet = null;
  let sunkSheet = null;
  function sinkLakeRim() {
    if (lakeSheet === null && group.parent !== null) {
      group.parent.traverse(function look(object) {
        if (object.isMesh === true && Array.isArray(object.material) && object.material[0].uniforms !== undefined && object.material[0].uniforms.uWaterTime !== undefined) {
          lakeSheet = object;
        }
      });
    }
    if (lakeSheet === null || lakeSheet.geometry === sunkSheet) {
      return;
    }
    sunkSheet = lakeSheet.geometry;
    const places = sunkSheet.getAttribute("position");
    for (let index = 0; index < places.count; index += 1) {
      const share = rimShare(places.getX(index) + lakeSheet.position.x, places.getZ(index) + lakeSheet.position.z);
      places.setY(index, (EDGE_DEPTH - WATER_LEVEL) * (1 - share));
    }
    places.needsUpdate = true;
  }

  let hasMatchedEdge = false;
  return {
    group,
    sheets,
    groundAt(pointX, pointZ, nearY) {
      askedHeight = Infinity;
      if (Number.isFinite(nearY)) {
        askedHeight = nearY;
      }
      return findGroundAt(pointX, pointZ);
    },
    // From the map's centre to the furthest corner of the land.
    groundReach: 160,
    // Moves the leaves and wets the stone. `weather` is weather.js's snapshot,
    // or null for a clear day.
    update(seconds, weather) {
      if (!hasMatchedEdge) {
        // By now whoever owns the pond has sunk its old border.
        hasMatchedEdge = true;
        land.matchEdge();
        shores.match(land.mesh);
        noteRim(THREE, shores.mesh.geometry);
        noteRim(THREE, land.mesh.geometry);
      }
      sinkLakeRim();
      sway.swayTime.value = seconds;
      if (isStill) {
        sway.swayTime.value = 0;
      }
      let rain = 0;
      let gust = 0;
      let cloud = 0;
      if (weather !== null && weather !== undefined) {
        if (Number.isFinite(weather.wetness)) {
          rain = weather.wetness;
        }
        if (Number.isFinite(weather.cloudiness)) {
          cloud = weather.cloudiness;
        }
        if (weather.wind !== undefined && Number.isFinite(weather.wind.gust)) {
          gust = weather.wind.gust;
        }
      }
      wetness.value = rain;
      sway.swayRain.value = rain;
      sway.swayGust.value = gust;
      poolMaterial.color.setScalar(1 - 0.3 * rain);
      sky.setCloud(cloud);
      // The mist lies low: a little way up you look down through less of it.
      // The page sets its thickness anew for every frame.
      const eyeHeight = sky.eyeHeight();
      options.pond.fog.density *= 1 - 0.5 * smoothStep(8, 24, eyeHeight) * (1 - smoothStep(48, 90, eyeHeight));
      streaks.material.opacity = STREAK_STRENGTH * (1 - 0.8 * cloud);
    },
    // Everything here is light enough to stay as it was built.
    setQuality() {},
    setMotionReduced(flag) {
      isStill = flag === true;
    },
    dispose() {
      poolMap.dispose();
      sky.dispose();
      // The pond's own picture is the pond's to throw away.
      streaks.material.map = null;
      disposeAround(group, [groundMaterial]);
    },
  };
}
