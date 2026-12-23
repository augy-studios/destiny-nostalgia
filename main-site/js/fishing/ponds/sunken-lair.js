// Fishing: the scenery of the Sunken Lair, in the Grasp of Avarice under the Cosmodrome.
//
// You stand on a ledge of orange earth at the edge of a slate blue lake, in a cave. A
// great sphere of red and cream cloth hangs over the water on a fan of cables, with the
// daylight behind it in a hole in the roof. A pirate camp stands on a shelf of rock on
// the left, under dark sails, a hut on stilts stands in the lake, and a dock with cranes
// and a big sunlit boulder are on the right, under a curtain of green vines.
//
// The ground underfoot is solid. Everything over the water is painted
// (sunken-lair-cave.js, -sphere.js, -camp.js) on sheets that stand at their own depths,
// and the same pictures, upside down, are what the lake mirrors. Colours are written as
// they should look on the screen (scene-paintings.js).
//
// It is a cave, so the rain only comes in through the hole in the roof, and only a few
// drips fall on you (scene-weather.js setRoof()). A storm is a white flash outside, with
// the sphere dark in front of it.

import { cardGeometry, dressStone } from "../scene-banks.js";
import { addBankGround, addBladeGrass, bankTopAt } from "../scene-meadow.js";
import { addMirror, paintMirror } from "../scene-mirror.js";
import { addPicture, addShorePicture, drawLine, makeDay, makeLevelShot, makeShownMaterial, textureFrom } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { joinGeometries } from "../scene-plants.js";
import { makeNoiseTile, noiseAt } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { paintCamp, paintDock, paintHut } from "./sunken-lair-camp.js";
import { SHOT, paintBoulder, paintDarkRock, paintDaylight, paintFarWall, paintShoreRocks, paintVines, rockLight, shoreDepthAt, shoreFootAt } from "./sunken-lair-cave.js";
import { paintSphere } from "./sunken-lair-sphere.js";

/* ------------------------------------------------------------------ */
/* Numbers                                                              */
/* ------------------------------------------------------------------ */

// The bank you stand on (see scene-meadow.js): a low ledge that rises to rock at both ends.
const BANK = { top: 0.16, innerZ: -2.75, outerZ: -4.72, sideTop: 0.55, sideStartX: 7.3, endX: 19 };
// The ground's colours, as shares: under the grass, and bare earth.
const GROUND_LOOK = { grassy: [0.42, 0.21, 0.11], bare: [0.6, 0.29, 0.15], lumpScale: 1, lumpStrength: 0.08 };

// How far out (metres) the daylight outside is.
const SKY_REACH = 480;
// How far out the sphere hangs, and the rain that falls behind the hole in the dark rock.
const SPHERE_DEPTH = 55;
const RAIN_DEPTH = 62;
// Where that rain falls in the drawing, and how fast (its own height a second).
const RAIN_AREA = { left: 230, top: 60, right: 1560, bottom: 836 };
const RAIN_SPEED = 0.9;
// How far a storm swings the sphere (a turn, in radians), and how high it hangs from.
const SWAY = 0.007;
const HANG_HEIGHT = 48;

// Three.js's MirroredRepeatWrapping, which the trimmed copy in vendor/ has no name for.
const MIRRORED_WRAPPING = 1002;

// How much of the view the lake mirrors, and how that looks: slate blue and dark.
const MIRROR_AREA = { left: -1500, right: 3000, tall: 800 };
const MIRROR_LOOK = { middleDepth: 50, tint: [0.6, 0.64, 0.72], lift: [0.03, 0.045, 0.075], glint: [0.05, 0.055, 0.075], cover: [0.96, 0.84, 0.08, 0.36] };

// The colour of the haze that rain brings, and a storm's.
const HAZE_COLOUR = "#5c678c";
const STORM_COLOUR = "#3c4262";

/* ------------------------------------------------------------------ */
/* Over the water                                                       */
/* ------------------------------------------------------------------ */

// How far out the daylight is at a place in the drawing. It bends round the player, so
// that its ends stay in sight in a wide window.
function skyDepthAt(down, across) {
  const aside = (across - SHOT.middle) * SHOT.pointShare;
  const up = (SHOT.seaLine - down) * SHOT.pointShare;
  return SKY_REACH / Math.sqrt(1 + aside * aside + up * up);
}

