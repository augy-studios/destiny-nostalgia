// Explore: the way from the grove of Flooded Inspection to the great hall, after
// a film of the real one: behind the waterfall a low flooded tunnel with a tiled
// wall, a drop into a dark mossy chamber, and a straight corridor with a glowing
// strip in its floor that ends in a six-sided door, on the line of the great
// hall's front lens. The real tunnel and corridor are longer and the drop is
// deeper; what the door looks like from inside the hall is a guess.
import { CHAMBER, CORRIDOR, DOOR, PIPE, chamberAt } from "./solve-the-riddle-flooded-plan.js";
import {
  DETAILS, EAST, GREEN_REED, LAMP_WHITE, MOSS, NORTH, WHOLE, dimmed, layBoulder, openRoom, raiseWall, straight3,
} from "./solve-the-riddle-flooded-parts.js";
import { createRoomMaterials } from "./solve-the-riddle-look.js";
import { growReeds } from "./solve-the-riddle-plants.js";

const NIGHT = { kind: 1, tint: [0.42, 0.44, 0.66], grime: 0.35, metres: 5 };
const VIOLET = { kind: 1, tint: [0.72, 0.6, 1.05], grime: 0.15, metres: 4 };
const SLATE = { kind: 1, tint: [1.15, 1.1, 1.5], grime: 0.15, metres: 4 };
const GLOW = { kind: 4, tint: [0.75, 0.47, 0.16], glow: 0.9, grime: 0 };

// Lamps: the cold one at the tunnel's end, the three in the moss, one over the
// drop, and two amber ones in the corridor.
export const PASSAGE_LIGHT = {
  sky: [0.56, 0.6, 0.76], ground: [0.12, 0.125, 0.2], fog: [0.026, 0.029, 0.05], density: 0.03, water: CHAMBER.water, moss: -1,
  lamps: [[-6.2, 3.6, 41, 8, 1.3, 1.4, 1.9], [0.2, 2.2, 43.2, 8, 1.7, 1.8, 1.3], [6, 3.9, 42.4, 8, 1.1, 1.2, 1.5], [0, 1.4, 34, 6, 0.62, 0.4, 0.34], [0, 5.4, 31.6, 6, 0.6, 0.5, 0.66]],
};

// The low tunnel: black, half full of water, its north wall set with large tiles.
function buildPipe({ shapes, random }) {
  const { left, right, from, to, water, top } = PIPE;
  const quad = (corners, look) => { shapes.quad(corners, look); };
  quad([[left, 0.6, to], [right, 0.6, to], [right, 0.6, from], [left, 0.6, from]], dimmed(NIGHT, 0.5));
  quad([[left, top, from], [right, top, from], [right, top, to], [left, top, to]], dimmed(NIGHT, 0.55));
  quad([[left, 0.6, from], [right, 0.6, from], [right, top, from], [left, top, from]], dimmed(NIGHT, 0.4));
  quad([[right, 0.6, from], [right, 0.6, to], [right, top, to], [right, top, from]], dimmed(NIGHT, 0.6));
  quad([[4.9, 0.6, to - 0.1], [left, 0.6, to - 0.1], [left, top, to - 0.1], [4.9, top, to - 0.1]], dimmed(NIGHT, 0.6));
  quad([[right, 0.6, to - 0.1], [8.1, 0.6, to - 0.1], [8.1, top, to - 0.1], [right, top, to - 0.1]], dimmed(NIGHT, 0.6));
  const wide = (right - left) / 9;
  for (let column = 0; column < 9; column += 1) {
    for (let row = 0; row < 4; row += 1) {
      const thick = 0.07 + random() * 0.1;
      const tile = dimmed(NIGHT, 1.3 + random() * 1.5);
      shapes.block([left + (column + 0.5) * wide, water - 0.3 + row * 0.82, from + thick / 2], [wide - 0.09, 0.73, thick], tile, { cut: 0.03 });
    }
  }
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 8; column += 1) {
      shapes.box([right - 0.05, water - 0.3 + row * 0.82, from + 0.5 + column * 0.9], [0.1 + random() * 0.08, 0.73, 0.8], dimmed(NIGHT, 0.9 + random() * 0.8));
    }
  }
  // Beams under the roof.
  for (const z of [44.6, 42.4, 40.2]) {
    shapes.block([(left + right) / 2, top - 0.34, z], [right - left, 0.36, 0.5], dimmed(NIGHT, 0.8), { cut: 0.06 });
  }
  // Slick rock where the water comes in from the grove.
  for (const [x, z, size] of [[4.4, 45, 1.3], [8.7, 45.1, 1.4], [3.7, 44.2, 0.8], [9.3, 43.8, 0.9]]) {
    layBoulder(shapes, random, [x, 1, z], [size, size * 1.7, size], { kind: 0, tint: [0.3, 0.33, 0.33], grime: 0.5, metres: 2.4, isWrapped: true }, 11);
  }
}

