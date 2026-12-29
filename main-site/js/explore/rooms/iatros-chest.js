// Explore: the land behind the ring in The Chambers, where the team ends up
// after the fight: a paved tongue that points at the ring, fine steps, moss
// in cells, a round pale plate and one tall worn stone behind it. A leaning
// root stands at one side of the way in and a rock with a net of roots at the
// other, and an arch of round boulders spans it. Behind it all is open haze
// with a small warm glow.
import { noiseAt } from "../../play/iatros-scene-build.js";
import { CHEST, LANDS, mixed, placeOnChest, ramp } from "./iatros-ground.js";
import { FUNGUS, MOSS, PAVING, ROOT, SMOOTH, brokenBlock, buildBall, buildBoulder, buildFern, buildGrass, buildLand, buildRootWall, buildVexBox } from "./iatros-kit.js";

const WHITE = [1.02, 1.1, 1.18, 0];
// Things turned like the land itself: their x runs across it and their z along it.
const TURN = Math.atan2(CHEST.way[0], CHEST.way[1]);
const TEAL_ROOT = [0.62, 0.9, 0.92, 0];
const DARK_ROOT = [0.4, 0.5, 0.56, 0];

// A place `along` the land, `across` it (left, seen from the ring) and at a height.
function spot(along, across, y) {
  const [x, z] = placeOnChest(along, across);
  return [x, y, z];
}

