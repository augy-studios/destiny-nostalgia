// Checks how Destinillion uses wiki fame (migration 012's
// destinycorridors_fame, filled by scripts/sync-fame.mjs) in its starting
// rarity guess, on the saved live info base rows:
//   - without fame (no 012, an empty table) every set is exactly as before;
//   - with fame, a famous answer is guessed more common and an obscure one
//     rarer, and which templates play does not change;
//   - real counts still take over as players answer;
//   - bad fame rows are dropped, Supers are never moved by fame;
//   - a row the table has no score for gets its table's median;
//   - a day's set is frozen: a fame sync in the middle of the day changes
//     neither the stored set (007) nor an instance's kept set (no 007);
//   - fame never reaches a browser as it is.
// The server parts run for real (api/_lib/destinillion.js and the game's
// server hooks) against an in-memory stand-in for PostgREST.
// Run: node scripts/test-destinillion-fame.mjs

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const fixtureFolder = path.join(here, "fixtures", "destinillion");

let passed = 0;

// Runs one named check. A thrown error prints FAIL with its stack and makes
// the whole run exit with a failure code; otherwise it prints "ok" and counts.
async function check(name, checkFunction) {
  try {
    await checkFunction();
    passed += 1;
    console.log(`ok   ${name}`);
  } catch (error) {
    process.exitCode = 1;
    console.log(`FAIL ${name}`);
    console.log(error.stack);
  }
}

// Reads a compact fixture table ({ columns, rows }) back into row objects.
function rowObjects(table) {
  return table.rows.map((values) => {
    const row = {};
    table.columns.forEach((column, columnIndex) => {
      let value = values[columnIndex];
      if (value === undefined) {
        value = null;
      }
      row[column] = value;
    });
    return row;
  });
}

// The saved live info base as a data object ({ weapons, characters, ... }).
function loadLiveData() {
  const fixture = JSON.parse(fs.readFileSync(path.join(fixtureFolder, "live.json"), "utf8"));
  const data = {};
  for (const [tableName, table] of Object.entries(fixture.tables)) {
    data[tableName] = rowObjects(table);
  }
  return data;
}

const liveData = loadLiveData();
// The saved weapon and armour rows have no slug column (the game never reads
// it); the database's rows do, and fame is keyed by it, so these get one.
for (const table of ["weapons", "armor"]) {
  liveData[table].forEach((row, rowIndex) => {
    row.slug = `${table}-${rowIndex}`;
  });
}

// ---------------------------------------------------------------------------
// The clock and the fake database
// ---------------------------------------------------------------------------

// The time every module sees (Date.now).
const clock = { now: Date.parse("2026-12-21T12:00:00.000Z") };
Date.now = () => {
  return clock.now;
};

// The fake database: has007 (days table and functions), fameRows (null: no
// migration 012) and the stored days.
const database = { has007: false, fameRows: null, days: [], requests: [] };

// A JSON reply as fetch gives it.
function jsonReply(status, value) {
  return new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
}

// The 404 PostgREST gives for a missing table or function.
function missingReply(code) {
  return jsonReply(404, { code, message: "Could not find the table or function in the schema cache" });
}

// One page of rows (limit and offset), as restAll asks for them.
function pageOf(rows, searchParameters) {
  let limit = rows.length;
  if (searchParameters.has("limit")) {
    limit = Number(searchParameters.get("limit"));
  }
  let offset = 0;
  if (searchParameters.has("offset")) {
    offset = Number(searchParameters.get("offset"));
  }
  return rows.slice(offset, offset + limit);
}

// An info base table's rows as the server reads them: weapons get their two
// details keys as the aliased columns.
function infoBaseRows(tableName) {
  const rows = liveData[tableName];
  if (tableName !== "weapons") {
    return rows;
  }
  return rows.map((row) => {
    let source = null;
    let variants = null;
    if (row.details !== null && typeof row.details === "object") {
      if (row.details.source !== undefined) {
        source = row.details.source;
      }
      if (row.details.variants !== undefined) {
        variants = row.details.variants;
      }
    }
    return { ...row, details: undefined, details_source: source, details_variants: variants };
  });
}

