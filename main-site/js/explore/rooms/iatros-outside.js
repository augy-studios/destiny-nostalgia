// Explore: The Chambers from outside. The cave lies in the white island of the
// Unknown Periphery, after Bungie's drawings of it and the pictures of the
// game's sky: a white drum of stone with dunes and standing stones on it, a
// dark red spire, a great copper disc and a white ring round it, a road that
// comes in from the south, and spheres and bowls that hang in the haze.
// The light falls into the cave through the pit in the middle of the plaza.
import { createBuilder, lumpsAt, noiseAt, seededRandom } from "../../play/iatros-scene-build.js";
import { mixed, PIT, PLAZA_HEIGHT, plazaHeightAt, ramp, rimAt } from "./iatros-ground.js";
import { brokenBlock, buildBall } from "./iatros-kit.js";
import { createPeriphery } from "./iatros-sky.js";

const DETAILS = { high: 1, medium: 0.62, low: 0.34 };
const FOOT = -46;
const WHITE = [0.8, 0.81, 0.83, 0];
const GREY = [0.52, 0.54, 0.6, 0];
const COPPER = [0.5, 0.17, 0.075, 0.9];
const RUST = [0.62, 0.24, 0.1, 0.35];
const MAROON = [0.085, 0.045, 0.062, 0.85];
const NIGHT = [0.026, 0.028, 0.055, 0.9];
const TEAL = [0.035, 0.12, 0.115, 0.95];
const ROSE = [0.66, 0.4, 0.34, 0.12];
// The disc round the island: how wide, and how it leans up at the back.
const DISC = { inner: 172, outer: 326, height: 3, lean: 0.17 };
const GREAT_RING = { radius: 372, wide: 50, high: 40, height: -128 };
// Hollows in the island's side: [angle, how wide, middle height, how high, how deep].
const GROTTOES = [[-0.66, 0.3, 10, 42, 44], [0.72, 0.3, 10, 40, 42], [1.75, 0.16, -2, 32, 30], [2.7, 0.2, 6, 28, 26], [3.6, 0.15, 2, 30, 32], [4.5, 0.19, 4, 32, 30]];

// A place round the pit, `far` metres out in the direction `angle` (0 is south).
function placeRound(angle, far, y) {
  return [PIT.x + Math.sin(angle) * far, y, PIT.z + Math.cos(angle) * far];
}
// Where the high outer walls stand on the rim: [from, to] as angles. In front
// the dunes run out to the edge between them.
const RIM_WALLS = [[0.64, 1.1], [1.14, 1.95], [2.02, 2.8], [2.9, 3.42], [3.5, 4.28], [4.34, 5.14], [5.18, 5.62]];
// How high the copper disc lies at a place round the pit.
function discHeight(angle, far) {
  return DISC.height - Math.cos(angle) * far * DISC.lean;
}
// How far the edge of the dunes hangs out over the wall, and down.
const RIM_OUT = 0.9;
const RIM_DOWN = 2.5;
// How many corners the dunes have round the island, and the least share of them.
const DUNE_COLUMNS = 190;
const DUNE_DETAIL = 0.5;
const WALL_DETAIL = 0.6;

