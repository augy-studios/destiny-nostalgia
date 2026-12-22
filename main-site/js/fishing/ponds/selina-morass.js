// Fishing: Selina Morass, Venus, at night. A still, misty channel winds away
// between two overgrown banks. On the left stands an old round hull that
// someone made a home of, half swallowed by the tree growing on top of it,
// with one lamp lit and a doorway glowing amber; on the right are trees on
// stilt roots, with more jungle fading into blue mist behind.
//
// How it is put together:
//   the banks      low mounds laid over the lake's edges, in the ground's own
//                  material, so the wide lake reads as a winding channel
//   the hull       a dome with a painted skin; its beams, lamp and porch, the
//                  tree on top and every other trunk are one mesh of tubes
//   small plants   ferns, big leaves and blue flowers share one painted sheet
//   warm light     no real lights (each one would cost every pixel): the lamp
//                  and the door are baked into the colours of what is near
//                  them, and their reflections are drawn on the water
//
// The numbers for the light, sky and water are in selina-morass-look.js.

import { WATER_LEVEL, fractalNoise, makeRockGeometry, makeStoneMaterial, smoothStep } from "../scene-terrain.js";
import { joinGeometries, makeCardMaterial, makeGrassMaterial, makeTuftGeometry, placeMany } from "../scene-plants.js";
import { addMist, addReeds, addRocks, countFor, isInPlayLane, pickSpots, shadeColour } from "../scene-parts.js";

// The hull: where its middle stands, how wide and how tall it is (metres).
const HULL = { x: -12.2, z: -35, y: 0.1, radius: 9.4, height: 8.7 };
// Places up the hull are written on this scale: 0 at its foot, this at its top.
const HULL_TOP = 8.9;
// The porch in front of the doorway: its middle, and how far it is turned
// from facing the camera.
const PORCH = { x: -4.8, z: -28, y: 0.02, turn: 0.3 };
// Where the two warm lights are, for baking and for their reflections.
const LAMP = { x: -6.7, y: 5.85, z: -28.6 };
const DOOR_LIGHT = { x: -4.65, y: 1.25, z: -27.4 };
const TURN = Math.PI * 2;

// The banks: middle, half widths, height above the water, and turn.
const MOUNDS = [
  { x: -14, z: -34.5, radiusX: 15.4, radiusZ: 9.6, height: 0.62, turn: 0.1 },
  { x: -15.6, z: -26.4, radiusX: 9, radiusZ: 5, height: 0.8, turn: -0.12 },
  { x: -16.5, z: -15, radiusX: 9.6, radiusZ: 7.5, height: 1.5, turn: -0.25 },
  { x: -13.4, z: -9.4, radiusX: 5, radiusZ: 3.3, height: 0.85, turn: 0.2 },
  { x: 16.5, z: -14.5, radiusX: 9.4, radiusZ: 7, height: 1.35, turn: 0.2 },
  { x: 15.5, z: -31, radiusX: 11.6, radiusZ: 8, height: 1.9, turn: 0.15 },
  { x: -9, z: -52, radiusX: 13, radiusZ: 7, height: 1.7, turn: 0.1 },
  { x: 15, z: -55, radiusX: 12.5, radiusZ: 8, height: 2.4, turn: -0.1 },
];

/* ------------------------------------------------------------------ */
/* The banks                                                            */
/* ------------------------------------------------------------------ */

// How high one mound stands at a point, in metres (well under the water
// outside it). Its outline is pushed in and out by noise.
function moundHeight(mound, pointX, pointZ, seed) {
  const offsetX = pointX - mound.x;
  const offsetZ = pointZ - mound.z;
  const cosine = Math.cos(mound.turn);
  const sine = Math.sin(mound.turn);
  const acrossX = (offsetX * cosine + offsetZ * sine) / mound.radiusX;
  const acrossZ = (offsetZ * cosine - offsetX * sine) / mound.radiusZ;
  const ragged = (fractalNoise(pointX * 0.28 + 30, pointZ * 0.28 + 30, seed, 3) - 0.5) * 0.42;
  const reach = Math.hypot(acrossX, acrossZ) + ragged;
  const rise = 1 - smoothStep(0.3, 1.12, reach);
  const bumps = (fractalNoise(pointX * 0.6 + 9, pointZ * 0.6 + 9, seed + 4, 3) - 0.5) * 0.5 * rise;
  return WATER_LEVEL - 0.7 + (mound.height + 0.7) * Math.pow(rise, 0.7) + bumps;
}

