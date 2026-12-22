// Fishing: the Boundless Horizon, the first pool of the Black Garden.
//
// White radiolarian fluid ("Vex milk") under a horseshoe of jagged, mossy
// cliffs, with tall falls pouring down its steps in the middle, blossom
// trees clinging to the rock, moss-covered roots as thick as a cart reaching
// into the milk, and white and red flowers all over the bank.
//
// The cliff is one sheet of points: `makeCliffShape` says where its face is
// at any place along the wall and at any height, and everything that stands
// on it or pours down it (falls, trees, spires) asks the same function.
// All sizes are in metres; see scene-parts.js for what `context` holds.

import { WATER_LEVEL, fractalNoise, makeRockGeometry, smoothStep } from "../scene-terrain.js";
import { addRocks, capFog, countFor, isInFishStrip, isInLandingStrip, isInPlayLane, pickSpots } from "../scene-parts.js";
import { joinGeometries, makeCardMaterial, makeGrassMaterial, makeHangingCards, makeTuftGeometry, placeMany, shadeByHeight, taperedTube } from "../scene-plants.js";

// The foot of the cliff's back face seen from above, left to right:
// [x, z, how high the cliff stands there].
const CLIFF_LINE = [
  [-70, 16, 26], [-52, -3, 25], [-43, -19, 22], [-36, -34, 19], [-25, -46, 18], [-12, -53, 15.5], [0, -56, 13.5],
  [11, -55, 13], [22, -52, 13.5], [33, -43, 20], [42, -30, 25], [49, -14, 27], [57, 0, 28], [70, 16, 28],
];
// The two steps the falls land on, and how far each stands out from the face
// above it. Away from the falls the steps wander.
const LOWER_STEP = { height: 5.6, depth: 4.2 };
const UPPER_STEP = { height: 8.3, depth: 2.4 };
// The falls stand between these x, where the steps are level.
const FALLS_CENTRE_X = -1;
const FALLS_HALF_WIDTH = 13;
// Metres of cliff one copy of the stone picture covers, across and up.
const STONE_TILE = [8, 15];

// Every strand of the falls: where it stands, which step it leaves and which
// it lands on ("top", "upper", "lower", "water"), its width at the lip
// and at the foot, and how far sideways it slides on the way.
const FALL_STRANDS = [
  { x: -4.3, from: "top", to: "upper", startWidth: 1.4, endWidth: 2.4, drift: 0.2 },
  { x: -2.0, from: "top", to: "upper", startWidth: 1.2, endWidth: 2.2, drift: 0.3 },
  { x: 1.7, from: "top", to: "upper", startWidth: 1.3, endWidth: 2.4, drift: 0.5 },
  { x: -5.6, from: "upper", to: "lower", startWidth: 0.7, endWidth: 1.2, drift: -0.4 },
  { x: -3.1, from: "upper", to: "lower", startWidth: 3.9, endWidth: 4.3, drift: 0.2 },
  { x: 2.3, from: "upper", to: "lower", startWidth: 2.2, endWidth: 3.0, drift: 0.2 },
  { x: 2.6, from: "lower", to: "water", startWidth: 2.9, endWidth: 5.0, drift: 0.9 },
  { x: -2.7, from: "lower", to: "water", startWidth: 1.8, endWidth: 3.0, drift: -0.2 },
  { x: -4.4, from: "lower", to: "water", startWidth: 0.7, endWidth: 1.3, drift: -0.5 },
  { x: -9.4, from: "lower", to: "water", startWidth: 1.5, endWidth: 2.8, drift: -0.7 },
];

// Where the two great root mounds rise out of the milk, and where their
// roots go under: [x, z] of the far end and how thick the root starts.
const ROOT_MOUNDS = [
  {
    x: -17, z: -25, width: 6.2, height: 3.7, depth: 5.0,
    roots: [[-6.6, -18.2, 1.0], [-5.4, -28, 1.15], [-12.5, -12.8, 0.8], [-23, -12, 0.95], [-30, -19, 1.1], [-4.6, -36, 0.95], [-9, -21, 0.55], [-17.5, -14.5, 0.6]],
  },
  {
    x: 19.5, z: -32, width: 6.6, height: 3.9, depth: 5.0,
    roots: [[7.2, -20.5, 1.1], [5.6, -31, 1.2], [12.0, -15.0, 0.85], [23.5, -14.5, 1.0], [32, -21, 1.15], [4.8, -39.5, 1.0], [9.5, -25.5, 0.6], [17.5, -17, 0.65]],
  },
];

// Banks of teal haze in the hollows: [x, y, z, width, height, how thick].
const HAZE_BANKS = [
  [17, 5, -40, 36, 17, 0.5], [31, 6, -31, 32, 20, 0.45], [6, 3, -42, 30, 8, 0.24], [-14, 3, -41, 30, 9, 0.3], [-27, 4, -30, 26, 11, 0.24],
  [0, 15, -76, 70, 22, 0.5], [34, 14, -70, 60, 26, 0.5],
];

// The hollow stump standing in the milk on the left: its foot, and its two
// split halves as [x offset, z offset, height, thickness].
const STUMP = { x: -9.2, z: -12.6, halves: [[-0.32, 0, 3.3, 0.62], [0.42, -0.15, 2.7, 0.5]] };

// Flat, flowering shelves of rock just clear of the milk: [x, z, half width,
// half depth].
const FLOWER_SHELVES = [[12.5, -19.5, 4.2, 1.7], [5.2, -40.5, 5.2, 2.2], [-12.8, -19.4, 3.6, 1.6], [-7.5, -39, 4.2, 1.8], [24, -21, 4.5, 2.2], [-25.5, -17, 4.2, 2]];

/* ------------------------------------------------------------------ */
/* Pictures                                                             */
/* ------------------------------------------------------------------ */

// A fresh canvas of the given size.
function newCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// A canvas as a colour texture. It must be some material's `map` in the
// pond's group, so it is freed with the pond.
function wrapPicture(THREE, canvas, isTiling) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  if (isTiling) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  return texture;
}

// Smooth noise (0 to 1) that repeats every `periodX` by `periodY` cells.
function tilingNoise(pointX, pointY, periodX, periodY, values) {
  const cellX = Math.floor(pointX);
  const cellY = Math.floor(pointY);
  let blendX = pointX - cellX;
  let blendY = pointY - cellY;
  blendX = blendX * blendX * (3 - 2 * blendX);
  blendY = blendY * blendY * (3 - 2 * blendY);
  const left = cellX % periodX;
  const right = (cellX + 1) % periodX;
  const low = (cellY % periodY) * periodX;
  const high = ((cellY + 1) % periodY) * periodX;
  const near = values[low + left] + (values[low + right] - values[low + left]) * blendX;
  const far = values[high + left] + (values[high + right] - values[high + left]) * blendX;
  return near + (far - near) * blendY;
}

// The nearest and second nearest of a sheet of scattered points to a place
// on the picture (both 0 to 1, wrapping): long upright cells, `across` by
// `up` of them. Writes [distance to the edge between the two cells, the
// nearest cell's number] into `result`.
function nearestCell(pointX, pointY, across, up, scatter, result) {
  const placeX = pointX * across;
  const placeY = pointY * up;
  const cellX = Math.floor(placeX);
  const cellY = Math.floor(placeY);
  let nearest = 9;
  let second = 9;
  for (let stepY = -1; stepY <= 1; stepY += 1) {
    for (let stepX = -1; stepX <= 1; stepX += 1) {
      const index = ((cellY + stepY + up) % up) * across + ((cellX + stepX + across) % across);
      const offsetX = cellX + stepX + scatter[index * 3] - placeX;
      const offsetY = cellY + stepY + scatter[index * 3 + 1] - placeY;
      const distance = Math.sqrt(offsetX * offsetX + offsetY * offsetY);
      if (distance < nearest) {
        second = nearest;
        nearest = distance;
        result[1] = index;
      } else if (distance < second) {
        second = distance;
      }
    }
  }
  result[0] = second - nearest;
}

