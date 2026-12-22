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
// onPick({ act, n }) hears a click on a knight ("take", n = 0 left, 1 right), an
// ogre ("ogre", n), a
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

// Where the statues stand, left to right, and how big they are drawn.
const STATUE_X = [-2.6, 0, 2.6];
const STATUE_SCALE = 1.15;

// Where the knights stand (in front of the statues) and how big they are drawn.
const KNIGHT_X = [-3.3, 3.3];
const KNIGHT_Z = 2.9;
const KNIGHT_SCALE = 0.72;

// The two ogres stand between the statues, so they never hide one.
const OGRE_X = [-1.3, 1.3];
const OGRE_Z = 1.7;
const OGRE_SCALE = 0.55;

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

  // Pale daylight from above, a cool lamp in front and a low red light near the
  // statues, like the real room where the red figures stand out on white stone.
  scene.add(new THREE.HemisphereLight(0xf4f6ff, 0x7d829c, 1.9));
  const lamp = new THREE.PointLight(0xe8eeff, 120, 30, 2);
  lamp.position.set(0, 6.5, 6);
  scene.add(lamp);
  const redLight = new THREE.PointLight(0xff3a5c, 9, 7, 2);
  redLight.position.set(0, 1.4, 1.6);
  scene.add(redLight);

  buildRoomShell(kit, staticGroup);

  // The shadows on the back wall use four materials of their own so they can
  // ramp in and out one after another. Slate blue, like the real cut-outs.
  const shadowMaterials = [];
  for (let index = 0; index < 4; index = index + 1) {
    shadowMaterials.push(new THREE.MeshBasicMaterial({ color: 0x4a5582, transparent: true, opacity: 0.85 }));
  }

  // The glass wall in front of the room, and the shards it breaks into.
  const glassGroup = new THREE.Group();
  const glassMaterial = new THREE.MeshStandardMaterial({
    color: 0xcfe6ff,
    emissive: 0x7fb8ff,
    emissiveIntensity: 0.2,
    transparent: true,
    opacity: 0.08,
    roughness: 0.1,
  });
  const glassEdgeMaterial = kit.plain(0xdfeaff, 0.3, 0x9cc4ff, 0.7);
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
  const handPosition = new THREE.Vector3(0, 0.7, 5.2);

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
      labels.push({ key: "wall", html: "Nothing left on your wall", position: new THREE.Vector3(0, 4.7, -1.9), className: "vy-label-wall" });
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
      statue.scale.setScalar(STATUE_SCALE);
      dynamic.add(statue);
      let look = "solid";
      if (entry.isCleared) {
        look = "ghost";
      }
      const holdPoint = statue.userData.hold.clone().multiplyScalar(STATUE_SCALE).add(statue.position);
      placeShape(dynamic, entry.shape, look, holdPoint, 0.72, !isReduced);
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
        position: new THREE.Vector3(STATUE_X[index], 3.35, 0),
        className: "vy-label-name" + tag,
      });
      if (inside.canSend[index]) {
        picks.push({ position: new THREE.Vector3(STATUE_X[index], 1.5, 0), radius: 60, act: "send", n: index });
      }
    }

    // The knights, one on each side. One that waits for a shape isn't there yet.
    for (let index = 0; index < inside.knights.length; index = index + 1) {
      const entry = inside.knights[index];
      const hasShape = entry.shape !== null;
      if (!hasShape && !entry.isDown) {
        continue;
      }
      const knightX = KNIGHT_X[index];
      const knight = kit.knightFigure(entry.isDown);
      knight.position.set(knightX, 0, KNIGHT_Z);
      knight.scale.setScalar(KNIGHT_SCALE);
      dynamic.add(knight);
      if (hasShape) {
        const spot = knight.userData.hold.clone().multiplyScalar(KNIGHT_SCALE).add(knight.position);
        placeShape(dynamic, entry.shape, "solid", spot, 0.65, !isReduced);
        labels.push({
          key: "knight" + index,
          html: SHAPE_WORDS[entry.shape],
          position: new THREE.Vector3(knightX, 0, KNIGHT_Z),
          className: "vy-label-quiet",
          isBelow: true,
        });
        if (inside.canTake[index]) {
          picks.push({ position: new THREE.Vector3(knightX, 1.5, KNIGHT_Z), radius: 56, act: "take", n: index });
        }
      }
    }

    // The ogres that come once both knights are down.
    for (let index = 0; index < inside.ogres.length; index = index + 1) {
      if (!inside.ogres[index].isUp) {
        continue;
      }
      const ogre = kit.ogreFigure();
      ogre.position.set(OGRE_X[index], 0, OGRE_Z);
      ogre.scale.setScalar(OGRE_SCALE);
      dynamic.add(ogre);
      labels.push({
        key: "ogre" + index,
        html: "<strong>Ogre</strong>",
        position: new THREE.Vector3(OGRE_X[index], 0, OGRE_Z + 0.4),
        className: "vy-label-name",
        isBelow: true,
      });
      if (inside.canHitOgre[index]) {
        picks.push({ position: new THREE.Vector3(OGRE_X[index], 1, OGRE_Z), radius: 60, act: "ogre", n: index });
      }
    }

    // The shape in your hand, floating at the bottom of the screen.
    if (inside.hand !== null) {
      placeShape(dynamic, inside.hand, "solid", handPosition, 0.8, !isReduced);
      labels.push({ key: "hand", html: "In your hand", position: new THREE.Vector3(handPosition.x, 1.35, handPosition.z), className: "vy-label-hand" });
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
      labels.push({ key: "out", html: "You're out", position: new THREE.Vector3(0, 2.2, 7.4), className: "vy-label-hand vy-label-you" });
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
        shadowMaterials[0].opacity = 0.85;
        continue;
      }
      let distance = Math.abs((seconds % count) - index);
      distance = Math.min(distance, count - distance);
      const weight = Math.max(0, 1 - distance);
      shadowMaterials[index % shadowMaterials.length].opacity = 0.06 + 0.79 * weight * weight;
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
      const from = handPosition.clone();
      const to = new THREE.Vector3(target + 0.53 * STATUE_SCALE, 2.3 * STATUE_SCALE, 0.3 * STATUE_SCALE);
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

