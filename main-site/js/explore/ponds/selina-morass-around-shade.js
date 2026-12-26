// Explore: how much of the sky each place in the Selina Morass sees (see
// selina-morass-around.js), as a picture from above that is painted once: under
// crowns, arches and the hut it is dark, with a few light spots in between.

import { seededRandom } from "../../fishing/fish-models.js";
import { countFor } from "../../fishing/scene-parts.js";

// The part of the world the picture shows, in metres.
export const SHADE_FIELD = { left: -128, far: -158, wide: 256, deep: 256 };

// Starts the picture. Red is how open the ground is, green the same for places a
// few metres up, which low things don't shade.
export function makeShade(THREE, quality) {
  const size = countFor(quality, 1024, 768, 512);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const random = seededRandom(7741);
  const scale = size / SHADE_FIELD.wide;
  pen.fillStyle = "rgb(255,255,255)";
  pen.fillRect(0, 0, size, size);
  pen.globalCompositeOperation = "multiply";

  // Darkens a soft round spot by `low` at the ground and `high` further up.
  function addBlob(pointX, pointZ, wide, low, high) {
    const placeX = (pointX - SHADE_FIELD.left) * scale;
    const placeY = (pointZ - SHADE_FIELD.far) * scale;
    const reach = Math.max(1.5, wide * scale);
    const shade = pen.createRadialGradient(placeX, placeY, 0, placeX, placeY, reach);
    const steps = [[0, 1], [0.45, 0.8], [0.75, 0.32], [1, 0]];
    for (const [away, share] of steps) {
      shade.addColorStop(away, "rgb(" + Math.round(255 * (1 - low * share)) + "," + Math.round(255 * (1 - high * share)) + ",255)");
    }
    pen.fillStyle = shade;
    pen.fillRect(placeX - reach, placeY - reach, reach * 2, reach * 2);
  }

  // Lets light through to a soft round spot again: `share` of what was missing.
  function addLight(pointX, pointZ, wide, share) {
    const placeX = (pointX - SHADE_FIELD.left) * scale;
    const placeY = (pointZ - SHADE_FIELD.far) * scale;
    const reach = wide * scale;
    const light = pen.createRadialGradient(placeX, placeY, 0, placeX, placeY, reach);
    const full = Math.round(255 * share);
    light.addColorStop(0, "rgb(" + full + "," + full + ",0)");
    light.addColorStop(0.6, "rgb(" + Math.round(full * 0.75) + "," + Math.round(full * 0.75) + ",0)");
    light.addColorStop(1, "rgb(0,0,0)");
    pen.globalCompositeOperation = "screen";
    pen.fillStyle = light;
    pen.fillRect(placeX - reach, placeY - reach, reach * 2, reach * 2);
    pen.globalCompositeOperation = "multiply";
  }

  return {
    addBlob,
    addLight,
    // Adds a clump of leaves, whose shade is broken up.
    addCrown(pointX, pointZ, wide, thick) {
      addBlob(pointX, pointZ, wide * 1.15, 0.26 * thick, 0.2 * thick);
      for (let spot = 0; spot < 3; spot += 1) {
        const turn = random() * 6.3;
        const away = wide * 0.75 * random();
        addBlob(pointX + Math.cos(turn) * away, pointZ + Math.sin(turn) * away, wide * (0.25 + 0.4 * random()), 0.36 * thick, 0.24 * thick);
      }
    },
    // Adds the shade under a root or limb given as [x, y, z, radius].
    addRoot(points) {
      for (let index = 1; index < points.length; index += 1) {
        const from = points[index - 1];
        const to = points[index];
        const steps = Math.ceil(Math.hypot(to[0] - from[0], to[2] - from[2]) / 1.2);
        for (let step = 0; step <= steps; step += 1) {
          const share = step / Math.max(1, steps);
          const above = from[1] + (to[1] - from[1]) * share;
          addBlob(from[0] + (to[0] - from[0]) * share, from[2] + (to[2] - from[2]) * share, from[3] * 1.9 + 0.35 * Math.max(0, above), 0.24 / (1 + 0.12 * Math.max(0, above)), 0.03);
        }
      }
    },
    // Ends it as a picture for the shader.
    finish() {
      const texture = new THREE.CanvasTexture(canvas);
      texture.flipY = false;
      texture.anisotropy = 2;
      return texture;
    },
  };
}
