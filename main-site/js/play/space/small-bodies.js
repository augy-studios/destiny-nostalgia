// The small and the far: the Kuiper belt with its Arrokoth and icy bodies, the
// faint shell of the heliopause, and the dark past Kepler. The helpers that place
// rocks by hand and scatter them are shared with the Reef (reef.js).

import { NOISE_GLSL } from "./noise.js";
import { createShapedRocks, scatterRocks, shapeFile } from "./shaped-rocks.js";
import { createSkyLayer } from "./particles.js";
import { skyMapFiles } from "./sky.js";
import { loadMap } from "./maps.js";

const FAR_LOOK = { sun: [0.2, 0.2, 0.9], light: {}, faceLongitude: 0, roll: 0, inclination: 0, spin: 0 };

// The bodies of the Kuiper belt: Arrokoth (two lobes that touch) and others like
// it in dull red, and paler ones with more bare ice.
const KUIPER_KINDS = {
  arrokoth: { shapes: ["arrokothLarge", "arrokothSmall"], colour: 0x7a5848, secondColour: 0x6b4d40, sunStrength: 1.75 },
  red: { shapes: ["vesta"], colour: 0x6f5548, secondColour: 0x5c483f, sunStrength: 1.6 },
  icy: { shapes: ["vesta"], colour: 0x8d8a86, secondColour: 0x7f7268, sunStrength: 1.35 },
};

// The last bodies, at the heliopause and beyond: the same ground, but so far
// from the Sun that the camera, open long enough for the stars, still finds
// them almost dark.
const FAR_KINDS = {
  icy: { shapes: ["vesta"], colour: 0x807a74, secondColour: 0x6d5f56, sunStrength: 0.32 },
};

// How many rocks a level scatters in the Kuiper belt, and how finely they are
// cut (12 x the number squared triangles): the few set by hand, the larger ones,
// the small ones and the specks.
const FIELD_LEVELS = {
  ultra: { kuiperRocks: 230, hero: 72, large: 14, small: 5, speck: 2 },
  high: { kuiperRocks: 170, hero: 50, large: 12, small: 4, speck: 2 },
  medium: { kuiperRocks: 110, hero: 30, large: 9, small: 4, speck: 2 },
  low: { kuiperRocks: 70, hero: 17, large: 7, small: 3, speck: 1 },
};

// Where the camera rests at each field and which way it looks, in the field's own
// units (measured in the journey), so that the large rocks can be composed.
const KUIPER_VIEW = { camera: [-0.629, 0.194, -0.504], right: [-0.492, 0, 0.87], up: [0.044, 0.999, 0.025], ahead: [0.869, -0.05, 0.492] };

const HELIOPAUSE_VIEW = { camera: [-0.441, 0.129, -0.151], right: [-0.168, 0, 0.986], up: [0.086, 0.996, 0.015], ahead: [0.982, -0.087, 0.168] };

// The point that lies so far to the right, up and ahead of a resting camera.
export function pointInView(THREE, view, right, up, ahead) {
  return new THREE.Vector3()
    .fromArray(view.camera)
    .addScaledVector(new THREE.Vector3().fromArray(view.right), right)
    .addScaledVector(new THREE.Vector3().fromArray(view.up), up)
    .addScaledVector(new THREE.Vector3().fromArray(view.ahead), ahead);
}

// A rock set by hand. `angles` turns it, in radians about x, y and z.
export function setRock(THREE, view, kind, size, place, angles, speed, cuts) {
  return {
    kind,
    size,
    position: pointInView(THREE, view, place[0], place[1], place[2]),
    turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(angles[0], angles[1], angles[2])),
    tumble: [0, 1, 0, speed],
    cuts,
  };
}

