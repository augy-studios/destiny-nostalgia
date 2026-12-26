// Explore: how Macrocosm's surfaces look up close and from every side. In the game
// the planets have to be told apart in a second, so they shine like lamps. Here they
// are as in the raid: matt, lit softly from the back, dim on their far side, and lost
// in the haze further away. The gate is wet teal stone, and the petals are pale broad
// sheets with long fine lines. The game's own shaders stay as they are: WORD_CHANGES
// swaps a few of their lines when macrocosm-haze.js puts them together for this place.
import { GROUND_SURFACE } from "./macrocosm-ground.js";
import { GATE } from "./macrocosm-plan.js";

const PLANET_LIGHT = "vec3 colour = paint * lit * 1.5;";
// The light comes down the shaft at the back. Whatever looks away from it is dim.
const PLANET_MATT = `
        float toShaft = dot(normal, normalize(vec3(0.16, 0.72, -0.5)));
        lit = 0.2 + 0.9 * smoothstep(-0.55, 0.95, toShaft);
        if (number == 2.0) {
          lit = 0.1 + 0.95 * smoothstep(-0.03, 0.16, dot(normal, normalize(vec3(0.85, 0.16, 0.2))));
        }
        // The dark patches of the pictures are lighter here, and the colours calmer.
        paint = pow(max(paint, 0.0), vec3(mix(0.76, 1.0, step(number, 0.5))));
        float grey = dot(paint, vec3(0.3, 0.59, 0.11));
        paint = mix(vec3(grey), paint, 0.96);
        if (number == 1.0) {
          paint *= vec3(0.24, 0.32, 0.4);
        }
        if (number == 6.0) {
          paint *= vec3(1.04, 1.14, 1.17);
        }
        if (number == 3.0) {
          paint *= vec3(0.5, 0.46, 0.72);
        }
        vec3 colour = paint * lit * mix(1.02, 1.35, step(number, 0.5));
        colour += fogColour * (0.03 + 0.09 * smoothstep(0.0, 1.0, toShaft));`;

