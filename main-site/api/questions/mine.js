// Your own questions. Approved accounts only.
//   GET     list, with status and review notes
//   POST    create (admins go live at once, everyone else waits as pending)
//   PATCH   { id, ...fields } edit a pending or rejected question; it goes
//           back to pending unless you are an admin
//   DELETE  ?id= remove it and its image

import { endpoint, HttpError, limit, uuid } from "../_lib/http.js";
import { rest, restAll, removeObjects } from "../_lib/supabase.js";
import { requireUser } from "../_lib/auth.js";
import { QUESTION_FIELDS, cleanQuestion, presentQuestion } from "../_lib/question-schema.js";

async function own(id, user) {
  const rows = await rest(`destinycorridors_questions?id=eq.${id}&created_by=eq.${user.id}&select=${QUESTION_FIELDS}&limit=1`);
  if (!rows?.[0]) throw new HttpError(404, "not_found", "No such question.");
  return rows[0];
}

// Image removal is housekeeping; a failure must not undo the change.
const dropImage = (path) => (path ? removeObjects([path]).catch(() => {}) : Promise.resolve());

export default endpoint({
  async GET({ req }) {
    const user = await requireUser(req);
    const rows = await restAll(
      `destinycorridors_questions?created_by=eq.${user.id}&select=${QUESTION_FIELDS}&order=created_at.desc,id.asc`,
    );
    return { questions: rows.map(presentQuestion) };
  },

  async POST({ req, body }) {
    const user = await requireUser(req);
    await limit(req, "question", 3600, 60, user.id);
    const fields = cleanQuestion(body, { userId: user.id });
    const now = new Date().toISOString();
    const row = {
      ...fields,
      created_by: user.id,
      status: user.is_admin ? "approved" : "pending",
      ...(user.is_admin ? { reviewed_by: user.id, reviewed_at: now } : {}),
    };
    const rows = await rest(`destinycorridors_questions?select=${QUESTION_FIELDS}`, {
      method: "POST",
      body: row,
      prefer: "return=representation",
    });
    return { question: presentQuestion(rows[0]) };
  },

  async PATCH({ req, body }) {
    const user = await requireUser(req);
    await limit(req, "question", 3600, 60, user.id);
    const id = uuid(body.id, "bad_question_id");
    const old = await own(id, user);
    if (!user.is_admin && old.status === "approved") {
      throw new HttpError(403, "locked", "An approved question can only be changed by an admin.");
    }

    // Whatever is not sent stays as it was; the whole result is checked.
    const fields = cleanQuestion({ ...old, ...body }, { userId: user.id });
    const now = new Date().toISOString();
    const change = user.is_admin
      ? { ...fields, status: "approved", review_note: null, reviewed_by: user.id, reviewed_at: now }
      : { ...fields, status: "pending", review_note: null, reviewed_by: null, reviewed_at: null };
    const rows = await rest(`destinycorridors_questions?id=eq.${id}&select=${QUESTION_FIELDS}`, {
      method: "PATCH",
      body: { ...change, updated_at: now },
      prefer: "return=representation",
    });
    if (old.image_path && old.image_path !== fields.image_path) await dropImage(old.image_path);
    return { question: presentQuestion(rows[0]) };
  },

  async DELETE({ req, query }) {
    const user = await requireUser(req);
    const id = uuid(query.id, "bad_question_id");
    const old = await own(id, user);
    await rest(`destinycorridors_questions?id=eq.${id}`, { method: "DELETE" });
    await dropImage(old.image_path);
    return { ok: true };
  },
});