// The white island's own rock: dunes, side and underside.
function buildBody(kit) {
  const { builder, detail } = kit;
  // Where the dunes end, as a share of the way round.
  function duneEdgeAt(u) {
    const angle = u * Math.PI * 2;
    const [x, , z] = placeRound(angle, rimAt(angle), 0);
    return placeRound(angle, rimAt(angle) + RIM_OUT, plazaHeightAt(x, z) - RIM_DOWN);
  }
  const corners = Math.round(DUNE_COLUMNS * Math.max(detail, DUNE_DETAIL));
  // The same edge as it is really drawn: straight from corner to corner.
  function drawnEdgeAt(u) {
    const corner = Math.floor(u * corners);
    const from = duneEdgeAt(corner / corners);
    const to = duneEdgeAt(((corner + 1) % corners) / corners);
    return from.map((value, axis) => { return mixed(value, to[axis], u * corners - corner); });
  }
  // Dunes on top.
  builder.sheet("sand", DUNE_COLUMNS, 46, (u, v) => {
    const angle = u * Math.PI * 2;
    const far = mixed(PIT.radius + 1.4, rimAt(angle), v ** 0.9);
    const [x, , z] = placeRound(angle, far, 0);
    if (v === 1) {
      return duneEdgeAt(u);
    }
    return [x, plazaHeightAt(x, z), z];
  }, { isClosed: true, leastDetail: DUNE_DETAIL, tintAt(u, v, place) { return [0.56 + noiseAt(place[0] / 30, 1, place[2] / 30) * 0.1, 0.6, 0.655, 0]; } });
  // The side: high flat faces, broken open in places, that turn in at the foot.
  function hollowAt(angle, y) {
    let deep = 0;
    for (const [middle, wide, height, high, most] of GROTTOES) {
      const across = Math.atan2(Math.sin(angle - middle), Math.cos(angle - middle)) / wide;
      const up = (y - height) / high;
      const ragged = (noiseAt(angle * 26, y / 7, 3) - 0.5) * 0.7;
      deep = Math.max(deep, most * (1 - ramp(0.55, 1, Math.hypot(across, up) + ragged)));
    }
    return deep;
  }
  // Two corners of the wall for each one of the dunes, so that they meet exactly.
  builder.sheet("slab", (corners * 2) / Math.max(detail, WALL_DETAIL), 30, (u, v) => {
    if (v === 0) {
      // It begins on the very line where the dunes end, so that no gap shows.
      return drawnEdgeAt(u);
    }
    const angle = u * Math.PI * 2;
    const rim = rimAt(angle);
    const [rimX, , rimZ] = placeRound(angle, rim, 0);
    const top = plazaHeightAt(rimX, rimZ) - RIM_DOWN;
    const y = mixed(top, FOOT, v);
    const place = placeRound(angle, rim, y);
    const hollow = hollowAt(angle, y);
    const rough = (lumpsAt(place, 15, 0.35) - 0.4) * (1.6 + hollow * 0.42 + ramp(0.7, 1, v) * 9);
    return placeRound(angle, rim + Math.sin(v * Math.PI) * 1.5 - hollow - rough - ramp(0.82, 1, v) * 16, y);
  }, {
    isClosed: true,
    leastDetail: WALL_DETAIL,
    tintAt(u, v, place) {
      const far = Math.hypot(place[0] - PIT.x, place[2] - PIT.z);
      const shade = 1 - 0.5 * ramp(4, 30, rimAt(u * Math.PI * 2) - far) * (1 - ramp(0.8, 1, v) * 0.4);
      return [WHITE[0] * shade, WHITE[1] * shade, WHITE[2] * (shade * 0.92 + 0.08), 0];
    },
  });
  // Under it the island narrows to a leaning point, in long folds.
  builder.sheet("slab", 150, 26, (u, v) => {
    const angle = u * Math.PI * 2;
    const share = v ** 0.8;
    const fold = Math.sin(angle * 5 + v * 5) * 5 * Math.sin(v * Math.PI);
    const far = (rimAt(angle) - 9) * (1 - share) ** 0.82 + fold;
    const place = placeRound(angle, far, FOOT + 9 * (1 - share) - share * 158);
    const rough = (lumpsAt(place, 22, 0.3) - 0.4) * 11 * Math.sin(v * Math.PI);
    return [place[0] + share * 26 + Math.sin(angle) * rough, place[1], place[2] - share * 16 + Math.cos(angle) * rough];
  }, { isClosed: true, leastDetail: 0.5, tintAt(u, v) { return [GREY[0] * (1 - v * 0.35), GREY[1] * (1 - v * 0.32), GREY[2] * (1 - v * 0.25), 0]; } });
}

// The pit's wall, down to the hole in the cave's roof.
function buildPit({ builder }) {
  builder.sheet("slab", 64, 10, (u, v) => {
    // Round the other way, because this wall is seen from its inner side.
    const angle = -u * Math.PI * 2;
    const out = [[0, 3.4, 0.2], [0.1, 3, 2.6], [0.3, 0.6, 2.8], [0.38, 0, 2.2], [1, -4.4, -17]];
    let index = 0;
    while (index < out.length - 2 && v > out[index + 1][0]) {
      index += 1;
    }
    const share = (v - out[index][0]) / (out[index + 1][0] - out[index][0]);
    const rough = (noiseAt(Math.sin(angle) * 5, v * 6, Math.cos(angle) * 5) - 0.5) * (0.8 + v * 2);
    return placeRound(angle, PIT.radius + mixed(out[index][1], out[index + 1][1], share) + rough, PLAZA_HEIGHT + mixed(out[index][2], out[index + 1][2], share));
  }, { isClosed: true, leastDetail: 0.7, tintAt(u, v) { return [0.72 - v * 0.3, 0.74 - v * 0.26, 0.78 - v * 0.16, 0]; } });
}

// Stones of one kind: straight sides that lean in towards a slanted, torn top.
function standingStone(kit, at, [wide, high, deep], { turn = 0, top = 0.5, slant = 0.3, lean = 0, tint = WHITE, bite = 0.9, surface = "slab" } = {}) {
  const quaternion = new kit.THREE.Quaternion().setFromEuler(new kit.THREE.Euler(0, turn, lean, "YXZ"));
  brokenBlock(kit, surface, {
    at: [at[0], at[1] + high / 2 - 2, at[2]], size: [wide, high, deep], turn: quaternion, bite, tint, square: Math.max(1.5, high / 14), most: 14,
    form(spot, half) {
      const share = (spot[1] + half[1]) / high;
      const narrow = mixed(1, top, share);
      return [spot[0] * narrow, spot[1] - ramp(0.45, 1, share) * (spot[0] / half[0] + 1) * high * slant * 0.5, spot[2] * mixed(1, (top + 1) / 2, share)];
    },
  });
}

