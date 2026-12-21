// Password rules shared by register and change password. Kept simple on
// purpose: no extra packages, and the browser shows the same hints.

import { HttpError } from "./http.js";

const COMMON_PASSWORDS = new Set([
  "password", "password1", "password123", "passw0rd12", "1234567890", "12345678910", "qwertyuiop",
  "qwerty12345", "iloveyou12", "letmein1234", "welcome123", "destiny2024", "destinyfan1",
]);

// Throws HttpError(400, "weak_password") with a message that says what to fix.
export function checkPassword(password) {
  if (typeof password !== "string") {
    throw new HttpError(400, "weak_password", "Enter a password.");
  }

  // Builds the error to throw for one rule that was broken.
  function weakPasswordError(message) {
    return new HttpError(400, "weak_password", message);
  }

  if (password.length < 10) {
    throw weakPasswordError("Use at least 10 characters.");
  }
  // bcrypt only reads the first 72 bytes, so more than that adds nothing.
  if (Buffer.byteLength(password) > 72) {
    throw weakPasswordError("Keep it to 72 characters or fewer.");
  }

  const lowerCasePassword = password.toLowerCase();
  if (COMMON_PASSWORDS.has(lowerCasePassword)) {
    throw weakPasswordError("That password is too common. Pick something harder to guess.");
  }
  if (new Set(password).size < 6) {
    throw weakPasswordError("Use a bigger mix of characters, not the same few over and over.");
  }

  const characterTypeCount =
    Number(/[a-z]/.test(password)) +
    Number(/[A-Z]/.test(password)) +
    Number(/[0-9]/.test(password)) +
    Number(/[^A-Za-z0-9]/.test(password));
  // A long passphrase needs fewer character types than a short password.
  if (characterTypeCount < 2 && password.length < 16) {
    throw weakPasswordError("Mix letters with numbers or symbols, or make it at least 16 characters long.");
  }
}
