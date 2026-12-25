// Explore: the world of a room, which is the 3D scene of one of the raid and
// dungeon games. The scene draws itself; this file gives it a calm moment to
// show, a free camera, and what flying through its walls needs:
//   - from outside, the walls, roof or floor between you and the room are cut
//     away, so you look into it as into a doll's house;
//   - far off, the haze is thinned so the room stays as clear as from its edge;
//   - in a room of several halls, flying into a door takes you to the next one.
//
// What differs from room to room is in rooms/<game id>.js, as `room`:
//   view                 the calm moment, as the game's own viewFor() makes it
//   background           the colour round it, [red, green, blue], or null
//   air                  { from, to }: where its shader thins the haze, or null
//   isGoneAfterLoss      true when it can't mend itself after losing the graphics
//   cutFor(area)         the shape that is cut, or null: { planes, round, upright }.
//                        A plane is [x, y, z, far, from], pointing out of the
//                        room: what lies past `far` goes when the eye is past
//                        `from`, which is `far` when left out.
//                        round is [x, y, z, radius] or null; upright is how much
//                        height counts for it: 0 for a round wall, 1 for a ball.
//                        isInside(x, y, z), if given, says where nothing opens
//                        although it lies past a wall: rooms beside the hall
//   createGround(tools)  gives groundAt(x, z, nearY); tools: readArea(),
//                        isBlockedAt(x, y, z)
//   doorAt(area, place)  the door an orb is in, { area, at, yaw, pitch }, or null.
//                        With `ride` as well it is a ride instead of a dark moment:
//                        see ride.js
//   build(parts)         scenery of its own: { update(view), dispose() }, or null.
//                        view.weather is the weather outside now, or null. With
//                        weather it also has openAirAt(eye): how much of it is
//                        heard at a place, 0 to 1.
//                        parts.dress(group) makes its things part of the room, so
//                        that they are cut away like the walls
//   follow(eye, view, tools, delta)  what the scene shows from this place
// background, air, doorAt, build and follow may be null.
import { createFinish } from "./finish.js";
import { finishLookFor } from "./finish-looks.js";
import { createRides } from "./ride.js";
import { createFrameCheck, createPace, forgetLevel, isGlowTooMuch, lowerQuality, rememberLevel, startingGlow, startingQuality, startingSharpness } from "./slow-device.js";
import { fieldOfViewFor } from "./view-far.js";
import { createStage } from "./world.js";

// Most device pixels for each CSS pixel, and in the whole picture.
const PIXEL_RATIOS = { high: 2, medium: 1.75, low: 1.25 };
const PIXEL_BUDGETS = { high: 5000000, medium: 3200000, low: 1800000 };
// Phones and tablets get the medium room at most, as in the games.
const HANDHELD_QUERY = "(pointer: coarse) and (max-width: 1100px)";
// How long a wall takes to open, and the dark between two halls lasts.
const CUT_SECONDS = 0.3;
const FADE_SECONDS = 0.3;
// The graphics may be gone for this long before the still view takes over.
const LOST_MILLISECONDS = 3000;
const MOST_PLANES = 10;

// Every surface of a room learns this. It works out where in the room a pixel
// is from its depth, so that lamps, glass and dust are cut like the walls.
const CUT_START = `
  uniform float uCutOn;
  uniform mat4 uCutBack;
  uniform vec2 uCutFrame;
  uniform vec4 uCutPlanes[${MOST_PLANES}];
  uniform float uCutShares[${MOST_PLANES}];
  uniform vec4 uCutRound;
  uniform float uCutUpright;
  uniform float uCutRoundShare;
  uniform vec3 uCutToEye;
  uniform float uAirShare;
  bool isCutAway() {
    vec4 inRoom = uCutBack * vec4(gl_FragCoord.xy / uCutFrame * 2.0 - 1.0, gl_FragCoord.z * 2.0 - 1.0, 1.0);
    vec3 cutPlace = inRoom.xyz / inRoom.w;
    float cutGrain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 0.98 + 0.01;
    for (int index = 0; index < ${MOST_PLANES}; index++) {
      if (uCutShares[index] > cutGrain && dot(uCutPlanes[index].xyz, cutPlace) > uCutPlanes[index].w) {
        return true;
      }
    }
    vec3 fromMiddle = cutPlace - uCutRound.xyz;
    fromMiddle.y *= uCutUpright;
    return uCutRoundShare > cutGrain && dot(fromMiddle, fromMiddle) > uCutRound.w * uCutRound.w && dot(fromMiddle, uCutToEye) > 0.0;
  }
`;
const CUT_TEST = `
    if (uCutOn > 0.5) {
      if (isCutAway()) {
        discard;
      }
    }
`;