// The standing stones, tents and rings on the island.
function buildStones(kit) {
  const { builder, random, detail } = kit;
  // A place on top of the island's dunes.
  function onPlaza(angle, far) {
    const [x, , z] = placeRound(angle, far, 0);
    return [x, plazaHeightAt(x, z), z];
  }
  // The four highest fins, two on each side of the spire.
  for (const [angle, far, wide, high, deep, slant] of [[-0.78, 86, 17, 104, 9, 0.16], [-1.62, 92, 14, 78, 8, 0.2], [1.62, 92, 15, 80, 9, -0.3], [0.8, 86, 18, 98, 9, -0.26]]) {
    standingStone(kit, onPlaza(angle, far), [wide, high, deep], { turn: angle * 0.12, top: 0.42, slant, bite: 1.6 });
  }
  // High outer walls that follow the rim, cut in straight pieces with gaps between them.
  for (const [from, to] of RIM_WALLS) {
    const [fromX, , fromZ] = placeRound(from, rimAt(from) - 8, 0);
    const [toX, , toZ] = placeRound(to, rimAt(to) - 8, 0);
    const long = Math.hypot(toX - fromX, toZ - fromZ);
    const middle = [(fromX + toX) / 2, 58, (fromZ + toZ) / 2];
    brokenBlock(kit, "slab", {
      at: middle, size: [long, 46, 18], turn: Math.atan2(-(toZ - fromZ), toX - fromX), bite: 0.7, tint: WHITE, square: 8, most: 16,
      form(spot) {
        // Its top falls away towards the south, where the dunes are open.
        const up = (spot[1] + 23) / 46;
        const front = ramp(0.6, 2.2, Math.min(from, Math.PI * 2 - to) + 0.4);
        return [spot[0] * (1 - up * 0.06), spot[1] - up * (1 - front) * 10, spot[2] * (1 - up * 0.45)];
      },
    });
  }
  // Slabs that lean by the rim, the angular shoulders of the island, and rows of lower stones.
  const shoulders = [[-1.02, 138, 38, 44, 17], [1.06, 138, 40, 46, 17], [-1.5, 146, 30, 34, 15], [1.5, 146, 30, 36, 15], [2.1, 140, 32, 40, 15], [3.14, 150, 40, 40, 16], [4.2, 140, 32, 38, 15]];
  for (const [angle, far, wide, high, deep] of shoulders) {
    standingStone(kit, onPlaza(angle, far), [wide, high, deep], { turn: angle + (random() - 0.5) * 0.3, top: 0.72, slant: Math.sign(angle) * 0.34, bite: 1.1 });
  }
  const stones = Math.round(8 + detail * 12);
  for (let index = 0; index < stones; index += 1) {
    const angle = 1.1 + ((index + random() * 0.7) / stones) * (Math.PI * 2 - 2.2);
    const far = 104 + random() * 52;
    const high = 12 + random() * random() * 44;
    standingStone(kit, onPlaza(angle, far), [5 + high * 0.14 + random() * 4, high, 3 + high * 0.1], { turn: angle + (random() - 0.5) * 0.8, top: 0.3 + random() * 0.3, slant: (random() - 0.5) * 0.9, lean: (random() - 0.5) * 0.16, bite: 1 });
  }
  // The ring of low stones round the pit, like a sundial, and two stone tents.
  for (let index = 0; index < 14; index += 1) {
    const angle = 0.3 + (index / 14) * Math.PI * 2;
    const high = 5 + (index % 4) * 2.4 + random() * 3;
    standingStone(kit, onPlaza(angle, 36 + (index % 2) * 12), [4 + random() * 4, high, 9 + random() * 6], { turn: angle, top: 0.55, slant: (random() - 0.5) * 0.8, bite: 0.7 });
  }
  for (const [angle, far, wide, high] of [[2.3, 78, 26, 24], [3.95, 80, 24, 26], [-0.42, 124, 20, 16]]) {
    brokenBlock(kit, "slab", {
      at: [onPlaza(angle, far)[0], onPlaza(angle, far)[1] + high / 2 - 2, onPlaza(angle, far)[2]], size: [wide, high, wide * 1.2], turn: angle + 0.3, bite: 0.9, tint: WHITE, square: 2.4,
      form(spot, half) {
        const share = (spot[1] + half[1]) / high;
        return [spot[0] * (1 - share * 0.94), spot[1], spot[2] * (1 - share * 0.4)];
      },
    });
  }
  // What broke off floats beside it.
  for (const [angle, far, y, wide] of [[-0.86, 88, 168, 9], [1.62, 90, 132, 7], [0.86, 194, 86, 16], [-0.64, 206, 4, 20], [0.8, 208, 12, 22], [0.08, 200, 16, 7], [-0.2, 200, 42, 8], [2.6, 198, 30, 14], [4.4, 196, 40, 14]]) {
    for (let index = 0; index < 5 + detail * 13; index += 1) {
      const size = 0.5 + random() * random() * 3.4;
      const at = placeRound(angle, far, y).map((value) => { return value + (random() - 0.5) * wide * 1.7; });
      builder.block("slab", { at, size: [size * 1.3, size, size * (0.6 + random())], turn: random() * 3, taper: 0.4 + random() * 0.5, tint: GREY });
    }
  }
  // Rusty rods that stand in bunches, like dry reeds.
  for (const [angle, far] of [[-0.55, 118], [-0.4, 112], [0.42, 108], [0.62, 116], [0.86, 140], [-0.9, 146], [2.1, 130], [3.3, 134], [4.6, 120]]) {
    for (let index = 0; index < 6 + detail * 12; index += 1) {
      const [x, y, z] = onPlaza(angle + (random() - 0.5) * 0.07, far + (random() - 0.5) * 9);
      const high = 4 + random() * 13;
      builder.block("beam", { at: [x, y + high / 2 - 1, z], size: [0.4, high, 0.4], turn: random(), taper: 0.3, tint: RUST });
    }
  }
}

