// Verity's outside hall, in 3D. Three big statues each holding a solid, three
// Hive knights with a flat shape above them, the two ogres that follow them, shapes lying on the
// floor, the shape in your hand, and, at the front, six numbered pedestals with
// the statues this player may see and any Ghosts lying in the hall. It draws only
// from the view this player is given (view.outside and view.ghosts).
//
//   const scene = await createHallScene(container, { reducedMotion, onPick, iconUrl });
//   scene.update(view);  scene.notify({ kind: "dep", n, h });  scene.dispose();
//
// onPick({ act, n }) hears a click on a statue ("dis", n = the statue), a knight
// ("kill"), an ogre ("ogre"), a floor shape ("pick", n = the item), a Ghost
// ("carry", n = the guardian) or a pedestal ("dep", n = the pedestal). Each has a
// button in the control panel too. The shell and helmet pictures (Bungie's,
// saved on the site) are HTML labels placed over the scene. options.iconUrl(path)
// checks a stored icon path. See verity-scene-common.js.

import { createSceneHost, safeText, shapePictureHtml, SHAPE_WORDS } from "./verity-scene-common.js";

// How long a carried Ghost takes to fly to its pedestal.
const FLY_SECONDS = 0.6;

// The three outside statues stand on a half circle around the knights: the left
// one 45 degrees round from its left end, the middle one at the far point and
// the right one 45 degrees from its right end. Each faces the middle.
const STATUE_RADIUS = 7.4;
const STATUE_CENTRE_Z = 3.6;
const STATUE_ANGLES = [-Math.PI / 4, 0, Math.PI / 4];

// Where statue number `index` (0 to 2) stands.
function statuePosition(THREE, index) {
  const angle = STATUE_ANGLES[index];
  return new THREE.Vector3(Math.sin(angle) * STATUE_RADIUS, 0, STATUE_CENTRE_Z - Math.cos(angle) * STATUE_RADIUS);
}

// How big the three outside statues are drawn.
const STATUE_SCALE = 1.6;

// The x of the knights, left to right: circle, triangle, square.
const KNIGHT_X = [-3, 0, 3];

// The two ogres stand between the statues, so they never hide one.
const OGRE_X = [-2, 2];

// Where pedestal number `pedestal` (0 to 5) stands.
function pedestalPosition(THREE, pedestal) {
  return new THREE.Vector3((pedestal - 2.5) * 2.3, 0, 7.6);
}

// Builds the outside hall for a container and returns the scene controls.
// options: { reducedMotion, onPick({ act, n }), iconUrl(path), threeUrl }.
export function createHallScene(container, options) {
  let given = options;
  if (given === undefined || given === null) {
    given = {};
  }
  return createSceneHost(container, given, {
    kind: "hall",
    build: (kit, host) => {
      return buildHallWorld(kit, host, given, container);
    },
    createStill: createHallStill,
  });
}

// A small chip with a guardian's helmet or shell picture and name, as HTML for
// a label. The picture asks for its file with data-picture (the play screen
// shows it as a blob: picture) and falls back to the guardian's colour and
// first letter if it cannot load (the play screen listens for that).
export function guardianChipHtml(guardian, picture, iconUrl) {
  const entry = guardian[picture];
  let address = "";
  if (entry !== undefined && entry !== null && entry.icon) {
    address = iconUrl(entry.icon);
  }
  const initial = safeText(guardian.name.charAt(0));
  let imageHtml = `<span class="vy-chip-initial" style="background:${safeText(guardian.colour)}">${initial}</span>`;
  if (address !== "") {
    imageHtml = `<img class="vy-chip-icon" data-picture="${safeText(address)}" alt="" width="28" height="28" decoding="async" data-fallback="${initial}" data-colour="${safeText(guardian.colour)}">`;
  }
  return `<span class="vy-chip">${imageHtml}<b>${safeText(guardian.name)}</b></span>`;
}

// The hall's three statues for somebody who has left their room while the others are still in
// theirs, or null.
function hallStatuesOf(view) {
  if (view.ghosts !== null || view.inside === null || !view.inside.hallStatues) {
    return null;
  }
  return view.inside.hallStatues;
}

// The container width, in pixels, under which statue labels drop their second line.
const NARROW_WIDTH = 520;

