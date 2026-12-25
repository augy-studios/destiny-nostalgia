// Soundtrack: 5 seconds of an official Destiny soundtrack play, and the
// player says what it is called, which game and release it is from, who
// composed it, where in the games it plays and which year the soundtrack came out. The same spirit as Flavour Text
// (js/games/flavour-core.js), whose small helpers it borrows:
//
// - One answer is enough to lock in a track; every extra one that is right
//   earns more. A wrong one costs nothing.
// - The song's title is typed and picked from the titles of every song in the
//   track list, uploaded or not, so the suggestions give nothing away. Songs
//   that share a title all count as right.
// - The composers are a list the player builds, never longer than the track's
//   real number of composers, so ticking everyone is no use. Each right one
//   earns an equal share of the part.
// - Where it plays is a list too, with the same limit and the same shares. It is
//   asked only when a source says where (isSure in js/games/soundtrack-places.js):
//   a good guess of ours isn't fair to mark anybody by. When it isn't asked, its
//   points are shared out among the other parts.
// - The game is asked only when both games have music to play (see g below).
//   When it is not, its points are shared out among the other parts, so a
//   perfect answer is always 1000.
// - The year is asked only when all four releases on offer have one. Music of
//   the Spheres has none everybody would agree on. If only its own tracks left
//   the year out, that would give them away, so it goes for every question it
//   is offered in. The points are shared out in the same way.
// - There is no time limit, but the engine's speed factor counts. A track's
//   clock runs only while it is open (isTurnOpen).
//
// The rules (setup to turnOutcome) are pure. The questions come in the
// context, built by buildContext from the uploaded files' rows and the track
// list, on the server only: the music is there, so the browser cannot make a
// game by itself.
//
// The context ("stored data with short keys"). It is kept in saved games,
// replays and share links, so its keys never change:
//
//   { v: 1, p: <1 to NEWEST_POINTS_VERSION>, g: <whether the game is asked>,
//     s: true, q: [ question, ... ],
//     x: { m: [[id, name], ...], r: [[slug, name, game], ...], t: [[id, title], ...] } }
//
//   s   the song's title is asked. Not there in games from before it was
//   q   the questions, each one:
//         i   the track's id
//         t   the track's title
//         c   the clip: "<track id>@<start second>" as the server keeps it,
//             or an opaque token starting "~" as the page gets it. The rules
//             treat it as text and never look inside
//         r   the four release slugs, the right one first
//         y   the four years, in the same order as r, or null when the year
//             is not asked
//         m   the ids of the track's composers
//         l   the names of the places it plays in, or null when that is not
//             asked. Not there in games from before it was
//
//   x   only there when an admin has added to the list
//       (js/games/soundtrack-additions.js): the composers the player can pick
//       besides the catalogue's, the added releases on offer in this game,
//       and the added songs whose titles can be picked. The browser has no
//       other way to know their names
//
// Everything that is scored is in the context, so a later fix to the
// catalogue never changes a game that was already played.
//
// The actions (kept in replays too):
//   { song: "<track id>" | null }
//   { pick: "game" | "release" | "year", i: <option index or null> }
//   { composer: "<composer id>", on: true | false }
//   { place: "<place name>", on: true | false }
//   { lock: true }
//   { next: true }

import { hashString, randomInteger, randomSource, shuffle } from "../engine/seed.js";
import { escapeText, optionsOf, shownIndex, showBoardPictures, worthOf as worthOfParts } from "./flavour-core.js";
import { clipReference, isClipReference, playableStarts } from "./soundtrack-clips.js";
import { answerKey } from "./destinillion-names.js";
import { COMPOSERS, RELEASES } from "./soundtrack-catalogue.js";
import { PLACES, placesOfTrack } from "./soundtrack-places.js";
import { TRACKS } from "./soundtrack-tracks.js";
import { PICTURE_TOKEN } from "./weapons.js";

export const QUESTIONS = 10;
export const OPTIONS = 4;
const CONTEXT_VERSION = 1;
const POINTS_VERSION = 1;
// What new contexts say as their p. The points have never changed, but a page
// kept from before can't read every new context, and a p it doesn't know makes
// it say "reload" instead of "something's wrong". So raise this for a new
// release or composer in the catalogue, and for a new kind of context:
//   2   contexts can bring names along (x)
//   3   Music of the Spheres, and questions without a year
//   4   the song's title is asked (s)
//   5   where the track plays is asked (l)
//   6   the single Hope for the Future
const NEWEST_POINTS_VERSION = 6;
// One in how many questions offers a release without a year as a wrong answer,
// when it could. Rare, because the year isn't asked then, but not never, or
// seeing one would mean it is the answer.
const UNDATED_DECOY_ONE_IN = 4;
// The most composers a context brings along, so it stays small.
const MOST_ADDED_COMPOSERS = 60;
// The most characters the added songs' titles may take up in a context.
const MOST_ADDED_TITLE_CHARACTERS = 4000;
// The shape of an added composer's id or release's slug.
const ADDED_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// The most tracks one release may have in a game, while there are others.
const MOST_PER_RELEASE = 3;

// The parts of a question, in the order the page shows them, their names and
// how much each counts. The song's title is the part "song", as a question's
// title is the title itself. The weights are shares, not points (see worthOf):
// with all six asked they come to 1500. The four oldest parts come to 1000 and
// with the song to 1250, so games from before the newer parts score what they
// always did.
export const PARTS = ["song", "game", "release", "year", "places", "composers"];
export const PART_LABELS = { song: "Song title", game: "Game", release: "Album", year: "Year it came out", places: "Where it plays", composers: "Composers" };
export const WEIGHTS = { song: 250, game: 150, release: 350, composers: 300, year: 200, places: 250 };
// The parts answered by picking one option.
export const PICK_PARTS = ["game", "release", "year"];
// The parts answered with a list the player builds, and the key of the action
// that adds to it or takes from it.
export const LIST_PARTS = ["places", "composers"];
export const LIST_ACTIONS = { places: "place", composers: "composer" };