// The land as it is seen here: the pond's own ground with the mounds on it.
// Returns { heightAt(x, z), darkenAround(x, z, radius, strength), finish() };
// finish() makes the mounds, so call it last.
function makeLand(THREE, context) {
  const { group, settings, quality, terrain } = context;
  const shades = [];

  // The top of whatever is highest at a point.
  function heightAt(pointX, pointZ) {
    let height = terrain.heightAt(pointX, pointZ);
    for (const mound of MOUNDS) {
      height = Math.max(height, moundHeight(mound, pointX, pointZ, settings.seed));
    }
    return height;
  }

  // Remembers a soft contact shadow, for the ground and for the mounds.
  function darkenAround(pointX, pointZ, radius, strength) {
    terrain.darkenAround(pointX, pointZ, radius, strength);
    shades.push({ x: pointX, z: pointZ, radius, strength });
  }

  // Builds the mounds as round grids, closer together toward the rim (that is
  // where the outline shows), with the shadows and the warm light painted in.
  function finish() {
    const around = countFor(quality, 62, 44, 30);
    const rings = countFor(quality, 15, 11, 7);
    const parts = [];
    for (const mound of MOUNDS) {
      const positions = [];
      const indices = [];
      for (let ring = 0; ring <= rings; ring += 1) {
        const out = Math.pow(ring / rings, 0.75) * 1.35;
        for (let step = 0; step <= around; step += 1) {
          const angle = (step / around) * TURN;
          const pointX = mound.x + Math.cos(angle) * out * mound.radiusX;
          const pointZ = mound.z + Math.sin(angle) * out * mound.radiusZ;
          positions.push(pointX, moundHeight(mound, pointX, pointZ, settings.seed), pointZ);
          if (ring < rings && step < around) {
            const first = ring * (around + 1) + step;
            const next = first + around + 1;
            indices.push(first, first + 1, next, first + 1, next + 1, next);
          }
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      const colours = new Float32Array(positions.length);
      for (let index = 0; index < positions.length; index += 3) {
        let shade = 1.25;
        for (const spot of shades) {
          const offsetX = positions[index] - spot.x;
          const offsetZ = positions[index + 2] - spot.z;
          shade = shade * (1 - spot.strength * Math.exp(-(offsetX * offsetX + offsetZ * offsetZ) / (spot.radius * spot.radius)));
        }
        colours.fill(shade, index, index + 3);
      }
      geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
      addWarmLight(geometry, 2.4);
      parts.push(geometry);
    }
    const mesh = new THREE.Mesh(joinGeometries(THREE, parts), terrain.mesh.material[0]);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  return { heightAt, darkenAround, finish };
}

/* ------------------------------------------------------------------ */
/* Warm light                                                           */
/* ------------------------------------------------------------------ */

// Tints a geometry (in world metres, with colours) as the lamp and the
// doorway would light it: more the closer and the more squarely it faces
// them. `strength` 1 is about the light a pale thing gets.
function addWarmLight(geometry, strength) {
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const colour = geometry.getAttribute("color");
  const lights = [
    { at: LAMP, reach: 2.6, power: 2.2 },
    { at: DOOR_LIGHT, reach: 2.4, power: 2.6 },
  ];
  for (let index = 0; index < position.count; index += 1) {
    let warmth = 0;
    for (const light of lights) {
      const towardX = light.at.x - position.getX(index);
      const towardY = light.at.y - position.getY(index);
      const towardZ = light.at.z - position.getZ(index);
      const distance = Math.max(0.2, Math.hypot(towardX, towardY, towardZ));
      if (distance > light.reach * 4) {
        continue;
      }
      const facing = (towardX * normal.getX(index) + towardY * normal.getY(index) + towardZ * normal.getZ(index)) / distance;
      const share = Math.max(0, facing * 0.75 + 0.25);
      warmth = warmth + (light.power * share) / (1 + Math.pow(distance / (light.reach * 0.6), 2.4));
    }
    warmth = warmth * strength;
    colour.setXYZ(index, colour.getX(index) + warmth * 1.5, colour.getY(index) + warmth * 0.62, colour.getZ(index) + warmth * 0.16);
  }
}

/* ------------------------------------------------------------------ */
/* Painted textures                                                     */
/* ------------------------------------------------------------------ */

// A canvas `width` by `height` with its drawing context.
function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return { canvas, brush: canvas.getContext("2d") };
}

// Turns a painted canvas into a texture. It goes on a material in the pond's
// group, so it is freed with it.
function textureFrom(THREE, canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;
  return texture;
}

// An "rgb(...)" text: `from` moved toward `toward` by `share` and scaled by
// `light` (both colours are [red, green, blue], 0 to 255).
function paintColour(from, toward, share, light) {
  const channels = [];
  for (let index = 0; index < 3; index += 1) {
    channels.push(Math.round(Math.min(255, (from[index] + (toward[index] - from[index]) * share) * light)));
  }
  return "rgb(" + channels.join(",") + ")";
}

// The hull's skin: plated grey-green metal with seams, rivets and rust runs,
// and moss creeping over it from the top and along every seam. It repeats
// twice round the dome, so what crosses its left or right edge wraps.
function paintHullSkin(random) {
  const width = 1024;
  const height = 512;
  const { canvas, brush } = makeCanvas(width, height);
  brush.fillStyle = "#66786a";
  brush.fillRect(0, 0, width, height);

  // One soft-edged oval, drawn again a full width away so it wraps.
  function dab(pointX, pointY, radiusX, radiusY, colour, alpha) {
    brush.globalAlpha = alpha;
    brush.fillStyle = colour;
    for (const shift of [-width, 0, width]) {
      if (pointX + shift + radiusX < 0 || pointX + shift - radiusX > width) {
        continue;
      }
      brush.beginPath();
      brush.ellipse(pointX + shift, pointY, radiusX, radiusY, 0, 0, TURN);
      brush.fill();
    }
  }

  // Broad stains, light and dark.
  for (let stain = 0; stain < 260; stain += 1) {
    const share = random();
    dab(random() * width, random() * height, 14 + random() * 60, 8 + random() * 34, paintColour([58, 80, 72], [140, 146, 118], share, 1), 0.12);
  }
  // Plates: rows of seams (v 0 is the ground), each with its own joints.
  const seams = [28, 150, 262, 380];
  for (const seam of seams) {
    brush.globalAlpha = 0.55;
    brush.fillStyle = "#1f2b26";
    brush.fillRect(0, height - seam, width, 4);
    brush.globalAlpha = 0.4;
    brush.fillStyle = "#93a596";
    brush.fillRect(0, height - seam + 4, width, 2);
    let pointX = random() * 90;
    while (pointX < width) {
      brush.globalAlpha = 0.4;
      brush.fillStyle = "#1a2421";
      brush.fillRect(pointX, height - seam - 110, 2, 110);
      for (let rivet = 0; rivet < 9; rivet += 1) {
        dab(pointX + 9, height - seam - 8 - rivet * 11, 1.7, 1.7, "#8c9c8e", 0.6);
      }
      pointX = pointX + 190 + random() * 260;
    }
    // Rust running down from the seam.
    for (let run = 0; run < 46; run += 1) {
      const startX = random() * width;
      const length = 14 + random() * 70;
      const across = 2 + random() * 5;
      for (let step = 0; step < 6; step += 1) {
        dab(startX + (random() - 0.5) * 3, height - seam + 6 + (step / 6) * length, across * (1 - step / 8), length / 9, paintColour([96, 52, 26], [54, 34, 24], random(), 1), 0.2);
      }
    }
  }
  // A soft green bloom under the moss, so it has no hard edge.
  for (let bloom = 0; bloom < 420; bloom += 1) {
    const pointY = random() * height;
    const patch = fractalNoise((pointY / height) * 5 + 3, bloom * 0.37, 12, 2);
    dab(random() * width, pointY, 14 + random() * 34, 20 + random() * 50, paintColour([44, 84, 50], [84, 124, 70], patch, 1), 0.05 + 0.09 * (1 - pointY / height));
  }
  brush.globalAlpha = 1;
  paintHullMoss(random, brush, width, height, seams);
  return canvas;
}

// Lays moss over the hull's skin, pixel by pixel: thick toward the top and
// under the `seams`, in patches with ragged edges, mottled light and dark.
function paintHullMoss(random, brush, width, height, seams) {
  // Broad patches, worked out on a coarse grid. The noise runs round a
  // circle, so it wraps.
  const cell = 8;
  const columns = width / cell;
  const rows = height / cell;
  const patches = new Float32Array(columns * (rows + 1));
  for (let row = 0; row <= rows; row += 1) {
    const pointY = row * cell;
    let nearSeam = 0;
    for (const seam of seams) {
      const below = pointY - (height - seam);
      nearSeam = Math.max(nearSeam, 1 - Math.abs(below - 10) / 34);
    }
    for (let column = 0; column < columns; column += 1) {
      const angle = (column / columns) * TURN;
      const patch = fractalNoise(Math.cos(angle) * 2.1 + pointY * 0.012 + 20, Math.sin(angle) * 2.1 + pointY * 0.019 + 20, 77, 4);
      patches[row * columns + column] = patch + (1 - pointY / height) * 0.3 + nearSeam * 0.12;
    }
  }
  // A tile of plain random numbers, read smoothly at several sizes.
  const tileSize = 128;
  const tile = new Float32Array(tileSize * tileSize);
  for (let index = 0; index < tile.length; index += 1) {
    tile[index] = random();
  }

  // The value of a wrapping grid between its points.
  function between(grid, across, down, pointX, pointY) {
    const cellX = Math.floor(pointX);
    const cellY = Math.floor(pointY);
    const shareX = pointX - cellX;
    const shareY = pointY - cellY;
    const left = cellX % across;
    const right = (left + 1) % across;
    const top = (cellY % down) * across;
    const bottom = ((cellY + 1) % down) * across;
    const upper = grid[top + left] + (grid[top + right] - grid[top + left]) * shareX;
    const lower = grid[bottom + left] + (grid[bottom + right] - grid[bottom + left]) * shareX;
    return upper + (lower - upper) * shareY;
  }

  const picture = brush.getImageData(0, 0, width, height);
  const pixels = picture.data;
  for (let pointY = 0; pointY < height; pointY += 1) {
    for (let pointX = 0; pointX < width; pointX += 1) {
      const patch = between(patches, columns, rows + 1, pointX / cell, pointY / cell);
      const clump = between(tile, tileSize, tileSize, pointX / 8, pointY / 13);
      const tuft = between(tile, tileSize, tileSize, pointX / 4 + 40, pointY / 6 + 9);
      const grain = tile[(pointY % tileSize) * tileSize + (pointX % tileSize)];
      const cover = patch + (clump - 0.5) * 0.24 + (tuft - 0.5) * 0.2 + (grain - 0.5) * 0.08 - 0.62;
      if (cover <= -0.05) {
        continue;
      }
      const index = (pointY * width + pointX) * 4;
      if (cover <= 0) {
        // The shadow round a patch's edge.
        const shade = 1 - 0.45 * ((cover + 0.05) / 0.05);
        pixels[index] = pixels[index] * shade;
        pixels[index + 1] = pixels[index + 1] * shade;
        pixels[index + 2] = pixels[index + 2] * shade;
        continue;
      }
      const light = Math.min(1, 0.12 + tuft * 0.45 + grain * 0.25 + clump * 0.3 * Math.min(1, cover * 5));
      const thick = Math.min(1, cover * 14);
      pixels[index] = pixels[index] * (1 - thick) + (28 + 76 * light) * thick;
      pixels[index + 1] = pixels[index + 1] * (1 - thick) + (60 + 106 * light) * thick;
      pixels[index + 2] = pixels[index + 2] * (1 - thick) + (42 + 60 * light) * thick;
    }
  }
  brush.putImageData(picture, 0, 0);
}

// Where each plant is on the painted sheet: left, bottom, right and top, as
// texture coordinates. A frond and a strap leaf grow from left to right, the
// others from the bottom up (a vine hangs from its top).
const SHEET = {
  frond: [0, 0.75, 1, 1],
  leaf: [0, 0.25, 0.5, 0.75],
  vine: [0.5, 0, 0.75, 0.75],
  flower: [0.75, 0.25, 1, 0.75],
  strap: [0, 0, 0.5, 0.25],
};

// Paints the sheet of small plants: a fern frond, a big veined leaf, a leafy
// vine, a sprig of blue flowers and a strap leaf.
function paintPlantSheet(random) {
  const size = 512;
  const { canvas, brush } = makeCanvas(size, size);
  const deep = [16, 58, 42];
  const bright = [96, 178, 112];
  brush.lineCap = "round";

  // One leaf shape from (startX, startY), `length` long toward `angle`.
  function blade(startX, startY, length, thickness, angle, colour) {
    brush.save();
    brush.translate(startX, startY);
    brush.rotate(angle);
    brush.fillStyle = colour;
    brush.beginPath();
    brush.moveTo(0, 0);
    brush.quadraticCurveTo(length * 0.35, -thickness, length, 0);
    brush.quadraticCurveTo(length * 0.35, thickness, 0, 0);
    brush.fill();
    brush.restore();
  }

  // The frond, along the top strip.
  for (let leaflet = 0; leaflet < 62; leaflet += 1) {
    const along = leaflet / 62;
    const baseX = 26 + along * 470;
    const reach = 60 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + along * 0.9)), 0.7) + 3;
    for (const side of [-1, 1]) {
      blade(baseX, 64, reach, 5.5, side * (1.18 - along * 0.35), paintColour(deep, bright, 0.2 + along * 0.4 + random() * 0.35, 1));
    }
  }
  brush.strokeStyle = "rgb(70,98,58)";
  brush.lineWidth = 4;
  brush.beginPath();
  brush.moveTo(0, 64);
  brush.lineTo(500, 64);
  brush.stroke();

  // The big leaf: heart shaped, pale veins, its stalk at the bottom.
  brush.save();
  brush.translate(128, 372);
  brush.beginPath();
  brush.moveTo(0, -18);
  brush.bezierCurveTo(-60, 26, -132, -44, -102, -122);
  brush.bezierCurveTo(-84, -186, -28, -206, 0, -238);
  brush.bezierCurveTo(28, -206, 84, -186, 102, -122);
  brush.bezierCurveTo(132, -44, 60, 26, 0, -18);
  brush.closePath();
  const face = brush.createLinearGradient(-90, 0, 90, -200);
  face.addColorStop(0, "rgb(24,66,50)");
  face.addColorStop(0.5, "rgb(48,104,70)");
  face.addColorStop(1, "rgb(86,142,88)");
  brush.fillStyle = face;
  brush.fill();
  brush.clip();
  for (let mark = 0; mark < 500; mark += 1) {
    brush.globalAlpha = 0.16;
    brush.fillStyle = paintColour(deep, bright, random(), 1);
    brush.beginPath();
    brush.ellipse((random() - 0.5) * 240, -random() * 240, 3 + random() * 10, 2 + random() * 4, random() * 3, 0, TURN);
    brush.fill();
  }
  brush.globalAlpha = 0.85;
  brush.strokeStyle = "rgb(128,176,130)";
  for (let vein = 0; vein < 8; vein += 1) {
    const baseY = -24 - vein * 26;
    brush.lineWidth = 2.6 - vein * 0.2;
    for (const side of [-1, 1]) {
      brush.beginPath();
      brush.moveTo(0, baseY);
      brush.quadraticCurveTo(side * 50, baseY - 12, side * 112, baseY - 42 + vein * 4);
      brush.stroke();
    }
  }
  brush.lineWidth = 5;
  brush.beginPath();
  brush.moveTo(0, 0);
  brush.lineTo(0, -232);
  brush.stroke();
  brush.restore();

  // The vines: wandering stems with small leaves, thinner toward the bottom.
  for (let stem = 0; stem < 5; stem += 1) {
    const baseX = 274 + stem * 21 + random() * 8;
    const length = 210 + random() * 165;
    const wave = 4 + random() * 5;
    const phase = random() * 6;
    let previousX = baseX;
    let previousY = 128;
    for (let step = 1; step <= 44; step += 1) {
      const along = step / 44;
      const pointX = baseX + Math.sin(along * 7 + phase) * wave;
      const pointY = 128 + along * length;
      brush.strokeStyle = paintColour([34, 62, 44], [84, 120, 70], random(), 1);
      brush.lineWidth = 6.5 - along * 3;
      brush.beginPath();
      brush.moveTo(previousX, previousY);
      brush.lineTo(pointX, pointY);
      brush.stroke();
      if (random() < 0.8) {
        blade(pointX, pointY, 12 + random() * 9, 7, random() * Math.PI, paintColour(deep, bright, random() * 0.8, 1));
      }
      previousX = pointX;
      previousY = pointY;
    }
  }

  // The flower sprig: thin blue-green stems, each with small blue stars.
  for (let stem = 0; stem < 9; stem += 1) {
    const baseX = 448 + (random() - 0.5) * 26;
    const tipX = 398 + random() * 100;
    const tipY = 146 + random() * 90;
    brush.strokeStyle = paintColour([26, 74, 72], [60, 126, 132], random(), 1);
    brush.lineWidth = 3;
    brush.beginPath();
    brush.moveTo(baseX, 384);
    brush.quadraticCurveTo(baseX, (384 + tipY) / 2, tipX, tipY);
    brush.stroke();
    for (let bloom = 0; bloom < 5; bloom += 1) {
      const share = 1 - bloom * 0.14;
      const centreX = baseX + (tipX - baseX) * share * share + (random() - 0.5) * 8;
      const centreY = 384 + (tipY - 384) * share;
      for (let petal = 0; petal < 5; petal += 1) {
        blade(centreX, centreY, 10 + random() * 3, 5, (petal / 5) * TURN + bloom, paintColour([66, 100, 178], [158, 192, 232], random(), 1));
      }
    }
  }

  // The strap leaf, along the bottom left.
  blade(0, 448, 252, 62, 0, "rgb(38,104,66)");
  blade(0, 446, 250, 26, 0, "rgb(74,150,92)");
  brush.strokeStyle = "rgb(140,190,130)";
  brush.lineWidth = 3;
  brush.beginPath();
  brush.moveTo(0, 448);
  brush.lineTo(244, 448);
  brush.stroke();
  return canvas;
}

// A wall of far jungle seen side on: crowded crowns of uneven height on thin
// trunks, with vines hanging off them, solid low down. It tiles across.
function paintJungleWall(random) {
  const width = 1024;
  const height = 512;
  const { canvas, brush } = makeCanvas(width, height);
  const deep = [20, 52, 48];
  const bright = [82, 140, 112];

  // Runs `paint(shift)` where the shape shows, wrapping round the edges.
  function wrapped(centreX, reach, paint) {
    for (const shift of [-width, 0, width]) {
      if (centreX + shift + reach > 0 && centreX + shift - reach < width) {
        paint(shift);
      }
    }
  }

  // A crown: a cloud of leaf dabs, lighter on top.
  function crown(centreX, centreY, radiusX, radiusY, light) {
    wrapped(centreX, radiusX + 10, function paintCrown(shift) {
      const dabs = Math.round(radiusX * radiusY * 0.11);
      for (let leaf = 0; leaf < dabs; leaf += 1) {
        const angle = random() * TURN;
        const out = Math.sqrt(random()) * (0.8 + random() * 0.3);
        const pointX = centreX + shift + Math.cos(angle) * out * radiusX;
        const lift = Math.sin(angle) * out;
        brush.fillStyle = paintColour(deep, bright, Math.max(0, 0.36 - lift * 0.4) * light + random() * 0.12, 1);
        brush.beginPath();
        brush.ellipse(pointX, centreY + lift * radiusY, 2.5 + random() * 5, 1.6 + random() * 2.6, random() * 3, 0, TURN);
        brush.fill();
      }
    });
  }

  for (let tree = 0; tree < 34; tree += 1) {
    const centreX = ((tree + random() * 0.8) / 34) * width;
    const tall = 0.42 + random() * random() * 0.5;
    const topY = height * (1 - tall);
    const lean = (random() - 0.5) * 50;
    const spread = 30 + random() * 46;
    wrapped(centreX, 60, function paintTrunk(shift) {
      brush.strokeStyle = paintColour(deep, bright, 0.1, 0.8);
      brush.lineWidth = 4 + random() * 6;
      brush.beginPath();
      brush.moveTo(centreX + shift, height);
      brush.quadraticCurveTo(centreX + shift - lean * 0.5, (height + topY) / 2, centreX + shift + lean, topY + 14);
      brush.stroke();
    });
    for (let layer = 0; layer < 4; layer += 1) {
      crown(centreX + lean + (random() - 0.5) * spread * 1.3, topY + 14 + layer * 15 + random() * 10, spread * (0.5 + random() * 0.35), 9 + random() * 13, 1);
    }
    // Vines off the crown.
    for (let vine = 0; vine < 6; vine += 1) {
      const startX = centreX + lean + (random() - 0.5) * spread * 1.6;
      const startY = topY + 34 + random() * 26;
      const length = 24 + random() * 74;
      wrapped(startX, 6, function paintVine(shift) {
        brush.strokeStyle = paintColour(deep, bright, 0.12, 0.9);
        brush.lineWidth = 1.5 + random() * 1.6;
        brush.beginPath();
        brush.moveTo(startX + shift, startY);
        brush.quadraticCurveTo(startX + shift + 4, startY + length / 2, startX + shift - 2, startY + length);
        brush.stroke();
      });
    }
  }
  // The undergrowth closes the wall below.
  for (let bush = 0; bush < 60; bush += 1) {
    crown((bush / 60) * width, height - 30 - random() * 62, 26 + random() * 30, 24 + random() * 24, 0.55);
  }
  brush.fillStyle = paintColour(deep, bright, 0.06, 0.9);
  brush.fillRect(0, height - 44, width, 44);
  return canvas;
}

