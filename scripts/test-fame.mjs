#!/usr/bin/env node
// Checks scripts/sync-fame.mjs without asking any wiki or database: the wiki
// fame formula (scoreAnswers) on made-up answers, the titles an answer is
// looked up under, which pages may count for it, and the requests --write
// sends.
//
//   node scripts/test-fame.mjs

import assert from "node:assert/strict";
import {
  fameUpsertRequestsOf,
  fitsKind,
  hintTitlesOf,
  keptVersionTitles,
  noteAllowsKind,
  otherTitlesOf,
  scoreAnswers,
  staleFameDeleteRequestOf,
  storedFameRowsOf,
  triedTitlesOf,
  USER_AGENT,
  withWikiSpellings,
} from "./sync-fame.mjs";

// A made-up answer with the given backlinks and page bytes on each wiki;
// null for a wiki means no page there.
function madeUpAnswer(kind, slug, destinypedia, fandom) {
  const wikis = {};
  const wikiValues = { destinypedia, fandom };
  for (const [wikiId, values] of Object.entries(wikiValues)) {
    if (values === null) {
      wikis[wikiId] = { titles: [], backlinks: 0, pageBytes: 0 };
    } else {
      wikis[wikiId] = { titles: [slug], backlinks: values[0], pageBytes: values[1] };
    }
  }
  return { kind, slug, wikis };
}

// The answer with this slug.
function answerWithSlug(answers, slug) {
  return answers.find((answer) => {
    return answer.slug === slug;
  });
}

const WIKI_IDS = ["destinypedia", "fandom"];
let passed = 0;

// Runs one named check and counts it.
function check(name, body) {
  body();
  passed += 1;
  console.log(`ok - ${name}`);
}

check("the most linked answer of a kind scores 1, the least linked 0.1 plus its size part", () => {
  const answers = [
    madeUpAnswer("weapons", "famous", [500, 20000], [300, 20000]),
    madeUpAnswer("weapons", "middle", [40, 8000], [20, 8000]),
    madeUpAnswer("weapons", "obscure", [2, 1000], [1, 1000]),
  ];
  scoreAnswers(answers, WIKI_IDS);
  assert.equal(answerWithSlug(answers, "famous").fame, 1);
  const obscure = answerWithSlug(answers, "obscure").fame;
  const middle = answerWithSlug(answers, "middle").fame;
  assert.ok(obscure >= 0.1 && obscure < middle && middle < 1, `${obscure} < ${middle} < 1`);
  // The obscure answer is at the link floor, so only its size part counts:
  // 0.1 + 0.9 * 0.2 * ln(2) / ln(21).
  const expected = 0.1 + 0.9 * 0.2 * (Math.log(2) / Math.log(21));
  assert.ok(Math.abs(obscure - expected) < 0.0001, `${obscure} is about ${expected}`);
  assert.equal(answerWithSlug(answers, "famous").source, "both");
});

check("log scale: ten times the links is far less than ten times the fame", () => {
  const answers = [
    madeUpAnswer("characters", "floor", [0, 0], null),
    madeUpAnswer("characters", "ten", [10, 0], null),
    madeUpAnswer("characters", "hundred", [100, 0], null),
  ];
  scoreAnswers(answers, WIKI_IDS);
  const ten = answerWithSlug(answers, "ten").fame;
  const hundred = answerWithSlug(answers, "hundred").fame;
  assert.equal(hundred, 0.82);
  // 0.1 + 0.9 * 0.8 * ln(11) / ln(101)
  assert.ok(Math.abs(ten - (0.1 + 0.72 * Math.log(11) / Math.log(101))) < 0.0001);
  assert.equal(answerWithSlug(answers, "hundred").source, "destinypedia");
});

check("no page on either wiki gives the low default and source none", () => {
  const answers = [
    madeUpAnswer("bosses", "found", [3, 1000], null),
    madeUpAnswer("bosses", "lost", null, null),
  ];
  scoreAnswers(answers, WIKI_IDS);
  assert.equal(answerWithSlug(answers, "lost").fame, 0.05);
  assert.equal(answerWithSlug(answers, "lost").source, "none");
  assert.ok(answerWithSlug(answers, "found").fame >= 0.1);
});

