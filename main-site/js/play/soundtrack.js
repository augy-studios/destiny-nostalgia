// The Soundtrack game's play screen (see js/play/host.js). The rules and the
// HTML of the options, the chips and the answer are in js/games/soundtrack.js;
// this adds the music player, the name boxes, the speed meter
// and the Lock in and Next buttons. The bar over the board and most of the
// styles are Flavour Text's (ft-).
//
// The screen is made of pieces that are redrawn after every pick, and ones that
// are put on the page once and stay: the player (so the music carries on) and
// the name boxes (so they keep their focus, and a phone its keyboard).

import { escapeHtml, hydrateIcons, isInSight } from "../ui.js";
import { getSettings, onSettingsChange, saveSettings } from "../settings.js";
import { turnSpeed } from "../engine/rules.js";
import { shownIndex, showBoardPictures } from "../games/flavour-core.js";
import { answerKey, answerWords, suggest } from "../games/destinillion-names.js";
import { CLIP_SECONDS } from "../games/soundtrack-clips.js";
import { PLACES } from "../games/soundtrack-places.js";
import {
  albumName,
  clipButtonHtml,
  fullWorth,
  LIST_ACTIONS,
  LIST_PARTS,
  listChipsHtml,
  marking,
  originOf,
  PART_LABELS,
  PARTS,
  partsOf,
  partStatusHtml,
  pickCountOf,
  pickPartsHtml,
  pickableComposers,
  pickableSongs,
  resultOf,
  revealHtml,
  songChipsHtml,
  worthOf,
} from "../games/soundtrack.js";
import { mountNameCombo } from "./name-combo.js";
import { canSetVolume, createClipStore } from "./soundtrack-audio.js";
import { QUICK_POINT, rulesSectionsHtml } from "./rules-html.js";

// The length of the player's progress ring (2 x pi x its radius of 46).
const RING_LENGTH = 289;
// The longest the first track waits for its music before its clock starts
// anyway. The server allows a gap of 30 seconds in all.
const LONGEST_FIRST_WAIT_MILLISECONDS = 8000;

// The "How to play" text.
export function rulesHtml() {
  const points = fullWorth();
  return rulesSectionsHtml([
    {
      points: [
        `You hear ${CLIP_SECONDS} seconds of a Destiny soundtrack. What is it? Turn your sound up!`,
        "Play it again as many times as you like.",
        "Answer one part or all of them, then press <strong>Lock in</strong>.",
        "<strong>Wrong answers never cost you points</strong>, so have a guess.",
      ],
    },
    {
      title: "What you're guessing",
      points: [
        `<strong>${PART_LABELS.song}</strong>: start typing and pick it from the list, ${points.song} points`,
        `<strong>${PART_LABELS.game}</strong>: Destiny 1 or 2, ${points.game} points`,
        `<strong>${PART_LABELS.release}</strong>: the soundtrack album it's on, ${points.release} points`,
        `<strong>${PART_LABELS.year}</strong>: it can be a bit later than the DLC, ${points.year} points`,
        `<strong>${PART_LABELS.places}</strong>: a planet, a raid, Orbit and so on, ${points.places} points shared between them. We skip this one when nobody's sure`,
        `<strong>${PART_LABELS.composers}</strong>: we'll say how many you can pick, ${points.composers} points shared between them`,
      ],
    },
    {
      title: "Points",
      points: [QUICK_POINT, "There are ten tracks, and the later ones are worth more."],
    },
  ]);
}

// ---------------------------------------------------------------------------
// The look back after a game
// ---------------------------------------------------------------------------

// The short headings of the look back's columns.
const SUMMARY_HEADINGS = { song: "Title", game: "Game", release: "Album", year: "Year", places: "Where", composers: "Composers" };

// The cell of the look back for one part of one track: not asked, skipped,
// right or wrong, or for the composers and places how many were right.
function summaryCellHtml(partResult) {
  if (partResult === undefined) {
    return `<td class="ft-cell is-none" title="Not asked">·</td>`;
  }
  if (partResult.right === null) {
    return `<td class="ft-cell is-skip" title="Skipped">–</td>`;
  }
  if (LIST_PARTS.includes(partResult.part)) {
    let cellClass = "is-right";
    if (partResult.right === 0) {
      cellClass = "is-wrong";
    }
    return `<td class="ft-cell ${cellClass}">${partResult.right} of ${partResult.total}</td>`;
  }
  if (partResult.right) {
    return `<td class="ft-cell is-right" title="Right"><span data-icon="check"></span><span class="visually-hidden">Right</span></td>`;
  }
  return `<td class="ft-cell is-wrong" title="Wrong"><span data-icon="x"></span><span class="visually-hidden">Wrong</span></td>`;
}

