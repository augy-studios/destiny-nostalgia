// Verity's inside room, in 3D. One player's room: a back wall that shows the
// shapes the room holds as shadows, three small statues (left, middle, right)
// holding the callout shapes, two knights holding the shapes you can take, the
// shape in your hand floating at the bottom, and a glass wall you break to
// leave. It draws only from the view that js/games/verity-view.js gives for
// this player (view.inside), so it can never show what that player may not see.
//
//   const scene = await createInsideScene(container, { reducedMotion, onPick });
//   scene.update(view);  scene.notify({ kind: "send", n, shape });  scene.dispose();
//
// onPick({ act, n }) hears a click on a knight ("take", n = the holding), a
// statue ("send", n = the room) or the glass ("exit"). Every one of those also
// has a button in the control panel, so the scene is only an extra way in.
// The controls are described in verity-scene-common.js.

import { createSceneHost, safeText, shapePictureHtml, SHAPE_WORDS } from "./verity-scene-common.js";

// The words for the three statue places, in room order.
const PLACE_NAMES = ["Left", "Middle", "Right"];

// How many milliseconds a sent shape takes to fly to its statue.
const FLY_SECONDS = 0.55;

// How long the glass wall takes to break and fall away.
const SHATTER_SECONDS = 0.9;

// Where the statues stand, left to right.
const STATUE_X = [-2.6, 0, 2.6];

// Builds the inside room for a container and returns the scene controls.
// options: { reducedMotion, onPick({ act, n }), threeUrl }.
export function createInsideScene(container, options) {
  return createSceneHost(container, options, {
    kind: "inside",
    build: buildInsideWorld,
    createStill: createInsideStill,
  });
}

