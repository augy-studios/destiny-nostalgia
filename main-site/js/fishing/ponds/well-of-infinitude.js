// Fishing: the Well of Infinitude, Europa. Deep under the ice, a wide lake
// of Vex milk glows in an amber cavern, and out of it rises a colossal prow
// of stacked bronze slabs with a crown of blocky arms fanning out behind it.
//
// The sky dome is hidden: the cavern's own walls and roof stand in for it.
// Everything far off is veiled by the cavern's haze (addCavernHaze), pale
// green just over the lake and amber to dark brown higher up. The Vex
// structure is one mesh of a few thousand boxes (makeBoxWriter), its glowing
// seams another. In a storm the seams flare and crackle, and a strike is an
// arc between the arms, not a bolt from the sky.

import { WATER_LEVEL, fractalNoise, makeMesaGeometry, makeRockGeometry, makeStoneMaterial, smoothStep } from "../scene-terrain.js";
import { placeMany } from "../scene-plants.js";
import { addMist, countFor, isInFishStrip, isInLandingStrip, pickSpots, shadeColour } from "../scene-parts.js";

// The structure is laid out in the pixels of the reference picture (2576 by
// 1449): the prow's edge stands at PICTURE_CENTRE across, the milk at
// PICTURE_WATERLINE down, and one pixel is PIXEL_METRES wide at PROW_DEPTH.
const PICTURE_CENTRE = 1300;
const PICTURE_WATERLINE = 1310;
const PIXEL_METRES = 0.0208;
const PROW_DEPTH = 88;
// Metres of Vex panelling one copy of the painted texture covers.
const PANEL_METRES = 17;
// The most the haze may hide of the structure on a clear day, and the
// amber the haze turns higher up, as shares of the fog's own pale green.
const STRUCTURE_CAP = 0.6;
const AMBER_TINT = [0.52, 0.28, 0.165];

/* ------------------------------------------------------------------ */
/* Painted textures                                                     */
/* ------------------------------------------------------------------ */

// The painted canvases, kept so coming back to the pond paints nothing twice.
const paintedCanvases = new Map();

// The canvas painted by `paint(context)` for `name`, painted once.
function canvasFor(name, width, height, paint) {
  if (!paintedCanvases.has(name)) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    paint(canvas.getContext("2d"));
    paintedCanvases.set(name, canvas);
  }
  return paintedCanvases.get(name);
}

