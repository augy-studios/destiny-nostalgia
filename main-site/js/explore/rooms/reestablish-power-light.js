// Explore: how light and dust fall on Ishtar Chronoscopic Analysis when you
// can fly anywhere. The game only looks at its town from the street; from the
// Spire's top or the basin the same dust has to lie low and thin out upwards.
// The changes are made to the finished materials of this one visit, so the
// game's own shaders stay as they are.

// How far from its middle, on the line from the town to the Spire, the land
// starts to be lost in the dust, and where it's gone.
const LAND_MIDDLE = -130;
const LAND_FADES = [640, 960];

// What the scene's shader says, and what it says here. Every pair has to be
// found, or the room can't be built (and the still view shows instead).
const HAZE_WORDS = "float thick = 1.0 - exp(-far * uAir * exp(-max(0.0, vPlace.y) * 0.006));";
// The dust lies on the land up to DUST_HEIGHT and is thick below the shelf.
// Its depth between two places is worked out exactly, so it never jumps.
const HAZE_HERE = `
    float dusty = exp(-max(0.0, vPlace.y) * 0.006);
    float through = far;
    if (uSunShare > 0.0) {
      dusty = dustBetween(cameraPosition.y, vPlace.y) * mix(1.3, 0.85, smoothstep(0.2, 0.8, toEye.y));
      // The air in the canyon is clear, and the dust stands over the basin (10, 03).
      through = far * far / (far + 150.0) * 1.3;
    }
    float thick = 1.0 - exp(-through * uAir * dusty);
    if (uSunShare > 0.0) {
      // The land has no edge: far out all of it is lost in the dust.
      float lost = smoothstep(${LAND_FADES[0]}.0, ${LAND_FADES[1]}.0, length(vPlace.xz - vec2(0.0, ${LAND_MIDDLE}.0)));
      if (lost > 0.34 + 0.3 * grain) {
        discard;
      }
      thick = max(thick, smoothstep(0.0, 0.3, lost));
    }`;
const DUST_START = `
  float dustUpTo(float height) {
    if (height < 0.0) {
      return height * 1.7 - 28.0 * (exp(height / 40.0) - 1.0);
    }
    return 52.0 * (1.0 - exp(-height / 52.0));
  }
  float dustBetween(float first, float second) {
    if (abs(second - first) < 0.5) {
      if (first < 0.0) {
        return 1.7 - 0.7 * exp(first / 40.0);
      }
      return exp(-first / 52.0);
    }
    return (dustUpTo(second) - dustUpTo(first)) / (second - first);
  }
  void main() {`;

// The Spire is seen from close by here, so its own fixed haze goes, and grain,
// joints and rust come in as you get near.
const SPIRE_HAZE = "thick = mix(thick, mix(0.32, 0.86, smoothstep(58.0, 0.0, vPlace.y)), isTower);";
const SPIRE_AIR = "thick *= mix(0.72, 1.0, smoothstep(10.0, -70.0, vPlace.y));";
const SPIRE_PALE = "colour *= vec3(1.12, 1.3, 1.6);";
const SPIRE_CLOSE = `
      float isPale = smoothstep(0.55, 0.75, vTint.r) * smoothstep(1.6, 1.4, vTint.r / max(vTint.b, 0.001));
      vec2 onWall = vec2(vPlace.x + vPlace.z, vPlace.y);
      vec3 grit = texture2D(uNoise, onWall * 0.21).rgb;
      vec3 finer = texture2D(uNoise, onWall * 1.3 + 0.3).rgb;
      vec3 streaks = texture2D(uNoise, onWall * vec2(0.11, 0.006) + 0.6).rgb;
      colour = mix(colour, dot(colour, vec3(0.35, 0.5, 0.15)) * vec3(1.14, 1.0, 0.8), isPale * 0.6);
      colour *= vec3(1.16, 1.22, 1.34) * (0.84 + 0.18 * grit.g + 0.14 * finer.b);
      float rust = smoothstep(0.56, 0.75, streaks.r + (grit.r - 0.5) * 0.24) * smoothstep(0.12, 0.0, fract(vPlace.y / 21.0 + 0.23) * 0.42 - 0.02);
      colour = mix(colour, colour * vec3(0.92, 0.55, 0.34), rust * isPale * 0.55);`;

