// The uploaded soundtrack files, server side only: which tracks have an MP3
// (soundtrackFiles, for building a game) and the bytes of one 5 second clip
// (readClip, for GET /api/clip). The files are in a private bucket and the
// table is destinycorridors_soundtrack_files (migration 016).
//
// An MP3 is a row of small frames that can each be played on their own, so a
// clip is simply the bytes between two frames. The table keeps where the
// frame for every whole second starts.

import { downloadObjectRange, rest, restAll, UpstreamError } from "./supabase.js";
import { CLIP_SECONDS, isTrackId } from "../../js/games/soundtrack-clips.js";

export const SOUNDTRACK_BUCKET = "destinycorridors-soundtrack";
export const SOUNDTRACK_TABLE = "destinycorridors_soundtrack_files";

// No real 5 seconds of MP3 comes near this (the highest bit rate is 200 KB).
export const MAXIMUM_CLIP_BYTES = 1024 * 1024;
// How long the info base's previews are, and the most bytes one may take: a
// Vercel function can't send more than about 4.5 MB.
export const PREVIEW_SECONDS = 30;
const MAXIMUM_PREVIEW_BYTES = 4 * 1024 * 1024;
// The song of the Tower's jukebox in Explore, and how many seconds of it play there.
export const JUKEBOX_TRACK = "hope-for-the-future-01";
export const JUKEBOX_SECONDS = 20;

// PostgREST's and Postgres's own codes for a table that does not exist.
const MISSING_TABLE_PATTERN = /PGRST205|42P01/;

// Whether an error means migration 016 has not been run yet.
export function isMissingTable(error) {
  return error instanceof UpstreamError && MISSING_TABLE_PATTERN.test(error.message);
}

// Whether an error means migration 018 (is_in_game) has not been run yet.
export function isMissingTick(error) {
  return error instanceof UpstreamError && error.message.includes("is_in_game");
}

// Every uploaded track the game may ask about, as [{ track_id, duration_ms,
// levels }] in track id order: the ones an admin left ticked (all of them
// before migration 018). An empty list while the table does not exist.
export async function soundtrackFiles() {
  const everything = `${SOUNDTRACK_TABLE}?select=track_id,duration_ms,levels&order=track_id.asc`;
  try {
    try {
      return await restAll(`${everything}&is_in_game=is.true`);
    } catch (error) {
      if (isMissingTick(error)) {
        return await restAll(everything);
      }
      throw error;
    }
  } catch (error) {
    if (isMissingTable(error)) {
      return [];
    }
    throw error;
  }
}

// Every uploaded track, ticked or not, as [{ track_id, duration_ms,
// storage_path }]. An empty list while the table does not exist.
export async function uploadedFiles() {
  try {
    return await restAll(`${SOUNDTRACK_TABLE}?select=track_id,duration_ms,storage_path&order=track_id.asc`);
  } catch (error) {
    if (isMissingTable(error)) {
      return [];
    }
    throw error;
  }
}

// The bit rates (kilobits a second) and sample rates of Layer III, by the
// numbers in a frame's header. MPEG 1 first, then MPEG 2 and 2.5.
const BIT_RATES_MPEG_1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const BIT_RATES_MPEG_2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
const SAMPLE_RATES = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };

// The length in bytes of the MP3 frame starting at a position, or 0 when no
// Layer III frame starts there.
function frameLength(bytes, position) {
  if (position + 4 > bytes.length) {
    return 0;
  }
  if (bytes[position] !== 0xff || (bytes[position + 1] & 0xe0) !== 0xe0) {
    return 0;
  }
  const version = (bytes[position + 1] >> 3) & 3;
  const layer = (bytes[position + 1] >> 1) & 3;
  const bitRateIndex = bytes[position + 2] >> 4;
  const sampleRateIndex = (bytes[position + 2] >> 2) & 3;
  const padding = (bytes[position + 2] >> 1) & 1;
  if (version === 1 || layer !== 1 || bitRateIndex === 0 || bitRateIndex === 15 || sampleRateIndex === 3) {
    return 0;
  }
  let bitRate = BIT_RATES_MPEG_2[bitRateIndex];
  let frameFactor = 72000;
  if (version === 3) {
    bitRate = BIT_RATES_MPEG_1[bitRateIndex];
    frameFactor = 144000;
  }
  return Math.floor((frameFactor * bitRate) / SAMPLE_RATES[version][sampleRateIndex]) + padding;
}

// Whether a frame is the note some encoders put first (how long the whole
// track is, for a player's progress bar) rather than sound.
function isInformationFrame(frame) {
  const start = frame.subarray(0, 64).toString("latin1");
  return start.includes("Xing") || start.includes("Info") || start.includes("VBRI");
}

