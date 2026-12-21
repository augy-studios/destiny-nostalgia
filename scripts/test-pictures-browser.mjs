// Browser check that every <img> on the site ends up with a blob: address
// (docs/hide-images-spec.md and the "every picture is a blob" rule). Run:
//
//   PICTURE_TEST_SERVER=http://127.0.0.1:4793 NODE_PATH=/opt/node-tools/node_modules node scripts/test-pictures-browser.mjs
//
// PICTURE_TEST_SERVER is a running harness app server. Without it, or
// without Playwright, the check says so and passes. /api/image?token= is
// answered with a small PNG, so nothing leaves the machine. It visits the
// main pages in two sizes and both colour modes, checks the logo does not
// move, and checks the logo and the Ghost still show as blob: pictures
// offline after the first load.

import { createRequire } from "node:module";

const serverAddress = process.env.PICTURE_TEST_SERVER;
if (!serverAddress) {
  console.log("test-pictures-browser: PICTURE_TEST_SERVER is not set, skipped");
  process.exit(0);
}

const require = createRequire(import.meta.url);
let playwright = null;
try {
  playwright = require("playwright");
} catch {
  console.log("test-pictures-browser: Playwright is not installed, skipped");
  process.exit(0);
}

// A 1x1 PNG.
const PNG_BYTES = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAHj0R8wAAAABJRU5ErkJggg==",
  "base64"
);
const GAME_IDS = ["flavour-text", "flavour-text-armour", "close-up", "timeline", "destinillion"];
const PAGES = ["/", "/games", "/infobase", "/infobase/weapons", "/leaderboard", "/account", "/404.html"];
const SIZES = [{ width: 390, height: 844 }, { width: 1280, height: 800 }];
const MODES = ["light", "dark"];

const problems = [];
let imageCount = 0;

// Notes one failed expectation.
function report(message) {
  problems.push(message);
  console.error(`FAILED: ${message}`);
}

// Looks at every <img> on the page after a short wait. A picture must be a
// blob: address; one that has not loaded yet is allowed only when it is a
// lazy one still far below the screen.
async function checkImages(page, label) {
  await page.waitForTimeout(1500);
  const found = await page.evaluate(() => {
    const results = [];
    for (const element of document.images) {
      const rect = element.getBoundingClientRect();
      let pictureData = "";
      if (element.dataset.picture) {
        pictureData = element.dataset.picture;
      }
      let state = "";
      if (element.dataset.pictureState) {
        state = element.dataset.pictureState;
      }
      results.push({
        source: element.getAttribute("src"),
        pictureData,
        state,
        top: Math.round(rect.top),
        isFarAway: rect.top > window.innerHeight + 200
      });
    }
    return results;
  });
  for (const image of found) {
    imageCount = imageCount + 1;
    let isBlob = false;
    if (image.source !== null && image.source.startsWith("blob:")) {
      isBlob = true;
    }
    if (isBlob) {
      continue;
    }
    if (image.source === null && image.isFarAway) {
      continue;
    }
    // A picture the stub cannot answer (the file is not on disk) is only a
    // failure when it is not a known missing game picture.
    if (image.state === "failed" && image.pictureData.startsWith("/images/games/oracles")) {
      continue;
    }
    report(`${label}: <img> without a blob: address (top=${image.top}, src=${image.source}, data-picture=${image.pictureData}, state=${image.state})`);
  }
}

