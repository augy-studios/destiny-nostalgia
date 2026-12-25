// Explore: how Macrocosm's surfaces look up close and from every side. In the game
// the planets have to be told apart in a second, so they shine like lamps. Here they
// are as in the raid: matt, lit softly from the water, dim on their far side, and lost
// in the haze further away. The gate is wet teal stone, the walkway is cobbled, and
// the petals are dark smooth sheets. The game's own shaders stay as they are: WORD_CHANGES
// swaps a few of their lines when macrocosm-haze.js puts them together for this place.
import { GATE } from "./macrocosm-plan.js";

// How much higher the planets hang than in the game, and how large they are: those of the
// near triangles, of the far ones, of the outer plates, and of the plate in the middle.
const LIFT_CODE = `
  float liftOf(float number) {
    if (number > 12.5 && number < 13.5) {
      return 1.6;
    }
    if (number > 11.5) {
      return 4.9;
    }
    return mix(2.3, 1.8, step(5.5, number));
  }
  float growthOf(float number) {
    return mix(mix(0.92, 1.06, step(5.5, number)), 1.08, step(11.5, number));
  }`;

const PLANET_PLACE = "vec4 world = instanceMatrix * vec4(position, 1.0);\n        worldNormal";
const PLANET_LIFTED = `float place = floor(turns.x + 0.5);
        vec4 world = instanceMatrix * vec4(position * growthOf(place), 1.0);
        world.y += liftOf(place);
        worldNormal`;

const PLANET_LIGHT = "vec3 colour = paint * lit * 1.5;";
// The light comes down from the water at the back. Whatever looks away from it is dim.
const PLANET_MATT = `
        float toWater = dot(normal, normalize(vec3(0.16, 0.72, -0.5)));
        lit = 0.2 + 0.9 * smoothstep(-0.55, 0.95, toWater);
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
        colour += fogColour * (0.03 + 0.09 * smoothstep(0.0, 1.0, toWater));`;

