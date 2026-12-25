// Explore: what stands far off round the Miasma: the sky with its glow, its
// dark webs and (from high up) the eclipse and the orange evening under it, the
// black pyramids with their orange streaks, the needle mesas, the pale castle
// and the swamp that goes on in the mist.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { countFor } from "../../fishing/scene-parts.js";
import { joinGeometries } from "../../fishing/scene-plants.js";
import { CLEAR_AIR, hazeFarOff, makeFarTreeTexture } from "./throne-world-around-look.js";
import { makeMesa } from "./throne-world-around-rock.js";

const FULL_TURN = Math.PI * 2;
// The map's middle, which far things stand round.
const MIDDLE = [0, -35];

// A place `away` metres from the raft, `degrees` to the right of straight out
// over the lake.
function placeAt(degrees, away) {
  const angle = (degrees / 360) * FULL_TURN;
  return [Math.sin(angle) * away, -Math.cos(angle) * away];
}

/* ------------------------------------------------------------------ */
/* The sky                                                              */
/* ------------------------------------------------------------------ */

// The sky's picture covers this many degrees up from the horizon.
const SKY_DEGREES = 90;

// Soft blots of colour on the sky: [degrees to the right, degrees up, width,
// height (half sizes in degrees), [red, green, blue], strength].
const LOW_SKY = [
  [150, 62, 130, 58, [58, 66, 44], 0.85],
  [-120, 60, 80, 56, [58, 66, 44], 0.8],
  [170, 6, 130, 30, [104, 130, 84], 0.75],
  [140, 26, 34, 20, [116, 142, 96], 0.5],
  [-62, 34, 60, 42, [70, 78, 54], 0.7],
  [-22, 16, 30, 24, [104, 118, 84], 0.6],
  [28, 40, 62, 46, [116, 136, 98], 0.55],
  [27, 19, 38, 25, [146, 172, 126], 0.72],
  [44, 14, 20, 17, [140, 162, 116], 0.55],
  [24, 21, 15, 10, [200, 222, 188], 0.72],
  [27, 38, 12, 22, [170, 196, 152], 0.35],
  [88, 34, 34, 40, [62, 72, 46], 0.8],
];
const HIGH_SKY = [
  [150, 50, 130, 56, [66, 78, 42], 0.75],
  [-110, 42, 80, 50, [62, 76, 40], 0.75],
  [170, 8, 130, 24, [124, 128, 78], 0.7],
  [0, 40, 120, 44, [84, 112, 54], 0.75],
  // The great glowing folds left of the eclipse, dark murk between.
  [-24, 32, 11, 27, [170, 216, 130], 0.95],
  [-17, 44, 20, 16, [148, 194, 112], 0.75],
  [-40, 34, 11, 22, [54, 66, 32], 0.7],
  [-10, 15, 28, 8, [48, 58, 28], 0.85],
  [-6, 38, 7, 18, [58, 74, 34], 0.75],
  // The glow right of it, and the white light that breaks in there.
  [20, 27, 20, 16, [178, 222, 146], 0.95],
  [34, 20, 22, 12, [118, 158, 88], 0.8],
  [66, 38, 30, 9, [222, 236, 212], 0.9],
  [44, 32, 24, 7, [204, 230, 184], 0.8],
  [54, 18, 26, 8, [54, 66, 34], 0.85],
  [2, 28, 9, 9, [30, 38, 18], 0.95],
];

// Where the eclipse stands: degrees to the right, degrees up.
const ECLIPSE = [4, 29];

// The low orange light of the evening: bright, torn bands along the horizon.
// Returns { orange (0 to 1), light } for a place in the sky.
function eveningAt(right, up, bend) {
  const span = 0.3 + 0.7 * smoothStep(95, 50, Math.abs(right - 14));
  const reach = 12.5 + 5 * smoothStep(20, 60, right);
  const evening = smoothStep(reach, reach - 7, up + bend * 5) * span;
  const streaky = fractalNoise(right * 0.035 + 5, up * 0.95 + bend * 3, 441, 4);
  const layer = 0.4 + 0.6 * smoothStep(0.44, 0.6, streaky);
  return { orange: evening * layer, light: 0.72 + 0.75 * smoothStep(0.5, 0.68, streaky) };
}

// How much light falls down out of the cloud round the eclipse, in rays.
function raysAt(right, up, bend) {
  const outX = right - ECLIPSE[0];
  const outY = ECLIPSE[1] - up;
  if (outY < 3) {
    return 0;
  }
  const slant = outX / outY;
  const beams = smoothStep(0.38, 0.72, fractalNoise(slant * 4 + 8 + bend * 1.2, 2.5, 443, 2));
  return beams * smoothStep(1.1, 0.3, Math.abs(slant)) * smoothStep(3, 9, outY) * smoothStep(29, 14, outY);
}

