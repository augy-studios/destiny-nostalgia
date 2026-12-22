// Clip tokens: how the site names a 5 second piece of a soundtrack to the
// page without saying which track it is. The server seals the clip reference
// ("destiny-2-12@47", js/games/soundtrack-clips.js) into an opaque token, and
// GET /api/clip reads it back. A page can only play the clips a game handed
// it, never pick a track or a start of its own.
//
// The sealing is token-seal.js's, under keys of its own: /api/image refuses a
// clip token and /api/clip refuses a picture token. The same clip always gets
// the same token, so replies can be cached.

import { HttpError } from "./http.js";
import { open, seal } from "./token-seal.js";
import { clipReference, isClipReference, readClipReference } from "../../js/games/soundtrack-clips.js";

const PURPOSE = "clip";
// Sealed text is padded to one length, so a token's length says nothing about
// the track (a longer track id would otherwise give a longer token).
const PADDED_LENGTH = 72;

// The token for a clip reference, or null when it is not one.
export function clipToken(reference) {
  if (!isClipReference(reference)) {
    return null;
  }
  return seal(PURPOSE, Buffer.from(reference.padEnd(PADDED_LENGTH, " "), "latin1"));
}

// The clip a token names, as { trackId, start }, or null for anything that is
// not a clip token of ours.
export function readClipToken(token) {
  const plainBytes = open(PURPOSE, token);
  if (plainBytes === null) {
    return null;
  }
  return readClipReference(plainBytes.toString("latin1").trimEnd());
}

// A clip the page may hold: a clip token as it is, a clip reference as its
// token, anything else null.
export function clipForBrowser(clip) {
  if (readClipToken(clip) !== null) {
    return clip;
  }
  return clipToken(clip);
}

// A clip as the server keeps it: the reference a token names. Anything else
// is a 400 bad_replay. A plain reference from a page is refused too: a made-up
// replay could otherwise name any moment of any track and be handed a token
// for each, which would give the whole track away.
export function clipFromBrowser(clip) {
  const named = readClipToken(clip);
  if (named === null) {
    throw new HttpError(400, "bad_replay", "We couldn't read that replay.");
  }
  return clipReference(named.trackId, named.start);
}
