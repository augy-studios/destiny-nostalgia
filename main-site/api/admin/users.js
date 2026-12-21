// Admin only. Accounts: list, approve, revoke, make or remove admin, delete.
// The admin flag is checked before anything is read. Each account is shown
// with only the fields the admin page displays: no password hash, and no
// approval details.

import { endpoint, HttpError, uuid } from "../_lib/http.js";
import { rest, restAll } from "../_lib/supabase.js";
import { requireUser } from "../_lib/auth.js";

const ACCOUNT_FIELDS = "id,username,display_name,email,is_approved,is_admin,last_login_at,created_at";

// Loads one account by id, or throws a 404.
async function loadAccount(id) {
  const rows = await rest(`destinycorridors_users?id=eq.${id}&select=${ACCOUNT_FIELDS}&limit=1`);
  if (!rows || !rows[0]) {
    throw new HttpError(404, "not_found", "Can't find that account.");
  }
  return rows[0];
}

export default endpoint({
  // Pending accounts first, then newest first.
  async GET({ request }) {
    await requireUser(request, { admin: true });
    const users = await restAll(
      `destinycorridors_users?select=${ACCOUNT_FIELDS}&order=is_approved.asc,created_at.desc,id.asc`,
    );
    return { users };
  },

  // Approve, revoke, make admin or remove admin for one account. Returns the
  // updated account.
  async PATCH({ request, body }) {
    const admin = await requireUser(request, { admin: true });
    const id = uuid(body.user_id, "bad_user_id");
    let action = "";
    if (body.action !== null && body.action !== undefined) {
      action = String(body.action);
    }
    const account = await loadAccount(id);
    const isOwnAccount = id === admin.id;
    const now = new Date().toISOString();

    let change;
    switch (action) {
      case "approve":
        change = { is_approved: true, approved_by: admin.id, approved_at: now };
        break;
      case "revoke":
        if (isOwnAccount) {
          throw new HttpError(400, "not_yourself", "You can't revoke your own account.");
        }
        change = { is_approved: false, is_admin: false };
        break;
      case "make_admin":
        if (!account.is_approved) {
          throw new HttpError(400, "not_approved", "Approve the account first.");
        }
        change = { is_admin: true };
        break;
      case "remove_admin":
        if (isOwnAccount) {
          throw new HttpError(400, "not_yourself", "You can't remove your own admin role.");
        }
        change = { is_admin: false };
        break;
      default:
        throw new HttpError(400, "bad_action");
    }

    const rows = await rest(`destinycorridors_users?id=eq.${id}&select=${ACCOUNT_FIELDS}`, {
      method: "PATCH",
      body: { ...change, updated_at: now },
      prefer: "return=representation",
    });
    // A revoked account must not stay signed in.
    if (action === "revoke") {
      await rest(`destinycorridors_sessions?user_id=eq.${id}`, { method: "DELETE" });
    }
    let updatedAccount;
    if (rows) {
      updatedAccount = rows[0];
    }
    return { user: updatedAccount };
  },

  // Their sessions go with them; their questions stay, with no author.
  async DELETE({ request, query }) {
    const admin = await requireUser(request, { admin: true });
    const id = uuid(query.user_id, "bad_user_id");
    if (id === admin.id) {
      throw new HttpError(400, "not_yourself", "You can't delete your own account.");
    }
    await loadAccount(id);
    await rest(`destinycorridors_users?id=eq.${id}`, { method: "DELETE" });
    return { ok: true };
  },
});
