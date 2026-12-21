// Fishing: small pictures of the fish models, for the journal.
//
// One tiny offscreen WebGL renderer draws a fish at a fixed three-quarter
// angle, reads the picture out as webp bytes, and frees the fish again. The
// page only ever gets a blob: URL for each picture, like every other picture
// on the site (js/image-blob.js).
// Pictures are remembered in memory, so each fish is only drawn once per
// mode. Without WebGL 2 (or if Three.js fails to load) render() resolves
// null and the journal shows a plain inline glyph instead.

import { buildFishModel } from "./fish-models.js";

export const THREE_URL = "/vendor/three/three.fishing.r187.min.js";

const FIELD_OF_VIEW_DEGREES = 28;

// Turns a data URL into a blob: URL holding the same bytes, or null when the
// data URL cannot be read.
function blobUrlOf(dataUrl) {
  if (typeof dataUrl !== "string") {
    return null;
  }
  const commaIndex = dataUrl.indexOf(",");
  if (!dataUrl.startsWith("data:") || commaIndex < 0) {
    return null;
  }
  const header = dataUrl.slice(5, commaIndex);
  let type = header.split(";")[0];
  if (type === "") {
    type = "image/png";
  }
  const text = atob(dataUrl.slice(commaIndex + 1));
  const bytes = new Uint8Array(text.length);
  for (let index = 0; index < text.length; index += 1) {
    bytes[index] = text.charCodeAt(index);
  }
  return URL.createObjectURL(new Blob([bytes], { type: type }));
}

// Whether this browser can open a WebGL 2 context at all (Three.js needs it).
// The test context is handed back at once.
function canUseWebGl2() {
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

// Creates the thumbnail renderer. Resolves with
// { render(fishId, { isSilhouette }) -> Promise<string | null>, dispose() }.
// The sizes default to 192 x 120.
export async function createThumbnailRenderer(options) {
  let settings = options;
  if (settings === undefined || settings === null) {
    settings = {};
  }
  let width = 192;
  let height = 120;
  let threeUrl = THREE_URL;
  if (settings.width !== undefined) {
    width = settings.width;
  }
  if (settings.height !== undefined) {
    height = settings.height;
  }
  if (settings.threeUrl !== undefined) {
    threeUrl = settings.threeUrl;
  }
  const cache = new Map();
  let isDisposed = false;
  let drawing = null;
  if (!canUseWebGl2()) {
    return makeUnavailableRenderer();
  }
  let THREE = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  try {
    THREE = await import(threeUrl);
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false });
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.setClearColor(0x000000, 0);
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW_DEGREES, width / height, 0.05, 50);
    scene.add(new THREE.HemisphereLight("#f4f8ff", "#5b6a72", 1.35));
    const keyLight = new THREE.PointLight("#fff4e0", 2.4, 0, 0);
    keyLight.position.set(-1.2, 2.2, 2.4);
    scene.add(keyLight);
    const fillLight = new THREE.PointLight("#9fd0ff", 0.9, 0, 0);
    fillLight.position.set(2.2, -0.6, 1.2);
    scene.add(fillLight);
  } catch (error) {
    console.warn("[fishing] the fish pictures could not start", error);
    if (renderer !== null) {
      renderer.dispose();
    }
    return makeUnavailableRenderer();
  }

  // Draws one fish and returns a blob: URL, or null if anything goes wrong.
  function drawFish(fishId, isSilhouette) {
    let model = null;
    try {
      model = buildFishModel(THREE, fishId, { quality: "medium", isSilhouette, hasGlow: false });
      model.group.rotation.y = -0.55;
      model.group.rotation.x = 0.1;
      scene.add(model.group);
      model.group.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model.group);
      const centreX = (box.min.x + box.max.x) * 0.5;
      const centreY = (box.min.y + box.max.y) * 0.5;
      const centreZ = (box.min.z + box.max.z) * 0.5;
      const sizeX = box.max.x - box.min.x;
      const sizeY = box.max.y - box.min.y;
      const sizeZ = box.max.z - box.min.z;
      const halfFieldRadians = (FIELD_OF_VIEW_DEGREES * Math.PI) / 360;
      const aspect = width / height;
      const fitHeight = (sizeY * 1.18) / (2 * Math.tan(halfFieldRadians));
      const fitWidth = (Math.max(sizeX, sizeZ) * 1.12) / (2 * Math.tan(halfFieldRadians) * aspect);
      const distance = Math.max(fitHeight, fitWidth) + sizeZ * 0.5;
      camera.position.set(centreX + distance * 0.18, centreY + distance * 0.2, centreZ + distance);
      camera.lookAt(centreX, centreY, centreZ);
      renderer.render(scene, camera);
      return blobUrlOf(renderer.domElement.toDataURL("image/webp", 0.85));
    } catch (error) {
      console.warn("[fishing] could not draw " + fishId, error);
      return null;
    } finally {
      if (model !== null) {
        scene.remove(model.group);
        model.dispose();
      }
    }
  }

  return {
    // Resolves with a blob: URL picture of the fish, or null when it cannot be drawn.
    // Calls are queued one after another so they never share the canvas.
    render(fishId, renderOptions) {
      let isSilhouette = false;
      if (renderOptions !== undefined && renderOptions !== null && renderOptions.isSilhouette === true) {
        isSilhouette = true;
      }
      let mode = "colour";
      if (isSilhouette) {
        mode = "silhouette";
      }
      const key = fishId + ":" + mode;
      if (cache.has(key)) {
        return Promise.resolve(cache.get(key));
      }
      if (isDisposed) {
        return Promise.resolve(null);
      }
      let previous = Promise.resolve();
      if (drawing !== null) {
        previous = drawing;
      }
      const next = previous.then(() => {
        if (isDisposed) {
          return null;
        }
        if (cache.has(key)) {
          return cache.get(key);
        }
        const pictureUrl = drawFish(fishId, isSilhouette);
        cache.set(key, pictureUrl);
        return pictureUrl;
      });
      drawing = next.then(
        () => {
          return undefined;
        },
        () => {
          return undefined;
        },
      );
      return next;
    },
    // Frees the renderer and gives its WebGL context back.
    dispose() {
      if (isDisposed) {
        return;
      }
      isDisposed = true;
      scene.traverse((object) => {
        if (object.geometry !== undefined) {
          object.geometry.dispose();
        }
      });
      renderer.renderLists.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      for (const pictureUrl of cache.values()) {
        if (pictureUrl !== null) {
          URL.revokeObjectURL(pictureUrl);
        }
      }
      cache.clear();
    },
  };
}

// The stand-in used when WebGL is not available: every picture is null.
function makeUnavailableRenderer() {
  return {
    // Never draws anything: resolves null, so the caller keeps its drawn fish.
    render() {
      return Promise.resolve(null);
    },
    // Nothing to free.
    dispose() {},
  };
}
