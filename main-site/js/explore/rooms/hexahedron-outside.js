// Explore: everything round the Hexahedron: the two great cubes with their
// lines of light, the desert between them and its sky. The room inside the
// first cube is in hexahedron-room.js, and its way out in hexahedron-tunnel.js.
import { seededRandom } from "../../play/hexahedron-scene-paint.js";
import { ACROSS_CRESTS, ALONG_CRESTS, CUBE_FOOT, CUBE_TOP, CUBES, DOOR, FIELD, FLOOR, HALF_CUBE, HALF_ROOM, LIT_PLACES, ROAD, roadAt, SAND, sandAt } from "./hexahedron-ground.js";
import { buildPlaces, rings } from "./hexahedron-places.js";
import { createSurfaces, paintGround } from "./hexahedron-shade.js";
import { CONCRETE, createShapes, LIGHT } from "./hexahedron-shapes.js";

const CONCRETE_TINT = [0.3, 0.34, 0.39];

const ROAD_TINT = [0.4, 0.44, 0.5];
// No light gets into the groove.
const GROOVE_TINT = [0.1, 0.115, 0.14];
// The groove over the door: half its width and its depth.
const GROOVE = { half: 0.95, deep: 1.3 };
// How far the lines along a cube's top run on past its corners.
const LINE_REACH = 170;
// Points across and along the dunes.
const SAND_GRIDS = { high: [250, 120], medium: [200, 92], low: [120, 60] };
const PEBBLES = { high: 480, medium: 300, low: 90 };
const SHAPE_DETAILS
 = { high: 1, medium: 0.8, low: 0.5 };
// Up to this share of the grid the points lie evenly, and then further and further apart.
const EVEN_SHARE = 0.82;
const EVEN_REACH = FIELD.radius + 14;

// A place at a cube: `aside` of its door, `y`, and `forward` from its middle.
function cubeSpot({ at, ahead }, aside, y, forward) {
  return [at[0] + ahead[0] * forward + ahead[1] * aside, y, at[1] + ahead[1] * forward - ahead[0] * aside];
}

