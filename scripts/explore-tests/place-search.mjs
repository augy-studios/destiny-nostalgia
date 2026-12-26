// The search over the places (js/explore/place-search.js): what finds what, that every
// place is found by its own name, and that the secret place never shows up by accident.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { findPlaces, placeSearchEmptyHtml, placeSearchHtml, plainWords } from "../../main-site/js/explore/place-search.js";
import { EXPLORE_MAPS, mapById, mapsToShow, openMaps } from "../../main-site/js/explore/places.js";
import { SECRET_MAP_ID } from "../../main-site/js/explore/secret-way.js";
import { PONDS } from "../../main-site/js/fishing/fish-data.js";

// The ids of the places found for somebody who hasn't found the secret one.
function idsFor(query) {
  return findPlaces(openMaps(), query).map((map) => { return map.id; });
}

// Capitals, accents, punctuation and spaces don't count.
export function testPlainWords() {
  assert.deepEqual(plainWords("  Savathûn's   THRONE-World! "), ["savathuns", "throne", "world"]);
  assert.deepEqual(plainWords("King’s Fall"), plainWords("kings fall"));
  assert.deepEqual(plainWords("The Tower [Destiny 1]"), ["the", "tower", "destiny", "1"]);
  assert.deepEqual(plainWords(" .,! "), []);
}

// Every place is found by all its own names, however they are written.
export function testOwnNames() {
  for (const map of mapsToShow(true)) {
    const texts = [map.name, map.sentenceName, map.place, `${map.name}, ${map.place}`];
    if (map.searchWords !== undefined) {
      texts.push(...map.searchWords);
    }
    for (const text of texts) {
      for (const written of [text, text.toUpperCase(), `  ${text.toLowerCase()} `, text.replace(/^the /i, ""), plainWords(text).join(" ")]) {
        assert.ok(findPlaces(mapsToShow(true), written).includes(map), `"${written}" finds ${map.id}`);
      }
    }
    // Also after every letter on the way there.
    for (let length = 1; length <= map.name.length; length += 1) {
      assert.ok(findPlaces(mapsToShow(true), map.name.slice(0, length)).includes(map), `"${map.name.slice(0, length)}" finds ${map.id}`);
    }
  }
}

// What people would type, and exactly what comes of it.
export function testWhatPeopleType() {
  const wanted = {
    "D2 tower": ["tower-two"], "tower 2": ["tower-two"], "new tower": ["tower-two"],
    "tower 1": ["tower-one"], "d1 tower": ["tower-one"], "destiny 1": ["tower-one"],
    "the tower": ["tower-one", "tower-two"],
    dsc: ["restricted", "clarity-control", "morning-star"],
    "deep stone crypt": ["restricted", "clarity-control", "morning-star"],
    deepstone: ["restricted", "clarity-control", "morning-star"],
    atraks: ["clarity-control"], "crypt security": ["restricted"],
    vault: ["hall-of-two-souls"], "last wish": ["hall-of-two-souls", "the-first-spire"], shuro: ["the-first-spire"],
    totems: ["basilica"], "kings fall": ["basilica"], "King’s Fall": ["basilica"],
    rhulk: ["dominion"], vow: ["dominion"], iatros: ["the-chambers"],
    "garden of salvation": ["sanctified-mind", "boundless-horizon"],
    prophecy: ["hexahedron"], "grasp of avarice": ["sunken-lair"], "sundered doctrine": ["flooded-inspection"],
    europa: ["well-of-infinitude", "restricted", "clarity-control", "morning-star"],
    savathun: ["throne-world"], throneworld: ["throne-world", "flooded-inspection", "dominion"],
    mars: ["ishtar-chronoscopic-analysis"], neptune: ["neomuna-pouka-pond"], xûr: ["valley-eternity"],
    edz: ["edz", "the-farm", "dark-forest"], yards: ["mothyards"],
    ron: ["macrocosm"], "last city": ["midtown", "tower-one", "tower-two"], "garden raid": ["sanctified-mind", "boundless-horizon"],
    tower1: ["tower-one"], tower2: ["tower-two"], hangar: ["tower-one", "tower-two"], courtyard: ["tower-two"],
    "deep stone crypt europa": ["restricted", "clarity-control", "morning-star"],
    dreadnought: ["basilica"], dreadnaught: ["basilica"], traveller: ["the-landing", "dark-forest"], traveler: ["the-landing", "dark-forest"],
  };
  for (const [query, ids] of Object.entries(wanted)) {
    assert.deepEqual(idsFor(query), ids, query);
  }
  for (const nothing of ["VoG", "Vault of Glass", "Crota", "io", "tower 3", "europa tower", "zzz", "constructor"]) {
    assert.deepEqual(idsFor(nothing), [], nothing);
  }
  // Nothing typed, or nothing that says anything, is everything, in the usual order.
  for (const query of ["", "   ", "the", " The ", "..."]) {
    assert.deepEqual(findPlaces(openMaps(), query), openMaps(), `"${query}"`);
  }
  // The words can stand in any order, and the list keeps its own.
  assert.deepEqual(idsFor("city last tower"), ["tower-one", "tower-two"]);
  assert.deepEqual(idsFor("raid"), openMaps().map((map) => { return map.id; }).filter((id) => { return idsFor("raid").includes(id); }));
}

// Whoever hasn't found the secret place finds no trace of it, whatever they type, and
// nothing in what is written round the search differs.
export function testSearchKeepsTheSecret() {
  const secret = mapById(SECRET_MAP_ID);
  for (const query of [secret.name, secret.sentenceName, "galaxy", "gal", "pools", "secret", "is secret", secret.id]) {
    for (const hasFoundSecret of [false, undefined, "yes"]) {
      assert.ok(!findPlaces(mapsToShow(hasFoundSecret), query).includes(secret), query);
    }
  }
  assert.deepEqual(idsFor("galaxy pools"), []);
  assert.deepEqual(findPlaces(mapsToShow(true), "galaxy"), [secret]);
  for (const text of [placeSearchHtml("list"), placeSearchEmptyHtml(), readFileSync(new URL("../../main-site/js/explore/place-search.js", import.meta.url), "utf8")]) {
    assert.ok(!/galaxy|secret/i.test(text), "the search doesn't mention it");
  }
}

// The extra words are short and plain, and no two are the same.
export function testSearchWords() {
  for (const map of EXPLORE_MAPS) {
    if (map.searchWords === undefined) {
      continue;
    }
    assert.ok(Array.isArray(map.searchWords) && map.searchWords.length > 0 && map.searchWords.length < 10, map.id);
    assert.equal(new Set(map.searchWords).size, map.searchWords.length, map.id);
    for (const word of map.searchWords) {
      assert.ok(typeof word === "string" && word.trim() === word && word !== "" && word.length < 40, `${map.id}: ${word}`);
    }
  }
}

// Fishing's ponds, which have a short name and no extra words, would work as well.
export function testPondsCanBeSearched() {
  assert.deepEqual(findPlaces(PONDS, "edz").map((pond) => { return pond.id; }), ["edz"]);
  for (const pond of PONDS) {
    assert.ok(findPlaces(PONDS, pond.name).includes(pond), pond.id);
  }
}
