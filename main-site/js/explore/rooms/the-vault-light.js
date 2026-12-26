// Explore: the light in the Hall of Two Souls. The game's shaders only know the
// globe over the machine. Here they learn what the real place has besides: walls
// that the globe burns to near white while everything it doesn't reach is almost
// black, a lamp of its own in the wood and in the bay with the rocks, both with
// hard shadows, a cream ring of ropes and paler floors, and a few more kinds of stone.
// The game's own files stay as they are: the words of the finished shaders of this
// one scene are changed, and its picture of the shadows is drawn again.
import { ROOM } from "./the-vault-ground.js";
import { placer } from "./the-vault-tools.js";

const inRocks = placer(120);
const inWood = placer(-120);

// The bay lamps: where each hangs, its colour and that of the air round it, how strong it is, how far it
// carries and how much it glows in the haze. The first two throw shadows.
export const LAMPS = [
  { at: inRocks(2.8, 12.2, 36.0), colour: [1.0, 0.97, 0.80], air: [0.92, 1.0, 0.86], strength: 5.2, reach: 62, haze: 0.050 },
  { at: inWood(1.9, 10.3, 35.6), colour: [0.93, 1.0, 0.70], air: [0.80, 0.92, 0.76], strength: 3.1, reach: 40, haze: 0.082 },
];
// The middle of the round marble floor between the rocks, and its radius.
export const MARBLE = { out: 31.6, radius: 6.3 };
const SHADOW_SIZES = { high: 1536, medium: 1024, low: 512 };
const LAMP_TAPS = { high: 7, medium: 5, low: 3 };

// Writes a number, or a list of three, as the shader language has them.
function number(value) {
  return value.toFixed(3);
}
function vector(values) {
  return `vec3(${values.map(number).join(", ")})`;
}

const LAMP_CODE = LAMPS.map(({ at, colour, strength, reach }, index) => {
  return `
    if (bay == ${index + 1}) {
      vec3 way = ${vector(at)} - place;
      float squared = dot(way, way);
      float facing = max(dot(normal, way) / sqrt(max(squared, 0.0001)), 0.0);
      light += ${vector(colour)} * ${number(strength)} * facing * lampReaching(${index}.0, ${vector(at)}, place, normal) / (1.0 + squared / ${number(reach)});
      // What the lit floor throws back: next to nothing gets to what is turned away
      // from the lamp, so the rocks stand black before it.
      vec2 level = way.xz / sqrt(max(dot(way.xz, way.xz), 0.0001));
      light += ${vector(colour)} * ${number(strength * 0.017)} * (0.6 - 0.4 * normal.y) * mix(0.10, 1.0, smoothstep(-0.7, 0.5, dot(normal.xz, level))) / (1.0 + squared / 120.0);
    }`;
}).join("");

