// Fishing: Vex electricity, for the ponds whose storms are sparks and not
// lightning (hasVexWeather in fish-data.js): jagged arcs that jump between the
// machines on a strike, small crackles in between, and the glowing seams that
// flare up with them. The Cistern, the Well of Infinitude and the
// Sanctified Mind use it.
//
// Everything is built once and hidden, and only shown and hidden after that,
// in time with the flash the weather hands over (weather.js flashOf), so an
// arc, its flash and its thunder always belong together.

// A repeatable number from 0 to 1 for a whole number.
function hashNumber(value) {
  const wave = Math.sin(value * 127.1 + 11.7) * 43758.5453;
  return wave - Math.floor(wave);
}

/* ------------------------------------------------------------------ */
/* Glowing seams                                                       */
/* ------------------------------------------------------------------ */

// Collects flat, glowing strips and squares into one geometry. The uv holds
// how far along its line a point is (metres) and the line's own number, so
// each can pulse and flicker by itself (see makeGlowMaterial).
export function makeGlowWriter(THREE) {
  const positions = [];
  const colours = [];
  const uvs = [];
  const indices = [];

  // A strip from `start` to `end`, `width` wide across `sideways`.
  function pushStrip(start, end, sideways, width, bright, along, number) {
    const first = positions.length / 3;
    const length = start.distanceTo(end);
    for (const corner of [[0, -1], [1, -1], [1, 1], [0, 1]]) {
      let point = start;
      if (corner[0] === 1) {
        point = end;
      }
      const reach = (corner[1] * width) / 2;
      positions.push(point.x + sideways.x * reach, point.y + sideways.y * reach, point.z + sideways.z * reach);
      colours.push(bright * 0.9, bright, bright * 0.95);
      uvs.push(along + corner[0] * length, number);
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  // The finished geometry.
  function finish() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
    geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1));
    geometry.computeBoundingSphere();
    return geometry;
  }

  return { pushStrip, finish };
}

// The place on a flat face for two shares (0 to 1) across and up it, `lift`
// metres off it. `face`: { origin (its middle, bottom), frame { right, up,
// out }, width, height, topShare (how wide its top is against its bottom),
// lean (how far its top is shifted along it, metres) }.
export function pointOnFace(THREE, face, across, tall, lift) {
  const taper = 1 + (face.topShare - 1) * tall;
  return new THREE.Vector3().copy(face.origin)
    .addScaledVector(face.frame.right, (across - 0.5) * face.width * taper + face.lean * tall)
    .addScaledVector(face.frame.up, tall * face.height)
    .addScaledVector(face.frame.out, lift);
}

// Lays glowing circuit lines over a face: each starts somewhere on it, and
// runs on in short straight pieces, turning square corners. `region`:
// { left, right, bottom, top } as shares of the face, and optionally
// `stride`, how much longer than usual their pieces are. They hang `lift`
// metres off it, so slabs that stand prouder break them up.
export function addCircuits(THREE, glow, random, face, region, count, lift, width) {
  let stride = 1;
  if (region.stride !== undefined) {
    stride = region.stride;
  }
  const { frame } = face;
  for (let line = 0; line < count; line += 1) {
    let across = region.left + random() * (region.right - region.left);
    let tall = region.bottom + random() * random() * (region.top - region.bottom);
    let isUpward = random() < 0.65;
    let along = random() * 40;
    const number = Math.floor(random() * 97);
    const bright = 0.35 + random() * random() * 1.5;
    const lineWidth = width * (0.6 + random() * 0.9);
    const pieces = 3 + Math.floor(random() * 6);
    for (let piece = 0; piece < pieces; piece += 1) {
      const start = pointOnFace(THREE, face, across, tall, lift);
      let sideways = frame.up;
      if (isUpward) {
        tall = tall + (0.02 + random() * 0.11) * stride * Math.sign(random() - 0.3);
        sideways = frame.right;
      } else {
        across = across + (0.015 + random() * 0.09) * stride * Math.sign(random() - 0.5);
      }
      if (across < 0.02 || across > 0.98 || tall < 0.03 || tall > 0.97) {
        break;
      }
      const end = pointOnFace(THREE, face, across, tall, lift);
      glow.pushStrip(start, end, sideways, lineWidth, bright, along, number);
      along = along + start.distanceTo(end);
      isUpward = !isUpward;
    }
  }
}

