// Explore: the light and air of Midtown, and the materials that show it: the clear
// blue haze between the towers, the sky with its big white clouds and thin orange
// streaks, the sun that falls into the streets between the houses, and the dark canal
// that mirrors what stands along it.
//
// Colours in the shaders here are written as they should look on the screen, in the
// same way as the ponds' own pictures (js/fishing/scene-paintings.js).

import { shownCode } from "../../fishing/scene-paintings.js";
import { countFor } from "../../fishing/scene-parts.js";
import { SUN_WAY, WATER } from "./midtown-around-plan.js";

// The map that says where the sun gets to: this box of ground, in metres, and the
// height its brightest point stands for.
export const SUN_BOX = { fromX: -100, toX: 76, fromZ: -100, toZ: 112, high: 64 };
// What is looked at in the canal's mirror picture is on this layer.
export const MIRROR_LAYER = 3;

/* ------------------------------------------------------------------ */
/* The air                                                              */
/* ------------------------------------------------------------------ */

// The colour of the haze by the way you look, and how much of it lies before a place.
const AIR_CODE = [
  "uniform sampler2D noiseMap;",
  "uniform float airTime;",
  "const vec3 sunWay = vec3(" + SUN_WAY.join(", ") + ");",
  "vec3 airAt(vec3 way) {",
  "  float sunny = 0.5 + 0.5 * dot(normalize(way.xz + vec2(0.00001)), normalize(sunWay.xz));",
  "  vec3 air = mix(vec3(0.42, 0.5, 0.69), vec3(0.56, 0.6, 0.73), sunny);",
  "  return mix(air, vec3(0.76, 0.76, 0.78), 0.3 * pow(max(sunny, 0.0), 8.0));",
  "}",
  // Past the streets that are built, the ground sinks into a low mist and only the
  // towers stand out of it, so that no edge of the land is ever seen.
  "float mistOver(vec3 place) {",
  "  return smoothstep(140.0, 258.0, length(place.xz - vec2(-20.0, -30.0))) * smoothstep(28.0, 10.4, place.y);",
  "}",
  "float hazeBefore(vec3 place) {",
  // From far outside the air is as clear as at the edge of the map.
  "  float gap = max(0.0, length(cameraPosition - vec3(-35.0, 10.0, 0.0)) - 150.0);",
  "  float away = length(place - cameraPosition) * 150.0 / (150.0 + gap);",
  "  float low = mix(0.72, 1.0, smoothstep(150.0, 0.0, place.y));",
  "  float haze = 1.0 - exp(-pow(away * low / 620.0, 1.15));",
  "  return max(min(0.93, haze), mistOver(place));",
  "}",
  "vec3 throughAir(vec3 colour, vec3 place) {",
  // Seen from above, the mist has soft heaps.
  "  float heap = texture2D(noiseMap, place.xz * 0.00113 + 0.3).r * 0.6 + texture2D(noiseMap, place.xz * 0.0041 - airTime * 0.0004).r * 0.4;",
  "  float heaped = 1.0 + 0.5 * (heap - 0.5) * mistOver(place) * smoothstep(3000.0, 1200.0, length(place.xz));",
  "  return mix(colour, showInWeather(airAt(place - cameraPosition) * heaped, 0.88), hazeBefore(place));",
  "}",
  "",
].join("\n");

// What the shaders here need in front of them. `exposure` is the pond's.
export function airCode(exposure) {
  return shownCode({ exposure }) + AIR_CODE;
}

/* ------------------------------------------------------------------ */
/* The sky                                                              */
/* ------------------------------------------------------------------ */

