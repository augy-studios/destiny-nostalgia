// Fishing: the poukas of the Pouka Pond (see ponds/neomuna-pouka-pond.js): small creatures
// of dark, polished metal with a round face in six wedges, ringed eyes and broad plated
// wings. Some fly round over the pond and some glide as shadows under the water. They live
// here: nobody catches them.
//
// A wing is not a stiff board: it is bent in the vertex shader as a chain from the body to
// its tip, each part following the one before it a little late, and its back edge later
// than its front, so a beat runs out along it like a ripple. They beat hard to climb and
// then glide, lean into their turns, and bob against each beat (flightAt()).
//
// Nothing in the scene lights them. The metal mirrors a sketch of the room that is written
// into the fragment shader: the daylight behind the player, the gold lights in the
// alcoves, the painted ceiling and the green water.

import { makeShownMaterial } from "../scene-paintings.js";
import { WATER_LEVEL } from "../scene-terrain.js";
import { addSheet, blend, geometryOf, makePile, noLight } from "./neomuna-pouka-pond-shapes.js";

const METAL_DARK = [18, 20, 28];
const METAL_LIT = [40, 48, 60];
const EYE_RING = [64, 206, 240];

// What `flex` holds for a part that isn't a wing: no side, and how much it is metal.
const BODY_FLEX = [0, 0, 0, 1];
const GLOWING_FLEX = [0, 0, 0, 0];

// Where each goes round: the middle of its loop, how far that reaches ([across, up, away]),
// how many turns of it a second (in radians; below 0 is the other way round), its size,
// where it starts, how much of a wobble the loop has, and whether it is under the water.
// The ones in the air go round after each other at the same pace, so they never meet.
const POUKAS = [
  { middle: [-0.4, 4.5, -13.8], reach: [7.6, 0.6, 3.9], speed: 0.22, size: 1, phase: 0.5, wobble: 0.14 },
  { middle: [1.0, 5.2, -14.8], reach: [8.2, 0.7, 3.4], speed: 0.22, size: 0.9, phase: 2.6, wobble: 0.16 },
  { middle: [-0.4, 5.8, -15.6], reach: [6.6, 0.5, 2.8], speed: 0.22, size: 0.78, phase: 4.7, wobble: 0.12 },
  { middle: [-8.6, WATER_LEVEL + 0.045, -13.7], reach: [1.4, 0, 0.9], speed: 0.24, size: 0.9, phase: 1.2, wobble: 0.1, isUnder: true },
  { middle: [7.3, WATER_LEVEL + 0.045, -14.6], reach: [1.3, 0, 1.1], speed: -0.21, size: 1, phase: 3.1, wobble: 0.1, isUnder: true },
];

// Bends the wings and the tail. `flex` is [which side a wing is on, how far out along it,
// how far forward across it, how much it is metal]; `beat` is how far through its beat
// the pouka is, `effort` how hard it beats and `sway` how far its tail swings.
const BEND_CODE = `
  attribute vec4 flex;
  uniform float beat;
  uniform float effort;
  uniform float sway;
  varying vec3 metalNormal;
  varying vec3 metalPlace;
  varying vec3 metalOutward;
  varying vec4 metalFlex;

  // Where a spot of a wing is: joints from the body outward, each bent by the beat as it
  // was a moment before.
  vec3 wingPlace(float side, float outward, float forward) {
    float front = 0.17 + 0.36 * pow(outward, 1.25);
    float back = -0.15 - 0.34 * pow(outward, 1.15);
    float span = 0.72 * outward * (1.0 - 0.1 * outward * sin(forward * 3.14159));
    float late = beat - 0.75 * (1.0 - forward);
    float height = 0.05;
    float reach = 0.09;
    float step = span / 6.0;
    for (int joint = 0; joint < 6; joint += 1) {
      float along = (float(joint) + 0.5) / 6.0 * outward;
      float when = late - along * 2.1;
      float bend = 0.2 - 0.3 * along + effort * (0.44 + 0.85 * along) * sin(when + 0.35 * sin(when));
      bend += 0.09 * along * sin(beat * 0.37 + along * 4.0 + forward * 2.0);
      height += sin(bend) * step;
      reach += cos(bend) * step;
    }
    float sweep = 0.09 * effort * outward * cos(late - outward);
    return vec3(mix(back, front, forward) - sweep, height, side * reach);
  }

  // The body swings from the face back, like a fish's.
  vec3 swayed(vec3 place) {
    float behind = max(0.0, 0.12 - place.x);
    place.z += sway * behind * behind * sin(beat * 0.5 + place.x * 3.0) * 0.7;
    place.y += effort * behind * behind * sin(beat + 0.6 + place.x * 2.5) * 0.45;
    return place;
  }
`;

