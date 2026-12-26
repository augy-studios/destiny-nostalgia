// Explore: the green hall before the Warpriest's, where the raid's totems are
// charged: the tall slit door with its crackling film, the round plate, the
// black blades and the bent buttresses, and the stairs opposite the door, all
// after pictures of the real one. Its caves are in warpriest-cave.js, and the
// wall with the door in warpriest-door.js.
//
// It is built in a space of its own; see SHIFT in warpriest-plan.js.
import { addFloor, addTurned } from "../../play/warpriest-scene-hall.js";
import { createBuilder } from "./warpriest-builder.js";
import { addOverhang } from "./warpriest-cave.js";
import { addDoorWall } from "./warpriest-door.js";
import { CAVE, DISC, DOOR_POOL, FLOOR, GREEN, SHIFT, SIDE_BALCONY, SLIT, STAIRS, doorDampAt, doorPoolAt, moveOut, sandAt, smooth } from "./warpriest-plan.js";
import { createStone, MIST } from "./warpriest-stone.js";

const X = GREEN.x;
const LEFT = GREEN.x - GREEN.half;
const RIGHT = GREEN.x + GREEN.half;
const PALE = 0xb4bfa6;
const STONE = 0x8d9a86;
const DARK = 0x56645a;
const BLADE = 0x222b25;
// Which way a bar faces: to the way in, to the door, to the right, to the left.
const TO_NEAR = [-1, 0, 0];
const TO_FAR = [1, 0, 0];

// The places are moved out of the hall's own space when it is built.
const LOOK = {
  great: { at: [1.5, 14, 55.4], aim: [1.5, -6, 79], wide: 128, light: [1.9, 3.3, 2.15] },
  lamps: [
    { at: [-4.6, -0.6, 54.4], light: [2.1, 3, 1], reach: 10 },
    { at: [7.6, -0.6, 54.4], light: [2.1, 3, 1], reach: 10 },
    { at: [1.5, -0.6, 70], light: [0.95, 1.25, 0.22], reach: 13 },
    { at: [-19.4, 0.3, 78], light: [0.8, 2.5, 0.9], reach: 13 },
    { at: [22.4, 0.3, 78], light: [0.8, 2.5, 0.7], reach: 13 },
    { at: [-11.4, -1.8, 73.6], light: [2.4, 2.5, 1.2], reach: 6 },
    { at: [14.4, -1.8, 73.6], light: [2.4, 2.5, 1.2], reach: 6 },
    { at: [4.4, 6, 101.6], light: [1.5, 2.6, 2.2], reach: 13 },
  ],
  walls: [GREEN.x, (GREEN.near + GREEN.far) / 2, GREEN.half, (GREEN.near - GREEN.far) / 2],
  above: [0.014, 0.046, 0.034],
  below: [0.008, 0.028, 0.021],
  mist: [0.007, 0.034, 0.026],
  mistHigh: [0.004, 0.02, 0.016],
  mistFar: [0.13, 0.27, 0.08],
  darkAbove: [8, 23, 0.34],
  window: [SLIT.x, SLIT.near + SHIFT.z, SLIT.half],
  density: 0.017,
  grey: 0.78,
  wear: [0.7, 0.85],
  moss: [0.06, 0.085, 0.045],
  groundAt: FLOOR + SHIFT.y,
  glow: { at: [1.5, 13.5, 54], light: [0.2, 0.4, 0.14], wide: 2.4 },
};
function lookInPlace() {
  function moved(lamp) {
    return Object.assign({}, lamp, { at: moveOut(lamp.at) });
  }
  const [x, z, half, long] = LOOK.walls;
  return Object.assign({}, LOOK, {
    great: Object.assign(moved(LOOK.great), { aim: moveOut(LOOK.great.aim) }),
    lamps: LOOK.lamps.map(moved),
    glow: moved(LOOK.glow),
    walls: [x, z + SHIFT.z, half, long],
  });
}

// What is left of the film in the open door: clear blue-green air you look through, with
// a soft veil that drifts in it, a little thicker at the edges and the head of the door.
const FILM_FRAGMENT = `
  varying vec3 vPlace;
  varying vec3 vOwn;
  uniform float uMoment;
  uniform sampler2D uGrain;
  ${MIST}
  void main() {
    vec2 at = vPlace.xy;
    // How high in the door, from 0 to 1, and how far to its side.
    float up = at.y / 21.4;
    float beside = abs(at.x - ${SLIT.x.toFixed(1)}) / ${SLIT.half.toFixed(1)};
    float bend = texture2D(uGrain, at * 0.021 + vec2(uMoment * 0.0021, 0.0)).r - 0.5;
    float veil = texture2D(uGrain, vec2(at.x * 0.055 + bend * 0.22, at.y * 0.03 - uMoment * 0.004)).r;
    float edge = smoothstep(0.55, 1.0, beside);
    float light = (0.2 + 0.8 * smoothstep(0.35, 0.8, veil)) * (0.35 + 0.65 * edge + 0.4 * smoothstep(0.6, 1.0, up));
    vec3 colour = vec3(0.005, 0.024, 0.026) + vec3(0.012, 0.045, 0.046) * light;
    // The tower's lamp far behind it spreads in the film, where the line to it goes through.
    if (cameraPosition.z > ${(SLIT.near + SHIFT.z).toFixed(1)}) {
      vec3 lamp = vec3(5.6, 36.0, -41.0);
      vec3 hit = mix(cameraPosition, lamp, (cameraPosition.z - vPlace.z) / (cameraPosition.z - lamp.z));
      float away = length(at - hit.xy);
      colour += vec3(1.0, 0.72, 0.36) * (exp(-away * away * 9.0) * 1.2 + exp(-away * 1.9) * 0.16);
    }
    gl_FragColor = vec4(colour, 0.34 + 0.16 * light);
  }
`;

