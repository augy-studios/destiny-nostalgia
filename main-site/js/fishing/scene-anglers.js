// The other players at the pond in the 3D scene: only their fishing rods, lines
// and bobbers (scene-gear.js, as the player's own), held further along the
// shore. The people themselves aren't shown, and neither are their names. The
// rods only ever do what those players do at that moment: scene.js hands over
// what comes in from live-pond.js.
//
// Their splashes are seen but not heard: the sounds are for this player's own
// line.

import { TIMINGS } from "./rules.js";
import { buildFishModel, disposeObjectTree } from "./fish-models.js";
import { createGear } from "./scene-gear.js";

// How far along the shore each place is from the middle, in metres. Places
// next to each other are filled first, so company stays in view.
const PLACE_X = [0, 1.2, -1.2, 2.4, -2.4, 3.6];

// Where their rods are held: a little behind the camera (at z 0.2), at the height
// the player's own is. The handles and reels are then outside the picture, as
// with nobody holding them they would seem to hang in the air.
const HOLD_Z = 0.4;
const HOLD_HEIGHT = 1.66;
// A rod comes up from this far below when somebody arrives, goes back down when
// they leave, and moves along the shore when they get another place.
const RISE_METRES = 1.9;
const RISE_SECONDS = 0.9;
const STROLL_METRES_PER_SECOND = 1.3;
// How far up the beach from the water line their fish lands.
const FISH_BACK = 0.75;
// A picture narrower than this (a phone's) shows the others closer together, or
// their rods would all be outside it; never closer than the smallest share.
const WIDE_ASPECT = 1.5;
const CLOSEST_SHARE = 0.35;
const FISH_LONGEST = 0.95;
const PICKUP_SECONDS = 0.35;
// Fish somebody never picked up (their message got lost) goes after this long.
const FISH_LONGEST_SECONDS = 20;
const REEL_MILLISECONDS = 700;

// How far along the shore a place is, in metres.
export function placeX(place) {
  return PLACE_X[place];
}

