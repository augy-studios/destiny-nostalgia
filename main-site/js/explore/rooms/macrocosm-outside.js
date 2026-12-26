// Explore: what lies round Macrocosm's hall. The raid shows a pale glow in grey
// mist there, with bare branches as thick as towers, white ribbons, floating
// rubble and a dark pyramid far off. Nobody has shown the hall itself from
// outside, so that is ours: a hall of dark stone that hangs in the mist.
import { seededRandom } from "../../play/macrocosm-scene-paint.js";
import { tornWidth } from "../../play/macrocosm-scene-growths.js";
import { taperedTube } from "../../play/macrocosm-scene-shapes.js";
import { MACROCOSM_HAZE } from "./macrocosm-haze.js";
import { createKit } from "./macrocosm-kit.js";
import { HALL } from "./macrocosm-plan.js";

const SWEEP = 5;
// Dark shapes in the mist: points of a branch, its thickness, and how much of it
// the mist leaves (1 is black).
const BRANCHES = [
  [[[-260, -150, -330], [-190, 40, -300], [-80, 150, -280], [90, 190, -290], [240, 150, -330]], [24, 20, 15, 9, 2], 0.36],
  [[[-80, 150, -280], [-40, 210, -300], [40, 270, -330]], [10, 6, 1], 0.32],
  [[[-20, 176, -284], [40, 120, -250], [120, 96, -240], [190, 104, -250]], [8, 6, 4, 1], 0.42],
  [[[300, -210, 60], [250, -40, 20], [170, 80, -20], [150, 170, -80], [70, 230, -130]], [22, 19, 14, 9, 2], 0.5],
  [[[170, 80, -20], [200, 140, 40], [180, 200, 110]], [9, 6, 1], 0.46],
  [[[-330, -120, 210], [-250, 10, 190], [-180, 120, 150], [-60, 170, 170], [60, 150, 230]], [20, 17, 12, 7, 1], 0.42],
  [[[-180, 120, 150], [-200, 190, 90], [-160, 240, 20]], [8, 5, 1], 0.4],
  [[[60, -260, 330], [100, -100, 300], [190, 20, 280], [260, 60, 230]], [16, 13, 8, 1], 0.38],
];
// Pyramids: x, y, z, half width, height, darkness.
const PYRAMIDS = [[230, -90, -620, 190, 150, 0.34], [-420, -70, 520, 150, 120, 0.26]];
const RIBBONS = [
  { points: [[-69, 37, 30], [-116, 60, 60], [-170, 40, 40], [-230, -30, -20]], wide: 9, facing: [0.3, 0.9, 0.2] },
  { points: [[-69, -14, -10], [-110, -4, -34], [-140, -44, -70], [-150, -130, -90]], wide: 8, facing: [0.4, 0.8, 0.3] },
  { points: [[-69, 21, 48], [-104, 10, 104], [-80, -34, 180], [10, -80, 230], [110, -90, 240]], wide: 7, facing: [0.1, 0.9, 0.4] },
  // Two roots as thick as towers, which the hall rests on.
  { points: [[190, -190, 170], [90, -112, 106], [-10, -81, 54], [-100, -70, 0], [-170, 6, -60], [-210, 90, -80]], wide: 13, facing: [0.1, 1, 0.1], cup: -0.6, thick: 0.35 },
  { points: [[-180, -190, 140], [-110, -104, 76], [-30, -80, 10], [50, -78, -44], [120, -30, -116], [150, 60, -190]], wide: 10, facing: [0.1, 1, -0.1], cup: -0.6, thick: 0.35 },
  { points: [[68, -27, -12], [110, -44, -30], [150, -30, -80], [180, 30, -130]], wide: 6, facing: [-0.3, 0.9, 0.3] },
];

// The dark shapes, all in one mesh. Their colour comes from the mist itself.
function makeShapes({ THREE, tools, quality }) {
  const steps = { high: 26, medium: 18, low: 9 }[quality];
  const positions = [];
  const shares = [];
  const take = (geometry, share) => {
    let flat = geometry;
    if (geometry.index !== null) {
      flat = geometry.toNonIndexed();
    }
    const spots = flat.getAttribute("position");
    for (let index = 0; index < spots.count; index += 1) {
      positions.push(spots.getX(index), spots.getY(index), spots.getZ(index));
      shares.push(share);
    }
    flat.dispose();
    geometry.dispose();
  };
  for (const [points, radii, share] of BRANCHES) {
    take(taperedTube(THREE, points, { radii, sides: Math.max(5, Math.round(steps / 2.4)), steps }), share);
  }
  for (const [x, y, z, half, tall, share] of PYRAMIDS) {
    const cone = new THREE.ConeGeometry(half, tall, 4, 1);
    cone.rotateY(0.5);
    cone.translate(x, y + tall / 2, z);
    take(cone, share);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("share", new THREE.BufferAttribute(new Float32Array(shares), 1));
  const material = new THREE.ShaderMaterial({
    uniforms: tools.uniforms,
    vertexShader: `
      attribute float share;
      varying float dark;
      varying vec3 world;
      void main() {
        dark = share;
        world = position;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying float dark;
      varying vec3 world;
      ${MACROCOSM_HAZE}
      void main() {
        // They sink into the mist below.
        float left = dark * smoothstep(-190.0, 10.0, world.y) * uOutside;
        gl_FragColor = vec4(mix(hazeTint(normalize(world - cameraPosition)), vec3(0.012, 0.018, 0.022), left), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.Mesh(geometry, material);
}

// Broken stone that floats round the hall, close to its walls and further out.
function addRubble(kit, random) {
  const count = kit.steps(110, 40);
  for (let piece = 0; piece < count; piece += 1) {
    const angle = random() * Math.PI * 2;
    const far = 14 + random() * random() * 120;
    const [halfX, halfZ] = [(HALL.right - HALL.left) / 2, (HALL.front - HALL.back) / 2];
    // Round the outline of the hall, not in it.
    const grow = 1 / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
    const x = (HALL.right + HALL.left) / 2 + Math.cos(angle) * (halfX * grow + far);
    const z = (HALL.front + HALL.back) / 2 + Math.sin(angle) * (halfZ * grow + far);
    const y = -50 + random() * 100;
    const size = 0.7 + random() * random() * 5.4;
    kit.turned("far", [x, y, z], [size * (0.6 + random() * 1.4), size * (0.24 + random() * 0.4), size], [random() * 3, random() * 3, random() * 3], "#4c5c64", 5);
  }
}

// Returns { group, update(away) }. Inside the hall none of it is drawn.
export function buildOutside(parts, materials) {
  const { THREE } = parts;
  const group = new THREE.Group();
  const kit = createKit(parts, materials);
  addRubble(kit, seededRandom(4242));
  RIBBONS.forEach(({ points, wide, facing, cup = 0.35, thick = 0.08 }, index) => {
    kit.petal({ points, facing, width: tornWidth(wide, index + 21), cup: () => { return cup; }, thick, ruffle: 0.8, twist: 0.7, material: SWEEP, seed: index + 41 }, 0.8);
  });
  kit.finish(group, { isShaded: false });
  const shapes = makeShapes(parts);
  shapes.renderOrder = -9;
  shapes.material.depthWrite = false;
  group.add(shapes);
  group.visible = false;
  return {
    group,
    update(away) {
      group.visible = away > 0;
    },
  };
}
