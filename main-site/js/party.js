// Party lobby: up to eight people, one hosting, the rest joining with a short
// code, a link or a QR code. It pairs over a direct link (engine/p2p.js, from
// docs/STUN-p2p-spec.md); when a guest's direct attempt cannot open, it tries
// once more through a Cloudflare TURN relay (docs/CFTURN-p2p-spec.md). Then
// it waits for the host to start a game. Games plug in through onPartyStart,
// sendToParty and onPartyMessage below; js/play/party-play.js plays them in
// this view and keeps the party's standings.
//
// The host is authoritative. Guests send intentions (hello, ping, bye, game
// messages) and the host answers with the roster. Everything that arrives from
// another device is validated and shown with textContent or escapeHtml, never
// trusted. Party scores are unverified and never ranked; the lobby says so.
//
// Messages between devices (`type`, `pid`, `name`, `players`, `game`, `seed`,
// `next`, `context`, `data`, `you`, `v`) are contracts with devices that may run a
// different build of the site: their keys are kept exactly as they are. In
// particular `pid` is a player's stable identifier, and a roster entry is
// `{ pid, name, host }`.

import {
  Host, Guest, generateCode, normaliseCode, isValidCode, CODE_LENGTH, PROTOCOL_VERSION,
  getRelayIceServers, RELAY_TIMEOUT_MILLISECONDS,
} from "./engine/p2p.js";
import { newSeed, parseSeed } from "./engine/seed.js";
import { partyContext } from "./engine/client.js";
import { errorText } from "./api.js";
import { listGames } from "./games/index.js";
import { getSettings, onSettingsChange } from "./settings.js";
import { qrToSvg } from "./qr.js";
import { escapeHtml, hydrateIcons, copyText, toast } from "./ui.js";
import { navigate, viewFromPath } from "./router.js";
import { askForNameFirst } from "./name-prompt.js";
import { isOpenPond, openPonds, pondById } from "./fishing/fish-data.js";
import { companyChoiceHtml, followCompanyChoice, showCompanyChoice } from "./fishing/options.js";
import { mapById, openMaps } from "./explore/places.js";
import { exploreOptions } from "./explore/options.js";

export const MAX_PLAYERS = 8;
const HOST_PLAYER_ID = "host";
const MAX_NAME_LENGTH = 20;
const MAX_DATA_CHARS = 16000;
// Fishing isn't in the games registry (it has no score), so the lobby lists it
// itself. js/play/party-play.js plays it with js/fishing/party-shore.js.
const FISHING_GAME = { id: "fishing", title: "Fishing" };
const MOST_FISHING_BOTS = 7;
// Explore isn't in the registry either. It works with one player, and has no bots:
// there is nothing for them to do there. It is played with js/explore/party-walk.js.
const EXPLORE_GAME = { id: "explore", title: "Explore" };

const HOST_CODE_KEY = "destinycorridors.party.hostCode";
const LAST_CODE_KEY = "destinycorridors.party.lastCode";
const PLAYER_ID_KEY = "destinycorridors.party.pid";
// How the host likes to play a game that offers both: "race" or "coop".
const PLAY_STYLE_KEY = "destinycorridors.party.style";
// Session storage: this tab was in a party, so a reload goes back to it.
const ROLE_KEY = "destinycorridors.party.role";
// Session storage: the code that last needed the relay, so a reconnect to it
// goes straight through the relay instead of failing the direct path first.
const RELAY_KEY = "destinycorridors.party.relayCode";

const HEARTBEAT_INTERVAL_MILLISECONDS = 500; // host lobby heartbeat
const PING_INTERVAL_MILLISECONDS = 1000; // guest ping when idle
const STALE_AFTER_MILLISECONDS = 2000; // guest: nothing from the host for this long
const SILENT_AFTER_MILLISECONDS = 5000; // host: nothing from a guest for this long
const RETRY_DELAY_MILLISECONDS = 2000;
const MAX_RETRIES = 4;
const PREFETCH_AFTER_MILLISECONDS = 5000; // warm the relay while a slow direct attempt runs
const RELAY_TRYING_MESSAGE = "Trying another way to reach the host.";

// Wraps localStorage or sessionStorage so that blocked storage (private
// mode, strict settings) never throws: reads give null and writes do nothing.
// Setting a null or undefined value removes the key.
function createSafeStorage(storageName) {
  return {
    get(key) {
      try {
        return window[storageName].getItem(key);
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        if (value === null || value === undefined) {
          window[storageName].removeItem(key);
        } else {
          window[storageName].setItem(key, value);
        }
      } catch {
        // Blocked storage: nothing remembered, nothing broken.
      }
    },
  };
}
const local = createSafeStorage("localStorage");
const session = createSafeStorage("sessionStorage");

/* ---- state ---- */

let root = null; // the section
let pendingJoinCode = ""; // openJoin called before mount
let role = null; // null, "host" or "guest"
let host = null; // p2p Host
let guest = null; // p2p Guest
let code = "";
let status = { status: "idle", message: "" };
let seats = new Map(); // host side: pid -> { pid, name, linkId, heard }
let leftOnPurpose = new Set(); // host side: pids that said bye or were removed, until they come back
let lastBeatTime = 0; // host side: when hostBeat last ran
let lobby = { players: [], game: null, seed: null }; // what the roster shows
let started = false;
let hasRetriedTakenCode = false;
let retries = 0;
let retryTimer = null;
let lastHeardTime = 0;
let isConnectionStale = false;
let wakeLock = null;
let hasNameBeenTyped = false;
let heartbeatTimer = null;
let route = "direct"; // guest: "direct" (STUN only) or "relay" (STUN plus TURN)
let attemptCount = 0; // guest: bumped by every connect, so a stale one stops
let relayPrefetch = null; // guest: a pending getRelayIceServers()
let relayPrefetchTimer = null;
let isPreparingGame = false; // host: fetching a game's questions before the start
let isGameOpen = false; // a party game is on this device, shown or not
let missedStart = null; // a start that came before party-play.js was loaded
// Host: the start message of the fishing or exploring going on (only one can be), for
// who comes later. Null while neither is.
let fishingStart = null;

const startHandlers = new Set();
const messageHandlers = new Set();
const endHandlers = new Set();

// Finds an element of the party view by its id. Gives undefined before the
// view has been mounted.
function findElement(elementId) {
  if (root === null || root === undefined) {
    return undefined;
  }
  return root.querySelector(`#${elementId}`);
}

// Reads a property from something that may be null or undefined, giving
// undefined instead of throwing. Used on data that arrives from other devices.
function readProperty(object, propertyName) {
  if (object === null || object === undefined) {
    return undefined;
  }
  return object[propertyName];
}

/* ---- validation (everything from the wire goes through these) ---- */

// A player's display name: text only, control characters turned into spaces,
// characters nobody sees taken out (two names must never just look the same),
// whitespace collapsed, cut to the maximum length. Anything else gives "".
function cleanName(value) {
  if (typeof value !== "string") {
    return "";
  }
  const text = value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/[\p{C}\p{Default_Ignorable_Code_Point}]/gu, "").replace(/\s+/g, " ").trim();
  return Array.from(text).slice(0, MAX_NAME_LENGTH).join("").trim();
}

// A player identifier: 8 to 64 letters, digits, dashes or underscores.
// Anything else gives null.
function cleanPlayerId(value) {
  if (typeof value === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(value)) {
    return value;
  }
  return null;
}

// A short label such as a game id or seed: up to 40 safe characters.
// Anything else gives null.
function cleanShort(value) {
  if (typeof value === "string" && value.length > 0 && value.length <= 40 && /^[\w .:-]+$/.test(value)) {
    return value;
  }
  return null;
}

// Game data from another device: an object that is small enough to send.
// Anything else gives null.
function cleanData(value) {
  if (!value || typeof value !== "object") {
    return null;
  }
  try {
    if (JSON.stringify(value).length <= MAX_DATA_CHARS) {
      return value;
    }
    return null;
  } catch {
    return null;
  }
}

