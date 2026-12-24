// Checks how much Destinillion's flight loads and draws on each kind of device: which
// class a device gets, that the player's own setting is never exceeded, that every
// plan of maps fits under its class's ceiling, that every planned file is really there
// and kept for offline play, and the sums the flight counts its memory with.
// Run: node scripts/test-destinillion-loading.mjs
//
// The drawing itself needs a browser and is not checked here.

import assert from "node:assert/strict";
import fs from "node:fs";
import { mapFilesFor } from "../main-site/js/play/destinillion-bodies.js";
import { classFor, deviceClass, isDeviceClass, lighterClass, pixelRatioFor, profileFor, readDeviceFacts } from "../main-site/js/play/space/device.js";
import { levelFor, sizedMap } from "../main-site/js/play/space/levels.js";
import { OPEN_PICTURE_COPIES, bufferBytes, downloadBytes, fitUnder, otherWidths, planForDevice, planMaps } from "../main-site/js/play/space/map-plan.js";
import { createLedger, textureBytes } from "../main-site/js/play/space/memory.js";

const MEGABYTE = 1048576;
const CLASSES = ["computer", "modest", "tablet", "strong phone", "phone", "light"];
const QUALITIES = ["low", "medium", "high", "ultra"];
const SCREEN_RATIOS = [1, 1.5, 2, 3];
const MAP_FOLDER = new URL("../main-site/images/destinillion/space/", import.meta.url);

let checks = 0;

// Runs one named group of checks.
function check(name, run) {
  run();
  checks += 1;
  console.log(`ok  ${name}`);
}

// Runs `visit(profile, screenRatio)` for every class, player's setting and screen.
function forEveryDevice(visit) {
  for (const className of CLASSES) {
    for (const quality of QUALITIES) {
      for (const screenRatio of SCREEN_RATIOS) {
        visit(profileFor(className, quality), screenRatio);
      }
    }
  }
}

// The facts of a good computer, with changes.
function factsWith(changes) {
  const facts = {
    hasWebGl2: true,
    maxTextureSize: 16384,
    rendererName: "A graphics card",
    isTouch: false,
    isApple: false,
    deviceMemory: 8,
    coreCount: 8,
    shortSide: 1080,
    longSide: 1920,
    pixelRatio: 1,
  };
  return Object.assign(facts, changes);
}

check("each device gets its class", () => {
  const phone = { isTouch: true, shortSide: 390, longSide: 844, pixelRatio: 3 };
  const iPhone = Object.assign({}, phone, { isApple: true, deviceMemory: 0, coreCount: 4 });
  const table = [
    ["computer", {}],
    ["computer", { isApple: true, deviceMemory: 0 }],
    ["modest", { deviceMemory: 4 }],
    ["light", { deviceMemory: 2 }],
    ["light", { rendererName: "Google SwiftShader" }],
    ["light", { maxTextureSize: 4096 }],
    ["still", { hasWebGl2: false }],
    ["tablet", { isTouch: true, isApple: true, deviceMemory: 0, shortSide: 820, pixelRatio: 2 }],
    ["strong phone", iPhone],
    ["phone", Object.assign({}, iPhone, { shortSide: 375, longSide: 667, pixelRatio: 2 })],
    // The Plus models up to the 8: as fine a screen, but little memory.
    ["phone", Object.assign({}, iPhone, { shortSide: 414, longSide: 736 })],
    ["strong phone", Object.assign({}, phone, { deviceMemory: 8 })],
    ["phone", Object.assign({}, phone, { deviceMemory: 4 })],
    ["phone", Object.assign({}, phone, { deviceMemory: 0 })],
    ["light", Object.assign({}, phone, { deviceMemory: 2 })],
    // Firefox on a weak Android phone tells no memory, but its processor's cores.
    ["light", Object.assign({}, phone, { deviceMemory: 0, coreCount: 4 })],
    ["phone", Object.assign({}, phone, { deviceMemory: 0, coreCount: 0 })],
    ["computer", { deviceMemory: 0, coreCount: 4 }],
  ];
  for (const [expected, changes] of table) {
    assert.equal(deviceClass(factsWith(changes)), expected, JSON.stringify(changes));
  }
});

