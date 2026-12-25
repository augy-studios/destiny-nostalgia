// The room round the machine of The Vault: the marble floor with its ring of gold rope, the
// white petal shields with their long stalks, the steps up to the sun disc, the walls the
// black growth creeps over, the boulders on one side and the gnarled trees on another, and
// the three doorways. Places and sizes are measured from pictures of the real room, in metres.

import { LIGHT_CODE } from "./the-vault-scene-light.js";
import { makeSparks, PLATE_DEGREES, SHAPE_DETAILS } from "./the-vault-scene-machine.js";
import { seededRandom } from "./the-vault-scene-paint.js";
import { add, around, bend, createShaper } from "./the-vault-scene-shapes.js";

const PALE_STONE = { colour: [0.60, 0.565, 0.455], kind: 0 };
const WALL_STONE = { colour: [0.185, 0.178, 0.142], kind: 0 };
const GREY_STONE = { colour: [0.27, 0.26, 0.205], kind: 0 };
const SHIELD_STONE = { colour: [0.93, 0.90, 0.80], kind: 0 };
const DARK_TRIM = { colour: [0.09, 0.085, 0.065], kind: 1 };
const GOLD_TRIM = { colour: [0.42, 0.34, 0.17], kind: 1 };
const BANNER = { colour: [0.36, 0.29, 0.13], kind: 4 };
const ROCK = { colour: [0.35, 0.325, 0.255], kind: 2 };
const BARK = { colour: [0.075, 0.07, 0.055], kind: 3 };
const EARTH = { colour: [0.05, 0.055, 0.03], kind: 5 };
const NIGHT = { colour: [0.006, 0.006, 0.006], kind: 5 };

// Every shield: where it stands. They face the machine.
const SHIELDS = [[-12, -14.3], [-9.3, -14.6], [-6.6, -14.5], [-3.9, -14.0], [-1.2, -13.4], [1.4, -12.5], [4.0, -11.6], [6.4, -10.4]];
// How far out the doorways are, and how big.
export const DOOR_RADIUS = 16.5;
// How far out the plates are.
export const PLATE_RADIUS = 8.8;
export const DOOR_WIDTH = 7;
export const DOOR_HEIGHT = 6;

// Smooth noise in space, from -1 to 1, for bending rocks and trunks out of shape.
function makeSpaceNoise(seed) {
  const random = seededRandom(seed);
  const values = Float32Array.from({ length: 4096 }, () => { return random() * 2 - 1; });
  const at = (x, y, z) => { return values[((x & 15) * 256 + (y & 15) * 16 + (z & 15)) & 4095]; };
  const ease = (share) => { return share * share * (3 - 2 * share); };
  const between = (first, second, share) => { return first + (second - first) * share; };
  return (x, y, z) => {
    const [left, low, near] = [Math.floor(x), Math.floor(y), Math.floor(z)];
    const [across, up, deep] = [ease(x - left), ease(y - low), ease(z - near)];
    const row = (height, depth) => { return between(at(left, low + height, near + depth), at(left + 1, low + height, near + depth), across); };
    return between(between(row(0, 0), row(1, 0), up), between(row(0, 1), row(1, 1), up), deep);
  };
}

/* ---- The floor ---- */

