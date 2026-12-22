// Fishing: the parts every pond's scenery is put together from. Placing
// helpers (where things may stand), grass, reeds, rocks, mist, far ridges,
// hazy landmark materials and a few building shapes. The ponds themselves
// are in scene-ponds.js and ponds/.
//
// `context` is what buildPond (scene-ponds.js) hands every pond builder:
//   group, settings, random, quality   where to add things, the pond's
//                       settings, its seeded random and "high"/"medium"/"low"
//   terrain             heightAt(x, z), shoreDistance(x, z), darkenAround()
//   kit, textures       painted textures (textures.js)
//   stone, wetness, sway  the mossy stone, how wet it is, how plants sway
//   sky                 the sky dome { mesh, uniforms }
//   extras              things buildPond moves every frame
//   hazeUniforms        haze caps the weather thickens
//   isToneMappedLater   the frame is tone-mapped at the end (scene-post.js),
//                       which softens light added on top; not told by quality,
//                       as a visit can drop to low and keep it

import { WATER_LEVEL, fractalNoise, makeRockGeometry, makeStoneMaterial } from "./scene-terrain.js";
import { placeMany, makeTuftGeometry, makeReedGeometry, makeGrassMaterial } from "./scene-plants.js";

// How many of something to make: `high` on high quality, `medium` and `low`
// on the others.
export function countFor(quality, high, medium, low) {
  if (quality === "low") {
    return low;
  }
  if (quality === "medium") {
    return medium;
  }
  return high;
}

// True inside the play lane (where the bobber lands, bites and the fish
// jumps) and the view toward it: nothing tall may stand here.
export function isInPlayLane(pointX, pointZ) {
  return Math.abs(pointX) < 5.5 && pointZ < -1.2 && pointZ > -16;
}

// True on the strip where the landed fish lies and the rod sweeps (only
// short things here).
export function isInFishStrip(pointX, pointZ) {
  return Math.abs(pointX) < 1.7 && pointZ > -2.6;
}

// True where a landed fish can lie for anybody along the shore
// (shore-places.js puts players up to 4.8 m to the side): nothing solid or
// tall may stand here.
export function isInLandingStrip(pointX, pointZ) {
  return Math.abs(pointX) < 5.7 && pointZ > -2.8 && pointZ < -1.4;
}

// True where a floating deck (ponds/fishing-set.js) lies on the water or the
// bank, by the pond's `deck` settings, so nothing may grow or stand through
// it. Never true at a pond without one.
export function isUnderRaft(settings, pointX, pointZ) {
  const deck = settings.deck;
  if (deck === undefined || deck.isAfloat !== true) {
    return false;
  }
  if (pointZ > deck.farZ - 0.5) {
    return Math.abs(pointX) < deck.halfWidth + 0.2;
  }
  // The lookouts and floats beside the lane.
  return pointZ > deck.clearFarZ && Math.abs(pointX) < deck.clearHalfWidth;
}

// Far landmarks fade into the haze but never vanish: the scene's exp² fog
// is capped at `hazeUniform` (0 to 1) for this material, so they stay as
// pale silhouettes, as in the game's own vistas. Wraps any onBeforeCompile
// the material already has.
export function capFog(material, hazeUniform) {
  const earlier = material.onBeforeCompile;
  let earlierKey = "plain";
  if (Object.prototype.hasOwnProperty.call(material, "customProgramCacheKey")) {
    earlierKey = material.customProgramCacheKey();
  }
  material.onBeforeCompile = function addHazeCap(shader, renderer) {
    earlier.call(material, shader, renderer);
    shader.uniforms.landmarkHaze = hazeUniform;
    shader.fragmentShader = "uniform float landmarkHaze;\n" + shader.fragmentShader.replace(
      "#include <fog_fragment>",
      [
        "#ifdef USE_FOG",
        "  #ifdef FOG_EXP2",
        "    float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);",
        "  #else",
        "    float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);",
        "  #endif",
        "  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, min(fogFactor, landmarkHaze));",
        "#endif",
      ].join("\n"),
    );
  };
  material.customProgramCacheKey = function cacheKey() {
    return "fishing-haze-" + earlierKey;
  };
  return material;
}

