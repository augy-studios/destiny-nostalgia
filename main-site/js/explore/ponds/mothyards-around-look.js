// Explore: what the dirt, the sandstone, the rust and the concrete of the
// Mothyards look like (see mothyards-around.js). Four pictures are painted here,
// once, and tile. One material draws every solid thing of the place: each corner
// says what it is made of (KIND) and the shader mixes the pictures for it.

import { seededRandom } from "../../fishing/fish-models.js";
import { drawWrapped, paintSurface } from "./around-kit.js";

const FULL_TURN = Math.PI * 2;

// What a face can be made of (the first number of `mark`).
export const KIND = { ground: 0, rock: 1, metal: 2, concrete: 3, corrugated: 4, glass: 5, lattice: 6, lamp: 7, far: 8, pipes: 9, ball: 10, road: 11, slabs: 12, cave: 13 };

/* ------------------------------------------------------------------ */
/* Pictures                                                             */
/* ------------------------------------------------------------------ */

// A soft round stain at a place, wrapped round the edges of the picture.
function stain(pen, size, pointX, pointY, reach, ink, strength) {
  drawWrapped(pen, size, function wash() {
    const blend = pen.createRadialGradient(pointX, pointY, 0, pointX, pointY, reach);
    blend.addColorStop(0, "rgba(" + ink + "," + strength + ")");
    blend.addColorStop(0.55, "rgba(" + ink + "," + strength * 0.5 + ")");
    blend.addColorStop(1, "rgba(" + ink + ",0)");
    pen.fillStyle = blend;
    pen.fillRect(pointX - reach, pointY - reach, reach * 2, reach * 2);
  });
}

// A thin crooked line that wanders on from a place. `heading` is the way it
// sets out, or it goes anywhere.
function wander(pen, size, random, look) {
  let pointX = random() * size;
  let pointY = random() * size;
  let heading = random() * FULL_TURN;
  if (look.heading !== undefined) {
    heading = look.heading + (random() - 0.5) * 0.5;
  }
  const places = [[pointX, pointY]];
  for (let step = 0; step < look.steps; step += 1) {
    heading = heading + (random() - 0.5) * look.bend;
    pointX = pointX + Math.cos(heading) * look.stride;
    pointY = pointY + Math.sin(heading) * look.stride;
    places.push([pointX, pointY]);
  }
  drawWrapped(pen, size, function trace() {
    for (const layer of look.layers) {
      pen.strokeStyle = layer.ink;
      pen.lineWidth = layer.width;
      pen.beginPath();
      places.forEach(function goOn(place, index) {
        if (index === 0) {
          pen.moveTo(place[0], place[1] + layer.lower);
        } else {
          pen.lineTo(place[0], place[1] + layer.lower);
        }
      });
      pen.stroke();
    }
  });
}

// Trodden sand with grit, small stones and dead stalks.
function paintGround(pen, size) {
  const random = seededRandom(6101);
  const scale = size / 1024;
  pen.fillStyle = "#93795c";
  pen.fillRect(0, 0, size, size);
  for (let index = 0; index < 230; index += 1) {
    let ink = "186,158,124";
    if (random() < 0.55) {
      ink = "84,64,46";
    }
    stain(pen, size, random() * size, random() * size, size * (0.012 + random() * 0.08), ink, 0.1 + random() * 0.2);
  }
  for (let index = 0; index < 3400; index += 1) {
    const pointX = random() * size;
    const pointY = random() * size;
    const reach = (0.9 + random() * random() * random() * 11) * scale;
    const turn = random() * FULL_TURN;
    const light = 104 + random() * 92;
    drawWrapped(pen, size, function stone() {
      pen.fillStyle = "rgba(48,36,26,0.5)";
      pen.beginPath();
      pen.ellipse(pointX + reach * 0.24, pointY + reach * 0.44, reach * 1.1, reach * 0.78, turn, 0, FULL_TURN);
      pen.fill();
      pen.fillStyle = "rgb(" + Math.round(light * 1.06) + "," + Math.round(light * 0.89) + "," + Math.round(light * 0.72) + ")";
      pen.beginPath();
      pen.ellipse(pointX, pointY, reach, reach * 0.68, turn, 0, FULL_TURN);
      pen.fill();
    });
  }
  // Dead stalks and leaves, in drifts.
  const litter = ["#6d5a30", "#8d7a44", "#4f4426", "#a8925c", "#3c3220", "#7a6a3a"];
  for (let drift = 0; drift < 150; drift += 1) {
    const middleX = random() * size;
    const middleY = random() * size;
    const spread = size * (0.02 + random() * 0.07);
    for (let index = 0; index < 24; index += 1) {
      const pointX = middleX + (random() - 0.5) * spread * 2;
      const pointY = middleY + (random() - 0.5) * spread * 2;
      const way = random() * FULL_TURN;
      const long = (4 + random() * 15) * scale;
      const ink = litter[Math.floor(random() * litter.length)];
      drawWrapped(pen, size, function strew() {
        pen.strokeStyle = ink;
        pen.lineWidth = (0.8 + random() * 1.2) * scale;
        pen.beginPath();
        pen.moveTo(pointX, pointY);
        pen.lineTo(pointX + Math.cos(way) * long, pointY + Math.sin(way) * long);
        pen.stroke();
      });
    }
  }
}

// Sandstone in uneven beds: broad smooth ones, bunches of thin ones, dark gaps
// under lips, pits and upright cracks.
function paintRock(pen, size) {
  const random = seededRandom(2214);
  const scale = size / 1024;
  pen.fillStyle = "#a88462";
  pen.fillRect(0, 0, size, size);
  // Every bed is drawn as a wavy band; the waves tile across.
  let row = 0;
  while (row < size) {
    const isBunch = random() < 0.45;
    let thick = size * (0.022 + random() * 0.055);
    if (isBunch) {
      thick = size * (0.005 + random() * 0.012);
    }
    const light = 0.74 + random() * 0.4;
    const waves = [random() * FULL_TURN, random() * FULL_TURN, random() * FULL_TURN];
    const lift = 3 * scale + random() * 5 * scale;
    const top = row;
    const bandHeight = thick;
    const shadow = 0.12 + random() * 0.36;
    // Bits have broken out of its edge, so that it steps up and down.
    const steps = [];
    let depth = 0;
    for (let step = 0; step < 65; step += 1) {
      if (random() < 0.3) {
        depth = (random() - 0.35) * Math.min(thick * 0.55, 15 * scale);
      }
      steps.push(depth + (random() - 0.5) * 2.4 * scale);
    }
    steps[64] = steps[0];
    drawWrapped(pen, size, function bed() {
      function edge(across) {
        const turn = (across / size) * FULL_TURN;
        return (Math.sin(turn + waves[0]) + 0.6 * Math.sin(turn * 3 + waves[1]) + 0.35 * Math.sin(turn * 7 + waves[2])) * lift + steps[Math.round(across / size * 64)];
      }
      pen.fillStyle = "rgb(" + Math.round(164 * light) + "," + Math.round(134 * light) + "," + Math.round(106 * light) + ")";
      pen.beginPath();
      pen.moveTo(0, top + edge(0));
      for (let across = 0; across <= size; across += size / 64) {
        pen.lineTo(across, top + edge(across));
      }
      pen.lineTo(size, top + bandHeight + 14 * scale);
      pen.lineTo(0, top + bandHeight + 14 * scale);
      pen.closePath();
      pen.fill();
      for (const layer of [["rgba(238,204,160,0.5)", 2.4 * scale, 2.2 * scale], ["rgba(38,24,14," + shadow + ")", (2 + random() * 4) * scale, -1.4 * scale]]) {
        pen.strokeStyle = layer[0];
        pen.lineWidth = layer[1];
        pen.beginPath();
        for (let across = 0; across <= size; across += size / 64) {
          pen.lineTo(across, top + edge(across) + layer[2]);
        }
        pen.stroke();
      }
    });
    row = row + thick;
  }
  for (let index = 0; index < 190; index += 1) {
    const pointX = random() * size;
    const pointY = random() * size;
    const wide = size * (0.02 + random() * 0.13);
    let ink = "226,190,146,";
    if (random() < 0.62) {
      ink = "62,42,28,";
    }
    const strength = 0.08 + random() * 0.2;
    drawWrapped(pen, size, function smear() {
      pen.fillStyle = "rgba(" + ink + strength + ")";
      pen.beginPath();
      pen.ellipse(pointX, pointY, wide, size * (0.003 + (index % 7) * 0.003), 0, 0, FULL_TURN);
      pen.fill();
    });
  }
  // Pits and grit.
  for (let index = 0; index < 1500; index += 1) {
    const pointX = random() * size;
    const pointY = random() * size;
    const reach = (0.7 + random() * 2.6) * scale;
    pen.fillStyle = "rgba(52,34,22," + (0.12 + random() * 0.3) + ")";
    pen.fillRect(pointX, pointY, reach * 1.8, reach);
  }
  // Blocks: short upright joints from bed to bed, dark, with one side lit.
  for (let joint = 0; joint < 150; joint += 1) {
    const pointX = random() * size;
    const pointY = random() * size;
    const long = size * (0.015 + random() * 0.05);
    const wide = (2 + random() * 7) * scale;
    const lean = (random() - 0.5) * 12 * scale;
    drawWrapped(pen, size, function split() {
      pen.fillStyle = "rgba(30,20,13," + (0.22 + (joint % 5) * 0.08) + ")";
      pen.beginPath();
      pen.moveTo(pointX, pointY);
      pen.lineTo(pointX + wide, pointY);
      pen.lineTo(pointX + wide * 0.4 + lean, pointY + long);
      pen.closePath();
      pen.fill();
      pen.strokeStyle = "rgba(230,200,160,0.35)";
      pen.lineWidth = 1.6 * scale;
      pen.beginPath();
      pen.moveTo(pointX + wide + scale, pointY);
      pen.lineTo(pointX + wide * 0.4 + lean + scale, pointY + long);
      pen.stroke();
    });
  }
  // Upright cracks, each with a lit lip.
  for (let crack = 0; crack < 26; crack += 1) {
    wander(pen, size, random, {
      steps: 6 + Math.floor(random() * 16), stride: 10 * scale, bend: 0.9, heading: Math.PI / 2,
      layers: [{ ink: "rgba(232,196,150,0.32)", width: 2 * scale, lower: 2.4 * scale }, { ink: "rgba(34,20,12,0.7)", width: (1.4 + random() * 2.4) * scale, lower: 0 }],
    });
  }
}