// The game option's values, in the order they are shown, and their names.
const GAME_IDS = ["d1", "d2"];
const GAME_NAMES = { d1: "Destiny 1", d2: "Destiny 2" };

const NOT_ENOUGH_CODE = "no_soundtracks";
const NOT_ENOUGH_MESSAGE = "We're still adding the music for this game. Come back soon and give it a go.";
const NEEDS_CONNECTION_MESSAGE = "You need to be online for this game, because the music is played from our site. Check your connection and try again.";

// What flavour-core's worthOf needs to know about this game.
const POINTS_CONFIG = { parts: PARTS, weights: WEIGHTS };

const releasesBySlug = new Map(
  RELEASES.map((release) => {
    return [release.slug, release];
  }),
);
const composersById = new Map(
  COMPOSERS.map((composer) => {
    return [composer.id, composer];
  }),
);

const titlesById = new Map(
  TRACKS.map((track) => {
    return [track.id, track.title];
  }),
);

const placeNames = new Set(
  PLACES.map((place) => {
    return place.name;
  }),
);

// What a game without a list of additions adds to the catalogue: nothing.
const NOTHING_ADDED = { composers: [], releases: [], tracks: [] };

// The title of a song by its id, from the track list or else from what the
// game brought along, or undefined.
function findTitle(trackId, added) {
  if (titlesById.has(trackId)) {
    return titlesById.get(trackId);
  }
  const addedTrack = added.tracks.find((track) => {
    return track.id === trackId;
  });
  if (addedTrack === undefined) {
    return undefined;
  }
  return addedTrack.title;
}

// What two spellings of one title share. A title in another alphabet has no
// letters for answerKey, so that one is compared as it is written.
function titleKey(title) {
  const key = answerKey(title);
  if (key === "") {
    return title.trim().toLowerCase();
  }
  return key;
}

// Every title that can be picked, as { id, title } in title order: one entry
// for songs that share a title.
export function pickableSongs(added) {
  const songsByKey = new Map();
  for (const song of [...TRACKS, ...added.tracks]) {
    const key = titleKey(song.title);
    if (!songsByKey.has(key)) {
      songsByKey.set(key, { id: song.id, title: song.title });
    }
  }
  return [...songsByKey.values()].sort((first, second) => {
    return first.title.localeCompare(second.title, "en");
  });
}

// The composer with an id, from the catalogue or else from what the game
// brought along (added), or undefined.
function findComposer(composerId, added) {
  if (composersById.has(composerId)) {
    return composersById.get(composerId);
  }
  return added.composers.find((composer) => {
    return composer.id === composerId;
  });
}

// The release with a slug, looked up the same way.
function findRelease(slug, added) {
  if (releasesBySlug.has(slug)) {
    return releasesBySlug.get(slug);
  }
  return added.releases.find((release) => {
    return release.slug === slug;
  });
}

// A composer's name, for an id the rules have already checked. added is the
// question's own (question.added).
export function composerName(composerId, added = NOTHING_ADDED) {
  const composer = findComposer(composerId, added);
  if (composer === undefined) {
    return composerId;
  }
  return composer.name;
}

// Every composer a player can pick, in name order: the catalogue's, without
// the guests, and the ones the game brought along.
export function pickableComposers(added) {
  const catalogueComposers = COMPOSERS.filter((composer) => {
    return composer.isGuest !== true;
  });
  const catalogueIds = catalogueComposers.map((composer) => {
    return composer.id;
  });
  const addedComposers = added.composers
    .filter((composer) => {
      return !catalogueIds.includes(composer.id);
    })
    .map((composer) => {
      return { id: composer.id, name: composer.name, aliases: [] };
    });
  return [...catalogueComposers, ...addedComposers].sort((first, second) => {
    return first.name.localeCompare(second.name, "en");
  });
}

// Several composers as a sentence would say them: "A, B and C".
export function composerNamesText(composerIds, added = NOTHING_ADDED) {
  return namesText(
    composerIds.map((composerId) => {
      return composerName(composerId, added);
    }),
  );
}

