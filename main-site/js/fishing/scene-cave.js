// Fishing: what painted caves share (ponds/sunken-lair.js): soft colours, lit rock, worn
// stones, and the rain that falls through a hole in the roof.
// Colours are written as they should look on the screen (see scene-paintings.js).

import { addPicture, drawLine, makeShownMaterial, textureFrom } from "./scene-paintings.js";
import { countFor } from "./scene-parts.js";
import { noiseAt } from "./scene-rock-paint.js";
import { smoothStep } from "./scene-terrain.js";

/* ------------------------------------------------------------------ */
/* Colours                                                              */
/* ------------------------------------------------------------------ */

// The colour `share` of the way from one to another ([red, green, blue] each).
export function blend(from, to, share) {
  return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, from[2] + (to[2] - from[2]) * share];
}

// A colour as the pen takes it, `cover` 0 to 1.
export function inkOf(colour, cover) {
  return "rgba(" + Math.round(colour[0]) + ", " + Math.round(colour[1]) + ", " + Math.round(colour[2]) + ", " + cover.toFixed(3) + ")";
}

/* ------------------------------------------------------------------ */
/* Rock                                                                 */
/* ------------------------------------------------------------------ */

// How far out the rock stands at a place: broad rounded bulges with smaller ones on them.
function bulgeAt(tile, across, down) {
  const bend = noiseAt(tile, across * 0.16 + 30, down * 0.14 + 70) * 40;
  const large = Math.abs(noiseAt(tile, across * 0.3 + bend, down * 0.3 - bend * 0.4) - 0.5);
  const middling = Math.abs(noiseAt(tile, across * 0.8 + 90 + bend * 0.6, down * 0.95) - 0.5);
  return large * 1.5 + middling * 0.7;
}

// The broken edges of the rock's layers at a place: under 0 in the dark gap beneath one,
// over 0 on its lit lip. `gap` is how far apart the layers are.
function layerEdgeAt(tile, across, down, gap) {
  const bend = noiseAt(tile, across * 0.24 + 11, down * 0.24 + 140);
  const layer = (down + across * 0.42 + bend * 90) / gap;
  const share = layer - Math.floor(layer);
  const start = Math.floor(layer) * 37;
  // Each edge runs for a while and stops.
  const run = smoothStep(0.47, 0.62, noiseAt(tile, across * 0.7 + start, 20 + start));
  return run * (0.9 * smoothStep(0.34, 0.06, share) - 1.5 * smoothStep(0.76, 0.98, share));
}

// How lit the rock is at a place, about 0 to 1, by light from the upper right. `size` is
// how large its bulges are.
function rockLight(tile, across, down, size) {
  const right = across / size;
  const under = down / size;
  const here = bulgeAt(tile, right, under);
  const toward = bulgeAt(tile, right + 4, under - 4);
  const grain = noiseAt(tile, across * 2.6 + down * 1.1, down * 3.7 - across * 0.9) - 0.5;
  const edges = layerEdgeAt(tile, right, under, 15) + 0.7 * layerEdgeAt(tile, right * 1.9 + 60, under * 1.9, 13);
  return Math.min(1, Math.max(0, 0.42 + (here - toward) * 2.3 + (here - 0.32) * 0.5 + edges * 0.2 + grain * 0.32));
}

// How many points a crag tile has to a side.
const CRAG_SIZE = 512;

