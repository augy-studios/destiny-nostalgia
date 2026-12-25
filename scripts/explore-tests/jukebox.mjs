// The jukebox of a map: one bit of a song for every visit, louder close by, and
// the place's own music makes room for it.
import assert from "node:assert/strict";
import { createJukebox, distanceTo, GONE_METRES, loudnessAt, NEAR_METRES } from "../../main-site/js/explore/jukebox.js";

const MAP = { jukebox: { at: [10, 1, -5], song: "/song.mp3" } };
const SETTINGS = { game_sound: true, game_music: true, music_volume: 0.5 };

// An orb this many metres from the jukebox.
function orbAt(metres) {
  return { x: 10 + metres, y: 1, z: -5 };
}

// A jukebox with an element and a context that only note what is asked of them.
function makeJukebox(settings = SETTINGS) {
  const listeners = {};
  const notes = { plays: 0, isClosed: false, loudness: [], contexts: 0 };
  const element = {
    paused: true,
    currentTime: 0,
    src: "",
    addEventListener(name, run) {
      listeners[name] = run;
    },
    removeAttribute() {},
    pause() {
      element.paused = true;
    },
    play() {
      notes.plays += 1;
      element.paused = false;
      return Promise.resolve();
    },
  };
  const level = {
    gain: {
      value: 0,
      cancelScheduledValues() {},
      setValueAtTime() {},
      linearRampToValueAtTime(value) {
        level.gain.value = value;
      },
    },
    connect() {},
  };
  const context = {
    state: "running",
    currentTime: 0,
    createGain() {
      return level;
    },
    createMediaElementSource() {
      return {
        connect() {},
      };
    },
    async close() {
      notes.isClosed = true;
    },
  };
  const jukebox = createJukebox(settings, (share) => {
    notes.loudness.push(share);
  }, {
    createContext() {
      notes.contexts += 1;
      return context;
    },
    createElement() {
      return element;
    },
  });
  return { jukebox, element, level, notes, listeners };
}

export function testLoudnessByDistance() {
  assert.equal(loudnessAt(0), 1);
  assert.equal(loudnessAt(GONE_METRES), 0);
  assert.equal(loudnessAt(500), 0);
  assert.ok(loudnessAt(NEAR_METRES) > 0.2, "clearly heard as it starts");
  let before = 1;
  for (let distance = 0; distance < 30; distance += 0.5) {
    assert.ok(loudnessAt(distance) <= before, "never louder further off");
    before = loudnessAt(distance);
  }
  assert.equal(distanceTo(MAP.jukebox, orbAt(3)), 3);
}

export function testOneSongForEveryVisit() {
  const { jukebox, element, level, notes, listeners } = makeJukebox();
  jukebox.enter(MAP);
  jukebox.listen(orbAt(15));
  assert.equal(notes.plays, 0, "nothing from afar");
  jukebox.listen(orbAt(4));
  assert.equal(notes.plays, 1, "it starts close by");
  assert.ok(level.gain.value > 0 && level.gain.value <= SETTINGS.music_volume);
  const loudness = notes.loudness.at(-1);
  jukebox.listen(orbAt(12));
  assert.ok(notes.loudness.at(-1) < loudness, "softer further off");
  assert.equal(element.paused, false, "but it plays on");
  jukebox.listen(orbAt(3));
  element.paused = true;
  listeners.ended();
  assert.equal(notes.loudness.at(-1), 0, "the place's music comes back");
  jukebox.listen(orbAt(3));
  jukebox.listen(orbAt(12));
  jukebox.listen(orbAt(3));
  assert.equal(notes.plays, 1, "not again while the orb stays about");
  jukebox.listen(orbAt(GONE_METRES + 1));
  jukebox.listen(orbAt(3));
  assert.equal(notes.plays, 2, "again on the next visit");
  jukebox.listen(orbAt(GONE_METRES + 1));
  assert.equal(element.paused, true, "leaving stops it");
  assert.equal(notes.loudness.at(-1), 0);
}

export function testSwitches() {
  for (const off of [{ game_sound: false }, { game_music: false }]) {
    const { jukebox, notes } = makeJukebox({ ...SETTINGS, ...off });
    jukebox.enter(MAP);
    jukebox.unlock();
    jukebox.listen(orbAt(1));
    assert.equal(notes.plays, 0);
    assert.equal(notes.contexts, 0, "and no audio is made for it");
  }
  const { jukebox, element, notes } = makeJukebox();
  jukebox.enter(MAP);
  jukebox.listen(orbAt(1));
  jukebox.update({ ...SETTINGS, game_music: false });
  assert.equal(element.paused, true, "music off stops it");
  assert.equal(notes.loudness.at(-1), 0);
  jukebox.update(SETTINGS);
  jukebox.listen(orbAt(1));
  assert.equal(element.paused, false, "and on again brings it back");
  jukebox.leave();
  assert.equal(element.paused, true, "leaving the map stops it");
  jukebox.dispose();
  assert.equal(notes.isClosed, true);
}

export function testMapsWithoutOne() {
  const { jukebox, notes } = makeJukebox();
  jukebox.enter({});
  jukebox.unlock();
  jukebox.listen(orbAt(0));
  assert.equal(notes.contexts, 0);
  assert.deepEqual(notes.loudness, []);
}

// A browser that doesn't let it play yet: the music goes on, and a press helps.
export function testWaitsForAPress() {
  const { jukebox, element, notes } = makeJukebox();
  jukebox.enter(MAP);
  const reallyPlay = element.play;
  element.play = () => {
    return Promise.reject(new Error("not allowed"));
  };
  jukebox.listen(orbAt(2));
  assert.deepEqual(notes.loudness, [], "the other music makes no room for silence");
  element.play = reallyPlay;
  jukebox.unlock();
  jukebox.listen(orbAt(2));
  assert.equal(notes.plays, 1);
  assert.ok(notes.loudness.at(-1) > 0.9);
}
