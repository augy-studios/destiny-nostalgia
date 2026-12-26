// Explore, Restricted: the glass of the lab's dome. The game paints its mountains
// and the dirt on each pane as pictures, which look coarse to somebody who flies
// right up to them. Here both are drawn finer, after pictures of the raid: black
// grit in clusters, worn streaks and frost along the ribs. In a snowstorm the
// mountains go behind drifting snow with soft flakes at several distances, and
// snow lies in drifts along the foot of the panes. All of it is on the outside.
import { DRIFT_REPEAT } from "../room-weather.js";

// The words of SURFACE_FRAGMENT (js/play/crypt-security-scene-light.js) that these
// pieces of shader go in front of, or in the place of.
const GLASS_FROM = "vec4 haze = hazeTo(vPlace);";
const PAINTED_FROM = "vec4 painted = texture2D(map, vUv);";
// The light of the driven snow, before the glow of the half it is seen from.
const STORM_LIGHT = [0.55, 0.62, 0.8];

// The layers of flakes, far ones first: the size of the cell one flake flies in (in
// metres, along and up), its pace against the wind, how large it is within its cell,
// how bright, and how many of the cells are empty. Every cell has to fit into
// DRIFT_REPEAT a whole number of times at its pace, so that nothing jumps when the
// wind starts again.
export const FLAKE_LAYERS = [
  { cell: [0.4, 0.2], pace: 0.35, size: 0.17, light: 0.26, empty: 0.25 },
  { cell: [0.75, 0.4], pace: 0.5, size: 0.17, light: 0.42, empty: 0.4 },
  { cell: [1.5, 0.8], pace: 0.75, size: 0.17, light: 0.6, empty: 0.62 },
];

// A number as a shader wants it.
function written(number) {
  return number.toFixed(4);
}

const STORM_START = `
  uniform float uSnowThick;
  uniform float uGlassBlow;
  uniform float uGlassDrift;
  uniform sampler2D uStrands;
  // Two fixed numbers from 0 to 1 for each cell of a sheet.
  vec2 flakeChance(vec2 cell) {
    vec3 mixed = fract(vec3(cell.xyx) * vec3(0.1031, 0.1030, 0.0973));
    mixed += dot(mixed, mixed.yzx + 33.33);
    return fract((mixed.xx + mixed.yz) * mixed.zy);
  }
  // One soft flake to a cell, anywhere in it that leaves room for all of it. Its light
  // fades out like a breath, so no edge of it can be seen. \`count\` cells make a round.
  float flakesAt(vec2 pane, vec2 size, float count, float wide, float empty) {
    vec2 cell = pane / size;
    // Every row is shifted by its own amount, so that no columns show.
    float row = floor(cell.y);
    cell.x += 97.0 * flakeChance(vec2(row, 7.0)).x;
    vec2 corner = vec2(mod(floor(cell.x), count), row);
    vec2 chance = flakeChance(corner);
    vec2 more = flakeChance(corner + vec2(31.0, 57.0));
    if (more.x < empty) { return 0.0; }
    // Fast snow is drawn out a little along its way.
    float grown = wide * (0.45 + 0.55 * more.y);
    vec2 reach = vec2(grown * (1.0 + 0.9 * uGlassBlow), grown * size.x / size.y * 0.62);
    vec2 spot = (fract(cell) - mix(reach, 1.0 - reach, chance)) / reach;
    float away = max(1.0 - dot(spot, spot), 0.0);
    return away * away * (0.55 + 0.45 * more.y);
  }
`;

// The mountains all round: a far range and a nearer one, snow on dark rock under a
// pale sky, in the tones of the game's own picture of them. Their crests have no
// steps however near one comes.
const MOUNTAIN_WORDS = `
    float down = 1.0 - vUv.y;
    vec2 air = vec2(vUv.x * 9.0, down * 4.0);
    float tone = 0.60 + (noise(air) * 0.65 + noise(air * 2.7 + 4.0) * 0.35) * 0.26 - down * 0.08;
    float crisp = max(fwidth(down) * 1.2, 0.004);
    for (int range = 0; range < 2; range += 1) {
      float near = float(range);
      vec2 along = vec2(vUv.x * 11.0 + 31.0 * near, 3.0 + 17.0 * near);
      float peaks = noise(along) * 0.56 + noise(along * 2.3) * 0.27 + (1.0 - abs(noise(along * vec2(5.1, 1.0)) * 2.0 - 1.0)) * 0.12 + noise(along * vec2(13.0, 1.0)) * 0.05;
      float crest = 0.52 + 0.20 * near - (peaks - 0.42) * 0.74;
      float under = down - crest;
      // Gullies, which all lean a little the same way, and broken rock between them.
      vec2 slope = vec2(vUv.x * 62.0 + down * 7.0, down * 9.0) + 40.0 * near;
      float gully = noise(slope) * 0.42 + noise(slope * vec2(2.7, 2.2) + 7.0) * 0.32 + noise(slope * vec2(6.1, 7.3) + 3.0) * 0.26;
      float snow = smoothstep(0.36, 0.64, gully + under * 0.25);
      float shade = mix(0.47, 0.35, near) * (0.80 + mix(0.24, 0.36, near) * snow) + max(under, 0.0) * 0.10;
      tone = mix(tone, shade, smoothstep(-crisp, crisp, under));
    }
    vec4 painted = vec4(vec3(0.94, 0.98, 1.0) * tone, 1.0);
    painted.rgb *= painted.rgb;`;

