// Explore: the clear blue lake of the Valley, in Eternity. It is the pond's own
// water (js/fishing/scene-water.js), with its ripples, rings and wakes, on a sheet as
// large as the real lake. You see the white bed through it, blue with depth, and
// it mirrors what truly stands round it: the cliffs, the wreck, the planet and the
// star are drawn a second time from under the surface, small, whenever the lake is
// in sight.

import { countFor } from "../../fishing/scene-parts.js";
import { shownCode } from "../../fishing/scene-paintings.js";
import { smoothStep } from "../../fishing/scene-terrain.js";
import { TO_LIGHT_GLSL } from "./valley-eternity-around-look.js";
import { LAKE_LEVEL, SLAB, insideOutline } from "./valley-eternity-around-plan.js";

// What the lake mirrors is drawn on this layer as well.
export const MIRROR_LAYER = 3;
// The part of the map the lake lies in, and the range of heights its bed has.
const BOX = { fromX: -66, toX: 32, fromZ: -112, toZ: 100 };
const BED = { lowest: -4.4, highest: 1 };

// The bed's height as a picture, one pixel for each metre.
function drawBed(THREE, land) {
  const columns = BOX.toX - BOX.fromX;
  const rows = BOX.toZ - BOX.fromZ;
  const bytes = new Uint8Array(columns * rows * 4);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const height = land.heightAt(BOX.fromX + column + 0.5, BOX.fromZ + row + 0.5);
      const spot = (row * columns + column) * 4;
      bytes[spot] = Math.round(Math.min(1, Math.max(0, (height - BED.lowest) / (BED.highest - BED.lowest))) * 255);
      bytes[spot + 3] = 255;
    }
  }
  const picture = new THREE.CanvasTexture({ data: bytes, width: columns, height: rows });
  picture.isDataTexture = true;
  picture.flipY = false;
  picture.generateMipmaps = false;
  picture.minFilter = THREE.LinearFilter;
  picture.magFilter = THREE.LinearFilter;
  picture.needsUpdate = true;
  return picture;
}

