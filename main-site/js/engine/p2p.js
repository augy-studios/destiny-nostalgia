// Host and guest pairing over PeerJS for the Destiny Corridors party lobby.
// This is the reference module from docs/STUN-p2p-spec.md, with the relay
// fallback from docs/CFTURN-p2p-spec.md; read both before changing anything
// here. A guest tries the direct STUN path first; party.js retries once with
// Cloudflare TURN servers from /api/turn when that comes back unreachable.
// The host stays STUN only.
//
// Message shapes sent over the links (`type`, `v`, `pid`, `metadata` and so on)
// are contracts between devices that may run different builds: keep them as
// they are.
//
// Additions for party play: seats are keyed by the stable `pid` a guest
// passes in its metadata, so the same player on a new link replaces their old
// one, and the host can send a last message before closing a link
// (`dismiss`).

const PEERJS_URL = "https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.4/peerjs.min.js";
const PEER_PREFIX = "destinycorridors-";
const CODE_ALPHABET = "BCDFGHJKLMNPQRSTVWXYZ23456789";
export const CODE_LENGTH = 6;
// Raise this only when the lobby protocol really changes.
export const PROTOCOL_VERSION = 1;
const CONNECT_TIMEOUT_MILLISECONDS = 15000;

// Every new Peer passes its ICE list: supplying `config` replaces PeerJS's
// default, which includes PeerJS's own public TURN relay. No turn: URL is
// ever written here; the relay's arrive at runtime from /api/turn.
const STUN_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun.cloudflare.com:3478" },
];
const TURN_ENDPOINT = "/api/turn";
const TURN_FETCH_TIMEOUT_MILLISECONDS = 5000;
// How long a last message gets before the connection is taken down.
const GOODBYE_MILLISECONDS = 1000;
export const RELAY_TIMEOUT_MILLISECONDS = 20000; // allocating a relay adds a little time

// Builds the options object every new Peer is created with, so PeerJS never
// falls back to its own default ICE list.
function peerOptions(iceServers = STUN_SERVERS) {
  return { debug: 0, config: { iceServers } };
}

const BROKER_ERRORS = new Set([
  "network", "server-error", "socket-error", "socket-closed", "disconnected",
]);

/* ---- codes ---- */

// Makes a fresh random pairing code from the safe alphabet, using the
// browser's secure random number source.
export function generateCode() {
  // Bytes at or above this would make some characters likelier than others.
  const byteLimit = 256 - (256 % CODE_ALPHABET.length);
  let code = "";
  while (code.length < CODE_LENGTH) {
    const [randomByte] = crypto.getRandomValues(new Uint8Array(1));
    if (randomByte < byteLimit) {
      code += CODE_ALPHABET[randomByte % CODE_ALPHABET.length];
    }
  }
  return code;
}

// Cleans up whatever a player typed: upper case, letters and digits only,
// cut to the code length. Anything empty becomes an empty string.
export function normaliseCode(input) {
  let text = input;
  if (!input) {
    text = "";
  }
  return String(text).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE_LENGTH);
}

// True when the input cleans up to a full-length code made only of
// characters from the code alphabet.
export function isValidCode(input) {
  const code = normaliseCode(input);
  if (code.length !== CODE_LENGTH) {
    return false;
  }
  return [...code].every((character) => {
    return CODE_ALPHABET.includes(character);
  });
}

/* ---- relay ---- */

// In memory only: the credentials are a spending token, never stored.
let relayCache = null; // { iceServers, expiresAt }

// True when at least one of the ICE servers has a turn: or turns: address.
function hasTurn(iceServers) {
  return iceServers.some((server) => {
    let serverUrls;
    if (server !== null && server !== undefined) {
      serverUrls = server.urls;
    }
    return [].concat(serverUrls).some((url) => {
      return typeof url === "string" && /^turns?:/.test(url);
    });
  });
}

