// Explore: the pictures round the Morning Star, painted once by the graphics card
// while the place loads: Europa with its red cracks, Jupiter, the dust between the
// stars and the wear on the metal. After that they are only read.
import { EUROPA, JUPITER, SUN_WAY, unit } from "./spacewalk-plan.js";
import { EUROPA_REACH, JUPITER_REACH, real, sidesOf } from "./spacewalk-shades.js";

const SIZES = {
  high: { europa: 2560, jupiter: 768, dust: [1536, 768], wear: 1024 },
  medium: { europa: 1792, jupiter: 512, dust: [1024, 512], wear: 1024 },
  low: { europa: 1024, jupiter: 384, dust: [768, 384], wear: 512 },
};
// Three.js's number for "blend between the smaller copies". The trimmed build
// doesn't have its name.
const SMOOTH_COPIES = 1008;

const VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const NOISE = `
  uint mixUp(uvec3 key) {
    key = key * 1664525u + 1013904223u;
    key.x += key.y * key.z;
    key.y += key.z * key.x;
    key.z += key.x * key.y;
    key ^= key >> 16u;
    key.x += key.y * key.z;
    key.y += key.z * key.x;
    key.z += key.x * key.y;
    return key.x ^ key.z;
  }
  float chance(vec3 cell) {
    return float(mixUp(uvec3(ivec3(cell) + 100000)) & 65535u) / 65535.0;
  }
  // Smooth hills in space, between 0 and 1.
  float hills(vec3 place) {
    vec3 cell = floor(place);
    vec3 inside = place - cell;
    inside = inside * inside * inside * (inside * (inside * 6.0 - 15.0) + 10.0);
    float sum = 0.0;
    for (int index = 0; index < 8; index++) {
      vec3 corner = vec3(float(index & 1), float((index >> 1) & 1), float((index >> 2) & 1));
      vec3 share = mix(1.0 - inside, inside, corner);
      sum += chance(cell + corner) * share.x * share.y * share.z;
    }
    return sum;
  }
  float cloud(vec3 place, int layers) {
    float sum = 0.0;
    float share = 0.5;
    for (int layer = 0; layer < layers; layer++) {
      sum += hills(place) * share;
      place = place.yzx * 2.03 + 17.3;
      share *= 0.5;
    }
    return sum;
  }
`;

// A world seen from where the station is. `reach` and `angle` are how far the
// picture and the world reach; gives where on the ball a pixel is, or none.
function worldStart({ way, angle }, reach, sun) {
  const { middle, across, up } = sidesOf(way);
  const words = [across, up, middle].map((side) => {
    return `vec3(${side.map(real).join(", ")})`;
  });
  return `
    const mat3 SIDES = mat3(${words.join(", ")});
    const vec3 SUN = vec3(${unit(sun).map(real).join(", ")});
    const float FAR = ${real(1 / Math.sin(angle))};
    // The way through a pixel, with z to the middle of the world.
    vec3 wayAt(vec2 place) {
      place *= ${real(reach)};
      float size = dot(place, place);
      return vec3(2.0 * place, 1.0 - size) / (1.0 + size);
    }
    // How near a way comes to the middle of the ball, in its radii.
    float nearest(vec3 way) {
      return FAR * sqrt(max(1.0 - way.z * way.z, 0.0));
    }
    vec3 ballAt(vec3 way) {
      float along = way.z * FAR;
      float inside = max(1.0 - FAR * FAR * (1.0 - way.z * way.z), 0.0);
      return way * (along - sqrt(inside)) - vec3(0.0, 0.0, FAR);
    }
  `;
}

// It shines on the side of the ball that is turned to Jupiter.
const EUROPA_SUN = [0.8, 0.36, -0.36];