// What Vex seams and small lights are drawn with (a glow writer's geometry).
// Slow pulses run along each line; as `charge` climbs in a storm the lines
// flare and stutter, each in its own time, and a strike lights them all.
// `power`: { time, charge, flash }, three live uniforms.
export function makeGlowMaterial(THREE, power) {
  const material = new THREE.MeshBasicMaterial({ color: "#ffffff", vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = function addPulse(shader) {
    shader.uniforms.glowTime = power.time;
    shader.uniforms.glowCharge = power.charge;
    shader.uniforms.glowFlash = power.flash;
    shader.vertexShader = [
      "uniform float glowTime;",
      "uniform float glowCharge;",
      "uniform float glowFlash;",
      "varying float glowPower;",
    ].join("\n") + "\n" + shader.vertexShader.replace(
      "#include <fog_vertex>",
      [
        "#include <fog_vertex>",
        "float glowPulse = 0.72 + 0.4 * sin(uv.x * 0.5 - glowTime * 1.3 + uv.y * 2.4);",
        "float glowTick = floor(glowTime * (7.0 + mod(uv.y, 5.0)));",
        "float glowSpark = step(0.62, fract(sin(glowTick * 12.9898 + uv.y * 78.233) * 43758.5453));",
        "glowPower = glowPulse + glowCharge * (0.35 + glowSpark * 2.2) + glowFlash * 2.5;",
      ].join("\n"),
    );
    shader.fragmentShader = "varying float glowPower;\n" + shader.fragmentShader.replace(
      "#include <color_fragment>",
      "#include <color_fragment>\ndiffuseColor.rgb *= glowPower * vec3(1.5, 1.75, 1.6);",
    );
  };
  material.customProgramCacheKey = function cacheKey() {
    return "fishing-vex-glow";
  };
  return material;
}

/* ------------------------------------------------------------------ */
/* Arcs                                                                */
/* ------------------------------------------------------------------ */

// One jagged arc as flat ribbons facing the player: a main channel and a few
// forks, white-hot in the core and cyan in the wide faint band round it.
// `arc`: { start, middle, end (places in the world it runs through, all as far
// from the player as each other), width (metres, of the core), halo (how strong
// the wide band is, 1 when left out) }.
function arcGeometry(THREE, random, arc) {
  const positions = [];
  const colours = [];
  const indices = [];

  // Adds a ribbon `width` metres wide through `points`.
  function pushRibbon(points, width, colour) {
    for (let index = 0; index < points.length; index += 1) {
      const before = points[Math.max(0, index - 1)];
      const after = points[Math.min(points.length - 1, index + 1)];
      const length = Math.max(0.001, Math.hypot(after.x - before.x, after.y - before.y));
      const sideX = -(after.y - before.y) / length;
      const sideY = (after.x - before.x) / length;
      const taper = 0.35 + 0.65 * Math.sin((Math.PI * (index + 0.5)) / points.length);
      const first = positions.length / 3;
      for (const side of [-1, 0, 1]) {
        positions.push(points[index].x + (sideX * side * width * taper) / 2, points[index].y + (sideY * side * width * taper) / 2, points[index].z);
        let light = 0;
        if (side === 0) {
          light = 1;
        }
        colours.push(colour[0] * light, colour[1] * light, colour[2] * light);
      }
      if (index < points.length - 1) {
        indices.push(first, first + 1, first + 4, first, first + 4, first + 3, first + 1, first + 2, first + 5, first + 1, first + 5, first + 4);
      }
    }
  }

  // A jagged line between two places: halved again and again, each new
  // middle knocked aside less than the last.
  function jaggedLine(start, end, sway, splits) {
    let points = [start, end];
    let knock = sway;
    for (let split = 0; split < splits; split += 1) {
      const next = [points[0]];
      for (let index = 1; index < points.length; index += 1) {
        const middle = new THREE.Vector3().addVectors(points[index - 1], points[index]).multiplyScalar(0.5);
        middle.x = middle.x + (random() - 0.5) * knock;
        middle.y = middle.y + (random() - 0.5) * knock;
        next.push(middle, points[index]);
      }
      points = next;
      knock = knock * 0.55;
    }
    return points;
  }

  const { start, middle, end, halo = 1 } = arc;
  const reach = start.distanceTo(end);
  const main = jaggedLine(start, middle, reach * 0.16, 4).concat(jaggedLine(middle, end, reach * 0.16, 4).slice(1));
  const channels = [{ points: main, width: arc.width }];
  for (let fork = 0; fork < 4; fork += 1) {
    const root = main[3 + Math.floor(random() * (main.length - 6))];
    const tip = new THREE.Vector3(root.x + (random() - 0.5) * reach * 0.35, root.y + (random() - 0.65) * reach * 0.3, root.z);
    channels.push({ points: jaggedLine(root, tip, reach * 0.09, 3), width: arc.width * 0.45 });
  }
  for (const channel of channels) {
    pushRibbon(channel.points, channel.width * 5, [0.07 * halo, 0.24 * halo, 0.26 * halo]);
    pushRibbon(channel.points, channel.width, [2.4, 3.0, 3.0]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

// What an arc is drawn with. Its colours are kept from going below zero: at
// the edge of a very thin ribbon a smoothed pixel can land just outside it,
// and its colour would then take light away and leave a black speck.
function makeArcMaterial(THREE) {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  material.onBeforeCompile = function keepLightPositive(shader) {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      "#include <color_fragment>\ndiffuseColor.rgb = clamp(diffuseColor.rgb, 0.0, 3.0);",
    );
  };
  material.customProgramCacheKey = function cacheKey() {
    return "fishing-vex-arc";
  };
  return material;
}

// Hangs the arcs of an electric storm in `context.group`, hidden until they
// are wanted. `arcs` is a list for arcGeometry(): the first `strikeCount` are
// strikes, the rest small crackles. `strikesAtOnce` arcs jump on a strike
// (one when left out), and one more on a bright one. Returns:
//   animate(clockSeconds)   picks the small crackles of this moment
//   setWeather(look)        jumps the strikes, in time with the flash
//                           (`look` as extras.setWeather gets it)
export function addSparks(THREE, context, arcs, { random, strikeCount, strikesAtOnce = 1 }) {
  const strikes = [];
  const crackles = [];
  for (let index = 0; index < arcs.length; index += 1) {
    const material = makeArcMaterial(THREE);
    const mesh = new THREE.Mesh(arcGeometry(THREE, random, arcs[index]), material);
    mesh.visible = false;
    mesh.renderOrder = 4;
    context.group.add(mesh);
    if (index < strikeCount) {
      strikes.push({ mesh, material });
    } else {
      crackles.push({ mesh, material });
    }
  }
  let clock = 0;
  let storminess = 0;
  let strikeNumber = 0;
  let isStriking = false;

  // Each crackle has its own second or so of life, now and then, and stutters.
  function animate(clockSeconds) {
    clock = clockSeconds;
    const tick = Math.floor(clockSeconds * 11);
    for (let index = 0; index < crackles.length; index += 1) {
      const crackle = crackles[index];
      const isAwake = hashNumber(Math.floor(clockSeconds * 1.6 + index * 0.37) + index * 31) < 0.4 * storminess;
      crackle.mesh.visible = clockSeconds > 0 && isAwake && hashNumber(tick + index * 17) < 0.6;
      crackle.material.opacity = 0.4 + 0.6 * hashNumber(tick * 3 + index);
    }
  }

  // Turns a strike into arcs: new ones each time, stuttering as they fade.
  function setWeather(look) {
    storminess = look.storminess;
    const glow = Math.min(1.4, look.lightningGlow);
    if (glow > 0.02 && !isStriking) {
      isStriking = true;
      strikeNumber = strikeNumber + 1;
    } else if (glow <= 0.02) {
      isStriking = false;
    }
    let shownCount = 0;
    if (isStriking) {
      shownCount = strikesAtOnce;
      if (glow > 0.8) {
        shownCount = strikesAtOnce + 1;
      }
    }
    for (let index = 0; index < strikes.length; index += 1) {
      const strike = strikes[index];
      // How many places after this strike's first arc it comes.
      const turn = (index - (strikeNumber % strikes.length) + strikes.length) % strikes.length;
      strike.mesh.visible = turn < shownCount;
      if (strike.mesh.visible) {
        strike.material.opacity = Math.min(1, glow * (0.8 + 0.4 * hashNumber(Math.floor(clock * 24) + index)));
      }
    }
  }

  return { animate, setWeather };
}
