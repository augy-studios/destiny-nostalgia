// Shared UI helpers every feature module imports.

import { icon } from "./icons.js";

export const $ = (id) => document.getElementById(id);

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Safe to call repeatedly; re-renders when data-icon changes.
export function hydrateIcons(root = document) {
  root.querySelectorAll("[data-icon]").forEach((el) => {
    const name = el.dataset.icon;
    if (el.dataset.iconRendered === name) return;
    el.innerHTML = icon(name);
    el.dataset.iconRendered = name;
  });
}

/* Modals. Focus goes into the modal on open and back to the opener on close. */

const openers = new Map();

export function openModal(id) {
  const backdrop = document.getElementById(id);
  if (!backdrop) return;
  openers.set(id, document.activeElement);
  backdrop.classList.remove("hidden");
  document.body.classList.add("modal-open");
  backdrop.querySelector("input, button, [href]")?.focus();
}

export function closeModal(id) {
  const backdrop = document.getElementById(id);
  if (!backdrop) return;
  backdrop.classList.add("hidden");
  if (!document.querySelector(".modal-backdrop:not(.hidden)")) {
    document.body.classList.remove("modal-open");
  }
  openers.get(id)?.focus?.();
  openers.delete(id);
}

// Closes the most recently opened modal. Returns false when none was open.
export function closeTopModal() {
  const open = [...document.querySelectorAll(".modal-backdrop:not(.hidden)")].pop();
  if (!open) return false;
  closeModal(open.id);
  return true;
}

/* Toasts. One polite live region, a few seconds each. */

export function toast(text, { kind = "info" } = {}) {
  const region = document.getElementById("toastRegion");
  if (!region) return;
  const el = document.createElement("div");
  el.className = `toast ${kind}`;
  el.innerHTML = `<span class="toast-icon" data-icon="${kind === "error" ? "alert" : kind === "ok" ? "check" : "info"}"></span><span class="toast-text"></span>`;
  el.querySelector(".toast-text").textContent = text;
  hydrateIcons(el);
  region.appendChild(el);
  // Next frame, so the entrance transition has a starting state.
  requestAnimationFrame(() => el.classList.add("show"));
  const done = () => {
    el.classList.remove("show");
    setTimeout(() => el.remove(), 260);
  };
  setTimeout(done, kind === "error" ? 5000 : 3200);
}

/* Clipboard and sharing. */

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers and insecure origins: the selection fallback.
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

// Uses the share sheet where there is one, the clipboard otherwise.
export async function shareOrCopy({ title, text, url }) {
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return "shared";
    } catch (err) {
      if (err?.name === "AbortError") return "cancelled";
    }
  }
  const ok = await copyText([text, url].filter(Boolean).join(" "));
  return ok ? "copied" : "failed";
}

/* Formatting. */

// 65200 -> "1:05.2"
export function formatMs(ms) {
  const total = Math.max(0, Math.round(Number(ms) / 100) / 10);
  const minutes = Math.floor(total / 60);
  const seconds = (total - minutes * 60).toFixed(1).padStart(4, "0");
  return `${minutes}:${seconds}`;
}

// "3 minutes ago", "yesterday", or a short date for anything older.
export function relativeTime(date) {
  const then = new Date(date).getTime();
  if (!Number.isFinite(then)) return "";
  const seconds = Math.round((Date.now() - then) / 1000);
  if (seconds < 45) return "just now";
  const units = [
    [60, "minute"],
    [3600, "hour"],
    [86400, "day"],
  ];
  if (seconds < 7 * 86400) {
    let value = Math.round(seconds / 60);
    let unit = "minute";
    for (const [size, name] of units) {
      if (seconds >= size) {
        value = Math.round(seconds / size);
        unit = name;
      }
    }
    if (unit === "day" && value === 1) return "yesterday";
    return `${value} ${unit}${value === 1 ? "" : "s"} ago`;
  }
  return new Date(then).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
