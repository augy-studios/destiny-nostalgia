// Shared parts of Verity's two 3D scenes (the inside room and the outside
// hall). It loads the vendored Three.js build, makes the renderer, the frame
// loop, the picking and the HTML label layer, and draws the little figures
// both scenes use: shapes (flat and solid), stone statues, knights, an ogre
// and Ghosts. Each scene file adds its own layout on top through
// createSceneHost(container, options, config).
//
// What this module promises the play screen:
// - A scene is asked for with `await createInsideScene(...)` or
//   `await createHallScene(...)` and always gives back the same controls:
//   update(view), notify(event), setReducedMotion(flag), resize(), pause(),
//   resume(), dispose() and isWebGl(). The Promise always settles.
// - With no WebGL 2, no Three.js file, or a WebGL context that is lost for more
//   than three seconds, a plain picture made of HTML (the still view) takes over
//   with the same controls.
// - Reduced motion (the option, prefers-reduced-motion, or html[data-motion="off"],
//   followed live) means no frame loop, no bobbing and no flying shapes: the
//   scene draws once after each change. Nothing flashes.
// - The canvas is aria-hidden. Every action also has a button in the play
//   module's control panel; clicking a thing in the scene is only an extra way.
// - All the figures are drawn here from simple shapes. They are our own design.
//
// Only classes exported by vendor/three/three.journey.r187.min.js are used (see
// vendor/three/README.md). Anything that is not there (no Raycaster, no
// TetrahedronGeometry) is done another way: picking projects each clickable
// point to the screen, and the pyramid is a four-sided cone.

// Where the vendored Three.js build lives.
export const THREE_URL = "/vendor/three/three.journey.r187.min.js";

// How long a lost WebGL context may stay lost before the still view takes over.
const CONTEXT_GIVE_UP_MILLISECONDS = 3000;

// The colour of each flat shape: circle, square, triangle (kept apart on purpose).
export const SHAPE_COLOURS = { C: 0x5ad1ff, S: 0xffb347, T: 0xff7aa8 };

// The picture file of each shape or solid, in images/verity/shapes/.
export const SHAPE_PICTURES = {
  C: "circle",
  S: "square",
  T: "triangle",
  CC: "sphere",
  SS: "cube",
  TT: "pyramid",
  CS: "cylinder",
  CT: "cone",
  ST: "prism",
};

// The plain words for a shape or a solid, for labels and the still view.
export const SHAPE_WORDS = {
  C: "Circle",
  S: "Square",
  T: "Triangle",
  CC: "Sphere",
  SS: "Cube",
  TT: "Pyramid",
  CS: "Cylinder",
  CT: "Cone",
  ST: "Prism",
};

/* Small helpers every scene and the play screen use. */