// The cliff's stone: olive-grey, broken into long upright splinters, each
// its own shade and lit along one side, with dark cracks between them and
// grit over everything.
function paintCliffStone(size, random) {
  const canvas = newCanvas(size, size);
  const context = canvas.getContext("2d");
  const image = context.createImageData(size, size);
  // [cells across, cells up] of the big and the small splinters.
  const sheets = [[7, 3], [19, 7]];
  const scatters = [];
  for (const sheet of sheets) {
    const scatter = new Float32Array(sheet[0] * sheet[1] * 3);
    for (let index = 0; index < scatter.length; index += 1) {
      scatter[index] = random();
    }
    scatters.push(scatter);
  }
  const grit = new Float32Array(120 * 70);
  const streaks = new Float32Array(56 * 6);
  const warp = new Float32Array(9 * 9);
  for (const values of [grit, streaks, warp]) {
    for (let index = 0; index < values.length; index += 1) {
      values[index] = random();
    }
  }
  const dark = [34, 35, 24];
  const middle = [118, 114, 80];
  const pale = [208, 198, 152];
  const found = [0, 0];
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const up = row / size;
      const bend = tilingNoise((column / size) * 9, up * 9, 9, 9, warp) - 0.5;
      const across = (column / size + bend * 0.07 + 1) % 1;
      const grain = tilingNoise((column / size) * 120, up * 70, 120, 70, grit);
      const streak = tilingNoise(across * 56, up * 6, 56, 6, streaks);
      let value = 0.2 + grain * 0.24 + streak * 0.2;
      let crack = 1;
      for (let index = 0; index < 2; index += 1) {
        nearestCell(across, up, sheets[index][0], sheets[index][1], scatters[index], found);
        value = value + (scatters[index][found[1] * 3 + 2] - 0.5) * (0.42 - index * 0.12) + 0.09;
        crack = crack * (0.35 + index * 0.25 + (0.65 - index * 0.25) * Math.min(1, found[0] * (9 - index * 3)));
      }
      value = Math.min(1, Math.max(0, (value + 0.06) * crack));
      const index = (row * size + column) * 4;
      for (let channel = 0; channel < 3; channel += 1) {
        let shade = 0;
        if (value < 0.5) {
          shade = dark[channel] + (middle[channel] - dark[channel]) * value * 2;
        } else {
          shade = middle[channel] + (pale[channel] - middle[channel]) * (value - 0.5) * 2;
        }
        image.data[index + channel] = shade;
      }
      image.data[index + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

// Fills a cut-out picture with white that is all but clear. Clear black
// would bleed into the petals when the picture is drawn small, far away.
function clearToWhite(context, size) {
  context.fillStyle = "rgba(255,255,255,0.004)";
  context.fillRect(0, 0, size, size);
}

// Draws one flower at (pointX, pointY), its petals round a small heart.
// `slimness` is a petal's width against the flower's radius.
function drawFlower(context, pointX, pointY, radius, turn, petalColour, heartColour, petals, slimness) {
  context.fillStyle = petalColour;
  for (let petal = 0; petal < petals; petal += 1) {
    const angle = turn + (petal / petals) * Math.PI * 2;
    context.beginPath();
    context.ellipse(pointX + Math.cos(angle) * radius * 0.52, pointY + Math.sin(angle) * radius * 0.52, radius * 0.55, radius * slimness, angle, 0, Math.PI * 2);
    context.fill();
  }
  context.fillStyle = heartColour;
  context.beginPath();
  context.arc(pointX, pointY, radius * 0.2, 0, Math.PI * 2);
  context.fill();
}

// A spray of blossom for the trees: thin dark red twigs fanning out from
// the bottom, with separate little bunches of white and pink flowers along
// them. The gaps between the bunches are wide enough to still be there when
// the tree is far away and the picture is drawn small.
function paintBlossomCard(random) {
  const size = 256;
  const canvas = newCanvas(size, size);
  const context = canvas.getContext("2d");
  clearToWhite(context, size);
  context.lineCap = "round";
  context.strokeStyle = "#5a2a2a";
  const bunches = [];
  for (let twig = 0; twig < 9; twig += 1) {
    let pointX = 128 + (random() - 0.5) * 40;
    let pointY = 226 - random() * 60;
    let heading = -Math.PI / 2 + ((twig + random()) / 9 - 0.5) * 3.4;
    for (let step = 0; step < 15; step += 1) {
      const nextX = pointX + Math.cos(heading) * 11;
      const nextY = pointY + Math.sin(heading) * 11;
      if (Math.hypot(nextX - 128, nextY - 128) > 106) {
        break;
      }
      context.lineWidth = 4 - step * 0.2;
      context.beginPath();
      context.moveTo(pointX, pointY);
      context.lineTo(nextX, nextY);
      context.stroke();
      pointX = nextX;
      pointY = nextY;
      heading = heading + (random() - 0.5) * 0.6;
      const bunchX = pointX + (random() - 0.5) * 26;
      const bunchY = pointY + (random() - 0.5) * 26;
      let isFree = step > 1;
      for (const bunch of bunches) {
        if (Math.hypot(bunch[0] - bunchX, bunch[1] - bunchY) < 25) {
          isFree = false;
        }
      }
      if (isFree) {
        bunches.push([bunchX, bunchY]);
      }
    }
  }
  const shades = ["#a87886", "#cf9fac", "#ecc6cf", "#fae6e8", "#fffaf6"];
  for (const bunch of bunches) {
    for (let flower = 0; flower < 9; flower += 1) {
      const angle = random() * Math.PI * 2;
      const distance = Math.sqrt(random()) * 13;
      // Each bunch is lit on top and shaded underneath.
      const light = 0.55 - (Math.sin(angle) * distance) / 34 + (random() - 0.5) * 0.4;
      const shade = shades[Math.min(4, Math.max(0, Math.floor(light * 5)))];
      drawFlower(context, bunch[0] + Math.cos(angle) * distance, bunch[1] + Math.sin(angle) * distance, 5 + random() * 3, random() * 6.3, shade, "#b0586a", 5, 0.36);
    }
  }
  return canvas;
}

// One lily-like flower from above for the carpets, white so each clump can
// be tinted, with a darker heart.
function paintCarpetFlower() {
  const canvas = newCanvas(64, 64);
  const context = canvas.getContext("2d");
  clearToWhite(context, 64);
  drawFlower(context, 32, 32, 29, 0.35, "#c9c4bd", "#c9c4bd", 6, 0.24);
  drawFlower(context, 32, 32, 26, 0.35, "#ffffff", "#c8b070", 6, 0.17);
  return canvas;
}

/* ------------------------------------------------------------------ */
/* The cliff                                                            */
/* ------------------------------------------------------------------ */

// 0 to 1, with sharp crests where the noise crosses its middle.
function ridge(value) {
  return 1 - Math.abs(value * 2 - 1);
}

// The cliff's shape. Returns { length, frameAt(along), faceAt(along, height),
// topAt(along), stepAt(along, name), alongAtX(x) }: `along` is metres from
// the wall's left end, and faceAt says how far (metres) the rock stands out
// from the wall's line toward the pond.
function makeCliffShape(THREE, seed) {
  const points = CLIFF_LINE.map((row) => {
    return new THREE.Vector3(row[0], row[2], row[1]);
  });
  // The heights ride along as the curve's y; lengths are measured on the
  // flat, by walking the curve once.
  const curve = new THREE.CatmullRomCurve3(points);
  const steps = 700;
  const walked = [];
  let length = 0;
  let previous = null;
  for (let step = 0; step <= steps; step += 1) {
    const point = curve.getPoint(step / steps);
    if (previous !== null) {
      length = length + Math.hypot(point.x - previous.x, point.z - previous.z);
    }
    walked.push({ x: point.x, z: point.z, height: point.y, along: length });
    previous = point;
  }

  // The place `along` the wall: its x, z, plain height, and the direction
  // (outX, outZ) that faces the pond.
  function frameAt(along) {
    let low = 0;
    let high = steps - 1;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (walked[middle].along <= along) {
        low = middle;
      } else {
        high = middle - 1;
      }
    }
    const from = walked[low];
    const to = walked[low + 1];
    const share = Math.min(1, Math.max(0, (along - from.along) / (to.along - from.along)));
    const directionX = to.x - from.x;
    const directionZ = to.z - from.z;
    const size = Math.hypot(directionX, directionZ);
    return {
      x: from.x + directionX * share,
      z: from.z + directionZ * share,
      height: from.height + (to.height - from.height) * share,
      outX: -directionZ / size,
      outZ: directionX / size,
    };
  }

  // How far along the wall the back face passes `pointX` (only the middle
  // of the wall, where it runs across the view).
  function alongAtX(pointX) {
    let nearest = walked[0];
    for (const place of walked) {
      if (Math.abs(place.x - pointX) < Math.abs(nearest.x - pointX)) {
        nearest = place;
      }
    }
    return nearest.along;
  }

  const fallsAlong = alongAtX(FALLS_CENTRE_X);
  const lips = FALL_STRANDS.filter((strand) => { return strand.from === "top"; }).map((strand) => { return alongAtX(strand.x); });

  // 1 beside the falls, 0 well away from them.
  function levelShare(along) {
    return 1 - smoothStep(FALLS_HALF_WIDTH * 0.6, FALLS_HALF_WIDTH * 1.5, Math.abs(along - fallsAlong));
  }

  // The jagged top of the wall, notched where a fall leaves it.
  function topAt(along) {
    const spikes = Math.pow(ridge(fractalNoise(along * 0.16, 3.1, seed + 1, 2)), 3) * 4.2;
    const teeth = (fractalNoise(along * 0.7, 9.4, seed + 2, 2) - 0.5) * 4.4;
    let top = frameAt(along).height + spikes + teeth;
    for (const lip of lips) {
      const near = Math.exp(-Math.pow((along - lip) / 1.3, 2));
      top = top + (12.9 - top) * near;
    }
    return top;
  }

  // The height and depth of a step at a place along the wall.
  function stepAt(along, name) {
    let step = LOWER_STEP;
    let offset = 20;
    if (name === "upper") {
      step = UPPER_STEP;
      offset = 40;
    }
    const share = levelShare(along);
    const wild = fractalNoise(along * 0.07, offset, seed + 4, 2);
    const small = fractalNoise(along * 0.5, offset, seed + 5, 2) - 0.5;
    const wildHeight = step.height * (0.55 + wild * 0.95) + small * 2.2;
    return {
      height: wildHeight + (step.height + small * 0.5 - wildHeight) * share,
      depth: step.depth * (1 + (1 - share) * (fractalNoise(along * 0.09, offset + 5, seed + 6, 2) - 0.5) * 1.5),
    };
  }

  // How far the rock stands out at a height: the steps, a skirt of fallen
  // rock at the foot, and upright ribs with sharp clefts between them.
  function faceAt(along, height) {
    const lower = stepAt(along, "lower");
    const upper = stepAt(along, "upper");
    let out = lower.depth * (1 - smoothStep(lower.height - 0.7, lower.height + 0.35, height));
    out = out + upper.depth * (1 - smoothStep(upper.height - 0.7, upper.height + 0.35, height));
    out = out + 2.6 * Math.exp(-Math.max(height, 0) / 1.1) - height * 0.05;
    const ribs = fractalNoise(along * 0.17 + height * 0.012, height * 0.035, seed + 7, 2) - 0.5;
    const clefts = ridge(fractalNoise(along * 0.42 + height * 0.02, height * 0.05 + 7, seed + 8, 2)) - 0.6;
    const chips = fractalNoise(along * 1.5, height * 0.28, seed + 9, 2) - 0.5;
    // Splinters of the wall, each standing a little further out than the next.
    const splinter = Math.floor(along * 0.52 + 0.5 * Math.sin(height * 0.35 + along * 0.2));
    const piece = Math.floor(height * 0.17 + fractalNoise(splinter, 3, seed + 10, 1) * 5);
    const block = fractalNoise(splinter, piece, seed + 11, 1) - 0.5;
    return out + ribs * 5.2 - clefts * 2.0 + chips * 0.9 + block * 1.5;
  }

  return { length, frameAt, faceAt, topAt, stepAt, alongAtX };
}

// A point on the cliff `out` metres in front of its line.
function cliffPoint(THREE, cliff, along, out, height) {
  const frame = cliff.frameAt(along);
  return new THREE.Vector3(frame.x + frame.outX * out, height, frame.z + frame.outZ * out);
}

// The wall itself as one sheet: columns along it, and rows spread evenly
// over each column's own outline so the steps are as finely cut as the
// faces. Darker in the clefts and under the steps.
function cliffWallGeometry(THREE, cliff, quality) {
  const columns = countFor(quality, 300, 200, 130);
  const rows = countFor(quality, 36, 26, 18);
  const positions = new Float32Array((columns + 1) * (rows + 1) * 3);
  const colours = new Float32Array(positions.length);
  const uvs = new Float32Array((columns + 1) * (rows + 1) * 2);
  const indices = [];
  const samples = 70;
  const outlineOut = new Float32Array(samples + 1);
  const outlineLength = new Float32Array(samples + 1);
  for (let column = 0; column <= columns; column += 1) {
    const along = (column / columns) * cliff.length;
    const frame = cliff.frameAt(along);
    const top = cliff.topAt(along);
    const bottom = WATER_LEVEL - 1.3;
    for (let sample = 0; sample <= samples; sample += 1) {
      outlineOut[sample] = cliff.faceAt(along, bottom + (sample / samples) * (top - bottom));
      outlineLength[sample] = 0;
      if (sample > 0) {
        outlineLength[sample] = outlineLength[sample - 1] + (top - bottom) / samples + Math.abs(outlineOut[sample] - outlineOut[sample - 1]) * 0.7;
      }
    }
    // How deep in a cleft this column is, against its neighbours.
    const leftFace = cliff.faceAt(Math.max(0, along - 1.4), top * 0.75);
    const rightFace = cliff.faceAt(Math.min(cliff.length, along + 1.4), top * 0.75);
    let sample = 0;
    for (let row = 0; row <= rows; row += 1) {
      const wanted = (row / rows) * outlineLength[samples];
      while (sample < samples - 1 && outlineLength[sample + 1] < wanted) {
        sample = sample + 1;
      }
      const share = (wanted - outlineLength[sample]) / (outlineLength[sample + 1] - outlineLength[sample]);
      const height = bottom + ((sample + share) / samples) * (top - bottom);
      const out = outlineOut[sample] + (outlineOut[sample + 1] - outlineOut[sample]) * share;
      const index = row * (columns + 1) + column;
      positions[index * 3] = frame.x + frame.outX * out;
      positions[index * 3 + 1] = height;
      positions[index * 3 + 2] = frame.z + frame.outZ * out;
      uvs[index * 2] = along / STONE_TILE[0];
      uvs[index * 2 + 1] = (height + out * 0.6) / STONE_TILE[1];
      const hollow = (leftFace + rightFace) / 2 - outlineOut[Math.round(samples * 0.75)];
      let shade = 1 - Math.min(0.55, Math.max(-0.22, hollow * 0.32));
      shade = shade * (0.6 + 0.4 * smoothStep(0, 0.7, height / top)) + 0.3 * smoothStep(0.8, 1, height / top);
      colours[index * 3] = shade;
      colours[index * 3 + 1] = shade;
      colours[index * 3 + 2] = shade;
      if (column < columns && row < rows) {
        const above = index + columns + 1;
        indices.push(index, index + 1, above, index + 1, above + 1, above);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// One upright splinter of rock: a rough, flattened post whose top is broken
// off at a slant. Options: { x, y, z, height, radius, shade, rows, leanX and
// leanZ (metres sideways at the top), taper (how much thinner the top is, 0 to
// 1), grain (how many times finer the stone picture is drawn) }.
function splinterGeometry(THREE, options, random) {
  const sides = 7;
  const rows = options.rows;
  const positions = [];
  const colours = [];
  const uvs = [];
  const indices = [];
  const slant = random() * Math.PI * 2;
  const noiseAt = random() * 90;
  // The last ring closes the broken top.
  for (let row = 0; row <= rows + 1; row += 1) {
    const up = Math.min(1, row / rows);
    let wide = 1;
    if (row > rows) {
      wide = 0.05;
    }
    for (let side = 0; side <= sides; side += 1) {
      const angle = ((side % sides) / sides) * Math.PI * 2;
      const rough = 0.6 + 0.8 * fractalNoise(noiseAt + (side % sides) * 0.9, noiseAt + up * 2.2, 77, 2);
      const radius = options.radius * rough * (1 - Math.pow(up, 1.4) * options.taper) * wide;
      const height = options.height * up * (1 - 0.34 * up * wide * (0.5 + 0.5 * Math.cos(angle - slant)));
      positions.push(
        options.x + Math.cos(angle) * radius + options.leanX * up * up,
        options.y + height,
        options.z + Math.sin(angle) * radius * 0.7 + options.leanZ * up * up,
      );
      const shade = options.shade * (0.6 + 0.62 * up) * (0.8 + 0.35 * (rough - 0.6));
      colours.push(shade, shade, shade);
      uvs.push(noiseAt + (side / sides) * options.radius * 6 * options.grain / STONE_TILE[0], (options.y + height) * options.grain / STONE_TILE[1]);
      if (row <= rows && side < sides) {
        const index = row * (sides + 1) + side;
        const above = index + sides + 1;
        indices.push(index, above, index + 1, index + 1, above, above + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Splinters and spires all along the cliff: on its rim, on both steps and
// in its foot, kept off the falls.
function cliffSplinters(THREE, context, cliff) {
  const { random, quality } = context;
  const parts = [];
  // Adds one splinter standing at a place on the cliff.
  function stand(along, out, footHeight, height, radius, shade) {
    const place = cliffPoint(THREE, cliff, along, out, footHeight);
    parts.push(splinterGeometry(THREE, {
      x: place.x, y: place.y, z: place.z, height, radius, shade, rows: countFor(quality, 7, 5, 4), taper: 0.66, grain: 1,
      leanX: (random() - 0.5) * height * 0.22, leanZ: (random() - 0.5) * height * 0.12,
    }, random));
  }
  // True where a fall comes down (so nothing may stand in front of it).
  function isAtFalls(along) {
    const pointX = cliff.frameAt(along).x;
    for (const strand of FALL_STRANDS) {
      if (Math.abs(pointX - strand.x) < 2.2) {
        return true;
      }
    }
    return false;
  }
  const rimCount = countFor(quality, 74, 54, 34);
  for (let index = 0; index < rimCount; index += 1) {
    const along = ((index + random()) / rimCount) * cliff.length;
    if (isAtFalls(along)) {
      continue;
    }
    let height = 4 + random() * random() * 8;
    let radius = 0.6 + height * 0.12;
    if (random() < 0.45) {
      // A broad broken block rather than a spire.
      height = height * 0.75;
      radius = radius * 1.9;
    }
    stand(along, cliff.faceAt(along, cliff.topAt(along)) - 0.3 + random() * 0.8, cliff.topAt(along) - height * 0.66, height, radius, 1.05);
  }
  // The tall needle just right of the falls, and its smaller companions.
  for (const needle of [[5.4, 8.8, 0.95], [6.9, 5.2, 1.0], [-6.4, 5.4, 0.8], [-0.2, 3.6, 0.55], [14.5, 6.4, 1.1], [-15.5, 6.8, 1.2]]) {
    const along = cliff.alongAtX(needle[0]);
    stand(along, cliff.faceAt(along, 13) - 0.6, 12, needle[1], needle[2], 1.05);
  }
  for (const name of ["lower", "upper"]) {
    const count = countFor(quality, 46, 32, 18);
    for (let index = 0; index < count; index += 1) {
      const along = ((index + random()) / count) * cliff.length;
      if (isAtFalls(along)) {
        continue;
      }
      const step = cliff.stepAt(along, name);
      const height = 2.2 + random() * 4;
      stand(along, cliff.faceAt(along, step.height - 0.9) - 0.7 - random(), step.height - height * 0.45, height, 0.5 + height * 0.16, 0.85);
    }
  }
  return parts;
}

// The material of the cliffs and the roots: the painted stone (twice, at two
// sizes, so its repeats never show) with moss on whatever faces up, darker
// when wet. Options: { haze (fog is capped here, so the wall never sinks
// into it), lowMoss (how much more moss grows low down), mossLift (how much
// moss there is anywhere), colour, isFaceted }.
function makeMossyMaterial(THREE, context, stonePicture, options) {
  const { quality, textures, wetness } = context;
  let material = null;
  if (quality === "high") {
    material = new THREE.MeshStandardMaterial({ map: stonePicture, bumpMap: stonePicture, bumpScale: 3.5, color: options.colour, vertexColors: true, roughness: 0.92, metalness: 0 });
  } else {
    material = new THREE.MeshLambertMaterial({ map: stonePicture, color: options.colour, vertexColors: true });
    if (quality === "medium") {
      material.bumpMap = stonePicture;
      material.bumpScale = 3.5;
    }
  }
  material.flatShading = options.isFaceted;
  const uniforms = { cliffMoss: { value: textures.moss }, cliffWetness: wetness, cliffLowMoss: { value: options.lowMoss }, cliffMossLift: { value: options.mossLift } };
  material.onBeforeCompile = function addMossyStone(shader) {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = "varying vec3 cliffWorld;\nvarying float cliffUp;\n" + shader.vertexShader.replace("#include <worldpos_vertex>", [
      "#include <worldpos_vertex>",
      "cliffWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      "cliffUp = normalize(objectNormal).y;",
    ].join("\n"));
    shader.fragmentShader = "varying vec3 cliffWorld;\nvarying float cliffUp;\nuniform sampler2D cliffMoss;\nuniform float cliffWetness;\nuniform float cliffLowMoss;\nuniform float cliffMossLift;\n" + shader.fragmentShader.replace("#include <map_fragment>", [
      "vec3 cliffStone = texture2D(map, vMapUv).rgb;",
      "float cliffBroad = texture2D(map, vMapUv * vec2(0.23, 0.31) + 0.37).g;",
      "cliffStone *= 0.55 + 1.1 * cliffBroad;",
      "vec3 mossTone = texture2D(cliffMoss, vMapUv * vec2(7.3, 12.9)).rgb;",
      "vec3 mossClump = texture2D(cliffMoss, vMapUv * vec2(1.7, 2.6) + 0.2).rgb;",
      "float lowness = 1.0 - smoothstep(3.0, 11.0, cliffWorld.y + (cliffBroad - 0.35) * 14.0);",
      "float mossShare = smoothstep(0.42, 0.66, cliffUp * 0.8 + lowness * cliffLowMoss + cliffMossLift + (mossClump.g - 0.2) * 0.8 + (0.35 - cliffStone.g) * 0.35);",
      "cliffStone = mix(cliffStone, mossTone * (0.5 + 2.2 * mossClump.g + 0.8 * cliffStone.g), mossShare);",
      "cliffStone *= 1.0 - 0.35 * cliffWetness;",
      "// Sodden and dark just over the milk.",
      "cliffStone *= 0.55 + 0.45 * smoothstep(-0.1, 0.7, cliffWorld.y);",
      "diffuseColor.rgb *= cliffStone;",
    ].join("\n"));
  };
  material.customProgramCacheKey = function cacheKey() {
    return "boundless-mossy";
  };
  const hazeUniform = { value: options.haze };
  context.hazeUniforms.push({ uniform: hazeUniform, base: options.haze });
  return capFog(material, hazeUniform);
}

// The great cliff round the pond, and a second, taller one far behind it
// whose spires stand pale in the haze over the falls.
function addCliffs(THREE, context, cliff, picture) {
  const { group, settings, quality } = context;
  const parts = [cliffWallGeometry(THREE, cliff, quality)];
  for (const splinter of cliffSplinters(THREE, context, cliff)) {
    parts.push(splinter);
  }
  const wall = new THREE.Mesh(joinGeometries(THREE, parts), makeMossyMaterial(THREE, context, picture, { haze: 0.5, lowMoss: 0.5, mossLift: -0.02, colour: "#ffffff", isFaceted: true }));
  wall.castShadow = true;
  wall.receiveShadow = true;
  group.add(wall);

  const columns = countFor(quality, 260, 180, 120);
  const rows = 9;
  const far = new THREE.PlaneGeometry(1, 1, columns, rows);
  const position = far.getAttribute("position");
  const uv = far.getAttribute("uv");
  for (let index = 0; index < position.count; index += 1) {
    const across = position.getX(index) * 230;
    const up = position.getY(index) + 0.5;
    const broad = fractalNoise(across * 0.03 + 20, 1, settings.seed + 21, 2);
    const spires = Math.pow(ridge(fractalNoise(across * 0.085 + 4, 2, settings.seed + 22, 2)), 2.5) * 9 * smoothStep(8, 24, Math.abs(across + 1));
    const teeth = (fractalNoise(across * 0.5, 3, settings.seed + 23, 2) - 0.5) * 7;
    const top = 9 + broad * 12 + spires + teeth + Math.abs(across) * 0.12;
    const ribs = (fractalNoise(across * 0.22, up * 0.7, settings.seed + 24, 3) - 0.5) * 12;
    position.setXYZ(index, across, up * top - 1, -92 + ribs + Math.abs(across) * 0.12 - up * 3);
    uv.setXY(index, across / 14, (up * top) / 26);
  }
  far.setAttribute("color", new THREE.BufferAttribute(new Float32Array(position.count * 3).fill(0.8), 3));
  far.computeVertexNormals();
  const farWall = new THREE.Mesh(far, makeMossyMaterial(THREE, context, picture, { haze: 0.82, lowMoss: 0, mossLift: -0.2, colour: "#5f9c8c", isFaceted: true }));
  group.add(farWall);
}

/* ------------------------------------------------------------------ */
/* The falls                                                            */
/* ------------------------------------------------------------------ */

const NOISE_GLSL = [
  "float hash(vec2 point) { return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453); }",
  "float noise(vec2 point) {",
  "  vec2 cell = floor(point);",
  "  vec2 blend = fract(point);",
  "  blend = blend * blend * (3.0 - 2.0 * blend);",
  "  return mix(mix(hash(cell), hash(cell + vec2(1.0, 0.0)), blend.x), mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), blend.x), blend.y);",
  "}",
].join("\n");

// One strand of milk as a ribbon down the cliff: it leaves the lip, arcs
// clear of the rock and lands on the next step. uv is across (0 to 1) and
// metres fallen; the vertex colour packs [a number of its own, how far down
// it is, its width / 6]. Returns { geometry, foot }.
function fallGeometry(THREE, cliff, strand, number) {
  const along = cliff.alongAtX(strand.x);
  // The height a strand starts or ends at.
  function heightOf(name) {
    if (name === "top") {
      return cliff.topAt(along);
    }
    if (name === "water") {
      return WATER_LEVEL - 0.05;
    }
    return cliff.stepAt(along, name).height;
  }
  // Each starts a little above its lip and ends behind the next one, so from
  // below they run together.
  const start = heightOf(strand.from) + 0.25;
  let end = heightOf(strand.to);
  if (strand.to !== "water") {
    end = end - 0.2;
  }
  const rows = 18;
  const across = 4;
  const positions = [];
  const colours = [];
  const uvs = [];
  const indices = [];
  let out = -100;
  const foot = new THREE.Vector3();
  for (let row = 0; row <= rows; row += 1) {
    const down = row / rows;
    const height = start + (end - start) * down;
    const width = strand.startWidth + (strand.endWidth - strand.startWidth) * Math.pow(down, 0.8);
    // Stay in front of the rock behind this row and of every row above it.
    if (height > end + 0.8 || row < 3) {
      for (const side of [-0.6, -0.3, 0, 0.3, 0.6]) {
        out = Math.max(out, cliff.faceAt(along + side * width, height) + 0.12);
      }
    }
    out = out + 0.055;
    for (let column = 0; column <= across; column += 1) {
      const share = column / across;
      const bulge = Math.sin(share * Math.PI) * 0.35;
      const slide = strand.drift * down * down + 0.12 * Math.sin(down * 5 + number * 2);
      const point = cliffPoint(THREE, cliff, along + slide + (share - 0.5) * width, out + bulge, height);
      positions.push(point.x, point.y, point.z);
      colours.push(number * 0.137, down, width / 6);
      uvs.push(share, start - height);
      if (row < rows && column < across) {
        const index = row * (across + 1) + column;
        const below = index + across + 1;
        indices.push(index, below, index + 1, index + 1, below, below + 1);
      }
    }
    foot.copy(cliffPoint(THREE, cliff, along + strand.drift, out + 0.4, height));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return { geometry, foot };
}

// The falls, and the spray where each strand lands. Returns what the
// weather needs to dim them.
function addFalls(THREE, context, cliff) {
  const { group, kit, random } = context;
  const strands = [];
  const puffs = [];
  // Adds one soft puff facing the camera: white spray (`haze` 0) or teal
  // haze (`haze` 1).
  function addPuff(pointX, pointY, pointZ, width, height, opacity, haze) {
    const puff = new THREE.PlaneGeometry(width, height);
    puff.translate(pointX, pointY, pointZ);
    const colours = new Float32Array(12);
    const number = random();
    for (let corner = 0; corner < 4; corner += 1) {
      colours[corner * 3] = number;
      colours[corner * 3 + 1] = opacity;
      colours[corner * 3 + 2] = haze;
    }
    puff.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    puffs.push(puff);
  }
  for (let index = 0; index < FALL_STRANDS.length; index += 1) {
    const strand = FALL_STRANDS[index];
    const { geometry, foot } = fallGeometry(THREE, cliff, strand, index + 1);
    strands.push(geometry);
    if (strand.to === "water") {
      for (let puff = 0; puff < 9; puff += 1) {
        const size = 1.3 + random() * 2.3;
        addPuff(foot.x + (random() - 0.5) * strand.endWidth * 2.0, WATER_LEVEL + 0.1 + random() * random() * 2.6, foot.z + 0.4 + random() * 1.4, size * 1.4, size * 1.2, 0.24, 0);
      }
      addPuff(foot.x, WATER_LEVEL + 1.8, foot.z + 1.7, 4 + strand.endWidth * 2, 6, 0.16, 0.25);
    } else {
      for (let puff = 0; puff < 3; puff += 1) {
        addPuff(foot.x + (random() - 0.5) * strand.endWidth * 0.8, foot.y + 0.3 + random() * 0.6, foot.z + 0.3, strand.endWidth * (0.8 + random() * 0.5), 1.4 + random(), 0.26, 0);
      }
    }
  }
  // Haze hanging in the hollows of the cliff, thickest to the right.
  for (const bank of HAZE_BANKS) {
    addPuff(bank[0], bank[1], bank[2], bank[3], bank[4], bank[5], 1);
  }
  const brightness = { value: 1 };
  const fallMaterial = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, brightness },
    vertexShader: "varying vec2 fallUv; varying vec3 fallShape; void main() { fallUv = uv; fallShape = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: [
      "uniform float time;",
      "uniform float brightness;",
      "varying vec2 fallUv;",
      "varying vec3 fallShape;",
      NOISE_GLSL,
      "void main() {",
      "  float width = fallShape.z * 6.0;",
      "  float side = fallUv.x * width + fallShape.x * 50.0;",
      "  float fallen = fallUv.y;",
      "  float broad = noise(vec2(side * 2.6, (fallen - time * 4.2) * 0.3));",
      "  float threads = noise(vec2(side * 7.5, (fallen - time * 6.0) * 0.45));",
      "  float drops = noise(vec2(side * 15.0, (fallen - time * 7.0) * 1.7));",
      "  float edge = min(fallUv.x, 1.0 - fallUv.x) * width;",
      "  float body = smoothstep(0.02, 0.42, edge + (broad - 0.55) * (0.3 + 0.6 * fallShape.y));",
      "  float ragged = mix(1.0, smoothstep(0.12, 0.6, threads * 0.7 + drops * 0.4), 0.25 + 0.5 * fallShape.y);",
      "  float alpha = body * ragged * smoothstep(0.0, 0.05, fallShape.y * (0.5 + broad)) * (1.0 - 0.45 * smoothstep(0.86, 1.0, fallShape.y));",
      "  float light = 0.5 * broad + 0.3 * threads + 0.2 * drops;",
      "  vec3 colour = mix(vec3(0.44, 0.62, 0.58), vec3(1.12, 1.16, 1.12), smoothstep(0.18, 0.55, light));",
      "  gl_FragColor = vec4(colour * brightness, alpha * 0.97);",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const falls = new THREE.Mesh(joinGeometries(THREE, strands), fallMaterial);
  falls.renderOrder = 1;
  group.add(falls);
  context.extras.waterfall = fallMaterial;

  const sprayMaterial = new THREE.ShaderMaterial({
    uniforms: { time: fallMaterial.uniforms.time, brightness, puffPicture: { value: kit.puff(29) } },
    vertexShader: "varying vec2 puffUv; varying float puffShare; varying float puffHaze; uniform float time; void main() { puffUv = uv; vec3 moved = position; float beat = sin(time * 0.9 + color.x * 40.0); moved.y += (uv.y - 0.3) * beat * 0.3; moved.x += beat * 0.12; puffShare = color.y * (0.88 + 0.12 * beat); puffHaze = color.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(moved, 1.0); }",
    fragmentShader: [
      "uniform sampler2D puffPicture;",
      "uniform float brightness;",
      "varying vec2 puffUv;",
      "varying float puffShare;",
      "varying float puffHaze;",
      "void main() {",
      "  gl_FragColor = vec4(mix(vec3(0.8, 0.94, 0.88), vec3(0.1, 0.3, 0.23), puffHaze) * brightness, texture2D(puffPicture, puffUv).a * puffShare);",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  });
  const spray = new THREE.Mesh(joinGeometries(THREE, puffs), sprayMaterial);
  spray.renderOrder = 2;
  group.add(spray);
  return brightness;
}

/* ------------------------------------------------------------------ */
/* Roots and shelves                                                    */
/* ------------------------------------------------------------------ */

// Pushes a tube's surface in and out, so roots look grown, not turned.
function roughen(geometry, amount, seed) {
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  for (let index = 0; index < position.count; index += 1) {
    const pointX = position.getX(index);
    const pointY = position.getY(index);
    const pointZ = position.getZ(index);
    const push = (fractalNoise(pointX * 0.9 + pointY * 0.8, pointZ * 0.9 - pointY * 0.6, seed, 3) - 0.5) * 2 * amount;
    position.setXYZ(index, pointX + normal.getX(index) * push, pointY + normal.getY(index) * push, pointZ + normal.getZ(index) * push);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Gives a rock uvs in metres for the stone picture, seen from the front and
// from above at once, so neither its sides nor its top stretch. `grain` is
// how many times finer than the cliff's the picture is drawn.
function wrapFromAbove(THREE, geometry, grain) {
  const position = geometry.getAttribute("position");
  const uvs = new Float32Array(position.count * 2);
  for (let index = 0; index < position.count; index += 1) {
    uvs[index * 2] = (position.getX(index) + position.getZ(index) * 0.35) * grain / STONE_TILE[0];
    uvs[index * 2 + 1] = (position.getY(index) * 1.2 - position.getZ(index)) * 1.4 * grain / STONE_TILE[1];
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  return geometry;
}

// The root mounds, their roots reaching into the milk, the hollow stump,
// the flower shelves at their feet, and moss hanging from the roots and the
// cliff's steps.
function addRoots(THREE, context, cliff, picture) {
  const { group, settings, random, quality, kit, sway } = context;
  const bark = makeMossyMaterial(THREE, context, picture, { haze: 0.5, lowMoss: 0.1, mossLift: 0.02, colour: "#e2cfa6", isFaceted: false });
  const parts = [];
  const mossPoints = [];
  const segments = countFor(quality, 20, 14, 7);
  const sides = countFor(quality, 10, 7, 5);
  // One root through `points`, thick to thin, with moss hanging below it.
  function addRoot(points, startRadius, endRadius) {
    const curve = new THREE.CatmullRomCurve3(points);
    const root = roughen(taperedTube(THREE, curve, segments, sides, startRadius, endRadius), startRadius * 0.34, settings.seed + parts.length);
    // The cracks in the picture run along the root, as the grain of its bark.
    const uvs = new Float32Array((segments + 1) * (sides + 1) * 2);
    for (let index = 0; index < uvs.length / 2; index += 1) {
      uvs[index * 2] = ((index % (sides + 1)) / sides) * Math.max(1, Math.round(startRadius * 1.4)) * 0.5;
      uvs[index * 2 + 1] = (Math.floor(index / (sides + 1)) / segments) * curve.getLength() / 9;
    }
    root.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    parts.push(root);
    const strandCount = countFor(quality, 5, 4, 2);
    for (let strand = 0; strand < strandCount; strand += 1) {
      const share = 0.15 + random() * 0.6;
      const point = curve.getPointAt(share);
      if (point.y > 1) {
        const radius = startRadius + (endRadius - startRadius) * share;
        point.y = point.y - radius * 0.35;
        point.z = point.z + radius * 0.85;
        mossPoints.push(point);
      }
    }
    return curve;
  }
  const rockDetail = countFor(quality, 8, 7, 5);
  for (let index = 0; index < ROOT_MOUNDS.length; index += 1) {
    const mound = ROOT_MOUNDS[index];
    const hill = makeRockGeometry(THREE, settings.seed + 60 + index, rockDetail, 1);
    hill.scale(mound.width, mound.height, mound.depth);
    hill.translate(mound.x, WATER_LEVEL - 0.4, mound.z);
    parts.push(wrapFromAbove(THREE, hill, 1.4));
    for (const root of mound.roots) {
      const reachX = root[0] - mound.x;
      const reachZ = root[1] - mound.z;
      // Each winds its own way, over a hump or two, and slides into the milk.
      const firstBend = (random() - 0.5) * 0.4;
      const secondBend = firstBend * -0.8 + (random() - 0.5) * 0.3;
      const height = mound.height * (0.7 + random() * 0.2);
      const curve = addRoot([
        new THREE.Vector3(mound.x + reachX * 0.06, height, mound.z + reachZ * 0.06),
        new THREE.Vector3(mound.x + reachX * 0.28 - reachZ * firstBend * 0.7, height * 0.8, mound.z + reachZ * 0.28 + reachX * firstBend * 0.7),
        new THREE.Vector3(mound.x + reachX * 0.5 - reachZ * firstBend * 0.5, height * 0.4 + random() * 0.5, mound.z + reachZ * 0.5 + reachX * firstBend * 0.5),
        new THREE.Vector3(mound.x + reachX * 0.76 - reachZ * secondBend * 0.6, 0.35 + random() * 0.5, mound.z + reachZ * 0.76 + reachX * secondBend * 0.6),
        new THREE.Vector3(root[0], WATER_LEVEL - 0.25, root[1]),
        new THREE.Vector3(root[0] + reachX * 0.07, WATER_LEVEL - 0.9, root[1] + reachZ * 0.07),
      ], root[2], root[2] * 0.3);
      // A thinner root parts from it and dives into the milk on its own.
      for (let fork = 0; fork < 2; fork += 1) {
        const from = curve.getPointAt(0.34 + fork * 0.2 + random() * 0.1);
        const turn = Math.atan2(reachZ, reachX) + (fork * 2 - 1) * (0.7 + random() * 0.5);
        const reach = 2.2 + random() * 2.4;
        const endX = from.x + Math.cos(turn) * reach;
        const endZ = from.z + Math.sin(turn) * reach;
        if (isInPlayLane(endX, endZ)) {
          continue;
        }
        addRoot([
          from,
          new THREE.Vector3(from.x + Math.cos(turn) * reach * 0.45, from.y * 0.82, from.z + Math.sin(turn) * reach * 0.45),
          new THREE.Vector3(endX, WATER_LEVEL - 0.6, endZ),
        ], root[2] * 0.45, root[2] * 0.16);
      }
    }
  }
  // The stump: two split halves of a dead trunk on their own mossy hump.
  const hump = makeRockGeometry(THREE, settings.seed + 71, rockDetail - 2, 1);
  hump.scale(1.7, 1.0, 1.3);
  hump.translate(STUMP.x, WATER_LEVEL - 0.1, STUMP.z);
  parts.push(wrapFromAbove(THREE, hump, 2.4));
  for (const half of STUMP.halves) {
    parts.push(splinterGeometry(THREE, { x: STUMP.x + half[0], y: 0, z: STUMP.z + half[1], height: half[2], radius: half[3], shade: 0.78, rows: 8, taper: 0.42, grain: 3.4, leanX: half[0] * 0.5, leanZ: 0 }, random));
  }
  for (let root = 0; root < 6; root += 1) {
    const heading = root * 1.05 + random() * 0.5;
    const reach = 1.7 + random() * 1.3;
    addRoot([
      new THREE.Vector3(STUMP.x, 0.95, STUMP.z),
      new THREE.Vector3(STUMP.x + Math.cos(heading) * reach * 0.45, 0.55, STUMP.z + Math.sin(heading) * reach * 0.4),
      new THREE.Vector3(STUMP.x + Math.cos(heading + 0.3) * reach * 0.8, 0.12, STUMP.z + Math.sin(heading + 0.3) * reach * 0.7),
      new THREE.Vector3(STUMP.x + Math.cos(heading + 0.2) * reach, WATER_LEVEL - 0.4, STUMP.z + Math.sin(heading + 0.2) * reach * 0.9),
    ], 0.3, 0.1);
  }
  for (let index = 0; index < FLOWER_SHELVES.length; index += 1) {
    const shelf = FLOWER_SHELVES[index];
    const slab = makeRockGeometry(THREE, settings.seed + 80 + index, rockDetail - 2, 1);
    const position = slab.getAttribute("position");
    for (let vertex = 0; vertex < position.count; vertex += 1) {
      // Flat on top, with a ragged edge.
      position.setY(vertex, Math.min(position.getY(vertex), 0.34 + position.getY(vertex) * 0.12));
    }
    slab.scale(shelf[2], 0.75, shelf[3]);
    slab.translate(shelf[0], WATER_LEVEL - 0.02, shelf[1]);
    slab.computeVertexNormals();
    parts.push(wrapFromAbove(THREE, slab, 1.6));
  }
  const mesh = new THREE.Mesh(joinGeometries(THREE, parts), bark);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  const mossMaterial = makeCardMaterial(THREE, kit.hangingMoss("#93a83c", 43), sway, 0.02, "root-moss");
  mossMaterial.vertexColors = false;
  const ledgePoints = [];
  const drapeCount = countFor(quality, 90, 60, 34);
  for (let drape = 0; drape < drapeCount; drape += 1) {
    const along = cliff.length * (0.14 + random() * 0.72);
    let name = "lower";
    if (random() < 0.4) {
      name = "upper";
    }
    const height = cliff.stepAt(along, name).height - 0.5 - random() * 0.5;
    const point = cliffPoint(THREE, cliff, along, cliff.faceAt(along, height) + 0.25, height);
    // The near ends of the wall stand dark against the haze, where moss this
    // pale would seem to float.
    let shouldSkip = point.z > -34;
    for (const strand of FALL_STRANDS) {
      if (Math.abs(point.x - strand.x) < 2) {
        shouldSkip = true;
      }
    }
    if (!shouldSkip) {
      ledgePoints.push(point);
    }
  }
  const drapes = [makeHangingCards(THREE, mossPoints, 1.6, 0.9, random), makeHangingCards(THREE, ledgePoints, 3.4, 1.7, random)];
  group.add(new THREE.Mesh(joinGeometries(THREE, drapes), mossMaterial));
}

/* ------------------------------------------------------------------ */
/* Blossom trees                                                        */
/* ------------------------------------------------------------------ */

// Leaves and petals are lit the same from both sides: without this, the
// cards seen from behind would turn black.
function lightBothSides(THREE, material, cacheName) {
  const addWind = material.onBeforeCompile;
  material.onBeforeCompile = function keepNormals(shader, renderer) {
    addWind.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace("gl_FrontFacing ? 1.0 : - 1.0", "1.0"));
  };
  material.customProgramCacheKey = function cacheKey() {
    return "boundless-petals-" + cacheName;
  };
  return material;
}

// A blossom tree at scale 1: thin dark red stems twisted together, gripping
// the rock with their own roots, and crooked limbs that each end in a cloud
// of blossom sprays. Options: { height (of the crown's top), reach (how far
// it spreads), leanX (metres), stems, limbs, sprays (cards a cloud) }.
// Returns { crown, wood }.
function makeBlossomTree(THREE, random, quality, options) {
  const wood = [];
  const sprays = [];
  // Adds a tapering branch through `points`.
  function addBranch(points, startRadius, endRadius, segments, sides) {
    wood.push(taperedTube(THREE, new THREE.CatmullRomCurve3(points), segments, sides, startRadius, endRadius));
  }
  // Mostly toward the sun, so no spray turns its back on it and goes grey.
  const sunward = new THREE.Vector3(0.3, 0.8, 0.5);
  // Adds one spray card at `centre` + `offset`, turned and tipped at random,
  // lit from the way it faces out of its cloud.
  function addSpray(centre, offset, size, shade) {
    const card = new THREE.PlaneGeometry(size, size);
    card.rotateZ((random() - 0.5) * 2.4);
    card.rotateX((random() - 0.5) * 1.5);
    card.rotateY((random() - 0.5) * 2.6);
    card.translate(centre.x + offset.x, centre.y + offset.y, centre.z + offset.z);
    const facing = offset.clone().multiplyScalar(0.7).add(sunward).normalize();
    const normals = card.getAttribute("normal");
    for (let corner = 0; corner < 4; corner += 1) {
      normals.setXYZ(corner, facing.x, facing.y, facing.z);
    }
    card.setAttribute("color", new THREE.BufferAttribute(new Float32Array(12).fill(shade), 3));
    sprays.push(card);
  }
  const fork = new THREE.Vector3(options.leanX * 0.6, options.height * 0.4, 0.15);
  for (let stem = 0; stem < options.stems; stem += 1) {
    const turn = (stem / options.stems) * Math.PI * 2 + random();
    const apart = 0.17;
    addBranch([
      new THREE.Vector3(Math.cos(turn) * apart * 1.8, -0.5, Math.sin(turn) * apart * 1.8),
      new THREE.Vector3(Math.cos(turn + 1.6) * apart - options.leanX * 0.2, fork.y * 0.35, Math.sin(turn + 1.6) * apart),
      new THREE.Vector3(Math.cos(turn + 3) * apart + options.leanX * 0.25, fork.y * 0.72, Math.sin(turn + 3) * apart),
      fork,
    ], 0.17, 0.1, countFor(quality, 7, 6, 4), countFor(quality, 5, 5, 4));
  }
  for (let root = 0; root < options.stems + 2; root += 1) {
    const heading = (root / (options.stems + 2)) * Math.PI * 2 + random() * 0.8;
    const reach = 0.7 + random() * 0.9;
    addBranch([
      new THREE.Vector3(0, 0.5, 0),
      new THREE.Vector3(Math.cos(heading) * reach * 0.5, 0.3, Math.sin(heading) * reach * 0.5),
      new THREE.Vector3(Math.cos(heading) * reach, -0.9, Math.sin(heading) * reach),
    ], 0.12, 0.04, countFor(quality, 4, 4, 3), countFor(quality, 4, 4, 3));
  }
  for (let limb = 0; limb < options.limbs; limb += 1) {
    const heading = limb * 2.4 + random() * 0.6;
    // From low, wide clouds to a few high in the middle.
    const share = limb / (options.limbs - 1);
    const reach = options.reach * (1 - 0.62 * share * share) * (0.6 + random() * 0.5);
    const endY = options.height * (0.36 + 0.58 * share) + (random() - 0.5) * 0.9;
    const end = new THREE.Vector3(fork.x + Math.cos(heading) * reach + options.leanX * share, endY, fork.z + Math.sin(heading) * reach * 0.75);
    addBranch([
      fork,
      new THREE.Vector3(fork.x + (end.x - fork.x) * 0.3, Math.max(fork.y, endY) * 0.98 + 0.1, fork.z + (end.z - fork.z) * 0.25),
      new THREE.Vector3(fork.x + (end.x - fork.x) * 0.68 + (random() - 0.5) * 0.5, (fork.y + endY) / 2 + 0.35, fork.z + (end.z - fork.z) * 0.7),
      end,
    ], 0.075, 0.02, countFor(quality, 6, 5, 3), countFor(quality, 4, 4, 3));
    const cloudWidth = options.reach * (0.3 + random() * 0.16);
    for (let spray = 0; spray < options.sprays; spray += 1) {
      const angle = random() * Math.PI * 2;
      const level = random() * 2 - 0.8;
      const ring = Math.sqrt(Math.max(0.05, 1 - level * level * 0.6)) * (0.3 + random() * 0.85);
      const offset = new THREE.Vector3(Math.cos(angle) * ring * cloudWidth, level * cloudWidth * 0.55, Math.sin(angle) * ring * cloudWidth);
      addSpray(end, offset, (0.55 + random() * 0.5) * countFor(quality, 1, 1.12, 1.35), 0.8 + 0.3 * Math.min(1, Math.max(0, level * 0.6 + 0.4)));
    }
  }
  const woodGeometry = joinGeometries(THREE, wood);
  shadeByHeight(THREE, woodGeometry, "#46211f", "#7a3f3c", 0, options.height * 0.7);
  return { crown: joinGeometries(THREE, sprays), wood: woodGeometry };
}

// Every blossom tree: the big ones on the root mounds, one leaning in from
// each side of the bank, and small ones clinging to the cliff's steps. Returns
// the blossom's material, for the weather.
function addBlossomTrees(THREE, context, cliff) {
  const { group, random, quality, terrain, sway } = context;
  const sprays = countFor(quality, 20, 14, 9);
  const kinds = [
    makeBlossomTree(THREE, random, quality, { height: 4.6, reach: 3.5, leanX: 0.9, stems: 3, limbs: 19, sprays }),
    makeBlossomTree(THREE, random, quality, { height: 4.0, reach: 3.7, leanX: -1.2, stems: 3, limbs: 15, sprays }),
    makeBlossomTree(THREE, random, quality, { height: 2.0, reach: 1.7, leanX: 0.3, stems: 1, limbs: 6, sprays: Math.round(sprays * 1.1) }),
  ];
  const items = [[], [], []];
  // Stands a tree on top of a root mound, a little toward the camera.
  function onMound(mound, offsetX, offsetZ, scale, kind, rotation) {
    items[kind].push({ x: mound.x + offsetX, y: mound.height * 0.86, z: mound.z + offsetZ, scale, rotation });
  }
  onMound(ROOT_MOUNDS[0], 1.6, 1.2, 1.3, 0, 0.2);
  onMound(ROOT_MOUNDS[1], -1.2, 1.0, 1.25, 1, 0);
  onMound(ROOT_MOUNDS[1], 3.8, -0.4, 0.9, 0, 0.9);
  for (const spot of [[-15.4, -8.6, 1.15, 0, 0.1], [18.2, -9.2, 1.1, 0, -0.5], [-29, -14, 1.2, 1, 0.8]]) {
    items[spot[3]].push({ x: spot[0], y: Math.max(terrain.heightAt(spot[0], spot[1]), WATER_LEVEL) - 0.1, z: spot[1], scale: spot[2], rotation: spot[4] });
  }
  // On the steps: [x, step, size].
  const ledges = [[-7.3, "lower", 1.1], [-12.4, "lower", 1.6], [-8.4, "upper", 0.85], [6.6, "lower", 1.1], [5.6, "upper", 0.8], [13.6, "lower", 1.5], [-17, "upper", 1.4]];
  for (const ledge of ledges) {
    const along = cliff.alongAtX(ledge[0]);
    const step = cliff.stepAt(along, ledge[1]);
    const place = cliffPoint(THREE, cliff, along, cliff.faceAt(along, step.height - 0.7) - 0.4, step.height - 0.45);
    items[2].push({ x: place.x, y: place.y, z: place.z, sx: ledge[2] * 1.1, sy: ledge[2] * (0.8 + random() * 0.3), sz: ledge[2], rotation: (random() - 0.5) * 1.6 });
  }
  const crownMaterial = lightBothSides(THREE, makeCardMaterial(THREE, wrapPicture(THREE, paintBlossomCard(random), false), sway, 0.008, "blossom"), "blossom");
  // Lower where fewer pixels are drawn, or small far sprays would wear away.
  crownMaterial.alphaTest = countFor(quality, 0.43, 0.42, 0.34);
  crownMaterial.color.set("#f6dee1");
  // The trees on the cliff stay pink however thick the rain's haze.
  const crownHaze = { value: 0.12 };
  context.hazeUniforms.push({ uniform: crownHaze, base: 0.12 });
  capFog(crownMaterial, crownHaze);
  const woodMaterial = new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true });
  for (let kind = 0; kind < kinds.length; kind += 1) {
    placeMany(THREE, group, kinds[kind].crown, crownMaterial, items[kind]).castShadow = kind < 2;
    placeMany(THREE, group, kinds[kind].wood, woodMaterial, items[kind]);
  }
  return crownMaterial;
}

/* ------------------------------------------------------------------ */
/* Flowers                                                              */
/* ------------------------------------------------------------------ */

// A clump of small flowers on stalks too thin to see: tilted cards at
// different heights, about half a metre across at scale 1.
function flowerClumpGeometry(THREE, random, quality) {
  const cards = [];
  const count = countFor(quality, 9, 9, 6);
  for (let flower = 0; flower < count; flower += 1) {
    const size = 0.05 + random() * 0.035;
    const card = new THREE.PlaneGeometry(size, size);
    card.rotateZ(random() * 6.3);
    card.rotateX(-Math.PI / 2 + 0.35 + random() * 0.5);
    card.rotateY((random() - 0.5) * 1.6);
    const angle = random() * Math.PI * 2;
    const distance = Math.sqrt(random()) * 0.25;
    const lift = random();
    card.translate(Math.cos(angle) * distance, 0.04 + lift * 0.09, Math.sin(angle) * distance);
    // Low ones stand in the shade of the rest.
    card.setAttribute("color", new THREE.BufferAttribute(new Float32Array(12).fill(0.58 + lift * 0.42), 3));
    const normals = card.getAttribute("normal");
    for (let corner = 0; corner < 4; corner += 1) {
      normals.setXYZ(corner, 0, 0.92, 0.39);
    }
    cards.push(card);
  }
  return joinGeometries(THREE, cards);
}

// The colour of the carpet at a place: broad drifts of white with a streak
// of red through them. Returns null for a bare gap.
function carpetColourAt(pointX, pointZ, seed, random) {
  // Thickest to both sides of where you stand.
  const aside = smoothStep(0.8, 4, Math.abs(pointX));
  const drift = fractalNoise(pointX * 0.55 + 9, pointZ * 0.9 + 9, seed + 41, 2);
  if (drift + aside * 0.17 + smoothStep(-2, -1, pointZ) * 0.06 < 0.43 + random() * 0.16) {
    return null;
  }
  const streak = fractalNoise(pointX * 0.3 + 31, pointZ * 0.7 + 5, seed + 42, 2) + (random() - 0.5) * 0.08;
  if (streak > 0.5) {
    return ["#7c1f28", "#9a2a32", "#b23c42", "#c55a5c"][Math.floor(random() * 4)];
  }
  if (random() < 0.12) {
    return "#f3b8c4";
  }
  return "#f4eee4";
}

// The flower carpets on the bank and on every shelf in the milk.
function addFlowerCarpets(THREE, context) {
  const { group, settings, random, quality, terrain, sway } = context;
  const items = [];
  const bankSpots = pickSpots(random, countFor(quality, 2300, 1100, 520), { minimumX: -11, maximumX: 11, nearZ: -0.6, farZ: -3.3 }, (pointX, pointZ) => {
    return terrain.heightAt(pointX, pointZ) > WATER_LEVEL + 0.12;
  });
  for (const spot of bankSpots) {
    const colour = carpetColourAt(spot.x, spot.z, settings.seed, random);
    if (colour === null) {
      continue;
    }
    let scale = 0.8 + random() * 0.6;
    if (isInFishStrip(spot.x, spot.z)) {
      // The landed fish must not lie hidden among them.
      if (Math.abs(spot.x) < 1 && spot.z < -1.6) {
        continue;
      }
      scale = 0.62;
    } else if (isInLandingStrip(spot.x, spot.z) || (Math.abs(spot.x) < 5.7 && spot.z > -1.5)) {
      // Low and thin where the others' fish land, and between there and the eye.
      if (random() < 0.65) {
        continue;
      }
      scale = 0.55;
    }
    items.push({ x: spot.x, y: terrain.heightAt(spot.x, spot.z) - 0.02, z: spot.z, scale, rotation: (random() - 0.5) * 1.8, colour });
  }
  const perShelf = countFor(quality, 110, 64, 26);
  for (const shelf of FLOWER_SHELVES) {
    for (let index = 0; index < perShelf; index += 1) {
      const angle = random() * Math.PI * 2;
      const distance = Math.sqrt(random()) * 0.82;
      const pointX = shelf[0] + Math.cos(angle) * distance * shelf[2];
      const pointZ = shelf[1] + Math.sin(angle) * distance * shelf[3];
      let colour = "#f4eee4";
      if (fractalNoise(pointX * 0.35, pointZ * 0.7, settings.seed + 43, 2) > 0.52) {
        colour = "#b03038";
      }
      items.push({ x: pointX, y: WATER_LEVEL + 0.2, z: pointZ, scale: 2.0 + random() * 1.2, rotation: (random() - 0.5) * 1.8, colour });
    }
  }
  const material = lightBothSides(THREE, makeCardMaterial(THREE, wrapPicture(THREE, paintCarpetFlower(), false), sway, 0.05, "carpet"), "carpet");
  material.alphaTest = 0.4;
  placeMany(THREE, group, flowerClumpGeometry(THREE, random, quality), material, items);
}

// Short, mossy grass on the bank, and a few taller tufts to the sides (the
// pond's own grass would also cover shores that are cliff here).
function addBankGrass(THREE, context) {
  const { group, settings, random, quality, terrain, sway } = context;
  const tuft = makeTuftGeometry(THREE, random, { bladeCount: countFor(quality, 9, 6, 5), height: 1, width: countFor(quality, 0.034, 0.044, 0.05), spread: 0.09, lean: 0.75, baseColour: settings.tuftBase, tipColour: settings.tuftTip });
  const items = [];
  const spots = pickSpots(random, countFor(quality, 1150, 480, 260), { minimumX: -13, maximumX: 13, nearZ: -0.6, farZ: -4 }, (pointX, pointZ) => {
    return terrain.heightAt(pointX, pointZ) > WATER_LEVEL + 0.13;
  });
  for (const spot of spots) {
    let size = 0.1 + random() * 0.1;
    if (Math.abs(spot.x) > 3.4) {
      size = 0.16 + random() * 0.2;
    }
    const shade = 0.7 + random() * 0.4;
    items.push({ x: spot.x, y: terrain.heightAt(spot.x, spot.z) - 0.01, z: spot.z, sx: size * 1.2, sy: size, sz: size * 1.2, rotation: random() * 6.3, colour: new THREE.Color(shade, shade, shade) });
  }
  placeMany(THREE, group, tuft, makeGrassMaterial(THREE, sway, 0.12, "grass"), items).receiveShadow = true;
}

/* ------------------------------------------------------------------ */
/* Lights in the dark                                                   */
/* ------------------------------------------------------------------ */

// Thin, jagged threads of Vex light in the cracks of the darker right-hand
// cliff and the roots, as one mesh of slim ribbons.
function addGlowingCracks(THREE, context, cliff) {
  const { group, random, quality } = context;
  const positions = [];
  const indices = [];
  const count = countFor(quality, 26, 20, 12);
  for (let crack = 0; crack < count; crack += 1) {
    // Mostly down the right wall, a few on the left.
    let along = cliff.length * (0.62 + random() * 0.26);
    if (crack % 5 === 0) {
      along = cliff.length * (0.16 + random() * 0.2);
    }
    let height = 6 + random() * 9;
    const pieces = 4 + Math.floor(random() * 5);
    for (let piece = 0; piece <= pieces; piece += 1) {
      const point = cliffPoint(THREE, cliff, along, cliff.faceAt(along, height) + 0.35, height);
      const width = 0.035 * Math.sin(((piece + 0.3) / (pieces + 0.6)) * Math.PI) + 0.008;
      positions.push(point.x - width, point.y, point.z, point.x + width, point.y, point.z);
      if (piece < pieces) {
        const first = positions.length / 3 - 2;
        indices.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
      }
      along = along + (random() - 0.5) * 0.7;
      height = height - 0.2 - random() * 0.45;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({ color: "#5fe8c0", side: THREE.DoubleSide, fog: false, transparent: true, opacity: 0.6, depthWrite: false });
  group.add(new THREE.Mesh(geometry, material));
}

// Faint motes of light drifting in the air over the milk and up in the sky.
function addMotes(THREE, context) {
  const { group, random, quality, extras } = context;
  const count = countFor(quality, 90, 60, 34);
  const positions = new Float32Array(count * 3);
  const colours = new Float32Array(count * 3);
  for (let mote = 0; mote < count; mote += 1) {
    const depth = 9 + random() * 46;
    positions[mote * 3] = (random() - 0.5) * depth * 1.7;
    // Most hang low; some high up, where a tall phone screen sees the sky.
    let reach = 0.32;
    if (mote % 3 === 0) {
      reach = 0.8;
    }
    positions[mote * 3 + 1] = 0.8 + random() * depth * reach;
    positions[mote * 3 + 2] = -depth;
    colours[mote * 3] = random();
    colours[mote * 3 + 1] = 0.3 + random() * 0.7;
    colours[mote * 3 + 2] = 1;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  const material = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: "uniform float time; varying float moteLight; void main() { vec3 moved = position; float own = color.x * 60.0; moved.x += sin(time * 0.13 + own) * 1.2; moved.y += sin(time * 0.21 + own * 1.7) * 0.7; moteLight = color.y * (0.6 + 0.4 * sin(time * 0.8 + own * 2.3)); vec4 seen = modelViewMatrix * vec4(moved, 1.0); gl_PointSize = clamp(70.0 / -seen.z, 2.0, 7.0); gl_Position = projectionMatrix * seen; }",
    fragmentShader: "varying float moteLight; void main() { float far = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.62, 1.0, 0.82), pow(max(0.0, 1.0 - far), 1.6) * moteLight * 0.7); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}",
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(geometry, material);
  motes.renderOrder = 4;
  group.add(motes);
  extras.animate = function driftMotes(clockSeconds) {
    material.uniforms.time.value = clockSeconds;
  };
}

// Long, faint green beams leaning across the dark sky, as one mesh.
function addSkyBeams(THREE, context) {
  const { group, kit, extras } = context;
  const beams = [];
  for (const beam of [[-24, -84, 9, -0.42], [-6, -88, 14, -0.5], [20, -86, 8, -0.36]]) {
    const plane = new THREE.PlaneGeometry(beam[2], 80);
    plane.rotateZ(-beam[3]);
    plane.translate(beam[0], 34, beam[1]);
    beams.push(plane);
  }
  const material = new THREE.MeshBasicMaterial({ map: kit.lightShaft(), color: "#a8c860", transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(joinGeometries(THREE, beams), material);
  mesh.renderOrder = 3;
  group.add(mesh);
  extras.shafts = { material, opacity: 0.1 };
}

/* ------------------------------------------------------------------ */

// Builds the pond's scenery.
export function build(THREE, context) {
  const { quality, settings } = context;
  const cliff = makeCliffShape(THREE, settings.seed);
  const stonePicture = wrapPicture(THREE, paintCliffStone(countFor(quality, 512, 512, 256), context.random), true);
  stonePicture.anisotropy = 4;
  addCliffs(THREE, context, cliff, stonePicture);
  const fallsBrightness = addFalls(THREE, context, cliff);
  addRoots(THREE, context, cliff, stonePicture);
  const blossom = addBlossomTrees(THREE, context, cliff);
  addFlowerCarpets(THREE, context);
  addBankGrass(THREE, context);
  addRocks(THREE, context, { water: 0, shore: 0, bank: 0, pebbles: countFor(quality, 30, 20, 10) });
  addGlowingCracks(THREE, context, cliff);
  addMotes(THREE, context);
  addSkyBeams(THREE, context);
  // The blossom's own faint pink, for when there is no sun to bring it out.
  // Without tone mapping at the end it greys, so it needs more then.
  blossom.emissive.set("#5c343c");
  let blossomGlow = countFor(quality, 0.35, 0.4, 0.4);
  if (!context.isToneMappedLater) {
    blossomGlow = 1.5;
  }
  const ground = context.terrain.mesh.material[0];
  context.extras.setWeather = function lightForWeather(weather) {
    // The falls are lit by the sky, so they grey as the clouds come over.
    fallsBrightness.value = 1 - 0.42 * weather.cloudiness - 0.1 * weather.storminess + 0.4 * weather.lightningGlow;
    blossom.emissiveIntensity = blossomGlow * weather.cloudiness;
    // The white milk throws light back on the bank, so it never turns black.
    ground.color.setScalar(1 + 0.6 * weather.cloudiness);
  };
}