// Old bark, tiling both ways: long wavering ridges with dark cracks between
// them, knots and pale flecks.
function paintBark(random) {
  const size = 512;
  const { canvas, brush } = makeCanvas(size, size);
  brush.fillStyle = "#6f7a6c";
  brush.fillRect(0, 0, size, size);
  brush.lineCap = "round";

  // One line down the bark, wavering a whole number of times so it tiles.
  function ridge(startX, fromY, length, thickness, colour, alpha, phase) {
    brush.globalAlpha = alpha;
    brush.strokeStyle = colour;
    brush.lineWidth = thickness;
    for (const shiftX of [-size, 0, size]) {
      if (startX + shiftX < -40 || startX + shiftX > size + 40) {
        continue;
      }
      for (const shiftY of [-size, 0]) {
        brush.beginPath();
        for (let step = 0; step <= 12; step += 1) {
          const pointY = fromY + (step / 12) * length;
          const turn = (pointY / size) * TURN;
          const pointX = startX + shiftX + Math.sin(turn + phase) * 9 + Math.sin(turn * 3 + phase * 2) * 4;
          if (step === 0) {
            brush.moveTo(pointX, pointY + shiftY);
          } else {
            brush.lineTo(pointX, pointY + shiftY);
          }
        }
        brush.stroke();
      }
    }
  }

  for (let line = 0; line < 520; line += 1) {
    const isCrack = random() < 0.45;
    const startX = random() * size;
    // Neighbouring lines waver together.
    const phase = Math.sin((startX / size) * TURN) * 1.4;
    if (isCrack) {
      ridge(startX, random() * size, 50 + random() * 200, 1.5 + random() * 4, paintColour([22, 28, 24], [52, 58, 48], random(), 1), 0.6, phase);
    } else {
      ridge(startX, random() * size, 40 + random() * 150, 1 + random() * 3.4, paintColour([110, 122, 104], [186, 194, 168], random(), 1), 0.45, phase);
    }
  }
  brush.globalAlpha = 1;
  return canvas;
}

// A spray of small leaves on twigs, for the crowns of the trees: several
// loose clumps with gaps between them, so no two edges look alike.
function paintLeafSpray(random) {
  const size = 256;
  const { canvas, brush } = makeCanvas(size, size);
  const deep = [22, 62, 46];
  const bright = [126, 182, 104];
  brush.lineCap = "round";
  for (let clump = 0; clump < 11; clump += 1) {
    const angle = (clump / 11) * TURN + random() * 0.6;
    const out = 20 + random() * 72;
    const centreX = 128 + Math.cos(angle) * out;
    const centreY = 128 + Math.sin(angle) * out * 0.72;
    brush.strokeStyle = "rgb(40,48,36)";
    brush.lineWidth = 2.5;
    brush.beginPath();
    brush.moveTo(128, 150);
    brush.quadraticCurveTo(128 + (centreX - 128) * 0.4, centreY, centreX, centreY);
    brush.stroke();
    const spread = 16 + random() * 20;
    for (let leaf = 0; leaf < 46; leaf += 1) {
      const turn = random() * TURN;
      const reach = Math.sqrt(random()) * spread;
      const lift = Math.sin(turn) * reach;
      const light = Math.max(0, 0.42 - (lift / spread) * 0.42) + random() * 0.2;
      brush.fillStyle = paintColour(deep, bright, light, 1);
      brush.beginPath();
      brush.ellipse(centreX + Math.cos(turn) * reach * 1.35, centreY + lift * 0.75, 4 + random() * 5, 1.8 + random() * 1.8, (random() - 0.5) * 2.2, 0, TURN);
      brush.fill();
    }
  }
  return canvas;
}

// What shows through the round doorway: an amber lit room, brightest low
// down, with panels, a few shelves and the ring of the hatch round it.
function paintDoorway(random) {
  const { canvas, brush } = makeCanvas(128, 192);
  const glow = brush.createRadialGradient(56, 130, 8, 64, 110, 120);
  glow.addColorStop(0, "#ffd08a");
  glow.addColorStop(0.4, "#d98a42");
  glow.addColorStop(1, "#5c3018");
  brush.fillStyle = glow;
  brush.fillRect(0, 0, 128, 192);
  for (let panel = 0; panel < 7; panel += 1) {
    brush.globalAlpha = 0.4;
    brush.fillStyle = "#4a2410";
    brush.fillRect(8 + panel * 18 + random() * 4, 0, 2 + random() * 2, 158);
  }
  for (let shelf = 0; shelf < 4; shelf += 1) {
    brush.globalAlpha = 0.5;
    brush.fillStyle = "#5a2e14";
    const shelfY = 40 + shelf * 27;
    brush.fillRect(70, shelfY, 40, 3);
    for (let jar = 0; jar < 4; jar += 1) {
      brush.fillStyle = paintColour([120, 60, 26], [255, 214, 140], random(), 1);
      brush.fillRect(73 + jar * 9, shelfY - 6 - random() * 6, 5, 9);
    }
  }
  brush.globalAlpha = 0.55;
  brush.fillStyle = "#6a3a1a";
  brush.fillRect(0, 158, 128, 34);
  brush.globalAlpha = 1;
  return canvas;
}

/* ------------------------------------------------------------------ */
/* Trunks, roots and beams                                              */
/* ------------------------------------------------------------------ */

// A gnarled tube through `points`: its radius runs from `start` to `end`,
// swelling and grooved like old wood (`groove` 0 is a smooth beam). Coloured
// `tint` ([red, green, blue], 1 as the wood's own texture). `closed`
// (optional) is the share of its length over which its first end rounds off,
// for ends that would show as a cut pipe, and `closedTo` how wide that end
// stays (0.04 of full if not given).
function gnarledTube(THREE, points, options) {
  const curve = new THREE.CatmullRomCurve3(points);
  const { segments, radial, start, end, groove, tint, seed } = options;
  const geometry = new THREE.TubeGeometry(curve, segments, 1, radial, false);
  const position = geometry.getAttribute("position");
  const colours = new Float32Array(position.count * 3);
  const centre = new THREE.Vector3();
  for (let ring = 0; ring <= segments; ring += 1) {
    const along = ring / segments;
    curve.getPointAt(along, centre);
    const swell = 1 + (fractalNoise(along * 7 + seed, seed * 1.7, 21, 2) - 0.5) * groove * 1.6;
    let radius = (start + (end - start) * Math.pow(along, 0.8)) * swell;
    if (options.closed !== undefined && along < options.closed) {
      const open = along / options.closed;
      let narrowest = 0.04;
      if (options.closedTo !== undefined) {
        narrowest = options.closedTo;
      }
      radius = radius * (narrowest + (1 - narrowest) * Math.sqrt(open * (2 - open)));
    }
    for (let step = 0; step <= radial; step += 1) {
      const index = ring * (radial + 1) + step;
      const angle = (step / radial) * TURN;
      const furrow = 1 + groove * (0.55 * Math.sin(angle * 4 + along * 5 + seed) + 0.35 * Math.sin(angle * 7 - along * 9 + seed * 2));
      const push = radius * furrow;
      position.setXYZ(
        index,
        centre.x + (position.getX(index) - centre.x) * push,
        centre.y + (position.getY(index) - centre.y) * push,
        centre.z + (position.getZ(index) - centre.z) * push,
      );
      const shade = 0.55 + 0.45 * Math.min(1.3, furrow);
      colours[index * 3] = tint[0] * shade;
      colours[index * 3 + 1] = tint[1] * shade;
      colours[index * 3 + 2] = tint[2] * shade;
    }
  }
  geometry.deleteAttribute("uv");
  geometry.computeVertexNormals();
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  return geometry;
}

