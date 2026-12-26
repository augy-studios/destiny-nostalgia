// Explore: two pictures of The Chambers that the game's own scene doesn't have,
// painted once by the graphics card: old white stone whose coat has flaked off,
// and rock broken into blocks with flat faces. Both repeat without a seam.
//
// They are data and not colours, like the scene's own: red is how pale a spot
// is, green its height, blue how much it shines, alpha where things grow.
const VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const TOOLS = `
  precision highp float;
  varying vec2 vUv;
  uint stir(uint x) {
    x ^= x >> 16;
    x *= 0x7feb352du;
    x ^= x >> 15;
    x *= 0x846ca68bu;
    x ^= x >> 16;
    return x;
  }
  float chance(vec3 spot) {
    uvec3 whole = uvec3(ivec3(floor(spot)) + 9000);
    return float(stir(whole.x + stir(whole.y + stir(whole.z)))) / 4294967295.0;
  }
  // Soft noise that repeats after 'count' squares, which may differ along both sides.
  float noise(vec2 uv, vec2 count, float seed) {
    vec2 spot = uv * count;
    vec2 whole = floor(spot);
    vec2 part = spot - whole;
    part = part * part * (3.0 - 2.0 * part);
    float a = chance(vec3(mod(whole, count), seed));
    float b = chance(vec3(mod(whole + vec2(1.0, 0.0), count), seed));
    float c = chance(vec3(mod(whole + vec2(0.0, 1.0), count), seed));
    float d = chance(vec3(mod(whole + 1.0, count), seed));
    return mix(mix(a, b, part.x), mix(c, d, part.x), part.y);
  }
  float layers(vec2 uv, float count, float seed) {
    float sum = 0.0;
    float share = 0.5;
    for (int index = 0; index < 5; index++) {
      sum += noise(uv, vec2(count), seed + float(index) * 7.0) * share;
      share *= 0.5;
      count *= 2.0;
    }
    return sum / 0.97;
  }
  // Broken blocks pressed together, every one with flat slanted faces: how high
  // a place lies (about 0 to 1), and the number of its block.
  vec2 blocks(vec2 uv, float count, float seed) {
    vec2 spot = uv * count;
    vec2 whole = floor(spot);
    vec2 best = vec2(-9.0, 0.0);
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 cell = whole + vec2(float(x), float(y));
        vec2 wrapped = mod(cell, count);
        vec2 way = spot - cell - vec2(chance(vec3(wrapped, seed)), chance(vec3(wrapped, seed + 1.0)));
        float number = chance(vec3(wrapped, seed + 2.0));
        float slant = chance(vec3(wrapped, seed + 3.0));
        float fall = 0.0;
        for (int side = 0; side < 5; side++) {
          float angle = number * 6.283 + (float(side) + slant * 0.6) * 1.2566;
          fall = max(fall, dot(way, vec2(cos(angle), sin(angle))) * (0.6 + 0.6 * fract(number * 17.0 + float(side) * 0.37)));
        }
        // Its top is flat, and leans a little.
        float height = min(0.95 + slant * 0.25 - fall, 0.7 + slant * 0.2) + dot(way, vec2(cos(slant * 40.0), sin(slant * 40.0))) * 0.24;
        if (height > best.x) {
          best = vec2(height, number);
        }
      }
    }
    return best;
  }
`;