check("a page on one wiki only is not halved by the other wiki", () => {
  const answers = [
    madeUpAnswer("species", "both", [100, 10000], [100, 10000]),
    madeUpAnswer("species", "one", [100, 10000], null),
    madeUpAnswer("species", "low", [0, 0], [0, 0]),
  ];
  scoreAnswers(answers, WIKI_IDS);
  assert.equal(answerWithSlug(answers, "one").fame, answerWithSlug(answers, "both").fame);
  assert.equal(answerWithSlug(answers, "one").source, "destinypedia");
});

check("kinds are scored separately", () => {
  const answers = [
    madeUpAnswer("weapons", "big-weapon", [1000, 30000], null),
    madeUpAnswer("weapons", "small-weapon", [1, 100], null),
    madeUpAnswer("armor", "small-armour", [5, 2000], null),
    madeUpAnswer("armor", "smaller-armour", [1, 100], null),
  ];
  scoreAnswers(answers, WIKI_IDS);
  // The best armour piece scores 1 even with far fewer links than the weapon.
  assert.equal(answerWithSlug(answers, "small-armour").fame, 1);
  for (const answer of answers) {
    assert.ok(answer.fame >= 0 && answer.fame <= 1);
  }
});

check("other titles: no 'The', before a comma, parenthesis parts, title words, aliases", () => {
  const boss = otherTitlesOf({ kind: "bosses", name: "Atheon, Time's Conflux", aliases: [] });
  assert.deepEqual(boss, ["Atheon"]);
  const species = otherTitlesOf({ kind: "species", name: "Eliksni (Fallen)", aliases: [] });
  assert.deepEqual(species, ["Eliksni", "Fallen"]);
  const character = otherTitlesOf({ kind: "characters", name: "Emperor Calus", aliases: ["The Emperor"] });
  assert.deepEqual(character, ["Calus", "The Emperor"]);
  const raid = otherTitlesOf({ kind: "activities", name: "The Whisper", aliases: [] });
  assert.deepEqual(raid, ["Whisper"]);
  const season = otherTitlesOf({ kind: "releases", name: "Season of the Haunted", aliases: [] });
  assert.deepEqual(season, ["Haunted"]);
  const weapon = otherTitlesOf({ kind: "weapons", name: "IKELOS_HC_v1.0.2", aliases: [] });
  // Underscores are spaces in wiki titles.
  assert.deepEqual(weapon, ["IKELOS HC v1.0.1"]);
});

check("source_urls hints: only the two wikis, and only when the page is the answer's own", () => {
  const row = {
    source_urls: [
      "https://www.destinypedia.com/Vault_of_Glass_(raid)",
      "https://destiny.fandom.com/wiki/Vault_of_Glass",
      "https://www.bungie.net/7/en/News/Article/12345",
      "not a url",
    ],
  };
  const hints = hintTitlesOf(row);
  assert.deepEqual(hints, { destinypedia: ["Vault of Glass (raid)"], fandom: ["Vault of Glass"] });
  const answer = { kind: "activities", name: "Vault of Glass", aliases: [], hints };
  const tried = triedTitlesOf(answer, { id: "destinypedia" }, null);
  assert.equal(tried[0], "Vault of Glass (raid)");
  // A hint naming a wider page (the raid a boss is fought in) is not used.
  const boss = { kind: "bosses", name: "Atheon, Time's Conflux", aliases: [], hints: { destinypedia: ["Vault of Glass"], fandom: [] } };
  assert.deepEqual(triedTitlesOf(boss, { id: "destinypedia" }, null), ["Atheon, Time's Conflux", "Atheon"]);
  assert.deepEqual(hintTitlesOf({ source_urls: null }), { destinypedia: [], fandom: [] });
});

