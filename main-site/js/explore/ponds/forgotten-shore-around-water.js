// Explore: the sea and the creek of the Forgotten Shore (see
// forgotten-shore-around.js): one wide sheet in the pond's own water material,
// which keeps its ripples, its rain and the rings round the orbs. New is what
// lies under it, read from the shade's picture: brown shallows over the sand, a
// green slope, the dark deep, and a thin wash where it meets the beach.

import { countFor } from "../../fishing/scene-parts.js";
import { AIR_GLSL, NOISE_GLSL, SHADE_GLSL } from "./forgotten-shore-around-look.js";
import { WATER } from "./forgotten-shore-around-plan.js";
import { SHADE_BOX } from "./forgotten-shore-around-shade.js";

// The sea ends under the hills.
const REACH = 2060;

const HEAD = [
  SHADE_GLSL,
  NOISE_GLSL,
  AIR_GLSL,
  // How deep the water is at a place; off the picture it is deep.
  "float bedUnder(vec2 spot) {",
  "  vec2 share = (spot - vec2(" + SHADE_BOX.left.toFixed(1) + ", " + SHADE_BOX.far.toFixed(1) + ")) / vec2(" + SHADE_BOX.wide.toFixed(1) + ", " + SHADE_BOX.deep.toFixed(1) + ");",
  "  vec2 rim = min(share, 1.0 - share);",
  "  float inside = smoothstep(0.0, 0.04, min(rim.x, rim.y));",
  "  return mix(8.0, " + WATER.toFixed(1) + " - texture2D(shadeMap, share).b, inside);",
  "}",
].join("\n");

const BODY = [
  "  float under = max(0.0, bedUnder(point) + (swell(point * 0.9) - 0.5) * 0.08);",
  "  vec2 lit = sunAt(vec3(point.x, 0.0, point.y));",
  "  float bright = mix(0.42, 1.0, lit.x);",
  "  // Ripples of sand on the bed of the creek.",
  "  float rippled = 0.5 + 0.5 * sin(dot(point, vec2(1.6, 6.2)) + 5.0 * swell(point * 0.8) + 2.0 * swell(point * 2.6));",
  "  rippled *= smoothstep(0.7, 0.1, under) * smoothstep(44.0, 10.0, distanceToCamera);",
  "  vec3 sandBed = (0.78 + 0.75 * rippled) * mix(vec3(0.150, 0.098, 0.062), vec3(0.085, 0.060, 0.044), swell(point * 2.3) * 0.6 + swell(point * 0.6) * 0.4) * bright;",
  "  vec3 green = vec3(0.026, 0.054, 0.056) * bright;",
  "  vec3 deep = vec3(0.018, 0.052, 0.058);",
  // Looking straight down one sees deeper than looking across.
  "  float path = under / max(0.22, toCamera.y);",
  "  vec3 lies = mix(sandBed, green, 1.0 - exp(-path * mix(0.30, 0.75, smoothstep(0.35, 1.2, under))));",
  "  lies = mix(lies, deep, 1.0 - exp(-path * 0.13));",
  // Broad streaks of rough and smooth water, as the wind draws them.
  "  float streak = drift(vec2(point.x * 0.011, point.y * 0.03) + 4.0);",
  "  skyColour *= mix(0.84, 1.08, smoothstep(0.35, 0.65, streak)) * mix(0.55, 1.0, lit.y * (0.4 + 0.6 * lit.x));",
  // The banks and hulls stand in the creek's mirror: darker near the shore.
  "  float banked = smoothstep(3.0, 0.4, under) * smoothstep(60.0, 20.0, distanceToCamera);",
  "  skyColour = mix(skyColour, skyColour * vec3(0.62, 0.72, 0.84), 0.6 * banked);",
  "  fresnel = max(fresnel, 0.46 * smoothstep(0.50, 0.78, swell(point * vec2(1.3, 3.4) + vec2(uWaterTime * 0.25, uWaterTime * 0.5)) * 0.6 + swell(point * vec2(3.1, 7.3) - uWaterTime * 0.4) * 0.4) * smoothstep(60.0, 12.0, distanceToCamera));",
  "  vec3 colour = mix(lies, skyColour, fresnel);",
  // The pale haze that lies on the bay.
  "  colour = mix(colour, mix(skyColour, airTone(uFogColour, distanceToCamera), 0.6) * vec3(0.76, 0.94, 0.97), smoothstep(30.0, 420.0, distanceToCamera) * 0.72);",
  // Light that glitters on the open sea, thickest under the sun.
  "  vec2 facet = point * vec2(0.8, 2.6) + vec2(uWaterTime * 0.5, uWaterTime * 0.9);",
  "  float sparkle = swell(facet) * swell(facet.yx * 2.1 - uWaterTime * 0.7);",
  "  float towardsSun = max(0.0, dot(normalize(vec3(-toCamera.x, 0.0, -toCamera.z)), normalize(vec3(uSunDirection.x, 0.0, uSunDirection.z))));",
  "  float glitter = smoothstep(0.40, 0.80, sparkle) * smoothstep(0.38, 0.62, streak) * smoothstep(1.2, 4.0, under);",
  "  glitter *= smoothstep(12.0, 50.0, distanceToCamera) * smoothstep(520.0, 160.0, distanceToCamera) * smoothstep(0.55, 0.1, toCamera.y);",
  "  colour += uSunColour * glitter * (0.12 + 0.42 * pow(towardsSun, 5.0)) * lit.x * (1.0 - 0.8 * uRain);",
  // A thin line of wash that comes and goes along the sand.
  "  float surge = 0.12 + 0.10 * sin(uWaterTime * 0.7 + point.x * 0.11 + point.y * 0.07 + 5.0 * swell(point * 0.08));",
  "  float wash = smoothstep(surge + 0.03, surge, under) * smoothstep(surge - 0.08, surge - 0.01, under);",
  "  wash *= smoothstep(0.35, 0.62, swell(point * 3.1 + uWaterTime * 0.05));",
  "  colour = mix(colour, uFoam * bright, wash * 0.2 * smoothstep(4.0, 12.0, length(vec2(point.x + 8.0, max(0.0, -40.0 - point.y) * 0.4))) * smoothstep(120.0, 30.0, distanceToCamera));",
].join("\n");

