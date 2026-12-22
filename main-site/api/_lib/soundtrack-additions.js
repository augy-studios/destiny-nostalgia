// What an admin adds to the Soundtrack game's list: reading it, for building
// a game, and changing it, for /api/admin/soundtrack. The rows are in
// destinycorridors_soundtrack_additions (migration 017), and
// js/games/soundtrack-additions.js puts them together with the list that
// ships with the site.
//
// A new song can bring a new release and new composers. Those are written
// first and the song last, so when something fails halfway there is no song
// that points at nothing: what is left over isn't used by any track, so it
// doesn't show anywhere, and trying again picks it up by its name.

import { createHash } from "node:crypto";
import { HttpError } from "./http.js";
import { rest, restAll } from "./supabase.js";
import { isMissingTable } from "./soundtrack.js";
import {
  composerNamed,
  FIRST_YEARS,
  foldText,
  isSameName,
  LONGEST_COMPOSER_NAME,
  LONGEST_RELEASE_NAME,
  LONGEST_TITLE,
  mergedCatalogue,
  NO_ADDITIONS,
} from "../../js/games/soundtrack-additions.js";
import { isTrackId } from "../../js/games/soundtrack-clips.js";

const ADDITIONS_TABLE = "destinycorridors_soundtrack_additions";
const MOST_COMPOSERS = 20;
const LONGEST_SLUG = 40;
const LONGEST_TRACK_ID = 60;
const LONGEST_TRACK_SECONDS = 2 * 60 * 60;

// ---------------------------------------------------------------- reading

// Everything that was added, or null while the table does not exist.
export async function readAdditions() {
  let rows = [];
  try {
    rows = await restAll(`${ADDITIONS_TABLE}?select=kind,id,track_id,data&order=added_at.asc,id.asc`);
  } catch (error) {
    if (isMissingTable(error)) {
      return null;
    }
    throw error;
  }
  const additions = { composers: [], releases: [], tracks: [], credits: [] };
  for (const row of rows) {
    if (row.kind === "composer") {
      additions.composers.push({ id: row.id, name: row.data.name });
    } else if (row.kind === "release") {
      additions.releases.push({ slug: row.id, name: row.data.name, game: row.data.game, year: row.data.year });
    } else if (row.kind === "track") {
      additions.tracks.push({ id: row.id, ...row.data });
    } else if (row.kind === "credit") {
      additions.credits.push({ track_id: row.track_id, composer: row.data.composer });
    }
  }
  return additions;
}

// The whole list a game is made from (see mergedCatalogue).
export async function soundtrackCatalogue() {
  const additions = await readAdditions();
  if (additions === null) {
    return mergedCatalogue(NO_ADDITIONS);
  }
  return mergedCatalogue(additions);
}

// The additions, or a 503 an admin can act on while there is no table.
async function requireAdditions() {
  const additions = await readAdditions();
  if (additions === null) {
    throw new HttpError(503, "not_ready", "The database isn't set up for adding songs and composers yet. Run migration 017 first.");
  }
  return additions;
}

// ---------------------------------------------------------------- checking

// A text from a request on one line, or a 400 when it is empty or too long.
function cleanText(value, longest, message) {
  let text = "";
  if (typeof value === "string") {
    text = value.normalize("NFC").replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim();
  }
  if (text === "" || text.length > longest) {
    throw new HttpError(400, "bad_text", message);
  }
  return text;
}

// A whole number from a request that must be in a range, or a 400.
function cleanNumber(value, lowest, highest, message) {
  if (!Number.isInteger(value) || value < lowest || value > highest) {
    throw new HttpError(400, "bad_number", message);
  }
  return value;
}

// The track with this id in the list, or a 400.
function knownTrack(catalogue, trackId) {
  const track = catalogue.tracks.find((candidate) => {
    return candidate.id === trackId;
  });
  if (track === undefined) {
    throw new HttpError(400, "bad_track", "We don't know that track.");
  }
  return track;
}