export const WORD_CHANGES = [
  // The planets.
  { from: PLANET_PLACE, to: PLANET_LIFTED, vertexCode: LIFT_CODE },
  { from: "paint *= clamp(1.0 + relief * 0.85, 0.35, 1.7);", to: "paint *= clamp(1.0 + relief * 0.34, 0.6, 1.35);" },
  { from: PLANET_LIGHT, to: PLANET_MATT },
  { from: "colour += vec3(0.5, 0.62, 0.66) * gloss * (0.16 + wisps.g * 0.3);", to: "colour += fogColour * gloss * (0.05 + wisps.g * 0.1);" },
  { from: "colour = mix(colour, rimTint * 0.62, pow(edge, 2.4) * 0.4);", to: "colour = mix(colour, rimTint * 0.3 * (0.3 + 0.7 * lit), pow(edge, 3.0) * 0.45);" },
  { from: "colour += rimTint * smoothstep(0.66, 0.8, edge) * (0.5 + 0.35 * lit);", to: "colour += rimTint * smoothstep(0.76, 0.9, edge) * (0.14 + 0.32 * lit) * mix(1.0, 2.2, step(number, 0.5));" },
  { from: "mix(1.5 - step(11.5, number) * 0.5, 0.4, look.x)", to: "mix(1.24 - step(11.5, number) * 0.2, 0.4, look.x)" },
  // The light round the planets goes, and the small lamps on the floor are softer.
  { from: "gl_FragColor = vec4(tint.rgb, tint.a * texture2D(glowMap, sheet).a);", to: "gl_FragColor = vec4(tint.rgb, tint.a * 0.4 * step(0.3, tint.a) * texture2D(glowMap, sheet).a);" },
  { from: "float size = length(instanceMatrix[0].xyz);", to: "float size = length(instanceMatrix[0].xyz) * step(instanceMatrix[3].z, LAST_LAMP);", vertexCode: `#define LAST_LAMP ${(GATE[0] - 1).toFixed(1)}` },
  // The wet floor: cobbles, with the water in wavy veins between them.
  {
    from: "vec3 offset = planetSpots[index].xyz - world;",
    to: "vec3 offset = planetSpots[index].xyz + vec3(0.0, liftOf(float(index)), 0.0) - world;",
    code: LIFT_CODE,
  },
  { from: "mirrored = mix(mirrored, planetTints[index] * 0.42 + mirrored * 0.2, cover);", to: "mirrored = mix(mirrored, planetTints[index] * 0.05 + mirrored * 0.8, cover);" },
  { from: "float puddle = smoothstep(0.47, 0.55, lowPlaces + (ridges - 0.42) * 0.12);", to: `
        float puddle = smoothstep(0.56, 0.7, lowPlaces + (ridges - 0.42) * 0.12) * 0.7;
        vec2 bend = vec2(sin(world.z * 0.31 + sin(world.x * 0.5) * 1.4), sin(world.x * 0.62 + sin(world.z * 0.23) * 2.1)) + (texture2D(noiseMap, world.xz * 0.012).rg - 0.5) * 2.0;
        vec2 cobble = (world.xz + bend * vec2(0.12, 0.3) + (texture2D(noiseMap, world.xz * 0.21).rg - 0.5) * vec2(0.5, 0.34)) * vec2(1.9, 7.6);
        float row = floor(cobble.y);
        cobble.x += fract(sin(row * 41.31) * 9173.7) * 3.0;
        vec2 inCobble = fract(cobble);
        float cobbleTone = fract(sin(dot(floor(cobble), vec2(12.9898, 78.233))) * 43758.5453);
        float isNear = smoothstep(1.1, 0.3, fwidth(cobble.y));
        float gaps = smoothstep(0.0, 0.07, inCobble.x) * smoothstep(1.0, 0.93, inCobble.x) * smoothstep(0.0, 0.16, inCobble.y) * smoothstep(1.0, 0.84, inCobble.y);
        float vein = pow(max(1.0 - abs(sin(world.z * 1.1 + bend.x * 1.3 + world.x * 0.35 + bend.y * 2.4)), 0.0), 5.0);` },
  { from: "float shine = mix(0.12, 0.98, glance) * mix(0.3, 1.0, puddle);", to: "float shine = mix(0.07, 0.6, glance) * mix(0.42 + 0.5 * vein + (cobbleTone - 0.5) * 0.4 * isNear, 1.0, puddle);" },
  { from: "stone * vec3(0.045, 0.07, 0.08) * mix(1.7, 0.5, puddle)", to: "stone * vec3(0.165, 0.2, 0.19) * mix(1.6, 0.8, puddle) * mix(1.0, (0.8 + cobbleTone * 0.4) * (0.66 + 0.34 * gaps), isNear)" },
  { from: "colour += fogColour * 0.34 * smoothstep(0.46, 0.66, ridges) * (1.0 - puddle) * glance * 2.0;", to: "colour += fogColour * (0.24 * smoothstep(0.46, 0.66, ridges) + 0.34 * vein * gaps + 0.62 * smoothstep(0.6, 1.0, cobbleTone) * gaps * isNear * (0.25 + vein)) * (1.0 - puddle) * glance;" },
  // The petals: wide smooth sheets in the shade, with a few soft folds and a pearly sheen.
  // Only their edges and tips have colour. The ribs in front hang lower than in the game.
  {
    from: "petal = look;\n        world = position;\n        worldNormal = normal;\n        vec4 seen = viewMatrix * vec4(position, 1.0);",
    to: `petal = look;
        float isRib = step(look.z, 0.99) * step(-0.5, position.z) * step(position.y, 7.0);
        world = position + vec3(-4.5, -6.5, -2.0) * isRib;
        worldNormal = normal;
        vec4 seen = viewMatrix * vec4(world, 1.0);`,
  },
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
          float bent = petal.x + (broad - 0.5) * 0.7 + 0.12 * sin(petal.y * 5.0 + seed * 20.0);
          float fold = 0.5 + 0.5 * sin(bent * 8.0 + seed * 40.0 + 1.6 * sin(bent * 5.0 + seed * 11.0));
          float silk = smoothstep(0.35, 0.95, fold);
          // Fine soft fibres, which show most where light falls on the sheet.
          float fibres = texture2D(noiseMap, vec2(petal.x * 0.9 + broad * 0.5 + seed * 7.0, petal.y * 0.1 + seed)).g * 0.65 + veins * 0.35;
          fibres = smoothstep(0.32, 0.68, fibres);
          float lightPatch = smoothstep(0.42, 0.62, texture2D(noiseMap, vec2(petal.x * 0.2 + seed * 3.0 + 0.3, petal.y * 0.3 + seed * 5.0)).b);
          float isGreat = step(4.5, kind);
          float isTip = smoothstep(0.62, 0.97, petal.y) * (1.0 - step(4.5, kind) * step(kind, 5.5));
          colour = vec3(0.036, 0.082, 0.102) * (0.4 + 1.5 * shape) * mix(0.3, 1.15, silk) * mix(0.8, 1.15, fibres) * (1.0 - 0.55 * smoothstep(0.5, 0.86, middle));
          // Mother of pearl, faint, where the sheet bends away from you.
          vec3 pearly = mix(vec3(0.23, 0.4, 0.47), 0.5 * rainbow(broad * 1.4 + petal.y * 0.6 + seed), 0.24);
          colour += pearly * silk * (0.05 + 0.3 * slant + 0.34 * lightPatch * mix(0.35, 1.0, fibres)) * (0.25 + shape) * mix(0.7, 0.74, isGreat);
          // Colour along the edges and at the tips, here and there.
          float edge = max(smoothstep(0.8, 0.99, middle) * mix(0.25, 1.0, patches), isTip * (0.25 + 0.75 * smoothstep(0.35, 0.95, middle)));
          vec3 flush = mix(vec3(0.8, 0.2, 0.36), vec3(0.74, 0.82, 0.86), smoothstep(0.36, 0.52, broad + 0.1 * sin(petal.y * 9.0 + seed * 30.0)));
          flush = mix(flush, vec3(0.86, 0.38, 0.16), smoothstep(0.56, 0.64, broad) * 0.85);
          colour += flush * edge * (0.12 + 0.6 * shape) * mix(0.75, 0.5, isGreat);
          if (kind > 4.5 && kind < 5.5) {
            // The great ones end in torn tips, so that one runs into the next.
            float tip = 0.03 + 0.15 * middle * middle + (veins - 0.5) * 0.12;
            if (petal.y < tip || petal.y > 1.0 - tip) {
              discard;
            }
          }
          if (kind > 5.5) {
            // The single petals (LEAF in macrocosm-growths.js): their roots glow a little.
            float root = smoothstep(0.34, 0.02, petal.y + (broad - 0.5) * 0.4);
            colour = mix(colour, mix(vec3(0.42, 0.04, 0.1), vec3(0.6, 0.2, 0.08), silk) * (0.16 + 0.7 * shape), root * 0.8);
          }
        }
        colour *= 0.97 + 0.06 * veins;` },
  // Further away they are lost in the haze, which is darker on that side than in the middle.
  { from: "colour = mix(colour, hazeTint(-toEye) + fogColour * 0.1, 0.35 + 0.2 * smoothstep(0.5, 1.0, middle) * (1.0 - patches));", to: "colour = mix(colour, hazeTint(-toEye) * 0.38, 0.06 + 0.54 * smoothstep(14.0, 52.0, length(seenAt)));" },
];

const WORLD_PLACE = "vec3 stonePlace = cameraPosition - vViewPosition * mat3(viewMatrix);";
// What is done to the colour of each kind of stone, and what light lies on it. The gate's
// stone is painted navy for the violet light of the game's first moment; here it is teal.
const SURFACES = {
  gate: {
    roughness: 0.42, metalness: 0.12, bumpScale: 1,
    colour: `float stoneTone = dot(diffuseColor.rgb, vec3(0.32, 0.5, 0.18));
      diffuseColor.rgb = mix(vec3(stoneTone), vec3(0.055), 0.12) * vec3(0.72, 1.16, 1.18) * 1.5;
      float isOver = smoothstep(8.3, 9.4, (cameraPosition - vViewPosition * mat3(viewMatrix)).y);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(stoneTone) * vec3(3.0, 3.5, 3.2) + 0.03, isOver);`,
    light: `${WORLD_PLACE}
      float isUnder = smoothstep(7.4, 6.6, stonePlace.y) * smoothstep(${(GATE[0] - 1).toFixed(1)}, ${(GATE[0] + 0.5).toFixed(1)}, stonePlace.z) * smoothstep(${(GATE[1] + 1).toFixed(1)}, ${(GATE[1] - 0.5).toFixed(1)}, stonePlace.z);
      float isWall = smoothstep(11.2, 12.4, abs(stonePlace.x)) * smoothstep(16.0, 15.0, abs(stonePlace.x));
      float drips = texture2D(map, vec2(stonePlace.z * 0.012, stonePlace.y * 0.33)).g * texture2D(map, vec2(stonePlace.z * 0.03 + 0.4, stonePlace.y * 0.87)).g;
      float fallen = (0.35 + 3.4 * drips) * exp(-max(6.9 - stonePlace.y, 0.0) * 0.17);
      totalEmissiveRadiance += vec3(0.1, 0.3, 0.35) * (0.7 + 3.0 * stoneTone) * isUnder * (0.42 + 0.58 * isWall) * fallen;`,
    // Nothing on it glares, wherever the light of the game's scene comes from.
    last: "outgoingLight = min(outgoingLight, vec3(0.11, 0.25, 0.25) + outgoingLight * 0.05) * mix(1.0, 0.4, step(6.85, stonePlace.y) * step(stonePlace.y, 8.35));",
  },
  slab: {
    roughness: 0.6, metalness: 0.12, bumpScale: 1,
    colour: "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.092, 0.096), 0.3);",
    // The pale plates in the light are calmer than in the game.
    last: "outgoingLight /= 1.0 + 2.4 * dot(outgoingLight, vec3(0.2, 0.5, 0.3));",
  },
  moss: { roughness: 0.9, metalness: 0, bumpScale: 4, colour: "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb * 0.55 + vColor.rgb * 0.13, vec3(0.3, 0.55, 0.15))) * vec3(0.92, 1.0, 0.86), 0.72);",
    // The figures in the gate stand in the light that falls between its columns.
    light: `${WORLD_PLACE}
      totalEmissiveRadiance += diffuseColor.rgb * vec3(0.5, 1.15, 1.1) * smoothstep(${(GATE[0] - 1).toFixed(1)}, ${GATE[0].toFixed(1)}, stonePlace.z) * (0.35 + 0.65 * smoothstep(-2.0, 5.0, stonePlace.y)) * (0.5 + 0.9 * clamp(normal.y, 0.0, 1.0));`,
  },
  inlay: { roughness: 0.55, metalness: 0.2, bumpScale: 1, colour: "diffuseColor.rgb *= vec3(0.22, 0.19, 0.19);" },
  far: { colour: "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.115, 0.122), 0.35);" },
};

// The game has small lamps on the gate's columns. The raid has none there.
export function hideGateLamps(THREE, scene) {
  const matrix = new THREE.Matrix4();
  scene.traverse((thing) => {
    if (thing.isInstancedMesh !== true || thing.material.isMeshBasicMaterial !== true) {
      return;
    }
    for (let index = 0; index < thing.count; index += 1) {
      thing.getMatrixAt(index, matrix);
      if (matrix.elements[14] > GATE[0] - 1) {
        thing.setMatrixAt(index, matrix.makeScale(0, 0, 0));
      }
    }
    thing.instanceMatrix.needsUpdate = true;
  });
}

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

// Gets the scene's stone ready. `materials` are those that macrocosm-kit.js found. Returns
// what macrocosm-haze.js has to add to each one's shader: a map of { name, colour, light, last }.
export function dressStone(materials) {
  const extras = new Map();
  for (const [name, { roughness, metalness, bumpScale, colour, light = "", last = "" }] of Object.entries(SURFACES)) {
    const material = materials[name];
    if (material !== undefined) {
      if (roughness !== undefined) {
        Object.assign(material, { roughness, metalness, bumpScale });
      }
      extras.set(material, { name, colour, light, last });
    }
  }
  return extras;
}
