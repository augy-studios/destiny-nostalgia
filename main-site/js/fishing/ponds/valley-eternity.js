// Fishing: the scenery of Valley, in Eternity.
//
// You stand on a slab of white marble at the edge of a still blue lake. Across it
// lies the wreck of two marble prows, with a long square beam out over the water;
// a leaning tower stands to its left, and behind it all a huge dark planet, with a
// star on its rim, sinks behind bleached white cliffs.
//
// The marble underfoot is solid. Everything over the water is painted
// (valley-eternity-parts.js) on sheets that stand at their own depths, and the same
// pictures, upside down, are what the lake mirrors. Colours are written as they
// should look on the screen (scene-paintings.js).
//
// The lake runs up a beach that is hidden under the marble (scene-shore.js), so the
// marble ends in a raised step the waves stay behind, and its two ends (where that
// beach curves away) are great blocks.

import { WATER_LEVEL } from "../scene-terrain.js";
import { joinGeometries } from "../scene-plants.js";
import { countFor } from "../scene-parts.js";
import { addPicture, makeDay, makeShownMaterial, shownCode, textureFrom } from "../scene-paintings.js";
import { makeNoiseTile } from "../scene-rock-paint.js";
import {
  DRAWING_MIDDLE, MIRROR_LEFT, MIRROR_RIGHT, MIRROR_TALL, POINT_SHARE, makeStones, paintBeam, paintBoulder, paintFarShore, paintFarWalls, paintMarble, paintMirror, paintPlanet, paintRuins, paintSky,
  placeInShot, shoreDepthAt,
} from "./valley-eternity-parts.js";

/* ------------------------------------------------------------------ */
/* Numbers                                                              */
/* ------------------------------------------------------------------ */

// The marble: where the step along its edge starts and ends, how high it is, and
// where the great blocks at both ends start and stop (metres).
const STEP_TOP = 0.16;
const STEP_INNER_Z = -3.05;
const STEP_OUTER_Z = -4.9;
const BLOCK_TOP = 0.5;
const BLOCK_START_X = 7.6;
const BLOCK_END_X = 19;
// Metres of marble one copy of its picture covers.
const MARBLE_TILE = 4;

// The colour of the haze that rain brings.
const HAZE_COLOUR = "#46678f";

/* ------------------------------------------------------------------ */
/* Across the lake                                                      */
/* ------------------------------------------------------------------ */

// Stands the picture of the far shore up along the water's edge, so that it comes
// nearer toward the right and turns as it should from every place you fish at.
function addFarShore(THREE, context, picture, order, material) {
  const geometry = new THREE.PlaneGeometry(1, 1, 80, 1);
  const position = geometry.getAttribute("position");
  for (let index = 0; index < position.count; index += 1) {
    const across = picture.left + (position.getX(index) + 0.5) * (picture.right - picture.left);
    const down = picture.top + (0.5 - position.getY(index)) * (picture.bottom - picture.top);
    const place = placeInShot(across, down, shoreDepthAt(across));
    position.setXYZ(index, place[0], place[1], place[2]);
  }
  geometry.computeBoundingSphere();
  const sheet = new THREE.Mesh(geometry, material);
  sheet.renderOrder = order;
  context.group.add(sheet);
}