// Everything over the water in the order it is painted, and what the lake mirrors of it:
// furthest first, but the vines after the boulder that they hang over. `day` lights the
// cave, `outside` what is out in the light and `shade` the sphere. `swing` holds the
// sphere, so that it can sway. Returns the mirror's uniforms.
function addPictures(THREE, context, day, outside, shade, swing) {
  const { settings, random, quality } = context;
  const placeInShot = makeLevelShot(SHOT);
  const tile = makeNoiseTile(random);
  const share = countFor(quality, 1, 0.74, 0.46);
  const step = countFor(quality, 1.5, 2.1, 3.4);
  const rows = [
    { picture: paintDaylight(tile, 24), depth: SKY_REACH, depthAt: skyDepthAt, haze: 0.5, order: -19, isSolid: true, day: outside },
    { picture: paintFarWall(random, tile, share, step), depth: 86, haze: 0.4, order: 1.05, day: outside },
    { picture: paintDarkRock(tile, -3600, 5200, 0.42 * share, step * 3.6, 0), depth: 60, haze: 0.16, order: 1.1 },
    { picture: paintDarkRock(tile, -1000, 2560, share, step * 1.6, 160), depth: 59.5, haze: 0.16, order: 1.12 },
    { picture: paintSphere(random, tile, 1.7 * share, step * 0.7), depth: SPHERE_DEPTH, haze: 0.14, order: 1.2, day: shade, holder: swing },
    { picture: paintHut(tile, 1.6 * share, step * 0.7), depth: 46, haze: 0.14, order: 1.22 },
    { picture: paintCamp(random, tile, 1.5 * share, step * 0.8), depth: 33, haze: 0.1, order: 1.26 },
    { picture: paintDock(random, 1.5 * share), depth: 26.5, haze: 0.08, order: 1.28 },
    { picture: paintBoulder(tile, 1.3 * share, step * 0.8), depth: 24.5, haze: 0.08, order: 1.3 },
    { picture: paintVines(random, tile, 1.4 * share), depth: 52, haze: 0.1, order: 1.31 },
    { picture: paintShoreRocks(tile, -5000, 150, 0.76 * share, step * 1.3), haze: 0.06, order: 1.32, depthAt: shoreDepthAt, footAt: shoreFootAt },
    { picture: paintShoreRocks(tile, 1660, 6600, 0.76 * share, step * 1.3), haze: 0.06, order: 1.34, depthAt: shoreDepthAt, footAt: shoreFootAt },
  ];
  for (const row of rows) {
    const map = textureFrom(THREE, row.picture.canvas, false, countFor(quality, 4, 2, 1));
    let rowDay = day;
    if (row.day !== undefined) {
      rowDay = row.day;
    }
    const material = makeShownMaterial(THREE, settings, rowDay, row.haze, { map, transparent: row.isSolid !== true, depthWrite: row.isSolid === true });
    if (row.footAt !== undefined) {
      addShorePicture(THREE, context, placeInShot, row.picture, row.depthAt, row.order, material);
      continue;
    }
    let depthAt = row.depthAt;
    if (depthAt === undefined) {
      depthAt = function flatDepthAt() {
        return row.depth;
      };
    }
    let holder = context;
    if (row.holder !== undefined) {
      holder = { group: row.holder };
    }
    addPicture(THREE, holder, placeInShot, row.picture, depthAt, row.order, material);
  }
  const mirrored = paintMirror(SHOT, MIRROR_AREA, rows, countFor(quality, 2048, 1536, 1024), "#1c1b28");
  return addMirror(THREE, context, day, SHOT, MIRROR_AREA, mirrored, MIRROR_LOOK);
}

