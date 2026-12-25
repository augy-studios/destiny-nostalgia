// Explore: the methane sea of the Sinking Docks: dark green, with swells far higher than
// a pond's, foam where it breaks on the legs of the rigs, and mist over it.
//
// The pond's own water stays in charge: its waves are made higher and wider here, so
// that rain rings, wakes and orbs all go up and down with the same sea. What is drawn is
// a round net of its own that goes along with the eye, out to where the mist hides it.

import { countFor } from "../../fishing/scene-parts.js";
import { WATER_LOOKS } from "../../fishing/scene-water.js";
import { SHADE_CODE } from "./sinking-docks-around-look.js";
import { BOX, SEA_LEVEL, SHIFT, SUN_WAY, SWELLS } from "./sinking-docks-around-plan.js";

// The pond's oval has to reach round the whole map, or its waves would lie still outside.
const WIDE_CENTRE = [0, -400];
const WIDE_RADII = [4000, 4000];

// For the spray: where the longest swell stands at a place, and how high the sea is.
const SWELL_CODE = [
  "uniform float uWaterTime;",
  "uniform float uWaterWaveScale;",
  "uniform vec4 uWaterSwellA;",
  "uniform vec4 uWaterSwellB;",
  "float phaseOf(vec2 point, vec4 wave) {",
  "  float waveNumber = 6.2831853 / wave.z;",
  "  return waveNumber * dot(normalize(wave.xy), point) - sqrt(9.8 * waveNumber) * 0.6 * uWaterTime;",
  "}",
  "float swellPhase(vec2 point) {",
  "  return phaseOf(point, uWaterSwellA);",
  "}",
  "float swellHeight(vec2 point) {",
  "  return " + SEA_LEVEL.toFixed(1) + " + uWaterWaveScale * (uWaterSwellA.w * sin(phaseOf(point, uWaterSwellA)) + uWaterSwellB.w * sin(phaseOf(point, uWaterSwellB)));",
  "}",
].join("\n");

// Turns the pond's small waves into swells of the open sea, for everything that asks how
// high the water stands. Returns a function that turns them back.
function raiseWaves(uniforms) {
  const look = WATER_LOOKS["sinking-docks"];
  const oldSwell = look.swell.slice();
  const oldCentre = look.pondCentre.slice();
  const oldRadii = look.pondRadii.slice();
  look.swell.splice(0, 3, SWELLS[0], SWELLS[1], SWELLS[2]);
  look.pondCentre.splice(0, 2, WIDE_CENTRE[0], WIDE_CENTRE[1]);
  look.pondRadii.splice(0, 2, WIDE_RADII[0], WIDE_RADII[1]);
  [uniforms.uWaterSwellA, uniforms.uWaterSwellB, uniforms.uWaterSwellC].forEach((uniform, index) => {
    uniform.value.set(SWELLS[index]);
  });
  uniforms.uPondCentre.value.set(WIDE_CENTRE[0], WIDE_CENTRE[1]);
  uniforms.uPondRadii.value.set(WIDE_RADII[0], WIDE_RADII[1]);
  return function calmWaves() {
    look.swell.splice(0, 3, oldSwell[0], oldSwell[1], oldSwell[2]);
    look.pondCentre.splice(0, 2, oldCentre[0], oldCentre[1]);
    look.pondRadii.splice(0, 2, oldRadii[0], oldRadii[1]);
  };
}

