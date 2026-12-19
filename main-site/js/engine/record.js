// A game's log, packed small for replay links and the server. Pure, so the API
// checks a log it is handed with the same code that opens it in the browser.
//
// A packed log is a prefix and base64url text: "z" for deflated JSON (where
// the platform has CompressionStream with deflate-raw), "j" for plain JSON.
// The JSON holds each entry with its time as the gap since the last, which
// compresses far better than absolute times.
//
// Caps stop a hostile log from costing anything: entries, the size of one
// move, the length of a game, and how far a packed log may inflate.

export const MAX_LOG_ENTRIES = 2000;
export const MAX_ACTION_JSON = 300;
export const MAX_GAME_MS = 2 * 60 * 60 * 1000;
export const MAX_PACKED = 60000;
const MAX_INFLATED = 600000;

function toBase64Url(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text) {
  if (typeof text !== "string" || !/^[A-Za-z0-9_-]*$/.test(text)) return null;
  try {
    const bin = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

async function streamThrough(transform, bytes, maxOut) {
  const writer = transform.writable.getWriter();
  const written = writer.write(bytes).then(() => writer.close());
  written.catch(() => {});
  const reader = transform.readable.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > maxOut) {
      reader.cancel().catch(() => {});
      throw new Error("too big");
    }
    chunks.push(value);
  }
  await written;
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

let rawSupport = null;
function hasRawStreams() {
  if (rawSupport === null) {
    try {
      rawSupport = typeof CompressionStream === "function" && Boolean(new CompressionStream("deflate-raw"));
    } catch {
      rawSupport = false;
    }
  }
  return rawSupport;
}

// Node's zlib, only reachable on the server, for runtimes whose streams lack
// deflate-raw. The specifier is built at run time so browsers never look for it.
async function nodeZlib() {
  try {
    return await import(["node", "zlib"].join(":"));
  } catch {
    return null;
  }
}

async function deflate(bytes) {
  if (hasRawStreams()) return streamThrough(new CompressionStream("deflate-raw"), bytes, Infinity);
  const zlib = await nodeZlib();
  return zlib ? new Uint8Array(zlib.deflateRawSync(bytes)) : null;
}

async function inflate(bytes) {
  if (typeof DecompressionStream === "function") {
    try {
      return await streamThrough(new DecompressionStream("deflate-raw"), bytes, MAX_INFLATED);
    } catch {
      // Damaged, too big, or no deflate-raw here: try zlib before giving up.
    }
  }
  const zlib = await nodeZlib();
  if (!zlib) return null;
  try {
    return new Uint8Array(zlib.inflateRawSync(bytes, { maxOutputLength: MAX_INFLATED }));
  } catch {
    return null;
  }
}

// Any JSON value to packed text.
export async function packJson(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const z = await deflate(bytes);
  return z ? `z${toBase64Url(z)}` : `j${toBase64Url(bytes)}`;
}

// Packed text back to a JSON value, or undefined if it is damaged.
export async function unpackJson(text) {
  if (typeof text !== "string" || text.length < 2 || text.length > MAX_PACKED) return undefined;
  const raw = fromBase64Url(text.slice(1));
  if (!raw) return undefined;
  try {
    const bytes = text[0] === "z" ? await inflate(raw) : text[0] === "j" ? raw : null;
    if (!bytes || bytes.length > MAX_INFLATED) return undefined;
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return undefined;
  }
}

// A log from anywhere made safe, as a fresh array, or null if it is not one.
// Times must be whole numbers that never go backwards.
export function cleanLog(raw) {
  if (!Array.isArray(raw) || raw.length > MAX_LOG_ENTRIES) return null;
  const out = [];
  let last = 0;
  for (const entry of raw) {
    if (!Array.isArray(entry)) return null;
    const [t, kind] = entry;
    if (!Number.isInteger(t) || t < last || t > MAX_GAME_MS) return null;
    last = t;
    if (kind === "u") {
      if (entry.length !== 2) return null;
      out.push([t, "u"]);
    } else if (kind === "a") {
      if (entry.length !== 3) return null;
      let json;
      try {
        json = JSON.stringify(entry[2]);
      } catch {
        return null;
      }
      if (json === undefined || json.length > MAX_ACTION_JSON) return null;
      out.push([t, "a", JSON.parse(json)]);
    } else {
      return null;
    }
  }
  return out;
}

export async function packLog(log) {
  const clean = cleanLog(log);
  if (!clean) throw new Error("That log cannot be packed.");
  let last = 0;
  const rows = clean.map((e) => {
    const row = [e[0] - last, ...e.slice(1)];
    last = e[0];
    return row;
  });
  return packJson(rows);
}

// The log a packed string stands for, or null if it is damaged.
export async function unpackLog(text) {
  const rows = await unpackJson(text);
  if (!Array.isArray(rows)) return null;
  let t = 0;
  const log = [];
  for (const row of rows) {
    if (!Array.isArray(row) || !Number.isInteger(row[0]) || row[0] < 0) return null;
    t += row[0];
    log.push([t, ...row.slice(1)]);
  }
  return cleanLog(log);
}
