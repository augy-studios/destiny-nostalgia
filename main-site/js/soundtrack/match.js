// Works out which soundtrack track an MP3 file is, for the admin's Soundtrack
// upload page (js/soundtrack/upload-view.js). Pure: no DOM, no fetch.
//
//   matchFile(file) -> { trackId, sureness, reason, warnings, suggestions }
//     file: { path, tags, seconds }, tags as js/soundtrack/mp3.js reads them
//     sureness: "sure", "likely" or "ask". With "ask", trackId is null and the
//     person picks, helped by suggestions (track ids, the best one first).
//   compareComposers(track, tags) -> how the file's composers differ from ours
//   composersInText(text)         -> who some typed or tagged names are
//   newSongFrom(file)             -> what a file says about a song we don't have
//   useAdditions(additions)       -> takes in what an admin added to the list.
//     Everything here goes by the list as it is after the last call.
//
// The one rule: never guess. A title has to be a track's title (small spelling
// slips need the album and the length to agree as well), everything else in a
// file name has to be something we know, such as an album, a number or a
// composer, and nothing the file says may speak against the track.

import { composerNamed, FIRST_YEARS, foldText, mergedCatalogue, NO_ADDITIONS } from "../games/soundtrack-additions.js";
import { TRACKS } from "../games/soundtrack-tracks.js";

export { foldText };

// A length this close (in seconds) speaks for a track, and one further away
// than the second number speaks against it. In between says nothing.
const SAME_LENGTH_SECONDS = 3;
const OTHER_LENGTH_SECONDS = 6;
const MOST_SUGGESTIONS = 5;
// The highest track and disc numbers a song can be added with.
const HIGHEST_NUMBER = 999;
const HIGHEST_DISC = 99;

// Words that say nothing about which track a file is.
const FILLER_WORDS = new Set([
  "original", "official", "soundtrack", "soundtracks", "score", "ost", "music", "game", "video", "of", "from", "by", "and", "with",
  "track", "tracks", "disc", "disk", "cd", "volume", "vol", "album", "edition", "deluxe", "digital", "bungie", "inc", "records", "various", "artists",
  "mp3", "flac", "wav", "kbps", "320kbps", "256kbps", "192kbps", "128kbps", "320", "256", "v0", "hq", "copy", "audio", "feat", "ft", "featuring", "misha", "mansoor",
]);
// Words that make a different version of a track. A title with one of these is
// never treated as a slip of the title without it.
const VERSION_WORDS = ["remix", "reprise", "live", "demo", "cover", "instrumental", "extended", "edit", "mix", "piano", "remaster", "remastered", "acoustic", "medley", "version"];
// Extra ways people write an album, by release slug.
const OTHER_ALBUM_NAMES = {
  "the-taken-king": ["ttk"],
  "forsaken-annual-pass": ["annual pass", "forsaken the annual pass"],
  "prophecy-dungeon": ["prophecy dungeon"],
};
// Other titles a track is sold under, by track id. The single came with four
// other mixes, so the song itself is called "Main" there.
const OTHER_TITLES = {
  "hope-for-the-future-01": ["Hope for the Future (Main)", "Hope for the Future - Main"],
};

// The ids of the tracks that ship with the site.
const shippedIds = new Set(
  TRACKS.map((track) => {
    return track.id;
  }),
);

// The list: what ships with the site and what was added, as mergedCatalogue
// gives it. Filled in by useAdditions, at the end of this file for the first
// time.
let composers = [];
let releases = [];
let tracks = [];
let composersById = new Map();
let releasesBySlug = new Map();
let tracksById = new Map();

// Every track, release and composer on the list now.
export function allTracks() {
  return tracks;
}
export function allReleases() {
  return releases;
}

// The track with this id, or null.
export function trackById(trackId) {
  const track = tracksById.get(trackId);
  if (track === undefined) {
    return null;
  }
  return track;
}

// The composer with this id, or null.
export function composerById(composerId) {
  const composer = composersById.get(composerId);
  if (composer === undefined) {
    return null;
  }
  return composer;
}

// The release with this slug.
export function releaseBySlug(slug) {
  return releasesBySlug.get(slug);
}

// ---------------------------------------------------------------- words

// Takes "feat. somebody" out of a title, with its brackets.
function withoutGuest(text) {
  return text.replace(/\s*[([]\s*(feat|ft|featuring)\b[^)\]]*[)\]]/i, "").replace(/\s+(feat|ft|featuring)\b\.?.*$/i, "");
}

// Splits a text into folded words. A dash with spaces round it, which keeps
// the parts of a file name apart, becomes the word "|".
function wordsOf(text) {
  return text
    .replace(/_/g, " ")
    .split(/\s[-–—|~]+\s/)
    .map((part) => {
      return foldText(part);
    })
    .join(" | ")
    .split(" ")
    .filter(Boolean);
}

// ---------------------------------------------------------------- names we know

// Every phrase that can stand in an album or file name beside the title:
// { words, kind: "release" | "game" | "person", value }, the longest first.
let knownPhrases = [];

