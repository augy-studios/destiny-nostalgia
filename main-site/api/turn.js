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

const TTL_SECONDS = 4 * 60 * 60; // longer than the longest party
const CF_TIMEOUT_MS = 4000; // the client gives up at 5 s
const CF_URL = (id) =>
  `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(id)}/credentials/generate-ice-servers`;

function extraOrigins() {
  return (process.env.TURN_ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

// Same site always; extra origins only if listed. This stops other websites,
// not scripts: a script can send any Origin. The rate limits stop those.
function checkOrigin(req) {
  const origin = String(req.headers.origin || "");
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "");
  let originHost = "";
  try {
    originHost = new URL(origin).host;
  } catch {
    // No Origin, or not a URL: not the same site.
  }
  if (host && originHost === host) return { ok: true, cross: false, origin };
  if (origin && extraOrigins().includes(origin)) return { ok: true, cross: true, origin };
  return { ok: false };
}

// Only `urls`, `username` and `credential` go to the browser, and only for
// stun:, turn: and turns: URLs.
function cleanIceServers(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const server of list) {
    if (!server || typeof server !== "object") continue;
    const urls = [].concat(server.urls).filter((u) => typeof u === "string" && /^(stun|turns?):/.test(u));
    if (!urls.length) continue;
    const entry = { urls };
    if (typeof server.username === "string") entry.username = server.username;
    if (typeof server.credential === "string") entry.credential = server.credential;
    out.push(entry);
  }
  return out;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Vary", "Origin");

  const check = checkOrigin(req);
  if (!check.ok) return res.status(403).json({ error: "forbidden" });

  // CORS only for listed extra origins.
  if (check.cross) {
    res.setHeader("Access-Control-Allow-Origin", check.origin);
    if (req.method === "OPTIONS") {
      res.setHeader("Access-Control-Allow-Methods", "POST");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      res.setHeader("Access-Control-Max-Age", "86400");
      return res.status(204).end();
    }
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "method_not_allowed" });
  }

  const { CF_TURN_KEY_ID, CF_TURN_API_TOKEN, TURN_DISABLED } = process.env;
  if (TURN_DISABLED || !CF_TURN_KEY_ID || !CF_TURN_API_TOKEN) {
    return res.status(503).json({ error: "unavailable" });
  }

  // Second guard behind the firewall rule. If the limiter itself cannot be
  // reached, the firewall rule is all there is; the relay still answers.
  if (configured()) {
    try {
      await limit(req, "turn", 60, 30);
    } catch (err) {
      if (err instanceof HttpError && err.status === 429) return res.status(429).json({ error: "slow_down" });
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CF_TIMEOUT_MS);
  try {
    const r = await fetch(CF_URL(CF_TURN_KEY_ID), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${CF_TURN_API_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ttl: TTL_SECONDS }),
      signal: controller.signal,
    });
    if (!r.ok) return res.status(502).json({ error: "upstream" });
    const data = await r.json();
    const iceServers = cleanIceServers(data?.iceServers);
    if (!iceServers.length) return res.status(502).json({ error: "upstream" });
    return res.status(200).json({ iceServers, ttl: TTL_SECONDS });
  } catch {
    return res.status(502).json({ error: "upstream" });
  } finally {
    clearTimeout(timer);
  }
}