// The STUN list plus Cloudflare's TURN servers, or null when the relay is
// unavailable for any reason (offline, 403, 429, 503, timeout, bad reply).
// The STUN entries stay so a direct pair can still win.
export async function getRelayIceServers() {
  if (relayCache && Date.now() < relayCache.expiresAt) {
    return relayCache.iceServers;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, TURN_FETCH_TIMEOUT_MILLISECONDS);
  try {
    const response = await fetch(TURN_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
      signal: controller.signal,
    });
    if (!response.ok) {
      return null;
    }
    const { iceServers, ttl: timeToLiveSeconds } = await response.json();
    if (!Array.isArray(iceServers) || !hasTurn(iceServers)) {
      return null;
    }

    const combinedServers = [...STUN_SERVERS, ...iceServers];
    // Reused until 10 minutes before the credentials expire.
    relayCache = {
      iceServers: combinedServers,
      expiresAt: Date.now() + Math.max(0, Number(timeToLiveSeconds) - 600) * 1000,
    };
    return combinedServers;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Whether a link's chosen candidate pair goes through a relay, on either end.
export async function isRelayed(link) {
  let peerConnection;
  if (link !== null && link !== undefined) {
    peerConnection = link.peerConnection;
  }
  if (!peerConnection) {
    return false;
  }
  try {
    const statistics = await peerConnection.getStats();
    let candidatePair = null;
    statistics.forEach((report) => {
      if (report.type === "transport" && report.selectedCandidatePairId) {
        candidatePair = statistics.get(report.selectedCandidatePairId);
      }
    });
    if (!candidatePair) {
      statistics.forEach((report) => {
        if (report.type === "candidate-pair" && report.nominated && report.state === "succeeded") {
          candidatePair = report;
        }
      });
    }
    if (!candidatePair) {
      return false;
    }
    const localCandidate = statistics.get(candidatePair.localCandidateId);
    const remoteCandidate = statistics.get(candidatePair.remoteCandidateId);
    let isLocalRelay = false;
    if (localCandidate !== null && localCandidate !== undefined) {
      isLocalRelay = localCandidate.candidateType === "relay";
    }
    let isRemoteRelay = false;
    if (remoteCandidate !== null && remoteCandidate !== undefined) {
      isRemoteRelay = remoteCandidate.candidateType === "relay";
    }
    return isLocalRelay || isRemoteRelay;
  } catch {
    return false;
  }
}

/* ---- library ---- */

let peerLibrary = null;

// Loads the PeerJS script from the CDN once and resolves with its Peer class.
function loadPeerJs() {
  if (peerLibrary) {
    return Promise.resolve(peerLibrary);
  }
  if (window.Peer) {
    peerLibrary = window.Peer;
    return Promise.resolve(peerLibrary);
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = PEERJS_URL;
    script.async = true;
    script.onload = () => {
      if (window.Peer) {
        peerLibrary = window.Peer;
        resolve(peerLibrary);
      } else {
        reject(new Error("PeerJS did not define Peer"));
      }
    };
    script.onerror = () => {
      script.remove();
      reject(new Error("Could not load PeerJS"));
    };
    document.head.appendChild(script);
  });
}

// Turns a PeerJS error into a sentence a player can act on.
export function describePeerError(error) {
  let errorType;
  if (error !== null && error !== undefined) {
    errorType = error.type;
  }
  switch (errorType) {
    case "peer-unavailable":
      return "Nobody's hosting with that code. Check it and try again.";
    case "unavailable-id":
      return "That code is already taken. Make a new one.";
    case "network":
    case "server-error":
    case "socket-error":
    case "socket-closed":
      return "Couldn't reach the pairing service. Everything else still works.";
    case "browser-incompatible":
      return "This browser can't make peer-to-peer connections.";
    default:
      return "The connection didn't work. Try again.";
  }
}

/* ---- shared ---- */

// What the host and guest have in common: a PeerJS peer, a status that
// listeners can watch, and the wiring of each data link.
class Connection extends EventTarget {
  constructor() {
    super();
    this.peer = null;
    this.status = "idle";
  }

  setStatus(status, detail = {}) {
    this.status = status;
    this.dispatchEvent(new CustomEvent("status", { detail: { status, ...detail } }));
  }

  // Listens to one link: reports when it opens, passes its messages on as
  // "message" events, and reports closing exactly once.
  bindLink(link) {
    // A link that closes without ever opening never reached the other device.
    let everOpened = false;
    let finished = false;
    const finish = () => {
      if (finished) {
        return;
      }
      finished = true;
      this.onLinkClosed(link, everOpened);
    };

    link.on("open", () => {
      everOpened = true;
      this.onLinkOpen(link);
    });
    link.on("data", (message) => {
      if (!message || typeof message !== "object" || typeof message.type !== "string") {
        return;
      }
      this.dispatchEvent(new CustomEvent("message", { detail: { message, from: link.peer } }));
    });
    link.on("close", finish);
    link.on("error", finish);
  }