// A roster received from the host: at most MAX_PLAYERS entries, each with a
// valid pid and name. Gives null when it is not a list at all.
function cleanPlayers(playerList) {
  if (!Array.isArray(playerList)) {
    return null;
  }
  const cleanedPlayers = [];
  for (const entry of playerList.slice(0, MAX_PLAYERS)) {
    const entryPid = readProperty(entry, "pid");
    let entryPlayerId;
    if (entryPid === HOST_PLAYER_ID) {
      entryPlayerId = HOST_PLAYER_ID;
    } else {
      entryPlayerId = cleanPlayerId(entryPid);
    }
    const name = cleanName(readProperty(entry, "name"));
    if (!entryPlayerId || !name) {
      continue;
    }
    cleanedPlayers.push({ pid: entryPlayerId, name, host: entryPlayerId === HOST_PLAYER_ID });
  }
  return cleanedPlayers;
}

/* ---- small helpers ---- */

// This device's stable player identifier. Made once from random bytes and
// remembered, so a reload keeps the same seat.
function playerId() {
  let storedPlayerId = local.get(PLAYER_ID_KEY);
  if (!cleanPlayerId(storedPlayerId)) {
    const randomBytes = crypto.getRandomValues(new Uint8Array(12));
    storedPlayerId = btoa(String.fromCharCode(...randomBytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    local.set(PLAYER_ID_KEY, storedPlayerId);
  }
  return storedPlayerId;
}

// The name typed into the name box, cleaned up, or "" when there is none.
function typedName() {
  const nameInput = findElement("partyName");
  let typedText = "";
  if (nameInput && nameInput.value) {
    typedText = nameInput.value;
  }
  return cleanName(typedText);
}

// The name to use for this player: what is typed, else the name from the
// settings, else the given fallback.
function myName(fallbackName) {
  const typed = typedName();
  if (typed) {
    return typed;
  }
  let settingsName = getSettings().name;
  if (!settingsName) {
    settingsName = "";
  }
  const cleanedSettingsName = cleanName(settingsName);
  if (cleanedSettingsName) {
    return cleanedSettingsName;
  }
  return fallbackName;
}

// The games a party can play: every game but those marked `party: false`
// (Destinillion's Daily set, which is one ranked run a day; its Unlimited
// choice is listed), Fishing and Explore.
function partyGames() {
  const games = listGames().filter((game) => {
    return game.party !== false;
  });
  return [...games, FISHING_GAME, EXPLORE_GAME];
}

// The game to pick when the page was opened from that game's own page
// (/party?game=fishing), or "" to leave the list as it is.
let wantedGameId = "";

// Reads the wanted game off the address. A game that isn't in the list itself
// (Destinillion's Daily set) stands for the first of its choices that is.
function readWantedGame() {
  const askedId = new URLSearchParams(location.search).get("game");
  if (askedId === null) {
    return;
  }
  const games = partyGames();
  const wantedGame = games.find((game) => {
    return game.id === askedId;
  }) || games.find((game) => {
    return game.variantOf === askedId;
  });
  if (wantedGame !== undefined) {
    wantedGameId = wantedGame.id;
  }
}

// The host picked a game by hand: that is the one now, so the address stops
// asking for another (a reload or the back button would bring it back).
function forgetWantedGame() {
  wantedGameId = "";
  if (viewFromPath() === "party" && location.search !== "") {
    navigate("/party", { replace: true, silent: true });
  }
}

// Whether the game picked in the host's game list is Fishing.
function isFishingPicked() {
  const pickedGame = selectedGame();
  return pickedGame !== undefined && pickedGame.id === FISHING_GAME.id;
}

// Whether the game picked in the host's game list is Explore.
function isExplorePicked() {
  const pickedGame = selectedGame();
  return pickedGame !== undefined && pickedGame.id === EXPLORE_GAME.id;
}

// How many bots the host wants for fishing, as far as there is room.
function chosenBotCount() {
  const wantedCount = Number(findElement("partyFishingBots").value);
  return Math.max(0, Math.min(wantedCount, MAX_PLAYERS - hostPlayers().length));
}

// The game picked in the host's game list, or undefined.
function selectedGame() {
  const gameSelect = findElement("partyGame");
  if (!gameSelect) {
    return undefined;
  }
  return partyGames().find((game) => {
    return game.id === gameSelect.value;
  });
}

// The play style the host has chosen for the picked game: "coop" only when
// the game has a co-op way to play and the host asked for it, else "race".
function chosenPlayStyle(gameDefinition) {
  if (!gameDefinition || !gameDefinition.coop) {
    return "race";
  }
  const coopRadio = findElement("partyStyleCoop");
  if (coopRadio && coopRadio.checked) {
    return "coop";
  }
  return "race";
}

// What a game is called in a sentence about co-op: its choice's name ("Inside")
// when it has one, otherwise its title.
function coopName(gameDefinition) {
  if (gameDefinition.variantLabel) {
    return gameDefinition.variantLabel;
  }
  return gameDefinition.title;
}

// The link a guest opens to join the given code.
function joinUrl(joinCode) {
  return `${location.origin}/join?id=${joinCode}`;
}

// A game's title for display, or its id when no game has that id.
function titleOf(gameId) {
  const matchingGame = [...listGames(), FISHING_GAME, EXPLORE_GAME].find((game) => {
    return game.id === gameId;
  });
  if (matchingGame && matchingGame.title) {
    return gameLabel(matchingGame);
  }
  return gameId;
}

// A game's name as the lobby lists it. A game with choices names the one it
// is ("Close Up: All", "Verity: Dissect"); its other choices have their own
// titles ("Verity: Inside").
function gameLabel(game) {
  if (game.variants && game.variantLabel && !game.pageTitle) {
    return `${game.title}: ${game.variantLabel}`;
  }
  return game.title;
}

// Asks the browser to keep the screen on while in a party (or releases that
// request). Refusal or no support is fine: the screen may sleep, that is all.
async function keepAwake(shouldStayAwake) {
  if (!shouldStayAwake) {
    const lockToRelease = wakeLock;
    wakeLock = null;
    if (lockToRelease && lockToRelease.release) {
      lockToRelease.release().catch(() => {});
    }
    return;
  }
  if (wakeLock || !("wakeLock" in navigator) || document.hidden) {
    return;
  }
  try {
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", () => {
      wakeLock = null;
    });
  } catch {
    // Refused or unsupported. The screen may sleep; that is all.
  }
}

/* ---- host ---- */

// The roster as the host sees it: the host first, then every seated guest.
function hostPlayers() {
  const players = [{ pid: HOST_PLAYER_ID, name: myName("Host"), host: true }];
  for (const seat of seats.values()) {
    players.push({ pid: seat.pid, name: seat.name, host: false });
  }
  return players;
}

// The message the host sends guests to describe the lobby.
function lobbyMessage() {
  const message = { type: "lobby", players: hostPlayers(), game: lobby.game, seed: lobby.seed };
  // The game picked for the next start, so guests can get ready for it.
  const pickedGame = selectedGame();
  if (pickedGame !== undefined) {
    message.next = pickedGame.id;
  }
  return message;
}

// Sends the lobby to every guest and redraws the host's own roster.
function broadcastLobby() {
  if (role !== "host") {
    return;
  }
  lobby.players = hostPlayers();
  if (host) {
    host.send(lobbyMessage());
  }
  renderRoom();
}

// Becomes the host: picks a join code (the remembered one unless `fresh`),
// registers it with the pairing service and starts the lobby heartbeat.
async function startHosting({ fresh = false } = {}) {
  if (host) {
    return;
  }
  role = "host";
  session.set(ROLE_KEY, "host");
  seats = new Map();
  leftOnPurpose = new Set();
  lastBeatTime = performance.now();
  lobby = { players: [], game: null, seed: null };
  started = false;

  const storedCode = local.get(HOST_CODE_KEY);
  if (!fresh && isValidCode(storedCode)) {
    code = storedCode;
  } else {
    code = generateCode();
  }
  local.set(HOST_CODE_KEY, code);

  const hostConnection = new Host({ maxGuests: MAX_PLAYERS - 1 });
  host = hostConnection;
  // Events from a host that has since been replaced are ignored.
  hostConnection.addEventListener("status", ({ detail }) => {
    if (host === hostConnection) {
      onHostStatus(detail);
    }
  });
  hostConnection.addEventListener("message", ({ detail }) => {
    if (host === hostConnection) {
      onHostMessage(detail.message, detail.from);
    }
  });
  hostConnection.addEventListener("leave", ({ detail }) => {
    if (host === hostConnection) {
      onGuestLeft(detail.id);
    }
  });

  setStatus({ status: "connecting" });
  keepAwake(true);
  clearInterval(heartbeatTimer);
  heartbeatTimer = setInterval(hostBeat, HEARTBEAT_INTERVAL_MILLISECONDS);
  renderRoom();
  try {
    await hostConnection.start(code);
  } catch {
    if (host === hostConnection) {
      host = null;
      setStatus({ status: "error", message: "Couldn't set up pairing. Check your connection and try again." });
    }
  }
}

