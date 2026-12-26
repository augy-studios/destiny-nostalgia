// Explore: the two wide low caves between the green hall and the sword rooms: the
// ragged overhang with its lamp, dark pillars under it, wet slats with a round
// lattice in them, and black crystals that lean on both sides. The right one
// follows pictures; of the left one only its lit mouth is seen, so it mirrors it.
//
// Each has two parts: what lies in the green hall belongs to that hall's own
// drawing, for its light and its shadows, and the rest is one of its own.
import { makeNoise } from "../../play/warpriest-scene-paint.js";
import { cutThrough } from "../../play/warpriest-scene-shapes.js";
import { createBuilder } from "./warpriest-builder.js";
import { addWheel } from "./warpriest-lattice.js";
import { ARCH, CAVE, FLOOR, GREEN, SHIFT, caveFloor, moveOut, smooth } from "./warpriest-plan.js";
import { createStone } from "./warpriest-stone.js";

// Into how many pieces the rock over a cave is cut, on high, medium and low. Both parts of it
// have the same, so that they meet without a gap.
const SKIN_COLUMNS = [44, 32, 22];
const noise = makeNoise(313);
const ROCK = 0x66756a;
const BLACK = 0x39463d;
const BRIGHT = 0xf4f7a6;
// The parts of a cave between which its skin changes its shape: how far they are from the middle
// of the hall, half their width, and their height over FLOOR.
const SHAPES = [[CAVE.lip, 12.4, 4.5], [20.5, 11.4, 4.9], [23.5, 9.8, 5.6], [CAVE.slats + 1, 8.6, 6.2], [33, 8.3, 6.3], [36.4, 7.2, 6], [CAVE.end - 0.3, ARCH.half + 0.1, ARCH.tall - CAVE.drop + 0.1]];

// The shape of the cave at a distance from the middle of the hall: { half, tall }.
function shapeAt(aside) {
  let index = 0;
  while (index < SHAPES.length - 2 && aside > SHAPES[index + 1][0]) {
    index += 1;
  }
  const [first, second] = [SHAPES[index], SHAPES[index + 1]];
  const share = Math.min(1, Math.max(0, (aside - first[0]) / (second[0] - first[0])));
  return { half: first[1] + (second[1] - first[1]) * share, tall: first[2] + (second[2] - first[2]) * share };
}

// A place on an arch like a D that lies on its flat side: `share` goes from 0 at its
// left foot to 1 at its right one. Gives [along, up].
export function archPlace(share, half, tall) {
  const angle = Math.PI * (1 - share);
  const [cosine, sine] = [Math.cos(angle), Math.max(0, Math.sin(angle))];
  return [Math.sign(cosine) * Math.abs(cosine) ** 0.72 * half, sine ** 0.72 * tall];
}

// A place of the cave's skin, `aside` metres from the middle of the hall. The rock is
// uneven everywhere but at the arch.
function skinPlace(side, share, aside, shape) {
  const { half, tall } = shape;
  const [along, up] = archPlace(share, half, tall);
  const calm = 1 - smooth(35, 38, aside);
  const bump = (noise.cloud(aside * 0.34 + side * 9 + 40, share * 7 + 20) - 0.5) * 2.2 * calm + (noise.at(aside * 0.9 + 7, share * 19 + side) - 0.5) * 0.4 * calm;
  const grow = 1 + bump / Math.max(6, half);
  const low = caveFloor(aside) - 0.4;
  return [GREEN.x + side * aside, Math.max(low, FLOOR + up * grow - (1 - Math.min(1, up / 2)) * 0.5), CAVE.z + along * grow];
}

// A crystal that leans on the wall of the cave, and what shines at its foot.
function addLeaning(builder, side, [aside, along], [height, wide], lean, shine = 2) {
  const { splinter, random } = builder;
  const across = Math.sign(along);
  splinter([GREEN.x + side * aside, caveFloor(aside) - 0.4, CAVE.z + along], height, wide, [BLACK, 0x46554a, 0x2f3b33][Math.floor(random() * 3)], "slate", [across * lean, random() * 0.7, (random() - 0.5) * 0.3], shine);
}

