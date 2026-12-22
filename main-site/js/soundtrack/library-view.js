// The info base's Soundtracks page: every song on the list, an album at a
// time, with who composed it, how long it is and where in the games it plays.
// A song that is uploaded has a play button next to its number.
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

let library = null; // { releases, tracks } once loaded
let isLoading = false;
let loadError = "";
let holder = null; // the element the page is drawn in
let shownOptions = { query: "", game: "all", onCount: () => {} };
let openReleases = null; // slugs of the albums that are unfolded
let audio = null; // made on the first press
let activeId = null; // the track that plays or is on its way
let isWaiting = false; // it is on its way
let presenceTimer = null;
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
      <span class="ib-song-name">${escapeHtml(track.title)}<span class="ib-song-composers muted">${escapeHtml(track.composers.join(", "))}</span></span>
      ${placesHtml(track)}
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

// Makes every button and length show what is playing.
function showPlaying() {
  if (holder === null) {
    return;
  }
  for (const button of holder.querySelectorAll("[data-song]")) {
    const isActive = button.dataset.song === activeId;
    let label = `Play ${button.dataset.title}`;
    let html = `<span data-icon="play"></span>`;
    if (isActive) {
      label = `Stop ${button.dataset.title}`;
      html = `<span data-icon="pause"></span>`;
      if (isWaiting) {
        html = `<span class="spinner" aria-hidden="true"></span>`;
      }
    }
    button.classList.toggle("is-playing", isActive);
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
}

// Shows how far the playing song is, where its length was.
function showTime() {
  if (activeId === null || isWaiting || !Number.isFinite(audio.duration)) {
    return;
  }
  const element = holder.querySelector(`[data-length="${CSS.escape(activeId)}"]`);
  if (element !== null) {
    element.textContent = `${clockText(audio.currentTime)} / ${clockText(Math.round(audio.duration))}`;
  }
}

// Stops whatever plays.
export function stopLibrary() {
  if (activeId === null) {
    return;
  }
  activeId = null;
  isWaiting = false;
  clearInterval(presenceTimer);
  audio.pause();
  audio.removeAttribute("src");
  audio.load(); // lets go of the download
  showPlaying();
}

// Where to play a song from: the whole of it for an admin, else its preview.
async function addressFor(track) {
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
  return `/api/clip?preview=${encodeURIComponent(track.id)}&version=${track.version}`;
}

// Plays one song, in place of any other.
async function play(track) {
  stopLibrary();
  announceGameStart(); // music left playing from a game makes way
  if (audio === null) {
    audio = new Audio();
    audio.addEventListener("ended", stopLibrary);
    audio.addEventListener("timeupdate", showTime);
  }
  activeId = track.id;
  isWaiting = true;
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
    }
  } catch {
    if (activeId === track.id) {
      stopLibrary();
      toast("That song didn't play. Give it another press.");
    }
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
    stopLibrary();
    return;
  }
  play(library.tracks.find((track) => {
    return track.id === button.dataset.song;
  }));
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
    holder.addEventListener("toggle", onToggle, true);
    element.replaceChildren(holder);
  }
  draw();
  if (library === null && !isLoading && loadError === "") {
    loadLibrary();
  }
}
