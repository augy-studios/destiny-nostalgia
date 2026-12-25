// Explore's place in the rest of the site: its address, the games it isn't one
// of, the party lobby, and the files the service worker keeps.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { listGames } from "../../main-site/js/games/index.js";

const siteFolder = join(dirname(fileURLToPath(import.meta.url)), "../../main-site");
// A bigger file belongs in sw.js's JOURNEY_FILES, not with what everybody gets.
const MOST_PRECACHE_BYTES = 100000;

function readSiteFile(path) {
  return readFileSync(join(siteFolder, path), "utf8");
}

// The addresses of all files in a folder and the folders in it.
function filesIn(folder) {
  const paths = [];
  if (!existsSync(join(siteFolder, folder))) {
    return paths;
  }
  for (const entry of readdirSync(join(siteFolder, folder), { withFileTypes: true, recursive: true })) {
    if (entry.isFile()) {
      paths.push(`/${relative(siteFolder, join(entry.parentPath, entry.name)).replaceAll("\\", "/")}`);
    }
  }
  return paths;
}

// Explore has no score, so the registry (boards, seeds, replays) must not know
// it, but its pages and the party lobby must.
export function testSiteWiring() {
  assert.equal(listGames().some((game) => { return game.id === "explore"; }), false, "Explore is not a registry game");
  const { rewrites, functions } = JSON.parse(readSiteFile("vercel.json"));
  const sources = rewrites.map((rewrite) => { return rewrite.source; });
  assert.ok(sources.includes("/games/explore/:map"));
  assert.ok(sources.indexOf("/games/explore/:map") < sources.indexOf("/games/:path*"), "before the rule that catches everything");
  assert.ok(functions["api/page.js"].includeFiles.includes("js/explore/places.js"), "api/page.js gets the maps");
  // The lobby and api/page.js load it, so it must stay on its own.
  assert.equal(/^import /m.test(readSiteFile("js/explore/places.js")), false, "places.js has no imports");
}

// Everything Explore needs is kept for offline, and nothing is listed that
// isn't there: one missing file would stop the service worker's install.
export function testServiceWorkerFiles(context) {
  const listText = readSiteFile("sw.js").split("const PRECACHE = [")[1].split("\n];")[0];
  const listed = new Set(listText.match(/"[^"]+"/g).map((text) => { return text.slice(1, -1); }));
  const wanted = [...filesIn("js/explore"), ...filesIn("images/explore")];
  for (const path of ["/css/explore.css", "/images/games/explore.webp"]) {
    if (existsSync(join(siteFolder, path))) {
      wanted.push(path);
    } else {
      context.waitFor(`file: ${path}`);
    }
  }
  for (const path of wanted) {
    if (statSync(join(siteFolder, path)).size > MOST_PRECACHE_BYTES) {
      assert.equal(listed.has(path), false, `${path} is too big for PRECACHE`);
    } else if (!listed.has(path)) {
      context.waitFor(`in sw.js PRECACHE: ${path}`);
    }
  }
  for (const path of listed) {
    if (/^\/(js|css|images)\/(games\/)?explore/.test(path)) {
      assert.ok(existsSync(join(siteFolder, path)), `sw.js lists a file that isn't there: ${path}`);
    }
  }
}