// A cluster of short bright crystals with dark ones between them.
function addCluster(builder, glows, side, [aside, along], size, colour, glow) {
  const { brightShards, splinter, amount, random } = builder;
  const place = [GREEN.x + side * aside, caveFloor(aside) - 0.05, CAVE.z + along];
  brightShards(place, amount(13, 9, 6), size, colour);
  brightShards([place[0] + side * 0.7, place[1], place[2] + 0.3], amount(6, 4, 3), size * 0.6, colour);
  for (let index = 0; index < amount(4, 3, 1); index += 1) {
    const angle = random() * 6.28;
    splinter([place[0] + Math.cos(angle) * size, place[1] - 0.2, place[2] + Math.sin(angle) * size], size * (0.6 + random() * 0.7), 0.14 * size + 0.05, 0x7d8f66, "slate");
  }
  glows.push([place[0], place[1] + size * 0.5, place[2], size * 2.1, glow]);
}

// What of a cave lies in the green hall: the overhang and its front, two dark
// pillars, slabs that hang from the lip, the lamp on it and the beam above.
export function addOverhang(builder, side, glows) {
  const { net, batch, amount, random, slab, bar, carvedBar, rock, boulder, scatter } = builder;
  // The rock from the wall of the hall down to the lip, then under it and in.
  const front = [[24.6, 17, 11.6], [21.4, 15.4, 9.8], [18.9, 13.9, 7.6], [17.7, 13, 5.7]];
  const steps = amount(11, 8, 6);
  const rows = front.length + steps - 1;
  function overhangAt(share, down) {
    const row = down * rows;
    const last = front.length - 1;
    if (row <= last) {
      const index = Math.min(last - 1, Math.floor(row));
      const part = row - index;
      const [first, second] = [front[index], front[index + 1]];
      const [aside, half, tall] = [0, 1, 2].map((axis) => { return first[axis] + (second[axis] - first[axis]) * part; });
      // The lip bows back towards the wall at both ends.
      const ends = Math.abs(share - 0.5) * 2;
      return skinPlace(side, share, aside + (24.6 - aside) * 0.5 * ends ** 5, { half, tall });
    }
    const aside = CAVE.lip + ((row - last) / (rows - last)) * (CAVE.seam - CAVE.lip);
    const place = skinPlace(side, share, aside, shapeAt(aside));
    // The lip is ragged.
    place[1] -= Math.max(0, noise.at(share * 31 + side, 4) - 0.45) * 1.5 * (1 - smooth(18, 20.5, aside)) * Math.min(1, (place[1] - FLOOR) / 3);
    return place;
  }
  function rockTone(share, down) {
    // The underside lies in the dark, but the outside doesn't, and further in the clusters
    // of the cave light its sides.
    return 1 - 0.72 * smooth(0.3, 0.42, down) + (0.12 + 0.5 * smooth(0.45, 0.8, Math.abs(share - 0.5) * 2)) * smooth(0.62, 1, down);
  }
  net("slate", amount(...SKIN_COLUMNS), rows, overhangAt, [GREEN.x, FLOOR + 3, CAVE.z], { colour: 0x8a987f, shine: 0.75, toneAt: rockTone });
  // Broken slabs hang from the lip.
  for (const [along, wide, tall, aside] of [[-9, 2.4, 1.5, 18.2], [-5.6, 2, 1.1, 18.6], [-3.4, 1.4, 0.8, 19.4], [4.2, 2.2, 1.3, 18.4], [6.9, 1.8, 1, 19], [9.4, 2.4, 1.7, 18.5]]) {
    rock("slate", hangingCuts(random, wide, tall), { at: [GREEN.x + side * aside, FLOOR + 4.7, CAVE.z + along], turn: [(random() - 0.5) * 0.2, side * 1.57 + (random() - 0.5) * 0.3, (random() - 0.5) * 0.2], colour: BLACK, bevel: 0.03, shine: 1 });
  }
  // A heavy dark block hangs in the middle, with the brightest lamp of the hall on it.
  const x = GREEN.x + side * 18.1;
  batch("plaster").box(2.6, 1.5, 5.4, { at: [x + side * 0.6, FLOOR + 4.9, CAVE.z], turn: [0, 0, side * -0.1], colour: BLACK });
  batch("trim").box(0.5, 0.5, 5.8, { at: [x - side * 0.8, FLOOR + 5.5, CAVE.z], turn: [0, 0, side * -0.1], colour: 0x74826e, strip: "lips" });
  batch("trim").box(0.4, 0.7, 5.5, { at: [x - side * 0.74, FLOOR + 4.55, CAVE.z], turn: [0, 0, side * -0.1], colour: 0x56645a, strip: "pocked" });
  const lamp = [x - side * 1.1, FLOOR + 6.05, CAVE.z];
  for (let shard = 0; shard < 5; shard += 1) {
    batch("shine").box(0.09, 0.5 + (shard % 2) * 0.3, 0.09, { at: [lamp[0], lamp[1] + (shard % 2) * 0.12, lamp[2] + (shard - 2) * 0.17], turn: [(shard - 2) * 0.12, 0, 0], colour: 0xf0ffe2, worn: 0 });
  }
  glows.push([...lamp, 3.4, [0.95, 1.25, 0.85]], [lamp[0], lamp[1] + 1.1, lamp[2], 5.6, [0.16, 0.3, 0.17]]);
  // From the lamp a broad fluted beam slants up over the leaning wall.
  const line = [[x + side * 0.4, FLOOR + 6.2, CAVE.z - 0.3], [GREEN.x + side * 18, FLOOR + 10, CAVE.z - 1.6], [GREEN.x + side * 14.6, FLOOR + 18, CAVE.z - 5], [GREEN.x + side * 7.6, FLOOR + 32, CAVE.z - 10]];
  let facing = [0, 0, 1];
  if (side > 0) {
    facing = [0, 0, -1];
  }
  carvedBar(line, facing, { wide: [0.95, 1.05, 1.1, 1.2], deep: 0.6, colour: 0x8d9a86, trimColour: 0xb4bfa6, band: 0.3 });
  bar("trim", line, facing, { wide: 0.5, deep: 0.1, shift: [0, 0.62], colour: 0x93a088, strip: "flutes" });
  // Two great dark pillars hold the lip, so that there is one wide gap and two smaller ones.
  for (const [along, thick] of [[-7, 1.35], [6.6, 1.6]]) {
    const z = CAVE.z + along;
    const foot = [GREEN.x + side * 19.4, FLOOR - 0.6, z];
    bar("slate", [foot, [foot[0] + side * 0.2, FLOOR + 1.2, z], [foot[0], FLOOR + 3.4, z + 0.2], [foot[0] - side * 0.2, FLOOR + 6.4, z + 0.3]], [0, 0, 1], { wide: [thick * 1.5, thick, thick * 0.9, thick * 1.5], deep: [thick * 1.4, thick * 0.95, thick * 0.85, thick * 1.4], colour: 0x2f3a32, chamfer: 0.3, shine: 0.6 });
    for (let index = 0; index < 5; index += 1) {
      const angle = index * 1.26 + random();
      slab([foot[0] + Math.cos(angle) * thick * 1.2, FLOOR - 0.4, z + Math.sin(angle) * thick * 1.2], [1 + random(), 1.6 + random() * 2.6, 0.7], -angle + 1.57, BLACK, { name: "slate", lean: 0.12, shine: 2 });
    }
  }
  // Crystals and clusters of light on both sides under the overhang.
  const yellow = [0.42, 0.46, 0.13];
  for (const [aside, along, height, wide, lean] of [[21.4, -10.6, 3.6, 0.8, 0.3], [22.6, -10, 4.2, 0.9, 0.22], [24, -9.6, 3.2, 0.7, 0.34], [21, 10.8, 4, 0.9, 0.3], [22.4, 10.4, 3, 0.8, 0.22], [23.8, 9.7, 4.4, 1, 0.3], [25.4, 9.2, 3.4, 0.8, 0.26], [25.6, -9, 3.8, 0.9, 0.24]]) {
    addLeaning(builder, side, [aside, along], [height, wide], lean);
  }
  addCluster(builder, glows, side, [20.4, -9.2], 0.95, BRIGHT, yellow);
  addCluster(builder, glows, side, [24.2, -8.2], 0.8, BRIGHT, yellow);
  addCluster(builder, glows, side, [21.4, 9.4], 0.9, BRIGHT, yellow);
  addCluster(builder, glows, side, [25.2, 8], 0.8, BRIGHT, yellow);
  for (const [aside, along, size] of [[17.4, -10.8, 0.9], [16.6, 11.6, 1.2], [20.6, 3.8, 0.3], [23.4, -4.6, 0.35], [19, -3.6, 0.25]]) {
    boulder([GREEN.x + side * aside, FLOOR, CAVE.z + along], size, ROCK, "rock", 0.8);
  }
  scatter("crystal", amount(240, 130, 40), (next) => {
    const across = Math.sign(next() - 0.5) * (7 + next() * 4);
    return [GREEN.x + side * (17 + next() * 9), CAVE.z + across];
  }, () => { return FLOOR; }, [0x9aa56a, 0x5f6f5a, 0x4c5a50]);
  // A dark edge ends the pitted ground.
  batch("trim").box(0.5, 0.5, CAVE.half * 2 + 3, { at: [GREEN.x + side * (CAVE.slats + 0.1), FLOOR - 0.2, CAVE.z], colour: BLACK, strip: "pocked", shine: 2 });
}

