// How light falls on Reestablish Power's town. All surfaces share one shader: a low warm sun with
// hard shadows (drawn once into a map, because the town doesn't move), soft shade under roofs and
// beside walls (from a second map, looking straight down), a few lamps in every room, sand that
// settles on things, dents read from the paint, and warm haze towards the horizon.

import { CABLE_SHADING } from "./reestablish-power-scene-cables.js";

// The way to the sun: low, from behind the players' left shoulder as they face the Spire.
export const SUN = [-0.6, 0.6, 0.45];
// How many lamps a room can have.
export const LAMP_COUNT = 6;
// The part of the town that the two maps cover: its middle and half its size, in metres.
const MAP_MIDDLE = [0, 0, 24];
const SUN_HALF = 64;
const SUN_DEPTH = 220;
const SKY_HALF = [44, 58];
const SKY_LOW = -8;

const HAZE = `
  uniform vec3 uSun;
  // The colour of the air in a direction: brightest low towards the sun.
  vec3 skyColour(vec3 way) {
    float high = clamp(way.y, 0.0, 1.0);
    vec3 colour = mix(vec3(0.86, 0.45, 0.2), vec3(0.14, 0.06, 0.044), pow(high, 0.5));
    float nearSun = max(0.0, dot(way, uSun));
    colour += vec3(0.8, 0.44, 0.19) * (pow(nearSun, 5.0) * 0.4 + pow(nearSun, 40.0) * 0.9);
    return colour;
  }
`;

const VERTEX = `
  attribute vec4 aTint;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec2 vUv;
  varying vec4 vTint;
  void main() {
    mat4 stand = modelMatrix;
    #ifdef USE_INSTANCING
      stand = modelMatrix * instanceMatrix;
    #endif
    vec4 place = stand * vec4(position, 1.0);
    vPlace = place.xyz;
    vNormal = mat3(stand) * normal;
    vUv = uv;
    vTint = aTint;
    gl_Position = projectionMatrix * viewMatrix * place;
  }
`;

