// Checks the Soundtrack game's data: the composers and releases in
// main-site/js/games/soundtrack-catalogue.js, the tracks in
// main-site/js/games/soundtrack-tracks.js and the covers they point to. It
// also checks that every release has enough wrong answers to stand beside it.
// Run: node scripts/test-soundtrack-data.mjs

import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { COMPOSERS, RELEASES } from "../main-site/js/games/soundtrack-catalogue.js";
import { TRACKS } from "../main-site/js/games/soundtrack-tracks.js";

const SITE_FOLDER = new URL("../main-site/", import.meta.url);
const MAXIMUM_COMPOSERS = 9;
const SHORTEST_SECONDS = 20;
const LONGEST_SECONDS = 1200;
const MAXIMUM_COVER_BYTES = 60 * 1024;
const COVER_SIZE = 480;
const FIRST_YEAR = 2014;

// Guests kept in the name list who composed none of the tracks.
const COMPOSERS_WITHOUT_TRACKS = ["anna"];

let passed = 0;

// Runs one named check; prints ok or FAIL and sets the exit code on failure.
function check(name, checkFunction) {
  try {
    checkFunction();
    passed += 1;
    console.log(`ok   ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}\n${error.stack}`);
    process.exitCode = 1;
  }
}

// Fails when a value stands in the list twice, naming it.
function assertUnique(values, what) {
  const seen = new Set();
  for (const value of values) {
    assert.ok(!seen.has(value), `${what} "${value}" is there twice`);
    seen.add(value);
  }
}

// The width and height of a WebP picture, read from its header. The covers
// are plain lossy ones ("VP8 "), so no other kind is read.
function webpSizeOf(bytes) {
  assert.equal(bytes.toString("latin1", 0, 4), "RIFF");
  assert.equal(bytes.toString("latin1", 8, 16), "WEBPVP8 ");
  return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
}

// True when the candidate may stand beside the answer as a wrong one: another
// release from another year, and neither one's year would be fair for the other.
// One without a year is left out here: every release has to do without those.
function canStandBeside(answer, candidate) {
  if (candidate.slug === answer.slug || candidate.year === null || candidate.year === answer.year) {
    return false;
  }
  return !answer.avoidYears.includes(candidate.year) && !candidate.avoidYears.includes(answer.year);
}

// How many different years the wrong answers from one game ("d1" or "d2") have.
function decoyYearsOf(answer, game) {
  const years = new Set();
  for (const candidate of RELEASES) {
    if (candidate.game === game && canStandBeside(answer, candidate)) {
      years.add(candidate.year);
    }
  }
  return years;
}

// True when `firstCount` years of one set and `secondCount` of another can be
// picked with no year used twice.
function canPickYears(firstYears, firstCount, secondYears, secondCount) {
  const allYears = new Set([...firstYears, ...secondYears]);
  return firstYears.size >= firstCount && secondYears.size >= secondCount && allYears.size >= firstCount + secondCount;
}

const composerIds = new Set(COMPOSERS.map((composer) => { return composer.id; }));
const releaseSlugs = new Set(RELEASES.map((release) => { return release.slug; }));

check("composers have unique ids and names, and aliases that mean one person", () => {
  assertUnique(COMPOSERS.map((composer) => { return composer.id; }), "composer id");
  const spellings = [];
  for (const composer of COMPOSERS) {
    assert.match(composer.id, /^[a-z]+(-[a-z]+)*$/);
    assert.ok(Array.isArray(composer.aliases), composer.id);
    for (const spelling of [composer.name, ...composer.aliases]) {
      assert.equal(spelling, spelling.trim());
      assert.notEqual(spelling, "");
      spellings.push(spelling.toLowerCase());
    }
  }
  assertUnique(spellings, "composer spelling");
});

