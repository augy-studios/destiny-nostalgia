// The Reef, Destiny's stretch of the asteroid belt: long broken slabs and round
// asteroids in front of a bright pearl light, in an orchid and indigo sky.
// The round ones have the true shapes of Bennu, Eros and Itokawa. The slabs, the
// light and the arrangement are our own and copy none of Destiny's pictures.
//
// The light is the sky itself: one smooth glow worked out for each pixel, with
// no clouds in it. The rocks are lit from behind by it, faintly from the front
// by the Sun, and the far ones fade into its colour. Away from the stop the light
// goes out and the rocks darken and shrink away; they are never see-through.

import { createShapedRocks, scatterRocks, shapeFile } from "./shaped-rocks.js";
import { cutsBySize, placeInBelt, pointInView, setRock, setRockFromAbove } from "./small-bodies.js";

const REEF_LOOK = { sun: [0.3, 0.55, 0.78], light: {}, faceLongitude: 0, roll: 0, inclination: 0, spin: 0 };

// The rocks: three real asteroids and the two kinds of broken rock. The colours
// are the ground's own; the violet comes from the light.
const REEF_KINDS = {
  bennu: { shapes: ["bennu"], colour: 0x5a5958, secondColour: 0x52504e, sunStrength: 1 },
  eros: { shapes: ["eros"], colour: 0x6c6864, secondColour: 0x605b56, sunStrength: 0.6 },
  itokawa: { shapes: ["itokawa"], colour: 0x716c66, secondColour: 0x665e55, sunStrength: 0.65 },
  slab: { shapes: ["reefSlab"], colour: 0x5e5a5c, secondColour: 0x4c484c, sunStrength: 1 },
  block: { shapes: ["reefBlock"], colour: 0x5a5658, secondColour: 0x4a464a, sunStrength: 1 },
};

// How many rocks a level scatters, and how finely they are cut (12 x the number
// squared triangles): the few set by hand, the larger ones, the small ones and
// the specks.
const REEF_LEVELS = {
  ultra: { rocks: 420, hero: 64, second: 40, large: 14, small: 5, speck: 2 },
  high: { rocks: 300, hero: 46, second: 30, large: 12, small: 4, speck: 2 },
  medium: { rocks: 200, hero: 30, second: 20, large: 9, small: 4, speck: 2 },
  low: { rocks: 120, hero: 17, second: 12, large: 7, small: 3, speck: 1 },
};

// Where the camera rests in the Reef and which way it looks, in the field's own
// units (measured in the journey), so that the large rocks can be composed.
const REEF_VIEW = { camera: [-1.494, 0.35, 0.07], right: [0.208, 0, 0.978], up: [0.024, 1, -0.005], ahead: [0.978, -0.024, -0.208] };

// Where the glow stands in the resting view, and from where its light falls on
// the rocks: a little nearer to the camera than the glow itself, so that the lit
// edges are wide enough to show the ground (right, up and ahead of the camera).
const GLOW_PLACE = [0.14, 0.16, 1];
const LIGHT_PLACE = [0.2, 0.75, 0.6];

// The shaped lengths of the two kinds of broken rock, along their own axes.
const SLAB_STRETCH = [1.9, 1.0, 0.74];
const BLOCK_STRETCH = [1.3, 1.0, 0.86];

