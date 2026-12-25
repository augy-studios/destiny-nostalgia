// Explore: the pictures of the Galaxy Pools, painted once by the graphics card
// while the place loads: the galaxy, the coloured veils over the whole sky and the
// skin of the stone. They are only read after that, so the sky costs a weak phone
// no more than a photo would.
import { CHANCE, GALAXY } from "./galaxy-pools-shades.js";

const SIZES = {
  high: { galaxy: [2560, 1280], veils: [768, 384], stone: 1024 },
  medium: { galaxy: [1792, 896], veils: [512, 256], stone: 1024 },
  low: { galaxy: [1152, 576], veils: [384, 192], stone: 512 },
};
// A big picture is painted in strips, so that no single one takes long.
const STRIPS = 8;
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
  ${CHANCE}
  // Smooth hills between 0 and 1. The third number picks another set of them.
  float hills(vec2 place, float set) {
    vec2 cell = floor(place);
    vec2 inside = place - cell;
    inside = inside * inside * inside * (inside * (inside * 6.0 - 15.0) + 10.0);
    float low = mix(chance(vec3(cell, set)), chance(vec3(cell + vec2(1.0, 0.0), set)), inside.x);
    float high = mix(chance(vec3(cell + vec2(0.0, 1.0), set)), chance(vec3(cell + 1.0, set)), inside.x);
    return mix(low, high, inside.y);
  }
  // Hills on hills, each half as high and twice as many.
  float cloud(vec2 place, float set, int layers) {
    float sum = 0.0;
    float share = 0.5;
    for (int layer = 0; layer < layers; layer++) {
      sum += hills(place, set + float(layer)) * share;
      place = mat2(1.62, 1.18, -1.18, 1.62) * place + 7.3;
      share *= 0.5;
    }
    return sum;
  }
  // The same, folded into sharp threads: near 1 along them.
  float threads(vec2 place, float set, int layers) {
    float sum = 0.0;
    float share = 0.5;
    for (int layer = 0; layer < layers; layer++) {
      float ridge = 1.0 - abs(hills(place, set + float(layer)) * 2.0 - 1.0);
      sum += ridge * ridge * share;
      place = mat2(1.62, 1.18, -1.18, 1.62) * place + 3.1;
      share *= 0.52;
    }
    return sum;
  }
