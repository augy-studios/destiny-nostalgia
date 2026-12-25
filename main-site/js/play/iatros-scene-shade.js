// The light and the air of Iatros's cave: the shader of every solid thing, the shadows that the
// light from the hole in the roof throws, and the haze that everything far off fades into.
//
// One light comes down through the hole. It's strongest round the middle area, colder over the
// upper one and lilac over the lower one. Its shadows are drawn once, because the cave stands still.

// The hole in the roof and the foot of its light.
export const HOLE = [14, 60, -50];
export const POOL = [12, 2, -38];
const MOST_LAMPS = { high: 8, medium: 8, low: 5 };
const SHADOW_SIZES = { high: 2048, medium: 1536, low: 1024 };
// The shadows cover a square this many metres wide round here.
const SHADOW_METRES = 132;
const SHADOW_MIDDLE = [-2, 8, -10];
// The way to the light, and the shadow map's depth in metres.
const SUN = [0.16, 1, -0.3];
const SHADOW_DEPTH = 130;

// The haze between the eye and a point.
export const AIR_CODE = `
  uniform float uSeconds;
  uniform float uPulse;
  uniform sampler2D uSmoke;
  vec3 airAt(vec3 place, vec3 eye, out float fog) {
    vec3 way = place - eye;
    float far = length(way);
    way /= far;
    fog = 1.0 - exp(-pow(far * 0.0138, 1.4));
    // Where along the look the haze sits, more or less.
    vec3 middle = eye + way * min(far * 0.7, 46.0);
    float red = smoothstep(8.0, -42.0, middle.x + middle.z * 0.25);
    vec3 air = mix(vec3(0.028, 0.092, 0.34), vec3(0.092, 0.052, 0.235), red);
    // Darker up in the vault and to the sides, and a glowing blue below, where there is no floor.
    air *= mix(1.0, 0.36, smoothstep(14.0, 46.0, middle.y));
    air = mix(air, vec3(0.05, 0.09, 0.42), smoothstep(-3.0, -26.0, place.y) * 0.85);
    // The light under the hole shines through all of it.
    vec2 flat2 = way.xz;
    vec2 toAxis = vec2(${POOL[0].toFixed(1)}, ${POOL[2].toFixed(1)}) - eye.xz;
    float along = clamp(dot(toAxis, flat2) / max(dot(flat2, flat2), 0.0001), 0.0, far);
    float gap = length(toAxis - flat2 * along);
    float high = eye.y + way.y * along;
    float shine = exp(-gap * gap / 230.0) * smoothstep(-12.0, 22.0, high) + exp(-gap * gap / 900.0) * 0.4;
    air += vec3(0.1, 0.27, 0.5) * shine;
    float cloud = texture2D(uSmoke, vec2(atan(way.x, way.z) * 0.9, way.y * 1.1) + vec2(uSeconds * 0.002, 0.0)).r;
    return air * (0.62 + cloud * 0.75) * (1.0 + uPulse * 0.1);
  }
`;