// So much dust stands round it that its shadows are pale (01, 04).
const SUN_WORDS = "sun = sunAt(vPlace, normalize(vNormal), grain) * sunFacing;";
const SOFT_SUN = "sun = mix(0.42, 1.0, sunAt(vPlace, normalize(vNormal), grain)) * sunFacing;";

// Rock is painted from three sides instead of along its mesh, so that no
// block is stretched, and its light follows the broken faces.
const ROCK_PAINT = "vec4 painted = texture2D(uPaint, vUv);";
const ROCK_PAINT_HERE = `
    vec3 broken = normalize(cross(dFdx(vPlace), dFdy(vPlace)));
    if (dot(broken, normal) < 0.0) {
      broken = -broken;
    }
    // Not every single piece of the net may show.
    broken = normalize(mix(broken, normal, 0.55));
    vec3 facing = pow(abs(broken), vec3(4.0));
    facing /= facing.x + facing.y + facing.z;
    vec3 chips = texture2D(uPaint, vPlace.zy / 19.0).rgb * facing.x + texture2D(uPaint, vPlace.xz / 19.0).rgb * facing.y + texture2D(uPaint, vPlace.xy / 19.0).rgb * facing.z;
    vec3 flecks = texture2D(uNoise, vPlace.zy * 0.62).rgb * facing.x + texture2D(uNoise, vPlace.xz * 0.62).rgb * facing.y + texture2D(uNoise, vPlace.xy * 0.62).rgb * facing.z;
    // Blocks within blocks, with dark gaps between them.
    vec3 bendy = (texture2D(uNoise, vPlace.xz * 0.012 + vPlace.y * 0.017).rgb - 0.5) * 9.0;
    vec2 onFace = mix(vec2(vPlace.x + vPlace.z * 0.35, vPlace.y), vec2(vPlace.z + vPlace.x * 0.35, vPlace.y), step(abs(broken.z), abs(broken.x)));
    onFace = mix(onFace, vPlace.xz, step(0.72, abs(broken.y)));
    vec4 big = blockOf(onFace + bendy.xy * 0.16, vec2(9.0, 6.4));
    vec4 small = blockOf(onFace + bendy.zx * 0.1 + big.y * 5.0, vec2(2.9, 1.9));
    // The gaps are open in some places and shut in others.
    float isOpenGap = smoothstep(0.36, 0.62, texture2D(uNoise, onFace * 0.043).r);
    float gaps = mix(1.0, big.x, 0.2 + 0.5 * isOpenGap) * mix(1.0, small.x, (0.12 + 0.35 * isOpenGap) * smoothstep(420.0, 90.0, length(cameraPosition - vPlace)));
    // Grit and small breaks that only show from a few metres away.
    float isClose = smoothstep(32.0, 4.0, length(cameraPosition - vPlace));
    vec3 breaks = texture2D(uNoise, onFace * vec2(1.1, 1.9)).rgb;
    vec3 finest = texture2D(uNoise, onFace * 4.7 + 0.37).rgb;
    float broke = smoothstep(0.42, 0.5, breaks.r) * 0.5 + smoothstep(0.52, 0.6, breaks.g) * 0.5;
    vec4 tiny = vec4(1.0, 0.5, 0.0, 0.0);
    if (isClose > 0.0) {
      tiny = blockOf(onFace + (breaks.rg - 0.5) * 0.7 + small.y * 3.0, vec2(1.15, 0.7));
      tiny = mix(vec4(1.0, 0.5, 0.0, 0.0), tiny, isClose);
    }
    float greyer = dot(chips, vec3(0.4, 0.45, 0.15));
    float even = mix(greyer, 0.3, 0.72);
    vec4 painted = vec4(mix(even * vec3(1.46, 0.79, 0.485), chips, 0.12), 1.0);
    painted.rgb *= (0.7 + 0.55 * flecks.g) * (0.45 + 0.55 * gaps) * (0.94 + 0.14 * big.y) * (0.95 + 0.12 * small.y);
    painted.rgb *= mix(1.0, (0.86 + 0.2 * broke) * (0.78 + 0.44 * finest.g), isClose) * (0.72 + 0.28 * tiny.x) * (0.94 + 0.12 * tiny.y);
    // How far the stone stands out: worn blocks, ledges and chips.
    float relief = min(big.w / 0.42, 1.0) * 1.1 + min(small.w / 0.5, 1.0) * 0.42;
    float here = roughAt(onFace);
    vec2 rise = vec2(roughAt(onFace + vec2(0.55, 0.0)) - here, roughAt(onFace + vec2(0.0, 0.55)) - here) / 0.55;`;