// Makes the 3D world of the inside room. Returns the world object the host
// drives: update(view), animate(seconds, delta), notify(event), hasEffects(), dispose().
function buildInsideWorld(kit, host) {
  const THREE = kit.THREE;
  const scene = host.scene;
  const staticGroup = new THREE.Group();
  const dynamic = new THREE.Group();
  scene.add(staticGroup);
  scene.add(dynamic);

  scene.add(new THREE.HemisphereLight(0xbccaff, 0x1c2036, 1.5));
  const lamp = new THREE.PointLight(0xb4c8ff, 90, 30, 2);
  lamp.position.set(0, 5.5, 5);
  scene.add(lamp);

  // The room: floor, back wall and two side walls.
  const floorMaterial = kit.plain(0x1c2236, 0.9, 0x0a1022, 0.4);
  const wallMaterial = kit.plain(0xb7c3e6, 0.9, 0x7f93c8, 0.75);
  kit.addBox(staticGroup, 12, 0.2, 12, 0, -0.1, 3, floorMaterial);
  kit.addBox(staticGroup, 9.6, 5.2, 0.2, 0, 2.7, -2.1, wallMaterial);

  // The shadows on the back wall use four materials of their own so they can
  // ramp in and out one after another.
  const shadowMaterials = [];
  for (let index = 0; index < 4; index = index + 1) {
    shadowMaterials.push(new THREE.MeshBasicMaterial({ color: 0x04050a, transparent: true, opacity: 0.8 }));
  }

  // The glass wall in front of the room, and the shards it breaks into.
  const glassGroup = new THREE.Group();
  const glassMaterial = new THREE.MeshStandardMaterial({
    color: 0x9fd8ff,
    emissive: 0x4aa8ff,
    emissiveIntensity: 0.25,
    transparent: true,
    opacity: 0.1,
    roughness: 0.1,
  });
  const glassEdgeMaterial = kit.plain(0x9fd8ff, 0.3, 0x4aa8ff, 0.8);
  kit.addBox(glassGroup, 9.4, 4.4, 0.05, 0, 2.2, 7.4, glassMaterial);
  kit.addBox(glassGroup, 9.4, 0.08, 0.08, 0, 0.04, 7.4, glassEdgeMaterial);
  kit.addBox(glassGroup, 9.4, 0.08, 0.08, 0, 4.4, 7.4, glassEdgeMaterial);
  kit.addBox(glassGroup, 0.08, 4.4, 0.08, -4.7, 2.2, 7.4, glassEdgeMaterial);
  kit.addBox(glassGroup, 0.08, 4.4, 0.08, 4.7, 2.2, 7.4, glassEdgeMaterial);
  scene.add(glassGroup);
  const shards = [];
  const shardGroup = new THREE.Group();
  scene.add(shardGroup);

  // Wall shapes that cross-fade, the flying effects, the bobbing shapes.
  let wallShapes = [];
  let bobbers = [];
  const flights = [];
  let shatterStart = 0;
  let lastKey = "";
  let wasExited = false;
  let isGlassBroken = false;
  let isReduced = false;
  let latestSeconds = 0;

  host.setCamera(new THREE.Vector3(0, 3.4, 10.5), new THREE.Vector3(0, 1.7, 0.5), 5.1);

  // Empties the dynamic group (nothing cached is freed here).
  function clearDynamic() {
    while (dynamic.children.length > 0) {
      dynamic.remove(dynamic.children[0]);
    }
    wallShapes = [];
    bobbers = [];
  }

  // Puts a shape mesh at a spot, facing the camera, scaled, and lets it bob.
  function placeShape(parent, code, look, position, scale, shouldBob) {
    const mesh = kit.shapeMesh(code, look);
    mesh.position.copy(position);
    mesh.scale.setScalar(scale);
    parent.add(mesh);
    if (shouldBob) {
      bobbers.push({ mesh: mesh, baseY: position.y, phase: Math.random() * 6 });
    }
    return mesh;
  }

  // Rebuilds the room's changing parts from the view's inside block.
  function drawInside(inside, view) {
    clearDynamic();
    const picks = [];
    const labels = [];

    // The shapes on the back wall: shadows. With reduced motion they sit side by
    // side; otherwise they take turns, one a second.
    const held = inside.holdings;
    for (let index = 0; index < held.length; index = index + 1) {
      const shadow = kit.shapeMesh(held[index], "shadow");
      shadow.material = shadowMaterials[index % shadowMaterials.length];
      let positionX = 0;
      if (isReduced && held.length > 1) {
        positionX = (index - (held.length - 1) / 2) * 2.6;
      }
      shadow.position.set(positionX, 3.3, -1.95);
      shadow.scale.set(2.4, 2.4, 0.1);
      dynamic.add(shadow);
      wallShapes.push(shadow);
    }
    if (held.length === 0) {
      labels.push({ key: "wall", html: "Nothing left on your wall", position: new THREE.Vector3(0, 3.3, -1.9), className: "vy-label-wall" });
    }

    // The three statues holding the callout shapes.
    for (let index = 0; index < inside.statues.length; index = index + 1) {
      const entry = inside.statues[index];
      let accent = null;
      if (entry.isYou) {
        accent = 0x7ee0a8;
      }
      const statue = kit.statueFigure(accent, entry.isYou);
      statue.position.set(STATUE_X[index], 0, 0);
      dynamic.add(statue);
      let look = "solid";
      if (entry.isCleared) {
        look = "ghost";
      }
      const holdPoint = statue.userData.hold.clone().add(statue.position);
      placeShape(dynamic, entry.shape, look, holdPoint, 0.55, !isReduced);
      let name = PLACE_NAMES[index];
      let tag = "";
      if (entry.isYou) {
        name = "You";
        tag = " vy-label-you";
      }
      let note = "";
      const mate = inside.teammates.find((teammate) => {
        return teammate.room === index;
      });
      if (mate !== undefined && mate.isExited) {
        note = "<small>Out</small>";
      }
      labels.push({
        key: "statue" + index,
        html: `<strong>${safeText(name)}</strong>${note}`,
        position: new THREE.Vector3(STATUE_X[index], 2.75, 0),
        className: "vy-label-name" + tag,
      });
      if (inside.canSend[index]) {
        picks.push({ position: new THREE.Vector3(STATUE_X[index], 1.3, 0), radius: 60, act: "send", n: index });
      }
    }

    // The knights: one for each shape the room holds (at least two stand there).
    const knightCount = Math.max(2, held.length);
    for (let index = 0; index < knightCount; index = index + 1) {
      const knightX = -3.3 + index * (6.6 / (knightCount - 1));
      const hasShape = index < held.length;
      const knight = kit.knightFigure(!hasShape);
      knight.position.set(knightX, 0, 2.2);
      knight.scale.setScalar(0.8);
      dynamic.add(knight);
      if (hasShape) {
        const spot = knight.userData.hold.clone().multiplyScalar(0.8).add(knight.position);
        placeShape(dynamic, held[index], "solid", spot, 0.65, !isReduced);
        labels.push({
          key: "knight" + index,
          html: SHAPE_WORDS[held[index]],
          position: new THREE.Vector3(knightX, 0, 2.2),
          className: "vy-label-quiet",
          isBelow: true,
        });
        if (inside.canTake[index]) {
          picks.push({ position: new THREE.Vector3(knightX, 1.8, 2.2), radius: 56, act: "take", n: index });
        }
      }
    }

    // The shape in your hand, floating at the bottom of the screen.
    if (inside.hand !== null) {
      placeShape(dynamic, inside.hand, "solid", new THREE.Vector3(0, 0.8, 4.4), 0.8, !isReduced);
      labels.push({ key: "hand", html: "In your hand", position: new THREE.Vector3(0, 1.5, 4.4), className: "vy-label-hand" });
    }

    // The way out: the glass wall. The label says whether you can leave yet.
    if (!inside.isExited) {
      let exitClass = "vy-label-exit";
      if (inside.canExit) {
        exitClass = "vy-label-exit is-ready";
      }
      labels.push({ key: "exit", html: "Leave", position: new THREE.Vector3(3.7, 1.4, 7.4), className: exitClass });
      picks.push({ position: new THREE.Vector3(3.7, 1.2, 7.4), radius: 58, act: "exit", n: 0 });
    } else {
      labels.push({ key: "out", html: "You're out", position: new THREE.Vector3(0, 2.2, 7.4), className: "vy-label-you" });
    }
    host.setPicks(picks);
    host.setLabels(labels);
  }

  // Breaks the glass: shards fly and fall. With reduced motion the glass simply goes.
  function breakGlass() {
    isGlassBroken = true;
    glassGroup.visible = false;
    if (isReduced) {
      return;
    }
    const shardMaterial = glassMaterial.clone();
    shardMaterial.opacity = 0.5;
    for (let index = 0; index < 18; index = index + 1) {
      const shard = new THREE.Mesh(kit.geometry("shard", () => {
        return new THREE.BoxGeometry(0.9, 0.7, 0.04);
      }), shardMaterial);
      shard.position.set(((index % 6) - 2.5) * 1.5, 0.7 + Math.floor(index / 6) * 1.4, 7.4);
      shardGroup.add(shard);
      shards.push({ mesh: shard, speedX: ((index % 5) - 2) * 0.5, speedY: 1 + (index % 3) * 0.6, spin: (index % 4) - 1.5 });
    }
    shatterStart = latestSeconds;
    if (shatterStart === 0) {
      shatterStart = performance.now() / 1000;
    }
  }

  // Cleans up the shards once they have fallen.
  function removeShards() {
    for (const shard of shards) {
      shardGroup.remove(shard.mesh);
      shard.mesh.material.dispose();
    }
    shards.length = 0;
  }

  // Shows a new view.
  function update(view) {
    const inside = view.inside;
    if (inside === null || inside === undefined) {
      return;
    }
    const key = JSON.stringify([inside, view.guardians.length, isReduced]);
    if (inside.isExited && !wasExited && !isGlassBroken) {
      breakGlass();
    }
    if (!inside.isExited && isGlassBroken) {
      isGlassBroken = false;
      glassGroup.visible = true;
      removeShards();
    }
    wasExited = inside.isExited;
    if (key === lastKey) {
      return;
    }
    lastKey = key;
    drawInside(inside, view);
  }

  // Advances the animation: bobbing shapes, wall cross-fade, flying shapes, shards.
  function animate(seconds, delta) {
    latestSeconds = seconds;
    for (const bobber of bobbers) {
      bobber.mesh.position.y = bobber.baseY + Math.sin(seconds * 1.6 + bobber.phase) * 0.06;
      bobber.mesh.rotation.y = Math.sin(seconds * 0.7 + bobber.phase) * 0.35;
    }
    // The wall shapes ramp one after another, one second each.
    const count = wallShapes.length;
    for (let index = 0; index < count; index = index + 1) {
      if (count === 1) {
        shadowMaterials[0].opacity = 0.8;
        continue;
      }
      let distance = Math.abs((seconds % count) - index);
      distance = Math.min(distance, count - distance);
      const weight = Math.max(0, 1 - distance);
      shadowMaterials[index % shadowMaterials.length].opacity = 0.05 + 0.75 * weight * weight;
    }
    for (let index = flights.length - 1; index >= 0; index = index - 1) {
      const flight = flights[index];
      const progress = Math.min(1, (seconds - flight.start) / FLY_SECONDS);
      flight.mesh.position.lerpVectors(flight.from, flight.to, progress);
      flight.mesh.position.y = flight.mesh.position.y + Math.sin(progress * Math.PI) * 0.8;
      flight.mesh.rotation.y = progress * 6;
      if (progress >= 1) {
        dynamic.remove(flight.mesh);
        flights.splice(index, 1);
      }
    }
    if (shards.length > 0) {
      const age = seconds - shatterStart;
      for (const shard of shards) {
        shard.mesh.position.x = shard.mesh.position.x + shard.speedX * delta;
        shard.mesh.position.y = shard.mesh.position.y + (shard.speedY - age * 3) * delta;
        shard.mesh.position.z = shard.mesh.position.z + 0.6 * delta;
        shard.mesh.rotation.z = shard.mesh.rotation.z + shard.spin * delta;
        shard.mesh.material.opacity = Math.max(0, 0.5 * (1 - age / SHATTER_SECONDS));
      }
      if (age > SHATTER_SECONDS) {
        removeShards();
      }
    }
  }

  // Starts a short effect for something the player just did.
  function notify(event) {
    if (event.kind === "send" && typeof event.shape === "string" && event.shape.length === 1) {
      const target = STATUE_X[event.n];
      if (target === undefined) {
        return;
      }
      const mesh = kit.shapeMesh(event.shape, "solid");
      mesh.scale.setScalar(0.6);
      const from = new THREE.Vector3(0, 0.8, 4.4);
      const to = new THREE.Vector3(target, 1.75, 1.3);
      mesh.position.copy(from);
      dynamic.add(mesh);
      flights.push({ mesh: mesh, from: from, to: to, start: performance.now() / 1000 });
    }
  }

  return {
    update: update,
    animate: animate,
    notify: notify,
    hasEffects() {
      if (flights.length > 0) {
        return true;
      }
      return shards.length > 0;
    },
    dispose() {
      removeShards();
      clearDynamic();
      for (const material of shadowMaterials) {
        material.dispose();
      }
      glassMaterial.dispose();
    },
  };
}

