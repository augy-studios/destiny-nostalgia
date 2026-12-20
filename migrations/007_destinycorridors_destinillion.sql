-- Destiny Corridors Trivia: Destinillion (daily sets, answer counts and the
-- daily board's one-entry-per-name rule).
--
-- Run after 006, in the Supabase SQL editor. Safe to run again.
--
--   destinycorridors_destinillion_days      each day's prompt set, frozen the
--                                           first time the day is played: the
--                                           seed, the full context (prompts,
--                                           answers and the rarity shares as
--                                           they stood then) and its template
--                                           ids, so everyone that day is
--                                           scored on the same numbers
--   destinycorridors_destinillion_counts    how many counted daily players gave
--                                           each answer to each prompt.
--                                           Totals only: no client keys, names,
--                                           addresses or typed text
--   destinycorridors_destinillion_counted   which finished games were counted,
--                                           so a game counts once
--
--   destinycorridors_destinillion_day_start(time)        when the day holding
--                                           `time` began (17:00 UTC)
--   destinycorridors_destinillion_day(...)     claim the day's set, or read the
--                                           one another start claimed first
--   destinycorridors_destinillion_read(...)    the counts for some prompts
--   destinycorridors_destinillion_record(...)  count one finished daily game
--   destinycorridors_destinillion_submit(...)  destinycorridors_submit, plus
--                                           one board entry per name per day
--
-- Limits on counting (so a few people cannot set every answer's rarity):
-- a game is counted once; one counted game per browser (client key) per day;
-- and at most two counted games per address per day (a hashed address, kept
-- in the existing rate limit table for one day, like every other limit).
--
-- Without this file the game still plays: the daily set is rebuilt from an
-- HMAC of the date with a key only the server has, rarity is the data guess
-- alone, nothing is counted, and the API checks the one-entry-per-name rule
-- itself before it calls destinycorridors_submit.

begin;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- One row per daily game per day. `day` is the date the day starts on: the
-- day "2026-12-20" runs from 17:00 UTC on 20 December to 17:00 UTC on the 21st.
create table if not exists destinycorridors_destinillion_days (
  game text not null check (game ~ '^[a-z0-9-]{2,40}$'),
  day date not null,
  seed text not null unique check (char_length(seed) between 4 and 40),
  context jsonb not null check (jsonb_typeof(context) = 'object' and length(context::text) <= 20000),
  templates text[] not null default '{}',   -- the context's template ids, in order, for recency
  created_at timestamptz not null default now(),
  primary key (game, day)
);

-- `prompt` is a template id. `answer` is an answer id, or one of two totals:
-- '*' (players who gave any valid answer) and '?' (players shown the prompt).
create table if not exists destinycorridors_destinillion_counts (
  prompt text not null check (prompt ~ '^[a-z0-9-]{1,40}$'),
  answer text not null check (answer ~ '^([a-z0-9]{1,16}|[*?])$'),
  n int not null default 0 check (n >= 0),
  updated_at timestamptz not null default now(),
  primary key (prompt, answer)
);

-- A counted game. Goes when its game row is pruned; by then the game's day
-- is long over, so the once-a-day check no longer needs it.
create table if not exists destinycorridors_destinillion_counted (
  game_id uuid primary key references destinycorridors_games(id) on delete cascade,
  counted_at timestamptz not null default now()
);

-- For the once-a-day checks (a browser's games on a day) and the daily board
-- (a game's entries on a day).
create index if not exists destinycorridors_games_game_key_started
  on destinycorridors_games (game, client_key, started_at);
create index if not exists destinycorridors_lb_game_started
  on destinycorridors_leaderboard (game, started_at);

alter table destinycorridors_destinillion_days enable row level security;
alter table destinycorridors_destinillion_counts enable row level security;
alter table destinycorridors_destinillion_counted enable row level security;

-- ---------------------------------------------------------------------------
-- Days
-- ---------------------------------------------------------------------------

-- When the day that holds p_time began: the latest 17:00 UTC at or before it.
-- 16:59 UTC on the 21st belongs to the day that began at 17:00 on the 20th.
create or replace function destinycorridors_destinillion_day_start(p_time timestamptz)
returns timestamptz
language sql
stable
set search_path = public
as $$
  select ((((p_time at time zone 'UTC') - interval '17 hours')::date) + time '17:00') at time zone 'UTC';
$$;

-- Claims the day's set with the given seed and context, unless another start
-- claimed it first, and returns the set that stands (so two first starts at
-- once both get the same set). Only today's day, or yesterday's for a start
-- that began just before the reset, can be claimed; anything else returns no
-- row. The template ids are copied out of the context for the recency reads.
create or replace function destinycorridors_destinillion_day(p_game text, p_day date, p_seed text, p_context jsonb)
returns table (seed text, context jsonb)
language plpgsql
volatile
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_today date := (destinycorridors_destinillion_day_start(now()) at time zone 'UTC')::date;
begin
  if p_game is null or p_day is null or p_seed is null or p_context is null
     or p_day > v_today or p_day < v_today - 1 then
    return;
  end if;

  insert into destinycorridors_destinillion_days (game, day, seed, context, templates)
  values (
    p_game, p_day, p_seed, p_context,
    coalesce(array(
      select prompt ->> 't'
      from jsonb_array_elements(coalesce(p_context -> 'q', '[]'::jsonb)) as prompt
      where prompt ->> 't' is not null
    ), '{}'::text[])
  )
  on conflict do nothing;

  return query
    select d.seed, d.context
    from destinycorridors_destinillion_days d
    where d.game = p_game and d.day = p_day;
end;
$$;

-- ---------------------------------------------------------------------------
-- Counts
-- ---------------------------------------------------------------------------

-- {prompt: {answer: n, "*": valid answers, "?": players}} for up to 12
-- prompts. Prompts nobody has answered yet are left out.
create or replace function destinycorridors_destinillion_read(p_prompts text[])
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_object_agg(per_prompt.prompt, per_prompt.answers), '{}'::jsonb)
  from (
    select c.prompt, jsonb_object_agg(c.answer, c.n) as answers
    from destinycorridors_destinillion_counts c
    where c.prompt = any ((coalesce(p_prompts, '{}'::text[]))[1:12])
    group by c.prompt
  ) per_prompt;
$$;

-- Counts one finished, verified, ranked daily game's answers.
--   p_prompts[i]  the template id of rarity prompt i: must be exactly the
--                 game's own stored prompts, in order (the bonus is never
--                 counted)
--   p_answers[i]  the answer id given to it, or '' for no valid answer
--   p_address     the caller's hashed address (a hex prefix, never the
--                 address itself)
-- Returns a status: 'ok', or why it was not counted: 'bad_input',
-- 'not_found', 'unfinished', 'custom_seed', 'already_counted' (this game),
-- 'counted_today' (this browser already has a counted game today) or
-- 'limited' (this address already has two counted games today).
create or replace function destinycorridors_destinillion_record(p_game_id uuid, p_prompts text[], p_answers text[], p_address text)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_game destinycorridors_games%rowtype;
  v_start timestamptz;
  v_stored_prompts text[];
begin
  if p_game_id is null or p_prompts is null or p_answers is null or p_address is null
     or cardinality(p_prompts) = 0 or cardinality(p_prompts) > 10
     or cardinality(p_prompts) <> cardinality(p_answers)
     or p_address !~ '^[0-9a-f]{8,64}$'
     or exists (select 1 from unnest(p_prompts) as p where p is null or p !~ '^[a-z0-9-]{1,40}$')
     or exists (select 1 from unnest(p_answers) as a where a is null or a !~ '^[a-z0-9]{0,16}$')
     or (select count(distinct p) from unnest(p_prompts) as p) <> cardinality(p_prompts) then
    return 'bad_input';
  end if;

  select * into v_game from destinycorridors_games where id = p_game_id for update;
  if not found then
    return 'not_found';
  end if;
  if v_game.finished_at is null or not v_game.verified then
    return 'unfinished';
  end if;
  if v_game.custom_seed then
    return 'custom_seed';
  end if;

  -- The prompts must be the ones the game was played with.
  v_stored_prompts := coalesce(array(
    select prompt ->> 't'
    from jsonb_array_elements(coalesce(v_game.context -> 'q', '[]'::jsonb)) with ordinality as stored(prompt, position)
    order by position
  ), '{}'::text[]);
  if v_stored_prompts <> p_prompts then
    return 'bad_input';
  end if;

  -- One browser's games are counted one at a time.
  perform pg_advisory_xact_lock(hashtext('destinycorridors_destinillion:' || v_game.client_key));
  if exists (select 1 from destinycorridors_destinillion_counted where game_id = p_game_id) then
    return 'already_counted';
  end if;
  v_start := destinycorridors_destinillion_day_start(v_game.started_at);
  if exists (
    select 1
    from destinycorridors_games g
    join destinycorridors_destinillion_counted c on c.game_id = g.id
    where g.game = v_game.game
      and g.client_key = v_game.client_key
      and g.started_at >= v_start
      and g.started_at < v_start + interval '1 day'
  ) then
    return 'counted_today';
  end if;

  -- At most two counted games per address per day. Checked last, so only a
  -- game that would really be counted uses up the address's allowance.
  if not destinycorridors_hit('dn-count:' || p_address, 86400, 2) then
    return 'limited';
  end if;

  insert into destinycorridors_destinillion_counted (game_id) values (p_game_id);
  insert into destinycorridors_destinillion_counts (prompt, answer, n)
  select tally.prompt, tally.answer, count(*)::int
  from (
    select given.prompt, '?' as answer from unnest(p_prompts, p_answers) as given(prompt, answer)
    union all
    select given.prompt, given.answer from unnest(p_prompts, p_answers) as given(prompt, answer) where given.answer <> ''
    union all
    select given.prompt, '*' from unnest(p_prompts, p_answers) as given(prompt, answer) where given.answer <> ''
  ) tally
  group by tally.prompt, tally.answer
  on conflict (prompt, answer)
  do update set n = destinycorridors_destinillion_counts.n + excluded.n, updated_at = now();
  return 'ok';
end;
$$;

-- ---------------------------------------------------------------------------
-- The daily board
-- ---------------------------------------------------------------------------

-- destinycorridors_submit for a daily game, with one more rule: a name may be
-- on a game's board once per day (the day the game started in). The check
-- runs under the same per-name lock destinycorridors_submit takes, after the
-- game row's own lock, so two submits under one name cannot both pass.
-- Returns 'already_today' in place of destinycorridors_submit's reply when
-- the name already has another entry that day; otherwise exactly what
-- destinycorridors_submit returns (its own refusals included).
create or replace function destinycorridors_destinillion_submit(p_game_id uuid, p_client_key text, p_name text)
returns table (status text, best_score int, rank bigint, total bigint, games int, total_rank bigint)
language plpgsql
volatile
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_game destinycorridors_games%rowtype;
  v_start timestamptz;
begin
  select * into v_game from destinycorridors_games where id = p_game_id for update;
  -- A missing game or another browser's game: destinycorridors_submit gives
  -- the refusal, and nothing about the board is looked at.
  if found and v_game.client_key = p_client_key and p_name is not null then
    perform pg_advisory_xact_lock(hashtext('destinycorridors_submit:' || lower(p_name)));
    v_start := destinycorridors_destinillion_day_start(v_game.started_at);
    if exists (
      select 1 from destinycorridors_leaderboard l
      where l.game = v_game.game
        and lower(l.name) = lower(p_name)
        and l.started_at >= v_start
        and l.started_at < v_start + interval '1 day'
        and l.game_id <> p_game_id
    ) then
      return query select 'already_today'::text, null::int, null::bigint, null::bigint, null::int, null::bigint;
      return;
    end if;
  end if;
  return query select * from destinycorridors_submit(p_game_id, p_client_key, p_name);
end;
$$;

-- ---------------------------------------------------------------------------
-- Only the site's API (the service role) may call these
-- ---------------------------------------------------------------------------

revoke all on function destinycorridors_destinillion_day_start(timestamptz) from public, anon, authenticated;
revoke all on function destinycorridors_destinillion_day(text, date, text, jsonb) from public, anon, authenticated;
revoke all on function destinycorridors_destinillion_read(text[]) from public, anon, authenticated;
revoke all on function destinycorridors_destinillion_record(uuid, text[], text[], text) from public, anon, authenticated;
revoke all on function destinycorridors_destinillion_submit(uuid, text, text) from public, anon, authenticated;
grant execute on function destinycorridors_destinillion_day_start(timestamptz) to service_role;
grant execute on function destinycorridors_destinillion_day(text, date, text, jsonb) to service_role;
grant execute on function destinycorridors_destinillion_read(text[]) to service_role;
grant execute on function destinycorridors_destinillion_record(uuid, text[], text[], text) to service_role;
grant execute on function destinycorridors_destinillion_submit(uuid, text, text) to service_role;

commit;
