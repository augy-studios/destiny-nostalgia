// Explore: the dead trees of the Dark Forest (see dark-forest-around.js).
//
// A tree is grown once, branch by branch, as a list of limbs. From the same limbs come a
// fine tree for close up, a plain one for a little further off, and the four pictures of
// it that stand for it further away, so it stays the same tree from any distance. Which
// of the three is drawn is chosen anew as you fly.

import { marshAway, woodShare } from "./dark-forest-around-plan.js";
import { TWIG_FIELD, inkFor } from "./dark-forest-around-paint.js";
import { seededRandom } from "../../fishing/fish-models.js";
import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";

/* ------------------------------------------------------------------ */
/* Growing                                                              */
/* ------------------------------------------------------------------ */

// One limb: starts at `start` going `way`, `long` metres, `thick` at its foot and `thin`
// at its tip. `look`: how much it kinks, and how much it curls upward toward the tip.
function growLimb(random, start, way, long, thick, thin, look, steps) {
  const points = [[start[0], start[1], start[2], thick]];
  let place = start.slice(0, 3);
  let heading = way.slice();
  const swirl = random() * 6.3;
  for (let step = 1; step <= steps; step += 1) {
    const share = step / steps;
    const kink = look.kink * (0.6 + 0.8 * random());
    heading[0] += Math.cos(swirl + step * 2.1) * kink + (random() - 0.5) * kink;
    heading[2] += Math.sin(swirl + step * 1.7) * kink + (random() - 0.5) * kink;
    heading[1] += look.curl * share + (random() - 0.5) * kink * 0.7;
    const size = Math.hypot(heading[0], heading[1], heading[2]);
    heading = heading.map((part) => { return part / size; });
    if (look.snake !== undefined) {
      // Great limbs snake: they lean out, stand up, and lean the other way.
      const wave = Math.sin(share * 6.2 + swirl) * look.snake;
      heading[0] += Math.cos(swirl * 3) * wave;
      heading[2] += Math.sin(swirl * 3) * wave;
    }
    const reach = long / steps;
    place = [place[0] + heading[0] * reach, place[1] + heading[1] * reach, place[2] + heading[2] * reach];
    let radius = thin + (thick - thin) * Math.pow(1 - share, look.taper);
    // Old wood swells and shrinks.
    if (step < steps) {
      radius *= 0.9 + 0.24 * random();
    }
    points.push([place[0], place[1], place[2], radius]);
  }
  return points;
}

// The place and the way of a limb at a share of its length.
function onLimb(points, share) {
  const along = Math.min(points.length - 1.001, share * (points.length - 1));
  const index = Math.floor(along);
  const rest = along - index;
  const from = points[index];
  const to = points[index + 1];
  const place = from.map((part, side) => { return part + (to[side] - part) * rest; });
  const way = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const size = Math.max(0.0001, Math.hypot(way[0], way[1], way[2]));
  return { place, way: way.map((part) => { return part / size; }), radius: place[3] };
}

// A way that leaves `way` by about `spread` (0 to 1), to some side.
function sideWay(random, way, spread, lift) {
  const turn = random() * Math.PI * 2;
  const side = [Math.cos(turn), (random() - 0.4) * 0.5, Math.sin(turn)];
  const made = [way[0] * (1 - spread) + side[0] * spread, way[1] * (1 - spread) + side[1] * spread + lift, way[2] * (1 - spread) + side[2] * spread];
  const size = Math.hypot(made[0], made[1], made[2]);
  return made.map((part) => { return part / size; });
}

// Puts bare branches on a limb, and twigs on those. `rule`: how many, from where, how
// long and how many steps further down they go.
export function addBranches(random, limbs, parent, rule) {
  const count = Math.round(rule.count * (0.75 + 0.5 * random()));
  for (let index = 0; index < count; index += 1) {
    const share = rule.from + (1 - rule.from) * ((index + random()) / count) * 0.96;
    const root = onLimb(parent.points, share);
    const long = rule.long * (0.45 + 0.75 * random()) * (1.12 - 0.62 * share);
    const thick = Math.min(root.radius * 0.72, 0.018 + long * 0.028);
    const way = sideWay(random, root.way, rule.spread * (0.75 + 0.4 * random()), rule.lift);
    const points = growLimb(random, root.place, way, long, thick, Math.min(0.012, thick * 0.4), { kink: 0.34, curl: rule.curl, taper: 0.85 }, Math.max(3, Math.min(6, Math.round(long * 1.6) + 1)));
    const limb = { points, level: parent.level + 1 };
    limbs.push(limb);
    if (rule.next !== undefined) {
      addBranches(random, limbs, limb, rule.next);
    }
  }
}

// A limb that is led: `bends` are its tilts out of the upright (0 up, 1.57 level, more
// hangs) from foot to tip, all to the side `turn`, so that it can lean, make an elbow, or
// end in a hook. `thick` and `thin` as in growLimb.
export function growBent(random, start, turn, long, thick, thin, bends, look) {
  const points = [[start[0], start[1], start[2], thick]];
  let place = start.slice(0, 3);
  let side = turn;
  const veer = (random() - 0.5) * look.veer;
  for (let step = 1; step <= look.steps; step += 1) {
    const share = step / look.steps;
    const along = Math.min(bends.length - 1.001, share * (bends.length - 1));
    const index = Math.floor(along);
    const rest = smoothStep(0.15, 0.85, along - index);
    const tilt = bends[index] + (bends[index + 1] - bends[index]) * rest + (random() - 0.5) * look.wobble;
    side += veer / look.steps + (random() - 0.5) * look.wobble;
    const reach = long / look.steps;
    place = [place[0] + Math.sin(tilt) * Math.cos(side) * reach, place[1] + Math.cos(tilt) * reach, place[2] + Math.sin(tilt) * Math.sin(side) * reach];
    let radius = thin + (thick - thin) * Math.pow(1 - share, look.taper);
    // Old wood has knots.
    if (step < look.steps) {
      radius *= 0.86 + 0.34 * random();
    }
    points.push([place[0], place[1], place[2], radius]);
  }
  return points;
}

