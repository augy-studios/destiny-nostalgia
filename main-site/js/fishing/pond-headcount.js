// How many people are fishing at each pond right now, for the pond picker.
// Explore counts the people on its maps with it too, on a channel of its own.
//
// Everybody at a pond is counted, alone or in a party, and whoever's rods they
// want to see. It uses Supabase Realtime's presence: while somebody fishes, one
// channel holds a random id made up for this visit and the name of the pond, and
// nothing else. The service lets go of it by itself when they leave or lose their
// connection, and nothing is stored anywhere. Somebody who only looks at the
// picker listens to the same channel without being counted.
//
// Everything that comes in is checked: anybody can send anything to a public
// channel. Without a connection there is simply no number to show, and it tries
// again later.

import { pondById } from "./fish-data.js";
import { HEARTBEAT_MILLISECONDS, newVisitId, REALTIME_ADDRESS, RETRY_MILLISECONDS } from "./realtime-address.js";
import { repeatSteadily } from "./steady-timer.js";

// What is counted, unless createHeadcount is told otherwise: who fishes where.
const FISHING_COUNT = {
  topic: "realtime:destinycorridors-headcount",
  // The name of the place's id in a person's entry of the channel.
  field: "pond",
  isPlace(id) {
    return pondById(id) !== null;
  },
  words: "fishing at this location",
};
// The connection is kept this long after nobody needs it, for somebody who goes
// from the picker to a pond or back.
export const LINGER_MILLISECONDS = 15000;

// The ponds in one person's entry of the channel, by the service's own reference
// for each: { reference: pondId }. Anything that isn't right is left out. counted
// is what is counted, as FISHING_COUNT.
function readEntry(value, counted) {
  const ponds = new Map();
  if (value === null || typeof value !== "object" || !Array.isArray(value.metas)) {
    return ponds;
  }
  for (const meta of value.metas) {
    if (meta !== null && typeof meta === "object" && typeof meta.phx_ref === "string" && typeof meta[counted.field] === "string" && counted.isPlace(meta[counted.field])) {
      ponds.set(meta.phx_ref, meta[counted.field]);
    }
  }
  return ponds;
}

// The number of people at a pond (or another place) as words for its card. words
// says what they do there.
export function headcountText(count, words = FISHING_COUNT.words) {
  if (count === 1) {
    return `1 Guardian ${words}`;
  }
  return `${count} Guardians ${words}`;
}

