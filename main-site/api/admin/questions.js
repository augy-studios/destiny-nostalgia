// Admin only. The question review queue. The admin flag is checked before
// anything is read.
//   GET     ?status=pending|approved|rejected (default pending), ?limit= ?offset=
//   PATCH   { id, action: "approve"|"reject", note } or { id, edit: {...} }
//   DELETE  ?id= removes the question and its image
//
// A question's picture is the field `image` in an edit ("keep" when left out,
// null for none, or an upload handle); replies carry has_image and
// image_version, and the picture is read from /api/image?id=<question id>.
//
// Each question comes with only its author's username and display name.

import { endpoint, HttpError, numberInRange, uuid } from "../_lib/http.js";
import { rest, removeImageIfUnused } from "../_lib/supabase.js";
import { requireUser } from "../_lib/auth.js";
import { QUESTION_FIELDS, cleanQuestion, presentQuestion } from "../_lib/question-schema.js";

const FIELDS_WITH_AUTHOR = `${QUESTION_FIELDS},author:destinycorridors_users!created_by(username,display_name)`;

// Loads one question by id, or throws a 404.
async function loadQuestion(id) {
  const rows = await rest(`destinycorridors_questions?id=eq.${id}&select=${QUESTION_FIELDS}&limit=1`);
  if (!rows || !rows[0]) {
    throw new HttpError(404, "not_found", "Can't find that question.");
  }
  return rows[0];
}

export default endpoint({
  async GET({ request, query }) {
    await requireUser(request, { admin: true });
    let status = "pending";
    if (query.status !== null && query.status !== undefined) {
      status = String(query.status);
    }
    if (!["pending", "approved", "rejected"].includes(status)) {
      throw new HttpError(400, "bad_status");
    }
    const limit = numberInRange(query.limit, 100, 1, 200);
    const offset = numberInRange(query.offset, 0, 0, Number.MAX_SAFE_INTEGER);
    // Oldest first for the queue, so nothing waits forever.
    let order = "updated_at.desc";
    if (status === "pending") {
      order = "created_at.asc";
    }
    const rows = await rest(
      `destinycorridors_questions?status=eq.${status}&select=${FIELDS_WITH_AUTHOR}&order=${order}&limit=${limit}&offset=${offset}`,
    );
    return { questions: rows.map(presentQuestion) };
  },

  // Approve, reject or edit one question. Returns the updated question.
  async PATCH({ request, body }) {
    const admin = await requireUser(request, { admin: true });
    const id = uuid(body.id, "bad_question_id");
    const oldQuestion = await loadQuestion(id);
    const now = new Date().toISOString();
    let change;

    if (body.edit && typeof body.edit === "object") {
      // A picture left out of the edit stays as it was ("keep").
      const cleanedFields = cleanQuestion(
        { ...oldQuestion, image: "keep", ...body.edit },
        { userId: admin.id, canUseAnyImage: true, currentImagePath: oldQuestion.image_path },
      );
      change = { ...cleanedFields };
    } else if (body.action === "approve") {
      let note = "";
      if (body.note !== null && body.note !== undefined) {
        note = String(body.note).trim();
      }
      if (note.length > 300) {
        throw new HttpError(400, "bad_note", "Keep the note to 300 characters or fewer.");
      }
      let reviewNote = null;
      if (note) {
        reviewNote = note;
      }
      change = { status: "approved", review_note: reviewNote, reviewed_by: admin.id, reviewed_at: now };
    } else if (body.action === "reject") {
      let note = "";
      if (body.note !== null && body.note !== undefined) {
        note = String(body.note).trim();
      }
      if (!note || note.length > 300) {
        throw new HttpError(400, "bad_note", "Add a note saying why, up to 300 characters.");
      }
      change = { status: "rejected", review_note: note, reviewed_by: admin.id, reviewed_at: now };
    } else {
      throw new HttpError(400, "bad_action");
    }

    const rows = await rest(`destinycorridors_questions?id=eq.${id}&select=${FIELDS_WITH_AUTHOR}`, {
      method: "PATCH",
      body: { ...change, updated_at: now },
      prefer: "return=representation",
    });
    if (change.image_path !== undefined && oldQuestion.image_path && oldQuestion.image_path !== change.image_path) {
      await removeImageIfUnused(oldQuestion.image_path).catch(() => {
        // Housekeeping only: a failed image delete must not undo the edit.
        return undefined;
      });
    }
    return { question: presentQuestion(rows[0]) };
  },

  // Deletes a question and its image.
  async DELETE({ request, query }) {
    await requireUser(request, { admin: true });
    const id = uuid(query.id, "bad_question_id");
    const oldQuestion = await loadQuestion(id);
    await rest(`destinycorridors_questions?id=eq.${id}`, { method: "DELETE" });
    if (oldQuestion.image_path) {
      await removeImageIfUnused(oldQuestion.image_path).catch(() => {
        // Housekeeping only: a failed image delete must not undo the delete.
        return undefined;
      });
    }
    return { ok: true };
  },
});
