// What Solve the Riddle's rooms are built with: the one shader that lights every solid thing
// (lamps, the rolls of light as long lamps, wet reflections and the haze that glows round
// them), and the mason, who joins hundreds of blocks into a few big meshes.

const MOST_LIGHTS = { high: 9, medium: 9, low: 6 };
// Three lights can go through one hall side by side, each from lens to lens.
export const MOST_BEAMS = 8;
const MOST_FEET = 11;

// The haze between the eye and a point: it glows round every roll of light and every lamp.
export const HAZE_CODE = `
  uniform vec3 uBeamFrom[${MOST_BEAMS}];
  uniform vec3 uBeamTo[${MOST_BEAMS}];
  uniform float uBeamGlow[${MOST_BEAMS}];
  uniform vec3 uBeamColour;
  uniform vec3 uFogColour;
  uniform float uFogDensity;
  uniform vec3 uMist;
  uniform float uSeconds;
  uniform float uDark;
  uniform sampler2D uSmoke;
  vec3 hazeOver(vec3 colour, vec3 place, vec3 eye) {
    vec3 way = place - eye;
    float far = length(way);
    way /= far;
    float fog = 1.0 - exp(-far * uFogDensity);
    vec2 drift = way.xy / (abs(way.z) + 0.6);
    float cloud = texture2D(uSmoke, drift * 0.16 + vec2(uSeconds * 0.004, uSeconds * 0.002)).r;
    cloud = 0.35 + cloud * 1.3;
    vec3 glow = uFogColour * fog * cloud;
    // Mist that lies on the ground, thicker the further you look over it.
    glow += uMist * exp(-max(place.y, 0.0) * 0.9) * smoothstep(5.0, 30.0, far) * cloud;
    for (int index = 0; index < ${MOST_BEAMS}; index++) {
      if (uBeamGlow[index] > 0.001) {
        vec3 start = uBeamFrom[index] - eye;
        vec3 along = uBeamTo[index] - uBeamFrom[index];
        float slant = dot(way, along);
        float share = clamp((slant * dot(way, start) - dot(start, along)) / max(dot(along, along) - slant * slant, 0.001), 0.0, 1.0);
        vec3 near = start + along * share;
        near -= way * clamp(dot(near, way), 0.0, far);
        float gap = dot(near, near);
        // Gold close by, then rust red, and nothing a few metres on: the rest of a room stays blue.
        float wide = 1.0 / (1.0 + gap * 0.08);
        glow += uBeamGlow[index] * (vec3(0.6, 0.21, 0.09) * 0.27 * wide * wide + uBeamColour * 0.24 / (1.0 + gap * 1.1)) * cloud * (1.0 - exp(-far * 0.07));
      }
    }
    return (colour * (1.0 - fog) + glow) * uDark;
  }
`;

const VERTEX = `
  attribute vec4 aFace;
  attribute vec4 aTint;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec2 vUv;
  varying vec4 vFace;
  varying vec4 vTint;
  void main() {
    vec4 place = vec4(position, 1.0);
    vec3 facing = normal;
    #ifdef USE_INSTANCING
      place = instanceMatrix * place;
      facing = mat3(instanceMatrix) * facing;
    #endif
    place = modelMatrix * place;
    vPlace = place.xyz;
    vNormal = normalize(mat3(modelMatrix) * facing);
    vUv = uv;
    vFace = aFace;
    vTint = aTint;
    gl_Position = projectionMatrix * viewMatrix * place;
  }
`;