// Makes the headcount. callbacks.onCounts(countAt, hasFailed) is called whenever the
// numbers may have changed, while this player watches them or fishes. countAt gives
// the number of people for a pond's id, or is null while there is no connection;
// hasFailed says whether the last try to connect went wrong.
// testParts (tests only) can replace createSocket(address), makeId() and
// repeat(callback, milliseconds). otherCount (Explore) replaces parts of
// FISHING_COUNT: { topic, field, isPlace(id), words }; the ids below are then ids of
// its own places. Returns { watch(), unwatch(), fishAt(pondId), leavePond(), wake(),
// close(), textOf(count) }.
export function createHeadcount(callbacks, testParts, otherCount) {
  let parts = {
    createSocket(address) {
      return new WebSocket(address);
    },
    makeId: newVisitId,
    repeat: repeatSteadily,
  };
  if (testParts !== undefined) {
    parts = { ...parts, ...testParts };
  }

  let counted = FISHING_COUNT;
  if (otherCount !== undefined) {
    counted = { ...FISHING_COUNT, ...otherCount };
  }

  let isWatching = false;
  // Where this player fishes, or null.
  let pondId = null;
  let socket = null;
  let isJoined = false;
  // The pond the channel has us at, or null.
  let toldPondId = null;
  // Everybody by id, as readEntry gives them; null until the first list has come.
  let people = null;
  let nextReference = 1;
  let isAnswerDue = false;
  let failures = 0;
  let retryTimer = null;
  let lingerTimer = null;
  let stopHeartbeat = null;

  // How many people are at a pond. Somebody may still ask after the connection
  // was let go: then there is nobody to count.
  function countAt(wantedPondId) {
    let count = 0;
    if (people === null) {
      return count;
    }
    for (const ponds of people.values()) {
      // Somebody who has just moved on can stand in the list twice for a moment.
      if ([...ponds.values()].pop() === wantedPondId) {
        count = count + 1;
      }
    }
    return count;
  }

  function sayCounts() {
    if (!isWatching && pondId === null) {
      return;
    }
    if (people === null) {
      callbacks.onCounts(null, failures > 0);
    } else {
      callbacks.onCounts(countAt, false);
    }
  }

  // Sends one Phoenix message, if the connection is up.
  function sendRaw(topic, event, payload) {
    if (socket === null || socket.readyState !== 1) {
      return;
    }
    socket.send(JSON.stringify({ topic, event, payload, ref: String(nextReference), join_ref: "1" }));
    nextReference = nextReference + 1;
  }

  // Tells the channel where this player is, when it doesn't know yet.
  function sayWhere() {
    if (!isJoined || toldPondId === pondId) {
      return;
    }
    toldPondId = pondId;
    if (pondId === null) {
      sendRaw(counted.topic, "presence", { type: "presence", event: "untrack" });
    } else {
      sendRaw(counted.topic, "presence", { type: "presence", event: "track", payload: { [counted.field]: pondId } });
    }
  }

  // Lets go of the connection.
  function closeSocket() {
    if (stopHeartbeat !== null) {
      stopHeartbeat();
      stopHeartbeat = null;
    }
    const closing = socket;
    socket = null;
    isJoined = false;
    toldPondId = null;
    people = null;
    nextReference = 1;
    if (closing !== null) {
      closing.close();
    }
  }

  // The connection broke: tries again after a while, longer each time.
  function tryLater() {
    closeSocket();
    const step = Math.min(failures, RETRY_MILLISECONDS.length - 1);
    failures = failures + 1;
    sayCounts();
    clearTimeout(retryTimer);
    retryTimer = setTimeout(open, RETRY_MILLISECONDS[step] * (0.75 + Math.random() * 0.5));
  }

  // The heartbeat. Realtime answers each one, so when nothing at all has come in
  // since the last, the connection is dead.
  function beat() {
    if (isAnswerDue) {
      tryLater();
      return;
    }
    isAnswerDue = true;
    sendRaw("phoenix", "heartbeat", {});
  }

  // Reads one Phoenix message.
  function readRaw(text) {
    let raw = null;
    try {
      raw = JSON.parse(text);
    } catch (error) {
      return;
    }
    if (raw === null || typeof raw !== "object" || raw.topic !== counted.topic || raw.payload === null || typeof raw.payload !== "object") {
      return;
    }
    if (raw.event === "phx_reply" && !isJoined) {
      if (raw.payload.status !== "ok") {
        tryLater();
        return;
      }
      isJoined = true;
      failures = 0;
      sayWhere();
    } else if (raw.event === "presence_state") {
      people = new Map();
      for (const [id, entry] of Object.entries(raw.payload)) {
        people.set(id, readEntry(entry, counted));
      }
      sayCounts();
    } else if (raw.event === "presence_diff" && people !== null) {
      readChanges(raw.payload);
      sayCounts();
    } else if (raw.event === "phx_error" || raw.event === "phx_close") {
      tryLater();
    }
  }

  // Reads who came and who left.
  function readChanges({ joins, leaves }) {
    if (leaves !== null && typeof leaves === "object") {
      for (const [id, entry] of Object.entries(leaves)) {
        const known = people.get(id);
        if (known !== undefined) {
          for (const reference of readEntry(entry, counted).keys()) {
            known.delete(reference);
          }
          if (known.size === 0) {
            people.delete(id);
          }
        }
      }
    }
    if (joins !== null && typeof joins === "object") {
      for (const [id, entry] of Object.entries(joins)) {
        let known = people.get(id);
        if (known === undefined) {
          known = new Map();
          people.set(id, known);
        }
        for (const [reference, pond] of readEntry(entry, counted)) {
          known.set(reference, pond);
        }
      }
    }
  }

  // Connects and joins the channel.
  function open() {
    clearTimeout(retryTimer);
    retryTimer = null;
    let opened = null;
    try {
      opened = parts.createSocket(REALTIME_ADDRESS);
    } catch (error) {
      tryLater();
      return;
    }
    socket = opened;
    isAnswerDue = false;
    opened.onopen = () => {
      if (socket !== opened) {
        return;
      }
      sendRaw(counted.topic, "phx_join", {
        config: { broadcast: { self: false, ack: false }, presence: { key: parts.makeId(), enabled: true }, postgres_changes: [], private: false },
      });
      stopHeartbeat = parts.repeat(beat, HEARTBEAT_MILLISECONDS);
    };
    opened.onmessage = (event) => {
      if (socket === opened) {
        isAnswerDue = false;
        readRaw(event.data);
      }
    };
    opened.onclose = () => {
      if (socket === opened) {
        tryLater();
      }
    };
  }

  // Lets go of everything at once.
  function close() {
    isWatching = false;
    pondId = null;
    failures = 0;
    clearTimeout(retryTimer);
    clearTimeout(lingerTimer);
    retryTimer = null;
    closeSocket();
  }

  // Connects when the headcount is needed, and lets go a little after it isn't.
  function followNeed() {
    clearTimeout(lingerTimer);
    if (!isWatching && pondId === null) {
      lingerTimer = setTimeout(close, LINGER_MILLISECONDS);
    } else if (socket === null && retryTimer === null) {
      open();
    }
    sayWhere();
  }

  return {
    // The numbers are on the screen from now on.
    watch() {
      isWatching = true;
      followNeed();
      sayCounts();
    },
    unwatch() {
      if (isWatching) {
        isWatching = false;
        followNeed();
      }
    },
    // This player is fishing at a pond, and counts.
    fishAt(newPondId) {
      pondId = newPondId;
      followNeed();
      sayCounts();
    },
    leavePond() {
      if (pondId !== null) {
        pondId = null;
        followNeed();
      }
    },
    // The player looks at the page again: a lost connection is tried at once.
    wake() {
      if (socket === null && (isWatching || pondId !== null)) {
        failures = 0;
        open();
      }
    },
    close,
    // A number of people as words.
    textOf(count) {
      return headcountText(count, counted.words);
    },
  };
}
