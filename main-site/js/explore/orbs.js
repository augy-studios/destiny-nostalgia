// orbs.js: everybody you can see in Explore. Draws each person as a small
// glowing orb with the light it throws on the water or ground, a trail when it
// flies fast, and their name and speech bubble over it. It also makes your own
// glow along the bottom edge of the view, because you never see your own orb.
//
// All orbs are drawn with four calls: cores, halos, pools of light, trails.
// The shader texts are in orbs-shaders.js. Nothing here is made anew each
// frame but the few texts that place the names.

import { COLOURS, readColour } from "./colours.js";
import { BUBBLE_SECONDS, CLOSE_ORB_DISTANCE, CLOSE_ORB_SHARE, NAMES_SHOWN_MOST, ORB_SEEN_DISTANCE } from "./limits.js";
import {
  CORE_FRAGMENT, CORE_VERTEX, HALO_FRAGMENT, HALO_VERTEX, POOL_FRAGMENT, POOL_VERTEX, TRAIL_FRAGMENT, TRAIL_VERTEX,
} from "./orbs-shaders.js";

// The id to place() your own orb with. It only lights the water or ground.
export const OWN_ID = "own";

// 7 strangers and 7 party members, with room for some who are fading out.
const SLOTS = 20;
const FADE_SECONDS = 0.4;
// A trail is a chain of places, this many seconds apart.
const TRAIL_POINTS = 12;
const TRAIL_STEP_SECONDS = 0.035;
const TRAIL_SPEED_LEAST = 4;
const TRAIL_SPEED_FULL = 10;
// Names fade out over this distance; party members' names stay.
const NAME_FADE_START = 45;
const NAME_FADE_END = 70;
// The clock of the shaders starts again after this, so its numbers stay exact.
const CLOCK_SECONDS = 3600;

/** A smooth step from 0 to 1 between two values. */
function smoothBetween(low, high, value) {
  const share = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return share * share * (3 - 2 * share);
}

/** A number from 0 to 1 that is always the same for the same id. */
function numberFor(id) {
  let sum = 7;
  for (let index = 0; index < id.length; index += 1) {
    sum = (sum * 31 + id.charCodeAt(index)) % 9973;
  }
  return sum / 9973;
}

/** The HTML over one orb: the name and, above it, what they just said. */
function createLabel(layer) {
  const element = document.createElement("div");
  element.className = "explore-name";
  element.setAttribute("aria-hidden", "true");
  element.style.cssText = "position:absolute;left:0;top:0;pointer-events:none;will-change:transform;display:none;flex-direction:column;align-items:center;";
  const bubble = document.createElement("span");
  bubble.className = "explore-bubble";
  bubble.hidden = true;
  const text = document.createElement("span");
  text.className = "explore-name-text";
  element.append(bubble, text);
  layer.append(element);
  return { element, bubble, text };
}

/** Everything kept about one person. */
function createPerson(id, layer) {
  return {
    id,
    seed: numberFor(id),
    colour: 0,
    isParty: false,
    isHere: true,
    isLeaving: false,
    isPlaced: false,
    // Where they are, and the surface under them.
    x: 0,
    y: 0,
    z: 0,
    spotShare: 0,
    speed: 0,
    fade: 0,
    share: 0,
    distance: 0,
    surface: 0,
    surfaceKind: 0,
    slopeX: 0,
    slopeZ: 0,
    // The trail: places as x, y, z, the newest first.
    trail: new Float64Array(TRAIL_POINTS * 3),
    trailCount: 0,
    trailClock: 0,
    trailStrength: 0,
    label: createLabel(layer),
    // When the bubble goes, by performance.now(); 0 without one.
    bubbleEndsAt: 0,
    screenX: 0,
    screenY: 0,
    screenRadius: 0,
    isOnScreen: false,
    writtenTransform: "",
    writtenOpacity: "",
    writtenRank: -1,
  };
}

/**
 * Makes the orbs in `scene`, and their names in `layer`, an element that lies
 * exactly over the canvas. `hasGlowPass` says that the picture gets a glow of
 * its own afterwards; without it the halos are drawn larger. `groundAt(x, z,
 * nearY)` gives { height, kind } as in flight.js, or null for no light on the
 * ground. Each frame: place() everybody, then update(deltaSeconds, camera).
 */
