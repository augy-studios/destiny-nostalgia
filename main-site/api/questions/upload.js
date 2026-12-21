// POST /api/questions/upload { content_type, data }
// Takes an approved account's screenshot (data is the file as base64, up to
// 3 MB once decoded), keeps it in storage and gives back { upload: "<handle>" },
// a sealed note the question form hands back when it saves the question.
// The page never talks to storage and never learns where the file lives.
// The path always starts with the account's own id (taken from the session),
// which is what lets the question check later that an image belongs to its
// author.

import { randomUUID } from "node:crypto";
import { endpoint, HttpError, limit } from "../_lib/http.js";
import { uploadObject } from "../_lib/supabase.js";
import { requireUser } from "../_lib/auth.js";
import { uploadHandle } from "../_lib/picture-token.js";
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from "../_lib/question-schema.js";

// Whether the first bytes of a file say it really is the image type it
// claims, so nothing else is ever stored under an image name.
function looksLikeImage(bytes, contentType) {
  if (bytes.length < 13) {
    return false;
  }
  if (contentType === "image/png") {
    return bytes.subarray(0, 4).toString("hex") === "89504e47";
  }
  if (contentType === "image/jpeg") {
    return bytes.subarray(0, 3).toString("hex") === "ffd8ff";
  }
  if (contentType === "image/webp") {
    const isRiff = bytes.subarray(0, 4).toString("latin1") === "RIFF";
    return isRiff && bytes.subarray(8, 12).toString("latin1") === "WEBP";
  }
  return false;
}

export default endpoint("POST", async ({ request, body }) => {
  const user = await requireUser(request);
  await limit(request, "upload", 3600, 40, user.id);

  let contentType = "";
  if (body.content_type !== null && body.content_type !== undefined) {
    contentType = String(body.content_type);
  }
  const extension = IMAGE_TYPES[contentType];
  if (!extension) {
    throw new HttpError(400, "bad_type", "Use a webp, jpeg or png image.");
  }
  if (typeof body.data !== "string" || body.data === "") {
    throw new HttpError(400, "bad_data", "We didn't get an image.");
  }
  // Base64 is about a third bigger than the bytes it holds.
  if (body.data.length > Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 8) {
    throw new HttpError(413, "too_big", "Images can be up to 3 MB.");
  }
  const bytes = Buffer.from(body.data, "base64");
  if (bytes.length === 0) {
    throw new HttpError(400, "bad_data", "We didn't get an image.");
  }
  if (bytes.length > MAX_IMAGE_BYTES) {
    throw new HttpError(413, "too_big", "Images can be up to 3 MB.");
  }
  if (!looksLikeImage(bytes, contentType)) {
    throw new HttpError(400, "bad_type", "That file doesn't look like a webp, jpeg or png image.");
  }

  const path = `${user.id}/${randomUUID()}.${extension}`;
  await uploadObject(path, bytes, contentType);
  return { upload: uploadHandle(path) };
});
