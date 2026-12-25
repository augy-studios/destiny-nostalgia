// Fishing: the scenery of the Landing, in the Pale Heart inside the Traveler.
//
// You stand on a bank of damp earth at the edge of a green garden pond. A copper woman with a
// jug on her head stands on a low stone platform straight ahead, before a wall of red, white
// and navy tiles. Behind her stand two tall concrete pillars with stone Guardians and orange
// banners. Green terraces with domes and blossom trees lie on the left, under the broken
// Tower in its blue haze, and a round planter with big star tiles and a tiled bridge are on
// the right.
//
// The statue, the walls, the planter, the banks and the plants are solid
// (the-landing-statue.js, -garden.js, -bank.js). What is further off is painted
// (the-landing-sky.js, -terraces.js, -house.js, -pillars.js) on sheets at their own depths,
// and the same pictures, upside down, are what the pond mirrors. Colours are written as they
// should look on the screen (scene-paintings.js).

import { makeCragTile } from "../scene-cave.js";
import { addBankGround, addBladeGrass, bankTopAt } from "../scene-meadow.js";
import { addMirror, paintMirror } from "../scene-mirror.js";
import { addPicture, makeDay, makeLevelShot, makeShownMaterial, shownCode, textureFrom } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { makeNoiseTile, noiseAt } from "../scene-rock-paint.js";
import { WATER_LEVEL, smoothStep } from "../scene-terrain.js";
import { addBanks, isOnBank } from "./the-landing-bank.js";
import { SHOT, addSquareTile, addStarTile } from "./the-landing-brush.js";
import { DRUM, addGarden } from "./the-landing-garden.js";
import { RIGHT_REACH, paintHouse, paintLeftCliff, paintRightCliff } from "./the-landing-house.js";
import { addDriftingLeaves } from "./the-landing-leaves.js";
import { paintBridge, paintGarden, paintPillars } from "./the-landing-pillars.js";
import { paintSky, paintStormSky, paintTower } from "./the-landing-sky.js";
import { theLandingLook } from "./the-landing-look.js";
import { addCopper } from "./the-landing-statue.js";
import { paintTerraces } from "./the-landing-terraces.js";

/* ------------------------------------------------------------------ */
/* Numbers                                                              */
/* ------------------------------------------------------------------ */

// The bank you stand on (see scene-meadow.js): grass down to the water, a little higher at
// both ends. The seed is the look's, whose water line it follows.
const BANK = { shoreSeed: theLandingLook.scene.seed, top: 0.02, outerZ: -4.72, sideTop: 0.4, sideStartX: 7.3, endX: 19 };
// The ground's colours, as shares: under the grass and moss, and bare damp earth.
const GROUND_LOOK = { grassy: [0.17, 0.2, 0.07], bare: [0.34, 0.23, 0.13], lumpScale: 1, lumpStrength: 0.3 };

// How far out (metres) the sky is.
const SKY_REACH = 480;

// How much of the view the pond mirrors, and how that looks: green and rather dark.
const MIRROR_AREA = { left: -2600, right: 6400, tall: 1500 };
const MIRROR_LOOK = { middleDepth: 34, tint: [0.44, 0.54, 0.52], lift: [0.01, 0.024, 0.024], glint: [0.08, 0.1, 0.1], cover: [0.96, 0.74, 0.12, 0.42], nearest: 2.9 };

// The colour of the haze that a shower brings, and a storm's.
const HAZE_COLOUR = "#8c9db4";
const STORM_COLOUR = "#4a5672";
// What the Tower and the terraces sink into then.
const FAR_STORM_COLOUR = "#2f3d58";

/* ------------------------------------------------------------------ */
/* Across the pond                                                      */
/* ------------------------------------------------------------------ */

// Gives how far out a picture is at a place in the drawing: `reach` metres, bending round
// the player so that its ends stay in sight in a wide window.
function bentDepth(reach, middle) {
  return function depthAt(down, across) {
    const aside = (across - middle) * SHOT.pointShare;
    return reach / Math.sqrt(1 + aside * aside);
  };
}

