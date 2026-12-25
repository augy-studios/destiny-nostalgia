// The code of Explore follows docs/code-style.md, and only uses what the
// trimmed Three.js has.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const siteFolder = join(dirname(fileURLToPath(import.meta.url)), "../../main-site");
const exploreFolder = join(siteFolder, "js/explore");
const WITHOUT_THREE = ["places.js", "limits.js", "options.js", "flight.js", "view-far.js", "still-world.js", "follow.js", "colours.js", "explore-wire.js", "live-map.js", "live-key.js", "slow-device.js", "water-places.js", "hearing.js", "fall-sounds.js", "party-walk.js", "company.js", "ride.js", "ride-sounds.js"];

// A source without comments, regular expressions and the plain parts of
// strings, so that only code is left. What stands in ${...} of a template
// string is code and stays.
function codeOf(source) {
  let code = "";
  let index = 0;
  const templates = [];
  let braces = 0;
  // Skips a quoted string that starts at `index`.
  function skipString(quote) {
    index += 1;
    while (index < source.length && source[index] !== quote) {
      if (source[index] === "\\") {
        index += 1;
      }
      index += 1;
    }
    index += 1;
    code += '""';
  }
  // Skips the text of a template string up to its end or the next ${.
  function skipTemplate() {
    while (index < source.length) {
      if (source[index] === "\\") {
        index += 2;
      } else if (source[index] === "`") {
        index += 1;
        code += '""';
        return;
      } else if (source.startsWith("${", index)) {
        index += 2;
        templates.push(braces);
        braces = 0;
        code += "(";
        return;
      } else {
        index += 1;
      }
    }
  }
  while (index < source.length) {
    const letter = source[index];
    if (source.startsWith("//", index)) {
      while (index < source.length && source[index] !== "\n") {
        index += 1;
      }
    } else if (source.startsWith("/*", index)) {
      index = source.indexOf("*/", index) + 2;
    } else if (letter === "/" && /[(,=:[!&|?{};]\s*$|return\s*$/.test(code.slice(-12))) {
      let isInClass = false;
      index += 1;
      while (source[index] !== "/" || isInClass) {
        if (source[index] === "\\") {
          index += 1;
        } else if (source[index] === "[") {
          isInClass = true;
        } else if (source[index] === "]") {
          isInClass = false;
        }
        index += 1;
      }
      index += 1;
      code += '""';
    } else if (letter === '"' || letter === "'") {
      skipString(letter);
    } else if (letter === "`") {
      index += 1;
      skipTemplate();
    } else if (letter === "}" && braces === 0 && templates.length > 0) {
      braces = templates.pop();
      index += 1;
      code += ")";
      skipTemplate();
    } else {
      if (letter === "{") {
        braces += 1;
      } else if (letter === "}") {
        braces -= 1;
      }
      code += letter;
      index += 1;
    }
  }
  return code;
}

// Every file of Explore, as { name, source, code }.
function exploreFiles() {
  const files = [];
  for (const name of readdirSync(exploreFolder, { recursive: true })) {
    if (String(name).endsWith(".js")) {
      const source = readFileSync(join(exploreFolder, String(name)), "utf8");
      files.push({ name: String(name), source, code: codeOf(source) });
    }
  }
  return files;
}

export function testStyle() {
  // The checker itself.
  assert.ok(!codeOf('const a = "b ? c : d"; // e ?? f\n/* g?.h */ x = /a?.b/;').includes("?"));
  assert.ok(codeOf("`${a ? b : c}`").includes("?"));
  for (const { name, source, code } of exploreFiles()) {
    assert.ok(source.startsWith("//") || source.startsWith("/*"), name + " starts with a comment");
    assert.ok(!source.includes("\u2014"), name + " has no em dash");
    for (const [mark, words] of [["?", "?:, ?. or ??"], ["!!", "!!"]]) {
      const place = code.indexOf(mark);
      assert.equal(place, -1, `${name} uses ${words}: ${code.slice(Math.max(place - 60, 0), place + 30)}`);
    }
    assert.ok(!/\bvoid\b/.test(code), name + " uses void");
    assert.ok(!/=> [^{\s(]/.test(code.replaceAll("=> {", "")), `${name} has an arrow function without braces: ${(/.*=> [^{\s(].*/.exec(code) || [""])[0]}`);
  }
}

export async function testThreeNames() {
  const bundle = await import(pathToFileURL(join(siteFolder, "vendor/three/three.site.r187b.min.js")).href);
  for (const { name, source } of exploreFiles()) {
    for (const match of source.matchAll(/THREE\.([A-Za-z0-9_]+)/g)) {
      if (match[1] !== "js") {
        assert.ok(Object.hasOwn(bundle, match[1]), `${name}: THREE.${match[1]} is not in the site's Three.js`);
      }
    }
    if (WITHOUT_THREE.includes(name)) {
      assert.ok(!/three\.site|THREE_URL/.test(source), name + " doesn't load Three.js");
      for (const match of source.matchAll(/from "\.\/([a-z-]+\.js)"/g)) {
        assert.ok(WITHOUT_THREE.includes(match[1]) || !["orbs.js", "world.js", "pond-world.js", "room-world.js"].includes(match[1]), `${name} imports ${match[1]}`);
      }
    }
  }
}
