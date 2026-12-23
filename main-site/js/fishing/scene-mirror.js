// Fishing: what still water mirrors, for ponds whose far scenery is painted
// (ponds/valley-eternity.js, ponds/midtown.js, ponds/simulant-past.js,
// ponds/sunken-lair.js, ponds/the-farm.js; see scene-paintings.js).
//
// The shared water (scene-water.js) mirrors only a plain sky and a band of shore.
// Here the same pictures are painted once more upside down, and a sheet laid over
// the water looks up what a mirror there would show of them.

import { WATER_LEVEL } from "./scene-terrain.js";
import { countFor } from "./scene-parts.js";
import { WALL_GLSL, wallUniforms } from "./scene-wall.js";
import { shownCode, textureFrom, waterLineAt } from "./scene-paintings.js";

// How wide (in the drawing's points) the strips are that a shore is hung in.
const STRIP = 10;

// A colour ([red, green, blue], 0 to 1) in shader code.
function shaderColour(colour) {
  return "vec3(" + colour[0].toFixed(3) + ", " + colour[1].toFixed(3) + ", " + colour[2].toFixed(3) + ")";
}

// Paints what the water mirrors: every picture upside down, hung from the line where
// it meets the water. `shot` is the drawing (see makeLevelShot()). `area` is how much
// of the view it holds: from `left` to `right` across the drawing, and `tall` of its
// points under the horizon. `layers` are the pictures, furthest first, each with how
// far out it stands (`depth`), or, for one that runs along the water's edge,
// `footAt(across)`, how far down the drawing its foot is. A `wash` is a colour laid
// over a picture and all behind it, for water that mirrors them darker. `width` is the
// canvas's and `colour` fills it behind them all.
export function paintMirror(shot, area, layers, width, colour) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.round((width * area.tall) / (area.right - area.left));
  const pen = canvas.getContext("2d");
  const scale = width / (area.right - area.left);
  pen.fillStyle = colour;
  pen.fillRect(0, 0, canvas.width, canvas.height);
  for (const layer of layers) {
    const { picture, footAt, wash } = layer;
    if (footAt !== undefined) {
      const share = picture.canvas.width / (picture.right - picture.left);
      for (let across = picture.left; across < picture.right; across += STRIP) {
        pen.setTransform(scale, 0, 0, -scale, -area.left * scale, (2 * footAt(across + STRIP / 2) - shot.seaLine) * scale);
        pen.drawImage(picture.canvas, (across - picture.left) * share, 0, STRIP * share, picture.canvas.height, across, picture.top, STRIP, picture.bottom - picture.top);
      }
      continue;
    }
    pen.setTransform(scale, 0, 0, -scale, -area.left * scale, (2 * waterLineAt(shot, layer.depth) - shot.seaLine) * scale);
    pen.drawImage(picture.canvas, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
    if (wash !== undefined) {
      pen.fillStyle = wash;
      pen.fillRect(area.left, picture.top, area.right - area.left, picture.bottom - picture.top);
    }
  }
  return canvas;
}