// The cuts of a broken slab that hangs down: flat above, torn below.
function hangingCuts(random, wide, tall) {
  return [
    cutThrough([0, 1, 0], [0, 1, 0]), cutThrough([-wide / 2, 0, 0], [-1, -0.2 - random() * 0.4, 0]), cutThrough([wide / 2, 0, 0], [1, -0.2 - random() * 0.4, 0]),
    cutThrough([0, 0, 0.5], [0, -0.15, 1]), cutThrough([0, 0, -0.5], [0, -0.15, -1]), cutThrough([0, -tall, 0], [(random() - 0.5) * 1.2, -1, (random() - 0.5) * 0.5]), cutThrough([wide * 0.3, -tall * 0.7, 0], [0.8, -1, 0.1]),
  ];
}

// The rest of a cave: its skin, the wet slats, the lattice and the crystals.
function addInside(builder, side, glows, colours) {
  const { net, batch, amount, random, bar } = builder;
  const [from, to] = [CAVE.seam, CAVE.end - 0.3];
  const middle = [GREEN.x + side * 32, FLOOR + 2, CAVE.z];
  net("slate", amount(...SKIN_COLUMNS), amount(18, 12, 8), (share, along) => {
    const aside = from + (to - from) * along;
    return skinPlace(side, share, aside, shapeAt(aside));
  }, middle, { colour: colours.wall, shine: 0.9, toneAt(share, along) { return 0.4 + 0.6 * Math.max(smooth(0, 0.5, along), smooth(0.45, 0.8, Math.abs(share - 0.5) * 2) * 0.8); } });
  // The ground under the slats, which only shows between them.
  net("rock", 6, amount(12, 9, 7), (share, along) => {
    const aside = from - 0.4 + (to + 0.8 - from) * along;
    return [GREEN.x + side * aside, caveFloor(aside) - 0.2, CAVE.z + (share - 0.5) * 20];
  }, middle, { colour: 0x2a352c, shine: 2 });
  const rows = amount(30, 24, 17);
  const wide = (to - from) / rows;
  for (let row = 0; row < rows; row += 1) {
    const aside = from + (row + 0.5) * wide;
    let left = -9.4;
    while (left < 9.2) {
      const long = 2.6 + random() * 6;
      const right = Math.min(9.4, left + long);
      const inLattice = Math.sqrt(Math.max(0, (CAVE.discRadius + 0.25) ** 2 - (aside - CAVE.disc) ** 2));
      // A slat ends where the lattice begins, and goes on behind it.
      for (const [start, end] of [[left, Math.min(right, -inLattice)], [Math.max(left, inLattice), right]]) {
        if (end - start > 0.4) {
          batch("trim").box(wide * (0.66 + random() * 0.18), 0.16, end - start - 0.1, {
            at: [GREEN.x + side * aside, caveFloor(aside) - 0.09 + (random() - 0.5) * 0.06, CAVE.z + (start + end) / 2], turn: [(random() - 0.5) * 0.012, 0, side * -0.02 + (random() - 0.5) * 0.06],
            colour: [BLACK, 0x4a5a4e, 0x323e36][Math.floor(random() * 3)], strip: ["lips", "pocked", "lips"][row % 3], shine: 2,
          });
        }
      }
      left = right;
    }
  }
  // The lattice stands level with the hall, and so like a low table on the other side.
  const centre = [GREEN.x + side * CAVE.disc, FLOOR + 0.04, CAVE.z];
  addWheel(builder, centre, CAVE.discRadius * 0.93, { metal: 0x5d6b5c, light: null, shine: 2 });
  batch("rock").add(new builder.THREE.CircleGeometry(CAVE.discRadius, 40), { at: [centre[0], FLOOR - 0.2, centre[2]], turn: [-Math.PI / 2, 0, 0], colour: 0x1d261f, shine: 2 });
  const sides = amount(44, 32, 22);
  for (const [radius, high, low] of [[CAVE.discRadius, FLOOR + 0.05, FLOOR - 0.24], [CAVE.discRadius + 0.02, FLOOR - 0.3, FLOOR - 0.62], [CAVE.discRadius + 0.16, FLOOR - 0.6, FLOOR - 1]]) {
    const band = [];
    for (let index = 0; index <= sides; index += 1) {
      const angle = (index / sides) * Math.PI * 2;
      band.push([centre[0] + Math.cos(angle) * radius, (high + low) / 2, centre[2] + Math.sin(angle) * radius]);
    }
    bar("trim", band, [0, 1, 0], { wide: (high - low) / 2, deep: 0.1, colour: 0x4f5e50, strip: "frieze", shine: 2 });
  }
  // Crystals lean on both walls, close together, with light at their feet.
  const crystals = amount(13, 10, 7);
  for (const across of [-1, 1]) {
    for (let index = 0; index < crystals; index += 1) {
      const aside = 26.8 + ((index + random() * 0.7) / crystals) * 9.6;
      const out = shapeAt(aside).half - 0.5 - random() * 0.9;
      addLeaning(builder, side, [aside, across * out], [2.6 + random() * 2.4, 0.5 + random() * 0.45], 0.16 + random() * 0.2);
    }
  }
  for (const [aside, along] of [[28.6, -6.6], [32.4, 6.9], [35.6, -5.6], [29.2, 6.8], [36, 5.5]]) {
    addCluster(builder, glows, side, [aside, along], 0.75 + random() * 0.25, BRIGHT, [0.4, 0.45, 0.13]);
  }
}