// The light in the plate: a bright ring, and signs like the strokes of a pen between
// two thin ones, some of them broken. It breathes a little.
const PLATE_FRAGMENT = `
  varying vec3 vPlace;
  varying vec3 vOwn;
  uniform float uMoment;
  ${MIST}
  float hashAt(vec2 cell) {
    return fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
  }
  // A line of light at 0, so many metres wide, with soft edges and a glow round it.
  float line(float away, float wide) {
    float edge = max(0.012, fwidth(vPlace.x) + fwidth(vPlace.z));
    return 1.0 - smoothstep(wide, wide + edge, abs(away));
  }
  void main() {
    vec2 at = vPlace.xz - vec2(${DISC.x.toFixed(2)}, ${(DISC.z + SHIFT.z).toFixed(2)});
    float reach = length(at);
    float turn = atan(at.y, at.x) / 6.28318 + 0.5;
    float light = line(reach - 5.55, 0.12) * 1.5 + line(reach - 4.72, 0.035) * 0.8 + line(reach - 2.05, 0.05);
    light += exp(-abs(reach - 5.55) * 3.2) * 0.42;
    // The signs stand in three rows, and each is a slanting stroke with a hook to one side.
    for (int row = 0; row < 3; row++) {
      float count = 46.0 - float(row) * 12.0;
      float middle = 4.25 - float(row) * 0.8;
      float cell = floor(turn * count);
      float seed = hashAt(vec2(cell, float(row) + 3.0));
      float other = hashAt(vec2(cell, float(row) + 9.0));
      float across = (fract(turn * count) - 0.5) * 6.28318 * reach / count;
      float up = reach - middle;
      float tall = 0.17 + 0.2 * other;
      float inside = 1.0 - smoothstep(tall, tall + 0.04, abs(up));
      float stroke = line(across - up * (seed - 0.5) * 0.9, 0.04) * inside;
      // The hook slants away from one end of the stroke, to one side only.
      float hand = across * sign(seed - 0.5);
      float hook = line(up - (other - 0.35) * 0.6 + hand * 1.1, 0.035) * step(0.0, hand) * (1.0 - smoothstep(0.17, 0.2, hand)) * step(0.25, other);
      light += max(stroke, hook) * step(0.08, other);
    }
    // Worn away in places.
    light *= 0.45 + 0.55 * smoothstep(0.1, 0.55, hashAt(floor(at * 3.0)) * 0.4 + 0.6 * abs(sin(at.x * 1.3 + at.y * 0.8 + 2.0)));
    light *= 0.9 + 0.1 * sin(uMoment * 1.1 + reach);
    vec3 colour = mix(vec3(0.62, 0.8, 0.13), vec3(1.0, 1.0, 0.55), smoothstep(0.7, 1.5, light));
    gl_FragColor = vec4(colour * light * mistClear(vPlace) * (1.0 - smoothstep(5.8, 6.0, reach)), 1.0);
  }
`;
// Low wisps of light that rise from the ring.
const WISP_FRAGMENT = `
  varying vec3 vPlace;
  varying vec3 vOwn;
  uniform float uMoment;
  uniform sampler2D uGrain;
  ${MIST}
  void main() {
    vec2 at = vPlace.xz - vec2(${DISC.x.toFixed(2)}, ${(DISC.z + SHIFT.z).toFixed(2)});
    float turn = atan(at.y, at.x) / 6.28318 + 0.5;
    float up = clamp((vPlace.y - ${(DISC.top + SHIFT.y).toFixed(2)}) / 1.5, 0.0, 1.0);
    // Whole turns only, so that the picture meets itself.
    float tall = texture2D(uGrain, vec2(turn * 9.0, uMoment * 0.021)).r;
    float thread = texture2D(uGrain, vec2(turn * 71.0, up * 0.16 - uMoment * 0.05)).r;
    float light = max(0.0, 1.0 - up / max(0.12, tall * 1.3 - 0.2)) * smoothstep(0.34, 0.7, thread);
    gl_FragColor = vec4(vec3(0.4, 0.6, 0.08) * light * light * 0.8 * mistClear(vPlace), 1.0);
  }
`;