check("bracketed notes: a page about something else never counts", () => {
  assert.equal(noteAllowsKind("Titan (class)", "destinations"), false);
  assert.equal(noteAllowsKind("Titan (moon)", "destinations"), true);
  assert.equal(noteAllowsKind("Ikora Rey (Fortnite)", "characters"), false);
  assert.equal(noteAllowsKind("House of Wolves (Quest)", "factions"), false);
  assert.equal(noteAllowsKind("House of Wolves (House)", "factions"), true);
  assert.equal(noteAllowsKind("House of Wolves (Expansion)", "releases"), true);
  assert.equal(noteAllowsKind("Crest of Alpha Lupi (Hunter)", "armor"), true);
  assert.equal(noteAllowsKind("Ghost (Hunter)", "characters"), false);
  // Notes not in the list are left to the category check.
  assert.equal(noteAllowsKind("Thorn (Year 1)", "weapons"), true);
  assert.equal(noteAllowsKind("Thorn", "weapons"), true);
});

check("upsert requests: batches of 500 on (kind, slug), merge duplicates, only the table's columns", () => {
  const rows = [];
  for (let index = 0; index < 1201; index += 1) {
    rows.push({
      kind: "weapons",
      slug: `weapon-${index}`,
      fame: 0.5,
      backlinks: 3,
      page_bytes: 1000,
      wiki_title: "Weapon",
      source: "both",
      updated_at: "2026-12-21T00:00:00.000Z",
      name: "not a column",
      wikis: { destinypedia: {} },
    });
  }
  const requests = fameUpsertRequestsOf(rows, "https://example.supabase.co", "service-key");
  assert.equal(requests.length, 3);
  const batchSizes = requests.map((request) => {
    return JSON.parse(request.options.body).length;
  });
  assert.deepEqual(batchSizes, [500, 500, 201]);
  for (const request of requests) {
    assert.equal(request.url, "https://example.supabase.co/rest/v1/destinycorridors_fame?on_conflict=kind,slug");
    assert.equal(request.options.method, "POST");
    assert.equal(request.options.headers.Prefer, "resolution=merge-duplicates,return=minimal");
    assert.equal(request.options.headers.apikey, "service-key");
    assert.equal(request.options.headers.Authorization, "Bearer service-key");
  }
  const firstRow = JSON.parse(requests[0].options.body)[0];
  assert.deepEqual(Object.keys(firstRow), ["kind", "slug", "fame", "backlinks", "page_bytes", "wiki_title", "source", "updated_at"]);
  assert.deepEqual(fameUpsertRequestsOf([], "https://example.supabase.co", "service-key"), []);
});

check("Destinypedia leads: a weak Fandom page never moves an answer, Fandom alone counts half", () => {
  const answers = [
    madeUpAnswer("weapons", "top", [200, 20000], [12, 3000]),
    madeUpAnswer("weapons", "also-on-fandom", [19, 6000], [1, 500]),
    madeUpAnswer("weapons", "destinypedia-only", [19, 6000], null),
    madeUpAnswer("weapons", "fandom-only", null, [12, 3000]),
    madeUpAnswer("weapons", "floor", [0, 100], [0, 100]),
  ];
  scoreAnswers(answers, WIKI_IDS);
  // The same Destinypedia counts give the same fame, Fandom page or not.
  assert.equal(answerWithSlug(answers, "also-on-fandom").fame, answerWithSlug(answers, "destinypedia-only").fame);
  assert.equal(answerWithSlug(answers, "also-on-fandom").source, "both");
  // Fandom's best page counts at most half: below 0.1 + 0.9 * 0.5.
  const fandomOnly = answerWithSlug(answers, "fandom-only");
  assert.equal(fandomOnly.source, "fandom");
  assert.ok(fandomOnly.fame <= 0.55 && fandomOnly.fame > 0.1, String(fandomOnly.fame));
  assert.ok(fandomOnly.fame < answerWithSlug(answers, "destinypedia-only").fame);
});

