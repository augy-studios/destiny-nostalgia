// What an admin has added to the Soundtrack game's list on the upload page:
// new songs, releases and composers, and extra composers on songs that were
// on the list already. The server and the upload page load this file, and
// both use it to put the additions together with the list that ships with
// the site. Pure: no DOM, no fetch.
//
// The additions, as the server hands them out:
//
//   { composers: [{ id, name }],
//     releases:  [{ slug, name, game, year (or null: not asked) }],
//     tracks:    [{ id, release, disc, number, title, composers, seconds }],
//     credits:   [{ track_id, composer }] }
//
// A track is shaped like one in soundtrack-tracks.js, but its number may be
// null. The list that ships with the site always wins: an addition with an id
// it already has is left out.

import { COMPOSERS, RELEASES } from "./soundtrack-catalogue.js";
import { TRACKS } from "./soundtrack-tracks.js";

export const NO_ADDITIONS = { composers: [], releases: [], tracks: [], credits: [] };

// The longest texts an admin can add.
export const LONGEST_COMPOSER_NAME = 60;
export const LONGEST_RELEASE_NAME = 60;
export const LONGEST_TITLE = 120;
// The year each game's first soundtrack came out. A release can't be older,
// and an older one would leave no fair wrong answers beside it.
export const FIRST_YEARS = { d1: 2014, d2: 2017 };

// Makes two spellings of the same words equal: no accents, no capitals, no
// apostrophes, "&" as "and", every other mark a space. "Hashladûn's Fall" ->
// "hashladuns fall", "Fallen S.A.B.E.R." -> "fallen saber".
export function foldText(text) {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’‘`´]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/([a-z]{2}) s\b(?! [a-z]\b)/g, "$1s") // an apostrophe a ripper made a "_"
    .replace(/\b([a-z]) (?=[a-z]\b)/g, "$1") // letters with dots, "S.A.B.E.R."
    .trim();
}

// Whether two names are spelt the same, give or take capitals and marks. Names
// in another alphabet fold to nothing, so those are compared as they are.
export function isSameName(first, second) {
  const firstFolded = foldText(first);
  const secondFolded = foldText(second);
  if (firstFolded === "" || secondFolded === "") {
    return first.trim().toLowerCase() === second.trim().toLowerCase();
  }
  return firstFolded === secondFolded;
}

// The composer with this name or alias among some composers, or undefined.
export function composerNamed(composers, name) {
  return composers.find((composer) => {
    return [composer.name, ...composer.aliases].some((spelling) => {
      return isSameName(spelling, name);
    });
  });
}

// The entries of `added` whose id is not in `shipped`. idName is the key that
// holds the id.
function onlyNew(shipped, added, idName) {
  const shippedIds = new Set(
    shipped.map((entry) => {
      return entry[idName];
    }),
  );
  return added.filter((entry) => {
    return !shippedIds.has(entry[idName]);
  });
}

// The whole list with the additions in it:
//   composers, releases, tracks   shaped like the lists that ship with the
//                                 site. A release that was added has no cover
//                                 (null) and no years to avoid
//   added { composers, releases, tracks }
//                                 the names a game has to carry with it: every
//                                 composer that was added, or that the game
//                                 would not suggest otherwise, and every
//                                 release and song that was added
// A composer or release that no track uses (any more) is left out, and so is
// a track or credit that names something that isn't there.
export function mergedCatalogue(additions) {
  const newComposers = onlyNew(COMPOSERS, additions.composers, "id").map((composer) => {
    return { id: composer.id, name: composer.name, aliases: [] };
  });
  const newReleases = onlyNew(RELEASES, additions.releases, "slug").map((release) => {
    return { slug: release.slug, name: release.name, game: release.game, year: release.year, avoidYears: [], cover: null };
  });
  const composerIds = new Set(
    [...COMPOSERS, ...newComposers].map((composer) => {
      return composer.id;
    }),
  );
  const releaseSlugs = new Set(
    [...RELEASES, ...newReleases].map((release) => {
      return release.slug;
    }),
  );

  const newTracks = onlyNew(TRACKS, additions.tracks, "id").filter((track) => {
    const hasKnownComposers = track.composers.every((composerId) => {
      return composerIds.has(composerId);
    });
    return releaseSlugs.has(track.release) && hasKnownComposers;
  });
  const extraComposers = new Map();
  for (const credit of additions.credits) {
    if (!composerIds.has(credit.composer)) {
      continue;
    }
    if (!extraComposers.has(credit.track_id)) {
      extraComposers.set(credit.track_id, []);
    }
    extraComposers.get(credit.track_id).push(credit.composer);
  }
  const tracks = [...TRACKS, ...newTracks].map((track) => {
    if (!extraComposers.has(track.id)) {
      return track;
    }
    return { ...track, composers: [...new Set([...track.composers, ...extraComposers.get(track.id)])] };
  });

  const usedComposers = new Set(
    tracks.flatMap((track) => {
      return track.composers;
    }),
  );
  const usedReleases = new Set(
    newTracks.map((track) => {
      return track.release;
    }),
  );
  const shownComposers = newComposers.filter((composer) => {
    return usedComposers.has(composer.id);
  });
  const shownReleases = newReleases.filter((release) => {
    return usedReleases.has(release.slug);
  });
  const creditedGuests = COMPOSERS.filter((composer) => {
    return composer.isGuest === true && usedComposers.has(composer.id);
  });
  return {
    composers: [...COMPOSERS, ...shownComposers],
    releases: [...RELEASES, ...shownReleases],
    tracks: tracks,
    added: { composers: [...shownComposers, ...creditedGuests], releases: shownReleases, tracks: newTracks },
  };
}
