// Your own questions. Approved accounts only. Every read and write is
// limited to questions whose author is the signed-in user (from the
// session, never from the request).
//   GET     list, with status and review notes
//   POST    create (admins go live at once, everyone else waits as pending)
//   PATCH   { id, ...fields } edit a pending or rejected question; it goes
//           back to pending unless you are an admin
//   DELETE  ?id= remove it and its image
// The picture is the field `image`: "keep" (edits only), null for none, or the
// upload handle /api/questions/upload gave back. Replies carry has_image and
// image_version; the picture itself comes from /api/image?id=<question id>.

import { endpoint, HttpError, limit, uuid } from "../_lib/http.js";
import { rest, restAll, removeImageIfUnused } from "../_lib/supabase.js";
import { requireUser } from "../_lib/auth.js";
import { QUESTION_FIELDS, cleanQuestion, presentQuestion } from "../_lib/question-schema.js";

// Loads one of this user's own questions, or throws a 404 (also when the
// question exists but belongs to someone else).
async function loadOwnQuestion(id, user) {
  const rows = await rest(
    `destinycorridors_questions?id=eq.${id}&created_by=eq.${user.id}&select=${QUESTION_FIELDS}&limit=1`,
  );
  if (!rows || !rows[0]) {
    throw new HttpError(404, "not_found", "Can't find that question.");
  }
  return rows[0];
}

// Image removal is housekeeping; a failure must not undo the change.
async function dropImage(path) {
  if (!path) {
    return;
  }
  try {
    await removeImageIfUnused(path);
  } catch (error) {
    // Ignored on purpose, as described above.
  }
}

export default endpoint({
  // Lists the signed-in user's own questions, newest first.
  async GET({ request }) {
    const user = await requireUser(request);
    const rows = await restAll(
      `destinycorridors_questions?created_by=eq.${user.id}&select=${QUESTION_FIELDS}&order=created_at.desc,id.asc`,
    );
    return { questions: rows.map(presentQuestion) };
  },

  // Creates a question owned by the signed-in user.
  async POST({ request, body }) {
    const user = await requireUser(request);
    await limit(request, "question", 3600, 60, user.id);
    const cleanedFields = cleanQuestion(body, { userId: user.id });
    const now = new Date().toISOString();
    const row = {
      ...cleanedFields,
      created_by: user.id,
      status: "pending",
    };
    if (user.is_admin) {
      row.status = "approved";
      row.reviewed_by = user.id;
      row.reviewed_at = now;
    }
    const rows = await rest(`destinycorridors_questions?select=${QUESTION_FIELDS}`, {
      method: "POST",
      body: row,
      prefer: "return=representation",
    });
    return { question: presentQuestion(rows[0]) };
  },

  // Edits one of the user's own questions. Whatever is not sent stays as it
  // was, and the whole result is checked again.
  async PATCH({ request, body }) {
    const user = await requireUser(request);
    await limit(request, "question", 3600, 60, user.id);
    const id = uuid(body.id, "bad_question_id");
    const oldQuestion = await loadOwnQuestion(id, user);
    if (!user.is_admin && oldQuestion.status === "approved") {
      throw new HttpError(403, "locked", "Only an admin can change an approved question.");
    }

    // Whatever is not sent stays as it was, the picture included ("keep").
    const cleanedFields = cleanQuestion(
      { ...oldQuestion, image: "keep", ...body },
      { userId: user.id, currentImagePath: oldQuestion.image_path },
    );
    const now = new Date().toISOString();
    let change;
    if (user.is_admin) {
      change = { ...cleanedFields, status: "approved", review_note: null, reviewed_by: user.id, reviewed_at: now };
    } else {
      change = { ...cleanedFields, status: "pending", review_note: null, reviewed_by: null, reviewed_at: null };
    }
    // The author filter is repeated here so the update itself can only ever
    // touch this user's own question.
    const rows = await rest(`destinycorridors_questions?id=eq.${id}&created_by=eq.${user.id}&select=${QUESTION_FIELDS}`, {
      method: "PATCH",
      body: { ...change, updated_at: now },
      prefer: "return=representation",
    });
    if (oldQuestion.image_path && oldQuestion.image_path !== cleanedFields.image_path) {
      await dropImage(oldQuestion.image_path);
    }
    return { question: presentQuestion(rows[0]) };
  },

  // Deletes one of the user's own questions and its image.
  async DELETE({ request, query }) {
    const user = await requireUser(request);
    const id = uuid(query.id, "bad_question_id");
    const oldQuestion = await loadOwnQuestion(id, user);
    await rest(`destinycorridors_questions?id=eq.${id}&created_by=eq.${user.id}`, { method: "DELETE" });
    await dropImage(oldQuestion.image_path);
    return { ok: true };
  },
});
