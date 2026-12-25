// Explore: the green hall before the Warpriest's, where the raid's totems are
// charged: the tall slit door with its crackling film, the round plate, the
// black blades and the bent buttresses, after pictures of the real one. Its far
// end, towards the Portico, is in no picture and is made to match.
import { addFloor, addTurned } from "../../play/warpriest-scene-hall.js";
import { createBuilder } from "./warpriest-builder.js";
import { BALCONY, DISC, FLOOR, GREEN, PASSAGE, SLIT, WAY_IN, sandAt } from "./warpriest-plan.js";
import { createStone, MIST } from "./warpriest-stone.js";

const X = GREEN.x;
const LEFT = GREEN.x - GREEN.half;
const RIGHT = GREEN.x + GREEN.half;
const PALE = 0xb4bfa6;
const STONE = 0x8d9a86;
const DARK = 0x56645a;
const BLADE = 0x3a453d;
// Which way a bar faces: to the way in, to the door, to the right, to the left.
const TO_NEAR = [-1, 0, 0];
const TO_FAR = [1, 0, 0];

const LOOK = {
  great: { at: [1.5, 14, 55.4], aim: [1.5, -6, 79], wide: 128, light: [1.9, 3.35, 2.15] },
  lamps: [
    { at: [-3.4, -1.2, 53.4], light: [2.6, 2.7, 1.1], reach: 11 },
    { at: [6.4, -1.2, 53.4], light: [2.6, 2.7, 1.1], reach: 11 },
    { at: [1.5, 15, 65], light: [0.55, 0.85, 0.5], reach: 27 },
    { at: [-12.6, 13.2, 64.9], light: [0.34, 0.48, 0.16], reach: 9 },
    { at: [15.6, 13.2, 64.9], light: [0.34, 0.48, 0.16], reach: 9 },
    { at: [-11.4, -1.8, 73.6], light: [2.4, 2.5, 1.2], reach: 6 },
    { at: [14.4, -1.8, 73.6], light: [2.4, 2.5, 1.2], reach: 6 },
    { at: [1.5, 4, 113], light: [1.5, 1.7, 1.3], reach: 24 },
  ],
  walls: [GREEN.x, (GREEN.near + GREEN.far) / 2, GREEN.half, (GREEN.near - GREEN.far) / 2],
  above: [0.05, 0.105, 0.08],
  below: [0.022, 0.05, 0.037],
  mist: [0.015, 0.044, 0.035],
  mistHigh: [0.008, 0.022, 0.017],
  density: 0.017,
  grey: 0.78,
  glow: { at: [1.5, 13.5, 54], light: [0.47, 0.67, 0.27], wide: 2.4 },
};