// Escapes text for putting inside HTML.
export function safeText(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Puts the two letters of a solid in the same order the rules use
// (alphabetical: CC, CS, CT, SS, ST, TT); a single letter stays as it is.
export function sortedCode(code) {
  return String(code).split("").sort().join("");
}

// A small picture of a shape or solid for the still view and the panel. It
// asks for its picture with data-picture, so it shows as a blob: picture once
// the play screen calls showPictures.
export function shapePictureHtml(code, extraClass) {
  const sorted = sortedCode(code);
  let fileName = SHAPE_PICTURES[sorted];
  if (fileName === undefined) {
    fileName = "circle";
  }
  let word = SHAPE_WORDS[sorted];
  if (word === undefined) {
    word = sorted;
  }
  let className = "vy-shape-img";
  if (extraClass) {
    className = className + " " + extraClass;
  }
  return `<img class="${className}" data-picture="/images/verity/shapes/${fileName}.webp" alt="${safeText(word)}" width="64" height="64" decoding="async">`;
}

// Whether this browser can open a WebGL 2 context at all. The test context is
// handed back at once.
export function canUseWebGl2() {
  try {
    const testCanvas = document.createElement("canvas");
    const context = testCanvas.getContext("webgl2");
    if (context === null) {
      return false;
    }
    const loseExtension = context.getExtension("WEBGL_lose_context");
    if (loseExtension !== null) {
      loseExtension.loseContext();
    }
    return true;
  } catch (error) {
    return false;
  }
}

// Works out live whether motion should be reduced: the game's own flag,
// prefers-reduced-motion, or the site's background setting "off". Returns
// { isReduced(), setExplicit(flag), onChange(listener), dispose() }.
export function watchMotion(explicitFlag) {
  let explicit = Boolean(explicitFlag);
  const listeners = [];
  const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  // The combined answer.
  function compute() {
    const dataMotion = document.documentElement.getAttribute("data-motion");
    if (explicit || mediaQuery.matches || dataMotion === "off") {
      return true;
    }
    return false;
  }
  let lastValue = compute();

  // Tells the listeners when the combined answer changes.
  function recheck() {
    const value = compute();
    if (value === lastValue) {
      return;
    }
    lastValue = value;
    for (const listener of listeners) {
      listener(value);
    }
  }
  mediaQuery.addEventListener("change", recheck);
  const observer = new MutationObserver(recheck);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });

  return {
    isReduced() {
      return lastValue;
    },
    setExplicit(flag) {
      explicit = Boolean(flag);
      recheck();
    },
    onChange(listener) {
      listeners.push(listener);
    },
    dispose() {
      mediaQuery.removeEventListener("change", recheck);
      observer.disconnect();
      listeners.length = 0;
    },
  };
}

// Remembers the loading promise so the Three.js build loads only once.
let threePromise = null;

// Loads the Three.js build. `url` is an optional address for the build (a default is used
// when it is empty). Returns a promise of the module, cached after the first call.
export function loadThree(url) {
  if (threePromise === null) {
    let address = THREE_URL;
    if (url) {
      address = url;
    }
    threePromise = import(address);
    threePromise.catch(() => {
      threePromise = null;
    });
  }
  return threePromise;
}

/* The toolbox each scene builds from. */