// The sharpness for a picture of this size.
function pixelRatioOf(quality, width, height, sharpness) {
  const ratio = Math.min(window.devicePixelRatio, PIXEL_RATIOS[quality]);
  return Math.min(ratio, Math.sqrt(PIXEL_BUDGETS[quality] / (width * height))) * sharpness;
}

// The level of detail to build the room with. Rooms have no ultra.
function detailOf(quality) {
  let detail = quality;
  if (detail === "ultra" || PIXEL_RATIOS[detail] === undefined) {
    detail = "high";
  }
  if (detail === "high" && window.matchMedia(HANDHELD_QUERY).matches) {
    detail = "medium";
  }
  return detail;
}

// The quality of the finishing touches (finish.js). A room has nothing finer than
// high to build, but on ultra its light still streams more smoothly.
function finishQualityOf(quality) {
  const detail = detailOf(quality);
  if (quality === "ultra" && detail === "high") {
    return "ultra";
  }
  return detail;
}

// Teaches the materials of a room to be cut away and to thin their haze.
// Returns { uniforms, dress(group), hasAir(), setRoom(cut), update(...) }.
function createCutAway(THREE, air) {
  const planes = new Float32Array(MOST_PLANES * 4);
  const shares = new Float32Array(MOST_PLANES);
  const round = new Float32Array(4);
  const uniforms = {
    uCutOn: { value: 0 },
    uCutBack: { value: new THREE.Matrix4() },
    uCutFrame: { value: new THREE.Vector2(1, 1) },
    uCutPlanes: { value: planes },
    uCutShares: { value: shares },
    uCutRound: { value: round },
    uCutToEye: { value: new THREE.Vector3() },
    // How much height counts for the round wall: 0 for an upright one, 1 for a ball.
    uCutUpright: { value: 0 },
    uCutRoundShare: { value: 0 },
    uAirShare: { value: 1 },
  };
  const dressed = new WeakSet();
  let cut = null;
  let isAirFound = false;

  function dressMaterial(material) {
    if (dressed.has(material) || typeof material.fragmentShader !== "string" || !material.fragmentShader.includes("void main() {")) {
      return;
    }
    dressed.add(material);
    let shader = material.fragmentShader;
    if (air !== null && shader.includes(air.from)) {
      shader = shader.replace(air.from, air.to);
      isAirFound = true;
    }
    // Before everything else, because the haze may be in a function above main.
    material.fragmentShader = CUT_START + shader.replace("void main() {", `void main() {${CUT_TEST}`);
    // The object is kept: many rooms share one between their materials.
    Object.assign(material.uniforms, uniforms);
    material.needsUpdate = true;
  }

  // Moves one share towards open (1) or shut (0).
  function moveShare(share, isOpen, step) {
    if (isOpen) {
      return Math.min(1, share + step);
    }
    return Math.max(0, share - step);
  }

  return {
    uniforms,
    dress(group) {
      group.traverse((thing) => {
        if (thing.material !== undefined && thing.material !== null) {
          for (const material of [thing.material].flat()) {
            dressMaterial(material);
          }
        }
      });
    },
    hasAir() {
      return isAirFound;
    },
    // Takes the shape of another hall. Every wall starts shut.
    setRoom(nextCut) {
      cut = nextCut;
      planes.fill(0);
      shares.fill(0);
      round.fill(0);
      uniforms.uCutRoundShare.value = 0;
      uniforms.uCutOn.value = 0;
      if (cut === null) {
        return;
      }
      cut.planes.forEach((plane, index) => {
        planes.set(plane.slice(0, 4), index * 4);
      });
      if (cut.round !== null) {
        round.set(cut.round);
        uniforms.uCutUpright.value = cut.upright;
      }
    },
    // Opens what stands between the eye and the room.
    update(camera, width, height, delta, isAtOnce) {
      if (cut === null) {
        return;
      }
      const { x, y, z } = camera.position;
      let step = delta / CUT_SECONDS;
      if (isAtOnce) {
        step = 1;
      }
      let most = 0;
      // Rooms beside the hall count as inside, when it has any.
      const isInside = cut.isInside !== undefined && cut.isInside(x, y, z);
      for (let index = 0; index < cut.planes.length; index += 1) {
        const [acrossX, acrossY, acrossZ, far, from = far] = cut.planes[index];
        shares[index] = moveShare(shares[index], !isInside && acrossX * x + acrossY * y + acrossZ * z > from, step);
        most = Math.max(most, shares[index]);
      }
      if (cut.round !== null) {
        const toEye = uniforms.uCutToEye.value.set(x - round[0], (y - round[1]) * cut.upright, z - round[2]);
        uniforms.uCutRoundShare.value = moveShare(uniforms.uCutRoundShare.value, !isInside && toEye.length() > round[3], step);
        most = Math.max(most, uniforms.uCutRoundShare.value);
      }
      uniforms.uCutOn.value = Number(most > 0);
      uniforms.uCutFrame.value.set(width, height);
      uniforms.uCutBack.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    },
  };
}