const BEND_PLACE = `
  vec3 facing = normal;
  metalOutward = vec3(0.0, 0.0, 1.0);
  if (abs(flex.x) > 0.5) {
    float small = 0.04;
    transformed = wingPlace(flex.x, flex.y, flex.z);
    vec3 acrossWing = wingPlace(flex.x, flex.y, flex.z + small) - transformed;
    vec3 alongWing = wingPlace(flex.x, flex.y + small, flex.z) - transformed;
    facing = normalize(cross(alongWing, acrossWing)) * flex.x;
    metalOutward = normalize(alongWing);
  } else {
    transformed = swayed(transformed);
  }
  metalNormal = mat3(modelMatrix) * facing;
  metalOutward = mat3(modelMatrix) * metalOutward;
  metalPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;
  metalFlex = flex;
`;

const METAL_CODE = `
  varying vec3 metalNormal;
  varying vec3 metalPlace;
  varying vec3 metalOutward;
  varying vec4 metalFlex;

  // What is seen of the room in the direction \`toward\`.
  vec3 roomSeen(vec3 toward) {
    // The water below, with light rippling on it, the dark walls and the painted ceiling.
    float ripple = 0.5 + 0.5 * sin(toward.x * 11.0 + 2.0 * sin(toward.z * 7.0));
    vec3 water = vec3(0.014, 0.032, 0.038) + vec3(0.1, 0.2, 0.23) * pow(ripple, 5.0);
    vec3 seen = mix(water, vec3(0.012, 0.012, 0.022), smoothstep(-0.5, -0.05, toward.y));
    float panel = smoothstep(0.35, 0.65, 0.5 + 0.5 * sin(toward.x * 9.0) * sin(toward.z * 9.0));
    seen = mix(seen, mix(vec3(0.03, 0.04, 0.048), vec3(0.16, 0.2, 0.22), panel), smoothstep(0.2, 0.6, toward.y));
    // Daylight from high behind the player, soft at the edges and very bright within.
    float day = max(0.0, dot(toward, normalize(vec3(-0.25, 0.6, 0.76))));
    seen += vec3(0.8, 0.82, 1.0) * (0.34 * pow(day, 5.0) + 3.4 * smoothstep(0.93, 0.98, day));
    // The blue glow of the lit water at the player's feet.
    float glow = max(0.0, dot(toward, normalize(vec3(0.3, -0.2, 0.9))));
    seen += vec3(0.1, 0.72, 1.0) * (0.16 * pow(glow, 3.0) + 0.9 * pow(glow, 22.0));
    // The gold lights along the alcoves, left and right.
    float level = (toward.y - 0.2) / 0.07;
    seen += vec3(1.5, 0.78, 0.26) * exp(-level * level) * smoothstep(0.35, 0.7, abs(toward.x));
    // The pale panel with the waterfall.
    seen += vec3(0.3, 0.27, 0.38) * pow(max(0.0, -toward.z), 9.0);
    return seen;
  }

  // A number from 0 to 1 that belongs to one plate.
  float plateNumber(vec2 plate) {
    return fract(sin(dot(plate, vec2(12.7, 78.2))) * 43758.5);
  }

  // The polished metal: \`paint\` is its own colour.
  vec3 metalSeen(vec3 paint) {
    vec3 toEye = normalize(cameraPosition - metalPlace);
    vec3 facing = normalize(metalNormal);
    if (dot(facing, toEye) < 0.0) {
      facing = -facing;
    }
    vec3 outward = normalize(metalOutward);
    float seam = 0.0;
    float edge = 0.0;
    if (abs(metalFlex.x) > 0.5) {
      // Overlapping plates in rows across the wing, each tipped its own way.
      vec2 grid = vec2(metalFlex.z * 6.0, metalFlex.y * 14.0);
      grid.x += 0.5 * mod(floor(grid.y), 2.0);
      vec2 within = fract(grid);
      vec2 blur = fwidth(vec2(metalFlex.z * 6.0, metalFlex.y * 14.0));
      float clear = 1.0 - smoothstep(0.25, 0.7, max(blur.x, blur.y));
      float tilt = plateNumber(floor(grid)) - 0.5;
      facing = normalize(facing + clear * (outward * (0.26 * (within.y - 0.5) + 0.09 * tilt) + cross(facing, outward) * (0.12 * (within.x - 0.5) + 0.12 * tilt)));
      seam = clear * (1.0 - smoothstep(0.0, 0.1 + blur.y, within.y)) + clear * 0.5 * (1.0 - smoothstep(0.0, 0.05 + blur.x, within.x));
      // The rolled rim round the wing.
      float rim = min(metalFlex.z, min(1.0 - metalFlex.z, (1.0 - metalFlex.y) * 1.3));
      edge = 1.0 - smoothstep(0.0, 0.045 + fwidth(rim), rim);
    }
    float square = clamp(dot(facing, toEye), 0.0, 1.0);
    float glance = pow(1.0 - square, 4.0);
    vec3 mirror = roomSeen(reflect(-toEye, facing));
    // Blue where it faces you, turning violet as it turns away.
    vec3 tint = mix(vec3(0.66, 0.78, 0.92), vec3(0.84, 0.76, 0.94), 1.0 - square);
    tint = mix(tint, vec3(1.0), glance);
    vec3 seen = paint * (0.5 + 0.7 * max(0.0, facing.y)) * (1.0 - 0.75 * min(1.0, seam));
    seen += mirror * tint * (0.8 + 0.2 * glance) * (1.0 - 0.45 * min(1.0, seam));
    seen += edge * (vec3(1.0, 0.72, 0.42) * min(1.0, 1.4 * dot(mirror, vec3(0.4))) + vec3(0.1, 0.085, 0.065));
    // The brightest parts run into white instead of being cut off.
    return seen / (1.0 + 0.45 * max(seen.r, max(seen.g, seen.b)));
  }
`;