// A name as an id: "Jane Doe" -> "jane-doe". One that has no letters we can
// use, in another alphabet say, gets a short code of its own.
function idFromName(name, longest) {
  const id = foldText(name).replace(/ /g, "-").slice(0, longest).replace(/-+$/, "");
  if (id === "") {
    return `n${createHash("sha256").update(name).digest("hex").slice(0, 10)}`;
  }
  return id;
}

// The id itself when it is free, else with the first free number after it.
function freeId(id, takenIds, longest) {
  let candidate = id;
  for (let number = 2; takenIds.includes(candidate); number += 1) {
    const ending = `-${number}`;
    candidate = `${id.slice(0, longest - ending.length).replace(/-+$/, "")}${ending}`;
  }
  return candidate;
}

// ---------------------------------------------------------------- writing

// Writes one row.
async function writeRow(admin, kind, id, trackId, data) {
  await rest(`${ADDITIONS_TABLE}?on_conflict=kind,id`, {
    method: "POST",
    body: { kind: kind, id: id, track_id: trackId, data: data, added_by: admin.id, added_at: new Date().toISOString() },
    prefer: "resolution=merge-duplicates,return=minimal",
  });
}

// The ids of some composers by their names. Anybody we don't have yet is
// added. A composer no song uses any more isn't in the catalogue, so adding
// them again writes their name anew: that is how a slip gets fixed.
async function composerIdsOf(names, catalogue, admin) {
  const known = [...catalogue.composers];
  const ids = [];
  for (const name of names) {
    let composer = composerNamed(known, name);
    if (composer === undefined) {
      const takenIds = known.map((entry) => {
        return entry.id;
      });
      composer = { id: freeId(idFromName(name, LONGEST_SLUG), takenIds, LONGEST_SLUG), name: name, aliases: [] };
      await writeRow(admin, "composer", composer.id, null, { name: name });
      known.push(composer);
    }
    if (!ids.includes(composer.id)) {
      ids.push(composer.id);
    }
  }
  return ids;
}

// A composer's name from a request, or a 400.
function cleanComposerName(value) {
  return cleanText(value, LONGEST_COMPOSER_NAME, `Composer names need to be 1 to ${LONGEST_COMPOSER_NAME} characters.`);
}

// { action: "add-credit", track_id, name }: one more composer on a track.
export async function addCredit(body, admin) {
  const additions = await requireAdditions();
  const catalogue = mergedCatalogue(additions);
  const track = knownTrack(catalogue, body.track_id);
  const name = cleanComposerName(body.name);
  if (track.composers.length >= MOST_COMPOSERS) {
    throw new HttpError(400, "too_many", `A song can have up to ${MOST_COMPOSERS} composers.`);
  }
  const [composerId] = await composerIdsOf([name], catalogue, admin);
  if (!track.composers.includes(composerId)) {
    await writeRow(admin, "credit", `${track.id}/${composerId}`, track.id, { composer: composerId });
  }
  return { additions: await requireAdditions() };
}

// The release a new song is from: the slug of one on the list, or a new one,
// which is written.
async function releaseOf(body, catalogue, admin) {
  if (body.new_release === null || body.new_release === undefined) {
    const release = catalogue.releases.find((candidate) => {
      return candidate.slug === body.release;
    });
    if (release === undefined) {
      throw new HttpError(400, "bad_release", "Choose which release the song is from.");
    }
    return release.slug;
  }
  const name = cleanText(body.new_release.name, LONGEST_RELEASE_NAME, `The release needs a name, up to ${LONGEST_RELEASE_NAME} characters.`);
  const { game } = body.new_release;
  if (!["d1", "d2"].includes(game)) {
    throw new HttpError(400, "bad_game", "Say whether it's from Destiny 1 or Destiny 2.");
  }
  const nextYear = new Date().getUTCFullYear() + 1;
  let { year } = body.new_release;
  if (year !== null) {
    year = cleanNumber(year, FIRST_YEARS[game], nextYear, `The year has to be between ${FIRST_YEARS[game]} and ${nextYear} for that game.`);
  }
  const sameRelease = catalogue.releases.find((candidate) => {
    return isSameName(candidate.name, name);
  });
  if (sameRelease !== undefined) {
    throw new HttpError(409, "release_exists", `${sameRelease.name} is on the list already. Choose it there instead.`);
  }
  const takenSlugs = catalogue.releases.map((candidate) => {
    return candidate.slug;
  });
  const slug = freeId(idFromName(name, LONGEST_SLUG), takenSlugs, LONGEST_SLUG);
  await writeRow(admin, "release", slug, null, { name: name, game: game, year: year });
  return slug;
}

