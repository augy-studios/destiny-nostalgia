// The rules of chat at a pond. There are two channels: "local", for everybody
// this player shares the shore with (live-pond.js), and "party", for their
// party (party-shore.js). Messages go straight from player to player and are
// kept nowhere. Everything that arrives is cleaned and censored here, whatever
// the sender's page did.

import { censorText } from "../word-filter.js";

export const LONGEST_MESSAGE = 160;
// More than this many messages from one player within the time are dropped.
const MOST_MESSAGES = 5;
// And this many from all strangers together: a page can make up a new player
// for every message.
export const MOST_LOCAL_MESSAGES = 12;
const MESSAGE_MILLISECONDS = 10000;

// A chat message fit to show, or null when there is nothing left of it.
export function readChatText(value) {
  if (typeof value !== "string") {
    return null;
  }
  // Nobody types this much: no need to work through all of it.
  let text = value.slice(0, 1000).normalize("NFKC").slice(0, 1000).replace(/\s+/gu, " ");
  // Characters nobody sees, and ones that turn the line around or pile up.
  text = text.replace(/[\p{C}\p{Default_Ignorable_Code_Point}]/gu, "").replace(/(\p{M}{2})\p{M}+/gu, "$1").trim();
  text = Array.from(text).slice(0, LONGEST_MESSAGE).join("").trim();
  if (text === "") {
    return null;
  }
  return censorText(text);
}

// Counts messages by who they are from. allow(id, now) says whether one more
// is fine now, with at most `most` within the time.
export function createChatLimiter(most = MOST_MESSAGES) {
  const recent = new Map();
  return {
    allow(id, now) {
      let times = recent.get(id);
      if (times === undefined) {
        times = [];
        recent.set(id, times);
      }
      while (times.length > 0 && now - times[0] >= MESSAGE_MILLISECONDS) {
        times.shift();
      }
      if (times.length >= most) {
        return false;
      }
      times.push(now);
      return true;
    },
  };
}
