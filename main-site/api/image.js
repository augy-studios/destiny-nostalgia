// GET /api/image: sends a picture's bytes, never its address. The page asks
// for a picture by id or by token and shows what comes back as a blob: URL,
// so it never learns where a picture is kept (docs/hide-images-spec.md).
//
//   GET /api/image?id=<question id>[&v=<image_version>]
//       An uploaded question image. Signed in (Authorization: Bearer, never a
//       query string token) the owner and admins may fetch any of their
//       questions' pictures; anyone, signed in or not, may fetch an approved
//       question's picture. The permission is part of the database query, so
//       someone else's pending picture and a missing one both answer 404.
//       A bad or expired session token is 401. The file is read from storage
//       with the server's credentials. `v` only changes the address when a
//       picture is replaced, so the day-long private cache is safe.
//
//   GET /api/image?token=<picture token>
//       A Bungie or wiki picture named by a token made by this server
//       (api/_lib/picture-token.js). Only three hosts can ever come out of a
//       token, so this is not an open proxy. The picture is fetched here and
//       kept at the edge for a year, so each is asked of Bungie about once.
//
// Any other method is 405, a request with both or neither of id and token is
// 400. Errors are JSON like every route; pictures are the only other reply.
// This route is not built on endpoint() because that always answers JSON.

import { configured, downloadObject, rest, UpstreamError } from "./_lib/supabase.js";
import { sessionUser } from "./_lib/auth.js";
import { readPictureToken } from "./_lib/picture-token.js";
import { IMAGE_TYPES } from "./_lib/question-schema.js";

const FETCH_TIMEOUT_MILLISECONDS = 8000;
const MAXIMUM_PICTURE_BYTES = 8 * 1024 * 1024;
// Only these picture types are ever relayed from Bungie or a wiki. An SVG
// could carry script and would run on this site's address if opened.
const RASTER_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"]);
const UUID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Sends a JSON error with the given status and cache rule.
function sendError(response, status, code, cacheRule) {
  response.setHeader("Cache-Control", cacheRule);
  response.status(status).json({ error: code });
}

// Sends picture bytes with the headers every picture reply carries.
function sendPicture(response, bytes, contentType, cacheRule, extraHeaders) {
  response.setHeader("Content-Type", contentType);
  response.setHeader("Content-Length", String(bytes.length));
  response.setHeader("Cache-Control", cacheRule);
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
  response.setHeader("Content-Disposition", "inline");
  for (const name of Object.keys(extraHeaders)) {
    response.setHeader(name, extraHeaders[name]);
  }
  response.status(200).send(bytes);
}

// The content type to send for an uploaded file: storage's own when it is an
// image type, else one worked out from the file name, else PNG.
function uploadedContentType(storedType, path) {
  const cleanType = String(storedType).split(";")[0].trim().toLowerCase();
  if (Object.hasOwn(IMAGE_TYPES, cleanType)) {
    return cleanType;
  }
  const extension = path.split(".").pop().toLowerCase();
  for (const type of Object.keys(IMAGE_TYPES)) {
    if (IMAGE_TYPES[type] === extension) {
      return type;
    }
  }
  return "image/png";
}

// Answers for an uploaded question image (?id=). The caller is found from
// the Authorization header only.
async function sendUploadedImage(request, response, rawId) {
  const id = String(rawId).trim().toLowerCase();
  let user = null;
  let sentHeader = request.headers.authorization;
  if (sentHeader === null || sentHeader === undefined) {
    sentHeader = "";
  }
  if (String(sentHeader).trim() !== "") {
    user = await sessionUser(request);
    if (user === null) {
      sendError(response, 401, "signed_out", "no-store");
      return;
    }
    if (!user.is_approved) {
      // An account still waiting for approval sees what anyone sees.
      user = null;
    }
  }
  if (!UUID_SHAPE.test(id)) {
    sendError(response, 404, "not_found", "no-store");
    return;
  }

  // The permission is in the filter, so "not yours" and "missing" look alike.
  let filter = `id=eq.${id}&image_path=not.is.null&status=eq.approved`;
  if (user !== null && user.is_admin) {
    filter = `id=eq.${id}&image_path=not.is.null`;
  } else if (user !== null) {
    filter = `id=eq.${id}&image_path=not.is.null&or=(status.eq.approved,created_by.eq.${user.id})`;
  }
  const rows = await rest(`destinycorridors_questions?${filter}&select=image_path&limit=1`);
  if (!Array.isArray(rows) || rows.length === 0 || typeof rows[0].image_path !== "string" || rows[0].image_path === "") {
    sendError(response, 404, "not_found", "no-store");
    return;
  }
  const imagePath = rows[0].image_path;
  const file = await downloadObject(imagePath);
  if (file === null) {
    sendError(response, 404, "not_found", "no-store");
    return;
  }
  sendPicture(response, file.bytes, uploadedContentType(file.contentType, imagePath), "private, max-age=86400", {
    Vary: "Authorization",
  });
}