const VERTEX = `
  attribute vec4 aFace;
  attribute vec4 aTint;
  varying vec3 vPlace;
  varying vec3 vOwn;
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
    vOwn = place.xyz;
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
  uniform vec3 uGrowth;
  uniform vec3 uGlowColour;
  uniform float uMetres;
  uniform float uRelief;
  uniform float uShine;
  uniform float uOwnLight;
  uniform float uSunShare;
  uniform float uOpacity;
  uniform vec3 uSun;
  uniform mat4 uSunMatrix;
  uniform sampler2D uShadow;
  uniform vec3 uLampPlace[LAMPS];
  uniform vec4 uLampColour[LAMPS];
  varying vec3 vPlace;
  varying vec3 vOwn;
  varying vec3 vNormal;
  varying vec2 vUv;
  varying vec4 vFace;
  varying vec4 vTint;
  ${AIR_CODE}

  #ifdef ROUND_ABOUT
    // Laid on from all three sides at once, so that lumpy things have no seams.
    vec4 look(vec3 spot, vec3 share) {
      vec4 sum = vec4(0.0);
      sum += texture2D(uPicture, spot.zy) * share.x;
      sum += texture2D(uPicture, spot.xz) * share.y;
      sum += texture2D(uPicture, spot.xy + 0.37) * share.z;
      return sum;
    }
  #endif

  // How much of the light gets to a spot: 1 in the open. The second number is how open the sky
  // over it is, from a wide ring round it.
  vec2 openness(vec3 place, vec3 normal) {
    vec3 spot = (uSunMatrix * vec4(place + normal * 0.22, 1.0)).xyz;
    vec2 uv = spot.xy * 0.5 + 0.5;
    if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) {
      return vec2(1.0);
    }
    float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
    vec2 result = vec2(0.0);
    for (int index = 0; index < TAPS; index++) {
      float share = (float(index) + 0.5) / float(TAPS);
      float angle = turn + float(index) * 2.3999632;
      vec2 way = vec2(cos(angle), sin(angle)) * sqrt(share);
      float near = texture2D(uShadow, uv + way * 0.0034).r;
      result.x += smoothstep(-0.0075, -0.0035, near - spot.z);
      float wide = texture2D(uShadow, uv + way * 0.03).r;
      // Things a little higher than this spot shut the sky out most.
      float over = (spot.z - wide) * ${SHADOW_DEPTH.toFixed(1)};
      result.y += 1.0 - smoothstep(0.3, 5.0, over) * 0.85;
    }
    return result / float(TAPS);
  }

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 toEye = cameraPosition - vPlace;
    float far = length(toEye);
    toEye /= far;
    if (dot(normal, toEye) < 0.0) {
      normal = -normal;
    }
    vec4 blotch = texture2D(uSmoke, vOwn.xz * 0.041 + vOwn.y * 0.033);
    vec4 sampled;
    vec2 slope = vec2(0.0);
    #ifdef ROUND_ABOUT
      vec3 share = pow(abs(normal), vec3(5.0));
      share /= share.x + share.y + share.z;
      vec3 spot = vOwn / uMetres;
      sampled = look(spot, share);
      #ifdef RELIEF
        slope = vec2(look(spot + dFdx(spot), share).g - sampled.g, look(spot + dFdy(spot), share).g - sampled.g);
      #endif
    #else
      sampled = texture2D(uPicture, vUv);
      #ifdef RELIEF
        slope = vec2(texture2D(uPicture, vUv + dFdx(vUv)).g - sampled.g, texture2D(uPicture, vUv + dFdy(vUv)).g - sampled.g);
      #endif
    #endif
    slope *= uRelief;

    // How near the edge of a block this is: edges are worn round and chipped pale.
    float edge = min(vFace.z - abs(vFace.x), vFace.w - abs(vFace.y)) - blotch.a * 0.05;
    float worn = smoothstep(0.075, 0.0, edge);
    slope -= vec2(dFdx(worn), dFdy(worn)) * 0.04;
    vec3 alongX = dFdx(vPlace);
    vec3 alongY = dFdy(vPlace);
    vec3 crossY = cross(alongY, normal);
    vec3 crossX = cross(normal, alongX);
    float size = dot(alongX, crossY);
    slope /= 1.0 + far * 0.01;
    normal = normalize(max(abs(size), 0.000000000001) * normal - sign(size) * (slope.x * crossY + slope.y * crossX));

    vec3 colour = mix(uShade, uPale, sampled.r * sampled.r * 1.35) * vTint.rgb;
    colour *= 0.68 + blotch.g * 0.62;
    colour += uPale * vTint.rgb * worn * blotch.a * blotch.a * 0.55;
    float shine = uShine * (0.25 + sampled.b * 0.9 + worn * 0.3);
    // Moss or lichen, where it likes to be.
    float growth = smoothstep(0.42, 0.62, sampled.a * 0.55 + blotch.g * 0.35 + vTint.a * 0.62 - 0.22) * step(0.01, vTint.a);
    colour = mix(colour, uGrowth * (0.35 + sampled.a * 0.8 + sampled.g * 0.5) * (0.6 + blotch.a * 0.8), growth);
    shine *= 1.0 - growth * 0.85;

    vec2 open = openness(vPlace, normal);
    // Holes in the picture are darker, and so is whatever hangs under something.
    float deep = 0.45 + 0.55 * smoothstep(0.12, 0.55, sampled.g);

    float violet = smoothstep(6.0, -36.0, vPlace.x + vPlace.z * 0.3);
    vec3 up = mix(vec3(0.125, 0.24, 0.52), vec3(0.24, 0.17, 0.5), violet);
    vec3 down = mix(vec3(0.03, 0.05, 0.16), vec3(0.09, 0.035, 0.15), violet);
    vec3 light = mix(down, up, normal.y * 0.5 + 0.5) * (0.35 + open.y * 0.75);
    // The upper area gets more of the cave's own light.
    vec2 toUpper = vPlace.xz - vec2(22.0, 18.0);
    light *= 1.0 + 0.6 * exp(-dot(toUpper, toUpper) / 420.0);
    vec2 toPool = vPlace.xz - vec2(${POOL[0].toFixed(1)}, ${POOL[2].toFixed(1)});
    float pool = exp(-dot(toPool, toPool) / 520.0);
    vec3 sunlight = mix(mix(vec3(0.24, 0.46, 0.72), vec3(0.98, 0.62, 0.98), violet) * 1.25, vec3(1.15, 2.7, 3.3), pool);
    sunlight *= smoothstep(56.0, 34.0, vPlace.y) * mix(1.0, uSunShare, pool);
    sunlight *= open.x * (1.0 + uPulse * 0.12);
    light += sunlight * max(dot(normal, uSun), 0.0);
    // Light that the bright floor of the middle area throws back.
    vec3 toFloor = vec3(${POOL[0].toFixed(1)}, ${POOL[1].toFixed(1)}, ${POOL[2].toFixed(1)}) - vPlace;
    float gapToFloor = dot(toFloor, toFloor);
    light += vec3(0.1, 0.32, 0.46) * max(dot(normal, toFloor * inversesqrt(max(gapToFloor, 0.0001))) * 0.8 + 0.2, 0.0) * 1.9 * mix(0.6, 1.0, uSunShare) / (1.0 + gapToFloor * 0.0016);

    vec3 mirrored = reflect(-toEye, normal);
    float sharp = mix(8.0, 70.0, clamp(shine, 0.0, 1.0));
    vec3 gleam = sunlight * pow(max(dot(mirrored, uSun), 0.0), sharp) * shine * 1.6;
    // The blue air shines on everything seen from the side.
    gleam += up * pow(1.0 - clamp(dot(normal, toEye), 0.0, 1.0), 3.0) * (0.25 + shine) * 0.8 * open.y;
    for (int index = 0; index < LAMPS; index++) {
      vec3 way = uLampPlace[index] - vPlace;
      float gap = dot(way, way);
      float reach = uLampColour[index].w;
      float strength = smoothstep(reach * reach * 2.4, 0.0, gap) / (1.0 + gap * 9.0 / (reach * reach));
      way *= inversesqrt(max(gap, 0.0001));
      light += uLampColour[index].rgb * strength * max(dot(normal, way) * 0.85 + 0.15, 0.0);
      gleam += uLampColour[index].rgb * strength * pow(max(dot(mirrored, way), 0.0), sharp) * shine * 2.0;
    }
    vec3 lit = colour * light * deep + gleam * (0.25 + colour * 1.7) * deep;
    #ifdef PLATE
      lit += uGlowColour * sampled.a * 2.0;
    #endif
    lit += colour * uOwnLight;
    float fog;
    vec3 air = airAt(vPlace, cameraPosition, fog);
    gl_FragColor = vec4(mix(lit, air, fog), uOpacity);
  }
`;

