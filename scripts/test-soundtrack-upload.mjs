// Checks how the admin's Soundtrack upload page reads MP3 files
// (main-site/js/soundtrack/mp3.js) and works out which track each one is
// (main-site/js/soundtrack/match.js).
// Run: node scripts/test-soundtrack-upload.mjs
// The MP3 part makes its own files with ffmpeg and is skipped without it.

import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NO_ADDITIONS } from "../main-site/js/games/soundtrack-additions.js";
import { COMPOSERS, RELEASES } from "../main-site/js/games/soundtrack-catalogue.js";
import { TRACKS } from "../main-site/js/games/soundtrack-tracks.js";
import { ALBUM_LINKS } from "../main-site/js/soundtrack/album-links.js";
import { loudnessLevels, Mp3Error, readMp3, readTags } from "../main-site/js/soundtrack/mp3.js";
import { allTracks, compareComposers, composersInText, differencesReport, foldText, matchFile, newSongFrom, trackById, useAdditions } from "../main-site/js/soundtrack/match.js";

const NO_TAGS = { title: "", album: "", artist: "", composer: "", track: null, disc: null, year: null };

// ---------------------------------------------------------------- mp3.js

// How loud a beep is in each second of the test sound: every second has its
// own pitch, so a cut can be checked by listening for the right one.
const TEST_SECONDS = 24;

// The pitch of one second of the test sound.
function pitchOf(second) {
  return 300 + second * 100;
}

// Writes the test sound: one pitch a second, as raw 16 bit samples.
function writeTestSound(path, sampleRate, channelCount) {
  const samples = new Int16Array(TEST_SECONDS * sampleRate * channelCount);
  for (let index = 0; index < TEST_SECONDS * sampleRate; index += 1) {
    const second = Math.floor(index / sampleRate);
    const value = Math.round(12000 * Math.sin((2 * Math.PI * pitchOf(second) * index) / sampleRate));
    for (let channel = 0; channel < channelCount; channel += 1) {
      samples[index * channelCount + channel] = value;
    }
  }
  writeFileSync(path, Buffer.from(samples.buffer));
}

// How strong one pitch is in some samples (the Goertzel sum).
function strengthOf(samples, sampleRate, pitch) {
  let real = 0;
  let imaginary = 0;
  for (let index = 0; index < samples.length; index += 1) {
    const angle = (2 * Math.PI * pitch * index) / sampleRate;
    real += samples[index] * Math.cos(angle);
    imaginary += samples[index] * Math.sin(angle);
  }
  return real * real + imaginary * imaginary;
}

// Which second of the test sound some samples come from.
function heardSecond(samples, sampleRate) {
  let best = 0;
  let bestStrength = -1;
  for (let second = 0; second < TEST_SECONDS; second += 1) {
    const strength = strengthOf(samples, sampleRate, pitchOf(second));
    if (strength > bestStrength) {
      best = second;
      bestStrength = strength;
    }
  }
  return best;
}

// Decodes MP3 bytes with ffmpeg to one channel of samples.
function decode(bytes, sampleRate) {
  const result = spawnSync("ffmpeg", ["-v", "error", "-f", "mp3", "-i", "pipe:0", "-ac", "1", "-ar", String(sampleRate), "-f", "s16le", "pipe:1"], {
    input: bytes,
    maxBuffer: 1 << 28,
  });
  const buffer = result.stdout;
  return new Int16Array(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.length - (buffer.length % 2)));
}

// Cuts 5 seconds out of a file with its offsets, decodes the cut and checks
// that every second of it is the right one.
function checkCuts(bytes, offsets, sampleRate, name) {
  for (const start of [0, 1, 7, 13, TEST_SECONDS - 6]) {
    const cut = bytes.subarray(offsets[start], offsets[start + 5]);
    const samples = decode(cut, sampleRate);
    const seconds = samples.length / sampleRate;
    assert.ok(Math.abs(seconds - 5) < 0.08, `${name}: the cut at ${start} lasts ${seconds} seconds`);
    for (let index = 0; index < 5; index += 1) {
      // The middle of each second, away from the encoder's small delay.
      const middle = samples.subarray((index + 0.3) * sampleRate, (index + 0.8) * sampleRate);
      assert.equal(heardSecond(middle, sampleRate), start + index, `${name}: second ${index} of the cut at ${start}`);
    }
  }
}

const TITLE = "Hashladûn’s Fall 光";
const COMPOSER = "Skye Lewin, Michael Salvatori, Martin O'Donnell";