// Closes the thick end of a trunk whose limbs go on from there: it rounds off in a rough
// knot instead of ending square.
function closeTop(points) {
  const top = points[points.length - 1];
  const before = points[points.length - 2];
  const size = Math.max(0.0001, Math.hypot(top[0] - before[0], top[1] - before[1], top[2] - before[2]));
  const way = [0, 1, 2].map((side) => { return (top[side] - before[side]) / size; });
  for (const [along, thick] of [[0.42, 0.8], [0.72, 0.46], [0.86, 0.03]]) {
    points.push([top[0] + way[0] * top[3] * along, top[1] + way[1] * top[3] * along, top[2] + way[2] * top[3] * along, top[3] * thick]);
  }
}

// Gives a limb a ridge of wood that runs up the trunk to it, so that it grows out of the
// trunk and isn't stuck to it. `root` is where it starts (from onLimb), `side` the way it goes.
function flareRoot(limb, root, side) {
  const thick = limb.points[0][3];
  const ridge = [[-2.6, 0.74, 0.22], [-1.1, 0.62, 0.72]].map(([along, out, share]) => {
    const reach = root.radius * out;
    return [root.place[0] + root.way[0] * thick * along + Math.cos(side) * reach, root.place[1] + root.way[1] * thick * along, root.place[2] + root.way[2] * thick * along + Math.sin(side) * reach, thick * share];
  });
  limb.points[0][3] = Math.min(root.radius * 0.9, thick * 1.15);
  limb.points.unshift(ridge[0], ridge[1]);
}

// Hangs sprays of fine twigs on a limb, one at its tip: { place, way, long }.
function addTwigs(random, twigs, limb, count, from, long) {
  for (let index = 0; index < count; index += 1) {
    let share = 1;
    if (index > 0) {
      share = from + (1 - from) * random();
    }
    const root = onLimb(limb.points, share);
    let way = root.way;
    if (index > 0) {
      way = sideWay(random, root.way, 0.5, 0.22);
    }
    twigs.push({ place: root.place.slice(0, 3), way, long: long * (0.65 + 0.7 * random()) });
  }
}

// Gives a limb thinner branches, each with sprays at its end.
function addCrown(random, limbs, twigs, limb, rule) {
  const first = limbs.length;
  addBranches(random, limbs, limb, rule);
  for (const branch of limbs.slice(first)) {
    addTwigs(random, twigs, branch, rule.sprays, 0.35, rule.spray);
  }
  addTwigs(random, twigs, limb, 1 + Math.floor(rule.sprays / 2), 0.7, rule.spray);
}

// The swollen kind: a short fat bole, and arms that go out, turn up at an elbow and end
// in hooks.
function growArmed(random, look) {
  const limbs = [];
  const sprays = [];
  const turn = random() * 6.3;
  const trunk = { points: growBent(random, [0, -0.5, 0], turn, look.trunk + 0.5, look.thick, look.thick * 0.62, [0.05, 0.3, 0.12, -0.16], { steps: 9, veer: 1, wobble: 0.12, taper: 0.5 }), level: 0, isTrunk: true };
  limbs.push(trunk);
  let leader = [];
  for (let arm = 0; arm < look.arms; arm += 1) {
    let share = 0.99;
    if (arm > 1) {
      share = 0.34 + 0.6 * random();
    }
    const root = onLimb(trunk.points, share);
    const side = turn + arm * 2.4 + (random() - 0.5) * 0.8;
    const long = look.long * (0.6 + 0.65 * random());
    let bends = [0.9, 1.35, 0.42, -0.12, 0.1, 0.5];
    if (arm % 3 === 1) {
      bends = [0.7, 0.2, 0.75, 0.1, -0.35, -0.1];
    } else if (arm === 0) {
      bends = [0.1, 0.34, -0.1, 0.12, 0.3, 0.9];
    }
    let thick = look.thick * look.arm * (0.75 + 0.5 * random());
    let taper = 0.62;
    if (arm === 0) {
      // The first goes on where the bole ends, as thick as that.
      thick = root.radius * 0.96;
      taper = 1.5;
    }
    const limb = { points: growBent(random, root.place, side, long, thick, 0.03, bends, { steps: 14, veer: 1.6, wobble: 0.22, taper }), level: 1 };
    if (arm === 0) {
      leader = limb.points;
    } else {
      limbs.push(limb);
    }
    if (arm % 2 === 0) {
      // A second horn from the elbow.
      const elbow = onLimb(limb.points, 0.36 + 0.2 * random());
      const horn = { points: growBent(random, elbow.place, side + 0.9 * (random() - 0.5), long * 0.5, elbow.radius * 0.72, 0.02, [0.8, 0.3, -0.05, 0.5], { steps: 9, veer: 1, wobble: 0.2, taper: 0.7 }), level: 1 };
      limbs.push(horn);
      addTwigs(random, sprays, horn, 2, 0.5, look.spray);
    }
    addCrown(random, limbs, sprays, limb, { count: look.branches, from: 0.3, long: look.long * 0.34, spread: 0.72, lift: 0.16, curl: 0.2, sprays: 2, spray: look.spray });
    if (arm > 0) {
      flareRoot(limb, root, side);
    }
  }
  // The first arm is the bole itself, going on: one limb, without a seam.
  trunk.points.push(...leader.slice(1));
  return { limbs, sprays: [], twigs: sprays };
}