// The side walls lean in to the roof like the two sides of a tent, with great
// beams across them. Low down, the caves to the sword rooms open.
function addSideWalls(builder, glows) {
  const { batch, carvedBar, slab, random, bar, amount } = builder;
  // Half of the gap in the wall, which the overhang fills.
  const gap = 12;
  const knee = 6;
  for (const side of [-1, 1]) {
    const x = X + side * (GREEN.half + 0.5);
    const wall = 0x7f8d78;
    batch("plaster").box(1, knee + 6, CAVE.z - gap - GREEN.far, { at: [x, (knee + FLOOR) / 2 - 1.5, (CAVE.z - gap + GREEN.far) / 2], colour: wall, shine: 0.6 });
    batch("plaster").box(1, knee + 6, GREEN.near - CAVE.z - gap, { at: [x, (knee + FLOOR) / 2 - 1.5, (CAVE.z + gap + GREEN.near) / 2], colour: wall, shine: 0.6 });
    // The leaning part, of pitted stone.
    const top = [X + side * 7.5, GREEN.tall + 2];
    const foot = [X + side * (GREEN.half + 0.6), knee];
    const long = Math.hypot(top[0] - foot[0], top[1] - foot[1]);
    const lean = Math.atan2(-(top[0] - foot[0]), top[1] - foot[1]);
    batch("flagstone").box(0.9, long, GREEN.near - GREEN.far + 1, { at: [(top[0] + foot[0]) / 2 + side * 0.4, (top[1] + foot[1]) / 2, (GREEN.near + GREEN.far) / 2], turn: [0, 0, lean], colour: 0x74826e, shine: 0.5 });

    // Places on the leaning side: how far along the hall, and how far up it.
    function onSide(z, up, out) {
      return [foot[0] + (top[0] - foot[0]) * up - side * out * Math.cos(lean), foot[1] + (top[1] - foot[1]) * up - Math.abs(Math.sin(lean)) * out, z];
    }
    // Great beams that cross in front of it.
    let facing = [0, 0, 1];
    if (side > 0) {
      facing = [0, 0, -1];
    }
    for (const [from, to, high] of [[54.5, 68, 0.96], [71, 60, 0.94], [87, 74, 0.94], [88, 101, 0.96]]) {
      carvedBar([onSide(from, 0.02, 1.1), onSide((from + to) / 2, high * 0.45, 1), onSide(to, high, 0.9)], facing, { wide: 0.95, deep: 0.65, colour: 0x5c6a5e, trimColour: 0x74826e, band: 0.28 });
    }
    bar("trim", [[foot[0] - side * 0.5, knee, GREEN.far], [foot[0] - side * 0.5, knee, GREEN.near]], [0, 1, 0], { wide: 0.5, deep: 0.6, colour: STONE, strip: "frieze" });
    // Pale lamps high on the wall, whose light hangs in the mist.
    for (const [z, up] of [[66, 0.3], [82, 0.36], [96, 0.28]]) {
      const [atX, atY] = onSide(z, up, 1.4);
      batch("shine").box(0.1, 0.5, 0.24, { at: [atX, atY, z], colour: 0xcfeee0, worn: 0 });
      glows.push([atX - side * 0.2, atY, z, 1.6, [0.3, 0.46, 0.4]], [atX - side * 0.5, atY - 1, z, 5.4, [0.035, 0.085, 0.066]]);
    }
    // Low fluted panels, and rock that has come through the wall.
    const panels = amount(12, 9, 5);
    for (let index = 0; index < panels; index += 1) {
      const z = 60 + (index + 0.5) * (43 / panels);
      if (Math.abs(z - CAVE.z) > 14.4 && z < SIDE_BALCONY.near) {
        batch("trim").box(0.5, 6.4 + (index % 3) * 0.7, 2.1, { at: [x - side * 0.7, FLOOR + 3, z], colour: 0x64725f, strip: ["flutes", "pocked", "frieze"][index % 3] });
      }
    }
    for (const z of [60.4, 62.4, 64.6, 91, 92.6]) {
      slab([X + side * (21.4 + random() * 1.6), FLOOR - 0.6, z + random()], [1.4 + random() * 1.8, 2.4 + random() ** 2 * 7, 1.4 + random()], side * -1.57 + (random() - 0.5) * 0.8, 0x364038, { name: "flagstone", lean: (random() - 0.5) * 0.2, shine: 0.5 });
    }
    // The border between the smooth sand and the pitted ground: a strip of carved slabs.
    let z = 62;
    while (z < 93) {
      const span = 1.7 + random() * 1.5;
      if (random() > 0.16) {
        batch("trim").box(1.15, 0.3, span - 0.12, { at: [X + side * (16.9 + (random() - 0.5) * 0.14), FLOOR + 0.02 + (random() - 0.5) * 0.06, z + span / 2], turn: [(random() - 0.5) * 0.03, (random() - 0.5) * 0.04, 0], colour: 0x7d8b76, strip: ["frieze", "flutes", "lips"][Math.floor(random() * 3)] });
      }
      z += span;
    }
  }
}