// How thick the torn, bright cloud is that hangs round the eclipse.
function wispsAt(right, up, bend) {
  const outX = right - ECLIPSE[0] - 6;
  const outY = up - ECLIPSE[1] + 1;
  const near = smoothStep(1, 0.35, Math.hypot(outX / 27, outY / 11));
  const inner = smoothStep(3.4, 6.5, Math.hypot(right - ECLIPSE[0], up - ECLIPSE[1]));
  if (near <= 0 || inner <= 0) {
    return 0;
  }
  const torn = fractalNoise(right * 0.13 + bend * 5 + 40, up * 0.34 + bend * 4 + 40, 447, 5);
  return near * inner * smoothStep(0.42, 0.62, torn);
}

// Mixes a list of blots into a small picture, with murk drifting through it.
// Returns a canvas; `isHigh` adds the orange evening along the horizon.
function mixSky(blots, isHigh, detail) {
  const width = 360 * detail;
  const height = SKY_DEGREES * detail;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d");
  const picture = pen.createImageData(width, height);
  for (let row = 0; row < height; row += 1) {
    const up = SKY_DEGREES * (1 - (row + 0.5) / height);
    for (let column = 0; column < width; column += 1) {
      const right = (column + 0.5) / detail - 180;
      const angle = (right / 360) * FULL_TURN;
      // Round the whole sky without a seam, and drawn together overhead.
      const flat = Math.cos((up / 360) * FULL_TURN);
      const sideX = Math.sin(angle) * flat;
      const sideZ = Math.cos(angle) * flat;
      const bend = fractalNoise(sideX * 2.2 + 11, sideZ * 2.2 + up * 0.03 + 11, 431, 3) - 0.5;
      const cloud = fractalNoise(sideX * 3.4 + bend * 2.4 + 31, sideZ * 3.4 + up * 0.055 + bend * 1.6 + 31, 433, 4) - 0.5;
      const colour = [70, 82, 48];
      let cover = 0;
      for (const blot of blots) {
        let across = Math.abs(right + bend * 26 - blot[0]);
        // Every direction comes together overhead, or the pictures would show as
        // spokes there.
        across = Math.min(across, 360 - across) * flat * (1 + 0.5 * smoothStep(80, 45, up));
        const away = Math.hypot(across / blot[2], (up + bend * 14 - blot[1]) / blot[3]);
        if (away >= 1) {
          continue;
        }
        const fade = 1 - away * away;
        const share = blot[5] * fade * fade * (3 - 2 * fade);
        cover = share + cover * (1 - share);
        const part = share / Math.max(cover, 0.001);
        for (let channel = 0; channel < 3; channel += 1) {
          colour[channel] += (blot[4][channel] - colour[channel]) * part;
        }
      }
      let extra = 1;
      if (isHigh) {
        const rays = raysAt(right, up, bend) * 0.5;
        const wisps = wispsAt(right, up, bend) * 0.8;
        const { orange, light } = eveningAt(right, up, bend);
        extra = 1 + (light - 1) * orange;
        const layers = [[[178, 220, 148], rays], [[222, 238, 188], wisps], [[204, 134, 58], orange * 0.78]];
        for (const [paint, share] of layers) {
          for (let channel = 0; channel < 3; channel += 1) {
            colour[channel] += (paint[channel] - colour[channel]) * share;
          }
          cover = Math.max(cover, share);
        }
      }
      const light = (1 + cloud * 0.95) * extra;
      // Nothing at the very horizon: there the sky is the mist's own colour.
      let foot = smoothStep(0.5, 9, up);
      if (isHigh) {
        foot = smoothStep(-0.5, 3, up);
      }
      picture.data.set([colour[0] * light, colour[1] * light, colour[2] * light, 255 * Math.max(cover, 0.35 + 0.4 * Number(isHigh)) * foot], (row * width + column) * 4);
    }
  }
  pen.putImageData(picture, 0, 0);
  return canvas;
}