check("categories: a Crucible map is not an activity, an emblem or shader is not gear", () => {
  const map = { isDisambiguation: false, categories: ["crucible maps", "destiny 2 locations"] };
  assert.equal(fitsKind(map, "activities"), false);
  const bossRush = { isDisambiguation: false, categories: ["activities", "destiny 2"] };
  assert.equal(fitsKind(bossRush, "activities"), true);
  const emblem = { isDisambiguation: false, categories: ["destiny 2 legendary emblems"] };
  assert.equal(fitsKind(emblem, "weapons"), false);
  const shader = { isDisambiguation: false, categories: ["exotic shaders"] };
  assert.equal(fitsKind(shader, "armor"), false);
  const rifle = { isDisambiguation: false, categories: ["legendary weapons", "scout rifles"] };
  assert.equal(fitsKind(rifle, "weapons"), true);
  // A destination may still be in a category about ships ("The Leviathan").
  const ship = { isDisambiguation: false, categories: ["ships", "locations"] };
  assert.equal(fitsKind(ship, "destinations"), true);
});

check("versions: one whose note names a kind is not merged onto a plain page that fits", () => {
  assert.deepEqual(keptVersionTitles(["Salvage", "Salvage (activity)"], "Salvage"), ["Salvage"]);
  assert.deepEqual(keptVersionTitles(["Thorn", "Thorn (Year 1)"], "Thorn"), ["Thorn", "Thorn (Year 1)"]);
  // When the plain title does not fit, the noted page may be the match.
  assert.deepEqual(keptVersionTitles(["Pantheon (activity)"], "Pantheon"), ["Pantheon (activity)"]);
  assert.deepEqual(keptVersionTitles(["Vault of Glass (raid)"], undefined), ["Vault of Glass (raid)"]);
});

check("spellings: an unaccented name finds the wiki's accented title; places before 'of the'", () => {
  const titleByKey = new Map([
    ["savathunsthroneworld", "Savathûn's Throne World"],
    ["thorn", "Thorn"],
  ]);
  assert.deepEqual(withWikiSpellings(["Savathun's Throne World", "Thorn"], titleByKey), [
    "Savathun's Throne World",
    "Savathûn's Throne World",
    "Thorn",
  ]);
  const place = otherTitlesOf({ kind: "destinations", name: "The Pale Heart of the Traveler", aliases: [] });
  assert.ok(place.includes("The Pale Heart"), JSON.stringify(place));
  // Only places: a raid named "... of the ..." keeps its whole name.
  const raid = otherTitlesOf({ kind: "activities", name: "Crown of Sorrow", aliases: [] });
  assert.deepEqual(raid, []);
});

check("a source_url with a stray % is skipped, never fatal", () => {
  const hints = hintTitlesOf({ source_urls: ["https://www.destinypedia.com/100%_Club", "https://www.destinypedia.com/Thorn"] });
  assert.deepEqual(hints, { destinypedia: ["Thorn"], fandom: [] });
});

check("after the upserts, rows the run did not write are deleted", () => {
  const request = staleFameDeleteRequestOf("https://example.supabase.co", "service-key", "2026-12-21T10:00:00.000Z");
  assert.equal(request.url, "https://example.supabase.co/rest/v1/destinycorridors_fame?updated_at=lt.2026-12-21T10%3A00%3A00.000Z");
  assert.equal(request.options.method, "DELETE");
  assert.equal(request.options.headers.Authorization, "Bearer service-key");
});

check("an answer with no wiki page is not stored, so the game treats its fame as unknown", () => {
  const answers = [
    madeUpAnswer("activities", "found", [30, 5000], null),
    madeUpAnswer("activities", "fandom-only", null, [3, 1000]),
    madeUpAnswer("activities", "lost", null, null),
  ];
  scoreAnswers(answers, WIKI_IDS);
  const rows = storedFameRowsOf(answers, "2026-12-21T10:00:00.000Z");
  const storedSlugs = rows.map((row) => {
    return row.slug;
  });
  assert.deepEqual(storedSlugs, ["found", "fandom-only"]);
  for (const row of rows) {
    assert.equal(row.updated_at, "2026-12-21T10:00:00.000Z");
    assert.notEqual(row.source, "none");
  }
});

check("the wikis are told who is asking, with a public contact address and nothing personal", () => {
  assert.match(USER_AGENT, /^DestinyCorridorsTrivia\/\d/);
  assert.match(USER_AGENT, /https:\/\/corridors\.uwuapps\.org/);
  assert.equal(USER_AGENT.includes("@"), false);
});

console.log(`${passed} checks passed`);
