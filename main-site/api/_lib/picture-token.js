// Picture tokens: how the site names a Bungie or wiki picture to the page
// without ever sending its address. The server turns a picture path into an
// opaque token ("~" and base64url text) and back again; /api/image reads the
// token and fetches the picture itself. Uploaded question images use the same
// sealing for the "upload handle" the upload route gives back (see below).
//
// A token is AES-256-GCM of the plain text [format][host code][prefix code]
// [rest of the path], with a synthetic IV (the first 12 bytes of an HMAC of
// the plain text) so the same picture always gets the same token. That keeps
// replies cacheable and lets the browser, the edge and the service worker
// reuse a picture. Only three hosts can ever come out of a token, so the
// image route is not an open proxy.
//
// The key is IMAGE_TOKEN_KEY (32 or more characters). Without it the key is
// made from SUPABASE_SERVICE_KEY, with a warning once. Changing the key
// changes every token; stored contexts keep raw paths and are not affected.

import { createCipheriv, createDecipheriv, createHash, createHmac } from "node:crypto";
import { HttpError } from "./http.js";
import { PICTURE_TOKEN } from "../../js/games/weapons.js";

export const BUNGIE_HOST = "www.bungie.net";
const FORMAT_VERSION = 1;
const UPLOAD_HOST_CODE = 9;
const MINIMUM_KEY_LENGTH = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const MAXIMUM_REMEMBERED = 5000;

// Host codes, as written inside a token. 9 is an upload handle and is never
// accepted as a picture to fetch.
const HOST_CODES = { "www.bungie.net": 1, "destiny.wiki.gallery": 2, "www.destinypedia.com": 3 };
const HOSTS_BY_CODE = { 1: "www.bungie.net", 2: "destiny.wiki.gallery", 3: "www.destinypedia.com" };

// Common path starts, written as one code to keep tokens short. Code 0 means
// no prefix. Longer prefixes are tried first.
const PREFIXES = [
  "",
  "/common/destiny2_content/screenshots/",
  "/common/destiny2_content/icons/",
  "/common/destiny_content/icons/",
  "/img/destiny_content/pgcr/",
  "/img/theme/destiny/bgs/pgcrs/",
];

// What a path inside a token may look like.
// No "%" (Bungie and wiki picture paths need no escapes, and "%2e%2e" would
// become a real dot-dot segment). Up to 250 characters keeps a token inside
// the 400 characters the page accepts.
const PATH_SHAPE = /^\/[A-Za-z0-9_\-./]{1,250}$/;
const UPLOAD_SHAPE = /^[A-Za-z0-9_\-./]{1,200}$/;

// The keys made from the master key, kept until the settings change.
let keptKeys = null;
let hasWarnedAboutKey = false;
const rememberedTokens = new Map();

