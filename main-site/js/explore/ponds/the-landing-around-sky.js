// Explore: the sky round the Landing (see the-landing-around.js): pale, nearly
// white low down and grey-blue on top, with soft swirls of grey cloud high over
// the cliff at the player's back. What else the real sky may show belongs to
// something else and is left out on purpose.
//
// It is painted by the pond's own dome: only the last part of its shader is new,
// so the rain, the lightning and the time still come from Fishing's weather.

import { pondColourFor } from "../../fishing/scene-post.js";
import { STORM_WAY } from "./the-landing-around-plan.js";

// A colour of the pictures as the shader has to draw it.
function shown(THREE, hex) {
  const colour = new THREE.Color(hex);
  const drawn = pondColourFor([colour.r, colour.g, colour.b], "aces", 1.05);
  return "vec3(" + drawn.map((part) => { return part.toFixed(5); }).join(", ") + ")";
}

// Two numbers as a shader's vec2, made one long.
function wayCode(across, ahead) {
  const long = Math.hypot(across, ahead);
  return "vec2(" + (across / long).toFixed(4) + ", " + (ahead / long).toFixed(4) + ")";
}

// The new end of the sky's shader.
function skyCode(THREE) {
  const [stormX, stormZ] = STORM_WAY;
  return [
    // How far (x, in radians, to the right) and how high a direction is from the
    // middle of something at the horizon.
    "vec2 besides(vec3 direction, vec2 middle) {",
    "  vec2 level = normalize(direction.xz + vec2(0.0001));",
    "  return vec2(atan(middle.x * level.y - middle.y * level.x, dot(level, middle)), direction.y);",
    "}",
    // Round bags side by side with creases between them, 0 to 1.
    "float bagsAt(vec2 place) {",
    "  float total = 0.0;",
    "  float share = 0.70;",
    "  for (int size = 0; size < 2; size++) {",
    "    vec2 cell = floor(place - 0.5);",
    "    float nearest = 1.0;",
    "    for (int corner = 0; corner < 4; corner++) {",
    "      vec2 spot = cell + vec2(float(corner & 1), float(corner >> 1));",
    "      vec4 chance = texelFetch(cornerNumbers, ivec2(spot) & 255, 0);",
    "      vec2 away = (place - spot - 0.5 - (chance.xy - 0.5) * 0.62) / (0.72 + 0.36 * chance.z);",
    "      nearest = min(nearest, dot(away, away));",
    "    }",
    "    total += share * (1.0 - nearest);",
    "    place = mat2(0.8, 0.6, -0.6, 0.8) * place * 2.3 + 9.7;",
    "    share = 0.30;",
    "  }",
    "  return total;",
    "}",
    "void main() {",
    "  vec3 direction = normalize(skyDirection);",
    "  float up = direction.y;",
    "  float above = max(up, 0.0);",
    // The clear side.
    "  vec3 clear = mix(" + shown(THREE, "#ecf2f2") + ", " + shown(THREE, "#cddbe4") + ", smoothstep(0.03, 0.22, above));",
    "  clear = mix(clear, " + shown(THREE, "#94b0c2") + ", smoothstep(0.16, 0.48, above));",
    "  clear = mix(clear, " + shown(THREE, "#54758f") + ", smoothstep(0.44, 0.90, above));",
    "  vec2 plane = direction.xz / (above + 0.16);",
    "  float wisp = fractalNoise(vec2(plane.x * 0.5 + time * 0.004, plane.y * 1.4)) * smoothstep(0.03, 0.16, above) * smoothstep(0.62, 0.2, above);",
    "  clear = mix(clear, " + shown(THREE, "#d2dde6") + ", 0.42 * smoothstep(0.50, 0.78, wisp));",
    // The clouds.
    "  vec2 storm = besides(direction, " + wayCode(stormX, stormZ) + ");",
    "  float side = abs(storm.x);",
    "  float share = 1.0 - smoothstep(0.75, 1.75, side - 0.55 * smoothstep(0.35, 0.95, above));",
    // Straight overhead all ways round meet: there the place counts, not the way.
    "  share = mix(share, smoothstep(-0.55, 0.45, dot(direction.xz, " + wayCode(stormX, stormZ) + ")), smoothstep(0.55, 0.86, above));",
    "  share = max(share, overcast * 0.92);",
    "  vec3 colour = clear;",
    "  float cloudy = 0.0;",
    "  if (share > 0.0) {",
    // Clouds that hang down in round bags, lit from below.
    "    vec2 low = direction.xz / (above + 0.42) * 3.0 + vec2(time * 0.010, -time * 0.006);",
    "    vec2 warp = vec2(broadNoise(low * 0.8 + 3.0), broadNoise(low * 0.8 + 31.0)) * 0.9;",
    "    float bags = bagsAt(low * 1.1 + warp * 1.6);",
    "    float broad = broadNoise(low * 0.55 + 12.0) * 1.33;",
    "    float light = clamp(0.30 + 0.36 * bags + (broad - 0.5) * 1.1, 0.0, 1.0);",
    // Grey swirls, soft at their edges, only high up while it is dry.
    "    vec3 heavy = mix(" + shown(THREE, "#6d8393") + ", " + shown(THREE, "#c6d3da") + ", light);",
    "    float swirl = smoothstep(0.34, 0.74, above + (broad - 0.5) * 0.5) * (0.35 + 0.5 * smoothstep(0.35, 0.7, fractalNoise(low * 0.9 + warp * 1.4)));",
    "    colour = mix(clear, heavy, swirl);",
    // In rain it closes and darkens, down to the hills.
    "    vec3 wetSky = mix(" + shown(THREE, "#8597a5") + ", " + shown(THREE, "#3f5264") + ", smoothstep(0.02, 0.6, above));",
    "    wetSky = mix(wetSky, mix(" + shown(THREE, "#33424f") + ", " + shown(THREE, "#8b9ba6") + ", light), smoothstep(0.06, 0.4, above) * 0.8);",
    "    colour = mix(colour, wetSky, overcast);",
    "    cloudy = 1.0;",
    "    colour = mix(clear, colour, share);",
    "  }",
    "  if (flash > 0.0) {",
    "    float spread = 1.0 - max(dot(normalize(vec3(direction.x, 0.0, direction.z) + vec3(0.0001)), flashDirection), 0.0);",
    "    float near = exp(-spread * spread * 12.0);",
    "    colour += flashColour * flash * (0.25 + 0.75 * near) * (0.35 + 0.65 * smoothstep(0.0, 0.5, up)) * (0.6 + 0.9 * cloudy * share);",
    "  }",
    "  gl_FragColor = vec4(colour, 1.0);",
    "  #include <tonemapping_fragment>",
    "  #include <colorspace_fragment>",
    // The haze at the horizon is nearly white, as the air is.
    "  float hazeAmount = exp(-above * 13.0);",
    "  if (up < 0.0) {",
    "    hazeAmount = 1.0;",
    "  }",
    "  vec3 hazeTint = mix(vec3(1.76, 1.68, 1.50), vec3(0.86, 0.92, 0.98), overcast);",
    "  gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(hazeColour, 1.0)).rgb * hazeTint, hazeAmount);",
    "}",
  ].join("\n");
}

// Gives the pond's dome the sky that goes all the way round.
export function openSky(THREE, pond) {
  const material = pond.sky.mesh.material;
  const start = material.fragmentShader.indexOf("void main() {");
  if (start > 0) {
    material.fragmentShader = material.fragmentShader.slice(0, start) + skyCode(THREE);
    material.needsUpdate = true;
  }
}
