// The music that plays in the background of Destinillion and Fishing: whole
// tracks from the uploaded soundtrack files (api/_lib/soundtrack.js), but only
// the ones the Destiny games themselves play in orbit (Destinillion) or in a
// place that has a pond (Fishing, js/games/soundtrack-places.js). While one of
// Destiny's yearly events is on, both play that event's songs instead
// (js/games/soundtrack-events.js). Server side only.
//
// The orbit list is the site owner's, from the video "10 Years of Destiny and
// Destiny 2 Orbit Music". It holds every track in that video, uploaded or not:
// one that isn't uploaded is left out, and joins in by itself once it is.
//
// The tags at the front of a file, where the cover picture is (up to 3 MB), are
// left out: a track is sent from its first moment of sound.
//
// A track is sent in parts, because a Vercel function can't send more than
// about 4.5 MB in one reply and a track can be 14 MB.

import { createHash } from "node:crypto";
import { downloadObjectRange, rest } from "./supabase.js";
import { eventAt, EVENTS } from "../../js/games/soundtrack-events.js";
import { placesOfTrack, placeSlug, POND_PLACES, pondTrackIds, nearbyPlaceSlugs } from "../../js/games/soundtrack-places.js";
import { isMissingTable, SOUNDTRACK_BUCKET, SOUNDTRACK_TABLE } from "./soundtrack.js";

// Track ids from js/games/soundtrack-tracks.js, in the order of the video.
export const ORBIT_TRACKS = [
  "destiny-14", // The Great Unknown
  "the-taken-king-23", // All Part of the Plan
  "the-taken-king-03", // Remembrance
  "rise-of-iron-02", // Elegy
  "destiny-2-02", // Last Rite
  "destiny-2-12", // View from Orbit
  "destiny-2-14", // New Dawn
  "destiny-2-31", // Riptide
  "destiny-2-37", // Voyage
  "curse-of-osiris-warmind-02", // Convergence, Part 1
  "curse-of-osiris-warmind-04", // The Wake
  "curse-of-osiris-warmind-07", // Tree of Probabilities
  "curse-of-osiris-warmind-12", // Warmind
  "forsaken-03", // Thin Line
  "forsaken-19", // The Man They Called Cayde
  "forsaken-20", // Darkness Gathers
  "forsaken-27", // Fall of the Eliksni
  "shadowkeep-04", // Call to Arms
  "shadowkeep-05", // Whispers in the Dark
  "shadowkeep-07", // Dark Horizons
  "shadowkeep-09", // Solitude
  "beyond-light-05", // Reservations
  "beyond-light-06", // Deep Stone Lullaby
  "beyond-light-09", // Unveiled
  "beyond-light-31", // Athanasia
  "the-witch-queen-01", // The Witch Queen
  "the-witch-queen-10", // Hidden Truth
  "the-witch-queen-32", // The Witness
  "lightfall-18", // Tenebrium
  "lightfall-31", // Diffracted Truth
  "the-final-shape-20", // Hope in Bloom
  "the-final-shape-37", // Only Echoes Remain
];

// The most bytes in one part.
export const PART_BYTES = 3 * 1024 * 1024;

// How loud every track is made, in dB: quiet enough to sit under a game.
const TARGET_LEVEL = -24;
// A track is never turned down below, or up above, this.
const LOWEST_GAIN = 0.15;
const HIGHEST_GAIN = 1.5;

// How much to turn a track up or down so they all sound about as loud, from
// the loudness of each of its seconds in dB. The loud seconds count most, as
// they do to an ear.
export function gainFor(levels) {
  if (!Array.isArray(levels) || levels.length === 0) {
    return 0.5;
  }
  let sum = 0;
  for (const level of levels) {
    sum += Math.pow(10, level / 10);
  }
  const average = 10 * Math.log10(sum / levels.length);
  const gain = Math.pow(10, (TARGET_LEVEL - average) / 20);
  return Math.round(Math.max(LOWEST_GAIN, Math.min(HIGHEST_GAIN, gain)) * 1000) / 1000;
}

// A short name for one uploaded file. A track that is uploaded again gets
// another, so a browser never mixes parts of the two.
export function versionOf(storagePath) {
  return createHash("sha256").update(storagePath).digest("hex").slice(0, 12);
}

