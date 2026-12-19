// Sharing: seeds and replays. A seed is copied as text. A replay becomes a
// short link, /?r=<7 characters>, when the server can keep it, and otherwise a
// long link that carries the whole log in its address and so works offline:
//   /?watch=<packed log>&seed=<seed>&game=<id>&ctx=<packed context>

import { call } from "../api.js";
import { copyText, shareOrCopy, toast } from "../ui.js";
import { getGame } from "../games/index.js";
import { packJson, packLog, unpackJson, unpackLog } from "./record.js";
import { parseSeed } from "./seed.js";

// Copies a seed for pasting somewhere else.
export async function copySeed(seed) {
  const text = typeof seed === "string" ? seed : seed?.text;
  const ok = text ? await copyText(text) : false;
  toast(ok ? "Seed copied." : "Could not copy the seed.", { kind: ok ? "ok" : "error" });
  return ok;
}

// Checks a pasted seed. Returns { ok: true, seed } or { ok: false, message }.
// Pass the game's definition to also check the seed is for that game.
export function readSeedInput(text, def) {
  if (!String(text ?? "").trim()) return { ok: false, message: "Paste a seed first." };
  const seed = parseSeed(String(text));
  if (!seed) return { ok: false, message: "That is not a seed. A seed looks like AB-CDFG-HJKL." };
  if (def && seed.code !== def.code) return { ok: false, message: "That seed is for a different game." };
  return { ok: true, seed };
}

export async function longReplayLink({ game, seed, context, log }) {
  const url = new URL("/", location.origin);
  url.searchParams.set("watch", await packLog(log));
  url.searchParams.set("seed", typeof seed === "string" ? seed : seed.text);
  url.searchParams.set("game", game);
  if (context && Object.keys(context).length) url.searchParams.set("ctx", await packJson(context));
  return url.toString();
}

// The best link there is right now: short when the server takes it, long
// otherwise. Returns { url, short }.
export async function replayLink({ game, seed, context = {}, log }) {
  const seedText = typeof seed === "string" ? seed : seed.text;
  try {
    const packed = await packLog(log);
    const { id } = await call("POST", "/api/replay/save", { game, seed: seedText, context, packed });
    return { url: new URL(`/?r=${id}`, location.origin).toString(), short: true };
  } catch {
    return { url: await longReplayLink({ game, seed: seedText, context, log }), short: false };
  }
}

// Shares a replay with the system share sheet, or copies the link.
export async function shareReplay({ game, seed, context, log, title }) {
  const { url, short } = await replayLink({ game, seed, context, log });
  const name = title ?? getGame(game)?.title ?? "a game";
  const result = await shareOrCopy({ title: `Destiny Corridors Trivia: ${name}`, text: `Watch this ${name} game.`, url });
  if (result === "copied") toast(short ? "Replay link copied." : "Replay link copied. It is long because you are offline.", { kind: "ok" });
  else if (result === "failed") toast("Could not share the replay.", { kind: "error" });
  return { url, short, result };
}

// Reads a page address for a replay. Returns null if there is none, or a
// description for openReplayLink: { kind: "short", id } or
// { kind: "long", watch, seed, game, ctx }.
export function readReplayLink(params) {
  const p = params instanceof URLSearchParams ? params : new URLSearchParams(String(params ?? ""));
  const id = p.get("r");
  if (id) return /^[A-Za-z0-9]{7}$/.test(id) ? { kind: "short", id } : { kind: "damaged" };
  if (p.has("watch")) {
    return { kind: "long", watch: p.get("watch"), seed: p.get("seed"), game: p.get("game"), ctx: p.get("ctx") };
  }
  return null;
}

// Turns what readReplayLink found into { game, seed, context, log }, or
// { error: text } when it cannot be played.
export async function resolveReplayLink(link) {
  if (!link || link.kind === "damaged") return { error: "That replay link is damaged or incomplete, so it cannot be played back." };
  let raw = link;
  if (link.kind === "short") {
    try {
      const data = await call("GET", `/api/replay?id=${encodeURIComponent(link.id)}`);
      raw = { watch: data.packed, seed: data.seed, game: data.game, context: data.context ?? {} };
    } catch (err) {
      if (err.code === "offline") return { error: "That replay needs a connection to open." };
      if (err.status === 404) return { error: "That replay could not be found." };
      return { error: "That replay did not load. Try again in a moment." };
    }
  }
  const seed = parseSeed(raw.seed ?? "");
  const log = await unpackLog(raw.watch);
  let context = raw.context;
  if (context === undefined) context = raw.ctx ? await unpackJson(raw.ctx) : {};
  if (!seed || !log || !raw.game || !context || typeof context !== "object" || Array.isArray(context)) {
    return { error: "That replay link is damaged or incomplete, so it cannot be played back." };
  }
  return { game: raw.game, seed: seed.text, context, log };
}
