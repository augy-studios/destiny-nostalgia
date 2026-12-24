// Fishing: the kneeling statue beside the pool of the Boundless Horizon (see
// ponds/boundless-horizon.js): a Vex figure on its knees, its bowed head hidden
// between its arms and its long fingers held up over it, on three worn round steps.
//
// The figure is described as swelling limbs that flow into each other, and one skin is
// laid over all of them, so it looks carved out of one stone. Cracks, cut seams, moss,
// and the shade in its hollows are worked out for every point of the skin.

import { countFor } from "../scene-parts.js";
import { noiseAt } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";

// Where the statue kneels, and how high its round plinth is.
export const STATUE = { x: 8.3, z: -10.9, plinthTop: 0.95 };
// How far it is turned: it faces the pool.
const TURN = -2.78;

// Its limbs, facing along x, in metres over the plinth: [from x, y, z, how thick there,
// to x, y, z, how thick there, how softly it flows into the rest]. The ones off the middle
// stand on both sides.
const LIMBS = [
  // Hips, the broad belt, the narrow waist.
  [-0.12, 1.34, 0.18, 0.21, -0.12, 1.34, -0.18, 0.21, 0.06], [-0.06, 1.66, 0.13, 0.17, -0.06, 1.66, -0.13, 0.17, 0.012], [-0.05, 1.74, 0, 0.19, 0, 2.04, 0, 0.2, 0.02],
  // Chest with the edge of its ribs, and the bent back.
  [0, 2.36, 0.3, 0.28, 0, 2.36, -0.3, 0.28, 0.08], [0.1, 2.14, 0.2, 0.14, 0.1, 2.14, -0.2, 0.14, 0.02], [-0.24, 2.3, 0, 0.3, -0.16, 2.84, 0, 0.29, 0.06], [-0.1, 2.92, 0.1, 0.2, 0.1, 3.1, 0.04, 0.15, 0.02],
  // The great bowed head, with its crest and the long point that hangs down before the chest.
  [0.44, 2.76, 0, 0.31, 0.56, 2.56, 0, 0.27, 0.02], [0.6, 2.52, 0, 0.2, 0.74, 2.1, 0, 0.045, 0.03], [0.16, 2.98, -0.1, 0.17, 0.5, 2.94, 0, 0.17, 0.015],
  // The mass of folded cloth and stone between the shins.
  [-0.62, 0.2, 0, 0.3, 0.16, 0.4, 0, 0.34, 0.06], [0.06, 0.5, 0, 0.33, -0.06, 1.24, 0, 0.24, 0.04], [0.2, 0.9, 0.16, 0.14, 0.34, 0.3, 0.12, 0.2, 0.02], [0.22, 0.96, -0.12, 0.12, 0.3, 0.36, -0.16, 0.2, 0.02],
];
const PAIRED_LIMBS = [
  // Thighs: long arches that spring from the hips and come down in a point at the knees.
  [-0.1, 1.4, 0.32, 0.2, 0.24, 1.3, 0.46, 0.28, 0.04], [0.24, 1.3, 0.46, 0.28, 0.6, 0.82, 0.56, 0.24, 0.12], [0.6, 0.82, 0.56, 0.24, 0.74, 0.16, 0.52, 0.13, 0.1],
  // Under them the round calves, thin shins with a rod along them, and the blocky feet.
  [0.34, 0.4, 0.42, 0.28, 0.1, 0.42, 0.44, 0.27, 0.02], [0.1, 0.32, 0.44, 0.15, -0.72, 0.27, 0.5, 0.11, 0.05], [0.04, 0.58, 0.42, 0.06, -0.76, 0.44, 0.5, 0.05, 0.015], [-0.78, 0.36, 0.5, 0.18, -1.06, 0.26, 0.54, 0.16, 0.015], [-0.6, 0.1, 0.56, 0.11, -1.26, 0.08, 0.58, 0.09, 0.015],
  [0.56, 0.1, 0.34, 0.12, -0.3, 0.12, 0.36, 0.13, 0.015],
  // The great shoulders, with a plate that hangs over each arm.
  [-0.16, 2.66, 0.46, 0.24, -0.06, 2.48, 0.84, 0.31, 0.03], [-0.1, 2.44, 0.94, 0.27, -0.06, 2.0, 1.02, 0.09, 0.03],
  // Plates over the hips, and the short broad ones that hang from the belt in front.
  [0.06, 1.62, 0.09, 0.13, 0.13, 1.38, 0.11, 0.11, 0.012], [-0.18, 1.6, 0.26, 0.12, -0.2, 1.22, 0.42, 0.13, 0.015],
  // Upper arms, elbows held out, forearms with their broad sleeves, and palms.
  [0, 2.36, 0.84, 0.21, 0.5, 2.42, 0.92, 0.19, 0.02], [0.5, 2.46, 0.92, 0.2, 0.5, 2.68, 0.82, 0.235, 0.05],
  [0.5, 2.68, 0.82, 0.235, 0.28, 3.12, 0.42, 0.14, 0.02], [0.3, 3.08, 0.44, 0.12, 0.18, 3.28, 0.25, 0.08, 0.015], [0.2, 3.22, 0.24, 0.085, 0.14, 3.42, 0.2, 0.105, 0.03],
];
// The fingers of one hand: [how far along x it starts, how long, how it leans along x,
// how it leans out].
const FINGERS = [[0.09, 0.5, 0.16, 0.12], [0.03, 0.64, 0.04, 0.03], [-0.04, 0.6, -0.08, 0.05], [-0.1, 0.46, -0.22, 0.14], [0.1, 0.3, 0.5, -0.06]];