const FRAGMENT = `
  uniform sampler2D uPaint;
  uniform sampler2D uNoise;
  uniform sampler2D uSunMap;
  uniform sampler2D uSkyMap;
  uniform mat4 uSunMatrix;
  uniform vec4 uSkyFrame;
  uniform vec2 uPaintStep;
  uniform float uDents;
  uniform float uShine;
  uniform float uLit;
  uniform float uSunShare;
  uniform float uAir;
  uniform vec3 uAirColour;
  uniform vec3 uSkyLight;
  uniform vec3 uGroundLight;
  uniform vec4 uLampPlace[${LAMP_COUNT}];
  uniform vec3 uLampColour[${LAMP_COUNT}];
  uniform vec4 uCliff;
  uniform float uBounce;
  uniform float uPower;
  #ifdef IS_CABLE
    ${CABLE_SHADING.start}
  #endif
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec2 vUv;
  varying vec4 vTint;
  ${HAZE}

  float brightness(vec3 colour) {
    return dot(colour, vec3(0.35, 0.5, 0.15));
  }

  // How much of the sun gets here, from 0 to 1.
  float sunAt(vec3 place, vec3 normal, float grain) {
    vec4 inMap = uSunMatrix * vec4(place + normal * SUN_LIFT, 1.0);
    vec2 spot = inMap.xy;
    if (spot.x < 0.01 || spot.y < 0.01 || spot.x > 0.99 || spot.y > 0.99) {
      return 1.0;
    }
    float depth = inMap.z * ${SUN_DEPTH.toFixed(1)} - 0.07;
    float total = 0.0;
    float turnBy = grain * 6.2831;
    for (int index = 0; index < SUN_TAPS; index++) {
      float angle = turnBy + float(index) * 2.39996;
      float far = sqrt((float(index) + 0.5) / float(SUN_TAPS)) * 0.0011;
      vec2 stored = texture2D(uSunMap, spot + vec2(cos(angle), sin(angle)) * far).rg;
      total += step(depth, stored.r + stored.g);
    }
    return total / float(SUN_TAPS);
  }

  // How much of the sky is seen from here: less beside walls, almost none under a roof.
  float openness(vec3 place, float grain) {
    vec2 spot = (place.xz - uSkyFrame.xy) * uSkyFrame.zw;
    if (spot.x < 0.02 || spot.y < 0.02 || spot.x > 0.98 || spot.y > 0.98) {
      return 1.0;
    }
    float hidden = 0.0;
    for (int index = 0; index < SKY_TAPS; index++) {
      float angle = grain * 6.2831 + float(index) * 2.39996;
      float far = 0.25 + 4.0 * float(index) / float(SKY_TAPS);
      float over = texture2D(uSkyMap, spot + vec2(cos(angle), sin(angle)) * far * uSkyFrame.zw).r + ${SKY_LOW.toFixed(1)} - place.y - 0.12;
      hidden += clamp(over / (0.35 + far * 0.8), 0.0, 1.0);
    }
    return 1.0 - 0.82 * hidden / float(SKY_TAPS);
  }

  void main() {
    vec3 normal = normalize(vNormal);
    vec4 painted = texture2D(uPaint, vUv);
    #ifdef IS_PLANT
      if (painted.a < 0.35) {
        discard;
      }
    #endif
    vec3 paint = painted.rgb;
    vec3 colour = paint * vTint.rgb;
    #ifdef IS_GLOW
      gl_FragColor = vec4(vTint.rgb, 1.0);
      return;
    #endif
    float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    #ifdef IS_CABLE
      // Shadows without grain: on something this smooth it shows as dots.
      grain = 0.35;
    #endif
    // Big soft patches, so that no paint repeats to the eye.
    vec3 wide = texture2D(uNoise, vPlace.xz * 0.021 + vPlace.yy * vec2(0.017, 0.031)).rgb;
    vec3 close = texture2D(uNoise, vPlace.xz * 0.23 + vPlace.yy * vec2(0.19, 0.27)).rgb;
    #ifdef IS_CABLE
      colour = vec3(0.8, 0.6, 0.235) * (0.72 + 0.5 * close.g);
    #endif
    colour *= 0.72 + 0.56 * wide.r;
    #ifdef IS_SPIRE
      // Paler than the dust in front of it.
      colour *= vec3(1.12, 1.3, 1.6);
    #endif
    #ifdef IS_ROCK
      // The cliffs that stand in the sun are bleached (09): their tint says so.
      colour = mix(colour, brightness(paint) * vec3(6.2, 4.3, 2.2), smoothstep(2.0, 4.0, vTint.g));
      // Grain and layers of its own, because you can come close to it.
      vec2 onRock = vec2(vPlace.x + vPlace.z, vPlace.y * 1.7);
      float layer = texture2D(uNoise, onRock * vec2(0.17, 0.06)).g;
      float grit = texture2D(uNoise, onRock * 0.7).b * 0.5 + texture2D(uNoise, onRock * 2.3 + 0.4).b * 0.5;
      colour *= (0.8 + 0.4 * layer) * (0.82 + 0.36 * grit);
    #endif

    #ifndef IS_PLANT
      // Dents and seams: the paint's light and dark tilt the surface.
      vec3 alongX = dFdx(vPlace);
      vec3 alongY = dFdy(vPlace);
      vec2 uvX = dFdx(vUv);
      vec2 uvY = dFdy(vUv);
      #ifdef HAS_DENTS
        float here = brightness(paint);
        float right = brightness(texture2D(uPaint, vUv + vec2(uPaintStep.x, 0.0)).rgb) - here;
        float over = brightness(texture2D(uPaint, vUv + vec2(0.0, uPaintStep.y)).rgb) - here;
        vec3 crossY = cross(alongY, normal);
        vec3 crossX = cross(normal, alongX);
        vec3 alongU = crossY * uvX.x + crossX * uvY.x;
        vec3 alongV = crossY * uvX.y + crossX * uvY.y;
        float most = max(dot(alongU, alongU), dot(alongV, alongV));
        if (most > 0.0) {
          normal = normalize(normal - (alongU * right + alongV * over) * inversesqrt(most) * uDents);
        }
      #endif
    #endif

    // Sand and dust: most where the shape says so, and a film of it on whatever faces up.
    float facingUp = clamp(vNormal.y, 0.0, 1.0);
    float settled = vTint.a + facingUp * facingUp * 0.16;
    settled = smoothstep(0.34, 0.62, settled + (wide.g - 0.5) * 0.5 + (close.r - 0.5) * 0.42 - (0.5 - brightness(paint)) * 0.2);
    settled *= step(0.001, vTint.a);
    vec3 ripples = texture2D(uNoise, vPlace.xz * 0.9).rgb;
    vec3 sandPaint = vec3(0.5, 0.186, 0.108) * (0.74 + 0.36 * ripples.g + 0.22 * wide.b);
    if (uSunShare == 0.0) {
      // Blown in from outside, and greyer without the sun on it.
      sandPaint *= vec3(0.5, 0.62, 0.66) * vTint.rgb;
    }
    colour = mix(colour, sandPaint, settled);
    float shine = uShine * (1.0 - settled) * (0.35 + 1.2 * brightness(paint));
    normal = normalize(mix(normal, normalize(vNormal) + vec3(ripples.g - 0.5, 0.0, ripples.r - 0.5) * 0.3, settled));

    vec3 toEye = cameraPosition - vPlace;
    float far = length(toEye);
    toEye /= far;

    vec3 light = vec3(0.0);
    vec3 gleam = vec3(0.0);
    float sunFacing = dot(normal, uSun);
    #ifdef IS_PLANT
      sunFacing = 0.55;
    #endif
    float open = 1.0;
    if (uSunShare > 0.0) {
      float sun = 0.0;
      if (sunFacing > 0.0) {
        sun = sunAt(vPlace, normalize(vNormal), grain) * sunFacing;
        #ifdef IS_CABLE
          // Off gently where the sun only grazes it, so that no teeth of the shadow map show.
          sun *= smoothstep(0.08, 0.5, sunFacing);
        #endif
      }
      // Cliffs outside the map: only their tops are in the sun.
      sun *= mix(1.0, smoothstep(uCliff.x, uCliff.y, vPlace.y + (wide.r - 0.5) * 9.0), uCliff.z);
      vec3 sunColour = vec3(3.0, 2.3, 1.58) * uSunShare;
      light += sunColour * sun;
      vec3 between = normalize(uSun + toEye);
      gleam += sunColour * sun * pow(max(0.0, dot(normal, between)), 26.0) * shine;
      open = openness(vPlace, grain);
      // Sunlight that the street throws back up at the walls under the roofs.
      light += vec3(0.62, 0.4, 0.27) * uBounce * (1.0 - facingUp) * (0.7 + 0.6 * close.g);
    }
    float lift = normal.y * 0.5 + 0.5;
    light += mix(uGroundLight, uSkyLight, lift) * open * (0.8 + 0.4 * close.g);
    for (int index = 0; index < ${LAMP_COUNT}; index++) {
      vec3 toLamp = uLampPlace[index].xyz - vPlace;
      float reach = uLampPlace[index].w;
      float near = dot(toLamp, toLamp);
      if (reach > 0.0 && near < reach * reach) {
        float away = sqrt(near);
        toLamp /= away;
        float fade = 1.0 - near / (reach * reach);
        vec3 lamp = uLampColour[index] * fade * fade / (0.6 + near * 0.16);
        light += lamp * (0.18 + 0.82 * max(0.0, dot(normal, toLamp)));
        gleam += lamp * pow(max(0.0, dot(normal, normalize(toLamp + toEye))), 22.0) * shine * 1.6;
      }
    }
    colour = colour * light + gleam;
    // Lit keys, screens and lamps on the sheet of small things.
    float shining = smoothstep(0.55, 0.85, min(paint.r, paint.g + 0.25));
    colour += paint * vTint.rgb * shining * uLit;

    #ifdef IS_CABLE
      ${CABLE_SHADING.body}
    #endif
    #ifdef IS_NODE
      // The seams of a node that has power glow (12).
      vec2 onPlate = fract(vUv * 4.0);
      float inwards = 0.5 * onPlate.y + abs(onPlate.x - 0.5);
      float seam = smoothstep(0.38, 0.47, inwards) + smoothstep(0.1, 0.03, onPlate.y);
      colour += (vec3(0.16, 0.6, 1.7) * seam * 0.62 + vec3(0.02, 0.085, 0.27)) * uPower;
      colour += vec3(1.6) * step(0.93, min(paint.r, paint.b));
    #endif

    // Dust in the air.
    vec3 air = uAirColour;
    if (uSunShare > 0.0) {
      air = skyColour(-toEye) * uAirColour;
    }
    float thick = 1.0 - exp(-far * uAir * exp(-max(0.0, vPlace.y) * 0.006));
    #ifdef IS_SPIRE
      // The Spire's top stands clear of the dust, and its foot is lost in it (01).
      float isTower = smoothstep(180.0, 230.0, far);
      thick = mix(thick, mix(0.32, 0.86, smoothstep(58.0, 0.0, vPlace.y)), isTower);
    #endif
    colour = mix(colour, air, thick);
    gl_FragColor = vec4(colour, 1.0);
  }
`;