// The sky, and everything painted, furthest first, and what the pond mirrors of it. Returns
// the mirror's uniforms and the material of the storm's sky. `farDay` is the weather as it
// is far off, where a storm's murk swallows more.
function addPictures(THREE, context, day, farDay, tile, crags, placeInShot) {
  const { settings, random, quality } = context;
  const share = countFor(quality, 1, 0.68, 0.4);
  const step = countFor(quality, 1, 1.4, 2.2);
  const rows = [
    { picture: paintSky(tile, countFor(quality, 6, 8, 12)), depth: SKY_REACH, haze: 0.9, order: -19, isSolid: true },
    { picture: paintStormSky(tile, countFor(quality, 8, 10, 14)), depth: SKY_REACH - 6, haze: 0.1, order: -18.5, isStorm: true },
    { picture: paintTower(random, tile, 0.95 * share, step * 2, share), depth: 210, haze: 0.8, order: 1.05, air: farDay },
    { picture: paintTerraces(random, tile, 1.5 * share, step, share), depth: 64, haze: 0.42, order: 1.1, air: farDay },
    { picture: paintLeftCliff(random, tile, crags, 0.4 * share, step * 3.2, share), depth: 34, haze: 0.2, order: 1.14 },
    { picture: paintHouse(random, tile, crags, 1.5 * share, step, share), depth: 29, haze: 0.16, order: 1.18 },
    { picture: paintRightCliff(random, tile, crags, 0.42 * share, step * 3.2, share), depth: RIGHT_REACH, haze: 0.2, order: 1.2 },
    { picture: paintBridge(random, tile, 1.3 * share, step, share), depth: 27, haze: 0.16, order: 1.22 },
    { picture: paintGarden(random, tile, crags, 1.5 * share, step, share), depth: 23.5, haze: 0.14, order: 1.24 },
    { picture: paintPillars(random, tile, crags, 1.6 * share, step * 0.9, share), depth: 20.5, haze: 0.12, order: 1.3 },
  ];
  let storm = null;
  for (const row of rows) {
    const map = textureFrom(THREE, row.picture.canvas, false, countFor(quality, 4, 2, 1));
    let air = day;
    if (row.air !== undefined) {
      air = row.air;
    }
    const material = makeShownMaterial(THREE, settings, air, row.haze, { map, transparent: row.isSolid !== true, depthWrite: row.isSolid === true });
    let middle = SHOT.middle;
    if (row.depth < 40) {
      middle = (row.picture.left + row.picture.right) / 2;
      if (row.picture.right - row.picture.left > 3000) {
        middle = SHOT.middle;
      }
    }
    addPicture(THREE, context, placeInShot, row.picture, bentDepth(row.depth, middle), row.order, material, 3);
    if (row.isStorm === true) {
      storm = material;
    }
  }
  const mirrored = paintMirror(SHOT, MIRROR_AREA, rows.filter((row) => {
    return row.isStorm !== true;
  }), countFor(quality, 2048, 1536, 1024), "#9cb0c2");
  return { mirror: addMirror(THREE, context, day, SHOT, MIRROR_AREA, mirrored, MIRROR_LOOK), storm };
}

/* ------------------------------------------------------------------ */
/* The drowned paving                                                   */
/* ------------------------------------------------------------------ */

