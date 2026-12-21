// Request plumbing shared by every endpoint: input checks, rate limits and
// one shape for every reply.
//
// Success: 200 with the handler's object as JSON.
// Failure: the HttpError's status with { error: code, message? , ...extra }.

import { createHash } from "node:crypto";
import { configured, callRemoteProcedure, UpstreamError } from "./supabase.js";

// An error a handler throws on purpose. `endpoint` turns it into a reply with
// this status and { error: code, message?, ...extra }.
export class HttpError extends Error {
  constructor(status, code, message, extra) {
    let errorMessage = message;
    if (errorMessage === null || errorMessage === undefined) {
      errorMessage = code;
    }
    super(errorMessage);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

// Each browser generates a random key once and keeps it. It ties a game's
// submission to the browser that started it; it grants nothing else.
// Returns the trimmed key, or throws a 400 when it is not the expected shape.
export function clientKey(value) {
  let key = "";
  if (typeof value === "string") {
    key = value.trim();
  }
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(key)) {
    throw new HttpError(400, "bad_client_key");
  }
  return key;
}

// A lower-case, trimmed uuid, or a 400 with the given error code.
export function uuid(value, code = "bad_id") {
  let id = "";
  if (typeof value === "string") {
    id = value.trim().toLowerCase();
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)) {
    throw new HttpError(400, code);
  }
  return id;
}

// Turns a query value into a whole number between `lowest` and `highest`.
// A missing value, zero or something that is not a number becomes `fallback`
// first (so the fallback is then also held to the range).
export function numberInRange(value, fallback, lowest, highest) {
  let number = Math.floor(Number(value));
  if (!number) {
    number = fallback;
  }
  return Math.min(highest, Math.max(lowest, number));
}

// The caller's address, hashed. Only a prefix of the hash is ever stored.
export function addressHash(request) {
  let forwardedHeader = request.headers["x-forwarded-for"];
  if (forwardedHeader === null || forwardedHeader === undefined) {
    forwardedHeader = "";
  }
  const forwardedAddress = String(forwardedHeader).split(",")[0].trim();
  let address = forwardedAddress;
  if (!address) {
    if (request.socket && request.socket.remoteAddress) {
      address = request.socket.remoteAddress;
    } else {
      address = "unknown";
    }
  }
  return createHash("sha256").update(address).digest("hex").slice(0, 20);
}

// At most `maxRequests` requests per window from one address, per `name`.
// `subject` limits by something other than the address, e.g. a username.
// Throws a 429 when the limit is passed.
export async function limit(request, name, windowSeconds, maxRequests, subject) {
  let who;
  if (subject) {
    who = createHash("sha256").update(String(subject).toLowerCase()).digest("hex").slice(0, 20);
  } else {
    who = addressHash(request);
  }
  const isAllowed = await callRemoteProcedure("destinycorridors_hit", {
    p_bucket: `${name}:${who}`,
    p_window_seconds: windowSeconds,
    p_max: maxRequests,
  });
  if (isAllowed === false) {
    throw new HttpError(429, "slow_down", "Too many requests. Give it a few minutes and try again.");
  }
}

// The request body as an object: already parsed, or parsed from text.
// An empty body is {}. Throws a 400 when the text is not JSON.
function readBody(request) {
  if (request.body && typeof request.body === "object") {
    return request.body;
  }
  if (typeof request.body === "string" && request.body) {
    try {
      return JSON.parse(request.body);
    } catch (error) {
      throw new HttpError(400, "bad_json");
    }
  }
  return {};
}

// Wraps a handler, or a map of handlers by method:
//   endpoint("POST", handler)
//   endpoint({ GET: handler, POST: handler, DELETE: handler })
// Each handler gets { request, response, body, query } and returns an object
// to send as JSON. Anything not GET is never cached.
export function endpoint(methodOrMap, handler) {
  let handlers;
  if (typeof methodOrMap === "string") {
    handlers = { [methodOrMap]: handler };
  } else {
    handlers = methodOrMap;
  }
  const allowedMethods = Object.keys(handlers).join(", ");

  return async (request, response) => {
    const runHandler = handlers[request.method];
    if (!runHandler) {
      response.setHeader("Allow", allowedMethods);
      response.status(405).json({ error: "method_not_allowed" });
      return;
    }
    if (!configured()) {
      response.status(503).json({ error: "not_configured" });
      return;
    }
    if (request.method !== "GET") {
      response.setHeader("Cache-Control", "no-store");
    }

    try {
      let query = request.query;
      if (query === null || query === undefined) {
        query = {};
      }
      const result = await runHandler({ request, response, body: readBody(request), query });
      if (!response.headersSent) {
        let reply = result;
        if (reply === null || reply === undefined) {
          reply = {};
        }
        response.status(200).json(reply);
      }
    } catch (error) {
      if (error instanceof HttpError) {
        let visibleMessage;
        if (error.message !== error.code) {
          visibleMessage = error.message;
        }
        response.status(error.status).json({
          error: error.code,
          message: visibleMessage,
          ...error.extra,
        });
        return;
      }
      console.error(error);
      const isUpstreamFailure = error instanceof UpstreamError || error.name === "AbortError";
      if (isUpstreamFailure) {
        response.status(502).json({ error: "upstream" });
      } else {
        response.status(500).json({ error: "server" });
      }
    }
  };
}

// Now and then (about one call in fifty), clear out old rate limit windows,
// sessions and games.
export function maybePrune() {
  if (Math.random() < 0.02) {
    callRemoteProcedure("destinycorridors_prune", {}).catch(() => {
      // Housekeeping only: a failure here must never break the request.
      return undefined;
    });
  }
}
