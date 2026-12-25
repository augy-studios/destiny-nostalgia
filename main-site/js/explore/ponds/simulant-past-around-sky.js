// Explore: the sky and the air of the Simulant Past, all the way round.
//
// Toward the sun the sky is peach and pink over a sun that is half risen and as wide
// as a hill, with the Traveler beside it in a great heap of cloud. A quarter turn away
// it is blue, with white clouds and a few stars by day. The same colours lie in the
// air between the eye and what is far off, so that the land melts into the sky.
//
// The pond's own sky ball is kept, with its place, its size and its weather: only the
// sum that colours it is another one here.

import { CORNER_NOISE_GLSL } from "../../fishing/corner-noise.js";
import { seededRandom } from "../../fishing/fish-models.js";
import { pondColourFor } from "../../fishing/scene-post.js";
import { countFor } from "../../fishing/scene-parts.js";
import { smoothStep } from "../../fishing/scene-terrain.js";
import { roughAt } from "./simulant-past-around-plan.js";

// The way to the middle of the sun, and to the light it sheds.
const SUN_TURN = -0.06;
const DEGREE = Math.PI / 180;
// The sun is a huge disc whose middle is under the horizon, all in degrees.
const SUN = { up: -6.6, radius: 17.6 };
const TRAVELER = { aside: 17.4, up: 9.2, radius: 6.7 };
// The two painted strips of cloud: how far round and up they go, in degrees. The heap
// is counted from the sun to the right, the white ones from straight away from it.
const HEAP = { from: -4, to: 96, low: -1, high: 27 };
const WHITE = { from: -112, to: 100, low: -1, high: 25 };
// How thick the air is, over the pond's own.
const AIR_THICKNESS = 2.4;

// The colour that looks like `hex` once the picture is finished.
export function sceneColour(THREE, hex, exposure = 1.05) {
  const colour = new THREE.Color(hex);
  const wanted = pondColourFor([colour.r, colour.g, colour.b], "aces", exposure);
  colour.setRGB(wanted[0], wanted[1], wanted[2]);
  return colour;
}

// The uniforms that everything in the scene shares for its air.
export function makeAir(THREE) {
  return {
    airSun: { value: sceneColour(THREE, "#f2ded6") },
    airSide: { value: sceneColour(THREE, "#929fd0") },
    airAway: { value: sceneColour(THREE, "#7fa9de") },
    airWay: { value: new THREE.Vector2(SUN_TURN, -1).normalize() },
    // How much of the weather's own haze is in it.
    airGrey: { value: 0 },
  };
}

// The colour of the air by the way one looks (level, of length 1).
const AIR_COLOUR_GLSL = `
  uniform vec3 airSun;
  uniform vec3 airSide;
  uniform vec3 airAway;
  uniform vec2 airWay;
  uniform float airGrey;
  vec3 airColour(vec2 way) {
    float facing = dot(way, airWay);
    vec3 colour = mix(airAway, airSide, smoothstep(-0.25, 0.6, facing));
    return mix(colour, airSun, 0.86 * pow(smoothstep(0.84, 1.0, facing), 1.6));
  }
`;

// Lays the air over a colour that is ready for the screen.
const AIR_LAY_GLSL = `
  vec3 throughAir(vec3 colour, vec3 place, float density, vec3 weather) {
    vec3 way = place - cameraPosition;
    float away = length(way);
    float hidden = 1.0 - exp(-away * density * ${AIR_THICKNESS.toFixed(2)});
    // The plain lies in a thin mist that one sees over, from high up.
    float mist = exp(-max(place.y - 2.0, 0.0) * 0.045) * (1.0 - exp(-max(away - 90.0, 0.0) * density * 1.3));
    hidden = clamp(hidden + (1.0 - hidden) * mist * 0.55, 0.0, 1.0);
    // The rim of the world is all air, however thin that is.
    hidden = mix(hidden, 1.0, smoothstep(1500.0, 2200.0, length(place.xz)));
    vec3 air = mix(airColour(normalize(way.xz + vec2(0.0001))), weather, airGrey);
    #ifdef TONE_MAPPING
    air = toneMapping(air);
    #endif
    return mix(colour, linearToOutputTexel(vec4(air, 1.0)).rgb, hidden);
  }
`;

