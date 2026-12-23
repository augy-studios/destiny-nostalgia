// Shared UI helpers that every feature module imports: looking up elements,
// escaping text for HTML, drawing icons, opening and closing modals, showing
// toasts, copying and sharing text, and formatting times.

import { icon } from "./icons.js";

// Finds the element with the given id (a short wrapper around
// document.getElementById). Returns null when there is none.
export const findElementById = (id) => {
  return document.getElementById(id);
};

// Makes any value safe to place inside HTML text or an attribute by
// replacing the five characters that HTML treats specially. null and
// undefined become an empty string.
export function escapeHtml(value) {
  let text = "";
  if (value !== null && value !== undefined) {
    text = String(value);
  }
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Fills every element that has a data-icon attribute with its SVG icon.
// Safe to call repeatedly; re-renders when data-icon changes.
export function hydrateIcons(root = document) {
  root.querySelectorAll("[data-icon]").forEach((element) => {
    const iconName = element.dataset.icon;
    if (element.dataset.iconRendered === iconName) {
      return;
    }
    element.innerHTML = icon(iconName);
    element.dataset.iconRendered = iconName;
  });
}

/* Modals. Focus goes into the modal on open and back to the opener on close. */

// Remembers which element opened each modal, by modal id, so focus can go
// back to it when the modal closes.
const modalOpeners = new Map();

// Shows the modal with the given id and moves keyboard focus into it.
export function openModal(id) {
  const backdrop = document.getElementById(id);
  if (!backdrop) {
    return;
  }
  modalOpeners.set(id, document.activeElement);
  backdrop.classList.remove("hidden");
  document.body.classList.add("modal-open");
  const firstFocusable = backdrop.querySelector("input, button, [href]");
  if (firstFocusable) {
    firstFocusable.focus();
  }
}

// Hides the modal with the given id and returns focus to whatever opened it.
// The modal then gets a "modalclosed" event.
export function closeModal(id) {
  const backdrop = document.getElementById(id);
  if (!backdrop) {
    return;
  }
  backdrop.classList.add("hidden");
  if (!document.querySelector(".modal-backdrop:not(.hidden)")) {
    document.body.classList.remove("modal-open");
  }
  const opener = modalOpeners.get(id);
  if (opener !== null && opener !== undefined && typeof opener.focus === "function") {
    opener.focus();
  }
  modalOpeners.delete(id);
  // For a page that redraws itself: the opener may be gone by now.
  backdrop.dispatchEvent(new CustomEvent("modalclosed"));
}

// Closes the most recently opened modal. Returns false when none was open.
export function closeTopModal() {
  const openBackdrop = [...document.querySelectorAll(".modal-backdrop:not(.hidden)")].pop();
  if (!openBackdrop) {
    return false;
  }
  closeModal(openBackdrop.id);
  return true;
}

/* Toasts. One polite live region, a few seconds each. */

// Shows a short message in the toast region. kind is "info", "ok" or
// "error"; errors stay on screen a little longer.
export function toast(text, { kind = "info" } = {}) {
  const region = document.getElementById("toastRegion");
  if (!region) {
    return;
  }
  const toastElement = document.createElement("div");
  toastElement.className = `toast ${kind}`;

  let iconName = "info";
  if (kind === "error") {
    iconName = "alert";
  } else if (kind === "ok") {
    iconName = "check";
  }
  toastElement.innerHTML = `<span class="toast-icon" data-icon="${iconName}"></span><span class="toast-text"></span>`;
  toastElement.querySelector(".toast-text").textContent = text;
  hydrateIcons(toastElement);
  region.appendChild(toastElement);
  // Next frame, so the entrance transition has a starting state.
  requestAnimationFrame(() => {
    toastElement.classList.add("show");
  });

  // Fades the toast out, then removes it once the fade has finished.
  const hideToast = () => {
    toastElement.classList.remove("show");
    setTimeout(() => {
      toastElement.remove();
    }, 260);
  };
  let visibleMilliseconds = 3200;
  if (kind === "error") {
    visibleMilliseconds = 5000;
  }
  setTimeout(hideToast, visibleMilliseconds);
}

/* Stylesheets. */

// The stylesheets already asked for, so each is added to the page once.
const stylesheetPromises = new Map();

// Whether an element can be seen on the page now. A game you leave for another page of the
// site stays in the document out of sight, and mustn't take any keys there.
export function isInSight(element) {
  return element.getClientRects().length > 0;
}

// Adds a stylesheet link to the page once. Resolves when it has loaded or
// failed (the game still works unstyled), never rejects.
export function ensureStylesheet(href) {
  if (stylesheetPromises.has(href)) {
    return stylesheetPromises.get(href);
  }
  const promise = new Promise(function waitForStylesheet(resolve) {
    const existing = document.querySelector(`link[rel="stylesheet"][href="${href}"]`);
    if (existing !== null) {
      resolve();
      return;
    }
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.addEventListener("load", function onLoad() {
      resolve();
    });
    link.addEventListener("error", function onError() {
      resolve();
    });
    document.head.append(link);
  });
  stylesheetPromises.set(href, promise);
  return promise;
}

/* Clipboard and sharing. */

// Copies text to the clipboard. Returns true when it worked, false when not.
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers and insecure origins: the selection fallback.
    try {
      const hiddenTextArea = document.createElement("textarea");
      hiddenTextArea.value = text;
      hiddenTextArea.setAttribute("readonly", "");
      hiddenTextArea.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      document.body.appendChild(hiddenTextArea);
      hiddenTextArea.select();
      const didCopy = document.execCommand("copy");
      hiddenTextArea.remove();
      return didCopy;
    } catch {
      return false;
    }
  }
}