// The dark red spire in two halves, with a copper line.
function buildSpire(kit) {
  const { THREE, builder } = kit;
  const middle = [PIT.x, PIT.z + 62];
  // Two dark red halves with a gap between them, each cut like a crystal: a
  // ridge in front and behind, and straight faces that meet in sharp edges.
  function crystal(rings) {
    const corners = 6;
    for (let ring = 1; ring < rings.length; ring += 1) {
      for (let side = 0; side < corners; side += 1) {
        const face = [rings[ring - 1], rings[ring]].map(({ low, high = low, wide, deep }) => {
          return [side, side + 1].map((corner) => {
            // Corners 0 and 3 are the ridges, the other four the broad shoulders.
            const [x, z] = [[0, 1], [1, 0.34], [1, -0.34], [0, -1], [-1, -0.34], [-1, 0.34]][corner % corners];
            return [middle[0] + x * wide, mixed(low, high, 1 - Math.abs(x)), middle[1] + z * deep];
          });
        });
        builder.sheet("beam", 4, 8, (u, v) => {
          return [0, 1, 2].map((axis) => { return mixed(mixed(face[0][0][axis], face[0][1][axis], u), mixed(face[1][0][axis], face[1][1][axis], u), v); });
        }, {
          leastDetail: 1,
          tintAt(u, v, place) {
            // Clouds of rose and copper light seem to lie deep in it.
            const cloud = ramp(0.5, 0.78, noiseAt(place[0] / 15, place[1] / 24, place[2] / 15));
            return [MAROON[0] + cloud * 0.17, MAROON[1] + cloud * 0.05, MAROON[2] + cloud * 0.075, 0.8];
          },
        });
      }
    }
  }
  crystal([{ low: 72, wide: 0, deep: 0 }, { low: 72, wide: 23, deep: 30 }, { low: 150, high: 154, wide: 15.5, deep: 19 }, { low: 151, high: 155, wide: 0, deep: 0 }]);
  crystal([{ low: 163, high: 159, wide: 0, deep: 0 }, { low: 168, high: 160, wide: 17, deep: 21 }, { low: 190, wide: 14.5, deep: 17.6 }, { low: 240, wide: 0, deep: 0 }]);
  for (const line of [[[72, 30], [113, 24.4], [154, 19]], [[160, 21], [175, 19.4], [190, 17.6]], [[190, 17.6], [215, 8.8], [240, 0]]]) {
    builder.limb("beam", line.map(([y, z]) => { return [middle[0], y, middle[1] + z]; }), () => { return 0.55; }, { sides: 5, steps: 5, leastDetail: 1, tintAt() { return COPPER; } });
  }
  // The two white wedges the road runs up between.
  const long = 118;
  for (const side of [-1, 1]) {
    brokenBlock(kit, "slab", {
      at: [middle[0] + side * 13.5, 78, middle[1] + 22 + long / 2 - 6], size: [15, 60, long], turn: 0, bite: 1, tint: WHITE, square: 7, most: 16,
      form(spot, half) {
        const back = (spot[2] + half[2]) / long;
        const up = (spot[1] + half[1]) / 60;
        const high = mixed(64, 5, back ** 0.8);
        const thin = mixed(1, 0.32, up) * mixed(1, 0.62, back);
        return [spot[0] * thin - side * up * 2.6, -half[1] + up * high, spot[2]];
      },
    });
  }
  builder.block("beam", { at: [middle[0], 69, middle[1] + 50], size: [11, 8, 66], tint: [0.03, 0.028, 0.045, 0.7] });
  for (const side of [-1, 1]) {
    builder.limb("beam", [[side * 5.4, 118, 24], [side * 5.6, 96, 58], [side * 5.4, 80, 128]].map(([x, y, z]) => { return [middle[0] + x, y, middle[1] + z]; }), () => { return 0.45; }, { sides: 5, steps: 14, leastDetail: 1, tintAt() { return COPPER; } });
  }
}

// The pale road that comes in from the south.
function buildRoad(kit) {
  const { THREE, builder } = kit;
  const curve = new THREE.CatmullRomCurve3([[0, 98, 84], [0, 80, 140], [0, 58, 192], [0, 24, 228], [2, -12, 262], [4, -30, 300], [5, -46, 336], [6, -76, 378], [6, -82, 430], [4, -110, 520], [0, -150, 640]].map(([x, y, z]) => { return new THREE.Vector3(PIT.x + x, y, PIT.z + z); }));
  const spot = new THREE.Vector3();
  // A strip as wide as a street, bent into low steps like cloth.
  function roadAt(share, across, lift) {
    curve.getPoint(share, spot);
    return [spot.x + across * mixed(5, 9.5, ramp(0.1, 0.5, share)), spot.y + lift, spot.z];
  }
  for (const [lift, columns] of [[0, 6], [-1.3, 3]]) {
    builder.sheet("sand", columns, 190, (u, v) => {
      const step = Math.abs(((v * 95) % 1) - 0.5) * 0.7 * Number(lift === 0);
      return roadAt(v, u * 2 - 1, lift + step);
    }, { leastDetail: 1, tintAt() { return ROSE; } });
  }
  for (const side of [-1, 1]) {
    builder.sheet("beam", 3, 96, (u, v) => {
      return roadAt(v, side * (1 + 0.03 * Math.sin(u * 3)), mixed(-1.5, 0.9, u));
    }, { leastDetail: 1, tintAt() { return COPPER; } });
  }
  // Circles set in it where it comes down.
  for (let index = 0; index < 11; index += 1) {
    const share = 0.2 + index * 0.021;
    const middle = new THREE.Vector3(...roadAt(share, 0, 0.6));
    const next = new THREE.Vector3(...roadAt(share + 0.01, 0, 0.6)).sub(middle).normalize();
    const lying = new THREE.Matrix4().makeRotationX(Math.atan2(-next.y, next.z));
    lying.setPosition(middle);
    builder.lathe("beam", [[2.1, 0], [2.1, 0.3], [2.5, 0.3], [2.5, 0]], { sides: 22, place: lying, tint: COPPER });
  }
}

