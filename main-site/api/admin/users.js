// Admin only. Accounts: list, approve, revoke, make or remove admin, delete.

import { endpoint, HttpError, uuid } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";
import { requireUser } from "../_lib/auth.js";

const FIELDS = "id,username,display_name,email,is_approved,is_admin,approved_at,last_login_at,created_at";

async function target(id) {
  const rows = await rest(`destinycorridors_users?id=eq.${id}&select=${FIELDS}&limit=1`);
  if (!rows?.[0]) throw new HttpError(404, "not_found", "No such account.");
  return rows[0];
}

export default endpoint({
  // Pending accounts first, then newest first.
  async GET({ req }) {
    await requireUser(req, { admin: true });
    const users = await rest(
      `destinycorridors_users?select=${FIELDS}&order=is_approved.asc,created_at.desc&limit=500`,
    );
    return { users };
  },

  async PATCH({ req, body }) {
    const me = await requireUser(req, { admin: true });
    const id = uuid(body.user_id, "bad_user_id");
    const action = String(body.action ?? "");
    const user = await target(id);
    const self = id === me.id;
    const now = new Date().toISOString();

    let change;
    switch (action) {
      case "approve":
        change = { is_approved: true, approved_by: me.id, approved_at: now };
        break;
      case "revoke":
        if (self) throw new HttpError(400, "not_yourself", "You cannot revoke your own account.");
        change = { is_approved: false, is_admin: false };
        break;
      case "make_admin":
        if (!user.is_approved) throw new HttpError(400, "not_approved", "Approve the account first.");
        change = { is_admin: true };
        break;
      case "remove_admin":
        if (self) throw new HttpError(400, "not_yourself", "You cannot remove your own admin role.");
        change = { is_admin: false };
        break;
      default:
        throw new HttpError(400, "bad_action");
    }

    const rows = await rest(`destinycorridors_users?id=eq.${id}&select=${FIELDS}`, {
      method: "PATCH",
      body: { ...change, updated_at: now },
      prefer: "return=representation",
    });
    // A revoked account must not stay signed in.
    if (action === "revoke") await rest(`destinycorridors_sessions?user_id=eq.${id}`, { method: "DELETE" });
    return { user: rows?.[0] };
  },

  // Their sessions go with them; their questions stay, with no author.
  async DELETE({ req, query }) {
    const me = await requireUser(req, { admin: true });
    const id = uuid(query.user_id, "bad_user_id");
    if (id === me.id) throw new HttpError(400, "not_yourself", "You cannot delete your own account.");
    await target(id);
    await rest(`destinycorridors_users?id=eq.${id}`, { method: "DELETE" });
    return { ok: true };
  },
});