// The film in the door: dark, with large soft patches of pale light that drift over it,
// thick at its head and thin where the tower's lamp shines through.
const FILM_FRAGMENT = `
  varying vec3 vPlace;
  varying vec3 vOwn;
  uniform float uMoment;
  ${MIST}
  float hashAt(vec2 cell) {
    return fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
  }
  float bumps(vec2 at) {
    vec2 cell = floor(at);
    vec2 part = fract(at);
    part = part * part * (3.0 - 2.0 * part);
    return mix(mix(hashAt(cell), hashAt(cell + vec2(1.0, 0.0)), part.x), mix(hashAt(cell + vec2(0.0, 1.0)), hashAt(cell + vec2(1.0, 1.0)), part.x), part.y);
  }
  // Patches of uneven size with torn edges: 0 between them and 1 inside.
  float patches(vec2 at, float need) {
    vec2 bend = vec2(bumps(at * 0.9 + uMoment * 0.07), bumps(at * 0.9 + 31.0 - uMoment * 0.05)) - 0.5;
    vec2 torn = vec2(bumps(at * 4.6 + 5.0), bumps(at * 4.6 + 47.0)) - 0.5;
    vec2 spot = at * vec2(1.9, 1.5) + bend * 2.6 + torn * 0.6 + vec2(0.0, uMoment * 0.03);
    float field = bumps(spot) * 0.56 + bumps(spot * 2.3 + 13.0) * 0.29 + bumps(spot * 5.1 + 29.0) * 0.15;
    return smoothstep(need, need + 0.11, field);
  }
  void main() {
    vec2 at = vPlace.xy;
    // How high in the door, from 0 to 1.
    float up = (at.y + 3.0) / 21.4;
    // Thick over the head and the foot of the door, thin between them.
    float fromMiddle = (up - 0.62) / 0.16;
    float need = 0.53 + 0.1 * exp(-fromMiddle * fromMiddle) - 0.12 * smoothstep(0.84, 1.0, up) - 0.03 * smoothstep(0.42, 0.1, up);
    float whole = patches(at, need);
    float heart = patches(at, need + 0.09);
    float specks = smoothstep(0.8, 0.9, bumps(at * 6.3 + uMoment * 0.12)) * smoothstep(0.35, 0.65, bumps(at * 0.7 + 71.0));
    float light = whole * (0.3 + 0.5 * heart) + specks * 0.2;
    vec3 colour = mix(vec3(0.16, 0.31, 0.36), vec3(0.56, 0.76, 0.8), heart) * light * 1.05 + vec3(0.002, 0.012, 0.012);
    // The tower's lamp far behind it spreads in the film, where the line to it goes through.
    if (cameraPosition.z > 52.0) {
      vec3 lamp = vec3(5.6, 36.0, -41.0);
      vec3 hit = mix(cameraPosition, lamp, (cameraPosition.z - vPlace.z) / (cameraPosition.z - lamp.z));
      float away = length(at - hit.xy);
      colour += vec3(1.0, 0.72, 0.36) * (exp(-away * away * 9.0) * 1.6 + exp(-away * 1.9) * 0.3);
    }
    gl_FragColor = vec4(colour, 0.91 + 0.08 * whole);
  }
`;

