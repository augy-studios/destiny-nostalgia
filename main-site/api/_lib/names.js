// Leaderboard display names, checked on the server. The rules themselves are in
// js/display-names.js.

import { HttpError } from "./http.js";
import { readDisplayName } from "../../js/display-names.js";

const PROBLEM_TEXTS = {
  empty_name: "Type a name first.",
  bad_name: "Use letters, numbers, spaces, hyphens and underscores only.",
  rude_name: "Pick a different name.",
};

// Returns the cleaned name or throws a 400 that says what is wrong.
export function cleanName(value) {
  const { name, problem } = readDisplayName(value);
  if (problem !== null) {
    throw new HttpError(400, problem, PROBLEM_TEXTS[problem]);
  }
  return name;
}