// The same, for a flat body shown from above: its north pole points `lean` away
// from the camera (a vector in the view: right, up, toward the camera) and its
// long axis lies at `angle` radians from the view's right.
export function setRockFromAbove(THREE, view, kind, size, place, lean, angle, speed, cuts) {
  const rock = setRock(THREE, view, kind, size, place, [0, 0, 0], speed, cuts);
  const right = new THREE.Vector3().fromArray(view.right);
  const up = new THREE.Vector3().fromArray(view.up);
  const back = new THREE.Vector3().fromArray(view.ahead).negate();
  const pole = new THREE.Vector3()
    .addScaledVector(right, lean[0])
    .addScaledVector(up, lean[1])
    .addScaledVector(back, lean[2])
    .normalize();
  const long = new THREE.Vector3().addScaledVector(right, Math.cos(angle)).addScaledVector(up, Math.sin(angle));
  long.addScaledVector(pole, -long.dot(pole)).normalize();
  const third = new THREE.Vector3().crossVectors(long, pole);
  rock.turn.setFromRotationMatrix(new THREE.Matrix4().makeBasis(long, pole, third));
  return rock;
}

// How finely the scattered rocks of a level are cut, by their size.
export function cutsBySize(detail, largeSize, smallSize) {
  return function cutsFor(size) {
    if (size >= largeSize) {
      return detail.large;
    }
    if (size >= smallSize) {
      return detail.small;
    }
    return detail.speck;
  };
}

// A place in a wide, flat, uneven belt round the field's middle, `reach` wide.
export function placeInBelt(reach, flatten) {
  return function place(random) {
    const angle = random() * Math.PI * 2;
    const away = reach * (0.16 + 0.84 * Math.pow(random(), 0.7));
    const height = (random() + random() + random() - 1.5) * reach * flatten;
    return [Math.cos(angle) * away, height, Math.sin(angle) * away];
  };
}

// The files of every shape the given kinds use, at a level.
function filesOfKinds(kinds, level) {
  const files = [];
  for (const kindName of Object.keys(kinds)) {
    for (const shapeName of kinds[kindName].shapes) {
      files.push(shapeFile(shapeName, level));
    }
  }
  return files;
}

// The scattered bodies of the Kuiper belt and beyond, far apart. `config`:
//   kinds, order   the kinds there are, and the order they are picked in
//   placed         those set by hand
//   share          how many of the level's number are drawn, 0 to 1
//   seed, reach    which arrangement, and how far it spreads
function createKuiperRocks(context, config) {
  const detail = FIELD_LEVELS[context.quality.quality];
  const rocks = scatterRocks(context.THREE, {
    seed: config.seed,
    count: Math.round(detail.kuiperRocks * config.share),
    kinds: config.order,
    variety: 0.3,
    placed: config.placed,
    smallest: 0.0045,
    largest: 0.09,
    place: placeInBelt(config.reach, 0.3),
    cutsFor: cutsBySize(detail, 0.035, 0.012),
  });
  return createShapedRocks(context, { kinds: config.kinds, rocks });
}

// The Kuiper belt waypoint: Arrokoth near the path and a sparse scatter beyond.
async function buildKuiper(context) {
  const THREE = context.THREE;
  const detail = FIELD_LEVELS[context.quality.quality];
  const placed = [
    setRockFromAbove(THREE, KUIPER_VIEW, "arrokoth", 0.28, [0.93, 0.02, 2.25], [-0.42, 0.42, 1], 1.0, 0.006, detail.hero),
    setRock(THREE, KUIPER_VIEW, "icy", 0.14, [-1.35, 0.42, 2.7], [0.3, 1.9, 0.2], 0.012, detail.hero),
    setRock(THREE, KUIPER_VIEW, "red", 0.09, [-0.5, 1.15, 3.7], [1.3, 0.2, 1.9], 0.02, detail.large),
  ];
  context.tilt.add(await createKuiperRocks(context, { kinds: KUIPER_KINDS, order: ["icy", "red"], placed, share: 0.6, seed: 63, reach: 6 }));
  context.radius = 3;
  context.extent = 6.5;
}