// Picks up to `count` spots with `random`, in the box minimumX..maximumX
// by nearZ..farZ, that pass `isGood(x, z)` (gives up after many tries).
export function pickSpots(random, count, box, isGood) {
  const spots = [];
  let tries = 0;
  while (spots.length < count && tries < count * 30) {
    tries = tries + 1;
    const pointX = box.minimumX + random() * (box.maximumX - box.minimumX);
    const pointZ = box.nearZ + random() * (box.farZ - box.nearZ);
    if (isGood(pointX, pointZ)) {
      spots.push({ x: pointX, z: pointZ });
    }
  }
  return spots;
}

// A grey of `value` (for per-instance shading), as a THREE.Color.
export function shadeColour(THREE, value) {
  return new THREE.Color(value, value, value);
}

// Reeds and cattails where the ground dips under the water's edge, kept
// out of the play lane and the view toward it.
export function addReeds(THREE, context, counts, hasHeads) {
  const { group, settings, random, quality, terrain, sway } = context;
  // Fewer blades a clump below high: the reeds were the biggest cost on
  // phones (over a hundred triangles, hundreds of times).
  let bladeCount = 11;
  if (quality !== "high") {
    bladeCount = 7;
  }
  const geometry = makeReedGeometry(THREE, random, { bladeCount, height: 1.3, width: 0.03, baseColour: settings.reedBase, tipColour: settings.reedTip, headColour: settings.reedHead, hasHeads });
  const material = makeGrassMaterial(THREE, sway, 0.07, "reeds");
  const spots = pickSpots(random, countFor(quality, counts[0], counts[1], counts[2]), { minimumX: -46, maximumX: 46, nearZ: -1.5, farZ: -50 }, function atEdge(pointX, pointZ) {
    const distance = terrain.shoreDistance(pointX, pointZ);
    if (distance < -1.1 || distance > 0.5) {
      return false;
    }
    if (isInPlayLane(pointX, pointZ) || Math.abs(pointX) < 3.5 || isUnderRaft(settings, pointX, pointZ)) {
      return false;
    }
    // By the beach the water is clear enough to see their roots, so there
    // they keep to its edge.
    if (distance < -0.25 && Math.abs(pointX) < 15 && pointZ > -9) {
      return false;
    }
    // Clumps: more where broad noise is high.
    return fractalNoise(pointX * 0.15, pointZ * 0.15, settings.seed + 3, 2) > 0.42;
  });
  const items = [];
  for (const spot of spots) {
    const size = 0.7 + random() * 0.55;
    items.push({ x: spot.x, y: terrain.heightAt(spot.x, spot.z) - 0.05, z: spot.z, scale: size, rotation: random() * 6.3, colour: shadeColour(THREE, 0.75 + random() * 0.35) });
  }
  const mesh = placeMany(THREE, group, geometry, material, items);
  mesh.receiveShadow = true;
  return mesh;
}

