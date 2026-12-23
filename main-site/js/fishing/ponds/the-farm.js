// Fishing: the scenery of the Farm, in the European Dead Zone.
//
// You stand on an old wooden jetty over a wide, still lake at dawn. One sharp, lopsided
// peak stands straight ahead with its feet in haze, the sun glowing through the cloud
// just left of it and glittering in a narrow path on the water. The jetty's arm goes out
// on the left with a park bench on it, and layered grey rocks climb away on the right.
//
// The jetty, posts, reeds and rocks are solid (the-farm-jetty.js, the-farm-shore.js).
// The sky and the mountains are painted (the-farm-sky.js) on sheets far out, and the same
// pictures, upside down, are what the lake mirrors. Colours are written as they should
// look on the screen (scene-paintings.js).
//
// The real jetty is only about 3 m wide. This one goes on to both sides of its two long
// beams, so that everybody fishing has room.

import { addBankGround, addBladeGrass, bankTopAt } from "../scene-meadow.js";
import { addMirror, addReflected, paintMirror } from "../scene-mirror.js";
import { addPicture, makeDay, makeLevelShot, makeShownMaterial, shownCode, textureFrom } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { joinGeometries } from "../scene-plants.js";
import { makeNoiseTile, noiseAt } from "../scene-rock-paint.js";
import { WATER_LEVEL, smoothStep } from "../scene-terrain.js";
import { addJetty, armSideGeometry, isOnJetty, jettyHeightAt, postGeometry } from "./the-farm-jetty.js";
import { addShoreThings, isInRocks } from "./the-farm-shore.js";
import { SHOT, SUN_ACROSS, paintMountains, paintSky } from "./the-farm-sky.js";

/* ------------------------------------------------------------------ */
/* Numbers                                                              */
/* ------------------------------------------------------------------ */

// The ground at both ends of the jetty (see scene-meadow.js). In the middle it lies out of
// sight under the planks.
const BANK = { top: -0.4, innerZ: -2.75, outerZ: -4.6, sideTop: 0.1, sideStartX: 5, endX: 19 };
// Its colours, as shares: under the grass, and where the earth is bare.
const GROUND_LOOK = { grassy: [0.34, 0.24, 0.09], bare: [0.42, 0.24, 0.13], lumpScale: 3, lumpStrength: 0.5 };

// How far out (metres) the sky and the mountains are: the mountains in front of the
// lightning, the sky behind it.
const SKY_REACH = 500;
const MOUNTAIN_REACH = 145;

// How much of the view the lake mirrors, and how that looks: dark brown, with the gold of
// the sky in it.
const MIRROR_AREA = { left: -900, right: 2360, tall: 620 };
const MIRROR_LOOK = { middleDepth: 200, reach: 170, tint: [0.34, 0.29, 0.255], lift: [-0.018, -0.013, -0.012], glint: [0.03, 0.021, 0.014], dim: 0.5, cover: [0.96, 0.92, 0.1, 0.4] };
// How much darker things close to are in the water.
const REFLECTED_TINT = [0.2, 0.16, 0.15];

// The colour of the haze that rain brings, and a storm's.
const HAZE_COLOUR = "#9a928e";
const STORM_COLOUR = "#585b66";

/* ------------------------------------------------------------------ */
/* Across the lake                                                      */
/* ------------------------------------------------------------------ */

// Gives how far out a picture is at a place in the drawing: `reach` metres, bending round
// the player so that its ends stay in sight in a wide window.
function bentDepth(reach) {
  return function depthAt(down, across) {
    const aside = (across - SHOT.middle) * SHOT.pointShare;
    const up = (SHOT.seaLine - down) * SHOT.pointShare;
    return reach / Math.sqrt(1 + aside * aside + up * up);
  };
}

// The sky and the mountains, and what the lake mirrors of them. Lightning
// (scene-weather.js, drawn at 1) strikes between the two. Returns the mirror's uniforms.
function addPictures(THREE, context, day, tile) {
  const { settings, random, quality } = context;
  const placeInShot = makeLevelShot(SHOT);
  const rows = [
    { picture: paintSky(random, tile, countFor(quality, 3, 4.5, 7)), depth: SKY_REACH, haze: 0.95, order: -19, isSolid: true },
    { picture: paintMountains(random, tile, countFor(quality, 0.75, 0.6, 0.42)), depth: MOUNTAIN_REACH, haze: 0.82, order: 1.05 },
  ];
  for (const row of rows) {
    const map = textureFrom(THREE, row.picture.canvas, false, countFor(quality, 4, 2, 1));
    const material = makeShownMaterial(THREE, settings, day, row.haze, { map, transparent: row.isSolid !== true, depthWrite: row.isSolid === true });
    addPicture(THREE, context, placeInShot, row.picture, bentDepth(row.depth), row.order, material);
  }
  const mirrored = paintMirror(SHOT, MIRROR_AREA, rows, countFor(quality, 2048, 1536, 1024), "#b6946f");
  return addMirror(THREE, context, day, SHOT, MIRROR_AREA, mirrored, MIRROR_LOOK);
}