const EUROPA_FRAGMENT = `
  varying vec2 vUv;
  ${NOISE}
  ${worldStart(EUROPA, EUROPA_REACH, EUROPA_SUN)}
  // Long cracks: each is a cut through the ball, bent a little and not everywhere
  // there. x is the crack itself, y the stained ice beside it.
  vec2 longCracks(vec3 place, vec3 bend) {
    vec2 sum = vec2(0.0);
    for (int index = 0; index < 170; index++) {
      float key = float(index);
      vec3 across = normalize(vec3(chance(vec3(key, 1.0, 3.0)), chance(vec3(key, 2.0, 3.0)), chance(vec3(key, 3.0, 3.0))) - 0.5);
      float shift = (chance(vec3(key, 4.0, 3.0)) - 0.5) * 1.5;
      float strong = 0.25 + 0.75 * chance(vec3(key, 5.0, 3.0));
      float aside = abs(dot(place + bend * (0.05 + 0.13 * chance(vec3(key, 6.0, 3.0))), across) - shift);
      if (aside > 0.022) {
        continue;
      }
      float there = smoothstep(0.42, 0.7, hills(place * 2.3 + key * 7.1));
      sum.x = max(sum.x, smoothstep(0.0011 * strong * strong + 0.0009, 0.0003, aside) * there * (0.4 + 0.6 * strong));
      sum.y = max(sum.y, exp(-aside * (900.0 - strong * 480.0)) * there * strong);
    }
    return sum;
  }
  // Cracks that branch like roots, from the ridges between soft hills.
  float roots(vec3 place, float size, float width) {
    vec3 bent = place + (vec3(cloud(place * size * 1.3, 4), cloud(place * size * 1.3 + 31.0, 4), cloud(place * size * 1.3 + 57.0, 4)) - 0.47) * 0.75 / size;
    float ridge = abs(hills(bent * size) * 2.0 - 1.0);
    return smoothstep(width, 0.0, ridge);
  }
  void main() {
    vec2 place = vUv * 2.0 - 1.0;
    vec3 way = wayAt(place);
    float near = nearest(way);
    vec3 light = vec3(0.0);
    float solid = 0.0;
    float pixel = fwidth(near) + 0.0001;
    if (near < 1.0) {
      vec3 ball = ballAt(way);
      vec3 ground = SIDES * ball;
      vec3 bend = vec3(cloud(ground * 3.1, 5), cloud(ground * 3.1 + 11.0, 5), cloud(ground * 3.1 + 23.0, 5)) - 0.48;
      bend += (vec3(cloud(ground * 19.0, 4), cloud(ground * 19.0 + 11.0, 4), cloud(ground * 19.0 + 23.0, 4)) - 0.47) * 0.2;
      // Ice: broad patches, long fine ridges, and pits.
      float patches = cloud(ground * 2.4 + bend * 1.6, 6);
      float ridges = 1.0 - abs(cloud(ground * 15.0 + bend * 9.0, 5) * 2.0 - 0.96);
      float dust = cloud(ground * 60.0, 4);
      vec3 colour = mix(vec3(0.34, 0.35, 0.44), vec3(0.66, 0.65, 0.72), smoothstep(0.3, 0.64, patches));
      colour *= 0.76 + 0.3 * pow(max(ridges, 0.0), 5.0) + (dust - 0.47) * 0.3;
      vec2 cracks = longCracks(ground, bend);
      float where = smoothstep(0.3, 0.56, cloud(ground * 1.9 + 40.0, 4));
      float small = max(roots(ground, 6.0, 0.007) * 0.6, roots(ground + 9.0, 12.0, 0.014) * 0.6) * (0.15 + 0.85 * where);
      float tiny = max(roots(ground + 4.0, 22.0, 0.026), roots(ground + 14.0, 41.0, 0.04) * 0.7) * 0.5 * where;
      vec3 rust = vec3(0.27, 0.1, 0.035);
      colour = mix(colour, vec3(0.44, 0.27, 0.17), clamp(cracks.y * 0.6 + where * 0.1, 0.0, 0.5));
      colour = mix(colour, rust, clamp(max(max(cracks.x, small), tiny), 0.0, 1.0) * 0.86);
      // The light falls flat, so ridges and the edges of cracks throw shade.
      float slant = dot(ground, SUN);
      float day = smoothstep(-0.12, 0.92, slant + (patches - 0.48) * 0.24);
      light = colour * (day * day * day * 0.62 + 0.0015);
      light *= mix(vec3(0.5, 0.68, 1.15), vec3(1.0, 0.985, 0.98), smoothstep(0.1, 0.75, day));
      // Blue air that gets thicker to the edge.
      float edge = pow(clamp(near, 0.0, 1.0), 7.0);
      light += vec3(0.10, 0.13, 0.42) * edge * smoothstep(-0.1, 0.8, slant) * 0.8;
      // On its night side the dust of space still shines a little.
      float mist = cloud(vec3(place * 2.2 + 5.0, 2.0), 5);
      light += vec3(0.006, 0.0085, 0.022) * (0.3 + 1.2 * mist) * (1.0 - 0.6 * day);
      solid = 1.0 - smoothstep(1.0 - pixel * 1.5, 1.0, near);
      light *= solid;
    }
    // The thin blue air past the edge.
    float past = max(near - 1.0, 0.0);
    vec3 rim = SIDES * normalize(vec3(way.xy, -0.55 * length(way.xy)));
    float lit = smoothstep(-0.1, 0.85, dot(rim, SUN));
    light += (vec3(0.16, 0.22, 0.72) * exp(-past * 55.0) + vec3(0.028, 0.045, 0.17) * exp(-past * 13.0)) * lit * (1.0 - solid) * smoothstep(0.998, 0.86, length(place));
    gl_FragColor = vec4(light, solid);
  }
`;

