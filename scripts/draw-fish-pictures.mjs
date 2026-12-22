// Draws every fish once into main-site/images/fishing/fish/<id>.png, for the
// trip summary, the page behind a shared trip and its share picture (whose
// drawing library can't read WebP). Run it
// again after adding a fish or changing how one looks:
//
//   node scripts/draw-fish-pictures.mjs
//
// It needs Playwright with Chromium.

import { createServer } from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { FISH } from "../main-site/js/fishing/fish-data.js";

const { chromium } = createRequire(import.meta.url)("playwright");
const SITE = fileURLToPath(new URL("../main-site/", import.meta.url));
const TYPES = { ".js": "text/javascript", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg" };

// Serves the site's files, and an empty page to draw on.
const server = createServer(async (request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, "http://localhost").pathname));
  if (path === "/") {
    response.writeHead(200, { "Content-Type": "text/html" }).end("<!doctype html>");
    return;
  }
  try {
    const bytes = await readFile(join(SITE, path));
    response.writeHead(200, { "Content-Type": TYPES[extname(path)] ?? "application/octet-stream" }).end(bytes);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve) => {
  server.listen(0, "127.0.0.1", resolve);
});

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.evaluate(async () => {
    const { createThumbnailRenderer } = await import("/js/fishing/fish-thumbnails.js");
    window.pictures = await createThumbnailRenderer({ width: 192, height: 120 });
  });
  let total = 0;
  for (const fish of FISH) {
    const encoded = await page.evaluate(async (fishId) => {
      const picture = await createImageBitmap(await (await fetch(await window.pictures.render(fishId))).blob());
      const canvas = document.createElement("canvas");
      canvas.width = picture.width;
      canvas.height = picture.height;
      canvas.getContext("2d").drawImage(picture, 0, 0);
      return canvas.toDataURL("image/png").split(",")[1];
    }, fish.id);
    const bytes = Buffer.from(encoded, "base64");
    total += bytes.length;
    await writeFile(join(SITE, "images/fishing/fish", `${fish.id}.png`), bytes);
  }
  console.log(`${FISH.length} fish drawn, ${Math.round(total / 1024)} KB in all.`);
} finally {
  await browser.close();
  server.close();
}