function makeFloor(THREE, light) {
  const geometry = new THREE.CircleGeometry(31, 96);
  geometry.rotateX(-Math.PI / 2);
  const material = light.makeMaterial({
    vertexShader: `
      varying vec3 vPlace;
      void main() {
        vPlace = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vPlace;
      ${LIGHT_CODE}
      // Marble with bands that flow round each other: x is the band, y a thin vein.
      vec3 flowing(vec2 spot, float size, float bands) {
        // Blurred noise bends the bands; the sharper noise only frays their edges.
        vec3 broad = texture2D(uNoise, spot * 0.030 * size, 3.5).rgb;
        vec3 close = texture2D(uNoise, spot * 0.11 * size + broad.rg * 0.5, 1.2).rgb;
        float level = (broad.r + broad.g * 0.35) * bands + close.r * 0.9;
        float band = fract(level);
        band = smoothstep(0.0, 0.62, band) * (1.0 - smoothstep(0.90, 1.0, band));
        band = band * (0.55 + 0.45 * fract(floor(level) * 0.618));
        float vein = 1.0 - smoothstep(0.0, 0.07, abs(fract(level * 3.0) - 0.5));
        return vec3(band, vein, close.r);
      }
      float line(float value, float wide) {
        float soft = fwidth(value) + 0.004;
        return 1.0 - smoothstep(wide - soft * 0.5, wide + soft, abs(value));
      }
      void main() {
        vec2 spot = vPlace.xz;
        float radius = length(spot);
        float angle = atan(spot.x, spot.y);
        vec3 grit = texture2D(uNoise, spot * 0.55).rgb;
        vec3 stain = texture2D(uNoise, spot * 0.09 + 0.4).rgb;
        vec3 colour;
        float gloss = 0.72;
        float height = grit.b * 0.0012;
        float gold = 0.0;
        if (radius < 9.5) {
          vec3 flow = flowing(spot, 0.95, 8.5);
          // Pale as milk, with broad clouds of green and thin white lines along their edges.
          colour = mix(vec3(0.115, 0.185, 0.150), vec3(0.52, 0.55, 0.48), smoothstep(0.05, 0.85, flow.x * 0.66 + flow.z * 0.5 - 0.06));
          colour = mix(colour, vec3(0.78, 0.80, 0.72), flow.y * 0.45);
          colour = mix(colour, vec3(0.34, 0.31, 0.21), smoothstep(0.62, 0.9, stain.g) * 0.5);
          // The inlay: six petals round the machine, each a thin line of gold in a dark groove.
          float slice = 1.0471976;
          float turned = mod(angle + slice * 0.5, slice) - slice * 0.5;
          vec2 petal = vec2(sin(turned), cos(turned)) * radius - vec2(0.0, 6.75);
          float edge = length(petal * vec2(1.0, 0.86)) - 2.35;
          gold = max(line(edge, 0.02) * 0.4, line(radius - 9.42, 0.05));
          float groove = max(line(edge, 0.035), line(length(petal) - 1.35, 0.012));
          colour *= 1.0 - groove * 0.25;
        } else if (radius < 11.3) {
          vec3 flow = flowing(spot + 31.0, 1.5, 11.0);
          colour = mix(vec3(0.065, 0.090, 0.130), vec3(0.235, 0.285, 0.33), flow.z);
          // White cloudy veins, thick and thin.
          float cloud = 1.0 - smoothstep(0.0, 0.05, abs(stain.g - 0.5 + (flow.z - 0.5) * 0.4));
          colour = mix(colour, vec3(0.50, 0.55, 0.57), cloud * 0.55 + smoothstep(0.62, 0.82, flow.z) * 0.3);
          colour = mix(colour, vec3(0.13, 0.20, 0.15), smoothstep(0.45, 0.8, stain.r) * 0.75);
          gold = line(radius - 11.27, 0.045);
        } else if (radius < 13.35) {
          // Ropes of gold that wind over and under each other.
          float rise = 0.0;
          float best = 0.0;
          float nearest = 9.0;
          for (int index = 0; index < 17; index++) {
            float number = float(index);
            float home = 11.42 + number * 0.112;
            float sway = 0.10 * sin(angle * (3.0 + mod(number * 5.0, 7.0)) + number * 2.3) + 0.03 * sin(angle * (11.0 + mod(number * 3.0, 5.0)) + number);
            float beside = (radius - home - sway) / (0.026 + 0.012 * sin(number * 4.0));
            nearest = min(nearest, abs(beside));
            float round = max(1.0 - beside * beside, 0.0);
            float over = sqrt(round) * (0.75 + 0.25 * sin(angle * 9.0 + number * 1.7));
            if (over > best) {
              best = over;
              rise = over;
            }
          }
          float twist = 0.72 + 0.4 * grit.g;
          vec3 under = mix(vec3(0.10, 0.09, 0.065) * (0.5 + stain.g), vec3(0.42, 0.385, 0.29) * (0.6 + 0.5 * grit.r), smoothstep(12.1, 13.1, radius + (stain.r - 0.5) * 1.5));
          under *= 1.0 - 0.45 * smoothstep(2.6, 1.0, nearest);
          colour = mix(under, vec3(0.42, 0.36, 0.23) * twist, smoothstep(0.02, 0.5, rise));
          colour *= 0.80 + 0.35 * grit.g;
          height += rise * 0.035;
          gloss = 0.4;
        } else {
          colour = vec3(0.53, 0.50, 0.40) * (0.74 + 0.38 * grit.r);
          // Long slabs, cut in rings, chipped along their joints.
          float ring = abs(fract((radius - 13.35) / 3.1) - 0.5) * 3.1;
          float piece = abs(fract(angle * 3.82 + floor((radius - 13.35) / 3.1) * 0.37) - 0.5) * radius / 3.82;
          float joint = max(1.0 - smoothstep(0.01, 0.03 + grit.g * 0.03, 1.55 - ring), 1.0 - smoothstep(0.01, 0.03, 0.5 * radius / 3.82 - piece));
          colour *= 1.0 - joint * 0.6;
          float dirt = smoothstep(0.46, 0.8, stain.r * 0.65 + grit.g * 0.4 + smoothstep(17.0, 27.0, radius) * 0.22);
          colour = mix(colour, vec3(0.16, 0.145, 0.095), dirt * 0.8);
          gold = line(radius - 13.4, 0.04) * 0.8;
          gloss = 0.36 - dirt * 0.25;
          height += grit.g * 0.012 - joint * 0.012;
          // Grass and moss creep in from the trees.
          vec2 wood = spot - vec2(-17.0, -8.5);
          float moss = smoothstep(9.0, 4.0, length(wood) + stain.g * 4.0);
          colour = mix(colour, vec3(0.05, 0.065, 0.025) * (0.5 + grit.g), moss);
          gloss *= 1.0 - moss * 0.8;
        }
        // Everywhere: scuffs, dust and hairline scratches.
        float scratch = smoothstep(0.70, 0.78, texture2D(uNoise, vec2(spot.x * 0.9 + spot.y * 0.2, spot.y * 0.05)).b);
        colour *= 0.86 + 0.2 * grit.g;
        colour = mix(colour, colour * 0.6, smoothstep(0.62, 0.86, stain.b) * 0.7);
        gloss *= 1.0 - scratch * 0.3 - smoothstep(0.4, 0.8, stain.g) * 0.35;
        colour = mix(colour, vec3(0.42, 0.34, 0.17) * (0.5 + 0.6 * grit.r), gold * (0.35 + 0.5 * stain.r));
        // The dark where things stand on the floor.
        float shade = mix(0.35, 1.0, smoothstep(3.85, 5.2, radius));
        vec3 front = vec3(0.0, 1.0, 0.0);
        vec2 slope = vec2(dFdx(height), dFdy(height));
        vec2 stepX = dFdx(spot);
        vec2 stepY = dFdy(spot);
        float area = stepX.x * stepY.y - stepX.y * stepY.x;
        if (abs(area) > 0.0000001) {
          vec2 lean = vec2(slope.x * stepY.y - slope.y * stepX.y, slope.y * stepX.x - slope.x * stepY.x) / area;
          front = normalize(vec3(-clamp(lean, -1.4, 1.4) / (1.0 + distance(vPlace, cameraPosition) * 0.09), 1.0).xzy);
        }
        vec3 result = lit(colour, vPlace, front, gloss, gold * 0.6, shade);
        gl_FragColor = vec4(hazed(result, vPlace), 1.0);
      }
    `,
  });
  return new THREE.Mesh(geometry, material);
}

/* ---- The shields, the steps and the sun disc ---- */

function buildShield(shaper, x, z, seed) {
  const random = seededRandom(seed);
  const facing = Math.atan2(-x, -z) + (random() - 0.5) * 0.16;
  const [frontX, frontZ] = [Math.sin(facing), Math.cos(facing)];
  const place = (across, height, forward) => { return [x + frontZ * across + frontX * forward, height, z - frontX * across + frontZ * forward]; };
  const outline = [[0.24, 0.42], [0.6, 0.64], [1.0, 0.86], [1.45, 1.06], [1.9, 1.2], [2.25, 1.28], [2.5, 1.3]];
  const columns = Array.from({ length: 13 }, (unused, index) => { return index / 6 - 1; });
  const surface = (forward) => {
    return outline.map(([height, half], row) => {
      return columns.map((across) => {
        const crown = (row / (outline.length - 1)) ** 3 * 0.3 * (1 - across * across);
        return place(across * half, height + crown, forward - 0.3 * across * across * half + 0.12 * (height / 2.5) ** 2);
      });
    });
  };
  const front = surface(0.09);
  const back = surface(-0.07);
  shaper.grid(front, SHIELD_STONE);
  shaper.grid(back, GREY_STONE, { isTurned: true });
  // The rim that closes front and back.
  const rim = (rows) => {
    return [...rows.map((row) => { return row[0]; }), ...rows[rows.length - 1].slice(1, -1), ...rows.slice().reverse().map((row) => { return row[row.length - 1]; })];
  };
  shaper.grid([rim(front), rim(back)], SHIELD_STONE, { isTurned: true });
  // Two thin lines that open like a tulip on the front.
  for (const side of [-1, 1]) {
    const inlay = bend(shaper.THREE, [[0.03, 0.42], [0.24, 1.0], [0.62, 1.62], [0.95, 2.0], [1.22, 2.24]].map(([across, height]) => {
      return place(across * side, height, 0.1 - 0.3 * across * across + 0.12 * (height / 2.5) ** 2);
    }), 14);
    shaper.tube(inlay, 0.012, DARK_TRIM, { sides: 4 });
    // The open lattice that props it up from behind.
    const prop = [];
    for (let rung = 0; rung < 6; rung += 1) {
      const height = 0.3 + rung * 0.3;
      const half = 0.5 + 0.72 * (rung / 6) ** 0.7;
      prop.push(place(side * half, height, -0.12), place(side * half * 0.92, height + 0.17, -0.46 + rung * 0.05));
    }
    shaper.tube(prop, 0.016, DARK_TRIM, { sides: 4 });
    shaper.tube([place(side * 0.5, 0.12, -0.56), place(side * 0.95, 1.3, -0.38), place(side * 1.22, 2.2, -0.2)], 0.035, DARK_TRIM, { sides: 5 });
  }
  // The scalloped foot, like half a shell.
  const foot = Array.from({ length: 6 }, (unused, row) => {
    const share = row / 5;
    return Array.from({ length: 45 }, (nothing, column) => {
      const angle = (column / 44) * Math.PI;
      const flute = 1 + 0.018 * Math.cos(column * Math.PI * 0.5) * (1 - share);
      return place(-Math.cos(angle) * 0.98 * Math.cos(share * 1.4) * flute, Math.sin(share * 1.5) * 0.3, -0.25 + Math.sin(angle) * 0.62 * Math.cos(share * 1.4) * flute);
    });
  });
  shaper.grid(foot, GREY_STONE);
  shaper.box(place(0, 0, -0.42), [1.7, 0.24, 0.5], GREY_STONE, (facing * 180) / Math.PI);
  // The stalk: up from behind the shield, out over the room's edge and up again.
  const tall = 9.5 + random() * 3.4;
  const way = random() * 0.8 - 0.4;
  const stalk = bend(shaper.THREE, [place(0, 1.4, -0.2), place(0, 2.75, -0.16), place(0.1 * way, 3.3, -0.55), place(way * 0.5, 4.9, -2.3), place(way, 7.2, -3.4), place(way * 1.2, tall, -3.7)], 26);
  shaper.tube(stalk, (share) => { return 0.085 - share * 0.03; }, { colour: [0.42, 0.385, 0.27], kind: 0 }, { sides: 6 });
}