// The moss, the rock under it, the paved tongue and the steps.
function buildFloor(kit) {
  const { THREE, builder, random } = kit;
  const { tongue, moss, tongueEnd, stepsEnd, disc } = CHEST;
  const land = LANDS.chest;
  // Under the paving the ground lies lower, so that no two surfaces meet.
  const under = {
    at: land.at,
    edgeAt(angle) { return land.edgeAt(angle) * 0.985; },
    heightAt(x, z) {
      const along = (x - CHEST.tip[0]) * CHEST.way[0] + (z - CHEST.tip[1]) * CHEST.way[1];
      const [plateX, plateZ] = placeOnChest(disc.along, 0);
      // Round the plate a finer ring of moss lies over it.
      const dip = 0.4 * (1 - ramp(disc.radius + 0.9, disc.radius + 2, Math.hypot(x - plateX, z - plateZ)));
      return mixed(tongue - 0.8, land.heightAt(x, z) - dip, ramp(tongueEnd + 1, stepsEnd + 0.4, along));
    },
  };
  buildLand(kit, under, MOSS, { depth: 9, columns: 66, rows: 20, lip: 0.5, tintAt() { return [1.15, 1.25, 1.05, 0]; }, rockTint: [0.72, 0.82, 1.1, 0.2] });
  // The tongue: large white slabs, almost two metres thick, with straight joints.
  const half = CHEST.tipHalf;
  for (const [from, to, cuts] of [[-0.9, 1.6, [-1, 0.16, 1]], [1.6, 4.3, [-1, -0.3, 0.5, 1]], [4.3, tongueEnd + 0.5, [-1, 0.06, 1]]]) {
    for (let index = 1; index < cuts.length; index += 1) {
      const wide = (cuts[index] - cuts[index - 1]) * (half + 0.3);
      const across = ((cuts[index] + cuts[index - 1]) / 2) * (half + 0.3);
      const high = 1.7 + random() * 0.4;
      const shade = 0.96 + random() * 0.16;
      brokenBlock(kit, "slab", { at: spot((from + to) / 2, across, tongue - high / 2 + random() * 0.03), size: [wide - 0.05, high, to - from - 0.05], turn: TURN, bite: 0.17, tint: [shade, shade * 1.08, shade * 1.16, 0], square: 1.1 });
    }
  }
  // Many low, fine steps up to the moss. Seen from afar they look ribbed.
  const count = 9;
  for (let step = 0; step < count; step += 1) {
    const share = (step + 1) / count;
    const along = mixed(tongueEnd, stepsEnd, step / count);
    const deep = (stepsEnd - tongueEnd) / count;
    const high = 0.6;
    const wide = 9 + step * 0.35;
    brokenBlock(kit, "slab", { at: spot(along + deep + 0.1, (random() - 0.5) * 0.3, mixed(tongue, moss, share) - high / 2), size: [wide, high, deep * 2 + 0.2], turn: TURN, bite: 0.08, tint: [WHITE[0], WHITE[1], WHITE[2], 0], square: 1.4 });
  }
  // Broken blocks beside the steps, half sunk in the moss.
  for (const [along, across, size, turn] of [[8.6, -5.6, [2.6, 1.5, 2.4], 0.2], [7.4, 5.6, [2, 1.7, 2.6], -0.3], [10.4, 4.6, [1.6, 0.6, 1], 0.7], [11.6, -3.2, [1.1, 0.4, 0.8], 0.4]]) {
    brokenBlock(kit, "slab", { at: spot(along, across, moss - 0.4), size, turn: TURN + turn, bite: 0.28, tint: WHITE });
  }
  // The round plate, flush in the moss: a pale floor, a dark groove, and a low rim.
  const place = new THREE.Matrix4().makeTranslation(...spot(disc.along, 0, moss + 0.03));
  const { radius } = disc;
  builder.lathe(PAVING, [[radius - 0.75, 0.1], [0, 0.11]], { sides: 48, place, tint: [1.3, 1.36, 1.36, 0], uvAt(point) { return [point.x / 7, point.z / 7]; } });
  builder.lathe("panel", [[radius - 0.5, 0.03], [radius - 0.76, 0.03], [radius - 0.76, 0.1]], { sides: 48, place, tint: [0.8, 0.9, 1.1, 0] });
  builder.lathe(PAVING, [[radius + 0.02, -0.4], [radius, 0.13], [radius - 0.08, 0.17], [radius - 0.46, 0.17], [radius - 0.5, 0.03]], { sides: 48, place, tint: [1.4, 1.5, 1.5, 0] });
  // The moss creeps right up to the rim, a little over it in places.
  const [plateX, plateZ] = placeOnChest(disc.along, 0);
  builder.sheet(MOSS, 84, 5, (u, v) => {
    const angle = u * Math.PI * 2;
    const uneven = noiseAt(Math.cos(angle) * 9 + 7, 2, Math.sin(angle) * 9);
    const far = mixed(radius - 0.05 + (1 - uneven) * 0.12, radius + 2.3, v);
    const x = plateX + Math.cos(angle) * far;
    const z = plateZ + Math.sin(angle) * far;
    const close = moss + 0.1 + uneven * 0.12 + (noiseAt(x / 0.5, 3, z / 0.5) - 0.5) * 0.07;
    return [x, mixed(close, land.heightAt(x, z) + 0.05, ramp(0.05, 0.6, v)) - ramp(0.8, 1, v) * 0.16, z];
  }, { isClosed: true, leastDetail: 0.6, tintAt() { return [1.15, 1.25, 1.05, 0]; } });
}

// The tall worn stone behind the plate: chipped, with a wider foot.
function buildStandingStone(kit) {
  const { random } = kit;
  const base = CHEST.moss - 0.4;
  brokenBlock(kit, "slab", {
    at: spot(25.4, 2.4, base + 3.7), size: [2.9, 7.6, 1.7], turn: TURN + 0.16, bite: 0.5, tint: [1.2, 1.32, 1.4, 0], square: 0.75, most: 12,
    form(place) {
      const share = (place[1] + 3.8) / 7.6;
      const chipped = Math.max(0, noiseAt(place[1] / 1.1, 3, place[2]) - 0.42) * 1.6 * ramp(-0.2, 1.3, -place[0]);
      return [place[0] * (1 + (1 - ramp(0, 0.2, share)) * 0.22) + chipped + share * 0.16, place[1] + (noiseAt(place[0], 2, place[2]) - 0.5) * 0.7 * ramp(0.75, 1, share), place[2] * (1.18 - share * 0.26)];
    },
  });
  for (const [along, across, size] of [[24.4, 4.2, [1.5, 0.9, 1.2]], [24.6, 0.7, [0.9, 0.5, 0.8]], [26, 4.8, [2, 1.6, 1.4]]]) {
    brokenBlock(kit, "slab", { at: spot(along, across, base + size[1] * 0.4), size, turn: random() * 3, bite: 0.24, tint: WHITE });
  }
}

