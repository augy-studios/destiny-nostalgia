// The surfaces of Iatros's cave, painted once by the graphics card itself: lumpy rock, big pale
// slabs, the machines' panels, the platforms' circuits, the plates' nested rings, and smoke.
//
// They are data and not colours: red is how pale a spot is, green its height (for the light), blue
// how much it shines, and alpha where things like to grow. All but the plate repeat without a seam.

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
  // Soft noise that repeats after 'count' squares.
  float noise(vec2 uv, float count, float seed) {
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
      sum += noise(uv, count, seed + float(index) * 7.0) * share;
      share *= 0.5;
      count *= 2.0;
    }
    return sum / 0.97;
  }
  // The nearest and second nearest of points strewn about, and the number of the nearest.
  vec3 cells(vec2 uv, float count, float seed) {
    vec2 spot = uv * count;
    vec2 whole = floor(spot);
    vec3 best = vec3(9.0, 9.0, 0.0);
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 cell = whole + vec2(float(x), float(y));
        vec2 wrapped = mod(cell, count);
        vec2 point = cell + vec2(chance(vec3(wrapped, seed)), chance(vec3(wrapped, seed + 1.0)));
        float gap = length(point - spot);
        if (gap < best.x) {
          best = vec3(gap, best.x, chance(vec3(wrapped, seed + 2.0)));
        } else if (gap < best.y) {
          best.y = gap;
        }
      }
    }
    return best;
  }
  // Cuts the square into rectangles again and again. Gives the way to the nearest edge, the
  // number of the piece, and its size.
  vec4 pieces(vec2 uv, float seed, int least, int most, float stop) {
    vec2 low = vec2(0.0);
    vec2 high = vec2(1.0);
    float number = seed;
    for (int index = 0; index < most; index++) {
      number = chance(vec3(number * 977.0, float(index), seed)) * 991.0;
      if (index >= least && chance(vec3(number, 3.0, seed)) < stop) {
        break;
      }
      vec2 size = high - low;
      float cut = 0.28 + 0.44 * chance(vec3(number, 5.0, seed));
      if (size.x * (0.6 + 0.8 * chance(vec3(number, 6.0, seed))) > size.y) {
        float at = low.x + size.x * cut;
        if (uv.x < at) {
          high.x = at;
        } else {
          low.x = at;
          number += 0.37;
        }
      } else {
        float at = low.y + size.y * cut;
        if (uv.y < at) {
          high.y = at;
        } else {
          low.y = at;
          number += 0.61;
        }
      }
    }
    vec2 near = min(uv - low, high - uv);
    vec2 size = high - low;
    return vec4(min(near.x, near.y), chance(vec3(number * 31.0, 1.0, seed)), size.x, size.y);
  }