// The tall kind with two or three stems out of one foot, each bent over at its top.
function growHooked(random, look) {
  const limbs = [];
  const twigs = [];
  const turn = random() * 6.3;
  const foot = { points: growBent(random, [0, -0.5, 0], turn, look.trunk + 0.5, look.thick, look.thick * 0.7, [0.02, 0.22, 0.3], { steps: 6, veer: 0.6, wobble: 0.1, taper: 0.6 }), level: 0, isTrunk: true };
  limbs.push(foot);
  for (let stem = 0; stem < look.arms; stem += 1) {
    const root = onLimb(foot.points, 0.98 - 0.32 * stem);
    const side = turn + stem * 2.7 + (random() - 0.5) * 0.6;
    let bends = [0.2, 0.42, 0.02, -0.22, 0.05, 0.4, 1.25];
    if (stem === 1) {
      bends = [0.75, 0.5, 0.04, 0.12, -0.3, -0.75];
    }
    const long = look.long * (1 - 0.2 * stem) * (0.9 + 0.2 * random());
    const limb = { points: growBent(random, root.place, side, long, look.thick * (0.62 - 0.1 * stem), 0.05, bends, { steps: 15, veer: 1.4, wobble: 0.12, taper: 0.75 }), level: 1 };
    limbs.push(limb);
    addCrown(random, limbs, twigs, limb, { count: look.branches, from: 0.4, long: look.long * 0.2, spread: 0.76, lift: 0.1, curl: 0.2, sprays: 1, spray: look.spray });
    flareRoot(limb, root, side);
  }
  closeTop(foot.points);
  return { limbs, sprays: [], twigs };
}

// The broken kind: a thick bole that snapped off to a spike, with one horn at its side.
function growBroken(random, look) {
  const limbs = [];
  const twigs = [];
  const turn = random() * 6.3;
  const points = growBent(random, [0, -0.5, 0], turn, look.trunk + 0.5, look.thick, look.thick * 0.5, [0.03, 0.1, -0.1, 0.02, 0.28], { steps: 12, veer: 0.8, wobble: 0.09, taper: 0.9 });
  const top = points[points.length - 1];
  points.push([top[0] + 0.2 * Math.cos(turn), top[1] + 0.7, top[2] + 0.2 * Math.sin(turn), top[3] * 0.62], [top[0] + 0.55 * Math.cos(turn), top[1] + 1.9, top[2] + 0.55 * Math.sin(turn), 0.03]);
  const trunk = { points, level: 0, isTrunk: true };
  limbs.push(trunk);
  for (let horn = 0; horn < look.arms; horn += 1) {
    const root = onLimb(points, 0.72 - 0.24 * horn);
    const limb = { points: growBent(random, root.place, turn + 2.4 + horn * 2.1, look.long * (0.8 + 0.4 * random()), root.radius * 0.62, 0.03, [1.3, 0.8, 0.1, -0.35], { steps: 9, veer: 0.6, wobble: 0.14, taper: 0.8 }), level: 1 };
    limbs.push(limb);
    addTwigs(random, twigs, limb, 1, 0.5, look.spray * 0.7);
  }
  addBranches(random, limbs, trunk, { count: look.branches, from: 0.28, long: 2.6, spread: 0.86, lift: 0.02, curl: 0.16 });
  for (const branch of limbs.slice(1 + look.arms)) {
    addTwigs(random, twigs, branch, 1, 0.5, look.spray);
  }
  return { limbs, sprays: [], twigs };
}

// The crooked kind: a tall stem that goes this way and that at hard elbows, and forks.
function growCrooked(random, look) {
  const limbs = [];
  const twigs = [];
  const turn = random() * 6.3;
  const trunk = { points: growBent(random, [0, -0.5, 0], turn, look.trunk + 0.5, look.thick, 0.05, [0.06, 0.12, 0.85, 0.05, -0.5, -0.02, 0.42, -0.1, 0.7], { steps: 20, veer: 1.4, wobble: 0.1, taper: 0.8 }), level: 0, isTrunk: true };
  limbs.push(trunk);
  for (let fork = 0; fork < look.arms; fork += 1) {
    const root = onLimb(trunk.points, 0.42 + 0.17 * fork);
    const limb = { points: growBent(random, root.place, turn + 2.2 + fork * 2.3, look.long * (0.8 + 0.4 * random()), root.radius * 0.72, 0.03, [0.7, 0.95, 0.15, 0.1, -0.4, 0.3], { steps: 12, veer: 1.2, wobble: 0.16, taper: 0.8 }), level: 1 };
    limbs.push(limb);
    addCrown(random, limbs, twigs, limb, { count: look.branches, from: 0.35, long: look.long * 0.32, spread: 0.7, lift: 0.14, curl: 0.18, sprays: 1, spray: look.spray });
  }
  addCrown(random, limbs, twigs, trunk, { count: look.branches + 2, from: 0.5, long: look.long * 0.36, spread: 0.76, lift: 0.1, curl: 0.18, sprays: 1, spray: look.spray });
  return { limbs, sprays: [], twigs };
}

// The leaning kind: the whole tree hangs over to one side, under a wide crown of arcs.
function growLeaning(random, look) {
  const limbs = [];
  const twigs = [];
  const turn = random() * 6.3;
  const trunk = { points: growBent(random, [0, -0.5, 0], turn, look.trunk + 0.5, look.thick, look.thick * 0.5, [0.1, 0.5, 0.9, 0.45, 0.15], { steps: 11, veer: 1, wobble: 0.13, taper: 0.7 }), level: 0, isTrunk: true };
  limbs.push(trunk);
  for (let arm = 0; arm < look.arms; arm += 1) {
    const root = onLimb(trunk.points, 0.5 + 0.49 * (arm / (look.arms - 1)));
    const side = turn + arm * 2.4 + (random() - 0.5) * 0.7;
    const limb = { points: growBent(random, root.place, side, look.long * (0.7 + 0.5 * random()), look.thick * 0.42, 0.025, [0.75, 0.3, 0.55, 0.95, 1.5], { steps: 11, veer: 1.5, wobble: 0.2, taper: 0.8 }), level: 1 };
    limbs.push(limb);
    addCrown(random, limbs, twigs, limb, { count: look.branches, from: 0.2, long: look.long * 0.42, spread: 0.66, lift: 0.2, curl: 0.1, sprays: 2, spray: look.spray });
    flareRoot(limb, root, side);
  }
  closeTop(trunk.points);
  return { limbs, sprays: [], twigs };
}