// A place's block in a wall of broken stone, `size` metres each: how far it is
// from its gaps (0 to 1), a number of its own, which way it leans, and its
// height as a worn block, which falls off slowly towards the gaps.
const BLOCKS = `
  // Ledges, bulges and chips on a face, in metres.
  float roughAt(vec2 at) {
    return texture2D(uNoise, at * vec2(0.016, 0.075)).g * 1.5 + texture2D(uNoise, at * 0.05 + 0.2).r * 2.2 + texture2D(uNoise, at * 0.19).b * 0.7;
  }
  float numberOf(vec2 at) {
    vec3 mixed = fract(vec3(at.xyx) * 0.1031);
    mixed += dot(mixed, mixed.yzx + 33.33);
    return fract((mixed.x + mixed.y) * mixed.z);
  }
  vec4 blockOf(vec2 at, vec2 size) {
    vec2 place = at / size;
    vec2 cell = floor(place);
    float nearest = 9.0;
    float second = 9.0;
    vec2 own = cell;
    for (int index = 0; index < 9; index++) {
      vec2 one = cell + vec2(float(index % 3) - 1.0, float(index / 3) - 1.0);
      vec2 way = one + 0.12 + 0.76 * vec2(numberOf(one), numberOf(one + 31.0)) - place;
      float far = max(abs(way.x) * 0.8 + abs(way.y) * 0.45, abs(way.y));
      if (far < nearest) {
        second = nearest;
        nearest = far;
        own = one;
      } else {
        second = min(second, far);
      }
    }
    return vec4(smoothstep(0.0, 0.055, second - nearest), numberOf(own + 5.0), numberOf(own + 77.0) - 0.5, second - nearest);
  }
  void main() {`;
// Every block leans its own way, and has bumps of its own.
const ROCK_BUMPS_BEFORE = "// Sand and dust: most where the shape says so";
const ROCK_BUMPS = `
    normal = normalize(mix(normal, broken, 0.75 * smoothstep(0.92, 0.6, normal.y)));
    vec3 aside = normalize(cross(vec3(0.0, 1.0, 0.02), normal));
    normal = normalize(normal + aside * (big.z * 0.4 + small.z * 0.28 + tiny.z * 0.3) + vec3(0.0, (big.y - 0.45) * 0.3 + (small.y - 0.5) * 0.2 + (tiny.y - 0.5) * 0.25, 0.0));
    vec3 placeX = dFdx(vPlace);
    vec3 placeY = dFdy(vPlace);
    vec3 riseX = cross(placeY, normal);
    vec3 riseY = cross(normal, placeX);
    float area = dot(placeX, riseX);
    vec3 slopes = sign(area) * (dFdx(relief) * riseX + dFdy(relief) * riseY);
    float isNear = smoothstep(420.0, 60.0, length(cameraPosition - vPlace));
    vec3 blockSlope = slopes / max(abs(area), 0.000001);
    blockSlope *= min(1.0, 0.9 / max(0.001, length(blockSlope)));
    // The two directions that onFace runs in.
    vec3 alongFace = mix(vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, 1.0), step(abs(broken.z), abs(broken.x)));
    vec3 upFace = mix(vec3(0.0, 1.0, 0.0), vec3(0.0, 0.0, 1.0), step(0.72, abs(broken.y)));
    alongFace = mix(alongFace, vec3(1.0, 0.0, 0.0), step(0.72, abs(broken.y)));
    normal = normalize(normal - blockSlope * 0.6 * isNear - (alongFace * rise.x + upFace * rise.y) * (0.24 + 0.3 * isNear));
    normal = normalize(normal + (flecks - 0.5) * 0.26 * smoothstep(160.0, 20.0, length(cameraPosition - vPlace)) + ((breaks - 0.5) * 0.36 + (finest - 0.5) * 0.24) * isClose);
    `;