// One cube of cast stone with the groove, the doorway and the road up to it.
function addCube(shapes, cube, hasWayIn) {
  const spot = (aside, y, forward) => { return cubeSpot(cube, aside, y, forward); };
  // A face from its corners in any order round it, looking the way `outward` says.
  function panel(corners, outward, tint, kind) {
    const [first, second, third] = corners;
    const a = second.map((value, axis) => { return value - first[axis]; });
    const b = third.map((value, axis) => { return value - first[axis]; });
    const normal = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const [toX, , toZ] = cubeSpot({ at: [0, 0], ahead: cube.ahead }, outward[0], 0, outward[2]);
    let ordered = corners;
    if (normal[0] * toX + normal[1] * outward[1] + normal[2] * toZ < 0) {
      ordered = corners.slice().reverse();
    }
    shapes.face(ordered, tint, kind);
  }
  function front(left, right, low, high, forward) {
    panel([spot(left, low, forward), spot(right, low, forward), spot(right, high, forward), spot(left, high, forward)], [0, 0, 1], CONCRETE_TINT, CONCRETE);
  }
  const far = HALF_CUBE;
  front(-far, -DOOR.half, CUBE_FOOT, CUBE_TOP, far);
  front(DOOR.half, far, CUBE_FOOT, CUBE_TOP, far);
  front(-DOOR.half, -GROOVE.half, DOOR.top, CUBE_TOP, far);
  front(GROOVE.half, DOOR.half, DOOR.top, CUBE_TOP, far);
  front(-DOOR.half, DOOR.half, CUBE_FOOT, FLOOR, far);
  front(-GROOVE.half, GROOVE.half, DOOR.top, CUBE_TOP, far - GROOVE.deep);
  for (const side of [-1, 1]) {
    const edge = side * GROOVE.half;
    panel([spot(edge, DOOR.top, far), spot(edge, CUBE_TOP, far), spot(edge, CUBE_TOP, far - GROOVE.deep), spot(edge, DOOR.top, far - GROOVE.deep)], [-side, 0, 0], GROOVE_TINT, CONCRETE);
    panel([spot(side * far, CUBE_FOOT, -far), spot(side * far, CUBE_FOOT, far), spot(side * far, CUBE_TOP, far), spot(side * far, CUBE_TOP, -far)], [side, 0, 0], CONCRETE_TINT, CONCRETE);
  }
  panel([spot(-far, CUBE_FOOT, -far), spot(far, CUBE_FOOT, -far), spot(far, CUBE_TOP, -far), spot(-far, CUBE_TOP, -far)], [0, 0, -1], CONCRETE_TINT, CONCRETE);
  panel([spot(-far, CUBE_TOP, -far), spot(far, CUBE_TOP, -far), spot(far, CUBE_TOP, far), spot(-far, CUBE_TOP, far)], [0, 1, 0], CONCRETE_TINT, CONCRETE);
  panel([spot(-far, CUBE_FOOT, -far), spot(far, CUBE_FOOT, -far), spot(far, CUBE_FOOT, far), spot(-far, CUBE_FOOT, far)], [0, -1, 0], CONCRETE_TINT, CONCRETE);
  if (!hasWayIn) {
    // The way into the other cube is shut off by violet light.
    const deep = far - 5;
    for (const side of [-1, 1]) {
      const edge = side * DOOR.half;
      panel([spot(edge, FLOOR, far), spot(edge, DOOR.top, far), spot(edge, DOOR.top, deep), spot(edge, FLOOR, deep)], [-side, 0, 0], [0.34, 0.2, 0.62], CONCRETE);
    }
    panel([spot(-DOOR.half, DOOR.top, far), spot(DOOR.half, DOOR.top, far), spot(DOOR.half, DOOR.top, deep), spot(-DOOR.half, DOOR.top, deep)], [0, -1, 0], [0.34, 0.2, 0.62], CONCRETE);
    panel([spot(-DOOR.half, FLOOR, far), spot(DOOR.half, FLOOR, far), spot(DOOR.half, FLOOR, deep), spot(-DOOR.half, FLOOR, deep)], [0, 1, 0], [0.34, 0.2, 0.62], CONCRETE);
    panel([spot(-DOOR.half, FLOOR, deep), spot(DOOR.half, FLOOR, deep), spot(DOOR.half, DOOR.top, deep), spot(-DOOR.half, DOOR.top, deep)], [0, 0, 1], [0.95, 0.42, 2.1], LIGHT);
  }
  // The road: a deck between two low walls, down to the sand.
  const turn = Math.atan2(cube.ahead[0], cube.ahead[1]);
  const lean = Math.atan2(roadAt(0) - roadAt(ROAD.length), ROAD.length);
  const long = ROAD.length / Math.cos(lean);
  const middle = (roadAt(0) + roadAt(ROAD.length)) / 2;
  shapes.block({ at: spot(0, middle - 0.6, far + ROAD.length / 2), size: [ROAD.half * 2, 1.2, long], turns: [turn, lean, 0], tint: ROAD_TINT, kind: CONCRETE, edge: 0.05 });
  for (const side of [-1, 1]) {
    shapes.block({ at: spot(side * (ROAD.half + 0.22), middle - 0.5, far + ROAD.length / 2), size: [0.45, 1.75, long], turns: [turn, lean, 0], tint: CONCRETE_TINT, kind: CONCRETE, edge: 0.05 });
  }
  // Only what stands over the sand throws a shadow.
  shapes.shadow([far, far + ROAD.length * 0.78].flatMap((forward) => {
    return [-1, 1].flatMap((side) => { return [spot(side * (ROAD.half + 0.4), SAND, forward), spot(side * (ROAD.half + 0.4), roadAt(forward - far) + 0.3, forward)]; });
  }), SAND);
  shapes.shadow([[-far, -far], [far, -far], [far, far], [-far, far]].flatMap(([aside, forward]) => { return [spot(aside, SAND, forward), spot(aside, CUBE_TOP, forward)]; }), SAND);
}

