// Explore: the sky, the light and the surfaces of the Unknown Periphery round
// The Chambers: a dark teal sky with one hazy sun, stars and a pale streak,
// blue haze below, and the shader of the white stone and the copper.
import { PIT } from "./iatros-ground.js";
import { createDepthPicture } from "./iatros-pack.js";

// The way to the sun. It shines on the side where the road comes in.
export const SUN_WAY = [-0.62, 0.37, 0.692];
// The shadows cover a square this wide round the pit, this many metres deep.
const SHADOW_HALF = 350;
const SHADOW_DEPTH = 1100;
const SHADOW_SIZES = { high: 2048, medium: 2048, low: 1024 };

// The colour of the sky in a direction, shared by the sky itself, by the haze
// before far things, and by what is mirrored in copper and glass.
const SKY_CODE = `
  uniform sampler2D uSmoke;
  const vec3 SUN_WAY = vec3(${SUN_WAY.map((value) => { return value.toFixed(3); }).join(", ")});
  vec3 skyAt(vec3 way, float cloudShare) {
    float up = way.y;
    vec3 sky = mix(vec3(0.082, 0.122, 0.135), vec3(0.007, 0.0145, 0.02), smoothstep(0.02, 0.75, up));
    sky = mix(sky, vec3(0.06, 0.112, 0.165), smoothstep(0.1, -0.5, up));
    sky = mix(sky, vec3(0.035, 0.066, 0.105), smoothstep(-0.4, -1.0, up));
    // Away from the sun it is nearly black, with a breath of brown.
    float away = smoothstep(0.62, -0.3, dot(way, SUN_WAY));
    sky = mix(sky, mix(vec3(0.0085, 0.0062, 0.0078), vec3(0.0032, 0.0028, 0.0042), smoothstep(-0.1, 0.5, abs(up))), away * 0.96);
    float toSun = max(dot(way, SUN_WAY), 0.0);
    // Greenish haze round the sun, that spreads and falls towards the horizon.
    sky += vec3(0.17, 0.19, 0.115) * pow(toSun, 7.0) + vec3(0.42, 0.46, 0.33) * pow(toSun, 60.0);
    if (cloudShare > 0.0) {
      // Whole numbers of turns, and always the full picture, so that no seam shows.
      vec2 spot = vec2(atan(way.x, way.z) * 0.3183099, up * 0.8);
      vec2 bend = textureLod(uSmoke, spot, 1.0).rg - 0.5;
      float cloud = textureLod(uSmoke, spot * vec2(1.0, 1.3) + bend * 0.3, 1.0).r;
      float wisps = textureLod(uSmoke, spot * vec2(2.0, 5.0) + bend * 0.5, 1.0).g;
      sky *= mix(1.0, 0.45 + cloud * 1.15, cloudShare);
      float fromLow = (up - 0.05) * 7.0;
      float low = exp(-fromLow * fromLow);
      sky += vec3(0.05, 0.042, 0.03) * smoothstep(0.4, 0.9, wisps) * low * cloudShare * (1.0 - away * 0.85);
    }
    return sky;
  }
`;