// The great copper disc round the island.
function buildDisc(kit) {
  const { builder, random, detail } = kit;
  // The copper disc: works cut into it like streets, with a rim, and a dark underside.
  function onDisc(angle, far, lift) {
    return placeRound(angle, far, discHeight(angle, far) + lift);
  }
  const uvAt = (place) => {
    const x = place[0] - PIT.x;
    const z = place[2] - PIT.z;
    return [(Math.atan2(x, z) * 250) / 74, Math.hypot(x, z) / 74];
  };
  // The disc's colour at a place, by wear and side.
  function tintAt(u, v, place) {
    // Worn bright on the side of the sun, as if gilded.
    const worn = ramp(0.45, 0.72, noiseAt(place[0] / 90, 2, place[2] / 90)) * 0.22 + ramp(-110, -280, place[0]) * ramp(-120, 60, place[2]) * 1.1;
    return [0.66 + worn * 0.36, 0.165 + worn * 0.5, 0.045 + worn * 0.44, 0.72];
  }
  const profile = [[DISC.inner, -4], [DISC.inner, 0], [DISC.inner + 12, 0.6], [DISC.inner + 13, -1.2], [218, -1.2], [219.4, 0.2], [225, 0.2], [226, -1.2], [DISC.outer - 16, -1], [DISC.outer - 14, 1.6], [DISC.outer, 1.8], [DISC.outer + 2.6, -2], [DISC.outer - 4, -7], [DISC.inner + 6, -10], [DISC.inner, -4]];
  for (let part = 1; part < profile.length; part += 1) {
    const [fromFar, fromLift] = profile[part - 1];
    const [toFar, toLift] = profile[part];
    builder.sheet("panel", 150, 1, (u, v) => {
      return onDisc(u * Math.PI * 2, mixed(fromFar, toFar, v), mixed(fromLift, toLift, v));
    }, { isClosed: true, leastDetail: 0.6, uvAt, tintAt });
  }
  // Blocks and walls on it, in rows round it.
  for (let index = 0; index < 60 + detail * 240; index += 1) {
    const angle = random() * Math.PI * 2;
    const far = mixed(DISC.inner + 26, DISC.outer - 22, random());
    const long = 3 + random() * random() * 22;
    const high = 0.7 + random() * random() * 5;
    const isAround = random() < 0.65;
    let size = [long, high, 1 + random() * 3.4];
    if (!isAround) {
      size = [1 + random() * 3, high, long * 0.7];
    }
    const shade = 0.6 + random() * 0.8;
    builder.block("beam", { at: onDisc(angle, far, high / 2 - 1.8), size, turn: angle, tint: [COPPER[0] * shade, COPPER[1] * shade, COPPER[2] * shade, 0.7] });
  }
  // The thin copper hoop that swings round the island's side.
  builder.limb("beam", Array.from({ length: 25 }, (unused, index) => {
    const angle = mixed(-1.5, 1.5, index / 24);
    const far = rimAt(angle) + 5 + Math.sin((index / 24) * Math.PI) * 8;
    return placeRound(angle, far, 50 - Math.sin((index / 24) * Math.PI) ** 0.8 * 74 + index * 0.4);
  }), () => { return 0.9; }, { sides: 6, steps: 70, leastDetail: 0.7, tintAt() { return COPPER; } });
}

// Half a ball with a flat side and a thin brim: a dome, or a bowl when it's upside down.
function buildHalf({ THREE, builder }, at, size, tint, isDome, sides = 26) {
  let way = -1;
  if (isDome) {
    way = 1;
  }
  const outline = Array.from({ length: 8 }, (unused, index) => {
    const slant = (index / 7) * Math.PI * 0.5;
    return [Math.cos(slant) * size, Math.sin(slant) * size * 0.9 * way];
  });
  const place = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.sin(at[0]) * 0.12, 0, Math.cos(at[2]) * 0.12));
  place.setPosition(...at);
  builder.lathe("beam", outline, { sides, place, tint });
  // The flat side is dark and dull; only a thin brim round it is copper.
  builder.lathe("beam", [[size * 0.98, 0.02 * size * way], [size * 1.12, 0], [size * 1.12, -0.05 * size * way], [size * 0.98, -0.06 * size * way]], { sides, place, tint: [COPPER[0] * 0.6, COPPER[1] * 0.6, COPPER[2] * 0.6, 0.5] });
  builder.lathe("beam", [[size * 0.99, -0.055 * size * way], [0, -0.05 * size * way]], { sides, place, tint: [0.045, 0.055, 0.065, 0.15] });
}