// A canvas as a colour texture that repeats both ways. The material it is
// the `map` of frees it with the pond (disposeObjectTree).
function tilingTexture(THREE, canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// A small repeatable random source for the painters (0 to 1).
function painterRandom(seed) {
  let state = seed;
  return function next() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// Splits a rectangle again and again into unequal ones, calling
// `visit(left, top, width, height)` for each piece that is small enough.
function splitRectangle(random, left, top, width, height, smallest, visit) {
  const canSplitAcross = width > smallest * 2;
  const canSplitDown = height > smallest * 2;
  const isSmall = width < smallest * 7 && height < smallest * 7;
  if ((!canSplitAcross && !canSplitDown) || (isSmall && random() < 0.34)) {
    visit(left, top, width, height);
    return;
  }
  let shouldSplitAcross = canSplitAcross;
  if (canSplitAcross && canSplitDown) {
    shouldSplitAcross = random() * (width + height) < width;
  }
  const share = 0.2 + random() * 0.6;
  if (shouldSplitAcross) {
    const first = Math.min(width - smallest, Math.max(smallest, width * share));
    splitRectangle(random, left, top, first, height, smallest, visit);
    splitRectangle(random, left + first, top, width - first, height, smallest, visit);
  } else {
    const first = Math.min(height - smallest, Math.max(smallest, height * share));
    splitRectangle(random, left, top, width, first, smallest, visit);
    splitRectangle(random, left, top + first, width, height - first, smallest, visit);
  }
}

// Vex panelling, 512 pixels square: plates in unequal sizes with a dark
// groove round each and a worn, lit edge, cut with stepped channels, vents
// and little sockets, and stained with grime.
function paintPanels(context) {
  const random = painterRandom(8021);
  const size = 512;
  context.fillStyle = "#4a3a2c";
  context.fillRect(0, 0, size, size);
  splitRectangle(random, 0, 0, size, size, 30, function paintPlate(left, top, width, height) {
    const shade = 138 + random() * 46;
    const isWarm = random() < 0.3;
    let blue = shade * 0.74;
    if (isWarm) {
      blue = shade * 0.6;
    }
    context.fillStyle = "rgb(" + Math.round(shade) + "," + Math.round(shade * 0.87) + "," + Math.round(blue) + ")";
    context.fillRect(left + 1, top + 1, width - 2, height - 2);
    context.fillStyle = "rgba(255,236,206,0.5)";
    context.fillRect(left + 2, top + 2, width - 4, 2);
    context.fillRect(left + 2, top + 2, 1.5, height - 4);
    context.fillStyle = "rgba(20,12,8,0.45)";
    context.fillRect(left + 2, top + height - 5, width - 4, 3);
    const kind = random();
    if (kind < 0.3) {
      // A plate within the plate.
      const inset = 7 + random() * 6;
      context.strokeStyle = "rgba(28,18,12,0.6)";
      context.lineWidth = 1.5;
      context.strokeRect(left + inset, top + inset, width - inset * 2, height - inset * 2);
    } else if (kind < 0.5) {
      // Vents: fine parallel slots.
      context.fillStyle = "rgba(24,15,10,0.7)";
      for (let slot = top + 8; slot < top + height - 8; slot += 6) {
        context.fillRect(left + 7, slot, width * 0.6, 2.4);
      }
    } else if (kind < 0.8) {
      // A stepped channel cut across.
      const middle = top + height * (0.3 + random() * 0.4);
      const step = height * (random() - 0.5) * 0.4;
      const bend = left + width * (0.3 + random() * 0.4);
      context.strokeStyle = "rgba(24,15,10,0.8)";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(left, middle);
      context.lineTo(bend, middle);
      context.lineTo(bend, middle + step);
      context.lineTo(left + width, middle + step);
      context.stroke();
    }
    const sockets = Math.floor(random() * 3);
    for (let socket = 0; socket < sockets; socket += 1) {
      context.fillStyle = "rgba(12,7,5,0.85)";
      context.fillRect(left + 5 + random() * (width - 14), top + 5 + random() * (height - 12), 3 + random() * 5, 3 + random() * 3);
    }
  });
  // Grime: soft dark and pale blotches, and stains running down.
  for (let blotch = 0; blotch < 60; blotch += 1) {
    const centreX = random() * size;
    const centreY = random() * size;
    const radius = 20 + random() * 70;
    let tint = "30,18,10";
    if (blotch % 3 === 0) {
      tint = "240,214,170";
    }
    const strength = 0.08 + random() * 0.14;
    for (const offsetX of [-size, 0, size]) {
      for (const offsetY of [-size, 0, size]) {
        const gradient = context.createRadialGradient(centreX + offsetX, centreY + offsetY, 0, centreX + offsetX, centreY + offsetY, radius);
        gradient.addColorStop(0, "rgba(" + tint + "," + strength + ")");
        gradient.addColorStop(1, "rgba(" + tint + ",0)");
        context.fillStyle = gradient;
        context.fillRect(centreX + offsetX - radius, centreY + offsetY - radius, radius * 2, radius * 2);
      }
    }
  }
}

// The cavern's rock, 512 pixels square: long wavy strands, pale and dark,
// flowing the way the ice melted it. Drawn wrapped, so it tiles.
function paintStrands(context) {
  const random = painterRandom(515);
  const size = 512;
  context.fillStyle = "#8a7a66";
  context.fillRect(0, 0, size, size);
  for (let strand = 0; strand < 420; strand += 1) {
    const startX = random() * size;
    const startY = random() * size;
    const length = 70 + random() * 190;
    const isPale = random() < 0.42;
    let colour = "rgba(36,24,16,";
    if (isPale) {
      colour = "rgba(238,222,190,";
    }
    context.strokeStyle = colour + (0.08 + random() * 0.26).toFixed(2) + ")";
    context.lineWidth = 0.8 + random() * random() * 7;
    for (const offsetX of [-size, 0, size]) {
      for (const offsetY of [-size, 0, size]) {
        context.beginPath();
        for (let point = 0; point <= 12; point += 1) {
          // Every strand bends with its neighbours, so none of them cross.
          const down = startY + (point / 12) * length;
          const turn = (down / size) * Math.PI * 2;
          const pointX = startX + offsetX + Math.sin(turn) * 26 + Math.sin(turn * 2 + 1 + startX * 0.012) * 11;
          const pointY = down + offsetY;
          if (point === 0) {
            context.moveTo(pointX, pointY);
          } else {
            context.lineTo(pointX, pointY);
          }
        }
        context.stroke();
      }
    }
  }
}

// A repeatable number from 0 to 1 for one corner of the noise's grid.
function latticeNumber(column, row, seed) {
  let hash = Math.imul(column + 1, 374761393) + Math.imul(row + 1, 668265263) + Math.imul(seed, 974634777);
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967295;
}

// Smooth noise (0 to 1) that repeats every `period` cells each way, so the
// texture painted from it tiles.
function wrappedNoise(pointX, pointY, period, seed) {
  const left = Math.floor(pointX);
  const top = Math.floor(pointY);
  let blendX = pointX - left;
  let blendY = pointY - top;
  blendX = blendX * blendX * (3 - 2 * blendX);
  blendY = blendY * blendY * (3 - 2 * blendY);
  const upperLeft = latticeNumber(left % period, top % period, seed);
  const upperRight = latticeNumber((left + 1) % period, top % period, seed);
  const lowerLeft = latticeNumber(left % period, (top + 1) % period, seed);
  const lowerRight = latticeNumber((left + 1) % period, (top + 1) % period, seed);
  const upper = upperLeft + (upperRight - upperLeft) * blendX;
  const lower = lowerLeft + (lowerRight - lowerLeft) * blendX;
  return upper + (lower - upper) * blendY;
}

// The ledge's rock, on a square canvas of any size: a height map of rough,
// split stone and grit, lit from one side, with dust in its hollows.
function paintLedge(context) {
  const size = context.canvas.width;
  const heights = new Float32Array(size * size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const across = column / size;
      const down = row / size;
      // Folded noise, each layer finer and fainter: sharp creases between
      // rounded lumps, as in broken rock. Bent, so its grid never shows.
      const bentAcross = across + (wrappedNoise(across * 7, down * 7, 7, 71) + wrappedNoise(across * 19, down * 19, 19, 72) * 0.4) * 0.05;
      const bentDown = down + (wrappedNoise(across * 7, down * 7, 7, 73) + wrappedNoise(across * 19, down * 19, 19, 74) * 0.4) * 0.05;
      let height = 0;
      let strength = 1;
      for (const cells of [6, 13, 29, 61]) {
        height = height + Math.abs(wrappedNoise(bentAcross * cells, bentDown * cells, cells, cells) * 2 - 1) * strength;
        strength = strength * 0.56;
      }
      heights[row * size + column] = height * 5 + wrappedNoise(across * 170, down * 170, 170, 15) * 0.7;
    }
  }
  const image = context.createImageData(size, size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const index = row * size + column;
      const height = heights[index];
      const besideX = heights[row * size + ((column + 1) % size)];
      const besideY = heights[((row + 1) % size) * size + column];
      const slope = (height - besideX) * 0.9 + (height - besideY) * 0.7;
      const light = Math.min(1.7, Math.max(0.3, 0.92 + slope * 0.7)) * (0.72 + height * 0.06);
      image.data[index * 4] = Math.min(255, 136 * light);
      image.data[index * 4 + 1] = Math.min(255, 130 * light);
      image.data[index * 4 + 2] = Math.min(255, 121 * light);
      image.data[index * 4 + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
}

// What runs down off the structure, on black for adding to the picture. The
// left half is the Vex' own shimmer, broken upright threads with little
// square steps; the right half is milk, long soft streaks. It tiles down.
function paintCurtain(context) {
  const random = painterRandom(77);
  const size = 256;
  context.fillStyle = "#000000";
  context.fillRect(0, 0, size, size);
  for (let thread = 0; thread < 46; thread += 1) {
    let pointX = 8 + random() * 110;
    let pointY = random() * size;
    // Most of the threads run down the middle of the curtain.
    pointX = pointX * 0.6 + 63 * 0.4;
    const bright = 0.25 + random() * random() * 0.75;
    context.fillStyle = "rgba(232,255,246," + bright.toFixed(2) + ")";
    const pieces = 3 + Math.floor(random() * 7);
    for (let piece = 0; piece < pieces; piece += 1) {
      const length = 4 + random() * 30;
      for (const offsetY of [-size, 0, size]) {
        context.fillRect(pointX, pointY + offsetY, 1.4, length);
      }
      pointY = (pointY + length + random() * 9) % size;
      if (random() < 0.45) {
        const step = (random() - 0.5) * 14;
        for (const offsetY of [-size, 0, size]) {
          context.fillRect(Math.min(pointX, pointX + step), pointY + offsetY, Math.abs(step), 1.4);
        }
        pointX = Math.min(120, Math.max(6, pointX + step));
      }
    }
  }
  for (let streak = 0; streak < 60; streak += 1) {
    const across = (random() + random() + random()) / 3;
    const pointX = 136 + across * 112;
    const startY = random() * size;
    const length = 60 + random() * 150;
    const width = 1 + random() * 5;
    for (const offsetY of [-size, 0]) {
      const gradient = context.createLinearGradient(0, startY + offsetY, 0, startY + offsetY + length);
      gradient.addColorStop(0, "rgba(220,246,230,0)");
      gradient.addColorStop(0.4, "rgba(220,246,230,0.34)");
      gradient.addColorStop(1, "rgba(220,246,230,0)");
      context.fillStyle = gradient;
      context.fillRect(pointX, startY + offsetY, width, length);
    }
  }
}

// A small bright light as the eye sees it, on black for adding: a white
// core, a soft halo and a tall thin flare.
function paintFlare(context) {
  context.fillStyle = "#000000";
  context.fillRect(0, 0, 128, 128);
  context.globalCompositeOperation = "lighter";
  const halo = context.createRadialGradient(64, 64, 0, 64, 64, 40);
  halo.addColorStop(0, "rgba(190,255,246,0.55)");
  halo.addColorStop(0.25, "rgba(110,214,206,0.2)");
  halo.addColorStop(1, "rgba(60,150,150,0)");
  context.fillStyle = halo;
  context.fillRect(0, 0, 128, 128);
  for (let row = 0; row < 128; row += 1) {
    const away = Math.abs(row - 63.5) / 64;
    context.fillStyle = "rgba(150,240,232," + (0.5 * Math.pow(1 - away, 3)).toFixed(3) + ")";
    context.fillRect(63, row, 2, 1);
  }
  const core = context.createRadialGradient(64, 64, 0, 64, 64, 8);
  core.addColorStop(0, "rgba(255,255,255,1)");
  core.addColorStop(0.5, "rgba(230,255,252,0.8)");
  core.addColorStop(1, "rgba(150,240,235,0)");
  context.fillStyle = core;
  context.fillRect(0, 0, 128, 128);
  context.globalCompositeOperation = "source-over";
}

/* ------------------------------------------------------------------ */
/* The cavern's haze                                                    */
/* ------------------------------------------------------------------ */

// Gives a material the cavern's haze in place of the scene's plain fog: the
// fog's own pale green low down, turning amber and then dark brown the
// higher the eye looks, and thickest just over the lake. `cap` (0 to 1) is
// the most it may hide, the same in all weathers, or null for the structure's
// own, which drops in the rain so it still stands there as a silhouette
// (a storm's haze is twice as thick). `low` is how much of the thick band
// over the lake it takes. A strike lights the haze itself (cavern.hazeFlash).
// Wraps any onBeforeCompile the material already has.
function addCavernHaze(cavern, material, cap, low) {
  const earlier = material.onBeforeCompile;
  let earlierKey = "plain";
  if (Object.prototype.hasOwnProperty.call(material, "customProgramCacheKey")) {
    earlierKey = material.customProgramCacheKey();
  }
  let capUniform = { value: cap };
  if (cap === null) {
    capUniform = cavern.structureCap;
  }
  const lowUniform = { value: low };
  material.onBeforeCompile = function addHaze(shader, renderer) {
    earlier.call(material, shader, renderer);
    shader.uniforms.hazeCap = capUniform;
    shader.uniforms.hazeLow = lowUniform;
    shader.uniforms.hazeAmber = cavern.hazeAmber;
    shader.uniforms.hazeDark = cavern.hazeDark;
    shader.uniforms.hazeFlash = cavern.hazeFlash;
    shader.vertexShader = "varying vec3 hazeWorld;\n" + shader.vertexShader.replace(
      "#include <fog_vertex>",
      [
        "#include <fog_vertex>",
        "vec4 hazePoint = vec4(transformed, 1.0);",
        "#ifdef USE_INSTANCING",
        "  hazePoint = instanceMatrix * hazePoint;",
        "#endif",
        "hazeWorld = (modelMatrix * hazePoint).xyz;",
      ].join("\n"),
    );
    shader.fragmentShader = [
      "varying vec3 hazeWorld;",
      "uniform float hazeCap;",
      "uniform float hazeLow;",
      "uniform vec3 hazeAmber;",
      "uniform vec3 hazeDark;",
      "uniform float hazeFlash;",
    ].join("\n") + "\n" + shader.fragmentShader.replace(
      "#include <fog_fragment>",
      [
        "#ifdef USE_FOG",
        "  float hazeThickness = fogDensity * fogDensity * vFogDepth * vFogDepth;",
        "  float hazeAmount = min(1.0 - exp(-hazeThickness), hazeCap);",
        "  float hazeClimb = (hazeWorld.y - 1.0) / max(length(hazeWorld.xz - cameraPosition.xz), 1.0);",
        "  float hazeBand = exp(-max(hazeWorld.y, 0.0) / 5.0) * hazeLow * (1.0 - exp(-hazeThickness * 1.6));",
        "  hazeAmount = 1.0 - (1.0 - hazeAmount) * (1.0 - hazeBand);",
        // The tints are shares of the fog's colour, in whichever colour space
        // this frame is drawn in.
        "  vec3 hazeTint = mix(vec3(1.0), linearToOutputTexel(vec4(hazeAmber, 1.0)).rgb, smoothstep(0.0, 0.16, hazeClimb));",
        "  hazeTint = mix(hazeTint, linearToOutputTexel(vec4(hazeDark, 1.0)).rgb, smoothstep(0.16, 0.5, hazeClimb));",
        "  vec3 hazeColour = fogColor * (hazeTint + vec3(0.42, 0.62, 0.66) * hazeFlash * (1.0 - 0.5 * smoothstep(0.0, 0.4, hazeClimb)));",
        "  gl_FragColor.rgb = mix(gl_FragColor.rgb, hazeColour, hazeAmount);",
        "#endif",
      ].join("\n"),
    );
  };
  material.customProgramCacheKey = function cacheKey() {
    return "fishing-cavern-" + earlierKey;
  };
  return material;
}

/* ------------------------------------------------------------------ */
/* Building with boxes                                                  */
/* ------------------------------------------------------------------ */

// The six sides of a box: which way each faces and the two ways across it
// (as signs along the box's right, up and out).
const BOX_SIDES = [
  { facing: [0, 0, 1], across: [1, 0, 0], upward: [0, 1, 0] },
  { facing: [1, 0, 0], across: [0, 0, -1], upward: [0, 1, 0] },
  { facing: [-1, 0, 0], across: [0, 0, 1], upward: [0, 1, 0] },
  { facing: [0, 1, 0], across: [1, 0, 0], upward: [0, 0, -1] },
  { facing: [0, -1, 0], across: [1, 0, 0], upward: [0, 0, 1] },
  { facing: [0, 0, -1], across: [-1, 0, 0], upward: [0, 1, 0] },
];

// Collects boxes into one geometry. A `frame` is three unit vectors
// { right, up, out }. pushBox() adds a box of `size` [across, tall, thick]
// round `centre`, its texture laid at `metres` a tile from a random corner,
// tinted `shade` (a grey, 1 is plain) and darker where it meets what is
// behind it. isFlat leaves the side nobody sees out.
function makeBoxWriter(THREE, random) {
  const positions = [];
  const normals = [];
  const colours = [];
  const uvs = [];
  const indices = [];

  function pushBox(centre, frame, size, metres, shade, isFlat) {
    const halfSize = [size[0] / 2, size[1] / 2, size[2] / 2];
    const cornerU = Math.floor(random() * 16) / 16;
    const cornerV = Math.floor(random() * 16) / 16;
    let sideCount = 6;
    if (isFlat) {
      sideCount = 5;
    }
    for (let sideIndex = 0; sideIndex < sideCount; sideIndex += 1) {
      const side = BOX_SIDES[sideIndex];
      const first = positions.length / 3;
      const reachAcross = Math.abs(side.across[0]) * halfSize[0] + Math.abs(side.across[2]) * halfSize[2];
      const reachUpward = Math.abs(side.upward[1]) * halfSize[1] + Math.abs(side.upward[2]) * halfSize[2];
      for (const corner of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const alongRight = (side.facing[0] + side.across[0] * corner[0]) * halfSize[0];
        const alongUp = (side.facing[1] + side.upward[1] * corner[1]) * halfSize[1];
        const alongOut = (side.facing[2] + side.across[2] * corner[0] + side.upward[2] * corner[1]) * halfSize[2];
        positions.push(
          centre.x + frame.right.x * alongRight + frame.up.x * alongUp + frame.out.x * alongOut,
          centre.y + frame.right.y * alongRight + frame.up.y * alongUp + frame.out.y * alongOut,
          centre.z + frame.right.z * alongRight + frame.up.z * alongUp + frame.out.z * alongOut,
        );
        normals.push(
          frame.right.x * side.facing[0] + frame.up.x * side.facing[1] + frame.out.x * side.facing[2],
          frame.right.y * side.facing[0] + frame.up.y * side.facing[1] + frame.out.y * side.facing[2],
          frame.right.z * side.facing[0] + frame.up.z * side.facing[1] + frame.out.z * side.facing[2],
        );
        let light = shade;
        if (isFlat && alongOut < 0) {
          light = shade * 0.5;
        }
        colours.push(light, light, light);
        uvs.push(cornerU + (corner[0] * reachAcross) / metres, cornerV + (corner[1] * reachUpward) / metres);
      }
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  }

  // The finished geometry.
  function finish() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
    geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1));
    geometry.computeBoundingSphere();
    return geometry;
  }

  return { pushBox, finish };
}

// Collects flat, glowing strips and squares into one geometry. The uv holds
// how far along its line a point is (metres) and the line's own number, so
// each can pulse and flicker by itself (see glowMaterial).
function makeGlowWriter(THREE) {
  const positions = [];
  const colours = [];
  const uvs = [];
  const indices = [];

  // A strip from `start` to `end`, `width` wide across `sideways`.
  function pushStrip(start, end, sideways, width, bright, along, number) {
    const first = positions.length / 3;
    const length = start.distanceTo(end);
    for (const corner of [[0, -1], [1, -1], [1, 1], [0, 1]]) {
      let point = start;
      if (corner[0] === 1) {
        point = end;
      }
      const reach = (corner[1] * width) / 2;
      positions.push(point.x + sideways.x * reach, point.y + sideways.y * reach, point.z + sideways.z * reach);
      colours.push(bright * 0.9, bright, bright * 0.95);
      uvs.push(along + corner[0] * length, number);
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  // The finished geometry.
  function finish() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
    geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1));
    geometry.computeBoundingSphere();
    return geometry;
  }

  return { pushStrip, finish };
}