// Gives a material of three.js this air instead of plain fog. Call it from the
// material's onBeforeCompile, before anything else that needs `spot`, the place of the
// pixel in the world.
export function addAir(shader, air) {
  Object.assign(shader.uniforms, air);
  shader.vertexShader = "varying vec3 spot;\n" + shader.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
    vec4 spotPlace = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
    spotPlace = instanceMatrix * spotPlace;
    #endif
    spot = (modelMatrix * spotPlace).xyz;`);
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <fog_pars_fragment>", "#include <fog_pars_fragment>\nvarying vec3 spot;\n" + AIR_COLOUR_GLSL + AIR_LAY_GLSL)
    .replace("#include <fog_fragment>", "gl_FragColor.rgb = throughAir(gl_FragColor.rgb, spot, fogDensity, fogColor);");
}

// The same for the pond's water, whose own code lays fog on last. Returns the new code.
export function addAirToWater(fragmentShader) {
  return fragmentShader
    .replace("void main() {", AIR_COLOUR_GLSL + AIR_LAY_GLSL + "\nvoid main() {")
    .replace("  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColour, fogAmount);", "  gl_FragColor.rgb = throughAir(gl_FragColor.rgb, vWorld, uFogDensity, uFogColour);");
}

/* ------------------------------------------------------------------ */
/* The painted clouds                                                   */
/* ------------------------------------------------------------------ */

// How high the great heap stands, by degrees to the right of the sun (picture 03).
const HEAP_TOPS = [[-4, 3.4], [2, 4.6], [7, 6], [11, 7], [13, 10.5], [15, 13], [17, 12.4], [20, 15], [25, 16.2], [30, 15.4], [36, 17.4], [44, 19], [52, 17.6], [60, 15.6], [70, 11], [82, 6], [96, 1]];
// And the white ones on the far side (picture 05), which are heaps with gaps.
const WHITE_TOPS = [[-112, 1], [-100, 7], [-90, 5], [-80, 12], [-70, 15.5], [-61, 9], [-52, 4], [-40, 2.5], [-26, 6], [-14, 11], [-2, 13.5], [8, 9], [20, 4], [34, 3], [46, 8], [56, 12], [66, 8.5], [80, 5], [100, 1]];

// The height between the corners of such a list.
function topAt(tops, across) {
  for (let index = 1; index < tops.length; index += 1) {
    if (across < tops[index][0]) {
      const share = (across - tops[index - 1][0]) / (tops[index][0] - tops[index - 1][0]);
      return tops[index - 1][1] + (tops[index][1] - tops[index - 1][1]) * smoothStep(0, 1, share);
    }
  }
  return tops[tops.length - 1][1];
}

// Paints one strip of cloud out of round puffs that hide each other, into `light` and
// `cover` (bytes, 0 to 255). `strip` is HEAP or WHITE; `sun` is where its light is from.
async function paintPuffs(random, strip, tops, width, height, light, cover, sun, breathe) {
  const scaleX = width / (strip.to - strip.from);
  const scaleY = height / (strip.high - strip.low);
  const nearest = new Float32Array(width * height).fill(-1000);
  const puffs = [];
  for (let index = 0; index < 1500; index += 1) {
    const across = strip.from + random() * (strip.to - strip.from);
    const top = topAt(tops, across) * (0.94 + 0.12 * random());
    const size = random();
    const radius = Math.min(0.5 + 4.6 * size * size, top * 0.46);
    // Small ones sit along the edge, big ones fill the inside.
    const depth = Math.pow(random(), 0.55 + size * 0.5) * top;
    const up = Math.max(-1, top - radius * 0.8 - depth);
    puffs.push({ across, up, radius, front: depth * 0.55 + radius * 0.4 + random() * 1.4 });
  }
  let done = 0;
  for (const puff of puffs) {
    const fromX = Math.max(0, Math.floor((puff.across - puff.radius * 1.25 - strip.from) * scaleX));
    const toX = Math.min(width - 1, Math.ceil((puff.across + puff.radius * 1.25 - strip.from) * scaleX));
    const fromY = Math.max(0, Math.floor((strip.high - puff.up - puff.radius * 1.25) * scaleY));
    const toY = Math.min(height - 1, Math.ceil((strip.high - puff.up + puff.radius * 1.25) * scaleY));
    for (let row = fromY; row <= toY; row += 1) {
      const up = strip.high - (row + 0.5) / scaleY;
      for (let column = fromX; column <= toX; column += 1) {
        const across = strip.from + (column + 0.5) / scaleX;
        const wobble = (roughAt(across * 0.8 + puff.front * 0.2, up * 0.8, 4) - 0.5) * 0.8;
        const sideX = (across - puff.across) / puff.radius;
        const sideY = (up - puff.up) / puff.radius;
        const out = Math.hypot(sideX, sideY) + wobble;
        if (out >= 1) {
          continue;
        }
        const spot = row * width + column;
        const share = smoothStep(1, 0.6, out);
        cover[spot] = Math.max(cover[spot], Math.round(255 * share));
        const swell = Math.sqrt(1 - Math.max(0, out) * Math.max(0, out));
        const place = puff.front + swell * puff.radius;
        if (place < nearest[spot]) {
          continue;
        }
        const isFirst = nearest[spot] === -1000;
        nearest[spot] = place;
        const facing = sideX * sun[0] + sideY * sun[1] + swell * sun[2];
        const high = up / Math.max(3, topAt(tops, across));
        const value = 0.4 + 0.24 * facing + 0.62 * (high - 0.45) + 0.1 * smoothStep(0.7, 1, out);
        // Puffs melt into those behind them, so that only the great shapes stand out.
        const bright = 255 * Math.min(1, Math.max(0, value));
        if (isFirst) {
          light[spot] = Math.round(bright);
        } else {
          light[spot] = Math.round(light[spot] + (bright - light[spot]) * share);
        }
      }
    }
    done += 1;
    if (done % 60 === 0) {
      await breathe();
    }
  }
}

// The picture of both strips, one over the other: red is light, green is cover.
async function paintClouds(THREE, quality, breathe) {
  const random = seededRandom(9102);
  const width = countFor(quality, 2048, 1024, 768);
  const height = countFor(quality, 512, 256, 192);
  const bytes = new Uint8Array(width * height * 2 * 4);
  for (const row of [{ strip: HEAP, tops: HEAP_TOPS, sun: [-0.62, 0.5, 0.2], first: 0 }, { strip: WHITE, tops: WHITE_TOPS, sun: [0.1, 0.62, 0.55], first: 1 }]) {
    const light = new Uint8Array(width * height);
    const cover = new Uint8Array(width * height);
    await paintPuffs(random, row.strip, row.tops, width, height, light, cover, row.sun, breathe);
    for (let spot = 0; spot < width * height; spot += 1) {
      const place = (row.first * width * height + spot) * 4;
      bytes[place] = light[spot];
      bytes[place + 1] = cover[spot];
      bytes[place + 3] = 255;
    }
  }
  const picture = new THREE.CanvasTexture({ data: bytes, width, height: height * 2 });
  picture.isDataTexture = true;
  picture.flipY = false;
  picture.generateMipmaps = false;
  picture.minFilter = THREE.LinearFilter;
  picture.needsUpdate = true;
  return picture;
}

/* ------------------------------------------------------------------ */
/* The sky                                                              */
/* ------------------------------------------------------------------ */

// The way to a place in the sky, `aside` degrees right of the sun and `up` over the horizon.
function wayTo(THREE, aside, up) {
  const turn = Math.atan2(SUN_TURN, 1) + aside * DEGREE;
  return new THREE.Vector3(Math.sin(turn) * Math.cos(up * DEGREE), Math.sin(up * DEGREE), -Math.cos(turn) * Math.cos(up * DEGREE));
}

const SKY_FRAGMENT = `
  uniform vec3 cloudLit;
  uniform vec3 cloudShade;
  uniform float overcast;
  uniform float time;
  uniform float flash;
  uniform vec3 flashColour;
  uniform vec3 flashDirection;
  uniform vec3 hazeColour;
  uniform vec3 skyLowSun;
  uniform vec3 skyLowSide;
  uniform vec3 skyLowAway;
  uniform vec3 skyMiddleSun;
  uniform vec3 skyMiddleAway;
  uniform vec3 skyHighSun;
  uniform vec3 skyHighAway;
  uniform vec3 heapLit;
  uniform vec3 heapShade;
  uniform vec3 whiteLit;
  uniform vec3 whiteShade;
  uniform vec3 travelerLit;
  uniform vec3 sunCentre;
  uniform vec3 travelerCentre;
  uniform sampler2D cloudPicture;
  varying vec3 skyDirection;
  ${CORNER_NOISE_GLSL}
  ${AIR_COLOUR_GLSL}

  // A number for one star on its own.
  float hash(vec2 point) {
    point = fract(point * vec2(123.34, 456.21));
    point += dot(point, point + 45.32);
    return fract(point.x * point.y);
  }

  float layers(vec2 point) {
    float total = noise(point) * 0.52 + noise(mat2(1.62, 1.18, -1.18, 1.62) * point + 17.1) * 0.27;
    #ifndef LOW_SKY
    total += noise(mat2(1.2, 3.8, -3.8, 1.2) * point + 4.7) * 0.14 + noise(mat2(-6.0, 5.2, -5.2, -6.0) * point) * 0.07;
    #else
    total += 0.105;
    #endif
    return total;
  }

  float starsAt(vec2 place, float size, float share) {
    vec2 square = floor(place);
    float chance = hash(square + 3.7);
    if (chance > share) {
      return 0.0;
    }
    vec2 middle = vec2(hash(square + 11.3), hash(square + 27.9)) * 0.7 + 0.15;
    vec2 away = (fract(place) - middle) / size;
    return exp(-dot(away, away)) * (0.25 + hash(square + 41.1));
  }

  void main() {
    vec3 way = normalize(skyDirection);
    float up = way.y;
    vec2 level = normalize(way.xz + vec2(0.00001));
    float facing = dot(level, airWay);
    // To the right of the sun this is above 0.
    float right = level.x * -airWay.y + level.y * airWay.x;
    float aside = atan(right, facing) / ${DEGREE.toFixed(8)};
    float raised = asin(clamp(up, -1.0, 1.0)) / ${DEGREE.toFixed(8)};

    vec3 low = mix(skyLowAway, skyLowSide, smoothstep(-0.3, 0.6, facing));
    low = mix(low, skyLowSun, smoothstep(0.8, 1.0, facing));
    vec3 middle = mix(mix(skyMiddleAway, skyLowSide, smoothstep(0.0, 0.7, facing)), skyMiddleSun, smoothstep(0.72, 0.995, facing));
    vec3 high = mix(skyHighAway, skyHighSun, smoothstep(-0.4, 0.9, facing));
    vec3 colour = mix(low, middle, smoothstep(0.0, 0.3, up));
    colour = mix(colour, high, smoothstep(0.24, 0.72, up));

    float fromSun = degrees(acos(clamp(dot(way, sunCentre), -1.0, 1.0))) - ${SUN.radius.toFixed(2)};
    float halo = exp(-max(fromSun, 0.0) * 0.17);
    float broad = exp(-max(fromSun, 0.0) * 0.06);
    float dim = 1.0 - overcast * 0.6;

    // Stars by day, where the sky is deep.
    float deep = smoothstep(0.16, 0.5, up) * (1.0 - broad * 0.8) * (1.0 - overcast);
    if (deep > 0.0) {
      vec2 round = vec2(aside, raised) * 0.35;
      float stars = starsAt(round, 0.035, 0.1) + starsAt(round * 2.3 + 9.0, 0.06, 0.14) * 0.55;
      // They lie in drifts.
      colour += vec3(1.0, 0.95, 0.96) * stars * deep * smoothstep(0.3, 0.7, noise(round * 0.16));
    }

    // Long soft clouds, high up: pink toward the sun, white with lilac away from it.
    if (up > 0.0) {
      vec2 plane = way.xz / (up + 0.2) * 1.5;
      vec2 along = vec2(plane.x * 0.8 + plane.y * 0.6, -plane.x * 0.6 + plane.y * 0.8);
      along += time * vec2(0.004, 0.0012);
      along += (vec2(noise(along * 1.3 + 50.0), noise(along * 1.3 + 90.0)) - 0.5) * 0.4;
      vec2 cloud = vec2(along.x * 0.8, along.y * 1.45);
      float bulk = layers(cloud + 3.0) + (layers(cloud * 4.3 + 8.0) - 0.5) * 0.3;
      float streak = smoothstep(0.42, 0.72, bulk) * smoothstep(0.05, 0.24, up);
      float under = smoothstep(-0.05, 0.13, layers(cloud + 3.0 + vec2(0.1, -0.16)) - bulk + 0.5 * (bulk - 0.52));
      vec3 lit = mix(whiteLit, heapLit, smoothstep(-0.2, 0.8, facing));
      vec3 shade = mix(whiteShade, heapShade, smoothstep(-0.2, 0.8, facing));
      colour = mix(colour, mix(lit, shade, 0.12 + 0.8 * under), streak * 0.74);
    }

    // The peach light round the sun, and its rays.
    float around = atan(way.y - sunCentre.y, dot(cross(sunCentre, vec3(0.0, 1.0, 0.0)), way));
    float rays = 0.82 + 0.18 * smoothstep(0.35, 0.75, noise(vec2(around * 9.0, 3.0)) * 0.6 + noise(vec2(around * 23.0, 9.0)) * 0.4);
    colour = mix(colour, skyLowSun, clamp(broad * 0.5 * rays, 0.0, 1.0) * dim);

    // The great heap to the right of the sun. Its puffs are frayed by a fine noise.
    vec2 frayed = vec2(aside, raised);
    #ifndef LOW_SKY
    frayed += (vec2(layers(frayed * 0.62), layers(frayed.yx * 0.62 + 31.0)) - 0.5) * 2.6;
    frayed += (vec2(layers(frayed * 2.1), layers(frayed.yx * 2.1 + 11.0)) - 0.5) * 0.9;
    #endif
    float curl = layers(frayed * 1.1 + 5.0) - 0.5;
    vec2 place = vec2((frayed.x - ${HEAP.from.toFixed(1)}) / ${(HEAP.to - HEAP.from).toFixed(1)}, (${HEAP.high.toFixed(1)} - frayed.y) / ${(HEAP.high - HEAP.low).toFixed(1)});
    float heapCover = 0.0;
    if (place.x > 0.0 && place.x < 1.0 && place.y > 0.0 && place.y < 1.0) {
      vec4 painted = texture2D(cloudPicture, vec2(place.x, clamp(place.y, 0.004, 0.996) * 0.5));
      float ends = smoothstep(0.0, 0.05, place.x) * smoothstep(1.0, 0.72, place.x);
      heapCover = painted.g * ends;
      vec3 heap = mix(heapShade, heapLit * mix(0.94, 0.62, smoothstep(16.0, 60.0, aside)), smoothstep(0.15, 0.95, painted.r + curl * 0.5));
      // It fades into the peach air low down, and its edge burns by the sun.
      heap = mix(heap, low, 0.85 * smoothstep(12.0, 1.0, raised));
      heap += heapLit * painted.r * painted.r * 0.55 * exp(-max(aside - 10.0, 0.0) * 0.13);
      colour = mix(colour, heap, heapCover * mix(0.94, 0.62, smoothstep(24.0, 80.0, aside)));
    }

    // White heaps low over the hills, on the side away from it.
    float back = atan(-right, -facing) / ${DEGREE.toFixed(8)} + frayed.x - aside;
    place = vec2((back - ${WHITE.from.toFixed(1)}) / ${(WHITE.to - WHITE.from).toFixed(1)}, (${WHITE.high.toFixed(1)} - frayed.y) / ${(WHITE.high - WHITE.low).toFixed(1)});
    if (place.x > 0.0 && place.x < 1.0 && place.y > 0.0 && place.y < 1.0) {
      vec4 painted = texture2D(cloudPicture, vec2(place.x, 0.5 + clamp(place.y, 0.004, 0.996) * 0.5));
      vec3 heap = mix(whiteShade, whiteLit, smoothstep(0.15, 0.98, painted.r + curl * 0.5));
      heap = mix(heap, low, 0.8 * smoothstep(11.0, 0.0, raised));
      colour = mix(colour, heap, painted.g * 0.7);
    }

    // The Traveler: pale and smooth, bright on the side of the sun, lost in cloud below.
    vec3 toRight = normalize(cross(travelerCentre, vec3(0.0, 1.0, 0.0)));
    vec3 toTop = cross(toRight, travelerCentre);
    vec2 ball = vec2(dot(way, toRight), dot(way, toTop)) / ${Math.sin(TRAVELER.radius * DEGREE).toFixed(6)};
    float outward = length(ball);
    if (outward < 1.0 && dot(way, travelerCentre) > 0.0) {
      float swell = sqrt(1.0 - outward * outward);
      float light = dot(vec3(ball, swell), normalize(vec3(-0.62, 0.34, 0.5)));
      vec3 skin = mix(mix(low, heapShade, 0.35), travelerLit, smoothstep(-0.25, 0.75, light));
      skin += travelerLit * smoothstep(0.9, 1.0, outward) * smoothstep(0.3, -0.7, ball.x) * 0.45;
      skin *= 0.95 + 0.1 * noise(ball * 5.0 + 3.0);
      // Thin white arcs run over it.
      float arcs = smoothstep(0.02, 0.006, abs(length(ball - vec2(0.75, -0.5)) - 0.84)) + smoothstep(0.016, 0.005, abs(length(ball - vec2(-0.5, -0.9)) - 1.12)) * 0.6;
      skin += travelerLit * arcs * 0.3;
      float solid = smoothstep(1.0, 0.975, outward) * smoothstep(-0.98, 0.05, ball.y + 0.22 * noise(ball * vec2(2.0, 5.0) + 8.0));
      colour = mix(colour, skin, solid * 0.82 * (1.0 - overcast * 0.7));
    }

    // The sun over all of it: a white disc that burns into the cloud.
    colour += skyLowSun * halo * 0.6 * dim * rays;
    colour = mix(colour, vec3(5.2, 4.5, 3.5) * dim, smoothstep(0.7, -0.7, fromSun) * (1.0 - heapCover * 0.12));

    colour = mix(colour, mix(cloudLit, cloudShade, 0.42 + 0.3 * layers(way.xz * 2.0 / max(up + 0.3, 0.01))), overcast * 0.62);
    if (flash > 0.0) {
      float spread = 1.0 - max(dot(vec3(level.x, 0.0, level.y), flashDirection), 0.0);
      colour += flashColour * flash * (0.25 + 0.75 * exp(-spread * spread * 12.0)) * 0.7;
    }
    // Down at the horizon it is the air the land melts into.
    vec3 air = mix(airColour(level), hazeColour, airGrey);
    air = mix(air, vec3(5.2, 4.5, 3.5) * dim, 0.45 * smoothstep(${(SUN.radius * 0.9).toFixed(1)}, 0.0, abs(aside)) * smoothstep(-0.03, 0.02, up));
    colour = mix(air, colour, smoothstep(-0.006, 0.045, up));
    gl_FragColor = vec4(colour, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Colours the pond's sky ball anew. Returns { dispose() }, which frees the picture.
export async function dressSky(THREE, pond, air, quality, breathe) {
  const material = pond.sky.mesh.material;
  const picture = await paintClouds(THREE, quality, breathe);
  const colours = {
    skyLowSun: "#fae5d4", skyLowSide: "#8f95d6", skyLowAway: "#9bcdf0",
    skyMiddleSun: "#c0adb4", skyMiddleAway: "#6fa6e6", skyHighSun: "#64608f", skyHighAway: "#3d68b6",
    heapLit: "#fdf1e2", heapShade: "#a08cb4", whiteLit: "#f7eef6", whiteShade: "#a5abd4", travelerLit: "#fbf3f0",
  };
  for (const name of Object.keys(colours)) {
    material.uniforms[name] = { value: sceneColour(THREE, colours[name]) };
  }
  Object.assign(material.uniforms, air, {
    cloudPicture: { value: picture },
    sunCentre: { value: wayTo(THREE, 0, SUN.up) },
    travelerCentre: { value: wayTo(THREE, TRAVELER.aside, TRAVELER.up) },
  });
  if (quality === "low") {
    material.defines.LOW_SKY = 1;
  }
  material.fragmentShader = SKY_FRAGMENT;
  material.needsUpdate = true;
  return {
    dispose() {
      picture.dispose();
    },
  };
}