// The lines of light along the edges of both cubes, as ribbons.
function makeLines(THREE) {
  const positions = [];
  const others = [];
  const looks = [];
  // A piece of a line, with its brightness at both ends.
  function addPiece(start, end, bright, dim) {
    const corners = [[start, end, -1, bright], [end, start, 1, dim], [end, start, -1, dim], [start, end, -1, bright], [start, end, 1, bright], [end, start, -1, dim]];
    for (const [here, other, side, strength] of corners) {
      positions.push(...here);
      others.push(...other);
      looks.push(side, 0.055, strength);
    }
  }
  for (const cube of CUBES) {
    const far = HALF_CUBE + 0.04;
    for (const [aside, forward] of [[-far, -far], [far, -far], [far, far], [-far, far]]) {
      addPiece(cubeSpot(cube, aside, CUBE_FOOT, forward), cubeSpot(cube, aside, CUBE_TOP, forward), 1.25, 1.25);
    }
    const y = CUBE_TOP + 0.04;
    for (const side of [-far, far]) {
      for (const make of [(along) => { return cubeSpot(cube, along, y, side); }, (along) => { return cubeSpot(cube, side, y, along); }]) {
        addPiece(make(-far), make(far), 1.25, 1.25);
        // Past the corners they run on and fade.
        for (const way of [-1, 1]) {
          addPiece(make(way * far), make(way * LINE_REACH * 0.5), 1.25, 0.8);
          addPiece(make(way * LINE_REACH * 0.5), make(way * LINE_REACH), 0.8, 0);
        }
      }
    }
  }
  // The soft glow round the rings of light: a narrow bright one in a wide faint one.
  for (const { path, colour } of rings) {
    let sign = 1;
    if (colour[0] > colour[2]) {
      sign = -1;
    }
    for (const [wide, bright] of [[0.42, 0.9], [1.7, 0.2]]) {
      // Every point looks along the ring, so that the pieces join without a seam.
      function addPoint(index, side) {
        const before = path[Math.max(0, index - 1)];
        const after = path[Math.min(path.length - 1, index + 1)];
        positions.push(...path[index]);
        others.push(...path[index].map((value, axis) => { return value + after[axis] - before[axis]; }));
        looks.push(side, wide * sign, bright * Math.min(1, index / 4, (path.length - 1 - index) / 4));
      }
      for (let index = 0; index + 1 < path.length; index += 1) {
        for (const [step, side] of [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]]) {
          addPoint(index + step, side);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("aOther", new THREE.BufferAttribute(new Float32Array(others), 3));
  geometry.setAttribute("aLine", new THREE.BufferAttribute(new Float32Array(looks), 3));
  return geometry;
}

// Where a row or column of the sand lies, in metres from the middle of the field.
function gridPlace(share) {
  const away = Math.abs(share);
  if (away <= EVEN_SHARE) {
    return (share / EVEN_SHARE) * EVEN_REACH;
  }
  const past = (away - EVEN_SHARE) / (1 - EVEN_SHARE);
  return Math.sign(share) * (EVEN_REACH + past * past * (FIELD.end - EVEN_REACH));
}

// How far the sand sinks away under the Lighthouse's sundial, so that none of it comes up
// through the thin dark floor. Only the drawn sand does: what stands there keeps its height.
function underSundial(x, z) {
  const { at } = LIT_PLACES.find((place) => { return place.id === "lighthouse"; });
  if (Math.hypot(x - at[0], z - at[1]) < 9.6) {
    return 0.3;
  }
  return 0;
}

// The sand, in a grid that lies along the crests of the dunes, so that they stay sharp.
function makeSand(THREE, [acrossCount, alongCount]) {
  const positions = new Float32Array((acrossCount + 1) * (alongCount + 1) * 3);
  const normals = new Int8Array((acrossCount + 1) * (alongCount + 1) * 4);
  const corners = [];
  const step = 0.7;
  let index = 0;
  for (let row = 0; row <= alongCount; row += 1) {
    const along = gridPlace((row / alongCount) * 2 - 1);
    for (let column = 0; column <= acrossCount; column += 1) {
      const across = gridPlace((column / acrossCount) * 2 - 1);
      const x = FIELD.at[0] + across * ACROSS_CRESTS[0] + along * ALONG_CRESTS[0];
      const z = FIELD.at[1] + across * ACROSS_CRESTS[1] + along * ALONG_CRESTS[1];
      positions[index * 3] = x;
      positions[index * 3 + 1] = Math.max(-150, sandAt(x, z) - underSundial(x, z));
      positions[index * 3 + 2] = z;
      const slopeX = (sandAt(x + step, z) - sandAt(x - step, z)) / (step * 2);
      const slopeZ = (sandAt(x, z + step) - sandAt(x, z - step)) / (step * 2);
      const length = Math.hypot(slopeX, 1, slopeZ);
      normals[index * 4] = Math.round((-slopeX / length) * 127);
      normals[index * 4 + 1] = Math.round((1 / length) * 127);
      normals[index * 4 + 2] = Math.round((-slopeZ / length) * 127);
      if (row < alongCount && column < acrossCount) {
        const next = index + acrossCount + 1;
        corners.push(index, next + 1, index + 1, index, next, next + 1);
      }
      index += 1;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 4, true));
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(corners), 1));
  return geometry;
}

// Builds it all into `group`. `grain` is the room's plaster picture. Returns
// { surfaces, update({ view, seconds }), dispose() }.
export async function buildOutside({ THREE, renderer, quality }, group, grain, rest) {
  const shapes = createShapes(THREE, SHAPE_DETAILS[quality]);
  addCube(shapes, CUBES[0], true);
  addCube(shapes, CUBES[1], false);
  const spills = await buildPlaces(shapes, PEBBLES[quality], rest);
  const random = seededRandom(77031);
  const ground = paintGround(THREE, quality, { heightAt: sandAt, shadows: shapes.shadows, spills: spills.map((spill) => { return { ...spill, random }; }) });
  await rest();
  const surfaces = createSurfaces(THREE, { grain, ground: ground.texture });
  const things = new THREE.Mesh(shapes.build(), surfaces.thing);
  await rest();
  const sand = new THREE.Mesh(makeSand(THREE, SAND_GRIDS[quality]), surfaces.sand);
  await rest();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), surfaces.sky);
  sky.frustumCulled = false;
  const lines = new THREE.Mesh(makeLines(THREE), surfaces.line);
  lines.frustumCulled = false;
  sky.renderOrder = 1;
  lines.renderOrder = 2;
  group.add(things, sand, sky, lines);
  return {
    surfaces,
    update({ view, seconds }) {
      surfaces.uniforms.uSeconds.value = seconds;
      surfaces.uniforms.uAirShare.value = view.airShare;
      renderer.getDrawingBufferSize(surfaces.uniforms.uFrame.value);
    },
    dispose() {
      ground.dispose();
      surfaces.dispose();
    },
  };
}

// How far into the stone the room lies behind the cube's face.
export const WALL_THICKNESS = HALF_CUBE - HALF_ROOM;