// Keeps only whole MP3 frames from the start of some bytes, and nothing after
// the last one: the end of a file can hold a tag with the track's name. The
// information frame is dropped too, as it gives away the track's length.
// Returns null when the bytes do not start with a frame.
export function onlyFrames(bytes) {
  let start = 0;
  let end = 0;
  let length = frameLength(bytes, 0);
  if (length > 0 && isInformationFrame(bytes.subarray(0, length))) {
    start = length;
  }
  while (length > 0 && end + length <= bytes.length) {
    end += length;
    length = frameLength(bytes, end);
  }
  if (end <= start) {
    return null;
  }
  return bytes.subarray(start, end);
}

// The bytes of some seconds (5, a clip, unless told otherwise) of an uploaded
// file from a whole second on, or null when the file does not hold them.
// `file` is { storage_path, bytes, offsets }. The first few hundredths can be silent, because an MP3
// frame may lean on the ones before it.
export async function readSegment(file, start, seconds = CLIP_SECONDS) {
  let mostBytes = MAXIMUM_CLIP_BYTES;
  if (seconds > CLIP_SECONDS) {
    mostBytes = MAXIMUM_PREVIEW_BYTES;
  }
  const firstByte = file.offsets[start];
  if (firstByte === undefined) {
    return null;
  }
  let endByte = file.offsets[start + seconds];
  if (endByte === undefined) {
    endByte = file.bytes;
  }
  if (endByte <= firstByte || endByte - firstByte > mostBytes) {
    return null;
  }
  const bytes = await downloadObjectRange(file.storage_path, firstByte, endByte, SOUNDTRACK_BUCKET);
  if (bytes === null) {
    return null;
  }
  return onlyFrames(bytes);
}

// The bytes of a clip, { trackId, start } as read from a clip token, or null
// when the track is not uploaded (any more) or has no such 5 seconds.
export async function readClip({ trackId, start }) {
  let rows;
  try {
    rows = await rest(`${SOUNDTRACK_TABLE}?track_id=eq.${trackId}&select=storage_path,bytes,offsets&limit=1`);
  } catch (error) {
    if (isMissingTable(error)) {
      return null;
    }
    throw error;
  }
  if (!Array.isArray(rows) || rows.length === 0) {
    return null;
  }
  return readSegment(rows[0], start);
}

// The second a preview of some seconds starts at: where the loudest stretch of
// that length is, which is where a song is at its liveliest. `levels` is the
// loudness of each second in dB.
export function previewStart(levels, seconds = PREVIEW_SECONDS) {
  let best = 0;
  let bestSum = -Infinity;
  for (let start = 0; start + seconds <= levels.length; start += 1) {
    let sum = 0;
    for (const level of levels.slice(start, start + seconds)) {
      sum += Math.pow(10, level / 10);
    }
    if (sum > bestSum) {
      best = start;
      bestSum = sum;
    }
  }
  return best;
}

// One uploaded track's row, or null.
async function readFile(trackId, columns) {
  if (!isTrackId(trackId)) {
    return null;
  }
  try {
    const rows = await rest(`${SOUNDTRACK_TABLE}?track_id=eq.${trackId}&select=${columns}&limit=1`);
    if (!Array.isArray(rows) || rows.length === 0) {
      return null;
    }
    return rows[0];
  } catch (error) {
    if (isMissingTable(error)) {
      return null;
    }
    throw error;
  }
}

// The bytes of a track's 30 second preview, or null when it isn't uploaded.
// isCurrent is asked whether the file is still the one the page meant.
export async function readPreview(trackId, isCurrent) {
  const file = await readFile(trackId, "storage_path,bytes,offsets,levels");
  if (file === null || !isCurrent(file.storage_path)) {
    return null;
  }
  return readSegment(file, previewStart(file.levels), PREVIEW_SECONDS);
}

// The bytes of the bit of its song that the jukebox plays, or null while the
// song isn't uploaded.
export async function readJukebox() {
  const file = await readFile(JUKEBOX_TRACK, "storage_path,bytes,offsets,levels");
  if (file === null) {
    return null;
  }
  return readSegment(file, previewStart(file.levels, JUKEBOX_SECONDS), JUKEBOX_SECONDS);
}

// Where a track's file is in storage, or null when it isn't uploaded.
export async function storagePathOf(trackId) {
  const file = await readFile(trackId, "storage_path");
  if (file === null) {
    return null;
  }
  return file.storage_path;
}