// Makes the 3D world of the hall. Returns the world object the host drives.
function buildHallWorld(kit, host, options, container) {
  const THREE = kit.THREE;
  const scene = host.scene;
  const dynamic = new THREE.Group();
  scene.add(dynamic);
  // Pale daylight, a cool lamp in front and a warm glow low in the middle, like
  // the white hall with its gold-lit pedestals.
  scene.add(new THREE.HemisphereLight(0xf4f6ff, 0x7d829c, 1.9));
  const lamp = new THREE.PointLight(0xe8eeff, 170, 42, 2);
  lamp.position.set(0, 8, 8);
  scene.add(lamp);
  const warmLight = new THREE.PointLight(0xffb45a, 14, 12, 2);
  warmLight.position.set(0, 1.2, 4.5);
  scene.add(warmLight);
  buildHallShell(kit, scene);

  let bobbers = [];
  const flights = [];
  const iconUrl = options.iconUrl;
  let lastKey = "";
  let isReduced = false;

  // Empties the dynamic group (cached geometry and materials stay).
  function clearDynamic() {
    while (dynamic.children.length > 0) {
      dynamic.remove(dynamic.children[0]);
    }
    bobbers = [];
  }

  // Puts a shape mesh at a place, scaled, optionally bobbing.
  function placeShape(code, look, position, scale, shouldBob) {
    const mesh = kit.shapeMesh(code, look);
    mesh.position.copy(position);
    mesh.scale.setScalar(scale);
    dynamic.add(mesh);
    if (shouldBob) {
      bobbers.push({ mesh: mesh, baseY: position.y, phase: Math.random() * 6 });
    }
    return mesh;
  }

  // The accent colour value of a guardian (their CSS colour as a number).
  function colourOf(guardian) {
    return new THREE.Color(guardian.colour).getHex();
  }

  // Draws the outside part: statues, knights, ogres, floor shapes and hand.
  // `hasPedestals` says whether the Ghost pedestals are drawn too.
  function drawOutside(outside, picks, labels, hasPedestals) {
    for (let index = 0; index < outside.statues.length; index = index + 1) {
      const entry = outside.statues[index];
      const statue = kit.statueFigure(null, true);
      statue.scale.setScalar(STATUE_SCALE);
      const place = statuePosition(THREE, index);
      statue.position.copy(place);
      statue.rotation.y = -STATUE_ANGLES[index];
      dynamic.add(statue);
      const hold = statue.userData.hold.clone().multiplyScalar(STATUE_SCALE).applyEuler(statue.rotation).add(place);
      placeShape(entry.solid, "solid", hold, 1, !isReduced);
      if (entry.stagedShape !== null) {
        const halo = kit.shapeMesh(entry.stagedShape, "solid");
        halo.scale.setScalar(0.55);
        halo.position.set(hold.x - 1.2, hold.y + 0.5, hold.z);
        dynamic.add(halo);
      }
      let note = "";
      const isNarrow = container.clientWidth < NARROW_WIDTH;
      if (entry.target && isNarrow) {
        note = `<small>wants ${safeText(SHAPE_WORDS[entry.target])}</small>`;
      } else if (entry.target) {
        note = `<small>Needs a ${safeText(SHAPE_WORDS[entry.target])}</small>`;
      }
      if (entry.stagedShape !== null && !isNarrow) {
        note = note + `<small>Half out: ${safeText(SHAPE_WORDS[entry.stagedShape])}</small>`;
      }
      labels.push({
        key: "statue" + index,
        html: `<strong>${safeText(SHAPE_WORDS[entry.solid])}</strong>${note}`,
        position: new THREE.Vector3(place.x, 4.75, place.z),
        className: "vy-label-name",
      });
      if (outside.canDissect[index]) {
        picks.push({ position: new THREE.Vector3(place.x, 2.2, place.z), radius: 62, act: "dis", n: index });
      }
    }
    for (let index = 0; index < outside.knights.length; index = index + 1) {
      const entry = outside.knights[index];
      const knight = kit.knightFigure(!entry.isAlive);
      knight.position.set(KNIGHT_X[index], 0, 3.4);
      dynamic.add(knight);
      if (entry.isAlive) {
        const spot = knight.userData.hold.clone().add(knight.position);
        placeShape(entry.shape, "solid", spot, 0.6, !isReduced);
        labels.push({
          key: "knight" + index,
          html: SHAPE_WORDS[entry.shape],
          position: new THREE.Vector3(KNIGHT_X[index], 0, 3.4),
          className: "vy-label-quiet",
          isBelow: true,
        });
        if (outside.canKill[index]) {
          picks.push({ position: new THREE.Vector3(KNIGHT_X[index], 1.3, 3.4), radius: 52, act: "kill", n: index });
        }
      }
    }
    for (let index = 0; index < outside.ogres.length; index = index + 1) {
      if (!outside.ogres[index].isUp) {
        continue;
      }
      const ogre = kit.ogreFigure();
      ogre.position.set(OGRE_X[index], 0, 1.4);
      dynamic.add(ogre);
      // Under its feet, so it never covers the statues' labels above.
      labels.push({
        key: "ogre" + index,
        html: "<strong>Ogre</strong>",
        position: new THREE.Vector3(OGRE_X[index], 0, 1.9),
        className: "vy-label-name",
        isBelow: true,
      });
      if (outside.canHitOgre[index]) {
        picks.push({ position: new THREE.Vector3(OGRE_X[index], 1.8, 1.4), radius: 80, act: "ogre", n: index });
      }
    }
    for (let index = 0; index < outside.floor.length; index = index + 1) {
      const item = outside.floor[index];
      const offsetX = (index - (outside.floor.length - 1) / 2) * 1.5;
      placeShape(item.shape, "solid", new THREE.Vector3(offsetX, 0.55, 6), 0.6, !isReduced);
      if (outside.canPick[index]) {
        picks.push({ position: new THREE.Vector3(offsetX, 0.6, 6), radius: 44, act: "pick", n: item.n });
      }
    }
    if (outside.hand !== null) {
      placeShape(outside.hand, "solid", new THREE.Vector3(0, 1.0, 7.6), 0.8, !isReduced);
      // Under the shape, so it stays clear of the knights' labels; above it when
      // the pedestals' numbers are underneath.
      let handLabel = { key: "hand", html: "In your hand", position: new THREE.Vector3(0, 0.35, 7.6), className: "vy-label-hand", isBelow: true };
      if (hasPedestals) {
        handLabel = { key: "hand", html: "In your hand", position: new THREE.Vector3(0, 1.9, 7.6), className: "vy-label-hand" };
      }
      labels.push(handLabel);
    }
  }

  // Draws the hall for somebody who has just left their room: its three statues, to look at only.
  function drawJustOut(hallStatues, labels) {
    for (let index = 0; index < hallStatues.length; index = index + 1) {
      const statue = kit.statueFigure(null, true);
      statue.scale.setScalar(STATUE_SCALE);
      const place = statuePosition(THREE, index);
      statue.position.copy(place);
      statue.rotation.y = -STATUE_ANGLES[index];
      dynamic.add(statue);
      const hold = statue.userData.hold.clone().multiplyScalar(STATUE_SCALE).applyEuler(statue.rotation).add(place);
      placeShape(hallStatues[index], "solid", hold, 1, !isReduced);
      labels.push({
        key: "statue" + index,
        html: `<strong>${safeText(SHAPE_WORDS[hallStatues[index]])}</strong>`,
        position: new THREE.Vector3(place.x, 4.75, place.z),
        className: "vy-label-name",
      });
    }
    labels.push({ key: "out", html: "You're out", position: new THREE.Vector3(0, 0.6, 7), className: "vy-label-hand vy-label-you" });
  }

  // Draws the Ghost part: pedestals, the statues on them, lying Ghosts, the
  // Ghost being carried.
  function drawGhosts(ghosts, view, picks, labels) {
    for (let pedestal = 0; pedestal < 6; pedestal = pedestal + 1) {
      const place = pedestalPosition(THREE, pedestal);
      labels.push({
        key: "pedestal" + pedestal,
        html: String(pedestal + 1),
        position: new THREE.Vector3(place.x, 0, place.z + 0.7),
        className: "vy-label-number",
        isBelow: true,
      });
      let shown = ghosts.pedestals[pedestal].statue;
      if (ghosts.sees !== null && ghosts.sees.p === pedestal) {
        shown = ghosts.sees.h;
      }
      if (shown === null) {
        const basket = kit.basketFigure(ghosts.canDeposit[pedestal]);
        basket.scale.setScalar(1.1);
        basket.position.set(place.x, 0, place.z);
        dynamic.add(basket);
      } else {
        const guardian = view.guardians[shown];
        const statue = kit.statueFigure(colourOf(guardian), true);
        statue.scale.setScalar(0.85);
        statue.position.set(place.x, 0, place.z);
        dynamic.add(statue);
        labels.push({
          key: "who" + pedestal,
          html: guardianChipHtml(guardian, "helmet", iconUrl),
          position: new THREE.Vector3(place.x, 0, place.z + 1.7),
          className: "vy-label-chip",
          isBelow: true,
        });
      }
      if (ghosts.canDeposit[pedestal]) {
        picks.push({ position: new THREE.Vector3(place.x, 0.6, place.z), radius: 50, act: "dep", n: pedestal });
      }
    }
    // The Ghosts lying in the hall. With the knights also on the floor they lie
    // further forward and wider apart, their names under them, clear of the knights.
    let lyingZ = 3.8;
    let lyingGap = 1.9;
    let isLabelBelow = false;
    if (view.outside !== null) {
      lyingZ = 5.3;
      lyingGap = 2.6;
      isLabelBelow = true;
    }
    for (let index = 0; index < ghosts.lying.length; index = index + 1) {
      const holder = ghosts.lying[index];
      const guardian = view.guardians[holder];
      const offsetX = (index - (ghosts.lying.length - 1) / 2) * lyingGap;
      const ghost = kit.ghostFigure(colourOf(guardian));
      ghost.scale.setScalar(1.6);
      ghost.position.set(offsetX, 0.9, lyingZ);
      dynamic.add(ghost);
      bobbers.push({ mesh: ghost, baseY: 0.9, phase: index });
      let labelHeight = 1.7;
      if (isLabelBelow) {
        labelHeight = 0.35;
      }
      labels.push({
        key: "lying" + holder,
        html: guardianChipHtml(guardian, "shell", iconUrl),
        position: new THREE.Vector3(offsetX, labelHeight, lyingZ),
        className: "vy-label-chip",
        isBelow: isLabelBelow,
      });
      if (ghosts.canCarry.indexOf(holder) !== -1) {
        picks.push({ position: new THREE.Vector3(offsetX, 0.9, lyingZ), radius: 48, act: "carry", n: holder });
      }
    }
    if (ghosts.carrying !== null) {
      const guardian = view.guardians[ghosts.carrying];
      const ghost = kit.ghostFigure(colourOf(guardian));
      ghost.position.set(0, 1.5, 10.2);
      ghost.scale.setScalar(1.6);
      dynamic.add(ghost);
      bobbers.push({ mesh: ghost, baseY: 1.5, phase: 2 });
      labels.push({
        key: "carrying",
        html: "Carrying " + guardianChipHtml(guardian, "shell", iconUrl),
        position: new THREE.Vector3(0, 0.4, 10.4),
        className: "vy-label-hand",
        isBelow: true,
      });
    }
  }

  // Shows a new view.
  function update(view) {
    const hallStatues = hallStatuesOf(view);
    if (view.outside === null && view.ghosts === null && hallStatues === null) {
      return;
    }
    const key = JSON.stringify([view.outside, view.ghosts, hallStatues, view.guardians, isReduced, container.clientWidth < NARROW_WIDTH]);
    if (key === lastKey) {
      return;
    }
    lastKey = key;
    clearDynamic();
    const picks = [];
    const labels = [];
    if (view.outside !== null) {
      drawOutside(view.outside, picks, labels, view.ghosts !== null);
    }
    if (view.ghosts !== null) {
      drawGhosts(view.ghosts, view, picks, labels);
    }
    if (hallStatues !== null) {
      drawJustOut(hallStatues, labels);
    }
    if (view.ghosts !== null && view.outside === null) {
      host.setCamera(new THREE.Vector3(0, 6, 16.5), new THREE.Vector3(0, 1.1, 6.5), 8.4);
    } else if (view.ghosts !== null) {
      host.setCamera(new THREE.Vector3(0, 11, 20), new THREE.Vector3(0, 1.1, 3.6), 8.2);
    } else {
      host.setCamera(new THREE.Vector3(0, 8, 15), new THREE.Vector3(0, 1.4, 2.2), 6.6);
    }
    host.setPicks(picks);
    host.setLabels(labels);
  }

  // Advances the animation: bobbing shapes and Ghosts, and flying Ghosts.
  function animate(seconds) {
    for (const bobber of bobbers) {
      bobber.mesh.position.y = bobber.baseY + Math.sin(seconds * 1.6 + bobber.phase) * 0.07;
      bobber.mesh.rotation.y = Math.sin(seconds * 0.7 + bobber.phase) * 0.35;
    }
    for (let index = flights.length - 1; index >= 0; index = index - 1) {
      const flight = flights[index];
      const progress = Math.min(1, (seconds - flight.start) / FLY_SECONDS);
      flight.mesh.position.lerpVectors(flight.from, flight.to, progress);
      flight.mesh.position.y = flight.mesh.position.y + Math.sin(progress * Math.PI) * 1.2;
      if (progress >= 1) {
        dynamic.remove(flight.mesh);
        flights.splice(index, 1);
      }
    }
  }

  // A short effect: the Ghost you carried flies to the pedestal you chose.
  function notify(event) {
    if (event.kind === "dep" && typeof event.colour === "string") {
      const ghost = kit.ghostFigure(new THREE.Color(event.colour).getHex());
      const from = new THREE.Vector3(0, 1.5, 10.2);
      const to = pedestalPosition(THREE, event.n);
      to.y = 1.4;
      ghost.position.copy(from);
      dynamic.add(ghost);
      flights.push({ mesh: ghost, from: from, to: to, start: performance.now() / 1000 });
    }
  }

  return {
    update: update,
    animate: animate,
    notify: notify,
    hasEffects() {
      return flights.length > 0;
    },
    dispose() {
      clearDynamic();
    },
  };
}