// The skin of an old airliner: plates with rivets, salmon and cream paint that
// has come off in blocks, and rust that has run down from every joint.
function paintMetal(pen, size) {
  const random = seededRandom(7345);
  const scale = size / 1024;
  pen.fillStyle = "#93594a";
  pen.fillRect(0, 0, size, size);
  for (let index = 0; index < 260; index += 1) {
    let ink = "72,38,30";
    const pick = random();
    if (pick < 0.3) {
      ink = "182,116,92";
    } else if (pick < 0.45) {
      ink = "122,76,62";
    }
    stain(pen, size, random() * size, random() * size, size * (0.01 + random() * 0.08), ink, 0.16 + random() * 0.32);
  }
  // Old paint: blocks that end at the plates' joints, eaten into by rust.
  const plate = size / 8;
  for (let index = 0; index < 70; index += 1) {
    const left = Math.floor(random() * 16) * plate / 2;
    const top = Math.floor(random() * 16) * plate / 2;
    const width = plate * (0.5 + Math.floor(random() * 3) * 0.5);
    const height = plate * (0.5 + Math.floor(random() * 3) * 0.5);
    let ink = "212,168,144,";
    if (random() < 0.35) {
      ink = "226,204,182,";
    }
    const strength = 0.05 + random() * 0.12;
    const bites = [];
    for (let bite = 0; bite < 60; bite += 1) {
      bites.push([random(), random(), random(), random()]);
    }
    drawWrapped(pen, size, function patch() {
      pen.fillStyle = "rgba(" + ink + strength + ")";
      pen.fillRect(left, top, width, height);
      for (const bite of bites) {
        let biteX = left + bite[0] * width;
        let biteY = top + bite[1] * height;
        if (bite[2] < 0.6) {
          biteY = top + Math.round(bite[1]) * height;
        }
        pen.fillStyle = "rgba(134,82,66," + (0.25 + bite[3] * 0.45) + ")";
        pen.beginPath();
        pen.ellipse(biteX, biteY, (0.6 + bite[2] * bite[2] * 5) * scale, (0.6 + bite[3] * bite[3] * 3) * scale, bite[3] * 3, 0, FULL_TURN);
        pen.fill();
      }
    });
  }
  // Rust that has run.
  for (let index = 0; index < 330; index += 1) {
    const left = random() * size;
    const top = Math.floor(random() * 16) * plate / 2;
    const long = size * (0.02 + random() * random() * 0.2);
    const wide = (1 + random() * 5) * scale;
    let ink = "64,32,24,";
    if (random() < 0.35) {
      ink = "168,84,54,";
    }
    const strength = 0.2 + random() * 0.4;
    drawWrapped(pen, size, function run() {
      const fade = pen.createLinearGradient(0, top, 0, top + long);
      fade.addColorStop(0, "rgba(" + ink + strength + ")");
      fade.addColorStop(1, "rgba(" + ink + "0)");
      pen.fillStyle = fade;
      pen.fillRect(left, top, wide, long);
    });
  }
  // Joints and rivets.
  for (let line = 0; line < 16; line += 1) {
    const place = line * plate / 2;
    pen.fillStyle = "rgba(30,16,12,0.6)";
    pen.fillRect(0, place, size, 1.8 * scale);
    pen.fillStyle = "rgba(240,196,166,0.25)";
    pen.fillRect(0, place + 2 * scale, size, 1.4 * scale);
    if (line % 2 === 0) {
      pen.fillStyle = "rgba(30,16,12,0.55)";
      pen.fillRect(place, 0, 1.8 * scale, size);
    }
    for (let rivet = 0; rivet < 64; rivet += 1) {
      pen.fillStyle = "rgba(38,20,14,0.5)";
      pen.fillRect(rivet * size / 64, place + 6 * scale, 2 * scale, 2 * scale);
    }
  }
  for (let index = 0; index < 90; index += 1) {
    wander(pen, size, random, { steps: 3, stride: (6 + random() * 18) * scale, bend: 0.4, layers: [{ ink: "rgba(238,206,180," + (0.1 + random() * 0.25) + ")", width: 0.9 * scale, lower: 0 }] });
  }
}

// Old concrete, cast in boards, with stains that have run down it.
function paintConcrete(pen, size) {
  const random = seededRandom(918);
  const scale = size / 1024;
  pen.fillStyle = "#b9b1a6";
  pen.fillRect(0, 0, size, size);
  for (let index = 0; index < 190; index += 1) {
    let ink = "222,216,206";
    if (random() < 0.58) {
      ink = "116,104,92";
    }
    stain(pen, size, random() * size, random() * size, size * (0.02 + random() * 0.12), ink, 0.07 + random() * 0.16);
  }
  for (let line = 0; line < 8; line += 1) {
    pen.fillStyle = "rgba(70,60,52," + (0.2 + random() * 0.3) + ")";
    pen.fillRect(0, line * size / 8, size, 2 * scale);
    if (line % 2 === 0) {
      pen.fillRect(line * size / 8, 0, 2 * scale, size);
    }
  }
  for (let index = 0; index < 220; index += 1) {
    const left = random() * size;
    const top = Math.floor(random() * 8) * size / 8 + random() * 14 * scale;
    const long = size * (0.04 + random() * random() * 0.34);
    const wide = (1.5 + random() * 9) * scale;
    let ink = "74,62,52,";
    if (random() < 0.3) {
      ink = "142,86,58,";
    }
    const strength = 0.1 + random() * 0.26;
    drawWrapped(pen, size, function run() {
      const fade = pen.createLinearGradient(0, top, 0, top + long);
      fade.addColorStop(0, "rgba(" + ink + strength + ")");
      fade.addColorStop(1, "rgba(" + ink + "0)");
      pen.fillStyle = fade;
      pen.fillRect(left, top, wide, long);
    });
  }
  for (let index = 0; index < 900; index += 1) {
    pen.fillStyle = "rgba(62,54,48," + (0.1 + random() * 0.3) + ")";
    pen.fillRect(random() * size, random() * size, (1 + random() * 3) * scale, (1 + random() * 2) * scale);
  }
  for (let crack = 0; crack < 11; crack += 1) {
    wander(pen, size, random, {
      steps: 26, stride: 10 * scale, bend: 1.1,
      layers: [{ ink: "rgba(236,230,220,0.4)", width: 1.6 * scale, lower: 1.8 * scale }, { ink: "rgba(48,40,34,0.6)", width: 1.7 * scale, lower: 0 }],
    });
  }
}