// Makes MP3s with every encoder setting that matters and checks them.
function testMp3Files(folder) {
  const kinds = [
    { name: "constant 128, v2.3 tags", rate: 44100, channels: 2, encode: ["-b:a", "128k"], tags: ["-id3v2_version", "3"] },
    { name: "constant 320 at 48000, v2.4 tags", rate: 48000, channels: 2, encode: ["-b:a", "320k"], tags: ["-id3v2_version", "4"] },
    { name: "variable, v2.3 and old tags", rate: 44100, channels: 2, encode: ["-q:a", "0"], tags: ["-id3v2_version", "3", "-write_id3v1", "1"] },
    { name: "variable mono, no tags", rate: 44100, channels: 1, encode: ["-q:a", "5"], tags: null },
    { name: "average rate, v2.4 tags", rate: 44100, channels: 2, encode: ["-abr", "1", "-b:a", "160k"], tags: ["-id3v2_version", "4"] },
    { name: "constant without a notes frame", rate: 44100, channels: 2, encode: ["-b:a", "192k", "-write_xing", "0"], tags: null },
    { name: "22050 mono (MPEG 2)", rate: 22050, channels: 1, encode: ["-b:a", "64k"], tags: ["-id3v2_version", "3"] },
    { name: "11025 mono (MPEG 2.5)", rate: 11025, channels: 1, encode: ["-b:a", "32k"], tags: null },
  ];
  for (const kind of kinds) {
    const rawPath = join(folder, "sound.raw");
    const mp3Path = join(folder, "sound.mp3");
    writeTestSound(rawPath, kind.rate, kind.channels);
    let tagArguments = ["-map_metadata", "-1", "-id3v2_version", "0"];
    if (kind.tags !== null) {
      tagArguments = [
        ...kind.tags,
        "-metadata", `title=${TITLE}`,
        "-metadata", "album=Destiny 2: Shadowkeep (Original Soundtrack)",
        "-metadata", "artist=Bungie",
        "-metadata", `composer=${COMPOSER}`,
        "-metadata", "track=12/22",
        "-metadata", "disc=1/1",
        "-metadata", "date=2019",
      ];
    }
    execFileSync("ffmpeg", [
      "-v", "error", "-y", "-f", "s16le", "-ar", String(kind.rate), "-ac", String(kind.channels), "-i", rawPath,
      "-c:a", "libmp3lame", ...kind.encode, ...tagArguments, mp3Path,
    ]);
    const bytes = new Uint8Array(readFileSync(mp3Path));
    const file = readMp3(bytes);

    if (kind.tags === null) {
      assert.deepEqual(file.tags, NO_TAGS, kind.name);
    } else {
      assert.deepEqual(
        file.tags,
        { title: TITLE, album: "Destiny 2: Shadowkeep (Original Soundtrack)", artist: "Bungie", composer: COMPOSER, track: 12, disc: 1, year: 2019 },
        kind.name,
      );
    }

    // The length and frame count agree with ffprobe's own count of packets.
    const probed = execFileSync("ffprobe", ["-v", "error", "-count_packets", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", mp3Path]).toString();
    let samplesInFrame = 1152;
    if (kind.rate < 32000) {
      samplesInFrame = 576;
    }
    const probedMilliseconds = Math.round((Number.parseInt(probed, 10) * samplesInFrame * 1000) / kind.rate);
    assert.equal(file.durationMilliseconds, probedMilliseconds, `${kind.name}: the length`);
    assert.equal(file.offsets.length, Math.ceil(file.durationMilliseconds / 1000), `${kind.name}: one offset a second`);
    for (let second = 0; second < file.offsets.length; second += 1) {
      assert.equal(bytes[file.offsets[second]], 0xff, `${kind.name}: a frame starts at second ${second}`);
      assert.ok(second === 0 || file.offsets[second] > file.offsets[second - 1], `${kind.name}: offsets go up`);
    }
    checkCuts(bytes, file.offsets, kind.rate, kind.name);

    // Damaged bytes in the middle and a second tag in front change nothing much.
    const middle = file.offsets[10];
    const damaged = Buffer.concat([bytes.subarray(0, middle), Buffer.alloc(700, 0x55), bytes.subarray(middle)]);
    const repaired = readMp3(new Uint8Array(damaged));
    assert.equal(repaired.durationMilliseconds, file.durationMilliseconds, `${kind.name}: damaged bytes are skipped`);
    assert.equal(repaired.offsets[12], file.offsets[12] + 700, `${kind.name}: offsets after damaged bytes`);
  }
  console.log(`ok  mp3.js: ${kinds.length} kinds of file, their tags, lengths and cuts`);

  // Other kinds of file are refused, whatever they are called.
  const rawPath = join(folder, "sound.raw");
  for (const [extension, codec] of [["m4a", "aac"], ["aac", "aac"], ["wav", "pcm_s16le"], ["flac", "flac"], ["mp2", "mp2"]]) {
    const path = join(folder, `other.${extension}`);
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "s16le", "-ar", "11025", "-ac", "1", "-i", rawPath, "-ar", "44100", "-c:a", codec, path]);
    assert.throws(() => { readMp3(new Uint8Array(readFileSync(path))); }, Mp3Error, `${extension} is not an MP3`);
  }
  console.log("ok  mp3.js: m4a, aac, wav, flac and mp2 are refused");
}