// All limbs with both sides, and what the skin needs to know of each.
function listLimbs() {
  const limbs = LIMBS.slice();
  for (const limb of PAIRED_LIMBS) {
    limbs.push(limb);
    // The left side is a little out of step with the right one.
    limbs.push([limb[0] - 0.03, limb[1] + 0.02, -limb[2], limb[3], limb[4] - 0.05, limb[5] + 0.01, -limb[6] * 0.98, limb[7], limb[8]]);
  }
  return limbs.map((limb) => {
    const way = [limb[4] - limb[0], limb[5] - limb[1], limb[6] - limb[2]];
    return { limb, way, square: way[0] * way[0] + way[1] * way[1] + way[2] * way[2] };
  });
}

// How close a place is to the seam between two limbs, in metres: the carved lines run
// where one plate of the figure meets the next.
function seamAt(limbs, x, y, z) {
  let nearest = 9;
  let second = 9;
  for (const part of limbs) {
    const { limb, way, square } = part;
    const share = Math.min(1, Math.max(0, ((x - limb[0]) * way[0] + (y - limb[1]) * way[1] + (z - limb[2]) * way[2]) / square));
    const far = Math.hypot(x - limb[0] - way[0] * share, y - limb[1] - way[1] * share, z - limb[2] - way[2] * share) - limb[3] - (limb[7] - limb[3]) * share;
    if (far < nearest) {
      second = nearest;
      nearest = far;
    } else if (far < second) {
      second = far;
    }
  }
  return second - nearest;
}

// How far a place is outside the figure (under 0 inside it), in metres.
function figureAt(limbs, x, y, z) {
  let far = 9;
  for (const part of limbs) {
    const { limb, way, square } = part;
    const left = x - limb[0];
    const up = y - limb[1];
    const out = z - limb[2];
    let share = (left * way[0] + up * way[1] + out * way[2]) / square;
    if (share < 0) {
      share = 0;
    } else if (share > 1) {
      share = 1;
    }
    const awayX = left - way[0] * share;
    const awayY = up - way[1] * share;
    const awayZ = out - way[2] * share;
    // A limb swells a little in its middle.
    const thick = limb[3] + (limb[7] - limb[3]) * share + 0.1 * share * (1 - share) * limb[3];
    const own = Math.sqrt(awayX * awayX + awayY * awayY + awayZ * awayZ) - thick;
    // Where two parts meet they flow together.
    const near = Math.max(0, limb[8] - Math.abs(own - far)) / limb[8];
    far = Math.min(far, own) - near * near * limb[8] * 0.25;
  }
  return far;
}

