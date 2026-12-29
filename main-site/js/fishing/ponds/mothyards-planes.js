// Fishing: the wrecked aeroplanes at the Mothyards (see ponds/mothyards.js): one lies whole
// on the left bank with its nose to the water, others lie broken open behind it, and the
// tail of one stands out of the lake.
//
// They are solid, with one picture on them all: worn paint and rust in panels for their
// bodies in its upper half, a fin with holes and plain rusty metal for the wings below.

import { blend, inkOf } from "../scene-cave.js";
import { addReflected } from "../scene-mirror.js";
import { drawLine, makeShownMaterial, textureFrom } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { joinGeometries } from "../scene-plants.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { WATER_LEVEL, smoothStep } from "../scene-terrain.js";

// The way to the sun: from the right, at medium height.
export const SUN_WAY = [0.62, 0.62, 0.48];

// The parts of the picture, as [left, bottom, right, top] shares of it.
const SKIN = [0, 0.5, 1, 1];
const FIN = [0.01, 0.01, 0.49, 0.49];
const WING = [0.51, 0.01, 0.99, 0.49];

// The colours of the planes.
const RUST = [190, 104, 76];
const DEEP_RUST = [122, 66, 52];
const OLD_PAINT = [212, 186, 168];

/* ------------------------------------------------------------------ */
/* Their picture                                                        */
/* ------------------------------------------------------------------ */

