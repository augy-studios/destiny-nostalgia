// Explore: what the Vex plates, the rock and the ice of the Well of Infinitude look
// like, and how the place is lit (see well-of-infinitude-around.js).
//
// Four tiling pictures are worked out here, once: Vex plates, the floor, rock, and
// one with the circuit lines, the small lights and the milk's curls. The first three
// hold which way the surface leans (red and green) and how light it is (blue); the
// colour comes from the corners and from where a place is. One material draws every
// solid thing: each corner says what it is made of (KIND).
//
// There is no sun. The milk shines from below, a pale light falls on the left side
// of the prow, golden light comes down in the hall, and blue daylight in the ice.

import { seededRandom } from "../../fishing/fish-models.js";
import { CORNER_NOISE_GLSL, makeCornerNumbers } from "../../fishing/corner-noise.js";
import { makeTilingNoise } from "./sunken-lair-around-look.js";
import { smooth } from "./well-of-infinitude-around-plan.js";

// What a, b and c mean for each:
//   rock    a how far outside, b how icy, c 1 where its back is seen from outside
//   ice     a how far outside, b how clear it is, c how snowy
//   panel   a size of its picture (3 to 30 m), b how golden, c how many lines shine
//   floor   a how worn, b how wet, c how many lines shine
//   bronze  a how dirty, b how golden
//   glow    a how brightly
//   pipe    a how rusty, b how ribbed
//   seam    the dark plate under the prow's slabs, whose gaps shine: a how many
//   sail    a how torn
//   bank    earth and rubble: a how far outside, b how icy
//   frozen  Vex plates out on the hill, as panel but without gold or lines
//   thread  a hanging line of light: a how brightly, b its own number
export const KIND = { rock: 0, ice: 1, panel: 2, floor: 3, bronze: 4, glow: 5, pipe: 6, seam: 7, sail: 8, bank: 9, thread: 10, frozen: 11 };

/* ------------------------------------------------------------------ */
/* Pictures                                                             */
/* ------------------------------------------------------------------ */

// Splits an area into smaller ones, down to about `smallest`, and calls visit(left,
// top, width, height) for each. Everything is a whole number of `step`.
export function splitArea(random, left, top, width, height, smallest, step, visit) {
  const canAcross = width >= smallest * 2;
  const canDown = height >= smallest * 2;
  const isDone = random() < 0.16 && width < smallest * 3.6 && height < smallest * 3.6;
  if ((!canAcross && !canDown) || isDone) {
    visit(left, top, width, height);
    return;
  }
  const isAcross = canAcross && (!canDown || random() * (width + height) < width);
  let whole = height;
  if (isAcross) {
    whole = width;
  }
  let cut = Math.round((whole * (0.3 + 0.4 * random())) / step) * step;
  cut = Math.min(whole - smallest, Math.max(smallest, cut));
  if (isAcross) {
    splitArea(random, left, top, cut, height, smallest, step, visit);
    splitArea(random, left + cut, top, width - cut, height, smallest, step, visit);
  } else {
    splitArea(random, left, top, width, cut, smallest, step, visit);
    splitArea(random, left, top + cut, width, height - cut, smallest, step, visit);
  }
}

// A sheet to raise and lower: heights and lights, `size` pixels square.
function makeSheet(size) {
  const heights = new Float32Array(size * size);
  const lights = new Float32Array(size * size).fill(0.5);
  // Adds to a rectangle; `isSet` puts the height there instead.
  function fill(left, top, width, height, rise, light, isSet = false) {
    const right = Math.min(size, Math.round(left + width));
    const bottom = Math.min(size, Math.round(top + height));
    for (let row = Math.max(0, Math.round(top)); row < bottom; row += 1) {
      for (let column = Math.max(0, Math.round(left)); column < right; column += 1) {
        const spot = row * size + column;
        if (isSet) {
          heights[spot] = rise;
          lights[spot] = light;
        } else {
          heights[spot] += rise;
          lights[spot] += light;
        }
      }
    }
  }
  return { size, heights, lights, fill };
}

// The Vex plates: broad plain ones that lie almost level, with a few engraved lines
// that turn corners, rows of close lines, and here and there a thin plate on top.
function paintPlates(sheet, random) {
  const { size, fill } = sheet;
  const unit = size / 64;
  fill(0, 0, size, size, 0, 0.46, true);
  splitArea(random, 0, 0, size, size, unit * 11, unit, (left, top, width, height) => {
    const rise = random() * 0.5;
    const light = 0.43 + 0.09 * random();
    fill(left, top, width, height, rise, light, true);
    // The seam runs along two of its sides only, so that no even grid shows.
    if (random() < 0.75) {
      fill(left, top, width * (0.4 + 0.6 * random()), unit * 0.22, -0.5, -0.22);
    }
    if (random() < 0.75) {
      fill(left, top, unit * 0.22, height * (0.4 + 0.6 * random()), -0.5, -0.22);
    }
    const pick = random();
    if (pick < 0.62) {
      // Lines that turn corners.
      const lines = 2 + Math.floor(random() * 2);
      for (let line = 0; line < lines; line += 1) {
        let across = left + width * (0.15 + 0.7 * random());
        let down = top + height * (0.15 + 0.7 * random());
        for (let turn = 0; turn < 5; turn += 1) {
          const toX = left + unit + (width - unit * 2) * random();
          const toY = top + unit + (height - unit * 2) * random();
          if (turn % 2 === 0) {
            fill(Math.min(across, toX), down, Math.abs(toX - across) + unit * 0.22, unit * 0.24, -0.6, -0.26);
            across = toX;
          } else {
            fill(across, Math.min(down, toY), unit * 0.22, Math.abs(toY - down) + unit * 0.24, -0.6, -0.26);
            down = toY;
          }
        }
      }
    }
    if (pick > 0.45 && pick < 0.78) {
      // Close lines side by side.
      const count = 3 + Math.floor(random() * 4);
      const startX = left + width * 0.15 * (1 + random());
      const startY = top + height * 0.15 * (1 + random());
      for (let line = 0; line < count; line += 1) {
        if (height > width) {
          fill(startX + line * unit * 0.8, startY, unit * 0.26, height * (0.3 + 0.35 * random()), 0.34, 0.09);
        } else {
          fill(startX, startY + line * unit * 0.8, width * (0.3 + 0.35 * random()), unit * 0.26, 0.34, 0.09);
        }
      }
    } else if (pick > 0.8) {
      // A thin plate that lies on it, stepped on one side.
      const [wide, tall] = [width * (0.35 + 0.3 * random()), height * (0.3 + 0.3 * random())];
      const [x, y] = [left + width * 0.12, top + height * 0.14];
      fill(x, y, wide, tall, 0.4, 0.05);
      fill(x, y + tall, wide * 0.5, tall * 0.5, 0.4, 0.05);
    }
  });
}

