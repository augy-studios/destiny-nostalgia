// How a fishing trip (trip.js) looks on the page, and sharing it. The same
// list of fish shows on the pond picker, for the trip going on now, and on the
// page behind a shared link (/games/fishing/trip/<code>).

import { escapeHtml, shareOrCopy, toast } from "../ui.js";
import { FISH, RARITIES } from "./fish-data.js";
import { fishGlyphMarkup, formatWeight } from "./pond-view.js";
import { tripCode, tripFishCount, tripPlaceText, tripText } from "./trip.js";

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
  return `${tripText(trip)} at ${tripPlaceText(trip)}.${perfectText}`;
}

// The list of fish caught, as HTML.
export function tripListHtml(trip) {
  const items = kindsOf(trip)
    .map((kind) => {
      return `
        <li class="fishing-trip-fish">
          <span class="fishing-trip-picture">${fishGlyphMarkup(kind.rarity.glow)}</span>
          <span class="fishing-trip-name">${escapeHtml(kind.name)}<span class="fishing-trip-rarity">${escapeHtml(kind.rarity.name)}, heaviest ${escapeHtml(formatWeight(kind.heaviestKilograms))}</span></span>
          <span class="fishing-trip-count">&times;${kind.count}</span>
        </li>`;
    })
    .join("");
  return `<ul class="fishing-trip-list">${items}</ul>`;
}

// Shares a trip with the share sheet, or copies the link, and says how it went.
export async function shareTrip(trip) {
  const url = new URL(`/games/fishing/trip/${tripCode(trip)}`, location.origin).toString();
  const text = `I caught ${tripFishCount(trip)} fish at ${tripPlaceText(trip)}. See my catch:`;
  const result = await shareOrCopy({ title: "Destiny Corridors Trivia: Fishing", text, url });
  if (result === "copied") {
    toast("Link to your catch copied.", { kind: "ok" });
  } else if (result === "failed") {
    toast("Couldn't share your catch.", { kind: "error" });
  }
}
