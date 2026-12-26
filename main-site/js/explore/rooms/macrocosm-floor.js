// Explore: the floor of Macrocosm's hall at its real size: the walkway with its
// kerbs, low scratched decks beside its end, the smooth floor with the three
// plates, rippled stone outside it that runs on to a blunt point, the sunk lane of
// cobbles, the flights of steps on both sides of the dark wall, and the terrace.
// Their looks are in macrocosm-ground.js, their outlines in macrocosm-plan.js.
import { seededRandom } from "../../play/macrocosm-scene-paint.js";
import { GROUND } from "./macrocosm-ground.js";
import { DECK_EDGE, DECK_HEIGHT, LANE_EDGE, LANE_FOOT, LANE_HEIGHT, linesBetween, mirrored, PLATES, RIPPLED_EDGE, SILL, SMOOTH_BACK, SMOOTH_EDGE, STAIR_FOOT, STAIR_STEPS, STAIR_TOP, TERRACE, WALKWAY } from "./macrocosm-plan.js";

const RING = { out: 4.9, in: 3.3, deep: 0.13 };
const PALE = "#a9bdc6";
const TREAD = "#8fa6b0";
const DARK = "#1c282d";

// A smooth line of points round the middle of a plate.
function circleRound([x, , z], radius, count) {
  const points = [];
  for (let index = 0; index < count; index += 1) {
    const angle = (index / count) * Math.PI * 2;
    points.push([x + Math.cos(angle) * radius, z + Math.sin(angle) * radius]);
  }
  return points;
}

// A flight between two lines at the same height each: `lines` go from the top one to the
// lowest, `from` and `to` are the heights. The last line is the foot, where the floor begins.
function addFlight(kit, lines, from, to) {
  const rise = (to - from) / (lines.length - 1);
  for (let step = 0; step < lines.length - 1; step += 1) {
    const height = from + rise * step;
    const line = lines[step];
    const next = lines[step + 1];
    for (let part = 0; part < line.length - 1; part += 1) {
      const [first, second] = [line[part], line[part + 1]];
      const [nextFirst, nextSecond] = [next[part], next[part + 1]];
      const outward = [nextFirst[0] + nextSecond[0] - first[0] - second[0], 0, nextFirst[1] + nextSecond[1] - first[1] - second[1]];
      // A pale worn lip along the edge, and the dark face of the step below it.
      const lip = height + rise * 0.28;
      kit.quad("slab", [[first[0], height, first[1]], [second[0], height, second[1]], [second[0], lip, second[1]], [first[0], lip, first[1]]], outward, { colour: PALE, scale: 3 });
      kit.quad("slab", [[first[0], lip, first[1]], [second[0], lip, second[1]], [second[0], height + rise, second[1]], [first[0], height + rise, first[1]]], outward, { colour: DARK, scale: 3 });
      if (step < lines.length - 2) {
        kit.quad("slab", [[first[0], height + rise, first[1]], [second[0], height + rise, second[1]], [nextSecond[0], height + rise, nextSecond[1]], [nextFirst[0], height + rise, nextFirst[1]]], [0, 1, 0], { colour: TREAD, scale: 3.4 });
      }
    }
  }
}

// The walkway: a thin pale slab on a plain dark beam, with a kerb on each side in worn pieces.
function addWalkway(kit, random) {
  const { from, to, half } = WALKWAY;
  kit.floor(GROUND.walkway, [[-half, from], [half, from], [half, to], [-half, to]], 0);
  for (const side of [-1, 1]) {
    kit.quad("slab", [[side * half, 0, from], [side * half, 0, to], [side * half, -0.34, to], [side * half, -0.34, from]], [side, 0, 0], { colour: "#7d929c", scale: 4 });
    kit.quad("slab", [[side * half, -0.34, from], [side * half, -0.34, to], [side * (half - 0.35), -0.34, to], [side * (half - 0.35), -0.34, from]], [0, -1, 0], { colour: DARK, scale: 4 });
    // A thin black groove runs along the beam.
    for (const [top, bottom, inset, colour] of [[-0.34, -0.92, 0.35, "#38474e"], [-0.92, -1.02, 0.42, "#070b0d"], [-1.02, -2.3, 0.35, "#2c393f"]]) {
      const x = side * (half - inset);
      kit.quad("slab", [[x, top, from], [x, top, to], [x, bottom, to], [x, bottom, from]], [side, 0, 0], { colour, scale: 5 });
    }
    for (let z = from + 0.1; z < to - 0.2;) {
      const long = Math.min(to - z, 3.4 + random() * 4);
      kit.block("slab", [side * 4.86, side * (half - 0.02 - random() * 0.05)], [-0.05, 0.17 + random() * 0.03], [z + 0.03, z + long - 0.03], ["#8d9f9f", "#80938f", "#98a8a6"][Math.floor(random() * 3)], 3);
      z += long;
    }
    kit.block("moss", [side * 4.6, side * 4.88], [-0.04, 0.05], [from + 0.4, to], "#4b5230", 1.6);
  }
  kit.quad("slab", [[-half + 0.35, -2.3, from], [half - 0.35, -2.3, from], [half - 0.35, -2.3, to], [-half + 0.35, -2.3, to]], [0, -1, 0], { colour: "#141c20", scale: 6 });
}