// A square of broken rock, as how lit it is (about 0 to 1), that repeats without a seam: flat
// faces of three sizes, each as bright as chance has it, with dark cracks where they meet.
export function makeCragTile(random) {
  const tile = new Float32Array(CRAG_SIZE * CRAG_SIZE).fill(0.5);
  for (const [cells, strength] of [[9, 0.3], [21, 0.26], [50, 0.16]]) {
    const wide = CRAG_SIZE / cells;
    // One face to a cell: its middle, how lit it is, and how that changes across it.
    const faces = [];
    for (let cell = 0; cell < cells * cells; cell += 1) {
      faces.push([random(), random(), random() * 2 - 1, random() * 1.2 - 0.6, random() * 1.2 - 0.6]);
    }
    for (let row = 0; row < CRAG_SIZE; row += 1) {
      for (let column = 0; column < CRAG_SIZE; column += 1) {
        const across = column / wide;
        const down = row / wide;
        const left = Math.floor(across);
        const top = Math.floor(down);
        let nearest = 99;
        let next = 99;
        let light = 0;
        for (let step = 0; step < 9; step += 1) {
          const cellAcross = left + (step % 3) - 1;
          const cellDown = top + Math.floor(step / 3) - 1;
          const face = faces[((cellDown + cells) % cells) * cells + ((cellAcross + cells) % cells)];
          const aside = across - cellAcross - face[0];
          const under = down - cellDown - face[1];
          // Faces are longer along a slant, as the rock splits.
          const along = aside * 0.8 + under * 0.6;
          const over = under * 0.8 - aside * 0.6;
          const far = Math.sqrt(along * along * 0.4 + over * over * 2.1);
          if (far < nearest) {
            next = nearest;
            nearest = far;
            light = face[2] + aside * face[3] + under * face[4];
          } else if (far < next) {
            next = far;
          }
        }
        const crack = smoothStep(0.13, 0.01, next - nearest);
        tile[row * CRAG_SIZE + column] += (light * (1 - 0.6 * crack) - 0.75 * crack) * strength;
      }
    }
  }
  return tile;
}

// Looks a crag tile up at a place, smoothly.
function cragAt(crags, across, down) {
  const column = Math.floor(across);
  const row = Math.floor(down);
  const blendAcross = across - column;
  const blendDown = down - row;
  const left = column & (CRAG_SIZE - 1);
  const right = (column + 1) & (CRAG_SIZE - 1);
  const top = (row & (CRAG_SIZE - 1)) * CRAG_SIZE;
  const below = ((row + 1) & (CRAG_SIZE - 1)) * CRAG_SIZE;
  return (crags[top + left] * (1 - blendAcross) + crags[top + right] * blendAcross) * (1 - blendDown) + (crags[below + left] * (1 - blendAcross) + crags[below + right] * blendAcross) * blendDown;
}

// How much one set of thin beds of rock adds to the light at a place, about -1 to 1: each
// bed is bright along its upper edge and has a thin dark gap under it, and breaks off here
// and there. `turn` is how far the beds slope down to the right (in radians), and `thick` how
// thick one is.
function bedLight(tile, across, down, turn, thick) {
  const along = across * Math.cos(turn) + down * Math.sin(turn);
  const over = down * Math.cos(turn) - across * Math.sin(turn);
  const bent = over / thick + (noiseAt(tile, along * 0.42 + 11, over * 0.42 + 63) - 0.5) * (52 / thick) + (noiseAt(tile, along * 7 / thick, over * 7 / thick + 29) - 0.5) * 1.5;
  const bed = Math.floor(bent);
  const share = bent - bed;
  // Every bed starts and ends in its own places.
  const whole = smoothStep(0.46, 0.6, noiseAt(tile, along * 4.2 / thick + bed * 37, bed * 53));
  const edge = smoothStep(0, 0.1, share) * smoothStep(0.62, 0.12, share);
  const gap = smoothStep(0.72, 0.9, share) * smoothStep(1, 0.94, share);
  return whole * (0.85 * edge - 1.15 * gap);
}

// How lit layered rock is at a place, 0 to 1: big soft bulges with thin broken beds across
// them, which slope one way in some places and another way in others, and broken faces
// between them. `crags` is what makeCragTile() gave, `turns` holds both slopes, `size` is how
// large it all is, and `hard` how strongly the beds and faces show (0 to 1).
export function layeredLight(tile, crags, across, down, size, turns, hard) {
  const right = across / size;
  const under = down / size;
  const broad = bulgeAt(tile, right * 0.62 + 40, under * 0.4 - right * 0.1) - bulgeAt(tile, right * 0.62 + 45, under * 0.4 - right * 0.1 + 3);
  const share = smoothStep(0.36, 0.64, noiseAt(tile, right * 0.5 + 200, under * 0.5 + 90));
  let beds = 0;
  for (const [turn, amount] of [[turns[0], 1 - share], [turns[1], share]]) {
    if (amount > 0) {
      beds += amount * (0.6 * bedLight(tile, right, under, turn, 13) + 0.55 * bedLight(tile, right + 300, under, turn + 0.12, 5.5));
    }
  }
  const bend = (noiseAt(tile, right * 0.9 + 31, under * 0.9) - 0.5) * 30;
  const faces = cragAt(crags, right * 1.5 + bend + 900, under * 2.1 - bend + 700) - 0.5;
  const worn = noiseAt(tile, right * 0.8 + 15, under * 0.8 + 44) - 0.5;
  const grain = noiseAt(tile, right * 5.6, under * 5.6) - 0.5;
  return Math.min(1, Math.max(0, 0.45 + broad * 2.6 + beds * hard * (0.7 + 1.4 * worn) + faces * hard * 1.1 + worn * 0.26 + grain * hard * 0.4));
}