const SHADOW_VERTEX = `
  uniform mat4 uSunMatrix;
  varying float vDepth;
  void main() {
    vec4 spot = uSunMatrix * modelMatrix * vec4(position, 1.0);
    vDepth = spot.z;
    gl_Position = spot;
  }
`;
const SHADOW_FRAGMENT = `
  varying float vDepth;
  void main() {
    gl_FragColor = vec4(vDepth, 0.0, 0.0, 1.0);
  }
`;

// The kinds of surface: which picture, how many metres it covers and how it takes light. `shade`
// and `pale` are its darkest and palest colour, `growth` the colour of what grows on it.
const SURFACES = {
  rock: { picture: "rock", metres: 15, isRound: true, shade: [0.012, 0.012, 0.034], pale: [0.4, 0.33, 0.5], growth: [0.72, 0.33, 0.05], relief: 1.5, shine: 0.16 },
  ground: { picture: "earth", metres: 6, isRound: true, shade: [0.02, 0.03, 0.03], pale: [0.22, 0.27, 0.24], growth: [0.13, 0.17, 0.045], relief: 0.3, shine: 0.16 },
  sand: { picture: "sand", metres: 13, isRound: true, shade: [0.8, 0.46, 0.5], pale: [1.9, 1.25, 1.3], growth: [0.3, 0.22, 0.3], relief: 0.3, shine: 0.05 },
  moss: { picture: "earth", metres: 2.6, isRound: true, shade: [0.5, 0.12, 0.01], pale: [3.4, 1.1, 0.08], growth: [1.6, 0.9, 0.05], relief: 0.3, shine: 0.08 },
  slab: { picture: "slab", metres: 9, shade: [0.02, 0.026, 0.034], pale: [0.72, 0.78, 0.8], growth: [0.95, 0.36, 0.05], relief: 0.5, shine: 0.5 },
  beam: { picture: "slab", metres: 16, shade: [0.42, 0.4, 0.48], pale: [0.75, 0.72, 0.82], growth: [0.2, 0.1, 0.1], relief: 0.3, shine: 0.3, ownLight: 0.16 },
  panel: { picture: "panel", metres: 5, shade: [0.006, 0.008, 0.016], pale: [0.34, 0.36, 0.42], growth: [0.2, 0.13, 0.08], relief: 0.42, shine: 0.75 },
  circuit: { picture: "circuit", metres: 5.2, shade: [0.07, 0.085, 0.13], pale: [1, 1.05, 1.2], growth: [0.2, 0.2, 0.2], relief: 0.18, shine: 0.9, ownLight: 0.05, sunShare: 0.36 },
  plate: { picture: "plate", metres: 1, shade: [0.07, 0.064, 0.07], pale: [0.95, 0.9, 0.92], growth: [0.5, 0.24, 0.04], relief: 0.5, shine: 0.8, isPlate: true },
  plant: { picture: "rock", metres: 1.6, isRound: true, shade: [0.03, 0.03, 0.02], pale: [0.75, 0.7, 0.6], growth: [0.5, 0.4, 0.05], relief: 0.16, shine: 0.35, ownLight: 0.05 },
  // White plates, scuffed and scratched. They take less of the light in the middle area, where they
  // would lose their shape.
  armour: { picture: "slab", metres: 2.7, isRound: true, shade: [0.44, 0.45, 0.5], pale: [0.84, 0.86, 0.94], growth: [0.2, 0.1, 0.1], relief: 0.05, shine: 0.6, ownLight: 0.17, sunShare: 0.32 },
  // The same metal, blackened: for small figures that stand in the light.
  soot: { picture: "panel", metres: 1.4, isRound: true, shade: [0.012, 0.01, 0.012], pale: [0.17, 0.125, 0.105], growth: [0.1, 0.05, 0.05], relief: 0.03, shine: 0.5 },
  bronze: { picture: "panel", metres: 1.4, isRound: true, shade: [0.03, 0.018, 0.01], pale: [0.62, 0.36, 0.17], growth: [0.2, 0.1, 0.1], relief: 0.07, shine: 0.95 },
};

