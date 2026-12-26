// Explore: how everything in Clarity Control and on the Morning Star is lit.
//
// Each room is one mesh with a light of its own, a "zone" (atraks-zones.js): long
// or round lamps, one of which casts shadows, a soft light from above and below,
// and its own coloured air. One shader draws every surface, and what a corner is
// made of (atraks-paints.js) says how: plates with joints, machinery, walkways,
// cloth, ice, screens. Marks on walls, glass and soft shadows under things lie in
// a second, see-through mesh with the same shader.
//
// All of it is worked out in the room's own measures, so that a room keeps its light
// when it is moved past the window of a pod (atraks-ride.js).
import { BRIGHTEST_GLOW, KIND_STEP } from "./atraks-paints.js";

// How many lamps of a room count at each quality. They are listed by weight.
const LAMP_COUNTS = { low: 5, medium: 8, high: 11 };
// How many lamps have haze about them (HAZE in atraks-smoke.js).
const HAZE_COUNTS = { low: 4, medium: 6, high: 9 };
// The shadow pictures: each area has four, side by side on one sheet.
const SHADOW_TILES = { low: 512, medium: 768, high: 1024 };
const SHADOW_NEAR = 0.5;

const VERTEX = `
  attribute vec4 tint;
  attribute vec4 style;
  attribute vec2 picture;
  varying vec3 vPlace;
  varying vec3 vFacing;
  varying vec4 vTint;
  varying vec4 vStyle;
  varying vec2 vPicture;
  varying vec3 vEye;
  void main() {
    vPlace = position;
    vFacing = normal;
    vEye = transpose(mat3(modelMatrix)) * (cameraPosition - modelMatrix[3].xyz);
    vTint = tint;
    vStyle = style;
    vPicture = picture;
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT = `
  uniform sampler2D uSheet;
  uniform sampler2D uGrain;
  uniform sampler2D uShadows;
  uniform mat4 uShadowTurn;
  uniform vec4 uShadowTile;
  uniform float uShadowBias;
  uniform vec4 uLampFrom[LAMPS];
  uniform vec4 uLampTo[LAMPS];
  uniform vec4 uLampAim[LAMPS];
  uniform vec3 uLampLight[LAMPS];
  uniform vec3 uAbove;
  uniform vec3 uBelow;
  uniform vec3 uSunWay;
  uniform vec3 uSunLight;
  uniform vec4 uAir;
  uniform vec3 uRoomFrom;
  uniform vec3 uRoomTo;
  uniform float uSeconds;
  uniform float uBrightness;
  uniform float uAirPart;
  #ifdef HAZE
  uniform vec4 uHazeAt[HAZE];
  uniform vec4 uHazeLight[HAZE];
  // The light that the air about the lamps throws into the eye on its way to a
  // surface that lies far metres off. It is worked out for the whole way at once, so it is
  // soft everywhere and ends at every surface by itself.
  vec3 hazeAlong(vec3 eye, vec3 way, float far) {
    vec3 total = vec3(0.0);
    for (int index = 0; index < HAZE; index++) {
      float reach = uHazeAt[index].w;
      vec3 toLamp = uHazeAt[index].xyz - eye;
      float along = dot(toLamp, way);
      vec3 beside = toLamp - way * along;
      float aside = dot(beside, beside);
      if (aside > reach * reach) {
        continue;
      }
      float core = uHazeLight[index].w;
      float away = sqrt(max(aside + core * core, 0.0001));
      float thin = 1.0 - sqrt(max(aside, 0.0)) / reach;
      total += uHazeLight[index].rgb * ((atan((far - along) / away) + atan(along / away)) / away) * thin * thin;
    }
    return total;
  }
  #endif
  varying vec3 vPlace;
  varying vec3 vFacing;
  varying vec4 vTint;
  varying vec4 vStyle;
  varying vec2 vPicture;
  varying vec3 vEye;

  float chance(vec2 cell) {
    vec3 mixed = fract(vec3(cell.xyx) * 0.1031);
    mixed += dot(mixed, mixed.yzx + 33.33);
    return fract((mixed.x + mixed.y) * mixed.z);
  }
  vec3 chances(vec3 cell) {
    vec3 mixed = fract(cell * vec3(0.1031, 0.1030, 0.0973));
    mixed += dot(mixed, mixed.yxz + 33.33);
    return fract((mixed.xxy + mixed.yxx) * mixed.zyx);
  }
  // 1 on the lines between cells, with edges as soft as a pixel is wide.
  float joints(vec2 place, vec2 cell, float wide) {
    vec2 soft = fwidth(place) + 0.0005;
    vec2 away = abs(fract(place / cell + 0.5) - 0.5) * cell;
    vec2 lines = 1.0 - smoothstep(vec2(wide), vec2(wide) + soft * 1.3, away);
    lines *= clamp(vec2(wide * 5.0) / soft, 0.0, 1.0);
    return max(lines.x, lines.y);
  }
  // How much of the lamp that casts shadows gets here.
  float openToLamp(vec3 place, vec3 facing) {
    #ifdef HAS_SHADOWS
    vec4 seen = uShadowTurn * vec4(place + facing * 0.05, 1.0);
    if (seen.w <= 0.1) {
      return 1.0;
    }
    vec3 spot = seen.xyz / seen.w;
    if (abs(spot.x) > 0.99 || abs(spot.y) > 0.99) {
      return 1.0;
    }
    vec2 middle = (spot.xy * 0.5 + 0.5) * uShadowTile.zw + uShadowTile.xy;
    float far = seen.w * uShadowBias - 0.004;
    float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
    float open = 0.0;
    for (int index = 0; index < SHADOW_TAPS; index++) {
      float angle = turn + float(index) * 2.399963;
      float away = sqrt((float(index) + 0.5) / float(SHADOW_TAPS)) * uShadowTile.z * 0.0045;
      vec2 at = clamp(middle + vec2(cos(angle), sin(angle)) * away, uShadowTile.xy + 0.001, uShadowTile.xy + uShadowTile.zw - 0.001);
      vec4 kept = texture2D(uShadows, at);
      open += step(far, dot(kept, vec4(1.0, 0.00392156863, 0.0000153787005, 0.0)));
    }
    return open / float(SHADOW_TAPS);
    #else
    return 1.0;
    #endif
  }

  void main() {
    vec3 facing = normalize(vFacing);
    vec3 toEye = vEye - vPlace;
    float eyeFar = length(toEye);
    toEye /= max(eyeFar, 0.0001);
    vec3 colour = vTint.rgb * vTint.rgb;
    float shade = vTint.a;
    float gloss = vStyle.r;
    float metal = vStyle.a;
    float glow = vStyle.g * vStyle.g * ${BRIGHTEST_GLOW.toFixed(1)};
    float kind = floor(vStyle.b * ${(255 / KIND_STEP).toFixed(4)} + 0.5);
    float cover = 1.0;

    // The surface as a flat map, seen along the axis it faces most.
    vec3 size = abs(facing);
    vec2 flatPlace = vPlace.xy;
    if (size.y > size.x && size.y > size.z) {
      flatPlace = vPlace.xz;
    } else if (size.x > size.z) {
      flatPlace = vPlace.zy;
    }
    vec3 grain = texture2D(uGrain, flatPlace * 0.21).rgb;
    float stain = texture2D(uGrain, flatPlace * 0.037 + 0.31).g;

    if (kind < 0.5) {
      colour *= 0.9 + 0.16 * stain;
    } else if (kind < 1.5) {
      // Rows of plates, each row shifted, with a thin joint and small rivets.
      float row = floor(flatPlace.y / 2.6);
      vec2 moved = vec2(flatPlace.x + chance(vec2(row, 3.0)) * 5.0, flatPlace.y);
      float line = joints(moved, vec2(5.2, 2.6), 0.005);
      vec2 cell = vec2(floor(moved.x / 5.2 + 0.5), floor(moved.y / 2.6 + 0.5));
      colour *= 0.95 + 0.08 * chance(cell);
      vec2 rivet = abs(fract(moved / vec2(5.2, 2.6)) - vec2(0.5, 0.5)) * vec2(5.2, 2.6);
      float rivetHead = 1.0 - smoothstep(0.012, 0.02 + fwidth(moved.x), length(rivet - vec2(2.44, 1.14)));
      colour *= (1.0 - 0.5 * line) * (1.0 - 0.45 * rivetHead);
      float worn = smoothstep(0.62, 0.9, stain + grain.r * 0.22);
      colour *= mix(1.0, 0.62, worn * 0.55);
      colour *= 1.0 - 0.3 * grain.b * step(0.5, chance(cell + 9.0));
      gloss *= 1.0 - 0.45 * worn;
    } else if (kind < 2.5) {
      // Blocks of machinery at two sizes.
      vec2 big = flatPlace / vec2(0.62, 0.34);
      vec2 bigCell = floor(big);
      float bigChance = chance(bigCell);
      vec2 small = flatPlace / vec2(0.155, 0.085);
      float smallChance = chance(floor(small) + 40.0);
      float line = joints(flatPlace, vec2(0.62, 0.34), 0.008);
      colour *= 0.45 + bigChance * 0.8;
      if (bigChance > 0.55) {
        colour *= 0.6 + smallChance * 0.8;
        line = max(line, joints(flatPlace, vec2(0.155, 0.085), 0.004) * 0.7);
      }
      colour *= 1.0 - 0.8 * line;
      facing = normalize(facing + (vec3(chance(bigCell + 5.0), chance(bigCell + 7.0), chance(bigCell + 11.0)) - 0.5) * 0.16);
      if (smallChance > 0.995 && bigChance > 0.55) {
        glow += 1.4;
        colour = mix(vec3(1.0, 0.22, 0.12), vec3(0.6, 0.9, 1.0), step(0.5, chance(floor(small))));
      }
    } else if (kind < 3.5) {
      // Slots in rows, each row shifted by half.
      float row = floor(flatPlace.y / 0.13);
      vec2 slot = vec2(fract(flatPlace.x / 0.42 + 0.5 * mod(row, 2.0)) - 0.5, fract(flatPlace.y / 0.13) - 0.5) * vec2(0.42, 0.13);
      vec2 over = max(abs(slot) - vec2(0.13, 0.0), 0.0);
      float pixel = fwidth(flatPlace.x) + fwidth(flatPlace.y);
      float hole = 1.0 - smoothstep(0.028, 0.034 + pixel, length(over));
      hole = mix(hole, 0.36, smoothstep(0.03, 0.12, pixel));
      float line = joints(flatPlace, vec2(2.1, 2.1), 0.03);
      colour *= mix(1.0 - 0.9 * hole, 1.25, line);
      gloss *= 1.0 - hole;
    } else if (kind < 4.5) {
      // Seen from above and from the side at once, so that no line shows where one
      // view would take over from the other.
      float lying = smoothstep(0.45, 0.8, size.y);
      float hanging = texture2D(uGrain, vec2(vPlace.x + vPlace.z, vPlace.y) * vec2(0.17, 0.05)).g;
      float folds = mix(hanging, texture2D(uGrain, vPlace.xz * vec2(0.13, 0.08)).g, lying);
      grain = mix(texture2D(uGrain, vec2(vPlace.x + vPlace.z, vPlace.y) * 0.21).rgb, texture2D(uGrain, vPlace.xz * 0.21).rgb, lying);
      colour *= 0.5 + folds * 0.9;
      colour *= 0.85 + 0.3 * grain.r;
      facing = normalize(facing + vec3(folds - 0.5, 0.0, grain.g - 0.5) * 0.8);
    } else if (kind < 5.5) {
      // Scales of ice: the nearest of the points strewn round here.
      vec3 cells = vPlace * vec3(0.42, 0.6, 0.42);
      vec3 base = floor(cells - 0.5);
      float nearest = 9.0;
      float second = 9.0;
      vec3 best = vec3(0.0);
      for (int corner = 0; corner < 8; corner++) {
        vec3 cell = base + vec3(float(corner & 1), float((corner >> 1) & 1), float((corner >> 2) & 1));
        vec3 way = cell + 0.22 + chances(cell) * 0.56 - cells;
        float away = dot(way, way);
        if (away < nearest) {
          second = nearest;
          nearest = away;
          best = way;
        } else {
          second = min(second, away);
        }
      }
      float edge = sqrt(max(second, 0.0)) - sqrt(max(nearest, 0.0));
      facing = normalize(facing - best * 0.4 + (grain - 0.5) * 0.12);
      colour *= 0.62 + 0.5 * smoothstep(0.0, 0.3, edge);
      colour *= 0.6 + 0.8 * stain;
      gloss *= 0.5 + 0.5 * smoothstep(0.02, 0.2, edge);
    } else if (kind < 6.5) {
      // Short white lamps in rows, some of them dark.
      vec2 cell = floor(flatPlace / vec2(0.34, 0.15));
      vec2 part = (fract(flatPlace / vec2(0.34, 0.15)) - 0.5) * vec2(0.34, 0.15);
      vec2 soft = fwidth(flatPlace) + 0.001;
      vec2 inside = 1.0 - smoothstep(vec2(0.1, 0.019), vec2(0.1, 0.019) + soft, abs(part));
      float isLit = step(0.24, chance(cell));
      float flicker = 0.75 + 0.25 * sin(uSeconds * (0.6 + chance(cell + 3.0) * 2.0) + chance(cell) * 40.0);
      float lamp = inside.x * inside.y * isLit;
      lamp = mix(lamp, 0.27, smoothstep(0.05, 0.2, soft.y));
      glow += lamp * 1.5 * flicker;
      colour = mix(colour, vec3(0.86, 0.95, 1.0), clamp(lamp, 0.0, 1.0));
    } else if (kind < 7.5) {
      float drift = texture2D(uGrain, vPlace.xz * 0.011).g;
      float ripple = texture2D(uGrain, vPlace.xz * vec2(0.09, 0.03)).g;
      colour *= 0.62 + 0.42 * drift + 0.2 * ripple;
      facing = normalize(facing + vec3(ripple - 0.5, 0.0, drift - 0.5) * 0.4);
      colour = mix(colour, vec3(0.07, 0.12, 0.19), smoothstep(0.72, 0.4, facing.y) * 0.8);
      gloss = mix(gloss, 0.7, smoothstep(0.72, 0.4, facing.y));
    } else if (kind < 8.5) {
      // Fine lines that wander over the glass.
      glow *= 0.9 + 0.1 * sin(vPlace.y * 190.0 + uSeconds * 2.0) * (1.0 - smoothstep(0.003, 0.012, fwidth(vPlace.y)));
    } else if (kind < 9.5) {
      float wide = fwidth(flatPlace.y);
      float slat = smoothstep(0.38, 0.5 + wide * 4.0, abs(fract(flatPlace.y / 0.14) - 0.5));
      slat = mix(slat, 0.3, smoothstep(0.04, 0.14, wide));
      colour *= 1.0 - 0.85 * slat;
    } else if (kind > 10.5 && kind < 11.5) {
      // Tread plates: rows of short raised bars, and moss that has eaten into them.
      vec2 cell = flatPlace / 0.11;
      float turned = mod(floor(cell.x) + floor(cell.y), 2.0);
      vec2 part = fract(cell) - 0.5;
      if (turned > 0.5) {
        part = part.yx;
      }
      float pixel = fwidth(flatPlace.x) + fwidth(flatPlace.y);
      float bump = (1.0 - smoothstep(0.1, 0.18, abs(part.x))) * (1.0 - smoothstep(0.34, 0.44, abs(part.y)));
      bump = mix(bump, 0.3, smoothstep(0.02, 0.09, pixel));
      float line = joints(flatPlace, vec2(2.4, 2.4), 0.014);
      // It grows in uneven clumps, brown where it dies, and is trodden off in places.
      float spots = texture2D(uGrain, flatPlace * 0.083 + 0.57).g;
      float clump = texture2D(uGrain, flatPlace * 0.61 + 0.13).g;
      float moss = smoothstep(0.43, 0.62, spots * 0.62 + clump * 0.42 + (grain.r - 0.5) * 0.3 + (stain - 0.5) * 0.4);
      float thick = smoothstep(0.55, 0.85, clump * 0.6 + spots * 0.5);
      vec3 growth = mix(colour * vec3(0.58, 0.4, 0.85), colour * vec3(0.53, 0.46, 1.0), smoothstep(0.35, 0.7, stain));
      growth *= 0.26 + 0.7 * clump + 0.3 * thick;
      vec3 bare = mix(vec3(0.04, 0.038, 0.032), vec3(0.1, 0.075, 0.045), smoothstep(0.45, 0.8, grain.g));
      colour = mix(bare, growth, moss);
      bump = mix(bump, 0.45, moss * thick);
      colour *= (0.62 + 0.75 * bump) * (1.0 - 0.7 * line);
      gloss *= 1.0 - 0.6 * moss;
    } else if (kind > 12.5) {
      // A white deck nobody has cleaned for years: scuffs along the way people went,
      // dust in patches and a dark rim along the joints.
      float row = floor(flatPlace.y / 2.6);
      vec2 moved = vec2(flatPlace.x + chance(vec2(row, 3.0)) * 5.0, flatPlace.y);
      vec2 cell = vec2(floor(moved.x / 5.2 + 0.5), floor(moved.y / 2.6 + 0.5));
      float line = joints(moved, vec2(5.2, 2.6), 0.006);
      vec2 away = abs(fract(moved / vec2(5.2, 2.6) + 0.5) - 0.5) * vec2(5.2, 2.6);
      float beside = 1.0 - smoothstep(0.0, 0.42, min(away.x, away.y));
      float spill = texture2D(uGrain, flatPlace * 0.091 + 0.23).g;
      float dirt = smoothstep(0.34, 0.68, spill * 0.6 + stain * 0.32 + beside * 0.2 + (grain.g - 0.5) * 0.3);
      float scuff = smoothstep(0.25, 0.8, texture2D(uGrain, flatPlace * vec2(0.42, 0.075) + 0.4).b + grain.b * 0.6);
      colour *= 0.9 + 0.14 * chance(cell);
      colour = mix(colour, colour * vec3(0.33, 0.29, 0.22), dirt * 0.85);
      colour *= (1.0 - 0.6 * line) * (1.0 - 0.35 * scuff) * (0.9 + 0.18 * grain.r);
      gloss *= 1.0 - 0.6 * dirt;
    } else if (kind > 11.5) {
      // Dirt gathers along the joints and lies in dark patches.
      vec2 away = abs(fract(flatPlace / 1.6 + 0.5) - 0.5) * 1.6;
      float beside = 1.0 - smoothstep(0.0, 0.34, min(away.x, away.y));
      float dirt = smoothstep(0.34, 0.72, stain * 0.8 + (grain.g - 0.4) * 0.55 + grain.r * 0.2 + beside * 0.22);
      float line = joints(flatPlace, vec2(1.6, 1.6), 0.008);
      colour = mix(colour, vec3(0.022, 0.02, 0.014), dirt * 0.88) * (1.0 - 0.6 * line);
      gloss *= 1.0 - 0.7 * dirt;
    }

    #ifdef IS_MARK
    if (vPicture.x > 1.5) {
      // A soft shadow under something.
      vec2 away = abs(vPicture - 2.5) * 2.0;
      float soft = (1.0 - smoothstep(0.35, 1.0, away.x)) * (1.0 - smoothstep(0.35, 1.0, away.y));
      gl_FragColor = vec4(0.0, 0.0, 0.0, soft * shade * (1.0 - clamp(1.0 - exp(-eyeFar * uAir.w * uAirPart), 0.0, 1.0)));
      return;
    }
    #endif
    if (vPicture.x > -0.5) {
      vec4 drawn = texture2D(uSheet, vPicture);
      vec3 ink = drawn.rgb / max(drawn.a, 0.004);
      #ifdef IS_MARK
      cover = drawn.a * (0.72 + 0.28 * smoothstep(0.25, 0.5, stain + grain.r * 0.2));
      colour *= ink;
      #else
      colour *= ink;
      #endif
    }

    // Light in corners: less of the soft light close to the room's own walls.
    vec3 fromWall = min(vPlace - uRoomFrom, uRoomTo - vPlace);
    vec3 beside = smoothstep(vec3(-0.25), vec3(1.5), fromWall);
    beside = mix(beside, vec3(1.0), smoothstep(0.35, 0.75, abs(facing)));
    float open = shade * mix(0.42, 1.0, beside.x * beside.y * beside.z);

    vec3 bounced = reflect(-toEye, facing);
    float grazing = 1.0 - max(dot(facing, toEye), 0.0);
    grazing = grazing * grazing * grazing * grazing * grazing;
    float rough = max(1.0 - gloss * (0.93 + 0.07 * grain.r), 0.05);
    float hard = rough * rough;
    vec3 mirror = mix(vec3(0.035), colour, metal);
    mirror += (max(vec3(gloss), mirror) - mirror) * grazing * 0.8;
    vec3 dull = colour * (1.0 - metal);

    vec3 light = mix(uBelow, uAbove, facing.y * 0.5 + 0.5) * open;
    // What a glossy surface mirrors of the room, as far as it is known.
    vec3 mirrored = mix(uBelow, uAbove, smoothstep(-0.5, 0.6, bounced.y)) * open * (1.0 - rough * 0.7);
    vec3 shine = mirrored * 1.3;

    for (int index = 0; index < LAMPS; index++) {
      float reach = uLampFrom[index].w;
      if (reach <= 0.0) {
        continue;
      }
      vec3 from = uLampFrom[index].xyz - vPlace;
      vec3 along = uLampTo[index].xyz - uLampFrom[index].xyz;
      float stretch = dot(along, along);
      float part = clamp(-dot(from, along) / max(stretch, 0.0001), 0.0, 1.0);
      vec3 toLamp = from + along * part;
      float far = length(toLamp);
      if (far > reach) {
        continue;
      }
      toLamp /= max(far, 0.0001);
      float fade = 1.0 - far / reach;
      fade = fade * fade / (0.35 + far * far * 0.045);
      if (uLampAim[index].w > -1.0) {
        float cone = dot(-toLamp, uLampAim[index].xyz);
        fade *= smoothstep(uLampAim[index].w, mix(uLampAim[index].w, 1.0, 0.45), cone);
      }
      if (index == 0) {
        fade *= openToLamp(vPlace, facing);
      }
      float across = dot(facing, toLamp);
      float falls = max((across + 0.12) / 1.12, 0.0);
      light += uLampLight[index] * fade * falls * mix(1.0, open, 0.5);
      // The gleam: the place on a long lamp that lies nearest to the mirrored way.
      float inWay = dot(bounced, along);
      float best = (inWay * dot(bounced, from) - dot(from, along)) / max(stretch - inWay * inWay, 0.0001);
      vec3 gleamWay = normalize(from + along * clamp(best, 0.0, 1.0) + 0.00001);
      vec3 halfWay = normalize(gleamWay + toEye + 0.00001);
      float close = max(dot(facing, halfWay), 0.0);
      float spread = hard * hard;
      float under = close * close * (spread - 1.0) + 1.0;
      shine += uLampLight[index] * fade * smoothstep(-0.1, 0.25, across) * min(spread / max(under * under, 0.00001), 40.0) * 0.3;
    }
    float sun = max(dot(facing, uSunWay), 0.0);
    light += uSunLight * sun;
    shine += uSunLight * pow(max(dot(bounced, uSunWay), 0.0), 8.0 + gloss * 60.0) * gloss;

    vec3 seen = dull * light + mirror * shine;
    seen += colour * glow;
    #ifdef IS_MARK
    if (kind > 9.5 && kind < 10.5) {
      // Clear glass: a gleam, and a little of its colour.
      shine = min(shine * 0.3, vec3(0.5));
      cover = clamp(0.07 + grazing * 0.5 + dot(mirror * shine, vec3(0.6)) + grain.b * 0.05 + stain * 0.05, 0.0, 0.85);
      seen = dull * light * 0.35 + mirror * shine + colour * glow;
      // A cone of light in the air is glass that glows.
      cover = mix(cover, 0.24, step(0.01, glow));
    }
    #endif

    float air = 1.0 - exp(-eyeFar * uAir.w * uAirPart);
    seen = mix(seen, uAir.rgb, clamp(air, 0.0, 1.0));
    #ifdef HAZE
    seen += hazeAlong(vEye, -toEye, eyeFar) * uAirPart;
    #endif
    gl_FragColor = vec4(max(seen, 0.0) * uBrightness, cover);
  }
