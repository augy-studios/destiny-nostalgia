// Explore: what lies round the halls of the Basilica. In no picture are they
// seen from outside, so this follows the Portico next door, where the great bent
// ribs of the Dreadnaught stand open to the stars and Saturn's ring shines
// between them. The halls stand among them on a crag, inside shells of rock.
import { createBuilder } from "./warpriest-builder.js";
import { CAVE, CHAMBER, CRAG, FLOOR, GREEN, ROOM, SHIFT, SLIT, SWORD_ROOMS, cragAt, cragAway, cragUnderside } from "./warpriest-plan.js";
import { createStone } from "./warpriest-stone.js";

const ROCK = 0x6f7a76;
const HULL = 0x8d938a;
// Where the light of Saturn comes from.
const SUNWARD = [0.52, 0.5, 0.69];
const LOOK = {
  great: { at: SUNWARD.map((share) => { return share * 1400; }), light: [1, 0.96, 0.82] },
  lamps: [
    { at: [1.5, 6, 104], light: [1.1, 1.3, 1], reach: 34 },
    { at: [0, 30, -75], light: [0.5, 0.36, 0.2], reach: 70 },
    { at: [-90, 6, 60], light: [0.12, 0.42, 0.28], reach: 60 },
    { at: [95, 6, 70], light: [0.08, 0.32, 0.42], reach: 60 },
  ],
  walls: [0, 0, 9000, 9000],
  isDry: true,
  wear: [0, 0.35],
  above: [0.16, 0.175, 0.18],
  below: [0.07, 0.088, 0.09],
  mist: [0.006, 0.013, 0.014],
  mistHigh: [0.005, 0.009, 0.011],
  density: 0.0026,
  glow: { at: [1.5, 5, 102], light: [0.03, 0.04, 0.03], wide: 6 },
};

// The sky: black with stars, Saturn low down and its rings, cut through by the
// ship. Inside the halls only the colour of their mist is left of it.
const SKY_VERTEX = `
  varying vec3 vWay;
  void main() {
    vWay = position;
    gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + position * SIZE, 1.0);
  }
`;
const SKY_FRAGMENT = `
  varying vec3 vWay;
  uniform vec3 uInside;
  uniform float uOpen;
  float hashAt(vec3 cell) {
    return fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  }
  float bumps(float at) {
    float cell = floor(at);
    float part = fract(at);
    return mix(hashAt(vec3(cell, 1.0, 2.0)), hashAt(vec3(cell + 1.0, 1.0, 2.0)), part * part * (3.0 - 2.0 * part));
  }
  void main() {
    vec3 way = normalize(vWay);
    vec3 colour = vec3(0.0016, 0.0022, 0.003);
    // Stars, a few in every cell of a net round the eye.
    vec3 net = way * 90.0;
    vec3 cell = floor(net);
    float chance = hashAt(cell);
    if (chance > 0.93) {
      vec3 spot = cell + 0.5 + 0.35 * (vec3(hashAt(cell + 3.0), hashAt(cell + 7.0), hashAt(cell + 11.0)) - 0.5);
      float away = length(net - spot);
      colour += mix(vec3(0.7, 0.8, 1.0), vec3(1.0, 0.9, 0.75), hashAt(cell + 5.0)) * (1.0 - smoothstep(0.02, 0.16, away)) * (0.2 + (chance - 0.93) * 11.0);
    }
    // Saturn, in shares of its own size, and the plane of its rings.
    vec3 middle = vec3(-2.3, 0.5, -4.4);
    vec3 pole = normalize(vec3(0.42, 0.86, 0.3));
    vec3 sun = normalize(vec3(${SUNWARD.join(", ")}) + vec3(0.5, 0.0, 0.0));
    float nearest = dot(middle, way);
    float aside = sqrt(max(dot(middle, middle) - nearest * nearest, 0.0));
    float ballFar = 1000.0;
    if (nearest > 0.0 && aside < 1.0) {
      ballFar = nearest - sqrt(1.0 - aside * aside);
      vec3 side = way * ballFar - middle;
      float band = dot(side, pole);
      float stripes = 0.86 + 0.14 * bumps(band * 26.0) - 0.1 * bumps(band * 9.0 + 4.0);
      float day = smoothstep(-0.12, 0.6, dot(side, sun));
      colour = mix(vec3(0.6, 0.47, 0.27), vec3(0.8, 0.68, 0.46), bumps(band * 5.0 + 9.0)) * stripes * (0.01 + 0.4 * day) * (1.0 - smoothstep(0.985, 1.0, aside));
    }
    float slope = dot(way, pole);
    float ringFar = dot(middle, pole) / slope;
    if (ringFar > 0.0 && ringFar < ballFar) {
      vec3 spot = way * ringFar - middle;
      float wide = length(spot);
      if (wide > 1.2 && wide < 6.2) {
        float lines = 0.35 + 0.45 * bumps(wide * 34.0) + 0.35 * bumps(wide * 9.0) - 0.2 * bumps(wide * 120.0);
        lines *= smoothstep(1.2, 1.5, wide) * (1.0 - 0.85 * smoothstep(1.95, 1.98, wide) * (1.0 - smoothstep(2.03, 2.06, wide))) * (1.0 - smoothstep(2.4, 6.2, wide));
        // The planet's shadow lies across them.
        float behind = dot(spot, -sun);
        float dark = smoothstep(0.98, 1.04, length(spot + sun * behind));
        if (behind < 0.0) {
          dark = 1.0;
        }
        colour = mix(colour, vec3(0.7, 0.64, 0.5) * lines * (0.03 + 0.24 * dark), clamp(lines, 0.0, 0.9));
      }
    }
    gl_FragColor = vec4(mix(uInside, colour, uOpen), 1.0);
  }
`;