const FRAGMENT = `
  uniform sampler2D uPicture;
  uniform vec3 uShade;
  uniform vec3 uPale;
  uniform float uRelief;
  uniform float uShine;
  uniform float uOwnLight;
  uniform vec3 uAmbientUp;
  uniform vec3 uAmbientDown;
  uniform vec3 uLightPlace[LIGHTS];
  uniform vec4 uLightColour[LIGHTS];
  uniform vec3 uFeet[${MOST_FEET}];
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec2 vUv;
  varying vec4 vFace;
  varying vec4 vTint;
  ${HAZE_CODE}

  float heightAt(vec2 spot) {
    vec3 sampled = texture2D(uPicture, spot).rgb;
    #ifdef COLOURS
      return dot(sampled, vec3(0.5, 0.4, 0.1)) * 1.6;
    #else
      return sampled.g;
    #endif
  }

  void main() {
    vec3 sampled = texture2D(uPicture, vUv).rgb;
    vec3 normal = normalize(vNormal);
    vec3 toEye = normalize(cameraPosition - vPlace);
    if (dot(normal, toEye) < 0.0) {
      normal = -normal;
    }
    // How near the edge of a block this is: edges are worn round, and chipped pale.
    float wear = texture2D(uSmoke, vPlace.xy * 0.21 + vPlace.z * 0.17).g;
    float edge = min(vFace.z - abs(vFace.x), vFace.w - abs(vFace.y)) - wear * 0.055;
    float round = smoothstep(0.09, 0.0, edge);
    vec3 alongX = dFdx(vPlace);
    vec3 alongY = dFdy(vPlace);
    vec3 crossY = cross(alongY, normal);
    vec3 crossX = cross(normal, alongX);
    float area = dot(alongX, crossY);
    #ifdef RELIEF
      float height = heightAt(vUv);
      vec2 slope = vec2(heightAt(vUv + dFdx(vUv)) - height, heightAt(vUv + dFdy(vUv)) - height) * uRelief;
    #else
      vec2 slope = vec2(0.0);
    #endif
    slope -= vec2(dFdx(round), dFdy(round)) * 0.045;
    float far = length(cameraPosition - vPlace);
    slope *= 1.0 / (1.0 + far * 0.012);
    normal = normalize(abs(area) * normal - sign(area) * (slope.x * crossY + slope.y * crossX));

    #ifdef COLOURS
      vec3 colour = pow(sampled, vec3(2.2)) * vTint.rgb;
      float shine = uShine * (0.35 + smoothstep(0.32, 0.03, dot(sampled, vec3(0.4, 0.4, 0.2))) * WETNESS);
    #else
      vec3 colour = mix(uShade, uPale, sampled.r * sampled.r) * vTint.rgb;
      // Things that give light have no worn edges.
      colour += uPale * vTint.rgb * round * wear * wear * 0.5 * step(vTint.a, 0.3);
      float shine = uShine * (0.25 + sampled.b * 0.9 + round * 0.3);
    #endif
    // Everything is darker where it meets the ground, and in deep cuts.
    float corner = 0.42 + 0.58 * smoothstep(-0.2, 2.6, vPlace.y);
    #ifdef FLOOR
      corner = 1.0;
      for (int index = 0; index < ${MOST_FEET}; index++) {
        float gap = length(vPlace.xz - uFeet[index].xy) / max(uFeet[index].z, 0.01);
        corner *= mix(0.16, 1.0, smoothstep(0.85, 2.1, gap));
      }
    #endif

    vec3 light = mix(uAmbientDown, uAmbientUp, normal.y * 0.5 + 0.5);
    vec3 gleam = vec3(0.0);
    vec3 mirrored = reflect(-toEye, normal);
    float sharp = mix(9.0, 90.0, clamp(shine, 0.0, 1.0));
    for (int index = 0; index < LIGHTS; index++) {
      vec3 way = uLightPlace[index] - vPlace;
      float gap = dot(way, way);
      float reach = uLightColour[index].w;
      float share = 1.0 / (1.0 + gap * 9.0 / (reach * reach));
      share *= smoothstep(reach * reach * 2.4, 0.0, gap);
      way *= inversesqrt(gap);
      light += uLightColour[index].rgb * share * max(dot(normal, way) * 0.9 + 0.1, 0.0);
      gleam += uLightColour[index].rgb * share * pow(max(dot(mirrored, way), 0.0), sharp) * shine * 2.6;
    }
    for (int index = 0; index < ${MOST_BEAMS}; index++) {
      if (uBeamGlow[index] > 0.001) {
        vec3 start = uBeamFrom[index] - vPlace;
        vec3 along = uBeamTo[index] - uBeamFrom[index];
        float share = clamp(-dot(start, along) / dot(along, along), 0.0, 1.0);
        vec3 near = start + along * share;
        float gap = dot(near, near);
        light += uBeamColour * uBeamGlow[index] * max(dot(normal, near * inversesqrt(gap)) * 0.75 + 0.25, 0.0) * 3.6 / (1.0 + gap * 0.16 + gap * gap * 0.002);
        // The long streak a roll of light lays on wet stone.
        float slant = dot(mirrored, along);
        share = clamp((slant * dot(mirrored, start) - dot(start, along)) / max(dot(along, along) - slant * slant, 0.001), 0.0, 1.0);
        near = start + along * share;
        gap = dot(near, near);
        gleam += uBeamColour * uBeamGlow[index] * pow(max(dot(mirrored, near * inversesqrt(gap)), 0.0), sharp) * shine * 7.0 / (1.0 + gap * 0.03);
      }
    }
    vec3 lit = colour * light * corner + gleam * (0.3 + colour * 1.6);
    lit += colour * (vTint.a + uOwnLight);
    gl_FragColor = vec4(hazeOver(lit, vPlace, cameraPosition), 1.0);
  }
`;

