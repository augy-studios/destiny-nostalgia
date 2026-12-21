// Security checks for Destinillion's server side, run for real against an
// in-memory stand-in for Supabase's PostgREST (the same fake as
// test-destinillion-api.mjs, with answer counts it can hand out), with a
// clock the tests move by hand. Each check is one rule, and fails when that
// fix is taken out:
//   - POST /api/destinillion/stats gives live counts only for the caller's
//     own finished ranked Daily run, for the answers its stored log gave
//     (never ids from the request), and nothing for Unlimited, a pasted seed
//     or an unfinished run;
//   - every random choice of the daily set comes from the server's HMAC
//     stream (api/_lib/destinillion.js dailyRandomSources), never from a 32
//     bit seed that could be brute-forced from the day's first prompt, while
//     stored days, past days and Unlimited sets replay as before;
//   - leftovers are gone (todayTemplateIds, "critique N" notes).
// Run: node scripts/test-destinillion-security.mjs

import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const siteFolder = path.join(here, "..", "main-site");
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

// One fixture file's tables as a data object ({ weapons, characters, ... }).
function loadFixture(fileName) {
  const fixture = JSON.parse(fs.readFileSync(path.join(fixtureFolder, fileName), "utf8"));
  const data = {};
  for (const [tableName, table] of Object.entries(fixture.tables)) {
    data[tableName] = rowObjects(table);
  }
  return data;
}

const liveData = loadFixture("live.json");

// ---------------------------------------------------------------------------
// The clock and the fake database
// ---------------------------------------------------------------------------

// The time every endpoint sees (Date.now) and the database's now(). Each
// round trip to the fake database adds `latency` milliseconds.
const clock = { now: Date.parse("2026-12-21T12:00:00.000Z"), latency: 0 };
const realDateNow = Date.now;
Date.now = () => {
  return clock.now;
};

// The fake database's tables and switches. has007: whether migration 007's
// tables and functions exist.
const database = {
  has007: false,
  games: [],
  rateLimits: new Map(),
  days: [],
  replays: [],
  requests: [],
  counts: {},
  readTemplates: [],
};

// Whether a stored value passes one PostgREST filter ("eq.x", "not.is.null",
// "gte.<time>", "like.*<tail>", "neq.x" ...).
function passesFilter(storedValue, filterText) {
  let isNegated = false;
  let rest = filterText;
  if (rest.startsWith("not.")) {
    isNegated = true;
    rest = rest.slice(4);
  }
  const dotAt = rest.indexOf(".");
  const operator = rest.slice(0, dotAt);
  const operand = rest.slice(dotAt + 1);
  let isPassing;
  if (operator === "is") {
    if (operand === "null") {
      isPassing = storedValue === null || storedValue === undefined;
    } else {
      isPassing = storedValue === (operand === "true");
    }
  } else if (operator === "eq") {
    isPassing = storedValue !== null && storedValue !== undefined && String(storedValue) === operand;
  } else if (operator === "neq") {
    isPassing = storedValue !== null && storedValue !== undefined && String(storedValue) !== operand;
  } else if (operator === "gte" || operator === "lt") {
    let storedText = String(storedValue);
    let operandText = operand;
    if (storedText.includes("T")) {
      storedText = new Date(storedText).toISOString();
      operandText = new Date(operand).toISOString();
    }
    if (operator === "gte") {
      isPassing = storedText >= operandText;
    } else {
      isPassing = storedText < operandText;
    }
  } else if (operator === "like") {
    if (typeof storedValue !== "string" || !operand.startsWith("*") || operand.slice(1).includes("*")) {
      throw new Error(`the fake only knows like.*<tail>, not ${filterText}`);
    }
    isPassing = storedValue.endsWith(operand.slice(1));
  } else if (operator === "in") {
    isPassing = operand.replace(/^\(|\)$/g, "").split(",").includes(String(storedValue));
  } else {
    throw new Error(`the fake does not know the filter ${filterText}`);
  }
  if (isNegated) {
    return !isPassing;
  }
  return isPassing;
}

// The rows of a list that pass every filter in the search parameters.
function filteredRows(rows, searchParameters) {
  const reservedKeys = new Set(["select", "order", "limit", "offset"]);
  return rows.filter((row) => {
    for (const [column, filterText] of searchParameters) {
      if (reservedKeys.has(column)) {
        continue;
      }
      if (!passesFilter(row[column], filterText)) {
        return false;
      }
    }
    return true;
  });
}

