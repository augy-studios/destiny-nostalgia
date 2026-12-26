// Crypt Security: the 3D rooms of the raid's first encounter, drawn with the site's own copy of
// three.js. The two halves of the hall and the basement under it are built once from
// crypt-security-scene-upstairs.js and -basement.js; this file holds the cameras, what moves and
// lights up, presses on things, and drawing. It draws only what the player's view says.
//
// createRoom(host, { quality, isMotionReduced, onPress, onLost }) gives { update(view, time), turnBy, turnRound,
// lookAt, noteShot, setMotionReduced, resize, destroy, isWebGl, drawn }. onLost() is
// called when the browser has taken the picture away and not given it back in time.

import { makeCornerNumbers } from "../fishing/corner-noise.js";
import {
  BLUR_FRAGMENT, BRIGHT_FRAGMENT, FINISH_FRAGMENT, FIRE_FRAGMENT, HALO_FRAGMENT, HALO_VERTEX, LIVE_LAMPS, makeLighting, paintGroundLight,
  SCREEN_VERTEX, SLOT_COUNT, SPARK_FRAGMENT, SURFACE_FRAGMENT, SURFACE_VERTEX,
} from "./crypt-security-scene-light.js";
import { BASEMENT_PARTS, basementLight } from "./crypt-security-scene-basement.js";
import { addServitor, addVandal } from "./crypt-security-scene-figures.js";
import { lightOf, makeModeller, pick } from "./crypt-security-scene-kit.js";
import { clamp, makeNoise, makeSheet, paintDashes, paintFloor, paintMetal, paintMountains, paintPane, paintSheet } from "./crypt-security-scene-paint.js";
import {
  BASEMENT_CEILING, BASEMENT_FLOOR, COLUMNS, DOOR_BLOCK, FUSES, groundAt, PANEL_HEIGHT, PANELS, RED_PANELS, SERVITOR_SPOTS, TERMINALS, VANDAL_SPOTS, WAY_DOWN,
} from "./crypt-security-scene-plan.js";
import { addHologram, addKeypad, addShutter, addVault, SLOTS } from "./crypt-security-scene-things.js";
import { UPSTAIRS_PARTS, upstairsLight } from "./crypt-security-scene-upstairs.js";
import { createSharpness } from "./room-detail.js";

const THREE_URL = "/vendor/three/three.site.r187b.min.js";
const EYE = 1.7;
const GLIDE_MS = 850;
const GLIDE_BELOW_MS = 420;
const MOST_TURN = 0.62;
const MOST_TILT = 0.36;
const DRAG_START = 7;
const SMALLEST_TARGET = 30;
// The round door: how far back in its frame it sits, how far it draws back, and how far it rolls.
const VAULT_DEPTH = 0.12;
const VAULT_BACK = 0.34;
const VAULT_ROLL = 2.95;
// How long you stay to see the door open: after letting somebody out, and on your way in.
const DOOR_FREE_MS = 1500;
const DOOR_ENTER_MS = 900;
// Below this tilt you see nothing but the floor and what's under it.
const STEEP_LOOK = -0.42;
const TRACER_MS = 90;
const FLASH_MS = 130;
// How long the browser may take the picture away before the room is given up.
const LOST_PATIENCE_MS = 2500;
const ZONE_AREA = [-26, -23, 52, 46];

const LEVELS = {
  high: { detail: 1, samples: 4, texture: 1024, ground: [260, 230], hasPost: true },
  medium: { detail: 0.72, samples: 4, texture: 1024, ground: [200, 177], hasPost: true },
  low: { detail: 0.31, samples: 0, texture: 512, ground: [130, 115], hasPost: false },
};

/* ---- Where the camera stands ---- */

function lookFrom(at, target, wide = 66) {
  const deltaX = target[0] - at[0];
  const deltaY = target[1] - at[1];
  const deltaZ = target[2] - at[2];
  return { at, yaw: Math.atan2(deltaX, -deltaZ), pitch: Math.atan2(deltaY, Math.hypot(deltaX, deltaZ)), wide };
}

function fixedAt(at, yaw, pitch, wide) {
  return { at, yaw: (yaw * Math.PI) / 180, pitch: (pitch * Math.PI) / 180, wide };
}

// The first look at each room, where the raid's own pictures were taken from.
const ARRIVALS = { 1: fixedAt([-20, 3.1, 14.4], 29, 2, 90), 2: fixedAt([20.6, 2.3, -17.2], 224, 1.5, 72) };
// Under the fuses.
const FUSE_VIEWS = { 1: lookFrom([-10.4, 1.75, 2.4], [-2, 3.1, 3.1], 74), 2: lookFrom([10.6, 1.75, 4.2], [2, 3.1, 3.1], 74) };
const TERMINAL_VIEWS = {
  0: lookFrom([0.5, -4, 2.7], [0, -4.35, -1.2], 78),
  1: lookFrom([-6.4, 1.7, -5.7], [-2.9, 1.3, -4.7], 78),
  2: lookFrom([4.6, 1.7, -5.5], [1.2, 1.3, -6.1], 78),
};
const DOOR_VIEWS = { 1: lookFrom([-9.2, 1.7, 17.6], [-3.7, 1.75, 18.3], 72), 2: lookFrom([9.2, 1.7, 17.6], [3.7, 1.75, 18.3], 72) };
const VANDAL_VIEWS = { 1: lookFrom([-12.6, 1.75, 13.4], [-15, 1.7, 8.3], 70), 2: lookFrom([12, 1.75, -9.6], [7.2, 1.5, -7.5], 70) };
const SERVITOR_VIEWS = { 1: lookFrom([-10.6, 1.75, 0.6], [-4.8, 1.9, -4.5], 72), 2: lookFrom([9.9, 1.75, -4.9], [4.4, 1.9, -5.4], 72) };
const LAMP_VIEW = lookFrom([0, -4.45, 9.1], [0, -3.45, 4.4], 62);

// Through a window: the eye is close over the glass, on the side its keypads face. `crossing` is
// where the line from the keypads to the eye goes through the glass.
function throughGlass(place, index, crossing, target, looksAt, wide) {
  const floor = COLUMNS[place][index][2];
  const above = 0.2;
  const further = above / (floor - PANEL_HEIGHT);
  const at = [crossing[0] + (crossing[0] - target[0]) * further, floor + above, crossing[1] + (crossing[1] - target[1]) * further];
  return lookFrom(at, [looksAt[0], PANEL_HEIGHT, looksAt[1]], wide);
}
const WINDOW_VIEWS = {
  1: [
    throughGlass(1, 0, [-11.25, 8.5], [-12.6, 6.3], [-12.1, 6.6], 78),
    throughGlass(1, 1, [-18.25, 2.6], [-17.5, 1.2], [-17.5, 1.5], 78),
    throughGlass(1, 2, [-12.1, -5.6], [-19.8, -5.6], [-17.4, -5.6], 66),
    throughGlass(1, 3, [-11.2, -13.8], [-9.4, -12.7], [-9.4, -12.8], 74),
  ],
  2: [
    throughGlass(2, 0, [11, 6.7], [11.62, 6.4], [11.6, 6.4], 92),
    throughGlass(2, 1, [16.7, 0.9], [17.32, 0.6], [17.2, 0.6], 80),
    throughGlass(2, 2, [11.1, -3.7], [10.48, -3.4], [10.6, -3.4], 80),
    throughGlass(2, 3, [16.5, -9.94], [17.6, -12.2], [17.2, -11.8], 100),
  ],
};

