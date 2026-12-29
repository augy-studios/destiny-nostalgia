// Explore: the wind turbines behind the Farm's field: tall round poles of flaking
// cream paint, a star of arms with upright vanes two thirds up, and on top three
// long blades that bend out, twist round each other and meet again. The blades
// turn slowly. Between them lie the ones that fell.

import { countFor } from "../../fishing/scene-parts.js";
import { RUST, STEEL, addAir, lookOf } from "./the-farm-around-look.js";

// Where they stand: [x, z, how tall to the hub, size of the head].
const STANDING = [
  [-109, 101, 27, 1.15], [-147, 82, 27, 1.05], [-106, 125, 24, 1], [-151, 149, 25, 1], [-192, 146, 26, 1], [-150, 203, 26, 1.05], [-222, 206, 27, 1.1], [-92, 184, 25, 1], [-196, 88, 25, 1], [-262, 150, 27, 1.1], [-190, 262, 28, 1.1], [-110, 262, 27, 1.1], [-290, 236, 30, 1.2],
];
// The wrecked ones: [x, z, how high the stump is, the way its pole fell].
const FALLEN = [[-128, 158, 5.4, 2.3], [-131, 96, 7, 0.6], [-120, 172, 5, 1.2], [-168, 178, 6.4, 2.8], [-214, 122, 5, 0.2]];

const PAINT = lookOf(STEEL, 2.6, [1.02, 0.86, 0.7]);
const IRON = lookOf(RUST, 2.6, [0.8, 0.72, 0.7]);

// One blade as rows of a flat bar: out from the hub, up and round, and back in.
// `rows` is how many pieces. Returns places with the way the bar is wide.
function bladePlaces(rows, start) {
  const places = [];
  for (let row = 0; row <= rows; row += 1) {
    const share = row / rows;
    const out = 0.5 + 2.9 * Math.pow(Math.sin(Math.PI * (0.04 + share * 0.9)), 0.8);
    const angle = start + (share - 0.5) * 2.5;
    places.push({ x: Math.cos(angle) * out, y: 0.9 + share * 7, z: Math.sin(angle) * out, angle });
  }
  return places;
}

// The turning head: three blades with a front, a back and edges, and the hub.
function headGeometry(THREE, quality) {
  const rows = countFor(quality, 18, 10, 5);
  const positions = [];
  const indices = [];
  for (let blade = 0; blade < 3; blade += 1) {
    const places = bladePlaces(rows, (blade / 3) * Math.PI * 2);
    places.forEach(function addRow(place, row) {
      // Wide along the way it goes round, thin outward.
      const wide = 0.38 * (0.75 + 0.5 * Math.sin((row / rows) * Math.PI));
      const thin = 0.09;
      const alongX = -Math.sin(place.angle);
      const alongZ = Math.cos(place.angle);
      const outX = Math.cos(place.angle);
      const outZ = Math.sin(place.angle);
      for (const [side, depth] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        positions.push(place.x + alongX * side * wide + outX * depth * thin, place.y, place.z + alongZ * side * wide + outZ * depth * thin);
      }
      if (row > 0) {
        const corner = positions.length / 3 - 4;
        for (let edge = 0; edge < 4; edge += 1) {
          const next = (edge + 1) % 4;
          indices.push(corner - 4 + edge, corner - 4 + next, corner + next, corner - 4 + edge, corner + next, corner + edge);
        }
      }
    });
    const first = positions.length / 3 - (rows + 1) * 4;
    const last = positions.length / 3 - 4;
    indices.push(first, first + 2, first + 1, first, first + 3, first + 2, last, last + 1, last + 2, last, last + 2, last + 3);
  }
  // The spindle up the middle.
  const start = positions.length / 3;
  for (const height of [0, 8.1]) {
    for (let side = 0; side < 5; side += 1) {
      const angle = (side / 5) * Math.PI * 2;
      positions.push(Math.cos(angle) * 0.13, height, Math.sin(angle) * 0.13);
    }
  }
  for (let side = 0; side < 5; side += 1) {
    const next = (side + 1) % 5;
    indices.push(start + side, start + 5 + side, start + 5 + next, start + side, start + 5 + next, start + next);
  }
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  indexed.setIndex(indices);
  const geometry = indexed.toNonIndexed();
  indexed.dispose();
  geometry.computeVertexNormals();
  return geometry;
}