// Uses the share sheet where there is one, the clipboard otherwise.
// Returns "shared", "cancelled", "copied" or "failed".
export async function shareOrCopy({ title, text, url }) {
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return "shared";
    } catch (error) {
      if (error !== null && error !== undefined && error.name === "AbortError") {
        return "cancelled";
      }
    }
  }
  const didCopy = await copyText([text, url].filter(Boolean).join(" "));
  if (didCopy) {
    return "copied";
  }
  return "failed";
}

/* Formatting. */

// "20 Dec 2026" for a day "2026-12-20".
export function formatDay(day) {
  const date = new Date(`${day}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return String(day);
  }
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

// Turns a number of milliseconds into minutes and seconds with one decimal
// place. 65200 -> "1:05.2".
export function formatMilliseconds(milliseconds) {
  const totalSeconds = Math.max(0, Math.round(Number(milliseconds) / 100) / 10);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = (totalSeconds - minutes * 60).toFixed(1).padStart(4, "0");
  return `${minutes}:${seconds}`;
}

// Describes how long ago a date was: "3 minutes ago", "yesterday", or a
// short date for anything older than a week.
export function relativeTime(date) {
  const thenTimestamp = new Date(date).getTime();
  if (!Number.isFinite(thenTimestamp)) {
    return "";
  }
  const secondsAgo = Math.round((Date.now() - thenTimestamp) / 1000);
  if (secondsAgo < 45) {
    return "just now";
  }
  // Each unit with how many seconds it lasts, smallest first.
  const timeUnits = [
    [60, "minute"],
    [3600, "hour"],
    [86400, "day"],
  ];
  if (secondsAgo < 7 * 86400) {
    let amount = Math.round(secondsAgo / 60);
    let unitName = "minute";
    for (const [unitSeconds, name] of timeUnits) {
      if (secondsAgo >= unitSeconds) {
        amount = Math.round(secondsAgo / unitSeconds);
        unitName = name;
      }
    }
    if (unitName === "day" && amount === 1) {
      return "yesterday";
    }
    let plural = "s";
    if (amount === 1) {
      plural = "";
    }
    return `${amount} ${unitName}${plural} ago`;
  }
  return new Date(thenTimestamp).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