// Light that washes up a wall from a lamp at its foot, or fills a doorway: a flat piece added to
// what is behind it, brightest at its foot (v is 0) and soft at its sides.
const WASH_VERTEX = `
  attribute vec4 aTint;
  varying vec2 vUv;
  varying vec3 vPlace;
  varying vec4 vTint;
  void main() {
    vUv = uv;
    vTint = aTint;
    vPlace = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
  }
`;

const WASH_FRAGMENT = `
  uniform sampler2D uSmoke;
  uniform float uFogDensity;
  uniform float uDark;
  varying vec2 vUv;
  varying vec3 vPlace;
  varying vec4 vTint;
  void main() {
    float side = abs(vUv.x * 2.0 - 1.0);
    // The cone opens towards its top.
    float spread = mix(vTint.a, 1.0, vUv.y);
    float across = 1.0 - smoothstep(0.1, 1.0, side / spread);
    float up = pow(max(1.0 - vUv.y, 0.0), 1.7) * smoothstep(0.0, 0.03, vUv.y);
    float grain = 0.75 + texture2D(uSmoke, vPlace.xy * 0.3 + vPlace.z * 0.21).g * 0.5;
    float far = length(vPlace - cameraPosition);
    gl_FragColor = vec4(vTint.rgb * across * up * grain * exp(-far * uFogDensity) * uDark, 1.0);
  }
`;

// The values every shader in the rooms shares.
export function createSharedUniforms(THREE, { pictures, quality }) {
  const lightCount = MOST_LIGHTS[quality];
  function vectors(count) {
    return Array.from({ length: count }, () => {
      return new THREE.Vector3();
    });
  }
  return {
    uBeamFrom: { value: vectors(MOST_BEAMS) },
    uBeamTo: { value: vectors(MOST_BEAMS) },
    uBeamGlow: { value: Array.from({ length: MOST_BEAMS }, () => { return 0; }) },
    uBeamColour: { value: new THREE.Vector3(1, 0.5, 0.12) },
    uFogColour: { value: new THREE.Vector3(0.02, 0.02, 0.05) },
    uFogDensity: { value: 0.02 },
    uMist: { value: new THREE.Vector3() },
    uSeconds: { value: 0 },
    // 0 in the middle of a walk, when one place gives way to the next.
    uDark: { value: 1 },
    uSmoke: { value: pictures.get("smoke") },
    uAmbientUp: { value: new THREE.Vector3() },
    uAmbientDown: { value: new THREE.Vector3() },
    uLightPlace: { value: vectors(lightCount) },
    // Red, green, blue and reach for each lamp, one after the other.
    uLightColour: { value: new Float32Array(lightCount * 4) },
    // Where pedestals stand, so that they throw a shadow round their feet: x, z and radius.
    uFeet: { value: vectors(MOST_FEET) },
  };
}

