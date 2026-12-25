// Warpriest: the light in his hall (see warpriest-scene.js).
//
// What makes this room is one hard orange light at the top of the tower behind the ledge. Every monolith
// stands in its way, so teal shadows run across the floors towards the entrance with burning
// strips between them. A second orange lamp shines on the left balcony only, and a cold teal one
// falls in from high over the entrance. All else is close to black.
//
// The hall doesn't move, so what each lamp can see of it is drawn once, from the lamp's own place, into
// one picture of distances (and again when a monolith has fallen). Every surface then looks its own
// place up there. That gives hard shadows on the slowest phone for the price of a few texture reads.
// On better devices a small second picture is drawn each frame with only the people in it, so they
// throw shadows in the orange light too.
//
// While somebody hides from the Oculus, its white light is a fourth lamp. The one stone they hide behind stops
// it, and that shadow is worked out from the stone's own measures.

const FAR = 120;

// Where each lamp hangs, what it points at, how wide it shines (degrees), its colour and strength, and its
// part of the distance picture (left, bottom, width and height, as shares).
const LAMPS = [
  { place: [4.5, 38, -31.5], aim: [0.8, 4, 8], wide: 98, colour: 0xffa65e, strength: 2.8, tile: [0, 0, 2 / 3, 1] },
  { place: [11, 19, 24], aim: [-17, 8, 5], wide: 34, colour: 0xffa056, strength: 1.75, tile: [2 / 3, 0, 1 / 3, 0.5] },
  { place: [-7, 34, 36], aim: [-1, 5, -6], wide: 74, colour: 0x8ed2c0, strength: 1.6, tile: [2 / 3, 0.5, 1 / 3, 0.5] },
];

