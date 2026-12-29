// Explore: what the new parts of The Chambers are built with: broken blocks,
// lands, Vex boxes, roots with holes in them, balls on stalks, and the few
// surfaces and lights the game's own scene has no use for.
//
// The surfaces are the scene's own materials with a few words added, on this
// copy of the scene only: lamps that belong to the place (the cream tunnel,
// the red ruins, the magenta cave), and moss and fungus grown in cells.
import { createBuilder, lumpsAt, noiseAt, seededRandom } from "../../play/iatros-scene-build.js";
import { metresOf } from "../../play/iatros-scene-shade.js";
import { BRIDGE, mixed, ramp } from "./iatros-ground.js";
import { paintSurfaces } from "./iatros-paint.js";

// Surfaces of our own. The builder only knows the scene's names, so each of
// them borrows the name of one that isn't used for building here.
export const MOSS = "moss";
export const FUNGUS = "armour";
export const ROOT = "bronze";
export const SMOOTH = "soot";
export const PAVING = "circuit";
export const DUST = "sand";
export const SOIL = "ground";

const DETAILS = { high: 1, medium: 0.6, low: 0.3 };
// Round things and roots keep at least this much of their corners.
const BALL_DETAILS = { high: 0.8, medium: 0.55, low: 0.4 };
const ROOT_DETAILS = { high: 0.6, medium: 0.42, low: 0.3 };
// The share of its strands that a net of roots has.
const NET_SHARES = { high: 1, medium: 0.85, low: 0.75 };
// The last number of a loose stone's tint. Other rock has 0 or more there.
const STONE_MARK = -1;
// How hard the edges between a loose stone's faces are.
const STONE_FLAT = 0.82;
// The dust in the air is this thick for light that has no surface.
const LIGHT_FADE = "0.011";

// The lamps of the place: where, how far they reach, and their colour. The
// last number is how much of it hangs in the air as a glow.
const PLACE_LAMPS = [
  // The cream light in the tunnel, and what falls out of it on the ground.
  { at: [50, 9.8, -14], reach: 9, colour: [2.9, 1.7, 0.85], glow: 0.3 },
  { at: [40, 8.6, -8], reach: 7, colour: [1.7, 1.15, 0.72], glow: 0.05 },
  // The garden of orange balls.
  { at: [64, 17, 4], reach: 19, colour: [1.7, 0.85, 0.5], glow: 0.05 },
  // The red ground in the ruins.
  { at: [42, 5.5, -34], reach: 8, colour: [1.9, 0.42, 0.26], glow: 0.1 },
  // The magenta haze at the back of the open cave.
  { at: [-41, 11, -75], reach: 22, colour: [1.05, 0.46, 0.95], glow: 0.26 },
  // The falling light, thrown back on the front of that cave.
  { at: [-22, 11, -41], reach: 17, colour: [0.42, 0.95, 1.35], glow: 0 },
  // Green light on the land with the standing stone, and the violet dusk behind it.
  { at: [-9, 15, 29], reach: 13, colour: [0.6, 1.3, 1.35], glow: 0 },
  { at: [-2, 13, 58], reach: 27, colour: [0.52, 0.44, 0.86], glow: 0.15 },
  // Violet light over the lower island.
  { at: [-38, 12, 4], reach: 26, colour: [0.52, 0.4, 0.5], glow: 0.08 },
];

// A number the way shader code wants it.
function shaderNumber(value) {
  return value.toFixed(4);
}
// Three numbers as a shader's vec3.
function shaderVector(values) {
  return `vec3(${values.map(shaderNumber).join(", ")})`;
}

// The lamps as shader code: one adds light to a surface, the other the glow
// round a lamp to the haze that the look goes through.
const LAMP_CODE = `
  vec3 placeLight(vec3 place, vec3 normal) {
    vec3 sum = vec3(0.0);
    vec3 way;
    float gap;
    ${PLACE_LAMPS.map(({ at, reach, colour }) => {
    return `way = ${shaderVector(at)} - place;
    gap = dot(way, way);
    sum += ${shaderVector(colour)} * exp(-gap / ${shaderNumber(reach * reach)}) * max(dot(normal, way * inversesqrt(gap + 0.01)) * 0.7 + 0.3, 0.0);`;
  }).join("\n    ")}
    return sum;
  }
  vec3 placeGlow(vec3 eye, vec3 way, float far) {
    vec3 sum = vec3(0.0);
    vec3 toLamp;
    float along;
    ${PLACE_LAMPS.map(({ at, reach, colour, glow }) => {
    return `toLamp = ${shaderVector(at)} - eye;
    along = clamp(dot(toLamp, way), 0.0, far);
    toLamp -= way * along;
    sum += ${shaderVector(colour.map((part) => { return part * glow; }))} * exp(-dot(toLamp, toLamp) / ${shaderNumber(reach * reach * 0.6)}) * smoothstep(0.0, ${shaderNumber(reach)}, far - along + ${shaderNumber(reach * 0.5)});`;
  }).join("\n    ")}
    return sum;
  }
`;

// Words of the scene's shader, and what is put in their place.
// The blue below shines up on the undersides of the islands, a little from one side.
const BELOW_CODE = `
    #ifdef ROCKY
      light += vec3(0.14, 0.24, 0.62) * pow(max(dot(normal, vec3(0.45, -0.8, 0.4)), 0.0), 1.5) * smoothstep(6.0, -8.0, vPlace.y);
    #endif`;
const LIGHT_WORDS = "vec3 mirrored = reflect(-toEye, normal);";
const AIR_WORDS = "air += vec3(0.1, 0.27, 0.5) * shine;";
// Nothing below the islands but haze that gets thicker and thicker.
const DEEP_CODE = "fog = max(fog, smoothstep(-18.0, -46.0, vPlace.y) * 0.93 * smoothstep(12.0, 80.0, far));";
// From behind its wall the cave is no bubble of blue air but a lump of rock in
// the dark, with a little light on whatever looks up.
const OUTSIDE_CODE = `
    if (uOutside > 0.5) {
      lit = colour * mix(vec3(0.16, 0.17, 0.3), vec3(0.95, 0.92, 1.25), smoothstep(-0.5, 1.0, normal.y)) * deep;
      air = vec3(0.012, 0.016, 0.04);
      fog = 1.0 - exp(-pow(far * 0.0052, 1.5));
    }`;
const END_WORDS = "gl_FragColor = vec4(mix(lit, air, fog), uOpacity);";
const POOL_WORDS = "float pool = exp(-dot(toPool, toPool) / 520.0);";
const VIOLET_WORDS = "float violet = smoothstep(6.0, -36.0, vPlace.x + vPlace.z * 0.3);";
const RED_WORDS = "float red = smoothstep(8.0, -42.0, middle.x + middle.z * 0.25);";
// The falling light lies over the whole bridge too, up to the high island.
const POOL_CODE = `${POOL_WORDS}
    vec2 bridgeWay = vec2(${shaderNumber(BRIDGE.to[0] - BRIDGE.from[0])}, ${shaderNumber(BRIDGE.to[2] - BRIDGE.from[2])});
    vec2 onBridge = vPlace.xz - vec2(${shaderNumber(BRIDGE.from[0])}, ${shaderNumber(BRIDGE.from[2])});
    onBridge -= bridgeWay * clamp(dot(onBridge, bridgeWay) / dot(bridgeWay, bridgeWay), 0.0, 1.0);
    pool = max(pool, exp(-dot(onBridge, onBridge) / 140.0));`;
