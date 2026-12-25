// Explore: puts Ishtar Chronoscopic Analysis together once the game's scene
// stands: takes away what the game only paints for its own views (the canyon,
// the far Spire, the endless desert), and sets in the real Spire, the land and
// what the houses have on their far sides. Only this one visit's scene is
// changed; the game never sees any of it.
import { createShaper, joinPaints } from "../../play/reestablish-power-scene-shapes.js";
import { SUN } from "../../play/reestablish-power-scene-surface.js";
import { HATCH_HALF, HATCH_MIDDLE } from "../../play/reestablish-power-scene-town.js";
import { LIP_START, buildLand, groundUnderHouses, streetGroundAt } from "./reestablish-power-around.js";
import { createOwnSurfaces, createSunMap, dressScene, redrawTownMaps } from "./reestablish-power-light.js";
import { SPIRE_AT, buildSpire } from "./reestablish-power-spire.js";
import { buildTownside } from "./reestablish-power-townside.js";

export const DETAIL = { high: 1, medium: 0.5, low: 0.23 };
const SUN_SIZES = { high: 3072, medium: 2048, low: 1024 };
// What the two maps of shadows cover: the rock, and the Spire with the basin.
const LAND_SHADOWS = { middle: [40, 0, 40], half: 300, depth: 1200 };
const SPIRE_SHADOWS = { middle: [SPIRE_AT[0], 36, SPIRE_AT[2]], half: 205, depth: 1700 };
// The game's far parts that don't stay.
const FAR_PAINTS = ["rock", "spire", "glow", "steel"];
// The paints of what lies past the lip.
const CUT_PAINTS = ["slab", "steel", "rock", "plants"];

// Gives the page a moment between two pieces of work.
function rest() {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

// The game's own meshes of one part, by paint: only those that throw shadows,
// because the foes wear the same paints.
function meshesOf(scene, tools, zone, paints, isCaster) {
  const found = new Map();
  const wanted = new Map(paints.map((paint) => { return [tools.materialFor(zone, paint), paint]; }));
  scene.traverse((thing) => {
    if (thing.isMesh === true && thing.isInstancedMesh !== true && wanted.has(thing.material) && thing.userData.castsShade === isCaster) {
      found.set(wanted.get(thing.material), thing);
    }
  });
  return found;
}

// What the game made up and the real place doesn't have, as [left, right,
// near, far, low]: its thin mast behind the left row, and the small house at
// the canyon end with its bridge, which stands in the way of picture 01. The
// cables that led to it end inside the cabin.
const OLD_MAST = [-37, -29.5, 23.5, 31, -1];
const OLD_HOUSE = [-28.9, -12.2, 51.7, 71, 0.75];
const OLD_BRIDGE = [-22.6, -18.4, 48.4, 56, 7.2];
const OLD_CABLES = [-28.9, -12.2, 44.6, 71, -1];
// The street's ground under the tunnel, which has its own.
const TUNNEL_FLOOR = [-44.2, -28.3, 7.6, 16.4, -3];
const OLD_HOUSE_FOOT = [-25.2, -17.2, 55.8, 67.2, -3];

// Whether a place is in one of those boxes.
function isInBox([left, right, near, far, low], [x, y, z]) {
  return x > left && x < right && z > near && z < far && y > low;
}

// Leaves out every triangle that lies past the lip or in one of the boxes.
function cutAway(THREE, geometry, boxes, isCutAtLip) {
  const { array } = geometry.attributes.position;
  const corners = geometry.index.array;
  const kept = [];
  // It has been drawn already, and its old lists must leave the graphics card.
  geometry.dispose();
  for (let index = 0; index < corners.length; index += 3) {
    const places = [0, 1, 2].map((corner) => { return array.subarray(corners[index + corner] * 3, corners[index + corner] * 3 + 3); });
    const isPastLip = isCutAtLip && places.every(([, , z]) => { return z < LIP_START; });
    if (!isPastLip && !boxes.some((box) => { return places.every((place) => { return isInBox(box, place); }); })) {
      kept.push(corners[index], corners[index + 1], corners[index + 2]);
    }
  }
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(kept), 1));
}

// The hole in the floor of the right hall, a little wider: [left, right, near, far].
const FLOOR_HOLE = [19, 25.2, 35.4, 41.6];