// Builds an ID3v2 tag by hand, for the versions ffmpeg does not write.
function handMadeTag(version, frames, { flags = 0 } = {}) {
  const parts = [];
  for (const [name, content, writeSize] of frames) {
    let header = Buffer.from(name, "latin1");
    if (version === 2) {
      header = Buffer.concat([header, Buffer.from([content.length >> 16, (content.length >> 8) & 255, content.length & 255])]);
    } else {
      let sizeBytes = Buffer.alloc(4);
      if (writeSize === "seven bits") {
        sizeBytes = Buffer.from([0, 0, content.length >> 7, content.length & 127]);
      } else {
        sizeBytes.writeUInt32BE(content.length);
      }
      header = Buffer.concat([header, sizeBytes, Buffer.from([0, 0])]);
    }
    parts.push(header, content);
  }
  const body = Buffer.concat([...parts, Buffer.alloc(40)]);
  const size = body.length;
  return Buffer.concat([Buffer.from("ID3"), Buffer.from([version, 0, flags, 0, size >> 14, (size >> 7) & 127, size & 127]), body]);
}

// The tag versions and habits of older rippers, and iTunes.
function testHandMadeTags() {
  const latin = (text) => {
    return Buffer.concat([Buffer.from([0]), Buffer.from(text, "latin1")]);
  };
  const bigEndian = Buffer.concat([Buffer.from([1, 0xfe, 0xff]), Buffer.from("Hymn", "utf16le").swap16(), Buffer.from([0, 0])]);
  const old = readTags(handMadeTag(2, [["TT2", latin("Hidden Truth")], ["TCM", latin("Skye Lewin, Josh Mosser")], ["TRK", latin("10/32")], ["TPA", latin("1/2")], ["TYE", latin("2024")]])).tags;
  assert.deepEqual([old.title, old.composer, old.track, old.disc, old.year], ["Hidden Truth", "Skye Lewin, Josh Mosser", 10, 1, 2024]);
  assert.equal(readTags(handMadeTag(4, [["TDRC", latin("2020-11-10"), "seven bits"]])).tags.year, 2020);
  assert.equal(readTags(handMadeTag(3, [["TYER", latin("soon")]])).tags.year, null);
  assert.equal(readTags(handMadeTag(3, [["TIT2", bigEndian]])).tags.title, "Hymn");

  const longText = Buffer.concat([Buffer.from([3]), Buffer.from(`${"a".repeat(150)}\u0000Second`)]);
  for (const writeSize of ["seven bits", "ordinary"]) {
    const tags = readTags(handMadeTag(4, [["TCOM", longText, writeSize], ["TIT2", latin("After"), "seven bits"]])).tags;
    assert.equal(tags.composer, `${"a".repeat(150)} / Second`, writeSize);
    assert.equal(tags.title, "After", writeSize);
  }

  // The old tag cuts at 30 letters, so a full field is not trusted.
  const oldTag = Buffer.alloc(228);
  oldTag.write("TAG", 100, "latin1");
  oldTag.write("The Man They Called Cayde", 103, "latin1");
  oldTag.write("Destiny 2: Forsaken (Original ", 163, "latin1");
  oldTag[226] = 19;
  const oldTags = readTags(oldTag).tags;
  assert.deepEqual([oldTags.title, oldTags.album, oldTags.track], ["The Man They Called Cayde", "", 19]);
  console.log("ok  mp3.js: v2.2, UTF-16, iTunes sizes, several values and the old tag");

  const loud = new Float32Array(300).fill(0.1);
  loud.fill(0, 100, 200);
  assert.deepEqual(loudnessLevels([loud, loud], 100, 4), [-20, -100, -20, -100]);
  console.log("ok  mp3.js: loudness");
}

// ---------------------------------------------------------------- match.js

const releasesBySlug = new Map(RELEASES.map((release) => {
  return [release.slug, release];
}));
const composerNames = new Map(COMPOSERS.map((composer) => {
  return [composer.id, composer.name];
}));

// The album as Bungie writes it.
function albumName(track) {
  const release = releasesBySlug.get(track.release);
  let name = release.name;
  if (release.slug === "curse-of-osiris" || release.slug === "warmind") {
    name = "Curse of Osiris & Warmind";
  }
  if (release.slug === "destiny" || release.slug === "destiny-2") {
    return name;
  }
  if (release.game === "d1") {
    return `Destiny: ${name}`;
  }
  return `Destiny 2: ${name}`;
}