// Several names as a sentence would say them.
function namesText(names) {
  if (names.length < 2) {
    return names.join("");
  }
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

// The shown name of an entry of a list part: a composer by its id, while a
// place is known by its name.
function listEntryName(part, value, added) {
  if (part === "composers") {
    return composerName(value, added);
  }
  return value;
}

// The title of a release's album. A release that was added has only its name.
export function albumName(release) {
  if (release.album !== undefined) {
    return release.album;
  }
  if (/^destiny/i.test(release.name)) {
    return release.name;
  }
  if (release.game === "d1") {
    return `Destiny: ${release.name}`;
  }
  return `Destiny 2: ${release.name}`;
}

// The words for an option of a part, from its stored value.
export function optionLabel(part, value, added = NOTHING_ADDED) {
  if (part === "game") {
    return GAME_NAMES[value];
  }
  if (part === "release") {
    return albumName(findRelease(value, added));
  }
  return String(value);
}

// ---------------------------------------------------------------------------
// Building the questions (the context)
// ---------------------------------------------------------------------------

// Orders playable tracks by id, so the same uploads always give the same
// questions whatever order the database returned them in.
function comparePlayable(first, second) {
  if (first.track.id < second.track.id) {
    return -1;
  }
  if (first.track.id > second.track.id) {
    return 1;
  }
  return 0;
}

// The tracks a question can be made from: { track, release, starts } for
// every uploaded file that is in the track list and has somewhere to start.
function playableTracks(files, tracks, added) {
  const tracksById = new Map(
    tracks.map((track) => {
      return [track.id, track];
    }),
  );
  const playable = new Map();
  for (const file of files) {
    const track = tracksById.get(file.track_id);
    if (track === undefined || track.composers.length === 0) {
      continue;
    }
    const release = findRelease(track.release, added);
    if (release === undefined) {
      continue;
    }
    const starts = playableStarts(file);
    if (starts.length > 0) {
      playable.set(track.id, { track: track, release: release, starts: starts });
    }
  }
  return [...playable.values()].sort(comparePlayable);
}

// Chooses the tracks of a game from a shuffled list: at most three from one
// release. When that is too few the limit goes up one at a time, so the
// releases stay as even as the uploads allow.
function chooseTracks(shuffledTracks) {
  const chosen = [];
  const countsByRelease = new Map();
  for (let limit = MOST_PER_RELEASE; limit <= QUESTIONS && chosen.length < QUESTIONS; limit += 1) {
    for (const candidate of shuffledTracks) {
      if (chosen.length >= QUESTIONS) {
        break;
      }
      let releaseCount = countsByRelease.get(candidate.release.slug);
      if (releaseCount === undefined) {
        releaseCount = 0;
      }
      if (releaseCount >= limit || chosen.includes(candidate)) {
        continue;
      }
      countsByRelease.set(candidate.release.slug, releaseCount + 1);
      chosen.push(candidate);
    }
  }
  return chosen;
}

// Whether two releases may be offered side by side: they came out in different
// years, and neither one's year could fairly be given for the other. A release
// without a year (null) has none to clash with.
function canStandTogether(first, second) {
  const haveSameYear = first.year !== null && first.year === second.year;
  if (first.slug === second.slug || haveSameYear) {
    return false;
  }
  return !first.avoidYears.includes(second.year) && !second.avoidYears.includes(first.year);
}

// Whether every one of some releases has a year.
function haveAllYears(releases) {
  return releases.every((release) => {
    return release.year !== null;
  });
}

// Every way to add `count` of the candidates to the releases already offered
// so that all of them can stand together. Returns a list of lists.
function setsToAdd(offered, candidates, count) {
  if (count === 0) {
    return [[]];
  }
  const sets = [];
  candidates.forEach((candidate, candidateIndex) => {
    const fits = offered.every((release) => {
      return canStandTogether(release, candidate);
    });
    if (!fits) {
      return;
    }
    for (const rest of setsToAdd([...offered, candidate], candidates.slice(candidateIndex + 1), count - 1)) {
      sets.push([candidate, ...rest]);
    }
  });
  return sets;
}

// The three wrong releases for an answer. All four offered have to stand
// together, the wrong ones with each other too: if only the answer had to fit
// with the rest, two wrong ones that clash would give themselves away. When
// the game itself is a question two of the four are from each game, so
// counting gives nothing away. Otherwise as many as can be are from the
// answer's game (Destiny 1 has too few releases to fill all four). Some
// releases fit in only a few sets, so every set is worked out and one drawn.
// Sets with a release without a year are drawn less often (see
// UNDATED_DECOY_ONE_IN), unless the answer has none itself.
// releases is every release there is.
function decoysFor(answer, releases, isGameAsked, randomNumbers) {
  const sameGame = releases.filter((release) => {
    return release.game === answer.game;
  });
  const otherGame = releases.filter((release) => {
    return release.game !== answer.game;
  });
  let sameGameCount = OPTIONS - 1;
  if (isGameAsked) {
    sameGameCount = OPTIONS / 2 - 1;
  }
  while (sameGameCount >= 0) {
    const sets = [];
    for (const sameGameSet of setsToAdd([answer], sameGame, sameGameCount)) {
      for (const otherGameSet of setsToAdd([answer, ...sameGameSet], otherGame, OPTIONS - 1 - sameGameCount)) {
        sets.push([...sameGameSet, ...otherGameSet]);
      }
    }
    if (sets.length > 0) {
      const datedSets = sets.filter(haveAllYears);
      let drawnFrom = sets;
      if (answer.year !== null && datedSets.length > 0 && datedSets.length < sets.length) {
        drawnFrom = datedSets;
        if (randomInteger(randomNumbers, UNDATED_DECOY_ONE_IN) === 0) {
          drawnFrom = sets.filter((set) => {
            return !haveAllYears(set);
          });
        }
      }
      return drawnFrom[randomInteger(randomNumbers, drawnFrom.length)];
    }
    sameGameCount -= 1;
  }
  return [];
}

// The questions for one game. files are the uploaded music's rows
// ({ track_id, duration_ms, levels }), tracks the whole track list, and added
// what an admin put on it besides the catalogue (see mergedCatalogue in
// js/games/soundtrack-additions.js).
// Deterministic for a seed and a set of rows. Null when there is not enough
// music for a whole game yet.
export function buildContext(files, tracks, seed, added = NOTHING_ADDED) {
  const releases = [...RELEASES, ...added.releases];
  const playable = playableTracks(files, tracks, added);
  if (playable.length < QUESTIONS) {
    return null;
  }
  const randomNumbers = randomSource(hashString(`${seed.text}|soundtrack|${CONTEXT_VERSION}.${POINTS_VERSION}`));
  const isGameAsked = GAME_IDS.every((gameId) => {
    return playable.some((candidate) => {
      return candidate.release.game === gameId;
    });
  });
  const chosen = chooseTracks(shuffle(playable, randomNumbers));
  const questions = shuffle(chosen, randomNumbers).map((candidate) => {
    const { track, release, starts } = candidate;
    const start = starts[randomInteger(randomNumbers, starts.length)];
    const offered = [release, ...decoysFor(release, releases, isGameAsked, randomNumbers)];
    const question = {};
    question.i = track.id;
    question.t = track.title;
    question.c = clipReference(track.id, start);
    question.r = offered.map((offeredRelease) => {
      return offeredRelease.slug;
    });
    question.y = null;
    if (haveAllYears(offered)) {
      question.y = offered.map((offeredRelease) => {
        return offeredRelease.year;
      });
    }
    question.m = track.composers.slice();
    question.l = null;
    const found = placesOfTrack(track.id);
    if (found !== null && found.isSure) {
      question.l = found.places.slice();
    }
    return question;
  });
  const hasShortOptions = questions.some((question) => {
    return question.r.length !== OPTIONS;
  });
  if (hasShortOptions) {
    return null;
  }
  const context = { v: CONTEXT_VERSION, p: NEWEST_POINTS_VERSION, g: isGameAsked, s: true, q: questions };
  const extras = extrasOf(questions, added);
  if (extras !== null) {
    context.x = extras;
  }
  return context;
}

// The added songs' [id, title] for a context's x: all of them, or this game's
// and as many others as fit. In id order, which says nothing about the game.
function titlesToBring(questions, added) {
  const isInGame = (track) => {
    return questions.some((question) => {
      return question.i === track.id;
    });
  };
  const inGame = added.tracks.filter(isInGame);
  const others = added.tracks.filter((track) => {
    return !isInGame(track);
  });
  const titles = [];
  let characters = 0;
  for (const track of [...inGame, ...others]) {
    characters += track.id.length + track.title.length;
    if (characters <= MOST_ADDED_TITLE_CHARACTERS) {
      titles.push([track.id, track.title]);
    }
  }
  return titles.sort((first, second) => {
    return comparePlayable({ track: { id: first[0] } }, { track: { id: second[0] } });
  });
}

// The x of a context: every added composer, not only this game's, because the
// ones in the suggestions would else be the answers. When there are too many,
// this game's go first. Null when there is nothing to bring along.
function extrasOf(questions, added) {
  const isInGame = (composer) => {
    return questions.some((question) => {
      return question.m.includes(composer.id);
    });
  };
  const inGame = added.composers.filter(isInGame);
  const others = added.composers.filter((composer) => {
    return !isInGame(composer);
  });
  const composers = [...inGame, ...others].slice(0, MOST_ADDED_COMPOSERS);
  // In name order, so their place says nothing about who is in the game.
  composers.sort((first, second) => {
    return first.name.localeCompare(second.name, "en");
  });
  const releases = added.releases.filter((release) => {
    return questions.some((question) => {
      return question.r.includes(release.slug);
    });
  });
  const titles = titlesToBring(questions, added);
  if (composers.length === 0 && releases.length === 0 && titles.length === 0) {
    return null;
  }
  return {
    m: composers.map((composer) => {
      return [composer.id, composer.name];
    }),
    r: releases.map((release) => {
      return [release.slug, release.name, release.game];
    }),
    t: titles,
  };
}

// ---------------------------------------------------------------------------
// The rules
// ---------------------------------------------------------------------------

// Whether a value is a short, non-empty text.
function isShortText(value, longest) {
  return typeof value === "string" && value.length > 0 && value.length <= longest;
}

// Whether a value is a list with no value in it twice.
function isListOfDifferent(value) {
  return Array.isArray(value) && new Set(value).size === value.length;
}

// Whether an entry of a context's x is a list of short texts, `count` long,
// that starts with an id.
function isAddedEntry(entry, count, longest = 80) {
  const isTextList =
    Array.isArray(entry) &&
    entry.length === count &&
    entry.every((text) => {
      return isShortText(text, longest);
    });
  return isTextList && ADDED_ID.test(entry[0]);
}

// Reads a context's x: { composers: [{ id, name }], releases: [{ slug, name,
// game, cover }], tracks: [{ id, title }] }, the cover always null. Null when
// it is damaged.
function readExtras(extras) {
  if (extras === undefined) {
    return NOTHING_ADDED;
  }
  if (extras === null || typeof extras !== "object" || !Array.isArray(extras.m) || !Array.isArray(extras.r)) {
    return null;
  }
  const hasGoodComposers = extras.m.every((entry) => {
    return isAddedEntry(entry, 2);
  });
  const hasGoodReleases = extras.r.every((entry) => {
    return isAddedEntry(entry, 3) && GAME_IDS.includes(entry[2]);
  });
  // Games from before the title was asked have no t.
  let titles = [];
  if (extras.t !== undefined) {
    titles = extras.t;
  }
  const hasGoodTitles =
    Array.isArray(titles) &&
    titles.length <= MOST_ADDED_TITLE_CHARACTERS &&
    titles.every((entry) => {
      return isAddedEntry(entry, 2, 200);
    });
  if (!hasGoodComposers || !hasGoodReleases || !hasGoodTitles || extras.m.length > MOST_ADDED_COMPOSERS || extras.r.length > 120) {
    return null;
  }
  return {
    composers: extras.m.map(([id, name]) => {
      return { id: id, name: name };
    }),
    releases: extras.r.map(([slug, name, gameId]) => {
      return { slug: slug, name: name, game: gameId, cover: null };
    }),
    tracks: titles.map(([id, title]) => {
      return { id: id, title: title };
    }),
  };
}

// Whether a stored question's years are four different ones, or null for none.
function areGoodYears(years) {
  if (years === null) {
    return true;
  }
  if (!isListOfDifferent(years) || years.length !== OPTIONS) {
    return false;
  }
  return years.every((year) => {
    return Number.isInteger(year) && year >= 2014 && year <= 2100;
  });
}

// Whether a stored question's places are ones we know, or none because where
// it plays isn't asked.
function areGoodPlaces(places) {
  if (places === null || places === undefined) {
    return true;
  }
  if (!isListOfDifferent(places) || places.length === 0) {
    return false;
  }
  return places.every((place) => {
    return placeNames.has(place);
  });
}

// Whether a stored question can be trusted: every key there, the right shape,
// and only releases and composers the catalogue or the context's x knows.
function isSoundQuestion(raw, added) {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    return false;
  }
  if (!isShortText(raw.i, 80) || !isShortText(raw.t, 200) || !isShortText(raw.c, 401)) {
    return false;
  }
  if (!isClipReference(raw.c) && !PICTURE_TOKEN.test(raw.c)) {
    return false;
  }
  if (!isListOfDifferent(raw.r) || raw.r.length !== OPTIONS) {
    return false;
  }
  const hasKnownReleases = raw.r.every((slug) => {
    return findRelease(slug, added) !== undefined;
  });
  if (!hasKnownReleases || !areGoodYears(raw.y) || !areGoodPlaces(raw.l) || !isListOfDifferent(raw.m) || raw.m.length === 0) {
    return false;
  }
  return raw.m.every((composerId) => {
    return findComposer(composerId, added) !== undefined;
  });
}