// { action: "add-track", title, composers (names), seconds, disc, number,
// release or new_release { name, game, year (or null) } }: a song we don't have.
export async function addTrack(body, admin) {
  const additions = await requireAdditions();
  const catalogue = mergedCatalogue(additions);
  const title = cleanText(body.title, LONGEST_TITLE, `The song needs a title, up to ${LONGEST_TITLE} characters.`);
  const seconds = cleanNumber(body.seconds, 1, LONGEST_TRACK_SECONDS, "That song's length doesn't look right.");
  let number = null;
  if (body.number !== null && body.number !== undefined) {
    number = cleanNumber(body.number, 1, 999, "That track number doesn't look right.");
  }
  let disc = 1;
  if (body.disc !== null && body.disc !== undefined) {
    disc = cleanNumber(body.disc, 1, 99, "That disc number doesn't look right.");
  }
  if (!Array.isArray(body.composers) || body.composers.length === 0 || body.composers.length > MOST_COMPOSERS) {
    throw new HttpError(400, "bad_composers", `A song needs at least one composer, and up to ${MOST_COMPOSERS}.`);
  }
  const names = body.composers.map(cleanComposerName);
  const sameTrack = catalogue.tracks.find((track) => {
    return track.release === body.release && isSameName(track.title, title);
  });
  if (sameTrack !== undefined && !body.new_release) {
    throw new HttpError(409, "track_exists", `${sameTrack.title} is on the list already. Close this and pick it from the list.`);
  }

  const release = await releaseOf(body, catalogue, admin);
  const composers = await composerIdsOf(names, catalogue, admin);
  const takenIds = catalogue.tracks.map((track) => {
    return track.id;
  });
  // "x-" keeps these apart from every id that ships with the site.
  const plainId = `x-${release}-${idFromName(title, LONGEST_TRACK_ID)}`.slice(0, LONGEST_TRACK_ID).replace(/-+$/, "");
  const trackId = freeId(plainId, takenIds, LONGEST_TRACK_ID);
  await writeRow(admin, "track", trackId, trackId, { release: release, disc: disc, number: number, title: title, composers: composers, seconds: seconds });
  return { track_id: trackId, additions: await requireAdditions() };
}

// Takes one composer off a track again. Only one an admin added: the list
// that ships with the site has no rows here.
export async function removeCredit(trackId, composerId) {
  if (!isTrackId(trackId) || !isTrackId(composerId)) {
    throw new HttpError(400, "bad_track", "We don't know that track.");
  }
  await requireAdditions();
  await rest(`${ADDITIONS_TABLE}?kind=eq.credit&id=eq.${encodeURIComponent(`${trackId}/${composerId}`)}`, { method: "DELETE" });
  return { additions: await requireAdditions() };
}

// Takes a song an admin added off the list, with the composers that were put
// on it later. The caller has removed its file.
export async function removeAddedTrack(trackId) {
  await rest(`${ADDITIONS_TABLE}?track_id=eq.${trackId}`, { method: "DELETE" });
  return { additions: await requireAdditions() };
}

// Whether a track is one an admin added.
export async function isAddedTrack(trackId) {
  if (!isTrackId(trackId)) {
    return false;
  }
  const additions = await requireAdditions();
  return additions.tracks.some((track) => {
    return track.id === trackId;
  });
}
