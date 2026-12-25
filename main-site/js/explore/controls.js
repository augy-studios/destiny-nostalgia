// How a player steers their orb: keys, mouse, touch and the big arrow buttons.
// It turns all of them into the few numbers of `flight.input` (flight.js) and
// never moves anything itself.
//
//   Keys      W A S D and the arrow keys, Space or E up, C or Q down, Shift for
//             faster, Page Up and Page Down to look up and down. They go by
//             where a key is on the keyboard, so other layouts work too. The
//             letters R, H, P and T go by what is printed on the key, because
//             the buttons on the screen name them.
//   Mouse     drag to look, the wheel changes the speed.
//   Touch     a thumb on the left flies, any other finger looks, and the Up and
//             Down buttons work at the same time.
//
// Ctrl, Alt and Meta are never used: Ctrl and W closes the browser's tab.

import { canVibrate } from "../fishing/haptics.js";
import { PITCH_MOST, SPEED_STEPS } from "./limits.js";
import { exploreOptions } from "./options.js";

// How far the view turns for one pixel of dragging, in radians.
const LOOK_PER_PIXEL = 0.005;
// How fast the keys turn the view, in radians a second.
const KEY_TURN = Math.PI / 2;
// With less movement wanted, the keys turn it in steps instead.
const STEP_TURN = Math.PI / 12;
const STEP_MILLISECONDS = 250;
// The thumb stick: how far a thumb goes for full speed, and how little is nothing.
const STICK_RADIUS = 56;
const STICK_DEAD_ZONE = 0.12;
// The stick's part of the stage. The outermost strip is the phone's own "go back".
const STICK_SHARE = 0.45;
const STICK_EDGE = 24;
// A press shorter and stiller than this is a tap.
const TAP_MILLISECONDS = 250;
const TAP_PIXELS = 8;
// One step of the wheel at most this often: a trackpad sends dozens.
const WHEEL_MILLISECONDS = 150;
// What one press of an arrow button does.
const NUDGE_METRES = 2;
const NUDGE_RADIANS = Math.PI / 6;
// A press this soon after another carries on from where that one was going.
const NUDGE_CHAIN_MILLISECONDS = 1500;

// What each key does while it is held: which way, and by how much.
const MOVE_KEYS = {
  KeyW: { way: "ahead", amount: 1 },
  ArrowUp: { way: "ahead", amount: 1 },
  KeyS: { way: "ahead", amount: -1 },
  ArrowDown: { way: "ahead", amount: -1 },
  KeyD: { way: "side", amount: 1 },
  KeyA: { way: "side", amount: -1 },
  Space: { way: "rise", amount: 1 },
  KeyE: { way: "rise", amount: 1 },
  KeyC: { way: "rise", amount: -1 },
  KeyQ: { way: "rise", amount: -1 },
  ArrowLeft: { way: "turn", amount: 1 },
  ArrowRight: { way: "turn", amount: -1 },
  PageUp: { way: "tilt", amount: 1 },
  PageDown: { way: "tilt", amount: -1 },
};
// These keep their usual job while a button has the focus.
const KEYS_OF_BUTTONS = ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "PageUp", "PageDown"];

// Whether the player wants less movement on the screen.
export function isMotionReduced() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.getAttribute("data-motion") === "off";
}

// A short buzz, on a phone that can and a player who wants it.
export function buzz() {
  if (!canVibrate() || !exploreOptions.get().vibration) {
    return;
  }
  try {
    navigator.vibrate(12);
  } catch (error) {
    // Blocked by the browser: the game goes on without.
  }
}

// Gives every button and choice inside `element` a short buzz when it is used.
// Returns a function that stops it.
export function buzzOnClicks(element) {
  function handleClick(event) {
    if (event.target.closest("button, a, input, select, summary") !== null) {
      buzz();
    }
  }
  element.addEventListener("click", handleClick, true);
  return function stopBuzzing() {
    element.removeEventListener("click", handleClick, true);
  };
}

// Keeps a number between two others.
function clamp(value, lowest, highest) {
  return Math.min(highest, Math.max(lowest, value));
}