// The leaning root with its heap of round bulbs, and the rock with its net at the other side.
function buildSides(kit) {
  const { builder, random, detail } = kit;
  const { moss } = CHEST;
  // Left of the way in: strands that grow together, as thick as a tree.
  const strands = [
    [[9.4, 7.6, -0.8], [9.6, 7, 2.4], [8.4, 7.4, 6], [8.6, 8.2, 9.6], [10.9, 7.2, 12.4]],
    [[7.4, 7.2, -0.8], [8.2, 7.4, 2], [8, 7.9, 5.2], [7.2, 8.4, 8], [10.6, 9, 10]],
    [[11.6, 7, -0.6], [10.6, 7.4, 2.4], [9.2, 7.8, 5.6], [9.6, 9, 8.4], [11.3, 9.6, 8.6]],
    [[8.8, 6.2, -0.4], [9, 6.6, 1.6], [9.2, 7.2, 3.6], [8.4, 7.6, 6.4]],
  ];
  strands.forEach((strand, index) => {
    const thick = [0.95, 0.62, 0.6, 0.46][index];
    builder.limb(ROOT, strand.map(([along, across, up]) => { return spot(along, across, moss + up); }), (v) => { return thick * (0.72 + (1 - v) ** 3 * 0.7 + Math.abs(v * 2 - 1) ** 3 * 0.12); }, { sides: 12, steps: 20, lump: thick * 0.4, lumpSize: 1.1, leastDetail: 0.45, tintAt() { return TEAL_ROOT; } });
  });
  buildRootWall(kit, ROOT, { across: 4, up: 5, thick: 0.34, tint: TEAL_ROOT, missing: 0.22, isGrown: true, placeAt(u, v) { return spot(mixed(mixed(7, 11.6, u), 11, ramp(0.45, 0.95, v)), 7.3 + v * v * 1.6 + Math.sin(u * 4) * 0.3, moss + 1 + v * 9.4); } });
  // Round blue-green bulbs in a heap before it.
  for (let index = 0; index < 6 + Math.round(detail * 14); index += 1) {
    const along = mixed(5.8, 13, random());
    const across = 5.8 + random() * 1.7;
    const size = 0.34 + random() * 0.44;
    buildBall(kit, SMOOTH, spot(along, across, moss + size * 0.5 + random() * random() * 1.5), size, [1.5, 2.6, 2.6, 0], { sides: 24 });
  }
  // Right of it: a tall blue rock with yellow-green bulbs and a second net of roots.
  buildBoulder(kit, spot(15.4, -8.6, moss + 0.2), 2.7, [0.8, 0.95, 1.35, 0.1], [0.9, 1.5, 1]);
  buildBoulder(kit, spot(20.4, -9, moss + 0.8), 3.2, [0.8, 0.95, 1.35, 0.1], [0.9, 1.2, 1.1]);
  for (const [along, across, up, size] of [[13.4, -6.8, 2.2, 0.75], [12.8, -7.2, 3.4, 0.6], [14.4, -6.5, 1.2, 0.62], [15.6, -6.4, 3, 0.5], [14, -6.8, 4.4, 0.7], [16.6, -6.5, 1.3, 0.7], [13, -7.0, 1, 0.5]]) {
    buildBall(kit, SMOOTH, spot(along, across + 0.4, moss + up), size, [2.7, 3, 1, 0], { sides: 24 });
    buildBall(kit, SMOOTH, spot(along - size * 0.5, across + 0.4 + size * 0.75, moss + up + size * 0.12), size * 0.24, [0.2, 0.26, 0.1, 0], { sides: 9 });
  }
  buildRootWall(kit, ROOT, { across: 5, up: 6, thick: 0.42, tint: DARK_ROOT, missing: 0.25, isGrown: true, placeAt(u, v) { return spot(mixed(mixed(12.4, 18.6, u), 11.9, ramp(0.45, 0.95, v)), -6.4 - v * 1.6 + Math.sin(u * 5) * 0.4, moss - 0.6 + v * 11.6); } });
  // A mossy shelf with a ribbed edge that slopes down towards the low island.
  for (let step = 0; step < 9; step += 1) {
    const share = step / 8;
    builder.block("slab", { at: spot(13 - share * 9, -8.4 - share * 5.4, moss - 1 - share * 5), size: [4.2, 0.7, 1.7], turn: TURN + 0.54, tint: [0.42, 0.56, 0.5, 0] });
  }
  // Dark rock behind the plate at both sides. The middle stays open.
  buildBoulder(kit, spot(27, 13.4, moss + 0.4), 4, [0.62, 0.66, 1.15, 0], [1, 1.5, 1]);
  buildBoulder(kit, spot(27, -11, moss + 0.4), 4, [0.62, 0.66, 1.15, 0], [1, 1.3, 1]);
  // The arch over the way in, of round boulders pressed together.
  builder.limb("rock", [spot(12, 11.6, moss - 5), spot(11.4, 10.4, moss + 4), spot(11, 7.6, moss + 11), spot(11, 0.6, moss + 14.6), spot(11.4, -6.6, moss + 13), spot(12.4, -10.4, moss + 6), spot(13, -11.6, moss - 5)], (v) => {
    return 2.5 - Math.sin(v * Math.PI) * 0.8;
  }, { sides: 22, steps: 64, lump: 2, lumpSize: 2.3, fine: 0.2, leastDetail: 0.45, tintAt() { return [0.82, 0.74, 1.25, 0]; } });
}