// The great shadows that the machine's arms and the ceiling's rings throw over the
// ropes and the outer floor: round discs, [x, z, half its width, half its depth, turned
// by], and long bows, [x, z, radius, how wide, middle of the bow, half its length].
// Slits are thin bows of light that cut through both, where rings let the lamp through.
// They lie on the floor and climb what stands on it, as seen from the globe.
const SHADOW_DISCS = [[-6.0, -12.2, 5.2, 2.6, 0.45], [15.0, 2.2, 3.4, 7.2, 0.24], [17.4, -4.2, 2.6, 5.2, -0.30], [-15.2, 2.2, 3.2, 6.2, -0.22], [-17.6, -4.4, 2.8, 4.6, 0.35], [7.6, 16.2, 4.2, 1.7, -0.45], [-7.4, 13.6, 4.4, 1.8, 0.50]];
const SHADOW_BOWS = [[2.0, 3.0, 16.4, 0.42, 0.62, 0.62], [-3.0, 1.5, 15.8, 0.34, -0.62, 0.55], [3.5, -2.0, 15.2, 0.46, 2.45, 0.50], [-2.0, 0.0, 17.4, 0.30, -2.12, 0.42], [-9.5, 9.5, 5.2, 0.38, 0.3, 1.5]];
const SHADOW_SLITS = [[2.0, 1.0, 14.2, 0.20, 1.45, 0.62], [4.0, 6.0, 14.6, 0.15, 1.95, 0.55], [-1.0, -2.0, 15.4, 0.22, -1.35, 0.55], [-6.0, 7.0, 13.0, 0.16, -2.0, 0.5]];
const GREAT_CODE = `
  float shadowDisc(vec2 spot, vec2 middle, vec2 reach, float turn) {
    vec2 way = spot - middle;
    way = vec2(cos(turn) * way.x + sin(turn) * way.y, cos(turn) * way.y - sin(turn) * way.x);
    return (length(way / reach) - 1.0) * min(reach.x, reach.y);
  }
  float shadowBow(vec2 spot, vec2 middle, vec4 bow) {
    vec2 way = spot - middle;
    float along = abs(atan(sin(atan(way.x, way.y) - bow.z), cos(atan(way.x, way.y) - bow.z))) / bow.w;
    // Thinner towards both ends.
    return abs(length(way) - bow.x) - bow.y * (1.0 - along * along);
  }
  float greatShadows(vec3 place, float torn) {
    vec2 spot = place.xz * GLOBE.y / max(GLOBE.y - place.y, 1.0);
    if (place.y > 7.0 || dot(spot, spot) > 560.0) {
      return 0.0;
    }
    float away = 9.0;
${SHADOW_DISCS.map(([x, z, wide, deep, turn]) => { return `    away = min(away, shadowDisc(spot, vec2(${x.toFixed(2)}, ${z.toFixed(2)}), vec2(${wide.toFixed(2)}, ${deep.toFixed(2)}), ${turn.toFixed(2)}));`; }).join("\n")}
${SHADOW_BOWS.map(([x, z, radius, wide, middle, long]) => { return `    away = min(away, shadowBow(spot, vec2(${x.toFixed(2)}, ${z.toFixed(2)}), vec4(${radius.toFixed(2)}, ${wide.toFixed(2)}, ${middle.toFixed(2)}, ${long.toFixed(2)})));`; }).join("\n")}
${SHADOW_SLITS.map(([x, z, radius, wide, middle, long]) => { return `    away = max(away, -shadowBow(spot, vec2(${x.toFixed(2)}, ${z.toFixed(2)}), vec4(${radius.toFixed(2)}, ${wide.toFixed(2)}, ${middle.toFixed(2)}, ${long.toFixed(2)})));`; }).join("\n")}
    // Only a breath of fraying: the edges are clean and a little soft.
    return smoothstep(0.07, -0.07, away + torn * 0.10);
  }
`;