// The old paving under the water: rings of star tiles and rows of cobbles, much worn.
function paintPaving(random, tile, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  pen.fillStyle = "rgb(112, 150, 140)";
  pen.fillRect(0, 0, size, size);
  // Cobbles.
  for (let row = 0; row < 34; row += 1) {
    for (let column = 0; column < 26; column += 1) {
      const light = 0.76 + random() * 0.4;
      pen.fillStyle = "rgb(" + Math.round(118 * light) + ", " + Math.round(156 * light) + ", " + Math.round(142 * light) + ")";
      const across = ((column + (row % 2) * 0.5) / 26) * size;
      pen.beginPath();
      pen.ellipse(across, ((row + 0.5) / 34) * size, size * 0.017, size * 0.0125, random() * 0.4, 0, Math.PI * 2);
      pen.fill();
    }
  }
  for (const [across, down] of [[0.25, 0.25], [0.75, 0.75]]) {
    for (let star = 0; star < 6; star += 1) {
      const turn = (star / 6) * Math.PI * 2;
      addStarTile(pen, random, (across + Math.cos(turn) * 0.165) * size, (down + Math.sin(turn) * 0.165) * size, size * 0.08);
    }
    addStarTile(pen, random, across * size, down * size, size * 0.082);
  }
  for (const [across, down] of [[0.75, 0.25], [0.25, 0.75]]) {
    addSquareTile(pen, across * size, down * size, size * 0.17);
  }
  // Silt lies over most of it.
  const image = pen.getImageData(0, 0, size, size);
  const share = 256 / size;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const spot = (row * size + column) * 4;
      const silt = smoothStep(0.36, 0.66, noiseAt(tile, column * share * 1, row * share * 1) * 0.7 + noiseAt(tile, column * share * 4, row * share * 4) * 0.3);
      image.data[spot + 3] = 255 * (1 - 0.9 * silt);
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

// Lets the paving show through the near water, green and bent by the ripples, and draws the
// fine level ripples of the whole pond over it.
function addPaving(THREE, context, day, tile, time) {
  const { group, settings, random, quality } = context;
  const geometry = new THREE.PlaneGeometry(1, 1, 1, 1);
  const position = geometry.getAttribute("position");
  for (let index = 0; index < position.count; index += 1) {
    position.setXYZ(index, position.getX(index) * 64, WATER_LEVEL + 0.036, -16.2 + position.getY(index) * 26);
  }
  geometry.computeBoundingSphere();
  const picture = textureFrom(THREE, paintPaving(random, tile, countFor(quality, 1024, 768, 512)), true, countFor(quality, 8, 4, 2));
  const uniforms = Object.assign({ picture: { value: picture }, time, rough: { value: 0 } }, day);
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: [
      "varying vec3 surfacePoint;",
      "void main() {",
      "  surfacePoint = (modelMatrix * vec4(position, 1.0)).xyz;",
      "  gl_Position = projectionMatrix * viewMatrix * vec4(surfacePoint, 1.0);",
      "}",
    ].join("\n"),
    fragmentShader: shownCode(settings) + [
      "uniform sampler2D picture;",
      "uniform float time;",
      "uniform float rough;",
      "varying vec3 surfacePoint;",
      "float rippleHash(vec2 point) {",
      "  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);",
      "}",
      "float rippleNoise(vec2 point) {",
      "  vec2 cell = floor(point);",
      "  vec2 share = fract(point);",
      "  share = share * share * (3.0 - 2.0 * share);",
      "  return mix(mix(rippleHash(cell), rippleHash(cell + vec2(1.0, 0.0)), share.x), mix(rippleHash(cell + vec2(0.0, 1.0)), rippleHash(cell + vec2(1.0, 1.0)), share.x), share.y);",
      "}",
      "void main() {",
      "  // Where the way from the eye goes on to the bed, half a metre down.",
      "  vec3 way = surfacePoint - cameraPosition;",
      "  vec2 bed = surfacePoint.xz + way.xz / -way.y * 0.42;",
      "  float away = max(-way.z, 0.01);",
      "  bed += vec2(sin(bed.y * 5.0 + time * 1.1) + sin(bed.x * 3.1 - time * 0.8), sin(bed.x * 4.3 + time * 0.9)) * 0.022 * (1.0 + 2.0 * rough);",
      "  vec4 stone = texture2D(picture, bed * vec2(0.27, 0.27) * mat2(0.88, 0.47, -0.47, 0.88));",
      "  vec3 shown = stone.rgb * vec3(0.3, 0.58, 0.5) + vec3(0.0, 0.03, 0.03);",
      "  float cover = stone.a * 0.4 * smoothstep(4.0, 5.2, away) * (1.0 - smoothstep(7.0, 12.5, away)) * (1.0 - 0.7 * rough);",
      "  // Short level ripples: dark fronts and pale backs, closer together far out.",
      "  float line = log(away) * 44.0;",
      "  float wide = 9.0 / away;",
      "  vec2 place = vec2(surfacePoint.x * wide * 1.9, line);",
      "  float ripple = rippleNoise(place + vec2(time * 0.22, time * 0.5)) * 0.6 + rippleNoise(place * vec2(2.3, 2.6) + vec2(-time * 0.3, time * 0.8)) * 0.4;",
      "  float patches = smoothstep(0.3, 0.7, rippleNoise(vec2(surfacePoint.x * 0.35, surfacePoint.z * 0.5) + time * 0.05));",
      "  float pale = smoothstep(0.62, 0.8, ripple) * (0.04 + 0.1 * patches + 0.12 * rough);",
      "  float dark = (1.0 - smoothstep(0.22, 0.4, ripple)) * (0.22 + 0.16 * patches);",
      "  float isSeen = smoothstep(3.8, 4.8, away) * (1.0 - smoothstep(16.0, 28.0, away));",
      "  float over = (pale + dark) * isSeen;",
      "  vec3 rippled = mix(vec3(0.07, 0.13, 0.14), vec3(0.56, 0.68, 0.7), pale / max(pale + dark, 0.001));",
      "  float whole = cover + over * (1.0 - cover);",
      "  shown = mix(shown, rippled, over / max(whole, 0.001));",
      "  gl_FragColor = vec4(showInWeather(shown, 0.3), whole);",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  // The scene's own clean-up only finds a material's `map`.
  material.addEventListener("dispose", () => {
    picture.dispose();
  });
  const paving = new THREE.Mesh(geometry, material);
  paving.renderOrder = 0.96;
  paving.name = "drowned paving";
  group.add(paving);
  return uniforms;
}

/* ------------------------------------------------------------------ */
/* The builder                                                          */
/* ------------------------------------------------------------------ */

// Builds the Landing (see scene-parts.js for `context`).
export function build(THREE, context) {
  const { extras, random } = context;
  const day = makeDay(THREE, HAZE_COLOUR);
  const farDay = makeDay(THREE, HAZE_COLOUR);
  const placeInShot = makeLevelShot(SHOT);
  const tile = makeNoiseTile(random);
  const crags = makeCragTile(random);
  const { mirror, storm } = addPictures(THREE, context, day, farDay, tile, crags, placeInShot);
  const paving = addPaving(THREE, context, day, tile, mirror.time);
  const { spill, plain } = addGarden(THREE, context, day, tile, mirror.time);
  plain.push(addCopper(THREE, context, day, tile, mirror.time));
  const winds = addBanks(THREE, context, day, tile, placeInShot, mirror.time, plain);
  const leaves = addDriftingLeaves(THREE, context, day, mirror.time);
  addBankGround(THREE, context, day, tile, BANK, GROUND_LOOK);
  addBladeGrass(THREE, context, day, BANK, {
    foot: [0.02, 0.035, 0.008], tip: [0.24, 0.32, 0.08], tufts: [2600, 850, 240],
    shareAt(x, z) {
      const patch = noiseAt(tile, x * 9 + 40, z * 13 + 80);
      return smoothStep(0.34, 0.56, patch + 0.2 * smoothStep(4.2, 7.2, Math.abs(x)));
    },
  });
  const rainHaze = new THREE.Color(HAZE_COLOUR);
  const stormHaze = new THREE.Color(STORM_COLOUR);
  const farStormHaze = new THREE.Color(FAR_STORM_COLOUR);
  storm.opacity = 0;
  storm.visible = false;

  // A landed fish lies on the rim.
  extras.bankHeightAt = function bankHeightAt(x, z) {
    return Math.max(0, bankTopAt(BANK, x, z));
  };
  // Dry on the banks, the platform, the planter's step and everything behind them.
  extras.isDryAt = function isDryAt(x, z) {
    if (z < -12.7 && x > -4.5 && x < 5) {
      return true;
    }
    return isOnBank(x, z) || Math.hypot(x - DRUM.x, z - DRUM.z) < DRUM.step + 0.3;
  };
  extras.animate = function animate(clock) {
    mirror.time.value = clock;
    spill.offset.y = (clock * 0.9) % 1;
  };
  extras.setWeather = function setWeather(weather) {
    day.dayLight.value = 1 - 0.12 * weather.cloudiness - 0.4 * weather.storminess;
    day.dayHaze.value = 0.42 * weather.cloudiness + 0.12 * weather.storminess;
    day.dayFlash.value = weather.lightningGlow;
    day.hazeColour.value.copy(rainHaze).lerp(stormHaze, weather.storminess);
    // The Tower and the terraces sink into the storm.
    farDay.dayLight.value = day.dayLight.value - 0.16 * weather.storminess;
    farDay.dayHaze.value = day.dayHaze.value + 0.17 * weather.storminess;
    farDay.dayFlash.value = weather.lightningGlow;
    farDay.hazeColour.value.copy(rainHaze).lerp(farStormHaze, weather.storminess);
    storm.opacity = smoothStep(0.05, 0.8, weather.storminess);
    storm.visible = weather.storminess > 0.05;
    mirror.rough.value = Math.max(weather.storminess, weather.wetness * 0.45);
    paving.rough.value = mirror.rough.value;
    leaves.setAmount(Math.min(1, weather.wetness * 0.6 + weather.storminess * 0.5));
    for (const wind of winds) {
      wind.wind.value = Math.max(weather.storminess, weather.wetness * 0.4);
    }
  };
}