// The table over the score: one row for each track with a button to hear it
// again, a cell for each part and the track's base score.
export function summaryHtml(run) {
  const state = run.session.state;
  const rows = state.questions
    .map((question, turnIndex) => {
      const mark = marking(question, state.answers[turnIndex]);
      const cells = PARTS.map((part) => {
        return summaryCellHtml(resultOf(mark, part));
      }).join("");
      return `<tr><td>${clipButtonHtml(question, turnIndex)}</td><td><span class="ft-sum-name">${escapeHtml(question.title)}</span><span class="ft-sum-line">${escapeHtml(originOf(question).join(", "))}</span></td>${cells}<td class="num">${mark.base}</td></tr>`;
    })
    .join("");
  const headings = PARTS.map((part) => {
    return `<th class="ft-cell">${SUMMARY_HEADINGS[part]}</th>`;
  }).join("");
  return `
    <section class="panel">
      <h2 class="panel-head" id="st-summary-heading">The tracks</h2>
      <div class="panel-body">
        <div class="table-wrap" role="region" aria-labelledby="st-summary-heading" tabindex="0"><table class="data-table ft-summary">
          <thead><tr><th>Hear it</th><th>Track</th>${headings}<th class="num">Base</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
      </div>
    </section>`;
}

// ---------------------------------------------------------------------------
// The composers, the places and the songs' titles, for the name boxes
// ---------------------------------------------------------------------------

// A composer as the name box's matching reads one (js/games/destinillion-names.js):
// { name, aliases, keys }. The keys after the shown aliases have no alias
// text, so they match without being shown: they are the ends of the names, so
// that "Salvatori" finds Michael Salvatori.
function comboEntry(composer) {
  const aliases = composer.aliases.slice();
  const keys = [composer.name, ...composer.aliases].map(answerKey);
  for (const name of [composer.name, ...composer.aliases]) {
    const words = answerWords(name);
    for (let wordIndex = 1; wordIndex < words.length; wordIndex += 1) {
      const ending = words.slice(wordIndex).join("");
      if (ending.length >= 3) {
        aliases.push(null);
        keys.push(ending);
      }
    }
  }
  return { name: composer.name, aliases: aliases, keys: keys };
}

// What the box suggests from in a game: { entries, idsByName }, the entries in
// name order. added is what the game brought along besides the catalogue
// (question.added).
function composerChoices(added) {
  const composers = pickableComposers(added);
  const idsByName = new Map(
    composers.map((composer) => {
      return [composer.name, composer.id];
    }),
  );
  return { entries: composers.map(comboEntry), idsByName: idsByName };
}

// The same for the places a track can play in.
function placeChoices() {
  const idsByName = new Map(
    PLACES.map((place) => {
      return [place.name, place.name];
    }),
  );
  return { entries: PLACES.map(comboEntry), idsByName: idsByName };
}

// The same for the songs' titles. "Lullaby" finds Deep Stone Lullaby.
function songChoices(added) {
  const songs = pickableSongs(added);
  const idsByTitle = new Map(
    songs.map((song) => {
      return [song.title, song.id];
    }),
  );
  const entries = songs.map((song) => {
    return comboEntry({ name: song.title, aliases: [] });
  });
  return { entries: entries, idsByTitle: idsByTitle };
}

// The entries that fit some typed text, best first. The name box's own
// matching only knows the letters a to z, so a name in another alphabet is
// looked up here as it is written.
function entriesFitting(entries, typed, limit) {
  if (answerKey(typed) !== "" || typed.trim() === "") {
    return suggest(entries, typed, limit);
  }
  const plainText = (text) => {
    return text.normalize("NFC").trim().toLowerCase();
  };
  const wanted = plainText(typed);
  return entries
    .filter((entry) => {
      return plainText(entry.name).includes(wanted);
    })
    .map((entry) => {
      let level = "prefix";
      if (plainText(entry.name) === wanted) {
        level = "exact";
      }
      return { name: entry.name, alias: null, level: level };
    });
}

// What Enter means for some typed text: { name, isStrong }. It is sure of
// itself (isStrong) only for a full name or title, for an ending that is one
// entry's alone (a surname), or when just one entry fits: "Michael" fits two
// composers, and we would rather ask.
export function resolveName(entries, typed) {
  const matches = entriesFitting(entries, typed, entries.length);
  if (matches.length === 0) {
    return { name: null, isStrong: false };
  }
  const typedKey = answerKey(typed);
  const fullMatch = matches.find((match) => {
    return typedKey !== "" && answerKey(match.name) === typedKey;
  });
  if (fullMatch !== undefined) {
    return { name: fullMatch.name, isStrong: true };
  }
  const exactCount = matches.filter((match) => {
    return match.level === "exact";
  }).length;
  return { name: matches[0].name, isStrong: exactCount === 1 || matches.length === 1 };
}

// ---------------------------------------------------------------------------
// The player
// ---------------------------------------------------------------------------

// Whether an error from audio.play() means the browser wants a press first.
function isAutoplayBlocked(error) {
  return error !== null && typeof error === "object" && error.name === "NotAllowedError";
}