// The three keys this module uses, made once per key setting:
// { identity, encryptionKey, ivKey, versionKey }. Throws when neither
// IMAGE_TOKEN_KEY nor SUPABASE_SERVICE_KEY is set.
function keys() {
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
  if (keptKeys !== null && keptKeys.identity === identity) {
    return keptKeys;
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
  keptKeys = {
    identity,
    encryptionKey: createHmac("sha256", master).update("destinycorridors picture token key v1").digest(),
    ivKey: createHmac("sha256", master).update("destinycorridors picture token iv v1").digest(),
    versionKey: master,
  };
  rememberedTokens.clear();
  return keptKeys;
}

// Seals plain bytes into token text: "~" and base64url of iv, ciphertext, tag.
function seal(plainBytes) {
  const { encryptionKey, ivKey } = keys();
  const iv = createHmac("sha256", ivKey).update(plainBytes).digest().subarray(0, IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey, iv);
  const body = Buffer.concat([cipher.update(plainBytes), cipher.final()]);
  return `~${Buffer.concat([iv, body, cipher.getAuthTag()]).toString("base64url")}`;
}

// Opens token text back into its plain bytes, or null when it is not a token
// this key made (wrong shape, damaged, or made under another key).
function open(text) {
  if (typeof text !== "string" || !PICTURE_TOKEN.test(text)) {
    return null;
  }
  const raw = Buffer.from(text.slice(1), "base64url");
  // Only the one canonical spelling of a token is accepted, so a token with
  // extra or changed trailing characters is not a second name for a picture.
  if (raw.length < IV_BYTES + TAG_BYTES + 3 || raw.toString("base64url") !== text.slice(1)) {
    return null;
  }
  try {
    const { encryptionKey } = keys();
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

// Whether a path may be named by a token for a host: shaped like a picture
// path, no "..", and wiki pictures only under /images/.
function isAllowedPath(path, host) {
  if (typeof path !== "string" || !PATH_SHAPE.test(path) || path.includes("..")) {
    return false;
  }
  if (path.includes("//")) {
    return false;
  }
  if (host !== BUNGIE_HOST && !path.startsWith("/images/")) {
    return false;
  }
  // Whatever the address parser makes of the path must stay under the same
  // start (a path that gets rewritten is refused).
  if (new URL(`https://${host}${path}`).pathname !== path) {
    return false;
  }
  return true;
}

// The token for a picture path on one of the three allowed hosts, or null
// when the path is not a usable picture path. The same input always gives
// the same token.
export function pictureToken(path, host = BUNGIE_HOST) {
  const hostCode = HOST_CODES[host];
  if (hostCode === undefined || !isAllowedPath(path, host)) {
    return null;
  }
  const memoryKey = `${host}|${path}`;
  keys();
  const remembered = rememberedTokens.get(memoryKey);
  if (remembered !== undefined) {
    return remembered;
  }
  let prefixCode = 0;
  for (let code = PREFIXES.length - 1; code > 0; code -= 1) {
    if (path.startsWith(PREFIXES[code])) {
      prefixCode = code;
      break;
    }
  }
  const rest = path.slice(PREFIXES[prefixCode].length);
  const plainBytes = Buffer.concat([Buffer.from([FORMAT_VERSION, hostCode, prefixCode]), Buffer.from(rest, "utf8")]);
  const token = seal(plainBytes);
  if (rememberedTokens.size >= MAXIMUM_REMEMBERED) {
    rememberedTokens.clear();
  }
  rememberedTokens.set(memoryKey, token);
  return token;
}

// What a picture token names: { host, path }, or null for anything that is
// not a token of ours, an upload handle, or a path that could be unsafe. This
// is what stops /api/image from fetching anything but the three hosts.
export function readPictureToken(text) {
  const plainBytes = open(text);
  if (plainBytes === null || plainBytes.length < 4 || plainBytes[0] !== FORMAT_VERSION) {
    return null;
  }
  const host = HOSTS_BY_CODE[plainBytes[1]];
  const prefix = PREFIXES[plainBytes[2]];
  if (host === undefined || prefix === undefined) {
    return null;
  }
  const path = `${prefix}${plainBytes.subarray(3).toString("utf8")}`;
  if (!isAllowedPath(path, host)) {
    return null;
  }
  return { host, path };
}

// The sealed handle for an uploaded image's storage path
// ("<user id>/<uuid>.<ext>"). The page gives it back when it saves the
// question; it is never a picture token and /api/image refuses it.
export function uploadHandle(path) {
  if (typeof path !== "string" || !UPLOAD_SHAPE.test(path)) {
    throw new Error("Not an upload path.");
  }
  return seal(Buffer.concat([Buffer.from([FORMAT_VERSION, UPLOAD_HOST_CODE, 0]), Buffer.from(path, "utf8")]));
}

// The storage path an upload handle names, or null when the text is not one
// of ours.
export function readUploadHandle(text) {
  const plainBytes = open(text);
  if (plainBytes === null || plainBytes.length < 4 || plainBytes[0] !== FORMAT_VERSION) {
    return null;
  }
  if (plainBytes[1] !== UPLOAD_HOST_CODE) {
    return null;
  }
  const path = plainBytes.subarray(3).toString("utf8");
  if (!UPLOAD_SHAPE.test(path)) {
    return null;
  }
  return path;
}

// A short stamp that changes when an uploaded image is replaced, so the
// page's cached copy of the old one is not shown: 12 hex characters of an
// HMAC of the storage path. Null when there is no image.
export function imageVersion(imagePath) {
  if (typeof imagePath !== "string" || imagePath === "") {
    return null;
  }
  return createHmac("sha256", keys().versionKey).update(`image version|${imagePath}`).digest("hex").slice(0, 12);
}

// A short stamp of the key setting, for the saved-copy version of the info
// base (so copies holding tokens of another key are reloaded).
export function keyFingerprint() {
  return createHmac("sha256", keys().versionKey).update("key fingerprint").digest("hex").slice(0, 6);
}

// A picture reference the page may hold: a token as is, a stored path as its
// token, anything else null.
function toToken(reference) {
  if (typeof reference !== "string") {
    return null;
  }
  if (PICTURE_TOKEN.test(reference)) {
    return reference;
  }
  return pictureToken(reference);
}

// A picture reference the server may hold: a stored path as is (when it is a
// usable Bungie picture path), a Bungie token as its path. A token that is
// not ours, names another host, or a raw path that is not a usable picture
// path, is a 400 bad_replay.
function toPath(reference) {
  if (typeof reference === "string" && !PICTURE_TOKEN.test(reference)) {
    if (!isAllowedPath(reference, BUNGIE_HOST)) {
      throw new HttpError(400, "bad_replay", "We couldn't read that replay.");
    }
    return reference;
  }
  const picture = readPictureToken(reference);
  if (picture === null || picture.host !== BUNGIE_HOST) {
    throw new HttpError(400, "bad_replay", "We couldn't read that replay.");
  }
  return picture.path;
}

// Copies a curated row's "bungie" column ({ d1, d2 } with def, hash, icon and
// image) with icon and image as tokens. Anything that is not a usable
// picture path becomes null. Null or missing stays as it is.
export function tokenizeBungieReference(bungie) {
  if (bungie === null || bungie === undefined || typeof bungie !== "object") {
    return bungie;
  }
  const copy = {};
  for (const game of Object.keys(bungie)) {
    const entry = bungie[game];
    if (entry === null || entry === undefined || typeof entry !== "object") {
      copy[game] = entry;
      continue;
    }
    const entryCopy = { ...entry };
    for (const field of ["icon", "image"]) {
      if (entryCopy[field] !== undefined && entryCopy[field] !== null) {
        entryCopy[field] = pictureToken(entryCopy[field]);
      }
    }
    copy[game] = entryCopy;
  }
  return copy;
}

// A game context as the page may see it: the game's own mapPictures hook
// turns every picture path into a token (or hides it). Games without the
// hook have no pictures and the context is returned as it is.
export function contextForBrowser(definition, context) {
  if (definition && typeof definition.mapPictures === "function") {
    return definition.mapPictures(context, toToken);
  }
  return context;
}

// A context from the page as the server keeps it: tokens become paths, raw
// paths (from pages cached before tokens) pass. A bad token is 400
// bad_replay.
export function contextFromBrowser(definition, context) {
  if (definition && typeof definition.mapPictures === "function") {
    return definition.mapPictures(context, toPath);
  }
  return context;
}