// How many pixels a side the pictures have.
export function pictureSizeFor(quality) {
  if (quality === "low") {
    return 400;
  }
  if (quality === "medium") {
    return 700;
  }
  return 1024;
}

// Paints the four pictures, with breaks between them. Returns [ground, rock,
// metal, concrete].
export async function paintSurfaces(THREE, quality, breathe) {
  const size = pictureSizeFor(quality);
  const list = [];
  for (const paint of [paintGround, paintRock, paintMetal, paintConcrete]) {
    list.push(paintSurface(THREE, size, paint));
    await breathe();
  }
  return list;
}

/* ------------------------------------------------------------------ */
/* The one material                                                     */
/* ------------------------------------------------------------------ */

const SOLID_VERTEX = [
  // Metres across and along the face.
  "attribute vec2 place;",
  // What it is made of, and three numbers from 0 to 255 that mean something
  // else for every kind (see SOLID_COLOUR).
  "attribute vec4 mark;",
  "varying vec2 solidPlace;",
  "varying vec4 solidMark;",
  "varying vec3 solidWorld;",
  "varying vec3 solidNormal;",
].join("\n");

const SOLID_HEAD = [
  "varying vec2 solidPlace;",
  "varying vec4 solidMark;",
  "varying vec3 solidWorld;",
  "varying vec3 solidNormal;",
  "uniform sampler2D groundMap;",
  "uniform sampler2D rockMap;",
  "uniform sampler2D metalMap;",
  "uniform sampler2D concreteMap;",
  // How far it is to the closest ruts (red) and to the road (green).
  "uniform sampler2D wayMap;",
  "uniform float solidWetness;",
  // Reads a picture at `size` metres a tile with slopes worked out beforehand.
  "vec3 readAt(sampler2D picture, vec2 spot, vec2 slopeX, vec2 slopeY, float size) {",
  "  return textureGrad(picture, spot / size, slopeX / size, slopeY / size).rgb;",
  "}",
  // Soft noise from 0 to 1 with a soft patch every metre, and three layers of it.
  "float swell(vec2 spot) {",
  "  vec2 cell = floor(spot);",
  "  vec2 inside = fract(spot);",
  "  inside = inside * inside * (3.0 - 2.0 * inside);",
  "  vec4 numbers;",
  "  for (int corner = 0; corner < 4; corner++) {",
  "    vec2 place = cell + vec2(float(corner % 2), float(corner / 2));",
  "    vec3 mixed = fract(vec3(place.xyx) * 0.1031);",
  "    mixed += dot(mixed, mixed.yzx + 33.33);",
  "    numbers[corner] = fract((mixed.x + mixed.y) * mixed.z);",
  "  }",
  "  return mix(mix(numbers.x, numbers.y, inside.x), mix(numbers.z, numbers.w, inside.x), inside.y);",
  "}",
  "float drift(vec2 spot) {",
  "  return 0.52 * swell(spot) + 0.31 * swell(spot.yx * 2.3 + 17.0) + 0.17 * swell(spot * 5.3 + 5.0);",
  "}",
  // Cracked plates of many sides: how far it is to the closest crack, in plates, and
  // a number of its own for every plate.
  "vec2 platesAt(vec2 spot) {",
  "  vec2 cell = floor(spot);",
  "  vec2 inside = fract(spot);",
  "  vec2 closest = vec2(0.0);",
  "  vec2 own = vec2(0.0);",
  "  float least = 9.0;",
  "  for (int step = 0; step < 9; step++) {",
  "    vec2 next = vec2(float(step % 3) - 1.0, float(step / 3) - 1.0);",
  "    vec2 way = next + 0.12 + 0.76 * fract(sin(vec2(dot(cell + next, vec2(127.1, 311.7)), dot(cell + next, vec2(269.5, 183.3)))) * 4358.5) - inside;",
  "    float far = dot(way, way);",
  "    if (far < least) { least = far; closest = way; own = cell + next; }",
  "  }",
  "  float edge = 9.0;",
  "  for (int step = 0; step < 9; step++) {",
  "    vec2 next = vec2(float(step % 3) - 1.0, float(step / 3) - 1.0);",
  "    vec2 way = next + 0.12 + 0.76 * fract(sin(vec2(dot(cell + next, vec2(127.1, 311.7)), dot(cell + next, vec2(269.5, 183.3)))) * 4358.5) - inside;",
  "    vec2 apart = way - closest;",
  "    float far = dot(apart, apart);",
  "    if (far > 0.0001) { edge = min(edge, dot(0.5 * (way + closest), apart / sqrt(far))); }",
  "  }",
  "  return vec2(edge, fract(sin(dot(own, vec2(41.3, 289.1))) * 951.1));",
  "}",
  // 1 on a line of the grid that is `wide` of a cell across, 0 between.
  "float barAt(float value, float wide) {",
  "  return step(abs(fract(value) - 0.5), wide * 0.5);",
  "}",
].join("\n");

// Which side of a face is seen, whichever way round its corners go.
const FACING = [
  "vec3 seenFace = cross(dFdx(vViewPosition), dFdy(vViewPosition));",
  "float faceDirection = 1.0;",
  "if (dot(seenFace, vNormal) < 0.0) { faceDirection = -1.0; }",
].join("\n");