// Adds one phrase to knownPhrases. A name with no letters we can compare, in
// another alphabet say, is left out: it would fit everywhere.
function addPhrase(text, kind, value) {
  const folded = foldText(text);
  if (folded !== "") {
    knownPhrases.push({ words: folded.split(" "), kind, value });
  }
}

// Fills knownPhrases from the list.
function gatherPhrases() {
  knownPhrases = [];
  for (const release of releases) {
    if (release.slug === "destiny" || release.slug === "destiny-2") {
      continue; // the bare game name: see "game" below
    }
    addPhrase(release.name, "release", release.slug);
    if (release.name.startsWith("The ")) {
      addPhrase(release.name.slice(4), "release", release.slug);
    }
    const otherNames = OTHER_ALBUM_NAMES[release.slug];
    if (otherNames !== undefined) {
      for (const otherName of otherNames) {
        addPhrase(otherName, "release", release.slug);
      }
    }
  }
  for (const name of ["destiny 2", "destiny ii", "destiny2", "d2"]) {
    addPhrase(name, "game", "d2");
  }
  for (const name of ["destiny 1", "destiny1", "d1"]) {
    addPhrase(name, "game", "d1");
  }
  addPhrase("destiny", "game", "");
  for (const composer of composers) {
    for (const name of [composer.name, ...composer.aliases]) {
      addPhrase(name, "person", composer.id);
    }
  }
  knownPhrases.sort((first, second) => {
    return second.words.length - first.words.length;
  });
}

// The titles a file may carry for a track: folded, with and without a guest.
// [{ track, words, isReleaseName }], the longest title first.
let titles = [];

// Fills titles from the list.
function gatherTitles() {
  titles = [];
  const releaseNames = new Set(
    releases.map((release) => {
      return foldText(release.name);
    }),
  );
  for (const track of tracks) {
    const spellings = new Set([foldText(track.title), foldText(withoutGuest(track.title))]);
    for (const spelling of spellings) {
      if (spelling === "") {
        continue;
      }
      titles.push({ track, words: spelling.split(" "), isReleaseName: releaseNames.has(spelling) || releaseNames.has(`the ${spelling}`) });
    }
    if (Object.hasOwn(OTHER_TITLES, track.id)) {
      for (const otherTitle of OTHER_TITLES[track.id]) {
        titles.push({ track, words: wordsOf(otherTitle), isReleaseName: false });
      }
    }
  }
  titles.sort((first, second) => {
    return second.words.length - first.words.length;
  });
}

// True when `phrase` (a list of words) stands in `words` at this place.
function standsAt(words, place, phrase) {
  return phrase.every((word, index) => {
    return words[place + index] === word;
  });
}

// Sorts words into the names we know. Returns { releases (slugs), games ("d1",
// "d2" or "" for a bare "Destiny"), people (composer ids), numbers, unknown
// (words that are none of these), saysSoundtrack }.
function explainWords(words) {
  const explained = { releases: [], games: [], people: [], numbers: [], unknown: [], saysSoundtrack: false };
  let place = 0;
  while (place < words.length) {
    const word = words[place];
    const phrase = knownPhrases.find((candidate) => {
      return standsAt(words, place, candidate.words);
    });
    if (phrase !== undefined) {
      if (phrase.kind === "release") {
        explained.releases.push(phrase.value);
      } else if (phrase.kind === "game") {
        explained.games.push(phrase.value);
      } else {
        explained.people.push(phrase.value);
      }
      place += phrase.words.length;
      continue;
    }
    if (["soundtrack", "ost", "score"].includes(word)) {
      explained.saysSoundtrack = true;
    } else if (/^\d{1,3}$/.test(word) && word !== "320" && word !== "256") {
      explained.numbers.push(Number(word));
    } else if (word !== "|" && !FILLER_WORDS.has(word) && !/^20[12]\d$/.test(word)) {
      explained.unknown.push(word);
    }
    place += 1;
  }
  return explained;
}

// What two releases on one album have in common: their cover. A release that
// was added has none, and is an album of its own.
function albumKey(slug) {
  const { cover } = releasesBySlug.get(slug);
  if (cover === null) {
    return slug;
  }
  return cover;
}

// Some releases came out on one album (Curse of Osiris with Warmind), so
// naming one of them can mean the other too.
function withAlbumMates(slugs) {
  const albums = slugs.map(albumKey);
  const mates = releases.filter((release) => {
    return albums.includes(albumKey(release.slug));
  });
  return new Set(
    mates.map((release) => {
      return release.slug;
    }),
  );
}

// Which album words name: { releases, game, isForeign }. releases is a Set of
// slugs, or null when they don't say. isForeign: it is an album of something
// else, or one we don't know.
function albumOf(words, { mustSaySoundtrack }) {
  const explained = explainWords(words);
  if (explained.releases.length > 0) {
    return { releases: withAlbumMates(explained.releases), game: null, isForeign: false };
  }
  let game = null;
  if (explained.games.includes("d2")) {
    game = "d2";
  } else if (explained.games.includes("d1")) {
    game = "d1";
  }
  if (explained.games.length === 0 || explained.unknown.length > 0) {
    return { releases: null, game, isForeign: true };
  }
  if (mustSaySoundtrack && !explained.saysSoundtrack) {
    return { releases: null, game, isForeign: false };
  }
  let slug = "destiny";
  if (game === "d2") {
    slug = "destiny-2";
  }
  return { releases: new Set([slug]), game: null, isForeign: false };
}