// The rain that falls through the hole in the roof: a sheet of bright streaks that slides
// down behind the sphere. Returns its material.
function addRainSheet(THREE, context, day) {
  const { settings, random, quality } = context;
  const canvas = document.createElement("canvas");
  canvas.width = countFor(quality, 1024, 768, 512);
  canvas.height = 512;
  const pen = canvas.getContext("2d");
  const drops = canvas.width * 0.5;
  for (let drop = 0; drop < drops; drop += 1) {
    const across = random() * canvas.width;
    // Thicker in the middle of the hole, thin at its edges.
    const cover = smoothStep(0, 0.2, across / canvas.width) * smoothStep(1, 0.8, across / canvas.width);
    const top = random() * canvas.height;
    const long = 30 + random() * 70;
    for (const start of [top, top - canvas.height]) {
      drawLine(pen, [[across, start], [across, start + long]], 0.7 + random() * 0.8, "rgba(234, 232, 244, " + (cover * (0.25 + 0.5 * random())).toFixed(3) + ")");
    }
  }
  // Their own colour under them, too thin to show, so that they keep it at their edges.
  pen.globalCompositeOperation = "destination-over";
  pen.fillStyle = "rgba(234, 232, 244, 0.08)";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  const map = textureFrom(THREE, canvas, true, 1);
  const material = makeShownMaterial(THREE, settings, day, 0, { map, transparent: true, depthWrite: false });
  addPicture(THREE, context, makeLevelShot(SHOT), RAIN_AREA, () => {
    return RAIN_DEPTH;
  }, 1.07, material);
  return material;
}

/* ------------------------------------------------------------------ */
/* Underfoot                                                            */
/* ------------------------------------------------------------------ */

// How much dry grass grows at a place, 0 to 1: patches of it, most at the sides.
function grassShareAt(tile, x, z) {
  const patch = noiseAt(tile, x * 9 + 40, z * 13 + 80);
  const aside = smoothStep(4.2, 7.2, Math.abs(x));
  return smoothStep(0.45, 0.7, patch + 0.26 * aside) * (1 - 0.4 * smoothStep(-3.0, -3.7, z) * (1 - aside));
}