// The year options, in ascending order, with the index of the right one (the
// first of the stored list). Same shape as flavour-core's optionsOf.
function yearOptions(years) {
  const sortedYears = years.slice().sort((first, second) => {
    return first - second;
  });
  return { o: sortedYears, k: sortedYears.indexOf(years[0]) };
}

// Builds one question as the game keeps it while playing, from a checked
// question of the context:
//   trackId, title, clip   as stored
//   answerRelease, answerYear   the right release (from the catalogue) and
//                          year (null when the year is not asked)
//   song                   true, or null when the title is not asked
//   game, release, year    the options, { o: values, k: index of the right
//                          one }; game and year are null when not asked
//   composers              the ids of the track's composers
//   places                 the names of the places it plays in, or null when
//                          that is not asked
//   added                  what the game brought along besides the catalogue
function questionState(raw, added, { isSongAsked, isGameAsked }, randomNumbers) {
  const answerRelease = findRelease(raw.r[0], added);
  let gameOptions = null;
  if (isGameAsked) {
    gameOptions = { o: GAME_IDS.slice(), k: GAME_IDS.indexOf(answerRelease.game) };
  }
  let answerYear = null;
  let years = null;
  if (raw.y !== null) {
    answerYear = raw.y[0];
    years = yearOptions(raw.y);
  }
  let song = null;
  if (isSongAsked) {
    song = true;
  }
  let places = null;
  if (Array.isArray(raw.l)) {
    places = raw.l.slice();
  }
  return {
    trackId: raw.i,
    title: raw.t,
    clip: raw.c,
    answerRelease: answerRelease,
    answerYear: answerYear,
    song: song,
    game: gameOptions,
    release: optionsOf(raw.r, randomNumbers),
    year: years,
    composers: raw.m.slice(),
    places: places,
    added: added,
  };
}

