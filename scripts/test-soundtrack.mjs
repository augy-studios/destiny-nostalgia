// Checks the Soundtrack game's rules with made-up uploads: how a game is put
// together, the points, the composers' limit, damaged games and replays.
// Run: node scripts/test-soundtrack.mjs

import assert from "node:assert/strict";
import { newSeed, parseSeed } from "../main-site/js/engine/seed.js";
import { GameSession } from "../main-site/js/engine/session.js";
import { judge } from "../main-site/api/_lib/verify.js";
import { answerKey } from "../main-site/js/games/destinillion-names.js";
import { getGame } from "../main-site/js/games/index.js";
import { FIRST_YEARS, mergedCatalogue, NO_ADDITIONS } from "../main-site/js/games/soundtrack-additions.js";
import { COMPOSERS, RELEASES } from "../main-site/js/games/soundtrack-catalogue.js";
import { playableStarts, readClipReference } from "../main-site/js/games/soundtrack-clips.js";
import { TRACKS } from "../main-site/js/games/soundtrack-tracks.js";
import { PLACES, placesOfTrack, TRACK_PLACES } from "../main-site/js/games/soundtrack-places.js";
import soundtrack, { boardHtml, buildContext, composerNamesText, marking, partsOf, pickableComposers, pickableSongs, worthOf } from "../main-site/js/games/soundtrack.js";

let checkCount = 0;

// Runs one check and prints its name once it has passed.
async function check(name, run) {
  await run();
  checkCount += 1;
  console.log(`ok   ${name}`);
}

const releasesBySlug = new Map(
  RELEASES.map((release) => {
    return [release.slug, release];
  }),
);

// A file row for a track, as if its MP3 had been uploaded.
function fileOf(track) {
  return { track_id: track.id, duration_ms: track.seconds * 1000, levels: [] };
}

// The files of every track of some releases, or of all of them.
function filesOf(slugs) {
  return TRACKS.filter((track) => {
    return slugs === undefined || slugs.includes(track.release);
  }).map(fileOf);
}

// Fifty different seeds, always the same ones.
const SEEDS = Array.from({ length: 50 }, (unused, index) => {
  const letters = "BCDFGHJKLM";
  return parseSeed(`ST-BCDF-GH${letters[Math.floor(index / 10)]}${letters[index % 10]}`);
});

// A session on a context with a clock the test moves by hand.
function sessionOn(context, seed) {
  const clock = { now: 0 };
  const session = new GameSession(soundtrack, seed, context, {
    clock: () => {
      return clock.now;
    },
  });
  return { session: session, clock: clock };
}

// Every right action for the open track, as a list.
function rightActions(question) {
  const actions = partsOf(question)
    .filter((part) => {
      return part !== "composers" && part !== "places" && part !== "song";
    })
    .map((part) => {
      return { pick: part, i: question[part].k };
    });
  for (const composerId of question.composers) {
    actions.push({ composer: composerId, on: true });
  }
  if (question.places !== null) {
    for (const place of question.places) {
      actions.push({ place: place, on: true });
    }
  }
  if (question.song !== null) {
    actions.push({ song: question.trackId });
  }
  return actions;
}

// Composers who had no part in a question's track.
function wrongComposers(question) {
  return COMPOSERS.map((composer) => {
    return composer.id;
  }).filter((composerId) => {
    return !question.composers.includes(composerId);
  });
}

const mixedFiles = filesOf();
const destinyTwoFiles = filesOf(["destiny-2", "forsaken", "shadowkeep", "beyond-light", "lightfall"]);

await check("the game is in the registry with its own code and turn name", () => {
  assert.equal(getGame("soundtrack"), soundtrack);
  assert.equal(soundtrack.code, "ST");
  assert.equal(soundtrack.turnName, "track");
});

