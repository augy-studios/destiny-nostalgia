// Explore: the things in Dominion that are only light. The round beams, the red
// ribbons that hang in the dark, the lightning, the burning wisps round the
// Upended, the clouds over the worm and the embers.
import { CLOUDS, GIANT, UPPER } from "./upended-plan.js";
import { chanceAt } from "./upended-shape.js";

function geometryOf(THREE, parts, index) {
  const geometry = new THREE.BufferGeometry();
  for (const [name, values, size] of parts) {
    geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(values), size));
  }
  if (index !== null) {
    geometry.setIndex(index);
  }
  return geometry;
}

// The beams, each a list of [height, radius] with its brightness and colour.
export function makeBeams(THREE, sides) {
  const positions = [];
  const normals = [];
  const aims = [];
  const index = [];
  const { z } = GIANT;
  const beams = [
    // Out of the hull of the arena: a wide skirt that closes to a stem.
    { z, bright: 0.62, fire: 2, line: [[-9.4, 17], [-10.6, 12.6], [-12.8, 9.4], [-16, 7.4], [-21, 6.2], [-30, 5.6], [-45, 5.4]] },
    { z, bright: 0.4, fire: 2, line: [[-10.4, 11], [-12, 7.6], [-15, 5.6], [-20, 4.6], [-30, 4.1], [-45, 4]] },
    { z, bright: 0.3, fire: 1, line: [[-11, 4], [-45, 3.6]] },
    { z, bright: 0.95, fire: 1, line: [[-11.5, 2.1], [-30, 1.8], [-60, 1.8]] },
    // Through the Upended.
    { z, bright: 1.0, fire: 1, line: [[-44, 2.6], [GIANT.bottom, 2.9]] },
    // Down into the worm.
    { z, bright: 0.38, fire: 1, line: [[GIANT.bottom + 1, 11], [-190, 8.6], [CLOUDS + 2, 8]] },
    { z, bright: 0.95, fire: 1, line: [[GIANT.bottom + 1, 3.6], [CLOUDS - 6, 3.6]] },
    // The red shaft in the split block.
    { z: -66, bright: 0.30, fire: 0, line: [[UPPER.height + 0.1, 3.8], [60, 3.8], [150, 3.9]] },
    { z: -74, bright: 0.22, fire: 0, line: [[UPPER.height + 0.1, 3.2], [150, 3.2]] },
  ];
  for (const beam of beams) {
    beam.line.forEach(([y, radius], row) => {
      const [aboveY, aboveRadius] = beam.line[Math.max(0, row - 1)];
      const [underY, underRadius] = beam.line[Math.min(beam.line.length - 1, row + 1)];
      const slope = (underRadius - aboveRadius) / Math.max(0.01, aboveY - underY);
      const size = Math.hypot(1, slope);
      const from = positions.length / 3;
      for (let side = 0; side <= sides; side += 1) {
        const angle = (side / sides) * Math.PI * 2;
        positions.push(Math.sin(angle) * radius, y, beam.z + Math.cos(angle) * radius);
        normals.push(Math.sin(angle) / size, slope / size, Math.cos(angle) / size);
        aims.push(beam.bright, beam.fire);
        if (row > 0 && side < sides) {
          const before = from - sides - 1;
          index.push(before + side, before + side + 1, from + side, from + side, before + side + 1, from + side + 1);
        }
      }
    });
  }
  return geometryOf(THREE, [["position", positions, 3], ["normal", normals, 3], ["aim", aims, 2]], index);
}

// Collects strips of light for the streak shader.
function createStrips() {
  const positions = [];
  const lines = [];
  const kinds = [];
  const index = [];
  return {
    // `line` is [[x, y, z], ...]; `wideAt(share)` gives half the width there.
    add(line, kind, number, wideAt) {
      line.forEach((place, step) => {
        const before = line[Math.max(0, step - 1)];
        const after = line[Math.min(line.length - 1, step + 1)];
        const way = [after[0] - before[0], after[1] - before[1], after[2] - before[2]];
        const length = Math.max(0.001, Math.hypot(...way));
        const share = step / (line.length - 1);
        const from = positions.length / 3;
        // Three across, so that the middle can be the brightest.
        for (const side of [-1, 0, 1]) {
          positions.push(...place);
          lines.push(way[0] / length, way[1] / length, way[2] / length, wideAt(share));
          kinds.push(kind, share, number, side);
        }
        if (step > 0) {
          for (const side of [0, 1]) {
            index.push(from - 3 + side, from - 2 + side, from + side, from + side, from - 2 + side, from + 1 + side);
          }
        }
      });
    },
    finish(THREE) {
      return geometryOf(THREE, [["position", positions, 3], ["line", lines, 4], ["kindOf", kinds, 4]], index);
    },
  };
}

