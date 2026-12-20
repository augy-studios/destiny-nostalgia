// Short-lived Cloudflare TURN credentials for the party lobby's relay
// fallback (docs/CFTURN-p2p-spec.md). A guest calls this only after its
// direct STUN attempt came back unreachable, and the list it returns is the
// only place a turn: URL ever reaches the browser.
//
// POST only, same site only (plus TURN_ALLOWED_ORIGINS, if set). Every
// failure is a plain status code: the client then behaves exactly as the
// STUN-only build did. CF_TURN_API_TOKEN never leaves this function.
//
// Env: CF_TURN_KEY_ID and CF_TURN_API_TOKEN (required, or this answers 503),
// TURN_ALLOWED_ORIGINS (optional, comma separated), TURN_DISABLED (any value
// switches the relay off after a redeploy).
//
// Abuse guard: a Vercel Firewall rule (30 a minute per IP on /api/turn), and
// the same limit again through the site's own Supabase rate limiter, so the
// endpoint is not open when the firewall rule is missing.

import { configured } from "./_lib/supabase.js";
import { limit, HttpError } from "./_lib/http.js";

const TIME_TO_LIVE_SECONDS = 4 * 60 * 60; // longer than the longest party
const CLOUDFLARE_TIMEOUT_MILLISECONDS = 4000; // the client gives up at 5 s

// The Cloudflare address that hands out ICE servers for one key id.
function cloudflareUrl(keyId) {
  return `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(keyId)}/credentials/generate-ice-servers`;
}

// The extra origins listed in TURN_ALLOWED_ORIGINS, as a clean list.
function extraOrigins() {
  let listedOrigins = process.env.TURN_ALLOWED_ORIGINS;
  if (!listedOrigins) {
    listedOrigins = "";
  }
  return listedOrigins
    .split(",")
    .map((origin) => {
      return origin.trim();
    })
    .filter(Boolean);
}

// One request header as text, or "" when it is missing or empty.
function headerText(request, headerName) {
  const value = request.headers[headerName];
  if (!value) {
    return "";
  }
  return String(value);
}

// Same site always; extra origins only if listed. This stops other websites,
// not scripts: a script can send any Origin. The rate limits stop those.
function checkOrigin(request) {
  const origin = headerText(request, "origin");
  let host = headerText(request, "x-forwarded-host");
  if (!host) {
    host = headerText(request, "host");
  }
  let originHost = "";
  try {
    originHost = new URL(origin).host;
  } catch (error) {
    // No Origin, or not a URL: not the same site.
  }
  if (host && originHost === host) {
    return { ok: true, cross: false, origin };
  }
  if (origin && extraOrigins().includes(origin)) {
    return { ok: true, cross: true, origin };
  }
  return { ok: false };
}

// Only `urls`, `username` and `credential` go to the browser, and only for
// stun:, turn: and turns: URLs.
function cleanIceServers(servers) {
  if (!Array.isArray(servers)) {
    return [];
  }
  const cleanedServers = [];
  for (const server of servers) {
    if (!server || typeof server !== "object") {
      continue;
    }
    const urls = [].concat(server.urls).filter((url) => {
      return typeof url === "string" && /^(stun|turns?):/.test(url);
    });
    if (!urls.length) {
      continue;
    }
    const entry = { urls };
    if (typeof server.username === "string") {
      entry.username = server.username;
    }
    if (typeof server.credential === "string") {
      entry.credential = server.credential;
    }
    cleanedServers.push(entry);
  }
  return cleanedServers;
}

// Answers a POST with fresh ICE servers (STUN plus a TURN relay), or with a
// plain status code when the relay is off, busy or unreachable.
export default async function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("Vary", "Origin");

  const originCheck = checkOrigin(request);
  if (!originCheck.ok) {
    return response.status(403).json({ error: "forbidden" });
  }

  // CORS only for listed extra origins.
  if (originCheck.cross) {
    response.setHeader("Access-Control-Allow-Origin", originCheck.origin);
    if (request.method === "OPTIONS") {
      response.setHeader("Access-Control-Allow-Methods", "POST");
      response.setHeader("Access-Control-Allow-Headers", "Content-Type");
      response.setHeader("Access-Control-Max-Age", "86400");
      return response.status(204).end();
    }
  }
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return response.status(405).json({ error: "method_not_allowed" });
  }

  const { CF_TURN_KEY_ID, CF_TURN_API_TOKEN, TURN_DISABLED } = process.env;
  if (TURN_DISABLED || !CF_TURN_KEY_ID || !CF_TURN_API_TOKEN) {
    return response.status(503).json({ error: "unavailable" });
  }

  // Second guard behind the firewall rule. If the limiter itself cannot be
  // reached, the firewall rule is all there is; the relay still answers.
  if (configured()) {
    try {
      await limit(request, "turn", 60, 30);
    } catch (error) {
      if (error instanceof HttpError && error.status === 429) {
        return response.status(429).json({ error: "slow_down" });
      }
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, CLOUDFLARE_TIMEOUT_MILLISECONDS);
  try {
    const cloudflareResponse = await fetch(cloudflareUrl(CF_TURN_KEY_ID), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${CF_TURN_API_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ttl: TIME_TO_LIVE_SECONDS }),
      signal: controller.signal,
    });
    if (!cloudflareResponse.ok) {
      return response.status(502).json({ error: "upstream" });
    }
    const data = await cloudflareResponse.json();
    let rawIceServers;
    if (data) {
      rawIceServers = data.iceServers;
    }
    const iceServers = cleanIceServers(rawIceServers);
    if (!iceServers.length) {
      return response.status(502).json({ error: "upstream" });
    }
    return response.status(200).json({ iceServers, ttl: TIME_TO_LIVE_SECONDS });
  } catch (error) {
    return response.status(502).json({ error: "upstream" });
  } finally {
    clearTimeout(timer);
  }
}