const PALE_WORDS = "vec3 colour = mix(uShade, uPale, sampled.r * sampled.r * 1.35) * vTint.rgb;";
// Floors have kept their pale coat, only the walls have lost much of it.
const FLOOR_CODE = `
    #ifdef COATED
      float coat = smoothstep(0.5, 0.9, normalize(vNormal).y) * mix(0.72, 0.3, smoothstep(6.0, 13.0, vPlace.z));
      sampled.r = mix(sampled.r, max(sampled.r, 0.64 + sampled.g * 0.1), coat);
    #endif
    #ifdef PAVED
      sampled.r = mix(sampled.r, 0.72 + (sampled.r - 0.6) * 0.3, 0.35);
    #endif
    ${PALE_WORDS}`;
// Rock is seen from an arm's length to across the whole cave. So that the
// picture on it never shows as a pattern, the walls are laid out in patches of
// many metres with ragged borders, and each patch takes another part of it.
const ROCK_LOOK_CODE = `
  #ifdef ROCKY
    // Which part of the picture a patch takes.
    vec3 patchShift(float number) {
      return fract(number * vec3(0.7549, 0.5698, 0.3247) + vec3(0.11, 0.43, 0.71));
    }
    // Patches with even and odd numbers take turns. Each kind only moves on to
    // its next part while the other one hides it, so no seam ever shows.
    // Returns the look. "lead" is the shift of the stronger kind, and "sure" how
    // much it leads: 0 where both are as strong.
    vec4 lookRock(vec3 spot, vec3 share, float patches, out vec3 lead, out float leadHeight, out float sure) {
      vec3 even = patchShift(floor((patches + 1.0) * 0.5) * 2.0);
      float oddNumber = floor(patches * 0.5) * 2.0 + 1.0;
      vec3 odd = patchShift(oddNumber);
      float isOdd = 1.0 - smoothstep(0.36, 0.64, abs(patches - oddNumber));
      vec4 evenLook = look(spot + even, share);
      vec4 oddLook = look(spot + odd, share);
      float isOddAhead = step(0.5, isOdd);
      lead = mix(even, odd, isOddAhead);
      leadHeight = mix(evenLook.g, oddLook.g, isOddAhead);
      sure = abs(isOdd * 2.0 - 1.0);
      return mix(evenLook, oddLook, isOdd);
    }
  #endif
`;
const ROCK_LOOK_BEFORE = "// How much of the light gets to a spot:";
const LOOK_WORDS = "sampled = look(spot, share);";
// The lump of rock seen from behind the wall is far away: larger blocks there.
const LOOK_CODE = `
      #ifdef ROCKY
        share = pow(abs(normal), vec3(12.0));
        share /= max(share.x + share.y + share.z, 0.0001);
        // Loose stones have a tint below 0, and a finer grain.
        float isStone = step(vTint.a, -0.5);
        spot *= mix(1.0 + isStone, 0.42, uOutside);
        vec3 wide = spot * 0.24;
        vec4 slow = texture2D(uSmoke, wide.xz + wide.y * vec2(0.76, -0.89));
        vec3 lead;
        float leadHeight;
        float sure;
        sampled = lookRock(spot, share, slow.r * 12.0, lead, leadHeight, sure);
      #else
        ${LOOK_WORDS}
      #endif`;
const SLOPE_WORDS = "slope = vec2(look(spot + dFdx(spot), share).g - sampled.g, look(spot + dFdy(spot), share).g - sampled.g);";
const SLOPE_CODE = `
        #ifdef ROCKY
          // Only the stronger patch gets a relief, which fades where they change over.
          slope = vec2(look(spot + lead + dFdx(spot), share).g, look(spot + lead + dFdy(spot), share).g) - leadHeight;
          slope *= sure;
        #else
          ${SLOPE_WORDS}
        #endif`;
// Paler and darker fields of many metres, and grit for whoever floats right up
// to it. Loose stones (tint below 0) show their shape by their faces, so the
// picture on them is a quiet one.
const BROAD_CODE = `
    #ifdef ROCKY
      sampled.r *= clamp(1.0 + (slow.r + slow.g - 1.0) * 1.3, 0.5, 1.5);
      sampled.r = mix(sampled.r, 0.54 + (sampled.r - 0.5) * 0.5, isStone);
      // Laid on slantwise, once for all sides.
      float grit = texture2D(uPicture, spot.xy * 5.7 + spot.z * vec2(4.3, -3.6)).r;
      sampled.r *= mix(1.0, 0.66 + grit * 0.66, 1.0 - smoothstep(4.0, 26.0, far));
      sampled.r = clamp(sampled.r, 0.0, 1.0);
    #endif
`;
// The game lays its clouds on from above, which smears them down steep walls.
const BLOTCH_WORDS = "vec4 blotch = texture2D(uSmoke, vOwn.xz * 0.041 + vOwn.y * 0.033);";
const BLOTCH_CODE = `
    #ifdef ROCKY
      vec3 sides = pow(abs(normal), vec3(4.0));
      sides /= max(sides.x + sides.y + sides.z, 0.0001);
      vec4 blotch = texture2D(uSmoke, vOwn.xz * 0.041) * sides.y + texture2D(uSmoke, vOwn.zy * 0.041 + 0.23) * sides.x + texture2D(uSmoke, vOwn.xy * 0.041 + 0.61) * sides.z;
    #else
      ${BLOTCH_WORDS}
    #endif`;
// What grows on rock keeps to its faces and leaves the creases free.
const GROWTH_WORDS = "colour = mix(colour, uGrowth *";
const GROWTH_CODE = `
    #ifdef ROCKY
      growth *= smoothstep(0.34, 0.62, sampled.r + (blotch.a - 0.5) * 0.5) * 0.75;
    #endif
    ${GROWTH_WORDS}`;
const COLOUR_WORDS = "colour *= 0.68 + blotch.g * 0.62;";

// Moss and fungus in cells with veins between them. `CELLS_FLAT` lies on the
// ground, the other one goes round a ball.
const CELL_CODE = `
  uniform vec3 uVein;
  uniform float uCellMetres;
  vec3 cellPoint(vec3 cell) {
    vec3 spot = fract(cell * vec3(0.1031, 0.1130, 0.0973));
    spot += dot(spot, spot.yxz + 33.33);
    return fract((spot.xxy + spot.yxx) * spot.zyx);
  }
  // How far a place is from the border between two cells, in cells.
  vec2 cellEdge(vec3 spot) {
    vec3 whole = floor(spot);
    float nearest = 9.0;
    float second = 9.0;
    float number = 0.0;
    #ifdef CELLS_FLAT
      for (int x = -1; x <= 1; x++) {
        for (int z = -1; z <= 1; z++) {
          vec3 cell = vec3(whole.x + float(x), 0.0, whole.z + float(z));
          vec3 point = cellPoint(cell);
          float gap = length(cell.xz + point.xz * 0.86 - spot.xz);
    #else
      whole = floor(spot - 0.5);
      for (int corner = 0; corner < 8; corner++) {
        {
          vec3 cell = whole + vec3(float(corner & 1), float((corner >> 1) & 1), float(corner >> 2));
          vec3 point = cellPoint(cell);
          float gap = length(cell + 0.2 + point * 0.6 - spot);
    #endif
          if (gap < nearest) {
            second = nearest;
            nearest = gap;
            number = point.y;
          } else if (gap < second) {
            second = gap;
          }
        }
      }
    return vec2(second - nearest, number);
  }
`;
const CELL_COLOUR = `
    vec2 cell = cellEdge(vOwn / uCellMetres + (blotch.rgb - 0.5) * 0.7);
    // Seams that are hair thin in one place and a hand wide in another.
    float seam = mix(0.05, 0.24, smoothstep(0.4, 0.68, blotch.r)) * (0.5 + blotch.b);
    #ifdef CELLS_FLAT
      seam *= 0.5;
    #endif
    float vein = smoothstep(seam, seam * 0.3, cell.x + (blotch.a - 0.5) * 0.1);
    float inner = smoothstep(0.02, 0.5, cell.x);
    colour *= (0.42 + 0.9 * inner) * (0.72 + cell.y * 0.56);
    #ifdef CELLS_FLAT
      // Small clumps on every cushion, and veins that run dry in places.
      float clump = cellEdge(vOwn * 8.0 / uCellMetres).x;
      colour *= 0.35 + clump * 1.7;
      // Where the tint's last number is below 0, bare earth takes over.
      vein *= (0.35 + blotch.a * 0.8) * clamp(1.0 + vTint.a, 0.0, 1.0);
    #endif
    colour = mix(colour, uVein * (0.5 + blotch.a * 0.8), vein * 0.9);
`;