const PAINTINGS = {
  // A pale coat over dark works: it has come off in ragged fields, and what is
  // left has hairline cracks, scratches in short bundles and grey clouds.
  wall: `
    void main() {
      float cloud = layers(vUv, 3.0, 10.0);
      float broad = layers(vUv, 6.0, 14.0);
      float fine = layers(vUv, 48.0, 30.0);
      float ragged = layers(vUv, 20.0, 80.0);
      // Paint comes off in a few large fields, not all over.
      float field = smoothstep(0.5, 0.66, layers(vUv, 2.0, 21.0));
      float where = broad * 0.42 + ragged * 0.44 + layers(vUv, 56.0, 84.0) * 0.26 + field * 0.12;
      float flake = smoothstep(0.71, 0.745, where);
      float rim = smoothstep(0.67, 0.71, where) - flake;
      float hatchA = noise(vec2(vUv.x + vUv.y, vUv.y - vUv.x), vec2(18.0, 150.0), 52.0);
      float hatchB = noise(vec2(vUv.x + vUv.y, vUv.y - vUv.x), vec2(150.0, 18.0), 54.0);
      float hatch = smoothstep(0.55, 0.8, mix(hatchA, hatchB, step(0.5, noise(vUv, vec2(13.0), 50.0))));
      float scratch = hatch * smoothstep(0.52, 0.66, layers(vUv, 8.0, 44.0));
      float ridge = abs(layers(vUv, 5.0, 70.0) - 0.5);
      float crack = smoothstep(0.007, 0.001, ridge) * smoothstep(0.55, 0.7, noise(vUv, vec2(7.0), 77.0));
      float pale = 0.75 + (cloud - 0.5) * 0.5 + (fine - 0.5) * 0.24 + (ragged - 0.5) * 0.16 - scratch * 0.16 + rim * 0.06;
      pale = mix(pale, 0.42 + fine * 0.22 + hatch * 0.16, flake * 0.8);
      pale *= 1.0 - crack * 0.4;
      float height = 0.62 + fine * 0.05 + (cloud - 0.5) * 0.1 - scratch * 0.03 - crack * 0.12 - flake * (0.13 - hatch * 0.05);
      gl_FragColor = vec4(pale, height, (1.0 - flake) * (0.2 + (1.0 - cloud) * 0.6), layers(vUv, 7.0, 95.0));
    }
  `,
  // Large broken blocks with flat faces, smaller ones among them, and grit. The
  // light from above is painted in: a face that looks up is paler and one that
  // looks down darker, so that even phones, which leave the relief out, show
  // knobbly rock and not a flat colour. Up in the picture is up in the cave.
  boulder: `
    // How high a place lies without its grit, and how pale its blocks are.
    vec2 lumps(vec2 uv) {
      vec2 bend = vec2(layers(uv, 6.0, 1.0), layers(uv, 6.0, 2.0)) - 0.5;
      vec2 big = blocks(uv + bend * 0.02, 4.0, 3.0);
      vec2 middle = blocks(uv + bend * 0.015, 9.0, 8.0);
      vec2 small = blocks(uv + bend * 0.01, 23.0, 18.0);
      float isBroken = smoothstep(0.38, 0.62, layers(uv, 5.0, 33.0));
      float height = big.x * 0.3 + middle.x * mix(0.12, 0.2, isBroken) + small.x * mix(0.015, 0.045, isBroken);
      return vec2(height, (big.y - 0.5) * 0.12 + (middle.y - 0.5) * 0.12 + (small.y - 0.5) * 0.05);
    }
    void main() {
      vec2 here = lumps(vUv);
      float above = lumps(vUv + vec2(0.0, 0.006)).x;
      float beside = lumps(vUv + vec2(0.006, 0.0)).x;
      float rough = layers(vUv, 14.0, 20.0);
      float fine = layers(vUv, 64.0, 26.0);
      float height = here.x + rough * 0.06 + fine * 0.09 + 0.08;
      float fromAbove = clamp((here.x - above) * 22.0, -0.15, 0.18) + clamp((here.x - beside) * 10.0, -0.06, 0.06);
      float crease = smoothstep(0.34, 0.16, here.x);
      float pale = 0.5 + here.y + fromAbove + (rough - 0.5) * 0.14 + (fine - 0.5) * 0.26;
      pale = clamp(pale, 0.24, 1.0) * (1.0 - crease * 0.5);
      gl_FragColor = vec4(pale, height, clamp(rough * 1.2 - 0.2, 0.0, 1.0) * (1.0 - crease), layers(vUv, 8.0, 95.0));
    }
  `,
};
const SIZES = { high: 1024, medium: 1024, low: 512 };
// What Three.js calls LinearMipmapLinearFilter, which the site's small build leaves out.
const SMOOTH_MIPMAPS = 1008;

// Paints both. Returns { wall, boulder, dispose() }: the first two are textures.
export function paintSurfaces({ THREE, renderer, quality }) {
  const triangle = new THREE.BufferGeometry();
  triangle.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  triangle.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const scene = new THREE.Scene();
  const mesh = new THREE.Mesh(triangle);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const targets = {};
  for (const [name, painting] of Object.entries(PAINTINGS)) {
    const target = new THREE.WebGLRenderTarget(SIZES[quality], SIZES[quality], {
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      minFilter: SMOOTH_MIPMAPS,
      generateMipmaps: true,
      anisotropy: 4,
      depthBuffer: false,
    });
    mesh.material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: TOOLS + painting, depthTest: false, depthWrite: false });
    renderer.setRenderTarget(target);
    renderer.render(scene, new THREE.PerspectiveCamera());
    mesh.material.dispose();
    targets[name] = target;
  }
  renderer.setRenderTarget(null);
  triangle.dispose();
  return {
    wall: targets.wall.texture,
    boulder: targets.boulder.texture,
    dispose() {
      targets.wall.dispose();
      targets.boulder.dispose();
    },
  };
}
