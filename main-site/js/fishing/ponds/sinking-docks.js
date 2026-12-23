// Fishing: the scenery of the Sinking Docks, on Titan.
//
// You stand on the mesh deck at the edge of the Stormvogel, over the methane
// sea. The rig's own white tower fills the right side; the sinking deck of the
// Kemphaan points out over the swell, with the Poelruiter and an orange town on
// red legs behind it, and the glass dome of the Arcology crosses the sky.
//
// The deck, the tower and the sea are solid shapes. What is further off is
// painted (sinking-docks-parts.js) on sheets that stand at their own depths.
// Colours are written as they should look on the screen: undoTone() works out
// what to draw so the tone mapping gives them back.
//
// The sea runs up a beach that is hidden under the deck (scene-shore.js), so
// the deck ends in a raised walk the breaking waves stay behind, and its two
// ends (where that beach curves away) are raised platforms.

import { WATER_LEVEL } from "../scene-terrain.js";
import { joinGeometries } from "../scene-plants.js";
import { countFor } from "../scene-parts.js";
import {
  paintArcology, paintCargo, paintHullWall, paintKemphaan, paintNetting, paintOrangeRig, paintPoelruiter, paintSteel, paintTowerWall, paintUpperWorks, placeInShot,
} from "./sinking-docks-parts.js";
import { sinkingDocksLook } from "./sinking-docks-look.js";

/* ------------------------------------------------------------------ */
/* Numbers                                                              */
/* ------------------------------------------------------------------ */

// The deck: where the raised walk along its edge starts and ends, how high it
// is, and where the raised platforms at both ends start and stop (metres).
const WALK_TOP = 0.16;
const WALK_INNER_Z = -3.05;
const WALK_OUTER_Z = -4.9;
const PLATFORM_TOP = 0.5;
const PLATFORM_START_X = 7.6;
const PLATFORM_END_X = 19;

// The white tower: its left side, how round its corner is, its flat front and
// how far that runs (metres).
const TOWER_DEPTH = 16;
const TOWER_LEFT = placeInShot(1515, 600, TOWER_DEPTH)[0];
const TOWER_FRONT_Z = placeInShot(1515, 600, TOWER_DEPTH)[2];
const TOWER_CORNER = 2.3;
const TOWER_SIDE = 5;
// The corner turns this far short of a right angle (radians), so the side wall
// leans away to the right and stays out of the player's view.
const TOWER_LEAN = 0.54;
const TOWER_FRONT = 11.5;

/* ------------------------------------------------------------------ */
/* Colours that come out as painted                                     */
/* ------------------------------------------------------------------ */

// Undoes the tone mapping (as pondColourFor does in scene-post.js), lays the
// weather's haze over a colour, and dims it with the day.
const SHOWN_CODE = [
  "uniform float dayLight;",
  "uniform float dayHaze;",
  "uniform float dayFlash;",
  "uniform vec3 hazeColour;",
  "vec3 undoTone(vec3 shown) {",
  "  vec3 level = clamp(mat3(0.64304, 0.05927, 0.00596, 0.31119, 0.93144, 0.06393, 0.04578, 0.00929, 0.93012) * shown, 0.0, 0.97);",
  "  vec3 square = 1.0 - 0.983729 * level;",
  "  vec3 single = 0.0245786 - 0.432951 * level;",
  "  vec3 rest = 0.000090537 + 0.238081 * level;",
  "  vec3 fitted = (sqrt(single * single + 4.0 * square * rest) - single) / (2.0 * square);",
  "  return max(mat3(1.76474, -0.14703, -0.03634, -0.67578, 1.16025, -0.16244, -0.08896, -0.01322, 1.19877) * fitted, 0.0) * EXPOSURE_SHARE;",
  "}",
  "vec3 showInWeather(vec3 shown, float share) {",
  "  return undoTone(mix(shown * dayLight, hazeColour, clamp(dayHaze * share, 0.0, 1.0)) * (1.0 + dayFlash * 0.7) + dayFlash * 0.03);",
  "}",
  "",
].join("\n");

// The colour of the haze that rain brings.
const HAZE_COLOUR = "#55695c";

// The weather as the shaders here see it.
function makeDay(THREE) {
  return { dayLight: { value: 1 }, dayHaze: { value: 0 }, dayFlash: { value: 0 }, hazeColour: { value: new THREE.Color(HAZE_COLOUR) } };
}

// Turns a canvas into a colour texture; tiling ones repeat.
function textureFrom(THREE, canvas, isTiling, anisotropy) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  if (isTiling) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  return texture;
}

// How much of a far picture's cover is only the veil under it (finishPicture in
// sinking-docks-parts.js lays it), to be taken away again.
const VEIL = "0.09";