// The place in the world that shows at (pictureX, pictureY) of the reference
// picture from where the player stands, `depth` metres out. The arms are
// spread a little wider than the picture's, to fill a wide screen.
function pointInPicture(THREE, pictureX, pictureY, depth) {
  const share = (PIXEL_METRES * depth) / PROW_DEPTH;
  let across = pictureX - PICTURE_CENTRE;
  if (Math.abs(across) > 350) {
    across = Math.sign(across) * (350 + (Math.abs(across) - 350) * 1.35);
  }
  return new THREE.Vector3(across * share, WATER_LEVEL + (PICTURE_WATERLINE - pictureY) * share, -depth);
}

// Covers a flat face with slabs of unequal size, some standing well proud of
// it. `face`: { origin (its middle, bottom), frame, width, height, topShare
// (how wide its top is against its bottom), lean (how far its top is shifted
// along it, metres) }. `options`: { smallest, proud (how far the proudest
// stand out), proudShare, metres, shade, gap (metres between slabs) }. Calls
// `afterSlab(centre, size)`, if given, for each.
function coverWithSlabs(THREE, writer, random, face, options, afterSlab) {
  const { frame } = face;
  splitRectangle(random, 0, 0, face.width, face.height, options.smallest, function placeSlab(left, bottom, width, height) {
    const middle = (bottom + height / 2) / face.height;
    const taper = 1 + (face.topShare - 1) * middle;
    let thickness = options.proud * (0.06 + random() * 0.16);
    if (random() < options.proudShare) {
      thickness = options.proud * (0.45 + random() * 0.55);
    }
    let across = (left + width / 2 - face.width / 2) * taper + face.lean * middle;
    let slabWidth = width * taper;
    // At the face's own corners a slab reaches out to meet its neighbour
    // round the corner. Its back can show there, so it keeps it.
    const isAtCorner = left < 0.01 || left + width > face.width - 0.01;
    if (left < 0.01) {
      slabWidth = slabWidth + thickness;
      across = across - thickness / 2;
    }
    if (left + width > face.width - 0.01) {
      slabWidth = slabWidth + thickness;
      across = across + thickness / 2;
    }
    const centre = new THREE.Vector3().copy(face.origin)
      .addScaledVector(frame.right, across)
      .addScaledVector(frame.up, bottom + height / 2)
      .addScaledVector(frame.out, thickness / 2);
    const size = [slabWidth - options.gap, height - options.gap, thickness];
    writer.pushBox(centre, frame, size, options.metres, options.shade * (0.78 + random() * 0.36), !isAtCorner);
    if (afterSlab !== undefined) {
      afterSlab(centre, size);
    }
  });
}

/* ------------------------------------------------------------------ */
/* The Vex structure                                                    */
/* ------------------------------------------------------------------ */

// The arms, in the reference picture's pixels: from, to, how thick, how much
// further out than the prow's middle they stand (metres), how far they are
// rolled about their own length (radians), and how much of the lamplight
// reaches them (shade). The last ones are single great blocks where arms cross.
const ARMS = [
  // The left of the crown.
  { from: [1190, 500], to: [900, 250], thick: 120, behind: 10, roll: 0.5, shade: 0.55 },
  { from: [1020, 290], to: [738, 50], thick: 78, behind: 12, roll: 0.35, shade: 0.42 },
  { from: [930, 420], to: [722, 285], thick: 44, behind: 18, roll: 0.6, shade: 0.4 },
  { from: [880, 420], to: [610, 800], thick: 205, behind: 6, roll: -0.45, shade: 0.42 },
  { from: [650, 740], to: [400, 1060], thick: 92, behind: 12, roll: -0.35, shade: 0.95 },
  { from: [385, 535], to: [800, 850], thick: 132, behind: 9, roll: 0.5, shade: 0.42 },
  { from: [800, 620], to: [1010, 790], thick: 92, behind: 4, roll: 0.45, shade: 0.5 },
  { from: [180, 740], to: [600, 1040], thick: 74, behind: 26, roll: 0.4, shade: 0.8 },
  { from: [350, 1010], to: [70, 1270], thick: 92, behind: 24, roll: -0.4, shade: 0.7 },
  { from: [1100, 560], to: [900, 800], thick: 130, behind: -2, roll: -0.5, shade: 0.85 },
  // Far behind the peak.
  { from: [1250, 420], to: [1450, 215], thick: 56, behind: 44, roll: -0.4, shade: 0.6 },
  { from: [1215, 330], to: [1215, 640], thick: 88, behind: 34, roll: 0.5, shade: 0.5 },
  // The right of the crown.
  { from: [1470, 800], to: [1950, 510], thick: 205, behind: 10, roll: -0.5, shade: 0.3 },
  { from: [1520, 440], to: [2150, 1100], thick: 112, behind: 15, roll: 0.5, shade: 0.4 },
  { from: [1560, 700], to: [1860, 330], thick: 170, behind: 18, roll: -0.4, shade: 0.34 },
  { from: [1790, 750], to: [2160, 560], thick: 112, behind: 22, roll: -0.4, shade: 0.36 },
  { from: [1470, 490], to: [1580, 310], thick: 52, behind: 26, roll: -0.4, shade: 0.4 },
  { from: [1640, 960], to: [1790, 860], thick: 110, behind: 30, roll: -0.4, shade: 0.75 },
  { from: [1900, 1000], to: [2060, 1270], thick: 70, behind: 24, roll: 0.4, shade: 0.6 },
];
const BLOCKS = [
  { at: [960, 330], size: [170, 150], behind: 8, roll: 0.5, lean: -0.86, shade: 0.45 },
  { at: [1075, 325], size: [110, 130], behind: 5, roll: 0.5, lean: -0.86, shade: 1.1 },
  { at: [765, 555], size: [250, 235], behind: 1, roll: -0.5, lean: 0.9, shade: 0.75 },
  { at: [845, 480], size: [130, 170], behind: 0, roll: -0.5, lean: 0.9, shade: 1.2 },
  { at: [690, 470], size: [150, 120], behind: 6, roll: -0.5, lean: 0.9, shade: 0.45 },
  { at: [560, 1090], size: [170, 125], behind: 20, roll: 0.5, lean: -0.7, shade: 0.9 },
  { at: [1690, 250], size: [150, 125], behind: 22, roll: -0.5, lean: 0.75, shade: 0.4 },
  { at: [1830, 350], size: [215, 190], behind: 16, roll: -0.5, lean: 0.75, shade: 0.36 },
  { at: [1525, 455], size: [130, 105], behind: 9, roll: 0.5, lean: -0.8, shade: 1.05 },
  { at: [1560, 770], size: [250, 210], behind: 7, roll: -0.5, lean: 0.55, shade: 0.3 },
  { at: [2085, 1050], size: [150, 125], behind: 16, roll: 0.5, lean: -0.8, shade: 0.4 },
  { at: [1970, 920], size: [170, 160], behind: 22, roll: 0.5, lean: -0.8, shade: 0.42 },
  { at: [2010, 610], size: [130, 150], behind: 20, roll: -0.5, lean: 0.5, shade: 0.32 },
];

// The three unit vectors of an arm along `direction`, rolled by `roll` about
// it, with `out` toward the player.
function frameAlong(THREE, direction, roll) {
  const right = direction.clone().normalize();
  const out = new THREE.Vector3(0, 0, 1);
  out.addScaledVector(right, -out.dot(right)).normalize();
  const up = new THREE.Vector3().crossVectors(out, right).normalize();
  const turn = new THREE.Quaternion().setFromAxisAngle(right, roll);
  up.applyQuaternion(turn);
  out.applyQuaternion(turn);
  return { right, up, out };
}

// One arm or block: a dark core, slabs over the three sides that can be
// seen, and on long arms a few collars of bigger blocks.
function addArm(THREE, writer, context, middle, frame, length, thick, options) {
  const { random } = context;
  const shade = options.shade;
  const deep = thick * (0.7 + random() * 0.3);
  writer.pushBox(middle, frame, [length, thick, deep], PANEL_METRES, shade * 0.4, false);
  const smallest = Math.max(options.smallest, thick * 0.17);
  const cover = { smallest, proud: thick * 0.16, proudShare: 0.24, metres: PANEL_METRES, shade, gap: 0.03 };
  const front = new THREE.Vector3().copy(middle).addScaledVector(frame.up, -thick / 2).addScaledVector(frame.out, deep / 2);
  coverWithSlabs(THREE, writer, random, { origin: front, frame, width: length, height: thick, topShare: 1, lean: 0 }, cover);
  // The upper and lower sides: the same slabs, turned a quarter.
  for (const sign of [1, -1]) {
    const sideFrame = { right: frame.right.clone().multiplyScalar(sign), up: frame.out.clone().multiplyScalar(-1), out: frame.up.clone().multiplyScalar(sign) };
    const origin = new THREE.Vector3().copy(middle).addScaledVector(frame.up, (sign * thick) / 2).addScaledVector(frame.out, deep / 2);
    coverWithSlabs(THREE, writer, random, { origin, frame: sideFrame, width: length, height: deep, topShare: 1, lean: 0 }, cover);
  }
  if (length < thick * 2) {
    return;
  }
  const collars = 1 + Math.floor(random() * 2 + length / (thick * 4));
  for (let collar = 0; collar < collars; collar += 1) {
    const along = (random() - 0.5) * length * 0.95;
    const grown = 1.12 + random() * 0.4;
    const centre = new THREE.Vector3().copy(middle).addScaledVector(frame.right, along).addScaledVector(frame.up, (random() - 0.5) * thick * 0.3);
    writer.pushBox(centre, frame, [thick * (0.3 + random() * 0.7), thick * grown, deep * grown], PANEL_METRES, shade * (0.75 + random() * 0.4), false);
  }
}