// The grid lines of the sea along one axis: even round the shore, then wider.
function seaLines(from, to, cell, least, most) {
  const lines = [];
  for (let line = from; line < to; line += cell) {
    lines.push(line);
  }
  lines.push(to);
  let step = cell;
  while (lines[lines.length - 1] < most) {
    step *= 1.3;
    lines.push(Math.min(most, lines[lines.length - 1] + step));
  }
  step = cell;
  while (lines[0] > least) {
    step *= 1.3;
    lines.unshift(Math.max(least, lines[0] - step));
  }
  return lines;
}

// Whether any of a cell of the sea lies over land that is under water.
function isWet(ground, left, right, near, far) {
  const steps = Math.min(8, Math.max(2, Math.ceil((right - left) / 14)));
  for (let across = 0; across <= steps; across += 1) {
    for (let back = 0; back <= 3; back += 1) {
      if (ground.heightAt(left + (right - left - 0.01) * across / steps, near + (far - near - 0.01) * back / 3) < WATER + 0.5) {
        return true;
      }
    }
  }
  return false;
}

// Makes the sheet. Returns { mesh, follow(scene) }: follow() finds the pond's own
// water once it is there, puts it away and keeps up with its quality.
export function makeSea(THREE, quality, ground, shadeMap) {
  const cell = countFor(quality, 3.6, 5.6, 11);
  const xs = seaLines(-120, 130, cell, -REACH, REACH);
  const zs = seaLines(-250, 30, cell, -REACH, 60);
  const positions = [];
  const indices = [];
  for (const pointZ of zs) {
    for (const pointX of xs) {
      positions.push(pointX, 0, pointZ);
    }
  }
  for (let row = 0; row < zs.length - 1; row += 1) {
    for (let column = 0; column < xs.length - 1; column += 1) {
      if (Math.hypot((xs[column] + xs[column + 1]) / 2, (zs[row] + zs[row + 1]) / 2) > REACH + 80 || !isWet(ground, xs[column], xs[column + 1], zs[row], zs[row + 1])) {
        continue;
      }
      const here = row * xs.length + column;
      indices.push(here, here + xs.length, here + 1, here + 1, here + xs.length, here + xs.length + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  mesh.name = "around-lake";
  mesh.frustumCulled = false;
  let source = null;

  // Makes the material out of the pond's own, whose shore it leaves out.
  function takeMaterial(material) {
    const old = mesh.material;
    function openWater(shader) {
      return shader
        .replace(/float waterShoreDistance\(vec2 point\) \{/, "float waterShoreDistance(vec2 point) {\n  return 40.0;")
        .replace(/float waterNearShore\(vec2 point\) \{/, "float waterNearShore(vec2 point) {\n  return 0.0;");
    }
    const fragment = openWater(material.fragmentShader)
      .replace("void main() {", HEAD + "\nvoid main() {")
      .replace("  vec3 colour = mix(body, skyColour, fresnel);", BODY)
      .replace("  float fogAmount = fogOver(distanceToCamera);", "  float fogAmount = max(fogOver(distanceToCamera), rimOver(vWorld));")
      .replace("  vec3 fogColour = linearToOutputTexel(vec4(uFogColour, 1.0)).rgb;", "  vec3 fogColour = linearToOutputTexel(vec4(uFogColour, 1.0)).rgb * mix(1.0, 1.04, rimOver(vWorld));");
    mesh.material = new THREE.ShaderMaterial({ uniforms: Object.assign({ shadeMap }, material.uniforms), vertexShader: openWater(material.vertexShader), fragmentShader: fragment, defines: Object.assign({}, material.defines), side: THREE.DoubleSide });
    old.dispose();
  }

  function follow(scene) {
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
  }
  return { mesh, follow };
}