// Fetches one Bungie or wiki picture for a token (?token=) and sends it with
// a long public cache. A token that is not ours, or names anything but one
// of the three allowed hosts, is a 404.
async function sendTokenPicture(response, token) {
  const picture = readPictureToken(token);
  if (picture === null) {
    sendError(response, 404, "not_found", "public, s-maxage=300");
    return;
  }
  const address = `https://${picture.host}${picture.path}`;
  if (new URL(address).hostname !== picture.host) {
    sendError(response, 404, "not_found", "public, s-maxage=300");
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, FETCH_TIMEOUT_MILLISECONDS);
  let upstream;
  let bytes;
  try {
    upstream = await fetch(address, {
      signal: controller.signal,
      redirect: "error",
      headers: { Accept: "image/*" },
    });
    if (upstream.ok) {
      const announcedLength = Number(upstream.headers.get("content-length"));
      if (Number.isFinite(announcedLength) && announcedLength > MAXIMUM_PICTURE_BYTES) {
        sendError(response, 404, "not_found", "public, s-maxage=300");
        return;
      }
      bytes = Buffer.from(await upstream.arrayBuffer());
    }
  } catch (error) {
    sendError(response, 502, "upstream", "no-store");
    return;
  } finally {
    clearTimeout(timer);
  }

  if (upstream.status === 404 || upstream.status === 410) {
    sendError(response, 404, "not_found", "public, s-maxage=300");
    return;
  }
  if (!upstream.ok) {
    sendError(response, 502, "upstream", "no-store");
    return;
  }
  let contentType = upstream.headers.get("content-type");
  if (contentType === null || contentType === undefined) {
    contentType = "";
  }
  contentType = contentType.split(";")[0].trim().toLowerCase();
  if (!RASTER_TYPES.has(contentType) || bytes.length === 0 || bytes.length > MAXIMUM_PICTURE_BYTES) {
    sendError(response, 404, "not_found", "public, s-maxage=300");
    return;
  }
  sendPicture(response, bytes, contentType, "public, max-age=31536000, s-maxage=31536000, immutable", {});
}

// Whether a query value is a text that is not empty.
function isNonEmptyText(value) {
  if (typeof value !== "string") {
    return false;
  }
  return value !== "";
}

// The route: GET only, then by id or by token.
export default async function handler(request, response) {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    sendError(response, 405, "method_not_allowed", "no-store");
    return;
  }
  if (!configured()) {
    sendError(response, 503, "not_configured", "no-store");
    return;
  }
  let query = request.query;
  if (query === null || query === undefined) {
    query = {};
  }
  const hasId = isNonEmptyText(query.id);
  const hasToken = isNonEmptyText(query.token);
  if (hasId === hasToken) {
    sendError(response, 400, "bad_request", "no-store");
    return;
  }
  try {
    if (hasId) {
      await sendUploadedImage(request, response, query.id);
      return;
    }
    await sendTokenPicture(response, query.token);
  } catch (error) {
    if (response.headersSent) {
      return;
    }
    if (error instanceof UpstreamError || error.name === "AbortError") {
      sendError(response, 502, "upstream", "no-store");
      return;
    }
    console.error(error);
    sendError(response, 500, "server", "no-store");
  }
}
