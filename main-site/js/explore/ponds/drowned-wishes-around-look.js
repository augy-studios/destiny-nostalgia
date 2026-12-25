// Explore: how stone, mud, wood and leaves of the Bay of Drowned Wishes look
// (see drowned-wishes-around.js). One piece of shader draws them all, in a few
// kinds. The light of the sun is worked out beforehand, once: a picture for the
// ground and a number at every corner of the rest, so that the cliff throws its
// long shadow over the bay without costing anything later.

import { CORNER_NOISE_GLSL, makeCornerNumbers } from "../../fishing/corner-noise.js";
import { paintBarkTexture, paintMudTexture } from "../../fishing/ponds/drowned-wishes-parts.js";
import { seededRandom } from "../../fishing/fish-models.js";
import { DOOR, FIELD, LAIR, MOUTH, SUN_WAY } from "./drowned-wishes-around-plan.js";

/* ------------------------------------------------------------------ */
/* Pictures                                                             */
/* ------------------------------------------------------------------ */

// How many pixels a side the pictures have.
function pictureSizeFor(quality) {
  if (quality === "low") {
    return 256;
  }
  if (quality === "medium") {
    return 512;
  }
  return 1024;
}

// A tile of small pointed leaves in stars, golden to olive. The clear pixels in
// between have a leaf's colour too: a small copy of the picture mixes them in,
// and black ones would turn far trees into black stripes.
function paintLeaves(THREE, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const random = seededRandom(5517);
  const unit = size / 256;
  const inks = ["#b98038", "#cf9f50", "#8e8c3e", "#6e682c", "#d6b06a", "#a8783a"];
  for (let star = 0; star < 66; star += 1) {
    const way = random() * Math.PI * 2;
    const reach = Math.pow(random(), 0.55) * size * 0.45;
    const middleX = size / 2 + Math.cos(way) * reach;
    const middleY = size / 2 + Math.sin(way) * reach * 0.8;
    pen.strokeStyle = "#5a432c";
    pen.lineWidth = 1.2 * unit;
    pen.beginPath();
    pen.moveTo(middleX, middleY);
    pen.lineTo(middleX + (size / 2 - middleX) * 0.3, middleY + (size * 0.62 - middleY) * 0.3);
    pen.stroke();
    const turn = random() * 6.3;
    for (let leaf = 0; leaf < 7; leaf += 1) {
      const length = (7 + random() * 7) * unit;
      pen.save();
      pen.translate(middleX, middleY);
      pen.rotate(turn + leaf * 0.9 + random() * 0.4);
      pen.fillStyle = inks[Math.floor(random() * inks.length)];
      pen.globalAlpha = 1;
      pen.beginPath();
      pen.moveTo(0, 0);
      pen.quadraticCurveTo(length * 0.5, -length * 0.34, length, 0);
      pen.quadraticCurveTo(length * 0.5, length * 0.34, 0, 0);
      pen.fill();
      pen.fillStyle = "rgba(40,30,14,0.35)";
      pen.fillRect(0, 0, length * 0.8, 0.8 * unit);
      pen.restore();
    }
  }
  const picture = pen.getImageData(0, 0, size, size);
  const dots = picture.data;
  for (let index = 0; index < dots.length; index += 4) {
    const share = dots[index + 3] / 255;
    dots[index] = dots[index] * share + 150 * (1 - share);
    dots[index + 1] = dots[index + 1] * share + 112 * (1 - share);
    dots[index + 2] = dots[index + 2] * share + 52 * (1 - share);
    // Never quite clear, or the canvas forgets the colour.
    dots[index + 3] = Math.max(4, dots[index + 3]);
  }
  pen.putImageData(picture, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// A tuft of thin bent blades, twice as wide as high, grey on clear: the colour
// comes from the plant. Its clear dots are grey too (see paintLeaves).
function paintBlades(THREE, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size / 2;
  const pen = canvas.getContext("2d");
  const random = seededRandom(6113);
  const tall = canvas.height;
  for (let blade = 0; blade < 60; blade += 1) {
    const root = size * (0.5 + 0.44 * (random() + random() - 1));
    const lean = (root / size - 0.5) * size * 0.2 + (random() - 0.5) * size * 0.2;
    const height = tall * (0.3 + 0.68 * random()) * (1 - 0.6 * Math.pow(Math.abs(root / size - 0.5) * 2, 2));
    const thick = size * (0.0035 + 0.0045 * random());
    const grey = Math.round(80 + 130 * random());
    pen.fillStyle = "rgb(" + grey + "," + grey + "," + grey + ")";
    pen.beginPath();
    pen.moveTo(root - thick, tall);
    pen.quadraticCurveTo(root + lean * 0.2 - thick, tall - height * 0.7, root + lean, tall - height);
    pen.quadraticCurveTo(root + lean * 0.2 + thick, tall - height * 0.6, root + thick, tall);
    pen.fill();
  }
  const picture = pen.getImageData(0, 0, size, tall);
  const dots = picture.data;
  for (let index = 0; index < dots.length; index += 4) {
    const share = dots[index + 3] / 255;
    for (let part = 0; part < 3; part += 1) {
      dots[index + part] = dots[index + part] * share + 140 * (1 - share);
    }
    dots[index + 3] = Math.max(4, dots[index + 3]);
  }
  pen.putImageData(picture, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Waves that fit a tile and bend what is drawn on it: how far a place is moved
// across and down.
function makeWaves(random, count, fastest, least, most) {
  const waves = [];
  for (let index = 0; index < count; index += 1) {
    waves.push([Math.round((random() - 0.5) * fastest), Math.round((random() - 0.5) * fastest), random() * 6.3, least + random() * (most - least)]);
  }
  return function bendAt(across, down, answer) {
    answer[0] = 0;
    answer[1] = 0;
    for (let index = 0; index < waves.length; index += 1) {
      const wave = waves[index];
      answer[index % 2] += Math.sin((across * wave[0] + down * wave[1]) * Math.PI * 2 + wave[2]) * wave[3];
    }
  };
}

// Broken plates that fit a tile: `cells` a side, each with its own height and
// slant. Returns plateAt(across, down, answer), places from 0 to 1, which fills
// in [height, how far to the next plate].
function makePlates(random, cells, slant) {
  const plates = [];
  for (let index = 0; index < cells * cells; index += 1) {
    plates.push([random(), random(), 0.3 + 0.6 * random(), (random() - 0.5) * slant, (random() - 0.5) * slant]);
  }
  return function plateAt(across, down, answer) {
    const placeX = across * cells;
    const placeY = down * cells;
    const cellX = Math.floor(placeX);
    const cellY = Math.floor(placeY);
    let nearest = 9;
    let second = 9;
    for (let offY = -1; offY <= 1; offY += 1) {
      for (let offX = -1; offX <= 1; offX += 1) {
        const plate = plates[((cellY + offY + cells * 2) % cells) * cells + ((cellX + offX + cells * 2) % cells)];
        const wayX = placeX - cellX - offX - plate[0];
        const wayY = placeY - cellY - offY - plate[1];
        const away = Math.sqrt(wayX * wayX + wayY * wayY);
        if (away < nearest) {
          second = nearest;
          nearest = away;
          answer[0] = plate[2] + wayX * plate[3] + wayY * plate[4];
        } else if (away < second) {
          second = away;
        }
      }
    }
    answer[1] = second - nearest;
  };
}

// Fills a tile dot by dot: `paint(across, down, dots, place)` with places from 0
// to 1. Takes breaks.
async function paintTile(THREE, size, isColour, breathe, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const picture = pen.createImageData(size, size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const place = (row * size + column) * 4;
      paint(column / size, row / size, picture.data, place);
      picture.data[place + 3] = 255;
    }
    if (row % 8 === 0) {
      await breathe();
    }
  }
  pen.putImageData(picture, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  if (isColour) {
    texture.colorSpace = THREE.SRGBColorSpace;
  }
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

// A tile of torn crust: ragged plates, each at its own height and slant (red),
// with gaps between them (green is 0 there).
function paintPlates(THREE, size, breathe) {
  const random = seededRandom(3391);
  const plateAt = makePlates(random, 9, 0.9);
  const bendAt = makeWaves(random, 14, 84, 0.0022, 0.006);
  const bend = [0, 0];
  const plate = [0, 0];
  return paintTile(THREE, size, false, breathe, function crustAt(across, down, dots, place) {
    bendAt(across, down, bend);
    plateAt(across + bend[0], down + bend[1], plate);
    dots[place] = Math.max(0, Math.min(255, plate[0] * 255));
    dots[place + 1] = Math.max(0, Math.min(255, (plate[1] - 0.03) * 255 / 0.13));
  });
}

// A tile of broken stone: big and small faces, each at its own slant, chipped
// edges, and fine grit all over.
function paintStone(THREE, size, breathe) {
  const random = seededRandom(733);
  const large = makePlates(random, 5, 1.1);
  const small = makePlates(random, 17, 1.2);
  const bendAt = makeWaves(random, 16, 60, 0.002, 0.009);
  const bend = [0, 0];
  const first = [0, 0];
  const second = [0, 0];
  return paintTile(THREE, size, true, breathe, function stoneAt(across, down, dots, place) {
    bendAt(across, down, bend);
    large(across + bend[0] * 2, down + bend[1] * 2, first);
    small(across + bend[1], down * 1 + bend[0], second);
    const grit = random();
    const speck = Math.max(0, grit - 0.9) * 2.4;
    let light = 0.16 + first[0] * 0.34 + second[0] * 0.27 + (random() - 0.5) * 0.15 - speck;
    light -= 0.13 * Math.max(0, 1 - first[1] / 0.09) + 0.07 * Math.max(0, 1 - second[1] / 0.12);
    light = Math.max(0.05, Math.min(1, light));
    dots[place] = 40 + 205 * light;
    dots[place + 1] = 34 + 196 * light;
    dots[place + 2] = 32 + 186 * light;
  });
}

// Paints all the pictures, with breaks between them.
export async function paintPictures(THREE, quality, breathe) {
  const size = pictureSizeFor(quality);
  const rock = await paintStone(THREE, size, breathe);
  const mud = paintMudTexture(THREE, size);
  await breathe();
  const bark = paintBarkTexture(THREE, size / 2);
  await breathe();
  const leaves = paintLeaves(THREE, Math.min(512, size));
  await breathe();
  const plates = await paintPlates(THREE, Math.min(512, size), breathe);
  const blades = paintBlades(THREE, Math.min(512, size));
  return { rock, mud, bark, leaves, plates, blades };
}

/* ------------------------------------------------------------------ */
/* The air                                                              */
/* ------------------------------------------------------------------ */

// The bright mist that lies flat behind the boulders and thins out upward, and a
// little haze over everything far. `airAt` needs `airTime` and the noise.
export const AIR_GLSL = [
  "uniform float airTime;",
  "float airAt(vec3 point, vec3 eye, float density) {",
  "  float away = distance(point, eye);",
  "  float low = max(-0.2, min(point.y, eye.y));",
  "  float high = max(low + 0.05, max(point.y, eye.y));",
  "  float share = 2.3 * (exp(-low / 2.3) - exp(-high / 2.3)) / (high - low);",
  // Little of it on the dry side along the cliff, most on the open side.
  "  float bank = 1.0 - 0.8 * smoothstep(16.0, 44.0, point.x - 0.16 * max(0.0, -40.0 - point.z));",
  "  bank *= 0.55 + 0.9 * noise(point.xz / 27.0 + vec2(airTime * 0.012, 3.0));",
  "  float lying = 0.068 * bank * share * max(0.0, away - 27.0);",
  "  float haze = 0.42 * pow(away * density * 0.62, 1.5);",
  "  float air = 1.0 - exp(-lying - haze);",
  // The mist is far brighter than the stone, so a trace of it would already wash
  // everything out.
  "  return air * mix(air, 1.0, air);",
  "}",
].join("\n");

/* ------------------------------------------------------------------ */
/* The material                                                         */
/* ------------------------------------------------------------------ */

const VERTEX_HEAD = [
  "varying vec3 bayPoint;",
  "varying vec3 bayNormal;",
  "varying vec4 bayMark;",
  "varying vec4 bayLit;",
  "#ifndef FROM_GROUND",
  "attribute vec4 mark;",
  "attribute vec4 lit;",
  "#endif",
  "#ifdef HAS_PICTURE",
  "varying vec2 bayPlace;",
  "#endif",
  "uniform vec3 bayWind;",
].join("\n");

// `bayWind` is seconds, gust and rain.
const VERTEX_MOVE = [
  "#include <begin_vertex>",
  "#ifndef FROM_GROUND",
  "  bayMark = mark;",
  "  bayLit = lit;",
  "#else",
  "  bayMark = vec4(0.0);",
  "  bayLit = vec4(0.0);",
  "#endif",
  "vec3 bayUp = normal;",
  "vec4 bayWorld = vec4(transformed, 1.0);",
  "#ifdef USE_INSTANCING",
  "  bayWorld = instanceMatrix * bayWorld;",
  "  bayUp = mat3(instanceMatrix) * bayUp;",
  "#endif",
  "#ifdef HAS_PICTURE",
  "  bayPlace = uv;",
  "#endif",
  "#ifdef IS_LEAF",
  "  float baySway = sin(bayWind.x * 1.3 + bayWorld.x * 0.7 + bayWorld.y * 0.4) + 0.5 * sin(bayWind.x * 3.1 + bayWorld.z * 1.9 + bayWorld.x);",
  "  transformed += vec3(0.05, 0.022, 0.04) * baySway * (0.5 + 2.2 * bayWind.y);",
  "#endif",
  "#ifdef IS_GRASS",
  "  float baySway = sin(bayWind.x * 1.7 + bayWorld.x * 0.9 + bayWorld.z * 0.6);",
  "  transformed.x += 0.12 * baySway * position.y * position.y * (0.35 + 1.6 * bayWind.y);",
  "#endif",
  "bayPoint = (modelMatrix * bayWorld).xyz;",
  "bayNormal = bayUp;",
].join("\n");

const FRAGMENT_HEAD = [
  "varying vec3 bayPoint;",
  "varying vec3 bayNormal;",
  "varying vec4 bayMark;",
  "varying vec4 bayLit;",
  "#ifdef HAS_PICTURE",
  "varying vec2 bayPlace;",
  "#endif",
  "uniform vec3 bayWind;",
  "uniform sampler2D rockMap;",
  "uniform sampler2D mudMap;",
  "uniform sampler2D barkMap;",
  "uniform sampler2D leafMap;",
  "uniform sampler2D plateMap;",
  "uniform sampler2D bladeMap;",
  "uniform sampler2D groundLight;",
  "uniform vec3 sunLight;",
  "uniform vec3 skyLight;",
  "uniform vec3 earthLight;",
  "uniform float mirrorFloor;",
  "const vec3 SUN_WAY = vec3(" + SUN_WAY.map((value) => { return value.toFixed(4); }).join(", ") + ");",
  "const vec2 LAIR_LIGHT = vec2(" + (LAIR.holeX - 3).toFixed(1) + ", " + (LAIR.holeZ + 2).toFixed(1) + ");",
  "const vec3 DOOR_PLACE = vec3(" + [DOOR.x, DOOR.floor, DOOR.z].map((value) => { return value.toFixed(2); }).join(", ") + ");",
  "const vec3 MOUTH_PLACE = vec3(" + [MOUTH.x, MOUTH.floor, MOUTH.z].map((value) => { return value.toFixed(2); }).join(", ") + ");",
  CORNER_NOISE_GLSL,
  AIR_GLSL,
  "float drift(vec2 spot) {",
  "  return 0.54 * noise(spot) + 0.30 * noise(spot.yx * 2.3 + 17.0) + 0.16 * noise(spot * 5.3 + 5.0);",
  "}",
  "float greyOf(vec3 colour) {",
  "  return dot(colour, vec3(0.3, 0.5, 0.2));",
  "}",
  // The slope of a picture's light and dark, as if it stood out: `size` metres a
  // tile, `here` its brightness at the spot itself.
  "vec2 slopeOf(sampler2D picture, vec2 spot, float size, float here) {",
  "  float apart = max(0.011 * size, length(fwidth(spot)) * 0.8);",
  "  float across = greyOf(texture2D(picture, (spot + vec2(apart, 0.0)) / size).rgb);",
  "  float along = greyOf(texture2D(picture, (spot + vec2(0.0, apart)) / size).rgb);",
  "  return vec2(here - across, here - along) / apart;",
  "}",
  // How high the torn crust stands at a place, 0 in its gaps.
  "float platesAt(vec2 spot) {",
  "  vec2 plates = texture2D(plateMap, spot / vec2(6.4, 4.4)).rg;",
  "  return plates.r * plates.g;",
  "}",
  // The sun that reaches the ground (red) and how open it is to the sky (green).
  "vec2 groundLitAt(vec2 spot) {",
  "  vec2 place = (spot - vec2(" + FIELD.left.toFixed(1) + ", " + FIELD.far.toFixed(1) + ")) / vec2(" + (FIELD.right - FIELD.left).toFixed(1) + ", " + (FIELD.near - FIELD.far).toFixed(1) + ");",
  "  if (place.x < 0.0 || place.x > 1.0 || place.y < 0.0 || place.y > 1.0) { return vec2(1.0); }",
  "  return texture2D(groundLight, place).rg;",
  "}",
  // How far inside the door or the cave's mouth a place on the cliff is: below 1
  // in the hole, whose rim is ragged.
  "float openingAt(vec3 point) {",
  "  float inside = 9.0;",
  "  vec2 place = vec2(point.z - DOOR_PLACE.z, point.y - DOOR_PLACE.y);",
  "  if (abs(point.x - DOOR_PLACE.x) < 9.0) { inside = length(vec2(place.x + 0.22 * (place.y - 2.4), place.y - 2.3) / vec2(" + DOOR.halfWide.toFixed(1) + ", " + DOOR.tall.toFixed(1) + ")); }",
  "  if (abs(point.z - MOUTH_PLACE.z) < 9.0) {",
  "    place = vec2(point.x - MOUTH_PLACE.x, point.y - MOUTH_PLACE.y);",
  "    inside = min(inside, length(vec2(place.x, place.y - 2.2) / vec2(" + MOUTH.halfWide.toFixed(1) + ", " + MOUTH.tall.toFixed(1) + ")));",
  "  }",
  "  return inside + 0.3 * (noise(place * 0.5 + 20.0) - 0.5) + 0.1 * (noise(place * 1.9 + 40.0) - 0.5);",
  "}",
].join("\n");

// Stone of every kind. mark: kind, tone (128 is plain), moss, open to the sky.
// lit: sun, the light in the chamber, the blue light, how near an edge.
const STONE_COLOUR = [
  "float kind = floor(bayMark.x + 0.5);",
  // The face of the cliff is plain rock with holes in it.
  "if (kind == 1.0) {",
  "  kind = 0.0;",
  "  if (bayPoint.y < 16.0 && openingAt(bayPoint) < 1.0) { discard; }",
  "}",
  // The tunnel ends at the chamber's wall, which leans in toward the top.
  "if (kind == 4.0 && bayMark.w < 140.0 && bayPoint.x > 104.0 && length(bayPoint.xz - vec2(" + LAIR.x.toFixed(1) + ", " + LAIR.z.toFixed(1) + ")) < 19.9 - 0.026 * (bayPoint.y - 5.0) * (bayPoint.y - 5.0)) { discard; }",
  // The way from the tunnel into the chamber, in the wall but not in the floor.
  "if (kind == 4.0 && bayPoint.x > 104.5 && bayPoint.x < 112.0 && abs(normalize(cross(dFdx(bayPoint), dFdy(bayPoint))).y) < 0.7) {",
  "  vec2 inWall = vec2(bayPoint.z + 118.0, bayPoint.y - 7.2);",
  "  if (length(inWall / vec2(3.3, 3.9)) + 0.28 * (noise(inWall * 0.6 + 20.0) - 0.5) + 0.09 * (noise(inWall * 2.1 + 40.0) - 0.5) < 1.0) { discard; }",
  "}",
  "float tone = bayMark.y / 128.0;",
  "float mossy = bayMark.z / 255.0;",
  "float open = bayMark.w / 255.0;",
  "vec3 flatFace = normalize(cross(dFdx(bayPoint), dFdy(bayPoint)));",
  "vec3 face = normalize(bayNormal);",
  "if (dot(flatFace, face) < 0.0) { flatFace = -flatFace; }",
  // Broken stone has flat faces; the rounding between them is thin.
  // Moss lies over it all and softens it.
  "float cushion = mossy * smoothstep(0.45, 0.85, face.y) * step(kind, 0.5);",
  "face = normalize(mix(face, flatFace, 0.68 * (1.0 - 0.9 * cushion)));",
  "vec3 share = pow(abs(face), vec3(5.0));",
  "share /= share.x + share.y + share.z;",
  "float away = distance(bayPoint, cameraPosition);",
  "float nearBy = 1.0 - smoothstep(5.0, 30.0, away);",
  "vec3 grain = texture2D(rockMap, bayPoint.zy / 6.7).rgb * share.x + texture2D(rockMap, bayPoint.xz / 6.7).rgb * share.y + texture2D(rockMap, bayPoint.xy / 6.7).rgb * share.z;",
  "vec2 wallPlace = bayPoint.xy;",
  "if (share.x > share.z) { wallPlace = bayPoint.zy; }",
  "if (share.y > max(share.x, share.z)) { wallPlace = bayPoint.xz; }",
  "float wide = greyOf(texture2D(rockMap, wallPlace.yx / 29.0).rgb);",
  "float fine = texture2D(rockMap, wallPlace / 1.55 + 0.7).g;",
  "float light = dot(grain, vec3(0.3, 0.5, 0.2));",
  "float stained = drift(wallPlace / vec2(3.4, 11.0) + 20.0);",
  "float patchy = drift(wallPlace / 7.0 + 50.0);",
  // Beds and joints in the stone: long cracks, dark, with one lit lip.
  "vec2 bent = wallPlace + 0.55 * vec2(noise(wallPlace * 0.8), noise(wallPlace.yx * 0.8 + 9.0));",
  "float crackPixel = length(fwidth(wallPlace));",
  "float oneWay = noise(bent * vec2(0.38, 0.07) + 3.0);",
  "float otherWay = noise(bent * vec2(0.06, 0.34) + 40.0);",
  // Never both at one place, or they would cross like stitches.
  "float crack = abs(oneWay - 0.5) / max(0.0001, fwidth(oneWay)) * crackPixel;",
  "if (noise(wallPlace * 0.19 + 60.0) > 0.5) { crack = abs(otherWay - 0.47) / max(0.0001, fwidth(otherWay)) * crackPixel; }",
  "float crackWide = 0.075 * smoothstep(0.30, 0.75, noise(wallPlace * 0.9 + 21.0));",
  "float split = (1.0 - smoothstep(0.3 * crackWide, crackWide + crackPixel, crack)) * smoothstep(0.0, 0.03, crackWide) * smoothstep(0.42, 0.60, patchy) * (1.0 - smoothstep(70.0, 190.0, away));",
  "vec2 slope = slopeOf(rockMap, wallPlace, 6.7, greyOf(texture2D(rockMap, wallPlace / 6.7).rgb)) * 0.13;",
  "slope += slopeOf(rockMap, wallPlace.yx, 29.0, wide).yx * 0.16;",
  "slope = clamp(slope, vec2(-1.1), vec2(1.1));",
  "if (share.y > max(share.x, share.z)) { face += vec3(slope.x, 0.0, slope.y); }",
  "else if (share.x > share.z) { face += vec3(0.0, slope.y, slope.x); }",
  "else { face += vec3(slope, 0.0); }",
  "face = normalize(face);",
  "vec3 stone = mix(vec3(0.128, 0.088, 0.074), vec3(0.420, 0.284, 0.205), smoothstep(-0.10, 0.72, light)) * (0.78 + 1.25 * wide) * tone;",
  "stone *= mix(1.0, 0.62 + 1.4 * fine, 0.6 * nearBy);",
  // Dark runs down the face, and paler patches of lichen.
  "stone *= mix(vec3(1.0), vec3(0.46, 0.43, 0.50), 0.75 * smoothstep(0.50, 0.68, stained));",
  "stone = mix(stone, vec3(0.42, 0.36, 0.33) * (0.35 + 2.0 * light), 0.5 * smoothstep(0.55, 0.72, patchy) * smoothstep(0.0, 0.3, light));",
  // The tall cliff is cut by upright joints, dark and rust-red.
  "float tall = smoothstep(14.0, 24.0, bayPoint.y) * (1.0 - share.y) * step(kind, 0.5);",
  "float along = wallPlace.x + 1.3 * noise(wallPlace * 0.16 + 5.0);",
  "float joints = 0.62 * noise(vec2(along * 0.42, wallPlace.y * 0.022 + 7.0)) + 0.38 * noise(vec2(along * 1.25, wallPlace.y * 0.06 + 31.0));",
  "stone *= mix(vec3(1.0), mix(vec3(0.36, 0.27, 0.27), vec3(1.18, 0.98, 0.92), smoothstep(0.30, 0.62, joints)), 0.85 * tall);",
  "stone *= 1.0 - 0.6 * split;",
  // Wet and dark at the foot, where the water stood.
  "stone *= mix(1.0, 0.5, smoothstep(1.7, 0.2, bayPoint.y + (light - 0.2) * 3.0) * step(kind, 0.5));",
  "float mossHere = smoothstep(0.45, 0.85, face.y + (patchy - 0.5) * 1.1 + (light - 0.2) * 0.8) * mossy;",
  "vec3 moss = mix(vec3(0.080, 0.075, 0.020), vec3(0.150, 0.125, 0.036), patchy) * (0.4 + 3.0 * light) * (0.5 + 2.0 * fine);",
  "vec3 glow = vec3(0.0);",
  "float shine = 0.0;",
  "if (kind > 3.5 && kind < 4.5 && open > 0.62) {",
  // Glassy blue crystal in great facets with sparks in it: the more open a
  // corner of the caves is marked, the more of it.
  "  float glassy = smoothstep(0.74, 0.80, open + (light - 0.25) * 0.5 + (patchy - 0.5) * 0.3);",
  // Great smooth faces first, then crowds of small shards, each with a slant
  // and a brightness of its own; a few of them catch the light.
  "  vec2 shards = texture2D(plateMap, wallPlace / 9.0).rg;",
  "  vec2 splinters = texture2D(plateMap, wallPlace.yx / 2.3 + 0.37).rg;",
  "  float crowd = smoothstep(0.40, 0.56, drift(wallPlace / 5.0 + 70.0));",
  "  float slant = 0.5 + 0.5 * dot(flatFace, normalize(vec3(-0.5, -0.4, 0.77)));",
  "  float facet = mix(slant * slant, mix(shards.r * shards.r, splinters.r * splinters.r, crowd), 0.35 + 0.55 * crowd);",
  "  float seam = mix(1.0 - shards.g, 1.0 - splinters.g, crowd);",
  "  float spark = smoothstep(0.86, 0.95, splinters.r) * splinters.g * crowd * nearBy * smoothstep(0.52, 0.66, noise(wallPlace * 0.7 + 3.0));",
  "  float litUp = 0.25 + 0.75 * bayLit.y / 255.0 + 0.8 * bayLit.z / 255.0;",
  "  stone = mix(stone, vec3(0.012, 0.018, 0.075) * (0.3 + 1.4 * facet), glassy);",
  "  glow = glassy * litUp * (vec3(0.010, 0.020, 0.115) * (0.06 + 2.6 * facet * facet) * (1.0 - 0.6 * seam) + vec3(0.07, 0.13, 0.38) * spark);",
  "  open = 0.6;",
  "} else if (kind > 1.5 && kind < 2.5) {",
  // The spire: smooth, pale, seamed.
  "  stone = vec3(0.34, 0.31, 0.38) * (0.82 + 0.3 * wide) * tone;",
  "  stone *= 1.0 - 0.3 * step(0.93, fract(bayPoint.y / 7.0)) * (1.0 - mossy);",
  "  glow = stone * fogColor * 0.06 * open;",
  "} else if (kind > 2.5 && kind < 3.5) {",
  "  glow = vec3(0.30, 1.05, 1.25) * tone;",
  "  stone = vec3(0.0);",
  "} else if (kind > 5.5) {",
  // Pale ledges with lichen.
  "  stone = mix(stone * 1.25, vec3(0.50, 0.42, 0.37) * (0.35 + 1.9 * light), smoothstep(0.3, 0.8, face.y) * 0.75);",
  "}",
  "stone = mix(stone, moss, mossHere * step(kind, 0.5 + 3.6 * step(3.5, kind)));",
  "float sun = bayLit.x / 255.0;",
  "vec2 floorLit = vec2(1.0);",
].join("\n");

// The ground. mark: path, grass, white streaks, dry.
const LAND_COLOUR = [
  "vec3 face = normalize(bayNormal);",
  "float away = distance(bayPoint, cameraPosition);",
  "float nearBy = 1.0 - smoothstep(5.0, 28.0, away);",
  "vec2 spot = bayPoint.xz;",
  "vec4 share = bayMark / 255.0;",
  "vec3 mudWide = texture2D(mudMap, spot / 5.3).rgb;",
  "vec3 mudFine = texture2D(mudMap, (spot.yx + 0.58) / 1.45).rgb;",
  "vec3 pebble = texture2D(rockMap, spot / 2.6).rgb;",
  "float light = dot(mudWide, vec3(0.3, 0.5, 0.2));",
  "float small = dot(mudFine, vec3(0.3, 0.5, 0.2));",
  "float broad = drift(spot / 19.0 + 4.0);",
  "float middle = drift(spot / 4.6 + 33.0);",
  // Torn crust: plates whose edges stand up, with wet hollows between.
  "vec2 bent = spot + 0.5 * vec2(noise(spot * 0.9), noise(spot.yx * 0.9 + 8.0));",
  "vec2 plates = texture2D(plateMap, spot / vec2(6.4, 4.4)).rg;",
  "float plate = plates.r;",
  "float torn = smoothstep(0.34, 0.54, broad + 0.1 * (1.0 - share.x)) * (1.0 - share.x) * (1.0 - share.y) * (1.0 - 0.6 * share.z);",
  // Round scoops in the path.
  "vec2 cell = spot / 1.7;",
  "vec2 home = floor(cell);",
  "vec2 off = fract(cell) - 0.5 - 0.5 * (vec2(noise(home * 3.3), noise(home * 5.1 + 7.0)) - 0.5);",
  "float scoop = smoothstep(0.24, 0.10, length(off * vec2(1.0, 1.4))) * step(0.62, noise(home * 7.7 + 3.0)) * share.x;",
  "vec2 slope = slopeOf(mudMap, spot, 5.3, light) * 0.20 + slopeOf(mudMap, spot.yx + 0.58, 1.45, small).yx * 0.05 * nearBy;",
  "float apart = max(0.03, length(fwidth(spot)));",
  "slope += torn * 0.34 / apart * (plate * plates.g - vec2(platesAt(spot + vec2(apart, 0.0)), platesAt(spot + vec2(0.0, apart))));",
  "slope = clamp(slope, vec2(-1.4), vec2(1.4));",
  "slope += off * vec2(1.0, 1.4) * scoop * 3.0;",
  "face = normalize(face + vec3(slope.x, 0.0, slope.y) * (1.0 - 0.5 * share.x));",
  "float overWater = bayPoint.y + 0.2 + (light - 0.25) * 0.35 + (middle - 0.5) * 0.25;",
  "float wet = smoothstep(0.62, 0.10, overWater) * (1.0 - 0.7 * share.x);",
  "vec3 stone = mix(vec3(0.165, 0.098, 0.086), vec3(0.500, 0.315, 0.252), smoothstep(0.05, 0.60, light * 1.1 + (middle - 0.5) * 0.3)) * (0.62 + 0.75 * broad);",
  "stone *= mix(1.0, 0.40 + 1.7 * small, 0.65 * nearBy);",
  "stone *= mix(1.0, (0.42 + 1.0 * plate) * mix(0.40, 1.0, plates.g), torn);",
  "stone = mix(stone, greyOf(stone) * vec3(0.98, 0.80, 0.88) * (0.62 + 1.4 * pebble.g), share.x);",
  "stone *= 1.0 - 0.35 * scoop;",
  "vec3 earth = mix(vec3(0.060, 0.052, 0.022), vec3(0.150, 0.118, 0.046), smoothstep(0.35, 0.65, middle)) * (0.35 + 2.3 * small);",
  "stone = mix(stone, earth, smoothstep(0.15, 0.6, share.y + (small - 0.3) * 0.8) * 0.9);",
  // White-grey salt in long streaks on the dark wet flat by the cave.
  "float salt = smoothstep(0.50, 0.64, noise(bent * vec2(0.42, 2.3) + 60.0) * 0.55 + noise(bent * vec2(1.7, 6.8) + 9.0) * 0.45) * share.z;",
  "stone = mix(stone * (1.0 - 0.25 * share.z), vec3(0.50, 0.50, 0.56) * (0.5 + 1.6 * light), salt * 0.8);",
  // Pebbles near the ledges and along the cliff's foot.
  "stone = mix(stone, vec3(0.36, 0.27, 0.24) * (0.3 + 2.4 * pebble.g), smoothstep(0.55, 0.75, middle + 0.25 * share.w - 0.12) * 0.45);",
  // The flat by the cave is grey and nearly black, not brown.
  "stone = mix(stone, greyOf(stone) * vec3(0.80, 0.80, 0.94), 0.75 * share.z);",
  "stone *= mix(1.0, 0.40, wet);",
  // The waterline is ragged, whatever the squares of the ground are.
  "if (bayPoint.y < 0.12 && bayPoint.y + 0.2 < 0.015 + 0.21 * smoothstep(0.30, 0.72, 0.6 * drift(spot / 1.9 + 81.0) + 0.4 * noise(spot * 1.9)) + (small - 0.3) * 0.05) { discard; }",
  "float open = 1.0;",
  "float mossHere = 0.0;",
  "vec3 glow = vec3(0.0);",
  "vec2 floorLit = groundLitAt(spot);",
  "float sun = floorLit.x;",
  "open = floorLit.y;",
  // Puddles and wet mud give back the pale sky at a low angle.
  "vec3 toEye = normalize(cameraPosition - bayPoint);",
  "float shine = wet * mix(smoothstep(0.62, 0.40, middle), smoothstep(0.55, 0.30, plate * plates.g), torn) * pow(1.0 - clamp(toEye.y, 0.0, 1.0), 4.0);",
].join("\n");

const WOOD_COLOUR = [
  "vec3 face = normalize(bayNormal);",
  "float away = distance(bayPoint, cameraPosition);",
  "vec3 bark = texture2D(barkMap, bayPlace).rgb;",
  "float light = dot(bark, vec3(0.3, 0.5, 0.2));",
  "vec3 stone = vec3(0.49, 0.345, 0.262) * (0.22 + 1.6 * light) * (bayMark.y / 128.0);",
  "stone = mix(stone, vec3(0.145, 0.13, 0.036) * (0.4 + 2.0 * light), bayMark.z / 255.0);",
  "float open = bayMark.w / 255.0;",
  "float mossHere = 0.0;",
  "float shine = 0.0;",
  "vec3 glow = vec3(0.0);",
  "float sun = bayLit.x / 255.0;",
  "vec2 floorLit = vec2(1.0);",
].join("\n");

const LEAF_COLOUR = [
  "vec4 leaf = texture2D(leafMap, bayPlace);",
  "vec2 dots = bayPlace * vec2(textureSize(leafMap, 0));",
  "float shrunk = log2(max(1.0, max(length(dFdx(dots)), length(dFdy(dots)))));",
  // Small copies of the picture are thinner; far crowns must stay full.
  "if (leaf.a * (1.0 + 0.85 * min(4.0, shrunk)) < 0.42) { discard; }",
  "vec3 face = normalize(bayNormal);",
  "float away = distance(bayPoint, cameraPosition);",
  "vec3 stone = leaf.rgb * pow(max(vec3(bayMark.y, bayMark.z, bayMark.x), 0.0) / 128.0, vec3(1.6));",
  "stone = mix(vec3(greyOf(stone)), stone, 0.72) * vec3(0.74, 0.62, 0.58);",
  "float open = bayMark.w / 255.0;",
  "float mossHere = 0.0;",
  "float shine = 0.0;",
  // Light that comes through the leaves from behind.
  "float sun = bayLit.x / 255.0;",
  "vec3 glow = stone * sunLight * sun * 0.10 * pow(max(0.0, dot(normalize(bayPoint - cameraPosition), SUN_WAY)), 2.0);",
  "vec2 floorLit = vec2(1.0);",
].join("\n");

const GRASS_COLOUR = [
  "vec3 face = normalize(bayNormal);",
  "#ifdef IS_GRASS",
  "  face = normalize(bayNormal * vec3(0.4, 1.0, 0.4) + vec3(0.0, 0.7, 0.0));",
  "#endif",
  "float away = distance(bayPoint, cameraPosition);",
  "vec3 stone = vColor.rgb;",
  "#ifdef HAS_PICTURE",
  "  vec4 blade = texture2D(bladeMap, bayPlace);",
  "  vec2 dots = bayPlace * vec2(textureSize(bladeMap, 0));",
  "  float shrunk = log2(max(1.0, max(length(dFdx(dots)), length(dFdy(dots)))));",
  "  if (blade.a * (1.0 + 0.6 * min(4.0, shrunk)) < 0.40) { discard; }",
  "  stone *= 0.3 + 1.5 * blade.g;",
  "#endif",
  "#ifndef IS_GRASS",
  "  stone *= 0.45 + 1.7 * greyOf(texture2D(rockMap, (bayPoint.xz + bayPoint.y) / 1.7).rgb);",
  "#endif",
  "float mossHere = 0.0;",
  "float shine = 0.0;",
  "vec3 glow = vec3(0.0);",
  "vec2 floorLit = groundLitAt(bayPoint.xz);",
  // Inside the cliff it stands in the light that falls through the roof.
  "if (bayPoint.x > 97.0 && bayPoint.y < 22.0) {",
  "  floorLit = vec2(0.0, 0.05);",
  "  glow = stone * vec3(2.3, 1.4, 1.1) * exp(-0.012 * dot(bayPoint.xz - LAIR_LIGHT, bayPoint.xz - LAIR_LIGHT));",
  "}",
  // On the ledges of the cliff the picture of the ground says nothing.
  "if (bayPoint.y > 4.8 && bayPoint.y > 22.0 * step(97.0, bayPoint.x)) { floorLit = vec2(0.10, 0.85); }",
  "float sun = floorLit.x;",
  "float open = floorLit.y;",
].join("\n");

// The light on it all. Inside the cliff it comes from the hole in the roof
// (warm) and from the crystal (blue).
const LIGHTING = [
  "if (mirrorFloor > -50.0 && bayPoint.y < mirrorFloor) { discard; }",
  "float facing = max(0.0, dot(face, SUN_WAY));",
  "#ifdef IS_LEAF",
  "  facing = 0.35 + 0.65 * facing;",
  "#endif",
  "#ifdef IS_GRASS",
  "  facing = 0.3 + 0.5 * facing;",
  "#endif",
  "vec3 dome = mix(earthLight, skyLight, 0.5 + 0.5 * face.y);",
  // The bright mist on the open side lights whatever looks that way.
  "dome += skyLight * 0.34 * max(0.0, dot(face, vec3(-0.80, 0.1, 0.2)));",
  "vec3 warmth = sunLight * 0.055 * max(0.0, dot(face, normalize(vec3(0.2, -0.5, 0.6)))) ;",
  "#ifdef IS_LAND",
  "  dome *= 1.45;",
  "#endif",
  "vec3 baked = sunLight * facing * sun + (dome + warmth) * open;",
  "#ifdef IS_STONE",
  "if (kind > 3.5 && kind < 4.5) {",
  "  baked = vec3(2.1, 1.28, 1.06) * (1.0 + 3.0 * smoothstep(21.0, 30.0, bayPoint.y)) * pow(max(bayLit.y, 0.0) / 255.0, 1.5) * (0.35 + 0.65 * max(0.0, face.y)) + vec3(0.20, 0.32, 2.5) * pow(max(bayLit.z, 0.0) / 255.0, 1.3) + vec3(0.12, 0.095, 0.14) * open * (1.0 + 2.2 * step(0.0, bayPoint.z));",
  "}",
  "#endif",
  "#ifdef IS_LAND",
  "  baked += vec3(0.05, 0.09, 0.55) * exp(-0.075 * dot(bayPoint - vec3(" + (DOOR.x - 2).toFixed(1) + ", 3.0, " + DOOR.z.toFixed(1) + "), bayPoint - vec3(" + (DOOR.x - 2).toFixed(1) + ", 3.0, " + DOOR.z.toFixed(1) + ")));",
  "#endif",
  "stone *= 1.0 - 0.35 * bayWind.z;",
  "vec3 seen = stone * baked + glow;",
  "seen += fogColor * vec3(0.95, 0.88, 0.86) * shine * 0.28 * (0.35 + 0.65 * open);",
  // Whoever flies into the rock is in the dark, not in an empty shell.
  "#ifdef IS_STONE",
  "if (!gl_FrontFacing && (kind < 3.5 || kind > 4.5)) { seen *= 0.45; }",
  "#endif",
  "outgoingLight = seen;",
].join("\n");

const FOG_CODE = [
  "#ifdef USE_FOG",
  "  float air = airAt(bayPoint, cameraPosition, fogDensity);",
  "#ifdef IS_STONE",
  // No mist in the cave at the back.
  "  if (bayMark.x > 3.5 && bayMark.x < 4.5 && bayPoint.z > 0.0) { air *= 0.3 * smoothstep(70.0, 58.0, cameraPosition.z); }",
  // The spire stands far out and pale in the mist.
  "  if (bayMark.x > 1.5 && bayMark.x < 3.5) { air = mix(air, 1.0, 0.36); }",
  "#endif",
  "  vec3 airColour = mix(fogColor * vec3(0.66, 0.60, 0.64), fogColor, smoothstep(0.15, 0.75, air));",
  "#ifdef IS_STONE",
  "  if (bayMark.x > 1.5 && bayMark.x < 3.5) { airColour *= mix(vec3(0.66, 0.62, 0.70), vec3(1.0), smoothstep(24.0, 0.0, bayPoint.y)); }",
  "#endif",
  "  float towardSun = pow(max(0.0, dot(normalize(bayPoint - cameraPosition), SUN_WAY)), 3.0);",
  "  airColour = mix(airColour, dot(fogColor, vec3(0.33)) * vec3(1.15, 0.86, 0.82), 0.75 * towardSun * (1.0 - 0.8 * bayWind.z));",
  "#ifdef IS_STONE",
  // It darkens with the sky in a storm.
  "  if (bayMark.x > 1.5 && bayMark.x < 3.5) {",
  "    airColour *= mix(vec3(1.0), vec3(0.62, 0.66, 0.74), bayWind.z);",
  "    gl_FragColor.rgb *= 1.0 - 0.3 * bayWind.z;",
  "  }",
  "#endif",
  "  gl_FragColor.rgb = mix(gl_FragColor.rgb, airColour, min(0.985, air));",
  // Red light in the shade of whatever stands before the sun.
  "  float before = pow(max(0.0, dot(normalize(bayPoint - cameraPosition), SUN_WAY)), 9.0);",
  "  gl_FragColor.rgb += dot(fogColor, vec3(0.33)) * vec3(0.070, 0.019, 0.011) * before * smoothstep(20.0, 70.0, distance(bayPoint, cameraPosition)) * step(cameraPosition.x, 96.0);",
  // The dust in the chamber glows in the light from the roof.
  "  if (cameraPosition.x > 96.0 && cameraPosition.y < 23.0 && bayPoint.x > 96.0) {",
  "    vec2 half2 = mix(cameraPosition.xz, bayPoint.xz, 0.6) - LAIR_LIGHT;",
  "    gl_FragColor.rgb += vec3(0.27, 0.135, 0.108) * (1.0 - exp(-0.045 * distance(bayPoint, cameraPosition))) * exp(-0.011 * dot(half2, half2)) * (0.45 + 0.03 * bayPoint.y);",
  "  }",
  "#endif",
].join("\n");

const KINDS = {
  stone: { defines: { IS_STONE: 1 }, colour: STONE_COLOUR },
  land: { defines: { IS_LAND: 1 }, colour: LAND_COLOUR },
  wood: { defines: { IS_WOOD: 1, HAS_PICTURE: 1 }, colour: WOOD_COLOUR },
  leaf: { defines: { IS_LEAF: 1, HAS_PICTURE: 1 }, colour: LEAF_COLOUR },
  loose: { defines: { FROM_GROUND: 1 }, colour: GRASS_COLOUR },
  grass: { defines: { IS_GRASS: 1, FROM_GROUND: 1, HAS_PICTURE: 1 }, colour: GRASS_COLOUR },
};

// The numbers every material here shares.
export function makeShared(THREE, pictures) {
  return {
    bayWind: { value: new THREE.Color(0, 0, 0) },
    airTime: { value: 0 },
    rockMap: { value: pictures.rock },
    mudMap: { value: pictures.mud },
    barkMap: { value: pictures.bark },
    plateMap: { value: pictures.plates },
    leafMap: { value: pictures.leaves },
    bladeMap: { value: pictures.blades },
    groundLight: { value: null },
    cornerNumbers: { value: makeCornerNumbers(THREE) },
    sunLight: { value: new THREE.Color(1, 1, 1) },
    skyLight: { value: new THREE.Color(1, 1, 1) },
    earthLight: { value: new THREE.Color(1, 1, 1) },
    // Below this nothing is drawn: set while the pool's mirror picture is made.
    mirrorFloor: { value: -100 },
  };
}

// Makes the material of one kind ("stone", "land", "wood", "leaf", "loose", "grass").
export function makeBayMaterial(THREE, kindName, shared) {
  const kind = KINDS[kindName];
  const material = new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.DoubleSide, vertexColors: kind.defines.FROM_GROUND === 1 });
  if (kindName === "land") {
    material.side = THREE.FrontSide;
  }
  material.defines = Object.assign({}, kind.defines);
  material.onBeforeCompile = function addBay(shader) {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = VERTEX_HEAD + "\n" + shader.vertexShader.replace("#include <begin_vertex>", VERTEX_MOVE);
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", FRAGMENT_HEAD + "\nvoid main() {")
      .replace("vec3 outgoingLight = reflectedLight.indirectDiffuse;", "vec3 outgoingLight;\n" + kind.colour + "\n" + LIGHTING)
      .replace("#include <fog_fragment>", FOG_CODE);
  };
  material.customProgramCacheKey = function cacheKey() {
    return "drowned-wishes-around-" + kindName;
  };
  return material;
}