// The floor: broad plates with thin seams, a few long strips and shallow steps.
function paintFloor(sheet, random) {
  const { size, fill } = sheet;
  const unit = size / 64;
  splitArea(random, 0, 0, size, size, unit * 9, unit, (left, top, width, height) => {
    fill(left, top, width, height, -0.35, 0.2, true);
    fill(left + unit * 0.14, top + unit * 0.14, width - unit * 0.28, height - unit * 0.28, random() * 0.5, 0.42 + 0.2 * random(), true);
    const pick = random();
    if (pick < 0.5) {
      const inset = unit * (0.8 + random() * 1.6);
      fill(left + inset, top + inset, (width - inset * 2) * (0.5 + 0.5 * random()), unit * 0.25, -0.35, -0.16);
      fill(left + inset, top + inset, unit * 0.25, (height - inset * 2) * (0.5 + 0.5 * random()), -0.35, -0.16);
    } else if (pick < 0.85) {
      // A line that turns corners.
      let [x, y] = [left + width * random(), top + height * random()];
      for (let turn = 0; turn < 6; turn += 1) {
        const [toX, toY] = [left + unit + (width - unit * 2) * random(), top + unit + (height - unit * 2) * random()];
        if (turn % 2 === 0) {
          fill(Math.min(x, toX), y, Math.abs(toX - x) + unit * 0.22, unit * 0.22, -0.3, -0.17);
          x = toX;
        } else {
          fill(x, Math.min(y, toY), unit * 0.22, Math.abs(toY - y) + unit * 0.22, -0.3, -0.17);
          y = toY;
        }
      }
    }
  });
}

// Turns a sheet into a texture. `wearAt(across, down)` is added to its light.
async function sheetTexture(THREE, sheet, steep, wearAt, breathe) {
  const { size, heights, lights } = sheet;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  const scale = (steep * size) / 512;
  for (let row = 0; row < size; row += 1) {
    const above = ((row + size - 1) % size) * size;
    const below = ((row + 1) % size) * size;
    for (let column = 0; column < size; column += 1) {
      const slopeX = heights[row * size + ((column + size - 1) % size)] - heights[row * size + ((column + 1) % size)];
      const slopeY = heights[below + column] - heights[above + column];
      const spot = (row * size + column) * 4;
      image.data[spot] = 127.5 + 127.5 * Math.max(-1, Math.min(1, slopeX * scale));
      image.data[spot + 1] = 127.5 + 127.5 * Math.max(-1, Math.min(1, slopeY * scale));
      image.data[spot + 2] = 255 * Math.max(0, Math.min(1, lights[row * size + column] + wearAt(column / size, row / size)));
      image.data[spot + 3] = 255;
    }
    if (row % 16 === 0) {
      await breathe();
    }
  }
  pen.putImageData(image, 0, 0);
  return tiling(THREE, canvas);
}

// A canvas as a picture that repeats.
function tiling(THREE, canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

// Folded, cracked rock.
async function paintRock(sheet, random, breathe) {
  const { size, heights, lights } = sheet;
  const noises = [3, 6, 13, 27, 56, 111].map((cells) => {
    return makeTilingNoise(random, cells);
  });
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const across = column / size;
      const down = row / size;
      const [bendX, bendY] = [(noises[1](across, down) - 0.5) * 0.16, (noises[1](down + 0.4, across) - 0.5) * 0.16];
      // Folds that run slanting, broken up by finer ones; only their sharp crests and
      // the deep places between them are darker or lighter.
      const ridgeOf = (noiseAt, x, y) => {
        return 1 - Math.abs(noiseAt(x + bendX, y + bendY) * 2 - 1);
      };
      const broad = noises[0](across + bendX, down);
      const ridges = ridgeOf(noises[1], across, down) * 0.4 + ridgeOf(noises[2], across, down) * 0.34 + ridgeOf(noises[3], across, down) * 0.26;
      const chips = noises[3](across, down) * 0.5 + noises[4](across + bendY, down) * 0.5;
      const grain = noises[4](across, down) * 0.5 + noises[5](across, down) * 0.5;
      heights[row * size + column] = (broad * 0.8 + ridges * 0.9 + chips * 0.5 + grain * 0.2) * 1.5;
      lights[row * size + column] = 0.1 + 0.42 * smooth(0.35, 0.95, ridges) + 0.26 * chips + 0.3 * grain;
    }
    if (row % 16 === 0) {
      await breathe();
    }
  }
}

// Red the circuit lines, green the small lights, blue the milk's curls.
async function paintCircuits(THREE, size, random, breathe) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  const unit = size / 64;
  // Adds to one channel of a rectangle that may run over the edge.
  const mark = (left, top, width, height, channel, value) => {
    for (let row = Math.round(top); row < Math.round(top + height); row += 1) {
      for (let column = Math.round(left); column < Math.round(left + width); column += 1) {
        const spot = (((row % size) + size) % size) * size + (((column % size) + size) % size);
        image.data[spot * 4 + channel] = Math.max(image.data[spot * 4 + channel], value * 255);
      }
    }
  };
  for (let line = 0; line < 46; line += 1) {
    let across = Math.floor(random() * 64) * unit;
    let down = Math.floor(random() * 64) * unit;
    const thick = unit * (0.24 + 0.2 * random());
    const strength = 0.55 + 0.45 * random();
    const turns = 3 + Math.floor(random() * 6);
    for (let turn = 0; turn < turns; turn += 1) {
      let long = unit * (2 + Math.floor(random() * 9));
      if (random() < 0.5) {
        long = -long;
      }
      if (turn % 2 === 0) {
        mark(Math.min(across, across + long), down, Math.abs(long) + thick, thick, 0, strength);
        across += long;
      } else {
        mark(across, Math.min(down, down + long), thick, Math.abs(long) + thick, 0, strength);
        down += long;
      }
    }
  }
  for (let light = 0; light < 15; light += 1) {
    mark(random() * size, random() * size, unit * (0.5 + 0.6 * random()), unit * (0.5 + 1.2 * random()), 1, 0.5 + 0.5 * random());
  }
  const noises = [4, 5, 5, 9, 13, 13].map((cells) => {
    return makeTilingNoise(random, cells);
  });
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const across = column / size;
      const down = row / size;
      const bendX = (noises[1](across, down) - 0.5) * 0.26 + (noises[4](across, down) - 0.5) * 0.08;
      const bendY = (noises[2](across, down) - 0.5) * 0.26 + (noises[5](across, down) - 0.5) * 0.08;
      const field = noises[3](across + bendX, down + bendY);
      // Each ripple is sharp on one side and slopes away softly on the other.
      let crest = Math.exp((0.5 - field) * 9);
      if (field < 0.5) {
        crest = Math.exp((field - 0.5) * 45);
      }
      const spot = (row * size + column) * 4;
      image.data[spot + 2] = 255 * Math.min(1, crest * (0.2 + 0.75 * smooth(0.25, 0.7, noises[0](across, down))));
      image.data[spot + 3] = 255;
    }
    if (row % 16 === 0) {
      await breathe();
    }
  }
  pen.putImageData(image, 0, 0);
  return tiling(THREE, canvas);
}

