// Accounts and sessions. Accounts exist only for question writers and
// admins; playing needs none.
//
// A session is a random token the browser keeps and sends as
// "Authorization: Bearer <token>". Only its SHA-256 is stored.

import { createHash, randomBytes } from "node:crypto";
import { HttpError } from "./http.js";
import { rest } from "./supabase.js";

export const LONG_SESSION_MS = 30 * 24 * 60 * 60 * 1000; // "remember me"
export const SHORT_SESSION_MS = 12 * 60 * 60 * 1000;

export const hashToken = (token) => createHash("sha256").update(token).digest("hex");

const USER_FIELDS = "id,username,display_name,email,is_approved,is_admin,approved_at,last_login_at,created_at";

// The fields a browser may see about its own account.
export function publicUser(user) {
  if (!user) return null;
  const { password_hash, ...rest } = user;
  return rest;
}

// Creates a session and returns its token, which is shown to the browser
// once and never stored.
export async function createSession(userId, remember) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + (remember ? LONG_SESSION_MS : SHORT_SESSION_MS)).toISOString();
  await rest("destinycorridors_sessions", {
    method: "POST",
    body: { user_id: userId, token_hash: hashToken(token), expires_at: expires },
  });
  return { token, expires_at: expires };
}

export function bearer(req) {
  const header = String(req.headers.authorization ?? "");
  const token = header.replace(/^Bearer\s+/i, "").trim();
  return /^[A-Za-z0-9_-]{20,100}$/.test(token) ? token : null;
}

// The signed-in user, or null. An account waiting for approval is returned
// too; callers decide what it may do.
export async function sessionUser(req) {
  const token = bearer(req);
  if (!token) return null;
  const now = encodeURIComponent(new Date().toISOString());
  const rows = await rest(
    `destinycorridors_sessions?token_hash=eq.${hashToken(token)}&expires_at=gt.${now}` +
      `&select=user:destinycorridors_users(${USER_FIELDS})&limit=1`,
  );
  return rows?.[0]?.user ?? null;
}

// Throws unless signed in, approved, and an admin if `admin` is set.
export async function requireUser(req, { admin = false } = {}) {
  const user = await sessionUser(req);
  if (!user) throw new HttpError(401, "signed_out", "Sign in first.");
  if (!user.is_approved) throw new HttpError(403, "pending_approval", "Your account is waiting for an admin to approve it.");
  if (admin && !user.is_admin) throw new HttpError(403, "not_admin", "Only admins can do that.");
  return user;
}

export async function endSession(req) {
  const token = bearer(req);
  if (token) await rest(`destinycorridors_sessions?token_hash=eq.${hashToken(token)}`, { method: "DELETE" });
}