// Draws the dark webs that hang in this sky: long torn veils, each a few fine
// threads that sag side by side and draw together at both ends. `webs`: [from
// degrees right, degrees up, to degrees right, degrees up, sag in degrees].
function drawWebs(pen, width, height, random, webs, strength) {
  const perDegree = width / 360;
  function place(right, up) {
    return [(right + 180) * perDegree, height * (1 - up / SKY_DEGREES)];
  }
  for (const web of webs) {
    const threads = 3 + Math.floor(random() * 4);
    for (let thread = 0; thread < threads; thread += 1) {
      const spread = (thread / threads - 0.4) * 5;
      const from = place(web[0] + (random() - 0.5), web[1] + (random() - 0.5));
      const to = place(web[2] + (random() - 0.5) * 2, web[3] + (random() - 0.5) * 2);
      const one = place(web[0] + (web[2] - web[0]) * 0.25 + spread, web[1] + (web[3] - web[1]) * 0.35 - web[4] + spread * 0.6);
      const two = place(web[0] + (web[2] - web[0]) * 0.7 + spread * 1.2, web[1] + (web[3] - web[1]) * 0.55 - web[4] * 0.8 - spread * 0.5);
      pen.strokeStyle = "rgba(26, 32, 18, " + (strength * (0.35 + random() * 0.65)).toFixed(3) + ")";
      pen.lineWidth = (0.12 + random() * random() * 0.55) * perDegree;
      pen.beginPath();
      pen.moveTo(from[0], from[1]);
      pen.bezierCurveTo(one[0], one[1], two[0], two[1], to[0], to[1]);
      pen.stroke();
    }
  }
}

// The eclipse high over the lake: a black disc with a bright, thin edge.
// And the two suns far under it.
function drawEclipse(pen, width, height) {
  const perDegree = width / 360;
  const middleX = (ECLIPSE[0] + 180) * perDegree;
  const middleY = height * (1 - ECLIPSE[1] / SKY_DEGREES);
  const radius = 1.9 * perDegree;
  // A round thing so high up is wider on the flat picture than it is tall.
  const stretch = 1 / Math.cos((ECLIPSE[1] / 360) * FULL_TURN);
  pen.save();
  pen.translate(middleX, 0);
  pen.scale(stretch, 1);
  pen.translate(-middleX, 0);
  const halo = pen.createRadialGradient(middleX + radius * 0.3, middleY + radius * 0.3, radius * 0.7, middleX, middleY, radius * 3);
  halo.addColorStop(0, "rgba(214, 240, 160, 0.75)");
  halo.addColorStop(1, "rgba(180, 210, 120, 0)");
  pen.fillStyle = halo;
  pen.fillRect(middleX - radius * 3, middleY - radius * 3, radius * 6, radius * 6);
  pen.fillStyle = "rgb(236, 250, 196)";
  pen.beginPath();
  pen.arc(middleX + radius * 0.12, middleY + radius * 0.1, radius, 0, FULL_TURN);
  pen.fill();
  pen.fillStyle = "rgb(24, 32, 14)";
  pen.beginPath();
  pen.arc(middleX - radius * 0.05, middleY - radius * 0.05, radius * 0.97, 0, FULL_TURN);
  pen.fill();
  pen.restore();
  // The two small orange suns low between the needle mesas.
  for (const sun of [[-7.4, 5.6, 0.75], [1.6, 3.4, 0.62]]) {
    const sunX = (sun[0] + 180) * perDegree;
    const sunY = height * (1 - sun[1] / SKY_DEGREES);
    const wide = sun[2] * perDegree;
    const glow = pen.createRadialGradient(sunX, sunY, 0, sunX, sunY, wide * 8);
    glow.addColorStop(0, "rgba(255, 214, 140, 0.95)");
    glow.addColorStop(0.12, "rgba(255, 170, 84, 0.6)");
    glow.addColorStop(1, "rgba(240, 140, 60, 0)");
    pen.fillStyle = glow;
    pen.fillRect(sunX - wide * 8, sunY - wide * 8, wide * 16, wide * 16);
    pen.fillStyle = "rgb(255, 236, 190)";
    pen.beginPath();
    pen.arc(sunX, sunY, wide, 0, FULL_TURN);
    pen.fill();
  }
}

