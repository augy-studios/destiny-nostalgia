// Explore: the clouds far below the Cistern (see nessus-around.js and
// mist-sea.js). Two things: a picture of heaped cloud seen from above, which the
// sea of cloud is painted with, and soft banks of cloud that stand up out of
// that sea round the cliffs and along the horizon, as in the real pictures 03,
// 04, 05, 08 and 13.

import { seededRandom } from "../../fishing/fish-models.js";
import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { countFor } from "../../fishing/scene-parts.js";

const FULL_TURN = Math.PI * 2;
// The picture of the banks holds this many clouds each way.
const SHAPES_ACROSS = 2;

// A canvas texture that holds plain numbers instead of colours. `fill(data,
// size)` writes the four bytes of each point.
function numberPicture(THREE, size, fill) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const picture = pen.createImageData(size, size);
  fill(picture.data, size);
  pen.putImageData(picture, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

/* ------------------------------------------------------------------ */
/* Cloud from above                                                     */
/* ------------------------------------------------------------------ */

// Round heaps that tile: each cell of a grid holds one middle, and a point is as
// high as the nearest middle is close. Returns heapAt(x, y), both from 0 to 1.
function makeHeaps(random, cells) {
  const middles = [];
  for (let index = 0; index < cells * cells; index += 1) {
    middles.push([random(), random(), 0.75 + random() * 0.5]);
  }
  return function heapAt(across, down) {
    const placeX = across * cells;
    const placeY = down * cells;
    const cellX = Math.floor(placeX);
    const cellY = Math.floor(placeY);
    let best = 0;
    for (let stepY = -1; stepY <= 1; stepY += 1) {
      for (let stepX = -1; stepX <= 1; stepX += 1) {
        const middle = middles[((cellY + stepY + cells) % cells) * cells + (cellX + stepX + cells) % cells];
        const gapX = cellX + stepX + middle[0] - placeX;
        const gapY = cellY + stepY + middle[1] - placeY;
        best = Math.max(best, middle[2] * (1 - (gapX * gapX + gapY * gapY) * 0.9));
      }
    }
    return best;
  };
}

// The tiling picture of the sea: red is how high the cloud stands at a point,
// green how much light falls on it there.
export function paintCloudCover(THREE, quality) {
  const random = seededRandom(8123);
  return numberPicture(THREE, countFor(quality, 512, 384, 192), function fill(data, size) {
    const layers = [[3, 0.42], [7, 0.27], [15, 0.17], [31, 0.09], [61, 0.05]].map(function toLayer(row) {
      return { heapAt: makeHeaps(random, row[0]), weight: row[1] };
    });
    const heights = new Float32Array(size * size);
    for (let row = 0; row < size; row += 1) {
      for (let column = 0; column < size; column += 1) {
        const across = column / size;
        const down = row / size;
        // Pushed about a little, so that no heap is a clean ball.
        const pushX = across + 0.016 * Math.sin((down * 5 + 0.2) * FULL_TURN) + 0.008 * Math.sin((down * 11 + across * 3) * FULL_TURN) + 1;
        const pushY = down + 0.016 * Math.sin((across * 4 + 0.6) * FULL_TURN) + 0.008 * Math.sin((across * 13 - down * 2) * FULL_TURN) + 1;
        let height = 0;
        for (const layer of layers) {
          height += layer.weight * layer.heapAt(pushX % 1, pushY % 1);
        }
        heights[row * size + column] = height;
      }
    }
    for (let row = 0; row < size; row += 1) {
      for (let column = 0; column < size; column += 1) {
        const here = heights[row * size + column];
        // The light comes from one corner: near slopes and broad ones.
        let light = 0.5;
        for (const [step, strength] of [[1, 2.2], [3, 1.3], [9, 0.75]]) {
          const reach = Math.max(1, Math.round(step * size / 512));
          const beside = heights[((row + reach) % size) * size + (column - reach + size) % size];
          light += (here - beside) * strength * (size / 512);
        }
        const at = (row * size + column) * 4;
        data[at] = Math.min(255, Math.max(0, here * 255));
        data[at + 1] = Math.min(255, Math.max(0, light * 255));
        data[at + 2] = 0;
        data[at + 3] = 255;
      }
    }
  });
}

/* ------------------------------------------------------------------ */
/* Banks of cloud                                                       */
/* ------------------------------------------------------------------ */

// Four torn banks of cloud seen from the side: red is the light on them, alpha
// how thick they are. They are drawn out level and eaten into by noise, so that
// no edge is a ball.
function paintBanks(THREE, quality) {
  return numberPicture(THREE, countFor(quality, 768, 512, 256), function fill(data, size) {
    const cell = size / SHAPES_ACROSS;
    const tears = new Float32Array(cell * cell);
    for (let shape = 0; shape < SHAPES_ACROSS * SHAPES_ACROSS; shape += 1) {
      const left = (shape % SHAPES_ACROSS) * cell;
      const top = Math.floor(shape / SHAPES_ACROSS) * cell;
      for (let row = 0; row < cell; row += 1) {
        for (let column = 0; column < cell; column += 1) {
          const across = column / cell * 4.4 + shape * 17;
          const down = row / cell * 6.4;
          const pushX = 0.34 * Math.sin(down * 1.9 + across * 0.8) + 0.12 * Math.sin(down * 5.3 - across * 2.1);
          const pushY = 0.3 * Math.sin(across * 1.7 + 1.3) + 0.1 * Math.sin(across * 4.9 + down * 2.7);
          tears[row * cell + column] = fractalNoise(across + pushX + 30, down + pushY + 30, 4177, 5);
        }
      }
      for (let column = 0; column < cell; column += 1) {
        const side = column / cell * 2 - 1;
        // How high the bank stands here: a long back with a few swells.
        const roof = 0.2 + 0.32 * (1 - side * side) + 0.5 * (fractalNoise(side * 2.1 + shape * 9 + 40, 3, 4181, 3) - 0.4);
        const ends = smoothStep(0.98, 0.42, Math.abs(side));
        for (let row = 0; row < cell; row += 1) {
          const rise = 1 - row / cell;
          const here = tears[row * cell + column];
          const body = smoothStep(roof + 0.2, roof - 0.22, rise) * ends;
          const thick = smoothStep(0.3, 1, body * 1.05 + (here - 0.5) * 1.5) * smoothStep(0, 0.16, body) * smoothStep(0.02, 0.34, rise);
          let relief = 0;
          for (const [reach, strength] of [[0.012, 1.2], [0.04, 1], [0.1, 0.7]]) {
            const stepRow = Math.max(0, row - Math.round(cell * reach));
            const stepColumn = Math.max(0, column - Math.round(cell * reach * 0.7));
            relief += (here - tears[stepRow * cell + stepColumn]) * strength;
          }
          // Bright on top, green-grey towards the foot.
          const light = 0.7 + relief + 0.16 * smoothStep(roof - 0.3, roof + 0.05, rise) - 0.22 * smoothStep(0.5, 0.1, rise);
          const at = ((top + row) * size + left + column) * 4;
          const value = Math.min(255, Math.max(0, light * 255));
          data[at] = value;
          data[at + 1] = value;
          data[at + 2] = value;
          // Never quite nothing: the canvas forgets the light where it is.
          data[at + 3] = Math.max(1, thick * 255);
        }
      }
    }
  });
}

const BANK_VERTEX = [
  "attribute vec4 bank;",
  "uniform float bankTime;",
  "varying vec2 bankPlace;",
  "varying float bankAway;",
].join("\n");

// A card turns to the eye about its own middle, and stays upright.
const BANK_PLACE = [
  "vec3 middle = position + vec3(sin(bankTime * 0.01 + position.z) * 6.0, sin(bankTime * 0.021 + position.x) * 1.6, 0.0);",
  "vec4 mvPosition = viewMatrix * vec4(middle, 1.0);",
  "bankAway = length(mvPosition.xyz);",
  "vec2 upWay = viewMatrix[1].xy + vec2(0.0, 0.0004);",
  "upWay = upWay / length(upWay);",
  "vec2 side = vec2(upWay.y, -upWay.x);",
  "mvPosition.xy += side * bank.x + upWay * bank.y;",
  "bankPlace = bank.zw;",
  "gl_Position = projectionMatrix * mvPosition;",
].join("\n");

const BANK_LOOK = [
  "vec4 cloud = texture2D(bankMap, bankPlace);",
  "diffuseColor.a = cloud.a * smoothstep(14.0, 90.0, bankAway) * bankMost;",
  "if (diffuseColor.a < 0.004) { discard; }",
  "float bankDay = clamp(dot(fogColor, vec3(0.3333)) / 0.42, 0.12, 1.1);",
  "vec3 bankColour = mix(bankShade, bankWhite, smoothstep(0.25, 0.85, cloud.r)) * bankDay;",
  "diffuseColor.rgb = mix(bankColour, fogColor, 0.62 * smoothstep(150.0, 1500.0, bankAway));",
].join("\n");

// The banks of cloud round the slab. `sea` is MIST_SEA of nessus-around.js.
// Returns { mesh, update(seconds) }.
export function makeCloudBanks(THREE, quality, sea) {
  const random = seededRandom(6620);
  const picture = paintBanks(THREE, quality);
  const time = { value: 0 };
  const clouds = [];
  // One cloud, a share of the way round, this far out from the slab's sides.
  function place(turn, out, wide, tall, foot) {
    const cosine = Math.cos(turn);
    const sine = Math.sin(turn);
    const square = Math.pow(Math.pow(Math.abs(cosine), 5) + Math.pow(Math.abs(sine), 5), -0.2);
    clouds.push({ x: cosine * (square * sea.halfWidth + out), z: sea.middleZ + sine * (square * sea.halfDepth + out), y: foot + tall / 2, wide, tall, out });
  }
  const near = countFor(quality, 70, 44, 16);
  for (let index = 0; index < near; index += 1) {
    const wide = 60 + random() * 90;
    place((index + random()) / near * FULL_TURN, wide * 0.5 + random() * random() * 170, wide, wide * (0.52 + random() * 0.3), -62 - wide * 0.09 + random() * 8);
  }
  // Spray and cloud at the foot of the great fall (picture 13).
  for (let index = 0; index < 7; index += 1) {
    const wide = 44 + random() * 26;
    clouds.push({ x: -82 + index * 18 + random() * 8, z: sea.middleZ + sea.halfDepth - 48 + random() * 16, y: -52 + random() * 6, wide, tall: wide * 0.8, out: 1 });
  }
  const far = countFor(quality, 90, 60, 24);
  for (let index = 0; index < far; index += 1) {
    const out = 260 + random() * random() * 1100;
    const wide = 170 + out * (0.16 + random() * 0.26);
    place((index + random()) / far * FULL_TURN, out, wide, wide * (0.44 + random() * 0.18), -66 - wide * 0.07 + random() * 8 + out * 0.012);
  }
  // The furthest is drawn first.
  clouds.sort(function byDistance(first, second) {
    return second.out - first.out;
  });
  const positions = [];
  const banks = [];
  const indices = [];
  for (const cloud of clouds) {
    const first = positions.length / 3;
    const column = Math.floor(random() * SHAPES_ACROSS);
    const row = Math.floor(random() * SHAPES_ACROSS);
    let mirror = 1;
    if (random() < 0.5) {
      mirror = -1;
    }
    for (const [across, up] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      positions.push(cloud.x, cloud.y, cloud.z);
      banks.push(across * cloud.wide / 2, up * cloud.tall / 2, (column + 0.5 + across * mirror * 0.49) / SHAPES_ACROSS, (row + 0.5 + up * 0.49) / SHAPES_ACROSS);
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("bank", new THREE.BufferAttribute(new Float32Array(banks), 4));
  geometry.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, depthWrite: false, side: THREE.DoubleSide });
  material.userData.surfaces = [picture];
  material.onBeforeCompile = function addBanks(shader) {
    Object.assign(shader.uniforms, { bankMap: { value: picture }, bankTime: time, bankMost: { value: 0.92 }, bankWhite: { value: new THREE.Color("#eefbf5") }, bankShade: { value: new THREE.Color("#93d0b4") } });
    shader.vertexShader = BANK_VERTEX + "\n" + shader.vertexShader.replace("#include <project_vertex>", BANK_PLACE);
    shader.fragmentShader = "uniform sampler2D bankMap;\nuniform float bankMost;\nuniform vec3 bankWhite;\nuniform vec3 bankShade;\nvarying vec2 bankPlace;\nvarying float bankAway;\n" + shader.fragmentShader
      .replace("#include <map_fragment>", BANK_LOOK)
      .replace("#include <fog_fragment>", "");
  };
  material.customProgramCacheKey = function cacheKey() {
    return "explore-cistern-banks";
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-clouds";
  mesh.frustumCulled = false;
  // After the sea and before its thin banks.
  mesh.renderOrder = 1.55;
  return {
    mesh,
    update(seconds) {
      time.value = seconds;
    },
  };
}
