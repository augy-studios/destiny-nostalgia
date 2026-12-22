// Fishing: plants for the realistic ponds (grass, reeds, trees, shrubs,
// hanging moss) and the instancing helpers that place them.
//
// Everything here is built once per pond and drawn instanced: one draw call
// per kind of plant. Grass, reeds and leaves sway in the wind with the
// vertex sway from uwuStack's foliage (stack-game main-site/js/scene.js,
// foliageMat.onBeforeCompile; Water, splashes and water sounds adapted from
// uwuStack by Augy Studios): more at the tips, each plant a little out of
// step, stronger in gusts and rain, and still when motion is reduced.
// Trees are made of cut-out cards (needle branches, leaf clumps) on smooth
// trunks, so their outlines read as foliage rather than cones.

/* ------------------------------------------------------------------ */
/* Geometry helpers                                                     */
/* ------------------------------------------------------------------ */

// Joins geometries into one, keeping position, normal, colour and uv (a
// geometry without colour is white; without uv, 0). Indexed or not.
export function joinGeometries(THREE, geometries) {
  let vertexCount = 0;
  let indexCount = 0;
  for (const geometry of geometries) {
    const count = geometry.getAttribute("position").count;
    vertexCount = vertexCount + count;
    if (geometry.index === null) {
      indexCount = indexCount + count;
    } else {
      indexCount = indexCount + geometry.index.count;
    }
  }
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const colours = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices = new Uint32Array(indexCount);
  let vertexOffset = 0;
  let indexOffset = 0;
  for (const geometry of geometries) {
    const position = geometry.getAttribute("position");
    if (geometry.getAttribute("normal") === undefined) {
      geometry.computeVertexNormals();
    }
    positions.set(position.array, vertexOffset * 3);
    normals.set(geometry.getAttribute("normal").array, vertexOffset * 3);
    const colour = geometry.getAttribute("color");
    if (colour !== undefined) {
      colours.set(colour.array, vertexOffset * 3);
    } else {
      colours.fill(1, vertexOffset * 3, (vertexOffset + position.count) * 3);
    }
    const uv = geometry.getAttribute("uv");
    if (uv !== undefined) {
      uvs.set(uv.array, vertexOffset * 2);
    }
    if (geometry.index === null) {
      for (let index = 0; index < position.count; index += 1) {
        indices[indexOffset + index] = vertexOffset + index;
      }
      indexOffset = indexOffset + position.count;
    } else {
      for (let index = 0; index < geometry.index.count; index += 1) {
        indices[indexOffset + index] = geometry.index.array[index] + vertexOffset;
      }
      indexOffset = indexOffset + geometry.index.count;
    }
    vertexOffset = vertexOffset + position.count;
    geometry.dispose();
  }
  const joined = new THREE.BufferGeometry();
  joined.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  joined.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  joined.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  joined.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  joined.setIndex(new THREE.BufferAttribute(indices, 1));
  joined.computeBoundingSphere();
  return joined;
}