// The glow, for the sky and for the rocks that fade into it. `reefGlow` gives
// the light from a direction: a wide pearl heart, longer to one side than to the
// other, a smaller light well apart from it, four soft shafts that fan out from
// the heart, and an orchid and indigo body that dies away to black far from it.
const REEF_GLOW_GLSL = `
uniform vec3 glowToward;
uniform vec3 glowAlong;
uniform vec3 glowAcross;
float glowShaft(vec2 heading, vec2 shaft, float narrow) {
  return exp((dot(heading, shaft) - 1.0) * narrow);
}
vec3 reefGlow(vec3 direction) {
  vec2 place = vec2(dot(direction, glowAlong), dot(direction, glowAcross));
  float behind = step(dot(direction, glowToward), 0.0) * 9.0;
  float reach = length(place);
  vec2 heading = place / max(reach, 0.0001);
  // Uneven sides: the light runs further where nothing out of sight stands in it.
  float sides = 1.0 + 0.24 * heading.x + 0.26 * heading.x * heading.y - 0.2 * heading.y * heading.y * heading.y;
  float heart = dot(place * place, vec2(0.62, 1.7)) / (sides * sides) + behind;
  vec2 apart = place - vec2(-0.3, -0.05);
  float beside = dot(apart * apart, vec2(0.7, 2.3)) + behind;
  float body = dot(place * place, vec2(0.5, 1.7)) / (sides * sides) + behind;
  float shafts = glowShaft(heading, vec2(-0.809, 0.588), 110.0);
  shafts += 0.7 * glowShaft(heading, vec2(0.946, 0.326), 420.0);
  shafts += 0.6 * glowShaft(heading, vec2(-0.545, -0.839), 150.0);
  shafts += 0.6 * glowShaft(heading, vec2(0.438, -0.899), 120.0);
  shafts *= smoothstep(0.06, 0.26, reach) * exp(-reach * 2.6);
  // One side of the sky falls away to blue-black.
  float shade = smoothstep(-0.95, 0.15, place.x) * (0.65 + 0.35 * smoothstep(-0.6, 0.5, place.y));
  vec3 light = vec3(1.0, 0.84, 0.95) * 2.4 / pow(1.0 + heart * 105.0, 1.9);
  light += vec3(0.86, 0.60, 1.0) * 1.35 / pow(1.0 + beside * 800.0, 1.15);
  light += vec3(0.44, 0.15, 0.86) * 0.62 / pow(1.0 + body * 21.0, 1.7) * (0.35 + 0.65 * shade);
  light += vec3(0.15, 0.06, 0.62) * 0.2 / pow(1.0 + body * 4.0, 2.0) * shade;
  light += vec3(0.62, 0.32, 0.95) * 0.34 * shafts * (0.4 + 0.6 * shade);
  light += vec3(0.02, 0.05, 0.30) * 0.02 * shade;
  return light;
}
`;

// The shared shader inputs of the glow: its direction and the two directions its
// shape is measured along.
function createGlowInputs(THREE) {
  const toward = directionInView(THREE, GLOW_PLACE);
  const along = directionInView(THREE, [1, 0.3, 0]);
  along.addScaledVector(toward, -along.dot(toward)).normalize();
  return {
    glowToward: { value: toward },
    glowAlong: { value: along },
    glowAcross: { value: new THREE.Vector3().crossVectors(along, toward).negate() },
  };
}

// The direction that lies so far to the right, up and ahead of the resting camera.
function directionInView(THREE, place) {
  return pointInView(THREE, REEF_VIEW, place[0], place[1], place[2]).sub(new THREE.Vector3().fromArray(REEF_VIEW.camera)).normalize();
}

