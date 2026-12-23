// Warpriest: his gun (see warpriest-scene-boss.js). Two long, thin jaws of dark metal that end in forks, each with a trim of
// worn, pale bone along all its edges, and a blade of bone on either side that bends round the light between them.
//
// Everything is drawn as outlines from the side, [how far along the gun, how high], against the clock. The light burns at
// [0.3, 0], his elbow is at [0, 0], and his hand's joint looks down the gun: along it is -y and up is +z.

import { ARMOUR_CELLS } from "./warpriest-scene-armour.js";

const METAL = 0x1a1c26;
const DARK_METAL = 0x04070f;
const TRIM = 0xa5a294;
const PALE_TRIM = 0xc8c6b6;

// The jaws themselves, with the hump on the upper one and the great fin under the lower one.
const UPPER_JAW = [[-0.07, 0.11], [0.12, 0.09], [0.36, 0.115], [0.64, 0.12], [0.66, 0.175], [0.4, 0.205], [0.31, 0.22], [0.23, 0.272], [0.15, 0.262], [0.08, 0.215], [-0.07, 0.2]];
const LOWER_JAW = [[-0.12, -0.215], [0.03, -0.42], [0.19, -0.345], [0.36, -0.262], [0.63, -0.212], [0.65, -0.13], [0.42, -0.108], [0.2, -0.13], [0.06, -0.15]];
// A thin rail under the upper jaw.
const RAIL = [[0.4, 0.035], [0.72, 0.028], [0.745, 0.06], [0.72, 0.085], [0.4, 0.09]];
// The prongs at the tips, one pair on each jaw, and the cross piece that stands up from the upper one.
const UPPER_PRONG = [[0.58, 0.125], [0.83, 0.145], [0.85, 0.165], [0.82, 0.185], [0.58, 0.19]];
const LOWER_PRONG = [[0.57, -0.21], [0.77, -0.19], [0.82, -0.15], [0.79, -0.13], [0.57, -0.125]];
const CROSS_PIECE = [[0.69, 0.03], [0.735, 0.03], [0.755, 0.16], [0.79, 0.265], [0.745, 0.285], [0.69, 0.17]];
// The blade that bends round the light, and the block his arm goes into.
const YOKE = [[0.09, -0.24], [0.2, -0.17], [0.15, -0.09], [0.135, 0.0], [0.155, 0.08], [0.23, 0.14], [0.33, 0.17], [0.24, 0.225], [0.11, 0.2], [0.05, 0.1], [0.04, -0.02], [0.05, -0.12]];
const BLOCK = [[-0.09, -0.12], [0.13, -0.13], [0.17, 0.0], [0.13, 0.12], [-0.09, 0.13]];

// An outline drawn in by `inset`, with the corners cut to fit.
function drawnIn(outline, inset) {
  const count = outline.length;
  return outline.map(([along, up], index) => {
    const before = outline[(index + count - 1) % count];
    const after = outline[(index + 1) % count];
    // The side each of the two edges looks to, inwards.
    const [first, second] = [[before, outline[index]], [outline[index], after]].map(([start, end]) => {
      const length = Math.max(0.0001, Math.hypot(end[0] - start[0], end[1] - start[1]));
      return [-(end[1] - start[1]) / length, (end[0] - start[0]) / length];
    });
    // A sharp corner would run far in, so there is an end to it.
    const share = inset / Math.max(0.45, 1 + first[0] * second[0] + first[1] * second[1]);
    return [along + (first[0] + second[0]) * share, up + (first[1] + second[1]) * share];
  });
}

// Joins rings of places into one hard-edged strip. Every ring has the same number of places, and each edge between two of them
// has its own flat side. Returns a geometry with userData.tones.
function strip(THREE, rings, isTurned, toneOf) {
  const places = [];
  const maps = [];
  const tones = [];
  const [left, bottom, right, top] = ARMOUR_CELLS.gun;
  for (let ring = 0; ring < rings.length - 1; ring += 1) {
    const count = rings[ring].length;
    for (let index = 0; index < count; index += 1) {
      const next = (index + 1) % count;
      const [first, second, third, fourth] = [rings[ring][index], rings[ring][next], rings[ring + 1][next], rings[ring + 1][index]];
      let corners = [first, second, third, first, third, fourth];
      if (isTurned) {
        corners = [first, third, second, first, fourth, third];
      }
      for (const [x, along, up] of corners) {
        places.push(x, -along, up);
        const across = Math.min(0.98, Math.max(0.02, (up + x + 0.5) * 0.9));
        const far = Math.min(0.98, Math.max(0.02, (along + 0.15) * 0.95));
        maps.push(left + (right - left) * across, bottom + (top - bottom) * far);
        tones.push(toneOf(along, ring));
      }
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.BufferAttribute(new Float32Array(places), 3));
  shape.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(maps), 2));
  shape.computeVertexNormals();
  shape.userData.tones = tones;
  return shape;
}