// The wall with the door in it, as thick as the slit is long, and the steps.
function addDoorWall(builder) {
  const { batch, carvedBar, random, amount } = builder;
  const deep = GREEN.far - SLIT.far - 1;
  const middle = SLIT.far + 1 + deep / 2;
  const slitLeft = SLIT.x - SLIT.half;
  const slitRight = SLIT.x + SLIT.half;
  const tall = GREEN.tall + 4;
  const plaster = batch("flagstone");
  plaster.box(slitLeft - LEFT, tall, deep, { at: [(slitLeft + LEFT) / 2, FLOOR - 1 + tall / 2, middle], colour: 0xa3b096 });
  plaster.box(RIGHT - slitRight, tall, deep, { at: [(slitRight + RIGHT) / 2, FLOOR - 1 + tall / 2, middle], colour: 0xa3b096 });
  plaster.box(SLIT.half * 2, GREEN.tall - SLIT.top, deep, { at: [SLIT.x, (GREEN.tall + SLIT.top) / 2, middle], colour: 0xa3b096 });
  // The slit is lined with fluted panels, and goes up by steps.
  for (const side of [-1, 1]) {
    for (let panel = 0; panel < 4; panel += 1) {
      batch("trim").box(0.16, SLIT.top - FLOOR, 2.3, { at: [SLIT.x + side * (SLIT.half - 0.02), (SLIT.top + FLOOR) / 2, 42.5 + panel * 2.75], colour: DARK, strip: ["flutes", "pocked"][panel % 2] });
    }
  }
  for (let step = 0; step < 9; step += 1) {
    const top = -(step + 0.5) / 3;
    batch("flagstone").box(SLIT.half * 2, 2, 1.04, { at: [SLIT.x, top - 1, 42.5 + step], colour: 0x93a090 });
  }
  batch("flagstone").box(SLIT.half * 2, 1.4, 2.2, { at: [SLIT.x, -0.7, 41], colour: 0x93a090 });

  // The frame: pale, spreading at its foot, with rows of small signs that shine.
  for (const side of [-1, 1]) {
    const x = SLIT.x + side * (SLIT.half + 0.78);
    carvedBar([[x + side * 2.1, FLOOR - 1.4, 52.3], [x + side * 0.9, FLOOR + 1.6, 52.3], [x + side * 0.25, FLOOR + 4.4, 52.3], [x, FLOOR + 8, 52.3], [x, SLIT.top + 0.9, 52.3]], TO_NEAR, { wide: [2.5, 1.7, 1, 0.78, 0.74], deep: 0.5, colour: 0xc6cfb4, trimColour: PALE, band: 0.18 });
    for (let sign = 0; sign < 14; sign += 1) {
      const y = FLOOR + 3.2 + sign * 1.16;
      const bars = 2 + Math.floor(random() * 2);
      for (let bar = 0; bar < bars; bar += 1) {
        batch("shine").box(0.24 - (bar % 2) * 0.1, 0.03, 0.02, { at: [x - side * 0.1, y + bar * 0.09, 52.84], turn: [0, 0, (bar % 2) * 1.2], colour: 0x9fc09a, worn: 0 });
      }
    }
  }
  const trim = batch("trim");
  trim.box(8, 1.1, 1.5, { at: [SLIT.x, SLIT.top + 0.62, 52.4], colour: PALE, strip: "frieze" });
  trim.box(9.4, 0.45, 2, { at: [SLIT.x, SLIT.top + 1.4, 52.5], colour: STONE, strip: "lips" });
  // The boss over it, like a lantern of stone.
  addTurned(builder.kit, trim, [SLIT.x, 0, 53.1], [[0.2, 18.6], [0.7, 19.2, "lips"], [1.1, 19.8, "frieze"], [1.75, 22.2, "lips"], [1.85, 22.8, "flutes"], [1.1, 26.4, "lips"], [1.4, 27], [1, 33]], 8, 3, { colour: STONE });

  // Pitted rock shows through the plaster in patches.
  for (const side of [-1, 1]) {
    for (let index = 0; index < 9; index += 1) {
      const x = X + side * (7.4 + random() * 13);
      const y = 10 + random() * 14;
      builder.slab([x, y - 3, 51.6], [2.4 + random() * 3, 4 + random() * 5, 1.4], (random() - 0.5) * 0.3, 0x7d8b76, { name: "rock", lean: 0.05 });
    }
  }

  // Bent buttresses by the door: up, away from it, and up again.
  for (const side of [-1, 1]) {
    const x = X + side * 6.3;
    carvedBar([[x, FLOOR - 0.5, 54.4], [x, 6.6, 54.4], [x + side * 2.6, 11, 54.4], [x + side * 6.2, 17.4, 54.2], [x + side * 7.4, 24, 54], [x + side * 7.4, 32, 54]], TO_NEAR, { wide: [0.85, 0.95, 1, 1.6, 2.3, 2.5], deep: [1, 1, 0.9, 0.9, 0.9, 0.9], colour: 0xa2ae94, trimColour: PALE, band: 0.26 });
  }

  // Balconies on both sides of it, with niches above and dark arches below.
  for (const side of [-1, 1]) {
    const inner = X + side * BALCONY.inner;
    const outer = X + side * GREEN.half;
    const span = Math.abs(outer - inner);
    const x = (inner + outer) / 2;
    const z = (GREEN.far + BALCONY.near) / 2;
    const run = BALCONY.near - GREEN.far;
    batch("flagstone").box(span, 0.6, run, { at: [x, BALCONY.top - 0.3, z], colour: 0x9aa690 });
    trim.box(span, 0.3, 0.7, { at: [x, BALCONY.top + 0.06, BALCONY.near], colour: PALE, strip: "lips" });
    trim.box(span, 0.95, 0.4, { at: [x, BALCONY.top - 0.55, BALCONY.near], colour: STONE, strip: "frieze" });
    trim.box(span, 0.35, 0.8, { at: [x, BALCONY.top - 1.2, BALCONY.near - 0.2], colour: DARK, strip: "lips" });
    batch("plaster").box(span, 0.5, 3, { at: [x, BALCONY.top - 1.9, BALCONY.near - 1.7], turn: [-0.5, 0, 0], colour: DARK });
    for (let pier = 0; pier < 4; pier += 1) {
      const at = inner + side * (1 + pier * 4.9);
      trim.box(1, 4.6, 1.1, { at: [at, FLOOR + 1.9, BALCONY.near - 1.6], turn: [0.08, 0, 0], colour: 0x75836f, strip: "flutes" });
    }
    for (const [offset, wide] of [[4, 1.5], [11, 1.5]]) {
      const at = inner + side * offset;
      batch("plaster").box(wide * 2, 3.2, 0.2, { at: [at, BALCONY.top + 2.5, 52.06], colour: 0x1b2a20 });
      for (let frame = 0; frame < 2; frame += 1) {
        const reach = wide + 0.3 + frame * 0.45;
        for (const edge of [-1, 1]) {
          trim.box(0.45, 4.1 + frame, 0.5 + frame * 0.3, { at: [at + edge * reach, BALCONY.top + 2.2 + frame * 0.35, 52.2 + frame * 0.12], colour: 0x8a987f, strip: ["lips", "frieze"][frame] });
        }
        trim.box(reach * 2 + 0.45, 0.45, 0.5 + frame * 0.3, { at: [at, BALCONY.top + 4.4 + frame * 0.7, 52.2 + frame * 0.12], colour: 0x8a987f, strip: ["lips", "frieze"][frame] });
      }
    }
    // A flared block with a broken top stands on each.
    addTurned(builder.kit, trim, [X + side * 17.4, 0, 56.4], [[2.7, BALCONY.top, "lips"], [2.6, BALCONY.top + 0.3, "flutes"], [1.8, BALCONY.top + 1.3, "frieze"], [1.55, BALCONY.top + 2.7], [0.1, BALCONY.top + 2.5]], 8, 3, { colour: BLADE });
    const crown = amount(9, 7, 4);
    for (let index = 0; index < crown; index += 1) {
      const angle = (index / crown) * 6.28;
      trim.box(0.5, 0.5 + random() * 0.9, 0.3, { at: [X + side * 17.4 + Math.cos(angle) * 1.4, BALCONY.top + 2.8, 56.4 + Math.sin(angle) * 1.4], turn: [0, -angle, 0], colour: BLADE, strip: "pocked" });
    }
  }
}

