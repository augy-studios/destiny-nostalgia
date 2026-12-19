// Password rules shared by register and change password. Kept simple on
// purpose: no extra packages, and the browser shows the same hints.

import { HttpError } from "./http.js";

const COMMON = new Set([
  "password", "password1", "password123", "passw0rd12", "1234567890", "12345678910", "qwertyuiop",
  "qwerty12345", "iloveyou12", "letmein1234", "welcome123", "destiny2024", "destinyfan1",
]);

// Throws HttpError(400, "weak_password") with a message that says what to fix.
export function checkPassword(password, { username = "" } = {}) {
  if (typeof password !== "string") throw new HttpError(400, "weak_password", "Enter a password.");
  const weak = (message) => new HttpError(400, "weak_password", message);

  if (password.length < 10) throw weak("Use at least 10 characters.");
  // bcrypt only reads the first 72 bytes, so more than that adds nothing.
  if (Buffer.byteLength(password) > 72) throw weak("Use at most 72 characters.");

  const lower = password.toLowerCase();
  if (COMMON.has(lower)) throw weak("That password is too common. Pick something less guessable.");
  if (username && username.length >= 3 && lower.includes(username.toLowerCase())) {
    throw weak("Do not put your username in your password.");
  }
  if (new Set(password).size < 6) throw weak("Use a wider mix of characters.");

  const classes =
    Number(/[a-z]/.test(password)) +
    Number(/[A-Z]/.test(password)) +
    Number(/[0-9]/.test(password)) +
    Number(/[^A-Za-z0-9]/.test(password));
  // A long passphrase needs fewer character types than a short password.
  if (classes < 2 && password.length < 16) {
    throw weak("Mix letters with numbers or symbols, or make it 16 characters or longer.");
  }
}
