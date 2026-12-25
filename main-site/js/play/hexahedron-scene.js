// The room of Hexahedron in 3D: the tumbling cube of the dungeon Prophecy, modelled and
// painted by our own code after screenshots. The rules it shows are in
// js/games/hexahedron*.js.
//
//   const room = await createRoom(host, { quality, isMotionReduced, onPress });
//   room.update(view, time);   // often; the view from viewFor(...)
//   room.lookAt("left");       // turns to a wall ("front", "right", "back", "left") or the "ceiling"
//   room.lookBy(1);            // turns right by quarter turns
//   room.destroy();
//
// onPress(target) hears a tap on something: { k: "shoot", n }, { k: "walk", p },
// { k: "cleanse", w } or { k: "middle" }. Dragging looks round. Everything can be done from
// the panel too, so the canvas is hidden from screen readers.
//
// The room draws only from the view, and starts its animations when a view differs from the
// last. The walls never move: when the room turns, the camera and everybody in it go round,
// which looks the same. With reduced motion the picture simply changes, and one still
// picture is drawn after each change. isWebGl() is false without WebGL 2, and when the
// browser took the graphics away and didn't hand them back.
//
// Files: hexahedron-scene-paint.js (painted surfaces), -room.js (the walls, the blocks, the
// cube and the light), -figures.js (smoke, motes, the Taken, Guardians) and -glow.js (the
// finishing touches on each frame).

import { createGlow } from "./hexahedron-scene-glow.js";
import { createMotes, createTaken, makeBlastRing, makeFire, makeFloorLight, makeOwnSmoke, makePlate, makeSmoke, makeSpark } from "./hexahedron-scene-figures.js";
import { createPictures } from "./hexahedron-scene-paint.js";
import { createRoomShell, EYE, HALF_ROOM, SIDES, SPOT_PLACES, turnView } from "./hexahedron-scene-room.js";
import { createSharpness } from "./room-detail.js";
import { canUseWebGl2, loadThree } from "./verity-scene-common.js";

const WALLS = ["front", "right", "back", "left"];
// How long a turn of the room lasts in the rules, in milliseconds.
const TURN_MILLISECONDS = 2400;
const BLAST_WARNING_MILLISECONDS = 1700;
// How long before it lands the shot itself is in the air.
const BLAST_FLIGHT_MILLISECONDS = 750;
const LOOK_SECONDS = 0.45;
const PILLAR_DISTANCE = 17.5;
// The usual height the camera looks at, and the one that shows the ceiling.
const LOOK_HEIGHT = 8.6;
const LEAST_ANGLE = 62;
const MOST_ANGLE = 86;
// At least this much of the floor fits across the picture, in metres at the middle plate.
const LEAST_WIDTH = 20.5;
// The browser gets this long to hand back graphics it took away. After that there's no room.
const MOST_LOST_MILLISECONDS = 4000;
// How far each Centurion steps aside when both have the same spot, in metres.
const ECHO_ASIDE = 2.6;
const DRAG_START_PIXELS = 10;
const RADIANS_PER_PIXEL = 0.0055;
const MOST_MOTES = 12;
const BURST_COUNT = 8;
const PAINT_DETAILS = { high: 1, medium: 1, low: 0.5 };

// What createRoom gives back when there is no WebGL: the same calls, doing nothing.
function emptyRoom() {
  return {
    update() {},
    lookAt() {},
    lookBy() {},
    setMotionReduced() {},
    resize() {},
    destroy() {},
    isWebGl() {
      return false;
    },
  };
}

function mix(first, second, amount) {
  return first + (second - first) * amount;
}

function clamp(value) {
  return Math.min(Math.max(value, 0), 1);
}

function smoothStep(low, high, value) {
  const share = clamp((value - low) / (high - low));
  return share * share * (3 - 2 * share);
}

// Moves `value` towards `target`, by a share that depends on the time passed.
function ease(value, target, delta, speed) {
  return value + (target - value) * (1 - Math.exp(-delta * speed));
}

