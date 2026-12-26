// The curtain of darkness at the back of Macrocosm's hall, and the door tower it hides.
// The raid's curtain is a wide, nearly black sheet, crumpled like foil: broken patches of it
// catch small silver glints and a few yellow ones, and at its right end it stops sharply
// against plain dark. It doesn't run or fall. It hangs still and only stirs on the spot, so
// that glints come and go. When the planets have lined up for the last time it parts in the
// middle, and there stands a pale stone tower with a tall narrow door: the way on.
// The game (macrocosm-scene.js) opens it for the winners, Explore (rooms/macrocosm.js) for
// whoever comes close. How far on the way goes behind the door is not known, so that is only
// a short quiet corridor that is lost in the haze.
import { addPetal, createStore } from "./macrocosm-scene-growths.js";
import { seededRandom } from "./macrocosm-scene-paint.js";
import { createJoiner, place } from "./macrocosm-scene-shapes.js";

// The game's curtain: where it hangs, its left and right end, the middle where it parts, its
// foot and top, between which places it fades away on the left, how far up it parts, and how
// far each half draws aside, and how thick the haze at its ends is. Explore has other numbers (macrocosm-scene-wide.js).
export const CURTAIN = { z: -31, from: -19.4, to: 19.1, middle: 0, foot: -18, top: 70, fadeFrom: -9, fadeTo: -19, towerTop: 19, gap: 3.4, mist: 30 };
// The game's tower: the middle of its foot, its size (1 is the real one, ten metres and a bit
// tall), and how long the corridor behind it is, in its own metres.
export const TOWER = { at: [0, 4.5, -33.2], size: 1.2, length: 12 };

const CURTAIN_PARTS = { high: [64, 30], medium: [44, 20], low: [24, 12] };

// curtainSheet(cloth, foil, noise, seconds): what the sheet looks like at a place on it, in
// metres. `foil` holds which way crumpled foil leans, `noise` plain soft noise.
export const CURTAIN_CODE = `
  vec3 curtainSheet(vec2 cloth, sampler2D foil, sampler2D noise, float seconds) {
    // Every patch stirs in a small round of its own, so nothing ever travels along the sheet.
    vec2 own = texture2D(noise, cloth * 0.017 + 0.13).rg * 12.0;
    vec2 stir = vec2(sin(seconds * 0.31 + own.x), cos(seconds * 0.26 + own.y));
    vec2 bend = texture2D(noise, cloth * 0.031 + 0.4).rg - 0.5;
    vec3 broad = texture2D(foil, cloth * vec2(0.078, 0.124) + bend * 0.13 + stir * 0.005).rgb;
    vec3 small = texture2D(foil, cloth.yx * vec2(0.29, -0.15) + bend.yx * 0.24 - stir.yx * 0.008).rgb;
    vec3 normal = normalize(vec3((broad.rg - 0.5) * 1.5 + (small.rg - 0.5) * 1.25, 0.5));
    // Only broken patches of it catch the light at all.
    float patches = texture2D(noise, cloth * vec2(0.037, 0.026) + 0.71 + stir * 0.002).r * 0.62 + texture2D(noise, cloth * 0.11 + 0.2).g * 0.38;
    float isLit = smoothstep(0.4, 0.6, patches);
    float silver = pow(max(dot(normal, normalize(vec3(-0.5, 0.62, 0.55))), 0.0), 22.0);
    silver += 0.5 * pow(max(dot(normal, normalize(vec3(0.72, 0.3, 0.55))), 0.0), 30.0);
    float creases = smoothstep(0.3, 0.85, small.b) * 0.7 + 0.3;
    // Bigger soft shapes under the glints, like rolled up cloth.
    float shape = max(dot(normal, normalize(vec3(-0.3, 0.5, 0.8))), 0.0);
    vec3 colour = vec3(0.0044, 0.0098, 0.0118) * (0.3 + 2.4 * shape * shape) * (0.5 + 1.3 * isLit);
    colour += vec3(0.27, 0.38, 0.4) * silver * creases * (0.03 + isLit);
    // Here and there one of them is yellow.
    float yellow = smoothstep(0.58, 0.7, texture2D(noise, cloth * vec2(0.19, 0.27) + 0.37).b + (patches - 0.5) * 0.25);
    float spark = pow(max(dot(normal, normalize(vec3(0.35, -0.66, 0.6))), 0.0), 26.0);
    colour += vec3(0.42, 0.3, 0.08) * spark * yellow * (0.3 + 0.7 * creases);
    return colour;
  }
`;