// Out here the dust is paler than the red sand of the street (03, 13).
const DUST_WORDS = "vec3(0.5, 0.186, 0.108)";
const ROCK_DUST = "vec3(0.47, 0.235, 0.128)";
const BASIN_DUST = "vec3(0.56, 0.29, 0.15)";

// How the scene's shader reads the depth in the sun's map of the town.
const SUN_DEPTH_WORDS = "inMap.z * 220.0 - 0.07";
// Where the sun only grazes a face, the map's coarse steps would show as dots:
// the slack grows with the slope, and the face's own light fades first.
const SUN_START_WORDS = "float sunAt(vec3 place, vec3 normal, float grain) {";
const SUN_START = `${SUN_START_WORDS}
    float facingSun = clamp(dot(normal, uSun), 0.05, 1.0);
    float slope = min(7.0, sqrt(1.0 - facingSun * facingSun) / facingSun);`;
const ROCK_SUN_WORDS = "sun = sunAt(vPlace, normalize(vNormal), grain) * sunFacing;";
const ROCK_SUN = "sun = sunAt(vPlace, broken, grain) * sunFacing * smoothstep(0.05, 0.3, dot(broken, uSun));";

// The cliff under the mast stands in full sun in the real place (02), so only
// what is near it throws a shadow there, not the canyon behind.
const SHADE_WORDS = "float total = 0.0;";
const SHADE_HERE = `float total = 0.0;
    vec2 fromCliff = abs(place.xz - vec2(59.0, 82.0));
    float shadeReach = mix(1000.0, 30.0, step(fromCliff.x, 22.0) * step(fromCliff.y, 38.0));`;
const SUN_TAPS_WORDS = "total += step(depth, stored.r + stored.g);";
const SUN_TAPS_HERE = "total += max(step(depth, stored.r + stored.g), step(stored.r + stored.g, depth - shadeReach));";

// Replaces `words` by `ours` in a shader, or says what has changed.
function change(shader, words, ours) {
  if (!shader.includes(words)) {
    throw new Error(`the scene's shader no longer says: ${words}`);
  }
  return shader.replace(words, ours);
}

// The sky is browner and darker overhead, with long torn clouds (01, 02, 05).
const SKY_WORDS = "mix(vec3(0.86, 0.45, 0.2), vec3(0.14, 0.06, 0.044), pow(high, 0.5))";
const SKY_HERE = "mix(vec3(0.95, 0.485, 0.205), vec3(0.128, 0.058, 0.05), 1.0 - exp(-high * 4.6))";
const CLOUD_WORDS = "colour *= 0.82 + dust * 0.4;";
const CLOUDS_HERE = `
    vec2 drift = vec2(way.x, way.z) / (0.16 + max(0.0, way.y));
    vec3 bent = texture2D(uNoise, drift * 0.021 + 0.2).rgb;
    float cloud = texture2D(uNoise, drift * vec2(0.05, 0.028) + bent.rg * 0.22).r * 0.6 + texture2D(uNoise, drift * vec2(0.13, 0.08) + bent.gb * 0.3).g * 0.4;
    float high = smoothstep(0.02, 0.2, way.y);
    colour *= 0.9 + dust * 0.2 + (cloud - 0.5) * 0.85 * high;
    colour += vec3(0.16, 0.075, 0.035) * smoothstep(0.56, 0.78, cloud) * high * smoothstep(0.75, 0.2, way.y);`;