// A row of leaning slabs from one place to another, as the outside of a wall.
// `outward` is the way it looks.
function addShellRow(builder, from, to, [lowest, highest], outward, base = FLOOR - 9) {
  const { slab, random, amount } = builder;
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const count = Math.max(2, Math.round(long / amount(4, 6.4, 10.5)));
  const turn = Math.atan2(outward[0], outward[1]);
  for (let index = 0; index < count; index += 1) {
    const share = (index + 0.5) / count;
    const out = 0.6 + random() * 2.6;
    const x = from[0] + (to[0] - from[0]) * share + outward[0] * out;
    const z = from[1] + (to[1] - from[1]) * share + outward[1] * out;
    const height = lowest + (highest - lowest) * random();
    slab([x, base, z], [(long / count) * (1.15 + random() * 0.35), height - base, 2.6 + random() * 2.4], turn + (random() - 0.5) * 0.3, [ROCK, 0x5c6864, 0x7f8782][index % 3], { name: "rock", lean: -0.05 - random() * 0.06 });
  }
}

// The shells of the halls, with ribs of the ship laid round them.
function addShells(builder) {
  const { carvedBar, batch, amount, THREE } = builder;
  const { half, near, far, tall } = CHAMBER;
  // Plain rock over the outsides of the Warpriest's hall. It only shows from outside.
  function clad(wide, low, high, [x, z], turn) {
    batch("rock").add(new THREE.PlaneGeometry(wide, high - low, Math.round(wide / 12), 4), { at: [x, (low + high) / 2, z], turn: [0, turn, 0], colour: 0x59645f });
  }
  const low = FLOOR - 9;
  // The game's walls go on a little past the corners.
  const front = near + 2.6;
  const back = far - 9;
  const long = front - back;
  clad(long, low, tall + 0.4, [half + 1.8, (front + back) / 2], Math.PI / 2);
  clad(long, low, tall + 0.4, [-half - 1.8, (front + back) / 2], -Math.PI / 2);
  clad(114, low, tall + 0.4, [0, back], Math.PI);
  clad(80.4, GREEN.tall, tall + 0.4, [0, front], 0);
  for (const side of [-1, 1]) {
    clad(16, low, tall + 0.4, [side * (half + 9.8), far + 1.2], 0);
    clad(16, low, GREEN.tall, [side * 32.8 + 0.6 * (1 - side), front], 0);
  }
  addShellRow(builder, [-half - 2, back], [-half - 2, front], [tall - 26, tall + 3], [-1, 0]);
  addShellRow(builder, [half + 2, back], [half + 2, front], [tall - 26, tall + 3], [1, 0]);
  addShellRow(builder, [-56, back], [56, back], [tall - 20, tall + 4], [0, -1]);
  // Behind the wall with the slit, as far as the green hall doesn't hide it.
  addShellRow(builder, [-half - 1, front], [GREEN.x - GREEN.half - 1, front], [tall - 24, tall + 2], [0, 1]);
  addShellRow(builder, [GREEN.x + GREEN.half + 1, front], [half + 1, front], [tall - 24, tall + 2], [0, 1]);
  addShellRow(builder, [GREEN.x - GREEN.half - 1, front], [GREEN.x + GREEN.half + 1, front], [tall - 20, tall + 2], [0, 1], GREEN.tall + SHIFT.y - 4);
  // The green hall and what belongs to it, with its own places moved out.
  const top = GREEN.tall + SHIFT.y;
  const [greenFar, greenNear, caveZ] = [GREEN.far + SHIFT.z, GREEN.near + SHIFT.z, CAVE.z + SHIFT.z];
  for (const side of [-1, 1]) {
    const x = GREEN.x + side * (GREEN.half + 1.4);
    addShellRow(builder, [x, greenFar - 3], [x, caveZ - ROOM.half - 2], [11, 27], [side, 0]);
    addShellRow(builder, [x, caveZ + ROOM.half + 1], [x, greenNear], [11, 27], [side, 0]);
    // The roof of the green hall: ribs over its leaning sides.
    const ribs = amount(9, 7, 4);
    for (let rib = 0; rib < ribs; rib += 1) {
      const z = greenFar + 1 + (rib / (ribs - 1)) * (greenNear - greenFar - 2);
      let foot = FLOOR - 4;
      if (Math.abs(z - caveZ) < 14) {
        // These stand on the rock over the cave.
        foot = 9;
      }
      carvedBar([[x + side * 2, foot, z], [x + side * 1.6, 11, z], [GREEN.x + side * 9.4, top + 2.6, z], [GREEN.x + side * 6.6, top + 7, z]], [0, 0, side], { wide: 0.9, deep: [1.2, 1.4, 1, 0.4], colour: HULL, trimColour: 0x9aa096 });
    }
    // Rock over the cave, between the green hall and the sword room.
    const long = CAVE.end - GREEN.half;
    batch("rock").box(long + 2, 3, 21, { at: [GREEN.x + side * (GREEN.half + long / 2 + 0.6), FLOOR + SHIFT.y + CAVE.tall + 3.4, caveZ], turn: [0, 0, side * -0.05], colour: 0x5c6864 });
    for (const end of [-1, 1]) {
      const z = caveZ + end * 10.4;
      addShellRow(builder, [GREEN.x + side * (GREEN.half + 1), z], [GREEN.x + side * CAVE.end, z], [8, 14], [0, end]);
    }
  }
  addShellRow(builder, [GREEN.x - GREEN.half - 1, greenNear + 1.4], [GREEN.x + GREEN.half + 1, greenNear + 1.4], [27, 39], [0, 1]);
  addShellRow(builder, [GREEN.x - GREEN.half + 2, greenNear + 5], [GREEN.x + GREEN.half - 2, greenNear + 5], [7, 18], [0, 1]);
  for (const room of Object.values(SWORD_ROOMS)) {
    const side = Math.sign(room.x);
    const outer = room.x + side * (1.4 - ROOM.far);
    const inner = room.x - side * (room.near + 1);
    addShellRow(builder, [outer, caveZ - ROOM.half - 1], [outer, caveZ + ROOM.half + 1], [29, 43], [side, 0]);
    for (const end of [-1, 1]) {
      const z = caveZ + end * (ROOM.half + 1.2);
      addShellRow(builder, [inner, z], [outer, z], [27, 41], [0, end]);
      addShellRow(builder, [inner, caveZ + end * 11], [inner, caveZ + end * (ROOM.half + 1)], [25, 39], [-side, 0]);
    }
    // The wall over the cave's end.
    addShellRow(builder, [inner, caveZ - 11], [inner, caveZ + 11], [28, 38], [-side, 0], FLOOR + SHIFT.y + 9);
  }
  // Rock over the slit.
  batch("rock").box(SLIT.half * 2 + 20, 3, 5, { at: [SLIT.x, top + 2, (near + greenFar) / 2 + 0.6], turn: [0.05, 0, 0], colour: 0x5c6864 });
}