// Rocks: half-sunk ones in the water off to the sides, boulders on the
// shores and pebbles on the bank, all in the world-mapped mossy stone.
// `counts` is { water, shore, bank, pebbles }, and isBankClear to keep the
// bank's rocks off everybody's landing strip.
export function addRocks(THREE, context, counts) {
  const { group, settings, random, quality, terrain, stone } = context;
  let detail = 3;
  if (quality !== "high") {
    detail = 2;
  }
  const boulder = makeRockGeometry(THREE, settings.seed, detail, 0.72);
  const pebble = makeRockGeometry(THREE, settings.seed + 9, 1, 0.55);
  const boulders = [];
  const waterSpots = pickSpots(random, counts.water, { minimumX: -34, maximumX: 34, nearZ: -4, farZ: -40 }, function inWater(pointX, pointZ) {
    const distance = terrain.shoreDistance(pointX, pointZ);
    return distance < -0.5 && distance > -7 && Math.abs(pointX) > 7 && !isInPlayLane(pointX, pointZ) && !isUnderRaft(settings, pointX, pointZ);
  });
  for (const spot of waterSpots) {
    const size = 0.5 + random() * 1.1;
    boulders.push({ x: spot.x, y: WATER_LEVEL - size * 0.35, z: spot.z, sx: size * (1 + random() * 0.5), sy: size, sz: size * (0.9 + random() * 0.5), rotation: random() * 6.3, tiltX: (random() - 0.5) * 0.3, tiltZ: (random() - 0.5) * 0.3 });
  }
  const shoreSpots = pickSpots(random, counts.shore, { minimumX: -44, maximumX: 44, nearZ: -2.5, farZ: -55 }, function onShore(pointX, pointZ) {
    const distance = terrain.shoreDistance(pointX, pointZ);
    return distance > -0.4 && distance < 9 && !isInPlayLane(pointX, pointZ) && Math.abs(pointX) > 4 && !isUnderRaft(settings, pointX, pointZ);
  });
  for (const spot of shoreSpots) {
    const size = 0.35 + random() * random() * 1.6;
    const ground = terrain.heightAt(spot.x, spot.z);
    boulders.push({ x: spot.x, y: ground - size * 0.25, z: spot.z, sx: size * (1 + random() * 0.6), sy: size * (0.7 + random() * 0.5), sz: size * (0.9 + random() * 0.5), rotation: random() * 6.3, tiltX: (random() - 0.5) * 0.4, tiltZ: (random() - 0.5) * 0.4 });
    terrain.darkenAround(spot.x, spot.z, size * 1.3, 0.45);
  }
  const bankSpots = pickSpots(random, counts.bank, { minimumX: -10, maximumX: 10, nearZ: -1.2, farZ: -3 }, function onBank(pointX, pointZ) {
    if (counts.isBankClear === true && isInLandingStrip(pointX, pointZ)) {
      return false;
    }
    if (isUnderRaft(settings, pointX, pointZ)) {
      return false;
    }
    return Math.abs(pointX) > 2.8;
  });
  for (const spot of bankSpots) {
    const size = 0.2 + random() * 0.25;
    boulders.push({ x: spot.x, y: terrain.heightAt(spot.x, spot.z) - size * 0.3, z: spot.z, sx: size * 1.3, sy: size, sz: size * 1.1, rotation: random() * 6.3 });
    terrain.darkenAround(spot.x, spot.z, size * 1.4, 0.4);
  }
  const boulderMesh = placeMany(THREE, group, boulder, stone.material, boulders);
  boulderMesh.castShadow = true;
  boulderMesh.receiveShadow = true;
  const pebbles = [];
  const pebbleSpots = pickSpots(random, counts.pebbles, { minimumX: -9, maximumX: 9, nearZ: -1.4, farZ: -4.4 }, function nearWater(pointX, pointZ) {
    if (isUnderRaft(settings, pointX, pointZ)) {
      return false;
    }
    return !isInFishStrip(pointX, pointZ) || random() < 0.3;
  });
  for (const spot of pebbleSpots) {
    const size = 0.04 + random() * random() * 0.14;
    pebbles.push({ x: spot.x, y: terrain.heightAt(spot.x, spot.z) - size * 0.2, z: spot.z, sx: size * (1 + random() * 0.6), sy: size, sz: size * (1 + random() * 0.5), rotation: random() * 6.3 });
  }
  // Pebbles get only a trace of moss (on stones this small it reads as green blobs).
  const pebbleStone = makeStoneMaterial(THREE, { map: context.textures.rock, mossMap: context.textures.moss, mossAmount: 0.15, mossStart: 0.8, scale: 0.9, strata: 0, wetBand: 1, colour: "#d8d4cc", roughness: 0.8, isLow: quality === "low" }, context.wetness);
  const pebbleMesh = placeMany(THREE, group, pebble, pebbleStone.material, pebbles);
  pebbleMesh.receiveShadow = true;
}

