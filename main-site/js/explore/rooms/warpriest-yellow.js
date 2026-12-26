// Explore: what stands only in the yellow sword room, from the arch you come in by
// to the wall of crystals: slabs and a boulder behind the arch, two gate pillars
// with lamps, a black wet strip, the bank of sand with its two stones, and smoke
// in the light. After pictures of the real room; its corners are in none.
//
// All places are in the room's own space, as in warpriest-swords.js.
import { addTurned } from "../../play/warpriest-scene-hall.js";
import { cutThrough, layerCuts } from "../../play/warpriest-scene-shapes.js";
import { FLOOR, ROOM, SWORD_ROOMS, YELLOW_WATER, wetStripAt } from "./warpriest-plan.js";
import { MIST } from "./warpriest-stone.js";

const TO_NEAR = [-1, 0, 0];
const TO_FAR = [1, 0, 0];
const { near: NEAR } = SWORD_ROOMS.yellow;
const SHADE = 0x22261c;
const HOLLOW = 0x0e110c;

// The far end: fluted walls, tall crystals between two carved uprights, and lamps.
function addFarEnd(builder, colours, heightAt, glows) {
  const { batch, splinter, boulder, carvedBar, random, amount, rock } = builder;
  const trim = batch("trim");
  batch("plaster").box(36, 35, 1, { at: [0, 14, ROOM.far - 0.5], colour: colours.wall });
  const panels = amount(26, 18, 10);
  for (let index = 0; index < panels; index += 1) {
    const x = -16.5 + (33 / panels) * (index + 0.5);
    trim.box((33 / panels) * 0.8, 33, 0.5, { at: [x, 13.4, ROOM.far + 0.2 + (index % 2) * 0.12], colour: colours.wall, strip: ["flutes", "pocked", "flutes", "frieze"][index % 4] });
  }
  for (const side of [-1, 1]) {
    carvedBar([[side * 5.6, FLOOR - 0.4, -11.8], [side * 5, 6, -12], [side * 5, 32, -12.4]], TO_NEAR, { wide: 0.8, deep: 0.7, colour: colours.carved, trimColour: colours.trim });
    carvedBar([[side * 9.6, FLOOR - 0.4, -13.2], [side * 9, 5, -13.4], [side * 8.4, 9, -13.6], [side * 8.4, 32, -14]], TO_NEAR, { wide: 0.7, deep: 0.6, colour: colours.carved, trimColour: colours.trim });
  }
  // A bent pillar stands at the left of the crystals, with the brightest light behind it.
  carvedBar([[-7.2, FLOOR - 0.6, -10], [-7.2, 7.5, -10], [-9.4, 12.6, -10], [-10.4, 32, -10]], TO_NEAR, { wide: [0.95, 0.95, 1.05, 1.4], deep: [0.9, 0.9, 0.8, 0.8], colour: 0x6c705a, trimColour: colours.carved, band: 0.24, isBothSides: true });
  for (const [count, low, high, left, right, z] of [[15, 5.5, 12.5, -4.4, 4.4, -12.6], [14, 3, 8.4, -4.4, 4.4, -11.4], [11, 1.4, 4.2, -4.2, 4.2, -10.4], [9, 3, 9.6, 6.6, 15.8, -13], [6, 2, 5, 6.6, 15.8, -11.6]]) {
    for (let index = 0; index < count; index += 1) {
      const x = left + ((right - left) * (index + 0.5)) / count;
      const height = low + (high - low) * random();
      const wide = 0.5 + random() * 0.45;
      rock("slate", layerCuts(random, [-wide, 0, -wide], [wide, height, wide], (random() - 0.5) * 3), { at: [x, FLOOR - 0.3, z + random() * 0.7], turn: [0.04, random() * 6, (random() - 0.5) * 0.1], colour: 0xa8a582, bevel: 0.05, shine: -0.5 });
    }
  }
  // A ledge at the left, two long lamps on the wall over it, and a slab beside it.
  trim.box(8.6, 0.5, 5, { at: [-13, 3.6, -13.6], colour: colours.trim, strip: "lips" });
  trim.box(8.6, 1.1, 0.5, { at: [-13, 2.9, -11.3], colour: colours.trim, strip: "frieze" });
  batch("plaster").box(8, 6, 4.4, { at: [-13, 0, -14], colour: colours.wall });
  trim.box(9, 0.5, 4, { at: [13.4, 4.2, -14.4], colour: colours.trim, strip: "lips" });
  for (const [y, z] of [[17, -10.6], [13.6, -9.9]]) {
    batch("shine").box(0.3, 2.2, 0.34, { at: [-16.6, y, z], colour: 0xfff2c4, worn: 0 });
    glows.push([-16.2, y, z, 5, [0.95, 0.88, 0.4]]);
  }
  boulder([-10.6, heightAt(-10.6, -4.6), -4.6], 2.6, 0x9a927a, "rock");
  boulder([-11.4, heightAt(-11.4, 1), 1], 1.3, 0x83755c);
  for (const [x, z, height, wide] of [[14.6, -3, 6.4, 1.7], [15.4, -1, 4.2, 1.5], [13.6, -5, 3, 1.2]]) {
    splinter([x, heightAt(x, z) - 0.4, z], height, wide, 0x83755c);
  }
}

