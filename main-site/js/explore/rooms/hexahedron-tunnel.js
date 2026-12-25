// Explore: the way into the Hexahedron: the tight tunnel full of pink light
// that runs through the stone, from the room's door out to the desert.
import { DOOR, FLOOR, HALF_CUBE, HALF_ROOM } from "./hexahedron-ground.js";

const TUNNEL_VERTEX = `
  attribute vec2 aEdge;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec2 vEdge;
  void main() {
    vPlace = position;
    vNormal = normal;
    vEdge = aEdge;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;
// Pink light fills it. It is strongest along the edges of the floor and the
// roof, and fades towards the desert.
const TUNNEL_FRAGMENT = `
  uniform sampler2D uGrain;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec2 vEdge;
  void main() {
    vec2 spot = vPlace.zy;
    if (abs(vNormal.y) > 0.5) {
      spot = vPlace.zx;
    }
    float wear = texture2D(uGrain, spot * 0.11).r * 0.7 + texture2D(uGrain, spot * 0.6 + 0.3).r * 0.45;
    float along = (vPlace.z - ${HALF_ROOM.toFixed(1)}) / ${(HALF_CUBE - HALF_ROOM).toFixed(1)};
    float nearEdge = min(vEdge.x, vEdge.y);
    float strip = smoothstep(0.17, 0.10, abs(nearEdge - 0.16)) * step(abs(vNormal.y), 0.5);
    float depth = 0.35 + 0.65 * sin(clamp(along, 0.0, 1.0) * 3.14159);
    vec3 pink = mix(vec3(1.05, 0.20, 0.46), vec3(0.62, 0.26, 0.86), smoothstep(0.55, 1.0, along));
    vec3 colour = pink * (0.25 + wear * 0.95) * (0.55 + depth) * (0.75 + 0.6 * exp(-nearEdge * 1.4));
    colour += vec3(3.0, 1.35, 2.1) * strip * (0.55 + 0.45 * depth);
    // Seams between the slabs it is lined with.
    float seam = smoothstep(0.485, 0.5, abs(fract(vPlace.z / 2.25) - 0.5));
    colour *= 1.0 - seam * 0.55 * (1.0 - strip);
    gl_FragColor = vec4(colour, 1.0);
  }
`;

// The four sides of the tunnel through the stone.
function makeTunnel(THREE, material) {
  const positions = [];
  const normals = [];
  const edges = [];
  const start = HALF_ROOM - 0.02;
  const end = HALF_CUBE + 0.01;
  const tall = DOOR.top - FLOOR;
  // `corners` in order round it; `spots` say how far each is from the side's two long edges.
  function addSide(corners, normal, wide) {
    for (const index of [0, 1, 2, 0, 2, 3]) {
      positions.push(...corners[index]);
      normals.push(...normal);
      let fromFirst = 0;
      if (index > 1) {
        fromFirst = wide;
      }
      edges.push(fromFirst, wide - fromFirst);
    }
  }
  const { half, top } = DOOR;
  addSide([[-half, FLOOR, start], [-half, FLOOR, end], [-half, top, end], [-half, top, start]], [1, 0, 0], tall);
  addSide([[half, FLOOR, start], [half, FLOOR, end], [half, top, end], [half, top, start]], [-1, 0, 0], tall);
  addSide([[-half, FLOOR, start], [-half, FLOOR, end], [half, FLOOR, end], [half, FLOOR, start]], [0, 1, 0], half * 2);
  addSide([[-half, top, start], [-half, top, end], [half, top, end], [half, top, start]], [0, -1, 0], half * 2);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute("aEdge", new THREE.BufferAttribute(new Float32Array(edges), 2));
  return new THREE.Mesh(geometry, material);
}

// Builds the tunnel. `grain` is the plaster picture of the room. Returns { mesh, dispose() }.
export function buildTunnel(THREE, grain) {
  const material = new THREE.ShaderMaterial({ vertexShader: TUNNEL_VERTEX, fragmentShader: TUNNEL_FRAGMENT, uniforms: { uGrain: { value: grain } }, side: THREE.DoubleSide });
  return {
    mesh: makeTunnel(THREE, material),
    dispose() {
      material.dispose();
    },
  };
}
