-- Destiny Corridors Trivia: which uploaded songs the Soundtrack game may ask.
--
-- Run in the Supabase SQL editor, after 016. Safe to run again.
--
-- An admin can untick a song on the upload page. It stays uploaded, and still
-- plays as background music in Destinillion and Fishing, but new Soundtrack
-- games don't ask about it. Every song starts ticked.

begin;

alter table destinycorridors_soundtrack_files
  add column if not exists is_in_game boolean not null default true;

commit;