// The stops below: what each looks at and which keypads it shows. Dark ones first.
const STOPS = [
  { side: 1, panels: [3, 4], view: lookFrom([-13.4, -3.8, -15], [-9, -4.3, -12], 78) },
  { side: 1, panels: [2], view: lookFrom([-13.7, -3.8, -4.7], [-19.8, -4.2, -5.6], 66) },
  { side: 1, panels: [1], view: lookFrom([-19.2, -3.8, 3.9], [-17.4, -4.25, 1.2], 72) },
  { side: 1, panels: [0], view: lookFrom([-10.7, -3.8, 9.2], [-12.7, -4.2, 6.2], 70) },
  { side: 2, panels: [5], view: lookFrom([8.4, -3.8, 7], [11.6, -4.2, 6.4], 70) },
  { side: 2, panels: [6], view: lookFrom([14, -3.8, 0.9], [17.3, -4.2, 0.6], 70) },
  { side: 2, panels: [7], view: lookFrom([14.2, -3.8, -4.6], [10.8, -4.25, -3.5], 70) },
  { side: 2, panels: [8], view: lookFrom([18.7, -3.8, -9.7], [16.4, -4.25, -10.9], 70) },
  { side: 2, panels: [9], view: lookFrom([18, -3.8, -10], [18.8, -4.2, -13.9], 66) },
];

/* ---- The room ---- */

