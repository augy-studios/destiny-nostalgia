// Explore: what the swamp round the Miasma's lake is painted with, and the
// materials that carry it. The planks use the picture that the fishing
// pond already painted; limestone, bark, the ribbed plates of the Hive ruins,
// leaves, moss, far trees and pool water are painted here.

import { layMist } from "./throne-world-around-mist.js";
import { drawWrapped, makeWorkMaterial, paintSurface } from "./around-kit.js";

const FULL_TURN = Math.PI * 2;

// The number of each surface in the work material.
export const SURFACE = { rock: 0, bark: 1, plate: 2, plank: 3 };

// What pieces are made of, for makePile. `colour` is [red, green, blue].
// Rock is laid on from three sides by the material itself: its two numbers
// carry light and moss instead of a place (see finishRock), so it has no tile.
export const LOOK = {
  rock: { surface: SURFACE.rock, tile: 1, colour: [0.98, 1.02, 1.08] },
  paleRock: { surface: SURFACE.rock, tile: 1, colour: [1.34, 1.38, 1.46] },
  // The leaning slabs under the roof catch the light off the water.
  // The pillars across the lily bed, bleached and washed smooth.
  pillar: { surface: SURFACE.rock, tile: 1, colour: [1.42, 1.5, 1.5] },
  slab: { surface: SURFACE.rock, tile: 1, colour: [1.3, 1.36, 1.4] },
  // The swamp's own mesas: damp brown earth and stone under moss.
  earth: { surface: SURFACE.rock, tile: 1, colour: [0.62, 0.59, 0.5] },
  bark: { surface: SURFACE.bark, tile: 3, colour: [0.84, 0.92, 0.96] },
  darkBark: { surface: SURFACE.bark, tile: 2.4, colour: [0.55, 0.52, 0.45] },
  paleBark: { surface: SURFACE.bark, tile: 2.4, colour: [1.5, 1.5, 1.36] },
  plate: { surface: SURFACE.plate, tile: 7, colour: [0.95, 0.88, 0.7] },
  wall: { surface: SURFACE.plate, tile: 12, colour: [0.72, 0.68, 0.54] },
  darkPlate: { surface: SURFACE.plate, tile: 7, colour: [0.45, 0.42, 0.34] },
  spire: { surface: SURFACE.plate, tile: 5, colour: [0.8, 0.75, 0.6] },
  glow: { surface: SURFACE.plate, tile: 600, colour: [9, 3.4, 0.9] },
  plank: { surface: SURFACE.plank, tile: 1, colour: [1.5, 1.52, 1.45] },
};

// Where the light in the gate tower burns.
export const EMBER = { x: 60.9, z: 80 };

// A colour as canvas text from a base [red, green, blue] (0 to 255), a light
// share and an alpha.
function ink(base, light, alpha) {
  const parts = base.map(function lit(value) {
    return Math.min(255, Math.max(0, Math.round(value * light)));
  });
  return "rgba(" + parts.join(", ") + ", " + alpha + ")";
}

// Soft stains of one colour.
function stain(pen, size, random, count, base, strength, largest = 0.19) {
  for (let blot = 0; blot < count; blot += 1) {
    const pointX = random() * size;
    const pointY = random() * size;
    const radius = size * (0.03 + random() * (largest - 0.03));
    const alpha = random() * strength;
    drawWrapped(pen, size, function drawBlot() {
      const fill = pen.createRadialGradient(pointX, pointY, 0, pointX, pointY, radius);
      fill.addColorStop(0, ink(base, 1, alpha));
      fill.addColorStop(1, ink(base, 1, 0));
      pen.fillStyle = fill;
      pen.fillRect(pointX - radius, pointY - radius, radius * 2, radius * 2);
    });
  }
}

// Fine light and dark grit all over a picture.
function sprinkle(pen, size, random, count, strength) {
  for (let speck = 0; speck < count; speck += 1) {
    let base = [240, 238, 215];
    if (random() < 0.6) {
      base = [14, 16, 10];
    }
    pen.fillStyle = ink(base, 1, random() * strength);
    const grain = (0.6 + random() * 1.7) * (size / 512);
    pen.fillRect(random() * size, random() * size, grain, grain);
  }
}

// A crooked line across the whole picture that ends where it began, so that it
// tiles. `isUpright` runs it from top to bottom.
function wanderingLine(pen, size, random, place, wander, isUpright) {
  const offsets = [];
  const steps = 14;
  for (let step = 0; step < steps; step += 1) {
    offsets.push((random() - 0.5) * wander);
  }
  offsets.push(offsets[0]);
  drawWrapped(pen, size, function drawLine() {
    pen.beginPath();
    for (let step = 0; step <= steps; step += 1) {
      const along = (step / steps) * size;
      if (isUpright) {
        pen.lineTo(place + offsets[step], along);
      } else {
        pen.lineTo(along, place + offsets[step]);
      }
    }
    pen.stroke();
  });
}