// The balls, bowls, moons and threads in the sky.
function buildSpheres(kit) {
  const { THREE, builder, random, detail } = kit;
  // A flat band along a line of points.
  function ribbon(points, wide, tint) {
    const curve = new THREE.CatmullRomCurve3(points.map((point) => { return new THREE.Vector3(...point); }));
    const spot = new THREE.Vector3();
    for (const lift of [0, -0.7]) {
      builder.sheet("sand", 2, 60, (u, v) => {
        curve.getPoint(v, spot);
        return [spot.x, spot.y + lift + (u - 0.5) * wide * 0.5, spot.z + (u - 0.5) * wide];
      }, { leastDetail: 0.7, tintAt() { return tint; } });
    }
  }
  // Two night-blue balls with a slit, tied to the island by rose ribbons.
  for (const [at, size] of [[[-262, 62, 62], 40], [[318, 122, -42], 44]]) {
    buildBall(kit, "beam", [at[0], at[1] + 0.8, at[2]], size, NIGHT, { sides: 34, squash: 1, lump: 0 });
    const place = new THREE.Matrix4().makeTranslation(...at);
    builder.lathe("beam", [[size * 1.004, -0.6], [size * 1.006, 0], [size * 1.004, 0.6]], { sides: 60, place, tint: [0.006, 0.006, 0.01, 0.2] });
  }
  ribbon([[-226, 60, 58], [-206, 48, 40], [-186, 56, 16], [-168, 72, 0]], 7, ROSE);
  ribbon([[278, 118, -40], [252, 92, -30], [224, 76, -14], [198, 74, 4]], 7, ROSE);
  ribbon([[196, 62, 40], [232, 30, 70], [300, 0, 96], [400, -20, 110], [520, -8, 90]], 8, ROSE);
  ribbon([[-164, 60, -130], [-220, 40, -190], [-320, 60, -250], [-460, 40, -270]], 8, ROSE);
  // The teal ball with a copper belt and round copper portholes.
  const teal = { at: [-215, 30, 375], size: 46 };
  buildBall(kit, "beam", teal.at, teal.size, TEAL, { sides: 40, squash: 1, lump: 0 });
  const belt = new THREE.Matrix4().makeTranslation(...teal.at);
  builder.lathe("beam", [[teal.size * 0.99, -4.4], [teal.size * 1.022, -4], [teal.size * 1.012, -2.4], [teal.size * 1.012, 2.4], [teal.size * 1.022, 4], [teal.size * 0.99, 4.4]], { sides: 60, place: belt, tint: COPPER });
  for (const up of [-0.62, 0.62]) {
    for (let index = 0; index < 5; index += 1) {
      const out = new THREE.Vector3(Math.cos(up) * Math.sin(index * 1.257 + up), Math.sin(up), Math.cos(up) * Math.cos(index * 1.257 + up));
      const place = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), out));
      place.setPosition(...teal.at.map((value, axis) => { return value + out.getComponent(axis) * teal.size * 0.965; }));
      builder.lathe("beam", [[11.4, 0], [11.2, 2.2], [9.4, 2.2], [9, 0.4], [0, -0.4]], { sides: 26, place, tint: COPPER });
    }
  }
  // The dark ball in two halves, with a lit gap and a copper disc between them.
  const split = { at: [-400, 14, 235], size: 52 };
  for (const isDome of [true, false]) {
    const outline = Array.from({ length: 11 }, (unused, index) => {
      const slant = (index / 10) * Math.PI * 0.5;
      return [Math.cos(slant) * split.size, Math.sin(slant) * split.size * 0.86 * (Number(isDome) * 2 - 1)];
    });
    const place = new THREE.Matrix4().makeTranslation(split.at[0], split.at[1] + Number(isDome) * 13, split.at[2]);
    builder.lathe("beam", [...outline.reverse(), [0, 0]], { sides: 48, place, tint: [0.05, 0.03, 0.045, 0.8] });
  }
  const splitPlace = new THREE.Matrix4().makeTranslation(...split.at);
  builder.lathe("beam", [[0, 0.8], [split.size * 1.15, 0.6], [split.size * 1.17, -0.4], [split.size, -0.8]], { sides: 56, place: splitPlace, tint: COPPER });
  builder.lathe("beam", [[20, 0], [20, 13]], { sides: 30, place: splitPlace, tint: [0.45, 0.85, 0.9, -0.1] });
  for (let index = 0; index < 9; index += 1) {
    const angle = index * 0.7;
    builder.block("slab", { at: [split.at[0] + Math.cos(angle) * 36, split.at[1] + 6.4, split.at[2] + Math.sin(angle) * 36], size: [6, 13.4, 5], turn: -angle, tint: GREY });
  }
  // Bowls and domes that hang about in the haze, most of them below the rim.
  const count = Math.round(16 + detail * 30);
  for (let index = 0; index < count; index += 1) {
    const angle = 0.35 + ((index + random() * 0.8) / count) * Math.PI * 2;
    const far = 350 + random() * 420;
    const size = 5 + random() * random() * 15;
    let tint = COPPER;
    if (random() < 0.45) {
      tint = [0.03, 0.045, 0.045, 0.7];
    }
    buildHalf(kit, placeRound(angle, far, -130 + random() * 190), size, tint, random() < 0.3, 16);
  }
  // The nearest of them hang where the sun stands low over the rim.
  for (const [turn, far, y, size, isDome, tint] of [[-0.42, 268, 34, 11, false, COPPER], [-0.5, 300, 12, 9, true, TEAL], [-0.56, 352, 58, 12, false, NIGHT], [-0.63, 420, 26, 13, true, COPPER], [-0.68, 330, -4, 8, false, COPPER], [-0.72, 470, 44, 15, false, NIGHT], [-0.77, 390, 2, 9, true, COPPER], [-0.84, 520, 30, 14, true, TEAL], [-0.86, 300, -26, 10, false, COPPER], [-0.95, 400, 62, 9, false, NIGHT], [-0.3, 330, 50, 16, true, COPPER], [-0.36, 400, 66, 13, false, COPPER]]) {
    buildHalf(kit, placeRound(turn - 0.12, far + 170, y), size, tint, isDome);
  }
  // Small white islands like splinters of the great one.
  for (const [angle, far, y, wide] of [[-1.25, 420, -20, 46], [1.35, 450, 60, 54], [2.4, 430, -60, 50], [3.5, 480, 40, 60], [4.4, 440, -30, 44], [0.62, 520, -40, 40]]) {
    const at = placeRound(angle, far, y);
    brokenBlock(kit, "slab", {
      at, size: [wide, wide * 0.7, wide * 0.8], turn: angle, bite: 1.4, tint: WHITE, square: 5,
      form(spot, half) {
        const down = (half[1] - spot[1]) / (half[1] * 2);
        const narrow = 1 - ramp(0.12, 1, down) * 0.86;
        return [spot[0] * narrow + down * 6, spot[1], spot[2] * narrow];
      },
    });
    standingStone(kit, [at[0] + 4, at[1] + wide * 0.33, at[2]], [wide * 0.16, wide * 0.8, wide * 0.1], { top: 0.4, slant: 0.4, turn: angle * 2, bite: 0.8 });
  }
  // Pale moons.
  for (const [angle, far, y, size] of [[-1.9, 1250, 420, 120], [-2.3, 1500, 60, 74], [2.9, 1700, 700, 60], [1, 1500, -260, 82], [-0.9, 1600, -330, 58]]) {
    buildBall(kit, "beam", placeRound(angle, far, y), size, [0.3, 0.35, 0.38, 0.1], { sides: 34, squash: 1, lump: 0 });
  }
  // Long threads that wave in the sky, copper and dark.
  for (let index = 0; index < 7; index += 1) {
    const start = 1.3 + index * 0.05 + Math.floor(index / 5) * 2.2;
    let tint = [0.13, 0.05 + (index % 3) * 0.012, 0.03, 0.3];
    if (index > 5) {
      tint = [0.02, 0.022, 0.03, 0];
    }
    const points = Array.from({ length: 9 }, (unused, step) => {
      const share = step / 8;
      return placeRound(start + share * 0.9, 130 + share * 420, 170 + share * 130 + Math.sin(step * 1.4 + index) * 17 + Math.cos(step * 0.9 + index * 2) * 12);
    });
    builder.limb("beam", points, () => { return 0.7; }, { sides: 4, steps: 60, leastDetail: 0.8, tintAt() { return tint; } });
  }
}