// The wall opposite the door: broad worn stairs between bowed buttresses, a low
// balcony on both sides, and a landing with a lit niche and a carved boss. Where
// the landing leads is in no picture, so its wall is closed.
function addStairs(builder, glows) {
  const { batch, carvedBar, bar, net, doorway, boulder, slab, random, amount, THREE, kit } = builder;
  const trim = batch("trim");
  const stone = batch("flagstone");
  const { half, from, to, rise, steps } = STAIRS;
  const back = GREEN.near;
  const top = FLOOR + rise;
  const tall = GREEN.tall + 4;
  stone.box(GREEN.half * 2 + 2, tall, 1, { at: [X, FLOOR - 1 + tall / 2, back + 0.6], colour: 0x4c5a50, shine: 0.7 });

  const deep = (to - from) / steps;
  for (let step = 0; step < steps; step += 1) {
    const high = ((step + 1) / steps) * rise;
    const z = from + step * deep;
    // Each step goes on under the next one, and no two are worn alike.
    const bent = (random() - 0.5) * 0.03;
    stone.box(half * 2 - 0.5, 0.5, deep + 0.5, { at: [X, FLOOR + high - 0.25, z + deep / 2 + 0.25], turn: [0, 0, bent * 0.2], colour: [0x93a088, 0x8a987f, 0x9ba88f][step % 3] });
    trim.box(half * 2 - 0.4, 0.22, 0.12, { at: [X, FLOOR + high - 0.13, z - 0.03], colour: 0x74826e, strip: ["lips", "frieze"][step % 2] });
  }
  // The landing, with broken stone on it.
  stone.box(GREEN.half * 2, 0.6, back - to + 0.4, { at: [X, top - 0.32, (back + to) / 2 + 0.1], colour: 0x8a987f });
  for (const [aside, z, size] of [[-5.4, 99.4, 0.5], [-4.6, 98.6, 0.28], [5.6, 98.7, 0.42], [-2, 102.7, 0.6], [6.2, 100.6, 0.7]]) {
    boulder([X + aside, top, z], size, 0x74826e, "rock");
  }
  for (const [aside, height, z] of [[-6.4, 1.9, 101.8], [-5.2, 1.2, 102.4], [6.9, 2.4, 102.6]]) {
    slab([X + aside, top - 0.3, z], [1.3, height, 0.8], Math.PI + aside * 0.06, 0x66756a, { name: "slate", lean: 0.1 });
  }

  // The niche: smooth and pale, with a torch at the height of a head.
  const niche = X + 2.9;
  const nicheHalf = 1.5;
  net("plaster", amount(14, 10, 7), amount(10, 7, 5), (across, up) => {
    const angle = Math.PI * across;
    const rounding = Math.sqrt(Math.max(0, 1 - Math.max(0, (up - 0.62) / 0.38) ** 2));
    return [niche - Math.cos(angle) * nicheHalf * rounding, top - 0.05 + up * 5.4, back - 0.12 - 1.35 + Math.sin(angle) * 1.3 * rounding];
  }, [niche, top + 2, back - 5], { colour: 0xb4bfa6, worn: 0.15, shine: -1 });
  for (const edge of [-1, 1]) {
    carvedBar([[niche + edge * 2, top - 0.2, back - 1.3], [niche + edge * 1.8, top + 3.6, back - 1.3], [niche + edge * 0.9, top + 5.9, back - 1.2], [niche, top + 6.6, back - 1.1]], TO_FAR, { wide: [0.5, 0.42, 0.42, 0.42], deep: 0.7, colour: 0x8d9a86, trimColour: PALE, band: 0.14 });
  }
  const torch = [niche, top + 1.75, back - 1.1];
  bar("trim", [[niche, top, back - 0.6], [niche, top + 1.2, back - 0.75], [niche, top + 1.62, back - 1.1]], [1, 0, 0], { wide: [0.14, 0.1, 0.2], deep: [0.14, 0.1, 0.2], colour: DARK, strip: "flutes" });
  for (let flame = 0; flame < 4; flame += 1) {
    batch("shine").add(new THREE.ConeGeometry(0.07, 0.42 + flame * 0.07, 5, 1), { at: [torch[0] + (flame - 1.5) * 0.08, torch[1] + 0.16, torch[2] + (flame % 2) * 0.07], turn: [0, 0, (1.5 - flame) * 0.16], colour: 0xd8fff2, worn: 0 });
  }
  glows.push([torch[0], torch[1] + 0.2, torch[2] - 0.2, 2.6, [0.5, 0.85, 0.72]], [torch[0], torch[1] + 1, torch[2] - 0.4, 5.5, [0.09, 0.17, 0.14]]);

  // Beside it a carved boss stands out of the wall, with round, dimly lit holes.
  const boss = X - 2.9;
  addTurnedFlat(builder, [boss, top + 3.2, back - 0.1]);
  for (const [across, up, size] of [[-1.05, 0.9, 0.42], [1.05, 0.9, 0.42], [0, -0.1, 0.34], [-0.75, -1.2, 0.28], [0.75, -1.2, 0.28], [0, 1.9, 0.24]]) {
    const at = [boss + across, top + 3.2 + up, back - 0.18 - 1.15 * Math.sqrt(Math.max(0, 1 - (across / 2) ** 2 - (up / 2.9) ** 2))];
    trim.hoop(size, 0.09, 14, { at, colour: 0x93a088 });
    batch("shine").add(new THREE.CircleGeometry(size, 12), { at: [at[0], at[1], at[2] + 0.02], turn: [0, Math.PI, 0], colour: 0x1d2c22, worn: 0.6 });
  }

  for (const side of [-1, 1]) {
    // A bowed buttress on each side of the stairs, and the slanting edge beside them.
    const x = X + side * (half + 0.55);
    carvedBar([[x + side * 3.4, FLOOR - 0.6, 88.4], [x + side * 1.5, FLOOR + 1.9, 89.4], [x + side * 0.5, FLOOR + 5, 90.6], [x + side * 0.2, FLOOR + 10, 91.6], [x + side * 0.6, FLOOR + 19, 92.4], [x + side * 0.9, GREEN.tall + 2, 93]], TO_FAR, { wide: [1.1, 1, 0.85, 0.75, 0.9, 1.1], deep: [1.1, 1.1, 1, 0.9, 0.9, 0.9], colour: 0x93a088, trimColour: PALE, isBothSides: true });
    bar("plaster", [[x - side * 0.3, FLOOR - 0.4, from - 0.2], [x - side * 0.3, top - 0.3, to + 0.3], [x - side * 0.3, top - 0.3, back]], [1, 0, 0], { wide: 0.5, deep: 0.55, colour: 0x7f8d78 });
    bar("trim", [[x - side * 0.3, FLOOR + 0.2, from - 0.2], [x - side * 0.3, top + 0.3, to + 0.3], [x - side * 0.3, top + 0.3, back]], [1, 0, 0], { wide: 0.6, deep: 0.13, colour: 0x8a987f, strip: "frieze" });
    // The wall under that edge.
    const under = new THREE.Shape([new THREE.Vector2(0, -1), new THREE.Vector2(back - from, -1), new THREE.Vector2(back - from, rise), new THREE.Vector2(to - from, rise), new THREE.Vector2(0, 0)]);
    stone.add(new THREE.ExtrudeGeometry(under, { depth: 0.3, bevelEnabled: false }), { at: [x - side * 0.3 + 0.15, FLOOR - 0.35, from], turn: [0, -Math.PI / 2, 0], colour: 0x66756a, shine: 0.5 });

    // The low balcony: a thick broken slab with a carved front, dark under it.
    const inner = X + side * SIDE_BALCONY.inner;
    const outer = X + side * GREEN.half;
    const span = Math.abs(outer - inner);
    const middle = (inner + outer) / 2;
    const near = SIDE_BALCONY.near;
    const high = SIDE_BALCONY.top;
    stone.box(span, 0.7, back - near, { at: [middle, high - 0.35, (back + near) / 2], colour: 0x9aa690 });
    trim.box(span, 0.34, 0.8, { at: [middle, high + 0.05, near], colour: PALE, strip: "lips" });
    trim.box(span, 0.95, 0.4, { at: [middle, high - 0.6, near + 0.05], colour: STONE, strip: "frieze" });
    trim.box(span, 0.4, 0.9, { at: [middle, high - 1.25, near + 0.4], colour: DARK, strip: "lips" });
    batch("plaster").box(span, 0.6, 4, { at: [middle, high - 2.1, near + 2.2], turn: [0.45, 0, 0], colour: DARK, shine: 0.6 });
    for (let index = 0; index < 4; index += 1) {
      slab([inner + side * (1.6 + index * 4 + random()), FLOOR - 0.5, near + 2.4 + random()], [2.2 + random(), 3 + random(), 1.2], Math.PI + (random() - 0.5) * 0.6, BLADE, { name: "slate", lean: 0.05, shine: 0.6 });
    }
    addTurned(kit, trim, [X + side * 13.6, 0, near + 2.8], [[2.3, high, "lips"], [2.2, high + 0.3, "flutes"], [1.5, high + 1.2, "frieze"], [1.3, high + 2.4], [0.1, high + 2.2]], 8, 3, { colour: STONE });
    // Broken edges, and a shut doorway over it.
    for (let index = 0; index < 5; index += 1) {
      boulder([inner + side * (1 + random() * 13), high, near + 0.4 + random() * 1.4], 0.2 + random() * 0.35, 0x8a987f, "rock");
    }
    doorway([X + side * 18.4, high, back + 0.08], Math.PI, [2.4, 4], 2, { hollow: 0x1b2a20, frame: 0x8a987f });
    carvedBar([[X + side * 12, high - 0.4, 102.8], [X + side * 12, 9, 102.8], [X + side * 10, 16, 102.8], [X + side * 9.4, 32, 102.8]], TO_FAR, { wide: [1.1, 1.1, 1.2, 1.7], deep: 1, colour: 0x7f8d78, trimColour: STONE });
    carvedBar([[X + side * 22, high - 0.4, 103.2], [X + side * 21, 8, 103.2], [X + side * 14.6, 18, 103.2], [X + side * 11, 30, 103.2]], TO_FAR, { wide: 0.9, deep: 0.8, colour: 0x74826e, trimColour: STONE });
  }
}