// The decks beside the walkway's end, up to a metre lower, with three steps down to them and
// an outer edge that has lost pieces.
function addDecks(kit, random) {
  for (const side of [-1, 1]) {
    kit.floor(GROUND.deck, mirrored([[5.6, 6], [10, 4.5], [17, 1], ...DECK_EDGE, [5.6, 23]], side), DECK_HEIGHT);
    const top = [[6, 6], [10, 4.5], [17, 1]];
    addFlight(kit, linesBetween(top, [[6, 7.9], [10.9, 6.3], [18.2, 2.7]], 3).map((line) => { return mirrored(line, side); }), 0, DECK_HEIGHT);
    const edge = [[17, 1], ...DECK_EDGE];
    kit.skirt(mirrored(edge, side), DECK_HEIGHT, DECK_HEIGHT - 0.3, "#8ba0aa", 3);
    kit.skirt(mirrored(edge.map(([x, z]) => { return [x - 0.5, z - 0.4]; }), side), DECK_HEIGHT - 0.3, DECK_HEIGHT - 1.7, "#1c272c", 4);
    kit.floor(GROUND.plain, mirrored([[5.6, 6], [10, 4.5], [17, 1], ...DECK_EDGE, [5.6, 23]], side), DECK_HEIGHT - 0.3, { isUnder: true, colour: "#141c20" });
    // Notches along it: what is left of the slabs juts out in uneven lengths.
    for (let part = 1; part < edge.length - 1; part += 1) {
      const [first, second] = [edge[part], edge[part + 1]];
      const long = Math.hypot(second[0] - first[0], second[1] - first[1]);
      const turn = Math.atan2(second[0] - first[0], second[1] - first[1]);
      for (let walked = 0.2; walked < long - 0.6;) {
        const piece = 0.4 + random() * 0.8;
        const share = (walked + piece / 2) / long;
        const out = 0.05 + random() * 0.55;
        if (random() < 0.74) {
          const x = first[0] + (second[0] - first[0]) * share + Math.cos(turn) * out * 0.5;
          const z = first[1] + (second[1] - first[1]) * share - Math.sin(turn) * out * 0.5;
          kit.turned("slab", [side * x, DECK_HEIGHT - 0.14 - random() * 0.03, z], [out + 0.3, 0.2 + random() * 0.03, piece - 0.06], [0, side * turn, 0], ["#869ba5", "#718690", "#9aaeb7"][Math.floor(random() * 3)], 2);
        }
        walked += piece;
      }
    }
  }
}

// The black ring that each plate lies in, almost level with the floor.
function addPlateRings(kit) {
  const { THREE } = kit;
  const parts = kit.steps(60, 30);
  for (const [x, , z] of PLATES) {
    const flat = (inner, outer) => {
      const geometry = new THREE.RingGeometry(inner, outer, parts);
      geometry.rotateX(-Math.PI / 2);
      return geometry;
    };
    const at = (y) => { return new THREE.Matrix4().makeTranslation(x, y, z); };
    kit.add("slab", flat(RING.in, RING.out + 0.02), { matrix: at(-RING.deep), colour: "#161f23", scale: 2 });
    kit.add("slab", flat(3.02, RING.in + 0.24), { matrix: at(0.028), colour: "#3b4a51", scale: 2 });
    kit.add("slab", flat(0, 3.02), { matrix: at(0.01), colour: "#0c1114", scale: 2 });
    for (const [radius, height, bottom, isInward] of [[RING.out, 0, -RING.deep, true], [RING.in + 0.24, 0.028, -RING.deep, false]]) {
      const wall = new THREE.CylinderGeometry(radius, radius, height - bottom, parts, 1, true);
      if (isInward) {
        wall.index.array.reverse();
        const normals = wall.getAttribute("normal");
        for (let index = 0; index < normals.count; index += 1) {
          normals.setXYZ(index, -normals.getX(index), 0, -normals.getZ(index));
        }
      }
      kit.add("slab", wall, { matrix: at((height + bottom) / 2), colour: "#5d727c", scale: 2 });
    }
    // Two thin raised rings and short bars across, as on the plates themselves.
    for (const radius of [3.92, 4.5]) {
      kit.add("slab", flat(radius, radius + 0.07), { matrix: at(-RING.deep + 0.03), colour: "#6c818b", scale: 1 });
    }
    for (let bar = 0; bar < 12; bar += 1) {
      const angle = (bar / 12) * Math.PI * 2 + 0.2;
      kit.turned("slab", [x + Math.cos(angle) * 4.2, -RING.deep + 0.02, z + Math.sin(angle) * 4.2], [0.46, 0.05, 0.08], [0, -angle, 0], "#54676f", 1);
    }
  }
}

