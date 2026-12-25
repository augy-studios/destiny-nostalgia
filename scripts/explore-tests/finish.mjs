// The finishing touches on each picture: every place has its row of sensible
// numbers, every quality has them, and Explore never uses those of the games.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FINISH_LOOKS, finishLookFor } from "../../main-site/js/explore/finish-looks.js";
import { EXPLORE_MAPS } from "../../main-site/js/explore/places.js";
import { WORD_CHANGES } from "../../main-site/js/explore/rooms/macrocosm-look.js";
import { forgetLevel, isGlowTooMuch, rememberLevel, startingGlow } from "../../main-site/js/explore/slow-device.js";

const EXPLORE = new URL("../../main-site/js/explore/", import.meta.url);
const PLAY = new URL("../../main-site/js/play/", import.meta.url);
// The least and the most of each number: more than this isn't gentle any more.
const LIMITS = {
  glowStrength: [0.3, 1.4], glowFrom: [0.5, 1.2], shaftStrength: [0, 0.4], lampStrength: [0, 0.4], saturation: [0.85, 1.25], contrast: [1, 1.2],
  vignette: [0.1, 0.55], sharpness: [0.1, 0.5], burn: [0, 1], depth: [0, 0.35],
};

// The text of a file under a folder.
function read(folder, name) {
  return readFileSync(new URL(name, folder), "utf8");
}

export function testEveryPlaceHasALook() {
  for (const map of EXPLORE_MAPS) {
    assert.ok(Object.hasOwn(FINISH_LOOKS, map.id), `${map.id} has a row in finish-looks.js`);
    const look = finishLookFor(map, [0, 1, 0]);
    for (const [name, [least, most]] of Object.entries(LIMITS)) {
      assert.ok(look[name] >= least && look[name] <= most, `${map.id}: ${name} is ${look[name]}`);
    }
    for (const name of ["warmth", "darkTone", "lightTone"]) {
      for (const value of look[name]) {
        assert.ok(value >= 0.85 && value <= 1.15, `${map.id}: ${name} only leans a little`);
      }
    }
    assert.ok(look.shaftFrom < look.shaftTo, map.id);
    assert.equal(look.sun.length, 3, map.id);
  }
}

export function testRowsKeepToKnownNames() {
  const known = Object.keys(finishLookFor({ id: "nowhere" }));
  for (const [id, row] of Object.entries(FINISH_LOOKS)) {
    for (const name of Object.keys(row)) {
      assert.ok(known.includes(name), `${id}: ${name}`);
    }
  }
}

export function testAPondBringsItsOwnSun() {
  assert.deepEqual(finishLookFor({ id: "edz" }, [1, 2, 3]).sun, [1, 2, 3]);
  assert.deepEqual(finishLookFor({ id: "ishtar-chronoscopic-analysis" }, [1, 2, 3]).sun, [-0.6, 0.6, 0.45]);
}

export function testEveryQualityIsFinished() {
  const source = read(EXPLORE, "finish.js");
  for (const quality of ["ultra", "high", "medium", "low"]) {
    assert.match(source, new RegExp(`\\n  ${quality}: \\{ samples: [24], `), quality);
  }
  // Both kinds of place use it, and neither the pictures of Fishing nor a game.
  for (const name of ["pond-world.js", "room-world.js"]) {
    assert.match(read(EXPLORE, name), /import \{ createFinish \} from "\.\/finish\.js"/, name);
    assert.doesNotMatch(read(EXPLORE, name), /createPostProcessing|createGlow/, name);
  }
}

export function testTheGamesKeepTheirOwn() {
  for (const game of ["iatros", "the-vault", "solve-the-riddle", "reestablish-power"]) {
    assert.match(read(PLAY, `${game}-scene.js`), /if \(explorer === null\) \{\s+glow = createGlow\(THREE, renderer, \{ quality, exposure: [A-Z0-9]+ \}\);\s+\} else \{\s+glow = explorer\.createFinish\(/, game);
  }
  // Macrocosm has no glow of its own, only the film look.
  assert.match(read(PLAY, "macrocosm-scene.js"), /if \(explorer === null\) \{\s+renderer\.toneMapping = THREE\.ACESFilmicToneMapping;[^}]+\} else \{[^}]+finish = explorer\.createFinish\(/);
  // Explore swaps some lines of its shaders. If the game writes one differently, so must macrocosm-look.js.
  const shaders = ["planets", "room", "growths"].map((part) => { return read(PLAY, `macrocosm-scene-${part}.js`); }).join("\n");
  for (const { from } of WORD_CHANGES) {
    assert.ok(shaders.includes(from), from);
  }
  // Warpriest has neither; only the empty hall is finished, after its own lamps.
  assert.match(read(PLAY, "warpriest-scene.js"), /function createEmptyRoom\([^)]+\) \{\s+const \{ hall, effects \} = parts;[^}]+const finish = explorer\.createFinish\(/);
  assert.equal(read(PLAY, "warpriest-scene.js").match(/createFinish\(/g).length, 1);
  assert.match(read(PLAY, "crypt-security-scene.js"), /if \(explorer !== null\) \{\s+post = finishForExplorer\(\);\s+\} else if \(level\.hasPost\) \{\s+post = makePost\(\);/);
}

export function testGlowGoesLast() {
  assert.equal(isGlowTooMuch("low", 1), false);
  assert.equal(isGlowTooMuch("low", 0.8), false);
  assert.equal(isGlowTooMuch("low", 0.7), true);
  assert.equal(isGlowTooMuch("medium", 0.5), false);
  forgetLevel();
  assert.equal(startingGlow("medium"), true);
  rememberLevel("medium", "low", 0.7, false);
  assert.equal(startingGlow("medium"), false, "the next map starts without it too");
  assert.equal(startingGlow("high"), true, "another choice starts afresh");
  forgetLevel();
}

export function testOldDevicesAreFinishedToo() {
  const source = read(EXPLORE, "finish.js");
  // Only a device that can draw with more range is asked to; and every picture
  // is stored the same way, or it would stay empty there.
  assert.match(source, /if \(supportsPostProcessing\(renderer\.getContext\(\)\)\) \{\s+storage\.type = THREE\.HalfFloatType;/);
  assert.equal(source.match(/THREE\.HalfFloatType/g).length, 1);
  assert.equal(source.match(/\.\.\.storage/g).length, 2);
}