// Makes the other players' part of the scene. options:
//   quality          "high", "medium" or "low"
//   waterLevel       the still water's height
//   water            the pond's water (scene-water.js)
//   fishLengthFor(weightKilograms)   how long a fish is, in metres
//   groundAt(x, z)   the beach's height there
//   waterLineAt(x)   the z of the water's edge there
// Returns { group, setOthers, play, clear, update, setWind, setView,
// setReducedMotion, settle, count, dispose }.
export function createAnglers(THREE, options) {
  const { water, waterLevel } = options;
  const group = new THREE.Group();
  group.name = "fishing-anglers";
  // Everybody by id.
  const anglers = new Map();
  // The ones leaving, who are no longer in the list.
  const leaving = new Set();
  let view = { fovDegrees: 62, aspect: 1, pixelHeight: 800 };
  let wind = { x: 0, z: 0 };
  let isReduced = false;
  // Where along the shore the player looks from, and how close together the
  // others are shown.
  let viewerX = 0;
  let closeness = 1;

  // Where along the shore something at pointX is shown.
  function shownX(pointX) {
    return viewerX + (pointX - viewerX) * closeness;
  }

  // The water as their gear sees it: the same, with nothing to hear.
  const quietWater = {
    heightAt(pointX, pointZ) {
      return water.heightAt(pointX, pointZ);
    },
    ripple(position, kind) {
      // Five wakes at once would use up the pond's rings.
      if (kind !== "wake") {
        water.ripple(position, kind);
      }
    },
    splash(position, kind, extra) {
      const seen = {};
      if (extra !== undefined && typeof extra.sizeScale === "number") {
        seen.sizeScale = extra.sizeScale;
      }
      water.splash(position, kind, seen);
    },
    emitEvent() {},
  };

  // Tells one angler's gear what is seen. The rod is held in front of
  // their place, not at the edge of this player's screen.
  function fitGear(gear) {
    gear.setView({ fovDegrees: view.fovDegrees, aspect: 0.25, pixelHeight: view.pixelHeight });
  }

  // Adds somebody: their rod comes up when they have only just come, else it is
  // there already.
  function addAngler({ id, place, bobber, hasJustCome }) {
    const gear = createGear(THREE, { quality: options.quality, waterLevel, water: quietWater, isSimple: options.quality === "low", reelEndMetres: 3 });
    fitGear(gear);
    gear.setReducedMotion(isReduced);
    group.add(gear.group);
    const angler = {
      gear, place,
      holder: new THREE.Group(),
      x: placeX(place),
      // How far the rod is up: 0 is out of sight, 1 is in hand.
      raised: 1,
      isLeaving: false,
      chargeSeconds: -1,
      fish: null,
      fishPhase: "none",
      fishSeconds: 0,
      fishLength: 1,
      fishFrom: new THREE.Vector3(),
      fishTo: new THREE.Vector3(),
    };
    if (hasJustCome && !isReduced) {
      angler.raised = 0;
    }
    if (bobber !== null) {
      gear.setBobber({ x: bobber.x, y: waterLevel, z: bobber.z });
    }
    anglers.set(id, angler);
  }

  // Frees one angler.
  function removeAngler(angler) {
    dropFish(angler);
    group.remove(angler.gear.group);
    angler.gear.dispose();
    leaving.delete(angler);
  }

  // Takes their fish out of the scene.
  function dropFish(angler) {
    if (angler.fish !== null) {
      group.remove(angler.fish.group);
      angler.fish.dispose();
      angler.fish = null;
    }
    angler.fishPhase = "none";
  }

  // Their fish leaves the water for the beach in front of them.
  function landFish(angler, message) {
    dropFish(angler);
    let model = null;
    try {
      model = buildFishModel(THREE, message.fishId, { quality: "low", hasGlow: false });
    } catch (error) {
      angler.gear.hideBobber();
      return;
    }
    angler.fish = model;
    angler.fishLength = Math.min(options.fishLengthFor(message.weightKilograms), FISH_LONGEST);
    model.group.scale.setScalar(angler.fishLength);
    model.group.rotation.order = "YXZ";
    model.group.rotation.x = Math.PI / 2 + 0.4;
    model.group.rotation.y = 0.35;
    angler.gear.getBobberPosition(angler.fishFrom);
    angler.fishFrom.y = waterLevel + 0.1;
    const besideX = shownX(placeX(angler.place)) + 0.3;
    const besideZ = options.waterLineAt(besideX) + FISH_BACK;
    angler.fishTo.set(besideX, options.groundAt(besideX, besideZ) + 0.06 * angler.fishLength + 0.03, besideZ);
    angler.gear.bigSplash(angler.fishFrom, angler.fishLength);
    angler.gear.hideBobber();
    angler.fishSeconds = 0;
    angler.fishPhase = "arc";
    model.group.position.copy(angler.fishFrom);
    if (isReduced) {
      settleFish(angler);
    }
    group.add(model.group);
  }

  // Their fish lies where it was going.
  function settleFish(angler) {
    angler.fishPhase = "landed";
    angler.fishSeconds = 0;
    angler.fish.group.position.copy(angler.fishTo);
    angler.fish.group.rotation.z = 0;
  }

  // Moves their fish on.
  function advanceFish(angler, deltaSeconds) {
    if (angler.fish === null) {
      return;
    }
    angler.fishSeconds = angler.fishSeconds + deltaSeconds;
    const fishGroup = angler.fish.group;
    if (angler.fishPhase === "arc") {
      const progress = Math.min(1, angler.fishSeconds / (TIMINGS.landingMilliseconds / 1000));
      fishGroup.position.lerpVectors(angler.fishFrom, angler.fishTo, progress);
      fishGroup.position.y = fishGroup.position.y + Math.sin(progress * Math.PI) * 2;
      fishGroup.rotation.z = (1 - progress) * 5.5;
      if (progress >= 1) {
        settleFish(angler);
      }
    } else if (angler.fishPhase === "landed") {
      if (!isReduced) {
        angler.fish.flop(angler.fishSeconds);
      }
      if (angler.fishSeconds > FISH_LONGEST_SECONDS) {
        dropFish(angler);
      }
    } else if (angler.fishPhase === "lifted") {
      const progress = Math.min(1, angler.fishSeconds / PICKUP_SECONDS);
      fishGroup.position.set(
        angler.fishTo.x + (shownX(angler.x) - angler.fishTo.x) * progress,
        angler.fishTo.y + progress * 0.9,
        angler.fishTo.z + (HOLD_Z - angler.fishTo.z) * progress,
      );
      fishGroup.scale.setScalar(angler.fishLength * (1 - progress * 0.8));
      if (progress >= 1) {
        dropFish(angler);
      }
    }
  }

  // Moves one angler's rod, line, bobber and fish on.
  function advanceAngler(angler, deltaSeconds, camera) {
    const away = placeX(angler.place) - angler.x;
    const step = STROLL_METRES_PER_SECOND * deltaSeconds;
    if (isReduced || Math.abs(away) <= step) {
      angler.x = placeX(angler.place);
    } else {
      angler.x = angler.x + Math.sign(away) * step;
    }
    let change = deltaSeconds / RISE_SECONDS;
    if (angler.isLeaving) {
      change = -change;
    }
    angler.raised = Math.max(0, Math.min(1, angler.raised + change));
    if (angler.chargeSeconds >= 0) {
      angler.chargeSeconds = angler.chargeSeconds + deltaSeconds;
      angler.gear.setCharge(Math.min(1, angler.chargeSeconds / (TIMINGS.chargeMilliseconds / 1000)));
    }
    const lowered = (1 - angler.raised) * (1 - angler.raised) * RISE_METRES;
    angler.holder.position.set(shownX(angler.x), HOLD_HEIGHT - lowered, HOLD_Z);
    angler.gear.setWind(wind);
    angler.gear.update(deltaSeconds, angler.holder, camera);
    advanceFish(angler, deltaSeconds);
  }

  // Somebody leaves: their line is gone and their rod goes down.
  function sendOff(angler) {
    dropFish(angler);
    angler.gear.hideBobber();
    angler.isLeaving = true;
    leaving.add(angler);
  }

  // Everybody is gone at once.
  function clear() {
    for (const angler of [...anglers.values(), ...leaving]) {
      removeAngler(angler);
    }
    anglers.clear();
  }

  return {
    group,
    // Who is here now: [{ id, place, bobber, hasJustCome }]. The rods of
    // new ones come up and those of the ones not in the list go down.
    setOthers(list) {
      const ids = new Set();
      for (const other of list) {
        ids.add(other.id);
        const angler = anglers.get(other.id);
        if (angler === undefined) {
          addAngler(other);
        } else if (angler.place !== other.place) {
          angler.place = other.place;
        }
      }
      for (const [id, angler] of anglers) {
        if (!ids.has(id)) {
          anglers.delete(id);
          sendOff(angler);
        }
      }
    },
    // Somebody did something just now (a message of live-pond.js).
    play(id, message) {
      const angler = anglers.get(id);
      if (angler === undefined) {
        return;
      }
      const gear = angler.gear;
      if (message.kind === "charge") {
        angler.chargeSeconds = 0;
      } else {
        angler.chargeSeconds = -1;
      }
      if (message.kind === "uncharge") {
        gear.setCharge(0);
      } else if (message.kind === "cast") {
        dropFish(angler);
        gear.playCast(new THREE.Vector3(message.x, waterLevel, message.z), TIMINGS.castSettleMilliseconds, { x: 0, z: 0 });
      } else if (message.kind === "bite") {
        gear.dipBobber();
      } else if (message.kind === "hook") {
        let quality = "normal";
        if (message.isPerfect) {
          quality = "perfect";
        }
        gear.jerk(quality);
      } else if (message.kind === "empty") {
        gear.raiseBobber();
        gear.reelIn(REEL_MILLISECONDS);
      } else if (message.kind === "reel") {
        gear.reelIn(REEL_MILLISECONDS);
      } else if (message.kind === "land") {
        landFish(angler, message);
      } else if (message.kind === "pickup" && angler.fish !== null) {
        angler.fishPhase = "lifted";
        angler.fishSeconds = 0;
      }
    },
    clear,
    // Moves everybody on by deltaSeconds, as seen by camera.
    update(deltaSeconds, camera) {
      viewerX = camera.position.x;
      for (const angler of anglers.values()) {
        advanceAngler(angler, deltaSeconds, camera);
      }
      for (const angler of leaving) {
        advanceAngler(angler, deltaSeconds, camera);
        if (isReduced || angler.raised <= 0) {
          removeAngler(angler);
        }
      }
    },
    // The wind now, as scene-gear.js takes it.
    setWind(newWind) {
      wind = newWind;
    },
    // What the camera sees (scene-gear.js setView).
    setView(newView) {
      view = newView;
      closeness = Math.max(CLOSEST_SHARE, Math.min(1, view.aspect / WIDE_ASPECT));
      for (const angler of anglers.values()) {
        fitGear(angler.gear);
      }
    },
    setReducedMotion(flag) {
      isReduced = flag;
      for (const angler of anglers.values()) {
        angler.gear.setReducedMotion(flag);
      }
    },
    // Jumps everything to its end (the tab was hidden).
    settle() {
      for (const angler of anglers.values()) {
        angler.x = placeX(angler.place);
        angler.raised = 1;
        angler.gear.settle();
        if (angler.fishPhase === "arc") {
          settleFish(angler);
        }
      }
    },
    // How many others are here.
    count() {
      return anglers.size;
    },
    dispose() {
      clear();
      disposeObjectTree(group);
    },
  };
}