// Swaps words in the game's shader text, and says so when they aren't there.
function mustReplace(text, words, next) {
  if (!text.includes(words)) {
    throw new Error("the cave's shader has other words now: see iatros-kit.js");
  }
  return text.replace(words, next);
}

// Streams of light, dust and water: flat strips that turn to face the eye.
const STREAM_VERTEX = `
  attribute vec3 aFrom;
  attribute vec3 aTo;
  attribute vec4 aLook;
  attribute vec3 aColour;
  varying vec2 vUv;
  varying vec4 vLook;
  varying vec3 vColour;
  varying float vFar;
  void main() {
    vUv = uv;
    vLook = aLook;
    vColour = aColour;
    vec3 middle = mix(aFrom, aTo, uv.y);
    vec3 side = normalize(cross(aTo - aFrom, cameraPosition - middle) + vec3(0.00001));
    vec3 place = middle + side * (uv.x - 0.5) * mix(aLook.x, aLook.y, uv.y);
    vFar = length(cameraPosition - place);
    gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
  }
`;
const STREAM_FRAGMENT = `
  uniform float uSeconds;
  uniform sampler2D uSmoke;
  uniform float uAirShare;
  varying vec2 vUv;
  varying vec4 vLook;
  varying vec3 vColour;
  varying float vFar;
  void main() {
    float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
    float flow = uSeconds * vLook.w;
    float wide = texture2D(uSmoke, vec2(vUv.x * 0.3 + vLook.z, vUv.y * 0.35 - flow * 0.6 + vLook.z * 3.0)).b;
    float fine = texture2D(uSmoke, vec2(vUv.x * 0.9 + vLook.z * 5.0, vUv.y * 0.5 - flow)).b;
    float strength = pow(max(across, 0.0), 0.8) * smoothstep(0.22, 0.72, wide) * (0.35 + fine * 1.2);
    strength *= smoothstep(0.0, 0.04, vUv.y) * smoothstep(1.0, 0.7, vUv.y) * smoothstep(1.0, 6.0, vFar);
    gl_FragColor = vec4(vColour * strength * exp(-vFar * uAirShare * ${LIGHT_FADE}), 1.0);
  }
`;
// Round soft lights that always face the eye.
const FLARE_VERTEX = `
  attribute vec3 aFrom;
  attribute vec4 aColour;
  varying vec2 vUv;
  varying vec3 vColour;
  uniform float uAirShare;
  void main() {
    vUv = uv * 2.0 - 1.0;
    vec4 place = viewMatrix * vec4(aFrom, 1.0);
    vColour = aColour.rgb * exp(-length(place.xyz) * uAirShare * ${LIGHT_FADE});
    // Drawn a little nearer, so that the lamp it sits on doesn't cut it.
    place.xyz *= 1.0 - min(0.4, aColour.a * 0.5) / max(length(place.xyz), 0.5);
    place.xy += vUv * aColour.a;
    gl_Position = projectionMatrix * place;
  }
`;
const FLARE_FRAGMENT = `
  varying vec2 vUv;
  varying vec3 vColour;
  void main() {
    float far = length(vUv);
    float soft = max(0.0, 1.0 - far);
    gl_FragColor = vec4(vColour * (soft * soft * soft * 0.35 + smoothstep(0.14, 0.05, far) * 2.4), 1.0);
  }
`;
const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];

