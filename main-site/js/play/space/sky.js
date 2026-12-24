// The sky of Destinillion's flight: black space, the real bright stars in
// their real places and colours, NASA's map of the Milky Way, very faintly,
// and the far Sun as a hard white star. The sky travels with the camera, so it
// always looks endlessly far away.
//
// The scene's ground plane is the plane of the planets (the ecliptic), so the
// stars are turned to match: Polaris stands about 23 degrees off straight up.

import { STAR_BYTES } from "./star-catalogue.js";
import { sizedMap } from "./levels.js";
import { NOISE_GLSL } from "./noise.js";

// How many of the catalogue's stars each level draws, brightest first, and
// whether its sky has soft coloured patches and the fine grain of the Milky Way.
// The even glow of a place costs next to nothing, so every level has it.
const SKY_LEVELS = {
  ultra: { starCount: 6331, hasHaze: true },
  high: { starCount: 5200, hasHaze: true },
  medium: { starCount: 3400, hasHaze: true },
  low: { starCount: 1800, hasHaze: false },
};

// The tilt of the Earth's axis, which turns the sky's usual coordinates
// (counted from the Earth's equator) into the planets' plane.
const EARTH_TILT_DEGREES = 23.4393;

// Star colours by B-V index, blue-white to orange: [index, red, green, blue].
const STAR_COLOURS = [
  [-0.4, 0.58, 0.69, 1.0],
  [0.0, 0.76, 0.84, 1.0],
  [0.4, 0.97, 0.97, 1.0],
  [0.65, 1.0, 0.94, 0.86],
  [1.0, 1.0, 0.83, 0.64],
  [1.6, 1.0, 0.68, 0.42],
  [2.0, 1.0, 0.55, 0.28],
];

// The map files the sky loads at a quality level.
export function skyMapFiles(level) {
  return [sizedMap("milky-way", level)];
}

// The red, green and blue of a star with B-V index `colourIndex`.
function starColour(colourIndex) {
  for (let index = 1; index < STAR_COLOURS.length; index += 1) {
    const cooler = STAR_COLOURS[index];
    const hotter = STAR_COLOURS[index - 1];
    if (colourIndex <= cooler[0]) {
      const blend = Math.max(0, (colourIndex - hotter[0]) / (cooler[0] - hotter[0]));
      return [1, 2, 3].map((channel) => {
        return hotter[channel] + (cooler[channel] - hotter[channel]) * blend;
      });
    }
  }
  return STAR_COLOURS[STAR_COLOURS.length - 1].slice(1);
}

