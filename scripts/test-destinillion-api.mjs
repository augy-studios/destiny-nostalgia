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
//   - only Unlimited takes longer than 20 seconds a prompt;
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
process.env.SUPABASE_SERVICE_KEY = "test-service-key-for-destinillion-api";

const { newSeed, parseSeed } = await import("../main-site/js/engine/seed.js");
const { packLog } = await import("../main-site/js/engine/record.js");
const { readCheckpoint } = await import("../main-site/api/_lib/turn-checkpoint.js");
const { dayOf, shiftDay } = await import("../main-site/api/_lib/daily.js");
const { idIndex, kindEntries } = await import("../main-site/js/games/destinillion-names.js");
const { TEMPLATES, templateAnswers } = await import("../main-site/js/games/destinillion-prompts.js");
const rules = await import("../main-site/js/games/destinillion.js");
const library = await import("../main-site/api/_lib/destinillion.js");
const startHandler = (await import("../main-site/api/game/start.js")).default;
const turnHandler = (await import("../main-site/api/destinillion/turn.js")).default;
const finishHandler = (await import("../main-site/api/game/finish.js")).default;
const contextHandler = (await import("../main-site/api/game/context.js")).default;
const replaySaveHandler = (await import("../main-site/api/replay/save.js")).default;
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
  assert.match(refusedTurn.body.message, /from this network/);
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
  assert.equal(opened.body.seconds, 20);
  assert.equal(opened.body.milliseconds, 20000);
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
  assert.equal(resumed.body.milliseconds, 12000);
  assert.equal(resumed.body.seconds, 12);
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

await check("only Unlimited takes more than 20 seconds a prompt", async () => {
  freshStart("2026-12-21T12:00:00.000Z", false);
  // Unlimited (no limit, never ranked): 50 seconds on a prompt is fine.
  const key = newKey();
  const address = newAddress();
  const started = await callEndpoint(startHandler, { body: { client_key: key, game: "destinillion-unlimited" }, address });
  assert.equal(started.status, 200, JSON.stringify(started.body));
  assert.equal(started.body.ranked, false);
  // An online Unlimited set the server picked comes one prompt at a time
  // from the turn endpoint, with no time limit there: a lock 51 s after the
  // hand-out is taken, never refused as late.
  const context = storedGame(started.body.game_id).context;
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
    assert.equal(opened.body.seconds, null);
    assert.equal(opened.body.isLate, false);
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
  // A pasted Daily seed (not ranked) still has 20 seconds on the server's clock.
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
