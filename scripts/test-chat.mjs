// Checks the chat at a pond without a browser: what a message may hold
// (js/fishing/chat.js) and the rude words that become stars (js/word-filter.js).
// Run: node scripts/test-chat.mjs
import assert from "node:assert/strict";
import { createChatLimiter, LONGEST_MESSAGE, readChatText } from "../main-site/js/fishing/chat.js";
import { FISH, PONDS } from "../main-site/js/fishing/fish-data.js";
import { censorText, hasRudeWord } from "../main-site/js/word-filter.js";

// The first letter stays, the rest are stars.
for (const [said, shown] of [
  ["what the fuck", "what the f***"],
  ["FUUUCK you", "F***** you"],
  ["nice, bitches!", "nice, b******!"],
  ["f u c k off", "f * * * off"],
  ["f.u.c.k", "f******"],
  ["fuuck shiit", "f**** s****"],
  ["fu-cking", "f*******"],
  ["sh17", "s***"],
  ["xsnigger", "x*******"],
  ["sh.it happens", "s**** happens"],
  ["sh1t!", "s***!"],
  ["kick a$$!", "kick a**!"],
  ["\u0455h\u0456t", "\u0455***"],
  ["操你妈 hello", "操** hello"],
]) {
  assert.equal(censorText(said), shown);
}
// Ordinary talk is left alone.
for (const fine of ["saltwater bass", "hot water", "push it, fish it", "his-hit", "shiitake", "snigger", "C8", "T175", "fish17", "Poornima", "生日你好", "你妈妈好", "this hit", "455 kg", "class assist", "raccoon", "cockpit", "Scunthorpe", "his wristwatch", "as! if", "co-op?", "I'm a Titan main", "你好"]) {
  assert.equal(censorText(fine), fine);
}
for (const entry of [...FISH, ...PONDS]) {
  for (const value of Object.values(entry)) {
    if (typeof value === "string") {
      assert.equal(censorText(value), value);
    }
  }
}
assert.equal(hasRudeWord("f_u-c k"), true);
assert.equal(hasRudeWord("Salt Water"), false);
// A harmless word never hides a rude one beside it.
for (const name of ["Yes nigger", "this_nigger", "you twat cher", "saltwater fuck"]) {
  assert.equal(hasRudeWord(name), true);
}

// What a message may hold.
assert.equal(readChatText("  hi \n  there  "), "hi there");
assert.equal(readChatText("a\u202eb\u200bc"), "abc", "nothing that hides or turns the line around");
assert.equal(readChatText("e" + "\u0301".repeat(50)).length < 5, true, "no towers of accents");
assert.equal(Array.from(readChatText("x ".repeat(5000))).length <= LONGEST_MESSAGE, true);
for (const nothing of ["", "   ", "\u200b", null, undefined, 7, {}]) {
  assert.equal(readChatText(nothing), null);
}
// Working through the longest message takes no time to speak of.
const started = performance.now();
for (const odd of ["a.".repeat(500), "f ".repeat(500), "!".repeat(1000), "ａ".repeat(1000)]) {
  readChatText(odd);
}
assert.ok(performance.now() - started < 500);

// Five messages in ten seconds, for each person.
const limiter = createChatLimiter();
for (let count = 0; count < 5; count += 1) {
  assert.equal(limiter.allow("ana", count), true);
}
assert.equal(limiter.allow("ana", 9999), false);
assert.equal(limiter.allow("ben", 9999), true);
assert.equal(limiter.allow("ana", 10000), true);
assert.equal(createChatLimiter(1).allow("ana", 0), true);

console.log("chat: ok");