const SOLID_COLOUR = [
  "float kind = floor(solidMark.x + 0.5);",
  "vec3 share = solidMark.yzw / 255.0;",
  "vec3 worldNormal = normalize(solidNormal) * faceDirection;",
  "vec2 slopeX = dFdx(solidPlace);",
  "vec2 slopeY = dFdy(solidPlace);",
  "vec2 flatX = dFdx(solidWorld.xz);",
  "vec2 flatY = dFdy(solidWorld.xz);",
  // The upright picture lies along whichever way the face runs.
  "float runs = dot(solidWorld.xz, vec2(0.83, 0.56));",
  "if (abs(worldNormal.x) > abs(worldNormal.z)) { runs = dot(solidWorld.xz, vec2(0.34, 0.94)); }",
  "vec2 upright = vec2(runs, solidWorld.y);",
  "vec2 uprightX = vec2(length(flatX) * sign(flatX.x + flatX.y), dFdx(solidWorld.y));",
  "vec2 uprightY = vec2(length(flatY) * sign(flatY.x + flatY.y), dFdy(solidWorld.y));",
  // Loose rock has its own way round, without a joint where it turns.
  "if (kind > 0.5 && kind < 1.5) {",
  "  upright = vec2(solidPlace.x, solidWorld.y);",
  "  uprightX = vec2(slopeX.x, uprightX.y);",
  "  uprightY = vec2(slopeY.x, uprightY.y);",
  "}",
  "float broad = drift(solidWorld.xz / 41.0 + 7.0);",
  "float middle = drift(solidWorld.zx / 8.3 + 31.0);",
  "float nearBy = 1.0 - smoothstep(4.0, 26.0, vFogDepth);",
  // Inside a stone one looks out through it instead of into the dark.
  "if (kind > 0.5 && kind < 1.5) {",
  "  if (share.z > 0.75 && faceDirection > 0.0) { discard; }",
  "  if (share.z > 0.25 && share.z < 0.75 && faceDirection < 0.0) { discard; }",
  "}",
  "vec3 solidColour = vec3(0.5);",
  "vec3 solidGlow = vec3(0.0);",
  "if (kind < 1.5) {",
  // Ground (share: grass, bare rock, wet), and rock (share: grass on top, dark, 0).
  "  vec3 rock = readAt(rockMap, upright + vec2(0.0, 0.5 * middle), uprightX, uprightY, 9.5);",
  "  vec3 rockBroad = readAt(rockMap, upright.yx + 3.0, uprightX.yx, uprightY.yx, 31.0);",
  "  rock = rock * (0.8 + 1.35 * rockBroad.g);",
  "  if (nearBy > 0.0) { rock *= mix(1.0, 0.45 + 1.7 * readAt(groundMap, upright, uprightX, uprightY, 2.3).g, nearBy * 0.7); }",
  "  vec3 dirt = readAt(groundMap, solidWorld.xz, flatX, flatY, 4.2);",
  "  vec3 fine = readAt(groundMap, solidWorld.zx + 1.7, flatX.yx, flatY.yx, 1.4);",
  "  dirt *= mix(1.0, 0.5 + 2.1 * fine.g, 0.55 * nearBy);",
  "  float level = smoothstep(0.72, 0.90, worldNormal.y + (middle - 0.5) * 0.26);",
  // Smooth worn rock seen from above: the dirt's picture, very faint, and pits.
  "  vec3 worn = vec3(0.47, 0.33, 0.225) * (0.6 + 0.8 * middle) * (0.62 + 0.75 * readAt(concreteMap, solidWorld.xz, flatX, flatY, 9.0).g) * (0.76 + 1.1 * dirt.g);",
  // Cracks that branch over it, thin, crooked and gone again after a while.
  "  vec2 bent = solidWorld.xz + 0.5 * vec2(swell(solidWorld.xz * 2.7), swell(solidWorld.zx * 2.7 + 9.0));",
  "  float pixel = length(fwidth(solidWorld.xz)) * 0.7;",
  "  float oneWay = swell(bent / 1.9 + 3.0);",
  "  float otherWay = swell(bent.yx / 1.1 + 40.0);",
  // How many metres it is to the next crack.
  "  float crack = pixel * min(abs(oneWay - 0.5) / max(0.0001, fwidth(oneWay)), abs(otherWay - 0.5) / max(0.0001, fwidth(otherWay)));",
  "  float open = smoothstep(0.50, 0.66, drift(solidWorld.xz / 6.0 + 60.0)) * (1.0 - smoothstep(10.0, 34.0, vFogDepth));",
  "  worn *= mix(1.0, mix(0.5, 1.0, smoothstep(0.004, 0.026, crack)), open);",
  "  float grassHere = share.x;",
  "  float bareHere = share.y;",
  "  if (kind > 0.5) { bareHere = 1.0; }",
  // On open land rock only shows through softly, never as a pale blotch with an edge.
  "  float bare = smoothstep(0.40, mix(0.95, 0.56, step(0.5, kind)), bareHere * 0.6 + (middle - 0.5) * 0.9 + 0.1 + (dirt.g - 0.2) * 0.9);",
  "  if (kind < 0.5) { bare *= 0.8; }",
  // Red-brown soil with gravel and dead leaves in it.
  "  vec3 lying = mix(dirt * vec3(1.34, 1.09, 0.88) * (0.62 + 0.76 * broad), worn, bare);",
  "  float growth = smoothstep(0.26, 0.62, grassHere * 0.82 + (broad - 0.5) * 1.5 + (middle - 0.5) * 0.9 + (fine.g - 0.2) * 0.8 - bare * 0.1);",
  "  vec3 dry = mix(vec3(0.330, 0.250, 0.120), vec3(0.195, 0.180, 0.072), smoothstep(0.38, 0.62, middle * 0.55 + drift(solidWorld.xz / 23.0) * 0.45));",
  "  lying = mix(lying, dry * (0.35 + 3.4 * dirt.g * (0.5 + 2.2 * fine.g)), growth * 0.72);",
  // Low moss in soft yellow-green patches.
  "  float mossy = smoothstep(0.50, 0.70, drift(solidWorld.xz / 5.2 + 90.0) * 0.6 + drift(solidWorld.zx / 1.3 + 12.0) * 0.4) * smoothstep(0.2, 0.55, grassHere) * (1.0 - 0.6 * bare);",
  "  lying = mix(lying, vec3(0.280, 0.255, 0.066) * (0.35 + 3.0 * fine.g), mossy * 0.72);",
  // Two worn ruts where cars have gone, and bare soil beside the road.
  "  if (kind < 0.5) {",
  "    vec2 ways = texture2D(wayMap, (solidWorld.xz + vec2(340.0, 160.0)) / 600.0).rg * vec2(8.0, 16.0);",
  "    float wander = (middle - 0.5) * 0.5;",
  "    float track = smoothstep(2.6, 1.5, ways.x + wander);",
  "    float rut = smoothstep(0.42, 0.16, abs(ways.x + wander * 0.3 - 0.82));",
  "    vec3 soil = dirt * vec3(1.32, 1.02, 0.82) * (0.7 + 0.6 * fine.g);",
  "    lying = mix(lying, soil, max(track * 0.5 * (1.0 - 0.7 * smoothstep(0.45, 0.1, ways.x)), smoothstep(6.8, 3.4, ways.y + (middle - 0.5) * 5.0) * 0.7));",
  "    lying = mix(lying, soil * (0.72 + 0.5 * smoothstep(0.45, 0.62, middle)), rut * 0.85);",
  "  }",
  "  vec3 face = rock * mix(vec3(1.42, 1.08, 0.84), vec3(0.86, 0.80, 0.68), smoothstep(0.35, 0.65, broad) * 0.6 + 0.1) * (0.62 + 0.72 * middle);",
  // Worn soft in places: the beds' dark lines hold only on part of the face.
  "  face = mix(face, vec3(0.30, 0.200, 0.128) * (0.5 + 1.0 * rockBroad.g + 1.1 * dirt.g) * (0.6 + 0.8 * middle), 0.62 * smoothstep(0.40, 0.66, drift(upright / vec2(9.0, 3.4) + 14.0)));",
  "  face = mix(face, dirt * 0.9, 0.28 * smoothstep(0.35, 0.7, worldNormal.y));",
  // The real rock and soil are a dull grey-brown, the rock a little darker.
  "  face = mix(face, dot(face, vec3(0.3, 0.5, 0.2)) * vec3(1.16, 0.99, 0.84), 0.55) * 0.86;",
  "  lying = mix(lying, dot(lying, vec3(0.3, 0.5, 0.2)) * vec3(1.16, 1.0, 0.76), 0.40);",
  "  solidColour = mix(face, lying, level);",
  "  if (kind > 0.5) { solidColour *= 1.0 - 0.55 * share.y; }",
  // Dark and green where it meets the lake.
  "  float overWater = solidWorld.y + 0.2;",
  "  solidColour *= mix(vec3(1.0), vec3(0.40, 0.45, 0.42), smoothstep(1.3, 0.1, overWater + (rock.g - 0.25) * 2.0) * step(solidWorld.y, 3.0));",
  "} else if (kind < 2.5) {",
  // Metal. share: how rusty, how full of holes, windows.
  "  float spread = drift(solidPlace / vec2(2.3, 4.1) + 11.0);",
  "  if (share.y > 0.0) {",
  "    vec2 cell = solidPlace / vec2(0.62, 0.78);",
  "    float torn = drift(solidPlace / 1.7 + 3.0);",
  "    float rib = max(barAt(cell.x, 0.2), barAt(cell.y, 0.16));",
  "    if (torn < share.y && rib < 0.5) { discard; }",
  "  }",
  "  solidColour = readAt(metalMap, solidPlace, slopeX, slopeY, 7.6);",
  "  vec3 closer = readAt(metalMap, solidPlace.yx + 2.3, slopeX.yx, slopeY.yx, 2.1);",
  "  solidColour *= mix(1.0, 0.5 + 2.4 * closer.g, nearBy * 0.55);",
  "  float bitten = smoothstep(0.36, 0.60, share.x * 0.7 + (spread - 0.5) * 1.3 + (solidColour.g - 0.2) * -0.6);",
  "  float light = dot(solidColour, vec3(0.3, 0.5, 0.2));",
  // What is hardly rusty is white paint, dirty along the joints.
  "  vec3 old = mix(vec3(0.86, 0.87, 0.87) * (0.68 + 0.9 * light), mix(vec3(light), solidColour, 0.52) * vec3(1.66, 1.42, 1.28) + vec3(0.085, 0.050, 0.036), smoothstep(0.16, 0.3, share.x));",
  // Bleached on one stretch, still painted on the next.
  "  float bleached = smoothstep(0.42, 0.62, drift(solidPlace.yx / vec2(5.0, 7.4) + 21.0));",
  "  old = mix(old, vec3(light) * vec3(1.9, 1.72, 1.6) + 0.05, bleached * 0.6 * step(0.3, share.x));",
  "  solidColour = mix(old, vec3(0.235, 0.118, 0.082) * (0.45 + 2.5 * light), bitten);",
  // Never blood red: sun-bleached rust.
  "  float grey = dot(solidColour, vec3(0.34, 0.46, 0.2));",
  "  solidColour = mix(solidColour, grey * vec3(1.26, 0.95, 0.82), 0.5);",
  // An airliner's skin: broad salmon and cream patches that run over the plates, and
  // thin lines where the plates meet, a few of them a shade off.
  "  if (share.z > 0.5) {",
  "    vec2 plate = solidPlace / vec2(1.36, 1.9);",
  "    plate.y += 0.5 * mod(floor(plate.x), 2.0);",
  "    float number = fract(sin(dot(floor(plate), vec2(12.9, 78.2))) * 437.5);",
  "    float faded = drift(solidPlace / vec2(4.6, 3.1) + 50.0) * 0.62 + drift(solidPlace / 0.9 + 8.0) * 0.38;",
  "    solidColour = mix(solidColour, vec3(0.60, 0.225, 0.135) * (0.42 + 2.0 * light), 0.62 * smoothstep(0.40, 0.52, faded));",
  "    solidColour = mix(solidColour, vec3(0.66, 0.53, 0.45) * (0.42 + 2.0 * light), smoothstep(0.51, 0.55, faded + (number - 0.5) * 0.07) * 0.86);",
  "    vec2 edge = abs(fract(plate) - 0.5);",
  "    vec2 wide = fwidth(plate);",
  "    float seam = max(smoothstep(0.5 - 0.012 - wide.x, 0.5, edge.x), smoothstep(0.5 - 0.009 - wide.y, 0.5, edge.y)) * (1.0 - smoothstep(0.12, 0.4, max(wide.x, wide.y)));",
  "    solidColour *= (0.88 + 0.2 * number) * (1.0 - 0.45 * seam);",
  "  } else {",
  // Old steel and white paint are greyer.
  "    solidColour = mix(solidColour, vec3(1.10, 1.0, 0.98) * grey, min(1.0, share.z * 2.4));",
  "  }",
  "} else if (kind < 3.5) {",
  // Concrete. share: how dirty, moss or dirt on its top, how bleached (and stained by
  // the rust that runs down over it).
  "  solidColour = readAt(concreteMap, solidPlace, slopeX, slopeY, 9.0);",
  "  vec3 wide = readAt(concreteMap, solidPlace.yx + 4.0, slopeX.yx, slopeY.yx, 47.0);",
  "  solidColour *= 0.52 + 1.05 * wide.g;",
  "  solidColour *= mix(1.0, 0.6 + 0.95 * readAt(concreteMap, solidPlace.yx, slopeX.yx, slopeY.yx, 1.9).g, nearBy * 0.7);",
  "  solidColour = mix(solidColour, solidColour * vec3(0.55, 0.46, 0.38), share.x * smoothstep(0.55, 0.32, wide.r));",
  "  if (share.z > 0.0) {",
  "    float stained = smoothstep(0.50, 0.72, drift(vec2(solidPlace.x / 0.8, solidPlace.y / 5.5) + 23.0));",
  "    solidColour *= (1.0 + 0.95 * share.z) * mix(vec3(1.0), vec3(0.72, 0.47, 0.37), stained * 0.75 * share.z);",
  "  }",
  "  float dusty = smoothstep(0.6, 0.9, worldNormal.y) * share.y;",
  "  solidColour = mix(solidColour, readAt(groundMap, solidWorld.xz, flatX, flatY, 4.2) * vec3(0.9, 0.9, 0.75), dusty * smoothstep(0.35, 0.6, middle));",
  "} else if (kind < 4.5) {",
  // Corrugated sheets. share: how rusty, 0, 0.
  "  float wave = solidPlace.x / 0.24;",
  "  float clear = 1.0 - smoothstep(0.25, 0.7, fwidth(wave));",
  "  float ridge = 0.5 + 0.5 * sin(wave * 6.2832);",
  "  float sheet = floor(solidPlace.x / 2.2) * 0.37 + floor(solidPlace.y / 3.1) * 0.61;",
  "  vec3 skin = readAt(metalMap, solidPlace + sheet * 5.0, slopeX, slopeY, 6.0);",
  "  float eaten = smoothstep(0.30, 0.62, share.x * 0.6 + (drift(solidPlace / vec2(1.3, 3.4) + sheet * 0.5) - 0.5) * 1.3 + 0.08);",
  "  solidColour = mix(vec3(0.40, 0.40, 0.385) * (0.55 + 1.6 * skin.g), vec3(0.30, 0.135, 0.085) * (0.4 + 2.6 * skin.g), eaten);",
  // The rust shed's sheets: salmon, each with stains of its own that have run down.
  "  if (share.z > 0.5) {",
  "    float strip = floor(solidPlace.x / 0.24);",
  "    float number = fract(sin(strip * 12.9) * 437.5);",
  "    float run = drift(vec2(strip * 1.7, solidPlace.y / 1.6 + number * 9.0));",
  "    solidColour = mix(vec3(0.62, 0.262, 0.165), vec3(0.27, 0.105, 0.066), smoothstep(0.42, 0.68, run)) * (0.62 + 1.3 * skin.g) * (0.82 + 0.36 * number);",
  "  }",
  "  solidColour *= mix(0.8, 0.45 + 0.7 * ridge, clear) * (0.92 + 0.16 * fract(sheet * 7.3));",
  "} else if (kind < 5.5) {",
  // A front of panes in frames. share: how many panes still shine, size, 0.
  "  vec2 pane = solidPlace / mix(vec2(1.1, 1.4), vec2(2.6, 3.2), share.y);",
  "  float frame = max(barAt(pane.x, 0.14), barAt(pane.y, 0.12));",
  "  float number = fract(sin(dot(floor(pane + 0.5), vec2(12.9, 78.2))) * 437.5);",
  "  vec3 metal = readAt(metalMap, solidPlace, slopeX, slopeY, 5.0);",
  "  vec3 glassy = mix(vec3(0.014, 0.018, 0.022), vec3(0.10, 0.145, 0.17), step(number, share.x) * (0.5 + 0.5 * fract(number * 9.0)));",
  "  solidColour = mix(glassy, metal * vec3(0.62, 0.72, 0.78), frame);",
  "} else if (kind < 6.5) {",
  // Open steelwork. share: cell in tenths of metres, how rusty, how thick.
  "  float cellSize = max(0.3, share.x * 25.5);",
  "  vec2 cell = solidPlace / cellSize;",
  "  vec2 inside = fract(cell);",
  "  float thick = 0.05 + 0.2 * share.z;",
  "  float slant = min(abs(inside.x - inside.y), abs(1.0 - inside.x - inside.y));",
  "  float bars = min(min(inside.x, 1.0 - inside.x), min(inside.y, 1.0 - inside.y));",
  "  float steel = max(step(bars, thick), step(slant, thick * 0.8));",
  // Too far off to tell the bars apart it is a coarse sieve instead.
  "  float blur = max(fwidth(cell.x), fwidth(cell.y));",
  "  if (blur > 0.4) { steel = step(fract(dot(floor(gl_FragCoord.xy), vec2(0.5, 0.25))), 0.6); }",
  "  if (steel < 0.5) { discard; }",
  "  vec3 skin = readAt(metalMap, solidPlace, slopeX, slopeY, 9.0);",
  "  solidColour = mix(vec3(0.5) * (0.5 + 1.6 * skin.g), vec3(0.21, 0.128, 0.105) * (0.4 + 2.4 * skin.g), share.y);",
  "} else if (kind < 7.5) {",
  "  solidColour = vec3(0.0);",
  "  solidGlow = vColor.rgb * 2.2;",
  "} else if (kind < 8.5) {",
  // Something far off in plain colour. share: how blotched.
  "  solidColour = vec3(1.0) * mix(1.0, (0.3 + 1.5 * drift(vec2(runs / 60.0, solidWorld.y / 24.0))) * (0.5 + 1.0 * drift(vec2(runs / 34.0, solidWorld.y / 160.0))), share.x);",
  "} else if (kind > 12.5) {",
  // The cave, and dark rooms: rock that hardly any daylight reaches. share: how much
  // of the lamps' orange lies on it, how dark it is.
  "  vec2 lump = platesAt(solidPlace / vec2(1.5, 1.1) + 0.3 * vec2(swell(solidPlace * 1.7), swell(solidPlace.yx * 1.7)));",
  "  vec3 near = readAt(groundMap, solidPlace, slopeX, slopeY, 1.9) + 0.35 * readAt(rockMap, solidPlace.yx, slopeX.yx, slopeY.yx, 9.0);",
  "  solidColour = near * vec3(0.92, 0.88, 0.88) * (0.62 + 0.7 * lump.y) * (0.58 + 0.5 * smoothstep(0.0, 0.3, lump.x)) * (0.5 + 1.0 * drift(solidPlace / 1.4 + 3.0));",
  "  if (worldNormal.y > 0.7) { solidColour = readAt(groundMap, solidWorld.xz, flatX, flatY, 3.4) * vec3(1.1, 0.9, 0.78) * (0.6 + 0.8 * middle); }",
  "  solidGlow = solidColour * vColor.rgb * mix(vec3(0.22, 0.24, 0.27), vec3(0.98, 0.52, 0.22) * (0.2 + 1.2 * drift(solidWorld.xz / 5.0 + 31.0)), share.x);",
  "  solidColour *= 0.55 * (1.0 - share.y) * (1.0 - 0.7 * share.x);",
  "} else if (kind > 11.5) {",
  // The yard's big slabs: pale worn concrete, sunken joints with weeds in them,
  // stains, long cracks, and pools of old rain.
  "  vec2 spot = solidPlace / vec2(5.6, 5.1);",
  "  spot.y += 0.5 * mod(floor(spot.x), 2.0);",
  "  vec2 inside = fract(spot);",
  "  float number = fract(sin(dot(floor(spot), vec2(12.9, 78.2))) * 437.5);",
  "  float joint = min(min(inside.x, 1.0 - inside.x) * 5.6, min(inside.y, 1.0 - inside.y) * 5.1);",
  "  solidColour = readAt(concreteMap, solidPlace + number * 7.0, slopeX, slopeY, 8.0) * (0.70 + 0.34 * number) * (0.55 + 0.8 * middle);",
  "  solidColour *= mix(1.0, 0.5 + 1.2 * readAt(concreteMap, solidPlace.yx, slopeX.yx, slopeY.yx, 1.7).g, nearBy * 0.7);",
  "  vec2 cracked = platesAt(solidPlace / 3.7 + number * 5.0 + 0.35 * vec2(swell(solidPlace * 1.9), swell(solidPlace.yx * 1.9)));",
  "  float pixel = length(fwidth(solidPlace));",
  "  solidColour *= mix(1.0, smoothstep(0.0, 0.012 + pixel * 0.5, cracked.x) * 0.55 + 0.45, step(0.52, number) * (1.0 - smoothstep(0.1, 0.4, pixel)));",
  "  float ragged = joint + (drift(solidPlace * 2.3) - 0.5) * 0.24;",
  "  vec3 weeds = mix(vec3(0.045, 0.036, 0.028), vec3(0.15, 0.14, 0.05), smoothstep(0.46, 0.62, drift(solidPlace / 1.1 + 60.0)));",
  "  solidColour = mix(weeds * (0.5 + 1.4 * drift(solidPlace * 6.0)), solidColour, smoothstep(0.03, 0.09 + pixel * 0.5, ragged));",
  "  float dusty = smoothstep(0.50, 0.68, drift(solidWorld.xz / 6.5 + 20.0));",
  "  solidColour = mix(solidColour, readAt(groundMap, solidWorld.xz, flatX, flatY, 4.2) * vec3(0.95, 0.80, 0.68), dusty * 0.75);",
  "  float pool = smoothstep(0.60, 0.66, drift(solidWorld.zx / 7.0 + 70.0) + 0.05 * solidWetness) * (1.0 - dusty);",
  "  solidColour = mix(solidColour, solidColour * 0.42, pool);",
  "  solidGlow = vec3(0.075, 0.085, 0.10) * pool * pow(max(0.0, 1.0 - abs(normalize(vViewPosition).y)), 2.0);",
  "} else if (kind > 10.5) {",
  // The road: worn asphalt that has split into many plates, dirt in the cracks and
  // blown over it, and a few pools that show the sky.
  "  float pixel = length(fwidth(solidPlace));",
  "  vec2 bent = solidPlace + 0.22 * vec2(swell(solidPlace * 2.1), swell(solidPlace.yx * 2.1 + 9.0));",
  "  vec2 plate = platesAt(bent / 0.5);",
  "  vec2 broken = platesAt(bent / 2.6 + 11.0);",
  "  vec3 grit = readAt(groundMap, solidPlace, slopeX, slopeY, 1.3);",
  "  vec3 poured = readAt(concreteMap, solidPlace, slopeX, slopeY, 7.0);",
  "  solidColour = vec3(0.315, 0.262, 0.232) * (0.5 + 1.0 * poured.g) * (0.6 + 1.8 * grit.g) * (0.84 + 0.3 * plate.y) * (0.80 + 0.36 * broken.y);",
  "  float clear = 1.0 - smoothstep(0.08, 0.34, pixel);",
  "  float crack = smoothstep(0.0, 0.05 + pixel, plate.x + 0.10 * (drift(solidPlace / 1.3 + 5.0) - 0.42)) * smoothstep(0.002, 0.016 + pixel * 0.4, broken.x);",
  "  solidColour *= mix(0.88, 0.36 + 0.64 * crack, clear);",
  // A lit edge along one side of every plate.
  "  solidColour *= 1.0 + 0.25 * clear * smoothstep(0.16, 0.07, plate.x) * smoothstep(0.05, 0.08, plate.x);",
  "  float dusty = smoothstep(0.52, 0.72, drift(solidWorld.xz / 5.0 + 44.0) + 0.12 * (1.0 - crack));",
  "  solidColour = mix(solidColour, readAt(groundMap, solidWorld.xz, flatX, flatY, 4.2) * vec3(1.05, 0.84, 0.70), dusty * 0.7);",
  "  float pool = smoothstep(0.67, 0.71, drift(solidWorld.zx / 3.4 + 15.0) + 0.08 * solidWetness) * (1.0 - dusty);",
  "  solidColour *= 1.0 - 0.5 * pool;",
  "  solidGlow = vec3(0.13, 0.15, 0.175) * pool * pow(max(0.0, 1.0 - abs(normalize(vViewPosition).y)), 2.5);",
  "} else if (kind > 9.5) {",
  // One of the ship's balls. `place` is the way from its middle, across and up:
  // rusty orange, a white cap, a sunk round with a dark sickle under it.
  "  vec3 way = normalize(vec3(solidPlace, sqrt(max(0.0, 1.0 - dot(solidPlace, solidPlace)))));",
  "  vec3 middleWay = normalize(vec3(-0.05, -0.04, 0.99));",
  "  float outer = acos(clamp(dot(way, middleWay), -1.0, 1.0));",
  "  float inner = acos(clamp(dot(way, normalize(vec3(0.07, 0.10, 0.99))), -1.0, 1.0));",
  "  float soft = max(0.004, length(fwidth(way)));",
  "  vec3 skin = readAt(metalMap, solidPlace * 17.0, slopeX * 17.0, slopeY * 17.0, 7.6);",
  "  float worn = drift(way.xy * 6.0 + way.z * 3.0 + 40.0) * 0.6 + drift(way.yx * 19.0 + 7.0) * 0.4;",
  "  vec3 orange = vec3(0.50, 0.135, 0.048) * (0.4 + 2.6 * skin.g);",
  "  vec3 grey = vec3(0.115, 0.135, 0.185) * (0.4 + 2.4 * skin.g);",
  // Flakes of old paint over the rust, more of them the lower one looks.
  "  solidColour = mix(orange, grey, smoothstep(0.50, 0.56, worn + 0.16 * smoothstep(0.1, -0.7, way.y)));",
  // The white cap ends in a clean slanting line; the sunk round in front has none.
  "  float cap = smoothstep(-soft, soft, way.y - 0.02 + 0.20 * way.x) * smoothstep(-soft, soft, outer - 0.56);",
  "  solidColour = mix(solidColour, vec3(0.80, 0.79, 0.78) * (0.6 + 1.1 * skin.g) * mix(vec3(1.0), vec3(0.62, 0.46, 0.4), smoothstep(0.6, 0.72, worn)), cap);",
  // Its rim, and the dark sickle that lies in it on the left and below.
  "  solidColour = mix(solidColour, vec3(0.40, 0.35, 0.34), smoothstep(-soft, soft, 0.60 - outer) * smoothstep(-soft, soft, outer - 0.555));",
  "  solidColour = mix(solidColour, vec3(0.018, 0.017, 0.024), smoothstep(-soft, soft, 0.555 - outer) * smoothstep(-soft, soft, inner - 0.47));",
  // Spokes and rings of the steel cup under it.
  "  float low = smoothstep(-0.42, -0.50, way.y);",
  "  float spoke = barAt(atan(way.x, way.z) * 5.1, 0.3) + barAt(way.y * 9.0, 0.2);",
  "  solidColour *= 1.0 - low * (0.75 - 0.5 * min(1.0, spoke));",
  "} else {",
  // The great wall between its piers. share: how rusty. Every bay of 41 m: stained
  // concrete, a sunk part below with rust-red pipes standing in it, a band above.
  "  float number = fract(sin(floor(solidPlace.x / 41.0) * 12.9) * 437.5);",
  "  float across = fract(solidPlace.x / 41.0) * 41.0;",
  "  vec3 mould = readAt(concreteMap, solidPlace, slopeX, slopeY, 38.0);",
  "  vec3 skin = readAt(metalMap, solidPlace.yx, slopeX.yx, slopeY.yx, 61.0);",
  "  vec3 plain = mould * mix(vec3(1.18, 1.12, 1.08), vec3(1.25, 0.86, 0.76), smoothstep(0.42, 0.64, drift(solidPlace / vec2(9.0, 40.0))));",
  "  float soft = max(0.3, fwidth(solidPlace.x));",
  "  float sunk = smoothstep(72.0, 70.0, solidPlace.y) * smoothstep(-soft, soft, 13.0 - abs(across - 21.0 - 5.0 * (number - 0.5)));",
  "  solidColour = mix(plain, mould * vec3(0.52, 0.47, 0.47), sunk);",
  "  float pipes = 9.0;",
  "  for (int step = 0; step < 3; step++) {",
  "    float place = 13.0 + 8.0 * float(step) + 4.0 * fract(number * (3.0 + float(step)));",
  "    pipes = min(pipes, abs(across - place) / (1.3 + fract(number * 7.0 + float(step) * 0.4)));",
  "  }",
  "  solidColour = mix(solidColour, vec3(0.74, 0.215, 0.150) * (0.55 + 1.9 * skin.g) * (0.62 + 0.5 * sqrt(max(0.0, 1.0 - pipes * pipes))), sunk * smoothstep(1.0 + soft * 0.4, 1.0 - soft * 0.4, pipes));",
  "  float line = abs(fract(solidPlace.y / 17.0) - 0.5) * 2.0;",
  "  solidColour *= mix(0.74 + 0.26 * smoothstep(0.03, 0.09, line), 1.0, sunk) * mix(1.0, 0.82, share.x * step(72.0, solidPlace.y) * step(solidPlace.y, 86.0));",
  "}",
  // The sky lights stone and dirt in the shade a little more than a plain light does.
  "if (kind < 1.5) { solidGlow = solidColour * vec3(0.095, 0.100, 0.100) * (1.0 - 0.5 * solidWetness); }",
  "if (kind > 1.5 && kind < 6.5) { solidGlow += solidColour * vColor.rgb * vec3(0.10, 0.10, 0.105) * (1.0 - 0.6 * solidWetness); }",
  "solidColour *= 1.0 - 0.3 * solidWetness;",
  "diffuseColor.rgb *= solidColour;",
  "if (kind > 6.5 && kind < 7.5) { diffuseColor.rgb = vec3(0.0); }",
].join("\n");