const SKY_CODE = [
  "vec3 skyAt(vec3 way) {",
  "  float up = degrees(asin(clamp(way.y, -1.0, 1.0)));",
  "  float above = max(up, 0.0);",
  "  float bearing = degrees(atan(way.x, -way.z));",
  "  float sunny = max(dot(way, sunWay), 0.0);",
  "  float behind = smoothstep(-0.3, 0.8, way.z);",
  // Lilac where you first look, clearer blue on the other side.
  "  vec3 top = mix(vec3(0.19, 0.24, 0.41), vec3(0.1, 0.2, 0.47), behind);",
  "  vec3 middle = mix(vec3(0.36, 0.45, 0.62), vec3(0.27, 0.42, 0.7), behind);",
  "  vec3 colour = mix(middle, top, smoothstep(12.0, 62.0, above));",
  "  colour = mix(colour, vec3(0.36, 0.27, 0.38), 0.4 * (1.0 - behind) * smoothstep(24.0, 60.0, above) * texture2D(noiseMap, way.xz * 0.21 + 0.4).r);",
  "  float clear = 1.0 - smoothstep(0.1, 0.6, dayHaze);",
  "  colour += clear * (vec3(0.4, 0.37, 0.32) * pow(sunny, 26.0) * 0.4 + vec3(1.0, 0.9, 0.72) * pow(sunny, 220.0) * 0.9 + vec3(5.0, 4.6, 4.0) * smoothstep(0.99965, 0.99985, sunny));",
  // Thin streaks, orange where the light comes through them.
  "  vec2 ceiling = way.xz / (max(way.y, 0.0) + 0.16);",
  "  vec2 wind = airTime * vec2(0.0011, 0.0005);",
  "  vec2 along = vec2(dot(ceiling, vec2(0.83, 0.56)), dot(ceiling, vec2(-0.56, 0.83)));",
  "  float field = texture2D(noiseMap, ceiling * 0.06 + 0.22 + wind).r;",
  "  float streak = texture2D(noiseMap, vec2(along.x * 0.045, along.y * 0.24 + field * 0.16) + wind).r * 0.7 + texture2D(noiseMap, vec2(along.x * 0.13 + field * 0.2, along.y * 0.7) + wind).b * 0.2 + texture2D(noiseMap, along * vec2(0.6, 2.2)).g * 0.1;",
  "  float thin = smoothstep(0.54, 0.86, streak * 0.72 + field * 0.4) * smoothstep(7.0, 20.0, up);",
  "  colour = mix(colour, mix(vec3(0.58, 0.43, 0.5), vec3(0.88, 0.6, 0.46), behind), thin * mix(0.42, 0.75, behind) * (1.0 - 0.7 * smoothstep(0.86, 0.98, sunny)));",
  // Heaped banks: one great one beside the sun, smaller ones all round.
  // Counted from the other side where the count starts anew, so that no line shows.
  "  float round = bearing / 360.0;",
  "  float fromBehind = fract(round);",
  "  if (fwidth(fromBehind) < fwidth(round)) {",
  "    round = fromBehind;",
  "  }",
  "  float turned = mod(bearing - 66.0 + 540.0, 360.0) - 180.0;",
  "  float great = exp(-turned * turned / 700.0);",
  "  float bank = 3.0 + 19.0 * great + 15.0 * texture2D(noiseMap, vec2(round * 2.0, 0.61)).r;",
  "  vec2 spot = vec2(round * 3.0 + airTime * 0.00022, above * 0.0088);",
  "  float soft = texture2D(noiseMap, spot).r * 0.7 + texture2D(noiseMap, spot * 3.0 + 0.31).r * 0.3;",
  "  float beside = texture2D(noiseMap, spot + vec2(-0.022, 0.034)).r * 0.7 + texture2D(noiseMap, spot * 3.0 + 0.31 + vec2(-0.04, 0.06)).r * 0.3;",
  "  float edge = texture2D(noiseMap, spot * 9.0 + 0.17).b * 0.6 + texture2D(noiseMap, spot * 23.0).b * 0.4;",
  "  float body = smoothstep(0.0, 0.07, soft + (edge - 0.5) * 0.13 + (bank - above) * 0.024 - 0.57);",
  "  float bright = clamp(0.56 + (soft - beside) * 6.6 + (edge - 0.5) * 0.24 + clamp((above - bank * 0.6) * 0.016, -0.3, 0.16), 0.0, 1.0);",
  "  vec3 cloud = mix(vec3(0.35, 0.4, 0.52), vec3(0.65, 0.7, 0.755), bright);",
  "  cloud = mix(cloud, vec3(0.92, 0.86, 0.76), 0.3 * pow(sunny, 3.0));",
  "  colour = mix(colour, cloud, body * mix(0.6, 0.92, great));",
  // Loose puffs higher up.
  "  float puff = texture2D(noiseMap, ceiling * 0.15 + wind + 0.5).r * 0.66 + texture2D(noiseMap, ceiling * 0.5 + 0.2).b * 0.24 + texture2D(noiseMap, ceiling * 1.7).b * 0.1;",
  "  float puffBeside = texture2D(noiseMap, (ceiling + vec2(0.22, 0.16)) * 0.15 + wind + 0.5).r * 0.66 + texture2D(noiseMap, (ceiling + vec2(0.22, 0.16)) * 0.5 + 0.2).b * 0.34;",
  "  float puffLight = clamp(0.5 + (puff - puffBeside) * 4.0, 0.0, 1.0);",
  "  colour = mix(colour, mix(vec3(0.43, 0.47, 0.59), vec3(0.67, 0.71, 0.77), puffLight), 0.8 * smoothstep(0.65, 0.73, puff) * smoothstep(8.0, 18.0, up) * mix(1.0, 0.5, behind));",
  // Darker overhead where you first look, as in the evening light there.
  "  colour *= mix(1.0 - 0.2 * smoothstep(8.0, 45.0, above), 1.0, behind);",
  "  return mix(colour, airAt(way), exp(-above * 0.17) * 0.92);",
  "}",
  "",
].join("\n");