// Paints a geometry's vertex colours from `bottomHex` at `bottomY` to
// `topHex` at `topY` (by each vertex's height).
export function shadeByHeight(THREE, geometry, bottomHex, topHex, bottomY, topY) {
  const position = geometry.getAttribute("position");
  const bottom = new THREE.Color(bottomHex);
  const top = new THREE.Color(topHex);
  const mixed = new THREE.Color();
  const colours = new Float32Array(position.count * 3);
  for (let index = 0; index < position.count; index += 1) {
    let blend = (position.getY(index) - bottomY) / (topY - bottomY);
    if (blend < 0) {
      blend = 0;
    }
    if (blend > 1) {
      blend = 1;
    }
    mixed.copy(bottom).lerp(top, blend);
    colours[index * 3] = mixed.r;
    colours[index * 3 + 1] = mixed.g;
    colours[index * 3 + 2] = mixed.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  return geometry;
}

// A flat quad from four corners (counter-clockwise), with uvs and one
// shared normal, as a small indexed geometry.
function quadGeometry(THREE, corners, uvCorners, normal) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(12);
  const normals = new Float32Array(12);
  const uvs = new Float32Array(8);
  for (let corner = 0; corner < 4; corner += 1) {
    positions[corner * 3] = corners[corner].x;
    positions[corner * 3 + 1] = corners[corner].y;
    positions[corner * 3 + 2] = corners[corner].z;
    normals[corner * 3] = normal.x;
    normals[corner * 3 + 1] = normal.y;
    normals[corner * 3 + 2] = normal.z;
    uvs[corner * 2] = uvCorners[corner][0];
    uvs[corner * 2 + 1] = uvCorners[corner][1];
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return geometry;
}

/* ------------------------------------------------------------------ */
/* Sway                                                                 */
/* ------------------------------------------------------------------ */

// Makes the shared sway uniforms for a pond: time (seconds, 0 when motion
// is reduced), gust (0 to 1) and rain (0 to 1).
export function makeSwayUniforms() {
  return { swayTime: { value: 0 }, swayGust: { value: 0 }, swayRain: { value: 0 } };
}

// Adds wind sway to a material: each vertex moves sideways by
// sin(time + where the plant stands) times its height above the plant's
// root times `amount` metres per metre (more in gusts and rain).
export function addSway(material, swayUniforms, amount, cacheName) {
  material.onBeforeCompile = function addWind(shader) {
    shader.uniforms.swayTime = swayUniforms.swayTime;
    shader.uniforms.swayGust = swayUniforms.swayGust;
    shader.uniforms.swayRain = swayUniforms.swayRain;
    shader.vertexShader = "uniform float swayTime;\nuniform float swayGust;\nuniform float swayRain;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>",
      [
        "#include <begin_vertex>",
        "#ifdef USE_INSTANCING",
        "  vec2 plantRoot = instanceMatrix[3].xz;",
        "#else",
        "  vec2 plantRoot = vec2(0.0);",
        "#endif",
        "float swayStrength = " + amount.toFixed(4) + " * (1.0 + 2.5 * swayGust + 0.6 * swayRain);",
        "float sway = sin(swayTime * 1.7 + plantRoot.x * 3.1 + plantRoot.y * 2.3) * swayStrength * max(position.y, 0.0);",
        "sway += sin(swayTime * 4.3 + plantRoot.x * 7.0) * swayStrength * 0.25 * swayGust * max(position.y, 0.0);",
        "transformed.x += sway;",
        "transformed.z += sway * 0.6;",
      ].join("\n"),
    );
  };
  material.customProgramCacheKey = function cacheKey() {
    return "fishing-sway-" + cacheName;
  };
  return material;
}

/* ------------------------------------------------------------------ */
/* Instancing                                                           */
/* ------------------------------------------------------------------ */

// Places many copies of one geometry. Each item is { x, y, z, scale (a
// number, or sx/sy/sz), rotation (about y), tiltX, tiltZ, colour (a
// THREE.Color or hex text, optional) }. Returns the InstancedMesh.
export function placeMany(THREE, parent, geometry, material, items) {
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(items.length, 1));
  mesh.count = items.length;
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const colour = new THREE.Color();
  let hasColours = false;
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    position.set(item.x, item.y, item.z);
    if (item.sx !== undefined) {
      scale.set(item.sx, item.sy, item.sz);
    } else {
      scale.set(item.scale, item.scale, item.scale);
    }
    let tiltX = 0;
    let tiltZ = 0;
    if (item.tiltX !== undefined) {
      tiltX = item.tiltX;
    }
    if (item.tiltZ !== undefined) {
      tiltZ = item.tiltZ;
    }
    euler.set(tiltX, item.rotation, tiltZ);
    quaternion.setFromEuler(euler);
    matrix.compose(position, quaternion, scale);
    mesh.setMatrixAt(index, matrix);
    if (item.colour !== undefined) {
      colour.set(item.colour);
      mesh.setColorAt(index, colour);
      hasColours = true;
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (hasColours) {
    mesh.instanceColor.needsUpdate = true;
  }
  mesh.computeBoundingSphere();
  parent.add(mesh);
  return mesh;
}

/* ------------------------------------------------------------------ */
/* Grass and reeds                                                      */
/* ------------------------------------------------------------------ */