// Finds the scene's meshes and materials, and makes what is needed besides.
// Returns the kit: { THREE, builder, random, noise, ... } as described at each part.
export function createKit({ THREE, scene, renderer, quality }) {
  const detail = DETAILS[quality];
  const random = seededRandom(7741);
  const builder = createBuilder(THREE, random, detail);
  const made = [];
  const materials = new Map();
  const solids = scene.children.filter((thing) => {
    return thing.isMesh === true && thing.geometry.getAttribute("aFace") !== undefined && thing.visible;
  });

  // The game's own material for a surface.
  function materialOf(surface) {
    if (!materials.has(surface)) {
      const mesh = solids.find(({ material }) => {
        return material.uniforms.uMetres.value === metresOf(surface);
      });
      materials.set(surface, mesh.material);
    }
    return materials.get(surface);
  }
  // The game's own mesh of a surface.
  function meshOf(surface) {
    return solids.find(({ material }) => {
      return material === materialOf(surface);
    });
  }

  // 1 while the eye is behind the cave's wall, for every surface at once.
  const outside = { value: 0 };

  // Adds the lamps of the place to a material of the scene.
  function addLamps(material) {
    let shader = material.fragmentShader;
    shader = mustReplace(shader, LIGHT_WORDS, `light += placeLight(vPlace, normal) * (0.45 + open.y * 0.55);\n${BELOW_CODE}\n    ${LIGHT_WORDS}`);
    shader = mustReplace(shader, AIR_WORDS, "air = air * mix(vec3(1.1, 0.98, 1.1), vec3(1.05, 1.5, 0.95), red) + vec3(0.13, 0.235, 0.48) * shine;");
    shader = mustReplace(shader, END_WORDS, `air += placeGlow(cameraPosition, -toEye, far);\n    ${DEEP_CODE}\n${OUTSIDE_CODE}\n    ${END_WORDS}`);
    shader = mustReplace(shader, POOL_WORDS, POOL_CODE);
    shader = mustReplace(shader, PALE_WORDS, BROAD_CODE + FLOOR_CODE);
    shader = mustReplace(shader, BLOTCH_WORDS, BLOTCH_CODE);
    shader = mustReplace(shader, ROCK_LOOK_BEFORE, `${ROCK_LOOK_CODE}\n  ${ROCK_LOOK_BEFORE}`);
    shader = mustReplace(shader, SLOPE_WORDS, SLOPE_CODE);
    shader = mustReplace(shader, LOOK_WORDS, LOOK_CODE);
    shader = mustReplace(shader, GROWTH_WORDS, GROWTH_CODE);
    // The open cave in the west is blue in front, and not violet like the low island.
    shader = mustReplace(shader, VIOLET_WORDS, `${VIOLET_WORDS}\n    violet *= 1.0 - 0.85 * smoothstep(-26.0, -42.0, vPlace.z);`);
    shader = mustReplace(shader, RED_WORDS, `${RED_WORDS}\n    red *= 1.0 - 0.7 * smoothstep(-26.0, -46.0, middle.z);`);
    material.uniforms.uOutside = outside;
    material.fragmentShader = `uniform float uOutside;\n${LAMP_CODE}${shader}`;
    material.needsUpdate = true;
  }
  const lit = new Set();
  scene.traverse(({ material }) => {
    if (material !== undefined && material.uniforms !== undefined && material.uniforms.uMetres !== undefined) {
      lit.add(material);
    }
  });
  lit.forEach(addLamps);

  // Stone and rock as the pictures show them, on this copy of the scene only.
  const paint = paintSurfaces({ THREE, renderer, quality });
  materialOf("slab").uniforms.uPicture.value = paint.wall;
  materialOf("slab").defines.COATED = 1;
  // Under the falling light it would burn out to plain white.
  materialOf("slab").uniforms.uSunShare = { value: 0.4 };
  // The leaning beams and the floating wedge show their worn coat.
  materialOf("beam").uniforms.uPicture.value = paint.wall;
  materialOf("beam").uniforms.uShade.value.set(0.12, 0.115, 0.17);
  const rock = materialOf("rock");
  rock.uniforms.uPicture.value = paint.boulder;
  rock.defines.ROCKY = 1;
  // Purple-brown and dark, as it hangs into every picture of the real room.
  rock.uniforms.uShade.value.set(0.013, 0.01, 0.024);
  rock.uniforms.uPale.value.set(0.56, 0.4, 0.5);
  // What grows on it is dull and rusty, so that it doesn't glow in the violet light.
  rock.uniforms.uGrowth.value.set(0.36, 0.2, 0.13);
  // Vex plates are worn grey metal here, not black.
  materialOf("panel").uniforms.uShade.value.set(0.065, 0.07, 0.09);
  materialOf("panel").uniforms.uPale.value.set(0.42, 0.42, 0.47);

  // A new surface from one of the scene's: other colours, and cells if asked for.
  function addSurface(name, from, { shade, pale, cells = null, ownLight = null, shine = null, sunShare = null, isPaved = false }) {
    const source = materialOf(from);
    const uniforms = { ...source.uniforms, uShade: { value: new THREE.Vector3(...shade) }, uPale: { value: new THREE.Vector3(...pale) } };
    if (ownLight !== null) {
      uniforms.uOwnLight = { value: ownLight };
    }
    if (shine !== null) {
      uniforms.uShine = { value: shine };
    }
    if (sunShare !== null) {
      uniforms.uSunShare = { value: sunShare };
    }
    const defines = { ...source.defines };
    if (isPaved) {
      defines.PAVED = 1;
    }
    let { fragmentShader } = source;
    if (cells !== null) {
      uniforms.uVein = { value: new THREE.Vector3(...cells.vein) };
      uniforms.uCellMetres = { value: cells.metres };
      defines.CELLS = 1;
      if (cells.isFlat) {
        defines.CELLS_FLAT = 1;
      }
      fragmentShader = CELL_CODE + mustReplace(fragmentShader, COLOUR_WORDS, `${COLOUR_WORDS}\n${CELL_COLOUR}`);
    }
    const material = new THREE.ShaderMaterial({ vertexShader: source.vertexShader, fragmentShader, defines, uniforms, side: THREE.DoubleSide });
    made.push(material);
    materials.set(name, material);
  }
  const airShare = materialOf("rock").uniforms.uAirShare;
  const lightUniforms = { uSeconds: materialOf("rock").uniforms.uSeconds, uSmoke: materialOf("rock").uniforms.uSmoke, uAirShare: airShare };

  // Joins lists of numbers into a shape. `parts` is a list of [name, numbers, size].
  function shapeOf(parts) {
    const geometry = new THREE.BufferGeometry();
    for (const [name, numbers, size] of parts) {
      geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(numbers), size));
    }
    return geometry;
  }
  // A mesh that only adds light to what's behind it.
  function lightMesh(geometry, vertexShader, fragmentShader) {
    const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: lightUniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    made.push(material);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    return mesh;
  }

  const kit = {
    THREE,
    builder,
    random,
    detail,
    quality,
    materialOf,
    meshOf,
    addSurface,
    shapeOf,
    airShare,
    outside,
    solids,

    // Moves everything built so far into `group`, with its surfaces' materials.
    // `keep(x, y, z)`, when given, says which triangles stay.
    addPieces(group, keep = null) {
      return builder.finish().map(({ surface, geometry }) => {
        const mesh = new THREE.Mesh(geometry, materialOf(surface));
        if (keep !== null) {
          kit.filter(mesh, keep);
        }
        group.add(mesh);
        return mesh;
      });
    },

    // Takes the triangles out of a mesh whose middles don't pass `keep(x, y, z)`.
    filter(mesh, keep) {
      const { geometry } = mesh;
      const { array: places } = geometry.getAttribute("position");
      const kept = [];
      for (let first = 0; first < places.length; first += 9) {
        const x = (places[first] + places[first + 3] + places[first + 6]) / 3;
        const y = (places[first + 1] + places[first + 4] + places[first + 7]) / 3;
        const z = (places[first + 2] + places[first + 5] + places[first + 8]) / 3;
        if (keep(x, y, z)) {
          kept.push(first / 9);
        }
      }
      // The old numbers may be on the graphics card already.
      geometry.dispose();
      for (const name of Object.keys(geometry.attributes)) {
        const { array, itemSize } = geometry.getAttribute(name);
        const wide = itemSize * 3;
        const next = new Float32Array(kept.length * wide);
        kept.forEach((triangle, index) => {
          next.set(array.subarray(triangle * wide, (triangle + 1) * wide), index * wide);
        });
        geometry.setAttribute(name, new THREE.BufferAttribute(next, itemSize));
      }
      geometry.boundingSphere = null;
    },

    // Takes out crumbs: groups of fewer than `least` triangles that hang together.
    dropCrumbs(mesh, least) {
      const { array } = mesh.geometry.getAttribute("position");
      const count = array.length / 9;
      const parents = Int32Array.from({ length: count }, (unused, index) => { return index; });
      // The triangle that stands for the whole group this one hangs together with.
      function headOf(index) {
        let head = index;
        while (parents[head] !== head) {
          parents[head] = parents[parents[head]];
          head = parents[head];
        }
        return head;
      }
      const owners = new Map();
      for (let corner = 0; corner < count * 3; corner += 1) {
        const triangle = Math.floor(corner / 3);
        const name = [0, 1, 2].map((axis) => { return Math.round(array[corner * 3 + axis] * 50); }).join(" ");
        if (owners.has(name)) {
          parents[headOf(triangle)] = headOf(owners.get(name));
        } else {
          owners.set(name, triangle);
        }
      }
      const sizes = new Int32Array(count);
      for (let index = 0; index < count; index += 1) {
        sizes[headOf(index)] += 1;
      }
      let next = -1;
      kit.filter(mesh, () => {
        next += 1;
        return sizes[headOf(next)] >= least;
      });
    },

    lightMesh,

    // `list` holds { from, to, wide: [top, foot], colour, flow }.
    streams(list) {
      const heaps = { position: [], uv: [], from: [], to: [], look: [], colour: [] };
      for (const { from, to, wide, colour, flow = 0.05 } of list) {
        const seed = random();
        for (const corner of CORNERS) {
          heaps.position.push(0, 0, 0);
          heaps.uv.push(...corner);
          heaps.from.push(...from);
          heaps.to.push(...to);
          heaps.look.push(...wide, seed, flow);
          heaps.colour.push(...colour);
        }
      }
      return lightMesh(shapeOf([["position", heaps.position, 3], ["uv", heaps.uv, 2], ["aFrom", heaps.from, 3], ["aTo", heaps.to, 3], ["aLook", heaps.look, 4], ["aColour", heaps.colour, 3]]), STREAM_VERTEX, STREAM_FRAGMENT);
    },
    // `list` holds { at, size, colour }.
    flares(list) {
      const heaps = { position: [], uv: [], from: [], colour: [] };
      for (const { at, size, colour } of list) {
        for (const corner of CORNERS) {
          heaps.position.push(0, 0, 0);
          heaps.uv.push(...corner);
          heaps.from.push(...at);
          heaps.colour.push(...colour, size);
        }
      }
      return lightMesh(shapeOf([["position", heaps.position, 3], ["uv", heaps.uv, 2], ["aFrom", heaps.from, 3], ["aColour", heaps.colour, 4]]), FLARE_VERTEX, FLARE_FRAGMENT);
    },

    dispose() {
      paint.dispose();
      for (const material of made) {
        material.dispose();
      }
    },
  };
  return kit;
}

