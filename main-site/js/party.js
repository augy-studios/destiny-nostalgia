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

import {
  Host, Guest, generateCode, normaliseCode, isValidCode, CODE_LENGTH, PROTOCOL_VERSION,
  getRelayIceServers, RELAY_TIMEOUT_MS,
} from "./engine/p2p.js";
import { newSeed, parseSeed } from "./engine/seed.js";
import { partyContext } from "./engine/client.js";
import { errorText } from "./api.js";
import { listGames } from "./games/index.js";
import { getSettings, onSettingsChange } from "./settings.js";
import { qrToSvg } from "./qr.js";
import { escapeHtml, hydrateIcons, copyText, toast } from "./ui.js";
import { navigate } from "./router.js";

export const MAX_PLAYERS = 8;
const HOST_PID = "host";
const MAX_NAME = 20;
const MAX_DATA_CHARS = 16000;

const HOST_CODE_KEY = "destinycorridors.party.hostCode";
const LAST_CODE_KEY = "destinycorridors.party.lastCode";
const PID_KEY = "destinycorridors.party.pid";
// Session storage: this tab was in a party, so a reload goes back to it.
const ROLE_KEY = "destinycorridors.party.role";
// Session storage: the code that last needed the relay, so a reconnect to it
// goes straight through the relay instead of failing the direct path first.
const RELAY_KEY = "destinycorridors.party.relayCode";

const BEAT_MS = 500; // host lobby heartbeat
const PING_MS = 1000; // guest ping when idle
const STALE_MS = 2000; // guest: nothing from the host for this long
const SILENT_MS = 5000; // host: nothing from a guest for this long
const RETRY_MS = 2000;
const RETRIES = 4;
const PREFETCH_AFTER_MS = 5000; // warm the relay while a slow direct attempt runs
const RELAY_TRYING = "Trying another route to the host.";

const store = (kind) => ({
  get(key) {
    try {
      return window[kind].getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      if (value == null) window[kind].removeItem(key);
      else window[kind].setItem(key, value);
    } catch {
      // Blocked storage: nothing remembered, nothing broken.
    }
  },
});
const local = store("localStorage");
const session = store("sessionStorage");

/* ---- state ---- */

let root = null; // the section
let pendingJoin = ""; // openJoin called before mount
let role = null; // null, "host" or "guest"
let host = null; // p2p Host
let guest = null; // p2p Guest
let code = "";
let status = { status: "idle", message: "" };
let seats = new Map(); // host side: pid -> { pid, name, linkId, heard }
let lobby = { players: [], game: null, seed: null }; // what the roster shows
let started = false;
let retriedTaken = false;
let retries = 0;
let retryTimer = null;
let lastHeard = 0;
let stale = false;
let wakeLock = null;
let nameTouched = false;
let beat = null;
let route = "direct"; // guest: "direct" (STUN only) or "relay" (STUN plus TURN)
let attempts = 0; // guest: bumped by every connect, so a stale one stops
let prefetch = null; // guest: a pending getRelayIceServers()
let prefetchTimer = null;
let preparing = false; // host: fetching a game's questions before the start
let gameOpen = false; // a party game is on this device, shown or not

const startHandlers = new Set();
const messageHandlers = new Set();

const $ = (id) => root?.querySelector(`#${id}`);

/* ---- validation (everything from the wire goes through these) ---- */

function cleanName(value) {
  if (typeof value !== "string") return "";
  const text = value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  return Array.from(text).slice(0, MAX_NAME).join("").trim();
}

const cleanPid = (value) => (typeof value === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(value) ? value : null);

function cleanShort(value) {
  return typeof value === "string" && value.length > 0 && value.length <= 40 && /^[\w .:-]+$/.test(value) ? value : null;
}

function cleanData(value) {
  if (!value || typeof value !== "object") return null;
  try {
    return JSON.stringify(value).length <= MAX_DATA_CHARS ? value : null;
  } catch {
    return null;
  }
}