// How wide the picture of the ways is, in dots.
const WAY_SIZE = 384;

// Paints how far every place is from the car tracks (red, up to 8 m) and from the
// road (green, up to 16 m). `awayFromTracks` and `awayFromRoad` measure it. The
// picture lies over x -340 to 260 and z -160 to 440.
export async function paintWays(THREE, awayFromTracks, awayFromRoad, breathe) {
  const canvas = document.createElement("canvas");
  canvas.width = WAY_SIZE;
  canvas.height = WAY_SIZE;
  const context = canvas.getContext("2d");
  const picture = context.createImageData(WAY_SIZE, WAY_SIZE);
  const data = picture.data.fill(255);
  for (let row = 0; row < WAY_SIZE; row += 1) {
    for (let column = 0; column < WAY_SIZE; column += 1) {
      const pointX = -340 + (column + 0.5) / WAY_SIZE * 600;
      const pointZ = -160 + (row + 0.5) / WAY_SIZE * 600;
      const index = (row * WAY_SIZE + column) * 4;
      if (pointZ < 235 && pointZ > -90) {
        data[index] = Math.round(Math.min(1, awayFromTracks(pointX, pointZ) / 8) * 255);
      }
      if (pointZ > 80 && pointZ < 330) {
        data[index + 1] = Math.round(Math.min(1, awayFromRoad(pointX, pointZ) / 16) * 255);
      }
    }
    if (row % 24 === 23) {
      await breathe();
    }
  }
  context.putImageData(picture, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// The air: pale blue-grey and thicker with every metre, never quite hiding what
// stands tall; and a white mist that lies on the low ground far off.
export const SOLID_FOG = [
  "#ifdef USE_FOG",
  "  float airDepth = vFogDepth * fogDensity;",
  "  float air = 1.0 - exp(-0.62 * pow(airDepth, 1.15));",
  "  air = min(air, 0.9);",
  // The mountains at the end of it all still show their own colour.
  "  if (solidMark.x > 7.5 && solidMark.x < 8.5) { air *= 0.74; }",
  // The great wall is pale and rosy behind the haze over the lake.
  "  if (solidMark.x > 8.5 && solidMark.x < 9.5) { air = mix(air, 1.0, 0.08); }",
  "  float lowMist = smoothstep(170.0, 800.0, vFogDepth) * smoothstep(84.0, 4.0, solidWorld.y) * 0.78;",
  "  if (solidMark.x > 8.5 && solidMark.x < 9.5) { lowMist *= 0.6; }",
  // It lies low and is thick only along it, not when one looks down from high up.
  "  lowMist *= 1.0 - 0.9 * smoothstep(0.10, 0.45, (cameraPosition.y - solidWorld.y) / vFogDepth);",
  "  vec3 airColour = mix(fogColor * vec3(0.90, 1.0, 1.10), fogColor * vec3(1.16, 1.15, 1.08), lowMist);",
  "  air *= 1.0 - 0.45 * smoothstep(0.15, 0.6, (cameraPosition.y - solidWorld.y) / vFogDepth);",
  "  gl_FragColor.rgb = mix(gl_FragColor.rgb, airColour, max(air, 1.0 - (1.0 - air) * (1.0 - lowMist)));",
  // The outer foot of the last hills melts into the pale distance: no edge.
  "  float rim = length(solidWorld.xz) + 90.0 * sin(solidWorld.x * 0.007) * sin(solidWorld.z * 0.009);",
  "  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * 1.04, smoothstep(2030.0, 2270.0, rim) * smoothstep(230.0, 60.0, solidWorld.y));",
  "#endif",
].join("\n");

// Makes the material. `options`: { surfaces (see paintSurfaces), ways (see
// paintWays), wetness }.
export function makeSolidMaterial(THREE, options) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.userData.surfaces = options.surfaces.concat([options.ways]);
  material.onBeforeCompile = function addSolids(shader) {
    Object.assign(shader.uniforms, {
      groundMap: { value: options.surfaces[0] },
      rockMap: { value: options.surfaces[1] },
      metalMap: { value: options.surfaces[2] },
      concreteMap: { value: options.surfaces[3] },
      wayMap: { value: options.ways },
      solidWetness: options.wetness,
    });
    shader.vertexShader = SOLID_VERTEX + "\n" + shader.vertexShader.replace("#include <begin_vertex>", [
      "#include <begin_vertex>",
      "solidPlace = place;",
      "solidMark = mark;",
      "solidWorld = (modelMatrix * vec4(position, 1.0)).xyz;",
      "solidNormal = mat3(modelMatrix) * normal;",
    ].join("\n"));
    shader.fragmentShader = SOLID_HEAD + "\n" + shader.fragmentShader
      .replace("#include <map_fragment>", FACING + "\n" + SOLID_COLOUR)
      .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal) * faceDirection;\nvec3 nonPerturbedNormal = normal;")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += solidGlow;")
      .replace("#include <fog_fragment>", SOLID_FOG);
  };
  material.customProgramCacheKey = function cacheKey() {
    return "explore-mothyards-solid";
  };
  return material;
}