function buildSteps(shaper) {
  const degrees = 14;
  const angle = (degrees * Math.PI) / 180;
  const random = seededRandom(61);
  const [backX, backZ] = [-Math.sin(angle), -Math.cos(angle)];
  for (let step = 0; step < 16; step += 1) {
    const deep = step * 0.44;
    // Broken off in steps of its own at one side.
    const cut = 0.5 * Math.floor(step / 3) * 0.5 + random() * 0.35;
    const wide = 10.4 - cut;
    const middle = [3.1 - cut * 0.5 * Math.cos(angle) + backX * (deep + 0.7), step * 0.15, -16.4 + cut * 0.5 * Math.sin(angle) + backZ * (deep + 0.7)];
    shaper.box(middle, [wide, 0.15, 1.4 + random() * 0.02], PALE_STONE, degrees);
    if (step % 2 === 0) {
      const edge = [middle[0] + (Math.cos(angle) * wide) / 2, step * 0.15, middle[2] - (Math.sin(angle) * wide) / 2];
      shaper.box(add(edge, [random() * 0.3, 0, random() * 0.3]), [0.4 + random() * 0.4, 0.12 + random() * 0.2, 0.4 + random() * 0.4], PALE_STONE, random() * 90);
    }
  }
  shaper.box([0, 0, -26.8], [17, 2.4, 6], PALE_STONE, 0);
  shaper.box([-6.2, 0, -19.6], [5.6, 1.5, 5], GREY_STONE, 8);
}