const browser = await playwright.chromium.launch();
try {
  for (const size of SIZES) {
    for (const mode of MODES) {
      const context = await browser.newContext({ viewport: size, colorScheme: mode });
      await context.route("**/api/image?token=*", (route) => {
        route.fulfill({ status: 200, contentType: "image/png", body: PNG_BYTES });
      });
      const page = await context.newPage();
      page.on("pageerror", (error) => {
        report(`page error: ${error.message}`);
      });
      await page.addInitScript(() => {
        window.layoutShiftValue = 0;
        try {
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              for (const sourceInfo of entry.sources) {
                if (sourceInfo.node !== null && sourceInfo.node.classList !== undefined && sourceInfo.node.classList.contains("brand-icon")) {
                  window.layoutShiftValue = window.layoutShiftValue + entry.value;
                }
              }
            }
          }).observe({ type: "layout-shift", buffered: true });
        } catch {
          // Layout shift entries are not supported: the check is skipped.
        }
      });
      const paths = PAGES.concat(GAME_IDS.map((id) => {
        return `/games/${id}`;
      }));
      for (const path of paths) {
        const label = `${size.width}x${size.height} ${mode} ${path}`;
        await page.goto(`${serverAddress}${path}`, { waitUntil: "load" });
        await checkImages(page, label);
        const shift = await page.evaluate(() => {
          return window.layoutShiftValue;
        });
        if (shift > 0) {
          report(`${label}: the logo moved (layout shift ${shift})`);
        }
      }
      await context.close();
    }
  }

  // The safety net: an <img> added later with a site address is swapped to a
  // blob:, while blob:, data: and cross-origin addresses are left alone.
  const netContext = await browser.newContext({ viewport: SIZES[1] });
  const netPage = await netContext.newPage();
  await netPage.goto(`${serverAddress}/account`, { waitUntil: "load" });
  await netPage.waitForTimeout(500);
  const netResult = await netPage.evaluate(async () => {
    const dataAddress = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
    const outsideAddress = "https://example.invalid/outside.png";
    // Adds an <img> with the given src (and lazy loading when asked).
    const make = (source, extra) => {
      const element = document.createElement("img");
      element.alt = "test picture";
      element.width = 40;
      element.height = 40;
      if (extra) {
        element.setAttribute("loading", "lazy");
      }
      element.setAttribute("src", source);
      document.body.appendChild(element);
      return element;
    };
    const site = make("/images/ghost.png", false);
    const lazy = make("/images/ghost.png", true);
    const absolute = make(`${window.location.origin}/DCT-192-v2.png`, false);
    const data = make(dataAddress, false);
    const outside = make(outsideAddress, false);
    const apiPath = make("/api/page.png", false);
    const changed = make(dataAddress, false);
    await new Promise((resolve) => {
      setTimeout(resolve, 1500);
    });
    changed.setAttribute("src", "/DCT-192-v2.png");
    await new Promise((resolve) => {
      setTimeout(resolve, 1000);
    });
    return {
      site: site.getAttribute("src"),
      siteAlt: site.alt,
      lazy: lazy.getAttribute("src"),
      lazyLoading: lazy.getAttribute("loading"),
      absolute: absolute.getAttribute("src"),
      data: data.getAttribute("src") === dataAddress,
      outside: outside.getAttribute("src") === outsideAddress,
      apiPath: apiPath.getAttribute("src"),
      changed: changed.getAttribute("src")
    };
  });
  for (const name of ["site", "lazy", "absolute", "changed"]) {
    if (netResult[name] === null || !netResult[name].startsWith("blob:")) {
      report(`safety net: the ${name} image was not swapped (${netResult[name]})`);
    }
  }
  if (!netResult.data || !netResult.outside) {
    report("safety net: a data: or cross-origin image was touched");
  }
  if (netResult.apiPath !== "/api/page.png") {
    report("safety net: a path that must be refused was swapped");
  }
  if (netResult.siteAlt !== "test picture" || netResult.lazyLoading !== "lazy") {
    report("safety net: alt text or lazy loading was lost");
  }
  await netContext.close();

  // Offline: the service worker must still give the logo and the Ghost.
  const context = await browser.newContext({ viewport: SIZES[1] });
  const page = await context.newPage();
  page.on("pageerror", (error) => {
    report(`offline page error: ${error.message}`);
  });
  await page.goto(`${serverAddress}/`, { waitUntil: "load" });
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForTimeout(3000);
  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(1000);
  await context.setOffline(true);
  await page.reload({ waitUntil: "load" });
  await checkImages(page, "offline /");
  const offlineSources = await page.evaluate(() => {
    return {
      logo: document.querySelector(".brand-icon").getAttribute("src"),
      ghost: document.querySelector(".home-ghost").getAttribute("src")
    };
  });
  for (const name of Object.keys(offlineSources)) {
    const source = offlineSources[name];
    if (source === null || !source.startsWith("blob:")) {
      report(`offline: the ${name} is not a blob: picture (${source})`);
    }
  }
  await context.close();
} finally {
  await browser.close();
}

if (problems.length > 0) {
  console.error(`${problems.length} problem(s) in ${imageCount} images`);
  process.exit(1);
}
console.log(`test-pictures-browser: ok (${imageCount} images checked)`);