// `explorer` is only given by Explore (js/explore/room-world.js), never by the game: { onReady, beforeDraw, createFinish }.
// The room then has nobody in it, no camera, arrow, taps or frame loop of its own, and gives `explorerTools` as well.
export async function createRoom(host, { quality = "medium", isMotionReduced = false, onPress = null, explorer = null }) {
  if (!canUseWebGl2()) {
    return emptyRoom();
  }
  let THREE = null;
  let renderer = null;
  try {
    THREE = await loadThree();
    renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  } catch (error) {
    return emptyRoom();
  }
  const wrapper = document.createElement("div");
  wrapper.style.cssText = "position:relative;width:100%;height:100%;overflow:hidden";
  wrapper.setAttribute("aria-hidden", "true");
  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y";
  // Points to the orb when it is out of the picture.
  const arrow = document.createElement("div");
  arrow.style.cssText = "position:absolute;display:none;top:50%;padding:7px 11px;border-radius:999px;background:rgba(8,10,24,.72);color:#eef8ff;font:600 13px/1.2 system-ui,sans-serif;pointer-events:none";
  wrapper.append(canvas, arrow);
  host.append(wrapper);

  const sharpness = createSharpness(renderer, resize);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // Nothing that throws a shadow ever moves, so the shadows are drawn once.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  // Counted over all the passes of a frame, not only the last.
  renderer.info.autoReset = false;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(LEAST_ANGLE, 1, 0.2, 160);

  // Lets Explore's loading screen breathe between two pieces of work.
  async function restForExplorer() {
    if (explorer !== null) {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    }
  }

  await restForExplorer();
  const pictures = createPictures(THREE, { detail: PAINT_DETAILS[quality] });
  await restForExplorer();
  const shell = createRoomShell(THREE, { scene, pictures, quality });
  await restForExplorer();
  const { uniforms } = shell;
  let glow = null;
  if (explorer === null) {
    glow = createGlow(THREE, renderer, { quality, exposure: 1 });
  } else {
    glow = explorer.createFinish(THREE, renderer, { exposure: 1 });
  }

  /* Everybody who stands on the floor, upright for the side that is the floor now. */

  const stage = new THREE.Group();
  scene.add(stage);
  const taken = createTaken(THREE, uniforms);
  const motes = createMotes(THREE, uniforms);

  // Puts something on the stage: `right` and `back` from the middle, `up` from the floor.
  function stand(mesh, right, up, back) {
    mesh.position.set(right, up, back);
    stage.add(mesh);
    return mesh;
  }

  // Each wall has a plate with a pillar of either kind of smoke, a quarter turn apart.
  const pillars = WALLS.map((wall, index) => {
    const angle = index * (Math.PI / 2);
    const right = Math.sin(angle) * PILLAR_DISTANCE;
    const back = -Math.cos(angle) * PILLAR_DISTANCE;
    return {
      plate: stand(makePlate(THREE, uniforms), right, 0.11, back),
      smoke: { L: stand(makeSmoke(THREE, uniforms, "L"), right, 0.2, back), D: stand(makeSmoke(THREE, uniforms, "D"), right, 0.2, back) },
      shares: { L: 0, D: 0 },
    };
  });
  const orb = stand(makeSpark(THREE, uniforms, { size: 5.5, colour: [0.75, 0.95, 1.1], rays: 1 }), 0, 0, 0);
  // Two places for the Taken; each has a Hobgoblin and a Knight, and shows one of them.
  const foes = [0, 1].map(() => {
    return { sniper: taken.make("sniper"), knight: taken.make("knight"), size: 0, flash: 0, kind: null };
  });
  for (const foe of foes) {
    stage.add(foe.sniper.mesh, foe.knight.mesh);
  }
  const echoes = [0, 1].map((index) => {
    const body = taken.make("centurion");
    const fire = makeFire(THREE, uniforms, { wide: 14.5, tall: 9.5 });
    const floorLight = makeFloorLight(THREE, uniforms);
    floorLight.scale.setScalar(6.5);
    fire.material.uniforms.uSeed.value = index * 3.3;
    body.material.uniforms.uSeed.value = index * 2.1;
    stage.add(body.mesh, fire, floorLight);
    return { ...body, fire, floorLight, size: 0, flash: 0, kick: 0 };
  });
  const guardians = [0, 1, 2].map(() => {
    const guardian = taken.make("guardian");
    stage.add(guardian.mesh);
    return { ...guardian, spot: [0, 0.6, 0] };
  });
  const heaps = { L: [], D: [] };
  for (const kind of ["L", "D"]) {
    for (let count = 0; count < MOST_MOTES; count += 1) {
      const mote = motes.make(kind);
      mote.visible = false;
      stage.add(mote);
      heaps[kind].push(mote);
    }
  }
  // Six places and the middle plate.
  const blastRings = [...SPOT_PLACES, [0, 0]].map(([right, back], index) => {
    let height = 0.07;
    if (index === SPOT_PLACES.length) {
      height = 1.05;
    }
    const ring = stand(makeBlastRing(THREE), right, height, back);
    ring.scale.setScalar(2.4);
    ring.visible = false;
    return ring;
  });
  // The shot on its way to each of those rings.
  const shells = blastRings.map(() => {
    const shell = makeSpark(THREE, uniforms, { size: 5, colour: [0.65, 0.95, 1.5], rays: 0.8 });
    shell.visible = false;
    stage.add(shell);
    return { mesh: shell, from: null };
  });
  const bursts = Array.from({ length: BURST_COUNT }, () => {
    const spark = makeSpark(THREE, uniforms, { size: 1, colour: [0.7, 0.95, 1.2], rays: 0.4 });
    spark.visible = false;
    stage.add(spark);
    return { mesh: spark, age: null, size: 1 };
  });
  const ownSmoke = makeOwnSmoke(THREE, uniforms);
  scene.add(ownSmoke);
  if (explorer !== null) {
    // Nobody is here: of all this only the plates and their smoke stay.
    const kept = new Set(pillars.flatMap(({ plate, smoke }) => { return [plate, smoke.L, smoke.D]; }));
    for (const thing of [...stage.children, ownSmoke]) {
      thing.visible = kept.has(thing);
    }
  }

  /* What is being shown right now. */

  const shown = {
    view: null,
    gameTime: 0,
    gameTimeAt: 0,
    // Which wall the camera faces, in quarter turns to the right, and what it does now.
    wantedLook: 0,
    look: 0,
    wantedTilt: 0,
    tilt: 0,
    dragLook: 0,
    // The turn that is running: null, or where the camera started it.
    turn: null,
    stageShare: 1,
    charge: 0,
  };
  let isReduced = isMotionReduced;
  let frameRequest = null;
  let previousFrameAt = performance.now();
  let isDestroyed = false;
  // When the browser took the graphics away, or null while the room has them.
  let lostAt = null;
  let width = 1;
  let height = 1;

  const basis = new THREE.Matrix4();
  const wantedPosition = new THREE.Vector3();
  const wantedTurn = new THREE.Quaternion();
  const scratch = new THREE.Vector3();
  const lookMatrix = new THREE.Matrix4();
  const upward = new THREE.Vector3();

  // The game's clock now: the last time given, plus what has passed since.
  function gameNow() {
    return shown.gameTime + (performance.now() - shown.gameTimeAt);
  }

  // Stands the stage on the side that is the floor, facing the front one.
  function placeStage(sides) {
    const floor = new THREE.Vector3(...SIDES[sides.floor].normal);
    const right = new THREE.Vector3(...SIDES[sides.right].normal).negate();
    const back = new THREE.Vector3(...SIDES[sides.front].normal);
    basis.makeBasis(right, floor, back);
    stage.quaternion.setFromRotationMatrix(basis);
    stage.position.copy(floor).multiplyScalar(-HALF_ROOM);
    stage.updateMatrixWorld(true);
    uniforms.uFloorUp.value.copy(floor);
    uniforms.uFloorRight.value.copy(right);
  }

  // Where the camera belongs for the way it looks now: behind the middle plate, across from
  // the wall it faces.
  function findCamera() {
    const look = shown.look + shown.dragLook;
    const angle = look * (Math.PI / 2);
    const side = Math.sin(angle);
    const ahead = -Math.cos(angle);
    const tilt = shown.tilt;
    wantedPosition.set(-side * EYE.back, mix(EYE.height, 3.2, tilt), -ahead * EYE.back).applyMatrix4(stage.matrixWorld);
    scratch.set(side * mix(10, 3, tilt), mix(LOOK_HEIGHT, 34, tilt), ahead * mix(10, 3, tilt)).applyMatrix4(stage.matrixWorld);
    upward.set(0, 1, 0).applyQuaternion(stage.quaternion);
    lookMatrix.lookAt(wantedPosition, scratch, upward);
    wantedTurn.setFromRotationMatrix(lookMatrix);
  }

  // Starts what leads from the last view to this one.
  function noticeChanges(previous, view) {
    const hasTurned = previous === null || previous.sides.floor !== view.sides.floor || previous.sides.front !== view.sides.front;
    if (hasTurned) {
      placeStage(view.sides);
      shown.wantedLook = 0;
      shown.look = 0;
      shown.dragLook = 0;
      shown.wantedTilt = 0;
      shown.tilt = 0;
      for (const guardian of guardians) {
        guardian.spot = [0, 0.95, 0];
      }
      shown.turn = null;
      if (previous !== null && !isReduced) {
        shown.turn = { position: camera.position.clone(), quaternion: camera.quaternion.clone(), endsAt: view.openAt };
      }
    }
    if (previous === null || hasTurned) {
      return;
    }
    noticeHits(previous, view);
  }

  // Flashes and bursts for hits, foes that fell and motes that were taken.
  function noticeHits(previous, view) {
    const foesNow = foesIn(view);
    foesIn(previous).forEach((before, index) => {
      if (before === null) {
        return;
      }
      const now = foesNow[index];
      if (now === null || now.kind !== before.kind) {
        burst([SPOT_PLACES[before.spot][0], 1.7, SPOT_PLACES[before.spot][1]], 7);
      } else if (now.hits < before.hits) {
        foes[index].flash = 1;
      }
    });
    if (previous.echoes !== null && view.echoes !== null) {
      view.echoes.forEach((echo, index) => {
        if (echo.hits < previous.echoes[index].hits) {
          echoes[index].flash = 1;
        }
        if (echo.hits === 0 && previous.echoes[index].hits > 0) {
          const [right, back] = echoPlace(view.echoes, index);
          burst([right, 3, back], 16);
        }
      });
    }
    const blastsNow = blastTimes(view);
    blastTimes(previous).forEach((at, index) => {
      if (at !== null && blastsNow[index] === null && view.phase === "echoes") {
        const { x, y, z } = blastRings[index].position;
        burst([x, y + 0.8, z], 13);
      }
    });
    view.walls.forEach((wall, index) => {
      if (wall.isPrimed && !previous.walls[index].isPrimed) {
        const { plate } = pillars[index];
        burst([plate.position.x, 3, plate.position.z], 15);
      }
    });
  }

  // A flash of light that spreads and fades.
  function burst(place, size) {
    if (isReduced) {
      return;
    }
    let free = bursts.find((one) => { return one.age === null; });
    if (free === undefined) {
      free = bursts[0];
    }
    free.age = 0;
    free.size = size;
    free.mesh.position.set(...place);
  }

  // The Taken by their place in the rules (0 and 1): { kind, spot, hits } or null.
  function foesIn(view) {
    const list = [null, null];
    for (const { spot, foe } of view.spots) {
      if (foe !== null) {
        list[foe.index] = { kind: foe.kind, spot, hits: foe.hits };
      }
    }
    return list;
  }

  // When a blast lands on each of the six places and the middle plate, or null.
  function blastTimes(view) {
    const times = view.spots.map((spot) => { return spot.blastAt; });
    times.push(view.middleBlastAt);
    return times;
  }

  // Where a Centurion Echo stands: behind its spot, so that there is room in front of it.
  // When both have the same spot they stand side by side.
  function echoPlace(list, index) {
    const echo = list[index];
    let place = [(index * 2 - 1) * 6, -9];
    if (echo.spot !== null) {
      place = SPOT_PLACES[echo.spot];
    }
    let aside = 0;
    if (echo.spot !== null && echo.spot === list[1 - index].spot) {
      aside = (index * 2 - 1) * ECHO_ASIDE;
    }
    const distance = Math.hypot(...place);
    return [place[0] * 1.35 - (place[1] / distance) * aside, place[1] * 1.35 + (place[0] / distance) * aside];
  }

  /* Each frame. */

  function updateCamera(delta, now) {
    const lookShare = 1 - Math.exp((-delta * 3) / LOOK_SECONDS);
    if (isReduced) {
      shown.look = shown.wantedLook;
      shown.tilt = shown.wantedTilt;
    } else {
      shown.look += (shown.wantedLook - shown.look) * lookShare;
      shown.tilt += (shown.wantedTilt - shown.tilt) * lookShare;
    }
    findCamera();
    if (shown.turn === null) {
      camera.position.copy(wantedPosition);
      camera.quaternion.copy(wantedTurn);
      shown.stageShare = 1;
    } else {
      const progress = clamp(1 - (shown.turn.endsAt - now) / TURN_MILLISECONDS);
      const share = smoothStep(0.06, 0.94, progress);
      // Lifted off the plate, round the cube, and down on the new floor.
      turnView(shown.turn, { position: wantedPosition, quaternion: wantedTurn }, share, camera);
      shown.stageShare = smoothStep(0.72, 1, progress);
      if (progress >= 1) {
        shown.turn = null;
      }
    }
    const aspect = width / height;
    const forWidth = 2 * Math.atan(LEAST_WIDTH / 2 / EYE.back / aspect) * (180 / Math.PI);
    camera.fov = Math.min(MOST_ANGLE, Math.max(LEAST_ANGLE, forWidth));
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  // The targets, the faces of the cube and the light on the floor.
  function updateLights(view, delta) {
    const glows = [0, 0, 0, 0, 0, 0];
    for (const side of view.litFaces) {
      glows[side] = 0.4;
    }
    if (view.orb !== null) {
      glows[view.sides[view.orb]] = 1;
    }
    for (const wall of view.walls) {
      if (wall.isPrimed) {
        glows[wall.side] = 1.25;
        // The plate in the middle is ready too.
        glows[view.sides.floor] = 1.25;
      }
    }
    if (view.phase === "echoes" || view.phase === "done") {
      glows.fill(0.8);
    }
    for (let side = 0; side < 6; side += 1) {
      uniforms.uSideGlow.value[side] = ease(uniforms.uSideGlow.value[side], glows[side], delta, 5);
      let face = 0;
      if (view.litFaces.includes(side)) {
        face = 1;
      }
      uniforms.uFaceGlow.value[side] = ease(uniforms.uFaceGlow.value[side], face, delta, 3);
    }
    for (const { spot, isLit } of view.spots) {
      let light = 0;
      if (isLit) {
        light = shown.stageShare;
      }
      uniforms.uSpotLight.value[spot] = ease(uniforms.uSpotLight.value[spot], light, delta, 9);
    }
    let charge = 0;
    if (view.phase === "echoes") {
      charge = shown.stageShare;
    }
    shown.charge = ease(shown.charge, charge, delta, 1.8);
    uniforms.uCharge.value = shown.charge;
  }

  function updatePillars(view, delta) {
    // With the orb overhead every wall that fits will do; otherwise only the orb's own wall.
    const isOrbOverhead = view.orb !== null && !WALLS.includes(view.orb);
    view.walls.forEach((wall, index) => {
      const pillar = pillars[index];
      for (const kind of ["L", "D"]) {
        let wanted = 0;
        if (wall.pillar === kind && !wall.isPrimed) {
          wanted = shown.stageShare;
        }
        pillar.shares[kind] = ease(pillar.shares[kind], wanted, delta, 6);
        pillar.smoke[kind].material.uniforms.uShare.value = pillar.shares[kind];
        pillar.smoke[kind].visible = pillar.shares[kind] > 0.01;
      }
      pillar.plate.visible = shown.stageShare > 0.02;
      let light = 0;
      if (wall.isPrimed || (wall.canCleanse && (isOrbOverhead || wall.hasOrb))) {
        light = 1;
      }
      pillar.plate.material.uniforms.uGlow.value = ease(pillar.plate.material.uniforms.uGlow.value, light, delta, 6);
    });
    orb.visible = view.orb !== null && shown.stageShare > 0.02;
    if (view.orb !== null) {
      const index = WALLS.indexOf(view.orb);
      let bob = Math.sin(uniforms.uSeconds.value * 1.3) * 0.5;
      if (isReduced) {
        bob = 0;
      }
      if (index === -1) {
        orb.position.set(bob * 0.5, HALF_ROOM * 2 - 2.4, 0);
      } else {
        const angle = index * (Math.PI / 2);
        orb.position.set(Math.sin(angle) * (HALF_ROOM - 2.2), HALF_ROOM + 0.8 + bob, -Math.cos(angle) * (HALF_ROOM - 2.2));
      }
    }
  }

  // Shows or hides somebody by growing out of the floor and fading back into it.
  function showFigure(figure, mesh, isUp, scale, delta) {
    let wanted = 0;
    if (isUp) {
      wanted = shown.stageShare;
    }
    figure.size = ease(figure.size, wanted, delta, 9);
    figure.flash = Math.max(0, figure.flash - delta * 4);
    mesh.visible = figure.size > 0.02;
    mesh.scale.set(scale * (0.6 + 0.4 * figure.size), scale * figure.size, scale * (0.6 + 0.4 * figure.size));
  }

  // Turns somebody to face the players' side of the middle.
  function faceMiddle(mesh) {
    mesh.rotation.y = Math.atan2(-mesh.position.x, 3 - mesh.position.z);
  }

  function updateFoes(view, delta) {
    foesIn(view).forEach((foe, index) => {
      const place = foes[index];
      if (foe !== null) {
        if (foe.kind !== place.kind) {
          place.kind = foe.kind;
          place.size = 0;
        }
        const [right, back] = SPOT_PLACES[foe.spot];
        for (const kind of ["sniper", "knight"]) {
          place[kind].mesh.position.set(right, 0, back);
          faceMiddle(place[kind].mesh);
        }
      }
      for (const kind of ["sniper", "knight"]) {
        const { mesh, material } = place[kind];
        if (place.kind === kind) {
          showFigure(place, mesh, foe !== null, { sniper: 1.3, knight: 1.3 }[kind], delta);
          material.uniforms.uFlash.value = place.flash;
        } else {
          mesh.visible = false;
        }
      }
    });
    echoes.forEach((echo, index) => {
      let isUp = false;
      if (view.echoes !== null) {
        const now = view.echoes[index];
        isUp = now.hits > 0;
        const [right, back] = echoPlace(view.echoes, index);
        echo.mesh.position.set(right, 0, back);
        echo.fire.position.set(right, 0, back);
        echo.floorLight.position.set(right, 0.09, back);
        faceMiddle(echo.mesh);
      }
      showFigure(echo, echo.mesh, isUp, 1.4, delta);
      // It rocks back when it fires or is hit.
      echo.kick = Math.max(0, echo.kick - delta * 2.5);
      echo.mesh.rotation.x = -0.16 * Math.max(echo.kick, echo.flash * 0.35);
      echo.floorLight.visible = echo.mesh.visible;
      echo.floorLight.material.uniforms.uShare.value = echo.size;
      echo.material.uniforms.uFlash.value = echo.flash * 0.6;
      echo.fire.visible = echo.mesh.visible;
      echo.fire.material.uniforms.uShare.value = echo.size * (1 + echo.flash * 0.5);
    });
  }

  function updateGuardians(view, delta) {
    guardians.forEach((guardian, index) => {
      const seat = view.seats[index];
      guardian.mesh.visible = seat !== undefined && shown.stageShare > 0.02;
      if (seat === undefined) {
        return;
      }
      // Side by side, when more than one stands in the same place.
      const shift = (index - (view.seats.length - 1) / 2) * 0.95;
      let wanted = [shift, 0.95, 0.6];
      if (seat.spot !== null) {
        wanted = [SPOT_PLACES[seat.spot][0] + shift, 0, SPOT_PLACES[seat.spot][1] + 1.1];
      }
      let speed = 9;
      if (isReduced) {
        speed = 1000;
      }
      const spot = guardian.spot.map((value, axis) => { return ease(value, wanted[axis], delta, speed); });
      guardian.spot = spot;
      guardian.mesh.position.set(...spot);
      guardian.mesh.scale.setScalar(1.05 * shown.stageShare);
      // Their back to you, a little towards the middle.
      guardian.mesh.rotation.y = Math.PI + spot[0] * 0.05;
      let light = 0.045;
      if (seat.isYou) {
        light = 0.11;
      }
      guardian.material.uniforms.uFlash.value = light;
    });
  }

  function updateMotes(view, seconds) {
    const used = { L: 0, D: 0 };
    for (const { spot, motes: kinds } of view.spots) {
      kinds.forEach((kind, heap) => {
        for (let count = 0; count < 3 && used[kind] < MOST_MOTES; count += 1) {
          const mote = heaps[kind][used[kind]];
          used[kind] += 1;
          const [right, back] = SPOT_PLACES[spot];
          mote.position.set(right - 1.1 + count * 1.05, 0.12 * Math.sin(seconds * 2 + count), back - 0.5 + ((count + heap) % 2) * 0.8 - heap * 1.1);
          mote.rotation.y = seconds * 0.9 + count * 1.7;
          mote.visible = shown.stageShare > 0.5;
        }
      });
    }
    for (const kind of ["L", "D"]) {
      for (let index = used[kind]; index < MOST_MOTES; index += 1) {
        heaps[kind][index].visible = false;
      }
    }
  }

  function updateBlasts(view, delta, now) {
    blastTimes(view).forEach((at, index) => {
      const ring = blastRings[index];
      ring.visible = at !== null;
      if (at !== null) {
        ring.material.uniforms.uShare.value = clamp(1 - (at - now) / BLAST_WARNING_MILLISECONDS);
      }
      moveShell(view, shells[index], ring.position, at, now);
    });
    for (const one of bursts) {
      if (one.age !== null) {
        one.age += delta / 0.55;
        if (one.age >= 1) {
          one.age = null;
        } else {
          one.mesh.material.uniforms.uSize.value = one.size * (0.35 + 0.65 * Math.sqrt(one.age)) * (1 - one.age * 0.5);
        }
      }
      one.mesh.visible = one.age !== null;
    }
  }

  // Flies a shot from the nearest Centurion that still stands to where it lands at `at`.
  function moveShell(view, shell, target, at, now) {
    const isFlying = at !== null && at - now < BLAST_FLIGHT_MILLISECONDS && view.echoes !== null && !isReduced;
    if (!isFlying) {
      shell.from = null;
      shell.mesh.visible = false;
      return;
    }
    if (shell.from === null) {
      let leastDistance = Infinity;
      view.echoes.forEach((echo, index) => {
        const { x, z } = echoes[index].mesh.position;
        const distance = Math.hypot(x - target.x, z - target.z);
        if (echo.hits > 0 && distance < leastDistance) {
          leastDistance = distance;
          shell.from = { x, z, index };
        }
      });
      if (shell.from === null) {
        return;
      }
      echoes[shell.from.index].kick = 1;
    }
    const share = clamp(1 - (at - now) / BLAST_FLIGHT_MILLISECONDS);
    const rise = Math.sin(share * Math.PI) * 1.6;
    shell.mesh.position.set(mix(shell.from.x, target.x, share), mix(2.4, target.y + 0.4, share) + rise, mix(shell.from.z, target.z, share));
    shell.mesh.visible = true;
  }

  // The arrow to the orb, when the camera doesn't look at its wall.
  function updateArrow(view) {
    const index = WALLS.indexOf(view.orb);
    let word = "";
    if (view.phase === "side" && shown.turn === null && view.orb !== null) {
      if (index === -1) {
        if (shown.wantedTilt === 0) {
          word = "↑ Orb";
        }
      } else {
        const turns = (((index - shown.wantedLook) % 4) + 4) % 4;
        word = ["", "Orb →", "← Orb behind →", "← Orb"][turns];
      }
    }
    arrow.style.display = "none";
    if (word === "") {
      return;
    }
    arrow.textContent = word;
    arrow.style.display = "block";
    arrow.style.left = "auto";
    arrow.style.right = "auto";
    arrow.style.top = "46%";
    arrow.style.transform = "none";
    if (word === "Orb →") {
      arrow.style.right = "10px";
    } else if (word === "← Orb") {
      arrow.style.left = "10px";
    } else {
      arrow.style.left = "50%";
      arrow.style.transform = "translateX(-50%)";
      arrow.style.top = "12px";
    }
  }

  // Moves everything on by `delta` seconds and draws the picture.
  function draw(delta) {
    const { view } = shown;
    if (view === null || isDestroyed) {
      return;
    }
    let seconds = (performance.now() / 1000) % 3600;
    if (isReduced) {
      seconds = 3.7;
    }
    uniforms.uSeconds.value = seconds;
    const now = gameNow();
    if (explorer === null) {
      updateCamera(delta, now);
    }
    updateLights(view, delta);
    updatePillars(view, delta);
    if (explorer === null) {
      updateFoes(view, delta);
      updateGuardians(view, delta);
      updateMotes(view, seconds);
      updateBlasts(view, delta, now);
      updateArrow(view);
    } else {
      orb.visible = false;
      explorer.beforeDraw({ seconds, delta });
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    }
    renderer.info.reset();
    glow.render(scene, camera);
  }

  function frame() {
    frameRequest = null;
    if (isDestroyed) {
      return;
    }
    const time = performance.now();
    sharpness.noteFrame(time - previousFrameAt);
    const delta = Math.min(0.25, (time - previousFrameAt) / 1000);
    previousFrameAt = time;
    draw(delta);
    askForFrame();
  }

  // Keeps the loop going, but not while the page is hidden or motion is reduced.
  function askForFrame() {
    if (explorer === null && frameRequest === null && !isDestroyed && !isReduced && !document.hidden) {
      frameRequest = requestAnimationFrame(frame);
    }
  }

  let stillTimer = null;

  // With reduced motion: one picture of how things are, soon after a change.
  function drawStill() {
    clearTimeout(stillTimer);
    stillTimer = setTimeout(() => {
      if (isReduced && explorer === null) {
        shown.turn = null;
        draw(10);
      }
    }, 30);
  }

  /* Tapping things and looking round. */

  // Everything that can be tapped now: { target, position on the stage, radius in metres }.
  // `rank` puts small things in front of the big ones they stand on.
  function tapSpots(view) {
    const spots = [];
    foesIn(view).forEach((foe, index) => {
      if (foe !== null) {
        spots.push({ target: { k: "shoot", n: index }, position: [SPOT_PLACES[foe.spot][0], 1.6, SPOT_PLACES[foe.spot][1]], radius: 1.4, rank: 0.6 });
      }
    });
    if (view.echoes !== null) {
      view.echoes.forEach((echo, index) => {
        if (echo.hits > 0) {
          const [right, back] = echoPlace(view.echoes, index);
          spots.push({ target: { k: "shoot", n: index }, position: [right, 2.4, back], radius: 2.6, rank: 0.7 });
        }
      });
    }
    SPOT_PLACES.forEach(([right, back], index) => {
      spots.push({ target: { k: "walk", p: index }, position: [right, 0.2, back], radius: 2.4, rank: 1 });
    });
    spots.push({ target: { k: "middle" }, position: [0, 0.8, 0], radius: 4, rank: 1 });
    view.walls.forEach((wall, index) => {
      if (wall.pillar !== null) {
        const { x, z } = pillars[index].plate.position;
        spots.push({ target: { k: "cleanse", w: index }, position: [x, 2.8, z], radius: 3, rank: 0.9 });
      }
    });
    return spots;
  }

  // The thing under a point of the screen, or null. The closest fit wins, and small things
  // are never harder to hit than a 44 pixel button.
  function targetAt(clientX, clientY) {
    if (shown.view === null || shown.turn !== null) {
      return null;
    }
    const box = canvas.getBoundingClientRect();
    const pixelsPerMetre = height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    let best = null;
    let bestShare = 1;
    for (const { target, position, radius, rank } of tapSpots(shown.view)) {
      scratch.set(...position).applyMatrix4(stage.matrixWorld);
      const distance = scratch.distanceTo(camera.position);
      scratch.project(camera);
      if (scratch.z > 1) {
        continue;
      }
      const reach = Math.max(22, (radius / distance) * pixelsPerMetre);
      const across = (scratch.x * 0.5 + 0.5) * width - (clientX - box.left);
      const down = (0.5 - scratch.y * 0.5) * height - (clientY - box.top);
      const share = Math.hypot(across, down) / reach;
      if (share < 1 && share * rank < bestShare) {
        best = target;
        bestShare = share * rank;
      }
    }
    return best;
  }

  let drag = null;

  function onPointerDown(event) {
    if (event.isPrimary) {
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, isLooking: false };
    }
  }

  function onPointerMove(event) {
    // The button was let go outside the picture, where nobody told the room.
    if (drag !== null && event.pointerId === drag.id && event.pointerType === "mouse" && event.buttons === 0) {
      dropDrag();
    }
    if (drag === null || event.pointerId !== drag.id) {
      if (event.pointerType === "mouse") {
        canvas.style.cursor = "grab";
        if (targetAt(event.clientX, event.clientY) !== null) {
          canvas.style.cursor = "pointer";
        }
      }
      return;
    }
    const across = event.clientX - drag.x;
    if (!drag.isLooking && Math.abs(across) > DRAG_START_PIXELS) {
      drag.isLooking = true;
      canvas.setPointerCapture(event.pointerId);
    }
    if (drag.isLooking) {
      shown.dragLook = (-across * RADIANS_PER_PIXEL) / (Math.PI / 2);
      if (isReduced) {
        drawStill();
      }
    }
  }

  // Lets go: the camera settles on the wall it is closest to.
  function onPointerUp(event) {
    if (drag === null || event.pointerId !== drag.id) {
      return;
    }
    // The browser took the finger away, to scroll the page: look where it looked before.
    if (event.type === "pointercancel") {
      dropDrag();
      return;
    }
    if (drag.isLooking) {
      settleLook();
    } else if (onPress !== null) {
      const target = targetAt(event.clientX, event.clientY);
      if (target !== null) {
        onPress(target);
      }
    }
    drag = null;
  }

  // Forgets a pull that never ended, and swings back.
  function dropDrag() {
    drag = null;
    shown.look += shown.dragLook;
    shown.dragLook = 0;
    if (isReduced) {
      drawStill();
    }
  }

  function settleLook() {
    shown.look += shown.dragLook;
    // A short pull is enough to go on to the next wall.
    shown.wantedLook = Math.round(shown.wantedLook + shown.dragLook + Math.sign(shown.dragLook) * 0.28);
    shown.dragLook = 0;
    if (isReduced) {
      drawStill();
    }
  }

  function onVisibilityChange() {
    // The wait for lost graphics starts when somebody is looking again.
    if (lostAt !== null) {
      lostAt = performance.now();
    }
    previousFrameAt = performance.now();
    askForFrame();
  }

  // The browser took the graphics away; it can hand them back later.
  function onContextLost(event) {
    event.preventDefault();
    lostAt = performance.now();
  }

  function onContextRestored() {
    lostAt = null;
    renderer.shadowMap.needsUpdate = true;
    if (isReduced) {
      drawStill();
    }
  }

  function resize() {
    width = Math.max(1, wrapper.clientWidth);
    height = Math.max(1, wrapper.clientHeight);
    renderer.setSize(width, height, false);
    glow.setSize(canvas.width, canvas.height);
    ownSmoke.material.uniforms.uAspect.value = width / height;
    if (isReduced) {
      drawStill();
    }
  }

  if (explorer !== null) {
    explorer.onReady({ THREE, scene, camera, renderer });
  }
  if (explorer === null) {
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
  }
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);
  document.addEventListener("visibilitychange", onVisibilityChange);
  const observer = new ResizeObserver(resize);
  observer.observe(wrapper);
  resize();

  // Frees everything the room made: models, materials, pictures and the canvas.
  function destroy() {
    if (isDestroyed) {
      return;
    }
    isDestroyed = true;
    clearTimeout(stillTimer);
    if (frameRequest !== null) {
      cancelAnimationFrame(frameRequest);
    }
    observer.disconnect();
    document.removeEventListener("visibilitychange", onVisibilityChange);
    scene.traverse((item) => {
      if (item.isMesh) {
        item.geometry.dispose();
        item.material.dispose();
      }
    });
    shell.dispose();
    taken.dispose();
    motes.dispose();
    pictures.dispose();
    glow.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    wrapper.remove();
  }

  // Looks at a wall, given as quarter turns from where the camera looks now.
  function turnLook(turns) {
    shown.wantedLook += turns;
    shown.wantedTilt = 0;
    if (isReduced) {
      drawStill();
    }
  }

  const room = {
    update(view, time) {
      const previous = shown.view;
      shown.gameTime = time;
      shown.gameTimeAt = performance.now();
      noticeChanges(previous, view);
      shown.view = view;
      if (isReduced) {
        drawStill();
      }
      askForFrame();
    },
    lookAt(wall) {
      if (wall === "ceiling") {
        shown.wantedTilt = 1;
        if (isReduced) {
          drawStill();
        }
        return;
      }
      const index = WALLS.indexOf(wall);
      if (index !== -1) {
        // The short way round.
        const turns = (((index - shown.wantedLook) % 4) + 4) % 4;
        turnLook([0, 1, 2, -1][turns]);
      }
    },
    lookBy(steps) {
      turnLook(steps);
    },
    setMotionReduced(flag) {
      isReduced = Boolean(flag);
      previousFrameAt = performance.now();
      if (isReduced) {
        drawStill();
      }
      askForFrame();
    },
    resize,
    destroy,
    isWebGl() {
      return !isDestroyed && (lostAt === null || document.hidden || performance.now() - lostAt < MOST_LOST_MILLISECONDS);
    },
    // For the test page: what the last picture cost.
    drawnCounts() {
      return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
    },
  };
  if (explorer !== null) {
    room.explorerTools = {
      drawNow(delta) {
        draw(delta);
      },
      setPixelRatio(ratio) {
        renderer.setPixelRatio(ratio);
        resize();
      },
      isBlockedAt() {
        return false;
      },
    };
  }
  return room;
}