const UNKNOWN_ALBUM = { releases: null, game: null, isForeign: false };

// ---------------------------------------------------------------- titles

// Every track whose title stands in a text while all the rest of the text is
// something we know. Returns [{ track, rest }], where rest is what
// explainWords found around the title.
function titlesIn(text) {
  const found = [];
  for (const words of [wordsOf(text), wordsOf(withoutGuest(text))]) {
    for (const title of titles) {
      for (let place = 0; place + title.words.length <= words.length; place += 1) {
        if (!standsAt(words, place, title.words)) {
          continue;
        }
        const wordsAround = [...words.slice(0, place), "|", ...words.slice(place + title.words.length)];
        const rest = explainWords(wordsAround);
        if (rest.unknown.length > 0) {
          continue;
        }
        const isKnown = found.some((other) => {
          return other.track.id === title.track.id;
        });
        // "Destiny 2 Forsaken - Track 05" names an album, not the track
        // called Forsaken: its number has to be that track's own.
        const isAlbumOnly =
          title.isReleaseName &&
          rest.numbers.length > 0 &&
          !numberAgrees(title.track, rest.numbers[rest.numbers.length - 1], null);
        if (!isKnown && !isAlbumOnly) {
          found.push({ track: title.track, rest, titleLength: title.words.length });
        }
      }
    }
  }
  if (found.length < 2) {
    return found;
  }
  // "Destiny 2 - Shadowkeep - Prophecy": both names are albums as well as
  // tracks. The one that needs the fewest names of other albums wins, and
  // when that decides nothing, all stay and the person picks.
  const coherent = found.filter((candidate) => {
    return candidate.rest.releases.length === 0 || withAlbumMates(candidate.rest.releases).has(candidate.track.release);
  });
  if (coherent.length > 0) {
    return coherent;
  }
  return found;
}

// How many single letter changes turn one text into the other.
function editDistance(first, second) {
  let previousRow = Array.from({ length: second.length + 1 }, (unused, index) => {
    return index;
  });
  for (let row = 1; row <= first.length; row += 1) {
    const currentRow = [row];
    for (let column = 1; column <= second.length; column += 1) {
      let replaceCost = 1;
      if (first[row - 1] === second[column - 1]) {
        replaceCost = 0;
      }
      currentRow.push(Math.min(previousRow[column] + 1, currentRow[column - 1] + 1, previousRow[column - 1] + replaceCost));
    }
    previousRow = currentRow;
  }
  return previousRow[second.length];
}

// The parts of a title that are never a spelling slip: its numbers (Roman
// ones too) and words such as "remix". "Convergence, Part 1" is not a slip of "Part 2".
function fixedParts(words) {
  return words
    .filter((word) => {
      return /\d/.test(word) || /^[ivx]+$/.test(word) || VERSION_WORDS.includes(word);
    })
    .join(" ");
}

// Folded words without a leading "the".
function withoutThe(words) {
  if (words[0] === "the" && words.length > 1) {
    return words.slice(1);
  }
  return words;
}

// The part of a file name or tag that is most likely the title: its last
// piece between dashes that isn't only names and numbers.
function likelyTitleWords(text) {
  const pieces = wordsOf(text).join(" ").split("|").map((piece) => {
    return piece.trim().split(" ").filter(Boolean);
  });
  for (const piece of pieces.reverse()) {
    let words = piece;
    while (words.length > 1 && /^\d+$/.test(words[0])) {
      words = words.slice(1);
    }
    if (explainWords(words).unknown.length > 0) {
      return words;
    }
  }
  return [];
}

// How alike two titles are, from 0 to 1.
function likeness(firstWords, secondWords) {
  const first = withoutThe(firstWords).join(" ");
  const second = withoutThe(secondWords).join(" ");
  if (first === "" || second === "") {
    return 0;
  }
  const spelling = 1 - editDistance(first, second) / Math.max(first.length, second.length);
  const sharedWords = firstWords.filter((word) => {
    return word !== "the" && secondWords.includes(word);
  }).length;
  return Math.max(spelling, (0.9 * 2 * sharedWords) / (firstWords.length + secondWords.length));
}

// True when a title is a track's title with a small slip in it.
function isSpellingSlip(fileWords, trackWords) {
  const fileTitle = withoutThe(fileWords);
  const trackTitle = withoutThe(trackWords);
  if (fixedParts(fileTitle) !== fixedParts(trackTitle)) {
    return false;
  }
  const mostChanges = Math.min(3, Math.floor(trackTitle.join(" ").length / 6));
  return editDistance(fileTitle.join(" "), trackTitle.join(" ")) <= mostChanges;
}

// ---------------------------------------------------------------- evidence

// Each of these answers true (speaks for the track), false (against it) or
// null (the file doesn't say).