// The chamber below: tall dark walls, moss with black water in it, reeds, and
// three round lamps close together.
function buildChamber(room) {
  const { shapes, lights, random, detail } = room;
  const { left, right, from, to, top } = CHAMBER;
  shapes.sheet(Math.round(30 * Math.max(detail.land, 0.7)), Math.round(24 * Math.max(detail.land, 0.7)), (u, v) => {
    const x = left + u * (right - left);
    const z = to - v * (to - from);
    return [x, chamberAt(x, z), z];
  }, { ...MOSS, tint: [1.02, 1.1, 0.72] });
  raiseWall(room, [left, to], [left, from], { foot: -0.5, top, lean: 0.35, look: dimmed(NIGHT, 0.9), slabs: 4, studs: 26 });
  raiseWall(room, [right, to], [left, to], { foot: -0.5, top, lean: 0.2, look: dimmed(NIGHT, 0.9), slabs: 5, studs: 30 });
  // The north wall leaves the doorway free, with a heavy jamb on each side.
  raiseWall(room, [left, from], [-1.9, from], { foot: -0.5, top, lean: 0.2, look: dimmed(NIGHT, 0.9), slabs: 3, studs: 22 });
  raiseWall(room, [1.9, from], [right, from], { foot: -0.5, top, lean: 0.2, look: dimmed(NIGHT, 0.9), slabs: 1, studs: 6 });
  shapes.quad([[left, top, from], [right, top, from], [right, top, to], [left, top, to]], dimmed(NIGHT, 0.4));
  for (const side of [-1, 1]) {
    shapes.block([side * 2.05, -0.5, from + 0.45], [1.05, top + 0.4, 1.3], dimmed(NIGHT, 1.15), { cut: 0.12 });
    shapes.block([side * 1.62, -0.5, from + 0.75], [0.32, 6.4, 0.5], dimmed(NIGHT, 1.6), { cut: 0.08 });
    for (const y of [1.5, 4.3]) {
      shapes.box([side * 2.05, y, from + 1.12], [0.8, 0.5, 0.06], dimmed(NIGHT, 2.1));
    }
  }
  shapes.block([0, 6.4, from + 0.5], [3.4, top - 6.3, 1.2], dimmed(NIGHT, 1), { cut: 0.1 });
  shapes.block([0, -0.5, from + 0.6], [3, 0.52, 1.2], dimmed(NIGHT, 1.3), { cut: 0.05 });
  shapes.block([0, -0.5, from + 1.35], [2.6, 0.4, 0.5], dimmed(NIGHT, 1.1), { cut: 0.05 });
  // The east side: the lip that the tunnel's water runs over, open above it.
  const mouth = { from: 39.4, to: 44.4 };
  shapes.block([right + 0.15, -0.6, (from + to) / 2], [0.5, PIPE.water + 0.66, to - from], dimmed(NIGHT, 1), { cut: 0.08 });
  for (const [start, end] of [[from, mouth.from], [mouth.to, to]]) {
    shapes.box([right + 0.1, PIPE.water, (start + end) / 2], [0.5, top - PIPE.water, end - start], dimmed(NIGHT, 0.9));
  }
  shapes.box([right + 0.1, 4.5, (from + to) / 2], [0.52, top - 4.5, to - from], dimmed(NIGHT, 0.8));
  // The lamps.
  for (const [x, y, z] of [[1.6, 0.16, 44.3], [1.15, 0.12, 44.65], [1.75, 0.5, 44.75]]) {
    shapes.squareTower([x, y, z], [[0.07, 0.07, 0], [0.17, 0.17, 0.07], [0.19, 0.19, 0.18], [0.15, 0.15, 0.31], [0.05, 0.05, 0.37]], { ...LAMP_WHITE, tint: [1, 1, 0.9], glow: 5 }, { cut: 0.09 });
    shapes.box([x, y - 0.3, z], [0.12, 0.32, 0.12], dimmed(NIGHT, 0.8));
  }
  shapes.box([left + 0.6, 3.3, 41], [0.4, 0.7, 0.7], dimmed(NIGHT, 0.8));
  shapes.box([left + 0.82, 3.4, 41], [0.08, 0.5, 0.5], { ...LAMP_WHITE, glow: 10 });
  for (const up of [-1, 1]) {
    lights.add([[left + 0.84, 3.65, 42.6], [left + 0.84, 3.65, 39.4], [left + 0.84, 3.65 + up * 1.9, 39.4], [left + 0.84, 3.65 + up * 1.9, 42.6]], WHOLE, [0.1, 0.115, 0.2, 0.95]);
  }
  growReeds(room.plants, random, [
    { at: [-3.4, -0.1, 41.2], reach: 0.8, count: 90, high: 0.9, wide: 0.04, tint: [0.3, 0.34, 0.12] }, { at: [-5.8, -0.1, 43.8], reach: 0.9, count: 100, high: 1.1, wide: 0.04, tint: GREEN_REED }, { at: [1.6, -0.1, 40.6], reach: 0.5, count: 50, high: 0.8, tint: GREEN_REED },
  ], { share: detail.reeds, parts: detail.blades });
}