const SKY_VERTEX = `
  varying vec3 vWay;
  void main() {
    vWay = position;
    gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    gl_Position.z = gl_Position.w * 0.99999;
  }
`;
const SKY_FRAGMENT = `
  uniform sampler2D uNoise;
  varying vec3 vWay;
  ${HAZE}
  void main() {
    vec3 way = normalize(vWay);
    vec3 colour = skyColour(way);
    // Long streaks of dust, drawn out along the horizon.
    vec2 spot = vec2(atan(way.x, way.z) * 0.32, way.y * 1.5);
    float dust = texture2D(uNoise, spot).r * 0.6 + texture2D(uNoise, spot * vec2(2.0, 4.0) + 0.3).r * 0.4;
    colour *= 0.82 + dust * 0.4;
    gl_FragColor = vec4(colour, 1.0);
  }
`;

const DEPTH_VERTEX = `
  uniform mat4 uMatrix;
  uniform float uHeightOnly;
  varying float vDepth;
  varying vec2 vUv;
  void main() {
    vec4 place = modelMatrix * vec4(position, 1.0);
    vec4 inMap = uMatrix * place;
    vUv = uv;
    vDepth = mix(inMap.z, place.y, uHeightOnly);
    gl_Position = vec4(inMap.xyz * 2.0 - 1.0, 1.0);
  }
`;
const DEPTH_FRAGMENT = `
  uniform float uHeightOnly;
  uniform sampler2D uPaint;
  uniform float uCutOut;
  varying float vDepth;
  varying vec2 vUv;
  void main() {
    if (uCutOut > 0.5 && texture2D(uPaint, vUv).a < 0.35) {
      discard;
    }
    if (uHeightOnly > 0.5) {
      gl_FragColor = vec4(vDepth - (${SKY_LOW.toFixed(1)}), 0.0, 0.0, 1.0);
      return;
    }
    // Whole metres and the rest apart, because half floats alone are too coarse.
    float metres = vDepth * ${SUN_DEPTH.toFixed(1)};
    gl_FragColor = vec4(floor(metres), fract(metres), 0.0, 1.0);
  }
`;