const FILL_CODE = `
  uniform sampler2D uLampShadow;
  // Which bay a place is in: 0 for the entrance, 1 for the rocks, 2 for the wood
  // and -1 for none; and how far out it lies in it.
  int bayOf(vec3 place, out float deep) {
    float turn = atan(place.x, place.z);
    float third = floor((turn + 1.0471976) / 2.0943951);
    float away = turn - third * 2.0943951;
    deep = length(place.xz) * cos(away);
    if (deep < 22.7) {
      return -1;
    }
    if (third > 0.5) {
      return 1;
    }
    if (third < -0.5) {
      return 2;
    }
    return 0;
  }
  // How much of the globe is left in a bay. Its lamp is shaded towards them.
  float globeShare(vec3 place) {
    float deep;
    int bay = bayOf(place, deep);
    if (bay < 0) {
      return 1.0;
    }
    if (bay == 0) {
      // The floor is lit further in than the shafts over it.
      return 1.0 - 0.988 * smoothstep(24.2, 28.5, deep + 0.75 * max(place.y - 0.4, 0.0));
    }
    if (bay == 1) {
      return 1.0 - 0.988 * smoothstep(22.6, 25.0, deep);
    }
    return 1.0 - 0.93 * smoothstep(23.4, 26.0, deep);
  }
  // How much of a bay's lamp gets to a place, from its picture of the shadows.
  float lampReaching(float lamp, vec3 at, vec3 place, vec3 normal) {
    vec3 ray = place + normal * 0.09 - at;
    // The lamp between the rocks is shaded: the ceiling and the heads of the
    // pillars get little of it. The ring of light in the wood shines all round.
    float least = 0.08;
    float shaded = smoothstep(-0.4, -4.6, ray.y);
    if (lamp > 0.5) {
      least = 0.16;
      shaded = 1.0;
    }
    if (ray.y > -0.4) {
      return least * (1.0 + 4.0 * lamp) * (1.0 - 0.85 * smoothstep(0.8, 3.6, ray.y));
    }
    vec2 slope = ray.xz / max(-ray.y, 0.05);
    vec2 seen = slope / (length(slope) + 0.9) * 0.5 + 0.5;
    float far = length(ray) - 0.10 - length(ray) * 0.006;
    float turn = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))) * 6.283;
    float light = 0.0;
    for (int index = 0; index < LAMP_TAPS; index++) {
      float angle = float(index) * 2.4 + turn;
      vec2 spot = seen + vec2(cos(angle), sin(angle)) * sqrt((float(index) + 0.5) / float(LAMP_TAPS)) * LAMP_TEXEL * 1.9;
      light += step(far, texture2D(uLampShadow, vec2((spot.x + lamp) * 0.5, spot.y)).r);
    }
    return mix(least, 1.0, light / float(LAMP_TAPS) * shaded);
  }
  vec3 fillLight(vec3 place, vec3 normal) {
    float fromMiddle = length(place.xz);
    float deep;
    int bay = bayOf(place, deep);
    // The little that is left in the air: neutral, a trace of green.
    vec3 light = vec3(0.034, 0.035, 0.030) * smoothstep(10.0, 20.0, fromMiddle) * smoothstep(20.0, 5.0, place.y);
    if (bay == 0) {
      // What there is of light in the black hall: enough to make out its pillars.
      light = vec3(0.020, 0.020, 0.017) + vec3(0.150, 0.150, 0.122) * smoothstep(25.5, 31.0, deep) * smoothstep(13.0, 3.0, place.y);
    } else if (bay == 1) {
      light = vec3(0.019, 0.021, 0.018) * (1.0 - 0.3 * smoothstep(7.0, 14.0, place.y));
    } else if (bay == 2) {
      light = vec3(0.019, 0.024, 0.018);
    }
    // The globe on the dish over it, gold near by and grey further off.
    if (place.y > 12.8 && bay < 0) {
      vec3 toLamp = GLOBE - place;
      float far = length(toLamp);
      light += mix(vec3(1.0, 0.76, 0.42), vec3(0.86, 0.84, 0.66), smoothstep(4.0, 13.0, far)) * (0.25 + 0.75 * max(dot(normal, toLamp / far), 0.0)) * 1.3 / (1.0 + far * far / 30.0);
    }
    ${LAMP_CODE}
    // The tunnel round the hall: a small green lamp every few steps, and black
    // where it opens into the bays.
    float third = abs(mod(atan(place.x, place.z) + 1.0472, 2.0944) - 1.0472);
    float beside = abs(sin(third)) * fromMiddle;
    if (beside > ${number(ROOM.half + 0.12)} && fromMiddle > 28.8) {
      float lamps = pow(0.5 + 0.5 * cos(third * 24.0), 5.0);
      light = mix(vec3(0.012, 0.015, 0.013), vec3(0.14, 0.22, 0.18), lamps) * smoothstep(0.36, 0.52, third) * smoothstep(6.4, 1.0, place.y);
    }
    return light;
  }
`;

const HAZE_CODE = LAMPS.map(({ at, air, haze }) => {
  return `
    fromLamp = cameraPosition - ${vector(at)};
    alongLamp = dot(ray, fromLamp);
    pastLamp = sqrt(max(dot(fromLamp, fromLamp) - alongLamp * alongLamp, 1.6));
    result += ${vector(air)} * ${number(haze)} * (atan((far + alongLamp) / pastLamp) - atan(alongLamp / pastLamp)) / pastLamp;`;
}).join("");

// Grey air in the black hall of the entrance, so that its pillars stand one behind
// the other. It only counts the part of the way that lies in there.
const ENTRANCE_CODE = `
  vec3 entranceHaze(vec3 colour, vec3 place, float far) {
    if (abs(place.x) > 11.0 || max(cameraPosition.z, place.z) < 26.0 || cameraPosition.z > 43.0 || cameraPosition.y > 15.0) {
      return colour;
    }
    float near = max(min(cameraPosition.z, place.z), 26.0);
    float share = clamp((max(cameraPosition.z, place.z) - near) / max(abs(place.z - cameraPosition.z), 0.01), 0.0, 1.0);
    float thick = 1.0 - exp(-far * share * 0.045);
    return mix(colour, vec3(0.066, 0.066, 0.052) * (0.45 + 0.75 * smoothstep(12.0, 1.0, place.y)), thick);
  }
`;

