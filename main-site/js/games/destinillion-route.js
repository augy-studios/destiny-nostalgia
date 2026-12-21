// The Destinillion route: the stops a ship flies past on its way from the
// Tower to Kepler, as static display data. Positions are display data, not
// rules: moving a stop changes no score. Card lines and games badges are
// kept here (not read from the info base) so the flight path needs no network
// access; scripts/test-destinillion-route.mjs checks the badges against the
// info base so drift is caught.
//
// Left off the route on purpose, because none is a point in normal space:
// the Black Garden (a Vex-made space reached through Mars; Mars's line says
// so), Savathun's Throne World (in the Ascendant Plane), the Pale Heart of the
// Traveler (inside the Traveler) and the Lawless Frontier (a menu grouping
// across Mars, Venus and Europa).

// The unit of every distance a player is shown. The numbers are on a made-up
// scale (the Tower is 0, Saturn's rings are about 3,300 and Kepler is 7,000),
// so this is display only: stored scores never change.
export const DISTANCE_UNIT = "million km";

// A distance as players read it, with its unit: 3414 gives "3,414 million
// km". Rounds to a whole number; anything that is not a finite number of at
// least 0 reads as 0.
export function distanceText(distance) {
  let shown = 0;
  if (Number.isFinite(distance) && distance >= 0) {
    shown = Math.round(distance);
  }
  return `${shown.toLocaleString("en-GB")} ${DISTANCE_UNIT}`;
}

// The distance of the last stop, Kepler. Flying on past it is "beyond".
export const ROUTE_END = 7000;

// Every stop and waypoint, strictly increasing in distance.
// kind "stop" gets a name card; kind "waypoint" gets a caption only.
export const STOPS = [
  {
    id: "tower",
    title: "The Tower",
    line: "Earth, in the Last City. Also on Earth are the European Dead Zone, the Farm, the H.E.L.M., Felwinter Peak, the Plaguelands and the Eliksni Quarter",
    slugs: ["the-tower", "the-last-city", "european-dead-zone", "the-farm", "the-helm", "felwinter-peak", "iron-temple", "the-plaguelands", "the-eliksni-quarter"],
    games: ["d1", "d2"],
    astronomicalUnits: 1.0,
    distance: 0,
    kind: "stop"
  },
  {
    id: "cosmodrome",
    title: "The Cosmodrome",
    line: "Earth, in Old Russia. It's where a Guardian first finds a ship",
    slugs: ["the-cosmodrome", "old-russia"],
    games: ["d1", "d2"],
    astronomicalUnits: 1.0,
    distance: 150,
    kind: "stop"
  },
  {
    id: "moon",
    title: "The Moon",
    line: "Earth's moon",
    slugs: ["the-moon"],
    games: ["d1", "d2"],
    astronomicalUnits: 1.0,
    distance: 350,
    kind: "stop"
  },
  {
    id: "venus",
    title: "Venus",
    line: "Ishtar Sink",
    slugs: ["venus", "ishtar-sink"],
    games: ["d1", "d2"],
    astronomicalUnits: 0.72,
    distance: 750,
    kind: "stop"
  },
  {
    id: "mercury",
    title: "Mercury",
    line: "The closest world to the Sun",
    slugs: ["mercury"],
    games: ["d1", "d2"],
    astronomicalUnits: 0.39,
    distance: 1100,
    kind: "stop"
  },
  {
    id: "sun",
    title: "Slingshot round the Sun",
    line: "A slingshot round the Sun, getting as close as 0.3 AU",
    slugs: [],
    games: [],
    astronomicalUnits: 0.3,
    distance: 1250,
    kind: "waypoint"
  },
  {
    id: "mars",
    title: "Mars",
    line: "Meridian Bay, Hellas Basin and Tharsis Outpost. The way into the Black Garden is under Meridian Bay",
    slugs: ["mars", "meridian-bay", "hellas-basin", "tharsis-outpost"],
    games: ["d1", "d2"],
    astronomicalUnits: 1.52,
    distance: 1600,
    kind: "stop"
  },
  {
    id: "reef",
    title: "The Reef",
    line: "The Asteroid Belt, with Vestian Outpost, the Tangled Shore and the Dreaming City",
    slugs: ["the-reef", "vestian-outpost", "the-tangled-shore", "the-dreaming-city"],
    games: ["d1", "d2"],
    astronomicalUnits: 2.7,
    distance: 2000,
    kind: "stop"
  },
  {
    id: "io",
    title: "Io",
    line: "Jupiter",
    slugs: ["io"],
    games: ["d2"],
    astronomicalUnits: 5.2,
    distance: 2500,
    kind: "stop"
  },
  {
    id: "europa",
    title: "Europa",
    line: "Jupiter",
    slugs: ["europa"],
    games: ["d2"],
    astronomicalUnits: 5.2,
    distance: 2700,
    kind: "stop"
  },
  {
    id: "dreadnaught",
    title: "The Dreadnaught",
    line: "In the rings of Saturn",
    slugs: ["the-dreadnaught"],
    games: ["d1", "d2"],
    astronomicalUnits: 9.5,
    distance: 3300,
    kind: "stop"
  },
  {
    id: "titan",
    title: "Titan",
    line: "Saturn's moon, New Pacific Arcology",
    slugs: ["titan", "new-pacific-arcology"],
    games: ["d2"],
    astronomicalUnits: 9.5,
    distance: 3500,
    kind: "stop"
  },
  {
    id: "leviathan",
    title: "The Leviathan",
    line: "Calus's world-eater. It fed on Nessus after the Red War",
    slugs: ["the-leviathan"],
    games: ["d2"],
    astronomicalUnits: 24.6,
    distance: 4100,
    kind: "stop"
  },
  {
    id: "nessus",
    title: "Nessus",
    line: "A centaur between Saturn and Neptune. Its orbit swings from about 12 to 37 AU",
    slugs: ["nessus"],
    games: ["d2"],
    astronomicalUnits: 24.6,
    distance: 4300,
    kind: "stop"
  },
  {
    id: "neomuna",
    title: "Neomuna",
    line: "Neptune",
    slugs: ["neomuna"],
    games: ["d2"],
    astronomicalUnits: 30.1,
    distance: 5300,
    kind: "stop"
  },
  {
    id: "kuiper",
    title: "The Kuiper Belt",
    line: "The Kuiper Belt",
    slugs: [],
    games: [],
    astronomicalUnits: 40,
    distance: 5800,
    kind: "waypoint"
  },
  {
    id: "heliopause",
    title: "The heliopause",
    line: "The edge of the Sun's wind, where you leave the solar system",
    slugs: [],
    games: [],
    astronomicalUnits: 120,
    distance: 6400,
    kind: "waypoint"
  },
  {
    id: "kepler",
    title: "Kepler",
    line: "The Oort Cloud, past the edge",
    slugs: ["kepler"],
    games: ["d2"],
    astronomicalUnits: 2000,
    distance: ROUTE_END,
    kind: "stop"
  }
];

