// The Soundtrack game's composers and releases (js/games/soundtrack.js). The
// tracks themselves are in js/games/soundtrack-tracks.js. Pure data: no DOM, no fetch.
//
// Ids and slugs are stored in games, replays and share links, so never rename
// one. A composer or a release may be added at the end: raise
// NEWEST_POINTS_VERSION in js/games/soundtrack.js with it.
//
// A composer: { id, name, aliases } (aliases: other spellings, for the
// suggestions as the player types and for reading an MP3's own tags).
// isGuest: true marks somebody who is no track's composer, so the game does
// not suggest them.
export const COMPOSERS = [
  { id: "salvatori", name: "Michael Salvatori", aliases: ["Mike Salvatori", "M Salvatori"] },
  { id: "lewin", name: "Skye Lewin", aliases: ["Sky Lewin", "S Lewin"] },
  { id: "johnson", name: "C Paul Johnson", aliases: ["C. Paul Johnson", "Paul Johnson", "CP Johnson"] },
  { id: "mosser", name: "Josh Mosser", aliases: ["Joshua Mosser", "John Mosser", "J Mosser"] },
  { id: "sechrist", name: "Michael Sechrist", aliases: ["Mike Sechrist", "M Sechrist"] },
  { id: "moav", name: "Rotem Moav", aliases: ["R Moav"] },
  { id: "schlosser", name: "Pieter Schlosser", aliases: ["Peter Schlosser", "P Schlosser"] },
  { id: "odonnell", name: "Martin O'Donnell", aliases: ["Marty O'Donnell", "Martin ODonnell", "M O'Donnell"] },
  { id: "williams", name: "Brendon Williams", aliases: ["Brandon Williams", "B Williams"] },
  { id: "mccartney", name: "Paul McCartney", aliases: ["Sir Paul McCartney", "P McCartney"] },
  { id: "kallibjian", name: "Adam Kallibjian", aliases: ["A Kallibjian"] },
  { id: "dirksen", name: "Kris Dirksen", aliases: ["Krise Dirksen", "K Dirksen"] },
  { id: "okada", name: "Laryssa Okada", aliases: ["L Okada"] },
  { id: "lepard", name: "Stan LePard", aliases: ["Stanley LePard", "Stan Le Pard", "S LePard"] },
  { id: "berteig", name: "Laurence Berteig", aliases: ["Laurence Bertieg", "Lawrence Berteig", "L Berteig"] },
  { id: "roget", name: "Wilbert Roget II", aliases: ["Wilbert Roget, II", "Wilbert Roget", "Will Roget"] },
  { id: "perry", name: "Zevik Perry", aliases: ["Z Perry"] },
  { id: "stains", name: "Troy Stains", aliases: ["T Stains"] },
  // A guest on one track, not one of its composers, so no answer uses her.
  // Kept because ids are never removed.
  { id: "anna", name: "Amelie Anna", aliases: ["Amélie Anna"], isGuest: true },
  { id: "walsh", name: "Jason Walsh", aliases: ["J Walsh"] },
  { id: "davidoff-grey", name: "Max Davidoff-Grey", aliases: ["Max Davidoff Gray", "M Davidoff-Grey"] },
  { id: "kidd", name: "David Kidd", aliases: ["Dave Kidd"] },
  { id: "ogan", name: "Greg Ogan", aliases: ["Gregory Ogan"] },
  { id: "hartigan", name: "Michael Hartigan", aliases: ["Mike Hartigan", "M Hartigan"] },
];