await check("every option rule holds for fifty games, with one game's music and with both", () => {
  for (const files of [mixedFiles, destinyTwoFiles]) {
    const isMixed = files === mixedFiles;
    for (const seed of SEEDS) {
      const context = buildContext(files, TRACKS, seed);
      assert.equal(context.g, isMixed);
      assert.equal(context.q.length, 10);
      assert.equal(new Set(context.q.map((question) => { return question.i; })).size, 10, "no track twice");
      const countsByRelease = new Map();
      for (const question of context.q) {
        const track = TRACKS.find((candidate) => { return candidate.id === question.i; });
        const answer = releasesBySlug.get(track.release);
        assert.equal(question.r[0], track.release);
        assert.equal(question.t, track.title);
        assert.deepEqual(question.m, track.composers);
        const found = placesOfTrack(question.i);
        if (found !== null && found.isSure) {
          assert.deepEqual(question.l, found.places);
        } else {
          assert.equal(question.l, null, "a guess of ours is never asked");
        }
        assert.equal(new Set(question.r).size, 4);
        const offered = question.r.map((slug) => { return releasesBySlug.get(slug); });
        const years = offered.map((release) => { return release.year; });
        if (years.includes(null)) {
          assert.equal(question.y, null, "no year is asked beside a release without one");
        } else {
          assert.deepEqual(question.y, years, "years line up with the releases");
          assert.equal(new Set(question.y).size, 4, "four different years");
        }
        assert.equal(offered[0], answer);
        // The wrong ones too: two that clash would give themselves away.
        for (const release of offered) {
          for (const other of offered) {
            assert.ok(!release.avoidYears.includes(other.year), `${other.slug} beside ${release.slug}`);
          }
        }
        const destinyOneCount = offered.filter((release) => { return release.game === "d1"; }).length;
        if (isMixed) {
          assert.equal(destinyOneCount, 2, "two releases of each game");
        } else {
          assert.equal(destinyOneCount, 0);
        }
        const clip = readClipReference(question.c);
        assert.equal(clip.trackId, question.i);
        assert.ok(playableStarts(fileOf(track)).includes(clip.start));
        let releaseCount = countsByRelease.get(track.release);
        if (releaseCount === undefined) {
          releaseCount = 0;
        }
        countsByRelease.set(track.release, releaseCount + 1);
      }
      assert.ok(Math.max(...countsByRelease.values()) <= 3, "at most three from one release");
    }
  }
});

await check("every release can be the answer, whatever else is uploaded", () => {
  for (const release of RELEASES) {
    const files = filesOf([release.slug, "destiny", "destiny-2"]);
    for (const seed of SEEDS.slice(0, 5)) {
      const context = buildContext(files, TRACKS, seed);
      assert.notEqual(context, null, release.slug);
      soundtrack.setup(seed, context, () => { return 7; });
    }
  }
});

await check("a track's clips start all over it, not at the same few moments", () => {
  const startsByTrack = new Map();
  for (let index = 0; index < 1000; index += 1) {
    for (const question of buildContext(destinyTwoFiles, TRACKS, { text: `seed ${index}` }).q) {
      if (!startsByTrack.has(question.i)) {
        startsByTrack.set(question.i, new Set());
      }
      startsByTrack.get(question.i).add(readClipReference(question.c).start);
    }
  }
  assert.ok(Math.max(...[...startsByTrack.values()].map((starts) => { return starts.size; })) > 20);
});

await check("the clock can start late, but never once there is a move", () => {
  const { session, clock } = sessionOn(buildContext(mixedFiles, TRACKS, SEEDS[0]), SEEDS[0]);
  clock.now = 6000;
  assert.equal(session.turnElapsed(), 6000);
  assert.ok(session.restartClock());
  assert.equal(session.turnElapsed(), 0);
  clock.now = 8000;
  assert.ok(session.act({ pick: "year", i: 0 }));
  assert.equal(session.log[0][0], 2000);
  assert.ok(!session.restartClock());
  assert.equal(session.turnElapsed(), 2000);
});

await check("the same seed gives the same game, whatever order the rows come in", () => {
  const seed = SEEDS[3];
  const forwards = buildContext(mixedFiles, TRACKS, seed);
  const backwards = buildContext(mixedFiles.slice().reverse(), TRACKS.slice().reverse(), seed);
  assert.deepEqual(forwards, backwards);
  assert.notDeepEqual(forwards, buildContext(mixedFiles, TRACKS, SEEDS[4]));
  const first = sessionOn(forwards, seed).session.state;
  const second = sessionOn(JSON.parse(JSON.stringify(forwards)), seed).session.state;
  assert.deepEqual(first, second);
});

await check("too few tracks give no game, and short or unknown ones don't count", () => {
  assert.equal(buildContext([], TRACKS, SEEDS[0]), null);
  assert.equal(buildContext(destinyTwoFiles.slice(0, 9), TRACKS, SEEDS[0]), null);
  assert.notEqual(buildContext(destinyTwoFiles.slice(0, 10), TRACKS, SEEDS[0]), null);
  const withUnknown = [...destinyTwoFiles.slice(0, 9), { track_id: "no-such-track", duration_ms: 90000, levels: [] }];
  assert.equal(buildContext(withUnknown, TRACKS, SEEDS[0]), null);
  const withShort = [...destinyTwoFiles.slice(0, 9), { ...destinyTwoFiles[9], duration_ms: 4000 }];
  assert.equal(buildContext(withShort, TRACKS, SEEDS[0]), null);
});

await check("one release alone still makes a game, and Destiny 1 alone has four options", () => {
  const oneRelease = buildContext(filesOf(["forsaken"]), TRACKS, SEEDS[0]);
  assert.equal(oneRelease.q.length, 10);
  const destinyOne = buildContext(filesOf(["destiny", "the-taken-king", "rise-of-iron"]), TRACKS, SEEDS[0]);
  assert.equal(destinyOne.g, false);
  for (const question of destinyOne.q) {
    assert.equal(question.r.length, 4);
  }
});