`;

// The galaxy, after the real one: a white core, a lavender disc full of fine
// curled dust, a pink side, a blue rim and bright cyan knots where stars are born.
const GALAXY_FRAGMENT = `
  uniform vec2 uSize;
  varying vec2 vUv;
  ${NOISE}
  // Lone stars in the disc, blue ones and red ones.
  vec3 grains(vec2 pixel, float set, float wide, float share) {
    vec2 cell = floor(pixel / wide);
    float pick = chance(vec3(cell, set));
    if (pick > share) {
      return vec3(0.0);
    }
    vec2 middle = (cell + 0.3 + 0.4 * vec2(chance(vec3(cell, set + 1.0)), chance(vec3(cell, set + 2.0)))) * wide;
    float far = length(pixel - middle);
    float kind = chance(vec3(cell, set + 3.0));
    vec3 tint = vec3(0.62, 0.8, 1.0);
    if (kind > 0.72) {
      tint = vec3(1.0, 0.55, 0.42);
    } else if (kind > 0.5) {
      tint = vec3(1.0, 0.93, 0.85);
    }
    float bright = pow(chance(vec3(cell, set + 4.0)), 5.0);
    return tint * (0.25 + 2.6 * bright) * exp(-far * far * 1.5);
  }
  void main() {
    // On the picture, and then on the disc itself, which we see from the side.
    vec2 place = (vUv * 2.0 - 1.0) * vec2(${GALAXY.reachAcross.toFixed(4)}, ${GALAXY.reachUp.toFixed(4)});
    vec2 disc = place / vec2(0.300, 0.104);
    disc /= 1.0 - 0.17 * clamp(disc.y, -2.5, 2.5);
    float far = length(disc);
    float turn = 1.35 * log(far + 0.16);
    vec2 wound = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * disc;
    float around = atan(wound.y, wound.x);

    // Two broad arms and two thin ones, frayed by clouds.
    float fray = cloud(wound * 3.4, 10.0, 6) - 0.5;
    float arms = 0.5 + 0.5 * cos(around * 2.0 + fray * 3.4 + 0.6);
    arms = mix(arms, 0.5 + 0.5 * cos(around * 4.0 - fray * 5.0 + 2.2), 0.38);
    arms = mix(1.0, 0.66 + 0.5 * arms, smoothstep(0.12, 0.5, far));
    float mottled = 0.5 + 1.08 * pow(mix(cloud(wound * 6.0 + fray * 1.6, 20.0, 7), cloud(disc * 6.5 + fray * 2.4, 25.0, 7), 0.5), 1.5) * 1.35;

    // Dust lies along the arms in fine curled threads, thickest on the near side.
    vec2 curl = wound + vec2(fray, cloud(wound * 4.3, 31.0, 4) - 0.5) * 0.62;
    float dust = threads(curl * 3.6, 40.0, 7);
    dust = smoothstep(0.36, 0.86, dust) * (0.45 + 0.9 * cloud(wound * 2.2, 52.0, 4));
    float fineDust = smoothstep(0.42, 0.9, threads(curl * 11.0 + 4.0, 60.0, 5));
    float dustShare = smoothstep(0.07, 0.34, far) * smoothstep(1.35, 0.7, far);
    dust = dust * (0.72 + 0.4 * smoothstep(0.1, -0.7, disc.y)) + fineDust * 0.3;

    float body = exp(-far * 2.5) * 0.86 + 0.23 * exp(-pow(far / 0.92, 3.4));
    float fromRim = (far - 0.93) / 0.3;
    float rim = exp(-fromRim * fromRim);
    float haze = exp(-far * 1.75);
    float side = max(smoothstep(-0.5, 0.75, disc.x + fray * 0.8), 0.55 * smoothstep(-0.35, -0.75, disc.x + fray * 0.8));

    vec3 lavender = mix(vec3(0.48, 0.50, 0.80), vec3(0.96, 0.45, 0.56), side * 0.8 * smoothstep(0.15, 0.7, far));
    vec3 light = lavender * body * arms * mottled * 1.25;
    light += mix(vec3(0.075, 0.21, 0.52), vec3(0.17, 0.20, 0.44), side * 0.4) * rim * (0.3 + 0.7 * arms * mottled) * 0.62;
    light *= mix(vec3(1.0), vec3(0.20, 0.13, 0.17) + (1.0 - vec3(0.20, 0.13, 0.17)) * exp(-dust * vec3(1.5, 2.1, 1.9)), dustShare);

    // Knots of young stars: at the right end, below the middle and at the lower left.
    float lone = cloud(disc * vec2(19.0, 9.0) + fray * 3.0, 70.0, 7);
    float knots = pow(smoothstep(0.46, 0.86, lone), 1.7) * smoothstep(0.38, 0.68, cloud(disc * 3.4 + fray, 80.0, 4) + 0.10 * arms);
    float where = smoothstep(0.55, 0.85, far) * smoothstep(1.32, 0.95, far);
    float favoured = exp(-dot(disc - vec2(1.0, 0.12), disc - vec2(1.0, 0.12)) * 4.5) + 0.7 * exp(-dot(disc - vec2(0.2, -0.95), disc - vec2(0.2, -0.95)) * 4.0) + 0.6 * exp(-dot(disc - vec2(-0.85, -0.5), disc - vec2(-0.85, -0.5)) * 3.5);
    light += vec3(0.20, 0.56, 0.90) * knots * where * (0.06 + 1.7 * favoured);
    light += vec3(0.50, 0.14, 0.2) * pow(smoothstep(0.5, 0.86, cloud(disc * 17.0 + fray * 4.0 + 9.0, 90.0, 5)), 1.6) * where * 0.26;

    // The core shines through the dust before it.
    float coreFar = length(disc * vec2(1.0, 0.66));
    light += vec3(1.0, 0.97, 1.04) * (1.7 * exp(-pow(coreFar / 0.14, 1.3)) + 0.33 * exp(-pow(coreFar / 0.31, 1.5))) * mix(1.0, exp(-dust * 0.9), smoothstep(0.05, 0.3, far));

    // Single stars, fewer toward the rim.
    vec2 pixel = vUv * uSize;
    float crowd = exp(-far * 1.15) * (0.35 + arms) + where * favoured * 0.8;
    light += grains(pixel, 100.0, 3.6, 0.3) * crowd * 0.32;
    light += grains(pixel, 110.0, 11.0, 0.2) * crowd * 1.0;

    // The blue air round it all.
    light += vec3(0.012, 0.066, 0.20) * haze * 0.85 + vec3(0.005, 0.036, 0.115) * exp(-pow(far / 1.2, 2.0)) * 1.25;
    // Nothing is left of it at the edge of the picture.
    vec2 border = smoothstep(vec2(1.0), vec2(0.62), abs(vUv * 2.0 - 1.0));
    gl_FragColor = vec4(light * border.x * border.y, 1.0);
  }