// Gives a finished material the low dust and that sky's colours.
function thinUpwards(shader) {
  return change(change(change(shader, SKY_WORDS, SKY_HERE), HAZE_WORDS, HAZE_HERE), "void main() {", DUST_START);
}

// The dust of this visit, in every material of the scene that has the haze.
export function dressScene(scene) {
  const dressed = new Set();
  scene.traverse((thing) => {
    if (thing.isMesh !== true) {
      return;
    }
    for (const material of [thing.material].flat()) {
      if (!dressed.has(material) && typeof material.fragmentShader === "string" && material.fragmentShader.includes(HAZE_WORDS)) {
        dressed.add(material);
        material.fragmentShader = thinUpwards(material.fragmentShader);
        material.needsUpdate = true;
      } else if (!dressed.has(material) && typeof material.fragmentShader === "string" && material.fragmentShader.includes(CLOUD_WORDS)) {
        dressed.add(material);
        material.fragmentShader = change(change(material.fragmentShader, SKY_WORDS, SKY_HERE), CLOUD_WORDS, CLOUDS_HERE);
        material.needsUpdate = true;
      }
    }
  });
}

// A material of our own out of one of the scene's. `sunMap` is one of those
// made below, `changes` more pairs of words, `settings` other uniforms. With
// `isOneSided` its back isn't drawn.
function ownMaterial(THREE, material, sunMap, changes, settings = {}, isOneSided = false) {
  let { fragmentShader } = material;
  if (fragmentShader.includes(HAZE_WORDS)) {
    fragmentShader = thinUpwards(fragmentShader);
  }
  fragmentShader = change(fragmentShader, SUN_DEPTH_WORDS, `inMap.z * ${sunMap.depth.toFixed(1)} - ${sunMap.slack.toFixed(2)} - slope * ${sunMap.spread.toFixed(2)}`);
  fragmentShader = change(fragmentShader, SUN_START_WORDS, SUN_START);
  for (const [words, ours] of changes) {
    fragmentShader = change(fragmentShader, words, ours);
  }
  const defines = { ...material.defines, SUN_LIFT: sunMap.lift.toFixed(2) };
  let side = THREE.DoubleSide;
  if (isOneSided) {
    side = THREE.FrontSide;
  }
  if (defines.IS_ROCK !== undefined) {
    delete defines.HAS_DENTS;
  }
  return new THREE.ShaderMaterial({
    vertexShader: material.vertexShader,
    fragmentShader,
    // The same settings, so that light and dust stay as one, but our own sun.
    uniforms: { ...material.uniforms, uSunMap: { value: sunMap.target.texture }, uSunMatrix: { value: sunMap.matrix }, ...settings },
    defines,
    side,
  });
}