// A square of creased rock in light grey, to lie on the stones.
function paintStone(tile, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const spot = (row * size + column) * 4;
      const lit = rockLight(tile, (column / size) * 256, (row / size) * 256, 0.9);
      const tone = 40 + 215 * lit;
      image.data[spot] = tone;
      image.data[spot + 1] = tone * 0.97;
      image.data[spot + 2] = tone * 0.95;
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

// One worn rock: a ball pushed in and out by folds, `size` metres across.
function rockGeometry(THREE, random, tile, detail, place, size) {
  const geometry = new THREE.IcosahedronGeometry(0.5, detail);
  const position = geometry.getAttribute("position");
  const start = random() * 200;
  for (let index = 0; index < position.count; index += 1) {
    const way = [position.getX(index), position.getY(index), position.getZ(index)];
    const fold = noiseAt(tile, way[0] * 90 + start, way[1] * 90 + way[2] * 60 + start);
    const fine = noiseAt(tile, way[0] * 260 + start, way[2] * 260 + way[1] * 170);
    // Flattened on some sides, as if split.
    const split = Math.min(1, 0.62 / Math.max(0.2, Math.abs(way[0] * 0.8 + way[1] * 1.3 + way[2] * 0.5) + 0.3));
    const reach = (0.62 + 0.62 * fold + 0.26 * fine) * (0.5 + 0.5 * split);
    position.setXYZ(index, place[0] + way[0] * reach * size[0], place[1] + way[1] * reach * size[1], place[2] + way[2] * reach * size[2]);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Rocks at both ends of the ledge, and pebbles all over it.
function addStones(THREE, context, day, tile) {
  const { group, settings, random, quality } = context;
  const detail = countFor(quality, 7, 5, 3);
  const pieces = [];
  const look = { stone: "#b07a62", moss: "#7a6238", mossy: 0.12, bright: 1.5, tile: 1.1, sunWay: [0.2, 0.75, -0.55] };
  const rocks = [
    [[-5.7, 0.2, -4.25], [1.3, 1.0, 0.9]], [[-6.7, 0.35, -4.0], [1.7, 1.8, 1.3]], [[-8.2, 0.6, -4.1], [2.4, 2.6, 1.7]], [[-10.2, 0.5, -3.9], [2.8, 2.2, 1.9]], [[-7.3, 0.4, -2.6], [1.1, 0.8, 0.9]],
    [[6.9, 0.2, -4.3], [1.3, 0.9, 0.9]], [[8.4, 0.5, -4.1], [2.2, 1.7, 1.5]], [[10.4, 0.6, -4.0], [2.8, 2.4, 1.9]], [[12.6, 0.6, -3.9], [2.6, 2.0, 1.8]], [[-12.4, 0.6, -3.9], [2.6, 2.6, 1.9]],
  ];
  for (const rock of rocks) {
    pieces.push(dressStone(THREE, rockGeometry(THREE, random, tile, detail, rock[0], rock[1]), look));
  }
  // Pebbles are too small to show the layers in the rock.
  const pebbleLook = Object.assign({}, look, { tile: 9, bright: 1.15 });
  const pebbles = countFor(quality, 260, 160, 80);
  for (let pebble = 0; pebble < pebbles; pebble += 1) {
    const x = (random() * 2 - 1) * 9;
    const z = -0.9 - random() * 3.75;
    const size = 0.03 + random() * random() * 0.13;
    pieces.push(dressStone(THREE, rockGeometry(THREE, random, tile, 1, [x, bankTopAt(BANK, x, z) + size * 0.1, z], [size * 1.3, size * 0.75, size]), pebbleLook));
  }
  const map = textureFrom(THREE, paintStone(tile, countFor(quality, 512, 384, 256)), true, countFor(quality, 8, 4, 2));
  // The rock doesn't repeat, so each copy is turned round to meet the last.
  map.wrapS = MIRRORED_WRAPPING;
  map.wrapT = MIRRORED_WRAPPING;
  const stones = new THREE.Mesh(joinGeometries(THREE, pieces), makeShownMaterial(THREE, settings, day, 0, { map, vertexColors: true }));
  stones.name = "stones";
  group.add(stones);
}

// A small dry shrub: bare twigs with a few leaves, for a card.
function paintShrub(random, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  pen.lineCap = "round";
  // Grows one twig, and smaller ones from its end.
  function growTwig(from, turn, long, wide) {
    const to = [from[0] + Math.cos(turn) * long, from[1] + Math.sin(turn) * long];
    drawLine(pen, [from, to], wide, "rgb(" + Math.round(70 + random() * 44) + ", 52, 38)");
    if (long < size * 0.09) {
      for (let leaf = 0; leaf < 3; leaf += 1) {
        const light = 0.6 + random() * 0.6;
        pen.fillStyle = "rgb(" + Math.round(128 * light) + ", " + Math.round(100 * light) + ", " + Math.round(58 * light) + ")";
        pen.beginPath();
        pen.ellipse(to[0] + (random() - 0.5) * size * 0.07, to[1] + (random() - 0.5) * size * 0.07, size * 0.012, size * 0.006, random() * 3, 0, Math.PI * 2);
        pen.fill();
      }
    }
    if (long < size * 0.04) {
      return;
    }
    const twigs = 2 + Math.floor(random() * 2);
    for (let twig = 0; twig < twigs; twig += 1) {
      growTwig(to, turn + (random() - 0.5) * 1.3, long * (0.62 + random() * 0.2), wide * 0.74);
    }
  }
  for (let stem = 0; stem < 15; stem += 1) {
    const aside = random() - 0.5;
    growTwig([size * (0.5 + aside * 0.44), size], -Math.PI / 2 + aside * 1.5 + (random() - 0.5) * 0.5, size * (0.1 + random() * 0.09), size * 0.013);
  }
  return canvas;
}

// Dry shrubs beside the rocks.
function addShrubs(THREE, context, day) {
  const { group, settings, random, quality } = context;
  const clumps = [];
  for (const place of [[-9.4, -4.4, 1.3], [-7.6, -4.45, 0.9], [-6.2, -4.5, 0.8], [-5.0, -4.45, 0.5], [6.1, -4.5, 0.6], [7.5, -4.5, 0.85], [9.5, -4.4, 1.2], [11.5, -4.4, 1.2]]) {
    for (let copy = 0; copy < 2; copy += 1) {
      const x = place[0] + (random() - 0.5) * 0.3;
      const tall = place[2] * (0.8 + random() * 0.4);
      clumps.push({ x, y: Math.max(0.02, bankTopAt(BANK, x, place[1])) - 0.04, z: place[1] + copy * 0.12, half: tall * 0.5, tall, kind: 0, tone: 0.55 + random() * 0.35 });
    }
  }
  const map = textureFrom(THREE, paintShrub(random, countFor(quality, 512, 384, 256)), false, countFor(quality, 4, 2, 1));
  const shrubs = new THREE.Mesh(cardGeometry(THREE, random, clumps, 1), makeShownMaterial(THREE, settings, day, 0, { map, vertexColors: true, alphaTest: 0.28, side: THREE.DoubleSide }));
  shrubs.name = "shrubs";
  group.add(shrubs);
}

/* ------------------------------------------------------------------ */
/* The builder                                                          */
/* ------------------------------------------------------------------ */

// Builds the Sunken Lair (see scene-parts.js for `context`).
export function build(THREE, context) {
  const { extras, group, random } = context;
  const day = makeDay(THREE, HAZE_COLOUR);
  // The same weather outside, where a flash is brightest, and on the sphere, which stays
  // dark in front of it.
  const outside = makeDay(THREE, HAZE_COLOUR);
  const shade = makeDay(THREE, HAZE_COLOUR);
  const swing = new THREE.Group();
  swing.position.set(0, HANG_HEIGHT, 0.2 - SPHERE_DEPTH);
  const hung = new THREE.Group();
  hung.position.set(0, -HANG_HEIGHT, SPHERE_DEPTH - 0.2);
  swing.add(hung);
  group.add(swing);
  const mirror = addPictures(THREE, context, day, outside, shade, hung);
  const rain = addRainSheet(THREE, context, day);
  const tile = makeNoiseTile(random);
  addBankGround(THREE, context, day, tile, BANK, GROUND_LOOK);
  addBladeGrass(THREE, context, day, BANK, {
    foot: [0.07, 0.045, 0.025], tip: [0.5, 0.36, 0.18], tufts: [7000, 4000, 1600],
    shareAt(x, z) {
      return grassShareAt(tile, x, z);
    },
  });
  addStones(THREE, context, day, tile);
  addShrubs(THREE, context, day);
  const rainHaze = new THREE.Color(HAZE_COLOUR);
  const stormHaze = new THREE.Color(STORM_COLOUR);
  let swayShare = 0;
  rain.opacity = 0;

  // A landed fish lies on the rim.
  extras.bankHeightAt = function bankHeightAt(x, z) {
    return Math.max(0, bankTopAt(BANK, x, z));
  };
  // Dry past the shore.
  extras.isDryAt = function isDryAt(x, z) {
    const away = Math.max(0.5, 0.2 - z);
    return away > shoreDepthAt(SHOT.middle + x / (SHOT.pointShare * away)) - 0.6;
  };
  extras.animate = function animate(clock) {
    mirror.time.value = clock;
    rain.map.offset.y = (clock * RAIN_SPEED) % 1;
    swing.rotation.z = Math.sin(clock * 0.62) * SWAY * swayShare;
  };
  extras.setWeather = function setWeather(weather) {
    for (const light of [day, outside, shade]) {
      light.dayLight.value = 1 - 0.1 * weather.cloudiness - 0.22 * weather.storminess;
      light.dayHaze.value = 0.4 * weather.cloudiness + 0.3 * weather.storminess;
      light.hazeColour.value.copy(rainHaze).lerp(stormHaze, weather.storminess);
    }
    outside.dayLight.value -= 0.16 * weather.storminess;
    outside.dayFlash.value = 2.4 * weather.lightningGlow;
    day.dayFlash.value = 0.7 * weather.lightningGlow;
    // The sphere loses light as the hole behind it gains it.
    shade.dayLight.value *= 1 - 0.45 * Math.min(1, weather.lightningGlow);
    rain.opacity = 0.75 * weather.wetness;
    rain.visible = weather.wetness > 0.01;
    swayShare = 0.12 + 0.88 * weather.storminess;
    mirror.rough.value = Math.max(0.7 * weather.storminess, weather.wetness * 0.3);
  };
}
