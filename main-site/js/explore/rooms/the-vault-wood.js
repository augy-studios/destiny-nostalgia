// Explore: the wood beside the Hall of Two Souls, after a video of the real place.
// Behind a strip of grass bowed dark steps rise to a floor of moss. On it stands
// one black rock in two humps, with a thin bent tree on its top that has a few flat
// dark pads of leaves, like a bonsai. Great dark urns full of bright grass stand at
// both ends of the steps. Behind the tree a round arch is grown over with ivy, and
// a small ring of light hangs before it, so that everything nearer is dark against it.
// Guesses: how the back of the bay and its left side look.
import { add } from "../../play/the-vault-scene-shapes.js";
import { BOW, ROOM, ROOMS, woodHeight } from "./the-vault-ground.js";
import { LAMPS } from "./the-vault-light.js";
import { buildShell } from "./the-vault-rooms.js";
import { bar, buildBoulder, growBlack, hangRope, KINDS, placer, plantGrass, some, soft, steps } from "./the-vault-tools.js";

const ROOM_WALL = { colour: [0.085, 0.092, 0.078], kind: KINDS.veined };
const STEP = { colour: [0.085, 0.095, 0.092], kind: KINDS.clean };
const STEP_EDGE = { colour: [0.46, 0.50, 0.46], kind: KINDS.clean };
const MOSS = { colour: [0.36, 0.40, 0.21], kind: KINDS.moss };
const GRASS_STRIP = { colour: [0.19, 0.205, 0.13], kind: KINDS.moss };
const KERB = { colour: [0.46, 0.46, 0.38], kind: KINDS.clean };
const DARK_ROCK = { colour: [0.115, 0.118, 0.105], kind: KINDS.boulder };
const URN = { colour: [0.105, 0.115, 0.11], kind: KINDS.veined };
const PALE_URN = { colour: [0.42, 0.42, 0.355], kind: KINDS.veined };
const BARK = { colour: [0.15, 0.135, 0.105], kind: KINDS.bark };
const TRUNK = { colour: [0.075, 0.073, 0.055], kind: KINDS.bark };
const VINE = { colour: [0.21, 0.24, 0.15], kind: KINDS.bark };
const PILLAR = { colour: [0.045, 0.045, 0.037], kind: KINDS.veined };
const ARCH = { colour: [0.40, 0.41, 0.31], kind: KINDS.veined };
const SILVER = { colour: [0.50, 0.55, 0.52], kind: KINDS.bronze };

const IVY = [[0.10, 0.125, 0.05], [0.17, 0.20, 0.075], [0.30, 0.34, 0.13]];
const LIT_IVY = [[0.62, 0.68, 0.27], [1.0, 1.06, 0.46], [1.36, 1.40, 0.72]];
const GRASS = [[0.15, 0.17, 0.095], [0.21, 0.235, 0.13], [0.11, 0.125, 0.07]];
const BRIGHT_GRASS = [[0.86, 0.91, 0.55], [0.62, 0.69, 0.38], [1.08, 1.12, 0.74]];
const NEEDLES = [[0.10, 0.115, 0.055], [0.15, 0.165, 0.075], [0.22, 0.235, 0.11]];

// A great dark urn: a fat round body, a narrow neck and a wide flat bowl of grass.
function buildUrn(shaper, at, size, look, tools) {
  const { fine, spots } = tools;
  const profile = [[0.70, 0], [0.70, 0.10], [0.58, 0.16], [0.62, 0.34], [0.90, 0.78], [0.98, 1.10], [0.90, 1.42], [0.62, 1.66], [0.44, 1.78], [0.42, 1.92], [0.56, 2.02], [0.98, 2.20], [1.22, 2.44], [1.26, 2.62], [1.20, 2.70], [1.12, 2.66], [1.04, 2.52], [0.02, 2.50]];
  shaper.turned(at, profile.map(([radius, height]) => { return [radius * size, height * size]; }), look, some(34, fine, 14));
  shaper.hoop(add(at, [0, 2.62 * size, 0]), [0, 1, 0], 1.26 * size, 0.035, look, { steps: some(34, fine, 14), sides: 5 });
  plantGrass(add(at, [0, 2.50 * size, 0]), { count: 95, reach: 1.02 * size, size: 1.15 * size, greens: BRIGHT_GRASS }, tools);
  // The body is polished: two small white lights in it, on the side of the hall.
  const angle = Math.atan2(-at[0], -at[2]);
  for (const [turn, height] of [[-0.28, 1.18], [0.10, 1.10]]) {
    spots.sparks.push({ at: add(at, [Math.sin(angle + turn) * size * 1.02, height * size, Math.cos(angle + turn) * size * 1.02]), size: 0.34, colour: [0.72, 0.88, 0.85] });
  }
}

