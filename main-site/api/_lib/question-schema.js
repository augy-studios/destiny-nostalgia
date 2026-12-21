// What a question is allowed to look like, in one place for the author
// endpoints and the admin ones. Mirrors the checks in the table.

import { HttpError } from "./http.js";
import { imageVersion, readUploadHandle } from "./picture-token.js";

export const CATEGORIES = ["location", "boss", "lore", "weapon", "armor", "character", "activity", "general"];
export const GAMES = ["d1", "d2"];
export const INFOBASE_TABLES = [
  "releases", "history", "lore_timeline", "destinations", "characters", "classes", "elements",
  "subclasses", "species", "factions", "activities", "bosses", "vendors", "facts",
];
export const IMAGE_TYPES = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" };
export const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

// The columns the account page reads for a question (an author's own, or an
// admin reviewing). Who wrote it, who reviewed it and the timestamps stay
// in the database.
export const QUESTION_FIELDS =
  "id,status,category,games,prompt,image_path,image_credit,choices,answer,explanation,infobase_ref," +
  "requires,review_note";

// The shape sent to browsers: the stored row without the storage path,
// plus whether it has a picture and a short stamp (image_version) that
// changes when the picture does. The page fetches the picture by the
// question's id from /api/image; no storage address is ever sent.
export function presentQuestion(row) {
  const { image_path, ...visible } = row;
  let hasImage = false;
  if (typeof image_path === "string" && image_path !== "") {
    hasImage = true;
  }
  return { ...visible, has_image: hasImage, image_version: imageVersion(image_path) };
}

// Builds the 400 error for a question that fails a check; `field` tells the
// form which input to mark.
function badQuestion(message, field) {
  return new HttpError(400, "bad_question", message, { field });
}

// Trims a text field and checks its length. Returns the text, or null when it
// is empty and not required.
function cleanText(value, field, { minLength = 0, maxLength, required = false, label }) {
  let trimmed = "";
  if (typeof value === "string") {
    trimmed = value.trim();
  }
  if (!trimmed) {
    if (required) {
      throw badQuestion(`${label} is required.`, field);
    }
    return null;
  }
  if (trimmed.length < minLength || trimmed.length > maxLength) {
    let lengthRange = "up to ";
    if (minLength) {
      lengthRange = `${minLength} to `;
    }
    throw badQuestion(`${label} needs to be ${lengthRange}${maxLength} characters.`, field);
  }
  return trimmed;
}

// Checks a whole question (not a partial one) and returns the columns to
// store. `canUseAnyImage` is for admins, who may keep a path that belongs to
// another author; everyone else may only use their own folder.
// The picture comes from the field `image`: "keep" keeps the question's
// current picture (`currentImagePath`, the path stored today), null or
// nothing means no picture, and an upload handle (from /api/questions/upload)
// is the new picture. `image_path` from the browser is never read.
export function cleanQuestion(input, { userId, canUseAnyImage = false, currentImagePath = null }) {
  let question = {};
  if (input && typeof input === "object") {
    question = input;
  }

  let category = "";
  if (question.category !== null && question.category !== undefined) {
    category = String(question.category);
  }
  if (!CATEGORIES.includes(category)) {
    throw badQuestion("Pick a category.", "category");
  }

  let games = [];
  if (Array.isArray(question.games)) {
    games = [...new Set(question.games.map(String))];
  }
  if (!games.length || games.some((game) => { return !GAMES.includes(game); })) {
    throw badQuestion("Pick Destiny 1, Destiny 2 or both.", "games");
  }

  const prompt = cleanText(question.prompt, "prompt", { minLength: 3, maxLength: 300, required: true, label: "The question" });

  let image_path = null;
  if (question.image === "keep") {
    image_path = currentImagePath;
  } else if (question.image !== null && question.image !== undefined && question.image !== "") {
    const path = readUploadHandle(String(question.image));
    const pathShape = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webp|jpg|png)$/;
    if (path === null || !pathShape.test(path)) {
      throw badQuestion("We can't use that image.", "image");
    }
    if (!canUseAnyImage && !path.startsWith(`${userId}/`)) {
      throw badQuestion("That image belongs to someone else.", "image");
    }
    image_path = path;
  }
  const image_credit = cleanText(question.image_credit, "image_credit", { maxLength: 80, label: "The image credit" });

  if (!Array.isArray(question.choices)) {
    throw badQuestion("Add the answer choices.", "choices");
  }
  const choices = question.choices.map((choice) => {
    if (typeof choice === "string") {
      return choice.trim();
    }
    return "";
  });
  if (choices.length < 2 || choices.length > 6) {
    throw badQuestion("Use 2 to 6 choices.", "choices");
  }
  if (choices.some((choice) => { return !choice || choice.length > 120; })) {
    throw badQuestion("Each choice needs 1 to 120 characters.", "choices");
  }
  const lowerCaseChoices = choices.map((choice) => { return choice.toLowerCase(); });
  if (new Set(lowerCaseChoices).size !== choices.length) {
    throw badQuestion("Each choice needs to be different.", "choices");
  }

  const answer = Number(question.answer);
  if (!Number.isInteger(answer) || answer < 0 || answer >= choices.length) {
    throw badQuestion("Pick which choice is the right one.", "answer");
  }

  const explanation = cleanText(question.explanation, "explanation", { maxLength: 600, label: "The explanation" });

  let infobase_ref = null;
  if (question.infobase_ref !== null && question.infobase_ref !== undefined && question.infobase_ref !== "") {
    const reference = String(question.infobase_ref).trim().toLowerCase();
    const referenceMatch = /^([a-z_]+):([a-z0-9-]{1,80})$/.exec(reference);
    if (!referenceMatch || !INFOBASE_TABLES.includes(referenceMatch[1])) {
      throw badQuestion("The info base link must look like table:slug.", "infobase_ref");
    }
    infobase_ref = reference;
  }

  let requires = null;
  if (question.requires !== null && question.requires !== undefined && question.requires !== "") {
    requires = String(question.requires).trim().toLowerCase();
    if (!/^[a-z0-9-]{1,80}$/.test(requires)) {
      throw badQuestion("We don't recognise that release.", "requires");
    }
  }

  return { category, games, prompt, image_path, image_credit, choices, answer, explanation, infobase_ref, requires };
}
