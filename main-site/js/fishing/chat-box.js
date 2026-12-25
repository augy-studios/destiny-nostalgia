// The chat box of the pond screen: what was said, and a line to write in with
// a menu for the channel. Tab switches channels too, as in Destiny 2. While
// the box is closed, the pond view shows new messages as pop-ups instead.
// chat.js has the rules.

import { escapeHtml, hydrateIcons } from "../ui.js";
import { createChatLimiter, LONGEST_MESSAGE, MOST_LOCAL_MESSAGES, readChatText } from "./chat.js";

// How many messages stay in the box.
const MOST_LINES = 60;
const CHANNELS = {
  party: { label: "Party", placeholder: "Message party" },
  local: { label: "Local", placeholder: "Message nearby" },
};

// The box itself, for the pond screen's own markup. `id` is its id on the page.
export function chatBoxMarkup(id) {
  return `
    <section class="fishing-chat" id="${escapeHtml(id)}" aria-label="Chat" hidden>
      <div class="fishing-chat-log" role="log" aria-label="Messages" tabindex="0"></div>
      <form class="fishing-chat-form">
        <select class="fishing-chat-channel" aria-label="Chat with"></select>
        <input class="fishing-chat-input" type="text" aria-label="Your message" maxlength="${LONGEST_MESSAGE}" autocomplete="off" enterkeyhint="send">
        <button class="btn fishing-chat-send" type="submit" aria-label="Send"><span data-icon="send"></span></button>
      </form>
      <p class="fishing-chat-hint" hidden>Tab switches chats. Esc closes this.</p>
      <p class="visually-hidden" role="status" data-chat-now></p>
    </section>`;
}