// The sky as a ball round the eye, however far that flies. It is drawn after the
// solid things, at the very back.
export function makeSkyBall(THREE, air) {
  const material = new THREE.ShaderMaterial({
    uniforms: air.uniforms,
    vertexShader: [
      "varying vec3 skyWay;",
      "void main() {",
      "  skyWay = position;",
      "  vec4 place = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);",
      "  gl_Position = place.xyww;",
      "}",
    ].join("\n"),
    fragmentShader: "varying vec3 skyWay;\n" + air.code + SKY_CODE + [
      "void main() {",
      "  gl_FragColor = vec4(showInWeather(skyAt(normalize(skyWay)), 0.95), 1.0);",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), material);
  mesh.name = "around-sky";
  mesh.renderOrder = 1001;
  mesh.frustumCulled = false;
  mesh.layers.enable(MIRROR_LAYER);
  return mesh;
}

/* ------------------------------------------------------------------ */
/* Materials                                                            */
/* ------------------------------------------------------------------ */

// Shader code that says how much of the sun gets to a place: `sunMap` holds how high
// the shadow of the houses reaches over every spot of ground.
const SUN_CODE = [
  "uniform sampler2D sunMap;",
  "float sunAt(vec3 place, vec3 facing) {",
  "  vec3 spot = place + facing * 0.7;",
  "  vec2 share = (spot.xz - vec2(" + SUN_BOX.fromX.toFixed(1) + ", " + SUN_BOX.fromZ.toFixed(1) + ")) / vec2(" + (SUN_BOX.toX - SUN_BOX.fromX).toFixed(1) + ", " + (SUN_BOX.toZ - SUN_BOX.fromZ).toFixed(1) + ");",
  "  if (share.x < 0.0 || share.y < 0.0 || share.x > 1.0 || share.y > 1.0) {",
  "    return 1.0;",
  "  }",
  "  float shadow = texture2D(sunMap, vec2(share.x, 1.0 - share.y)).r * "+ SUN_BOX.high.toFixed(1) + ";",
  "  return smoothstep(-0.35, 0.35, spot.y - shadow);",
  "}",
  // How much of the sky a place sees between the houses: less, the lower it lies.
  "float openAt(vec3 place, vec3 facing) {",
  "  vec3 spot = place + facing * 0.7;",
  "  vec2 share = (spot.xz - vec2(" + SUN_BOX.fromX.toFixed(1) + ", " + SUN_BOX.fromZ.toFixed(1) + ")) / vec2(" + (SUN_BOX.toX - SUN_BOX.fromX).toFixed(1) + ", " + (SUN_BOX.toZ - SUN_BOX.fromZ).toFixed(1) + ");",
  "  if (share.x < 0.0 || share.y < 0.0 || share.x > 1.0 || share.y > 1.0) {",
  "    return 1.0;",
  "  }",
  "  return mix(texture2D(sunMap, vec2(share.x, 1.0 - share.y)).g, 1.0, smoothstep(2.0, 16.0, place.y));",
  "}",
  "",
].join("\n");

// What both materials do to the light: warm sun, only where it gets to, and blue
// light from the sky in the shade.
const LIGHT_LINES = [
  "#include <lights_fragment_end>",
  "reflectedLight.directDiffuse *= sunShare * vec3(1.82, 1.6, 1.32);",
  "reflectedLight.indirectDiffuse *= vec3(1.48, 1.52, 1.66) * (0.66 + 0.34 * openShare) * (1.0 + 0.45 * smoothstep(0.6, 0.95, townFacing.y));",
].join("\n");

// The one material of all that was built. Each corner picks its layer of the stack of
// sheets; dirt, moss and rain are laid over it here.
export function makeSolidMaterial(THREE, { sheets, sunMap, quality, wetness, air }) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.fog = false;
  material.onBeforeCompile = function addSheets(shader) {
    Object.assign(shader.uniforms, air.uniforms, { sheetStack: { value: sheets }, sunMap: { value: sunMap }, wetness });
    shader.vertexShader = "attribute vec4 sheet;\nvarying vec4 sheetPlace;\nvarying vec3 townPlace;\nvarying vec3 townFacing;\n" + shader.vertexShader
      .replace("#include <project_vertex>", "#include <project_vertex>\nsheetPlace = sheet;\ntownPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;\ntownFacing = objectNormal;");
    const bumps = [];
    if (quality !== "low") {
      // What is dark on a sheet lies deeper: turns the face a little by it.
      bumps.push(
        "vec3 dentAcross = dFdx(-vViewPosition);",
        "vec3 dentUp = dFdy(-vViewPosition);",
        "float dentDepth = dot(sheetColour, vec3(0.34)) * 0.03 * smoothstep(26.0, 5.0, length(vViewPosition)) * smoothstep(0.8, 4.0, length(vViewPosition));",
        "vec2 dent = clamp(vec2(dFdx(dentDepth), dFdy(dentDepth)), -0.03, 0.03);",
        "vec3 firstWay = cross(dentUp, normal);",
        "vec3 secondWay = cross(normal, dentAcross);",
        "float dentSize = dot(dentAcross, firstWay) * faceDirection;",
        "vec3 dentGradient = sign(dentSize) * (dent.x * firstWay + dent.y * secondWay);",
        "normal = normalize((abs(dentSize) + 0.0000001) * normal - dentGradient * faceDirection);",
      );
    }
    shader.fragmentShader = "precision highp sampler2DArray;\nvarying vec4 sheetPlace;\nvarying vec3 townPlace;\nvarying vec3 townFacing;\nuniform sampler2DArray sheetStack;\nuniform float wetness;\n" + air.code + SUN_CODE + shader.fragmentShader
      .replace("#include <map_fragment>", [
        "float layer = floor(sheetPlace.z + 0.5);",
        "vec3 sheetColour = texture(sheetStack, vec3(sheetPlace.xy, layer)).rgb;",
        "vec3 facing = normalize(townFacing);",
        "float sideways = townPlace.x * facing.z - townPlace.z * facing.x;",
        // The stains lie flat on every face, so that none of them run aslant.
        "vec2 onFace = mix(vec2(sideways, townPlace.y), townPlace.xz, step(0.6, abs(facing.y)));",
        "float broad = texture2D(noiseMap, onFace * 0.031 + floor(facing.xz * 3.0) * 0.17).r;",
        "float fine = texture2D(noiseMap, onFace * 0.23).g;",
        "float run = texture2D(noiseMap, vec2(sideways * 0.21, townPlace.y * 0.019)).r;",
        "float upright = 1.0 - abs(facing.y);",
        // Glass, signs and lamps stay cleaner than walls.
        "float isWall = step(sheetPlace.w, 0.01);",
        "float dirt = mix(0.87, 1.1, broad) * mix(1.0, mix(0.9, 1.06, run), upright);",
        "sheetColour *= mix(1.0, dirt, isWall);",
        // Green slime where walls meet the canal, moss on ledges and sills.
        "float slime = upright * smoothstep(1.9, -0.1, townPlace.y + 1.5 * fine - run) * isWall;",
        "sheetColour = mix(sheetColour, mix(vec3(0.1, 0.11, 0.045), vec3(0.3, 0.27, 0.08), fine), 0.82 * slime);",
        "float mossy = smoothstep(0.56, 0.7, broad * 0.6 + fine * 0.46) * smoothstep(0.4, 0.9, facing.y) * isWall;",
        "sheetColour = mix(sheetColour, mix(vec3(0.075, 0.1, 0.025), vec3(0.2, 0.23, 0.06), fine), 0.5 * mossy);",
        "diffuseColor.rgb *= sheetColour * (1.0 - 0.12 * wetness);",
        // The inside of a house is dim, for whoever flies through its wall.
        "diffuseColor.rgb *= mix(1.0, 0.34, isWall * step(dot(facing, cameraPosition - townPlace), -0.05));",
      ].join("\n"))
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + bumps.join("\n"))
      .replace("#include <lights_fragment_begin>", "float sunShare = sunAt(townPlace, normalize(townFacing));\nfloat openShare = openAt(townPlace, normalize(townFacing));\n#include <lights_fragment_begin>")
      .replace("#include <lights_fragment_end>", LIGHT_LINES)
      .replace("#include <opaque_fragment>", [
        "outgoingLight += sheetColour * vColor.rgb * sheetPlace.w;",
        "#include <opaque_fragment>",
        "gl_FragColor.rgb = throughAir(gl_FragColor.rgb, townPlace);",
      ].join("\n"));
  };
  material.customProgramCacheKey = function cacheKey() {
    return "explore-midtown-solid-" + quality;
  };
  return material;
}