// The picks of a fresh track: nothing chosen in any part.
function emptyPicks() {
  return { song: null, game: null, release: null, year: null, composers: [], places: [] };
}

// The parts a question asks, in the order the page shows them.
export function partsOf(question) {
  return PARTS.filter((part) => {
    return question[part] !== null;
  });
}

// What each part a question asks is worth out of 1000: { release: 350, ... }.
export function worthOf(question) {
  return worthOfParts(question, POINTS_CONFIG);
}

// What each part is worth when all of them are asked, for the rules.
export function fullWorth() {
  const everyPart = {};
  for (const part of PARTS) {
    everyPart[part] = true;
  }
  return worthOf(everyPart);
}

// Whether a part has an answer.
export function hasPick(picks, part) {
  if (LIST_PARTS.includes(part)) {
    return picks[part].length > 0;
  }
  return picks[part] !== null;
}

// How many parts have an answer.
export function pickCountOf(picks) {
  return PARTS.filter((part) => {
    return hasPick(picks, part);
  }).length;
}

// Whether a picked song has the track's title. Another song by the same title
// is right too: nobody could tell which one a suggestion meant.
function isRightSong(question, trackId) {
  return trackId === question.trackId || titleKey(findTitle(trackId, question.added)) === titleKey(question.title);
}

// What a locked answer earned: { parts: [...], base }. A part is
//   { part, pick, key, right, worth, earned }
// where right is true or false, or null for a part left blank. For the
// composers and the places right is how many of the picked ones are right, and
// there is a total, how many the track has; key is their list. For the song
// pick and key are track ids.
export function marking(question, picks) {
  const worth = worthOf(question);
  let available = 0;
  let earnedWeight = 0;
  const parts = partsOf(question).map((part) => {
    available += WEIGHTS[part];
    if (LIST_PARTS.includes(part)) {
      const total = question[part].length;
      let right = null;
      let earned = 0;
      if (picks[part].length > 0) {
        right = picks[part].filter((value) => {
          return question[part].includes(value);
        }).length;
        earnedWeight += Math.floor((WEIGHTS[part] * right) / total);
        earned = Math.floor((worth[part] * right) / total);
      }
      return { part: part, pick: picks[part], key: question[part], right: right, total: total, worth: worth[part], earned: earned };
    }
    let key = question.trackId;
    if (part !== "song") {
      key = question[part].k;
    }
    let right = null;
    let earned = 0;
    if (picks[part] !== null) {
      right = picks[part] === key || (part === "song" && isRightSong(question, picks.song));
    }
    if (right === true) {
      earnedWeight += WEIGHTS[part];
      earned = worth[part];
    }
    return { part: part, pick: picks[part], key: key, right: right, worth: worth[part], earned: earned };
  });
  return { parts: parts, base: Math.floor((earnedWeight * 1000) / available) };
}

// The list part an action adds to or takes from, or undefined for another
// kind of action.
function listPartOf(action) {
  return LIST_PARTS.find((part) => {
    return typeof action[LIST_ACTIONS[part]] === "string";
  });
}

// Whether the game knows a composer's id or a place's name.
function isKnownEntry(part, value, added) {
  if (part === "composers") {
    return findComposer(value, added) !== undefined;
  }
  return placeNames.has(value);
}

// Whether an action on a list part is allowed: adding an entry the game knows,
// not picked yet and within the track's number of them, or taking a picked one
// off.
function isListActionValid(question, picks, part, action) {
  if (Object.keys(action).length !== 2 || typeof action.on !== "boolean" || question[part] === null) {
    return false;
  }
  const value = action[LIST_ACTIONS[part]];
  const isPicked = picks[part].includes(value);
  if (!action.on) {
    return isPicked;
  }
  return isKnownEntry(part, value, question.added) && !isPicked && picks[part].length < question[part].length;
}