await check("contexts stay under the size limits, with tokens too", () => {
  for (const seed of SEEDS) {
    const context = buildContext(mixedFiles, TRACKS, seed);
    assert.ok(JSON.stringify(context).length < 8000);
    const withTokens = soundtrack.mapClips(context, () => { return `~${"A".repeat(120)}`; });
    assert.ok(JSON.stringify(withTokens).length < 12000);
  }
});

await check("the game's points are shared out when it isn't asked", () => {
  // The first question of some games that has a year, with or without places.
  function questionIn(files, isPlaced) {
    for (const seed of SEEDS) {
      const { questions } = sessionOn(buildContext(files, TRACKS, seed), seed).session.state;
      const found = questions.find((question) => {
        return question.year !== null && (question.places !== null) === isPlaced;
      });
      if (found !== undefined) {
        return found;
      }
    }
    return undefined;
  }
  assert.deepEqual(worthOf(questionIn(mixedFiles, true)), { song: 166, game: 100, release: 233, year: 133, places: 166, composers: 200 });
  assert.deepEqual(worthOf(questionIn(mixedFiles, false)), { song: 200, game: 120, release: 280, year: 160, composers: 240 });
  const single = questionIn(destinyTwoFiles, false);
  assert.deepEqual(worthOf(single), { song: 227, release: 318, year: 181, composers: 272 });
  assert.deepEqual(partsOf(single), ["song", "release", "year", "composers"]);
  assert.deepEqual(partsOf(questionIn(destinyTwoFiles, true)), ["song", "release", "year", "places", "composers"]);
});

await check("a perfect game earns 1000 a track and the server agrees on the score", () => {
  for (const files of [mixedFiles, destinyTwoFiles]) {
    for (const seed of SEEDS.slice(0, 5)) {
      const context = buildContext(files, TRACKS, seed);
      const { session, clock } = sessionOn(context, seed);
      while (!session.over) {
        for (const action of rightActions(session.state.questions[session.state.answers.length])) {
          clock.now += 900;
          assert.ok(session.act(action));
        }
        clock.now += 900;
        assert.ok(session.act({ lock: true }));
        assert.equal(soundtrack.turnOutcome(session.state, session.state.answers.length - 1).base, 1000);
        if (!session.over) {
          clock.now += 3000;
          assert.ok(session.act({ next: true }));
        }
      }
      const { result } = judge(soundtrack, seed, context, session.log, clock.now + 500);
      assert.equal(result.score, session.localResult().score);
      // The browser plays with tokens and the server judges with references.
      const withTokens = soundtrack.mapClips(context, () => { return `~${"A".repeat(120)}`; });
      assert.equal(judge(soundtrack, seed, withTokens, session.log, clock.now + 500).result.score, result.score);
    }
  }
});

await check("each right composer earns an equal share and wrong ones cost nothing", () => {
  const { session } = sessionOn(buildContext(mixedFiles, TRACKS, SEEDS[1]), SEEDS[1]);
  for (const question of session.state.questions) {
    // Without a year or places their shares go to the rest.
    let available = 1500;
    if (question.year === null) {
      available -= 200;
    }
    if (question.places === null) {
      available -= 250;
    }
    const total = question.composers.length;
    for (let right = 0; right <= total; right += 1) {
      const composers = [...question.composers.slice(0, right), ...wrongComposers(question).slice(0, total - right)];
      const mark = marking(question, { song: null, game: null, release: null, year: null, composers: composers, places: [] });
      const part = mark.parts.find((candidate) => { return candidate.part === "composers"; });
      assert.equal(part.right, right);
      assert.equal(part.total, total);
      assert.equal(part.earned, Math.floor((worthOf(question).composers * right) / total));
      assert.equal(mark.base, Math.floor((Math.floor((300 * right) / total) * 1000) / available));
    }
    const wrongGame = marking(question, { song: null, game: 1 - question.game.k, release: question.release.k, year: null, composers: [], places: [] });
    assert.equal(wrongGame.base, Math.floor((350 * 1000) / available));
    assert.equal(wrongGame.parts.find((candidate) => { return candidate.part === "composers"; }).right, null);
    assert.equal(wrongGame.parts.find((candidate) => { return candidate.part === "game"; }).right, false);
  }
});