// The corridor: walls of fine lines, and a strip of amber light in the floor
// with dark bars across it.
function buildCorridor({ shapes, lights, random, detail }) {
  const { half, from, to, high } = CORRIDOR;
  const long = to - DOOR.front;
  const middle = (to + DOOR.front) / 2;
  for (const side of [-1, 1]) {
    shapes.quad([[side * half, -0.3, from], [side * half, -0.3, to], [side * half, high, to], [side * half, high, from]], VIOLET);
    let rise = 0.1;
    while (rise < high - 0.2) {
      const thick = 0.05 + random() ** 3 * 0.3;
      let z = from;
      while (z < to - 0.1) {
        const wide = Math.min(to - z, 0.7 + random() * 2.6);
        if (random() < 0.88) {
          const off = half - 0.03 - random() * 0.1;
          const look = dimmed(VIOLET, 0.8 + random() * 1.1);
          shapes.quad([[side * off, rise, z], [side * off, rise, z + wide - 0.05], [side * off, rise + thick, z + wide - 0.05], [side * off, rise + thick, z]], look);
          shapes.quad([[side * off, rise + thick, z], [side * off, rise + thick, z + wide - 0.05], [side * half, rise + thick, z + wide - 0.05], [side * half, rise + thick, z]], dimmed(look, 1.2));
          shapes.quad([[side * off, rise, z], [side * off, rise, z + wide - 0.05], [side * half, rise, z + wide - 0.05], [side * half, rise, z]], dimmed(look, 0.6));
        }
        z += wide;
      }
      rise += thick + (0.07 + random() * 0.13) / Math.max(detail.studs, 0.5);
    }
    // The floor on both sides of the strip.
    for (let z = from; z < to - 0.01; z += (to - from) / 4) {
      shapes.box([side * (half + 0.26) / 2, -0.5, z + (to - from) / 8], [half - 0.26, 0.5 - random() * 0.015, (to - from) / 4 - 0.03], dimmed(VIOLET, 0.9 + random() * 0.5));
    }
  }
  shapes.quad([[-half, high, from], [half, high, from], [half, high, to], [-half, high, to]], dimmed(VIOLET, 0.5));
  // Inside the door the strip lies on the hall's own floor.
  shapes.box([0, -0.5, middle], [0.5, 0.46, long], GLOW);
  shapes.box([0, 0, (DOOR.front + from) / 2 + 0.05], [0.4, 0.035, from - DOOR.front - 0.1], GLOW);
  for (let z = from + 0.4; z < to; z += 0.6) {
    let wide = 0.05;
    if (Math.round((z - from - 0.4) / 0.6) % 2 === 0) {
      wide = 0.12;
    }
    shapes.box([0, -0.05, z], [0.52, 0.055, wide], dimmed(VIOLET, 0.4));
  }
  for (const side of [-1, 1]) {
    shapes.box([side * 0.27, -0.05, (from + to) / 2], [0.05, 0.075, to - from], dimmed(SLATE, 0.8));
    lights.add([[side * (half - 0.16), 0.02, to], [side * (half - 0.16), 0.02, from], [side * (half - 0.16), 3.6, from], [side * (half - 0.16), 3.6, to]], WHOLE, [0.034, 0.02, 0.009, 0.5]);
  }
  lights.add([[-1.3, 0.03, to], [1.3, 0.03, to], [1.3, 0.03, from], [-1.3, 0.03, from]], WHOLE, [0.045, 0.028, 0.011, 0.3]);
}