// The side walls: uprights, and between them two rows of shut round doorways.
function addSides(builder, colours) {
  const { carvedBar, doorway, batch, slab, random } = builder;
  for (const side of [-1, 1]) {
    for (let index = 0; index < 11; index += 1) {
      const z = 31 - index * 4.4;
      carvedBar([[side * 16.6, FLOOR - 1, z], [side * 16.6, 9, z], [side * 15.4, 32, z]], [0, 0, -side], { wide: 0.5, deep: 0.5, colour: colours.carved, trimColour: colours.trim, band: 0.16 });
    }
    for (const middle of [28.8, 24.4, 20]) {
      doorway([side * 16.95, FLOOR - 0.6, middle], side * -Math.PI / 2, [2.4, 4.1], 2, { hollow: HOLLOW, frame: SHADE });
      doorway([side * 16.95, FLOOR + 5.2, middle], side * -Math.PI / 2, [2.4, 3.9], 2, { hollow: HOLLOW, frame: SHADE });
    }
    batch("trim").box(0.9, 0.5, 13.4, { at: [side * 16.6, FLOOR + 4.8, 24.4], colour: SHADE, strip: "lips" });
    batch("trim").box(0.7, 0.8, 13.4, { at: [side * 16.6, FLOOR + 10.4, 24.4], colour: SHADE, strip: "frieze" });
    for (const [z, height] of [[30.8, 5], [26.4, 7.4], [22, 4.4], [17.4, 6.6]]) {
      slab([side * 15.4, FLOOR - 1, z], [1.8 + random(), height, 1.1], side * -1.57 + (random() - 0.5) * 0.4, SHADE, { name: "rock", lean: -0.05, shine: 0.7 });
    }
  }
}

