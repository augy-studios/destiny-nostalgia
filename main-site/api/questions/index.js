// GET /api/questions: approved questions for games and the offline cache.
// Public data, so no login; only approved questions are ever returned, and
// only the fields a game needs (no author, review details or timestamps).
// Filters: ?category= ?game=d1|d2 ?limit= (1 to 200, default 50) ?offset=
// Stable order, so paging does not skip or repeat rows.

import { endpoint, HttpError, numberInRange } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";
import { CATEGORIES, GAMES, presentQuestion } from "../_lib/question-schema.js";

const PUBLIC_FIELDS =
  "id,category,games,prompt,image_path,image_credit,choices,answer,explanation,infobase_ref,requires";

// The public shape of a question: the image address is sent, the storage
// path it came from is not.
function presentPublicQuestion(row) {
  const { image_path, ...publicQuestion } = presentQuestion(row);
  return publicQuestion;
}

export default endpoint("GET", async ({ response, query }) => {
  let filter = "status=eq.approved";
  if (query.category) {
    if (!CATEGORIES.includes(String(query.category))) {
      throw new HttpError(400, "bad_category");
    }
    filter += `&category=eq.${query.category}`;
  }
  if (query.game) {
    if (!GAMES.includes(String(query.game))) {
      throw new HttpError(400, "bad_game");
    }
    filter += `&games=cs.{${query.game}}`;
  }
  const limit = numberInRange(query.limit, 50, 1, 200);
  const offset = numberInRange(query.offset, 0, 0, Number.MAX_SAFE_INTEGER);

  // One extra row tells us whether there is another page.
  const rows = await rest(
    `destinycorridors_questions?${filter}&select=${PUBLIC_FIELDS}&order=created_at.asc,id.asc&limit=${limit + 1}&offset=${offset}`,
  );
  const hasMore = rows.length > limit;
  let nextOffset = null;
  if (hasMore) {
    nextOffset = offset + limit;
  }
  response.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
  return { questions: rows.slice(0, limit).map(presentPublicQuestion), has_more: hasMore, next_offset: nextOffset };
});