// Reads the catalogue (see star-catalogue.js) into a cloud of points. A
// star's `power` is its light, 1 for magnitude 2.5.
function buildStars(THREE, starCount, radius) {
  const bytes = atob(STAR_BYTES);
  const count = Math.min(starCount, Math.floor(bytes.length / 6));
  const positions = new Float32Array(count * 3);
  const colours = new Float32Array(count * 3);
  const powers = new Float32Array(count);
  for (let index = 0; index < count; index += 1) {
    const start = index * 6;
    const longitude = ((bytes.charCodeAt(start) + bytes.charCodeAt(start + 1) * 256) / 65535) * Math.PI * 2;
    const latitude = ((bytes.charCodeAt(start + 2) + bytes.charCodeAt(start + 3) * 256) / 65535 - 0.5) * Math.PI;
    const magnitude = (bytes.charCodeAt(start + 4) / 255) * 9 - 2;
    const colour = starColour((bytes.charCodeAt(start + 5) / 255) * 2.4 - 0.4);
    positions[index * 3] = Math.cos(latitude) * Math.cos(longitude) * radius;
    positions[index * 3 + 1] = Math.sin(latitude) * radius;
    positions[index * 3 + 2] = -Math.cos(latitude) * Math.sin(longitude) * radius;
    colours.set(colour, index * 3);
    powers[index] = Math.pow(10, -0.4 * (magnitude - 2.5));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.setAttribute("power", new THREE.BufferAttribute(powers, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { visibility: { value: 1 }, pixelRatio: { value: 1 } },
    // A faint star is a dot of one size that only gets dimmer; a bright one also
    // spreads a little, as on film. None is bright enough for the glare pass.
    vertexShader: `
      attribute float power;
      uniform float visibility;
      uniform float pixelRatio;
      varying vec3 vLight;
      varying float vCore;
      void main() {
        float light = power * visibility * 1.7;
        float spread = 1.0 + 0.34 * log2(1.0 + light);
        float size = max(3.4 * pixelRatio * spread, 3.0);
        vCore = size / max(1.15 * pixelRatio * spread, 1.0);
        vLight = color * min(light / spread, 1.15);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size;
      }`,
    fragmentShader: `
      varying vec3 vLight;
      varying float vCore;
      void main() {
        float away = length(gl_PointCoord - vec2(0.5)) * vCore;
        gl_FragColor = vec4(vLight * exp(-away * away * 2.8), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const stars = new THREE.Points(geometry, material);
  stars.frustumCulled = false;
  stars.renderOrder = -9;
  return stars;
}

// The dark behind the stars: the Milky Way map, the even glow of the place's two
// colours and, except on low, their soft patches and the fine grain of the band.
// `isDithered` adds noise too faint
// to see, against stripes, when nothing later in the frame does.
function buildBackground(THREE, hasHaze, isDithered, radius) {
  const defines = { OCTAVES: 1 };
  if (isDithered) {
    defines.IS_DITHERED = 1;
  }
  if (hasHaze) {
    defines.HAS_HAZE = 1;
  }
  const material = new THREE.ShaderMaterial({
    uniforms: {
      milkyWay: { value: null },
      hasMilkyWay: { value: 0 },
      visibility: { value: 1 },
      firstTint: { value: new THREE.Color(0x000000) },
      secondTint: { value: new THREE.Color(0x000000) },
      tintStrength: { value: 0 },
      tintSpread: { value: 0 },
      earthTilt: { value: THREE.MathUtils.degToRad(EARTH_TILT_DEGREES) },
    },
    defines,
    vertexShader: `
      varying vec3 skyDirection;
      void main() {
        skyDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D milkyWay;
      uniform float hasMilkyWay;
      uniform float visibility;
      uniform vec3 firstTint;
      uniform vec3 secondTint;
      uniform float tintStrength;
      uniform float tintSpread;
      uniform float earthTilt;
      varying vec3 skyDirection;
      ${NOISE_GLSL}
      void main() {
        vec3 direction = normalize(skyDirection);
        vec3 light = vec3(0.0);
        if (hasMilkyWay > 0.5) {
          vec3 ecliptic = vec3(direction.x, -direction.z, direction.y);
          vec3 polar = vec3(
            ecliptic.x,
            ecliptic.y * cos(earthTilt) - ecliptic.z * sin(earthTilt),
            ecliptic.y * sin(earthTilt) + ecliptic.z * cos(earthTilt)
          );
          vec2 place = vec2(0.5 - atan(polar.y, polar.x) * 0.15915494, asin(clamp(polar.z, -1.0, 1.0)) * 0.31830989 + 0.5);
          vec3 band = textureLod(milkyWay, place, 0.0).rgb;
          // The band is far fainter than any star, so a camera set for a sunlit
          // world loses it first. It is all but grey to the eye.
          light = max(band * band - 0.02, 0.0) * 0.026 * visibility * visibility;
          light = mix(vec3(dot(light, vec3(0.33))), light, 0.2);
          #ifdef HAS_HAZE
          // The grain of the countless stars too faint to tell apart.
          float grain = valueNoise(direction * 410.0) + valueNoise(direction.zxy * 530.0 + direction * 190.0);
          light *= 0.6 + 0.4 * grain;
          #endif
        }
        #ifdef HAS_HAZE
        // Most places have no patches, and the sky covers the whole screen, so the
        // noise is only worked out where it shows.
        if (tintSpread < 1.0 && tintStrength > 0.0) {
          float first = valueNoise(direction * 1.7 + 3.1) * 0.65 + valueNoise(direction * 4.1 + 9.0) * 0.35;
          float second = valueNoise(direction * 1.5 + 17.0) * 0.65 + valueNoise(direction * 3.7 + 27.0) * 0.35;
          light += (firstTint * smoothstep(0.45, 0.85, first) + secondTint * smoothstep(0.45, 0.85, second)) * tintStrength * (1.0 - tintSpread);
        }
        #endif
        // The even glow of most places: one wide wave of light across the whole sky,
        // from the first colour to the second, with nothing in it that could
        // look like cloud.
        float side = 0.5 + 0.5 * sin(dot(direction, vec3(1.1, 0.7, -0.9)) * 1.9 + 0.6);
        float swell = 0.72 + 0.28 * sin(dot(direction, vec3(-0.6, 1.3, 0.8)) * 1.7 + 1.9);
        light += mix(secondTint, firstTint, side) * swell * tintStrength * tintSpread;
        gl_FragColor = vec4(light, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #ifdef IS_DITHERED
        gl_FragColor.rgb += (hash13(vec3(gl_FragCoord.xy, 1.0)) - 0.5) / 255.0 * step(0.000001, light.r);
        #endif
      }`,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const background = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16), material);
  background.renderOrder = -10;
  background.frustumCulled = false;
  return background;
}

// The far Sun: a hard white point with a tight glare round it, on a square that
// always faces the camera. The fade is worked out for every pixel, so
// it ends without an edge however bright the point is. Near the Sun the body itself
// takes over.
function buildFarSun(THREE) {
  const material = new THREE.ShaderMaterial({
    uniforms: { size: { value: 1 }, strength: { value: 1 } },
    vertexShader: `
      uniform float size;
      varying vec2 place;
      void main() {
        place = position.xy;
        vec4 centre = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        centre.xy += position.xy * size * 0.5;
        gl_Position = projectionMatrix * centre;
      }`,
    fragmentShader: `
      uniform float strength;
      varying vec2 place;
      void main() {
        float away = length(place);
        if (away >= 1.0) {
          discard;
        }
        // Brighter than white in the middle, so that the glare pass catches it.
        float disc = 4.0 * (1.0 - smoothstep(0.03, 0.042, away));
        float glare = min(0.0001 * pow(max(away, 0.02), -2.6), 0.6) * (1.0 - away) * (1.0 - away);
        gl_FragColor = vec4(vec3(1.0, 0.975, 0.93) * (disc + glare) * strength, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const farSun = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  farSun.renderOrder = -8;
  farSun.frustumCulled = false;
  return farSun;
}

// Builds the sky. `options`: { quality, level, mapLoader, skyRadius,
// sunRadius, isDithered, onReady }; onReady() is called when the Milky Way has loaded, for a
// view that only draws when something changes. Returns the group to add to the
// scene and its controls.
export function buildSky(THREE, options) {
  const group = new THREE.Group();
  const skyLevel = SKY_LEVELS[options.quality];
  const stars = buildStars(THREE, skyLevel.starCount, options.skyRadius * 0.9);
  const background = buildBackground(THREE, skyLevel.hasHaze, options.isDithered, options.skyRadius);
  const skyInputs = background.material.uniforms;
  options.mapLoader.load(skyMapFiles(options.level)[0], { isColour: false }).then((texture) => {
    // Without the map the sky has stars only.
    if (texture !== null) {
      skyInputs.milkyWay.value = texture;
      skyInputs.hasMilkyWay.value = 1;
      options.onReady();
    }
  });

  const sunGlow = buildFarSun(THREE);

  group.add(background);
  group.add(stars);
  group.add(sunGlow);

  const toSun = new THREE.Vector3();
  const projected = new THREE.Vector3();
  const cameraForward = new THREE.Vector3();

  // Blends 0 to 1 smoothly between two limits.
  function smoothBetween(low, high, value) {
    const share = THREE.MathUtils.clamp((value - low) / (high - low), 0, 1);
    return share * share * (3 - 2 * share);
  }

  return {
    group,
    // Keeps the sky centred on the camera, and the far Sun in the right
    // direction and size. `isOverview` leaves the far Sun out: from there the
    // Sun's real body and corona are always drawn.
    follow(camera, sunCentre, isOverview) {
      group.position.copy(camera.position);
      toSun.subVectors(sunCentre, camera.position);
      const sunDistance = toSun.length();
      toSun.normalize();
      sunGlow.position.copy(toSun).multiplyScalar(options.skyRadius * 0.8);
      const apparent = options.sunRadius / Math.max(sunDistance, 1);
      sunGlow.material.uniforms.size.value = options.skyRadius * 0.8 * Math.min(0.5, Math.max(0.12, apparent * 3.4));
      sunGlow.material.uniforms.strength.value = smoothBetween(260, 520, sunDistance);
      sunGlow.visible = !isOverview && sunDistance > 260;
      group.updateMatrixWorld(true);
    },
    // How well the stars show, 0 to 1 (few beside a sunlit planet, many in the
    // dark), and the place's two faint colours. `tintSpread` is 1 where they lie over
    // the whole sky as one even glow, 0 where they stand in soft patches.
    setMood(starVisibility, firstTint, secondTint, tintStrength, tintSpread) {
      stars.material.uniforms.visibility.value = starVisibility;
      skyInputs.visibility.value = starVisibility;
      skyInputs.firstTint.value.copy(firstTint);
      skyInputs.secondTint.value.copy(secondTint);
      skyInputs.tintStrength.value = tintStrength;
      skyInputs.tintSpread.value = tintSpread;
    },
    // Screen pixels per CSS pixel, so stars keep their size on fine screens.
    setPixelRatio(ratio) {
      stars.material.uniforms.pixelRatio.value = ratio;
    },
    // How much of the view the Sun's disc and inner corona cover, 0 to
    // about 1. Drives the exposure dip through the sun-dive.
    sunScreenFraction(camera, sunCentre, sunRadius) {
      toSun.subVectors(sunCentre, camera.position);
      const sunDistance = Math.max(toSun.length(), sunRadius * 1.01);
      camera.getWorldDirection(cameraForward);
      const facing = toSun.normalize().dot(cameraForward);
      if (facing < -0.2) {
        return 0;
      }
      const angularRadius = Math.asin(Math.min(1, (sunRadius * 1.8) / sunDistance));
      const viewHalf = THREE.MathUtils.degToRad(camera.fov / 2);
      const relativeSize = angularRadius / viewHalf;
      let fraction = Math.min(1, relativeSize * relativeSize);
      // Fade the effect as the Sun leaves the frame.
      projected.copy(sunCentre).project(camera);
      const edge = Math.max(Math.abs(projected.x), Math.abs(projected.y));
      fraction = fraction * (1 - smoothBetween(1 + relativeSize * 0.5, 1.6 + relativeSize, edge));
      if (facing < 0) {
        fraction = fraction * (1 + facing * 5);
      }
      return Math.max(0, fraction);
    },
  };
}