// The material of everything that grows: cards cut out of the picture of leaves, that
// move with the wind by how far from their root a corner is (`give`).
export function makeLeafMaterial(THREE, { picture, sunMap, sway, air }) {
  const material = new THREE.MeshLambertMaterial({ map: picture, alphaTest: 0.5, side: THREE.DoubleSide });
  material.fog = false;
  material.onBeforeCompile = function addWind(shader) {
    Object.assign(shader.uniforms, air.uniforms, sway, { sunMap: { value: sunMap } });
    shader.vertexShader = "uniform float swayTime;\nuniform float swayGust;\nuniform float swayRain;\nattribute float give;\nattribute vec4 cell;\nvarying vec3 townPlace;\nvarying vec3 townFacing;\n" + shader.vertexShader
      .replace("#include <begin_vertex>", [
        "#include <begin_vertex>",
        "vMapUv = cell.xy + uv * cell.zw;",
        "vec2 plantRoot = instanceMatrix[3].xz;",
        "float loose = mix(1.0 - uv.y, uv.y, step(0.0, give));",
        "transformed.x += abs(give) * loose * (1.0 + 2.2 * swayGust + 0.6 * swayRain) * sin(swayTime * 1.3 + plantRoot.x * 3.1 + plantRoot.y * 2.3);",
      ].join("\n"))
      .replace("#include <project_vertex>", "#include <project_vertex>\ntownPlace = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\ntownFacing = mat3(instanceMatrix) * objectNormal;");
    shader.fragmentShader = "varying vec3 townPlace;\nvarying vec3 townFacing;\n" + air.code + SUN_CODE + shader.fragmentShader
      // Far away a cut-out keeps its thickness.
      .replace("#include <alphatest_fragment>", "diffuseColor.a *= 1.0 + 0.16 * clamp(max(length(dFdx(vMapUv)), length(dFdy(vMapUv))) * 60.0, 0.0, 2.0);\n#include <alphatest_fragment>")
      // Light comes through a leaf, so both its sides are lit the same.
      .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal = normalize(vNormal);")
      .replace("#include <lights_fragment_begin>", "float sunShare = sunAt(townPlace, normalize(townFacing));\nfloat openShare = openAt(townPlace, vec3(0.0));\n#include <lights_fragment_begin>")
      .replace("#include <lights_fragment_end>", LIGHT_LINES + "\nreflectedLight.directDiffuse *= 0.8;\nreflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.16, 0.15, 0.06) * sunShare * dayLight;")
      .replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor.rgb = throughAir(gl_FragColor.rgb, townPlace);");
  };
  material.customProgramCacheKey = function cacheKey() {
    return "explore-midtown-leaves";
  };
  return material;
}