// The great ribs of the ship, from deep under the crag to high over it, with the
// beams that tie them.
function addRibs(builder) {
  const { carvedBar, bar, random } = builder;
  const line = [[52, -112], [112, -84], [146, -34], [150, 14], [134, 66], [100, 108], [58, 134], [18, 145]];
  const wide = [3, 4, 5, 5, 4.6, 4.2, 3.6, 3];
  const deep = [4, 6, 8.4, 7.6, 6.4, 5.6, 4.6, 3.6];
  const stations = [];
  for (let index = 0; index < 9; index += 1) {
    stations.push(-128 + index * 40);
  }
  stations.forEach((z, index) => {
    for (const side of [-1, 1]) {
      const lean = Math.sin(index * 2.3 + side) * 5;
      carvedBar(line.map(([x, y], step) => { return [CRAG.x + side * x, y, z + (lean * step) / 7]; }), [0, 0, side], { wide, deep, colour: HULL, trimColour: 0x9ea397, band: 1 });
      // A long bar from this rib to the next, now up, now down.
      if (index < stations.length - 1) {
        let [low, high] = [2, 4];
        if ((index + side) % 2 === 0) {
          [low, high] = [5, 3];
        }
        bar("trim", [[CRAG.x + side * (line[low][0] - 3), line[low][1], z], [CRAG.x + side * (line[high][0] - 3), line[high][1], z + 40]], [0, 1, 0], { wide: 1.2, deep: 1, colour: 0x7a8079, strip: "flutes" });
        if (random() < 0.6) {
          bar("trim", [[CRAG.x + side * (line[1][0] - 4), line[1][1], z], [CRAG.x + side * (line[1][0] - 4), line[1][1] + 6, z + 40]], [0, 1, 0], { wide: 0.9, deep: 0.8, colour: 0x7a8079, strip: "pocked" });
        }
      }
    }
  });
  // The two spines they hang from, and the keels they stand on.
  for (const side of [-1, 1]) {
    carvedBar([[CRAG.x + side * 19, 146, -160], [CRAG.x + side * 19, 149, 30], [CRAG.x + side * 19, 146, 224]], [1, 0, 0], { wide: 4, deep: 3.4, colour: HULL, trimColour: 0x9ea397, band: 1, isBothSides: true });
    carvedBar([[CRAG.x + side * 50, -114, -160], [CRAG.x + side * 50, -116, 30], [CRAG.x + side * 50, -114, 224]], [1, 0, 0], { wide: 9, deep: 4, colour: 0x6b726c, trimColour: 0x7a8079, band: 1.2 });
  }
}

