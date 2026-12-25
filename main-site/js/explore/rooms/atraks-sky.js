// Explore: the two skies of the Deep Stone Crypt. Over the ice of Europa: a dark
// evening with Jupiter low over the hills. Round the Morning Star: black space,
// stars and Europa itself, pale and full of rust-red cracks.

const VERTEX = `
  varying vec3 vWay;
  void main() {
    vWay = position;
    vec4 place = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    gl_Position = place.xyww;
  }
`;

const HEAD = `
  uniform sampler2D uGrain;
  uniform float uBrightness;
  uniform float uSeconds;
  varying vec3 vWay;
  float chance(vec3 cell) {
    vec3 mixed = fract(cell * 0.1031);
    mixed += dot(mixed, mixed.zyx + 31.32);
    return fract((mixed.x + mixed.y) * mixed.z);
  }
  // Points of light, as many as share allows.
  float starsAt(vec3 way, float size, float share) {
    vec3 cell = floor(way * size);
    vec3 part = fract(way * size) - 0.5;
    float kept = step(1.0 - share, chance(cell));
    vec3 aside = (vec3(chance(cell + 7.0), chance(cell + 13.0), chance(cell + 29.0)) - 0.5) * 0.6;
    float away = length(part - aside);
    float bright = chance(cell + 41.0);
    return kept * bright * bright * smoothstep(0.16, 0.0, away);
  }
  // A ball in the sky: xy is the place on it as seen from here, z how much it
  // faces us, w how far outside its edge we look (0 on the ball).
  vec4 ballAt(vec3 way, vec3 middle, vec3 right, vec3 up, float size) {
    float ahead = max(dot(way, middle), 0.0001);
    vec2 place = vec2(dot(way, right), dot(way, up)) / ahead / size;
    float outward = length(place);
    if (dot(way, middle) <= 0.0) {
      outward = 99.0;
    }
    return vec4(place, sqrt(max(1.0 - outward * outward, 0.0)), max(outward - 1.0, 0.0));
  }
`;

const EVENING = `${HEAD}
  void main() {
    vec3 way = normalize(vWay);
    float height = way.y;
    vec3 colour = mix(vec3(0.07, 0.085, 0.14), vec3(0.008, 0.011, 0.026), smoothstep(-0.02, 0.5, height));
    colour += vec3(0.11, 0.075, 0.07) * exp(-max(height, 0.0) * 9.0) * (0.4 + 0.6 * max(dot(normalize(way.xz + 0.0001), vec2(-0.62, -0.78)), 0.0));
    float bank = texture2D(uGrain, way.xz / (abs(height) + 0.24) * 0.055 + uSeconds * 0.0002).g;
    colour += vec3(0.035, 0.04, 0.062) * smoothstep(0.42, 0.85, bank) * smoothstep(0.02, 0.2, height);
    colour += vec3(0.8, 0.88, 1.0) * (starsAt(way, 90.0, 0.03) + starsAt(way, 170.0, 0.02) * 0.6) * smoothstep(0.02, 0.24, height) * 1.6;
    // Jupiter, lit from the left.
    vec3 middle = normalize(vec3(0.34, 0.3, -0.89));
    vec3 right = normalize(cross(middle, vec3(0.28, 1.0, 0.0)));
    vec3 up = cross(right, middle);
    vec4 ball = ballAt(way, middle, right, up, 0.27);
    float inside = 1.0 - smoothstep(0.0, 0.006, ball.w);
    if (inside > 0.0) {
      float flow = texture2D(uGrain, vec2(ball.x * 0.35 + ball.y * 0.1, ball.y * 1.3)).g - 0.5;
      float belt = sin(ball.y * 21.0 + flow * 3.4) * 0.5 + 0.5;
      vec3 cloud = mix(vec3(0.42, 0.25, 0.15), vec3(0.78, 0.68, 0.56), belt);
      cloud = mix(cloud, vec3(0.5, 0.42, 0.36), smoothstep(0.6, 1.0, abs(ball.y)));
      float light = max(dot(normalize(vec3(ball.xy, ball.z)), normalize(vec3(-0.75, 0.25, 0.42))), 0.0);
      colour = mix(colour, cloud * light * 0.85 + colour * 0.35, inside);
    }
    colour += vec3(0.05, 0.045, 0.05) * exp(-ball.w * 9.0) * (1.0 - inside);
    gl_FragColor = vec4(max(colour, 0.0) * uBrightness, 1.0);
  }
`;

