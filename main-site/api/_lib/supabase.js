// Supabase REST and Storage, server side only. SUPABASE_SERVICE_KEY bypasses
// row level security and must never reach a browser.
//
// Because the service key can read every row, each caller must ask for only
// the columns it needs and must filter by the signed-in user (or the game's
// client key) itself.

const TIMEOUT_MILLISECONDS = 8000;
const UPLOAD_TIMEOUT_MILLISECONDS = 20000;

export const QUESTION_BUCKET = "destinycorridors-questions";

export class UpstreamError extends Error {}

// True when both Supabase settings are present.
export function configured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY);
}

// The headers every Supabase call carries: the service key twice (as the
// API key and as the bearer token), plus any extra headers passed in.
function buildHeaders(extraHeaders) {
  const serviceKey = process.env.SUPABASE_SERVICE_KEY;
  return { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, ...extraHeaders };
}

// Sends one request to Supabase with an eight second time limit and returns
// the parsed JSON body (or null when the reply has no body). With
// withHeaders set it returns { data, headers } so a caller can read headers
// such as Content-Range. Throws UpstreamError when Supabase answers with an
// error status.
async function send(url, { method = "GET", body, extraHeaders, withHeaders = false } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, TIMEOUT_MILLISECONDS);
  try {
    let requestBody;
    if (body !== undefined) {
      requestBody = JSON.stringify(body);
    }
    const upstreamResponse = await fetch(url, {
      method,
      signal: controller.signal,
      headers: buildHeaders({ "Content-Type": "application/json", ...extraHeaders }),
      body: requestBody,
    });
    const responseText = await upstreamResponse.text();
    if (!upstreamResponse.ok) {
      throw new UpstreamError(`supabase ${upstreamResponse.status}: ${responseText.slice(0, 200)}`);
    }
    let data = null;
    if (responseText) {
      data = JSON.parse(responseText);
    }
    if (withHeaders) {
      return { data, headers: upstreamResponse.headers };
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

// PostgREST. `path` is everything after /rest/v1/, query string included.
// `prefer` e.g. "return=representation" or "resolution=merge-duplicates".
export function rest(path, { method = "GET", body, prefer } = {}) {
  let extraHeaders;
  if (prefer) {
    extraHeaders = { Prefer: prefer };
  }
  return send(`${process.env.SUPABASE_URL}/rest/v1/${path}`, {
    method,
    body,
    extraHeaders,
  });
}

// Every row a read matches. PostgREST stops at the project's row cap (1,000
// on Supabase), so this asks a page at a time until a short page comes back.
// `path` must have an order that leaves no ties (end it on id or a key), or
// rows can repeat or go missing between pages.
export const PAGE_ROWS = 1000;
export async function restAll(path) {
  const rows = [];
  for (let offset = 0; ; offset += PAGE_ROWS) {
    let separator = "?";
    if (path.includes("?")) {
      separator = "&";
    }
    let page = await rest(`${path}${separator}limit=${PAGE_ROWS}&offset=${offset}`);
    if (page === null || page === undefined) {
      page = [];
    }
    rows.push(...page);
    if (page.length < PAGE_ROWS) {
      return rows;
    }
  }
}

// PostgREST with an exact count of every row the filters match, from the
// Content-Range header. head: true fetches the count alone.
// Returns { rows, total }.
export async function restCounted(path, { head = false } = {}) {
  let method = "GET";
  if (head) {
    method = "HEAD";
  }
  const { data, headers } = await send(`${process.env.SUPABASE_URL}/rest/v1/${path}`, {
    method,
    extraHeaders: { Prefer: "count=exact" },
    withHeaders: true,
  });
  let contentRange = headers.get("content-range");
  if (contentRange === null || contentRange === undefined) {
    contentRange = "";
  }
  const total = Number(String(contentRange).split("/")[1]);
  let rows = data;
  if (rows === null || rows === undefined) {
    rows = [];
  }
  if (Number.isFinite(total)) {
    return { rows, total };
  }
  return { rows, total: 0 };
}

// Calls a stored database procedure ("remote procedure call") by name, with
// its arguments sent as the JSON body.
export function callRemoteProcedure(name, procedureArguments) {
  return rest(`rpc/${name}`, { method: "POST", body: procedureArguments });
}

// Keeps one file in storage, under a path nobody has used yet (an existing
// path is refused, never replaced). The bytes come from the server, so the
// browser never gets a storage address. Throws UpstreamError when storage
// says no.
export async function uploadObject(path, bytes, contentType, bucket = QUESTION_BUCKET) {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, UPLOAD_TIMEOUT_MILLISECONDS);
  try {
    const upstreamResponse = await fetch(`${process.env.SUPABASE_URL}/storage/v1/object/${bucket}/${path}`, {
      method: "POST",
      signal: controller.signal,
      headers: buildHeaders({ "Content-Type": contentType, "x-upsert": "false" }),
      body: bytes,
    });
    if (!upstreamResponse.ok) {
      const responseText = await upstreamResponse.text();
      throw new UpstreamError(`supabase storage ${upstreamResponse.status}: ${responseText.slice(0, 200)}`);
    }
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Reads one file from storage with the service key, so it works whether the
// bucket is public or private. Returns { bytes, contentType } (bytes is a
// Buffer; contentType may be "") or null when there is no such file. Throws
// UpstreamError for any other failure.
export async function downloadObject(path, bucket = QUESTION_BUCKET) {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, UPLOAD_TIMEOUT_MILLISECONDS);
  try {
    const upstreamResponse = await fetch(`${process.env.SUPABASE_URL}/storage/v1/object/${bucket}/${path}`, {
      method: "GET",
      signal: controller.signal,
      headers: buildHeaders({}),
    });
    if (upstreamResponse.status === 404 || upstreamResponse.status === 400) {
      return null;
    }
    if (!upstreamResponse.ok) {
      throw new UpstreamError(`supabase storage ${upstreamResponse.status}`);
    }
    let contentType = upstreamResponse.headers.get("content-type");
    if (contentType === null || contentType === undefined) {
      contentType = "";
    }
    return { bytes: Buffer.from(await upstreamResponse.arrayBuffer()), contentType };
  } finally {
    clearTimeout(timer);
  }
}

// Reads part of one file from storage with the service key: the bytes from
// `start` up to but not including `end`. Asks storage for just that range; if
// it answers with the whole file anyway, the part is cut out here. Returns a
// Buffer of exactly end - start bytes, or null when there is no such file or
// it does not hold that range. Throws UpstreamError for any other failure.
export async function downloadObjectRange(path, start, end, bucket) {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, TIMEOUT_MILLISECONDS);
  try {
    const upstreamResponse = await fetch(`${process.env.SUPABASE_URL}/storage/v1/object/${bucket}/${path}`, {
      method: "GET",
      signal: controller.signal,
      headers: buildHeaders({ Range: `bytes=${start}-${end - 1}`, "Accept-Encoding": "identity" }),
    });
    if ([400, 404, 416].includes(upstreamResponse.status)) {
      return null;
    }
    if (!upstreamResponse.ok) {
      throw new UpstreamError(`supabase storage ${upstreamResponse.status}`);
    }
    let bytes = Buffer.from(await upstreamResponse.arrayBuffer());
    if (upstreamResponse.status === 206) {
      const contentRange = String(upstreamResponse.headers.get("content-range"));
      if (!contentRange.startsWith(`bytes ${start}-`)) {
        throw new UpstreamError("supabase storage sent another range");
      }
    } else {
      bytes = bytes.subarray(start, end);
    }
    if (bytes.length !== end - start) {
      return null;
    }
    return bytes;
  } finally {
    clearTimeout(timer);
  }
}

// The size in bytes of one file in storage, or null when there is no such
// file. Throws UpstreamError for any other failure.
export async function objectSize(path, bucket) {
  let details;
  try {
    details = await send(`${process.env.SUPABASE_URL}/storage/v1/object/info/${bucket}/${path}`);
  } catch (error) {
    // Storage answers a missing file with either status.
    if (error instanceof UpstreamError && /^supabase (400|404):/.test(error.message)) {
      return null;
    }
    throw error;
  }
  if (details === null || !Number.isInteger(details.size)) {
    return null;
  }
  return details.size;
}

// An address the browser can PUT one file to, straight into storage, without
// any other sign-in. It works for two hours, for this path only, and never
// replaces a file that is already there. Used for files too big to pass
// through the API. Give it only to someone allowed to upload.
export async function signedUploadUrl(path, bucket) {
  const signed = await send(`${process.env.SUPABASE_URL}/storage/v1/object/upload/sign/${bucket}/${path}`, {
    method: "POST",
    body: {},
  });
  // Storage answers { url: "/object/upload/sign/<bucket>/<path>?token=..." }.
  if (signed === null || typeof signed.url !== "string" || !signed.url.startsWith("/object/upload/sign/")) {
    throw new UpstreamError("supabase storage gave no upload address");
  }
  return `${process.env.SUPABASE_URL}/storage/v1${signed.url}`;
}

// An address anyone can read one private file from until it runs out, whole or
// in parts. Give it only to someone allowed to have the file.
export async function signedReadUrl(path, bucket, seconds) {
  const signed = await send(`${process.env.SUPABASE_URL}/storage/v1/object/sign/${bucket}/${path}`, {
    method: "POST",
    body: { expiresIn: seconds },
  });
  // Storage answers { signedURL: "/object/sign/<bucket>/<path>?token=..." }.
  if (signed === null || typeof signed.signedURL !== "string" || !signed.signedURL.startsWith("/object/sign/")) {
    throw new UpstreamError("supabase storage gave no address to read from");
  }
  return `${process.env.SUPABASE_URL}/storage/v1${signed.signedURL}`;
}

// Deletes the given files from storage. Does nothing for an empty list.
export function removeObjects(paths, bucket = QUESTION_BUCKET) {
  if (!paths.length) {
    return Promise.resolve(null);
  }
  return send(`${process.env.SUPABASE_URL}/storage/v1/object/${bucket}`, {
    method: "DELETE",
    body: { prefixes: paths },
  });
}

// Deletes an uploaded image from storage unless some question still uses it
// (an upload handle can be attached to more than one question). Call after
// the question that held it has been changed or deleted.
export async function removeImageIfUnused(path) {
  if (typeof path !== "string" || path === "") {
    return null;
  }
  const rows = await rest(`destinycorridors_questions?image_path=eq.${encodeURIComponent(path)}&select=id&limit=1`);
  if (Array.isArray(rows) && rows.length > 0) {
    return null;
  }
  return removeObjects([path]);
}