// Whether a track number is this track's. Albums with several discs are
// numbered either from 1 on each disc or straight through, so both are right.
function numberAgrees(track, number, disc) {
  if (number === null || track.number === null) {
    return null;
  }
  // A song that was added to an album must not move the numbers of the songs
  // that ship with it.
  const albumTracks = tracks.filter((other) => {
    const counts = shippedIds.has(other.id) || !shippedIds.has(track.id);
    return counts && albumKey(other.release) === albumKey(track.release);
  });
  const earlierDiscs = albumTracks.filter((other) => {
    return other.disc < track.disc;
  });
  const hasSeveralDiscs = albumTracks.some((other) => {
    return other.disc !== track.disc;
  });
  if (number === track.number || number === track.number + earlierDiscs.length) {
    // Rippers split one of our discs in two now and then ("disc 2, track 21"),
    // so the disc only counts when we have several as well.
    return !hasSeveralDiscs || disc === null || disc === track.disc;
  }
  if (!hasSeveralDiscs && disc !== null && disc > 1) {
    return null; // the ripper split the album over more discs than we do
  }
  return false;
}

// Whether the album is this track's.
function albumAgrees(track, album) {
  if (album.releases !== null) {
    return album.releases.has(track.release);
  }
  if (album.game !== null && album.game !== releasesBySlug.get(track.release).game) {
    return false;
  }
  return null;
}

// Whether the file is as long as the track.
function lengthAgrees(track, seconds) {
  if (seconds === null || !track.seconds) {
    return null;
  }
  const difference = Math.abs(track.seconds - seconds);
  if (difference <= SAME_LENGTH_SECONDS) {
    return true;
  }
  if (difference > OTHER_LENGTH_SECONDS) {
    return false;
  }
  return null;
}

// "2:05" for 125 seconds.
export function clockText(seconds) {
  const wholeSeconds = Math.round(seconds);
  return `${Math.floor(wholeSeconds / 60)}:${String(wholeSeconds % 60).padStart(2, "0")}`;
}