// A copy of a row with only the selected columns (all of them for no list).
function selectedColumns(row, searchParameters) {
  const selectText = searchParameters.get("select");
  if (selectText === null || selectText === "*") {
    return { ...row };
  }
  const picked = {};
  for (const column of selectText.split(",")) {
    picked[column] = row[column];
  }
  return picked;
}

// A page of rows by the limit and offset parameters.
function pageOf(rows, searchParameters) {
  let offset = 0;
  if (searchParameters.has("offset")) {
    offset = Number(searchParameters.get("offset"));
  }
  let limit = rows.length;
  if (searchParameters.has("limit")) {
    limit = Number(searchParameters.get("limit"));
  }
  return rows.slice(offset, offset + limit);
}

// A fixture table's rows as the API reads them: weapons get their two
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

// A JSON reply as fetch gives it.
function jsonReply(status, value) {
  return new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
}

// The 404 PostgREST gives for a missing table or function.
function missingReply(code) {
  return jsonReply(404, { code, message: "Could not find the table or function in the schema cache" });
}

// Answers a remote procedure call.
function answerProcedure(name, procedureArguments) {
  if (name === "destinycorridors_hit") {
    let bucket = database.rateLimits.get(procedureArguments.p_bucket);
    if (bucket === undefined) {
      bucket = { bucket: procedureArguments.p_bucket, hits: 0 };
      database.rateLimits.set(procedureArguments.p_bucket, bucket);
    }
    bucket.hits += 1;
    return jsonReply(200, bucket.hits <= procedureArguments.p_max);
  }
  if (name === "destinycorridors_prune") {
    return jsonReply(200, null);
  }
  if (name === "destinycorridors_save_replay") {
    database.replays.push({
      id: procedureArguments.p_id,
      game: procedureArguments.p_game,
      seed: procedureArguments.p_seed,
      context: procedureArguments.p_context,
      packed: procedureArguments.p_packed,
    });
    return jsonReply(200, procedureArguments.p_id);
  }
  if (name.startsWith("destinycorridors_destinillion_")) {
    if (!database.has007) {
      return missingReply("PGRST202");
    }
    if (name === "destinycorridors_destinillion_read") {
      // Only the counts asked for, and every template asked for is noted.
      const reply = {};
      for (const templateId of procedureArguments.p_prompts) {
        database.readTemplates.push(templateId);
        if (database.counts[templateId] !== undefined) {
          reply[templateId] = database.counts[templateId];
        }
      }
      return jsonReply(200, reply);
    }
    if (name === "destinycorridors_destinillion_record") {
      return jsonReply(200, "ok");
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
          templates: procedureArguments.p_context.q.map((prompt) => {
            return prompt.t;
          }),
        };
        database.days.push(stored);
      }
      return jsonReply(200, [{ seed: stored.seed, context: stored.context }]);
    }
  }
  return missingReply("PGRST202");
}

// Answers a request to the games table.
function answerGames(method, searchParameters, body) {
  if (method === "POST") {
    const row = {
      id: randomUUID(),
      started_at: new Date(clock.now).toISOString(),
      finished_at: null,
      log: null,
      score: null,
      turns: null,
      duration_ms: null,
      undos: null,
      verified: false,
      submitted: false,
      ...body,
    };
    database.games.push(row);
    return jsonReply(201, [selectedColumns(row, searchParameters)]);
  }
  const rows = filteredRows(database.games, searchParameters);
  if (method === "HEAD") {
    // A count alone (Prefer: count=exact), as restCounted asks.
    return new Response(null, { status: 200, headers: { "Content-Range": `*/${rows.length}` } });
  }
  if (method === "GET") {
    return jsonReply(
      200,
      pageOf(rows, searchParameters).map((row) => {
        return selectedColumns(row, searchParameters);
      }),
    );
  }
  if (method === "PATCH") {
    for (const row of rows) {
      Object.assign(row, body);
    }
    return jsonReply(
      200,
      rows.map((row) => {
        return selectedColumns(row, searchParameters);
      }),
    );
  }
  if (method === "DELETE") {
    database.games = database.games.filter((row) => {
      return !rows.includes(row);
    });
    return new Response(null, { status: 204 });
  }
  return jsonReply(405, {});
}