`;

const PAINTINGS = {
  // Boulders on boulders, weathered soft, with pits in them and grit in the hollows.
  rock: `
    void main() {
      vec2 bend = vec2(layers(vUv, 5.0, 1.0), layers(vUv, 5.0, 2.0)) - 0.5;
      vec2 uv = vUv + bend * 0.2;
      vec3 big = cells(uv, 4.0, 3.0);
      vec3 middle = cells(uv + bend * 0.1, 11.0, 8.0);
      vec3 small = cells(uv, 27.0, 14.0);
      float rough = layers(uv, 16.0, 20.0);
      float fine = layers(uv, 60.0, 26.0);
      float height = sqrt(max(0.0, 1.0 - big.x * big.x)) * 0.4 + big.z * 0.12;
      height += sqrt(max(0.0, 1.0 - middle.x * middle.x)) * 0.2 * (0.3 + middle.z);
      height += sqrt(max(0.0, 1.0 - small.x * small.x)) * 0.07 * small.z;
      height += rough * 0.2 + fine * 0.05;
      // Creases close up here and there, so that nowhere looks like a net.
      float open = smoothstep(0.35, 0.65, noise(vUv, 9.0, 33.0));
      float crease = mix(1.0, smoothstep(0.0, 0.2, middle.y - middle.x + rough * 0.1), open * 0.5);
      crease *= mix(1.0, smoothstep(0.0, 0.12, big.y - big.x), 0.4);
      height *= 0.7 + crease * 0.3;
      float pit = smoothstep(0.3, 0.08, cells(uv, 21.0, 40.0).x) * smoothstep(0.5, 0.7, noise(uv, 7.0, 44.0));
      height -= pit * 0.16;
      float pale = 0.12 + rough * 0.6 + (fine - 0.5) * 0.45 + small.z * 0.08 + big.z * 0.12;
      pale = pale * (0.55 + crease * 0.45) - pit * 0.16;
      gl_FragColor = vec4(pale, height * 0.8, rough * rough * 0.6, layers(vUv, 6.0, 60.0));
    }
  `,
  // Earth: clumps of moss, short blades of grass, grit and small stones.
  earth: `
    void main() {
      vec2 uv = vUv + (vec2(noise(vUv, 12.0, 1.0), noise(vUv, 12.0, 2.0)) - 0.5) * 0.06;
      float clump = layers(uv, 9.0, 4.0);
      vec3 tuft = cells(uv, 34.0, 8.0);
      float bladeA = noise(vec2(vUv.x * 5.0 + vUv.y, vUv.y), 32.0, 12.0);
      float bladeB = noise(vec2(vUv.x, vUv.y * 5.0 - vUv.x), 32.0, 15.0);
      float blade = mix(bladeA, bladeB, step(0.5, noise(vUv, 24.0, 18.0)));
      float grit = noise(vUv, 220.0, 20.0);
      vec3 stone = cells(vUv, 46.0, 24.0);
      float isStone = smoothstep(0.24, 0.16, stone.x) * step(0.8, stone.z);
      float height = clump * 0.4 + (1.0 - tuft.x) * 0.18 + blade * 0.22 + grit * 0.1 + isStone * 0.3;
      float pale = 0.1 + clump * 0.42 + blade * 0.24 + (grit - 0.5) * 0.3 + isStone * 0.4;
      gl_FragColor = vec4(pale, height, 0.1 + isStone * 0.5, (clump * 0.7 + blade * 0.35 + (1.0 - tuft.x) * 0.2) * (1.0 - isStone));
    }
  `,
  // Wind-blown sand: soft light and dark, a fine grain and nothing that repeats to the eye.
  sand: `
    void main() {
      vec2 uv = vUv + (vec2(noise(vUv, 4.0, 1.0), noise(vUv, 4.0, 2.0)) - 0.5) * 0.12;
      float drift = layers(uv, 3.0, 5.0);
      float fine = noise(vUv, 400.0, 9.0) * 0.6 + noise(vUv, 170.0, 12.0) * 0.4;
      float crust = smoothstep(0.55, 0.8, layers(vUv, 11.0, 15.0));
      gl_FragColor = vec4(0.72 + (drift - 0.5) * 0.4 + (fine - 0.5) * 0.12 - crust * 0.1, 0.55 + (drift - 0.5) * 0.5 + (fine - 0.5) * 0.05 - crust * 0.06, 0.2, 0.0);
    }
  `,
  // Big pale slabs: dark joints, hatched scratches, cracks, and patches chipped down to black grit.
  slab: `
    void main() {
      vec2 bend = (vec2(noise(vUv, 9.0, 1.0), noise(vUv, 9.0, 2.0)) - 0.5) * 0.006;
      vec4 piece = pieces(vUv, 5.0, 2, 5, 0.35);
      vec4 bent = pieces(fract(vUv + bend), 5.0, 2, 5, 0.35);
      float edge = min(piece.x, bent.x + 0.003);
      float cloud = layers(vUv, 5.0, 10.0);
      float fine = layers(vUv, 40.0, 30.0);
      float scratch = noise(vUv * mat2(1.0, 1.0, -1.0, 1.0) * vec2(1.0, 1.0), 16.0, 50.0);
      float hatchA = noise(vec2(vUv.x + vUv.y, (vUv.y - vUv.x) * 14.0), 16.0, 52.0);
      float hatchB = noise(vec2((vUv.x * 2.0 + vUv.y) * 12.0, vUv.y * 2.0 - vUv.x), 16.0, 54.0);
      float hatch = smoothstep(0.62, 0.8, mix(hatchA, hatchB, step(0.5, scratch))) * smoothstep(0.4, 0.7, cloud);
      float ridge = abs(layers(vUv, 6.0, 70.0) - 0.5);
      float crack = smoothstep(0.012, 0.002, ridge) * step(0.5, noise(vUv, 5.0, 77.0));
      // Chips start at the edges and spread where the noise lets them.
      float chip = smoothstep(0.035, 0.0, edge) * 0.24 + layers(vUv, 14.0, 80.0) * 0.8 + cloud * 0.2;
      chip = smoothstep(0.725, 0.79, chip) * 0.85;
      float joint = smoothstep(0.005, 0.0018, edge);
      float pale = 0.5 + (cloud - 0.5) * 0.55 + (fine - 0.5) * 0.35 + (piece.y - 0.5) * 0.24 - hatch * 0.18;
      pale = mix(pale, fine * 0.24, chip);
      pale *= 1.0 - joint * 0.85;
      pale *= 1.0 - crack * 0.6;
      float height = 0.6 + (piece.y - 0.5) * 0.08 + fine * 0.05 - hatch * 0.03;
      height -= joint * 0.3 + crack * 0.16 + chip * (0.16 + (0.5 - noise(vUv, 90.0, 90.0)) * 0.16);
      gl_FragColor = vec4(pale, height, (1.0 - chip) * (0.25 + (1.0 - cloud) * 0.6), layers(vUv, 7.0, 95.0) + joint * 0.3);
    }
  `,
  // Vex machinery: panels in panels, stepped grooves that run round in squares, slits and dirt.
  panel: `
    void main() {
      vec4 piece = pieces(vUv, 11.0, 3, 8, 0.24);
      float least = min(piece.z, piece.w);
      float inside = piece.x;
      float raised = piece.y;
      float groove = smoothstep(0.0045, 0.0015, inside);
      float kind = fract(piece.y * 7.31);
      float cut = 0.0;
      if (kind < 0.42) {
        // Squares in squares, broken open here and there.
        float way = inside / 0.0125;
        float line = smoothstep(0.2, 0.32, abs(fract(way) - 0.5));
        float gap = step(0.36, chance(vec3(floor(vUv * 46.0), floor(way) + piece.y * 50.0)));
        cut = (1.0 - line) * gap * step(1.0, way) * step(inside, least * 0.44);
      } else if (kind < 0.62) {
        // Slits.
        float along = vUv.y;
        if (piece.z > piece.w) {
          along = vUv.x;
        }
        cut = step(0.5, fract(along * 64.0)) * step(0.012, inside);
      } else if (kind < 0.72) {
        cut = smoothstep(0.02, 0.024, inside) * 1.4;
      }
      float dirt = layers(vUv, 9.0, 20.0);
      float fine = layers(vUv, 60.0, 24.0);
      float streak = noise(vec2(vUv.x * 1.0, vUv.y * 0.12), 48.0, 26.0);
      float height = 0.45 + raised * 0.4 - groove * 0.35 - cut * 0.22 + fine * 0.04;
      float pale = 0.3 + raised * 0.22 + (dirt - 0.5) * 0.55 + (fine - 0.5) * 0.22 + (streak - 0.5) * 0.12;
      pale += smoothstep(0.012, 0.004, inside) * (1.0 - groove) * 0.24 * dirt;
      pale *= (1.0 - groove * 0.8) * (1.0 - min(cut, 1.0) * 0.62);
      gl_FragColor = vec4(pale, height, 0.3 + raised * 0.4 + (1.0 - dirt) * 0.3, dirt);
    }
  `,
  // The platforms: dull metal under long uneven runs of silver, that turn corners and break off.
  circuit: `
    // Lines that follow the edges of a piece, a little inside it, for so many rounds.
    float runsIn(vec4 piece, float wide, float gap, float runs) {
      float way = piece.x / gap;
      float whole = floor(way);
      float line = smoothstep(wide, wide * 0.55, abs(fract(way) - 0.5) * gap);
      return line * step(whole, runs - 0.5) * step(0.5, whole + 0.6);
    }
    void main() {
      vec4 large = pieces(vUv, 37.0, 2, 5, 0.3);
      vec4 middle = pieces(vUv, 23.0, 4, 8, 0.2);
      vec4 small = pieces(vUv, 61.0, 7, 11, 0.12);
      float fine = layers(vUv, 60.0, 3.0);
      float dirt = layers(vUv, 6.0, 6.0);
      float line = runsIn(large, 0.0034, 0.0165, floor(1.0 + large.y * 3.6)) * step(0.36, noise(vUv, 9.0, 9.0));
      line = max(line, runsIn(middle, 0.0022, 0.0105, floor(middle.y * 3.2)) * step(0.46, noise(vUv, 14.0, 12.0)) * 0.85);
      // Bright little fields, as if chips were set in it.
      float chip = step(0.8, small.y) * smoothstep(0.0025, 0.0045, small.x) * step(0.5, noise(vUv, 7.0, 40.0));
      float groove = max(smoothstep(0.0036, 0.0014, middle.x), smoothstep(0.0024, 0.001, small.x) * 0.6);
      float dent = step(small.y, 0.12) * smoothstep(0.002, 0.004, small.x);
      float pale = 0.44 + (middle.y - 0.5) * 0.2 + (small.y - 0.5) * 0.14 + (fine - 0.5) * 0.24 + (dirt - 0.5) * 0.3;
      pale *= (1.0 - groove * 0.7) * (1.0 - dent * 0.6);
      pale = mix(pale, 0.7 + fine * 0.4, max(clamp(line, 0.0, 1.0), chip * 0.55));
      gl_FragColor = vec4(pale, 0.42 + middle.y * 0.3 + line * 0.18 - groove * 0.3 - dent * 0.2, 0.3 + max(line, chip * 0.6) * 0.7, dirt);
    }
  `,
  // A plate from above: thin nested rings, inlaid arcs and cut-out crescents. Alpha is its glow.
  plate: `
    void main() {
      vec2 spot = vUv * 2.0 - 1.0;
      float far = length(spot);
      float angle = atan(spot.y, spot.x) / 6.2831853 + 0.5;
      float grain = layers(vUv, 60.0, 3.0);
      float dirt = layers(vUv, 7.0, 9.0);
      float way = pow(far, 0.85) * 19.0;
      float ring = floor(way);
      float part = fract(way);
      float seed = chance(vec3(ring, 2.0, 7.0));
      float count = floor(2.0 + seed * 6.0);
      float turn = angle * count + seed * 5.0;
      float piece = chance(vec3(mod(floor(turn), count), ring, 4.0));
      float groove = smoothstep(0.09, 0.03, min(part, 1.0 - part));
      float end = min(fract(turn), 1.0 - fract(turn)) / count * 6.2831853 * far;
      groove = max(groove, smoothstep(0.009, 0.003, end) * step(0.4, seed));
      float inlay = step(0.84, piece) * smoothstep(0.24, 0.3, part) * smoothstep(0.76, 0.7, part);
      // Two crescents on each side, cut clean through.
      vec2 folded = abs(spot);
      float crescent = smoothstep(0.0, 0.012, 0.075 - abs(length(folded - vec2(0.08, 0.08)) - 0.62)) * smoothstep(0.34, 0.37, folded.x - 0.02) * smoothstep(0.3, 0.33, folded.y) * step(folded.y, 0.62);
      float pale = 0.56 + (seed - 0.5) * 0.16 + (piece - 0.5) * 0.1 + (grain - 0.5) * 0.3 + (dirt - 0.5) * 0.36 + inlay * 0.16;
      pale *= (1.0 - groove * 0.5) * (1.0 - crescent * 0.7);
      float height = 0.5 + seed * 0.2 + piece * 0.08 - groove * 0.3 - crescent * 0.4 + grain * 0.06;
      float glow = inlay * step(0.8, seed) * 0.06 + smoothstep(0.075, 0.02, far) * 2.0 + smoothstep(0.24, 0.0, far) * 0.16;
      gl_FragColor = vec4(pale, height, 0.35 + inlay * 0.5 + (1.0 - dirt) * 0.3, glow * 0.5);
    }
  `,
  // Clouds, blotches, streaks and grain.
  smoke: `
    void main() {
      vec2 uv = vUv + (vec2(noise(vUv, 6.0, 1.0), noise(vUv, 6.0, 2.0)) - 0.5) * 0.12;
      float streak = layers(vec2(vUv.x, vUv.y * 0.25), 16.0, 30.0);
      gl_FragColor = vec4(layers(uv, 4.0, 3.0), layers(uv, 11.0, 12.0), streak, layers(vUv, 48.0, 50.0));
    }
  `,
};

const SIZES = { high: 1024, medium: 1024, low: 512 };
// What Three.js calls LinearMipmapLinearFilter, which the site's small build leaves out.
const SMOOTH_MIPMAPS = 1008;

// Paints them all. Returns { get(name), dispose() }.
export function createPictures(THREE, renderer, quality) {
  const triangle = new THREE.BufferGeometry();
  triangle.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  triangle.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const mesh = new THREE.Mesh(triangle);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const size = SIZES[quality];
  const targets = new Map();
  for (const [name, painting] of Object.entries(PAINTINGS)) {
    const target = new THREE.WebGLRenderTarget(size, size, {
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      minFilter: SMOOTH_MIPMAPS,
      generateMipmaps: true,
      anisotropy: 4,
      depthBuffer: false,
    });
    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: TOOLS + painting, depthTest: false, depthWrite: false });
    mesh.material = material;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    material.dispose();
    targets.set(name, target);
  }
  renderer.setRenderTarget(null);
  triangle.dispose();
  return {
    get(name) {
      return targets.get(name).texture;
    },
    dispose() {
      for (const target of targets.values()) {
        target.dispose();
      }
    },
  };
}