// Returns the index in STOPS of the last stop or waypoint the ship has
// reached at this distance. Distances below zero, or not numbers, count as 0.
export function stopIndexForDistance(distance) {
  let target = Number(distance);
  if (!Number.isFinite(target) || target < 0) {
    target = 0;
  }
  let found = 0;
  for (let index = 0; index < STOPS.length; index += 1) {
    if (STOPS[index].distance <= target) {
      found = index;
    }
  }
  return found;
}

// Returns the first stop or waypoint further than this distance, or null when
// the ship is at or past Kepler.
export function nextStopAfter(distance) {
  const reachedIndex = stopIndexForDistance(distance);
  const nextIndex = reachedIndex + 1;
  if (nextIndex >= STOPS.length) {
    return null;
  }
  return STOPS[nextIndex];
}

// Describes where a distance sits on the route: the last stop reached, the
// next one (null at the end) and how far the ship is between them, from 0 to
// 1. At or past Kepler the fraction is 1.
export function describeDistance(distance) {
  const reachedStop = STOPS[stopIndexForDistance(distance)];
  const nextStop = nextStopAfter(distance);
  if (nextStop === null) {
    return { reachedStop: reachedStop, nextStop: null, fractionToNext: 1 };
  }
  let target = Number(distance);
  if (!Number.isFinite(target) || target < 0) {
    target = 0;
  }
  const span = nextStop.distance - reachedStop.distance;
  let fractionToNext = (target - reachedStop.distance) / span;
  if (fractionToNext < 0) {
    fractionToNext = 0;
  }
  if (fractionToNext > 1) {
    fractionToNext = 1;
  }
  return { reachedStop: reachedStop, nextStop: nextStop, fractionToNext: fractionToNext };
}