// The Milky Way as a long exposure shows it, laid across the resting view of
// the heliopause. It is NASA's map, the same as in sky.js but brighter, with
// fine star dust where the map has no more detail. It is turned from where it
// belongs: the true band runs off to the side here, outside the picture. Not
// drawn on low, as it covers the whole sky.
async function addMilkyWay(context) {
  const THREE = context.THREE;
  const milkyWay = await loadMap(context, skyMapFiles(context.quality)[0], false);
  if (milkyWay === null) {
    return;
  }
  // Where the middle of the galaxy and its north pole stand in the view, and
  // where the map has them (counted from the Earth's equator, as the map is).
  const middle = pointInView(THREE, HELIOPAUSE_VIEW, -0.12, 0.1, 1).sub(new THREE.Vector3().fromArray(HELIOPAUSE_VIEW.camera)).normalize();
  const pole = pointInView(THREE, HELIOPAUSE_VIEW, -0.42, 0.9, 0).sub(new THREE.Vector3().fromArray(HELIOPAUSE_VIEW.camera));
  pole.addScaledVector(middle, -pole.dot(middle)).normalize();
  const mapMiddle = new THREE.Vector3(-0.0549, -0.8734, -0.4838);
  const mapPole = new THREE.Vector3(-0.8677, -0.1981, 0.456);
  const fromView = new THREE.Matrix4().makeBasis(middle, new THREE.Vector3().crossVectors(pole, middle), pole).transpose();
  const toMap = new THREE.Matrix4().makeBasis(mapMiddle, new THREE.Vector3().crossVectors(mapPole, mapMiddle), mapPole);
  const layer = createSkyLayer(context, {
    uniforms: {
      milkyWay: { value: milkyWay },
      turnToMap: { value: toMap.multiply(fromView) },
    },
    colorGlsl: `
      uniform sampler2D milkyWay;
      uniform mat4 turnToMap;
      float dust(vec3 direction, float size, float share) {
        vec3 place = direction * size;
        vec3 cell = floor(place);
        vec3 random = hash33(cell);
        float away = length(place - cell - 0.25 - 0.5 * random);
        float pixel = length(fwidth(place));
        float width = 0.5 * pixel;
        float light = hash13(cell + 3.3);
        // On a coarse screen the dust would crowd into a pattern, so it fades.
        float fine = 1.0 - smoothstep(0.16, 0.36, pixel);
        return fine * step(random.x, share) * light * light * light * exp(-away * away / (width * width));
      }
      vec3 skyColor(vec3 direction) {
        vec3 polar = mat3(turnToMap) * direction;
        vec2 place = vec2(0.5 - atan(polar.y, polar.x) * 0.15915494, asin(clamp(polar.z, -1.0, 1.0)) * 0.31830989 + 0.5);
        vec3 band = textureLod(milkyWay, place, 0.0).rgb;
        vec3 light = max(band * band - 0.04, 0.0);
        light = mix(vec3(dot(light, vec3(0.33))), light, 0.75);
        float amount = dot(light, vec3(0.33));
        float grains = dust(direction, 150.0, 0.25 + amount) + dust(direction.yzx, 230.0, 0.2 + amount * 1.5);
        return light * 0.085 + vec3(1.0, 0.93, 0.85) * grains * (0.02 + amount * 0.5);
      }
    `,
  });
  context.group.add(layer);
}