export const WORD_CHANGES = [
  // The planets.
  { from: "paint *= clamp(1.0 + relief * 0.85, 0.35, 1.7);", to: "paint *= clamp(1.0 + relief * 0.34, 0.6, 1.35);" },
  { from: PLANET_LIGHT, to: PLANET_MATT },
  { from: "colour += vec3(0.5, 0.62, 0.66) * gloss * (0.16 + wisps.g * 0.3);", to: "colour += fogColour * gloss * (0.05 + wisps.g * 0.1);" },
  { from: "colour = mix(colour, rimTint * 0.62, pow(edge, 2.4) * 0.4);", to: "colour = mix(colour, rimTint * 0.3 * (0.3 + 0.7 * lit), pow(edge, 3.0) * 0.45);" },
  { from: "colour += rimTint * smoothstep(0.66, 0.8, edge) * (0.5 + 0.35 * lit);", to: "colour += rimTint * smoothstep(0.76, 0.9, edge) * (0.14 + 0.32 * lit) * mix(1.0, 2.2, step(number, 0.5));" },
  { from: "mix(1.5 - step(11.5, number) * 0.5, 0.4, look.x)", to: "mix(1.24 - step(11.5, number) * 0.2, 0.4, look.x)" },
  // The light round the planets goes.
  { from: "gl_FragColor = vec4(tint.rgb, tint.a * texture2D(glowMap, sheet).a);", to: "gl_FragColor = vec4(tint.rgb, tint.a * 0.4 * step(0.3, tint.a) * texture2D(glowMap, sheet).a);" },
  // The petals: wide smooth sheets, pale all over, with a few soft folds and long fine lines
  // from root to tip. Only the first and the last bit of them has colour.
  {
    from: "float groove = texture2D(noiseMap, vec2(petal.x * 0.42 + seed * 3.0 + broad * 0.35, petal.y * 0.9 + seed)).r;",
    to: `bool isSheet = kind < 0.5 || kind > 4.5;
        float groove = texture2D(noiseMap, vec2(petal.x * 0.42 + seed * 3.0 + broad * 0.35, petal.y * 0.9 + seed)).r;
        if (isSheet) {
          broad = texture2D(noiseMap, vec2(petal.x * 0.13 + seed * 5.0, petal.y * 0.16 + seed * 2.0)).r;
          groove = 0.5;
        }`,
  },
  { from: "colour *= 0.94 + 0.12 * veins;", to: `if (isSheet) {
          float bent = petal.x + (broad - 0.5) * 0.5;
          float fold = 0.5 + 0.5 * sin(bent * 9.0 + seed * 40.0 + 1.2 * sin(petal.y * 4.0 + seed * 11.0));
          // Long lines, fine and finer, which run the whole way.
          float lines = texture2D(noiseMap, vec2(petal.x * 1.3 + broad * 0.2 + seed * 7.0, petal.y * 0.05 + seed)).g * 0.6 + texture2D(noiseMap, vec2(petal.x * 4.1 + seed, petal.y * 0.07)).r * 0.4;
          lines = smoothstep(0.3, 0.7, lines);
          float isGreat = step(4.5, kind) * step(kind, 5.5);
          float light = 0.42 + 0.52 * straight + 0.34 * through + 0.12 * slant;
          colour = mix(vec3(0.12, 0.235, 0.28), vec3(0.215, 0.36, 0.415), fold) * mix(0.74, 1.16, lines) * light;
          colour = mix(colour, vec3(0.62, 0.72, 0.76) * light * mix(0.85, 1.1, lines), 1.0 - isGreat);
          // A pearly breath over it, and thin bright edges.
          colour += rainbow(broad * 1.2 + petal.y * 0.5 + seed) * 0.022 * smoothstep(0.5, 0.9, fold);
          colour += vec3(0.16, 0.2, 0.21) * smoothstep(0.9, 1.0, middle) * light;
          // Pink and violet near the root, a little yellow on some tips.
          float ends = max(smoothstep(0.13, 0.0, petal.y + (broad - 0.5) * 0.2), smoothstep(0.9, 1.0, petal.y + (broad - 0.5) * 0.1) * step(0.35, seed));
          vec3 flush = mix(vec3(0.62, 0.24, 0.42), vec3(0.66, 0.5, 0.2), smoothstep(0.52, 0.62, broad));
          colour = mix(colour, flush * light, ends * 0.6 * isGreat);
        }
        colour *= 0.97 + 0.06 * veins;` },
  // The tongue on the floor: red and pink low down, orange, then yellow on its back.
  { from: "colour = mix(vec3(1.0, 0.3, 0.2), bands, 0.5) * (0.42 + shape * 0.8) + vec3(0.2) * slant;", to: `
          float up = smoothstep(0.15, 0.95, 1.0 - middle + (broad - 0.5) * 0.8);
          vec3 flesh = mix(vec3(0.7, 0.07, 0.16), vec3(0.8, 0.2, 0.05), smoothstep(0.02, 0.4, up));
          flesh = mix(flesh, vec3(0.78, 0.45, 0.17), smoothstep(0.36, 0.85, up));
          flesh = mix(flesh, bands * vec3(0.4, 0.16, 0.5), 0.6 * patches * smoothstep(0.55, 0.95, middle));
          colour = flesh * (0.14 + 0.44 * straight + 0.2 * through) * mix(0.6, 1.3, smoothstep(0.3, 0.7, veins)) + vec3(0.05, 0.045, 0.05) * slant;` },
  { from: "* (0.16 + 0.75 * straight + 0.3 * through + slant * 0.36)", to: "* vec3(0.86, 0.96, 1.0) * (0.24 + 0.7 * straight + 0.42 * through + slant * 0.3)" },
  // The haze over them does the rest.
  { from: "colour = mix(colour, hazeTint(-toEye) + fogColour * 0.1, 0.35 + 0.2 * smoothstep(0.5, 1.0, middle) * (1.0 - patches));", to: "colour = mix(colour, hazeTint(-toEye), 0.22);" },
];

