// Tests for the server side of the Soundtrack game: clip references and
// playable starts, clip tokens, GET /api/clip and /api/admin/soundtrack. Run:
//
//   node scripts/test-soundtrack-api.mjs
//
// Everything runs in this process with fetch replaced by a small fake of
// Supabase, so nothing real is read or written. It needs ffmpeg: the MP3s are
// made here (steady and variable bit rate, with name tags at both ends), and
// each clip is decoded again to check it is the right 5 seconds.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.SUPABASE_URL = "http://supabase.test";
process.env.SUPABASE_SERVICE_KEY = "test-service-key-not-real-0123456789abcdef";
delete process.env.IMAGE_TOKEN_KEY;

const { clipReference, isClipReference, playableStarts, readClipReference } = await import("../main-site/js/games/soundtrack-clips.js");
const { TRACKS } = await import("../main-site/js/games/soundtrack-tracks.js");
const { clipToken, readClipToken } = await import("../main-site/api/_lib/clip-token.js");
const { contextForBrowser, contextFromBrowser, pictureToken, readPictureToken, readUploadHandle, uploadHandle } = await import("../main-site/api/_lib/picture-token.js");
const { JUKEBOX_SECONDS, JUKEBOX_TRACK, onlyFrames, previewStart, soundtrackFiles } = await import("../main-site/api/_lib/soundtrack.js");
const { soundtrackCatalogue } = await import("../main-site/api/_lib/soundtrack-additions.js");
const { hashToken } = await import("../main-site/api/_lib/auth.js");
const clipRoute = (await import("../main-site/api/clip.js")).default;
const orbitRoute = (await import("../main-site/api/orbit-music.js")).default;
const { gainFor, ORBIT_TRACKS, PART_BYTES } = await import("../main-site/api/_lib/orbit-music.js");
const { EXPLORE_MAPS } = await import("../main-site/js/explore/places.js");
const { placeSlug, placesOfTrack, POND_PLACES, pondTrackIds, nearbyPlaceSlugs, TRACK_PLACES } = await import("../main-site/js/games/soundtrack-places.js");
const { eventAt, EVENTS } = await import("../main-site/js/games/soundtrack-events.js");
const { PONDS } = await import("../main-site/js/fishing/fish-data.js");
const imageRoute = (await import("../main-site/api/image.js")).default;
const libraryRoute = (await import("../main-site/api/soundtrack.js")).default;
const adminRoute = (await import("../main-site/api/admin/soundtrack.js")).default;

const BUCKET = "destinycorridors-soundtrack";
const TABLE = "destinycorridors_soundtrack_files";
const ADDITIONS_TABLE = "destinycorridors_soundtrack_additions";
const TRACK = TRACKS[0].id;
const OTHER_TRACK = TRACKS[1].id;
const SECRET_TITLE = "Secret Track Title";

let checkCount = 0;

// Runs one named check and stops the whole run on the first failure.
async function check(name, run) {
  try {
    await run();
  } catch (error) {
    console.error(`FAILED: ${name}`);
    throw error;
  }
  checkCount += 1;
}

// ---------------------------------------------------------------------------
// Real MP3s, made with ffmpeg
// ---------------------------------------------------------------------------

const TONE_SECONDS = 20;

// The pitch of a test tone during one whole second.
function pitchAt(second) {
  return 300 + 60 * second;
}

// Runs ffmpeg and returns what it wrote to its output.
function runFfmpeg(options, input) {
  const result = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", ...options], { input, maxBuffer: 64 * 1024 * 1024 });
  if (result.error) {
    throw new Error("These tests need ffmpeg.");
  }
  assert.equal(result.status, 0, String(result.stderr));
  return result;
}