// A crooked line from one place to another.
function lightning(from, to, pieces, knock, salt) {
  const line = [];
  for (let piece = 0; piece <= pieces; piece += 1) {
    const share = piece / pieces;
    const loose = knock * Math.sin(share * Math.PI) ** 0.5;
    line.push([0, 1, 2].map((axis) => {
      return from[axis] + (to[axis] - from[axis]) * share + ((chanceAt(piece, axis, salt) - 0.5) * 0.55 + (chanceAt(Math.floor(piece / 6), axis, salt + 9) - 0.5) * (1 - (piece % 6) / 6) + (chanceAt(Math.floor(piece / 6) + 1, axis, salt + 9) - 0.5) * ((piece % 6) / 6)) * 2 * loose;
    }));
  }
  return line;
}

// The far ribbons, the lightning and the wisps.
export function makeStreaks(THREE, detail) {
  const strips = createStrips();
  const { z } = GIANT;
  // Long red arcs that hang between the walls.
  for (let ribbon = 0; ribbon < 11; ribbon += 1) {
    const angle = chanceAt(ribbon, 71) * Math.PI * 2;
    const far = 95 + chanceAt(ribbon, 72) * 190;
    const height = -10 + chanceAt(ribbon, 73) * 95;
    const long = 0.7 + chanceAt(ribbon, 74) * 0.9;
    const line = [];
    for (let step = 0; step <= 30; step += 1) {
      const share = step / 30;
      const turn = angle + (share - 0.5) * long;
      const away = far * (1 + 0.35 * (share - 0.5) ** 2 * (1 + ribbon % 3));
      line.push([Math.sin(turn) * away, height + 26 * Math.sin(share * Math.PI) * (chanceAt(ribbon, 75) - 0.5) + share * 14, z + Math.cos(turn) * away]);
    }
    strips.add(line, 0, ribbon, () => {
      return 0.09;
    });
  }
  // Golden lightning round the dark seed in the shaft.
  const seed = [0, 41, -62];
  for (let arc = 0; arc < 9 + detail * 5; arc += 1) {
    const angle = chanceAt(arc, 76) * Math.PI * 2;
    const high = (chanceAt(arc, 77) - 0.62) * 13;
    const from = [seed[0] + Math.sin(angle) * 0.5, seed[1] + high * 0.3, seed[2] + Math.cos(angle) * 0.5];
    const reach = 1.6 + chanceAt(arc, 78) * 1.4;
    strips.add(lightning(from, [seed[0] + Math.sin(angle) * reach, seed[1] + high, seed[2] + Math.cos(angle) * reach * 1.6], 8, 0.5, arc + 300), 1, arc, () => {
      return 0.025;
    });
  }
  // Lightning down from the arena and along the Upended to the worm.
  for (let arc = 0; arc < 5 + detail; arc += 1) {
    const side = Math.sign(chanceAt(arc, 81) - 0.5);
    const from = [side * (4 + 8 * chanceAt(arc, 82)), -10, z + (chanceAt(arc, 83) - 0.3) * 14];
    const to = [side * (14 + 30 * chanceAt(arc, 84)), GIANT.top, z + (chanceAt(arc, 85) - 0.3) * 40];
    strips.add(lightning(from, to, 34, 3, arc + 400), 1, arc + 20, () => {
      return 0.06;
    });
  }
  for (let arc = 0; arc < 5 + detail * 2; arc += 1) {
    const angle = chanceAt(arc, 86) * Math.PI * 2;
    const from = [Math.sin(angle) * 70, GIANT.top - 8, z + Math.cos(angle) * 70];
    const to = [Math.sin(angle + 0.3) * 46, CLOUDS + 14, z + Math.cos(angle + 0.3) * 46];
    strips.add(lightning(from, to, 78, 5.5, arc + 500), 1, arc + 40, () => {
      return 0.13;
    });
  }
  // Burning wisps that stream away from the foot of the Upended, and thinner ones
  // from its top.
  for (let wisp = 0; wisp < 13 + detail * 5; wisp += 1) {
    const angle = (wisp / (13 + detail * 5)) * Math.PI * 2 + chanceAt(wisp, 91) * 0.3;
    const reach = 34 + 62 * chanceAt(wisp, 92);
    const lift = 26 + 96 * chanceAt(wisp, 93) ** 1.4;
    const line = [];
    for (let step = 0; step <= 14; step += 1) {
      const share = step / 14;
      const turn = angle + share * 0.5 * (chanceAt(wisp, 94) - 0.3);
      const out = 9 + reach * share;
      line.push([Math.sin(turn) * out, GIANT.bottom - 20 + 14 * Math.sin(share * 3) + lift * share ** 1.9, z + Math.cos(turn) * out]);
    }
    strips.add(line, 2, wisp, (share) => {
      return 9 + 15 * share;
    });
  }
  for (let wisp = 0; wisp < 9 + detail * 3; wisp += 1) {
    const angle = (wisp / (9 + detail * 3)) * Math.PI * 2 + chanceAt(wisp, 95) * 0.4;
    const line = [];
    for (let step = 0; step <= 10; step += 1) {
      const share = step / 10;
      const out = 4 + 34 * share;
      const turn = angle + share * 0.8;
      line.push([Math.sin(turn) * out, GIANT.top + 2 + 12 * Math.sin(share * 2.4) * chanceAt(wisp, 96) + 3 * share, z + Math.cos(turn) * out]);
    }
    strips.add(line, 2, wisp + 60, (share) => {
      return 2.2 + 4.5 * share;
    });
  }
  return strips.finish(THREE);
}