/* Shapes. */

// A frame of its own for things that belong together: gives placeAt(x, y, z)
// in the cave for a place in the frame, turned like the builder's blocks.
export function frameAt([atX, atY, atZ], turn) {
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  return function placeAt(x, y, z) {
    return [atX + x * cosine + z * sine, atY + y, atZ - x * sine + z * cosine];
  };
}

const SIDES = [
  { across: 0, up: 1, out: 2, sign: 1 }, { across: 0, up: 1, out: 2, sign: -1 },
  { across: 2, up: 1, out: 0, sign: 1 }, { across: 2, up: 1, out: 0, sign: -1 },
  { across: 0, up: 2, out: 1, sign: 1 }, { across: 0, up: 2, out: 1, sign: -1 },
];
const SQUARES_LONG = 1.5;

// A block of old stone whose edges have crumbled. `bite` is how many metres
// may be gone from an edge, `form(place)` may bend its own places (its middle
// is 0, 0, 0) before it is turned and put at `at`.
export function brokenBlock({ THREE, builder, random }, surface, { at, size, turn = 0, bite = 0.35, tint = [1, 1, 1, 0], form = null, square = SQUARES_LONG, most = 9 }) {
  const half = size.map((length) => { return length / 2; });
  const seed = random() * 90;
  const point = new THREE.Vector3();
  let quaternion = turn;
  if (typeof turn === "number") {
    quaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, 0));
  }
  const metres = metresOf(surface);
  // Moves a place on the block's skin inwards where the edge is chipped.
  function worn(place) {
    const gaps = place.map((value, axis) => { return Math.max(0, half[axis] - Math.abs(value)); });
    const rough = noiseAt(place[0] / 1.9 + seed, place[1] / 1.9, place[2] / 1.9 + seed) * 0.7 + noiseAt(place[0] / 0.6, place[1] / 0.6 + seed, place[2] / 0.6) * 0.3;
    const chip = bite * (0.14 + ramp(0.48, 0.78, rough) * 1.5);
    return place.map((value, axis) => {
      const others = gaps.filter((gap, other) => { return other !== axis; });
      const near = Math.min(...others);
      if (near >= chip || gaps[axis] > chip) {
        return value;
      }
      return value - Math.sign(value) * Math.min(half[axis] * 0.6, (chip - near) * (0.35 + rough * 0.4));
    });
  }
  for (const { across, up, out, sign } of SIDES) {
    const columns = Math.min(most, Math.max(2, Math.round(size[across] / square)));
    const rows = Math.min(most, Math.max(2, Math.round(size[up] / square)));
    const shift = [random(), random()];
    builder.sheet(surface, columns, rows, (u, v) => {
      const place = [0, 0, 0];
      // More corners near the edges, where the stone is broken.
      const even = u - Math.sin(u * Math.PI * 2) * 0.09;
      const evenUp = v - Math.sin(v * Math.PI * 2) * 0.09;
      place[across] = (even - 0.5) * size[across];
      place[up] = (evenUp - 0.5) * size[up];
      place[out] = sign * half[out];
      let spot = worn(place);
      if (form !== null) {
        spot = form(spot, half);
      }
      point.set(...spot).applyQuaternion(quaternion);
      return [point.x + at[0], point.y + at[1], point.z + at[2]];
    }, {
      leastDetail: 0.4,
      tintAt() { return tint; },
      uvAt(place, u, v) { return [shift[0] + (u * size[across]) / metres, shift[1] + (v * size[up]) / metres]; },
    });
  }
}

// Ground that hangs over the drop: `surface` on top, ragged rock below it.
export function buildLand({ builder }, land, surface, { depth = 12, columns = 60, rows = 16, tintAt = null, rockTint = [0.75, 0.8, 1, 0.05], lip = 0.5 } = {}) {
  const [middleX, middleZ] = land.at;
  builder.sheet(surface, columns, rows, (u, v) => {
    const angle = u * Math.PI * 2;
    const far = land.edgeAt(angle) * Math.sqrt(v);
    const x = middleX + Math.cos(angle) * far;
    const z = middleZ + Math.sin(angle) * far;
    return [x, land.heightAt(x, z) - ramp(0.9, 1, v) * lip, z];
  }, { isClosed: true, tintAt });
  builder.sheet("rock", columns, 10, (u, v) => {
    const angle = u * Math.PI * 2;
    const edge = land.edgeAt(angle);
    const far = edge * (1 - v * v * 0.95);
    const rimX = middleX + Math.cos(angle) * edge;
    const rimZ = middleZ + Math.sin(angle) * edge;
    const place = [middleX + Math.cos(angle) * far, land.heightAt(rimX, rimZ) - lip - Math.sqrt(v) * depth, middleZ + Math.sin(angle) * far];
    const bulge = (lumpsAt(place, 3.2) - 0.45) * 3 * ramp(0, 0.15, v) * (1 - ramp(0.85, 1, v));
    return [place[0] + Math.cos(angle) * bulge, place[1], place[2] + Math.sin(angle) * bulge];
  }, { isClosed: true, tintAt() { return rockTint; } });
}

// Something round and a little uneven.
export function buildBall({ builder, quality }, surface, at, size, tint, { squash = 0.94, sides = 18, lump = 0.12 } = {}) {
  let around = Math.round(sides * (0.75 + Math.min(1.2, size * 0.25)));
  if (quality === "low") {
    around = Math.min(36, around);
  }
  builder.sheet(surface, around, Math.round(around * 0.6), (u, v) => {
    const angle = u * Math.PI * 2;
    const slant = v * Math.PI;
    const out = [Math.sin(slant) * Math.cos(angle), Math.cos(slant), Math.sin(slant) * Math.sin(angle)];
    const far = size * (1 - lump / 2 + noiseAt(out[0] * 1.8 + at[0], out[1] * 1.8 + at[1], out[2] * 1.8 + at[2]) * lump);
    return [at[0] + out[0] * far, at[1] + out[1] * far * squash, at[2] + out[2] * far];
  }, { isClosed: true, leastDetail: BALL_DETAILS[quality], tintAt() { return tint; } });
}