// The four faces of the prow, as coverWithSlabs() wants them. It stands
// corner on to the player, its peak leaning a little their way.
function prowFaces(THREE, height, halfDiagonal, topShare) {
  const centre = new THREE.Vector3(0, WATER_LEVEL - 1, -PROW_DEPTH - 4);
  const peak = new THREE.Vector3(0.3, height, -PROW_DEPTH + 1);
  const corners = [new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0)];
  const faces = [];
  for (let index = 0; index < 4; index += 1) {
    const first = corners[index];
    const second = corners[(index + 1) % 4];
    const right = new THREE.Vector3().subVectors(second, first).normalize();
    const bottomMiddle = new THREE.Vector3().addVectors(first, second).multiplyScalar(halfDiagonal / 2).add(centre);
    const topMiddle = new THREE.Vector3().addVectors(first, second).multiplyScalar((halfDiagonal * topShare) / 2).add(peak);
    const slope = new THREE.Vector3().subVectors(topMiddle, bottomMiddle);
    // The slabs stay square: any lean along the face shifts them row by row.
    const lean = slope.dot(right);
    const up = slope.clone().addScaledVector(right, -lean);
    const faceHeight = up.length();
    up.normalize();
    const out = new THREE.Vector3().crossVectors(right, up).normalize();
    faces.push({ origin: bottomMiddle, frame: { right, up, out }, width: halfDiagonal * Math.SQRT2, height: faceHeight, topShare, lean });
  }
  return faces;
}

// The place on a face for two shares (0 to 1) across and up it, `lift` metres
// off it.
function pointOnFace(THREE, face, across, tall, lift) {
  const taper = 1 + (face.topShare - 1) * tall;
  return new THREE.Vector3().copy(face.origin)
    .addScaledVector(face.frame.right, (across - 0.5) * face.width * taper + face.lean * tall)
    .addScaledVector(face.frame.up, tall * face.height)
    .addScaledVector(face.frame.out, lift);
}

// A comb of thin glowing lines side by side, climbing a face together and
// stepping aside together halfway, `reach` of the face's height long.
function addComb(THREE, glow, random, face, across, bottom, count, reach) {
  const step = (random() - 0.3) * 0.1;
  const number = Math.floor(random() * 97);
  for (let line = 0; line < count; line += 1) {
    const left = across + (line * 0.62) / face.width;
    const bend = bottom + reach * (0.4 + line * 0.035);
    const top = bend + 0.04 + reach * (0.2 + random() * 0.4);
    const places = [
      pointOnFace(THREE, face, left, bottom, 0.32),
      pointOnFace(THREE, face, left, bend, 0.32),
      pointOnFace(THREE, face, left + step, bend + 0.04, 0.32),
      pointOnFace(THREE, face, left + step, top, 0.32),
    ];
    let along = 0;
    for (let place = 0; place < places.length - 1; place += 1) {
      glow.pushStrip(places[place], places[place + 1], face.frame.right, 0.1, 0.75 - line * 0.05, along, number);
      along = along + places[place].distanceTo(places[place + 1]);
    }
  }
}

// Lays glowing circuit lines over a face: each starts somewhere on it, and
// runs on in short straight pieces, turning square corners. `region`:
// { left, right, bottom, top } as shares of the face, and optionally
// `stride`, how much longer than usual their pieces are. They hang `lift`
// metres off it, so slabs that stand prouder break them up.
function addCircuits(THREE, glow, random, face, region, count, lift, width) {
  let stride = 1;
  if (region.stride !== undefined) {
    stride = region.stride;
  }
  const { frame } = face;
  for (let line = 0; line < count; line += 1) {
    let across = region.left + random() * (region.right - region.left);
    let tall = region.bottom + random() * random() * (region.top - region.bottom);
    let isUpward = random() < 0.65;
    let along = random() * 40;
    const number = Math.floor(random() * 97);
    const bright = 0.35 + random() * random() * 1.5;
    const lineWidth = width * (0.6 + random() * 0.9);
    const pieces = 3 + Math.floor(random() * 6);
    for (let piece = 0; piece < pieces; piece += 1) {
      const start = pointOnFace(THREE, face, across, tall, lift);
      let sideways = frame.up;
      if (isUpward) {
        tall = tall + (0.02 + random() * 0.11) * stride * Math.sign(random() - 0.3);
        sideways = frame.right;
      } else {
        across = across + (0.015 + random() * 0.09) * stride * Math.sign(random() - 0.5);
      }
      if (across < 0.02 || across > 0.98 || tall < 0.03 || tall > 0.97) {
        break;
      }
      const end = pointOnFace(THREE, face, across, tall, lift);
      glow.pushStrip(start, end, sideways, lineWidth, bright, along, number);
      along = along + start.distanceTo(end);
      isUpward = !isUpward;
    }
  }
}

// The prow: slabs over its four faces, great blocks bursting out of its
// left shoulder, a broken peak, and the glowing seams between the slabs.
function addProw(THREE, context, writer, glow) {
  const { random, quality } = context;
  const height = (PICTURE_WATERLINE - 385) * PIXEL_METRES;
  const halfDiagonal = 14.2;
  const topShare = 0.13;
  const faces = prowFaces(THREE, height, halfDiagonal, topShare);
  const smallest = countFor(quality, 0.55, 0.75, 1.0);
  for (let index = 0; index < 4; index += 1) {
    const face = faces[index];
    // Faces 0 and 3 look toward the player; the other two show only as edges.
    const isFront = index === 0 || index === 3;
    let size = smallest;
    if (!isFront) {
      size = 2.6;
    }
    // The lamplight comes from the left: the right face is nearly black.
    let faceShade = 1.15;
    let proud = 1.1;
    if (index === 0) {
      faceShade = 0.34;
      proud = 0.7;
    }
    // The dark core behind the slabs.
    const steps = 12;
    for (let step = 0; step < steps; step += 1) {
      const middle = (step + 0.5) / steps;
      const taper = 1 + (topShare - 1) * middle;
      const centre = new THREE.Vector3().copy(face.origin).addScaledVector(face.frame.right, face.lean * middle).addScaledVector(face.frame.up, middle * face.height).addScaledVector(face.frame.out, -0.5);
      writer.pushBox(centre, face.frame, [face.width * taper, face.height / steps + 0.1, 1], PANEL_METRES, 0.3, true);
    }
    coverWithSlabs(THREE, writer, random, face, { smallest: size, proud, proudShare: 0.1, metres: PANEL_METRES, shade: faceShade, gap: 0.05 }, function edgeSlab(centre, slab) {
      // A few of the proud ones have a lit upper edge.
      if (!isFront || slab[2] < 0.5 || random() > 0.4) {
        return;
      }
      const start = new THREE.Vector3().copy(centre).addScaledVector(face.frame.up, slab[1] / 2 - 0.04).addScaledVector(face.frame.out, slab[2] / 2 + 0.03).addScaledVector(face.frame.right, -slab[0] / 2);
      const end = new THREE.Vector3().copy(start).addScaledVector(face.frame.right, slab[0] * (0.4 + random() * 0.6));
      glow.pushStrip(start, end, face.frame.up, 0.1, 0.5 + random() * 0.8, random() * 30, Math.floor(random() * 97));
    });
  }
  const leftFace = faces[3];
  const rightFace = faces[0];
  // The prow's own edge: a column of big stones from the milk to the peak,
  // so it stays one clean line, broken only by the joints.
  let climbed = 0;
  while (climbed < leftFace.height) {
    const tall = 0.7 + random() * 1.9;
    const share = Math.min(1, (climbed + tall / 2) / leftFace.height);
    const taper = 1 + (topShare - 1) * share;
    const wide = 0.9 + random() * 1.1;
    const across = (leftFace.width / 2) * taper + leftFace.lean * share - wide / 2 + 0.34;
    const centre = new THREE.Vector3().copy(leftFace.origin).addScaledVector(leftFace.frame.right, across).addScaledVector(leftFace.frame.up, climbed + tall / 2).addScaledVector(leftFace.frame.out, -0.25);
    writer.pushBox(centre, leftFace.frame, [wide, tall - 0.05, 1.2], PANEL_METRES, 0.95 + random() * 0.3, false);
    climbed = climbed + tall;
  }
  // Long slabs lying up the left face, as if pushed out of it.
  const shoulders = [[0.2, 0.36, 2.6, 7.5, 2.4], [0.42, 0.52, 2.2, 6.5, 2.0], [0.12, 0.6, 2.4, 5.0, 2.8], [0.5, 0.2, 1.8, 4.6, 1.5], [0.24, 0.12, 2.4, 5.2, 1.9], [0.4, 0.74, 1.4, 4.2, 1.8]];
  for (const shoulder of shoulders) {
    const taper = 1 + (topShare - 1) * shoulder[1];
    const centre = new THREE.Vector3().copy(leftFace.origin)
      .addScaledVector(leftFace.frame.right, (shoulder[0] - 0.5) * leftFace.width * taper + leftFace.lean * shoulder[1])
      .addScaledVector(leftFace.frame.up, shoulder[1] * leftFace.height);
    const block = { smallest: smallest * 0.9, shade: 1.05 };
    addArm(THREE, writer, context, centre, { right: leftFace.frame.up, up: leftFace.frame.right.clone().multiplyScalar(-1), out: leftFace.frame.out }, shoulder[3], shoulder[2], block);
  }
  // Two on the right face, so its edge is not a straight line either.
  for (const shoulder of [[0.72, 0.42, 2.2, 5.5], [0.8, 0.66, 1.6, 4.4]]) {
    const taper = 1 + (topShare - 1) * shoulder[1];
    const centre = new THREE.Vector3().copy(rightFace.origin)
      .addScaledVector(rightFace.frame.right, (shoulder[0] - 0.5) * rightFace.width * taper + rightFace.lean * shoulder[1])
      .addScaledVector(rightFace.frame.up, shoulder[1] * rightFace.height);
    addArm(THREE, writer, context, centre, { right: rightFace.frame.up, up: rightFace.frame.right.clone().multiplyScalar(-1), out: rightFace.frame.out }, shoulder[3], shoulder[2], { smallest, shade: 0.4 });
  }
  // The broken peak.
  for (const stone of [[0.2, 0, 2.2, 2.4], [-0.9, -0.9, 1.4, 3.1], [1.3, -0.5, 1.5, 1.6], [0.6, 1.0, 0.9, 1.5]]) {
    const centre = new THREE.Vector3(stone[0], height + stone[1], -PROW_DEPTH + 1 - random());
    writer.pushBox(centre, leftFace.frame, [stone[2], stone[3], stone[2]], PANEL_METRES, 0.85 + random() * 0.2, false);
  }
  const lines = countFor(quality, 1, 0.75, 0.5);
  addCircuits(THREE, glow, random, rightFace, { left: 0.08, right: 0.95, bottom: 0.03, top: 0.5 }, Math.round(30 * lines), 0.4, 0.09);
  addCircuits(THREE, glow, random, rightFace, { left: 0.03, right: 0.5, bottom: 0.4, top: 0.95 }, Math.round(9 * lines), 0.4, 0.08);
  for (const comb of [[0.56, 0.02, 5, 0.3], [0.78, 0.03, 5, 0.24], [0.36, 0.04, 3, 0.2], [0.55, 0.36, 4, 0.16]]) {
    addComb(THREE, glow, random, rightFace, comb[0], comb[1], Math.max(3, Math.round(comb[2] * lines)), comb[3]);
  }
  addCircuits(THREE, glow, random, leftFace, { left: 0.4, right: 0.97, bottom: 0.03, top: 0.6 }, Math.round(11 * lines), 0.4, 0.09);
  addCircuits(THREE, glow, random, leftFace, { left: 0.7, right: 0.98, bottom: 0.5, top: 0.95 }, Math.round(5 * lines), 0.4, 0.08);
}