// A name a file system takes: the forbidden marks become "_" or go away.
function fileSafe(text, replacement) {
  return text.replace(/[\\/:*?"<>|]/g, replacement);
}

// The file name styles. Each gives { path, tags } for a track.
const STYLES = {
  "05 - Title.mp3": (track, number) => {
    return { path: `${number} - ${track.title}.mp3` };
  },
  "05 Title.mp3 in an album folder": (track, number) => {
    return { path: `Music/${fileSafe(albumName(track), "")} (Original Soundtrack)/CD${track.disc}/${number} ${track.title}.mp3` };
  },
  "Album - Track 05 - Title.mp3": (track) => {
    return { path: `${fileSafe(albumName(track), "")} Original Soundtrack - Track ${track.number} - ${track.title}.mp3` };
  },
  "Composer - Title.mp3": (track) => {
    return { path: `${composerNames.get(track.composers[0])} - ${track.title}.mp3` };
  },
  "Composers - Album - 1-05 Title.mp3": (track, number) => {
    const names = track.composers.map((id) => {
      return composerNames.get(id);
    });
    return { path: `${names.join(", ")} - ${fileSafe(albumName(track), "_")} - ${track.disc}-${number} ${track.title}.mp3` };
  },
  "1-05_Title_With_Underscores.mp3": (track, number) => {
    return { path: `${track.disc}-${number}_${track.title.replace(/[^A-Za-z0-9û]+/g, "_").replace(/_$/, "")}.mp3` };
  },
  "05. title in small letters, no accents.mp3": (track, number) => {
    return { path: `${number}. ${foldText(track.title)}.mp3` };
  },
  "Title [Album OST] (320kbps).mp3": (track) => {
    return { path: `${track.title} [${fileSafe(albumName(track), " ")} OST] (320kbps).mp3` };
  },
  "Title.mp3": (track) => {
    return { path: `${track.title}.mp3` };
  },
  "a meaningless name with full tags": (track, number) => {
    return {
      path: `88f13f2b-${number}.mp3`,
      tags: { ...NO_TAGS, title: track.title.replace(/'/g, "’"), album: `${albumName(track)} (Original Soundtrack)`, artist: "Bungie", track: track.number, disc: track.disc },
    };
  },
  "05 Title.mp3 with full tags": (track, number) => {
    return {
      path: `${number} ${track.title}.mp3`,
      tags: { ...NO_TAGS, title: track.title, album: `${albumName(track)} (Original Soundtrack)`, artist: "Michael Salvatori", track: track.number, disc: track.disc },
    };
  },
  "Track 05.mp3 in an album folder, no title": (track, number) => {
    return { path: `${fileSafe(albumName(track), "")} OST/Track ${number}.mp3`, isUntitled: true };
  },
  "one wrong letter, with an album tag": (track, number) => {
    const middle = Math.floor(track.title.length / 2);
    const title = `${track.title.slice(0, middle)}q${track.title.slice(middle + 1)}`;
    return { path: `${number} ${title}.mp3`, tags: { ...NO_TAGS, title, album: `${albumName(track)} OST` }, isUntitled: true };
  },
};

// Feeds every track back in, in every style, with its true length, a slightly
// different one and a very different one. A wrong track is never allowed.
function testEveryTrack() {
  const lengthChanges = [0, 1.7, -4.5, 45];
  let wrongCount = 0;
  let askedCount = 0;
  for (const [styleName, makeFile] of Object.entries(STYLES)) {
    const rates = [];
    for (const lengthChange of lengthChanges) {
      let hits = 0;
      let sureHits = 0;
      const asked = [];
      let suggested = 0;
      let isUntitled = false;
      for (const track of TRACKS) {
        const made = makeFile(track, String(track.number).padStart(2, "0"));
        isUntitled = Boolean(made.isUntitled);
        let tags = NO_TAGS;
        if (made.tags !== undefined) {
          tags = made.tags;
        }
        const match = matchFile({ path: made.path, tags, seconds: track.seconds + lengthChange });
        if (match.trackId === track.id) {
          hits += 1;
          if (match.sureness === "sure") {
            sureHits += 1;
          }
        } else if (match.trackId !== null) {
          wrongCount += 1;
          console.log(`WRONG  ${made.path} -> ${match.trackId}, not ${track.id}`);
        } else {
          asked.push(track.title);
          askedCount += 1;
          if (match.suggestions.includes(track.id)) {
            suggested += 1;
          }
        }
      }
      rates.push(`${lengthChange}s ${hits}/${TRACKS.length} (${sureHits} sure, asked ${asked.length} with ${suggested} suggested)`);
      if (lengthChange === 0 && !isUntitled) {
        assert.equal(hits, TRACKS.length, `${styleName}: ${asked.slice(0, 5).join(", ")}`);
      }
    }
    console.log(`    ${styleName}\n        ${rates.join("\n        ")}`);
  }
  assert.equal(wrongCount, 0);
  console.log(`ok  match.js: ${Object.keys(STYLES).length * lengthChanges.length * TRACKS.length} files, no wrong track, asked ${askedCount} times`);
}

// Files that are not on the soundtracks, or say two things at once, must be
// asked about. Every track is also taken off the list's album, so to speak:
// its title under every other album has to be a question.
function testNeverGuesses() {
  // The single is sold with four other mixes: only the song itself is ours.
  for (const title of ["Hope For The Future (Main)", "Hope For The Future - Main", "Hope for the Future"]) {
    const tags = { ...NO_TAGS, title, artist: "Paul McCartney", album: "Hope For The Future - EP", track: 1 };
    assert.equal(matchFile({ path: "x.mp3", tags, seconds: 250 }).trackId, "hope-for-the-future-01", title);
  }
  for (const title of ["Hope For The Future (Thrash)", "Hope For The Future (Mirwais Mix)"]) {
    const tags = { ...NO_TAGS, title, artist: "Paul McCartney", album: "Hope For The Future" };
    assert.equal(matchFile({ path: "x.mp3", tags, seconds: 250 }).trackId, null, title);
  }
  let checked = 0;
  for (const track of TRACKS) {
    for (const release of RELEASES) {
      const sampleTrack = { ...track, release: release.slug };
      if (release.cover === releasesBySlug.get(track.release).cover) {
        continue;
      }
      const match = matchFile({ path: "x.mp3", tags: { ...NO_TAGS, title: track.title, album: albumName(sampleTrack) }, seconds: track.seconds });
      assert.equal(match.trackId, null, `${track.title} from ${release.name}`);
      assert.ok(match.suggestions.includes(track.id));
      checked += 1;
    }
    for (const extra of ["(Live)", "(Remix)", "Part 7", "II", "Reprise", "(Piano Cover)"]) {
      if (foldText(track.title).endsWith(foldText(extra))) {
        continue;
      }
      const path = `${track.title} ${extra}.mp3`;
      const match = matchFile({ path, tags: NO_TAGS, seconds: track.seconds });
      const isRemixOfItself = match.trackId !== null && foldText(`${track.title} ${extra}`) === foldText(TRACKS.find((other) => {
        return other.id === match.trackId;
      }).title);
      assert.ok(match.trackId === null || isRemixOfItself, `${path} -> ${match.trackId}`);
      checked += 1;
    }
  }

  const questions = [
    ["the remix under the plain title", "All In.mp3", { title: "All In", album: "Destiny 2: The Edge of Fate (Original Soundtrack)" }, 200],
    ["somebody else's music", "Prey.mp3", { title: "Prey", album: "Wiped Out!", artist: "The Neighbourhood" }, 284],
    ["somebody else's music with no album", "Control.mp3", { title: "Control", artist: "Janet Jackson" }, 352],
    ["an album called like a track", "Destiny 2 Forsaken - Track 05.mp3", {}, 214],
    ["a whole album in one file", "Destiny 2 - Shadowkeep (Full Soundtrack).mp3", {}, 5000],
    ["name and tag disagree", "05 - Towerfall.mp3", { title: "Lost Light", album: "Destiny 2 (Original Soundtrack)" }, 200],
    ["a title nobody has", "Destiny 2 - 05 - Dancing Hawkmoon.mp3", {}, 200],
    ["Destiny 1 in a Destiny 2 album", "The Fallen.mp3", { title: "The Fallen", album: "Destiny 2" }, 277],
    ["part 3 of two parts", "Convergence, Part 3.mp3", { title: "Convergence, Part 3", album: "Destiny 2: Curse of Osiris" }, 100],
    ["only a number", "05.mp3", {}, 200],
    ["an empty name", ".mp3", {}, 100],
  ];
  for (const [name, path, tags, seconds] of questions) {
    const match = matchFile({ path, tags: { ...NO_TAGS, ...tags }, seconds });
    assert.equal(match.trackId, null, `${name} -> ${match.trackId}`);
    assert.equal(match.sureness, "ask", name);
  }
  console.log(`ok  match.js: ${checked + questions.length} doubtful files, all asked about`);
}

// The gentle notes about composers.
function testComposers() {
  const track = { id: "destiny-2-01", title: "Inner Light", release: "destiny-2", number: 1, composers: ["salvatori", "lewin", "johnson"] };
  const compare = (tags) => {
    return compareComposers(track, { ...NO_TAGS, ...tags });
  };
  assert.equal(compare({}), null);
  assert.equal(compare({ composer: "C. Paul Johnson; Skye Lewin & Michael Salvatori" }), null);
  assert.equal(compare({ composer: "M. Salvatori / Skye Lewin / Paul Johnson", artist: "Somebody" }), null);
  assert.equal(compare({ artist: "Bungie" }), null);
  assert.equal(compare({ artist: "Various Artists" }), null);
  const difference = compare({ composer: "Michael Salvatori, Skye Lewin, Marty O’Donnell, Jane Doe" });
  assert.deepEqual(difference.extra, ["Martin O'Donnell", "Jane Doe"]);
  assert.deepEqual(difference.missing, ["C Paul Johnson"]);
  assert.equal(difference.source, "composer");
  assert.equal(compare({ artist: "Skye Lewin" }).source, "artist");
  assert.equal(compareComposers({ ...track, composers: ["roget"] }, { ...NO_TAGS, composer: "Wilbert Roget, II" }), null);
  for (const composer of COMPOSERS) {
    for (const name of [composer.name, ...composer.aliases, composer.name.toUpperCase()]) {
      assert.equal(compareComposers({ ...track, composers: [composer.id] }, { ...NO_TAGS, composer: name }), null, name);
    }
  }
  const report = differencesReport([{ path: "01.mp3", trackId: TRACKS[0].id, difference }]);
  assert.ok(report.includes(TRACKS[0].title) && report.includes("Jane Doe") && report.includes("C Paul Johnson"));
  console.log("ok  match.js: composer notes");
}

// Songs and composers the list doesn't have: what a file says about them, and
// that they are known once they were added.
function testAdditions() {
  const tagged = (path, tags) => {
    return { path, tags: { ...NO_TAGS, ...tags }, seconds: 100 };
  };
  const songOf = (path, tags) => {
    const { title, release, releaseName, composersText } = newSongFrom(tagged(path, tags));
    return [title, release, releaseName, composersText];
  };
  assert.deepEqual(songOf("Music/05 - Star_Song.mp3", {}), ["Star Song", null, "", ""]);
  assert.deepEqual(songOf("1-05 Star Song.mp3", {}), ["Star Song", null, "", ""]);
  assert.deepEqual(songOf("7th Dream.mp3", {}), ["7th Dream", null, "", ""]);
  const file = tagged("a.mp3", { title: "Star Song", album: "Destiny 2: Renegades (Original Soundtrack)", composer: "M. Salvatori; Jane Doe" });
  assert.deepEqual(songOf(file.path, file.tags), ["Star Song", null, "Renegades", "Michael Salvatori, Jane Doe"]);
  assert.deepEqual(songOf("a.mp3", { title: "B", album: "Destiny 2 - Lightfall (Original Game Soundtrack)", artist: "Bungie" }), ["B", "lightfall", "Lightfall", ""]);
  assert.deepEqual(songOf("a.mp3", { title: "B", album: "Destiny 2 (Original Game Soundtrack)", artist: "Some Orchestra" }).slice(0, 2), ["B", "destiny-2"]);

  const yearOf = (year) => { return newSongFrom(tagged("a.mp3", { year })).year; };
  assert.deepEqual([yearOf(2025), yearOf(1999), yearOf(9999), yearOf(null)], [2025, null, null, null]);

  // Only the release an album is really named after is filled in.
  const releaseOf = (album) => { return songOf("a.mp3", { title: "B", album }).slice(1, 3); };
  assert.deepEqual(releaseOf("Destiny 2: Warmind (Original Soundtrack)"), ["warmind", "Warmind"]);
  assert.deepEqual(releaseOf("Destiny 2: Curse of Osiris (Original Soundtrack)")[0], "curse-of-osiris");
  assert.deepEqual(releaseOf("Destiny 2: Year of Prophecy (Original Soundtrack)"), [null, "Year of Prophecy"]);
  assert.equal(songOf("Destiny 2 Warmind/B.mp3", { title: "B" })[1], "warmind");
  for (const release of RELEASES) {
    let name = `Destiny 2: ${release.name}`;
    if (release.game === "d1") {
      name = `Destiny: ${release.name}`;
    }
    if (!["destiny", "destiny-2"].includes(release.slug)) {
      assert.equal(releaseOf(`${name} (Original Soundtrack)`)[0], release.slug, name);
    }
  }
  // Words that only say how the album came don't make it another one.
  for (const [album, slug] of [["Destiny 2: Forsaken OST CD1", "forsaken"], ["Shadowkeep: The Original Soundtrack", "shadowkeep"], ["Destiny 2: The Witch Queen (Bonus Tracks)", "the-witch-queen"], ["Destiny 2: Shadowkeep (Collector's Edition)", "shadowkeep"]]) {
    assert.equal(releaseOf(album)[0], slug, album);
  }
  assert.deepEqual(releaseOf("デスティニー"), [null, "デスティニー"]);
  assert.deepEqual(songOf("Destiny 2 - Year of Prophecy OST/05 New Song.mp3", {}).slice(1, 3), [null, ""]);
  assert.equal(songOf("Destiny 2 - Prophecy OST/05 New Song.mp3", {})[1], "prophecy-dungeon");
  assert.equal(newSongFrom(tagged("Destiny 1 - Strange Song.mp3", {})).game, "d1");
  assert.equal(newSongFrom(tagged("Destiny 1/Strange Song.mp3", {})).game, "d1");
  const gameOf = (album, year) => { return newSongFrom(tagged("a.mp3", { title: "B", album, year })).game; };
  assert.deepEqual([gameOf("Destiny: House of Wolves", null), gameOf("Destiny: House of Wolves", 2015), gameOf("House of Wolves", 2015)], ["d1", "d1", "d1"]);
  assert.deepEqual([gameOf("Destiny 2: Renegades", null), gameOf("Destiny: Renegades", 2025), gameOf("Renegades", null)], ["d2", "d2", "d2"]);
  assert.equal(songOf("a.mp3", { title: "A Mighty Feat of Arms" })[0], "A Mighty Feat of Arms");
  const numbered = newSongFrom(tagged("a.mp3", { title: "B", track: 1001, disc: 100 }));
  assert.deepEqual([numbered.number, numbered.disc], [null, null]);

  // Music of the Spheres, whatever the album is called, and not Destiny's
  // excerpts from the same songs.
  for (const album of ["", "Music of the Spheres", "Destiny: Music of the Spheres", "The Music of Destiny, Volume 1 (Original Game Soundtrack)"]) {
    for (const [title, number, seconds, id] of [["The Ecstasy", 6, 399, "music-of-the-spheres-06"], ["The Hope", 8, 468, "music-of-the-spheres-08"], ["Excerpt from The Hope", 11, 136, "destiny-03"]]) {
      const path = `${String(number).padStart(2, "0")} ${title}.mp3`;
      const found = matchFile({ path, tags: { ...NO_TAGS, title, album, track: number }, seconds });
      if (!(id === "destiny-03" && album.includes("Spheres"))) {
        assert.deepEqual([found.trackId, album], [id, album]);
      }
    }
  }
  assert.equal(matchFile({ path: "06 The Ecstasy.mp3", tags: NO_TAGS, seconds: 399 }).trackId, "music-of-the-spheres-06");
  assert.equal(matchFile({ path: "08 The Hope.mp3", tags: NO_TAGS, seconds: 468 }).trackId, "music-of-the-spheres-08");
  assert.ok(matchFile({ path: "The Ecstacy.mp3", tags: NO_TAGS, seconds: 399 }).suggestions.includes("music-of-the-spheres-06"));

  // Somebody with the same surname is somebody else, unless it's an initial.
  for (const name of ["Christopher Johnson", "Paula Johnson", "Michelle Salvatori", "Mark O'Donnell", "David Grey"]) {
    const [person] = composersInText(name);
    assert.deepEqual([person.name, person.isNew], [name, true]);
  }
  for (const name of ["M. Salvatori", "Marty O'Donnell", "Will Roget II", "Joshua R. Mosser", "Sir Paul McCartney"]) {
    assert.equal(composersInText(name)[0].isNew, false, name);
  }
  assert.deepEqual(compareComposers({ ...TRACKS[0], composers: ["salvatori"] }, { ...NO_TAGS, composer: "Michelle Salvatori, M. Salvatori" }).extra, ["Michelle Salvatori"]);

  useAdditions({ ...NO_ADDITIONS, composers: [{ id: "j-doe", name: "J. Doe" }], credits: [{ track_id: TRACKS[0].id, composer: "j-doe" }] });
  assert.deepEqual(composersInText("Jane Doe"), [{ name: "Jane Doe", isNew: true, lookalike: "J. Doe" }]);
  useAdditions(NO_ADDITIONS);

  assert.deepEqual(composersInText("Micheal Salvatore, Skye Lewin & Jane Doe, jane doe, Bungie"), [
    { name: "Micheal Salvatore", isNew: true, lookalike: "Michael Salvatori" },
    { name: "Skye Lewin", isNew: false, lookalike: null },
    { name: "Jane Doe", isNew: true, lookalike: null },
  ]);
  assert.deepEqual(composersInText(" , "), []);

  assert.equal(matchFile(file).trackId, null);
  useAdditions({
    composers: [{ id: "jane-doe", name: "Jane Doe" }, { id: "n123", name: "植松伸夫" }],
    releases: [{ slug: "renegades", name: "Renegades", game: "d2", year: 2025 }, { slug: "ash-and-iron", name: "Ash & Iron", game: "d2", year: 2025 }],
    tracks: [
      { id: "x-renegades-star-song", release: "renegades", disc: 1, number: null, title: "Star Song", composers: ["salvatori", "jane-doe"], seconds: 100 },
      { id: "x-ash-and-iron-star-song", release: "ash-and-iron", disc: 1, number: 2, title: "Star Song", composers: ["n123"], seconds: 100 },
    ],
    credits: [],
  });
  const match = matchFile(file);
  assert.deepEqual([match.trackId, match.sureness], ["x-renegades-star-song", "sure"]);
  assert.equal(compareComposers(trackById(match.trackId), file.tags), null);
  // Two releases without a cover are two albums.
  assert.equal(matchFile(tagged("02 Star Song.mp3", { title: "Star Song", album: "Destiny 2: Ash & Iron" })).trackId, "x-ash-and-iron-star-song");
  assert.equal(newSongFrom(tagged("a.mp3", { title: "Other", album: "Destiny 2: Renegades (Original Soundtrack)" })).release, "renegades");
  // A song added to an album doesn't move the numbers of the ones it had.
  const lastTracks = TRACKS.filter((track) => { return track.release === "the-edge-of-fate" && track.disc === 2; });
  const firstDisc = TRACKS.filter((track) => { return track.release === "the-edge-of-fate" && track.disc === 1; });
  const straightThrough = () => {
    return lastTracks.map((track) => {
      const tags = { title: track.title, album: "Destiny 2: The Edge of Fate (Original Soundtrack)", track: firstDisc.length + track.number };
      const { trackId, sureness } = matchFile({ path: "a.mp3", tags: { ...NO_TAGS, ...tags }, seconds: track.seconds });
      return [trackId, sureness];
    });
  };
  useAdditions(NO_ADDITIONS);
  const before = straightThrough();
  assert.ok(before.length > 0 && before.every(([trackId, sureness], index) => { return trackId === lastTracks[index].id && sureness === "sure"; }));
  useAdditions({ ...NO_ADDITIONS, tracks: [{ id: "x-the-edge-of-fate-bonus", release: "the-edge-of-fate", disc: 1, number: null, title: "Bonus", composers: ["lewin"], seconds: 100 }] });
  assert.deepEqual(straightThrough(), before);
  // What ships with the site is still found as before.
  for (const track of TRACKS.filter((candidate, index) => { return index % 12 === 0; })) {
    const album = `${RELEASES.find((release) => { return release.slug === track.release; }).name} Original Soundtrack`;
    const found = matchFile({ path: `${track.title}.mp3`, tags: { ...NO_TAGS, title: track.title, album: `Destiny 2 ${album}`, track: track.number, disc: track.disc }, seconds: track.seconds });
    if (!["destiny", "the-taken-king", "rise-of-iron"].includes(track.release)) {
      assert.equal(found.trackId, track.id, track.title);
    }
  }
  useAdditions(NO_ADDITIONS);
  assert.equal(allTracks().length, TRACKS.length);
  console.log("ok  match.js: songs and composers that were added");
}

testHandMadeTags();
// Every release says where its album is online, or that it is nowhere.
function testAlbumLinks() {
  assert.deepEqual(Object.keys(ALBUM_LINKS).sort(), RELEASES.map((release) => { return release.slug; }).sort());
  for (const [slug, links] of Object.entries(ALBUM_LINKS)) {
    if (links === null) {
      continue;
    }
    if (slug === "season-of-plunder") {
      assert.deepEqual(Object.keys(links), ["youtubeMusic"]);
      assert.match(links.youtubeMusic, /^https:\/\/music\.youtube\.com\/playlist\?list=PL[\w-]+$/);
      continue;
    }
    if (slug === "hope-for-the-future") {
      assert.deepEqual(Object.keys(links), ["spotify", "appleMusic"]);
      assert.match(links.spotify, /^https:\/\/open\.spotify\.com\/track\/[A-Za-z0-9]{22}$/);
      assert.match(links.appleMusic, /^https:\/\/music\.apple\.com\/us\/album\/[a-z-]+\/\d+$/);
      continue;
    }
    assert.match(links.spotify, /^https:\/\/open\.spotify\.com\/album\/[A-Za-z0-9]{22}$/, slug);
    assert.match(links.youtubeMusic, /^https:\/\/music\.youtube\.com\/playlist\?list=OLAK5uy_[\w-]{33}$/, slug);
    assert.match(links.amazon, /^https:\/\/www\.amazon\.com\/dp\/B0[A-Z0-9]{8}$/, slug);
  }
  console.log("ok  every album says where it is online");
}

if (spawnSync("ffmpeg", ["-version"]).status === 0) {
  const folder = mkdtempSync(join(tmpdir(), "soundtrack-upload-"));
  try {
    testMp3Files(folder);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
} else {
  console.log("--  mp3.js: no ffmpeg here, so the files it makes were not checked");
}
testAlbumLinks();
testAdditions();
testEveryTrack();
testNeverGuesses();
testComposers();
console.log("All soundtrack upload checks passed.");