// The disc on the wall over the steps: rings of plates like the face of a dial.
function makeSunDisc(THREE, light, shaper) {
  const middle = [0, 8.6, -28];
  shaper.band([0, 8.6, -28.05], [0, 0, 1], 5.55, { wide: 0.3, deep: 0.5, steps: 90 }, GREY_STONE);
  // The boss, with a ring of teeth.
  const boss = Array.from({ length: 9 }, (unused, row) => {
    const angle = (row / 8) * Math.PI * 0.5;
    return Array.from({ length: 40 }, (nothing, column) => {
      const turn = (column / 40) * Math.PI * 2;
      return [Math.sin(turn) * -(Math.cos(angle) + 0.002) * 1.35, middle[1] + Math.cos(turn) * Math.cos(angle) * 1.35, middle[2] + 0.12 + Math.sin(angle) * 0.62];
    });
  });
  shaper.grid(boss, { colour: [0.05, 0.047, 0.035], kind: 1 }, { isRound: true });
  shaper.band([0, middle[1], middle[2] + 0.12], [0, 0, 1], 1.42, { wide: 0.12, deep: 0.3, steps: 60 }, GREY_STONE);
  for (let tooth = 0; tooth < 44; tooth += 1) {
    const angle = (tooth / 44) * Math.PI * 2;
    const at = (radius, turn, forward) => { return [Math.cos(angle + turn) * radius, middle[1] + Math.sin(angle + turn) * radius, middle[2] + forward]; };
    shaper.face([at(1.47, -0.06, 0.2), at(1.8, 0, 0.12), at(1.8, 0, 0.12), at(1.47, 0.06, 0.2)], DARK_TRIM);
  }
  const material = light.makeMaterial({
    uniforms: { uGlow: { value: 0 } },
    vertexShader: `
      varying vec3 vPlace;
      varying vec2 vSpot;
      void main() {
        vSpot = position.xy;
        vPlace = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uGlow;
      varying vec3 vPlace;
      varying vec2 vSpot;
      ${LIGHT_CODE}
      float cell(float number) {
        return fract(sin(number * 127.1) * 43758.5);
      }
      void main() {
        float radius = length(vSpot);
        float angle = atan(vSpot.x, vSpot.y) / 6.2831853 + 0.5;
        // Which ring of plates, and which plate in it.
        float ring = step(2.65, radius) + step(4.05, radius) + step(5.1, radius);
        float count = 72.0 + ring * 24.0;
        float number = floor(angle * count) + ring * 311.0;
        float beside = abs(fract(angle * count) - 0.5) * radius * 6.28 / count;
        float middle = 0.5 * radius * 6.28 / count;
        vec3 grit = texture2D(uNoise, vSpot * 0.35).rgb;
        vec3 stain = texture2D(uNoise, vSpot * 0.07 + 0.2).rgb;
        float tone = 0.52 + 0.75 * cell(number) * cell(number + 7.0) + 0.3 * step(0.93, cell(number + 3.0));
        vec3 colour = vec3(0.62, 0.61, 0.52) * (0.55 + tone * 0.5) * (0.62 + 0.6 * grit.r);
        float joint = 1.0 - smoothstep(0.004, 0.022, middle - beside);
        float cuts = 0.0;
        for (int index = 0; index < 4; index++) {
          float home = 1.95 + float(index) * 1.05 - float(index) * float(index) * 0.03;
          cuts = max(cuts, 1.0 - smoothstep(0.02, 0.05, abs(radius - home)));
        }
        colour *= 1.0 - joint * 0.55;
        colour *= 1.0 - cuts * 0.75;
        colour = mix(colour, colour * 0.35, smoothstep(0.5, 0.85, stain.r));
        vec3 result = lit(colour, vPlace, vec3(0.0, 0.0, 1.0), 0.45, 0.2, 1.0);
        float beam = exp(-abs(radius - 1.6) * 0.9);
        result += vec3(1.7, 1.25, 0.62) * uGlow * (beam + cuts * 0.6 + joint * 0.12);
        gl_FragColor = vec4(hazed(result, vPlace), 1.0);
      }
    `,
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(5.5, 72), material);
  disc.position.set(...middle);
  return disc;
}

/* ---- The walls ---- */

// How far out the wall stands: the room opens up behind the sun disc.
function wallRadius(degrees) {
  const away = Math.abs(((degrees + 540) % 360) - 180);
  const fromDisc = 180 - away;
  const flat = 28.4 / Math.cos((Math.min(fromDisc, 30) * Math.PI) / 180);
  const share = Math.min(1, Math.max(0, (fromDisc - 20) / 9));
  return flat + (24 - flat) * share;
}

// `step` is how many degrees of wall each flat piece takes.
function buildWalls(shaper, step) {
  const heights = [0, 0.5, 0.55, 1.3, 1.35, 6, 10.4, 10.45, 11, 11.05, 14, 18.6];
  const outward = [0, 0, 0.12, 0.12, 0.2, 0.2, 0.2, 0, 0, 0.25, 0.25, 0.9];
  const rows = heights.map((height, row) => {
    return Array.from({ length: 360 / step + 1 }, (unused, column) => {
      const degrees = column * step;
      return around(degrees, wallRadius(degrees) + outward[row], height);
    });
  });
  shaper.grid(rows, WALL_STONE, { isTurned: true });
  // Pillars set into the wall, with deep pointed niches between them.
  for (let index = 0; index < 24; index += 1) {
    const degrees = index * 15 + 7.5;
    const isBehindDisc = Math.abs(degrees - 180) < 24;
    if (!isBehindDisc) {
      const out = wallRadius(degrees);
      const at = (height) => { return around(degrees, out - 0.28, height); };
      shaper.box(at(0), [1.35, 0.9, 1.0], WALL_STONE, degrees);
      shaper.box(at(0.9), [1.0, 9.2, 0.7], WALL_STONE, degrees);
      shaper.box(at(10.1), [1.3, 0.35, 0.95], WALL_STONE, degrees);
      shaper.box(at(10.45), [1.6, 0.4, 1.15], WALL_STONE, degrees);
      for (const side of [-1, 1]) {
        shaper.tube([around(degrees + side * 1.0, out - 0.66, 1.0), around(degrees + side * 1.0, out - 0.66, 10.0)], 0.07, WALL_STONE, { sides: 6 });
      }
      const next = degrees + 7.5;
      if (Math.abs(next - 180) > 26) {
        buildNiche(shaper, next);
      }
    }
  }
}

// One pointed arch on the wall, with a smaller one and a round boss in it.
function buildNiche(shaper, degrees) {
  const out = wallRadius(degrees) - 0.02;
  const place = (across, height, forward = 0) => { return around(degrees + (across / out) * 57.3, out - forward, height); };
  const arch = (half, foot, spring, top, forward) => {
    const left = bend(shaper.THREE, [[-half, foot], [-half, (foot + spring) / 2], [-half, spring], [-half * 0.72, spring + (top - spring) * 0.55], [-half * 0.25, top - 0.35], [0, top]].map(([across, height]) => { return place(across, height, forward); }), 18);
    const right = bend(shaper.THREE, [[half, foot], [half, (foot + spring) / 2], [half, spring], [half * 0.72, spring + (top - spring) * 0.55], [half * 0.25, top - 0.35], [0, top]].map(([across, height]) => { return place(across, height, forward); }), 18);
    return [left, right];
  };
  for (const [half, spring, top, thick] of [[2.05, 6.4, 9.4, 0.13], [1.72, 6.1, 8.7, 0.07]]) {
    for (const line of arch(half, 1.4, spring, top, 0.02)) {
      shaper.tube(line, thick, WALL_STONE, { sides: 6 });
    }
  }
  shaper.hoop(place(0, 6.5, 0.02), around(degrees + 180, 1), 0.72, 0.06, WALL_STONE, { steps: 26, sides: 6 });
  shaper.hoop(place(0, 6.5, 0.02), around(degrees + 180, 1), 0.45, 0.04, WALL_STONE, { steps: 22, sides: 5 });
}

// The low rail between Stairs and Trees, with its overlapping arcs, urns and a planter.
function buildRail(shaper) {
  const radius = 21.6;
  const [from, to] = [-98, -18];
  const place = (degrees, height, forward = 0) => { return around(degrees, radius - forward, height); };
  const line = (height, forward) => { return Array.from({ length: 41 }, (unused, step) => { return place(from + ((to - from) * step) / 40, height, forward); }); };
  shaper.grid([line(0, 0.35), line(0.2, 0.35), line(0.22, 0.2), line(1.0, 0.2), line(1.02, 0.34), line(1.16, 0.34), line(1.16, -0.3), line(0, -0.3)], PALE_STONE, { isTurned: true });
  for (let index = 0; index < 16; index += 1) {
    const middle = from + 2.6 + index * 5;
    for (const size of [2.6, 2.1, 1.6]) {
      const arc = Array.from({ length: 13 }, (unused, step) => {
        const angle = (step / 12) * Math.PI;
        return place(middle + Math.cos(angle) * size, 0.24 + Math.sin(angle) * size * 0.29, 0.21);
      });
      shaper.tube(arc, 0.022, GREY_STONE, { sides: 4 });
    }
  }
  for (const degrees of [-92, -66, -40, -22]) {
    shaper.box(place(degrees, 0, 0.1), [0.9, 1.5, 0.9], PALE_STONE, degrees);
    shaper.turned(place(degrees, 1.5, 0.1), [[0.3, 0], [0.2, 0.08], [0.12, 0.2], [0.3, 0.42], [0.46, 0.7], [0.48, 0.95], [0.55, 1.05], [0.5, 1.08], [0.4, 0.98], [0.01, 0.9]], PALE_STONE, 18);
  }
  // Two hanging bowls of ivy on the wall, and a round planter by the shields.
  for (const degrees of [-74, -50, -30, 78, 98]) {
    shaper.turned(around(degrees, 23.2, 4.5), [[0.02, 0], [0.4, 0.06], [0.7, 0.3], [0.78, 0.6], [0.86, 0.66], [0.8, 0.7], [0.02, 0.6]], GREY_STONE, 18);
    shaper.tube([around(degrees, 24, 4.2), around(degrees, 23.4, 4.6)], 0.08, DARK_TRIM, { sides: 5 });
  }
  shaper.turned([-15.4, 0, -13.2], [[1.7, 0], [1.72, 0.1], [1.62, 0.15], [1.62, 1.05], [1.75, 1.1], [1.75, 1.25], [1.5, 1.25], [1.45, 1.1], [0.02, 1.15]], PALE_STONE, 32);
}

// The bronze banner on the wall by Stairs: folds, and three rings one over the other.
function buildBanner(shaper) {
  const degrees = -36.5;
  const out = 21.9;
  const place = (across, height, forward) => { return around(degrees + (across / out) * 57.3, out - forward, height); };
  shaper.box(around(degrees, 22.9, 0), [2.6, 9.4, 1.6], WALL_STONE, degrees);
  shaper.box(around(degrees, 22.8, 9.4), [3.0, 0.5, 1.9], WALL_STONE, degrees);
  const rows = Array.from({ length: 27 }, (unused, row) => {
    const share = row / 26;
    const half = 0.62 + 0.22 * (1 - share) ** 2 + 0.05 * share;
    return Array.from({ length: 33 }, (nothing, column) => {
      const across = column / 16 - 1;
      const fold = 0.06 * Math.sin(across * 13) * (0.35 + share) + 0.05 * Math.cos(across * 5 + share * 4);
      const sag = 0.3 * (1 - across * across) * share ** 6;
      return place(-across * half, 2.0 + share * 5.4 - sag, 0.2 + fold);
    });
  });
  shaper.grid(rows, BANNER, { isTurned: true });
  const facing = around(degrees + 180, 1);
  for (const [height, radius, thick] of [[2.7, 0.62, 0.05], [2.7, 0.46, 0.035], [2.7, 0.3, 0.03], [2.7, 0.14, 0.04], [4.3, 0.1, 0.03], [5.9, 0.26, 0.05], [5.9, 0.12, 0.03]]) {
    shaper.hoop(place(0, height, 0.36), facing, radius, thick, GOLD_TRIM, { steps: 30, sides: 5 });
  }
  shaper.tube([place(-0.95, 7.5, 0.3), place(0, 7.35, 0.42), place(0.95, 7.5, 0.3)], 0.07, GOLD_TRIM, { sides: 6 });
}

// The raised stone lip round each plate.
function buildKerbs(shaper) {
  for (const degrees of PLATE_DEGREES) {
    shaper.turned(around(degrees, PLATE_RADIUS), [[2.02, 0], [2.0, 0.045], [1.96, 0.06], [1.88, 0.06], [1.82, 0.045], [1.79, 0.012]], { colour: [0.10, 0.115, 0.12], kind: 0 }, 72);
  }
}

/* ---- The doorways ---- */

// What is behind a doorway: a passage that runs off into the dark.
function buildPassage(shaper, degrees, tall = 1) {
  const angle = (degrees * Math.PI) / 180;
  const place = (across, height, out) => { return [Math.sin(angle) * out + Math.cos(angle) * across, height, Math.cos(angle) * out - Math.sin(angle) * across]; };
  const half = DOOR_WIDTH / 2 + 0.4;
  const rows = [DOOR_RADIUS + 0.2, 24.5].map((out) => {
    return [[-half, 0], [-half, 3], [-half * 0.96, 4.6], [-half * 0.6, 6.2], [0, 7], [half * 0.6, 6.2], [half * 0.96, 4.6], [half, 3], [half, 0]].map(([across, height]) => { return place(across, height * tall, out); });
  });
  shaper.grid(rows, NIGHT);
  shaper.face([place(-half, 0, 24), place(half, 0, 24), place(half, 7, 24), place(-half, 7, 24)], NIGHT);
  return place;
}

function buildStairsDoor(shaper) {
  const place = buildPassage(shaper, 0);
  const half = DOOR_WIDTH / 2;
  for (const side of [-1, 1]) {
    // A tall pillar on either side, and the wall it's part of.
    const across = side * (half + 0.75);
    shaper.box(place(across, 0, DOOR_RADIUS + 0.4), [1.7, 0.6, 1.7], PALE_STONE);
    shaper.box(place(across, 0.6, DOOR_RADIUS + 0.4), [1.3, 6.6, 1.3], WALL_STONE);
    shaper.box(place(across, 7.2, DOOR_RADIUS + 0.4), [1.8, 0.5, 1.8], PALE_STONE);
    // The wall stays a finger behind the pillar's foot.
    shaper.box(place(side * (half + 1.13), 0, 20.8), [2.4, 9.4, 7], WALL_STONE);
    for (const beside of [-0.42, 0, 0.42]) {
      shaper.tube([place(across + beside, 0.7, DOOR_RADIUS - 0.28), place(across + beside, 7.1, DOOR_RADIUS - 0.28)], 0.09, WALL_STONE, { sides: 6 });
    }
    const arch = bend(shaper.THREE, [[half + 0.1, 0], [half + 0.1, 3.2], [half * 0.98, 4.4], [half * 0.68, 5.6], [half * 0.28, 6.25], [0, 6.95]].map(([beside, height]) => { return place(beside * side, height, DOOR_RADIUS - 0.05); }), 24);
    shaper.tube(arch, 0.2, PALE_STONE, { sides: 8 });
    shaper.tube(arch.map((spot) => { return add(spot, [side * 0.26, 0.12, -0.12]); }), 0.08, GOLD_TRIM, { sides: 6 });
    // The wall over the arch.
    shaper.grid([arch.map((spot) => { return [spot[0], 9.4, spot[2] + 0.12]; }), arch.map((spot) => { return add(spot, [0, 0, 0.12]); })], WALL_STONE, { isTurned: side === 1 });
  }
  shaper.box(place(0, 9.2, DOOR_RADIUS + 0.6), [10.6, 0.7, 2.0], PALE_STONE);
  for (let step = 0; step < 6; step += 1) {
    shaper.box(place(0, 0, DOOR_RADIUS + 1.4 + step * 0.5 + 1.5), [DOOR_WIDTH, 0.16 * (step + 1), 3], { colour: [0.2, 0.19, 0.15], kind: 0 });
  }
}

// A boulder: a ball pushed about by the noise. `sharp` cuts it into flat, stepped faces.
function buildRock(shaper, noise, at, size, { turn = 0, detail = 9, sharp = 0 } = {}) {
  const { THREE } = shaper;
  const geometry = new THREE.IcosahedronGeometry(1, detail);
  const places = geometry.getAttribute("position");
  const [offsetX, offsetY] = [at[0] * 3.1, at[2] * 1.7];
  for (let index = 0; index < places.count; index += 1) {
    const [x, y, z] = [places.getX(index), places.getY(index), places.getZ(index)];
    let push = 1 + noise(x * 1.3 + offsetX, y * 1.3 + offsetY, z * 1.3) * 0.34 + noise(x * 3.1 + offsetY, y * 2.2, z * 3.1 + offsetX) * 0.15 + noise(x * 7 + offsetX, y * 6, z * 7) * 0.055;
    // Ridges that run up and down it, like split stone.
    push -= Math.abs(noise(x * 2.6 + offsetX, y * 0.7, z * 2.6 + offsetY)) * 0.34;
    push = push * (1 - sharp) + (Math.round(push * 7) / 7) * sharp;
    places.setXYZ(index, x * push, y * push, z * push);
  }
  const matrix = new THREE.Matrix4().makeRotationY(turn);
  matrix.scale(new THREE.Vector3(...size));
  matrix.setPosition(...at);
  geometry.applyMatrix4(matrix);
  smoothNormals(geometry);
  shaper.shape(geometry, new THREE.Matrix4(), ROCK);
}

// Works out directions for a shape whose corners are not shared, without hard edges.
function smoothNormals(geometry) {
  geometry.computeVertexNormals();
  const places = geometry.getAttribute("position");
  const directions = geometry.getAttribute("normal");
  const sums = new Map();
  const keyAt = (index) => { return `${places.getX(index).toFixed(3)},${places.getY(index).toFixed(3)},${places.getZ(index).toFixed(3)}`; };
  for (let index = 0; index < places.count; index += 1) {
    const key = keyAt(index);
    let sum = sums.get(key);
    if (sum === undefined) {
      sum = [0, 0, 0];
      sums.set(key, sum);
    }
    sum[0] += directions.getX(index);
    sum[1] += directions.getY(index);
    sum[2] += directions.getZ(index);
  }
  for (let index = 0; index < places.count; index += 1) {
    directions.setXYZ(index, ...sums.get(keyAt(index)));
  }
}

function buildRocks(shaper, noise, detail, share) {
  buildPassage(shaper, 120, 0.78);
  const door = (across, out) => { return add(around(120, out), [Math.cos(2.0944) * across, 0, -Math.sin(2.0944) * across]); };
  // The great boulder by the steps, and the ones round the doorway.
  const rocks = [
    [[10.6, 0.9, -14.2], [2.1, 3.9, 1.8], 0.4], [[12.4, 0.4, -15.4], [2.3, 5.2, 1.9], 1.1], [[8.7, 0.1, -14.9], [1.1, 1.3, 1.0], 2.1],
    [door(-4.9, 17.4), [1.7, 5.4, 2.0], 0.2], [door(4.9, 17.4), [1.7, 6.4, 1.9], 1.4], [add(door(-3.9, 18.8), [0, 6.4, 0]), [3.4, 1.7, 2.6], 0.9], [add(door(3.2, 18.6), [0, 7.2, 0]), [3.5, 1.9, 2.4], 2.6],
    [door(-7.6, 18.8), [2.4, 4.2, 2.4], 2.2], [door(7.8, 19), [2.2, 7.6, 2.4], 0.7], [[21, 0, -10.6], [2.6, 6.2, 3], 0.3], [[18.4, 0, -13.4], [3, 7.4, 3], 1.7], [[20.7, 0.3, 5.8], [1.7, 1.5, 1.5], 0.5],
  ];
  for (const [at, size, turn] of rocks) {
    buildRock(shaper, noise, at, size, { turn, detail, sharp: 0.22 });
  }
  // Tall stones, cut square and worn to a point, on square feet.
  for (const [x, z, tall, turn] of [[17.4, -2.2, 5.0, 12], [19.2, -0.6, 4.2, 40], [16.9, -4.3, 4.5, 70], [20.4, 1.8, 5.4, 25], [18.6, 3.6, 3.6, 5]]) {
    shaper.box([x, 0, z], [1.1, 0.55, 1.1], GREY_STONE, turn);
    shaper.box([x, 0.55, z], [0.8, 0.4, 0.8], GREY_STONE, turn);
    const angle = (turn * Math.PI) / 180;
    const rows = [[0.95, 0.31], [1.6, 0.33], [tall * 0.55, 0.29], [tall - 0.5, 0.25], [tall - 0.42, 0.26], [tall, 0.03]].map(([height, half], row) => {
      return Array.from({ length: 16 }, (unused, column) => {
        const share = (column / 16) * 4;
        const corner = Math.floor(share);
        const [from, to] = [[[-1, 1], [1, 1], [1, -1], [-1, -1]][corner], [[1, 1], [1, -1], [-1, -1], [-1, 1]][corner]];
        const chip = 1 + noise(x + column, height * 2 + row, z) * 0.07;
        const across = (from[0] + (to[0] - from[0]) * (share - corner)) * half * chip;
        const deep = (from[1] + (to[1] - from[1]) * (share - corner)) * half * chip;
        return [x + across * Math.cos(angle) + deep * Math.sin(angle), height, z - across * Math.sin(angle) + deep * Math.cos(angle)];
      });
    });
    shaper.grid(rows, { colour: [0.13, 0.15, 0.145], kind: 0 }, { isRound: true });
  }
  // Rubble.
  const random = seededRandom(5);
  for (let index = 0; index < 60 * share; index += 1) {
    const spread = random();
    const at = [9.5 + spread * 9 + random() * 3, 0.03, -13 + spread * 9 + random() * 5 - 2];
    const size = 0.05 + random() ** 4 * 0.42;
    if (Math.hypot(at[0], at[2]) > 13.6) {
      buildRock(shaper, noise, at, [size * 1.3, size, size], { turn: random() * 6, detail: 1 });
    }
  }
}

// A gnarled tree: a trunk with roots and arms that twist. Returns where its leaves go.
function buildTree(shaper, noise, random, [x, z], tall, thick) {
  const tips = [];
  // One limb, from thick to thin, that wanders as it goes.
  function limb(from, heading, long, wide, depth) {
    const steps = Math.max(5, Math.round(long * 1.7));
    const places = [from];
    let way = heading;
    for (let step = 1; step <= steps; step += 1) {
      const bendy = 0.34 + depth * 0.12;
      way = add(way, [noise(from[0] + step * 0.7, from[1], depth * 3) * bendy, noise(from[2], step * 0.8, depth) * bendy * 0.6 + depth * 0.035, noise(step * 0.6, from[0], from[2]) * bendy]);
      const length = Math.hypot(...way);
      way = way.map((value) => { return value / length; });
      places.push(add(places[step - 1], way, long / steps));
    }
    shaper.tube(places, (share) => {
      const flare = Math.max(0, 1 - share * 7) * 0.85 * Number(depth === 0);
      return wide * (1 - share * 0.72) * (1 + flare + 0.16 * noise(share * 14, wide * 40, from[0])) + 0.012;
    }, BARK, { sides: Math.max(5, 11 - depth * 3) });
    if (depth >= 2) {
      tips.push(places[steps], places[Math.round(steps * 0.6)]);
      return;
    }
    const count = 4 - depth;
    for (let index = 0; index < count; index += 1) {
      const share = 0.42 + (0.56 * (index + random() * 0.6)) / count;
      const start = places[Math.min(steps, Math.round(share * steps))];
      const turn = random() * Math.PI * 2;
      limb(start, [Math.cos(turn), 0.25 + random() * 0.5, Math.sin(turn)], long * (0.3 + random() * 0.2), wide * (1 - share * 0.72) * 0.62, depth + 1);
    }
  }
  limb([x, -0.1, z], [(random() - 0.5) * 0.4, 1, (random() - 0.5) * 0.4], tall, thick, 0);
  for (let root = 0; root < 6; root += 1) {
    const turn = root + random();
    const reach = thick * (2.6 + random() * 2.2);
    const places = [[0, thick * 1.3], [0.35, thick * 0.55], [0.7, thick * 0.16], [1, -0.08]].map(([share, height]) => {
      return [x + Math.cos(turn + share * 0.5) * reach * share, height, z + Math.sin(turn + share * 0.5) * reach * share];
    });
    shaper.tube(bend(shaper.THREE, places, 7), (share) => { return thick * 0.42 * (1 - share * 0.8); }, BARK, { sides: 6 });
  }
  return tips;
}

function buildTrees(shaper, noise) {
  buildPassage(shaper, -120, 0.85);
  const random = seededRandom(1234);
  const door = (across, out) => {
    const [x, , z] = around(-120, out);
    return [x + Math.cos(-2.0944) * across, z - Math.sin(-2.0944) * across];
  };
  const spots = [[door(-4.8, 17.8), 6.4, 0.56], [door(4.7, 17.4), 6.6, 0.62], [door(-6.8, 18.6), 8.5, 0.45], [door(7.2, 18.4), 9, 0.5], [[-20.6, -4.4], 7, 0.4], [door(0.6, 21.5), 9, 0.5], [[-17.6, -13.4], 9.5, 0.55], [[-12.9, -17.6], 8, 0.4]];
  const tips = [];
  for (const [at, tall, thick] of spots) {
    tips.push(...buildTree(shaper, noise, random, at, tall, thick));
  }
  // Two old trunks lean together over the doorway.
  for (const side of [-1, 1]) {
    const places = [[4.3, 0], [4.0, 2.4], [3.8, 4.2], [2.7, 5.9], [0.9, 6.7], [-1.2, 7.4]].map(([across, height]) => {
      const [x, z] = door(across * side, 16.9 + side * 0.2);
      return [x, height, z];
    });
    shaper.tube(bend(shaper.THREE, places, 26), (share) => { return 0.52 * (1 - share * 0.55) * (1 + 0.2 * noise(share * 12, side * 3, 1)); }, BARK, { sides: 12 });
  }
  // Humps of earth under them.
  for (const [x, z, wide] of [[-18.6, -9, 5.4], [-19.6, -1.5, 3.6], [-15.5, -14.6, 3.4]]) {
    shaper.ball([x, -0.5, z], [wide, 0.95, wide * 0.8], EARTH, 3);
  }
  return tips;
}

/* ---- Leaves, grass and the black growth ---- */

// Many small cards that catch the light, cut out of a painted sheet. Each spot is
// { at, size, turn: [x, y, z], colour, tile (0 or 1, the half of the sheet) }. `shine` is how
// much the pale parts of the picture glimmer even where the globe hardly reaches.
function makeCards(THREE, light, spots, { picture, tiles, sway, shine = 0 }) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  const colours = new Float32Array(spots.flatMap((spot) => { return [...spot.colour, spot.tile]; }));
  geometry.setAttribute("aTint", new THREE.InstancedBufferAttribute(colours, 4));
  const material = light.makeMaterial({
    side: THREE.DoubleSide,
    uniforms: { uPicture: { value: picture }, uTiles: { value: tiles }, uSway: { value: sway }, uShine: { value: shine } },
    vertexShader: `
      attribute vec4 aTint;
      uniform float uTiles;
      uniform float uSway;
      uniform float uSeconds;
      varying vec3 vPlace;
      varying vec3 vFront;
      varying vec3 vTint;
      varying vec2 vUv;
      void main() {
        vec4 place = instanceMatrix * vec4(position, 1.0);
        place.xz += uSway * uv.y * vec2(sin(uSeconds * 0.8 + place.x * 0.9), cos(uSeconds * 0.7 + place.z));
        vPlace = place.xyz;
        vFront = mat3(instanceMatrix) * vec3(0.0, 0.0, 1.0);
        vTint = aTint.rgb;
        vUv = vec2((uv.x + aTint.a) / uTiles, uv.y);
        gl_Position = projectionMatrix * viewMatrix * place;
      }
    `,
    fragmentShader: `
      uniform sampler2D uPicture;
      uniform float uShine;
      varying vec3 vPlace;
      varying vec3 vFront;
      varying vec3 vTint;
      varying vec2 vUv;
      ${LIGHT_CODE}
      void main() {
        vec4 paint = texture2D(uPicture, vUv);
        if (paint.a < 0.45) {
          discard;
        }
        vec3 front = normalize(vFront);
        front *= sign(dot(front, GLOBE - vPlace));
        vec3 result = lit(paint.rgb * vTint, vPlace, normalize(front + vec3(0.0, 0.5, 0.0)), 0.15, 0.0, 0.8);
        // In patches, as silver catches the light.
        float gleam = smoothstep(0.42, 0.75, texture2D(uNoise, vPlace.xy * 0.09 + vPlace.z * 0.06).g);
        result += vec3(0.92, 1.0, 0.95) * paint.r * paint.r * uShine * gleam;
        gl_FragColor = vec4(hazed(result, vPlace), 1.0);
      }
    `,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
  const matrix = new THREE.Matrix4();
  const turned = new THREE.Quaternion();
  const euler = new THREE.Euler();
  spots.forEach((spot, index) => {
    turned.setFromEuler(euler.set(...spot.turn, "YXZ"));
    matrix.compose(new THREE.Vector3(...spot.at), turned, new THREE.Vector3(spot.size, spot.size, spot.size));
    mesh.setMatrixAt(index, matrix);
  });
  mesh.frustumCulled = false;
  return mesh;
}

// Where the leaves and the grass are.
function leafSpots(random, tips, share) {
  const spots = [];
  const greens = [[0.055, 0.066, 0.036], [0.036, 0.046, 0.028], [0.07, 0.08, 0.044], [0.027, 0.034, 0.022]];
  const catching = [0.22, 0.235, 0.115];
  const leaf = (at, size) => {
    spots.push({ at, size, turn: [-1.2 + random() * 1.5, random() * 6.3, random() * 6.3], colour: greens[Math.floor(random() * 4)], tile: 0 });
  };
  // Flat, feathery pads at the ends of the branches. Only the side towards the globe is lit.
  for (const tip of tips) {
    const out = Math.hypot(tip[0], tip[2]);
    for (let index = 0; index < 8 * share; index += 1) {
      const turn = random() * 6.3;
      const reach = Math.sqrt(random()) * 1.6;
      const at = add(tip, [Math.cos(turn) * reach, 0.1 + (random() - 0.5) * 0.35, Math.sin(turn) * reach]);
      const towards = -(Math.cos(turn) * tip[0] + Math.sin(turn) * tip[2]) / out;
      let colour = greens[Math.floor(random() * 4)];
      if (towards * reach > 0.95) {
        colour = catching;
      }
      spots.push({ at, size: 0.8 + random() * 0.8, turn: [-1.57 + (random() - 0.5) * 0.5, random() * 6.3, 0], colour, tile: 0 });
    }
  }
  // Ivy out of the bowls and the planter.
  for (const degrees of [-74, -50, -30, 78, 98]) {
    for (let index = 0; index < 26 * share; index += 1) {
      const hang = random() ** 2 * 2.4;
      leaf(add(around(degrees, 23.1, 5.25), [(random() - 0.5) * 1.6, 0.25 - hang, (random() - 0.5) * 1.6]), 0.3 + random() * 0.4);
    }
  }
  for (let index = 0; index < 50 * share; index += 1) {
    const turn = random() * 6.3;
    const reach = random() * 1.6;
    leaf([-15.4 + Math.cos(turn) * reach, 1.3 + random() * 0.6, -13.2 + Math.sin(turn) * reach], 0.4 + random() * 0.4);
  }
  // Grass under the trees, and thin tufts along the wall.
  for (let index = 0; index < 900 * share; index += 1) {
    let at = [-12.5 - random() * 10, 0, -16 + random() * 20];
    if (index % 5 === 0) {
      at = around(-130 + random() * 200, 20.5 + random() * 2.6, 0);
    }
    const out = Math.hypot(at[0], at[2]);
    if (out > 14.2 && out < 23.5) {
      const size = 0.45 + random() * 0.55;
      spots.push({ at: [at[0], size * 0.46, at[2]], size, turn: [0, random() * 6.3, 0], colour: greens[Math.floor(random() * 4)].map((value) => { return value * 0.55; }), tile: 1 });
    }
  }
  return spots;
}

// Where the black growth hangs: thick round Trees, Stairs and the sun disc, thin elsewhere.
function growthSpots(random, share) {
  const spots = [];
  const cluster = (degrees, height, out, wide, tall, count, size) => {
    for (let index = 0; index < count * share; index += 1) {
      const turn = degrees + (random() + random() - 1) * wide;
      const up = height + (random() + random() - 1) * tall;
      const depth = random() ** 2 * 2.2;
      spots.push({
        at: around(turn, wallRadius(turn) - 0.25 - out * depth, Math.max(0.3, up)), size: size * (0.55 + random() * 0.8),
        turn: [(random() - 0.5) * 0.9, (turn * Math.PI) / 180 + Math.PI + (random() - 0.5) * 1.3, random() * 6.3], colour: [0.075, 0.075, 0.068], tile: 0,
      });
    }
  };
  // [middle in degrees, height, how far it stands off the wall, half width, half height, how many, size]
  const clusters = [
    [-62, 12, 1.2, 26, 4.5, 190, 2.6], [-24, 12, 1.1, 14, 4.5, 110, 2.6], [-46, 6.8, 0.4, 7, 3.4, 34, 1.7], [-105, 11, 1.4, 24, 5.5, 180, 2.8], [-142, 9, 1.6, 18, 6.5, 170, 2.8],
    // Lower down beside Trees and Stairs.
    [-97, 6.2, 0.7, 6, 3.0, 50, 2.0], [-146, 5.6, 0.9, 7, 2.8, 60, 2.1], [-20, 6.4, 0.6, 5, 3.0, 40, 1.9], [19, 6.4, 0.6, 5, 3.0, 40, 1.9],
    [158, 10, 1.4, 8, 7, 110, 2.7], [205, 12, 1.4, 13, 5, 130, 2.8], [148, 4, 0.8, 7, 4, 50, 2.0], [90, 13, 1, 30, 3.4, 110, 2.6], [30, 13, 1, 20, 3.6, 90, 2.6],
  ];
  for (const one of clusters) {
    cluster(...one);
  }
  // It has eaten the broken side of the steps too.
  for (let index = 0; index < 70 * share; index += 1) {
    const along = random();
    spots.push({ at: [8.2 - along * 1.6 + (random() - 0.4) * 2.6, 0.1 + along * 2.2 + random() * 0.4, -16 - along * 6.5 + random()], size: 0.8 + random() * 1.1, turn: [-1.57 + (random() - 0.5) * 0.7, random() * 6, 0], colour: [0.05, 0.05, 0.045], tile: 0 });
  }
  return spots;
}

// The small cool lights that hang here and there, and three lamps far up the walls.
function lightPlaces() {
  const cool = [0.62, 1.0, 0.86];
  const warm = [1.0, 0.8, 0.5];
  const spots = [
    { at: [13.5, 10.6, -19], size: 2.6, colour: cool }, { at: [6.6, 6.2, -23.4], size: 2.1, colour: cool }, { at: [-7.5, 8.1, -22.2], size: 2.2, colour: cool },
    { at: [-19.6, 9.4, -7.2], size: 2, colour: cool }, { at: [17.8, 8.3, 11.4], size: 2.2, colour: cool }, { at: [-8.6, 9.3, 20], size: 1.6, colour: cool },
  ];
  for (let index = 0; index < 9; index += 1) {
    spots.push({ at: around(index * 40 + 12, 14.4, 14.6), size: 1.3, colour: warm });
  }
  return spots;
}

// Builds the room. Returns { group, casters (what throws a shadow), disc }.
export function createShell(THREE, { light, pictures, quality }) {
  const share = { high: 1, medium: 0.7, low: 0.4 }[quality];
  const noise = makeSpaceNoise(88);
  const random = seededRandom(300);
  const near = createShaper(THREE, SHAPE_DETAILS[quality]);
  SHIELDS.forEach(([x, z], index) => {
    buildShield(near, x, z, index * 17 + 3);
  });
  buildSteps(near);
  buildStairsDoor(near);
  buildKerbs(near);
  buildRail(near);
  buildBanner(near);
  buildRocks(near, noise, { high: 9, medium: 6, low: 3 }[quality], share);
  const tips = buildTrees(near, noise);
  const far = createShaper(THREE, SHAPE_DETAILS[quality]);
  const disc = makeSunDisc(THREE, light, far);
  buildWalls(far, { high: 2, medium: 3, low: 5 }[quality]);
  const group = new THREE.Group();
  const nearMesh = new THREE.Mesh(near.build(), light.material);
  const farMesh = new THREE.Mesh(far.build(), light.material);
  const leaves = makeCards(THREE, light, leafSpots(random, tips, share), { picture: pictures.leaves, tiles: 2, sway: 0.03 });
  const growth = makeCards(THREE, light, growthSpots(random, share), { picture: pictures.growth, tiles: 1, sway: 0.01, shine: 0.45 });
  group.add(makeFloor(THREE, light), nearMesh, farMesh, disc, leaves, growth, makeSparks(THREE, lightPlaces()));
  return { group, casters: [nearMesh], disc };
}