function cleanPlayers(list) {
  if (!Array.isArray(list)) return null;
  const out = [];
  for (const p of list.slice(0, MAX_PLAYERS)) {
    const pid = p?.pid === HOST_PID ? HOST_PID : cleanPid(p?.pid);
    const name = cleanName(p?.name);
    if (!pid || !name) continue;
    out.push({ pid, name, host: pid === HOST_PID });
  }
  return out;
}

/* ---- small helpers ---- */

function playerId() {
  let pid = local.get(PID_KEY);
  if (!cleanPid(pid)) {
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    pid = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    local.set(PID_KEY, pid);
  }
  return pid;
}

const typedName = () => cleanName($("partyName")?.value || "");
const myName = (fallback) => typedName() || cleanName(getSettings().name || "") || fallback;
const joinUrl = (c) => `${location.origin}/join?id=${c}`;
const titleOf = (id) => listGames().find((g) => g.id === id)?.title || id;

async function keepAwake(on) {
  if (!on) {
    const lock = wakeLock;
    wakeLock = null;
    lock?.release?.().catch(() => {});
    return;
  }
  if (wakeLock || !("wakeLock" in navigator) || document.hidden) return;
  try {
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", () => (wakeLock = null));
  } catch {
    // Refused or unsupported. The screen may sleep; that is all.
  }
}

/* ---- host ---- */

function hostPlayers() {
  const list = [{ pid: HOST_PID, name: myName("Host"), host: true }];
  for (const s of seats.values()) list.push({ pid: s.pid, name: s.name, host: false });
  return list;
}

function lobbyMessage() {
  return { type: "lobby", players: hostPlayers(), game: lobby.game, seed: lobby.seed };
}

function broadcastLobby() {
  if (role !== "host") return;
  lobby.players = hostPlayers();
  host?.send(lobbyMessage());
  renderRoom();
}

async function startHosting({ fresh = false } = {}) {
  if (host) return;
  role = "host";
  session.set(ROLE_KEY, "host");
  seats = new Map();
  lobby = { players: [], game: null, seed: null };
  started = false;

  const stored = local.get(HOST_CODE_KEY);
  code = !fresh && isValidCode(stored) ? stored : generateCode();
  local.set(HOST_CODE_KEY, code);

  const h = new Host({ maxGuests: MAX_PLAYERS - 1 });
  host = h;
  h.addEventListener("status", ({ detail }) => host === h && onHostStatus(detail));
  h.addEventListener("message", ({ detail }) => host === h && onHostMessage(detail.message, detail.from));
  h.addEventListener("leave", ({ detail }) => host === h && onGuestLeft(detail.id));

  setStatus({ status: "connecting" });
  keepAwake(true);
  clearInterval(beat);
  beat = setInterval(hostBeat, BEAT_MS);
  renderRoom();
  try {
    await h.start(code);
  } catch {
    if (host === h) {
      host = null;
      setStatus({ status: "error", message: "Could not load pairing. Check your connection." });
    }
  }
}

function onHostStatus(detail) {
  if (detail.taken && !retriedTaken) {
    // Something else holds this code (another tab, or the broker still
    // releasing it after a reload). Publish a fresh one, once, silently.
    retriedTaken = true;
    restartHosting();
    return;
  }
  if (detail.status === "waiting" || detail.status === "connected") retriedTaken = false;
  setStatus(detail);
}

function hostBeat() {
  if (role !== "host" || !host) return;
  const now = performance.now();
  let changed = false;
  for (const seat of [...seats.values()]) {
    if (now - seat.heard > SILENT_MS) {
      host.dropId(seat.linkId);
      seats.delete(seat.pid);
      changed = true;
    }
  }
  if (changed) renderRoom();
  host.send(lobbyMessage());
}

