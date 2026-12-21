// Unit test for the Destinillion route module. Run: node scripts/test-destinillion-route.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { ROUTE_END, STOPS, stopIndexForDistance, nextStopAfter, describeDistance } from "../main-site/js/games/destinillion-route.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const live = JSON.parse(readFileSync(path.join(here, "fixtures/destinillion/live.json"), "utf8"));
const rows = live.tables.destinations.rows;
const gamesBySlug = new Map();
for (const row of rows) {
  gamesBySlug.set(row[0], row[2]);
}

// strictly increasing, ends at Kepler
assert.equal(ROUTE_END, 7000);
assert.equal(STOPS[0].distance, 0);
for (let index = 1; index < STOPS.length; index += 1) {
  assert.ok(STOPS[index].distance > STOPS[index - 1].distance, "increasing at " + STOPS[index].id);
}
const kepler = STOPS[STOPS.length - 1];
assert.equal(kepler.id, "kepler");
assert.equal(kepler.distance, ROUTE_END);

// shape and games badges match the info base
for (const stop of STOPS) {
  assert.ok(stop.kind === "stop" || stop.kind === "waypoint");
  assert.equal(typeof stop.title, "string");
  assert.equal(typeof stop.line, "string");
  const union = new Set();
  for (const slug of stop.slugs) {
    assert.ok(gamesBySlug.has(slug), "slug in live.json: " + slug);
    for (const game of gamesBySlug.get(slug)) {
      union.add(game);
    }
  }
  assert.deepEqual([...stop.games].sort(), [...union].sort(), "games badges for " + stop.id);
}
assert.equal(new Set(STOPS.map((stop) => { return stop.id; })).size, STOPS.length);

// edge cases
assert.equal(stopIndexForDistance(0), 0);
assert.equal(stopIndexForDistance(-50), 0);
assert.equal(stopIndexForDistance(Number.NaN), 0);
assert.equal(STOPS[stopIndexForDistance(149)].id, "tower");
assert.equal(STOPS[stopIndexForDistance(150)].id, "cosmodrome");
assert.equal(STOPS[stopIndexForDistance(1250)].id, "sun");
assert.equal(stopIndexForDistance(99999), STOPS.length - 1);
assert.equal(nextStopAfter(0).id, "cosmodrome");
assert.equal(nextStopAfter(ROUTE_END), null);
assert.equal(nextStopAfter(ROUTE_END + 500), null);

const start = describeDistance(0);
assert.equal(start.reachedStop.id, "tower");
assert.equal(start.nextStop.id, "cosmodrome");
assert.equal(start.fractionToNext, 0);
const middle = describeDistance(75);
assert.equal(middle.fractionToNext, 0.5);
const exact = describeDistance(350);
assert.equal(exact.reachedStop.id, "moon");
assert.equal(exact.fractionToNext, 0);
const end = describeDistance(ROUTE_END);
assert.equal(end.reachedStop.id, "kepler");
assert.equal(end.nextStop, null);
assert.equal(end.fractionToNext, 1);
assert.equal(describeDistance(ROUTE_END + 1000).nextStop, null);
assert.equal(describeDistance(-5).fractionToNext, 0);

console.log("destinillion route: ok (" + STOPS.length + " stops)");