// The tangled kind: low arcs that rise out of the mud, come down and rise again.
function growTangled(random, look) {
  const limbs = [];
  const twigs = [];
  const turn = random() * 6.3;
  for (let arc = 0; arc < look.arms; arc += 1) {
    const side = turn + arc * 2.4;
    const limb = { points: growBent(random, [Math.cos(side) * 0.2, -0.3, Math.sin(side) * 0.2], side, look.long * (0.6 + 0.6 * random()), look.thick * (0.7 + 0.5 * random()), 0.03, [0.35, 0.8, 1.55, 1.1, 0.35, 0.9], { steps: 12, veer: 2.4, wobble: 0.24, taper: 0.7 }), level: 1 };
    limbs.push(limb);
    addCrown(random, limbs, twigs, limb, { count: look.branches, from: 0.25, long: look.long * 0.34, spread: 0.7, lift: 0.34, curl: 0.16, sprays: 1, spray: look.spray });
  }
  return { limbs, sprays: [], twigs };
}

// A bare pole: nothing but a stem, a few stubs and a sharp tip.
function growPole(random, look) {
  const limbs = [];
  const twigs = [];
  const trunk = { points: growBent(random, [0, -0.5, 0], random() * 6.3, look.trunk + 0.5, look.thick, 0.025, [0.02, 0.06, -0.05, 0.05, -0.02], { steps: 10, veer: 1, wobble: 0.05, taper: 0.9 }), level: 0, isTrunk: true };
  limbs.push(trunk);
  addBranches(random, limbs, trunk, { count: look.branches, from: 0.25, long: 1.2, spread: 0.85, lift: 0.02, curl: 0.05 });
  return { limbs, sprays: [], twigs };
}

// The tall bare kind that snakes up, thinner and thinner, and ends in a hook.
function growSnake(random, look) {
  const limbs = [];
  const turn = random() * 6.3;
  const trunk = { points: growBent(random, [0, -0.5, 0], turn, look.trunk + 0.5, look.thick, 0.02, [0.04, 0.2, -0.12, 0.16, -0.18, 0.1, -0.06, 0.24, look.hook], { steps: 22, veer: 0.5, wobble: 0.05, taper: 0.7 }), level: 0, isTrunk: true };
  limbs.push(trunk);
  const root = onLimb(trunk.points, 0.46);
  limbs.push({ points: growBent(random, root.place, turn + 2.6, look.trunk * 0.4, root.radius * 0.72, 0.015, [0.75, 0.3, 0.02, 0.2, 0.8], { steps: 10, veer: 0.6, wobble: 0.08, taper: 0.8 }), level: 1 });
  addBranches(random, limbs, trunk, { count: look.branches, from: 0.2, long: 2.2, spread: 0.74, lift: 0.1, curl: 0.16, next: { count: 1.4, from: 0.4, long: 0.8, spread: 0.6, lift: 0.1, curl: 0.1 } });
  return { limbs, sprays: [], twigs: [] };
}

// A ragged half-dead spruce: whole rows of its branches are missing.
function growSpruce(random, look) {
  const limbs = [];
  const sprays = [];
  const trunk = { points: growLimb(random, [0, -0.4, 0], [(random() - 0.5) * 0.05, 1, (random() - 0.5) * 0.05], look.trunk + 0.4, look.thick, 0.02, { kink: 0.018, curl: 0.03, taper: 1 }, 11), level: 0, isTrunk: true };
  limbs.push(trunk);
  const rows = look.branches;
  for (let index = 0; index < rows; index += 1) {
    const share = 0.13 + 0.86 * Math.pow(index / rows, 0.92);
    const root = onLimb(trunk.points, share);
    const angle = index * 2.4 + random() * 0.7;
    // Clumps: here a few long ones together, there hardly any.
    const clump = 0.55 + 0.75 * Math.pow(Math.abs(Math.sin(share * 17 + angle * 0.5 + rows)), 2);
    const long = look.long * (1.02 - share * 0.86) * clump * (0.5 + 0.6 * random()) + 0.25;
    if (random() < look.bare || share < 0.25 && random() < 0.6) {
      // Only the dead stick is left.
      const way = [Math.cos(angle), 0.02 - 0.25 * random(), Math.sin(angle)];
      limbs.push({ points: growLimb(random, root.place, way, long * 0.62, 0.028, 0.008, { kink: 0.16, curl: -0.03, taper: 1 }, 3), level: 2 });
      continue;
    }
    sprays.push({ place: root.place.slice(0, 3), angle, long: long * 1.12, droop: 0.4 + 0.6 * random(), wide: long * (0.55 + 0.35 * random()) });
  }
  return { limbs, sprays, twigs: [] };
}

// The kinds of trees, in the order of the atlas: height and width of the pictures.
const KINDS = [
  { grow: growArmed, look: { trunk: 4.4, thick: 0.95, arm: 0.34, arms: 6, long: 9, branches: 4, spray: 1.15 }, tall: 14.5, wide: 14 },
  { grow: growTangled, look: { thick: 0.2, arms: 7, long: 6, branches: 2, spray: 1.1 }, tall: 5.6, wide: 9 },
  { grow: growBroken, look: { trunk: 11.5, thick: 0.86, arms: 2, long: 3.6, branches: 6, spray: 1.0 }, tall: 14.5, wide: 8.4 },
  { grow: growCrooked, look: { trunk: 15.5, thick: 0.56, arms: 2, long: 6.4, branches: 4, spray: 1.0 }, tall: 16, wide: 12 },
  { grow: growLeaning, look: { trunk: 6, thick: 0.72, arms: 6, long: 6.4, branches: 4, spray: 1.15 }, tall: 12, wide: 16 },
  { grow: growArmed, look: { trunk: 7, thick: 0.7, arm: 0.42, arms: 4, long: 8, branches: 4, spray: 1.15 }, tall: 16, wide: 13 },
  { grow: growPole, look: { trunk: 14, thick: 0.2, branches: 6 }, tall: 14.4, wide: 3.6 },
  { grow: growHooked, look: { trunk: 2.6, thick: 0.74, arms: 3, long: 13.5, branches: 4, spray: 1.1 }, tall: 16, wide: 11 },
  { grow: growSpruce, look: { trunk: 17, thick: 0.27, long: 3, branches: 84, bare: 0.12 }, tall: 17.4, wide: 7.4 },
  { grow: growSpruce, look: { trunk: 14, thick: 0.22, long: 2.1, branches: 62, bare: 0.3 }, tall: 14.4, wide: 6 },
  { grow: growSnake, look: { trunk: 19, thick: 0.38, branches: 11, hook: 1.25 }, tall: 18.6, wide: 7 },
  { grow: growSnake, look: { trunk: 17, thick: 0.42, branches: 9, hook: 1.6 }, tall: 17, wide: 8 },
];
export const ATLAS_GRID = [2, 6];
const SPRUCES = 8;
const SNAKES = 10;