// The bowed steps and the ground: grass before them, moss on top.
function buildGround(plain, solid, place, { fine }) {
  const { middle, from, to, count, rise, half } = BOW;
  const sweep = Math.asin((half + 0.05) / from);
  const turns = steps(-sweep, sweep, some(30, fine, 12));
  const arc = (radius, height) => {
    return turns.map((turn) => {
      // Each step ends at the same line on both sides.
      const own = Math.asin(Math.min(1, half / radius)) * (turn / sweep);
      return place(Math.sin(own) * radius, height, middle - Math.cos(own) * radius);
    });
  };
  const deep = (from - to) / count;
  for (let step = 0; step < count; step += 1) {
    const radius = from - step * deep;
    const [low, high] = [(rise / count) * step, (rise / count) * (step + 1)];
    plain.grid([arc(radius, low), arc(radius, high - 0.018)], STEP);
    plain.grid([arc(radius, high - 0.018), arc(radius + 0.012, high - 0.014), arc(radius + 0.012, high), arc(radius - 0.035, high)], STEP_EDGE);
    plain.grid([arc(radius - 0.035, high), arc(radius - deep, high)], STEP);
  }
  // The moss behind them, up to the back wall, a little uneven.
  const top = (right, out) => { return rise + 0.02 + 0.10 * Math.max(0, Math.sin(right * 1.1 + out * 0.7) * Math.sin(out * 0.9 - right * 0.4)) * Math.min(1, Math.max(0, (out - 29.5) / 2)); };
  const inner = steps(-1, 1, some(24, fine, 10));
  plain.grid(steps(0, 1, some(18, fine, 8)).map((share) => {
    return inner.map((across) => {
      const right = across * half;
      const start = middle - Math.sqrt(to ** 2 - right ** 2) - 0.01;
      const out = start + (ROOM.far - start) * share;
      return place(right, top(right, out), out);
    });
  }), MOSS);
  // The slopes on both sides, from the strip of grass up to the moss.
  for (const side of [-1, 1]) {
    plain.grid(steps(22.9, ROOM.far, some(30, fine, 12)).map((out) => {
      return steps(0, 1, some(8, fine, 4)).map((share) => {
        const wide = Math.min(ROOM.half - half, Math.max(2.1, (out - 24) * 2.6 + 2.1));
        const right = side * (half - 0.02 + (wide + 0.04) * share);
        let height = Math.max(0.05, woodHeight(right, out)) + 0.03;
        if (share === 0 && out > 27) {
          height = Math.max(height, Math.min(rise + 0.02, woodHeight(side * (half - 0.2), out) + 0.02));
        }
        return place(right, height, out);
      });
    }), MOSS);
  }
  // The strip of grass between the hall's floor and the steps.
  plain.grid([22.9, 23.4, 24.2, 25.2, 26.5].map((out, row) => {
    return steps(-half, half, 14).map((right) => { return place(right, [0.03, 0.075, 0.085, 0.07, 0.045][row] + 0.02 * Math.sin(right * 2.3 + out), out); });
  }), GRASS_STRIP);
  // A low pale kerb bounds the moss at the back on the left.
  bar(solid, soft(solid, [[-7.6, 1.32, 29.2], [-6.4, 1.34, 31.2], [-4.6, 1.34, 33.4], [-2.6, 1.34, 34.8]].map((spot) => { return place(...spot); }), 16, fine), 0.34, 0.5, KERB, () => { return [0, 1, 0]; });
}

