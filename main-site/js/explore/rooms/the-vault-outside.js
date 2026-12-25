// Explore: puts the outside of the Hall of Two Souls together: the Keep of
// Voices, the city, the mist and the sky, and decides what is drawn from where.
//   - In the hall and its rooms nothing of the outside is drawn: no window
//     looks out there.
//   - From outside you see the Keep whole. Close by, a hole opens in whatever
//     stands before the hall, and through it you look into the lit room.
//   - Only while that hole is open is the hall itself drawn.
import { SHAPE_DETAILS } from "../../play/the-vault-scene-machine.js";
import { buildCity } from "./the-vault-city.js";
import { buildKeep } from "./the-vault-keep.js";
import { isIndoors } from "./the-vault-ground.js";
import { createLook, MIST_HEIGHT } from "./the-vault-look.js";

// The hole starts to open at the first distance from the middle of the hall and
// is whole at the second, metres.
const OPENS = { high: [120, 92], medium: [112, 86], low: [104, 88] };
const TRIMMINGS_FROM = 42;
const HALL_MIDDLE = 8;
const SKY_RADIUS = 600;
const MIST_REACH = 5200;
const WEDGES = 6;
const WEDGE_RING = 190;
// The inside of the tower, between its floor and its panels' heads: half its width
// and half its depth at height 0, how much narrower it gets for each metre up.
// From there nothing of the city is seen.
const TOWER = { wide: 55, deep: 48, narrower: 0.27, bottom: -2.4, top: 110 };

// Whether the eye is inside the tower's shell.
function isInTower({ x, y, z }) {
  const less = Math.max(0, y) * TOWER.narrower;
  return y > TOWER.bottom && y < TOWER.top && (x / (TOWER.wide - less)) ** 2 + (z / (TOWER.deep - less)) ** 2 < 1;
}

// Whether a leaf hangs near the Keep.
function isOnCliff({ at }) {
  return Math.hypot(at[0], at[2]) < WEDGE_RING;
}

// Cuts a shape into wedges round the middle of the map, an inner and an outer
// ring of them, so that what lies behind the eye isn't drawn. They share the places of all corners.
function intoWedges(THREE, whole) {
  const places = whole.getAttribute("position");
  const corners = whole.getIndex().array;
  whole.computeBoundingSphere();
  const lists = Array.from({ length: WEDGES * 2 }, () => { return []; });
  for (let first = 0; first < corners.length; first += 3) {
    const angle = Math.atan2(places.getX(corners[first]), places.getZ(corners[first])) / (Math.PI * 2);
    // The first wedge has the bridge and its ledge in its middle.
    const wedge = Math.floor((angle + 1 + 0.5 / WEDGES) * WEDGES) % WEDGES;
    const isOuter = Math.hypot(places.getX(corners[first]), places.getZ(corners[first])) > WEDGE_RING;
    lists[wedge + WEDGES * Number(isOuter)].push(corners[first], corners[first + 1], corners[first + 2]);
  }
  return lists.filter((list) => { return list.length > 0; }).map((list) => {
    const wedge = new THREE.BufferGeometry();
    for (const name of ["position", "normal", "aColour", "aKind"]) {
      wedge.setAttribute(name, whole.getAttribute(name));
    }
    wedge.setIndex(new THREE.BufferAttribute(new Uint32Array(list), 1));
    const low = new THREE.Vector3(Infinity, Infinity, Infinity);
    const high = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    const place = new THREE.Vector3();
    for (const corner of list) {
      place.fromBufferAttribute(places, corner);
      low.min(place);
      high.max(place);
    }
    // Only its own corners count, not all the shared ones.
    wedge.boundingSphere = whole.boundingSphere.clone();
    wedge.boundingSphere.center.copy(low).add(high).multiplyScalar(0.5);
    wedge.boundingSphere.radius = low.distanceTo(high) / 2;
    return wedge;
  });
}