const SPACE = `${HEAD}
  // Long cracks in the ice: thin lines where flowing noise crosses the middle.
  float cracks(vec2 place, float size, float wide) {
    float value = texture2D(uGrain, place * size).g + texture2D(uGrain, place * size * 2.3 + 0.37).g * 0.4;
    return 1.0 - smoothstep(0.0, wide, abs(value - 0.7));
  }
  void main() {
    vec3 way = normalize(vWay);
    vec3 colour = vec3(0.0022, 0.0026, 0.0052);
    float dust = texture2D(uGrain, way.xy * 0.4 + way.z * 0.21).g;
    colour += vec3(0.008, 0.0085, 0.014) * smoothstep(0.45, 0.9, dust);
    colour += vec3(0.9, 0.94, 1.0) * (starsAt(way, 80.0, 0.03) + starsAt(way, 160.0, 0.03) * 0.7) * 2.2;
    // Jupiter, dim and golden in the north, half behind the ring.
    vec3 golden = normalize(vec3(0.42, 0.02, -1.0));
    vec3 aside = normalize(cross(golden, vec3(0.0, 1.0, 0.0)));
    vec4 giant = ballAt(way, golden, aside, cross(aside, golden), 0.46);
    float within = 1.0 - smoothstep(0.0, 0.004, giant.w);
    if (within > 0.0) {
      float wave = texture2D(uGrain, giant.xy * vec2(0.3, 1.2)).g;
      float band = 0.5 + 0.5 * sin((giant.y + giant.x * 0.18) * 19.0 + wave * 3.4);
      vec3 cloud = mix(vec3(0.86, 0.7, 0.44), vec3(0.5, 0.35, 0.2), band * 0.7);
      colour = mix(colour, cloud * (0.05 + 0.24 * max(giant.z, 0.0)), within);
    }
    vec3 middle = normalize(vec3(-1.0, -0.2, -1.0));
    vec3 right = normalize(cross(middle, vec3(0.0, 1.0, 0.0)));
    vec3 up = cross(right, middle);
    vec4 ball = ballAt(way, middle, right, up, 0.78);
    float inside = 1.0 - smoothstep(0.0, 0.002, ball.w);
    vec3 outward = normalize(vec3(ball.xy, ball.z));
    vec3 sun = normalize(vec3(0.1, 0.45, 0.72));
    if (inside > 0.0) {
      vec2 map = vec2(atan(outward.x, max(outward.z, 0.001)), asin(clamp(outward.y, -1.0, 1.0)));
      float stain = texture2D(uGrain, map * 0.19 + 0.1).g;
      vec3 ice = mix(vec3(0.62, 0.64, 0.68), vec3(0.5, 0.46, 0.42), smoothstep(0.42, 0.7, stain));
      ice *= 0.82 + 0.3 * texture2D(uGrain, map * 0.8).g;
      float lines = cracks(map + stain * 0.2, 0.21, 0.018) + cracks(map.yx * vec2(1.0, 1.6) + 0.4, 0.33, 0.016) * 0.8 + cracks(map * vec2(1.7, 0.8) + 0.7, 0.6, 0.024) * 0.5;
      ice = mix(ice, vec3(0.42, 0.2, 0.11), clamp(lines, 0.0, 1.0) * 0.72);
      float light = max(dot(outward, sun), 0.0);
      colour = mix(colour, ice * (light * 0.78 + 0.014), inside);
      float rim = 1.0 - outward.z;
      colour += vec3(0.1, 0.2, 0.62) * rim * rim * rim * rim * 1.1 * inside * light;
    }
    colour += vec3(0.05, 0.1, 0.34) * exp(-ball.w * 42.0) * (1.0 - inside) * smoothstep(-0.5, 0.4, dot(vec3(normalize(ball.xy + 0.0001), 0.0), sun));
    gl_FragColor = vec4(max(colour, 0.0) * uBrightness, 1.0);
  }
`;

// The sky of an area as a material: true for the station's.
export function skyShade(THREE, shared, isSpace) {
  let fragmentShader = EVENING;
  if (isSpace) {
    fragmentShader = SPACE;
  }
  return new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: fragmentShader, uniforms: shared, side: THREE.BackSide, depthWrite: false });
}