await check("composers can't go over the track's number, twice, or be made up", () => {
  const { session } = sessionOn(buildContext(mixedFiles, TRACKS, SEEDS[2]), SEEDS[2]);
  const question = session.state.questions[0];
  const wrong = wrongComposers(question);
  assert.ok(!session.act({ lock: true }), "nothing answered yet");
  assert.ok(!session.act({ composer: "nobody", on: true }));
  assert.ok(!session.act({ composer: "toString", on: true }));
  assert.ok(!session.act({ composer: wrong[0], on: false }), "not picked");
  assert.ok(!session.act({ composer: wrong[0], on: 1 }));
  assert.ok(!session.act({ composer: wrong[0], on: true, extra: true }));
  for (let index = 0; index < question.composers.length; index += 1) {
    assert.ok(session.act({ composer: wrong[index], on: true }));
    assert.ok(!session.act({ composer: wrong[index], on: true }), "picked already");
  }
  assert.ok(!session.act({ composer: question.composers[0], on: true }), "full");
  assert.ok(session.act({ composer: wrong[0], on: false }));
  assert.ok(session.act({ composer: question.composers[0], on: true }));
  assert.ok(session.act({ lock: true }));
  assert.ok(!session.act({ composer: question.composers[0], on: false }), "locked in");
  assert.ok(!session.act({ pick: "year", i: 0 }), "locked in");
  assert.ok(!session.undo());
  assert.ok(session.act({ next: true }));
  assert.deepEqual(session.state.picks, { song: null, game: null, release: null, year: null, composers: [], places: [] });
});

await check("picks outside a part's options are refused", () => {
  const { session } = sessionOn(buildContext(destinyTwoFiles, TRACKS, SEEDS[2]), SEEDS[2]);
  for (const action of [{ pick: "game", i: 0 }, { pick: "composers", i: 0 }, { pick: "release", i: 4 }, { pick: "release", i: -1 }, { pick: "year" }, { pick: "title", i: 0 }, { next: true }, null, []]) {
    assert.ok(!session.act(action), JSON.stringify(action));
  }
  assert.ok(session.act({ pick: "year", i: 3 }));
  assert.ok(session.act({ pick: "year", i: null }));
  assert.ok(!session.act({ lock: true }));
});

await check("years are shown in order, and the games as Destiny 1 then Destiny 2", () => {
  for (const seed of SEEDS) {
    for (const question of sessionOn(buildContext(mixedFiles, TRACKS, seed), seed).session.state.questions) {
      if (question.year === null) {
        assert.equal(question.answerYear, null);
      } else {
        assert.deepEqual(question.year.o, question.year.o.slice().sort());
        assert.equal(question.year.o[question.year.k], question.answerYear);
      }
      assert.deepEqual(question.game.o, ["d1", "d2"]);
      assert.equal(question.game.o[question.game.k], question.answerRelease.game);
      assert.equal(question.release.o[question.release.k], question.answerRelease.slug);
    }
  }
});

await check("a release without a year: the year isn't asked, and that gives nothing away", () => {
  const files = filesOf().filter((file) => { return !file.track_id.startsWith("music-of-the-spheres") || /-0[68]$/.test(file.track_id); });
  let isAnswerCount = 0;
  let isDecoyCount = 0;
  let datedCount = 0;
  for (let index = 0; index < 400; index += 1) {
    const seed = { text: `undated ${index}` };
    const context = buildContext(files, TRACKS, seed);
    assert.equal(context.p, 5, "a page from before asks for a reload");
    for (const question of context.q) {
      if (question.r[0] === "music-of-the-spheres") {
        isAnswerCount += 1;
        assert.equal(question.y, null);
        assert.ok(!question.r.includes("destiny"), "Destiny has the same recordings");
      } else if (question.y === null) {
        isDecoyCount += 1;
        assert.ok(question.r.includes("music-of-the-spheres"));
      } else {
        datedCount += 1;
      }
    }
  }
  assert.ok(isAnswerCount > 10 && isDecoyCount > isAnswerCount * 3, `${isAnswerCount} answers, ${isDecoyCount} wrong answers`);
  assert.ok(datedCount > isDecoyCount * 2, "most questions still ask for the year");

  // Played through: the points of the year go to the rest.
  const onlyThese = [...filesOf(["music-of-the-spheres"]), ...filesOf(["forsaken"]).slice(0, 3)];
  const { session, clock } = sessionOn(buildContext(onlyThese, TRACKS, SEEDS[0]), SEEDS[0]);
  let sawUndated = false;
  while (!session.over) {
    const question = session.state.questions[session.state.answers.length];
    if (question.answerRelease.slug === "music-of-the-spheres") {
      sawUndated = true;
      assert.deepEqual(partsOf(question).filter((part) => { return part !== "places"; }), ["song", "game", "release", "composers"]);
      assert.ok(!session.act({ pick: "year", i: 0 }));
    }
    for (const action of rightActions(question)) {
      clock.now += 900;
      assert.ok(session.act(action));
    }
    session.act({ lock: true });
    assert.equal(soundtrack.turnOutcome(session.state, session.state.answers.length - 1).base, 1000);
    const board = boardHtml(session.state, { replay: true });
    assert.ok(!board.includes("null") && !board.includes("undefined"));
    if (!session.over) {
      clock.now += 900;
      assert.ok(session.act({ next: true }));
    }
  }
  assert.ok(sawUndated);
});