// Handles a status change from the host connection. A "taken" code is
// replaced by a fresh one, once.
function onHostStatus(detail) {
  if (detail.taken && !hasRetriedTakenCode) {
    // Something else holds this code (another tab, or the broker still
    // releasing it after a reload). Publish a fresh one, once, silently.
    hasRetriedTakenCode = true;
    restartHosting();
    return;
  }
  if (detail.status === "waiting" || detail.status === "connected") {
    hasRetriedTakenCode = false;
  }
  setStatus(detail);
}

// Runs every heartbeat: drops guests that went silent, then repeats the
// lobby to everyone so late or lost messages are repaired. When this device
// itself was stuck (a busy page, a phone that slept), the guests' pings may
// still be waiting to be read, so nobody is dropped for that silence: they
// all get a fresh start instead.
function hostBeat() {
  if (role !== "host" || !host) {
    return;
  }
  const now = performance.now();
  const wasStuck = now - lastBeatTime > SILENT_AFTER_MILLISECONDS / 2;
  lastBeatTime = now;
  if (wasStuck) {
    for (const seat of seats.values()) {
      seat.heard = now;
    }
  }
  let hasChanged = false;
  for (const seat of [...seats.values()]) {
    if (now - seat.heard > SILENT_AFTER_MILLISECONDS) {
      host.dropId(seat.linkId);
      seats.delete(seat.pid);
      hasChanged = true;
    }
  }
  if (hasChanged) {
    renderRoom();
  }
  host.send(lobbyMessage());
}

// Handles one message from a guest. Unknown message types are ignored.
function onHostMessage(message, from) {
  switch (message.type) {
    case "hello":
      onHello(message, from);
      return;
    case "ping": {
      const seat = seatOfLink(from);
      if (seat) {
        seat.heard = performance.now();
      }
      return;
    }
    case "bye": {
      // On purpose: free the seat. The code stays, since others may be in.
      const seat = seatOfLink(from);
      if (seat) {
        seats.delete(seat.pid);
        leftOnPurpose.add(seat.pid);
        broadcastLobby();
      }
      return;
    }
    case "game": {
      const seat = seatOfLink(from);
      const data = cleanData(message.data);
      if (!seat || !data) {
        return;
      }
      seat.heard = performance.now();
      emitMessage({ from: seat.pid, name: seat.name, data });
      return;
    }
    default:
      return; // unknown types are ignored, never thrown on
  }
}

// Finds the seat that belongs to a link, or null.
function seatOfLink(linkId) {
  for (const seat of seats.values()) {
    if (seat.linkId === linkId) {
      return seat;
    }
  }
  return null;
}

// A guest said hello: checks its identity and protocol version, finds it a
// seat (or turns it away) and gives it a name that is unique in the roster.
function onHello(message, from) {
  const link = host.links.get(from);
  const guestPid = cleanPlayerId(readProperty(readProperty(link, "metadata"), "pid"));
  if (!guestPid || message.v !== PROTOCOL_VERSION) {
    host.dismiss(from, { type: "outdated" });
    return;
  }
  const existingSeat = seats.get(guestPid);
  if (!existingSeat && seats.size >= MAX_PLAYERS - 1) {
    host.dismiss(from, { type: "full" });
    return;
  }
  // Names must be unique in a roster, or results are ambiguous.
  let baseName = cleanName(readProperty(link.metadata, "name"));
  if (!baseName) {
    baseName = "Player";
  }
  const takenNames = new Set();
  takenNames.add(myName("Host").toLowerCase());
  for (const otherSeat of seats.values()) {
    if (otherSeat.pid !== guestPid) {
      takenNames.add(otherSeat.name.toLowerCase());
    }
  }
  let uniqueName = baseName;
  const shortenedBaseName = Array.from(baseName).slice(0, MAX_NAME_LENGTH - 3).join("");
  let suffixNumber = 2;
  while (takenNames.has(uniqueName.toLowerCase())) {
    uniqueName = `${shortenedBaseName} ${suffixNumber}`;
    suffixNumber += 1;
  }
  seats.set(guestPid, { pid: guestPid, name: uniqueName, linkId: from, heard: performance.now() });
  leftOnPurpose.delete(guestPid);
  host.send({ ...lobbyMessage(), you: guestPid }, from);
  broadcastLobby();
  // Anybody can come fishing or exploring halfway, or come back to it.
  if (fishingStart !== null) {
    host.send(fishingStart, from);
  }
}

// A guest's link closed: free its seat and tell everyone.
function onGuestLeft(linkId) {
  const seat = seatOfLink(linkId);
  if (!seat) {
    return;
  }
  seats.delete(seat.pid);
  broadcastLobby();
}

// The host removes a guest from the party.
function kick(playerIdToKick) {
  const seat = seats.get(playerIdToKick);
  if (!seat || role !== "host") {
    return;
  }
  seats.delete(playerIdToKick);
  leftOnPurpose.add(playerIdToKick);
  host.dismiss(seat.linkId, { type: "kicked" });
  broadcastLobby();
}

// Stops hosting and starts again with a brand new join code.
async function restartHosting() {
  // The host may be out fishing or exploring: whoever joins with the new code still can.
  const goingOn = fishingStart;
  stopHosting({ forget: true, tell: false });
  const isHosting = startHosting({ fresh: true });
  if (goingOn !== null) {
    fishingStart = goingOn;
    started = true;
    lobby.game = goingOn.game;
    lobby.seed = goingOn.seed;
  }
  await isHosting;
}

// Ends the host side of the party. `forget` clears the remembered code and
// role; `tell` sends every guest a "closed" message first.
function stopHosting({ forget = true, tell = true } = {}) {
  clearInterval(heartbeatTimer);
  if (host) {
    if (tell) {
      for (const seat of seats.values()) {
        host.dismiss(seat.linkId, { type: "closed" });
      }
    }
    host.close();
  }
  host = null;
  seats = new Map();
  leftOnPurpose = new Set();
  if (forget) {
    local.set(HOST_CODE_KEY, null);
    session.set(ROLE_KEY, null);
  }
  role = null;
  started = false;
  fishingStart = null;
  hasRetriedTakenCode = false;
  keepAwake(false);
  setStatus({ status: "idle" });
  renderAll();
}

// The host presses Start: checks the chosen game and seed, fetches the
// game's questions once, and sends the start message (with those questions)
// to every guest and to this device's own party game.
async function startGame() {
  if (role !== "host" || isPreparingGame) {
    return;
  }
  const gameDefinition = selectedGame();
  if (!gameDefinition) {
    return;
  }
  if (gameDefinition.id === FISHING_GAME.id) {
    startFishing();
    return;
  }
  if (gameDefinition.id === EXPLORE_GAME.id) {
    startExplore();
    return;
  }
  const isCoop = chosenPlayStyle(gameDefinition) === "coop";
  if (isCoop && hostPlayers().length > gameDefinition.coop.maxPlayers) {
    formNote(`Co-op ${coopName(gameDefinition)} takes up to ${gameDefinition.coop.maxPlayers} players.`);
    return;
  }
  let seed;
  const seedInput = findElement("partySeed");
  let typedSeedText = "";
  if (seedInput && seedInput.value) {
    typedSeedText = seedInput.value;
  }
  const typedSeed = typedSeedText.trim();
  if (typedSeed) {
    let parsedSeed = null;
    try {
      parsedSeed = parseSeed(typedSeed);
    } catch {
      parsedSeed = null;
    }
    if (!parsedSeed) {
      formNote("That seed doesn't look right.");
      return;
    }
    if (parsedSeed.code !== gameDefinition.code) {
      formNote("That seed is for a different game.");
      return;
    }
    seed = parsedSeed;
  } else {
    seed = newSeed(gameDefinition.code);
  }

  // A co-op game keeps its real seed on the host alone. Everyone else (and
  // the lobby message) only ever gets a made-up tag in its place, so a guest
  // can never work out what the rest of the team can't see.
  if (isCoop) {
    const tag = newSeed(gameDefinition.code);
    formNote("");
    fishingStart = null;
    started = true;
    lobby.game = gameDefinition.id;
    lobby.seed = tag.text;
    const coopPlayers = hostPlayers();
    if (host) {
      host.send({ type: "start", game: gameDefinition.id, seed: tag.text, context: {}, coop: 1 });
    }
    broadcastLobby();
    emitStart({ game: gameDefinition.id, seed: tag.text, realSeed: seed.text, context: {}, players: coopPlayers, isHost: true, me: HOST_PLAYER_ID, coop: true });
    return;
  }

  // The game's questions, fetched once here and handed to every player.
  isPreparingGame = true;
  formNote("Getting the game ready.");
  renderRoom();
  let context;
  try {
    context = await partyContext(gameDefinition, seed);
  } catch (error) {
    formNote(errorText(error, "Couldn't get the game ready. Check your connection and try again."));
    return;
  } finally {
    isPreparingGame = false;
    renderRoom();
  }
  if (role !== "host") {
    return;
  }
  let contextToMeasure = context;
  if (context === null || context === undefined) {
    contextToMeasure = {};
  }
  if (JSON.stringify(contextToMeasure).length > MAX_DATA_CHARS) {
    formNote("That game's too big to send to everyone.");
    return;
  }

  formNote("");
  fishingStart = null;
  started = true;
  lobby.game = gameDefinition.id;
  lobby.seed = seed.text;
  const players = hostPlayers();
  if (host) {
    host.send({ type: "start", game: gameDefinition.id, seed: seed.text, context });
  }
  broadcastLobby();
  emitStart({ game: gameDefinition.id, seed: seed.text, context, players, isHost: true, me: HOST_PLAYER_ID, coop: false });
}