/* ------------------------------------------------------------------ */
/* Leaves                                                               */
/* ------------------------------------------------------------------ */

// Paints a card of leaves on a clear ground. `look`: { colours, twigs, leaf
// (its size as a share of the card), isNeedle }.
function paintLeaves(pen, size, look, seed) {
  const random = seededRandom(seed);
  pen.lineCap = "round";
  for (let twig = 0; twig < look.twigs; twig += 1) {
    let pointX = size * (0.5 + (random() - 0.5) * 0.36);
    let pointY = size * (0.5 + (random() - 0.5) * 0.36);
    let heading = random() * FULL_TURN;
    const steps = 4 + Math.floor(random() * 5);
    for (let step = 0; step < steps; step += 1) {
      const nextX = pointX + Math.cos(heading) * size * 0.055;
      const nextY = pointY + Math.sin(heading) * size * 0.055;
      if (Math.hypot(nextX - size / 2, nextY - size / 2) > size * 0.46) {
        break;
      }
      pen.strokeStyle = look.twig;
      pen.lineWidth = size * 0.007;
      pen.beginPath();
      pen.moveTo(pointX, pointY);
      pen.lineTo(nextX, nextY);
      pen.stroke();
      for (let leaf = 0; leaf < 13; leaf += 1) {
        const ink = look.colours[Math.floor(random() * look.colours.length)];
        pen.fillStyle = ink;
        pen.strokeStyle = ink;
        const share = random();
        const rootX = pointX + (nextX - pointX) * share;
        const rootY = pointY + (nextY - pointY) * share;
        if (look.isNeedle) {
          let side = 0.75;
          if (leaf % 2 === 0) {
            side = -0.75;
          }
          const way = heading + side;
          pen.lineWidth = size * 0.009;
          pen.beginPath();
          pen.moveTo(rootX, rootY);
          pen.lineTo(rootX + Math.cos(way) * size * look.leaf, rootY + Math.sin(way) * size * look.leaf);
          pen.stroke();
        } else {
          pen.beginPath();
          pen.ellipse(rootX + (random() - 0.5) * size * 0.09, rootY + (random() - 0.5) * size * 0.09, size * look.leaf, size * look.leaf * 0.62, random() * FULL_TURN, 0, FULL_TURN);
          pen.fill();
        }
      }
      pointX = nextX;
      pointY = nextY;
      heading += (random() - 0.5) * 1.1;
    }
  }
}