// The sky as a wide bowl that goes along with the eye, so that it is the same
// from everywhere. It has two pictures: the murk with its glow, as seen from
// the lake, and the clear one above the mist. Returns { mesh, eyeHeight(),
// setCloud(share), dispose() }.
export async function makeSky(THREE, { quality, random, breathe }) {
  const width = countFor(quality, 2048, 1280, 768);
  const height = Math.round(width / 4);
  const textures = [];
  for (const isHigh of [false, true]) {
    let blots = LOW_SKY;
    if (isHigh) {
      blots = HIGH_SKY;
    }
    let detail = 1;
    if (isHigh) {
      detail = countFor(quality, 3, 2, 1);
    }
    const small = mixSky(blots, isHigh, detail);
    await breathe();
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const pen = canvas.getContext("2d");
    pen.imageSmoothingQuality = "high";
    pen.drawImage(small, 0, 0, width, height);
    if (isHigh) {
      drawWebs(pen, width, height, random, [[-32, 5, -4, 19, 2], [-24, 4, 2, 13, 4], [-10, 4, 6, 21, -3], [-5, 40, 6, 32, 3], [-22, 52, -3, 33, -4], [3, 5, 12, 24, 3], [40, 25, 62, 6, 4], [52, 28, 88, 9, 6], [66, 40, 96, 22, 5], [-60, 30, -30, 14, 5], [-95, 12, -66, 34, 6], [110, 10, 142, 36, 5], [150, 30, 178, 8, 5], [-160, 40, -128, 12, 6]], 0.24);
      drawEclipse(pen, width, height);
    } else {
      drawWebs(pen, width, height, random, [[30, 6, 52, 22, 3], [40, 4, 58, 15, 4], [12, 30, 40, 24, 5], [-14, 34, 12, 22, 5], [-2, 8, 16, 26, -3], [62, 26, 92, 8, 6], [-120, 40, -84, 18, 7], [150, 38, 178, 16, 6]], 0.09);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    textures.push(texture);
    await breathe();
  }
  const positions = [];
  const uvs = [];
  const indices = [];
  const columns = countFor(quality, 48, 40, 28);
  const rows = countFor(quality, 14, 12, 9);
  for (let row = 0; row <= rows; row += 1) {
    const up = (row / rows) * SKY_DEGREES;
    for (let column = 0; column <= columns; column += 1) {
      const angle = (column / columns - 0.5) * FULL_TURN;
      const flat = Math.cos((up / 360) * FULL_TURN);
      positions.push(Math.sin(angle) * flat * 50, Math.sin((up / 360) * FULL_TURN) * 50, -Math.cos(angle) * flat * 50);
      uvs.push(column / columns, row / rows);
      if (row < rows && column < columns) {
        const first = row * (columns + 1) + column;
        indices.push(first, first + 1, first + columns + 1, first + 1, first + columns + 2, first + columns + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({ map: textures[0], transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const highMap = { value: textures[1] };
  material.onBeforeCompile = function followEye(shader) {
    shader.uniforms.highMap = highMap;
    shader.vertexShader = shader.vertexShader.replace("#include <project_vertex>", [
      "vec4 mvPosition = viewMatrix * vec4(transformed + cameraPosition, 1.0);",
      "gl_Position = projectionMatrix * mvPosition;",
      // Behind everything, however near the bowl is.
      "gl_Position.z = gl_Position.w * 0.99999;",
    ].join("\n"));
    shader.fragmentShader = "uniform sampler2D highMap;\n" + shader.fragmentShader.replace("#include <map_fragment>", [
      "vec4 skyColour = mix(texture2D(map, vMapUv), texture2D(highMap, vMapUv), " + CLEAR_AIR + ");",
      // A little grain, or the soft colours would show as bands.
      "skyColour.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.012;",
      "diffuseColor *= skyColour;",
    ].join("\n"));
  };
  material.customProgramCacheKey = function cacheKey() {
    return "explore-miasma-sky";
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-sky";
  mesh.frustumCulled = false;
  mesh.renderOrder = 0.1;
  let eyeHeight = 0;
  mesh.onBeforeRender = function noteEye(renderer, scene, camera) {
    eyeHeight = camera.position.y;
  };
  return {
    mesh,
    // How high the eye was when the sky was last drawn.
    eyeHeight() {
      return eyeHeight;
    },
    // Rain clouds shut the sky.
    setCloud(share) {
      material.opacity = 1 - 0.75 * share;
      material.color.setScalar(1 - 0.35 * share);
    },
    dispose() {
      textures[1].dispose();
      textures[0].dispose();
    },
  };
}

/* ------------------------------------------------------------------ */
/* The pyramids                                                         */
/* ------------------------------------------------------------------ */

// Where the great pyramid stands: degrees to the right, metres away.
const PYRAMID = [-29, 960];

// Gathers coloured triangles for far, flat-lit things.
function makeFacets(THREE) {
  const positions = [];
  const colours = [];
  return {
    // One triangle of [x, y, z] corners with one [red, green, blue] each.
    face(first, second, third, colour) {
      positions.push(...first, ...second, ...third);
      for (let corner = 0; corner < 3; corner += 1) {
        colours.push(...colour);
      }
    },
    build() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
      geometry.computeBoundingSphere();
      return geometry;
    },
  };
}

// The great pyramid, sharp and whole, and the second one behind it, broken
// off along a jagged edge.
function addPyramids(facets) {
  const [middleX, middleZ] = placeAt(PYRAMID[0], PYRAMID[1]);
  const [behindX, behindZ] = placeAt(PYRAMID[0] - 9, PYRAMID[1] + 330);
  const shades = [[0.028, 0.033, 0.018], [0.04, 0.046, 0.026], [0.022, 0.026, 0.014], [0.033, 0.038, 0.021]];
  const turn = 0.5;
  function corner(centreX, centreZ, half, side, height) {
    const angle = turn + (side / 4) * FULL_TURN;
    return [centreX + Math.cos(angle) * half, height, centreZ + Math.sin(angle) * half];
  }
  for (let side = 0; side < 4; side += 1) {
    facets.face(corner(middleX, middleZ, 290, side, -20), corner(middleX, middleZ, 290, side + 1, -20), [middleX, 362, middleZ], shades[side]);
  }
  // The broken one goes up in slices whose edges jump in and out.
  const slices = 13;
  function broken(side, slice) {
    const share = slice / slices;
    let half = 330 * (1 - share * 0.93);
    half *= 1 + (fractalNoise(slice * 1.9, (side % 4) * 3.3 + 0.5, 457, 2) - 0.5) * (0.12 + 1.1 * smoothStep(0.35, 0.75, share));
    return corner(behindX + share * share * 40, behindZ, half, side, -20 + share * 440);
  }
  for (let slice = 0; slice < slices; slice += 1) {
    for (let side = 0; side < 4; side += 1) {
      const light = 0.95 + fractalNoise(slice * 3.1, side * 2.7, 461, 1) * 0.2;
      const colour = shades[(side + 1) % 4].map(function lit(value) {
        return value * light;
      });
      facets.face(broken(side, slice), broken(side + 1, slice), broken(side + 1, slice + 1), colour);
      facets.face(broken(side, slice), broken(side + 1, slice + 1), broken(side, slice + 1), colour);
    }
  }
}

// The orange streaks that shoot up beside the pyramid and the squiggles low
// round it. `picture` is the pond's own painted picture of three streaks.
// Returns { mesh, material }.
export function makeStreaks(THREE, picture) {
  const positions = [];
  const uvs = [];
  const indices = [];
  // Each: degrees to the right and up at its foot and at its head, how wide
  // (metres), and which of the picture's three it is.
  const streaks = [
    [-30.6, 11, -37.5, 25, 58, 0], [-31.4, 12, -40, 28, 34, 1], [-27.6, 11, -29, 27, 40, 1], [-27, 11, -25.6, 28, 30, 2], [-32.5, 9, -43, 20, 27, 2], [-25, 8.4, -20, 13.6, 24, 2],
  ];
  // Behind the pyramid, so that its edges cut them off.
  const away = PYRAMID[1] + 210;
  const up = new THREE.Vector3();
  const side = new THREE.Vector3();
  for (const streak of streaks) {
    const [footX, footZ] = placeAt(streak[0], away);
    const [headX, headZ] = placeAt(streak[2], away);
    const foot = new THREE.Vector3(footX, Math.tan((streak[1] / 360) * FULL_TURN) * away, footZ);
    const head = new THREE.Vector3(headX, Math.tan((streak[3] / 360) * FULL_TURN) * away, headZ);
    up.copy(head).sub(foot).normalize();
    // Two sheets across each other, so that it has a side from everywhere.
    for (const facing of [new THREE.Vector3(footX, 0, footZ).normalize(), new THREE.Vector3(-footZ, 0, footX).normalize()]) {
      side.copy(up).cross(facing).normalize().multiplyScalar(streak[4] / 2);
      const first = positions.length / 3;
      positions.push(foot.x - side.x, foot.y - side.y, foot.z - side.z, foot.x + side.x, foot.y + side.y, foot.z + side.z);
      positions.push(head.x - side.x * 1.7, head.y - side.y * 1.7, head.z - side.z * 1.7, head.x + side.x * 1.7, head.y + side.y * 1.7, head.z + side.z * 1.7);
      uvs.push(streak[5] / 3 + 0.02, 0.1, (streak[5] + 1) / 3 - 0.02, 0.1, streak[5] / 3 + 0.02, 0.98, (streak[5] + 1) / 3 - 0.02, 0.98);
      indices.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
    }
  }
  // Squiggles of the same light, low at the pyramid's left: thin ribbons that
  // twist back on themselves. Each: degrees right and up, length, first turn.
  const squiggles = [[-38, 8.6, 13, 0.4], [-41, 6.8, 11, 2.1], [-45, 9.4, 9, 3.6], [-36, 11.6, 8, 5]];
  for (const squiggle of squiggles) {
    const steps = 16;
    let right = squiggle[0];
    let climb = squiggle[1];
    for (let step = 0; step <= steps; step += 1) {
      const share = step / steps;
      const heading = Math.PI + Math.sin(share * 9 + squiggle[3]) * 1.5 + Math.sin(share * 23 + squiggle[3] * 3) * 0.8;
      right += (Math.cos(heading) * squiggle[2]) / steps;
      climb += (Math.sin(heading) * squiggle[2] * 0.7) / steps;
      const [middleX, middleZ] = placeAt(right, away);
      const level = Math.tan((climb / 360) * FULL_TURN) * away;
      const half = 1.6 + 1.4 * Math.sin(share * Math.PI);
      const first = positions.length / 3;
      positions.push(middleX, level - half, middleZ, middleX, level + half, middleZ);
      uvs.push(0.36, 0.2 + share * 0.5, 0.64, 0.2 + share * 0.5);
      if (step < steps) {
        indices.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({ map: picture, color: "#bd6034", transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-streaks";
  mesh.renderOrder = 0.4;
  return { mesh, material };
}

/* ------------------------------------------------------------------ */
/* Needle mesas and the castle                                          */
/* ------------------------------------------------------------------ */

// One needle mesa: broken beds piled up to a point, widest low down and
// narrower again at its foot.
function addNeedle(facets, needle, number, quality) {
  const [degrees, away, height, wide, belly] = needle;
  const [middleX, middleZ] = placeAt(degrees, away);
  const rings = countFor(quality, 15, 14, 7);
  const sides = countFor(quality, 9, 8, 5);
  function place(ring, side) {
    const share = ring / rings;
    let half = wide * Math.pow(1 - share, 0.8);
    if (share < belly) {
      half = wide * Math.pow(1 - belly, 0.8) * (0.55 + 0.45 * smoothStep(0, belly, share));
    }
    const angle = ((side % sides) / sides) * FULL_TURN;
    // Each bed juts out or lies back as a whole.
    const jut = 0.74 + 0.6 * fractalNoise(ring * 2.7 + number * 5, (side % sides) * 1.3, 471 + number, 2);
    return [middleX + Math.cos(angle) * half * jut + share * share * wide * 0.18, -14 + share * (height + 14), middleZ + Math.sin(angle) * half * jut];
  }
  for (let ring = 0; ring < rings; ring += 1) {
    for (let side = 0; side < sides; side += 1) {
      const light = (0.6 + fractalNoise(ring * 1.7, side * 2.3 + number, 479, 2) * 0.9) * (0.75 + 0.5 * (side % 2));
      const colour = [0.062 + 0.05 * light, 0.055 + 0.05 * light, 0.03 + 0.03 * light];
      facets.face(place(ring, side), place(ring + 1, side), place(ring, side + 1), colour);
      facets.face(place(ring, side + 1), place(ring + 1, side), place(ring + 1, side + 1), colour);
    }
  }
}

// A box tower that narrows to `top` (share) with a pointed cap, for the castle.
function addFarTower(facets, middleX, middleZ, half, height, top, cap, colour) {
  const turn = 0.4;
  function corner(side, share, level) {
    const angle = turn + (side / 6) * FULL_TURN;
    return [middleX + Math.cos(angle) * half * share, level, middleZ + Math.sin(angle) * half * share];
  }
  for (let side = 0; side < 6; side += 1) {
    const light = 0.72 + 0.4 * Math.abs(Math.cos(turn + (side / 6) * FULL_TURN + 0.6));
    const tint = colour.map(function lit(value) {
      return value * light;
    });
    facets.face(corner(side, 1, -12), corner(side, top, height), corner(side + 1, 1, -12), tint);
    facets.face(corner(side + 1, 1, -12), corner(side, top, height), corner(side + 1, top, height), tint);
    facets.face(corner(side, top * 1.25, height), [middleX, height + cap, middleZ], corner(side + 1, top * 1.25, height), tint);
  }
}

// The pale castle, nearly lost in the green: a crowd of towers round a tall
// one. And, the other way, a thin arc with two spikes.
function addCastle(facets) {
  const pale = [0.15, 0.185, 0.12];
  const [middleX, middleZ] = placeAt(57, 640);
  const towers = [[0, 0, 17, 108, 0.62, 58], [-34, 8, 14, 70, 0.7, 40], [30, -12, 13, 82, 0.6, 46], [-62, -6, 11, 46, 0.75, 26], [62, 10, 12, 55, 0.7, 34], [14, 30, 20, 38, 0.86, 8], [-18, 34, 24, 28, 0.9, 6], [48, 30, 18, 24, 0.9, 5], [-86, 14, 9, 30, 0.8, 22], [90, 6, 8, 34, 0.7, 24]];
  for (const tower of towers) {
    addFarTower(facets, middleX + tower[0], middleZ + tower[1] + tower[0] * 0.5, tower[2], tower[3], tower[4], tower[5], pale);
  }
  const dark = [0.075, 0.09, 0.055];
  const [arcX, arcZ] = placeAt(-160, 420);
  const steps = 16;
  function onArc(step, level) {
    const angle = 0.5 + (step / steps) * 1.7;
    return [arcX + Math.cos(angle) * 190 - 90, level + Math.sin((step / steps) * Math.PI) * 16, arcZ + Math.sin(angle) * 190 - 150];
  }
  for (let step = 0; step < steps; step += 1) {
    facets.face(onArc(step, 118), onArc(step, 120.4), onArc(step + 1, 118), dark);
    facets.face(onArc(step + 1, 118), onArc(step, 120.4), onArc(step + 1, 120.4), dark);
  }
  for (const step of [8, 11]) {
    const foot = onArc(step, 120);
    addFarTower(facets, foot[0], foot[2], 2.4, foot[1] + 6, 0.7, 26, dark);
  }
}

// Everything on the skyline as one mesh.
export function makeSkyline(THREE, quality) {
  const facets = makeFacets(THREE);
  addPyramids(facets);
  // Degrees to the right, metres away, height, half width, how high its belly.
  const needles = [
    [-9, 1180, 205, 40, 0.36], [-1, 1060, 176, 48, 0.34], [19, 1240, 205, 58, 0.5], [30, 1330, 250, 62, 0.4], [35, 1210, 150, 26, 0.2],
    [78, 1120, 210, 52, 0.36], [112, 1260, 260, 58, 0.42], [150, 1080, 190, 40, 0.3], [-118, 1180, 240, 56, 0.4], [-92, 1050, 170, 44, 0.34],
  ];
  for (let index = 0; index < needles.length; index += 1) {
    addNeedle(facets, needles[index], index, quality);
  }
  addCastle(facets);
  const material = hazeFarOff(new THREE.MeshBasicMaterial({ color: "#ffffff", vertexColors: true, side: THREE.DoubleSide, transparent: true }), { reach: 0.105, most: [0.48, 0.92], hasPale: true, name: "skyline" });
  const mesh = new THREE.Mesh(facets.build(), material);
  mesh.name = "around-skyline";
  mesh.renderOrder = 0.2;
  return mesh;
}

/* ------------------------------------------------------------------ */
/* The swamp that goes on                                               */
/* ------------------------------------------------------------------ */

// Where the outer mesas stand: { x, z, radius, height, turn }. None between the
// raft and the open water that it looks out over.
function outerMesas(random, count) {
  const mesas = [];
  for (let index = 0; index < count; index += 1) {
    const angle = ((index + random() * 0.7) / count) * FULL_TURN;
    const far = ((index * 5) % 7) / 6;
    const away = 175 + far * 250 + random() * 30;
    mesas.push({ x: MIDDLE[0] + Math.sin(angle) * away, z: MIDDLE[1] - Math.cos(angle) * away, radius: 19 + far * 24 + random() * 16, height: 5 + far * 8 + random() * 8, turn: random() * FULL_TURN });
  }
  return mesas;
}

// Gives a rock its colours as corners, for the plain material of far things:
// brown-grey sides, moss on what is near its `height`.
function colourRock(THREE, geometry, height, isThicket) {
  geometry.computeVertexNormals();
  const uv = geometry.getAttribute("uv");
  const normal = geometry.getAttribute("normal");
  const position = geometry.getAttribute("position");
  const colours = new Float32Array(position.count * 3);
  for (let index = 0; index < position.count; index += 1) {
    const shade = uv.getX(index);
    let base = [0.105 * shade, 0.108 * shade, 0.082 * shade];
    if (Math.abs(normal.getY(index)) > 0.5 && position.getY(index) > height * 0.85) {
      const patch = fractalNoise(position.getX(index) * 0.21 + 40, position.getZ(index) * 0.21 + 40, 491, 2);
      base = [0.05 + 0.08 * patch * patch, 0.055 + 0.075 * patch * patch, 0.036];
    }
    if (isThicket) {
      const leafy = 0.6 + 1.3 * fractalNoise(position.getX(index) * 0.33 + 70, position.getZ(index) * 0.33 + 70, 497, 2);
      base = [0.03 * shade * leafy, 0.035 * shade * leafy, 0.019 * shade * leafy];
    }
    colours.set(base, index * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.deleteAttribute("uv");
  return geometry;
}

// Makes a smooth cap ragged, like the crowns of a thicket side by side.
function ruffle(geometry, seed) {
  const position = geometry.getAttribute("position");
  for (let index = 0; index < position.count; index += 1) {
    const height = position.getY(index);
    if (height <= 0) {
      continue;
    }
    const pointX = position.getX(index);
    const pointZ = position.getZ(index);
    const lump = fractalNoise(pointX * 0.24 + 60, pointZ * 0.24 + 60, seed, 3) - 0.5;
    const out = 1 + (fractalNoise(pointX * 0.31 + 90, pointZ * 0.31 + height + 90, seed + 1, 2) - 0.5) * 0.45;
    position.setXYZ(index, pointX * out, height + lump * 5.5, pointZ * out);
  }
}

// Adds the outer mesas with their dark thickets and the far trees on and
// between them to `group`.
export function addOuterSwamp(THREE, group, { quality, random }) {
  const mesas = outerMesas(random, countFor(quality, 20, 15, 9));
  const parts = [];
  const trees = [];
  for (let index = 0; index < mesas.length; index += 1) {
    const mesa = mesas[index];
    const grid = { columns: countFor(quality, 26, 17, 8), rows: countFor(quality, 7, 5, 2) };
    const rock = makeMesa(THREE, Object.assign({ seed: 1300 + index * 11, radius: mesa.radius, height: mesa.height, undercut: 0.02 + random() * 0.1, long: 1 + random() * 0.6 }, grid));
    colourRock(THREE, rock, mesa.height, false);
    rock.rotateY(mesa.turn);
    rock.translate(mesa.x, 0, mesa.z);
    parts.push(rock);
    // The thicket: a low, lumpy cap that leaves a rim of moss.
    const cap = makeMesa(THREE, { seed: 1700 + index * 13, radius: mesa.radius * 0.72, height: 3 + random() * 1.6, undercut: 0, long: 1 + random() * 0.5, columns: Math.round(grid.columns * 1.4), rows: 5 });
    ruffle(cap, 1700 + index);
    colourRock(THREE, cap, 0, true);
    cap.rotateY(mesa.turn);
    cap.translate(mesa.x, mesa.height + 0.2, mesa.z);
    parts.push(cap);
    // Broad, flat crowns stand out of it, thickest round its rim.
    const crowns = countFor(quality, 22, 14, 5);
    for (let crown = 0; crown < crowns; crown += 1) {
      const angle = random() * FULL_TURN;
      const out = Math.pow(random(), 0.4) * mesa.radius * 0.74;
      trees.push([mesa.x + Math.cos(angle) * out, mesa.height + 1.8, mesa.z + Math.sin(angle) * out, 5.5 + random() * 5, 2]);
    }
    const standing = 1 + Math.floor(random() * 4);
    for (let tree = 0; tree < standing; tree += 1) {
      const angle = random() * FULL_TURN;
      const out = Math.sqrt(random()) * mesa.radius * 0.7;
      trees.push([mesa.x + Math.cos(angle) * out, mesa.height, mesa.z + Math.sin(angle) * out, 11 + random() * 12]);
    }
  }
  const loose = countFor(quality, 110, 70, 30);
  for (let tree = 0; tree < loose; tree += 1) {
    const angle = random() * FULL_TURN;
    const away = 150 + Math.sqrt(random()) * 330;
    trees.push([MIDDLE[0] + Math.sin(angle) * away, -1.5, MIDDLE[1] - Math.cos(angle) * away, 13 + random() * 15]);
  }
  const rockMaterial = hazeFarOff(new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true, side: THREE.DoubleSide }), { reach: 0.3, most: [0.94, 0.94], hasPale: false, name: "outer-rock" });
  const rocks = new THREE.Mesh(joinGeometries(THREE, parts), rockMaterial);
  rocks.name = "around-outer-mesas";
  group.add(rocks);

  const positions = [];
  const uvs = [];
  const indices = [];
  for (const tree of trees) {
    const [middleX, foot, middleZ, height] = tree;
    let kind = Math.floor(random() * 4);
    let wide = 0.28;
    if (tree.length > 4) {
      // A low, broad crown of the thicket.
      kind = tree[4];
      wide = 0.62;
    }
    const start = random() * Math.PI;
    for (let sheet = 0; sheet < 2; sheet += 1) {
      const angle = start + (sheet * Math.PI) / 2;
      const sideX = Math.cos(angle) * height * wide;
      const sideZ = Math.sin(angle) * height * wide;
      const first = positions.length / 3;
      positions.push(middleX - sideX, foot, middleZ - sideZ, middleX + sideX, foot, middleZ + sideZ, middleX + sideX, foot + height, middleZ + sideZ, middleX - sideX, foot + height, middleZ - sideZ);
      uvs.push(kind / 4 + 0.004, 0, (kind + 1) / 4 - 0.004, 0, (kind + 1) / 4 - 0.004, 1, kind / 4 + 0.004, 1);
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  const treeMaterial = hazeFarOff(new THREE.MeshBasicMaterial({ map: makeFarTreeTexture(THREE, random), color: "#444d2a", alphaTest: 0.4, side: THREE.DoubleSide }), { reach: 0.3, most: [0.94, 0.94], hasPale: false, name: "outer-trees" });
  const forest = new THREE.Mesh(geometry, treeMaterial);
  forest.name = "around-outer-trees";
  group.add(forest);
}