// The kinds of surface: which picture, how many metres it covers, and how it takes light.
// `shade` and `pale` are the darkest and palest colour of a data picture.
const SURFACES = {
  circuit: { picture: "circuit", metres: 5, shade: [0.012, 0.013, 0.026], pale: [0.27, 0.26, 0.36], relief: 0.05, shine: 0.5 },
  panel: { picture: "panel", metres: 8, shade: [0.01, 0.01, 0.021], pale: [0.21, 0.2, 0.3], relief: 0.022, shine: 0.42 },
  spirals: { picture: "spirals", metres: 8, shade: [0.012, 0.01, 0.012], pale: [0.28, 0.22, 0.18], relief: 0.12, shine: 0.45 },
  metal: { picture: "metal", metres: 3, shade: [0.004, 0.004, 0.006], pale: [0.085, 0.08, 0.1], relief: 0.014, shine: 0.95 },
  skin: { picture: "metal", metres: 1.4, shade: [0.02, 0.018, 0.024], pale: [0.34, 0.3, 0.34], relief: 0.02, shine: 0.5 },
  steps: { picture: "panel", metres: 8, shade: [0.05, 0.05, 0.08], pale: [0.3, 0.29, 0.38], relief: 0.03, shine: 0.5 },
  wheel: { picture: "wheel", metres: 1, shade: [0.008, 0.008, 0.016], pale: [0.28, 0.25, 0.3], relief: 0.09, shine: 0.75 },
  floor: { picture: "floor", metres: 1, relief: 0.03, shine: 0.85, isColours: true, isFloor: true, wetness: "0.6" },
  ground: { picture: "ground", metres: 14, relief: 0.12, shine: 0.8, isColours: true, isFloor: true, wetness: "1.4" },
  planks: { picture: "planks", metres: 6, relief: 0.05, shine: 0.75, isColours: true, isFloor: true, wetness: "0.7" },
  glass: { picture: "glass", metres: 1, relief: 0, shine: 0.3, isColours: true, wetness: "0.2", ownLight: 0.75 },
  redLines: { picture: "redLines", metres: 6, relief: 0.03, shine: 0.4, isColours: true, wetness: "0.3", ownLight: 0.35 },
  gold: { picture: "metal", metres: 2, shade: [0.03, 0.02, 0.008], pale: [0.62, 0.42, 0.16], relief: 0.01, shine: 0.95 },
  grass: { picture: "metal", metres: 2, shade: [0.05, 0.055, 0.012], pale: [0.4, 0.39, 0.13], relief: 0, shine: 0.1 },
  lava: { picture: "lava", metres: 1, relief: 0, shine: 0.2, isColours: true, wetness: "0.0", ownLight: 1.5 },
  // Light on a wall or in a doorway: see WASH_FRAGMENT.
  wash: { picture: "metal", metres: 1 },
  // Things that shine by themselves; their colour is their tint.
  lamp: { picture: "metal", metres: 3, shade: [0.7, 0.7, 0.7], pale: [1, 1, 1], relief: 0, shine: 0 },
};