// A material that shows its painted colours just as they are, under the
// weather. `hazeShare` is how much of the weather's haze lies in front of it.
// See-through ones are far pictures, which have a veil under them.
function makeShownMaterial(THREE, settings, day, hazeShare, options) {
  const material = new THREE.MeshBasicMaterial(Object.assign({ fog: false }, options));
  material.onBeforeCompile = function showAsPainted(shader) {
    Object.assign(shader.uniforms, day);
    shader.fragmentShader = SHOWN_CODE.replace("EXPOSURE_SHARE", (0.6 / settings.exposure).toFixed(5)) + shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      "#include <opaque_fragment>\ngl_FragColor.rgb = showInWeather(gl_FragColor.rgb, " + hazeShare.toFixed(3) + ");",
    );
    if (material.transparent) {
      shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.a = clamp((diffuseColor.a - " + VEIL + ") / (1.0 - " + VEIL + "), 0.0, 1.0);");
    }
  };
  material.customProgramCacheKey = function cacheKey() {
    return "shown-as-painted-" + hazeShare.toFixed(3) + "-" + settings.exposure + "-" + material.transparent;
  };
  return material;
}

/* ------------------------------------------------------------------ */
/* The far pictures                                                     */
/* ------------------------------------------------------------------ */

// Stands a painted picture in the scene. `depthAt(down)` is how far out
// (metres) each line of the drawing is, so a deck can lie back into the scene.
function addPicture(THREE, context, picture, depthAt, order, material) {
  const geometry = new THREE.PlaneGeometry(1, 1, 24, 24);
  const position = geometry.getAttribute("position");
  for (let index = 0; index < position.count; index += 1) {
    const across = picture.left + (position.getX(index) + 0.5) * (picture.right - picture.left);
    const down = picture.top + (0.5 - position.getY(index)) * (picture.bottom - picture.top);
    const place = placeInShot(across, down, depthAt(down));
    position.setXYZ(index, place[0], place[1], place[2]);
  }
  geometry.computeBoundingSphere();
  const sheet = new THREE.Mesh(geometry, material);
  sheet.renderOrder = order;
  context.group.add(sheet);
}

// The dome, the rigs and the works behind the tower, furthest first. Lightning
// (scene-weather.js, drawn at 1) strikes behind all but the dome; the line, the
// drops and the rain (3 and over) are in front.
function addFarPictures(THREE, context, day) {
  const { settings, random, quality } = context;
  const share = countFor(quality, 1.25, 1, 0.62);
  const rows = [
    { picture: paintArcology(random, countFor(quality, 0.62, 0.5, 0.34), countFor(quality, 3, 4, 6)), haze: 1, depthAt() { return 340; } },
    { picture: paintOrangeRig(random, share), haze: 0.85, depthAt() { return 135; } },
    { picture: paintPoelruiter(random, share), haze: 0.7, depthAt() { return 105; } },
    {
      picture: paintKemphaan(random, share),
      haze: 0.42,
      depthAt(down) {
        return 74 - 22 * Math.min(1, Math.max(0, (down - 600) / 160));
      },
    },
    { picture: paintUpperWorks(random, share * 0.8), haze: 0.2, depthAt() { return 25; } },
  ];
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const map = textureFrom(THREE, row.picture.canvas, false, countFor(quality, 4, 2, 1));
    const material = makeShownMaterial(THREE, settings, day, row.haze, { map, transparent: true, depthWrite: false });
    let order = 1.1 + index * 0.05;
    if (index === 0) {
      order = -20;
    }
    addPicture(THREE, context, row.picture, row.depthAt, order, material);
  }
}

/* ------------------------------------------------------------------ */
/* Solid steel                                                          */
/* ------------------------------------------------------------------ */