// Lays a skin over the figure: a grid of cells `cell` metres wide, with one point in
// every cell the skin runs through. Returns a geometry with normals.
function skinGeometry(THREE, limbs, cell) {
  const from = [-1.5, -0.12, -1.3];
  const counts = [Math.ceil(2.75 / cell), Math.ceil(3.75 / cell), Math.ceil(2.6 / cell)];
  const wide = counts[0] + 1;
  const layer = wide * (counts[1] + 1);
  const values = new Float32Array(layer * (counts[2] + 1));
  for (let deep = 0; deep <= counts[2]; deep += 1) {
    for (let high = 0; high <= counts[1]; high += 1) {
      for (let across = 0; across <= counts[0]; across += 1) {
        const spot = deep * layer + high * wide + across;
        values[spot] = figureAt(limbs, from[0] + across * cell, from[1] + high * cell, from[2] + deep * cell);
        // Far from the skin the next places can't be in it either.
        let clear = Math.floor(Math.abs(values[spot]) / cell) - 2;
        while (clear > 0 && across < counts[0]) {
          across += 1;
          clear -= 1;
          values[deep * layer + high * wide + across] = values[spot];
        }
      }
    }
  }
  const points = new Int32Array(values.length).fill(-1);
  const positions = [];
  const indices = [];
  const steps = [1, wide, layer];
  for (let deep = 0; deep < counts[2]; deep += 1) {
    for (let high = 0; high < counts[1]; high += 1) {
      for (let across = 0; across < counts[0]; across += 1) {
        const spot = deep * layer + high * wide + across;
        const middle = [0, 0, 0];
        let crossings = 0;
        // The skin's place in a cell: the middle of where it cuts the cell's edges.
        for (let axis = 0; axis < 3; axis += 1) {
          const second = (axis + 1) % 3;
          const third = (axis + 2) % 3;
          for (let corner = 0; corner < 4; corner += 1) {
            const offset = [0, 0, 0];
            offset[second] = corner % 2;
            offset[third] = Math.floor(corner / 2);
            const start = spot + offset[0] * steps[0] + offset[1] * steps[1] + offset[2] * steps[2];
            const first = values[start];
            const last = values[start + steps[axis]];
            if ((first < 0) !== (last < 0)) {
              offset[axis] = first / (first - last);
              for (let part = 0; part < 3; part += 1) {
                middle[part] += offset[part];
              }
              crossings += 1;
            }
          }
        }
        if (crossings > 0) {
          points[spot] = positions.length / 3;
          positions.push(from[0] + (across + middle[0] / crossings) * cell, from[1] + (high + middle[1] / crossings) * cell, from[2] + (deep + middle[2] / crossings) * cell);
        }
      }
    }
  }
  // Two triangles over every edge of the grid that the skin cuts.
  for (let spot = 0; spot < values.length; spot += 1) {
    if (points[spot] < 0) {
      continue;
    }
    for (let axis = 0; axis < 3; axis += 1) {
      const isInside = values[spot] < 0;
      const next = spot + steps[axis];
      if (next >= values.length || (values[next] < 0) === isInside) {
        continue;
      }
      const second = steps[(axis + 1) % 3];
      const third = steps[(axis + 2) % 3];
      const corners = [spot, spot - second, spot - second - third, spot - third].map((place) => {
        if (place < 0) {
          return -1;
        }
        return points[place];
      });
      if (Math.min(...corners) < 0) {
        continue;
      }
      if (isInside) {
        indices.push(corners[0], corners[1], corners[2], corners[0], corners[2], corners[3]);
      } else {
        indices.push(corners[0], corners[2], corners[1], corners[0], corners[3], corners[2]);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// One long finger, thin at its end and bent at its two joints.
function fingerGeometry(THREE, finger, hand) {
  const [start, long, lean, out] = finger;
  const geometry = new THREE.CylinderGeometry(0.018, 0.056, long, 7, 7);
  const position = geometry.getAttribute("position");
  for (let index = 0; index < position.count; index += 1) {
    const share = position.getY(index) / long + 0.5;
    const knuckle = 1 + 0.26 * Math.exp(-Math.pow((share - 0.42) * 12, 2)) + 0.22 * Math.exp(-Math.pow((share - 0.74) * 14, 2));
    const bend = share * share * 0.6 + share * 0.5;
    position.setXYZ(index, 0.14 + start + position.getX(index) * knuckle + lean * bend * long, 3.41 + share * long * (1 - 0.2 * Math.abs(lean)), hand * (0.2 + position.getZ(index) * knuckle * hand + out * bend * long + 0.05 * Math.sin(share * 3.1)));
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Colours a part of the statue, still facing along x, or another old stone: sun and shade, hollows, seams cut
// into the stone, stains running down it, and moss on what faces up. Lays its texture
// by place. `openAt(x, y, z, normal)` gives how open to the sky a point is, 0 to 1.
export function weatherStone(THREE, geometry, tile, sun, openAt) {
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const colours = new Float32Array(position.count * 3);
  const places = new Float32Array(position.count * 2);
  const stone = new THREE.Color("#8d9a7c");
  const dirt = new THREE.Color("#2c3524");
  const moss = new THREE.Color("#5c7628");
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const y = position.getY(index);
    const z = position.getZ(index);
    const facing = [normal.getX(index), normal.getY(index), normal.getZ(index)];
    const toSun = facing[0] * sun[0] + facing[1] * sun[1] + facing[2] * sun[2];
    const open = openAt(x, y, z, facing);
    const grain = noiseAt(tile, x * 260 + z * 147, y * 250 + z * 91 - x * 60);
    const broad = noiseAt(tile, x * 61 + z * 46 + 40, y * 59);
    const run = noiseAt(tile, (x + z * 1.3) * 210 + 90, y * 17);
    // Old cuts follow the limbs like the plates of the machine it was carved after.
    const cut = Math.abs(noiseAt(tile, x * 26 + 12, y * 24 + z * 22 + 70) - 0.5);
    let light = (0.16 + 0.2 * Math.max(0, facing[1] * 0.5 + 0.5) + 0.86 * Math.max(0, toSun)) * open;
    light *= (0.84 + 0.36 * grain) * (1 - 0.42 * smoothStep(0.018, 0.004, cut));
    const dirty = Math.min(0.85, 0.26 * smoothStep(0.55, 0.8, run) + 0.45 * (1 - open) + 0.12 * smoothStep(0.55, 0.8, broad));
    const mossy = 0.92 * smoothStep(0.5, 0.78, facing[1] * 0.52 + broad * 0.72 + (grain - 0.5) * 0.5 + 0.12 * smoothStep(1, 0, y));
    let part = 0;
    for (const channel of ["r", "g", "b"]) {
      let colour = stone[channel] + (dirt[channel] - stone[channel]) * dirty;
      colour += (moss[channel] * (0.7 + 0.7 * grain) - colour) * mossy;
      colours[index * 3 + part] = colour * light * 1.75;
      part += 1;
    }
    places[index * 2] = (x + z * 0.83) / 2.4;
    places[index * 2 + 1] = (y + (x - z) * 0.21) / 2.4;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(places, 2));
  return geometry;
}

// Adds the statue and its steps to the pond's stones. `sunWay` is the way to the sun.
export function addStatue(THREE, context, tile, sunWay, stones) {
  const { quality } = context;
  // The sun's way as the figure sees it before it is turned.
  const sun = [sunWay[0] * Math.cos(TURN) - sunWay[2] * Math.sin(TURN), sunWay[1], sunWay[0] * Math.sin(TURN) + sunWay[2] * Math.cos(TURN)];
  const limbs = listLimbs();
  // How open a point of the figure is: less in its hollows and where a limb is before
  // the sun.
  function openAt(x, y, z, facing) {
    let open = 1;
    for (const reach of [0.07, 0.17, 0.34]) {
      open -= Math.max(0, reach - figureAt(limbs, x + facing[0] * reach, y + facing[1] * reach, z + facing[2] * reach)) / reach * 0.24;
    }
    // The seams between its plates are dark lines.
    open *= 0.5 + 0.5 * smoothStep(0.004, 0.035, seamAt(limbs, x, y, z));
    let sunny = 1;
    for (let reach = 0.1; reach < 1.3; reach *= 1.35) {
      sunny = Math.min(sunny, 0.3 + (figureAt(limbs, x + facing[0] * 0.05 + sun[0] * reach, y + facing[1] * 0.05 + sun[1] * reach, z + facing[2] * 0.05 + sun[2] * reach) * 3.4) / reach);
    }
    return Math.max(0.16, open) * Math.max(0.68, Math.min(1, sunny));
  }
  const parts = [skinGeometry(THREE, limbs, countFor(quality, 0.045, 0.068, 0.09))];
  for (const hand of [-1, 1]) {
    for (const finger of FINGERS) {
      parts.push(fingerGeometry(THREE, finger, hand));
    }
  }
  for (const part of parts) {
    weatherStone(THREE, part, tile, sun, openAt);
    part.rotateY(TURN);
    part.translate(STATUE.x, STATUE.plinthTop, STATUE.z);
    stones.push(part);
  }
  addSteps(THREE, context, tile, sunWay, stones);
}

// The three round steps it kneels on: worn edges with bites out of them.
function addSteps(THREE, context, tile, sunWay, stones) {
  const around = countFor(context.quality, 90, 60, 36);
  // Each step: how wide, its foot and its top.
  for (const step of [[2.35, -0.9, 0.3], [1.95, 0.24, 0.62], [1.58, 0.56, STATUE.plinthTop]]) {
    const positions = [];
    const indices = [];
    // Rings from the foot up over the worn edge to the middle: [share of the width, height].
    const rings = [[1.03, step[1]], [1.015, step[1] + (step[2] - step[1]) * 0.6], [1, step[2] - 0.055], [0.975, step[2] - 0.01], [0.9, step[2]], [0.62, step[2]], [0, step[2]]];
    for (let ring = 0; ring < rings.length; ring += 1) {
      for (let side = 0; side <= around; side += 1) {
        const turn = (side / around) * Math.PI * 2;
        const wrap = Math.cos(turn) * 34 + step[0] * 50;
        const wander = noiseAt(tile, wrap, Math.sin(turn) * 34 + 60);
        const bite = smoothStep(0.64, 0.8, noiseAt(tile, wrap * 2.3 + 30, Math.sin(turn) * 78));
        let reach = step[0] * rings[ring][0] * (0.985 + 0.03 * wander);
        let high = rings[ring][1];
        if (ring === 2 || ring === 3) {
          reach -= bite * 0.11;
          high -= bite * 0.07;
        } else if (ring === 4) {
          high -= 0.02 * wander;
        }
        positions.push(Math.sin(turn) * reach, high, Math.cos(turn) * reach);
        if (ring > 0 && side < around) {
          const spot = ring * (around + 1) + side;
          const under = spot - around - 1;
          indices.push(under, under + 1, spot + 1, under, spot + 1, spot);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    // The figure and the step above shade the middle, the ground the foot.
    weatherStone(THREE, geometry, tile, sunWay, (x, y, z) => {
      const reach = Math.hypot(x, z) / step[0];
      let open = 0.5 + 0.5 * smoothStep(step[1], step[2], y);
      if (y > step[2] - 0.04) {
        open = 0.35 + 0.65 * smoothStep(0.78, 0.94, reach);
      }
      return open;
    });
    geometry.translate(STATUE.x, 0, STATUE.z);
    stones.push(geometry);
  }
}
