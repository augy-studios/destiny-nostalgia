// Game seeds. A seed decides everything random in a game, so the same seed is
// always the same game: that is what lets players share and replay one, and
// what lets the server rebuild a game to check it.
//
// Written "LF-BXK4-M9TR": the game's code, then eight characters of seed
// proper. Everything here is integer arithmetic. Math.random and the float
// maths functions can differ between engines and would make a game replay
// differently on the server.

const ALPHABET = "BCDFGHJKLMNPQRSTVWXYZ23456789";
const BODY_LENGTH = 8;
const MAX_CODE = 4;

// 32 bit string hash (cyrb53's mixing, folded to one number).
export function hashString(text) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h1 ^ h2) >>> 0;
}

// mulberry32: a small, well mixed generator of unsigned 32 bit integers.
export function randomSource(seedNumber) {
  let a = seedNumber >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };
}

// A whole number in [0, n), every value equally likely. Values from the top
// of the generator's range that would favour small numbers are thrown away.
export function randInt(rng, n) {
  if (!Number.isInteger(n) || n < 1 || n > 4294967296) throw new RangeError("randInt needs a whole number from 1 to 2^32");
  const limit = 4294967296 - (4294967296 % n);
  let v = rng();
  while (v >= limit) v = rng();
  return v % n;
}

// A shuffled copy (Fisher-Yates).
export function shuffle(list, rng) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = randInt(rng, i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function randomBody() {
  // Bytes at or above the limit would make some characters likelier.
  const limit = 256 - (256 % ALPHABET.length);
  let body = "";
  while (body.length < BODY_LENGTH) {
    const [byte] = globalThis.crypto.getRandomValues(new Uint8Array(1));
    if (byte < limit) body += ALPHABET[byte % ALPHABET.length];
  }
  return body;
}

export const validCode = (code) => typeof code === "string" && /^[A-Z][A-Z0-9]{0,3}$/.test(code);

function build(code, body) {
  const text = `${code}-${body.slice(0, 4)}-${body.slice(4)}`;
  return { text, code, number: hashString(text) };
}

// A fresh random seed for a game with this code, or null if the code is bad.
export function newSeed(code) {
  return validCode(code) ? build(code, randomBody()) : null;
}

// Whatever was typed or pasted, forgiving about case, spaces and dashes.
// The last eight characters are the seed proper; what comes before them is
// the game's code. Returns { text, code, number } or null.
export function parseSeed(input) {
  if (typeof input !== "string" || input.length > 40) return null;
  const clean = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (clean.length <= BODY_LENGTH || clean.length > BODY_LENGTH + MAX_CODE) return null;
  const code = clean.slice(0, -BODY_LENGTH);
  const body = clean.slice(-BODY_LENGTH);
  if (!validCode(code) || ![...body].every((c) => ALPHABET.includes(c))) return null;
  return build(code, body);
}
