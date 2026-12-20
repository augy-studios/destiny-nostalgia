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
const TWO_TO_THE_32 = 4294967296;

// 32 bit string hash (cyrb53's mixing, folded to one number). The same text
// always gives the same number; the seed's text is hashed to start the game's
// random source. Every step is integer arithmetic so it never differs between
// browsers and the server.
export function hashString(text) {
  let firstHash = 0xdeadbeef;
  let secondHash = 0x41c6ce57;
  for (let index = 0; index < text.length; index += 1) {
    const characterCode = text.charCodeAt(index);
    firstHash = Math.imul(firstHash ^ characterCode, 2654435761);
    secondHash = Math.imul(secondHash ^ characterCode, 1597334677);
  }
  firstHash = Math.imul(firstHash ^ (firstHash >>> 16), 2246822507) ^ Math.imul(secondHash ^ (secondHash >>> 13), 3266489909);
  secondHash = Math.imul(secondHash ^ (secondHash >>> 16), 2246822507) ^ Math.imul(firstHash ^ (firstHash >>> 13), 3266489909);
  return (firstHash ^ secondHash) >>> 0;
}

// mulberry32: a small, well mixed generator of unsigned 32 bit integers.
// Returns a function; each call gives the next number in the sequence, and a
// given seed number always gives the same sequence.
export function randomSource(seedNumber) {
  let state = seedNumber >>> 0;
  return function nextRandomNumber() {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return (mixed ^ (mixed >>> 14)) >>> 0;
  };
}

// A whole number in [0, upperBound), every value equally likely. Values from
// the top of the generator's range that would favour small numbers are thrown
// away, which is why this can draw more than once from the source.
export function randomInteger(randomNumberSource, upperBound) {
  if (!Number.isInteger(upperBound) || upperBound < 1 || upperBound > TWO_TO_THE_32) {
    throw new RangeError("randomInteger needs a whole number from 1 to 2^32");
  }
  const limit = TWO_TO_THE_32 - (TWO_TO_THE_32 % upperBound);
  let drawnNumber = randomNumberSource();
  while (drawnNumber >= limit) {
    drawnNumber = randomNumberSource();
  }
  return drawnNumber % upperBound;
}

// A shuffled copy of a list (Fisher-Yates). The original list is not changed.
// The order of the draws from the source is part of the game, so it must not
// be altered.
export function shuffle(list, randomNumberSource) {
  const shuffled = list.slice();
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInteger(randomNumberSource, index + 1);
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

// Eight random characters from the seed alphabet, drawn from the browser's or
// server's secure random bytes.
function randomBody() {
  // Bytes at or above the limit would make some characters likelier.
  const limit = 256 - (256 % ALPHABET.length);
  let body = "";
  while (body.length < BODY_LENGTH) {
    const [byte] = globalThis.crypto.getRandomValues(new Uint8Array(1));
    if (byte < limit) {
      body += ALPHABET[byte % ALPHABET.length];
    }
  }
  return body;
}

// True when the text is a possible game code: a capital letter followed by up
// to three capital letters or digits.
export function validCode(code) {
  return typeof code === "string" && /^[A-Z][A-Z0-9]{0,3}$/.test(code);
}

// Puts a game code and an eight character body together into a seed object
// { text, code, number }, where number is the hash that starts the game's
// random source.
function build(code, body) {
  const text = `${code}-${body.slice(0, 4)}-${body.slice(4)}`;
  return { text, code, number: hashString(text) };
}

// A fresh random seed for a game with this code, or null if the code is bad.
export function newSeed(code) {
  if (!validCode(code)) {
    return null;
  }
  return build(code, randomBody());
}

// Whatever was typed or pasted, forgiving about case, spaces and dashes.
// The last eight characters are the seed proper; what comes before them is
// the game's code. Returns { text, code, number } or null.
export function parseSeed(input) {
  if (typeof input !== "string" || input.length > 40) {
    return null;
  }
  const clean = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (clean.length <= BODY_LENGTH || clean.length > BODY_LENGTH + MAX_CODE) {
    return null;
  }
  const code = clean.slice(0, -BODY_LENGTH);
  const body = clean.slice(-BODY_LENGTH);
  if (!validCode(code)) {
    return null;
  }
  const isBodyInAlphabet = [...body].every((character) => {
    return ALPHABET.includes(character);
  });
  if (!isBodyInAlphabet) {
    return null;
  }
  return build(code, body);
}

// A seed for a game code made from a whole number (0 to 2^32 - 1): the number
// written in the seed alphabet as the eight-character body (29^8 is more than
// 2^32, so every number has its own body), then build(). The same number
// always gives the same seed, and the seed round-trips through parseSeed.
// Used for the daily seed when migration 007 is missing. Returns null for a
// bad code or a number outside that range.
export function seedFromNumber(code, wholeNumber) {
  if (!validCode(code)) {
    return null;
  }
  if (!Number.isInteger(wholeNumber) || wholeNumber < 0 || wholeNumber >= TWO_TO_THE_32) {
    return null;
  }
  // The number's digits in base 29, least significant last, padded to eight
  // characters with the alphabet's first character (which stands for 0).
  let remainingNumber = wholeNumber;
  let body = "";
  for (let position = 0; position < BODY_LENGTH; position += 1) {
    const digit = remainingNumber % ALPHABET.length;
    body = ALPHABET[digit] + body;
    remainingNumber = Math.floor(remainingNumber / ALPHABET.length);
  }
  return build(code, body);
}
