// The places people take along a pond's shore, by number. 0 is the middle, and
// places next to each other are filled first, so company stays in view.

// How far along the shore each place is from the middle, in metres. The first
// six are the ones strangers share (live-pond.js); a party can fill them all.
const PLACE_X = [0, 1.2, -1.2, 2.4, -2.4, 3.6, -3.6, 4.8];

// How many places there are.
export const SHORE_PLACES = PLACE_X.length;

// How far along the shore a place is, in metres.
export function placeX(place) {
  return PLACE_X[place];
}

// The lowest place that isn't in `taken` (a Set), or null when all are.
export function lowestFreePlace(taken, placeCount) {
  for (let place = 0; place < placeCount; place += 1) {
    if (!taken.has(place)) {
      return place;
    }
  }
  return null;
}