// The still view of the inside room: plain HTML pictures with the same facts.
// Clicking a picture asks for the same action the 3D scene would (the panel's
// buttons are the real controls). Returns { update, notify, dispose }.
function createInsideStill(wrapper, options) {
  const root = document.createElement("div");
  root.className = "vy-still-room";
  root.setAttribute("aria-hidden", "true");
  wrapper.appendChild(root);

  // Passes a click on a picture to the scene's onPick.
  function onClick(event) {
    const target = event.target.closest("[data-pick]");
    if (target === null || typeof options.onPick !== "function") {
      return;
    }
    options.onPick({ act: target.getAttribute("data-pick"), n: Number(target.getAttribute("data-pick-n")) });
  }
  root.addEventListener("click", onClick);

  return {
    update(view) {
      const inside = view.inside;
      if (inside === null || inside === undefined) {
        return;
      }
      let wallHtml = "";
      for (const code of inside.holdings) {
        wallHtml = wallHtml + shapePictureHtml(code, "vy-still-shadow");
      }
      if (wallHtml === "") {
        wallHtml = "<span class='vy-still-note'>Nothing left on your wall</span>";
      }
      let statuesHtml = "";
      for (let index = 0; index < inside.statues.length; index = index + 1) {
        const entry = inside.statues[index];
        let name = PLACE_NAMES[index];
        let className = "vy-still-card";
        if (entry.isYou) {
          name = "You";
          className = className + " is-you";
        }
        if (entry.isCleared) {
          className = className + " is-cleared";
        }
        if (inside.canSend[index]) {
          className = className + " is-pickable";
        }
        statuesHtml = statuesHtml + `<div class="${className}" data-pick="send" data-pick-n="${index}">${shapePictureHtml(entry.shape)}<span>${name}</span></div>`;
      }
      let knightsHtml = "";
      for (let index = 0; index < inside.holdings.length; index = index + 1) {
        let className = "vy-still-card";
        if (inside.canTake[index]) {
          className = className + " is-pickable";
        }
        knightsHtml = knightsHtml + `<div class="${className}" data-pick="take" data-pick-n="${index}">${shapePictureHtml(inside.holdings[index])}<span>Knight</span></div>`;
      }
      let handHtml = "<span class='vy-still-note'>Empty hand</span>";
      if (inside.hand !== null) {
        handHtml = shapePictureHtml(inside.hand);
      }
      let exitHtml = "";
      if (!inside.isExited) {
        let exitClass = "vy-still-exit";
        if (inside.canExit) {
          exitClass = exitClass + " is-ready";
        }
        exitHtml = `<button type="button" tabindex="-1" class="${exitClass}" data-pick="exit" data-pick-n="0">Leave</button>`;
      } else {
        exitHtml = "<span class='vy-still-note'>You're out</span>";
      }
      root.innerHTML = `
        <div class="vy-still-row"><span class="vy-still-title">Wall</span>${wallHtml}</div>
        <div class="vy-still-row"><span class="vy-still-title">Statues</span>${statuesHtml}</div>
        <div class="vy-still-row"><span class="vy-still-title">Knights</span>${knightsHtml}</div>
        <div class="vy-still-row"><span class="vy-still-title">Hand</span>${handHtml}${exitHtml}</div>`;
    },
    notify() {},
    dispose() {
      root.removeEventListener("click", onClick);
      root.remove();
    },
  };
}