// How the kinds of stone look that the game doesn't have (KINDS in the tools).
const KIND_CODE = `
    } else if (vKind > 13.5) {
      // Clean pale stone: a faint cloud, chips and a thin grey crack here and there.
      float crack = 1.0 - smoothstep(0.0, 0.012, abs(broad.g - 0.5 + (close.r - 0.5) * 0.10));
      colour *= 0.86 + 0.24 * close.r - 0.08 * smoothstep(0.55, 0.8, close.b);
      colour *= 1.0 - crack * 0.30 * smoothstep(0.45, 0.65, broad.r);
      colour = mix(colour, colour * vec3(0.62, 0.60, 0.52), smoothstep(0.58, 0.88, broad.b * 0.4 + close.g * 0.65) * 0.7);
      gloss = 0.22;
      height = close.g * 0.008 + close.b * 0.004;
    } else if (vKind > 12.5) {
      // Pale floor under sand and grit, with stones trodden into it.
      vec3 fine = texture2D(uNoise, vPlace.xz * 1.9).rgb;
      float crack = 1.0 - smoothstep(0.0, 0.022, abs(broad.g - 0.5 + (close.g - 0.5) * 0.16));
      colour *= 0.70 + 0.42 * close.r + 0.16 * (fine.b - 0.5);
      colour = mix(colour, colour * vec3(0.52, 0.51, 0.44), smoothstep(0.46, 0.74, broad.r * 0.55 + close.g * 0.5) * 0.75);
      colour *= 1.0 - smoothstep(0.70, 0.78, fine.g) * 0.30 - crack * 0.25;
      gloss = 0.12;
      height = close.g * 0.016 + smoothstep(0.62, 0.76, fine.g) * 0.02;
    } else if (vKind > 11.5) {
      // Moss and low leaves: tufts of light green over dark.
      vec3 tuft = texture2D(uNoise, vPlace.xz * 1.6 + vPlace.y * 0.7).rgb;
      colour *= 0.34 + 1.5 * tuft.r * close.g + 0.5 * smoothstep(0.55, 0.75, tuft.b);
      colour = mix(colour, colour * vec3(1.25, 0.95, 0.7), smoothstep(0.55, 0.8, broad.g) * 0.5);
      gloss = 0.05;
      height = tuft.r * 0.05 + tuft.b * 0.02;
    } else if (vKind > 10.5) {
      // Green marble: level bands that wave through each other.
      vec3 wave = worn(vPlace * vec3(0.24, 0.60, 0.24), front);
      float level = fract((vPlace.y * 0.9 + (wave.r + close.r * 0.18) * 2.6) * 1.35);
      float band = smoothstep(0.1, 0.5, level) * smoothstep(1.0, 0.7, level);
      colour *= 0.42 + 0.50 * band + 0.20 * close.g;
      colour = mix(colour, vec3(0.15, 0.17, 0.14), (1.0 - smoothstep(0.0, 0.05, abs(level - 0.62))) * 0.4);
      gloss = 0.75;
      height = close.b * 0.002;
    } else if (vKind > 9.5) {
      // The floor of the entrance: cream, with great dark loops laid into it, thick
      // on one side and thin on the other, and fine lines along its edge.
      vec2 spot = vPlace.xz;
      float line = 0.0;
      float soft = max(fwidth(spot.x), fwidth(spot.y)) + 0.006;
      for (int index = 0; index < 11; index++) {
        float loop = float(index);
        float row = mod(loop, 2.0);
        vec2 middle = vec2((loop - 5.0) * 1.56 + 0.5 * sin(loop * 4.1), 23.9 + row * 2.0 + 0.5 * cos(loop * 2.9));
        float radius = 1.55 + row * 0.60 + 0.42 * sin(loop * 2.6);
        vec2 way = spot - middle;
        float wide = 0.028 + 0.130 * pow(0.5 + 0.5 * sin(atan(way.y, way.x) + loop * 1.7), 2.0);
        line = max(line, 1.0 - smoothstep(wide, wide + soft, abs(length(way) - radius)));
      }
      float fromEdge = length(spot) - 21.9;
      for (int index = 0; index < 3; index++) {
        float home = 0.34 + float(index) * 0.17;
        line = max(line * step(0.86, fromEdge), 1.0 - smoothstep(0.018, 0.018 + soft, abs(fromEdge - home)));
      }
      float inHall = smoothstep(28.6, 28.8, length(vec2(spot.x * 0.35, spot.y)));
      colour = mix(colour, vec3(0.10, 0.105, 0.09) * (0.6 + close.r), inHall);
      float round = length(spot - vec2(0.0, 34.0));
      colour = mix(colour, vec3(0.34, 0.33, 0.27), inHall * (1.0 - smoothstep(0.05, 0.05 + soft, abs(abs(round - 3.4) - 0.5))));
      colour *= 0.80 + 0.30 * close.r;
      colour = mix(colour, colour * vec3(0.58, 0.55, 0.45), smoothstep(0.5, 0.8, broad.r * 0.6 + close.g * 0.45) * 0.7);
      colour = mix(colour, vec3(0.030, 0.029, 0.024), line * (1.0 - inHall) * (0.86 + 0.14 * close.b));
      gloss = 0.40;
      height = close.g * 0.004 - line * 0.004;
    } else if (vKind > 8.5) {
      // The round floor between the rocks: teal and cream that swirl, a gold rim.
      vec2 spot = vPlace.xz - vec2(${number(inRocks(0, 0, MARBLE.out)[0])}, ${number(inRocks(0, 0, MARBLE.out)[2])});
      float round = length(spot);
      vec3 wide = texture2D(uNoise, spot * 0.040 + 0.13, 2.5).rgb;
      vec3 bent = texture2D(uNoise, spot * 0.10 + wide.rg * 0.7, 0.8).rgb;
      float level = (wide.r + wide.g * 0.5) * 7.0 + bent.r * 1.3;
      float band = fract(level);
      float pale = smoothstep(0.10, 0.52, band) * (1.0 - smoothstep(0.86, 1.0, band));
      vec3 teal = mix(vec3(0.085, 0.165, 0.150), vec3(0.22, 0.34, 0.31), bent.g);
      colour = mix(teal, vec3(0.74, 0.74, 0.65), pale * (0.55 + 0.45 * fract(floor(level) * 0.618)));
      colour = mix(colour, vec3(0.10, 0.12, 0.11), (1.0 - smoothstep(0.0, 0.06, abs(band - 0.70))) * 0.55);
      float soft = fwidth(round) + 0.004;
      float gold = 1.0 - smoothstep(0.035, 0.035 + soft, abs(round - ${number(MARBLE.radius - 0.62)}));
      gold = max(gold, 1.0 - smoothstep(0.022, 0.022 + soft, abs(round - ${number(MARBLE.radius - 0.42)})));
      colour = mix(colour, vec3(0.42, 0.35, 0.20) * (0.6 + 0.6 * close.r), gold);
      // Dust that has blown over it.
      colour = mix(colour, vec3(0.44, 0.42, 0.34), smoothstep(0.50, 0.76, broad.g * 0.6 + close.g * 0.45) * 0.55);
      colour *= 0.82 + 0.24 * close.b;
      gloss = 0.68;
      height = close.b * 0.002;
    } else if (vKind > 7.5) {
      // Dark blue glass with sparks deep inside it.
      vec3 deep = worn(vPlace * 1.9, front);
      float spark = smoothstep(0.80, 0.90, deep.b) * smoothstep(0.45, 0.7, close.r);
      colour *= 0.55 + 0.9 * broad.r;
      colour += vec3(0.10, 0.16, 0.42) * spark;
      gloss = 0.95;
      metal = 0.15;
    } else if (vKind > 6.5) {
      // Plaster: pale, clouded, stained from above, with hairline cracks.
      float crack = 1.0 - smoothstep(0.0, 0.010, abs(broad.r - 0.5 + (close.g - 0.5) * 0.14));
      vec3 run = worn(vPlace * vec3(0.8, 0.09, 0.8), front);
      colour *= 0.80 + 0.30 * close.r;
      colour = mix(colour, colour * vec3(0.55, 0.53, 0.45), smoothstep(0.52, 0.80, run.g * 0.7 + close.g * 0.35) * (0.35 + 0.5 * smoothstep(3.0, 8.0, vPlace.y)));
      colour *= 1.0 - crack * 0.5 * smoothstep(0.4, 0.6, close.b);
      colour *= mix(0.62, 1.0, smoothstep(0.0, 0.5, vPlace.y));
      gloss = 0.12;
      height = close.g * 0.010 + close.b * 0.004;
    } else if (vKind > 5.5) {
      // Boulders: a fine rough grain, folds and cracks, a breath of moss on top.
      vec3 grain = worn(vPlace * 1.7, front);
      vec3 fold = worn(vPlace * 0.19 + 0.4, front);
      float crack = 1.0 - smoothstep(0.004, 0.040, abs(fold.g - 0.5 + (close.g - 0.5) * 0.05));
      colour *= 0.56 + 0.44 * close.r + 0.46 * (grain.g - 0.3);
      colour *= 1.0 - crack * 0.38 * smoothstep(0.46, 0.62, broad.g);
      colour = mix(colour, colour * vec3(0.66, 0.70, 0.52), smoothstep(0.48, 0.74, broad.r) * smoothstep(0.1, 0.8, front.y) * 0.8);
      gloss = 0.10;
      height = close.r * 0.075 + close.g * 0.045 + grain.g * 0.022;
      strength = 0.5;
`;