// Hands out the material of each surface. Returns { get(name), dispose() }.
export function createSurfaces(THREE, { uniforms, pictures, quality }) {
  const made = new Map();
  return {
    get(name) {
      if (made.has(name)) {
        return made.get(name);
      }
      if (name === "wash") {
        const wash = new THREE.ShaderMaterial({ vertexShader: WASH_VERTEX, fragmentShader: WASH_FRAGMENT, uniforms, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
        made.set(name, wash);
        return wash;
      }
      const { picture, shade = [0, 0, 0], pale = [1, 1, 1], relief, shine, isColours = false, isFloor = false, wetness = "0.0", ownLight = 0 } = SURFACES[name];
      const defines = { LIGHTS: MOST_LIGHTS[quality], WETNESS: wetness };
      if (isColours) {
        defines.COLOURS = 1;
      }
      if (isFloor) {
        defines.FLOOR = 1;
      }
      if (quality !== "low" && relief > 0) {
        defines.RELIEF = 1;
      }
      const material = new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        defines,
        side: THREE.DoubleSide,
        uniforms: {
          ...uniforms,
          uPicture: { value: pictures.get(picture) },
          uShade: { value: new THREE.Vector3(...shade) },
          uPale: { value: new THREE.Vector3(...pale) },
          uRelief: { value: relief },
          uShine: { value: shine },
          uOwnLight: { value: ownLight },
        },
      });
      made.set(name, material);
      return material;
    },
    dispose() {
      for (const material of made.values()) {
        material.dispose();
      }
      made.clear();
    },
  };
}

const PLAIN_TINT = [1, 1, 1, 0];
// For things that aren't blocks: no edge to wear.
const NO_FACE = [0, 0, 90, 90];