// One bent blade from its root at (rootX, rootZ): a narrow strip in two
// pieces, leaning out by `lean` (radians) toward `heading`, coloured from
// `baseHex` at the root to `tipHex` at the tip. Its normals lean up, so
// grass is lit like the ground it grows from.
function bladeGeometry(THREE, rootX, rootZ, height, width, heading, lean, baseHex, tipHex) {
  const directionX = Math.cos(heading);
  const directionZ = Math.sin(heading);
  const sideX = -directionZ * width * 0.5;
  const sideZ = directionX * width * 0.5;
  const middleOut = Math.sin(lean) * height * 0.35;
  const tipOut = Math.sin(lean) * height * 1.05;
  const middleY = height * 0.55;
  const tipY = height * Math.cos(lean * 0.8);
  const positions = new Float32Array([
    rootX - sideX, 0, rootZ - sideZ,
    rootX + sideX, 0, rootZ + sideZ,
    rootX + directionX * middleOut - sideX * 0.7, middleY, rootZ + directionZ * middleOut - sideZ * 0.7,
    rootX + directionX * middleOut + sideX * 0.7, middleY, rootZ + directionZ * middleOut + sideZ * 0.7,
    rootX + directionX * tipOut, tipY, rootZ + directionZ * tipOut,
  ]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const normals = new Float32Array(15);
  for (let corner = 0; corner < 5; corner += 1) {
    normals[corner * 3] = directionX * 0.35;
    normals[corner * 3 + 1] = 0.94;
    normals[corner * 3 + 2] = directionZ * 0.35;
  }
  geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geometry.setIndex([0, 1, 3, 0, 3, 2, 2, 3, 4]);
  return shadeByHeight(THREE, geometry, baseHex, tipHex, 0, height);
}

// A tuft of grass, about 1 m tall at scale 1 before the per-pond scale:
// `bladeCount` blades leaning out from one root, dark at the base.
export function makeTuftGeometry(THREE, random, options) {
  const parts = [];
  for (let blade = 0; blade < options.bladeCount; blade += 1) {
    const heading = (blade / options.bladeCount) * Math.PI * 2 + random() * 0.8;
    const height = options.height * (0.6 + random() * 0.4);
    const reach = random() * options.spread;
    parts.push(bladeGeometry(THREE, Math.cos(heading) * reach, Math.sin(heading) * reach, height, options.width, heading, 0.15 + random() * options.lean, options.baseColour, options.tipColour));
  }
  return joinGeometries(THREE, parts);
}

// A clump of reeds: tall, nearly upright blades, plus (if `hasHeads`) a few
// brown cattail heads on stalks.
export function makeReedGeometry(THREE, random, options) {
  const parts = [];
  for (let blade = 0; blade < options.bladeCount; blade += 1) {
    const heading = random() * Math.PI * 2;
    const height = options.height * (0.55 + random() * 0.45);
    const reach = random() * 0.12;
    parts.push(bladeGeometry(THREE, Math.cos(heading) * reach, Math.sin(heading) * reach, height, options.width, heading, 0.04 + random() * 0.28, options.baseColour, options.tipColour));
  }
  if (options.hasHeads) {
    for (let head = 0; head < 2; head += 1) {
      const pointX = (random() - 0.5) * 0.16;
      const pointZ = (random() - 0.5) * 0.16;
      const stalkHeight = options.height * (0.9 + random() * 0.2);
      const stalk = new THREE.CylinderGeometry(0.006, 0.009, stalkHeight, 4, 1);
      stalk.translate(pointX, stalkHeight / 2, pointZ);
      shadeByHeight(THREE, stalk, options.baseColour, options.tipColour, 0, stalkHeight);
      stalk.deleteAttribute("uv");
      parts.push(stalk);
      const cap = new THREE.CylinderGeometry(0.022, 0.022, 0.16, 6, 1);
      cap.translate(pointX, stalkHeight - 0.12, pointZ);
      shadeByHeight(THREE, cap, options.headColour, options.headColour, 0, 1);
      cap.deleteAttribute("uv");
      parts.push(cap);
    }
  }
  return joinGeometries(THREE, parts);
}

// The material for grass and reeds (vertex colours, both sides, sway).
export function makeGrassMaterial(THREE, swayUniforms, amount, cacheName) {
  const material = new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true, side: THREE.DoubleSide });
  return addSway(material, swayUniforms, amount, cacheName);
}

/* ------------------------------------------------------------------ */
/* Trees                                                                */
/* ------------------------------------------------------------------ */