// Adds a sheet to `pile`, all of it with the same light as painted, and `flexAt(columnShare,
// rowShare)` of each corner to `flexes`.
function addPart(pile, flexes, columns, rows, pointAt, flexAt) {
  addSheet(pile, columns, rows, pointAt, noLight);
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      flexes.push(...flexAt(column / columns, row / rows));
    }
  }
}

// Gives every corner of a part the same `flex`.
function always(flex) {
  return function sameEverywhere() {
    return flex;
  };
}

// The face: a flat round plate tipped up a little, cut into six wedges round a metal
// ridge, with a ringed eye in each.
function addFace(pile, flexes) {
  // A spot on the face, `radius` from its middle, `turn` round it and `lift` in front.
  function onFace(radius, turn, lift) {
    return [0.27 + lift - Math.sin(turn) * radius * 0.3, 0.01 + Math.sin(turn) * radius, Math.cos(turn) * radius];
  }
  addPart(pile, flexes, 24, 1, function onPlate(columnShare, rowShare) {
    return { place: onFace(0.2 * rowShare, columnShare * Math.PI * 2, 0), spot: [0, 0], colour: [12, 15, 21] };
  }, always(BODY_FLEX));
  for (let wedge = 0; wedge < 6; wedge += 1) {
    const middle = ((wedge + 0.5) / 6) * Math.PI * 2;
    addPart(pile, flexes, 3, 1, function onWedge(columnShare, rowShare) {
      return { place: onFace(0.035 + 0.155 * rowShare, middle + (columnShare - 0.5) * 0.92, 0.012), spot: [0, 0], colour: blend([40, 52, 62], [48, 78, 92], rowShare) };
    }, always(BODY_FLEX));
    const eye = onFace(0.125, middle, 0.02);
    for (const ring of [[0.03, 0, EYE_RING], [0.022, 0.004, [34, 62, 74]]]) {
      addPart(pile, flexes, 14, 1, function onEye(columnShare, rowShare) {
        const around = columnShare * Math.PI * 2;
        return { place: [eye[0] + ring[1] - Math.sin(around) * ring[0] * rowShare * 0.3, eye[1] + Math.sin(around) * ring[0] * rowShare, eye[2] + Math.cos(around) * ring[0] * rowShare], spot: [0, 0], colour: ring[2] };
      }, always(GLOWING_FLEX));
    }
  }
  addPart(pile, flexes, 2, 4, function onRidge(columnShare, rowShare) {
    const height = (rowShare - 0.5) * 0.34;
    return { place: [0.29 - height * 0.3 + 0.03 * Math.sin(columnShare * Math.PI), 0.01 + height, (columnShare - 0.5) * 0.045], spot: [0, 0], colour: METAL_LIT };
  }, always(BODY_FLEX));
}