await check("the title is picked from every song there is, and a shared title is right", () => {
  const { session } = sessionOn(buildContext(destinyTwoFiles, TRACKS, SEEDS[4]), SEEDS[4]);
  const question = session.state.questions[0];
  const songs = pickableSongs(question.added);
  assert.equal(new Set(songs.map((song) => { return song.title.toLowerCase(); })).size, songs.length, "every title once");
  for (const track of TRACKS) {
    assert.ok(songs.some((song) => { return song.title.toLowerCase() === track.title.toLowerCase() || answerKey(song.title) === answerKey(track.title); }), track.title);
  }
  const wrong = songs.find((song) => { return answerKey(song.title) !== answerKey(question.title); });
  for (const action of [{ song: "no-such-song" }, { song: "toString" }, { song: 3 }, { song: undefined }, { song: wrong.id, i: 0 }, { pick: "song", i: 0 }]) {
    assert.ok(!session.act(action), JSON.stringify(action));
  }
  assert.ok(session.act({ song: wrong.id }));
  assert.ok(boardHtml(session.state, { replay: true }).includes("Song title"));
  assert.ok(session.act({ song: null }));
  assert.ok(!session.act({ lock: true }), "nothing answered");
  assert.ok(session.act({ song: question.trackId }), "a new title takes the place of the old one");
  assert.ok(session.act({ lock: true }));
  assert.equal(marking(question, session.state.answers[0]).parts[0].right, true);
  assert.equal(marking(question, { ...session.state.answers[0], song: wrong.id }).parts[0].right, false);
  // Two songs by the same name: either one is right.
  const twins = TRACKS.map((track) => {
    return [track, TRACKS.find((other) => { return other.id !== track.id && answerKey(other.title) === answerKey(track.title); })];
  }).find((pair) => { return pair[1] !== undefined; });
  assert.ok(twins !== undefined);
  const twinQuestion = { ...question, trackId: twins[0].id, title: twins[0].title };
  assert.equal(marking(twinQuestion, { song: twins[1].id, game: null, release: null, year: null, composers: [], places: [] }).parts[0].right, true);
});

await check("games from before the title was asked still play, for the same points", () => {
  for (const pointsVersion of [1, 2, 3]) {
    const context = { ...buildContext(mixedFiles, TRACKS, SEEDS[0]), p: pointsVersion };
    context.q = context.q.map((question) => {
      return { ...question };
    });
    delete context.s;
    for (const question of context.q) {
      delete question.l;
    }
    const { session } = sessionOn(context, SEEDS[0]);
    const question = session.state.questions.find((candidate) => { return candidate.year !== null; });
    assert.deepEqual(partsOf(question), ["game", "release", "year", "composers"]);
    assert.deepEqual(worthOf(question), { game: 150, release: 350, year: 200, composers: 300 });
    // As it was stored then: no song among the picks at all.
    assert.equal(marking(question, { song: null, game: question.game.k, release: question.release.k, year: null, composers: [], places: [] }).base, 500);
    assert.ok(!session.act({ song: question.trackId }));
    assert.ok(!boardHtml(session.state, { replay: true }).includes("Song title"));
  }
});

await check("where it plays: a list like the composers', asked only when we're sure", () => {
  const names = PLACES.map((place) => { return place.name; });
  assert.equal(new Set(names).size, names.length);
  for (const { places } of Object.values(TRACK_PLACES)) {
    for (const place of places) {
      assert.ok(names.includes(place), `${place} can be picked`);
    }
  }
  // Nothing a player types may lead to two places.
  const keys = PLACES.flatMap((place) => { return [place.name, ...place.aliases].map(answerKey); });
  assert.equal(new Set(keys).size, keys.length);
  let found = null;
  for (const seed of SEEDS) {
    const { session } = sessionOn(buildContext(mixedFiles, TRACKS, seed), seed);
    const question = session.state.questions[0];
    if (question.places === null) {
      assert.ok(!partsOf(question).includes("places"));
      assert.ok(!session.act({ place: "Orbit", on: true }), "not asked");
      assert.ok(!boardHtml(session.state, { replay: true }).includes("Where it plays"));
    } else if (question.places.length === 2) {
      found = session;
    }
  }
  const question = found.state.questions[0];
  const wrong = names.find((name) => { return !question.places.includes(name); });
  for (const action of [{ place: "Narnia", on: true }, { place: 3, on: true }, { place: "Orbit" }, { place: wrong, on: false }, { place: wrong, on: true, i: 1 }]) {
    assert.ok(!found.act(action), JSON.stringify(action));
  }
  assert.ok(found.act({ place: question.places[1], on: true }));
  assert.ok(!found.act({ place: question.places[1], on: true }), "twice");
  assert.ok(found.act({ place: wrong, on: true }));
  assert.ok(!found.act({ place: question.places[0], on: true }), "full");
  assert.equal(soundtrack.describeAction({ place: wrong, on: true }, found.state), `added ${wrong}`);
  assert.ok(found.act({ lock: true }));
  const part = marking(question, found.state.answers[0]).parts.find((candidate) => { return candidate.part === "places"; });
  assert.equal(part.right, 1);
  assert.equal(part.total, 2);
  assert.equal(part.earned, Math.floor(worthOf(question).places / 2), "a wrong place costs nothing");
  assert.ok(boardHtml(found.state, { replay: true }).includes(`Where it plays: `));
});

