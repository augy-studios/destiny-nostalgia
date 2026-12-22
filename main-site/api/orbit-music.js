// GET /api/orbit-music: the tracks Destinillion can play in the background, as
// { tracks: [{ id, version, parts, gain, seconds }] }. While a yearly event is on,
// its songs are there too, with isEvent: true.
// GET /api/orbit-music?place=<slug>: the same for the Fishing pond in that place.
// GET /api/orbit-music?track=<id>&version=<version>&part=<number from 0>: one
// part of a track's MP3 as audio/mpeg. The parts in order are the whole file.
//
// Only tracks on those lists (api/_lib/orbit-music.js) can be had whole.
// Every other uploaded track is only ever heard 5 seconds at a time
// (GET /api/clip).
//
// A part never changes under its address, so it is kept at the edge and in
// the browser for a year.
//
// Errors are JSON: 405 for any method but GET, 404 for a track, version or
// part that isn't there, 502 when storage fails. This route is not built on
// endpoint() because that always answers JSON.

import { configured, UpstreamError } from "./_lib/supabase.js";
import { orbitTracks, pondTracks, readOrbitPart } from "./_lib/orbit-music.js";

const LIST_CACHE = "public, max-age=60, s-maxage=60";
const MISSING_CACHE = "public, s-maxage=60";
const LONG_CACHE = "public, max-age=31536000, s-maxage=31536000, immutable";

// Sends a JSON error with the given status and cache rule.
function sendError(response, status, code, cacheRule) {
  response.setHeader("Cache-Control", cacheRule);
  response.status(status).json({ error: code });
}

// The most keys an address has. Anything added to one would get past the edge
// cache and be read from storage again each time.
const PART_KEYS = ["track", "version", "part"];

// Whether an address has these keys and no others.
function hasOnlyKeys(query, keys) {
  return Object.keys(query).every((key) => {
    return keys.includes(key);
  });
}

// Sends the list, or the part the address asks for.
async function answer(response, query) {
  if (query.place !== undefined) {
    let tracks = null;
    if (typeof query.place === "string" && hasOnlyKeys(query, ["place"])) {
      tracks = await pondTracks(query.place);
    }
    if (tracks === null) {
      sendError(response, 404, "not_found", MISSING_CACHE);
      return;
    }
    response.setHeader("Cache-Control", LIST_CACHE);
    response.status(200).json({ tracks });
    return;
  }
  if (!hasOnlyKeys(query, PART_KEYS)) {
    sendError(response, 404, "not_found", MISSING_CACHE);
    return;
  }
  if (query.track === undefined) {
    const tracks = await orbitTracks();
    response.setHeader("Cache-Control", LIST_CACHE);
    response.status(200).json({ tracks });
    return;
  }
  let bytes = null;
  if (typeof query.part === "string" && /^(0|[1-9]\d{0,2})$/.test(query.part)) {
    bytes = await readOrbitPart(query.track, query.version, Number(query.part));
  }
  if (bytes === null) {
    sendError(response, 404, "not_found", MISSING_CACHE);
    return;
  }
  response.setHeader("Content-Type", "audio/mpeg");
  response.setHeader("Content-Length", String(bytes.length));
  response.setHeader("Cache-Control", LONG_CACHE);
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
  try {
    await answer(response, query);
  } catch (error) {
    if (response.headersSent) {
      return;
    }
    console.error(error);
    // A dropped connection to storage is a TypeError from fetch.
    if (error instanceof UpstreamError || error.name === "AbortError" || error instanceof TypeError) {
      sendError(response, 502, "upstream", "no-store");
      return;
    }
    sendError(response, 500, "server", "no-store");
  }
}