const SKY_VERTEX = `
  varying vec3 vWay;
  void main() {
    vWay = position;
    vec4 place = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    // As far away as anything can be.
    gl_Position = vec4(place.xy, place.w * 0.999999, place.w);
  }
`;
const SKY_FRAGMENT = `
  varying vec3 vWay;
  ${SKY_CODE}
  float chance(vec3 cell) {
    vec3 spot = fract(cell * 0.1031);
    spot += dot(spot, spot.zyx + 31.32);
    return fract((spot.x + spot.y) * spot.z);
  }
  void main() {
    vec3 way = normalize(vWay);
    vec3 sky = skyAt(way, 1.0);
    float toSun = max(dot(way, SUN_WAY), 0.0);
    sky += vec3(2.6, 2.9, 2.6) * smoothstep(0.99972, 0.99994, toSun) + vec3(0.75, 0.85, 0.72) * pow(toSun, 900.0);
    // Stars: at most one in each small cell, thinner in the haze below.
    vec3 spot = way * 95.0;
    vec3 cell = floor(spot);
    float one = chance(cell);
    if (one > 0.955) {
      vec3 middle = cell + 0.3 + 0.4 * vec3(chance(cell + 3.0), chance(cell + 7.0), chance(cell + 11.0));
      float gap = length(cross(way, middle - spot + way * dot(spot, way)));
      vec3 colour = mix(vec3(0.75, 0.9, 1.0), vec3(1.0, 0.72, 0.5), chance(cell + 17.0));
      sky += colour * smoothstep(0.2, 0.02, gap) * (one - 0.955) * 26.0 * max(smoothstep(-0.05, 0.45, way.y), smoothstep(0.3, -0.2, dot(way, SUN_WAY)));
    }
    // The pale streak high over the city, frayed along its lower side.
    float along = atan(way.x, -way.z);
    float height = way.y - 0.3 - sin(along * 1.7 + 0.5) * 0.09;
    float fray = texture2D(uSmoke, vec2(along * 0.7 + way.y * 1.1, way.y * 0.8 - along * 0.12)).b;
    float veil = texture2D(uSmoke, vec2(along * 0.4, 0.3)).r;
    float streak = exp(-max(height, 0.0) * 26.0) * exp(min(height, 0.0) * (7.0 + fray * 12.0)) * smoothstep(0.2, 0.8, fray) * smoothstep(0.38, 0.68, veil);
    sky += (vec3(0.13, 0.15, 0.09) + vec3(0.1, 0.05, 0.0) * exp(-abs(height) * 60.0)) * streak * smoothstep(2.2, 0.8, abs(along - 0.7)) * 0.6;
    gl_FragColor = vec4(sky, 1.0);
  }
`;

