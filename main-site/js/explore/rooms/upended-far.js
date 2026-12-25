// Explore: what lies far round Dominion inside the Sunken Pyramid. A dark city of
// terraces, blunt pyramids and columns in the mist, and the thin lit seams of the
// pyramid's own walls high above it.
import { SUN } from "./upended-plan.js";
import { KINDS, chanceAt, rectangle } from "./upended-shape.js";

// Turns a rectangle round the middle by an angle, `away` metres out.
function placed(angle, away, aside, wide, long) {
  const [outX, outZ] = [Math.sin(angle), Math.cos(angle)];
  return rectangle(-wide / 2, wide / 2, -long / 2, long / 2).map(([across, along]) => {
    const far = away + along;
    const side = aside + across;
    return [outX * far + outZ * side, outZ * far - outX * side];
  });
}

function shrink(outline, share) {
  let x = 0;
  let z = 0;
  for (const corner of outline) {
    x += corner[0] / 4;
    z += corner[1] / 4;
  }
  return outline.map(([cornerX, cornerZ]) => {
    return [x + (cornerX - x) * share, z + (cornerZ - z) * share];
  });
}

// One terrace with what stands on it.
function addTerrace(builder, index, angle, away, aside, wide, long, top, detail) {
  const foot = -260;
  const ground = placed(angle, away, aside, wide, long);
  builder.solid(shrink(ground, 1.4), ground, foot, top - 7, KINDS.plate, { bevel: 0, topShade: 0.9, footShade: 0.3 });
  const upper = placed(angle, away, aside, wide * 0.86, long * 0.94);
  builder.solid(upper, upper, top - 7, top, KINDS.plate, { bevel: 0.4, footShade: 0.4 });
  const count = Math.round(3 + 3 * detail);
  for (let piece = 0; piece < count; piece += 1) {
    const chance = chanceAt(index, piece, 41);
    const along = (chanceAt(index, piece, 42) - 0.5) * long * 0.8;
    const across = (chanceAt(index, piece, 43) - 0.5) * wide * 0.62;
    const size = 0.6 + 0.8 * chanceAt(index, piece, 44);
    if (chance < 0.38) {
      // A thin column with a flat head.
      const column = placed(angle, away + along, aside + across, 3.2, 3.2);
      builder.solid(column, shrink(column, 0.8), top, top + 26 * size, KINDS.plate, { bevel: 0 });
      const head = shrink(column, 1.9);
      builder.solid(head, head, top + 26 * size, top + 26 * size + 1.6, KINDS.plate, { bevel: 0, hasUnderside: true });
    } else if (chance < 0.86) {
      // A long house with leaning walls.
      const house = placed(angle, away + along, aside + across, 18 * size, 46 * size);
      builder.solid(house, shrink(house, 0.86), top, top + 11 * size, KINDS.plate, { bevel: 0.3 });
    } else {
      // A blunt pyramid on a block.
      const block = placed(angle, away + along, aside + across, 26 * size, 26 * size);
      builder.solid(block, shrink(block, 0.92), top, top + 9 * size, KINDS.plate, { bevel: 0.3 });
      builder.solid(shrink(block, 0.88), shrink(block, 0.42), top + 9 * size, top + 26 * size, KINDS.plate, { bevel: 0.3 });
    }
  }
}

// The city. Toward the pale light its terraces run away from the arena in long
// rows; everywhere else they lie as they like.
export function buildCity(builder, detail) {
  const sunAngle = Math.atan2(SUN[0], SUN[2]);
  let index = 0;
  for (const [turn, near, aside] of [[-0.13, 520, -40], [0.12, 480, 46], [-0.34, 560, -30], [0.36, 590, 20], [0.02, 900, 0]]) {
    for (let row = 0; row < 3; row += 1) {
      index += 1;
      addTerrace(builder, index, sunAngle + turn, near + row * 176, aside * (1 + row * 0.5), 84 + 40 * chanceAt(index, 45), 164, -96 + row * 14 - 10 * chanceAt(index, 46), detail);
    }
  }
  const others = 13 + 6 * detail;
  for (let place = 0; place < others; place += 1) {
    index += 1;
    const share = place / others;
    const angle = sunAngle + 0.62 + share * (Math.PI * 2 - 1.24);
    const away = 540 + chanceAt(index, 47) * 420;
    addTerrace(builder, index, angle, away, 0, 80 + 90 * chanceAt(index, 48), 80 + 90 * chanceAt(index, 49), -120 + (away - 540) * 0.1 + 20 * chanceAt(index, 50), detail);
  }
}

// Seams of light on the inside of the pyramid: long lines that lean together over
// the pale light, as [from, to, half width] in metres.
export function buildSeams(builder) {
  const [sunX, , sunZ] = SUN;
  const lines = [];
  for (const side of [-1, 1]) {
    for (const [low, high, wide] of [[0.62, 0.3, 1.2], [0.5, 0.2, 0.9], [0.78, 0.47, 1]]) {
      const heights = [150 + (0.8 - low) * 260, 150 + (0.8 - high) * 420];
      lines.push([low * side, heights[0], high * side, heights[1], wide]);
    }
  }
  for (const [from, low, to, high, wide] of lines) {
    const places = [[from, low], [to, high]].map(([aside, y]) => {
      return [(sunX + sunZ * -aside * 0.8) * 760, y, (sunZ + sunX * aside * 0.8) * 760];
    });
    for (let piece = 0; piece < 14; piece += 1) {
      if (chanceAt(piece, from, 51) < 0.35) {
        continue;
      }
      const shares = [piece / 14, (piece + 0.3 + 0.6 * chanceAt(piece, to, 52)) / 14];
      const [one, two] = shares.map((share) => {
        return [0, 1, 2].map((axis) => {
          return places[0][axis] + (places[1][axis] - places[0][axis]) * share;
        });
      });
      builder.quad([one[0], one[1] - wide, one[2], 1, 0, 0], [two[0], two[1] - wide, two[2], 1, 0, 0], [two[0], two[1] + wide, two[2], 1, 0, 0], [one[0], one[1] + wide, one[2], 1, 0, 0], [-sunX, 0, -sunZ], KINDS.lamp);
    }
  }
}