// Where the thumb stick points: { side, ahead }, each -1 to 1, from how far the
// thumb is from where it landed.
export function readStick(across, down) {
  const length = Math.hypot(across, down);
  const share = Math.min(1, length / STICK_RADIUS);
  if (share < STICK_DEAD_ZONE) {
    return { side: 0, ahead: 0 };
  }
  // Starts at nothing where the dead zone ends, so there is no jump.
  const strength = (share - STICK_DEAD_ZONE) / (1 - STICK_DEAD_ZONE);
  return { side: (across / length) * strength, ahead: (-down / length) * strength };
}

// Whether something is typed or chosen in this element, so no key may fly.
function isField(target) {
  return target instanceof Element && target.closest("input, textarea, select, [contenteditable]") !== null;
}

// Makes the controls of one stage. parts:
//   getFlight()      the flight (flight.js), or null while there is none
//   stick            the element drawn where a thumb lands
//   upButton, downButton   the round buttons to hold
//   isBlocked()      true while the stage may not be steered (loading, a menu)
//   onScreenshot, onChat, onHelp, onHome   the letters P, T, H and R
//   onClose(event)   Escape
//   onSpeed(step, steps)   the wheel changed the speed: step 1 to `steps`
//   onTap(x, y)      a tap on the stage, in its own pixels
//   onUse()          the player did something (they aren't away)
// Returns { show(), hide(), releaseAll(), nudge(way), destroy() }.
export function createControls(stage, { getFlight, stick, upButton, downButton, isBlocked, onScreenshot, onChat, onHelp, onHome, onClose, onSpeed, onTap, onUse }) {
  const stickKnob = stick.firstElementChild;
  // The keys held now, by their place on the keyboard.
  const heldKeys = new Set();
  let isShiftHeld = false;
  // The fingers and the mouse on the stage: pointer id to what it does.
  const pointers = new Map();
  // Which pointer holds the Up and the Down button.
  const heldButtons = new Map();
  let stickWay = { side: 0, ahead: 0 };
  let isShown = false;
  let frameId = null;
  let lastFrameAt = 0;
  let lastStepAt = -Infinity;
  let lastWheelAt = -Infinity;
  // Where the arrow buttons are taking the orb, and when that was asked.
  let nudgeGoal = null;
  let nudgedAt = -Infinity;

  // How much the held keys ask for one way.
  function keysAsk(way) {
    let amount = 0;
    for (const code of heldKeys) {
      if (MOVE_KEYS[code].way === way) {
        amount = amount + MOVE_KEYS[code].amount;
      }
    }
    return clamp(amount, -1, 1);
  }

  // Up and down together, from the keys and the round buttons.
  function riseAsked() {
    let amount = keysAsk("rise");
    for (const direction of heldButtons.values()) {
      amount = amount + direction;
    }
    return clamp(amount, -1, 1);
  }

  // Writes what is held now into the flight.
  function writeInput() {
    const flight = getFlight();
    if (flight === null) {
      return;
    }
    flight.input.ahead = clamp(keysAsk("ahead") + stickWay.ahead, -1, 1);
    flight.input.side = clamp(keysAsk("side") + stickWay.side, -1, 1);
    flight.input.rise = riseAsked();
    flight.input.isFast = isShiftHeld;
  }

  // Turns the view by some radians: left and up are more.
  function turnView(turn, tilt) {
    const flight = getFlight();
    if (flight === null) {
      return;
    }
    nudgeGoal = null;
    flight.input.turn = flight.input.turn + turn;
    flight.input.tilt = flight.input.tilt + tilt;
  }

  // Turns the view every frame while a key for it is held.
  function turnWithKeys(now) {
    frameId = null;
    const turn = keysAsk("turn");
    const tilt = keysAsk("tilt");
    if (!isShown || (turn === 0 && tilt === 0)) {
      return;
    }
    if (isMotionReduced()) {
      if (now - lastStepAt >= STEP_MILLISECONDS) {
        lastStepAt = now;
        turnView(turn * STEP_TURN, tilt * STEP_TURN);
      }
    } else {
      const seconds = clamp((now - lastFrameAt) / 1000, 0, 0.1);
      turnView(turn * KEY_TURN * seconds, tilt * KEY_TURN * seconds);
    }
    lastFrameAt = now;
    frameId = window.requestAnimationFrame(turnWithKeys);
  }

  function startTurning() {
    if (frameId === null && isShown) {
      lastFrameAt = performance.now();
      frameId = window.requestAnimationFrame(turnWithKeys);
    }
  }

  // Lets go of one finger or the mouse.
  function letGoOf(pointerId) {
    const pointer = pointers.get(pointerId);
    if (pointer === undefined) {
      return;
    }
    pointers.delete(pointerId);
    if (pointer.job === "stick") {
      stickWay = { side: 0, ahead: 0 };
      stick.hidden = true;
    }
    if (pointers.size === 0) {
      stage.classList.remove("is-looking");
    }
    if (stage.hasPointerCapture(pointerId)) {
      stage.releasePointerCapture(pointerId);
    }
    writeInput();
  }

  // Lets go of everything at once, so nobody flies off on their own.
  function releaseAll() {
    heldKeys.clear();
    isShiftHeld = false;
    for (const pointerId of [...pointers.keys()]) {
      letGoOf(pointerId);
    }
    heldButtons.clear();
    upButton.classList.remove("is-held");
    downButton.classList.remove("is-held");
    writeInput();
  }

  // Whether the keys may fly from where the focus is.
  function mayFly(event) {
    if (isBlocked() || document.body.classList.contains("modal-open") || isField(event.target)) {
      return false;
    }
    if (event.target === stage || event.target === document.body) {
      return true;
    }
    if (!(event.target instanceof Element) || !stage.contains(event.target)) {
      return false;
    }
    // The chat's messages scroll with these keys, and a button is pressed with them.
    return !KEYS_OF_BUTTONS.includes(event.code);
  }

  // The letters with a button on the screen. Returns true when it was one.
  function pressLetter(event) {
    const jobs = { r: onHome, h: onHelp, p: onScreenshot, t: onChat };
    const job = jobs[event.key.toLowerCase()];
    if (job === undefined || event.repeat || isBlocked() || isField(event.target) || document.body.classList.contains("modal-open")) {
      return false;
    }
    // Letters typed for something else on the page aren't for the orb.
    if (event.target !== document.body && !stage.contains(event.target)) {
      return false;
    }
    // Otherwise the T lands in the chat line.
    event.preventDefault();
    job();
    return true;
  }

  function handleKeyDown(event) {
    if (event.isComposing) {
      return;
    }
    if (event.key === "Tab" || event.key === "Escape") {
      // From now on the stage shows when it has the focus (css/explore.css).
      stage.classList.add("is-tabbed-to");
    }
    if (event.key === "Meta") {
      // A Mac doesn't say when other keys come up while this one is down.
      releaseAll();
      return;
    }
    if (event.key === "Escape") {
      if (!document.body.classList.contains("modal-open")) {
        onClose(event);
      }
      return;
    }
    if (event.ctrlKey || event.altKey || event.metaKey) {
      return;
    }
    onUse();
    if (event.key === "Shift") {
      isShiftHeld = true;
      writeInput();
      return;
    }
    if (pressLetter(event)) {
      return;
    }
    if (MOVE_KEYS[event.code] === undefined || !mayFly(event)) {
      return;
    }
    event.preventDefault();
    if (heldKeys.has(event.code)) {
      return;
    }
    heldKeys.add(event.code);
    stage.classList.remove("is-tabbed-to");
    nudgeGoal = null;
    writeInput();
    if (isMotionReduced() && (keysAsk("turn") !== 0 || keysAsk("tilt") !== 0)) {
      // The first step comes at once: a quick press can be over before the next frame.
      lastStepAt = performance.now();
      turnView(keysAsk("turn") * STEP_TURN, keysAsk("tilt") * STEP_TURN);
    }
    startTurning();
  }

  // A key that comes up is always let go, wherever the focus went meanwhile.
  function handleKeyUp(event) {
    if (event.key === "Shift") {
      isShiftHeld = false;
    }
    heldKeys.delete(event.code);
    writeInput();
  }

  // Whether a press is for a button or a panel instead of the stage.
  function isForSomethingElse(target) {
    return target instanceof Element && target.closest("button, a, input, select, textarea, label, .fishing-menu, .fishing-chat, .fishing-fold-body, .explore-panel, .explore-loading") !== null;
  }

  // Whether a finger that lands here is the thumb that flies.
  function isOnStickSide(across, width) {
    if (across < STICK_EDGE || across > width * STICK_SHARE) {
      return false;
    }
    for (const pointer of pointers.values()) {
      if (pointer.job === "stick") {
        return false;
      }
    }
    return true;
  }

  function handlePointerDown(event) {
    if (isBlocked() || isForSomethingElse(event.target)) {
      return;
    }
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }
    onUse();
    stage.classList.remove("is-tabbed-to");
    if (getFlight() === null) {
      // The plain view: nothing to steer, and a finger scrolls its buttons.
      return;
    }
    const box = stage.getBoundingClientRect();
    const across = event.clientX - box.left;
    const down = event.clientY - box.top;
    const pointer = { job: "look", startX: event.clientX, startY: event.clientY, lastX: event.clientX, lastY: event.clientY, startedAt: event.timeStamp, hasMoved: false };
    if (event.pointerType === "touch" && isOnStickSide(across, box.width)) {
      pointer.job = "stick";
      stick.style.left = `${across}px`;
      stick.style.top = `${down}px`;
      stickKnob.style.transform = "";
      stick.hidden = false;
    } else {
      stage.classList.add("is-looking");
    }
    pointers.set(event.pointerId, pointer);
    try {
      stage.setPointerCapture(event.pointerId);
    } catch (error) {
      // Some browsers refuse; it still works until the pointer leaves.
    }
    stage.focus({ preventScroll: true });
  }

  function handlePointerMove(event) {
    const pointer = pointers.get(event.pointerId);
    if (pointer === undefined) {
      return;
    }
    if (Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) > TAP_PIXELS) {
      pointer.hasMoved = true;
    }
    onUse();
    if (pointer.job === "stick") {
      const across = event.clientX - pointer.startX;
      const down = event.clientY - pointer.startY;
      stickWay = readStick(across, down);
      const shrink = Math.min(1, STICK_RADIUS / Math.max(1, Math.hypot(across, down)));
      stickKnob.style.transform = `translate(${across * shrink * 0.6}px, ${down * shrink * 0.6}px)`;
      nudgeGoal = null;
      writeInput();
      return;
    }
    const options = exploreOptions.get();
    const scale = LOOK_PER_PIXEL * options.lookSpeed;
    let tilt = (pointer.lastY - event.clientY) * scale;
    if (options.isLookFlipped) {
      tilt = -tilt;
    }
    turnView((pointer.lastX - event.clientX) * scale, tilt);
    pointer.lastX = event.clientX;
    pointer.lastY = event.clientY;
  }

  function handlePointerUp(event) {
    const pointer = pointers.get(event.pointerId);
    if (pointer === undefined) {
      return;
    }
    letGoOf(event.pointerId);
    if (event.type === "pointerup" && !pointer.hasMoved && event.timeStamp - pointer.startedAt < TAP_MILLISECONDS) {
      const box = stage.getBoundingClientRect();
      onTap(event.clientX - box.left, event.clientY - box.top);
    }
  }

  // The wheel changes the speed, but only for somebody who is playing: else the
  // page scrolls on past the stage.
  function handleWheel(event) {
    if (isBlocked() || isForSomethingElse(event.target) || event.ctrlKey) {
      return;
    }
    if (document.activeElement !== stage && pointers.size === 0) {
      return;
    }
    const flight = getFlight();
    if (flight === null) {
      return;
    }
    // With Shift held, browsers turn the wheel sideways.
    let amount = event.deltaY;
    if (amount === 0) {
      amount = event.deltaX;
    }
    if (amount === 0) {
      return;
    }
    event.preventDefault();
    onUse();
    if (event.timeStamp - lastWheelAt < WHEEL_MILLISECONDS) {
      return;
    }
    lastWheelAt = event.timeStamp;
    flight.speedStep = clamp(flight.speedStep - Math.sign(amount), 0, SPEED_STEPS.length - 1);
    onSpeed(flight.speedStep + 1, SPEED_STEPS.length);
  }

  // Makes a round button work for as long as it is held.
  function holdToRise(button, direction) {
    function press(event) {
      if (isBlocked() || (event.pointerType === "mouse" && event.button !== 0)) {
        return;
      }
      // Keeps the focus, and the thumb on the stick, where they are.
      event.preventDefault();
      onUse();
      heldButtons.set(event.pointerId, direction);
      nudgeGoal = null;
      button.classList.add("is-held");
      try {
        button.setPointerCapture(event.pointerId);
      } catch (error) {
        // It still works until the finger slides off.
      }
      buzz();
      writeInput();
    }
    function release(event) {
      if (heldButtons.delete(event.pointerId)) {
        button.classList.remove("is-held");
        writeInput();
      }
    }
    button.addEventListener("pointerdown", press);
    for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
      button.addEventListener(name, release);
    }
    // A press without a finger: a screen reader or a switch.
    button.addEventListener("click", function onClick(event) {
      if (event.detail === 0) {
        if (direction > 0) {
          nudge("up");
        } else {
          nudge("down");
        }
      }
    });
  }

  // One press of an arrow button: a short way that way, or a turn.
  function nudge(way) {
    const flight = getFlight();
    if (flight === null || isBlocked()) {
      return;
    }
    onUse();
    const now = performance.now();
    if (nudgeGoal === null || now - nudgedAt > NUDGE_CHAIN_MILLISECONDS) {
      nudgeGoal = { at: [flight.place.x, flight.place.y, flight.place.z], yaw: flight.eye.yaw, pitch: flight.eye.pitch };
    }
    nudgedAt = now;
    const goal = { at: [...nudgeGoal.at], yaw: nudgeGoal.yaw, pitch: nudgeGoal.pitch };
    // Level steps, so a player who looks down doesn't end up in the floor.
    const aheadX = -Math.sin(goal.yaw);
    const aheadZ = -Math.cos(goal.yaw);
    if (way === "ahead" || way === "back") {
      let sign = 1;
      if (way === "back") {
        sign = -1;
      }
      goal.at[0] = goal.at[0] + aheadX * NUDGE_METRES * sign;
      goal.at[2] = goal.at[2] + aheadZ * NUDGE_METRES * sign;
    } else if (way === "up") {
      goal.at[1] = goal.at[1] + NUDGE_METRES;
    } else if (way === "down") {
      goal.at[1] = goal.at[1] - NUDGE_METRES;
    } else if (way === "turn-left") {
      goal.yaw = goal.yaw + NUDGE_RADIANS;
    } else if (way === "turn-right") {
      goal.yaw = goal.yaw - NUDGE_RADIANS;
    } else if (way === "look-up") {
      goal.pitch = clamp(goal.pitch + NUDGE_RADIANS, -PITCH_MOST, PITCH_MOST);
    } else if (way === "look-down") {
      goal.pitch = clamp(goal.pitch - NUDGE_RADIANS, -PITCH_MOST, PITCH_MOST);
    }
    nudgeGoal = goal;
    flight.goTo({ at: [...goal.at], yaw: goal.yaw, pitch: goal.pitch }, isMotionReduced());
  }

  function handleVisibility() {
    if (document.hidden) {
      releaseAll();
    }
  }

  // Holding a finger down must not open the browser's own menu.
  function preventMenu(event) {
    if (event.target.closest(".fishing-chat") === null) {
      event.preventDefault();
    }
  }

  stage.addEventListener("pointerdown", handlePointerDown);
  stage.addEventListener("pointermove", handlePointerMove);
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
    stage.addEventListener(name, handlePointerUp);
  }
  stage.addEventListener("wheel", handleWheel, { passive: false });
  stage.addEventListener("contextmenu", preventMenu);
  holdToRise(upButton, 1);
  holdToRise(downButton, -1);

  // Starts listening to the keys: the map is on the screen.
  function show() {
    if (isShown) {
      return;
    }
    isShown = true;
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("keyup", handleKeyUp);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("blur", releaseAll);
  }

  // Stops listening, and lets go of everything.
  function hide() {
    if (!isShown) {
      return;
    }
    releaseAll();
    isShown = false;
    nudgeGoal = null;
    document.removeEventListener("keydown", handleKeyDown);
    document.removeEventListener("keyup", handleKeyUp);
    document.removeEventListener("visibilitychange", handleVisibility);
    window.removeEventListener("blur", releaseAll);
    if (frameId !== null) {
      window.cancelAnimationFrame(frameId);
      frameId = null;
    }
  }

  return { show, hide, releaseAll, nudge, destroy: hide };
}