const STORM_WORDS = `
    if (uSnowThick > 0.0) {
      // Metres along the glass, which runs half round the hall, and up it.
      vec2 pane = vec2(atan(vPlace.z, vPlace.x) * 22.3, vUv.y * 10.0);
      // The wind swings up and down a little on its way past.
      float swing = texture2D(uStrands, vec2(0.31, (pane.x - uGlassDrift * 0.5) / 48.0)).a - 0.5;
      float slant = pane.y + pane.x * 0.16 + swing * 1.3;
      // Billows: broad ones that move slowly, and torn ones before them.
      float broad = texture2D(uStrands, vec2(slant / 26.0, (pane.x - uGlassDrift * 0.25) / 40.0)).a;
      float torn = texture2D(uStrands, vec2(slant / 11.0 + 0.4, (pane.x - uGlassDrift * 0.5) / 24.0)).a;
      float billow = smoothstep(0.25, 0.80, broad * 0.6 + torn * 0.4);
      float flakes = 0.0;
FLAKES
      // Paler low down, where the snow is lit by the ground, and darker overhead.
      vec3 driven = vec3(${STORM_LIGHT.map(written).join(", ")}) * (0.34 + 0.52 * billow) * (1.12 - 0.34 * vUv.y);
      driven += vec3(0.80, 0.90, 1.0) * flakes * (0.35 + 0.65 * uGlassBlow);
      // Between the billows the mountains can just be made out.
      colour = mix(colour, driven * vGlow, smoothstep(0.0, 0.8, uSnowThick) * mix(0.80, 0.97, billow));
    }
    `;

// The dirt on a pane. vUv goes once across it and once up it; its paint gives the
// colour and how much light gets through.
const PANE_START = `
  uniform float uSnowThick;
  uniform sampler2D uStrands;
  uniform sampler2D uDrifts;
`;
const PANE_WORDS = `
    vec2 sheet = vec2(atan(vPlace.z, vPlace.x) * 22.3, vUv.y * 10.0);
    // How near the foot and the ribs a place is.
    float foot = 1.0 - smoothstep(0.0, 0.42, vUv.y);
    float rib = 1.0 - smoothstep(0.0, 0.20, min(vUv.x, 1.0 - vUv.x));
    // Where grit gathers, and the grit itself: ever finer grains, each breaking up
    // the one before, with a soft rim.
    float patches = texture2D(uStrands, sheet / vec2(17.0, 13.0)).a * 0.6 + noise(sheet * vec2(1.7, 1.2)) * 0.4;
    // Each finer grain is turned against the last, so that no squares line up.
    vec2 turned = mat2(0.80, 0.60, -0.60, 0.80) * sheet;
    vec2 again = mat2(0.28, 0.96, -0.96, 0.28) * sheet;
    float grains = noise(turned * 6.0) * 0.30 + noise(again * 13.0 + 5.0) * 0.28 + noise(sheet * 29.0 + 11.0) * 0.24 + noise(turned * 61.0 + 3.0) * 0.18;
    float blur = max(fwidth(sheet.x) + fwidth(sheet.y), 0.0);
    float soft = 0.06 + min(blur * 1.6, 0.16);
    float least = 0.78 - 0.27 * smoothstep(0.38, 0.74, patches + 0.10 * foot + 0.05 * rib);
    float grit = smoothstep(least - soft, least + soft, grains) * (0.60 + 0.30 * foot);
    // Water has run down the glass and dried in pale streaks.
    float run = noise(vec2(sheet.x * 4.5, sheet.y * 0.35)) * noise(vec2(sheet.x * 1.1 + 9.0, sheet.y * 0.8));
    float film = 0.05 + 0.16 * run + 0.12 * rib + 0.12 * foot;
    vec4 painted = vec4(mix(vec3(0.78, 0.84, 0.90), vec3(0.012, 0.014, 0.018), grit), clamp(film + grit * 0.72, 0.0, 1.0));
    float drift = 0.0;
    if (uSnowThick > 0.0) {
      // Snow piled up along the foot and blown into the corners, with a ragged,
      // feathery edge that lets the light through.
      float hills = texture2D(uStrands, vec2(sheet.x / 9.0, 0.37)).a * 0.75 + texture2D(uDrifts, sheet / 3.1).b * 0.25;
      float top = (0.05 + 0.17 * hills + 0.16 * rib * rib) * smoothstep(0.1, 0.9, uSnowThick);
      drift = smoothstep(top + 0.035, top - 0.055, vUv.y + (noise(sheet * 9.0) - 0.5) * 0.030);
      // And a thin sift of it that has frozen on higher up.
      float sift = smoothstep(0.50, 0.85, texture2D(uStrands, vec2(sheet.y / 9.0, sheet.x / 14.0)).b * 0.6 + noise(sheet * 5.0) * 0.4) * (0.10 + 0.25 * foot + 0.20 * rib) * uSnowThick;
      drift = max(drift * 0.94, sift);
      float tone = 0.62 + 0.30 * texture2D(uDrifts, sheet / 2.3).b + 0.16 * hills;
      painted.rgb = mix(painted.rgb, vec3(0.86, 0.93, 1.0) * tone, drift);
      painted.a = max(painted.a, drift);
    }`;