// Cuts away what of a flat face lies outside a plane. `corners` go round the
// face, and the plane is { way, far }: everything up to `far` along `way` stays.
function cutFace(corners, { way, far }) {
  const heights = corners.map((corner) => {
    return corner[0] * way[0] + corner[1] * way[1] + corner[2] * way[2] - far;
  });
  const kept = [];
  corners.forEach((corner, index) => {
    const next = (index + 1) % corners.length;
    if (heights[index] <= 0) {
      kept.push(corner);
    }
    if ((heights[index] < 0 && heights[next] > 0) || (heights[index] > 0 && heights[next] < 0)) {
      const share = heights[index] / (heights[index] - heights[next]);
      kept.push(corner.map((value, axis) => { return mixed(value, corners[next][axis], share); }));
    }
  });
  return kept;
}

// A broken stone with flat faces: what `cuts` planes leave over of a block. Its
// tint gets the mark of a loose stone, see BROAD_CODE and chiselRock.
export function buildStone({ builder, random }, at, size, tint, { stretch = [1, 1, 1], cuts = 13 } = {}) {
  const planes = Array.from({ length: cuts }, (unused, index) => {
    // Spread evenly, then shaken a little.
    const up = 1 - ((index + 0.5) / cuts) * 2 + (random() - 0.5) * 0.3;
    const angle = index * 2.4 + random() * 1.1;
    const wide = Math.sqrt(Math.max(0, 1 - up * up));
    const way = [Math.cos(angle) * wide, up, Math.sin(angle) * wide];
    const long = Math.hypot(...way);
    return { way: way.map((value) => { return value / long; }), far: 0.62 + random() * 0.3 };
  });
  // Six more far out, so that no corner runs away into a spike.
  for (let axis = 0; axis < 3; axis += 1) {
    for (const sign of [-1, 1]) {
      const way = [0, 0, 0];
      way[axis] = sign;
      planes.push({ way, far: 1.02 });
    }
  }
  const stoneTint = [tint[0], tint[1], tint[2], STONE_MARK];
  for (const plane of planes) {
    const { way, far } = plane;
    // Two directions along the plane, and a large square on it to begin with.
    let helper = [0, 1, 0];
    if (Math.abs(way[1]) > 0.8) {
      helper = [1, 0, 0];
    }
    const across = [way[1] * helper[2] - way[2] * helper[1], way[2] * helper[0] - way[0] * helper[2], way[0] * helper[1] - way[1] * helper[0]];
    const long = Math.hypot(...across);
    const other = [way[1] * across[2] - way[2] * across[1], way[2] * across[0] - way[0] * across[2], way[0] * across[1] - way[1] * across[0]];
    let face = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([right, up]) => {
      return [0, 1, 2].map((axis) => { return way[axis] * far + ((across[axis] * right + other[axis] * up) / long) * 4; });
    });
    for (const cut of planes) {
      if (cut !== plane && face.length > 2) {
        face = cutFace(face, cut);
      }
    }
    const corners = face.map((corner) => {
      return corner.map((value, axis) => { return at[axis] + value * size * stretch[axis]; });
    });
    // Two triangles at a time, all from the first corner.
    for (let index = 1; index + 1 < corners.length; index += 2) {
      const last = Math.min(index + 2, corners.length - 1);
      builder.quad("rock", [corners[0], corners[index], corners[index + 1], corners[last]], [1, 1], { tint: stoneTint, hasEdge: false });
    }
  }
}

// Blocks of broken rock fill all space; this says how far a place lies inside
// its own one, from about 0 at the border to 1. Known blocks are kept in `cells`.
function blockShareAt(cells, x, y, z) {
  const [left, low, back] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  let most = 0;
  for (let index = 0; index < 27; index += 1) {
    const cellX = left - 1 + (index % 3);
    const cellY = low - 1 + (Math.floor(index / 3) % 3);
    const cellZ = back - 1 + Math.floor(index / 9);
    const name = (cellX + 500) * 1000000 + (cellY + 500) * 1000 + cellZ + 500;
    let cell = cells.get(name);
    if (cell === undefined) {
      const random = seededRandom(name * 7 + 11);
      cell = { at: [cellX + random(), cellY + random(), cellZ + random()], high: 0.85 + random() * 0.35, faces: [] };
      for (let face = 0; face < 3; face += 1) {
        const way = [random() - 0.5, random() - 0.5, random() - 0.5];
        way[face] += 1.1;
        const scale = (0.75 + random() * 0.55) / Math.hypot(...way);
        cell.faces.push(way.map((value) => { return value * scale; }));
      }
      cells.set(name, cell);
    }
    let fall = 0;
    for (const face of cell.faces) {
      fall = Math.max(fall, Math.abs((x - cell.at[0]) * face[0] + (y - cell.at[1]) * face[1] + (z - cell.at[2]) * face[2]));
    }
    most = Math.max(most, cell.high - fall);
  }
  return most;
}

// Breaks the round lumps of a rock mesh into blocks with flat faces. `sizeAt(x, y, z)`
// says how large they are there and how far they stand out: { size, out }. `flat` is
// how hard the edge between two triangles is: 0 for round, 1 for sharp. Loose
// stones have their faces already: they keep their shape.
export function chiselRock(mesh, sizeAt, flat) {
  const { array: places } = mesh.geometry.getAttribute("position");
  const { array: normals } = mesh.geometry.getAttribute("normal");
  const { array: tints } = mesh.geometry.getAttribute("aTint");
  const cells = new Map();
  const corners = new Map();
  const count = places.length / 3;
  const names = new Array(count);
  // Whether a corner belongs to a loose stone.
  function isStoneAt(index) {
    return tints[index * 4 + 3] <= STONE_MARK / 2;
  }
  // Triangles share their corners again, so that no gap opens between them.
  for (let index = 0; index < count; index += 1) {
    const [x, y, z] = places.subarray(index * 3, index * 3 + 3);
    const name = `${Math.round(x * 100)} ${Math.round(y * 100)} ${Math.round(z * 100)}`;
    names[index] = name;
    if (!corners.has(name)) {
      const { size, out } = sizeAt(x, y, z);
      const share = blockShareAt(cells, x / size, y / size, z / size) + blockShareAt(cells, (x / size) * 2.3 + 40, (y / size) * 2.3, (z / size) * 2.3) * 0.3;
      let far = (share - 0.75) * out;
      if (isStoneAt(index)) {
        far = 0;
      }
      corners.set(name, { place: [0, 1, 2].map((axis) => { return places[index * 3 + axis] + normals[index * 3 + axis] * far; }), slant: [0, 0, 0] });
    }
  }
  const flats = new Float32Array(count);
  for (let first = 0; first < count; first += 3) {
    const [one, two, three] = [0, 1, 2].map((corner) => { return corners.get(names[first + corner]); });
    const alongX = [0, 1, 2].map((axis) => { return two.place[axis] - one.place[axis]; });
    const alongY = [0, 1, 2].map((axis) => { return three.place[axis] - one.place[axis]; });
    const slant = [alongX[1] * alongY[2] - alongX[2] * alongY[1], alongX[2] * alongY[0] - alongX[0] * alongY[2], alongX[0] * alongY[1] - alongX[1] * alongY[0]];
    for (const corner of [one, two, three]) {
      for (let axis = 0; axis < 3; axis += 1) {
        corner.slant[axis] += slant[axis];
      }
    }
    const long = Math.max(0.000001, Math.hypot(...slant));
    flats.set(slant.map((value) => { return value / long; }), first);
  }
  for (let index = 0; index < count; index += 1) {
    const { place, slant } = corners.get(names[index]);
    const long = Math.max(0.000001, Math.hypot(...slant));
    const first = index - (index % 3);
    let hard = flat;
    if (isStoneAt(index)) {
      hard = STONE_FLAT;
    }
    for (let axis = 0; axis < 3; axis += 1) {
      places[index * 3 + axis] = place[axis];
      normals[index * 3 + axis] = (slant[axis] / long) * (1 - hard) + flats[first + axis] * hard;
    }
  }
}