// The ropes: cream strands that run along the ring and split and join, with dark
// grooves between them, instead of the game's gold with its pattern across.
const ROPE_CODE = `
          // Strands of cream that run along the ring, split and join again.
          float run = angle * 12.3;
          float sway = 0.0;
          float strands = 0.0;
          float home = (radius - 11.3) / 2.05;
          vec3 slow = texture2D(uNoise, vec2(run * 0.012, home * 0.19)).rgb;
          vec3 quick = texture2D(uNoise, vec2(run * 0.05, home * 0.6 + 0.3)).rgb;
          sway = (slow.r - 0.5) * 5.5 + (quick.g - 0.5) * 1.1;
          float strand = abs(fract(home * 8.0 + sway) - 0.5) * 2.0;
          float thin = abs(fract(home * 17.0 + sway * 2.2 + 0.3) - 0.5) * 2.0;
          float far = clamp(fwidth(radius) * 14.0, 0.0, 1.0);
          strands = mix(smoothstep(0.92, 0.45, strand) * mix(1.0, smoothstep(0.95, 0.5, thin), 0.55), 0.50, far * 0.6);
          float bare = smoothstep(0.60, 0.80, stain.g + (quick.r - 0.5) * 0.4) * 0.4;
          colour = mix(vec3(0.070, 0.064, 0.045), vec3(0.78, 0.725, 0.58) * (0.80 + 0.30 * grit.r), strands * (1.0 - bare));
          height += strands * 0.030;
          gloss = 0.30;
        } else {`;