const LAND_VERTEX = `
  attribute vec4 aTint;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec2 vUv;
  varying vec4 vTint;
  void main() {
    vec4 place = modelMatrix * vec4(position, 1.0);
    vPlace = place.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vUv = uv;
    vTint = aTint;
    gl_Position = projectionMatrix * viewMatrix * place;
  }
`;
// aTint is a colour and how much of it is metal (the sign says whether it has
// light of its own).
const LAND_FRAGMENT = `
  #ifdef GIANT
    // Round flecks of many sizes, at most one in each cell of space.
    float fleck(vec3 spot) {
      vec3 whole = floor(spot);
      float most = 0.0;
      for (int index = 0; index < 8; index++) {
        vec3 cell = whole + vec3(float(index & 1), float((index >> 1) & 1), float(index >> 2)) + floor(fract(spot) - 0.5);
        vec3 one = fract(cell * vec3(0.1031, 0.1130, 0.0973));
        one += dot(one, one.yxz + 33.33);
        vec3 chances = fract((one.xxy + one.yxx) * one.zyx);
        float size = chances.x * chances.x * 0.5;
        most = max(most, smoothstep(size, size * 0.7, length(spot - cell - 0.25 - chances.yzx * 0.5)) * step(0.3, chances.y));
      }
      return most;
    }
  #endif
  uniform sampler2D uStone;
  uniform sampler2D uRough;
  uniform sampler2D uWorks;
  uniform sampler2D uShadow;
  uniform mat4 uSunMatrix;
  uniform float uOutsideAir;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec2 vUv;
  varying vec4 vTint;
  ${SKY_CODE}
  vec4 lay(sampler2D picture, vec3 spot, vec3 share) {
    return texture2D(picture, spot.zy) * share.x + texture2D(picture, spot.xz) * share.y + texture2D(picture, spot.xy + 0.37) * share.z;
  }
  float depthAt(vec2 uv) {
    return texture2D(uShadow, uv).r;
  }
  // How many points of the screen a slope is measured over: up close at least
  // two and a half points of the picture, or the cracks would turn into stairs.
  float reachOf(sampler2D picture, float metres, float wide) {
    return max(1.0, 2.5 * metres / float(textureSize(picture, 0).x) / max(wide, 0.00001));
  }
  float sunAt(vec3 place, vec3 normal) {
    vec3 spot = (uSunMatrix * vec4(place + normal * 1.1, 1.0)).xyz;
    vec2 uv = spot.xy * 0.5 + 0.5;
    if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) {
      return 1.0;
    }
    float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
    float sum = 0.0;
    for (int index = 0; index < TAPS; index++) {
      float angle = turn + float(index) * 2.3999632;
      vec2 way = vec2(cos(angle), sin(angle)) * sqrt((float(index) + 0.5) / float(TAPS)) * 0.0016;
      sum += step(spot.z - 0.0022, depthAt(uv + way));
    }
    return sum / float(TAPS);
  }
  void main() {
    vec3 normal = normalize(vNormal);
    vec3 toEye = cameraPosition - vPlace;
    float far = length(toEye);
    toEye /= far;
    if (dot(normal, toEye) < 0.0) {
      normal = -normal;
    }
    float metal = clamp(abs(vTint.a), 0.0, 1.0);
    vec3 share = pow(abs(normal), vec3(5.0));
    share /= share.x + share.y + share.z;
    vec3 spot = vPlace;
    #ifdef BY_UV
      vec4 broad = texture2D(uWorks, vUv);
      vec4 fine = texture2D(uWorks, vUv * 5.3 + 0.2);
      vec3 stepX = vec3(vUv + dFdx(vUv), 0.0);
      vec3 stepY = vec3(vUv + dFdy(vUv), 0.0);
      vec2 slope = vec2(texture2D(uWorks, stepX.xy).g - broad.g, texture2D(uWorks, stepY.xy).g - broad.g) * 1.6;
    #else
      vec4 broad = lay(uStone, spot / 46.0, share);
      vec4 fine = lay(uStone, spot / 7.3, share);
      vec4 rough = lay(uRough, spot / 19.0, share);
      float close = smoothstep(120.0, 20.0, far);
      vec3 besideX = dFdx(spot);
      vec3 besideY = dFdy(spot);
      float wide = min(length(besideX), length(besideY));
      float reach = reachOf(uStone, 7.3, wide);
      vec2 slope = vec2(lay(uStone, (spot + besideX * reach) / 7.3, share).g - fine.g, lay(uStone, (spot + besideY * reach) / 7.3, share).g - fine.g) / reach * 0.28 * close;
      reach = reachOf(uRough, 19.0, wide);
      slope += vec2(lay(uRough, (spot + besideX * reach) / 19.0, share).g - rough.g, lay(uRough, (spot + besideY * reach) / 19.0, share).g - rough.g) / reach * 0.45 * (1.0 - metal);
    #endif
    vec3 alongX = dFdx(vPlace);
    vec3 alongY = dFdy(vPlace);
    vec3 crossY = cross(alongY, normal);
    vec3 crossX = cross(normal, alongX);
    float size = dot(alongX, crossY);
    slope *= 1.0 / (1.0 + far * 0.01);
    normal = normalize(max(abs(size), 0.000000000001) * normal - sign(size) * (slope.x * crossY + slope.y * crossX));

    vec4 cloud = lay(uSmoke, spot / 160.0, share);
    #ifdef BY_UV
      vec3 colour = vTint.rgb * (0.32 + broad.r * 1.0 + (fine.r - 0.4) * 0.4) * (0.85 + cloud.g * 0.4);
    #else
      // Stone: pale, with grey stains that run down, dirt in the hollows and thin cracks.
      float streak = texture2D(uSmoke, vec2((spot.x + spot.z) / 21.0, spot.y / 190.0)).b;
      float stain = mix(1.0, 0.72 + streak * 0.42, 1.0 - share.y);
      vec3 colour = vTint.rgb * (0.7 + (broad.r - 0.45) * 0.34 + (fine.r - 0.45) * 0.34 + (rough.r - 0.4) * 0.14) * stain * (0.74 + cloud.r * 0.5);
      // A breath of rust and of violet in it, as in the old marble.
      colour *= mix(vec3(1.0), vec3(1.05, 0.9, 0.82), smoothstep(0.56, 0.72, cloud.g) * 0.55);
      colour = mix(colour, vTint.rgb * (0.35 + cloud.r * 0.9), metal);
      #ifdef GIANT
        // Old bronze: smooth outside, and inside dark with flecks in fields, where it has worn off.
        vec4 crust = lay(uSmoke, spot / 420.0, share);
        vec3 bent = spot + (cloud.rgb - 0.5) * 26.0;
        float field = smoothstep(0.42, 0.62, crust.r);
        float gone = max(fleck(bent / 40.0), fleck(bent / 17.0 + 7.0) * 0.8) * field;
        gone = max(gone, fleck(bent / 7.5) * 0.6 * smoothstep(0.35, 0.6, crust.g));
        float inner = smoothstep(0.066, 0.054, vTint.r);
        colour = vTint.rgb * (0.62 + crust.g * 0.7) * mix(1.0 - gone * 0.22, 1.0, inner) + vec3(0.27, 0.18, 0.145) * gone * inner;
      #endif
    #endif
    float sunlit = sunAt(vPlace, normalize(vNormal) * sign(dot(normalize(vNormal), normal))) * smoothstep(-0.02, 0.12, dot(normal, SUN_WAY));
    vec3 light = vec3(0.135, 0.17, 0.205) * (0.62 + 0.38 * normal.y) + vec3(0.05, 0.06, 0.07) * max(-normal.y, 0.0);
    light += vec3(1.12, 1.08, 0.95) * max(dot(normal, SUN_WAY), 0.0) * sunlit;
    // White ground throws light back on what stands on it.
    light += vec3(0.1, 0.1, 0.095) * max(0.35 - normal.y, 0.0);
    vec3 lit = colour * light * (1.0 - metal * 0.55);
    vec3 mirrored = reflect(-toEye, normal);
    float edge = pow(1.0 - clamp(dot(normal, toEye), 0.0, 1.0), 4.0);
    vec3 tone = mix(vec3(0.04), vTint.rgb * 1.5 + 0.03, metal);
    lit += (tone + edge * 0.35 * metal) * (skyAt(mirrored, 0.0) * 1.6 * (0.25 + metal) + vec3(3.4, 3.2, 2.7) * pow(max(dot(mirrored, SUN_WAY), 0.0), mix(9.0, 34.0, metal)) * sunlit * (0.12 + metal * 0.5));
    if (vTint.a < 0.0) {
      lit += vTint.rgb * 0.5;
    }
    // Nothing shows of the inside of the island but dark rock.
    #ifdef HAS_INSIDE
      if (gl_FrontFacing) {
        lit = vec3(0.006, 0.007, 0.013) * (0.4 + rough.r * 2.0);
        far = 0.0;
      }
    #endif
    float fog = 1.0 - exp(-pow(far * uOutsideAir * 0.00105, 1.25));
    // Haze lies thicker below the island.
    fog = max(fog, smoothstep(-60.0, -330.0, vPlace.y) * 0.55 * smoothstep(60.0, 260.0, far));
    gl_FragColor = vec4(mix(lit, skyAt(-toEye, 0.0), fog), 1.0);
  }
`;