// Works all the pictures out: [plates, floor, rock, circuits].
export async function makeSurfaces(THREE, quality, breathe) {
  const random = seededRandom(80421);
  let size = 512;
  if (quality === "high") {
    size = 1024;
  }
  if (quality === "low") {
    size = 256;
  }
  const small = Math.min(512, size);
  const grime = [5, 11, 24, 90].map((cells) => {
    return makeTilingNoise(random, cells);
  });
  const wearAt = (across, down) => {
    return (grime[0](across, down) - 0.5) * 0.16 + (grime[1](across, down) - 0.5) * 0.2 + (grime[2](across, down) - 0.5) * 0.16 + (grime[3](across, down) - 0.5) * 0.16;
  };
  const plates = makeSheet(size);
  paintPlates(plates, random);
  await breathe();
  const plateMap = await sheetTexture(THREE, plates, 0.75, wearAt, breathe);
  const floor = makeSheet(size);
  paintFloor(floor, random);
  await breathe();
  const floorMap = await sheetTexture(THREE, floor, 0.6, wearAt, breathe);
  const rock = makeSheet(small);
  await paintRock(rock, random, breathe);
  const rockMap = await sheetTexture(THREE, rock, 3.2, () => {
    return 0;
  }, breathe);
  return [plateMap, floorMap, rockMap, await paintCircuits(THREE, small, random, breathe)];
}

/* ------------------------------------------------------------------ */
/* The air                                                              */
/* ------------------------------------------------------------------ */

// What everything here is seen through: a pale green haze over the milk that turns
// to amber and then to dark brown higher up, gold dust in the hall, clear blue air in
// the ice and thin cold air outside.
export const AIR_GLSL = `
uniform float uAir;
uniform float uCameraOut;
uniform vec3 uOutsideAir;
uniform float uCloudy;
uniform float uFlash;
float hallAt(vec3 world) { return smoothstep(30.0, 42.0, world.z) * (1.0 - smoothstep(82.0, 96.0, world.z)); }
float iceAt(vec3 world) { return smoothstep(84.0, 100.0, world.z); }
vec3 hazeAt(vec3 world) {
  float up = world.y;
  vec3 low = mix(vec3(0.50, 0.60, 0.39), vec3(0.36, 0.345, 0.19), smoothstep(-1.0, 13.0, up));
  vec3 haze = mix(low, vec3(0.295, 0.208, 0.116), smoothstep(8.0, 32.0, up));
  haze = mix(haze, vec3(0.165, 0.106, 0.059), smoothstep(44.0, 88.0, up));
  // Paler on the left, browner and darker on the right and towards the walls.
  haze *= mix(vec3(1.02, 1.06, 1.08), vec3(0.76, 0.66, 0.56), smoothstep(-24.0, 50.0, world.x));
  haze *= 1.0 - 0.60 * smoothstep(34.0, 88.0, length(vec2(world.x, max(0.0, world.z + 40.0) * 1.1)));
  haze = mix(haze, vec3(dot(haze, vec3(0.34))) * vec3(0.92, 1.0, 0.80), 0.45 * uCloudy);
  vec3 gold = mix(vec3(0.50, 0.355, 0.165), vec3(1.02, 0.77, 0.40), smoothstep(1.0, 24.0, up) * (0.72 + 0.28 * smoothstep(-20.0, 14.0, world.x)));
  // Dimmer at the wall, where the light of the hall does not reach.
  gold *= mix(0.42, 1.0, smoothstep(33.0, 52.0, world.z));
  // From over the lake the gold of the hall is only a faint warmth beyond the wall.
  float isIn = smoothstep(-4.0, 34.0, cameraPosition.z);
  gold = mix(mix(haze, gold, 0.08), gold, isIn);
  haze = mix(haze, gold, hallAt(world));
  vec3 cold = mix(vec3(0.040, 0.085, 0.140), vec3(0.30, 0.40, 0.48), smoothstep(1.0, 15.0, up));
  haze = mix(haze, cold, iceAt(world));
  return haze * (1.0 + 1.6 * uFlash * (1.0 - 0.75 * hallAt(world)));
}
float thickAt(vec3 world) {
  float thick = mix(0.0086, 0.0140, hallAt(world));
  return mix(thick, 0.0105, iceAt(world));
}
vec3 throughAir(vec3 colour, vec3 world) {
  vec3 way = world - cameraPosition;
  float away = length(way);
  vec3 middle = cameraPosition + way * 0.6;
  float thick = 0.5 * (thickAt(world) + thickAt(cameraPosition)) * uAir;
  // The milk's own breath lies thick just over it.
  float nearMilk = exp(-max(0.0, world.y + 0.2) * 0.28) * (1.0 - hallAt(world)) * (1.0 - iceAt(world));
  float deep = away * thick + nearMilk * 0.42 * smoothstep(30.0, 90.0, away);
  // Over the lake the air is clear for a good way and then closes quickly.
  float share = 1.0 - exp(-pow(deep, mix(3.4, 1.25, max(hallAt(world), iceAt(world)))));
  vec3 inside = mix(colour, mix(hazeAt(world), hazeAt(middle), 0.45), share);
  // Outside the air is thin, and as cold as the sky.
  float thin = 1.0 - exp(-pow(away * 0.0034 * uAir, 1.3));
  return mix(inside, mix(colour, uOutsideAir, thin), uCameraOut);
}
`;