// The side walls lean in to the roof like the two sides of a tent, with great
// beams across them. Low down, the passages to the sword rooms open.
function addSideWalls(builder) {
  const { batch, carvedBar, slab, random, bar, amount } = builder;
  const passageFar = 78 - PASSAGE.half;
  const passageNear = 78 + PASSAGE.half;
  const mouth = FLOOR + PASSAGE.tall;
  const knee = 6;
  for (const side of [-1, 1]) {
    const x = X + side * (GREEN.half + 0.5);
    const wall = 0x7f8d78;
    batch("plaster").box(1, knee + 6, passageFar - GREEN.far, { at: [x, (knee + FLOOR) / 2 - 1.5, (passageFar + GREEN.far) / 2], colour: wall });
    batch("plaster").box(1, knee + 6, GREEN.near - passageNear, { at: [x, (knee + FLOOR) / 2 - 1.5, (passageNear + GREEN.near) / 2], colour: wall });
    batch("plaster").box(1, knee - mouth + 0.5, PASSAGE.half * 2, { at: [x, (knee + mouth) / 2 + 0.25, 78], colour: wall });
    // The leaning part, of pitted stone.
    const top = [X + side * 7.5, GREEN.tall + 2];
    const foot = [X + side * (GREEN.half + 0.6), knee];
    const long = Math.hypot(top[0] - foot[0], top[1] - foot[1]);
    const lean = Math.atan2(-(top[0] - foot[0]), top[1] - foot[1]);
    batch("flagstone").box(0.9, long, GREEN.near - GREEN.far + 1, { at: [(top[0] + foot[0]) / 2 + side * 0.4, (top[1] + foot[1]) / 2, (GREEN.near + GREEN.far) / 2], turn: [0, 0, lean], colour: 0x74826e });

    // Places on the leaning side: how far along the hall, and how far up it.
    function onSide(z, up, out) {
      const share = up;
      return [foot[0] + (top[0] - foot[0]) * share - side * out * Math.cos(lean), foot[1] + (top[1] - foot[1]) * share - Math.abs(Math.sin(lean)) * out, z];
    }
    // Great beams that cross in front of it.
    let facing = [0, 0, 1];
    if (side > 0) {
      facing = [0, 0, -1];
    }
    for (const [from, to, high] of [[54.5, 68, 0.96], [69, 58, 0.94], [70, 84, 0.96], [87, 74, 0.94], [86, 100, 0.96], [102, 90, 0.94]]) {
      carvedBar([onSide(from, -0.32, 1.1), onSide((from + to) / 2, high * 0.45, 1), onSide(to, high, 0.9)], facing, { wide: 0.95, deep: 0.65, colour: 0x7a8873, trimColour: STONE, band: 0.28 });
    }
    bar("trim", [[foot[0] - side * 0.5, knee, GREEN.far], [foot[0] - side * 0.5, knee, GREEN.near]], [0, 1, 0], { wide: 0.5, deep: 0.6, colour: STONE, strip: "frieze" });
    // The frame of the passage.
    for (let frame = 0; frame < 2; frame += 1) {
      const reach = PASSAGE.half + 0.3 + frame * 0.5;
      for (const edge of [-1, 1]) {
        batch("trim").box(0.8 + frame * 0.3, PASSAGE.tall + 0.5 + frame * 0.5, 0.55, { at: [x - side * (0.6 + frame * 0.1), FLOOR + PASSAGE.tall / 2, 78 + edge * reach], colour: PALE, strip: ["lips", "frieze"][frame] });
      }
      batch("trim").box(0.8 + frame * 0.3, 0.6, reach * 2 + 0.6, { at: [x - side * (0.6 + frame * 0.1), mouth + 0.3 + frame * 0.55, 78], colour: PALE, strip: ["lips", "frieze"][frame] });
    }
    // Low fluted panels, and rock that has come through the wall.
    const panels = amount(12, 9, 5);
    for (let index = 0; index < panels; index += 1) {
      const z = 60 + (index + 0.5) * (43 / panels);
      if (Math.abs(z - 78) > PASSAGE.half + 2.2) {
        batch("trim").box(0.5, 6.4 + (index % 3) * 0.7, 2.1, { at: [x - side * 0.7, FLOOR + 3, z], colour: 0x64725f, strip: ["flutes", "pocked", "frieze"][index % 3] });
      }
    }
    for (const z of [61, 64, 67.4, 71, 86, 89.5, 95, 99]) {
      slab([X + side * (21.4 + random() * 1.6), FLOOR - 0.6, z + random()], [1.4 + random() * 1.8, 2.4 + random() ** 2 * 7, 1.4 + random()], side * -1.57 + (random() - 0.5) * 0.8, 0x66756a, { name: "slate", lean: (random() - 0.5) * 0.2 });
    }
  }
}

