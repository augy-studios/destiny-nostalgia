// Which class of device the Destinillion flight runs on, and how much each class
// may draw. Memory is what makes a phone's browser close a page, so every
// class has a ceiling for the pictures, buffers and shapes the flight holds, and
// space/map-plan.js picks the maps that fit under it.
//
// How the files share the work:
//   space/device.js            the class and its limits (this file)
//   destinillion-trouble.js    remembers crashes: { steps } classes to go down
//   destinillion-journey.js    takes the class name in its option deviceClass
//
// Apart from readDeviceFacts() everything here is worked out from what it is
// handed, so that scripts/test-destinillion-loading.mjs can test it in Node.

const MEGABYTE = 1048576;

// The quality levels from least to most detail.
const QUALITY_ORDER = ["low", "medium", "high", "ultra"];

// The classes, heaviest first.
const CLASS_ORDER = ["computer", "modest", "tablet", "strong phone", "phone", "light", "still"];

// Per class (its ceilings are a judgement, not a measurement of real phones):
//   quality         the most detail it draws; the player's own choice is never exceeded
//   pixelRatioCap   the most screen pixels drawn per CSS pixel, each way
//   glareSamples    the most samples that smooth the edges in the glare pass, 0 for
//                   no glare pass at all
//   bufferPixels    the largest drawing buffer, in pixels
//   mapWidth        the widest map; earthWidth the same for Earth's colour, which
//                   fills more of the view than any other world
//   hasHeights      whether the Moon and Mercury load the maps for the shadows of
//                   their mountains, which ship in one large size only
//   hasFineRocks    whether the shapes of rocks may come 1024 wide instead of 512
//   takesFullMaps   true to load every map as wide as the quality level asks for,
//                   false to load only as much as can be seen on this screen
//   ceiling         the most memory the flight may count, in bytes
const CLASS_LIMITS = {
  computer: { quality: "ultra", pixelRatioCap: 2, glareSamples: 4, bufferPixels: 2400000, mapWidth: 4096, earthWidth: 4096, hasHeights: true, hasFineRocks: true, takesFullMaps: true, ceiling: 710 * MEGABYTE },
  modest: { quality: "high", pixelRatioCap: 1.5, glareSamples: 2, bufferPixels: 1300000, mapWidth: 2048, earthWidth: 2048, hasHeights: false, hasFineRocks: false, takesFullMaps: false, ceiling: 340 * MEGABYTE },
  tablet: { quality: "high", pixelRatioCap: 1.5, glareSamples: 2, bufferPixels: 1300000, mapWidth: 1024, earthWidth: 2048, hasHeights: false, hasFineRocks: false, takesFullMaps: false, ceiling: 175 * MEGABYTE },
  "strong phone": { quality: "high", pixelRatioCap: 2, glareSamples: 2, bufferPixels: 450000, mapWidth: 1024, earthWidth: 2048, hasHeights: false, hasFineRocks: false, takesFullMaps: false, ceiling: 135 * MEGABYTE },
  phone: { quality: "medium", pixelRatioCap: 1.5, glareSamples: 0, bufferPixels: 350000, mapWidth: 1024, earthWidth: 1024, hasHeights: false, hasFineRocks: false, takesFullMaps: false, ceiling: 110 * MEGABYTE },
  light: { quality: "low", pixelRatioCap: 1, glareSamples: 0, bufferPixels: 200000, mapWidth: 512, earthWidth: 1024, hasHeights: false, hasFineRocks: false, takesFullMaps: false, ceiling: 50 * MEGABYTE },
};

// The drawing settings of each quality level. The class then lowers them.
//   pixelRatioCap      the most screen pixels per CSS pixel
//   leastPixelRatio    the least of them: ultra draws an ordinary screen finer than it
//                      is, which smooths thin things
//   glareSamples       samples that smooth the edges of the glare pass's picture
//                      (space/glare.js); 0 draws straight to the screen, with the
//                      browser's own smoothing if `isAntialiased`
//   anisotropy         how sharp maps stay when seen at a slant
//   dustCount          grains of space dust that stream past in a flight
//   mapWidth           the widest map the level loads on any device
const QUALITY_SETTINGS = {
  ultra: { pixelRatioCap: 3, leastPixelRatio: 1.5, glareSamples: 4, isAntialiased: false, anisotropy: 16, dustCount: 120, mapWidth: 4096 },
  high: { pixelRatioCap: 2, leastPixelRatio: 0.5, glareSamples: 4, isAntialiased: false, anisotropy: 8, dustCount: 90, mapWidth: 2048 },
  medium: { pixelRatioCap: 1.5, leastPixelRatio: 0.5, glareSamples: 0, isAntialiased: true, anisotropy: 4, dustCount: 70, mapWidth: 1024 },
  low: { pixelRatioCap: 1, leastPixelRatio: 0.5, glareSamples: 0, isAntialiased: false, anisotropy: 2, dustCount: 45, mapWidth: 1024 },
};