// The bent tree on top of the rock. Its flat pads of leaves go into `spots`.
function buildTree(shaper, place, tools) {
  const { random, share, spots, fine } = tools;
  const trunk = soft(shaper, [[-0.55, 3.9, 30.5], [-0.42, 4.7, 30.5], [-0.05, 5.4, 30.4], [0.30, 5.9, 30.5], [0.22, 6.5, 30.6], [-0.15, 7.1, 30.6], [-0.30, 7.6, 30.5]].map((spot) => { return place(...spot); }), 26, fine);
  shaper.tube(trunk, (part) => { return 0.21 * (1 - part * 0.70) * (1 + 1.1 * Math.max(0, 1 - part * 6)) + 0.018 * Math.sin(part * 40); }, BARK, { sides: 9 });
  for (let root = 0; root < 6; root += 1) {
    const turn = root * 1.05 + 0.4;
    shaper.tube([[0, 4.35], [0.35, 4.0], [0.75, 3.75], [1.15, 3.35]].map(([reach, height]) => { return place(-0.55 + Math.cos(turn) * reach, height, 30.5 + Math.sin(turn) * reach * 0.7); }), (part) => { return 0.10 * (1 - part * 0.8); }, BARK, { sides: 5 });
  }
  // Each pad: where its limb leaves the trunk, its middle, and how wide it is.
  const pads = [[0.44, -2.9, 6.05, 30.3, 1.30], [0.52, 3.1, 6.35, 30.8, 1.45], [0.62, -2.0, 7.15, 31.2, 1.25], [0.66, 1.9, 7.35, 30.0, 1.20], [0.86, -0.9, 7.95, 30.3, 1.45], [1, 0.75, 8.15, 30.9, 1.30], [0.74, 4.0, 6.75, 30.2, 0.85], [0.55, -3.7, 6.55, 30.9, 0.8]];
  for (const [part, right, height, out, wide] of pads) {
    const start = trunk[Math.round(part * (trunk.length - 1))];
    const end = place(right, height, out);
    const middle = add(add(start, end, 1).map((value) => { return value / 2; }), [(random() - 0.5) * 0.5, -0.30, (random() - 0.5) * 0.5]);
    const limb = soft(shaper, [start, middle, end], 9, fine);
    shaper.tube(limb, (along) => { return 0.085 * (1 - along * 0.72) + 0.008; }, BARK, { sides: 6 });
    for (let twig = 0; twig < 7 * fine; twig += 1) {
      const turn = random() * 6.3;
      shaper.tube([limb[Math.max(0, limb.length - 3)], add(end, [Math.cos(turn) * wide * 0.45, -0.02, Math.sin(turn) * wide * 0.45]), add(end, [Math.cos(turn) * wide * 0.9, 0.08, Math.sin(turn) * wide * 0.9])], (along) => { return 0.028 * (1 - along * 0.8); }, BARK, { sides: 3 });
    }
    for (let leaf = 0; leaf < 62 * wide * Math.max(0.55, share); leaf += 1) {
      const turn = random() * 6.3;
      const reach = Math.sqrt(random()) * wide;
      spots.leaves.push({
        at: add(end, [Math.cos(turn) * reach, 0.10 + (1 - reach / wide) * 0.22 + (random() - 0.5) * 0.18, Math.sin(turn) * reach]), size: 0.50 + random() * 0.45,
        turn: [-1.57 + (random() - 0.5) * 0.9, random() * 6.3, 0], colour: NEEDLES[Math.floor(random() ** 1.6 * 3)], tile: 0,
      });
    }
  }
}

// The round arch behind the tree with its pillar, both grown over with ivy, and
// the ring of light before it.
function buildIvyArch(shaper, place, tools) {
  const { random, share, spots, fine } = tools;
  const [middle, half, spring, out] = [2.0, 2.7, 8.6, 36.9];
  const arch = [[middle - half, 1.1], [middle - half, 5], ...steps(180, 0, some(18, fine, 10)).map((degrees) => {
    const angle = (degrees * Math.PI) / 180;
    return [middle + Math.cos(angle) * half, spring + Math.sin(angle) * half];
  }), [middle + half, 5], [middle + half, 1.1]].map(([right, height]) => { return place(right, height, out); });
  const facing = () => { return add(place(0, 0, 0), place(0, 0, 1), -1); };
  bar(shaper, arch, 0.75, 0.7, ARCH, facing);
  shaper.box(place(middle + half + 0.75, 1.0, out), [1.5, ROOM.tall - 1, 1.2], PILLAR, ROOMS[2].degrees);
  // Ivy all along it, thickest on the right and over the top.
  for (let index = 0; index < 1900 * share; index += 1) {
    const along = random();
    const spot = arch[Math.min(arch.length - 1, Math.floor(along * arch.length))];
    const drop = random() ** 2 * 1.5;
    spots.leaves.push({
      at: add(spot, [(random() - 0.5) * 1.1, 0.35 - drop, (random() - 0.5) * 1.1]), size: 0.34 + random() * 0.40,
      turn: [-1.0 + random() * 1.5, random() * 6.3, random() * 6.3], colour: LIT_IVY[Math.floor(random() * 3)], tile: 0,
    });
  }
  for (const [right, height, long] of [[middle + half - 0.1, 10.2, 8.4], [middle + half - 0.6, 9.8, 6.0], [middle + half + 0.6, 11.6, 9.6], [middle - 0.8, 11.3, 1.8], [middle + 1.3, 11.1, 2.8], [middle - half, 8.6, 4.4], [middle + 2.2, 10.7, 4.2]]) {
    hangRope(shaper, place(right, height, out - 0.55), long, tools, { greens: LIT_IVY, loose: 0.42, dense: 15 });
  }
  const { at, colour } = LAMPS[1];
  shaper.hoop(at, facing(), 0.24, 0.045, SILVER, { steps: 20, sides: 6 });
  shaper.tube([add(at, [0, 0.24, 0]), add(at, [0, 1.2, 0]), place(2.4, 11.4, out)], 0.02, SILVER, { sides: 4 });
  for (let index = 0; index < 10; index += 1) {
    const turn = (index / 10) * Math.PI * 2;
    const level = facing();
    spots.sparks.push({ at: add(at, [level[2] * Math.cos(turn) * 0.24, Math.sin(turn) * 0.24, -level[0] * Math.cos(turn) * 0.24]), size: 0.5, colour: [0.85, 1.0, 0.85] });
  }
  spots.sparks.push({ at, size: 2.6, colour });
}