// Clumps of moss: hundreds of small dabs, yellow-green on dark.
function moss(pen, size, random, clumps, reach) {
  for (let clump = 0; clump < clumps; clump += 1) {
    const middleX = random() * size;
    const middleY = random() * size;
    const wide = size * reach * (0.4 + random());
    for (let dab = 0; dab < 70; dab += 1) {
      const across = middleX + (random() + random() - 1) * wide;
      const down = middleY + (random() + random() - 1) * wide * 1.9;
      let base = [112, 120, 34];
      if (random() < 0.42) {
        base = [44, 52, 18];
      }
      pen.fillStyle = ink(base, 0.7 + random() * 0.6, 0.3 + random() * 0.4);
      const dabSize = (1 + random() * 3.4) * (size / 512);
      pen.fillRect((across + size) % size, (down + size) % size, dabSize, dabSize * (0.8 + random()));
    }
  }
}

// Weathered limestone: mottled grey and tan, pitted, crossed by hair cracks,
// with only a hint of its beds.
function paintRock(pen, size, random) {
  pen.fillStyle = "#8f8c7a";
  pen.fillRect(0, 0, size, size);
  stain(pen, size, random, 40, [196, 192, 174], 0.7, 0.13);
  stain(pen, size, random, 44, [58, 56, 44], 0.7, 0.11);
  stain(pen, size, random, 14, [112, 84, 58], 0.3, 0.12);
  stain(pen, size, random, 420, [206, 202, 184], 0.22, 0.034);
  stain(pen, size, random, 420, [46, 44, 34], 0.22, 0.034);
  stain(pen, size, random, 12, [82, 88, 58], 0.35, 0.14);
  for (let bed = 0; bed < 16; bed += 1) {
    pen.strokeStyle = ink([40, 38, 28], 1, 0.04 + random() * 0.1);
    pen.lineWidth = (1 + random() * 5) * (size / 512);
    wanderingLine(pen, size, random, random() * size, size * 0.07, false);
  }
  // Cracks that wander off and fork.
  for (let crack = 0; crack < 16; crack += 1) {
    let pointX = random() * size;
    let pointY = random() * size;
    let heading = random() * FULL_TURN;
    pen.strokeStyle = ink([34, 32, 22], 1, 0.14 + random() * 0.3);
    pen.lineWidth = (0.6 + random() * 1.4) * (size / 512);
    pen.beginPath();
    pen.moveTo(pointX, pointY);
    const steps = 4 + Math.floor(random() * 9);
    for (let step = 0; step < steps; step += 1) {
      heading += (random() - 0.5) * 1.3;
      pointX += Math.cos(heading) * size * 0.02;
      pointY += Math.sin(heading) * size * 0.015;
      pen.lineTo(pointX, pointY);
    }
    pen.stroke();
  }
  // Pits: dark, with a lit lower lip.
  for (let pit = 0; pit < 300; pit += 1) {
    const pointX = random() * size;
    const pointY = random() * size;
    const wide = (0.6 + random() * random() * 4.4) * (size / 512);
    const turn = random() * FULL_TURN;
    pen.fillStyle = ink([214, 210, 190], 1, 0.16 + random() * 0.16);
    pen.beginPath();
    pen.ellipse(pointX, pointY + wide * 0.5, wide * 1.15, wide * 0.8, turn, 0, FULL_TURN);
    pen.fill();
    pen.fillStyle = ink([40, 38, 28], 1, 0.14 + random() * 0.3);
    pen.beginPath();
    pen.ellipse(pointX, pointY, wide, wide * 0.65, turn, 0, FULL_TURN);
    pen.fill();
  }
  sprinkle(pen, size, random, size * 26, 0.3);
}

// Old, deeply furrowed bark, red-brown between grey ridges, with moss in long
// patches: the giant trunk beside the raft.
function paintBark(pen, size, random) {
  pen.fillStyle = "#4a3f33";
  pen.fillRect(0, 0, size, size);
  stain(pen, size, random, 16, [92, 70, 60], 0.6);
  for (let ridge = 0; ridge < 150; ridge += 1) {
    const place = random() * size;
    const wide = (0.8 + random() * random() * 7) * (size / 512);
    const wander = size * 0.05;
    // A dark furrow, and the lit edge of the ridge beside it.
    pen.strokeStyle = ink([16, 13, 9], 1, 0.25 + random() * 0.45);
    pen.lineWidth = wide;
    if (random() < 0.45) {
      pen.strokeStyle = ink([150, 138, 116], 0.7 + random() * 0.4, 0.14 + random() * 0.3);
      pen.lineWidth = wide * 0.7;
    }
    wanderingLine(pen, size, random, place, wander, true);
  }
  // The ridges are cracked across.
  for (let crack = 0; crack < 260; crack += 1) {
    const pointX = random() * size;
    const pointY = random() * size;
    pen.strokeStyle = ink([14, 12, 8], 1, 0.3 + random() * 0.4);
    pen.lineWidth = (0.6 + random() * 1.8) * (size / 512);
    pen.beginPath();
    pen.moveTo(pointX, pointY);
    pen.lineTo(pointX + size * (0.008 + random() * 0.03), pointY + size * (random() - 0.5) * 0.02);
    pen.stroke();
  }
  moss(pen, size, random, 46, 0.075);
  sprinkle(pen, size, random, size * 9, 0.22);
}