export function createOrbs(THREE, { scene, layer, quality = "medium", hasGlowPass = false, isMotionReduced = false, groundAt = null }) {
  const people = new Map();
  // Everybody drawn in this frame, the farthest first.
  const drawn = [];
  const own = { colour: 6, isInWater: false, isPlaced: false, isHidden: false, x: 0, y: 0, z: 0, surface: 0, surfaceKind: 0, slopeX: 0, slopeZ: 0 };
  let areNamesShown = true;
  let isStill = isMotionReduced;
  let currentQuality = quality;
  let isGlowAdded = hasGlowPass;
  let seconds = 0;
  let nearest = Infinity;
  let layerWidth = layer.clientWidth;
  let layerHeight = layer.clientHeight;

  const inView = new THREE.Vector3();
  const turnBack = new THREE.Quaternion();
  const uniforms = {
    uSeconds: { value: 0 },
    uMotion: { value: 1 },
    uOrigin: { value: new THREE.Vector3() },
    uSize: { value: 1 },
    uStrength: { value: 1 },
  };

  /* ---- Meshes ---------------------------------------------------------- */

  // The three instanced meshes read the same numbers, so they are sent once.
  // One place more than there are orbs: the last one is your own light.
  const placeShare = new THREE.InstancedBufferAttribute(new Float32Array((SLOTS + 1) * 4), 4);
  const look = new THREE.InstancedBufferAttribute(new Float32Array((SLOTS + 1) * 4), 4);
  const ground = new THREE.InstancedBufferAttribute(new Float32Array((SLOTS + 1) * 4), 4);
  placeShare.setUsage(THREE.DynamicDrawUsage);
  look.setUsage(THREE.DynamicDrawUsage);
  ground.setUsage(THREE.DynamicDrawUsage);

  /** Turns a plain shape into an instanced one that reads the shared numbers. */
  function instanced(shape) {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex(shape.index);
    geometry.setAttribute("position", shape.attributes.position);
    geometry.setAttribute("normal", shape.attributes.normal);
    geometry.setAttribute("placeShare", placeShare);
    geometry.setAttribute("look", look);
    geometry.setAttribute("ground", ground);
    geometry.instanceCount = 0;
    return geometry;
  }

  /** A material for see-through light: what it adds, and how much it covers. */
  function lightMaterial(vertexShader, fragmentShader) {
    return new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      defines: {},
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      premultipliedAlpha: true,
      side: THREE.DoubleSide,
    });
  }

  const coreMaterial = new THREE.ShaderMaterial({ vertexShader: CORE_VERTEX, fragmentShader: CORE_FRAGMENT, uniforms });
  const haloMaterial = lightMaterial(HALO_VERTEX, HALO_FRAGMENT);
  const poolMaterial = lightMaterial(POOL_VERTEX, POOL_FRAGMENT);
  const trailMaterial = lightMaterial(TRAIL_VERTEX, TRAIL_FRAGMENT);

  const coreGeometry = instanced(new THREE.SphereGeometry(1, 16, 12));
  const haloGeometry = instanced(new THREE.PlaneGeometry(2, 2));
  const poolGeometry = instanced(new THREE.PlaneGeometry(2, 2));

  const trailPlaces = new THREE.BufferAttribute(new Float32Array(SLOTS * TRAIL_POINTS * 2 * 3), 3);
  const trailTones = new THREE.BufferAttribute(new Float32Array(SLOTS * TRAIL_POINTS * 2 * 4), 4);
  trailPlaces.setUsage(THREE.DynamicDrawUsage);
  trailTones.setUsage(THREE.DynamicDrawUsage);
  const trailGeometry = new THREE.BufferGeometry();
  trailGeometry.setAttribute("position", trailPlaces);
  trailGeometry.setAttribute("tone", trailTones);
  trailGeometry.setIndex(trailIndex());
  trailGeometry.setDrawRange(0, 0);

  const cores = addMesh(coreGeometry, coreMaterial, 0);
  const pools = addMesh(poolGeometry, poolMaterial, 4.8);
  const trails = addMesh(trailGeometry, trailMaterial, 4.9);
  const halos = addMesh(haloGeometry, haloMaterial, 5);

  /** The triangles of every trail: a strip of squares along each chain. */
  function trailIndex() {
    const index = [];
    for (let slot = 0; slot < SLOTS; slot += 1) {
      for (let point = 0; point < TRAIL_POINTS - 1; point += 1) {
        const corner = (slot * TRAIL_POINTS + point) * 2;
        index.push(corner, corner + 1, corner + 2, corner + 2, corner + 1, corner + 3);
      }
    }
    return index;
  }

  /** Puts one mesh in the scene. Its places come from the shader, so it is never culled. */
  function addMesh(geometry, material, order) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    mesh.matrixAutoUpdate = false;
    mesh.visible = false;
    mesh.name = "explore-orbs";
    scene.add(mesh);
    return mesh;
  }

  /** Sets what depends on quality and reduced motion. */
  function applyLook() {
    const isSimple = currentQuality === "low";
    for (const material of [haloMaterial, poolMaterial]) {
      const hadDetail = material.defines.HAS_DETAIL !== undefined;
      if (hadDetail === isSimple) {
        material.defines = {};
        if (!isSimple) {
          material.defines.HAS_DETAIL = "";
        }
        material.needsUpdate = true;
      }
    }
    uniforms.uSize.value = 1;
    uniforms.uStrength.value = 1;
    if (!isGlowAdded) {
      uniforms.uSize.value = 1.25;
      uniforms.uStrength.value = 1.15;
    }
    uniforms.uMotion.value = 1;
    if (isStill) {
      uniforms.uMotion.value = 0;
    }
    ownGlow.style.animation = "none";
    if (!isStill) {
      ownGlow.style.animation = "";
    }
  }

  /* ---- Your own glow --------------------------------------------------- */

  const ownGlow = document.createElement("div");
  ownGlow.className = "explore-own-glow";
  ownGlow.setAttribute("aria-hidden", "true");
  layer.prepend(ownGlow);

  /** A CSS light at the bottom edge that dies away without a visible rim. */
  function softLight(hex, middle, width) {
    return "radial-gradient(ellipse " + width + "% 100% at " + middle + "% 100%, " + hex + " 0%, " + hex + "a8 18%, " + hex + "5c 38%, "
      + hex + "24 60%, " + hex + "0a 80%, " + hex + "00 100%)";
  }

  /** Paints your own glow: low and soft along the bottom edge of the view. */
  function paintOwnGlow() {
    const colour = COLOURS[own.colour];
    let strength = 0.3;
    if (own.isInWater) {
      strength = 0.42;
    }
    let paint = softLight(colour.hex, 50, 62);
    if (colour.id === "prismatic") {
      paint = softLight("#ff7ac8", 30, 44) + ", " + softLight("#7f8cff", 70, 44) + ", " + softLight("#c07bff", 50, 40);
    }
    ownGlow.style.cssText = "position:absolute;left:0;right:0;bottom:0;pointer-events:none;mix-blend-mode:screen;transition:opacity 0.5s;"
      + "height:12%;opacity:" + strength + ";background:" + paint + ";";
    if (isStill) {
      ownGlow.style.transition = "none";
      ownGlow.style.animation = "none";
    }
  }

  /* ---- People ---------------------------------------------------------- */

  /** Takes somebody's HTML away and forgets them. */
  function removePerson(person) {
    person.label.element.remove();
    people.delete(person.id);
  }

  /** Says who is here: [{ id, name, colour, isParty, isHere }]. Whoever is missing fades out. */
  function setPeople(list) {
    for (const person of people.values()) {
      person.isLeaving = true;
    }
    for (const entry of list) {
      let person = people.get(entry.id);
      if (!person) {
        person = createPerson(entry.id, layer);
        people.set(entry.id, person);
      }
      person.isLeaving = false;
      person.colour = readColour(entry.colour);
      person.isParty = entry.isParty;
      person.isHere = entry.isHere;
      let name = entry.name;
      if (!name) {
        name = "Another Guardian";
      }
      person.label.text.textContent = name;
      person.label.element.classList.toggle("is-party", entry.isParty);
      person.label.element.style.setProperty("--orb-colour", COLOURS[person.colour].hex);
    }
  }

  /** Puts somebody somewhere: { x, y, z, share, speed }, or null to hide them. */
  function place(id, spot) {
    let target = own;
    if (id !== OWN_ID) {
      target = people.get(id);
    }
    if (!target) {
      return;
    }
    if (!spot) {
      target.isPlaced = false;
      return;
    }
    target.isPlaced = true;
    target.x = spot.x;
    target.y = spot.y;
    target.z = spot.z;
    if (target === own) {
      return;
    }
    target.spotShare = 1;
    if (Number.isFinite(spot.share)) {
      target.spotShare = spot.share;
    }
    target.speed = 0;
    if (Number.isFinite(spot.speed)) {
      target.speed = spot.speed;
    }
  }

  /** Shows a speech bubble over somebody for a few seconds. Without words it takes theirs away. */
  function say(id, text) {
    const person = people.get(id);
    if (!person) {
      return;
    }
    person.label.bubble.textContent = text;
    if (text === "") {
      person.label.bubble.hidden = true;
      person.bubbleEndsAt = 0;
      return;
    }
    person.label.bubble.hidden = false;
    person.bubbleEndsAt = performance.now() + BUBBLE_SECONDS * 1000;
  }

  /** Your own colour, and whether you're in the water (then you glow a little more). */
  function setOwn({ colour, isInWater }) {
    const index = readColour(colour);
    if (index === own.colour && isInWater === own.isInWater) {
      return;
    }
    own.colour = index;
    own.isInWater = isInWater;
    paintOwnGlow();
  }

  /* ---- Each frame ------------------------------------------------------ */

  /** Finds the surface under an orb and how it slopes, for its light. */
  function findSurface(target) {
    target.surfaceKind = 0;
    if (!groundAt || !target.isPlaced) {
      return;
    }
    const middle = groundAt(target.x, target.z, target.y);
    const kind = middle.kind;
    const height = middle.height;
    if (kind === "none" || target.y - height > 8 || target.y - height < -0.8) {
      return;
    }
    target.surface = height;
    target.slopeX = 0;
    target.slopeZ = 0;
    if (kind === "water") {
      target.surfaceKind = 2;
      return;
    }
    target.surfaceKind = 1;
    // Only near the eye is a slope worth two more looks at the ground.
    if (target === own || target.distance < 30) {
      target.slopeX = slopeTowards(target, 0.5, 0, height);
      target.slopeZ = slopeTowards(target, 0, 0.5, height);
    }
  }

  /** How steeply the land rises half a metre further on; 0 at an edge or step. */
  function slopeTowards(target, stepX, stepZ, height) {
    const beside = groundAt(target.x + stepX, target.z + stepZ, target.y);
    if (beside.kind !== "land") {
      return 0;
    }
    const slope = (beside.height - height) / 0.5;
    if (Math.abs(slope) > 1) {
      return 0;
    }
    return slope;
  }

  /** Writes one orb's numbers to the place `index` of the shared buffers. */
  function writeInstance(index, target, share, seed, party, isOwn, eye) {
    const start = index * 4;
    placeShare.array[start] = target.x - eye.x;
    placeShare.array[start + 1] = target.y - eye.y;
    placeShare.array[start + 2] = target.z - eye.z;
    placeShare.array[start + 3] = share;
    look.array[start] = target.colour;
    look.array[start + 1] = party;
    look.array[start + 2] = seed;
    look.array[start + 3] = isOwn;
    ground.array[start] = target.surface - target.y;
    ground.array[start + 1] = target.surfaceKind;
    ground.array[start + 2] = target.slopeX;
    ground.array[start + 3] = target.slopeZ;
  }

  /** Moves a person's trail on, and works out how strong it is. */
  function moveTrail(person, delta) {
    const trail = person.trail;
    const jump = Math.hypot(person.x - trail[0], person.y - trail[1], person.z - trail[2]);
    if (person.trailCount === 0 || person.share <= 0.02 || jump > Math.max(3, person.speed * delta * 4)) {
      // New here, or put somewhere else: begin again, or a line would be
      // drawn across the whole map.
      for (let point = 0; point < TRAIL_POINTS; point += 1) {
        trail[point * 3] = person.x;
        trail[point * 3 + 1] = person.y;
        trail[point * 3 + 2] = person.z;
      }
      person.trailCount = TRAIL_POINTS;
      person.trailStrength = 0;
      return;
    }
    person.trailClock += delta;
    if (person.trailClock >= TRAIL_STEP_SECONDS) {
      person.trailClock = Math.min(person.trailClock - TRAIL_STEP_SECONDS, TRAIL_STEP_SECONDS);
      trail.copyWithin(3, 0, (TRAIL_POINTS - 1) * 3);
    }
    trail[0] = person.x;
    trail[1] = person.y;
    trail[2] = person.z;
    const wanted = smoothBetween(TRAIL_SPEED_LEAST, TRAIL_SPEED_FULL, person.speed);
    person.trailStrength += (wanted - person.trailStrength) * (1 - Math.exp(-delta / 0.18));
  }

  /** Writes one trail as a ribbon that faces the eye. */
  function writeTrail(slot, person, eye) {
    const trail = person.trail;
    const strength = person.trailStrength * person.share;
    // Between two steps of the chain the tail end slides along, so it
    // doesn't twitch.
    const slide = person.trailClock / TRAIL_STEP_SECONDS;
    for (let point = 0; point < TRAIL_POINTS; point += 1) {
      const here = point * 3;
      const before = Math.max(0, point - 1) * 3;
      const after = Math.min(TRAIL_POINTS - 1, point + 1) * 3;
      const x = trail[here] - eye.x;
      const y = trail[here + 1] - eye.y;
      const z = trail[here + 2] - eye.z;
      const alongX = trail[before] - trail[after];
      const alongY = trail[before + 1] - trail[after + 1];
      const alongZ = trail[before + 2] - trail[after + 2];
      // Across the ribbon: at right angles to its way and to your look at it.
      let acrossX = alongY * z - alongZ * y;
      let acrossY = alongZ * x - alongX * z;
      let acrossZ = alongX * y - alongY * x;
      const length = Math.hypot(acrossX, acrossY, acrossZ);
      const age = Math.max(0, point - 1 + slide) / (TRAIL_POINTS - 1);
      const left = Math.max(0, 1 - age);
      let width = 0;
      if (length > 0.000001) {
        width = Math.max(0.1 * left, person.distance * 0.0012 * left) / length;
      }
      acrossX *= width;
      acrossY *= width;
      acrossZ *= width;
      const corner = (slot * TRAIL_POINTS + point) * 2;
      const first = corner * 3;
      trailPlaces.array[first] = x + acrossX;
      trailPlaces.array[first + 1] = y + acrossY;
      trailPlaces.array[first + 2] = z + acrossZ;
      trailPlaces.array[first + 3] = x - acrossX;
      trailPlaces.array[first + 4] = y - acrossY;
      trailPlaces.array[first + 5] = z - acrossZ;
      const tone = corner * 4;
      const brightness = strength * left * left;
      trailTones.array[tone] = person.colour;
      trailTones.array[tone + 1] = person.seed;
      trailTones.array[tone + 2] = brightness;
      trailTones.array[tone + 3] = -1;
      trailTones.array[tone + 4] = person.colour;
      trailTones.array[tone + 5] = person.seed;
      trailTones.array[tone + 6] = brightness;
      trailTones.array[tone + 7] = 1;
    }
  }

  /** Puts a person's name and bubble over their orb. `rank` 0 is the nearest. */
  function placeLabel(person, rank, camera, eye) {
    const label = person.label;
    inView.set(person.x - eye.x, person.y - eye.y, person.z - eye.z).applyQuaternion(turnBack);
    const matrix = camera.projectionMatrix.elements;
    person.isOnScreen = inView.z < -0.1;
    if (person.isOnScreen) {
      const across = (matrix[0] * inView.x + matrix[8] * inView.z) / -inView.z;
      const up = (matrix[5] * inView.y + matrix[9] * inView.z) / -inView.z;
      person.screenX = (across * 0.5 + 0.5) * layerWidth;
      person.screenY = (0.5 - up * 0.5) * layerHeight;
      person.screenRadius = matrix[5] * 0.3 / -inView.z * layerHeight * 0.5;
      person.isOnScreen = Math.abs(across) < 1.15 && Math.abs(up) < 1.15;
    }
    let opacity = Math.min(1, person.share * 1.4);
    if (!person.isParty) {
      opacity *= 1 - smoothBetween(NAME_FADE_START, NAME_FADE_END, person.distance);
    }
    const hasWords = areNamesShown || person.bubbleEndsAt > 0;
    if (!person.isOnScreen || rank >= NAMES_SHOWN_MOST || opacity < 0.02 || !hasWords) {
      hideLabel(person);
      return;
    }
    label.text.hidden = !areNamesShown;
    const left = Math.round(person.screenX * 2) / 2;
    // A party member's ring is wider than the orb: the name goes over it.
    let lift = 1.25;
    if (person.isParty) {
      lift = 1.55;
    }
    const top = Math.round((person.screenY - Math.max(12, person.screenRadius * lift)) * 2) / 2;
    const transform = "translate(" + left + "px," + top + "px) translate(-50%,-100%)";
    if (transform !== person.writtenTransform) {
      person.writtenTransform = transform;
      label.element.style.transform = transform;
    }
    const written = opacity.toFixed(2);
    if (written !== person.writtenOpacity) {
      person.writtenOpacity = written;
      label.element.style.opacity = written;
    }
    if (rank !== person.writtenRank) {
      // Nearer names lie over farther ones.
      person.writtenRank = rank;
      label.element.style.zIndex = String(NAMES_SHOWN_MOST - rank);
      label.element.style.display = "flex";
    }
  }

  /** Hides a person's name and bubble. */
  function hideLabel(person) {
    if (person.writtenRank !== -1) {
      person.writtenRank = -1;
      person.label.element.style.display = "none";
    }
  }

  /** Moves one person on by `delta` seconds: fading, bubble, distance, trail. Returns whether they are still fading. */
  function movePerson(person, delta, eye) {
    let wanted = 0;
    if (person.isPlaced && person.isHere && !person.isLeaving) {
      wanted = 1;
    }
    const step = delta / FADE_SECONDS;
    if (wanted > person.fade) {
      person.fade = Math.min(1, person.fade + step);
    } else {
      person.fade = Math.max(wanted, person.fade - step);
    }
    // By the clock, not by `delta`: with reduced motion few pictures are drawn,
    // and the words would stay for minutes.
    if (person.bubbleEndsAt > 0 && performance.now() >= person.bubbleEndsAt) {
      person.bubbleEndsAt = 0;
      person.label.bubble.hidden = true;
    }
    person.distance = Math.hypot(person.x - eye.x, person.y - eye.y, person.z - eye.z);
    // Nobody may cover your view: right in front of your eye they turn faint.
    const closeness = smoothBetween(CLOSE_ORB_DISTANCE, CLOSE_ORB_DISTANCE * 1.8, person.distance);
    person.share = person.fade * person.spotShare * (CLOSE_ORB_SHARE + (1 - CLOSE_ORB_SHARE) * closeness);
    moveTrail(person, delta);
    return person.fade !== wanted;
  }

  /** The order to draw in: the farthest first. */
  function fartherFirst(first, second) {
    return second.distance - first.distance;
  }

  /** Moves everything on by `delta` seconds and gets it ready to be drawn by `camera`. Returns whether somebody is fading in or out. */
  function update(delta, camera) {
    const eye = camera.position;
    seconds = (seconds + delta) % CLOCK_SECONDS;
    uniforms.uSeconds.value = seconds;
    uniforms.uOrigin.value.copy(eye);
    turnBack.copy(camera.quaternion).invert();
    drawn.length = 0;
    nearest = Infinity;
    let isFading = false;
    for (const person of people.values()) {
      if (movePerson(person, delta, eye)) {
        isFading = true;
      }
      if (person.isLeaving && person.fade <= 0) {
        removePerson(person);
      } else if (person.share > 0.004 && person.distance < ORB_SEEN_DISTANCE) {
        drawn.push(person);
        nearest = Math.min(nearest, person.distance);
      } else {
        person.isOnScreen = false;
        hideLabel(person);
      }
    }
    drawn.sort(fartherFirst);
    while (drawn.length > SLOTS) {
      hideLabel(drawn.shift());
    }
    let trailCount = 0;
    for (let index = 0; index < drawn.length; index += 1) {
      const person = drawn[index];
      findSurface(person);
      let party = 0;
      if (person.isParty) {
        party = 1;
      }
      writeInstance(index, person, person.share, person.seed, party, 0, eye);
      placeLabel(person, drawn.length - 1 - index, camera, eye);
      if (!isStill && person.trailStrength > 0.02) {
        writeTrail(trailCount, person, eye);
        trailCount += 1;
      }
    }
    const count = drawn.length;
    let poolCount = count;
    findSurface(own);
    if (own.surfaceKind > 0 && !own.isHidden) {
      writeInstance(count, own, 1, 0.37, 0, 1, eye);
      poolCount += 1;
    }
    showMesh(cores, coreGeometry, count);
    showMesh(halos, haloGeometry, count);
    showMesh(pools, poolGeometry, poolCount);
    placeShare.needsUpdate = true;
    look.needsUpdate = true;
    ground.needsUpdate = true;
    trails.visible = trailCount > 0;
    if (trailCount > 0) {
      trailGeometry.setDrawRange(0, trailCount * (TRAIL_POINTS - 1) * 6);
      trailPlaces.needsUpdate = true;
      trailTones.needsUpdate = true;
    }
    return isFading;
  }

  /** Draws the first `count` of an instanced mesh, or nothing. */
  function showMesh(mesh, geometry, count) {
    geometry.instanceCount = count;
    mesh.visible = count > 0;
  }

  /* ---- The rest -------------------------------------------------------- */

  /** The id of the orb at a place on the layer (CSS pixels), the nearest one first, or null. */
  function personAt(x, y) {
    for (let index = drawn.length - 1; index >= 0; index -= 1) {
      const person = drawn[index];
      // At least a fingertip wide.
      const reach = Math.max(22, person.screenRadius * 1.3);
      if (person.isOnScreen && !person.isLeaving && Math.hypot(person.screenX - x, person.screenY - y) <= reach) {
        return person.id;
      }
    }
    return null;
  }

  /** Metres from the eye to the nearest orb that is drawn; Infinity without one. */
  function nearestDistance() {
    return nearest;
  }

  /** Shows or hides the names. What people say is still shown. */
  function setNamesShown(isShown) {
    areNamesShown = isShown;
  }

  /** Changes the quality while running, and with it whether the picture still gets a glow of its own. */
  function setQuality(newQuality, hasGlowNow) {
    currentQuality = newQuality;
    isGlowAdded = hasGlowNow;
    applyLook();
  }

  /** Reduced motion: no trails, no flicker, no pulse. */
  function setMotionReduced(isReduced) {
    isStill = isReduced;
    paintOwnGlow();
    applyLook();
  }

  /** While a screenshot is drawn (true), your own light on the water is left out. */
  function setForPicture(isPicture) {
    own.isHidden = isPicture;
    if (isPicture) {
      // Your own light is always the last one.
      showMesh(pools, poolGeometry, drawn.length);
    }
  }

  /** Reads the layer's size again after it changed. */
  function readSize() {
    layerWidth = layer.clientWidth;
    layerHeight = layer.clientHeight;
  }

  const sizeWatcher = new ResizeObserver(readSize);
  sizeWatcher.observe(layer);

  /** Takes everything out of the scene and the page. Safe to call twice. */
  function dispose() {
    sizeWatcher.disconnect();
    for (const person of [...people.values()]) {
      removePerson(person);
    }
    drawn.length = 0;
    ownGlow.remove();
    for (const mesh of [cores, halos, pools, trails]) {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }

  paintOwnGlow();
  applyLook();
  return {
    setPeople, place, say, setOwn, update, setNamesShown, personAt, nearestDistance,
    setQuality, setMotionReduced, setForPicture, dispose,
  };
}