// The colour of rock that is `lit`, from its shade to its light.
export function rockColour(shade, light, lit) {
  return blend(shade, light, lit * lit * (3 - 2 * lit));
}

// How much of a soft round spot there is at a place: 1 in its middle, 0 at its edge.
// `spot` is [across, down, how far it reaches across, how far down].
export function spotShare(spot, across, down) {
  const aside = (across - spot[0]) / spot[2];
  const under = (down - spot[1]) / spot[3];
  return smoothStep(1, 0, Math.sqrt(aside * aside + under * under));
}

/* ------------------------------------------------------------------ */
/* Stones                                                               */
/* ------------------------------------------------------------------ */

// A square of creased rock in light grey, to lie on the stones.
export function paintStone(tile, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const spot = (row * size + column) * 4;
      const lit = rockLight(tile, (column / size) * 256, (row / size) * 256, 0.9);
      const tone = 40 + 215 * lit;
      image.data[spot] = tone;
      image.data[spot + 1] = tone * 0.97;
      image.data[spot + 2] = tone * 0.95;
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

// One worn rock: a ball pushed in and out by folds, `size` metres across.
export function rockGeometry(THREE, random, tile, detail, place, size) {
  const geometry = new THREE.IcosahedronGeometry(0.5, detail);
  const position = geometry.getAttribute("position");
  const start = random() * 200;
  for (let index = 0; index < position.count; index += 1) {
    const way = [position.getX(index), position.getY(index), position.getZ(index)];
    const fold = noiseAt(tile, way[0] * 90 + start, way[1] * 90 + way[2] * 60 + start);
    const fine = noiseAt(tile, way[0] * 260 + start, way[2] * 260 + way[1] * 170);
    // Flattened on some sides, as if split.
    const split = Math.min(1, 0.62 / Math.max(0.2, Math.abs(way[0] * 0.8 + way[1] * 1.3 + way[2] * 0.5) + 0.3));
    const reach = (0.62 + 0.62 * fold + 0.26 * fine) * (0.5 + 0.5 * split);
    position.setXYZ(index, place[0] + way[0] * reach * size[0], place[1] + way[1] * reach * size[1], place[2] + way[2] * reach * size[2]);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/* ------------------------------------------------------------------ */
/* Rain                                                                 */
/* ------------------------------------------------------------------ */

// The rain that falls through a hole in the roof: a sheet of bright streaks over `area`
// (`left`, `top`, `right` and `bottom` in the drawing), `depth` metres out, that slides down
// as its texture is moved. `placeInShot` is what makeLevelShot() gave. Returns its material.
export function addRainSheet(THREE, context, placeInShot, day, area, depth, order) {
  const { settings, random, quality } = context;
  const canvas = document.createElement("canvas");
  canvas.width = countFor(quality, 1024, 768, 512);
  canvas.height = 512;
  const pen = canvas.getContext("2d");
  const drops = canvas.width * 0.5;
  for (let drop = 0; drop < drops; drop += 1) {
    const across = random() * canvas.width;
    // Thicker in the middle of the hole, thin at its edges.
    const cover = smoothStep(0, 0.2, across / canvas.width) * smoothStep(1, 0.8, across / canvas.width);
    const top = random() * canvas.height;
    const long = 30 + random() * 70;
    for (const start of [top, top - canvas.height]) {
      drawLine(pen, [[across, start], [across, start + long]], 0.7 + random() * 0.8, "rgba(234, 232, 244, " + (cover * (0.25 + 0.5 * random())).toFixed(3) + ")");
    }
  }
  // Their own colour under them, too thin to show, so that they keep it at their edges.
  pen.globalCompositeOperation = "destination-over";
  pen.fillStyle = "rgba(234, 232, 244, 0.08)";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  const map = textureFrom(THREE, canvas, true, 1);
  const material = makeShownMaterial(THREE, settings, day, 0, { map, transparent: true, depthWrite: false });
  addPicture(THREE, context, placeInShot, area, () => {
    return depth;
  }, order, material);
  return material;
}