// The Hive's walls: tall blue-grey plates with fine upright ribs, eaten into
// rows of teeth and pits, stained by water and moss from below.
function paintPlate(pen, size, random) {
  pen.fillStyle = "#6d7680";
  pen.fillRect(0, 0, size, size);
  let left = 0;
  while (left < size) {
    const wide = Math.min(size - left, size * (0.06 + random() * 0.11));
    pen.fillStyle = ink([112, 122, 132], 0.72 + random() * 0.36, 0.7);
    pen.fillRect(left, 0, wide, size);
    const ribs = 3 + Math.floor(random() * 5);
    for (let rib = 0; rib < ribs; rib += 1) {
      const place = left + (wide * (rib + 0.5)) / ribs;
      pen.fillStyle = ink([24, 28, 32], 1, 0.22 + random() * 0.25);
      pen.fillRect(place, 0, (0.8 + random() * 2.4) * (size / 512), size);
      pen.fillStyle = ink([196, 208, 214], 1, 0.1 + random() * 0.14);
      pen.fillRect(place - 2 * (size / 512), 0, 1.2 * (size / 512), size);
    }
    // The joint between two plates.
    pen.fillStyle = "rgba(8, 10, 12, 0.8)";
    pen.fillRect(left, 0, (2 + random() * 4) * (size / 512), size);
    left += wide;
  }
  // One uneven cross seam, and short steps where one plate ends lower than
  // the next.
  for (const seam of [0.23]) {
    pen.strokeStyle = "rgba(10, 12, 14, 0.6)";
    pen.lineWidth = (2 + random() * 3) * (size / 512);
    wanderingLine(pen, size, random, seam * size, size * 0.03, false);
  }
  for (let step = 0; step < 34; step += 1) {
    const across = random() * size;
    const down = random() * size;
    pen.fillStyle = ink([10, 12, 14], 1, 0.3 + random() * 0.45);
    pen.fillRect(across, down, size * (0.02 + random() * 0.07), (1.5 + random() * 3) * (size / 512));
    pen.fillStyle = ink([190, 202, 206], 1, 0.08 + random() * 0.12);
    pen.fillRect(across, down - 2 * (size / 512), size * 0.04, 1.4 * (size / 512));
  }
  for (let patch = 0; patch < 16; patch += 1) {
    const startX = random() * size;
    const startY = random() * size;
    const columns = 3 + Math.floor(random() * 6);
    for (let mark = 0; mark < columns * 5; mark += 1) {
      const across = startX + (mark % columns) * size * 0.011;
      const down = startY + Math.floor(mark / columns) * size * 0.03;
      pen.fillStyle = ink([18, 21, 24], 1, 0.25 + random() * 0.5);
      pen.fillRect(across % size, down % size, size * 0.005, size * (0.008 + random() * 0.018));
    }
  }
  for (let run = 0; run < 60; run += 1) {
    const down = random() * size;
    const long = size * (0.1 + random() * 0.4);
    const place = random() * size;
    const wide = (1 + random() * 9) * (size / 512);
    drawWrapped(pen, size, function drawRun() {
      const fill = pen.createLinearGradient(0, down, 0, down + long);
      fill.addColorStop(0, ink([26, 28, 22], 1, 0.1 + 0.2 * (wide % 1)));
      fill.addColorStop(1, ink([26, 28, 22], 1, 0));
      pen.fillStyle = fill;
      pen.fillRect(place, down, wide, long);
    });
  }
  stain(pen, size, random, 18, [66, 74, 34], 0.45);
  stain(pen, size, random, 9, [112, 74, 44], 0.3);
  stain(pen, size, random, 14, [16, 18, 16], 0.5);
  sprinkle(pen, size, random, size * 12, 0.24);
}

// Still, dark water nearly covered with duckweed, for the pools on the land.
function paintPool(pen, size, random) {
  pen.fillStyle = "#565b3d";
  pen.fillRect(0, 0, size, size);
  stain(pen, size, random, 24, [92, 96, 62], 0.35);
  stain(pen, size, random, 20, [36, 40, 24], 0.45);
  for (let patch = 0; patch < 80; patch += 1) {
    const middleX = random() * size;
    const middleY = random() * size;
    const reach = size * (0.02 + random() * 0.06);
    let base = [104, 100, 44];
    if (random() < 0.45) {
      base = [112, 82, 36];
    }
    for (let leaf = 0; leaf < 45; leaf += 1) {
      const angle = random() * FULL_TURN;
      const out = random() * random() * reach * 1.6;
      pen.fillStyle = ink(base, 0.6 + random() * 0.6, 0.6);
      const dab = (1 + random() * 2) * (size / 512);
      pen.fillRect((middleX + Math.cos(angle) * out + size) % size, (middleY + Math.sin(angle) * out * 0.6 + size) % size, dab * 1.6, dab);
    }
  }
}