// One pouka, its face toward +x: a stout tapered body, the face, two long tail fins and the
// wings, which the shader puts in place.
function poukaGeometry(THREE, wingRows) {
  const pile = makePile();
  const flexes = [];
  const outline = [[-0.46, 0.012], [-0.32, 0.05], [-0.14, 0.11], [0.06, 0.155], [0.2, 0.185], [0.27, 0.2]];
  addPart(pile, flexes, 18, outline.length - 1, function onBody(columnShare, rowShare) {
    const [x, radius] = outline[Math.round(rowShare * (outline.length - 1))];
    const turn = columnShare * Math.PI * 2;
    return { place: [x - Math.sin(turn) * radius * 0.3 * rowShare, 0.01 + Math.sin(turn) * radius, Math.cos(turn) * radius], spot: [0, 0], colour: blend(METAL_DARK, METAL_LIT, 0.2 + 0.4 * rowShare) };
  }, always(BODY_FLEX));
  addFace(pile, flexes);
  for (const side of [-1, 1]) {
    // A broad blade: narrow where it starts, widest past the middle, and pointed.
    addPart(pile, flexes, 3, 6, function onTail(columnShare, rowShare) {
      const width = 0.06 + 0.24 * Math.sin(Math.pow(rowShare, 1.2) * Math.PI) * (1 - 0.2 * rowShare);
      return { place: [-0.22 - rowShare * 0.56, 0.02 + 0.07 * Math.sin(columnShare * Math.PI) - rowShare * 0.04, side * (0.03 + rowShare * 0.26 + (columnShare - 0.4) * width)], spot: [0, 0], colour: blend(METAL_DARK, METAL_LIT, 0.2 + 0.5 * columnShare) };
    }, always(BODY_FLEX));
    addPart(pile, flexes, 6, wingRows, function onWing(columnShare, rowShare) {
      // About where it is with the wings out flat, for the size of the whole.
      return { place: [columnShare - 0.5, 0, side * rowShare * 0.8], spot: [0, 0], colour: blend(METAL_DARK, METAL_LIT, 0.15 + 0.4 * columnShare) };
    }, function flexOfWing(columnShare, rowShare) {
      return [side, rowShare, columnShare, 1];
    });
  }
  const geometry = geometryOf(THREE, pile);
  geometry.setAttribute("flex", new THREE.BufferAttribute(new Float32Array(flexes), 4));
  geometry.computeVertexNormals();
  return geometry;
}

// The material of one pouka, with its own `bends` (the uniforms of BEND_CODE). The ones
// under the water are only shadows and mirror nothing.
function poukaMaterial(THREE, settings, day, bends, isUnder) {
  const options = { vertexColors: true, side: THREE.DoubleSide };
  if (isUnder) {
    Object.assign(options, { color: "#4d7a7c", transparent: true, opacity: 0.8, depthWrite: false });
  }
  const material = makeShownMaterial(THREE, settings, day, 0.06, options);
  const showAsPainted = material.onBeforeCompile;
  material.onBeforeCompile = function bendAndShine(shader) {
    showAsPainted(shader);
    Object.assign(shader.uniforms, bends);
    shader.vertexShader = BEND_CODE + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n" + BEND_PLACE);
    if (!isUnder) {
      shader.fragmentShader = METAL_CODE + shader.fragmentShader.replace("#include <opaque_fragment>", "if (metalFlex.w > 0.5) { outgoingLight = metalSeen(outgoingLight); }\n#include <opaque_fragment>");
    }
  };
  material.customProgramCacheKey = function cacheKey() {
    return "pouka-" + isUnder + "-" + settings.exposure;
  };
  return material;
}

