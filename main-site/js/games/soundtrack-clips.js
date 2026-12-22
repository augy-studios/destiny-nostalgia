// Soundtrack clips: how a 5 second piece of a track is named, and which
// moments of a track are worth playing. Pure: no DOM, no fetch, so the page,
// the server and the tests all use it.
//
// A clip reference is "<track id>@<start in whole seconds>", for example
// "destiny-2-12@47": the 5 seconds of that track starting 47 seconds in. The
// database and stored games hold this text. The page only ever gets a sealed
// token for it (api/_lib/clip-token.js), so it can't tell which track it is.

export const CLIP_SECONDS = 5;

// A track is only asked when it is at least this long.
const SHORTEST_TRACK_SECONDS = 6;
// Starts this close to either end are left out: tracks fade in and out.
const OPENING_SECONDS = 3;
const ENDING_SECONDS = 6;
// A clip is too quiet when its mean level is this far under the track's
// loudest second, or under this level altogether (both in dB).
const QUIET_DISTANCE = 20;
const QUIETEST_LEVEL = -50;

const TRACK_ID_SHAPE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const LONGEST_TRACK_ID = 60;
const CLIP_SHAPE = /^([a-z0-9]+(?:-[a-z0-9]+)*)@(0|[1-9][0-9]{0,4})$/;

// Whether a value is shaped like a track id ("destiny-2-12").
export function isTrackId(value) {
  if (typeof value !== "string" || value.length > LONGEST_TRACK_ID) {
    return false;
  }
  return TRACK_ID_SHAPE.test(value);
}

// The clip reference for a track and a start in whole seconds.
export function clipReference(trackId, start) {
  return `${trackId}@${start}`;
}

// What a clip reference names, as { trackId, start }, or null when the text
// is not one. There is only one way to write each clip ("@07" is refused).
export function readClipReference(text) {
  if (typeof text !== "string") {
    return null;
  }
  const parts = CLIP_SHAPE.exec(text);
  if (parts === null || !isTrackId(parts[1])) {
    return null;
  }
  return { trackId: parts[1], start: Number(parts[2]) };
}

// Whether a value is a clip reference (not a sealed token).
export function isClipReference(text) {
  return readClipReference(text) !== null;
}

// Whether the clip starting at a second is loud enough to guess from.
// `levels` holds the loudness of each whole second in dB; a clip that runs
// past the measured seconds is judged on the ones there are.
function isLoudEnough(levels, start, loudestLevel) {
  const clipLevels = levels.slice(start, start + CLIP_SECONDS);
  if (clipLevels.length === 0) {
    return false;
  }
  let sum = 0;
  for (const level of clipLevels) {
    sum += level;
  }
  const meanLevel = sum / clipLevels.length;
  return meanLevel >= loudestLevel - QUIET_DISTANCE && meanLevel > QUIETEST_LEVEL;
}

// The starts (whole seconds, ascending) a clip of an uploaded track may have.
// `file` is { duration_ms, levels }, as the database keeps them. A start is
// not in the first 3 or last 6 seconds, and when the levels are known the
// clip is not (near) silent. When that leaves nothing, every start that fits
// is given. A track shorter than 6 seconds gives an empty list.
export function playableStarts(file) {
  const seconds = file.duration_ms / 1000;
  if (!Number.isFinite(seconds) || seconds < SHORTEST_TRACK_SECONDS) {
    return [];
  }
  let levels = [];
  if (Array.isArray(file.levels)) {
    levels = file.levels;
  }
  let loudestLevel = -Infinity;
  for (const level of levels) {
    loudestLevel = Math.max(loudestLevel, level);
  }

  const fittingStarts = [];
  const goodStarts = [];
  for (let start = 0; start + CLIP_SECONDS <= seconds; start += 1) {
    fittingStarts.push(start);
    if (start < OPENING_SECONDS || start > seconds - ENDING_SECONDS) {
      continue;
    }
    if (levels.length > 0 && !isLoudEnough(levels, start, loudestLevel)) {
      continue;
    }
    goodStarts.push(start);
  }
  if (goodStarts.length > 0) {
    return goodStarts;
  }
  return fittingStarts;
}