// Boulders pressed into one heap.
export function buildBoulder({ builder }, at, size, tint, stretch = [1, 1, 1]) {
  builder.sheet("rock", 30, 18, (u, v) => {
    const angle = u * Math.PI * 2;
    const slant = v * Math.PI;
    const out = [Math.sin(slant) * Math.cos(angle) * stretch[0], Math.cos(slant) * stretch[1], Math.sin(slant) * Math.sin(angle) * stretch[2]];
    const place = [0, 1, 2].map((axis) => { return at[axis] + out[axis] * size; });
    const bulge = (lumpsAt(place, size * 0.7, 0.35) - 0.35) * size * 0.8;
    return [0, 1, 2].map((axis) => { return place[axis] + out[axis] * bulge; });
  }, { isClosed: true, leastDetail: 0.45, tintAt() { return tint; } });
}

// Roots grown together so that round holes are left between them. `knots` are
// places with a thickness, `ties` pairs of them. Every root is thick where it
// meets a knot, which rounds the holes. A knot whose last value is true is a
// loose end: the root runs out in a thin tip there.
export function buildRoots({ builder, random, quality }, surface, knots, ties, tint, { steps = 9, sides = 7 } = {}) {
  for (const [from, to] of ties) {
    const [startX, startY, startZ, startThick, isStartLoose] = knots[from];
    const [endX, endY, endZ, endThick, isEndLoose] = knots[to];
    const long = Math.hypot(endX - startX, endY - startY, endZ - startZ);
    const bend = long * 0.13;
    const middle = [(startX + endX) / 2 + (random() - 0.5) * bend, (startY + endY) / 2 + (random() - 0.5) * bend, (startZ + endZ) / 2 + (random() - 0.5) * bend];
    const thin = Math.min(startThick, endThick) * (0.42 + random() * 0.25);
    builder.limb(surface, [[startX, startY, startZ], middle, [endX, endY, endZ]], (v) => {
      const fromMiddle = Math.abs(v * 2 - 1) ** 2.2;
      let end = startThick;
      let isLoose = isStartLoose;
      if (v > 0.5) {
        end = endThick;
        isLoose = isEndLoose;
      }
      if (isLoose) {
        end = 0.02;
      }
      return mixed(thin, end, fromMiddle);
    }, { sides, steps, lump: thin * 0.5, lumpSize: 0.9, leastDetail: ROOT_DETAILS[quality], tintAt() { return tint; } });
  }
}

// A wall of such roots: a net of knots on a bent sheet, some of its ties
// missing. placeAt(u, v) gives the places, `thick` the knots' thickness. With
// `isGrown` every root goes on up to the top row, so that none stops halfway.
// `sides` and `steps` say how round each root is.
export function buildRootWall(kit, surface, { across: mostAcross, up: mostUp, placeAt, thick, tint, missing = 0.24, isGrown = false, sides = 6, steps = 7 }) {
  const { random } = kit;
  // Smaller devices get a net with wider holes.
  const share = NET_SHARES[kit.quality];
  const across = Math.max(2, Math.round(mostAcross * share));
  const up = Math.max(2, Math.round(mostUp * share));
  const knots = [];
  const ties = [];
  for (let row = 0; row <= up; row += 1) {
    for (let column = 0; column <= across; column += 1) {
      const u = (column + (row % 2) * 0.5 + (random() - 0.5) * 0.55) / across;
      const v = (row + (random() - 0.5) * 0.5) / up;
      knots.push([...placeAt(u, v), thick * (0.55 + random() * 0.8)]);
      const index = knots.length - 1;
      if (column > 0 && random() > missing * 1.7) {
        ties.push([index - 1, index]);
      }
      if (row > 0) {
        if (random() > missing) {
          ties.push([index - across - 1, index]);
        }
        const other = index - across - 1 + (row % 2) * 2 - 1;
        const isInRow = column + (row % 2) * 2 - 1 >= 0 && column + (row % 2) * 2 - 1 <= across;
        if (isInRow && random() > missing) {
          ties.push([other, index]);
        }
      }
    }
  }
  if (isGrown) {
    const isFollowed = new Set(ties.map(([from, to]) => {
      if (to - from > 1) {
        return from;
      }
      return -1;
    }));
    for (const [, to] of [...ties]) {
      if (to + across + 1 < knots.length && !isFollowed.has(to)) {
        ties.push([to, to + across + 1]);
        isFollowed.add(to);
      }
    }
  }
  // Above the lowest row, a knot that only one root reaches is a loose end.
  const reached = knots.map(() => { return 0; });
  for (const [from, to] of ties) {
    reached[from] += 1;
    reached[to] += 1;
  }
  knots.forEach((knot, index) => { knot.push(index > across && reached[index] === 1); });
  buildRoots(kit, surface, knots, ties, tint, { steps, sides });
}

// A box of Vex machinery that hangs or stands by itself: plates in many
// layers, square spirals, rods on top and strings of crumbs below.
export function buildVexBox({ THREE, builder, random, detail }, { at, size, turn = 0, shade = 1, hasDrips = true, plates = 34, spirals = 2 }) {
  const placeAt = frameAt(at, turn);
  const [wide, high, deep] = size;
  // One block of the works, measured from its middle.
  function put(x, y, z, block, light) {
    builder.block("panel", { at: placeAt(x, y, z), size: block, turn, tint: [light * 1.5, light * 1.55, light * 1.65, 0] });
  }
  put(0, 0, 0, [wide * 0.93, high * 0.95, deep * 0.93], shade);
  // One flat piece on a side: how far along it, how high, how big, how thick.
  function onSide(side, along, up, long, tall, thick, light) {
    const sign = 1 - (side % 2) * 2;
    if (side < 2) {
      put(along * wide, up * high, sign * (deep * 0.465 + thick / 2), [long, tall, thick], light);
    } else {
      put(sign * (wide * 0.465 + thick / 2), up * high, along * deep, [thick, tall, long], light);
    }
  }
  const count = Math.round(plates * Math.min(1, 0.08 + detail * 1.1));
  for (let index = 0; index < count; index += 1) {
    const side = index % 4;
    const long = 0.35 + random() * random() * Math.min(wide, 4) * 0.6;
    const tall = 0.3 + random() * random() * high * 0.6;
    onSide(side, (random() - 0.5) * 0.92, (random() - 0.5) * (0.98 - tall / high), long, tall, 0.08 + random() * 0.26, shade * (0.6 + random() * 0.75));
  }
  // Square frames one in the other, each standing out a little less.
  for (let side = 0; side < 4; side += 1) {
    for (let number = 0; number < spirals; number += 1) {
      const along = (random() - 0.5) * 0.6;
      const up = (random() - 0.5) * 0.6;
      const big = Math.min(wide, high) * (0.2 + random() * 0.14);
      for (let ring = 0; ring < 3; ring += 1) {
        const reach = big * (1 - ring * 0.3);
        const bar = big * 0.09;
        const thick = 0.34 - ring * 0.07;
        const light = shade * (1.15 - ring * 0.12);
        const length = [wide, deep][Math.floor(side / 2)];
        onSide(side, along, up + (reach / high) * 0.5, reach, bar, thick, light);
        onSide(side, along, up - (reach / high) * 0.5, reach, bar, thick, light);
        onSide(side, along - (reach / length) * 0.5, up, bar, reach, thick, light);
        if (ring !== 1) {
          onSide(side, along + (reach / length) * 0.5, up, bar, reach, thick, light);
        }
      }
    }
  }
  for (let index = 0; index < 3 + detail * 9; index += 1) {
    const rod = 0.3 + random() * random() * 1.7;
    put((random() - 0.5) * wide * 0.88, high / 2 + rod / 2 - 0.1, (random() - 0.5) * deep * 0.88, [0.09 + random() * 0.3, rod, 0.09 + random() * 0.3], shade * (0.6 + random() * 0.5));
  }
  if (hasDrips) {
    for (let index = 0; index < 4 + detail * 14; index += 1) {
      const long = 0.3 + random() * random() * 2.6;
      const x = (random() - 0.5) * wide * 0.9;
      const z = (random() - 0.5) * deep * 0.9;
      put(x, -high / 2 - long / 2, z, [0.07, long, 0.07], shade * 0.7);
      const crumb = 0.12 + random() * 0.26;
      put(x, -high / 2 - long, z, [crumb, crumb * (0.7 + random()), crumb], shade);
    }
  }
  return new THREE.Vector3(...at);
}

