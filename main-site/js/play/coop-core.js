// The rules of co-op party play, with no screen and no network in them, so they
// can be tested in node. A co-op game is one puzzle shared by a team, where
// each player may only see what their own role sees.
//
// How it works (the host is the only one who runs the game):
//   - The host owns the one real GameSession. Guests have no session at all and
//     never learn the real seed (they only get a decoy "tag" that stands in for
//     it in every message).
//   - A guest sends an intent: the move it wants to make. The host cleans it,
//     stamps it with the game time and the guest's guardian and acts it.
//   - After every change the host builds each guest's own view with
//     definition.coop.viewFor(state, guardian, time) and sends that guest
//     nothing else. A view is only sent when it changed (plus a slow refresh,
//     so a guest that was still loading catches up).
//   - The host also sends a clock every couple of seconds and, once the game
//     is over, the team's result.
//
// Messages (inside the party's "game" envelope, all carry `seed: tag`):
//   guest -> host   { kind: "intent", seed, action }
//   host -> a guest { kind: "view", seed, seq, view }
//   host -> all     { kind: "clock", seed, t }
//   host -> all     { kind: "coop-over", seed, result: { score, breakdown } }
//   host -> a guest { kind: "coop-replaced", seed }   a bot has their seat now
//
// A guardian is a seat in the puzzle (0 is the host, then the guests in the
// order they joined). Games with more guardians than players fill the empty
// ones with bots.
//
// Who is still here: the host passes the party's roster in with
// updateRoster(). A guest who left on purpose gets a bot straight away; one
// who only vanished (a dropped connection, a phone that slept) keeps their
// seat for RETURN_GRACE_MILLISECONDS, in case they come straight back. Someone
// who comes back after a bot took over watches their old seat: they get its
// views and the result, but their moves are ignored.

// The longest an intent may be once written as JSON.
export const INTENT_MAX_CHARS = 300;
// How often the host sends the clock to every guest.
export const CLOCK_INTERVAL_MILLISECONDS = 2000;
// An unchanged view is still sent again this often, so a late guest catches up.
export const VIEW_REFRESH_MILLISECONDS = 4000;
// The result is sent again this many times after the game ends, in case a guest missed it.
export const OVER_REPEATS = 15;
// More intents than this from one player in a second are dropped.
export const MAX_INTENTS_PER_SECOND = 30;
// The biggest score a result may hold.
export const MAX_SCORE = 100000000;
// How long a guest may be missing from the party before a bot takes their seat.
export const RETURN_GRACE_MILLISECONDS = 15000;

const MAX_INTENT_KEYS = 8;
const MAX_INTENT_TEXT_LENGTH = 16;
const MAX_INTEGER = 1000000;

// The clock used when none is given: milliseconds from the high resolution
// timer when there is one, otherwise from the date.
function defaultNow() {
  if (globalThis.performance && globalThis.performance.now) {
    return performance.now();
  }
  return Date.now();
}

