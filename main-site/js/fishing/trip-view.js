// How a fishing trip (trip.js) looks on the page, and sharing it. The same
// list of fish shows on the pond picker, for the trip going on now, and on the
// page behind a shared link (/s/<id>, or /games/fishing/trip/<code>).

import { call } from "../api.js";
import { escapeHtml, shareOrCopy, toast } from "../ui.js";
import { FISH, RARITIES } from "./fish-data.js";
import { fishGlyphMarkup, formatWeight } from "./pond-view.js";
import { tripCode, tripFishCount, tripPlaceInSentence, tripText } from "./trip.js";

// The caught kinds with their names and rarities, the rarest first and then
// the ones caught most.
function kindsOf(trip) {
  const kinds = trip.fish.map((caught) => {
    const fish = FISH.find((entry) => {
      return entry.id === caught.id;
    });
    const rank = RARITIES.findIndex((rarity) => {
      return rarity.id === fish.rarity;
    });
    return { ...caught, name: fish.name, rank, rarity: RARITIES[rank] };
  });
  kinds.sort((first, second) => {
    return second.rank - first.rank || second.count - first.count || second.heaviestKilograms - first.heaviestKilograms;
  });
  return kinds;
}

// "12 fish in 8 minutes at The Outskirts", and how many were Perfect Catches.
export function tripSentence(trip) {
  let perfectText = "";
  if (trip.perfectCount === 1) {
    perfectText = " One was a Perfect Catch.";
  } else if (trip.perfectCount > 1) {
    perfectText = ` ${trip.perfectCount} were Perfect Catches.`;
  }
  return `${tripText(trip)} at ${tripPlaceInSentence(trip)}.${perfectText}`;
}

// The list of fish caught, as HTML. Each has its picture (made by
// scripts/draw-fish-pictures.mjs) once showPictures() has loaded it, and a plain
// fish in its rarity's colour until then or without a connection.
export function tripListHtml(trip) {
  const items = kindsOf(trip)
    .map((kind) => {
      return `
        <li class="fishing-trip-fish">
          <span class="fishing-trip-picture"><img data-picture="/images/fishing/fish/${escapeHtml(kind.id)}.png" alt="" width="192" height="120">${fishGlyphMarkup(kind.rarity.glow)}</span>
          <span class="fishing-trip-name">${escapeHtml(kind.name)}<span class="fishing-trip-rarity">${escapeHtml(kind.rarity.name)}, heaviest ${escapeHtml(formatWeight(kind.heaviestKilograms))}</span></span>
          <span class="fishing-trip-count">&times;${kind.count}</span>
        </li>`;
    })
    .join("");
  return `<ul class="fishing-trip-list">${items}</ul>`;
}

// A shared trip's page under its heading, as HTML: what was caught, or that
// the link can't be read when the trip is null.
export function sharedTripHtml(trip) {
  let bodyMarkup = `<p class="page-sub">We can't read that link. It may have been cut short, so ask for it again.</p>`;
  if (trip !== null) {
    bodyMarkup = `
      <p class="page-sub">${escapeHtml(tripSentence(trip))}</p>
      <div class="fishing-trip card glass">${tripListHtml(trip)}</div>`;
  }
  return `
    <div class="fishing-picker-inner stack">
      <header class="page-head"><div><p class="section-label">Fishing</p><h1 class="page-title" tabindex="-1">A shared catch</h1></div></header>
      ${bodyMarkup}
      <p><a class="btn btn-primary" href="/games/fishing">Go fishing</a></p>
    </div>`;
}

// The short links already made this visit, by trip code.
const shortLinks = new Map();

// The address to share a trip by: a short link (/s/<id>) the server keeps, or,
// with no connection, the long one that holds the whole trip itself.
async function tripAddress(code) {
  if (!shortLinks.has(code)) {
    try {
      const { id } = await call("POST", "/api/score/save", { trip: code });
      shortLinks.set(code, `/s/${id}`);
    } catch {
      return `/games/fishing/trip/${code}`;
    }
  }
  return shortLinks.get(code);
}

// Shares a trip with the share sheet, or copies the link, and says how it went.
export async function shareTrip(trip) {
  const url = new URL(await tripAddress(tripCode(trip)), location.origin).toString();
  const text = `I caught ${tripFishCount(trip)} fish at ${tripPlaceInSentence(trip)}. See my catch:`;
  const result = await shareOrCopy({ title: "Destiny Corridors Trivia: Fishing", text, url });
  if (result === "copied") {
    toast("Link to your catch copied.", { kind: "ok" });
  } else if (result === "failed") {
    toast("Couldn't share your catch.", { kind: "error" });
  }
}