// The surfaces of the land and the Spire.
export function createOwnSurfaces(THREE, tools, landSun, spireSun) {
  // Every place out here may stand in the sun, not only the tops of the cliffs.
  const openSun = { uCliff: { value: tools.materialFor("outside", "rock").uniforms.uCliff.value } };
  return {
    rock: ownMaterial(THREE, tools.materialFor("outside", "rock"), landSun, [
      [ROCK_PAINT, ROCK_PAINT_HERE],
      [ROCK_SUN_WORDS, ROCK_SUN],
      [SHADE_WORDS, SHADE_HERE],
      [SUN_TAPS_WORDS, SUN_TAPS_HERE],
      [ROCK_BUMPS_BEFORE, `${ROCK_BUMPS}${ROCK_BUMPS_BEFORE}`],
      ["open = openness(vPlace, grain);", "open = vUv.y;"],
      [DUST_WORDS, ROCK_DUST],
      ["void main() {", BLOCKS],
    ], openSun),
    sand: ownMaterial(THREE, tools.materialFor("outside", "slab"), spireSun, [
      ["open = openness(vPlace, grain);", ""],
      [DUST_WORDS, BASIN_DUST],
      // Wind ripples as wide as the dunes ask for, seen from high up as well.
      ["vec3 ripples = texture2D(uNoise, vPlace.xz * 0.9).rgb;", `
    vec2 wind = mat2(0.93, 0.37, -0.37, 0.93) * vPlace.xz;
    vec3 ripples = mix(texture2D(uNoise, wind * vec2(0.9, 0.5)).rgb, texture2D(uNoise, wind * vec2(0.05, 0.012)).rgb, smoothstep(-6.0, -60.0, vPlace.y));`],
    ], openSun),
    spire: ownMaterial(THREE, tools.materialFor("far", "spire"), spireSun, [[SPIRE_HAZE, SPIRE_AIR], [SPIRE_PALE, SPIRE_CLOSE], [SUN_WORDS, SOFT_SUN]], openSun),
    // The game's own walls of the ravine, in the same stone as the land.
    ravine: ownMaterial(THREE, tools.materialFor("ravine", "rock"), landSun, [
      [ROCK_PAINT, ROCK_PAINT_HERE],
      [ROCK_SUN_WORDS, ROCK_SUN],
      [ROCK_BUMPS_BEFORE, `${ROCK_BUMPS}${ROCK_BUMPS_BEFORE}`],
      ["void main() {", BLOCKS],
      ["even * vec3(1.46, 0.79, 0.485)", "even * vec3(1.4, 0.62, 0.36)"],
    ], {}, true),
    glow: tools.materialFor("outside", "glow"),
  };
}

const DEPTH_VERTEX = `
  uniform mat4 uMatrix;
  varying float vDepth;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 inMap = uMatrix * modelMatrix * vec4(position, 1.0);
    vDepth = inMap.z;
    gl_Position = vec4(inMap.xyz * 2.0 - 1.0, 1.0);
  }
`;
const DEPTH_FRAGMENT = `
  uniform float uDepth;
  uniform float uCutOut;
  uniform float uHeightAt;
  uniform sampler2D uPaint;
  varying float vDepth;
  varying vec2 vUv;
  void main() {
    if (uCutOut > 0.5 && texture2D(uPaint, vUv).a < 0.35) {
      discard;
    }
    // Whole metres and the rest apart, as the scene's shader reads them.
    float metres = vDepth * uDepth;
    gl_FragColor = vec4(floor(metres), fract(metres), 0.0, 1.0);
    if (uHeightAt > 0.0) {
      gl_FragColor = vec4(uHeightAt - metres, 0.0, 0.0, 1.0);
    }
  }
`;
// WebGL's numbers for two channels of half floats: the trimmed Three.js has no
// names for them. A map with two channels needs half the memory of one with four.
const TWO_CHANNELS = 1030;

// How deep the town's own map is, as in the scene's shader.
const TOWN_DEPTH = 220;
// The map from above goes from HIGHEST down by SKY_DEPTH, and its numbers are
// heights over LOWEST, as in the scene's shader.
const HIGHEST = 48;
const SKY_DEPTH = 60;
const LOWEST = -8;

