// Checks the endpoints that keep Destinillion's Daily fair, run for real
// (api/game/start.js, api/destinillion/turn.js, api/game/finish.js,
// api/game/context.js, api/replay/save.js and api/_lib/destinillion.js)
// against an in-memory stand-in for Supabase's PostgREST, with a clock the
// tests move by hand. Each check is one rule:
//   - the daily seed sent at start cannot rebuild the day's set;
//   - nothing new is handed out or locked once the day is over;
//   - one ranked run a day per address, not per client key;
//   - a replay is locked by its seed, not by the context the browser sends;
//   - a start that crosses the 17:00 UTC reset plays the new day's set;
//   - a browser cannot keep a second ticket of the day for later;
//   - two turn calls at once cannot both lock the same turn;
//   - a prompt whose time ran out while the tab was hidden scores 0, and the
//     run goes on and is scored (a late answer is still refused);
//   - a reload carries the run on with the server's time, never more;
//   - only Unlimited takes longer than 25 seconds a prompt, and only the 60
//     or 250 seconds it chose at its start;
//   - the hand-out carries the ids that fit (accepts) and nothing about
//     rarity; the first fitting answer is final, the bonus takes one try;
//   - the 25 seconds hold on both clocks (lock at 29 s fine, 31 s late; a
//     send 27.6 s in by the log is refused at the lock);
//   - the flight between prompts is free time;
//   - the score is the distance; a rules version 1 row is refused;
//   - stats "run": how many of the day's other runs flew less far;
//   - migration 009 makes Valus Ta'aurc a strike boss.
// Run: node scripts/test-destinillion-api.mjs

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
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
  questions: [],
  requests: [],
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
  } else if ((operator === "gte" || operator === "lt") && typeof storedValue === "number") {
    if (operator === "gte") {
      isPassing = storedValue >= Number(operand);
    } else {
      isPassing = storedValue < Number(operand);
    }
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
      return jsonReply(200, {});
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
    return jsonReply(200, filteredRows(database.questions, searchParameters));
  }
  const tableName = name.replace("destinycorridors_", "");
  if (Array.isArray(liveData[tableName])) {
    return jsonReply(200, pageOf(infoBaseRows(tableName), searchParameters));
  }
  return missingReply("PGRST205");
};

process.env.SUPABASE_URL = "https://database.invalid";
process.env.SUPABASE_SERVICE_KEY = "test-service-key-for-destinillion-api";

const { newSeed, parseSeed } = await import("../main-site/js/engine/seed.js");
const { packLog, unpackLog } = await import("../main-site/js/engine/record.js");
const { readCheckpoint } = await import("../main-site/api/_lib/turn-checkpoint.js");
const { dayOf, shiftDay } = await import("../main-site/api/_lib/daily.js");
const { answerId: answerIdOf, idIndex, kindEntries } = await import("../main-site/js/games/destinillion-names.js");
const { TEMPLATES, templateAnswers } = await import("../main-site/js/games/destinillion-prompts.js");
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
const replaySaveHandler = (await import("../main-site/api/replay/save.js")).default;
const statsHandler = (await import("../main-site/api/destinillion/stats.js")).default;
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
  database.questions = [];
  database.requests = [];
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