// Joins words for a sentence: "a", "a and b", "a, b and c".
function sentenceList(items) {
  if (items.length < 2) {
    return items.join("");
  }
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

// ---------------------------------------------------------------- the match

// Splits a path into its folders and the file name without ".mp3".
function splitPath(path) {
  const parts = path.split("/").filter(Boolean);
  let fileName = parts.pop();
  if (fileName === undefined) {
    fileName = "";
  }
  return { folders: parts, stem: fileName.replace(/\.mp3$/i, "") };
}

// The nearest folder that names an album ("Destiny 2 - Forsaken/CD 1").
function albumOfFolders(folders) {
  for (const folder of [...folders].reverse()) {
    const album = albumOf(wordsOf(folder), { mustSaySoundtrack: true });
    if (album.releases !== null) {
      return album;
    }
  }
  return UNKNOWN_ALBUM;
}

// True for a title tag that says nothing: "", "Track 05", "Untitled" or only
// the album's name and numbers.
function isEmptyTitle(title) {
  if (/^(untitled|unknown.*)$/i.test(title.trim())) {
    return true;
  }
  return explainWords(wordsOf(title)).unknown.length === 0 && titlesIn(title).length === 0;
}

// Everything a file says about itself, gathered once for all the checks.
function gatherClues(file) {
  const { folders, stem } = splitPath(file.path);
  const tags = file.tags;
  const hasTitleTag = !isEmptyTitle(tags.title);
  let tagTitles = [];
  if (hasTitleTag) {
    tagTitles = titlesIn(tags.title);
  }
  const nameTitles = titlesIn(stem);

  // The album: from its tag, then the file name, then the folder.
  let album = UNKNOWN_ALBUM;
  if (tags.album) {
    album = albumOf(wordsOf(tags.album), { mustSaySoundtrack: false });
  }
  const nameParts = explainWords(wordsOf(stem));
  let namesAround = nameParts;
  if (nameTitles.length === 1) {
    namesAround = nameTitles[0].rest;
  }
  if (album.releases === null && !album.isForeign) {
    const isPlainAlbumName = namesAround.unknown.length === 0;
    if (namesAround.releases.length > 0) {
      album = { releases: withAlbumMates(namesAround.releases), game: null, isForeign: false };
    } else if (isPlainAlbumName && namesAround.games.length > 0 && namesAround.saysSoundtrack) {
      let slug = "destiny";
      if (namesAround.games.includes("d2")) {
        slug = "destiny-2";
      }
      album = { releases: new Set([slug]), game: null, isForeign: false };
    } else {
      const folderAlbum = albumOfFolders(folders);
      if (folderAlbum.releases !== null) {
        album = folderAlbum;
      } else if (namesAround.games.includes("d2")) {
        album = { releases: null, game: "d2", isForeign: false };
      } else if (namesAround.games.includes("d1")) {
        album = { releases: null, game: "d1", isForeign: false };
      }
    }
  }

  // The track and disc numbers: from their tags, else the file name's last
  // number and the one before it.
  let number = tags.track;
  let disc = tags.disc;
  if (number === null && namesAround.numbers.length > 0) {
    number = namesAround.numbers[namesAround.numbers.length - 1];
    if (number === 0) {
      number = null;
    }
    if (disc === null && namesAround.numbers.length > 1) {
      disc = namesAround.numbers[namesAround.numbers.length - 2];
    }
  }

  // The people: when none of them has anything to do with Destiny and the
  // album isn't one of ours, the file is probably somebody else's music.
  const people = `${tags.composer} ${tags.artist}`.trim();
  const hasStrangers = people !== "" && namesInTag(people).every((name) => {
    return composerByName(name) === null && !/\b(bungie|various)\b/i.test(name);
  });

  return { stem, tags, hasTitleTag, tagTitles, nameTitles, album, number, disc, hasStrangers, seconds: file.seconds };
}

// What the clues say about one track:
// { album, number, length } each true, false or null.
function weigh(track, clues) {
  return {
    album: albumAgrees(track, clues.album),
    number: numberAgrees(track, clues.number, clues.disc),
    length: lengthAgrees(track, clues.seconds),
  };
}

// The result when a person has to choose.
function askAnswer(clues, reason, preferredTracks) {
  const preferredIds = preferredTracks.map((track) => {
    return track.id;
  });
  const fileWords = [];
  if (clues.hasTitleTag) {
    fileWords.push(likelyTitleWords(clues.tags.title));
  }
  fileWords.push(likelyTitleWords(clues.stem));
  const scored = tracks.map((track) => {
    const evidence = weigh(track, clues);
    let score = 0;
    for (const words of fileWords) {
      score = Math.max(score, likeness(words, foldText(track.title).split(" ")));
    }
    let hasReason = score >= 0.5;
    if (evidence.album === true) {
      score += 0.25;
      if (evidence.number === true || evidence.length === true) {
        hasReason = true;
      }
    } else if (evidence.album === false) {
      score -= 0.15;
    }
    if (evidence.number === true) {
      score += 0.1;
    }
    if (evidence.length === true) {
      score += 0.2;
    }
    if (preferredIds.includes(track.id)) {
      score += 5;
      hasReason = true;
    }
    return { id: track.id, score, hasReason };
  });
  const best = scored.filter((candidate) => {
    return candidate.hasReason;
  });
  best.sort((first, second) => {
    return second.score - first.score;
  });
  return {
    trackId: null,
    sureness: "ask",
    reason,
    warnings: [],
    suggestions: best.slice(0, MOST_SUGGESTIONS).map((candidate) => {
      return candidate.id;
    }),
  };
}

// The result for a track that was found, with how sure it is and why.
function foundAnswer(track, evidence, { isSlip, clues }) {
  const agreeing = [];
  if (evidence.album === true) {
    agreeing.push("album");
  }
  if (evidence.number === true) {
    agreeing.push("track number");
  }
  if (evidence.length === true) {
    agreeing.push("length");
  }
  const warnings = [];
  if (evidence.number === false) {
    warnings.push(`The file says track ${clues.number}, our list says ${track.number}.`);
  }
  if (evidence.length === false) {
    warnings.push(`The file is ${clockText(clues.seconds)} long, our list says ${clockText(track.seconds)}.`);
  }
  let sureness = "sure";
  if (isSlip || warnings.length > 0 || agreeing.length === 0) {
    sureness = "likely";
  }
  let reason = "";
  if (isSlip && agreeing.length > 0) {
    reason = `The title is almost the same, and the ${sentenceList(agreeing)} fit.`;
  } else if (agreeing.length > 0) {
    reason = `The ${sentenceList(["title", ...agreeing])} fit.`;
  } else {
    reason = "Only the title fits, so have a quick look.";
  }
  return { trackId: track.id, sureness, reason, warnings, suggestions: [] };
}

// Finds the track of one file. See the top of this file.
export function matchFile(file) {
  const clues = gatherClues(file);

  // 1. Which tracks have the title? The tag is asked first.
  let titled = [];
  if (clues.tagTitles.length > 0) {
    titled = clues.tagTitles;
    const nameSaysOther =
      clues.nameTitles.length > 0 &&
      !clues.nameTitles.some((named) => {
        return titled.some((tagged) => {
          return tagged.track.id === named.track.id;
        });
      });
    if (nameSaysOther) {
      const both = [...clues.tagTitles, ...clues.nameTitles];
      return askAnswer(clues, "The file's name and its title tag are two different tracks.", both.map(trackOf));
    }
  } else if (!clues.hasTitleTag) {
    titled = clues.nameTitles;
  } else if (clues.nameTitles.length > 0) {
    // A title tag we don't know, but a file name we do.
    return askAnswer(clues, "The file's title tag isn't a track we know.", clues.nameTitles.map(trackOf));
  }

  if (titled.length > 0) {
    return chooseTitled(titled.map(trackOf), clues);
  }
  return chooseWithoutTitle(clues);
}

// The track of a { track, ... } entry.
function trackOf(entry) {
  return entry.track;
}

// Picks between the tracks that have the file's title, or asks.
function chooseTitled(tracks, clues) {
  let candidates = tracks;
  // Several with one title: the album decides, then the number, then the length.
  for (const clueName of ["album", "number", "length"]) {
    if (candidates.length < 2) {
      break;
    }
    const agreeing = candidates.filter((track) => {
      return weigh(track, clues)[clueName] === true;
    });
    if (agreeing.length > 0) {
      candidates = agreeing;
    }
  }
  if (candidates.length > 1) {
    return askAnswer(clues, "More than one track has this title.", candidates);
  }
  const track = candidates[0];
  const evidence = weigh(track, clues);
  if (evidence.album === false) {
    return askAnswer(clues, "We know the title, but from another album.", [track]);
  }
  const isFromUnknownAlbum = clues.album.isForeign || clues.hasStrangers;
  if (evidence.album !== true && isFromUnknownAlbum && evidence.length !== true) {
    return askAnswer(clues, "We know the title, but this could be somebody else's track.", [track]);
  }
  if (evidence.album !== true && evidence.length === false) {
    return askAnswer(clues, `We know the title, but that track is ${clockText(track.seconds)} long and this file is ${clockText(clues.seconds)}.`, [track]);
  }
  return foundAnswer(track, evidence, { isSlip: false, clues });
}

// For a file whose title we don't have: a small spelling slip, or no title at
// all with everything else agreeing. Anything less is a question.
function chooseWithoutTitle(clues) {
  let titleWords = likelyTitleWords(clues.stem);
  if (clues.hasTitleTag) {
    titleWords = likelyTitleWords(clues.tags.title);
  }
  const isUntitled = titleWords.length === 0;
  const fitting = tracks.filter((track) => {
    const evidence = weigh(track, clues);
    if (isUntitled) {
      // The length is checked below: when two discs both have a track 5, a
      // length that happens to fit one of them must not decide.
      return evidence.album === true && evidence.number === true;
    }
    if (evidence.album !== true || evidence.length !== true) {
      return false;
    }
    return isSpellingSlip(titleWords, foldText(track.title).split(" ")) || isSpellingSlip(titleWords, foldText(withoutGuest(track.title)).split(" "));
  });
  if (fitting.length === 1 && lengthAgrees(fitting[0], clues.seconds) === true) {
    const evidence = weigh(fitting[0], clues);
    const answer = foundAnswer(fitting[0], evidence, { isSlip: !isUntitled, clues });
    if (isUntitled) {
      answer.sureness = "likely";
      answer.reason = "There's no title in the file, but the album, track number and length fit.";
    }
    return answer;
  }
  if (isUntitled) {
    return askAnswer(clues, "There's no title in this file.", fitting);
  }
  return askAnswer(clues, "We don't have a track with this title.", []);
}

// ---------------------------------------------------------------- composers

// Splits a composer or artist tag into names: "A, B & C / D" -> [A, B, C, D].
function namesInTag(text) {
  return text
    .split(/[,;/|\\]|\s&\s|\sand\s|\s(?:feat|ft)\.?\s|\sfeaturing\s/i)
    .map((name) => {
      return name.trim();
    })
    .filter((name) => {
      return name !== "" && !/^(ii|iii|jr|sr)\.?$/i.test(name);
    });
}

// A name's words without "II" and the like.
function plainNameWords(name) {
  return foldText(name).split(" ").filter((word) => {
    return !["ii", "iii", "jr", "sir"].includes(word);
  });
}

// The composer with this name, or null. Also knows other forms with the same
// surname, when the file has a given name of theirs ("Joshua R. Mosser") or
// only its first letter ("M. Salvatori"). Another given name is another
// person, or a slip to ask about.
function composerByName(name) {
  const exact = composerNamed(composers, name);
  if (exact !== undefined) {
    return exact;
  }
  // "C Paul" counts as either "C" or "Paul".
  const nameWords = plainNameWords(name);
  const surname = nameWords[nameWords.length - 1];
  const similar = composers.filter((composer) => {
    return [composer.name, ...composer.aliases].some((known) => {
      const knownWords = plainNameWords(known);
      if (nameWords.length < 2 || knownWords[knownWords.length - 1] !== surname) {
        return false;
      }
      return nameWords.slice(0, -1).some((given) => {
        return knownWords.slice(0, -1).some((other) => {
          return given === other || (given.length === 1 && other[0] === given);
        });
      });
    });
  });
  if (similar.length === 1) {
    return similar[0];
  }
  return null;
}

// What stands in an artist or composer tag without being anybody.
const NOT_A_PERSON = /\bbungie\b|\bsoundtrack\b|^(various|unknown)\b|^destiny( \d| ii)?$/i;

// Compares the composers in the file's tags with our list. Returns null when
// they are the same or the file doesn't say, and otherwise
//   { source: "composer" | "artist", fileNames, listNames, extra, missing }
// (extra: named by the file but not by us, missing: the other way round). The
// artist tag is only read when there is no composer tag, and only when it
// names one of the composers, because it often just says "Bungie".
export function compareComposers(track, tags) {
  let source = "composer";
  let names = namesInTag(tags.composer);
  if (names.length === 0) {
    source = "artist";
    names = namesInTag(tags.artist);
    const hasComposer = names.some((name) => {
      return composerByName(name) !== null;
    });
    if (!hasComposer) {
      return null;
    }
  }
  names = names.filter((name) => {
    return !NOT_A_PERSON.test(name);
  });
  const fileIds = [];
  const fileNames = [];
  const extra = [];
  for (const name of names) {
    const composer = composerByName(name);
    if (composer === null) {
      fileNames.push(name);
      extra.push(name);
    } else if (!fileIds.includes(composer.id)) {
      fileIds.push(composer.id);
      fileNames.push(composer.name);
      if (!track.composers.includes(composer.id)) {
        extra.push(composer.name);
      }
    }
  }
  const missing = track.composers
    .filter((id) => {
      return !fileIds.includes(id);
    })
    .map(composerName);
  if (extra.length === 0 && missing.length === 0) {
    return null;
  }
  return { source, fileNames, listNames: track.composers.map(composerName), extra, missing };
}

// The full name of a composer id.
function composerName(id) {
  return composersById.get(id).name;
}

// One line of words about a difference compareComposers found.
export function differenceText(difference) {
  const parts = [];
  if (difference.extra.length > 0) {
    parts.push(`also names ${sentenceList(difference.extra)}`);
  }
  if (difference.missing.length > 0) {
    parts.push(`doesn't name ${sentenceList(difference.missing)}`);
  }
  let start = "The file's composer tag";
  let end = "";
  if (difference.source === "artist") {
    start = "The file's artist tag";
    end = " There's no composer tag, so don't trust this one too much.";
  }
  return `${start} ${sentenceList(parts)}.${end}`;
}

// The text "Copy the differences" puts on the clipboard. `entries` is a list
// of { path, trackId, difference }.
export function differencesReport(entries) {
  const paragraphs = entries.map((entry) => {
    const track = tracksById.get(entry.trackId);
    const release = releasesBySlug.get(track.release);
    let tagName = "composer tag";
    if (entry.difference.source === "artist") {
      tagName = "artist tag, there's no composer tag";
    }
    return [
      `${track.title} (${release.name}, track ${track.number}, ${track.id})`,
      `  File: ${entry.path}`,
      `  The file says (${tagName}): ${entry.difference.fileNames.join(", ")}`,
      `  Our list says: ${entry.difference.listNames.join(", ")}`,
    ].join("\n");
  });
  return paragraphs.join("\n\n");
}

// ---------------------------------------------------------------- additions

// Somebody on the list whose name looks a lot like this one, or null. Only
// for a name composerByName doesn't know, to ask "is that the same person?".
function lookalikeOf(name) {
  const folded = foldText(name);
  if (folded.length < 5) {
    return null;
  }
  let mostChanges = 2;
  if (folded.length >= 12) {
    mostChanges = 3;
  }
  // "Jane Doe" may well be the "J. Doe" we have.
  const nameWords = plainNameWords(name);
  const isInitialOf = (composer) => {
    const knownWords = plainNameWords(composer.name);
    return knownWords.length === 2 && nameWords.length >= 2 && knownWords[0].length === 1 && knownWords[0] === nameWords[0][0] && knownWords[1] === nameWords[nameWords.length - 1];
  };
  const lookalike = composers.find((composer) => {
    return editDistance(folded, foldText(composer.name)) <= mostChanges || isInitialOf(composer);
  });
  if (lookalike === undefined) {
    return null;
  }
  return lookalike;
}

// Who the names in a text are: [{ name, isNew, lookalike }], each person once.
// name is the full name on our list for somebody we know. lookalike is the
// name on the list a new one looks a lot like, or null.
export function composersInText(text) {
  const people = [];
  for (const name of namesInTag(text)) {
    if (NOT_A_PERSON.test(name)) {
      continue;
    }
    const known = composerByName(name);
    const person = { name: name, isNew: known === null, lookalike: null };
    if (known !== null) {
      person.name = known.name;
    } else {
      const lookalike = lookalikeOf(name);
      if (lookalike !== null) {
        person.lookalike = lookalike.name;
      }
    }
    const isThereAlready = people.some((other) => {
      return foldText(other.name) === foldText(person.name) && other.name.toLowerCase() === person.name.toLowerCase();
    });
    if (!isThereAlready) {
      people.push(person);
    }
  }
  return people;
}

// An album tag without the words every soundtrack has: "Destiny 2: Renegades
// (Original Soundtrack)" -> "Renegades".
function plainAlbumName(album) {
  return album
    .replace(/[([]?\s*\b(the\s+)?(original|official)?\s*(video\s+)?(game\s+)?(soundtrack|score|ost)\b\s*[)\]]?/gi, " ")
    .replace(/^\s*destiny(\s*(1|2|ii))?\s*[:\-–—|]\s*/i, "")
    .replace(/^\s*destiny\s*(1|2|ii)\s+(?=\S)/i, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s:\-–—|]+|[\s:\-–—|]+$/g, "");
}