// Draws how far things are from the sun, or with `heightAt` how high they lie.
// Those with a `paint` have holes in it.
function drawDepths(THREE, renderer, target, { matrix, depth, heightAt = 0 }, things) {
  const stage = new THREE.Scene();
  const cutters = things.map(({ geometry, paint }) => {
    const cutter = new THREE.ShaderMaterial({
      vertexShader: DEPTH_VERTEX,
      fragmentShader: DEPTH_FRAGMENT,
      uniforms: { uMatrix: { value: matrix }, uDepth: { value: depth }, uCutOut: { value: Number(paint !== null) }, uHeightAt: { value: heightAt }, uPaint: { value: paint } },
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, cutter);
    mesh.frustumCulled = false;
    stage.add(mesh);
    return cutter;
  });
  const oldColour = renderer.getClearColor(new THREE.Color());
  const oldAlpha = renderer.getClearAlpha();
  renderer.setRenderTarget(target);
  // Nothing there: far from the sun, or low.
  let empty = 0xffffff;
  if (heightAt > 0) {
    empty = 0x000000;
  }
  renderer.setClearColor(empty, 1);
  renderer.clear();
  renderer.render(stage, new THREE.PerspectiveCamera());
  renderer.setRenderTarget(null);
  renderer.setClearColor(oldColour, oldAlpha);
  for (const cutter of cutters) {
    cutter.dispose();
  }
}

// A map of the sun's shadows for a part of the land: `middle` and `half` its
// size in metres. Nothing here moves, so it's drawn once.
export function createSunMap(THREE, sun, { middle, half, depth, size }) {
  const front = sun.clone();
  const right = new THREE.Vector3(0, 1, 0).cross(front).normalize();
  const up = front.clone().cross(right);
  const centre = new THREE.Vector3(...middle);
  const rows = [];
  for (const [axis, reach] of [[right, half], [up, half], [front.clone().multiplyScalar(-1), depth / 2]]) {
    rows.push(axis.x / reach / 2, axis.y / reach / 2, axis.z / reach / 2, 0.5 - axis.dot(centre) / reach / 2);
  }
  const matrix = new THREE.Matrix4().set(...rows, 0, 0, 0, 1);
  const target = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, format: TWO_CHANNELS });
  const texel = (half * 2) / size;
  return {
    target,
    matrix,
    depth,
    slack: 0.1 + texel * 0.9,
    lift: 0.08 + texel * 1.1,
    // How far apart the shader looks into the map, in metres.
    spread: half * 2 * 0.0011 + texel * 0.7,
    // Draws `geometries` as the sun sees them.
    draw(renderer, geometries) {
      drawDepths(THREE, renderer, target, { matrix, depth }, geometries.map((geometry) => { return { geometry, paint: null }; }));
    },
    dispose() {
      target.dispose();
    },
  };
}

// The town's own two maps once more, now with what stands on and behind the
// houses: where the sun gets to, and how high things are, for the shade beside
// walls. `meshes` are the town's by paint. The maps take the places of the old
// ones, so that no second ones are kept. Returns what to dispose of.
export function redrawTownMaps(THREE, renderer, meshes, plants) {
  const { uSunMap, uSkyMap, uSunMatrix, uSkyFrame, uPaint } = plants.uniforms;
  const things = Array.from(meshes, ([paint, mesh]) => {
    if (paint === "plants") {
      return { geometry: mesh.geometry, paint: uPaint.value };
    }
    return { geometry: mesh.geometry, paint: null };
  });
  // Straight down: its depth counts metres down from HIGHEST.
  const { x, y, z, w } = uSkyFrame.value;
  const fromAbove = new THREE.Matrix4().set(z, 0, 0, -x * z, 0, 0, w, -y * w, 0, -1 / SKY_DEPTH, 0, HIGHEST / SKY_DEPTH, 0, 0, 0, 1);
  return [[uSunMap, { matrix: uSunMatrix.value, depth: TOWN_DEPTH }], [uSkyMap, { matrix: fromAbove, depth: SKY_DEPTH, heightAt: HIGHEST - LOWEST }]].map(([uniform, look]) => {
    const texture = uniform.value;
    const target = new THREE.WebGLRenderTarget(texture.image.width, texture.image.height, { type: THREE.HalfFloatType });
    target.texture.dispose();
    target.texture = texture;
    drawDepths(THREE, renderer, target, look, things);
    return target;
  });
}