// The picture for the leaf cards of a tree or a shrub.
export function makeLeafPicture(THREE, quality, look, seed) {
  let size = 512;
  if (quality !== "high") {
    size = 256;
  }
  const texture = paintSurface(THREE, size, function paint(pen) {
    paintLeaves(pen, size, look, seed);
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

// A picture for cards that stand upright on the ground: `paint(pen, size,
// random)` draws it, foot at the bottom.
function makeStandingPicture(THREE, size, seed, paint) {
  const texture = paintSurface(THREE, size, function draw(pen) {
    paint(pen, size, seededRandom(seed));
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

// A clump of dry grass: thin blades that bend outward, some with seed heads.
export function makeGrassPicture(THREE, quality) {
  let size = 256;
  if (quality === "low") {
    size = 128;
  }
  return makeStandingPicture(THREE, size, 51, function paint(pen, wide, random) {
    const inks = ["#6e6040", "#8a7a54", "#574d32", "#9c8a62", "#454026", "#66603a"];
    pen.lineCap = "round";
    for (let blade = 0; blade < 130; blade += 1) {
      const root = wide * (0.5 + (random() - 0.5) * 0.72);
      const lean = (root / wide - 0.5) * 0.7 + (random() - 0.5) * 0.4;
      const high = wide * (0.3 + random() * 0.62) * (1 - Math.abs(root / wide - 0.5) * 0.7);
      pen.strokeStyle = inks[Math.floor(random() * inks.length)];
      pen.lineWidth = wide * (0.006 + random() * 0.007);
      pen.beginPath();
      pen.moveTo(root, wide);
      pen.quadraticCurveTo(root + lean * wide * 0.12, wide - high * 0.6, root + lean * wide * 0.42, wide - high);
      pen.stroke();
      if (random() < 0.2) {
        pen.lineWidth = wide * 0.016;
        pen.beginPath();
        pen.moveTo(root + lean * wide * 0.36, wide - high * 0.9);
        pen.lineTo(root + lean * wide * 0.42, wide - high);
        pen.stroke();
      }
    }
  });
}

// A grove of thin trees seen from far off.
export function makeGrovePicture(THREE) {
  return makeStandingPicture(THREE, 256, 77, function paint(pen, wide, random) {
    const inks = ["#4f5832", "#68703c", "#3c4428", "#7d8048", "#5b5a34"];
    for (let tree = 0; tree < 9; tree += 1) {
      const root = wide * (0.1 + 0.8 * (tree + random() * 0.7) / 9);
      const high = wide * (0.5 + random() * 0.46);
      pen.strokeStyle = "#6e675a";
      pen.lineWidth = wide * 0.009;
      pen.beginPath();
      pen.moveTo(root, wide);
      pen.lineTo(root + (random() - 0.5) * wide * 0.04, wide - high * 0.9);
      pen.stroke();
      for (let leaf = 0; leaf < 170; leaf += 1) {
        const share = random();
        const reach = wide * 0.075 * Math.sin(Math.min(1, share * 0.9 + 0.12) * Math.PI);
        pen.fillStyle = inks[Math.floor(random() * inks.length)];
        pen.beginPath();
        pen.ellipse(root + (random() - 0.5) * 2 * reach, wide - high * (0.16 + 0.84 * share), wide * 0.011, wide * 0.008, random() * 3, 0, FULL_TURN);
        pen.fill();
      }
    }
    for (let leaf = 0; leaf < 240; leaf += 1) {
      pen.fillStyle = inks[Math.floor(random() * inks.length)];
      pen.beginPath();
      pen.ellipse(wide * (0.05 + random() * 0.9), wide * (1 - random() * random() * 0.16), wide * 0.014, wide * 0.009, random() * 3, 0, FULL_TURN);
      pen.fill();
    }
  });
}