// Lifts the game's ground where it drops away under the houses. It starts to
// fall before their walls, which nobody sees in the game. Only the hole in the
// hall's floor stays open.
function liftGround(THREE, geometry) {
  const { array } = geometry.attributes.position;
  const isDeep = [];
  for (let index = 0; index < array.length / 3; index += 1) {
    const [x, y, z] = array.subarray(index * 3, index * 3 + 3);
    isDeep.push(y < -10);
    const wanted = groundUnderHouses(x, z);
    const isGround = Math.abs(y - streetGroundAt(x, z)) < 0.05;
    if (y < -10 || (isGround && wanted < y)) {
      array[index * 3 + 1] = wanted;
    }
  }
  const corners = geometry.index.array;
  const kept = [];
  geometry.dispose();
  for (let index = 0; index < corners.length; index += 3) {
    const three = [corners[index], corners[index + 1], corners[index + 2]];
    const [allX, allZ] = [0, 2].map((axis) => { return three.map((corner) => { return array[corner * 3 + axis]; }); });
    const isOverHole = Math.max(...allX) > FLOOR_HOLE[0] && Math.min(...allX) < FLOOR_HOLE[1] && Math.max(...allZ) > FLOOR_HOLE[2] && Math.min(...allZ) < FLOOR_HOLE[3];
    if (!isOverHole || !three.some((corner) => { return isDeep[corner]; })) {
      kept.push(...three);
    }
  }
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(kept), 1));
}

// The meshes whose material `isWanted`, by the group they stand in.
function meshesByGroup(scene, isWanted) {
  const found = new Map();
  scene.traverse((thing) => {
    if (thing.isMesh === true && thing.isInstancedMesh !== true && isWanted(thing.material)) {
      if (!found.has(thing.parent)) {
        found.set(thing.parent, []);
      }
      found.get(thing.parent).push(thing);
    }
  });
  return found;
}

// A copy of a mesh's geometry with only what the town's shader reads.
function plainCopy(THREE, geometry) {
  const copy = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "uv", "aTint"]) {
    copy.setAttribute(name, geometry.attributes[name].clone());
  }
  if (geometry.index === null) {
    copy.setIndex(new THREE.BufferAttribute(new Uint32Array(Array.from({ length: geometry.attributes.position.count }, (unused, index) => { return index; })), 1));
  } else {
    copy.setIndex(geometry.index.clone());
  }
  return copy;
}

// Draws several meshes that belong together in one go: two of the hatch's
// leaves, or the plates of all nodes of one part of the town.
function joinMeshes(THREE, group, meshes, material) {
  const [[, geometry]] = joinPaints(THREE, meshes.map((mesh) => { return ["one", plainCopy(THREE, mesh.geometry)]; }));
  const joined = new THREE.Mesh(geometry, material);
  joined.userData.castsShade = meshes[0].userData.castsShade;
  group.add(joined);
  for (const mesh of meshes) {
    mesh.visible = false;
  }
  return joined;
}

// Joins the nodes' plates as soon as all of them have their power.
function createNodeJoiner(THREE, scene, own) {
  const groups = meshesByGroup(scene, (material) => { return material.defines !== undefined && material.defines.IS_NODE !== undefined; });
  let isDone = false;
  return function join() {
    if (isDone || Array.from(groups.values()).flat().some((mesh) => { return mesh.material.uniforms.uPower.value < 1; })) {
      return;
    }
    isDone = true;
    for (const [group, meshes] of groups) {
      own.push(joinMeshes(THREE, group, meshes, meshes[0].material).geometry);
    }
  };
}

