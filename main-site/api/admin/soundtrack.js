// Admin only. The soundtrack uploads behind the Soundtrack game. The admin
// flag is checked before anything is read.
//   GET     -> { files: [{ track_id, bytes, duration_ms, uploaded_at,
//           is_in_game }], additions }
//           is_in_game is left out before migration 018.
//           additions is what was added to the track list
//           (js/games/soundtrack-additions.js), or null without migration 017
//   POST    { action: "sign", track_id } -> { upload_url, path }
//           An address the page then PUTs the MP3 to (Content-Type
//           audio/mpeg). It goes straight to storage because a whole track is
//           too big to pass through the API.
//   POST    { action: "save", track_id, path, bytes, duration_ms, offsets,
//           levels } -> { file }
//           Called after the PUT, with what the page read from the MP3. The
//           stored file is checked before the row is kept, and the file it
//           replaces is deleted.
//   GET     ?listen=<track_id> -> { url }: an address in storage that plays the
//           whole track for an hour (the info base's play button)
//   POST    { action: "set-in-game", track_id, is_in_game } -> { file }
//           Whether new Soundtrack games may ask about an uploaded track.
//   POST    { action: "add-credit", track_id, name } -> { additions }
//           One more composer on a track that is on the list.
//   POST    { action: "add-track", title, composers, seconds, disc, number,
//           release or new_release } -> { track_id, additions }
//           A song that isn't on the list.
//   DELETE  ?track_id= -> { deleted: true }
//   DELETE  ?added_track= -> { additions }
//           Takes a song an admin added off the list, and its file with it.
//   DELETE  ?credit_track=&composer= -> { additions }
//           Takes back a composer an admin added to a track.

import { randomUUID } from "node:crypto";
import { endpoint, HttpError } from "../_lib/http.js";
import { objectSize, removeObjects, rest, restAll, signedReadUrl, signedUploadUrl } from "../_lib/supabase.js";
import { requireUser } from "../_lib/auth.js";
import { addCredit, addTrack, isAddedTrack, readAdditions, removeAddedTrack, removeCredit } from "../_lib/soundtrack-additions.js";
import { isMissingTable, isMissingTick, MAXIMUM_CLIP_BYTES, readSegment, SOUNDTRACK_BUCKET, SOUNDTRACK_TABLE, storagePathOf } from "../_lib/soundtrack.js";
import { CLIP_SECONDS } from "../../js/games/soundtrack-clips.js";
import { TRACKS } from "../../js/games/soundtrack-tracks.js";

const FILE_FIELDS = "track_id,bytes,duration_ms,uploaded_at";
// How long an address to listen to a whole track works.
const LISTEN_SECONDS = 60 * 60;
const FILE_FIELDS_WITH_TICK = `${FILE_FIELDS},is_in_game`;
const MAXIMUM_FILE_BYTES = 40 * 1024 * 1024;
const MAXIMUM_DURATION_MILLISECONDS = 2 * 60 * 60 * 1000;
const LOWEST_LEVEL = -200;
const HIGHEST_LEVEL = 20;
const FILE_NAME_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.mp3$/;

const TRACK_IDS = new Set(TRACKS.map((track) => {
  return track.id;
}));

// The track id from a request, or a 400 when no such track exists. The
// database is only asked about a track that doesn't ship with the site.
async function cleanTrackId(value) {
  if (typeof value === "string" && TRACK_IDS.has(value)) {
    return value;
  }
  if (await isAddedTrack(value)) {
    return value;
  }
  throw new HttpError(400, "bad_track", "We don't know that track.");
}

// The storage path from a request: the track's own folder and a file name
// this route made, or a 400.
function cleanPath(value, trackId) {
  const folder = `${trackId}/`;
  if (typeof value !== "string" || !value.startsWith(folder) || !FILE_NAME_SHAPE.test(value.slice(folder.length))) {
    throw new HttpError(400, "bad_path", "That upload doesn't belong to this track.");
  }
  return value;
}

// A whole number from a request that must be in a range, or a 400.
function cleanNumber(value, lowest, highest, code, message) {
  if (!Number.isInteger(value) || value < lowest || value > highest) {
    throw new HttpError(400, code, message);
  }
  return value;
}

// Whether a list holds about one entry for every whole second of a track. One
// either way is let through, for the piece of a second at the end.
function hasOnePerSecond(list, durationMilliseconds) {
  return Math.abs(list.length - Math.ceil(durationMilliseconds / 1000)) <= 1;
}