const JUPITER_FRAGMENT = `
  varying vec2 vUv;
  ${NOISE}
  ${worldStart(JUPITER, JUPITER_REACH, [0.84, 0.3, -0.18])}
  void main() {
    vec2 place = vUv * 2.0 - 1.0;
    vec3 way = wayAt(place);
    float near = nearest(way);
    vec3 light = vec3(0.0);
    float solid = 0.0;
    float pixel = fwidth(near) + 0.0001;
    if (near < 1.0) {
      vec3 ground = SIDES * ballAt(way);
      // Its poles lean, so the bands run a little down to the right.
      vec3 pole = normalize(vec3(-0.24, 0.94, 0.2));
      float height = dot(ground, pole);
      vec3 swirl = ground + pole * height * 5.0;
      float bend = (cloud(swirl * 5.0, 5) - 0.48) * 0.12 + (cloud(vec3(ground.xz * 9.0, height * 46.0), 4) - 0.48) * 0.05;
      float bands = hills(vec3(1.0, (height + bend * 0.5) * 9.0, 4.0)) * 0.6 + hills(vec3(5.0, (height + bend) * 24.0, 8.0)) * 0.4;
      vec3 colour = mix(vec3(0.36, 0.2, 0.09), vec3(0.94, 0.8, 0.56), smoothstep(0.3, 0.62, bands));
      colour = mix(colour, vec3(0.98, 0.92, 0.78), smoothstep(0.6, 0.76, bands + bend));
      vec2 spot = vec2(dot(ground, normalize(cross(pole, SUN))) + 0.1, height + 0.36) / vec2(0.17, 0.085);
      colour = mix(colour, vec3(0.62, 0.25, 0.12), 0.7 * smoothstep(1.1, 0.7, length(spot)));
      float day = smoothstep(-0.08, 0.62, dot(ground, SUN));
      light = colour * day * 0.95 * (0.5 + 0.5 * sqrt(max(1.0 - near * near, 0.0))) + vec3(0.0006, 0.0008, 0.0016);
      solid = 1.0 - smoothstep(1.0 - pixel * 1.5, 1.0, near);
      light *= solid;
    }
    gl_FragColor = vec4(light, solid);
  }
`;

const DUST_FRAGMENT = `
  varying vec2 vUv;
  ${NOISE}
  void main() {
    float turn = (vUv.x - 0.5) * 6.2831853;
    float tilt = (vUv.y - 0.5) * 3.1415927;
    vec3 way = vec3(sin(turn) * cos(tilt), sin(tilt), -cos(turn) * cos(tilt));
    const vec3 SUN = vec3(${unit(SUN_WAY).map(real).join(", ")});
    // The Milky Way: a band across the sky, torn by dark clouds.
    vec3 pole = normalize(vec3(0.76, -0.2, 0.42));
    float aside = dot(way, pole);
    float wisps = cloud(way * 3.4 + 3.0, 7);
    float holes = cloud(way * 6.0 + vec3(wisps * 1.6) + 21.0, 6);
    float band = exp(-aside * aside * 16.0) * smoothstep(0.3, 0.72, wisps) + exp(-aside * aside * 90.0) * 0.5;
    band *= smoothstep(0.66, 0.36, holes);
    vec3 light = mix(vec3(0.03, 0.045, 0.11), vec3(0.07, 0.055, 0.045), smoothstep(0.5, 0.7, holes + wisps * 0.2)) * band;
    // Blue haze that fills the side of the sun and thins out behind.
    float ahead = dot(way, SUN) * 0.5 + 0.5;
    float mist = cloud(way * 1.8 + 9.0, 6);
    light += vec3(0.0026, 0.007, 0.026) * ahead * ahead * ahead * (0.35 + 1.9 * mist);
    float front = 0.7 * max(-way.z * 0.8 - way.y * 0.3, 0.0);
    light += vec3(0.004, 0.0065, 0.018) * front * smoothstep(0.24, 0.66, cloud(way * 2.6 + 2.0, 6)) * 1.5;
    light += vec3(0.0009, 0.0012, 0.0028);
    gl_FragColor = vec4(light, 1.0);
  }
`;

