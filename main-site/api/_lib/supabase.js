// Supabase REST and Storage, server side only. SUPABASE_SERVICE_KEY bypasses
// row level security and must never reach a browser.
//
// Because the service key can read every row, each caller must ask for only
// the columns it needs and must filter by the signed-in user (or the game's
// client key) itself.

const TIMEOUT_MILLISECONDS = 8000;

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

// A URL the browser can PUT one file to, once, within two hours.
// Returns { url, path }.
export async function signedUploadUrl(path, bucket = QUESTION_BUCKET) {
  const data = await send(`${process.env.SUPABASE_URL}/storage/v1/object/upload/sign/${bucket}/${path}`, {
    method: "POST",
    body: {},
  });
  let relativeUrl;
  if (data) {
    relativeUrl = data.url;
  }
  if (!relativeUrl) {
    throw new UpstreamError("supabase storage: no signed url");
  }
  return { url: `${process.env.SUPABASE_URL}/storage/v1${relativeUrl}`, path };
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

// The public URL of an object in a public bucket, or null when there is no
// path.
export function publicUrl(path, bucket = QUESTION_BUCKET) {
  if (!path) {
    return null;
  }
  return `${process.env.SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
}