// A round boss that bulges out of the wall at `place` towards the door.
function addTurnedFlat(builder, place) {
  const { net, amount, batch } = builder;
  net("plaster", amount(22, 16, 12), amount(6, 5, 4), (across, out) => {
    const angle = across * Math.PI * 2;
    const reach = 0.02 + out;
    return [place[0] + Math.cos(angle) * reach * 2, place[1] + Math.sin(angle) * reach * 2.9, place[2] - 1.15 * Math.sqrt(Math.max(0, 1 - out * out * 0.98))];
  }, [place[0], place[1], place[2] - 8], { colour: 0x8d9a86, shine: 0.6 });
  batch("trim").hoop(1, 0.13, amount(30, 24, 18), { at: [place[0], place[1], place[2] - 0.12], size: [2.08, 2.98, 1], colour: PALE });
}

// The plate, the blades, the tall lamp pillars and what grows and lies about.
function addFloorThings(builder, glows) {
  const { batch, blade, pipes, carvedBar, brightShards, boulder, scatter, random, amount, ground, groundWithPiece, kit } = builder;
  // Smooth sand in the middle, and pitted ground like a sponge by the walls and in the caves.
  function kindAt(x, z) {
    const aside = Math.abs(x - X);
    return Math.max(smooth(15.8, 17.6, aside), smooth(8.6, 9.6, aside) * (1 - smooth(57, 60, z)) * 0.8, smooth(0.3, 0.9, doorDampAt(x, z)) * 1.55);
  }
  function isIn(x, z) {
    const aside = Math.abs(x - X);
    return aside < GREEN.half + 1.4 || (aside < CAVE.slats + 0.8 && Math.abs(z - CAVE.z) < 13);
  }
  function toneAt(x, z) {
    return 1 - 0.9 * doorDampAt(x, z);
  }
  const colour = 0x97ab98;
  const area = [X - 27, X + 27, GREEN.far, GREEN.near];
  const cell = amount(1.1, 1.5, 2.2);
  function heightAt(x, z) {
    return sandAt(x, z) - 0.03;
  }
  // The net is finer round the water.
  groundWithPiece("flagstone", area, cell, heightAt, colour, [SLIT.x - 5.2, SLIT.x + 5.2, GREEN.far, 59.4], { isIn, kindAt, toneAt });
  // Water stands in the dark patch before the door, and small dark leaves grow round it.
  ground("flagstone", [SLIT.x - 5.6, SLIT.x + 5.6, DOOR_POOL.z - 3.9, DOOR_POOL.z + 3.9], 1.4, () => { return DOOR_POOL.water; }, 0x0c100c, { kindAt() { return 3; } });
  scatter("crystal", amount(420, 230, 70), (next) => {
    const angle = next() * Math.PI * 2;
    const out = 0.95 + next() * 0.45;
    return [SLIT.x + Math.cos(angle) * DOOR_POOL.wide * out, DOOR_POOL.z + Math.sin(angle) * DOOR_POOL.deep * out];
  }, sandAt, [0x1d2a1f, 0x2b3a2b, 0x3a4a34], 0.55);
  scatter("grass", amount(200, 110, 0), (next) => {
    const angle = next() * Math.PI * 2;
    const out = 0.9 + next() * 0.5;
    return [SLIT.x + Math.cos(angle) * DOOR_POOL.wide * out, DOOR_POOL.z + Math.sin(angle) * DOOR_POOL.deep * out];
  }, sandAt, [0x243322, 0x33452c]);
  const middle = [DISC.x, 0, DISC.z];
  addFloor(kit, batch("flagstone"), [DISC.x, DISC.top, DISC.z], 5, { colour: 0xc2d0bd, shine: -1 });
  batch("trim").hoop(2.05, 0.05, 60, { at: [DISC.x, DISC.top, DISC.z], turn: [Math.PI / 2, 0, 0], colour: 0x2a352c, worn: 0.1, shine: -1 });
  addTurned(kit, batch("trim"), middle, [[6.1, DISC.top - 0.24, "pocked"], [6, DISC.top - 0.05, "lips"], [5.75, DISC.top - 0.01, "frieze"], [5.3, DISC.top - 0.1, "lips"], [4.96, DISC.top + 0.02]], 84, 3, { colour: 0x6d7a68, shine: -1 });
  addTurned(kit, batch("flagstone"), middle, [[8.8, FLOOR - 0.1], [8.3, DISC.top - 0.24], [6, DISC.top - 0.16]], 60, 7, { colour: 0x9fb39f });

  for (const side of [-1, 1]) {
    // The great black blades, with their broken pipes and shining crystals.
    const at = [X + side * 7.6, FLOOR - 0.2, 67.2];
    const turn = side * -0.78;
    blade(at, turn, { height: 9.2, top: 1.15, foot: 3.5, outward: side, colour: BLADE, shine: 1.7, sides: ["flutes", "lips"] });
    const way = [side * Math.cos(turn), -side * Math.sin(turn)];
    pipes([at[0] + way[0] * 3.3, FLOOR - 0.3, at[2] + way[1] * 3.3], [at[0] + way[0] * 5.4, FLOOR - 0.3, at[2] + way[1] * 5.4], amount(9, 7, 5), [1, 3.4], BLADE, 1.7);
    const crystals = [at[0] + way[0] * 2.6 - side * 0.6, sandAt(at[0], at[2]), at[2] + way[1] * 2.6 + 0.7];
    brightShards(crystals, amount(11, 8, 5), 0.78, 0xe8c27a);
    glows.push([crystals[0], crystals[1] + 0.6, crystals[2], 1.7, [0.42, 0.36, 0.14]]);
    // A pale one on each side of the plate, cut off aslant.
    const pale = [X + side * 9.4, FLOOR - 0.2, 77.4];
    blade(pale, side * -1.05, { height: 7.6, top: 0.95, foot: 2.3, outward: side, colour: 0x8fa088, skin: "flagstone" });
    pipes([pale[0] + side * 1.9, FLOOR - 0.3, pale[2] + 1.9], [pale[0] + side * 3.4, FLOOR - 0.3, pale[2] + 3.6], amount(6, 5, 4), [0.6, 2], 0x7d8b76);
    // The pillars with a lamp half way up, and a fan of ribs above it.
    const pillar = X + side * 13.8;
    carvedBar([[pillar + side * 0.5, FLOOR - 0.5, 63.4], [pillar + side * 0.4, 4.4, 63.4], [pillar - side * 0.6, 7.4, 63.4], [pillar - side * 0.6, 20, 63.4], [pillar + side * 0.4, 31, 63.4]], TO_NEAR, { wide: [1.25, 1.1, 1, 1, 1.4], deep: [1.2, 1.1, 1, 0.9, 0.9], colour: 0x6f7d69, trimColour: 0x8a987f, isBothSides: true });
    for (let rib = 0; rib < 7; rib += 1) {
      batch("trim").box(0.24, 4.2 - rib * 0.3, 1.5, { at: [pillar + side * (0.9 + rib * 0.26), 18.6 + rib * 0.42, 63.4], turn: [0, 0, side * -0.2], colour: 0x66745f, strip: "pocked" });
    }
    batch("shine").box(0.16, 0.7, 0.16, { at: [pillar - side * 0.6, 13.2, 64.6], colour: 0xfff0b8, worn: 0 });
    glows.push([pillar - side * 0.6, 13.2, 64.8, 1.5, [0.42, 0.47, 0.17]]);
  }
  // A few straight black bars lie on the sand to the right of the door.
  for (const [aside, z, long, turn] of [[5.4, 61.2, 2.3, 0.2], [6.9, 63.1, 1.9, -0.35], [7.1, 62.4, 1.9, 0.3], [4.2, 63.6, 1.2, 0.9]]) {
    batch("trim").box(long, 0.16, 0.2, { at: [X + aside, sandAt(X + aside, z) + 0.05, z], turn: [0, turn, (random() - 0.5) * 0.05], colour: 0x27302a, strip: "lips", shine: 2 });
  }
  // Rubble and grass have gathered round the plate.
  function besidePlate(next) {
    const angle = next() * Math.PI * 2;
    const out = 6.25 + next() ** 1.7 * 3;
    const [x, z] = [DISC.x + Math.cos(angle) * out, DISC.z + Math.sin(angle) * out];
    if (Math.sin(angle * 3 + 1) + next() * 1.3 < 0.2) {
      return null;
    }
    return [x, z];
  }
  function plateGround(x, z) {
    const away = Math.hypot(x - DISC.x, z - DISC.z);
    return Math.max(sandAt(x, z), DISC.top - 0.2 - Math.max(0, away - 6) * 0.05);
  }
  scatter("grass", amount(620, 330, 90), besidePlate, plateGround, [0x5c7a4c, 0x4c6a44, 0x71885a]);
  scatter("crystal", amount(420, 220, 60), besidePlate, plateGround, [0x6f8f74, 0x52695a], 0.6);
  const crumbs = amount(60, 38, 14);
  for (let index = 0; index < crumbs; index += 1) {
    const place = besidePlate(random);
    if (place !== null) {
      boulder([place[0], plateGround(...place), place[1]], 0.07 + random() ** 3 * 0.42, 0x4c5c50, "rock");
    }
  }
  function openGround(next) {
    const x = LEFT + 1 + next() * (RIGHT - LEFT - 2);
    const z = 54 + next() * 38;
    const away = Math.hypot(x - DISC.x, z - DISC.z);
    if (away < DISC.skirt || (away > DISC.skirt + 4 && next() < 0.45) || Math.abs(x - X) < 1.6 || doorPoolAt(x, z) > 0.1 || (z > 84 && Math.abs(x - X) < 11)) {
      return null;
    }
    return [x, z];
  }
  scatter("crystal", amount(1300, 620, 110), openGround, sandAt, [0x7f8f78, 0x5f6f5a, 0x9aa58a], 0.62);
  scatter("grass", amount(700, 340, 80), openGround, sandAt, [0x4c5a3c, 0x66734c, 0x3b4630]);
  const stones = amount(34, 22, 9);
  for (let index = 0; index < stones; index += 1) {
    const place = openGround(random);
    if (place !== null) {
      boulder([place[0], sandAt(...place), place[1]], 0.16 + random() ** 3 * 1.1, 0x59675a);
    }
  }
}

