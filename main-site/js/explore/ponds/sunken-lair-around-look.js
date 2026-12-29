// Explore: what the rock, the earth, the steel and the cloth of the Sunken Lair
// look like, and how the cave is lit (see sunken-lair-around.js).
//
// Three tiling pictures are worked out here, once: rock, earth and steel plates. Each
// holds which way the surface leans (red and green) and how light it is (blue); the
// colour comes from the corners and from where a place is in the cave. One material
// draws every solid thing: each corner says what it is made of (KIND).
//
// The light is not worked out from one sun. Daylight falls through the hole in the
// roof and lands in broken patches, and those are written down here (SUN_PATCHES) as
// the real pictures show them, with the lamps of the camps (LAMPS).

import { seededRandom } from "../../fishing/fish-models.js";
import { CORNER_NOISE_GLSL, makeCornerNumbers } from "../../fishing/corner-noise.js";

export const KIND = {
  rock: 0, ground: 1, plates: 2, sail: 3, balloon: 4, glow: 5, deck: 6, banner: 7, steel: 8, hose: 9, pad: 10, leaf: 11, mesh: 12, pool: 13, crystal: 14, rope: 15, panes: 16, inside: 17, planks: 18,
};

// Which picture on the sheet of leaves: a quarter each.
export const LEAF = { vine: 0, birch: 1, grass: 2, shrub: 3 };

/* ------------------------------------------------------------------ */
/* Pictures                                                             */
/* ------------------------------------------------------------------ */

// Noise over a square that repeats without a seam: `cells` hills to a side.
export function makeTilingNoise(random, cells) {
  const heights = new Float32Array(cells * cells);
  for (let index = 0; index < heights.length; index += 1) {
    heights[index] = random();
  }
  return function noiseAt(across, down) {
    const x = across * cells;
    const y = down * cells;
    const left = Math.floor(x);
    const top = Math.floor(y);
    let shareX = x - left;
    let shareY = y - top;
    shareX = shareX * shareX * (3 - 2 * shareX);
    shareY = shareY * shareY * (3 - 2 * shareY);
    const column = ((left % cells) + cells) % cells;
    const next = (column + 1) % cells;
    const row = (((top % cells) + cells) % cells) * cells;
    const below = ((((top + 1) % cells) + cells) % cells) * cells;
    const high = heights[row + column] + (heights[row + next] - heights[row + column]) * shareX;
    const low = heights[below + column] + (heights[below + next] - heights[below + column]) * shareX;
    return high + (low - high) * shareY;
  };
}

// Faces split by cracks that repeat without a seam. Returns a function that fills
// `answer` with [how lit its face is, how far it is from the nearest crack].
function makeTilingCracks(random, cells, stretch) {
  const faces = [];
  for (let cell = 0; cell < cells * cells; cell += 1) {
    faces.push([random(), random(), random() * 2 - 1, random() * 2 - 1, random() * 2 - 1]);
  }
  const answer = [0, 0];
  return function crackAt(across, down) {
    const x = across * cells;
    const y = down * cells;
    const left = Math.floor(x);
    const top = Math.floor(y);
    let nearest = 99;
    let next = 99;
    let light = 0;
    for (let step = 0; step < 9; step += 1) {
      const column = left + (step % 3) - 1;
      const row = top + Math.floor(step / 3) - 1;
      const face = faces[(((row % cells) + cells) % cells) * cells + (((column % cells) + cells) % cells)];
      const aside = x - column - face[0];
      const under = y - row - face[1];
      const far = Math.sqrt(aside * aside + under * under * stretch);
      if (far < nearest) {
        next = nearest;
        nearest = far;
        light = face[2] * 0.4 + aside * face[3] + under * face[4];
      } else if (far < next) {
        next = far;
      }
    }
    answer[0] = light;
    answer[1] = next - nearest;
    return answer;
  };
}

// 0 up to `from`, 1 from `to` on, and soft between them.
function smoothStep(from, to, value) {
  const share = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return share * share * (3 - 2 * share);
}