// Five flat layers of cloud, the lowest one without holes.
export function makeClouds(THREE) {
  const positions = [];
  const layers = [];
  const index = [];
  const rings = [0, 40, 90, 160, 260, 420, 650, 900];
  const sides = 36;
  [CLOUDS - 20, CLOUDS - 9, CLOUDS - 3, CLOUDS + 3, CLOUDS + 9].forEach((y, layer) => {
    rings.forEach((far, ring) => {
      const from = positions.length / 3;
      for (let side = 0; side <= sides; side += 1) {
        const angle = (side / sides) * Math.PI * 2;
        positions.push(Math.sin(angle) * far, y, GIANT.z + Math.cos(angle) * far);
        layers.push(layer);
        if (ring > 0 && side < sides) {
          const before = from - sides - 1;
          index.push(before + side, from + side, before + side + 1, from + side, from + side + 1, before + side + 1);
        }
      }
    });
  });
  return geometryOf(THREE, [["position", positions, 3], ["layer", layers, 1]], index);
}

// Puffs that stand round the worm and thin out into the dark, far ones first.
export function makePuffs(THREE, count) {
  const puffs = [];
  for (let index = 0; index < count; index += 1) {
    const angle = index * 2.39996;
    const away = 72 + 240 * ((index + 0.5) / count) ** 0.8;
    const size = 26 + away * 0.24 + 16 * chanceAt(index, 111);
    if (index % 6 === 5) {
      // A few small ones close round the throat.
      puffs.push([Math.sin(angle) * 31, CLOUDS - 9, GIANT.z + Math.cos(angle) * 31, 20, chanceAt(index, 114)]);
      continue;
    }
    puffs.push([Math.sin(angle) * away, CLOUDS + 2 + size * 0.16 + 10 * chanceAt(index, 112), GIANT.z + Math.cos(angle) * away, size, chanceAt(index, 113)]);
  }
  const positions = [];
  const corners = [];
  const index = [];
  for (const [x, y, z, size, number] of puffs) {
    const from = positions.length / 3;
    for (const [across, up] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      positions.push(x, y, z);
      corners.push(across, up, size, number);
    }
    index.push(from, from + 1, from + 2, from, from + 2, from + 3);
  }
  return geometryOf(THREE, [["position", positions, 3], ["puff", corners, 4]], index);
}

export function makeEmbers(THREE, count) {
  const positions = [];
  const embers = [];
  for (let index = 0; index < count; index += 1) {
    const angle = chanceAt(index, 97) * Math.PI * 2;
    const far = 4 + 190 * chanceAt(index, 98) ** 1.25;
    positions.push(Math.sin(angle) * far, -90 + chanceAt(index, 99) * 190, -20 + Math.cos(angle) * far);
    embers.push(chanceAt(index, 100), 0.05 + 0.2 * chanceAt(index, 101) ** 3, 0.25 + chanceAt(index, 102) * 0.7);
  }
  return geometryOf(THREE, [["position", positions, 3], ["ember", embers, 3]], null);
}