// Mist planes: soft drifting haze over the water (tint, height, opacity,
// near and far z). Returns the list the update loop drifts.
export function addMist(THREE, context, layers) {
  const { group, kit } = context;
  const texture = kit.mist(context.settings.seed);
  const list = [];
  for (const layer of layers) {
    const material = new THREE.MeshBasicMaterial({ map: texture.clone(), color: layer.colour, transparent: true, opacity: layer.opacity, depthWrite: false, fog: false, vertexColors: true });
    material.map.repeat.set(3, 3);
    const depth = layer.nearZ - layer.farZ;
    const plane = new THREE.Mesh(fadedMistGeometry(THREE, layer.width, depth), material);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(0, layer.height, (layer.nearZ + layer.farZ) / 2);
    plane.renderOrder = 2;
    group.add(plane);
    list.push({ plane, speed: layer.speed, opacity: layer.opacity });
  }
  return list;
}

// A flat plane for a mist layer whose edges fade out (alpha in the vertex
// colours, 0 round the rim and 1 inside), so the haze never ends in a hard
// line across the water.
function fadedMistGeometry(THREE, width, depth) {
  const geometry = new THREE.PlaneGeometry(width, depth, 4, 4);
  const positions = geometry.attributes.position;
  const colours = new Float32Array(positions.count * 4);
  for (let index = 0; index < positions.count; index += 1) {
    const across = Math.abs(positions.getX(index)) / (width / 2);
    const along = Math.abs(positions.getY(index)) / (depth / 2);
    let alpha = 1;
    if (across > 0.99 || along > 0.99) {
      alpha = 0;
    }
    colours[index * 4] = 1;
    colours[index * 4 + 1] = 1;
    colours[index * 4 + 2] = 1;
    colours[index * 4 + 3] = alpha;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 4));
  return geometry;
}

// Distant ridges: three wide strips with tree-serrated tops, each paler
// with distance (the haze is capped so they stay as silhouettes).
export function addRidges(THREE, context, colourHex, rows) {
  const { group, settings, hazeUniforms } = context;
  for (let row = 0; row < rows.length; row += 1) {
    const ridge = rows[row];
    const columns = 160;
    const positions = [];
    const indices = [];
    for (let column = 0; column <= columns; column += 1) {
      const pointX = -ridge.width / 2 + (column / columns) * ridge.width;
      const broad = fractalNoise(pointX * 0.012 + row * 10, row * 3.1, settings.seed + 50 + row, 4);
      const trees = ridge.treeLine * Math.abs(Math.sin(pointX * 1.7)) * fractalNoise(pointX * 0.3, row, settings.seed + 60, 2);
      const top = ridge.baseHeight + broad * ridge.amplitude + trees;
      positions.push(pointX, -2, 0, pointX, top, 0);
      if (column < columns) {
        const first = column * 2;
        indices.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const material = new THREE.MeshLambertMaterial({ color: colourHex, emissive: colourHex, emissiveIntensity: 0.25 });
    const haze = { value: ridge.haze };
    hazeUniforms.push({ uniform: haze, base: ridge.haze });
    capFog(material, haze);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(ridge.x, ridge.y, ridge.z);
    mesh.renderOrder = -5;
    group.add(mesh);
  }
}

// A landmark material: standard, with the haze cap (`haze` 0 to 1).
export function landmarkMaterial(THREE, context, options, haze) {
  const material = new THREE.MeshStandardMaterial(options);
  const uniform = { value: haze };
  context.hazeUniforms.push({ uniform, base: haze });
  return capFog(material, uniform);
}

// Box uvs scaled to world metres / `metresPerTile`, so a facade texture
// tiles at a fixed size on any box.
export function boxWithTiling(THREE, width, height, depth, metresPerTileX, metresPerTileY) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const uv = geometry.getAttribute("uv");
  const normal = geometry.getAttribute("normal");
  for (let index = 0; index < uv.count; index += 1) {
    let across = width;
    if (Math.abs(normal.getX(index)) > 0.5) {
      across = depth;
    }
    let tall = height;
    if (Math.abs(normal.getY(index)) > 0.5) {
      tall = depth;
    }
    uv.setXY(index, (uv.getX(index) * across) / metresPerTileX, (uv.getY(index) * tall) / metresPerTileY);
  }
  return geometry;
}

// A box with rounded edges (a bevelled extrusion of a rounded rectangle),
// `width` x `height` x `depth`, centred on the origin.
export function roundedBox(THREE, width, height, depth, radius) {
  const shape = new THREE.Shape();
  const halfWidth = width / 2 - radius;
  const halfDepth = depth / 2 - radius;
  shape.moveTo(-halfWidth, -halfDepth - radius);
  shape.lineTo(halfWidth, -halfDepth - radius);
  shape.quadraticCurveTo(halfWidth + radius, -halfDepth - radius, halfWidth + radius, -halfDepth);
  shape.lineTo(halfWidth + radius, halfDepth);
  shape.quadraticCurveTo(halfWidth + radius, halfDepth + radius, halfWidth, halfDepth + radius);
  shape.lineTo(-halfWidth, halfDepth + radius);
  shape.quadraticCurveTo(-halfWidth - radius, halfDepth + radius, -halfWidth - radius, halfDepth);
  shape.lineTo(-halfWidth - radius, -halfDepth);
  shape.quadraticCurveTo(-halfWidth - radius, -halfDepth - radius, -halfWidth, -halfDepth - radius);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height - 0.3, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.15, bevelSegments: 2, curveSegments: 3 });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, -(height - 0.3) / 2, 0);
  geometry.deleteAttribute("uv");
  return geometry;
}