// Gives a geometry one colour, lighter where it faces the light from high
// behind the player's left.
function shadeByLight(THREE, geometry, hex) {
  const colour = new THREE.Color(hex);
  const normal = geometry.getAttribute("normal");
  const colours = new Float32Array(normal.count * 3);
  for (let index = 0; index < normal.count; index += 1) {
    const facing = normal.getX(index) * -0.35 + normal.getY(index) * 0.78 + normal.getZ(index) * 0.52;
    const light = 0.16 + 0.5 * Math.max(0, facing) + 0.62 * Math.pow(Math.max(0, facing), 7);
    colours[index * 3] = colour.r * light;
    colours[index * 3 + 1] = colour.g * light;
    colours[index * 3 + 2] = colour.b * light;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  return geometry;
}

// A box between two corners, in one colour.
function makeBox(THREE, from, to, hex) {
  const geometry = new THREE.BoxGeometry(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  geometry.translate((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
  return shadeByLight(THREE, geometry, hex);
}

// Makes a shaded part `times` as bright, for steel out in the open light.
function brighten(geometry, times) {
  const colours = geometry.getAttribute("color");
  for (let index = 0; index < colours.array.length; index += 1) {
    colours.array[index] *= times;
  }
  return geometry;
}

// A round bar through `points`.
function makeBar(THREE, points, radius, segments, sides, hex) {
  const places = [];
  for (const point of points) {
    places.push(new THREE.Vector3(point[0], point[1], point[2]));
  }
  const geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(places), segments, radius, sides, false);
  return shadeByLight(THREE, geometry, hex);
}

// Lays a texture over joined steel by where each point stands, a metre and a
// half to a tile, so nothing is stretched along the long pipes.
function layByPlace(THREE, geometry) {
  const position = geometry.getAttribute("position");
  const places = new Float32Array(position.count * 2);
  for (let index = 0; index < position.count; index += 1) {
    places[index * 2] = (position.getX(index) + position.getZ(index) * 0.35) / 1.5;
    places[index * 2 + 1] = (position.getY(index) * 1.6 + position.getZ(index) * 0.94) / 1.5;
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(places, 2));
  return geometry;
}

// A flat sheet of netting (metres to a side of its tile: 4) through four
// corners given anticlockwise from the near left, `light` bright.
function makeNet(THREE, corners, light) {
  const geometry = new THREE.BufferGeometry();
  const positions = [];
  const places = [];
  const colours = [];
  for (const corner of corners) {
    positions.push(corner[0], corner[1], corner[2]);
    places.push(corner[0] / 4, (corner[1] - corner[2]) / 4);
    colours.push(light, light, light);
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places), 2));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.computeVertexNormals();
  return geometry;
}

// The deck under the player: netting on steel frames, a raised walk along the
// edge between two thick pipes, and folding frames that hold three slack black
// cables out over the water. Its ends are higher platforms with cargo on them.
function addDeck(THREE, context, day) {
  const { group, settings, random, quality } = context;
  const nets = [
    makeNet(THREE, [[-PLATFORM_START_X, 0, 1.4], [PLATFORM_START_X, 0, 1.4], [PLATFORM_START_X, 0, WALK_INNER_Z], [-PLATFORM_START_X, 0, WALK_INNER_Z]], 0.72),
    makeNet(THREE, [[-PLATFORM_START_X, WALK_TOP, WALK_INNER_Z], [PLATFORM_START_X, WALK_TOP, WALK_INNER_Z], [PLATFORM_START_X, WALK_TOP, WALK_OUTER_Z], [-PLATFORM_START_X, WALK_TOP, WALK_OUTER_Z]], 0.95),
  ];
  const steel = [];
  // The face of the walk toward the player, and its hull over the water.
  steel.push(makeBox(THREE, [-PLATFORM_START_X, -0.02, WALK_INNER_Z - 0.03], [PLATFORM_START_X, WALK_TOP - 0.005, WALK_INNER_Z], "#4a4228"));
  steel.push(makeBox(THREE, [-PLATFORM_END_X, -1.4, WALK_OUTER_Z], [PLATFORM_END_X, WALK_TOP - 0.01, WALK_OUTER_Z + 0.05], "#33301d"));
  // The two long pipes, in lengths joined by collars.
  steel.push(makeBar(THREE, [[-PLATFORM_START_X, WALK_TOP + 0.03, WALK_INNER_Z], [0, WALK_TOP + 0.035, WALK_INNER_Z], [PLATFORM_START_X, WALK_TOP + 0.03, WALK_INNER_Z]], 0.075, 6, 12, "#77704a"));
  steel.push(makeBar(THREE, [[-PLATFORM_START_X, WALK_TOP + 0.05, WALK_OUTER_Z + 0.1], [0, WALK_TOP + 0.06, WALK_OUTER_Z + 0.1], [PLATFORM_START_X, WALK_TOP + 0.05, WALK_OUTER_Z + 0.1]], 0.12, 6, 14, "#6f6945"));
  for (let across = -6.6; across < PLATFORM_START_X; across += 2.2) {
    steel.push(makeBar(THREE, [[across, WALK_TOP + 0.055, WALK_OUTER_Z + 0.1], [across + 0.16, WALK_TOP + 0.055, WALK_OUTER_Z + 0.1]], 0.15, 1, 14, "#857d55"));
    steel.push(makeBar(THREE, [[across + 0.9, WALK_TOP + 0.03, WALK_INNER_Z], [across + 1.0, WALK_TOP + 0.03, WALK_INNER_Z]], 0.096, 1, 12, "#857d55"));
  }
  // Frames across the deck, and the arms that hold the cables.
  const arms = [];
  for (let across = -8.2; across < 9; across += 2.75) {
    arms.push(across);
    if (Math.abs(across) < PLATFORM_START_X) {
      steel.push(makeBox(THREE, [across - 0.07, 0.0, WALK_INNER_Z], [across + 0.07, 0.025, 1.4], "#7a7148"));
      steel.push(makeBox(THREE, [across - 0.06, WALK_TOP, WALK_OUTER_Z], [across + 0.06, WALK_TOP + 0.025, WALK_INNER_Z], "#857b50"));
    }
    for (const side of [-0.09, 0.09]) {
      steel.push(makeBar(THREE, [[across + side, WALK_TOP + 0.02, WALK_OUTER_Z + 0.2], [across + side * 0.8, WALK_TOP + 0.03, -5.7], [across + side * 0.5, WALK_TOP + 0.05, -6.5]], 0.034, 4, 6, "#8a8052"));
    }
    for (const out of [-5.35, -5.9, -6.42]) {
      steel.push(makeBar(THREE, [[across - 0.13, WALK_TOP + 0.06, out], [across + 0.13, WALK_TOP + 0.06, out]], 0.045, 1, 7, "#4e4a30"));
    }
  }
  const segments = countFor(quality, 12, 8, 6);
  for (let index = 0; index + 1 < arms.length; index += 1) {
    for (const out of [-5.35, -5.9, -6.42]) {
      const from = arms[index];
      const to = arms[index + 1];
      const sag = 0.1 + random() * 0.09;
      const points = [];
      for (let step = 0; step <= 6; step += 1) {
        const along = step / 6;
        points.push([from + (to - from) * along, WALK_TOP + 0.07 - sag * 4 * along * (1 - along), out + 0.05 * Math.sin(along * Math.PI)]);
      }
      steel.push(makeBar(THREE, points, 0.022, segments, 5, "#0d0e09"));
    }
  }
  // A scrap of yellow netting left hanging over the inner pipe.
  for (let strand = 0; strand < 6; strand += 1) {
    const points = [];
    for (let step = 0; step <= 12; step += 1) {
      const along = step / 12;
      points.push([2.5 + along * 2.9, WALK_TOP + 0.09 + 0.05 * Math.sin(along * 17 + strand * 1.05), WALK_INNER_Z - 0.07 + 0.13 * Math.sin(along * 25 + strand * 2.1)]);
    }
    steel.push(makeBar(THREE, points, 0.011, countFor(quality, 40, 30, 20), 4, "#b9ab3c"));
  }
  // The raised platforms at the ends.
  for (const side of [-1, 1]) {
    const near = side * PLATFORM_START_X;
    const far = side * PLATFORM_END_X;
    const left = Math.min(near, far);
    const right = Math.max(near, far);
    nets.push(makeNet(THREE, [[left, PLATFORM_TOP, 1.4], [right, PLATFORM_TOP, 1.4], [right, PLATFORM_TOP, WALK_OUTER_Z], [left, PLATFORM_TOP, WALK_OUTER_Z]], 1));
    steel.push(makeBox(THREE, [left, -1.2, WALK_OUTER_Z - 0.02], [right, PLATFORM_TOP - 0.01, 1.4], "#3c3722"));
    steel.push(makeBar(THREE, [[near, PLATFORM_TOP + 0.02, 1.4], [near, PLATFORM_TOP + 0.02, WALK_OUTER_Z]], 0.07, 1, 10, "#857b50"));
    steel.push(makeBar(THREE, [[near, PLATFORM_TOP + 0.03, WALK_OUTER_Z], [far, PLATFORM_TOP + 0.03, WALK_OUTER_Z]], 0.1, 1, 10, "#77704a"));
  }
  const anisotropy = countFor(quality, 8, 4, 2);
  const netMap = textureFrom(THREE, paintNetting(random, countFor(quality, 1024, 1024, 512)), true, anisotropy);
  group.add(new THREE.Mesh(joinGeometries(THREE, nets), makeShownMaterial(THREE, settings, day, 0, { map: netMap, vertexColors: true })));

  // Two scratched cargo boxes on the platforms.
  for (const box of [[-10.6, -3.4, 1.9, "S24", 0.25], [11.2, -3.2, 1.7, "K-03", -0.3]]) {
    const geometry = new THREE.BoxGeometry(box[2] * 1.3, box[2], box[2]);
    shadeByLight(THREE, geometry, "#ffffff");
    geometry.rotateY(box[4]);
    geometry.translate(box[0], PLATFORM_TOP + box[2] / 2, box[1]);
    const map = textureFrom(THREE, paintCargo(random, countFor(quality, 512, 256, 128), box[3]), false, 2);
    group.add(new THREE.Mesh(geometry, makeShownMaterial(THREE, settings, day, 0, { map, vertexColors: true })));
  }
  return steel;
}

// The white tower: one wall bent round its corner, with the truss roof over it
// and a ledge and red hull under it.
function addTower(THREE, context, day, steel) {
  const { group, settings, random, quality } = context;
  // How high a line of the drawing is on the tower's front.
  function heightOf(down) {
    return placeInShot(1700, down, TOWER_DEPTH)[1];
  }
  const foot = heightOf(893);
  const tall = heightOf(90) - foot;
  const roundLength = TOWER_CORNER * (Math.PI / 2 - TOWER_LEAN);
  // The wall's outline from above: [x, z, metres along, light].
  const outline = [];
  const cornerX = TOWER_LEFT + TOWER_CORNER * Math.cos(TOWER_LEAN);
  const cornerZ = TOWER_FRONT_Z - TOWER_CORNER;
  outline.push([TOWER_LEFT + TOWER_SIDE * Math.sin(TOWER_LEAN), cornerZ + TOWER_CORNER * Math.sin(TOWER_LEAN) - TOWER_SIDE * Math.cos(TOWER_LEAN), 0, 0.7]);
  for (let step = 0; step <= 10; step += 1) {
    const turn = TOWER_LEAN + (step / 10) * (Math.PI / 2 - TOWER_LEAN);
    outline.push([cornerX - TOWER_CORNER * Math.cos(turn), cornerZ + TOWER_CORNER * Math.sin(turn), TOWER_SIDE + (step / 10) * roundLength, 0.8 + 0.22 * Math.sin((step / 10) * 2.3)]);
  }
  const frontEnd = cornerX + TOWER_FRONT;
  outline.push([frontEnd, TOWER_FRONT_Z, TOWER_SIDE + roundLength + TOWER_FRONT, 0.95]);
  for (let step = 1; step <= 6; step += 1) {
    const turn = (step / 6) * (Math.PI / 2);
    outline.push([frontEnd + 1.3 * Math.sin(turn), TOWER_FRONT_Z - 1.3 * (1 - Math.cos(turn)), TOWER_SIDE + roundLength + TOWER_FRONT + (step / 6) * 2, 0.95 - 0.5 * (step / 6)]);
  }
  const wide = TOWER_SIDE + roundLength + TOWER_FRONT + 2 + 5;
  outline.push([frontEnd + 1.3, TOWER_FRONT_Z - 6.3, wide, 0.42]);
  const positions = [];
  const places = [];
  const colours = [];
  const indices = [];
  for (let index = 0; index < outline.length; index += 1) {
    const point = outline[index];
    for (const up of [0, 1]) {
      positions.push(point[0], foot + tall * up, point[1]);
      places.push(point[2] / wide, up);
      colours.push(point[3], point[3], point[3]);
    }
    if (index > 0) {
      const last = index * 2;
      indices.push(last - 2, last, last + 1, last - 2, last + 1, last - 1);
    }
  }
  const wall = new THREE.BufferGeometry();
  wall.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  wall.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places), 2));
  wall.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  wall.setIndex(indices);
  wall.computeVertexNormals();
  const heights = {
    bands: [[heightOf(280) - foot, heightOf(248) - foot], [heightOf(383) - foot, heightOf(344) - foot]],
    seams: [heightOf(298) - foot, heightOf(490) - foot, heightOf(668) - foot],
    olive: heightOf(813) - foot,
    red: heightOf(866) - foot,
  };
  const map = textureFrom(THREE, paintTowerWall(random, wide, tall, TOWER_SIDE + roundLength, heights, countFor(quality, 2048, 1536, 1024)), false, countFor(quality, 8, 4, 2));
  group.add(new THREE.Mesh(wall, makeShownMaterial(THREE, settings, day, 0.08, { map, vertexColors: true })));

  // The ledge of mesh and frames round its foot, and the truss roof above.
  const ledgeZ = TOWER_FRONT_Z + 1.5;
  steel.push(makeBox(THREE, [TOWER_LEFT - 1.2, foot - 0.16, TOWER_FRONT_Z - 9], [frontEnd + 20, foot - 0.02, ledgeZ], "#5e5738"));
  steel.push(makeBar(THREE, [[TOWER_LEFT - 1.2, foot + 0.04, ledgeZ], [frontEnd + 20, foot + 0.04, ledgeZ]], 0.07, 1, 8, "#8a8052"));
  steel.push(makeBar(THREE, [[TOWER_LEFT - 1.2, foot + 0.04, TOWER_FRONT_Z - 9], [TOWER_LEFT - 1.2, foot + 0.04, ledgeZ]], 0.07, 1, 8, "#8a8052"));
  steel.push(makeBar(THREE, [[TOWER_LEFT - 0.05, foot + 0.05, TOWER_FRONT_Z + 0.12], [frontEnd, foot + 0.05, TOWER_FRONT_Z + 0.12]], 0.06, 1, 8, "#6f6945"));
  const top = foot + tall;
  steel.push(makeBox(THREE, [cornerX - 0.9, top, TOWER_FRONT_Z - 5], [frontEnd + 1, top + 0.16, TOWER_FRONT_Z + 0.05], "#b9b68e"));
  steel.push(makeBox(THREE, [cornerX - 0.6, top + 1.1, TOWER_FRONT_Z - 6], [frontEnd + 3, top + 1.5, TOWER_FRONT_Z + 0.6], "#3a3825"));
  // A ribbed housing on brackets under the roof, with a grating below it.
  const awning = [cornerX + 0.3, heightOf(196), TOWER_FRONT_Z];
  steel.push(brighten(makeBox(THREE, [awning[0], awning[1] + 0.2, awning[2]], [awning[0] + 2.6, awning[1] + 0.95, awning[2] + 0.85], "#b9bd98"), 2));
  steel.push(makeBox(THREE, [awning[0] - 0.05, awning[1], awning[2]], [awning[0] + 2.7, awning[1] + 0.1, awning[2] + 1.1], "#3b2d1a"));
  for (let rib = 0; rib < 5; rib += 1) {
    steel.push(brighten(makeBox(THREE, [awning[0] - 0.02, awning[1] + 0.26 + rib * 0.14, awning[2]], [awning[0] + 2.62, awning[1] + 0.31 + rib * 0.14, awning[2] + 0.89], "#dfe1bd"), 2.4));
  }
  for (let bay = 0; bay < 9; bay += 1) {
    const across = cornerX - 0.6 + bay * 1.3;
    steel.push(makeBar(THREE, [[across, top + 1.15, TOWER_FRONT_Z + 0.5], [across + 0.65, top + 0.1, TOWER_FRONT_Z + 0.2]], 0.045, 1, 5, "#8d855c"));
    steel.push(makeBar(THREE, [[across + 1.3, top + 1.15, TOWER_FRONT_Z + 0.5], [across + 0.65, top + 0.1, TOWER_FRONT_Z + 0.2]], 0.045, 1, 5, "#8d855c"));
  }

  // The hull down to the sea, and a red wing of it beyond the tower.
  const hullWide = 24;
  const hullTall = foot + 0.2 + 1.6;
  const hullMap = textureFrom(THREE, paintHullWall(random, hullWide, hullTall, "STORMVOGEL", countFor(quality, 1536, 1024, 512)), true, 2);
  const front = new THREE.PlaneGeometry(hullWide * 1.5, hullTall);
  front.setAttribute("uv", stretchPlaces(THREE, front, 1.5));
  front.translate(TOWER_LEFT - 1.0 + hullWide * 0.75, foot - 0.12 - hullTall / 2, ledgeZ - 0.2);
  const side = new THREE.PlaneGeometry(8, hullTall);
  side.setAttribute("uv", stretchPlaces(THREE, side, 8 / hullWide));
  side.rotateY(-Math.PI / 2);
  side.translate(TOWER_LEFT - 1.0, foot - 0.12 - hullTall / 2, ledgeZ - 4.2);
  const wing = new THREE.PlaneGeometry(24, 9);
  wing.setAttribute("uv", stretchPlaces(THREE, wing, 0.3));
  wing.translate(frontEnd + 13, foot + 4.4, TOWER_FRONT_Z - 3.2);
  const hulls = [];
  for (const part of [[front, 0.9], [side, 0.5], [wing, 1.35]]) {
    const colour = new Float32Array(part[0].getAttribute("position").count * 3).fill(part[1]);
    part[0].setAttribute("color", new THREE.BufferAttribute(colour, 3));
    hulls.push(part[0]);
  }
  group.add(new THREE.Mesh(joinGeometries(THREE, hulls), makeShownMaterial(THREE, settings, day, 0.08, { map: hullMap, vertexColors: true })));
}