// Answers a remote procedure call: 007's functions (counts read as none, the
// day claimed once) or a missing function.
function answerProcedure(name, procedureArguments) {
  if (!database.has007 || !name.startsWith("destinycorridors_destinillion_")) {
    return missingReply("PGRST202");
  }
  if (name === "destinycorridors_destinillion_read") {
    return jsonReply(200, {});
  }
  if (name === "destinycorridors_destinillion_day") {
    let stored = database.days.find((day) => {
      return day.game === procedureArguments.p_game && day.day === procedureArguments.p_day;
    });
    if (stored === undefined) {
      stored = {
        game: procedureArguments.p_game,
        day: procedureArguments.p_day,
        seed: procedureArguments.p_seed,
        context: procedureArguments.p_context,
      };
      database.days.push(stored);
    }
    return jsonReply(200, [{ seed: stored.seed, context: stored.context }]);
  }
  return missingReply("PGRST202");
}

// The fake PostgREST, in place of fetch.
globalThis.fetch = async (url, options) => {
  const address = new URL(url);
  const name = address.pathname.replace(/^\/rest\/v1\//, "");
  database.requests.push(name);
  let body = null;
  if (options && typeof options.body === "string" && options.body !== "") {
    body = JSON.parse(options.body);
  }
  if (name.startsWith("rpc/")) {
    return answerProcedure(name.slice(4), body);
  }
  const searchParameters = address.searchParams;
  if (name === "destinycorridors_fame") {
    if (database.fameRows === null) {
      return missingReply("PGRST205");
    }
    return jsonReply(200, pageOf(database.fameRows, searchParameters));
  }
  if (name === "destinycorridors_destinillion_days") {
    if (!database.has007) {
      return missingReply("PGRST205");
    }
    const dayFilter = searchParameters.get("day");
    const rows = database.days.filter((day) => {
      return dayFilter === null || !dayFilter.startsWith("eq.") || day.day === dayFilter.slice(3);
    });
    return jsonReply(200, rows);
  }
  if (name === "destinycorridors_questions") {
    return jsonReply(200, []);
  }
  const tableName = name.replace("destinycorridors_", "");
  if (Array.isArray(liveData[tableName])) {
    return jsonReply(200, pageOf(infoBaseRows(tableName), searchParameters));
  }
  return missingReply("PGRST205");
};

process.env.SUPABASE_URL = "https://database.invalid";
process.env.SUPABASE_SERVICE_KEY = "test-service-key-for-destinillion-fame";

const { seedFromNumber } = await import("../main-site/js/engine/seed.js");
const { answerKey } = await import("../main-site/js/games/destinillion-names.js");
const prompts = await import("../main-site/js/games/destinillion-prompts.js");
const rules = await import("../main-site/js/games/destinillion.js");
const library = await import("../main-site/api/_lib/destinillion.js");
const destinillion = rules.default;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// The data with fame for every row of every FAME_KINDS table: fameOf(row,
// table) gives each row's fame (0 to 1), as the server would read it.
function withFame(fameOf) {
  const rows = [];
  for (const table of prompts.FAME_KINDS) {
    for (const row of liveData[table]) {
      rows.push({ kind: table, slug: row.slug, fame: fameOf(row, table) });
    }
  }
  return { ...liveData, fame: library.fameOfRows(rows) };
}

// The first playable template answered from weapon rows with at least 10
// answers whose prior weights are not all the same.
function weaponTemplate(data) {
  return prompts.playableTemplates(data).find((item) => {
    const weights = new Set(
      item.answers.map((answer) => {
        return answer.weight;
      }),
    );
    return item.template.group === "weapons" && item.answers.length >= 10 && weights.size > 1;
  });
}

// The prior share (basis points) of the answer with this key, for a
// template on some data.
function priorShareOf(template, data, key) {
  const answers = prompts.templateAnswers(template, data);
  const shares = prompts.priorShares(answers);
  const answerIndex = answers.findIndex((answer) => {
    return answer.keys.includes(key);
  });
  return shares[answerIndex];
}

// The answers of a template with their prior shares, most common first.
function answersByPriorShare(template, data) {
  const answers = prompts.templateAnswers(template, data);
  const shares = prompts.priorShares(answers);
  return answers
    .map((answer, answerIndex) => {
      return { key: answer.keys[0], share: shares[answerIndex] };
    })
    .sort((first, second) => {
      return second.share - first.share;
    });
}

// ---------------------------------------------------------------------------
// The checks
// ---------------------------------------------------------------------------

await check("without fame (no 012, an empty table) every set is exactly as before", async () => {
  const seed = seedFromNumber("DNU", 1001);
  const before = rules.buildContext(liveData, seed, "destinillion-unlimited", { mode: "u" });
  assert.ok(before !== null);
  const withNull = rules.buildContext({ ...liveData, fame: null }, seed, "destinillion-unlimited", { mode: "u" });
  assert.deepEqual(withNull, before);
  assert.equal(library.fameOfRows([]), null);
  const emptyTable = rules.buildContext({ ...liveData, fame: library.fameOfRows([]) }, seed, "destinillion-unlimited", { mode: "u" });
  assert.deepEqual(emptyTable, before);
});

await check("fame leans a famous answer Common and an obscure one rarer; which templates play is unchanged", async () => {
  const item = weaponTemplate(liveData);
  assert.ok(item, "a weapon template plays on the live rows");
  const ordered = answersByPriorShare(item.template, liveData);
  const topKey = ordered[0].key;
  const bottomKey = ordered[ordered.length - 1].key;
  assert.ok(ordered[0].share > ordered[ordered.length - 1].share);
  // The data's least likely answer is the famous one, its most likely the
  // obscure one: fame turns them round.
  const famedData = withFame((row, table) => {
    if (table === "weapons" && answerKey(row.name) === bottomKey) {
      return 1;
    }
    if (table === "weapons" && answerKey(row.name) === topKey) {
      return 0;
    }
    return 0.4;
  });
  assert.ok(priorShareOf(item.template, famedData, bottomKey) > priorShareOf(item.template, liveData, bottomKey));
  assert.ok(priorShareOf(item.template, famedData, topKey) < priorShareOf(item.template, liveData, topKey));
  assert.ok(priorShareOf(item.template, famedData, bottomKey) > priorShareOf(item.template, famedData, topKey));
  // Fame moves shares only, never which templates qualify.
  const playingIds = prompts.playableTemplates(liveData).map((playing) => {
    return playing.template.id;
  });
  const famedIds = prompts.playableTemplates(famedData).map((playing) => {
    return playing.template.id;
  });
  assert.deepEqual(famedIds, playingIds);
  // Shares are whole basis points that add up to at most 10000.
  const shares = prompts.priorShares(prompts.templateAnswers(item.template, famedData));
  assert.ok(
    shares.every((share) => {
      return Number.isInteger(share) && share >= 0;
    }),
  );
  assert.ok(
    shares.reduce((total, share) => {
      return total + share;
    }, 0) <= 10000,
  );
});

await check("real counts still take over as players answer", async () => {
  const item = weaponTemplate(liveData);
  const ordered = answersByPriorShare(item.template, liveData);
  const topKey = ordered[0].key;
  const bottomKey = ordered[ordered.length - 1].key;
  const famedData = withFame((row, table) => {
    if (table === "weapons" && answerKey(row.name) === topKey) {
      return 1;
    }
    return 0.1;
  });
  let context = null;
  for (let attempt = 0; attempt < 400 && context === null; attempt += 1) {
    const built = rules.buildContext(famedData, seedFromNumber("DNU", 5000 + attempt), "destinillion-unlimited", { mode: "u" });
    if (built !== null && rules.templateIdsOf(built).includes(item.template.id)) {
      context = built;
    }
  }
  assert.ok(context !== null, `a set with ${item.template.id}`);
  const prompt = context.q.find((storedPrompt) => {
    return storedPrompt.t === item.template.id;
  });
  const { answerId } = await import("../main-site/js/games/destinillion-names.js");
  const famousEntry = prompt.a.find((entry) => {
    return entry[0] === answerId(topKey) || entry.slice(3).includes(answerId(topKey));
  });
  const obscureEntry = prompt.a.find((entry) => {
    return entry !== famousEntry;
  });
  assert.ok(famousEntry[1] > obscureEntry[1], "fame alone: the famous answer is guessed more common");
  // 500 players, all of whom named the obscure answer.
  const counts = { [item.template.id]: { "*": 500, "?": 520, [obscureEntry[0]]: 500 } };
  const counted = rules.withCounts(context, counts);
  const countedPrompt = counted.q.find((storedPrompt) => {
    return storedPrompt.t === item.template.id;
  });
  const famousAfter = countedPrompt.a.find((entry) => {
    return entry[0] === famousEntry[0];
  });
  const obscureAfter = countedPrompt.a.find((entry) => {
    return entry[0] === obscureEntry[0];
  });
  assert.ok(obscureAfter[1] > 9000, String(obscureAfter[1]));
  assert.ok(famousAfter[1] < 1000, String(famousAfter[1]));
});

await check("fame rows: bad rows dropped, Supers never moved, a row with no score is neutral", async () => {
  const fame = library.fameOfRows([
    { kind: "weapons", slug: "gjallarhorn", fame: 0.91 },
    { kind: "weapons", slug: "too-much", fame: 1.5 },
    { kind: "weapons", slug: "not-a-number", fame: "high" },
    { kind: "supers", slug: "golden-gun", fame: 0.93 },
    { kind: "Weapons", slug: "upper-case", fame: 0.5 },
    { kind: "characters", slug: 7, fame: 0.5 },
    null,
  ]);
  assert.deepEqual(fame, { weapons: { gjallarhorn: 910 } });
  const data = { fame };
  assert.equal(prompts.famePermilleOf({ slug: "gjallarhorn" }, data, "weapons"), 910);
  // Not in the table, a Super, a table with no fame: the neutral value.
  const neutral = prompts.famePermilleOf({ slug: "unknown" }, data, "weapons");
  assert.equal(prompts.famePermilleOf({ slug: "golden-gun" }, data, "supers"), neutral);
  assert.equal(prompts.famePermilleOf({ slug: "zavala" }, data, "characters"), neutral);
  // No fame at all: nothing moves.
  assert.equal(prompts.famePermilleOf({ slug: "gjallarhorn" }, { fame: null }, "weapons"), null);
  assert.equal(prompts.famePermilleOf({ slug: "gjallarhorn" }, liveData, "weapons"), null);
  // A neutral row keeps its place: weight times 1000 at fame 1/3.
  const template = prompts.TEMPLATES[0];
  const row = liveData.weapons[0];
  const plain = prompts.popularity(row, template, liveData, "weapons");
  assert.equal(prompts.popularity(row, template, { ...liveData, fame: { weapons: {} } }, "weapons"), plain * 999);
});

await check("a row with no fame score gets its table's median, so a new answer is not pushed rare", async () => {
  // The median: the middle value, or the rounded mean of the middle two.
  const odd = library.withMedianFame({
    fame: { bosses: { one: 100, two: 900, three: 400 } },
    bosses: [{ slug: "one" }, { slug: "two" }, { slug: "three" }, { slug: "new-boss" }],
  });
  assert.equal(odd.fame.bosses["new-boss"], 400);
  assert.equal(odd.fame.bosses.one, 100);
  const even = library.withMedianFame({ fame: { weapons: { one: 100, two: 301, three: 500, four: 900 } }, weapons: [{ slug: "new" }] });
  assert.equal(even.fame.weapons.new, 401);
  // A table with no scores, and data with no fame, are left alone.
  const noTable = library.withMedianFame({ fame: { weapons: { one: 500 } }, bosses: [{ slug: "new-boss" }] });
  assert.equal(Object.hasOwn(noTable.fame, "bosses"), false);
  assert.equal(library.withMedianFame({ fame: null, weapons: [{ slug: "one" }] }).fame, null);
  // On the real rows: every boss scored but one, which the fixed neutral
  // value (1/3) would rank near the bottom; with the median it sits near the
  // middle of the table's prior.
  const bossRows = liveData.bosses.filter((row) => {
    return typeof row.slug === "string";
  });
  const leftOut = bossRows[0].slug;
  const rows = [];
  bossRows.forEach((row, rowIndex) => {
    if (row.slug !== leftOut) {
      rows.push({ kind: "bosses", slug: row.slug, fame: 0.4 + 0.5 * ((rowIndex * 37) % 100) / 100 });
    }
  });
  const data = library.withMedianFame({ ...liveData, fame: library.fameOfRows(rows) });
  const scored = Object.values(data.fame.bosses).sort((first, second) => {
    return first - second;
  });
  const leftOutPermille = prompts.famePermilleOf(bossRows[0], data, "bosses");
  const below = scored.filter((value) => {
    return value < leftOutPermille;
  }).length;
  assert.ok(leftOutPermille > 333, String(leftOutPermille));
  assert.ok(below >= Math.floor((scored.length - 1) / 2) - 1, `${below} of ${scored.length}`);
});

await check("server: no 012 plays as before, and the fame table is read when it is there", async () => {
  library.forgetEverythingForTests();
  database.has007 = false;
  database.fameRows = null;
  const before = await library.destinillionRows();
  assert.equal(before.fame, null);
  library.forgetEverythingForTests();
  database.fameRows = [];
  const empty = await library.destinillionRows();
  assert.equal(empty.fame, null);
  library.forgetEverythingForTests();
  database.fameRows = [
    { kind: "weapons", slug: liveData.weapons[0].slug, fame: 0.8 },
    { kind: "bosses", slug: liveData.bosses[0].slug, fame: 0.2 },
  ];
  const read = await library.destinillionRows();
  assert.deepEqual(Object.keys(read.fame).sort(), ["bosses", "weapons"]);
  assert.equal(read.fame.weapons[liveData.weapons[0].slug], 800);
  assert.equal(read.fame.bosses[liveData.bosses[0].slug], 200);
  // Rows the table has no score for get their table's median (here the one
  // score there is); tables with no scores at all are left out.
  assert.equal(read.fame.weapons[liveData.weapons[1].slug], 800);
  assert.equal(read.fame.bosses[liveData.bosses[1].slug], 200);
  assert.equal(Object.keys(read.fame.weapons).length, liveData.weapons.length);
  // The fame table was read with the info base rows.
  const fameRequest = database.requests.filter((name) => {
    return name === "destinycorridors_fame";
  });
  assert.ok(fameRequest.length > 0);
});

await check("a day's set is frozen: a fame sync mid-day changes neither the stored set nor an instance's kept set", async () => {
  // Fame that favours the obscure: every row gets a different value.
  let flip = false;
  function fameRows() {
    const rows = [];
    for (const table of prompts.FAME_KINDS) {
      liveData[table].forEach((row, rowIndex) => {
        let fame = (rowIndex % 10) / 10;
        if (flip) {
          fame = 1 - fame;
        }
        rows.push({ kind: table, slug: row.slug, fame });
      });
    }
    return rows;
  }
  const day = "2026-12-21";

  // With 007: the day's set is stored when first built.
  library.forgetEverythingForTests();
  database.has007 = true;
  database.days = [];
  database.fameRows = fameRows();
  const first = await library.dailyRun(destinillion, day);
  flip = true;
  database.fameRows = fameRows();
  clock.now += 11 * 60 * 1000;
  library.forgetEverythingForTests();
  const later = await library.dailyRun(destinillion, day);
  assert.deepEqual(later.context, first.context);

  // Without 007: each instance keeps its day's set for the whole day, even
  // after its rows (and fame) are read again.
  clock.now = Date.parse("2026-12-21T12:00:00.000Z");
  library.forgetEverythingForTests();
  database.has007 = false;
  flip = false;
  database.fameRows = fameRows();
  const kept = await library.dailyRun(destinillion, day);
  flip = true;
  database.fameRows = fameRows();
  clock.now += 11 * 60 * 1000;
  const keptLater = await library.dailyRun(destinillion, day);
  assert.deepEqual(keptLater.context, kept.context);
  clock.now = Date.parse("2026-12-21T12:00:00.000Z");
});

await check("fame changes a set's shares only, and never reaches a browser as it is", async () => {
  library.forgetEverythingForTests();
  database.has007 = false;
  database.fameRows = null;
  const seed = seedFromNumber("DNU", 2002);
  const plain = await rules.destinillionUnlimited.serverContext(seed);
  library.forgetEverythingForTests();
  database.fameRows = [];
  for (const table of prompts.FAME_KINDS) {
    liveData[table].forEach((row, rowIndex) => {
      database.fameRows.push({ kind: table, slug: row.slug, fame: ((rowIndex * 7) % 10) / 10 });
    });
  }
  const famed = await rules.destinillionUnlimited.serverContext(seed);
  // The same templates and answers, in the same order; only shares move.
  assert.deepEqual(rules.templateIdsOf(famed), rules.templateIdsOf(plain));
  famed.q.forEach((storedPrompt, promptIndex) => {
    const plainIds = plain.q[promptIndex].a.map((entry) => {
      return entry[0];
    });
    const famedIds = storedPrompt.a.map((entry) => {
      return entry[0];
    });
    assert.deepEqual(famedIds, plainIds);
  });
  assert.notDeepEqual(famed, plain);
  // Nothing in the context names fame, slugs or wiki titles.
  const text = JSON.stringify(famed);
  assert.ok(!/fame|wiki|slug/i.test(text));
  // The browser's Daily context is the redacted one, with no shares at all.
  const redacted = rules.redactContext(famed);
  assert.deepEqual(Object.keys(redacted).sort(), ["m", "n", "v"]);
});

let endingText = ".";
if (process.exitCode) {
  endingText = ", some failed.";
}
console.log(`\n${passed} checks passed${endingText}`);