// Grass tufts on the bank in front of the camera and along the shores.
// Close to the camera they are dense (they frame the bottom of the view);
// short ones only on the strip where the landed fish lies.
export function addGrass(THREE, context) {
  const { group, settings, random, quality, terrain, sway } = context;
  const geometry = makeTuftGeometry(THREE, random, { bladeCount: 9, height: 1, width: 0.026, spread: 0.07, lean: 0.55, baseColour: settings.tuftBase, tipColour: settings.tuftTip });
  const material = makeGrassMaterial(THREE, sway, 0.12, "grass");
  const items = [];
  const nearCount = countFor(quality, 1500, 900, 450);
  const nearSpots = pickSpots(random, nearCount, { minimumX: -14, maximumX: 14, nearZ: -0.7, farZ: -4.5 }, function onBank(pointX, pointZ) {
    // Not on the beach, where the waves run up, nor through a deck.
    return terrain.heightAt(pointX, pointZ) > WATER_LEVEL + 0.13 && !isUnderRaft(settings, pointX, pointZ);
  });
  for (const spot of nearSpots) {
    let size = 0.28 + random() * 0.3;
    if (isInFishStrip(spot.x, spot.z)) {
      size = 0.1 + random() * 0.08;
    } else if (Math.abs(spot.x) < 3.2) {
      // Low enough to see the waves come in over it.
      size = 0.14 + random() * 0.12;
    }
    items.push({ x: spot.x, y: terrain.heightAt(spot.x, spot.z) - 0.01, z: spot.z, sx: size * (0.8 + random() * 0.5), sy: size, sz: size * (0.8 + random() * 0.5), rotation: random() * 6.3, colour: shadeColour(THREE, 0.75 + random() * 0.35) });
  }
  const farCount = countFor(quality, 1000, 280, 160);
  const farSpots = pickSpots(random, farCount, { minimumX: -48, maximumX: 48, nearZ: -2, farZ: -62 }, function nearShore(pointX, pointZ) {
    const distance = terrain.shoreDistance(pointX, pointZ);
    if (distance < 0.7 || distance > 14 || isUnderRaft(settings, pointX, pointZ)) {
      return false;
    }
    // The bank straight ahead has its own low tufts.
    if (Math.abs(pointX) < 3.2 && pointZ > -5) {
      return false;
    }
    return random() < 1.2 - distance / 12;
  });
  for (const spot of farSpots) {
    const size = 0.4 + random() * 0.45;
    items.push({ x: spot.x, y: terrain.heightAt(spot.x, spot.z) - 0.02, z: spot.z, sx: size, sy: size * (0.8 + random() * 0.5), sz: size, rotation: random() * 6.3, colour: shadeColour(THREE, 0.7 + random() * 0.4) });
  }
  const mesh = placeMany(THREE, group, geometry, material, items);
  mesh.receiveShadow = true;
  return mesh;
}
