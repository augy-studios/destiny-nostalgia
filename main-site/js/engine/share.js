// Sharing: seeds, replays and scores. A seed is copied as text. A replay
// becomes a short link, /?r=<7 characters>, when the server can keep it, and
// otherwise a long link that carries the whole log in its address and so
// works offline:
//   /?watch=<packed log>&seed=<seed>&game=<id>&ctx=<packed context>
// "Share my score" is always a short link, /s/<7 characters>, to the score
// page (js/engine/score-view.js); with no short link there is nothing to
// share, so it says so.

import { ApiError, call, clientKey, errorText } from "../api.js";
import { copyText, shareOrCopy, toast } from "../ui.js";
import { getGame, sharedContext } from "../games/index.js";
import { dayOf } from "../games/destinillion.js";
import { packJson, packLog, unpackJson, unpackLog } from "./record.js";
import { scoreShareMessage } from "./score-message.js";
import { parseSeed } from "./seed.js";

// Copies a seed for pasting somewhere else. Takes seed text or a parsed seed
// object, shows a message saying whether it worked, and returns whether it did.
export async function copySeed(seed) {
  let text;
  if (typeof seed === "string") {
    text = seed;
  } else if (seed !== null && seed !== undefined) {
    text = seed.text;
  }
  let wasCopied = false;
  if (text) {
    wasCopied = await copyText(text);
  }
  if (wasCopied) {
    toast("Seed copied.", { kind: "ok" });
  } else {
    toast("Couldn't copy the seed.", { kind: "error" });
  }
  return wasCopied;
}

// Checks a pasted seed. Returns { ok: true, seed } or { ok: false, message }.
// Pass the game's definition to also check the seed is for that game.
export function readSeedInput(text, definition) {
  let typedText = text;
  if (typedText === null || typedText === undefined) {
    typedText = "";
  }
  if (!String(typedText).trim()) {
    return { ok: false, message: "Paste a seed first." };
  }
  const seed = parseSeed(String(text));
  if (!seed) {
    return { ok: false, message: "That doesn't look like a seed. A seed looks like AB-CDFG-HJKL." };
  }
  if (definition && seed.code !== definition.code) {
    return { ok: false, message: "That seed is for a different game." };
  }
  return { ok: true, seed };
}

// A replay link that carries the whole log in its address, so it works with
// no connection. `context` (the game's extra setup data) is only added when it
// has something in it, and never with a co-op party's names (sharedContext).
export async function longReplayLink({ game, seed, context: fullContext, log }) {
  const context = sharedContext(getGame(game), fullContext);
  const url = new URL("/", location.origin);
  url.searchParams.set("watch", await packLog(log));
  let seedText = seed;
  if (typeof seed !== "string") {
    seedText = seed.text;
  }
  url.searchParams.set("seed", seedText);
  url.searchParams.set("game", game);
  if (context && Object.keys(context).length) {
    url.searchParams.set("ctx", await packJson(context));
  }
  return url.toString();
}

// The best link there is right now: short when the server takes it, long
// otherwise. Returns { url, short }. A co-op party's names never go to the
// server (sharedContext).
export async function replayLink({ game, seed, context: fullContext = {}, log }) {
  const context = sharedContext(getGame(game), fullContext);
  let seedText = seed;
  if (typeof seed !== "string") {
    seedText = seed.text;
  }
  try {
    const packed = await packLog(log);
    const { id } = await call("POST", "/api/replay/save", { game, seed: seedText, context, packed });
    return { url: new URL(`/?r=${id}`, location.origin).toString(), short: true };
  } catch {
    return { url: await longReplayLink({ game, seed: seedText, context, log }), short: false };
  }
}

// Shares a replay with the system share sheet, or copies the link, and tells
// the player what happened.
export async function shareReplay({ game, seed, context, log, title }) {
  const { url, short } = await replayLink({ game, seed, context, log });
  let name = title;
  if (name === null || name === undefined) {
    const gameDefinition = getGame(game);
    if (gameDefinition !== null && gameDefinition !== undefined) {
      name = gameDefinition.title;
    }
    if (name === null || name === undefined) {
      name = "a game";
    }
  }
  const result = await shareOrCopy({ title: `Destiny Corridors Trivia: ${name}`, text: `Watch this ${name} game.`, url });
  if (result === "copied") {
    if (short) {
      toast("Replay link copied.", { kind: "ok" });
    } else {
      toast("Replay link copied. It's a long one because you're offline.", { kind: "ok" });
    }
  } else if (result === "failed") {
    toast("Couldn't share the replay.", { kind: "error" });
  }
  return { url, short, result };
}