const game = {
  id: "soundtrack",
  code: "ST",
  title: "Soundtrack",
  blurb: "Hear 5 seconds of music, name the song and work out where it's from.",
  art: "/images/games/soundtrack.webp",
  // 2: the song's title is asked, and there is twice as long for a track.
  // 3: where it plays is asked, and there is twice as long again.
  rulesVersion: 3,
  turnTargetMilliseconds: 120000,
  minTurnMilliseconds: 1000,
  turnName: "track",

  // The starting state: every question of the context, with its releases
  // shuffled. Throws, with a message fit to show, for a damaged context.
  setup(seed, context, randomNumbers) {
    const hasNoQuestions = !context || context.v !== CONTEXT_VERSION || !Array.isArray(context.q) || !context.q.length;
    if (hasNoQuestions || context.q.length > 30) {
      throw new Error("This game's questions didn't load. Reload the page and try again.");
    }
    if (!Number.isInteger(context.p) || context.p < 1 || context.p > NEWEST_POINTS_VERSION) {
      throw new Error("This game is newer than the version of the site you have open. Reload the page to update.");
    }
    const added = readExtras(context.x);
    const isSound =
      added !== null &&
      typeof context.g === "boolean" &&
      (context.s === undefined || context.s === true) &&
      context.q.every((raw) => {
        return isSoundQuestion(raw, added);
      });
    if (!isSound) {
      throw new Error("Something's wrong with this game's questions. Try starting a new game.");
    }
    const questions = context.q.map((raw) => {
      return questionState(raw, added, { isSongAsked: context.s === true, isGameAsked: context.g }, randomNumbers);
    });
    return { questions: questions, answers: [], picks: emptyPicks(), open: true };
  },

  turnCount(state) {
    return state.questions.length;
  },
  currentTurn(state) {
    return state.answers.length;
  },
  isOver(state) {
    return state.answers.length >= state.questions.length;
  },
  isTurnOpen(state) {
    return state.open;
  },
  // Answers are shown once locked in, so taking one back would be a cheat.
  canUndo() {
    return false;
  },

  // Whether an action is allowed now (see the actions at the top).
  validAction(state, action) {
    if (!action || typeof action !== "object" || Array.isArray(action) || state.answers.length >= state.questions.length) {
      return false;
    }
    if (action.next === true) {
      return !state.open && Object.keys(action).length === 1;
    }
    if (!state.open) {
      return false;
    }
    if (action.lock === true) {
      return Object.keys(action).length === 1 && pickCountOf(state.picks) > 0;
    }
    const question = state.questions[state.answers.length];
    if (Object.hasOwn(action, "song")) {
      if (Object.keys(action).length !== 1 || question.song === null) {
        return false;
      }
      return action.song === null || (typeof action.song === "string" && findTitle(action.song, question.added) !== undefined);
    }
    const listPart = listPartOf(action);
    if (listPart !== undefined) {
      return isListActionValid(question, state.picks, listPart, action);
    }
    if (typeof action.pick === "string" && Object.keys(action).length === 2 && Object.hasOwn(action, "i")) {
      if (!PICK_PARTS.includes(action.pick) || question[action.pick] === null) {
        return false;
      }
      return action.i === null || (Number.isInteger(action.i) && action.i >= 0 && action.i < question[action.pick].o.length);
    }
    return false;
  },

  apply(state, action) {
    if (action.next) {
      return { ...state, open: true, picks: emptyPicks() };
    }
    if (action.lock) {
      return { ...state, open: false, answers: [...state.answers, { ...state.picks }] };
    }
    if (Object.hasOwn(action, "song")) {
      return { ...state, picks: { ...state.picks, song: action.song } };
    }
    const listPart = listPartOf(action);
    if (listPart !== undefined) {
      const value = action[LIST_ACTIONS[listPart]];
      let values = [...state.picks[listPart], value];
      if (!action.on) {
        values = state.picks[listPart].filter((picked) => {
          return picked !== value;
        });
      }
      return { ...state, picks: { ...state.picks, [listPart]: values } };
    }
    return { ...state, picks: { ...state.picks, [action.pick]: action.i } };
  },

  turnOutcome(state, turnIndex) {
    if (!state.answers[turnIndex]) {
      return { base: 0 };
    }
    return { base: marking(state.questions[turnIndex], state.answers[turnIndex]).base };
  },

  describeAction(action, state) {
    if (action.next) {
      return "went to the next track";
    }
    const question = state.questions[state.answers.length];
    if (action.lock) {
      return `locked in ${pickCountOf(state.picks)} of ${partsOf(question).length}`;
    }
    if (action.song === null) {
      return "took the song title off";
    }
    if (typeof action.song === "string") {
      return `song title: ${findTitle(action.song, question.added)}`;
    }
    const listPart = listPartOf(action);
    if (listPart !== undefined) {
      const name = listEntryName(listPart, action[LIST_ACTIONS[listPart]], question.added);
      if (action.on) {
        return `added ${name}`;
      }
      return `took off ${name}`;
    }
    if (action.i === null) {
      return `cleared the ${action.pick} pick`;
    }
    return `${action.pick}: ${optionLabel(action.pick, question[action.pick].o[action.i], question.added)}`;
  },

  // A replay frame. The little play buttons are wired by the play screen's
  // own audio file, loaded only here in the browser.
  render(element, state, info) {
    let isReplay = false;
    if (info && info.replay) {
      isReplay = true;
    }
    element.innerHTML = boardHtml(state, { replay: isReplay });
    showBoardPictures(element);
    import("../play/soundtrack-audio.js")
      .then((audioModule) => {
        audioModule.showClipButtons(element);
      })
      .catch(() => {
        // The replay works without sound.
      });
  },

  // Gives a context with every clip passed through `convert` (reference to
  // token and back, for the server's replies), as mapPictures does for the
  // picture games. Returns a new context and never changes the one passed in;
  // a damaged context comes back as it is, for the rules to refuse later.
  mapClips(context, convert) {
    if (context === null || typeof context !== "object" || !Array.isArray(context.q)) {
      return context;
    }
    const questions = context.q.map((question) => {
      if (question === null || typeof question !== "object" || typeof question.c !== "string") {
        return question;
      }
      return { ...question, c: convert(question.c) };
    });
    return { ...context, q: questions };
  },

  async serverContext(seed) {
    const { soundtrackFiles } = await import("../../api/_lib/soundtrack.js");
    const { soundtrackCatalogue } = await import("../../api/_lib/soundtrack-additions.js");
    const [files, catalogue] = await Promise.all([soundtrackFiles(), soundtrackCatalogue()]);
    const context = buildContext(files, catalogue.tracks, seed, catalogue.added);
    if (context === null) {
      const { HttpError } = await import("../../api/_lib/http.js");
      throw new HttpError(503, NOT_ENOUGH_CODE, NOT_ENOUGH_MESSAGE);
    }
    return context;
  },

  // Runs when no ticket could be had. The music lives on the server, so there
  // is no offline game: this asks the server once more for the questions
  // alone (an unranked game), and otherwise says why there is no game. Doing
  // it this way lets "we're still adding the music" reach the player, who
  // would else be told they are offline.
  async localContext(seed) {
    const { call } = await import("../api.js");
    const queryParameters = new URLSearchParams({ game: "soundtrack", seed: seed.text });
    try {
      const data = await call("GET", `/api/game/context?${queryParameters}`, undefined, { timeout: 10000 });
      return data.context;
    } catch (error) {
      if (error.code === "offline") {
        throw new Error(NEEDS_CONNECTION_MESSAGE);
      }
      throw error;
    }
  },
};