// The wall behind you: seamed panels with small bosses, a shelf with a keystone over
// the arch, torn roots, and the broken stone that hangs in its middle.
function addNearWall(builder, colours) {
  const { batch, bar, carvedBar, slab, rock, random, amount } = builder;
  const trim = batch("trim");
  const wall = NEAR - 0.02;
  // Thin raised seams, and a diamond where they meet.
  for (const side of [-1, 1]) {
    for (const [from, to] of [[[7.9, -3.6], [9.6, 6]], [[9.6, 6], [17, 7]], [[9.6, 6], [7.4, 13]], [[12.6, -3.6], [13, 6.4]], [[13, 6.4], [12, 13]], [[7.4, 13], [17, 14.6]], [[2.4, 4.6], [2.8, 13]], [[2.8, 13], [7.4, 13]], [[5, 13], [6.4, 24]], [[12, 14], [10, 24]]]) {
      bar("trim", [[side * from[0], from[1], wall - 0.05], [side * to[0], to[1], wall - 0.05]], [0, 0, 1], { wide: 0.13, deep: 0.1, colour: colours.carved, strip: "lips" });
    }
    for (const [x, y] of [[9.6, 6], [13, 6.4], [7.4, 13], [12, 13.7], [2.8, 13]]) {
      trim.box(0.55, 0.55, 0.34, { at: [side * x, y, wall - 0.12], turn: [0, 0, 0.785], colour: colours.trim, strip: "frieze" });
    }
    // Wet slabs lean on each other in a row right beside the arch.
    for (let index = 0; index < 7; index += 1) {
      slab([side * (7.5 + index * 1.25 + random() * 0.3), FLOOR - 1.2, 31.4 - random() * 1.6 - index * 0.2], [1.3 + random() * 0.7, 3.8 + random() * 1.5, 0.8], Math.PI + side * -0.3 + (random() - 0.5) * 0.4, [0x20251b, 0x292e22][index % 2], { name: "slate", lean: 0.12 + random() * 0.14, shine: 1.2 });
    }
  }
  // The shelf over the arch, with a stepped keystone in the middle.
  const over = FLOOR + 7.4;
  trim.box(15, 0.6, 1.7, { at: [0, over, wall - 0.75], colour: colours.carved, strip: "frieze" });
  trim.box(16.4, 0.4, 2.2, { at: [0, over + 0.5, wall - 1], colour: colours.trim, strip: "lips" });
  for (const [wide, y, deep] of [[3.4, over + 1.5, 1.5], [2.7, over + 0.2, 2.5], [2, over - 0.8, 2]]) {
    trim.box(wide, 1.3, deep, { at: [0, y, wall - deep / 2], colour: colours.carved, strip: ["flutes", "frieze"][Math.floor(wide) % 2] });
  }
  // Torn cloth or roots hang from it.
  for (let index = 0; index < amount(34, 22, 12); index += 1) {
    const x = (random() - 0.5) * 13;
    const long = 0.5 + random() ** 2 * 2;
    batch("trim").box(0.12 + random() * 0.3, long, 0.05, { at: [x, over - 0.3 - long / 2, wall - 1.3 + random() * 0.4], turn: [0, (random() - 0.5) * 0.6, (random() - 0.5) * 0.12], colour: 0x2d3126, strip: "pocked" });
  }
  // A dark block hangs in the middle of the arch, with two torn lumps of rock under it.
  batch("plaster").box(3.6, 1, 1.4, { at: [0, FLOOR + 5.5, wall + 0.5], colour: 0x0b0f0a });
  for (const [across, wide, tall] of [[-0.75, 0.85, 0.6], [0.8, 0.95, 0.95]]) {
    rock("rock", layerCuts(random, [-wide, 0, -0.45], [wide, tall, 0.45], 0.3), { at: [across, FLOOR + 5.15 - tall, wall + 0.45], turn: [0, 0.1, across * 0.06], colour: 0x0b0f0a, bevel: 0.05 });
  }

  // High over the gate a broad curved shelf runs right across the room, with a heavy
  // stepped bracket at each end.
  const shelf = FLOOR + 10;
  const line = [];
  const steps = amount(10, 8, 6);
  for (let step = 0; step <= steps; step += 1) {
    const x = -16.8 + (33.6 * step) / steps;
    line.push([x, shelf, 29.4 - (x / 16.8) ** 2 * 3.4]);
  }
  bar("trim", line, [0, 1, 0], { wide: 0.6, deep: 1.1, colour: colours.carved, strip: "frieze" });
  bar("trim", line.map(([x, y, z]) => { return [x, y + 0.72, z - 0.2]; }), [0, 1, 0], { wide: 0.16, deep: 1.4, colour: colours.trim, strip: "lips" });
  bar("plaster", line.map(([x, y, z]) => { return [x, y - 0.85, z + 0.5]; }), [0, 1, 0], { wide: 0.4, deep: 0.8, colour: SHADE });
  for (const side of [-1, 1]) {
    for (const [wide, tall, deep, y] of [[4, 1.4, 4, shelf - 1.2], [3.2, 1.3, 3.2, shelf - 2.5], [2.4, 1.3, 2.4, shelf - 3.8], [1.5, 1.2, 1.6, shelf - 5]]) {
      trim.box(wide, tall, deep, { at: [side * (15.6 + (4 - wide) * 0.35), y, 27.4], colour: SHADE, strip: ["frieze", "lips"][Math.floor(tall * 10) % 2] });
    }
    carvedBar([[side * 13.4, shelf + 0.8, 27.6], [side * 12.6, 18, 27.2], [side * 9, 31, 27]], TO_FAR, { wide: 0.8, deep: 0.7, colour: colours.wall, trimColour: colours.carved });
  }
}

