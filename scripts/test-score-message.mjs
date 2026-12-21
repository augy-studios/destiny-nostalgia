// Checks the words that go with a "Share my score" link and the reader for
// the link itself (main-site/js/engine/score-message.js).
// Run: node scripts/test-score-message.mjs

import assert from "node:assert/strict";
import { readScoreLinkPath, scoreShareMessage } from "../main-site/js/engine/score-message.js";
import { getGame } from "../main-site/js/games/index.js";

let passed = 0;

// Runs one named check and counts it.
function check(name, run) {
  run();
  passed += 1;
  console.log(`ok   ${name}`);
}

const daily = getGame("destinillion");
const unlimited = getGame("destinillion-unlimited");
const closeUp = getGame("close-up-exotic");

check("Destinillion Daily, today: the score with its unit, then the flight log", () => {
  assert.equal(scoreShareMessage({ definition: daily, score: 3414, day: "2026-12-21", today: "2026-12-21" }), "I flew 3,414 million km in today's Destinillion. See my flight log:");
});

check("Destinillion Daily, another day: names the day", () => {
  assert.equal(scoreShareMessage({ definition: daily, score: 3414, day: "2026-12-20", today: "2026-12-21" }), "I flew 3,414 million km in the Destinillion Daily for 20 December 2026. See my flight log:");
});

check("Destinillion Unlimited", () => {
  assert.equal(scoreShareMessage({ definition: unlimited, score: 3414, day: null, today: "2026-12-21" }), "I flew 3,414 million km in Destinillion. See my flight log:");
  assert.equal(scoreShareMessage({ definition: unlimited, score: 1000, day: null, today: "2026-12-21" }), "I flew 1,000 million km in Destinillion. See my flight log:");
});

check("Destinillion: a ship that never left, and one that flew past the end", () => {
  assert.equal(scoreShareMessage({ definition: daily, score: 0, day: "2026-12-21", today: "2026-12-21" }), "My ship stayed at the Tower in today's Destinillion. See my flight log:");
  assert.equal(scoreShareMessage({ definition: unlimited, score: 0, day: null, today: "2026-12-21" }), "My ship stayed at the Tower in Destinillion. See my flight log:");
  assert.equal(scoreShareMessage({ definition: daily, score: 7300, day: "2026-12-21", today: "2026-12-21" }), "I flew 7,300 million km in today's Destinillion, past the edge of the system. See my flight log:");
});

check("every other game: the score and the game's own title", () => {
  assert.equal(scoreShareMessage({ definition: closeUp, score: 8420, day: null, today: "2026-12-21" }), `I scored 8,420 in ${closeUp.title}. See my game:`);
  assert.ok(scoreShareMessage({ definition: closeUp, score: 8420, day: null, today: "2026-12-21" }).startsWith("I scored 8,420 in Close Up"));
});

check("no old text dump: no set code, no tier list", () => {
  const message = scoreShareMessage({ definition: unlimited, score: 3414, day: null, today: "2026-12-21" });
  assert.equal(/DNU|Legendary|missed|games\/destinillion/.test(message), false);
});

check("readScoreLinkPath: short, damaged and not a score link", () => {
  assert.deepEqual(readScoreLinkPath("/s/AbC1234"), { kind: "short", id: "AbC1234" });
  assert.deepEqual(readScoreLinkPath("/s/AbC1234/"), { kind: "short", id: "AbC1234" });
  assert.deepEqual(readScoreLinkPath("/s/abc"), { kind: "damaged" });
  assert.deepEqual(readScoreLinkPath("/s/AbC12345"), { kind: "damaged" });
  assert.deepEqual(readScoreLinkPath("/s/"), { kind: "damaged" });
  assert.deepEqual(readScoreLinkPath("/s/AbC12%34"), { kind: "damaged" });
  assert.equal(readScoreLinkPath("/games"), null);
  assert.equal(readScoreLinkPath("/"), null);
  assert.equal(readScoreLinkPath("/s"), null);
  assert.equal(readScoreLinkPath("/s/AbC1234/extra"), null);
  assert.equal(readScoreLinkPath(null), null);
});

console.log(`\n${passed} checks passed.`);