// The byte offsets from a request: one for each whole second, each further
// into the file than the last, and no 5 seconds bigger than a clip may be.
function cleanOffsets(value, bytes, durationMilliseconds) {
  const message = "We couldn't make sense of that MP3. Try saving it again as a normal MP3.";
  if (!Array.isArray(value) || value.length === 0 || !hasOnePerSecond(value, durationMilliseconds)) {
    throw new HttpError(400, "bad_offsets", message);
  }
  let previousOffset = -1;
  for (const offset of value) {
    if (!Number.isInteger(offset) || offset <= previousOffset || offset >= bytes) {
      throw new HttpError(400, "bad_offsets", message);
    }
    previousOffset = offset;
  }
  for (let index = CLIP_SECONDS; index < value.length; index += 1) {
    if (value[index] - value[index - CLIP_SECONDS] > MAXIMUM_CLIP_BYTES) {
      throw new HttpError(400, "bad_offsets", message);
    }
  }
  return value;
}

// The loudness of each second from a request. Left out or empty is fine: the
// game then picks from the whole track.
function cleanLevels(value, durationMilliseconds) {
  if (value === null || value === undefined) {
    return [];
  }
  const message = "Something's off with that track's loudness. Try adding it again.";
  if (!Array.isArray(value)) {
    throw new HttpError(400, "bad_levels", message);
  }
  if (value.length > 0 && !hasOnePerSecond(value, durationMilliseconds)) {
    throw new HttpError(400, "bad_levels", message);
  }
  for (const level of value) {
    cleanNumber(level, LOWEST_LEVEL, HIGHEST_LEVEL, "bad_levels", message);
  }
  return value;
}

// Deletes a stored file. A failure is ignored: it only leaves an unused file
// in a private bucket, and must not undo what the admin did.
async function removeFile(path) {
  await removeObjects([path], SOUNDTRACK_BUCKET).catch(() => {
    return undefined;
  });
}

// The storage path a track has now, or null when it is not uploaded.
async function storedPath(trackId) {
  const rows = await rest(`${SOUNDTRACK_TABLE}?track_id=eq.${trackId}&select=storage_path&limit=1`);
  if (!Array.isArray(rows) || rows.length === 0) {
    return null;
  }
  return rows[0].storage_path;
}

// Turns "the table is not there" into words an admin can act on.
async function withTable(run) {
  try {
    return await run();
  } catch (error) {
    if (isMissingTable(error)) {
      throw new HttpError(503, "not_ready", "The database isn't set up for soundtracks yet. Run migration 016 first.");
    }
    throw error;
  }
}

// Runs `run` with the columns to read: with the tick, or without it when
// migration 018 has not been run yet.
async function withFileFields(run) {
  try {
    return await run(FILE_FIELDS_WITH_TICK);
  } catch (error) {
    if (isMissingTick(error)) {
      return run(FILE_FIELDS);
    }
    throw error;
  }
}

// Checks that storage really holds the file the page described: there, the
// right size, and with sound where the offsets say. Throws a 400 when not.
async function checkStoredFile(file) {
  const storedBytes = await objectSize(file.storage_path, SOUNDTRACK_BUCKET);
  if (storedBytes === null) {
    throw new HttpError(400, "not_uploaded", "That file never arrived. Try uploading it again.");
  }
  if (storedBytes !== file.bytes) {
    throw new HttpError(400, "bad_size", "Only part of that file arrived. Try uploading it again.");
  }
  const lastStart = Math.max(0, file.offsets.length - 1 - CLIP_SECONDS);
  const segment = await readSegment(file, Math.floor(lastStart / 2));
  if (segment === null) {
    throw new HttpError(400, "bad_file", "We couldn't play that file. Make sure it's an MP3.");
  }
}

// Answers { action: "sign" }.
async function signUpload(body) {
  const trackId = await cleanTrackId(body.track_id);
  const path = `${trackId}/${randomUUID()}.mp3`;
  return { upload_url: await signedUploadUrl(path, SOUNDTRACK_BUCKET), path };
}