// The uv of a plane with its picture repeated `times` along it.
function stretchPlaces(THREE, geometry, times) {
  const uv = geometry.getAttribute("uv");
  const places = new Float32Array(uv.count * 2);
  for (let index = 0; index < uv.count; index += 1) {
    places[index * 2] = uv.getX(index) * times;
    places[index * 2 + 1] = uv.getY(index);
  }
  return new THREE.BufferAttribute(places, 2);
}

/* ------------------------------------------------------------------ */
/* The sea                                                              */
/* ------------------------------------------------------------------ */

// The great swells further out: hills of dark green water that rise out of the
// flat sea in front of them and hide the feet of the rigs, with a lacy net of
// foam on their backs. Returns its uniforms.
function addSwells(THREE, context, day) {
  const { group, settings, quality } = context;
  const columns = countFor(quality, 110, 72, 44);
  const rows = countFor(quality, 70, 48, 30);
  const geometry = new THREE.PlaneGeometry(1, 1, columns, rows);
  const position = geometry.getAttribute("position");
  for (let index = 0; index < position.count; index += 1) {
    const along = position.getY(index) + 0.5;
    const away = 13 + 92 * Math.pow(along, 1.7);
    position.setXYZ(index, position.getX(index) * 2 * (away * 1.95 + 7), 0, -away);
  }
  geometry.computeBoundingSphere();
  const uniforms = Object.assign({
    time: { value: 0 },
    rough: { value: 0 },
    wetness: { value: 0 },
    deepColour: { value: new THREE.Color("#121c0c") },
    crestColour: { value: new THREE.Color("#33472a") },
    foamColour: { value: new THREE.Color("#8d9c6c") },
    glintColour: { value: new THREE.Color("#4f8f80") },
    mistColour: { value: new THREE.Color("#4b633c") },
  }, day);
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: [
      "uniform float time;",
      "uniform float rough;",
      "varying vec3 seaPoint;",
      "varying vec3 seaNormal;",
      "varying float seaRise;",
      "// One long wave: its way, its length, its height and its speed.",
      "float swellAt(vec2 spot, vec2 way, float size, float speed, float lag) {",
      "  float turn = sin(dot(spot, normalize(way)) * 6.2832 / size + time * speed + lag);",
      "  return turn * 0.5 + 0.5 * turn * abs(turn);",
      "}",
      "float seaHeight(vec2 spot) {",
      "  float away = -spot.y;",
      "  float grown = smoothstep(14.0, 44.0, away);",
      "  float waves = 0.8 * swellAt(spot, vec2(0.45, 1.0), 43.0, 0.42, 0.6) + 0.42 * swellAt(spot, vec2(-0.7, 1.0), 25.0, 0.62, 2.1) + 0.16 * swellAt(spot, vec2(0.2, 1.0), 11.0, 0.95, 4.0);",
      "  return " + WATER_LEVEL.toFixed(2) + " + mix(-0.75, 1.5 + 0.016 * clamp(spot.x, -40.0, 40.0), grown) + waves * mix(0.12, 1.0 + 0.45 * rough, grown);",
      "}",
      "void main() {",
      "  vec3 point = position;",
      "  point.y = seaHeight(point.xz);",
      "  float right = seaHeight(point.xz + vec2(0.6, 0.0));",
      "  float near = seaHeight(point.xz + vec2(0.0, 0.6));",
      "  seaNormal = normalize(vec3(point.y - right, 0.6, point.y - near));",
      "  seaPoint = point;",
      "  seaRise = point.y;",
      "  gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.0);",
      "}",
    ].join("\n"),
    fragmentShader: SHOWN_CODE.replace("EXPOSURE_SHARE", (0.6 / settings.exposure).toFixed(5)) + [
      "uniform float time;",
      "uniform float rough;",
      "uniform float wetness;",
      "uniform vec3 deepColour;",
      "uniform vec3 crestColour;",
      "uniform vec3 foamColour;",
      "uniform vec3 glintColour;",
      "uniform vec3 mistColour;",
      "varying vec3 seaPoint;",
      "varying vec3 seaNormal;",
      "varying float seaRise;",
      "float seaHash(vec2 point) {",
      "  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);",
      "}",
      "float seaNoise(vec2 point) {",
      "  vec2 cell = floor(point);",
      "  vec2 blend = fract(point);",
      "  blend = blend * blend * (3.0 - 2.0 * blend);",
      "  return mix(mix(seaHash(cell), seaHash(cell + vec2(1.0, 0.0)), blend.x), mix(seaHash(cell + vec2(0.0, 1.0)), seaHash(cell + vec2(1.0, 1.0)), blend.x), blend.y);",
      "}",
      "// Thin bright lines where the noise crosses its middle: a net of foam.",
      "float seaLace(vec2 point) {",
      "  float bent = seaNoise(point * 0.6 + 7.0);",
      "  float broad = 1.0 - abs(seaNoise(point + bent * 1.7) * 2.0 - 1.0);",
      "  float fine = 1.0 - abs(seaNoise(point * 2.7 - bent * 2.1 + 19.0) * 2.0 - 1.0);",
      "  return pow(broad, 7.0) * 0.8 + pow(fine, 8.0) * 0.6;",
      "}",
      "void main() {",
      "  float away = length(seaPoint.xz);",
      "  vec3 normal = normalize(seaNormal);",
      "  vec2 drift = seaPoint.xz * vec2(0.42, 0.3) + vec2(time * 0.05, time * 0.11);",
      "  float ripple = seaNoise(drift * vec2(2.4, 5.0)) - 0.5;",
      "  float small = seaNoise(drift * vec2(6.0, 13.0) + 5.0) - 0.5;",
      "  // The side toward the player is nearly black; the backs and tops pale.",
      "  float light = clamp(0.38 - normal.z * 1.9 + (seaRise - 1.0) * 0.16 + ripple * 0.5 + small * 0.35, 0.0, 1.0);",
      "  vec3 colour = mix(deepColour, crestColour, light);",
      "  float patches = smoothstep(0.38, 0.68, seaNoise(seaPoint.xz * vec2(0.055, 0.09) + vec2(3.0, time * 0.015)));",
      "  float torn = smoothstep(0.32, 0.75, seaNoise(drift * vec2(5.0, 9.0) + 31.0));",
      "  float lace = seaLace(drift * 1.9) * torn * patches * (0.45 + 0.55 * light) * (1.0 + 0.7 * rough);",
      "  colour = mix(colour, foamColour, clamp(lace * 0.62, 0.0, 0.6) * (1.0 - smoothstep(30.0, 105.0, away)));",
      "  float spark = smoothstep(0.8, 0.97, seaNoise(drift * vec2(9.0, 17.0) - time * 0.35)) * patches;",
      "  colour += glintColour * spark * 0.35 * light;",
      "  colour = mix(colour, vec3(dot(colour, vec3(0.3, 0.5, 0.2))) * vec3(0.85, 1.05, 0.98), wetness * 0.35);",
      "  float mist = smoothstep(26.0, 100.0, away);",
      "  colour = mix(colour, mistColour, mist * 0.94);",
      "  gl_FragColor = vec4(showInWeather(colour, 0.12 + 0.88 * mist), 1.0);",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
  });
  const sea = new THREE.Mesh(geometry, material);
  sea.frustumCulled = false;
  group.add(sea);
  return uniforms;
}