// The way in from the Portico: a tall narrow passage with a pale light at its end.
function addWayIn(builder) {
  const { batch, carvedBar } = builder;
  const top = FLOOR + WAY_IN.tall;
  const tall = GREEN.tall + 4;
  const middle = GREEN.near + 0.6;
  const run = WAY_IN.near - GREEN.near;
  const plaster = batch("flagstone");
  const trim = batch("trim");
  for (const side of [-1, 1]) {
    const span = GREEN.half - WAY_IN.half + 1;
    plaster.box(span, tall, 1.2, { at: [X + side * (WAY_IN.half + span / 2), FLOOR - 1 + tall / 2, middle], colour: 0x7f8d78 });
    plaster.box(1, WAY_IN.tall + 2, run, { at: [X + side * (WAY_IN.half + 0.5), FLOOR + WAY_IN.tall / 2, GREEN.near + run / 2], colour: 0x74826e });
    for (let rib = 0; rib < 6; rib += 1) {
      trim.box(0.6, WAY_IN.tall, 0.7, { at: [X + side * (WAY_IN.half - 0.15), FLOOR + WAY_IN.tall / 2, GREEN.near + 1.6 + rib * 3], colour: 0x8a987f, strip: ["flutes", "frieze"][rib % 2] });
    }
    carvedBar([[X + side * 4.3, FLOOR - 0.4, 103.4], [X + side * 4.3, 7, 103.4], [X + side * 7, 13, 103.4], [X + side * 9.5, 32, 103.4]], TO_FAR, { wide: [1, 1, 1.2, 2], deep: 0.9, colour: 0x93a088, trimColour: PALE });
    carvedBar([[X + side * 15.5, FLOOR - 0.4, 102.6], [X + side * 15.5, 9, 102.6], [X + side * 12, 16, 102.6], [X + side * 11, 32, 102.6]], TO_FAR, { wide: [1.2, 1.2, 1.3, 1.8], deep: 1.1, colour: 0x7f8d78, trimColour: STONE });
    batch("trim").box(8, 0.8, 1.6, { at: [X + side * 10, 4.6, 103], colour: STONE, strip: "frieze" });
    for (const at of [8, 11.6]) {
      plaster.box(2.2, 4.4, 0.2, { at: [X + side * at, 0.6, 103.96], colour: 0x1b2a20 });
    }
  }
  plaster.box(WAY_IN.half * 2, tall - WAY_IN.tall - 1, 1.2, { at: [X, (top + FLOOR - 1 + tall) / 2, middle], colour: 0x7f8d78 });
  plaster.box(WAY_IN.half * 2 + 2, 1, run, { at: [X, top + 0.5, GREEN.near + run / 2], colour: DARK });
  batch("flagstone").box(WAY_IN.half * 2, 1, run + 1, { at: [X, FLOOR - 0.5, GREEN.near + run / 2 - 0.3], colour: 0x93a090 });
  trim.box(WAY_IN.half * 2 + 3.6, 1.1, 1.4, { at: [X, top + 0.5, 103.3], colour: PALE, strip: "frieze" });
  // Pale light stands in the end of it, as in the Portico's own far door.
  batch("shine").box(WAY_IN.half * 2, WAY_IN.tall, 0.2, { at: [X, FLOOR + WAY_IN.tall / 2, WAY_IN.near - 0.1], colour: 0x54645a, worn: 0.5 });
}