// Reads the facts of a pretended browser and returns the class it gets.
function classOfBrowser({ userAgent, platform, touchPoints, isFinger, memory, cores, width, height, isMobile }) {
  const browser = { userAgent, platform, maxTouchPoints: touchPoints, deviceMemory: memory, hardwareConcurrency: cores };
  if (isMobile !== undefined) {
    browser.userAgentData = { mobile: isMobile };
  }
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: browser });
  globalThis.matchMedia = () => {
    return { matches: isFinger };
  };
  globalThis.window = { devicePixelRatio: 2 };
  globalThis.screen = { width, height };
  const graphics = {
    MAX_TEXTURE_SIZE: 1,
    getParameter() {
      return 16384;
    },
    getExtension() {
      return null;
    },
  };
  const renderer = {
    getContext() {
      return graphics;
    },
  };
  return deviceClass(readDeviceFacts(renderer));
}

check("a mouse doesn't make a phone or tablet a computer", () => {
  const tablet = { userAgent: "Mozilla/5.0 (Linux; Android 14) Chrome/130", platform: "Linux armv8l", touchPoints: 10, isFinger: false, memory: 8, cores: 8, width: 800, height: 1280 };
  assert.equal(classOfBrowser({ ...tablet, isFinger: true }), "tablet", "without a mouse");
  assert.equal(classOfBrowser(tablet), "tablet", "8 GB");
  assert.equal(classOfBrowser({ ...tablet, memory: 4 }), "tablet", "4 GB");
  assert.equal(classOfBrowser({ ...tablet, userAgent: "Mozilla/5.0 (Android 14; Tablet) Firefox/130", memory: undefined }), "tablet", "Firefox");
  assert.equal(classOfBrowser({ ...tablet, width: 393, height: 857 }), "strong phone", "a phone");
  assert.equal(classOfBrowser({ ...tablet, userAgent: "Mozilla/5.0 (X11; Linux x86_64) Chrome/130", isMobile: false }), "tablet", "asking for desktop pages");
  assert.equal(classOfBrowser({ ...tablet, userAgent: "Safari", platform: "MacIntel", memory: undefined }), "tablet", "an iPad with a trackpad");
  const laptop = { ...tablet, userAgent: "Mozilla/5.0 (Windows NT 10.0) Chrome/130", platform: "Win32", width: 1920, height: 1080 };
  assert.equal(classOfBrowser(laptop), "computer", "a laptop with a touch screen");
  assert.equal(classOfBrowser({ ...laptop, userAgent: "Mozilla/5.0 (X11; CrOS aarch64) Chrome/130", platform: "Linux aarch64" }), "computer", "a Chromebook");
});

check("trouble makes a class lighter, down to the still view", () => {
  const facts = factsWith({});
  assert.equal(classFor({ facts, trouble: { steps: 0 } }), "computer");
  assert.equal(classFor({ facts, trouble: { steps: 1 } }), "modest");
  assert.equal(classFor({ facts, trouble: { steps: 5 } }), "light");
  assert.equal(classFor({ facts, trouble: { steps: 50 } }), "still");
  assert.equal(classFor({ facts }), "computer");
  assert.equal(lighterClass("still"), "still");
  assert.equal(isDeviceClass("tablet"), true);
  assert.equal(isDeviceClass("fridge"), false);
  assert.equal(profileFor("still", "ultra"), null);
});

check("the player's own setting is never exceeded", () => {
  for (const className of CLASSES) {
    QUALITIES.forEach((quality, place) => {
      const profile = profileFor(className, quality);
      assert.ok(QUALITIES.indexOf(profile.quality) <= place, `${className} ${quality}`);
    });
  }
  assert.equal(profileFor("computer", "ultra").quality, "ultra");
  assert.equal(profileFor("computer", "nonsense").quality, "medium");
});

check("a lighter class never draws or holds more", () => {
  for (const quality of QUALITIES) {
    for (let index = 1; index < CLASSES.length; index += 1) {
      const heavier = profileFor(CLASSES[index - 1], quality);
      const lighter = profileFor(CLASSES[index], quality);
      for (const name of ["bufferPixels", "mapWidth", "glareSamples", "ceiling"]) {
        assert.ok(lighter[name] <= heavier[name], `${CLASSES[index]} ${quality} ${name}`);
      }
    }
  }
});