// Whether a kind is one of the two spruces.
function isSpruce(kind) {
  return kind >= SPRUCES && kind < SNAKES;
}

// Grows one tree of each kind.
export function growKinds() {
  return KINDS.map((kind, index) => {
    const tree = kind.grow(seededRandom(7100 + index * 17), kind.look);
    return Object.assign(tree, { tall: kind.tall, wide: kind.wide, thick: kind.look.thick });
  });
}

/* ------------------------------------------------------------------ */
/* Skin                                                                 */
/* ------------------------------------------------------------------ */

// A basket for corners and faces of solid things (see SOLID_VERTEX in the look file).
export function makeBasket() {
  const basket = { positions: [], normals: [], places: [], marks: [], paints: [], indices: [] };
  basket.count = function count() {
    return basket.positions.length / 3;
  };
  // Adds a corner; returns its number.
  basket.add = function add(place, normal, uv, mark, paint) {
    basket.positions.push(place[0], place[1], place[2]);
    basket.normals.push(normal[0], normal[1], normal[2]);
    basket.places.push(uv[0], uv[1]);
    basket.marks.push(mark[0], mark[1], mark[2], mark[3]);
    basket.paints.push(paint[0], paint[1], paint[2]);
    return basket.count() - 1;
  };
  // Makes the geometry. The basket is empty after it.
  basket.finish = function finish(THREE) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(basket.positions), 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(basket.normals), 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(basket.places), 2));
    geometry.setAttribute("mark", new THREE.BufferAttribute(new Uint8Array(basket.marks.map((value) => { return Math.max(0, Math.min(255, Math.round(value))); })), 4));
    geometry.setAttribute("paint", new THREE.BufferAttribute(new Float32Array(basket.paints), 3));
    geometry.setIndex(basket.indices);
    for (const list of ["positions", "normals", "places", "marks", "paints", "indices"]) {
      basket[list] = [];
    }
    return geometry;
  };
  return basket;
}

// Dead bark: nearly black, a little blue.
const BARK = [0.056, 0.070, 0.076];
const TWIG = [0.036, 0.046, 0.052];

// Lays bark round one limb. `sides` corners round, `every` which of its points to use.
export function wrapLimb(basket, limb, sides, every, moss, seed, scale = 1, paint = BARK) {
  const points = limb.points.filter((point, index) => { return index % every === 0 || index === limb.points.length - 1; });
  let across = [1, 0, 0];
  let run = seed * 3.7;
  // How often the bark goes round it: the same all along, or the furrows would shear.
  const wrap = Math.max(0.5, Math.round(points[Math.floor(points.length / 3)][3] * 6.3 * 2) / 2);
  let base = 0;
  if (limb.base !== undefined) {
    base = limb.base;
  }
  // Bark is 1 for the material, hollow wood 6: only that can be seen from inside.
  let kind = 1;
  if (limb.isHollow === true) {
    kind = 6;
  }
  let formerRow = -1;
  for (let index = 0; index < points.length; index += 1) {
    const here = points[index];
    const before = points[Math.max(0, index - 1)];
    const after = points[Math.min(points.length - 1, index + 1)];
    let way = [after[0] - before[0], after[1] - before[1], after[2] - before[2]];
    const size = Math.max(0.0001, Math.hypot(way[0], way[1], way[2]));
    way = way.map((part) => { return part / size; });
    // A side that stands square to the limb, carried on from ring to ring.
    const leaning = across[0] * way[0] + across[1] * way[1] + across[2] * way[2];
    across = across.map((part, side) => { return part - way[side] * leaning; });
    const long = Math.hypot(across[0], across[1], across[2]);
    if (long < 0.05) {
      across = [0, way[2], -way[1]];
    } else {
      across = across.map((part) => { return part / long; });
    }
    const beside = [way[1] * across[2] - way[2] * across[1], way[2] * across[0] - way[0] * across[2], way[0] * across[1] - way[1] * across[0]];
    if (index > 0) {
      run += Math.hypot(here[0] - before[0], here[1] - before[1], here[2] - before[2]);
    }
    const share = index / (points.length - 1);
    const row = basket.count();
    for (let step = 0; step <= sides; step += 1) {
      const angle = (step / sides) * Math.PI * 2;
      let radius = here[3];
      if (limb.isTrunk === true && sides > 4) {
        // Its foot spreads into roots, and the trunk is ribbed.
        const foot = Math.max(0, Math.min(1, 1 - (here[1] - base) / (here[3] * 2.6)));
        radius *= 1 + foot * foot * (0.12 + 0.95 * Math.pow(Math.max(0, Math.sin(angle * 2.5 + seed + 0.8 * Math.sin(angle + seed))), 2));
        radius *= 1 + 0.13 * Math.sin(angle * 3 + here[1] * 0.8 + seed) + 0.05 * Math.sin(angle * 5 - here[1] * 1.7);
      }
      const out = [0, 1, 2].map((side) => { return across[side] * Math.cos(angle) + beside[side] * Math.sin(angle); });
      const place = [0, 1, 2].map((side) => { return (here[side] + out[side] * radius) * scale; });
      let sway = 0;
      if (limb.level > 0) {
        sway = Math.min(255, 26 + limb.level * 40 + share * 90);
      }
      // Dark where it is rooted in something thicker.
      const open = 255 * Math.min(1, 0.55 + 0.45 * Math.min(1, share * 3 + here[1] * 0.12));
      basket.add(place, out, [(step / sides) * wrap, run], [kind, moss * 255, open, sway], paint);
    }
    if (formerRow >= 0) {
      for (let step = 0; step < sides; step += 1) {
        const low = formerRow + step;
        const high = row + step;
        basket.indices.push(low, low + 1, high, high, low + 1, high + 1);
      }
    }
    formerRow = row;
  }
}