// The crown: every arm and block, the great bent pipe on the right, and
// tiny lights scattered along them. Returns the ends of the arms, for the
// storm's arcs to jump between.
function addCrown(THREE, context, writer, glow) {
  const { random, quality } = context;
  const smallest = countFor(quality, 0.5, 0.75, 1.1);
  const share = PIXEL_METRES;
  const lampsEach = countFor(quality, 9, 7, 4);
  for (const arm of ARMS) {
    const depth = PROW_DEPTH + arm.behind;
    const from = pointInPicture(THREE, arm.from[0], arm.from[1], depth + 1.5);
    const to = pointInPicture(THREE, arm.to[0], arm.to[1], depth - 1.5);
    const direction = new THREE.Vector3().subVectors(to, from);
    const middle = new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5);
    const frame = frameAlong(THREE, direction, arm.roll);
    const thick = arm.thick * share * (depth / PROW_DEPTH);
    addArm(THREE, writer, context, middle, frame, direction.length(), thick, { smallest, shade: arm.shade });
    for (let lamp = 0; lamp < lampsEach; lamp += 1) {
      const start = new THREE.Vector3().copy(middle)
        .addScaledVector(frame.right, (random() - 0.5) * direction.length() * 0.9)
        .addScaledVector(frame.up, (random() - 0.5) * thick * 0.8)
        .addScaledVector(frame.out, thick * 0.72);
      const end = new THREE.Vector3().copy(start).addScaledVector(frame.right, 0.12 + random() * random() * 0.7);
      glow.pushStrip(start, end, frame.up, 0.1, 0.6 + random() * 1.2, random() * 30, Math.floor(random() * 97));
    }
  }
  for (const block of BLOCKS) {
    const depth = PROW_DEPTH + block.behind;
    const middle = pointInPicture(THREE, block.at[0], block.at[1], depth);
    const frame = frameAlong(THREE, new THREE.Vector3(Math.cos(block.lean), Math.sin(block.lean), 0.12), block.roll);
    addArm(THREE, writer, context, middle, frame, block.size[0] * share, block.size[1] * share, { smallest, shade: block.shade });
  }
}

// The bronze the whole structure is made of, veiled by the cavern's haze.
// `stain` is about how far up (metres) the lake has whitened it.
function bronzeMaterial(THREE, cavern, colour, cap, stain) {
  const material = new THREE.MeshStandardMaterial({ map: cavern.panelMap, color: colour, vertexColors: true, roughness: 0.62, metalness: 0.1 });
  // Dried milk: a pale, ragged stain where anything stands in the lake. And
  // the lake's own glow, which lights the lowest metres from below.
  material.onBeforeCompile = function addStain(shader) {
    shader.vertexShader = "varying float stainHeight;\n" + shader.vertexShader.replace(
      "#include <fog_vertex>",
      "#include <fog_vertex>\nstainHeight = (modelMatrix * vec4(transformed, 1.0)).y - (" + WATER_LEVEL.toFixed(2) + ");",
    );
    shader.fragmentShader = "varying float stainHeight;\nvec3 stainUplight;\n" + shader.fragmentShader.replace(
      "#include <color_fragment>",
      [
        "float stainEdge = 0.06 + sampledDiffuseColor.g * sampledDiffuseColor.g * " + stain.toFixed(2) + ";",
        "#include <color_fragment>",
        "stainUplight = diffuseColor.rgb * vec3(0.85, 0.8, 0.5) * exp(-max(stainHeight, 0.0) / " + (stain * 0.9).toFixed(2) + ");",
        "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.72, 0.6), 0.75 * (1.0 - smoothstep(stainEdge * 0.4, stainEdge, stainHeight)));",
      ].join("\n"),
    ).replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += stainUplight * 0.55;");
  };
  material.customProgramCacheKey = function cacheKey() {
    return "fishing-bronze-" + stain.toFixed(2);
  };
  return addCavernHaze(cavern, material, cap, 0.5);
}