// Every track that can be had whole.
const WHOLE_TRACKS = new Set(ORBIT_TRACKS);
for (const place of POND_PLACES) {
  for (const trackId of pondTrackIds(placeSlug(place))) {
    WHOLE_TRACKS.add(trackId);
  }
}

for (const event of EVENTS) {
  for (const trackId of event.trackIds) {
    WHOLE_TRACKS.add(trackId);
  }
}

// Some tracks with the uploaded songs of the event that is on now after them,
// marked `isEvent`: the page plays one of those only now and then. The same
// tracks when no event is on.
async function withEventTracks(tracks) {
  const event = eventAt(Date.now());
  if (event === null) {
    return tracks;
  }
  const songs = await uploadedOf(event.trackIds);
  return tracks.concat(songs.map((song) => {
    return { ...song, isEvent: true };
  }));
}

// The rows of some tracks, or an empty list while migration 016 has not
// been run.
async function readRows(trackIds, columns) {
  try {
    return await rest(`${SOUNDTRACK_TABLE}?track_id=in.(${trackIds.join(",")})&select=${columns}`);
  } catch (error) {
    if (isMissingTable(error)) {
      return [];
    }
    throw error;
  }
}

// Every orbit track that is uploaded, for the page to pick from:
// [{ id, version, parts, gain, seconds }], in the order of ORBIT_TRACKS. During
// an event, that event's songs come after them (see withEventTracks).
export async function orbitTracks() {
  return withEventTracks(await uploadedOf(ORBIT_TRACKS));
}

// The same for the pond in a place, by its slug ("black-garden"). null for a
// place without a pond. Tracks we only think are heard there play while none
// that surely is has been uploaded. A raid or a social space with
// nothing uploaded gives the music of the destination it is in.
export async function pondTracks(slug) {
  const isPond = POND_PLACES.some((place) => {
    return placeSlug(place) === slug;
  });
  if (!isPond) {
    return null;
  }
  let tracks = await surestOf(slug);
  if (tracks.length === 0) {
    for (const destination of nearbyPlaceSlugs(slug)) {
      tracks = tracks.concat(await surestOf(destination));
    }
  }
  return withEventTracks(tracks);
}

// A place's uploaded tracks that are surely heard there, or, when there are
// none, the ones that probably are.
async function surestOf(slug) {
  const tracks = await uploadedOf(pondTrackIds(slug));
  const sureTracks = tracks.filter((track) => {
    return placesOfTrack(track.id).isSure;
  });
  if (sureTracks.length > 0) {
    return sureTracks;
  }
  return tracks;
}

// The ones of some tracks that are uploaded, as the page needs them.
async function uploadedOf(trackIds) {
  if (trackIds.length === 0) {
    return [];
  }
  const rows = await readRows(trackIds, "track_id,storage_path,bytes,duration_ms,levels,sound_start:offsets->0");
  const tracks = [];
  for (const id of trackIds) {
    const row = rows.find((candidate) => {
      return candidate.track_id === id;
    });
    if (row !== undefined) {
      tracks.push({
        id,
        version: versionOf(row.storage_path),
        parts: Math.ceil((row.bytes - row.sound_start) / PART_BYTES),
        gain: gainFor(row.levels),
        seconds: Math.round(row.duration_ms / 1000),
      });
    }
  }
  return tracks;
}

// The bytes of one part (from 0) of a track, or null when the track is
// on none of the lists, not uploaded, uploaded again since, or has no such part.
export async function readOrbitPart(trackId, version, part) {
  if (!WHOLE_TRACKS.has(trackId) || !Number.isInteger(part) || part < 0) {
    return null;
  }
  const rows = await readRows([trackId], "storage_path,bytes,sound_start:offsets->0");
  if (rows.length === 0 || versionOf(rows[0].storage_path) !== version) {
    return null;
  }
  const start = rows[0].sound_start + part * PART_BYTES;
  if (start >= rows[0].bytes) {
    return null;
  }
  const end = Math.min(start + PART_BYTES, rows[0].bytes);
  return downloadObjectRange(rows[0].storage_path, start, end, SOUNDTRACK_BUCKET);
}