const VERTEX = `
attribute vec2 place;
attribute vec4 mark;
attribute vec4 color;
varying vec3 vWorld;
varying vec3 vWay;
varying vec4 vTint;
varying vec2 vPlace;
varying vec4 vMark;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vWay = normalize(mat3(modelMatrix) * normal);
  vTint = vec4(color.rgb * 1.5, color.a);
  vPlace = place;
  vMark = vec4(mark.x, mark.yzw / 255.0);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const FRAGMENT = `
precision highp float;
uniform sampler2D plateMap;
uniform sampler2D floorMap;
uniform sampler2D rockMap;
uniform sampler2D circuitMap;
uniform float uTime;
uniform float uCharge;
varying vec3 vWorld;
varying vec3 vWay;
varying vec4 vTint;
varying vec2 vPlace;
varying vec4 vMark;
${CORNER_NOISE_GLSL}
${AIR_GLSL}

vec3 ink(float red, float green, float blue) { return pow(vec3(red, green, blue) / 255.0, vec3(2.2)); }

// Reads the rock from three sides, bends "way" by it and returns how light it is.
float readSides(vec3 point, vec3 facing, float size, float strength, inout vec3 way) {
  vec3 share = pow(abs(facing), vec3(5.0));
  share /= share.x + share.y + share.z;
  vec3 spot = point / size;
  vec3 side = texture2D(rockMap, spot.zy).rgb;
  vec3 top = texture2D(rockMap, spot.xz + 0.37).rgb;
  vec3 front = texture2D(rockMap, spot.xy + 0.71).rgb;
  way += strength * (share.x * vec3(0.0, side.g - 0.5, side.r - 0.5) + share.y * vec3(top.r - 0.5, 0.0, top.g - 0.5) + share.z * vec3(front.r - 0.5, front.g - 0.5, 0.0)) * 2.0;
  return side.b * share.x + top.b * share.y + front.b * share.z;
}

// Bends "way" by a relief that lies along the picture's own two ways on the face.
void bendBy(vec2 lean, vec2 spot, float strength, inout vec3 way) {
  vec3 worldX = dFdx(vWorld);
  vec3 worldY = dFdy(vWorld);
  vec2 spotX = dFdx(spot);
  vec2 spotY = dFdy(spot);
  float turned = spotX.x * spotY.y - spotX.y * spotY.x;
  if (abs(turned) < 0.0000000001) { return; }
  vec3 across = (worldX * spotY.y - worldY * spotX.y) / turned;
  vec3 up = (worldY * spotX.x - worldX * spotY.x) / turned;
  way = normalize(way + strength * (normalize(across) * (lean.x - 0.5) + normalize(up) * (lean.y - 0.5)));
}

// How bright a line of light with this number is now: a slow pulse, and a stutter
// when a storm has charged it.
float pulse(float number, float along) {
  float beat = 0.8 + 0.25 * sin(along * 0.5 - uTime * 1.3 + number * 21.0);
  float tick = floor(uTime * (7.0 + mod(number * 9.0, 5.0)));
  float spark = step(0.62, fract(sin(tick * 12.9898 + number * 378.233) * 43758.5453));
  return beat + uCharge * (0.2 + spark * 1.5) + uFlash * 2.0;
}

// Whether something of the Vex stands out in the canyon.
float outsideOf(vec3 world) {
  return smoothstep(149.0, 155.0, world.z);
}

// The bright light that comes down into the ice cave from its right: how much of it
// a place gets.
const vec3 SHAFT_FROM = vec3(-18.0, 19.0, 123.0);
const vec3 SHAFT_WAY = vec3(0.675, -0.600, -0.429);
float shaftAt(vec3 world) {
  vec3 from = world - SHAFT_FROM;
  float along = dot(from, SHAFT_WAY);
  float aside = length(from - SHAFT_WAY * along);
  return exp(-pow(aside / (4.6 + 0.12 * max(0.0, along)), 2.0)) * smoothstep(-9.0, -1.0, along);
}

// The wet way through the cave: how far a place is from its middle.
float pathBy(vec3 world) {
  float z = world.z;
  float middle = mix(3.0, 0.6, smoothstep(88.0, 104.0, z));
  middle = mix(middle, -5.4, smoothstep(102.0, 118.0, z));
  middle = mix(middle, 2.0, smoothstep(120.0, 140.0, z));
  middle = mix(middle, 4.4, smoothstep(138.0, 152.0, z));
  return abs(world.x - middle + (noise(vec2(z * 0.21, 3.0)) - 0.5) * 2.4);
}