// A number as the shaders want it.
function number(value) {
  return value.toFixed(3);
}

// curtainGap(height, open): how far each half has drawn aside at a height.
// curtainPresence(x): how much of the sheet there is, 0 to 1: it ends sharply on the right
// and goes over into the haze on the left.
export function curtainEdgeCode({ to, fadeFrom, fadeTo, towerTop, gap }) {
  return `
    float curtainGap(float height, float open) {
      float lift = 1.0 - smoothstep(${number(towerTop * 0.72)}, ${number(towerTop * 1.35)}, height);
      return open * ${number(gap)} * lift;
    }
    float curtainPresence(float x) {
      return smoothstep(${number(fadeTo)}, ${number(fadeFrom)}, x) * smoothstep(${number(to)}, ${number(to - 0.25)}, x);
    }
  `;
}

// Both halves in one model: "position" holds the side (-1 or 1), the height and how far along
// the half a corner lies (0 where they meet, 1 at the end).
function curtainGeometry(THREE, quality, { foot, top, towerTop }) {
  let known = quality;
  if (CURTAIN_PARTS[known] === undefined) {
    known = "medium";
  }
  const [across, up] = CURTAIN_PARTS[known];
  const heights = [foot];
  for (let row = 0; row <= up; row += 1) {
    heights.push(2 + (row / up) * towerTop * 1.6);
  }
  heights.push(top);
  const positions = [];
  const faces = [];
  for (const side of [-1, 1]) {
    const first = positions.length / 3;
    for (const height of heights) {
      for (let column = 0; column <= across; column += 1) {
        // Closer together near the middle, where the sheet moves.
        positions.push(side, height, Math.pow(column / across, 1.5));
      }
    }
    for (let row = 0; row < heights.length - 1; row += 1) {
      for (let column = 0; column < across; column += 1) {
        const corner = first + row * (across + 1) + column;
        const above = corner + across + 1;
        faces.push(corner, corner + 1, above, corner + 1, above + 1, above);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(faces);
  return geometry;
}

// The curtain itself. `hazeCode` is HAZE_CODE of macrocosm-scene-room.js, `layout` is like
// CURTAIN above.
export function makeCurtain(THREE, uniforms, { quality, hazeCode, layout }) {
  const { z, from, to, middle } = layout;
  // The sheet is pushed together over this much of each half.
  const pushed = Math.min(middle - from, to - middle);
  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 cloth;
      varying vec3 world;
      varying vec3 seenAt;
      uniform float seconds;
      uniform float curtainOpen;
      ${curtainEdgeCode(layout)}
      void main() {
        float reach = mix(${number(to - middle)}, ${number(middle - from)}, step(position.x, 0.0));
        float along = position.z * reach;
        cloth = vec2(${number(middle)} + position.x * along, position.y);
        float gap = curtainGap(position.y, curtainOpen);
        float squeeze = max(1.0 - along / ${number(pushed)}, 0.0);
        // It is uneven all over, and rucked up where it has been pushed aside.
        float depth = 0.22 * sin(cloth.x * 1.3 + 0.8 * sin(cloth.y * 0.5) + sin(seconds * 0.24)) + 0.16 * sin(cloth.y * 1.1 + cloth.x * 0.6 - sin(seconds * 0.19) * 1.2);
        depth += sin(along * 3.4 + 1.1 * sin(cloth.y * 0.7)) * 0.3 * squeeze * squeeze * gap / ${number(layout.gap)};
        world = vec3(${number(middle)} + position.x * (along + gap * squeeze), position.y, ${number(z)} + depth);
        vec4 seen = viewMatrix * vec4(world, 1.0);
        seenAt = seen.xyz;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `
      varying vec2 cloth;
      varying vec3 world;
      varying vec3 seenAt;
      uniform sampler2D noiseMap;
      uniform sampler2D foilMap;
      uniform float seconds;
      uniform float curtainOpen;
      uniform float curtainShown;
      ${hazeCode}
      ${CURTAIN_CODE}
      ${curtainEdgeCode(layout)}
      void main() {
        // The two halves tear apart unevenly.
        float gap = curtainGap(cloth.y, curtainOpen);
        float torn = texture2D(noiseMap, cloth * vec2(0.09, 0.16)).r * 0.9 + texture2D(foilMap, cloth * 0.21).b * 0.4 - 0.4;
        if (gap > 0.01 && abs(cloth.x - ${number(middle)}) < torn * min(gap, 1.0)) {
          discard;
        }
        float presence = curtainPresence(cloth.x);
        vec3 colour = curtainSheet(cloth, foilMap, noiseMap, seconds) * presence * (1.0 + swell * 0.6);
        // High up it is lost in the dark.
        float lost = smoothstep(${number(layout.towerTop * 1.3)}, ${number(layout.towerTop * 2.8)}, world.y);
        colour = addHaze(colour + vec3(0.002, 0.005, 0.006), seenAt, 0.44);
        // There, and at its left end, nothing is left of it but haze.
        float leftOver = smoothstep(${number(layout.fadeTo)}, ${number(layout.fadeFrom)}, cloth.x);
        colour = mix(colour, addHaze(vec3(0.02, 0.034, 0.038), seenAt, ${number(layout.mist)}), max(lost, 1.0 - leftOver) * 0.96);
        gl_FragColor = vec4(colour, curtainShown);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(curtainGeometry(THREE, quality, layout), material);
  mesh.frustumCulled = false;
  return mesh;
}

/* The door tower. Its measures are in its own metres: the foot is at 0, z towards the hall. */

const DOOR = { half: 0.92, foot: 0.26, top: 7.9 };
const FRAME = { foot: 2.75, head: 2.24, height: 10.4, deep: 2.6 };
// What leads on behind it.
const CORRIDOR = { half: 2.5, height: 8.6 };
const STONES = ["#8ea6af", "#a3bac2", "#768e98", "#93abb4"];

// How far out the tower's side is at a height.
function sideAt(height) {
  return FRAME.foot + (FRAME.head - FRAME.foot) * (height / FRAME.height);
}

// One leg of the tower with all that is carved into it: rows of small square holes at the
// foot, low bricks in bands above them, and notches down its outer edge.
function addLeg(THREE, joiner, random, side, put) {
  const outline = new THREE.Shape();
  outline.moveTo(side * DOOR.half, 0);
  outline.lineTo(side * FRAME.foot, 0);
  outline.lineTo(side * FRAME.head, FRAME.height);
  outline.lineTo(side * DOOR.half, FRAME.height);
  outline.closePath();
  put(new THREE.ExtrudeGeometry(outline, { depth: FRAME.deep, bevelEnabled: false }), [0, 0, -FRAME.deep], "#8199a3", 2.2);
  const columns = joiner.steps(5, 3);
  const rows = joiner.steps(6, 3);
  for (let row = 0; row < rows; row += 1) {
    const height = 0.42 + (row / rows) * 1.5;
    for (let column = 0; column < columns; column += 1) {
      const x = side * (DOOR.half + 0.24 + (column / columns) * (sideAt(height) - DOOR.half - 0.24));
      const size = 1.02 / rows;
      put(new THREE.BoxGeometry(size, size, 0.05), [x + side * size * 0.4, height, 0.012], "#0b1215", 1);
      put(new THREE.BoxGeometry(size * 0.42, size * 0.42, 0.05), [x + side * size * 0.4, height, 0.03], "#c3d8de", 1);
    }
  }
  for (const [from, to, count] of [[2.2, 3.9, 26], [5.2, 6.3, 18], [7.4, 8.4, 14]]) {
    for (let brick = 0; brick < joiner.steps(count, 6); brick += 1) {
      const height = from + random() * (to - from);
      const wide = 0.16 + random() * 0.4;
      const x = side * (DOOR.half + 0.12 + wide / 2 + random() * (sideAt(height) - DOOR.half - 0.24 - wide));
      put(new THREE.BoxGeometry(wide, 0.05 + random() * 0.07, 0.05 + random() * 0.09), [x, height, 0.02], STONES[Math.floor(random() * 4)], 1.4);
    }
  }
  // Joints between its courses, and notches in the outer edge.
  for (const height of [2.05, 4.1, 5.05, 6.45, 7.25]) {
    put(new THREE.BoxGeometry(sideAt(height) - DOOR.half - 0.02, 0.035, 0.03), [side * (sideAt(height) + DOOR.half) / 2, height, 0.003], "#1c282d", 1);
  }
  for (const height of [2.9, 4.6, 5.9, 7.6, 8.9]) {
    put(new THREE.BoxGeometry(0.2, 0.16, FRAME.deep + 0.06), [side * (sideAt(height) - 0.05), height, -FRAME.deep / 2], "#26343a", 1.4);
  }
  // A dark inner edge along the opening.
  put(new THREE.BoxGeometry(0.1, DOOR.top - DOOR.foot, 0.24), [side * (DOOR.half - 0.02), (DOOR.top + DOOR.foot) / 2, -0.5], "#33454c", 1.4);
}

// All of the tower's stone and the corridor behind it, joined into one model.
function towerStone(THREE, detail, { at, size, length }) {
  const joiner = createJoiner(THREE, detail);
  const random = seededRandom(73);
  // Adds a piece by its middle in the tower's own metres.
  const put = (geometry, [x, y, z], colour, scale) => {
    joiner.add("stone", geometry, { matrix: place(THREE, [at[0] + x * size, at[1] + y * size, at[2] + z * size], [0, 0, 0], [size, size, size]), colour, scale });
  };
  const block = ([fromX, toX], [fromY, toY], [fromZ, toZ], colour, scale = 2.4) => {
    put(new THREE.BoxGeometry(toX - fromX, toY - fromY, toZ - fromZ), [(fromX + toX) / 2, (fromY + toY) / 2, (fromZ + toZ) / 2], colour, scale);
  };
  for (const side of [-1, 1]) {
    addLeg(THREE, joiner, random, side, put);
  }
  // The head over the door: louvres that step back, and a band of small bricks to the top.
  block([-DOOR.half, DOOR.half], [DOOR.top, FRAME.height], [-FRAME.deep, -0.02], "#8199a3");
  for (let louvre = 0; louvre < 6; louvre += 1) {
    block([-DOOR.half, DOOR.half], [DOOR.top - 0.17 - louvre * 0.26, DOOR.top - louvre * 0.26 - 0.05], [-0.75 - louvre * 0.14, -0.3 - louvre * 0.14], ["#6d858f", "#55696f"][louvre % 2], 1.6);
  }
  const bricks = joiner.steps(15, 7);
  for (let row = 0; row < 5; row += 1) {
    const height = 8.72 + row * 0.33;
    for (let brick = 0; brick < bricks; brick += 1) {
      const wide = (sideAt(height) * 2 - 0.3) / bricks;
      const x = (brick + 0.5 + (row % 2) * 0.25 - bricks / 2) * wide;
      if (Math.abs(x) + wide / 2 < sideAt(height) && random() < 0.86) {
        put(new THREE.BoxGeometry(wide - 0.05, 0.25, 0.06 + random() * 0.08), [x, height, 0.02], STONES[Math.floor(random() * 4)], 1.4);
      }
    }
  }
  block([-FRAME.head - 0.14, FRAME.head + 0.14], [FRAME.height, FRAME.height + 0.34], [-FRAME.deep - 0.1, 0.16], "#a3bac2");
  block([-FRAME.head + 0.3, FRAME.head - 0.3], [FRAME.height + 0.34, FRAME.height + 0.9], [-FRAME.deep, -0.1], "#6d858f");
  // The foot: a sill in the door, and what the tower stands on.
  block([-DOOR.half, DOOR.half], [0, DOOR.foot], [-FRAME.deep, -0.1], "#93abb4");
  block([-3.5, 3.5], [-9, -0.03], [-FRAME.deep - 0.4, 0.9], "#2c3a40", 4);
  // Plain dark behind it on both sides, so that nothing shines through the torn edges.
  for (const side of [-1, 1]) {
    block([Math.min(side * CORRIDOR.half, side * 9), Math.max(side * CORRIDOR.half, side * 9)], [-9, 24], [-FRAME.deep - 0.9, -FRAME.deep - 0.45], "#18242a", 5);
  }
  block([-CORRIDOR.half, CORRIDOR.half], [CORRIDOR.height, 24], [-FRAME.deep - 0.9, -FRAME.deep - 0.45], "#18242a", 5);
  addCorridor(joiner, random, block, length);
  return joiner.build("stone");
}

// The corridor: plain walls with shallow piers, each pair with a beam across, and a floor of
// long slabs. Its end lies in the haze.
function addCorridor(joiner, random, block, length) {
  const { half, height } = CORRIDOR;
  const [front, end] = [-FRAME.deep - 0.1, -length];
  block([-half - 0.5, half + 0.5], [-0.8, DOOR.foot - 0.1], [end, front], "#28363c", 3);
  block([-half - 0.5, half + 0.5], [height, height + 0.6], [end, front - 0.4], "#1d292e", 3);
  block([-half - 0.5, half + 0.5], [-0.8, height + 0.6], [end - 0.5, end], "#5d757f", 3);
  for (const side of [-1, 1]) {
    block([Math.min(side * half, side * (half + 0.5)), Math.max(side * half, side * (half + 0.5))], [-0.8, height + 0.5], [end, front], "#4a6069", 3);
  }
  const slabs = Math.max(3, Math.round((front - end) / 2.2));
  for (let slab = 0; slab < slabs; slab += 1) {
    const from = end + (slab / slabs) * (front - end);
    const to = end + ((slab + 1) / slabs) * (front - end);
    block([-half, half], [DOOR.foot - 0.12, DOOR.foot + (slab % 2) * 0.012], [from + 0.03, to - 0.03], ["#5d757f", "#536a73", "#677f89"][slab % 3], 2.6);
  }
  const piers = Math.max(2, Math.round((front - end) / 4.4));
  for (let pier = 0; pier < piers; pier += 1) {
    const middle = front - ((pier + 0.62) / piers) * (front - end);
    for (const side of [-1, 1]) {
      for (const [depth, wide, top, colour] of [[0.34, 0.95, height, "#5d757f"], [0.5, 0.6, height - 0.7, "#768e98"], [0.66, 1.15, 0.9, "#4a6069"]]) {
        block([Math.min(side * half, side * (half - depth)), Math.max(side * half, side * (half - depth))], [DOOR.foot, top], [middle - wide / 2, middle + wide / 2], colour, 2);
      }
    }
    block([-half, half], [height - 0.55, height], [middle - 0.4, middle + 0.4], "#4a6069", 2.4);
  }
  // The same low bricks and cut lines as on the tower run on along both walls.
  for (const side of [-1, 1]) {
    const wall = (depth) => { return [Math.min(side * half, side * (half - depth)), Math.max(side * half, side * (half - depth))]; };
    for (const [low, high, count] of [[1.5, 2.9, 4.2], [4.1, 5, 2.6], [6.3, 7.4, 3]]) {
      for (let brick = 0; brick < joiner.steps(Math.round(count * (front - end)), 8); brick += 1) {
        const from = end + 0.2 + random() * (front - end - 1.4);
        const y = low + random() * (high - low);
        block(wall(0.035 + random() * 0.05), [y, y + 0.07 + random() * 0.09], [from, from + 0.3 + random() * 0.8], STONES[Math.floor(random() * 4)], 1.4);
      }
    }
    for (const y of [1.3, 3.5, 5.6]) {
      block(wall(0.03), [y, y + 0.05], [end, front], "#141d21", 2);
    }
  }
}

// The pale growth that winds up behind the door, with a pink tip.
function makeRibbon(THREE, uniforms, { detail, hazeCode, layout }) {
  const store = createStore();
  const { at, size } = layout;
  const strands = [
    { points: [[-0.7, 0.2, -1.5], [-0.2, 1.7, -1.6], [0.25, 3, -1.9], [-0.35, 4.3, -1.6], [-0.7, 5.3, -1.4], [-0.05, 6.15, -1.7], [0.35, 6.5, -1.9]], wide: 0.34, turn: 2.6 },
    { points: [[-0.75, 0.2, -1.9], [-0.55, 1.4, -2], [0.02, 2.5, -2.2], [0.1, 3.5, -2.1], [-0.6, 4.6, -2]], wide: 0.24, turn: -2 },
    { points: [[-0.3, 0.2, -2.3], [-0.45, 2, -2.4], [-0.6, 3.4, -2.2], [-0.5, 4.9, -2.1], [0.1, 5.8, -2.2], [0.5, 6.1, -2.4]], wide: 0.17, turn: 1.8 },
  ];
  strands.forEach(({ points, wide, turn }, index) => {
    addPetal(THREE, store, {
      points: points.map(([x, y, z]) => { return [at[0] + x * size, at[1] + y * size, at[2] + z * size]; }),
      facing: [0.25, 0.1, 1], width: (share) => { return wide * size * Math.max(0.05, Math.pow(Math.max(1 - share, 0), 0.4)); }, cup: () => { return 0.5; }, thick: 0.3, twist: turn, seed: index + 3,
      parts: Math.max(12, Math.round(40 * detail)), across: Math.max(4, Math.round(9 * detail)),
    });
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(store.positions), 3));
  geometry.setAttribute("look", new THREE.BufferAttribute(new Float32Array(store.looks), 3));
  geometry.setIndex(store.faces);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    vertexShader: `
      attribute vec3 look;
      varying vec3 petal;
      varying vec3 bent;
      varying vec3 seenAt;
      void main() {
        petal = look;
        bent = normal;
        vec4 seen = viewMatrix * vec4(position, 1.0);
        seenAt = seen.xyz;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `
      varying vec3 petal;
      varying vec3 bent;
      varying vec3 seenAt;
      uniform sampler2D noiseMap;
      ${hazeCode}
      void main() {
        float lines = texture2D(noiseMap, vec2(petal.x * 1.6, petal.y * 0.4)).g;
        float light = 0.35 + 0.65 * abs(dot(normalize(bent), normalize(vec3(-0.55, 0.35, 0.75))));
        vec3 colour = mix(vec3(0.3, 0.42, 0.44), vec3(0.62, 0.7, 0.68), lines) * light;
        colour = mix(colour, vec3(0.62, 0.17, 0.27) * light, smoothstep(0.72, 0.92, petal.y));
        gl_FragColor = vec4(addHaze(colour, seenAt, 0.45), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
}

// The few white glints on the edges of the door: small flat stars, added to what is there.
function makeGlints(THREE, uniforms, { at, size }) {
  const spots = [[-DOOR.half, 5.75, 0.45], [DOOR.half, 2.35, 0.62], [DOOR.half, 2.72, 0.4], [-DOOR.half, 0.5, 0.55]];
  const positions = [];
  const sheets = [];
  for (const [x, y, half] of spots) {
    for (const [across, up] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      positions.push(at[0] + (x + across * half) * size, at[1] + (y + up * half) * size, at[2] + 0.3 * size);
      sheets.push(across, up);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(sheets), 2));
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 sheet;
      void main() {
        sheet = uv;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 sheet;
      uniform float seconds;
      uniform float curtainOpen;
      void main() {
        float far = length(sheet);
        float rays = exp(-abs(sheet.x) * 26.0) * exp(-abs(sheet.y) * 3.5) + exp(-abs(sheet.y) * 26.0) * exp(-abs(sheet.x) * 3.5);
        float light = (exp(-far * far * 60.0) * 1.3 + rays * 0.4 + exp(-far * 5.0) * 0.12) * smoothstep(1.0, 0.6, far);
        gl_FragColor = vec4(vec3(0.72, 0.92, 0.96) * light * (0.85 + 0.15 * sin(seconds * 1.3 + sheet.x)) * smoothstep(0.2, 0.9, curtainOpen), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = 3;
  return mesh;
}

// Makes the tower with everything behind it. Its light is worked out here and needs no lamps:
// it comes from the hall, and in the corridor from its far end as well.
export function makeDoorTower(THREE, uniforms, { slabMap, detail, hazeCode, layout }) {
  const group = new THREE.Group();
  const { at, size, length } = layout;
  const front = at[2] - FRAME.deep * size;
  const stone = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, slabMap: { value: slabMap } },
    side: THREE.DoubleSide,
    vertexShader: `
      attribute vec4 color;
      varying vec2 stoneSpot;
      varying vec3 stoneTint;
      varying vec3 stoneNormal;
      varying vec3 world;
      varying vec3 seenAt;
      void main() {
        stoneSpot = uv;
        stoneTint = color.rgb;
        stoneNormal = normal;
        world = position;
        vec4 seen = viewMatrix * vec4(position, 1.0);
        seenAt = seen.xyz;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `
      varying vec2 stoneSpot;
      varying vec3 stoneTint;
      varying vec3 stoneNormal;
      varying vec3 world;
      varying vec3 seenAt;
      uniform sampler2D slabMap;
      uniform sampler2D noiseMap;
      ${hazeCode}
      void main() {
        vec3 paint = (texture2D(slabMap, stoneSpot).rgb * 0.75 + 0.16) * stoneTint;
        paint *= 0.82 + 0.36 * texture2D(noiseMap, world.xy * 0.09 + world.z * 0.07).r;
        vec3 normal = normalize(stoneNormal);
        if (dot(normal, cameraPosition - world) < 0.0) {
          normal = -normal;
        }
        // The hall's light falls on the front from the left and from above.
        float outside = 0.22 + 0.75 * max(dot(normal, normalize(vec3(-0.35, 0.5, 0.8))), 0.0);
        // In the corridor it fades with every step, and a little of it comes from the end.
        float deep = clamp((${number(front)} - world.z) / ${number(Math.max(1, length * size + (front - at[2])))}, 0.0, 1.0);
        float inside = 0.58 + 0.4 * max(normal.y, 0.0) + 0.3 * abs(normal.z);
        inside *= 0.62 + 0.5 * exp(-deep * 5.0) + 0.55 * deep * deep;
        float light = mix(outside, inside, step(world.z, ${number(front)}));
        vec3 colour = paint * light * vec3(0.88, 1.24, 1.32) * (1.0 + swell * 0.5);
        // The end of it is lost in the haze of the hall.
        colour = mix(colour, fogColour * 0.34, smoothstep(0.45, 1.0, deep) * 0.85);
        gl_FragColor = vec4(addHaze(colour, seenAt, 0.4), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  group.add(new THREE.Mesh(towerStone(THREE, detail, layout), stone), makeRibbon(THREE, uniforms, { detail, hazeCode, layout }), makeGlints(THREE, uniforms, layout));
  return group;
}