`;

// Only how far a surface is from the lamp, packed into three bytes.
const SHADOW_VERTEX = `
  varying float vFar;
  void main() {
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
    vFar = gl_Position.w;
  }
`;
const SHADOW_FRAGMENT = `
  uniform float uShadowBias;
  varying float vFar;
  void main() {
    float value = clamp(vFar * uShadowBias, 0.0, 0.9999);
    vec3 bytes = fract(value * vec3(1.0, 255.0, 65025.0));
    bytes.xy -= bytes.yz / 255.0;
    gl_FragColor = vec4(bytes, 1.0);
  }
`;

// Soft clouds of lit air. Each is a card that always faces the eye.
const MIST_VERTEX = `
  attribute vec4 cloud;
  attribute vec4 light;
  uniform float uSeconds;
  varying vec2 vCard;
  varying vec3 vLight;
  varying float vShare;
  varying float vSeed;
  void main() {
    vec3 middle = cloud.xyz;
    float seed = dot(middle, vec3(0.37, 0.73, 0.19));
    middle += vec3(sin(uSeconds * 0.07 + seed * 5.0), sin(uSeconds * 0.05 + seed * 3.0) * 0.3, cos(uSeconds * 0.06 + seed * 7.0)) * cloud.w * 0.08 * light.w;
    vec4 seen = viewMatrix * vec4(middle, 1.0);
    seen.xy += position.xy * cloud.w;
    vCard = position.xy;
    vLight = light.rgb;
    vSeed = seed;
    float far = -(viewMatrix * vec4(middle, 1.0)).z;
    vShare = smoothstep(cloud.w * 0.15, cloud.w * 1.1, far);
    gl_Position = projectionMatrix * seen;
  }
