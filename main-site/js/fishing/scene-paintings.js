// Fishing: far scenery painted on standing sheets, for ponds that copy a real
// view (ponds/sinking-docks.js, ponds/boundless-horizon.js, ponds/selina-morass.js,
// ponds/forgotten-shore.js, ponds/sanctified-mind.js, ponds/valley-eternity.js,
// ponds/midtown.js, ponds/simulant-past.js, ponds/sunken-lair.js,
// ponds/the-farm.js).
//
// A pond's painters work in the places of a drawing of the real view. makeShot()
// gives the function that turns a place in that drawing into a place in the
// world, so each picture stands where it belongs at its own depth. Colours are
// written as they should look on the screen: makeShownMaterial() works out what
// to draw so the tone mapping (aces) gives them back.

import { WATER_LEVEL } from "./scene-terrain.js";

/* ------------------------------------------------------------------ */
/* The drawing's place in the world                                     */
/* ------------------------------------------------------------------ */

// Where the player's eye is over x 0, and how wide and high it sees at 16:9.
const EYE_HEIGHT = 1.7;
const EYE_Z = 0.2;
const HALF_HEIGHT = Math.tan((31 * Math.PI) / 180);
const HALF_WIDTH = (HALF_HEIGHT * 16) / 9;

// Fits a drawing to the player's view. `options` holds the camera's `pitch`, the
// `width` and `height` a full view covers in the drawing at scale 1, the `scale`
// it is shown at, the `middle` of the view across it, and the `seaLine` in it
// that comes to `seaShare` of the way down the view. Returns
// placeInShot(across, down, depth), which gives the world place [x, y, z] of a
// place in the drawing, `depth` metres out.
export function makeShot(options) {
  const { pitch, width, height, scale, middle, seaLine, seaShare } = options;
  const lean = Math.sin(pitch);
  const level = Math.cos(pitch);
  return function placeInShot(across, down, depth) {
    const right = ((across - middle) / width) * scale * 2 * HALF_WIDTH;
    const up = (1 - 2 * (seaShare + ((down - seaLine) / height) * scale)) * HALF_HEIGHT;
    const rise = up * level + lean;
    const forward = level - up * lean;
    return [(right / forward) * depth, EYE_HEIGHT + (rise / forward) * depth, EYE_Z - depth];
  };
}

// The simpler way for a drawing with a level horizon: `shot` holds the `middle` of
// the view across it, the `seaLine` at eye height, and `pointShare`, how far one of
// its points is at one metre out. Returns placeInShot(across, down, depth).
export function makeLevelShot(shot) {
  return function placeInShot(across, down, depth) {
    return [(across - shot.middle) * shot.pointShare * depth, EYE_HEIGHT - (down - shot.seaLine) * shot.pointShare * depth, EYE_Z - depth];
  };
}

// How far down such a drawing the water is, `depth` metres out.
export function waterLineAt(shot, depth) {
  return shot.seaLine + (EYE_HEIGHT - WATER_LEVEL) / (shot.pointShare * depth);
}

// How far out (metres) the water is at `down` in such a drawing.
export function waterDepthAt(shot, down) {
  return (EYE_HEIGHT - WATER_LEVEL) / (shot.pointShare * (down - shot.seaLine));
}

/* ------------------------------------------------------------------ */
/* Painting                                                             */
/* ------------------------------------------------------------------ */

// A blank picture of the part of the drawing from (left, top) to (right,
// bottom), with `scale` canvas points to each of the drawing's. Its pen works in
// the drawing's own places.
export function openPicture(left, top, right, bottom, scale) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round((right - left) * scale);
  canvas.height = Math.round((bottom - top) * scale);
  const pen = canvas.getContext("2d");
  pen.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);
  return { canvas, pen, left, top, right, bottom };
}

// Finishes a picture: lets its left and right ends fade out when `fade` (in the
// drawing's points) is over 0, then lays a thin veil of the haze's colour
// (`veilColour`, as "r, g, b") under everything, so the edges of what is painted blend into haze and not into
// black. makeShownMaterial() takes the veil away again.
export function finishPicture(picture, fade, veilColour) {
  const { pen, left, top, right, bottom } = picture;
  pen.save();
  if (fade > 0) {
    pen.globalCompositeOperation = "destination-out";
    for (const side of [[left, left + fade], [right, right - fade]]) {
      const shade = pen.createLinearGradient(side[0], 0, side[1], 0);
      shade.addColorStop(0, "rgba(0, 0, 0, 1)");
      shade.addColorStop(1, "rgba(0, 0, 0, 0)");
      pen.fillStyle = shade;
      pen.fillRect(Math.min(side[0], side[1]), top, fade, bottom - top);
    }
  }
  pen.globalCompositeOperation = "destination-over";
  pen.fillStyle = "rgba(" + veilColour + ", 0.08)";
  pen.fillRect(left, top, right - left, bottom - top);
  pen.restore();
  return picture;
}

// Fills the outline through `points` ([across, down] each).
export function fillShape(pen, points, colour) {
  pen.fillStyle = colour;
  pen.beginPath();
  for (const point of points) {
    pen.lineTo(point[0], point[1]);
  }
  pen.closePath();
  pen.fill();
}

// Draws a line through `points`.
export function drawLine(pen, points, width, colour) {
  pen.strokeStyle = colour;
  pen.lineWidth = width;
  pen.beginPath();
  for (const point of points) {
    pen.lineTo(point[0], point[1]);
  }
  pen.stroke();
}