// Lays what the water mirrors over it: a sheet that looks up, for each point, what a
// mirror there would show of `canvas` (what paintMirror() gave), bent by small slanted
// ripples. More of the water itself shows through it the nearer it is. `look` holds:
//   middleDepth            how far out (metres) most of what it mirrors stands
//   reach                  how far out (metres) the sheet goes; 74.4 if left out
//   tint, lift             what its colours are multiplied by, and what is added
//   glint                  the light on the backs of the near ripples
//   dim                    how bright it is close to, against far out; 1 if left out
//   nearest                how near (metres) the sheet comes; 4.4 if left out
//   cover                  [far away, near, from, to]: how much it covers the water,
//                          and the slopes down (metres per metre) it goes between
// It rides the waves that roll up to a wall (scene-wall.js); the water lends it those.
// Returns its uniforms: `time` in seconds, and `rough`, 0 (calm) to 1 (a storm).
export function addMirror(THREE, context, day, shot, area, canvas, look) {
  const { group, settings, quality } = context;
  const { middleDepth, reach = 74.4, tint, lift, glint, dim = 1, cover, nearest = 4.4 } = look;
  const geometry = new THREE.PlaneGeometry(1, 1, countFor(quality, 60, 40, 24), countFor(quality, 60, 44, 30));
  const position = geometry.getAttribute("position");
  for (let index = 0; index < position.count; index += 1) {
    const along = position.getY(index) + 0.5;
    const away = nearest + (reach - nearest) * along * along * along;
    position.setXYZ(index, position.getX(index) * 2 * (away * 2.6 + 9), WATER_LEVEL + 0.03, 0.2 - away);
  }
  geometry.computeBoundingSphere();
  const picture = textureFrom(THREE, canvas, false, countFor(quality, 4, 2, 1));
  const uniforms = Object.assign({ picture: { value: picture }, time: { value: 0 }, rough: { value: 0 } }, wallUniforms(), day);
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: [
      "uniform float rough;",
      "varying vec3 surfacePoint;",
      WALL_GLSL,
      "void main() {",
      "  surfacePoint = (modelMatrix * vec4(position, 1.0)).xyz;",
      "  float height;",
      "  vec2 slope;",
      "  float foam;",
      "  waterWallWave(surfacePoint.xz, height, slope, foam);",
      "  // A little higher in rough weather, or the water's own waves poke through it.",
      "  if (uWaterWallCount > 1.5) {",
      "    surfacePoint.y += height * 1.12 + 0.05 * rough;",
      "  }",
      "  gl_Position = projectionMatrix * viewMatrix * vec4(surfacePoint, 1.0);",
      "}",
    ].join("\n"),
    fragmentShader: shownCode(settings) + [
      "uniform sampler2D picture;",
      "uniform float time;",
      "uniform float rough;",
      "varying vec3 surfacePoint;",
      WALL_GLSL,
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
      "  float painted = (across + cameraPosition.x / " + middleDepth.toFixed(1) + ") / " + shot.pointShare + " + " + shot.middle.toFixed(1) + ";",
      "  vec2 spot = vec2((painted - " + area.left.toFixed(1) + ") / " + (area.right - area.left).toFixed(1) + ", 1.0 - down / " + (shot.pointShare * area.tall).toFixed(5) + ");",
      "  vec3 seen = texture2D(picture, spot, 0.4 + under * 3.0 + rough).rgb;",
      "  // It comes out deeper, and in the water's own colour.",
      "  seen = seen * " + shaderColour(tint) + " + " + shaderColour(lift) + ";",
      "  seen *= mix(1.0, " + dim.toFixed(3) + ", smoothstep(0.04, 0.34, under));",
      "  // Close to, the backs of the ripples catch a little light.",
      "  seen += " + shaderColour(glint) + " * smoothstep(0.1, 0.4, tight) * smoothstep(0.06, 0.2, under);",
      "  float cover = mix(" + cover[0].toFixed(3) + ", " + cover[1].toFixed(3) + ", smoothstep(" + cover[2].toFixed(3) + ", " + cover[3].toFixed(3) + ", under)) * (1.0 - 0.45 * rough);",
      "  cover *= 1.0 - 0.45 * smoothstep(0.1, 0.42, tight + broad * 0.4) * smoothstep(0.06, 0.2, under);",
      "  // White water and the slope of a wave don't mirror much.",
      "  float height;",
      "  vec2 slope;",
      "  float foam;",
      "  waterWallWave(surfacePoint.xz, height, slope, foam);",
      "  cover *= (1.0 - foam) * (1.0 - 0.5 * min(length(slope) * 2.0, 1.0));",
      "  gl_FragColor = vec4(showInWeather(seen, 0.3), cover * smoothstep(" + (nearest + 0.1).toFixed(2) + ", " + (nearest + 1.2).toFixed(2) + ", away));",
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

// Shows `geometry` (its corners coloured) upside down in the water under it, darker, and
// fainter the further it is from its foot: for things that stand near enough to need more
// than the painted mirror. `tint` ([red, green, blue]) is what its colours are
// multiplied by. `time` is the uniform that addMirror() returned.
export function addReflected(THREE, context, day, geometry, tint, time) {
  const uniforms = Object.assign({ time }, day);
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: [
      "attribute vec3 color;",
      "uniform float time;",
      "varying vec3 seen;",
      "varying float below;",
      "void main() {",
      "  vec3 place = (modelMatrix * vec4(position, 1.0)).xyz;",
      "  float surface = " + (WATER_LEVEL + 0.034).toFixed(3) + ";",
      "  vec3 under = vec3(place.x, min(2.0 * surface - place.y, surface), place.z);",
      "  below = surface - under.y;",
      "  // Laid on the water, where the way from the eye to its mirrored place meets it.",
      "  vec3 spot = cameraPosition + (under - cameraPosition) * (cameraPosition.y - surface) / (cameraPosition.y - under.y);",
      "  spot.x += (sin(spot.z * 5.0 + time * 1.7) + sin(spot.z * 11.0 - time * 2.3) * 0.6) * 0.022 * min(below * 2.0, 1.0);",
      "  seen = color;",
      "  gl_Position = projectionMatrix * viewMatrix * vec4(spot, 1.0);",
      "}",
    ].join("\n"),
    fragmentShader: shownCode(context.settings) + [
      "varying vec3 seen;",
      "varying float below;",
      "void main() {",
      "  gl_FragColor = vec4(showInWeather(seen * " + shaderColour(tint) + ", 0.2), 0.78 - 0.3 * min(below, 1.4));",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
    transparent: true,
    depthWrite: false,
    // Turned over, a shape's outer side is its back.
    side: THREE.BackSide,
  });
  const reflected = new THREE.Mesh(geometry, material);
  // It is laid elsewhere than its corners say.
  reflected.frustumCulled = false;
  reflected.renderOrder = 0.95;
  context.group.add(reflected);
}