// The door in the great hall's south wall: a deep frame round a six-sided
// opening that is widest a little over the floor.
function buildDoor({ shapes, random, detail }) {
  const { front, low, wide, bend, narrow, top, outer, high } = DOOR;
  const back = CORRIDOR.from + 0.05;
  for (const side of [-1, 1]) {
    const edge = [[low, 0], [wide, bend], [narrow, top]];
    const rim = [[outer, 0], [outer - 0.22, bend], [outer - 0.5, top]];
    for (let part = 1; part < edge.length; part += 1) {
      const [startX, startY] = edge[part - 1];
      const [endX, endY] = edge[part];
      const lean = (y) => { return front + y * 0.055; };
      const at = ([x, y], off = 0) => { return [side * x, y, lean(y) - off]; };
      shapes.quad([at(edge[part - 1]), at(rim[part - 1]), at(rim[part]), at(edge[part])], SLATE);
      // The lining of the opening, back to the corridor.
      shapes.quad([[side * startX, startY, lean(startY)], [side * startX, startY, back], [side * endX, endY, back], [side * endX, endY, lean(endY)]], dimmed(VIOLET, 1.3));
      // A raised band along its edge.
      const band = (share) => { return [[startX + share, startY], [endX + share, endY]]; };
      const [firstIn, secondIn] = band(0.06);
      const [firstOut, secondOut] = band(0.34);
      shapes.quad([at(firstIn, 0.1), at(firstOut, 0.1), at(secondOut, 0.1), at(secondIn, 0.1)], dimmed(SLATE, 1.5));
      shapes.quad([at(firstOut, 0.1), at(firstOut, 0), at(secondOut, 0), at(secondOut, 0.1)], dimmed(SLATE, 0.6));
      shapes.quad([at(firstIn, 0), at(firstIn, 0.1), at(secondIn, 0.1), at(secondIn, 0)], dimmed(SLATE, 0.7));
      // The back of the frame, which closes the corridor's end round it.
      shapes.quad([[side * startX, startY, back], [side * 2.4, startY, back], [side * 2.4, endY, back], [side * endX, endY, back]], dimmed(VIOLET, 0.8));
    }
    // Its outer cheek, and rows of small bricks on its face.
    shapes.quad([[side * outer, 0, front], [side * outer, 0, 34], [side * (outer - 0.5), high, 34], [side * (outer - 0.5), high, front + high * 0.055]], dimmed(SLATE, 0.7));
    for (let rise = 0.4; rise < 8.6; rise += 0.34 / Math.max(detail.studs, 0.5)) {
      let across = 2.35;
      while (across < outer - 0.5) {
        const long = Math.min(0.24 + random() * 0.5, outer - 0.36 - across);
        shapes.box([side * (across + long / 2), rise, front + (rise + 0.1) * 0.055], [long - 0.04, 0.2 + random() * 0.08, 0.1 + random() * 0.09], dimmed(SLATE, 0.7 + random() * 0.8));
        across += long;
      }
    }
  }
  shapes.quad([[-(outer - 0.5), top, front + top * 0.055], [outer - 0.5, top, front + top * 0.055], [outer - 0.5, high, front + high * 0.055], [-(outer - 0.5), high, front + high * 0.055]], SLATE);
  shapes.quad([[-narrow, top, front + top * 0.055], [narrow, top, front + top * 0.055], [narrow, top, back], [-narrow, top, back]], VIOLET);
  shapes.quad([[-(outer - 0.5), high, front + high * 0.055], [outer - 0.5, high, front + high * 0.055], [outer - 0.5, high, 34], [-(outer - 0.5), high, 34]], dimmed(SLATE, 0.8));
  shapes.block([0, 7.5, front + 0.36], [4.6, 0.42, 0.5], dimmed(SLATE, 1.2), { cut: 0.08 });
  shapes.studs({ from: [-2.6, 8, front + 0.4], along: EAST, up: straight3(0, 1, 0.055), out: NORTH }, 5.2, 1, Math.round(26 * detail.studs), SLATE, { least: 0.2, most: 1.1, depth: 0.1 });
  for (const side of [-1, 1]) {
    shapes.block([side * 2.5, 0, front - 0.12], [2.3, 0.45, 0.7], dimmed(SLATE, 0.85), { cut: 0.07 });
    shapes.box([side * 2.1, 0.5, front - 0.3], [0.09, 0.4, 0.09], { ...LAMP_WHITE, glow: 8 });
  }
}

// Builds the passage. Returns { group, uniforms, dispose }, its uniforms for the water.
export function buildPassage(THREE, { shared, random, quality }) {
  const room = openRoom(THREE, random, DETAILS[quality]);
  buildPipe(room);
  buildChamber(room);
  buildCorridor(room);
  buildDoor(room);
  const made = createRoomMaterials(THREE, { shared, light: PASSAGE_LIGHT, quality });
  const group = new THREE.Group();
  for (const [geometry, material, order] of [[room.shapes.finish(), made.solid, 0], [room.plants.finish(), made.solid, 0], [room.lights.finish(), made.light, 4]]) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = "flooded passage";
    mesh.renderOrder = order;
    group.add(mesh);
  }
  made.cards.dispose();
  return {
    group,
    uniforms: made.uniforms,
    dispose() {
      for (const mesh of group.children) {
        mesh.geometry.dispose();
      }
      made.solid.dispose();
      made.light.dispose();
    },
  };
}