const VERTEX_NAMES = `
varying vec3 roomPlace;
`;
const VERTEX_PLACE = `
vec4 roomSpot = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
roomSpot = instanceMatrix * roomSpot;
#endif
roomPlace = (modelMatrix * roomSpot).xyz;
`;
const FRAGMENT_NAMES = `
varying vec3 roomPlace;
uniform sampler2D lampPicture;
uniform sampler2D crowdPicture;
uniform mat4 lampViews[4];
uniform vec3 lampPlaces[3];
uniform vec3 lampColours[3];
uniform vec4 lampTiles[3];
uniform float hasCrowd;
uniform vec3 oculusPlace;
uniform vec3 oculusLight;
uniform vec3 oculusStone;
uniform float oculusStoneTop;
uniform float wet;
uniform float gloss;
uniform vec3 rimColour;
uniform vec3 fillColour;
float farOf(vec4 packed) {
  return dot(packed, vec4(1.0, 1.0 / 255.0, 1.0 / 65025.0, 1.0 / 16581375.0)) * ${FAR.toFixed(1)};
}
// How much of a lamp's light gets to a place whose distance from it is own: 0 to 1.
float lampSight(sampler2D picture, vec2 at, float own) {
  vec2 cell = at * vec2(textureSize(picture, 0)) - 0.5;
  vec2 part = fract(cell);
  ivec2 low = max(ivec2(floor(cell)), ivec2(0));
  float first = step(own, farOf(texelFetch(picture, low, 0)));
  float second = step(own, farOf(texelFetch(picture, low + ivec2(1, 0), 0)));
  float third = step(own, farOf(texelFetch(picture, low + ivec2(0, 1), 0)));
  float fourth = step(own, farOf(texelFetch(picture, low + ivec2(1, 1), 0)));
  return mix(mix(first, second, part.x), mix(third, fourth, part.x), part.y);
}
// How much of its wet shine a colour keeps. Holes are black and take no light at all, and red cloth is dry.
float sheenOf(vec3 own) {
  float most = max(own.r, max(own.g, own.b));
  float least = min(own.r, min(own.g, own.b));
  return smoothstep(0.0015, 0.008, most) * mix(0.18, 1.0, smoothstep(0.1, 0.35, least / max(0.0001, most)));
}
// The light of one lamp on this spot: what the surface gives back evenly, and its shine on top.
vec3 lampLight(mat4 lampView, vec3 lampPlace, vec3 lampColour, vec4 tile, float softEdge, float share, vec3 side, vec3 face, vec3 towardsEye, vec3 own) {
  vec3 course = lampPlace - roomPlace;
  float away = length(course);
  course /= away;
  float facing = dot(side, course);
  float flatFacing = dot(face, course);
  if (share <= 0.0 || flatFacing <= -0.05) { return vec3(0.0); }
  vec4 seen = lampView * vec4(roomPlace + face * 0.09, 1.0);
  vec2 spot = seen.xy / seen.w;
  float edge = max(length(spot) * softEdge, max(abs(spot.x), abs(spot.y)) * (1.0 - softEdge));
  float inside = 1.0 - smoothstep(mix(0.94, 0.62, softEdge), 1.0, edge);
  if (seen.w <= 0.0 || inside <= 0.0) { return vec3(0.0); }
  vec2 at = tile.xy + (spot * 0.5 + 0.5) * tile.zw;
  float light = inside * share;
  #ifdef SOFT_LAMPS
  // Four looks a little apart, so that the edge of a shadow is soft and never shows steps.
  vec2 step1 = vec2(0.9, 0.35) / vec2(textureSize(lampPicture, 0));
  vec2 step2 = vec2(-0.35, 0.9) / vec2(textureSize(lampPicture, 0));
  light *= 0.25 * (lampSight(lampPicture, at + step1, away - 0.18) + lampSight(lampPicture, at - step1, away - 0.18) + lampSight(lampPicture, at + step2, away - 0.18) + lampSight(lampPicture, at - step2, away - 0.18));
  #else
  light *= lampSight(lampPicture, at, away - 0.16);
  #endif
  light *= smoothstep(-0.05, 0.08, flatFacing);
  if (light <= 0.0) { return vec3(0.0); }
  vec3 middle = normalize(course + towardsEye);
  float shine = pow(max(0.0, dot(side, middle)), gloss) * wet * sheenOf(own) * (0.35 + gloss * 0.022);
  return lampColour * light * (own * max(0.0, facing) + vec3(shine) * smoothstep(0.0, 0.2, facing));
}
// How much of the Oculus gets past the stone (its place, and how high it is) to this spot: 0 to 1.
float pastStone(vec3 course) {
  float share = (oculusStone.z - roomPlace.z) / min(-0.001, course.z);
  if (share <= 0.0 || share >= 1.0) { return 1.0; }
  vec3 at = roomPlace + course * share;
  float up = at.y - oculusStone.y;
  float reach = mix(3.9, 2.05, smoothstep(0.5, 6.0, up));
  return max(smoothstep(reach - 0.12, reach + 0.12, abs(at.x - oculusStone.x)), step(oculusStoneTop, up));
}
vec3 roomLight(vec3 own, vec3 side, vec3 face) {
  vec3 towardsEye = normalize(cameraPosition - roomPlace);
  // People in the way of the tower's light.
  float crowd = 1.0;
  if (hasCrowd > 0.5) {
    vec4 seen = lampViews[3] * vec4(roomPlace + face * 0.05, 1.0);
    vec2 spot = seen.xy / seen.w;
    if (seen.w > 0.0 && max(abs(spot.x), abs(spot.y)) < 0.98) {
      crowd = lampSight(crowdPicture, spot * 0.5 + 0.5, length(lampPlaces[0] - roomPlace) - 0.14);
    }
  }
  vec2 fromDrum = roomPlace.xz - vec2(-17.0, 5.0);
  float isBalcony = step(dot(fromDrum, fromDrum), 50.0) * step(roomPlace.y, 13.34);
  // The cold light is for the middle of the hall: what hangs from the roof and the far walls get little of it.
  float keyShare = (1.0 - 0.8 * smoothstep(17.0, 25.0, roomPlace.y)) * (0.12 + 0.88 * smoothstep(-22.0, -9.0, roomPlace.z));
  // The great pillars on the right stand in the dark.
  keyShare *= 1.0 - 0.88 * smoothstep(8.0, 11.5, roomPlace.x) * smoothstep(-11.0, -7.0, roomPlace.z);
  vec3 light = lampLight(lampViews[0], lampPlaces[0], lampColours[0], lampTiles[0], 0.0, crowd, side, face, towardsEye, own);
  light += lampLight(lampViews[1], lampPlaces[1], lampColours[1], lampTiles[1], 0.0, isBalcony, side, face, towardsEye, own);
  light += lampLight(lampViews[2], lampPlaces[2], lampColours[2], lampTiles[2], 1.0, keyShare, side, face, towardsEye, own);
  if (oculusLight.r > 0.0) {
    vec3 course = oculusPlace - roomPlace;
    vec3 towards = normalize(course);
    light += own * oculusLight * max(0.0, dot(side, towards)) * smoothstep(-0.05, 0.08, dot(face, towards)) * pastStone(course);
  }
  // A light of its own that some figures bring along, from the front and above.
  light += own * fillColour * max(0.0, 0.25 + 0.75 * dot(side, vec3(-0.2, 0.46, 0.86)));
  // Wet stone and armour give back the haze behind them where you look along their skin.
  float graze = pow(1.0 - clamp(dot(side, towardsEye), 0.0, 1.0), 4.0);
  light += (vec3(0.06, 0.16, 0.14) * wet * (0.35 + 0.65 * max(0.0, side.y * 0.5 + 0.5)) + rimColour) * graze * sheenOf(own);
  return light;
}
`;
const FRAGMENT_LIGHT = `
vec3 roomSide = inverseTransformDirection(normal, viewMatrix);
vec3 roomFace = inverseTransformDirection(nonPerturbedNormal, viewMatrix);
outgoingLight += roomLight(diffuseColor.rgb, roomSide, roomFace);
`;