// Gives a geometry one flat colour ([red, green, blue], 1 is untinted).
function tintGeometry(THREE, geometry, tint) {
  const count = geometry.getAttribute("position").count;
  const colours = new Float32Array(count * 3);
  for (let index = 0; index < count; index += 1) {
    colours.set(tint, index * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  return geometry;
}

const BARK_TINT = [0.86, 0.94, 0.84];
const METAL_TINT = [0.5, 0.6, 0.55];
const PLANK_TINT = [0.46, 0.44, 0.38];

// How finely tubes are cut on each quality.
function tubeDetail(quality) {
  return { trunk: countFor(quality, 20, 13, 8), root: countFor(quality, 12, 9, 6), trunkSides: countFor(quality, 15, 10, 6), rootSides: countFor(quality, 8, 6, 4) };
}

/* ------------------------------------------------------------------ */
/* The hull                                                             */
/* ------------------------------------------------------------------ */

// How far out the hull's skin is at `height` up it (0 to HULL_TOP).
function hullRadius(height) {
  const share = Math.min(1, Math.max(0, height / HULL_TOP));
  return HULL.radius * Math.pow(1 - Math.pow(share, 2.3), 0.5);
}

// A point on the hull (or `lift` metres off it) at `degrees` round it (0 is
// the right, 90 faces the camera) and `height` up it (0 to HULL_TOP).
function hullPoint(THREE, degrees, height, lift) {
  const angle = (degrees / 360) * TURN;
  const out = hullRadius(height) + lift * (1 - 0.75 * Math.pow(Math.max(0, height) / HULL_TOP, 6));
  const above = lift * Math.pow(Math.min(1, Math.max(0, height) / HULL_TOP), 3);
  return new THREE.Vector3(HULL.x + Math.cos(angle) * out, HULL.y + (height * HULL.height) / HULL_TOP + above, HULL.z + Math.sin(angle) * out);
}

// The dome's skin: a round grid, dented a little, its painted plates twice
// round it.
function addHullSkin(THREE, context) {
  const { group, random, quality } = context;
  const around = countFor(quality, 72, 48, 32);
  const rows = countFor(quality, 26, 16, 11);
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let row = 0; row <= rows; row += 1) {
    // Closer rows toward the top, where the dome curves over.
    const share = 1 - Math.pow(1 - row / rows, 1.6);
    const height = share * HULL_TOP;
    for (let step = 0; step <= around; step += 1) {
      const degrees = (step / around) * 360;
      const angle = (degrees / 360) * TURN;
      // Only ever inward, so the window and beams stay clear of the skin.
      const dent = -fractalNoise(Math.cos(angle) * 2.4 + 8, Math.sin(angle) * 2.4 + height * 0.5 + 8, 31, 3) * 0.4;
      const point = hullPoint(THREE, degrees, height, dent * (1 - share));
      positions.push(point.x, point.y, point.z);
      uvs.push((step / around) * 2 + 0.31, share);
      if (row < rows && step < around) {
        const first = row * (around + 1) + step;
        const next = first + around + 1;
        indices.push(first, next, first + 1, first + 1, next, next + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  tintGeometry(THREE, geometry, [1, 1, 1]);
  const colour = geometry.getAttribute("color");
  const position = geometry.getAttribute("position");
  for (let index = 0; index < position.count; index += 1) {
    // Darker near the damp ground and round the porch.
    const up = smoothStep(-0.5, 4, position.getY(index));
    const fromPorch = Math.hypot(position.getX(index) - PORCH.x, position.getZ(index) - PORCH.z, position.getY(index) - 1.6);
    const shade = (0.7 + 0.45 * up) * (0.55 + 0.45 * smoothStep(1.5, 4.5, fromPorch));
    colour.setXYZ(index, shade, shade, shade);
  }
  addWarmLight(geometry, 1.5);
  const skin = textureFrom(THREE, paintHullSkin(random));
  skin.wrapS = THREE.RepeatWrapping;
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: skin, vertexColors: true, roughness: 0.86, metalness: 0.05 }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
}

// A beam along the hull through [degrees, height] pairs.
function hullBeam(THREE, context, stops, radius, lift, tint) {
  const points = stops.map((stop) => {
    return hullPoint(THREE, stop[0], stop[1], lift);
  });
  const segments = Math.max(4, Math.round(tubeDetail(context.quality).trunk * 0.8));
  return gnarledTube(THREE, points, { segments, radial: 6, start: radius, end: radius, groove: 0.05, tint, seed: stops[0][0] });
}

// Evenly spaced [degrees, height] stops from one to another.
function stopsBetween(fromDegrees, fromHeight, toDegrees, toHeight, count) {
  const stops = [];
  for (let index = 0; index <= count; index += 1) {
    const share = index / count;
    stops.push([fromDegrees + (toDegrees - fromDegrees) * share, fromHeight + (toHeight - fromHeight) * share]);
  }
  return stops;
}

// The hull's frame: ribs over the dome, belts round it, and the big arched
// window with its cross braces. Adds the pieces to `parts` and the dark
// glass to the group.
function addHullFrame(THREE, context, parts) {
  const { group, quality } = context;
  for (const degrees of [-20, 12, 40, 106, 134, 164]) {
    parts.push(hullBeam(THREE, context, stopsBetween(degrees, 0, degrees, 8.4, 8), 0.15, 0.06, METAL_TINT));
  }
  for (const belt of [[2.75, 0.13], [4.35, 0.2]]) {
    parts.push(hullBeam(THREE, context, stopsBetween(-30, belt[0], 190, belt[0], 18), belt[1], 0.08, METAL_TINT));
  }
  // The window: low and wide, arched on top.
  const arch = [];
  for (let step = 0; step <= 12; step += 1) {
    const share = step / 12;
    arch.push([42 + share * 62, 4.4 + Math.pow(Math.sin(share * Math.PI), 0.55) * 2.75]);
  }
  parts.push(hullBeam(THREE, context, arch, 0.21, 0.12, METAL_TINT));
  for (const brace of [[52, 4.4, 62, 6.75], [62, 6.75, 73, 4.4], [73, 4.4, 86, 6.9], [86, 6.9, 97, 4.4]]) {
    parts.push(hullBeam(THREE, context, stopsBetween(brace[0], brace[1], brace[2], brace[3], 4), 0.1, 0.14, METAL_TINT));
  }
  parts.push(hullBeam(THREE, context, stopsBetween(48, 5.75, 99, 5.75, 6), 0.12, 0.16, METAL_TINT));
  for (const degrees of [57, 68, 79, 91]) {
    parts.push(hullBeam(THREE, context, stopsBetween(degrees, 4.4, degrees, 6.9, 3), 0.035, 0.05, METAL_TINT));
  }
  const glass = [];
  const indices = [];
  const columns = 14;
  for (let column = 0; column <= columns; column += 1) {
    const share = column / columns;
    const top = 4.4 + Math.pow(Math.sin(share * Math.PI), 0.55) * 2.75;
    for (let row = 0; row <= 3; row += 1) {
      const point = hullPoint(THREE, 42 + share * 62, 4.4 + (top - 4.4) * (row / 3), 0.05);
      glass.push(point.x, point.y, point.z);
      if (column < columns && row < 3) {
        const first = column * 4 + row;
        indices.push(first, first + 1, first + 4, first + 1, first + 5, first + 4);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(glass), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ color: "#0b1c1f", roughness: 0.35, side: THREE.DoubleSide });
  group.add(new THREE.Mesh(geometry, material));
  // An air vent low on the hull: a fat pipe with a slatted mouth.
  const vent = hullPoint(THREE, 97, 2.35, 0.1);
  const pipe = new THREE.CylinderGeometry(0.62, 0.62, 2.6, countFor(quality, 16, 12, 8));
  pipe.rotateZ(Math.PI / 2);
  pipe.translate(vent.x, vent.y, vent.z);
  pipe.deleteAttribute("uv");
  parts.push(tintGeometry(THREE, pipe, METAL_TINT));
  for (let slat = 0; slat < 7; slat += 1) {
    const bar = new THREE.BoxGeometry(0.07, 0.86, 0.1);
    bar.translate(vent.x - 0.9 + slat * 0.27, vent.y, vent.z + 0.6);
    bar.deleteAttribute("uv");
    parts.push(tintGeometry(THREE, bar, [0.22, 0.26, 0.24]));
  }
}

// The lamp over the channel: a drum on a bracket, a bright lens and a soft
// glow round it. Returns the glow sprites for the weather to thicken.
function addLamp(THREE, context, parts) {
  const { group, kit } = context;
  const aim = new THREE.Vector3(0.2, -0.24, 1).normalize();
  const along = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), aim);
  const drum = new THREE.CylinderGeometry(0.5, 0.4, 1.3, 14);
  drum.applyQuaternion(along);
  drum.translate(LAMP.x - aim.x * 0.72, LAMP.y - aim.y * 0.72, LAMP.z - aim.z * 0.72);
  drum.deleteAttribute("uv");
  parts.push(tintGeometry(THREE, drum, [0.4, 0.46, 0.42]));
  const rim = new THREE.TorusGeometry(0.48, 0.07, 6, 18);
  rim.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), aim));
  rim.translate(LAMP.x, LAMP.y, LAMP.z);
  rim.deleteAttribute("uv");
  parts.push(tintGeometry(THREE, rim, [0.6, 0.56, 0.44]));
  const bracket = [new THREE.Vector3(LAMP.x - 0.5, LAMP.y - 1.5, LAMP.z - 1.3), new THREE.Vector3(LAMP.x - 0.3, LAMP.y - 0.9, LAMP.z - 0.9), new THREE.Vector3(LAMP.x - 0.1, LAMP.y - 0.35, LAMP.z - 0.6)];
  parts.push(gnarledTube(THREE, bracket, { segments: 4, radial: 5, start: 0.11, end: 0.11, groove: 0, tint: METAL_TINT, seed: 2 }));
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.43, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.05, 0.5), fog: false }));
  lens.position.set(LAMP.x + aim.x * 0.02, LAMP.y + aim.y * 0.02, LAMP.z + aim.z * 0.02);
  lens.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), aim);
  group.add(lens);
  const texture = kit.puff(5);
  const glows = [];
  for (const glow of [[LAMP.x, LAMP.y, LAMP.z + 0.5, 4.6, "#ffb868", 0.4], [DOOR_LIGHT.x + 0.2, DOOR_LIGHT.y + 0.1, DOOR_LIGHT.z + 1.6, 6.4, "#ff9a4c", 0.26]]) {
    const material = new THREE.SpriteMaterial({ map: texture, color: glow[4], transparent: true, opacity: glow[5], blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const sprite = new THREE.Sprite(material);
    sprite.position.set(glow[0], glow[1], glow[2]);
    sprite.scale.set(glow[3], glow[3], 1);
    sprite.renderOrder = 4;
    group.add(sprite);
    glows.push({ material, opacity: glow[5] });
  }
  return glows;
}

// The porch: a crooked lean-to of old planks round a round doorway, with the
// lit room showing through. Adds the wood to `parts`.
function addPorch(THREE, context, parts) {
  const { group, random } = context;
  const place = new THREE.Matrix4().makeRotationY(PORCH.turn);
  place.setPosition(PORCH.x, PORCH.y, PORCH.z);
  const pieces = [];

  // One plank standing on (pointX, pointZ), its top pushed about a little.
  function plank(pointX, pointZ, width, height, thickness, lean, tint) {
    const board = new THREE.BoxGeometry(width, height, thickness, 1, 3, 1);
    const position = board.getAttribute("position");
    for (let index = 0; index < position.count; index += 1) {
      position.setXYZ(index, position.getX(index) + (random() - 0.5) * 0.04, position.getY(index) + (random() - 0.5) * 0.09, position.getZ(index) + (random() - 0.5) * 0.03);
    }
    board.computeVertexNormals();
    board.translate(0, height / 2 - 0.35, 0);
    board.rotateZ(lean);
    board.translate(pointX, 0, pointZ);
    board.deleteAttribute("uv");
    const shade = 0.75 + random() * 0.4;
    pieces.push(tintGeometry(THREE, board, [tint[0] * shade, tint[1] * shade, tint[2] * shade]));
  }

  // The front, with a gap for the doorway, then the two sides.
  for (const pointX of [-1.72, -1.42, 1.4, 1.68]) {
    plank(pointX, 0, 0.32, 3.05 + random() * 0.5, 0.12, (random() - 0.5) * 0.05, PLANK_TINT);
  }
  for (const side of [-1, 1]) {
    for (let step = 0; step < 6; step += 1) {
      plank(side * 1.86, -0.25 - step * 0.42, 0.12, 2.9 + random() * 0.55, 0.4, side * -0.03, PLANK_TINT);
    }
    plank(side * 2.02, 0.3, 0.2, 3.5, 0.2, side * -0.05, METAL_TINT);
  }
  // The roof: overlapping boards, ragged at the front.
  for (let board = 0; board < 11; board += 1) {
    const slab = new THREE.BoxGeometry(0.46, 0.1, 3.4 + random() * 0.8);
    slab.rotateX(0.1 + random() * 0.03);
    slab.rotateZ((random() - 0.5) * 0.16);
    slab.translate(-2.25 + board * 0.45, 3.02 + random() * 0.1 - Math.abs(board - 5) * 0.015, -0.7 + random() * 0.3);
    slab.deleteAttribute("uv");
    pieces.push(tintGeometry(THREE, slab, [0.42, 0.44, 0.38]));
  }
  const lintel = new THREE.BoxGeometry(4.5, 0.26, 0.26);
  lintel.rotateZ(0.03);
  lintel.translate(0, 2.86, 0.32);
  lintel.deleteAttribute("uv");
  pieces.push(tintGeometry(THREE, lintel, METAL_TINT));

  // The front wall round the doorway: a board with a round-topped hole.
  const wall = new THREE.Shape();
  wall.moveTo(-1.5, -0.3);
  wall.lineTo(1.5, -0.3);
  wall.lineTo(1.5, 2.9);
  wall.lineTo(-1.5, 2.9);
  wall.closePath();
  const hole = new THREE.Shape();
  const outline = doorOutline(0);
  hole.moveTo(outline[0][0], outline[0][1]);
  for (const point of outline.slice(1)) {
    hole.lineTo(point[0], point[1]);
  }
  hole.closePath();
  wall.holes.push(hole);
  const front = new THREE.ExtrudeGeometry(wall, { depth: 0.16, bevelEnabled: false });
  front.translate(0, 0, -0.12);
  front.deleteAttribute("uv");
  pieces.push(tintGeometry(THREE, front, [0.36, 0.34, 0.29]));
  // The hatch ring round the hole.
  const ring = doorOutline(0.06).map((point) => {
    return new THREE.Vector3(point[0], point[1], 0.06);
  });
  pieces.push(gnarledTube(THREE, ring, { segments: 26, radial: 6, start: 0.1, end: 0.1, groove: 0, tint: [0.62, 0.52, 0.4], seed: 1 }));
  // A step of planks down to the water.
  for (let board = 0; board < 5; board += 1) {
    const tread = new THREE.BoxGeometry(2.5 + random() * 0.4, 0.09, 0.34);
    tread.rotateY((random() - 0.5) * 0.08);
    tread.translate((random() - 0.5) * 0.15, -0.02 - board * 0.045, 0.35 + board * 0.37);
    tread.deleteAttribute("uv");
    pieces.push(tintGeometry(THREE, tread, [0.5, 0.46, 0.38]));
  }
  for (const piece of pieces) {
    piece.applyMatrix4(place);
    parts.push(piece);
  }
  // The lit room.
  const room = new THREE.PlaneGeometry(2.3, 2.75);
  room.translate(0, 1.2, -0.4);
  room.applyMatrix4(place);
  const lit = new THREE.MeshBasicMaterial({ map: textureFrom(THREE, paintDoorway(random)), color: new THREE.Color(0.95, 0.82, 0.7), fog: false });
  group.add(new THREE.Mesh(room, lit));
}

// The doorway's edge as [x, y] points, `outward` metres out from it: upright
// sides and a round top.
function doorOutline(outward) {
  const points = [[-0.86 - outward, -0.12]];
  for (let step = 0; step <= 12; step += 1) {
    const angle = Math.PI - (step / 12) * Math.PI;
    points.push([Math.cos(angle) * (0.94 + outward), 1.36 + Math.sin(angle) * (0.94 + outward)]);
  }
  points.push([0.86 + outward, -0.12]);
  return points;
}

/* ------------------------------------------------------------------ */
/* Trees                                                                */
/* ------------------------------------------------------------------ */

// A cluster of leaf cards round `centre`, added to `cards`: `count` cards
// within `width` and `height` metres, each about `size` across.
function addLeafCluster(THREE, random, cards, centre, count, width, height, size) {
  for (let card = 0; card < count; card += 1) {
    const offsetX = (random() - 0.5) * width;
    const offsetY = (random() - 0.5) * height;
    const offsetZ = (random() - 0.5) * width;
    const across = size * (0.7 + random() * 0.6);
    const leafCard = new THREE.PlaneGeometry(across, across * 0.8);
    leafCard.rotateX((random() - 0.5) * 1.5);
    leafCard.rotateY(random() * TURN);
    leafCard.translate(centre.x + offsetX, centre.y + offsetY, centre.z + offsetZ);
    // Lit as a rounded crown: up and outward, darker underneath.
    const normal = leafCard.getAttribute("normal");
    const length = Math.hypot(offsetX / width, offsetY / height + 0.75, offsetZ / width);
    for (let corner = 0; corner < normal.count; corner += 1) {
      normal.setXYZ(corner, offsetX / width / length, (offsetY / height + 0.75) / length, offsetZ / width / length);
    }
    const shade = 0.62 + 0.62 * (offsetY / height + 0.5) + random() * 0.15;
    tintGeometry(THREE, leafCard, [shade, shade, shade]);
    cards.push(leafCard);
  }
}

// The tree that has grown on top of the hull: a stout trunk leaning over the
// channel, its roots running down over the dome to the ground.
function addHullTree(THREE, context, wood, cards, hangPoints) {
  const { random, quality } = context;
  const detail = tubeDetail(quality);
  const foot = hullPoint(THREE, 150, 8.35, 0.1);
  const trunk = [
    new THREE.Vector3(foot.x, foot.y - 0.9, foot.z),
    new THREE.Vector3(foot.x - 0.2, foot.y + 1.3, foot.z + 0.2),
    new THREE.Vector3(foot.x + 0.5, foot.y + 3.4, foot.z + 0.4),
    new THREE.Vector3(foot.x + 0.1, foot.y + 6.2, foot.z),
  ];
  wood.push(gnarledTube(THREE, trunk, { segments: detail.trunk, radial: detail.trunkSides, start: 1.75, end: 0.75, groove: 0.2, tint: BARK_TINT, seed: 4 }));
  // Roots as [degrees, height] stops: the thick one arches over the window
  // and comes down by the porch, as in the picture.
  const roots = [
    { start: 0.72, end: 0.3, stops: [[120, 8.5], [86, 7.95], [58, 7.55], [33, 6.6], [21, 4.7], [17, 2.4], [15, -0.6]] },
    { start: 0.5, end: 0.2, stops: [[60, 8.65], [22, 8.0], [4, 6.6], [-4, 4.4], [2, 2.2], [-3, -0.6]] },
    { start: 0.46, end: 0.14, stops: [[90, 8.6], [44, 8.1], [30, 7.2], [36, 5.6], [29, 4.0], [32, 3.0]] },
    { start: 0.6, end: 0.3, stops: [[160, 8.4], [128, 7.6], [118, 6.0], [124, 4.0], [116, 2.0], [121, -0.6]] },
    { start: 0.55, end: 0.24, stops: [[185, 8.3], [156, 7.2], [146, 5.0], [152, 2.6], [146, -0.6]] },
    { start: 0.4, end: 0.12, stops: [[140, 8.4], [108, 7.8], [106, 6.4], [109, 5.0], [103, 3.6], [107, 2.4]] },
    { start: 0.5, end: 0.22, stops: [[20, 8.6], [-22, 7.6], [-30, 5], [-26, 2], [-30, -0.6]] },
  ];
  for (let index = 0; index < roots.length; index += 1) {
    const root = roots[index];
    const points = root.stops.map((stop) => {
      return hullPoint(THREE, stop[0], stop[1], root.start * 0.55);
    });
    wood.push(gnarledTube(THREE, points, { segments: detail.root + 6, radial: detail.rootSides, start: root.start, end: root.end, groove: 0.16, tint: BARK_TINT, seed: index * 3 + 5, closed: 0.08 }));
  }
  // Thin roots hanging free off the edges.
  for (const hang of [[36, 6.9, 2.6], [24, 7.2, 1.9], [70, 7.7, 1.2], [112, 7.6, 2.4], [6, 7.3, 2.2]]) {
    const top = hullPoint(THREE, hang[0], hang[1], 0.9);
    const points = [top, new THREE.Vector3(top.x + 0.25, top.y - hang[2] * 0.4, top.z + 0.35), new THREE.Vector3(top.x + 0.12, top.y - hang[2], top.z + 0.2)];
    wood.push(gnarledTube(THREE, points, { segments: 6, radial: 5, start: 0.13, end: 0.03, groove: 0.1, tint: BARK_TINT, seed: hang[0] }));
  }
  // Boughs with leaves, reaching out both ways over the hull.
  for (const bough of [[-5.5, 5.4, 1.6], [4.6, 4.3, 2.2], [7.6, 6.4, 0.4], [-8.5, 3.6, 2.5], [1.5, 7.6, 3]]) {
    const start = new THREE.Vector3(foot.x + 0.3, foot.y + 2.8, foot.z + 0.2);
    const end = new THREE.Vector3(foot.x + bough[0], foot.y + bough[1], foot.z + bough[2]);
    const middle = new THREE.Vector3((start.x + end.x) / 2, (start.y + end.y) / 2 + 0.9, (start.z + end.z) / 2);
    wood.push(gnarledTube(THREE, [start, middle, end], { segments: 8, radial: 6, start: 0.42, end: 0.1, groove: 0.12, tint: BARK_TINT, seed: bough[0] }));
    addLeafCluster(THREE, random, cards, end, countFor(quality, 20, 13, 8), 5.4, 1.9, 2.3);
    addLeafCluster(THREE, random, cards, middle, countFor(quality, 9, 6, 4), 4, 1.4, 2);
    hangPoints.push({ x: end.x, y: end.y - 0.4, z: end.z, reach: 4 });
  }
}

// A tree standing high on arching stilt roots, `height` metres to its fork.
// `options`: { x, z, height, radius, reach (how far the roots spread), lean:
// [x, z], roots, crowns: how many leaf clusters }.
function addStiltTree(THREE, context, land, options, wood, cards, hangPoints) {
  const { random, quality } = context;
  const detail = tubeDetail(quality);
  const { x, z, height, radius, reach } = options;
  const ground = Math.max(land.heightAt(x, z), WATER_LEVEL);
  const fork = height * 0.3;
  const trunk = [
    new THREE.Vector3(x - options.lean[0] * 0.1, ground - 0.4, z),
    new THREE.Vector3(x + options.lean[0] * 0.12, ground + fork * 1.25, z + options.lean[1] * 0.1),
    new THREE.Vector3(x + options.lean[0] * 0.55, ground + height * 0.65, z + options.lean[1] * 0.5),
    new THREE.Vector3(x + options.lean[0], ground + height, z + options.lean[1]),
  ];
  wood.push(gnarledTube(THREE, trunk, { segments: detail.trunk, radial: detail.trunkSides, start: radius, end: radius * 0.42, groove: 0.2, tint: BARK_TINT, seed: x, closed: 0.34, closedTo: 0.34 }));
  const spine = new THREE.CatmullRomCurve3(trunk);
  for (let root = 0; root < options.roots; root += 1) {
    const heading = (root / options.roots) * TURN + random() * 0.5;
    const out = reach * (0.65 + random() * 0.55);
    const start = fork * (0.85 + random() * 0.9);
    const footX = x + Math.cos(heading) * out;
    const footZ = z + Math.sin(heading) * out;
    const bend = heading + (random() - 0.5) * 0.7;
    const points = [
      spine.getPoint(0.2 + 0.3 * ((start / fork - 0.85) / 0.9)),
      new THREE.Vector3(x + Math.cos(bend) * out * 0.4, ground + start * 0.86, z + Math.sin(bend) * out * 0.4),
      new THREE.Vector3(x + Math.cos(bend) * out * 0.8, ground + start * 0.42, z + Math.sin(bend) * out * 0.8),
      new THREE.Vector3(footX, Math.min(land.heightAt(footX, footZ), WATER_LEVEL + 1.5) - 0.35, footZ),
    ];
    const thick = radius * (0.34 + random() * 0.24);
    wood.push(gnarledTube(THREE, points, { segments: detail.root, radial: detail.rootSides, start: thick, end: thick * 0.4, groove: 0.17, tint: BARK_TINT, seed: root + x, closed: 0.12 }));
    land.darkenAround(footX, footZ, 0.7, 0.35);
  }
  land.darkenAround(x, z, reach * 0.8, 0.5);
  for (let crown = 0; crown < options.crowns; crown += 1) {
    const heading = (crown / options.crowns) * TURN + random() * 0.9;
    const out = height * (0.22 + random() * 0.24);
    const start = new THREE.Vector3(x + options.lean[0] * 0.7, ground + height * (0.68 + random() * 0.2), z + options.lean[1] * 0.7);
    const end = new THREE.Vector3(x + options.lean[0] + Math.cos(heading) * out, ground + height * (0.88 + random() * 0.24), z + options.lean[1] + Math.sin(heading) * out);
    const middle = new THREE.Vector3((start.x + end.x) / 2, (start.y + end.y) / 2 + out * 0.12, (start.z + end.z) / 2);
    wood.push(gnarledTube(THREE, [start, middle, end], { segments: Math.max(4, detail.root - 5), radial: Math.max(4, detail.rootSides - 3), start: radius * 0.3, end: radius * 0.07, groove: 0.12, tint: BARK_TINT, seed: crown }));
    addLeafCluster(THREE, random, cards, end, countFor(quality, 20, 13, 8), out * 1.25, out * 0.4, out * 0.5);
    hangPoints.push({ x: end.x, y: end.y - out * 0.1, z: end.z, reach: out });
  }
}

// Every tree but the one on the hull.
function addTrees(THREE, context, land, wood, cards, hangPoints) {
  const trees = [
    // The two that frame the view.
    { x: 14.2, z: -16.2, height: 12, radius: 1.35, reach: 4.6, lean: [-0.8, 0.5], roots: 10, crowns: 6 },
    { x: -19, z: -19.5, height: 13, radius: 1.2, reach: 4, lean: [1.6, 0.6], roots: 8, crowns: 6 },
    // Leaning over the channel on the right, where a phone sees them.
    { x: 9.6, z: -31.5, height: 9.6, radius: 0.36, reach: 1.5, lean: [-3.1, 0.6], roots: 5, crowns: 6 },
    { x: 11.6, z: -33.5, height: 11.5, radius: 0.42, reach: 1.7, lean: [0.9, 0], roots: 5, crowns: 7 },
    { x: 19, z: -31, height: 13.5, radius: 0.9, reach: 3.4, lean: [-1.4, 0.4], roots: 7, crowns: 6 },
    // Farther up the channel, softer in the mist.
    { x: -4.5, z: -51, height: 12, radius: 0.5, reach: 2.4, lean: [2.4, 0], roots: 6, crowns: 6 },
    { x: 12.5, z: -54, height: 15, radius: 0.7, reach: 3.2, lean: [-2.6, 0], roots: 7, crowns: 7 },
  ];
  for (const tree of trees) {
    addStiltTree(THREE, context, land, tree, wood, cards, hangPoints);
  }
}

/* ------------------------------------------------------------------ */
/* Small plants                                                         */
/* ------------------------------------------------------------------ */

// Lights a leaf material's undersides like its tops: moonlight comes through
// thin leaves, and turned away they would be black.
function lightThrough(material) {
  const earlier = material.onBeforeCompile;
  let earlierKey = "still";
  if (Object.prototype.hasOwnProperty.call(material, "customProgramCacheKey")) {
    earlierKey = material.customProgramCacheKey();
  }
  material.onBeforeCompile = function addLightThrough(shader, renderer) {
    earlier.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", [
      "vec3 normal = normalize(vNormal);",
      "vec3 nonPerturbedNormal = normal;",
    ].join("\n"));
  };
  material.customProgramCacheKey = function cacheKey() {
    return "fishing-leaf-" + earlierKey;
  };
  return material;
}

