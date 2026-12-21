// Checks that Destinillion's online Unlimited (practice) runs feed the answer
// counts, and only the runs they should: the real handlers
// (api/game/start.js, api/destinillion/turn.js, api/game/finish.js,
// api/destinillion/stats.js, api/game/context.js and api/_lib/destinillion.js)
// against an in-memory stand-in for Supabase's PostgREST that acts out
// migrations 007 and 011, with a clock the tests move by hand. Each check is
// one rule:
//   - an online Unlimited start with no seed gets a redacted context, and the
//     ticket's seed cannot rebuild the set;
//   - a run played through the turn endpoint within 25 seconds is counted,
//     with the same tally as a Daily run, and finish tells the set's seed;
//   - a late answer (log time) or a late lock (server time) is not counted,
//     and the run still scores (a run that chose 60 s: one that chose 25 s
//     is refused at the lock);
//   - a run whose turns were not all timed by the server is not counted;
//   - pasted seeds, party sets and offline sets are never counted;
//   - a game counts once, and there is no daily cap per address (five runs
//     from one address all count);
//   - without 011 nothing is counted and the 007 calls still work;
//   - a Daily set keeps its frozen counts; practice answers reach later sets;
//   - the stats endpoint answers from the stored log, not from the request.
// The SQL of 011 itself is checked against a real Postgres separately (see
// scripts/README.md).
// Run: node scripts/test-destinillion-practice.mjs

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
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

// The live info base rows the tests build sets from.
const liveData = {};
const fixture = JSON.parse(fs.readFileSync(path.join(fixtureFolder, "live.json"), "utf8"));
for (const [tableName, table] of Object.entries(fixture.tables)) {
  liveData[tableName] = rowObjects(table);
}

// ---------------------------------------------------------------------------
// The clock and the fake database
// ---------------------------------------------------------------------------

// The time every endpoint sees (Date.now) and the database's now().
const clock = { now: Date.parse("2026-12-21T12:00:00.000Z") };
Date.now = () => {
  return clock.now;
};

// The fake database. has007 / has011: whether those migrations' tables and
// functions exist. counts: "prompt|answer" -> n. counted: game ids.
const database = {
  has007: true,
  has011: true,
  games: [],
  rateLimits: new Map(),
  days: [],
  counts: new Map(),
  counted: new Set(),
  calls: [],
};

// Whether a stored value passes one PostgREST filter.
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
    isPassing = typeof storedValue === "string" && storedValue.endsWith(operand.slice(1));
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

// A copy of a row with only the selected columns.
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

// A fixture table's rows as the API reads them (weapons' two details keys as
// the aliased columns).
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

// Adds one run's answers to the counts, as 007's and 011's record functions
// both do: "?" for every prompt, the answer and "*" for every valid answer.
function addTally(prompts, answers) {
  prompts.forEach((prompt, promptIndex) => {
    const keys = [`${prompt}|?`];
    if (answers[promptIndex] !== "") {
      keys.push(`${prompt}|${answers[promptIndex]}`, `${prompt}|*`);
    }
    for (const key of keys) {
      let count = database.counts.get(key);
      if (count === undefined) {
        count = 0;
      }
      database.counts.set(key, count + 1);
    }
  });
}

// The template ids of a stored context's prompts, in order.
function storedPromptIds(context) {
  return context.q.map((prompt) => {
    return prompt.t;
  });
}

// 011's destinycorridors_destinillion_record_practice, acted out.
function recordPractice(procedureArguments) {
  const game = database.games.find((row) => {
    return row.id === procedureArguments.p_game_id;
  });
  if (game === undefined) {
    return "not_found";
  }
  if (game.game !== "destinillion-unlimited") {
    return "not_practice";
  }
  if (game.finished_at === null || !game.verified) {
    return "unfinished";
  }
  if (typeof game.context.s !== "string" || !/^DNU-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(game.context.s)) {
    return "not_issued";
  }
  if (JSON.stringify(storedPromptIds(game.context)) !== JSON.stringify(procedureArguments.p_prompts)) {
    return "bad_input";
  }
  if (database.counted.has(game.id)) {
    return "already_counted";
  }
  // No daily cap per address (by the user's choice): nothing else to check.
  database.counted.add(game.id);
  addTally(procedureArguments.p_prompts, procedureArguments.p_answers);
  return "ok";
}

