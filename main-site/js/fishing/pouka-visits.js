// Fishing: when a pouka comes close to the players at the Pouka Pond. It happens by
// chance, now and then, and while it lasts rarer fish turn up a little more often (the
// numbers are in rules.js). Everything here is worked out from the time alone, like the
// weather and the increased activity, so it happens to everybody at the pond at once.

import { mix } from "./weather.js";

const POND_ID = "neomuna-pouka-pond";

// In every stretch of time this long there is this chance of one visit, somewhere in it.
const STRETCH_MILLISECONDS = 100 * 1000;
const VISIT_CHANCE = 0.5;
// How long a visit is, from when the pouka turns towards the players until it is back. The
// others have been round once by then (POUKAS in ponds/neomuna-pouka-pond-poukas.js), so
// none of them is in its way.
export const VISIT_MILLISECONDS = 34.5 * 1000;
const VISIT_SALT = 0x706f756b;

// A number from 0 up to 1 that belongs to one stretch, a different one for each `draw`.
function numberOf(stretch, draw) {
  return mix(mix(VISIT_SALT, stretch), draw) / 4294967296;
}

// How far into a visit it is at `time` (milliseconds since 1970), in milliseconds, or null
// when no pouka is visiting that pond.
export function poukaVisitAt(pondId, time) {
  if (pondId !== POND_ID) {
    return null;
  }
  const stretch = Math.floor(time / STRETCH_MILLISECONDS);
  if (numberOf(stretch, 1) >= VISIT_CHANCE) {
    return null;
  }
  const start = stretch * STRETCH_MILLISECONDS + numberOf(stretch, 2) * (STRETCH_MILLISECONDS - VISIT_MILLISECONDS);
  const since = time - start;
  if (since < 0 || since >= VISIT_MILLISECONDS) {
    return null;
  }
  return since;
}