check("the drawing buffer stays within its limit", () => {
  forEveryDevice((profile, screenRatio) => {
    for (const [width, height] of [[343, 213], [545, 620], [2000, 1400], [1, 1]]) {
      const ratio = pixelRatioFor(profile, width, height, screenRatio);
      assert.ok(ratio > 0);
      assert.ok(width * height * ratio * ratio <= profile.bufferPixels * 1.001);
    }
  });
});

check("every plan fits under the ceiling of its class", () => {
  forEveryDevice((profile, screenRatio) => {
    const plan = planForDevice(profile, screenRatio);
    const total = plan.textureTotal() + plan.largestOpen() * OPEN_PICTURE_COPIES;
    const label = `${profile.className} ${profile.quality} at ${screenRatio}x`;
    assert.ok(total < profile.ceiling, `${label} takes ${Math.round(total / MEGABYTE)} MB`);
  });
});

check("a computer keeps every map as wide as its setting asks for", () => {
  const ultra = planForDevice(profileFor("computer", "ultra"), 2);
  for (const name of ["earth-colour", "moon-colour", "mars-colour", "io-colour", "neptune-colour", "sun-light"]) {
    assert.equal(ultra.widthOf(name), 4096, name);
  }
  assert.equal(planForDevice(profileFor("computer", "high"), 1).widthOf("earth-colour"), 2048);
});

check("shrinking a plan always ends", () => {
  const plan = planMaps({ profile: profileFor("computer", "ultra"), viewHeight: 620, pixelRatio: 2 });
  const before = plan.textureTotal();
  fitUnder(plan, 0);
  assert.ok(plan.textureTotal() < before / 10);
  assert.equal(plan.files().length, planForDevice(profileFor("computer", "ultra"), 2).files().length);
});

check("the plan holds just the files the worlds ask for", () => {
  forEveryDevice((profile, screenRatio) => {
    const plan = planForDevice(profile, screenRatio);
    const asked = mapFilesFor(levelFor(profile.quality, plan)).sort();
    assert.deepEqual(plan.files().sort(), asked, `${profile.className} ${profile.quality}`);
  });
});

check("every file is there, has the size the plan says, and is kept offline", () => {
  const worker = fs.readFileSync(new URL("../main-site/sw.js", import.meta.url), "utf8");
  const files = new Set();
  forEveryDevice((profile, screenRatio) => {
    for (const fileName of planForDevice(profile, screenRatio).files()) {
      files.add(fileName);
      for (const other of otherWidths(fileName)) {
        files.add(other);
      }
    }
  });
  for (const fileName of files) {
    const bytes = fs.statSync(new URL(fileName, MAP_FOLDER)).size;
    assert.ok(Math.abs(bytes - downloadBytes(fileName)) < 1024, `${fileName} is ${bytes} bytes`);
    assert.ok(worker.includes(`"/images/destinillion/space/${fileName}"`), `${fileName} is not in sw.js`);
  }
});

check("a map that is left out has no file name", () => {
  const level = levelFor("low", planForDevice(profileFor("light", "low"), 2));
  assert.equal(sizedMap("moon-height", level), null);
  assert.equal(sizedMap("earth-colour", level), "earth-colour_1024.webp");
  assert.equal(downloadBytes("nothing_1024.webp"), 0);
  assert.deepEqual(otherWidths("earth-colour_2048.webp"), ["earth-colour_1024.webp", "earth-colour_4096.webp"]);
});

check("memory is counted right", () => {
  assert.equal(textureBytes(1024, 512, 4), Math.round((1024 * 512 * 4 * 4) / 3));
  assert.ok(bufferBytes(profileFor("light", "low"), 1000) < bufferBytes(profileFor("computer", "high"), 1000));
  const ledger = createLedger(1000);
  ledger.set("textures", "one", 600);
  ledger.set("textures", "one", 500);
  ledger.set("loading", "two", 300);
  assert.equal(ledger.total(), 800);
  assert.equal(ledger.sumOf("textures"), 500);
  assert.equal(ledger.hasRoomFor(200), true);
  assert.equal(ledger.hasRoomFor(201), false);
  ledger.remove("loading", "two");
  assert.equal(ledger.total(), 500);
  assert.equal(ledger.peak(), 800);
  ledger.clear();
  assert.equal(ledger.total(), 0);
});

console.log(`All ${checks} groups of checks passed.`);
