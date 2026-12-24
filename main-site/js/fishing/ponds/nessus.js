// Fishing: the Cistern on Nessus, modelled by eye on the game's own fishing
// pond there (its settings are in nessus-look.js).
//
// Across a lake of Vex milk stands one colossal pale tower that hangs over its
// own foot. Its near corner is torn open: Vex panels show inside, and a
// blue-white star burns there with milk pouring from it. A broken round column
// stands at the left, a big leaning slab at the right, and boulders with a wide
// flat-topped tree at the tower's foot. The player stands on the plank raft of
// fishing-set.js.
//
// In the rain Vex milk drips from the sky, and in a storm sparks jump between
// the star, the tower and the slab: the owner's own weather for this pond.

import { WATER_LEVEL, makeStoneMaterial } from "../scene-terrain.js";
import { addMist, capFog, countFor, landmarkMaterial } from "../scene-parts.js";
import { joinGeometries } from "../scene-plants.js";
import { addSparks } from "../scene-sparks.js";
import { seededRandom } from "../fish-models.js";
import { addFishingSet } from "./fishing-set.js";
import { addFarShore, setShoreWeather } from "./nessus-shore.js";
import { metalSheets, paintGreyPlanks, paintSheetMetal, paintedTexture as paintedRaftTexture, raftBoards, raftFittings } from "./throne-world-parts.js";

const FULL_TURN = Math.PI * 2;
// Metres one tile of the painted stone and of the painted panels covers.
const STONE_TILE = 26;
const PANEL_TILE = 11;
// The star in the tower's torn corner.
const STAR = { x: -14.2, y: 25.5, z: -66.5 };
// Where the player looks from, for the sparks (see arcBetween).
const PLAYER_EYE = [0, 1.7, 0.2];
// How wide the sparks are, as a share of how far away they are.
const STRIKE_WIDTH = 0.0022;
const CRACKLE_WIDTH = 0.0011;

/* ------------------------------------------------------------------ */
/* Painted textures                                                     */
/* ------------------------------------------------------------------ */