// 001's destinycorridors_hit, acted out without its time window (every
// check runs inside one day): counts a hit on the bucket and says whether it
// is still within max.
function hitRateLimit(bucketName, max) {
  let bucket = database.rateLimits.get(bucketName);
  if (bucket === undefined) {
    bucket = { bucket: bucketName, hits: 0 };
    database.rateLimits.set(bucketName, bucket);
  }
  bucket.hits += 1;
  return bucket.hits <= max;
}

// 007's destinycorridors_destinillion_read, acted out.
function readCountsProcedure(procedureArguments) {
  const reply = {};
  for (const [key, count] of database.counts) {
    const [prompt, answer] = key.split("|");
    if (!procedureArguments.p_prompts.includes(prompt)) {
      continue;
    }
    if (reply[prompt] === undefined) {
      reply[prompt] = {};
    }
    reply[prompt][answer] = count;
  }
  return reply;
}

// Answers a remote procedure call.
function answerProcedure(name, procedureArguments) {
  database.calls.push(name);
  if (name === "destinycorridors_hit") {
    return jsonReply(200, hitRateLimit(procedureArguments.p_bucket, procedureArguments.p_max));
  }
  if (name === "destinycorridors_prune") {
    return jsonReply(200, null);
  }
  if (name === "destinycorridors_destinillion_record_practice") {
    if (!database.has007 || !database.has011) {
      return missingReply("PGRST202");
    }
    // 011 takes exactly (p_game_id, p_prompts, p_answers): no address.
    const argumentNames = Object.keys(procedureArguments).sort().join(",");
    if (argumentNames !== "p_answers,p_game_id,p_prompts") {
      return missingReply("PGRST202");
    }
    return jsonReply(200, recordPractice(procedureArguments));
  }
  if (name.startsWith("destinycorridors_destinillion_")) {
    if (!database.has007) {
      return missingReply("PGRST202");
    }
    if (name === "destinycorridors_destinillion_read") {
      return jsonReply(200, readCountsProcedure(procedureArguments));
    }
    if (name === "destinycorridors_destinillion_record") {
      addTally(procedureArguments.p_prompts, procedureArguments.p_answers);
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
          templates: storedPromptIds(procedureArguments.p_context),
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
  return jsonReply(405, {});
}

// The fake PostgREST, in place of fetch.
globalThis.fetch = async (url, options) => {
  await new Promise((resolve) => {
    setImmediate(resolve);
  });
  const address = new URL(url);
  const name = address.pathname.replace(/^\/rest\/v1\//, "");
  let method = "GET";
  if (options && options.method) {
    method = options.method;
  }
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
process.env.SUPABASE_SERVICE_KEY = "test-service-key-for-destinillion-practice";

const { parseSeed } = await import("../main-site/js/engine/seed.js");
const { packLog } = await import("../main-site/js/engine/record.js");
const { readCheckpoint, checkpointText } = await import("../main-site/api/_lib/turn-checkpoint.js");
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
const statsHandler = (await import("../main-site/api/destinillion/stats.js")).default;
const contextHandler = (await import("../main-site/api/game/context.js")).default;
const destinillion = rules.default;
const unlimited = rules.destinillionUnlimited;

// A request as the handlers get it, from this address (for the library's
// functions called directly).
function requestFrom(address) {
  return { headers: { "x-forwarded-for": address }, socket: {} };
}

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
  return `practicekey${String(keyNumber).padStart(6, "0")}abcdef`;
}

let addressNumber = 0;
// A fresh address, so the rate limits of one check never touch another.
function newAddress() {
  addressNumber += 1;
  return `198.51.100.${addressNumber}`;
}

// Starts each check with an empty database and the clock at `time`.
function freshStart(time, { has007 = true, has011 = true } = {}) {
  database.has007 = has007;
  database.has011 = has011;
  database.games = [];
  database.rateLimits = new Map();
  database.days = [];
  database.counts = new Map();
  database.counted = new Set();
  database.calls = [];
  clock.now = Date.parse(time);
  library.forgetEverythingForTests();
}

// The stored games row with this id.
function storedGame(gameId) {
  return database.games.find((row) => {
    return row.id === gameId;
  });
}

// Starts a game. seed is the pasted seed text, or undefined; seconds the
// time a prompt chosen for online Unlimited, or undefined (25). Returns
// { status, body }.
function startGame(game, key, address, seed, seconds) {
  return callEndpoint(startHandler, { body: { client_key: key, game, seed, seconds }, address });
}

// A run in progress: its ticket and its log so far (times in milliseconds
// after the row's started_at, in step with the fake clock).
function newRun(startReply, key, address) {
  return { gameId: startReply.body.game_id, key, address, startedAt: Date.parse(startReply.body.started_at), log: [] };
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

// The canonical name of a stored prompt's answer at `answerIndex`.
function nameOfAnswer(prompt, answerIndex) {
  return idIndex(kindEntries(prompt.k, liveData)).get(prompt.a[answerIndex][0]);
}

// Plays one prompt through the turn endpoint: opens it (with { next } first
// after prompt 1), sends `answer` after answerDelay ms and locks lockDelay ms
// after that. Returns the lock reply (or the refused open reply).
async function playPrompt(run, promptIndex, answer, { answerDelay = 2000, lockDelay = 1000 } = {}) {
  if (promptIndex > 0) {
    run.log.push([logTime(run), "a", { next: true }]);
  }
  const opened = await sendTurn(run);
  if (opened.status !== 200) {
    return opened;
  }
  clock.now += answerDelay;
  run.log.push([logTime(run), "a", { a: answer }]);
  clock.now += lockDelay;
  run.log.push([logTime(run), "a", { lock: true }]);
  return sendTurn(run);
}

// Plays a whole run. answers[promptIndex] is the name sent ("" for none);
// timings[promptIndex] the delays for that prompt. Returns the last reply.
async function playWholeRun(run, answers, timings = []) {
  const promptTotal = storedGame(run.gameId).context.q.length;
  let reply = null;
  for (let promptIndex = 0; promptIndex < promptTotal; promptIndex += 1) {
    let answer = "";
    if (Array.isArray(answers) && typeof answers[promptIndex] === "string") {
      answer = answers[promptIndex];
    }
    reply = await playPrompt(run, promptIndex, answer, timings[promptIndex]);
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

// Starts and plays a whole online Unlimited run (no pasted seed), giving
// each prompt its most common answer, with `seconds` a prompt chosen (25
// when left out). Returns { run, started, finished }.
async function playCountedRun(key, address, timings, seconds) {
  const started = await startGame(unlimited.id, key, address, undefined, seconds);
  assert.equal(started.status, 200, JSON.stringify(started.body));
  const run = newRun(started, key, address);
  const stored = storedGame(run.gameId).context;
  const answers = stored.q.map((prompt) => {
    return nameOfAnswer(prompt, 0);
  });
  await playWholeRun(run, answers, timings);
  const finished = await finishRun(run);
  return { run, started, finished, answers };
}

// The count of one "prompt|answer" key (0 when there is none).
function countOf(prompt, answer) {
  const count = database.counts.get(`${prompt}|${answer}`);
  if (count === undefined) {
    return 0;
  }
  return count;
}

// ---------------------------------------------------------------------------
// The checks
// ---------------------------------------------------------------------------

await check("an online Unlimited start gets a redacted context, and its ticket seed cannot rebuild the set", async () => {
  freshStart("2026-12-21T12:00:00.000Z");
  const started = await startGame(unlimited.id, newKey(), newAddress());
  assert.equal(started.status, 200, JSON.stringify(started.body));
  assert.equal(started.body.ranked, false);
  assert.deepEqual(Object.keys(started.body.context).sort(), ["m", "n", "v"]);
  assert.equal(started.body.context.m, "u");
  const stored = storedGame(started.body.game_id);
  assert.equal(stored.custom_seed, true);
  assert.equal(stored.seed, started.body.seed);
  // The set's own seed is kept in the stored context and nowhere in the reply.
  const setSeedText = stored.context.s;
  assert.equal(rules.issuedSeedOf(stored.context), setSeedText);
  assert.notEqual(setSeedText, started.body.seed);
  assert.equal(JSON.stringify(started.body).includes(setSeedText), false);
  // The ticket's seed, pasted or asked of the context endpoint, gives another set.
  const fromTicketSeed = await callEndpoint(contextHandler, { method: "GET", query: { game: unlimited.id, seed: started.body.seed }, address: newAddress() });
  assert.equal(fromTicketSeed.status, 200);
  assert.notDeepEqual(storedPromptIds(fromTicketSeed.body.context), storedPromptIds(stored.context));
  assert.equal(fromTicketSeed.body.context.s, undefined);
  // The set's seed gives the same set (so a replay after the finish works).
  const fromSetSeed = await callEndpoint(contextHandler, { method: "GET", query: { game: unlimited.id, seed: setSeedText }, address: newAddress() });
  const { s: storedSetSeed, t: storedSeconds, ...storedWithoutSeed } = stored.context;
  assert.equal(storedSetSeed, setSeedText);
  assert.equal(storedSeconds, 25);
  assert.deepEqual(fromSetSeed.body.context, storedWithoutSeed);
});

await check("a run played through the turn endpoint within 25 s is counted once, like a Daily run, and finish tells its seed", async () => {
  freshStart("2026-12-21T12:00:00.000Z");
  const { run, finished, answers } = await playCountedRun(newKey(), newAddress());
  assert.equal(finished.status, 200, JSON.stringify(finished.body));
  assert.equal(finished.body.ranked, false);
  assert.equal(finished.body.counting, "counted");
  const stored = storedGame(run.gameId);
  assert.equal(finished.body.seed, stored.context.s);
  assert.ok(finished.body.score > 0);
  // The same tally a Daily run adds: "?" shown, the answer and "*" valid.
  assert.equal(database.counted.has(run.gameId), true);
  stored.context.q.forEach((prompt, promptIndex) => {
    assert.equal(countOf(prompt.t, "?"), 1);
    assert.equal(countOf(prompt.t, "*"), 1);
    assert.equal(countOf(prompt.t, prompt.a[0][0]), 1, `${prompt.t}: ${answers[promptIndex]}`);
  });
  // A second call for the same game counts nothing more.
  const recorded = rules.recordedAnswers(stored.context, unlimited.setup(parseSeed(stored.seed), stored.context));
  assert.equal(await library.recordPracticeGame({ gameId: run.gameId, prompts: recorded.prompts, answers: recorded.answers, request: requestFrom(run.address) }), "already_counted");
  // And finishing again is refused, so nothing is counted twice that way either.
  const again = await finishRun(run);
  assert.equal(again.status, 409);
  assert.equal(countOf(stored.context.q[0].t, "?"), 1);
});

await check("a late answer (log time) or a late lock (server time) is not counted; the run still scores", async () => {
  // A run that chose 60 s a prompt: an answer sent 28 s after the prompt
  // opened (more than 25 s + 2.5 s) is taken, but not counted.
  freshStart("2026-12-21T12:00:00.000Z");
  const lateAnswer = await playCountedRun(newKey(), newAddress(), [{}, {}, { answerDelay: 28000, lockDelay: 1000 }], 60);
  assert.equal(lateAnswer.finished.status, 200, JSON.stringify(lateAnswer.finished.body));
  assert.equal(lateAnswer.finished.body.counting, "late");
  assert.ok(lateAnswer.finished.body.score > 0);
  assert.equal(typeof lateAnswer.finished.body.seed, "string");
  assert.equal(database.counts.size, 0);
  assert.equal(database.counted.size, 0);
  // An answer in time, locked 31 s after the hand-out by the server's clock
  // (more than 25 s + 5 s). The turn endpoint lets it through, as the
  // player chose 60 seconds.
  freshStart("2026-12-21T12:00:00.000Z");
  const lateLock = await playCountedRun(newKey(), newAddress(), [{ answerDelay: 2000, lockDelay: 29000 }], 60);
  assert.equal(lateLock.finished.status, 200, JSON.stringify(lateLock.finished.body));
  assert.equal(lateLock.finished.body.counting, "late");
  assert.equal(database.counts.size, 0);
  // At the edge: an answer at 27 s and a lock at 29 s still count, at 25 s
  // and at 60 s chosen.
  for (const seconds of [25, 60]) {
    freshStart("2026-12-21T12:00:00.000Z");
    const inTime = await playCountedRun(newKey(), newAddress(), [{ answerDelay: 27000, lockDelay: 2000 }], seconds);
    assert.equal(inTime.finished.status, 200, JSON.stringify(inTime.finished.body));
    assert.equal(inTime.finished.body.counting, "counted");
  }
  // With 25 s chosen (the default), the late answer never reaches the
  // finish: the turn endpoint refuses it at the lock.
  freshStart("2026-12-21T12:00:00.000Z");
  const key = newKey();
  const address = newAddress();
  const started = await startGame(unlimited.id, key, address);
  const run = newRun(started, key, address);
  const refused = await playPrompt(run, 0, nameOfAnswer(storedGame(run.gameId).context.q[0], 0), { answerDelay: 28000, lockDelay: 1000 });
  assert.equal(refused.status, 409);
  assert.equal(refused.body.error, "too_slow");
  // The finish holds the line as well: a checkpoint whose first turn the
  // server locked past 25 s + 5 s while it held an answer is refused.
  freshStart("2026-12-21T12:00:00.000Z");
  const heldKey = newKey();
  const heldStarted = await startGame(unlimited.id, heldKey, address);
  const heldRun = newRun(heldStarted, heldKey, address);
  const heldAnswers = storedGame(heldRun.gameId).context.q.map((prompt) => {
    return nameOfAnswer(prompt, 0);
  });
  await playWholeRun(heldRun, heldAnswers);
  const heldRow = storedGame(heldRun.gameId);
  const heldCheckpoint = readCheckpoint(heldRow.log);
  heldCheckpoint.closedOffsets[0] = heldCheckpoint.openedOffsets[0] + 31000;
  heldRow.log = checkpointText(heldCheckpoint);
  const heldFinish = await finishRun(heldRun);
  assert.equal(heldFinish.status, 409, JSON.stringify(heldFinish.body));
  assert.equal(heldFinish.body.error, "too_slow");
  assert.equal(database.counts.size, 0);
});

await check("a run whose turns were not all timed by the server is not counted", async () => {
  freshStart("2026-12-21T12:00:00.000Z");
  const key = newKey();
  const address = newAddress();
  const started = await startGame(unlimited.id, key, address);
  const run = newRun(started, key, address);
  const stored = storedGame(run.gameId).context;
  const promptTotal = stored.q.length;
  // Every prompt but the last through the turn endpoint...
  for (let promptIndex = 0; promptIndex < promptTotal - 1; promptIndex += 1) {
    const reply = await playPrompt(run, promptIndex, "");
    assert.equal(reply.status, 200);
    clock.now += 2000;
  }
  // ...and the last played straight into the finished log.
  run.log.push([logTime(run), "a", { next: true }]);
  clock.now += 2000;
  run.log.push([logTime(run), "a", { a: nameOfAnswer(stored.q[promptTotal - 1], 0) }]);
  clock.now += 1000;
  run.log.push([logTime(run), "a", { lock: true }]);
  const finished = await finishRun(run);
  assert.equal(finished.status, 200, JSON.stringify(finished.body));
  assert.equal(finished.body.counting, "unchecked");
  assert.equal(database.counts.size, 0);
  // A checkpoint whose log the finished log does not carry on from: the same.
  freshStart("2026-12-21T12:00:00.000Z");
  const forgedKey = newKey();
  const forgedStarted = await startGame(unlimited.id, forgedKey, address);
  const forgedRun = newRun(forgedStarted, forgedKey, address);
  await playWholeRun(forgedRun, []);
  const row = storedGame(forgedRun.gameId);
  const checkpoint = readCheckpoint(row.log);
  forgedRun.log[0] = [forgedRun.log[0][0], "a", { a: nameOfAnswer(row.context.q[0], 0) }];
  assert.ok(checkpoint.closedOffsets.length === row.context.q.length);
  const forgedFinish = await finishRun(forgedRun);
  assert.equal(forgedFinish.status, 200, JSON.stringify(forgedFinish.body));
  assert.equal(forgedFinish.body.counting, "unchecked");
  assert.equal(database.counts.size, 0);
});

await check("pasted seeds, party sets and offline sets never count", async () => {
  freshStart("2026-12-21T12:00:00.000Z");
  const key = newKey();
  const address = newAddress();
  // A pasted Unlimited seed: the whole context, as before, and no counting.
  const pasted = await startGame(unlimited.id, key, address, "DNU-BCDF-GHJK");
  assert.equal(pasted.status, 200, JSON.stringify(pasted.body));
  assert.equal(Array.isArray(pasted.body.context.q), true);
  assert.equal(pasted.body.context.s, undefined);
  const pastedRow = storedGame(pasted.body.game_id);
  assert.equal(rules.issuedSeedOf(pastedRow.context), null);
  const pastedRun = newRun(pasted, key, address);
  await playWholeRun(pastedRun, []);
  const pastedFinish = await finishRun(pastedRun);
  assert.equal(pastedFinish.status, 200, JSON.stringify(pastedFinish.body));
  assert.equal(pastedFinish.body.counting, undefined);
  assert.equal(pastedFinish.body.seed, undefined);
  assert.equal(database.calls.includes("destinycorridors_destinillion_record_practice"), false);
  // A pasted copy of a counted run's set seed is a pasted seed too.
  const counted = await playCountedRun(newKey(), newAddress());
  assert.equal(counted.finished.body.counting, "counted");
  const copyKey = newKey();
  const copied = await startGame(unlimited.id, copyKey, address, counted.finished.body.seed);
  const copiedRun = newRun(copied, copyKey, address);
  await playWholeRun(copiedRun, []);
  const copiedFinish = await finishRun(copiedRun);
  assert.equal(copiedFinish.body.counting, undefined);
  // Even if asked directly, 011 refuses a game whose set was not issued (as
  // acted out here; scripts/README.md says how the SQL itself is checked).
  const copiedRow = storedGame(copiedRun.gameId);
  const recorded = rules.recordedAnswers(copiedRow.context, unlimited.setup(parseSeed(copiedRow.seed), copiedRow.context));
  assert.equal(await library.recordPracticeGame({ gameId: copiedRun.gameId, prompts: recorded.prompts, answers: recorded.answers, request: requestFrom(address) }), "not_issued");
  // Without a request (so no address) nothing is sent to 011 at all.
  assert.equal(await library.recordPracticeGame({ gameId: copiedRun.gameId, prompts: recorded.prompts, answers: recorded.answers }), "bad_input");
  // Party games read the context endpoint (no row, never counted): the set
  // comes whole and holds no seed of its own.
  const party = await callEndpoint(contextHandler, { method: "GET", query: { game: unlimited.id, seed: "DNU-CDFG-HJKL" }, address });
  assert.equal(rules.issuedSeedOf(party.body.context), null);
  // An offline set is built in the browser (localContext), never with s.
  assert.equal(rules.issuedSeedOf(rules.buildContext(liveData, parseSeed("DNU-CDFG-HJKL"), unlimited.id, { mode: "u" })), null);
});

await check("no daily cap: five runs from one address are counted, each game once", async () => {
  freshStart("2026-12-21T12:00:00.000Z");
  const address = newAddress();
  const gameIds = [];
  // Five runs from one address, each in a fresh browser.
  for (let runIndex = 0; runIndex < 5; runIndex += 1) {
    const { run, finished } = await playCountedRun(newKey(), address);
    assert.equal(finished.body.counting, "counted", `run ${runIndex + 1}`);
    gameIds.push(run.gameId);
    clock.now += 60000;
  }
  assert.equal(database.counted.size, 5);
  // Every prompt shown was counted once per run that showed it.
  let shownTotal = 0;
  for (const [key, count] of database.counts) {
    if (key.endsWith("|?")) {
      shownTotal += count;
    }
  }
  let promptTotal = 0;
  for (const gameId of gameIds) {
    promptTotal += storedGame(gameId).context.q.length;
  }
  assert.equal(shownTotal, promptTotal);
  // The same game is still counted only once.
  const countsBefore = JSON.stringify([...database.counts]);
  const stored = storedGame(gameIds[0]);
  const again = await library.recordPracticeGame({
    gameId: gameIds[0],
    prompts: stored.context.q.map((prompt) => { return prompt.t; }),
    answers: stored.context.q.map(() => { return ""; }),
    request: requestFrom(address),
  });
  assert.equal(again, "already_counted");
  assert.equal(database.counted.size, 5);
  assert.equal(JSON.stringify([...database.counts]), countsBefore);
});

await check("without 011 nothing is counted, the run still finishes and 007 keeps working", async () => {
  freshStart("2026-12-21T12:00:00.000Z", { has011: false });
  const { finished } = await playCountedRun(newKey(), newAddress());
  assert.equal(finished.status, 200, JSON.stringify(finished.body));
  assert.equal(finished.body.counting, "unavailable");
  assert.equal(typeof finished.body.seed, "string");
  assert.equal(database.counts.size, 0);
  assert.equal(library.isDestinillionDatabaseReady(), true);
  assert.deepEqual(await library.readCounts(["wx-sword"]), {});
  // Later runs on the same instance do not ask again.
  const callsBefore = database.calls.filter((name) => {
    return name === "destinycorridors_destinillion_record_practice";
  }).length;
  const second = await playCountedRun(newKey(), newAddress());
  assert.equal(second.finished.body.counting, "unavailable");
  const callsAfter = database.calls.filter((name) => {
    return name === "destinycorridors_destinillion_record_practice";
  }).length;
  assert.equal(callsAfter, callsBefore);
  // Without 007 either: the run plays, nothing is counted.
  freshStart("2026-12-21T12:00:00.000Z", { has007: false, has011: false });
  const bare = await playCountedRun(newKey(), newAddress());
  assert.equal(bare.finished.status, 200, JSON.stringify(bare.finished.body));
  assert.equal(bare.finished.body.counting, "unavailable");
});

await check("a Daily set keeps its frozen counts; practice answers reach later days' sets", async () => {
  freshStart("2026-12-21T12:00:00.000Z");
  const firstDaily = await startGame(destinillion.id, newKey(), newAddress());
  assert.equal(firstDaily.status, 200, JSON.stringify(firstDaily.body));
  const frozen = structuredClone(storedGame(firstDaily.body.game_id).context);
  // Practice runs counted after the day was frozen.
  for (let runIndex = 0; runIndex < 3; runIndex += 1) {
    const { finished } = await playCountedRun(newKey(), newAddress());
    assert.equal(finished.body.counting, "counted");
  }
  assert.ok(database.counts.size > 0);
  // Another player today is scored on the very same numbers.
  library.forgetEverythingForTests();
  const secondDaily = await startGame(destinillion.id, newKey(), newAddress());
  assert.deepEqual(storedGame(secondDaily.body.game_id).context, frozen);
  // A later set built now blends the practice counts in.
  const countedPrompt = [...database.counts.keys()][0].split("|")[0];
  const counts = await library.readCounts([countedPrompt]);
  assert.ok(counts[countedPrompt]["?"] > 0);
  const practiceRow = database.games.find((row) => {
    return row.game === unlimited.id && storedPromptIds(row.context).includes(countedPrompt);
  });
  const countedPrompts = practiceRow.context.q.filter((prompt) => {
    return prompt.t === countedPrompt;
  });
  const withoutCounts = { ...practiceRow.context, q: countedPrompts };
  const blended = rules.withCounts(withoutCounts, counts);
  assert.equal(blended.q[0].n, counts[countedPrompt]["*"]);
});

await check("stats: a counted practice run gets no live counts, whatever the request sends", async () => {
  freshStart("2026-12-21T12:00:00.000Z");
  const key = newKey();
  const address = newAddress();
  const { run, finished } = await playCountedRun(key, address);
  assert.equal(finished.body.counting, "counted");
  const stored = storedGame(run.gameId).context;
  const rareId = stored.q[0].a[stored.q[0].a.length - 1][0];
  database.counts.set(`${stored.q[0].t}|${rareId}`, 41);
  // Live counts are only for a finished ranked Daily run (stats.js): a
  // practice set can be started by anyone, so its counts would give away a
  // template's rarity table before it comes up in a Daily.
  const honest = await callEndpoint(statsHandler, { body: { game_id: run.gameId, client_key: key }, address });
  assert.equal(honest.status, 200, JSON.stringify(honest.body));
  assert.deepEqual(honest.body, { prompts: [] });
  const probing = await callEndpoint(statsHandler, {
    body: { game_id: run.gameId, client_key: key, answers: [rareId, rareId, rareId] },
    address,
  });
  assert.deepEqual(probing.body, { prompts: [] });
  // Another browser's game is not found.
  const other = await callEndpoint(statsHandler, { body: { game_id: run.gameId, client_key: newKey() }, address });
  assert.equal(other.status, 404);
});

let endingText = ".";
if (process.exitCode) {
  endingText = ", some failed.";
}
console.log(`\n${passed} checks passed${endingText}`);