const DISTANCE_FRAGMENT = `
varying vec3 roomPlace;
uniform vec3 lampPlace;
void main() {
  float share = min(0.99999, length(lampPlace - roomPlace) / ${FAR.toFixed(1)});
  vec4 packed = fract(share * vec4(1.0, 255.0, 65025.0, 16581375.0));
  packed -= packed.yzww * vec4(1.0 / 255.0, 1.0 / 255.0, 1.0 / 255.0, 0.0);
  gl_FragColor = packed;
}
`;

// Makes the hall's lamps. `own` remembers things to free, `quality` is "high", "medium" or "low".
export function createLamps(THREE, own, quality) {
  let size = 1280;
  let crowdSize = 1024;
  // How far from the middle of the small picture somebody may stand and still be drawn in it.
  let crowdReach = 9;
  if (quality === "low") {
    size = 640;
    crowdSize = 0;
  } else if (quality === "medium") {
    size = 1024;
    crowdSize = 768;
    crowdReach = 5;
  }
  function makePicture(width, height) {
    const target = own(new THREE.WebGLRenderTarget(width, height, { depthBuffer: true, generateMipmaps: false }));
    target.scissorTest = true;
    return target;
  }
  const picture = makePicture(size * 3, size * 2);
  const crowdPicture = makePicture(Math.max(1, crowdSize), Math.max(1, crowdSize));
  const eyes = LAMPS.map((lamp) => {
    const eye = new THREE.PerspectiveCamera(lamp.wide, 1, 1.5, FAR);
    eye.position.set(...lamp.place);
    eye.lookAt(new THREE.Vector3(...lamp.aim));
    eye.updateMatrixWorld();
    return eye;
  });
  const crowdEye = new THREE.PerspectiveCamera(16, 1, 1.5, FAR);
  crowdEye.position.set(...LAMPS[0].place);
  const views = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
  const uniforms = {
    lampPicture: { value: picture.texture },
    crowdPicture: { value: crowdPicture.texture },
    lampViews: { value: views },
    lampPlaces: { value: LAMPS.map((lamp) => { return new THREE.Vector3(...lamp.place); }) },
    lampColours: { value: LAMPS.map((lamp) => { return new THREE.Color(lamp.colour).multiplyScalar(lamp.strength); }) },
    lampTiles: { value: LAMPS.map((lamp) => { return lamp.tile; }).flat() },
    hasCrowd: { value: 0 },
    oculusPlace: { value: new THREE.Vector3() },
    oculusLight: { value: new THREE.Color(0x000000) },
    oculusStone: { value: new THREE.Vector3() },
    oculusStoneTop: { value: 1 },
  };
  function noteView(index, eye) {
    eye.updateMatrixWorld();
    views[index].copy(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
  }
  eyes.forEach((eye, index) => {
    noteView(index, eye);
  });

  const stillScene = new THREE.Scene();
  const crowdScene = new THREE.Scene();
  const lampPlace = { value: new THREE.Vector3() };

  // A material that only draws how far away things are. `names` and `place` are the vertex code of
  // things with joints.
  function distanceMaterial(moreUniforms, names, place) {
    return own(new THREE.ShaderMaterial({
      uniforms: Object.assign({ lampPlace }, moreUniforms),
      side: THREE.DoubleSide,
      vertexShader: `${names} varying vec3 roomPlace; void main() { ${place} roomPlace = (modelMatrix * vec4(transformed, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(roomPlace, 1.0); }`,
      fragmentShader: DISTANCE_FRAGMENT,
    }));
  }
  const stillMaterial = distanceMaterial({}, "", "vec3 transformed = position;");

  const formerColour = new THREE.Color();
  // Draws one scene of distances into one part of a picture.
  function draw(renderer, scene, eye, target, left, bottom, width, height) {
    const formerAlpha = renderer.getClearAlpha();
    renderer.getClearColor(formerColour);
    target.viewport.set(left, bottom, width, height);
    target.scissor.set(left, bottom, width, height);
    renderer.setRenderTarget(target);
    renderer.setClearColor(0xffffff, 1);
    renderer.clear();
    renderer.render(scene, eye);
    renderer.setRenderTarget(null);
    renderer.setClearColor(formerColour, formerAlpha);
  }

  let softness = "";
  if (quality === "high") {
    softness = "#define SOFT_LAMPS\n";
  }

  return {
    uniforms,
    distanceMaterial,
    // Adds the lamps' light to a lit material's shader. `skin` is how the surface takes it: { wet (0 to 1),
    // gloss, rimColour, fillColour }, all uniforms.
    light(shader, skin) {
      Object.assign(shader.uniforms, uniforms, skin);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\n" + VERTEX_NAMES)
        .replace("#include <project_vertex>", "#include <project_vertex>\n" + VERTEX_PLACE);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\n" + softness + FRAGMENT_NAMES)
        .replace("#include <opaque_fragment>", FRAGMENT_LIGHT + "#include <opaque_fragment>");
    },
    // Adds a mesh that stands still and stops the light. It follows `original` in where it is and whether
    // it can be seen.
    addStill(original) {
      const copy = new THREE.Mesh(original.geometry, stillMaterial);
      copy.position.copy(original.position);
      copy.rotation.copy(original.rotation);
      copy.frustumCulled = false;
      copy.userData.original = original;
      stillScene.add(copy);
    },
    // Adds somebody who walks about: a mesh and the material that draws its distance. Another part of the
    // same body comes with its own `shape`.
    addPerson(original, material, shape = original.geometry) {
      if (crowdSize === 0) {
        return;
      }
      const copy = new THREE.Mesh(shape, material);
      copy.userData.original = original;
      crowdScene.add(copy);
    },
    count: LAMPS.length,
    // Turns the cold lamp over the entrance down, so that whoever hides stands in the dark. 0 to 1.
    dimFront(amount) {
      uniforms.lampColours.value[2].set(LAMPS[2].colour).multiplyScalar(LAMPS[2].strength * (1 - amount * 0.72));
    },
    // Hands the materials that draw distances to the graphics card, which gets them ready without keeping the page waiting.
    makeReady(renderer) {
      renderer.setRenderTarget(picture);
      const ready = [renderer.compileAsync(stillScene, eyes[0]), renderer.compileAsync(crowdScene, crowdEye)];
      renderer.setRenderTarget(null);
      return Promise.all(ready);
    },
    // Draws what one lamp sees of the hall. Slow: only at the start and when a stone falls.
    drawStill(renderer, number) {
      for (const copy of stillScene.children) {
        copy.visible = copy.userData.original.visible;
      }
      const lamp = LAMPS[number];
      lampPlace.value.set(...lamp.place);
      const [left, bottom, width, height] = lamp.tile;
      draw(renderer, stillScene, eyes[number], picture, Math.round(left * size * 3), Math.round(bottom * size * 2), Math.round(width * size * 3), Math.round(height * size * 2));
    },
    // Draws the people round `centre` as the tower's light sees them.
    drawPeople(renderer, centre) {
      if (crowdSize === 0) {
        return;
      }
      for (const copy of crowdScene.children) {
        const { original } = copy.userData;
        copy.visible = original.visible && original.position.distanceTo(centre) < crowdReach;
        copy.position.copy(original.position);
        copy.rotation.copy(original.rotation);
        copy.scale.copy(original.scale);
      }
      crowdEye.lookAt(centre);
      noteView(3, crowdEye);
      lampPlace.value.set(...LAMPS[0].place);
      draw(renderer, crowdScene, crowdEye, crowdPicture, 0, 0, crowdSize, crowdSize);
      uniforms.hasCrowd.value = 1;
    },
    picture,
  };
}