// The white stone that hangs down the island's side in threads.
function buildDrips(kit) {
  const { builder, random, detail } = kit;
  // White threads of dust and stone that run from the rim and the hollows.
  for (const [middle, wide] of [...GROTTOES, [0.62, 0.1], [-0.36, 0.06]]) {
    for (let index = 0; index < 5 + detail * 11; index += 1) {
      const angle = middle + (random() - 0.5) * wide * 2.3;
      const top = 14 + random() * 44;
      const long = 24 + random() * 66;
      const far = rimAt(angle) + 0.5 + random() * 1.6;
      const end = Math.max(top - long, discHeight(angle, far) + 1);
      builder.limb("slab", [placeRound(angle, far - 2, top), placeRound(angle, far + 0.8, mixed(top, end, 0.4)), placeRound(angle, far + 1.4, end)], (v) => { return 0.75 * (1.2 - v * 0.8); }, { sides: 5, steps: 8, lump: 0.5, lumpSize: 3, leastDetail: 0.7, tintAt() { return [0.72, 0.74, 0.77, 0]; } });
    }
    // Rust and reeds on the floor of the hollow.
    for (let index = 0; index < 3 + detail * 9; index += 1) {
      const angle = middle + (random() - 0.5) * wide;
      const high = 4 + random() * 9;
      builder.block("beam", { at: placeRound(angle, rimAt(angle) - 8 - random() * 8, -28 + high / 2), size: [0.5, high, 0.5], turn: random(), taper: 0.3, tint: RUST });
    }
  }
  // Slanted slits in the walls, three and three.
  for (const [angle, y] of [[-0.26, 29], [0.3, 29], [-1.1, 34], [1.45, 32], [2.2, 34], [3.1, 32], [4, 33], [5.05, 34]]) {
    for (let slit = -1; slit <= 1; slit += 1) {
      const own = angle + slit * 0.035;
      const turn = new kit.THREE.Quaternion().setFromEuler(new kit.THREE.Euler(0, own, 0.3, "YXZ"));
      builder.block("slab", { at: placeRound(own, rimAt(own) + 0.4, y), size: [2.2, 13, 3.6], turn, tint: [0.16, 0.16, 0.22, 0] });
    }
  }
}

// The white ring that runs round everything.
function buildGreatRing({ builder }) {
  // The white ring that everything hangs in, with notches in its upper edge.
  const { radius, wide, high, height } = GREAT_RING;
  const profile = [[0, 0], [0, high], [6, high + 2], [wide, high], [wide + 5, high * 0.55], [wide, 0], [0, 0]];
  for (let part = 1; part < profile.length; part += 1) {
    const [fromFar, fromY] = profile[part - 1];
    const [toFar, toY] = profile[part];
    builder.sheet("slab", 170, 1, (u, v) => {
      return placeRound(u * Math.PI * 2, radius + mixed(fromFar, toFar, v), height + mixed(fromY, toY, v));
    }, { isClosed: true, leastDetail: 0.7, tintAt() { return WHITE; } });
  }
  for (let index = 0; index < 64; index += 1) {
    const angle = ((index + 0.5) / 64) * Math.PI * 2;
    builder.block("slab", { at: placeRound(angle, radius + 7, height + high + 1), size: [2.6, 2.6, 15], turn: angle - 0.35, tint: [0.09, 0.1, 0.14, 0] });
  }
}