// Below these a device counts as weak, whatever else it says.
const WEAK_MEMORY = 2;
const WEAK_TEXTURE_SIZE = 4096;
const SOFTWARE_RENDERER = /swiftshader|llvmpipe|basic render/i;

// A computer below these is a modest one.
const MODEST_MEMORY = 4;
const FULL_TEXTURE_SIZE = 8192;

// A touch screen whose short side is at least this many CSS pixels is a tablet.
const TABLET_SHORT_SIDE = 600;

const STRONG_PHONE_MEMORY = 8;
const STRONG_PHONE_PIXEL_RATIO = 3;
// The long side, in CSS pixels, of the smallest iPhone that counts as strong. The older
// Plus models have as fine a screen, but only 2 or 3 GB of memory, and are shorter.
const STRONG_PHONE_LONG_SIDE = 812;
// A touch device that tells no memory and has this many processor cores or fewer is a
// weak one.
const WEAK_CORES = 4;

// Whether `name` is a class there is.
export function isDeviceClass(name) {
  return CLASS_ORDER.indexOf(name) >= 0;
}

// The class for a device's facts (see readDeviceFacts). `deviceMemory` and `coreCount`
// are 0 when the browser does not tell; Apple devices never tell their memory.
export function deviceClass(facts) {
  if (!facts.hasWebGl2) {
    return "still";
  }
  const isMemoryKnown = facts.deviceMemory > 0;
  if (isMemoryKnown && facts.deviceMemory <= WEAK_MEMORY) {
    return "light";
  }
  if (facts.maxTextureSize <= WEAK_TEXTURE_SIZE || SOFTWARE_RENDERER.test(facts.rendererName)) {
    return "light";
  }
  if (!facts.isTouch) {
    if ((isMemoryKnown && facts.deviceMemory <= MODEST_MEMORY) || facts.maxTextureSize < FULL_TEXTURE_SIZE) {
      return "modest";
    }
    return "computer";
  }
  // Firefox tells no memory. Neither do Apple devices, but their few cores are strong.
  if (!isMemoryKnown && !facts.isApple && facts.coreCount > 0 && facts.coreCount <= WEAK_CORES) {
    return "light";
  }
  if (facts.shortSide >= TABLET_SHORT_SIDE) {
    return "tablet";
  }
  if (facts.deviceMemory >= STRONG_PHONE_MEMORY) {
    return "strong phone";
  }
  // Only on Apple devices does a very fine screen mean a strong phone: Firefox on
  // a cheap Android phone tells no memory and may have such a screen too.
  if (facts.isApple && facts.pixelRatio >= STRONG_PHONE_PIXEL_RATIO && facts.longSide >= STRONG_PHONE_LONG_SIDE) {
    return "strong phone";
  }
  return "phone";
}

// The next class down. Below "light" there is only the still view.
export function lighterClass(name) {
  const place = CLASS_ORDER.indexOf(name);
  if (place < 0 || place >= CLASS_ORDER.length - 1) {
    return "still";
  }
  return CLASS_ORDER[place + 1];
}

// The class this visit should use: the device's own, made lighter as many times as
// `trouble.steps` says (destinillion-trouble.js keeps count of crashes). `facts`
// may be left out; then the device is asked.
export function classFor({ trouble, facts }) {
  let known = facts;
  if (known === undefined) {
    known = readDeviceFacts(null);
  }
  let name = deviceClass(known);
  if (trouble !== undefined && trouble !== null) {
    for (let step = 0; step < trouble.steps; step += 1) {
      name = lighterClass(name);
    }
  }
  return name;
}

// Everything the flight needs to know about how much to draw: the class's limits
// joined with the settings of the player's `quality`, the smaller of the two each
// time. The player's own choice is only read, never changed. Returns null for
// "still", which draws nothing.
export function profileFor(className, quality) {
  const limits = CLASS_LIMITS[className];
  if (limits === undefined) {
    return null;
  }
  let place = QUALITY_ORDER.indexOf(quality);
  if (place < 0) {
    place = QUALITY_ORDER.indexOf("medium");
  }
  place = Math.min(place, QUALITY_ORDER.indexOf(limits.quality));
  const detail = QUALITY_ORDER[place];
  const settings = QUALITY_SETTINGS[detail];
  return {
    className,
    quality: detail,
    pixelRatioCap: Math.min(settings.pixelRatioCap, limits.pixelRatioCap),
    leastPixelRatio: Math.min(settings.leastPixelRatio, limits.pixelRatioCap),
    glareSamples: Math.min(settings.glareSamples, limits.glareSamples),
    isAntialiased: settings.isAntialiased,
    anisotropy: settings.anisotropy,
    dustCount: settings.dustCount,
    bufferPixels: limits.bufferPixels,
    mapWidth: Math.min(settings.mapWidth, limits.mapWidth),
    earthWidth: Math.min(settings.mapWidth, limits.earthWidth),
    hasHeights: limits.hasHeights,
    hasFineRocks: limits.hasFineRocks,
    takesFullMaps: limits.takesFullMaps,
    ceiling: limits.ceiling,
  };
}

