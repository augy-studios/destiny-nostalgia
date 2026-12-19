// Admin only. The question review queue.
//   GET     ?status=pending|approved|rejected (default pending), ?limit= ?offset=
//   PATCH   { id, action: "approve"|"reject", note } or { id, edit: {...} }
//   DELETE  ?id= removes the question and its image

import { endpoint, HttpError, uuid } from "../_lib/http.js";
import { rest, removeObjects } from "../_lib/supabase.js";
import { requireUser } from "../_lib/auth.js";
import { QUESTION_FIELDS, cleanQuestion, presentQuestion } from "../_lib/question-schema.js";

const WITH_AUTHOR = `${QUESTION_FIELDS},author:destinycorridors_users!created_by(username,display_name)`;

async function load(id) {
  const rows = await rest(`destinycorridors_questions?id=eq.${id}&select=${QUESTION_FIELDS}&limit=1`);
  if (!rows?.[0]) throw new HttpError(404, "not_found", "No such question.");
  return rows[0];
}

export default endpoint({
  async GET({ req, query }) {
    await requireUser(req, { admin: true });
    const status = String(query.status ?? "pending");
    if (!["pending", "approved", "rejected"].includes(status)) throw new HttpError(400, "bad_status");
    const limit = Math.min(200, Math.max(1, Math.floor(Number(query.limit)) || 100));
    const offset = Math.max(0, Math.floor(Number(query.offset)) || 0);
    // Oldest first for the queue, so nothing waits forever.
    const order = status === "pending" ? "created_at.asc" : "updated_at.desc";
    const rows = await rest(
      `destinycorridors_questions?status=eq.${status}&select=${WITH_AUTHOR}&order=${order}&limit=${limit}&offset=${offset}`,
    );
    return { questions: rows.map(presentQuestion) };
  },

  async PATCH({ req, body }) {
    const me = await requireUser(req, { admin: true });
    const id = uuid(body.id, "bad_question_id");
    const old = await load(id);
    const now = new Date().toISOString();
    let change;

    if (body.edit && typeof body.edit === "object") {
      const fields = cleanQuestion({ ...old, ...body.edit }, { userId: me.id, canUseAnyImage: true });
      change = { ...fields };
    } else if (body.action === "approve") {
      const note = String(body.note ?? "").trim();
      if (note.length > 300) throw new HttpError(400, "bad_note", "The note can be at most 300 characters.");
      change = { status: "approved", review_note: note || null, reviewed_by: me.id, reviewed_at: now };
    } else if (body.action === "reject") {
      const note = String(body.note ?? "").trim();
      if (!note || note.length > 300) throw new HttpError(400, "bad_note", "Say why, in up to 300 characters.");
      change = { status: "rejected", review_note: note, reviewed_by: me.id, reviewed_at: now };
    } else {
      throw new HttpError(400, "bad_action");
    }

    const rows = await rest(`destinycorridors_questions?id=eq.${id}&select=${WITH_AUTHOR}`, {
      method: "PATCH",
      body: { ...change, updated_at: now },
      prefer: "return=representation",
    });
    if (change.image_path !== undefined && old.image_path && old.image_path !== change.image_path) {
      await removeObjects([old.image_path]).catch(() => {});
    }
    return { question: presentQuestion(rows[0]) };
  },

  async DELETE({ req, query }) {
    await requireUser(req, { admin: true });
    const id = uuid(query.id, "bad_question_id");
    const old = await load(id);
    await rest(`destinycorridors_questions?id=eq.${id}`, { method: "DELETE" });
    if (old.image_path) await removeObjects([old.image_path]).catch(() => {});
    return { ok: true };
  },
});
