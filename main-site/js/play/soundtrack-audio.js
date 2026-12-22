// The Soundtrack game's music in the browser: fetching clips, and the small
// "hear it" buttons in replays and in the look back after a game. The big
// player of the game itself is in js/play/soundtrack.js.
//
// A clip is fetched from /api/clip by its token and played from a blob:
// address with an ordinary audio element. WebAudio is left alone on purpose:
// an iPhone with its silent switch on mutes WebAudio, but not an audio
// element.
//
// Importing this file starts one click listener for the whole page, which
// answers every [data-soundtrack-clip] button wherever it is drawn.

import { getSettings, onSettingsChange } from "../settings.js";
import { hydrateIcons, toast } from "../ui.js";

// How long a clip may take to arrive before the player is offered a retry.
const FETCH_TIMEOUT_MILLISECONDS = 15000;

// Fetches one clip and returns a blob: address for it. The caller revokes the
// address. Throws when the clip can't be had.
async function fetchClipUrl(clip) {
  const abortController = new AbortController();
  const timeoutTimer = setTimeout(() => {
    abortController.abort();
  }, FETCH_TIMEOUT_MILLISECONDS);
  try {
    const response = await fetch(`/api/clip?token=${encodeURIComponent(clip)}`, { signal: abortController.signal });
    if (!response.ok) {
      throw new Error("That clip didn't load.");
    }
    return URL.createObjectURL(await response.blob());
  } finally {
    clearTimeout(timeoutTimer);
  }
}

// A small store of fetched clips, so a clip can be fetched ahead of time and
// replayed without asking again. Returns:
//   load(clip) -> Promise<url>   fetches it, or gives the one already here (or
//                                on its way). A failed fetch is forgotten, so
//                                loading again tries again
//   urlOf(clip) -> url | null    the address when it is here already
//   keepOnly(clips)              lets go of every other clip
export function createClipStore() {
  // clip -> { promise, url, isDropped }
  const entries = new Map();

  function load(clip) {
    const known = entries.get(clip);
    if (known !== undefined) {
      return known.promise;
    }
    const entry = { promise: null, url: null, isDropped: false };
    entry.promise = fetchClipUrl(clip).then(
      (url) => {
        if (entry.isDropped) {
          URL.revokeObjectURL(url);
          throw new Error("That clip isn't needed any more.");
        }
        entry.url = url;
        return url;
      },
      (error) => {
        if (entries.get(clip) === entry) {
          entries.delete(clip);
        }
        throw error;
      },
    );
    entries.set(clip, entry);
    return entry.promise;
  }

  function urlOf(clip) {
    const entry = entries.get(clip);
    if (entry === undefined) {
      return null;
    }
    return entry.url;
  }

  function keepOnly(clips) {
    for (const [clip, entry] of [...entries]) {
      if (clips.includes(clip)) {
        continue;
      }
      entry.isDropped = true;
      if (entry.url !== null) {
        URL.revokeObjectURL(entry.url);
      }
      entries.delete(clip);
    }
  }

  return { load: load, urlOf: urlOf, keepOnly: keepOnly };
}

// Whether this browser lets a page set how loud its music is. An iPhone or
// iPad doesn't: its own volume buttons decide, and an audio element there
// always says its volume is 1.
export function canSetVolume() {
  const testAudio = new Audio();
  testAudio.volume = 0.5;
  return testAudio.volume === 0.5;
}

// ---- The small buttons ----

// The one audio element every small button shares, made on the first click.
let sharedAudio = null;
const sharedStore = createClipStore();
// The clip that is playing or on its way, or null.
let activeClip = null;
// Watches for the playing clip's button leaving the page (see below).
let presenceTimer = null;

// Every small button on the page.
function clipButtons(container) {
  return container.querySelectorAll("[data-soundtrack-clip]");
}

// Makes every button in a container show whether its clip is the one playing.
// Called after a replay frame is drawn, and whenever the playing clip changes.
export function showClipButtons(container) {
  for (const button of clipButtons(container)) {
    const isActive = button.dataset.soundtrackClip === activeClip;
    let iconName = "play";
    if (isActive) {
      iconName = "pause";
    }
    button.classList.toggle("is-playing", isActive);
    button.innerHTML = `<span data-icon="${iconName}"></span>`;
  }
  hydrateIcons(container);
}

// Stops the small buttons' clip. The clip itself is kept until another one is
// asked for, so pressing its button again plays it at once.
export function stopClipButtons() {
  if (activeClip === null) {
    return;
  }
  activeClip = null;
  clearInterval(presenceTimer);
  if (sharedAudio !== null) {
    sharedAudio.pause();
  }
  showClipButtons(document);
}

// Plays a clip with the shared audio element, and says so when it can't.
async function playSmallClip(clip) {
  stopClipButtons();
  sharedStore.keepOnly([clip]);
  activeClip = clip;
  showClipButtons(document);
  if (sharedAudio === null) {
    sharedAudio = new Audio();
    sharedAudio.addEventListener("ended", stopClipButtons);
  }
  // The page can be redrawn, left or hidden behind a replay while a clip
  // plays: once no button for it can be seen, nobody could stop it, so it
  // stops by itself.
  presenceTimer = setInterval(() => {
    const isShowing = [...clipButtons(document)].some((candidate) => {
      return candidate.dataset.soundtrackClip === activeClip && candidate.getClientRects().length > 0;
    });
    if (!isShowing) {
      stopClipButtons();
    }
  }, 300);
  try {
    const url = await sharedStore.load(clip);
    if (activeClip !== clip) {
      return;
    }
    sharedAudio.src = url;
    sharedAudio.volume = getSettings().game_volume;
    await sharedAudio.play();
  } catch {
    if (activeClip === clip) {
      stopClipButtons();
      toast("That clip didn't play. Give it another press.");
    }
  }
}

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-soundtrack-clip]");
  if (button === null) {
    return;
  }
  if (button.dataset.soundtrackClip === activeClip) {
    stopClipButtons();
  } else {
    playSmallClip(button.dataset.soundtrackClip);
  }
});

onSettingsChange((settings) => {
  if (sharedAudio !== null) {
    sharedAudio.volume = settings.game_volume;
  }
});