// What stands still of one: pole, arms with vanes and the drum under the head.
function addPole(made, level, x, z, ground, tall, turn) {
  const sides = 8 + level * 3;
  made.moveTo(x, ground - 1, z, turn);
  made.setFootShade(0.3);
  made.round(0.44, 0.66, tall + 1, sides, 0, 0, 0, PAINT);
  made.round(1.1, 1.3, 1.5, sides, 0, 0, 0, lookOf(STEEL, 2.6, [0.62, 0.58, 0.52], 0.7));
  made.round(0.62, 0.62, 0.5, sides, 0, tall * 0.5, 0, IRON);
  made.round(0.7, 0.7, 1.8, sides, 0, tall * 0.7, 0, IRON);
  made.round(0.9, 0.52, 0.8, sides, 0, tall - 0.6, 0, IRON);
  made.round(0.7, 0.9, 1.7, sides, 0, tall + 0.2, 0, IRON);
  const arms = 3 + level;
  for (let arm = 0; arm < arms; arm += 1) {
    const angle = (arm / arms) * 6.283;
    const outX = Math.sin(angle) * 2.9;
    const outZ = Math.cos(angle) * 2.9;
    made.beam([0, tall * 0.7 + 1.5, 0], [outX, tall * 0.7 + 1.2, outZ], 0.13, IRON);
    made.beam([0, tall * 0.7 + 0.4, 0], [outX, tall * 0.7 + 0.7, outZ], 0.1, IRON);
    made.box(0.3, 2, 0.16, outX, tall * 0.7 - 0.1, outZ, IRON, angle);
  }
}

// Puts up the poles and the wrecks. Returns the places of the heads.
export function addTurbines(made, random, quality, heightAt) {
  const level = countFor(quality, 2, 1, 0);
  const heads = [];
  STANDING.forEach(function putUp([x, z, tall, size], index) {
    const ground = heightAt(x, z);
    let detail = level;
    if (index > 4) {
      detail = Math.max(0, level - 1);
    }
    addPole(made, detail, x, z, ground, tall, random() * 3);
    heads.push({ x, y: ground + tall + 0.7, z, size, start: random() * 6.283 });
  });
  for (const [x, z, stump, fell] of FALLEN) {
    const ground = heightAt(x, z);
    made.moveTo(x, ground - 0.8, z, fell);
    made.setFootShade(0.25);
    made.round(0.6, 0.7, stump + 0.8, 8 + level * 2, 0, 0, 0, PAINT);
    made.round(1.1, 1.3, 1.5, 8 + level * 2, 0, 0, 0, lookOf(STEEL, 2.6, [0.62, 0.58, 0.52], 0.7));
    // The rest of the pole hangs from the break down to the ground.
    made.beam([0, stump + 0.6, 0], [7, stump * 0.62 + 0.8, 1.2], 0.95, PAINT);
    made.beam([7, stump * 0.62 + 0.8, 1.2], [18, 0.9, 3.4], 0.86, PAINT);
    const places = bladePlaces(5 + level * 3, 0.4);
    for (let piece = 1; piece < places.length; piece += 1) {
      const from = places[piece - 1];
      const to = places[piece];
      made.beam([17 + from.y * 0.8, 1.1 + from.x * 0.5, 4 + from.z], [17 + to.y * 0.8, 1.1 + to.x * 0.5, 4 + to.z], 0.16, IRON, 0.7);
      made.beam([19 + from.y * 0.7, 0.7 + from.z * 0.2, 2 - from.x], [19 + to.y * 0.7, 0.7 + to.z * 0.2, 2 - to.x], 0.16, IRON, 0.7);
    }
  }
  return heads;
}

// The turning heads, all in one mesh. `time.value` is the clock.
export function makeHeads(THREE, { heads, quality, air, time }) {
  const material = addAir(new THREE.MeshLambertMaterial({ color: "#6d4a38", side: THREE.DoubleSide }), air, "turbines", function addTurn(shader) {
    shader.uniforms.turnTime = time;
    shader.vertexShader = "uniform float turnTime;\n" + shader.vertexShader
      .replace("#include <beginnormal_vertex>", [
        "#include <beginnormal_vertex>",
        "float turned = turnTime * (0.32 + 0.12 * fract(instanceMatrix[3].x * 0.37));",
        "mat3 turning = mat3(cos(turned), 0.0, -sin(turned), 0.0, 1.0, 0.0, sin(turned), 0.0, cos(turned));",
        "objectNormal = turning * objectNormal;",
      ].join("\n"))
      .replace("#include <begin_vertex>", "vec3 transformed = turning * position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", [
      "float flaked = texture2D(noiseMap, vec2(farmPlace.y * 0.31, farmFacing.x * 0.2 + farmPlace.y * 0.07)).b;",
      "diffuseColor.rgb *= mix(vec3(0.5), vec3(2.3, 2.5, 2.4), smoothstep(0.56, 0.7, flaked)) * (0.7 + 0.6 * flaked);",
    ].join("\n"));
  });
  const mesh = new THREE.InstancedMesh(headGeometry(THREE, quality), material, heads.length);
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const upward = new THREE.Vector3(0, 1, 0);
  heads.forEach(function place(head, index) {
    quaternion.setFromAxisAngle(upward, head.start);
    matrix.compose(new THREE.Vector3(head.x, head.y, head.z), quaternion, new THREE.Vector3(head.size, head.size, head.size));
    mesh.setMatrixAt(index, matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.name = "around-turbine-heads";
  mesh.castShadow = false;
  return mesh;
}