// Snow lets some of the light through that the glass stands in.
const PANE_LIGHT_FROM = "vec3 colour = base * light + painted.rgb * vGlow + sheen;";
const PANE_LIGHT = `vec3 colour = (base * light + sheen) * (1.0 - 0.65 * drift) + painted.rgb * vGlow;
    colour += painted.rgb * vec3(0.44, 0.52, 0.70) * dot(vPaint.rgb, vec3(1.1)) * drift * 0.62;`;

// The light that hangs in the haze under the dome is drawn on two or three great
// squares that face the eye, and where one of them cuts through the glass its edge
// shows as a straight line. Seen from the light half they are brought nearer, and
// made smaller by just as much, so that they look the same but cut through nothing.
const HALO_FROM = "gl_Position = projectionMatrix * seen;";
const HALO_WORDS = "if (normal.x > 10.0) { seen.xyz *= 1.0 - 0.5 * smoothstep(0.0, 6.0, cameraPosition.x); }\n    ";

// The words that add up the layers of flakes. Reduced motion has uGlassBlow 0 and
// shows them standing still.
function flakeWords() {
  return FLAKE_LAYERS.map(({ cell, pace, size, light, empty }, index) => {
    const count = Math.round((DRIFT_REPEAT * pace) / cell[0]);
    return `      flakes += ${written(light)} * flakesAt(vec2(pane.x - uGlassDrift * ${written(pace)}, slant + ${written(index * 3.7)}), vec2(${cell.map(written).join(", ")}), ${written(count)}, ${written(size)}, ${written(empty)});`;
  }).join("\n");
}

// Puts new words in the place of old ones that must be there.
function reworded(shader, before, after) {
  if (!shader.includes(before)) {
    throw new Error(`the glass of the dome has other words now, see rooms/crypt-security-glass.js: ${before}`);
  }
  return shader.replace(before, () => { return after; });
}

// Lets the glass of the dome show the storm and wear finer dirt. `upstairs` is the
// lab's groups, `grain` the textures of crypt-security-grain.js. Returns the
// numbers it is drawn with.
export function dressGlass(upstairs, grain) {
  const uniforms = {
    uSnowThick: { value: 0 }, uGlassBlow: { value: 0 }, uGlassDrift: { value: 0 },
    uStrands: { value: grain.strands }, uDrifts: { value: grain.drifts },
  };
  for (const group of upstairs) {
    for (const { userData, material } of group.children) {
      if (material.uniforms === undefined || material.uniforms.uSnowThick !== undefined) {
        continue;
      }
      if (userData.map === "mountains") {
        const drawn = reworded(material.fragmentShader, PAINTED_FROM, MOUNTAIN_WORDS);
        material.fragmentShader = STORM_START + reworded(drawn, GLASS_FROM, STORM_WORDS.replace("FLAKES", flakeWords) + GLASS_FROM);
      } else if (userData.map === "pane") {
        material.fragmentShader = PANE_START + reworded(reworded(material.fragmentShader, PAINTED_FROM, PANE_WORDS), PANE_LIGHT_FROM, PANE_LIGHT);
      } else if (userData.mode === "halo") {
        material.vertexShader = reworded(material.vertexShader, HALO_FROM, HALO_WORDS + HALO_FROM);
      } else {
        continue;
      }
      Object.assign(material.uniforms, uniforms);
      material.needsUpdate = true;
    }
  }
  return uniforms;
}