await check("damaged contexts are refused", () => {
  const good = buildContext(mixedFiles, TRACKS, SEEDS[0]);
  // Changes one thing in a copy of the good context and expects a refusal.
  function refuses(name, damage) {
    const damaged = JSON.parse(JSON.stringify(good));
    damage(damaged, damaged.q[0]);
    assert.throws(() => { return sessionOn(damaged, SEEDS[0]); }, Error, name);
  }
  sessionOn(good, SEEDS[0]);
  assert.throws(() => { return sessionOn({}, SEEDS[0]); });
  refuses("version", (context) => { context.v = 2; });
  refuses("points version", (context) => { context.p = 6; });
  refuses("song flag", (context) => { context.s = "yes"; });
  refuses("no game flag", (context) => { delete context.g; });
  refuses("no questions", (context) => { context.q = []; });
  refuses("too many questions", (context) => { context.q = Array.from({ length: 31 }, () => { return context.q[0]; }); });
  refuses("null question", (context) => { context.q[0] = null; });
  refuses("no title", (context, question) => { question.t = ""; });
  refuses("bad clip", (context, question) => { question.c = "/api/anything"; });
  refuses("unknown release", (context, question) => { question.r[1] = "nowhere"; });
  refuses("release twice", (context, question) => { question.r[1] = question.r[0]; });
  refuses("three releases", (context, question) => { question.r.pop(); });
  refuses("year twice", (context, question) => { question.y[1] = question.y[0]; });
  refuses("year as text", (context, question) => { question.y[1] = "2019"; });
  refuses("no places", (context, question) => { question.l = []; });
  refuses("place twice", (context, question) => { question.l = ["Orbit", "Orbit"]; });
  refuses("unknown place", (context, question) => { question.l = ["Narnia"]; });
  refuses("no composers", (context, question) => { question.m = []; });
  refuses("composer twice", (context, question) => { question.m = ["salvatori", "salvatori"]; });
  refuses("unknown composer", (context, question) => { question.m = ["nobody"]; });
});

await check("mapClips changes only the clips and leaves the original alone", () => {
  const context = buildContext(mixedFiles, TRACKS, SEEDS[0]);
  const copy = JSON.parse(JSON.stringify(context));
  const mapped = soundtrack.mapClips(context, (reference) => { return `x${reference}`; });
  assert.deepEqual(context, copy);
  assert.equal(mapped.q[0].c, `x${context.q[0].c}`);
  assert.deepEqual(soundtrack.mapClips(mapped, (reference) => { return reference.slice(1); }), context);
  assert.deepEqual(soundtrack.mapClips({ v: 1 }, String), { v: 1 });
  assert.equal(soundtrack.mapClips(null, String), null);
});

await check("replay captions and frames cover every action", () => {
  // A game whose first question asks everything.
  const seed = SEEDS.find((candidate) => { const first = buildContext(mixedFiles, TRACKS, candidate).q[0]; return first.y !== null && first.l !== null; });
  const { session } = sessionOn(buildContext(mixedFiles, TRACKS, seed), seed);
  const question = session.state.questions[0];
  assert.equal(soundtrack.describeAction({ pick: "year", i: 0 }, session.state), `year: ${question.year.o[0]}`);
  assert.equal(soundtrack.describeAction({ song: question.trackId }, session.state), `song title: ${question.title}`);
  assert.equal(soundtrack.describeAction({ song: null }, session.state), "took the song title off");
  assert.equal(soundtrack.describeAction({ pick: "game", i: 1 }, session.state), "game: Destiny 2");
  assert.equal(soundtrack.describeAction({ pick: "game", i: null }, session.state), "cleared the game pick");
  assert.equal(soundtrack.describeAction({ composer: "lewin", on: true }, session.state), "added Skye Lewin");
  assert.equal(soundtrack.describeAction({ composer: "lewin", on: false }, session.state), "took off Skye Lewin");
  assert.ok(boardHtml(session.state, { replay: true }).includes("Track 1 of 10"));
  session.act({ composer: question.composers[0], on: true });
  assert.equal(soundtrack.describeAction({ lock: true }, session.state), "locked in 1 of 6");
  session.act({ lock: true });
  const frame = boardHtml(session.state, { replay: true });
  assert.ok(frame.includes(`1 of ${question.composers.length}, +`));
  assert.ok(frame.includes("It was"));
  assert.equal(composerNamesText(["salvatori"]), "Michael Salvatori");
  assert.equal(composerNamesText(["salvatori", "lewin", "mosser"]), "Michael Salvatori, Skye Lewin and Josh Mosser");
});