`;
const MIST_FRAGMENT = `
  uniform sampler2D uGrain;
  uniform float uSeconds;
  uniform float uBrightness;
  varying vec2 vCard;
  varying vec3 vLight;
  varying float vShare;
  varying float vSeed;
  void main() {
    float away = 1.0 - min(length(vCard), 1.0);
    float wisps = texture2D(uGrain, vCard * 0.13 + vec2(vSeed, uSeconds * 0.004)).g;
    float share = away * away * (0.45 + wisps * 0.9) * vShare;
    gl_FragColor = vec4(vLight * share * uBrightness, 1.0);
  }
`;

// A camera for the shadow of a lamp: how the world is seen from it. Whatever is
// nearer than `near`, such as the ceiling a lamp hangs over, casts none.
function shadowCamera(THREE, { at, target, width, near = SHADOW_NEAR }) {
  const camera = new THREE.PerspectiveCamera(width, 1, near, 80);
  camera.position.set(at[0], at[1], at[2]);
  camera.up.set(0, 0, 1);
  camera.lookAt(target[0], target[1], target[2]);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  return camera;
}

// Makes the shades of both areas. `shared` has the uniforms that are the same for
// all: uSheet, uGrain, uSeconds, uBrightness, uAirPart.
export function createShades(THREE, renderer, shared, quality) {
  const count = LAMP_COUNTS[quality];
  const tile = SHADOW_TILES[quality];
  let taps = 9;
  if (quality === "medium") {
    taps = 6;
  } else if (quality === "low") {
    taps = 3;
  }
  const materials = [];
  const sheets = [];
  const shadowReach = 1 / 80;

  // The numbers of one zone (atraks-zones.js).
  function uniformsOf(zone, haze) {
    const from = new Float32Array(count * 4);
    const to = new Float32Array(count * 4);
    const aim = new Float32Array(count * 4);
    const light = new Float32Array(count * 3);
    let lamps = zone.lamps;
    if (quality === "low" && zone.fewLamps) {
      lamps = zone.fewLamps;
    }
    lamps.slice(0, count).forEach((lamp, index) => {
      from.set([...lamp.from, lamp.reach], index * 4);
      to.set([...lamp.to, 0], index * 4);
      aim.set([...lamp.aim, lamp.cone], index * 4);
      light.set(lamp.light, index * 3);
    });
    const hazeAt = new Float32Array(haze.length * 4);
    const hazeLight = new Float32Array(haze.length * 4);
    haze.forEach(({ at, core, reach, light: colour }, index) => {
      hazeAt.set([...at, reach], index * 4);
      hazeLight.set([...colour, core], index * 4);
    });
    return {
      ...shared,
      uHazeAt: { value: hazeAt },
      uHazeLight: { value: hazeLight },
      uShadows: { value: null },
      uShadowTurn: { value: new THREE.Matrix4() },
      uShadowTile: { value: new Float32Array([0, 0, 1, 1]) },
      uShadowBias: { value: shadowReach },
      uLampFrom: { value: from },
      uLampTo: { value: to },
      uLampAim: { value: aim },
      uLampLight: { value: light },
      uAbove: { value: new THREE.Vector3(...zone.above) },
      uBelow: { value: new THREE.Vector3(...zone.below) },
      uSunWay: { value: new THREE.Vector3(...zone.sunWay).normalize() },
      uSunLight: { value: new THREE.Vector3(...zone.sunLight) },
      uAir: { value: new Float32Array([...zone.air, zone.density]) },
      uRoomFrom: { value: new THREE.Vector3(...zone.room[0]) },
      uRoomTo: { value: new THREE.Vector3(...zone.room[1]) },
    };
  }

  function keep(material) {
    materials.push(material);
    return material;
  }

  return {
    // The materials of a zone: { solid, marks, uniforms }. `lampsInHaze` are the lamps
    // of its half that shine in smoky air.
    zone(zone, lampsInHaze = []) {
      const haze = lampsInHaze.slice(0, HAZE_COUNTS[quality]);
      const uniforms = uniformsOf(zone, haze);
      const defines = { LAMPS: count, SHADOW_TAPS: taps };
      if (haze.length > 0) {
        defines.HAZE = haze.length;
      }
      if (zone.shadow !== null) {
        defines.HAS_SHADOWS = 1;
      }
      const solid = keep(new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, defines, side: THREE.FrontSide }));
      const marks = keep(new THREE.ShaderMaterial({
        vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, defines: { ...defines, IS_MARK: 1 }, side: THREE.DoubleSide,
        transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      }));
      return { solid, marks, uniforms };
    },
    mist() {
      return keep(new THREE.ShaderMaterial({
        vertexShader: MIST_VERTEX, fragmentShader: MIST_FRAGMENT, uniforms: shared, transparent: true, depthWrite: false,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      }));
    },
    // Draws the shadows of up to four zones of one area, once and for all. Each
    // entry is { shadow, uniforms, meshes }.
    castShadows(entries) {
      if (entries.length === 0) {
        return;
      }
      const sheet = new THREE.WebGLRenderTarget(tile * 2, tile * 2, { depthBuffer: true, stencilBuffer: false });
      sheets.push(sheet);
      const depth = new THREE.ShaderMaterial({ vertexShader: SHADOW_VERTEX, fragmentShader: SHADOW_FRAGMENT, uniforms: { uShadowBias: { value: shadowReach } }, side: THREE.DoubleSide });
      const stage = new THREE.Scene();
      const clearBefore = renderer.getClearColor(new THREE.Color());
      const autoClearBefore = renderer.autoClear;
      renderer.setClearColor(0xffffff, 1);
      renderer.setRenderTarget(sheet);
      renderer.clear();
      renderer.autoClear = false;
      entries.forEach(({ shadow, uniforms, meshes }, index) => {
        const camera = shadowCamera(THREE, shadow);
        const column = index % 2;
        const row = Math.floor(index / 2);
        sheet.viewport.set(column * tile, row * tile, tile, tile);
        sheet.scissor.set(column * tile, row * tile, tile, tile);
        sheet.scissorTest = true;
        renderer.setRenderTarget(sheet);
        const shown = meshes.map((mesh) => {
          const copy = new THREE.Mesh(mesh.geometry, depth);
          copy.frustumCulled = false;
          stage.add(copy);
          return copy;
        });
        renderer.render(stage, camera);
        for (const copy of shown) {
          stage.remove(copy);
        }
        uniforms.uShadows.value = sheet.texture;
        uniforms.uShadowTurn.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        uniforms.uShadowTile.value.set([column / 2, row / 2, 0.5, 0.5]);
      });
      renderer.setRenderTarget(null);
      renderer.autoClear = autoClearBefore;
      renderer.setClearColor(clearBefore, 1);
      depth.dispose();
    },
    dispose() {
      for (const material of materials) {
        material.dispose();
      }
      for (const sheet of sheets) {
        sheet.dispose();
      }
    },
  };
}