// A flat stone plate with exact corners, for floors laid tight. `corners` are
// four [x, z] in order round it, with their heights if `top` is null.
export function buildPlate({ builder }, surface, corners, top, thick, tint) {
  const upper = corners.map(([x, z, y]) => {
    if (top === null) {
      return [x, y, z];
    }
    return [x, top, z];
  });
  const lower = upper.map(([x, y, z]) => { return [x, y - thick, z]; });
  // How far two corners are apart.
  function gap(from, to) {
    return Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  }
  builder.quad(surface, upper, [(gap(upper[0], upper[1]) + gap(upper[3], upper[2])) / 2, (gap(upper[1], upper[2]) + gap(upper[0], upper[3])) / 2], { tint });
  for (let index = 0; index < 4; index += 1) {
    const next = (index + 1) % 4;
    builder.quad(surface, [lower[index], lower[next], upper[next], upper[index]], [gap(upper[index], upper[next]), thick], { tint });
  }
}

// Thin grass: blades that lean apart.
export function buildGrass({ builder, random }, [x, y, z], high, tint, blades = 6) {
  for (let blade = 0; blade < blades; blade += 1) {
    const angle = random() * Math.PI * 2;
    const lean = high * (0.15 + random() * 0.55);
    const long = high * (0.5 + random() * 0.6);
    const side = [Math.cos(angle + 1.57) * 0.025, Math.sin(angle + 1.57) * 0.025];
    const foot = [x + (random() - 0.5) * 0.4, z + (random() - 0.5) * 0.4];
    const tip = [foot[0] + Math.cos(angle) * lean, foot[1] + Math.sin(angle) * lean];
    builder.quad("plant", [[foot[0] - side[0], y - 0.05, foot[1] - side[1]], [foot[0] + side[0], y - 0.05, foot[1] + side[1]], [tip[0] + side[0] * 0.3, y + long, tip[1] + side[1] * 0.3], [tip[0] - side[0] * 0.3, y + long, tip[1] - side[1] * 0.3]], [0.05, long], { tint, hasEdge: false });
  }
}

// A thin stalk with a round head.
export function buildStalk(kit, [x, y, z], high, head, tint, surface = FUNGUS) {
  const { builder, random } = kit;
  const tip = [x + (random() - 0.5) * high * 0.4, y + high, z + (random() - 0.5) * high * 0.4];
  const middle = [mixed(x, tip[0], 0.4) + (random() - 0.5) * high * 0.2, y + high * 0.5, mixed(z, tip[2], 0.4)];
  builder.limb("plant", [[x, y - 0.1, z], middle, tip], (v) => { return 0.05 * (1.4 - v * 0.7) * (0.6 + head); }, { sides: 5, steps: 7, leastDetail: 0.7, tintAt() { return [tint[0] * 0.55, tint[1] * 0.55, tint[2] * 0.55, 0]; } });
  buildBall(kit, surface, tip, head, tint, { sides: 13 });
}

// A curled stem with small buds along it.
export function buildFern({ builder, random, quality }, [x, y, z], high, tint) {
  let buds = 7;
  if (quality === "low") {
    buds = 4;
  }
  const angle = random() * Math.PI * 2;
  const lean = high * (0.35 + random() * 0.4);
  const spots = [0, 0.35, 0.7, 1].map((share) => {
    return [x + Math.cos(angle) * lean * share * share, y + high * share, z + Math.sin(angle) * lean * share * share];
  });
  builder.limb("plant", spots, (v) => { return 0.045 * (1.3 - v * 0.8); }, { sides: 5, steps: 7, leastDetail: 0.7, tintAt() { return tint; } });
  for (let bud = 0; bud < buds; bud += 1) {
    const share = 0.3 + (bud / buds) * 0.72;
    const size = 0.1 * (1.3 - share * 0.6);
    builder.block("plant", { at: [x + Math.cos(angle) * lean * share * share + (random() - 0.5) * 0.16, y + high * share, z + Math.sin(angle) * lean * share * share + (random() - 0.5) * 0.16], size: [size, size * 1.7, size], turn: random() * 3, taper: 0.4, tint: tint.map((part) => { return part * 1.35; }) });
  }
}

// A wall with a round arch through it, `radius` wide and with legs of `leg`
// metres, in the frame of `placeAt`: its foot at y 0, its front at z 0, going
// back to -deep.
export function buildArchway({ builder }, surface, placeAt, { wide, high, deep, radius, leg, tint, inside = surface, insideTint = tint }) {
  // The way round the opening: up one leg, over and down again, and which way is out.
  function innerAt(share) {
    const bow = Math.PI * radius;
    const whole = bow + leg * 2;
    const along = share * whole;
    if (along < leg) {
      return [-radius, along];
    }
    if (along > leg + bow) {
      return [radius, whole - along];
    }
    const angle = Math.PI - (along - leg) / radius;
    return [Math.cos(angle) * radius, leg + Math.sin(angle) * radius];
  }
  // The outer line of the arch, straight out from its inner line.
  function outerAt(share) {
    const [x, y] = innerAt(share);
    const way = [x, Math.max(0.001, y - leg)];
    if (y <= leg) {
      return [(Math.sign(x) * wide) / 2, y];
    }
    const scale = Math.min(wide / 2 / Math.max(0.001, Math.abs(way[0])), (high - leg) / way[1]);
    return [way[0] * scale, leg + way[1] * scale];
  }
  for (const z of [0, -deep]) {
    builder.sheet(surface, 34, 4, (u, v) => {
      const inner = innerAt(u);
      const outer = outerAt(u);
      const rough = noiseAt(u * 14 + z, 3, 5) * 0.5 * (1 - v);
      return placeAt(mixed(inner[0], outer[0], v + (1 - v) * rough * 0.3), mixed(inner[1], outer[1], v + (1 - v) * rough * 0.3), z + Math.sign(z + 0.1) * -0.12 * rough);
    }, { leastDetail: 0.7, tintAt() { return tint; } });
  }
  builder.sheet(inside, 34, Math.max(3, Math.round(deep / 1.5)), (u, v) => {
    const [x, y] = innerAt(u);
    return placeAt(x * 1.02, y, -v * deep);
  }, { leastDetail: 0.7, tintAt() { return insideTint; }, uvAt(place, u, v) { return [(u * (Math.PI * radius + leg * 2)) / 5, (v * deep) / 5]; } });
  return innerAt;
}