// Fills part of the picture with rusty metal: blotches of light and dark rust, with old
// paint left on it where `paintShare` (0 to 1) is high.
function paintRust(pen, tile, left, top, wide, tall, paintShare) {
  const image = pen.createImageData(wide, tall);
  for (let row = 0; row < tall; row += 1) {
    for (let column = 0; column < wide; column += 1) {
      // One lookup of the noise runs aslant, so that its repeat never shows.
      const across = (column / wide) * 300 + (row / wide) * 90;
      const down = (row / wide) * 300 - (column / wide) * 70;
      const broad = noiseAt(tile, across * 0.5, down * 0.8 + 20);
      const fine = noiseAt(tile, across * 2.1 + 60, down * 2.4);
      const runs = noiseAt(tile, across * 3.4 + 90, down * 0.4 + 110);
      const pits = noiseAt(tile, across * 7, down * 7 + 40);
      let colour = blend(DEEP_RUST, RUST, smoothStep(0.34, 0.6, broad * 0.4 + fine * 0.35 + runs * 0.25));
      colour = blend(colour, [206, 126, 92], 0.6 * smoothStep(0.56, 0.8, fine * 0.5 + runs * 0.5));
      const worn = broad * 0.3 + fine * 0.45 + pits * 0.25;
      colour = blend(colour, OLD_PAINT, 0.7 * smoothStep(1.02 - paintShare, 1.12 - paintShare, worn + 0.34));
      const light = 0.86 + 0.28 * pits;
      const spot = (row * wide + column) * 4;
      image.data[spot] = colour[0] * light;
      image.data[spot + 1] = colour[1] * light;
      image.data[spot + 2] = colour[2] * light;
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, left, top);
}

// The panels of a body: rows of plates, some with old pale paint, some bare, with dark
// seams, rivets and rust running down from them, and two dark doorways.
function paintPanels(pen, random, wide, tall) {
  const rows = 9;
  for (let row = 0; row < rows; row += 1) {
    const top = (row / rows) * tall;
    const high = tall / rows;
    let across = -random() * 40;
    while (across < wide) {
      const long = wide * (0.022 + random() * 0.05);
      const kind = random();
      if (kind < 0.46) {
        // Pale paint, with bitten edges.
        for (let bit = 0; bit < 9; bit += 1) {
          pen.fillStyle = inkOf(blend([206, 190, 178], [166, 126, 108], random() * 0.7), 0.1 + random() * 0.2);
          const inset = random() * high * 0.22;
          pen.fillRect(across + inset + random() * long * 0.2, top + inset, long * (0.5 + random() * 0.4), high * (0.5 + random() * 0.38));
        }
      } else if (kind < 0.66) {
        pen.fillStyle = inkOf(DEEP_RUST, 0.2 + random() * 0.36);
        pen.fillRect(across, top, long, high);
      }
      pen.fillStyle = inkOf([58, 36, 36], 0.42);
      pen.fillRect(across, top, Math.max(1, wide * 0.0009), high);
      pen.fillStyle = inkOf([255, 214, 190], 0.22);
      pen.fillRect(across + wide * 0.001, top, Math.max(1, wide * 0.0007), high);
      if (random() < 0.5) {
        const run = pen.createLinearGradient(0, top, 0, top + high * 1.6);
        run.addColorStop(0, inkOf([104, 54, 44], 0.5));
        run.addColorStop(1, inkOf([104, 54, 44], 0));
        pen.fillStyle = run;
        pen.fillRect(across + random() * long, top, 1 + random() * wide * 0.004, high * (0.6 + random()));
      }
      across += long;
    }
    pen.fillStyle = inkOf([58, 36, 36], 0.36);
    pen.fillRect(0, top, wide, Math.max(1, tall * 0.002));
  }
  // Chips where the paint has come off, in ragged clusters along the seams.
  for (let cluster = 0; cluster < 260; cluster += 1) {
    const across = random() * wide;
    const down = (Math.floor(random() * rows) / rows + (random() - 0.5) * 0.05) * tall;
    const ink = inkOf(blend([84, 40, 30], [150, 74, 48], random()), 0.75);
    for (let chip = 0; chip < 12; chip += 1) {
      pen.fillStyle = ink;
      pen.fillRect(across + (random() - 0.5) * wide * 0.02, down + (random() - 0.5) * tall * 0.045, 1 + random() * wide * 0.0026, 1 + random() * tall * 0.007);
    }
  }
  // Doorways, low on both sides, with a pale worn frame.
  for (const door of [[0.27, 0.2], [0.27, 0.74], [0.62, 0.2], [0.62, 0.74]]) {
    pen.fillStyle = inkOf([208, 160, 138], 0.8);
    pen.fillRect((door[0] - 0.002) * wide, (door[1] - 0.008) * tall, wide * 0.026, tall * 0.116);
    pen.fillStyle = inkOf([26, 20, 24], 1);
    pen.fillRect(door[0] * wide, door[1] * tall, wide * 0.022, tall * 0.1);
  }
}

// Bites two ragged holes in the fin, and leaves its ribs across them.
function paintFinHoles(pen, random, left, top, size) {
  for (const hole of [[0.55, 0.3, 0.05, 0.12], [0.45, 0.64, 0.085, 0.16]]) {
    const outline = [];
    for (let corner = 0; corner < 13; corner += 1) {
      const turn = (corner / 13) * Math.PI * 2;
      const reach = 0.55 + random() * 0.75;
      outline.push([left + size * (hole[0] + Math.cos(turn) * hole[2] * reach), top + size * (hole[1] + Math.sin(turn) * hole[3] * reach)]);
    }
    pen.save();
    pen.beginPath();
    for (const point of outline) {
      pen.lineTo(point[0], point[1]);
    }
    pen.closePath();
    pen.globalCompositeOperation = "destination-out";
    pen.fill();
    pen.globalCompositeOperation = "source-over";
    pen.lineWidth = size * 0.012;
    pen.strokeStyle = inkOf([84, 50, 46], 0.9);
    pen.stroke();
    pen.clip();
    for (let rib = -2; rib <= 2; rib += 1) {
      const across = left + size * (hole[0] + rib * 0.066);
      const down = top + size * (hole[1] + rib * 0.085);
      drawLine(pen, [[across, top + size * (hole[1] - 0.2)], [across + size * 0.03, top + size * (hole[1] + 0.2)]], size * 0.013, "rgb(66, 42, 42)");
      drawLine(pen, [[left + size * (hole[0] - 0.2), down], [left + size * (hole[0] + 0.2), down - size * 0.03]], size * 0.026, "rgb(92, 56, 50)");
    }
    pen.restore();
  }
}

// The one picture for all of them, `size` points wide.
function paintPlaneSkin(random, tile, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size / 2;
  const pen = canvas.getContext("2d");
  const half = size / 2;
  const quarter = size / 4;
  paintRust(pen, tile, 0, 0, size, quarter, 0.62);
  paintPanels(pen, random, size, quarter);
  paintRust(pen, tile, 0, quarter, half, quarter, 0.6);
  paintRust(pen, tile, half, quarter, half, quarter, 0.4);
  // Seams on the fin and the wings.
  for (const left of [0, half]) {
    for (let seam = 1; seam < 9; seam += 1) {
      drawLine(pen, [[left + (half * seam) / 9, quarter], [left + (half * seam) / 9, half]], size * 0.0008, inkOf([62, 38, 38], 0.4));
    }
    for (let seam = 1; seam < 5; seam += 1) {
      drawLine(pen, [[left, quarter + (quarter * seam) / 5], [left + half, quarter + (quarter * seam) / 5]], size * 0.0008, inkOf([62, 38, 38], 0.4));
    }
  }
  pen.save();
  // The fin's part is twice as wide as it is high.
  pen.translate(0, quarter);
  pen.scale(2, 1);
  paintFinHoles(pen, random, 0, 0, quarter);
  pen.restore();
  return canvas;
}

/* ------------------------------------------------------------------ */
/* Their parts                                                          */
/* ------------------------------------------------------------------ */

// Makes a shape from corners and their places in the picture.
function shapeOf(THREE, positions, places, indices) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places), 2));
  if (indices !== null) {
    geometry.setIndex(indices);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// A body lying along x. `rows` are [x, how high its middle is, how far round it reaches]
// from one end to the other. `start` and `end` are its ends, which can be cut anywhere;
// `isBroken` says which of them ([start, end]) are torn. With `isInside` it is the inside of
// the skin, seen through an open end.
function bodyGeometry(THREE, random, tile, rows, start, end, isBroken, detail, isInside) {
  const middles = rows.map((row) => {
    return [row[0], row[1]];
  });
  const reaches = rows.map((row) => {
    return [row[0], row[2]];
  });
  const first = rows[0][0];
  const long = rows[rows.length - 1][0] - first;
  const sides = detail;
  const steps = Math.max(4, Math.round((detail * 1.7 * (end - start)) / long));
  const seed = random() * 200;
  const positions = [];
  const places = [];
  const indices = [];
  for (let step = 0; step <= steps; step += 1) {
    for (let side = 0; side <= sides; side += 1) {
      const turn = (side / sides) * Math.PI * 2;
      let x = start + ((end - start) * step) / steps;
      // Torn edges run in and out.
      const torn = noiseAt(tile, Math.abs(turn - Math.PI) * 34 + seed, 20) * 0.9 + noiseAt(tile, Math.abs(turn - Math.PI) * 110 + seed, 60) * 0.4;
      if (step === 0 && isBroken[0]) {
        x += torn;
      } else if (step === steps && isBroken[1]) {
        x -= torn;
      }
      let reach = stepBetween(reaches, x);
      if (isInside) {
        reach *= 0.97;
      }
      // Dented a little, and flat where it lies on the ground.
      reach *= 0.97 + 0.06 * noiseAt(tile, x * 14 + seed, side * 9);
      const y = Math.max(-reach * 0.86, -Math.cos(turn) * reach);
      positions.push(x, stepBetween(middles, x) + y, Math.sin(turn) * reach);
      places.push(SKIN[0] + ((x - first) / long) * (SKIN[2] - SKIN[0]), SKIN[1] + (side / sides) * (SKIN[3] - SKIN[1]));
      if (step > 0 && side > 0) {
        const corner = step * (sides + 1) + side;
        const before = corner - sides - 1;
        if (isInside) {
          indices.push(before - 1, before, corner, before - 1, corner, corner - 1);
        } else {
          indices.push(before - 1, corner, before, before - 1, corner - 1, corner);
        }
      }
    }
  }
  return shapeOf(THREE, positions, places, indices);
}

// A flat part, such as a wing or a fin: `outline` holds its corners as [along, across], and
// straight lines from the first of them to all the others must stay inside it.
// `part` is where it is in the picture, and `thick` how thick it is (metres). placeAt(along,
// across, out) gives the place of a corner, `out` metres from the middle of the board.
function boardGeometry(THREE, outline, part, thick, placeAt) {
  const lows = [Infinity, Infinity];
  const highs = [-Infinity, -Infinity];
  for (const corner of outline) {
    for (let way = 0; way < 2; way += 1) {
      lows[way] = Math.min(lows[way], corner[way]);
      highs[way] = Math.max(highs[way], corner[way]);
    }
  }
  const positions = [];
  const places = [];
  // Adds one corner.
  function push(corner, out) {
    positions.push(...placeAt(corner[0], corner[1], out));
    places.push(part[0] + ((corner[0] - lows[0]) / (highs[0] - lows[0])) * (part[2] - part[0]), part[1] + ((corner[1] - lows[1]) / (highs[1] - lows[1])) * (part[3] - part[1]));
  }
  for (let index = 1; index + 1 < outline.length; index += 1) {
    push(outline[0], thick / 2);
    push(outline[index], thick / 2);
    push(outline[index + 1], thick / 2);
    push(outline[0], -thick / 2);
    push(outline[index + 1], -thick / 2);
    push(outline[index], -thick / 2);
  }
  for (let index = 0; index < outline.length; index += 1) {
    const from = outline[index];
    const to = outline[(index + 1) % outline.length];
    push(from, thick / 2);
    push(from, -thick / 2);
    push(to, -thick / 2);
    push(from, thick / 2);
    push(to, -thick / 2);
    push(to, thick / 2);
  }
  return shapeOf(THREE, positions, places, null);
}

// A fin standing on a body: `outline` as [along it, up].
function finGeometry(THREE, outline, thick) {
  return boardGeometry(THREE, outline, FIN, thick, (along, up, out) => {
    return [along, up, out];
  });
}

// A wing: `outline` as [along the body, out from it], at the height `high`, rising by `rise`
// for each metre out.
function wingGeometry(THREE, outline, high, rise, thick) {
  return boardGeometry(THREE, outline, WING, thick, (along, aside, out) => {
    return [along, high + Math.abs(aside) * rise - out, aside];
  });
}

// Stands `pieces` in the scene: turned by `turn` round the upright, tipped by `tip` along
// the body and rolled by `roll` over it, at `place`, `size` times as large.
function standPieces(pieces, place, turn, tip, roll, size) {
  for (const piece of pieces) {
    piece.rotateX(roll);
    piece.rotateZ(tip);
    piece.rotateY(turn);
    piece.scale(size, size, size);
    piece.translate(place[0], place[1], place[2]);
  }
  return pieces;
}

// Lights a shape by the sun: `bright` is how bright all of it is, and `haze` how far (0 to
// 1) its light and shade are drawn together by the air in front of it.
function lightShape(THREE, geometry, bright, haze) {
  const normal = geometry.getAttribute("normal");
  const colours = new Float32Array(normal.count * 3);
  for (let index = 0; index < normal.count; index += 1) {
    const facing = normal.getX(index) * SUN_WAY[0] + normal.getY(index) * SUN_WAY[1] + normal.getZ(index) * SUN_WAY[2];
    const sky = 0.5 + 0.5 * normal.getY(index);
    const sun = Math.max(0, facing);
    // Sunlight is warm, and the light from the sky blue.
    const lit = [0.03 + 0.14 * sky + 0.98 * sun, 0.03 + 0.15 * sky + 0.84 * sun, 0.04 + 0.18 * sky + 0.74 * sun];
    for (let channel = 0; channel < 3; channel += 1) {
      colours[index * 3 + channel] = bright * (lit[channel] + (0.6 - lit[channel]) * haze);
    }
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  return geometry;
}

/* ------------------------------------------------------------------ */
/* The planes                                                           */
/* ------------------------------------------------------------------ */

// The body of an airliner from its tail to its nose, in metres: [x, how high its middle is,
// how far round it reaches].
const BODY = [
  [-9.6, 0.62, 0.06], [-9.2, 0.56, 0.2], [-8.2, 0.42, 0.46], [-6.8, 0.22, 0.78], [-5.2, 0.06, 1.03], [-3.6, 0, 1.15], [2, 0, 1.17], [4.6, 0, 1.14], [6, -0.03, 1.03],
  [7, -0.09, 0.84], [7.7, -0.16, 0.6], [8.15, -0.22, 0.33], [8.35, -0.25, 0.06],
];

// Its tall straight fin: [along, up].
const TALL_FIN = [[-9.2, 0.72], [-5.4, 0.85], [-6.7, 1.5], [-8.2, 4.8], [-8.6, 5.0], [-9.9, 4.95], [-9.9, 4.5]];

// The parts of the plane that lies whole on the left bank: a torn wing hangs over its side,
// and a tailplane reaches out toward the player.
function wholePlane(THREE, random, tile, detail) {
  return [
    bodyGeometry(THREE, random, tile, BODY, -9.6, 8.35, [false, false], detail, false),
    finGeometry(THREE, TALL_FIN, 0.16),
    wingGeometry(THREE, [[-9.1, 0.3], [-7.3, 0.4], [-9.6, 6.4], [-10.6, 6.3]], 0.72, -0.13, 0.14),
    wingGeometry(THREE, [[-7.3, -0.4], [-9.1, -0.3], [-10.6, -4.4], [-9.6, -4.6]], 0.72, 0.04, 0.14),
    // The torn wing, broken where it leaves the body, and the plates left on its root.
    wingGeometry(THREE, [[2.6, 0.7], [1.1, 2.5], [0.2, 3.2], [-1.4, 3.6], [-0.9, 2.1], [-1.2, 0.6]], 0.98, -0.42, 0.16),
    wingGeometry(THREE, [[-0.6, -0.3], [2.4, -0.5], [2.0, 0.9], [0.4, 1.1]], 1.18, 0.02, 0.12),
    wingGeometry(THREE, [[0.9, -0.5], [3.4, -0.2], [2.9, 0.5], [1.6, 0.62]], 1.24, 0.05, 0.1),
  ];
}

// The front half of one, open at the back, with a slot of dark windows left to the picture.
function frontHalf(THREE, random, tile, detail) {
  return [bodyGeometry(THREE, random, tile, BODY, 0.8, 8.35, [true, false], detail, false), bodyGeometry(THREE, random, tile, BODY, 0.8, 8.2, [true, false], detail, true)];
}

// A ring of one, open at both ends.
function middlePiece(THREE, random, tile, detail) {
  return [bodyGeometry(THREE, random, tile, BODY, -2, 0.4, [true, true], detail, false), bodyGeometry(THREE, random, tile, BODY, -2, 0.4, [true, true], detail, true)];
}

// The tail half of one, open at the front, with its fin and a wing up in the air.
function tailHalf(THREE, random, tile, detail) {
  return [
    bodyGeometry(THREE, random, tile, BODY, -9.6, -1.2, [false, true], detail, false),
    bodyGeometry(THREE, random, tile, BODY, -9.4, -1.2, [false, true], detail, true),
    finGeometry(THREE, TALL_FIN, 0.16),
    wingGeometry(THREE, [[-9.1, 0.3], [-7.3, 0.4], [-9.6, 5.4], [-10.6, 5.3]], 0.72, 0.05, 0.14),
    wingGeometry(THREE, [[-7.3, -0.4], [-9.1, -0.3], [-10.6, -5.2], [-9.6, -5.4]], 0.72, 0.14, 0.14),
  ];
}

// The tail that stands out of the lake: a tailplane just awash, a leaning fin at each end
// with a short spike on it, and the hump of the body between them.
function sunkenTail(THREE, random, tile, detail) {
  const pieces = [];
  for (const side of [-1, 1]) {
    const outer = 4.7 * side;
    // Each half of the tailplane runs out from the body.
    pieces.push(boardGeometry(THREE, [[-0.9, 0.2], [1.0, 0.2], [0.55, 4.75], [-0.75, 4.75]], WING, 0.2, (along, aside, out) => {
      return [aside * side, 0.12 + aside * 0.07 + out * side, along];
    }));
    pieces.push(boardGeometry(THREE, [[-1.2, -0.7], [1.5, -0.7], [1.05, 1.0], [-0.1, 2.5], [-1.3, 2.7], [-1.45, 1.0]], WING, 0.16, (along, up, out) => {
      return [outer + up * 0.2 * side + out * side, 0.4 + up, along];
    }));
    // The spike, out from the fin.
    pieces.push(boardGeometry(THREE, [[-0.25, 0], [0.25, 0], [0.05, 1.15], [-0.05, 1.15]], WING, 0.12, (along, aside, out) => {
      return [outer + (0.24 + aside) * side, 1.55 + aside * 0.12 + out * side, along];
    }));
  }
  const hump = bodyGeometry(THREE, random, tile, BODY, -8.6, -5.4, [false, true], detail, false);
  hump.translate(7, -0.42, 0);
  hump.rotateY(Math.PI / 2);
  pieces.push(hump);
  return pieces;
}

// Where each stands, with groundAt(x, z) giving how high the ground is there. `far` is how
// much haze lies in front of it (0 to 1).
function planeRows(groundAt) {
  // Lays a body of size 1 on the ground at a place, `sunk` metres into it.
  function rest(x, z, sunk) {
    return [x, groundAt(x, z) + 1.0 - sunk, z];
  }
  return [
    { make: wholePlane, place: rest(-14.2, -22.4, 0.12), turn: -0.2, tip: -0.015, roll: 0.05, far: 0.04 },
    { make: frontHalf, place: rest(-15.6, -45, 0.1), turn: 2.92, tip: 0.02, roll: 0.1, far: 0.3 },
    { make: middlePiece, place: rest(-9.8, -45.6, 0.15), turn: 0.3, tip: 0, roll: 0.5, far: 0.3 },
    { make: tailHalf, place: rest(-3.7, -41.5, 0.1), turn: 2.98, tip: 0.02, roll: -0.12, far: 0.26 },
    { make: tailHalf, place: rest(-37, -35, 0.2), turn: 0.5, tip: 0.02, roll: 0.16, far: 0.24 },
    { make: frontHalf, place: rest(-46, -50, 0.2), turn: -0.5, tip: 0.02, roll: 0.1, far: 0.36 },
  ];
}

// Puts all the planes in the scene, and what the lake mirrors of the one in it. `time` is
// the mirror's uniform. Returns their material.
export function addPlanes(THREE, context, day, tile, groundAt, time) {
  const { group, settings, random, quality } = context;
  const detail = countFor(quality, 34, 26, 16);
  const map = textureFrom(THREE, paintPlaneSkin(random, tile, countFor(quality, 2048, 1536, 1024)), false, countFor(quality, 8, 4, 2));
  const material = makeShownMaterial(THREE, settings, day, 0.16, { map, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide });
  const shapes = [];
  const mirrored = [];
  for (const row of planeRows(groundAt)) {
    const pieces = standPieces(row.make(THREE, random, tile, detail), row.place, row.turn, row.tip, row.roll, 1);
    for (const piece of pieces) {
      lightShape(THREE, piece, 0.8 + 0.42 * row.far, row.far);
      shapes.push(piece);
    }
  }
  for (const piece of standPieces(sunkenTail(THREE, random, tile, detail), [2.4, WATER_LEVEL, -28.5], 0.42, 0, 0.05, 1)) {
    lightShape(THREE, piece, 0.92, 0.12);
    shapes.push(piece);
    mirrored.push(piece);
  }
  const planes = new THREE.Mesh(joinGeometries(THREE, shapes), material);
  planes.name = "planes";
  group.add(planes);
  addReflected(THREE, context, day, joinGeometries(THREE, mirrored), [0.16, 0.13, 0.17], time);
  return material;
}