// Everything the shaders share, the materials and the shadows. Returns { uniforms, get(surface),
// drawShadows(scene), dispose() }.
export function createShade(THREE, { renderer, pictures, quality }) {
  const lampCount = MOST_LAMPS[quality];
  const sun = new THREE.Vector3(...SUN).normalize();
  const shadow = new THREE.WebGLRenderTarget(SHADOW_SIZES[quality], SHADOW_SIZES[quality], { type: THREE.HalfFloatType });
  // The matrix that lays the cave flat, as the light sees it.
  const eye = new THREE.Matrix4();
  eye.lookAt(sun, new THREE.Vector3(), new THREE.Vector3(0, 0, -1));
  eye.setPosition(new THREE.Vector3(...SHADOW_MIDDLE).addScaledVector(sun, SHADOW_DEPTH / 2));
  const half = SHADOW_METRES / 2;
  const sunMatrix = new THREE.Matrix4().makeOrthographic(-half, half, half, -half, 0, SHADOW_DEPTH).multiply(eye.invert());
  const uniforms = {
    uSeconds: { value: 0 },
    // The lift of the light on every four.
    uPulse: { value: 0 },
    uSmoke: { value: pictures.get("smoke") },
    uSun: { value: sun },
    uSunMatrix: { value: sunMatrix },
    uShadow: { value: shadow.texture },
    uLampPlace: { value: Array.from({ length: lampCount }, () => { return new THREE.Vector3(0, -900, 0); }) },
    // Red, green, blue and reach for each lamp, one after the other.
    uLampColour: { value: new Float32Array(lampCount * 4).fill(0.001) },
    // The colour that the lit plate glows in.
    uGlowColour: { value: new THREE.Vector3() },
  };
  let taps = 10;
  if (quality === "low") {
    taps = 5;
  }
  const made = new Map();

  function make(name, { opacity = 1 } = {}) {
    const { picture, metres, isRound = false, isPlate = false, shade, pale, growth, relief, shine, ownLight = 0, sunShare = 1 } = SURFACES[name];
    const defines = { LAMPS: lampCount, TAPS: taps };
    if (isRound) {
      defines.ROUND_ABOUT = 1;
    }
    if (isPlate) {
      defines.PLATE = 1;
    }
    if (quality !== "low") {
      defines.RELIEF = 1;
    }
    return new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      defines,
      side: THREE.DoubleSide,
      transparent: opacity < 1,
      uniforms: {
        ...uniforms,
        uPicture: { value: pictures.get(picture) },
        uShade: { value: new THREE.Vector3(...shade) },
        uPale: { value: new THREE.Vector3(...pale) },
        uGrowth: { value: new THREE.Vector3(...growth) },
        uMetres: { value: metres },
        uRelief: { value: relief },
        uShine: { value: shine },
        uOwnLight: { value: ownLight },
        uSunShare: { value: sunShare },
        uOpacity: { value: opacity },
      },
    });
  }

  return {
    uniforms,
    get(name) {
      if (!made.has(name)) {
        made.set(name, make(name));
      }
      return made.get(name);
    },
    // Draws the shadows of everything visible in the scene, once.
    drawShadows(scene) {
      const material = new THREE.ShaderMaterial({ vertexShader: SHADOW_VERTEX, fragmentShader: SHADOW_FRAGMENT, uniforms: { uSunMatrix: { value: sunMatrix } }, side: THREE.DoubleSide });
      const camera = new THREE.PerspectiveCamera();
      const colour = new THREE.Color();
      renderer.getClearColor(colour);
      const alpha = renderer.getClearAlpha();
      // White is far away: nothing in the light's way.
      renderer.setClearColor(0xffffff, 1);
      scene.overrideMaterial = material;
      renderer.setRenderTarget(shadow);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      scene.overrideMaterial = null;
      renderer.setClearColor(colour, alpha);
      material.dispose();
    },
    dispose() {
      shadow.dispose();
      for (const material of made.values()) {
        material.dispose();
      }
    },
  };
}

// How many metres a surface's picture covers, for whoever lays it on.
export function metresOf(surface) {
  return SURFACES[surface].metres;
}