// A tapered tube along a curve: TubeGeometry with each ring pulled in
// toward the curve so the radius runs from `startRadius` to `endRadius`.
export function taperedTube(THREE, curve, segments, radialSegments, startRadius, endRadius) {
  const geometry = new THREE.TubeGeometry(curve, segments, 1, radialSegments, false);
  const position = geometry.getAttribute("position");
  const centre = new THREE.Vector3();
  for (let ring = 0; ring <= segments; ring += 1) {
    curve.getPointAt(ring / segments, centre);
    const radius = startRadius + (endRadius - startRadius) * (ring / segments);
    for (let around = 0; around <= radialSegments; around += 1) {
      const index = ring * (radialSegments + 1) + around;
      position.setXYZ(
        index,
        centre.x + (position.getX(index) - centre.x) * radius,
        centre.y + (position.getY(index) - centre.y) * radius,
        centre.z + (position.getZ(index) - centre.z) * radius,
      );
    }
  }
  geometry.deleteAttribute("uv");
  return geometry;
}

// A spruce made of drooping needle cards round a trunk, 10 m tall at
// scale 1. Returns { crown, trunk } geometries (the crown uses the needle
// card texture; the trunk is plain bark colour). Lower whorls are wider
// and darker, the tips lighter.
export function makeCardSpruce(THREE, random, options) {
  const cards = [];
  const whorls = options.whorls;
  const height = 10;
  const crownBase = 1.6;
  const outward = new THREE.Vector3();
  for (let whorl = 0; whorl < whorls; whorl += 1) {
    const along = whorl / (whorls - 1);
    const whorlY = crownBase + Math.pow(along, 0.92) * (height - crownBase - 0.4);
    const whorlReach = 2.3 * Math.pow(1 - along, 0.9) + 0.3;
    const branches = Math.max(3, Math.round(options.branchesPerWhorl * (1 - along * 0.4)));
    const shade = 0.6 + along * 0.55;
    for (let branch = 0; branch < branches; branch += 1) {
      const heading = (branch / branches) * Math.PI * 2 + whorl * 0.83 + random() * 0.4;
      const directionX = Math.cos(heading);
      const directionZ = Math.sin(heading);
      const droop = 0.3 + random() * 0.2 + (1 - along) * 0.15;
      // Ragged: some boughs are short, some reach out past the rest.
      const reach = whorlReach * (0.62 + random() * 0.55);
      const cardHeight = reach * 0.62 + 0.16;
      const startY = whorlY + (random() - 0.5) * 0.45;
      // Three pieces along the branch, bending down more toward the tip.
      const pieces = 3;
      const points = [];
      for (let piece = 0; piece <= pieces; piece += 1) {
        const step = piece / pieces;
        const bend = droop * (0.4 + step * 0.9);
        points.push({ out: reach * step, y: startY - Math.sin(bend) * reach * step * 0.9 });
      }
      for (let piece = 0; piece < pieces; piece += 1) {
        const from = points[piece];
        const to = points[piece + 1];
        const corners = [
          new THREE.Vector3(directionX * from.out, from.y - cardHeight * 0.5, directionZ * from.out),
          new THREE.Vector3(directionX * to.out, to.y - cardHeight * 0.5, directionZ * to.out),
          new THREE.Vector3(directionX * to.out, to.y + cardHeight * 0.5, directionZ * to.out),
          new THREE.Vector3(directionX * from.out, from.y + cardHeight * 0.5, directionZ * from.out),
        ];
        // Turn the card about the branch so it is seen from more angles.
        const roll = (random() - 0.5) * 0.9;
        for (const corner of corners) {
          const lift = corner.y - (from.y + (to.y - from.y) * 0.5);
          corner.x = corner.x - directionZ * lift * Math.sin(roll);
          corner.z = corner.z + directionX * lift * Math.sin(roll);
        }
        outward.set(directionX, 0.75, directionZ).normalize();
        const quad = quadGeometry(THREE, corners, [[piece / pieces, 0], [(piece + 1) / pieces, 0], [(piece + 1) / pieces, 1], [piece / pieces, 1]], outward);
        const colours = new Float32Array(12);
        for (let corner = 0; corner < 4; corner += 1) {
          let pieceEnd = piece;
          if (corner === 1 || corner === 2) {
            pieceEnd = piece + 1;
          }
          const tip = pieceEnd / pieces;
          const value = shade * (0.75 + tip * 0.35);
          colours[corner * 3] = value;
          colours[corner * 3 + 1] = value;
          colours[corner * 3 + 2] = value;
        }
        quad.setAttribute("color", new THREE.BufferAttribute(colours, 3));
        cards.push(quad);
      }
    }
  }
  // A small top spike.
  const top = new THREE.ConeGeometry(0.09, 1.2, 5, 1);
  top.translate(0, height - 0.4, 0);
  top.deleteAttribute("uv");
  shadeByHeight(THREE, top, "#8a9a7a", "#a8b898", height - 1, height);
  const crown = joinGeometries(THREE, cards);
  const trunk = new THREE.CylinderGeometry(0.03, 0.17, height, 6, 1);
  trunk.translate(0, height / 2, 0);
  trunk.deleteAttribute("uv");
  shadeByHeight(THREE, trunk, options.barkColour, options.barkColour, 0, 1);
  return { crown, trunk: joinGeometries(THREE, [trunk, top]) };
}