// How each paint takes the light: how deep its dents are, how much it shines, and how bright its
// lit parts are. `bounce` is how much of the light from the street reaches it under the roofs.
const PAINT_LOOKS = {
  yellow: { dents: 1.5, shine: 0.16, bounce: 0.3 },
  brown: { dents: 1.1, shine: 0.08, bounce: 0.55 },
  dark: { dents: 1.5, shine: 0.14, bounce: 1 },
  slab: { dents: 0.8, shine: 0.03 },
  steel: { dents: 0.7, shine: 0.3, bounce: 0.45 },
  rock: { dents: 2.4, shine: 0 },
  inner: { dents: 1.1, shine: 0.1 },
  floor: { dents: 1.2, shine: 0.22 },
  spire: { dents: 0.8, shine: 0, kind: "IS_SPIRE" },
  pressed: { dents: 1.8, shine: 0.05 },
  hatch: { dents: 0.9, shine: 0.14 },
  cells: { dents: 1.5, shine: 0.3, lit: 1.7 },
  plants: { dents: 0, shine: 0 },
  // These three have no paint of their own. `kind` picks a part of the shader.
  glow: { dents: 0, shine: 0, paint: "cells", kind: "IS_GLOW" },
  cable: { dents: 0, shine: 0.05, paint: "cells", kind: "IS_CABLE" },
  node: { dents: 0.7, shine: 0.45, paint: "cells", kind: "IS_NODE" },
};