// The screen pixels drawn per CSS pixel for a box of `width` x `height` CSS pixels
// on a screen with `screenRatio`: at most what the profile allows, and never a
// buffer of more pixels than it allows.
export function pixelRatioFor(profile, width, height, screenRatio) {
  const wanted = Math.max(profile.leastPixelRatio, Math.min(screenRatio, profile.pixelRatioCap));
  const largest = Math.sqrt(profile.bufferPixels / Math.max(1, width * height));
  return Math.min(wanted, largest);
}

// What readDeviceFacts(null) found, kept because every call opens a graphics context.
let knownFacts = null;

// Whether this is an Android device. One that asks for desktop pages leaves the name
// out, but its processor still shows. A Chromebook may have the same one, but says CrOS.
function isAndroid() {
  if (/Android/.test(navigator.userAgent)) {
    return true;
  }
  if (navigator.userAgentData !== undefined && navigator.userAgentData.mobile === true) {
    return true;
  }
  return /^Linux (arm|aarch)/.test(navigator.platform) && !/CrOS/.test(navigator.userAgent);
}

// Whether the device is worked with a finger. A phone or tablet with a mouse or a
// trackpad says that its pointer is fine, but it still has a touch screen, with more than
// one touch point. A laptop with a touch screen stays a computer.
function isTouchDevice(isApple) {
  if (typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches) {
    return true;
  }
  return navigator.maxTouchPoints > 1 && (isApple || isAndroid());
}

// Reads the size of the largest texture and the name of the graphics card from an
// open WebGL 2 context.
function readGraphicsFacts(graphics) {
  let rendererName = "";
  const details = graphics.getExtension("WEBGL_debug_renderer_info");
  if (details !== null) {
    rendererName = String(graphics.getParameter(details.UNMASKED_RENDERER_WEBGL));
  }
  return { hasWebGl2: true, maxTextureSize: graphics.getParameter(graphics.MAX_TEXTURE_SIZE), rendererName };
}

// The graphics facts from a small test context, which is handed back at once.
function testGraphics() {
  try {
    const graphics = document.createElement("canvas").getContext("webgl2");
    if (graphics === null) {
      return { hasWebGl2: false, maxTextureSize: 0, rendererName: "" };
    }
    const facts = readGraphicsFacts(graphics);
    const loseExtension = graphics.getExtension("WEBGL_lose_context");
    if (loseExtension !== null) {
      loseExtension.loseContext();
    }
    return facts;
  } catch (error) {
    return { hasWebGl2: false, maxTextureSize: 0, rendererName: "" };
  }
}

// What this device says about itself: { hasWebGl2, maxTextureSize, rendererName,
// isTouch, isApple, deviceMemory (in GB) and coreCount (of the processor; both 0 if it
// does not say), shortSide and longSide (of the screen, in CSS pixels), pixelRatio }.
// `renderer` is a Three.js renderer to read the graphics card from, or null to open a
// small test context.
export function readDeviceFacts(renderer) {
  if (renderer === null && knownFacts !== null) {
    return knownFacts;
  }
  let graphicsFacts;
  if (renderer === null) {
    graphicsFacts = testGraphics();
  } else {
    graphicsFacts = readGraphicsFacts(renderer.getContext());
  }
  const isApple = /Mac|iPhone|iPad|iPod/.test(navigator.platform);
  let deviceMemory = 0;
  if (typeof navigator.deviceMemory === "number") {
    deviceMemory = navigator.deviceMemory;
  }
  let coreCount = 0;
  if (typeof navigator.hardwareConcurrency === "number") {
    coreCount = navigator.hardwareConcurrency;
  }
  const facts = Object.assign(graphicsFacts, {
    isApple,
    isTouch: isTouchDevice(isApple),
    deviceMemory,
    coreCount,
    shortSide: Math.min(screen.width, screen.height),
    longSide: Math.max(screen.width, screen.height),
    pixelRatio: window.devicePixelRatio,
  });
  if (renderer === null) {
    knownFacts = facts;
  }
  return facts;
}