// An MP3 whose pitch changes every second, named in a tag at each end.
function makeMp3(encoderOptions) {
  const folder = mkdtempSync(join(tmpdir(), "soundtrack-test-"));
  try {
    const path = join(folder, "tone.mp3");
    runFfmpeg([
      "-f", "lavfi", "-i", `aevalsrc='0.4*sin(2*PI*(300+60*floor(t))*t)':s=44100:d=${TONE_SECONDS}`,
      "-ac", "2", ...encoderOptions, "-metadata", `title=${SECRET_TITLE}`, "-write_id3v1", "1", path,
    ]);
    return readFileSync(path);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

// Reads where each second of an MPEG 1 Layer III file starts, as the admin
// page does: { offsets, duration_ms }.
function readOffsets(bytes) {
  const bitRates = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
  let position = 0;
  if (bytes.subarray(0, 3).toString("latin1") === "ID3") {
    position = 10 + bytes[6] * 2097152 + bytes[7] * 16384 + bytes[8] * 128 + bytes[9];
  }
  const offsets = [];
  let frameCount = 0;
  while (position + 4 < bytes.length && bytes[position] === 0xff) {
    const bitRate = bitRates[bytes[position + 2] >> 4];
    const padding = (bytes[position + 2] >> 1) & 1;
    if ((frameCount * 1152) / 44100 >= offsets.length) {
      offsets.push(position);
    }
    position += Math.floor((144000 * bitRate) / 44100) + padding;
    frameCount += 1;
  }
  return { offsets, duration_ms: Math.round((frameCount * 1152000) / 44100) };
}

// Decodes MP3 bytes to one channel of samples between -1 and 1.
function decode(bytes) {
  const result = runFfmpeg(["-f", "mp3", "-i", "pipe:0", "-ac", "1", "-ar", "44100", "-f", "f32le", "pipe:1"], bytes);
  const samples = [];
  for (let position = 0; position + 4 <= result.stdout.length; position += 4) {
    samples.push(result.stdout.readFloatLE(position));
  }
  return samples;
}

// The pitch heard in the middle of one second of decoded sound.
function measurePitch(samples, second) {
  const from = Math.round((second + 0.3) * 44100);
  const to = Math.round((second + 0.7) * 44100);
  let crossings = 0;
  for (let index = from + 1; index < to; index += 1) {
    if (samples[index - 1] < 0 && samples[index] >= 0) {
      crossings += 1;
    }
  }
  return crossings / 0.4;
}

const recordings = {
  "steady bit rate": makeMp3(["-b:a", "192k"]),
  "variable bit rate": makeMp3(["-q:a", "2"]),
};

// ---------------------------------------------------------------------------
// A fake Supabase
// ---------------------------------------------------------------------------

const adminId = randomUUID();
const users = {
  "admin-session-token-0123456789": { id: adminId, username: "admin", display_name: "Admin", is_approved: true, is_admin: true },
  "writer-session-token-012345678": { id: randomUUID(), username: "writer", display_name: "Writer", is_approved: true, is_admin: false },
  "waiting-session-token-01234567": { id: randomUUID(), username: "waiting", display_name: "Waiting", is_approved: false, is_admin: true },
};
const ADMIN = { authorization: "Bearer admin-session-token-0123456789" };

const database = {
  additions: [], // the rows of what was added to the list
  hasAdditionsTable: true,
  failingKind: null, // a kind of addition that can't be written
  rows: new Map(),
  storage: new Map(),
  calls: [],
  hasTable: true,
  hasTick: true, // whether migration 018 has been run
  storageMode: "range",
};

// A JSON reply from the fake.
function jsonReply(status, value) {
  return new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json" } });
}

// The fake table: reads by track id (or all), upserts and deletes.
function answerTable(url, method, options) {
  if (!database.hasTable) {
    return jsonReply(404, { code: "PGRST205", message: `Could not find the table 'public.${TABLE}' in the schema cache` });
  }
  const isAboutTick = url.search.includes("is_in_game") || (method === "PATCH" && String(options.body).includes("is_in_game"));
  if (!database.hasTick && isAboutTick) {
    return jsonReply(400, { code: "42703", message: `column ${TABLE}.is_in_game does not exist` });
  }
  const filter = url.searchParams.get("track_id");
  let rows = [...database.rows.values()];
  if (url.searchParams.get("is_in_game") === "is.true") {
    rows = rows.filter((row) => { return row.is_in_game !== false; });
  }
  if (filter !== null) {
    const wanted = filter.replace(/^eq\./, "").replace(/^in\.\((.*)\)$/, "$1").split(",");
    rows = rows.filter((row) => { return wanted.includes(row.track_id); });
  }
  if (method === "DELETE") {
    for (const row of rows) {
      database.rows.delete(row.track_id);
    }
    return new Response(null, { status: 204 });
  }
  if (method === "POST") {
    assert.equal(url.searchParams.get("on_conflict"), "track_id");
    assert.match(options.headers.Prefer, /resolution=merge-duplicates/);
    const sent = JSON.parse(options.body);
    // The column starts true, and an upsert leaves columns it doesn't name alone.
    const row = { is_in_game: true, ...database.rows.get(sent.track_id), ...sent };
    database.rows.set(row.track_id, row);
    rows = [row];
  }
  if (method === "PATCH") {
    for (const row of rows) {
      Object.assign(row, JSON.parse(options.body));
    }
  }
  const fields = url.searchParams.get("select").split(",");
  return jsonReply(200, rows.map((row) => {
    return Object.fromEntries(fields.map((field) => {
      // "sound_start:offsets->0" is the first of the offsets under another name.
      const first = /^(\w+):(\w+)->0$/.exec(field);
      if (first !== null) {
        return [first[1], row[first[2]][0]];
      }
      return [field, row[field]];
    }));
  }));
}

// The fake table of what was added to the list: filters on equal columns,
// upserts and deletes.
function answerAdditions(url, method, options) {
  if (!database.hasAdditionsTable) {
    return jsonReply(404, { code: "PGRST205", message: `Could not find the table 'public.${ADDITIONS_TABLE}' in the schema cache` });
  }
  const matches = (row) => {
    return ["kind", "id", "track_id"].every((column) => {
      const filter = url.searchParams.get(column);
      return filter === null || filter === `eq.${row[column]}`;
    });
  };
  if (method === "DELETE") {
    assert.ok(url.searchParams.has("id") || url.searchParams.has("track_id"), "never without a filter");
    database.additions = database.additions.filter((row) => { return !matches(row); });
    return new Response(null, { status: 204 });
  }
  if (method === "POST") {
    assert.equal(url.searchParams.get("on_conflict"), "kind,id");
    const row = JSON.parse(options.body);
    if (database.failingKind === row.kind) {
      return jsonReply(500, { message: "broken" });
    }
    assert.equal(["track", "credit"].includes(row.kind), row.track_id !== null, "the table's own check");
    database.additions = database.additions.filter((other) => { return other.kind !== row.kind || other.id !== row.id; });
    database.additions.push(row);
    return new Response(null, { status: 201 });
  }
  return jsonReply(200, database.additions.filter(matches));
}

// The fake storage: signing, file details, reading (whole or in part) and
// deleting.
function answerStorage(url, method, options) {
  assert.match(options.headers.Authorization, /^Bearer test-service-key/);
  const signPrefix = `/storage/v1/object/upload/sign/${BUCKET}/`;
  if (url.pathname.startsWith(signPrefix)) {
    assert.equal(method, "POST");
    const path = url.pathname.slice(signPrefix.length);
    return jsonReply(200, { url: `/object/upload/sign/${BUCKET}/${path}?token=signed`, token: "signed" });
  }
  const readPrefix = `/storage/v1/object/sign/${BUCKET}/`;
  if (url.pathname.startsWith(readPrefix)) {
    assert.equal(method, "POST");
    assert.deepEqual(JSON.parse(options.body), { expiresIn: 3600 });
    return jsonReply(200, { signedURL: `/object/sign/${BUCKET}/${url.pathname.slice(readPrefix.length)}?token=read` });
  }
  const detailsPrefix = `/storage/v1/object/info/${BUCKET}/`;
  if (url.pathname.startsWith(detailsPrefix)) {
    const stored = database.storage.get(url.pathname.slice(detailsPrefix.length));
    if (stored === undefined) {
      return jsonReply(400, { statusCode: "404", error: "not_found", message: "Object not found" });
    }
    return jsonReply(200, { size: stored.length, content_type: "audio/mpeg" });
  }
  if (method === "DELETE") {
    assert.equal(url.pathname, `/storage/v1/object/${BUCKET}`);
    for (const path of JSON.parse(options.body).prefixes) {
      database.storage.delete(path);
    }
    return jsonReply(200, []);
  }
  if (database.storageMode === "broken") {
    return jsonReply(500, { error: "broken" });
  }
  if (database.storageMode === "offline") {
    throw new TypeError("fetch failed");
  }
  const path = url.pathname.replace(`/storage/v1/object/${BUCKET}/`, "");
  const stored = database.storage.get(path);
  if (stored === undefined) {
    return jsonReply(400, { statusCode: "404", error: "not_found" });
  }
  const headers = { "content-type": "audio/mpeg", etag: "\"upstream\"", "x-upstream-path": path };
  const [, first, last] = /^bytes=(\d+)-(\d+)$/.exec(options.headers.Range);
  if (database.storageMode === "whole") {
    return new Response(stored, { status: 200, headers });
  }
  const part = stored.subarray(Number(first), Number(last) + 1);
  headers["content-range"] = `bytes ${first}-${Number(first) + part.length - 1}/${stored.length}`;
  return new Response(part, { status: 206, headers });
}

globalThis.fetch = async (input, options = {}) => {
  const url = new URL(String(input));
  assert.equal(url.host, "supabase.test");
  let method = "GET";
  if (options.method) {
    method = options.method;
  }
  database.calls.push({ method, path: url.pathname, search: url.search });
  if (url.pathname === "/rest/v1/destinycorridors_sessions") {
    for (const token of Object.keys(users)) {
      if (url.searchParams.get("token_hash") === `eq.${hashToken(token)}`) {
        return jsonReply(200, [{ user: users[token] }]);
      }
    }
    return jsonReply(200, []);
  }
  if (url.pathname === `/rest/v1/${TABLE}`) {
    return answerTable(url, method, options);
  }
  if (url.pathname === `/rest/v1/${ADDITIONS_TABLE}`) {
    return answerAdditions(url, method, options);
  }
  if (url.pathname.startsWith("/storage/v1/")) {
    return answerStorage(url, method, options);
  }
  throw new Error(`unexpected request ${method} ${url.href}`);
};

// Calls a handler with a request and a response shaped like Vercel's.
async function callRoute(handler, { method = "GET", query = {}, headers = {}, body } = {}) {
  const request = { method, query, headers, body, socket: { remoteAddress: "198.51.100.9" } };
  const sent = { status: 200, headers: {}, body: null };
  const response = {
    headersSent: false,
    setHeader(name, value) {
      sent.headers[name.toLowerCase()] = String(value);
    },
    status(code) {
      sent.status = code;
      return response;
    },
    json(value) {
      sent.body = JSON.parse(JSON.stringify(value));
      response.headersSent = true;
    },
    send(value) {
      sent.body = value;
      response.headersSent = true;
    },
  };
  await handler(request, response);
  return sent;
}

// Runs something that logs an expected error, without the log.
async function quietly(run) {
  const logError = console.error;
  console.error = () => {
    return undefined;
  };
  try {
    return await run();
  } finally {
    console.error = logError;
  }
}

// Puts an uploaded track straight into the fake.
function addTrack(trackId, bytes, changes) {
  const path = `${trackId}/${randomUUID()}.mp3`;
  database.storage.set(path, bytes);
  database.rows.set(trackId, { track_id: trackId, storage_path: path, bytes: bytes.length, levels: [], ...readOffsets(bytes), ...changes });
  return path;
}

// Asks /api/clip for one clip.
function fetchClip(trackId, start) {
  return callRoute(clipRoute, { query: { token: clipToken(clipReference(trackId, start)) } });
}

// ---------------------------------------------------------------------------
// Clip references and playable starts
// ---------------------------------------------------------------------------

await check("clips: references have one spelling", () => {
  assert.equal(clipReference("destiny-2-12", 47), "destiny-2-12@47");
  assert.deepEqual(readClipReference("destiny-2-12@47"), { trackId: "destiny-2-12", start: 47 });
  assert.deepEqual(readClipReference("destiny-2-12@0"), { trackId: "destiny-2-12", start: 0 });
  for (const text of ["destiny-2-12", "destiny-2-12@", "destiny-2-12@047", "destiny-2-12@-1", "destiny-2-12@4.5", "a b@3", "A@3", "../a@3", "a@3\n", "a&b=c@3", "~abc", "", null, 5, `${"a".repeat(61)}@3`]) {
    assert.equal(isClipReference(text), false, String(text));
  }
  for (const track of TRACKS) {
    assert.ok(isClipReference(clipReference(track.id, 1234)), track.id);
  }
});

await check("clips: playable starts leave out the ends and the quiet parts", () => {
  assert.deepEqual(playableStarts({ duration_ms: 15000, levels: [] }), [3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(playableStarts({ duration_ms: 5900, levels: [] }), []);
  assert.deepEqual(playableStarts({ duration_ms: 6000, levels: [] }), [0, 1]);
  const halfSilent = [...Array(20).fill(-90), ...Array(20).fill(-20)];
  const starts = playableStarts({ duration_ms: 40000, levels: halfSilent });
  assert.equal(starts[0], 19);
  assert.equal(starts.at(-1), 34);
  assert.deepEqual(playableStarts({ duration_ms: 12000, levels: Array(12).fill(-70) }), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(playableStarts({ duration_ms: undefined }), []);
});

// ---------------------------------------------------------------------------
// Clip tokens
// ---------------------------------------------------------------------------

const PICTURE = "/common/destiny2_content/screenshots/1.jpg";

await check("tokens: the same clip gives the same token, and it says nothing", () => {
  const token = clipToken("destiny-2-12@47");
  assert.equal(clipToken("destiny-2-12@47"), token);
  assert.notEqual(clipToken("destiny-2-12@48"), token);
  assert.match(token, /^~[A-Za-z0-9_-]{40,400}$/);
  assert.equal(clipToken("destiny-2-12@4").length, clipToken(`${"a".repeat(60)}@99999`).length);
  assert.deepEqual(readClipToken(token), { trackId: "destiny-2-12", start: 47 });
  assert.equal(clipToken("nope"), null);
  let changedLast = "A";
  if (token.endsWith("A")) {
    changedLast = "B";
  }
  assert.equal(readClipToken(`${token.slice(0, -1)}${changedLast}`), null);
});

await check("tokens: picture and clip tokens never stand in for each other", async () => {
  const token = clipToken("destiny-2-12@47");
  assert.equal(readPictureToken(token), null);
  assert.equal(readUploadHandle(token), null);
  assert.equal(readClipToken(pictureToken(PICTURE)), null);
  assert.equal(readClipToken(uploadHandle(`${adminId}/${randomUUID()}.png`)), null);
  assert.equal((await callRoute(imageRoute, { query: { token } })).status, 404);
  assert.equal((await callRoute(clipRoute, { query: { token: pictureToken(PICTURE) } })).status, 404);
});

await check("tokens: a game may map pictures, clips or both", () => {
  const clipHook = {
    mapClips(context, convert) {
      return { ...context, clips: context.clips.map((clip) => { return convert(clip); }) };
    },
  };
  const bothHooks = {
    ...clipHook,
    mapPictures(context, convert) {
      return { ...context, picture: convert(context.picture) };
    },
  };
  const context = { picture: PICTURE, clips: ["destiny-2-12@47", "destiny-01@3"] };
  const forBrowser = contextForBrowser(bothHooks, context);
  assert.equal(JSON.stringify(forBrowser).includes("destiny"), false);
  assert.deepEqual(contextForBrowser(bothHooks, forBrowser), forBrowser);
  assert.deepEqual(contextFromBrowser(bothHooks, forBrowser), context);
  assert.equal(contextForBrowser(clipHook, context).picture, PICTURE);
  assert.equal(contextForBrowser({}, context), context);
  assert.equal(contextForBrowser(null, context), context);
  for (const bad of [pictureToken(PICTURE), "~AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", "nonsense", null, "destiny-2-12@47"]) {
    assert.throws(() => { contextFromBrowser(clipHook, { clips: [bad] }); }, (error) => { return error.status === 400 && error.code === "bad_replay"; });
  }
});

// ---------------------------------------------------------------------------
// GET /api/orbit-music
// ---------------------------------------------------------------------------

await check("orbit music: the list is real tracks, each once", () => {
  const known = new Set(TRACKS.map((track) => { return track.id; }));
  assert.equal(ORBIT_TRACKS.length, 32);
  assert.equal(new Set(ORBIT_TRACKS).size, ORBIT_TRACKS.length);
  for (const id of ORBIT_TRACKS) {
    assert.ok(known.has(id), id);
  }
});

await check("track places: real tracks with sensible tags, and every pond's place", () => {
  const known = new Set(TRACKS.map((track) => { return track.id; }));
  for (const [id, found] of Object.entries(TRACK_PLACES)) {
    assert.ok(known.has(id), id);
    assert.ok(found.places.length >= 1 && found.places.length <= 3, id);
    assert.equal(new Set(found.places).size, found.places.length, id);
    assert.equal(typeof found.isSure, "boolean");
    assert.ok(["explore", "combat", "menu", "story", "trailer", "jukebox", "unknown"].includes(found.kind), id);
  }
  for (const id of ORBIT_TRACKS) {
    assert.ok(placesOfTrack(id).places.includes("Orbit"), `${id} plays in orbit`);
  }
  assert.equal(placesOfTrack("toString"), null);
  for (const pond of PONDS) {
    let place = pond.shortName;
    if (pond.musicPlace !== undefined) {
      place = pond.musicPlace;
    }
    assert.ok(POND_PLACES.includes(place), pond.id);
    assert.ok(pondTrackIds(placeSlug(place)).length > 0, `${pond.id} has music to upload`);
  }
  for (const map of EXPLORE_MAPS) {
    assert.ok(POND_PLACES.includes(map.musicPlace), map.id);
    assert.ok(pondTrackIds(placeSlug(map.musicPlace)).length > 0, `${map.id} has music to upload`);
    for (const slug of nearbyPlaceSlugs(placeSlug(map.musicPlace))) {
      assert.ok(pondTrackIds(slug).length > 0, `${map.id}: ${slug} can be had whole too`);
    }
  }
  assert.deepEqual(pondTrackIds("orbit"), [], "orbit has no pond");
});

await check("event music: the right songs on the right days, everywhere, and back again", async () => {
  const known = new Set(TRACKS.map((track) => { return track.id; }));
  for (const event of EVENTS) {
    for (const id of event.trackIds) {
      assert.ok(known.has(id), id);
      assert.deepEqual(placesOfTrack(id).places, [event.name], id);
    }
  }
  const nameAt = (day) => {
    const event = eventAt(Date.parse(`${day}T12:00:00Z`));
    return event === null ? null : event.name;
  };
  const days = {
    "2026-06-19": null, "2026-06-20": "Solstice", "2026-07-20": "Solstice", "2026-07-21": null,
    "2026-10-12": null, "2026-10-13": "Festival of the Lost", "2026-10-31": "Festival of the Lost", "2026-11-04": null,
    "2026-11-30": null, "2026-12-01": "The Dawning", "2026-12-25": "The Dawning", "2027-01-05": "The Dawning", "2027-01-06": null,
  };
  for (const [day, name] of Object.entries(days)) {
    assert.equal(nameAt(day), name, day);
  }
  const rowsBefore = new Map(database.rows);
  const realNow = Date.now;
  const slug = placeSlug("EDZ");
  const songId = EVENTS[2].trackIds[0];
  const pondId = pondTrackIds(slug).find((id) => { return placesOfTrack(id).isSure && !ORBIT_TRACKS.includes(id); });
  const row = (id) => { return { offsets: [100, 400], duration_ms: 60000, levels: Array(60).fill(-24), track_id: id, storage_path: `event/${id}.mp3`, bytes: 4000 }; };
  const idsOf = async (query) => { return (await callRoute(orbitRoute, { query })).body.tracks.map((track) => { return track.id; }); };
  try {
    database.rows.clear();
    for (const id of [ORBIT_TRACKS[0], pondId]) {
      database.rows.set(id, row(id));
    }
    Date.now = () => { return Date.parse("2026-12-25T12:00:00Z"); };
    assert.deepEqual(await idsOf({}), [ORBIT_TRACKS[0]], "none of its songs is uploaded: the usual music");
    assert.deepEqual(await idsOf({ place: slug }), [pondId]);
    database.rows.set(songId, row(songId));
    database.storage.set(`event/${songId}.mp3`, Buffer.alloc(4000, 7));
    assert.deepEqual(await idsOf({}), [ORBIT_TRACKS[0], songId], "its songs come on top of the usual music");
    assert.deepEqual(await idsOf({ place: slug }), [pondId, songId]);
    assert.equal((await callRoute(orbitRoute, { query: { place: "nowhere" } })).status, 404);
    const [usual, song] = (await callRoute(orbitRoute, { query: {} })).body.tracks;
    assert.equal(usual.isEvent, undefined);
    assert.equal(song.isEvent, true);
    Date.now = () => { return Date.parse("2027-01-06T00:00:01Z"); };
    assert.deepEqual(await idsOf({}), [ORBIT_TRACKS[0]]);
    assert.deepEqual(await idsOf({ place: slug }), [pondId]);
    assert.equal((await callRoute(orbitRoute, { query: { track: songId, version: song.version, part: "0" } })).status, 200, "a song that is still playing can finish");
  } finally {
    Date.now = realNow;
    database.storage.delete(`event/${songId}.mp3`);
    database.rows.clear();
    for (const [id, kept] of rowsBefore) {
      database.rows.set(id, kept);
    }
  }
});

await check("pond music: a place's own uploaded tracks, whole", async () => {
  const slug = POND_PLACES.map(placeSlug).find((candidate) => {
    return pondTrackIds(candidate).some((id) => { return !ORBIT_TRACKS.includes(id); });
  });
  const pondId = pondTrackIds(slug).find((id) => { return !ORBIT_TRACKS.includes(id); });
  const rowsBefore = new Map(database.rows);
  database.rows.clear();
  assert.deepEqual((await callRoute(orbitRoute, { query: { place: slug } })).body, { tracks: [] });
  database.storage.set("pond/file.mp3", Buffer.alloc(4000, 7));
  database.rows.set(pondId, { offsets: [100, 400], duration_ms: 60000, levels: Array(60).fill(-24), track_id: pondId, storage_path: "pond/file.mp3", bytes: 4000 });
  const [track] = (await callRoute(orbitRoute, { query: { place: slug } })).body.tracks;
  assert.equal(track.id, pondId);
  assert.deepEqual((await callRoute(orbitRoute, { query: {} })).body, { tracks: [] }, "not in orbit");
  const reply = await callRoute(orbitRoute, { query: { track: pondId, version: track.version, part: "0" } });
  assert.equal(reply.status, 200);
  assert.equal(reply.body.length, 3900);
  for (const query of [{ place: "orbit" }, { place: "" }, { place: "constructor" }, { place: [slug, slug] }, { place: slug, extra: "1" }, { place: slug, track: pondId }]) {
    assert.equal((await callRoute(orbitRoute, { query })).status, 404, JSON.stringify(query));
  }
  database.rows.clear();
  for (const [id, kept] of rowsBefore) {
    database.rows.set(id, kept);
  }
});

await check("pond music: a raid's own, or its destination's while none of that is uploaded", async () => {
  assert.deepEqual(nearbyPlaceSlugs("garden-of-salvation"), ["black-garden"]);
  assert.deepEqual(nearbyPlaceSlugs("prophecy"), ["eternity", "kepler"]);
  assert.deepEqual(nearbyPlaceSlugs("farm"), ["edz"]);
  assert.deepEqual(nearbyPlaceSlugs("the-desert-perpetual"), ["kepler"]);
  assert.deepEqual(nearbyPlaceSlugs("sundered-doctrine"), ["throne-world"]);
  assert.deepEqual(nearbyPlaceSlugs("black-garden"), []);
  assert.deepEqual(nearbyPlaceSlugs("constructor"), []);
  const raidIds = pondTrackIds("garden-of-salvation");
  const [raidId] = raidIds;
  const destinationId = pondTrackIds("black-garden").find((id) => { return !raidIds.includes(id); });
  const rowsBefore = new Map(database.rows);
  database.rows.clear();
  const heard = async () => {
    const reply = await callRoute(orbitRoute, { query: { place: "garden-of-salvation" } });
    return reply.body.tracks.map((track) => { return track.id; });
  };
  const upload = (id) => {
    database.storage.set(`${id}/file.mp3`, Buffer.alloc(4000, 7));
    database.rows.set(id, { offsets: [100, 400], duration_ms: 60000, levels: Array(60).fill(-24), track_id: id, storage_path: `${id}/file.mp3`, bytes: 4000 });
  };
  assert.deepEqual(await heard(), []);
  upload(destinationId);
  assert.deepEqual(await heard(), [destinationId]);
  upload(raidId);
  assert.deepEqual(await heard(), [raidId], "only the raid's once there is any");
  const [eternityId] = pondTrackIds("eternity");
  const keplerId = pondTrackIds("kepler").find((id) => { return TRACK_PLACES[id].isSure; });
  upload(eternityId);
  upload(keplerId);
  const eternity = await callRoute(orbitRoute, { query: { place: "prophecy" } });
  assert.deepEqual(eternity.body.tracks.map((track) => { return track.id; }), [eternityId, keplerId], "the music of both places");
  database.rows.clear();
  for (const [id, kept] of rowsBefore) {
    database.rows.set(id, kept);
  }
});

await check("pond music: probable tracks only while no sure one is uploaded", async () => {
  const rowsBefore = new Map(database.rows);
  let testedCount = 0;
  for (const slug of POND_PLACES.map(placeSlug)) {
    const ids = pondTrackIds(slug);
    const sureIds = ids.filter((id) => { return TRACK_PLACES[id].isSure; });
    const probableIds = ids.filter((id) => { return !TRACK_PLACES[id].isSure; });
    const heard = async (uploadedIds) => {
      database.rows.clear();
      for (const id of uploadedIds) {
        database.rows.set(id, { offsets: [100, 400], duration_ms: 60000, levels: Array(60).fill(-24), track_id: id, storage_path: `${id}/file.mp3`, bytes: 4000 });
      }
      return (await callRoute(orbitRoute, { query: { place: slug } })).body.tracks.map((track) => { return track.id; });
    };
    assert.deepEqual(await heard(ids), sureIds.length > 0 ? sureIds : probableIds, slug);
    if (probableIds.length > 0) {
      assert.deepEqual(await heard(probableIds), probableIds, slug);
      testedCount += 1;
    }
  }
  assert.ok(testedCount > 0);
  database.rows.clear();
  for (const [id, kept] of rowsBefore) {
    database.rows.set(id, kept);
  }
});

await check("orbit music: quiet tracks are turned up and loud ones down", () => {
  assert.equal(gainFor(Array(30).fill(-24)), 1);
  assert.ok(gainFor(Array(30).fill(-12)) < 0.3);
  assert.ok(gainFor(Array(30).fill(-26)) > 1.2);
  assert.equal(gainFor(Array(30).fill(-90)), 1.5);
  assert.equal(gainFor([]), 0.5);
  assert.equal(gainFor(null), 0.5);
});

await check("orbit music: only orbit tracks, whole and in parts", async () => {
  const [orbitId, otherOrbitId] = ORBIT_TRACKS;
  const outsider = TRACKS.find((track) => {
    return !ORBIT_TRACKS.includes(track.id) && !POND_PLACES.some((place) => { return pondTrackIds(placeSlug(place)).includes(track.id); });
  }).id;
  const file = Buffer.alloc(PART_BYTES * 2 + 1234);
  for (let index = 0; index < file.length; index += 1) {
    file[index] = (index * 7 + (index >> 12)) & 255;
  }
  const rowsBefore = new Map(database.rows);
  database.rows.clear();
  assert.deepEqual((await callRoute(orbitRoute, { query: {} })).body, { tracks: [] });
  const coverBytes = 5000;
  const row = { offsets: [coverBytes, coverBytes + 9000], duration_ms: 60000, levels: Array(60).fill(-24) };
  database.storage.set("one/file.mp3", file);
  database.rows.set(orbitId, { ...row, track_id: orbitId, storage_path: "one/file.mp3", bytes: file.length });
  database.storage.set("two/file.mp3", file);
  database.rows.set(outsider, { ...row, track_id: outsider, storage_path: "two/file.mp3", bytes: file.length });
  const list = (await callRoute(orbitRoute, { query: {} })).body.tracks;
  assert.equal(list.length, 1, "a track that isn't orbit music is left out");
  const [track] = list;
  assert.deepEqual({ id: track.id, parts: track.parts, gain: track.gain, seconds: track.seconds }, { id: orbitId, parts: 2, gain: 1, seconds: 60 });
  assert.equal(JSON.stringify(list).includes("file.mp3"), false, "nor where the file is kept");
  const pieces = [];
  for (let part = 0; part < track.parts; part += 1) {
    const reply = await callRoute(orbitRoute, { query: { track: track.id, version: track.version, part: String(part) } });
    assert.equal(reply.status, 200);
    assert.equal(reply.headers["content-type"], "audio/mpeg");
    assert.match(reply.headers["cache-control"], /immutable/);
    pieces.push(reply.body);
  }
  assert.ok(Buffer.concat(pieces).equals(file.subarray(coverBytes)), "the parts make the whole sound, without the tags in front");
  for (const query of [
    { track: outsider, version: track.version, part: "0" },
    { track: otherOrbitId, version: track.version, part: "0" },
    { track: orbitId, version: "nope", part: "0" },
    { track: orbitId, version: track.version, part: "3" },
    { track: orbitId, version: track.version, part: "-1" },
    { track: orbitId, version: track.version, part: "00" },
    { track: orbitId, version: track.version, part: "0", extra: "1" },
    { extra: "1" },
    { track: orbitId, version: track.version },
    { track: [orbitId, outsider], version: track.version, part: "0" },
    { track: `${orbitId},${outsider}`, version: track.version, part: "0" },
  ]) {
    assert.equal((await callRoute(orbitRoute, { query })).status, 404, JSON.stringify(query));
  }
  assert.equal((await callRoute(orbitRoute, { method: "POST", query: {} })).status, 405);
  database.rows.clear();
  for (const [id, kept] of rowsBefore) {
    database.rows.set(id, kept);
  }
});

// ---------------------------------------------------------------------------
// GET /api/clip
// ---------------------------------------------------------------------------

for (const kind of Object.keys(recordings)) {
  for (const storageMode of ["range", "whole"]) {
    await check(`clip: ${kind}, storage answering with the ${storageMode}`, async () => {
      database.storageMode = storageMode;
      const bytes = recordings[kind];
      addTrack(TRACK, bytes);
      const { offsets } = database.rows.get(TRACK);
      for (const start of [0, 3, 7, 14]) {
        const reply = await fetchClip(TRACK, start);
        assert.equal(reply.status, 200);
        assert.deepEqual(reply.headers, {
          "content-type": "audio/mpeg",
          "content-length": String(reply.body.length),
          "cache-control": "public, max-age=31536000, s-maxage=31536000, immutable",
          "x-content-type-options": "nosniff",
          "content-security-policy": "default-src 'none'; sandbox",
          "content-disposition": "inline",
        });
        assert.ok(reply.body.length <= offsets[start + 5] - offsets[start]);
        const samples = decode(reply.body);
        assert.ok(Math.abs(samples.length / 44100 - 5) < 0.06, `${samples.length / 44100} seconds`);
        for (let second = 0; second < 5; second += 1) {
          const pitch = measurePitch(samples, second);
          assert.ok(Math.abs(pitch - pitchAt(start + second)) < 8, `second ${start + second}: ${pitch}`);
        }
      }
    });
  }
}
database.storageMode = "range";

await check("clip: the end of a file never brings its name tag along", async () => {
  const bytes = recordings["steady bit rate"];
  assert.ok(bytes.subarray(-128).toString("latin1").includes(SECRET_TITLE));
  assert.ok(bytes.subarray(0, 4000).toString("latin1").includes(SECRET_TITLE));
  addTrack(TRACK, bytes);
  const { offsets } = database.rows.get(TRACK);
  const reply = await fetchClip(TRACK, offsets.length - 5);
  assert.equal(reply.status, 200);
  assert.equal(reply.body.toString("latin1").includes("Secret"), false);
  assert.equal(reply.body.toString("latin1").includes("TAG"), false);
  const first = await fetchClip(TRACK, 0);
  assert.equal(first.body.subarray(0, 100).toString("latin1").includes("Info"), false);
  assert.equal(onlyFrames(Buffer.from("not an mp3 at all")), null);
});

await check("clip: refusals", async () => {
  addTrack(TRACK, recordings["steady bit rate"]);
  assert.equal((await callRoute(clipRoute, { method: "POST" })).status, 405);
  assert.equal((await callRoute(clipRoute)).status, 400);
  assert.equal((await callRoute(clipRoute, { query: { token: ["a", "b"] } })).status, 400);
  const raw = await callRoute(clipRoute, { query: { token: `${TRACK}@3` } });
  assert.equal(raw.status, 404);
  assert.equal(raw.headers["cache-control"], "public, s-maxage=300");
  assert.equal((await fetchClip(TRACK, 500)).status, 404);
  assert.equal((await fetchClip(OTHER_TRACK, 3)).status, 404);
  for (const storageMode of ["broken", "offline"]) {
    database.storageMode = storageMode;
    const reply = await quietly(() => { return fetchClip(TRACK, 3); });
    assert.equal(reply.status, 502);
    assert.equal(reply.headers["cache-control"], "no-store");
  }
  database.storageMode = "range";
  database.rows.get(TRACK).offsets[8] = database.rows.get(TRACK).offsets[3] + 3000000;
  assert.equal((await fetchClip(TRACK, 3)).status, 404);
  database.hasTable = false;
  assert.equal((await fetchClip(TRACK, 3)).status, 404);
  database.hasTable = true;
});

await check("files: the list for building a game, and nothing without the table", async () => {
  database.rows.clear();
  addTrack(TRACK, recordings["steady bit rate"], { levels: [-20] });
  const files = await soundtrackFiles();
  assert.deepEqual(files, [{ track_id: TRACK, duration_ms: database.rows.get(TRACK).duration_ms, levels: [-20] }]);
  database.hasTable = false;
  assert.deepEqual(await soundtrackFiles(), []);
  database.hasTable = true;
});

// ---------------------------------------------------------------------------
// /api/admin/soundtrack
// ---------------------------------------------------------------------------

// Asks the admin route as an admin.
function callAdmin(options) {
  return callRoute(adminRoute, { headers: ADMIN, ...options });
}

// Signs and "uploads" a file, and returns the body that saves it.
async function uploadFile(trackId, bytes) {
  const signed = await callAdmin({ method: "POST", body: { action: "sign", track_id: trackId } });
  assert.equal(signed.status, 200);
  assert.match(signed.body.path, new RegExp(`^${trackId}/[0-9a-f-]{36}\\.mp3$`));
  assert.equal(signed.body.upload_url, `http://supabase.test/storage/v1/object/upload/sign/${BUCKET}/${signed.body.path}?token=signed`);
  database.storage.set(signed.body.path, bytes);
  const { offsets, duration_ms: duration } = readOffsets(bytes);
  return {
    action: "save", track_id: trackId, path: signed.body.path, bytes: bytes.length, duration_ms: duration, offsets, levels: offsets.map(() => { return -20; }),
  };
}

await check("admin: every method refuses anyone who isn't an admin", async () => {
  addTrack(TRACK, recordings["steady bit rate"]);
  const requests = [
    { method: "GET" },
    { method: "POST", body: { action: "sign", track_id: TRACK } },
    { method: "POST", body: { action: "save", track_id: TRACK } },
    { method: "POST", body: {} },
    { method: "DELETE", query: { track_id: TRACK } },
    { method: "DELETE", query: {} },
  ];
  const callers = [
    [{}, 401],
    [{ authorization: "Bearer not-a-real-session-token-000" }, 401],
    [{ authorization: "Bearer writer-session-token-012345678" }, 403],
    [{ authorization: "Bearer waiting-session-token-01234567" }, 403],
  ];
  for (const request of requests) {
    for (const [headers, status] of callers) {
      database.calls = [];
      const reply = await callRoute(adminRoute, { ...request, headers });
      assert.equal(reply.status, status);
      assert.ok(database.calls.every((call) => { return call.path === "/rest/v1/destinycorridors_sessions"; }));
    }
  }
  assert.ok(database.rows.has(TRACK));
  assert.equal((await callAdmin({ method: "PATCH" })).status, 405);
  assert.equal((await callAdmin({ method: "POST", body: { action: "other" } })).status, 400);
});

await check("admin: sign, save, replace, list and delete", async () => {
  database.rows.clear();
  database.storage.clear();
  const firstSave = await uploadFile(TRACK, recordings["steady bit rate"]);
  const saved = await callAdmin({ method: "POST", body: firstSave });
  assert.equal(saved.status, 200);
  assert.deepEqual(Object.keys(saved.body.file).sort(), ["bytes", "duration_ms", "is_in_game", "track_id", "uploaded_at"]);
  assert.equal(database.rows.get(TRACK).uploaded_by, adminId);
  assert.equal((await fetchClip(TRACK, 5)).status, 200);

  // Saving the same upload again keeps it; another one replaces it.
  assert.equal((await callAdmin({ method: "POST", body: firstSave })).status, 200);
  assert.ok(database.storage.has(firstSave.path));
  const secondSave = await uploadFile(TRACK, recordings["variable bit rate"]);
  assert.equal((await callAdmin({ method: "POST", body: { ...secondSave, levels: [] } })).status, 200);
  assert.deepEqual([...database.storage.keys()], [secondSave.path]);

  const list = await callAdmin({ method: "GET" });
  assert.equal(list.headers["cache-control"], "no-store");
  assert.equal(list.body.files.length, 1);
  assert.deepEqual(Object.keys(list.body.files[0]).sort(), ["bytes", "duration_ms", "is_in_game", "track_id", "uploaded_at"]);

  assert.deepEqual((await callAdmin({ method: "DELETE", query: { track_id: TRACK } })).body, { deleted: true });
  assert.equal(database.rows.size + database.storage.size, 0);
  assert.equal((await callAdmin({ method: "DELETE", query: { track_id: TRACK } })).status, 404);
});

await check("admin: an unticked song stays out of new games and nothing else", async () => {
  database.rows.clear();
  database.storage.clear();
  const upload = await uploadFile(TRACK, recordings["steady bit rate"]);
  assert.equal((await callAdmin({ method: "POST", body: upload })).body.file.is_in_game, false, "a new song starts unticked");
  assert.equal((await callAdmin({ method: "POST", body: upload })).body.file.is_in_game, false);
  const tick = (isInGame, trackId = TRACK) => {
    return callAdmin({ method: "POST", body: { action: "set-in-game", track_id: trackId, is_in_game: isInGame } });
  };
  assert.equal((await tick(true)).body.file.is_in_game, true);
  assert.equal((await callAdmin({ method: "POST", body: await uploadFile(TRACK, recordings["variable bit rate"]) })).body.file.is_in_game, true, "a replaced file keeps its tick");
  assert.equal((await tick(false)).body.file.is_in_game, false);
  assert.deepEqual(await soundtrackFiles(), []);
  assert.equal((await callAdmin({ method: "GET" })).body.files[0].is_in_game, false);
  // A game that already has it still plays it, and a new file keeps the tick.
  assert.equal((await fetchClip(TRACK, 5)).status, 200);
  assert.equal((await callAdmin({ method: "POST", body: await uploadFile(TRACK, recordings["variable bit rate"]) })).body.file.is_in_game, false);
  assert.equal((await tick(true)).body.file.is_in_game, true);
  assert.equal((await soundtrackFiles()).length, 1);
  // Refusals.
  assert.equal((await tick("yes")).status, 400);
  assert.equal((await tick(undefined)).status, 400);
  assert.equal((await tick(true, "no-such-track")).status, 400);
  assert.equal((await tick(true, OTHER_TRACK)).status, 404);
  for (const [headers, status] of [[{}, 401], [{ authorization: "Bearer writer-session-token-012345678" }, 403]]) {
    assert.equal((await callRoute(adminRoute, { method: "POST", headers, body: { action: "set-in-game", track_id: TRACK, is_in_game: false } })).status, status);
  }
  assert.equal(database.rows.get(TRACK).is_in_game, true);
});

await check("admin: without migration 018 there are no ticks and every song is in", async () => {
  database.hasTick = false;
  assert.equal((await soundtrackFiles()).length, 1);
  const list = await callAdmin({ method: "GET" });
  assert.equal(list.status, 200);
  assert.ok(!("is_in_game" in list.body.files[0]));
  assert.equal((await callAdmin({ method: "POST", body: await uploadFile(TRACK, recordings["steady bit rate"]) })).status, 200);
  const refused = await callAdmin({ method: "POST", body: { action: "set-in-game", track_id: TRACK, is_in_game: false } });
  assert.equal(refused.status, 503);
  assert.match(JSON.stringify(refused.body), /018/);
  database.rows.clear();
  assert.equal((await callAdmin({ method: "POST", body: await uploadFile(TRACK, recordings["steady bit rate"]) })).status, 200, "a new song saves without the column");
  database.hasTick = true;
  database.rows.clear();
  database.storage.clear();
});

await check("admin: a save that doesn't add up is refused", async () => {
  const good = await uploadFile(TRACK, recordings["steady bit rate"]);
  const backwards = [...good.offsets].reverse();
  const cases = [
    [{ track_id: "no-such-track" }, "bad_track"],
    [{ track_id: "x-renegades-star-song" }, "bad_track"],
    [{ track_id: "a&select=*" }, "bad_track"],
    [{ track_id: OTHER_TRACK }, "bad_path"],
    [{ path: `${TRACK}/../${OTHER_TRACK}/${randomUUID()}.mp3` }, "bad_path"],
    [{ path: null }, "bad_path"],
    [{ bytes: 41 * 1024 * 1024 }, "bad_size"],
    [{ bytes: "12" }, "bad_size"],
    [{ duration_ms: 0 }, "bad_duration"],
    [{ duration_ms: 90000 }, "bad_offsets"],
    [{ offsets: backwards }, "bad_offsets"],
    [{ offsets: "1,2" }, "bad_offsets"],
    [{ offsets: good.offsets.map((offset) => { return offset + 0.5; }) }, "bad_offsets"],
    [{ levels: [-20] }, "bad_levels"],
    [{ levels: good.levels.map(() => { return null; }) }, "bad_levels"],
  ];
  for (const [change, code] of cases) {
    const reply = await callAdmin({ method: "POST", body: { ...good, ...change } });
    assert.equal(reply.status, 400);
    assert.equal(reply.body.error, code, JSON.stringify(change).slice(0, 80));
  }
  const missing = await callAdmin({ method: "POST", body: { ...good, path: `${TRACK}/${randomUUID()}.mp3` } });
  assert.equal(missing.body.error, "not_uploaded");
  assert.ok(database.storage.has(good.path));
  assert.equal(database.rows.size, 0);

  // A file that arrived wrong is thrown away, but never one the game uses.
  const short = await callAdmin({ method: "POST", body: { ...good, bytes: good.bytes + 1 } });
  assert.equal(short.body.error, "bad_size");
  assert.equal(database.storage.has(good.path), false);
  const shifted = await uploadFile(TRACK, recordings["steady bit rate"]);
  const wrongPlaces = await callAdmin({ method: "POST", body: { ...shifted, offsets: shifted.offsets.map((offset) => { return offset + 1; }) } });
  assert.equal(wrongPlaces.body.error, "bad_file");
  const used = await uploadFile(TRACK, recordings["steady bit rate"]);
  assert.equal((await callAdmin({ method: "POST", body: used })).status, 200);
  assert.equal((await callAdmin({ method: "POST", body: { ...used, bytes: used.bytes + 1 } })).body.error, "bad_size");
  assert.ok(database.storage.has(used.path));
});

await check("admin: without migration 016 it says so", async () => {
  database.hasTable = false;
  const good = await uploadFile(TRACK, recordings["steady bit rate"]);
  for (const request of [{ method: "GET" }, { method: "POST", body: good }, { method: "DELETE", query: { track_id: TRACK } }]) {
    const reply = await callAdmin(request);
    assert.equal(reply.status, 503);
    assert.equal(reply.body.error, "not_ready");
  }
  database.hasTable = true;
});

const NEW_SONG = {
  action: "add-track", title: " Star  Song ", composers: ["Skye Lewin", "Jane Doe"], seconds: 24, disc: null, number: 4,
  new_release: { name: "Renegades", game: "d2", year: 2025 },
};

// Sends a POST as an admin and expects it to work.
async function post(body) {
  const reply = await callAdmin({ method: "POST", body });
  assert.equal(reply.status, 200, JSON.stringify(reply.body));
  return reply.body;
}

await check("jukebox: 20 seconds of its song for everyone, and never the whole song", async () => {
  database.rows.clear();
  database.storage.clear();
  const ask = (query) => { return callRoute(clipRoute, { method: "GET", query }); };
  assert.equal((await ask({ jukebox: "1" })).status, 404, "nothing to play until the song is uploaded");
  const whole = recordings["steady bit rate"];
  await callAdmin({ method: "POST", body: await uploadFile(JUKEBOX_TRACK, whole) });
  const reply = await ask({ jukebox: "1" });
  assert.equal(reply.status, 200);
  assert.equal(reply.headers["content-type"], "audio/mpeg");
  assert.match(reply.headers["cache-control"], /max-age=3600\b/);
  assert.ok(reply.body.length > 0 && reply.body.length <= whole.length);
  assert.equal((await ask({ jukebox: "2" })).status, 400);
  // Its loudest 20 seconds, wherever those are in the song.
  const levels = Array(250).fill(-30);
  levels.fill(-10, 140, 160);
  assert.equal(previewStart(levels, JUKEBOX_SECONDS), 140);
  for (const place of POND_PLACES) {
    assert.ok(!pondTrackIds(placeSlug(place)).includes(JUKEBOX_TRACK), place);
  }
  assert.ok(!ORBIT_TRACKS.includes(JUKEBOX_TRACK));
});

await check("info base: the whole list, with previews of what is uploaded", async () => {
  database.rows.clear();
  database.storage.clear();
  const upload = await uploadFile(TRACK, recordings["steady bit rate"]);
  await callAdmin({ method: "POST", body: upload });
  await callAdmin({ method: "POST", body: { action: "set-in-game", track_id: TRACK, is_in_game: false } });
  const reply = await callRoute(libraryRoute, { method: "GET" });
  assert.equal(reply.status, 200);
  assert.match(reply.headers["cache-control"], /s-maxage=60/);
  assert.equal(reply.body.tracks.length, TRACKS.length);
  const shown = reply.body.tracks.find((track) => { return track.id === TRACK; });
  assert.equal(shown.seconds, 20);
  assert.ok(shown.composers.length > 0 && shown.composers.every((name) => { return typeof name === "string"; }));
  assert.equal(reply.body.tracks.find((track) => { return track.id === OTHER_TRACK; }).version, null);
  assert.ok(!JSON.stringify(reply.body).includes(upload.path), "says nothing about where files are");

  // A 20 second song is all preview; a wrong version or name is a 404.
  const ask = (query) => { return callRoute(clipRoute, { method: "GET", query }); };
  const preview = await ask({ preview: TRACK, version: shown.version });
  assert.equal(preview.status, 200);
  assert.equal(preview.headers["content-type"], "audio/mpeg");
  assert.ok(!preview.body.toString("latin1").includes(SECRET_TITLE));
  for (const query of [{ preview: TRACK, version: "0" }, { preview: OTHER_TRACK, version: shown.version }, { preview: "a,b)", version: "1" }]) {
    assert.equal((await ask(query)).status, 404, JSON.stringify(query));
  }
  assert.equal((await ask({ preview: TRACK })).status, 400);
  assert.equal((await ask({ preview: [TRACK, TRACK], version: "1" })).status, 400);
});

await check("info base: a preview is 30 seconds of the loudest part", () => {
  const levels = Array(120).fill(-40);
  levels.fill(-12, 70, 100);
  assert.equal(previewStart(levels), 70);
  assert.equal(previewStart(Array(12).fill(-20)), 0);
  assert.equal(previewStart([]), 0);
});

await check("info base: only an admin gets a whole song", async () => {
  const listen = (headers, trackId) => {
    return callRoute(adminRoute, { method: "GET", headers, query: { listen: trackId } });
  };
  const allowed = await listen(ADMIN, TRACK);
  assert.equal(allowed.status, 200);
  assert.equal(allowed.headers["cache-control"], "no-store");
  assert.equal(allowed.body.url, `http://supabase.test/storage/v1/object/sign/${BUCKET}/${database.rows.get(TRACK).storage_path}?token=read`);
  assert.equal((await listen(ADMIN, OTHER_TRACK)).status, 404);
  assert.equal((await listen(ADMIN, "a,b)")).status, 404);
  for (const [headers, status] of [[{}, 401], [{ authorization: "Bearer writer-session-token-012345678" }, 403], [{ authorization: "Bearer waiting-session-token-01234567" }, 403]]) {
    const refused = await listen(headers, TRACK);
    assert.equal(refused.status, status);
    assert.equal(refused.body.url, undefined);
  }
  database.rows.clear();
  database.storage.clear();
});

await check("additions: a composer goes on a song and comes off again", async () => {
  database.additions = [];
  const { additions } = await post({ action: "add-credit", track_id: TRACK, name: "Jane  Doe" });
  assert.deepEqual(additions, { composers: [{ id: "jane-doe", name: "Jane Doe" }], releases: [], tracks: [], credits: [{ track_id: TRACK, composer: "jane-doe" }] });
  assert.equal(database.additions[1].added_by, adminId);
  const track = (await soundtrackCatalogue()).tracks.find((candidate) => { return candidate.id === TRACK; });
  assert.deepEqual(track.composers, [...TRACKS[0].composers, "jane-doe"]);

  // The same person in other words is not a second one, and somebody who is
  // on the song already changes nothing.
  await post({ action: "add-credit", track_id: OTHER_TRACK, name: "JANE DOE" });
  await post({ action: "add-credit", track_id: TRACK, name: "Marty O'Donnell" });
  assert.deepEqual(database.additions.map((row) => { return `${row.kind} ${row.id}`; }), ["composer jane-doe", `credit ${TRACK}/jane-doe`, `credit ${OTHER_TRACK}/jane-doe`]);
  const list = await callAdmin({ method: "GET" });
  assert.equal(list.body.additions.credits.length, 2);

  const removed = await callAdmin({ method: "DELETE", query: { credit_track: TRACK, composer: "jane-doe" } });
  assert.deepEqual(removed.body.additions.credits, [{ track_id: OTHER_TRACK, composer: "jane-doe" }]);
  await callAdmin({ method: "DELETE", query: { credit_track: OTHER_TRACK, composer: "jane-doe" } });
  assert.deepEqual((await soundtrackCatalogue()).added, { composers: [], releases: [], tracks: [] });

  // A slip in a name is fixed by taking it off and adding it again.
  await post({ action: "add-credit", track_id: TRACK, name: "JOSE GARCIA" });
  await callAdmin({ method: "DELETE", query: { credit_track: TRACK, composer: "jose-garcia" } });
  await post({ action: "add-credit", track_id: TRACK, name: "José García" });
  assert.deepEqual((await soundtrackCatalogue()).added.composers, [{ id: "jose-garcia", name: "José García", aliases: [] }]);
});

await check("additions: names nobody can spell in our letters, and ids that are taken", async () => {
  database.additions = [];
  await post({ action: "add-credit", track_id: TRACK, name: "植松伸夫" });
  await post({ action: "add-credit", track_id: TRACK, name: "菅野よう子" });
  await post({ action: "add-credit", track_id: TRACK, name: "Walsh" });
  const ids = database.additions.filter((row) => { return row.kind === "composer"; }).map((row) => { return row.id; });
  assert.equal(new Set(ids).size, 3);
  assert.equal(ids[2], "walsh-2", "Jason Walsh has the plain one");
  assert.match(ids[0], /^n[0-9a-f]{10}$/);
});

await check("additions: a new song with its release is uploaded, played and taken off", async () => {
  database.additions = [];
  database.rows.clear();
  database.storage.clear();
  const { track_id: trackId, additions } = await post(NEW_SONG);
  assert.equal(trackId, "x-renegades-star-song");
  assert.deepEqual(additions.tracks, [{ id: trackId, release: "renegades", title: "Star Song", composers: ["lewin", "jane-doe"], seconds: 24, disc: 1, number: 4 }]);
  assert.deepEqual(additions.releases, [{ slug: "renegades", name: "Renegades", game: "d2", year: 2025 }]);
  const save = await uploadFile(trackId, recordings["steady bit rate"]);
  await post(save);
  assert.equal((await fetchClip(trackId, 5)).status, 200);
  await post({ action: "add-credit", track_id: trackId, name: "Rotem Moav" });

  // A second song goes on the release that is there now.
  const second = await post({ ...NEW_SONG, title: "Other Song", new_release: undefined, release: "renegades" });
  assert.equal(second.track_id, "x-renegades-other-song");
  const cases = [
    [{ ...NEW_SONG, title: "New" }, 409, "release_exists"],
    [{ ...NEW_SONG, new_release: undefined, release: "renegades", title: "STAR SONG" }, 409, "track_exists"],
    [{ ...NEW_SONG, new_release: undefined, release: "nowhere" }, 400, "bad_release"],
    [{ ...NEW_SONG, title: " " }, 400, "bad_text"],
    [{ ...NEW_SONG, title: "x".repeat(121) }, 400, "bad_text"],
    [{ ...NEW_SONG, composers: [] }, 400, "bad_composers"],
    [{ ...NEW_SONG, composers: ["x".repeat(61)] }, 400, "bad_text"],
    [{ ...NEW_SONG, seconds: 1.5 }, 400, "bad_number"],
    [{ ...NEW_SONG, new_release: { name: "A", game: "d3", year: 2025 } }, 400, "bad_game"],
    [{ ...NEW_SONG, new_release: { name: "A", game: "d2", year: 2016 } }, 400, "bad_number"],
    [{ ...NEW_SONG, new_release: { name: "A", game: "d1", year: 2013 } }, 400, "bad_number"],
    [{ ...NEW_SONG, new_release: { name: "The Final Shape", game: "d2", year: 2024 } }, 409, "release_exists"],
    [{ action: "add-credit", track_id: "no-such-track", name: "A" }, 400, "bad_track"],
    [{ action: "add-credit", track_id: TRACK, name: { a: 1 } }, 400, "bad_text"],
  ];
  const before = JSON.stringify(database.additions);
  for (const [body, status, code] of cases) {
    const reply = await callAdmin({ method: "POST", body });
    assert.deepEqual([reply.status, reply.body.error], [status, code]);
  }
  assert.equal(JSON.stringify(database.additions), before, "a refusal writes nothing");

  const removed = await callAdmin({ method: "DELETE", query: { added_track: trackId } });
  assert.deepEqual(removed.body.additions.tracks.map((track) => { return track.id; }), ["x-renegades-other-song"]);
  assert.deepEqual(removed.body.additions.credits, []);
  assert.equal(database.rows.size + database.storage.size, 0, "its file goes too");
  assert.equal((await callAdmin({ method: "DELETE", query: { added_track: TRACK } })).status, 404, "ours can't be taken off");
});

await check("additions: a song that fails halfway shows nowhere, and works the second time", async () => {
  database.additions = [];
  database.failingKind = "track";
  await quietly(async () => {
    assert.ok((await callAdmin({ method: "POST", body: NEW_SONG })).status >= 500);
  });
  database.failingKind = null;
  assert.equal(database.additions.length, 2);
  const halfway = await soundtrackCatalogue();
  assert.deepEqual(halfway.added, { composers: [], releases: [], tracks: [] });
  assert.equal(halfway.tracks.length, TRACKS.length);
  await post({ ...NEW_SONG, new_release: { ...NEW_SONG.new_release, year: 2026 } });
  assert.deepEqual((await soundtrackCatalogue()).added.releases.map((release) => { return release.year; }), [2026]);
  await post({ ...NEW_SONG, new_release: { name: "Undated", game: "d1", year: null } });
  assert.deepEqual((await soundtrackCatalogue()).added.releases.map((release) => { return release.year; }), [2026, null]);
});

await check("additions: without migration 017 the rest works and adding says so", async () => {
  database.additions = [];
  database.hasAdditionsTable = false;
  assert.equal((await callAdmin({ method: "GET" })).body.additions, null);
  await post(await uploadFile(TRACK, recordings["steady bit rate"]));
  assert.equal((await soundtrackCatalogue()).tracks.length, TRACKS.length);
  for (const body of [NEW_SONG, { action: "add-credit", track_id: TRACK, name: "Jane Doe" }]) {
    const reply = await callAdmin({ method: "POST", body });
    assert.deepEqual([reply.status, reply.body.error], [503, "not_ready"]);
  }
  database.hasAdditionsTable = true;
});

console.log(`soundtrack api: ok (${checkCount} checks)`);