// A broadleaf tree, `height` metres tall at scale 1: a curving tapered
// trunk with a few branches, and canopy clumps of leaf cards at the
// branch ends. Returns { crown, trunk, hangPoints } (hangPoints are spots
// under branches where moss strands can hang).
export function makeBroadleafTree(THREE, random, options) {
  const trunkParts = [];
  const cards = [];
  const hangPoints = [];
  const height = options.height;
  const lean = (random() - 0.5) * 0.25;
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(lean * height * 0.3, height * 0.35, 0.2),
    new THREE.Vector3(lean * height * 0.6, height * 0.65, -0.2),
    new THREE.Vector3(lean * height * 0.7, height * 0.85, 0),
  ]);
  trunkParts.push(taperedTube(THREE, trunkCurve, 10, 7, options.trunkRadius, options.trunkRadius * 0.35));
  const clumpCentres = [];
  for (let branch = 0; branch < options.branches; branch += 1) {
    const start = trunkCurve.getPointAt(0.45 + random() * 0.4);
    const heading = (branch / options.branches) * Math.PI * 2 + random() * 0.8;
    const reach = options.spread * (0.6 + random() * 0.5);
    const end = new THREE.Vector3(start.x + Math.cos(heading) * reach, start.y + reach * options.rise, start.z + Math.sin(heading) * reach);
    const middle = new THREE.Vector3((start.x + end.x) / 2, Math.max(start.y, end.y) + reach * 0.15, (start.z + end.z) / 2);
    const branchCurve = new THREE.CatmullRomCurve3([start, middle, end]);
    trunkParts.push(taperedTube(THREE, branchCurve, 6, 5, options.trunkRadius * 0.4, options.trunkRadius * 0.12));
    clumpCentres.push(end);
    hangPoints.push(middle.clone());
  }
  clumpCentres.push(trunkCurve.getPointAt(1));
  const normal = new THREE.Vector3();
  for (const centre of clumpCentres) {
    for (let card = 0; card < options.cardsPerClump; card += 1) {
      const size = options.cardSize * (0.7 + random() * 0.6);
      const offset = new THREE.Vector3((random() - 0.5) * options.clumpWidth, (random() - 0.3) * options.clumpHeight, (random() - 0.5) * options.clumpWidth);
      const middlePoint = centre.clone().add(offset);
      const heading = random() * Math.PI * 2;
      const tilt = (random() - 0.5) * options.cardTilt;
      const acrossX = Math.cos(heading) * size * 0.5;
      const acrossZ = Math.sin(heading) * size * 0.5;
      const upY = Math.cos(tilt) * size * 0.5;
      const upOut = Math.sin(tilt) * size * 0.5;
      const corners = [
        new THREE.Vector3(middlePoint.x - acrossX - acrossZ * upOut, middlePoint.y - upY, middlePoint.z - acrossZ + acrossX * upOut),
        new THREE.Vector3(middlePoint.x + acrossX - acrossZ * upOut, middlePoint.y - upY, middlePoint.z + acrossZ + acrossX * upOut),
        new THREE.Vector3(middlePoint.x + acrossX + acrossZ * upOut, middlePoint.y + upY, middlePoint.z + acrossZ - acrossX * upOut),
        new THREE.Vector3(middlePoint.x - acrossX + acrossZ * upOut, middlePoint.y + upY, middlePoint.z - acrossZ - acrossX * upOut),
      ];
      normal.copy(offset).setY(offset.y + options.clumpHeight * 0.8).normalize();
      const quad = quadGeometry(THREE, corners, [[0, 0], [1, 0], [1, 1], [0, 1]], normal);
      const shade = 0.7 + 0.45 * ((offset.y / options.clumpHeight) + 0.3);
      const colours = new Float32Array(12).fill(Math.min(1.15, Math.max(0.5, shade)));
      quad.setAttribute("color", new THREE.BufferAttribute(colours, 3));
      cards.push(quad);
    }
  }
  const trunk = joinGeometries(THREE, trunkParts);
  shadeByHeight(THREE, trunk, options.barkColour, options.barkTopColour, 0, height);
  return { crown: joinGeometries(THREE, cards), trunk, hangPoints };
}

