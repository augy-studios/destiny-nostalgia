// Explore: small things in the Bay of Drowned Wishes (see
// drowned-wishes-around.js): ferns on the cliff's ledges, grass, flowers and
// hanging moss in the chamber, and the light that falls through its roof.

import { countFor } from "../../fishing/scene-parts.js";
import { placeMany } from "../../fishing/scene-plants.js";
import { fractalNoise } from "../../fishing/scene-terrain.js";
import { lairFloorAt } from "./drowned-wishes-around-lair.js";
import { makeTuftCards } from "./drowned-wishes-around-land.js";
import { DOOR, LAIR } from "./drowned-wishes-around-plan.js";

// Plants the ferns, the chamber's grass and flowers. `cliffs` are the cliff's
// stretches, whose level places carry the ferns. Returns the mesh of it all.
export async function addPetals(THREE, { group, random, quality, materials, cliffs, breathe }) {
  const plants = [];
  const wanted = countFor(quality, 1100, 560, 170);
  const ledges = [];
  for (const cliff of cliffs) {
    const position = cliff.geometry.getAttribute("position");
    const normal = cliff.geometry.getAttribute("normal");
    for (let index = 0; index < position.count; index += 1) {
      const height = position.getY(index);
      if (normal.getY(index) > 0.38 && height > 3.5 && height < 44 && Math.hypot(position.getX(index) - DOOR.x, height - 5, position.getZ(index) - DOOR.z) > 8 && position.getX(index) < 100 && fractalNoise(position.getX(index) * 0.1 + 50, position.getZ(index) * 0.1 + height * 0.1 + 50, 907, 2) > 0.47) {
        ledges.push([position.getX(index), height, position.getZ(index)]);
        // Most of them round the door.
        if (position.getZ(index) < -85 && position.getX(index) < 92) {
          ledges.push(ledges[ledges.length - 1], ledges[ledges.length - 1], ledges[ledges.length - 1]);
        }
      }
    }
    await breathe();
  }
  for (let index = 0; index < wanted && ledges.length > 0; index += 1) {
    const ledge = ledges[Math.floor(random() * ledges.length)];
    const size = 0.7 + random() * 0.9;
    const warm = random();
    plants.push({ x: ledge[0] + (random() - 0.5), y: ledge[1] - 0.15, z: ledge[2] + (random() - 0.5), sx: size * 1.9, sy: size * 0.8, sz: size * 1.9, rotation: random() * 6.3, tiltX: (random() - 0.5) * 0.7, tiltZ: 0.3 * random(), colour: new THREE.Color().setRGB(1.3 + warm * 0.9, 1.35 + warm * 0.5, 0.7) });
  }
  // Grass and flowers on the chamber's floor, thickest in the light.
  for (let index = 0; index < countFor(quality, 1500, 800, 220); index += 1) {
    const angle = random() * Math.PI * 2;
    const reach = Math.sqrt(random()) * 17;
    const pointX = LAIR.x + Math.cos(angle) * reach;
    const pointZ = LAIR.z + Math.sin(angle) * reach;
    if (fractalNoise(pointX * 0.16 + 3, pointZ * 0.16 + 90, 687, 2) < 0.43) {
      continue;
    }
    const size = 0.22 + random() * random() * 0.6;
    const colour = new THREE.Color().setRGB(1.1 + random() * 0.45, 1.05, 0.5);
    if (index % 14 === 0) {
      colour.setRGB(2.6, 1.1, 3.4);
    }
    plants.push({ x: pointX, y: lairFloorAt(pointX, pointZ) - 0.03, z: pointZ, sx: size * 2.6, sy: size, sz: size * 2.6, rotation: random() * 6.3, colour });
  }
  // Moss that hangs from the rim of the hole.
  for (let index = 0; index < countFor(quality, 60, 34, 14); index += 1) {
    const angle = random() * Math.PI * 2;
    const reach = 7.1 + random() * 1.2;
    plants.push({ x: LAIR.holeX + Math.cos(angle) * reach, y: 22.6 - random() * 2, z: LAIR.holeZ + Math.sin(angle) * reach, sx: 0.75, sy: 2 + random() * random() * 6, sz: 0.75, rotation: random() * 6.3, tiltX: Math.PI, colour: new THREE.Color().setRGB(1.9, 1.7, 0.8) });
  }
  const tuft = makeTuftCards(THREE, "#2a2810", "#837a34");
  const mesh = placeMany(THREE, group, tuft, materials.grass, plants);
  mesh.name = "around-ferns";
  return mesh;
}

// The warm light that stands in the chamber under the hole, as a soft column.
export function makeShaft(THREE, shared) {
  const geometry = new THREE.CylinderGeometry(6.4, 10.5, 34, 28, 1, true);
  geometry.translate(LAIR.holeX - 1.4, LAIR.floor + 17, LAIR.holeZ + 0.8);
  const material = new THREE.ShaderMaterial({
    uniforms: { airTime: shared.airTime, sunLight: shared.sunLight },
    vertexShader: [
      "varying vec3 seen;",
      "varying vec3 outward;",
      "varying vec3 place;",
      "void main() {",
      "  vec4 inView = modelViewMatrix * vec4(position, 1.0);",
      "  seen = inView.xyz;",
      "  outward = normalMatrix * normal;",
      "  place = position;",
      "  gl_Position = projectionMatrix * inView;",
      "}",
    ].join("\n"),
    fragmentShader: [
      "uniform float airTime;",
      "uniform vec3 sunLight;",
      "varying vec3 seen;",
      "varying vec3 outward;",
      "varying vec3 place;",
      "void main() {",
      "  float through = abs(dot(normalize(seen), normalize(outward)));",
      "  float high = (place.y - " + LAIR.floor.toFixed(1) + ") / 34.0;",
      "  float soft = through * through * smoothstep(0.0, 0.16, high) * smoothstep(1.0, 0.45, high) * smoothstep(0.5, 6.0, length(seen));",
      "  float streak = 0.75 + 0.25 * sin(atan(outward.x, outward.z) * 7.0 + airTime * 0.05);",
      "  gl_FragColor = vec4(sunLight * vec3(0.105, 0.066, 0.062) * soft * streak, 1.0);",
      "}",
    ].join("\n"),
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-shaft";
  mesh.renderOrder = 3;
  return mesh;
}