// The gate: two straight pillars on broken rock, a lamp on each, and the boulder
// between them and the arch. Two heavier pillars stand further in.
function addGate(builder, colours, heightAt, glows) {
  const { batch, splinter, boulder, carvedBar, brightShards, random } = builder;
  for (const side of [-1, 1]) {
    const x = side * 5.6;
    carvedBar([[x, FLOOR - 1.2, 25], [x, FLOOR + 14, 25], [x + side * 1.4, FLOOR + 22, 25], [x + side * 1.6, 32, 25]], TO_NEAR, { wide: [0.8, 0.7, 0.8, 1.1], deep: [0.8, 0.7, 0.7, 0.8], colour: 0x1d241d, trimColour: 0x2a2e24, band: 0.2, isBothSides: true, shine: 0.15 });
    // Its lamp hangs on the inner edge, and is seen from both sides.
    const lamp = [x - side * 0.94, FLOOR + 6.7, 25];
    batch("trim").box(0.34, 0.2, 0.4, { at: [lamp[0] + side * 0.1, lamp[1] - 0.36, 25], colour: colours.trim, strip: "lips" });
    brightShards([lamp[0], lamp[1] - 0.24, 25], 4, 0.55, 0xfff3b0);
    glows.push([...lamp, 2.2, [0.8, 0.74, 0.28]]);
    // Broken rock climbs up its foot.
    for (let index = 0; index < 9; index += 1) {
      const angle = (index / 9) * 6.28 + random() * 0.5;
      const at = [x + Math.cos(angle) * 1.35, 25 + Math.sin(angle) * 1.35];
      splinter([at[0], heightAt(...at) - 0.4, at[1]], 1.3 + random() * 2.1, 0.55 + random() * 0.4, [0x2a2d22, 0x363a2c][index % 2], "rock", [(random() - 0.5) * 0.2, random() * 6, (random() - 0.5) * 0.2], 0.8);
    }
    boulder([x + side * 1.9, heightAt(x + side * 1.9, 24), 23.8], 1, 0x2a2d22, "rock", 0.8);

    // The heavier pair, on rock feet as tall as two people.
    const wide = side * 11;
    carvedBar([[wide, FLOOR - 0.8, 13], [wide, FLOOR + 11, 13], [wide + side * 1.4, FLOOR + 17, 13], [wide + side * 2, 32, 13]], TO_NEAR, { wide: [1.3, 1.25, 1.35, 1.7], deep: 1.15, colour: 0x23271e, trimColour: 0x31352a, band: 0.26, isBothSides: true });
    for (let index = 0; index < 11; index += 1) {
      const angle = (index / 11) * 6.28 + random() * 0.4;
      const at = [wide + Math.cos(angle) * 2, 13 + Math.sin(angle) * 1.8];
      splinter([at[0], heightAt(...at) - 0.5, at[1]], 2.6 + random() * 2.6, 0.9 + random() * 0.5, [0x3c3a2d, 0x302f24][index % 2], "slate", [(random() - 0.5) * 0.16, random() * 6, (random() - 0.5) * 0.16], 0.6);
    }
    boulder([wide - side * 2.6, heightAt(wide - side * 2.6, 14.4), 14.6], 1.2, 0x3c3a2d, "slate", 0.8);
  }
  // A split boulder lies in the way, a little to the right.
  for (const [across, along, size] of [[0.8, 28.2, 1], [2.5, 28.5, 1.25], [3.9, 27.9, 0.8], [-0.4, 28.9, 0.5], [1.6, 27.2, 0.6]]) {
    boulder([across, heightAt(across, along) - 0.1, along], size, [0x3a4134, 0x2f362b][Math.floor(size * 4) % 2], "slate", 1.3);
  }
}