// The matrix that takes a place in the town to its spot (0 to 1) in the sun's map.
function sunMatrix(THREE, sun) {
  const middle = new THREE.Vector3(...MAP_MIDDLE);
  const front = sun.clone();
  const right = new THREE.Vector3(0, 1, 0).cross(front).normalize();
  const up = front.clone().cross(right);
  const rows = [];
  for (const [axis, half] of [[right, SUN_HALF], [up, SUN_HALF], [front.clone().multiplyScalar(-1), SUN_DEPTH / 2]]) {
    rows.push(axis.x / half / 2, axis.y / half / 2, axis.z / half / 2, 0.5 - axis.dot(middle) / half / 2);
  }
  return new THREE.Matrix4().set(...rows, 0, 0, 0, 1);
}

function skyMatrix(THREE) {
  const [halfX, halfZ] = SKY_HALF;
  return new THREE.Matrix4().set(
    0.5 / halfX, 0, 0, 0.5 - MAP_MIDDLE[0] / halfX / 2,
    0, 0, 0.5 / halfZ, 0.5 - MAP_MIDDLE[2] / halfZ / 2,
    0, -1 / 60, 0, 0.8,
    0, 0, 0, 1,
  );
}

// Makes the light. Returns { addZone(name, look), material(zone, paint), sky, drawMaps(scene),
// zones, dispose() }. A zone is a part of the town with its own air and lamps.
export function createSurfaces(THREE, renderer, { quality, paints }) {
  const sun = new THREE.Vector3(...SUN).normalize();
  const sunSize = { high: 3072, medium: 2048, low: 1024 }[quality];
  const sunMap = new THREE.WebGLRenderTarget(sunSize, sunSize, { type: THREE.HalfFloatType });
  const skyMap = new THREE.WebGLRenderTarget(384, 512, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const toSun = sunMatrix(THREE, sun);
  const toSky = skyMatrix(THREE);
  const shared = {
    uNoise: { value: paints.noise },
    uSunMap: { value: sunMap.texture },
    uSkyMap: { value: skyMap.texture },
    uSunMatrix: { value: toSun },
    uSkyFrame: { value: null },
    uSun: { value: sun },
  };
  const Vector4 = toFour(THREE);
  shared.uSkyFrame.value = new Vector4(MAP_MIDDLE[0] - SKY_HALF[0], MAP_MIDDLE[2] - SKY_HALF[1], 0.5 / SKY_HALF[0], 0.5 / SKY_HALF[1]);
  const zones = {};
  const materials = [];

  const defines = { SUN_TAPS: { high: 9, medium: 5, low: 3 }[quality], SKY_TAPS: { high: 9, medium: 6, low: 3 }[quality] };

  const skyMaterial = new THREE.ShaderMaterial({ vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT, uniforms: shared, side: THREE.BackSide, depthWrite: false });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), skyMaterial);
  sky.frustumCulled = false;
  sky.renderOrder = -1;

  // Draws every mesh of `scene` that is marked with castsShade into one of the maps.
  function drawMap(scene, target, matrix, isHeight) {
    const cutters = new Map();
    const olds = [];
    scene.traverse((thing) => {
      if (thing.isMesh !== true) {
        return;
      }
      olds.push([thing, thing.material, thing.visible, thing.frustumCulled]);
      if (thing.userData.castsShade !== true) {
        thing.visible = false;
        return;
      }
      thing.visible = true;
      thing.frustumCulled = false;
      const isCutOut = thing.userData.isPlant === true;
      if (!cutters.has(isCutOut)) {
        cutters.set(isCutOut, new THREE.ShaderMaterial({
          vertexShader: DEPTH_VERTEX,
          fragmentShader: DEPTH_FRAGMENT,
          uniforms: { uMatrix: { value: matrix }, uHeightOnly: { value: Number(isHeight) }, uCutOut: { value: Number(isCutOut) }, uPaint: { value: paints.textures.plants } },
          side: THREE.DoubleSide,
        }));
      }
      thing.material = cutters.get(isCutOut);
    });
    const oldColour = new THREE.Color();
    renderer.getClearColor(oldColour);
    const oldAlpha = renderer.getClearAlpha();
    renderer.setRenderTarget(target);
    if (isHeight) {
      renderer.setClearColor(0x000000, 1);
    } else {
      renderer.setClearColor(0xffffff, 1);
    }
    renderer.clear();
    renderer.render(scene, new THREE.PerspectiveCamera());
    renderer.setRenderTarget(null);
    renderer.setClearColor(oldColour, oldAlpha);
    for (const [thing, material, isVisible, isCulled] of olds) {
      thing.material = material;
      thing.visible = isVisible;
      thing.frustumCulled = isCulled;
    }
    for (const cutter of cutters.values()) {
      cutter.dispose();
    }
  }

  return {
    sky,
    zones,
    sun,
    Vector4,

    // look: { sun (its share, 0 for closed rooms), air, airColour (outside: times the sky's), skyLight, groundLight,
    // lamps: [{ at, reach, colour }], cliff: [low, high, share] }.
    addZone(name, look) {
      const places = Array.from({ length: LAMP_COUNT }, () => { return new Vector4(0, 0, 0, 0); });
      const colours = Array.from({ length: LAMP_COUNT }, () => { return new THREE.Color(0, 0, 0); });
      let cliff = [0, 1, 0];
      if (look.cliff !== undefined) {
        cliff = look.cliff;
      }
      const zone = {
        uSunShare: { value: look.sun },
        uAir: { value: look.air },
        uAirColour: { value: new THREE.Color(...look.airColour) },
        uSkyLight: { value: new THREE.Color(...look.skyLight) },
        uGroundLight: { value: new THREE.Color(...look.groundLight) },
        uLampPlace: { value: places },
        uLampColour: { value: colours },
        uCliff: { value: new Vector4(...cliff, 0) },
      };
      zones[name] = {
        uniforms: zone,
        setLamp(index, at, reach, colour) {
          places[index].set(at[0], at[1], at[2], reach);
          colours[index].setRGB(...colour);
        },
      };
      look.lamps.forEach((lamp, index) => {
        zones[name].setLamp(index, lamp.at, lamp.reach, lamp.colour);
      });
    },

    // `extra` holds uniforms that only this surface has.
    material(zone, paint, extra = {}) {
      const look = PAINT_LOOKS[paint];
      let lit = 0;
      if (look.lit !== undefined) {
        lit = look.lit;
      }
      let texture = paints.textures[paint];
      const own = { ...defines };
      if (look.paint !== undefined) {
        texture = paints.textures[look.paint];
      }
      if (look.kind !== undefined) {
        own[look.kind] = 1;
      }
      let bounce = 0;
      if (look.bounce !== undefined) {
        ({ bounce } = look);
      }
      own.SUN_LIFT = "0.09";
      if (paint === "cable") {
        own.SUN_LIFT = "0.22";
      }
      const isPlant = paint === "plants";
      if (paint === "rock") {
        own.IS_ROCK = 1;
      }
      if (isPlant) {
        own.IS_PLANT = 1;
      } else if (quality !== "low" && look.dents > 0) {
        own.HAS_DENTS = 1;
      }
      const material = new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        defines: own,
        uniforms: {
          ...shared,
          ...zones[zone].uniforms,
          uPaint: { value: texture },
          uPaintStep: { value: new THREE.Vector2(1.5 / texture.image.width, 1.5 / texture.image.height) },
          uDents: { value: look.dents },
          uShine: { value: look.shine },
          uLit: { value: lit },
          uBounce: { value: bounce },
          uPower: { value: 0 },
          ...extra,
        },
      });
      if (isPlant) {
        material.side = THREE.DoubleSide;
      }
      materials.push(material);
      return material;
    },

    // The two maps, once everything stands.
    drawMaps(scene) {
      drawMap(scene, sunMap, toSun, false);
      drawMap(scene, skyMap, toSky, true);
    },

    dispose() {
      sunMap.dispose();
      skyMap.dispose();
      sky.geometry.dispose();
      skyMaterial.dispose();
      for (const material of materials) {
        material.dispose();
      }
    },
  };
}

// The Three.js build doesn't export its Vector4, but every render target holds one.
function toFour(THREE) {
  const target = new THREE.WebGLRenderTarget(1, 1);
  const Vector4 = target.viewport.constructor;
  target.dispose();
  return Vector4;
}