// Red lamps that come on for a moment, on the dish, the masts and the roof.
// Returns their uniforms.
function addBeacons(THREE, context) {
  const places = [[468, 242, 134], [1155, 236, 104], [1332, 183, 104], [1500, 384, 74], [1396, 20, 24.8], [1760, -30, 24.8]];
  const positions = [];
  const lags = [];
  for (let index = 0; index < places.length; index += 1) {
    positions.push(...placeInShot(places[index][0], places[index][1], places[index][2]));
    lags.push(index * 1.7);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("lag", new THREE.BufferAttribute(new Float32Array(lags), 1));
  const uniforms = { time: { value: 0 }, strength: { value: 0.6 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: [
      "attribute float lag;",
      "uniform float time;",
      "varying float shine;",
      "void main() {",
      "  float beat = max(0.0, sin(time * 2.1 + lag));",
      "  shine = 0.2 + 0.8 * beat * beat;",
      "  vec4 viewPoint = modelViewMatrix * vec4(position, 1.0);",
      "  gl_Position = projectionMatrix * viewPoint;",
      "  gl_PointSize = clamp(900.0 / -viewPoint.z, 7.0, 26.0);",
      "}",
    ].join("\n"),
    fragmentShader: [
      "uniform float strength;",
      "varying float shine;",
      "void main() {",
      "  float away = length(gl_PointCoord - 0.5) * 2.0;",
      "  float glow = pow(max(0.0, 1.0 - away), 2.5) + 1.0 - smoothstep(0.1, 0.22, away);",
      "  gl_FragColor = vec4(vec3(2.4, 0.16, 0.08) * glow * shine * strength, 1.0);",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beacons = new THREE.Points(geometry, material);
  beacons.frustumCulled = false;
  beacons.renderOrder = 1.5;
  context.group.add(beacons);
  return uniforms;
}

/* ------------------------------------------------------------------ */
/* The builder                                                          */
/* ------------------------------------------------------------------ */

// Builds the docks (see scene-parts.js for `context`).
export function build(THREE, context) {
  const { group, settings, random, quality, extras } = context;
  // The sky and the sun are made by now; what is left in the settings is what
  // the water mirrors: darker than the sky overhead, as if it lay under all
  // this steel, with the glint straight ahead.
  const seaLook = sinkingDocksLook.water;
  Object.assign(settings, { zenith: seaLook.zenith, horizon: seaLook.horizon, sunDirection: seaLook.sunDirection });
  const day = makeDay(THREE);
  addFarPictures(THREE, context, day);
  const steel = addDeck(THREE, context, day);
  addTower(THREE, context, day, steel);
  const steelMap = textureFrom(THREE, paintSteel(random, countFor(quality, 256, 256, 128)), true, 2);
  group.add(new THREE.Mesh(layByPlace(THREE, joinGeometries(THREE, steel)), makeShownMaterial(THREE, settings, day, 0.03, { map: steelMap, vertexColors: true })));
  const swells = addSwells(THREE, context, day);
  const beacons = addBeacons(THREE, context);

  // A landed fish lies on the raised walk.
  extras.bankHeightAt = function bankHeightAt(x, z) {
    if (z < WALK_INNER_Z) {
      return WALK_TOP;
    }
    return 0;
  };
  // The tower and its ledge stand in the water on the right.
  extras.isDryAt = function isDryAt(x, z) {
    return x > TOWER_LEFT - 2 && z < TOWER_FRONT_Z + 2.5;
  };
  extras.animate = function animate(clock) {
    swells.time.value = clock;
    beacons.time.value = clock;
  };
  extras.setWeather = function setWeather(weather) {
    day.dayLight.value = 1 - 0.34 * weather.cloudiness;
    day.dayHaze.value = 0.62 * weather.cloudiness + 0.12 * weather.storminess;
    day.dayFlash.value = weather.lightningGlow;
    day.hazeColour.value.set(HAZE_COLOUR).multiplyScalar(1 - 0.42 * weather.storminess);
    swells.rough.value = Math.max(weather.storminess, weather.wetness * 0.5);
    swells.wetness.value = weather.wetness;
    beacons.strength.value = 0.6 + 0.9 * weather.cloudiness;
  };
}