// The fake PostgREST, in place of fetch. Every request is noted.
globalThis.fetch = async (url, options) => {
  // Let other requests run in between, as a real round trip would.
  await new Promise((resolve) => {
    setImmediate(resolve);
  });
  clock.now += clock.latency;
  const address = new URL(url);
  const name = address.pathname.replace(/^\/rest\/v1\//, "");
  let method = "GET";
  if (options && options.method) {
    method = options.method;
  }
  database.requests.push(`${method} ${name}${address.search}`);
  let body = null;
  if (options && typeof options.body === "string" && options.body !== "") {
    body = JSON.parse(options.body);
  }
  if (name.startsWith("rpc/")) {
    return answerProcedure(name.slice(4), body);
  }
  const searchParameters = address.searchParams;
  if (name === "destinycorridors_games") {
    return answerGames(method, searchParameters, body);
  }
  if (name === "destinycorridors_rate_limits") {
    return jsonReply(200, pageOf(filteredRows([...database.rateLimits.values()], searchParameters), searchParameters));
  }
  if (name === "destinycorridors_destinillion_days") {
    if (!database.has007) {
      return missingReply("PGRST205");
    }
    return jsonReply(200, filteredRows(database.days, searchParameters));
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
process.env.SUPABASE_SERVICE_KEY = "test-service-key-for-destinillion-security";

const { packLog } = await import("../main-site/js/engine/record.js");
const { idIndex, kindEntries } = await import("../main-site/js/games/destinillion-names.js");
const rules = await import("../main-site/js/games/destinillion.js");
const library = await import("../main-site/api/_lib/destinillion.js");
const startEndpoint = (await import("../main-site/api/game/start.js")).default;
const { RULES_VERSION: pageRulesVersion } = await import("../main-site/js/games/destinillion.js");

// The start endpoint as an up-to-date page calls it (js/engine/client.js
// startGame): the body carries the page's rules version, unless the check
// sets its own `rules`.
async function startHandler(request, response) {
  if (!Object.hasOwn(request.body, "rules")) {
    request.body = { ...request.body, rules: pageRulesVersion };
  }
  await startEndpoint(request, response);
}
const turnHandler = (await import("../main-site/api/destinillion/turn.js")).default;
const finishHandler = (await import("../main-site/api/game/finish.js")).default;
const contextHandler = (await import("../main-site/api/game/context.js")).default;
const statsHandler = (await import("../main-site/api/destinillion/stats.js")).default;
const { replayLog, seedFor } = await import("../main-site/api/_lib/verify.js");
const { hashString, parseSeed, randomSource } = await import("../main-site/js/engine/seed.js");
const destinillion = rules.default;

// Calls an endpoint handler like Vercel would. Returns { status, body }.
async function callEndpoint(handler, { method = "POST", body = {}, query = {}, address = "203.0.113.1" } = {}) {
  const request = { method, body, query, headers: { "x-forwarded-for": address }, socket: {} };
  let status = 200;
  let payload = null;
  const response = {
    headersSent: false,
    setHeader() {
      return response;
    },
    status(code) {
      status = code;
      return response;
    },
    json(value) {
      payload = value;
      response.headersSent = true;
      return response;
    },
  };
  await handler(request, response);
  return { status, body: payload };
}

let keyNumber = 0;
// A fresh client key.
function newKey() {
  keyNumber += 1;
  return `apitestkey${String(keyNumber).padStart(6, "0")}abcdef`;
}

let addressNumber = 0;
// A fresh address, so the per-address limits of one check never touch another.
function newAddress() {
  addressNumber += 1;
  return `198.51.100.${addressNumber}`;
}

// Starts each check with an empty database, nothing kept by the library and
// the clock at `time` (ISO text).
function freshStart(time, has007) {
  database.has007 = has007;
  database.games = [];
  database.rateLimits = new Map();
  database.days = [];
  database.replays = [];
  database.requests = [];
  database.counts = {};
  database.readTemplates = [];
  clock.now = Date.parse(time);
  clock.latency = 0;
  library.forgetEverythingForTests();
}

// The stored games row with this id.
function storedGame(gameId) {
  return database.games.find((row) => {
    return row.id === gameId;
  });
}

// A Daily run in progress: its ticket, its log so far and how it is played.
// Times in the log are milliseconds after the row's started_at, in step with
// the fake clock.
function newRun(startReply, key, address) {
  return {
    gameId: startReply.body.game_id,
    key,
    address,
    startedAt: Date.parse(startReply.body.started_at),
    log: [],
  };
}

// The run's log time now.
function logTime(run) {
  return clock.now - run.startedAt;
}

// Sends the run's log to the turn endpoint. Returns { status, body }.
async function sendTurn(run) {
  let packed = "";
  if (run.log.length > 0) {
    packed = await packLog(run.log);
  }
  return callEndpoint(turnHandler, { body: { game_id: run.gameId, client_key: run.key, log: packed }, address: run.address });
}

// The canonical name of an answer id for a prompt's kind.
function nameOfAnswer(prompt, answerId) {
  return idIndex(kindEntries(prompt.k, liveData)).get(answerId);
}

// Plays one prompt of a run: opens it (with { next } first after prompt 1),
// sends `answer` 2 s later and locks 1 s after that. Returns the lock reply,
// or the open reply when the open was refused.
async function playPrompt(run, promptIndex, answer) {
  if (promptIndex > 0) {
    run.log.push([logTime(run), "a", { next: true }]);
  }
  const opened = await sendTurn(run);
  if (opened.status !== 200) {
    return opened;
  }
  clock.now += 2000;
  run.log.push([logTime(run), "a", { a: answer }]);
  clock.now += 1000;
  run.log.push([logTime(run), "a", { lock: true }]);
  return sendTurn(run);
}

// Finishes a run. Returns { status, body }.
async function finishRun(run) {
  return callEndpoint(finishHandler, {
    body: { game_id: run.gameId, client_key: run.key, log: await packLog(run.log) },
    address: run.address,
  });
}

// Starts a Daily from an address with a key. Returns { status, body }.
function startDaily(key, address) {
  return callEndpoint(startHandler, { body: { client_key: key, game: "destinillion" }, address });
}

// The template ids of a context, in order.
function templateIds(context) {
  return context.q.map((prompt) => {
    return prompt.t;
  });
}

// ---------------------------------------------------------------------------
// Helpers for these checks
// ---------------------------------------------------------------------------

// Gives every answer of a context made-up counts, different for each answer
// so a reply shows which one was counted: the entry at position i gets
// 10 + i, each of its alias ids 1, and every template 500 players.
function fillCounts(context) {
  for (const prompt of context.q) {
    const templateCounts = { "*": 500 };
    prompt.a.forEach((entry, entryIndex) => {
      templateCounts[entry[0]] = 10 + entryIndex;
      for (const aliasId of entry.slice(3)) {
        templateCounts[aliasId] = 1;
      }
    });
    database.counts[prompt.t] = templateCounts;
  }
}

// The made-up count fillCounts gave an answer entry, aliases included.
function filledCountOf(prompt, entryIndex) {
  return 10 + entryIndex + prompt.a[entryIndex].slice(3).length;
}

// Asks the stats endpoint. Returns { status, body }; afterwards
// database.readTemplates holds the templates whose counts this call read.
function askStats(gameId, key, answers) {
  database.readTemplates = [];
  const body = { game_id: gameId, client_key: key };
  if (answers !== undefined) {
    body.answers = answers;
  }
  return callEndpoint(statsHandler, { body, address: newAddress() });
}

// Answer ids a forger would send: each prompt's first (most common) answer.
function forgedAnswers(context) {
  return context.q.map((prompt) => {
    return prompt.a[0][0];
  });
}

// Plays every prompt of a run through the turn endpoint, answering prompt 0
// with `firstAnswer` and leaving the rest empty. Returns the last reply.
async function playRunAnswering(run, firstAnswer) {
  const promptTotal = storedGame(run.gameId).context.q.length;
  let reply = null;
  for (let promptIndex = 0; promptIndex < promptTotal; promptIndex += 1) {
    let answer = "";
    if (promptIndex === 0) {
      answer = firstAnswer;
    }
    reply = await playPrompt(run, promptIndex, answer);
    assert.equal(reply.status, 200, JSON.stringify(reply.body));
    clock.now += 2000;
  }
  return reply;
}

// Plays a whole game in the browser only (Unlimited has no turn endpoint):
// the log is built with the fake clock, answering prompt 0 with
// `firstAnswer`.
function playLocally(run, firstAnswer) {
  const promptTotal = storedGame(run.gameId).context.q.length;
  for (let promptIndex = 0; promptIndex < promptTotal; promptIndex += 1) {
    if (promptIndex > 0) {
      run.log.push([logTime(run), "a", { next: true }]);
    }
    clock.now += 2000;
    let answer = "";
    if (promptIndex === 0) {
      answer = firstAnswer;
    }
    run.log.push([logTime(run), "a", { a: answer }]);
    clock.now += 1000;
    run.log.push([logTime(run), "a", { lock: true }]);
    clock.now += 2000;
  }
}

// The day's daily set built in the browser's way (mulberry32 from a hash of
// the seed's text), from public data, with no recent sets and no questions.
function builtFromSeedAlone(seed, day) {
  return rules.buildContext(liveData, seed, destinillion.id, { mode: "d", day, recentSets: [], questions: [] });
}

// The daily set built with the server's random stream for the daily seed.
function builtWithStream(buildSeed, dailySeed, day) {
  return rules.buildContext(liveData, buildSeed, destinillion.id, {
    mode: "d",
    day,
    recentSets: [],
    questions: [],
    randomSourceFor: library.dailyRandomSources(destinillion, dailySeed),
  });
}

// The first `count` numbers of a random source.
function firstNumbers(randomNumberSource, count) {
  const numbers = [];
  for (let index = 0; index < count; index += 1) {
    numbers.push(randomNumberSource());
  }
  return numbers;
}

// ---------------------------------------------------------------------------
// The checks
// ---------------------------------------------------------------------------

await check("stats: a finished Daily run gets the counts of the answers its stored log gave, never the request's", async () => {
  freshStart("2026-12-21T12:00:00.000Z", true);
  const key = newKey();
  const address = newAddress();
  const started = await startDaily(key, address);
  assert.equal(started.status, 200, JSON.stringify(started.body));
  const context = storedGame(started.body.game_id).context;
  fillCounts(context);
  const run = newRun(started, key, address);
  // Prompt 1 is answered with its third answer; the rest are left empty.
  const firstPrompt = context.q[0];
  const answeredIndex = Math.min(2, firstPrompt.a.length - 1);
  await playRunAnswering(run, nameOfAnswer(firstPrompt, firstPrompt.a[answeredIndex][0]));

  // Before the finish: nothing, whatever is asked for.
  const early = await askStats(run.gameId, key, forgedAnswers(context));
  assert.equal(early.status, 409);
  assert.equal(early.body.error, "unfinished");
  assert.deepEqual(database.readTemplates, []);

  const finished = await finishRun(run);
  assert.equal(finished.status, 200, JSON.stringify(finished.body));
  assert.equal(finished.body.ranked, true);

  // The request's answers (each prompt's most common one) are ignored; the
  // counts follow the stored log, so asking with or without them is the same.
  const expected = context.q.map((prompt, promptIndex) => {
    let count = 0;
    if (promptIndex === 0) {
      count = filledCountOf(prompt, answeredIndex);
    }
    return { template: prompt.t, players: 500, count };
  });
  for (const answers of [forgedAnswers(context), undefined, ["zzzz", "", "", "", "", "", ""]]) {
    const reply = await askStats(run.gameId, key, answers);
    assert.equal(reply.status, 200, JSON.stringify(reply.body));
    assert.deepEqual(reply.body.prompts, expected);
    // The day's other runs: none yet.
    assert.deepEqual(reply.body.run, { players: 0, behind: 0 });
    // Only the run's own seven templates were read.
    assert.deepEqual(database.readTemplates, templateIds(context));
  }

  // Another browser cannot read it.
  const stranger = await askStats(run.gameId, newKey(), undefined);
  assert.equal(stranger.status, 404);
});

await check("stats: nothing for Unlimited, a pasted past-day seed or another rules version", async () => {
  freshStart("2026-12-21T12:00:00.000Z", true);

  // Unlimited, played and finished in full.
  const unlimitedKey = newKey();
  const unlimitedAddress = newAddress();
  const unlimitedStart = await callEndpoint(startHandler, {
    body: { client_key: unlimitedKey, game: "destinillion-unlimited" },
    address: unlimitedAddress,
  });
  assert.equal(unlimitedStart.status, 200, JSON.stringify(unlimitedStart.body));
  assert.equal(unlimitedStart.body.ranked, false);
  const unlimitedContext = storedGame(unlimitedStart.body.game_id).context;
  fillCounts(unlimitedContext);
  const unlimitedRun = newRun(unlimitedStart, unlimitedKey, unlimitedAddress);
  playLocally(unlimitedRun, nameOfAnswer(unlimitedContext.q[0], unlimitedContext.q[0].a[0][0]));
  const unlimitedFinish = await finishRun(unlimitedRun);
  assert.equal(unlimitedFinish.status, 200, JSON.stringify(unlimitedFinish.body));
  for (const answers of [forgedAnswers(unlimitedContext), undefined]) {
    const reply = await askStats(unlimitedRun.gameId, unlimitedKey, answers);
    assert.equal(reply.status, 200);
    assert.deepEqual(reply.body, { prompts: [] });
    assert.deepEqual(database.readTemplates, []);
  }

  // A past day's set started from its pasted seed: a full daily context
  // with a day, but stored as a custom seed, so not a ranked run.
  const playedKey = newKey();
  const playedAddress = newAddress();
  const yesterdayStart = await startDaily(playedKey, playedAddress);
  assert.equal(yesterdayStart.status, 200);
  clock.now = Date.parse("2026-12-22T12:00:00.000Z");
  const pastKey = newKey();
  const pastAddress = newAddress();
  const pastStart = await callEndpoint(startHandler, {
    body: { client_key: pastKey, game: "destinillion", seed: yesterdayStart.body.seed },
    address: pastAddress,
  });
  assert.equal(pastStart.status, 200, JSON.stringify(pastStart.body));
  assert.equal(pastStart.body.ranked, false);
  const pastContext = storedGame(pastStart.body.game_id).context;
  assert.equal(rules.contextDay(pastContext), "2026-12-20");
  fillCounts(pastContext);
  const pastRun = newRun(pastStart, pastKey, pastAddress);
  await playRunAnswering(pastRun, nameOfAnswer(pastContext.q[0], pastContext.q[0].a[0][0]));
  const pastFinish = await finishRun(pastRun);
  assert.equal(pastFinish.status, 200, JSON.stringify(pastFinish.body));
  assert.equal(pastFinish.body.ranked, false);
  const pastReply = await askStats(pastRun.gameId, pastKey, forgedAnswers(pastContext));
  assert.deepEqual(pastReply.body, { prompts: [] });
  assert.deepEqual(database.readTemplates, []);

  // A finished ranked run from another rules version (its log may no longer
  // replay the same way).
  const rankedKey = newKey();
  const rankedAddress = newAddress();
  const rankedStart = await startDaily(rankedKey, rankedAddress);
  const rankedContext = storedGame(rankedStart.body.game_id).context;
  fillCounts(rankedContext);
  const rankedRun = newRun(rankedStart, rankedKey, rankedAddress);
  await playRunAnswering(rankedRun, nameOfAnswer(rankedContext.q[0], rankedContext.q[0].a[0][0]));
  assert.equal((await finishRun(rankedRun)).status, 200);
  assert.equal((await askStats(rankedRun.gameId, rankedKey, undefined)).body.prompts.length, 7);
  assert.deepEqual(database.readTemplates, templateIds(rankedContext));
  storedGame(rankedRun.gameId).rules_version = destinillion.rulesVersion + 1;
  assert.deepEqual((await askStats(rankedRun.gameId, rankedKey, undefined)).body, { prompts: [] });
  assert.deepEqual(database.readTemplates, []);
});

await check("daily set: every random choice comes from the server's HMAC stream, not a 32 bit seed", async () => {
  for (const has007 of [false, true]) {
    freshStart("2026-12-21T12:00:00.000Z", has007);
    const started = await startDaily(newKey(), newAddress());
    assert.equal(started.status, 200, JSON.stringify(started.body));
    const day = started.body.day;
    const dailySeed = parseSeed(started.body.seed);
    const stored = storedGame(started.body.game_id).context;
    const setSeed = library.dailySetSeed(destinillion, dailySeed);
    // Neither 32 bit seed rebuilds it the browser's way: the public daily
    // seed, nor the secret set seed (one of 2^32, so it could be searched for).
    assert.notDeepEqual(templateIds(builtFromSeedAlone(dailySeed, day)), templateIds(stored));
    assert.notDeepEqual(templateIds(builtFromSeedAlone(setSeed, day)), templateIds(stored));
    // The stream rebuilds it (the positive control)...
    assert.deepEqual(templateIds(builtWithStream(setSeed, dailySeed, day)), templateIds(stored));
    // ...and with the stream the seed passed in plays no part, so no
    // search over seeds (or generator states) can find the set.
    for (const otherText of ["DN-BCDF-GHJK", "DN-ZZZZ-ZZZZ", started.body.seed]) {
      assert.deepEqual(templateIds(builtWithStream(parseSeed(otherText), dailySeed, day)), templateIds(stored));
    }
  }

  // The stream is HMAC-SHA256 under a key derived from the service key, in
  // order, eight big-endian numbers a block.
  const dailySeed = library.dailyFallbackSeed(destinillion, "2026-12-20");
  const derivedKey = createHmac("sha256", process.env.SUPABASE_SERVICE_KEY)
    .update("destinycorridors destinillion daily seed v1")
    .digest();
  const expectedNumbers = [];
  for (let blockNumber = 0; blockNumber < 2; blockNumber += 1) {
    const block = createHmac("sha256", derivedKey).update(`set stream|destinillion|${dailySeed.text}|3|${blockNumber}`).digest();
    for (let offset = 0; offset < 32; offset += 4) {
      expectedNumbers.push(block.readUInt32BE(offset));
    }
  }
  const sources = library.dailyRandomSources(destinillion, dailySeed);
  assert.deepEqual(firstNumbers(sources(3), 16), expectedNumbers);
  // Same day and try, same numbers; another try or day, other numbers.
  assert.deepEqual(firstNumbers(sources(3), 16), firstNumbers(library.dailyRandomSources(destinillion, dailySeed)(3), 16));
  assert.notDeepEqual(firstNumbers(sources(4), 16), expectedNumbers);
  const nextSeed = library.dailyFallbackSeed(destinillion, "2026-12-21");
  assert.notDeepEqual(firstNumbers(library.dailyRandomSources(destinillion, nextSeed)(3), 16), expectedNumbers);
  // It is not mulberry32 from any hash of the public names.
  for (const text of [dailySeed.text, `${dailySeed.text}|destinillion|1|3`]) {
    assert.notDeepEqual(firstNumbers(randomSource(hashString(text)), 16), expectedNumbers);
  }

  // Another service key gives other streams, and so other sets: without the
  // key the order cannot be worked out, even knowing the day's seed text.
  const serviceKey = process.env.SUPABASE_SERVICE_KEY;
  const days = ["2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24"];
  const ownSeeds = days.map((day) => {
    return library.dailyFallbackSeed(destinillion, day);
  });
  const ownSets = days.map((day, dayIndex) => {
    return templateIds(builtWithStream(ownSeeds[dayIndex], ownSeeds[dayIndex], day)).join(",");
  });
  process.env.SUPABASE_SERVICE_KEY = "another-service-key";
  let sameCount = 0;
  try {
    days.forEach((day, dayIndex) => {
      const otherSets = templateIds(builtWithStream(ownSeeds[dayIndex], ownSeeds[dayIndex], day)).join(",");
      if (otherSets === ownSets[dayIndex]) {
        sameCount += 1;
      }
    });
  } finally {
    process.env.SUPABASE_SERVICE_KEY = serviceKey;
  }
  assert.ok(sameCount <= 1, `${sameCount} of 5 days had the same set under another key`);
});

await check("daily set: dailyRun and the past-day rebuild both give buildDaily the secret stream", async () => {
  freshStart("2026-12-21T12:00:00.000Z", false);
  const seenOptions = [];
  const spyDefinition = {
    ...destinillion,
    async buildDaily(day, options) {
      seenOptions.push(options);
      return destinillion.buildDaily(day, options);
    },
  };
  const run = await library.dailyRun(spyDefinition, "2026-12-20");
  assert.equal(seenOptions.length, 1);
  assert.equal(typeof seenOptions[0].randomSourceFor, "function");
  assert.deepEqual(firstNumbers(seenOptions[0].randomSourceFor(0), 8), firstNumbers(library.dailyRandomSources(destinillion, run.seed)(0), 8));
  // The next day, the past day is built again (no 007) the same way, so its
  // replay is the set that was played.
  clock.now = Date.parse("2026-12-22T12:00:00.000Z");
  library.forgetEverythingForTests();
  const rebuilt = await library.pastDailyContext(spyDefinition, run.seed);
  assert.equal(seenOptions.length, 2);
  assert.equal(typeof seenOptions[1].randomSourceFor, "function");
  assert.deepEqual(templateIds(rebuilt), templateIds(run.context));
});

await check("stored days replay as stored; past days, Unlimited and practice sets stay deterministic", async () => {
  // A day stored before this change (built the old way) is handed back as
  // stored, by the context endpoint and the replay save.
  freshStart("2026-12-21T12:00:00.000Z", true);
  const oldSeed = library.dailyFallbackSeed(destinillion, "2026-12-19");
  const oldContext = rules.withCounts(builtFromSeedAlone(library.dailySetSeed(destinillion, oldSeed), "2026-12-19"), null);
  database.days.push({ game: "destinillion", day: "2026-12-19", seed: oldSeed.text, context: oldContext, templates: templateIds(oldContext) });
  const contextReply = await callEndpoint(contextHandler, {
    method: "GET",
    query: { game: "destinillion", seed: oldSeed.text },
    address: newAddress(),
  });
  assert.equal(contextReply.status, 200, JSON.stringify(contextReply.body));
  assert.deepEqual(contextReply.body.context, oldContext);

  // A day played today replays the next day with exactly the stored set.
  const key = newKey();
  const address = newAddress();
  const started = await startDaily(key, address);
  const stored = storedGame(started.body.game_id).context;
  const run = newRun(started, key, address);
  await playRunAnswering(run, nameOfAnswer(stored.q[0], stored.q[0].a[0][0]));
  assert.equal((await finishRun(run)).status, 200);
  clock.now = Date.parse("2026-12-21T18:00:00.000Z");
  const nextDayReply = await callEndpoint(contextHandler, {
    method: "GET",
    query: { game: "destinillion", seed: started.body.seed },
    address: newAddress(),
  });
  assert.equal(nextDayReply.status, 200);
  assert.deepEqual(nextDayReply.body.context, stored);
  const seed = seedFor(destinillion, started.body.seed);
  const replayed = replayLog(destinillion, seed, nextDayReply.body.context, run.log);
  assert.ok(replayed.result !== null);

  // Unlimited and practice sets are the browser's own build of the public
  // seed: the same every time, and what localContext would make offline.
  for (const definition of [rules.destinillionUnlimited, destinillion]) {
    for (const text of ["DNU-BCDF-GHJK", "DN-BCDF-GHJK"]) {
      const practiceSeed = parseSeed(text);
      if (practiceSeed.code !== definition.code) {
        continue;
      }
      const first = await definition.serverContext(practiceSeed);
      const second = await definition.serverContext(practiceSeed);
      assert.deepEqual(first, second);
      const browserBuilt = rules.buildContext(liveData, practiceSeed, definition.id, { mode: "u", questions: [] });
      assert.deepEqual(templateIds(first), templateIds(browserBuilt));
    }
  }
});

await check("leftovers: no todayTemplateIds, no critique notes in the server files", async () => {
  assert.equal(Object.hasOwn(library, "todayTemplateIds"), false);
  assert.equal(Object.hasOwn(rules, "todayTemplateIds"), false);
  const files = [
    "api/destinillion/stats.js",
    "api/_lib/destinillion.js",
    "api/_lib/daily.js",
    "js/games/destinillion.js",
    "api/game/start.js",
    "api/replay/save.js",
    "api/leaderboard/index.js",
    "api/leaderboard/submit.js",
  ];
  for (const file of files) {
    const text = fs.readFileSync(path.join(siteFolder, file), "utf8");
    assert.doesNotMatch(text, /todayTemplateIds/, file);
    assert.doesNotMatch(text, /critique/i, file);
  }
});

Date.now = realDateNow;
let endingText = ", 0 failed";
if (process.exitCode) {
  endingText = ", some failed";
}
console.log(`\n${passed} checks passed${endingText}.`);