check("releases have unique slugs and names, a game, and a year that matches their day", () => {
  assertUnique(RELEASES.map((release) => { return release.slug; }), "release slug");
  assertUnique(RELEASES.map((release) => { return release.name; }), "release name");
  const albums = new Set(RELEASES.map((release) => { return release.album; }));
  assert.equal(albums.size, RELEASES.length - 1, "an album each, but for Curse of Osiris with Warmind");
  const thisYear = new Date().getUTCFullYear();
  for (const release of RELEASES) {
    assert.ok(typeof release.album === "string" && release.album.length <= 60, release.slug);
    assert.match(release.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(release.game === "d1" || release.game === "d2", release.slug);
    if (release.year === null) {
      assert.equal(release.releasedOn, null, `${release.slug} has a day but no year`);
      continue;
    }
    assert.match(release.releasedOn, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(new Date(`${release.releasedOn}T00:00:00Z`).toISOString().slice(0, 10), release.releasedOn);
    assert.equal(Number(release.releasedOn.slice(0, 4)), release.year, release.slug);
    assertUnique(release.avoidYears, `${release.slug} avoided year`);
    for (const year of [release.year, ...release.avoidYears]) {
      assert.ok(Number.isInteger(year) && year >= FIRST_YEAR && year <= thisYear, `${release.slug} has the year ${year}`);
    }
    assert.ok(!release.avoidYears.includes(release.year), `${release.slug} avoids its own year`);
  }
});

check("tracks have unique ids that fit their release, disc and number", () => {
  assertUnique(TRACKS.map((track) => { return track.id; }), "track id");
  for (const track of TRACKS) {
    assert.ok(releaseSlugs.has(track.release), `${track.id} is from an unknown release`);
    assert.match(track.id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    const number = String(track.number).padStart(2, "0");
    assert.ok(track.id.endsWith(`-${number}`), `${track.id} has the number ${track.number}`);
    assert.equal(track.title, track.title.trim());
    assert.notEqual(track.title, "", track.id);
  }
});

check("every track has 1 to 9 known composers, none of them twice", () => {
  for (const track of TRACKS) {
    assert.ok(track.composers.length >= 1 && track.composers.length <= MAXIMUM_COMPOSERS, track.id);
    assertUnique(track.composers, `${track.id} composer`);
    for (const composerId of track.composers) {
      assert.ok(composerIds.has(composerId), `${track.id} has the unknown composer "${composerId}"`);
    }
  }
});

check("every composer has a track, except the listed guests", () => {
  const usedIds = new Set(TRACKS.flatMap((track) => { return track.composers; }));
  for (const composer of COMPOSERS) {
    assert.equal(usedIds.has(composer.id), !COMPOSERS_WITHOUT_TRACKS.includes(composer.id), composer.id);
  }
});

check("track lengths make sense", () => {
  for (const track of TRACKS) {
    assert.ok(Number.isInteger(track.seconds), track.id);
    assert.ok(track.seconds >= SHORTEST_SECONDS && track.seconds <= LONGEST_SECONDS, `${track.id} lasts ${track.seconds} seconds`);
  }
});

check("track numbers run on without gaps on every disc of every release", () => {
  const discs = new Map();
  for (const track of TRACKS) {
    // Curse of Osiris and Warmind share one album, so their numbers run on
    // from one to the other. The shared cover shows which releases do that.
    const release = RELEASES.find((candidate) => { return candidate.slug === track.release; });
    const discName = `${release.cover} disc ${track.disc}`;
    if (!discs.has(discName)) {
      discs.set(discName, []);
    }
    discs.get(discName).push(track.number);
  }
  for (const [discName, numbers] of discs) {
    const expected = numbers.map((number, index) => { return index + 1; });
    assert.deepEqual(numbers, expected, discName);
  }
  for (const release of RELEASES) {
    const discNumbers = new Set(TRACKS.filter((track) => { return track.release === release.slug; }).map((track) => { return track.disc; }));
    assert.ok(discNumbers.size > 0, `${release.slug} has no tracks`);
    for (let discNumber = 1; discNumber <= discNumbers.size; discNumber += 1) {
      assert.ok(discNumbers.has(discNumber), `${release.slug} has no disc ${discNumber}`);
    }
  }
});

check("every cover is there, 480 by 480, small, and credited", () => {
  const credits = readFileSync(new URL("images/soundtrack/CREDITS.md", SITE_FOLDER), "utf8");
  for (const release of RELEASES) {
    assert.match(release.cover, /^\/images\/soundtrack\/[a-z0-9-]+\.webp$/);
    const file = new URL(release.cover.slice(1), SITE_FOLDER);
    assert.ok(existsSync(file), `${release.cover} is missing`);
    assert.ok(statSync(file).size <= MAXIMUM_COVER_BYTES, `${release.cover} is too big`);
    assert.deepEqual(webpSizeOf(readFileSync(file)), { width: COVER_SIZE, height: COVER_SIZE }, release.cover);
    assert.ok(credits.includes(`${release.cover.split("/").pop()}:`), `${release.cover} is not in CREDITS.md`);
  }
});

check("with both games asked, every release gets one wrong answer from its game and two from the other", () => {
  for (const release of RELEASES) {
    let otherGame = "d1";
    if (release.game === "d1") {
      otherGame = "d2";
    }
    const sameGameYears = decoyYearsOf(release, release.game);
    const otherGameYears = decoyYearsOf(release, otherGame);
    assert.ok(canPickYears(sameGameYears, 1, otherGameYears, 2), release.slug);
  }
});

check("with only Destiny 2 uploaded, every release gets three wrong answers from Destiny 2", () => {
  for (const release of RELEASES) {
    if (release.game === "d2") {
      assert.ok(decoyYearsOf(release, "d2").size >= 3, release.slug);
    }
  }
});

console.log(`${passed} checks passed`);