/* ------------------------------------------------------------------ */
/* The canal                                                            */
/* ------------------------------------------------------------------ */

// Draws the world upside down for the water: a second, small picture, made just before
// the water is drawn, from as far under its surface as the eye is over it.
function makeMirror(THREE, quality, seen) {
  const size = countFor(quality, 1024, 640, 320);
  const target = new THREE.WebGLRenderTarget(size, Math.round(size * 0.6), { type: THREE.HalfFloatType });
  const view = new THREE.PerspectiveCamera(62, 1, 0.1, 4000);
  view.matrixAutoUpdate = true;
  view.layers.set(MIRROR_LAYER);
  const matrix = new THREE.Matrix4();
  const turned = new THREE.Matrix4();
  const eye = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  let isBusy = false;

  // Cuts off what is under the water: the near side of the view is laid along it.
  function cutAtWater() {
    const rows = view.matrixWorldInverse.elements;
    // The water's plane as this view sees it: (normal, distance).
    const normal = [rows[4], rows[5], rows[6]];
    const place = new THREE.Vector3(eye.x, WATER - 0.03, eye.z).applyMatrix4(view.matrixWorldInverse);
    const distance = -(place.x * normal[0] + place.y * normal[1] + place.z * normal[2]);
    const numbers = view.projectionMatrix.elements;
    const corner = [(Math.sign(normal[0]) + numbers[8]) / numbers[0], (Math.sign(normal[1]) + numbers[9]) / numbers[5], -1, (1 + numbers[10]) / numbers[14]];
    const share = 2 / (normal[0] * corner[0] + normal[1] * corner[1] + normal[2] * corner[2] + distance * corner[3]);
    numbers[2] = normal[0] * share;
    numbers[6] = normal[1] * share;
    numbers[10] = normal[2] * share + 1;
    numbers[14] = distance * share;
  }

  // Goes on the water's mesh as onBeforeRender.
  function draw(renderer, scene, camera) {
    if (isBusy || camera === view) {
      return;
    }
    eye.setFromMatrixPosition(camera.matrixWorld);
    seen.copy(eye);
    if (eye.y <= WATER + 0.02) {
      return;
    }
    isBusy = true;
    ahead.set(0, 0, -1).transformDirection(camera.matrixWorld);
    const upward = new THREE.Vector3(0, 1, 0).transformDirection(camera.matrixWorld);
    view.position.set(eye.x, 2 * WATER - eye.y, eye.z);
    view.up.set(-upward.x, upward.y, -upward.z);
    view.lookAt(view.position.x + ahead.x, view.position.y - ahead.y, view.position.z + ahead.z);
    view.near = camera.near;
    view.far = camera.far;
    view.updateMatrixWorld(true);
    view.projectionMatrix.copy(camera.projectionMatrix);
    matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    matrix.multiply(view.projectionMatrix).multiply(turned.copy(view.matrixWorld).invert());
    cutAtWater();
    const kept = { target: renderer.getRenderTarget(), isDrawingShadows: renderer.shadowMap.autoUpdate };
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, view);
    renderer.shadowMap.autoUpdate = kept.isDrawingShadows;
    renderer.setRenderTarget(kept.target);
    isBusy = false;
  }

  return { target, matrix, draw };
}