// Changes one passage of a shader, and says so when the game's words are others.
function rewrite(shader, from, to) {
  if (!shader.includes(from)) {
    throw new Error(`the light of the vault has other words now: ${from.slice(0, 60)}`);
  }
  return shader.replace(from, () => { return to; });
}

// Changes everything from one passage up to the end of another.
function rewriteFrom(shader, from, upTo, to) {
  const start = shader.indexOf(from);
  const end = shader.indexOf(upTo, start);
  if (start < 0 || end < 0) {
    throw new Error(`the light of the vault has other words now: ${from.slice(0, 60)}`);
  }
  return shader.slice(0, start) + to + shader.slice(end + upTo.length);
}

// What every surface of the hall learns.
function lightAll(shader) {
  let changed = rewrite(shader, "  // How much of the lamp is shut out by the black growth", `${GREAT_CODE}  // How much of the lamp is shut out by the black growth`);
  changed = rewrite(changed, "  // The light a surface sends back to the eye.", `${FILL_CODE}  // The light a surface sends back to the eye.`);
  // The great shadows on the floor have the clean curved edges of the video, and
  // there is less growth between the globe and the walls.
  changed = rewriteFrom(changed, "float great = ", ";", "float great = greatShadows(place, leaves - 0.5);");
  changed = rewrite(changed, "smoothstep(0.465, 0.505, cover)", "smoothstep(0.575, 0.60, cover - 0.22 * smoothstep(5.5, 3.2, place.y) + 0.30 * smoothstep(7.2, 11.6, place.y) * step(-26.9, place.z))");
  // The walls are lit up to where the growth begins, and black over it.
  changed = rewrite(changed, "float high = 1.0 - 0.93 * smoothstep(2.5, 10.5, place.y);", "float high = 1.0 - 0.965 * smoothstep(9.0, 12.9, place.y);\n    // All of the sun disc is lit.\n    high = mix(high, 0.72, step(place.z, -26.9) * smoothstep(8.8, 7.2, length(vec2(place.x, place.y - 9.5))));");
  changed = rewrite(changed, "far * far * far * far / 260000.0", "far * far * far * far / 520000.0");
  changed = rewrite(changed, "float reach = lightReaching(place, normal);", "float reach = lightReaching(place, normal) * globeShare(place);");
  changed = rewrite(changed, "vec3 soft = (air + bounce", "vec3 soft = (air * 0.55 + fillLight(place, normal) + bounce * 0.8");
  changed = rewrite(changed, "vec3(0.043, 0.048, 0.041)", "vec3(0.027, 0.030, 0.026)");
  changed = rewrite(changed, "  // The haze between the eye and a place", `${ENTRANCE_CODE}  // The haze between the eye and a place`);
  return rewrite(changed, "near) * glow;\n    return result;", `near) * glow;\n    vec3 fromLamp;\n    float alongLamp;\n    float pastLamp;${HAZE_CODE}\n    result = entranceHaze(result, place, far);\n    return result;`);
}