// The light of a cave. `sides` holds what differs: the colour that comes in from
// the sword room, and that of the haze.
function lookFor(side, colours) {
  function at(aside, up, along) {
    return moveOut([GREEN.x + side * aside, FLOOR + up, CAVE.z + along]);
  }
  return {
    great: { at: at(CAVE.lip, 20, 0), light: [0, 0, 0] },
    lamps: [
      { at: at(CAVE.lip + 0.5, 3.4, 0), light: [0.4, 1.35, 0.42], reach: 14 },
      { at: at(CAVE.end + 1.5, 3.6, 0), light: colours.far, reach: 12 },
      { at: at(28.6, 0.9, -6.2), light: [0.9, 2.6, 0.42], reach: 7.5 },
      { at: at(32.4, 0.9, 6.3), light: [0.9, 2.6, 0.42], reach: 7.5 },
      { at: at(35.6, 0.8, -5), light: [0.8, 2.4, 0.4], reach: 6.5 },
    ],
    walls: [GREEN.x + side * 32, CAVE.z + SHIFT.z, 7.5, 13],
    above: [0.004, 0.014, 0.006],
    below: [0.008, 0.026, 0.009],
    grey: 0.7,
    wear: [0.4, 0.8],
    moss: [0.06, 0.1, 0.035],
    groundAt: FLOOR + SHIFT.y - CAVE.drop,
    hasLampShine: true,
    mist: colours.mist,
    mistHigh: colours.mist,
    darkAbove: [3, 6, 0.22],
    mistFar: colours.mistFar,
    density: 0.022,
    glow: { at: at(CAVE.lip - 1, 5.4, 0), light: [0.009, 0.02, 0.009], wide: 1.6 },
  };
}
const LOOKS = {
  yellow: { wall: 0x7a8a70, far: [2.1, 2.2, 0.85], mist: [0.008, 0.036, 0.009], mistFar: [0.11, 0.17, 0.03] },
  blue: { wall: 0x74867c, far: [0.7, 1.7, 1.8], mist: [0.006, 0.034, 0.02], mistFar: [0.02, 0.08, 0.06] },
};

// Builds the cave to one of the sword rooms, by its name. Returns { group, stone, dispose() }.
export async function createCave(name, { kit, quality, rest }) {
  const { THREE } = kit;
  const side = { yellow: 1, blue: -1 }[name];
  const group = new THREE.Group();
  group.position.set(0, SHIFT.y, SHIFT.z);
  const stone = createStone(kit, quality, lookFor(side, LOOKS[name]));
  const builder = Object.assign(createBuilder(kit, quality, 7500 + side), { kit });
  const glows = [];
  addInside(builder, side, glows, LOOKS[name]);
  await rest();
  builder.finish(group, stone);
  group.add(stone.makeGlows(glows));
  return {
    group,
    stone,
    dispose() {
      stone.dispose();
    },
  };
}