// Makes a tree's wood. `detail`: sides for trunk, limbs, branches and twigs (0 leaves
// those out), and how many of the points are used.
export function skinTree(basket, tree, detail, moss, seed) {
  tree.limbs.forEach((limb, index) => {
    const sides = detail.sides[Math.min(3, limb.level)];
    if (sides === 0) {
      return;
    }
    let every = detail.every;
    if (limb.level === 0) {
      every = 1;
    }
    let mossy = moss;
    if (limb.level > 0) {
      mossy *= 0.6;
    }
    wrapLimb(basket, limb, sides, every, mossy, seed + index * 0.73);
  });
}

// Makes the sprays of fine twigs: each a card that grows on from its branch, and a second
// one across it if `isFine`.
export function skinTwigs(basket, tree, isFine) {
  tree.twigs.forEach((twig, index) => {
    const way = twig.way;
    const flat = Math.max(0.001, Math.hypot(way[0], way[2]));
    const level = [-way[2] / flat, 0, way[0] / flat];
    const other = [way[1] * level[2], way[2] * level[0] - way[0] * level[2], -way[1] * level[0]];
    let turns = [index * 1.9];
    if (isFine) {
      turns = [index * 1.9, index * 1.9 + 1.57];
    }
    for (const turn of turns) {
      const across = [0, 1, 2].map((side) => { return level[side] * Math.cos(turn) + other[side] * Math.sin(turn); });
      const corners = [];
      for (const up of [0, 1]) {
        for (const side of [-0.5, 0.5]) {
          const spot = [0, 1, 2].map((axis) => { return twig.place[axis] + way[axis] * (up * 1.03 - 0.03) * twig.long + across[axis] * side * twig.long * 0.9; });
          corners.push(basket.add(spot, [way[0] * 0.3, 0.9, way[2] * 0.3], [TWIG_FIELD[0] + (side + 0.5) * TWIG_FIELD[2], TWIG_FIELD[1] + (1 - up) * TWIG_FIELD[3]], [5, 0, 255, 130 + 60 * up], TWIG));
        }
      }
      basket.indices.push(corners[0], corners[1], corners[2], corners[2], corners[1], corners[3]);
    }
  });
}

// Makes the needles of a spruce: each branch one hanging card and, close up, a flat one.
export function skinSprays(basket, tree, isFine) {
  const paint = [0.026, 0.042, 0.044];
  tree.sprays.forEach((spray, index) => {
    const outX = Math.cos(spray.angle);
    const outZ = Math.sin(spray.angle);
    const cards = [[0, 1]];
    if (isFine) {
      cards.push([1, 0.45]);
    }
    for (const [flat, tall] of cards) {
      const corners = [];
      for (const along of [0, 0.5, 1]) {
        const reach = along * spray.long;
        const sink = -spray.droop * along * along * spray.long * 0.8;
        for (const side of [0, 1]) {
          // From just over the stem down to where its shoots hang.
          const hang = (0.32 - side) * spray.wide * tall;
          const lie = (side - 0.32) * spray.wide * 1.2 * flat;
          corners.push(basket.add([spray.place[0] + outX * reach - outZ * lie, spray.place[1] + sink + hang * (1 - flat), spray.place[2] + outZ * reach + outX * lie], [outX * 0.35, 0.8, outZ * 0.35], [0.01 + along * 0.88, 0.005 + side * 0.49], [5, 0, 255, 60 + 110 * along], paint.map((part) => { return part * (0.8 + 0.4 * ((index * 7) % 10) / 10); })));
        }
      }
      basket.indices.push(corners[0], corners[1], corners[2], corners[2], corners[1], corners[3], corners[2], corners[3], corners[4], corners[4], corners[3], corners[5]);
    }
  });
}

/* ------------------------------------------------------------------ */
/* The atlas                                                            */
/* ------------------------------------------------------------------ */