// What a file says about a song that isn't on the list, to fill in the form
// with: { title, release, releaseName, game, year, composersText, number, disc }.
// release is the slug of a release we have, or null, and then releaseName is
// what the album tag calls it ("" when it doesn't say). year, number and disc
// are null when the file has none that could be right.
export function newSongFrom(file) {
  const { folders, stem } = splitPath(file.path);
  const { tags } = file;
  let title = tags.title.trim();
  if (title === "") {
    // "05 - Name" or "1-05 Name": the numbers in front are the track's.
    title = stem.replace(/_/g, " ").replace(/^\s*(\d{1,2}[-.]\d{1,3}|\d{1,3})\s*[-.)]*\s+(?=\S)/, "").trim();
  }
  const { release, releaseName } = releaseNamedBy(file, folders, stem);
  const gameId = gameNamedBy(tags, [stem, ...[...folders].reverse()]);
  let { year } = tags;
  if (year !== null && (year < FIRST_YEARS[gameId] || year > new Date().getFullYear() + 1)) {
    year = null;
  }
  // The artist only counts when it names one of the composers: it often says
  // something else, such as who performed it.
  let people = composersInText(tags.composer);
  if (people.length === 0) {
    const artists = composersInText(tags.artist);
    const hasComposer = artists.some((person) => {
      return !person.isNew;
    });
    if (hasComposer) {
      people = artists;
    }
  }
  const composersText = people
    .map((person) => {
      return person.name;
    })
    .join(", ");
  return {
    title,
    release,
    releaseName,
    game: gameId,
    year,
    composersText,
    number: numberUpTo(tags.track, HIGHEST_NUMBER),
    disc: numberUpTo(tags.disc, HIGHEST_DISC),
  };
}