// The light at a place: what falls on something that faces "way".
vec3 lightAt(vec3 way, vec3 facing, float open, float outside) {
  float hall = hallAt(vWorld);
  float ice = iceAt(vWorld);
  float lake = max(0.0, 1.0 - hall - ice);
  float height = max(0.0, vWorld.y + 0.2);
  // Over the milk, and so much the less further onto the floor.
  float overMilk = mix(1.0, 0.30, smoothstep(-13.0, 18.0, vWorld.z) * (1.0 - smoothstep(24.0, 42.0, abs(vWorld.x + 6.0))));
  float up = 0.5 + 0.5 * way.y;
  // Darker on all that looks away to the right, as the right side of the prow does.
  float turnedAway = 1.0 - 0.72 * smoothstep(-0.1, 0.5, facing.x * (1.0 - smoothstep(-16.0, -8.0, vWorld.z)));
  vec3 light = lake * mix(vec3(0.150, 0.122, 0.086), vec3(0.090, 0.069, 0.049), up) * open * turnedAway;
  // The walls and the roof get a little of it all from everywhere.
  light += lake * vec3(0.20, 0.165, 0.115) * step(vMark.x, 0.5) * (0.55 + 0.45 * up) * (1.0 + 2.2 * smoothstep(52.0, 80.0, abs(vWorld.x)) * smoothstep(8.0, 26.0, vWorld.y));
  // The milk below shines on all that hangs over it.
  float fromBelow = (0.20 + 0.80 * smoothstep(0.35, -0.6, way.y)) * exp(-height / 11.0) * overMilk;
  light += lake * vec3(0.62, 0.70, 0.50) * fromBelow * (0.35 + 0.65 * open) * turnedAway;
  // The platform gets its light from over the lake.
  float ashore = smoothstep(-16.0, -8.0, vWorld.z) * lake;
  light += ashore * vec3(0.46, 0.43, 0.29) * max(0.0, dot(way, vec3(0.0, 0.32, -0.95))) * open;
  // The pale light on the left side of the prow and its arms.
  float key = max(0.0, dot(way, normalize(vec3(-0.70, 0.30, 0.64)))) * smoothstep(0.05, 0.45, dot(facing, normalize(vec3(-0.70, 0.30, 0.64))));
  float broken = smoothstep(0.30, 0.62, noise(vWorld.xy * 0.13 + vWorld.z * 0.09) * 0.65 + noise(vWorld.yz * 0.31) * 0.35);
  float onProw = (1.0 - ashore) * lake * (0.5 + 0.5 * broken) * mix(0.22, 1.0, step(0.5, vMark.x));
  light += onProw * key * mix(vec3(5.0, 4.35, 3.1), vec3(0.42, 0.30, 0.19), pow(smoothstep(0.0, 29.0, vWorld.y), 0.62)) * (0.4 + 0.6 * open);
  // Warm light over the platform, in soft patches.
  vec3 toWarm = vec3(-4.0, 15.0, 13.0) - vWorld;
  float warmAway = length(toWarm);
  float patchy = 0.45 + 0.55 * smoothstep(0.30, 0.72, noise(vWorld.xz * 0.055 + 7.0));
  light += (lake + 0.3 * hall) * vec3(0.80, 0.64, 0.51) * patchy * max(0.0, dot(way, toWarm / warmAway)) * (1.0 - smoothstep(10.0, 46.0, warmAway)) * (0.35 + 0.65 * open);
  // Gold from above in the hall, with shade between.
  float gold = 0.38 + 0.62 * smoothstep(0.32, 0.68, noise(vWorld.xz * 0.042 + vWorld.y * 0.02 + 3.0));
  light += hall * (mix(vec3(0.24, 0.175, 0.105), vec3(0.33, 0.25, 0.155), up) * open + vec3(3.5, 2.7, 1.65) * gold * max(0.0, dot(way, normalize(vec3(-0.34, 0.80, 0.30)))) * (0.3 + 0.7 * open));
  light += hall * vec3(0.30, 0.215, 0.12) * max(0.0, dot(way, vec3(0.0, 0.1, -1.0)));
  // Blue daylight through the ice.
  light += ice * (mix(vec3(0.045, 0.11, 0.18), vec3(0.13, 0.25, 0.36), up) * open + vec3(0.44, 0.66, 0.80) * max(0.0, dot(way, normalize(vec3(0.25, 0.75, 0.6)))) * smoothstep(0.40, 0.70, noise(vWorld.xz * 0.075 + 2.0)) * (0.3 + 0.7 * open));
  light += ice * (1.0 - outside) * vec3(1.15, 1.62, 1.75) * shaftAt(vWorld) * (0.30 + 0.70 * max(0.0, dot(way, -SHAFT_WAY)));
  // Under the open sky.
  vec3 day = mix(vec3(0.050, 0.062, 0.110), vec3(0.105, 0.130, 0.205), up) * open + vec3(0.40, 0.41, 0.56) * max(0.0, dot(way, normalize(vec3(0.42, 0.45, 0.62)))) * open;
  light = mix(light, day, outside);
  // Whoever floats close to something lights it a little, so that no side is black.
  light += vec3(0.27, 0.26, 0.22) * exp(-length(cameraPosition - vWorld) * 0.2) * (0.5 + 0.5 * open);
  return light * (1.0 + 1.3 * uFlash);
}

