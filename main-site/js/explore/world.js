// The world of a map: picks the pond, the room or the still view, and keeps
// the rules both kinds of 3D world share: the order of a frame, where
// everybody's orb is, names, spots, and when a picture is needed at all.
//
// pond-world.js and room-world.js build the 3D and hand it over as an
// "engine"; createStage() here makes the world object the screen uses.
//
// What an engine is:
//   THREE, scene, camera   the camera's rotation order must be YXZ
//   hasGlowPass            whether bright things glow by themselves
//   groundAt(x, z, nearY)  as flight.js wants it
//   isSelfDriven           true when the scene has a loop of its own (rooms):
//                          it calls stage.advance(seconds, delta) before each
//                          picture. Else the stage runs the loop
//   draw()                 one picture. A self-driven engine's draw() goes
//                          through stage.advance() as well
//   applyFar(view)         the answer of view-far.js: air, sky, mist
//   moveOrbs(orbs, count)  the first `count` records are this frame's orbs,
//                          your own first: { id, x, y, z, speedX, speedZ,
//                          isInWater, isOwn }. The records are used again
//   animate(seconds, delta) weather and scenery
//   afterDraw(milliseconds) for judging how fast the device is
//   resize(width, height), setPixelBudget... are the engine's own business
//   setQuality, setMotionReduced, setWeather, setPaused, ripple
//   enterArea(area, onDark) rooms with several halls: fade, call onDark()
//                          when it is dark, then stage.setArea(area)
//   capture(limits, bandHeightFor), getStats(), dispose()
// Everything after draw() may be left out.
import { createFlight } from "./flight.js";
import { NEAR_LEAST, ORB_SEEN_DISTANCE, POD_SEEN_DISTANCE, SWELL_DISTANCE, WAKE_ORBS } from "./limits.js";
import { OWN_ID, createOrbs } from "./orbs.js";
import { mapPicture } from "./places.js";
import { createStillWorld } from "./still-world.js";
import { farView, fieldOfViewFor } from "./view-far.js";

// With reduced motion, a picture this often even when nothing moves.
const STILL_FRAME_SECONDS = 1;
const LONGEST_DELTA_SECONDS = 0.25;
// How quickly the measured speed of an orb follows the real one.
const SPEED_EASE_SECONDS = 0.15;
// Moving faster than this between two frames is a jump, not a speed.
const JUMP_SPEED = 400;

