// POST /api/destinillion/stats  { game_id, client_key, answers }
//   -> { prompts: [{ template: "wx-hand-cannon", players: 412, count: 128 }] }
// Live numbers for the score page, after the game is finished: for each
// rarity prompt of the stored context, in order, how many counted players
// gave a valid answer to it ("*", the same meaning as the context's n and the
// reveal's players) and how many gave the player's own answer.
//
// answers is the player's own answer id per rarity prompt ("" for none, at
// most 7); count sums that answer's own and alias ids from the stored
// context, and is 0 for "" or an id the context does not hold. Aggregates
// only (no names, keys or addresses), and only to the browser that played
// the game (same client_key), only once finished_at is set (409 unfinished
// otherwise), so a day's shares are never seen before playing. The counts
// are every counted player so far, not just today's. Without 007:
// { prompts: [] }.
// Rate limit: limit(request, "stats", 600, 60). Not cached.

import { endpoint, HttpError, clientKey, limit, uuid } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";
import { readCounts } from "../_lib/destinillion.js";

// The games whose stored context has rarity prompts (the stored key q).
const STATS_GAMES = new Set(["destinillion", "destinillion-unlimited"]);

// A set holds at most this many rarity prompts (and so answers).
const MAX_PROMPTS = 7;

// An answer id as the contexts write it (base 36, short), or "" for none.
const ANSWER_ID_PATTERN = /^[a-z0-9]{0,16}$/;

// The player's answers from the request: a list of at most MAX_PROMPTS answer
// ids or "". Throws a 400 for anything else.
function cleanAnswers(value) {
  if (!Array.isArray(value) || value.length > MAX_PROMPTS) {
    throw new HttpError(400, "bad_answers", "answers is a list of answer ids.");
  }
  for (const answerId of value) {
    if (typeof answerId !== "string" || !ANSWER_ID_PATTERN.test(answerId)) {
      throw new HttpError(400, "bad_answers", "answers is a list of answer ids.");
    }
  }
  return value.slice();
}

// Every id an answer entry stands for: its own and its alias ids. A stored
// answer entry is [answerId, shareBasisPoints, count, ...aliasIds].
function idsOfEntry(entry) {
  if (!Array.isArray(entry) || typeof entry[0] !== "string") {
    return [];
  }
  const ids = [entry[0]];
  for (const aliasId of entry.slice(3)) {
    if (typeof aliasId === "string") {
      ids.push(aliasId);
    }
  }
  return ids;
}

// How many counted players gave the answer `answerId` to a stored prompt:
// the counts of every id of the entry that holds it, 0 when none does.
function countOfAnswer(prompt, answerId, templateCounts) {
  if (answerId === "" || !Array.isArray(prompt.a)) {
    return 0;
  }
  for (const entry of prompt.a) {
    const ids = idsOfEntry(entry);
    if (!ids.includes(answerId)) {
      continue;
    }
    let total = 0;
    for (const id of ids) {
      const playerCount = templateCounts[id];
      if (Number.isSafeInteger(playerCount)) {
        total += playerCount;
      }
    }
    return total;
  }
  return 0;
}

export default endpoint("POST", async ({ request, body }) => {
  const gameId = uuid(body.game_id);
  const key = clientKey(body.client_key);
  const answers = cleanAnswers(body.answers);

  await limit(request, "stats", 600, 60);

  // Only this browser's own game can be read.
  const games = await rest(
    `destinycorridors_games?id=eq.${gameId}&client_key=eq.${key}&select=game,finished_at,context`,
  );
  let game = null;
  if (Array.isArray(games) && games.length > 0) {
    game = games[0];
  }
  if (game === null) {
    throw new HttpError(404, "not_found", "That game does not exist.");
  }
  if (!STATS_GAMES.has(game.game)) {
    throw new HttpError(400, "unknown_game", "That game has no answer counts.");
  }
  if (!game.finished_at) {
    throw new HttpError(409, "unfinished", "Finish the game to see how others answered.");
  }

  let storedPrompts = [];
  if (game.context && Array.isArray(game.context.q)) {
    storedPrompts = game.context.q.slice(0, MAX_PROMPTS).filter((prompt) => {
      return prompt !== null && typeof prompt === "object" && typeof prompt.t === "string";
    });
  }
  if (storedPrompts.length === 0) {
    return { prompts: [] };
  }
  const counts = await readCounts(
    storedPrompts.map((prompt) => {
      return prompt.t;
    }),
  );
  if (counts === null) {
    return { prompts: [] };
  }

  const prompts = storedPrompts.map((prompt, index) => {
    let templateCounts = counts[prompt.t];
    if (templateCounts === null || templateCounts === undefined) {
      templateCounts = {};
    }
    let players = templateCounts["*"];
    if (!Number.isSafeInteger(players)) {
      players = 0;
    }
    let answerId = "";
    if (index < answers.length) {
      answerId = answers[index];
    }
    return { template: prompt.t, players, count: countOfAnswer(prompt, answerId, templateCounts) };
  });
  return { prompts };
});
