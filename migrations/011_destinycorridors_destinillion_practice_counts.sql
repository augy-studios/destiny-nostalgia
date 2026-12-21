-- Destiny Corridors Trivia: Destinillion's online Unlimited (practice) runs
-- count toward the answer percentages.
--
-- Run after 007, in the Supabase SQL editor. Safe to run again: it only
-- replaces one function (and drops an earlier draft of it that took an address)
-- and sets who may call it.
--
--   destinycorridors_destinillion_record_practice(...)
--       counts one finished online Unlimited run's answers into
--       destinycorridors_destinillion_counts (007), the same counts a Daily
--       run adds to, with the same weight, and notes the game in
--       destinycorridors_destinillion_counted (007) so it counts only once.
--
-- Which runs count: an Unlimited game ('destinillion-unlimited') whose set
-- the server picked for that run when it started (its stored context holds
-- the seed the set was built from under the key 's'; a pasted seed, a party
-- game or an offline game never has it, and party and offline games have no
-- row at all), finished and verified by the API. The API calls this only
-- after it has also checked that every prompt was handed out and locked
-- through the turn endpoint and every answer came within the Daily set's 20
-- seconds; a database function cannot replay a log, so that part is the
-- API's (main-site/api/game/finish.js).
--
-- Each finished game counts at most once (one entry in
-- destinycorridors_destinillion_counted per game). There is no daily cap on
-- how many runs count from one address: that was the user's choice ("same
-- weight, no cap"). The honest consequence is that a determined scripted
-- player could shift the counts by playing many real, server-timed runs;
-- every prompt of every run has to go through the turn endpoint, whose own
-- rate limit slows that down.
--
-- The Daily set is not changed by this: each day's set keeps the counts as
-- they stood when the day was first played (destinycorridors_destinillion_days),
-- so practice answers only reach the sets of later days.
--
-- Without this file the game still plays: online Unlimited runs are simply
-- not counted.

begin;

-- 007's tables must be there first.
do $$
begin
  if to_regclass('public.destinycorridors_destinillion_counts') is null
     or to_regclass('public.destinycorridors_destinillion_counted') is null then
    raise exception 'Run 007_destinycorridors_destinillion.sql before this file.';
  end if;
end;
$$;

-- An earlier draft of this file took a fourth argument (the hashed address,
-- for a daily allowance); it must not stay callable.
drop function if exists destinycorridors_destinillion_record_practice(uuid, text[], text[], text);

-- Counts one finished online Unlimited game's answers.
--   p_prompts[i]  the template id of rarity prompt i: must be exactly the
--                 game's own stored prompts, in order (the bonus is never
--                 counted)
--   p_answers[i]  the answer id given to it, or '' for no valid answer
-- Returns a status: 'ok', or why it was not counted: 'bad_input',
-- 'not_found', 'not_practice' (not an Unlimited game), 'unfinished',
-- 'not_issued' (the set was not picked by the server for this game),
-- 'already_counted' (this game).
create or replace function destinycorridors_destinillion_record_practice(p_game_id uuid, p_prompts text[], p_answers text[])
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_game destinycorridors_games%rowtype;
  v_stored_prompts text[];
begin
  if p_game_id is null or p_prompts is null or p_answers is null
     or cardinality(p_prompts) = 0 or cardinality(p_prompts) > 10
     or cardinality(p_prompts) <> cardinality(p_answers)
     or exists (select 1 from unnest(p_prompts) as p where p is null or p !~ '^[a-z0-9-]{1,40}$')
     or exists (select 1 from unnest(p_answers) as a where a is null or a !~ '^[a-z0-9]{0,16}$')
     or (select count(distinct p) from unnest(p_prompts) as p) <> cardinality(p_prompts) then
    return 'bad_input';
  end if;

  -- The game's row lock: a second call for the same game waits here, then
  -- finds it counted.
  select * into v_game from destinycorridors_games where id = p_game_id for update;
  if not found then
    return 'not_found';
  end if;
  if v_game.game <> 'destinillion-unlimited' then
    return 'not_practice';
  end if;
  if v_game.finished_at is null or not v_game.verified then
    return 'unfinished';
  end if;
  -- Only a set the server picked for this game: its context holds the seed
  -- the set was built from (a Destinillion Unlimited seed, "DNU-XXXX-XXXX").
  if jsonb_typeof(v_game.context -> 's') is distinct from 'string'
     or (v_game.context ->> 's') !~ '^DNU-[A-Z0-9]{4}-[A-Z0-9]{4}$' then
    return 'not_issued';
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

  if exists (select 1 from destinycorridors_destinillion_counted where game_id = p_game_id) then
    return 'already_counted';
  end if;

  -- The same tally as a Daily run's (007's destinycorridors_destinillion_record):
  -- '?' for every prompt shown, the answer and '*' for every valid answer.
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

-- Only the site's API (the service role) may call it.
revoke all on function destinycorridors_destinillion_record_practice(uuid, text[], text[]) from public, anon, authenticated;
grant execute on function destinycorridors_destinillion_record_practice(uuid, text[], text[]) to service_role;

commit;