// The host takes the party fishing: everybody goes to the picked pond. The
// "seed" only tells this trip from another.
function startFishing() {
  const pond = pondById(findElement("partyPond").value);
  const botCount = chosenBotCount();
  if (pond === null || !isOpenPond(pond.id) || (hostPlayers().length < 2 && botCount === 0)) {
    return;
  }
  const trip = `FISH-${generateCode()}`;
  formNote("");
  started = true;
  lobby.game = FISHING_GAME.id;
  lobby.seed = trip;
  fishingStart = { type: "start", game: FISHING_GAME.id, seed: trip, context: { pond: pond.id } };
  if (host) {
    host.send(fishingStart);
  }
  broadcastLobby();
  emitStart({ game: FISHING_GAME.id, seed: trip, context: { pond: pond.id, bots: botCount }, players: hostPlayers(), isHost: true, me: HOST_PLAYER_ID, coop: false });
}

// Host: the party has moved to another pond, so whoever comes later goes there.
function setFishingPond(pondId) {
  if (fishingStart !== null && fishingStart.game === FISHING_GAME.id) {
    fishingStart = { ...fishingStart, context: { pond: pondId } };
  }
}

// The host takes the party exploring: everybody goes to the picked map. One
// player is enough, as friends can still join. The "seed" only tells this visit
// from another.
function startExplore() {
  const map = mapById(findElement("partyExploreMap").value);
  if (map === null || !map.isOpen) {
    return;
  }
  const visit = `EXPL-${generateCode()}`;
  formNote("");
  started = true;
  lobby.game = EXPLORE_GAME.id;
  lobby.seed = visit;
  fishingStart = { type: "start", game: EXPLORE_GAME.id, seed: visit, context: { map: map.id } };
  if (host) {
    host.send(fishingStart);
  }
  broadcastLobby();
  emitStart({ game: EXPLORE_GAME.id, seed: visit, context: { map: map.id }, players: hostPlayers(), isHost: true, me: HOST_PLAYER_ID, coop: false });
}

// Host: the party has moved to another map, so whoever comes later goes there.
function setExploreMap(mapId) {
  if (fishingStart !== null && fishingStart.game === EXPLORE_GAME.id) {
    fishingStart = { ...fishingStart, context: { map: mapId } };
  }
}

// The lobby, or the party game on this device.
function setPlaying(isGameShown) {
  if (!root) {
    return;
  }
  if (!isGameShown) {
    // It may have been changed at the pond or on the map.
    showCompanyChoice(findElement("partyCompany"));
    showExploreCompany();
  }
  if (isGameShown) {
    isGameOpen = true;
  }
  findElement("partyLobby").hidden = isGameShown;
  findElement("partyPlay").hidden = !isGameShown;
  const resumeRow = findElement("partyResume");
  if (resumeRow) {
    resumeRow.hidden = isGameShown || !isGameOpen;
  }
  root.scrollIntoView({ block: "start" });
}

/* ---- guest ---- */

// Joins the party with the given code (as typed): checks it, leaves any
// hosting this device was doing, remembers the code and connects.
function joinParty(input) {
  const joinCode = normaliseCode(input);
  if (!isValidCode(joinCode)) {
    formNote(`Codes are ${CODE_LENGTH} characters long.`);
    return;
  }
  formNote("");
  if (host) {
    stopHosting({ forget: true });
  }
  code = joinCode;
  role = "guest";
  retries = 0;
  started = false;
  lobby = { players: [], game: null, seed: null };
  local.set(LAST_CODE_KEY, joinCode);
  session.set(ROLE_KEY, "guest");
  keepAwake(true);
  connectGuest();
}

// Opens a connection to the host. `nextRoute` left out: the relay if this
// code needed it last time in this tab, otherwise direct first. A newer call
// makes any older one stop (see attemptCount).
async function connectGuest(nextRoute) {
  clearTimeout(retryTimer);
  clearTimeout(relayPrefetchTimer);
  attemptCount += 1;
  const attempt = attemptCount;
  // Cleared before closing, so the old guest's "idle" is not shown.
  const oldGuest = guest;
  guest = null;
  if (oldGuest) {
    oldGuest.close();
  }
  if (nextRoute) {
    route = nextRoute;
  } else if (session.get(RELAY_KEY) === code) {
    route = "relay";
  } else {
    route = "direct";
  }
  lastHeardTime = performance.now();
  isConnectionStale = false;
  clearInterval(heartbeatTimer);
  heartbeatTimer = setInterval(guestBeat, PING_INTERVAL_MILLISECONDS / 2);

  let iceServers; // undefined: STUN only
  if (route === "relay") {
    setStatus({ status: "connecting", message: RELAY_TRYING_MESSAGE });
    renderAll();
    let pendingRelayServers = relayPrefetch;
    if (!pendingRelayServers) {
      pendingRelayServers = getRelayIceServers();
    }
    relayPrefetch = null;
    iceServers = await pendingRelayServers;
    if (attempt !== attemptCount || role !== "guest") {
      return; // left, or joined again
    }
    if (!iceServers) {
      // Relay unavailable (switched off, rate limited, offline): the same
      // message as when both routes fail.
      setStatus({ status: "unreachable" });
      return;
    }
  }

  const guestConnection = new Guest();
  guest = guestConnection;
  guestConnection.addEventListener("status", ({ detail }) => {
    if (guest === guestConnection) {
      onGuestStatus(detail);
    }
  });
  guestConnection.addEventListener("message", ({ detail }) => {
    if (guest === guestConnection) {
      onGuestMessage(detail.message);
    }
  });
  renderAll();
  let timeoutMilliseconds;
  if (route === "relay") {
    timeoutMilliseconds = RELAY_TIMEOUT_MILLISECONDS;
  }
  try {
    await guestConnection.connect(code, { pid: playerId(), name: myName("Player") }, {
      iceServers,
      timeoutMilliseconds,
    });
  } catch {
    if (guest === guestConnection) {
      setStatus({ status: "error", message: "Couldn't set up pairing. Check your connection and try again." });
    }
  }
}

let lastPingTime = 0;

// Runs several times a second while a guest: pings the host now and then, and
// marks the connection stale when the host has been silent for too long.
function guestBeat() {
  if (role !== "guest" || !guest) {
    return;
  }
  const now = performance.now();
  if (guest.status === "connected") {
    if (now - lastPingTime >= PING_INTERVAL_MILLISECONDS) {
      lastPingTime = now;
      guest.send({ type: "ping" });
    }
    const isNowStale = now - lastHeardTime > STALE_AFTER_MILLISECONDS;
    if (isNowStale !== isConnectionStale) {
      isConnectionStale = isNowStale;
      renderStatus();
    }
  }
}

