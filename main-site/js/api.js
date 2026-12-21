// The one way the page talks to /api. Every feature module builds its calls
// on `call`; nothing else uses fetch for /api.
//
//   call(method, path, body?, { auth?, timeout? }) -> parsed JSON
//   throws ApiError { status, code, message }; code "offline" when the
//   request never reached the server.

import { forgetPrivatePictures } from "./image-blob.js";

// Where this browser's random client key is kept.
const CLIENT_KEY_STORAGE = "destinycorridors.clientKey";
// Where the signed-in account's session token is kept.
const SESSION_TOKEN_STORAGE = "destinycorridors.session";

// The error thrown by `call` when the server answers with a failure, or when
// the server cannot be reached at all (status 0, code "offline").
export class ApiError extends Error {
  constructor(status, code, message) {
    let errorMessage = message;
    if (!errorMessage) {
      errorMessage = code;
    }
    super(errorMessage);
    this.status = status;
    this.code = code;
  }
}

// A random id tying this browser's games to their submissions. Not an
// identity: it grants nothing and is never shown.
function makeKey() {
  const randomBytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...randomBytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// Used when the browser will not let us store the key: it lasts until the
// page is closed.
let keyHeldInMemory = null;

// Returns this browser's client key, creating and saving one the first time
// (or when the saved one is not in the expected shape).
export function clientKey() {
  try {
    let savedKey = localStorage.getItem(CLIENT_KEY_STORAGE);
    let savedKeyText = savedKey;
    if (savedKey === null || savedKey === undefined) {
      savedKeyText = "";
    }
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(savedKeyText)) {
      savedKey = makeKey();
      localStorage.setItem(CLIENT_KEY_STORAGE, savedKey);
    }
    return savedKey;
  } catch {
    if (keyHeldInMemory === null || keyHeldInMemory === undefined) {
      keyHeldInMemory = makeKey();
    }
    return keyHeldInMemory;
  }
}

// The account session token. "Remember me" keeps it in localStorage, which
// survives restarts; otherwise sessionStorage, which ends with the tab.
// Returns null when there is no token or storage is unavailable.
export function getToken() {
  try {
    const rememberedToken = localStorage.getItem(SESSION_TOKEN_STORAGE);
    if (rememberedToken !== null && rememberedToken !== undefined) {
      return rememberedToken;
    }
    return sessionStorage.getItem(SESSION_TOKEN_STORAGE);
  } catch {
    return null;
  }
}

// Saves the session token, in localStorage when remember is true and in
// sessionStorage otherwise, after removing any older saved token.
export function setToken(token, remember) {
  try {
    clearToken();
    let chosenStorage = sessionStorage;
    if (remember) {
      chosenStorage = localStorage;
    }
    chosenStorage.setItem(SESSION_TOKEN_STORAGE, token);
  } catch {
    // Signed in for this page view only.
  }
}

// Removes the saved session token from both places it could be kept, and
// forgets any uploaded pictures this browser fetched for the signed-in person.
export function clearToken() {
  forgetPrivatePictures();
  try {
    localStorage.removeItem(SESSION_TOKEN_STORAGE);
    sessionStorage.removeItem(SESSION_TOKEN_STORAGE);
  } catch {
    // Nothing stored.
  }
}

// Sends one request to the API and returns the parsed JSON answer.
// `auth`: send the session token. `timeout` in ms. Throws an ApiError when
// the request fails or the server answers with an error status.
export async function call(method, path, body, { auth = false, timeout = 15000 } = {}) {
  const abortController = new AbortController();
  const timeoutTimer = setTimeout(() => {
    abortController.abort();
  }, timeout);
  const requestHeaders = {};
  if (body !== undefined) {
    requestHeaders["Content-Type"] = "application/json";
  }
  if (auth) {
    const sessionToken = getToken();
    if (sessionToken) {
      requestHeaders.Authorization = `Bearer ${sessionToken}`;
    }
  }

  let requestBody = undefined;
  if (body !== undefined) {
    requestBody = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(path, {
      method,
      signal: abortController.signal,
      headers: requestHeaders,
      body: requestBody,
    });
  } catch {
    throw new ApiError(0, "offline", "You need to be online for that.");
  } finally {
    clearTimeout(timeoutTimer);
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // An HTML error page from the platform, not the API.
  }
  if (!response.ok) {
    // An ended session must not leave someone's uploaded pictures behind.
    if (auth && response.status === 401) {
      forgetPrivatePictures();
    }
    let errorCode = "server";
    let errorMessage = undefined;
    if (data !== null && data !== undefined) {
      if (data.error !== null && data.error !== undefined) {
        errorCode = data.error;
      }
      errorMessage = data.message;
    }
    throw new ApiError(response.status, errorCode, errorMessage);
  }
  return data;
}

// A message fit to show for any ApiError. offlineText replaces the default
// wording when the request never reached the server.
export function errorText(error, offlineText = "You need to be online for that.") {
  let errorCode = undefined;
  let errorMessage = undefined;
  if (error !== null && error !== undefined) {
    errorCode = error.code;
    errorMessage = error.message;
  }
  if (errorCode === "offline") {
    return offlineText;
  }
  if (errorCode === "not_configured") {
    return "The server isn't set up yet.";
  }
  if (errorCode === "slow_down") {
    return "Too many tries. Give it a few minutes and try again.";
  }
  if (errorMessage && errorMessage !== errorCode) {
    return errorMessage;
  }
  return "That didn't work. Try again in a moment.";
}