// The canal's water: the pond's own (js/fishing/scene-water.js), so that rings and
// wakes are in it, over all of the canal, and with a true mirror picture. `cells` are
// the squares of water, [x, z, wide, deep] each. The pond's water is found once it is
// there: call follow(scene) now and every frame.
export function makeCanal(THREE, { quality, air, cells }) {
  const positions = [];
  const indices = [];
  for (const [left, near, wide, deep] of cells) {
    const first = positions.length / 3;
    positions.push(left, 0, near, left + wide, 0, near, left + wide, 0, near + deep, left, 0, near + deep);
    indices.push(first, first + 2, first + 1, first, first + 3, first + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1));
  // Where the eye was in the last picture.
  const seen = new THREE.Vector3(0, 4, 0);
  const mirror = makeMirror(THREE, quality, seen);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  mesh.name = "around-canal";
  mesh.frustumCulled = false;
  mesh.onBeforeRender = mirror.draw;
  const own = { mirrorPicture: { value: mirror.target.texture }, mirrorMatrix: { value: mirror.matrix }, uSunDirection: { value: new THREE.Vector3(SUN_WAY[0], SUN_WAY[1], SUN_WAY[2]) } };
  let source = null;

  // Makes the canal's material out of the pond's, whose shore and wall it leaves out.
  function takeMaterial(material) {
    const old = mesh.material;
    function openWater(shader) {
      return shader
        .replace("float waterShoreDistance(vec2 point) {", "float waterShoreDistance(vec2 point) {\n  return 40.0;")
        .replace("float waterNearShore(vec2 point) {", "float waterNearShore(vec2 point) {\n  return 0.0;")
        .replace(/waterWallWave\(point, (\w+), (\w+), (\w+)\);/g, "$1 = 0.0;\n  $2 = vec2(0.0);\n  $3 = 0.0;");
    }
    const fragment = air.code + "uniform sampler2D mirrorPicture;\nuniform mat4 mirrorMatrix;\n" + openWater(material.fragmentShader)
      // Slow broad ripples that break the mirror picture into pieces near by.
      .replace("  normal = normalize(normal);", [
        "  vec2 lapping = texture2D(noiseMap, point * vec2(0.031, 0.072) + uWaterTime * vec2(0.006, 0.011)).rg - 0.5;",
        "  vec2 smaller = texture2D(noiseMap, point.yx * vec2(0.17, 0.09) - uWaterTime * vec2(0.013, 0.009)).rg - 0.5;",
        "  normal.xz = normal.xz * 0.8 + lapping * 0.034 + smaller * 0.036 * (1.0 + 2.0 * uRain);",
        "  normal = normalize(normal);",
      ].join("\n"))
      .replace("  vec3 skyColour = mirroredSky(normalize(mirrored), vWorld);", [
        "  vec3 skyColour = mirroredSky(normalize(mirrored), vWorld);",
        "  vec4 inMirror = mirrorMatrix * vec4(vWorld.x, uWaterLevel, vWorld.z, 1.0);",
        "  vec2 turnedView = (viewMatrix * vec4(normal.x, 0.0, normal.z, 0.0)).xy;",
        "  vec2 mirrorSpot = inMirror.xy / inMirror.w + vec2(turnedView.x * 0.3, -length(normal.xz) * sign(normal.x + normal.z) * 0.34) * mix(0.35, 1.0, smoothstep(90.0, 8.0, distanceToCamera));",
        "  mirrorSpot = clamp(mirrorSpot, vec2(0.002), vec2(0.998));",
        "  vec3 inWater = texture2D(mirrorPicture, mirrorSpot).rgb * 0.5 + texture2D(mirrorPicture, clamp(mirrorSpot + vec2(0.0, 0.012), 0.002, 0.998)).rgb * 0.25 + texture2D(mirrorPicture, clamp(mirrorSpot - vec2(0.0, 0.012), 0.002, 0.998)).rgb * 0.25;",
        "  if (!(dot(inWater, vec3(1.0)) < 60.0)) {",
        "    inWater = vec3(0.3, 0.36, 0.5);",
        "  }",
        "  skyColour = inWater * mix(vec3(0.62, 0.62, 0.7), vec3(0.88, 0.88, 0.92), smoothstep(6.0, 60.0, distanceToCamera));",
        "  fresnel = clamp(0.3 + 1.2 * pow(1.0 - clamp(dot(normal, toCamera), 0.0, 1.0), 3.4), 0.0, 0.9);",
      ].join("\n"))
      .replace("  #include <tonemapping_fragment>", "  gl_FragColor.rgb = throughAir(gl_FragColor.rgb, vWorld);\n  #include <tonemapping_fragment>")
      .replace("float fogAmount = fogOver(distanceToCamera);", "float fogAmount = 0.0;");
    mesh.material = new THREE.ShaderMaterial({ uniforms: Object.assign({}, material.uniforms, air.uniforms, own), vertexShader: openWater(material.vertexShader), fragmentShader: fragment, defines: Object.assign({}, material.defines), side: THREE.DoubleSide });
    old.dispose();
  }

  // Lets the lamps of the scene light the mirror picture too, and turns the sun's glints
  // on the water to where the sun stands here.
  function light(scene) {
    scene.traverse((object) => {
      if (object.isLight === true) {
        object.layers.enable(MIRROR_LAYER);
      }
    });
  }

  // Finds the pond's water, puts it and its splashing at a wall away, and follows its
  // quality.
  function follow(scene) {
    if (source === null && scene !== null) {
      scene.traverse((object) => {
        if (object !== mesh && object.name === "water-surface") {
          source = object;
        }
      });
      if (source !== null) {
        source.updateWorldMatrix(true, false);
        mesh.position.y = source.matrixWorld.elements[13];
        light(scene);
      }
    }
    if (source === null) {
      return;
    }
    source.visible = false;
    const wanted = source.material[0];
    if (mesh.material.isShaderMaterial !== true || JSON.stringify(mesh.material.defines) !== JSON.stringify(wanted.defines)) {
      takeMaterial(wanted);
    }
  }

  return {
    mesh,
    eye: seen,
    follow,
    dispose() {
      mirror.target.dispose();
    },
  };
}