// Builds it all into the scene. Returns { hatch, update(isUnderground),
// dispose() }: `hatch` is the left and the right half of the door in the street.
export async function buildScenery({ THREE, scene, renderer, tools, quality }) {
  const detail = DETAIL[quality];
  const own = [];
  const sun = new THREE.Vector3(...SUN).normalize();
  const landSun = createSunMap(THREE, sun, { ...LAND_SHADOWS, size: SUN_SIZES[quality] });
  const spireSun = createSunMap(THREE, sun, { ...SPIRE_SHADOWS, size: SUN_SIZES[quality] });
  own.push(landSun, spireSun);
  for (const mesh of meshesOf(scene, tools, "far", FAR_PAINTS, false).values()) {
    mesh.geometry.dispose();
    mesh.removeFromParent();
  }

  // The town: cut at the lip, and with what stands on and behind it.
  const nearby = meshesOf(scene, tools, "outside", ["yellow", "brown", "dark", "slab", "steel", "rock", "pressed", "cells", "plants", "glow"], true);
  for (const paint of CUT_PAINTS) {
    if (nearby.has(paint)) {
      cutAway(THREE, nearby.get(paint).geometry, [OLD_MAST], true);
    }
  }
  for (const [paint, mesh] of nearby) {
    if (paint !== "slab") {
      cutAway(THREE, mesh.geometry, [OLD_HOUSE, OLD_BRIDGE, OLD_HOUSE_FOOT], false);
    } else {
      cutAway(THREE, mesh.geometry, [OLD_HOUSE, TUNNEL_FLOOR], false);
    }
  }
  const cables = meshesByGroup(scene, (material) => { return material.defines !== undefined && material.defines.IS_CABLE !== undefined; });
  for (const cable of cables.get(nearby.get("slab").parent)) {
    cutAway(THREE, cable.geometry, [OLD_CABLES], false);
  }
  liftGround(THREE, nearby.get("slab").geometry);
  const townside = createShaper(THREE, detail);
  buildTownside(townside);
  await rest();
  const land = await buildLand(THREE, quality, rest);
  const townGroup = nearby.get("slab").parent;
  for (const [paint, geometry] of [...townside.build(), ["slab", land.floor]]) {
    const mesh = nearby.get(paint);
    if (mesh === undefined) {
      const added = new THREE.Mesh(geometry, tools.materialFor("outside", paint));
      added.userData.castsShade = true;
      townGroup.add(added);
      nearby.set(paint, added);
    } else {
      mesh.geometry.dispose();
      [[, mesh.geometry]] = joinPaints(THREE, [[paint, mesh.geometry], [paint, geometry]]);
    }
  }
  await rest();

  const tower = createShaper(THREE, detail);
  await buildSpire(tower, rest);
  const surfaces = createOwnSurfaces(THREE, tools, landSun, spireSun);
  own.push(surfaces.rock, surfaces.sand, surfaces.spire, surfaces.ravine);
  for (const mesh of meshesOf(scene, tools, "ravine", ["rock"], false).values()) {
    mesh.material = surfaces.ravine;
  }
  const hatch = [];
  for (const [parent, leaves] of meshesByGroup(scene, (material) => { return material === tools.materialFor("outside", "hatch"); })) {
    // Its four leaves slide in pairs (reestablish-power-shaft.js).
    for (const pair of [leaves.slice(0, 2), leaves.slice(2)]) {
      const half = joinMeshes(THREE, parent, pair, pair[0].material);
      own.push(half.geometry);
      hatch.push(half);
    }
  }
  const joinNodes = createNodeJoiner(THREE, scene, own);
  const group = new THREE.Group();
  // Adds a mesh of our own.
  function addMesh(geometry, material) {
    own.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    group.add(mesh);
    return mesh;
  }
  const rock = addMesh(land.rock, surfaces.rock);
  addMesh(land.sand, surfaces.sand);
  const shades = [];
  for (const [paint, geometry] of tower.build()) {
    addMesh(geometry, surfaces[paint]);
    shades.push(geometry);
  }
  scene.add(group);
  dressScene(scene);
  scene.updateMatrixWorld(true);
  // The rock under the town isn't built, so this keeps the sun out of the hill.
  const underTown = new THREE.PlaneGeometry(108, 134);
  underTown.rotateX(-Math.PI / 2);
  underTown.translate(2, -11, 34);
  landSun.draw(renderer, [underTown, rock.geometry, ...Array.from(nearby.values(), (mesh) => { return mesh.geometry; })]);
  underTown.dispose();
  spireSun.draw(renderer, [...shades, land.sand]);
  await rest();
  // Under the door in the street lies nothing that the sun's map knows, and what
  // isn't in it counts as shade. This keeps the closed door in the sun.
  const underDoor = new THREE.PlaneGeometry(HATCH_HALF * 2 + 0.8, HATCH_HALF * 2 + 0.8);
  underDoor.rotateX(-Math.PI / 2);
  underDoor.translate(0, -0.9, HATCH_MIDDLE);
  own.push(...redrawTownMaps(THREE, renderer, new Map([...nearby, ["door", { geometry: underDoor }]]), tools.materialFor("outside", "plants")));
  underDoor.dispose();
  return {
    hatch,
    // Under the ground nothing of the land can be seen.
    update(isUnderground) {
      group.visible = !isUnderground;
      joinNodes();
    },
    dispose() {
      scene.remove(group);
      for (const thing of own) {
        thing.dispose();
      }
    },
  };
}
