// The info base's Soundtracks page: every song on the list, an album at a
// time, with who composed it, how long it is and where in the games it plays.
// A song that is uploaded has a play button next to its number.
//
// Under it is a seek bar. When a song ends, the next uploaded one on the page
// plays.
//
// Everybody hears a 30 second preview. An admin who is signed in hears the
// whole song: /api/admin/soundtrack?listen= gives them an address in storage
// that works for an hour, and refuses anyone else, who then gets the preview.
//
// js/infobase.js draws the page around it, with the search box and the game
// buttons, and calls showLibrary again whenever one of those changes.

import { call, errorText, getToken } from "../api.js";
import { announceGameStart } from "../play/game-start.js";
import { getSettings, onSettingsChange } from "../settings.js";
import { escapeHtml, hydrateIcons, toast } from "../ui.js";

// How finely a seek bar is divided: its value goes from 0 to this.
const SEEK_STEPS = 1000;

let library = null; // { releases, tracks } once loaded
let isLoading = false;
let loadError = "";
let holder = null; // the element the page is drawn in
let shownOptions = { query: "", game: "all", onCount: () => {} };
let openReleases = null; // slugs of the albums that are unfolded
let audio = null; // made on the first press
let activeId = null; // the track that plays, is paused or is on its way
let isWaiting = false; // it is on its way
let startShare = 0; // where in the song to start, from 0 to 1
let draggedBar = null; // the seek bar a player is moving
let presenceTimer = null;
let frameRequest = null;
const addresses = new Map(); // track id -> a promise of where to play it from
let refusedToken = null; // a session that turned out not to be an admin's

// ---------------------------------------------------------------- the list

// A text to compare in: no accents, no capitals, plain apostrophes.
function foldText(text) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2018\u2019]/g, "'").toLowerCase();
}

