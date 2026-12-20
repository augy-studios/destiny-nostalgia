// Supabase REST and Storage, server side only. SUPABASE_SERVICE_KEY bypasses
// row level security and must never reach a browser.

const TIMEOUT_MS = 8000;

export const QUESTION_BUCKET = "destinycorridors-questions";

export class UpstreamError extends Error {}

export function configured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY);
}

function headers(extra) {
  const key = process.env.SUPABASE_SERVICE_KEY;
  return { apikey: key, Authorization: `Bearer ${key}`, ...extra };
}

async function send(url, { method = "GET", body, extraHeaders, withHeaders = false } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method,
      signal: controller.signal,
      headers: headers({ "Content-Type": "application/json", ...extraHeaders }),
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    if (!res.ok) throw new UpstreamError(`supabase ${res.status}: ${text.slice(0, 200)}`);
    const data = text ? JSON.parse(text) : null;
    return withHeaders ? { data, headers: res.headers } : data;
  } finally {
    clearTimeout(timer);
  }
}

// PostgREST. `path` is everything after /rest/v1/, query string included.
// `prefer` e.g. "return=representation" or "resolution=merge-duplicates".
export function rest(path, { method = "GET", body, prefer } = {}) {
  return send(`${process.env.SUPABASE_URL}/rest/v1/${path}`, {
    method,
    body,
    extraHeaders: prefer ? { Prefer: prefer } : undefined,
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
    const page = (await rest(`${path}${path.includes("?") ? "&" : "?"}limit=${PAGE_ROWS}&offset=${offset}`)) ?? [];
    rows.push(...page);
    if (page.length < PAGE_ROWS) return rows;
  }
}

// PostgREST with an exact count of every row the filters match, from the
// Content-Range header. head: true fetches the count alone.
// Returns { rows, total }.
export async function restCounted(path, { head = false } = {}) {
  const { data, headers } = await send(`${process.env.SUPABASE_URL}/rest/v1/${path}`, {
    method: head ? "HEAD" : "GET",
    extraHeaders: { Prefer: "count=exact" },
    withHeaders: true,
  });
  const total = Number(String(headers.get("content-range") ?? "").split("/")[1]);
  return { rows: data ?? [], total: Number.isFinite(total) ? total : 0 };
}

export function rpc(name, args) {
  return rest(`rpc/${name}`, { method: "POST", body: args });
}

// A URL the browser can PUT one file to, once, within two hours.
// Returns { url, path }.
export async function signedUploadUrl(path, bucket = QUESTION_BUCKET) {
  const data = await send(`${process.env.SUPABASE_URL}/storage/v1/object/upload/sign/${bucket}/${path}`, {
    method: "POST",
    body: {},
  });
  const relative = data?.url;
  if (!relative) throw new UpstreamError("supabase storage: no signed url");
  return { url: `${process.env.SUPABASE_URL}/storage/v1${relative}`, path };
}

export function removeObjects(paths, bucket = QUESTION_BUCKET) {
  if (!paths.length) return Promise.resolve(null);
  return send(`${process.env.SUPABASE_URL}/storage/v1/object/${bucket}`, {
    method: "DELETE",
    body: { prefixes: paths },
  });
}

// The public URL of an object in a public bucket.
export function publicUrl(path, bucket = QUESTION_BUCKET) {
  return path ? `${process.env.SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}` : null;
}