// Builds the parts of the hall that never change, into `scene`: a pale stone
// floor that fades into the picture of the real hall behind it, tall carved fins
// at the sides and two great pale ribs arching over the statues.
function buildHallShell(kit, scene) {
  const THREE = kit.THREE;
  const floor = new THREE.Mesh(kit.geometry("hall-floor", () => {
    return new THREE.CircleGeometry(15, 48);
  }), kit.floorMaterial(3.5, true));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.01, 2.5);
  scene.add(floor);
  for (const side of [-1, 1]) {
    const fins = kit.finCluster(5, 4.2);
    fins.position.set(side * 7.4, 0, -3.2);
    fins.rotation.y = side * 0.5;
    scene.add(fins);
    const rib = new THREE.Mesh(kit.geometry("hall-rib", () => {
      return new THREE.TorusGeometry(7.5, 0.16, 8, 48, Math.PI * 0.62);
    }), kit.paleStone());
    rib.position.set(side * 0.8, -1.2, -5.2 - (side + 1) * 0.6);
    rib.rotation.set(0, side * 0.25, Math.PI * 0.19 + (side + 1) * 0.35);
    scene.add(rib);
  }
}

// The still view of the hall: plain HTML pictures with the same facts. Clicking
// a picture asks for the same action the 3D scene would. Returns
// { update, notify, dispose }.
function createHallStill(wrapper, options) {
  const root = document.createElement("div");
  root.className = "vy-still-room vy-still-hall";
  root.setAttribute("aria-hidden", "true");
  wrapper.appendChild(root);
  let iconUrl = options.iconUrl;
  if (typeof iconUrl !== "function") {
    iconUrl = (path) => {
      return path;
    };
  }

  // Passes a click on a picture to the scene's onPick.
  function onClick(event) {
    const target = event.target.closest("[data-pick]");
    if (target === null || typeof options.onPick !== "function") {
      return;
    }
    options.onPick({ act: target.getAttribute("data-pick"), n: Number(target.getAttribute("data-pick-n")) });
  }
  root.addEventListener("click", onClick);

  // One picture card: a class, the pick it asks for, the picture and a caption.
  function card(className, act, number, pictureHtml, caption) {
    return `<div class="${className}" data-pick="${act}" data-pick-n="${number}">${pictureHtml}<span>${caption}</span></div>`;
  }

  return {
    update(view) {
      let html = "";
      const outside = view.outside;
      if (outside !== null && outside !== undefined) {
        let statuesHtml = "";
        for (let index = 0; index < outside.statues.length; index = index + 1) {
          const entry = outside.statues[index];
          let className = "vy-still-card";
          if (outside.canDissect[index]) {
            className = className + " is-pickable";
          }
          let caption = SHAPE_WORDS[entry.solid];
          if (entry.target) {
            if (entry.solid === entry.target) {
              caption = caption + " (that's the one)";
            } else {
              caption = caption + " (needs " + SHAPE_WORDS[entry.target] + ")";
            }
          }
          if (entry.stagedShape !== null) {
            caption = caption + ", half out: " + SHAPE_WORDS[entry.stagedShape];
          }
          statuesHtml = statuesHtml + card(className, "dis", index, shapePictureHtml(entry.solid), safeText(caption));
        }
        let knightsHtml = "";
        for (let index = 0; index < outside.knights.length; index = index + 1) {
          const entry = outside.knights[index];
          let className = "vy-still-card";
          if (!entry.isAlive) {
            className = className + " is-cleared";
          }
          if (outside.canKill[index]) {
            className = className + " is-pickable";
          }
          let caption = "Knight down";
          let picture = "";
          if (entry.isAlive) {
            caption = "Knight: " + SHAPE_WORDS[entry.shape];
            picture = shapePictureHtml(entry.shape);
          }
          knightsHtml = knightsHtml + card(className, "kill", index, picture, safeText(caption));
        }
        for (let index = 0; index < outside.ogres.length; index = index + 1) {
          const entry = outside.ogres[index];
          if (entry.isDown) {
            knightsHtml = knightsHtml + card("vy-still-card is-cleared", "ogre", index, "", "Ogre down");
          } else if (entry.isUp) {
            let className = "vy-still-card";
            if (outside.canHitOgre[index]) {
              className = className + " is-pickable";
            }
            knightsHtml = knightsHtml + card(className, "ogre", index, "", "Ogre");
          }
        }
        let floorHtml = "";
        for (let index = 0; index < outside.floor.length; index = index + 1) {
          const item = outside.floor[index];
          let className = "vy-still-card";
          if (outside.canPick[index]) {
            className = className + " is-pickable";
          }
          floorHtml = floorHtml + card(className, "pick", item.n, shapePictureHtml(item.shape), "On the floor");
        }
        let handHtml = "<span class='vy-still-note'>Empty hand</span>";
        if (outside.hand !== null) {
          handHtml = shapePictureHtml(outside.hand);
        }
        html = html + `<div class="vy-still-row"><span class="vy-still-title">Statues</span>${statuesHtml}</div>`;
        html = html + `<div class="vy-still-row"><span class="vy-still-title">Knights</span>${knightsHtml}</div>`;
        html = html + `<div class="vy-still-row"><span class="vy-still-title">Floor</span>${floorHtml}<span class="vy-still-title">Hand</span>${handHtml}</div>`;
      }
      const hallStatues = hallStatuesOf(view);
      if (hallStatues !== null) {
        const statuesHtml = hallStatues.map((solid) => {
          return `<div class="vy-still-card">${shapePictureHtml(solid)}<span>${safeText(SHAPE_WORDS[solid])}</span></div>`;
        }).join("");
        html = html + `<div class="vy-still-row"><span class="vy-still-title">Statues</span>${statuesHtml}<span class="vy-still-note">You're out</span></div>`;
      }
      const ghosts = view.ghosts;
      if (ghosts !== null && ghosts !== undefined) {
        let pedestalsHtml = "";
        for (let pedestal = 0; pedestal < 6; pedestal = pedestal + 1) {
          let shown = ghosts.pedestals[pedestal].statue;
          if (ghosts.sees !== null && ghosts.sees.p === pedestal) {
            shown = ghosts.sees.h;
          }
          let className = "vy-still-card";
          if (ghosts.canDeposit[pedestal]) {
            className = className + " is-pickable";
          }
          let caption = "Pedestal " + (pedestal + 1);
          let picture = "";
          if (shown !== null) {
            const guardian = view.guardians[shown];
            picture = guardianChipHtml(guardian, "helmet", iconUrl);
            caption = caption + ": " + safeText(guardian.name);
          }
          pedestalsHtml = pedestalsHtml + card(className, "dep", pedestal, picture, caption);
        }
        let lyingHtml = "";
        for (const holder of ghosts.lying) {
          const guardian = view.guardians[holder];
          let className = "vy-still-card";
          if (ghosts.canCarry.indexOf(holder) !== -1) {
            className = className + " is-pickable";
          }
          lyingHtml = lyingHtml + card(className, "carry", holder, guardianChipHtml(guardian, "shell", iconUrl), "Ghost");
        }
        html = html + `<div class="vy-still-row"><span class="vy-still-title">Pedestals</span>${pedestalsHtml}</div>`;
        html = html + `<div class="vy-still-row"><span class="vy-still-title">Ghosts</span>${lyingHtml}</div>`;
      }
      root.innerHTML = html;
    },
    notify() {},
    dispose() {
      root.removeEventListener("click", onClick);
      root.remove();
    },
  };
}