// What the seams and small lights are drawn with. Slow pulses run along
// each line; as `charge` climbs in a storm the lines flare and stutter, each
// in its own time, and a strike lights them all.
function glowMaterial(THREE, cavern) {
  const material = new THREE.MeshBasicMaterial({ color: "#ffffff", vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = function addPulse(shader) {
    shader.uniforms.glowTime = cavern.time;
    shader.uniforms.glowCharge = cavern.charge;
    shader.uniforms.glowFlash = cavern.flash;
    shader.vertexShader = [
      "uniform float glowTime;",
      "uniform float glowCharge;",
      "uniform float glowFlash;",
      "varying float glowPower;",
    ].join("\n") + "\n" + shader.vertexShader.replace(
      "#include <fog_vertex>",
      [
        "#include <fog_vertex>",
        "float glowPulse = 0.72 + 0.4 * sin(uv.x * 0.5 - glowTime * 1.3 + uv.y * 2.4);",
        "float glowTick = floor(glowTime * (7.0 + mod(uv.y, 5.0)));",
        "float glowSpark = step(0.62, fract(sin(glowTick * 12.9898 + uv.y * 78.233) * 43758.5453));",
        "glowPower = glowPulse + glowCharge * (0.35 + glowSpark * 2.2) + glowFlash * 2.5;",
      ].join("\n"),
    );
    shader.fragmentShader = "varying float glowPower;\n" + shader.fragmentShader.replace(
      "#include <color_fragment>",
      "#include <color_fragment>\ndiffuseColor.rgb *= glowPower * vec3(1.5, 1.75, 1.6);",
    );
  };
  material.customProgramCacheKey = function cacheKey() {
    return "fishing-vex-glow";
  };
  return addCavernHaze(cavern, material, 0.3, 0);
}

// The great bent pipe that comes out of the right arms and dives into the
// milk, and a thinner one far left.
function addPipes(THREE, context, material) {
  const { group, quality } = context;
  const segments = countFor(quality, 40, 26, 16);
  const pipes = [
    { points: [[1660, 740], [1760, 850], [1850, 1000], [1865, 1150], [1825, 1260], [1790, 1340]], radius: 0.95, behind: -4 },
    { points: [[900, 900], [770, 980], [690, 1100], [660, 1230], [655, 1340]], radius: 0.4, behind: 4 },
  ];
  for (const pipe of pipes) {
    const points = [];
    for (const point of pipe.points) {
      points.push(pointInPicture(THREE, point[0], point[1], PROW_DEPTH + pipe.behind));
    }
    const geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments, pipe.radius, countFor(quality, 12, 9, 7), false);
    const count = geometry.getAttribute("position").count;
    const colours = new Float32Array(count * 3);
    for (let index = 0; index < count; index += 1) {
      // Darker bands where the pipe's lengths join.
      let light = 0.62;
      if (Math.floor(index / 13) % 5 === 0) {
        light = 0.36;
      }
      colours.fill(light, index * 3, index * 3 + 3);
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    group.add(new THREE.Mesh(geometry, material));
  }
}

// Builds the whole Vex structure: prow, crown, seams and pipes.
function addStructure(THREE, context, cavern) {
  const { group, random } = context;
  const writer = makeBoxWriter(THREE, random);
  const glow = makeGlowWriter(THREE);
  addProw(THREE, context, writer, glow);
  addCrown(THREE, context, writer, glow);
  const bronze = bronzeMaterial(THREE, cavern, "#c99b70", null, 5);
  group.add(new THREE.Mesh(writer.finish(), bronze));
  addPipes(THREE, context, bronze);
  group.add(new THREE.Mesh(glow.finish(), glowMaterial(THREE, cavern)));
}

/* ------------------------------------------------------------------ */
/* The cavern                                                           */
/* ------------------------------------------------------------------ */

// A sheet of points `columns` by `rows` as a geometry. `place(across, up,
// target)` puts the point for two shares (0 to 1) into `target`; the
// texture repeats `repeatAcross` by `repeatUp` times over it.
function sheetGeometry(THREE, columns, rows, repeatAcross, repeatUp, place) {
  const positions = new Float32Array((columns + 1) * (rows + 1) * 3);
  const uvs = new Float32Array((columns + 1) * (rows + 1) * 2);
  const indices = [];
  const target = new THREE.Vector3();
  let point = 0;
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      place(column / columns, row / rows, target);
      positions[point * 3] = target.x;
      positions[point * 3 + 1] = target.y;
      positions[point * 3 + 2] = target.z;
      uvs[point * 2] = (column / columns) * repeatAcross;
      uvs[point * 2 + 1] = (row / rows) * repeatUp;
      if (column < columns && row < rows) {
        const above = point + columns + 1;
        indices.push(point, point + 1, above + 1, point, above + 1, above);
      }
      point = point + 1;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// How far a fold of the rock stands out (0 to 1): broad ridges that lean
// over as they climb, with smaller ones on them.
function foldAt(along, up, seed) {
  const swept = along + up * 0.9 + (fractalNoise(along * 0.7, up * 1.3, seed + 4, 2) - 0.5) * 1.6;
  const broad = 1 - Math.abs(fractalNoise(swept * 1.1, up * 0.7, seed, 3) * 2 - 1);
  const small = 1 - Math.abs(fractalNoise(swept * 4.2, up * 1.7, seed + 9, 2) * 2 - 1);
  return broad * 0.75 + small * 0.25;
}

// The cavern: a far wall that curls over into the roof, and nearer walls of
// folded rock down both sides, the right one hanging out over the lake.
function addCavern(THREE, context, cavern) {
  const { group, settings, quality } = context;
  const strands = tilingTexture(THREE, canvasFor("strands", 512, 512, paintStrands));
  const seed = settings.seed;
  const farMaterial = addCavernHaze(cavern, new THREE.MeshLambertMaterial({ map: strands, color: "#a88c68", side: THREE.DoubleSide }), 0.84, 0.7);
  const columns = countFor(quality, 110, 64, 44);
  const rows = countFor(quality, 44, 26, 20);
  // The far wall and the roof, one sheet right over the player's head.
  const far = sheetGeometry(THREE, columns, rows, 5, 1.6, function place(across, up, target) {
    const angle = (across - 0.5) * 3.7;
    const climb = up * 1.45;
    const fold = foldAt(across * 13, up * 3, seed + 20);
    const reach = Math.pow(Math.cos(climb), 0.45) * (1 - fold * 0.16);
    target.set(Math.sin(angle) * 118 * reach, -4 + Math.sin(climb) * 84 * (1 - fold * 0.08), -34 - Math.cos(angle) * 150 * reach);
  });
  const farMesh = new THREE.Mesh(far, farMaterial);
  farMesh.renderOrder = -6;
  group.add(farMesh);
  // The near walls. Each follows a line on the ground (x, z), and leans in
  // over the lake by `lean` metres at the top.
  const nearMaterial = addCavernHaze(cavern, new THREE.MeshLambertMaterial({ map: strands, color: "#7f6b55", side: THREE.DoubleSide }), 0.66, 0.75);
  const walls = [
    { path: [[-46, -8], [-50, -38], [-53, -66], [-70, -96], [-98, -118]], lean: 15, height: 62, depth: 17, seed: 31 },
    { path: [[42, -6], [45, -34], [49, -60], [58, -88], [92, -112]], lean: 30, height: 56, depth: 19, seed: 47 },
  ];
  const wallColumns = countFor(quality, 90, 60, 36);
  const wallRows = countFor(quality, 36, 26, 18);
  for (const wall of walls) {
    const points = [];
    for (const point of wall.path) {
      points.push(new THREE.Vector3(point[0], 0, point[1]));
    }
    const curve = new THREE.CatmullRomCurve3(points);
    const spot = new THREE.Vector3();
    const inward = -Math.sign(wall.path[0][0]);
    const geometry = sheetGeometry(THREE, wallColumns, wallRows, 5, 1.5, function place(across, up, target) {
      curve.getPoint(across, spot);
      const fold = foldAt(across * 8, up * 2.4, seed + wall.seed);
      const overhang = Math.pow(up, 1.7) * wall.lean;
      // A foot of scree spreading into the milk.
      const foot = (1 - smoothStep(0, 0.09, up)) * 5 * fold;
      const reach = (fold - 0.3) * wall.depth * (0.55 + up * 0.6) + overhang + foot;
      target.set(spot.x + inward * reach, -2 + up * wall.height, spot.z + (fold - 0.5) * 6);
    });
    const mesh = new THREE.Mesh(geometry, nearMaterial);
    mesh.renderOrder = -4;
    group.add(mesh);
  }
}

// Low shelves of rock and broken Vex pillars standing in the milk, out past
// the play lane and along the walls' feet.
function addShelves(THREE, context, cavern) {
  const { group, random, settings, quality } = context;
  const detail = countFor(quality, 5, 4, 3);
  const shelfStone = makeStoneMaterial(THREE, { map: context.textures.rock, mossMap: context.textures.moss, mossAmount: 0, mossStart: 1, scale: 0.16, strata: 0.2, wetBand: 1, colour: "#a89880", roughness: 0.85, isLow: quality === "low" }, context.wetness);
  addCavernHaze(cavern, shelfStone.material, 0.62, 0.55);
  const shelves = [];
  const spots = [[-27, -58, 7, 0.9], [-36, -70, 9, 1.4], [-20, -72, 5, 0.6], [24, -64, 7, 0.8], [35, -56, 8, 1.3], [33, -76, 10, 1.6], [-33, -40, 5, 1.1], [31, -38, 5, 1.2], [-46, -84, 12, 2.6], [48, -90, 12, 2.4], [-19, -30, 2.6, 0.5], [22, -33, 3, 0.6]];
  for (const spot of spots) {
    shelves.push({ x: spot[0], y: WATER_LEVEL - 0.15, z: spot[1], sx: spot[2], sy: spot[3], sz: spot[2] * (0.4 + random() * 0.3), rotation: (random() - 0.5) * 0.8 });
  }
  placeMany(THREE, group, makeMesaGeometry(THREE, settings.seed + 21, detail), shelfStone.material, shelves);
}

/* ------------------------------------------------------------------ */
/* Lights, falling milk and mist                                        */
/* ------------------------------------------------------------------ */

// Upright squares facing the player, joined into one geometry. Each is
// { point, width, height, colour [red, green, blue], alpha, uv [left,
// bottom, right, top] }.
function facingQuads(THREE, quads) {
  const positions = [];
  const colours = [];
  const uvs = [];
  const indices = [];
  for (const quad of quads) {
    const first = positions.length / 3;
    for (const corner of [[-1, -1, 0, 1], [1, -1, 2, 1], [1, 1, 2, 3], [-1, 1, 0, 3]]) {
      positions.push(quad.point.x + (corner[0] * quad.width) / 2, quad.point.y + (corner[1] * quad.height) / 2, quad.point.z);
      colours.push(quad.colour[0], quad.colour[1], quad.colour[2], quad.alpha);
      uvs.push(quad.uv[corner[2]], quad.uv[corner[3]]);
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 4));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

const WHOLE_TEXTURE = [0, 0, 1, 1];

// The bright white-cyan lights on the arms (in the reference picture's
// pixels: across, down, size in metres, how bright, how much further out than
// the prow's middle), and the one big lamp low on the left that lights the
// haze round it.
function addLamps(THREE, context, cavern) {
  const { group } = context;
  const texture = new THREE.CanvasTexture(canvasFor("flare", 128, 128, paintFlare));
  texture.colorSpace = THREE.SRGBColorSpace;
  const lamps = [
    [526, 686, 4.2, 0.9, 4], [908, 848, 7.5, 1.5, -7], [1080, 446, 3.6, 0.8, 1], [800, 692, 2.6, 0.6, -3], [1404, 608, 4.2, 0.9, -9],
    [1560, 768, 5.2, 1.2, 0], [1742, 598, 3.8, 0.8, 4], [1868, 532, 4.0, 0.9, 4], [1878, 585, 4.0, 0.9, 4], [946, 230, 2.6, 0.5, 6],
    [432, 590, 2.4, 0.5, 4], [1688, 934, 2.6, 0.6, 10], [1950, 690, 2.4, 0.5, 8], [2050, 620, 2.4, 0.5, 14],
  ];
  const quads = [];
  for (const lamp of lamps) {
    const bright = lamp[3];
    quads.push({ point: pointInPicture(THREE, lamp[0], lamp[1], PROW_DEPTH + lamp[4]), width: lamp[2], height: lamp[2] * 1.25, colour: [bright, bright, bright], alpha: 1, uv: WHOLE_TEXTURE });
  }
  const material = new THREE.MeshBasicMaterial({ map: texture, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(facingQuads(THREE, quads), material);
  mesh.renderOrder = 3;
  group.add(mesh);
  cavern.lampMaterial = material;
}

// The shimmering threads by the prow's feet and the milk running off the
// arms' ends and the slabs' edges into the lake.
function addFalls(THREE, context, cavern) {
  const { group, random } = context;
  const texture = tilingTexture(THREE, canvasFor("curtain", 256, 256, paintCurtain));
  const quads = [];
  // Shimmer: [across, top, bottom, width in metres, bright, behind].
  for (const curtain of [[755, 930, 1310, 5.6, 0.95, -2], [690, 1030, 1310, 4.4, 0.8, -4], [830, 1080, 1310, 3.4, 0.7, -8], [1945, 1000, 1290, 5.2, 0.7, 2], [2105, 1110, 1300, 2.4, 0.9, -2]]) {
    const depth = PROW_DEPTH + curtain[5];
    const top = pointInPicture(THREE, curtain[0], curtain[1], depth);
    const bottom = pointInPicture(THREE, curtain[0], curtain[2], depth);
    const height = top.y - bottom.y;
    const start = random();
    quads.push({ point: top.add(bottom).multiplyScalar(0.5), width: curtain[3], height, colour: [curtain[4], curtain[4], curtain[4]], alpha: 1, uv: [0, start, 0.5, start + height / 9] });
  }
  // Milk: thin streams, the same way.
  for (const stream of [[560, 1150, 1310, 1.3, 0.55, 6], [610, 800, 1310, 0.8, 0.35, 0], [420, 1040, 1300, 0.9, 0.4, 6], [1125, 1190, 1315, 1.1, 0.7, -13], [985, 1230, 1310, 1.4, 0.7, -11], [1440, 1150, 1315, 1.0, 0.8, -12.5], [1555, 1090, 1310, 1.5, 0.7, -9.5], [1660, 1150, 1310, 1.2, 0.6, -7], [1560, 880, 1300, 0.7, 0.3, -9], [2085, 1110, 1310, 1.6, 0.5, 6], [1980, 980, 1310, 0.8, 0.3, 8]]) {
    const depth = PROW_DEPTH + stream[5];
    const top = pointInPicture(THREE, stream[0], stream[1], depth);
    const bottom = pointInPicture(THREE, stream[0], stream[2], depth);
    const height = top.y - bottom.y;
    const start = random();
    quads.push({ point: top.add(bottom).multiplyScalar(0.5), width: stream[3], height, colour: [stream[4], stream[4], stream[4]], alpha: 1, uv: [0.52, start, 0.98, start + height / 14] });
  }
  const material = new THREE.MeshBasicMaterial({ map: texture, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(facingQuads(THREE, quads), material);
  mesh.renderOrder = 2;
  group.add(mesh);
  cavern.fallMaterial = material;
  cavern.fallTexture = texture;
}

// Soft light and vapour: the pale green glow in the haze behind the left
// arms, and the milk's breath curling round the prow's foot.
function addVapour(THREE, context, cavern) {
  const { group, kit, random, quality } = context;
  const quads = [];
  const green = [0.52, 0.72, 0.5];
  quads.push({ point: new THREE.Vector3(-26, 4, -132), width: 92, height: 42, colour: green, alpha: 0.5, uv: WHOLE_TEXTURE });
  quads.push({ point: new THREE.Vector3(30, 2, -132), width: 70, height: 28, colour: green, alpha: 0.32, uv: WHOLE_TEXTURE });
  quads.push({ point: pointInPicture(THREE, 890, 940, PROW_DEPTH - 6), width: 11, height: 13, colour: [0.42, 0.75, 0.66], alpha: 0.42, uv: WHOLE_TEXTURE });
  const breaths = countFor(quality, 15, 11, 7);
  for (let breath = 0; breath < breaths; breath += 1) {
    // Along both of the prow's front edges, from the left corner round.
    const along = (breath / (breaths - 1)) * 2 - 1;
    const point = new THREE.Vector3(along * 15.4, WATER_LEVEL + 0.35, -PROW_DEPTH + 12 - Math.abs(along) * 15);
    const size = 3 + random() * 2.6;
    quads.push({ point, width: size * 1.5, height: size * 0.75, colour: [0.86, 0.97, 0.86], alpha: 0.5 + random() * 0.3, uv: WHOLE_TEXTURE });
  }
  const material = new THREE.MeshBasicMaterial({ map: kit.puff(12), vertexColors: true, transparent: true, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(facingQuads(THREE, quads), material);
  mesh.renderOrder = 1;
  group.add(mesh);
  cavern.vapourMaterial = material;
  context.extras.mist = addMist(THREE, context, [
    { colour: "#cfe6c4", opacity: 0.2, height: 0.35, nearZ: -14, farZ: -84, width: 150, speed: 0.8 },
    { colour: "#b4cfa4", opacity: 0.2, height: 3.2, nearZ: -48, farZ: -150, width: 220, speed: 1.3 },
  ]);
}

/* ------------------------------------------------------------------ */
/* Electricity                                                          */
/* ------------------------------------------------------------------ */

// The arcs, end to end in the reference picture's pixels, with how far they
// sag or bow. The first three are strikes; the rest small crackles.
const ARCS = [
  { from: [745, 90], to: [1690, 200], bow: 90, width: 0.5 },
  { from: [400, 540], to: [1300, 370], bow: -120, width: 0.5 },
  { from: [1300, 370], to: [2150, 570], bow: 130, width: 0.5 },
  { from: [900, 850], to: [650, 1290], bow: 40, width: 0.2 },
  { from: [1560, 770], to: [1880, 560], bow: 60, width: 0.2 },
  { from: [1080, 446], to: [1300, 620], bow: -40, width: 0.2 },
  { from: [2090, 1080], to: [1960, 1300], bow: 30, width: 0.2 },
];
const STRIKE_COUNT = 3;

// One jagged arc as flat ribbons facing the player: a main channel and a few
// forks, white-hot in the core and cyan in the wide faint band round it.
function arcGeometry(THREE, random, arc) {
  const positions = [];
  const colours = [];
  const indices = [];
  const depth = PROW_DEPTH - 12;

  // Adds a ribbon `width` metres wide through `points`.
  function pushRibbon(points, width, colour) {
    for (let index = 0; index < points.length; index += 1) {
      const before = points[Math.max(0, index - 1)];
      const after = points[Math.min(points.length - 1, index + 1)];
      const length = Math.max(0.001, Math.hypot(after.x - before.x, after.y - before.y));
      const sideX = -(after.y - before.y) / length;
      const sideY = (after.x - before.x) / length;
      const taper = 0.35 + 0.65 * Math.sin((Math.PI * (index + 0.5)) / points.length);
      const first = positions.length / 3;
      for (const side of [-1, 0, 1]) {
        positions.push(points[index].x + (sideX * side * width * taper) / 2, points[index].y + (sideY * side * width * taper) / 2, points[index].z);
        let light = 0;
        if (side === 0) {
          light = 1;
        }
        colours.push(colour[0] * light, colour[1] * light, colour[2] * light);
      }
      if (index < points.length - 1) {
        indices.push(first, first + 1, first + 4, first, first + 4, first + 3, first + 1, first + 2, first + 5, first + 1, first + 5, first + 4);
      }
    }
  }

  // A jagged line between two places: halved again and again, each new
  // middle knocked aside less than the last.
  function jaggedLine(start, end, sway, splits) {
    let points = [start, end];
    let knock = sway;
    for (let split = 0; split < splits; split += 1) {
      const next = [points[0]];
      for (let index = 1; index < points.length; index += 1) {
        const middle = new THREE.Vector3().addVectors(points[index - 1], points[index]).multiplyScalar(0.5);
        middle.x = middle.x + (random() - 0.5) * knock;
        middle.y = middle.y + (random() - 0.5) * knock;
        next.push(middle, points[index]);
      }
      points = next;
      knock = knock * 0.55;
    }
    return points;
  }

  const start = pointInPicture(THREE, arc.from[0], arc.from[1], depth);
  const end = pointInPicture(THREE, arc.to[0], arc.to[1], depth);
  const middle = pointInPicture(THREE, (arc.from[0] + arc.to[0]) / 2, (arc.from[1] + arc.to[1]) / 2 + arc.bow, depth);
  const reach = start.distanceTo(end);
  const main = jaggedLine(start, middle, reach * 0.16, 4).concat(jaggedLine(middle, end, reach * 0.16, 4).slice(1));
  const channels = [{ points: main, width: arc.width }];
  for (let fork = 0; fork < 4; fork += 1) {
    const root = main[3 + Math.floor(random() * (main.length - 6))];
    const tip = new THREE.Vector3(root.x + (random() - 0.5) * reach * 0.35, root.y + (random() - 0.65) * reach * 0.3, root.z);
    channels.push({ points: jaggedLine(root, tip, reach * 0.09, 3), width: arc.width * 0.45 });
  }
  for (const channel of channels) {
    pushRibbon(channel.points, channel.width * 5, [0.07, 0.24, 0.26]);
    pushRibbon(channel.points, channel.width, [2.4, 3.0, 3.0]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

// Builds every arc once, hidden. Returns { strikes, crackles }: lists of
// { mesh, material }.
function addArcs(THREE, context) {
  const { group, random } = context;
  const strikes = [];
  const crackles = [];
  for (let index = 0; index < ARCS.length; index += 1) {
    const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(arcGeometry(THREE, random, ARCS[index]), material);
    mesh.visible = false;
    mesh.renderOrder = 4;
    group.add(mesh);
    if (index < STRIKE_COUNT) {
      strikes.push({ mesh, material });
    } else {
      crackles.push({ mesh, material });
    }
  }
  return { strikes, crackles };
}

// A repeatable number from 0 to 1 for a whole number.
function hashNumber(value) {
  const wave = Math.sin(value * 127.1 + 11.7) * 43758.5453;
  return wave - Math.floor(wave);
}

/* ------------------------------------------------------------------ */
/* The ledge                                                            */
/* ------------------------------------------------------------------ */

// One Vex pillar or fallen block: stones stacked a little askew, each a dark
// core with plates on the three sides that show and on top, and a glowing
// line or two. `block`: [x, z, across, tall, turn, stones].
function addPillar(THREE, context, writer, glow, block) {
  const { random, terrain } = context;
  const ground = Math.max(terrain.heightAt(block[0], block[1]), WATER_LEVEL - 0.35) - 0.12;
  const metres = 1.5 + block[3] * 0.6;
  const euler = new THREE.Euler();
  let bottom = ground;
  for (let stone = 0; stone < block[5]; stone += 1) {
    const share = stone / block[5];
    const tall = (block[3] / block[5]) * (0.75 + random() * 0.5);
    const wide = block[2] * (1 - share * 0.22) * (0.88 + random() * 0.24);
    const thick = wide * (0.8 + random() * 0.3);
    euler.set((random() - 0.5) * 0.05, block[4] + (random() - 0.5) * 0.12, (random() - 0.5) * 0.07);
    const right = new THREE.Vector3(1, 0, 0).applyEuler(euler);
    const up = new THREE.Vector3(0, 1, 0).applyEuler(euler);
    const out = new THREE.Vector3(0, 0, 1).applyEuler(euler);
    const middle = new THREE.Vector3(block[0] + (random() - 0.5) * wide * 0.16, bottom + tall / 2, block[1] + (random() - 0.5) * wide * 0.16);
    writer.pushBox(middle, { right, up, out }, [wide, tall, thick], metres, 0.32, false);
    const cover = { smallest: Math.max(0.13, wide * 0.17), proud: 0.03 + wide * 0.085, proudShare: 0.22, metres, shade: 0.62, gap: 0.01 };
    const sides = [
      { right, up, out, width: wide, height: tall, reach: thick / 2 },
      { right: out.clone().multiplyScalar(-1), up, out: right, width: thick, height: tall, reach: wide / 2 },
      { right: out, up, out: right.clone().multiplyScalar(-1), width: thick, height: tall, reach: wide / 2 },
      { right, up: out.clone().multiplyScalar(-1), out: up, width: wide, height: thick, reach: tall / 2 },
    ];
    for (const side of sides) {
      const origin = new THREE.Vector3().copy(middle).addScaledVector(side.up, -side.height / 2).addScaledVector(side.out, side.reach);
      const face = { origin, frame: { right: side.right, up: side.up, out: side.out }, width: side.width, height: side.height, topShare: 1, lean: 0 };
      coverWithSlabs(THREE, writer, random, face, cover);
      // None on the side turned away from the middle: seen edge on, it would
      // float beside the pillar like a gap in the stone.
      const isTurnedAway = side.out.x * Math.sign(block[0]) > 0.4;
      if (random() < 0.6 && !isTurnedAway) {
        addCircuits(THREE, glow, random, face, { left: 0.1, right: 0.9, bottom: 0.1, top: 0.9, stride: 3.2 }, 1, cover.proud * 0.4, 0.008 + wide * 0.012);
      }
    }
    bottom = bottom + tall * 0.98;
  }
  if (ground > WATER_LEVEL) {
    terrain.darkenAround(block[0], block[1], block[2] * 0.9, 0.5);
  }
}

// The soft dark shade on the milk round the foot of whatever stands in it, so
// nothing seems to hover over so pale a lake.
function addWaterShades(THREE, context, shades) {
  const { group, kit } = context;
  const disc = new THREE.PlaneGeometry(1, 1);
  disc.rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({ map: kit.puff(12), color: "#37463a", transparent: true, opacity: 0.9, depthWrite: false, fog: false });
  placeMany(THREE, group, disc, material, shades).renderOrder = 1;
}

// Where the player stands: a floor of broken, stepped rock over the bank, and
// blocks of Vex stone, low by the beach and taller off to the sides. Returns
// the rock's material, for the weather.
function addLedge(THREE, context, cavern) {
  const { group, random, quality, terrain, settings } = context;
  const ledgeSize = countFor(quality, 512, 512, 256);
  const ledgeMap = tilingTexture(THREE, canvasFor("ledge-" + ledgeSize, ledgeSize, ledgeSize, paintLedge));
  ledgeMap.anisotropy = countFor(quality, 4, 2, 1);
  const ledgeStone = makeStoneMaterial(THREE, { map: ledgeMap, mossMap: context.textures.moss, mossAmount: 0, mossStart: 1, scale: 0.5, strata: 0, wetBand: 1, colour: "#958f86", roughness: 0.82, isLow: quality === "low" }, context.wetness);
  // The milk's glow fills its shadows a little.
  ledgeStone.material.emissive.set("#12160f");
  // The stone reads its map through a uniform, so nothing else frees it.
  ledgeStone.material.addEventListener("dispose", function freeMap() {
    ledgeMap.dispose();
  });
  // The rock floor: terraces of broken plates, almost level where the
  // player stands and the fish lands, stepping up off to the sides, and
  // slipping under the wet beach at the front.
  const floor = sheetGeometry(THREE, countFor(quality, 150, 100, 64), countFor(quality, 44, 32, 22), 1, 1, function place(across, up, target) {
    const wide = across * 2 - 1;
    const pointX = 15 * wide * (0.6 + 0.4 * Math.abs(wide));
    const pointZ = 1.4 - up * 4.9;
    const broad = fractalNoise(pointX * 0.75 + 30, pointZ * 0.75 + 30, settings.seed + 40, 3) * 5;
    const level = Math.floor(broad) + smoothStep(0.72, 1, broad - Math.floor(broad));
    const grain = fractalNoise(pointX * 5, pointZ * 5, settings.seed + 41, 2);
    // Level all along the strip where anybody's fish can land.
    const landing = (1 - smoothStep(5.4, 6.6, Math.abs(pointX))) * smoothStep(-3.2, -2.8, pointZ) * (1 - smoothStep(-1.5, -1.1, pointZ));
    const aside = smoothStep(1.6, 4.2, Math.abs(pointX)) * (1 - landing);
    const beach = smoothStep(-3.4, -2.6, pointZ);
    const rise = ((level - 0.8) * (0.012 + 0.11 * aside) + grain * (0.012 + 0.05 * aside)) * beach;
    target.set(pointX, terrain.heightAt(pointX, pointZ) + rise + 0.006 - 0.05 * (1 - beach), pointZ);
  });
  const floorMesh = new THREE.Mesh(floor, ledgeStone.material);
  floorMesh.receiveShadow = true;
  group.add(floorMesh);
  const plates = [];
  const pebbles = [];
  const shades = [];
  const spots = pickSpots(random, countFor(quality, 190, 120, 60), { minimumX: -10, maximumX: 10, nearZ: -0.4, farZ: -3.5 }, function onBank(pointX, pointZ) {
    return !isInFishStrip(pointX, pointZ) && Math.abs(pointX) > 1;
  });
  for (const spot of spots) {
    let size = 0.02 + Math.pow(random(), 4) * 0.5;
    if (Math.abs(spot.x) < 4) {
      // Nothing big enough to hide the water's edge where the line goes out.
      size = Math.min(size, 0.26);
    }
    if (isInLandingStrip(spot.x, spot.z)) {
      size = Math.min(size, 0.05);
    }
    if (size < 0.13) {
      pebbles.push({ x: spot.x, y: terrain.heightAt(spot.x, spot.z) + size * 0.15, z: spot.z, sx: size * (1 + random() * 0.7), sy: size * (0.5 + random() * 0.4), sz: size, rotation: random() * 6.3, colour: shadeColour(THREE, 0.8 + random() * 0.6) });
      continue;
    }
    const thick = 0.04 + size * 0.2;
    plates.push({ x: spot.x, y: terrain.heightAt(spot.x, spot.z) + thick * 0.35, z: spot.z, sx: size * (1 + random() * 0.6), sy: thick, sz: size * (0.7 + random() * 0.4), rotation: random() * 6.3, tiltX: (random() - 0.5) * 0.3, tiltZ: (random() - 0.5) * 0.3 });
  }
  // Boulders on the shores to each side and a few in the shallows.
  const shoreSpots = pickSpots(random, countFor(quality, 26, 18, 10), { minimumX: -24, maximumX: 24, nearZ: -2, farZ: -16 }, function onShore(pointX, pointZ) {
    const distance = terrain.shoreDistance(pointX, pointZ);
    return distance > -3 && distance < 4 && Math.abs(pointX) > 8;
  });
  for (const spot of shoreSpots) {
    const size = 0.3 + random() * random() * 1.3;
    if (terrain.shoreDistance(spot.x, spot.z) < 0.3) {
      shades.push({ x: spot.x, y: WATER_LEVEL + 0.03, z: spot.z, scale: size * 4.2, rotation: 0 });
    }
    plates.push({ x: spot.x, y: Math.max(terrain.heightAt(spot.x, spot.z), WATER_LEVEL - 0.1) - size * 0.08, z: spot.z, sx: size * (1 + random() * 0.5), sy: size * (0.4 + random() * 0.4), sz: size, rotation: random() * 6.3, tiltX: (random() - 0.5) * 0.4, tiltZ: (random() - 0.5) * 0.4 });
  }
  const plateMesh = placeMany(THREE, group, makeMesaGeometry(THREE, settings.seed + 5, countFor(quality, 3, 2, 2)), ledgeStone.material, plates);
  plateMesh.castShadow = true;
  plateMesh.receiveShadow = true;
  placeMany(THREE, group, makeRockGeometry(THREE, settings.seed + 9, 1, 0.8), ledgeStone.material, pebbles).receiveShadow = true;
  // Vex pillars and fallen blocks: [x, z, across, tall, turn, stones].
  const writer = makeBoxWriter(THREE, random);
  const glow = makeGlowWriter(THREE);
  const blocks = [
    [-4.1, -3.2, 1.1, 0.3, 0.3, 1], [-5.3, -2.7, 0.8, 0.55, -0.2, 1], [4.7, -3.1, 1.2, 0.32, -0.25, 1], [6.1, -2.7, 0.8, 0.6, 0.4, 1],
    [-9.6, -9.4, 1.3, 2.5, 0.35, 3], [-8.1, -7.6, 0.9, 0.9, -0.3, 2], [11.0, -10.2, 1.4, 3.0, -0.35, 3], [9.2, -8.0, 0.9, 0.8, 0.4, 2],
    [-24, -45, 2.6, 6.6, 0.4, 5], [23, -42, 2.8, 4.4, -0.5, 4], [28.5, -50, 2.2, 2.6, 0.3, 3], [-17, -56, 2.2, 1.8, 0.6, 2],
  ];
  for (const block of blocks) {
    addPillar(THREE, context, writer, glow, block);
    if (terrain.heightAt(block[0], block[1]) < WATER_LEVEL) {
      shades.push({ x: block[0], y: WATER_LEVEL + 0.03, z: block[1], scale: block[2] * 3.6, rotation: 0 });
    }
  }
  addWaterShades(THREE, context, shades);
  const mesh = new THREE.Mesh(writer.finish(), bronzeMaterial(THREE, cavern, "#a8917a", 0.6, 0.6));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  group.add(new THREE.Mesh(glow.finish(), glowMaterial(THREE, cavern)));
  return ledgeStone.material;
}

/* ------------------------------------------------------------------ */
/* The pond                                                             */
/* ------------------------------------------------------------------ */

// Builds the Well of Infinitude into `context.group`.
export function build(THREE, context) {
  context.sky.mesh.visible = false;
  // What every material here shares: the haze's tints (shares of the fog's
  // colour), the clock, how charged a storm has the seams, and a strike.
  const cavern = {
    hazeAmber: { value: new THREE.Vector3(AMBER_TINT[0], AMBER_TINT[1], AMBER_TINT[2]) },
    hazeDark: { value: new THREE.Vector3(0.2, 0.1, 0.055) },
    hazeFlash: { value: 0 },
    time: { value: 0 },
    charge: { value: 0 },
    flash: { value: 0 },
    structureCap: { value: STRUCTURE_CAP },
    panelMap: tilingTexture(THREE, canvasFor("panels", 512, 512, paintPanels)),
  };
  cavern.panelMap.anisotropy = countFor(context.quality, 4, 2, 1);
  addCavern(THREE, context, cavern);
  addStructure(THREE, context, cavern);
  addShelves(THREE, context, cavern);
  addVapour(THREE, context, cavern);
  addFalls(THREE, context, cavern);
  addLamps(THREE, context, cavern);
  const ledge = addLedge(THREE, context, cavern);
  const ledgeColour = ledge.color.clone();
  const ground = context.terrain.mesh.material[0];
  const arcs = addArcs(THREE, context);
  // The milk is a lamp of its own: it lights the ledge, the rocks and
  // whatever is reeled in. (Low does without: every light costs each pixel.)
  const milkLight = new THREE.PointLight("#cdf0d6", 0, 13, 1.4);
  milkLight.position.set(0, 1.1, -5.6);
  if (context.quality !== "low") {
    context.group.add(milkLight);
  }
  // Without tone mapping at the end, added light is a good deal harsher.
  let fallStrength = 1;
  if (!context.isToneMappedLater) {
    fallStrength = 0.5;
  }
  let clock = 0;
  let storminess = 0;
  let strikeNumber = 0;
  let isStriking = false;

  // Runs the milk down, pulses the seams and picks the storm's small arcs.
  context.extras.animate = function animate(clockSeconds) {
    clock = clockSeconds;
    cavern.time.value = clockSeconds;
    cavern.fallTexture.offset.y = (clockSeconds * 0.22) % 1;
    const tick = Math.floor(clockSeconds * 11);
    for (let index = 0; index < arcs.crackles.length; index += 1) {
      const crackle = arcs.crackles[index];
      // Each has its own second or so of life, now and then, and stutters.
      const isAwake = hashNumber(Math.floor(clockSeconds * 1.6 + index * 0.37) + index * 31) < 0.4 * storminess;
      crackle.mesh.visible = clockSeconds > 0 && isAwake && hashNumber(tick + index * 17) < 0.6;
      crackle.material.opacity = 0.4 + 0.6 * hashNumber(tick * 3 + index);
    }
  };

  // Charges the structure in a storm, and turns a strike into an arc
  // between its arms: a new one each time, stuttering as it fades.
  context.extras.setWeather = function setWeather(look) {
    storminess = look.storminess;
    const glow = Math.min(1.4, look.lightningGlow);
    cavern.charge.value = look.storminess * 0.8 + look.wetness * 0.1;
    cavern.flash.value = glow;
    cavern.hazeFlash.value = glow * 0.55;
    // The rain's haze is paler behind the structure and thinner over it.
    const pale = 1 + 0.6 * look.cloudiness;
    cavern.hazeAmber.value.set(AMBER_TINT[0] * pale, AMBER_TINT[1] * pale, AMBER_TINT[2] * pale);
    cavern.structureCap.value = STRUCTURE_CAP - 0.22 * look.cloudiness;
    if (glow > 0.02 && !isStriking) {
      isStriking = true;
      strikeNumber = strikeNumber + 1;
    } else if (glow <= 0.02) {
      isStriking = false;
    }
    for (let index = 0; index < arcs.strikes.length; index += 1) {
      const strike = arcs.strikes[index];
      const isChosen = isStriking && (strikeNumber % arcs.strikes.length === index || (glow > 0.8 && (strikeNumber + 1) % arcs.strikes.length === index));
      strike.mesh.visible = isChosen;
      if (isChosen) {
        strike.material.opacity = Math.min(1, glow * (0.8 + 0.4 * hashNumber(Math.floor(clock * 24) + index)));
      }
    }
    // The lake lights the ledge from below whatever the haze does, so wet
    // rock and mud never sink into black.
    const lift = 1 + 1.1 * look.cloudiness;
    ledge.color.copy(ledgeColour).multiplyScalar(lift);
    ground.color.setScalar(lift);
    // Nearly out in the wet, where it would shine off the ledge like a torch.
    milkLight.intensity = 9 * (1 - 0.93 * look.wetness);
    cavern.lampMaterial.opacity = Math.min(1, 0.85 + 0.15 * look.storminess);
    // More milk comes down when it rains here.
    const bright = (0.75 + 0.25 * look.wetness + 0.5 * glow) * fallStrength;
    cavern.fallMaterial.color.setRGB(bright, bright, bright);
    const dim = 1 - 0.35 * look.cloudiness;
    cavern.vapourMaterial.color.setRGB(dim, dim, dim);
  };
}