void main() {
  float kind = floor(vMark.x + 0.5);
  vec3 facing = normalize(vWay);
  float isBack = 0.0;
  if (!gl_FrontFacing) {
    isBack = 1.0;
    facing = -facing;
  }
  vec3 way = facing;
  vec3 colour = vec3(0.5);
  vec3 glow = vec3(0.0);
  float shine = 0.0;
  float outside = 0.0;
  float away = length(cameraPosition - vWorld);
  vec3 toEye = (cameraPosition - vWorld) / max(away, 0.001);
  float broad = noise(vWorld.xz * 0.11 + vWorld.y * 0.07) * 0.6 + noise(vWorld.xy * 0.23 + vWorld.z * 0.13) * 0.4;

  float isFrozen = step(10.5, kind);
  if (isFrozen > 0.5) { kind = 2.0; }
  if (isBack > 0.5 && kind != 5.0 && kind != 8.0 && kind != 10.0) {
    // From within: close stone or dark metal, and nothing further off.
    vec3 bent = way;
    float light = readSides(vWorld, facing, 6.0, 0.7, bent);
    vec3 own = ink(92.0, 72.0, 54.0);
    vec3 deepIn = ink(40.0, 31.0, 24.0);
    if (kind < 1.5 || kind > 8.5) {
      own = mix(ink(98.0, 80.0, 64.0), ink(104.0, 138.0, 158.0), clamp(vMark.z + vMark.y, 0.0, 1.0));
      deepIn = mix(ink(44.0, 36.0, 30.0), ink(44.0, 66.0, 82.0), clamp(vMark.z + vMark.y, 0.0, 1.0));
    }
    vec3 inner = own * (0.35 + light) * (0.72 + 0.3 * dot(normalize(bent), vec3(0.3, 0.8, 0.2)));
    inner = mix(inner, deepIn, 1.0 - exp(-away * 0.07));
    // Further off it is only the hidden side of an edge, and in the haze like the rest.
    gl_FragColor = vec4(mix(inner, throughAir(deepIn * 0.5, vWorld), smoothstep(10.0, 24.0, away)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  if (kind < 1.5 || (kind > 8.5 && kind < 9.5)) {
    outside = vMark.y;
    // The pictures are laid on from the sides the face itself has, or they would be
    // drawn out into streaks on undercut rock.
    vec3 plain = cross(dFdx(vWorld), dFdy(vWorld));
    float plainLong = length(plain);
    vec3 sides = facing;
    if (plainLong > 0.0000001) {
      plain *= sign(dot(plain, facing) + 0.0001) / plainLong;
      sides = normalize(mix(facing, plain, 0.6));
    }
    // Ice breaks into smooth faces with clear edges; rock is rough all over.
    float isSmooth = max(step(0.5, kind) * step(kind, 1.5), outside) * max(iceAt(vWorld), outside);
    sides = normalize(mix(sides, facing, isSmooth * 0.7));
    way = normalize(mix(facing, sides, isSmooth));
    float light = readSides(vWorld, sides, 5.7, mix(1.25, 0.26, isSmooth), way);
    #ifndef LOW
    float bigger = readSides(vWorld + 31.0, sides, 24.0, mix(1.3, 0.22, isSmooth), way);
    light = light * 0.52 + bigger * 0.54;
    #endif
    light = mix(light, 0.5 + (light - 0.5) * 0.45, isSmooth);
    float icy = vMark.z * (0.72 + 0.28 * max(outside, iceAt(vWorld)));
    if (kind > 0.5 && kind < 1.5) { icy = 1.0; }
    // Rock: dark and brown, paler on its edges.
    vec3 stone = mix(ink(60.0, 49.0, 41.0), ink(108.0, 90.0, 73.0), smoothstep(0.30, 0.72, broad)) * (0.40 + 1.15 * light);
    stone = mix(stone, stone.ggg * vec3(0.92, 1.02, 1.16), 0.55 * max(outside, iceAt(vWorld)));
    // Ice: blue where it is clear, white where it is frosted, with dark dirt in it.
    float frost = smoothstep(0.34, 0.74, light + 0.35 * facing.y + (broad - 0.5) * 0.5);
    vec3 frozen = mix(ink(66.0, 96.0, 126.0), ink(158.0, 176.0, 192.0), frost);
    frozen = mix(frozen, ink(40.0, 62.0, 90.0), smoothstep(0.46, 0.22, light) * 0.8);
    // Clear blue in the cave, violet out in the canyon, with pale lines that run down
    // its columns as the water froze.
    float sideways = smoothstep(0.3, 0.7, abs(facing.x) / (abs(facing.x) + abs(facing.z) + 0.001));
    vec2 runs = vec2(vWorld.x + vWorld.y * 0.05, vWorld.z - vWorld.y * 0.05);
    vec2 broadRuns = vec2(noise(vec2(runs.x * 0.55, vWorld.y * 0.05 + 3.0)), noise(vec2(runs.y * 0.55, vWorld.y * 0.05 + 7.0)));
    vec2 fineRuns = vec2(noise(vec2(runs.x * 2.1, vWorld.y * 0.09)), noise(vec2(runs.y * 2.1, vWorld.y * 0.09 + 5.0)));
    float flute = mix(broadRuns.x, broadRuns.y, sideways) * 0.55 + mix(fineRuns.x, fineRuns.y, sideways) * 0.45;
    float isUpright = isSmooth * (1.0 - smoothstep(0.35, 0.75, abs(sides.y)));
    vec3 deepIce = mix(ink(44.0, 76.0, 94.0), ink(88.0, 94.0, 138.0), outside);
    vec3 paleIce = mix(ink(140.0, 176.0, 186.0), ink(166.0, 180.0, 224.0), outside);
    vec3 clearIce = mix(deepIce, paleIce, smoothstep(0.30, 0.74, flute * 0.75 + light * 0.3 + 0.12 * facing.y));
    clearIce += ink(190.0, 214.0, 240.0) * 0.5 * smoothstep(0.66, 0.80, flute) * isUpright;
    frozen = mix(frozen, clearIce, isSmooth * mix(0.45, 1.0, isUpright));
    float band = noise(vec2(vWorld.y * 0.9 + broad * 4.0, dot(vWorld.xz, vec2(0.05, 0.07))));
    frozen *= mix(0.82 + 0.34 * band, 1.0, isSmooth);
    // Inside, the haze and the milk have made it pale and a little green.
    float within = (1.0 - iceAt(vWorld)) * (1.0 - outside);
    frozen = mix(frozen, vec3(dot(frozen, vec3(0.33))) * vec3(1.02, 1.05, 0.92), 0.55 * within);
    frozen *= 1.0 - 0.58 * within;
    float cover = smoothstep(0.38 - 0.16 * within, 0.62 + 0.2 * within, icy * 1.1 - 0.06 + (noise(vWorld.xz * 0.33 + vWorld.y * 0.24) - 0.5) * 0.7 + (light - 0.5) * 0.5);
    if (icy > 0.99) { cover = 1.0; }
    colour = mix(stone, frozen, cover);
    if (kind > 8.5) {
      // Rubble and dirty frost underfoot.
      float grit = noise(vWorld.xz * 3.1) * 0.5 + noise(vWorld.xz * 9.0) * 0.5;
      colour = mix(colour, ink(92.0, 82.0, 70.0) * (0.5 + grit), (1.0 - icy) * 0.6);
    }
    float snow = smoothstep(0.55, 0.86, facing.y + (light - 0.5) * 0.5 + (broad - 0.5) * 0.3) * max(outside, vMark.w * step(0.5, kind));
    colour = mix(colour, mix(ink(186.0, 200.0, 212.0), ink(140.0, 172.0, 182.0), isSmooth * (1.0 - outside)) * (0.70 + 0.4 * light), snow * 0.8);
    // Where the snow is blown off the floor of the cave the ice is dark and wet.
    float bare = iceAt(vWorld) * step(0.5, kind) * step(kind, 1.5) * (1.0 - outside) * smoothstep(0.72, 0.9, facing.y) * smoothstep(4.4, 3.2, pathBy(vWorld) + (light - 0.5) * 2.0);
    float crackle = abs(noise(vWorld.xz * 0.34 + 2.0) - 0.5);
    vec3 wetIce = mix(ink(8.0, 44.0, 50.0), ink(26.0, 82.0, 88.0), smoothstep(0.35, 0.7, noise(vWorld.xz * 0.5))) * (0.55 + 0.45 * smoothstep(0.0, 0.02, crackle));
    colour = mix(colour, wetIce, bare * 0.95);
    // Water stands on it in small ripples that catch the light.
    vec3 rippled = normalize(vec3((noise(vWorld.xz * 8.3) - 0.5) + 0.7 * (noise(vWorld.xz * 2.1) - 0.5), 4.2, (noise(vWorld.zx * 9.1 + 5.0) - 0.5) + 0.7 * (noise(vWorld.zx * 2.3) - 0.5)));
    way = normalize(mix(way, rippled, bare));
    float spark = pow(max(0.0, dot(way, normalize(toEye - SHAFT_WAY))), 220.0) * (0.3 + shaftAt(vWorld)) + 0.25 * pow(max(0.0, dot(way, normalize(toEye + vec3(-0.2, 0.55, 0.9)))), 160.0);
    // Light goes a little way into it.
    glow = ink(96.0, 146.0, 200.0) * cover * vMark.z * step(0.5, kind) * step(kind, 1.5) * (0.05 + 0.25 * pow(max(1.0 - abs(dot(facing, toEye)), 0.0), 2.0)) * mix(0.35, 1.0, max(iceAt(vWorld) * (1.0 - 0.55 * outside), 0.4 * outside));
    glow *= 1.0 - 0.85 * bare;
    glow += vec3(0.62, 0.92, 0.98) * bare * spark * 2.2;
    shine = cover * mix(0.55, 0.16, within) + bare * 0.55;
    float wet = smoothstep(1.6, 0.0, vWorld.y + (light - 0.5) * 1.6) * (1.0 - outside) * (1.0 - iceAt(vWorld));
    colour = mix(colour, vec3(0.50, 0.54, 0.44), wet * 0.45);
  } else if (kind < 2.5) {
    // Vex plates. A piece's own colour also says which part of the picture it shows.
    float size = 3.0 + 27.0 * vMark.y;
    vec2 spot = vPlace / size + vTint.rg * 7.3;
    vec3 skin = texture2D(plateMap, spot).rgb;
    #ifndef LOW
    vec3 finer = texture2D(plateMap, spot * 3.7 + 0.21).rgb;
    float closeBy = 1.0 - smoothstep(size * 2.0, size * 5.5, away);
    skin = mix(skin, skin + (finer - 0.5) * 0.5, closeBy);
    #endif
    bendBy(skin.rg, vPlace, 2.3, way);
    float stain = noise(vPlace * 0.31 + vTint.gb * 9.0) * 0.5 + noise(vPlace * 1.3 + 4.0) * 0.3 + noise(vPlace * 5.1) * 0.2;
    // Brown bronze, with worn yellow metal on what stands out.
    vec3 metal = mix(ink(100.0, 77.0, 62.0), ink(134.0, 107.0, 87.0), smoothstep(0.26, 0.76, stain));
    metal = mix(metal, ink(196.0, 166.0, 130.0), smoothstep(0.55, 0.92, skin.b) * (0.3 + 0.5 * vMark.z));
    metal = mix(metal, ink(172.0, 132.0, 88.0), 0.5 * vMark.z);
    colour = metal * (0.40 + 0.86 * skin.b);
    // Streaks of dirt that have run down.
    float run = noise(vec2(vPlace.x * 1.3, vPlace.y * 0.33) + 13.0);
    colour *= 0.88 + 0.17 * smoothstep(0.25, 0.65, run);
    // The milk leaves a pale crust on what stands in it.
    float crust = smoothstep(1.7, 0.1, vWorld.y + (noise(vPlace * vec2(1.5, 0.7) + 3.0) - 0.5) * 2.6 + (skin.b - 0.5)) * smoothstep(-7.0, -11.0, vWorld.z);
    colour = mix(colour, vec3(0.50, 0.56, 0.42) * (0.6 + 0.6 * skin.b), crust * 0.75);
    shine = 0.30 + 0.5 * vMark.z;
    vec3 lines = texture2D(circuitMap, vPlace / 6.0 + vTint.br * 5.0).rgb;
    float number = floor(vTint.g * 40.0) * 0.13;
    float lit = lines.r * step(1.0 - vMark.w, noise(vPlace * 0.42 + vTint.rg * 17.0) * 0.9 + 0.1) * step(0.02, vMark.w);
    glow = vec3(1.25, 1.3, 1.15) * lit * pulse(number, vPlace.x + vPlace.y);
    glow += vec3(0.35, 1.5, 1.35) * lines.g * step(0.60, noise(vPlace * 0.31 + vTint.rb * 11.0)) * (0.9 + 0.5 * sin(uTime * 1.7 + vWorld.x * 3.0 + vWorld.y * 5.0));
  } else if (kind < 3.5) {
    // The floor, read off the ground itself so that plates side by side go on.
    vec2 spot = vPlace / 9.5 + vTint.rg * 0.7;
    vec3 skin = texture2D(floorMap, spot).rgb;
    #ifndef LOW
    vec3 finer = texture2D(floorMap, spot * 3.3 + 0.4).rgb;
    skin = mix(skin, skin + (finer - 0.5) * 0.55, 1.0 - smoothstep(9.0, 34.0, away));
    #endif
    bendBy(skin.rg, vPlace, 1.0, way);
    float worn = noise(vWorld.xz * 0.45) * 0.5 + noise(vWorld.xz * 1.7 + 5.0) * 0.3 + noise(vWorld.xz * 6.1) * 0.2;
    colour = mix(ink(74.0, 57.0, 47.0), ink(112.0, 86.0, 67.0), smoothstep(0.32, 0.66, worn));
    colour = mix(colour, ink(146.0, 115.0, 86.0), smoothstep(0.62, 0.95, worn + 0.2 * vMark.y));
    float dust = noise(vWorld.xz * 0.21 + 31.0);
    colour = mix(colour, ink(132.0, 114.0, 90.0), 0.45 * smoothstep(0.45, 0.8, dust));
    colour *= 0.22 + 1.28 * skin.b;
    shine = 0.55;
    float lit = texture2D(circuitMap, vPlace / 6.0 + vTint.br * 3.0).r * step(1.0 - vMark.w, noise(vWorld.xz * 0.19 + 9.0)) * step(0.02, vMark.w);
    glow = vec3(0.50, 0.55, 0.47) * lit * pulse(floor(dust * 9.0) * 0.17, vPlace.x);
  } else if (kind < 4.5) {
    // Smooth bronze plates that sweep up from the floor, with blots and scratches.
    float blot = noise(vPlace * 0.42 + vWorld.z * 0.02) * 0.45 + noise(vPlace * 1.7 + 9.0) * 0.3 + noise(vPlace * 6.3) * 0.25;
    float scratch = noise(vec2(vPlace.x * 0.9, vPlace.y * 14.0)) * noise(vPlace * vec2(17.0, 1.1) + 3.0);
    colour = mix(ink(80.0, 58.0, 46.0), ink(126.0, 92.0, 67.0), smoothstep(0.30, 0.68, blot));
    colour = mix(colour, ink(178.0, 138.0, 92.0), smoothstep(0.60, 0.84, blot) * 0.5);
    colour *= 0.86 + 0.5 * scratch;
    colour *= 1.0 - 0.35 * vMark.y * smoothstep(0.42, 0.7, noise(vPlace * vec2(0.9, 0.6) + 11.0));
    float joint = smoothstep(0.492, 0.498, abs(fract(vPlace.x / 4.6 + 0.5) - 0.5));
    colour *= 1.0 - 0.7 * joint;
    way = normalize(way + 0.16 * vec3(noise(vWorld.xz * 2.3) - 0.5, 0.0, noise(vWorld.zx * 2.1 + 9.0) - 0.5));
    shine = 0.95;
  } else if (kind < 5.5) {
    colour = vec3(0.0);
    glow = vTint.rgb * vMark.y * 8.0 * (0.85 + 0.15 * sin(uTime * 1.4 + vWorld.x + vWorld.z)) * (1.0 + 0.6 * uCharge + uFlash);
  } else if (kind < 6.5) {
    // Dark pipes, with rings round them.
    float worn = noise(vPlace * vec2(1.3, 0.5)) * 0.6 + noise(vPlace * 4.1) * 0.4;
    colour = mix(ink(52.0, 41.0, 34.0), ink(80.0, 61.0, 47.0), smoothstep(0.45, 0.95, worn + 0.4 * vMark.y - 0.1));
    float ring = smoothstep(0.44, 0.48, abs(fract(vPlace.y * 0.28) - 0.5));
    colour *= (0.75 + 0.45 * worn) * (1.0 - 0.6 * ring * vMark.z);
    shine = 0.7;
  } else if (kind < 7.5) {
    // Under the prow's slabs: dark, and white light in its gaps.
    float where = noise(vPlace * 0.17 + 5.0) * 0.6 + noise(vPlace * vec2(0.5, 0.09)) * 0.4;
    float upright = step(0.80, noise(vec2(floor(vPlace.x * 3.1) * 1.7, floor(vPlace.y * 0.16)))) * step(0.3, fract(vPlace.x * 3.1));
    float pattern = max(texture2D(circuitMap, vPlace / 8.0).r, upright);
    float lit = smoothstep(1.0 - vMark.y, 1.06 - vMark.y, where) * (0.015 + 0.985 * pattern);
    colour = ink(84.0, 63.0, 50.0) * (0.35 + 0.95 * texture2D(plateMap, vPlace / 9.0).b);
    glow = mix(vec3(0.004, 0.004, 0.003), vec3(3.0, 2.95, 2.55), lit) * mix(1.0, pulse(floor(where * 7.0) * 0.19, vPlace.y), lit);
  } else if (kind < 8.5) {
    // A torn dish of thin plates.
    vec2 rib = abs(fract(vPlace * vec2(6.0, 4.0)) - 0.5);
    float edge = min(min(vPlace.x, 1.0 - vPlace.x), min(vPlace.y, 1.0 - vPlace.y));
    if (edge < 0.10 * noise(vPlace * 13.0) * vMark.y + 0.02 * noise(vPlace * 51.0)) { discard; }
    if (noise(vPlace * vec2(9.0, 7.0) + 3.0) > 0.86) { discard; }
    colour = mix(ink(70.0, 58.0, 45.0), ink(128.0, 102.0, 72.0), noise(vPlace * 11.0)) * (1.0 - 0.5 * smoothstep(0.44, 0.48, max(rib.x, rib.y)));
    shine = 0.3;
  } else {
    // A hanging line of light.
    colour = vec3(0.0);
    float power = pulse(vMark.z * 3.0, vPlace.y * 1.6);
    glow = vec3(2.1, 2.15, 1.95) * vMark.y * power;
  }

  // From close by the metal shows its grain, its pits and fine scratches.
  float nearBy = step(1.5, kind) * step(kind, 4.5) * (1.0 - smoothstep(3.0, 11.0, away));
  if (nearBy > 0.0) {
    float grain = noise(vPlace * 19.0) * 0.5 + noise(vPlace * 53.0 + 7.0) * 0.5;
    float pits = smoothstep(0.70, 0.86, noise(vPlace * 7.3 + 21.0));
    float fine = smoothstep(0.80, 0.94, noise(vec2(vPlace.x * 2.1 + vPlace.y * 0.7, vPlace.y * 46.0 + vPlace.x * 9.0)));
    colour *= 1.0 + nearBy * ((grain - 0.5) * 0.62 - 0.34 * pits + 0.42 * fine);
  }
  colour *= vTint.rgb;
  way = normalize(way);
  float open = vTint.a;
  if (kind > 1.5 && kind < 7.5) { outside = max(isFrozen, outsideOf(vWorld)); }
  vec3 light = lightAt(way, facing, open, outside);
  vec3 shown = colour * light + glow;
  if (shine > 0.0) {
    // The milk's glow lies on worn metal, the more so the flatter one looks at it.
    vec3 bounced = reflect(-toEye, way);
    vec3 mirrored = mix(hazeAt(vWorld + bounced * 26.0), vec3(0.20, 0.27, 0.36), outside) * open;
    float grazing = 0.05 + 0.95 * pow(max(1.0 - max(0.0, dot(way, toEye)), 0.0), 4.0);
    shown += mirrored * grazing * shine * mix(vec3(1.0), colour * 5.0 + 0.25, 0.6);
    vec3 lampWay = normalize(mix(vec3(-0.25, 0.75, 0.60), vec3(-0.34, 0.80, 0.30), hallAt(vWorld)));
    float gleam = pow(max(0.0, dot(way, normalize(toEye + lampWay))), 24.0);
    shown += colour * gleam * shine * 1.9 * open * (1.0 - outside) * (1.0 - 0.7 * iceAt(vWorld));
  }
  shown = throughAir(shown, vWorld);
  gl_FragColor = vec4(shown, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// What everything here shares: the air, the time and how a storm has charged it.
export function makeAir(THREE) {
  return {
    uTime: { value: 0 },
    uCharge: { value: 0 },
    uFlash: { value: 0 },
    uCloudy: { value: 0 },
    uAir: { value: 1 },
    uCameraOut: { value: 0 },
    uOutsideAir: { value: new THREE.Color("#6d7590") },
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
      plateMap: { value: surfaces[0] },
      floorMap: { value: surfaces[1] },
      rockMap: { value: surfaces[2] },
      circuitMap: { value: surfaces[3] },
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