// Makes the toolbox for one scene: cached geometries and materials, the group
// the scene fills, and the figure makers. Everything cached is freed by
// kit.dispose().
function createKit(THREE) {
  const geometries = new Map();
  const materials = new Map();
  const textures = [];

  // One shared geometry per key, made on first use.
  function geometry(key, make) {
    if (!geometries.has(key)) {
      geometries.set(key, make());
    }
    return geometries.get(key);
  }

  // One shared material per key, made on first use.
  function material(key, make) {
    if (!materials.has(key)) {
      materials.set(key, make());
    }
    return materials.get(key);
  }

  // The colour a shape or solid is drawn in: a flat shape has its own colour, a
  // solid is the midpoint of its two shapes.
  function colourOfCode(code) {
    const sorted = sortedCode(code);
    const first = new THREE.Color(SHAPE_COLOURS[sorted.charAt(0)]);
    if (sorted.length === 1) {
      return first;
    }
    const second = new THREE.Color(SHAPE_COLOURS[sorted.charAt(1)]);
    return first.lerp(second, 0.5);
  }

  // The look of a shape: "solid" (lit, glowing), "ghost" (see-through, used when
  // a statue has let go of its shape) or "shadow" (a dark cut-out on the wall).
  function shapeMaterial(code, look) {
    const key = "shape|" + sortedCode(code) + "|" + look;
    return material(key, () => {
      const colour = colourOfCode(code);
      if (look === "shadow") {
        return new THREE.MeshBasicMaterial({ color: new THREE.Color(0x05060b), transparent: true, opacity: 0.85 });
      }
      let opacity = 1;
      let glow = 0.55;
      if (look === "ghost") {
        opacity = 0.28;
        glow = 0.25;
      }
      return new THREE.MeshStandardMaterial({
        color: colour,
        emissive: colour,
        emissiveIntensity: glow,
        roughness: 0.4,
        metalness: 0.1,
        transparent: opacity < 1,
        opacity: opacity,
      });
    });
  }

  // The geometry of one flat shape: a thin extrusion of a circle, square or
  // triangle, centred on its own middle.
  function flatGeometry(letter) {
    return geometry("flat|" + letter, () => {
      const outline = new THREE.Shape();
      if (letter === "C") {
        outline.absarc(0, 0, 0.5, 0, Math.PI * 2, false);
      } else if (letter === "S") {
        outline.moveTo(-0.45, -0.45);
        outline.lineTo(0.45, -0.45);
        outline.lineTo(0.45, 0.45);
        outline.lineTo(-0.45, 0.45);
        outline.closePath();
      } else {
        outline.moveTo(0, 0.55);
        outline.lineTo(0.53, -0.37);
        outline.lineTo(-0.53, -0.37);
        outline.closePath();
      }
      const result = new THREE.ExtrudeGeometry(outline, { depth: 0.08, bevelEnabled: false, curveSegments: 24 });
      result.center();
      return result;
    });
  }

  // The geometry of one solid: sphere, cube, pyramid (a four-sided cone), cylinder,
  // cone or prism (a three-sided column).
  function solidGeometry(code) {
    const sorted = sortedCode(code);
    return geometry("solid|" + sorted, () => {
      if (sorted === "CC") {
        return new THREE.SphereGeometry(0.5, 28, 18);
      }
      if (sorted === "SS") {
        return new THREE.BoxGeometry(0.8, 0.8, 0.8);
      }
      if (sorted === "TT") {
        const pyramid = new THREE.ConeGeometry(0.62, 0.9, 4);
        pyramid.rotateY(Math.PI / 4);
        return pyramid;
      }
      if (sorted === "CS") {
        return new THREE.CylinderGeometry(0.42, 0.42, 0.9, 28);
      }
      if (sorted === "CT") {
        return new THREE.ConeGeometry(0.5, 0.95, 28);
      }
      return new THREE.CylinderGeometry(0.55, 0.55, 0.8, 3);
    });
  }

  // A mesh for a shape code: one letter is a flat shape, two letters a solid.
  // `look` is "solid", "ghost" or "shadow" (see shapeMaterial).
  function shapeMesh(code, look) {
    const sorted = sortedCode(code);
    if (sorted.length === 1) {
      return new THREE.Mesh(flatGeometry(sorted), shapeMaterial(sorted, look));
    }
    return new THREE.Mesh(solidGeometry(sorted), shapeMaterial(sorted, look));
  }

  // A plain lit material of one colour, shared by key.
  function plain(colourValue, roughness, emissiveValue, emissiveIntensity) {
    const key = "plain|" + colourValue + "|" + roughness + "|" + emissiveValue + "|" + emissiveIntensity;
    return material(key, () => {
      return new THREE.MeshStandardMaterial({
        color: colourValue,
        roughness: roughness,
        metalness: 0.05,
        emissive: emissiveValue,
        emissiveIntensity: emissiveIntensity,
      });
    });
  }

  // Adds a box to a group at a position and returns it.
  function addBox(group, width, height, depth, positionX, positionY, positionZ, materialToUse) {
    const box = new THREE.Mesh(geometry(`box|${width}|${height}|${depth}`, () => {
      return new THREE.BoxGeometry(width, height, depth);
    }), materialToUse);
    box.position.set(positionX, positionY, positionZ);
    group.add(box);
    return box;
  }

  // A stone statue with its arms held out in front, about two units tall. The
  // group's `userData.hold` is the point (in the statue's own space) where it
  // holds its shape. `accent` (a colour value or null) tints a ring at its feet.
  function statueFigure(accent, isLit) {
    const group = new THREE.Group();
    let emissiveAmount = 0;
    if (isLit) {
      emissiveAmount = 0.35;
    }
    const stone = plain(0x8d93a3, 0.9, 0x6f86a8, emissiveAmount);
    const dark = plain(0x5d6372, 0.95, 0x000000, 0);
    const base = new THREE.Mesh(geometry("statue-base", () => {
      return new THREE.CylinderGeometry(0.6, 0.7, 0.25, 20);
    }), dark);
    base.position.y = 0.125;
    group.add(base);
    const robe = new THREE.Mesh(geometry("statue-robe", () => {
      return new THREE.CylinderGeometry(0.28, 0.42, 1.1, 16);
    }), stone);
    robe.position.y = 0.8;
    group.add(robe);
    addBox(group, 0.7, 0.55, 0.38, 0, 1.65, 0, stone);
    const head = new THREE.Mesh(geometry("statue-head", () => {
      return new THREE.SphereGeometry(0.2, 16, 12);
    }), stone);
    head.position.y = 2.1;
    group.add(head);
    const leftArm = addBox(group, 0.14, 0.14, 0.7, -0.32, 1.62, 0.3, stone);
    leftArm.rotation.y = 0.35;
    const rightArm = addBox(group, 0.14, 0.14, 0.7, 0.32, 1.62, 0.3, stone);
    rightArm.rotation.y = -0.35;
    if (accent !== null) {
      const ring = new THREE.Mesh(geometry("statue-ring", () => {
        return new THREE.RingGeometry(0.75, 0.9, 32);
      }), material("ring|" + accent, () => {
        return new THREE.MeshBasicMaterial({ color: accent, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
      }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.02;
      group.add(ring);
    }
    group.userData.hold = new THREE.Vector3(0, 1.75, 0.72);
    return group;
  }

  // A dark armoured knight about two units tall that holds a shape above its
  // head. `userData.hold` is that spot. `isDown` lays it on its side.
  function knightFigure(isDown) {
    const group = new THREE.Group();
    const armour = plain(0x1c2030, 0.55, 0x101b3a, 0.4);
    const trim = plain(0x39456b, 0.4, 0x223564, 0.6);
    addBox(group, 0.22, 0.8, 0.26, -0.17, 0.4, 0, armour);
    addBox(group, 0.22, 0.8, 0.26, 0.17, 0.4, 0, armour);
    addBox(group, 0.68, 0.7, 0.4, 0, 1.15, 0, armour);
    addBox(group, 0.95, 0.2, 0.46, 0, 1.55, 0, trim);
    addBox(group, 0.28, 0.3, 0.3, 0, 1.8, 0, armour);
    addBox(group, 0.3, 0.05, 0.05, 0, 1.82, 0.16, trim);
    addBox(group, 0.12, 0.6, 0.14, -0.5, 1.2, 0.1, armour);
    addBox(group, 0.12, 0.6, 0.14, 0.5, 1.2, 0.1, armour);
    group.userData.hold = new THREE.Vector3(0, 2.7, 0);
    if (isDown) {
      group.rotation.z = Math.PI / 2;
      group.position.y = 0.3;
    }
    return group;
  }

  // A big dark ogre, three units tall. `userData.hold` is above its head, where
  // the hit pips float.
  function ogreFigure() {
    const group = new THREE.Group();
    const hide = plain(0x241a24, 0.7, 0x3a0f1f, 0.35);
    const horn = plain(0x6a5a52, 0.6, 0x000000, 0);
    addBox(group, 0.5, 1.2, 0.5, -0.4, 0.6, 0, hide);
    addBox(group, 0.5, 1.2, 0.5, 0.4, 0.6, 0, hide);
    addBox(group, 1.6, 1.3, 0.8, 0, 1.8, 0, hide);
    addBox(group, 0.5, 1.2, 0.5, -1.05, 1.7, 0.1, hide);
    addBox(group, 0.5, 1.2, 0.5, 1.05, 1.7, 0.1, hide);
    addBox(group, 0.6, 0.5, 0.5, 0, 2.7, 0.1, hide);
    const leftHorn = new THREE.Mesh(geometry("ogre-horn", () => {
      return new THREE.ConeGeometry(0.1, 0.5, 8);
    }), horn);
    leftHorn.position.set(-0.28, 3.15, 0.1);
    leftHorn.rotation.z = 0.4;
    group.add(leftHorn);
    const rightHorn = new THREE.Mesh(leftHorn.geometry, horn);
    rightHorn.position.set(0.28, 3.15, 0.1);
    rightHorn.rotation.z = -0.4;
    group.add(rightHorn);
    group.userData.hold = new THREE.Vector3(0, 3.8, 0);
    return group;
  }

  // A Ghost: a small glowing shell floating in a guardian's colour.
  function ghostFigure(colourValue) {
    const body = new THREE.Mesh(geometry("ghost-body", () => {
      return new THREE.IcosahedronGeometry(0.32, 1);
    }), material("ghost|" + colourValue, () => {
      return new THREE.MeshStandardMaterial({ color: colourValue, emissive: colourValue, emissiveIntensity: 0.9, roughness: 0.3, flatShading: true });
    }));
    const eye = new THREE.Mesh(geometry("ghost-eye", () => {
      return new THREE.SphereGeometry(0.1, 10, 8);
    }), material("ghost-eye", () => {
      return new THREE.MeshBasicMaterial({ color: 0xffffff });
    }));
    eye.position.set(0, 0, 0.27);
    const group = new THREE.Group();
    group.add(body);
    group.add(eye);
    return group;
  }

  // A floor disc (pedestal, room floor and so on) of one colour.
  function disc(radius, height, colourValue, emissiveValue) {
    return new THREE.Mesh(geometry(`disc|${radius}|${height}`, () => {
      return new THREE.CylinderGeometry(radius, radius, height, 28);
    }), plain(colourValue, 0.85, emissiveValue, 0.4));
  }

  // Frees everything this kit cached.
  function dispose() {
    for (const cached of geometries.values()) {
      cached.dispose();
    }
    for (const cached of materials.values()) {
      cached.dispose();
    }
    for (const texture of textures) {
      texture.dispose();
    }
    geometries.clear();
    materials.clear();
    textures.length = 0;
  }

  return {
    THREE: THREE,
    geometry: geometry,
    material: material,
    shapeMesh: shapeMesh,
    plain: plain,
    addBox: addBox,
    statueFigure: statueFigure,
    knightFigure: knightFigure,
    ogreFigure: ogreFigure,
    ghostFigure: ghostFigure,
    disc: disc,
    dispose: dispose,
  };
}

/* The scene host: renderer, loop, picking, labels, still-view fallback. */

// Builds a scene inside `container` and returns its controls.
// options: { reducedMotion, onPick({ act, n }), threeUrl }.
// config: { kind, build(kit, host) -> world, createStill(wrapper, options) -> still }.
//   world: { update(view), animate(seconds, deltaSeconds), notify(event),
//            hasEffects(), dispose() }; during update() and animate() it calls
//            host.setPicks(list) and host.setLabels(list) and host.setCamera(...).
//   still: { update(view), notify(event), dispose() }.
export async function createSceneHost(container, options, config) {
  let given = options;
  if (given === undefined || given === null) {
    given = {};
  }
  const motion = watchMotion(given.reducedMotion);
  const wrapper = document.createElement("div");
  wrapper.className = "vy-scene-wrap vy-scene-" + config.kind;
  container.appendChild(wrapper);
  let latestView = null;
  let isDisposed = false;
  let isPaused = false;
  let active = null;

  // Replaces the 3D view with the still view (WebGL missing or lost).
  function swapToStill() {
    if (isDisposed) {
      return;
    }
    if (active !== null) {
      active.dispose();
    }
    wrapper.innerHTML = "";
    active = createStillControls(wrapper, given, config);
    if (latestView !== null) {
      active.update(latestView);
    }
  }

  if (!canUseWebGl2()) {
    active = createStillControls(wrapper, given, config);
  } else {
    try {
      const THREE = await loadThree(given.threeUrl);
      active = createWebGlControls(THREE, wrapper, given, config, motion, swapToStill);
    } catch (error) {
      console.warn("[verity] the 3D scene could not start; showing the still view", error);
      wrapper.innerHTML = "";
      active = createStillControls(wrapper, given, config);
    }
  }

  motion.onChange((isReduced) => {
    active.setReducedMotion(isReduced);
  });

  return {
    // Shows a new view (the plain JSON from viewFor). Cheap when nothing changed.
    update(view) {
      latestView = view;
      active.update(view);
    },
    // Tells the scene about something the player just did ({ kind: "send", n }),
    // so it can play a short effect. Ignored with reduced motion.
    notify(event) {
      active.notify(event);
    },
    setReducedMotion(flag) {
      motion.setExplicit(flag);
    },
    resize() {
      active.resize();
    },
    pause() {
      isPaused = true;
      active.pause();
    },
    resume() {
      isPaused = false;
      active.resume();
    },
    // Frees the loop, listeners, GPU memory and the canvas. Safe to call twice.
    dispose() {
      if (isDisposed) {
        return;
      }
      isDisposed = true;
      motion.dispose();
      active.dispose();
      wrapper.remove();
    },
    isWebGl() {
      return active.isWebGl;
    },
    isPaused() {
      return isPaused;
    },
  };
}

// The still view as a set of controls with the same names as the 3D view.
function createStillControls(wrapper, options, config) {
  wrapper.classList.add("vy-still");
  const still = config.createStill(wrapper, options);
  return {
    isWebGl: false,
    update(view) {
      still.update(view);
    },
    notify(event) {
      still.notify(event);
    },
    setReducedMotion() {},
    resize() {},
    pause() {},
    resume() {},
    dispose() {
      still.dispose();
    },
  };
}

// The WebGL view: renderer, camera, loop, picks and labels around a world
// made by config.build.
function createWebGlControls(THREE, wrapper, options, config, motion, swapToStill) {
  const canvasHolder = document.createElement("div");
  canvasHolder.className = "vy-canvas-holder";
  const labelLayer = document.createElement("div");
  labelLayer.className = "vy-labels";
  labelLayer.setAttribute("aria-hidden", "true");

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "default" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.setAttribute("aria-hidden", "true");
  renderer.domElement.className = "vy-canvas";
  canvasHolder.appendChild(renderer.domElement);
  wrapper.appendChild(canvasHolder);
  wrapper.appendChild(labelLayer);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 80);
  const kit = createKit(THREE);
  const state = {
    isReduced: motion.isReduced(),
    isPaused: false,
    isDisposed: false,
    isContextLost: false,
    frameHandle: 0,
    giveUpTimer: 0,
    lastTime: 0,
    width: 0,
    height: 0,
    picks: [],
    pickPositions: [],
    labels: new Map(),
    framing: { position: new THREE.Vector3(0, 2, 8), target: new THREE.Vector3(0, 1.4, 0), halfWidth: 5, baseFov: 45 },
    hasPendingDraw: false,
  };

  // The little interface the world uses to talk to the host.
  const host = {
    // Gives the host the points to listen for clicks on: [{ position: Vector3,
    // radius (pixels), act, n }]. Replaces the old list.
    setPicks(list) {
      state.picks = list;
    },
    // Gives the host the HTML labels to float over the scene: [{ key, html,
    // position: Vector3, className }]. Replaces the old list.
    setLabels(list) {
      applyLabels(list);
    },
    // Sets where the camera stands, what it looks at, and the half width (world
    // units at the look-at distance) that must always fit across the screen.
    setCamera(position, target, halfWidth) {
      state.framing.position.copy(position);
      state.framing.target.copy(target);
      state.framing.halfWidth = halfWidth;
      fitCamera();
      requestDraw();
    },
    // Asks for one more frame (needed with reduced motion, where there is no loop).
    requestDraw: requestDraw,
    scene: scene,
  };
  const world = config.build(kit, host);

  // Keeps the HTML labels in step with the list the world gave: adds new ones,
  // updates changed text and removes the ones that are gone.
  function applyLabels(list) {
    const seen = new Set();
    for (const label of list) {
      seen.add(label.key);
      let entry = state.labels.get(label.key);
      if (entry === undefined) {
        const element = document.createElement("div");
        element.className = "vy-label";
        labelLayer.appendChild(element);
        entry = { element: element, html: "", position: label.position };
        state.labels.set(label.key, entry);
      }
      entry.position = label.position;
      entry.isBelow = Boolean(label.isBelow);
      if (entry.html !== label.html || entry.className !== label.className) {
        entry.html = label.html;
        entry.className = label.className;
        entry.element.className = "vy-label " + label.className;
        entry.element.innerHTML = label.html;
      }
    }
    for (const [key, entry] of state.labels) {
      if (!seen.has(key)) {
        entry.element.remove();
        state.labels.delete(key);
      }
    }
  }

  // Sets the camera's field of view so the half width always fits across the
  // screen, however tall and narrow the scene is.
  function fitCamera() {
    camera.position.copy(state.framing.position);
    camera.lookAt(state.framing.target);
    let aspect = 1.6;
    if (state.height > 0) {
      aspect = state.width / state.height;
    }
    const distance = state.framing.position.distanceTo(state.framing.target);
    const wanted = Math.tan((state.framing.baseFov * Math.PI) / 360);
    const needed = state.framing.halfWidth / (distance * aspect);
    const half = Math.max(wanted, needed);
    camera.fov = (Math.atan(half) * 360) / Math.PI;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  // Resizes the canvas to its container.
  function resize() {
    if (state.isDisposed) {
      return;
    }
    const rectangle = wrapper.getBoundingClientRect();
    const width = Math.max(1, Math.round(rectangle.width));
    const height = Math.max(1, Math.round(rectangle.height));
    if (width === state.width && height === state.height) {
      return;
    }
    state.width = width;
    state.height = height;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.setSize(width, height, false);
    fitCamera();
    requestDraw();
  }
  const resizeObserver = new ResizeObserver(() => {
    resize();
  });
  resizeObserver.observe(wrapper);

  // Moves each label to where its point is on the screen and records where each
  // clickable point is, in pixels.
  function projectEverything() {
    camera.updateMatrixWorld();
    const point = new THREE.Vector3();
    for (const entry of state.labels.values()) {
      point.copy(entry.position).project(camera);
      const screenX = ((point.x + 1) / 2) * state.width;
      const screenY = ((1 - point.y) / 2) * state.height;
      let lift = "-100%";
      if (entry.isBelow) {
        lift = "6px";
      }
      entry.element.style.transform = `translate(${screenX.toFixed(1)}px, ${screenY.toFixed(1)}px) translate(-50%, ${lift})`;
      let display = "";
      if (point.z > 1) {
        display = "none";
      }
      entry.element.style.display = display;
    }
    state.pickPositions = [];
    for (const pick of state.picks) {
      point.copy(pick.position).project(camera);
      state.pickPositions.push({
        x: ((point.x + 1) / 2) * state.width,
        y: ((1 - point.y) / 2) * state.height,
        radius: pick.radius,
        act: pick.act,
        n: pick.n,
      });
    }
  }

  // Draws one frame.
  function draw() {
    projectEverything();
    renderer.render(scene, camera);
  }

  // The frame loop: advances the world's animation and draws.
  function frame(now) {
    state.frameHandle = 0;
    if (state.isDisposed || state.isPaused || state.isContextLost) {
      return;
    }
    const seconds = now / 1000;
    let delta = 0;
    if (state.lastTime > 0) {
      delta = Math.min(0.1, seconds - state.lastTime);
    }
    state.lastTime = seconds;
    if (!state.isReduced) {
      world.animate(seconds, delta);
    }
    draw();
    if (!state.isReduced || world.hasEffects()) {
      state.frameHandle = requestAnimationFrame(frame);
    }
  }

  // Makes sure a frame will be drawn soon (reduced motion has no loop).
  function requestDraw() {
    if (state.isDisposed || state.isPaused || state.isContextLost) {
      return;
    }
    if (state.frameHandle === 0) {
      state.frameHandle = requestAnimationFrame(frame);
    }
  }

  // The nearest clickable point to a pointer press, inside its own radius.
  function pickAt(pointerX, pointerY) {
    let best = null;
    let bestDistance = Infinity;
    for (const pick of state.pickPositions) {
      const distance = Math.hypot(pick.x - pointerX, pick.y - pointerY);
      if (distance <= pick.radius && distance < bestDistance) {
        best = pick;
        bestDistance = distance;
      }
    }
    return best;
  }

  // A press on the scene acts on the nearest clickable thing.
  function onPointerDown(event) {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }
    const rectangle = wrapper.getBoundingClientRect();
    const found = pickAt(event.clientX - rectangle.left, event.clientY - rectangle.top);
    if (found !== null && typeof options.onPick === "function") {
      options.onPick({ act: found.act, n: found.n });
    }
  }

  // Shows a pointer cursor over anything that can be clicked.
  function onPointerMove(event) {
    const rectangle = wrapper.getBoundingClientRect();
    const found = pickAt(event.clientX - rectangle.left, event.clientY - rectangle.top);
    let cursor = "";
    if (found !== null) {
      cursor = "pointer";
    }
    wrapper.style.cursor = cursor;
  }
  wrapper.addEventListener("pointerdown", onPointerDown);
  wrapper.addEventListener("pointermove", onPointerMove);

  // The WebGL context was lost: stop drawing, and swap to the still view if it
  // does not come back in time.
  function onContextLost(event) {
    event.preventDefault();
    state.isContextLost = true;
    window.clearTimeout(state.giveUpTimer);
    state.giveUpTimer = window.setTimeout(() => {
      if (state.isContextLost) {
        swapToStill();
      }
    }, CONTEXT_GIVE_UP_MILLISECONDS);
  }

  // The context is back: draw again.
  function onContextRestored() {
    state.isContextLost = false;
    window.clearTimeout(state.giveUpTimer);
    requestDraw();
  }
  renderer.domElement.addEventListener("webglcontextlost", onContextLost);
  renderer.domElement.addEventListener("webglcontextrestored", onContextRestored);

  // Stops the loop while the tab is hidden and starts it again after.
  function onVisibilityChange() {
    if (document.hidden) {
      if (state.frameHandle !== 0) {
        cancelAnimationFrame(state.frameHandle);
        state.frameHandle = 0;
      }
    } else {
      state.lastTime = 0;
      requestDraw();
    }
  }
  document.addEventListener("visibilitychange", onVisibilityChange);

  resize();
  requestDraw();

  return {
    isWebGl: true,
    update(view) {
      world.update(view);
      requestDraw();
    },
    notify(event) {
      if (state.isReduced) {
        return;
      }
      world.notify(event);
      requestDraw();
    },
    setReducedMotion(flag) {
      state.isReduced = Boolean(flag);
      state.lastTime = 0;
      requestDraw();
    },
    resize: resize,
    pause() {
      state.isPaused = true;
      if (state.frameHandle !== 0) {
        cancelAnimationFrame(state.frameHandle);
        state.frameHandle = 0;
      }
    },
    resume() {
      state.isPaused = false;
      state.lastTime = 0;
      requestDraw();
    },
    dispose() {
      if (state.isDisposed) {
        return;
      }
      state.isDisposed = true;
      if (state.frameHandle !== 0) {
        cancelAnimationFrame(state.frameHandle);
      }
      window.clearTimeout(state.giveUpTimer);
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      wrapper.removeEventListener("pointerdown", onPointerDown);
      wrapper.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored);
      world.dispose();
      kit.dispose();
      renderer.renderLists.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvasHolder.remove();
      labelLayer.remove();
    },
  };
}