// Handles a status change from the guest connection: relay fallback, early
// relay lookup, reconnect attempts after a drop, and plain status updates.
function onGuestStatus(detail) {
  const { status: connectionStatus, type: errorType } = detail;
  if (connectionStatus === "connecting" && route === "direct") {
    // Fetch the relay's servers early, in case this direct attempt fails.
    const watchedGuest = guest;
    clearTimeout(relayPrefetchTimer);
    relayPrefetchTimer = setTimeout(() => {
      if (route === "direct" && guest === watchedGuest && watchedGuest !== null && watchedGuest.status === "connecting") {
        relayPrefetch = getRelayIceServers();
      }
    }, PREFETCH_AFTER_MILLISECONDS);
  }
  if (connectionStatus === "unreachable" && route === "direct") {
    // One retry through the relay, never more. The status stays
    // "connecting": unreachable is not shown between the two attempts.
    clearTimeout(relayPrefetchTimer);
    connectGuest("relay");
    return;
  }
  if (connectionStatus === "connecting" && route === "relay") {
    let connectingMessage = detail.message;
    if (!connectingMessage) {
      connectingMessage = RELAY_TRYING_MESSAGE;
    }
    setStatus({ ...detail, message: connectingMessage });
    return;
  }
  if (connectionStatus === "connected") {
    clearTimeout(relayPrefetchTimer);
    if (route === "relay") {
      session.set(RELAY_KEY, code);
    } else {
      session.set(RELAY_KEY, null);
    }
    retries = 0;
    lastHeardTime = performance.now();
    isConnectionStale = false;
    setStatus(detail);
  } else if (connectionStatus === "dropped") {
    if (retries < MAX_RETRIES) {
      scheduleRetry();
      setStatus({ status: "connecting", message: "Lost the connection to the host. Trying to reconnect." });
    } else {
      setStatus(detail);
    }
  } else if (connectionStatus === "error" && retries > 0 && retries < MAX_RETRIES && (errorType === "peer-unavailable" || !errorType)) {
    // While reconnecting, "nobody on that code" is usually the host reloading.
    scheduleRetry();
  } else {
    setStatus(detail);
  }
}

// Tries to reconnect after a short wait that grows with each retry.
function scheduleRetry() {
  retries += 1;
  clearTimeout(retryTimer);
  retryTimer = setTimeout(() => {
    if (role === "guest") {
      connectGuest();
    }
  }, RETRY_DELAY_MILLISECONDS * retries);
}

// What a guest is told when the host ends its place in the party.
const ENDINGS = {
  full: `This party's full. It already has ${MAX_PLAYERS} players.`,
  kicked: "The host removed you from the party.",
  closed: "The host ended the party.",
  outdated: "Your copy of the site is out of date. Reload the page to update it.",
};

// Handles one message from the host: an ending, the lobby, a game start or
// game data. Unknown types are ignored.
function onGuestMessage(message) {
  lastHeardTime = performance.now();
  if (isConnectionStale) {
    isConnectionStale = false;
    renderStatus();
  }
  if (ENDINGS[message.type]) {
    endGuest(ENDINGS[message.type]);
    return;
  }
  switch (message.type) {
    case "lobby": {
      const players = cleanPlayers(message.players);
      if (!players) {
        return;
      }
      lobby = { players, game: cleanShort(message.game), seed: cleanShort(message.seed), next: cleanShort(message.next) };
      if (typeof message.you === "string") {
        lobby.you = cleanPlayerId(message.you);
      }
      renderRoom();
      return;
    }
    case "start": {
      const game = cleanShort(message.game);
      const seed = cleanShort(message.seed);
      let context = cleanData(message.context);
      if (!context) {
        context = {};
      }
      if (!game || !seed) {
        return;
      }
      started = true;
      lobby.game = game;
      lobby.seed = seed;
      renderRoom();
      emitStart({ game, seed, context, players: lobby.players, isHost: false, me: playerId(), coop: message.coop === 1 });
      return;
    }
    case "game": {
      const data = cleanData(message.data);
      if (data) {
        emitMessage({ from: HOST_PLAYER_ID, name: "Host", data });
      }
      return;
    }
    default:
      return;
  }
}

// The party is over for this device, not just the link.
function endGuest(text) {
  clearTimeout(retryTimer);
  clearInterval(heartbeatTimer);
  if (guest) {
    guest.close();
  }
  guest = null;
  role = null;
  started = false;
  session.set(ROLE_KEY, null);
  session.set(RELAY_KEY, null);
  local.set(LAST_CODE_KEY, null);
  clearTimeout(relayPrefetchTimer);
  relayPrefetch = null;
  keepAwake(false);
  setStatus({ status: "error", message: text });
  renderAll();
  missedStart = null;
  for (const handler of [...endHandlers]) {
    handler(text);
  }
}

// The guest chooses to leave: tells the host, forgets the party and clears
// the code box.
function leaveParty() {
  clearTimeout(retryTimer);
  clearInterval(heartbeatTimer);
  if (guest) {
    guest.leave();
  }
  guest = null;
  role = null;
  started = false;
  session.set(ROLE_KEY, null);
  session.set(RELAY_KEY, null);
  local.set(LAST_CODE_KEY, null);
  clearTimeout(relayPrefetchTimer);
  relayPrefetch = null;
  const codeInput = findElement("partyCode");
  if (codeInput) {
    codeInput.value = "";
  }
  missedStart = null;
  keepAwake(false);
  for (const handler of [...endHandlers]) {
    handler("You left the party.");
  }
  setStatus({ status: "idle" });
  renderAll();
}

/* ---- events out ---- */

// Tells every party game that a game has started. One game's error never
// stops the others hearing about it.
function emitStart(detail) {
  if (startHandlers.size === 0) {
    // js/play/party-play.js is still loading: it hears of this when it is in.
    missedStart = detail;
    return;
  }
  for (const handler of [...startHandlers]) {
    try {
      handler(detail);
    } catch (error) {
      console.error(error);
    }
  }
}

// Passes a game message to every party game, in the same careful way.
function emitMessage(detail) {
  for (const handler of [...messageHandlers]) {
    try {
      handler(detail);
    } catch (error) {
      console.error(error);
    }
  }
}

/* ---- rendering ---- */

// Remembers the connection status and redraws what depends on it.
function setStatus(detail) {
  let statusMessage = detail.message;
  if (!statusMessage) {
    statusMessage = "";
  }
  status = { status: detail.status, message: statusMessage };
  renderStatus();
  if (role === "host") {
    renderRoom();
  }
}

// The sentence shown under the room title for the current status.
function statusText() {
  const { status: currentStatus, message } = status;
  if (currentStatus === "error") {
    if (message) {
      return message;
    }
    return "Couldn't connect.";
  }
  if (currentStatus === "connecting") {
    if (message) {
      return message;
    }
    if (role === "host") {
      return "Setting up your party.";
    }
    return "Connecting to the host.";
  }
  if (currentStatus === "waiting") {
    return "Waiting for players. Share the code, link or QR code.";
  }
  if (currentStatus === "connected") {
    if (role === "host") {
      const playerCount = hostPlayers().length;
      let playerWord = "players";
      if (playerCount === 1) {
        playerWord = "player";
      }
      return `${playerCount} ${playerWord} in the lobby.`;
    }
    if (isConnectionStale) {
      return "The connection to the host has gone quiet. Waiting for it to come back.";
    }
    if (started) {
      return "The host started a game.";
    }
    if (route === "relay") {
      return "Connected through a relay. Waiting for the host to start.";
    }
    return "Connected. Waiting for the host to start.";
  }
  if (currentStatus === "dropped") {
    return "Lost the connection to the host.";
  }
  if (currentStatus === "unreachable") {
    return (
      "Couldn't reach the other device. Try getting both on the same wifi, or turn on a hotspot on one " +
      "and join from the other. Also check the code matches the one on screen."
    );
  }
  return "Not in a party.";
}

// Redraws the status dot, the status sentence and the Reconnect button.
function renderStatus() {
  const statusDot = findElement("partyDot");
  const statusLine = findElement("partyStatus");
  if (!statusDot || !statusLine) {
    return;
  }
  if (isConnectionStale && status.status === "connected") {
    statusDot.dataset.status = "dropped";
  } else {
    statusDot.dataset.status = status.status;
  }
  statusLine.textContent = statusText();
  const retryButton = findElement("partyRetry");
  if (retryButton) {
    retryButton.hidden = !(role === "guest" && ["dropped", "unreachable", "error"].includes(status.status) && code);
  }
}

// Shows a short note under the join form ("" clears it).
function formNote(text) {
  const noteElement = findElement("partyNote");
  if (noteElement) {
    noteElement.textContent = text;
  }
}