const WORLD_PLACE = "vec3 stonePlace = cameraPosition - vViewPosition * mat3(viewMatrix);";
// What is done to the colour of each kind of stone, and what light lies on it. The gate's
// stone is painted navy for the violet light of the game's first moment; here it is teal.
const SURFACES = {
  gate: {
    roughness: 0.42, metalness: 0.12, bumpScale: 1,
    colour: `float stoneTone = dot(diffuseColor.rgb, vec3(0.32, 0.5, 0.18));
      diffuseColor.rgb = mix(vec3(stoneTone), vec3(0.055), 0.12) * vec3(0.72, 1.16, 1.18) * 1.5;
      float isOver = smoothstep(7.0, 8.0, (cameraPosition - vViewPosition * mat3(viewMatrix)).y);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(stoneTone) * vec3(3.0, 3.5, 3.2) + 0.03, isOver);`,
    light: `${WORLD_PLACE}
      float isUnder = smoothstep(6.1, 5.4, stonePlace.y) * smoothstep(${(GATE[0] - 1).toFixed(1)}, ${(GATE[0] + 0.5).toFixed(1)}, stonePlace.z) * smoothstep(${(GATE[1] + 1).toFixed(1)}, ${(GATE[1] - 0.5).toFixed(1)}, stonePlace.z);
      float isWall = smoothstep(11.6, 12.8, abs(stonePlace.x)) * smoothstep(16.0, 15.0, abs(stonePlace.x));
      float drips = texture2D(map, vec2(stonePlace.z * 0.012, stonePlace.y * 0.33)).g * texture2D(map, vec2(stonePlace.z * 0.03 + 0.4, stonePlace.y * 0.87)).g;
      float fallen = (0.35 + 3.4 * drips) * exp(-max(5.6 - stonePlace.y, 0.0) * 0.17);
      totalEmissiveRadiance += vec3(0.1, 0.3, 0.35) * (0.7 + 3.0 * stoneTone) * isUnder * (0.42 + 0.58 * isWall) * fallen;`,
    // Nothing on it glares, wherever the light of the game's scene comes from.
    last: "outgoingLight = min(outgoingLight, vec3(0.11, 0.25, 0.25) + outgoingLight * 0.05) * mix(1.0, 0.4, step(5.55, stonePlace.y) * step(stonePlace.y, 7.05));",
  },
  // The floors, the wall under the terrace and the carved one: see macrocosm-ground.js.
  ground: { roughness: 0.5, metalness: 0.1, bumpScale: 1, ...GROUND_SURFACE },
  slab: {
    roughness: 0.56, metalness: 0.1, bumpScale: 1,
    // The game's picture of stone has blue stains. Here only its grain is left, and the paint
    // of each piece says what colour it is.
    colour: `float stoneGrain = clamp(dot(texture2D(map, vMapUv).rgb, vec3(0.5, 0.35, 0.15)) / 0.12, 0.0, 2.0);
      diffuseColor.rgb = vColor.rgb * vec3(0.95, 1.0, 1.0) * (0.5 + 0.3 * stoneGrain);`,
  },
  moss: {
    roughness: 0.92, metalness: 0, bumpScale: 4,
    colour: `diffuseColor.rgb = mix(diffuseColor.rgb, vColor.rgb * (0.4 + 3.0 * dot(diffuseColor.rgb, vec3(0.33))), 0.6) * 1.5;`,
    // The figures in the gate stand in the light that falls between its columns.
    light: `${WORLD_PLACE}
      totalEmissiveRadiance += diffuseColor.rgb * vec3(0.2, 0.4, 0.38) * smoothstep(${(GATE[0] - 1).toFixed(1)}, ${GATE[0].toFixed(1)}, stonePlace.z) * (0.35 + 0.65 * smoothstep(-2.0, 5.0, stonePlace.y)) * (0.5 + 0.9 * clamp(normal.y, 0.0, 1.0));`,
  },
  far: { colour: "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.115, 0.122), 0.35);" },
};

// Swaps the lines of one of the scene's shaders that are changed here.
export function changeWords(material) {
  for (const { from, to, code = "", vertexCode = "" } of WORD_CHANGES) {
    if (material.fragmentShader.includes(from)) {
      material.fragmentShader = `${code}\n${material.fragmentShader.replace(from, () => { return to; })}`;
    }
    if (material.vertexShader.includes(from)) {
      material.vertexShader = `${vertexCode}\n${material.vertexShader.replace(from, () => { return to; })}`;
    }
  }
}

// Gets the scene's stone ready. `materials` are those from macrocosm-kit.js. Returns
// what macrocosm-haze.js has to add to each one's shader: a map of { name, code, colour, light, normal, shine, last }.
export function dressStone(materials) {
  const extras = new Map();
  for (const [name, { roughness, metalness, bumpScale, ...changes }] of Object.entries(SURFACES)) {
    const material = materials[name];
    if (roughness !== undefined) {
      Object.assign(material, { roughness, metalness, bumpScale });
    }
    extras.set(material, { name, ...changes });
  }
  return extras;
}