// Collects blocks and shapes by surface, and joins each surface into one mesh. `roundness` is
// the share of their sides that round things get: 1, or less for the low quality.
export function createMason(THREE, random, roundness = 1) {
  const heaps = new Map();
  const point = new THREE.Vector3();
  const facing = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const turning = new THREE.Matrix4();

  function heapOf(surface) {
    if (!heaps.has(surface)) {
      heaps.set(surface, { position: [], normal: [], uv: [], face: [], tint: [] });
    }
    return heaps.get(surface);
  }

  function addPoint(heap, place, normal, uv, face, tint) {
    heap.position.push(place[0], place[1], place[2]);
    heap.normal.push(normal[0], normal[1], normal[2]);
    heap.uv.push(uv[0], uv[1]);
    heap.face.push(...face);
    heap.tint.push(...tint);
  }

  // A flat piece with four corners, in order round it. `size` is its width and height in
  // metres; without `uvs` the picture is laid on by the metre from a random spot.
  function quad(surface, corners, { size, uvs = null, tint = PLAIN_TINT, hasEdge = true }) {
    const heap = heapOf(surface);
    const [first, second, third, fourth] = corners;
    const sideA = [second[0] - first[0], second[1] - first[1], second[2] - first[2]];
    const sideB = [fourth[0] - first[0], fourth[1] - first[1], fourth[2] - first[2]];
    const normal = [sideA[1] * sideB[2] - sideA[2] * sideB[1], sideA[2] * sideB[0] - sideA[0] * sideB[2], sideA[0] * sideB[1] - sideA[1] * sideB[0]];
    const length = Math.hypot(...normal);
    if (length === 0) {
      return;
    }
    const unit = normal.map((part) => {
      return part / length;
    });
    const metres = SURFACES[surface].metres;
    let spots = uvs;
    if (spots === null) {
      const left = random();
      const low = random();
      spots = [[left, low], [left + size[0] / metres, low], [left + size[0] / metres, low + size[1] / metres], [left, low + size[1] / metres]];
    }
    const signs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const index of [0, 1, 2, 0, 2, 3]) {
      let face = NO_FACE;
      if (hasEdge) {
        face = [(signs[index][0] * size[0]) / 2, (signs[index][1] * size[1]) / 2, size[0] / 2, size[1] / 2];
      }
      addPoint(heap, corners[index], unit, spots[index], face, tint);
    }
  }

  return {
    quad,

    // A block with its foot's middle at `at`. `top` is how wide and deep its top is, as shares of
    // the foot; `lean` moves the top sideways and back, in metres.
    block(surface, { at, size, turn = 0, top = [1, 1], lean = [0, 0], tint = PLAIN_TINT }) {
      const [width, height, depth] = size;
      const cosine = Math.cos(turn);
      const sine = Math.sin(turn);
      function corner(x, y, z) {
        let wide = 1;
        let deep = 1;
        if (y === 1) {
          [wide, deep] = top;
        }
        const localX = (x * width * wide) / 2 + lean[0] * y;
        const localZ = (z * depth * deep) / 2 + lean[1] * y;
        return [at[0] + localX * cosine + localZ * sine, at[1] + y * height, at[2] - localX * sine + localZ * cosine];
      }
      quad(surface, [corner(-1, 0, 1), corner(1, 0, 1), corner(1, 1, 1), corner(-1, 1, 1)], { size: [width, height], tint });
      quad(surface, [corner(1, 0, -1), corner(-1, 0, -1), corner(-1, 1, -1), corner(1, 1, -1)], { size: [width, height], tint });
      quad(surface, [corner(1, 0, 1), corner(1, 0, -1), corner(1, 1, -1), corner(1, 1, 1)], { size: [depth, height], tint });
      quad(surface, [corner(-1, 0, -1), corner(-1, 0, 1), corner(-1, 1, 1), corner(-1, 1, -1)], { size: [depth, height], tint });
      quad(surface, [corner(-1, 1, 1), corner(1, 1, 1), corner(1, 1, -1), corner(-1, 1, -1)], { size: [width, depth], tint });
      if (at[1] > 0.05) {
        quad(surface, [corner(-1, 0, -1), corner(1, 0, -1), corner(1, 0, 1), corner(-1, 0, 1)], { size: [width, depth], tint });
      }
    },

    // Something turned on a lathe: `outline` is [radius, height] from bottom to top. `at`
    // moves it, and `place` is a matrix, or null. `arc` is how far round it goes.
    lathe(surface, outline, { segments = 32, at = [0, 0, 0], place = null, tint = PLAIN_TINT, arc = Math.PI * 2, start = 0, uvFor = null }) {
      const heap = heapOf(surface);
      const sides = Math.max(5, Math.round(segments * roundness));
      const metres = SURFACES[surface].metres;
      let way = 0;
      const corners = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
      for (let part = 1; part < outline.length; part += 1) {
        const [lowRadius, lowHeight] = outline[part - 1];
        const [highRadius, highHeight] = outline[part];
        const length = Math.hypot(highRadius - lowRadius, highHeight - lowHeight);
        const outward = (highHeight - lowHeight) / length;
        const upward = -(highRadius - lowRadius) / length;
        for (let segment = 0; segment < sides; segment += 1) {
          for (const [around, up] of corners) {
            const angle = start + ((segment + around) / sides) * arc;
            const radius = lowRadius + (highRadius - lowRadius) * up;
            const height = lowHeight + (highHeight - lowHeight) * up;
            point.set(Math.sin(angle) * radius, height, Math.cos(angle) * radius);
            facing.set(Math.sin(angle) * outward, upward, Math.cos(angle) * outward);
            let uv = [(angle * Math.max(lowRadius, highRadius, 0.3)) / metres, (way + length * up) / metres];
            if (uvFor !== null) {
              uv = uvFor(point);
            }
            if (place !== null) {
              point.applyMatrix4(place);
              facing.transformDirection(place);
            }
            addPoint(heap, [point.x + at[0], point.y + at[1], point.z + at[2]], [facing.x, facing.y, facing.z], uv, NO_FACE, tint);
          }
        }
        way += length;
      }
    },

    // A curved sheet: pointAt(u, v) gives its places for u and v from 0 to 1, and tintAt(u, v)
    // its tint. Its light runs smoothly over it.
    patch(surface, mostColumns, mostRows, pointAt, tintAt) {
      const columns = Math.max(3, Math.round(mostColumns * roundness));
      const rows = Math.max(2, Math.round(mostRows * roundness));
      const heap = heapOf(surface);
      const metres = SURFACES[surface].metres;
      const step = 0.01;
      function normalAt(u, v) {
        const [left, right, low, high] = [pointAt(u - step, v), pointAt(u + step, v), pointAt(u, v - step), pointAt(u, v + step)];
        const sideU = right.map((value, axis) => { return value - left[axis]; });
        const sideV = high.map((value, axis) => { return value - low[axis]; });
        const normal = [sideU[1] * sideV[2] - sideU[2] * sideV[1], sideU[2] * sideV[0] - sideU[0] * sideV[2], sideU[0] * sideV[1] - sideU[1] * sideV[0]];
        const length = Math.hypot(...normal);
        if (length < 1e-9) {
          // A corner where the sheet has no width.
          return [0, 0, 1];
        }
        return normal.map((value) => { return value / length; });
      }
      for (let column = 0; column < columns; column += 1) {
        for (let row = 0; row < rows; row += 1) {
          for (const [right, up] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
            const u = (column + right) / columns;
            const v = (row + up) / rows;
            const place = pointAt(u, v);
            addPoint(heap, place, normalAt(u, v), [(place[0] + place[2] * 0.6) / metres, place[1] / metres], NO_FACE, tintAt(u, v));
          }
        }
      }
    },

    // Takes in a shape made by Three.js.
    take(surface, geometry, { place = null, tint = PLAIN_TINT }) {
      const heap = heapOf(surface);
      const metres = SURFACES[surface].metres;
      const { position, normal } = geometry.attributes;
      let { count } = position;
      if (geometry.index !== null) {
        count = geometry.index.count;
      }
      for (let step = 0; step < count; step += 1) {
        let index = step;
        if (geometry.index !== null) {
          index = geometry.index.getX(step);
        }
        point.fromBufferAttribute(position, index);
        facing.fromBufferAttribute(normal, index);
        // The picture is laid on from the side the surface looks to most.
        let uv = [point.x / metres, point.y / metres];
        if (Math.abs(facing.x) > 0.7) {
          uv = [point.z / metres, point.y / metres];
        } else if (Math.abs(facing.y) > 0.7) {
          uv = [point.x / metres, point.z / metres];
        }
        if (place !== null) {
          point.applyMatrix4(place);
          facing.transformDirection(place);
        }
        addPoint(heap, [point.x, point.y, point.z], [facing.x, facing.y, facing.z], uv, NO_FACE, tint);
      }
      geometry.dispose();
    },

    // A round limb from one point to another, thicker or thinner at its end.
    limb(surface, from, to, startRadius, endRadius, { segments = 8, tint = PLAIN_TINT, place = null }) {
      const start = new THREE.Vector3(...from);
      const way = new THREE.Vector3(...to).sub(start);
      const length = way.length();
      const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize());
      matrix.compose(start, turn, new THREE.Vector3(1, 1, 1));
      if (place !== null) {
        matrix.premultiply(place);
      }
      const bulge = Math.min(startRadius, length / 4);
      this.lathe(surface, [[0, -bulge * 0.6], [startRadius * 0.75, -bulge * 0.35], [startRadius, bulge * 0.3], [(startRadius + endRadius) * 0.53, length * 0.5], [endRadius, length - endRadius * 0.3], [endRadius * 0.7, length + endRadius * 0.35], [0, length + endRadius * 0.6]], { segments, tint, place: turning.copy(matrix) });
    },

    // Joins everything so far. Returns a list of { surface, geometry }.
    finish() {
      const pieces = [];
      for (const [surface, heap] of heaps) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(heap.position), 3));
        geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(heap.normal), 3));
        geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(heap.uv), 2));
        geometry.setAttribute("aFace", new THREE.BufferAttribute(new Float32Array(heap.face), 4));
        geometry.setAttribute("aTint", new THREE.BufferAttribute(new Float32Array(heap.tint), 4));
        pieces.push({ surface, geometry });
      }
      heaps.clear();
      return pieces;
    },
  };
}
