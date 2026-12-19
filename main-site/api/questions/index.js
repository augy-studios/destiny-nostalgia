// GET /api/questions: approved questions for games and the offline cache.
// Filters: ?category= ?game=d1|d2 ?limit= (1 to 200, default 50) ?offset=
// Stable order, so paging does not skip or repeat rows.

import { endpoint, HttpError } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";
import { CATEGORIES, GAMES, presentQuestion } from "../_lib/question-schema.js";

const PUBLIC_FIELDS =
  "id,category,games,prompt,image_path,image_credit,choices,answer,explanation,infobase_ref,requires,created_at,updated_at";

export default endpoint("GET", async ({ res, query }) => {
  let filter = "status=eq.approved";
  if (query.category) {
    if (!CATEGORIES.includes(String(query.category))) throw new HttpError(400, "bad_category");
    filter += `&category=eq.${query.category}`;
  }
  if (query.game) {
    if (!GAMES.includes(String(query.game))) throw new HttpError(400, "bad_game");
    filter += `&games=cs.{${query.game}}`;
  }
  const limit = Math.min(200, Math.max(1, Math.floor(Number(query.limit)) || 50));
  const offset = Math.max(0, Math.floor(Number(query.offset)) || 0);

  // One extra row tells us whether there is another page.
  const rows = await rest(
    `destinycorridors_questions?${filter}&select=${PUBLIC_FIELDS}&order=created_at.asc,id.asc&limit=${limit + 1}&offset=${offset}`,
  );
  const more = rows.length > limit;
  res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
  return { questions: rows.slice(0, limit).map(presentQuestion), has_more: more, next_offset: more ? offset + limit : null };
});