// A repeating canvas texture painted by `paint(brush, size)`.
function paintedTexture(THREE, size, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  paint(canvas.getContext("2d"), size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

// Pale, weathered stone: clean faces with clouded stains, short scratches in
// bunches and a few long cracks.
function paintStone(brush, size) {
  const random = seededRandom(2301);
  brush.fillStyle = "#d9e0da";
  brush.fillRect(0, 0, size, size);
  // Draws at a place and at its copies over the picture's edges, so it tiles.
  function everywhere(x, y, reach, draw) {
    for (const shiftX of [-size, 0, size]) {
      for (const shiftY of [-size, 0, size]) {
        if (x + shiftX > -reach && x + shiftX < size + reach && y + shiftY > -reach && y + shiftY < size + reach) {
          draw(x + shiftX, y + shiftY);
        }
      }
    }
  }
  for (let stain = 0; stain < 230; stain += 1) {
    const reach = size * (0.03 + random() * 0.13);
    const isDark = random() < 0.55;
    const strength = 0.06 + random() * 0.17;
    everywhere(random() * size, random() * size, reach, function wash(x, y) {
      const blend = brush.createRadialGradient(x, y, 0, x, y, reach);
      let ink = "244,248,243,";
      if (isDark) {
        ink = "104,122,110,";
      }
      blend.addColorStop(0, "rgba(" + ink + strength + ")");
      blend.addColorStop(1, "rgba(" + ink + "0)");
      brush.fillStyle = blend;
      brush.fillRect(x - reach, y - reach, reach * 2, reach * 2);
    });
  }
  for (let bunch = 0; bunch < 130; bunch += 1) {
    const middleX = random() * size;
    const middleY = random() * size;
    const lean = -0.6 + random() * 0.5;
    const lines = 8 + Math.floor(random() * 22);
    for (let line = 0; line < lines; line += 1) {
      const startX = middleX + (random() - 0.5) * size * 0.09;
      const startY = middleY + (random() - 0.5) * size * 0.14;
      const length = size * (0.008 + random() * 0.03);
      const ink = "rgba(70,86,76," + (0.14 + random() * 0.4) + ")";
      everywhere(startX, startY, length, function scratch(x, y) {
        brush.strokeStyle = ink;
        brush.lineWidth = size / 1024;
        brush.beginPath();
        brush.moveTo(x, y);
        brush.lineTo(x + Math.sin(lean) * length, y + Math.cos(lean) * length);
        brush.stroke();
      });
    }
  }
  // Long streaks where water has run down.
  for (let streak = 0; streak < 70; streak += 1) {
    const width = size * (0.002 + random() * 0.012);
    const length = size * (0.1 + random() * 0.35);
    const strength = 0.05 + random() * 0.16;
    everywhere(random() * size, random() * size, length, function run(x, y) {
      const blend = brush.createLinearGradient(0, y, 0, y + length);
      blend.addColorStop(0, "rgba(82,96,80," + strength + ")");
      blend.addColorStop(1, "rgba(82,96,80,0)");
      brush.fillStyle = blend;
      brush.fillRect(x, y, width, length);
    });
  }
  for (let crack = 0; crack < 9; crack += 1) {
    let x = random() * size;
    let y = random() * size;
    let heading = random() * FULL_TURN;
    brush.strokeStyle = "rgba(70,84,76,0.55)";
    brush.lineWidth = size / 700;
    for (let step = 0; step < 26; step += 1) {
      heading += (random() - 0.5) * 0.9;
      const nextX = x + Math.cos(heading) * size * 0.012;
      const nextY = y + Math.sin(heading) * size * 0.012;
      brush.beginPath();
      brush.moveTo(x, y);
      brush.lineTo(nextX, nextY);
      brush.stroke();
      x = nextX;
      y = nextY;
    }
  }
}

// The Vex panels inside the stone: one big grey-gold plate split again and
// again into smaller ones, with thin dark joints, fins and inlaid frames.
function paintPanels(brush, size) {
  const random = seededRandom(905);
  const plates = ["#b9bda3", "#c6c8ac", "#aab098", "#d2d3b6", "#9fa78f", "#bfc4a8"];
  brush.fillStyle = "#4a5549";
  brush.fillRect(0, 0, size, size);
  // Splits a plate in two until it is small enough, then draws it.
  function split(left, top, width, height, depth) {
    const isWide = width > height * (0.7 + random() * 0.8);
    if (depth > 0 && Math.max(width, height) > size * 0.05 && random() < 0.93) {
      const share = 0.25 + random() * 0.5;
      if (isWide) {
        split(left, top, width * share, height, depth - 1);
        split(left + width * share, top, width * (1 - share), height, depth - 1);
      } else {
        split(left, top, width, height * share, depth - 1);
        split(left, top + height * share, width, height * (1 - share), depth - 1);
      }
      return;
    }
    brush.fillStyle = plates[Math.floor(random() * plates.length)];
    brush.fillRect(left + 1, top + 1, width - 2, height - 2);
    brush.fillStyle = "rgba(236,240,210,0.45)";
    brush.fillRect(left + 1, top + 1, width - 2, 1.5);
    const kind = random();
    if (kind < 0.3) {
      // Upright fins.
      brush.fillStyle = "rgba(40,52,42,0.5)";
      for (let fin = left + 4; fin < left + width - 4; fin += 6) {
        brush.fillRect(fin, top + 4, 2, height - 8);
      }
    } else if (kind < 0.5) {
      brush.strokeStyle = "rgba(40,52,42,0.6)";
      brush.lineWidth = 1.5;
      brush.strokeRect(left + width * 0.2, top + height * 0.2, width * 0.6, height * 0.6);
    } else if (kind < 0.6) {
      brush.fillStyle = "rgba(28,38,32,0.75)";
      brush.fillRect(left + 3, top + 3, width - 6, height - 6);
    }
  }
  split(0, 0, size, size, 9);
}

// A soft round glow, white in the middle.
function paintGlow(brush, size) {
  const blend = brush.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  blend.addColorStop(0, "rgba(255,255,255,1)");
  blend.addColorStop(0.09, "rgba(240,250,255,0.95)");
  blend.addColorStop(0.2, "rgba(140,205,255,0.42)");
  blend.addColorStop(0.5, "rgba(90,170,255,0.1)");
  blend.addColorStop(1, "rgba(60,140,255,0)");
  brush.fillStyle = blend;
  brush.fillRect(0, 0, size, size);
}

// Threads of falling milk, running down the picture.
function paintStrands(brush, size) {
  const random = seededRandom(67);
  for (let strand = 0; strand < 80; strand += 1) {
    const across = random() * size;
    const width = 1 + random() * random() * 5;
    for (let piece = 0; piece < 9; piece += 1) {
      const start = random() * size;
      const length = size * (0.1 + random() * 0.35);
      const alpha = 0.06 + random() * 0.3;
      for (const shift of [0, -size]) {
        const blend = brush.createLinearGradient(0, start + shift, 0, start + shift + length);
        blend.addColorStop(0, "rgba(255,255,255,0)");
        blend.addColorStop(0.5, "rgba(255,255,255," + alpha + ")");
        blend.addColorStop(1, "rgba(255,255,255,0)");
        brush.fillStyle = blend;
        brush.fillRect(across, start + shift, width, length);
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Stone shapes                                                         */
/* ------------------------------------------------------------------ */

// A slab cut from an outline (x, y, and how ragged the edge that starts there
// is, in metres), `depth` thick with its front at `front`.
function tornSlab(THREE, random, slab) {
  const points = [];
  for (let index = 0; index < slab.outline.length; index += 1) {
    const from = slab.outline[index];
    const to = slab.outline[(index + 1) % slab.outline.length];
    points.push([from[0], from[1]]);
    const ragged = from[2];
    if (ragged > 0) {
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const steps = Math.max(2, Math.round(length / Math.max(0.7, ragged * 1.1)));
      for (let step = 1; step < steps; step += 1) {
        const share = step / steps;
        const push = (random() - 0.5) * 2 * ragged;
        const slide = (random() - 0.5) * 0.5 / steps;
        points.push([
          from[0] + (to[0] - from[0]) * (share + slide) - ((to[1] - from[1]) / length) * push,
          from[1] + (to[1] - from[1]) * (share + slide) + ((to[0] - from[0]) / length) * push,
        ]);
      }
    }
  }
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (const point of points.slice(1)) {
    shape.lineTo(point[0], point[1]);
  }
  shape.lineTo(points[0][0], points[0][1]);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: slab.depth, bevelEnabled: true, bevelThickness: slab.bevel, bevelSize: slab.bevel * 0.7, bevelSegments: 1, curveSegments: 1 });
  geometry.translate(0, WATER_LEVEL, slab.front - slab.depth);
  return geometry;
}

// Dirties a stone material, on top of its painted map: blotches and long run
// marks, a green curtain of moss hanging from the top edge, dark slimy feet at
// the milk. Each shape carries, in its uv, how far a point lies below the
// shape's top line and how mossy the shape is (markStone below).
function addGrime(material) {
  const earlier = material.onBeforeCompile;
  const earlierKey = material.customProgramCacheKey();
  material.onBeforeCompile = function dirty(shader, renderer) {
    earlier.call(material, shader, renderer);
    shader.vertexShader = "varying vec2 grimeMark;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  grimeMark = uv;");
    shader.fragmentShader = [
      "varying vec2 grimeMark;",
      "float grimeHash(vec2 cell) {",
      "  vec3 mixed = fract(vec3(cell.xyx) * 0.1031);",
      "  mixed += dot(mixed, mixed.yzx + 33.33);",
      "  return fract((mixed.x + mixed.y) * mixed.z);",
      "}",
      "float grimeNoise(vec2 point) {",
      "  vec2 cell = floor(point);",
      "  vec2 inside = fract(point);",
      "  inside = inside * inside * (3.0 - 2.0 * inside);",
      "  return mix(mix(grimeHash(cell), grimeHash(cell + vec2(1.0, 0.0)), inside.x), mix(grimeHash(cell + vec2(0.0, 1.0)), grimeHash(cell + vec2(1.0, 1.0)), inside.x), inside.y);",
      "}",
    ].join("\n") + "\n" + shader.fragmentShader.replace("diffuseColor.rgb *= stoneColour;", [
      "diffuseColor.rgb *= stoneColour;",
      "vec2 wall = vec2(stoneWorld.x + stoneWorld.z, stoneWorld.y);",
      "float blotch = grimeNoise(wall * 0.21) * 0.5 + grimeNoise(wall * 0.75 + 7.0) * 0.3 + grimeNoise(wall * 2.6 + 3.0) * 0.2;",
      "float runs = grimeNoise(vec2(wall.x * 1.9, wall.y * 0.13)) * 0.6 + grimeNoise(vec2(wall.x * 6.5, wall.y * 0.3) + 11.0) * 0.4;",
      "float speckle = grimeNoise(wall * 3.2 + 19.0) * 0.6 + grimeNoise(wall * 9.0 + 5.0) * 0.4;",
      "float dirt = smoothstep(0.4, 0.72, blotch * 0.55 + runs * 0.45);",
      "diffuseColor.rgb *= mix(vec3(1.0), vec3(0.47, 0.56, 0.48), dirt * 0.85);",
      "diffuseColor.rgb *= mix(vec3(1.0), vec3(0.42, 0.46, 0.38), smoothstep(0.6, 0.95, speckle) * smoothstep(0.45, 0.65, blotch) * 0.45);",
      "float below = grimeMark.x + (runs - 0.5) * 7.0 + (speckle - 0.5) * 1.6;",
      "float curtain = (1.0 - smoothstep(0.2, 4.2, below)) * grimeMark.y;",
      "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.075, 0.095, 0.045) * (0.6 + speckle), curtain * 0.9);",
      "float foot = 1.0 - smoothstep(0.1, 1.9, stoneWorld.y - waterLevel + (blotch - 0.5) * 3.0 + (speckle - 0.5) * 0.8);",
      "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.15, 0.1) * (0.6 + 0.8 * speckle), foot * 0.72);",
    ].join("\n"));
  };
  material.customProgramCacheKey = function cacheKey() {
    return "cistern-grime-" + earlierKey;
  };
  material.vertexColors = true;
}

// Gives a shape its shade and, for addGrime, its moss: `top` is the top line,
// [height above the milk, rise per metre to the right].
function markStone(THREE, geometry, shade, top, moss) {
  const position = geometry.getAttribute("position");
  const colours = new Float32Array(position.count * 3);
  const marks = new Float32Array(position.count * 2);
  for (let index = 0; index < position.count; index += 1) {
    colours.set(shade, index * 3);
    marks[index * 2] = top[0] + top[1] * position.getX(index) - position.getY(index);
    marks[index * 2 + 1] = moss;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(marks, 2));
  return geometry;
}

/* ------------------------------------------------------------------ */
/* The far shore                                                        */
/* ------------------------------------------------------------------ */

// The tower and the block it rests on. Returns the canvas of the painted stone.
function addStonework(THREE, context, random) {
  const { group, quality, wetness, textures } = context;
  let size = 1024;
  if (quality === "low") {
    size = 512;
  }
  const map = paintedTexture(THREE, size, paintStone);
  const pale = makeStoneMaterial(THREE, { map, mossMap: textures.moss, mossAmount: 0.55, mossStart: 0.86, scale: 1 / STONE_TILE, strata: 0, wetBand: 0.5, colour: "#ffffff", roughness: 0.86, isLow: quality === "low" }, wetness);
  // Nothing else knows this picture, so it goes when the stone does.
  pale.material.addEventListener("dispose", function freeMap() {
    map.dispose();
  });
  const haze = { value: 0.62 };
  context.hazeUniforms.push({ uniform: haze, base: 0.62 });
  addGrime(pale.material);
  capFog(pale.material, haze);
  // Brighter than white paint: the stone here all but glows under the green sky.
  pale.material.color.setRGB(1.85, 1.62, 1.74);

  const shapes = [
    // The tower. Its near left corner is torn off along a long ragged edge.
    markStone(THREE, tornSlab(THREE, random, {
      outline: [[3.6, 12.3, 0], [23.4, 12.9, 0], [24.6, 30, 0.12], [18.5, 38, 0], [14, 52, 0], [-11.5, 52, 0.5], [-11.2, 33, 0.65], [-8.2, 25, 0.7], [-3.4, 17.6, 0.6]],
      depth: 30, front: -68, bevel: 0.4,
    }), [1, 1, 1], [60, 0], 0.4),
    // The narrower block it rests on, set back.
    markStone(THREE, tornSlab(THREE, random, { outline: [[-3, -3, 0], [21, -3, 0], [20.6, 13.4, 0], [-3.4, 13.4, 0.3]], depth: 22, front: -75, bevel: 0.3 }), [0.6, 0.66, 0.62], [13, 0], 0.9),
  ];
  const stonework = new THREE.Mesh(joinGeometries(THREE, shapes), pale.material);
  stonework.receiveShadow = true;
  group.add(stonework);
  return map.image;
}

// The Vex panels in the tower's torn corner and under its base. Returns the canvas of
// the painted panels.
function addInnards(THREE, context, random) {
  const { group, quality } = context;
  let size = 1024;
  if (quality === "low") {
    size = 512;
  }
  const map = paintedTexture(THREE, size, paintPanels);
  const material = landmarkMaterial(THREE, context, { map, roughness: 0.7, vertexColors: true }, 0.5);
  const boxes = [];
  // One box of panels: middle, size and shade.
  function panelBox(x, y, z, width, height, depth, shade) {
    const box = new THREE.BoxGeometry(width, height, depth);
    const uv = box.getAttribute("uv");
    const shiftX = Math.floor(random() * 32) / 32;
    const shiftY = Math.floor(random() * 32) / 32;
    for (let index = 0; index < uv.count; index += 1) {
      const side = Math.floor(index / 4);
      let across = width;
      let up = height;
      if (side < 2) {
        across = depth;
      } else if (side < 4) {
        up = depth;
      }
      uv.setXY(index, uv.getX(index) * across / PANEL_TILE + shiftX, uv.getY(index) * up / PANEL_TILE + shiftY);
    }
    box.setAttribute("color", new THREE.BufferAttribute(new Float32Array(uv.count * 3).fill(shade), 3));
    box.translate(x, y + WATER_LEVEL, z);
    boxes.push(box);
  }
  // The dark heart of the corner, then plates in layers that step out of it.
  panelBox(-8, 33, -80, 23, 36, 18, 0.34);
  panelBox(-18.6, 34, -73, 2.6, 34, 7, 0.75);
  panelBox(-3, 14.4, -74, 15, 2.6, 10, 0.8);
  // Broad stepped sheets first, each further in than the one below it.
  for (let sheet = 0; sheet < 9; sheet += 1) {
    const y = 15.2 + sheet * 2.5;
    const edge = -11 + Math.max(0, 33 - y) * 0.68;
    const left = -19.2 + Math.max(0, 5 - sheet) * 0.7;
    if (Math.abs(y - STAR.y) > 3) {
      panelBox((left + edge + 1) / 2, y, -72.2 - (sheet % 3) * 0.5, edge + 1 - left, 2.2, 5, 0.85 + (sheet % 2) * 0.2);
    }
  }
  const count = countFor(quality, 90, 60, 34);
  for (let index = 0; index < count; index += 1) {
    const y = 13.4 + random() * 24;
    // The torn edge's x at this height.
    const edge = -11 + Math.max(0, 33 - y) * 0.68;
    const x = -19 + random() * (edge + 18.5);
    const isNearStar = Math.hypot(x - STAR.x, y - STAR.y) < 3.2;
    // Lower left it is torn away altogether.
    if (isNearStar || y < 15.5 - (x + 20) * 0.2) {
      continue;
    }
    let width = 0.4 + random() * 0.9;
    let height = 1.4 + random() * 3.2;
    if (random() < 0.45) {
      width = 2 + random() * 3.4;
      height = 0.25 + random() * 0.5;
    }
    panelBox(x, y, -70.4 + random() * 1.6, width, height, 1.4 + random() * 2, 0.85 + random() * 0.6);
  }
  // Broken ends hanging under the base.
  for (let index = 0; index < countFor(quality, 26, 18, 10); index += 1) {
    panelBox(-10 + random() * 14, 12.8 - random() * 0.9, -70 - random() * 6, 0.8 + random() * 2.6, 0.4 + random() * 1.4, 1.5 + random() * 3, 0.5 + random() * 0.5);
  }
  const mesh = new THREE.Mesh(joinGeometries(THREE, boxes), material);
  group.add(mesh);
  return map.image;
}

// The star, its beams and the milk that pours from it, and the low falls in
// the gap at the right. Returns what the weather brightens and the clock moves.
function addStar(THREE, context) {
  const { group } = context;
  const glowMap = paintedTexture(THREE, 256, paintGlow);
  const glow = new THREE.MeshBasicMaterial({ map: glowMap, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(17, 17), glow);
  halo.position.set(STAR.x, STAR.y + WATER_LEVEL, STAR.z);
  halo.renderOrder = 4;
  group.add(halo);

  // A thin beam up from the star, and a fainter one down to the lake.
  const beam = new THREE.PlaneGeometry(1, 1, 2, 4);
  const colours = [];
  for (let row = 0; row <= 4; row += 1) {
    for (let column = 0; column <= 2; column += 1) {
      let light = 0;
      if (column === 1) {
        light = [1, 0.8, 0.55, 0.4, 0.16][row];
      }
      colours.push(0.45 * light, 0.75 * light, light);
    }
  }
  beam.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  const beamMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const upward = new THREE.Mesh(beam, beamMaterial);
  upward.scale.set(1.1, -24, 1);
  upward.position.set(STAR.x, STAR.y + 12, STAR.z);
  const downward = new THREE.Mesh(beam, beamMaterial);
  downward.scale.set(1.8, STAR.y, 1);
  downward.position.set(STAR.x, STAR.y / 2, STAR.z);
  upward.renderOrder = 4;
  downward.renderOrder = 4;
  group.add(upward, downward);

  const strands = paintedTexture(THREE, 512, paintStrands);
  const falls = [];
  // A sheet of strands that thins out downward: middle, top, size, how bright.
  function fall(x, top, z, width, height, across, strength, fade) {
    const sheet = new THREE.PlaneGeometry(width, height, 1, 6);
    const position = sheet.getAttribute("position");
    const uv = sheet.getAttribute("uv");
    const alphas = new Float32Array(position.count * 4);
    for (let index = 0; index < position.count; index += 1) {
      const down = 1 - uv.getY(index);
      alphas[index * 4] = 0.93;
      alphas[index * 4 + 1] = 1;
      alphas[index * 4 + 2] = 1;
      alphas[index * 4 + 3] = strength * (1 - down * fade);
      uv.setXY(index, uv.getX(index) * across, uv.getY(index) * height / 14);
    }
    sheet.setAttribute("color", new THREE.BufferAttribute(alphas, 4));
    sheet.translate(x, top - height / 2 + WATER_LEVEL, z);
    falls.push(sheet);
  }
  fall(STAR.x - 0.2, STAR.y + 1, STAR.z - 0.4, 6.6, 20, 0.55, 0.95, 1);
  fall(STAR.x + 0.6, STAR.y - 2, STAR.z - 0.9, 5, 14, 0.4, 0.8, 1);
  fall(STAR.x - 4, STAR.y - 6, STAR.z - 0.6, 1.6, 15, 0.12, 0.9, 1);
  // The low falls run over the white rock on the painted sheet behind them.
  fall(18.6, 4.1, -43, 1.9, 4.2, 0.32, 0.7, 0.1);
  const fallMaterial = new THREE.MeshBasicMaterial({ map: strands, vertexColors: true, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
  // One mesh each, all of the same material.
  for (const sheet of falls) {
    const mesh = new THREE.Mesh(sheet, fallMaterial);
    mesh.renderOrder = 3;
    group.add(mesh);
  }
  return { glow, beamMaterial, strands, halo };
}

/* ------------------------------------------------------------------ */
/* The electric storm                                                   */
/* ------------------------------------------------------------------ */

// An arc for addSparks between two places in the world, drawn at the depth of
// the nearer one so nothing hides it. `bow` bends it upward.
function arcBetween(THREE, from, to, bow, width) {
  const depth = Math.min(-from.z, -to.z) - 0.6;
  // The same place in the picture, brought to that depth.
  function bringNear(point) {
    const share = (PLAYER_EYE[2] + depth) / (PLAYER_EYE[2] - point.z);
    return new THREE.Vector3(PLAYER_EYE[0] + (point.x - PLAYER_EYE[0]) * share, PLAYER_EYE[1] + (point.y - PLAYER_EYE[1]) * share, -depth);
  }
  const start = bringNear(from);
  const end = bringNear(to);
  const middle = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
  middle.y = middle.y + bow * depth;
  return { start, middle, end, width: width * depth };
}

// Sparks jump from the star to the stones round it, and the star flares.
function addCisternStorm(THREE, context, star, shoreWeather) {
  function place(x, y, z) {
    return new THREE.Vector3(x, y, z);
  }
  const heart = place(STAR.x, STAR.y, STAR.z);
  const towerBase = place(3.6, 12.6, -67.4);
  const towerRight = place(23, 13, -67.4);
  const slabTop = place(29.4, 16.4, -47.6);
  const treeTop = place(-2, 9.6, -52);
  const columnFoot = place(-39, 10, -46);
  const boulder = place(-10, 4, -47);
  const arcs = [
    arcBetween(THREE, heart, treeTop, 0.03, STRIKE_WIDTH),
    arcBetween(THREE, heart, columnFoot, 0.05, STRIKE_WIDTH),
    arcBetween(THREE, towerBase, slabTop, 0.05, STRIKE_WIDTH),
    arcBetween(THREE, heart, boulder, 0.02, STRIKE_WIDTH),
    arcBetween(THREE, heart, towerBase, 0.01, CRACKLE_WIDTH),
    arcBetween(THREE, heart, place(-19.4, 31, -67), 0, CRACKLE_WIDTH),
    arcBetween(THREE, heart, place(-18.8, 18, -67), 0.01, CRACKLE_WIDTH),
    arcBetween(THREE, heart, place(-8, 24, -67), 0.01, CRACKLE_WIDTH),
    arcBetween(THREE, place(-10, 15, -67), towerBase, 0.012, CRACKLE_WIDTH),
    arcBetween(THREE, towerBase, towerRight, 0.01, CRACKLE_WIDTH),
    arcBetween(THREE, slabTop, place(38, 15.2, -47.6), 0.015, CRACKLE_WIDTH),
    arcBetween(THREE, columnFoot, place(-44, 4, -43), 0.015, CRACKLE_WIDTH),
  ];
  // Without tone mapping at the end the halo is far too strong on this sky.
  if (!context.isToneMappedLater) {
    for (const arc of arcs) {
      arc.halo = 0.16;
    }
  }
  const sparks = addSparks(THREE, context, arcs, { random: seededRandom(230), strikeCount: 4, strikesAtOnce: 2 });
  let clock = 0;

  // Runs the falling milk, the star's shimmer and this moment's crackles.
  context.extras.animate = function animate(clockSeconds) {
    clock = clockSeconds;
    star.strands.offset.y = (clockSeconds * 0.22) % 1;
    sparks.animate(clockSeconds);
  };

  // The star flares as a storm builds, and on every strike.
  context.extras.setWeather = function setWeather(look) {
    sparks.setWeather(look);
    setShoreWeather(shoreWeather, look);
    const flare = Math.min(1.4, look.lightningGlow);
    const flicker = 0.75 + 0.25 * Math.sin(clock * 23) * Math.sin(clock * 7.3);
    const light = 1 + 0.35 * look.storminess * flicker + 0.8 * flare;
    star.glow.color.setRGB(light, light, light);
    star.beamMaterial.opacity = Math.min(1, 0.7 + 0.2 * look.storminess * flicker + 0.3 * flare);
  };
}

/* ------------------------------------------------------------------ */
/* The pond                                                             */
/* ------------------------------------------------------------------ */

// The raft, floats and streamers of fishing-set.js, on the same old grey boards
// as the Miasma's raft (throne-world-parts.js), a little browner here. The set's
// own parts are found by the order it adds them in: raft, lamps, petals,
// streamers, gear.
function addWeatheredRaft(THREE, context, poles) {
  const { group, quality } = context;
  const before = group.children.length;
  addFishingSet(THREE, context, { poles });
  const added = group.children.slice(before);
  const raft = added[0];
  const gear = added[4];

  raft.geometry.dispose();
  raft.geometry = raftBoards(THREE);
  raft.material.map.dispose();
  raft.material.map = paintedRaftTexture(THREE, 1024, countFor(quality, 2048, 1024, 1024), paintGreyPlanks);
  raft.material.map.wrapT = THREE.RepeatWrapping;
  raft.material.color.setRGB(1.75, 1.5, 1.25);

  const metal = new THREE.MeshStandardMaterial({ map: paintedRaftTexture(THREE, 256, 256, paintSheetMetal), vertexColors: true, roughness: 0.6, metalness: 0.15, side: THREE.DoubleSide });
  metal.color.setScalar(1.15);
  const patches = metalSheets(THREE, [
    { x: -1.5, z: -2.7, wide: 0.8, long: 1.5, turn: -10, ridges: 6 },
    { x: -2.7, z: -2.3, wide: 1.1, long: 1.0, turn: -26, ridges: 8 },
    { x: 3.7, z: -3.0, wide: 0.4, long: 2.0, turn: 31, ridges: 3 },
  ]);
  const fittings = new THREE.Mesh(joinGeometries(THREE, [patches].concat(raftFittings(THREE, countFor(quality, 14, 10, 8)))), metal);
  fittings.castShadow = true;
  fittings.receiveShadow = true;
  group.add(fittings);

  // The set's own drums, logs and chairs make way for these.
  keepOuterTriangles(gear.geometry);
}

// Keeps only the parts of the fishing set's gear out past the raft: the floats
// and the poles.
function keepOuterTriangles(geometry) {
  const position = geometry.getAttribute("position");
  const kept = [];
  for (let corner = 0; corner < geometry.index.count; corner += 3) {
    const vertex = geometry.index.getX(corner);
    if (position.getZ(vertex) < -11.9 || Math.abs(position.getX(vertex)) > 9.2) {
      kept.push(vertex, geometry.index.getX(corner + 1), geometry.index.getX(corner + 2));
    }
  }
  geometry.setIndex(kept);
}

// Builds the Cistern into `context.group`.
export function build(THREE, context) {
  const random = seededRandom(231);
  const marble = addStonework(THREE, context, random);
  const panels = addInnards(THREE, context, random);
  const shoreWeather = addFarShore(THREE, context, marble, panels);
  const star = addStar(THREE, context);
  addCisternStorm(THREE, context, star, shoreWeather);
  // The mist ends short of the painted sheets, which would cut it off in a line.
  context.extras.mist = addMist(THREE, context, [
    { width: 150, nearZ: -18, farZ: -41, height: 0.4, colour: "#b4e6cf", opacity: 0.3, speed: 1 },
    { width: 150, nearZ: -24, farZ: -41.2, height: 1.1, colour: "#a6dfc4", opacity: 0.13, speed: 0.6 },
  ]);
  addWeatheredRaft(THREE, context, [
    { x: -5.6, z: -18.6, height: 4.6, lean: -0.1, carps: [{ y: 3.5, length: 1.5, body: "#5a3f96", back: "#33245c", belly: "#8a78b4" }], ribbons: [[4.1, 1.1, "#d9643c", 1], [3.0, 0.9, "#4f7a48", 0.4]] },
    { x: 1.4, z: -19.4, height: 5.9, lean: 0.05, carps: [{ y: 4.75, length: 2.0, body: "#2c4c9c", back: "#1c2c60", belly: "#7c98cc" }, { y: 3.1, length: 1.6, body: "#b03434", back: "#701c24", belly: "#d98a78" }], ribbons: [[5.5, 1.2, "#b9c84a", 1], [4.1, 1.1, "#3d63b4", 0.35], [3.75, 1.0, "#e0d8c0", 0.2]] },
    { x: 8.2, z: -18.2, height: 5.6, lean: 0.12, carps: [{ y: 4.6, length: 1.9, body: "#2f6a4a", back: "#173a2c", belly: "#86b08a" }], ribbons: [[3.9, 1.1, "#d9c452", 0.2], [3.5, 1.1, "#5a3f86", 1], [3.35, 1.3, "#b9c84a", 1]] },
  ]);
}