// Puts the player into element and returns its controls:
//   show(clip, shouldPlay)  a new track's clip; shouldPlay starts it as soon
//                           as it is here, when the browser lets it
//   whenSettled(run)        calls run once, as soon as the clip on show has
//                           loaded or failed to
//   preload(clip)           fetches the next track's clip ahead of time
//   toggle()                plays the clip from its start, or stops it
//   destroy()
// There is one audio element for the whole game: a browser that lets it play
// after the first press keeps letting it.
function mountPlayer(element) {
  element.innerHTML = `
    <button class="st-play" type="button">
      <svg class="st-ring" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <circle class="st-ring-track" cx="50" cy="50" r="46"></circle>
        <circle class="st-ring-fill" cx="50" cy="50" r="46" stroke-dasharray="${RING_LENGTH}" stroke-dashoffset="${RING_LENGTH}"></circle>
      </svg>
      <span class="st-play-icon"></span>
    </button>
    <div class="st-player-side">
      <p class="st-status"></p>
      <div class="st-problem" role="alert"></div>
      <label class="st-volume"><span data-icon="volume" aria-hidden="true"></span><span class="visually-hidden">Volume</span><input class="volume-slider" type="range" min="0" max="100" step="5"></label>
    </div>`;
  hydrateIcons(element);
  const playButton = element.querySelector(".st-play");
  const playIcon = element.querySelector(".st-play-icon");
  const ringFill = element.querySelector(".st-ring-fill");
  const statusText = element.querySelector(".st-status");
  const problemElement = element.querySelector(".st-problem");
  const volumeSlider = element.querySelector(".volume-slider");

  const store = createClipStore();
  const audio = new Audio();
  audio.preload = "auto";
  // "loading", "ready", "playing" or "error".
  let status = "loading";
  let currentClip = null;
  let nextClip = null;
  // Whether the clip should start by itself once it has loaded.
  let isPlayWanted = false;
  let hasPlayed = false;
  let frameRequest = null;
  let isAlive = true;
  // What to call once the clip on show has loaded or failed, or null.
  let onSettled = null;
  const hasVolume = canSetVolume();
  element.querySelector(".st-volume").hidden = !hasVolume;

  // How far the ring is filled, from 0 to 1.
  function paintRing(share) {
    ringFill.setAttribute("stroke-dashoffset", String(Math.round(RING_LENGTH * (1 - share))));
  }

  // Moves the ring along with the music while it plays.
  function followMusic() {
    if (status !== "playing") {
      return;
    }
    let length = audio.duration;
    if (!Number.isFinite(length) || length <= 0) {
      length = CLIP_SECONDS;
    }
    paintRing(Math.min(1, audio.currentTime / length));
    frameRequest = requestAnimationFrame(followMusic);
  }

  // The words beside the button when nothing is wrong.
  function statusWords() {
    if (status === "loading") {
      return "Getting the music ready.";
    }
    if (status === "error") {
      return "";
    }
    if (hasVolume && getSettings().game_volume === 0) {
      return "Your volume is all the way down.";
    }
    if (status === "playing") {
      return "Have a listen.";
    }
    if (hasPlayed) {
      return "Play it again as often as you like.";
    }
    return `Press play to hear ${CLIP_SECONDS} seconds of music.`;
  }

  // Shows the player as its status says.
  function paint() {
    let iconName = "play";
    let label = "Play the music";
    if (status === "playing") {
      iconName = "pause";
      label = "Stop the music";
    } else if (status === "error") {
      iconName = "refresh";
      label = "Try loading the music again";
    } else if (hasPlayed) {
      iconName = "replay";
      label = "Play the music again";
    }
    playIcon.innerHTML = `<span data-icon="${iconName}"></span>`;
    hydrateIcons(playIcon);
    playButton.setAttribute("aria-label", label);
    playButton.setAttribute("aria-busy", String(status === "loading"));
    element.classList.toggle("is-loading", status === "loading");
    statusText.textContent = statusWords();
    if (status !== "error") {
      problemElement.innerHTML = "";
      if (status !== "playing") {
        paintRing(0);
      }
    } else if (problemElement.innerHTML === "") {
      problemElement.innerHTML = `<p>The music didn't load. Check your connection and try again. You can still answer if you want to.</p><button class="btn btn-outline st-retry" type="button">Try again</button>`;
    }
  }

  function setStatus(newStatus) {
    status = newStatus;
    paint();
    tellSettled();
  }

  // Calls what whenSettled was given, once there is no more waiting to do.
  function tellSettled() {
    if (onSettled !== null && status !== "loading") {
      const run = onSettled;
      onSettled = null;
      run();
    }
  }

  // Shows the slider, and sets the element, as the saved volume says.
  function paintVolume() {
    const volume = getSettings().game_volume;
    const percent = Math.round(volume * 100);
    audio.volume = volume;
    volumeSlider.value = String(percent);
    volumeSlider.setAttribute("aria-valuetext", `${percent} percent`);
    statusText.textContent = statusWords();
  }

  // Stops the music and goes back to the clip's start.
  function stop() {
    isPlayWanted = false;
    audio.pause();
    if (status === "playing") {
      setStatus("ready");
    }
  }

  // Plays the loaded clip from its start. When the browser won't without a
  // press, the button simply waits for one.
  function playFromStart() {
    const clip = currentClip;
    isPlayWanted = false;
    if (audio.readyState > 0) {
      audio.currentTime = 0;
    }
    setStatus("playing");
    audio.play().then(
      () => {
        if (isAlive && clip === currentClip && status === "playing") {
          hasPlayed = true;
          cancelAnimationFrame(frameRequest);
          followMusic();
        }
      },
      (error) => {
        // A clip that was stopped or changed in the meantime is no problem.
        if (!isAlive || clip !== currentClip || status !== "playing") {
          return;
        }
        if (isAutoplayBlocked(error)) {
          setStatus("ready");
        } else {
          failed(clip);
        }
      },
    );
  }

  // The clip could not be fetched or played: forget it, so that Try again
  // fetches it afresh.
  function failed(clip) {
    if (!isAlive || clip !== currentClip) {
      return;
    }
    audio.pause();
    store.keepOnly([nextClip]);
    setStatus("error");
  }

  // Hands the clip's address to the audio element, and plays it if wanted.
  function useClip(url) {
    audio.src = url;
    setStatus("ready");
    if (isPlayWanted) {
      playFromStart();
    }
  }

  // Loads the current clip. One that is here already is used at once, inside
  // the press that asked for it, which is what a strict browser needs before
  // it lets music start.
  function loadCurrent() {
    const clip = currentClip;
    const readyUrl = store.urlOf(clip);
    if (readyUrl !== null) {
      useClip(readyUrl);
      return;
    }
    setStatus("loading");
    store.load(clip).then(
      (url) => {
        if (isAlive && clip === currentClip) {
          useClip(url);
        }
      },
      () => {
        failed(clip);
      },
    );
  }

  // What the big button does.
  function toggle() {
    if (status === "playing") {
      stop();
    } else if (status === "ready") {
      playFromStart();
    } else {
      isPlayWanted = true;
      if (status === "error") {
        loadCurrent();
      }
    }
  }

  audio.addEventListener("ended", () => {
    if (status === "playing") {
      setStatus("ready");
    }
  });
  audio.addEventListener("error", () => {
    // Letting go of a clip's address also counts as an error: not a real one.
    if (audio.hasAttribute("src") && status !== "loading") {
      failed(currentClip);
    }
  });
  playButton.addEventListener("click", toggle);
  problemElement.addEventListener("click", (event) => {
    if (event.target.closest(".st-retry") !== null) {
      playButton.focus({ preventScroll: true });
      toggle();
    }
  });
  volumeSlider.addEventListener("input", () => {
    saveSettings({ game_volume: Number(volumeSlider.value) / 100 });
  });
  const stopListening = onSettingsChange(paintVolume);

  // Music from a tab nobody is looking at is a nuisance.
  function onVisibilityChange() {
    if (document.hidden) {
      stop();
    }
  }
  document.addEventListener("visibilitychange", onVisibilityChange);
  paintVolume();
  paint();

  return {
    show(clip, shouldPlay) {
      stop();
      currentClip = clip;
      nextClip = null;
      store.keepOnly([clip]);
      hasPlayed = false;
      isPlayWanted = shouldPlay;
      loadCurrent();
    },
    whenSettled(run) {
      onSettled = run;
      tellSettled();
    },
    preload(clip) {
      nextClip = clip;
      store.load(clip).catch(() => {
        // It is asked for again when its turn comes.
      });
    },
    toggle: toggle,
    destroy() {
      isAlive = false;
      onSettled = null;
      status = "ready";
      cancelAnimationFrame(frameRequest);
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      store.keepOnly([]);
      stopListening();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    },
  };
}