// `explorer` is only given by Explore (js/explore/room-world.js), never by the game: { onReady, beforeDraw, createFinish }.
// The room then has no camera, labels, taps or frame loop of its own, and gives `explorerTools` as well.
export async function createRoom(host, { quality = "medium", isMotionReduced = false, onPress = () => {}, onLost = () => {}, explorer = null }) {
  const THREE = await import(THREE_URL);
  let level = LEVELS.medium;
  if (Object.hasOwn(LEVELS, quality)) {
    level = LEVELS[quality];
  }
  // Explore finishes every picture itself, on low too.
  if (explorer !== null) {
    level = { ...level, hasPost: true };
  }
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y";
  canvas.setAttribute("aria-hidden", "true");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !level.hasPost, powerPreference: "high-performance" });
  // The shaders here do their own developing, so three.js should leave colours alone.
  renderer.outputColorSpace = "srgb-linear";
  renderer.toneMapping = 0;
  renderer.info.autoReset = false;
  const veil = document.createElement("div");
  veil.style.cssText = "position:absolute;inset:0;pointer-events:none;opacity:0;background:#0b1013";

  const garbage = [];
  function keep(thing) {
    garbage.push(thing);
    return thing;
  }

  // Lets the page breathe between two pieces of building.
  function rest() {
    return new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
  }

  /* -- Surfaces -- */

  const noise = makeNoise(7);
  function textureOf(sheet, { isRepeating = true } = {}) {
    const texture = keep(new THREE.CanvasTexture(sheet));
    texture.colorSpace = THREE.SRGBColorSpace;
    if (isRepeating) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
    }
    texture.anisotropy = 4;
    return texture;
  }
  const white = makeSheet(2, 2);
  white.pen.fillStyle = "#ffffff";
  white.pen.fillRect(0, 0, 2, 2);
  const size = level.texture;
  const maps = { plain: textureOf(white.canvas) };
  maps.metal = textureOf(paintMetal(size, noise));
  maps.floor = textureOf(paintFloor(size, noise));
  await rest();
  maps.dashColumn = textureOf(paintDashes(size / 4, size, 3, 19, 0, noise));
  // No red points between them in Explore, where the raid's own have none.
  maps.dashWall = textureOf(paintDashes(size, size, 12, 26, pick(explorer === null, 0.05, 0), noise));
  const sheet = paintSheet(size * 2, noise);
  maps.sheet = textureOf(sheet, { isRepeating: false });
  // Frost repeats, so it gets its own picture, cut from the sheet.
  const frost = makeSheet(size / 2, size / 2);
  frost.pen.drawImage(sheet, size / 2, size, size / 2, size / 2, 0, 0, size / 2, size / 2);
  maps.frost = textureOf(frost.canvas);
  maps.mountains = textureOf(paintMountains(size, size / 2, noise));
  maps.pane = textureOf(paintPane(size / 2, noise));
  await rest();

  const slots = [];
  for (let index = 0; index < SLOT_COUNT; index += 1) {
    slots.push(new THREE.Vector3(0, 0, 0));
  }
  slots[0].set(1, 1, 1);
  const shared = {
    time: { value: 0 },
    slots: { value: slots },
    fire: { value: 0 },
    isBelow: { value: 0 },
    fogLight: { value: new THREE.Vector3() },
    fogDark: { value: new THREE.Vector3() },
    fogAmount: { value: new THREE.Vector2() },
    cornerNumbers: { value: keep(makeCornerNumbers(THREE)) },
    liveAt: { value: Array.from({ length: LIVE_LAMPS }, () => { return new THREE.Vector3(0, -50, 0); }) },
    // Four numbers a lamp: its colour and how far it reaches.
    liveColour: { value: new Float32Array(LIVE_LAMPS * 4).fill(1) },
  };
  // The strongest lamps of each floor, for the shine on things.
  const GLINTS = {
    up: [[[17, 15, -13], [0.75, 1.25, 1.4]], [[21.6, 5, 7], [0.5, 0.3, 0.26]], [[-22, 4.6, -4], [0.26, 0.18, 0.5]], [[-11, 4.6, 19], [0.24, 0.17, 0.44]]],
    down: [[[-14, -2.2, -6], [0.5, 0.45, 0.8]], [[-17, -2.2, 8], [0.45, 0.4, 0.75]], [[12.6, -2.4, 6], [0.5, 0.85, 0.95]], [[15, -2.4, -8], [0.45, 0.8, 0.9]]],
  };
  const straight = pick(level.hasPost, {}, { STRAIGHT: "" });

  // The material of one surface on one floor.
  function materialOf(mode, map, zone) {
    const isAdded = mode === "add" || mode === "halo" || mode === "fire";
    let picture = maps.plain;
    if (Object.hasOwn(maps, map)) {
      picture = maps[map];
    }
    const settings = {
      uniforms: {
        ...shared,
        map: { value: picture },
        shine: { value: pick(map === "metal" || mode === "ground", 0.9, 0.35) },
        groundLight: { value: zone.ground },
        groundArea: { value: ZONE_AREA },
        glintAt: { value: zone.glints.map(([at]) => { return new THREE.Vector3(...at); }) },
        glintColour: { value: zone.glints.map(([, colour]) => { return new THREE.Vector3(...colour); }) },
      },
      defines: { ...straight },
      side: THREE.DoubleSide,
      vertexShader: SURFACE_VERTEX,
      fragmentShader: SURFACE_FRAGMENT,
    };
    if (mode === "ground") {
      settings.defines.GROUND = "";
    }
    if (map === "sheet" && mode === "solid") {
      settings.defines.CUT = "";
      settings.transparent = true;
    }
    if (mode === "blend") {
      settings.transparent = true;
      settings.depthWrite = false;
    }
    if (isAdded) {
      settings.defines.ADDED = "";
      settings.transparent = true;
      settings.depthWrite = false;
      settings.blending = THREE.CustomBlending;
      settings.blendSrc = THREE.OneFactor;
      settings.blendDst = THREE.OneFactor;
    }
    if (mode === "spark") {
      settings.fragmentShader = SPARK_FRAGMENT;
      settings.transparent = true;
      settings.premultipliedAlpha = true;
    }
    if (mode === "halo" || mode === "fire") {
      settings.vertexShader = HALO_VERTEX;
      settings.fragmentShader = pick(mode === "fire", FIRE_FRAGMENT, HALO_FRAGMENT);
    }
    return keep(new THREE.ShaderMaterial(settings));
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.08, 140);
  camera.rotation.order = "YXZ";
  const ORDERS = { ground: 0, solid: 0, spark: 1, cover: 1, blend: 2, add: 3, halo: 4, fire: 5 };

  // Turns gathered shapes into a group of meshes.
  function groupOf(pieces, zone, holder = scene) {
    const group = new THREE.Group();
    for (const { mode, map, geometry } of pieces) {
      keep(geometry);
      const mesh = new THREE.Mesh(geometry, materialFor(zone, mode, map));
      mesh.renderOrder = ORDERS[mode];
      if (map === "sheet" && mode === "solid") {
        mesh.renderOrder = 1;
      }
      mesh.userData.mode = mode;
      // Explore looks for the glass of the dome by this.
      mesh.userData.map = map;
      group.add(mesh);
    }
    holder.add(group);
    return group;
  }
  function materialFor(zone, mode, map) {
    const name = `${mode}:${map}`;
    if (!zone.materials.has(name)) {
      zone.materials.set(name, materialOf(mode, map, zone));
    }
    return zone.materials.get(name);
  }

  // Explore's hall is closer to the raid's own: other walls, decks and doors, which the game's
  // fixed cameras were never placed for.
  let upstairs = { parts: UPSTAIRS_PARTS, light: upstairsLight, heightAt: groundAt };
  // Only Explore has a way down behind the round doors, and openings for its stairs in both floors.
  let wayDown = null;
  if (explorer !== null) {
    wayDown = WAY_DOWN;
    upstairs = (await import("../explore/rooms/crypt-security-hall.js")).HALL;
  }

  // Builds one floor: its light, its ground picture and its models, each part a group of its own.
  async function buildZone(settings, parts, heightAt, glints) {
    const lightAt = makeLighting(settings);
    const picture = keep(new THREE.CanvasTexture(paintGroundLight(lightAt, [ZONE_AREA[0], ZONE_AREA[1], ZONE_AREA[0] + ZONE_AREA[2], ZONE_AREA[1] + ZONE_AREA[3]], level.ground[0], level.ground[1], heightAt)));
    picture.flipY = false;
    const zone = { lightAt, ground: picture, glints, materials: new Map(), parts: {} };
    for (const [name, build] of Object.entries(parts)) {
      await rest();
      const model = makeModeller(THREE);
      model.setDetail(level.detail);
      build(model, wayDown);
      await rest();
      zone.parts[name] = groupOf(model.gather(lightAt), zone);
    }
    return zone;
  }

  const up = await buildZone(upstairs.light(), {
    ...upstairs.parts,
    far(model) {
      upstairs.parts.far(model, wayDown);
      // The red panels beside the round doors.
      for (const [x, y, z] of RED_PANELS) {
        addKeypad(model, x + Math.sign(x) * 0.12, y, z, (Math.sign(x) * Math.PI) / 2, 0, { lean: 0, size: 1.4, glowSlot: 0, gridSlot: SLOTS.fire });
      }
    },
  }, upstairs.heightAt, GLINTS.up);
  await rest();
  const down = await buildZone(basementLight(wayDown), BASEMENT_PARTS, () => { return BASEMENT_FLOOR; }, GLINTS.down);
  await rest();

  /* -- Things that move -- */

  // Builds a small model of its own, lit as if it stood at a place.
  function pieceOf(build, zone, place) {
    const model = makeModeller(THREE);
    model.setDetail(Math.max(0.36, level.detail));
    build(model);
    const pieces = model.gather((x, y, z, normalX, normalY, normalZ) => {
      return zone.lightAt(x + place[0], y + place[1], z + place[2], normalX, normalY, normalZ, false);
    });
    const group = groupOf(pieces, zone);
    group.position.set(place[0], place[1], place[2]);
    return group;
  }

  const shutters = FUSES.map(([x, z], index) => {
    return { group: pieceOf((model) => { addShutter(model, index); }, up, [x, 0, z]), share: 0, goal: 0 };
  });
  const vaults = [-1, 1].map((side) => {
    const group = pieceOf(addVault, up, [side * (DOOR_BLOCK.right - VAULT_DEPTH), 1.62, 19.7]);
    group.rotation.y = (side * Math.PI) / 2;
    return { group, side, share: 0, goal: 0 };
  });
  const vandals = {};
  const servitors = {};
  const facings = { 1: 0.45, 2: 1.95 };
  for (const place of [1, 2]) {
    const spot = [...VANDAL_SPOTS[place]];
    if (place === 1) {
      spot[1] = 0.42;
    }
    const vandal = pieceOf((model) => { addVandal(model, !level.hasPost); }, up, spot);
    vandal.rotation.y = facings[place];
    vandal.scale.setScalar(1.12);
    const badge = pieceOf((model) => { addHologram(model, "s", 0.62); }, up, [0, 0, 0]);
    scene.remove(badge);
    badge.position.set(0, 1.98, -0.2);
    vandal.add(badge);
    vandals[place] = { group: vandal, badge, share: 0 };
    const orb = pieceOf(addServitor, up, SERVITOR_SPOTS[place]);
    orb.rotation.y = pick(place === 1, -1.45, 1.4);
    servitors[place] = { group: orb, share: 0 };
  }
  // The Servitor's beam to the terminal, and the shot you fire.
  function beamOf(colour, thick, glow) {
    const model = makeModeller(THREE);
    model.use({ map: "plain", mode: "add", colour, glow });
    model.tube([[0, 0, 0], [0, 0, 1]], thick, { sides: 6, isStraight: true });
    model.use({ map: "plain", mode: "add", colour: "#ffffff", glow });
    model.tube([[0, 0, 0], [0, 0, 1]], thick * 0.35, { sides: 5, isStraight: true });
    const group = groupOf(model.gather(up.lightAt), up);
    group.visible = false;
    return group;
  }
  const servitorBeam = beamOf("#7a35ff", 0.07, 1.6);
  const tracer = beamOf("#ffb45a", 0.012, 2.4);
  // The small burst where your shot lands.
  const flash = pieceOf((model) => {
    model.halo(0, 0, 0, 0.95, "#ffb45a", 1.5);
    model.halo(0, 0, 0, 0.4, "#fff2dc", 3);
  }, up, [0, 0, 0]);
  flash.visible = false;
  const holograms = { o: [], s: [] };
  for (const kind of ["o", "s"]) {
    for (const zone of [up, down]) {
      const group = pieceOf((model) => { addHologram(model, kind, 0.72); }, zone, [0, 0, 0]);
      group.visible = false;
      holograms[kind].push(group);
    }
  }

  /* -- Drawing -- */

  let post = null;
  if (explorer !== null) {
    post = finishForExplorer();
  } else if (level.hasPost) {
    post = makePost();
  }

  // The finishing touches of Explore (js/explore/finish.js), in the shape of makePost().
  function finishForExplorer() {
    const finish = keep(explorer.createFinish(THREE, renderer, { exposure: 1 }));
    return {
      resize: finish.setSize,
      draw() {
        finish.render(scene, camera);
      },
    };
  }

  function makePost() {
    const quad = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2)), null);
    quad.frustumCulled = false;
    const stage = new THREE.Scene();
    stage.add(quad);
    // The screen shader places its own corners, so any camera will do.
    const eye = camera;
    function target(samples) {
      const made = keep(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, depthBuffer: samples > 0 }));
      return made;
    }
    function screen(fragmentShader, uniforms) {
      return keep(new THREE.ShaderMaterial({ uniforms: { ...shared, ...uniforms }, vertexShader: SCREEN_VERTEX, fragmentShader, depthTest: false, depthWrite: false }));
    }
    const targets = { room: target(level.samples), a: target(0), b: target(0), c: target(0), d: target(0) };
    const bright = screen(BRIGHT_FRAGMENT, { source: { value: null }, texel: { value: new THREE.Vector2() } });
    const blur = screen(BLUR_FRAGMENT, { source: { value: null }, texel: { value: new THREE.Vector2() } });
    const finish = screen(FINISH_FRAGMENT, { source: { value: targets.room.texture }, bloom: { value: targets.a.texture }, wideBloom: { value: targets.c.texture }, vignette: { value: 0.88 } });
    function pass(material, to) {
      quad.material = material;
      renderer.setRenderTarget(to);
      renderer.render(stage, eye);
    }
    function blurInto(from, to, stepX, stepY) {
      blur.uniforms.source.value = from.texture;
      blur.uniforms.texel.value.set(stepX / to.width, stepY / to.height);
      pass(blur, to);
    }
    return {
      targets,
      resize(width, height) {
        targets.room.setSize(width, height);
        targets.a.setSize(Math.max(1, width >> 2), Math.max(1, height >> 2));
        targets.b.setSize(Math.max(1, width >> 2), Math.max(1, height >> 2));
        targets.c.setSize(Math.max(1, width >> 4), Math.max(1, height >> 4));
        targets.d.setSize(Math.max(1, width >> 4), Math.max(1, height >> 4));
      },
      draw() {
        renderer.setRenderTarget(targets.room);
        renderer.render(scene, camera);
        bright.uniforms.source.value = targets.room.texture;
        bright.uniforms.texel.value.set(1 / targets.room.width, 1 / targets.room.height);
        pass(bright, targets.b);
        blurInto(targets.b, targets.a, 1, 0);
        blurInto(targets.a, targets.b, 0, 1);
        blurInto(targets.b, targets.a, 1.6, 1.6);
        blurInto(targets.a, targets.d, 1, 0);
        blurInto(targets.d, targets.c, 0, 1);
        blurInto(targets.c, targets.d, 2.4, 0);
        blurInto(targets.d, targets.c, 0, 2);
        pass(finish, null);
      },
    };
  }

  /* -- What the view says -- */

  let view = null;
  let stop = 3;
  let ownLook = null;
  let goalName = "";
  let from = null;
  let goal = ARRIVALS[1];
  let glideAt = 0;
  let glideFor = 1;
  let turn = 0;
  let tilt = 0;
  let isStill = isMotionReduced;
  let stageWidth = 1;
  let stageHeight = 1;
  let lastPlace = null;
  let veilAt = -10000;
  // Whether you've just come to this place, so what's shut already needn't move.
  let isFresh = true;
  // Until when the camera stays at the round door, which one, and since when the door stands open.
  let doorHeldUntil = -10000;
  let doorHeldAt = 1;
  let isDoorOpen = false;
  let shotAt = -10000;
  let hurtAt = {};
  let lastHits = 0;
  const seen = { at: [0, 0, 0], yaw: 0, pitch: 0, wide: 70 };

  function isInside() {
    return view.basement !== null && view.basement.isInside;
  }

  // Which side's things you see: 1 dark, 2 light.
  function sideNow() {
    if (view.place === 2) {
      return 2;
    }
    return 1;
  }

  // The camera's place for this view, with a name so a change starts a glide.
  function goalNow(now) {
    if (ownLook !== null) {
      return ["own", ownLook];
    }
    if (now < doorHeldUntil && !isStill) {
      return [`door${doorHeldAt}`, DOOR_VIEWS[doorHeldAt]];
    }
    const room = view.room;
    if (view.place === 0) {
      if (!isInside()) {
        return ["door1", DOOR_VIEWS[1]];
      }
      if (view.phase === "scan" && view.hand !== "s") {
        return [`stop${stop}`, STOPS[stop].view];
      }
      if (view.hand === "s") {
        return ["lamps", LAMP_VIEW];
      }
      return ["terminal0", TERMINAL_VIEWS[0]];
    }
    const place = sideNow();
    if (view.phase === "escape") {
      if (view.hand === "o") {
        return [`door${place}`, DOOR_VIEWS[place]];
      }
      return [`terminal${place}`, TERMINAL_VIEWS[place]];
    }
    if (room === null) {
      return [`arrive${place}`, ARRIVALS[place]];
    }
    if (room.hasServitor) {
      return [`servitor${place}`, SERVITOR_VIEWS[place]];
    }
    if (room.hasVandal) {
      return [`vandal${place}`, VANDAL_VIEWS[place]];
    }
    if (view.phase === "fuses") {
      return [`fuses${place}`, FUSE_VIEWS[place]];
    }
    if (room.window !== null) {
      return [`window${place}${room.window.n}`, WINDOW_VIEWS[place][room.window.n]];
    }
    return [`arrive${place}`, ARRIVALS[place]];
  }

  function aim(now) {
    const [name, next] = goalNow(now);
    if (name === goalName) {
      return;
    }
    // Between the hall and the basement there's solid ground, so the camera never glides there.
    const isAcross = (seen.at[1] > BASEMENT_CEILING) !== (next.at[1] > BASEMENT_CEILING);
    const isElsewhere = lastPlace !== null && (lastPlace !== view.place || isAcross);
    const isJump = goalName === "" || isElsewhere || isStill;
    goalName = name;
    goal = next;
    turn = 0;
    tilt = 0;
    from = { at: [...seen.at], yaw: seen.yaw, pitch: seen.pitch, wide: seen.wide };
    glideAt = now;
    glideFor = pick(view.place === 0, GLIDE_BELOW_MS, GLIDE_MS);
    if (isJump) {
      glideFor = 1;
      if (isElsewhere && !isStill) {
        veilAt = now;
      }
    }
    lastPlace = view.place;
  }

  function setSlot(index, colour, strength) {
    slots[index].set(colour[0] * strength, colour[1] * strength, colour[2] * strength);
  }

  const GOLD = lightOf("#ffcf5a");
  const RED = lightOf("#ff2a2f");
  const PALE_GOLD = lightOf("#ffd98a");
  const GREEN = lightOf("#5dffb0");

  // A fuse as one view tells it, or null.
  function fuseIn(someView, index) {
    if (someView === null || someView.room === null) {
      return null;
    }
    const known = someView.room.fuses.find((fuse) => { return fuse.n === index; });
    if (known === undefined) {
      return null;
    }
    return known;
  }

  // Gives every switch its glow, and shows or hides what comes and goes.
  function dress(now) {
    const room = view.room;
    const beat = pick(isStill, 0.5, 0.5 + 0.5 * Math.sin(now / 330));
    const isOpen = view.phase === "fuses" || view.phase === "escape";
    const side = sideNow();
    for (let index = 0; index < 6; index += 1) {
      const known = fuseIn(view, index);
      const isShut = known !== null && known.isShut;
      let hits = 0;
      if (known !== null) {
        hits = known.hits;
      }
      let last = 10000;
      if (hurtAt[index] !== undefined) {
        last = now - hurtAt[index];
      }
      let strength = 0.5;
      if (isOpen && !isShut) {
        strength = 1;
      }
      if (hits > 0 && !isShut) {
        strength = 1.2 + hits * 0.1 + pick(isStill, 0, Math.max(0, 1 - last / 160) * 0.6);
      }
      if (isShut) {
        strength = 0;
      }
      setSlot(SLOTS.fuse + index, [0.34, 0.68, 1.5], strength);
      const isHurt = (known !== null && known.isStruck) || (hits > 0 && !isShut);
      setSlot(SLOTS.foot + index, [1, 0.13, 0.12], pick(isHurt, 1, 0));
      const shutter = shutters[index];
      // From another place you can't tell, so it stays as you last saw it.
      if (known !== null) {
        shutter.goal = pick(isShut, 1, 0);
        if (isFresh) {
          shutter.share = shutter.goal;
        }
      }
    }
    if (room !== null) {
      isFresh = false;
    }
    setSlot(SLOTS.pale, [0.74, 0.84, 1.2], 1);
    setSlot(SLOTS.darkSky, [1, 0.86, 1.25], 1);
    setSlot(SLOTS.lightSky, [0.62, 1.05, 1.2], 1);
    // Keypads: lit keys, dark when done, red when wrong; a grid from the augment you hold.
    for (let index = 0; index < PANELS.length; index += 1) {
      let state = null;
      if (isInside()) {
        state = view.basement.panels[index];
      }
      const isDone = state !== null && state.isDone;
      const isWrong = state !== null && state.isWrong;
      const isGlowing = room !== null && room.glows.includes(index);
      let keys = [1, 1, 1];
      let strength = 1;
      if (isDone) {
        keys = [0.05, 0.3, 0.16];
      } else if (isWrong) {
        keys = [1.4, 0.05, 0.05];
        strength = 0.6 + beat * 0.5;
      } else if (isBurnt()) {
        strength = 0.4;
      }
      setSlot(SLOTS.keys + index, keys, strength);
      let grid = [0, 0, 0];
      if (isGlowing) {
        grid = [PALE_GOLD[0] * 1.25, PALE_GOLD[1] * 1.25, PALE_GOLD[2] * 1.25];
      } else if (isDone) {
        grid = [GREEN[0] * 0.12, GREEN[1] * 0.12, GREEN[2] * 0.12];
      } else if (isWrong) {
        grid = [RED[0], RED[1], RED[2]];
      } else if (isInside() && view.hand === "o" && view.phase === "scan") {
        grid = [RED[0] * 0.8, RED[1] * 0.8, RED[2] * 0.8];
      }
      setSlot(SLOTS.grid + index, grid, 1);
    }
    // The lamps on the pillar: one steady gold, the others a faint blue.
    for (let index = 0; index < 6; index += 1) {
      const isLit = isInside() && view.basement.lights === index;
      if (isLit) {
        setSlot(SLOTS.lamp + index, GOLD, 1.25);
      } else {
        setSlot(SLOTS.lamp + index, [0.5, 0.66, 0.95], 0.03);
      }
      const flicker = pick(isStill, 0.42, 0.42 + 0.16 * Math.sin(now / 410 + index * 2.1));
      setSlot(SLOTS.spark + index, [1, 1, 1], flicker);
    }
    const isBlocked = view.terminal !== null && view.terminal.isBlocked;
    for (let index = 0; index < 3; index += 1) {
      if (isBlocked) {
        setSlot(SLOTS.terminal + index, [0.9, 0.05, 0.03], 0.45);
      } else {
        setSlot(SLOTS.terminal + index, [1, 1, 1], pick(isOpen, 1.35, 1));
      }
    }
    // The red panel at the round door only shows its grid to the Operator.
    let door = 0.12;
    if (view.hand === "o") {
      door = 0.6 + beat * 0.25;
    }
    setSlot(SLOTS.fire, RED, door);
    for (const place of [1, 2]) {
      const isHere = room !== null && side === place;
      vandals[place].goal = pick(isHere && room.hasVandal, 1, 0);
      servitors[place].goal = pick(isHere && room.hasServitor, 1, 0);
    }
    const isDoorMoving = isDoorOpen && (view.phase === "break" || now < doorHeldUntil);
    for (const vault of vaults) {
      vault.goal = pick(isDoorMoving, 1, 0);
    }
    dressTerminal(now, isBlocked);
    dressLamps(isBlocked, side, isOpen);
  }

  function isBurnt() {
    return view.isBurning === true;
  }

  function dressTerminal(now, isBlocked) {
    const terminal = TERMINALS[view.place];
    let waiting = [];
    if (view.terminal !== null) {
      waiting = view.terminal.augments;
    }
    for (const kind of ["o", "s"]) {
      holograms[kind].forEach((group, index) => {
        const isHere = (index === 1) === (view.place === 0);
        const spot = waiting.indexOf(kind);
        group.visible = isHere && spot >= 0 && !isBlocked;
        if (group.visible) {
          let shift = 0;
          if (waiting.length > 1) {
            shift = (spot - 0.5) * 0.7;
          }
          const bob = pick(isStill, 0, Math.sin(now / 900 + spot) * 0.02);
          group.position.set(terminal.x + Math.cos(terminal.turn) * shift + Math.sin(terminal.turn) * 0.15, terminal.y + 1.25 + bob, terminal.z - Math.sin(terminal.turn) * shift + Math.cos(terminal.turn) * 0.15);
          group.rotation.y = terminal.turn;
        }
      });
    }
  }

  // The few lamps that change: the terminal, the fuses, the Servitor, and gold or fire below.
  function dressLamps(isBlocked, side, isOpen) {
    function lamp(index, at, colour, reach) {
      shared.liveAt.value[index].set(at[0], at[1], at[2]);
      shared.liveColour.value.set([...colour, reach], index * 4);
    }
    const terminal = TERMINALS[view.place];
    lamp(0, [terminal.x + Math.sin(terminal.turn) * 0.1, terminal.y + 1.75, terminal.z + Math.cos(terminal.turn) * 0.1], pick(isBlocked, [0.5, 0.03, 0.02], [1.5, 0.7, 0.14]), 1.7);
    const strength = pick(isOpen, 1.5, 0.35);
    lamp(1, [pick(side === 1, -4.6, 4.6), 2.9, 3.1], [0.5 * strength, 0.7 * strength, strength], 5);
    const orb = servitors[side];
    lamp(2, [orb.group.position.x + pick(side === 1, -1, 1), orb.group.position.y, orb.group.position.z], [0.4 * orb.share, 0.15 * orb.share, orb.share], 3);
    const vandal = vandals[side];
    if (vandal.share > 0) {
      const spot = vandal.group.position;
      lamp(2, [(spot.x + camera.position.x) / 2, spot.y + 3.2, (spot.z + camera.position.z) / 2], [1.5 * vandal.share, 1.5 * vandal.share, 1.7 * vandal.share], 4);
    }
    lamp(3, [0, -60, 0], [0, 0, 0], 1);
    if (isInside() && view.basement.lights !== null) {
      const isDark = view.basement.lights < 3;
      lamp(3, [pick(isDark, -1.2, 1.2), -3.5, 6.8], [0.42, 0.27, 0.07], 2.2);
    }
  }

  /* -- One picture -- */

  let clock = 0;
  let frame = 0;
  let isGone = false;
  let lastDrawn = { triangles: 0, calls: 0 };

  function follow(thing, share) {
    if (thing.share !== thing.goal) {
      const way = Math.sign(thing.goal - thing.share);
      thing.share = clamp(thing.share + way * share, 0, 1);
      if (isStill) {
        thing.share = thing.goal;
      }
    }
    return thing.share;
  }

  function moveThings(now, passed) {
    shutters.forEach((shutter) => {
      const share = follow(shutter, passed / 420);
      shutter.group.visible = share > 0.01;
      shutter.group.position.y = (1 - share * share) * 2.76;
    });
    // In Explore the doors have a way of their own (rooms/crypt-security-stairs.js).
    for (const vault of pick(explorer === null, vaults, [])) {
      const share = follow(vault, passed / pick(vault.goal === 1, 800, 1100));
      // It draws back behind its frame, then rolls away to the south.
      const back = clamp(share * 4, 0, 1);
      const roll = clamp((share - 0.2) / 0.8, 0, 1);
      const rolled = roll * roll * (3 - 2 * roll) * VAULT_ROLL;
      // By then it has all but left the opening, and it mustn't stick out of the wall further on.
      vault.group.visible = share < 0.8;
      vault.group.position.x = vault.side * (DOOR_BLOCK.right - VAULT_DEPTH - back * VAULT_BACK);
      vault.group.position.z = 19.7 + rolled;
      vault.group.rotation.z = (vault.side * rolled) / 1.36;
    }
    for (const place of [1, 2]) {
      const vandal = vandals[place];
      const share = follow(vandal, passed / 380);
      vandal.group.visible = share > 0.01;
      const sway = pick(isStill, 0, Math.sin(now / 760));
      // He folds down when he's beaten.
      vandal.group.scale.set(1.12, 1.12 * (0.25 + 0.75 * share) + sway * 0.012, 1.12);
      vandal.group.rotation.z = (1 - share) * 0.9;
      vandal.group.rotation.y = facings[place] + sway * 0.06;
      vandal.badge.visible = vandal.goal === 1;
      const orb = servitors[place];
      const near = follow(orb, passed / 600);
      const spot = SERVITOR_SPOTS[place];
      orb.group.visible = near > 0.01;
      orb.group.position.set(spot[0], spot[1] + (1 - near) * pick(orb.goal === 1, 3, -1.6) + pick(isStill, 0, Math.sin(now / 900) * 0.08), spot[2]);
      orb.group.rotation.z = pick(isStill, 0, Math.sin(now / 1700) * 0.14) + (1 - near) * 2;
      orb.group.scale.setScalar(0.4 + 0.6 * near);
    }
    const side = sideNow();
    const orb = servitors[side];
    const terminal = TERMINALS[side];
    servitorBeam.visible = view.place !== 0 && orb.share > 0.9;
    if (servitorBeam.visible) {
      aimBeam(servitorBeam, [orb.group.position.x, orb.group.position.y, orb.group.position.z], [terminal.x, 2.5, terminal.z]);
    }
    const sinceShot = performance.now() - shotAt;
    tracer.visible = sinceShot < TRACER_MS;
    flash.visible = sinceShot < FLASH_MS;
  }

  function aimBeam(beam, start, end) {
    beam.position.set(start[0], start[1], start[2]);
    beam.scale.set(1, 1, Math.hypot(end[0] - start[0], end[1] - start[1], end[2] - start[2]));
    beam.lookAt(end[0], end[1], end[2]);
  }

  function placeCamera(now) {
    let share = clamp((now - glideAt) / glideFor, 0, 1);
    share = share * share * (3 - 2 * share);
    let yaw = goal.yaw;
    if (from !== null) {
      let swing = goal.yaw - from.yaw;
      while (swing > Math.PI) {
        swing -= Math.PI * 2;
      }
      while (swing < -Math.PI) {
        swing += Math.PI * 2;
      }
      yaw = from.yaw + swing * share;
      seen.pitch = from.pitch + (goal.pitch - from.pitch) * share;
      seen.wide = from.wide + (goal.wide - from.wide) * share;
      seen.at = [0, 1, 2].map((part) => { return from.at[part] + (goal.at[part] - from.at[part]) * share; });
    }
    seen.yaw = yaw;
    const breath = pick(isStill, 0, Math.sin(now / 1600) * 0.012);
    camera.position.set(seen.at[0], seen.at[1] + breath, seen.at[2]);
    camera.rotation.set(clamp(seen.pitch + tilt, -1.5, 1.2), -(seen.yaw + turn), 0);
    // `wide` is how much a 16 to 9 picture shows across. A narrower one keeps most of its width.
    const aspect = stageWidth / stageHeight;
    const across = Math.tan((seen.wide * Math.PI) / 360) * Math.min(1, 0.55 + (0.45 * aspect) / 1.78);
    camera.fov = (Math.atan(across / Math.min(aspect, 1.9)) * 360) / Math.PI;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }

  // Shows only the parts of the building this picture can hold.
  function showParts(isBelow, isLookingDown) {
    if (explorer !== null) {
      for (const part of Object.values(up.parts)) {
        part.visible = true;
      }
      for (const part of Object.values(down.parts)) {
        part.visible = false;
      }
      return;
    }
    const isAtWindow = view.room !== null && view.room.window !== null;
    up.parts.near.visible = !isBelow;
    up.parts.far.visible = !isBelow && !isLookingDown;
    const isInDark = camera.position.x < 0;
    up.parts.darkThings.visible = up.parts.far.visible && (level.hasPost || isInDark);
    up.parts.lightThings.visible = up.parts.far.visible && (level.hasPost || !isInDark);
    down.parts.middle.visible = isBelow;
    down.parts.dark.visible = (isBelow && canSeeSide(-1)) || (isAtWindow && view.place === 1);
    down.parts.light.visible = (isBelow && canSeeSide(1)) || (isAtWindow && view.place === 2);
    for (const part of [down.parts.dark, down.parts.light]) {
      for (const mesh of part.children) {
        if (mesh.userData.mode === "cover") {
          mesh.visible = isBelow;
        }
        if (mesh.userData.mode === "fire") {
          mesh.visible = isBelow && shared.fire.value > 0.01;
        }
      }
    }
  }

  // Whether the camera can see anything west (-1) or east (1) of the basement's middle.
  function canSeeSide(side) {
    if (camera.position.x * side > -0.5) {
      return true;
    }
    const half = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
    const facing = -camera.rotation.y;
    return [facing - half, facing, facing + half].some((angle) => { return Math.sin(angle) * side > 0; });
  }

  // The haze and what's shown depend on where the eye is.
  function setMood(now) {
    // An explorer under the floor still sees the hall, from below.
    const isBelow = explorer === null && camera.position.y < BASEMENT_CEILING;
    // Right over the glass, looking down.
    const isLookingDown = !isBelow && ownLook === null && view.room !== null && view.room.window !== null && camera.rotation.x < STEEP_LOOK;
    shared.isBelow.value = pick(isBelow, 1, 0);
    if (isBelow) {
      shared.fogLight.value.set(0.056, 0.112, 0.122);
      shared.fogDark.value.set(0.085, 0.062, 0.115);
      shared.fogAmount.value.set(0.044, 0.036);
    } else if (isLookingDown) {
      // Bright mist hangs in the shafts and the basement under them.
      shared.fogLight.value.set(0.2, 0.36, 0.41);
      shared.fogDark.value.set(0.195, 0.205, 0.305);
      shared.fogAmount.value.set(0.09, 0.075);
    } else {
      shared.fogLight.value.set(0.085, 0.17, 0.19);
      shared.fogDark.value.set(0.03, 0.018, 0.019);
      shared.fogAmount.value.set(0.036, 0.014);
    }
    if (explorer !== null) {
      shared.fogAmount.value.multiplyScalar(explorerAirShare);
    }
    showParts(isBelow, isLookingDown);
    // The fire grows until the basement is lost.
    let fire = 0;
    if (view.place === 0 && view.basement !== null && isInside() && isBurnt()) {
      fire = 0.7;
      if (view.burnsAt !== null) {
        fire = clamp(1.15 - (view.burnsAt - clock) / 40000, 0.45, 1.15);
      }
    }
    shared.fire.value += (fire - shared.fire.value) * 0.08;
    if (shared.fire.value > 0.02 && isBelow) {
      const flicker = pick(isStill, 1, 0.85 + 0.15 * Math.sin(now / 90) * Math.sin(now / 37));
      shared.liveAt.value[2].set(camera.position.x + Math.sin(seen.yaw) * 4, BASEMENT_FLOOR + 0.6, camera.position.z - Math.cos(seen.yaw) * 4);
      shared.liveColour.value.set([3 * fire * flicker, 0.85 * fire * flicker, 0.16 * fire * flicker, 5], 8);
    }
  }

  // From far off Explore thins the air, so that the hall stays as clear as from its edge.
  let explorerAirShare = 1;
  let isLost = false;
  let lostTimer = 0;
  // The browser took the picture away. Three.js sets it up again; until then nothing is drawn.
  function onContextLost(event) {
    event.preventDefault();
    isLost = true;
    window.clearTimeout(lostTimer);
    lostTimer = window.setTimeout(onLost, LOST_PATIENCE_MS);
  }
  function onContextRestored() {
    isLost = false;
    window.clearTimeout(lostTimer);
  }
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);

  let lastNow = 0;
  function draw(now) {
    if (view === null || isGone || isLost) {
      return;
    }
    const passed = Math.min(100, now - lastNow);
    lastNow = now;
    shared.time.value = pick(isStill, 12, now / 1000);
    dress(now);
    if (explorer === null) {
      aim(now);
    }
    moveThings(now, passed);
    if (explorer === null) {
      placeCamera(now);
    } else {
      explorer.beforeDraw({ seconds: shared.time.value, delta: passed / 1000 });
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    }
    setMood(now);
    const veilShare = clamp(1 - (now - veilAt) / 420, 0, 1);
    veil.style.opacity = String(veilShare * 0.85);
    renderer.info.reset();
    if (post === null) {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    } else {
      post.draw();
    }
    lastDrawn = { triangles: renderer.info.render.triangles, calls: renderer.info.render.calls };
  }

  let lastFrameAt = performance.now();
  function loop(now) {
    frame = requestAnimationFrame(loop);
    sharpness.noteFrame(now - lastFrameAt);
    lastFrameAt = now;
    if (!document.hidden) {
      draw(now);
    }
  }

  /* -- Presses -- */

  // The things you can press now: what they stand for, where they are and how big.
  function targetsNow() {
    const list = [];
    function add(target, place, radius) {
      list.push({ target, place, radius });
    }
    const room = view.room;
    if (view.place === 0) {
      if (!isInside()) {
        add({ k: "enter" }, RED_PANELS[0], 0.6);
        add({ k: "enter" }, [-3.7, 1.6, 19.7], 1.4);
        return list;
      }
      PANELS.forEach((panel, index) => {
        const eyeX = camera.position.x - panel.x;
        const eyeZ = camera.position.z - panel.z;
        const isFacing = eyeX * Math.sin(panel.turn) + eyeZ * Math.cos(panel.turn) > 0;
        if (isFacing && view.phase === "scan" && Math.hypot(eyeX, eyeZ) < 11) {
          add({ k: "shoot", n: index }, [panel.x, PANEL_HEIGHT, panel.z], 0.5);
        }
      });
      add({ k: "terminal" }, [TERMINALS[0].x, BASEMENT_FLOOR + 1.2, TERMINALS[0].z], 1);
      return list;
    }
    const place = sideNow();
    if (room === null) {
      return list;
    }
    if (room.hasServitor) {
      const orb = servitors[place].group.position;
      add({ k: "serv" }, [orb.x, orb.y, orb.z], 0.9);
    }
    if (room.hasVandal) {
      const spot = vandals[place].group.position;
      add({ k: "vandal" }, [spot.x, spot.y + 0.6, spot.z], 0.7);
      add({ k: "vandal" }, [spot.x, spot.y + 1.5, spot.z], 0.7);
    }
    const terminal = TERMINALS[place];
    add({ k: "terminal" }, [terminal.x, terminal.y + 1.3, terminal.z], 1);
    if (view.phase === "fuses") {
      for (const fuse of room.fuses) {
        const [x, z] = FUSES[fuse.n];
        const out = pick(place === 1, -1.1, 1.1);
        for (const height of [1.9, 2.8, 3.7]) {
          add({ k: "fire", n: fuse.n }, [x + out, height, z], 1);
        }
      }
    }
    if (view.phase === "scan") {
      COLUMNS[place].forEach(([x, z, floor], index) => {
        for (const height of [0.1, 1.4, 2.6]) {
          add({ k: "look", n: index }, [x, floor + height, z], pick(height < 1, 1.6, 0.85));
        }
      });
    }
    if (view.phase === "escape") {
      const side = pick(place === 1, 0, 1);
      add({ k: "free" }, RED_PANELS[side], 0.6);
      add({ k: "free" }, [RED_PANELS[side][0], 1.6, 19.7], 1.4);
    }
    return list;
  }

  const seenAt = new THREE.Vector3();
  // What lies under a point of the stage, or null.
  function targetAt(event) {
    if (view === null) {
      return null;
    }
    const box = canvas.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    let best = null;
    let bestScore = 1;
    for (const entry of targetsNow()) {
      seenAt.set(entry.place[0], entry.place[1], entry.place[2]);
      const distance = seenAt.distanceTo(camera.position);
      seenAt.project(camera);
      if (seenAt.z > 1) {
        continue;
      }
      const middleX = ((seenAt.x + 1) / 2) * box.width;
      const middleY = ((1 - seenAt.y) / 2) * box.height;
      const reach = Math.max(SMALLEST_TARGET, (entry.radius / distance / Math.tan((camera.fov * Math.PI) / 360)) * box.height * 0.5);
      const score = Math.hypot(x - middleX, y - middleY) / reach;
      if (score < bestScore) {
        bestScore = score;
        best = entry.target;
      }
    }
    return best;
  }

  let press = null;
  function onPointerDown(event) {
    if (event.button !== 0 || !event.isPrimary) {
      return;
    }
    const target = targetAt(event);
    press = { x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY, target, isDrag: false, isHeld: false };
    if (target !== null && ["fire", "serv", "vandal"].includes(target.k)) {
      press.isHeld = true;
      onPress(target);
    }
  }
  function onPointerMove(event) {
    if (press === null) {
      canvas.style.cursor = pick(event.pointerType === "mouse" && targetAt(event) !== null, "pointer", "grab");
      return;
    }
    if (!press.isDrag && Math.hypot(event.clientX - press.x, event.clientY - press.y) > DRAG_START) {
      press.isDrag = true;
    }
    if (press.isDrag && !press.isHeld) {
      turnBy(-(event.clientX - press.lastX) / canvas.clientWidth, (event.clientY - press.lastY) / canvas.clientHeight);
    }
    press.lastX = event.clientX;
    press.lastY = event.clientY;
  }
  function onPointerUp() {
    if (press !== null && !press.isDrag && !press.isHeld && press.target !== null) {
      onPress(press.target);
    }
    press = null;
  }
  function onPointerCancel() {
    press = null;
  }
  if (explorer === null) {
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
  }

  // Turns the eye by parts of the picture. Past the edge below, you go on to the next stop.
  function turnBy(deltaX, deltaY) {
    turn += deltaX * 1.5;
    tilt = clamp(tilt + deltaY * 0.9, -MOST_TILT, MOST_TILT);
    if (Math.abs(turn) > MOST_TURN && view !== null && goalName.startsWith("stop")) {
      const own = STOPS[stop].side;
      const stops = STOPS.map((entry, index) => { return index; }).filter((index) => { return STOPS[index].side === own; });
      const next = (stops.indexOf(stop) + Math.sign(turn) + stops.length) % stops.length;
      stop = stops[next];
      return;
    }
    turn = clamp(turn, -MOST_TURN, MOST_TURN);
  }

  // Faces the other half of the basement.
  function turnRound() {
    stop = pick(STOPS[stop].side === 1, 4, 3);
  }

  // Goes to the stop that shows a keypad.
  function lookAt(action) {
    if (action.k === "shoot") {
      const next = STOPS.findIndex((entry) => { return entry.panels.includes(action.n); });
      if (next >= 0) {
        stop = next;
      }
    }
  }

  function update(next) {
    const before = view;
    view = next;
    clock = next.t;
    if (before === null || next.place !== before.place) {
      if (next.place === 0) {
        stop = pick(before !== null && before.place === 2, 4, 3);
      }
      hurtAt = {};
      isFresh = true;
    }
    if (before !== null) {
      noteDoor(before, next);
    }
    // A fuse flares when it's hit, whoever hit it.
    if (next.room !== null) {
      let hits = 0;
      for (const fuse of next.room.fuses) {
        hits += fuse.hits;
        const old = fuseIn(before, fuse.n);
        if (old !== null && fuse.hits > old.hits) {
          hurtAt[fuse.n] = performance.now();
        }
      }
      lastHits = hits;
    }
  }

  // Opens the round door when somebody goes in or is let out, and lets you watch it if you're there.
  function noteDoor(before, next) {
    if (next.phase === "scan" && before.phase !== "scan") {
      isDoorOpen = false;
    }
    if (before.phase === "escape" && next.phase === "break") {
      isDoorOpen = true;
      if (goalName.startsWith("door")) {
        doorHeldAt = Number(goalName.slice(-1));
        doorHeldUntil = performance.now() + DOOR_FREE_MS;
      }
    }
    const wasOutside = before.basement !== null && !before.basement.isInside;
    if (wasOutside && next.basement !== null && next.basement.isInside) {
      isDoorOpen = true;
      doorHeldAt = 1;
      doorHeldUntil = performance.now() + DOOR_ENTER_MS;
    }
    if (next.phase === "scan" && next.place !== 0) {
      doorHeldUntil = -10000;
    }
  }

  // Where a shot of this kind lands, or null.
  function landingOf(action) {
    const place = sideNow();
    if (action.k === "fire") {
      const [x, z] = FUSES[action.n];
      return [x + pick(action.n < 3, -1.45, 1.45), 2.5 + Math.random() * 0.6, z + Math.random() * 0.4 - 0.2];
    }
    if (action.k === "shoot") {
      const panel = PANELS[action.n];
      return [panel.x + Math.sin(panel.turn) * 0.16, PANEL_HEIGHT, panel.z + Math.cos(panel.turn) * 0.16];
    }
    if (action.k === "enter" || action.k === "free") {
      const [x, y, z] = RED_PANELS[pick(action.k === "free" && place === 2, 1, 0)];
      return [x + Math.sign(x) * 0.3, y, z];
    }
    if (action.k !== "serv" && action.k !== "vandal") {
      return null;
    }
    let reach = 0.75;
    let spot = servitors[place].group.position;
    let height = spot.y;
    if (action.k === "vandal") {
      reach = 0.35;
      spot = vandals[place].group.position;
      height = spot.y + 1.25;
    }
    // On the side of it that faces you.
    const deltaX = camera.position.x - spot.x;
    const deltaZ = camera.position.z - spot.z;
    const away = Math.hypot(deltaX, deltaZ) + 0.001;
    return [spot.x + (deltaX / away) * reach, height + Math.random() * 0.2 - 0.1, spot.z + (deltaZ / away) * reach];
  }

  // You fired: a tracer from below the eye to the thing you shot at, and a small burst there.
  function noteShot(action) {
    if (view === null) {
      return;
    }
    const end = landingOf(action);
    if (end !== null) {
      shootAt(end);
      flash.position.set(end[0], end[1], end[2]);
    }
  }

  function shootAt(end) {
    shotAt = performance.now();
    // It starts a little ahead of the eye, low and to the right, where a gun's barrel would end.
    const ahead = 1.1;
    const start = [
      camera.position.x + Math.cos(seen.yaw) * 0.35 + Math.sin(seen.yaw) * ahead, camera.position.y - 0.4,
      camera.position.z + Math.sin(seen.yaw) * 0.35 - Math.cos(seen.yaw) * ahead,
    ];
    aimBeam(tracer, start, end);
  }

  function resize() {
    stageWidth = Math.max(1, host.clientWidth);
    stageHeight = Math.max(1, host.clientHeight);
    const pixels = renderer.getPixelRatio();
    renderer.setSize(stageWidth, stageHeight, false);
    if (post !== null) {
      post.resize(Math.round(stageWidth * pixels), Math.round(stageHeight * pixels));
    }
  }
  host.prepend(canvas);
  canvas.after(veil);
  const sharpness = createSharpness(renderer, resize);
  resize();
  if (explorer === null) {
    frame = requestAnimationFrame(loop);
  } else {
    explorer.onReady({ THREE, scene, camera, renderer });
  }

  // What Explore needs besides the camera.
  const explorerTools = {
    drawNow() {
      draw(performance.now());
    },
    setPixelRatio(ratio) {
      renderer.setPixelRatio(ratio);
      resize();
    },
    setAirShare(share) {
      explorerAirShare = share;
    },
    // For the stairs: the two floors, more pieces for them, and the round doors, west and east.
    zones: { up, down },
    buildZone,
    pieceOf,
    vaults,
  };

  const room = {
    update,
    turnBy,
    turnRound,
    lookAt,
    noteShot,
    resize,
    setMotionReduced(isReduced) {
      isStill = isReduced;
    },
    isWebGl() {
      return true;
    },
    // For tests and the card picture: what one picture takes, and a camera of your own.
    drawn() {
      return { ...lastDrawn, hits: lastHits };
    },
    panelAt(index) {
      seenAt.set(PANELS[index].x, PANEL_HEIGHT, PANELS[index].z).project(camera);
      return [(seenAt.x + 1) / 2, (1 - seenAt.y) / 2, seenAt.z];
    },
    setOwnLook(look) {
      ownLook = look;
      goalName = "";
      return ownLook;
    },
    destroy() {
      isGone = true;
      window.clearTimeout(lostTimer);
      cancelAnimationFrame(frame);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      for (const thing of garbage) {
        thing.dispose();
      }
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      veil.remove();
    },
  };
  if (explorer !== null) {
    room.explorerTools = explorerTools;
  }
  return room;
}