`;

// The veils: green opposite the galaxy and to its left, wine red under it and to
// its right, olive with thin rays above that. As a map of the whole sky.
const VEILS_FRAGMENT = `
  varying vec2 vUv;
  ${CHANCE}
  float hills(vec3 place) {
    vec3 cell = floor(place);
    vec3 inside = place - cell;
    inside = inside * inside * (3.0 - 2.0 * inside);
    float sum = 0.0;
    for (int corner = 0; corner < 8; corner++) {
      vec3 step3 = vec3(float(corner % 2), float((corner / 2) % 2), float(corner / 4));
      vec3 share = mix(1.0 - inside, inside, step3);
      sum += chance(cell + step3) * share.x * share.y * share.z;
    }
    return sum;
  }
  float cloud(vec3 place) {
    float sum = 0.0;
    float share = 0.5;
    for (int layer = 0; layer < 5; layer++) {
      sum += hills(place) * share;
      place = place.yzx * 2.03 + 11.7;
      share *= 0.5;
    }
    return sum;
  }
  float near(vec3 way, vec3 middle, float sharp) {
    return exp((dot(way, normalize(middle)) - 1.0) * sharp);
  }
  void main() {
    float turn = (vUv.x - 0.5) * 6.2831853;
    float rise = (vUv.y - 0.5) * 3.1415927;
    vec3 way = vec3(sin(turn) * cos(rise), sin(rise), -cos(turn) * cos(rise));
    vec3 bent = way + 0.35 * vec3(cloud(way * 2.0 + 5.0), cloud(way * 2.0 + 15.0), cloud(way * 2.0 + 25.0));
    float thick = smoothstep(0.32, 0.72, cloud(bent * 2.6 + 40.0));
    float wisps = smoothstep(0.38, 0.75, cloud(bent * 5.2 + 80.0));
    vec3 light = vec3(0.0011, 0.0013, 0.0017);
    light += vec3(0.0022, 0.0092, 0.0083) * (near(way, vec3(-0.8, 0.45, -0.35), 3.0) + 1.15 * near(way, vec3(0.1, 0.3, 1.0), 2.2)) * (0.3 + 1.1 * thick);
    light += vec3(0.0125, 0.0026, 0.0034) * (near(way, vec3(0.12, -0.14, -1.0), 7.0) + 0.5 * near(way, vec3(0.75, 0.12, -0.7), 5.0) + 0.24 * near(way, vec3(-0.2, -0.8, 0.5), 2.5)) * (0.35 + 0.95 * thick);
    vec3 source = normalize(vec3(0.72, 0.95, -0.62));
    float olive = near(way, vec3(0.72, 0.72, -0.62), 4.5);
    vec3 aside = way - source * dot(way, source);
    float angle = atan(dot(aside, normalize(cross(source, vec3(0.0, 1.0, 0.0)))), aside.y);
    float rays = 0.7 + 0.3 * sin(angle * 23.0) * sin(angle * 9.0 + 1.3) + 0.2 * sin(angle * 61.0);
    // Where they all meet they are lost in the haze.
    rays = mix(0.7, rays, 0.6 * smoothstep(0.2, 0.7, length(aside)));
    light += vec3(0.0215, 0.0118, 0.0030) * olive * rays * (0.35 + 0.8 * thick);
    light += vec3(0.003, 0.0025, 0.007) * wisps * thick * near(way, vec3(0.4, 0.9, 0.5), 1.2);
    gl_FragColor = vec4(light, 1.0);
  }
