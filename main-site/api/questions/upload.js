// POST /api/questions/upload { content_type, size }
// Hands an approved account a one-time URL to PUT a screenshot to. The path
// always starts with the account's own id (taken from the session), which is
// what lets the question check later that an image belongs to its author.

import { randomUUID } from "node:crypto";
import { endpoint, HttpError, limit } from "../_lib/http.js";
import { signedUploadUrl, publicUrl } from "../_lib/supabase.js";
import { requireUser } from "../_lib/auth.js";
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from "../_lib/question-schema.js";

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
  const size = Number(body.size);
  if (!Number.isFinite(size) || size <= 0) {
    throw new HttpError(400, "bad_size");
  }
  if (size > MAX_IMAGE_BYTES) {
    throw new HttpError(413, "too_big", "Images can be at most 5 MB.");
  }

  const path = `${user.id}/${randomUUID()}.${extension}`;
  const signed = await signedUploadUrl(path);
  return { url: signed.url, path, image_url: publicUrl(path) };
});