// A release, the "which album is it on" answers:
//   slug, name    the stored id, and what the admin page calls it
//   album         the title of its soundtrack album, the words on the button.
//                 Curse of Osiris and Warmind share one album
//   game          "d1" or "d2"
//   year          the year its soundtrack came out, or null when there is no
//                 single one: then the year isn't asked. Music of the Spheres
//                 was planned for 2014, leaked in 2017, first sold in 2018
//                 (with a set of records) and reached streaming in 2025
//   releasedOn    the day its soundtrack came out, or null as well
//   avoidYears    other years a player could fairly give (the DLC itself came
//                 out earlier, say): never offered beside this release.
//                 The Taken King's album has music from The Dark Below
//                 (2014), the three from 2018 and 2019 with 2025 only reached
//                 streaming then, and Legacy of the Past and Monument of
//                 Triumph gather music from older seasons and events. Music
//                 of the Spheres and Destiny (2014) share recordings: Destiny
//                 has excerpts from The Hope and The Ecstasy. Hope for the
//                 Future is a single: its record followed in January 2015
//   cover         the soundtrack's cover art, shown once a track is locked in
export const RELEASES = [
  { slug: "destiny", name: "Destiny", album: "Destiny", game: "d1", year: 2014, releasedOn: "2014-09-26", avoidYears: [], cover: "/images/soundtrack/destiny.webp" },
  { slug: "the-taken-king", name: "The Taken King", album: "Destiny: The Taken King", game: "d1", year: 2015, releasedOn: "2015-09-15", avoidYears: [2014], cover: "/images/soundtrack/the-taken-king.webp" },
  { slug: "rise-of-iron", name: "Rise of Iron", album: "Destiny: Rise of Iron", game: "d1", year: 2016, releasedOn: "2016-09-19", avoidYears: [], cover: "/images/soundtrack/rise-of-iron.webp" },
  { slug: "destiny-2", name: "Destiny 2", album: "Destiny 2", game: "d2", year: 2017, releasedOn: "2017-09-05", avoidYears: [], cover: "/images/soundtrack/destiny-2.webp" },
  { slug: "curse-of-osiris", name: "Curse of Osiris", album: "Destiny 2: Curse of Osiris and Warmind", game: "d2", year: 2018, releasedOn: "2018-09-03", avoidYears: [2017, 2025], cover: "/images/soundtrack/curse-of-osiris-warmind.webp" },
  { slug: "warmind", name: "Warmind", album: "Destiny 2: Curse of Osiris and Warmind", game: "d2", year: 2018, releasedOn: "2018-09-03", avoidYears: [2025], cover: "/images/soundtrack/curse-of-osiris-warmind.webp" },
  { slug: "forsaken", name: "Forsaken", album: "Destiny 2: Forsaken", game: "d2", year: 2018, releasedOn: "2018-09-03", avoidYears: [], cover: "/images/soundtrack/forsaken.webp" },
  { slug: "whisper-of-the-worm", name: "Whisper of the Worm", album: "Destiny 2: Whisper of the Worm", game: "d2", year: 2018, releasedOn: "2018-09-04", avoidYears: [], cover: "/images/soundtrack/whisper-of-the-worm.webp" },
  { slug: "forsaken-annual-pass", name: "Forsaken Annual Pass", album: "Destiny 2: Forsaken Annual Pass", game: "d2", year: 2019, releasedOn: "2019-07-30", avoidYears: [2018, 2025], cover: "/images/soundtrack/forsaken-annual-pass.webp" },
  { slug: "shadowkeep", name: "Shadowkeep", album: "Destiny 2: Shadowkeep", game: "d2", year: 2019, releasedOn: "2019-09-30", avoidYears: [], cover: "/images/soundtrack/shadowkeep.webp" },
  { slug: "prophecy-dungeon", name: "Prophecy", album: "Destiny 2: Prophecy", game: "d2", year: 2020, releasedOn: "2020-10-06", avoidYears: [], cover: "/images/soundtrack/prophecy-dungeon.webp" },
  { slug: "beyond-light", name: "Beyond Light", album: "Destiny 2: Beyond Light", game: "d2", year: 2020, releasedOn: "2020-11-09", avoidYears: [], cover: "/images/soundtrack/beyond-light.webp" },
  { slug: "the-witch-queen", name: "The Witch Queen", album: "Destiny 2: The Witch Queen", game: "d2", year: 2022, releasedOn: "2022-02-22", avoidYears: [], cover: "/images/soundtrack/the-witch-queen.webp" },
  { slug: "season-of-plunder", name: "Season of Plunder", album: "Destiny 2: Season of Plunder", game: "d2", year: 2022, releasedOn: "2022-09-19", avoidYears: [], cover: "/images/soundtrack/season-of-plunder.webp" },
  { slug: "lightfall", name: "Lightfall", album: "Destiny 2: Lightfall", game: "d2", year: 2023, releasedOn: "2023-02-27", avoidYears: [], cover: "/images/soundtrack/lightfall.webp" },
  { slug: "the-final-shape", name: "The Final Shape", album: "Destiny 2: The Final Shape", game: "d2", year: 2024, releasedOn: "2024-06-03", avoidYears: [], cover: "/images/soundtrack/the-final-shape.webp" },
  { slug: "the-edge-of-fate", name: "The Edge of Fate", album: "Destiny 2: The Edge of Fate", game: "d2", year: 2025, releasedOn: "2025-07-15", avoidYears: [], cover: "/images/soundtrack/the-edge-of-fate.webp" },
  { slug: "legacy-of-the-past", name: "Legacy of the Past", album: "Destiny 2: Legacy of the Past", game: "d2", year: 2025, releasedOn: "2025-09-18", avoidYears: [2022, 2023, 2024], cover: "/images/soundtrack/legacy-of-the-past.webp" },
  { slug: "monument-of-triumph", name: "Monument of Triumph", album: "Destiny 2: Monument of Triumph", game: "d2", year: 2026, releasedOn: "2026-06-09", avoidYears: [2015, 2018, 2019, 2020, 2021, 2022], cover: "/images/soundtrack/monument-of-triumph.webp" },
  { slug: "music-of-the-spheres", name: "Music of the Spheres", album: "Music of the Spheres", game: "d1", year: null, releasedOn: null, avoidYears: [2014], cover: "/images/soundtrack/music-of-the-spheres.webp" },
  { slug: "hope-for-the-future", name: "Hope for the Future", album: "Hope for the Future", game: "d1", year: 2014, releasedOn: "2014-12-08", avoidYears: [2015], cover: "/images/soundtrack/hope-for-the-future.webp" },
];