// The bright haze of the cave, as it fills the pit when you look in from above.
const LID_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = position.xz / ${(PIT.radius + 1).toFixed(1)};
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const LID_FRAGMENT = `
  varying vec2 vUv;
  void main() {
    float far = length(vUv);
    gl_FragColor = vec4(mix(vec3(0.42, 0.72, 0.95), vec3(0.05, 0.12, 0.34), smoothstep(0.0, 1.0, far)), 1.0);
  }
`;

// Makes the sky and the materials of the outside. `kit` is that of
// iatros-kit.js. Returns { sky, stone, body, works, giant, lid, drawShadows, dispose, setAir }.
export function createPeriphery({ THREE, renderer }, kit) {
  const { quality } = kit;
  const pictures = {
    uSmoke: kit.materialOf("rock").uniforms.uSmoke,
    uStone: kit.materialOf("slab").uniforms.uPicture,
    uRough: kit.materialOf("rock").uniforms.uPicture,
    uWorks: kit.materialOf("panel").uniforms.uPicture,
  };
  const target = createDepthPicture(THREE, SHADOW_SIZES[quality]);
  const sun = new THREE.Vector3(...SUN_WAY).normalize();
  const eye = new THREE.Matrix4();
  eye.lookAt(sun, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
  eye.setPosition(new THREE.Vector3(PIT.x, 40, PIT.z).addScaledVector(sun, SHADOW_DEPTH / 2));
  const sunMatrix = new THREE.Matrix4().makeOrthographic(-SHADOW_HALF, SHADOW_HALF, SHADOW_HALF, -SHADOW_HALF, 0, SHADOW_DEPTH).multiply(eye.invert());
  const shared = { ...pictures, uShadow: { value: target.texture }, uSunMatrix: { value: sunMatrix }, uOutsideAir: { value: 1 } };
  const made = [];
  let taps = 7;
  if (quality === "low") {
    taps = 3;
  }
  // One material of the outside, with its own switches.
  function make(defines, uniforms = {}) {
    const material = new THREE.ShaderMaterial({ vertexShader: LAND_VERTEX, fragmentShader: LAND_FRAGMENT, defines: { TAPS: taps, ...defines }, uniforms: { ...shared, ...uniforms }, side: THREE.DoubleSide });
    made.push(material);
    return material;
  }
  const lid = new THREE.ShaderMaterial({ vertexShader: LID_VERTEX, fragmentShader: LID_FRAGMENT, side: THREE.DoubleSide });
  made.push(lid);
  const skyMaterial = new THREE.ShaderMaterial({ vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT, uniforms: pictures, side: THREE.DoubleSide, depthWrite: false });
  made.push(skyMaterial);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), skyMaterial);
  sky.frustumCulled = false;
  // After everything solid, and before the lights.
  sky.renderOrder = 1;
  return {
    sky,
    stone: make({}),
    body: make({ HAS_INSIDE: 1 }),
    works: make({ BY_UV: 1 }),
    lid,
    // The rings far behind it all lie in hardly any haze.
    giant: make({ GIANT: 1 }, { uOutsideAir: { value: 0.12 } }),
    setAir(share) {
      shared.uOutsideAir.value = share;
    },
    // Draws the shadows of `group` once. Its depth goes from -1 to 1, because
    // half floats keep the most digits round 0, where the island is.
    drawShadows(group) {
      const material = new THREE.ShaderMaterial({
        vertexShader: `
          uniform mat4 uSunMatrix;
          varying float vDepth;
          void main() {
            vec4 spot = uSunMatrix * modelMatrix * vec4(position, 1.0);
            vDepth = spot.z;
            gl_Position = spot;
          }
        `,
        fragmentShader: `
          varying float vDepth;
          void main() {
            gl_FragColor = vec4(vDepth, 0.0, 0.0, 1.0);
          }
        `,
        uniforms: { uSunMatrix: { value: sunMatrix } },
        side: THREE.DoubleSide,
      });
      const holder = new THREE.Scene();
      const { parent } = group;
      holder.add(group);
      holder.overrideMaterial = material;
      const colour = new THREE.Color();
      renderer.getClearColor(colour);
      const alpha = renderer.getClearAlpha();
      renderer.setClearColor(0xffffff, 1);
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(holder, new THREE.PerspectiveCamera());
      renderer.setRenderTarget(null);
      renderer.setClearColor(colour, alpha);
      holder.overrideMaterial = null;
      parent.add(group);
      material.dispose();
    },
    dispose() {
      target.dispose();
      for (const material of made) {
        material.dispose();
      }
    },
  };
}