// "3:05" for 185 seconds.
function clockText(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

// "1 song" or "5 songs".
function songCountText(count) {
  if (count === 1) {
    return "1 song";
  }
  return `${count} songs`;
}

// Asks the server for the list, once.
async function loadLibrary() {
  if (isLoading) {
    return;
  }
  isLoading = true;
  loadError = "";
  draw();
  try {
    library = await call("GET", "/api/soundtrack");
  } catch (error) {
    loadError = errorText(error, "You need to be online to see the soundtracks.");
  }
  isLoading = false;
  draw();
}

// The songs that match the search and the game buttons.
function matchingTracks() {
  const words = foldText(shownOptions.query).split(/\s+/).filter((word) => {
    return word !== "";
  });
  const releases = new Map(library.releases.map((release) => {
    return [release.slug, release];
  }));
  return library.tracks.filter((track) => {
    const release = releases.get(track.release);
    if (shownOptions.game !== "all" && release.game !== shownOptions.game) {
      return false;
    }
    let places = [];
    if (track.places !== null) {
      places = track.places;
    }
    const text = foldText([track.title, release.name, ...track.composers, ...places].join(" "));
    return words.every((word) => {
      return text.includes(word);
    });
  });
}

// The play button of an uploaded song, or its empty place.
function playButtonHtml(track) {
  if (track.version === null) {
    return `<span class="ib-song-play"></span>`;
  }
  return `<button class="icon-btn small ib-song-play" type="button" data-song="${track.id}" data-title="${escapeHtml(track.title)}"></button>`;
}

// The seek bar of an uploaded song, or nothing.
function seekBarHtml(track) {
  if (track.version === null) {
    return "";
  }
  return `<input class="ib-song-seek" type="range" min="0" max="${SEEK_STEPS}" step="any" value="0" data-seek="${track.id}" aria-label="Where you are in ${escapeHtml(track.title)}">`;
}

// The tags that say where in the games a song plays.
function placesHtml(track) {
  if (track.places === null) {
    return "";
  }
  const tags = track.places.map((place) => {
    if (track.isSure) {
      return `<span class="ib-song-place">${escapeHtml(place)}</span>`;
    }
    return `<span class="ib-song-place is-guess">Probably ${escapeHtml(place)}</span>`;
  });
  return `<span class="ib-song-places"><span class="visually-hidden">Plays in: </span>${tags.join("")}</span>`;
}

// One song's line.
function trackHtml(track) {
  let numberText = "";
  if (track.number !== null) {
    numberText = String(track.number);
    if (track.disc > 1) {
      numberText = `${track.disc}-${track.number}`;
    }
  }
  let lengthText = "";
  if (track.seconds !== null) {
    lengthText = clockText(track.seconds);
  }
  return `
    <li>
      <span class="ib-song-number muted">${numberText}</span>
      ${playButtonHtml(track)}
      <div class="ib-song-main">
        <span class="ib-song-name">${escapeHtml(track.title)}<span class="ib-song-composers muted">${escapeHtml(track.composers.join(", "))}</span></span>
        ${placesHtml(track)}
        ${seekBarHtml(track)}
      </div>
      <span class="ib-song-length muted" data-length="${track.id}" data-text="${lengthText}">${lengthText}</span>
    </li>`;
}

// One album with its songs.
function releaseHtml(release, tracks, isOpen) {
  let openAttribute = "";
  if (isOpen) {
    openAttribute = "open";
  }
  let coverHtml = `<span class="ib-album-cover" data-icon="music" aria-hidden="true"></span>`;
  if (release.cover !== null) {
    coverHtml = `<img class="ib-album-cover" src="${escapeHtml(release.cover)}" alt="" width="44" height="44" loading="lazy">`;
  }
  let yearText = "";
  if (release.year !== null) {
    yearText = `${release.year}, `;
  }
  return `
    <details class="ib-album" data-release="${escapeHtml(release.slug)}" ${openAttribute}>
      <summary>${coverHtml}<span class="ib-album-name">${escapeHtml(release.name)}<span class="muted">${yearText}${songCountText(tracks.length)}</span></span></summary>
      <ul class="ib-songs">${tracks.map(trackHtml).join("")}</ul>
    </details>`;
}

// Draws the page as things stand.
function draw() {
  if (holder === null || !holder.isConnected) {
    return;
  }
  if (library === null) {
    shownOptions.onCount(null);
    if (loadError === "") {
      holder.innerHTML = `<div class="empty"><span class="spinner" aria-hidden="true"></span><p>Loading the soundtracks</p></div>`;
    } else {
      holder.innerHTML = `<div class="empty"><span data-icon="alert"></span><p>${escapeHtml(loadError)}</p><button class="btn btn-quiet small" type="button" data-library-retry>Try again</button></div>`;
    }
    hydrateIcons(holder);
    return;
  }
  const tracks = matchingTracks();
  shownOptions.onCount(tracks.length);
  if (tracks.length === 0) {
    holder.innerHTML = `<div class="empty"><span data-icon="search"></span><p>No songs match that.</p></div>`;
    hydrateIcons(holder);
    return;
  }
  const isSearching = shownOptions.query.trim() !== "";
  if (openReleases === null) {
    openReleases = new Set([library.releases[0].slug]);
  }
  const albumsHtml = library.releases.map((release) => {
    const albumTracks = tracks.filter((track) => {
      return track.release === release.slug;
    });
    if (albumTracks.length === 0) {
      return "";
    }
    return releaseHtml(release, albumTracks, isSearching || openReleases.has(release.slug));
  }).join("");
  holder.innerHTML = `<div class="ib-albums">${albumsHtml}</div>`;
  hydrateIcons(holder);
  showPlaying();
}

// ---------------------------------------------------------------- playing

// Makes every button, seek bar and length show what is playing.
function showPlaying() {
  if (holder === null) {
    return;
  }
  for (const button of holder.querySelectorAll("[data-song]")) {
    const isActive = button.dataset.song === activeId;
    let isPlaying = false;
    let label = `Play ${button.dataset.title}`;
    let html = `<span data-icon="play"></span>`;
    if (isActive && isWaiting) {
      isPlaying = true;
      label = `Stop ${button.dataset.title}`;
      html = `<span class="spinner" aria-hidden="true"></span>`;
    } else if (isActive && !audio.paused) {
      isPlaying = true;
      label = `Pause ${button.dataset.title}`;
      html = `<span data-icon="pause"></span>`;
    }
    button.classList.toggle("is-playing", isPlaying);
    button.setAttribute("aria-label", label);
    if (button.shownHtml !== html) {
      button.shownHtml = html;
      button.innerHTML = html;
      hydrateIcons(button);
    }
  }
  for (const element of holder.querySelectorAll("[data-length]")) {
    if (element.dataset.length !== activeId) {
      element.textContent = element.dataset.text;
    }
  }
  for (const seekBar of holder.querySelectorAll("[data-seek]")) {
    const isActive = seekBar.dataset.seek === activeId;
    seekBar.classList.toggle("is-active", isActive);
    if (!isActive) {
      fillSeekBar(seekBar, 0);
      seekBar.setAttribute("aria-valuetext", "Not playing");
    }
  }
  showTime();
}

// Moves a seek bar to a share of its song, from 0 to 1.
function fillSeekBar(seekBar, share) {
  seekBar.value = String(share * SEEK_STEPS);
  seekBar.style.setProperty("--share", `${share * 100}%`);
}

// Shows how far the playing song is: on its seek bar, and where its length was.
// While the bar is dragged it stays where the player has it.
function showTime() {
  if (activeId === null || isWaiting || !Number.isFinite(audio.duration) || audio.duration === 0) {
    return;
  }
  const idText = CSS.escape(activeId);
  const seekBar = holder.querySelector(`[data-seek="${idText}"]`);
  const lengthElement = holder.querySelector(`[data-length="${idText}"]`);
  if (seekBar === null || lengthElement === null) {
    return;
  }
  let seconds = audio.currentTime;
  if (draggedBar === seekBar) {
    seconds = (Number(seekBar.value) / SEEK_STEPS) * audio.duration;
  } else {
    fillSeekBar(seekBar, Math.min(1, seconds / audio.duration));
  }
  const wholeText = clockText(Math.round(audio.duration));
  lengthElement.innerHTML = `${clockText(seconds)}<span class="ib-song-whole"> / ${wholeText}</span>`;
  seekBar.setAttribute("aria-valuetext", `${clockText(seconds)} of ${wholeText}`);
}

// Keeps the seek bar gliding along while a song plays.
function followSong() {
  cancelAnimationFrame(frameRequest);
  showTime();
  if (activeId !== null && !audio.paused) {
    frameRequest = requestAnimationFrame(followSong);
  }
}

// Stops whatever plays, and goes back to its start.
export function stopLibrary() {
  if (activeId === null) {
    return;
  }
  letGoOfSong();
  keepAddresses([]);
}

// Stops the song without letting go of the addresses, for one that follows.
function letGoOfSong() {
  activeId = null;
  isWaiting = false;
  clearInterval(presenceTimer);
  cancelAnimationFrame(frameRequest);
  audio.pause();
  audio.removeAttribute("src");
  // Lets go of the download. Inside a press it also lets an iPhone play what
  // is only found a moment later.
  audio.load();
  showPlaying();
}

// Fetches a song's 30 second preview and gives an address for it. All of it is
// fetched first, or a browser couldn't jump to a place in it.
async function previewAddress(track) {
  const response = await fetch(`/api/clip?preview=${encodeURIComponent(track.id)}&version=${track.version}`);
  if (!response.ok) {
    throw new Error("The preview didn't load.");
  }
  return URL.createObjectURL(await response.blob());
}

// Finds where to play a song from: the whole of it for an admin, else its
// preview.
async function findAddress(track) {
  const token = getToken();
  if (token !== null && token !== refusedToken) {
    try {
      const answer = await call("GET", `/api/admin/soundtrack?listen=${encodeURIComponent(track.id)}`, undefined, { auth: true });
      return answer.url;
    } catch (error) {
      if (error.status === 401 || error.status === 403) {
        refusedToken = token; // not an admin: don't ask for every song
      }
    }
  }
  return previewAddress(track);
}

// A song's address, looked for once. One that fails is forgotten, so that
// another press tries again.
function addressFor(track) {
  if (!addresses.has(track.id)) {
    const search = findAddress(track);
    addresses.set(track.id, search);
    search.catch(() => {
      if (addresses.get(track.id) === search) {
        addresses.delete(track.id);
      }
    });
  }
  return addresses.get(track.id);
}

// Forgets the addresses of all songs but some, and frees their previews.
function keepAddresses(trackIds) {
  for (const [trackId, search] of [...addresses]) {
    if (trackIds.includes(trackId)) {
      continue;
    }
    addresses.delete(trackId);
    search.then((address) => {
      if (address.startsWith("blob:")) {
        URL.revokeObjectURL(address);
      }
    }, () => {
      // It never got an address.
    });
  }
}

// The song on the list with an id.
function trackWithId(trackId) {
  return library.tracks.find((track) => {
    return track.id === trackId;
  });
}

// The next song on the page after the one that plays that can be played, in
// another album if need be, or null after the last one.
function nextTrack() {
  const trackIds = [...holder.querySelectorAll("[data-song]")].map((button) => {
    return button.dataset.song;
  });
  const index = trackIds.indexOf(activeId);
  if (index === -1 || index === trackIds.length - 1) {
    return null;
  }
  return trackWithId(trackIds[index + 1]);
}

// A song has ended: the next one plays, in an album that is unfolded for it.
function playNext() {
  const track = nextTrack();
  if (track === null) {
    stopLibrary();
    return;
  }
  const button = holder.querySelector(`[data-song="${CSS.escape(track.id)}"]`);
  button.closest(".ib-album").open = true;
  play(track, 0);
}

// Goes to where a song was asked to start, once its length is known.
function goToStart() {
  if (Number.isFinite(audio.duration)) {
    audio.currentTime = startShare * audio.duration;
  }
}

// Plays one song, in place of any other, from a share of it (0 is its start).
async function play(track, share) {
  if (audio === null) {
    audio = new Audio();
    audio.addEventListener("ended", playNext);
    audio.addEventListener("loadedmetadata", goToStart);
    audio.addEventListener("seeked", showTime);
    // The buttons on a phone's lock screen or on headphones pause it too.
    audio.addEventListener("play", showPlaying);
    audio.addEventListener("pause", showPlaying);
  }
  letGoOfSong();
  announceGameStart(); // music left playing from a game makes way
  activeId = track.id;
  isWaiting = true;
  startShare = share;
  keepAddresses([track.id]);
  showPlaying();
  // Once its button can't be seen (another page, a search, a folded album)
  // nobody could stop it, so it stops by itself.
  presenceTimer = setInterval(() => {
    const button = holder.querySelector(`[data-song="${CSS.escape(track.id)}"]`);
    if (button === null || button.getClientRects().length === 0 || !button.closest(".ib-album").open) {
      stopLibrary();
    }
  }, 300);
  try {
    const address = await addressFor(track);
    if (activeId !== track.id) {
      return;
    }
    audio.src = address;
    audio.volume = getSettings().game_volume;
    await audio.play();
    if (activeId === track.id) {
      isWaiting = false;
      showPlaying();
      followSong();
      prepareNext();
    }
  } catch {
    if (activeId === track.id) {
      stopLibrary();
      toast("That song didn't play. Give it another press.");
    }
  }
}

// Fetches the next song ahead of time, so it follows without a gap, and so a
// phone with its screen off still goes on to it.
function prepareNext() {
  const track = nextTrack();
  if (track === null) {
    return;
  }
  keepAddresses([activeId, track.id]);
  addressFor(track).catch(() => {
    // It is asked for again when its turn comes.
  });
}

// Pauses the song that plays, or goes on with it.
function togglePause() {
  if (isWaiting) {
    stopLibrary();
  } else if (audio.paused) {
    announceGameStart();
    audio.play().then(followSong, () => {
      stopLibrary();
      toast("That song didn't play. Give it another press.");
    });
  } else {
    audio.pause();
  }
}

// A seek bar is on the move: its song's time follows, the music doesn't yet.
function onSeekInput(event) {
  const seekBar = event.target;
  if (!seekBar.matches("[data-seek]")) {
    return;
  }
  draggedBar = seekBar;
  seekBar.style.setProperty("--share", `${(Number(seekBar.value) / SEEK_STEPS) * 100}%`);
  showTime();
}

// The finger or mouse is off a seek bar, also when it ended up where it began
// and there is nothing to change.
function onSeekRelease() {
  draggedBar = null;
}

// A seek bar was let go of: the music goes there. The bar of a song that
// isn't playing starts it from that place.
function onSeekChange(event) {
  const seekBar = event.target;
  if (!seekBar.matches("[data-seek]")) {
    return;
  }
  draggedBar = null;
  const share = Number(seekBar.value) / SEEK_STEPS;
  if (seekBar.dataset.seek !== activeId) {
    play(trackWithId(seekBar.dataset.seek), share);
  } else if (isWaiting) {
    startShare = share;
  } else if (Number.isFinite(audio.duration)) {
    audio.currentTime = share * audio.duration;
    showTime();
  }
}

onSettingsChange((settings) => {
  if (audio !== null) {
    audio.volume = settings.game_volume;
  }
});

// ---------------------------------------------------------------- the page

// A press on a play button, or on "Try again".
function onClick(event) {
  if (event.target.closest("[data-library-retry]") !== null) {
    loadLibrary();
    return;
  }
  const button = event.target.closest("[data-song]");
  if (button === null) {
    return;
  }
  if (button.dataset.song === activeId) {
    togglePause();
    return;
  }
  play(trackWithId(button.dataset.song), 0);
}

// Remembers which albums are unfolded, but not the ones a search unfolds.
function onToggle(event) {
  if (openReleases === null || shownOptions.query.trim() !== "" || !event.target.matches(".ib-album")) {
    return;
  }
  if (event.target.open) {
    openReleases.add(event.target.dataset.release);
  } else {
    openReleases.delete(event.target.dataset.release);
  }
}

// Draws the soundtracks into an element.
//   query, game   what the search box and the game buttons say
//   onCount       told how many songs show, or null while there is no list
export function showLibrary(element, options) {
  shownOptions = options;
  if (holder === null || holder.parentElement !== element) {
    holder = document.createElement("div");
    holder.addEventListener("click", onClick);
    holder.addEventListener("input", onSeekInput);
    holder.addEventListener("change", onSeekChange);
    holder.addEventListener("pointerup", onSeekRelease);
    holder.addEventListener("pointercancel", onSeekRelease);
    holder.addEventListener("toggle", onToggle, true);
    element.replaceChildren(holder);
  }
  draw();
  if (library === null && !isLoading && loadError === "") {
    loadLibrary();
  }
}