// Builds the outside. `hall` is the group with everything of the room in it,
// `rooms` what of it lies behind its doorways, `backing` the plain
// wall that stands in for them while they aren't drawn, `trimmings` the small things that
// can't be made out through the hole from further off.
// Returns { group, update({ eye, view, seconds }), dispose() }.
export async function createOutside(THREE, { renderer, hall, rooms, trimmings, backing, noise, leavesPicture, quality, rest }) {
  const [opensFrom, openAt] = OPENS[quality];
  const look = createLook(THREE, { noise, quality });
  const detail = SHAPE_DETAILS[quality];
  const group = new THREE.Group();
  group.name = "the-keep-outside";
  const tower = buildKeep(THREE, quality, detail);
  const keep = new THREE.Mesh(tower.geometry, look.material);
  await rest();
  const city = buildCity(THREE, quality, detail);
  await rest();
  const near = new THREE.Mesh(city.near, look.material);
  const castShadows = () => {
    look.castShadows(renderer, [keep, near]);
    // Otherwise only its wedges are drawn.
    city.near.dispose();
  };
  castShadows();
  // The picture of the shadows is gone after the graphics were lost.
  const canvas = renderer.domElement;
  canvas.addEventListener("webglcontextrestored", castShadows);
  // Fewer but larger leaves where the computer has less to spare.
  const [nth, larger] = { high: [1, 1], medium: [2, 1.3], low: [6, 2.0] }[quality];
  city.leaves = city.leaves.filter((spot, index) => { return index % nth === 0; }).map((spot) => { return { ...spot, size: spot.size * larger }; });
  // The growth on the tower, the trees on its cliff and those further off.
  const leaves = [tower.leaves, city.leaves.filter(isOnCliff), city.leaves.filter((spot) => { return !isOnCliff(spot); })].filter((spots) => {
    return spots.length > 0;
  }).map((spots) => {
    const mesh = look.makeLeaves(spots, leavesPicture);
    mesh.computeBoundingSphere();
    mesh.frustumCulled = true;
    return mesh;
  });
  await rest();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS, 32, 20), look.sky);
  sky.frustumCulled = false;
  // Before everything else, behind everything else.
  sky.renderOrder = -10;
  const cityGroup = new THREE.Group();
  cityGroup.add(...leaves);
  for (const wedge of [...intoWedges(THREE, city.near), ...intoWedges(THREE, city.far)]) {
    cityGroup.add(new THREE.Mesh(wedge, look.material));
  }
  group.add(sky, keep, cityGroup);
  // The sea of mist, wisps that drift over it, and a bank on the city's right
  // side: [height, how thick, which clouds, x, z, reach].
  const sheets = [[MIST_HEIGHT, 1, 0, 0, 0, MIST_REACH], [-141, 0.75, 0.31, 0, 0, 1200], [-52, 0.99, 0.12, 440, -70, 330], [-128, 0.55, 0.63, 0, 0, 1200], [-104, 0.30, 0.87, 0, 0, 1200]];
  sheets.slice(0, { high: 5, medium: 5, low: 3 }[quality]).forEach(([height, share, seed, x, z, reach], index) => {
    const geometry = new THREE.CircleGeometry(reach, 72);
    geometry.rotateX(-Math.PI / 2);
    const sheet = new THREE.Mesh(geometry, look.makeMist(share, seed, [x, z, reach]));
    sheet.position.set(x, height, z);
    sheet.renderOrder = index;
    sheet.frustumCulled = false;
    cityGroup.add(sheet);
  });

  return {
    group,
    update({ eye, view, seconds }) {
      const { uniforms } = look;
      const away = Math.hypot(eye.x, eye.y - HALL_MIDDLE, eye.z);
      const isInside = isIndoors(eye.x, eye.y, eye.z);
      const open = Math.min(1, Math.max(0, (opensFrom - away) / (opensFrom - openAt)));
      group.visible = !isInside;
      hall.visible = isInside || open > 0;
      // The hole only reaches as far as the walls of the round hall.
      rooms.visible = isInside;
      backing.visible = !isInside;
      trimmings.visible = isInside || away < TRIMMINGS_FROM;
      cityGroup.visible = !isInTower(eye);
      uniforms.uOpen.value = open * open * (3 - 2 * open);
      uniforms.uEye.value.copy(eye);
      uniforms.uSeconds.value = seconds;
      uniforms.uAir.value = view.airShare;
      uniforms.uFrame.value.set(renderer.domElement.width, renderer.domElement.height);
      sky.position.copy(eye);
      sky.scale.setScalar(view.skyScale);
    },
    dispose() {
      canvas.removeEventListener("webglcontextrestored", castShadows);
      leaves.forEach((mesh) => { mesh.dispose(); });
      look.dispose();
    },
  };
}