// Draws the QR code that joins this party (host only).
function renderQr() {
  const qrHolder = findElement("partyQr");
  if (!qrHolder) {
    return;
  }
  if (role === "host" && code) {
    qrHolder.innerHTML = qrToSvg(joinUrl(code));
  } else {
    qrHolder.innerHTML = "";
  }
  const qrSvg = qrHolder.querySelector("svg");
  if (qrSvg) {
    qrSvg.setAttribute("aria-label", "QR code that joins this party");
  }
}

let shownCode = "";

// Redraws the whole room: which panels show, the join code, the game picker,
// the guest's info line and the roster with its kick buttons.
function renderRoom() {
  if (!root) {
    return;
  }
  const isInRoom = role !== null;
  findElement("partyStart").hidden = isInRoom;
  findElement("partyRoom").hidden = !isInRoom;
  findElement("partyHostBox").hidden = role !== "host";
  findElement("partyHostGame").hidden = role !== "host";
  findElement("partyGuestGame").hidden = role !== "guest";
  const companyChoice = findElement("partyCompany");
  if (role === "host") {
    companyChoice.hidden = !isFishingPicked();
  } else {
    companyChoice.hidden = lobby.game !== FISHING_GAME.id && lobby.next !== FISHING_GAME.id;
  }
  if (!companyChoice.hidden) {
    showCompanyChoice(companyChoice);
  }
  const exploreCompany = findElement("partyExploreCompany");
  if (role === "host") {
    exploreCompany.hidden = !isExplorePicked();
  } else {
    exploreCompany.hidden = lobby.game !== EXPLORE_GAME.id && lobby.next !== EXPLORE_GAME.id;
  }
  if (!exploreCompany.hidden) {
    showExploreCompany();
  }
  if (!isInRoom) {
    return;
  }

  if (role === "host") {
    if (shownCode !== code) {
      shownCode = code;
      findElement("partyCodeText").textContent = code;
      renderQr();
    }
    const players = hostPlayers();
    lobby.players = players;
    const games = partyGames();
    const startButton = findElement("partyStartBtn");
    const gameSelect = findElement("partyGame");
    const hasNoGames = games.length === 0;
    gameSelect.disabled = hasNoGames;
    findElement("partyGameEmpty").hidden = !hasNoGames;
    if (gameSelect.dataset.count !== String(games.length)) {
      gameSelect.dataset.count = String(games.length);
      let optionsHtml = "";
      for (const game of games) {
        // A game with choices lists each one: "Close Up: All", "Close Up: Legendary", ...
        optionsHtml += `<option value="${escapeHtml(game.id)}">${escapeHtml(gameLabel(game))}</option>`;
      }
      gameSelect.innerHTML = optionsHtml;
    }
    if (wantedGameId !== "") {
      gameSelect.value = wantedGameId;
      wantedGameId = "";
    }
    // The "Play style" choice shows only for a game that has a co-op way to play.
    const pickedGame = selectedGame();
    let hasCoop = false;
    if (pickedGame && pickedGame.coop) {
      hasCoop = true;
    }
    findElement("partyStyle").hidden = !hasCoop;
    const isFishing = isFishingPicked();
    findElement("partyFishing").hidden = !isFishing;
    const isExplore = isExplorePicked();
    findElement("partyExplore").hidden = !isExplore;
    findElement("partySeedField").hidden = isFishing || isExplore;
    findElement("partyRankNote").hidden = isFishing || isExplore;
    // No more bots than there are places left.
    for (const option of findElement("partyFishingBots").options) {
      option.disabled = Number(option.value) > MAX_PLAYERS - players.length;
    }
    const isAlone = players.length < 2 && !isExplore && !(isFishing && chosenBotCount() > 0);
    let isTooManyForCoop = false;
    if (hasCoop && chosenPlayStyle(pickedGame) === "coop" && players.length > pickedGame.coop.maxPlayers) {
      isTooManyForCoop = true;
    }
    startButton.disabled = hasNoGames || isAlone || isPreparingGame || isTooManyForCoop;
    let startHint = "";
    if (!hasNoGames && isAlone) {
      startHint = "You need at least one more player to start.";
      if (isFishing) {
        startHint = "You need at least one more player or a bot to start.";
      }
    } else if (isTooManyForCoop) {
      startHint = `Co-op ${coopName(pickedGame)} takes up to ${pickedGame.coop.maxPlayers} players.`;
    }
    findElement("partyStartHint").textContent = startHint;
  } else {
    shownCode = "";
    let guestInfo = "The host hasn't picked a game yet.";
    if (lobby.next) {
      guestInfo = `Next game: ${titleOf(lobby.next)}`;
    }
    if (lobby.game) {
      let gamePrefix = "Next game";
      if (started) {
        gamePrefix = "Playing";
      }
      guestInfo = `${gamePrefix}: ${titleOf(lobby.game)}`;
    }
    findElement("partyGuestInfo").textContent = guestInfo;
  }

  let myPlayerId = playerId();
  if (role === "host") {
    myPlayerId = HOST_PLAYER_ID;
  }
  let rosterHtml = "";
  for (const player of lobby.players) {
    const isMine = player.pid === myPlayerId;
    let kickButtonHtml = "";
    if (role === "host" && !player.host) {
      kickButtonHtml = `<button class="btn btn-quiet small" type="button" data-kick="${escapeHtml(player.pid)}" aria-label="Remove ${escapeHtml(player.name)}"><span data-icon="close"></span></button>`;
    }
    let youMarkerHtml = "";
    if (isMine) {
      youMarkerHtml = ' <span class="muted">(you)</span>';
    }
    let hostBadgeHtml = "";
    if (player.host) {
      hostBadgeHtml = '<span class="badge"><span data-icon="crown"></span>Host</span>';
    }
    rosterHtml += `<li class="party-player"><span class="party-name">${escapeHtml(player.name)}${youMarkerHtml}</span>${hostBadgeHtml}${kickButtonHtml}</li>`;
  }
  findElement("partyRoster").innerHTML = rosterHtml;
  findElement("partyCount").textContent = `${lobby.players.length} of ${MAX_PLAYERS}`;
  hydrateIcons(findElement("partyRoster"));
  renderStatus();
}

// Redraws everything, including the join code and QR code.
function renderAll() {
  shownCode = "";
  renderRoom();
  renderStatus();
}

// Shows the offline banner while the browser reports no connection.
function syncOffline() {
  const offlineNote = findElement("partyOffline");
  if (offlineNote) {
    offlineNote.hidden = navigator.onLine !== false;
  }
}

/* ---- mounting ---- */

// The ponds to pick from, as HTML options.
function pondOptionsHtml() {
  let html = "";
  for (const pond of openPonds()) {
    html += `<option value="${escapeHtml(pond.id)}">${escapeHtml(pond.name)}, ${escapeHtml(pond.place)}</option>`;
  }
  return html;
}

// How many bots to pick from, as HTML options.
function botOptionsHtml() {
  let html = `<option value="0">No bots</option>`;
  for (let count = 1; count <= MOST_FISHING_BOTS; count += 1) {
    let word = "bots";
    if (count === 1) {
      word = "bot";
    }
    html += `<option value="${count}">${count} ${word}</option>`;
  }
  return html;
}

// Explore's maps to pick from, as HTML options.
function mapOptionsHtml() {
  let html = "";
  for (const map of openMaps()) {
    html += `<option value="${escapeHtml(map.id)}">${escapeHtml(map.name)}, ${escapeHtml(map.place)}</option>`;
  }
  return html;
}

// Ticks the saved choice of whom to see in Explore (it can change on the map).
function showExploreCompany() {
  for (const radio of findElement("partyExploreCompany").querySelectorAll("input[type=radio]")) {
    radio.checked = radio.value === exploreOptions.get().company;
  }
}

// Saves whom to see in Explore as it is picked. It is a choice of its own: somebody
// may want strangers on a map and none at a pond.
function followExploreCompany() {
  for (const radio of findElement("partyExploreCompany").querySelectorAll("input[type=radio]")) {
    radio.addEventListener("change", () => {
      if (radio.checked) {
        exploreOptions.set({ company: radio.value });
      }
    });
  }
  showExploreCompany();
}