// Answers { action: "save" }.
async function saveUpload(body, admin) {
  const trackId = await cleanTrackId(body.track_id);
  const path = cleanPath(body.path, trackId);
  const bytes = cleanNumber(body.bytes, 1, MAXIMUM_FILE_BYTES, "bad_size", "Tracks can be up to 40 MB.");
  const duration = cleanNumber(body.duration_ms, 1, MAXIMUM_DURATION_MILLISECONDS, "bad_duration", "That track's length doesn't look right.");
  const file = {
    track_id: trackId,
    storage_path: path,
    bytes,
    duration_ms: duration,
    offsets: cleanOffsets(body.offsets, bytes, duration),
    levels: cleanLevels(body.levels, duration),
    uploaded_by: admin.id,
    uploaded_at: new Date().toISOString(),
  };
  const oldPath = await storedPath(trackId);
  try {
    await checkStoredFile(file);
  } catch (error) {
    // A file that can't be used is not kept, unless the game is using it.
    if (error instanceof HttpError && path !== oldPath) {
      await removeFile(path);
    }
    throw error;
  }
  // A new song starts unticked. For one that is replaced nothing is said
  // about the tick, so it keeps the one it had.
  const rows = await withFileFields((fields) => {
    const row = { ...file };
    if (oldPath === null && fields === FILE_FIELDS_WITH_TICK) {
      row.is_in_game = false;
    }
    return rest(`${SOUNDTRACK_TABLE}?on_conflict=track_id&select=${fields}`, {
      method: "POST",
      body: row,
      prefer: "resolution=merge-duplicates,return=representation",
    });
  });
  if (oldPath !== null && oldPath !== path) {
    await removeFile(oldPath);
  }
  return { file: rows[0] };
}

// Answers ?listen=<track_id>.
async function listenTo(trackId) {
  const path = await storagePathOf(trackId);
  if (path === null) {
    throw new HttpError(404, "not_found", "That track isn't uploaded.");
  }
  return { url: await signedReadUrl(path, SOUNDTRACK_BUCKET, LISTEN_SECONDS) };
}

// Answers { action: "set-in-game" }.
async function setInGame(body) {
  const trackId = await cleanTrackId(body.track_id);
  if (typeof body.is_in_game !== "boolean") {
    throw new HttpError(400, "bad_tick", "Tick it or untick it, and try again.");
  }
  let rows;
  try {
    rows = await rest(`${SOUNDTRACK_TABLE}?track_id=eq.${trackId}&select=${FILE_FIELDS_WITH_TICK}`, {
      method: "PATCH",
      body: { is_in_game: body.is_in_game },
      prefer: "return=representation",
    });
  } catch (error) {
    if (isMissingTick(error)) {
      throw new HttpError(503, "not_ready", "The database isn't set up for this yet. Run migration 018 first.");
    }
    throw error;
  }
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new HttpError(404, "not_found", "That track isn't uploaded.");
  }
  return { file: rows[0] };
}

// Takes a track's file out of the game. Returns whether there was one.
function removeUpload(trackId) {
  return withTable(async () => {
    const path = await storedPath(trackId);
    if (path === null) {
      return false;
    }
    await rest(`${SOUNDTRACK_TABLE}?track_id=eq.${trackId}`, { method: "DELETE" });
    await removeFile(path);
    return true;
  });
}

export default endpoint({
  async GET({ request, response, query }) {
    await requireUser(request, { admin: true });
    response.setHeader("Cache-Control", "no-store");
    if (query.listen !== undefined) {
      return listenTo(query.listen);
    }
    const [files, additions] = await Promise.all([
      withTable(() => {
        return withFileFields((fields) => {
          return restAll(`${SOUNDTRACK_TABLE}?select=${fields}&order=track_id.asc`);
        });
      }),
      readAdditions(),
    ]);
    return { files, additions };
  },

  async POST({ request, body }) {
    const admin = await requireUser(request, { admin: true });
    if (body.action === "sign") {
      return signUpload(body);
    }
    if (body.action === "save") {
      return withTable(() => {
        return saveUpload(body, admin);
      });
    }
    if (body.action === "set-in-game") {
      return withTable(() => {
        return setInGame(body);
      });
    }
    if (body.action === "add-credit") {
      return addCredit(body, admin);
    }
    if (body.action === "add-track") {
      return addTrack(body, admin);
    }
    throw new HttpError(400, "bad_action");
  },

  // Takes something out of the game. Games already played keep their answers,
  // but their clip of a track whose file is gone no longer loads (once the
  // edge forgets it).
  async DELETE({ request, query }) {
    await requireUser(request, { admin: true });
    if (query.credit_track !== undefined) {
      return removeCredit(query.credit_track, query.composer);
    }
    if (query.added_track !== undefined) {
      if (!(await isAddedTrack(query.added_track))) {
        throw new HttpError(404, "not_found", "That song isn't one you added.");
      }
      await removeUpload(query.added_track);
      return removeAddedTrack(query.added_track);
    }
    const wasUploaded = await removeUpload(await cleanTrackId(query.track_id));
    if (!wasUploaded) {
      throw new HttpError(404, "not_found", "That track isn't uploaded.");
    }
    return { deleted: true };
  },
});
