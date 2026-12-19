// The one way the page talks to /api. Every feature module builds its calls
// on `call`; nothing else uses fetch for /api.
//
//   call(method, path, body?, { auth?, timeout? }) -> parsed JSON
//   throws ApiError { status, code, message }; code "offline" when the
//   request never reached the server.

const KEY_STORAGE = "destinycorridors.clientKey";
const TOKEN_STORAGE = "destinycorridors.session";

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message || code);
    this.status = status;
    this.code = code;
  }
}

// A random id tying this browser's games to their submissions. Not an
// identity: it grants nothing and is never shown.
function makeKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

let memoryKey = null;

export function clientKey() {
  try {
    let key = localStorage.getItem(KEY_STORAGE);
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(key ?? "")) {
      key = makeKey();
      localStorage.setItem(KEY_STORAGE, key);
    }
    return key;
  } catch {
    memoryKey ??= makeKey();
    return memoryKey;
  }
}

// The account session token. "Remember me" keeps it in localStorage, which
// survives restarts; otherwise sessionStorage, which ends with the tab.
export function getToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE) ?? sessionStorage.getItem(TOKEN_STORAGE);
  } catch {
    return null;
  }
}

export function setToken(token, remember) {
  try {
    clearToken();
    (remember ? localStorage : sessionStorage).setItem(TOKEN_STORAGE, token);
  } catch {
    // Signed in for this page view only.
  }
}

export function clearToken() {
  try {
    localStorage.removeItem(TOKEN_STORAGE);
    sessionStorage.removeItem(TOKEN_STORAGE);
  } catch {
    // Nothing stored.
  }
}

// `auth`: send the session token. `timeout` in ms.
export async function call(method, path, body, { auth = false, timeout = 15000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(path, {
      method,
      signal: controller.signal,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "offline", "That needs a connection.");
  } finally {
    clearTimeout(timer);
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // An HTML error page from the platform, not the API.
  }
  if (!response.ok) throw new ApiError(response.status, data?.error ?? "server", data?.message);
  return data;
}

// A message fit to show for any ApiError.
export function errorText(err, offlineText = "That needs a connection.") {
  if (err?.code === "offline") return offlineText;
  if (err?.code === "not_configured") return "The server is not set up yet.";
  if (err?.code === "slow_down") return "Too many tries. Wait a few minutes and try again.";
  return err?.message && err.message !== err.code ? err.message : "That did not go through. Try again in a moment.";
}