// The plate, the blades, the tall lamp pillars and what grows and lies about.
function addFloorThings(builder, glows) {
  const { batch, blade, pipes, carvedBar, brightShards, boulder, scatter, random, amount, ground, kit } = builder;
  ground("flagstone", [LEFT, RIGHT, GREEN.far, GREEN.near], amount(1.5, 2, 3.2), (x, z) => { return Math.min(sandAt(x, z), sandAt(x, z) - 0.03); }, 0x97ab98);
  const middle = [DISC.x, 0, DISC.z];
  addFloor(kit, batch("flagstone"), [DISC.x, DISC.top, DISC.z], 5, { colour: 0xc2d0bd });
  batch("trim").hoop(2.05, 0.05, 60, { at: [DISC.x, DISC.top, DISC.z], turn: [Math.PI / 2, 0, 0], colour: 0x2a352c, worn: 0.1 });
  addTurned(kit, batch("trim"), middle, [[6.1, DISC.top - 0.24, "pocked"], [6, DISC.top - 0.05, "lips"], [5.75, DISC.top - 0.01, "frieze"], [5.3, DISC.top - 0.1, "lips"], [4.96, DISC.top + 0.02]], 84, 3, { colour: 0x6d7a68 });
  addTurned(kit, batch("flagstone"), middle, [[8.8, FLOOR - 0.1], [8.3, DISC.top - 0.24], [6, DISC.top - 0.16]], 60, 7, { colour: 0x9fb39f });

  for (const side of [-1, 1]) {
    // The great black blades, with their broken pipes and shining crystals.
    const at = [X + side * 7.6, FLOOR - 0.2, 67.2];
    const turn = side * -0.78;
    blade(at, turn, { height: 9.2, top: 1.15, foot: 3.5, outward: side, colour: BLADE });
    const way = [side * Math.cos(turn), -side * Math.sin(turn)];
    pipes([at[0] + way[0] * 3.3, FLOOR - 0.3, at[2] + way[1] * 3.3], [at[0] + way[0] * 5.4, FLOOR - 0.3, at[2] + way[1] * 5.4], amount(9, 7, 5), [1, 3.4], BLADE);
    const crystals = [at[0] + way[0] * 2.6 - side * 0.6, sandAt(at[0], at[2]), at[2] + way[1] * 2.6 + 0.7];
    brightShards(crystals, amount(11, 8, 5), 0.78, 0xe8c27a);
    glows.push([crystals[0], crystals[1] + 0.6, crystals[2], 1.7, [0.42, 0.36, 0.14]]);
    // Smaller ones by the door, with lamps in their feet.
    const small = [X + side * 5.2, FLOOR - 0.2, 57.8];
    blade(small, side * -0.5, { height: 6.2, top: 0.6, foot: 2.5, outward: side, colour: 0x6b6a52 });
    pipes([small[0] + side * 2.5, FLOOR - 0.2, 59.2], [small[0] + side * 3.8, FLOOR - 0.2, 59.9], 4, [0.8, 2.6], 0x6b6a52);
    for (const [aside, y] of [[0.3, 2.2], [3.2, 1.4]]) {
      brightShards([small[0] + side * aside, FLOOR + y - 1.6, 59.4], 3, 0.5, 0xffd9a0);
      glows.push([small[0] + side * aside, FLOOR + y - 1.4, 59.5, 1.2, [0.5, 0.4, 0.2]]);
    }
    // The pillars with a lamp half way up, and a fan of ribs above it.
    const pillar = X + side * 13.8;
    carvedBar([[pillar + side * 0.5, FLOOR - 0.5, 63.4], [pillar + side * 0.4, 4.4, 63.4], [pillar - side * 0.6, 7.4, 63.4], [pillar - side * 0.6, 20, 63.4], [pillar + side * 0.4, 31, 63.4]], TO_NEAR, { wide: [1.25, 1.1, 1, 1, 1.4], deep: [1.2, 1.1, 1, 0.9, 0.9], colour: 0x6f7d69, trimColour: 0x8a987f, isBothSides: true });
    for (let rib = 0; rib < 7; rib += 1) {
      batch("trim").box(0.24, 4.2 - rib * 0.3, 1.5, { at: [pillar + side * (0.9 + rib * 0.26), 18.6 + rib * 0.42, 63.4], turn: [0, 0, side * -0.2], colour: 0x66745f, strip: "pocked" });
    }
    batch("shine").box(0.16, 0.7, 0.16, { at: [pillar - side * 0.6, 13.2, 64.6], colour: 0xfff0b8, worn: 0 });
    glows.push([pillar - side * 0.6, 13.2, 64.8, 1.35, [0.36, 0.4, 0.15]]);
    // The lamps at the door's foot.
    batch("shine").box(0.14, 0.42, 0.14, { at: [X + side * 4.9, FLOOR + 1.7, 53.2], colour: 0xfff0b8, worn: 0 });
    glows.push([X + side * 4.9, FLOOR + 1.7, 53.4, 2.6, [0.8, 0.8, 0.34]]);
    // Two more blades towards the way in.
    blade([X + side * 12.6, FLOOR - 0.2, 92], side * -2.2, { height: 9, top: 1.8, foot: 4.4, outward: side, colour: BLADE });
  }
  // Flowers grow on both sides of the door.
  const bunches = [[-4.6, 53.6], [-2.4, 53.3], [2.4, 53.3], [4.6, 53.6]];
  const heads = amount(26, 18, 9);
  for (const [aside, z] of bunches) {
    for (let index = 0; index < heads; index += 1) {
      const angle = random() * 6.28;
      const out = Math.sqrt(random()) * 0.75;
      const place = [X + aside + Math.cos(angle) * out, FLOOR + 0.25 + random() * 0.75, z + 0.3 + Math.sin(angle) * out * 0.6];
      batch("rock").add(new builder.THREE.ConeGeometry(0.15, 0.1, 6, 1), { at: place, turn: [0.9 + (random() - 0.5) * 1.4, 0, (random() - 0.5) * 1.8], colour: [0xfff0ea, 0xffd2c8, 0xffffff][index % 3], worn: 0.1 });
      batch("rock").add(new builder.THREE.ConeGeometry(0.02, place[1] - FLOOR, 3, 1, true), { at: [place[0], (place[1] + FLOOR) / 2, place[2]], colour: 0x5d7048, worn: 0.2 });
    }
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
  scatter("crystal", amount(420, 220, 60), besidePlate, plateGround, [0x6f8f74, 0x52695a]);
  const crumbs = amount(60, 38, 14);
  for (let index = 0; index < crumbs; index += 1) {
    const place = besidePlate(random);
    if (place !== null) {
      boulder([place[0], plateGround(...place), place[1]], 0.07 + random() ** 3 * 0.42, 0x4c5c50, "rock");
    }
  }
  function openGround(next) {
    const x = LEFT + 1 + next() * (RIGHT - LEFT - 2);
    const z = 54 + next() * 49;
    const away = Math.hypot(x - DISC.x, z - DISC.z);
    if (away < DISC.skirt || (away > DISC.skirt + 4 && next() < 0.45) || Math.abs(x - X) < 1.6) {
      return null;
    }
    return [x, z];
  }
  scatter("crystal", amount(1300, 620, 170), openGround, sandAt, [0x7f8f78, 0x5f6f5a, 0x9aa58a]);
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
  const stone = createStone(kit, quality, LOOK);
  const builder = Object.assign(createBuilder(kit, quality, 7200), { kit });
  const glows = [[X, 1.5, WAY_IN.near - 4, 11, [0.2, 0.25, 0.18]]];
  for (const step of [addDoorWall, addSideWalls, addWayIn, (one) => { addFloorThings(one, glows); }]) {
    step(builder);
    await rest();
  }
  // The roof only shows from below, so that you can look in from above.
  builder.batch("flagstone").add(new THREE.PlaneGeometry(GREEN.half * 2, GREEN.near - GREEN.far), { at: [X, GREEN.tall - 0.1, (GREEN.near + GREEN.far) / 2], turn: [Math.PI / 2, 0, 0], colour: 0x3c473d });
  builder.finish(group, stone);
  group.add(stone.makeGlows(glows));
  await rest();
  stone.drawSight(renderer, group);

  const film = stone.own(new THREE.ShaderMaterial({
    uniforms: Object.assign({ uMoment: { value: 0 } }, stone.mist),
    vertexShader: "varying vec3 vPlace; varying vec3 vOwn; void main() { vPlace = position; vOwn = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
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
