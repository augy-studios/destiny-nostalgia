// Shuro Chi: the round plates people stand on, in both rooms (see shuro-chi-scene.js): a thick bronze
// rim carved with ribbed triangles, a dark blue bowl in four petals, rings of light in the middle, a
// thin ticked ring that floats over it, and the light it throws on the floor around.
//
// All the plates of a room are a handful of drawings however many there are.

import { paintBowl, paintTicks } from "./shuro-chi-scene-paint.js";
import { turned } from "./shuro-chi-scene-shapes.js";

// How wide the bowl is from its middle, in metres, for a plate of size 1.
const BOWL_RADIUS = 1.2;
export const PLATE_TOP = 0.16;

const art = new WeakMap();

// The painted pictures of a plate, made once for both rooms.
function plateArt(kit) {
  if (!art.has(kit)) {
    let size = 512;
    if (kit.quality === "low") {
      size = 256;
    }
    const { colours, lines } = paintBowl(size);
    art.set(kit, { bowl: kit.makeTexture(colours), lines: kit.makeTexture(lines), ticks: kit.makeTexture(paintTicks(1024)) });
  }
  return art.get(kit);
}

// Builds plates at `places` ([x, y, z] each) and adds them to `group`. `batch` is the room's carved batch, which
// gets their rims. options: { size, rim (colour), rimOut (how far it reaches, 1.86 when left out),
// glow (colour), paleness (0 to 1: how white its rings are), ringHigh (how high the ticked ring is, 1 when left out), pool
// (how strong the light on the floor is), poolSize (metres) }.
// Returns { set(plate, amount, colour), animate(seconds, delta) }: amount 0 is asleep, 1 awake, up to 2 stood on.
export function makePlates(kit, group, batch, places, options) {
  const { THREE } = kit;
  const { size, rim, rimOut, glow, paleness, ringHigh, pool, poolSize } = Object.assign({ rimOut: 1.86, paleness: 0.35, ringHigh: 1, poolSize: 7 }, options);
  const pictures = plateArt(kit);
  let sides = 40;
  if (kit.quality === "low") {
    sides = 18;
  }
  const bowlBatch = kit.makeBatch(1);
  for (const [x, y, z] of places) {
    const at = [x, y, z];
    const scale = [size, size, size];
    batch.add(turned(THREE, [[rimOut, 0], [rimOut - 0.02, 0.07], [rimOut - 0.12, 0.12]], { sides, tile: 1 }), { at, size: scale, colour: rim, worn: 0.5 });
    batch.add(turned(THREE, [[rimOut - 0.12, 0.12], [1.34, 0.225]], { sides, strip: [0.507, 0.743], repeats: 2 }), { at, size: scale, colour: rim, worn: 0.5, keepsMap: true });
    batch.add(turned(THREE, [[1.34, 0.225], [1.3, 0.24], [1.24, 0.23], [1.2, 0.13]], { sides, tile: 1 }), { at, size: scale, colour: rim, worn: 0.4 });
    const bowl = new THREE.CircleGeometry(BOWL_RADIUS + 0.02, sides);
    bowlBatch.add(bowl, { at: [x, y + PLATE_TOP * size, z], turn: [-Math.PI / 2, 0, 0], size: scale, worn: 0.15, keepsMap: true });
    // The four prongs that keep the petals apart.
    for (let prong = 0; prong < 4; prong += 1) {
      const angle = (prong * Math.PI) / 2 + Math.PI / 4;
      const shape = new THREE.ConeGeometry(0.085, 0.5, 4);
      batch.add(shape, { at: [x + Math.sin(angle) * 1.05 * size, y + 0.2 * size, z + Math.cos(angle) * 1.05 * size], turn: [-Math.PI / 2 - 0.12, angle, 0, "YXZ"], size: [size, size, size * 0.6], colour: rim, worn: 0.4 });
    }
  }
  const bowlMaterial = kit.own(new THREE.MeshLambertMaterial({ map: pictures.bowl, vertexColors: true }));
  const bowls = new THREE.Mesh(bowlBatch.join(), bowlMaterial);
  bowls.receiveShadow = true;
  group.add(bowls);

  // The three lights of every plate. Each plate's strength is its instance colour.
  function lights(shape, material, height, stretch, isFlat) {
    const mesh = kit.own(new THREE.InstancedMesh(kit.own(shape), material, places.length));
    const matrix = new THREE.Matrix4();
    const turn = new THREE.Quaternion();
    if (isFlat) {
      turn.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    }
    places.forEach(([x, y, z], index) => {
      matrix.compose(new THREE.Vector3(x, y + height * size, z), turn, new THREE.Vector3(stretch * size, stretch * size, stretch * size));
      mesh.setMatrixAt(index, matrix);
      mesh.setColorAt(index, new THREE.Color(0, 0, 0));
    });
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    group.add(mesh);
    return mesh;
  }
  function glowing(map) {
    return kit.own(new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  }
  const lines = lights(new THREE.CircleGeometry(BOWL_RADIUS, sides), glowing(pictures.lines), PLATE_TOP + 0.02, 1, true);
  const ringShape = new THREE.CylinderGeometry(1.28, 1.28, 0.2 * ringHigh, sides * 2, 1, true);
  const ringMap = ringShape.attributes.uv;
  for (let index = 0; index < ringMap.count; index += 1) {
    ringMap.setX(index, ringMap.getX(index) * 2);
  }
  const rings = lights(ringShape, glowing(pictures.ticks), 0.44, 1, false);
  const pools = lights(new THREE.PlaneGeometry(poolSize, poolSize), glowing(kit.textures.dot), 0.03, 1, true);
  const halo = lights(new THREE.PlaneGeometry(3.2, 3.2), glowing(kit.textures.dot), 0.36, 1, true);

  const base = new THREE.Color(glow);
  const white = new THREE.Color(0.86, 1, 1);
  const shade = new THREE.Color();
  const states = places.map(() => {
    return { amount: 0, target: 1, tint: base.clone(), wanted: base.clone() };
  });

  function animate(seconds, delta) {
    states.forEach((state, index) => {
      const share = 1 - Math.exp(-7 * delta);
      state.amount += (state.target - state.amount) * share;
      state.tint.lerp(state.wanted, share);
      const breath = 0.94 + 0.06 * Math.sin(seconds * 1.7 + index * 1.3);
      lines.setColorAt(index, shade.copy(state.tint).lerp(white, paleness).multiplyScalar(state.amount * breath * (0.8 + paleness * 0.45)));
      rings.setColorAt(index, shade.copy(state.tint).lerp(white, 0.6).multiplyScalar(Math.min(1.5, 0.12 + state.amount) * (0.75 + paleness * 0.45)));
      pools.setColorAt(index, shade.copy(state.tint).multiplyScalar(state.amount * pool * breath));
      halo.setColorAt(index, shade.copy(state.tint).multiplyScalar(state.amount * (0.12 + paleness * 0.52) * breath));
    });
    for (const mesh of [lines, rings, pools, halo]) {
      mesh.instanceColor.needsUpdate = true;
    }
  }

  return {
    // How awake a plate is, and the colour it glows in when that isn't its own.
    set(plate, amount, colour = null) {
      states[plate].target = amount;
      if (colour === null) {
        states[plate].wanted.copy(base);
      } else {
        states[plate].wanted.set(colour);
      }
    },
    animate,
  };
}
