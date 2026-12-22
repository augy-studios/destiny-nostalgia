// The sealing under the site's opaque tokens: "~" and base64url text that
// only this server can make or read. Picture tokens (picture-token.js) and
// clip tokens (clip-token.js) both use it, each with a purpose of its own.
// Every purpose has its own keys, so a token made for one can never be read
// as the other.
//
// A token is AES-256-GCM of the plain bytes with a synthetic IV (the first
// 12 bytes of an HMAC of the plain bytes), so the same thing always gets the
// same token. That keeps replies cacheable.
//
// The key is IMAGE_TOKEN_KEY (32 or more characters). Without it the key is
// made from SUPABASE_SERVICE_KEY, with a warning once. Changing the key
// changes every token.

import { createCipheriv, createDecipheriv, createHash, createHmac } from "node:crypto";
import { PICTURE_TOKEN } from "../../js/games/weapons.js";

const MINIMUM_KEY_LENGTH = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;

// The master key and the keys made from it, kept until the settings change.
let keptMaster = null;
let hasWarnedAboutKey = false;

// The master key for the current settings: { identity, master, purposeKeys }.
// `identity` changes when the setting does. Throws when neither
// IMAGE_TOKEN_KEY nor SUPABASE_SERVICE_KEY is set.
export function masterKey() {
  let setting = process.env.IMAGE_TOKEN_KEY;
  let isFallback = false;
  if (setting === null || setting === undefined || setting === "") {
    setting = process.env.SUPABASE_SERVICE_KEY;
    isFallback = true;
  }
  if (setting === null || setting === undefined || setting === "") {
    throw new Error("Picture tokens need IMAGE_TOKEN_KEY (or SUPABASE_SERVICE_KEY).");
  }
  if (!isFallback && setting.length < MINIMUM_KEY_LENGTH) {
    throw new Error(`IMAGE_TOKEN_KEY needs at least ${MINIMUM_KEY_LENGTH} characters.`);
  }
  const identity = `${isFallback}|${setting}`;
  if (keptMaster !== null && keptMaster.identity === identity) {
    return keptMaster;
  }
  if (isFallback && !hasWarnedAboutKey) {
    hasWarnedAboutKey = true;
    console.warn("IMAGE_TOKEN_KEY is not set, so picture tokens are made from the service key.");
  }
  let master;
  if (isFallback) {
    master = createHmac("sha256", setting).update("destinycorridors picture token master v1").digest();
  } else {
    master = createHash("sha256").update(setting).digest();
  }
  keptMaster = { identity, master, purposeKeys: new Map() };
  return keptMaster;
}

// The two keys of one purpose ("picture" or "clip"): { encryptionKey, ivKey }.
function keysFor(purpose) {
  const { master, purposeKeys } = masterKey();
  let keys = purposeKeys.get(purpose);
  if (keys === undefined) {
    keys = {
      encryptionKey: createHmac("sha256", master).update(`destinycorridors ${purpose} token key v1`).digest(),
      ivKey: createHmac("sha256", master).update(`destinycorridors ${purpose} token iv v1`).digest(),
    };
    purposeKeys.set(purpose, keys);
  }
  return keys;
}

// Seals plain bytes into token text: "~" and base64url of iv, ciphertext, tag.
export function seal(purpose, plainBytes) {
  const { encryptionKey, ivKey } = keysFor(purpose);
  const iv = createHmac("sha256", ivKey).update(plainBytes).digest().subarray(0, IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey, iv);
  const body = Buffer.concat([cipher.update(plainBytes), cipher.final()]);
  return `~${Buffer.concat([iv, body, cipher.getAuthTag()]).toString("base64url")}`;
}

// Opens token text back into its plain bytes, or null when it is not a token
// this key made for this purpose (wrong shape, damaged, made for something
// else, or made under another key).
export function open(purpose, text) {
  if (typeof text !== "string" || !PICTURE_TOKEN.test(text)) {
    return null;
  }
  const raw = Buffer.from(text.slice(1), "base64url");
  // Only the one canonical spelling of a token is accepted, so a token with
  // extra or changed trailing characters is not a second name for a thing.
  if (raw.length < IV_BYTES + TAG_BYTES + 3 || raw.toString("base64url") !== text.slice(1)) {
    return null;
  }
  try {
    const { encryptionKey } = keysFor(purpose);
    const iv = raw.subarray(0, IV_BYTES);
    const tag = raw.subarray(raw.length - TAG_BYTES);
    const body = raw.subarray(IV_BYTES, raw.length - TAG_BYTES);
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(body), decipher.final()]);
  } catch (error) {
    return null;
  }
}