// A round net: small meshes in the middle, wide ones at the edge.
function makeNet(THREE, quality) {
  const around = countFor(quality, 144, 100, 54);
  const reaches = [0];
  const least = countFor(quality, 1, 1.4, 2.2);
  while (reaches[reaches.length - 1] < 2400) {
    const last = reaches[reaches.length - 1];
    reaches.push(last + Math.max(least, last * 6.5 / around));
  }
  const positions = [0, 0, 0];
  const indices = [];
  for (let ring = 1; ring < reaches.length; ring += 1) {
    for (let step = 0; step < around; step += 1) {
      const angle = (step + (ring % 2) * 0.5) / around * Math.PI * 2;
      positions.push(Math.cos(angle) * reaches[ring], 0, Math.sin(angle) * reaches[ring]);
    }
  }
  for (let step = 0; step < around; step += 1) {
    indices.push(0, 1 + (step + 1) % around, 1 + step);
  }
  for (let ring = 1; ring < reaches.length - 1; ring += 1) {
    const inner = 1 + (ring - 1) * around;
    const outer = inner + around;
    for (let step = 0; step < around; step += 1) {
      const next = (step + 1) % around;
      if (ring % 2 === 1) {
        indices.push(inner + step, inner + next, outer + next, inner + step, outer + next, outer + step);
      } else {
        indices.push(inner + step, inner + next, outer + step, inner + next, outer + next, outer + step);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1));
  return geometry;
}

// Paints where the sea is broken into foam: round every leg, a torn ring with a tail
// away from the wind.
export function paintFoamMap(THREE, legs, random) {
  const wide = 512;
  const step = (BOX.toX - BOX.fromX) / wide;
  const high = Math.round((BOX.toZ - BOX.fromZ) / step);
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = high;
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#000000";
  pen.fillRect(0, 0, wide, high);
  pen.globalCompositeOperation = "lighter";
  for (const leg of legs) {
    for (let blot = 0; blot < 5; blot += 1) {
      const away = blot * (1.1 + random() * 0.6);
      const x = (leg.x + SWELLS[0][0] * away - BOX.fromX) / step;
      const y = (leg.z + SWELLS[0][1] * away - BOX.fromZ) / step;
      const size = (leg.radius + 2.6 + blot * 0.9) / step;
      const shade = pen.createRadialGradient(x, y, 0, x, y, size);
      const light = 0.36 - blot * 0.06;
      shade.addColorStop(0, "rgba(255, 255, 255, " + light + ")");
      shade.addColorStop(Math.min(0.8, leg.radius / (leg.radius + 2.6)), "rgba(255, 255, 255, " + light + ")");
      shade.addColorStop(1, "rgba(255, 255, 255, 0)");
      pen.fillStyle = shade;
      pen.fillRect(x - size, y - size, size * 2, size * 2);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

// Builds the sea in place of the pond's water, which it finds in `scene`.
export function makeSea(THREE, { scene, quality, air, shadeMap, foamMap }) {
  let source = null;
  scene.traverse((object) => {
    if (object.name === "water-surface") {
      source = object;
    }
  });
  source.updateWorldMatrix(true, false);
  const first = source.material[0];
  const calmWaves = raiseWaves(first.uniforms);
  const mesh = new THREE.Mesh(makeNet(THREE, quality), new THREE.MeshBasicMaterial());
  mesh.name = "around-sea";
  mesh.position.y = source.matrixWorld.elements[13];
  mesh.frustumCulled = false;
  // Where the eye was in the last picture; the net goes along with it.
  const eye = new THREE.Vector3(0, 30, SHIFT);
  mesh.onBeforeRender = function follow(renderer, drawnScene, camera) {
    eye.setFromMatrixPosition(camera.matrixWorld);
  };
  const own = { shadeMap: { value: shadeMap }, foamMap: { value: foamMap }, uSunDirection: { value: new THREE.Vector3(SUN_WAY[0], SUN_WAY[1], SUN_WAY[2]) } };

  // The pond's shaders without its shore and its wall.
  function openWater(shader) {
    return shader
      .replace("float waterShoreDistance(vec2 point) {", "float waterShoreDistance(vec2 point) {\n  return 40.0;")
      .replace("float waterNearShore(vec2 point) {", "float waterNearShore(vec2 point) {\n  return 0.0;")
      .replace(/waterWallWave\(point, (\w+), (\w+), (\w+)\);/g, "$1 = 0.0;\n  $2 = vec2(0.0);\n  $3 = 0.0;");
  }

  // Makes the sea's material out of the pond's.
  function takeMaterial(material) {
    const old = mesh.material;
    const vertex = openWater(material.vertexShader)
      // Far away the net is too wide for the shorter swells, so the sea lies flat there.
      .replace("  vFlat = world.xz;", "  displacement *= smoothstep(1500.0, 260.0, length(world.xz - cameraPosition.xz));\n  vFlat = world.xz;");
    const fragment = air.code + SHADE_CODE + "uniform sampler2D foamMap;\n" + openWater(material.fragmentShader)
      .replace("  normal = normalize(normal);", [
        // Rough water on the swells: three nets of ripples, the finest only near by.
        "  float seaRough = clamp(uWaterWaveScale * 0.36, 0.3, 1.4);",
        "  vec2 firstRipple = texture2D(noiseMap, point * vec2(0.021, 0.034) + uWaterTime * vec2(0.0047, 0.0062)).rg - 0.5;",
        "  vec2 nextRipple = texture2D(noiseMap, point.yx * vec2(0.083, 0.061) - uWaterTime * vec2(0.011, 0.008)).br - 0.5;",
        "  vec2 lastRipple = texture2D(noiseMap, point * vec2(0.31, 0.27) + uWaterTime * vec2(-0.03, 0.024)).rg - 0.5;",
        "  float nearRipple = smoothstep(70.0, 12.0, distanceToCamera);",
        "  normal.xz *= smoothstep(1300.0, 160.0, distanceToCamera);",
        "  normal.xz += (firstRipple * 0.52 + nextRipple * 0.44 * smoothstep(420.0, 60.0, distanceToCamera) + lastRipple * 0.3 * nearRipple) * (0.45 + 0.5 * seaRough);",
        "  normal = normalize(normal);",
        "  if (!gl_FrontFacing) {",
        "    normal.y = -normal.y;",
        "  }",
        "  vec4 overSea = shadeAt(point);",
        "  float underDeck = smoothstep(2.0, 9.0, overSea.g);",
        "  float seaSun = 1.0 - smoothstep(0.0, 3.0, overSea.r);",
      ].join("\n"))
      .replace("  vec3 skyColour = mirroredSky(normalize(mirrored), vWorld);", [
        "  vec3 mirrorWay = normalize(mirrored);",
        "  float mirrorUp = clamp(mirrorWay.y, 0.0, 1.0);",
        // The mirrored cloud is only bright patches; low down it is the mist.
        "  float patches = texture2D(noiseMap, mirrorWay.xz / (mirrorWay.y + 0.3) * 0.17 + 0.2).r;",
        "  vec3 mirroredAir = mix(airAt(mirrorWay, 20.0 + 60.0 * mirrorUp), vec3(0.22, 0.46, 0.47), smoothstep(0.05, 0.6, mirrorUp));",
        "  mirroredAir = mix(mirroredAir, vec3(0.74, 0.9, 0.84), 0.4 * smoothstep(0.5, 0.68, patches) * smoothstep(0.04, 0.3, mirrorUp));",
        "  mirroredAir = mix(mirroredAir, vec3(0.03, 0.06, 0.05), 0.8 * smoothstep(0.75, 0.95, mirrorUp));",
        "  vec3 skyColour = showInWeather(mirroredAir, 0.85);",
        "  skyColour = mix(skyColour, vec3(0.008, 0.017, 0.014), underDeck * (0.55 + 0.4 * smoothstep(0.0, 0.3, mirrorUp)));",
        "  fresnel *= 0.55 * mix(1.0, 0.72, smoothstep(200.0, 700.0, distanceToCamera)) * mix(1.0, 0.45, underDeck);",
      ].join("\n"))
      .replace("  vec3 colour = mix(body, skyColour, fresnel);", [
        // Dark bottle green, lighter where light comes through a crest.
        "  float crestShare = clamp(vHeight / (1.5 * uWaterWaveScale), -1.0, 1.0);",
        "  body = mix(vec3(0.0035, 0.0175, 0.0195), vec3(0.01, 0.052, 0.056), smoothstep(-0.5, 1.0, crestShare));",
        "  body += vec3(0.012, 0.062, 0.046) * pow(max(0.0, crestShare), 2.0) * max(0.0, dot(toCamera, -normalize(vec3(sunWay.x, 0.2, sunWay.z)))) * (0.4 + 0.6 * seaSun);",
        "  body *= dayLight * mix(1.0, 0.45, underDeck) * (0.72 + 0.28 * seaSun);",
        "  vec3 colour = mix(body, skyColour, fresnel);",
      ].join("\n"))
      .replace("  foam = clamp(foam, 0.0, 1.0);", [
        // White water: thin lace that hangs together in long threads, thicker on the
        // backs of the crests and round the legs of the rigs.
        "  vec2 legSpot = vec2((point.x - (" + BOX.fromX.toFixed(1) + ")) / " + (BOX.toX - BOX.fromX).toFixed(1) + ", 1.0 - (point.y - (" + (BOX.fromZ + SHIFT).toFixed(1) + ")) / " + (BOX.toZ - BOX.fromZ).toFixed(1) + ");",
        "  float atLeg = 0.0;",
        "  if (legSpot.x > 0.0 && legSpot.x < 1.0 && legSpot.y > 0.0 && legSpot.y < 1.0) {",
        "    atLeg = texture2D(foamMap, legSpot).r;",
        "  }",
        "  vec2 drifting = point + vec2(displacementShare(point), 0.0) + 2.4 * (texture2D(noiseMap, point * 0.013 + uWaterTime * 0.0016).rg - 0.5);",
        "  float wideWeb = 1.0 - abs(texture2D(noiseMap, drifting * 0.027 + uWaterTime * 0.0011).r * 2.0 - 1.0);",
        "  float fineWeb = 1.0 - abs(texture2D(noiseMap, drifting * 0.105 - uWaterTime * 0.0026).r * 2.0 - 1.0);",
        "  float bubbles = texture2D(noiseMap, drifting * 0.13).g;",
        "  float web = smoothstep(0.74, 0.98, wideWeb) * 0.55 + smoothstep(0.7, 0.98, fineWeb) * 0.6;",
        "  float whereFoam = smoothstep(0.4, 0.68, texture2D(noiseMap, point * 0.0052 + uWaterTime * 0.0009).r + 0.2 * crestShare + 0.1 * (uWaterWaveScale - 1.0));",
        "  float seaFoam = web * whereFoam * (0.16 + 0.44 * smoothstep(0.1, 0.9, crestShare)) * mix(0.55, 1.1, bubbles);",
        // In a storm the crests themselves turn over.
        "  float breaking = smoothstep(0.62, 0.95, crestShare + 0.35 * (wideWeb - 0.5)) * smoothstep(1.6, 3.2, uWaterWaveScale);",
        "  seaFoam = max(seaFoam, breaking * smoothstep(0.35, 0.75, fineWeb * 0.6 + bubbles * 0.4));",
        "  float surging = 0.55 + 0.45 * sin(uWaterTime * 0.9 + point.x * 0.21 + point.y * 0.17);",
        "  float legFoam = min(1.0, atLeg * 1.5) * smoothstep(1.12 - atLeg * 0.6 - 0.16 * surging, 1.5 - atLeg * 0.6, fineWeb * 0.75 + bubbles * 0.6);",
        "  seaFoam = max(seaFoam, legFoam * 1.1);",
        "  seaFoam *= smoothstep(900.0, 90.0, distanceToCamera) * mix(1.0, 0.6, smoothstep(40.0, 120.0, cameraPosition.y));",
        "  colour = mix(colour, showInWeather(vec3(0.36, 0.71, 0.74), 0.3) * mix(1.0, 0.24, underDeck), clamp(seaFoam, 0.0, 0.86));",
        "  foam = clamp(foam, 0.0, 1.0);",
      ].join("\n"))
      .replace("void main() {", "float displacementShare(vec2 point) {\n  return uWaterSwellA.w * uWaterWaveScale * cos(6.2831853 / uWaterSwellA.z * dot(normalize(uWaterSwellA.xy), point) - sqrt(9.8 * 6.2831853 / uWaterSwellA.z) * 0.6 * uWaterTime);\n}\nvoid main() {")
      .replace("uSunColour * uGlint * (pow(sunFacing, 900.0) * 2.2 + pow(sunFacing, 80.0) * 0.12)", "vec3(0.75, 0.95, 0.86) * dayLight * seaSun * (1.0 - dayHaze) * (pow(sunFacing, 420.0) * 0.5 + pow(sunFacing, 60.0) * 0.07)")
      .replace("  #include <tonemapping_fragment>", "  gl_FragColor.rgb = throughAir(gl_FragColor.rgb, vWorld);\n  #include <tonemapping_fragment>")
      .replace("float fogAmount = fogOver(distanceToCamera);", "float fogAmount = 0.0;");
    mesh.material = new THREE.ShaderMaterial({ uniforms: Object.assign({}, material.uniforms, air.uniforms, own), vertexShader: vertex, fragmentShader: fragment, defines: Object.assign({}, material.defines), side: THREE.DoubleSide });
    old.dispose();
  }

  // Keeps the pond's own water away, the net under the eye, and the pond's quality.
  function follow() {
    source.visible = false;
    mesh.position.x = eye.x;
    mesh.position.z = eye.z;
    const wanted = source.material[0];
    if (mesh.material.isShaderMaterial !== true || JSON.stringify(mesh.material.defines) !== JSON.stringify(wanted.defines)) {
      takeMaterial(wanted);
    }
  }

  follow();
  const shared = first.uniforms;
  return {
    mesh,
    eye,
    follow,
    swellCode: SWELL_CODE,
    uniforms: { uWaterTime: shared.uWaterTime, uWaterWaveScale: shared.uWaterWaveScale, uWaterSwellA: shared.uWaterSwellA, uWaterSwellB: shared.uWaterSwellB },
    dispose() {
      calmWaves();
      source.visible = true;
    },
  };
}