// A flat-topped "umbrella" tree (the Throne World's): a thin, twisting
// trunk and a wide, flat disc of leaf cards laid nearly level on top.
export function makeUmbrellaTree(THREE, random, options) {
  const height = options.height;
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3((random() - 0.5) * 0.8, height * 0.4, (random() - 0.5) * 0.8),
    new THREE.Vector3((random() - 0.5) * 1.2, height * 0.75, (random() - 0.5) * 1.2),
    new THREE.Vector3((random() - 0.5) * 0.6, height, (random() - 0.5) * 0.6),
  ]);
  const top = trunkCurve.getPointAt(1);
  const trunkParts = [taperedTube(THREE, trunkCurve, 10, 6, options.trunkRadius, options.trunkRadius * 0.4)];
  const cards = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let layer = 0; layer < 2; layer += 1) {
    for (let card = 0; card < options.cardsPerLayer; card += 1) {
      const angle = random() * Math.PI * 2;
      const distance = Math.sqrt(random()) * options.radius * (1 - layer * 0.35);
      const size = options.cardSize * (0.7 + random() * 0.5);
      const centreX = top.x + Math.cos(angle) * distance;
      const centreZ = top.z + Math.sin(angle) * distance;
      const centreY = top.y + layer * 0.35 + (random() - 0.5) * 0.25 - (distance / options.radius) * 0.3;
      const turn = random() * Math.PI;
      const acrossX = Math.cos(turn) * size * 0.5;
      const acrossZ = Math.sin(turn) * size * 0.5;
      const corners = [
        new THREE.Vector3(centreX - acrossX + acrossZ, centreY, centreZ - acrossZ - acrossX),
        new THREE.Vector3(centreX + acrossX + acrossZ, centreY, centreZ + acrossZ - acrossX),
        new THREE.Vector3(centreX + acrossX - acrossZ, centreY + 0.1, centreZ + acrossZ + acrossX),
        new THREE.Vector3(centreX - acrossX - acrossZ, centreY + 0.1, centreZ - acrossZ + acrossX),
      ];
      const quad = quadGeometry(THREE, corners, [[0, 0], [1, 0], [1, 1], [0, 1]], up);
      quad.setAttribute("color", new THREE.BufferAttribute(new Float32Array(12).fill(0.75 + layer * 0.3), 3));
      cards.push(quad);
    }
  }
  const trunk = joinGeometries(THREE, trunkParts);
  shadeByHeight(THREE, trunk, options.barkColour, options.barkColour, 0, 1);
  return { crown: joinGeometries(THREE, cards), trunk };
}