// Makes a texture out of a surface: surfaceAt(across, down, answer) fills `answer`
// with [how high it stands, how light it is]. `steep` is how strongly it leans.
async function makeRelief(THREE, size, steep, surfaceAt, breathe) {
  const heights = new Float32Array(size * size);
  const lights = new Float32Array(size * size);
  const answer = [0, 0];
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      surfaceAt(column / size, row / size, answer);
      heights[row * size + column] = answer[0];
      lights[row * size + column] = answer[1];
    }
    if (row % 16 === 0) {
      await breathe();
    }
  }
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  for (let row = 0; row < size; row += 1) {
    const above = ((row + size - 1) % size) * size;
    const below = ((row + 1) % size) * size;
    for (let column = 0; column < size; column += 1) {
      const spot = (row * size + column) * 4;
      const slopeX = heights[row * size + ((column + size - 1) % size)] - heights[row * size + ((column + 1) % size)];
      // The picture's rows go down, the wall's metres go up.
      const slopeY = heights[below + column] - heights[above + column];
      const scale = steep * size / 512;
      image.data[spot] = 127.5 + 127.5 * Math.max(-1, Math.min(1, slopeX * scale));
      image.data[spot + 1] = 127.5 - 127.5 * Math.max(-1, Math.min(1, -slopeY * scale));
      image.data[spot + 2] = 255 * Math.max(0, Math.min(1, lights[row * size + column]));
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

// Weathered rock, about 6 m to a side: sharp crests that run aslant, split off flakes
// between them, and grit.
function rockSurface(random) {
  const bend = makeTilingNoise(random, 4);
  const turnAside = makeTilingNoise(random, 9);
  const crests = [[3, 0.34], [7, 0.2], [15, 0.24], [31, 0.16], [66, 0.09]].map(([cells, share]) => {
    return [makeTilingNoise(random, cells), share];
  });
  const worn = makeTilingNoise(random, 11);
  const grain = makeTilingNoise(random, 88);
  const fine = makeTilingNoise(random, 200);
  const flakes = makeTilingCracks(random, 7, 3.2);
  const chips = makeTilingCracks(random, 19, 2.4);
  return function surfaceAt(across, down, answer) {
    const pushX = (bend(across, down) - 0.5) * 0.07 + (turnAside(across, down) - 0.5) * 0.05;
    const pushY = (bend(down + 0.3, across + 0.6) - 0.5) * 0.07 + (turnAside(down, across) - 0.5) * 0.05;
    const x = across + pushX;
    const y = down + pushY;
    let height = 0;
    for (let index = 0; index < crests.length; index += 1) {
      const [noiseAt, share] = crests[index];
      let value = 0;
      if (index % 2 === 0) {
        value = 1 - Math.abs(noiseAt(x + y, y * 2 - x) * 2 - 1);
      } else {
        value = 1 - Math.abs(noiseAt(x, y * 2 + 0.3) * 2 - 1);
      }
      // Only the great crests are sharp; the small ones are worn round.
      if (index > 1) {
        value = noiseAt(x + (index % 2) * y, y * 2 - (index % 2) * x);
      }
      height += value * value * share;
    }
    // Flakes: flat faces set against each other, large and small.
    const isFlaked = smoothStep(0.3, 0.6, worn(across, down));
    const faces = flakes(x + y, y * 2 - x);
    // They meet without a jump, so that no thin black line is left between them.
    const step = smoothStep(0, 0.3, faces[1]);
    const face = faces[0] * (0.5 + 0.5 * isFlaked) * step;
    const chip = chips(x, y + x);
    const small = chip[0] * (1 - 0.6 * isFlaked) * smoothStep(0, 0.35, chip[1]);
    const rough = grain(across, down) - 0.5;
    const dust = fine(across, down) - 0.5;
    answer[0] = height * 0.78 + face * 1.55 + step * 0.07 + small * 0.75 + rough * 0.2 + dust * 0.08;
    answer[1] = 0.38 + height * 0.3 + face * 0.2 + small * 0.1 + rough * 0.22 + dust * 0.22 + (worn(across, down) - 0.5) * 0.14;
  };
}

// Trodden earth with pebbles and crumbs in it, about 4 m to a side.
function groundSurface(random) {
  const broad = makeTilingNoise(random, 6);
  const lumps = makeTilingNoise(random, 21);
  const crumbs = makeTilingNoise(random, 70);
  const fine = makeTilingNoise(random, 200);
  const stones = makeTilingCracks(random, 26, 1);
  return function surfaceAt(across, down, answer) {
    const spot = stones(across, down);
    const isStone = smoothStep(0.5, 0.62, crumbs(across * 0.3 + 0.1, down * 0.3)) * smoothStep(0.12, 0.4, spot[1]);
    const crumb = crumbs(across, down) - 0.5;
    const dust = fine(across, down) - 0.5;
    answer[0] = broad(across, down) * 0.7 + lumps(across, down) * 0.42 + isStone * 0.3 + crumb * 0.22 + dust * 0.09;
    answer[1] = 0.5 + (lumps(across, down) - 0.5) * 0.3 + isStone * (0.16 + spot[0] * 0.16) + crumb * 0.3 + dust * 0.32;
  };
}

// Worn steel plates in uneven rows, with rivets, dents and dirt that runs down from
// the seams, about 4 m to a side.
function steelSurface(random) {
  const rows = [0, 0.19, 0.31, 0.52, 0.68, 0.86, 1];
  const cuts = rows.map(() => {
    const starts = [random() * 0.12];
    while (starts[starts.length - 1] < 0.78) {
      starts.push(starts[starts.length - 1] + 0.16 + random() * 0.24);
    }
    return starts.filter((start) => {
      return start < 0.96;
    });
  });
  const tones = cuts.map((starts) => {
    return starts.map(() => {
      return random() - 0.5;
    });
  });
  const dents = makeTilingNoise(random, 11);
  const dirt = makeTilingNoise(random, 38);
  const grain = makeTilingNoise(random, 150);
  const wear = makeTilingNoise(random, 7);
  return function surfaceAt(across, down, answer) {
    let row = 0;
    while (row < rows.length - 2 && rows[row + 1] <= down) {
      row += 1;
    }
    const starts = cuts[row];
    let plate = starts.length - 1;
    let left = 99;
    let right = 99;
    for (let index = 0; index < starts.length; index += 1) {
      const gap = ((across - starts[index]) % 1 + 1) % 1;
      if (gap < left) {
        left = gap;
        plate = index;
      }
      right = Math.min(right, 1 - gap);
    }
    const above = down - rows[row];
    const below = rows[row + 1] - down;
    const edge = Math.min(left, right, above, below);
    const seam = smoothStep(0.0065, 0.002, edge);
    const lip = smoothStep(0.018, 0.006, edge) * (1 - seam);
    // Rivets along the seams.
    const alongX = Math.abs(((across * 40) % 1) - 0.5) / 40;
    const alongY = Math.abs(((down * 40) % 1) - 0.5) / 40;
    let rivet = 0;
    const inX = Math.min(left, right);
    const inY = Math.min(above, below);
    if (inY < inX) {
      rivet = smoothStep(0.0052, 0.0028, Math.hypot(alongX, inY - 0.017));
    } else {
      rivet = smoothStep(0.0052, 0.0028, Math.hypot(alongY, inX - 0.017));
    }
    const run = smoothStep(0.5, 0.8, dirt(across, down * 0.08)) * smoothStep(0.2, 0, above);
    const stain = smoothStep(0.52, 0.75, wear(across, down)) * (0.4 + dirt(across, down) * 0.8);
    const speck = grain(across, down) - 0.5;
    answer[0] = dents(across, down) * 0.35 - seam * 0.55 + lip * 0.06 + rivet * 0.34 + tones[row][plate] * 0.04 + speck * 0.035;
    answer[1] = 0.66 + tones[row][plate] * 0.07 - seam * 0.34 + lip * 0.08 + rivet * 0.08 - run * 0.24 - stain * 0.2 + speck * 0.12;
  };
}

// The sheet of leaves: a trailing vine, birch leaves, dry grass and a shrub, a quarter
// each. Red is how light a leaf is, green where there is any, blue how brown it is.
// Nothing is see-through, so the smaller copies of the picture stay as full as it is.
function paintLeaves(size, seed) {
  const random = seededRandom(seed);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  pen.fillStyle = "rgb(120, 0, 60)";
  pen.fillRect(0, 0, size, size);
  pen.lineCap = "round";
  const half = size / 2;
  const inkOf = (light, brown) => {
    return "rgb(" + Math.round(255 * light) + ", 255, " + Math.round(255 * brown) + ")";
  };
  const leafAt = (x, y, long, light, brown) => {
    pen.fillStyle = inkOf(light, brown);
    pen.beginPath();
    pen.ellipse(x, y, long, long * 0.56, random() * Math.PI, 0, Math.PI * 2);
    pen.fill();
  };
  // Inside one quarter, a little away from its edges.
  const within = (column, row, draw) => {
    pen.save();
    pen.beginPath();
    pen.rect(column * half + 3, row * half + 1, half - 6, half - 3);
    pen.clip();
    pen.translate(column * half, row * half);
    draw();
    pen.restore();
  };
  // Strands that hang close together at the top and end one by one.
  within(0, 0, () => {
    for (let strand = 0; strand < 30; strand += 1) {
      let x = half * (0.07 + 0.86 * ((strand + random()) / 30));
      const long = half * (0.42 + random() * 0.58) * (1 - Math.abs(x / half - 0.5) * 0.6);
      for (let y = 0; y < long; y += half * 0.014) {
        x += (random() - 0.5) * half * 0.018;
        const wide = half * 0.052 * (1.2 - y / long);
        const deep = random();
        leafAt(x + (random() - 0.5) * wide * 1.5, y, half * (0.012 + random() * 0.012), 0.24 + 0.66 * deep * deep + 0.1 * random(), 0.1 * random());
      }
    }
  });
  within(1, 0, () => {
    pen.strokeStyle = inkOf(0.3, 0.8);
    for (let twig = 0; twig < 16; twig += 1) {
      const turn = random() * Math.PI * 2;
      const reach = half * (0.2 + random() * 0.24);
      const end = [half / 2 + Math.cos(turn) * reach, half / 2 + Math.sin(turn) * reach];
      pen.lineWidth = half * 0.006;
      pen.beginPath();
      pen.moveTo(half / 2, half / 2);
      pen.lineTo(end[0], end[1]);
      pen.stroke();
      for (let leaf = 0; leaf < 38; leaf += 1) {
        const share = 0.25 + random() * 0.8;
        leafAt(half / 2 + (end[0] - half / 2) * share + (random() - 0.5) * half * 0.13, half / 2 + (end[1] - half / 2) * share + (random() - 0.5) * half * 0.13, half * (0.008 + random() * 0.008), 0.3 + random() * 0.7, random() * 0.25);
      }
    }
  });
  within(0, 1, () => {
    for (let blade = 0; blade < 95; blade += 1) {
      const root = half * (0.5 + (random() - 0.5) * 0.62);
      const lean = (root / half - 0.5) * 0.8 + (random() - 0.5) * 0.5;
      const high = half * (0.28 + random() * 0.66) * (1 - Math.abs(root / half - 0.5) * 0.8);
      pen.strokeStyle = inkOf(0.35 + random() * 0.65, random());
      pen.lineWidth = half * (0.004 + random() * 0.007);
      pen.beginPath();
      pen.moveTo(root, half);
      pen.quadraticCurveTo(root + lean * half * 0.1, half - high * 0.6, root + lean * half * 0.42, half - high);
      pen.stroke();
    }
  });
  within(1, 1, () => {
    const grow = (x, y, turn, long, wide) => {
      const end = [x + Math.cos(turn) * long, y + Math.sin(turn) * long];
      pen.strokeStyle = inkOf(0.3 + random() * 0.2, 1);
      pen.lineWidth = wide;
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(end[0], end[1]);
      pen.stroke();
      if (long < half * 0.1) {
        for (let leaf = 0; leaf < 5; leaf += 1) {
          leafAt(end[0] + (random() - 0.5) * half * 0.08, end[1] + (random() - 0.5) * half * 0.07, half * (0.006 + random() * 0.008), 0.35 + random() * 0.65, random() * 0.5);
        }
      }
      if (long > half * 0.05) {
        for (let twig = 0; twig < 3; twig += 1) {
          grow(end[0], end[1], turn + (random() - 0.5) * 1.3, long * (0.6 + random() * 0.2), wide * 0.72);
        }
      }
    };
    for (let stem = 0; stem < 8; stem += 1) {
      const aside = random() - 0.5;
      grow(half * (0.5 + aside * 0.24), half, -Math.PI / 2 + aside * 0.9, half * (0.13 + random() * 0.08), half * 0.012);
    }
  });
  return canvas;
}

// Works out the pictures. Returns them as [rock, ground, steel, leaves].
export async function makeSurfaces(THREE, quality, breathe) {
  const size = { low: 256, medium: 512, high: 1024 }[quality];
  const textures = [];
  textures.push(await makeRelief(THREE, size, 3.4, rockSurface(seededRandom(911)), breathe));
  textures.push(await makeRelief(THREE, Math.min(512, size), 3, groundSurface(seededRandom(412)), breathe));
  textures.push(await makeRelief(THREE, size, 6, steelSurface(seededRandom(733)), breathe));
  const leaves = new THREE.CanvasTexture(paintLeaves(size, 58));
  leaves.anisotropy = 2;
  // Its rows are counted from the top.
  leaves.flipY = false;
  textures.push(leaves);
  return textures;
}

/* ------------------------------------------------------------------ */
/* Light                                                                */
/* ------------------------------------------------------------------ */

// Where daylight lands: [x, y, z, how far it reaches], [the way it comes from],
// [its colour].
const SUN_PATCHES = [
  // The far wall on the left, which burns cream behind the camps.
  [[-46, 42, -198, 58], [0.38, 0.5, 0.78], [3.3, 2.75, 2.15]],
  [[10, 48, -204, 40], [0.1, 0.6, 0.8], [1.3, 1.1, 0.95]],
  // The column beside the dock.
  [[30, 28, -122, 30], [-0.6, 0.4, 0.69], [2.5, 2.0, 1.55]],
  // The dock, where the sun is strongest, and the cliff with the vines behind it.
  [[21, 4, -73, 25], [-0.4, 0.86, -0.3], [2.05, 1.8, 1.5]],
  [[34, 22, -60, 27], [-0.42, 0.62, -0.66], [3.1, 2.7, 1.95]],
  // The lake side of the hole's edge, where the band of vines goes on.
  [[8, 34, -36, 19], [-0.3, 0.7, -0.65], [2.7, 2.35, 1.7]],
  // The near boulder, and the vines that hang to it.
  [[18, 16, -31, 25], [-0.72, 0.56, 0.41], [2.3, 1.95, 1.6]],
  [[-14, 6, -4, 40], [0.45, 0.78, -0.43], [1.05, 0.82, 0.62]],
  // The wall on the left of the bank and the one behind it, in soft light.
  [[-38, 17, -38, 46], [0.72, 0.42, -0.3], [0.62, 0.47, 0.46]],
  [[-14, 13, 15, 40], [0.3, 0.45, -0.84], [1.35, 0.9, 0.6]],
  [[45, 22, -168, 38], [-0.34, 0.82, 0.46], [1.3, 1.1, 0.92]],
  [[-60, 22, -168, 32], [0.5, 0.74, 0.45], [1.7, 1.42, 1.15]],
  // The island: its boulders and the round deck.
  [[-8, 8, -132, 20], [-0.5, 0.75, 0.42], [1.5, 1.12, 0.8]],
];
// The lamps of the camps: [x, y, z, reach], [colour].
const LAMPS = [
  [[-34, 11, -100, 21], [1.9, 1.22, 0.46]],
  [[-54, 11, -100, 20], [2.7, 1.72, 0.62]],
  [[-70, 9, -103, 15], [1.5, 0.62, 0.24]],
  [[-66, 21, -158, 15], [1.8, 0.7, 0.3]],
  // The violet light over the high shelf.
  [[2, 34, -182, 29], [1.12, 0.56, 1.9]],
  // The pale blue light that falls through the skylights of the great huts.
  [[-38, 14, -121, 9.6], [0.5, 0.9, 1.35]],
  [[-17.6, 14.6, -155.4, 9.4], [0.5, 0.9, 1.35]],
  [[-52, 22.8, -160, 9.6], [0.5, 0.9, 1.35]],
  [[4, 31, -192, 9], [0.5, 0.9, 1.35]],
  [[52, 20.6, -171, 9], [0.5, 0.9, 1.35]],
  [[-36, 8.8, 1.5, 8.6], [0.5, 0.8, 1.1]],
  // Warm lamps low down in two of them.
  [[-34, 9.6, -118, 6.5], [1.6, 0.85, 0.34]],
  [[-14, 10.4, -152, 6.5], [1.6, 0.85, 0.34]],
  // What the sunlit cliffs throw back onto the bank.
  [[-10, 14, -8, 46], [0.4, 0.27, 0.19]],
  // The blue light in the way in.
  [[5, 12, 47, 21], [0.35, 1.15, 2.5]],
];

// Numbers as GLSL writes them.
function vectorOf(numbers) {
  return "vec" + numbers.length + "(" + numbers.map((value) => {
    return value.toFixed(4);
  }).join(", ") + ")";
}

// A list of them.
function listOf(size, name, rows) {
  return "const vec" + size + " " + name + "[" + rows.length + "] = vec" + size + "[" + rows.length + "](" + rows.map(vectorOf).join(", ") + ");";
}

const VERTEX = `
attribute vec2 place;
attribute vec4 mark;
attribute vec4 color;
uniform float uTime;
varying vec3 vWorld;
varying vec3 vWay;
varying vec4 vTint;
varying vec2 vPlace;
varying vec4 vMark;
varying vec4 vSun;
varying vec3 vSunColour;
varying vec3 vFill;
varying float vCamp;
${listOf(4, "SUN_AT", SUN_PATCHES.map((patch) => { return patch[0]; }))}
${listOf(3, "SUN_WAY", SUN_PATCHES.map((patch) => { return patch[1]; }))}
${listOf(3, "SUN_COLOUR", SUN_PATCHES.map((patch) => { return patch[2]; }))}
${listOf(4, "LAMP_AT", LAMPS.map((lamp) => { return lamp[0]; }))}
${listOf(3, "LAMP_COLOUR", LAMPS.map((lamp) => { return lamp[1]; }))}
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vec3 way = normalize(mat3(modelMatrix) * normal);
  float kind = mark.x;
  if (kind > 10.5 && kind < 11.5) {
    // Leaves stir a little.
    float loose = mark.w / 255.0;
    world.x += loose * 0.09 * sin(uTime * 0.9 + world.x * 0.7 + world.y * 0.5);
    world.z += loose * 0.07 * sin(uTime * 0.7 + world.z * 0.9);
  }
  vWorld = world.xyz;
  vWay = way;
  vTint = vec4(color.rgb * 1.5, color.a);
  vPlace = place;
  vMark = vec4(mark.x, mark.yzw / 255.0);
  vec3 sunWay = vec3(0.0, 0.001, 0.0);
  vec3 sunColour = vec3(0.0);
  float most = 0.0;
  for (int index = 0; index < ${SUN_PATCHES.length}; index++) {
    float share = 1.0 - smoothstep(0.35, 1.0, length((world.xyz - SUN_AT[index].xyz) / SUN_AT[index].w));
    sunWay += SUN_WAY[index] * share;
    sunColour += SUN_COLOUR[index] * share;
    most += share;
  }
  // The high shelf lies in shade, and the rock round it too.
  float shaded = 1.0 - smoothstep(0.6, 1.0, length((world.xyz - vec3(-6.0, 31.0, -191.0)) / vec3(43.0, 23.0, 24.0)));
  // Out on top of it all there is one plain daylight.
  float outside = 0.0;
  if (kind < 0.5) { outside = mark.y / 255.0; }
  sunWay = mix(sunWay, vec3(0.42, 0.74, -0.52), outside);
  vSun = vec4(normalize(sunWay), mix(min(1.0, most) * (1.0 - 0.96 * shaded), 1.0, outside));
  vSunColour = mix(sunColour / max(1.0, most), vec3(1.5, 1.42, 1.3), outside);
  vFill = vec3(0.0);
  for (int index = 0; index < ${LAMPS.length}; index++) {
    vec3 toLamp = LAMP_AT[index].xyz - world.xyz;
    float gone = length(toLamp);
    float share = max(0.0, 1.0 - gone / LAMP_AT[index].w);
    vFill += LAMP_COLOUR[index] * share * share * (0.4 + 0.6 * max(0.0, dot(way, toLamp / max(gone, 0.01))));
  }
  vFill *= 1.0 - outside;
  vec3 fromCamp = world.xyz - vec3(-68.0, 11.0, -108.0);
  vCamp = exp(-dot(fromCamp, fromCamp) / 620.0);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

// The haze: navy mist in the cave, pale air outside. The falls use it too.
export const AIR_GLSL = `
uniform float uAir;
uniform float uCameraOut;
uniform vec3 uOutsideAir;
vec3 throughAir(vec3 colour, vec3 world, float outside, float camp) {
  vec3 way = world - cameraPosition;
  float away = length(way);
  way /= max(away, 0.001);
  float cave = 1.0 - exp(-pow(away * 0.0074, 1.25) * mix(1.25, 0.5, smoothstep(0.0, 40.0, world.y)));
  vec3 mist = mix(vec3(0.098, 0.140, 0.262), vec3(0.165, 0.190, 0.290), smoothstep(6.0, 52.0, world.y));
  // Paler towards the light, and a dull brown-red over the west end of the big camp.
  mist += vec3(0.24, 0.20, 0.17) * pow(max(0.0, dot(way, vec3(0.22, 0.36, -0.90))), 9.0) * smoothstep(-2.0, 30.0, world.y);
  mist = mix(mist, vec3(0.200, 0.084, 0.070), camp * 0.7);
  // Rain outside hardly thickens the mist in here.
  cave = min(0.96, cave * mix(1.0, 0.42, uCameraOut) * mix(1.0, uAir, 0.22));
  float open = min(1.0, (1.0 - exp(-away * 0.00115)) * uAir);
  colour = mix(colour, mist, cave * (1.0 - outside));
  return mix(colour, uOutsideAir, open * max(outside, uCameraOut * 0.6));
}
`;

const FRAGMENT = `
uniform sampler2D rockMap;
uniform sampler2D groundMap;
uniform sampler2D steelMap;
uniform sampler2D leafMap;
uniform float uTime;
varying vec3 vWorld;
varying vec3 vWay;
varying vec4 vTint;
varying vec2 vPlace;
varying vec4 vMark;
varying vec4 vSun;
varying vec3 vSunColour;
varying vec3 vFill;
varying float vCamp;
${CORNER_NOISE_GLSL}
${AIR_GLSL}

vec3 ink(float red, float green, float blue) { return pow(vec3(red, green, blue) / 255.0, vec3(2.2)); }

// A thin line at every whole number, "wide" of the way between them.
float barAt(float value, float wide) {
  float gap = abs(fract(value + 0.5) - 0.5);
  float blur = fwidth(value);
  return (1.0 - smoothstep(wide * 0.5, wide * 0.5 + blur + 0.001, gap)) * (1.0 - smoothstep(0.3, 0.9, blur));
}

// Reads one of the reliefs from three sides, bends "way" by it and returns how light
// it is there. "size" is how many metres it covers.
float readSides(sampler2D map, vec3 point, vec3 facing, float size, float strength, inout vec3 way) {
  vec3 share = pow(abs(facing), vec3(5.0));
  share /= share.x + share.y + share.z;
  vec3 place = point / size;
  vec3 side = texture2D(map, place.zy).rgb;
  vec3 top = texture2D(map, place.xz + 0.37).rgb;
  vec3 front = texture2D(map, place.xy + 0.71).rgb;
  way += strength * (share.x * vec3(0.0, side.g - 0.5, side.r - 0.5) + share.y * vec3(top.r - 0.5, 0.0, top.g - 0.5) + share.z * vec3(front.r - 0.5, front.g - 0.5, 0.0)) * 2.0;
  return side.b * share.x + top.b * share.y + front.b * share.z;
}

// The one broad, faint, nearly upright column of daylight that comes down on the dock,
// as far as one sees it before a place. From the far side of the lake it is lost
// against the lit cliff behind it.
vec3 shaftBefore(vec3 world) {
  vec3 slant = vec3(-0.075, -0.993, 0.09);
  vec3 way = world - cameraPosition;
  float away = length(way);
  way /= max(away, 0.001);
  vec3 across = cross(way, slant);
  float turned = max(dot(across, across), 0.03);
  vec3 toShaft = vec3(26.0, 58.0, -78.0) - cameraPosition;
  float gap = abs(dot(toShaft, across)) / sqrt(turned);
  float along = dot(cross(toShaft, slant), across) / turned;
  float height = cameraPosition.y + way.y * along;
  float total = exp(-gap * gap / 70.0) * smoothstep(0.0, 22.0, along) * smoothstep(0.0, 9.0, away - along) * smoothstep(1.0, 16.0, height) * (1.0 - smoothstep(48.0, 70.0, height));
  return vec3(0.095, 0.092, 0.088) * total * smoothstep(-112.0, -62.0, cameraPosition.z) * (1.0 - uCameraOut);
}

// How much of the sun the cables of the balloon let through on a flat place: thin dark
// lines that run over it aslant, 0 to 1.
float cablesOver(vec2 spot) {
  float bend = noise(spot * 0.13) * 1.6;
  float first = abs(fract(dot(spot, vec2(0.082, 0.047)) + bend * 0.11) - 0.5);
  float second = abs(fract(dot(spot, vec2(-0.034, 0.071)) + bend * 0.07 + 0.3) - 0.5);
  float blur = fwidth(first) + fwidth(second);
  return 1.0 - 0.82 * (1.0 - smoothstep(0.012, 0.022 + blur, min(first, second * 1.3)));
}

void main() {
  float kind = floor(vMark.x + 0.5);
  float isBack = 0.0;
  vec3 facing = normalize(vWay);
  if (!gl_FrontFacing) {
    isBack = 1.0;
    // A leaf is as light from behind as from the front.
    if (kind < 10.5 || kind > 11.5) { facing = -facing; }
  }
  vec3 way = facing;
  vec3 colour = vec3(0.5);
  vec3 glow = vec3(0.0);
  float shine = 0.0;
  float wrap = 0.0;
  float outside = 0.0;
  float away = length(cameraPosition - vWorld);
  float broad = noise(vWorld.xz * 0.11 + vWorld.y * 0.07) * 0.6 + noise(vWorld.xy * 0.23 + vWorld.z * 0.13) * 0.4;

  if (kind < 1.5) {
    // Rock (0): a how far outside, b how mossy, c the hills far off, never dark inside. Earth (1): a how stony, b how mossy.
    float isEarth = kind;
    // The pictures are laid on from the sides the face itself has, not only from those
    // its smooth light has: else they are drawn out into streaks on undercut rock.
    vec3 plain = cross(dFdx(vWorld), dFdy(vWorld));
    float plainLong = length(plain);
    vec3 sides = facing;
    if (plainLong > 0.0000001) {
      plain *= sign(dot(plain, facing) + 0.0001) / plainLong;
      sides = normalize(mix(facing, plain, 0.6));
    }
    // On a slope the walls' pictures lie better than the floor's.
    sides.y *= mix(0.5, 1.0, smoothstep(0.72, 0.94, abs(sides.y)));
    if (isBack > 0.5 && vMark.w < 0.5) {
      // In the rock itself: dark stone close by, and nothing further off.
      float light = readSides(rockMap, vWorld, facing, 9.0, 0.6, way);
      vec3 inside = ink(148.0, 122.0, 116.0) * light * (0.78 + 0.32 * dot(way, vec3(0.3, 0.8, 0.2)));
      gl_FragColor = vec4(mix(inside, ink(66.0, 62.0, 78.0), 1.0 - exp(-away * 0.05)), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      return;
    }
    if (kind < 0.5) { outside = vMark.y; }
    float light = readSides(rockMap, vWorld, sides, 5.3, 1.1, way);
    #ifndef LOW
    float bigger = readSides(rockMap, vWorld + 31.0, sides, 23.0, 1.35, way);
    light = light * 0.5 + bigger * 0.56;
    #endif
    way = mix(way, facing, 0.5 * outside);
    // Red-brown and tan, with rust in the cracks.
    vec3 stone = mix(ink(116.0, 74.0, 56.0), ink(170.0, 130.0, 98.0), smoothstep(0.32, 0.72, broad));
    stone = mix(ink(74.0, 46.0, 38.0), stone, smoothstep(0.1, 0.46, light));
    stone *= 0.62 + 0.95 * light;
    // Pale streaks where water has run down it.
    float run = smoothstep(0.62, 0.86, noise(vec2(vWorld.x * 0.7 + vWorld.z * 0.55, vWorld.y * 0.05))) * (1.0 - smoothstep(0.3, 0.7, abs(facing.y)));
    stone = mix(stone, ink(170.0, 146.0, 124.0) * (0.5 + 0.7 * light), run * 0.3 * smoothstep(0.3, 0.7, noise(vWorld.xy * vec2(1.3, 0.35) + vWorld.z)));
    float mossy = vMark.z;
    float up = smoothstep(0.15, 0.8, facing.y);
    if (isEarth > 0.5) {
      vec3 bend = facing;
      float dirt = readSides(groundMap, vWorld, sides, 3.7, 1.1, bend);
      vec3 earth = mix(ink(58.0, 38.0, 29.0), ink(116.0, 78.0, 56.0), smoothstep(0.25, 0.8, dirt * 0.75 + broad * 0.35));
      float bare = clamp(vMark.y + 1.5 * (light - 0.5), 0.0, 1.0);
      bare = smoothstep(0.35, 0.65, bare);
      colour = mix(earth, stone, bare);
      way = normalize(mix(bend, way, bare));
      float cover = smoothstep(0.42, 0.62, mossy * 0.75 + (noise(vWorld.xz * 0.55) - 0.5) * 0.9 + (dirt - 0.5) * 0.7);
      vec3 moss = mix(ink(50.0, 48.0, 28.0), ink(108.0, 98.0, 54.0), clamp(dirt * 1.1 + (noise(vWorld.xz * 2.1) - 0.5) * 0.6, 0.0, 1.0));
      colour = mix(colour, moss, cover * up * (1.0 - bare * 0.75));
    } else {
      colour = stone;
      float cover = smoothstep(0.45, 0.7, mossy * 1.1 + (noise(vWorld.xz * 0.4 + vWorld.y * 0.3) - 0.5) * 0.9 + (light - 0.5) * 0.8);
      vec3 moss = mix(ink(36.0, 44.0, 20.0), ink(112.0, 116.0, 52.0), clamp(light * 1.2 - 0.15, 0.0, 1.0));
      colour = mix(colour, moss, cover);
      // Dusty grass on the hills outside.
      vec3 heath = mix(ink(74.0, 72.0, 58.0), ink(112.0, 106.0, 82.0), broad) * (0.5 + 0.8 * light);
      colour = mix(colour, vec3(dot(colour, vec3(0.34))) * vec3(1.02, 0.94, 0.9), outside * 0.65);
      colour = mix(colour, heath, outside * smoothstep(0.35, 0.95, facing.y + (broad - 0.5) * 0.16 + (light - 0.5) * 0.35) * 0.85);
    }
    // Dark and wet at the water.
    float wet = smoothstep(1.4, 0.0, vWorld.y + (light - 0.5) * 1.6) * (1.0 - outside);
    colour *= 1.0 - 0.55 * wet;
    shine = 0.5 * wet;
  } else if (kind < 2.5) {
    // Steel plates: a how dirty, b size of the plates, c painted band.
    vec3 skin = texture2D(steelMap, vPlace / mix(4.4, 9.0, vMark.z)).rgb;
    vec3 across = normalize(cross(vec3(0.0, 1.0, 0.0), facing + vec3(0.001, 0.0, 0.0)));
    way = normalize(facing + across * (skin.r - 0.5) * 1.3 + cross(facing, across) * (skin.g - 0.5) * 1.3);
    float rust = smoothstep(0.42, 0.75, noise(vPlace * vec2(1.9, 0.5) + 7.0) * 0.6 + noise(vPlace * 3.1) * 0.4 + vMark.y * 0.4 - 0.2);
    colour = vec3(0.60, 0.565, 0.50) * (0.38 + 0.78 * skin.b);
    colour = mix(colour, ink(104.0, 62.0, 42.0) * (0.3 + skin.b), rust * (0.1 + 0.55 * vMark.y));
    shine = 0.16;
  } else if (kind < 3.5) {
    // Cloth: a how much light comes through, b how torn and dusty, place in shares.
    float weave = noise(vPlace * vec2(120.0, 120.0));
    float fold = noise(vec2(vPlace.x * 9.0 + noise(vPlace * 3.0) * 1.4, vPlace.y * 1.6));
    float dust = smoothstep(0.55, 0.8, noise(vPlace * vec2(14.0, 9.0) + 3.0)) * noise(vPlace * 60.0);
    float seam = barAt(vPlace.x * 4.0, 0.03);
    // Its hem is frayed, and there are small holes in it.
    float edge = min(min(vPlace.x, 1.0 - vPlace.x), min(vPlace.y, 1.0 - vPlace.y));
    if (edge < 0.02 * noise(vPlace * 55.0) + 0.012 * step(0.72, noise(vPlace * 21.0))) { discard; }
    if (noise(vPlace * vec2(23.0, 19.0) + 11.0) > 0.985 - 0.02 * vMark.z) { discard; }
    colour = vec3(0.42) * (0.55 + 0.7 * fold) * (0.86 + 0.28 * weave);
    colour = mix(colour, vec3(0.62), dust * 0.4 * vMark.z);
    colour *= 1.0 - 0.45 * seam;
    if (vMark.w > 0.5) {
      // The crew's pale sign, brushed on twice.
      vec2 sign = vec2((fract(vPlace.x * 2.0) - 0.5) * 1.25, (vPlace.y - 0.5) * 2.1);
      float rough = (noise(sign * 17.0) - 0.5) * 0.07;
      float ring = 1.0 - smoothstep(0.05, 0.075, abs(length(sign) - 0.2) + rough);
      float horns = (1.0 - smoothstep(0.035, 0.06, abs(abs(sign.x) - 0.12 - 0.5 * max(0.0, abs(sign.y) - 0.2)) + rough)) * step(0.19, abs(sign.y)) * step(abs(sign.y), 0.44);
      colour = mix(colour, vec3(1.15, 1.05, 0.95), max(ring, horns) * (0.5 + 0.5 * noise(vPlace * 44.0)));
    }
    way = normalize(way + 0.35 * vec3(fold - 0.5, 0.0, 0.5 - fold));
    wrap = 0.35 + 0.5 * vMark.y;
    glow = vTint.rgb * colour * vMark.y * (0.10 + 0.9 * vSun.w * vSunColour * abs(dot(facing, vSun.xyz)));
  } else if (kind < 4.5) {
    // The balloon: red cloth with a cream cap; place is the way from its middle.
    // Its paint is laid out in the metres it was drawn in.
    vec3 drawn = (vWorld - vec3(-6.8, 64.6, -117.4)) / 1.7 + vec3(-4.8, 40.4, -66.0);
    float cap = drawn.y + (noise(drawn.xz * 0.35) - 0.5) * 0.5 + 5.0 * smoothstep(3.0, 12.0, drawn.x + 5.0) * smoothstep(-56.0, -72.0, drawn.z);
    float isCream = smoothstep(44.0, 44.15, cap);
    float weave = noise(drawn.xy * 9.0 + drawn.z * 7.0);
    float blotch = noise(drawn.xy * 0.9 + drawn.z * 0.6) * 0.6 + noise(drawn.zy * 2.7) * 0.4;
    vec3 red = mix(ink(168.0, 62.0, 42.0), ink(216.0, 100.0, 64.0), blotch);
    vec3 cream = mix(ink(186.0, 158.0, 140.0), ink(232.0, 214.0, 196.0), blotch);
    colour = mix(red, cream, isCream) * (0.82 + 0.3 * weave);
    // In ragged patches one sees how it is sewn.
    vec2 brick = vec2(atan(drawn.x + 4.8, drawn.z + 66.0) * 34.0, drawn.y * 3.6);
    brick.x += 0.5 * mod(floor(brick.y), 2.0);
    float joint = max(barAt(brick.x, 0.12), barAt(brick.y, 0.2));
    float bare = smoothstep(0.58, 0.66, noise(drawn.xy * 0.34 + drawn.z * 0.21 + 5.0));
    colour = mix(colour, colour * 1.7, joint * bare * (1.0 - isCream) * 0.8);
    // Dirt runs down it, and it is darker towards the collar.
    colour *= 0.78 + 0.34 * noise(vec2(brick.x * 0.35, drawn.y * 0.12));
    colour *= mix(0.62, 1.0, smoothstep(26.0, 34.0, drawn.y));
    colour *= vMark.y;
    wrap = 0.25;
  } else if (kind < 5.5) {
    // Something that shines: a how brightly.
    colour = vec3(0.0);
    glow = vTint.rgb * vMark.y * 8.0;
  } else if (kind < 6.5) {
    // Deck plates with a grip of small lozenges: a how worn, b raised tread studs on them.
    vec3 skin = texture2D(steelMap, vPlace / 4.6).rgb;
    vec2 grip = vPlace * 7.0;
    float lozenge = max(barAt(grip.x + grip.y, 0.3), barAt(grip.x - grip.y, 0.3)) * (1.0 - smoothstep(9.0, 26.0, away));
    way = normalize(facing + vec3(skin.r - 0.5, 0.0, skin.g - 0.5) * 1.1);
    float worn = smoothstep(0.35, 0.68, noise(vPlace * 0.7) * 0.55 + noise(vPlace * 2.9) * 0.45 + 0.22 * vMark.y);
    colour = mix(ink(126.0, 98.0, 76.0), ink(88.0, 62.0, 50.0), worn) * (0.45 + 0.8 * skin.b) * (0.86 + 0.28 * lozenge);
    if (vMark.z > 0.5) {
      // Rows of studs, every second one shifted, worn bright on top.
      vec2 studs = vPlace * vec2(5.2, 4.4);
      studs.x += 0.5 * mod(floor(studs.y), 2.0);
      vec2 stud = fract(studs) - 0.5;
      float raised = (1.0 - smoothstep(0.24, 0.34, length(stud * vec2(1.0, 1.35)))) * (1.0 - smoothstep(16.0, 34.0, away));
      colour *= mix(0.72, 1.45, raised);
      way = normalize(way + vec3(stud.x, 0.0, stud.y) * raised * 0.9);
    }
    shine = 0.12;
  } else if (kind < 7.5) {
    // A banner: a ring with two bars over it and three under it, brushed on askew.
    vec2 spot = vec2(vPlace.x - 0.5, (vPlace.y - 0.42) * 2.9);
    spot = mat2(0.985, 0.17, -0.17, 0.985) * spot;
    float rough = (noise(spot * 26.0) - 0.5) * 0.05 + (noise(spot * 9.0) - 0.5) * 0.06;
    float ring = 1.0 - smoothstep(0.052, 0.066, abs(length(spot * vec2(1.0, 0.92)) - 0.235) + rough);
    float bars = 0.0;
    bars = max(bars, step(abs(spot.y + 0.60) + rough, 0.045) * step(abs(spot.x + 0.02), 0.13));
    bars = max(bars, step(abs(spot.y + 0.45) + rough, 0.05) * step(abs(spot.x), 0.21));
    bars = max(bars, step(abs(spot.y - 0.45) + rough, 0.05) * step(abs(spot.x), 0.22));
    bars = max(bars, step(abs(spot.y - 0.60) + rough, 0.045) * step(abs(spot.x - 0.02), 0.15));
    bars = max(bars, step(abs(spot.y - 0.74) + rough, 0.035) * step(abs(spot.x), 0.08));
    float torn = 0.93 - 0.13 * noise(vec2(vPlace.x * 13.0, 3.0));
    if (vPlace.y > torn || (noise(vPlace * vec2(17.0, 40.0)) > 0.94)) { discard; }
    float fold = noise(vec2(vPlace.x * 7.0, vPlace.y * 1.5));
    colour = vec3(0.45) * (0.5 + 0.8 * fold);
    float sign = max(ring, bars) * (0.75 + 0.25 * noise(vPlace * 40.0));
    colour = mix(colour, vec3(0.0), sign);
    glow = ink(186.0, 186.0, 246.0) * sign * 1.25;
    wrap = 0.5;
  } else if (kind < 8.5) {
    // Dark machine steel: a rust, b how finely ribbed across, c along.
    vec3 skin = texture2D(steelMap, vPlace / 2.1).rgb;
    float worn = noise(vPlace * 2.3) * 0.6 + noise(vPlace * 7.0) * 0.4;
    colour = mix(vec3(0.21, 0.195, 0.19), ink(122.0, 76.0, 52.0), smoothstep(0.4, 0.75, worn + 0.5 * vMark.y - 0.25)) * (0.5 + 0.8 * skin.b);
    float ribs = max(vMark.z * barAt(vPlace.x * 5.0, 0.42), vMark.w * barAt(vPlace.y * 6.0, 0.4));
    colour *= 1.0 - 0.6 * ribs;
    way = normalize(way + 0.6 * vec3(skin.r - 0.5, skin.g - 0.5, 0.0));
    shine = 0.3;
  } else if (kind < 9.5) {
    // A ribbed hose.
    float rib = 0.5 + 0.5 * sin(vPlace.y * mix(12.0, 60.0, vMark.y));
    colour = vec3(0.62) * (0.62 + 0.42 * rib) * (0.7 + 0.5 * noise(vPlace * 3.0));
    shine = 0.12;
  } else if (kind < 10.5) {
    // The round pad of a cannon: place is metres from its middle, a its radius / 10.
    // From the middle out: a grey disc with a small ribbed ring in it, pale plates, a
    // black slotted ring, and a band of worn plates with grating in it.
    float metre = length(vPlace) * 0.75 / max(vMark.y, 0.01);
    float turn = atan(vPlace.x, vPlace.y + 0.0001) / 6.2831853;
    vec3 skin = texture2D(steelMap, vPlace / 3.4).rgb;
    float grain = noise(vPlace * 0.8 + 4.0) * 0.4 + noise(vPlace * 3.3) * 0.3 + noise(vPlace * 9.0) * 0.3;
    float worn = smoothstep(0.4, 0.72, grain + (0.5 - skin.b) * 0.6 + 0.05 * smoothstep(4.6, 7.0, metre));
    float line = fwidth(metre) + 0.004;
    vec3 paint = ink(222.0, 206.0, 178.0);
    paint = mix(paint, ink(204.0, 178.0, 140.0), smoothstep(5.0, 5.05, metre));
    float disc = 1.0 - smoothstep(2.6, 2.6 + line, metre);
    paint = mix(paint, ink(112.0, 104.0, 99.0), disc);
    paint = mix(paint, ink(134.0, 126.0, 118.0), 1.0 - smoothstep(0.92, 0.92 + line, metre));
    colour = mix(paint, ink(112.0, 78.0, 60.0), worn * mix(0.62, 0.3, disc));
    colour *= 0.5 + 0.75 * skin.b;
    // Joints between the plates.
    float joint = 0.45 * barAt(turn * 8.0, 0.004 * 7.5 / max(metre, 1.0)) * step(2.7, metre) * step(metre, 4.6);
    joint = max(joint, 0.5 * barAt(turn * 12.0 + 0.5, 0.006 * 7.5 / max(metre, 1.0)) * step(5.05, metre) * step(metre, 6.5));
    joint = max(joint, 0.6 * (1.0 - smoothstep(0.02, 0.03 + line, abs(metre - 2.62))));
    joint = max(joint, 1.0 - smoothstep(0.02, 0.03 + line, abs(metre - 6.52)));
    // The small ribbed ring.
    float ribbed = smoothstep(0.92, 0.92 + line, metre) * (1.0 - smoothstep(1.3, 1.3 + line, metre));
    joint = max(joint, ribbed * barAt(turn * 44.0, 0.5));
    // The black ring with its slots.
    float black = smoothstep(4.62, 4.62 + line, metre) * (1.0 - smoothstep(4.98, 4.98 + line, metre));
    float slot = barAt(turn * 16.0, 0.72) * smoothstep(4.68, 4.72, metre) * (1.0 - smoothstep(4.88, 4.92, metre));
    colour = mix(colour, ink(46.0, 42.0, 44.0) + ink(104.0, 84.0, 66.0) * slot, black);
    // The rim is a band of short bars that run outwards.
    float grate = step(6.56, metre) * step(metre, 7.3) * (1.0 - 0.7 * smoothstep(12.0, 40.0, away));
    joint = max(joint, grate * barAt(turn * 150.0, 0.34) * 0.7);
    colour *= 1.0 - 0.8 * joint;
    way = normalize(facing + vec3(skin.r - 0.5, 0.0, skin.g - 0.5) * 0.9);
    shine = 0.1;
  } else if (kind < 11.5) {
    // Leaves: a which quarter of the sheet (in fourths), b how brown, c how loose.
    float quarter = floor(vMark.y * 4.0 + 0.5);
    vec2 spot = clamp(vPlace, 0.012, 0.988) * 0.5 + 0.5 * vec2(mod(quarter, 2.0), floor(quarter / 2.0));
    vec3 leaf = texture2D(leafMap, spot).rgb;
    float blur = clamp(log2(max(0.5, length(fwidth(spot)) * 512.0)) / 5.0, 0.0, 1.0);
    if (leaf.g < mix(0.52, 0.2, blur)) { discard; }
    float light = leaf.r / max(leaf.g, 0.35);
    colour = mix(vec3(1.0), vec3(1.25, 0.86, 0.62), clamp(leaf.b * 0.8 + vMark.z * 0.5, 0.0, 1.0)) * (0.16 + 0.95 * min(light, 1.0) * min(light, 1.0)) * 0.34;
    wrap = 0.45;
    glow = vTint.rgb * colour * vSun.w * vSunColour * 0.16;
  } else if (kind < 12.5) {
    // Open mesh: a size of a hole, b how thick, c a slanting weave.
    vec2 net = vPlace / (0.05 + vMark.y);
    if (vMark.w > 0.5) { net = vec2(net.x + net.y, net.x - net.y); }
    vec2 gap = abs(fract(net) - 0.5);
    float bar = max(gap.x, gap.y);
    float blur = max(fwidth(net.x), fwidth(net.y));
    float solid = step(0.5 - (0.06 + 0.3 * vMark.z), bar);
    if (blur > 0.45) { solid = step(fract(dot(floor(gl_FragCoord.xy), vec2(0.5, 0.25))), 0.2 + 0.6 * vMark.z); }
    if (solid < 0.5) { discard; }
    colour = vec3(0.45) * (0.6 + 0.6 * noise(vPlace * 6.0));
  } else if (kind < 13.5) {
    // Still water high up on the shelf.
    float slow = uTime * 0.05;
    vec3 one = texture2D(groundMap, vPlace / 3.1 + vec2(slow, slow * 0.6)).rgb;
    vec3 two = texture2D(groundMap, vPlace.yx / 5.3 - vec2(slow * 0.7, slow)).rgb;
    way = normalize(vec3(0.0, 1.0, 0.0) + vec3(one.r + two.r - 1.0, 0.0, one.g + two.g - 1.0) * 0.28);
    vec3 toEye = normalize(cameraPosition - vWorld);
    float mirror = 0.04 + 0.7 * pow(1.0 - clamp(dot(way, toEye), 0.0, 1.0), 4.0);
    colour = ink(26.0, 32.0, 34.0);
    glow = mix(ink(12.0, 17.0, 23.0), ink(74.0, 76.0, 92.0), mirror) * (0.7 + 0.5 * noise(vPlace * vec2(1.6, 0.5)));
    // White where the fall comes in and where it runs out: a.
    float foam = smoothstep(0.42, 0.75, vMark.y * 0.9 + (noise(vPlace * vec2(2.0, 2.0) + vec2(0.0, uTime * 0.9)) - 0.5) * 0.9);
    if (vMark.z > 0.5) {
      // The stream: place is metres across and down it. White threads that run fast,
      // dark water between them, and a broken edge.
      float down = vPlace.y - uTime * 1.6;
      float threads = noise(vec2(vPlace.x * 3.1, down * 0.7)) * 0.5 + noise(vec2(vPlace.x * 7.3 + 4.0, down * 1.5)) * 0.32 + noise(vec2(vPlace.x * 15.0, down * 2.9)) * 0.18;
      if (vMark.w < 0.1 + 0.42 * noise(vec2(vPlace.x * 1.3 + 9.0, vPlace.y * 0.8))) { discard; }
      foam = smoothstep(0.30, 0.66, threads + 0.16 * vMark.y) * 0.85;
      way = normalize(way + vec3(threads - 0.5, 0.0, 0.5 - threads) * 0.8);
    }
    colour = mix(colour, vec3(0.62, 0.54, 0.55), foam);
    shine = 0.6;
  } else if (kind < 14.5) {
    // Pale crystal, lit from within.
    float inner = noise(vWorld.xy * 1.3 + vWorld.z);
    float rim = pow(max(0.0, 1.0 - abs(dot(facing, normalize(cameraPosition - vWorld)))), 2.0);
    float veins = smoothstep(0.62, 0.8, noise(vPlace * vec2(9.0, 1.2) + vWorld.x)) * 0.5 + noise(vWorld.xy * 7.0) * 0.3;
    colour = ink(136.0, 166.0, 188.0) * (0.35 + 0.6 * inner + veins);
    glow = ink(120.0, 176.0, 214.0) * (0.03 + 0.4 * rim + 0.2 * inner * inner + 0.2 * veins) * vMark.y * 2.0;
    shine = 0.8;
  } else if (kind < 15.5) {
    // Tarred rope and wire.
    colour = vec3(0.05, 0.047, 0.055) * (0.6 + 0.9 * noise(vec2(vPlace.x * 9.0, vPlace.y * 5.0)));
  } else if (kind < 16.5) {
    // The quilted panes round the inside of the collar.
    vec2 pane = vec2(vPlace.x * 2.1, vPlace.y);
    float group = mod(floor(pane.x), 6.0);
    float isDark = step(4.5, group);
    float frame = max(barAt(pane.x, 0.16), step(vPlace.y, 0.12) + step(2.0, vPlace.y));
    vec2 quilt = vec2(pane.x * 3.0 + vPlace.y * 2.6, pane.x * 3.0 - vPlace.y * 2.6);
    float stitch = max(barAt(quilt.x, 0.14), barAt(quilt.y, 0.14));
    float own = noise(vec2(floor(pane.x) * 3.7, 4.0));
    colour = ink(198.0, 160.0, 132.0) * (0.5 + 0.8 * own) * (1.0 - 0.4 * stitch) * (0.7 + 0.4 * noise(vPlace * 5.0));
    colour = mix(colour, ink(44.0, 44.0, 60.0), max(isDark, min(1.0, frame)));
    glow = colour * 0.24 * (1.0 - isDark);
  } else if (kind < 17.5) {
    // What one sees through a hut's door: a blue-lit room full of machines.
    vec2 spot = vPlace;
    float shelf = barAt(spot.y * 2.1, 0.1) + barAt(spot.x * 1.7 + 0.3, 0.07);
    float things = noise(spot * vec2(5.0, 6.0));
    vec3 room = mix(ink(22.0, 44.0, 66.0), ink(116.0, 176.0, 206.0), smoothstep(0.35, 0.85, things * 0.55 + 0.45 * smoothstep(1.7, 0.2, length(spot - vec2(0.2, 1.3)))));
    colour = vec3(0.02);
    glow = room * (1.0 - 0.6 * min(1.0, shelf)) * mix(0.16, 0.85, vMark.y) * vTint.rgb;
  } else {
    // Old planks.
    float board = floor(vPlace.x * 3.2);
    float gap = barAt(vPlace.x * 3.2, 0.1);
    float grain = noise(vec2(vPlace.x * 38.0, vPlace.y * 1.6 + board * 7.0));
    colour = mix(ink(76.0, 50.0, 40.0), ink(150.0, 110.0, 82.0), grain * 0.7 + 0.3 * noise(vec2(board * 3.3, 1.0))) * (1.0 - 0.75 * gap);
    if (barAt(vPlace.y * 0.45 + board * 0.37, 0.02) > 0.5) { colour *= 0.4; }
  }

  colour *= vTint.rgb;
  way = normalize(way);
  float open = vTint.a;
  // Shade is navy, and a little lighter from above.
  vec3 shade = mix(vec3(0.140, 0.122, 0.150), vec3(0.232, 0.236, 0.330), 0.5 + 0.5 * way.y);
  // More of it comes from the side of the hole.
  shade *= 0.62 + 1.9 * max(0.0, dot(way, normalize(vec3(-6.0, 34.0, -80.0) - vWorld)));
  // Bare rock and earth look deeper and less red out of the sun than their paint is.
  if (kind < 1.5) { shade *= mix(vec3(0.66, 0.80, 0.92), vec3(1.0), outside); }
  shade = mix(shade, vec3(0.36, 0.39, 0.44) * (0.6 + 0.4 * way.y), outside);
  float facingSun = max(0.0, (dot(way, vSun.xyz) + wrap) / (1.0 + wrap));
  // The patches of daylight have broken edges.
  float edge = noise(vWorld.xy * 0.16 + vWorld.z * 0.12) * 0.62 + noise(vWorld.zy * 0.45 + vWorld.x * 0.3) * 0.38;
  float sunShare = smoothstep(0.33, 0.44, vSun.w * 0.95 + (edge - 0.5) * 0.95 * (1.0 - outside));
  vec3 sunColour = vSunColour;
  if (facing.y > 0.45 && isBack < 0.5) { sunShare *= mix(cablesOver(vWorld.xz), 1.0, outside); }
  if (kind > 3.5 && kind < 4.5) {
    // The balloon has the hole right behind it: its far right side burns.
    float side = dot(way, normalize(vec3(0.80, 0.34, -0.50)));
    facingSun = pow(clamp(side * 0.62 + 0.42, 0.0, 1.0), 2.6);
    sunShare = 1.0;
    sunColour = vec3(4.6, 3.5, 2.3) * (1.0 - 0.7 * isBack);
    shade = vec3(0.62, 0.53, 0.54) * (0.76 + 0.35 * way.y);
  }
  vec3 light = shade * open + vFill * (0.35 + 0.65 * open) + sunColour * facingSun * sunShare * (0.3 + 0.7 * open);
  if (kind > 5.5 && kind < 6.5 && facing.y > 0.6) {
    // Low yellow light lies in strips over the plaza of the big camp.
    float isPlaza = smoothstep(-90.0, -84.0, vWorld.x) * smoothstep(-22.0, -30.0, vWorld.x) * smoothstep(-115.0, -111.0, vWorld.z) * smoothstep(-90.0, -95.0, vWorld.z) * smoothstep(12.0, 9.0, vWorld.y);
    float strip = smoothstep(0.52, 0.6, noise(vec2(vWorld.x * 0.05 + vWorld.z * 0.42, vWorld.x * 0.1 - vWorld.z * 0.05)));
    light += vec3(1.9, 1.32, 0.62) * strip * isPlaza;
  }
  vec3 shown = colour * light + glow;
  if (shine > 0.0) {
    vec3 toEye = normalize(cameraPosition - vWorld);
    float gleam = pow(max(0.0, dot(way, normalize(toEye + vSun.xyz))), 28.0);
    shown += sunColour * gleam * shine * 0.35 * sunShare + shade * pow(1.0 - clamp(dot(way, toEye), 0.0, 1.0), 4.0) * shine;
  }
  // The balloon hangs far out, but the mist round it is thin.
  float nearBalloon = 1.0 - smoothstep(30.0, 46.0, length(vWorld - vec3(-6.8, 62.0, -117.4)));
  shown = throughAir(shown, mix(vWorld, mix(cameraPosition, vWorld, 0.6), nearBalloon), outside, vCamp);
  #ifndef LOW
  shown += shaftBefore(vWorld) * (1.0 - outside);
  #endif
  gl_FragColor = vec4(shown, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// What the solid things and the falls share: the air, and the time.
export function makeAir(THREE) {
  return {
    uTime: { value: 0 },
    uAir: { value: 1 },
    uCameraOut: { value: 0 },
    uOutsideAir: { value: new THREE.Color("#a7adb6") },
  };
}

// The material of everything solid. `surfaces` come from makeSurfaces(), `air` from
// makeAir().
export function makeSolidMaterial(THREE, surfaces, air, quality) {
  const cornerNumbers = makeCornerNumbers(THREE);
  const defines = {};
  if (quality === "low") {
    defines.LOW = 1;
  }
  const material = new THREE.ShaderMaterial({
    uniforms: Object.assign({
      rockMap: { value: surfaces[0] },
      groundMap: { value: surfaces[1] },
      steelMap: { value: surfaces[2] },
      leafMap: { value: surfaces[3] },
      cornerNumbers: { value: cornerNumbers },
    }, air),
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    defines,
    side: THREE.DoubleSide,
  });
  material.userData.surfaces = surfaces.concat([cornerNumbers]);
  return material;
}