// A made-up list of additions: a release with twelve songs by a new composer,
// that composer on a song we have, a guest who gets a credit, somebody and
// something no song uses, and a song that points at nothing.
const ADDITIONS = {
  composers: [{ id: "jane-doe", name: "Jane <b>Doe" }, { id: "unused", name: "Nobody Uses" }, { id: "lewin", name: "Not Skye" }],
  releases: [{ slug: "renegades", name: "Renegades", game: "d2", year: 2027 }, { slug: "empty", name: "Empty", game: "d2", year: 2021 }],
  tracks: [
    ...Array.from({ length: 12 }, (unused, index) => {
      return { id: `x-renegades-${index}`, release: "renegades", disc: 1, number: null, title: `Song ${index}`, composers: ["jane-doe", "lewin"], seconds: 100 };
    }),
    { id: "x-lost", release: "nowhere", disc: 1, number: 1, title: "Lost", composers: ["lewin"], seconds: 100 },
  ],
  credits: [{ track_id: "destiny-2-01", composer: "jane-doe" }, { track_id: "destiny-2-01", composer: "anna" }, { track_id: "gone", composer: "lewin" }],
};

await check("additions join the list, and what no song uses stays out", () => {
  const catalogue = mergedCatalogue(ADDITIONS);
  assert.equal(catalogue.tracks.length, TRACKS.length + 12);
  assert.deepEqual(catalogue.added.composers.map((composer) => { return composer.id; }), ["jane-doe", "anna"]);
  assert.deepEqual(catalogue.added.releases.map((release) => { return release.slug; }), ["renegades"]);
  const credited = catalogue.tracks.find((track) => { return track.id === "destiny-2-01"; });
  const shipped = TRACKS.find((track) => { return track.id === "destiny-2-01"; });
  assert.deepEqual(credited.composers, [...shipped.composers, "jane-doe", "anna"]);
  const plain = mergedCatalogue(NO_ADDITIONS);
  assert.deepEqual(plain.tracks, TRACKS);
  for (const seed of SEEDS) {
    assert.deepEqual(buildContext(mixedFiles, plain.tracks, seed, plain.added), buildContext(mixedFiles, TRACKS, seed), "nothing added, nothing changed");
  }
});

await check("a game with additions plays, carries their names, and gives nothing away", () => {
  const catalogue = mergedCatalogue(ADDITIONS);
  const addedFiles = catalogue.tracks.filter((track) => { return track.release === "renegades"; }).map(fileOf);
  let sawAnswer = false;
  for (const seed of SEEDS) {
    const context = JSON.parse(JSON.stringify(buildContext([...addedFiles, ...destinyTwoFiles], catalogue.tracks, seed, catalogue.added)));
    assert.deepEqual(context.x.m.map((entry) => { return entry[0]; }).sort(), ["anna", "jane-doe"], "always everybody, whoever is in the game");
    const { session, clock } = sessionOn(context, seed);
    const names = pickableComposers(session.state.questions[0].added).map((entry) => { return entry.name; });
    assert.ok(names.includes("Jane <b>Doe") && names.includes("Amelie Anna"));
    assert.equal(context.x.t.length, 12, "always every added song");
    assert.ok(pickableSongs(session.state.questions[0].added).some((song) => { return song.title === "Song 11"; }));
    assert.equal(new Set(names).size, names.length);
    while (!session.over) {
      const question = session.state.questions[session.state.answers.length];
      for (const action of rightActions(question)) {
        clock.now += 900;
        assert.ok(session.act(action), JSON.stringify(action));
        assert.ok(!soundtrack.describeAction(action, session.state).includes("undefined"));
      }
      clock.now += 900;
      session.act({ lock: true });
      assert.equal(soundtrack.turnOutcome(session.state, session.state.answers.length - 1).base, 1000);
      if (question.answerRelease.slug === "renegades") {
        sawAnswer = true;
        const board = boardHtml(session.state, { replay: true });
        assert.ok(board.includes("Renegades") && board.includes("Jane &lt;b&gt;Doe") && !board.includes("Jane <b>Doe"));
        assert.ok(board.includes("st-no-cover") && !board.includes("data-picture"));
      }
      if (!session.over) {
        clock.now += 900;
        assert.ok(session.act({ next: true }));
      }
    }
    const { result } = judge(soundtrack, seed, context, session.log, clock.now + 500);
    assert.equal(result.score, session.localResult().score);
  }
  assert.ok(sawAnswer);
});

