// Request plumbing shared by every endpoint: input checks, rate limits and
// one shape for every reply.
//
// Success: 200 with the handler's object as JSON.
// Failure: the HttpError's status with { error: code, message? , ...extra }.

import { createHash } from "node:crypto";
import { configured, rpc, UpstreamError } from "./supabase.js";

export class HttpError extends Error {
  constructor(status, code, message, extra) {
    super(message ?? code);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

// Each browser generates a random key once and keeps it. It ties a game's
// submission to the browser that started it; it grants nothing else.
export function clientKey(value) {
  const key = typeof value === "string" ? value.trim() : "";
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(key)) throw new HttpError(400, "bad_client_key");
  return key;
}

export function uuid(value, code = "bad_id") {
  const id = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)) {
    throw new HttpError(400, code);
  }
  return id;
}

// The caller's address, hashed. Only a prefix of the hash is ever stored.
export function addressHash(req) {
  const forwarded = String(req.headers["x-forwarded-for"] ?? "").split(",")[0].trim();
  const ip = forwarded || req.socket?.remoteAddress || "unknown";
  return createHash("sha256").update(ip).digest("hex").slice(0, 20);
}

// At most `max` requests per window from one address, per `name`.
// `subject` limits by something other than the address, e.g. a username.
export async function limit(req, name, windowSeconds, max, subject) {
  const who = subject
    ? createHash("sha256").update(String(subject).toLowerCase()).digest("hex").slice(0, 20)
    : addressHash(req);
  const ok = await rpc("destinycorridors_hit", {
    p_bucket: `${name}:${who}`,
    p_window_seconds: windowSeconds,
    p_max: max,
  });
  if (ok === false) throw new HttpError(429, "slow_down", "Too many requests. Wait a few minutes and try again.");
}

function body(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string" && req.body) {
    try {
      return JSON.parse(req.body);
    } catch {
      throw new HttpError(400, "bad_json");
    }
  }
  return {};
}

// Wraps a handler, or a map of handlers by method:
//   endpoint("POST", fn)
//   endpoint({ GET: fn, POST: fn, DELETE: fn })
// Each handler gets { req, res, body, query } and returns an object to send
// as JSON. Anything not GET is never cached.
export function endpoint(methodOrMap, handler) {
  const handlers = typeof methodOrMap === "string" ? { [methodOrMap]: handler } : methodOrMap;
  const allowed = Object.keys(handlers).join(", ");

  return async (req, res) => {
    const run = handlers[req.method];
    if (!run) {
      res.setHeader("Allow", allowed);
      res.status(405).json({ error: "method_not_allowed" });
      return;
    }
    if (!configured()) {
      res.status(503).json({ error: "not_configured" });
      return;
    }
    if (req.method !== "GET") res.setHeader("Cache-Control", "no-store");

    try {
      const result = await run({ req, res, body: body(req), query: req.query ?? {} });
      if (!res.headersSent) res.status(200).json(result ?? {});
    } catch (err) {
      if (err instanceof HttpError) {
        res.status(err.status).json({
          error: err.code,
          message: err.message !== err.code ? err.message : undefined,
          ...err.extra,
        });
        return;
      }
      console.error(err);
      const upstream = err instanceof UpstreamError || err.name === "AbortError";
      res.status(upstream ? 502 : 500).json({ error: upstream ? "upstream" : "server" });
    }
  };
}

// Now and then, clear out old rate limit windows, sessions and games.
export function maybePrune() {
  if (Math.random() < 0.02) rpc("destinycorridors_prune", {}).catch(() => {});
}