const TEMPLATE = `
<div class="party stack">
  <header class="page-head"><div><p class="section-label">Party</p><h1 class="page-title">Play together</h1></div></header>
  <p class="page-sub">One of you hosts, and everyone else joins with a code, a link or a QR code.</p>
  <div class="banner warn" id="partyOffline" hidden><span data-icon="wifiOff"></span><span>You're offline. You need a connection to set up a party, but everything else still works.</span></div>

  <div class="stack" id="partyLobby">
  <div class="row" id="partyResume" hidden><button class="btn btn-primary" id="partyResumeBtn" type="button"><span data-icon="play"></span>Back to the game</button></div>
  <div class="party-grid">
  <div class="party-main stack">
  <section class="panel" id="partyStart">
    <h2 class="panel-head">Start or join a room</h2>
    <div class="panel-body">
    <label class="stack party-field">
      <span class="field-label">Your name</span>
      <input class="field" id="partyName" type="text" maxlength="${MAX_NAME_LENGTH}" autocomplete="nickname" placeholder="Player" />
    </label>
    <div class="row">
      <button class="btn btn-primary" id="partyHostBtn" type="button"><span data-icon="crown"></span>Host a party</button>
    </div>
    <div class="rule" role="presentation"></div>
    <label class="stack party-field">
      <span class="field-label">Join with a code</span>
      <span class="row party-join">
        <input class="field party-code-input" id="partyCode" type="text" maxlength="12" inputmode="text" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC123" />
        <button class="btn btn-primary" id="partyJoinBtn" type="button"><span data-icon="login"></span>Join</button>
      </span>
    </label>
    <p class="muted party-small" id="partyNote" role="status"></p>
    <p class="muted party-small">Different networks usually work fine. If a device can't connect, try the same wifi, or turn on a hotspot on one and join from the other.</p>
    </div>
  </section>

  <section class="panel" id="partyRoom" hidden>
    <h2 class="panel-head">Your room</h2>
    <div class="panel-body">
    <div class="party-statusline" role="status">
      <span class="party-dot" id="partyDot" data-status="idle" aria-hidden="true"></span>
      <span id="partyStatus">Not in a party.</span>
    </div>
    <div class="row"><button class="btn btn-quiet small" id="partyRetry" type="button" hidden><span data-icon="refresh"></span>Reconnect</button></div>

    <div class="stack party-hostbox" id="partyHostBox" hidden>
      <p class="section-label">Join code</p>
      <button class="party-code" id="partyCodeBtn" type="button"><span class="visually-hidden">Copy the join code </span><span id="partyCodeText"></span></button>
      <p class="muted party-small">Tap the code to copy it.</p>
      <div class="party-qr" id="partyQr"></div>
      <div class="row party-actions">
        <button class="btn" id="partyCopyLink" type="button"><span data-icon="link"></span>Copy link</button>
        <button class="btn" id="partyNewCode" type="button"><span data-icon="refresh"></span>New code</button>
        <button class="btn btn-quiet" id="partyStop" type="button"><span data-icon="close"></span>Stop</button>
      </div>
    </div>

    <div class="rule" role="presentation"></div>
    <div class="row party-rosterhead"><p class="section-label">Players</p><span class="badge" id="partyCount"></span></div>
    <ul class="party-roster" id="partyRoster"></ul>

    <fieldset class="party-style" id="partyCompany" hidden>${companyChoiceHtml("partyCompany")}</fieldset>
    <fieldset class="party-style" id="partyExploreCompany" hidden>
      <legend class="field-label">Who do you want to see?</legend>
      <label class="party-style-option"><input type="radio" name="partyExploreCompany" value="everyone" /><span>Everyone who's there</span></label>
      <label class="party-style-option"><input type="radio" name="partyExploreCompany" value="party" /><span>Only my party</span></label>
      <p class="muted party-small">Pick only your party and nobody outside it sees your orb or chat either.</p>
    </fieldset>
    <div class="stack" id="partyHostGame" hidden>
      <p class="section-label">Game</p>
      <select class="field" id="partyGame" aria-label="Game"></select>
      <p class="empty party-empty" id="partyGameEmpty" hidden>No games yet, but they're on the way.</p>
      <fieldset class="party-style" id="partyStyle" hidden>
        <legend class="field-label">Play style</legend>
        <label class="party-style-option"><input type="radio" name="partyStyle" id="partyStyleRace" value="race" checked /><span>Race: same puzzle, fastest wins</span></label>
        <label class="party-style-option"><input type="radio" name="partyStyle" id="partyStyleCoop" value="coop" /><span>Co-op: one team, one puzzle</span></label>
      </fieldset>
      <div class="stack" id="partyFishing" hidden>
        <label class="stack party-field">
          <span class="field-label">Pond</span>
          <select class="field" id="partyPond">${pondOptionsHtml()}</select>
        </label>
        <label class="stack party-field">
          <span class="field-label">Bots</span>
          <select class="field" id="partyFishingBots">${botOptionsHtml()}</select>
        </label>
        <p class="muted party-small">Friends can still join after you start.</p>
      </div>
      <div class="stack" id="partyExplore" hidden>
        <label class="stack party-field">
          <span class="field-label">Place</span>
          <select class="field" id="partyExploreMap">${mapOptionsHtml()}</select>
        </label>
        <p class="muted party-small">No bots here, just you and your friends. You can start on your own, and they can join any time.</p>
      </div>
      <label class="stack party-field" id="partySeedField">
        <span class="field-label">Seed (optional)</span>
        <input class="field" id="partySeed" type="text" maxlength="40" autocomplete="off" spellcheck="false" placeholder="Paste a seed to replay a game" />
      </label>
      <p class="muted party-small" id="partyRankNote">Party games never count for the ranked boards, even with a custom seed.</p>
      <div class="row">
        <button class="btn btn-primary" id="partyStartBtn" type="button" disabled><span data-icon="play"></span>Start game</button>
      </div>
      <p class="muted party-small" id="partyStartHint"></p>
    </div>

    <div class="stack" id="partyGuestGame" hidden>
      <p class="muted" id="partyGuestInfo"></p>
      <div class="row"><button class="btn" id="partyLeave" type="button"><span data-icon="logout"></span>Leave party</button></div>
    </div>
    </div>
  </section>
  </div>

  <aside class="panel party-how">
    <h2 class="panel-head">How it works</h2>
    <div class="panel-body">
      <p>Play with up to ${MAX_PLAYERS} people, each on your own device.</p>
      <ol class="party-steps">
        <li>Pick a name and host a party.</li>
        <li>Send your friends the code, link or QR code.</li>
        <li>Choose a game and hit start.</li>
        <li>You all play the same game, and see who's winning live.</li>
      </ol>
      <p class="muted party-small">Party scores don't go on the leaderboards.</p>
      <p class="muted party-small">Your devices connect directly. If they can't, they go through Cloudflare, which sees your IP addresses but not what you send.</p>
    </div>
  </aside>
  </div>
  </div>
  <div id="partyPlay" hidden></div>
</div>`;

// Asks for a leaderboard name when none is set, starting from the name typed
// here. Resolves to false when the player closed the question.
async function hasNameOrSkips() {
  const hadName = Boolean(getSettings().name);
  const canGoOn = await askForNameFirst({ suggestion: typedName() });
  if (!hadName && getSettings().name) {
    // The name they settled on is their name here too.
    hasNameBeenTyped = false;
    findElement("partyName").value = cleanName(getSettings().name);
  }
  return canGoOn;
}

// Joins with a code, after asking for a name if there is none.
async function joinWithName(input) {
  if (isValidCode(input) && !(await hasNameOrSkips())) {
    return;
  }
  joinParty(input);
}