// The two floors at the height of the plates, with a pale border along the lane and a flat
// kerb with a strip of moss along the outer edge. Beyond it there is nothing.
function addMainFloor(kit) {
  const right = [...SMOOTH_EDGE, ...SMOOTH_BACK, [9.6, -13.5], [5.4, -6.6]];
  const parts = kit.steps(60, 30);
  kit.floor(GROUND.smooth, [...right, ...mirrored(right, -1).reverse()], 0, { holes: PLATES.map((plate) => { return circleRound(plate, RING.out, parts); }) });
  addPlateRings(kit);
  for (const side of [-1, 1]) {
    kit.floor(GROUND.rippled, mirrored([...RIPPLED_EDGE, [10.4, -57.6], [10.8, -35], [10, -24], ...SMOOTH_BACK.slice().reverse()], side), 0);
    const lines = linesBetween(LANE_EDGE, LANE_FOOT, 4).map((line) => { return mirrored(line, side); });
    addFlight(kit, lines, 0, LANE_HEIGHT);
    const outer = [[17, 1], ...SMOOTH_EDGE.slice(3), ...RIPPLED_EDGE.slice(1)];
    kit.ribbon("slab", mirrored(outer, side), -1.05, 0, 0.07, "#8ea5af", 3);
    kit.ribbon("moss", mirrored(outer, side), -1.42, -1.05, 0.035, "#4d5230", 1.6);
    kit.skirt(mirrored(outer, side), 0.07, -0.5, "#7d939d", 3);
    kit.skirt(mirrored(outer.map(([x, z]) => { return [x - 0.6, z]; }), side), -0.5, -2.6, "#1b262b", 5);
    kit.ribbon("slab", mirrored(LANE_EDGE.slice(0, 4), side), 0, 0.95, 0.03, "#8199a3", 3.2);
  }
  kit.floor(GROUND.cobbles, [...LANE_FOOT.slice(1), [11, -36], [4, -40.6], ...mirrored([...LANE_FOOT.slice(1), [11, -36], [4, -40.6]], -1).reverse()], LANE_HEIGHT);
}

// The steps on both sides of the wall, the wall itself, and the bare terrace on top of them.
function addTerrace(kit) {
  const { height, front, back, backHalf } = TERRACE;
  for (const side of [-1, 1]) {
    addFlight(kit, linesBetween(STAIR_TOP, STAIR_FOOT, STAIR_STEPS).map((line) => { return mirrored(line, side); }), height, LANE_HEIGHT);
    // The end of the flight at the back.
    kit.quad("slab", [[side * 10, height - 0.05, back], [side * backHalf, height - 0.05, back], [side * 21.6, -2.6, back], [side * 10, -2.6, back]], [0, 0, -1], { colour: "#33434a", scale: 5 });
  }
  kit.floor(GROUND.terrace, [...STAIR_TOP, ...mirrored(STAIR_TOP, -1).reverse()], height);
  // The wall leans back a little; the lip over it juts out and catches the light.
  const [foot, top] = [LANE_HEIGHT, height - 0.34];
  const tall = top - foot;
  const lean = 0.32;
  kit.quad("ground", [[-10, top, front + 0.03], [10, top, front + 0.03], [3.3, foot, front + lean], [-3.3, foot, front + lean]], [0, 0.05, 1], { kind: GROUND.wall, spots: [[-10, tall], [10, tall], [3.3, 0], [-3.3, 0]] });
  kit.block("slab", [-10.3, 10.3], [height - 0.3, height - 0.02], [front - 0.4, front + 0.14], "#a4bac4", 4);
  kit.block("slab", [-10.2, 10.2], [height - 0.4, height - 0.3], [front - 0.4, front + 0.05], "#0b1113", 3);
  kit.quad("slab", [[-10, height - 0.05, back], [10, height - 0.05, back], [10, -2.6, back], [-10, -2.6, back]], [0, 0, -1], { colour: "#33434a", scale: 5 });
  // Behind a gap, the low dark sill that the door tower stands on.
  kit.block("slab", [SILL.fromX, SILL.toX], [SILL.height - 0.3, SILL.height], [SILL.back, SILL.front], "#4a5e67", 5);
  kit.block("slab", [SILL.fromX + 0.12, SILL.toX - 0.12], [-9, SILL.height - 0.3], [SILL.back, SILL.front - 0.12], "#34464e", 6);
  kit.block("slab", [SILL.fromX + 0.05, SILL.toX - 0.05], [2.6, 2.85], [SILL.front - 0.2, SILL.front - 0.04], "#2a393f", 4);
}

// Builds every floor of the hall, from the walkway to the sill of the door tower.
export function buildFloor(kit) {
  const random = seededRandom(431);
  addWalkway(kit, random);
  addDecks(kit, random);
  addMainFloor(kit);
  addTerrace(kit);
}