// Draws a tree as it is seen from one side (`turn`), with twigs from the sheet `sprays`, its foot in the middle of the
// lower edge of a field of the atlas.
function drawTree(pen, sprays, tree, turn, left, top, wide, tall, random) {
  const scale = tall / tree.tall;
  const acrossX = Math.cos(turn);
  const acrossZ = -Math.sin(turn);
  // Where a point of the tree is on the canvas.
  function onSheet(point) {
    return [left + wide / 2 + (point[0] * acrossX + point[2] * acrossZ) * (wide / tree.wide), top + tall - point[1] * scale];
  }
  pen.save();
  pen.beginPath();
  pen.rect(left + 1, top + 1, wide - 2, tall - 1);
  pen.clip();
  pen.lineCap = "round";
  // The sprays of twigs, off their own sheet.
  pen.globalCompositeOperation = "lighten";
  for (const twig of tree.twigs) {
    const [placeX, placeY] = onSheet(twig.place);
    const [tipX, tipY] = onSheet([0, 1, 2].map((side) => { return twig.place[side] + twig.way[side] * twig.long; }));
    const long = Math.max(twig.long * scale * 0.5, Math.hypot(tipX - placeX, tipY - placeY));
    const broad = twig.long * scale * 0.9;
    pen.save();
    pen.translate(placeX, placeY);
    pen.rotate(Math.atan2(tipY - placeY, tipX - placeX) + Math.PI / 2);
    // Drawn small its threads would fade: twice, a little aside, they hold.
    for (const [asideX, asideY] of [[0, 0], [0.7, 0.3]]) {
      pen.drawImage(sprays, TWIG_FIELD[0] * sprays.width, TWIG_FIELD[1] * sprays.height, TWIG_FIELD[2] * sprays.width, TWIG_FIELD[3] * sprays.height, asideX - broad / 2, asideY - long, broad, long);
    }
    pen.restore();
  }
  pen.globalCompositeOperation = "source-over";
  // Thin things first, so that the thick ones cover their roots.
  const sorted = tree.limbs.slice().sort((one, other) => { return other.level - one.level; });
  for (const limb of sorted) {
    let tone = 0.24 + 0.3 * random();
    for (let index = 1; index < limb.points.length; index += 1) {
      const from = limb.points[index - 1];
      const to = limb.points[index];
      const [fromX, fromY] = onSheet(from);
      const [toX, toY] = onSheet(to);
      let thick = (from[3] + to[3]) * scale;
      if (limb.isTrunk === true && index === 1) {
        thick *= 1.5;
      }
      tone += (random() - 0.5) * 0.1;
      pen.strokeStyle = inkFor(tone);
      pen.lineWidth = Math.max(1.15, thick);
      pen.beginPath();
      pen.moveTo(fromX, fromY);
      pen.lineTo(toX, toY);
      pen.stroke();
      // A light rib on thick wood.
      if (thick > 5) {
        pen.strokeStyle = inkFor(tone + 0.28);
        pen.lineWidth = thick * 0.16;
        const aside = (random() - 0.5) * thick * 0.6;
        pen.beginPath();
        pen.moveTo(fromX + aside, fromY);
        pen.lineTo(toX + aside, toY);
        pen.stroke();
      }
    }
  }
  for (const spray of tree.sprays) {
    const shoots = Math.ceil(spray.long * 5) + 2;
    for (let shoot = 0; shoot < shoots; shoot += 1) {
      const along = (shoot + 0.5) / shoots;
      const reach = along * spray.long;
      const place = [spray.place[0] + Math.cos(spray.angle) * reach, spray.place[1] - spray.droop * along * along * spray.long * 0.8, spray.place[2] + Math.sin(spray.angle) * reach];
      const [placeX, placeY] = onSheet(place);
      const hang = spray.wide * scale * (0.5 + 0.5 * random()) * (1 - 0.65 * along);
      pen.strokeStyle = inkFor(0.2 + 0.5 * random());
      pen.lineWidth = Math.max(1.2, 0.12 * scale);
      pen.beginPath();
      pen.moveTo(placeX - 0.1 * scale, placeY - hang * 0.25);
      pen.lineTo(placeX + (random() - 0.5) * 0.24 * scale, placeY + hang * 0.62);
      pen.stroke();
      pen.beginPath();
      pen.moveTo(placeX - 0.16 * scale, placeY + hang * 0.3);
      pen.lineTo(placeX, placeY);
      pen.lineTo(placeX + 0.16 * scale, placeY + hang * 0.3);
      pen.stroke();
    }
  }
  pen.restore();
}