// Builds the party view inside the given container, once, and wires up every
// button. Called by app.js the first time the party page is opened.
export function mount(container) {
  if (root === container) {
    return;
  }
  root = container;
  container.innerHTML = TEMPLATE;
  hydrateIcons(container);

  const nameInput = findElement("partyName");
  let settingsName = getSettings().name;
  if (!settingsName) {
    settingsName = "";
  }
  nameInput.value = cleanName(settingsName);
  nameInput.addEventListener("input", () => {
    hasNameBeenTyped = true;
    if (role === "host") {
      broadcastLobby();
    }
  });
  onSettingsChange(() => {
    if (!hasNameBeenTyped && !role) {
      let changedSettingsName = getSettings().name;
      if (!changedSettingsName) {
        changedSettingsName = "";
      }
      findElement("partyName").value = cleanName(changedSettingsName);
    }
  });

  const codeInput = findElement("partyCode");
  const lastCode = normaliseCode(local.get(LAST_CODE_KEY));
  if (isValidCode(lastCode)) {
    codeInput.value = lastCode;
  }
  codeInput.addEventListener("input", () => {
    const caretPosition = codeInput.selectionStart;
    codeInput.value = normaliseCode(codeInput.value);
    if (codeInput.setSelectionRange) {
      codeInput.setSelectionRange(caretPosition, caretPosition);
    }
  });
  codeInput.addEventListener("keydown", (keyEvent) => {
    if (keyEvent.key === "Enter") {
      // Else the same key press also answers the question about a name.
      keyEvent.preventDefault();
      joinWithName(codeInput.value);
    }
  });

  findElement("partyHostBtn").addEventListener("click", async () => {
    if (await hasNameOrSkips()) {
      startHosting();
    }
  });
  findElement("partyJoinBtn").addEventListener("click", () => {
    joinWithName(codeInput.value);
  });
  findElement("partyCodeBtn").addEventListener("click", async () => {
    const wasCopied = await copyText(code);
    let toastText = "Couldn't copy the code.";
    if (wasCopied) {
      toastText = "Code copied.";
    }
    toast(toastText, { kind: "info" });
  });
  findElement("partyCopyLink").addEventListener("click", async () => {
    const wasCopied = await copyText(joinUrl(code));
    let toastText = "Couldn't copy the link.";
    if (wasCopied) {
      toastText = "Link copied.";
    }
    toast(toastText, { kind: "info" });
  });
  findElement("partyNewCode").addEventListener("click", () => {
    restartHosting();
  });
  findElement("partyStop").addEventListener("click", () => {
    stopHosting();
  });
  findElement("partyLeave").addEventListener("click", () => {
    leaveParty();
  });
  findElement("partyRetry").addEventListener("click", () => {
    retries = 0;
    if (role === "guest") {
      connectGuest();
    }
  });
  findElement("partyStartBtn").addEventListener("click", startGame);
  // The game and the play style change what Start needs, so redraw the room.
  // The style is remembered for next time.
  if (local.get(PLAY_STYLE_KEY) === "coop") {
    findElement("partyStyleCoop").checked = true;
  }
  findElement("partyGame").addEventListener("change", () => {
    forgetWantedGame();
    broadcastLobby();
  });
  findElement("partyFishingBots").addEventListener("change", renderRoom);
  followCompanyChoice(findElement("partyCompany"));
  followExploreCompany();
  for (const styleRadio of [findElement("partyStyleRace"), findElement("partyStyleCoop")]) {
    styleRadio.addEventListener("change", () => {
      if (findElement("partyStyleCoop").checked) {
        local.set(PLAY_STYLE_KEY, "coop");
      } else {
        local.set(PLAY_STYLE_KEY, "race");
      }
      renderRoom();
    });
  }
  findElement("partyResumeBtn").addEventListener("click", () => {
    setPlaying(true);
  });

  // Party games: played in this view (js/play/party-play.js).
  import("./play/party-play.js")
    .then(({ attach }) => {
      return attach(findElement("partyPlay"), { onPartyStart, onPartyMessage, onPartyEnd, sendToParty, sendToPlayer, partyState, setPlaying, setFishingPond, setExploreMap });
    })
    .catch((error) => {
      console.warn("party games failed to load:", error);
    });
  findElement("partyRoster").addEventListener("click", (clickEvent) => {
    const kickButton = clickEvent.target.closest("[data-kick]");
    if (kickButton) {
      kick(kickButton.dataset.kick);
    }
  });

  window.addEventListener("online", syncOffline);
  window.addEventListener("offline", syncOffline);
  syncOffline();
  renderAll();

  if (pendingJoinCode) {
    const codeToJoin = pendingJoinCode;
    pendingJoinCode = "";
    openJoin(codeToJoin);
  }
}

// Called by app.js every time the view is shown. Picks up where a reload left
// off: the host republishes its code, a guest reconnects to its last one.
export function show() {
  if (!root) {
    return;
  }
  syncOffline();
  readWantedGame();
  if (role === "host" && wantedGameId !== "") {
    // Already hosting: pick it, then tell the others what's next.
    renderRoom();
    broadcastLobby();
  }
  const previousRole = session.get(ROLE_KEY);
  if (!role && previousRole === "host") {
    startHosting();
  } else if (!role && previousRole === "guest" && isValidCode(local.get(LAST_CODE_KEY))) {
    joinParty(local.get(LAST_CODE_KEY));
  }
  if (role) {
    keepAwake(true);
  }
}

// A /join?id=CODE link: show the lobby with the code filled in and connect.
export function openJoin(input) {
  const joinCode = normaliseCode(input);
  if (!root) {
    pendingJoinCode = joinCode;
    return;
  }
  // The invite has been read: show /party in its place, so a reload or a
  // shared address does not join again.
  navigate("/party", { replace: true });
  findElement("partyCode").value = joinCode;
  if (isValidCode(joinCode)) {
    joinWithName(joinCode);
  } else {
    formNote(`Codes are ${CODE_LENGTH} characters long.`);
  }
}

/* ---- API for games ---- */

// handler({ game, seed, context, players, isHost, me, coop, realSeed }); returns an unsubscribe.
// coop is true for a co-op game: `seed` is then only a decoy tag, and the host
// (alone) also gets `realSeed`.
export function onPartyStart(handler) {
  startHandlers.add(handler);
  if (missedStart !== null) {
    const detail = missedStart;
    missedStart = null;
    // Once whoever is asking has set up the rest.
    queueMicrotask(() => {
      handler(detail);
    });
  }
  return () => {
    return startHandlers.delete(handler);
  };
}

// handler({ from, name, data }); `from` is a player id, or "host". Returns an unsubscribe.
export function onPartyMessage(handler) {
  messageHandlers.add(handler);
  return () => {
    return messageHandlers.delete(handler);
  };
}

// handler(text) is called on a guest's device when they are no longer in the
// party; text says why. Returns an unsubscribe.
export function onPartyEnd(handler) {
  endHandlers.add(handler);
  return () => {
    return endHandlers.delete(handler);
  };
}

// An object of at most a few KB. A guest sends to the host only; the host
// sends to every guest. The host does not relay guest messages to other
// guests, so a game that wants that rebroadcasts what it validated.
// Returns true when the message was handed to the connection.
export function sendToParty(message) {
  const data = cleanData(message);
  if (!data) {
    return false;
  }
  if (role === "host" && host) {
    host.send({ type: "game", data });
    return true;
  }
  if (role === "guest" && guest !== null && guest.status === "connected") {
    guest.send({ type: "game", data });
    return true;
  }
  return false;
}

// Host only: sends a game message to one player instead of everyone (a
// co-op game's private views). Same size limit as sendToParty. Returns true
// when the message was handed to that player's connection.
export function sendToPlayer(playerIdToSendTo, message) {
  const data = cleanData(message);
  if (!data || role !== "host" || !host) {
    return false;
  }
  const seat = seats.get(playerIdToSendTo);
  if (!seat) {
    return false;
  }
  host.send({ type: "game", data }, seat.linkId);
  return true;
}

// A snapshot of the party for the party games: role, code, status, the
// current game and seed, this player's id (`me`), a copy of the roster and
// (host only) `left`, the pids that left on purpose or were removed and
// haven't come back. Someone missing from the roster but not in `left` may
// only have lost their connection for a moment.
export function partyState() {
  let partyCode = "";
  if (role) {
    partyCode = code;
  }
  let myPlayerId = null;
  if (role === "host") {
    myPlayerId = HOST_PLAYER_ID;
  } else if (role === "guest") {
    myPlayerId = playerId();
  }
  const rosterCopy = [];
  for (const player of lobby.players) {
    rosterCopy.push({ ...player });
  }
  let leftCopy = [];
  if (role === "host") {
    leftCopy = [...leftOnPurpose];
  }
  return {
    role,
    code: partyCode,
    status: status.status,
    started,
    game: lobby.game,
    seed: lobby.seed,
    me: myPlayerId,
    relay: role === "guest" && status.status === "connected" && route === "relay",
    players: rosterCopy,
    left: leftCopy,
  };
}

/* ---- lifecycle ---- */

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" || !role) {
    return;
  }
  keepAwake(true);
  // Back from the background with a channel that died meanwhile. Not for
  // unreachable: the network has not changed, so the result will not either.
  if (role === "guest" && status.status === "dropped" && code) {
    retries = 0;
    connectGuest();
  }
});