export default game;

// ---------------------------------------------------------------------------
// Drawing (HTML text only: the play page wires it up, replays show it). It
// uses Flavour Text's board styles (ft-) and a few of its own (st-, in
// css/soundtrack.css).
// ---------------------------------------------------------------------------

// How a pick looks once it is marked, or while it is only chosen:
//   "right", "wrong", "answer" (right, but not picked), "chosen" or "".
function pickStateOf(isMarked, isAnswer, isChosen) {
  if (!isMarked) {
    if (isChosen) {
      return "chosen";
    }
    return "";
  }
  if (isAnswer && isChosen) {
    return "right";
  }
  if (isAnswer) {
    return "answer";
  }
  if (isChosen) {
    return "wrong";
  }
  return "";
}

// What a screen reader adds to a marked pick, and its tick or cross.
const STATE_NOTES = { right: ", right", wrong: ", wrong", answer: ", the right answer", chosen: "", "": "" };
const STATE_ICONS = { right: "check", answer: "check", wrong: "x" };

// The tick or cross on a marked pick, or nothing.
function tickHtml(pickState) {
  if (!Object.hasOwn(STATE_ICONS, pickState)) {
    return "";
  }
  return `<span class="ft-tick" data-icon="${STATE_ICONS[pickState]}"></span>`;
}

// The class that styles a pick's state, with its leading space, or nothing.
function stateClassOf(pickState) {
  if (pickState === "") {
    return "";
  }
  return ` is-${pickState}`;
}

// The badge beside a part's name: what it can earn before the answer is
// locked in, and what it earned after. result is the part's entry from
// marking, or null before.
export function partStatusHtml(result, worth) {
  if (result === null) {
    return `<span class="ft-worth">up to +${worth}</span>`;
  }
  if (result.right === null) {
    return `<span class="badge">Skipped</span>`;
  }
  if (LIST_PARTS.includes(result.part)) {
    let badgeKind = "ok";
    if (result.right === 0) {
      badgeKind = "error";
    }
    return `<span class="badge ${badgeKind}">${result.right} of ${result.total}, +${result.earned}</span>`;
  }
  if (result.right) {
    return `<span class="badge ok">+${result.earned}</span>`;
  }
  return `<span class="badge error">Wrong, +0</span>`;
}

// A part's entry in a marking, or null when there is no marking yet.
export function resultOf(mark, part) {
  if (mark === null) {
    return null;
  }
  return mark.parts.find((markedPart) => {
    return markedPart.part === part;
  });
}

// One option button of a part.
function optionHtml(question, part, optionIndex, picks, isMarked, isLive) {
  const options = question[part];
  const isChosen = picks[part] === optionIndex;
  const pickState = pickStateOf(isMarked, optionIndex === options.k, isChosen);
  const label = escapeText(optionLabel(part, options.o[optionIndex], question.added));
  let disabledAttribute = " disabled";
  if (isLive && !isMarked) {
    disabledAttribute = "";
  }
  return `<button type="button" class="ft-opt${stateClassOf(pickState)}" role="radio" aria-checked="${isChosen}" aria-label="${label}${STATE_NOTES[pickState]}" data-part="${part}" data-i="${optionIndex}"${disabledAttribute}><span>${label}</span>${tickHtml(pickState)}</button>`;
}

// The parts answered by picking one option: their names, what they are worth
// and their buttons. mark is the track's marking once locked in, else null.
export function pickPartsHtml(question, turnIndex, picks, mark, isLive) {
  const worth = worthOf(question);
  const parts = partsOf(question).filter((part) => {
    return PICK_PARTS.includes(part);
  });
  const partsHtml = parts
    .map((part) => {
      const labelId = `st-${part}-${turnIndex}`;
      const items = question[part].o
        .map((value, optionIndex) => {
          return optionHtml(question, part, optionIndex, picks, mark !== null, isLive);
        })
        .join("");
      return `
    <fieldset class="ft-part st-part-${part}" role="radiogroup" aria-labelledby="${labelId}">
      <legend class="ft-part-head"><span class="field-label" id="${labelId}">${PART_LABELS[part]}</span>${partStatusHtml(resultOf(mark, part), worth[part])}</legend>
      <div class="ft-opts">${items}</div>
    </fieldset>`;
    })
    .join("");
  return `<div class="ft-parts">${partsHtml}</div>`;
}

// The picked title, as a chip like the composers': live, a press takes it off.
// Once locked in it is marked, with the right title beside it when it was
// missed. "" when there is nothing to show.
export function songChipsHtml(question, picks, isMarked, isLive) {
  const items = [];
  let isRight = false;
  if (picks.song !== null) {
    const title = escapeText(findTitle(picks.song, question.added));
    isRight = isRightSong(question, picks.song);
    const pickState = pickStateOf(isMarked, isRight, true);
    if (isLive && !isMarked) {
      items.push(`<li><button type="button" class="st-chip is-chosen" data-remove-song aria-label="Take off ${title}"><span>${title}</span><span class="st-chip-icon" data-icon="x"></span></button></li>`);
    } else {
      items.push(`<li class="st-chip${stateClassOf(pickState)}"><span>${title}</span><span class="visually-hidden">${STATE_NOTES[pickState]}</span>${tickHtml(pickState)}</li>`);
    }
  }
  if (isMarked && !isRight) {
    items.push(`<li class="st-chip is-answer"><span>${escapeText(question.title)}</span><span class="visually-hidden">${STATE_NOTES.answer}</span>${tickHtml("answer")}</li>`);
  }
  if (items.length === 0) {
    return "";
  }
  return `<ul class="st-chips" aria-label="Song title">${items.join("")}</ul>`;
}