// Plays every prompt of a run with no answer, 2 s between prompts. Returns
// the last reply.
async function playWholeRun(run) {
  const promptTotal = storedGame(run.gameId).context.q.length;
  let reply = null;
  for (let promptIndex = 0; promptIndex < promptTotal; promptIndex += 1) {
    reply = await playPrompt(run, promptIndex, "");
    assert.equal(reply.status, 200, JSON.stringify(reply.body));
    clock.now += 2000;
  }
  return reply;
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
// The checks
// ---------------------------------------------------------------------------

await check("the daily seed sent at start cannot rebuild the day's set (without and with 007)", async () => {
  for (const has007 of [false, true]) {
    freshStart("2026-12-21T12:00:00.000Z", has007);
    const started = await startDaily(newKey(), newAddress());
    assert.equal(started.status, 200, JSON.stringify(started.body));
    assert.equal(started.body.ranked, true);
    // The browser gets the redacted context only.
    assert.deepEqual(Object.keys(started.body.context).sort(), ["d", "m", "n", "v"]);
    const day = started.body.day;
    const stored = storedGame(started.body.game_id).context;
    // What a browser could build from the seed and public data alone.
    const fromPublicSeed = rules.buildContext(liveData, parseSeed(started.body.seed), destinillion.id, {
      mode: "d",
      day,
      recentSets: Array.from({ length: 21 }, () => {
        return [];
      }),
      questions: [],
    });
    assert.notDeepEqual(templateIds(fromPublicSeed), templateIds(stored), "the public seed rebuilt the set");
    // The server builds it from the secret set seed and the day's secret
    // random stream (the positive control).
    const fromSetSeed = rules.buildContext(liveData, library.dailySetSeed(destinillion, parseSeed(started.body.seed)), destinillion.id, {
      mode: "d",
      day,
      recentSets: [],
      questions: [],
      randomSourceFor: library.dailyRandomSources(destinillion, parseSeed(started.body.seed)),
    });
    assert.deepEqual(templateIds(fromSetSeed), templateIds(stored));
    // The set seed is not the public seed, and differs per day.
    const seedText = started.body.seed;
    assert.notEqual(library.dailySetSeed(destinillion, parseSeed(seedText)).text, seedText);
    const tomorrowSeed = library.dailyFallbackSeed(destinillion, shiftDay(day, 1));
    assert.notEqual(library.dailySetSeed(destinillion, tomorrowSeed).text, library.dailySetSeed(destinillion, parseSeed(seedText)).text);
    // Today's seed is still refused by the context endpoint.
    const contextReply = await callEndpoint(contextHandler, {
      method: "GET",
      query: { game: "destinillion", seed: seedText },
      address: newAddress(),
    });
    assert.equal(contextReply.status, 403);
    assert.equal(contextReply.body.error, "daily_locked");
  }
});

await check("after the reset a run of that day hands out and locks nothing new; finished runs still count", async () => {
  freshStart("2026-12-21T16:59:30.000Z", false);
  const address = newAddress();
  const key = newKey();
  const started = await startDaily(key, address);
  assert.equal(started.body.day, "2026-12-20");
  const run = newRun(started, key, address);
  const first = await playPrompt(run, 0, "");
  assert.equal(first.status, 200);
  // The reset comes while the reveal is showing.
  clock.now = Date.parse("2026-12-21T17:00:05.000Z");
  run.log.push([logTime(run), "a", { next: true }]);
  const second = await sendTurn(run);
  assert.equal(second.status, 409);
  assert.equal(second.body.error, "day_over");
  // The day's whole set is public now...
  const contextReply = await callEndpoint(contextHandler, {
    method: "GET",
    query: { game: "destinillion", seed: started.body.seed },
    address: newAddress(),
  });
  assert.equal(contextReply.status, 200);
  // ...so a lock sent after the reset for a prompt handed out before it is refused too.
  freshStart("2026-12-21T16:59:50.000Z", false);
  const lateKey = newKey();
  const lateStart = await startDaily(lateKey, address);
  const lateRun = newRun(lateStart, lateKey, address);
  assert.equal((await sendTurn(lateRun)).status, 200);
  clock.now = Date.parse("2026-12-21T17:00:02.000Z");
  lateRun.log.push([logTime(lateRun), "a", { a: "" }]);
  lateRun.log.push([logTime(lateRun) + 1, "a", { lock: true }]);
  const lateLock = await sendTurn(lateRun);
  assert.equal(lateLock.status, 409);
  assert.equal(lateLock.body.error, "day_over");
  // Asking again for a prompt that was handed out before the reset is answered.
  lateRun.log = [];
  assert.equal((await sendTurn(lateRun)).status, 200);
  // A run whose every lock came before the reset may finish after it, ranked.
  freshStart("2026-12-21T16:59:15.000Z", false);
  const wholeKey = newKey();
  const wholeStart = await startDaily(wholeKey, newAddress());
  const wholeRun = newRun(wholeStart, wholeKey, newAddress());
  await playWholeRun(wholeRun);
  assert.ok(clock.now < Date.parse("2026-12-21T17:00:00.000Z"));
  clock.now = Date.parse("2026-12-21T17:00:01.000Z");
  const finished = await finishRun(wholeRun);
  assert.equal(finished.status, 200, JSON.stringify(finished.body));
  assert.equal(finished.body.ranked, true);
  // finish.js holds the line too: a lock stored after the day ended is refused.
  freshStart("2026-12-21T16:58:00.000Z", false);
  const forgedKey = newKey();
  const forgedStart = await startDaily(forgedKey, newAddress());
  const forgedRun = newRun(forgedStart, forgedKey, newAddress());
  await playWholeRun(forgedRun);
  const row = storedGame(forgedRun.gameId);
  const checkpoint = readCheckpoint(row.log);
  const lastIndex = checkpoint.closedOffsets.length - 1;
  checkpoint.closedOffsets[lastIndex] = Date.parse("2026-12-21T17:00:00.500Z") - forgedRun.startedAt;
  row.log = JSON.stringify({ k: 1, p: checkpoint.packedPrefix, o: checkpoint.openedOffsets, c: checkpoint.closedOffsets });
  const forgedFinish = await finishRun(forgedRun);
  assert.equal(forgedFinish.status, 409);
  assert.equal(forgedFinish.body.error, "day_over");
});

await check("one ranked run a day per address: a fresh client key gets played_today", async () => {
  freshStart("2026-12-21T12:00:00.000Z", false);
  const address = newAddress();
  // Two tickets from one address before either is shown a prompt: both are given.
  const firstKey = newKey();
  const secondKey = newKey();
  const firstStart = await startDaily(firstKey, address);
  const secondStart = await startDaily(secondKey, address);
  assert.equal(firstStart.status, 200);
  assert.equal(secondStart.status, 200);
  // The first to be handed a prompt takes the address's run.
  const firstRun = newRun(firstStart, firstKey, address);
  assert.equal((await sendTurn(firstRun)).status, 200);
  const secondRun = newRun(secondStart, secondKey, address);
  const refusedTurn = await sendTurn(secondRun);
  assert.equal(refusedTurn.status, 409);
  assert.equal(refusedTurn.body.error, "played_today");
  assert.match(refusedTurn.body.message, /on this network/);
  assert.match(refusedTurn.body.message, /Try Unlimited/);
  // A start from that address with a third key is refused at once.
  const thirdStart = await startDaily(newKey(), address);
  assert.equal(thirdStart.status, 409);
  assert.equal(thirdStart.body.error, "played_today");
  assert.ok(typeof thirdStart.body.next_reset === "string");
  // The same browser reloading before its first prompt is never locked out.
  const reloadAddress = newAddress();
  const reloadKey = newKey();
  assert.equal((await startDaily(reloadKey, reloadAddress)).status, 200);
  const reloaded = await startDaily(reloadKey, reloadAddress);
  assert.equal(reloaded.status, 200);
  assert.equal((await sendTurn(newRun(reloaded, reloadKey, reloadAddress))).status, 200);
  // Another address still gets its own run, and the next day is a new day.
  const otherStart = await startDaily(newKey(), newAddress());
  assert.equal(otherStart.status, 200);
  clock.now = Date.parse("2026-12-22T12:00:00.000Z");
  const nextDayKey = newKey();
  const nextDay = await startDaily(nextDayKey, address);
  assert.equal(nextDay.status, 200, JSON.stringify(nextDay.body));
  assert.equal((await sendTurn(newRun(nextDay, nextDayKey, address))).status, 200);
});

await check("a replay is locked by its seed: today's run relabelled as Unlimited is refused", async () => {
  freshStart("2026-12-21T12:00:00.000Z", false);
  const key = newKey();
  const address = newAddress();
  const started = await startDaily(key, address);
  const run = newRun(started, key, address);
  await playWholeRun(run);
  const finished = await finishRun(run);
  assert.equal(finished.status, 200, JSON.stringify(finished.body));
  const packed = await packLog(run.log);
  for (const sentContext of [started.body.context, { v: 1, m: "u", n: 7 }, {}]) {
    const saved = await callEndpoint(replaySaveHandler, {
      body: { game: "destinillion", seed: started.body.seed, context: sentContext, packed },
      address,
    });
    assert.equal(saved.status, 403, JSON.stringify(sentContext));
    assert.equal(saved.body.error, "daily_locked");
  }
  assert.equal(database.replays.length, 0);
  // After the reset the same run may be shared, and it is kept with the
  // day's set as the server has it, not the context the browser sent.
  clock.now = Date.parse("2026-12-21T17:30:00.000Z");
  const savedLater = await callEndpoint(replaySaveHandler, {
    body: { game: "destinillion", seed: started.body.seed, context: { v: 1, m: "u", n: 7 }, packed },
    address,
  });
  assert.equal(savedLater.status, 200, JSON.stringify(savedLater.body));
  assert.equal(database.replays.length, 1);
  assert.deepEqual(templateIds(database.replays[0].context), templateIds(storedGame(run.gameId).context));
  // A practice seed (not a daily seed) keeps the context it was sent.
  const practiceSeed = "DN-BCDF-GHJK";
  const practiceStart = await callEndpoint(startHandler, {
    body: { client_key: key, game: "destinillion", seed: practiceSeed },
    address,
  });
  assert.equal(practiceStart.status, 200, JSON.stringify(practiceStart.body));
  assert.equal(practiceStart.body.ranked, false);
});

await check("a start that crosses the 17:00 UTC reset plays the new day's set", async () => {
  for (const has007 of [false, true]) {
    freshStart("2026-12-21T16:59:59.700Z", has007);
    clock.latency = 120;
    const key = newKey();
    const address = newAddress();
    const started = await startDaily(key, address);
    assert.equal(started.status, 200, JSON.stringify(started.body));
    const row = storedGame(started.body.game_id);
    const rowDay = dayOf(Date.parse(row.started_at));
    assert.equal(rowDay, "2026-12-21");
    assert.equal(started.body.day, rowDay);
    assert.equal(row.context.d, rowDay);
    assert.equal(started.body.context.d, rowDay);
    assert.equal(row.seed, started.body.seed);
    assert.equal(started.body.seed, library.dailyFallbackSeed(destinillion, rowDay).text);
    // That browser played the new day's set, so a later start that day is refused.
    clock.latency = 0;
    assert.equal((await sendTurn(newRun(started, key, address))).status, 200);
    clock.now = Date.parse("2026-12-21T17:05:00.000Z");
    const again = await startDaily(key, address);
    assert.equal(again.status, 409);
    assert.equal(again.body.error, "played_today");
  }
  // A crossing start from a browser that already played the new day is
  // refused, and leaves no row behind.
  freshStart("2026-12-21T16:59:59.700Z", false);
  const key = newKey();
  database.games.push({
    id: randomUUID(),
    game: "destinillion",
    client_key: key,
    custom_seed: false,
    started_at: "2026-12-21T17:00:00.000Z",
    finished_at: null,
    log: '{"k":1,"p":"","o":[0],"c":[]}',
    context: {},
  });
  clock.latency = 120;
  const refused = await startDaily(key, newAddress());
  assert.equal(refused.status, 409);
  assert.equal(refused.body.error, "played_today");
  assert.equal(database.games.length, 1);
});

await check("one browser cannot keep a second ticket of the day for after a scouting run", async () => {
  freshStart("2026-12-21T12:00:00.000Z", false);
  const key = newKey();
  // Two tickets taken from two addresses (so only the per-browser rule is
  // tested), neither shown a prompt yet.
  const firstAddress = newAddress();
  const secondAddress = newAddress();
  const ticketA = await startDaily(key, firstAddress);
  clock.now += 1000;
  const ticketB = await startDaily(key, secondAddress);
  assert.equal(ticketA.status, 200);
  assert.equal(ticketB.status, 200);
  // B is played to the end as a scout.
  const runB = newRun(ticketB, key, secondAddress);
  await playWholeRun(runB);
  assert.equal((await finishRun(runB)).status, 200);
  // A, untouched until now, is never handed a prompt.
  const runA = newRun(ticketA, key, firstAddress);
  const refused = await sendTurn(runA);
  assert.equal(refused.status, 409);
  assert.equal(refused.body.error, "played_today");
  // If both were shown a prompt anyway (two calls at once), finish takes
  // neither as the day's ranked run.
  freshStart("2026-12-21T12:00:00.000Z", false);
  const racingKey = newKey();
  const racingStart = await startDaily(racingKey, newAddress());
  const racingRun = newRun(racingStart, racingKey, newAddress());
  await playWholeRun(racingRun);
  database.games.push({
    id: randomUUID(),
    game: "destinillion",
    client_key: racingKey,
    custom_seed: false,
    started_at: new Date(clock.now - 5000).toISOString(),
    finished_at: null,
    log: '{"k":1,"p":"","o":[10],"c":[]}',
    context: {},
  });
  const racingFinish = await finishRun(racingRun);
  assert.equal(racingFinish.status, 409);
  assert.equal(racingFinish.body.error, "played_today");
});

await check("two turn calls at once cannot both lock the same turn; a twin call gets the same reply", async () => {
  freshStart("2026-12-21T12:00:00.000Z", false);
  const key = newKey();
  const address = newAddress();
  const started = await startDaily(key, address);
  const run = newRun(started, key, address);
  assert.equal((await sendTurn(run)).status, 200);
  const prompt = storedGame(run.gameId).context.q[0];
  const commonName = nameOfAnswer(prompt, prompt.a[0][0]);
  const otherName = nameOfAnswer(prompt, prompt.a[prompt.a.length - 1][0]);
  assert.notEqual(commonName, otherName);
  clock.now += 3000;
  // Two different answers for prompt 1, locked at once.
  const lockLog = (name) => {
    return [
      [logTime(run) - 1000, "a", { a: name }],
      [logTime(run), "a", { lock: true }],
    ];
  };
  const firstLog = await packLog(lockLog(commonName));
  const secondLog = await packLog(lockLog(otherName));
  const replies = await Promise.all([
    callEndpoint(turnHandler, { body: { game_id: run.gameId, client_key: key, log: firstLog }, address }),
    callEndpoint(turnHandler, { body: { game_id: run.gameId, client_key: key, log: secondLog }, address }),
  ]);
  const statuses = replies
    .map((reply) => {
      return reply.status;
    })
    .sort();
  assert.deepEqual(statuses, [200, 409]);
  const refused = replies.find((reply) => {
    return reply.status === 409;
  });
  assert.equal(refused.body.error, "bad_turn");
  assert.equal(readCheckpoint(storedGame(run.gameId).log).closedOffsets.length, 1);
  // The same lock sent twice at once (a repeated request): both get the reveal.
  freshStart("2026-12-21T12:00:00.000Z", false);
  const twinKey = newKey();
  const twinStart = await startDaily(twinKey, address);
  const twinRun = newRun(twinStart, twinKey, address);
  const opens = await Promise.all([sendTurn(twinRun), sendTurn(twinRun)]);
  assert.deepEqual(
    opens.map((reply) => {
      return reply.status;
    }),
    [200, 200],
  );
  assert.equal(readCheckpoint(storedGame(twinRun.gameId).log).openedOffsets.length, 1);
  clock.now += 2000;
  twinRun.log.push([logTime(twinRun), "a", { a: "" }]);
  clock.now += 1000;
  twinRun.log.push([logTime(twinRun), "a", { lock: true }]);
  const locks = await Promise.all([sendTurn(twinRun), sendTurn(twinRun)]);
  assert.deepEqual(
    locks.map((reply) => {
      return reply.status;
    }),
    [200, 200],
  );
  assert.deepEqual(locks[0].body, locks[1].body);
  assert.equal(readCheckpoint(storedGame(twinRun.gameId).log).closedOffsets.length, 1);
});

await check("a prompt whose time ran out while away scores 0; the run goes on and is scored", async () => {
  freshStart("2026-12-21T12:00:00.000Z", false);
  const key = newKey();
  const address = newAddress();
  const started = await startDaily(key, address);
  const run = newRun(started, key, address);
  const opened = await sendTurn(run);
  assert.equal(opened.status, 200);
  assert.equal(opened.body.seconds, 25);
  assert.equal(opened.body.milliseconds, 25000);
  assert.equal(opened.body.isLate, false);
  const prompt = storedGame(run.gameId).context.q[0];
  const rightName = nameOfAnswer(prompt, prompt.a[prompt.a.length - 1][0]);
  // An answer sent in time, then the tab is hidden for 40 seconds.
  clock.now += 3000;
  run.log.push([logTime(run), "a", { a: rightName }]);
  clock.now += 40000;
  // Coming back, the browser asks what happened: time ran out.
  const asked = await sendTurn(run);
  assert.equal(asked.status, 200);
  assert.equal(asked.body.phase, "open");
  assert.equal(asked.body.seconds, 0);
  assert.equal(asked.body.milliseconds, 0);
  assert.equal(asked.body.isLate, true);
  // Nothing new while the late prompt is open: no next prompt early.
  const early = { ...run, log: [...run.log, [logTime(run), "a", { next: true }]] };
  assert.equal((await sendTurn(early)).status, 400);
  // The late answer is still refused...
  run.log.push([logTime(run), "a", { lock: true }]);
  const lateAnswer = await sendTurn(run);
  assert.equal(lateAnswer.status, 409);
  assert.equal(lateAnswer.body.error, "too_slow");
  // ...and the same lock with no answer is taken: 0 points, "Time ran out".
  run.log = [[logTime(run), "a", { lock: true }]];
  const timedOut = await sendTurn(run);
  assert.equal(timedOut.status, 200, JSON.stringify(timedOut.body));
  assert.equal(timedOut.body.phase, "reveal");
  assert.equal(timedOut.body.isLate, true);
  assert.equal(timedOut.body.reveal.base, 0);
  assert.equal(timedOut.body.reveal.answer, null);
  // Asked again (a reload), the reveal still says time ran out.
  const again = await sendTurn(run);
  assert.equal(again.body.isLate, true);
  // A lock carrying an answer is never taken late, even when sent again.
  const sneaky = { ...run, log: [[logTime(run) - 2, "a", { a: rightName }], [logTime(run) - 1, "a", { lock: true }]] };
  assert.equal((await sendTurn(sneaky)).status, 409);
  // The rest of the run is played in time, with a right answer on prompt 2.
  clock.now += 2000;
  const promptTotal = storedGame(run.gameId).context.q.length;
  const secondPrompt = storedGame(run.gameId).context.q[1];
  const secondName = nameOfAnswer(secondPrompt, secondPrompt.a[0][0]);
  const second = await playPrompt(run, 1, secondName);
  assert.equal(second.status, 200);
  assert.equal(second.body.isLate, false);
  assert.ok(second.body.reveal.base > 0);
  for (let promptIndex = 2; promptIndex < promptTotal; promptIndex += 1) {
    clock.now += 2000;
    assert.equal((await playPrompt(run, promptIndex, "")).status, 200);
  }
  const finished = await finishRun(run);
  assert.equal(finished.status, 200, JSON.stringify(finished.body));
  assert.equal(finished.body.ranked, true);
  assert.equal(finished.body.breakdown.turns[0].base, 0);
  assert.equal(finished.body.breakdown.turns[1].base, second.body.reveal.base);
  assert.ok(finished.body.score > 0);
  // finish.js holds the line too: a late lock with an answer in it is refused.
  freshStart("2026-12-21T12:00:00.000Z", false);
  const forgedKey = newKey();
  const forgedStart = await startDaily(forgedKey, newAddress());
  const forgedRun = newRun(forgedStart, forgedKey, newAddress());
  const forgedPrompt = storedGame(forgedRun.gameId).context.q[0];
  assert.equal((await playPrompt(forgedRun, 0, nameOfAnswer(forgedPrompt, forgedPrompt.a[0][0]))).status, 200);
  for (let promptIndex = 1; promptIndex < promptTotal; promptIndex += 1) {
    clock.now += 2000;
    assert.equal((await playPrompt(forgedRun, promptIndex, "")).status, 200);
  }
  const row = storedGame(forgedRun.gameId);
  const checkpoint = readCheckpoint(row.log);
  checkpoint.openedOffsets[0] = Math.max(0, checkpoint.closedOffsets[0] - 40000);
  checkpoint.closedOffsets[0] = checkpoint.openedOffsets[0] + 40000;
  row.log = JSON.stringify({ k: 1, p: checkpoint.packedPrefix, o: checkpoint.openedOffsets, c: checkpoint.closedOffsets });
  const forgedFinish = await finishRun(forgedRun);
  assert.equal(forgedFinish.status, 409);
  assert.equal(forgedFinish.body.error, "too_slow");
});

await check("a reload carries the run on with the server's time left, never more", async () => {
  freshStart("2026-12-21T12:00:00.000Z", false);
  const key = newKey();
  const address = newAddress();
  const started = await startDaily(key, address);
  const run = newRun(started, key, address);
  assert.equal((await sendTurn(run)).status, 200);
  // The page reloads 8 s in and sends the kept log again.
  clock.now += 8000;
  const resumed = await sendTurn(run);
  assert.equal(resumed.status, 200);
  assert.equal(resumed.body.milliseconds, 17000);
  assert.equal(resumed.body.seconds, 17);
  assert.equal(resumed.body.isLate, false);
  // A new ticket is refused (one ranked run a day): carrying on is the way.
  const restarted = await startDaily(key, address);
  assert.equal(restarted.status, 409);
  assert.equal(restarted.body.error, "played_today");
  // A shorter (made up) log than the server's checkpoint is refused.
  clock.now += 2000;
  run.log.push([logTime(run), "a", { lock: true }]);
  assert.equal((await sendTurn(run)).status, 200);
  const behind = { ...run, log: [] };
  assert.equal((await sendTurn(behind)).status, 409);
  // The rest of the run, then the page closes before the finish arrives and
  // is opened again two minutes later: the finish still counts.
  const promptTotal = storedGame(run.gameId).context.q.length;
  for (let promptIndex = 1; promptIndex < promptTotal; promptIndex += 1) {
    clock.now += 2000;
    assert.equal((await playPrompt(run, promptIndex, "")).status, 200);
  }
  clock.now += 120000;
  const lastAgain = await sendTurn(run);
  assert.equal(lastAgain.status, 200);
  assert.equal(lastAgain.body.isOver, true);
  const finished = await finishRun(run);
  assert.equal(finished.status, 200, JSON.stringify(finished.body));
  assert.equal(finished.body.ranked, true);
});

await check("only Unlimited takes more than 25 seconds a prompt, and only the time it chose", async () => {
  freshStart("2026-12-21T12:00:00.000Z", false);
  // Unlimited with 60 seconds chosen (never ranked): 51 seconds on a prompt
  // is fine.
  const key = newKey();
  const address = newAddress();
  const started = await callEndpoint(startHandler, { body: { client_key: key, game: "destinillion-unlimited", seconds: 60 }, address });
  assert.equal(started.status, 200, JSON.stringify(started.body));
  assert.equal(started.body.ranked, false);
  assert.equal(started.body.seconds, 60);
  assert.deepEqual(Object.keys(started.body.context).sort(), ["m", "n", "v"], "the choice and the set's seed stay on the server");
  // An online Unlimited set the server picked comes one prompt at a time
  // from the turn endpoint, held to the chosen 60 s: a lock 51 s after the
  // hand-out is taken.
  const context = storedGame(started.body.game_id).context;
  assert.equal(context.t, 60);
  const promptTotal = context.q.length;
  const run = newRun(started, key, address);
  for (let promptIndex = 0; promptIndex < promptTotal; promptIndex += 1) {
    if (promptIndex > 0) {
      clock.now += 1000;
      run.log.push([logTime(run), "a", { next: true }]);
    }
    const opened = await sendTurn(run);
    assert.equal(opened.status, 200, JSON.stringify(opened.body));
    assert.equal(opened.body.phase, "open");
    assert.equal(opened.body.seconds, 60);
    assert.equal(opened.body.milliseconds, 60000);
    assert.equal(opened.body.isLate, false);
    assert.deepEqual(opened.body.accepts, rules.acceptsOf(context, promptIndex));
    clock.now += 50000;
    run.log.push([logTime(run), "a", { a: nameOfAnswer(context.q[promptIndex], context.q[promptIndex].a[0][0]) }]);
    clock.now += 1000;
    run.log.push([logTime(run), "a", { lock: true }]);
    const locked = await sendTurn(run);
    assert.equal(locked.status, 200, JSON.stringify(locked.body));
    assert.equal(locked.body.isLate, false);
  }
  clock.now += 500;
  const finished = await finishRun(run);
  assert.equal(finished.status, 200, JSON.stringify(finished.body));
  assert.equal(finished.body.ranked, false);
  // Scored, but too slow to count toward the answer percentages.
  assert.equal(finished.body.counting, "late");
  assert.ok(finished.body.score > 0);

  // The Skip button: a lock a moment after the hand-out with no answer, or
  // after a wrong one, is taken, scores 0 and never spoils the run.
  const skipKey = newKey();
  const skipAddress = newAddress();
  const skipStart = await callEndpoint(startHandler, { body: { client_key: skipKey, game: "destinillion-unlimited", seconds: 250 }, address: skipAddress });
  const skipRun = newRun(skipStart, skipKey, skipAddress);
  const skipTotal = storedGame(skipStart.body.game_id).context.q.length;
  for (let promptIndex = 0; promptIndex < skipTotal; promptIndex += 1) {
    if (promptIndex > 0) {
      clock.now += 1000;
      skipRun.log.push([logTime(skipRun), "a", { next: true }]);
    }
    await sendTurn(skipRun);
    clock.now += 700;
    if (promptIndex === 1) {
      skipRun.log.push([logTime(skipRun), "a", { a: "Nothing That Fits" }]);
    }
    skipRun.log.push([logTime(skipRun), "a", { lock: true }]);
    const skipped = await sendTurn(skipRun);
    assert.equal(skipped.status, 200, JSON.stringify(skipped.body));
    assert.equal(skipped.body.isLate, false);
    assert.equal(skipped.body.reveal.isRight, false);
  }
  clock.now += 500;
  const skipFinished = await finishRun(skipRun);
  assert.equal(skipFinished.status, 200, JSON.stringify(skipFinished.body));
  assert.equal(skipFinished.body.score, 0);

  // 60 s chosen: a lock with an answer 66 s after the hand-out is late (60 +
  // 5 slack), and taken only alone, scoring 0.
  const lateKey = newKey();
  const lateAddress = newAddress();
  const lateStart = await callEndpoint(startHandler, { body: { client_key: lateKey, game: "destinillion-unlimited", seconds: 60 }, address: lateAddress });
  const lateRun = newRun(lateStart, lateKey, lateAddress);
  const lateContext = storedGame(lateRun.gameId).context;
  assert.equal((await sendTurn(lateRun)).status, 200);
  clock.now += 10000;
  lateRun.log.push([logTime(lateRun), "a", { a: nameOfAnswer(lateContext.q[0], lateContext.q[0].a[0][0]) }]);
  clock.now += 56000;
  lateRun.log.push([logTime(lateRun), "a", { lock: true }]);
  const lateLock = await sendTurn(lateRun);
  assert.equal(lateLock.status, 409, JSON.stringify(lateLock.body));
  assert.equal(lateLock.body.error, "too_slow");
  lateRun.log = [[logTime(lateRun), "a", { lock: true }]];
  const loneLock = await sendTurn(lateRun);
  assert.equal(loneLock.status, 200, JSON.stringify(loneLock.body));
  assert.equal(loneLock.body.isLate, true);
  assert.equal(loneLock.body.reveal.distance, 0);

  // Nothing chosen: 25 s, as for everyone else; a lock with an answer 31 s
  // in is late.
  const defaultKey = newKey();
  const defaultAddress = newAddress();
  const defaultStart = await callEndpoint(startHandler, { body: { client_key: defaultKey, game: "destinillion-unlimited" }, address: defaultAddress });
  assert.equal(defaultStart.body.seconds, 25);
  const defaultRun = newRun(defaultStart, defaultKey, defaultAddress);
  const defaultContext = storedGame(defaultRun.gameId).context;
  assert.equal(defaultContext.t, 25);
  const defaultOpened = await sendTurn(defaultRun);
  assert.equal(defaultOpened.body.seconds, 25);
  clock.now += 5000;
  defaultRun.log.push([logTime(defaultRun), "a", { a: nameOfAnswer(defaultContext.q[0], defaultContext.q[0].a[0][0]) }]);
  clock.now += 26000;
  defaultRun.log.push([logTime(defaultRun), "a", { lock: true }]);
  assert.equal((await sendTurn(defaultRun)).body.error, "too_slow");

  // No limit chosen: half an hour on every prompt is fine.
  {
    const freeKey = newKey();
    const freeAddress = newAddress();
    const freeStart = await callEndpoint(startHandler, { body: { client_key: freeKey, game: "destinillion-unlimited", seconds: 0 }, address: freeAddress });
    assert.equal(freeStart.body.seconds, 0);
    const freeRun = newRun(freeStart, freeKey, freeAddress);
    const freeContext = storedGame(freeRun.gameId).context;
    assert.equal(freeContext.t, 0);
    let freeReply = null;
    for (let promptIndex = 0; promptIndex < freeContext.q.length; promptIndex += 1) {
      const opened = await sendTurn(freeRun);
      assert.equal(opened.body.seconds, null);
      assert.equal(opened.body.milliseconds, null);
      clock.now += 1800000;
      freeRun.log.push([logTime(freeRun), "a", { a: nameOfAnswer(freeContext.q[promptIndex], freeContext.q[promptIndex].a[0][0]) }]);
      clock.now += 1000;
      freeRun.log.push([logTime(freeRun), "a", { lock: true }]);
      freeReply = await sendTurn(freeRun);
      assert.equal(freeReply.status, 200, JSON.stringify(freeReply.body));
      assert.equal(freeReply.body.isLate, false);
      if (!freeReply.body.isOver) {
        clock.now += 1000;
        freeRun.log.push([logTime(freeRun), "a", { next: true }]);
      }
    }
    assert.ok(freeReply.body.isOver);
    const freeFinish = await callEndpoint(finishHandler, { body: { game_id: freeRun.gameId, client_key: freeKey, log: freeRun.log }, address: freeAddress });
    assert.equal(freeFinish.status, 200, JSON.stringify(freeFinish.body));
  }

  // 250 s, offered once, is still taken from an old page: 200 s is fine.
  const longKey = newKey();
  const longAddress = newAddress();
  const longStart = await callEndpoint(startHandler, { body: { client_key: longKey, game: "destinillion-unlimited", seconds: 250 }, address: longAddress });
  assert.equal(longStart.body.seconds, 250);
  const longRun = newRun(longStart, longKey, longAddress);
  const longContext = storedGame(longRun.gameId).context;
  assert.equal((await sendTurn(longRun)).body.milliseconds, 250000);
  clock.now += 200000;
  longRun.log.push([logTime(longRun), "a", { a: nameOfAnswer(longContext.q[0], longContext.q[0].a[0][0]) }]);
  clock.now += 1000;
  longRun.log.push([logTime(longRun), "a", { lock: true }]);
  const longLock = await sendTurn(longRun);
  assert.equal(longLock.status, 200, JSON.stringify(longLock.body));
  assert.equal(longLock.body.isLate, false);
  assert.ok(longLock.body.reveal.distance > 0);

  // Any time not offered is refused at the start.
  for (const seconds of [20, 61, false, "lots", -25]) {
    const refused = await callEndpoint(startHandler, { body: { client_key: newKey(), game: "destinillion-unlimited", seconds }, address: newAddress() });
    assert.equal(refused.status, 400, `seconds ${seconds}`);
    assert.equal(refused.body.error, "bad_seconds");
  }
  // The Daily ignores a time choice: 25 s for everyone.
  const dailyChoice = await callEndpoint(startHandler, { body: { client_key: newKey(), game: "destinillion", seconds: 250 }, address: newAddress() });
  assert.equal(dailyChoice.status, 200, JSON.stringify(dailyChoice.body));
  assert.equal(dailyChoice.body.seconds, undefined);
  assert.equal(storedGame(dailyChoice.body.game_id).context.t, undefined);

  // A pasted Daily seed (not ranked) still has 25 seconds on the server's clock.
  const pastedKey = newKey();
  const pastedStart = await callEndpoint(startHandler, { body: { client_key: pastedKey, game: "destinillion", seed: newSeed("DN").text }, address: newAddress() });
  assert.equal(pastedStart.status, 200, JSON.stringify(pastedStart.body));
  const pastedRun = newRun(pastedStart, pastedKey, newAddress());
  assert.equal((await sendTurn(pastedRun)).status, 200);
  const pastedPrompt = storedGame(pastedRun.gameId).context.q[0];
  clock.now += 50000;
  pastedRun.log.push([logTime(pastedRun) - 30000, "a", { a: nameOfAnswer(pastedPrompt, pastedPrompt.a[0][0]) }]);
  pastedRun.log.push([logTime(pastedRun), "a", { lock: true }]);
  const pastedLate = await sendTurn(pastedRun);
  assert.equal(pastedLate.status, 409);
  assert.equal(pastedLate.body.error, "too_slow");
});

// An approved community question the Daily set takes as its bonus prompt.
const BONUS_QUESTION = {
  id: "00000000-0000-4000-8000-00000000b0b0",
  status: "approved",
  category: "character",
  prompt: "Who was the Hunter Vanguard?",
  choices: ["Zavala", "Cayde-6", "Ikora Rey", "Saint-14"],
  answer: 1,
  explanation: null,
  image_path: null,
  image_credit: null,
  created_at: "2026-12-01T00:00:00.000Z",
};

// A name of a prompt's kind that does not fit it.
function wrongNameFor(context, promptIndex) {
  const accepted = new Set(rules.acceptsOf(context, promptIndex));
  const entry = kindEntries(context.q[promptIndex].k, liveData).find((candidate) => {
    return !accepted.has(answerIdOf(candidate.name));
  });
  return entry.name;
}

// The run's log with every entry after the checkpoint's (the last accepted
// call) taken off, then `entries` added: how the browser rewinds a refused
// call.
async function rewoundLog(run, entries) {
  const checkpoint = readCheckpoint(storedGame(run.gameId).log);
  let keptLength = 0;
  if (checkpoint.packedPrefix !== "") {
    keptLength = (await unpackLog(checkpoint.packedPrefix)).length;
  }
  return [...run.log.slice(0, keptLength), ...entries];
}

await check("the hand-out carries the ids that fit and nothing about rarity; the first fit is final; the bonus takes one try", async () => {
  freshStart("2026-12-21T12:00:00.000Z", false);
  database.questions = [BONUS_QUESTION];
  const key = newKey();
  const address = newAddress();
  const started = await startDaily(key, address);
  assert.equal(started.status, 200, JSON.stringify(started.body));
  assert.equal(started.body.context.n, 8, "the set has its bonus");
  const run = newRun(started, key, address);
  const context = storedGame(run.gameId).context;
  const distances = [];

  // Every hand-out (and every re-ask) of a rarity prompt: the prompt, the
  // time and accepts, and no share, count, tier or player number.
  async function openPrompt(promptIndex) {
    if (promptIndex > 0) {
      clock.now += 3000;
      run.log.push([logTime(run), "a", { next: true }]);
    }
    const opened = await sendTurn(run);
    assert.equal(opened.status, 200, JSON.stringify(opened.body));
    const asked = await sendTurn(run);
    for (const reply of [opened, asked]) {
      assert.equal(reply.body.phase, "open");
      assert.deepEqual(reply.body.prompt, rules.promptView(context, promptIndex));
      const text = JSON.stringify(reply.body);
      for (const word of ["shareBasisPoints", "count", "tier", "players", '"a":', '"n":']) {
        assert.equal(text.includes(word), false, `${word} in ${text.slice(0, 200)}`);
      }
      if (promptIndex < 7) {
        assert.deepEqual(Object.keys(reply.body).sort(), ["accepts", "isLate", "milliseconds", "phase", "prompt", "seconds"]);
        assert.deepEqual(reply.body.accepts, rules.acceptsOf(context, promptIndex));
        assert.ok(reply.body.accepts.length >= 8);
      } else {
        assert.equal(reply.body.prompt.isBonus, true);
        assert.equal(reply.body.accepts, undefined, "no accepts for the bonus");
      }
    }
    return opened;
  }

  // Prompt 1: three wrong names, then one that fits, then the lock.
  await openPrompt(0);
  for (let tryIndex = 0; tryIndex < 3; tryIndex += 1) {
    clock.now += 500;
    run.log.push([logTime(run), "a", { a: wrongNameFor(context, tryIndex) }]);
  }
  const fitting = nameOfAnswer(context.q[0], context.q[0].a[context.q[0].a.length - 1][0]);
  clock.now += 500;
  run.log.push([logTime(run), "a", { a: fitting }]);
  clock.now += 300;
  run.log.push([logTime(run), "a", { lock: true }]);
  const firstLock = await sendTurn(run);
  assert.equal(firstLock.status, 200, JSON.stringify(firstLock.body));
  assert.equal(firstLock.body.reveal.isRight, true);
  assert.equal(firstLock.body.reveal.answer, fitting);
  assert.equal(firstLock.body.reveal.tries, 4);
  assert.equal(firstLock.body.reveal.isTimedOut, false);
  assert.equal(firstLock.body.reveal.distance, rules.rarityOf(context.q[0].a[context.q[0].a.length - 1][1], context.q[0].n).base);
  distances.push(firstLock.body.reveal.distance);

  // Prompt 2: a send after a fitting one is refused; without it, it scores.
  await openPrompt(1);
  const secondFit = nameOfAnswer(context.q[1], context.q[1].a[0][0]);
  clock.now += 1000;
  run.log.push([logTime(run), "a", { a: secondFit }]);
  clock.now += 500;
  run.log.push([logTime(run), "a", { a: wrongNameFor(context, 1) }]);
  clock.now += 500;
  run.log.push([logTime(run), "a", { lock: true }]);
  const afterFit = await sendTurn(run);
  assert.equal(afterFit.status, 400);
  assert.equal(afterFit.body.error, "bad_action");
  run.log = await rewoundLog(run, [[logTime(run) - 1500, "a", { a: secondFit }], [logTime(run), "a", { lock: true }]]);
  const secondLock = await sendTurn(run);
  assert.equal(secondLock.status, 200, JSON.stringify(secondLock.body));
  assert.equal(secondLock.body.reveal.isRight, true);
  distances.push(secondLock.body.reveal.distance);

  // Prompt 3: a 21st send is refused; 20 wrong ones then the lock score 0.
  await openPrompt(2);
  const wrongThird = wrongNameFor(context, 2);
  const wrongSends = [];
  for (let sendIndex = 0; sendIndex < 21; sendIndex += 1) {
    clock.now += 400;
    wrongSends.push([logTime(run), "a", { a: wrongThird }]);
  }
  clock.now += 300;
  run.log = await rewoundLog(run, [...wrongSends, [logTime(run), "a", { lock: true }]]);
  const tooMany = await sendTurn(run);
  assert.equal(tooMany.status, 400);
  assert.equal(tooMany.body.error, "bad_action");
  run.log = await rewoundLog(run, [...wrongSends.slice(1), [logTime(run), "a", { lock: true }]]);
  const thirdLock = await sendTurn(run);
  assert.equal(thirdLock.status, 200, JSON.stringify(thirdLock.body));
  assert.equal(thirdLock.body.reveal.isTimedOut, true);
  assert.equal(thirdLock.body.reveal.distance, 0);
  assert.equal(thirdLock.body.reveal.tries, 20);
  distances.push(0);

  // Prompts 4 to 7: nothing sent.
  for (let promptIndex = 3; promptIndex < 7; promptIndex += 1) {
    await openPrompt(promptIndex);
    clock.now += 2000;
    run.log.push([logTime(run), "a", { lock: true }]);
    const locked = await sendTurn(run);
    assert.equal(locked.status, 200);
    assert.equal(locked.body.reveal.isTimedOut, true);
    distances.push(0);
  }

  // The bonus: a second send is refused; one right send flies +300.
  await openPrompt(7);
  clock.now += 1000;
  run.log.push([logTime(run), "a", { a: "Zavala" }]);
  clock.now += 500;
  run.log.push([logTime(run), "a", { a: "Cayde-6" }]);
  clock.now += 300;
  run.log.push([logTime(run), "a", { lock: true }]);
  const twoTries = await sendTurn(run);
  assert.equal(twoTries.status, 400);
  assert.equal(twoTries.body.error, "bad_action");
  run.log = await rewoundLog(run, [[logTime(run) - 300, "a", { a: "Cayde-6" }], [logTime(run), "a", { lock: true }]]);
  const bonusLock = await sendTurn(run);
  assert.equal(bonusLock.status, 200, JSON.stringify(bonusLock.body));
  assert.equal(bonusLock.body.isOver, true);
  assert.equal(bonusLock.body.reveal.isBonus, true);
  assert.equal(bonusLock.body.reveal.isRight, true);
  assert.equal(bonusLock.body.reveal.distance, rules.BONUS_BASE);
  assert.equal(rules.BONUS_BASE, 300);
  distances.push(rules.BONUS_BASE);

  // The finish: the score is the distance flown, exactly.
  clock.now += 500;
  const finished = await finishRun(run);
  assert.equal(finished.status, 200, JSON.stringify(finished.body));
  const total = distances.reduce((sum, distance) => {
    return sum + distance;
  }, 0);
  assert.equal(finished.body.score, total);
  assert.equal(finished.body.breakdown.length, 1000);
  for (const turn of finished.body.breakdown.turns) {
    assert.equal(turn.progress, 1000);
    assert.equal(turn.points, turn.base);
  }
  assert.equal(storedGame(run.gameId).score, total);
});

await check("25 seconds on both clocks, and the flight between prompts is free time", async () => {
  freshStart("2026-12-21T12:00:00.000Z", false);
  const key = newKey();
  const address = newAddress();
  const started = await startDaily(key, address);
  const run = newRun(started, key, address);
  const context = storedGame(run.gameId).context;
  // Prompt 1: an answer at 10 s, locked 29 s after the hand-out (inside 25 s
  // and the 5 s slack): taken, not late.
  assert.equal((await sendTurn(run)).status, 200);
  clock.now += 10000;
  run.log.push([logTime(run), "a", { a: nameOfAnswer(context.q[0], context.q[0].a[0][0]) }]);
  clock.now += 19000;
  run.log.push([logTime(run), "a", { lock: true }]);
  const inTime = await sendTurn(run);
  assert.equal(inTime.status, 200, JSON.stringify(inTime.body));
  assert.equal(inTime.body.isLate, false);
  assert.equal(inTime.body.reveal.isRight, true);

  // The flight and the arrival take a minute: the next prompt's 25 s start
  // only when { next } reaches the server.
  clock.now += 60000;
  run.log.push([logTime(run), "a", { next: true }]);
  const nextAt = logTime(run);
  const second = await sendTurn(run);
  assert.equal(second.body.milliseconds, 25000);
  assert.equal(readCheckpoint(storedGame(run.gameId).log).openedOffsets[1], nextAt);
  // Prompt 2: a lock with an answer 31 s after the hand-out is late; alone
  // it is taken and scores 0.
  clock.now += 5000;
  run.log.push([logTime(run), "a", { a: nameOfAnswer(context.q[1], context.q[1].a[0][0]) }]);
  clock.now += 26000;
  run.log.push([logTime(run), "a", { lock: true }]);
  const late = await sendTurn(run);
  assert.equal(late.status, 409);
  assert.equal(late.body.error, "too_slow");
  run.log = await rewoundLog(run, [[logTime(run), "a", { lock: true }]]);
  const lone = await sendTurn(run);
  assert.equal(lone.status, 200, JSON.stringify(lone.body));
  assert.equal(lone.body.isLate, true);
  assert.equal(lone.body.reveal.distance, 0);

  // Prompt 3: a send 27.6 s after { next } by the log's clock is refused at
  // the lock, even though the lock reaches the server in time (the finish
  // would refuse it); the lone lock is then taken in time.
  clock.now += 3000;
  run.log.push([logTime(run), "a", { next: true }]);
  assert.equal((await sendTurn(run)).status, 200);
  clock.now += 27600;
  run.log.push([logTime(run), "a", { a: nameOfAnswer(context.q[2], context.q[2].a[0][0]) }]);
  clock.now += 300;
  run.log.push([logTime(run), "a", { lock: true }]);
  const logLate = await sendTurn(run);
  assert.equal(logLate.status, 409, JSON.stringify(logLate.body));
  assert.equal(logLate.body.error, "too_slow");
  run.log = await rewoundLog(run, [[logTime(run), "a", { lock: true }]]);
  const logLone = await sendTurn(run);
  assert.equal(logLone.status, 200, JSON.stringify(logLone.body));
  assert.equal(logLone.body.isLate, false);

  // Prompt 4: a send 27.4 s in (inside the 2.5 s slack) scores.
  clock.now += 3000;
  run.log.push([logTime(run), "a", { next: true }]);
  assert.equal((await sendTurn(run)).status, 200);
  clock.now += 27400;
  run.log.push([logTime(run), "a", { a: nameOfAnswer(context.q[3], context.q[3].a[0][0]) }]);
  clock.now += 100;
  run.log.push([logTime(run), "a", { lock: true }]);
  const slackLock = await sendTurn(run);
  assert.equal(slackLock.status, 200, JSON.stringify(slackLock.body));
  assert.equal(slackLock.body.reveal.isRight, true);

  for (let promptIndex = 4; promptIndex < context.q.length; promptIndex += 1) {
    clock.now += 2000;
    assert.equal((await playPrompt(run, promptIndex, "")).status, 200);
  }
  const finished = await finishRun(run);
  assert.equal(finished.status, 200, JSON.stringify(finished.body));
  assert.equal(finished.body.score, inTime.body.reveal.distance + slackLock.body.reveal.distance);
});

await check("a row from rules version 1 is refused by the turn endpoint and the finish", async () => {
  freshStart("2026-12-21T12:00:00.000Z", false);
  const key = newKey();
  const address = newAddress();
  const started = await startDaily(key, address);
  const run = newRun(started, key, address);
  assert.equal(storedGame(run.gameId).rules_version, 2);
  assert.equal((await sendTurn(run)).status, 200);
  // The row was started before the deploy.
  storedGame(run.gameId).rules_version = 1;
  clock.now += 2000;
  run.log.push([logTime(run), "a", { lock: true }]);
  const turned = await sendTurn(run);
  assert.equal(turned.status, 409);
  assert.equal(turned.body.error, "rules_changed");
  run.log = [[1000, "a", { lock: true }]];
  const finished = await finishRun(run);
  assert.equal(finished.status, 409);
  assert.equal(finished.body.error, "rules_changed");
});

await check("a page kept from rules version 1 is told to reload at the start, before any row or daily run is claimed", async () => {
  freshStart("2026-12-21T12:00:00.000Z", false);
  const key = newKey();
  const address = newAddress();
  // A rules version 1 page sends no version (Daily, Unlimited with no time
  // choice, a pasted seed); a page of another version sends its own.
  const oldBodies = [
    { client_key: key, game: "destinillion", rules: undefined },
    { client_key: key, game: "destinillion", rules: null },
    { client_key: key, game: "destinillion", rules: "" },
    { client_key: key, game: "destinillion", rules: 1 },
    { client_key: key, game: "destinillion", rules: rules.RULES_VERSION + 1 },
    { client_key: key, game: "destinillion", rules: "two" },
    { client_key: key, game: "destinillion-unlimited", rules: undefined },
    { client_key: key, game: "destinillion-unlimited", rules: 1, seconds: 60 },
    { client_key: key, game: "destinillion", rules: undefined, seed: newSeed("DN").text },
    { client_key: key, game: "destinillion-unlimited", rules: undefined, seed: newSeed("DU").text },
  ];
  for (const body of oldBodies) {
    const refused = await callEndpoint(startHandler, { body, address });
    assert.equal(refused.status, 409, JSON.stringify(body));
    assert.equal(refused.body.error, "client_outdated");
    assert.match(refused.body.message, /Reload the page/);
  }
  assert.equal(database.games.length, 0);
  // Nothing was used up: the same browser's up-to-date page starts and is
  // handed today's first prompt.
  const started = await callEndpoint(startHandler, { body: { client_key: key, game: "destinillion", rules: rules.RULES_VERSION }, address });
  assert.equal(started.status, 200, JSON.stringify(started.body));
  assert.equal(storedGame(started.body.game_id).rules_version, rules.RULES_VERSION);
  const run = newRun(started, key, address);
  const handedOut = await sendTurn(run);
  assert.equal(handedOut.status, 200, JSON.stringify(handedOut.body));
  assert.equal(handedOut.body.phase, "open");
  // The version may come as text from a form-encoded body.
  const textVersion = await callEndpoint(startHandler, {
    body: { client_key: newKey(), game: "destinillion-unlimited", rules: String(rules.RULES_VERSION) },
    address: newAddress(),
  });
  assert.equal(textVersion.status, 200, JSON.stringify(textVersion.body));
});

await check("stats: run says how many of the day's other runs flew less far, for your own finished Daily only", async () => {
  freshStart("2026-12-21T12:00:00.000Z", false);
  const key = newKey();
  const address = newAddress();
  const started = await startDaily(key, address);
  const run = newRun(started, key, address);
  await playWholeRun(run);
  const finished = await finishRun(run);
  assert.equal(finished.status, 200, JSON.stringify(finished.body));
  const mine = storedGame(run.gameId);
  mine.score = 3000;
  // Others: three that count, and one of each kind that does not.
  const today = mine.started_at;
  const yesterday = new Date(Date.parse(today) - 24 * 60 * 60 * 1000).toISOString();
  function otherRun(score, changes) {
    database.games.push({
      id: randomUUID(),
      game: "destinillion",
      client_key: newKey(),
      custom_seed: false,
      verified: true,
      finished_at: today,
      started_at: today,
      rules_version: 2,
      score,
      context: mine.context,
      log: "z",
      ...changes,
    });
  }
  otherRun(100, {});
  otherRun(3000, {});
  otherRun(5000, {});
  otherRun(10, { custom_seed: true });
  otherRun(10, { verified: false });
  otherRun(10, { finished_at: null });
  otherRun(10, { started_at: yesterday, finished_at: yesterday });
  otherRun(10, { rules_version: 1 });
  otherRun(10, { game: "destinillion-unlimited" });
  const before = database.requests.length;
  const stats = await callEndpoint(statsHandler, { body: { game_id: run.gameId, client_key: key }, address });
  assert.equal(stats.status, 200, JSON.stringify(stats.body));
  assert.deepEqual(stats.body.run, { players: 3, behind: 1 });
  assert.deepEqual(stats.body.prompts, [], "no 007: no counts, the run still comes");
  // Only counts are asked for (HEAD), never rows of other players.
  const countRequests = database.requests.slice(before).filter((line) => {
    return line.includes("score=lt") || line.includes("id=neq");
  });
  assert.equal(countRequests.length, 2);
  for (const line of countRequests) {
    assert.ok(line.startsWith("HEAD "), line);
  }
  // Nobody else yet.
  database.games = database.games.filter((row) => {
    return row.id === run.gameId;
  });
  const alone = await callEndpoint(statsHandler, { body: { game_id: run.gameId, client_key: key }, address });
  assert.deepEqual(alone.body.run, { players: 0, behind: 0 });
  // Someone else's run, or an Unlimited one, gets no run.
  const notMine = await callEndpoint(statsHandler, { body: { game_id: run.gameId, client_key: newKey() }, address });
  assert.equal(notMine.status, 404);
  const unlimitedKey = newKey();
  const unlimitedStart = await callEndpoint(startHandler, { body: { client_key: unlimitedKey, game: "destinillion-unlimited" }, address: newAddress() });
  const unlimitedRun = newRun(unlimitedStart, unlimitedKey, newAddress());
  await playWholeRun(unlimitedRun);
  assert.equal((await finishRun(unlimitedRun)).status, 200);
  const unlimitedStats = await callEndpoint(statsHandler, { body: { game_id: unlimitedRun.gameId, client_key: unlimitedKey }, address: newAddress() });
  assert.deepEqual(unlimitedStats.body, { prompts: [] });
});

await check("migration 009: Valus Ta'aurc is the Cerberus Vae III strike boss, in both games", async () => {
  const sql = fs.readFileSync(path.join(here, "..", "migrations", "009_destinycorridors_destinillion_fixes.sql"), "utf8");
  const update = /update destinycorridors_bosses\s+set\s+games = array\['d1', 'd2'\]::text\[\],\s+activity_slug = '([a-z0-9-]+)'[\s\S]*?where slug = 'valus-taaurc'/.exec(sql);
  assert.ok(update, "009 updates valus-taaurc");
  const after008 = loadFixture("after-008.json");
  const data = { weapons: liveData.weapons, armor: liveData.armor, ...after008 };
  const strikeBosses = TEMPLATES.find((template) => {
    return template.id === "bo-strike";
  });
  const cabalEndgame = TEMPLATES.find((template) => {
    return template.id === "ac-cabal-endgame";
  });
  // Names of a template's answers for some data.
  const answerNames = (template, someData) => {
    return templateAnswers(template, someData).map((answer) => {
      return answer.name;
    });
  };
  assert.equal(answerNames(strikeBosses, data).includes("Valus Ta'aurc"), false);
  assert.equal(answerNames(cabalEndgame, data).includes("Cerberus Vae III"), false);
  const fixedData = {
    ...data,
    bosses: data.bosses.map((boss) => {
      if (boss.slug !== "valus-taaurc") {
        return boss;
      }
      return { ...boss, games: ["d1", "d2"], activity_slug: update[1] };
    }),
  };
  assert.equal(update[1], "cerberus-vae-iii");
  assert.ok(
    fixedData.activities.some((activity) => {
      return activity.slug === "cerberus-vae-iii" && activity.kind === "strike";
    }),
  );
  assert.equal(answerNames(strikeBosses, fixedData).includes("Valus Ta'aurc"), true);
  assert.equal(answerNames(cabalEndgame, fixedData).includes("Cerberus Vae III"), true);
});

Date.now = realDateNow;

if (process.exitCode === 1) {
  console.log(`\n${passed} checks passed, some failed.`);
} else {
  console.log(`\n${passed} checks passed.`);
}