// A number from a tag, or null when it is missing or too high to be true.
function numberUpTo(number, highest) {
  if (number === null || number > highest) {
    return null;
  }
  return number;
}

// Words round an album's name that don't make it another album, besides
// FILLER_WORDS.
const PACKAGING_WORDS = /^(the|(cd|disc|disk)\d+|bonus|collectors?|complete|expansion|ep|single|songs?|downloads?)$/;

// The releases a text is named after: { named (slugs), isMore }. isMore: it
// has other words too, so it may well be something else.
function releasesNamedIn(text) {
  const { releases: named, unknown } = explainWords(wordsOf(text));
  const isMore = unknown.some((word) => {
    return !PACKAGING_WORDS.test(word);
  });
  return { named, isMore };
}

// Which release a file says its song is from, for newSongFrom: { release,
// releaseName }. Stricter than the matching, which takes any hint: an album
// called "Year of Prophecy" is a new release, not the one called Prophecy.
// When it names more than one release, or a folder is only a bit like one,
// the person chooses.
function releaseNamedBy(file, folders, stem) {
  const { tags } = file;
  const albumName = plainAlbumName(tags.album);
  if (tags.album.trim() !== "") {
    const { named, isMore } = releasesNamedIn(tags.album);
    if (isMore) {
      return { release: null, releaseName: albumName };
    }
    if (named.length > 0) {
      return onlyRelease(named);
    }
  } else {
    // The nearest folder first.
    for (const folder of [...folders].reverse()) {
      const { named, isMore } = releasesNamedIn(folder);
      if (named.length > 0 && isMore) {
        return { release: null, releaseName: "" };
      }
      if (named.length > 0) {
        return onlyRelease(named);
      }
    }
    // The file's own name has the title in it as well.
    const { named } = releasesNamedIn(stem);
    if (named.length > 0) {
      return onlyRelease(named);
    }
  }
  // Only the game's name: its own soundtrack.
  const { album } = gatherClues(file);
  if (album.releases !== null && album.releases.size === 1) {
    return onlyRelease([...album.releases]);
  }
  return { release: null, releaseName: albumName };
}