// The sky, the cliffs and the ruins, furthest first, and what the lake mirrors of
// them. Lightning (scene-weather.js, drawn at 1) strikes in front of the sky and
// the planet and behind the rest; the line, the drops and the rain (3 and over) are in
// front of it all. Returns the mirror's uniforms.
function addFarPictures(THREE, context, day) {
  const { settings, random, quality } = context;
  const tile = makeNoiseTile(random);
  const stones = makeStones(random);
  const share = countFor(quality, 1, 0.72, 0.42);
  const rows = [
    { picture: paintSky(random, countFor(quality, 4, 5, 8)), depth: 330, haze: 0.9, isSolid: true },
    { picture: paintPlanet(countFor(quality, 1.6, 1.2, 0.8)), depth: 320, haze: 0.75 },
    { picture: paintFarWalls(tile, stones, share), depth: 120, haze: 0.5 },
    { picture: paintRuins(random, countFor(quality, 2, 1.5, 0.9)), depth: 58, haze: 0.26 },
    { picture: paintBoulder(random, tile, stones, share), depth: 34, haze: 0.16 },
    { picture: paintFarShore(random, tile, stones, share), depth: 48, haze: 0.18, isShore: true },
    { picture: paintBeam(random, countFor(quality, 2, 1.5, 1)), depth: 40, haze: 0.1 },
  ];
  const orders = [-19, -18, 1.1, 1.15, 1.2, 1.25, 1.3];
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const map = textureFrom(THREE, row.picture.canvas, false, countFor(quality, 4, 2, 1));
    const material = makeShownMaterial(THREE, settings, day, row.haze, { map, transparent: row.isSolid !== true, depthWrite: row.isSolid === true });
    if (row.isShore === true) {
      addFarShore(THREE, context, row.picture, orders[index], material);
      continue;
    }
    addPicture(THREE, context, placeInShot, row.picture, () => {
      return row.depth;
    }, orders[index], material);
  }
  return addMirror(THREE, context, day, paintMirror(rows, countFor(quality, 2048, 1536, 1024)));
}

// Lays what the lake mirrors over it: a sheet that looks up, for each point, what a
// mirror there would show of the painted pictures, bent by small slanted
// ripples. More of the blue water shows through it the nearer it is. Returns its uniforms.
function addMirror(THREE, context, day, canvas) {
  const { group, settings, quality } = context;
  const geometry = new THREE.PlaneGeometry(1, 1, 16, 24);
  const position = geometry.getAttribute("position");
  for (let index = 0; index < position.count; index += 1) {
    const along = position.getY(index) + 0.5;
    const away = 4.4 + 70 * along * along * along;
    position.setXYZ(index, position.getX(index) * 2 * (away * 2.6 + 9), WATER_LEVEL + 0.03, 0.2 - away);
  }
  geometry.computeBoundingSphere();
  const picture = textureFrom(THREE, canvas, false, countFor(quality, 4, 2, 1));
  const uniforms = Object.assign({ picture: { value: picture }, time: { value: 0 }, rough: { value: 0 } }, day);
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
      "float mirrorHash(vec2 point) {",
      "  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);",
      "}",
      "float mirrorNoise(vec2 point) {",
      "  vec2 cell = floor(point);",
      "  vec2 blend = fract(point);",
      "  blend = blend * blend * (3.0 - 2.0 * blend);",
      "  return mix(mix(mirrorHash(cell), mirrorHash(cell + vec2(1.0, 0.0)), blend.x), mix(mirrorHash(cell + vec2(0.0, 1.0)), mirrorHash(cell + vec2(1.0, 1.0)), blend.x), blend.y);",
      "}",
      "void main() {",
      "  float away = max(cameraPosition.z - surfacePoint.z, 0.5);",
      "  float across = (surfacePoint.x - cameraPosition.x) / away;",
      "  float under = (cameraPosition.y - surfacePoint.y) / away;",
      "  // Small, tight, slanted ripples, and slow broad ones under them.",
      "  vec2 slant = vec2(surfacePoint.x * 1.2 + surfacePoint.z * 0.7, surfacePoint.z * 2.6 - surfacePoint.x * 0.5);",
      "  float tight = mirrorNoise(slant * 2.3 + vec2(time * 0.35, time * 0.5)) - 0.5;",
      "  float broad = mirrorNoise(slant * 0.45 + vec2(-time * 0.09, time * 0.13)) - 0.5;",
      "  float reach = (0.35 + 1.5 * rough) * smoothstep(0.02, 0.16, under);",
      "  across += (tight * 0.03 + broad * 0.022) * reach;",
      "  float down = under + (tight * 0.05 + broad * 0.05) * reach;",
      "  // The pictures were painted from x 0: nearer things move further from elsewhere.",
      "  float painted = (across + cameraPosition.x / 58.0) / " + POINT_SHARE + " + " + DRAWING_MIDDLE.toFixed(1) + ";",
      "  vec2 spot = vec2((painted - " + MIRROR_LEFT.toFixed(1) + ") / " + (MIRROR_RIGHT - MIRROR_LEFT).toFixed(1) + ", 1.0 - down / " + (POINT_SHARE * MIRROR_TALL).toFixed(5) + ");",
      "  vec3 seen = texture2D(picture, spot, 0.4 + under * 3.0 + rough).rgb;",
      "  // It comes out a deeper blue than what it mirrors.",
      "  seen = seen * vec3(0.44, 0.65, 0.84) + vec3(0.0, 0.015, 0.04);",
      "  // Close to, the backs of the ripples catch a little light.",
      "  seen += vec3(0.05, 0.09, 0.11) * smoothstep(0.1, 0.4, tight) * smoothstep(0.06, 0.2, under);",
      "  float cover = mix(0.96, 0.3, smoothstep(0.045, 0.25, under)) * (1.0 - 0.45 * rough);",
      "  cover *= 1.0 - 0.45 * smoothstep(0.1, 0.42, tight + broad * 0.4) * smoothstep(0.06, 0.2, under);",
      "  gl_FragColor = vec4(showInWeather(seen, 0.3), cover * smoothstep(4.5, 5.6, away));",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
    transparent: true,
    depthWrite: false,
  });
  // The scene's own clean-up only finds a material's `map`.
  material.addEventListener("dispose", () => {
    picture.dispose();
  });
  const mirror = new THREE.Mesh(geometry, material);
  mirror.renderOrder = 0.9;
  group.add(mirror);
  return uniforms;
}

