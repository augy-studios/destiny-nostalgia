// What a question is allowed to look like, in one place for the author
// endpoints and the admin ones. Mirrors the checks in the table.

import { HttpError } from "./http.js";
import { publicUrl } from "./supabase.js";

export const CATEGORIES = ["location", "boss", "lore", "weapon", "armor", "character", "activity", "general"];
export const GAMES = ["d1", "d2"];
export const INFOBASE_TABLES = [
  "releases", "history", "lore_timeline", "destinations", "characters", "classes", "elements",
  "subclasses", "species", "factions", "activities", "bosses", "vendors", "facts",
];
export const IMAGE_TYPES = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" };
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export const QUESTION_FIELDS =
  "id,category,games,prompt,image_path,image_credit,choices,answer,explanation,infobase_ref," +
  "requires,status,review_note,created_by,reviewed_at,created_at,updated_at";

// The shape sent to browsers: the stored row plus a ready-to-use image URL.
export function presentQuestion(row) {
  return { ...row, image_url: publicUrl(row.image_path) };
}

const bad = (message, field) => new HttpError(400, "bad_question", message, { field });

function text(value, field, { min = 0, max, required = false, label }) {
  const s = typeof value === "string" ? value.trim() : "";
  if (!s) {
    if (required) throw bad(`${label} is required.`, field);
    return null;
  }
  if (s.length < min || s.length > max) {
    throw bad(`${label} must be ${min ? `${min} to ` : "up to "}${max} characters.`, field);
  }
  return s;
}

// Checks a whole question (not a partial one) and returns the columns to
// store. `canUseAnyImage` is for admins, who may keep a path that belongs to
// another author; everyone else may only use their own folder.
export function cleanQuestion(input, { userId, canUseAnyImage = false }) {
  const q = input && typeof input === "object" ? input : {};

  const category = String(q.category ?? "");
  if (!CATEGORIES.includes(category)) throw bad("Pick a category.", "category");

  const games = Array.isArray(q.games) ? [...new Set(q.games.map(String))] : [];
  if (!games.length || games.some((g) => !GAMES.includes(g))) throw bad("Pick Destiny 1, Destiny 2 or both.", "games");

  const prompt = text(q.prompt, "prompt", { min: 3, max: 300, required: true, label: "The question" });

  let image_path = null;
  if (q.image_path != null && q.image_path !== "") {
    const path = String(q.image_path);
    const shape = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webp|jpg|png)$/;
    if (!shape.test(path)) throw bad("That image is not valid.", "image_path");
    if (!canUseAnyImage && !path.startsWith(`${userId}/`)) throw bad("That image is not yours.", "image_path");
    image_path = path;
  }
  const image_credit = text(q.image_credit, "image_credit", { max: 80, label: "The image credit" });

  if (!Array.isArray(q.choices)) throw bad("Add the answer choices.", "choices");
  const choices = q.choices.map((c) => (typeof c === "string" ? c.trim() : ""));
  if (choices.length < 2 || choices.length > 6) throw bad("Use 2 to 6 choices.", "choices");
  if (choices.some((c) => !c || c.length > 120)) throw bad("Each choice needs 1 to 120 characters.", "choices");
  if (new Set(choices.map((c) => c.toLowerCase())).size !== choices.length) throw bad("Choices must all be different.", "choices");

  const answer = Number(q.answer);
  if (!Number.isInteger(answer) || answer < 0 || answer >= choices.length) throw bad("Mark which choice is correct.", "answer");

  const explanation = text(q.explanation, "explanation", { max: 600, label: "The explanation" });

  let infobase_ref = null;
  if (q.infobase_ref != null && q.infobase_ref !== "") {
    const ref = String(q.infobase_ref).trim().toLowerCase();
    const m = /^([a-z_]+):([a-z0-9-]{1,80})$/.exec(ref);
    if (!m || !INFOBASE_TABLES.includes(m[1])) throw bad("The info base link must look like table:slug.", "infobase_ref");
    infobase_ref = ref;
  }

  let requires = null;
  if (q.requires != null && q.requires !== "") {
    requires = String(q.requires).trim().toLowerCase();
    if (!/^[a-z0-9-]{1,80}$/.test(requires)) throw bad("The release slug is not valid.", "requires");
  }

  return { category, games, prompt, image_path, image_credit, choices, answer, explanation, infobase_ref, requires };
}