// Tall dark trunks at the back and beside the opening, with thin vines slung
// from one to the next.
function buildTrunks(shaper, place, tools) {
  const { random, fine } = tools;
  const feet = [[-8.6, 26.6, 0.42], [-7.4, 29.4, 0.30], [-9.0, 32.6, 0.46], [-6.4, 36.2, 0.34], [-3.6, 38.6, 0.40], [-0.4, 40.2, 0.30], [2.4, 40.6, 0.36], [8.8, 34.4, 0.40], [8.4, 29.6, 0.34], [-8.2, 39.6, 0.5], [7.6, 40.2, 0.44]];
  const tops = feet.map(([right, out, thick]) => {
    const places = steps(0, 1, 7).map((share) => { return place(right + Math.sin(share * 5 + out) * 0.35, share * ROOM.tall, out + Math.cos(share * 4 + right) * 0.3); });
    shaper.tube(places, (part) => { return thick * (1 - part * 0.35) * (1 + 0.7 * Math.max(0, 1 - part * 9)); }, TRUNK, { sides: 9 });
    return places;
  });
  for (const [from, to] of [[0, 1], [1, 2], [1, 3], [2, 3], [3, 4], [4, 5], [5, 6], [3, 5], [7, 8], [6, 7], [0, 2], [2, 9]]) {
    for (let vine = 0; vine < 2; vine += 1) {
      const start = tops[from][4 + vine];
      const end = tops[to][3 + Math.floor(random() * 3)];
      const sag = 1.0 + random() * 1.8;
      shaper.tube(steps(0, 1, some(9, fine, 5)).map((share) => { return add(add(start, add(end, start, -1), share), [0, -sag * 4 * share * (1 - share), 0]); }), 0.030, VINE, { sides: 3 });
    }
  }
}

// The pillars and trunks at both sides of the opening.
function buildJambs(shaper, place) {
  const { degrees } = ROOMS[2];
  shaper.box(place(7.75, 0, 23.1), [2.5, ROOM.open, 1.9], PILLAR, degrees);
  shaper.box(place(6.35, 0, 23.5), [0.34, ROOM.open, 1.3], PILLAR, degrees);
  shaper.box(place(-7.9, 0, 23.0), [1.5, ROOM.open, 1.7], PILLAR, degrees);
  shaper.box(place(-6.85, 0, 23.3), [0.8, ROOM.open, 0.8], PILLAR, degrees);
  for (const [right, out, thick] of [[-6.75, 22.7, 0.32], [-7.6, 25.4, 0.24], [7.5, 24.8, 0.20]]) {
    shaper.tube(steps(0, 1, 6).map((share) => { return place(right + Math.sin(share * 5 + right) * 0.22, share * ROOM.open, out + Math.cos(share * 4) * 0.16); }), (part) => { return thick * (1 + 0.8 * Math.max(0, 1 - part * 8)); }, TRUNK, { sides: 8 });
  }
}