/* ------------------------------------------------------------------ */
/* Underfoot                                                            */
/* ------------------------------------------------------------------ */

// A flat piece of marble through four corners given anticlockwise from the near
// left, with `lights` ([red, green, blue]) at its near and its far edge.
function marblePiece(THREE, corners, lights) {
  const positions = [];
  const places = [];
  const colours = [];
  for (let index = 0; index < 4; index += 1) {
    const corner = corners[index];
    positions.push(corner[0], corner[1], corner[2]);
    places.push((corner[0] + corner[1] * 0.3) / MARBLE_TILE, (corner[1] - corner[2]) / MARBLE_TILE);
    colours.push(...lights[Math.floor(index / 2)]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places), 2));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.computeVertexNormals();
  return geometry;
}

// The slab: a level floor, a low step along the water and a great square block at
// each end, all with straight cut edges.
function addMarble(THREE, context, day) {
  const { group, settings, random, quality } = context;
  const lit = [0.93, 0.98, 1];
  const dim = [0.74, 0.86, 0.95];
  const shade = [0.42, 0.6, 0.8];
  const deep = [0.26, 0.44, 0.68];
  const start = BLOCK_START_X;
  const edge = 0.025;
  const pieces = [
    marblePiece(THREE, [[-start, 0, 1.4], [start, 0, 1.4], [start, 0, STEP_INNER_Z], [-start, 0, STEP_INNER_Z]], [dim, dim]),
    marblePiece(THREE, [[-start, 0, STEP_INNER_Z], [start, 0, STEP_INNER_Z], [start, STEP_TOP - edge, STEP_INNER_Z], [-start, STEP_TOP - edge, STEP_INNER_Z]], [deep, shade]),
    // The step's worn, bright corner.
    marblePiece(THREE, [[-start, STEP_TOP - edge, STEP_INNER_Z], [start, STEP_TOP - edge, STEP_INNER_Z], [start, STEP_TOP, STEP_INNER_Z - edge], [-start, STEP_TOP, STEP_INNER_Z - edge]], [lit, lit]),
    marblePiece(THREE, [[-start, STEP_TOP, STEP_INNER_Z - edge], [start, STEP_TOP, STEP_INNER_Z - edge], [start, STEP_TOP, STEP_OUTER_Z], [-start, STEP_TOP, STEP_OUTER_Z]], [lit, lit]),
    marblePiece(THREE, [[-start, -0.9, STEP_OUTER_Z], [start, -0.9, STEP_OUTER_Z], [start, STEP_TOP, STEP_OUTER_Z], [-start, STEP_TOP, STEP_OUTER_Z]], [deep, shade]),
  ];
  for (const side of [-1, 1]) {
    const near = side * start;
    const left = Math.min(near, side * BLOCK_END_X);
    const right = Math.max(near, side * BLOCK_END_X);
    pieces.push(marblePiece(THREE, [[left, BLOCK_TOP, 1.4], [right, BLOCK_TOP, 1.4], [right, BLOCK_TOP, STEP_OUTER_Z], [left, BLOCK_TOP, STEP_OUTER_Z]], [dim, lit]));
    pieces.push(marblePiece(THREE, [[near, -0.9, 1.4], [near, -0.9, STEP_OUTER_Z], [near, BLOCK_TOP, STEP_OUTER_Z], [near, BLOCK_TOP, 1.4]], [deep, shade]));
  }
  // Thin dark joints between the slabs, at different places on the floor and the step.
  const joints = [[-4.1, 0, -0.6, STEP_INNER_Z], [0.9, 0, -0.6, STEP_INNER_Z], [5.2, 0, -0.6, STEP_INNER_Z], [-2.2, STEP_TOP, STEP_INNER_Z - edge, STEP_OUTER_Z], [2.7, STEP_TOP, STEP_INNER_Z - edge, STEP_OUTER_Z], [6.6, STEP_TOP, STEP_INNER_Z - edge, STEP_OUTER_Z], [-6.4, STEP_TOP, STEP_INNER_Z - edge, STEP_OUTER_Z]];
  for (const joint of joints) {
    const [across, high, near, far] = joint;
    pieces.push(marblePiece(THREE, [[across - 0.007, high + 0.003, near], [across + 0.007, high + 0.003, near], [across + 0.007, high + 0.003, far], [across - 0.007, high + 0.003, far]], [shade, shade]));
  }
  const map = textureFrom(THREE, paintMarble(random, makeNoiseTile(random), countFor(quality, 1024, 1024, 512)), true, countFor(quality, 8, 4, 2));
  const material = makeShownMaterial(THREE, settings, day, 0, { map, vertexColors: true, side: THREE.DoubleSide });
  const marble = new THREE.Mesh(joinGeometries(THREE, pieces), material);
  marble.name = "marble";
  group.add(marble);
}

