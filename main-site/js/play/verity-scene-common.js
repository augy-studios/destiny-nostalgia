// Shared parts of Verity's two 3D scenes (the inside room and the outside
// hall). It loads the vendored Three.js build, makes the renderer, the frame
// loop, the picking and the HTML label layer, and draws the little figures
// both scenes use: shapes (flat and solid), stone statues, knights, an ogre
// and Ghosts. Each scene file adds its own layout on top through
// createSceneHost(container, options, config).
//
// What this module promises the play screen:
// - A scene is asked for with `await createInsideScene(...)` or
//   `await createHallScene(...)` and always gives back the same controls:
//   update(view), notify(event), setReducedMotion(flag), resize(), pause(),
//   resume(), dispose() and isWebGl(). The Promise always settles.
// - With no WebGL 2, no Three.js file, or a WebGL context that is lost for more
//   than three seconds, a plain picture made of HTML (the still view) takes over
//   with the same controls.
// - Reduced motion (the option, prefers-reduced-motion, or html[data-motion="off"],
//   followed live) means no frame loop, no bobbing and no flying shapes: the
//   scene draws once after each change. Nothing flashes.
// - The canvas is aria-hidden. Every action also has a button in the play
//   module's control panel; clicking a thing in the scene is only an extra way.
// - The figures are modelled here in code after the real Salvation's Edge room
//   (see assets-inbox/sourced/images/verity/reference/): red hooded statues on
//   woven baskets, Hive knights and an ogre, pale lattice walls, gold shapes.
//
// Only classes exported by vendor/three/three.site.r187b.min.js are used (see
// vendor/three/README.md). Anything that is not there (no Raycaster, no
// TetrahedronGeometry, no geometry merge helper) is done another way: picking
// projects each clickable point to the screen, the pyramid is a four-sided cone,
// and a figure's parts are joined by mergeParts below.

import { roomPixelRatio } from "../graphics-quality.js";

// Where the vendored Three.js build lives: the one file every 3D scene on the
// site shares (Destinillion, Oracles and Fishing load it too).
export const THREE_URL = "/vendor/three/three.site.r187b.min.js";

// How long a lost WebGL context may stay lost before the still view takes over.
const CONTEXT_GIVE_UP_MILLISECONDS = 3000;

// The picture file of each shape or solid, in images/verity/shapes/.
export const SHAPE_PICTURES = {
  C: "circle",
  S: "square",
  T: "triangle",
  CC: "sphere",
  SS: "cube",
  TT: "pyramid",
  CS: "cylinder",
  CT: "cone",
  ST: "prism",
};

// The plain words for a shape or a solid, for labels and the still view.
export const SHAPE_WORDS = {
  C: "Circle",
  S: "Square",
  T: "Triangle",
  CC: "Sphere",
  SS: "Cube",
  TT: "Pyramid",
  CS: "Cylinder",
  CT: "Cone",
  ST: "Prism",
};

/* Small helpers every scene and the play screen use. */

// Escapes text for putting inside HTML.
export function safeText(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Puts the two letters of a solid in the same order the rules use
// (alphabetical: CC, CS, CT, SS, ST, TT); a single letter stays as it is.
export function sortedCode(code) {
  return String(code).split("").sort().join("");
}

// A small picture of a shape or solid for the still view and the panel. It
// asks for its picture with data-picture, so it shows as a blob: picture once
// the play screen calls showPictures.
export function shapePictureHtml(code, extraClass) {
  const sorted = sortedCode(code);
  let fileName = SHAPE_PICTURES[sorted];
  if (fileName === undefined) {
    fileName = "circle";
  }
  let word = SHAPE_WORDS[sorted];
  if (word === undefined) {
    word = sorted;
  }
  let className = "vy-shape-img";
  if (extraClass) {
    className = className + " " + extraClass;
  }
  return `<img class="${className}" data-picture="/images/verity/shapes/${fileName}.webp" alt="${safeText(word)}" width="64" height="64" decoding="async">`;
}

// Whether this browser can open a WebGL 2 context at all. The test context is
// handed back at once.
export function canUseWebGl2() {
  try {
    const testCanvas = document.createElement("canvas");
    const context = testCanvas.getContext("webgl2");
    if (context === null) {
      return false;
    }
    const loseExtension = context.getExtension("WEBGL_lose_context");
    if (loseExtension !== null) {
      loseExtension.loseContext();
    }
    return true;
  } catch (error) {
    return false;
  }
}

// Works out live whether motion should be reduced: the game's own flag,
// prefers-reduced-motion, or the site's background setting "off". Returns
// { isReduced(), setExplicit(flag), onChange(listener), dispose() }.
export function watchMotion(explicitFlag) {
  let explicit = Boolean(explicitFlag);
  const listeners = [];
  const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  // The combined answer.
  function compute() {
    const dataMotion = document.documentElement.getAttribute("data-motion");
    if (explicit || mediaQuery.matches || dataMotion === "off") {
      return true;
    }
    return false;
  }
  let lastValue = compute();

  // Tells the listeners when the combined answer changes.
  function recheck() {
    const value = compute();
    if (value === lastValue) {
      return;
    }
    lastValue = value;
    for (const listener of listeners) {
      listener(value);
    }
  }
  mediaQuery.addEventListener("change", recheck);
  const observer = new MutationObserver(recheck);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });

  return {
    isReduced() {
      return lastValue;
    },
    setExplicit(flag) {
      explicit = Boolean(flag);
      recheck();
    },
    onChange(listener) {
      listeners.push(listener);
    },
    dispose() {
      mediaQuery.removeEventListener("change", recheck);
      observer.disconnect();
      listeners.length = 0;
    },
  };
}

// Remembers the loading promise so the Three.js build loads only once.
let threePromise = null;

// Loads the Three.js build. `url` is an optional address for the build (a default is used
// when it is empty). Returns a promise of the module, cached after the first call.
export function loadThree(url) {
  if (threePromise === null) {
    let address = THREE_URL;
    if (url) {
      address = url;
    }
    threePromise = import(address);
    threePromise.catch(() => {
      threePromise = null;
    });
  }
  return threePromise;
}

/* The toolbox each scene builds from. */

// The canvases the scenes' pictures (lattice, floor, skin, glow) are painted
// on, by name. Painting the lattice takes a moment, so each is painted once
// per visit and shared by every scene after it.
const paintedCanvases = new Map();