  // The broker socket can drop while channels stay up. Re-register under the
  // same id, backing off while it keeps failing.
  watchBroker() {
    const peer = this.peer;
    let delay = 1000;
    peer.on("open", () => {
      delay = 1000;
    });
    peer.on("disconnected", () => {
      setTimeout(() => {
        if (this.peer === peer && !peer.destroyed && peer.disconnected) {
          peer.reconnect();
        }
      }, delay);
      delay = Math.min(delay * 2, 30000);
    });
  }

  destroyPeer() {
    // Cleared first, so the disconnect that destroy() causes is not retried.
    const peer = this.peer;
    this.peer = null;
    if (peer !== null && peer !== undefined) {
      peer.destroy();
    }
  }
}

/* ---- host ---- */

// The side that owns the code: waits for guests and keeps one open link per
// guest, up to `maxGuests`.
export class Host extends Connection {
  constructor({ maxGuests = 1 } = {}) {
    super();
    this.maxGuests = maxGuests;
    this.links = new Map(); // guest peer id -> open link
    this.dismissedAt = -Infinity; // when a guest was last told goodbye
  }

  // Registers under the code on the PeerJS broker and starts accepting guests.
  async start(code) {
    const Peer = await loadPeerJs();
    this.code = code;
    this.setStatus("connecting");

    this.peer = new Peer(PEER_PREFIX + code, peerOptions());
    this.watchBroker();

    this.peer.on("open", () => {
      this.refreshStatus();
    });
    this.peer.on("connection", (link) => {
      // The same player on a new link, after a reload or a dropped channel:
      // the old link is stale, and holding it would cost them their seat.
      let seat;
      if (link.metadata !== null && link.metadata !== undefined) {
        seat = link.metadata.pid;
      }
      if (seat) {
        for (const oldLink of [...this.links.values()]) {
          let oldSeat;
          if (oldLink.metadata !== null && oldLink.metadata !== undefined) {
            oldSeat = oldLink.metadata.pid;
          }
          if (oldSeat === seat) {
            this.drop(oldLink);
          }
        }
      }
      if (this.maxGuests === 1) {
        // The newcomer replaces the incumbent.
        for (const oldLink of [...this.links.values()]) {
          this.drop(oldLink);
        }
      } else if (this.links.size >= this.maxGuests) {
        link.on("open", () => {
          link.send({ type: "full" });
          link.close({ flush: true });
        });
        return;
      }
      this.bindLink(link);
    });
    this.peer.on("error", (error) => {
      let errorType;
      if (error !== null && error !== undefined) {
        errorType = error.type;
      }
      if (errorType === "unavailable-id") {
        this.setStatus("error", { message: describePeerError(error), taken: true });
        return;
      }
      // Guests already attached do not need the broker.
      if (this.links.size > 0 && BROKER_ERRORS.has(errorType)) {
        return;
      }
      this.setStatus("error", { message: describePeerError(error) });
    });
  }

  onLinkOpen(link) {
    this.links.set(link.peer, link);
    this.dispatchEvent(new CustomEvent("join", { detail: { id: link.peer, metadata: link.metadata } }));
    this.refreshStatus();
  }

  onLinkClosed(link) {
    // Links this end dropped, and links that never opened, are not in the map.
    if (this.links.get(link.peer) !== link) {
      return;
    }
    this.links.delete(link.peer);
    this.dispatchEvent(new CustomEvent("leave", { detail: { id: link.peer } }));
    this.refreshStatus();
  }

  // A guest that dropped and one that never came look the same from here.
  refreshStatus() {
    if (this.peer) {
      let status = "waiting";
      if (this.links.size > 0) {
        status = "connected";
      }
      this.setStatus(status);
    }
  }

  // Removed before closing: close() emits "close" synchronously.
  drop(link) {
    this.links.delete(link.peer);
    link.close();
  }

  dropId(id) {
    const link = this.links.get(id);
    if (link) {
      this.drop(link);
    }
    this.refreshStatus();
  }