`;

// The skin of the stone, which repeats without a seam: the slope in red and green,
// dark cracks in blue, and how high it is in alpha.
const STONE_FRAGMENT = `
  varying vec2 vUv;
  ${CHANCE}
  float hills(vec2 place, float repeat, float set) {
    vec2 cell = floor(place);
    vec2 inside = place - cell;
    inside = inside * inside * (3.0 - 2.0 * inside);
    float low = mix(chance(vec3(mod(cell, repeat), set)), chance(vec3(mod(cell + vec2(1.0, 0.0), repeat), set)), inside.x);
    float high = mix(chance(vec3(mod(cell + vec2(0.0, 1.0), repeat), set)), chance(vec3(mod(cell + 1.0, repeat), set)), inside.x);
    return mix(low, high, inside.y);
  }
  float cloud(vec2 place, float repeat, float set, int layers) {
    float sum = 0.0;
    float share = 0.5;
    for (int layer = 0; layer < layers; layer++) {
      sum += hills(place * repeat, repeat, set + float(layer)) * share;
      repeat *= 2.0;
      share *= 0.5;
    }
    return sum;
  }
  // How far the nearest joint between broken pieces is.
  float joint(vec2 place, float repeat, float set) {
    place *= repeat;
    vec2 cell = floor(place);
    float first = 9.0;
    float second = 9.0;
    for (int index = 0; index < 9; index++) {
      vec2 other = cell + vec2(float(index % 3), float(index / 3)) - 1.0;
      vec2 key = mod(other, repeat);
      vec2 middle = other + 0.15 + 0.7 * vec2(chance(vec3(key, set)), chance(vec3(key, set + 1.0)));
      float far = distance(place, middle);
      if (far < first) {
        second = first;
        first = far;
      } else {
        second = min(second, far);
      }
    }
    return second - first;
  }
  float heightAt(vec2 place) {
    vec2 bent = place + (vec2(cloud(place, 5.0, 3.0, 4), cloud(place, 5.0, 13.0, 4)) - 0.5) * 0.13;
    float height = cloud(place, 4.0, 20.0, 7) * 0.75 + cloud(bent, 9.0, 30.0, 5) * 0.35;
    height -= 0.08 * smoothstep(0.022, 0.0, joint(bent, 3.0, 40.0));
    height -= 0.05 * smoothstep(0.035, 0.0, joint(bent, 8.0, 44.0)) * smoothstep(0.45, 0.6, cloud(place, 3.0, 48.0, 3));
    // Small holes, in patches.
    float hole = hills(place * 48.0, 48.0, 50.0);
    height -= 0.14 * smoothstep(0.74, 0.9, hole) * smoothstep(0.42, 0.62, cloud(place, 3.0, 56.0, 4));
    return height;
  }
  void main() {
    float step1 = 1.0 / 512.0;
    float height = heightAt(vUv);
    vec2 slope = vec2(heightAt(vUv + vec2(step1, 0.0)) - height, heightAt(vUv + vec2(0.0, step1)) - height) / step1;
    vec2 bent = vUv + (vec2(cloud(vUv, 5.0, 3.0, 4), cloud(vUv, 5.0, 13.0, 4)) - 0.5) * 0.13;
    float crack = 1.0 - 0.62 * smoothstep(0.02, 0.003, joint(bent, 3.0, 40.0));
    crack *= 1.0 - 0.5 * smoothstep(0.04, 0.0, joint(bent, 8.0, 44.0)) * smoothstep(0.45, 0.6, cloud(vUv, 3.0, 48.0, 3));
    crack *= 1.0 - 0.45 * smoothstep(0.74, 0.9, hills(vUv * 48.0, 48.0, 50.0)) * smoothstep(0.42, 0.62, cloud(vUv, 3.0, 56.0, 4));
    gl_FragColor = vec4(clamp(slope * 0.038 + 0.5, 0.0, 1.0), crack, clamp(cloud(vUv, 6.0, 60.0, 6), 0.0, 1.0));
  }
`;

// A moment for the page between two pieces of work.
function rest() {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

// Paints the three pictures. Resolves to { galaxy, veils, stone, dispose() }, all
// render targets.
export async function paintPictures(THREE, renderer, quality) {
  const sizes = SIZES[quality];
  const triangle = new THREE.BufferGeometry();
  triangle.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  triangle.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();

  // Paints one picture, strip by strip.
  async function paint(target, fragmentShader, strips) {
    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms: { uSize: { value: new THREE.Vector2(target.width, target.height) } }, depthTest: false, depthWrite: false });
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

  const galaxy = new THREE.WebGLRenderTarget(sizes.galaxy[0], sizes.galaxy[1], { type: THREE.HalfFloatType, depthBuffer: false });
  const veils = new THREE.WebGLRenderTarget(sizes.veils[0], sizes.veils[1], { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping });
  const stone = new THREE.WebGLRenderTarget(sizes.stone, sizes.stone, { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: SMOOTH_COPIES, anisotropy: 4 });
  await paint(stone, STONE_FRAGMENT, STRIPS / 2);
  await paint(veils, VEILS_FRAGMENT, 1);
  await paint(galaxy, GALAXY_FRAGMENT, STRIPS);
  triangle.dispose();
  return {
    galaxy,
    veils,
    stone,
    dispose() {
      galaxy.dispose();
      veils.dispose();
      stone.dispose();
    },
  };
}