// Adds the gun to a batch. options: { joint (its number), isPlain (true on slow devices) }.
export function addGun(THREE, batch, { joint, isPlain }) {
  function put(shape, colour) {
    batch.add(shape, { joint, colour, worn: 0.12, keepsMap: true });
  }

  // One piece: a core of dark metal and a trim round each of its two sides. options: { half (half its width), middle (how far
  // aside it lies), trim (how broad its trim is), taper (how much thinner it is at its tip), colour, trimColour }.
  function piece(outline, options) {
    const { half, middle, trim, taper, colour, trimColour } = Object.assign({ middle: 0, trim: 0.02, taper: 0, colour: METAL, trimColour: TRIM }, options);
    const sunk = Math.min(0.011, trim * 0.5);
    function halfAt(along) {
      return half * (1 - taper * Math.max(0, along));
    }
    // A ring that runs round the piece: `inset` metres in from its outline, and `back` metres in from its side.
    function ringOf(side, inset, back) {
      return drawnIn(outline, inset).map(([along, up]) => {
        return [middle + side * (halfAt(along) - back), along, up];
      });
    }
    // The core's edge, and its two flat sides. They are all convex enough to be filled from a point in their middle.
    const edge = strip(THREE, [ringOf(-1, sunk, trim * 0.5), ringOf(1, sunk, trim * 0.5)], false, () => {
      return 0.8;
    });
    put(edge, colour);
    for (const side of [1, -1]) {
      put(sheet(ringOf(side, trim * 0.6, sunk), side), colour);
      const rings = [ringOf(side, sunk, trim), ringOf(side, 0, trim * 0.85), ringOf(side, 0, 0.004), ringOf(side, 0.004, 0), ringOf(side, trim, 0), ringOf(side, trim * 1.1, sunk * 1.3)];
      if (isPlain) {
        rings.splice(3, 1);
        rings.splice(0, 1);
      }
      // The trim is brightest on its worn outer corner and dark in the groove beside it.
      put(strip(THREE, rings, side < 0, (along, ring) => {
        let tone = 1;
        if (ring === rings.length - 2) {
          tone = 0.4;
        } else if (ring === 2 && !isPlain) {
          tone = 1.5;
        }
        return tone * (0.86 + 0.2 * Math.sin(along * 23 + side));
      }), trimColour);
    }
  }

  // Fills a flat ring of places. Corners are cut off one by one, always one that has no other place in it.
  function sheet(ring, side) {
    const places = [];
    const left = ring.map((place, index) => {
      return index;
    });
    function turn(first, second, third) {
      return (second[1] - first[1]) * (third[2] - first[2]) - (second[2] - first[2]) * (third[1] - first[1]);
    }
    while (left.length >= 3) {
      let cut = left.findIndex((middle, index) => {
        const before = ring[left[(index + left.length - 1) % left.length]];
        const after = ring[left[(index + 1) % left.length]];
        const own = ring[middle];
        if (turn(before, own, after) <= 0) {
          return false;
        }
        return left.every((other) => {
          const place = ring[other];
          if (place === before || place === own || place === after) {
            return true;
          }
          return turn(before, own, place) < 0 || turn(own, after, place) < 0 || turn(after, before, place) < 0;
        });
      });
      if (cut < 0) {
        cut = 0;
      }
      const corners = [ring[left[(cut + left.length - 1) % left.length]], ring[left[cut]], ring[left[(cut + 1) % left.length]]];
      if (side < 0) {
        corners.reverse();
      }
      places.push(...corners);
      left.splice(cut, 1);
    }
    const shape = new THREE.BufferGeometry();
    const [cellLeft, bottom, right, top] = ARMOUR_CELLS.gun;
    shape.setAttribute("position", new THREE.BufferAttribute(new Float32Array(places.flatMap(([x, along, up]) => {
      return [x, -along, up];
    })), 3));
    shape.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places.flatMap(([, along, up]) => {
      return [cellLeft + (right - cellLeft) * Math.min(0.98, Math.max(0.02, (up + 0.5) * 0.9)), bottom + (top - bottom) * Math.min(0.98, Math.max(0.02, (along + 0.15) * 0.95))];
    })), 2));
    shape.computeVertexNormals();
    return shape;
  }

  piece(UPPER_JAW, { half: 0.102, trim: 0.021, taper: 0.25 });
  piece(LOWER_JAW, { half: 0.102, trim: 0.021, taper: 0.25 });
  piece(BLOCK, { half: 0.074, trim: 0.018, colour: DARK_METAL, trimColour: 0x68655a });
  for (const side of [1, -1]) {
    piece(UPPER_PRONG, { half: 0.021, middle: side * 0.062, trim: 0.013 });
    piece(LOWER_PRONG, { half: 0.021, middle: side * 0.062, trim: 0.015 });
    piece(YOKE, { half: 0.017, middle: side * 0.093, trim: 0.022, colour: 0x85816f, trimColour: PALE_TRIM });
    if (!isPlain) {
      piece(RAIL, { half: 0.016, middle: side * 0.045, trim: 0.012 });
      piece(CROSS_PIECE, { half: 0.013, middle: side * 0.03, trim: 0.011 });
    }
  }
}