  // One last message, then a close queued behind it. No "leave" event: the
  // caller already knows why the guest is going.
  dismiss(id, message) {
    const link = this.links.get(id);
    if (!link) {
      return;
    }
    this.links.delete(id);
    try {
      link.send(message);
    } catch {
      // Already closing; nothing more to tell it.
    }
    link.close({ flush: true });
    this.dismissedAt = performance.now();
    this.refreshStatus();
  }

  // To one guest when `to` is given, otherwise to all of them.
  send(message, to) {
    for (const [id, link] of this.links) {
      if (to && id !== to) {
        continue;
      }
      try {
        link.send(message);
      } catch {
        // Closed between the check and the send; its close handler reports it.
      }
    }
  }

  close() {
    for (const link of [...this.links.values()]) {
      this.drop(link);
    }
    if (this.peer && performance.now() - this.dismissedAt < GOODBYE_MILLISECONDS) {
      // Somebody was told goodbye just now: that has to get out first.
      const peer = this.peer;
      this.peer = null;
      peer.disconnect();
      setTimeout(() => {
        peer.destroy();
      }, GOODBYE_MILLISECONDS);
    } else {
      this.destroyPeer();
    }
    this.setStatus("idle");
  }
}

/* ---- guest ---- */

// The side that types in a code: opens one link to the host and reports
// whether it connected, dropped or could not be reached.
export class Guest extends Connection {
  constructor() {
    super();
    this.link = null;
    this.timer = null;
  }

  // `iceServers` left out means STUN only; the relay attempt passes
  // getRelayIceServers()'s list and RELAY_TIMEOUT_MILLISECONDS.
  async connect(code, metadata, { iceServers, timeoutMilliseconds = CONNECT_TIMEOUT_MILLISECONDS } = {}) {
    const Peer = await loadPeerJs();
    this.setStatus("connecting");

    this.peer = new Peer(peerOptions(iceServers));
    this.watchBroker();

    // Nothing errors when ICE cannot find a path; it just keeps trying.
    this.timer = setTimeout(() => {
      if (this.status !== "connecting") {
        return;
      }
      this.hangUp();
      this.setStatus("unreachable");
    }, timeoutMilliseconds);

    // once, not on: a broker reconnect fires "open" again.
    this.peer.once("open", () => {
      this.link = this.peer.connect(PEER_PREFIX + code, { reliable: true, metadata });
      this.bindLink(this.link);
    });
    this.peer.on("error", (error) => {
      let errorType;
      if (error !== null && error !== undefined) {
        errorType = error.type;
      }
      if (this.status === "connected" && BROKER_ERRORS.has(errorType)) {
        return;
      }
      this.hangUp();
      this.setStatus("error", { message: describePeerError(error), type: errorType });
    });
  }

  onLinkOpen(link) {
    if (link !== this.link) {
      return;
    }
    clearTimeout(this.timer);
    this.setStatus("connected");
    this.send({ type: "hello", v: PROTOCOL_VERSION });
  }

  onLinkClosed(link, everOpened) {
    if (link !== this.link) {
      return;
    }
    this.link = null;
    if (everOpened) {
      this.setStatus("dropped");
    } else {
      this.setStatus("unreachable");
    }
  }

  send(message) {
    if (!this.link || !this.link.open) {
      return;
    }
    try {
      this.link.send(message);
    } catch {
      // As on the host.
    }
  }

  // Leaving on purpose: `bye` first, and a flushed close so it arrives.
  leave() {
    this.send({ type: "bye" });
    clearTimeout(this.timer);
    const link = this.link;
    const peer = this.peer;
    this.link = null;
    this.peer = null;
    if (link !== null && link !== undefined) {
      link.close({ flush: true });
    }
    setTimeout(() => {
      if (peer !== null && peer !== undefined) {
        peer.destroy();
      }
    }, GOODBYE_MILLISECONDS);
    this.setStatus("idle");
  }

  hangUp() {
    clearTimeout(this.timer);
    const link = this.link;
    this.link = null;
    if (link !== null && link !== undefined) {
      link.close();
    }
    this.destroyPeer();
  }

  close() {
    this.hangUp();
    this.setStatus("idle");
  }
}