// The heliopause waypoint: a huge, faint blue shell the ship passes through
// once, brighter at its edge, with alpha never above 0.012. In truth there is
// nothing to see there at all, so it stays close to nothing.
async function buildHeliopause(context) {
  const THREE = context.THREE;
  const material = new THREE.ShaderMaterial({
    uniforms: { presence: context.shared.presence, shellColor: { value: new THREE.Color(0x7ac6ff) } },
    vertexShader: `
      varying vec3 vNormalWorld;
      varying vec3 vWorld;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform float presence;
      uniform vec3 shellColor;
      varying vec3 vNormalWorld;
      varying vec3 vWorld;
      varying vec2 vUv;
      void main() {
        vec3 toCamera = normalize(cameraPosition - vWorld);
        float edge = pow(max(1.0 - abs(dot(normalize(vNormalWorld), toCamera)), 0.0), 2.2);
        float across = smoothstep(0.0, 0.3, vUv.x) * smoothstep(0.0, 0.3, 1.0 - vUv.x);
        float along = smoothstep(0.0, 0.3, vUv.y) * smoothstep(0.0, 0.3, 1.0 - vUv.y);
        float alpha = min(0.012, 0.0008 + edge * 0.0112) * presence * across * along;
        gl_FragColor = vec4(shellColor * alpha, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const shell = new THREE.Mesh(new THREE.SphereGeometry(4, 64, 32, 0, Math.PI * 1.1, 0.3, 2.5), material);
  shell.rotation.y = Math.PI * 0.45;
  context.spinner.add(shell);
  const detail = FIELD_LEVELS[context.quality.quality];
  // Off to the right, where the Sun behind the ship lights them from the side.
  const placed = [
    setRock(THREE, HELIOPAUSE_VIEW, "icy", 0.2, [1.14, 0.46, 2.1], [0.5, 2.6, 0.4], 0.01, detail.hero),
    setRock(THREE, HELIOPAUSE_VIEW, "icy", 0.07, [2.1, -0.62, 3.2], [1.9, 0.6, 1.1], 0.015, detail.large),
  ];
  context.tilt.add(await createKuiperRocks(context, { kinds: FAR_KINDS, order: ["icy"], placed, share: 0.1, seed: 77, reach: 7 }));
  if (context.quality.quality !== "low") {
    await addMilkyWay(context);
  }
  context.radius = 3;
  context.extent = 7;
}

// The edge (Kepler and beyond): a sparse scatter of bodies in the dark and one
// slow, very faint curtain of light in aquamarine and violet.
async function buildEdge(context) {
  const THREE = context.THREE;
  const curtainMaterial = new THREE.ShaderMaterial({
    uniforms: {
      time: context.shared.time,
      presence: context.shared.presence,
      aqua: { value: new THREE.Color(0x7fffd4) },
      violet: { value: new THREE.Color(0x9b7bff) },
    },
    defines: { OCTAVES: context.quality.octaves },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float time;
      uniform float presence;
      uniform vec3 aqua;
      uniform vec3 violet;
      varying vec2 vUv;
      ${NOISE_GLSL}
      void main() {
        float streak = fbm(vec3(vUv.x * 46.0, time * 0.03, vUv.y * 0.35));
        float fold = fbm(vec3(vUv.x * 3.0 + time * 0.01, 4.0, vUv.y * 1.5));
        float height = smoothstep(0.0, 0.6, vUv.y) * pow(1.0 - smoothstep(0.35, 1.0, vUv.y), 1.6);
        float edgeFade = smoothstep(0.0, 0.15, vUv.x) * (1.0 - smoothstep(0.85, 1.0, vUv.x));
        float alpha = (0.0008 + 0.0028 * smoothstep(0.35, 0.8, streak * (0.6 + fold))) * height * edgeFade * presence;
        vec3 color = mix(aqua, violet, smoothstep(0.2, 0.8, vUv.x + (fold - 0.5) * 0.6));
        gl_FragColor = vec4(color * alpha * 2.0, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const curtain = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 2.6, 96, 1, true, Math.PI - 1.2, 2.4), curtainMaterial);
  curtain.position.y = 0.9;
  curtain.rotation.set(0.1, 0, -0.06);
  curtain.renderOrder = -5;
  context.tilt.add(curtain);
  context.tilt.add(await createKuiperRocks(context, { kinds: FAR_KINDS, order: ["icy"], placed: [], share: 0.25, seed: 91, reach: 5 }));
  context.radius = 3;
  context.extent = 5;
}

// The maps of the Kuiper belt and of the places beyond it.
function kuiperMaps(level) {
  return filesOfKinds(KUIPER_KINDS, level);
}
function farMaps(level) {
  return filesOfKinds(FAR_KINDS, level);
}
function heliopauseMaps(level) {
  const files = farMaps(level);
  if (level.quality !== "low") {
    files.push(skyMapFiles(level)[0]);
  }
  return files;
}

export const WORLDS = {
  kuiper: { look: FAR_LOOK, maps: kuiperMaps, build: buildKuiper },
  heliopause: { look: Object.assign({}, FAR_LOOK, { sun: [0, 0.1, 1] }), maps: heliopauseMaps, build: buildHeliopause },
  edge: { look: Object.assign({}, FAR_LOOK, { sun: [0, 0.1, 1] }), maps: farMaps, build: buildEdge },
};