// ---------------------------------------------------------------------------
// A list the player builds: the composers, or the places
// ---------------------------------------------------------------------------

// The words of each list part, which are all that tells them apart:
//   placeholder     in the empty box
//   empty, unknown  for a press on Add with nothing or nonsense in the box
//   onlyOne         over the box when the track has just one answer
//   onlyOneFull     once that one is picked
const LIST_WORDS = {
  composers: {
    placeholder: "Type a composer's name",
    empty: "Type a name first, or pick one from the list.",
    unknown: "We don't know a composer by that name. Try another spelling.",
    onlyOne: "This one has just one composer.",
    onlyOneFull: "This track only has one composer. Take your pick off if you want to swap it.",
  },
  places: {
    placeholder: "Type a place, like Orbit or Europa",
    empty: "Type a place first, or pick one from the list.",
    unknown: "We don't know that place. Try another spelling.",
    onlyOne: "We're after just one place for this one.",
    onlyOneFull: "This track only has one place. Take your pick off if you want to swap it.",
  },
};

// The HTML of a list part, for mountListPart to wire up.
function listPartHtml(part) {
  return `<section class="ft-part st-typed st-${part}" aria-labelledby="st-${part}-label">
          <div class="ft-part-head"><h3 class="field-label" id="st-${part}-label" tabindex="-1">${PART_LABELS[part]}</h3><span class="st-status-badge"></span></div>
          <p class="st-limit"></p>
          <div class="st-picked"></div>
          <div class="st-combo"></div>
          <p class="st-message" role="status"></p>
        </section>`;
}