// Adds the wood. `solid` holds what throws a shadow, `plain` what doesn't.
export function buildWood({ solid, plain }, tools) {
  const { random, share, spots, fine } = tools;
  const place = placer(ROOMS[2].degrees);
  buildShell(plain, ROOMS[2], ROOM_WALL);
  buildGround(plain, solid, place, tools);
  // The rock leans to the right: a higher hump in front of a lower one.
  const turn = (ROOMS[2].degrees * Math.PI) / 180 + Math.PI;
  buildBoulder(solid, { at: place(-1.35, 1.5, 30.4), size: [1.75, 3.0, 1.6], look: DARK_ROCK, seed: 3.4, coarse: 1.1, deep: 0.34, turn, lean: 0.34, fine });
  buildBoulder(solid, { at: place(1.35, 1.75, 30.8), size: [1.55, 2.75, 1.5], look: DARK_ROCK, seed: 9.1, coarse: 1.1, deep: 0.34, turn, lean: 0.02, fine });
  buildBoulder(solid, { at: place(-2.7, 1.0, 30.0), size: [1.3, 0.9, 1.1], look: DARK_ROCK, seed: 5.2, coarse: 0.9, deep: 0.16, turn, fine: fine * 0.6 });
  // White-lit moss and low leaves on the right hump, where the lamp reaches it.
  for (let index = 0; index < 90 * share; index += 1) {
    const turned = random() * 6.3;
    const far = Math.sqrt(random()) * 1.05;
    spots.leaves.push({ at: place(1.35 + Math.cos(turned) * far, 4.92 - far * far * 0.42 + random() * 0.10, 30.95 + Math.sin(turned) * far * 0.9), size: 0.24 + random() * 0.26, turn: [-1.57 + (random() - 0.5) * 0.7, random() * 6.3, 0], colour: LIT_IVY[1 + (index % 2)], tile: 0 });
  }
  buildTree(solid, place, tools);
  buildUrn(solid, place(-5.95, 0.03, 25.35), 1.08, URN, tools);
  buildUrn(solid, place(5.8, 0.03, 25.65), 1.0, URN, tools);
  buildUrn(solid, place(-5.4, 1.05, 32.6), 0.80, PALE_URN, tools);
  buildUrn(solid, place(6.6, 1.05, 33.0), 0.74, URN, tools);
  buildIvyArch(solid, place, tools);
  buildTrunks(solid, place, tools);
  // Beside the opening: dark pillars and trunks on the left, one broad black
  // pillar on the right, by the planter.
  buildJambs(solid, place);
  for (const [right, out, high, long] of [[-6.6, 23.2, 11.6, 8.6], [-7.3, 22.4, 11.0, 6.4], [6.55, 23.1, 11.8, 9.2], [6.3, 24.1, 10.6, 5.0], [-6.2, 24.6, 11.2, 5.5], [8.9, 30.2, 11, 5.4], [-9.2, 30.0, 12, 7.5]]) {
    hangRope(solid, place(right, high, out), long, tools, { greens: IVY, loose: 0.36, dense: 13 });
  }
  // A curtain of lit ivy on the right, nearer than the arch.
  for (const [right, out, long] of [[7.0, 28.6, 7.4], [7.7, 28.0, 8.6], [8.3, 28.9, 6.2]]) {
    hangRope(solid, place(right, 11.4, out), long, tools, { greens: LIT_IVY, loose: 0.62, dense: 20, size: 0.44 });
  }
  // Grass: low before the steps, longer along the walls and on the moss.
  for (let index = 0; index < 620 * share; index += 1) {
    const right = (random() * 2 - 1) * 6.6;
    const out = 22.75 + random() ** 0.9 * 2.5;
    const size = 0.26 + random() ** 2 * 0.50;
    spots.leaves.push({ at: place(right, 0.06 + size * 0.4, out), size, turn: [0, random() * 6.3, 0], colour: GRASS[index % 3], tile: 1 });
  }
  for (let index = 0; index < 420 * share; index += 1) {
    const right = (random() * 2 - 1) * 9.4;
    const out = 28.6 + random() * 11.5;
    const size = 0.22 + random() * 0.34;
    if (Math.abs(right) > 2.8 || out > 32.4) {
      spots.leaves.push({ at: place(right, woodHeight(right, out) + 0.04 + size * 0.4, out), size, turn: [0, random() * 6.3, 0], colour: BRIGHT_GRASS[index % 3].map((value) => { return value * 0.85; }), tile: 1 });
    }
  }
  // Broad low leaves among the grass by the hall.
  for (let index = 0; index < 240 * share; index += 1) {
    const right = (random() * 2 - 1) * 6.8;
    spots.leaves.push({ at: place(right, 0.14 + random() * 0.14, 23.0 + random() * 1.9), size: 0.28 + random() * 0.3, turn: [-1.57 + (random() - 0.5) * 0.8, random() * 6.3, 0], colour: GRASS[index % 3], tile: 0 });
  }
  for (const [right, height, out, wide, tall] of [[-6.8, 11.2, 23.2, 1.6, 1.8], [0, 12.6, 23.4, 6, 0.9], [6.8, 11.2, 23.2, 1.5, 1.8]]) {
    growBlack(place(right, height, out), { wide, tall, count: 60, size: 2.0 }, tools);
  }
}