// The sheet of the lake: squares wherever water stands.
function makeSheet(THREE, land, cell) {
  const positions = [];
  const indices = [];
  const columns = Math.ceil((BOX.toX - BOX.fromX) / cell);
  const rows = Math.ceil((BOX.toZ - BOX.fromZ) / cell);
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      positions.push(BOX.fromX + column * cell, 0, BOX.fromZ + row * cell);
    }
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const left = BOX.fromX + column * cell;
      const near = BOX.fromZ + row * cell;
      let lowest = Infinity;
      for (let across = 0; across <= 4; across += 1) {
        for (let back = 0; back <= 4; back += 1) {
          lowest = Math.min(lowest, land.heightAt(left + (cell * across) / 4, near + (cell * back) / 4));
        }
      }
      if (lowest > LAKE_LEVEL + 0.05 || insideOutline(SLAB, left + cell / 2, near + cell / 2) > cell) {
        continue;
      }
      const here = row * (columns + 1) + column;
      indices.push(here, here + columns + 1, here + 1, here + 1, here + columns + 1, here + columns + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

// What is told the water's own shader, in front of it.
function mirrorCode(settings) {
  const code = shownCode(settings).replace(/hazeColour/g, "mirrorHazeColour");
  return code + TO_LIGHT_GLSL + `
  uniform sampler2D mirrorPicture;
  uniform sampler2D bedPicture;
  uniform vec2 mirrorSize;
  uniform float hasMirror;
  float bedDepth(vec2 place) {
    vec2 spot = (place - vec2(${BOX.fromX.toFixed(1)}, ${BOX.fromZ.toFixed(1)})) / vec2(${(BOX.toX - BOX.fromX).toFixed(1)}, ${(BOX.toZ - BOX.fromZ).toFixed(1)});
    float height = ${BED.lowest.toFixed(2)} + ${(BED.highest - BED.lowest).toFixed(2)} * texture2D(bedPicture, spot).r;
    return ${LAKE_LEVEL.toFixed(2)} - height;
  }
`;
}

// Replaces a piece of a shader, and says so if it isn't there any more.
function swap(shader, from, to) {
  if (!shader.includes(from)) {
    console.warn("valley-eternity-around-water: the water's shader has changed near", from);
    return shader;
  }
  return shader.replace(from, to);
}

// The pond's water shader made ready for this lake: no shore of the pond's own, the
// true depth, the true mirror.
function changeFragment(settings, fragment) {
  let shader = openWater(fragment);
  shader = swap(shader, "void main() {", mirrorCode(settings) + "void main() {");
  shader = swap(shader, "vec3 skyColour = mirroredSky(normalize(mirrored), vWorld);", `
  vec2 mirrorSpot = gl_FragCoord.xy / mirrorSize;
  vec3 flatNormal = (viewMatrix * vec4(normal - vec3(0.0, 1.0, 0.0), 0.0)).xyz;
  mirrorSpot += flatNormal.xy * vec2(0.42, 0.95) * (0.35 + 0.65 * smoothstep(1.5, 14.0, distanceToCamera));
  vec3 skyColour = mix(undoTone(toLight(vec3(0.16, 0.33, 0.58))), texture2D(mirrorPicture, clamp(mirrorSpot, 0.002, 0.998)).rgb, hasMirror);
  skyColour = min(skyColour, undoTone(vec3(0.62, 0.74, 0.86)));`);
  shader = swap(shader, "float depth = uMaxDepth * (1.0 - exp(-max(shoreIn, 0.0) * 0.45));", "float depth = max(bedDepth(point), 0.0);");
  // Clear water: turquoise over the white shoals, a deeper blue further out.
  shader = swap(shader, "vec3 colour = mix(body, skyColour, fresnel);", `
  float through = depth * (0.55 + 0.45 / max(abs(toCamera.y), 0.22));
  vec3 clearBlue = mix(vec3(0.58, 0.85, 0.93), vec3(0.44, 0.76, 0.89), smoothstep(0.2, 3.0, through));
  clearBlue = mix(clearBlue, vec3(0.27, 0.59, 0.81), smoothstep(3.0, 11.0, through));
  // Toward the slab the lake is a deep blue, by the wreck a bright one.
  clearBlue = mix(clearBlue, vec3(0.155, 0.435, 0.745), smoothstep(-46.0, -20.0, point.y) * smoothstep(0.5, 0.16, toCamera.y) * smoothstep(0.1, 1.2, through));
  clearBlue *= 0.97 + 0.05 * (waterNoise(point * 0.23 + 5.0) - 0.5);
  body = undoTone(mix(toLight(clearBlue) * dayLight, mirrorHazeColour, dayHaze * 0.7) * (1.0 + dayFlash * 0.5));
  body *= 1.0 - shadow * uFishShadowOpacity;
  float seen = 0.03 + 0.97 * pow(max(1.0 - max(dot(normal, toCamera), 0.0), 0.0), 4.0);
  fresnel = min(seen, 0.86);
  vec3 colour = mix(body, skyColour, fresnel);
  // A thin bright line where it touches stone and sand.
  float touch = smoothstep(0.10, 0.0, depth + (waterNoise(point * 3.1 + uWaterTime * 0.22) - 0.5) * 0.09);
  colour = mix(colour, undoTone(toLight(vec3(0.80, 0.92, 0.97)) * dayLight), touch * 0.5);`);
  shader = swap(shader, "float alpha = mix(1.0, cover, shore.w);", `
  float dim = 1.0 - exp(-through * 0.8);
  float alpha = clamp(max(max(dim, fresnel), max(foam, touch * 0.55)), 0.0, 1.0);
  alpha *= smoothstep(-0.05, 0.03, bedDepth(point) + (waterNoise(point * 2.3) - 0.5) * 0.05);`);
  return shader;
}

// Takes the pond's own shore and wall out of its water.
function openWater(shader) {
  return shader
    .replace(/float waterShoreDistance\(vec2 point\) \{/, "float waterShoreDistance(vec2 point) {\n  return 40.0;")
    .replace(/float waterNearShore\(vec2 point\) \{/, "float waterNearShore(vec2 point) {\n  return 0.0;")
    .replace(/(void waterWallWave\(vec2 \w+, out float (\w+), out vec2 (\w+), out float (\w+)\) \{)/, "$1\n  $2 = 0.0;\n  $3 = vec2(0.0);\n  $4 = 0.0;\n  return;");
}

// Makes the lake. `day` holds the weather's uniforms, `mirrorCut` the stone's uniform
// that leaves out what is under water. Returns { mesh, follow(scene), setSharing(flag),
// dispose() }; follow() keeps up with the pond's own water.
export function makeLake(THREE, { land, quality, settings, day, mirrorCut }) {
  const mesh = new THREE.Mesh(makeSheet(THREE, land, countFor(quality, 2.5, 3.5, 5)), new THREE.MeshBasicMaterial());
  mesh.name = "around-lake";
  const own = {
    mirrorPicture: { value: null },
    bedPicture: { value: drawBed(THREE, land) },
    mirrorSize: { value: new THREE.Vector2(1, 1) },
    hasMirror: { value: 0 },
    dayLight: day.dayLight,
    dayHaze: day.dayHaze,
    dayFlash: day.dayFlash,
    mirrorHazeColour: day.hazeColour,
  };
  const target = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType });
  own.mirrorPicture.value = target.texture;
  const mirrorCamera = new THREE.PerspectiveCamera();
  mirrorCamera.matrixAutoUpdate = false;
  mirrorCamera.matrixWorldAutoUpdate = false;
  mirrorCamera.layers.set(MIRROR_LAYER);
  // Everything upside down about the surface.
  const turnOver = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * LAKE_LEVEL, 0, 0, 1, 0, 0, 0, 0, 1);
  const size = new THREE.Vector2();
  // Above this height the lake shows its own blue, and nothing is drawn twice.
  const mirrorHeight = countFor(quality, 56, 13, 11);
  let share = countFor(quality, 0.6, 0.45, 0.34);
  let source = null;
  let isDrawing = false;

  // Draws what the lake mirrors, just before the lake itself is drawn.
  mesh.onBeforeRender = function drawMirror(renderer, scene, camera) {
    if (isDrawing) {
      return;
    }
    const before = renderer.getRenderTarget();
    if (before === null) {
      renderer.getDrawingBufferSize(size);
    } else {
      size.set(before.width, before.height);
    }
    own.mirrorSize.value.copy(size);
    own.hasMirror.value = 0;
    // From far up the lake shows its own blue, and from under it there is no mirror.
    const eyeHeight = camera.matrixWorld.elements[13];
    if (eyeHeight < LAKE_LEVEL + 0.02 || eyeHeight > mirrorHeight) {
      return;
    }
    const width = Math.max(8, Math.round(size.x * share));
    const height = Math.max(8, Math.round(size.y * share));
    if (target.width !== width || target.height !== height) {
      target.setSize(width, height);
    }
    mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);
    mirrorCamera.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    mirrorCamera.near = camera.near;
    mirrorCamera.far = camera.far;
    mirrorCamera.matrixWorld.multiplyMatrices(turnOver, camera.matrixWorld);
    mirrorCamera.matrixWorldInverse.copy(mirrorCamera.matrixWorld).invert();
    isDrawing = true;
    mirrorCut.value = 1;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, mirrorCamera);
    renderer.setRenderTarget(before);
    mirrorCut.value = 0;
    isDrawing = false;
    own.hasMirror.value = smoothStep(mirrorHeight, mirrorHeight * 0.7, eyeHeight);
  };

  // Makes the material out of the pond's own.
  function takeMaterial(material) {
    const old = mesh.material;
    mesh.material = new THREE.ShaderMaterial({
      uniforms: Object.assign({}, material.uniforms, own),
      vertexShader: openWater(material.vertexShader),
      fragmentShader: changeFragment(settings, material.fragmentShader),
      defines: Object.assign({}, material.defines),
      side: THREE.DoubleSide,
      transparent: true,
    });
    mesh.material.userData.surfaces = [own.bedPicture.value];
    old.dispose();
  }

  return {
    mesh,
    // Finds the pond's water once it is there, puts it away with the spray it throws
    // up along the pond's old edge, and follows its quality.
    follow(scene) {
      if (source === null && scene !== null) {
        scene.traverse(function look(object) {
          if (object !== mesh && object.isMesh === true && Array.isArray(object.material) && object.material[0].uniforms !== undefined && object.material[0].uniforms.uWaterTime !== undefined) {
            source = object;
          }
        });
        if (source !== null) {
          source.updateWorldMatrix(true, false);
          mesh.position.y = source.matrixWorld.elements[13];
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
    },
    // A smaller mirror on a device that turns out to be slow.
    setSmall() {
      share = Math.min(share, 0.3);
    },
    dispose() {
      target.dispose();
    },
  };
}
