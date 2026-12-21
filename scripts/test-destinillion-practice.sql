-- Checks migration 011's destinycorridors_destinillion_record_practice on a
-- throwaway Postgres database with 001 to 007 and 011 run (never the live
-- database). Everything runs in a transaction that is rolled back, so it
-- leaves nothing behind. Prints each check and, last, `failures` (0 when
-- every check passed).
--   psql -d <test database> -f scripts/test-destinillion-practice.sql
\set ON_ERROR_STOP 1
begin;

create temporary table expected (label text, got text, want text);

-- Games: an issued, finished Unlimited game; the same unfinished; one without
-- s (pasted seed); one with a bad s; a Daily game; one with a Daily seed as
-- s; three more issued games from other browsers for the daily allowance.
insert into destinycorridors_games (id, game, rules_version, seed, custom_seed, context, client_key, finished_at, verified) values
  ('00000000-0000-4000-8000-000000000001', 'destinillion-unlimited', 1, 'DNU-BCDF-GHJK', true,
   '{"v":1,"m":"u","s":"DNU-CDFG-HJKL","q":[{"t":"wx-sword","a":[]},{"t":"ch-all","a":[]}]}', 'sqltestkey000001abcdef', now(), true),
  ('00000000-0000-4000-8000-000000000002', 'destinillion-unlimited', 1, 'DNU-BCDF-GHJK', true,
   '{"v":1,"m":"u","s":"DNU-CDFG-HJKL","q":[{"t":"wx-sword","a":[]},{"t":"ch-all","a":[]}]}', 'sqltestkey000001abcdef', null, false),
  ('00000000-0000-4000-8000-000000000003', 'destinillion-unlimited', 1, 'DNU-BCDF-GHJK', true,
   '{"v":1,"m":"u","q":[{"t":"wx-sword","a":[]},{"t":"ch-all","a":[]}]}', 'sqltestkey000001abcdef', now(), true),
  ('00000000-0000-4000-8000-000000000004', 'destinillion-unlimited', 1, 'DNU-BCDF-GHJK', true,
   '{"v":1,"m":"u","s":{"x":1},"q":[{"t":"wx-sword","a":[]},{"t":"ch-all","a":[]}]}', 'sqltestkey000001abcdef', now(), true),
  ('00000000-0000-4000-8000-000000000005', 'destinillion', 1, 'DN-BCDF-GHJK', false,
   '{"v":1,"m":"d","d":"2026-12-20","s":"DNU-CDFG-HJKL","q":[{"t":"wx-sword","a":[]},{"t":"ch-all","a":[]}]}', 'sqltestkey000001abcdef', now(), true),
  ('00000000-0000-4000-8000-000000000006', 'destinillion-unlimited', 1, 'DNU-BCDF-GHJK', true,
   '{"v":1,"m":"u","s":"DN-CDFG-HJKL","q":[{"t":"wx-sword","a":[]},{"t":"ch-all","a":[]}]}', 'sqltestkey000001abcdef', now(), true),
  ('00000000-0000-4000-8000-000000000007', 'destinillion-unlimited', 1, 'DNU-BCDF-GHJK', true,
   '{"v":1,"m":"u","s":"DNU-DFGH-JKLM","q":[{"t":"wx-sword","a":[]},{"t":"ch-all","a":[]}]}', 'sqltestkey000002abcdef', now(), true),
  ('00000000-0000-4000-8000-000000000008', 'destinillion-unlimited', 1, 'DNU-BCDF-GHJK', true,
   '{"v":1,"m":"u","s":"DNU-FGHJ-KLMN","q":[{"t":"wx-sword","a":[]},{"t":"ch-all","a":[]}]}', 'sqltestkey000003abcdef', now(), true),
  ('00000000-0000-4000-8000-000000000009', 'destinillion-unlimited', 1, 'DNU-BCDF-GHJK', true,
   '{"v":1,"m":"u","s":"DNU-GHJK-LMNP","q":[{"t":"wx-sword","a":[]},{"t":"ch-all","a":[]}]}', 'sqltestkey000004abcdef', now(), true),
  ('00000000-0000-4000-8000-00000000000a', 'destinillion-unlimited', 1, 'DNU-BCDF-GHJK', true,
   '{"v":1,"m":"u","s":"DNU-HJKL-MNPQ","q":[{"t":"wx-sword","a":[]},{"t":"ch-all","a":[]}]}', 'sqltestkey000005abcdef', now(), true);

delete from destinycorridors_destinillion_counts where prompt in ('wx-sword', 'ch-all');