// A picture cut out by its alpha, `width` by `height`, that doesn't tile.
function paintCutOut(THREE, width, height, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext("2d"), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// The swamp trees' leaves, two pictures side by side. Left: a feathery spray
// of twigs that reach up and out. Right: one flat-topped tuft of the thicket on
// its bare, forked stem.
export function makeSprayTexture(THREE, quality, random) {
  let size = 512;
  if (quality === "low") {
    size = 256;
  }
  const inks = [[34, 40, 20], [50, 57, 28], [70, 78, 38], [102, 108, 56]];
  // One small, pointed leaf.
  function leaf(pen, pointX, pointY, heading, long, light) {
    pen.fillStyle = ink(inks[Math.floor(random() * inks.length)], light, 1);
    pen.beginPath();
    pen.ellipse(pointX + Math.cos(heading) * long * 0.5, pointY + Math.sin(heading) * long * 0.5, long * 0.5, long * 0.15, heading, 0, FULL_TURN);
    pen.fill();
  }
  // A twig that forks, with leaves on its last two forks.
  function twig(pen, pointX, pointY, heading, long, depth) {
    const endX = pointX + Math.cos(heading) * long;
    const endY = pointY + Math.sin(heading) * long;
    pen.strokeStyle = "rgb(38, 32, 22)";
    pen.lineWidth = Math.max(1, size * 0.0035 * (depth + 0.6));
    pen.beginPath();
    pen.moveTo(pointX, pointY);
    pen.quadraticCurveTo((pointX + endX) / 2 + (random() - 0.5) * long * 0.3, (pointY + endY) / 2, endX, endY);
    pen.stroke();
    if (depth <= 1) {
      for (let count = 0; count < 26; count += 1) {
        const along = random() * 1.1;
        leaf(pen, pointX + (endX - pointX) * along, pointY + (endY - pointY) * along, heading + (random() - 0.5) * 2, size * (0.02 + random() * 0.026), 0.7 + random() * 0.6);
      }
    }
    if (depth > 0) {
      const forks = 2 + Math.floor(random() * 2);
      for (let fork = 0; fork < forks; fork += 1) {
        // Every fork turns up toward the light again.
        const turn = heading + (fork - (forks - 1) / 2) * 0.62 + (random() - 0.5) * 0.35;
        twig(pen, endX, endY, turn - (turn + Math.PI / 2) * 0.12, long * (0.68 + random() * 0.2), depth - 1);
      }
    }
  }
  return paintCutOut(THREE, size * 2, size, function paintLeaves(pen) {
    pen.lineCap = "round";
    for (let stem = 0; stem < 7; stem += 1) {
      const spread = (stem - 3) * 0.3 + (random() - 0.5) * 0.15;
      twig(pen, size * (0.5 + spread * 0.06), size * 0.985, -Math.PI / 2 + spread, size * (0.23 - Math.abs(spread) * 0.05), 3);
    }
    // The tuft: a few flat pads one over the other, thick and ragged.
    const middle = size * 1.5;
    pen.strokeStyle = "rgb(30, 26, 18)";
    for (const stem of [-0.3, -0.12, 0.08, 0.27]) {
      pen.lineWidth = size * 0.014;
      pen.beginPath();
      pen.moveTo(middle + stem * size * 0.25, size);
      pen.quadraticCurveTo(middle + stem * size * 0.4, size * 0.7, middle + stem * size * 1.2, size * 0.42);
      pen.stroke();
    }
    for (const pad of [[-0.2, 0.42, 0.24, 0.13], [0.2, 0.46, 0.25, 0.13], [0, 0.6, 0.38, 0.12], [0.02, 0.27, 0.31, 0.15], [-0.26, 0.68, 0.18, 0.08], [0.27, 0.66, 0.18, 0.08]]) {
      for (let count = 0; count < 1000; count += 1) {
        const across = random() + random() - 1;
        const climb = Math.pow(random(), 0.6) * (1 - across * across * 0.75);
        const light = 0.42 + climb * 0.75 + random() * 0.2;
        leaf(pen, middle + (pad[0] + across * pad[2]) * size, (pad[1] - climb * pad[3] + random() * 0.03) * size, -Math.PI / 2 + across * 1.2 + (random() - 0.5) * 1.6, size * (0.013 + random() * 0.017), light);
      }
    }
  });
}

// One long veil of moss: fine strands from a ragged top, each of its own
// length, thinning out to single threads.
export function makeVeilTexture(THREE, random) {
  return paintCutOut(THREE, 128, 512, function paintVeil(pen, width, height) {
    for (let strand = 0; strand < 120; strand += 1) {
      const across = random() + random() - 1;
      const long = height * (0.3 + 0.68 * Math.pow(random(), 0.8)) * (1 - Math.abs(across) * 0.6);
      let pointX = width * (0.5 + across * 0.46);
      const start = random() * height * 0.05;
      const light = 0.5 + random() * 0.6;
      const steps = 12;
      for (let step = 0; step < steps; step += 1) {
        const share = step / steps;
        const nextX = pointX + (random() - 0.5) * width * 0.05;
        pen.strokeStyle = ink([98, 99, 72], light * (0.5 + share * 0.6), 1);
        pen.lineWidth = 3.4 - share * 1.8;
        pen.beginPath();
        pen.moveTo(pointX, start + long * share);
        pen.lineTo(nextX, start + long * (share + 1.05 / steps));
        pen.stroke();
        // Short threads that stick out.
        if (random() < 0.6) {
          pen.lineWidth = 1.4;
          pen.beginPath();
          pen.moveTo(pointX, start + long * share);
          pen.lineTo(pointX + (random() - 0.5) * width * 0.16, start + long * share + height * 0.03);
          pen.stroke();
        }
        pointX = nextX;
      }
    }
  });
}

// Four far trees side by side: straight bare trunks with a few flat clumps of
// leaves and moss hanging from them. White, the material colours them.
export function makeFarTreeTexture(THREE, random) {
  return paintCutOut(THREE, 512, 256, function paintTrees(pen, width, height) {
    const cell = width / 4;
    // One flat clump of leaves, ragged above, with moss under it.
    function clump(middleX, middleY, wide, tall) {
      for (let leaf = 0; leaf < 90; leaf += 1) {
        const across = (random() + random() - 1) * wide;
        const level = -Math.sqrt(random()) * tall * (1 - Math.abs(across) / wide) + random() * tall * 0.25;
        pen.fillStyle = ink([255, 255, 255], 0.72 + random() * 0.28, 1);
        pen.beginPath();
        pen.ellipse(middleX + across, middleY + level, 1.5 + random() * 3.6, 1 + random() * 2, (random() - 0.5) * 2, 0, FULL_TURN);
        pen.fill();
      }
      for (let strand = 0; strand < 7; strand += 1) {
        pen.fillStyle = "rgb(205, 205, 205)";
        pen.fillRect(middleX + (random() - 0.5) * wide * 1.5, middleY, 1.3, tall * (0.4 + random() * 1.5));
      }
    }
    const crowns = [
      [[0.5, 0.16, 0.34, 0.12], [0.34, 0.27, 0.2, 0.08], [0.68, 0.3, 0.22, 0.08]],
      [[0.46, 0.12, 0.24, 0.1], [0.62, 0.24, 0.24, 0.08], [0.4, 0.36, 0.18, 0.06]],
      [[0.5, 0.3, 0.42, 0.14], [0.3, 0.4, 0.22, 0.08], [0.7, 0.42, 0.24, 0.08]],
      [[0.44, 0.2, 0.2, 0.09], [0.6, 0.34, 0.17, 0.06]],
    ];
    for (let tree = 0; tree < 4; tree += 1) {
      pen.strokeStyle = "rgb(190, 190, 190)";
      pen.lineJoin = "round";
      const lean = (random() - 0.5) * 0.06;
      pen.fillStyle = "rgb(190, 190, 190)";
      pen.beginPath();
      pen.moveTo(cell * (tree + 0.44), height);
      pen.quadraticCurveTo(cell * (tree + 0.485), height * 0.86, cell * (tree + 0.485 + lean), height * 0.2);
      pen.lineTo(cell * (tree + 0.515 + lean), height * 0.2);
      pen.quadraticCurveTo(cell * (tree + 0.52), height * 0.86, cell * (tree + 0.56), height);
      pen.fill();
      for (const crown of crowns[tree]) {
        pen.lineWidth = 2.4;
        pen.beginPath();
        pen.moveTo(cell * (tree + 0.5), height * (crown[1] + 0.2));
        pen.quadraticCurveTo(cell * (tree + 0.5 + (crown[0] - 0.5) * 0.3), height * (crown[1] + 0.08), cell * (tree + crown[0]), height * crown[1]);
        pen.stroke();
        clump(cell * (tree + crown[0]), height * crown[1], cell * crown[2], height * crown[3]);
      }
    }
  });
}

// The picture for the pools on the land.
export function makePoolTexture(THREE, quality, random) {
  let size = 512;
  if (quality === "low") {
    size = 256;
  }
  return paintSurface(THREE, size, function paintOne(pen) {
    paintPool(pen, size, random);
  });
}

// Shader text that takes the mirror shine off a surface: seen flat against the
// glow in the sky, even dull ground and stone would turn white with it.
export const NO_SHEEN = [
  "#include <lights_physical_fragment>",
  "material.specularColor = vec3(0.0);",
  "material.specularF90 = 0.0;",
].join("\n");

// Lays rock on from three sides, so that it never stretches, grows moss on
// what looks up, wets the foot and gives every surface its own relief.
function addSwamp(shader, hasRelief) {
  shader.vertexShader = "varying vec3 swampPlace;\nvarying vec3 swampFacing;\n" + shader.vertexShader.replace("#include <project_vertex>", [
    "#include <project_vertex>",
    "vec4 swampWorld = vec4(transformed, 1.0);",
    "vec3 swampNormal = objectNormal;",
    "#ifdef USE_INSTANCING",
    "swampWorld = instanceMatrix * swampWorld;",
    "swampNormal = mat3(instanceMatrix) * swampNormal;",
    "#endif",
    "swampPlace = (modelMatrix * swampWorld).xyz;",
    "swampFacing = mat3(modelMatrix) * swampNormal;",
  ].join("\n"));
  shader.fragmentShader = "varying vec3 swampPlace;\nvarying vec3 swampFacing;\n" + shader.fragmentShader
    .replace("surfaceColour = textureGrad(surfaceMap0, surfacePlace.xy, slopeX, slopeY).rgb;", [
      "vec3 rockPlace = swampPlace / 6.5;",
      "vec3 rockX = dFdx(rockPlace);",
      "vec3 rockY = dFdy(rockPlace);",
      "vec3 share = pow(abs(swampSide), vec3(3.0));",
      "share /= share.x + share.y + share.z;",
      "surfaceColour = textureGrad(surfaceMap0, rockPlace.zy, rockX.zy, rockY.zy).rgb * share.x",
      "  + textureGrad(surfaceMap0, rockPlace.xz, rockX.xz, rockY.xz).rgb * share.y",
      "  + textureGrad(surfaceMap0, rockPlace.xy, rockX.xy, rockY.xy).rgb * share.z;",
      // The same picture again, broad and turned, so that its marks don't repeat.
      "vec2 broadPlace = rockPlace.xy * vec2(0.31, 0.27) + rockPlace.zx * vec2(0.29, 0.11);",
      "surfaceColour = mix(surfaceColour, texture2D(surfaceMap0, broadPlace).rgb, 0.36);",
      // The grain of the stone, for whoever flies right up to it.
      "float grain = texture2D(surfaceMap0, rockPlace.zy * 5.3 + rockPlace.x * 1.9).g * share.x + texture2D(surfaceMap0, rockPlace.xz * 5.3).g * share.y + texture2D(surfaceMap0, rockPlace.xy * 5.3 + rockPlace.z * 1.9).g * share.z;",
      "surfaceColour *= 0.45 + 2.3 * grain;",
      "surfaceColour = max((surfaceColour - 0.3) * 1.55 + 0.33, vec3(0.03));",
      // Less than no moss stands for rock without beds, washed smooth.
      "float bedded = smoothstep(-0.05, 0.0, surfacePlace.y);",
      // Its beds: the same picture drawn out along them, as fine grooves.
      "float bedLine = swampPlace.y * 0.62 + (swampPlace.x - swampPlace.z) * 0.05 + (patches - 0.5) * 0.16;",
      "float beds = texture2D(surfaceMap0, vec2((swampPlace.x + swampPlace.z) * 0.035, bedLine)).g;",
      "surfaceColour *= mix(1.0, clamp(0.62 + beds * 1.5, 0.6, 1.6), (1.0 - 0.75 * share.y) * (0.25 + 0.75 * bedded));",
      // Fine, sharp beds between them, some of them deep and dark.
      "float fineBeds = texture2D(surfaceMap0, vec2((swampPlace.x + swampPlace.z) * 0.05 + 0.3, bedLine * 2.1)).g;",
      "surfaceColour *= mix(1.0, 0.34 + 0.92 * smoothstep(0.24, 0.62, fineBeds), (0.85 - 0.6 * share.y) * bedded);",
      // Rust runs down out of the joints.
      "float rust = texture2D(surfaceMap0, vec2((swampPlace.x - swampPlace.z) * 0.09, swampPlace.y * 0.022 + 0.4)).r;",
      "surfaceColour = mix(surfaceColour, surfaceColour * vec3(1.15, 0.72, 0.4), smoothstep(0.6, 0.72, rust) * 0.55 * (1.0 - share.y));",
      "surfaceColour *= surfacePlace.x;",
      "mossShare = abs(surfacePlace.y);",
    ].join("\n"))
    .replace("vec3 surfaceColour;", [
      "vec3 surfaceColour;",
      // Which way it faces, seen from outside, however its corners run.
      "vec3 swampSide = normalize(swampFacing);",
      "if (!gl_FrontFacing) { swampSide = -swampSide; }",
      "float mossShare = 0.6;",
      "vec3 broad = texture2D(surfaceMap0, swampPlace.xz * 0.031 + swampPlace.y * 0.017).rgb;",
      "float patches = clamp((broad.g - 0.3) * 2.6, 0.0, 1.0);",
    ].join("\n"))
    .replace("diffuseColor.rgb *= surfaceColour", [
      "float relief = dot(surfaceColour, vec3(0.34));",
      "float looksUp = swampSide.y;",
      "if (surfacePlace.z > 2.5) { mossShare = 0.12; }",
      "float mossy = smoothstep(0.3, 0.72, looksUp + (patches - 0.5) * 0.75 + (relief - 0.35) * 0.3) * mossShare;",
      // Bark is mossy all round, in long patches.
      "float barkMoss = texture2D(surfaceMap0, vec2(swampPlace.x + swampPlace.z, swampPlace.y * 0.45) * 0.11).g;",
      "if (surfacePlace.z > 0.5 && surfacePlace.z < 1.5) { mossy = max(mossy, smoothstep(0.13, 0.27, barkMoss * 0.75 + patches * 0.22) * 0.9); }",
      "vec3 mossColour = mix(vec3(0.045, 0.055, 0.024), vec3(0.25, 0.26, 0.055), clamp(patches * patches * 1.5 + relief * 0.9 - 0.1, 0.0, 1.0));",
      "if (surfacePlace.z > 0.5 && surfacePlace.z < 1.5) { mossColour *= vec3(2.9, 2.6, 2.0); }",
      "surfaceColour = mix(surfaceColour, mossColour * (0.55 + relief * 1.4) / max(diffuseColor.rgb, vec3(0.2)), mossy);",
      "surfaceColour *= 0.5 + 0.5 * smoothstep(-0.25, 0.5, swampPlace.y + (patches - 0.5) * 0.5);",
      // Lamplight through mist: strongest low down in the middle of the gate.
      "if (vColor.r > 2.0) { surfaceColour = emberLight(swampPlace, patches) / max(vColor.rgb, vec3(0.01)); }",
      "diffuseColor.rgb *= surfaceColour",
    ].join("\n"));
  shader.fragmentShader = shader.fragmentShader.replace("void main() {", [
    "vec3 emberLight(vec3 place, float cloudy) {",
    "  vec2 aside = (place.xz - vec2(" + EMBER.x.toFixed(1) + ", " + EMBER.z.toFixed(1) + ")) / 1.5;",
    "  float up = (place.y - 1.7) / 1.9;",
    "  float ember = exp(-dot(aside, aside) * 0.75 - up * up);",
    "  float bars = 0.7 + 0.3 * sin(place.x * 5.1 + place.y * 0.6 + sin(place.z * 3.7) * 2.0);\n  return vec3(0.8, 0.36, 0.13) * (0.07 + ember * bars * (0.35 + 0.5 * cloudy));",
    "}",
    "void main() {",
  ].join("\n"));
  if (hasRelief) {
    shader.fragmentShader = shader.fragmentShader.replace("#include <lights_physical_fragment>", NO_SHEEN).replace("#include <normal_fragment_maps>", [
      "#include <normal_fragment_maps>",
      "vec3 reliefX = dFdx(-vViewPosition);",
      "vec3 reliefY = dFdy(-vViewPosition);",
      "vec3 reliefOne = cross(reliefY, normal);",
      "vec3 reliefTwo = cross(normal, reliefX);",
      "float reliefSize = dot(reliefX, reliefOne) * faceDirection;",
      "float reliefFade = 0.05 * exp(-length(vViewPosition) * 0.03);",
      "vec3 reliefSlope = sign(reliefSize) * (dFdx(relief) * reliefOne + dFdy(relief) * reliefTwo) * reliefFade;",
      "normal = normalize(max(abs(reliefSize), 0.000000000001) * normal - reliefSlope);",
    ].join("\n"));
  }
}

// How much of the far, clear sky with its orange evening the eye sees: all of it
// from high up, and much of it from the road through the swamp.
export const CLEAR_AIR = "max(smoothstep(10.0, 40.0, cameraPosition.y), 0.85 * smoothstep(16.0, 44.0, cameraPosition.z))";

// The mist glows under the light in the sky and is dim everywhere else: how
// much of its light it keeps, for something the eye sees in this direction.
const MIST_LIGHT = [
  "vec3 mistWay = inverseTransformDirection(-normalize(vViewPosition), viewMatrix);",
  "float mistLight = mix(0.82, 1.0, smoothstep(-0.1, 0.8, dot(mistWay.xz, vec2(0.45, -0.89))));",
].join("\n");

// Seen from low down, what stands over 60 m off is a ghost in the glowing mist,
// as in the pictures of the far bank. From high up you look over that mist.
function addGhostMist(shader) {
  shader.fragmentShader = shader.fragmentShader.replace("#include <fog_fragment>", [
    "#include <fog_fragment>",
    "#ifdef USE_FOG",
    "float ghostShare = smoothstep(48.0, 105.0, vFogDepth) * (1.0 - smoothstep(9.0, 32.0, cameraPosition.y)) * 0.8;",
    MIST_LIGHT,
    "gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * 1.04, ghostShare);",
    "gl_FragColor.rgb *= mix(1.0, mistLight, smoothstep(30.0, 95.0, vFogDepth) * (1.0 - smoothstep(9.0, 32.0, cameraPosition.y)));",
    "#endif",
  ].join("\n"));
}

// Puts the same ghostly mist over a material of the leaves.
export function ghostFarLeaves(material, name) {
  const earlier = material.onBeforeCompile;
  material.onBeforeCompile = function addMist(shader, renderer) {
    earlier.call(material, shader, renderer);
    addGhostMist(shader);
  };
  material.customProgramCacheKey = function cacheKey() {
    return "explore-ghost-" + name;
  };
  return material;
}

// Paints the work material for everything solid in the swamp. `borrowed` has
// the pond's own picture of planks: { plank }, which stays the pond's.
export async function makeSwampMaterial(THREE, { quality, random, wetness, borrowed, breathe }) {
  let size = 512;
  if (quality === "high") {
    size = 1024;
  } else if (quality === "low") {
    size = 256;
  }
  const rock = paintSurface(THREE, size, function paintOne(pen) {
    paintRock(pen, size, random);
  });
  await breathe();
  const bark = paintSurface(THREE, size, function paintOne(pen) {
    paintBark(pen, size, random);
  });
  await breathe();
  const plate = paintSurface(THREE, size, function paintOne(pen) {
    paintPlate(pen, size, random);
  });
  await breathe();
  const material = makeWorkMaterial(THREE, { surfaces: [rock, bark, plate, borrowed.plank], quality, wetness, roughness: 0.95 });
  if (quality !== "high") {
    // Without the fine relief and its small shadows pale rock would glare.
    material.color.setScalar(0.8);
  }
  // Only our own pictures are thrown away with it.
  material.userData.surfaces = [rock, bark, plate];
  const earlier = material.onBeforeCompile;
  material.onBeforeCompile = function addSwampSurface(shader, renderer) {
    earlier.call(material, shader, renderer);
    addSwamp(shader, quality === "high");
    addGhostMist(shader);
  };
  material.customProgramCacheKey = function cacheKey() {
    return "explore-swamp-" + quality;
  };
  return layMist(material, "swamp");
}

// The material for what stands far out in the mist. It has its own haze: it
// keeps its outline from the lake and clears as you come nearer. `reach` is
// how thin its mist is against the pond's (0 to 1) and `most` the most that
// ever hides: [for dark things, for pale ones]; `hasPale` says that there are
// pale ones, told by their colour. Its foot stands in the mist whatever they are.
export function hazeFarOff(material, { reach, most, hasPale, name }) {
  // Only the skyline has pale things: a rock's lit side is not one of them.
  let paleLine = "";
  if (hasPale) {
    paleLine = "farPale = smoothstep(0.048, 0.06, vColor.r);";
  }
  let seeThrough = "";
  if (material.transparent) {
    seeThrough = "gl_FragColor.a *= 1.0 - 0.68 * farPale * (1.0 - " + CLEAR_AIR + ");";
  }
  const earlier = material.onBeforeCompile;
  material.onBeforeCompile = function addHaze(shader, renderer) {
    earlier.call(material, shader, renderer);
    shader.vertexShader = "varying float farHeight;\n" + shader.vertexShader.replace("#include <project_vertex>", [
      "#include <project_vertex>",
      "vec4 farWorld = vec4(transformed, 1.0);",
      "#ifdef USE_INSTANCING",
      "farWorld = instanceMatrix * farWorld;",
      "#endif",
      "farHeight = (modelMatrix * farWorld).y;",
    ].join("\n"));
    shader.fragmentShader = "varying float farHeight;\n" + shader.fragmentShader.replace("#include <fog_fragment>", [
      "#ifdef USE_FOG",
      // From up high you look over the mist, not through it.
      "float farPale = 0.0;",
      "#ifdef USE_COLOR",
      paleLine,
      "#endif",
      "float farAir = fogDensity * vFogDepth * " + reach.toFixed(3) + " * mix(1.45 + 1.7 * farPale, 0.95, " + CLEAR_AIR + ");",
      "float farShare = mix(" + most[0].toFixed(3) + ", " + most[1].toFixed(3) + ", farPale) * (1.0 - exp(-farAir * farAir));",
      // Up in the air the mist is as green as the sky.
      "vec3 farMist = fogColor * mix(vec3(1.0), vec3(0.95, 0.99, 0.84), smoothstep(0.03, 0.16, farHeight / vFogDepth));",
      // Under the evening light it is warm.
      "farMist *= mix(vec3(1.0), vec3(1.05, 1.02, 0.92), " + CLEAR_AIR + " * smoothstep(300.0, 700.0, vFogDepth));",
      // The lower, the deeper in the mist.
      "float farFoot = (1.0 - smoothstep(-1.0, 6.0 + vFogDepth * 0.09, farHeight)) * smoothstep(60.0, 260.0, vFogDepth);",
      "farShare = 1.0 - (1.0 - farShare) * (1.0 - farFoot * 0.92);",
      "gl_FragColor.rgb = mix(gl_FragColor.rgb, farMist, farShare);",
      // From low down the pale ones are all but lost in the glow.
      seeThrough,
      "#endif",
    ].join("\n"));
  };
  material.customProgramCacheKey = function cacheKey() {
    return "explore-far-" + name;
  };
  return material;
}