// A small random number maker that always gives the same numbers for the same
// seed, so the drawn walls and floors look the same every time.
function seededRandom(seed) {
  let state = seed;
  // The next number, from 0 up to (not including) 1.
  return function nextNumber() {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

// Makes the toolbox for one scene: cached geometries, materials and textures,
// and the figure makers. Everything cached is freed by kit.dispose().
//
// The figures follow the real Salvation's Edge room: pale lattice walls and
// floors, deep red hooded statues standing on woven white baskets, dark Hive
// knights and ogres, and the shapes glowing gold so they stand out on both the
// pale walls and the dark figures.
function createKit(THREE) {
  const geometries = new Map();
  const materials = new Map();
  const textures = new Map();

  // One shared geometry per key, made on first use.
  function geometry(key, make) {
    if (!geometries.has(key)) {
      geometries.set(key, make());
    }
    return geometries.get(key);
  }

  // One shared material per key, made on first use.
  function material(key, make) {
    if (!materials.has(key)) {
      materials.set(key, make());
    }
    return materials.get(key);
  }

  // One shared texture per key, drawn on a canvas on first use. `draw(context,
  // size)` paints it. Textures repeat in both directions. The painted canvas
  // is kept for the whole visit (paintedCanvases), so the next scene does not
  // paint it again.
  function canvasTexture(key, size, draw) {
    if (!textures.has(key)) {
      let canvas = paintedCanvases.get(key);
      if (canvas === undefined) {
        canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        draw(canvas.getContext("2d"), size);
        paintedCanvases.set(key, canvas);
      }
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = 4;
      textures.set(key, texture);
    }
    return textures.get(key);
  }

  // A copy of a cached texture with its own repeat, for surfaces of different sizes.
  function repeatedTexture(key, size, draw, repeatX, repeatY) {
    const copyKey = key + "|" + repeatX + "|" + repeatY;
    if (!textures.has(copyKey)) {
      const copy = canvasTexture(key, size, draw).clone();
      copy.repeat.set(repeatX, repeatY);
      copy.needsUpdate = true;
      textures.set(copyKey, copy);
    }
    return textures.get(copyKey);
  }

  /* Pictures drawn on canvases. */

  // The distances from a point to the nearest and second nearest seed of a
  // jittered grid of `cells` by `cells` seeds that wraps around (so the pattern
  // tiles). `point` is in the unit square. The answer goes into `result`
  // ([nearest, second]) so no new object is made for every pixel.
  function cellDistances(seeds, cells, pointX, pointY, result) {
    const gridX = Math.floor(pointX * cells);
    const gridY = Math.floor(pointY * cells);
    let nearest = 100;
    let second = 100;
    for (let stepY = -1; stepY <= 1; stepY = stepY + 1) {
      for (let stepX = -1; stepX <= 1; stepX = stepX + 1) {
        const cellX = gridX + stepX;
        const cellY = gridY + stepY;
        const wrappedX = ((cellX % cells) + cells) % cells;
        const wrappedY = ((cellY % cells) + cells) % cells;
        const seed = seeds[wrappedY * cells + wrappedX];
        const differenceX = (cellX + seed[0] - pointX * cells) * 1.15;
        const differenceY = cellY + seed[1] - pointY * cells;
        const squared = differenceX * differenceX + differenceY * differenceY;
        if (squared < nearest) {
          second = nearest;
          nearest = squared;
        } else if (squared < second) {
          second = squared;
        }
      }
    }
    result[0] = Math.sqrt(nearest);
    result[1] = Math.sqrt(second);
  }

  // A jittered grid of `cells` by `cells` seeds for cellDistances.
  function makeSeeds(cells, seed) {
    const random = seededRandom(seed);
    const seeds = [];
    for (let index = 0; index < cells * cells; index = index + 1) {
      seeds.push([0.15 + random() * 0.7, 0.15 + random() * 0.7]);
    }
    return seeds;
  }

  // Mixes two [red, green, blue] colours by `amount` (0 is the first).
  function mixColour(first, second, amount) {
    return [
      first[0] + (second[0] - first[0]) * amount,
      first[1] + (second[1] - first[1]) * amount,
      first[2] + (second[2] - first[2]) * amount,
    ];
  }

  // Paints an organic cell pattern pixel by pixel: big rounded cells between
  // thick pale ribs, each cell shaded darker in its middle and filled with a
  // fine pale net. The settings say how many cells, how thick the ribs are and
  // which colours to use. It tiles without a seam.
  function drawCells(context, size, settings) {
    const bigSeeds = makeSeeds(settings.cells, settings.seed);
    const fineSeeds = makeSeeds(settings.fineCells, settings.seed + 1);
    const picture = context.createImageData(size, size);
    const big = [0, 0];
    const fine = [0, 0];
    for (let pixelY = 0; pixelY < size; pixelY = pixelY + 1) {
      for (let pixelX = 0; pixelX < size; pixelX = pixelX + 1) {
        const pointX = pixelX / size;
        const pointY = pixelY / size;
        cellDistances(bigSeeds, settings.cells, pointX, pointY, big);
        const edge = big[1] - big[0];
        let colour = settings.rib;
        if (edge > settings.ribWidth) {
          const depth = Math.min(1, (edge - settings.ribWidth) / 0.55);
          colour = mixColour(settings.cellEdge, settings.cellMiddle, depth);
          if (settings.netStrength > 0) {
            cellDistances(fineSeeds, settings.fineCells, pointX, pointY, fine);
            const fineEdge = fine[1] - fine[0];
            if (fineEdge < 0.12) {
              colour = mixColour(colour, settings.rib, settings.netStrength * (1 - fineEdge / 0.12));
            }
          }
        } else if (edge > settings.ribWidth - 0.05) {
          colour = mixColour(settings.rib, settings.cellEdge, 0.5);
        }
        const offset = (pixelY * size + pixelX) * 4;
        picture.data[offset] = colour[0];
        picture.data[offset + 1] = colour[1];
        picture.data[offset + 2] = colour[2];
        picture.data[offset + 3] = 255;
      }
    }
    context.putImageData(picture, 0, 0);
  }

  // The pale lattice of the Verity walls: big blue-grey cells with a fine pale
  // net inside, between thick white ribs.
  function drawLattice(context, size) {
    drawCells(context, size, {
      cells: 4,
      fineCells: 16,
      seed: 7,
      ribWidth: 0.3,
      rib: [236, 238, 247],
      cellEdge: [190, 197, 222],
      cellMiddle: [136, 146, 184],
      netStrength: 0.45,
    });
  }

  // The pale floor: soft grey-lilac stone with a faint net of shallow cells.
  function drawFloor(context, size) {
    drawCells(context, size, {
      cells: 6,
      fineCells: 6,
      seed: 11,
      ribWidth: 0.1,
      rib: [218, 221, 234],
      cellEdge: [206, 210, 226],
      cellMiddle: [190, 195, 214],
      netStrength: 0,
    });
  }

  // The statues' skin: deep crimson with dark vertical bands and thin bright
  // seams, like the red stone guardians in the room.
  function drawStatueSkin(context, size) {
    const shade = context.createLinearGradient(0, 0, 0, size);
    shade.addColorStop(0, "#b3203f");
    shade.addColorStop(1, "#8a1430");
    context.fillStyle = shade;
    context.fillRect(0, 0, size, size);
    const bands = [[6, 9], [30, 6], [52, 12], [80, 7], [104, 10]];
    for (const band of bands) {
      const left = (band[0] / 128) * size;
      const width = (band[1] / 128) * size;
      context.fillStyle = "#2c0a15";
      context.fillRect(left, 0, width, size);
      context.fillStyle = "#e0506d";
      context.fillRect(left + width, 0, Math.max(1, size / 128), size);
    }
  }

  // A soft round glow, white in the middle and clear at the edge.
  function drawGlow(context, size) {
    const shade = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    shade.addColorStop(0, "rgba(255, 255, 255, 1)");
    shade.addColorStop(0.35, "rgba(255, 255, 255, 0.55)");
    shade.addColorStop(1, "rgba(255, 255, 255, 0)");
    context.fillStyle = shade;
    context.fillRect(0, 0, size, size);
  }

  // A round fade, solid in the middle and clear at the edge (for the hall floor,
  // so it melts into the picture behind it).
  function drawFade(context, size) {
    const shade = context.createRadialGradient(size / 2, size / 2, size * 0.25, size / 2, size / 2, size / 2);
    shade.addColorStop(0, "#ffffff");
    shade.addColorStop(1, "#000000");
    context.fillStyle = shade;
    context.fillRect(0, 0, size, size);
  }

  // The lattice wall as a material, repeated `repeatX` by `repeatY` times. It
  // glows a little by itself so it stays pale like the real room.
  function latticeMaterial(repeatX, repeatY) {
    return material("lattice|" + repeatX + "|" + repeatY, () => {
      const map = repeatedTexture("lattice", 256, drawLattice, repeatX, repeatY);
      return new THREE.MeshStandardMaterial({
        map: map,
        emissiveMap: map,
        emissive: 0xffffff,
        emissiveIntensity: 0.45,
        roughness: 0.95,
        side: THREE.DoubleSide,
      });
    });
  }

  // The pale floor as a material, repeated `repeat` times. With `shouldFade`
  // its edge fades out so the hall picture shows past it.
  function floorMaterial(repeat, shouldFade) {
    return material("floor|" + repeat + "|" + shouldFade, () => {
      const settings = {
        map: repeatedTexture("floor", 256, drawFloor, repeat, repeat),
        roughness: 0.95,
        emissive: 0x9aa0c0,
        emissiveIntensity: 0.12,
      };
      if (shouldFade) {
        settings.alphaMap = canvasTexture("fade", 256, drawFade);
        settings.transparent = true;
        settings.depthWrite = false;
      }
      return new THREE.MeshStandardMaterial(settings);
    });
  }

  /* Building figures from parts. */

  // One part of a figure: a geometry and where it sits (position, turn and size).
  function part(partGeometry, positionX, positionY, positionZ, turnX, turnY, turnZ, scaleX, scaleY, scaleZ) {
    const matrix = new THREE.Matrix4();
    const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(turnX, turnY, turnZ));
    matrix.compose(new THREE.Vector3(positionX, positionY, positionZ), rotation, new THREE.Vector3(scaleX, scaleY, scaleZ));
    return { geometry: partGeometry, matrix: matrix };
  }

  // A round limb from one point to another (arrays [x, y, z]), thicker at the
  // start. Used for arms and legs.
  function limb(from, to, startRadius, endRadius) {
    const start = new THREE.Vector3(from[0], from[1], from[2]);
    const end = new THREE.Vector3(to[0], to[1], to[2]);
    const direction = end.clone().sub(start);
    const length = direction.length();
    const shape = new THREE.CylinderGeometry(endRadius, startRadius, length, 10);
    const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    const matrix = new THREE.Matrix4();
    matrix.compose(start.clone().add(end).multiplyScalar(0.5), rotation, new THREE.Vector3(1, 1, 1));
    return { geometry: shape, matrix: matrix };
  }

  // Joins the parts of a figure into one geometry, so each material of a figure
  // is drawn in one go. The parts' own geometries are freed.
  function mergeParts(parts) {
    const positions = [];
    const normals = [];
    const uvs = [];
    for (const piece of parts) {
      let flat = piece.geometry;
      if (flat.index !== null) {
        flat = flat.toNonIndexed();
        piece.geometry.dispose();
      }
      flat.applyMatrix4(piece.matrix);
      const positionValues = flat.getAttribute("position").array;
      const normalValues = flat.getAttribute("normal").array;
      const uvAttribute = flat.getAttribute("uv");
      for (let index = 0; index < positionValues.length; index = index + 1) {
        positions.push(positionValues[index]);
        normals.push(normalValues[index]);
      }
      const pointCount = positionValues.length / 3;
      for (let index = 0; index < pointCount; index = index + 1) {
        if (uvAttribute === undefined) {
          uvs.push(0, 0);
        } else {
          uvs.push(uvAttribute.getX(index), uvAttribute.getY(index));
        }
      }
      flat.dispose();
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
    merged.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
    merged.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
    merged.computeBoundingSphere();
    return merged;
  }

  /* Shapes. */

  // The gold every shape glows in: flat shapes a warm gold, solids a paler
  // white gold, so a shape is easy to spot on the pale walls and the red statues.
  function shapeColour(code) {
    if (sortedCode(code).length === 1) {
      return { colour: 0xffcf5c, glow: 0xffa91f };
    }
    return { colour: 0xfff0c8, glow: 0xffc04a };
  }

  // The look of a shape: "solid" (lit, glowing gold), "ghost" (dull slate, used
  // when a statue's shape is already done) or "shadow" (a slate cut-out on the wall).
  function shapeMaterial(code, look) {
    const key = "shape|" + sortedCode(code).length + "|" + look;
    return material(key, () => {
      if (look === "shadow") {
        return new THREE.MeshBasicMaterial({ color: new THREE.Color(0x4f5b85), transparent: true, opacity: 0.85 });
      }
      if (look === "ghost") {
        return new THREE.MeshStandardMaterial({
          color: 0x8f99c2,
          emissive: 0x3a4468,
          emissiveIntensity: 0.4,
          roughness: 0.6,
          transparent: true,
          opacity: 0.8,
        });
      }
      const colours = shapeColour(code);
      return new THREE.MeshStandardMaterial({
        color: colours.colour,
        emissive: colours.glow,
        emissiveIntensity: 0.75,
        roughness: 0.35,
        metalness: 0.2,
      });
    });
  }

  // The dark rim drawn just behind a shape, so its outline always shows.
  function rimMaterial() {
    return material("shape-rim", () => {
      return new THREE.MeshBasicMaterial({ color: 0x170d05, side: THREE.BackSide });
    });
  }

  // The soft gold halo around a glowing shape.
  function haloMaterial() {
    return material("shape-halo", () => {
      return new THREE.SpriteMaterial({
        map: canvasTexture("glow", 64, drawGlow),
        color: 0xffc85a,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      });
    });
  }

  // The geometry of one flat shape: a thin extrusion of a circle, square or
  // triangle, centred on its own middle.
  function flatGeometry(letter) {
    return geometry("flat|" + letter, () => {
      const outline = new THREE.Shape();
      if (letter === "C") {
        outline.absarc(0, 0, 0.5, 0, Math.PI * 2, false);
      } else if (letter === "S") {
        outline.moveTo(-0.45, -0.45);
        outline.lineTo(0.45, -0.45);
        outline.lineTo(0.45, 0.45);
        outline.lineTo(-0.45, 0.45);
        outline.closePath();
      } else {
        outline.moveTo(0, 0.55);
        outline.lineTo(0.53, -0.37);
        outline.lineTo(-0.53, -0.37);
        outline.closePath();
      }
      const result = new THREE.ExtrudeGeometry(outline, { depth: 0.12, bevelEnabled: false, curveSegments: 24 });
      result.center();
      return result;
    });
  }

  // The geometry of one solid: sphere, cube, pyramid (a four-sided cone), cylinder,
  // cone or prism (a three-sided column).
  function solidGeometry(code) {
    const sorted = sortedCode(code);
    return geometry("solid|" + sorted, () => {
      if (sorted === "CC") {
        return new THREE.SphereGeometry(0.5, 28, 18);
      }
      if (sorted === "SS") {
        return new THREE.BoxGeometry(0.8, 0.8, 0.8);
      }
      if (sorted === "TT") {
        const pyramid = new THREE.ConeGeometry(0.62, 0.9, 4);
        pyramid.rotateY(Math.PI / 4);
        return pyramid;
      }
      if (sorted === "CS") {
        return new THREE.CylinderGeometry(0.42, 0.42, 0.9, 28);
      }
      if (sorted === "CT") {
        return new THREE.ConeGeometry(0.5, 0.95, 28);
      }
      return new THREE.CylinderGeometry(0.55, 0.55, 0.8, 3);
    });
  }

  // A mesh for a shape code: one letter is a flat shape, two letters a solid.
  // `look` is "solid", "ghost" or "shadow" (see shapeMaterial). A solid or ghost
  // look gets a dark rim so its outline shows on the pale stone, and a solid
  // look a gold halo too, as children of the mesh.
  function shapeMesh(code, look) {
    const sorted = sortedCode(code);
    let shapeGeometry = solidGeometry(sorted);
    if (sorted.length === 1) {
      shapeGeometry = flatGeometry(sorted);
    }
    const mesh = new THREE.Mesh(shapeGeometry, shapeMaterial(sorted, look));
    if (look === "solid" || look === "ghost") {
      const rim = new THREE.Mesh(shapeGeometry, rimMaterial());
      if (sorted.length === 1) {
        rim.scale.set(1.16, 1.16, 1.4);
      } else {
        rim.scale.setScalar(1.09);
      }
      mesh.add(rim);
    }
    if (look === "solid") {
      const halo = new THREE.Sprite(haloMaterial());
      halo.scale.setScalar(2.1);
      mesh.add(halo);
    }
    return mesh;
  }

  // A plain lit material of one colour, shared by key.
  function plain(colourValue, roughness, emissiveValue, emissiveIntensity) {
    const key = "plain|" + colourValue + "|" + roughness + "|" + emissiveValue + "|" + emissiveIntensity;
    return material(key, () => {
      return new THREE.MeshStandardMaterial({
        color: colourValue,
        roughness: roughness,
        metalness: 0.05,
        emissive: emissiveValue,
        emissiveIntensity: emissiveIntensity,
      });
    });
  }

  // Adds a box to a group at a position and returns it.
  function addBox(group, width, height, depth, positionX, positionY, positionZ, materialToUse) {
    const box = new THREE.Mesh(geometry(`box|${width}|${height}|${depth}`, () => {
      return new THREE.BoxGeometry(width, height, depth);
    }), materialToUse);
    box.position.set(positionX, positionY, positionZ);
    group.add(box);
    return box;
  }

  /* The figures. */

  // The pale stone the baskets, fins and ribs are made of.
  function paleStone() {
    return plain(0xeef0f8, 0.8, 0xc9cfe6, 0.35);
  }

  // The woven basket a statue stands on: two pale rims joined by strands that
  // cross each other, with a flat top. About 0.45 tall and 1.2 wide.
  function basketGeometry() {
    return geometry("basket", () => {
      const parts = [];
      const strandCount = 9;
      for (let index = 0; index < strandCount; index = index + 1) {
        const angle = (index / strandCount) * Math.PI * 2;
        for (const twist of [0.75, -0.75]) {
          const points = [];
          for (let step = 0; step <= 4; step = step + 1) {
            const along = step / 4;
            const radius = 0.42 + 0.2 * along + Math.sin(along * Math.PI) * 0.05;
            const turn = angle + twist * along;
            points.push(new THREE.Vector3(Math.cos(turn) * radius, 0.03 + along * 0.42, Math.sin(turn) * radius));
          }
          const strand = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 10, 0.022, 4, false);
          parts.push(part(strand, 0, 0, 0, 0, 0, 0, 1, 1, 1));
        }
      }
      parts.push(part(new THREE.TorusGeometry(0.62, 0.035, 6, 36), 0, 0.45, 0, Math.PI / 2, 0, 0, 1, 1, 1));
      parts.push(part(new THREE.TorusGeometry(0.42, 0.03, 6, 30), 0, 0.03, 0, Math.PI / 2, 0, 0, 1, 1, 1));
      parts.push(part(new THREE.CylinderGeometry(0.6, 0.6, 0.04, 30), 0, 0.43, 0, 0, 0, 0, 1, 1, 1));
      return mergeParts(parts);
    });
  }

  // A woven basket pedestal on its own. `isGlowing` lights its top gold (a
  // pedestal you can put a Ghost on).
  function basketFigure(isGlowing) {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(basketGeometry(), paleStone()));
    if (isGlowing) {
      const glow = new THREE.Mesh(geometry("basket-glow", () => {
        return new THREE.CylinderGeometry(0.56, 0.56, 0.05, 30);
      }), plain(0xffd27a, 0.4, 0xffb53a, 1.1));
      glow.position.y = 0.45;
      group.add(glow);
    }
    return group;
  }

  // The statue's red body: legs, body, the cloak at its back, a hanging left arm
  // and a right arm raised with the palm up. It stands 0.45 up, on its basket.
  function statueSkinGeometry() {
    return geometry("statue-skin", () => {
      const base = 0.45;
      const parts = [];
      parts.push(limb([-0.13, base + 0.8, 0], [-0.14, base + 0.06, 0.02], 0.12, 0.08));
      parts.push(limb([0.13, base + 0.8, 0], [0.14, base + 0.06, 0.02], 0.12, 0.08));
      parts.push(part(new THREE.BoxGeometry(0.13, 0.08, 0.24), -0.12, base + 0.04, 0.06, 0, 0, 0, 1, 1, 1));
      parts.push(part(new THREE.BoxGeometry(0.13, 0.08, 0.24), 0.12, base + 0.04, 0.06, 0, 0, 0, 1, 1, 1));
      parts.push(part(new THREE.CylinderGeometry(0.33, 0.22, 0.62, 14), 0, base + 1.12, 0, 0, 0, 0, 1, 1, 0.7));
      parts.push(part(new THREE.CylinderGeometry(0.22, 0.25, 0.3, 14), 0, base + 0.72, 0, 0, 0, 0, 1, 1, 0.75));
      parts.push(part(new THREE.SphereGeometry(0.16, 12, 10), -0.33, base + 1.38, 0, 0, 0, 0, 1.1, 0.85, 1));
      parts.push(part(new THREE.SphereGeometry(0.16, 12, 10), 0.33, base + 1.38, 0, 0, 0, 0, 1.1, 0.85, 1));
      parts.push(part(new THREE.CylinderGeometry(0.26, 0.4, 1.2, 14, 1, true, Math.PI / 2 + 0.35, Math.PI - 0.7), 0, base + 0.84, -0.02, 0, 0, 0, 1, 1, 0.8));
      parts.push(limb([-0.36, base + 1.36, 0], [-0.42, base + 0.98, 0.02], 0.085, 0.07));
      parts.push(limb([-0.42, base + 0.98, 0.02], [-0.43, base + 0.62, 0.08], 0.07, 0.055));
      parts.push(part(new THREE.SphereGeometry(0.065, 8, 6), -0.43, base + 0.57, 0.09, 0, 0, 0, 1, 1.3, 1));
      parts.push(limb([0.36, base + 1.36, 0], [0.5, base + 1.1, 0.1], 0.085, 0.07));
      parts.push(limb([0.5, base + 1.1, 0.1], [0.52, base + 1.46, 0.26], 0.07, 0.055));
      parts.push(part(new THREE.SphereGeometry(0.08, 8, 6), 0.53, base + 1.5, 0.28, 0, 0, 0, 1.3, 0.45, 1.1));
      return mergeParts(parts);
    });
  }

  // The statue's dark parts: the belt and the shadowed face under the hood.
  function statueDarkGeometry() {
    return geometry("statue-dark", () => {
      const base = 0.45;
      const parts = [];
      parts.push(part(new THREE.CylinderGeometry(0.24, 0.24, 0.1, 14), 0, base + 0.86, 0, 0, 0, 0, 1, 1, 0.75));
      parts.push(part(new THREE.SphereGeometry(0.12, 12, 10), 0, base + 1.58, 0.02, 0, 0, 0, 1, 1.1, 1));
      return mergeParts(parts);
    });
  }

  // The statue's hood: a shell open at the front, its peak swept back.
  function statueHoodGeometry() {
    return geometry("statue-hood", () => {
      const base = 0.45;
      const parts = [];
      parts.push(part(new THREE.SphereGeometry(0.16, 16, 12, Math.PI / 2 + 0.75, Math.PI * 2 - 1.5, 0, Math.PI * 0.75), 0, base + 1.6, 0, 0, 0, 0, 1, 1.15, 1));
      parts.push(part(new THREE.ConeGeometry(0.12, 0.3, 12), 0, base + 1.84, -0.07, -0.55, 0, 0, 1, 1, 1));
      parts.push(part(new THREE.CylinderGeometry(0.15, 0.26, 0.22, 14, 1, true), 0, base + 1.42, 0, 0, 0, 0, 1, 1, 0.8));
      return mergeParts(parts);
    });
  }

  // A red hooded statue (a guardian made of stone) on its woven basket, its right
  // hand raised palm up under the shape it holds. About 2.4 units tall.
  // `userData.hold` is the point (in the statue's own space) where its shape
  // floats. `accent` (a colour value or null) lights a ring at its feet;
  // `isLit` makes the red glow brighter.
  function statueFigure(accent, isLit) {
    const group = new THREE.Group();
    let glowAmount = 0.45;
    if (isLit) {
      glowAmount = 0.7;
    }
    const skin = material("statue-skin|" + glowAmount, () => {
      return new THREE.MeshStandardMaterial({
        map: canvasTexture("statue-skin", 128, drawStatueSkin),
        roughness: 0.5,
        metalness: 0.2,
        emissive: 0x7a0c26,
        emissiveIntensity: glowAmount,
        side: THREE.DoubleSide,
      });
    });
    const hood = material("statue-hood|" + glowAmount, () => {
      return new THREE.MeshStandardMaterial({
        color: 0xa51a3c,
        roughness: 0.55,
        metalness: 0.15,
        emissive: 0x6a0a20,
        emissiveIntensity: glowAmount,
        side: THREE.DoubleSide,
      });
    });
    const dark = plain(0x1d070e, 0.7, 0x000000, 0);
    group.add(new THREE.Mesh(basketGeometry(), paleStone()));
    group.add(new THREE.Mesh(statueSkinGeometry(), skin));
    group.add(new THREE.Mesh(statueHoodGeometry(), hood));
    group.add(new THREE.Mesh(statueDarkGeometry(), dark));
    if (accent !== null) {
      const ring = new THREE.Mesh(geometry("statue-ring", () => {
        return new THREE.RingGeometry(0.74, 0.9, 40);
      }), material("ring|" + accent, () => {
        return new THREE.MeshBasicMaterial({ color: accent, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
      }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.02;
      group.add(ring);
    }
    group.userData.hold = new THREE.Vector3(0.53, 2.3, 0.3);
    return group;
  }

  // A Hive knight's bony armour: bent legs, a hunched body, long arms with
  // claws, spiked shoulders and a helmet with a crest swept back.
  function knightBoneGeometry() {
    return geometry("knight-bone", () => {
      const parts = [];
      for (const side of [-1, 1]) {
        parts.push(limb([side * 0.16, 1.0, 0], [side * 0.21, 0.56, 0.14], 0.1, 0.08));
        parts.push(limb([side * 0.21, 0.56, 0.14], [side * 0.2, 0.1, -0.06], 0.08, 0.06));
        parts.push(part(new THREE.ConeGeometry(0.07, 0.3, 5), side * 0.2, 0.05, 0.1, Math.PI / 2, 0, 0, 1, 1, 1));
        parts.push(limb([side * 0.36, 1.55, 0], [side * 0.48, 1.15, 0.12], 0.085, 0.07));
        parts.push(limb([side * 0.48, 1.15, 0.12], [side * 0.44, 0.78, 0.22], 0.07, 0.06));
        parts.push(part(new THREE.ConeGeometry(0.05, 0.22, 4), side * 0.44, 0.66, 0.26, 0.3, 0, 0, 1, 1, 1));
        parts.push(part(new THREE.ConeGeometry(0.16, 0.42, 5), side * 0.4, 1.68, -0.02, 0, 0, -side * 0.55, 1, 1, 1));
        parts.push(part(new THREE.ConeGeometry(0.05, 0.3, 4), side * 0.13, 1.95, -0.08, -0.7, 0, -side * 0.5, 1, 1, 1));
      }
      parts.push(part(new THREE.BoxGeometry(0.42, 0.18, 0.26), 0, 1.0, 0, 0, 0, 0, 1, 1, 1));
      parts.push(part(new THREE.SphereGeometry(0.36, 14, 10), 0, 1.36, 0, 0.3, 0, 0, 1, 1.15, 0.78));
      parts.push(part(new THREE.SphereGeometry(0.15, 12, 10), 0, 1.74, 0.12, 0, 0, 0, 0.95, 1.1, 1.3));
      parts.push(part(new THREE.ConeGeometry(0.1, 0.55, 6), 0, 1.96, -0.12, -1.0, 0, 0, 1, 1, 1));
      return mergeParts(parts);
    });
  }

  // The knight's ragged cloth hanging in front of its legs.
  function knightClothGeometry() {
    return geometry("knight-cloth", () => {
      return mergeParts([
        part(new THREE.BoxGeometry(0.3, 0.55, 0.02), 0, 0.72, 0.16, 0.1, 0, 0, 1, 1, 1),
        part(new THREE.BoxGeometry(0.34, 0.5, 0.02), 0, 0.76, -0.15, -0.1, 0, 0, 1, 1, 1),
      ]);
    });
  }

  // A dark Hive knight about two units tall that holds a shape above its head.
  // `userData.hold` is that spot. `isDown` lays it on its side.
  function knightFigure(isDown) {
    const group = new THREE.Group();
    const bone = plain(0x4b453f, 0.7, 0x16110d, 0.4);
    const cloth = plain(0x2a1d18, 0.95, 0x000000, 0);
    const eye = plain(0x9dffb0, 0.3, 0x5dff86, 1.6);
    group.add(new THREE.Mesh(knightBoneGeometry(), bone));
    group.add(new THREE.Mesh(knightClothGeometry(), cloth));
    const eyeMesh = new THREE.Mesh(geometry("knight-eye", () => {
      return new THREE.SphereGeometry(0.05, 8, 6);
    }), eye);
    eyeMesh.position.set(0, 1.76, 0.31);
    eyeMesh.scale.set(1.6, 0.6, 0.6);
    group.add(eyeMesh);
    group.userData.hold = new THREE.Vector3(0, 2.55, 0);
    if (isDown) {
      group.rotation.z = Math.PI / 2;
      group.position.y = 0.3;
    }
    return group;
  }

  // A Hive ogre's heavy body: thick legs, a huge hunched back, long arms down
  // to the ground and a small head with glowing growths over the eyes.
  function ogreHideGeometry() {
    return geometry("ogre-hide", () => {
      const parts = [];
      for (const side of [-1, 1]) {
        parts.push(limb([side * 0.42, 1.3, 0], [side * 0.5, 0.7, 0.15], 0.28, 0.24));
        parts.push(limb([side * 0.5, 0.7, 0.15], [side * 0.48, 0.08, 0], 0.24, 0.2));
        parts.push(part(new THREE.SphereGeometry(0.42, 12, 10), side * 0.75, 2.45, -0.05, 0, 0, 0, 1, 0.85, 0.9));
        parts.push(limb([side * 0.95, 2.35, 0.05], [side * 1.2, 1.5, 0.3], 0.24, 0.2));
        parts.push(limb([side * 1.2, 1.5, 0.3], [side * 1.12, 0.55, 0.45], 0.2, 0.22));
        parts.push(part(new THREE.SphereGeometry(0.26, 10, 8), side * 1.12, 0.42, 0.48, 0, 0, 0, 1, 0.8, 1.1));
      }
      parts.push(part(new THREE.SphereGeometry(0.62, 16, 12), 0, 1.45, 0.05, 0, 0, 0, 1.05, 0.7, 0.85));
      parts.push(part(new THREE.SphereGeometry(0.85, 18, 14), 0, 2.2, -0.1, 0.35, 0, 0, 1.05, 0.85, 0.85));
      parts.push(part(new THREE.SphereGeometry(0.28, 12, 10), 0, 2.45, 0.68, 0, 0, 0, 1, 0.95, 1.1));
      return mergeParts(parts);
    });
  }

  // A big dark Hive ogre, about three units tall. `userData.hold` is above its
  // head.
  function ogreFigure() {
    const group = new THREE.Group();
    const hide = plain(0x3d3631, 0.8, 0x140c0a, 0.4);
    const growth = plain(0x9dffb0, 0.3, 0x4cff7a, 1.4);
    group.add(new THREE.Mesh(ogreHideGeometry(), hide));
    const eyes = new THREE.Mesh(geometry("ogre-eyes", () => {
      return new THREE.TorusGeometry(0.22, 0.06, 6, 18, Math.PI);
    }), growth);
    eyes.position.set(0, 2.5, 0.85);
    eyes.rotation.set(0.3, 0, 0);
    group.add(eyes);
    group.userData.hold = new THREE.Vector3(0, 3.6, 0);
    return group;
  }

  // A Ghost: a bright eye in a white shell of points, tinted in a guardian's colour.
  function ghostFigure(colourValue) {
    const shell = material("ghost|" + colourValue, () => {
      return new THREE.MeshStandardMaterial({ color: 0xf1f3fa, emissive: colourValue, emissiveIntensity: 0.65, roughness: 0.35, metalness: 0.3, flatShading: true });
    });
    const points = new THREE.Mesh(geometry("ghost-shell", () => {
      const parts = [part(new THREE.IcosahedronGeometry(0.2, 0), 0, 0, 0, 0, 0, 0, 1, 1, 1)];
      const directions = [[1, 1, -1], [-1, 1, -1], [1, -1, -1], [-1, -1, -1], [1, 1, 0.4], [-1, 1, 0.4], [1, -1, 0.4], [-1, -1, 0.4]];
      for (const direction of directions) {
        const tip = new THREE.Vector3(direction[0], direction[1], direction[2]).normalize();
        const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tip);
        const matrix = new THREE.Matrix4();
        matrix.compose(tip.clone().multiplyScalar(0.2), rotation, new THREE.Vector3(1, 1, 1));
        parts.push({ geometry: new THREE.ConeGeometry(0.11, 0.26, 4), matrix: matrix });
      }
      return mergeParts(parts);
    }), shell);
    const eye = new THREE.Mesh(geometry("ghost-eye", () => {
      return new THREE.SphereGeometry(0.09, 12, 8);
    }), material("ghost-eye", () => {
      return new THREE.MeshBasicMaterial({ color: 0xc9f4ff });
    }));
    eye.position.set(0, 0, 0.2);
    const group = new THREE.Group();
    group.add(points);
    group.add(eye);
    return group;
  }

  // A cluster of tall pale fins, like the carved stone slabs around the rooms:
  // gently curved slabs with rounded tops, fanned out from the middle, the
  // tallest `height` units high.
  function finCluster(count, height) {
    const finGeometry = geometry("fins|" + count + "|" + height, () => {
      const parts = [];
      for (let index = 0; index < count; index = index + 1) {
        const offset = index - (count - 1) / 2;
        const finHeight = height * (1 - Math.abs(offset) * 0.16);
        const turn = offset * 0.32;
        const placeX = offset * 0.34;
        const placeZ = Math.abs(offset) * 0.12;
        parts.push(part(new THREE.CylinderGeometry(0.9, 0.9, finHeight, 8, 1, true, -0.24, 0.48), placeX, finHeight / 2, placeZ - 0.9, 0, turn, 0, 1, 1, 1));
        parts.push(part(new THREE.CylinderGeometry(0.21, 0.21, 0.06, 12, 1, false, 0, Math.PI), placeX, finHeight, placeZ, Math.PI / 2, turn, 0, 1, 1, 1));
        parts.push(part(new THREE.ConeGeometry(0.3, 0.5, 6, 1, true), placeX, 0.22, placeZ - 0.05, 0, 0, 0, 1, 1, 0.6));
      }
      return mergeParts(parts);
    });
    const finMaterial = material("fin-stone", () => {
      return new THREE.MeshStandardMaterial({ color: 0xeef0f8, roughness: 0.8, metalness: 0.05, emissive: 0xc9cfe6, emissiveIntensity: 0.3, side: THREE.DoubleSide });
    });
    return new THREE.Mesh(finGeometry, finMaterial);
  }

  // Frees everything this kit cached.
  function dispose() {
    for (const cached of geometries.values()) {
      cached.dispose();
    }
    for (const cached of materials.values()) {
      cached.dispose();
    }
    for (const texture of textures.values()) {
      texture.dispose();
    }
    geometries.clear();
    materials.clear();
    textures.clear();
  }

  return {
    THREE: THREE,
    geometry: geometry,
    material: material,
    shapeMesh: shapeMesh,
    plain: plain,
    addBox: addBox,
    latticeMaterial: latticeMaterial,
    floorMaterial: floorMaterial,
    paleStone: paleStone,
    basketFigure: basketFigure,
    statueFigure: statueFigure,
    knightFigure: knightFigure,
    ogreFigure: ogreFigure,
    ghostFigure: ghostFigure,
    finCluster: finCluster,
    dispose: dispose,
  };
}

/* The scene host: renderer, loop, picking, labels, still-view fallback. */

// Builds a scene inside `container` and returns its controls.
// options: { reducedMotion, onPick({ act, n }), threeUrl }.
// config: { kind, build(kit, host) -> world, createStill(wrapper, options) -> still }.
//   world: { update(view), animate(seconds, deltaSeconds), notify(event),
//            hasEffects(), dispose() }; during update() and animate() it calls
//            host.setPicks(list) and host.setLabels(list) and host.setCamera(...).
//   still: { update(view), notify(event), dispose() }.
export async function createSceneHost(container, options, config) {
  let given = options;
  if (given === undefined || given === null) {
    given = {};
  }
  const motion = watchMotion(given.reducedMotion);
  const wrapper = document.createElement("div");
  wrapper.className = "vy-scene-wrap vy-scene-" + config.kind;
  container.appendChild(wrapper);
  let latestView = null;
  let isDisposed = false;
  let isPaused = false;
  let active = null;

  // Replaces the 3D view with the still view (WebGL missing or lost).
  function swapToStill() {
    if (isDisposed) {
      return;
    }
    if (active !== null) {
      active.dispose();
    }
    wrapper.innerHTML = "";
    active = createStillControls(wrapper, given, config);
    if (latestView !== null) {
      active.update(latestView);
    }
  }

  if (!canUseWebGl2()) {
    active = createStillControls(wrapper, given, config);
  } else {
    try {
      const THREE = await loadThree(given.threeUrl);
      active = createWebGlControls(THREE, wrapper, given, config, motion, swapToStill);
    } catch (error) {
      console.warn("[verity] the 3D scene could not start; showing the still view", error);
      wrapper.innerHTML = "";
      active = createStillControls(wrapper, given, config);
    }
  }

  motion.onChange((isReduced) => {
    active.setReducedMotion(isReduced);
  });

  return {
    // Shows a new view (the plain JSON from viewFor). Cheap when nothing changed.
    update(view) {
      latestView = view;
      active.update(view);
    },
    // Tells the scene about something the player just did ({ kind: "send", n }),
    // so it can play a short effect. Ignored with reduced motion.
    notify(event) {
      active.notify(event);
    },
    setReducedMotion(flag) {
      motion.setExplicit(flag);
    },
    resize() {
      active.resize();
    },
    pause() {
      isPaused = true;
      active.pause();
    },
    resume() {
      isPaused = false;
      active.resume();
    },
    // Frees the loop, listeners, GPU memory and the canvas. Safe to call twice.
    dispose() {
      if (isDisposed) {
        return;
      }
      isDisposed = true;
      motion.dispose();
      active.dispose();
      wrapper.remove();
    },
    isWebGl() {
      return active.isWebGl;
    },
    isPaused() {
      return isPaused;
    },
  };
}

// The still view as a set of controls with the same names as the 3D view.
function createStillControls(wrapper, options, config) {
  wrapper.classList.add("vy-still");
  // The still view can scroll on a small screen, so it takes the focus and has a name,
  // which lets a keyboard player scroll it too.
  wrapper.setAttribute("tabindex", "0");
  wrapper.setAttribute("role", "region");
  wrapper.setAttribute("aria-label", "Picture of the scene");
  const still = config.createStill(wrapper, options);
  return {
    isWebGl: false,
    update(view) {
      still.update(view);
    },
    notify(event) {
      still.notify(event);
    },
    setReducedMotion() {},
    resize() {},
    pause() {},
    resume() {},
    dispose() {
      still.dispose();
    },
  };
}

// The WebGL view: renderer, camera, loop, picks and labels around a world
// made by config.build.
function createWebGlControls(THREE, wrapper, options, config, motion, swapToStill) {
  const canvasHolder = document.createElement("div");
  canvasHolder.className = "vy-canvas-holder";
  const labelLayer = document.createElement("div");
  labelLayer.className = "vy-labels";
  labelLayer.setAttribute("aria-hidden", "true");

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "default" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.setAttribute("aria-hidden", "true");
  renderer.domElement.className = "vy-canvas";
  canvasHolder.appendChild(renderer.domElement);
  wrapper.appendChild(canvasHolder);
  wrapper.appendChild(labelLayer);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 80);
  const kit = createKit(THREE);
  const state = {
    isReduced: motion.isReduced(),
    isPaused: false,
    isDisposed: false,
    isContextLost: false,
    frameHandle: 0,
    giveUpTimer: 0,
    lastTime: 0,
    width: 0,
    height: 0,
    picks: [],
    pickPositions: [],
    labels: new Map(),
    framing: { position: new THREE.Vector3(0, 2, 8), target: new THREE.Vector3(0, 1.4, 0), halfWidth: 5, baseFov: 45 },
    hasPendingDraw: false,
  };

  // The little interface the world uses to talk to the host.
  const host = {
    // Gives the host the points to listen for clicks on: [{ position: Vector3,
    // radius (pixels), act, n }]. Replaces the old list.
    setPicks(list) {
      state.picks = list;
    },
    // Gives the host the HTML labels to float over the scene: [{ key, html,
    // position: Vector3, className }]. Replaces the old list.
    setLabels(list) {
      applyLabels(list);
    },
    // Sets where the camera stands, what it looks at, and the half width (world
    // units at the look-at distance) that must always fit across the screen.
    setCamera(position, target, halfWidth) {
      state.framing.position.copy(position);
      state.framing.target.copy(target);
      state.framing.halfWidth = halfWidth;
      fitCamera();
      requestDraw();
    },
    // Asks for one more frame (needed with reduced motion, where there is no loop).
    requestDraw: requestDraw,
    scene: scene,
  };
  const world = config.build(kit, host);

  // Keeps the HTML labels in step with the list the world gave: adds new ones,
  // updates changed text and removes the ones that are gone.
  function applyLabels(list) {
    const seen = new Set();
    for (const label of list) {
      seen.add(label.key);
      let entry = state.labels.get(label.key);
      if (entry === undefined) {
        const element = document.createElement("div");
        element.className = "vy-label";
        labelLayer.appendChild(element);
        entry = { element: element, html: "", position: label.position };
        state.labels.set(label.key, entry);
      }
      entry.position = label.position;
      entry.isBelow = Boolean(label.isBelow);
      if (entry.html !== label.html || entry.className !== label.className) {
        entry.html = label.html;
        entry.className = label.className;
        entry.element.className = "vy-label " + label.className;
        entry.element.innerHTML = label.html;
      }
    }
    for (const [key, entry] of state.labels) {
      if (!seen.has(key)) {
        entry.element.remove();
        state.labels.delete(key);
      }
    }
  }

  // Sets the camera's field of view so the half width always fits across the
  // screen, however tall and narrow the scene is.
  function fitCamera() {
    camera.position.copy(state.framing.position);
    camera.lookAt(state.framing.target);
    let aspect = 1.6;
    if (state.height > 0) {
      aspect = state.width / state.height;
    }
    const distance = state.framing.position.distanceTo(state.framing.target);
    const wanted = Math.tan((state.framing.baseFov * Math.PI) / 360);
    const needed = state.framing.halfWidth / (distance * aspect);
    const half = Math.max(wanted, needed);
    camera.fov = (Math.atan(half) * 360) / Math.PI;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  // Resizes the canvas to its container.
  function resize() {
    if (state.isDisposed) {
      return;
    }
    const rectangle = wrapper.getBoundingClientRect();
    const width = Math.max(1, Math.round(rectangle.width));
    const height = Math.max(1, Math.round(rectangle.height));
    if (width === state.width && height === state.height) {
      return;
    }
    state.width = width;
    state.height = height;
    renderer.setPixelRatio(roomPixelRatio());
    renderer.setSize(width, height, false);
    fitCamera();
    requestDraw();
  }
  const resizeObserver = new ResizeObserver(() => {
    resize();
  });
  resizeObserver.observe(wrapper);

  // Moves each label to where its point is on the screen and records where each
  // clickable point is, in pixels.
  function projectEverything() {
    camera.updateMatrixWorld();
    const point = new THREE.Vector3();
    for (const entry of state.labels.values()) {
      point.copy(entry.position).project(camera);
      const screenX = ((point.x + 1) / 2) * state.width;
      const screenY = ((1 - point.y) / 2) * state.height;
      let lift = "-100%";
      if (entry.isBelow) {
        lift = "6px";
      }
      entry.element.style.transform = `translate(${screenX.toFixed(1)}px, ${screenY.toFixed(1)}px) translate(-50%, ${lift})`;
      let display = "";
      if (point.z > 1) {
        display = "none";
      }
      entry.element.style.display = display;
    }
    state.pickPositions = [];
    for (const pick of state.picks) {
      point.copy(pick.position).project(camera);
      state.pickPositions.push({
        x: ((point.x + 1) / 2) * state.width,
        y: ((1 - point.y) / 2) * state.height,
        radius: pick.radius,
        act: pick.act,
        n: pick.n,
      });
    }
  }

  // Draws one frame.
  function draw() {
    projectEverything();
    renderer.render(scene, camera);
  }

  // The frame loop: advances the world's animation and draws.
  function frame(now) {
    state.frameHandle = 0;
    if (state.isDisposed || state.isPaused || state.isContextLost) {
      return;
    }
    const seconds = now / 1000;
    let delta = 0;
    if (state.lastTime > 0) {
      delta = Math.min(0.1, seconds - state.lastTime);
    }
    state.lastTime = seconds;
    if (!state.isReduced) {
      world.animate(seconds, delta);
    }
    draw();
    if (!state.isReduced || world.hasEffects()) {
      state.frameHandle = requestAnimationFrame(frame);
    }
  }

  // Makes sure a frame will be drawn soon (reduced motion has no loop).
  function requestDraw() {
    if (state.isDisposed || state.isPaused || state.isContextLost) {
      return;
    }
    if (state.frameHandle === 0) {
      state.frameHandle = requestAnimationFrame(frame);
    }
  }

  // How much further than its radius a press may be from a clickable point. The radii are
  // meant for a view of the height .vy-scene has in verity.css (55% of the window, 520 at
  // most). Beside the panel on a computer the view is taller and everything in it is
  // bigger (wide-games.css), so the radii grow by as much. They never shrink.
  function pickScale() {
    const usualHeight = Math.min(window.innerHeight * 0.55, 520);
    return Math.max(1, state.height / Math.max(1, usualHeight));
  }

  // The nearest clickable point to a pointer press, inside its own radius.
  function pickAt(pointerX, pointerY) {
    let best = null;
    let bestDistance = Infinity;
    const scale = pickScale();
    for (const pick of state.pickPositions) {
      const distance = Math.hypot(pick.x - pointerX, pick.y - pointerY);
      if (distance <= pick.radius * scale && distance < bestDistance) {
        best = pick;
        bestDistance = distance;
      }
    }
    return best;
  }

  // A press on the scene acts on the nearest clickable thing.
  function onPointerDown(event) {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }
    const rectangle = wrapper.getBoundingClientRect();
    const found = pickAt(event.clientX - rectangle.left, event.clientY - rectangle.top);
    if (found !== null && typeof options.onPick === "function") {
      options.onPick({ act: found.act, n: found.n });
    }
  }

  // Shows a pointer cursor over anything that can be clicked.
  function onPointerMove(event) {
    const rectangle = wrapper.getBoundingClientRect();
    const found = pickAt(event.clientX - rectangle.left, event.clientY - rectangle.top);
    let cursor = "";
    if (found !== null) {
      cursor = "pointer";
    }
    wrapper.style.cursor = cursor;
  }
  wrapper.addEventListener("pointerdown", onPointerDown);
  wrapper.addEventListener("pointermove", onPointerMove);

  // The WebGL context was lost: stop drawing, and swap to the still view if it
  // does not come back in time.
  function onContextLost(event) {
    event.preventDefault();
    state.isContextLost = true;
    window.clearTimeout(state.giveUpTimer);
    state.giveUpTimer = window.setTimeout(() => {
      if (state.isContextLost) {
        swapToStill();
      }
    }, CONTEXT_GIVE_UP_MILLISECONDS);
  }

  // The context is back: draw again.
  function onContextRestored() {
    state.isContextLost = false;
    window.clearTimeout(state.giveUpTimer);
    requestDraw();
  }
  renderer.domElement.addEventListener("webglcontextlost", onContextLost);
  renderer.domElement.addEventListener("webglcontextrestored", onContextRestored);

  // Stops the loop while the tab is hidden and starts it again after.
  function onVisibilityChange() {
    if (document.hidden) {
      if (state.frameHandle !== 0) {
        cancelAnimationFrame(state.frameHandle);
        state.frameHandle = 0;
      }
    } else {
      state.lastTime = 0;
      requestDraw();
    }
  }
  document.addEventListener("visibilitychange", onVisibilityChange);

  resize();
  requestDraw();

  return {
    isWebGl: true,
    update(view) {
      world.update(view);
      requestDraw();
    },
    notify(event) {
      if (state.isReduced) {
        return;
      }
      world.notify(event);
      requestDraw();
    },
    setReducedMotion(flag) {
      state.isReduced = Boolean(flag);
      state.lastTime = 0;
      requestDraw();
    },
    resize: resize,
    pause() {
      state.isPaused = true;
      if (state.frameHandle !== 0) {
        cancelAnimationFrame(state.frameHandle);
        state.frameHandle = 0;
      }
    },
    resume() {
      state.isPaused = false;
      state.lastTime = 0;
      requestDraw();
    },
    dispose() {
      if (state.isDisposed) {
        return;
      }
      state.isDisposed = true;
      if (state.frameHandle !== 0) {
        cancelAnimationFrame(state.frameHandle);
      }
      window.clearTimeout(state.giveUpTimer);
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      wrapper.removeEventListener("pointerdown", onPointerDown);
      wrapper.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored);
      world.dispose();
      kit.dispose();
      renderer.renderLists.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvasHolder.remove();
      labelLayer.remove();
    },
  };
}