// The floor: cream ropes, paler slabs, greener moss.
function paintFloor(shader) {
  let changed = rewriteFrom(shader, "          // Ropes of gold that wind", "        } else {", ROPE_CODE);
  changed = rewrite(changed, "colour = vec3(0.53, 0.50, 0.40) * (0.74 + 0.38 * grit.r);", "colour = vec3(0.67, 0.63, 0.52) * (0.76 + 0.34 * grit.r);");
  changed = rewrite(changed, "vec3(0.16, 0.145, 0.095), dirt * 0.8", "vec3(0.33, 0.305, 0.225), dirt * 0.6");
  changed = rewrite(changed, "vec2(-17.0, -8.5)", "vec2(-21.0, -12.0)");
  return rewrite(changed, "vec3(0.05, 0.065, 0.025) * (0.5 + grit.g), moss)", "vec3(0.13, 0.14, 0.085) * (0.4 + grit.g), moss * 0.8)");
}

// The sun disc: pale plates with thin dark lines.
function paintDisc(shader) {
  let changed = rewrite(shader, "vec3(0.62, 0.61, 0.52) * (0.55 + tone * 0.5)", "vec3(0.45, 0.43, 0.355) * (0.62 + tone * 0.44)");
  changed = rewrite(changed, "colour *= 1.0 - cuts * 0.75;", "colour *= 1.0 - cuts * 0.55;\n        colour *= 1.0 - 0.8 * (1.0 - smoothstep(0.010, 0.022, abs(vSpot.x))) * step(1.4, radius);");
  changed = rewrite(changed, "colour *= 1.0 - joint * 0.55;", "colour *= 1.0 - joint * 0.30;");
  changed = rewrite(changed, "72.0 + ring * 24.0", "44.0 + ring * 22.0");
  return rewrite(changed, "colour * 0.35, smoothstep(0.5, 0.85, stain.r)", "colour * 0.55, smoothstep(0.55, 0.9, stain.r)");
}

// The plates: seven thin rings on near black, where the game has fifteen.
function paintPlates(shader) {
  let changed = rewrite(shader, "index < 15", "index < 7");
  changed = rewrite(changed, "0.27 + number * 0.048 + cell(number + 5.0) * 0.018", "0.30 + number * 0.102 + cell(number + 5.0) * 0.022");
  changed = rewrite(changed, "(0.0022 + 0.0062 * cell(number + 9.0) * cell(number + 9.5))", "(0.0030 + 0.0052 * cell(number + 9.0))");
  changed = rewrite(changed, "smoothstep(0.45 + 0.5 * cell(number + 2.0), 0.40 + 0.5 * cell(number + 2.0), turn)", "smoothstep(1.0, 0.97, turn)");
  return rewrite(changed, "index < 9", "index < 4");
}