/* ------------------------------------------------------------------ */
/* The builder                                                          */
/* ------------------------------------------------------------------ */

// Builds Valley (see scene-parts.js for `context`).
export function build(THREE, context) {
  const { extras } = context;
  const day = makeDay(THREE, HAZE_COLOUR);
  const mirror = addFarPictures(THREE, context, day);
  addMarble(THREE, context, day);

  // A landed fish lies on the step.
  extras.bankHeightAt = function bankHeightAt(x, z) {
    if (z < STEP_INNER_Z) {
      return STEP_TOP;
    }
    return 0;
  };
  // The far shore comes in toward you on the right.
  extras.isDryAt = function isDryAt(x, z) {
    const away = 0.2 - z;
    const across = DRAWING_MIDDLE + x / (POINT_SHARE * away);
    return across > 790 && away > shoreDepthAt(across) - 1.5;
  };
  extras.animate = function animate(clock) {
    mirror.time.value = clock;
  };
  extras.setWeather = function setWeather(weather) {
    day.dayLight.value = 1 - 0.3 * weather.cloudiness;
    day.dayHaze.value = 0.6 * weather.cloudiness + 0.1 * weather.storminess;
    day.dayFlash.value = weather.lightningGlow;
    day.hazeColour.value.set(HAZE_COLOUR).multiplyScalar(1 - 0.4 * weather.storminess);
    mirror.rough.value = Math.max(weather.storminess, weather.wetness * 0.45);
  };
}