insert into expected values
  ('ok', destinycorridors_destinillion_record_practice('00000000-0000-4000-8000-000000000001', array['wx-sword','ch-all'], array['abc12', '']), 'ok'),
  ('once', destinycorridors_destinillion_record_practice('00000000-0000-4000-8000-000000000001', array['wx-sword','ch-all'], array['abc12', '']), 'already_counted'),
  ('unfinished', destinycorridors_destinillion_record_practice('00000000-0000-4000-8000-000000000002', array['wx-sword','ch-all'], array['abc12', '']), 'unfinished'),
  ('pasted', destinycorridors_destinillion_record_practice('00000000-0000-4000-8000-000000000003', array['wx-sword','ch-all'], array['abc12', '']), 'not_issued'),
  ('bad s', destinycorridors_destinillion_record_practice('00000000-0000-4000-8000-000000000004', array['wx-sword','ch-all'], array['abc12', '']), 'not_issued'),
  ('daily', destinycorridors_destinillion_record_practice('00000000-0000-4000-8000-000000000005', array['wx-sword','ch-all'], array['abc12', '']), 'not_practice'),
  ('daily code s', destinycorridors_destinillion_record_practice('00000000-0000-4000-8000-000000000006', array['wx-sword','ch-all'], array['abc12', '']), 'not_issued'),
  ('missing', destinycorridors_destinillion_record_practice('00000000-0000-4000-8000-0000000000ff', array['wx-sword','ch-all'], array['abc12', '']), 'not_found'),
  ('wrong prompts', destinycorridors_destinillion_record_practice('00000000-0000-4000-8000-000000000001', array['ch-all','wx-sword'], array['', '']), 'bad_input'),
  ('lengths', destinycorridors_destinillion_record_practice('00000000-0000-4000-8000-000000000001', array['wx-sword'], array['', '']), 'bad_input'),
  ('bad id', destinycorridors_destinillion_record_practice('00000000-0000-4000-8000-000000000001', array['wx-sword','ch-all'], array['ABC', '']), 'bad_input'),
  ('nulls', destinycorridors_destinillion_record_practice(null, array['wx-sword'], array['']), 'bad_input'),
  ('null answers', destinycorridors_destinillion_record_practice('00000000-0000-4000-8000-000000000007', array['wx-sword','ch-all'], null), 'bad_input');

-- The tally (before the later games below add more): one shown each,
-- the answer and one valid for wx-sword only.
insert into expected values
  ('wx-sword ?', (select n::text from destinycorridors_destinillion_counts where prompt = 'wx-sword' and answer = '?'), '1'),
  ('wx-sword *', (select n::text from destinycorridors_destinillion_counts where prompt = 'wx-sword' and answer = '*'), '1'),
  ('wx-sword abc12', (select n::text from destinycorridors_destinillion_counts where prompt = 'wx-sword' and answer = 'abc12'), '1'),
  ('ch-all ?', (select n::text from destinycorridors_destinillion_counts where prompt = 'ch-all' and answer = '?'), '1'),
  ('ch-all *', coalesce((select n::text from destinycorridors_destinillion_counts where prompt = 'ch-all' and answer = '*'), 'none'), 'none'),
  ('counted rows', (select count(*)::text from destinycorridors_destinillion_counted where game_id = '00000000-0000-4000-8000-000000000001'), '1'),
  -- The read function sees practice counts like Daily ones.
  ('read', (destinycorridors_destinillion_read(array['wx-sword']) -> 'wx-sword' ->> 'abc12'), '1'),
  -- Daily's record function still refuses an Unlimited game.
  ('daily record', destinycorridors_destinillion_record('00000000-0000-4000-8000-000000000003', array['wx-sword','ch-all'], array['', ''], 'abcdef0123'), 'custom_seed'),
  -- Only the service role may call it.
  ('anon', has_function_privilege('anon', 'destinycorridors_destinillion_record_practice(uuid, text[], text[])', 'execute')::text, 'false'),
  ('authenticated', has_function_privilege('authenticated', 'destinycorridors_destinillion_record_practice(uuid, text[], text[])', 'execute')::text, 'false'),
  ('service_role', has_function_privilege('service_role', 'destinycorridors_destinillion_record_practice(uuid, text[], text[])', 'execute')::text, 'true'),
  ('security definer', (select prosecdef::text from pg_proc where proname = 'destinycorridors_destinillion_record_practice'), 'true'),
  -- Only the three-argument function: both older drafts are gone.
  ('one version', (select count(*)::text from pg_proc where proname = 'destinycorridors_destinillion_record_practice'), '1'),
  ('no address version', coalesce(to_regprocedure('destinycorridors_destinillion_record_practice(uuid, text[], text[], text)')::text, 'none'), 'none'),
  ('three args', (select pronargs::text from pg_proc where proname = 'destinycorridors_destinillion_record_practice'), '3');

-- No daily cap: a 2nd to 5th game are all counted, and the same game is
-- still counted only once.
insert into expected values
  ('second', destinycorridors_destinillion_record_practice('00000000-0000-4000-8000-000000000007', array['wx-sword','ch-all'], array['', '']), 'ok'),
  ('third', destinycorridors_destinillion_record_practice('00000000-0000-4000-8000-000000000008', array['wx-sword','ch-all'], array['', '']), 'ok'),
  ('fourth', destinycorridors_destinillion_record_practice('00000000-0000-4000-8000-000000000009', array['wx-sword','ch-all'], array['', '']), 'ok'),
  ('fifth', destinycorridors_destinillion_record_practice('00000000-0000-4000-8000-00000000000a', array['wx-sword','ch-all'], array['', '']), 'ok'),
  ('fifth once', destinycorridors_destinillion_record_practice('00000000-0000-4000-8000-00000000000a', array['wx-sword','ch-all'], array['', '']), 'already_counted');
insert into expected values
  ('five counted', (select count(*)::text from destinycorridors_destinillion_counted where game_id in ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000007','00000000-0000-4000-8000-000000000008','00000000-0000-4000-8000-000000000009','00000000-0000-4000-8000-00000000000a')), '5');

select label, got, want, case when got is not distinct from want then 'ok' else 'FAIL' end as result from expected;
select count(*) filter (where got is distinct from want) as failures, count(*) as checks from expected;

rollback;