await check("an added release of any year and game can be the answer", () => {
  for (const gameId of ["d1", "d2"]) {
    for (let year = FIRST_YEARS[gameId]; year <= 2030; year += 1) {
      const catalogue = mergedCatalogue({ ...ADDITIONS, releases: [{ slug: "renegades", name: "Renegades", game: gameId, year: year }] });
      const addedFiles = catalogue.tracks.filter((track) => { return track.release === "renegades"; }).map(fileOf);
      for (const files of [addedFiles, [...addedFiles, ...mixedFiles], [...addedFiles, ...destinyTwoFiles]]) {
        for (const seed of SEEDS) {
          const context = buildContext(files, catalogue.tracks, seed, catalogue.added);
          assert.notEqual(context, null, `${gameId} ${year}`);
          sessionOn(context, seed);
        }
      }
    }
  }
});

await check("an added release without a year can be the answer too", () => {
  for (const gameId of ["d1", "d2"]) {
    const catalogue = mergedCatalogue({ ...ADDITIONS, releases: [{ slug: "renegades", name: "Renegades", game: gameId, year: null }] });
    const addedFiles = catalogue.tracks.filter((track) => { return track.release === "renegades"; }).map(fileOf);
    for (const files of [[...addedFiles, ...mixedFiles], [...addedFiles, ...destinyTwoFiles]]) {
      for (const seed of SEEDS) {
        const context = buildContext(files, catalogue.tracks, seed, catalogue.added);
        sessionOn(context, seed);
        for (const question of context.q) {
          assert.equal(question.y === null, question.r.includes("renegades") || question.r.includes("music-of-the-spheres"));
        }
      }
    }
  }
});

await check("damaged additions are refused, and many stay small", () => {
  const composers = Array.from({ length: 200 }, (unused, index) => { return { id: `person-${index}`, name: `Person ${index} ${"x".repeat(45)}` }; });
  const catalogue = mergedCatalogue({
    ...NO_ADDITIONS,
    composers: composers,
    credits: composers.map((composer, index) => { return { track_id: TRACKS[index].id, composer: composer.id }; }),
  });
  for (const seed of SEEDS) {
    const context = buildContext(mixedFiles, catalogue.tracks, seed, catalogue.added);
    assert.equal(context.x.m.length, 60);
    sessionOn(context, seed);
    const withTokens = soundtrack.mapClips(context, () => { return `~${"A".repeat(120)}`; });
    assert.ok(JSON.stringify(withTokens).length < 20000, "the most the server takes");
  }
  const good = buildContext(mixedFiles, catalogue.tracks, SEEDS[0], catalogue.added);
  const damages = [{ m: [], r: [], t: [["a"]] }, { m: [], r: [], t: "x" }, null, [], {}, { m: [], r: null }, { m: [["a"]], r: [] }, { m: [["A B", "x"]], r: [] }, { m: [["a", "x".repeat(81)]], r: [] }, { m: [], r: [["a", "b", "d3"]] }, { m: [], r: [] }];
  for (const damage of damages) {
    assert.throws(() => { return sessionOn({ ...good, x: damage, q: good.q.map((question) => { return { ...question, m: ["person-1"] }; }) }, SEEDS[0]); }, Error, JSON.stringify(damage));
  }
});

await check("many added songs stay small, and this game's are always there", () => {
  const tracks = Array.from({ length: 300 }, (unused, index) => {
    return { id: `x-long-${index}-${"y".repeat(50)}`, release: "forsaken", disc: 1, number: null, title: `Song ${index} ${"z".repeat(100)}`, composers: ["lewin"], seconds: 100 };
  });
  const catalogue = mergedCatalogue({ ...NO_ADDITIONS, tracks: tracks });
  for (const seed of SEEDS) {
    const context = buildContext(tracks.map(fileOf), catalogue.tracks, seed, catalogue.added);
    const brought = context.x.t.map((entry) => { return entry[0]; });
    assert.ok(context.q.every((question) => { return brought.includes(question.i); }));
    assert.ok(JSON.stringify(soundtrack.mapClips(context, () => { return `~${"A".repeat(120)}`; })).length < 20000);
  }
});

await check("a fresh seed has the game's code", () => {
  assert.ok(newSeed(soundtrack.code).text.startsWith("ST-"));
});

console.log(`\n${checkCount} checks passed.`);
