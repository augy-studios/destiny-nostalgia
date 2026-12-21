// A game's log, packed small for replay links and the server. Pure, so the API
// checks a log it is handed with the same code that opens it in the browser.
//
// A packed log is a prefix and base64url text: "z" for deflated JSON (where
// the platform has CompressionStream with deflate-raw), "j" for plain JSON.
// The JSON holds each entry with its time as the gap since the last, which
// compresses far better than absolute times. (This is stored data: links and
// saved replays in this format already exist, so it must not change.)
//
// Caps stop a hostile log from costing anything: entries, the size of one
// move, the length of a game, and how far a packed log may inflate.

export const MAX_LOG_ENTRIES = 2000;
export const MAX_ACTION_JSON = 300;
export const MAX_GAME_MILLISECONDS = 2 * 60 * 60 * 1000;
export const MAX_PACKED = 60000;
const MAX_INFLATED = 600000;

// Bytes to URL-safe base64 text (no padding). The bytes are handled in chunks
// so a large log cannot overflow the argument limit of fromCharCode.
function toBase64Url(bytes) {
  let binary = "";
  for (let start = 0; start < bytes.length; start += 8192) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 8192));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// URL-safe base64 text back to bytes, or null if the text is not valid.
function fromBase64Url(text) {
  if (typeof text !== "string" || !/^[A-Za-z0-9_-]*$/.test(text)) {
    return null;
  }
  try {
    const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(binary, (character) => {
      return character.charCodeAt(0);
    });
  } catch {
    return null;
  }
}

// Runs bytes through a compression or decompression stream and collects the
// output. Gives up with an error if the output would be bigger than
// `maximumOutput` bytes, so a hostile input cannot use up the memory.
async function streamThrough(transform, bytes, maximumOutput) {
  const writer = transform.writable.getWriter();
  const written = writer.write(bytes).then(() => {
    return writer.close();
  });
  written.catch(() => {});
  const reader = transform.readable.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    total += value.length;
    if (total > maximumOutput) {
      reader.cancel().catch(() => {});
      throw new Error("too big");
    }
    chunks.push(value);
  }
  await written;
  const output = new Uint8Array(total);
  let position = 0;
  for (const chunk of chunks) {
    output.set(chunk, position);
    position += chunk.length;
  }
  return output;
}

let rawSupport = null;

// Whether this runtime can compress with "deflate-raw" (worked out once).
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

// Compresses bytes, or returns null when this runtime has no way to.
async function deflate(bytes) {
  if (hasRawStreams()) {
    return streamThrough(new CompressionStream("deflate-raw"), bytes, Infinity);
  }
  const zlib = await nodeZlib();
  if (zlib) {
    return new Uint8Array(zlib.deflateRawSync(bytes));
  }
  return null;
}

// Decompresses bytes, or returns null if they are damaged or inflate to more
// than MAX_INFLATED bytes.
async function inflate(bytes) {
  if (typeof DecompressionStream === "function") {
    try {
      return await streamThrough(new DecompressionStream("deflate-raw"), bytes, MAX_INFLATED);
    } catch {
      // Damaged, too big, or no deflate-raw here: try zlib before giving up.
    }
  }
  const zlib = await nodeZlib();
  if (!zlib) {
    return null;
  }
  try {
    return new Uint8Array(zlib.inflateRawSync(bytes, { maxOutputLength: MAX_INFLATED }));
  } catch {
    return null;
  }
}

// Any JSON value to packed text: "z" and deflated base64url when compression
// is available, otherwise "j" and plain base64url.
export async function packJson(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const deflated = await deflate(bytes);
  if (deflated) {
    return `z${toBase64Url(deflated)}`;
  }
  return `j${toBase64Url(bytes)}`;
}

// Packed text back to a JSON value, or undefined if it is damaged.
export async function unpackJson(text) {
  if (typeof text !== "string" || text.length < 2 || text.length > MAX_PACKED) {
    return undefined;
  }
  const rawBytes = fromBase64Url(text.slice(1));
  if (!rawBytes) {
    return undefined;
  }
  try {
    let bytes = null;
    if (text[0] === "z") {
      bytes = await inflate(rawBytes);
    } else if (text[0] === "j") {
      bytes = rawBytes;
    }
    if (!bytes || bytes.length > MAX_INFLATED) {
      return undefined;
    }
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return undefined;
  }
}

// A log from anywhere made safe, as a fresh array, or null if it is not one.
// Times must be whole numbers that never go backwards. Each entry is
// [timeInMilliseconds, "a", action] for a move or [timeInMilliseconds, "u"]
// for an undo.
export function cleanLog(rawLog) {
  if (!Array.isArray(rawLog) || rawLog.length > MAX_LOG_ENTRIES) {
    return null;
  }
  const cleanEntries = [];
  let previousTime = 0;
  for (const entry of rawLog) {
    if (!Array.isArray(entry)) {
      return null;
    }
    const [time, kind] = entry;
    if (!Number.isInteger(time) || time < previousTime || time > MAX_GAME_MILLISECONDS) {
      return null;
    }
    previousTime = time;
    if (kind === "u") {
      if (entry.length !== 2) {
        return null;
      }
      cleanEntries.push([time, "u"]);
    } else if (kind === "a") {
      if (entry.length !== 3) {
        return null;
      }
      let actionJson;
      try {
        actionJson = JSON.stringify(entry[2]);
      } catch {
        return null;
      }
      if (actionJson === undefined || actionJson.length > MAX_ACTION_JSON) {
        return null;
      }
      cleanEntries.push([time, "a", JSON.parse(actionJson)]);
    } else {
      return null;
    }
  }
  return cleanEntries;
}

// A log to packed text. Each time is stored as the gap since the entry before
// it. Throws if the log is not valid.
export async function packLog(log) {
  const cleanEntries = cleanLog(log);
  if (!cleanEntries) {
    throw new Error("We couldn't pack that log.");
  }
  let previousTime = 0;
  const rows = cleanEntries.map((entry) => {
    const row = [entry[0] - previousTime, ...entry.slice(1)];
    previousTime = entry[0];
    return row;
  });
  return packJson(rows);
}

// The log a packed string stands for, or null if it is damaged.
export async function unpackLog(text) {
  const rows = await unpackJson(text);
  if (!Array.isArray(rows)) {
    return null;
  }
  let time = 0;
  const log = [];
  for (const row of rows) {
    if (!Array.isArray(row) || !Number.isInteger(row[0]) || row[0] < 0) {
      return null;
    }
    time += row[0];
    log.push([time, ...row.slice(1)]);
  }
  return cleanLog(log);
}
