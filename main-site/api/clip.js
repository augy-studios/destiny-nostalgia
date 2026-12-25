// GET /api/clip?preview=<track id>&version=<version>: 30 seconds of an uploaded
// track, for the info base (api/soundtrack.js gives the versions).
//
// GET /api/clip?jukebox=1: the 20 seconds that the jukebox of the Destiny 1 Tower
// plays in Explore. Its address stays the same when the song is uploaded again,
// so it is kept for an hour only.
//
// GET /api/clip?token=<clip token>: sends about 5 seconds of a soundtrack as
// audio/mpeg. The token is made by this server when it hands out a game
// (api/_lib/clip-token.js), so a page can only play the clips its game holds,
// never a whole track, and nothing in the reply says which track it is.
//
// The same token always gives the same sound, so a clip is kept at the edge
// and in the browser for a year.
//
// Errors are JSON: 405 for any method but GET, 400 without a token, 404 for a
// token that is not ours or a track that is gone, 502 when storage fails.
// This route is not built on endpoint() because that always answers JSON.

import { configured, UpstreamError } from "./_lib/supabase.js";
import { readClipToken } from "./_lib/clip-token.js";
import { versionOf } from "./_lib/orbit-music.js";
import { readClip, readJukebox, readPreview } from "./_lib/soundtrack.js";

const SHORT_CACHE = "public, s-maxage=300";
const HOUR_CACHE = "public, max-age=3600, s-maxage=3600";
const LONG_CACHE = "public, max-age=31536000, s-maxage=31536000, immutable";

// Sends a JSON error with the given status and cache rule.
function sendError(response, status, code, cacheRule) {
  response.setHeader("Cache-Control", cacheRule);
  response.status(status).json({ error: code });
}

// Finds a token's clip and sends it, or a 404.
async function sendClip(response, token) {
  const clip = readClipToken(token);
  if (clip === null) {
    sendError(response, 404, "not_found", SHORT_CACHE);
    return;
  }
  const bytes = await readClip(clip);
  if (bytes === null) {
    sendError(response, 404, "not_found", SHORT_CACHE);
    return;
  }
  sendSound(response, bytes);
}

// Finds a track's preview and sends it, or a 404.
async function sendPreview(response, trackId, version) {
  const bytes = await readPreview(trackId, (storagePath) => {
    return versionOf(storagePath) === version;
  });
  if (bytes === null) {
    sendError(response, 404, "not_found", SHORT_CACHE);
    return;
  }
  sendSound(response, bytes);
}

// Sends the jukebox's bit of its song, or a 404 while that isn't uploaded.
async function sendJukebox(response) {
  const bytes = await readJukebox();
  if (bytes === null) {
    sendError(response, 404, "not_found", SHORT_CACHE);
    return;
  }
  sendSound(response, bytes, HOUR_CACHE);
}

// Sends MP3 bytes. Most never change for their address, so they are kept long.
function sendSound(response, bytes, cacheRule = LONG_CACHE) {
  response.setHeader("Content-Type", "audio/mpeg");
  response.setHeader("Content-Length", String(bytes.length));
  response.setHeader("Cache-Control", cacheRule);
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
  response.setHeader("Content-Disposition", "inline");
  response.status(200).send(bytes);
}

export default async function handler(request, response) {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    sendError(response, 405, "method_not_allowed", "no-store");
    return;
  }
  if (!configured()) {
    sendError(response, 503, "not_configured", "no-store");
    return;
  }
  let query = request.query;
  if (query === null || query === undefined) {
    query = {};
  }
  const isPreview = typeof query.preview === "string" && typeof query.version === "string";
  const isJukebox = query.jukebox === "1" && Object.keys(query).length === 1;
  if (!isPreview && !isJukebox && (typeof query.token !== "string" || query.token === "")) {
    sendError(response, 400, "bad_request", "no-store");
    return;
  }
  try {
    if (isJukebox) {
      await sendJukebox(response);
    } else if (isPreview) {
      await sendPreview(response, query.preview, query.version);
    } else {
      await sendClip(response, query.token);
    }
  } catch (error) {
    if (response.headersSent) {
      return;
    }
    // A dropped connection to storage is a TypeError from fetch.
    if (error instanceof UpstreamError || error.name === "AbortError" || error instanceof TypeError) {
      console.error(error);
      sendError(response, 502, "upstream", "no-store");
      return;
    }
    console.error(error);
    sendError(response, 500, "server", "no-store");
  }
}