function onHostMessage(message, from) {
  switch (message.type) {
    case "hello":
      return onHello(message, from);
    case "ping": {
      const seat = seatOfLink(from);
      if (seat) seat.heard = performance.now();
      return;
    }
    case "bye": {
      // On purpose: free the seat. The code stays, since others may be in.
      const seat = seatOfLink(from);
      if (seat) {
        seats.delete(seat.pid);
        broadcastLobby();
      }
      return;
    }
    case "game": {
      const seat = seatOfLink(from);
      const data = cleanData(message.data);
      if (!seat || !data) return;
      seat.heard = performance.now();
      emitMessage({ from: seat.pid, name: seat.name, data });
      return;
    }
    default:
      return; // unknown types are ignored, never thrown on
  }
}

function seatOfLink(linkId) {
  for (const s of seats.values()) if (s.linkId === linkId) return s;
  return null;
}

function onHello(message, from) {
  const link = host.links.get(from);
  const pid = cleanPid(link?.metadata?.pid);
  if (!pid || message.v !== PROTOCOL_VERSION) {
    host.dismiss(from, { type: "outdated" });
    return;
  }
  const existing = seats.get(pid);
  if (!existing && seats.size >= MAX_PLAYERS - 1) {
    host.dismiss(from, { type: "full" });
    return;
  }
  // Names must be unique in a roster, or results are ambiguous.
  const base = cleanName(link.metadata?.name) || "Player";
  const taken = new Set([myName("Host"), ...[...seats.values()].filter((s) => s.pid !== pid).map((s) => s.name)].map((n) => n.toLowerCase()));
  let name = base;
  for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${Array.from(base).slice(0, MAX_NAME - 3).join("")} ${n}`;
  seats.set(pid, { pid, name, linkId: from, heard: performance.now() });
  host.send({ ...lobbyMessage(), you: pid }, from);
  broadcastLobby();
}

function onGuestLeft(linkId) {
  const seat = seatOfLink(linkId);
  if (!seat) return;
  seats.delete(seat.pid);
  broadcastLobby();
}

function kick(pid) {
  const seat = seats.get(pid);
  if (!seat || role !== "host") return;
  seats.delete(pid);
  host.dismiss(seat.linkId, { type: "kicked" });
  broadcastLobby();
}

async function restartHosting() {
  stopHosting({ forget: true, tell: false });
  await startHosting({ fresh: true });
}

function stopHosting({ forget = true, tell = true } = {}) {
  clearInterval(beat);
  if (host) {
    if (tell) for (const seat of seats.values()) host.dismiss(seat.linkId, { type: "closed" });
    host.close();
  }
  host = null;
  seats = new Map();
  if (forget) {
    local.set(HOST_CODE_KEY, null);
    session.set(ROLE_KEY, null);
  }
  role = null;
  started = false;
  retriedTaken = false;
  keepAwake(false);
  setStatus({ status: "idle" });
  renderAll();
}

async function startGame() {
  if (role !== "host" || preparing) return;
  const select = $("partyGame");
  const def = listGames().find((g) => g.id === select?.value);
  if (!def) return;
  let seed;
  const typed = ($("partySeed")?.value || "").trim();
  if (typed) {
    let parsed = null;
    try {
      parsed = parseSeed(typed);
    } catch {
      parsed = null;
    }
    if (!parsed) return formNote("That is not a valid seed.");
    if (parsed.code !== def.code) return formNote("That seed is for a different game.");
    seed = parsed;
  } else {
    seed = newSeed(def.code);
  }

  // The game's questions, fetched once here and handed to every player.
  preparing = true;
  formNote("Getting the game ready.");
  renderRoom();
  let context;
  try {
    context = await partyContext(def, seed);
  } catch (err) {
    formNote(errorText(err, "Getting the game ready needs a connection."));
    return;
  } finally {
    preparing = false;
    renderRoom();
  }
  if (role !== "host") return;
  if (JSON.stringify(context ?? {}).length > MAX_DATA_CHARS) return formNote("That game is too big to send to the party.");

  formNote("");
  started = true;
  lobby.game = def.id;
  lobby.seed = seed.text;
  const players = hostPlayers();
  host?.send({ type: "start", game: def.id, seed: seed.text, context });
  broadcastLobby();
  emitStart({ game: def.id, seed: seed.text, context, players, isHost: true, me: HOST_PID });
}

// The lobby, or the party game on this device.
function setPlaying(on) {
  if (!root) return;
  if (on) gameOpen = true;
  $("partyLobby").hidden = on;
  $("partyPlay").hidden = !on;
  const resume = $("partyResume");
  if (resume) resume.hidden = on || !gameOpen;
  root.scrollIntoView({ block: "start" });
}

/* ---- guest ---- */

function joinParty(input) {
  const c = normaliseCode(input);
  if (!isValidCode(c)) {
    formNote(`A code is ${CODE_LENGTH} characters.`);
    return;
  }
  formNote("");
  if (host) stopHosting({ forget: true });
  code = c;
  role = "guest";
  retries = 0;
  started = false;
  lobby = { players: [], game: null, seed: null };
  local.set(LAST_CODE_KEY, c);
  session.set(ROLE_KEY, "guest");
  keepAwake(true);
  connectGuest();
}

// `nextRoute` left out: the relay if this code needed it last time in this
// tab, otherwise direct first.
async function connectGuest(nextRoute) {
  clearTimeout(retryTimer);
  clearTimeout(prefetchTimer);
  const attempt = ++attempts;
  // Cleared before closing, so the old guest's "idle" is not shown.
  const old = guest;
  guest = null;
  old?.close();
  route = nextRoute || (session.get(RELAY_KEY) === code ? "relay" : "direct");
  lastHeard = performance.now();
  stale = false;
  clearInterval(beat);
  beat = setInterval(guestBeat, PING_MS / 2);

  let iceServers; // undefined: STUN only
  if (route === "relay") {
    setStatus({ status: "connecting", message: RELAY_TRYING });
    renderAll();
    const pending = prefetch || getRelayIceServers();
    prefetch = null;
    iceServers = await pending;
    if (attempt !== attempts || role !== "guest") return; // left, or joined again
    if (!iceServers) {
      // Relay unavailable (switched off, rate limited, offline): the same
      // message as when both routes fail.
      setStatus({ status: "unreachable" });
      return;
    }
  }

  const g = new Guest();
  guest = g;
  g.addEventListener("status", ({ detail }) => guest === g && onGuestStatus(detail));
  g.addEventListener("message", ({ detail }) => guest === g && onGuestMessage(detail.message));
  renderAll();
  try {
    await g.connect(code, { pid: playerId(), name: myName("Player") }, {
      iceServers,
      timeoutMs: route === "relay" ? RELAY_TIMEOUT_MS : undefined,
    });
  } catch {
    if (guest === g) setStatus({ status: "error", message: "Could not load pairing. Check your connection." });
  }
}

let lastPing = 0;
function guestBeat() {
  if (role !== "guest" || !guest) return;
  const now = performance.now();
  if (guest.status === "connected") {
    if (now - lastPing >= PING_MS) {
      lastPing = now;
      guest.send({ type: "ping" });
    }
    const nowStale = now - lastHeard > STALE_MS;
    if (nowStale !== stale) {
      stale = nowStale;
      renderStatus();
    }
  }
}

function onGuestStatus(detail) {
  const { status: s, type } = detail;
  if (s === "connecting" && route === "direct") {
    // Fetch the relay's servers early, in case this direct attempt fails.
    const g = guest;
    clearTimeout(prefetchTimer);
    prefetchTimer = setTimeout(() => {
      if (route === "direct" && guest === g && g?.status === "connecting") prefetch = getRelayIceServers();
    }, PREFETCH_AFTER_MS);
  }
  if (s === "unreachable" && route === "direct") {
    // One retry through the relay, never more. The status stays
    // "connecting": unreachable is not shown between the two attempts.
    clearTimeout(prefetchTimer);
    connectGuest("relay");
    return;
  }
  if (s === "connecting" && route === "relay") {
    setStatus({ ...detail, message: detail.message || RELAY_TRYING });
    return;
  }
  if (s === "connected") {
    clearTimeout(prefetchTimer);
    session.set(RELAY_KEY, route === "relay" ? code : null);
    retries = 0;
    lastHeard = performance.now();
    stale = false;
    setStatus(detail);
  } else if (s === "dropped") {
    if (retries < RETRIES) {
      scheduleRetry();
      setStatus({ status: "connecting", message: "Lost the connection to the host. Reconnecting." });
    } else {
      setStatus(detail);
    }
  } else if (s === "error" && retries > 0 && retries < RETRIES && (type === "peer-unavailable" || !type)) {
    // While reconnecting, "nobody on that code" is usually the host reloading.
    scheduleRetry();
  } else {
    setStatus(detail);
  }
}

function scheduleRetry() {
  retries += 1;
  clearTimeout(retryTimer);
  retryTimer = setTimeout(() => role === "guest" && connectGuest(), RETRY_MS * retries);
}

const ENDINGS = {
  full: `This party is full: it has ${MAX_PLAYERS} players already.`,
  kicked: "The host removed you from the party.",
  closed: "The host ended the party.",
  outdated: "This device has an older version of the site. Reload the page to update it.",
};

function onGuestMessage(message) {
  lastHeard = performance.now();
  if (stale) {
    stale = false;
    renderStatus();
  }
  if (ENDINGS[message.type]) {
    endGuest(ENDINGS[message.type]);
    return;
  }
  switch (message.type) {
    case "lobby": {
      const players = cleanPlayers(message.players);
      if (!players) return;
      lobby = { players, game: cleanShort(message.game), seed: cleanShort(message.seed) };
      if (typeof message.you === "string") lobby.you = cleanPid(message.you);
      renderRoom();
      return;
    }
    case "start": {
      const game = cleanShort(message.game);
      const seed = cleanShort(message.seed);
      const context = cleanData(message.context) || {};
      if (!game || !seed) return;
      started = true;
      lobby.game = game;
      lobby.seed = seed;
      renderRoom();
      emitStart({ game, seed, context, players: lobby.players, isHost: false, me: playerId() });
      return;
    }
    case "game": {
      const data = cleanData(message.data);
      if (data) emitMessage({ from: HOST_PID, name: "Host", data });
      return;
    }
    default:
      return;
  }
}

// The party is over for this device, not just the link.
function endGuest(text) {
  clearTimeout(retryTimer);
  clearInterval(beat);
  guest?.close();
  guest = null;
  role = null;
  started = false;
  session.set(ROLE_KEY, null);
  session.set(RELAY_KEY, null);
  local.set(LAST_CODE_KEY, null);
  clearTimeout(prefetchTimer);
  prefetch = null;
  keepAwake(false);
  setStatus({ status: "error", message: text });
  renderAll();
}

function leaveParty() {
  clearTimeout(retryTimer);
  clearInterval(beat);
  guest?.leave();
  guest = null;
  role = null;
  started = false;
  session.set(ROLE_KEY, null);
  session.set(RELAY_KEY, null);
  local.set(LAST_CODE_KEY, null);
  clearTimeout(prefetchTimer);
  prefetch = null;
  const input = $("partyCode");
  if (input) input.value = "";
  keepAwake(false);
  setStatus({ status: "idle" });
  renderAll();
}

/* ---- events out ---- */

function emitStart(detail) {
  for (const fn of [...startHandlers]) {
    try {
      fn(detail);
    } catch (err) {
      console.error(err);
    }
  }
}

function emitMessage(detail) {
  for (const fn of [...messageHandlers]) {
    try {
      fn(detail);
    } catch (err) {
      console.error(err);
    }
  }
}

/* ---- rendering ---- */

function setStatus(detail) {
  status = { status: detail.status, message: detail.message || "" };
  renderStatus();
  if (role === "host") renderRoom();
}

function statusText() {
  const { status: s, message } = status;
  if (s === "error") return message || "The connection failed.";
  if (s === "connecting") return message || (role === "host" ? "Setting up the party." : "Connecting to the host.");
  if (s === "waiting") return "Waiting for players. Share the code, the link or the QR code.";
  if (s === "connected") {
    if (role === "host") {
      const n = hostPlayers().length;
      return `${n} ${n === 1 ? "player" : "players"} in the lobby.`;
    }
    return stale
      ? "The connection to the host looks stale. Waiting for it to come back."
      : started
        ? "The host started a game."
        : route === "relay"
          ? "Connected through a relay. Waiting for the host to start."
          : "Connected. Waiting for the host to start.";
  }
  if (s === "dropped") return "Lost the connection to the host.";
  if (s === "unreachable") {
    return (
      "Could not reach the other device. Try joining the same wifi, or turn on a hotspot on one " +
      "and join it from the other. Check the code is still the one on screen."
    );
  }
  return "Not in a party.";
}

function renderStatus() {
  const dot = $("partyDot");
  const line = $("partyStatus");
  if (!dot || !line) return;
  dot.dataset.status = stale && status.status === "connected" ? "dropped" : status.status;
  line.textContent = statusText();
  const retry = $("partyRetry");
  if (retry) retry.hidden = !(role === "guest" && ["dropped", "unreachable", "error"].includes(status.status) && code);
}

function formNote(text) {
  const note = $("partyNote");
  if (note) note.textContent = text;
}

function renderQr() {
  const holder = $("partyQr");
  if (!holder) return;
  holder.innerHTML = role === "host" && code ? qrToSvg(joinUrl(code)) : "";
  const svg = holder.querySelector("svg");
  if (svg) svg.setAttribute("aria-label", "QR code that joins this party");
}

let shownCode = "";
function renderRoom() {
  if (!root) return;
  const inRoom = role !== null;
  $("partyStart").hidden = inRoom;
  $("partyRoom").hidden = !inRoom;
  $("partyHostBox").hidden = role !== "host";
  $("partyHostGame").hidden = role !== "host";
  $("partyGuestGame").hidden = role !== "guest";
  if (!inRoom) return;

  if (role === "host") {
    if (shownCode !== code) {
      shownCode = code;
      $("partyCodeText").textContent = code;
      renderQr();
    }
    const players = hostPlayers();
    lobby.players = players;
    const games = listGames();
    const btn = $("partyStartBtn");
    const select = $("partyGame");
    const empty = games.length === 0;
    select.disabled = empty;
    $("partyGameEmpty").hidden = !empty;
    if (select.dataset.count !== String(games.length)) {
      select.dataset.count = String(games.length);
      select.innerHTML = games.map((g) => `<option value="${escapeHtml(g.id)}">${escapeHtml(g.title)}</option>`).join("");
    }
    const alone = players.length < 2;
    btn.disabled = empty || alone || preparing;
    $("partyStartHint").textContent = empty ? "" : alone ? "Waiting for at least one more player." : "";
  } else {
    shownCode = "";
    $("partyGuestInfo").textContent = lobby.game
      ? `${started ? "Playing" : "Next game"}: ${titleOf(lobby.game)}`
      : "The host has not picked a game yet.";
  }

  const me = role === "host" ? HOST_PID : playerId();
  $("partyRoster").innerHTML = lobby.players
    .map((p) => {
      const mine = p.pid === me;
      const kickBtn =
        role === "host" && !p.host
          ? `<button class="btn btn-quiet small" type="button" data-kick="${escapeHtml(p.pid)}" aria-label="Remove ${escapeHtml(p.name)}"><span data-icon="close"></span></button>`
          : "";
      return `<li class="party-player"><span class="party-name">${escapeHtml(p.name)}${mine ? ' <span class="muted">(you)</span>' : ""}</span>${
        p.host ? '<span class="badge"><span data-icon="crown"></span>Host</span>' : ""
      }${kickBtn}</li>`;
    })
    .join("");
  $("partyCount").textContent = `${lobby.players.length} of ${MAX_PLAYERS}`;
  hydrateIcons($("partyRoster"));
  renderStatus();
}

function renderAll() {
  shownCode = "";
  renderRoom();
  renderStatus();
}

function syncOffline() {
  const note = $("partyOffline");
  if (note) note.hidden = navigator.onLine !== false;
}

/* ---- mounting ---- */

const TEMPLATE = `
<div class="party stack">
  <header class="page-head"><div><p class="section-label">Party</p><h1 class="page-title">Play together</h1></div></header>
  <p class="page-sub">One device hosts, everyone else joins with a code, a link or a QR code.</p>
  <div class="banner warn" id="partyOffline" hidden><span data-icon="wifiOff"></span><span>You are offline. Pairing needs a connection; everything else still works.</span></div>

  <div class="stack" id="partyLobby">
  <div class="row" id="partyResume" hidden><button class="btn btn-primary" id="partyResumeBtn" type="button"><span data-icon="play"></span>Back to the game</button></div>
  <div class="party-grid">
  <div class="party-main stack">
  <section class="panel" id="partyStart">
    <h2 class="panel-head">Start or join a room</h2>
    <div class="panel-body">
    <label class="stack party-field">
      <span class="field-label">Your name</span>
      <input class="field" id="partyName" type="text" maxlength="${MAX_NAME}" autocomplete="nickname" placeholder="Player" />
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
    <p class="muted party-small">Different networks usually work. If a device cannot connect, join the same wifi, or turn on a hotspot on one and join it from the other.</p>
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
      <button class="party-code" id="partyCodeBtn" type="button" aria-label="Copy the join code"><span id="partyCodeText"></span></button>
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

    <div class="stack" id="partyHostGame" hidden>
      <p class="section-label">Game</p>
      <select class="field" id="partyGame" aria-label="Game"></select>
      <p class="empty party-empty" id="partyGameEmpty" hidden>No games yet. They are on the way.</p>
      <label class="stack party-field">
        <span class="field-label">Seed (optional)</span>
        <input class="field" id="partySeed" type="text" maxlength="40" autocomplete="off" spellcheck="false" placeholder="Paste a seed to replay a game" />
      </label>
      <p class="muted party-small">Party games are unverified and never ranked, with or without a custom seed.</p>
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
      <p>Play together with up to ${MAX_PLAYERS} people. One device hosts and the others join with a code, a link or a QR code.</p>
      <ol class="party-steps">
        <li>Pick a name and host a party.</li>
        <li>Share the join code, link or QR code.</li>
        <li>Choose a game and start it for everyone.</li>
        <li>Everyone plays the same game on their own device, at their own pace, with live standings.</li>
      </ol>
      <p class="muted party-small">Party scores are unverified and never ranked.</p>
      <p class="muted party-small">Devices connect to each other directly. When they cannot, the connection goes through Cloudflare's relay, which sees both devices' IP addresses but not what is sent: the link stays encrypted end to end.</p>
    </div>
  </aside>
  </div>
  </div>
  <div id="partyPlay" hidden></div>
</div>`;

export function mount(el) {
  if (root === el) return;
  root = el;
  el.innerHTML = TEMPLATE;
  hydrateIcons(el);

  const name = $("partyName");
  name.value = cleanName(getSettings().name || "");
  name.addEventListener("input", () => {
    nameTouched = true;
    if (role === "host") broadcastLobby();
  });
  onSettingsChange(() => {
    if (!nameTouched && !role) $("partyName").value = cleanName(getSettings().name || "");
  });

  const codeInput = $("partyCode");
  const last = normaliseCode(local.get(LAST_CODE_KEY));
  if (isValidCode(last)) codeInput.value = last;
  codeInput.addEventListener("input", () => {
    const at = codeInput.selectionStart;
    codeInput.value = normaliseCode(codeInput.value);
    codeInput.setSelectionRange?.(at, at);
  });
  codeInput.addEventListener("keydown", (e) => e.key === "Enter" && joinParty(codeInput.value));

  $("partyHostBtn").addEventListener("click", () => startHosting());
  $("partyJoinBtn").addEventListener("click", () => joinParty(codeInput.value));
  $("partyCodeBtn").addEventListener("click", async () => toast((await copyText(code)) ? "Code copied." : "Could not copy the code.", { kind: "info" }));
  $("partyCopyLink").addEventListener("click", async () => toast((await copyText(joinUrl(code))) ? "Link copied." : "Could not copy the link.", { kind: "info" }));
  $("partyNewCode").addEventListener("click", () => restartHosting());
  $("partyStop").addEventListener("click", () => stopHosting());
  $("partyLeave").addEventListener("click", () => leaveParty());
  $("partyRetry").addEventListener("click", () => {
    retries = 0;
    if (role === "guest") connectGuest();
  });
  $("partyStartBtn").addEventListener("click", startGame);
  $("partyResumeBtn").addEventListener("click", () => setPlaying(true));

  // Party games: played in this view (js/play/party-play.js).
  import("./play/party-play.js")
    .then(({ attach }) => attach($("partyPlay"), { onPartyStart, onPartyMessage, sendToParty, partyState, setPlaying }))
    .catch((err) => console.warn("party games failed to load:", err));
  $("partyRoster").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-kick]");
    if (btn) kick(btn.dataset.kick);
  });

  window.addEventListener("online", syncOffline);
  window.addEventListener("offline", syncOffline);
  syncOffline();
  renderAll();

  if (pendingJoin) {
    const c = pendingJoin;
    pendingJoin = "";
    openJoin(c);
  }
}

// Called by app.js every time the view is shown. Picks up where a reload left
// off: the host republishes its code, a guest reconnects to its last one.
export function show() {
  if (!root) return;
  syncOffline();
  const was = session.get(ROLE_KEY);
  if (!role && was === "host") startHosting();
  else if (!role && was === "guest" && isValidCode(local.get(LAST_CODE_KEY))) joinParty(local.get(LAST_CODE_KEY));
  if (role) keepAwake(true);
}

// A /join?id=CODE link: show the lobby with the code filled in and connect.
export function openJoin(input) {
  const c = normaliseCode(input);
  if (!root) {
    pendingJoin = c;
    return;
  }
  // The invite has been read: show /party in its place, so a reload or a
  // shared address does not join again.
  navigate("/party", { replace: true });
  $("partyCode").value = c;
  if (isValidCode(c)) joinParty(c);
  else formNote(`A code is ${CODE_LENGTH} characters.`);
}

/* ---- API for games ---- */

// fn({ game, seed, context, players, isHost, me }); returns an unsubscribe.
export function onPartyStart(fn) {
  startHandlers.add(fn);
  return () => startHandlers.delete(fn);
}

// fn({ from, name, data }); `from` is a player id, or "host". Returns an unsubscribe.
export function onPartyMessage(fn) {
  messageHandlers.add(fn);
  return () => messageHandlers.delete(fn);
}

// An object of at most a few KB. A guest sends to the host only; the host
// sends to every guest. The host does not relay guest messages to other
// guests, so a game that wants that rebroadcasts what it validated.
export function sendToParty(msg) {
  const data = cleanData(msg);
  if (!data) return false;
  if (role === "host" && host) {
    host.send({ type: "game", data });
    return true;
  }
  if (role === "guest" && guest?.status === "connected") {
    guest.send({ type: "game", data });
    return true;
  }
  return false;
}

export function partyState() {
  return {
    role,
    code: role ? code : "",
    status: status.status,
    started,
    game: lobby.game,
    seed: lobby.seed,
    me: role === "host" ? HOST_PID : role === "guest" ? playerId() : null,
    relay: role === "guest" && status.status === "connected" && route === "relay",
    players: lobby.players.map((p) => ({ ...p })),
  };
}

/* ---- lifecycle ---- */

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" || !role) return;
  keepAwake(true);
  // Back from the background with a channel that died meanwhile. Not for
  // unreachable: the network has not changed, so the result will not either.
  if (role === "guest" && status.status === "dropped" && code) {
    retries = 0;
    connectGuest();
  }
});