// The answer of releaseNamedBy for the slugs of the releases that were named.
function onlyRelease(slugs) {
  if (new Set(slugs).size > 1) {
    return { release: null, releaseName: "" };
  }
  return { release: slugs[0], releaseName: releasesBySlug.get(slugs[0]).name };
}

// Which game a file says it is from: its album tag, then its own name and its
// folders (otherTexts), then its year. "Destiny: The Dark Below" is Destiny 1,
// unless the year is too late for it. Destiny 2 when nothing says so.
function gameNamedBy(tags, otherTexts) {
  for (const text of [tags.album, ...otherTexts]) {
    const { games: named } = explainWords(wordsOf(text));
    if (named.includes("d2")) {
      return "d2";
    }
    if (named.includes("d1")) {
      return "d1";
    }
  }
  const { games } = explainWords(wordsOf(tags.album));
  if (tags.year !== null) {
    if (tags.year < FIRST_YEARS.d2) {
      return "d1";
    }
    return "d2";
  }
  if (games.length > 0) {
    return "d1";
  }
  return "d2";
}

// Takes in what an admin added to the list (js/games/soundtrack-additions.js).
export function useAdditions(additions) {
  const catalogue = mergedCatalogue(additions);
  composers = catalogue.composers;
  releases = catalogue.releases;
  tracks = catalogue.tracks;
  composersById = new Map(
    composers.map((composer) => {
      return [composer.id, composer];
    }),
  );
  releasesBySlug = new Map(
    releases.map((release) => {
      return [release.slug, release];
    }),
  );
  tracksById = new Map(
    tracks.map((track) => {
      return [track.id, track];
    }),
  );
  gatherPhrases();
  gatherTitles();
}

useAdditions(NO_ADDITIONS);