// The sun's path on the water: a narrow line of short bright dashes under the glow, that
// come and go. It always lies between the player and the sun. Returns its uniforms:
// `shining` is how much of it there is, 0 to 1.
function addSunPath(THREE, context, day, time) {
  const { group, settings } = context;
  const geometry = new THREE.PlaneGeometry(1, 1, 1, 30);
  const position = geometry.getAttribute("position");
  for (let index = 0; index < position.count; index += 1) {
    const along = position.getY(index) + 0.5;
    const away = 5.4 + 135 * along * along * along;
    position.setXYZ(index, position.getX(index) * 2 * (6 + away * 0.12) - 0.05 * away, WATER_LEVEL + 0.04, 0.2 - away);
  }
  geometry.computeBoundingSphere();
  const uniforms = Object.assign({ time, shining: { value: 1 } }, day);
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
      "uniform float time;",
      "uniform float shining;",
      "varying vec3 surfacePoint;",
      "float pathHash(vec2 point) {",
      "  return fract(sin(dot(point, vec2(41.7, 289.3))) * 27183.61);",
      "}",
      "float pathNoise(vec2 point) {",
      "  vec2 cell = floor(point);",
      "  vec2 blend = fract(point);",
      "  blend = blend * blend * (3.0 - 2.0 * blend);",
      "  return mix(mix(pathHash(cell), pathHash(cell + vec2(1.0, 0.0)), blend.x), mix(pathHash(cell + vec2(0.0, 1.0)), pathHash(cell + vec2(1.0, 1.0)), blend.x), blend.y);",
      "}",
      "void main() {",
      "  float away = max(cameraPosition.z - surfacePoint.z, 0.5);",
      "  float across = (surfacePoint.x - cameraPosition.x) / away - " + ((SUN_ACROSS - SHOT.middle) * SHOT.pointShare).toFixed(5) + ";",
      "  // Rows of ripples, closer together (in metres) near the player.",
      "  float row = log(away) * 34.0;",
      "  float sway = (pathNoise(vec2(row * 0.42 - time * 0.5, 3.0)) - 0.5) * 0.034;",
      "  float wide = 0.007 + 0.011 * pathNoise(vec2(row * 0.3 + time * 0.3, 9.0)) + 0.008 * smoothstep(20.0, 6.0, away);",
      "  float dashes = pathNoise(vec2((across + sway) * 62.0 + time * 0.4, row + time * 0.9)) * 0.62 + pathNoise(vec2((across - sway) * 150.0 - time * 0.6, row * 2.3 - time * 1.3)) * 0.38;",
      "  float aside = (across + sway) / wide;",
      "  float inside = exp(-aside * aside);",
      "  float bright = smoothstep(0.66, 0.4, 1.0 - dashes * (0.55 + 0.75 * inside)) * smoothstep(0.02, 0.5, inside);",
      "  // A soft glow under the dashes.",
      "  float spread = across / 0.04;",
      "  float glow = 0.07 * exp(-spread * spread);",
      "  float cover = (bright + glow) * shining * smoothstep(5.5, 7.5, away);",
      "  gl_FragColor = vec4(showInWeather(mix(vec3(1.0, 0.76, 0.5), vec3(1.0, 0.93, 0.8), bright), 0.3), clamp(cover, 0.0, 1.0));",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
    transparent: true,
    depthWrite: false,
  });
  const path = new THREE.Mesh(geometry, material);
  path.renderOrder = 0.92;
  path.name = "sun path";
  group.add(path);
  return uniforms;
}

/* ------------------------------------------------------------------ */
/* The builder                                                          */
/* ------------------------------------------------------------------ */

// Builds the Farm (see scene-parts.js for `context`).
export function build(THREE, context) {
  const { extras, random, quality } = context;
  const day = makeDay(THREE, HAZE_COLOUR);
  const tile = makeNoiseTile(random);
  const mirror = addPictures(THREE, context, day, tile);
  const sunPath = addSunPath(THREE, context, day, mirror.time);
  addBankGround(THREE, context, day, tile, BANK, GROUND_LOOK);
  addBladeGrass(THREE, context, day, BANK, {
    foot: [0.05, 0.04, 0.015], tip: [0.36, 0.25, 0.09], tufts: [5200, 3000, 1400],
    // None comes up through the jetty.
    shareAt(x, z) {
      if (isOnJetty(x, z)) {
        return 0;
      }
      return smoothStep(0.3, 0.55, noiseAt(tile, x * 9 + 40, z * 13 + 80));
    },
  });
  const wooden = addJetty(THREE, context, day, tile);
  addShoreThings(THREE, context, day, tile);
  const near = joinGeometries(THREE, [postGeometry(THREE, countFor(quality, 12, 10, 7)), armSideGeometry(THREE)]);
  addReflected(THREE, context, day, near, REFLECTED_TINT, mirror.time);
  const rainHaze = new THREE.Color(HAZE_COLOUR);
  const stormHaze = new THREE.Color(STORM_COLOUR);

  // A landed fish lies on the planks, or on a beam.
  extras.bankHeightAt = function bankHeightAt(x, z) {
    if (isOnJetty(x, z)) {
      return jettyHeightAt(x);
    }
    return Math.max(0, bankTopAt(BANK, x, z));
  };
  // Dry on the jetty's arm and the rocks.
  extras.isDryAt = function isDryAt(x, z) {
    return isOnJetty(x, z) || isInRocks(x, z);
  };
  extras.animate = function animate(clock) {
    mirror.time.value = clock;
  };
  extras.setWeather = function setWeather(weather) {
    day.dayLight.value = 1 - 0.16 * weather.cloudiness - 0.26 * weather.storminess;
    day.dayHaze.value = 0.62 * weather.cloudiness + 0.24 * weather.storminess;
    day.dayFlash.value = weather.lightningGlow;
    day.hazeColour.value.copy(rainHaze).lerp(stormHaze, weather.storminess);
    mirror.rough.value = Math.max(weather.storminess, weather.wetness * 0.45);
    sunPath.shining.value = Math.max(0, 1 - 1.15 * weather.cloudiness);
    // Wet wood is darker.
    for (const material of wooden) {
      material.color.setScalar(1 - 0.42 * weather.wetness);
    }
  };
}