// options:
//   box            the element from chatBoxMarkup
//   button         the button that opens and closes it
//   onSend(channel, text)   returns "sent", "alone" or "offline"
//   onNews(name, channel, text)   somebody said something while the box was closed
//   onLeave()      the player is done with the box: the pond gets the keyboard back
//   onMute(id, isNowMuted)   (optional) somebody was muted, or isn't any more
// Returns { setChannels(channels), add(channel, id, name, text), openToType(),
// isOpen(), close(), startVisit(), mute(id, name), unmute(id), isMuted(id) }.
// add() returns whether the message was shown: one from somebody who is muted
// or talks too much isn't.
export function createChatBox({ box, button, onSend, onNews, onLeave, onMute }) {
  const log = box.querySelector(".fishing-chat-log");
  const form = box.querySelector(".fishing-chat-form");
  const channelMenu = box.querySelector(".fishing-chat-channel");
  const input = box.querySelector(".fishing-chat-input");
  const hint = box.querySelector(".fishing-chat-hint");
  const nowElement = box.querySelector("[data-chat-now]");
  const dot = button.querySelector(".fishing-chat-dot");
  // How often the others, and this player, may speak.
  let limiter = createChatLimiter();
  const localLimiter = createChatLimiter(MOST_LOCAL_MESSAGES);
  const ownLimiter = createChatLimiter();
  const mutedIds = new Set();
  let channels = [];
  let hasOpened = false;
  // Whether the player has chosen a channel themselves.
  let hasPicked = false;
  hydrateIcons(box);

  function isOpen() {
    return !box.hidden;
  }

  // Adds a line to the box, keeping the newest in view unless the player has
  // scrolled up to read.
  function addLine(line) {
    const isAtEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
    log.append(line);
    // The oldest go, but not a line with a mute to undo.
    const old = [...log.children].filter((candidate) => {
      return candidate.dataset.mutes === undefined;
    });
    for (const candidate of old.slice(0, Math.max(0, old.length - MOST_LINES))) {
      candidate.remove();
    }
    if (isAtEnd) {
      log.scrollTop = log.scrollHeight;
    }
  }

  // A line from the game rather than from a person. The same one twice in a row
  // is only shown once.
  function addNote(text) {
    const last = log.lastElementChild;
    if (last !== null && last.classList.contains("fishing-chat-note") && last.textContent === text) {
      return last;
    }
    const line = document.createElement("p");
    line.className = "fishing-chat-note";
    line.textContent = text;
    addLine(line);
    return line;
  }

  // A message that didn't go out, in red so nobody takes it for chat.
  function addError(text) {
    addNote(text).classList.add("is-error");
    log.scrollTop = log.scrollHeight;
  }

  // Tells whoever wants to know that somebody was muted, or isn't any more.
  function tellMute(id) {
    if (typeof onMute === "function") {
      onMute(id, mutedIds.has(id));
    }
  }

  // Hears somebody again, and takes away the line that says they were muted.
  function unmute(id) {
    if (!mutedIds.delete(id)) {
      return;
    }
    for (const line of [...log.children]) {
      if (line.dataset.mutes === id) {
        line.remove();
      }
    }
    tellMute(id);
  }

  // Shows nothing more from somebody, until the player changes their mind.
  function mute(id, name) {
    if (mutedIds.has(id)) {
      return;
    }
    mutedIds.add(id);
    for (const line of [...log.children]) {
      if (line.dataset.from === id) {
        line.remove();
      }
    }
    const note = addNote(`You've muted ${name}. `);
    note.dataset.mutes = id;
    const undo = document.createElement("button");
    undo.type = "button";
    undo.className = "fishing-chat-name";
    undo.textContent = "Undo";
    undo.addEventListener("click", function onUndo() {
      unmute(id);
      log.focus();
    });
    note.append(undo);
    tellMute(id);
  }

  // One message. id is null for this player's own.
  function addMessage(channel, id, name, text) {
    const line = document.createElement("p");
    line.className = "fishing-chat-line";
    line.dataset.channel = channel;
    const tag = document.createElement("span");
    tag.className = "fishing-chat-tag";
    tag.textContent = CHANNELS[channel].label;
    let nameElement = document.createElement("strong");
    if (id !== null) {
      line.dataset.from = id;
      nameElement = document.createElement("button");
      nameElement.type = "button";
      nameElement.title = `Mute ${name}`;
      nameElement.addEventListener("click", function onName() {
        mute(id, name);
        log.focus();
      });
    }
    nameElement.classList.add("fishing-chat-name");
    nameElement.textContent = name;
    line.append(tag, " ", nameElement, `: ${text}`);
    addLine(line);
  }

  // Shows which channel the line goes to.
  function showChannel(channel) {
    channelMenu.value = channel;
    box.dataset.channel = channel;
    input.placeholder = CHANNELS[channel].placeholder;
  }

  function setChannels(newChannels) {
    const before = channelMenu.value;
    channels = newChannels;
    channelMenu.innerHTML = channels.map((channel) => {
      return `<option value="${channel}">${CHANNELS[channel].label}</option>`;
    }).join("");
    button.hidden = channels.length === 0;
    hint.hidden = channels.length < 2 || !window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (channels.length === 0) {
      close();
    } else if (channels.includes(before) && (hasPicked || input.value !== "")) {
      showChannel(before);
    } else {
      showChannel(channels[0]);
    }
  }

  function open() {
    if (channels.length === 0) {
      return;
    }
    box.hidden = false;
    dot.hidden = true;
    button.setAttribute("aria-expanded", "true");
    if (!hasOpened) {
      hasOpened = true;
      addNote("Say hi! Tap somebody's name to mute them.");
    }
    log.scrollTop = log.scrollHeight;
  }

  function close() {
    box.hidden = true;
    button.setAttribute("aria-expanded", "false");
  }

  function handleSubmit(event) {
    event.preventDefault();
    const channel = channelMenu.value;
    const text = readChatText(input.value);
    if (text === null) {
      input.value = "";
      return;
    }
    if (!ownLimiter.allow("me", performance.now())) {
      addError("Slow down a little! Try again in a few seconds.");
      return;
    }
    const result = onSend(channel, text);
    if (result === "offline") {
      addError("That didn't send. Check your connection and try again.");
      return;
    }
    input.value = "";
    addMessage(channel, null, "You", text);
    if (result === "alone") {
      addNote("Nobody else is here right now, so nobody saw that.");
    }
    log.scrollTop = log.scrollHeight;
  }

  // Tab goes to the next channel, Shift and Tab moves on as usual, so nobody
  // gets stuck in here. Escape closes the box.
  function handleKeyDown(event) {
    if (event.isComposing) {
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
      onLeave();
      return;
    }
    if (event.key !== "Tab" || event.target !== input || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey || channels.length < 2) {
      return;
    }
    event.preventDefault();
    const next = channels[(channels.indexOf(channelMenu.value) + 1) % channels.length];
    hasPicked = true;
    showChannel(next);
    nowElement.textContent = `${CHANNELS[next].label} chat`;
  }

  button.addEventListener("click", function onButton() {
    if (isOpen()) {
      close();
      return;
    }
    open();
    // On a phone this would bring up the keyboard before anything is read.
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      input.focus();
    }
  });
  form.addEventListener("submit", handleSubmit);
  box.addEventListener("keydown", handleKeyDown);
  channelMenu.addEventListener("change", function onChannel() {
    hasPicked = true;
    showChannel(channelMenu.value);
    input.focus();
  });

  return {
    setChannels,
    // Somebody else said something.
    add(channel, id, name, text) {
      if (!channels.includes(channel) || mutedIds.has(id) || !limiter.allow(id, performance.now())) {
        return false;
      }
      if (channel === "local" && !localLimiter.allow("everybody", performance.now())) {
        return false;
      }
      addMessage(channel, id, name, text);
      if (!isOpen()) {
        dot.hidden = false;
        onNews(name, channel, text);
      }
      return true;
    },
    // Opens the box, ready to type.
    openToType() {
      open();
      if (isOpen()) {
        input.focus();
      }
    },
    isOpen,
    close,
    mute,
    unmute,
    isMuted(id) {
      return mutedIds.has(id);
    },
    // The player is at another pond: what was said nearby stays behind.
    startVisit() {
      for (const id of [...mutedIds]) {
        if (!id.startsWith("party:")) {
          mutedIds.delete(id);
        }
      }
      for (const line of [...log.children]) {
        if (line.dataset.channel !== "party" && !mutedIds.has(line.dataset.mutes)) {
          line.remove();
        }
      }
      if (log.querySelector(".fishing-chat-line") === null) {
        dot.hidden = true;
      }
      limiter = createChatLimiter();
    },
  };
}