// Whether this browser can draw WebGL 2 at all. The test's context is handed
// back at once.
function hasWebGl2() {
  try {
    const context = document.createElement("canvas").getContext("webgl2");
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

// Builds the world of `map` inside `host`. Never throws: without WebGL 2, or
// after an error, it resolves to the still world. `signal` stops it, which
// resolves to null. onProgress(share, step) is told how far it is, with step
// "fetch", "ground", "place" or "light". `isStill` asks for the still world.
export async function createWorld(host, options) {
  const { map, onProgress = () => {}, onLost = () => {}, signal = null, others = [], isMotionReduced = false, isStill = false } = options;
  let world = null;
  let isLost = false;
  // The device took the 3D away for good: the map's picture stands in for it.
  function onLostForGood() {
    isLost = true;
    if (world !== null) {
      world.showPicture();
    }
    onLost();
  }
  const parts = { ...options, map, onProgress, onLost: onLostForGood, signal, others, isMotionReduced };
  if (!isStill && hasWebGl2()) {
    try {
      onProgress(0, "fetch");
      if (map.kind === "pond") {
        const { createPondWorld } = await import("./pond-world.js");
        world = await createPondWorld(host, parts);
      } else {
        const { createRoomWorld } = await import("./room-world.js");
        world = await createRoomWorld(host, parts);
      }
    } catch (error) {
      if (signal === null || !signal.aborted) {
        console.error("[explore] the place could not be built", error);
      }
    }
  }
  if (signal !== null && signal.aborted) {
    if (world !== null) {
      world.dispose();
    }
    host.replaceChildren();
    return null;
  }
  if (world === null) {
    host.replaceChildren();
    world = createStillWorld(host, parts);
    onProgress(1, "light");
  } else if (isLost) {
    world.showPicture();
  }
  return world;
}

// The records handed to engine.moveOrbs, made once.
function makeOrbRecords() {
  const records = [];
  for (let index = 0; index < WAKE_ORBS; index += 1) {
    records.push({ id: "", x: 0, y: 0, z: 0, speedX: 0, speedZ: 0, isInWater: false, isOwn: index === 0 });
  }
  return records;
}

// The element the names and speech bubbles are written in, over the canvas.
function makeLayer(host) {
  const layer = document.createElement("div");
  layer.className = "explore-names";
  layer.style.cssText = "position:absolute;inset:0;overflow:hidden;pointer-events:none";
  host.append(layer);
  return layer;
}

// Makes the world object of SPEC section 7 out of an engine (see the top of
// this file). Besides that object's own methods it has advance(), setArea()
// and requestFrame() for the engine.
export function createStage(host, engine, { map, others = [], isMotionReduced = false, quality = "medium" }) {
  const { THREE, scene, camera } = engine;
  camera.rotation.order = "YXZ";
  const flight = createFlight({ start: map.starts[0], map, groundAt: engine.groundAt });
  const layer = makeLayer(host);
  const orbs = createOrbs(THREE, { scene, layer, quality, hasGlowPass: engine.hasGlowPass === true, isMotionReduced, groundAt: engine.groundAt });
  const listeners = new Set();
  const records = makeOrbRecords();
  // What is known about everybody else, by id: the person from setOthers and
  // where their orb is.
  const people = new Map();
  const view = {};
  // The picture over the canvas once the graphics are gone for good.
  let standIn = null;
  const ownSpot = { x: 0, y: 0, z: 0, share: 1, speed: 0, isInWater: false };
  const state = {
    follower: null, isReduced: isMotionReduced, isRunning: false, isPaused: false, isDisposed: false, isDirty: true, isAnybodyMoving: false,
    area: map.starts[0].area, wasInWater: false, wasOutside: false, seconds: 0, lastFrameAt: 0, lastDrawAt: -Infinity, frame: 0, framesPerSecond: 0,
    colour: 0, quality,
  };

  // Calls an engine function that may have been left out.
  function tellEngine(name, ...values) {
    if (typeof engine[name] === "function") {
      return engine[name](...values);
    }
    return undefined;
  }

  // Tells the screen that something changed ("water-in" and so on).
  function tell(change) {
    for (const listener of [...listeners]) {
      listener(change);
    }
  }

  // With reduced motion the next frame is drawn even if nothing moves.
  function requestFrame() {
    state.isDirty = true;
  }

  // Puts the camera where the eye is and lets the engine fit air and sky.
  function placeCamera() {
    const { eye } = flight;
    camera.position.set(eye.x, eye.y, eye.z);
    camera.rotation.set(eye.pitch, eye.yaw, 0);
    farView(eye, map, orbs.nearestDistance(), view);
    camera.near = view.near;
    camera.far = view.far;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    tellEngine("applyFar", view);
  }

  // Where somebody's orb is in this frame, or false when it isn't seen.
  function movePerson(person, now, delta) {
    const { spot } = person;
    const answer = state.follower.at(person.id, now);
    if (answer === null || answer === undefined) {
      return false;
    }
    const beforeX = spot.x;
    const beforeZ = spot.z;
    spot.x = answer.x;
    spot.y = answer.y;
    spot.z = answer.z;
    spot.share = answer.share;
    spot.speed = answer.speed;
    spot.isMoving = answer.isMoving;
    spot.isInWater = false;
    // On the water everybody rides the swell of this screen, not their own.
    const ground = engine.groundAt(spot.x, spot.z, spot.y);
    if (ground.kind === "water" && Math.abs(spot.y - ground.height) <= SWELL_DISTANCE) {
      spot.y = ground.height;
      spot.isInWater = true;
    }
    if (delta > 0) {
      let speedX = (spot.x - beforeX) / delta;
      let speedZ = (spot.z - beforeZ) / delta;
      if (!person.isSeen || Math.hypot(speedX, speedZ) > JUMP_SPEED) {
        speedX = 0;
        speedZ = 0;
      }
      const ease = 1 - Math.exp(-delta / SPEED_EASE_SECONDS);
      person.speedX += (speedX - person.speedX) * ease;
      person.speedZ += (speedZ - person.speedZ) * ease;
    }
    person.distance = Math.hypot(spot.x - flight.place.x, spot.y - flight.place.y, spot.z - flight.place.z);
    let mostDistance = ORB_SEEN_DISTANCE;
    if (tellEngine("isRiding") === true) {
      // Somebody else in the same pod may be at the other end of the way by now.
      mostDistance = POD_SEEN_DISTANCE;
    }
    return answer.area === state.area && person.distance <= mostDistance;
  }

  // Writes one record for engine.moveOrbs.
  function writeRecord(record, id, spot, speedX, speedZ) {
    record.id = id;
    record.x = spot.x;
    record.y = spot.y;
    record.z = spot.z;
    record.speedX = speedX;
    record.speedZ = speedZ;
    record.isInWater = spot.isInWater;
  }

  // Moves everybody's orb, your own included, and tells the engine of them.
  function moveOrbs(now, delta) {
    let count = 1;
    ownSpot.speedX = 0;
    ownSpot.speedZ = 0;
    if (delta > 0) {
      ownSpot.speedX = (flight.place.x - ownSpot.x) / delta;
      ownSpot.speedZ = (flight.place.z - ownSpot.z) / delta;
    }
    ownSpot.x = flight.place.x;
    ownSpot.y = flight.place.y;
    ownSpot.z = flight.place.z;
    ownSpot.speed = flight.speed;
    if (ownSpot.isInWater !== flight.isInWater) {
      ownSpot.isInWater = flight.isInWater;
      orbs.setOwn({ colour: state.colour, isInWater: flight.isInWater });
    }
    orbs.place(OWN_ID, ownSpot);
    writeRecord(records[0], OWN_ID, ownSpot, ownSpot.speedX, ownSpot.speedZ);
    state.isAnybodyMoving = false;
    for (const person of people.values()) {
      const isSeen = state.follower !== null && person.isHere && movePerson(person, now, delta);
      person.isSeen = isSeen;
      if (!isSeen) {
        orbs.place(person.id, null);
        continue;
      }
      if (person.spot.isMoving || person.spot.share < 1) {
        state.isAnybodyMoving = true;
      }
      orbs.place(person.id, person.spot);
      if (count < records.length) {
        writeRecord(records[count], person.id, person.spot, person.speedX, person.speedZ);
        count += 1;
      }
    }
    // A fade is a movement too, or with reduced motion it would take ages.
    if (orbs.update(delta, camera)) {
      state.isAnybodyMoving = true;
    }
    tellEngine("moveOrbs", records, count);
  }

  // Everything that happens before a picture, in the one order both kinds of
  // world keep: flight, far view, camera, the others, orbs, wakes, weather and
  // scenery.
  function advance(seconds, delta) {
    if (state.isDisposed) {
      return;
    }
    const step = Math.min(Math.max(delta, 0), LONGEST_DELTA_SECONDS);
    state.seconds += step;
    if (state.isRunning) {
      flight.step(step, state.isReduced);
    }
    placeCamera();
    moveOrbs(performance.now(), step);
    if (flight.isInWater !== state.wasInWater) {
      state.wasInWater = flight.isInWater;
      if (flight.isInWater) {
        tell("water-in");
      } else {
        tell("water-out");
      }
    }
    if (view.isOutside !== state.wasOutside) {
      state.wasOutside = view.isOutside;
      if (view.isOutside) {
        tell("outside");
      } else {
        tell("inside");
      }
    }
    tellEngine("animate", state.seconds, step);
  }

  // Whether a picture is worth drawing now. Only reduced motion ever skips one.
  function isFrameWanted(now) {
    if (!state.isReduced || state.isDirty || flight.isMoving || state.isAnybodyMoving) {
      return true;
    }
    const { input } = flight;
    if (input.ahead !== 0 || input.side !== 0 || input.rise !== 0 || input.turn !== 0 || input.tilt !== 0) {
      return true;
    }
    return now - state.lastDrawAt >= STILL_FRAME_SECONDS * 1000;
  }

  // The loop. A self-driven engine has its own, so this one only draws for it
  // with reduced motion, when that loop stands still.
  function tick(now) {
    if (state.isDisposed || !state.isRunning || state.isPaused) {
      state.frame = 0;
      return;
    }
    state.frame = window.requestAnimationFrame(tick);
    const milliseconds = now - state.lastFrameAt;
    state.lastFrameAt = now;
    const isOurs = engine.isSelfDriven !== true || state.isReduced;
    if (!isOurs || !isFrameWanted(now)) {
      return;
    }
    const sinceDraw = Math.min(milliseconds, LONGEST_DELTA_SECONDS * 1000);
    state.lastDrawAt = now;
    state.isDirty = false;
    if (milliseconds > 0) {
      state.framesPerSecond += (1000 / milliseconds - state.framesPerSecond) * 0.05;
    }
    if (engine.isSelfDriven !== true) {
      advance(state.seconds, sinceDraw / 1000);
    }
    engine.draw();
    tellEngine("afterDraw", milliseconds);
  }

  // Starts the loop again after a pause, without a jump in time.
  function startLoop() {
    if (state.frame === 0 && state.isRunning && !state.isPaused && !state.isDisposed) {
      state.lastFrameAt = performance.now();
      state.frame = window.requestAnimationFrame(tick);
    }
  }

  // Draws one picture outside the loop.
  function drawOnce() {
    if (state.isDisposed) {
      return;
    }
    if (engine.isSelfDriven !== true) {
      advance(state.seconds, 0);
    }
    engine.draw();
  }

  // Fits the camera and the engine to the host's size.
  function resize() {
    const box = host.getBoundingClientRect();
    const width = Math.max(Math.round(box.width), 1);
    const height = Math.max(Math.round(box.height), 1);
    camera.aspect = width / height;
    camera.fov = fieldOfViewFor(camera.aspect);
    camera.updateProjectionMatrix();
    tellEngine("resize", width, height);
    requestFrame();
    if (state.isRunning && !state.isPaused && !state.isDisposed) {
      // A canvas is wiped when its size is set. Without a new picture right away
      // the screen flashes empty until the next frame.
      engine.draw();
    }
  }

  // Which hall of the map this is now. Orbs in other halls aren't drawn.
  function setArea(area) {
    if (area === state.area) {
      return;
    }
    state.area = area;
    requestFrame();
    tell("area");
  }

  // Goes to one of the map's spots, through the dark when it is in another
  // hall.
  function goToSpot(id, isAtOnce) {
    const spot = map.spots.find((candidate) => {
      return candidate.id === id;
    });
    if (spot === undefined) {
      return;
    }
    requestFrame();
    if (spot.area !== state.area && typeof engine.enterArea === "function") {
      engine.enterArea(spot.area, function onDark() {
        flight.goTo(spot, true);
      });
      return;
    }
    flight.goTo(spot, isAtOnce === true || state.isReduced);
  }

  // Puts the player at { at, yaw, pitch, area } before they step in, for whoever
  // comes through a door of another map (map-doors.js).
  function arriveAt(target) {
    if (state.isRunning) {
      return;
    }
    if (target.area !== state.area && typeof engine.enterArea === "function") {
      engine.enterArea(target.area, function onDark() {
        flight.goTo(target, true);
      }, true);
    }
    flight.goTo(target, true);
    requestFrame();
  }

  // Who there is, not where they are: that comes from the follower.
  function setOthers(list) {
    const ids = new Set();
    for (const person of list) {
      ids.add(person.id);
      let known = people.get(person.id);
      if (known === undefined) {
        known = { id: person.id, isHere: true, isSeen: false, speedX: 0, speedZ: 0, distance: Infinity, spot: { x: 0, y: 0, z: 0, share: 0, speed: 0, isMoving: false, isInWater: false } };
        people.set(person.id, known);
      }
      known.isHere = person.isHere !== false;
    }
    for (const id of [...people.keys()]) {
      if (!ids.has(id)) {
        people.delete(id);
      }
    }
    orbs.setPeople(list);
    requestFrame();
  }

  // Everybody whose orb can be seen, nearest first, for the live region.
  function nearby() {
    const list = [];
    for (const person of people.values()) {
      if (person.isSeen) {
        list.push({ id: person.id, distance: person.distance });
      }
    }
    list.sort((one, two) => {
      return one.distance - two.distance;
    });
    return list;
  }

  // The picture for "Save a screenshot": a canvas, or null when it can't be
  // drawn. Your own light stays out of it.
  function capture(limits, bandHeightFor) {
    if (state.isDisposed || typeof engine.capture !== "function") {
      return null;
    }
    orbs.setForPicture(true);
    try {
      return engine.capture(limits, bandHeightFor);
    } finally {
      orbs.setForPicture(false);
      resize();
    }
  }

  // Covers the empty canvas with the map's picture once the graphics are gone.
  // You still float about in there, only unseen, so company and chat go on.
  function showPicture() {
    if (state.isDisposed || standIn !== null) {
      return;
    }
    standIn = document.createElement("div");
    standIn.className = "explore-still";
    standIn.setAttribute("aria-hidden", "true");
    standIn.style.pointerEvents = "none";
    const picture = document.createElement("img");
    picture.className = "explore-still-picture";
    picture.alt = "";
    picture.src = mapPicture(map);
    standIn.append(picture);
    host.insertBefore(standIn, layer);
    // Names would point at nobody.
    layer.style.display = "none";
  }

  // Frees everything. Safe to call twice.
  function dispose() {
    if (state.isDisposed) {
      return;
    }
    state.isDisposed = true;
    window.cancelAnimationFrame(state.frame);
    listeners.clear();
    people.clear();
    orbs.dispose();
    tellEngine("dispose");
    layer.remove();
    if (standIn !== null) {
      standIn.remove();
    }
  }

  const world = {
    flight,
    // For the engine and the picture tests, not for the screen.
    engine,
    isWebGl() {
      return true;
    },
    // Which hall you are in; goes to the others with every move.
    get area() {
      return state.area;
    },
    advance,
    setArea,
    requestFrame,
    drawOnce,
    setInput(input) {
      Object.assign(flight.input, input);
      requestFrame();
    },
    setSeat(number) {
      if (!state.isRunning && map.starts[number] !== undefined) {
        flight.goTo(map.starts[number], true);
        requestFrame();
      }
    },
    stepIn() {
      if (!state.isRunning && !state.isDisposed) {
        state.isRunning = true;
        startLoop();
      }
    },
    setOthers,
    setFollower(follower) {
      state.follower = follower;
      requestFrame();
    },
    say(id, text) {
      orbs.say(id, text);
      requestFrame();
    },
    setOwnColour(colour) {
      state.colour = colour;
      orbs.setOwn({ colour, isInWater: flight.isInWater });
      requestFrame();
    },
    setNamesShown(flag) {
      orbs.setNamesShown(flag);
      requestFrame();
    },
    spots() {
      return map.spots;
    },
    goToSpot,
    arriveAt,
    // Whether the player rides from one hall to another (ride.js), and the way out
    // of that before its end.
    isRiding() {
      return tellEngine("isRiding") === true;
    },
    skipRide() {
      tellEngine("skipRide");
      requestFrame();
    },
    nearby,
    personAt(x, y) {
      return orbs.personAt(x, y);
    },
    ripple(x, z, strength) {
      tellEngine("ripple", x, z, strength);
      requestFrame();
    },
    setWeather(weather) {
      tellEngine("setWeather", weather);
      requestFrame();
    },
    setQuality(nextQuality) {
      state.quality = nextQuality;
      tellEngine("setQuality", nextQuality);
      orbs.setQuality(nextQuality, engine.hasGlowPass === true);
      resize();
    },
    setMotionReduced(flag) {
      state.isReduced = flag;
      orbs.setMotionReduced(flag);
      tellEngine("setMotionReduced", flag);
      requestFrame();
    },
    resize,
    capture,
    showPicture,
    pause() {
      state.isPaused = true;
      tellEngine("setPaused", true);
    },
    resume() {
      state.isPaused = false;
      tellEngine("setPaused", false);
      requestFrame();
      startLoop();
    },
    onState(listener) {
      listeners.add(listener);
      return function stopListening() {
        listeners.delete(listener);
      };
    },
    getStats() {
      const stats = { fps: Math.round(state.framesPerSecond), quality: state.quality, renderScale: 1, triangles: 0, drawCalls: 0, textures: 0 };
      return Object.assign(stats, tellEngine("getStats"), { x: flight.place.x, y: flight.place.y, z: flight.place.z });
    },
    dispose,
  };
  setOthers(others);
  camera.near = NEAR_LEAST;
  resize();
  return world;
}