// Builds the parts of the room that never change, into `group`: the pale lattice
// back wall and side walls, the stone floor and the tall carved fins standing
// between the statues and the walls.
function buildRoomShell(kit, group) {
  const THREE = kit.THREE;
  const floor = new THREE.Mesh(kit.geometry("room-floor", () => {
    return new THREE.PlaneGeometry(18, 14);
  }), kit.floorMaterial(4, false));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 3);
  group.add(floor);
  const backWall = new THREE.Mesh(kit.geometry("room-back", () => {
    return new THREE.PlaneGeometry(18, 9);
  }), kit.latticeMaterial(1.7, 0.85));
  backWall.position.set(0, 4.3, -2.1);
  group.add(backWall);
  for (const side of [-1, 1]) {
    const sideWall = new THREE.Mesh(kit.geometry("room-side", () => {
      return new THREE.PlaneGeometry(11, 9);
    }), kit.latticeMaterial(1, 0.85));
    sideWall.position.set(side * 6.6, 4.3, 3.2);
    sideWall.rotation.y = -side * (Math.PI / 2 - 0.28);
    group.add(sideWall);
    const backFins = kit.finCluster(4, 3.2);
    backFins.position.set(side * 4.7, 0, -1.4);
    backFins.rotation.y = side * 0.35;
    group.add(backFins);
    const frontFins = kit.finCluster(3, 2.3);
    frontFins.position.set(side * 5.3, 0, 3.6);
    frontFins.rotation.y = -side * 1.2;
    group.add(frontFins);
  }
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
      for (let index = 0; index < inside.knights.length; index = index + 1) {
        const entry = inside.knights[index];
        let className = "vy-still-card";
        let picture = "";
        let caption = "Waiting for a shape";
        if (inside.canTake[index]) {
          className = className + " is-pickable";
        }
        if (entry.shape !== null) {
          picture = shapePictureHtml(entry.shape);
          caption = "Knight";
        } else if (entry.isDown) {
          className = className + " is-cleared";
          caption = "Knight down";
        }
        knightsHtml = knightsHtml + `<div class="${className}" data-pick="take" data-pick-n="${index}">${picture}<span>${caption}</span></div>`;
      }
      for (let index = 0; index < inside.ogres.length; index = index + 1) {
        if (inside.ogres[index].isUp) {
          let className = "vy-still-card";
          if (inside.canHitOgre[index]) {
            className = className + " is-pickable";
          }
          knightsHtml = knightsHtml + `<div class="${className}" data-pick="ogre" data-pick-n="${index}"><span>Ogre</span></div>`;
        } else if (inside.ogres[index].isDown) {
          knightsHtml = knightsHtml + `<div class="vy-still-card is-cleared" data-pick="ogre" data-pick-n="${index}"><span>Ogre down</span></div>`;
        }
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