// Whether a value is an ordinary object (not null, not a list, not a class).
function isPlainObject(value) {
  if (value === null || value === undefined || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

// The pids of a roster in guardian order: the host first, then everyone else
// in the order given. A pid that appears twice is only counted once.
export function guardianOrder(players) {
  const order = [];
  if (!Array.isArray(players)) {
    return order;
  }
  for (const player of players) {
    if (isPlainObject(player) && player.host === true && typeof player.pid === "string" && !order.includes(player.pid)) {
      order.push(player.pid);
    }
  }
  for (const player of players) {
    if (isPlainObject(player) && player.host !== true && typeof player.pid === "string" && !order.includes(player.pid)) {
      order.push(player.pid);
    }
  }
  return order;
}

// Cleans a move that arrived from another device. Gives a fresh plain object
// with only safe parts, or null when the value is not acceptable. Accepted:
// a flat object whose keys are short lowercase words, with a short text `k`
// and values that are whole numbers, short plain text or true/false. The
// stamps `t` (time) and `g` (guardian) are always dropped: only the host sets
// them.
export function cleanIntent(value) {
  if (!isPlainObject(value)) {
    return null;
  }
  const keys = Object.keys(value);
  if (keys.length === 0 || keys.length > MAX_INTENT_KEYS + 2) {
    return null;
  }
  const cleaned = {};
  for (const key of keys) {
    if (key === "t" || key === "g") {
      continue;
    }
    if (!/^[a-z]{1,8}$/.test(key)) {
      return null;
    }
    const entry = value[key];
    if (typeof entry === "number") {
      if (!Number.isInteger(entry) || Math.abs(entry) > MAX_INTEGER) {
        return null;
      }
    } else if (typeof entry === "string") {
      if (entry.length > MAX_INTENT_TEXT_LENGTH || !/^[A-Za-z0-9 _.:-]*$/.test(entry)) {
        return null;
      }
    } else if (typeof entry !== "boolean") {
      return null;
    }
    cleaned[key] = entry;
  }
  if (typeof cleaned.k !== "string" || cleaned.k === "") {
    return null;
  }
  if (JSON.stringify(cleaned).length > INTENT_MAX_CHARS) {
    return null;
  }
  return cleaned;
}

// A move with the host's stamps on it: `t` the game time in whole
// milliseconds and `g` the guardian who made it.
export function stampIntent(action, guardian, time) {
  return { ...action, t: time, g: guardian };
}

// A view as text without its clock (`t`), so two views that only differ in
// time count as the same.
export function viewKey(view) {
  const copy = { ...view };
  delete copy.t;
  return JSON.stringify(copy);
}

// Whether a message is a plain object with the right kind and the right tag.
function isMessageFor(data, kind, tag) {
  return isPlainObject(data) && data.kind === kind && data.seed === tag;
}

// Builds the team's result message from a finished session: the score and the
// breakdown the score page draws. The breakdown is dropped when it would be
// too big to send.
function buildResult(session) {
  const local = session.localResult();
  let score = 0;
  let breakdown = null;
  if (local !== null && local !== undefined) {
    if (Number.isInteger(local.score) && local.score >= 0 && local.score <= MAX_SCORE) {
      score = local.score;
    }
    breakdown = local;
    if (JSON.stringify(local).length > 8000) {
      breakdown = null;
    }
  }
  return { score, breakdown };
}

// The host's side. Options:
//   definition   the game's definition (needs .coop.viewFor, .coop.leaveAction; an optional
//                .coop.allowedKinds lists the move kinds a player may send)
//   session      the one real GameSession
//   players      the roster at the start: [{ pid, name, host }]
//   me           the host's own pid
//   tag          the decoy seed every message carries
//   sendToPlayer(pid, message)   sends to one guest
//   broadcast(message)           sends to every guest
//   now()        a clock in milliseconds (optional)
//   autoAction   (state, time) -> action or null (optional): the game's own
//                timeouts and phase changes, acted whenever it gives one
//   onReplaced(pid, guardian)    called when a bot takes over a guest (optional)
// Returns { onMessage, localIntent, tick, playerLeft, updateRoster, onView,
// latestView, onOver, result, guardianOf, destroy }.
export function createCoopHost(options) {
  const { definition, session, players, me, tag, sendToPlayer, broadcast } = options;
  let now = defaultNow;
  if (typeof options.now === "function") {
    now = options.now;
  }
  const order = guardianOrder(players);
  const guardianByPlayer = new Map();
  for (let index = 0; index < order.length; index += 1) {
    guardianByPlayer.set(order[index], index);
  }
  const hostGuardian = guardianByPlayer.get(me);
  // Players that still sit at the puzzle (not left, not replaced by a bot).
  const activePlayers = new Set(order);
  // Players a bot replaced who are back in the party, watching their old seat.
  const watchers = new Set();
  // When each missing player was first seen missing: pid -> time.
  const absentSince = new Map();
  // What was last sent to each guest: { key, sentAt, sequence }.
  const sent = new Map();
  const intentTimes = new Map();
  const viewHandlers = new Set();
  const overHandlers = new Set();
  let hostViewKey = "";
  let hostLatestView = null;
  let lastClockAt = -Infinity;
  let overResult = null;
  let overRepeats = 0;
  let lastOverAt = -Infinity;
  let isDestroyed = false;

  // Finds the game's own timeout function, if the game has one.
  function findAutoAction() {
    if (typeof options.autoAction === "function") {
      return options.autoAction;
    }
    if (typeof definition.autoAction === "function") {
      return definition.autoAction;
    }
    return null;
  }

  // Lets the game do whatever time alone makes happen (a timer running out).
  function runAutoAction() {
    const autoAction = findAutoAction();
    if (autoAction === null || session.over) {
      return;
    }
    const time = session.elapsed();
    const action = autoAction(session.state, time);
    if (action !== null && action !== undefined) {
      session.act(action);
    }
  }

  // The view for one guardian, or null when the game cannot make it.
  function buildView(guardian) {
    try {
      return definition.coop.viewFor(session.state, guardian, session.elapsed());
    } catch (error) {
      console.warn("co-op view failed:", error);
      return null;
    }
  }

  // Sends every guest the view for its own guardian when it changed (or when
  // the slow refresh is due), and hands the host's own view to its handlers.
  function pushViews(isForced) {
    const nowValue = now();
    for (const pid of [...activePlayers, ...watchers]) {
      const guardian = guardianByPlayer.get(pid);
      const view = buildView(guardian);
      if (view === null) {
        continue;
      }
      const key = viewKey(view);
      if (pid === me) {
        if (key !== hostViewKey || isForced) {
          hostViewKey = key;
          hostLatestView = view;
          for (const handler of [...viewHandlers]) {
            handler(view);
          }
        }
        continue;
      }
      let record = sent.get(pid);
      if (record === undefined) {
        record = { key: "", sentAt: -Infinity, sequence: 0 };
        sent.set(pid, record);
      }
      if (key !== record.key || isForced || nowValue - record.sentAt >= VIEW_REFRESH_MILLISECONDS) {
        record.key = key;
        record.sentAt = nowValue;
        record.sequence += 1;
        sendToPlayer(pid, { kind: "view", seed: tag, seq: record.sequence, view });
      }
    }
  }

  // Sends the team's result to everyone, building it the first time.
  function sendOver() {
    if (overResult === null) {
      overResult = buildResult(session);
      for (const handler of [...overHandlers]) {
        handler(overResult);
      }
    }
    lastOverAt = now();
    broadcast({ kind: "coop-over", seed: tag, result: overResult });
  }

  // Whether this player may send another intent right now (at most
  // MAX_INTENTS_PER_SECOND in any second).
  function isUnderRateLimit(pid) {
    const nowValue = now();
    let times = intentTimes.get(pid);
    if (times === undefined) {
      times = [];
      intentTimes.set(pid, times);
    }
    while (times.length > 0 && nowValue - times[0] > 1000) {
      times.shift();
    }
    if (times.length >= MAX_INTENTS_PER_SECOND) {
      return false;
    }
    times.push(nowValue);
    return true;
  }

  // Takes one intent from a player: cleans it, stamps it and acts it. A move
  // the rules refuse is ignored: the next view shows the truth.
  function takeIntent(pid, rawAction) {
    if (isDestroyed || !activePlayers.has(pid) || session.over) {
      return false;
    }
    if (!isUnderRateLimit(pid)) {
      return false;
    }
    const action = cleanIntent(rawAction);
    if (action === null) {
      return false;
    }
    const allowedKinds = definition.coop.allowedKinds;
    if (Array.isArray(allowedKinds) && !allowedKinds.includes(action.k)) {
      return false;
    }
    runAutoAction();
    const guardian = guardianByPlayer.get(pid);
    const wasTaken = session.act(stampIntent(action, guardian, session.elapsed()));
    pushViews(false);
    return wasTaken;
  }

  const stopListening = session.on("change", () => {
    if (!isDestroyed) {
      pushViews(false);
    }
  });
  const stopListeningForOver = session.on("over", () => {
    if (isDestroyed) {
      return;
    }
    pushViews(true);
    sendOver();
  });

  const host = {
    // A message from a guest (the party's game message). Returns whether it
    // was an intent from a seated player.
    onMessage(from, data) {
      if (!isMessageFor(data, "intent", tag)) {
        return false;
      }
      return takeIntent(from, data.action);
    },

    // The host's own move, through the same checks as a guest's.
    localIntent(action) {
      return takeIntent(me, action);
    },

    // Called every 250 ms or so: the game's timeouts, changed views, the clock
    // and, once the game is over, the result again (a few times).
    tick() {
      if (isDestroyed) {
        return;
      }
      runAutoAction();
      pushViews(false);
      const nowValue = now();
      if (session.over) {
        if (overResult === null) {
          sendOver();
        } else if (overRepeats < OVER_REPEATS && nowValue - lastOverAt >= VIEW_REFRESH_MILLISECONDS) {
          overRepeats += 1;
          sendOver();
        }
        return;
      }
      if (nowValue - lastClockAt >= CLOCK_INTERVAL_MILLISECONDS) {
        lastClockAt = nowValue;
        broadcast({ kind: "clock", seed: tag, t: session.elapsed() });
      }
    },

    // A guest left the party: a bot takes their seat for the rest of the game.
    // Returns the guardian that was taken over, or null.
    playerLeft(pid) {
      if (isDestroyed || pid === me || !activePlayers.has(pid)) {
        return null;
      }
      const guardian = guardianByPlayer.get(pid);
      activePlayers.delete(pid);
      absentSince.delete(pid);
      if (session.over) {
        return guardian;
      }
      runAutoAction();
      const action = definition.coop.leaveAction(guardian);
      session.act(stampIntent(action, hostGuardian, session.elapsed()));
      if (typeof options.onReplaced === "function") {
        options.onReplaced(pid, guardian);
      }
      pushViews(false);
      return guardian;
    },

    // Called on every heartbeat with the pids in the party now and the pids
    // that left on purpose. A guest who left on purpose, or has been missing
    // for RETURN_GRACE_MILLISECONDS, is handed to a bot (see playerLeft). A
    // guest who comes back is sent their view again straight away; if a bot
    // took their seat meanwhile, they are told so and may watch.
    updateRoster(presentIds, leftIds) {
      if (isDestroyed || !Array.isArray(presentIds)) {
        return;
      }
      let leftList = [];
      if (Array.isArray(leftIds)) {
        leftList = leftIds;
      }
      const nowValue = now();
      for (const pid of order) {
        if (pid === me) {
          continue;
        }
        const isPresent = presentIds.includes(pid);
        if (activePlayers.has(pid)) {
          if (isPresent) {
            if (absentSince.has(pid)) {
              absentSince.delete(pid);
              const record = sent.get(pid);
              if (record !== undefined) {
                record.key = "";
              }
            }
          } else if (leftList.includes(pid)) {
            host.playerLeft(pid);
          } else if (!absentSince.has(pid)) {
            absentSince.set(pid, nowValue);
          } else if (nowValue - absentSince.get(pid) >= RETURN_GRACE_MILLISECONDS) {
            host.playerLeft(pid);
          }
          continue;
        }
        if (isPresent && !watchers.has(pid)) {
          watchers.add(pid);
          const record = sent.get(pid);
          if (record !== undefined) {
            record.key = "";
          }
          sendToPlayer(pid, { kind: "coop-replaced", seed: tag });
          if (overResult !== null) {
            sendToPlayer(pid, { kind: "coop-over", seed: tag, result: overResult });
          }
        } else if (!isPresent) {
          watchers.delete(pid);
        }
      }
      pushViews(false);
    },

    // Listens for the host's own view. A listener added late is given the
    // latest view straight away. Returns a function that stops listening.
    onView(handler) {
      viewHandlers.add(handler);
      if (hostLatestView === null) {
        const view = buildView(hostGuardian);
        if (view !== null) {
          hostViewKey = viewKey(view);
          hostLatestView = view;
        }
      }
      if (hostLatestView !== null) {
        handler(hostLatestView);
      }
      return () => {
        return viewHandlers.delete(handler);
      };
    },

    // The host's own latest view, or null.
    latestView() {
      return hostLatestView;
    },

    // Listens for the end of the game: handler({ score, breakdown }).
    onOver(handler) {
      overHandlers.add(handler);
      if (overResult !== null) {
        handler(overResult);
      }
      return () => {
        return overHandlers.delete(handler);
      };
    },

    // The team's result once the game is over, otherwise null.
    result() {
      return overResult;
    },

    // The guardian that belongs to a pid, or undefined.
    guardianOf(pid) {
      return guardianByPlayer.get(pid);
    },

    // Stops everything; safe to call twice.
    destroy() {
      if (isDestroyed) {
        return;
      }
      isDestroyed = true;
      stopListening();
      stopListeningForOver();
      viewHandlers.clear();
      overHandlers.clear();
    },
  };
  return host;
}

// The guest's side. Options:
//   tag              the decoy seed the host's messages carry
//   sendToHost(msg)  sends to the host
//   now()            a clock in milliseconds (optional)
// Returns { onMessage, sendIntent, onView, latestView, guardian, elapsed,
// onOver, result, onReplaced, isReplaced, destroy }.
export function createCoopGuest(options) {
  const { tag, sendToHost } = options;
  let now = defaultNow;
  if (typeof options.now === "function") {
    now = options.now;
  }
  const viewHandlers = new Set();
  const overHandlers = new Set();
  const replacedHandlers = new Set();
  let isReplaced = false;
  let lastSequence = 0;
  let latest = null;
  let ownGuardian = null;
  // The host's game time when it last told us, and when that was for us.
  let clockTime = null;
  let clockAt = 0;
  let overResult = null;
  let isDestroyed = false;

  // Remembers the host's game time at this moment.
  function syncClock(time) {
    clockTime = time;
    clockAt = now();
  }

  const guest = {
    // A message from the host. Returns whether it was taken.
    onMessage(data) {
      if (isDestroyed || !isPlainObject(data) || data.seed !== tag) {
        return false;
      }
      if (data.kind === "view") {
        const view = data.view;
        if (!Number.isInteger(data.seq) || data.seq <= lastSequence || !isPlainObject(view)) {
          return false;
        }
        if (typeof view.t !== "number" || !Number.isFinite(view.t) || !Number.isInteger(view.you) || view.you < 0 || view.you > 5) {
          return false;
        }
        if (ownGuardian !== null && view.you !== ownGuardian) {
          return false;
        }
        ownGuardian = view.you;
        lastSequence = data.seq;
        latest = view;
        syncClock(view.t);
        for (const handler of [...viewHandlers]) {
          handler(view);
        }
        return true;
      }
      if (data.kind === "clock") {
        if (typeof data.t !== "number" || !Number.isFinite(data.t) || data.t < 0) {
          return false;
        }
        syncClock(data.t);
        return true;
      }
      if (data.kind === "coop-replaced") {
        if (!isReplaced) {
          isReplaced = true;
          for (const handler of [...replacedHandlers]) {
            handler();
          }
        }
        return true;
      }
      if (data.kind === "coop-over") {
        const result = data.result;
        if (!isPlainObject(result) || !Number.isInteger(result.score) || result.score < 0 || result.score > MAX_SCORE) {
          return false;
        }
        let breakdown = null;
        if (isPlainObject(result.breakdown)) {
          breakdown = result.breakdown;
        }
        if (overResult !== null) {
          return true;
        }
        overResult = { score: result.score, breakdown };
        for (const handler of [...overHandlers]) {
          handler(overResult);
        }
        return true;
      }
      return false;
    },

    // Sends a move to the host. Returns whether it was sent.
    sendIntent(action) {
      if (isDestroyed) {
        return false;
      }
      const cleaned = cleanIntent(action);
      if (cleaned === null) {
        return false;
      }
      sendToHost({ kind: "intent", seed: tag, action: cleaned });
      return true;
    },

    // Listens for new views. A listener added late is given the latest view
    // straight away. Returns a function that stops listening.
    onView(handler) {
      viewHandlers.add(handler);
      if (latest !== null) {
        handler(latest);
      }
      return () => {
        return viewHandlers.delete(handler);
      };
    },

    // The latest view, or null before the first one.
    latestView() {
      return latest;
    },

    // This player's guardian (from the views), or null before the first view.
    guardian() {
      return ownGuardian;
    },

    // The host's game time now, worked out from the last view or clock.
    // Null before the first one.
    elapsed() {
      if (clockTime === null) {
        return null;
      }
      return Math.round(clockTime + (now() - clockAt));
    },

    // Listens for the end of the game: handler({ score, breakdown }).
    onOver(handler) {
      overHandlers.add(handler);
      if (overResult !== null) {
        handler(overResult);
      }
      return () => {
        return overHandlers.delete(handler);
      };
    },

    // The team's result once the host sent it, otherwise null.
    result() {
      return overResult;
    },

    // Listens for the host saying a bot has this player's seat now (they were
    // away too long). Called at once if that already happened. Returns a
    // function that stops listening.
    onReplaced(handler) {
      replacedHandlers.add(handler);
      if (isReplaced) {
        handler();
      }
      return () => {
        return replacedHandlers.delete(handler);
      };
    },

    // Whether a bot has this player's seat now.
    isReplaced() {
      return isReplaced;
    },

    // Stops listening; safe to call twice.
    destroy() {
      isDestroyed = true;
      viewHandlers.clear();
      overHandlers.clear();
      replacedHandlers.clear();
    },
  };
  return guest;
}