// Builds the hall. Returns { group, stone, update(seconds), dispose() }.
export async function createGreenHall({ kit, quality, renderer, rest }) {
  const { THREE } = kit;
  const group = new THREE.Group();
  group.position.set(0, SHIFT.y, SHIFT.z);
  const stone = createStone(kit, quality, lookInPlace());
  const builder = Object.assign(createBuilder(kit, quality, 7200), { kit });
  const glows = [];
  for (const step of [addDoorWall, addSideWalls, addStairs, addFloorThings]) {
    step(builder, glows);
    await rest();
  }
  for (const side of [-1, 1]) {
    addOverhang(builder, side, glows);
  }
  await rest();
  // The roof only shows from below, so that you can look in from above.
  builder.batch("flagstone").add(new THREE.PlaneGeometry(GREEN.half * 2, GREEN.near - GREEN.far), { at: [X, GREEN.tall - 0.1, (GREEN.near + GREEN.far) / 2], turn: [Math.PI / 2, 0, 0], colour: 0x3c473d });
  builder.finish(group, stone);
  group.add(stone.makeGlows(glows));
  await rest();
  stone.drawSight(renderer, group);

  const film = stone.own(new THREE.ShaderMaterial({
    uniforms: Object.assign({ uMoment: { value: 0 }, uGrain: { value: stone.clouds } }, stone.mist),
    vertexShader: "varying vec3 vPlace; varying vec3 vOwn; void main() { vec4 place = modelMatrix * vec4(position, 1.0); vPlace = place.xyz; vOwn = normal; gl_Position = projectionMatrix * viewMatrix * place; }",
    fragmentShader: FILM_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));
  const sheet = stone.own(new THREE.PlaneGeometry(SLIT.half * 2, SLIT.top - FLOOR));
  sheet.applyMatrix4(new THREE.Matrix4().setPosition(SLIT.x, (SLIT.top + FLOOR) / 2, 51.7));
  const door = new THREE.Mesh(sheet, film);
  door.renderOrder = 7;
  group.add(door);

  // The light in the plate, and what rises from it.
  const moment = film.uniforms.uMoment;
  const plain = "varying vec3 vPlace; varying vec3 vOwn; void main() { vec4 place = modelMatrix * vec4(position, 1.0); vPlace = place.xyz; vOwn = normal; gl_Position = projectionMatrix * viewMatrix * place; }";
  function addLight(shape, fragmentShader, y) {
    stone.own(shape);
    shape.applyMatrix4(new THREE.Matrix4().setPosition(DISC.x, y, DISC.z));
    const material = stone.own(new THREE.ShaderMaterial({
      uniforms: Object.assign({ uMoment: moment, uGrain: { value: stone.clouds } }, stone.mist),
      vertexShader: plain, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    }));
    const mesh = new THREE.Mesh(shape, material);
    mesh.renderOrder = 5;
    group.add(mesh);
  }
  const flat = new THREE.CircleGeometry(6, 48);
  flat.applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
  addLight(flat, PLATE_FRAGMENT, DISC.top + 0.06);
  addLight(new THREE.CylinderGeometry(5.6, 5.55, 1.5, 48, 1, true), WISP_FRAGMENT, DISC.top + 0.75);

  return {
    group,
    stone,
    update(seconds) {
      film.uniforms.uMoment.value = seconds;
    },
    dispose() {
      stone.dispose();
    },
  };
}