// The two giant rings behind it all: broad bands of dark old stone.
function buildGiants({ THREE, builder }) {
  for (const { at, radius, wide, thick, turn } of [
    { at: [-420, 60, -1100], radius: 860, wide: 360, thick: 40, turn: [1.18, 0.1, 0.5] },
    { at: [820, 180, -1000], radius: 700, wide: 270, thick: 46, turn: [1.3, -0.5, -0.9] },
  ]) {
    const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn));
    matrix.setPosition(...at);
    const point = new THREE.Vector3();
    const profile = [[0, 0], [thick, 0], [thick, 1], [0, 1], [0, 0]];
    for (let part = 1; part < profile.length; part += 1) {
      const rows = 1 + (part % 2 === 0) * 7;
      builder.sheet("rock", 150, rows, (u, v) => {
        const angle = u * Math.PI * 2;
        const out = mixed(profile[part - 1][0], profile[part][0], v);
        const up = mixed(profile[part - 1][1], profile[part][1], v) - 0.5;
        const far = radius + out + (noiseAt(Math.cos(angle) * 9 + 3, up * 5, Math.sin(angle) * 9) - 0.5) * 16;
        point.set(Math.cos(angle) * far, up * wide, Math.sin(angle) * far).applyMatrix4(matrix);
        return point.toArray();
      }, {
        isClosed: true,
        leastDetail: 0.8,
        tintAt(u, v, place) {
          // Darker and paler stretches. Its specks are painted, see iatros-sky.js.
          const worn = noiseAt(place[0] / 170, place[1] / 170, place[2] / 170);
          const isOutside = Number(part !== 4);
          return [(0.075 + worn * 0.05) * (0.4 + isOutside), (0.047 + worn * 0.036) * (0.4 + isOutside), (0.043 + worn * 0.034) * (0.4 + isOutside), 0];
        },
      });
    }
  }
}

// Builds the whole outside into `group`. Returns { setPlace(place), update(view), dispose() }.
export async function buildOutside(parts, insideKit, group, rest) {
  const { THREE } = parts;
  const { quality } = insideKit;
  const detail = DETAILS[quality];
  const random = seededRandom(90417);
  const kit = { THREE, random, detail, quality, builder: createBuilder(THREE, random, detail) };
  const look = createPeriphery(parts, insideKit);
  // The builder's names for surfaces, and what they are made of out here.
  const surfaces = { slab: look.stone, sand: look.stone, beam: look.stone, panel: look.works, rock: look.giant };
  // Takes what the builder has made and hangs it in `target`, one mesh for each material.
  function addPieces(target, material = null) {
    const byMaterial = new Map();
    for (const { surface, geometry } of kit.builder.finish()) {
      let own = material;
      if (own === null) {
        own = surfaces[surface];
      }
      if (!byMaterial.has(own)) {
        byMaterial.set(own, []);
      }
      byMaterial.get(own).push(geometry);
    }
    // Pieces of one material become one mesh, which is one thing less to draw.
    for (const [own, geometries] of byMaterial) {
      const joined = new THREE.BufferGeometry();
      for (const [name, size] of [["position", 3], ["normal", 3], ["uv", 2], ["aTint", 4]]) {
        const lists = geometries.map((geometry) => { return geometry.getAttribute(name).array; });
        const whole = new Float32Array(lists.reduce((sum, list) => { return sum + list.length; }, 0));
        let at = 0;
        for (const list of lists) {
          whole.set(list, at);
          at += list.length;
        }
        joined.setAttribute(name, new THREE.BufferAttribute(whole, size));
      }
      target.add(new THREE.Mesh(joined, own));
    }
  }
  const body = new THREE.Group();
  const island = new THREE.Group();
  body.add(island);
  group.add(body);
  const pit = new THREE.Group();
  group.add(pit);
  buildPit(kit);
  addPieces(pit, look.body);
  buildBody(kit);
  addPieces(body, look.body);
  await rest();
  buildStones(kit);
  buildSpire(kit);
  await rest();
  buildRoad(kit);
  buildDisc(kit);
  buildDrips(kit);
  addPieces(island);
  await rest();
  look.drawShadows(body);
  const far = new THREE.Group();
  buildSpheres(kit);
  buildGreatRing(kit);
  await rest();
  buildGiants(kit);
  addPieces(far);
  island.add(far);
  // What you see in the pit from above, instead of the whole cave: its bright haze.
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(PIT.radius + 1, PIT.radius + 1, 0.1, 40), look.lid);
  lid.position.set(PIT.x, PLAZA_HEIGHT - 15, PIT.z);
  island.add(lid);
  group.add(look.sky);
  return {
    // What can be seen: all of it from outside, only the pit and the sky from
    // inside the pit, and nothing but the dark from within the rock.
    setPlace(place) {
      body.visible = place === "outside";
      look.sky.visible = place !== "rock";
    },
    update(view) {
      look.setAir(view.airShare);
    },
    dispose() {
      look.dispose();
    },
  };
}