// Wires a list part's section up and returns { paint(question, picks, mark),
// reset(), destroy() }. choices is { entries, idsByName }: what can be picked,
// the same for every track of the game. keepClear is what its suggestions
// should never cover.
function mountListPart(section, { part, choices, session, shownQuestion, shownPicks, keepClear }) {
  const words = LIST_WORDS[part];
  const actionKey = LIST_ACTIONS[part];
  const labelElement = section.querySelector("h3");
  const statusElement = section.querySelector(".st-status-badge");
  const limitText = section.querySelector(".st-limit");
  const chipsElement = section.querySelector(".st-picked");
  const comboElement = section.querySelector(".st-combo");
  const messageText = section.querySelector(".st-message");

  // How many the track really has, which is how many can be picked.
  function limitOf() {
    const answers = shownQuestion()[part];
    if (answers === null) {
      return 0;
    }
    return answers.length;
  }
  function isFull() {
    return shownPicks()[part].length >= limitOf();
  }

  // The entries that can still be picked: none once the list is full.
  function openEntries() {
    if (isFull()) {
      return [];
    }
    const picked = shownPicks()[part];
    return choices.entries.filter((entry) => {
      return !picked.includes(choices.idsByName.get(entry.name));
    });
  }

  // The suggestions for some typed text, or everything left for an empty box.
  function suggestOpen(entries, typed) {
    const candidates = openEntries();
    if (typed.trim() === "") {
      return candidates.map((entry) => {
        return { name: entry.name, alias: null };
      });
    }
    return entriesFitting(candidates, typed);
  }

  // What Enter means: looked up among the names still open first, then among
  // all of them, so a name that is already picked can be told apart from one
  // we don't know.
  function resolveTyped(entries, typed) {
    const found = resolveName(openEntries(), typed);
    if (found.name !== null) {
      return found;
    }
    return resolveName(entries, typed);
  }

  // The words for a full list.
  function fullMessage() {
    if (limitOf() === 1) {
      return words.onlyOneFull;
    }
    return `That's all ${limitOf()} picked. Take one off if you want to swap it.`;
  }

  // Takes a name from the box: a tapped suggestion, Enter or the Add button.
  function onSendName(name, typed, details) {
    if (!session.state.open || session.over) {
      return;
    }
    if (isFull()) {
      messageText.textContent = fullMessage();
      combo.shake("unknown");
      return;
    }
    if (typed.trim() === "" && name === "") {
      messageText.textContent = words.empty;
      return;
    }
    if (name === "") {
      messageText.textContent = words.unknown;
      combo.shake("unknown");
      return;
    }
    const value = choices.idsByName.get(name);
    if (shownPicks()[part].includes(value)) {
      messageText.textContent = `You've already picked ${name}.`;
      combo.shake("unknown");
      return;
    }
    if (!details.isStrong && combo.highlight(name)) {
      messageText.textContent = `Did you mean ${name}? Press Enter again if so, or pick another one from the list.`;
      return;
    }
    combo.clear();
    session.act({ [actionKey]: value, on: true });
    if (isFull()) {
      messageText.textContent = `${name} added. ${fullMessage()}`;
    } else {
      messageText.textContent = `${name} added.`;
    }
  }

  const combo = mountNameCombo(comboElement, {
    loadEntries: () => {
      return Promise.resolve(choices.entries);
    },
    suggest: suggestOpen,
    resolve: resolveTyped,
    onSend: onSendName,
    labelledBy: labelElement.id,
    placeholder: words.placeholder,
    sendLabel: "Add",
    hint: "Suggestions pop up as you type. Use the up and down arrows to pick one, then press Enter to add it. Clicking or tapping a suggestion adds it too.",
    suggestWhenEmpty: true,
    keepClear: () => {
      return keepClear;
    },
  });

  // A press on a chip takes that entry off again. The focus goes to the next
  // chip, or to the heading when none is left, and not to the box: that would
  // open a phone's keyboard.
  chipsElement.addEventListener("click", (event) => {
    const chip = event.target.closest("[data-remove]");
    if (chip === null) {
      return;
    }
    const chipIndex = [...chipsElement.querySelectorAll("[data-remove]")].indexOf(chip);
    const name = chip.textContent.trim();
    if (!session.act({ [actionKey]: chip.dataset.remove, on: false })) {
      return;
    }
    messageText.textContent = `${name} taken off.`;
    const chipsLeft = chipsElement.querySelectorAll("[data-remove]");
    if (chipsLeft.length > 0) {
      chipsLeft[Math.min(chipIndex, chipsLeft.length - 1)].focus({ preventScroll: true });
    } else {
      labelElement.focus({ preventScroll: true });
    }
  });

  return {
    // Draws the part around its name box, which is left alone.
    paint(question, picks, mark) {
      section.hidden = question[part] === null;
      if (question[part] === null) {
        return;
      }
      const limit = limitOf();
      statusElement.innerHTML = partStatusHtml(resultOf(mark, part), worthOf(question)[part]);
      let limitWords = `Pick up to ${limit}. You've picked ${picks[part].length} of ${limit}.`;
      if (limit === 1) {
        limitWords = words.onlyOne;
      }
      if (mark !== null) {
        limitWords = "";
      }
      limitText.textContent = limitWords;
      limitText.hidden = limitWords === "";
      chipsElement.innerHTML = listChipsHtml(part, question, picks, mark !== null, true);
      comboElement.hidden = mark !== null;
    },
    // Empties the box and the message under it, between tracks.
    reset() {
      combo.clear();
      messageText.textContent = "";
    },
    destroy() {
      combo.destroy();
    },
  };
}