// One bent strip of leaf from the plant sheet, growing out from the origin.
// `options`: { cell (from SHEET), heading, length, width, rise (how steeply
// it leaves the ground, radians), droop (how far it bends over), pieces,
// isAlong (true if the picture grows left to right), stalk (metres of bare
// stalk below the leaf), hang (how far the leaf tips over where it leaves
// its stalk, radians) }.
function leafStrip(THREE, options) {
  const { cell, heading, length, width, pieces } = options;
  const positions = [];
  const normals = [];
  const uvs = [];
  const colours = [];
  const indices = [];
  const outX = Math.cos(heading);
  const outZ = Math.sin(heading);
  let out = Math.cos(options.rise) * options.stalk;
  let up = Math.sin(options.rise) * options.stalk;
  for (let step = 0; step <= pieces; step += 1) {
    const along = step / pieces;
    const angle = options.rise - options.hang - options.droop * along;
    if (step > 0) {
      out = out + Math.cos(angle) * (length / pieces);
      up = up + Math.sin(angle) * (length / pieces);
    }
    for (const side of [-1, 1]) {
      positions.push(outX * out - outZ * side * width * 0.5, up, outZ * out + outX * side * width * 0.5);
      normals.push(-outX * Math.sin(angle) * 0.6, 0.85, -outZ * Math.sin(angle) * 0.6);
      const across = (side + 1) / 2;
      if (options.isAlong) {
        uvs.push(cell[0] + (cell[2] - cell[0]) * along, cell[1] + (cell[3] - cell[1]) * across);
      } else {
        uvs.push(cell[0] + (cell[2] - cell[0]) * across, cell[1] + (cell[3] - cell[1]) * along);
      }
      const shade = 0.55 + 0.6 * along;
      colours.push(shade, shade, shade);
    }
    if (step < pieces) {
      const first = step * 2;
      indices.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setIndex(indices);
  return geometry;
}

// A fern: fronds arching out all round, about a metre tall at scale 1.
function makeFern(THREE, random, fronds) {
  const parts = [];
  for (let frond = 0; frond < fronds; frond += 1) {
    const heading = (frond / fronds) * TURN + random() * 0.5;
    parts.push(leafStrip(THREE, { cell: SHEET.frond, heading, length: 1.25 + random() * 0.5, width: 0.42 + random() * 0.12, rise: 1.05 + random() * 0.3, droop: 1.2 + random() * 0.5, pieces: 4, isAlong: true, stalk: 0.05, hang: 0 }));
  }
  return joinGeometries(THREE, parts);
}

// A clump of big heart leaves on long stalks, about 1.4 m tall at scale 1.
function makeBigLeafPlant(THREE, random, leaves) {
  const parts = [];
  for (let leaf = 0; leaf < leaves; leaf += 1) {
    const heading = (leaf / leaves) * TURN + random() * 0.7;
    const rise = 1.0 + random() * 0.35;
    const stalk = 0.6 + random() * 0.75;
    parts.push(leafStrip(THREE, { cell: SHEET.leaf, heading, length: 0.7 + random() * 0.35, width: 0.62 + random() * 0.25, rise, droop: 0.7 + random() * 0.4, pieces: 3, isAlong: false, stalk, hang: 1.35 + random() * 0.5 }));
    const stem = gnarledTube(THREE, [new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.cos(heading) * Math.cos(rise) * stalk * 0.45, Math.sin(rise) * stalk * 0.55, Math.sin(heading) * Math.cos(rise) * stalk * 0.45), new THREE.Vector3(Math.cos(heading) * Math.cos(rise) * stalk * 1.05, Math.sin(rise) * stalk * 1.05, Math.sin(heading) * Math.cos(rise) * stalk * 1.05)], { segments: 3, radial: 3, start: 0.025, end: 0.018, groove: 0, tint: [0.8, 0.9, 0.8], seed: leaf });
    // Every point of the stem takes the green of the strap leaf.
    const count = stem.getAttribute("position").count;
    const uvs = new Float32Array(count * 2);
    for (let index = 0; index < count; index += 1) {
      uvs[index * 2] = 0.2;
      uvs[index * 2 + 1] = 0.135;
    }
    stem.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    parts.push(stem);
  }
  return joinGeometries(THREE, parts);
}

// A rosette of strap leaves (the plants that perch on the hull and roots).
function makeRosette(THREE, random, leaves) {
  const parts = [];
  for (let leaf = 0; leaf < leaves; leaf += 1) {
    const heading = (leaf / leaves) * TURN + random() * 0.4;
    parts.push(leafStrip(THREE, { cell: SHEET.strap, heading, length: 0.8 + random() * 0.5, width: 0.24, rise: 0.75 + random() * 0.6, droop: 0.9 + random() * 0.5, pieces: 3, isAlong: true, stalk: 0, hang: 0 }));
  }
  return joinGeometries(THREE, parts);
}

// A sprig of blue flowers: two crossed upright cards.
function makeFlowers(THREE) {
  const parts = [];
  for (const heading of [0.3, 1.9]) {
    parts.push(leafStrip(THREE, { cell: SHEET.flower, heading, length: 0.62, width: 0.3, rise: 1.5, droop: 0.1, pieces: 1, isAlong: false, stalk: 0, hang: 0 }));
  }
  const geometry = joinGeometries(THREE, parts);
  geometry.getAttribute("color").array.fill(0.95);
  return geometry;
}

// Whether a big plant may stand at a point: on dry land, near the water, out
// of the play lane and off the hull and its porch.
function isPlantSpot(land, pointX, pointZ) {
  const height = land.heightAt(pointX, pointZ);
  if (height < WATER_LEVEL + 0.12 || height > 4 || isInPlayLane(pointX, pointZ)) {
    return false;
  }
  // Nothing big where other players stand and cast from.
  if (pointZ > -9 && Math.abs(pointX) < 9.5) {
    return false;
  }
  if (Math.hypot(pointX - HULL.x, pointZ - HULL.z) < HULL.radius + 0.4) {
    return false;
  }
  return Math.hypot(pointX - PORCH.x, pointZ - PORCH.z) > 2.6;
}

// Scatters `count` of a plant over the banks (thinner with distance, so more
// stand where they are seen) and returns the items for placeMany.
function scatterPlants(THREE, context, land, count, smallest, largest, clumpSeed) {
  const { random } = context;
  const spots = pickSpots(random, count, { minimumX: -30, maximumX: 30, nearZ: -2.2, farZ: -60 }, function isGood(pointX, pointZ) {
    if (Math.abs(pointX) > 6 - pointZ * 0.95 || random() > 1.15 + pointZ / 70) {
      return false;
    }
    if (fractalNoise(pointX * 0.3, pointZ * 0.3, clumpSeed, 2) < 0.44) {
      return false;
    }
    return isPlantSpot(land, pointX, pointZ);
  });
  return spots.map((spot) => {
    const size = smallest + random() * (largest - smallest);
    return { x: spot.x, y: land.heightAt(spot.x, spot.z) - 0.05, z: spot.z, scale: size, rotation: random() * TURN, colour: shadeColour(THREE, 0.8 + random() * 0.4) };
  });
}

// Plants perched on the hull and its roots: [degrees, height, size].
const HULL_PERCHES = [
  [104, 7.6, 1.2], [70, 7.75, 1.3], [48, 7.7, 1.1], [30, 7.3, 1.3], [16, 6.6, 1], [10, 4.4, 1.1], [23, 3.9, 0.9], [128, 7.2, 1.3],
  [86, 4.5, 0.8], [62, 4.45, 0.7], [112, 3.2, 0.9], [90, 3.1, 0.8], [140, 5.4, 1.1], [58, 3.1, 0.7], [44, 4.5, 0.8], [2, 7.1, 1.2],
];

// All the small plants: ferns, big leaves, rosettes and flowers from the one
// sheet, the vines hanging from every bough, and grass on the mounds.
function addPlants(THREE, context, land, hangPoints) {
  const { group, random, quality, settings, sway } = context;
  const sheet = textureFrom(THREE, paintPlantSheet(random));
  const material = lightThrough(makeCardMaterial(THREE, sheet, sway, 0.02, "morass-plants"));

  const ferns = scatterPlants(THREE, context, land, countFor(quality, 170, 90, 34), 0.6, 1.5, 11);
  const leaves = scatterPlants(THREE, context, land, countFor(quality, 60, 34, 14), 0.6, 1.3, 23);
  // A few placed by hand: the big leaves on the right in the picture, and
  // ferns at each side of the view.
  for (const spot of [[8.4, -13.8, 1.25], [10.4, -11.4, 1.1], [7.6, -27.2, 1.7], [-9.4, -12.8, 1.15], [6.9, -29.4, 1.3]]) {
    leaves.push({ x: spot[0], y: land.heightAt(spot[0], spot[1]) - 0.05, z: spot[1], scale: spot[2], rotation: random() * TURN });
  }
  for (const spot of [[10.4, -4.6, 0.9], [-10.2, -4.4, 0.95], [-11, -6.4, 1.3], [11.2, -6.8, 1.2], [-2.3, -30.2, 0.8], [-8.2, -26, 1.1]]) {
    ferns.push({ x: spot[0], y: land.heightAt(spot[0], spot[1]) - 0.05, z: spot[1], scale: spot[2], rotation: random() * TURN });
  }
  // Low ones on the bank in front, beside where the player stands.
  for (const spot of [[-4.6, -2.3, 0.4], [4.9, -2.5, 0.42], [-3.7, -1.5, 0.3], [6.2, -1.9, 0.5], [-6.3, -2, 0.5]]) {
    ferns.push({ x: spot[0], y: land.heightAt(spot[0], spot[1]) - 0.03, z: spot[1], scale: spot[2], rotation: random() * TURN });
  }
  const rosettes = [];
  for (const perch of HULL_PERCHES) {
    const point = hullPoint(THREE, perch[0], perch[1], 0.35);
    rosettes.push({ x: point.x, y: point.y, z: point.z, scale: perch[2], rotation: random() * TURN, tiltX: 0.35 });
  }
  const flowers = scatterPlants(THREE, context, land, countFor(quality, 210, 120, 60), 0.7, 1.35, 41);
  // Clusters of flowers by the near water, where they are seen best.
  for (let index = 0; index < countFor(quality, 46, 30, 18); index += 1) {
    let side = 1;
    if (index % 2 === 0) {
      side = -1;
    }
    const pointX = side * (6.8 + random() * 3.6);
    const pointZ = -3.2 - random() * 5;
    if (land.heightAt(pointX, pointZ) > WATER_LEVEL + 0.1) {
      flowers.push({ x: pointX, y: land.heightAt(pointX, pointZ) - 0.04, z: pointZ, scale: 0.6 + random() * 0.45, rotation: random() * TURN });
    }
  }
  for (let index = 0; index < countFor(quality, 60, 40, 24); index += 1) {
    let side = 1;
    if (index % 2 === 0) {
      side = -1;
    }
    // Gathered in loose drifts.
    const pointX = side * (2.2 + (index % 3) * 1.5 + random() * random() * 1.6);
    const pointZ = -1.7 - random() * 1.7;
    flowers.push({ x: pointX, y: land.heightAt(pointX, pointZ) - 0.02, z: pointZ, scale: 0.26 + random() * 0.22, rotation: random() * TURN });
  }
  placeMany(THREE, group, makeFern(THREE, random, countFor(quality, 9, 8, 6)), material, ferns).receiveShadow = true;
  placeMany(THREE, group, makeBigLeafPlant(THREE, random, countFor(quality, 6, 5, 4)), material, leaves).receiveShadow = true;
  placeMany(THREE, group, makeRosette(THREE, random, countFor(quality, 9, 7, 6)), material, rosettes);
  placeMany(THREE, group, makeFlowers(THREE), material, flowers);

  // Vines: upright cards hung under the boughs, joined into one.
  const vines = [];
  const perBough = countFor(quality, 6, 4, 3);
  for (const bough of hangPoints) {
    for (let vine = 0; vine < perBough; vine += 1) {
      const length = 1.6 + random() * 3.2;
      const card = new THREE.PlaneGeometry(0.75 + random() * 0.4, length);
      const uv = card.getAttribute("uv");
      for (let index = 0; index < uv.count; index += 1) {
        uv.setXY(index, SHEET.vine[0] + uv.getX(index) * (SHEET.vine[2] - SHEET.vine[0]), SHEET.vine[1] + uv.getY(index) * (SHEET.vine[3] - SHEET.vine[1]));
      }
      card.rotateY((random() - 0.5) * 1.6);
      card.translate(bough.x + (random() - 0.5) * bough.reach, bough.y - length / 2 + random() * 0.5, bough.z + (random() - 0.5) * bough.reach);
      const shade = 0.7 + random() * 0.4;
      vines.push(tintGeometry(THREE, card, [shade, shade, shade]));
    }
  }
  group.add(new THREE.Mesh(joinGeometries(THREE, vines), lightThrough(makeCardMaterial(THREE, sheet, null, 0, ""))));

  // Grass over the mounds, and tufts along the top of the hull.
  const tuft = makeTuftGeometry(THREE, random, { bladeCount: 7, height: 1, width: 0.05, spread: 0.12, lean: 0.75, baseColour: settings.tuftBase, tipColour: settings.tuftTip });
  const tufts = [];
  const grassSpots = pickSpots(random, countFor(quality, 400, 230, 70), { minimumX: -26, maximumX: 26, nearZ: -6, farZ: -46 }, function isOnMound(pointX, pointZ) {
    return land.heightAt(pointX, pointZ) > context.terrain.heightAt(pointX, pointZ) + 0.05 && isPlantSpot(land, pointX, pointZ);
  });
  for (const spot of grassSpots) {
    const size = 0.35 + random() * 0.4;
    tufts.push({ x: spot.x, y: land.heightAt(spot.x, spot.z) - 0.03, z: spot.z, scale: size, rotation: random() * TURN, colour: shadeColour(THREE, 0.75 + random() * 0.45) });
  }
  for (let index = 0; index < countFor(quality, 110, 60, 20); index += 1) {
    const point = hullPoint(THREE, random() * 170, 7.2 + random() * 1.6, 0.02);
    tufts.push({ x: point.x, y: point.y, z: point.z, scale: 0.25 + random() * 0.3, rotation: random() * TURN, colour: shadeColour(THREE, 0.8 + random() * 0.4) });
  }
  for (let index = 0; index < countFor(quality, 70, 36, 12); index += 1) {
    // Along the belt under the window.
    const point = hullPoint(THREE, 20 + random() * 140, 4.5, 0.14);
    tufts.push({ x: point.x, y: point.y, z: point.z, scale: 0.16 + random() * 0.16, rotation: random() * TURN, colour: shadeColour(THREE, 0.9 + random() * 0.4) });
  }
  placeMany(THREE, group, tuft, makeGrassMaterial(THREE, sway, 0.1, "grass"), tufts);
}

/* ------------------------------------------------------------------ */
/* Distance                                                             */
/* ------------------------------------------------------------------ */

// The far jungle: three curved walls of painted trees round the head of the
// channel, each deeper in the mist, lower in the middle so the sky opens
// over the water.
function addJungleWalls(THREE, context) {
  const { group, random } = context;
  const texture = textureFrom(THREE, paintJungleWall(random));
  texture.wrapS = THREE.RepeatWrapping;
  const parts = [];
  const columns = 28;
  const walls = [
    { distance: 66, side: 21, middle: 9.5, tiles: 2.4, shift: 0.15, shade: 0.75 },
    { distance: 88, side: 29, middle: 17, tiles: 2.8, shift: 0.62, shade: 0.9 },
    { distance: 116, side: 40, middle: 29, tiles: 3, shift: 0.35, shade: 1 },
  ];
  for (const wall of walls) {
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    for (let column = 0; column <= columns; column += 1) {
      const across = (column / columns) * 2 - 1;
      const angle = across * 1.2;
      const height = wall.middle + (wall.side - wall.middle) * smoothStep(0.06, 0.5, Math.abs(across + 0.02));
      const pointX = Math.sin(angle) * wall.distance;
      const pointZ = -Math.cos(angle) * wall.distance;
      positions.push(pointX, -1.5, pointZ, pointX, height, pointZ);
      normals.push(0, 0.8, 0.6, 0, 0.8, 0.6);
      const along = (column / columns) * wall.tiles + wall.shift;
      uvs.push(along, 0.01, along, 0.99);
      if (column < columns) {
        const first = column * 2;
        indices.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
    geometry.setIndex(indices);
    parts.push(tintGeometry(THREE, geometry, [wall.shade, wall.shade, wall.shade]));
  }
  group.add(new THREE.Mesh(joinGeometries(THREE, parts), makeCardMaterial(THREE, texture, null, 0, "")));
}

// A weathered crag: a rock cut into rough shelves with cracks and knobs
// (unit size, -1 to 1; smooth normals, so its light comes out soft).
function makeCragGeometry(THREE, seed, detail) {
  const geometry = makeRockGeometry(THREE, seed, detail, 0.9);
  const position = geometry.getAttribute("position");
  for (let index = 0; index < position.count; index += 1) {
    const pointX = position.getX(index);
    const pointY = position.getY(index);
    const pointZ = position.getZ(index);
    const broad = fractalNoise(pointX * 2.1 + 7, pointZ * 2.1 + 7, seed + 2, 2);
    // Shelves: the height snaps toward steps that wander round the rock.
    const steps = (pointY + broad * 0.5) * 3.2;
    const shelf = Math.abs((steps - Math.floor(steps)) * 2 - 1);
    const crack = Math.abs(fractalNoise(pointX * 3.4 + pointY * 1.3 + 30, pointZ * 3.4 - pointY * 0.9 + 30, seed + 8, 3) - 0.5) * 2;
    const push = 0.84 + shelf * 0.2 + Math.min(0.3, crack) * 0.55;
    position.setXYZ(index, pointX * push, pointY * (0.94 + crack * 0.12), pointZ * push);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// The dark crag on the right bank with a ledge jutting out over the channel,
// and mossy boulders along both banks.
function addCrags(THREE, context, land) {
  const { group, settings, quality, textures } = context;
  const material = makeStoneMaterial(THREE, { map: textures.rock, mossMap: textures.moss, mossAmount: 0.9, mossStart: 0.55, scale: 0.3, strata: 0.15, wetBand: 1, colour: "#f4ffff", roughness: 0.9, isLow: quality === "low" }, context.wetness).material;
  const rock = makeCragGeometry(THREE, settings.seed + 3, countFor(quality, 5, 4, 2));
  const rocks = [];
  // [x, z, half width, half height, half depth, turn, tilt, height off the ground]
  const stones = [
    [18.5, -41, 6, 5.2, 4, 0.4, 0.05, 1.4], [13.6, -40, 4.2, 1.7, 3, 1.1, 0.16, 4.6], [12.4, -41, 2.8, 3.4, 2.6, 2.2, 0, 0.9],
    [24.5, -33, 5, 4.4, 4.4, 0.9, 0, 1], [8.4, -36.5, 2, 1.2, 1.8, 0.2, 0, 0], [7.2, -26.6, 1.3, 0.7, 1.1, 2, 0, -0.1], [8.9, -24.8, 1.7, 1, 1.3, 0.6, 0, -0.1],
    [9.6, -16.6, 1.5, 0.8, 1.2, 1.4, 0, -0.1], [8.7, -9.9, 0.8, 0.5, 0.7, 0.4, 0, -0.1], [-9.4, -10.4, 1, 0.6, 0.8, 2.4, 0, -0.1],
    [-9, -19.6, 1.4, 0.8, 1.2, 0.8, 0, -0.1], [-0.7, -31.4, 1.1, 0.7, 0.9, 1.9, 0, 0], [-1.6, -33.6, 1.5, 1.1, 1.2, 0.3, 0, 0],
    [-25, -26, 3.4, 3, 3, 0.3, 0, 0.4], [1.6, -50, 2.4, 1.6, 1.8, 0.7, 0, 0],
  ];
  for (const item of stones) {
    const ground = Math.max(land.heightAt(item[0], item[1]), WATER_LEVEL);
    rocks.push({ x: item[0], y: ground + item[7], z: item[1], sx: item[2], sy: item[3], sz: item[4], rotation: item[5], tiltZ: item[6] });
    land.darkenAround(item[0], item[1], item[2] * 1.15, 0.4);
  }
  const mesh = placeMany(THREE, group, rock, material, rocks);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
}

// Bushes: low heaps of leaf cards that close the gaps along the banks.
function addBushes(THREE, context, land, cards) {
  const { random, quality } = context;
  // [x, z, width, height]
  const bushes = [
    [-22, -24, 6, 3.4], [-24.5, -30, 7, 4.4], [-20.5, -17, 4.4, 2.6], [-21, -36, 6, 4], [-14.5, -11.5, 3.2, 1.5], [18.6, -20, 5, 3],
    [21, -26, 6, 3.6], [14.6, -27, 3.4, 1.7], [18, -12, 4, 2], [10.2, -38, 3.6, 2], [-3, -54, 6, 2.6], [8, -57, 6, 3], [-12, -52, 7, 3.6], [16.5, -52, 7, 4],
  ];
  for (const bush of bushes) {
    const ground = Math.max(land.heightAt(bush[0], bush[1]), WATER_LEVEL);
    const centre = new THREE.Vector3(bush[0], ground + bush[3] * 0.4, bush[1]);
    addLeafCluster(THREE, random, cards, centre, countFor(quality, 22, 14, 8), bush[2], bush[3], bush[2] * 0.36);
    land.darkenAround(bush[0], bush[1], bush[2] * 0.6, 0.4);
  }
}

/* ------------------------------------------------------------------ */
/* Light on the water, and fireflies                                    */
/* ------------------------------------------------------------------ */

// The end of the two small shaders here, as the standard materials do it.
const GLOW_SHADER_END = [
  "#include <tonemapping_fragment>",
  "#include <colorspace_fragment>",
].join("\n");

// Shader lines that put a point of the water's surface on the screen, with the
// depth of a point a little above it: rain raises waves that would otherwise
// cut through what is laid on the water.
const ON_WATER_POSITION = [
  "  vec4 surfacePlace = projectionMatrix * viewMatrix * vec4(surfacePoint, 1.0);",
  "  vec4 raisedPlace = projectionMatrix * viewMatrix * vec4(surfacePoint + vec3(0.0, 0.3, 0.0), 1.0);",
  "  gl_Position = vec4(surfacePlace.xy, raisedPlace.z / raisedPlace.w * surfacePlace.w, surfacePlace.w);",
].join("\n");

// The lamp and the doorway mirrored in the still water: two long streaks
// laid on the surface. The shader works out where each belongs for wherever
// the camera is, so they stay under their lights when it slides sideways.
function addReflections(THREE, context, uniforms) {
  const { group } = context;
  const positions = [];
  const lights = [];
  const looks = [];
  const indices = [];
  const pieces = 24;
  // [light, width, brightness, how far the streak reaches past the mirror
  // point each way, as shares of the way to the light]
  const streaks = [[LAMP, 0.62, 0.62, 0.16, 0.36], [DOOR_LIGHT, 0.85, 0.75, 0.2, 0.34]];
  for (let index = 0; index < streaks.length; index += 1) {
    const streak = streaks[index];
    const first = positions.length / 3;
    for (let step = 0; step <= pieces; step += 1) {
      for (const side of [-1, 1]) {
        positions.push(side, step / pieces, index);
        lights.push(streak[0].x, streak[0].y, streak[0].z);
        looks.push(streak[1], streak[2], streak[3], streak[4]);
      }
      if (step < pieces) {
        const corner = first + step * 2;
        indices.push(corner, corner + 1, corner + 2, corner + 1, corner + 3, corner + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("lightAt", new THREE.BufferAttribute(new Float32Array(lights), 3));
  geometry.setAttribute("streakLook", new THREE.BufferAttribute(new Float32Array(looks), 4));
  geometry.setIndex(indices);
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: [
      "attribute vec3 lightAt;",
      "attribute vec4 streakLook;",
      "varying vec3 streakPoint;",
      "varying vec2 streakPlace;",
      "varying float streakBright;",
      "varying float streakKind;",
      "void main() {",
      "  vec2 toward = lightAt.xz - cameraPosition.xz;",
      "  float eyeHeight = max(0.4, cameraPosition.y - (" + WATER_LEVEL.toFixed(2) + "));",
      "  float mirror = eyeHeight / (eyeHeight + lightAt.y - (" + WATER_LEVEL.toFixed(2) + "));",
      "  float share = mirror + mix(-streakLook.z * mirror * 2.0, streakLook.w, position.y);",
      "  vec2 across = normalize(vec2(-toward.y, toward.x));",
      "  vec2 ground = cameraPosition.xz + toward * share + across * position.x * streakLook.x * (0.5 + share);",
      "  streakPoint = vec3(ground.x, " + (WATER_LEVEL + 0.05).toFixed(2) + ", ground.y);",
      "  streakPlace = vec2(position.x, (share - mirror) / mix(streakLook.z * mirror * 2.0, streakLook.w, step(mirror, share)));",
      "  streakBright = streakLook.y;",
      "  streakKind = position.z;",
      "  vec3 surfacePoint = streakPoint;",
      ON_WATER_POSITION,
      "}",
    ].join("\n"),
    fragmentShader: [
      "uniform float glowTime;",
      "uniform float glowRough;",
      "varying vec3 streakPoint;",
      "varying vec2 streakPlace;",
      "varying float streakBright;",
      "varying float streakKind;",
      "void main() {",
      // Slow ripples pull the streak about and break it into bars.
      "  float bars = sin(streakPoint.z * 7.0 + glowTime * 1.3 + sin(streakPoint.x * 3.0 + glowTime * 0.7) * 1.4);",
      "  float bend = 0.22 * sin(streakPoint.z * 3.1 - glowTime * 0.9) + 0.14 * bars;",
      "  float across = streakPlace.x + bend * (0.5 + glowRough);",
      "  float core = exp(-across * across * 7.0) * (1.0 - smoothstep(0.7, 1.0, abs(streakPlace.x)));",
      "  float along = exp(-streakPlace.y * streakPlace.y * 3.2) * (1.0 - smoothstep(0.75, 1.0, abs(streakPlace.y)));",
      "  float broken = mix(0.72 + 0.28 * bars, 0.5 + 0.5 * bars, glowRough);",
      "  vec3 colour = mix(vec3(1.0, 0.66, 0.33), vec3(1.0, 0.5, 0.2), streakKind);",
      "  gl_FragColor = vec4(colour * core * along * broken * streakBright * (1.0 - 0.45 * glowRough), 1.0);",
      GLOW_SHADER_END,
      "}",
    ].join("\n"),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  group.add(mesh);
}

// The dark shapes the hull and the nearest trees throw in the water: the
// mirror image of each, laid on the surface. As with the lights, the shader
// works out where the picture falls for wherever the camera is.
function addDarkReflections(THREE, context) {
  const { group } = context;
  const hullRows = [];
  for (let row = 0; row <= 10; row += 1) {
    const height = (row / 10) * HULL_TOP;
    hullRows.push([(height * HULL.height) / HULL_TOP, hullRadius(height) + 0.5]);
  }
  // Each shape stands at (x, z) and is a list of [height, half width].
  const shapes = [
    { x: HULL.x, z: HULL.z + 4, rows: hullRows },
    { x: 14, z: -16.5, rows: [[0, 5.5], [2, 5], [4, 3.6], [6, 2.4], [8, 2.6], [10, 5], [12, 6], [14, 3]] },
    { x: -18, z: -19.5, rows: [[0, 5], [2, 4.4], [4, 3], [6, 2], [8, 2.4], [10, 5], [12, 6], [14, 3]] },
    { x: 11, z: -33, rows: [[0, 7], [2, 5], [4, 2], [6, 1.6], [7, 4.6], [9, 6.4], [11, 5], [12.5, 2]] },
  ];
  const positions = [];
  const sides = [];
  const indices = [];
  for (const shape of shapes) {
    const first = sides.length / 3;
    for (let row = 0; row < shape.rows.length; row += 1) {
      for (const side of [-1, 0, 1]) {
        positions.push(shape.x, shape.rows[row][0], shape.z);
        sides.push(side, shape.rows[row][1], row / (shape.rows.length - 1));
      }
      if (row < shape.rows.length - 1) {
        const corner = first + row * 3;
        indices.push(corner, corner + 1, corner + 3, corner + 1, corner + 4, corner + 3);
        indices.push(corner + 1, corner + 2, corner + 4, corner + 2, corner + 5, corner + 4);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("side", new THREE.BufferAttribute(new Float32Array(sides), 3));
  geometry.setIndex(indices);
  const material = new THREE.ShaderMaterial({
    vertexShader: [
      // Which side of the middle, half width, and how far up the shape (0 to 1).
      "attribute vec3 side;",
      "varying vec2 shapePlace;",
      "void main() {",
      "  vec2 toward = position.xz - cameraPosition.xz;",
      "  float eyeHeight = max(0.4, cameraPosition.y - (" + WATER_LEVEL.toFixed(2) + "));",
      "  float share = eyeHeight / (eyeHeight + position.y);",
      "  vec2 across = normalize(vec2(-toward.y, toward.x));",
      "  vec2 ground = cameraPosition.xz + (toward + across * side.x * side.y) * share;",
      "  shapePlace = side.xz;",
      "  vec3 surfacePoint = vec3(ground.x, " + (WATER_LEVEL + 0.03).toFixed(2) + ", ground.y);",
      ON_WATER_POSITION,
      "}",
    ].join("\n"),
    fragmentShader: [
      "varying vec2 shapePlace;",
      "void main() {",
      "  float edge = 1.0 - smoothstep(0.2, 1.0, abs(shapePlace.x));",
      // Clear at the foot, lost in the ripples well before the top.
      "  float shade = edge * 0.6 * (1.0 - smoothstep(0.1, 0.95, shapePlace.y));",
      "  gl_FragColor = vec4(vec3(0.004, 0.016, 0.02), shade);",
      "}",
    ].join("\n"),
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  group.add(mesh);
}

// Fireflies over the banks and the edges of the water: small soft specks
// that wander and blink. All of them are one mesh, moved in its shader.
function addFireflies(THREE, context, land, uniforms) {
  const { group, random, quality } = context;
  const centres = [];
  const corners = [];
  const phases = [];
  const indices = [];
  const count = countFor(quality, 34, 24, 14);
  for (let fly = 0; fly < count; fly += 1) {
    let side = 1;
    if (fly % 2 === 0) {
      side = -1;
    }
    const pointZ = -7 - random() * 26;
    const pointX = side * (5.8 + random() * (3 - pointZ * 0.32));
    const ground = Math.max(land.heightAt(pointX, pointZ), WATER_LEVEL);
    const pointY = ground + 0.5 + random() * 2.6;
    const phase = random() * 100;
    for (const corner of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      centres.push(pointX, pointY, pointZ);
      corners.push(corner[0], corner[1]);
      phases.push(phase);
    }
    const first = fly * 4;
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(centres), 3));
  geometry.setAttribute("corner", new THREE.BufferAttribute(new Float32Array(corners), 2));
  geometry.setAttribute("phase", new THREE.BufferAttribute(new Float32Array(phases), 1));
  geometry.setIndex(indices);
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: [
      "attribute vec2 corner;",
      "attribute float phase;",
      "uniform float glowTime;",
      "varying vec2 speckPlace;",
      "varying float speckLight;",
      "void main() {",
      "  vec3 centre = position;",
      "  centre.x += sin(glowTime * 0.31 + phase) * 0.8 + sin(glowTime * 0.83 + phase * 2.0) * 0.25;",
      "  centre.y += sin(glowTime * 0.43 + phase * 1.7) * 0.35;",
      "  centre.z += cos(glowTime * 0.27 + phase * 1.3) * 0.8;",
      "  speckLight = 0.25 + 0.75 * smoothstep(-0.2, 0.7, sin(glowTime * 0.9 + phase * 3.0));",
      "  speckPlace = corner;",
      "  vec4 seen = viewMatrix * vec4(centre, 1.0);",
      // Never smaller than about a pixel or two, however far away.
      "  seen.xy += corner * max(0.05, -seen.z * 0.0045);",
      "  gl_Position = projectionMatrix * seen;",
      "}",
    ].join("\n"),
    fragmentShader: [
      "uniform float flyAmount;",
      "varying vec2 speckPlace;",
      "varying float speckLight;",
      "void main() {",
      "  float distanceOut = dot(speckPlace, speckPlace);",
      "  float speck = exp(-distanceOut * 14.0) * 2.2 + exp(-distanceOut * 3.5) * 0.35;",
      "  speck *= 1.0 - smoothstep(0.7, 1.0, distanceOut);",
      "  gl_FragColor = vec4(vec3(0.86, 1.0, 0.45) * speck * speckLight * flyAmount, 1.0);",
      GLOW_SHADER_END,
      "}",
    ].join("\n"),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  group.add(mesh);
}

// Dapples the bank in front of the camera, as moonlight through leaves.
function shadeNearBank(context) {
  const { random, terrain } = context;
  terrain.uniforms.grassTint.value = 1.3;
  for (let spot = 0; spot < 26; spot += 1) {
    terrain.darkenAround((random() - 0.5) * 17, 0.6 - random() * 3.6, 0.45 + random() * 0.8, 0.25 + random() * 0.3);
  }
}

// Standing banks of mist up the channel, behind the hull: soft upright puffs
// that part the layers of jungle.
function addMistBanks(THREE, context) {
  const { group, kit } = context;
  const texture = kit.puff(9);
  // [x, height, z, width, tall, opacity]
  for (const bank of [[2.5, 1.6, -43, 26, 7, 0.24], [-14, 3, -46, 34, 12, 0.18], [16, 3, -47, 34, 12, 0.2], [0, 5, -62, 70, 20, 0.26]]) {
    const material = new THREE.SpriteMaterial({ map: texture, color: "#6fb4c0", transparent: true, opacity: bank[5], depthWrite: false, fog: false });
    const sprite = new THREE.Sprite(material);
    sprite.position.set(bank[0], bank[1], bank[2]);
    sprite.scale.set(bank[3], bank[4], 1);
    group.add(sprite);
  }
}

/* ------------------------------------------------------------------ */
/* All of it                                                            */
/* ------------------------------------------------------------------ */

// Builds the pond's scenery (see the top of the file). `context` is
// described in scene-parts.js.
export function build(THREE, context) {
  const { group, random, quality, textures } = context;
  const land = makeLand(THREE, context);
  const wood = [];
  const cards = [];
  const hangPoints = [];

  addJungleWalls(THREE, context);
  addHullSkin(THREE, context);
  addHullFrame(THREE, context, wood);
  addPorch(THREE, context, wood);
  const glows = addLamp(THREE, context, wood);
  addHullTree(THREE, context, wood, cards, hangPoints);
  addTrees(THREE, context, land, wood, cards, hangPoints);
  addCrags(THREE, context, land);
  addBushes(THREE, context, land, cards);
  shadeNearBank(context);
  land.darkenAround(HULL.x, HULL.z, HULL.radius * 1.05, 0.55);

  // Every trunk, root, beam and plank is one mesh of mossy, grooved wood.
  const woodGeometry = joinGeometries(THREE, wood);
  addWarmLight(woodGeometry, 1.3);
  const barkTexture = textureFrom(THREE, paintBark(random));
  barkTexture.wrapS = THREE.RepeatWrapping;
  barkTexture.wrapT = THREE.RepeatWrapping;
  const bark = makeStoneMaterial(THREE, { map: barkTexture, mossMap: textures.moss, mossAmount: 0.8, mossStart: 0.3, scale: 0.55, strata: 0, wetBand: 1, colour: "#c6cdb8", roughness: 0.95, isLow: quality === "low" }, context.wetness);
  bark.material.vertexColors = true;
  // Only so that the texture is freed with the material.
  bark.material.map = barkTexture;
  const woodMesh = new THREE.Mesh(woodGeometry, bark.material);
  woodMesh.castShadow = true;
  woodMesh.receiveShadow = true;
  group.add(woodMesh);

  const leafMaterial = lightThrough(makeCardMaterial(THREE, textureFrom(THREE, paintLeafSpray(random)), null, 0, ""));
  const leafMesh = new THREE.Mesh(joinGeometries(THREE, cards), leafMaterial);
  leafMesh.castShadow = true;
  group.add(leafMesh);

  addPlants(THREE, context, land, hangPoints);
  addReeds(THREE, context, [90, 40, 16], true);
  addRocks(THREE, context, { water: 3, shore: countFor(quality, 12, 8, 3), bank: 0, pebbles: 0 });
  land.finish();

  const uniforms = { glowTime: { value: 0 }, glowRough: { value: 0 }, flyAmount: { value: 1 } };
  addDarkReflections(THREE, context);
  addReflections(THREE, context, uniforms);
  addFireflies(THREE, context, land, uniforms);
  addMistBanks(THREE, context);
  context.extras.mist = addMist(THREE, context, [
    { colour: "#7fc0c8", opacity: 0.26, height: 0.12, nearZ: -13, farZ: -62, width: 90, speed: 0.7 },
    { colour: "#6cb0bc", opacity: 0.22, height: 1.5, nearZ: -28, farZ: -110, width: 200, speed: 1.1 },
  ]);

  // Moves the reflections and the fireflies.
  context.extras.animate = function animate(clockSeconds) {
    uniforms.glowTime.value = clockSeconds;
  };
  // Rain breaks up the reflections, sends the fireflies home, and the wet air
  // spreads the lamp's glow.
  context.extras.setWeather = function setWeather(look) {
    uniforms.glowRough.value = look.wetness;
    uniforms.flyAmount.value = 1 - Math.min(1, look.cloudiness * 1.1);
    for (const glow of glows) {
      glow.material.opacity = glow.opacity * (1 + 0.5 * look.wetness);
    }
  };
}