// The wear on metal, which repeats without a seam: broad stains in red, streaks in
// green, chips of paint in blue, and fine grain in alpha.
const WEAR_FRAGMENT = `
  varying vec2 vUv;
  ${NOISE}
  float tile(vec2 place, vec2 repeat, float set) {
    place *= repeat;
    vec2 cell = floor(place);
    vec2 inside = place - cell;
    inside = inside * inside * (3.0 - 2.0 * inside);
    float low = mix(chance(vec3(mod(cell, repeat), set)), chance(vec3(mod(cell + vec2(1.0, 0.0), repeat), set)), inside.x);
    float high = mix(chance(vec3(mod(cell + vec2(0.0, 1.0), repeat), set)), chance(vec3(mod(cell + 1.0, repeat), set)), inside.x);
    return mix(low, high, inside.y);
  }
  float tiles(vec2 place, vec2 repeat, float set, int layers) {
    float sum = 0.0;
    float share = 0.5;
    for (int layer = 0; layer < layers; layer++) {
      sum += tile(place, repeat, set + float(layer)) * share;
      repeat *= 2.0;
      share *= 0.5;
    }
    return sum;
  }
  void main() {
    float stains = tiles(vUv, vec2(4.0), 1.0, 7);
    float streaks = tiles(vUv, vec2(3.0, 40.0), 11.0, 5) * 0.7 + tiles(vUv, vec2(44.0, 5.0), 21.0, 4) * 0.4;
    float chips = tiles(vUv, vec2(13.0), 31.0, 6) * 0.72 + tiles(vUv, vec2(3.0), 41.0, 3) * 0.42;
    float scratch = smoothstep(0.93, 0.99, tile(vUv + vec2(vUv.y * 2.0, 0.0), vec2(160.0, 7.0), 51.0));
    gl_FragColor = vec4(smoothstep(0.25, 0.75, stains), streaks, clamp(chips * 1.08 + scratch * 0.12, 0.0, 1.0), tiles(vUv, vec2(60.0), 61.0, 4));
  }
`;

// A moment for the page between two pieces of work.
function rest() {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

// Paints the pictures. Resolves to { europa, jupiter, dust, wear, dispose() }, all
// of them render targets.
export async function paintPictures(THREE, renderer, quality) {
  const sizes = SIZES[quality];
  const triangle = new THREE.BufferGeometry();
  triangle.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  triangle.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();

  // Paints one picture in strips, so that no single one takes long.
  async function paint(target, fragmentShader, strips) {
    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms: {}, depthTest: false, depthWrite: false });
    const mesh = new THREE.Mesh(triangle, material);
    mesh.frustumCulled = false;
    scene.add(mesh);
    const wantsCopies = target.texture.generateMipmaps;
    target.scissorTest = true;
    const hadClear = renderer.autoClear;
    for (let strip = 0; strip < strips; strip += 1) {
      const from = Math.floor((target.height * strip) / strips);
      const to = Math.floor((target.height * (strip + 1)) / strips);
      target.scissor.set(0, from, target.width, to - from);
      // The smaller copies are only made once all of it is there.
      target.texture.generateMipmaps = wantsCopies && strip === strips - 1;
      renderer.autoClear = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.autoClear = hadClear;
      await rest();
    }
    target.scissorTest = false;
    scene.remove(mesh);
    material.dispose();
  }

  const soft = { type: THREE.HalfFloatType, depthBuffer: false };
  const europa = new THREE.WebGLRenderTarget(sizes.europa, sizes.europa, soft);
  const jupiter = new THREE.WebGLRenderTarget(sizes.jupiter, sizes.jupiter, soft);
  const dust = new THREE.WebGLRenderTarget(sizes.dust[0], sizes.dust[1], { ...soft, wrapS: THREE.RepeatWrapping });
  const wear = new THREE.WebGLRenderTarget(sizes.wear, sizes.wear, { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: SMOOTH_COPIES, anisotropy: 4 });
  await paint(wear, WEAR_FRAGMENT, 2);
  await paint(dust, DUST_FRAGMENT, 3);
  await paint(jupiter, JUPITER_FRAGMENT, 2);
  await paint(europa, EUROPA_FRAGMENT, 16);
  triangle.dispose();
  return {
    europa,
    jupiter,
    dust,
    wear,
    dispose() {
      europa.dispose();
      jupiter.dispose();
      dust.dispose();
      wear.dispose();
    },
  };
}