// Ferns, grass and buds on the moss.
function buildPlants(kit) {
  const { random, detail } = kit;
  const land = LANDS.chest;
  for (let index = 0; index < 16 + detail * 60; index += 1) {
    const along = mixed(10, 26, random());
    let across = (random() - 0.5) * 13;
    if (index % 3 !== 0) {
      across = Math.sign(across) * mixed(4.6, 7, random());
    }
    const [x, z] = placeOnChest(along, across);
    if (Math.hypot(along - CHEST.disc.along, across) > CHEST.disc.radius + 1) {
      if (index % 4 === 0) {
        buildFern(kit, [x, land.heightAt(x, z), z], 0.6 + random() * 0.9, [0.6, 0.85, 0.42, 0]);
      } else {
        buildGrass(kit, [x, land.heightAt(x, z), z], 0.22 + random() * 0.34, [0.7, 0.95, 0.5, 0], 4);
      }
    }
  }
}

// What hangs under the tip: a smaller block, a box of works and rock beside it.
function buildTipUnderside(kit) {
  const { tongue } = CHEST;
  brokenBlock(kit, "slab", { at: spot(2.6, 1.2, tongue - 2.7), size: [4.6, 1.8, 3.6], turn: TURN, bite: 0.4, tint: [0.7, 0.78, 0.96, 0] });
  buildVexBox(kit, { at: spot(4.2, -1.6, tongue - 3.7), size: [4.2, 3, 4], turn: TURN, shade: 1.1, plates: 30, spirals: 1 });
}

// Builds it all into the kit's builder. Returns the lights that belong to it: { flares }.
export function buildChestLand(kit) {
  buildFloor(kit);
  buildStandingStone(kit);
  buildSides(kit);
  buildPlants(kit);
  buildTipUnderside(kit);
  // The small warm ball low behind the stone, and the glow round it.
  const ball = spot(36, 9.4, 8.6);
  buildBall(kit, FUNGUS, ball, 1.1, [6, 3.4, 2, 0], { sides: 18 });
  return { flares: [
    { at: spot(34.5, 8.6, 8.6), size: 4, colour: [1.5, 0.82, 0.52] },
    { at: spot(38, 9, 8), size: 17, colour: [0.6, 0.29, 0.25] },
  ] };
}
