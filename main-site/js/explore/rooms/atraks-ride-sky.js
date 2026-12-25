// Explore: the sky outside a pod between Clarity Control and the Morning Star: the
// pale day over the snow, a moment of white glare, then black space with Europa
// sinking away under a rim of blue, as in a recording of the real ride.
const VERTEX = `
  varying vec3 vWay;
  void main() {
    vWay = position;
    vec4 place = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    gl_Position = place.xyww;
  }
`;
const FRAGMENT = `
  uniform sampler2D uGrain;
  uniform float uBrightness;
  uniform vec3 uSky;
  uniform float uHaze;
  varying vec3 vWay;
  float chance(vec2 cell) {
    vec3 mixed = fract(vec3(cell.xyx) * 0.1031);
    mixed += dot(mixed, mixed.yzx + 33.33);
    return fract((mixed.x + mixed.y) * mixed.z);
  }
  void main() {
    vec3 way = normalize(vWay);
    float height = asin(clamp(way.y, -1.0, 1.0));
    float turn = atan(way.x, abs(way.z) + 0.0001);
    float over = height - uSky.x;
    float day = uSky.y;
    float glare = uSky.z;
    // A few stars, and bits of ice that tear past.
    vec2 cell = vec2(turn, height) * vec2(70.0, 60.0);
    vec2 inside = fract(cell) - 0.5;
    float star = step(0.972, chance(floor(cell))) * (1.0 - smoothstep(0.03, 0.14, length(inside * vec2(1.0, 0.45))));
    vec3 colour = vec3(0.0016, 0.0017, 0.0026) + vec3(0.34, 0.36, 0.4) * star * chance(floor(cell) + 7.0) * (1.0 - day);
    // The haze over the horizon.
    float haze = exp(-max(over, 0.0) / uHaze);
    colour += (vec3(0.11, 0.13, 0.5) * haze + vec3(0.42, 0.46, 0.95) * haze * haze * haze) * (1.0 - day * 0.4);
    // The snow, too bright to see much on it.
    float drift = texture2D(uGrain, vec2(turn * 0.45, over * 1.6)).g;
    float streak = texture2D(uGrain, vec2(turn * 2.2, over * 0.5 + 0.3)).g;
    vec3 snow = mix(vec3(0.52, 0.62, 1.25), vec3(0.88, 0.96, 1.36), smoothstep(0.0, -0.16, over)) * (0.82 + 0.26 * drift + 0.12 * streak);
    colour = mix(colour, snow, 1.0 - smoothstep(-0.012 - 0.5 * day, 0.004 + 0.2 * day, over));
    // The day over the snow, seen from down there.
    float bank = texture2D(uGrain, vec2(turn * 0.12, height * 0.2)).g;
    vec3 pale = mix(vec3(0.22, 0.31, 0.56), vec3(0.42, 0.48, 0.66), smoothstep(0.1, 0.7, height * 0.7 + bank * 0.5));
    colour = mix(colour, max(pale, colour), day);
    colour = mix(colour, vec3(0.92, 0.93, 1.02), glare * 0.92);
    gl_FragColor = vec4(max(colour, 0.0) * uBrightness, 1.0);
  }
`;
const VEIL_VERTEX = `
  void main() {
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
  }
`;
const VEIL_FRAGMENT = `
  uniform float uDark;
  void main() {
    gl_FragColor = vec4(0.0, 0.0, 0.0, uDark);
  }
`;

// Makes the sky, and the darkness that lies round the pod now and then:
// { sky, veil, setSky(what skyAt() gives), setDark(share), dispose() }. `shared` has
// the uniforms of the whole room.
export function rideSky(THREE, shared) {
  const numbers = { value: new THREE.Vector3(0, 1, 0) };
  const width = { value: 0.3 };
  const darkness = { value: 0 };
  const sky = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...shared, uSky: numbers, uHaze: width }, side: THREE.BackSide, depthWrite: false });
  const veil = new THREE.ShaderMaterial({ vertexShader: VEIL_VERTEX, fragmentShader: VEIL_FRAGMENT, uniforms: { uDark: darkness }, side: THREE.BackSide, depthWrite: false, transparent: true });
  return {
    sky,
    veil,
    setSky({ horizon, day, glare, haze }) {
      numbers.value.set(horizon, day, glare);
      width.value = haze;
    },
    setDark(share) {
      darkness.value = share;
    },
    dispose() {
      sky.dispose();
      veil.dispose();
    },
  };
}