// Paints all kinds from four sides each; `tall` is one picture's height in dots.
export async function paintAtlas(THREE, sprays, kinds, tall, breathe) {
  const wide = tall / 2;
  const canvas = document.createElement("canvas");
  canvas.width = wide * 4 * ATLAS_GRID[0];
  canvas.height = tall * ATLAS_GRID[1];
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#000000";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  for (let kind = 0; kind < kinds.length; kind += 1) {
    for (let side = 0; side < 4; side += 1) {
      const column = side + 4 * (kind % ATLAS_GRID[0]);
      drawTree(pen, sprays, kinds[kind], side * Math.PI / 4, column * wide, Math.floor(kind / ATLAS_GRID[0]) * tall, wide, tall, seededRandom(300 + kind));
      await breathe();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.anisotropy = 4;
  return texture;
}

/* ------------------------------------------------------------------ */
/* Where they stand                                                     */
/* ------------------------------------------------------------------ */

// Which kind grows at a place.
function kindAt(random, pointX, pointZ) {
  let spruce = 0.1 * smoothStep(40, 16, pointZ) + 0.8 * smoothStep(26, 40, pointX) * smoothStep(48, 20, pointZ);
  spruce = Math.max(spruce, 0.6 * smoothStep(-78, -120, pointZ));
  spruce = Math.max(spruce, 0.9 * smoothStep(-2, 12, pointX) * smoothStep(-36, -46, pointZ));
  spruce = Math.max(spruce, 0.45 * smoothStep(-26, -40, pointX) * smoothStep(24, 4, pointZ));
  spruce *= 0.62 + fractalNoise(pointX * 0.05 + 11, pointZ * 0.05, 653, 2);
  if (random() < spruce) {
    return SPRUCES + Math.floor(random() * 2);
  }
  if (random() < 0.24) {
    return SNAKES + Math.floor(random() * 2);
  }
  // The low tangles like the wet, the bare poles stand in rows.
  const isLow = marshAway(pointX, pointZ) < 9;
  const shares = [0.09, 0.10 + 0.12 * Number(isLow), 0.13, 0.17, 0.12, 0.09, 0.12, 0.16];
  let roll = random() * shares.reduce((sum, share) => { return sum + share; }, 0);
  for (let kind = 0; kind < shares.length; kind += 1) {
    roll -= shares[kind];
    if (roll <= 0) {
      return kind;
    }
  }
  return 7;
}

// Sows the wood: rows of { x, y, z, scale, turn, kind }. `gap` is how far apart they are.
export async function sowWood(random, gap, heightAt, isFree, breathe) {
  const rows = [];
  for (let cellZ = -196; cellZ < 116; cellZ += gap) {
    for (let cellX = -126; cellX < 126; cellX += gap) {
      const pointX = cellX + random() * gap * 0.94;
      const pointZ = cellZ + random() * gap * 0.94;
      const thick = woodShare(pointX, pointZ);
      const clumps = 0.4 + 1.1 * fractalNoise(pointX * 0.06 + 3, pointZ * 0.06, 659, 2);
      // It thins out raggedly toward the hills, so that no edge shows from above.
      const rim = Math.max(Math.abs(pointX) / 126, Math.abs(pointZ + 40) / 156) + (fractalNoise(pointX * 0.03 + 60, pointZ * 0.03, 661, 2) - 0.5) * 0.6;
      const thinned = 1 - 0.72 * smoothStep(0.62, 1, rim);
      const kind = kindAt(random, pointX, pointZ);
      let scale = 0.78 + 0.62 * random();
      // A few stand in the shallows, dead and thin.
      const away = marshAway(pointX, pointZ);
      const isWading = away < 0.5 && away > -7 && (pointX < -27 || pointZ < -44) && random() < 0.075;
      if (!isWading && random() > thick * clumps * 1.15 * thinned) {
        continue;
      }
      if (!isFree(pointX, pointZ)) {
        continue;
      }
      // The wood behind the shard and up the slope is old and very tall.
      let stretch = 0.84 + 0.36 * random();
      if (isSpruce(kind)) {
        stretch *= 1.3;
        scale *= 1 + 0.3 * smoothStep(2, 12, pointX) * smoothStep(-6, -30, pointZ);
      } else if (kind >= SNAKES) {
        scale *= 1.1;
      }
      if (thick < 0.6) {
        scale *= 0.7 + 0.5 * thick;
      }
      rows.push({ x: pointX, y: heightAt(pointX, pointZ) - 0.12, z: pointZ, scale, stretch, turn: random() * Math.PI * 2, kind });
    }
    await breathe();
  }
  return rows;
}

/* ------------------------------------------------------------------ */
/* Near and far                                                         */
/* ------------------------------------------------------------------ */

const CELL = 12;

// How much taller than its kind a thing is drawn.
function stretchOf(row) {
  if (row.stretch === undefined) {
    return 1;
  }
  return row.stretch;
}

// Things that are drawn only round the eye: `rows` of { x, y, z, scale, turn, kind },
// and for every kind a list of levels { geometry, material, from, to }, the shares of the
// reach within which that level is drawn. `most` is how many of one level can be shown.
// `thickness`: how thick the foot of each kind is. While the eye is inside of one, that one
// is not drawn.
export function makeNearField(THREE, { group, rows, kinds, most, name, thickness = [] }) {
  const cells = new Map();
  const matrices = new Float32Array(rows.length * 16);
  const matrix = new THREE.Matrix4();
  const spot = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const upright = new THREE.Vector3(0, 1, 0);
  rows.forEach((row, index) => {
    turn.setFromAxisAngle(upright, row.turn);
    matrix.compose(spot.set(row.x, row.y, row.z), turn, scale.set(row.scale, row.scale * stretchOf(row), row.scale));
    matrix.toArray(matrices, index * 16);
    const key = Math.floor(row.x / CELL) * 1000 + Math.floor(row.z / CELL);
    if (!cells.has(key)) {
      cells.set(key, []);
    }
    cells.get(key).push(index);
  });
  const meshes = kinds.map((levels, kind) => {
    return levels.map((level, step) => {
      const mesh = new THREE.InstancedMesh(level.geometry, level.material, most);
      mesh.name = name + "-" + kind + "-" + step;
      mesh.count = 0;
      mesh.visible = false;
      mesh.frustumCulled = false;
      group.add(mesh);
      return mesh;
    });
  });
  // Chooses what is drawn round an eye at (eyeX, eyeY, eyeZ) that looks along (wayX, wayZ); `narrowest` is the
  // cosine of how far to the side it sees, -1 for all round.
  function choose(eyeX, eyeY, eyeZ, wayX, wayZ, narrowest, reach) {
    for (const levels of meshes) {
      for (const mesh of levels) {
        mesh.count = 0;
      }
    }
    const from = [Math.floor((eyeX - reach) / CELL), Math.floor((eyeZ - reach) / CELL)];
    const to = [Math.floor((eyeX + reach) / CELL), Math.floor((eyeZ + reach) / CELL)];
    for (let cellX = from[0]; cellX <= to[0]; cellX += 1) {
      for (let cellZ = from[1]; cellZ <= to[1]; cellZ += 1) {
        const list = cells.get(cellX * 1000 + cellZ);
        if (list === undefined) {
          continue;
        }
        for (const index of list) {
          const row = rows[index];
          const offX = row.x - eyeX;
          const offZ = row.z - eyeZ;
          const away = Math.hypot(offX, offZ);
          // What stands close may still reach into the picture from the side.
          if (away > reach || (away > 11 && offX * wayX + offZ * wayZ < narrowest * away)) {
            continue;
          }
          if (thickness[row.kind] !== undefined && away < thickness[row.kind] * row.scale && eyeY < row.y + 4.5) {
            continue;
          }
          const share = away / reach;
          kinds[row.kind].forEach((level, step) => {
            const mesh = meshes[row.kind][step];
            if (share < level.from || share >= level.to || mesh.count >= most) {
              return;
            }
            mesh.instanceMatrix.array.set(matrices.subarray(index * 16, index * 16 + 16), mesh.count * 16);
            mesh.count += 1;
          });
        }
      }
    }
    for (const levels of meshes) {
      for (const mesh of levels) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }
  return { choose, meshes };
}

// The far trees: one mesh of cards. `rows` as above; `isAlways` for those that have no
// near tree and are cards from any distance.
export function makeFarTrees(THREE, rows, kinds, material) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 2, 1, 3]);
  const roots = new Float32Array(rows.length * 4);
  const looks = new Float32Array(rows.length * 4);
  rows.forEach((row, index) => {
    const kind = kinds[row.kind];
    roots.set([row.x, row.y, row.z, kind.tall * row.scale * stretchOf(row)], index * 4);
    let number = row.kind;
    if (row.isAlways === true) {
      number += 90;
    }
    looks.set([number, row.turn, kind.wide / kind.tall / stretchOf(row), 0.7 + 0.6 * ((index * 37) % 100) / 100], index * 4);
  });
  geometry.setAttribute("root", new THREE.InstancedBufferAttribute(roots, 4));
  geometry.setAttribute("look", new THREE.InstancedBufferAttribute(looks, 4));
  geometry.instanceCount = rows.length;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