// The hollow with its black water, and the bank of sand with the two stones.
function addFloorOf(builder, colours, heightAt) {
  const { batch, ground, scatter, splinter, boulder, rock, amount, random, kit } = builder;
  ground("flagstone", [-9.5, 9.5, 13, 31], amount(2, 2.4, 3), () => { return YELLOW_WATER; }, 0x0c0e08, { kindAt() { return 3; } });
  // Small pale crystals grow along the water and in rows on the edge of the bank.
  scatter("crystal", amount(700, 300, 90), (next) => {
    const x = (next() - 0.5) * 26;
    const z = 14 + next() * 15;
    const wet = wetStripAt(x, z);
    if (wet < 0.04 || wet > 0.42) {
      return null;
    }
    return [x, z];
  }, heightAt, [0xb9b48c, 0x9a9870, 0x7c7b5a]);
  scatter("crystal", amount(900, 380, 130), (next) => {
    const x = (next() - 0.5) * 24;
    if (Math.abs(x) < 3.4 && next() < 0.75) {
      return null;
    }
    return [x, 13.3 - Math.abs(x) * 0.05 + (next() - 0.5) * 1.3];
  }, heightAt, [0xcac49a, 0xaaa67c, 0x8d8a64]);
  // Low round steps, worn into the sand.
  for (const [radius, top] of [[2.7, -0.03], [2.1, 0.03], [1.5, 0.09], [0.9, 0.14]]) {
    addTurned(kit, batch("flagstone"), [0.2, 0, 11.2], [[radius + 0.7, FLOOR + top - 0.3], [radius + 0.12, FLOOR + top - 0.06], [radius - 0.1, FLOOR + top], [0, FLOOR + top + 0.01]], 44, 7, { colour: colours.sand, shine: 0.2 });
  }
  // The standing stones: tall, sharp, narrow, and not alike. The left one leans.
  const [left, right] = [heightAt(-3.5, 9.5), heightAt(3.5, 9.5)];
  rock("slate", stoneCuts(random, 3.9, 0.7, 0.46), { at: [-3.5, left - 0.35, 9.5], turn: [0.03, 0.5, 0.07], colour: 0xe0d8b4, bevel: 0.035, shine: -0.4 });
  rock("slate", stoneCuts(random, 3.5, 0.84, 0.52), { at: [3.6, right - 0.35, 9.5], turn: [-0.03, -0.7, -0.05], colour: 0xd8cfaa, bevel: 0.035, shine: -0.4 });
  for (const [x, z, height, wide] of [[-4.3, 9.1, 1.2, 0.5], [-3, 10.2, 0.7, 0.45], [-4.1, 10.2, 0.9, 0.4], [4.5, 9.2, 1.5, 0.55], [3.1, 10.3, 0.8, 0.4], [4.2, 10.3, 1.1, 0.4]]) {
    splinter([x, heightAt(x, z) - 0.25, z], height, wide, 0xb5ad8c, "slate", [(random() - 0.5) * 0.3, random() * 6, (random() - 0.5) * 0.3]);
  }
  for (const [x, z, size] of [[-6.4, 11.6, 0.5], [6.9, 12, 0.7], [-7.6, 16.6, 0.8], [7.8, 18.6, 0.6], [-8.4, 21, 1], [9, 22.4, 0.9]]) {
    boulder([x, heightAt(x, z), z], size, 0x5d604a, "slate", 0.4);
  }
}

// The cuts of a standing stone: a narrow blade of rock that ends in a slanting point.
function stoneCuts(random, height, wide, deep) {
  const cuts = layerCuts(random, [-wide, 0, -deep], [wide, height * 1.02, deep], 0);
  const lean = 0.5 + random() * 0.3;
  cuts.push(
    cutThrough([wide * 0.35, height, 0], [1, 0.34 * lean, 0.15]), cutThrough([-wide * 0.2, height, 0], [-1, 0.17, -0.1]), cutThrough([0, height * 0.98, deep * 0.2], [0.1, 0.24, 1]), cutThrough([0, height * 0.98, -deep * 0.2], [-0.1, 0.2, -1]),
    cutThrough([wide * 0.9, height * 0.42, 0], [1, 0.12, 0.7]), cutThrough([-wide * 0.85, height * 0.3, 0], [-1, 0.1, 0.8]),
  );
  return cuts;
}

