// Checks "Share my score" links, run for real (api/score/save.js,
// api/score/index.js, api/_lib/score-summary.js, api/_lib/score-reply.js and
// api/page.js) against an in-memory stand-in for Supabase's PostgREST with a
// clock the tests move by hand. Each check is one rule:
//   - a Daily score link made before the 17:00 UTC reset never sends the
//     day's prompts, answers, template ids or seed, and its cache header
//     cannot outlive the reset; after the reset the whole log shows;
//   - the same game shared twice gets the same id; someone else's, an
//     unfinished and a missing game are refused;
//   - a game the server never saw is shared with the replay rules: today's
//     set is locked, an earlier day's set is the stored one;
//   - Unlimited shows everything at once and names its set;
//   - another game's page carries the server's own working of the score;
//   - bad, unfinished and over-long games, and the rate limit;
//   - no reply carries a client key, game id, digest or hidden parts;
//   - the link preview says "million km" and never holds a prompt.
// Run: node scripts/test-score-links.mjs

import assert from "node:assert/strict";
import { createHash, createHmac, randomUUID } from "node:crypto";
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
  scoreLinks: [],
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
  if (name === "destinycorridors_save_score_link") {
    // As the SQL function does: the same digest gives its id, an id another
    // page has gives null.
    const sameDigest = database.scoreLinks.find((link) => {
      return link.digest === procedureArguments.p_digest;
    });
    if (sameDigest !== undefined) {
      return jsonReply(200, sameDigest.id);
    }
    const sameId = database.scoreLinks.find((link) => {
      return link.id === procedureArguments.p_id;
    });
    if (sameId !== undefined) {
      return jsonReply(200, null);
    }
    database.scoreLinks.push({
      id: procedureArguments.p_id,
      game: procedureArguments.p_game,
      summary: JSON.parse(JSON.stringify(procedureArguments.p_summary)),
      hidden_parts: JSON.parse(JSON.stringify(procedureArguments.p_hidden_parts)),
      hidden_until: procedureArguments.p_hidden_until,
      digest: procedureArguments.p_digest,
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

// Answers a read of the score links table, including the aliased columns the
// link preview asks for ("kind:summary->>kind", "score:summary->score").
function answerScoreLinks(searchParameters) {
  const rows = filteredRows(database.scoreLinks, searchParameters);
  const picked = rows.map((row) => {
    const selectText = searchParameters.get("select");
    const reply = {};
    for (const item of selectText.split(",")) {
      const aliased = /^(\w+):summary->(>?)(\w+)$/.exec(item);
      if (aliased === null) {
        reply[item] = row[item];
      } else if (aliased[2] === ">") {
        reply[aliased[1]] = String(row.summary[aliased[3]]);
      } else {
        reply[aliased[1]] = row.summary[aliased[3]];
      }
    }
    return reply;
  });
  return jsonReply(200, pageOf(picked, searchParameters));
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
  if (name === "destinycorridors_score_links") {
    return answerScoreLinks(searchParameters);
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
const scoreSaveHandler = (await import("../main-site/api/score/save.js")).default;
const scoreReadHandler = (await import("../main-site/api/score/index.js")).default;
const pageHandler = (await import("../main-site/api/page.js")).default;
const { scoreCacheHeader, scorePageReply } = await import("../main-site/api/_lib/score-reply.js");
const { presentBreakdown } = await import("../main-site/api/_lib/breakdown.js");
const { replayLog } = await import("../main-site/api/_lib/verify.js");
const { distanceText } = await import("../main-site/js/games/destinillion-route.js");
const { GameSession } = await import("../main-site/js/engine/session.js");
const flavour = await import("../main-site/js/games/flavour-text.js");
const { openMaps } = await import("../main-site/js/explore/places.js");
const { contextForBrowser } = await import("../main-site/api/_lib/picture-token.js");

// The picture addresses no score reply may ever hold (docs/hide-images-spec.md).
const PICTURE_ADDRESS_PARTS = ["bungie.net", "destinypedia", "fandom", "wiki.gallery", "/common/destiny", "/img/destiny", "supabase.co/storage"];

// Throws when a reply's text names a picture by its address.
function assertNoPictureAddress(value, label) {
  const text = JSON.stringify(value);
  for (const part of PICTURE_ADDRESS_PARTS) {
    assert.ok(!text.includes(part), `${label} holds ${part}`);
  }
}
const destinillion = rules.default;

// Calls an endpoint handler like Vercel would. Returns { status, body,
// headers, text }: body is the JSON reply, text a page sent with send.
async function callEndpoint(handler, { method = "POST", body = {}, query = {}, address = "203.0.113.1" } = {}) {
  const request = { method, body, query, headers: { "x-forwarded-for": address }, socket: {} };
  let status = 200;
  let payload = null;
  let text = null;
  const headers = {};
  const response = {
    headersSent: false,
    setHeader(name, value) {
      headers[name] = value;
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
    send(value) {
      text = value;
      response.headersSent = true;
      return response;
    },
    end() {
      response.headersSent = true;
      return response;
    },
    redirect(code) {
      status = code;
      response.headersSent = true;
      return response;
    },
  };
  await handler(request, response);
  return { status, body: payload, headers, text };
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
  database.scoreLinks = [];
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

// Plays a Daily (or Unlimited) run the way a player would, with real answers
// for some prompts, a wrong one for one and none for the rest, then finishes
// it. Returns { run, key, address, context, finished }.
async function playAndFinish(startBody, time) {
  freshStart(time, false);
  const key = newKey();
  const address = newAddress();
  const started = await callEndpoint(startHandler, { body: { client_key: key, ...startBody }, address });
  assert.equal(started.status, 200, JSON.stringify(started.body));
  const run = newRun(started, key, address);
  const context = storedGame(run.gameId).context;
  for (let promptIndex = 0; promptIndex < context.q.length; promptIndex += 1) {
    let answer = "";
    if (promptIndex % 3 === 0) {
      answer = nameOfAnswer(context.q[promptIndex], context.q[promptIndex].a[0][0]);
    }
    if (promptIndex === 1) {
      answer = "Definitely not an answer";
    }
    const reply = await playPrompt(run, promptIndex, answer);
    assert.equal(reply.status, 200, JSON.stringify(reply.body));
    clock.now += 2000;
  }
  const finished = await finishRun(run);
  assert.equal(finished.status, 200, JSON.stringify(finished.body));
  return { run, key, address, context, started, finished };
}

// Saves a finished server game's score link. Returns { status, body }.
function saveScore(played, address) {
  let from = played.address;
  if (address !== undefined) {
    from = address;
  }
  return callEndpoint(scoreSaveHandler, { body: { game_id: played.run.gameId, client_key: played.key }, address: from });
}

// Reads a score page. Returns { status, body, headers }.
function readScore(id) {
  return callEndpoint(scoreReadHandler, { method: "GET", query: { id }, address: newAddress() });
}

// Every text that would give today's set away: the prompts' wording, template
// ids, answer ids and names, as quoted JSON strings so a short id cannot match
// by accident inside another word.
function secretsOf(context) {
  const secrets = [];
  for (const prompt of context.q) {
    secrets.push(prompt.p, prompt.t);
    for (const answer of prompt.a) {
      secrets.push(answer[0], nameOfAnswer(prompt, answer[0]));
    }
  }
  return secrets.filter((secret) => {
    return typeof secret === "string" && secret.length > 0;
  });
}

const PUBLIC_FIELDS = ["distance", "isBonus", "isRight", "tier", "tierLabel"];
const HIDDEN_FIELDS = [
  "answer", "commonIds", "count", "ending", "exampleIds", "explanation", "kind", "players",
  "prompt", "rarerIds", "rightAnswer", "shareBasisPoints", "validCount",
];

await check("a Daily score link hides the prompts and answers until the 17:00 UTC reset, on the server", async () => {
  const played = await playAndFinish({ game: "destinillion" }, "2026-12-21T12:00:00.000Z");
  assert.equal(played.finished.body.ranked, true);
  const saved = await saveScore(played);
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  assert.deepEqual(Object.keys(saved.body), ["id"]);
  assert.match(saved.body.id, /^[A-Za-z0-9]{7}$/);
  assert.equal(saved.headers["Cache-Control"], "no-store");
  // The reply never carries the day's set either.
  for (const secret of secretsOf(played.context)) {
    assert.ok(!JSON.stringify(saved.body).includes(JSON.stringify(secret)));
  }

  // Before the reset.
  clock.now = Date.parse("2026-12-21T12:30:00.000Z");
  const early = await readScore(saved.body.id);
  assert.equal(early.status, 200, JSON.stringify(early.body));
  assert.equal(early.body.isHidden, true);
  assert.equal(early.body.revealsAt, "2026-12-21T17:00:00.000Z");
  assert.equal(early.body.kind, "flight");
  assert.equal(early.body.mode, "d");
  assert.equal(early.body.set, null);
  assert.equal(early.body.score, played.finished.body.score);
  assert.equal(early.body.turns.length, played.context.q.length);
  const earlyText = JSON.stringify(early.body);
  for (const secret of secretsOf(played.context)) {
    assert.ok(!earlyText.includes(JSON.stringify(secret)), `leaked ${secret}`);
  }
  assert.ok(!earlyText.includes(played.started.body.seed), "the day's seed leaked");
  for (const field of ["prompt", "answer", "shareBasisPoints", "commonIds", "rightAnswer"]) {
    assert.ok(!earlyText.includes(`"${field}"`), `${field} is in the early reply`);
  }
  for (const turn of early.body.turns) {
    assert.deepEqual(Object.keys(turn).sort(), PUBLIC_FIELDS);
  }
  const earlyCache = early.headers["Cache-Control"];
  assert.ok(!earlyCache.includes("immutable"));
  assert.ok(!earlyCache.includes("stale-while-revalidate"));
  const earlyEdge = Number(/s-maxage=(\d+)/.exec(earlyCache)[1]);
  assert.ok(earlyEdge <= (Date.parse("2026-12-21T17:00:00.000Z") - clock.now) / 1000);
  // The hidden parts are not in the public summary row either.
  assert.ok(!JSON.stringify(database.scoreLinks[0].summary).includes(played.context.q[0].p));

  // Shortly before the reset the cache lifetime shrinks with it.
  clock.now = Date.parse("2026-12-21T16:59:30.000Z");
  const nearly = await readScore(saved.body.id);
  assert.equal(nearly.body.isHidden, true);
  assert.ok(Number(/s-maxage=(\d+)/.exec(nearly.headers["Cache-Control"])[1]) <= 30);
  // Less than a second left: not cached at all.
  clock.now = Date.parse("2026-12-21T16:59:59.500Z");
  const lastMoment = await readScore(saved.body.id);
  assert.equal(lastMoment.body.isHidden, true);
  assert.equal(lastMoment.headers["Cache-Control"], "no-store");

  // From 17:00:00 on, the whole log, forever.
  clock.now = Date.parse("2026-12-21T17:00:00.000Z");
  const after = await readScore(saved.body.id);
  assert.equal(after.body.isHidden, false);
  assert.equal(after.body.revealsAt, null);
  assert.match(after.headers["Cache-Control"], /immutable/);
  after.body.turns.forEach((turn, turnIndex) => {
    assert.deepEqual(Object.keys(turn).sort(), [...PUBLIC_FIELDS, ...HIDDEN_FIELDS].sort());
    assert.equal(turn.prompt, played.context.q[turnIndex].p);
    assert.equal(turn.kind, played.context.q[turnIndex].k);
  });
  // The player's own answers, the right one and the misses.
  assert.equal(after.body.turns[0].isRight, true);
  assert.equal(after.body.turns[0].answer, nameOfAnswer(played.context.q[0], played.context.q[0].a[0][0]));
  assert.equal(after.body.turns[1].isRight, false);
  assert.equal(after.body.turns[1].answer, "Definitely not an answer");
  assert.equal(after.body.turns[2].answer, null);
  assert.equal(after.body.turns[2].ending, "time");
  // The distance adds up to the score the server judged.
  assert.equal(
    after.body.turns.reduce((sum, turn) => {
      return sum + turn.distance;
    }, 0),
    played.finished.body.score,
  );
  // The set's seed is still not kept for a Daily.
  assert.equal(after.body.set, null);
  assert.ok(!JSON.stringify(database.scoreLinks).includes(played.started.body.seed));
});

await check("the same game shared twice has one id; someone else's, an unfinished and a missing game are refused", async () => {
  const played = await playAndFinish({ game: "destinillion" }, "2026-12-21T12:00:00.000Z");
  const first = await saveScore(played);
  const second = await saveScore(played);
  assert.equal(first.status, 200);
  assert.equal(second.body.id, first.body.id);
  assert.equal(database.scoreLinks.length, 1);
  // The digest is keyed by the service key, so a database dump can't be
  // matched back to the game's row with a plain sha-256 of its id.
  const storedDigest = database.scoreLinks[0].digest;
  assert.match(storedDigest, /^[0-9a-f]{64}$/);
  assert.notEqual(storedDigest, createHash("sha256").update(`game|${played.run.gameId}`).digest("hex"));
  const digestKey = createHmac("sha256", process.env.SUPABASE_SERVICE_KEY).update("destinycorridors score link digest v1").digest();
  assert.equal(storedDigest, createHmac("sha256", digestKey).update(`game|${played.run.gameId}`).digest("hex"));
  // A different browser.
  const stranger = await callEndpoint(scoreSaveHandler, {
    body: { game_id: played.run.gameId, client_key: newKey() },
    address: newAddress(),
  });
  assert.equal(stranger.status, 403);
  assert.equal(stranger.body.error, "not_yours");
  // Started, never finished.
  const key = newKey();
  const address = newAddress();
  const started = await callEndpoint(startHandler, { body: { client_key: key, game: "destinillion-unlimited" }, address });
  const unfinished = await callEndpoint(scoreSaveHandler, { body: { game_id: started.body.game_id, client_key: key }, address });
  assert.equal(unfinished.status, 409);
  assert.equal(unfinished.body.error, "not_finished");
  // No such game.
  const missing = await callEndpoint(scoreSaveHandler, {
    body: { game_id: randomUUID(), client_key: key },
    address,
  });
  assert.equal(missing.status, 404);
  assert.equal(missing.body.error, "not_found");
  // Not a game id at all.
  const broken = await callEndpoint(scoreSaveHandler, { body: { game_id: "nope", client_key: key }, address });
  assert.equal(broken.status, 400);
  assert.equal((await readScore("abc")).status, 400);
  assert.equal((await readScore("Zzzzzzz")).status, 404);
  // Only the fields that fit: a page with an id clash is tried again.
  assert.equal(database.scoreLinks.length, 1);
});

await check("a game the server never saw is shared with the replay rules: today's set is locked, an earlier day's is the stored one", async () => {
  const played = await playAndFinish({ game: "destinillion" }, "2026-12-21T12:00:00.000Z");
  const packed = await packLog(played.run.log);
  const address = newAddress();
  // Today's seed, with the redacted context, an Unlimited label or nothing.
  for (const sentContext of [played.started.body.context, { v: 1, m: "u", n: 7 }, {}]) {
    const refused = await callEndpoint(scoreSaveHandler, {
      body: { game: "destinillion", seed: played.started.body.seed, context: sentContext, packed },
      address,
    });
    assert.equal(refused.status, 403, JSON.stringify(sentContext));
    assert.equal(refused.body.error, "daily_locked");
  }
  // Any seed with a context naming today.
  const practiceSeed = newSeed("DN").text;
  const named = await callEndpoint(scoreSaveHandler, {
    body: { game: "destinillion", seed: practiceSeed, context: played.started.body.context, packed },
    address,
  });
  assert.equal(named.status, 403);
  assert.equal(database.scoreLinks.length, 0);

  // After the reset: the day's seed is kept with the stored set, whatever
  // shares the browser puts in its context.
  clock.now = Date.parse("2026-12-21T17:30:00.000Z");
  const forged = JSON.parse(JSON.stringify(played.context));
  for (const prompt of forged.q) {
    for (const answer of prompt.a) {
      answer[1] = 5000;
    }
  }
  const sharedByServer = await saveScore(played);
  const sharedByBrowser = await callEndpoint(scoreSaveHandler, {
    body: { game: "destinillion", seed: played.started.body.seed, context: forged, packed },
    address,
  });
  assert.equal(sharedByBrowser.status, 200, JSON.stringify(sharedByBrowser.body));
  assert.notEqual(sharedByBrowser.body.id, sharedByServer.body.id);
  const fromServer = (await readScore(sharedByServer.body.id)).body;
  const fromBrowser = (await readScore(sharedByBrowser.body.id)).body;
  assert.equal(fromBrowser.checked, false);
  assert.equal(fromBrowser.ranked, false);
  assert.equal(fromServer.checked, true);
  assert.equal(fromServer.ranked, true);
  assert.equal(fromBrowser.isHidden, false);
  assert.deepEqual(
    fromBrowser.turns.map((turn) => {
      return [turn.tier, turn.distance, turn.shareBasisPoints];
    }),
    fromServer.turns.map((turn) => {
      return [turn.tier, turn.distance, turn.shareBasisPoints];
    }),
  );
  // And sharing it again gives the same id.
  const again = await callEndpoint(scoreSaveHandler, {
    body: { game: "destinillion", seed: played.started.body.seed, context: forged, packed },
    address,
  });
  assert.equal(again.body.id, sharedByBrowser.body.id);

  // A made-up Daily claim on a seed that is not a past Daily is kept as a
  // plain flight, never under the Daily label.
  const madeUp = JSON.parse(JSON.stringify(played.context));
  madeUp.m = "d";
  madeUp.d = "2026-12-01";
  const madeUpReply = await callEndpoint(scoreSaveHandler, {
    body: { game: "destinillion", seed: newSeed("DN").text, context: madeUp, packed },
    address,
  });
  assert.equal(madeUpReply.status, 200, JSON.stringify(madeUpReply.body));
  const madeUpPage = (await readScore(madeUpReply.body.id)).body;
  assert.equal(madeUpPage.mode, "u");
  assert.equal(madeUpPage.day, null);
  assert.equal(madeUpPage.checked, false);
});

await check("online Unlimited shows everything at once and names its set; a redacted context cannot be shared", async () => {
  const played = await playAndFinish({ game: "destinillion-unlimited", seconds: 60 }, "2026-12-21T12:00:00.000Z");
  assert.equal(played.finished.body.ranked, false);
  const saved = await saveScore(played);
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  const page = (await readScore(saved.body.id)).body;
  assert.equal(page.game, "destinillion-unlimited");
  assert.equal(page.mode, "u");
  assert.equal(page.day, null);
  assert.equal(page.isHidden, false);
  assert.equal(page.ranked, false);
  assert.equal(page.checked, true);
  assert.equal(page.set, storedGame(played.run.gameId).context.s);
  assert.equal(page.set, played.finished.body.seed);
  assert.equal(page.turns[0].prompt, played.context.q[0].p);
  assert.ok(database.scoreLinks[0].hidden_until === null);
  // A browser holding only the redacted context cannot make a link for it.
  const packed = await packLog(played.run.log);
  const redacted = await callEndpoint(scoreSaveHandler, {
    body: { game: "destinillion-unlimited", seed: storedGame(played.run.gameId).seed, context: played.started.body.context, packed },
    address: newAddress(),
  });
  assert.equal(redacted.status, 400, JSON.stringify(redacted.body));
  assert.equal(redacted.body.error, "bad_replay");
  // A party game holds the whole context: it is shared, unchecked, with its pasted seed.
  const party = await callEndpoint(scoreSaveHandler, {
    body: { game: "destinillion-unlimited", seed: storedGame(played.run.gameId).seed, context: { v: 1, m: "u", q: played.context.q }, packed },
    address: newAddress(),
  });
  assert.equal(party.status, 200, JSON.stringify(party.body));
  const partyPage = (await readScore(party.body.id)).body;
  assert.equal(partyPage.checked, false);
  assert.equal(partyPage.set, storedGame(played.run.gameId).seed);
  assert.equal(partyPage.turns.length, page.turns.length);
});

// Twelve weapons named after words, each with a flavour line: enough for a
// Flavour Text set, which is the engine game these checks use.
function flavourRows() {
  const words = ["Red", "Crown", "Storm", "Ghost", "Iron", "Moon", "Void", "Ember", "Wolf", "Star", "Ash", "Frost", "Thorn", "Echo"];
  return words.flatMap((word, wordIndex) => {
    const king = {
      slug: `${word.toLowerCase()}-king`,
      name: `${word} King`,
      tier: "Legendary",
      weapon_type: "Hand Cannon",
      summary: `Line ${wordIndex}: the ${words[(wordIndex + 1) % words.length].toLowerCase()} remembers what it owes.`,
      foundry: null,
      element_slug: "kinetic",
      games: ["d2"],
      bungie: { d2: { image: `/common/destiny2_content/screenshots/${wordIndex}.jpg` } },
    };
    const song = {
      slug: `${word.toLowerCase()}-song`,
      name: `Song of ${word}`,
      tier: "Legendary",
      weapon_type: "Hand Cannon",
      summary: `Another tale ${wordIndex} of a ${word.toLowerCase()}less night.`,
      foundry: null,
      element_slug: "solar",
      games: ["d1"],
      bungie: {},
    };
    return [king, song];
  });
}

// Plays a whole Flavour Text game with the right name every line. Returns
// { seed, context, session }.
function playFlavourText() {
  const seed = parseSeed("FT-BCDF-GHJK");
  const context = flavour.buildContext(flavourRows(), seed);
  let now = 0;
  const session = new GameSession(flavour.default, seed, context, {
    clock: () => {
      return now;
    },
  });
  for (let lineIndex = 0; lineIndex < session.turnCount; lineIndex += 1) {
    const question = session.state.questions[lineIndex];
    now += 3000;
    session.act({ pick: "name", i: question.name.k });
    now += 1000;
    session.act({ lock: true });
    if (lineIndex < session.turnCount - 1) {
      now += 2000;
      session.act({ next: true });
    }
  }
  assert.ok(session.over);
  return { seed, context, session };
}

await check("another game's page carries the server's own working, from the row (checked) or from the replay (not checked)", async () => {
  freshStart("2026-12-21T12:00:00.000Z", false);
  const { seed, context, session } = playFlavourText();
  const packed = await packLog(session.log);
  const judged = replayLog(flavour.default, seed, context, session.log).result;
  const key = newKey();
  const address = newAddress();
  const row = {
    id: randomUUID(),
    client_key: key,
    game: "flavour-text",
    seed: seed.text,
    context,
    custom_seed: false,
    log: packed,
    score: judged.score,
    finished_at: new Date(clock.now).toISOString(),
    started_at: new Date(clock.now).toISOString(),
    verified: true,
  };
  database.games.push(row);
  const saved = await callEndpoint(scoreSaveHandler, { body: { game_id: row.id, client_key: key }, address });
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  const page = (await readScore(saved.body.id)).body;
  assert.equal(page.kind, "engine");
  assert.equal(page.score, row.score);
  assert.equal(page.ranked, true);
  assert.equal(page.checked, true);
  assert.equal(page.isHidden, false);
  assert.deepEqual(page.breakdown, presentBreakdown(judged));
  assert.equal(page.seed, seed.text);
  assert.equal(page.packed, packed);
  // The stored page keeps raw picture paths; the reply has tokens in their
  // place, the same ones GET /api/replay would send.
  assert.deepEqual(database.scoreLinks[0].summary.context, context);
  assert.deepEqual(page.context, contextForBrowser(flavour.default, context));
  assert.notDeepEqual(page.context, context);
  assert.ok(/"~[A-Za-z0-9_-]{40,}"/.test(JSON.stringify(page.context)), "the reply has picture tokens");
  assertNoPictureAddress(page, "the score page");
  assertNoPictureAddress(saved.body, "the save reply");
  assert.equal((await readScore(saved.body.id)).headers["Cache-Control"], "public, max-age=3600, s-maxage=31536000, immutable");
  // A score that no longer matches the rules is refused.
  row.score = row.score + 1;
  database.scoreLinks = [];
  const changed = await callEndpoint(scoreSaveHandler, { body: { game_id: row.id, client_key: key }, address });
  assert.equal(changed.status, 409);
  assert.equal(changed.body.error, "rules_changed");
  row.score = judged.score;

  // The same game sent without a ticket: kept, but not checked, not ranked.
  const unseen = await callEndpoint(scoreSaveHandler, {
    body: { game: "flavour-text", seed: seed.text, context, packed },
    address: newAddress(),
  });
  assert.equal(unseen.status, 200, JSON.stringify(unseen.body));
  const unseenPage = (await readScore(unseen.body.id)).body;
  assert.equal(unseenPage.checked, false);
  assert.equal(unseenPage.ranked, false);
  assert.deepEqual(unseenPage.breakdown, presentBreakdown(judged));
  assertNoPictureAddress(unseenPage, "the unchecked score page");

  // A page today sends picture tokens, as GET /api/game/context gave them:
  // they are kept as paths, so it is the same game (the same id) as the one
  // sent with raw paths, and the reply has tokens again.
  const tokenContext = contextForBrowser(flavour.default, context);
  const fromTokens = await callEndpoint(scoreSaveHandler, {
    body: { game: "flavour-text", seed: seed.text, context: tokenContext, packed },
    address: newAddress(),
  });
  assert.equal(fromTokens.status, 200, JSON.stringify(fromTokens.body));
  assert.equal(fromTokens.body.id, unseen.body.id);
  const keptLink = database.scoreLinks.find((link) => {
    return link.id === unseen.body.id;
  });
  assert.deepEqual(keptLink.summary.context, context);
  assert.deepEqual((await readScore(fromTokens.body.id)).body.context, tokenContext);
  // A token that is not ours, or one that names a wiki picture, is refused.
  const forgedContext = JSON.parse(JSON.stringify(tokenContext));
  forgedContext.q[0].l[0] = `~${"A".repeat(60)}`;
  const forged = await callEndpoint(scoreSaveHandler, {
    body: { game: "flavour-text", seed: seed.text, context: forgedContext, packed },
    address: newAddress(),
  });
  assert.equal(forged.status, 400, JSON.stringify(forged.body));
  assert.equal(forged.body.error, "bad_replay");
});

await check("a game not over, a tampered log, too many links and a page that is too big are refused", async () => {
  freshStart("2026-12-21T12:00:00.000Z", false);
  const { seed, context, session } = playFlavourText();
  const packed = await packLog(session.log);
  const address = newAddress();
  // Not over: leave off the last moves.
  const unfinishedLog = session.log.slice(0, 3);
  const unfinished = await callEndpoint(scoreSaveHandler, {
    body: { game: "flavour-text", seed: seed.text, context, packed: await packLog(unfinishedLog) },
    address,
  });
  assert.equal(unfinished.status, 400, JSON.stringify(unfinished.body));
  assert.equal(unfinished.body.error, "bad_replay");
  // Tampered: a lock before anything was picked.
  const tampered = [[1000, "a", { lock: true }], ...session.log];
  const tamperedReply = await callEndpoint(scoreSaveHandler, {
    body: { game: "flavour-text", seed: seed.text, context, packed: await packLog(tampered) },
    address,
  });
  assert.equal(tamperedReply.status, 400, JSON.stringify(tamperedReply.body));
  // Not a log at all, and a seed of another game.
  const notLog = await callEndpoint(scoreSaveHandler, { body: { game: "flavour-text", seed: seed.text, context, packed: "###" }, address });
  assert.equal(notLog.status, 400);
  const wrongSeed = await callEndpoint(scoreSaveHandler, { body: { game: "flavour-text", seed: "CU-BCDF-GHJK", context, packed }, address });
  assert.equal(wrongSeed.status, 400);
  assert.equal(database.scoreLinks.length, 0);
  // Thirty links in ten minutes from one address, then slow down.
  const busyAddress = newAddress();
  for (let count = 1; count <= 30; count += 1) {
    const reply = await callEndpoint(scoreSaveHandler, { body: { game: "flavour-text", seed: seed.text, context, packed }, address: busyAddress });
    assert.equal(reply.status, 200, `save ${count}`);
  }
  const slowDown = await callEndpoint(scoreSaveHandler, { body: { game: "flavour-text", seed: seed.text, context, packed }, address: busyAddress });
  assert.equal(slowDown.status, 429);
  // A summary over 120,000 characters: a finished row whose context is
  // padded (the row is the server's, so it is not held to a browser's size).
  const key = newKey();
  const fatContext = { ...context, padding: "x".repeat(130000) };
  const row = {
    id: randomUUID(),
    client_key: key,
    game: "flavour-text",
    seed: seed.text,
    context: fatContext,
    custom_seed: false,
    log: packed,
    score: replayLog(flavour.default, seed, context, session.log).result.score,
    finished_at: new Date(clock.now).toISOString(),
    started_at: new Date(clock.now).toISOString(),
    verified: true,
  };
  database.games.push(row);
  const tooBig = await callEndpoint(scoreSaveHandler, { body: { game_id: row.id, client_key: key }, address: newAddress() });
  assert.equal(tooBig.status, 413, JSON.stringify(tooBig.body));
  assert.equal(tooBig.body.error, "too_big");
});

await check("no reply carries a client key, a game id, a digest or hidden parts", async () => {
  const played = await playAndFinish({ game: "destinillion" }, "2026-12-21T12:00:00.000Z");
  const saved = await saveScore(played);
  const early = await readScore(saved.body.id);
  clock.now = Date.parse("2026-12-21T18:00:00.000Z");
  const late = await readScore(saved.body.id);
  for (const reply of [saved, early, late]) {
    const text = JSON.stringify(reply.body);
    for (const forbidden of ["client_key", "game_id", "digest", "hidden_parts", "hidden_until", played.key, played.run.gameId]) {
      assert.ok(!text.includes(forbidden), `${forbidden} is in a reply`);
    }
  }
  // The stored row has none of them either.
  const storedText = JSON.stringify(database.scoreLinks[0]);
  assert.ok(!storedText.includes(played.key));
  assert.ok(!storedText.includes(played.run.gameId));
});

await check("the link preview says million km and never holds a prompt; a bad id gives the site's usual tags", async () => {
  const played = await playAndFinish({ game: "destinillion" }, "2026-12-21T12:00:00.000Z");
  const saved = await saveScore(played);
  const preview = await callEndpoint(pageHandler, { method: "GET", query: { score: saved.body.id }, address: newAddress() });
  assert.equal(preview.status, 200);
  assert.match(preview.text, /<meta property="og:image" content="https:\/\/corridors\.uwuapps\.org\/api\/score\/picture\?id=[A-Za-z0-9]{7}&amp;v=\d+"/);
  const score = played.finished.body.score;
  assert.ok(preview.text.includes(`Flew ${distanceText(score)} in the Destinillion Daily`), "the title has the distance and unit");
  assert.ok(preview.text.includes("million km"));
  assert.ok(preview.text.includes("this Guardian") || preview.text.includes("This Guardian"));
  assert.ok(preview.text.includes(`https://corridors.uwuapps.org/s/${saved.body.id}`));
  for (const secret of secretsOf(played.context)) {
    assert.ok(!preview.text.includes(JSON.stringify(secret)), `leaked ${secret}`);
  }
  for (const prompt of played.context.q) {
    assert.ok(!preview.text.includes(prompt.p), "a prompt is in the preview");
  }
  const preReads = database.requests.filter((line) => {
    return line.includes("destinycorridors_score_links");
  });
  for (const line of preReads) {
    assert.ok(!line.includes("hidden_parts") && !line.includes("turns"), line);
  }
  // A bad id and an unknown one.
  const usual = await callEndpoint(pageHandler, { method: "GET", query: {}, address: newAddress() });
  for (const badId of ["x", "Zzzzzzz", "a/../bcd"]) {
    const bad = await callEndpoint(pageHandler, { method: "GET", query: { score: badId }, address: newAddress() });
    assert.equal(bad.status, 200);
    assert.equal(/<title>[^<]*<\/title>/.exec(bad.text)[0], /<title>[^<]*<\/title>/.exec(usual.text)[0]);
  }
  // An Unlimited and an engine page.
  const unlimited = await playAndFinish({ game: "destinillion-unlimited" }, "2026-12-21T12:00:00.000Z");
  const unlimitedSaved = await saveScore(unlimited);
  const unlimitedPreview = await callEndpoint(pageHandler, { method: "GET", query: { score: unlimitedSaved.body.id }, address: newAddress() });
  assert.ok(unlimitedPreview.text.includes(`Flew ${distanceText(unlimited.finished.body.score)} in Destinillion |`));
  // The preview's picture is the score's own one on this site, never a Bungie
  // or wiki address.
  for (const page of [preview, unlimitedPreview]) {
    const imageTag = /<meta property="og:image" content="([^"]*)"/.exec(page.text);
    assert.ok(imageTag !== null, "the preview has an og:image");
    assert.ok(/^https:\/\/corridors\.uwuapps\.org\/api\/score\/picture\?id=[A-Za-z0-9]{7}&amp;v=\d+$/.test(imageTag[1]), imageTag[1]);
    for (const part of PICTURE_ADDRESS_PARTS) {
      assert.ok(!page.text.includes(part), `the preview holds ${part}`);
    }
  }
});

await check("a shared score and a shared fishing trip preview with a picture of their own", async () => {
  database.scoreLinks.push({ id: "Sndtrck", game: "soundtrack", summary: { kind: "engine", score: 16651 }, hidden_parts: null, hidden_until: null });
  const preview = await callEndpoint(pageHandler, { method: "GET", query: { score: "Sndtrck" }, address: newAddress() });
  assert.match(preview.text, /<meta property="og:image" content="https:\/\/corridors\.uwuapps\.org\/api\/score\/picture\?id=Sndtrck&amp;v=\d+"/);
  assert.ok(preview.text.includes("16,651 points in Soundtrack"));
  database.scoreLinks.pop();
  const trip = await callEndpoint(pageHandler, { method: "GET", query: { trip: "1-1-8-2-0.3.2k-5.1.1o" }, address: newAddress() });
  assert.match(trip.text, /<meta property="og:image" content="https:\/\/corridors\.uwuapps\.org\/api\/score\/picture\?trip=1-1-8-2-0\.3\.2k-5\.1\.1o&amp;v=\d+"/);
  assert.ok(trip.text.includes("Caught 4 fish in 8 minutes"));
  const badTrip = await callEndpoint(pageHandler, { method: "GET", query: { trip: "<script>" }, address: newAddress() });
  assert.ok(!badTrip.text.includes("Caught"));
});

await check("Explore and each of its open places preview with their own name, address and picture", async () => {
  const game = await callEndpoint(pageHandler, { method: "GET", query: { game: "explore" }, address: newAddress() });
  assert.ok(game.text.includes("<title>Explore | "));
  assert.ok(game.text.includes('<meta property="og:image" content="https://corridors.uwuapps.org/images/games/explore.webp"'));
  assert.ok(game.text.includes('<link rel="canonical" href="https://corridors.uwuapps.org/games/explore"'));
  assert.ok(openMaps().length > 0);
  for (const map of openMaps()) {
    const page = await callEndpoint(pageHandler, { method: "GET", query: { explore: map.id }, address: newAddress() });
    assert.ok(page.text.includes(`<title>Explore ${map.sentenceName} | `), map.id);
    assert.ok(page.text.includes(`<meta property="og:image" content="https://corridors.uwuapps.org/images/explore/${map.id}.webp"`), map.id);
    assert.ok(page.text.includes(`<link rel="canonical" href="https://corridors.uwuapps.org/games/explore/${map.id}"`), map.id);
    const [, description] = /<meta property="og:description" content="([^"]*)"/.exec(page.text);
    assert.ok(description.startsWith(`${map.name}, `), description);
    for (const gameTitle of ["Crypt Security", "The Vault", "Iatros", "Reestablish Power", "Solve the Riddle"]) {
      assert.ok(!description.includes(gameTitle), `${map.id} has the name of the place, not of the game`);
    }
  }
  // A place nobody has heard of shows the list of places.
  for (const wrongId of ["the-moon", "toString", "<script>"]) {
    const wrong = await callEndpoint(pageHandler, { method: "GET", query: { explore: wrongId }, address: newAddress() });
    assert.ok(wrong.text.includes("<title>Explore | "), wrongId);
    assert.ok(!wrong.text.includes('explore/<script>'));
  }
});

await check("a fishing trip is kept behind a short link, and only a trip that reads", async () => {
  freshStart("2026-12-21T12:00:00.000Z", false);
  const code = "1-1-8-2-0.3.2k-5.1.1o";
  const address = newAddress();
  const saved = await callEndpoint(scoreSaveHandler, { body: { trip: code }, address });
  assert.equal(saved.status, 200);
  assert.match(saved.body.id, /^[A-Za-z0-9]{7}$/);
  const again = await callEndpoint(scoreSaveHandler, { body: { trip: code }, address });
  assert.equal(again.body.id, saved.body.id, "the same trip keeps its link");
  const read = await callEndpoint(scoreReadHandler, { method: "GET", query: { id: saved.body.id }, address });
  assert.deepEqual(read.body, { game: "fishing", kind: "trip", trip: code, isHidden: false, revealsAt: null });
  const preview = await callEndpoint(pageHandler, { method: "GET", query: { score: saved.body.id }, address });
  assert.ok(preview.text.includes("Caught 4 fish in 8 minutes"));
  assert.ok(preview.text.includes(`https://corridors.uwuapps.org/s/${saved.body.id}`));
  assert.ok(preview.text.includes(`/api/score/picture?trip=${code}&amp;v=`));
  assert.ok(!/no leaderboard|just for fun/i.test(preview.text));
  for (const badTrip of ["<script>", "", "1-1-8-9-0.3.2k", { a: 1 }, 5]) {
    const refused = await callEndpoint(scoreSaveHandler, { body: { trip: badTrip }, address });
    assert.equal(refused.status, 400, JSON.stringify(badTrip));
  }
});

await check("scorePageReply and scoreCacheHeader around the reset", () => {
  const row = {
    game: "destinillion",
    summary: {
      kind: "flight", mode: "d", day: "2026-12-20", score: 500, ranked: true, checked: true, total: 1, set: null,
      turns: [{ isBonus: false, isRight: true, tier: "common", tierLabel: "Common", distance: 500 }],
    },
    hidden_parts: {
      turns: [
        {
          prompt: "Name a thing", kind: "weapon", answer: "Thing", ending: null, shareBasisPoints: 100, count: 1, players: 10,
          validCount: 3, commonIds: ["a"], rarerIds: [], exampleIds: [], rightAnswer: null, explanation: null, secretExtra: "no",
        },
      ],
    },
    hidden_until: "2026-12-21T17:00:00+00:00",
    digest: "nope",
  };
  const reset = Date.parse("2026-12-21T17:00:00.000Z");
  const before = scorePageReply(row, reset - 1);
  assert.equal(before.isHidden, true);
  assert.deepEqual(Object.keys(before.turns[0]).sort(), PUBLIC_FIELDS);
  assert.ok(!Object.hasOwn(before, "digest"));
  const at = scorePageReply(row, reset);
  assert.equal(at.isHidden, false);
  assert.equal(at.turns[0].prompt, "Name a thing");
  assert.ok(!Object.hasOwn(at.turns[0], "secretExtra"), "only the listed fields come through");
  assert.equal(scoreCacheHeader(before, reset - 1), "no-store");
  assert.equal(scoreCacheHeader(scorePageReply(row, reset - 1000), reset - 1000), "public, max-age=1, s-maxage=1");
  assert.equal(scoreCacheHeader(scorePageReply(row, reset - 90 * 1000), reset - 90 * 1000), "public, max-age=60, s-maxage=90");
  assert.equal(scoreCacheHeader(scorePageReply(row, reset - 5 * 3600 * 1000), reset - 5 * 3600 * 1000), "public, max-age=60, s-maxage=3600");
  assert.equal(scoreCacheHeader(at, reset), "public, max-age=3600, s-maxage=31536000, immutable");
  // A row with nothing held back never changes.
  const open = scorePageReply({ ...row, hidden_until: null }, 0);
  assert.equal(open.isHidden, false);
  assert.match(scoreCacheHeader(open, 0), /immutable/);
  // A kind this build does not know.
  assert.equal(scorePageReply({ ...row, summary: { kind: "other" } }, 0), null);
});

Date.now = realDateNow;

if (process.exitCode === 1) {
  console.log(`\n${passed} checks passed, some failed.`);
} else {
  console.log(`\n${passed} checks passed.`);
}