// ---------------------------------------------------------------------------
// The screen
// ---------------------------------------------------------------------------

// Sets up the play screen: draws it into element and wires it. Returns
// { destroy() }, which stops the music and removes everything it added.
// `over` is called when the game ends and `done` when the player asks for
// their score.
export function play(element, run, { over, done }) {
  const { session, definition } = run;
  const shouldShowMeter = getSettings().show_timer !== false;
  let meterHiddenAttribute = " hidden";
  if (shouldShowMeter) {
    meterHiddenAttribute = "";
  }
  element.innerHTML = `
    <div class="ft st">
      <div class="ft-bar panel">
        <div class="ft-meter"${meterHiddenAttribute}>
          <span class="ft-meter-label"><span data-icon="timer"></span><span class="ft-meter-text">Speed ×1.50</span></span>
          <span class="ft-meter-track" aria-hidden="true"><span class="ft-meter-fill"></span><span class="ft-meter-mark"></span></span>
        </div>
        <button class="btn btn-primary ft-go" type="button"></button>
      </div>
      <div class="ft-board st-board">
        <p class="ft-count"><span class="st-count-track" tabindex="-1"></span><span class="ft-picked"></span></p>
        <section class="st-player" aria-label="The music"></section>
        <div class="st-answer"></div>
        <section class="ft-part st-typed st-song" aria-labelledby="st-song-label">
          <div class="ft-part-head"><h3 class="field-label" id="st-song-label" tabindex="-1">${PART_LABELS.song}</h3><span class="st-song-status"></span></div>
          <div class="st-picked st-song-picked"></div>
          <div class="st-combo st-song-combo"></div>
          <p class="st-message st-song-message" role="status"></p>
        </section>
        <div class="st-picks"></div>
        ${listPartHtml("places")}
        ${listPartHtml("composers")}
      </div>
      <p class="visually-hidden st-announce" role="status"></p>
    </div>`;
  hydrateIcons(element);
  const bar = element.querySelector(".ft-bar");
  const board = element.querySelector(".st-board");
  const goButton = element.querySelector(".ft-go");
  const meter = element.querySelector(".ft-meter");
  const meterText = element.querySelector(".ft-meter-text");
  const meterFill = element.querySelector(".ft-meter-fill");
  const trackCount = element.querySelector(".st-count-track");
  const pickedCount = element.querySelector(".ft-picked");
  const answerElement = element.querySelector(".st-answer");
  const picksElement = element.querySelector(".st-picks");
  const songSection = element.querySelector(".st-song");
  const songLabel = element.querySelector("#st-song-label");
  const songStatus = element.querySelector(".st-song-status");
  const songChips = element.querySelector(".st-song-picked");
  const songComboElement = element.querySelector(".st-song-combo");
  const songMessage = element.querySelector(".st-song-message");
  const announceText = element.querySelector(".st-announce");

  const player = mountPlayer(element.querySelector(".st-player"));

  // Whether the first track is still waiting for its music. Its questions are
  // out of sight and its clock hasn't started: a slow connection shouldn't
  // cost anybody points.
  let isWaiting = true;

  // ---- The composers and the places ----

  // The question on show, and the picks that go with it.
  function shownQuestion() {
    return session.state.questions[shownIndex(session.state)];
  }
  function shownPicks() {
    if (session.state.open) {
      return session.state.picks;
    }
    return session.state.answers[shownIndex(session.state)];
  }

  const composersPart = mountListPart(element.querySelector(".st-composers"), {
    part: "composers",
    choices: composerChoices(session.state.questions[0].added),
    session: session,
    shownQuestion: shownQuestion,
    shownPicks: shownPicks,
    keepClear: [bar],
  });
  const placesPart = mountListPart(element.querySelector(".st-places"), {
    part: "places",
    choices: placeChoices(),
    session: session,
    shownQuestion: shownQuestion,
    shownPicks: shownPicks,
    keepClear: [bar],
  });

  // ---- The song's title ----

  // The titles that can be picked, the same for every track of the game.
  const songs = songChoices(session.state.questions[0].added);

  // Takes a title from the box, as a list part takes a name. A new one takes the place of
  // the one picked before.
  function onSendTitle(title, typed, details) {
    if (!session.state.open || session.over) {
      return;
    }
    if (typed.trim() === "" && title === "") {
      songMessage.textContent = "Type a title first.";
      return;
    }
    if (title === "") {
      songMessage.textContent = "We don't know a song by that title. Try another spelling.";
      songCombo.shake("unknown");
      return;
    }
    if (!details.isStrong && songCombo.highlight(title)) {
      songMessage.textContent = `Did you mean ${title}? Press Enter again if so, or pick another one from the list.`;
      return;
    }
    const trackId = songs.idsByTitle.get(title);
    songCombo.clear();
    if (shownPicks().song === trackId) {
      songMessage.textContent = `You've already picked ${title}.`;
      return;
    }
    session.act({ song: trackId });
    songMessage.textContent = `${title} picked. Type another one if you want to swap it.`;
  }

  const songCombo = mountNameCombo(songComboElement, {
    loadEntries: () => {
      return Promise.resolve(songs.entries);
    },
    suggest: entriesFitting,
    resolve: resolveName,
    onSend: onSendTitle,
    labelledBy: "st-song-label",
    placeholder: "Type the song's title",
    sendLabel: "Pick",
    hint: "Suggestions pop up as you type. Use the up and down arrows to choose one, then press Enter to pick it. Clicking or tapping a suggestion picks it too.",
    keepClear: () => {
      return [bar];
    },
  });

  // Draws the title's part around its name box, which is left alone.
  function paintSong(question, picks, mark) {
    songSection.hidden = question.song === null;
    if (question.song === null) {
      return;
    }
    songStatus.innerHTML = partStatusHtml(resultOf(mark, "song"), worthOf(question).song);
    songChips.innerHTML = songChipsHtml(question, picks, mark !== null, true);
    songComboElement.hidden = mark !== null;
  }

  // A press on the picked title takes it off again.
  songChips.addEventListener("click", (event) => {
    if (event.target.closest("[data-remove-song]") === null || !session.act({ song: null })) {
      return;
    }
    songMessage.textContent = "Title taken off.";
    songLabel.focus({ preventScroll: true });
  });

  // ---- The rest of the board ----

  // Sets the big button to what pressing it would do now: lock in the
  // answers, go to the next track, or see the score.
  function paintGoButton() {
    const state = session.state;
    goButton.disabled = false;
    if (isWaiting) {
      goButton.innerHTML = `<span data-icon="timer"></span>Getting ready`;
      goButton.disabled = true;
    } else if (session.over) {
      goButton.innerHTML = `<span data-icon="trophy"></span>See your score`;
    } else if (!state.open) {
      goButton.innerHTML = `Next track<span data-icon="chevronRight"></span>`;
    } else {
      const count = pickCountOf(state.picks);
      let lockInText = "Answer at least one";
      if (count > 0) {
        lockInText = `Lock in ${count} of ${partsOf(shownQuestion()).length}`;
      }
      goButton.innerHTML = `<span data-icon="check"></span>${lockInText}`;
      goButton.disabled = count === 0;
    }
    hydrateIcons(goButton);
  }

  // Draws everything that changes with a pick. The player and the name boxes
  // stay as they are.
  function paint() {
    const state = session.state;
    const turnIndex = shownIndex(state);
    const question = shownQuestion();
    const picks = shownPicks();
    let mark = null;
    if (!state.open) {
      mark = marking(question, picks);
    }
    board.classList.toggle("is-locked", mark !== null);
    board.classList.toggle("is-waiting", isWaiting);
    trackCount.textContent = `Track ${turnIndex + 1} of ${state.questions.length}`;
    pickedCount.textContent = `${pickCountOf(picks)} of ${partsOf(question).length} answered`;
    if (mark === null) {
      answerElement.innerHTML = "";
    } else {
      answerElement.innerHTML = revealHtml(question, mark);
    }
    picksElement.innerHTML = pickPartsHtml(question, turnIndex, picks, mark, true);
    paintSong(question, picks, mark);
    placesPart.paint(question, picks, mark);
    composersPart.paint(question, picks, mark);
    showBoardPictures(answerElement);
    hydrateIcons(board);
    paintGoButton();
  }

  // Shows the speed factor this track would get if locked in now.
  function updateMeter() {
    if (!shouldShowMeter) {
      return;
    }
    const isOpen = session.state.open && !session.over && !isWaiting;
    const speed = turnSpeed(session.turnElapsed(), definition.turnTargetMilliseconds);
    meter.classList.toggle("is-paused", !isOpen);
    if (isOpen) {
      meterText.textContent = `Speed ×${(speed / 1000).toFixed(2)}`;
      // 0.5 to 1.5 across the track; the mark sits at 1.0.
      meterFill.style.width = `${((speed - 500) / 1000) * 100}%`;
    } else {
      meterText.textContent = "Clock paused";
      meterFill.style.width = "0%";
    }
    meterFill.classList.toggle("is-slow", speed < 1000);
  }
  const meterTimer = setInterval(updateMeter, 100);

  // Clicking an option picks it; clicking the picked one again clears it.
  picksElement.addEventListener("click", (event) => {
    const optionButton = event.target.closest("[data-part][data-i]");
    if (optionButton === null || optionButton.disabled) {
      return;
    }
    const part = optionButton.dataset.part;
    let pickedIndex = Number(optionButton.dataset.i);
    if (session.state.picks[part] === pickedIndex) {
      pickedIndex = null;
    }
    session.act({ pick: part, i: pickedIndex });
  });

  // What the big button does: finish, go to the next track, or lock in.
  function pressGoButton() {
    if (session.over) {
      done();
    } else if (!session.state.open) {
      session.act({ next: true });
    } else {
      session.act({ lock: true });
    }
  }
  goButton.addEventListener("click", pressGoButton);

  // Enter presses the big button and Space plays the music, unless the player
  // is typing or on a control of its own, a replay is on, or a dialog is open.
  function onKeyDown(event) {
    if ((event.key !== "Enter" && event.key !== " ") || event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey || !isInSight(element)) {
      return;
    }
    if (document.body.classList.contains("replaying") || document.querySelector(".modal-backdrop:not(.hidden)")) {
      return;
    }
    const target = event.target;
    if (target instanceof HTMLElement && target.matches("input, textarea, select, button, a, summary")) {
      return;
    }
    event.preventDefault();
    if (event.key === " ") {
      player.toggle();
    } else if (!goButton.disabled) {
      pressGoButton();
    }
  }
  document.addEventListener("keydown", onKeyDown);

  // The answer has just been locked in: say what it was, bring it into view,
  // and fetch the next track's clip while the player reads.
  function showAnswer() {
    const state = session.state;
    const question = shownQuestion();
    const { base } = marking(question, shownPicks());
    placesPart.reset();
    composersPart.reset();
    songCombo.clear();
    songMessage.textContent = "";
    announceText.textContent = `It was ${question.title}, from ${albumName(question.answerRelease)}. ${base} out of 1,000 for this track.`;
    const nextQuestion = state.questions[state.answers.length];
    if (nextQuestion !== undefined) {
      player.preload(nextQuestion.clip);
    }
    answerElement.scrollIntoView({ block: "nearest", behavior: "smooth" });
    goButton.focus({ preventScroll: true });
  }

  // A new track has just opened. This runs inside the press on Next, so the
  // browser lets its music start.
  function showNextTrack() {
    placesPart.reset();
    composersPart.reset();
    songCombo.clear();
    songMessage.textContent = "";
    const composerCount = shownQuestion().composers.length;
    let detailWords = `It has ${composerCount} composers.`;
    if (composerCount === 1) {
      detailWords = "It has one composer.";
    }
    if (shownQuestion().places !== null) {
      if (shownQuestion().places.length === 1) {
        detailWords += " It plays in one place.";
      } else {
        detailWords += ` It plays in ${shownQuestion().places.length} places.`;
      }
    }
    announceText.textContent = `Here's the next track. ${detailWords}`;
    player.show(shownQuestion().clip, true);
    // The Next button can't be pressed any more, which would lose the keyboard
    // its place. "Track 2 of 10" takes the focus, and not the play button, so
    // that Enter and Space still do what they do on the rest of the page.
    trackCount.focus({ preventScroll: true });
    element.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  // Whether the track was open before the latest change, to tell a new track
  // from a pick.
  let wasOpen = session.state.open;

  // Redraws after every change and keeps the keyboard focus on the same option.
  function onChange(change) {
    let focusSelector = null;
    const focused = document.activeElement;
    if (focused !== null && picksElement.contains(focused) && focused.dataset.part !== undefined) {
      focusSelector = `[data-part="${focused.dataset.part}"][data-i="${focused.dataset.i}"]`;
    }
    paint();
    if (focusSelector !== null) {
      const optionToFocus = picksElement.querySelector(focusSelector);
      if (optionToFocus !== null) {
        optionToFocus.focus({ preventScroll: true });
      }
    }
    if (change.kind === "act" && wasOpen && !session.state.open) {
      showAnswer();
    } else if (change.kind === "act" && !wasOpen && session.state.open) {
      showNextTrack();
    }
    wasOpen = session.state.open;
    updateMeter();
  }
  const unsubscribers = [
    session.on("change", onChange),
    session.on("over", () => {
      over();
    }),
  ];

  paint();
  updateMeter();
  // On a phone the page may still be scrolled down to where the Play button
  // was, which would leave the player under the bar.
  element.scrollIntoView({ block: "start" });
  // The first track follows the press on Start, so it may play by itself too.
  player.show(shownQuestion().clip, true);

  // Opens the first track and starts its clock.
  function startFirstTrack() {
    clearTimeout(firstWaitTimer);
    if (!isWaiting) {
      return;
    }
    isWaiting = false;
    session.restartClock();
    paint();
    updateMeter();
  }
  const firstWaitTimer = setTimeout(startFirstTrack, LONGEST_FIRST_WAIT_MILLISECONDS);
  player.whenSettled(startFirstTrack);

  return {
    destroy() {
      clearInterval(meterTimer);
      clearTimeout(firstWaitTimer);
      document.removeEventListener("keydown", onKeyDown);
      for (const unsubscribe of unsubscribers) {
        unsubscribe();
      }
      player.destroy();
      composersPart.destroy();
      placesPart.destroy();
      songCombo.destroy();
    },
  };
}