// A bare, gnarled tree (no leaves): a twisting tapered trunk and crooked
// branches. Returns { trunk, hangPoints }.
export function makeGnarledTree(THREE, random, options) {
  const height = options.height;
  const points = [];
  for (let step = 0; step <= 5; step += 1) {
    points.push(new THREE.Vector3((random() - 0.5) * 1.3 * step * 0.4, (step / 5) * height, (random() - 0.5) * 1.1 * step * 0.4));
  }
  const trunkCurve = new THREE.CatmullRomCurve3(points);
  const parts = [taperedTube(THREE, trunkCurve, options.segments, options.radialSegments, options.trunkRadius, options.trunkRadius * 0.25)];
  const hangPoints = [];
  for (let branch = 0; branch < options.branches; branch += 1) {
    const start = trunkCurve.getPointAt(0.35 + random() * 0.6);
    const heading = random() * Math.PI * 2;
    const reach = 2 + random() * 3.5;
    const branchPoints = [
      start,
      new THREE.Vector3(start.x + Math.cos(heading) * reach * 0.4, start.y + reach * 0.3, start.z + Math.sin(heading) * reach * 0.4),
      new THREE.Vector3(start.x + Math.cos(heading + 0.6) * reach * 0.8, start.y + reach * 0.45, start.z + Math.sin(heading + 0.6) * reach * 0.8),
      new THREE.Vector3(start.x + Math.cos(heading - 0.2) * reach * 1.1, start.y + reach * 0.85, start.z + Math.sin(heading - 0.2) * reach * 1.1),
    ];
    parts.push(taperedTube(THREE, new THREE.CatmullRomCurve3(branchPoints), Math.max(4, Math.round(options.segments / 2)), Math.max(4, options.radialSegments - 2), options.trunkRadius * 0.38, options.trunkRadius * 0.08));
    hangPoints.push(branchPoints[2].clone());
  }
  if (options.hasRoots) {
    for (let root = 0; root < 5; root += 1) {
      const heading = (root / 5) * Math.PI * 2 + random() * 0.6;
      const reach = 0.9 + random() * 0.8;
      const rootCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.9, 0),
        new THREE.Vector3(Math.cos(heading) * reach * 0.5, 0.45, Math.sin(heading) * reach * 0.5),
        new THREE.Vector3(Math.cos(heading) * reach, -0.4, Math.sin(heading) * reach),
      ]);
      parts.push(taperedTube(THREE, rootCurve, 5, 5, options.trunkRadius * 0.45, options.trunkRadius * 0.12));
    }
  }
  const trunk = joinGeometries(THREE, parts);
  shadeByHeight(THREE, trunk, options.barkColour, options.barkColour, 0, 1);
  return { trunk, hangPoints };
}

// Hanging moss strands: one vertical card per point, `length` metres long,
// hanging down from each point (all joined into one geometry).
export function makeHangingCards(THREE, points, length, width, random) {
  const cards = [];
  const facing = new THREE.Vector3();
  for (const point of points) {
    const heading = random() * Math.PI;
    const size = length * (0.6 + random() * 0.6);
    const acrossX = Math.cos(heading) * width * 0.5;
    const acrossZ = Math.sin(heading) * width * 0.5;
    const corners = [
      new THREE.Vector3(point.x - acrossX, point.y - size, point.z - acrossZ),
      new THREE.Vector3(point.x + acrossX, point.y - size, point.z + acrossZ),
      new THREE.Vector3(point.x + acrossX, point.y, point.z + acrossZ),
      new THREE.Vector3(point.x - acrossX, point.y, point.z - acrossZ),
    ];
    facing.set(-Math.sin(heading), 0.4, Math.cos(heading)).normalize();
    cards.push(quadGeometry(THREE, corners, [[0, 0], [1, 0], [1, 1], [0, 1]], facing));
  }
  return joinGeometries(THREE, cards);
}

// Two crossed upright quads (a far tree or bush), `width` by `height`,
// standing on y 0.
export function makeCrossedQuads(THREE, width, height) {
  const parts = [];
  for (const turn of [0, Math.PI / 2]) {
    const acrossX = Math.cos(turn) * width * 0.5;
    const acrossZ = Math.sin(turn) * width * 0.5;
    const corners = [
      new THREE.Vector3(-acrossX, 0, -acrossZ),
      new THREE.Vector3(acrossX, 0, acrossZ),
      new THREE.Vector3(acrossX, height, acrossZ),
      new THREE.Vector3(-acrossX, height, -acrossZ),
    ];
    parts.push(quadGeometry(THREE, corners, [[0, 0], [1, 0], [1, 1], [0, 1]], new THREE.Vector3(0, 1, 0)));
  }
  return joinGeometries(THREE, parts);
}

// The material for leaf and needle cards: the card texture cut out by its
// alpha, both sides, vertex and instance shading, swaying a little.
export function makeCardMaterial(THREE, texture, swayUniforms, amount, cacheName) {
  const material = new THREE.MeshLambertMaterial({ map: texture, alphaTest: 0.45, side: THREE.DoubleSide, vertexColors: true });
  if (swayUniforms === null) {
    return material;
  }
  return addSway(material, swayUniforms, amount, cacheName);
}