// Teaches every surface of the hall its light. Returns { castShadows(renderer,
// solids, cards), dispose() }: cards are leaves, { mesh, picture, tiles }.
export function createLight(THREE, materials, quality) {
  const size = SHADOW_SIZES[quality];
  // Both lamps in one picture, side by side.
  const lampTarget = new THREE.WebGLRenderTarget(size * 2, size, { type: THREE.HalfFloatType });
  let globeTarget = null;
  for (const material of materials) {
    if (typeof material.vertexShader === "string" && material.vertexShader.includes("float flake")) {
      // The dust in the air is finer here, where one stands in the middle of it.
      material.vertexShader = rewrite(material.vertexShader, "0.017 + 0.022 * aPlace.w", "0.006 + 0.010 * aPlace.w");
      material.needsUpdate = true;
    }
    if (typeof material.fragmentShader !== "string" || !material.fragmentShader.includes("vec3 lit(vec3 colour")) {
      continue;
    }
    let shader = lightAll(material.fragmentShader);
    if (shader.includes("Ropes of gold")) {
      shader = paintFloor(shader);
    } else if (shader.includes("Which ring of plates")) {
      shader = paintDisc(shader);
    } else if (shader.includes("they wind like a spiral")) {
      shader = paintPlates(shader);
    } else if (shader.includes("Old black bronze")) {
      shader = rewrite(shader, "    } else if (vKind < 1.5) {", `${KIND_CODE}    } else if (vKind < 1.5) {`);
    }
    material.fragmentShader = shader;
    material.uniforms.uLampShadow = { value: lampTarget.texture };
    material.defines = { ...material.defines, LAMP_TAPS: LAMP_TAPS[quality], LAMP_TEXEL: `(1.0 / ${size}.0)` };
    material.needsUpdate = true;
    globeTarget = material.uniforms.uShadow.value.renderTarget;
  }

  // Draws a thing into a lamp's picture: only how far away it is.
  const makeShadowMaterial = (hasPicture) => {
    let cut = "";
    if (hasPicture) {
      cut = "if (texture2D(uPicture, vSpot).a < 0.45) { discard; }";
    }
    return new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { uLampAt: { value: new THREE.Vector3() }, uPicture: { value: null }, uTiles: { value: 1 } },
      vertexShader: `
        uniform vec3 uLampAt;
        uniform float uTiles;
        #ifdef USE_INSTANCING
          attribute vec4 aTint;
        #endif
        varying vec3 vWay;
        varying vec2 vSpot;
        void main() {
          vec4 place = vec4(position, 1.0);
          vSpot = vec2(0.0);
          #ifdef USE_INSTANCING
            place = instanceMatrix * place;
            vSpot = vec2((uv.x + aTint.a) / uTiles, uv.y);
          #endif
          vWay = (modelMatrix * place).xyz - uLampAt;
          vec2 slope = vWay.xz / max(-vWay.y, 0.05);
          gl_Position = vec4(slope / (length(slope) + 0.9), length(vWay) / 40.0 - 1.0, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uPicture;
        varying vec3 vWay;
        varying vec2 vSpot;
        void main() {
          ${cut}
          if (vWay.y > -0.5) {
            discard;
          }
          gl_FragColor = vec4(length(vWay), 0.0, 0.0, 1.0);
        }
      `,
    });
  };
  const solidMaterial = makeShadowMaterial(false);

  // Draws `solids` and `cards` as seen from `at` into part of a target.
  function drawFrom(renderer, target, viewport, at, scene) {
    scene.traverse((thing) => {
      if (thing.isMesh) {
        thing.material.uniforms.uLampAt.value.set(...at);
      }
    });
    target.viewport.set(...viewport);
    target.scissor.set(...viewport);
    target.scissorTest = true;
    renderer.setRenderTarget(target);
    renderer.render(scene, new THREE.PerspectiveCamera());
    target.viewport.set(0, 0, target.width, target.height);
    target.scissor.set(0, 0, target.width, target.height);
    target.scissorTest = false;
    renderer.setRenderTarget(null);
  }

  return {
    // Draws the shadows, once. Everything must stay where it is after that.
    castShadows(renderer, solids, cards) {
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(1000, 1000, 1000);
      const own = [];
      for (const { geometry, matrixWorld } of solids) {
        const mesh = new THREE.Mesh(geometry, solidMaterial);
        mesh.matrix.copy(matrixWorld);
        mesh.matrixAutoUpdate = false;
        mesh.frustumCulled = false;
        scene.add(mesh);
      }
      for (const { mesh: leaves, picture, tiles } of cards) {
        const material = makeShadowMaterial(true);
        material.uniforms.uPicture.value = picture;
        material.uniforms.uTiles.value = tiles;
        own.push(material);
        const mesh = new THREE.InstancedMesh(leaves.geometry, material, leaves.count);
        mesh.instanceMatrix = leaves.instanceMatrix;
        mesh.frustumCulled = false;
        scene.add(mesh);
      }
      drawFrom(renderer, globeTarget, [0, 0, globeTarget.width, globeTarget.height], [0, 12.4, 0], scene);
      LAMPS.forEach(({ at }, index) => {
        drawFrom(renderer, lampTarget, [size * index, 0, size, size], at, scene);
      });
      own.forEach((material) => { material.dispose(); });
    },
    dispose() {
      lampTarget.dispose();
      solidMaterial.dispose();
    },
  };
}