// The same colours, but only so much of their light.
function darkened(colours, share) {
  const result = {};
  for (const [name, colour] of Object.entries(colours)) {
    result[name] = [16, 8, 0].reduce((sum, bits) => { return sum + (Math.round(((colour >> bits) & 255) * share) << bits); }, 0);
  }
  return result;
}

export function addYellow(builder, colours, heightAt, glows) {
  addFarEnd(builder, colours, heightAt, glows);
  // What stands towards the way in is dark, so that it is only a shape in the haze when you look back.
  const dark = darkened(colours, 0.2);
  addSides(builder, dark);
  addNearWall(builder, dark);
  addGate(builder, dark, heightAt, glows);
  addFloorOf(builder, colours, heightAt);
}

// The smoke in the light: a few sheets across the room, one behind the other, with
// soft clouds that drift and rise in them. The corners stay clear and dark.
const SMOKE_FRAGMENT = `
  varying vec2 vMap;
  varying vec3 vPlace;
  uniform sampler2D uGrain;
  uniform float uMoment;
  uniform float uStrength;
  ${MIST}
  void main() {
    vec2 at = vMap * 2.0 - 1.0;
    float soft = max(0.0, 1.0 - at.x * at.x) * smoothstep(0.0, 0.22, vMap.y) * smoothstep(1.0, 0.45, vMap.y);
    // It hangs in tall torn curtains.
    vec2 drift = vec2(vMap.x * 0.62 + vPlace.x * 0.043, vMap.y * 0.13 + vPlace.x * 0.071 - uMoment * 0.0035);
    float bend = texture2D(uGrain, drift * 0.6 + vec2(uMoment * 0.0021, 0.0)).r - 0.5;
    float cloud = texture2D(uGrain, drift + vec2(bend * 0.16, bend * 0.3)).g;
    float thread = texture2D(uGrain, vec2(drift.x * 2.7 + bend * 0.2, drift.y * 0.7 + 0.3)).g;
    float light = soft * smoothstep(0.3, 0.85, cloud * 0.72 + thread * 0.28) * smoothstep(4.0, 14.0, length(vPlace - cameraPosition));
    light *= 1.0 - 0.6 * uBackDim * smoothstep(-0.3, 0.5, dot(normalize(vPlace - cameraPosition), uMistBackWay));
    // It is brightest towards the light at the far left.
    float beside = 1.0 / (1.0 + dot(uGlowAt - vPlace, uGlowAt - vPlace) / 260.0);
    gl_FragColor = vec4(mix(vec3(0.075, 0.1, 0.008), vec3(0.3, 0.3, 0.08), beside) * light * uStrength * uMistShare, 1.0);
  }
`;
export function makeSmoke(kit, quality, stone) {
  const { THREE } = kit;
  const sheets = { high: 7, medium: 5, low: 3 }[quality];
  const batch = kit.makeBatch(1);
  for (let sheet = 0; sheet < sheets; sheet += 1) {
    const share = (sheet + 0.5) / sheets;
    batch.add(new THREE.PlaneGeometry(27, 17), { at: [-2.4 + (sheet % 2) * 2, FLOOR + 7.6, -9 + share * 30], turn: [0, (sheet % 3 - 1) * 0.12, 0], keepsMap: true });
  }
  const material = stone.own(new THREE.ShaderMaterial({
    uniforms: Object.assign({ uMoment: { value: 0 }, uGrain: { value: stone.clouds }, uStrength: { value: 5 / sheets } }, stone.mist),
    vertexShader: "varying vec2 vMap; varying vec3 vPlace; void main() { vMap = uv; vec4 place = modelMatrix * vec4(position, 1.0); vPlace = place.xyz; gl_Position = projectionMatrix * viewMatrix * place; }",
    fragmentShader: SMOKE_FRAGMENT,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  const mesh = new THREE.Mesh(batch.join(), material);
  mesh.renderOrder = 5;
  return mesh;
}