// Reads a page address for a replay. Returns null if there is none, or a
// description for openReplayLink: { kind: "short", id } or
// { kind: "long", watch, seed, game, packedContext } (packedContext is the
// text of the `ctx` query parameter, which keeps its short name in links).
export function readReplayLink(queryParameters) {
  let searchParams = queryParameters;
  if (!(queryParameters instanceof URLSearchParams)) {
    let queryText = queryParameters;
    if (queryText === null || queryText === undefined) {
      queryText = "";
    }
    searchParams = new URLSearchParams(String(queryText));
  }
  const id = searchParams.get("r");
  if (id) {
    if (/^[A-Za-z0-9]{7}$/.test(id)) {
      return { kind: "short", id };
    }
    return { kind: "damaged" };
  }
  if (searchParams.has("watch")) {
    return {
      kind: "long",
      watch: searchParams.get("watch"),
      seed: searchParams.get("seed"),
      game: searchParams.get("game"),
      packedContext: searchParams.get("ctx"),
    };
  }
  return null;
}

// Turns what readReplayLink found into { game, seed, context, log }, or
// { error: text } when it cannot be played. A short link is fetched from the
// server first; a long one already holds everything.
export async function resolveReplayLink(link) {
  if (!link || link.kind === "damaged") {
    return { error: "That replay link looks broken or cut off, so we can't play it." };
  }
  let raw = link;
  if (link.kind === "short") {
    try {
      const data = await call("GET", `/api/replay?id=${encodeURIComponent(link.id)}`);
      let savedContext = data.context;
      if (savedContext === null || savedContext === undefined) {
        savedContext = {};
      }
      raw = { watch: data.packed, seed: data.seed, game: data.game, context: savedContext };
    } catch (error) {
      if (error.code === "offline") {
        return { error: "You need a connection to open that replay." };
      }
      if (error.status === 404) {
        return { error: "We couldn't find that replay." };
      }
      return { error: "That replay didn't load. Give it another go in a moment." };
    }
  }
  let seedInput = raw.seed;
  if (seedInput === null || seedInput === undefined) {
    seedInput = "";
  }
  const seed = parseSeed(seedInput);
  const log = await unpackLog(raw.watch);
  let context = raw.context;
  if (context === undefined) {
    if (raw.packedContext) {
      context = await unpackJson(raw.packedContext);
    } else {
      context = {};
    }
  }
  if (!seed || !log || !raw.game || !context || typeof context !== "object" || Array.isArray(context)) {
    return { error: "That replay link looks broken or cut off, so we can't play it." };
  }
  return { game: raw.game, seed: seed.text, context, log };
}

// The score links already made, by finished result: the promise of { url },
// so pressing Share my score again reuses the link. A failed promise is
// dropped so it can be tried again.
const scoreLinks = new WeakMap();

// The short link to a finished game's score page: { url }. Kept per result,
// so pressing the button again reuses it. A game the server finished is
// shared by its game id and this browser's key (the server works the page
// out from its own row); a game it never saw (offline, a party) is sent the
// way a replay is, and its page says it was not checked. A co-op party's
// names are left out of what is sent (sharedContext). Throws an ApiError
// with a message fit to show.
export function scoreLink(run, result) {
  if (scoreLinks.has(result)) {
    return scoreLinks.get(result);
  }
  const linkPromise = makeScoreLink(run, result);
  scoreLinks.set(result, linkPromise);
  linkPromise.catch(() => {
    scoreLinks.delete(result);
  });
  return linkPromise;
}

// Asks the server for the link (see scoreLink).
async function makeScoreLink(run, result) {
  let body = null;
  if (run.ticket && result.verified) {
    body = { game_id: run.ticket.game_id, client_key: clientKey() };
  } else if (run.ticket) {
    throw new ApiError(0, "not_sent", "Your score hasn't reached our server yet, so we can't make a link for it.");
  } else {
    body = { game: run.definition.id, seed: run.seed.text, context: sharedContext(run.definition, run.context), packed: result.packed };
  }
  const { id } = await call("POST", "/api/score/save", body);
  return { url: new URL(`/s/${id}`, location.origin).toString() };
}

// Shares a finished game's score link with the share sheet, or copies it,
// and says what happened. The words are the score and what the link opens
// (js/engine/score-message.js). If the link can't be made it says so and
// shares nothing: there is no text fallback.
export async function shareScoreLink({ run, result }) {
  let link = null;
  try {
    link = await scoreLink(run, result);
  } catch (error) {
    if (error.code === "offline") {
      toast("You need a connection to make a link for your score.", { kind: "error" });
    } else if (error.code === "not_sent") {
      toast(error.message, { kind: "error" });
    } else {
      toast(errorText(error, "We couldn't make a link for your score. Give it another go in a moment."), { kind: "error" });
    }
    return null;
  }
  let day = null;
  if (run.context !== null && run.context !== undefined && typeof run.context.d === "string") {
    day = run.context.d;
  } else if (typeof run.day === "string") {
    day = run.day;
  }
  const message = scoreShareMessage({ definition: run.definition, score: result.score, day: day, today: dayOf(Date.now()) });
  const outcome = await shareOrCopy({ title: `Destiny Corridors Trivia: ${run.definition.title}`, text: message, url: link.url });
  if (outcome === "copied") {
    toast("Link copied. Paste it wherever you like.", { kind: "ok" });
  } else if (outcome === "failed") {
    toast("Couldn't copy the link. Give it another go.", { kind: "error" });
  }
  return { url: link.url, outcome: outcome };
}
