// The maps of Explore: ids, starts, spots, music, pictures and the names
// players must never read.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { AREA_COUNT, STARTS_PER_MAP } from "../../main-site/js/explore/limits.js";
import { EXPLORE_MAPS, mapById, mapPicture, openMaps } from "../../main-site/js/explore/places.js";
import { pondById } from "../../main-site/js/fishing/fish-data.js";
import { TRACK_PLACES, nearbyPlaceSlugs, placeSlug, pondTrackIds } from "../../main-site/js/games/soundtrack-places.js";

const siteFolder = join(dirname(fileURLToPath(import.meta.url)), "../../main-site");
const exploreFolder = join(siteFolder, "js/explore");
const LEAST_START_DISTANCE = 1.2;
const GAME_TITLES = ["Crypt Security", "The Vault", "Iatros", "Reestablish Power", "Solve the Riddle"];

// Checks one { at, yaw, pitch, area }.
function checkPlace(place, map, label) {
  assert.equal(place.at.length, 3, label);
  for (const value of [...place.at, place.yaw, place.pitch]) {
    assert.ok(Number.isFinite(value), label);
  }
  assert.ok(Math.abs(place.pitch) < 1.5, label + " can be looked at");
  assert.ok(Number.isInteger(place.area) && place.area >= 0 && place.area < AREA_COUNT, label + " area");
  if (place.area === 0) {
    const distance = Math.hypot(place.at[0] - map.centre[0], place.at[1] - map.centre[1], place.at[2] - map.centre[2]);
    assert.ok(distance < map.reach * 1.6, `${label} is at the map (${Math.round(distance)} m)`);
  }
}

// Ids, texts, starts and spots of every map.
export function testPlaces() {
  const ids = new Set();
  for (const map of EXPLORE_MAPS) {
    assert.match(map.id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(!ids.has(map.id), map.id + " is there once");
    ids.add(map.id);
    assert.equal(mapById(map.id), map);
    for (const field of ["name", "sentenceName", "place", "line", "musicPlace", "sceneId"]) {
      assert.ok(typeof map[field] === "string" && map[field].length > 0, `${map.id} ${field}`);
    }
    assert.ok(!map.line.includes("\u2014"), map.id + " has no em dash");
    assert.ok(map.kind === "pond" || map.kind === "room", map.id + " kind");
    if (map.kind === "pond") {
      assert.ok(pondById(map.sceneId), map.id + " has its pond");
    } else {
      let scene = `js/play/${map.sceneId}-scene.js`;
      if (map.hasOwnScene === true) {
        scene = `js/explore/rooms/${map.sceneId}.js`;
      }
      assert.ok(existsSync(join(siteFolder, scene)), map.id + " has its scene");
    }
    assert.ok(map.reach > 0 && map.backdropReach >= map.reach, map.id + " reach");
    assert.equal(map.starts.length, STARTS_PER_MAP, map.id + " starts");
    for (const [index, start] of map.starts.entries()) {
      checkPlace(start, map, `${map.id} start ${index}`);
      for (const other of map.starts.slice(index + 1)) {
        const distance = Math.hypot(start.at[0] - other.at[0], start.at[1] - other.at[1], start.at[2] - other.at[2]);
        assert.ok(distance >= LEAST_START_DISTANCE, `${map.id}: starts ${distance.toFixed(2)} m apart`);
      }
    }
    assert.ok(map.spots.length >= 4 && map.spots.length <= 13, map.id + " spots");
    const spotIds = new Set(map.spots.map((spot) => { return spot.id; }));
    assert.equal(spotIds.size, map.spots.length, map.id + " spot ids");
    for (const spot of map.spots) {
      assert.ok(spot.name.length > 0);
      checkPlace(spot, map, `${map.id} ${spot.id}`);
    }
  }
  for (const nothing of [undefined, null, "", "nowhere", "__proto__", "constructor", 3]) {
    assert.equal(mapById(nothing), null);
  }
  assert.ok(openMaps().every((map) => { return map.isOpen; }));
}

// Every map has music, once the lead's lines in soundtrack-places.js are in.
export function testMusic(context) {
  for (const map of EXPLORE_MAPS) {
    const tagged = Object.values(TRACK_PLACES).filter((track) => {
      return track.places.includes(map.musicPlace) && track.kind !== "trailer";
    });
    const slug = placeSlug(map.musicPlace);
    const playable = [slug, ...nearbyPlaceSlugs(slug)].flatMap(pondTrackIds);
    assert.ok(tagged.length > 0 || playable.length > 0, `${map.musicPlace} has tracks`);
    if (playable.length === 0) {
      context.waitFor(`music: "${map.musicPlace}" isn't in POND_PLACES yet`);
    }
  }
}

// Players read the name of the place, never the name of the encounter. Whole
// lines of comment may say which scene they are about, and the words of the search,
// which never show, may be the encounter's.
export function testNames() {
  for (const file of readdirSync(exploreFolder, { recursive: true })) {
    if (!String(file).endsWith(".js")) {
      continue;
    }
    const lines = readFileSync(join(exploreFolder, String(file)), "utf8").split("\n");
    const source = lines.filter((line) => { return !/^\s*(\/\/|\/\*|\*|searchWords: )/.test(line); }).join("\n");
    for (const title of GAME_TITLES) {
      assert.ok(!source.includes(title), `${file} says "${title}"`);
    }
  }
}

// Every open map has its picture.
export function testPictures(context) {
  for (const map of openMaps()) {
    if (!existsSync(join(siteFolder, mapPicture(map)))) {
      context.waitFor(`picture: ${mapPicture(map)}`);
    }
  }
}