// The crag, and the splinters of rock that stand on it.
function addCrag(builder) {
  const { ground, splinter, scatter, random, amount } = builder;
  const reach = CRAG.rim + 6;
  function isIn(x, z) {
    return cragAway(x, z) < CRAG.rim;
  }
  ground("rock", [CRAG.x - reach, CRAG.x + reach, CRAG.z - reach, CRAG.z + reach], amount(5, 8.4, 11.6), cragAt, 0x4f5a57, { isIn });
  // Its underside is the same net, so that the two close at the rim.
  ground("rock", [CRAG.x - reach, CRAG.x + reach, CRAG.z - reach, CRAG.z + reach], amount(5, 8.4, 11.6), cragUnderside, 0x4f5a57, { isIn, isTurned: true });
  const count = amount(120, 64, 28);
  for (let index = 0; index < count; index += 1) {
    const angle = random() * 6.28;
    const out = 94 + random() * 50;
    const x = CRAG.x + Math.cos(angle) * out;
    const z = CRAG.z + Math.sin(angle) * out;
    const height = 4 + random() ** 3 * 26;
    splinter([x, cragAt(x, z) - 2.5, z], height, 2 + height * 0.16, [ROCK, 0x5c6864][index % 2], "rock");
  }
  scatter("crystal", amount(500, 80, 0), (next) => {
    const angle = next() * 6.28;
    const out = 98 + next() * 34;
    return [CRAG.x + Math.cos(angle) * out, CRAG.z + Math.sin(angle) * out];
  }, cragAt, [0x7f8782, 0x5c6864]);
}

// Builds it all. Returns { group, sky, stone, setSky(colour, openness, size), dispose() }.
export async function createOutside({ kit, quality, rest }) {
  const { THREE } = kit;
  const group = new THREE.Group();
  const stone = createStone(kit, quality, LOOK);
  const builder = createBuilder(kit, quality, 7400);
  addCrag(builder);
  await rest();
  addShells(builder);
  await rest();
  addRibs(builder);
  await rest();
  builder.finish(group, stone);

  const size = { value: 3000 };
  const material = stone.own(new THREE.ShaderMaterial({
    uniforms: { uInside: { value: new THREE.Color() }, uOpen: { value: 0 }, uSize: size },
    vertexShader: "uniform float uSize;" + SKY_VERTEX.replace("SIZE", "uSize"),
    fragmentShader: SKY_FRAGMENT,
    side: THREE.BackSide,
    depthWrite: false,
  }));
  const sky = new THREE.Mesh(stone.own(new THREE.SphereGeometry(1, 48, 24)), material);
  sky.frustumCulled = false;
  sky.renderOrder = -5;

  return {
    group,
    sky,
    stone,
    // The colour the halls' mist gives the dark over them, how open the sky is, and
    // how far away it is drawn.
    setSky(colour, openness, far) {
      material.uniforms.uInside.value.copy(colour);
      material.uniforms.uOpen.value = openness;
      size.value = far;
    },
    dispose() {
      stone.dispose();
    },
  };
}