// Whether the graphics memory ran out since the last time this was asked.
function hasRunOutOfMemory(context) {
  let hasRunOut = context.isContextLost();
  let mistake = context.getError();
  while (mistake !== context.NO_ERROR && !context.isContextLost()) {
    if (mistake === context.OUT_OF_MEMORY) {
      hasRunOut = true;
    }
    mistake = context.getError();
  }
  return hasRunOut;
}

// Builds the world of a room map (places.js) inside `host`; the options are
// those of createWorld() in world.js. Throws when it can't be built.
export async function createRoomWorld(host, options) {
  const { map, onProgress, onLost, signal } = options;
  const settingsRequest = import(`./rooms/${map.sceneId}.js`);
  // A place where no game is played makes its scene in that file as well.
  let sceneRequest = settingsRequest;
  if (map.hasOwnScene !== true) {
    sceneRequest = import(`../play/${map.sceneId}-scene.js`);
  }
  const [sceneModule, settings] = await Promise.all([sceneRequest, settingsRequest]);
  const { room: plan } = settings;
  onProgress(0.3, "ground");
  // What the player chose, or what this device came down to on an earlier map.
  const quality = startingQuality(options.quality);
  const detail = detailOf(quality);
  const stageHost = document.createElement("div");
  stageHost.className = "explore-room";
  stageHost.style.cssText = "position:absolute;inset:0;overflow:hidden";
  host.append(stageHost);

  const halls = [];
  const state = {
    finish: null, parts: null, cutAway: null, room: null, tools: null, extras: null, stage: null, area: map.starts[0].area, view: null, width: 1, height: 1,
    chosenQuality: options.quality, reachedQuality: quality, isLowering: false, isExtrasStill: false, drawnAt: 0, workStart: 0, fade: null, lostTimer: null, isLostTold: false, rides: null, isDisposed: false, isCapturing: false, budget: detail, isReduced: options.isMotionReduced, weather: null,
  };

  let pace = createPace(startingSharpness(options.quality));
  const frameCheck = createFrameCheck();

  function isStopped() {
    return signal !== null && signal.aborted;
  }

  // What the room calls. The camera is the stage's; a room only mends its own
  // width of view when its size changes, so that is put right here.
  const explorer = {
    // The finishing touches on each picture, in place of the game's own.
    createFinish(THREE, renderer, { exposure }) {
      state.finish = createFinish(THREE, renderer, { quality: finishQualityOf(quality), look: finishLookFor(map), isFilm: true, exposure, hasGlow: startingGlow(options.quality) });
      return state.finish;
    },
    onReady(parts) {
      state.parts = parts;
      state.cutAway = createCutAway(parts.THREE, plan.air);
      state.cutAway.dress(parts.scene);
      // The canvas fills the stage however many pixels it has. Some games leave
      // that to a stylesheet of their own, which isn't loaded here.
      const { style } = parts.renderer.domElement;
      style.display = "block";
      style.width = "100%";
      style.height = "100%";
      if (plan.background !== null) {
        parts.scene.background = new parts.THREE.Color(...plan.background);
      }
    },
    // A piece that was built later: the halls of Flooded Inspection.
    onPart(group) {
      halls.push(group);
      if (state.cutAway !== null) {
        state.cutAway.dress(group);
      }
    },
    beforeDraw({ delta }) {
      const { camera, renderer } = state.parts;
      camera.aspect = state.width / state.height;
      camera.fov = fieldOfViewFor(camera.aspect);
      camera.updateProjectionMatrix();
      const { domElement } = renderer;
      state.cutAway.update(camera, domElement.width, domElement.height, delta, state.isReduced || state.isCapturing);
    },
  };

  function removeAll() {
    if (state.isDisposed) {
      return;
    }
    state.isDisposed = true;
    window.clearTimeout(state.lostTimer);
    if (state.extras !== null) {
      state.extras.dispose();
    }
    if (state.room !== null) {
      state.room.destroy();
    }
    stageHost.remove();
  }

  // Builds what stands round the room. When that fails, the room is there all
  // the same, so that comes back as null and what was half built goes away.
  async function buildExtras() {
    const { scene: roomScene } = state.parts;
    const before = new Set(roomScene.children);
    try {
      return await plan.build({ ...state.parts, tools: state.tools, map, quality: detail, dress: state.cutAway.dress, halls, isMotionReduced: options.isMotionReduced });
    } catch (error) {
      console.warn("[explore] the scenery round " + map.sceneId + " failed", error);
      for (const thing of [...roomScene.children]) {
        if (!before.has(thing)) {
          roomScene.remove(thing);
        }
      }
      return null;
    }
  }

  onProgress(0.35, "place");
  try {
    state.room = await sceneModule.createRoom(stageHost, { quality: detail, isMotionReduced: options.isMotionReduced, onPress() {}, onLost() {}, explorer });
    state.tools = state.room.explorerTools;
    if (plan.air !== null && state.cutAway !== null && !state.cutAway.hasAir()) {
      throw new Error("the haze of the room has other words now: see `air` in rooms/");
    }
    if (state.parts === null || state.tools === undefined) {
      throw new Error("the room has no 3D here");
    }
    if (isStopped()) {
      removeAll();
      return null;
    }
    onProgress(0.8, "place");
    if (plan.build !== null) {
      state.extras = await buildExtras();
    }
  } catch (error) {
    removeAll();
    throw error;
  }
  if (isStopped()) {
    removeAll();
    return null;
  }
  const { THREE, scene, camera, renderer } = state.parts;
  const canvas = renderer.domElement;
  state.cutAway.setRoom(plan.cutFor(state.area));
  state.room.update(plan.view, 0);

  const groundAt = plan.createGround({
    readArea() {
      return state.area;
    },
    isBlockedAt: state.tools.isBlockedAt,
  });

  /* Doors. */

  // Goes dark, calls onDark() with the next hall in place, and grows light again.
  // `isDark` when nothing is seen yet, so that it doesn't have to go dark first.
  function enterArea(area, onDark, isDark = false) {
    if (state.fade === null) {
      state.fade = { area, onDark, seconds: 0, isThere: false };
      if (isDark) {
        state.fade.seconds = FADE_SECONDS;
      }
    }
  }

  function moveFade(delta) {
    const { fade } = state;
    if (fade === null) {
      return;
    }
    fade.seconds += delta;
    if (state.isReduced) {
      fade.seconds = FADE_SECONDS * 2;
    }
    if (!fade.isThere && fade.seconds >= FADE_SECONDS) {
      fade.isThere = true;
      if (state.rides !== null) {
        state.rides.stop();
      }
      state.area = fade.area;
      state.tools.setArea(fade.area);
      state.cutAway.setRoom(plan.cutFor(fade.area));
      fade.onDark();
      state.stage.setArea(fade.area);
    }
    let brightness = Math.abs(1 - fade.seconds / FADE_SECONDS);
    if (fade.seconds >= FADE_SECONDS * 2) {
      state.fade = null;
      brightness = 1;
    }
    state.tools.setBrightness(brightness);
    state.stage.requestFrame();
  }

  function watchDoors() {
    if (plan.doorAt === null || state.fade !== null || state.stage === null) {
      return;
    }
    if (state.rides !== null) {
      if (state.rides.isOn || state.rides.watch(state.area)) {
        return;
      }
    }
    const door = plan.doorAt(state.area, state.stage.flight.place);
    if (door !== null && door.ride === undefined) {
      enterArea(door.area, () => {
        state.stage.flight.goTo(door, true);
      });
    }
  }

  // Moves a ride on. The picture is always drawn anew, with reduced motion as well.
  function moveRide(delta) {
    if (state.rides !== null && state.rides.isOn) {
      state.rides.move(delta, state.isReduced);
      state.stage.requestFrame();
    }
  }

  // Gets out of a ride before its end, on the other side.
  function skipRide() {
    if (state.rides === null || !state.rides.isOn) {
      return;
    }
    const target = state.rides.way;
    enterArea(target.area, () => {
      state.stage.flight.goTo(target, true);
    });
    state.stage.requestFrame();
  }

  /* Drawing. */

  // Sets how many device pixels the room draws for each CSS pixel.
  function setRatio(ratio) {
    state.tools.setPixelRatio(ratio);
  }

  function fitSharpness() {
    setRatio(pixelRatioOf(state.budget, state.width, state.height, pace.sharpness));
  }

  function draw() {
    if (state.isDisposed || renderer.getContext().isContextLost()) {
      return;
    }
    const now = performance.now();
    const delta = Math.min(0.25, (now - state.drawnAt) / 1000);
    state.drawnAt = now;
    state.tools.drawNow(delta);
  }

  // Makes the picture less sharp on a device that can't keep up, then goes down a
  // level: fewer pixels and simpler orbs. The room itself is never built again,
  // but the next map is built for the level this one came down to.
  function afterDraw(milliseconds) {
    if (milliseconds <= 0 || state.isReduced) {
      frameCheck.forget();
      return;
    }
    const now = performance.now();
    const sample = frameCheck.add(milliseconds, now - state.workStart, now);
    if (sample === null) {
      return;
    }
    const step = pace.judge(state.budget, sample);
    if (step === null) {
      return;
    }
    if (step === "lower") {
      // Through the stage, so that the orbs hear of it too.
      state.isLowering = true;
      state.stage.setQuality(lowerQuality(state.budget));
      state.isLowering = false;
    } else {
      if (state.finish.hasGlow && isGlowTooMuch(state.budget, pace.sharpness)) {
        state.finish.setGlow(false);
        // Through the stage, so that the orbs draw their own halos again.
        state.isLowering = true;
        state.stage.setQuality(state.budget);
        state.isLowering = false;
      }
      fitSharpness();
      // That wiped the canvas: an empty screen would flash up.
      state.tools.drawNow(0);
    }
    rememberLevel(state.chosenQuality, state.reachedQuality, pace.sharpness, state.finish.hasGlow);
  }

  // Draws this moment once with `ratio` pixels for each CSS pixel, framed above
  // the band at the picture's foot. Returns a canvas, or null without memory.
  function drawPicture(ratio, bandHeightFor) {
    const context = renderer.getContext();
    hasRunOutOfMemory(context);
    setRatio(ratio);
    const tall = state.height / (1 - bandHeightFor(canvas.width, canvas.height) / canvas.height);
    const wide = (tall * state.width) / state.height;
    camera.setViewOffset(state.width, state.height, (state.width - wide) / 2, 0, wide, tall);
    state.tools.drawNow(0);
    if (hasRunOutOfMemory(context)) {
      return null;
    }
    const picture = document.createElement("canvas");
    picture.width = canvas.width;
    picture.height = canvas.height;
    picture.getContext("2d").drawImage(canvas, 0, 0);
    return picture;
  }

  // The picture for screenshot.js: `longestSide` pixels along its longer side,
  // never more than `mostPixels` in all, or half as many when memory runs out.
  function capture({ longestSide, mostPixels }, bandHeightFor) {
    const context = renderer.getContext();
    if (context.isContextLost()) {
      return null;
    }
    const mostAcross = Math.min(context.getParameter(context.MAX_TEXTURE_SIZE), context.getParameter(context.MAX_RENDERBUFFER_SIZE), ...context.getParameter(context.MAX_VIEWPORT_DIMS));
    const side = Math.max(state.width, state.height);
    const usual = renderer.getPixelRatio();
    let picture = null;
    state.isCapturing = true;
    try {
      for (const share of [1, 0.5]) {
        if (picture === null && !context.isContextLost()) {
          const wanted = Math.min((Math.min(longestSide, mostAcross) + 0.01) / side, Math.sqrt((mostPixels * share) / (state.width * state.height)));
          picture = drawPicture(Math.max(wanted, usual), bandHeightFor);
        }
      }
    } finally {
      state.isCapturing = false;
      camera.clearViewOffset();
      setRatio(usual);
      state.tools.drawNow(0);
      state.drawnAt = performance.now();
    }
    return picture;
  }

  /* The browser may take the graphics away. */

  // Says once that the 3D is gone for good.
  function tellLost() {
    if (!state.isDisposed && !state.isLostTold) {
      state.isLostTold = true;
      onLost();
    }
  }
  function onContextLost() {
    window.clearTimeout(state.lostTimer);
    if (!state.isDisposed) {
      state.lostTimer = window.setTimeout(tellLost, LOST_MILLISECONDS);
    }
  }
  function onContextRestored() {
    window.clearTimeout(state.lostTimer);
    if (state.isDisposed) {
      return;
    }
    if (plan.isGoneAfterLoss) {
      tellLost();
    } else if (state.stage !== null) {
      state.stage.requestFrame();
    }
  }
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);

  const engine = {
    THREE,
    scene,
    camera,
    get hasGlowPass() {
      return state.finish.hasGlow;
    },
    groundAt,
    draw,
    moveOrbs(records, count) {
      if (state.extras !== null && state.extras.moveOrbs !== undefined) {
        state.extras.moveOrbs(records, count);
      }
    },
    applyFar(view) {
      state.view = view;
      state.cutAway.uniforms.uAirShare.value = view.airShare;
      if (state.tools.setAirShare !== undefined) {
        state.tools.setAirShare(view.airShare);
      }
    },
    animate(seconds, delta) {
      state.workStart = performance.now();
      watchDoors();
      moveFade(delta);
      moveRide(delta);
      if (plan.follow !== null) {
        plan.follow(camera.position, state.view, state.tools, delta);
      }
      if (state.extras !== null && !state.isExtrasStill) {
        let weather = null;
        if (state.weather !== null) {
          weather = state.weather.currentState();
        }
        try {
          state.extras.update({ eye: camera.position, view: state.view, seconds, delta, weather });
        } catch (error) {
          // They stay as they stand, rather than stopping every picture after it.
          console.warn("[explore] the scenery stopped moving", error);
          state.isExtrasStill = true;
        }
      }
    },
    afterDraw,
    resize(width, height) {
      if (state.isDisposed) {
        return;
      }
      state.width = width;
      state.height = height;
      state.room.resize();
      fitSharpness();
    },
    // The room stays as it was built; only its sharpness follows. One picked in
    // Settings is judged afresh.
    setQuality(nextQuality) {
      state.budget = detailOf(nextQuality);
      state.reachedQuality = nextQuality;
      state.finish.setQuality(finishQualityOf(nextQuality));
      if (!state.isLowering) {
        state.chosenQuality = nextQuality;
        forgetLevel();
        pace = createPace(1);
        frameCheck.forget();
        state.finish.setGlow(true);
      }
      fitSharpness();
    },
    // The live weather outside (room-weather.js), or null.
    setWeather(weather) {
      state.weather = weather;
    },
    // How much of the weather outside is heard at a place, from 0 to 1.
    openAirAt(place) {
      if (state.extras === null || state.extras.openAirAt === undefined) {
        return 0;
      }
      return state.extras.openAirAt(place);
    },
    // Whether the player rides from one hall to another, what is heard of it (or
    // null), and the way out of it.
    isRiding() {
      return state.rides !== null && state.rides.isOn;
    },
    hearRide() {
      if (state.rides === null) {
        return null;
      }
      return state.rides.heard();
    },
    skipRide,
    // The time away says nothing about how fast the device draws.
    setPaused() {
      frameCheck.forget();
    },
    setMotionReduced(flag) {
      state.isReduced = flag;
      state.room.setMotionReduced(flag);
      if (state.extras !== null && state.extras.setMotionReduced !== undefined) {
        state.extras.setMotionReduced(flag);
      }
    },
    capture,
    getStats() {
      const { info } = renderer;
      return { quality: state.budget, renderScale: pace.sharpness, triangles: info.render.triangles, drawCalls: info.render.calls, textures: info.memory.textures };
    },
    dispose: removeAll,
  };
  // Only a hall with doors can go dark.
  if (state.tools.setArea !== undefined) {
    engine.enterArea = enterArea;
  }
  state.stage = createStage(host, engine, { ...options, quality });
  if (state.tools.ride !== undefined) {
    state.rides = createRides({
      show: state.tools.ride,
      doorAt: plan.doorAt,
      camera,
      getFlight() {
        return state.stage.flight;
      },
      setArea(area) {
        state.area = area;
        state.tools.setArea(area);
        state.cutAway.setRoom(plan.cutFor(area));
        state.stage.setArea(area);
      },
    });
  }
  onProgress(0.9, "light");
  // All shaders are made behind the loading screen, not at the first turn.
  try {
    await state.finish.warmUp(scene, camera);
  } catch (error) {
    console.warn("[explore] the shaders weren't ready in time", error);
  }
  if (isStopped()) {
    state.stage.dispose();
    return null;
  }
  state.stage.drawOnce();
  onProgress(1, "light");
  return state.stage;
}