// A small picture (one point to `step` of the drawing's) of the colours that
// colourAt(across, down) gives, to be drawn large and soft.
export function paintSoftly(picture, step, colourAt) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil((picture.right - picture.left) / step);
  canvas.height = Math.ceil((picture.bottom - picture.top) / step);
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(canvas.width, canvas.height);
  for (let row = 0; row < canvas.height; row += 1) {
    for (let column = 0; column < canvas.width; column += 1) {
      const colour = colourAt(picture.left + (column + 0.5) * step, picture.top + (row + 0.5) * step);
      const spot = (row * canvas.width + column) * 4;
      image.data[spot] = colour[0];
      image.data[spot + 1] = colour[1];
      image.data[spot + 2] = colour[2];
      image.data[spot + 3] = colour[3];
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

/* ------------------------------------------------------------------ */
/* Colours that come out as painted                                     */
/* ------------------------------------------------------------------ */

// Shader code: undoes the tone mapping (as pondColourFor does in scene-post.js), lays the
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

// That code for a pond's own exposure, to go before a fragment shader. The
// shader needs makeDay()'s uniforms.
export function shownCode(settings) {
  return SHOWN_CODE.replace("EXPOSURE_SHARE", (0.6 / settings.exposure).toFixed(5));
}

// The weather as the painted materials see it: `haze` is the colour of the haze
// that rain brings. A pond sets the values in its setWeather().
export function makeDay(THREE, haze) {
  return { dayLight: { value: 1 }, dayHaze: { value: 0 }, dayFlash: { value: 0 }, hazeColour: { value: new THREE.Color(haze) } };
}

// Turns a canvas into a colour texture; tiling ones repeat.
export function textureFrom(THREE, canvas, isTiling, anisotropy) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  if (isTiling) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  return texture;
}

// How much of a far picture's cover is only the veil under it (finishPicture()
// lays it), to be taken away again.
const VEIL = "0.09";

// A material that shows its painted colours just as they are, under the
// weather. `hazeShare` is how much of the weather's haze lies in front of it.
// See-through ones are far pictures, which have a veil under them.
export function makeShownMaterial(THREE, settings, day, hazeShare, options) {
  const material = new THREE.MeshBasicMaterial(Object.assign({ fog: false }, options));
  material.onBeforeCompile = function showAsPainted(shader) {
    Object.assign(shader.uniforms, day);
    shader.fragmentShader = shownCode(settings) + shader.fragmentShader.replace(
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

// Stands a painted picture in the scene. `depthAt(down, across)` is how far out
// (metres) each place in the drawing is, so a deck can lie back into the scene and a
// sky can bend round it.
// `placeInShot` is what makeShot() gave. `rows` is how many strips the sheet is made of:
// ground that lies back needs more of them, or upright things painted on it bend.
export function addPicture(THREE, context, placeInShot, picture, depthAt, order, material, rows = 24) {
  const geometry = new THREE.PlaneGeometry(1, 1, 24, rows);
  const position = geometry.getAttribute("position");
  for (let index = 0; index < position.count; index += 1) {
    const across = picture.left + (position.getX(index) + 0.5) * (picture.right - picture.left);
    const down = picture.top + (0.5 - position.getY(index)) * (picture.bottom - picture.top);
    const place = placeInShot(across, down, depthAt(down, across));
    position.setXYZ(index, place[0], place[1], place[2]);
  }
  geometry.computeBoundingSphere();
  const sheet = new THREE.Mesh(geometry, material);
  sheet.renderOrder = order;
  context.group.add(sheet);
}

// Stands up a picture of something that runs along the water's edge, coming nearer
// or further across the drawing: `depthAt(across)` is how far out (metres) each
// column of it is, so it turns as it should from every place you fish at.
export function addShorePicture(THREE, context, placeInShot, picture, depthAt, order, material) {
  const geometry = new THREE.PlaneGeometry(1, 1, 120, 10);
  const position = geometry.getAttribute("position");
  for (let index = 0; index < position.count; index += 1) {
    const across = picture.left + (position.getX(index) + 0.5) * (picture.right - picture.left);
    const down = picture.top + (0.5 - position.getY(index)) * (picture.bottom - picture.top);
    const place = placeInShot(across, down, depthAt(across));
    position.setXYZ(index, place[0], place[1], place[2]);
  }
  geometry.computeBoundingSphere();
  const sheet = new THREE.Mesh(geometry, material);
  sheet.renderOrder = order;
  context.group.add(sheet);
}

/* ------------------------------------------------------------------ */
/* Shapes lit as painted                                                */
/* ------------------------------------------------------------------ */

// Gives a geometry one colour, lighter where it faces the light from high
// behind the player's left.
export function shadeByLight(THREE, geometry, hex) {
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
export function makeBox(THREE, from, to, hex) {
  const geometry = new THREE.BoxGeometry(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  geometry.translate((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
  return shadeByLight(THREE, geometry, hex);
}

// Makes a shaded part `times` as bright, for steel out in the open light.
export function brighten(geometry, times) {
  const colours = geometry.getAttribute("color");
  for (let index = 0; index < colours.array.length; index += 1) {
    colours.array[index] *= times;
  }
  return geometry;
}

// A round bar through `points`.
export function makeBar(THREE, points, radius, segments, sides, hex) {
  const places = [];
  for (const point of points) {
    places.push(new THREE.Vector3(point[0], point[1], point[2]));
  }
  const geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(places), segments, radius, sides, false);
  return shadeByLight(THREE, geometry, hex);
}
