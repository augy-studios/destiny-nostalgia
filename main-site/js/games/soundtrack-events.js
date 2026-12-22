// Destiny 2's yearly events, and the songs written for them (all from the
// Monument of Triumph album). While one is on, Destinillion and Fishing play one
// of its songs now and then among their usual music (EVENT_CHANCE in
// js/play/orbit-music.js).
//
// Bungie retired the events themselves in June 2026, so these are the site's own
// dates, the same every year, in UTC. `from` and `until` are [month, day], both
// included, and may run over the new year.
//
// Which song belongs to which event: assets-inbox/research/soundtrack/PLACES.md.

export const EVENTS = [
  {
    name: "Solstice",
    from: [6, 20],
    until: [7, 20],
    trackIds: [
      "monument-of-triumph-2-06", // Eminence
      "monument-of-triumph-2-18", // Luminesce
      "monument-of-triumph-2-22", // Bonfire Heart
    ],
  },
  {
    name: "Festival of the Lost",
    from: [10, 13],
    until: [11, 3],
    trackIds: [
      "monument-of-triumph-2-01", // Headless March
      "monument-of-triumph-2-02", // Sneaking Suspicion
      "monument-of-triumph-2-03", // Stygian Chorus
      "monument-of-triumph-2-08", // Bombastique
      "monument-of-triumph-2-12", // The Halls Between
      "monument-of-triumph-2-15", // Dance of the Departed
      "monument-of-triumph-2-19", // Right Behind You
      "monument-of-triumph-2-23", // Ancient Pumpkin Rituals
    ],
  },
  {
    name: "The Dawning",
    from: [12, 1],
    until: [1, 5],
    trackIds: [
      "monument-of-triumph-2-04", // The Dawning Crystal
      "monument-of-triumph-2-09", // New Day's Light
      "monument-of-triumph-2-13", // Making Merry
      "monument-of-triumph-2-16", // Gjallardoodles' Hymn
      "monument-of-triumph-2-20", // Eva's Cookbook
    ],
  },
];

// The event that is on at a moment (milliseconds since 1970), or null.
export function eventAt(moment) {
  const date = new Date(moment);
  const today = (date.getUTCMonth() + 1) * 100 + date.getUTCDate();
  const found = EVENTS.find((event) => {
    const first = event.from[0] * 100 + event.from[1];
    const last = event.until[0] * 100 + event.until[1];
    if (first <= last) {
      return today >= first && today <= last;
    }
    return today >= first || today <= last;
  });
  if (found === undefined) {
    return null;
  }
  return found;
}
