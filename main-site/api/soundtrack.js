// GET /api/soundtrack: the whole soundtrack list, for the info base.
//   { releases: [{ slug, name, game, year, cover }],
//     tracks: [{ id, title, release, disc, number, composers, places, isSure,
//                seconds, version }] }
// `composers` are names. `places` is where in the games it plays (null when
// nobody could place it) and isSure whether a source says so. `seconds` and
// `version` are null for a track that isn't uploaded; with a version its
// preview is at /api/clip?preview=<id>&version=<version>.

import { endpoint } from "./_lib/http.js";
import { versionOf } from "./_lib/orbit-music.js";
import { uploadedFiles } from "./_lib/soundtrack.js";
import { soundtrackCatalogue } from "./_lib/soundtrack-additions.js";
import { placesOfTrack } from "../js/games/soundtrack-places.js";

// One track as the page shows it. `file` is undefined when it isn't uploaded.
function presentTrack(track, composerNames, file) {
  const shown = {
    id: track.id,
    title: track.title,
    release: track.release,
    disc: track.disc,
    number: track.number,
    composers: track.composers.map((composerId) => {
      return composerNames.get(composerId);
    }),
    places: null,
    isSure: false,
    seconds: null,
    version: null,
  };
  const found = placesOfTrack(track.id);
  if (found !== null) {
    shown.places = found.places;
    shown.isSure = found.isSure;
  }
  if (file !== undefined) {
    shown.seconds = Math.round(file.duration_ms / 1000);
    shown.version = versionOf(file.storage_path);
  }
  return shown;
}

export default endpoint("GET", async ({ response }) => {
  const [catalogue, files] = await Promise.all([soundtrackCatalogue(), uploadedFiles()]);
  const composerNames = new Map(catalogue.composers.map((composer) => {
    return [composer.id, composer.name];
  }));
  const filesById = new Map(files.map((file) => {
    return [file.track_id, file];
  }));
  // Short, so a song that was just uploaded shows up within a minute or two.
  response.setHeader("Cache-Control", "public, max-age=0, s-maxage=60, stale-while-revalidate=120");
  return {
    releases: catalogue.releases.map(({ slug, name, game, year, cover }) => {
      return { slug, name, game, year, cover };
    }),
    tracks: catalogue.tracks.map((track) => {
      return presentTrack(track, composerNames, filesById.get(track.id));
    }),
  };
});