// Where a pouka is on its loop at `time` seconds.
function placeAt(pouka, time, place) {
  const { middle, reach, speed, phase, wobble } = pouka;
  // It loses speed as it climbs and gains it as it sinks.
  const even = phase + time * speed;
  const turn = even - 0.22 * Math.sin(even * 2 + phase);
  const wide = 1 + wobble * Math.sin(turn * 2 + phase * 3);
  place.set(
    middle[0] + Math.cos(turn) * reach[0] * wide,
    middle[1] + reach[1] * (0.75 * Math.sin(turn * 2 + phase) + 0.25 * Math.sin(turn * 5 + phase * 2)),
    middle[2] + Math.sin(turn) * reach[2] * (1 + wobble * Math.cos(turn * 3 + phase)),
  );
}

// Adds the poukas. Returns move(clock), which puts them where they are at `clock` seconds.
export function addPoukas(THREE, context, day) {
  const { group, settings, quality } = context;
  let wingRows = 10;
  if (quality === "low") {
    wingRows = 6;
  }
  const geometry = poukaGeometry(THREE, wingRows);
  const swimmers = [];
  for (const pouka of POUKAS) {
    const isUnder = pouka.isUnder === true;
    const bends = { beat: { value: 0 }, effort: { value: 0 }, sway: { value: 0.5 } };
    const mesh = new THREE.Mesh(geometry, poukaMaterial(THREE, settings, day, bends, isUnder));
    mesh.scale.setScalar(pouka.size);
    if (isUnder) {
      mesh.scale.y = pouka.size * 0.02;
    }
    mesh.rotation.order = "YZX";
    // The shader moves the wings outside the shape that the renderer knows about.
    mesh.frustumCulled = false;
    mesh.renderOrder = 0.93;
    group.add(mesh);
    swimmers.push({ pouka, mesh, bends, isUnder });
  }
  const before = new THREE.Vector3();
  const here = new THREE.Vector3();
  const after = new THREE.Vector3();

  // Turns one the way it flies, leaning into its bend, and beats its wings.
  function fly({ pouka, mesh, bends, isUnder }, clock) {
    const moment = 0.25;
    placeAt(pouka, clock - moment, before);
    placeAt(pouka, clock, here);
    placeAt(pouka, clock + moment, after);
    const speedX = (after.x - before.x) / (2 * moment);
    const speedY = (after.y - before.y) / (2 * moment);
    const speedZ = (after.z - before.z) / (2 * moment);
    const heading = Math.atan2(-speedZ, speedX);
    // A few quick beats, then a glide. The beat's own speed goes up and down with it, so
    // it never jumps.
    const bout = clock * 0.62 + pouka.phase * 2;
    const beat = clock * 5.2 + 2.6 * Math.sin(bout) + pouka.phase * 5;
    const pull = 0.5 + 0.5 * Math.cos(bout);
    const effort = Math.min(1, Math.max(0.12, 0.12 + 0.78 * pull * pull + speedY * 0.5));
    bends.beat.value = beat;
    bends.effort.value = effort;
    mesh.position.copy(here);
    if (isUnder) {
      bends.effort.value = effort * 0.7;
      mesh.rotation.set(0, heading, 0);
      return;
    }
    // Pushed up by each beat down, and sinking between them.
    mesh.position.y += Math.sin(beat + 2.15) * 0.085 * effort * pouka.size;
    const pushX = (after.x - 2 * here.x + before.x) / (moment * moment);
    const pushZ = (after.z - 2 * here.z + before.z) / (moment * moment);
    const toTheRight = pushX * Math.sin(heading) + pushZ * Math.cos(heading);
    const lean = Math.max(-0.95, Math.min(0.95, toTheRight * 0.95));
    const climb = Math.atan2(speedY, Math.hypot(speedX, speedZ));
    mesh.rotation.set(lean, heading, climb * 0.8 + 0.1 * effort + 0.05 * effort * Math.sin(beat - 2.56));
  }

  return function move(clock) {
    for (const swimmer of swimmers) {
      fly(swimmer, clock);
    }
  };
}
