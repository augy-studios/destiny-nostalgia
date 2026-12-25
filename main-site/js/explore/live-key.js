// Explore: proof that a message among strangers comes from whoever has the id in
// it. The channel is public: everybody sees every id, and there is no server that
// could tell a copied one from the real one.
//
// So an id is the end of a chain. Its owner makes up a secret and hashes it over
// and over; the id is made from the last hash. Each message that matters (here,
// say, bye) shows the hash before the one shown last. Everybody can hash that
// and see that it leads to the id, but nobody can work out the next one. One that
// was shown before counts for nothing, so copying a message doesn't help either.
//
// This keeps names and chat honest between people who hear each other. It says
// nothing about who somebody is, and a flown path carries no proof: there are far
// too many of those.

// How many messages one id can prove, which is hours of flying and talking.
export const KEY_LENGTH = 1500;
// A code is this many hexadecimal digits of a hash.
const CODE_DIGITS = 20;
const ID_LETTERS = "abcdefghijklmnopqrstuvwxyz0123456789";
const ID_LENGTH = 12;

/* SHA-256. The browser's own only answers later, and then messages would  */
/* overtake each other.                                                     */

// The first 32 bits of the fractional part of a root of a prime.
function rootBits(prime, power) {
  const root = Math.pow(prime, power);
  return ((root - Math.floor(root)) * 4294967296) | 0;
}

// The first `count` primes.
function primes(count) {
  const found = [];
  for (let candidate = 2; found.length < count; candidate += 1) {
    const isPrime = found.every((prime) => {
      return candidate % prime !== 0;
    });
    if (isPrime) {
      found.push(candidate);
    }
  }
  return found;
}

const ROUND_NUMBERS = primes(64).map((prime) => {
  return rootBits(prime, 1 / 3);
});
const START_NUMBERS = primes(8).map((prime) => {
  return rootBits(prime, 1 / 2);
});
const schedule = new Int32Array(64);

// Turns the bits of a whole number to the right.
function turn(value, bits) {
  return (value >>> bits) | (value << (32 - bits));
}

// The SHA-256 hash of a short text of plain letters (55 at most), as eight whole
// numbers.
export function hashNumbers(text) {
  schedule.fill(0);
  for (let index = 0; index < text.length; index += 1) {
    schedule[index >> 2] |= text.charCodeAt(index) << (24 - (index % 4) * 8);
  }
  schedule[text.length >> 2] |= 128 << (24 - (text.length % 4) * 8);
  schedule[15] = text.length * 8;
  for (let index = 16; index < 64; index += 1) {
    const early = schedule[index - 15];
    const late = schedule[index - 2];
    const earlyMix = turn(early, 7) ^ turn(early, 18) ^ (early >>> 3);
    const lateMix = turn(late, 17) ^ turn(late, 19) ^ (late >>> 10);
    schedule[index] = (schedule[index - 16] + earlyMix + schedule[index - 7] + lateMix) | 0;
  }
  let [a, b, c, d, e, f, g, h] = START_NUMBERS;
  for (let index = 0; index < 64; index += 1) {
    const first = (h + (turn(e, 6) ^ turn(e, 11) ^ turn(e, 25)) + ((e & f) ^ (~e & g)) + ROUND_NUMBERS[index] + schedule[index]) | 0;
    const second = ((turn(a, 2) ^ turn(a, 13) ^ turn(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
    h = g;
    g = f;
    f = e;
    e = (d + first) | 0;
    d = c;
    c = b;
    b = a;
    a = (first + second) | 0;
  }
  return [a, b, c, d, e, f, g, h].map((value, index) => {
    return (value + START_NUMBERS[index]) >>> 0;
  });
}

/* The chain ----------------------------------------------------------- */

// The code that a code leads to.
function codeAfter(code) {
  return hashNumbers("explore-code:" + code).map((number) => {
    return number.toString(16).padStart(8, "0");
  }).join("").slice(0, CODE_DIGITS);
}

// The id that belongs to the end of a chain.
function idOf(code) {
  const numbers = hashNumbers("explore-id:" + code);
  let id = "";
  for (let index = 0; index < ID_LENGTH; index += 1) {
    // Two bytes for each letter, so that all letters are about as likely.
    const pair = (numbers[index >> 1] >>> ((index % 2) * 16)) & 65535;
    id = id + ID_LETTERS[pair % ID_LETTERS.length];
  }
  return id;
}

// A secret nobody can guess.
function newSecret() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (number) => {
    return number.toString(16).padStart(2, "0");
  }).join("");
}

// A new id with its proofs: { id, left(), next() }. next() gives { proofNumber,
// proof } for one message, and may be called left() times.
export function createLiveKey(secret = newSecret()) {
  const codes = [codeAfter(secret)];
  while (codes.length <= KEY_LENGTH) {
    codes.push(codeAfter(codes[codes.length - 1]));
  }
  const id = idOf(codes.pop());
  let proofNumber = 0;
  return {
    id,
    left() {
      return codes.length;
    },
    next() {
      proofNumber += 1;
      return { proofNumber, proof: codes.pop() };
    },
  };
}

// Whether a message really comes from the owner of its id. `last` is the last
// proof seen from them, { proofNumber, proof }, or null when there was none.
export function isProven(message, last) {
  let steps = message.proofNumber;
  if (last !== null) {
    steps = message.proofNumber - last.proofNumber;
  }
  if (steps < 1 || message.proofNumber > KEY_LENGTH) {
    return false;
  }
  let code = message.proof;
  for (let step = 0; step < steps; step += 1) {
    code = codeAfter(code);
  }
  if (last !== null) {
    return code === last.proof;
  }
  return idOf(code) === message.id;
}