// The picked composers or places as a list of chips. While the track is open
// each has a button that takes it off (isLive); once it is marked they show
// right or wrong, and the ones that were missed come after them.
export function listChipsHtml(part, question, picks, isMarked, isLive) {
  let shownValues = picks[part];
  if (isMarked) {
    const missedValues = question[part].filter((value) => {
      return !picks[part].includes(value);
    });
    shownValues = [...picks[part], ...missedValues];
  }
  const items = shownValues
    .map((value) => {
      const name = escapeText(listEntryName(part, value, question.added));
      const pickState = pickStateOf(isMarked, question[part].includes(value), picks[part].includes(value));
      if (isLive && !isMarked) {
        return `<li><button type="button" class="st-chip is-chosen" data-remove="${escapeText(value)}" aria-label="Take off ${name}"><span>${name}</span><span class="st-chip-icon" data-icon="x"></span></button></li>`;
      }
      let note = STATE_NOTES[pickState];
      if (pickState === "answer") {
        note = ", you missed this one";
      }
      return `<li class="st-chip${stateClassOf(pickState)}"><span>${name}</span><span class="visually-hidden">${note}</span>${tickHtml(pickState)}</li>`;
    })
    .join("");
  if (items === "") {
    return "";
  }
  return `<ul class="st-chips" aria-label="${PART_LABELS[part]}">${items}</ul>`;
}

// What a track is from, in the parts a line of text joins together: its
// album, its game's name when the album doesn't say it, and the year when it
// was asked.
export function originOf(question) {
  const album = albumName(question.answerRelease);
  const origin = [album];
  if (!/^destiny(:| 2)/i.test(album)) {
    origin.push(GAME_NAMES[question.answerRelease.game]);
  }
  if (question.answerYear !== null) {
    origin.push(String(question.answerYear));
  }
  return origin;
}

// The panel shown once a track is locked in: the cover, what the track was
// and the points for it.
export function revealHtml(question, mark) {
  const release = question.answerRelease;
  let cover = `<span class="ft-reveal-img st-cover st-no-cover" data-icon="volume" aria-hidden="true"></span>`;
  if (release.cover !== null) {
    cover = `<img class="ft-reveal-img st-cover" data-picture="${escapeText(release.cover)}" alt="" decoding="async">`;
  }
  let placesLine = "";
  if (question.places !== null) {
    placesLine = `<p class="ft-reveal-meta">Where it plays: ${escapeText(namesText(question.places))}</p>`;
  }
  return `
      <section class="ft-reveal st-reveal panel">
        ${cover}
        <div class="ft-reveal-body">
          <p class="section-label">It was</p>
          <h3 class="ft-reveal-name">${escapeText(question.title)}</h3>
          <p class="ft-reveal-meta">${escapeText(originOf(question).join(" · "))}</p>
          <p class="ft-reveal-meta">By ${escapeText(composerNamesText(question.composers, question.added))}</p>
          ${placesLine}
          <p class="ft-reveal-score"><strong>${mark.base}</strong> out of 1,000 for this track, before the speed bonus.</p>
        </div>
      </section>`;
}

// A small button that plays a track's clip, for replays and the look back
// after a game. js/play/soundtrack-audio.js answers the click.
export function clipButtonHtml(question, turnIndex) {
  return `<button type="button" class="icon-btn st-clip" data-soundtrack-clip="${escapeText(question.clip)}" aria-label="Hear track ${turnIndex + 1}"><span data-icon="play"></span></button>`;
}

// What a replay says about a list part with nothing in it.
const NONE_PICKED_WORDS = { places: "No places picked yet.", composers: "Nobody picked yet." };

// The whole board for a state, as a replay shows it: nothing in it can be
// changed. The play page draws the same pieces around its own player.
export function boardHtml(state, { replay = false } = {}) {
  const turnIndex = shownIndex(state);
  const question = state.questions[turnIndex];
  const isLocked = !state.open;
  let picks = state.picks;
  let mark = null;
  let reveal = "";
  let lockedClass = "";
  if (isLocked) {
    picks = state.answers[turnIndex];
    mark = marking(question, picks);
    reveal = revealHtml(question, mark);
    lockedClass = " is-locked";
  }
  const listParts = partsOf(question)
    .filter((part) => {
      return LIST_PARTS.includes(part);
    })
    .map((part) => {
      let chips = listChipsHtml(part, question, picks, isLocked, !replay);
      if (chips === "") {
        chips = `<p class="muted st-none">${NONE_PICKED_WORDS[part]}</p>`;
      }
      return `<section class="ft-part st-typed st-${part}">
        <div class="ft-part-head"><span class="field-label">${PART_LABELS[part]}</span>${partStatusHtml(resultOf(mark, part), worthOf(question)[part])}</div>
        ${chips}
      </section>`;
    })
    .join("");
  let songPart = "";
  if (question.song !== null) {
    let songChips = songChipsHtml(question, picks, isLocked, !replay);
    if (songChips === "") {
      songChips = `<p class="muted st-none">No title picked yet.</p>`;
    }
    songPart = `<section class="ft-part st-typed st-song">
        <div class="ft-part-head"><span class="field-label">${PART_LABELS.song}</span>${partStatusHtml(resultOf(mark, "song"), worthOf(question).song)}</div>
        ${songChips}
      </section>`;
  }
  return `
    <div class="ft-board st-board${lockedClass}">
      <p class="ft-count st-count"><span>Track ${turnIndex + 1} of ${state.questions.length}</span>${clipButtonHtml(question, turnIndex)}</p>
      ${reveal}
      ${songPart}
      ${pickPartsHtml(question, turnIndex, picks, mark, !replay)}
      ${listParts}
    </div>`;
}