// The sky's part of the glow: a sphere round the camera, drawn behind everything.
// The noise at the end is half a step of the screen's colours, against stripes.
// The sphere's size does not show, but it must be larger than any rock, or the journey
// takes it for one that blocks the ship's path and hides it.
function createGlowSky(context, glowInputs) {
  const THREE = context.THREE;
  const material = new THREE.ShaderMaterial({
    uniforms: Object.assign({ presence: context.shared.presence }, glowInputs),
    vertexShader: `
      varying vec3 vDirection;
      void main() {
        vDirection = position;
        vec4 placed = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
        gl_Position = placed.xyww;
        gl_Position.z = placed.w * 0.99999;
      }`,
    fragmentShader: `
      uniform float presence;
      varying vec3 vDirection;
      ${REEF_GLOW_GLSL}
      float speck(vec2 place) {
        return fract(52.9829189 * fract(dot(place, vec2(0.06711056, 0.00583715))));
      }
      void main() {
        // As it goes out the light sinks through violet, not through grey.
        vec3 dimming = mix(vec3(0.55, 0.3, 1.0), vec3(1.0), presence) * presence;
        gl_FragColor = vec4(reefGlow(normalize(vDirection)) * dimming, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        vec3 grain = vec3(speck(gl_FragCoord.xy), speck(gl_FragCoord.xy + 47.0), speck(gl_FragCoord.xy + 113.0));
        gl_FragColor.rgb += (grain - 0.5) / 255.0 * presence;
      }`,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(20, 48, 24), material);
  sky.renderOrder = -20;
  sky.frustumCulled = false;
  return sky;
}

// The rocks set by hand, in the resting view: round asteroids with room round
// them, slabs that reach in from the edges, one of them across the side of the
// light, and small shards that stand dark before it.
function placeLargeRocks(THREE, detail) {
  const view = REEF_VIEW;

  // A piece of broken rock. `lean` and `angle` as in setRockFromAbove.
  function setBroken(kind, size, place, lean, angle, cuts) {
    const rock = setRockFromAbove(THREE, view, kind, size, place, lean, angle, 0.004, cuts);
    rock.stretch = SLAB_STRETCH;
    if (kind === "block") {
      rock.stretch = BLOCK_STRETCH;
    }
    return rock;
  }

  return [
    setRock(THREE, view, "bennu", 0.36, [-1.35, 0.5, 2.9], [0.25, 4.1, 0.35], 0.012, detail.hero),
    setRockFromAbove(THREE, view, "eros", 0.27, [1.6, -0.75, 3.0], [-0.5, 0.5, 0.8], 0.35, 0.008, detail.second),
    setRockFromAbove(THREE, view, "itokawa", 0.2, [-0.85, -0.95, 3.5], [-0.4, 0.8, 0.6], -0.5, 0.008, detail.second),
    setBroken("slab", 0.62, [1.95, 1.35, 4.3], [0.45, 0.3, 0.85], 0.75, detail.hero),
    setBroken("slab", 0.5, [-2.9, -1.75, 4.6], [0.1, 0.8, 0.55], 0.25, detail.hero),
    setBroken("block", 0.27, [0.1, 1.2, 4.6], [0.2, -0.3, 0.9], 1.2, detail.second),
    setBroken("slab", 0.15, [1.35, 0.35, 5.2], [0.6, -0.4, 0.7], -0.4, detail.large),
    setBroken("block", 0.13, [0.35, 0.28, 4.9], [0.4, 0.5, 0.7], 0.5, detail.large),
    setBroken("block", 0.17, [-1.3, 2.3, 7.0], [0.3, 0.6, 0.7], 0.8, detail.large),
    setBroken("slab", 0.26, [-1.7, 0.35, 9.0], [-0.5, 0.5, 0.7], 2.6, detail.large),
    setBroken("slab", 0.3, [4.4, 0.1, 11.0], [0.1, 0.35, 0.9], 0.55, detail.large),
    setBroken("block", 0.3, [6.2, 4.6, 15.0], [-0.2, 0.4, 0.9], -0.3, detail.large),
  ];
}

// Builds the Reef: a field about 3 units across, with stragglers further out.
async function buildReef(context) {
  const THREE = context.THREE;
  const detail = REEF_LEVELS[context.quality.quality];
  const glowInputs = createGlowInputs(THREE);
  const rocks = scatterRocks(THREE, {
    seed: 31,
    count: detail.rocks,
    kinds: ["slab", "bennu", "block", "slab", "eros", "block", "slab", "itokawa", "block"],
    speckKind: "block",
    speckSize: 0.017,
    variety: 0.3,
    placed: placeLargeRocks(THREE, detail),
    smallest: 0.0075,
    largest: 0.17,
    place: placeInBelt(6.5, 0.24),
    cutsFor: cutsBySize(detail, 0.055, 0.017),
  });
  for (const rock of rocks) {
    if (rock.kind === "slab" && rock.size < 0.12) {
      rock.stretch = [1.7, 1.0, 0.76];
    }
  }

  // The glow takes the Sun's place as the main light; the real Sun, behind the
  // camera, only just shows the dark sides.
  const shared = Object.assign({}, context.shared, { sunDirection: { value: directionInView(THREE, LIGHT_PLACE) } });
  const backLight = {
    inputs: Object.assign(
      {
        frontDirection: context.shared.sunDirection,
        mainColour: { value: new THREE.Color(0.78, 0.5, 1.0).multiplyScalar(12.5) },
        frontColour: { value: new THREE.Color(0.08, 0.15, 0.7).multiplyScalar(0.32) },
        hazeReach: { value: 80 },
        presence: context.shared.presence,
        sight: context.shared.sight,
      },
      glowInputs
    ),
    glsl: REEF_GLOW_GLSL,
  };
  const reefContext = Object.assign({}, context, { shared });
  context.tilt.add(await createShapedRocks(reefContext, { kinds: REEF_KINDS, rocks, backLight }));
  context.group.add(createGlowSky(context, glowInputs));
  context.radius = 3;
  context.extent = 7;
}

// The shape maps the Reef loads at a level.
function reefMaps(level) {
  const files = [];
  for (const kindName of Object.keys(REEF_KINDS)) {
    for (const shapeName of REEF_KINDS[kindName].shapes) {
      files.push(shapeFile(shapeName, level));
    }
  }
  return files;
}

export const WORLDS = {
  reef: { look: REEF_LOOK, maps: reefMaps, build: buildReef },
};
