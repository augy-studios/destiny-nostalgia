# Destiny Corridors Trivia

Trivia and an info base for Destiny 1 and Destiny 2: lore, places,
characters and history. An UwU Apps site at
[corridors.uwuapps.org](https://corridors.uwuapps.org).

A non-commercial fan project. Not affiliated with or endorsed by Bungie.
Destiny and all related names and images are trademarks or property of
Bungie, Inc. The site carries no ads and sells nothing.

## What is in here

| Path | What it is |
|---|---|
| `main-site/` | The site: a vanilla JS PWA and its Vercel API. See `main-site/README.md`. |
| `migrations/` | SQL to run in the Supabase SQL editor, in order. See `migrations/README.md`. |
| `scripts/` | `sync-bungie.mjs` (fills the info base from Bungie's API) and `test-engine.mjs` (checks the game engine). See `scripts/README.md`. |
| `design/` | The app icon's source (`dct-icon.svg`) and the script that renders it to `main-site/`. |
| `docs/` | The shared UwU Apps specs this site follows: theme, time based mode, update bar, edge tray, peer to peer. |

## Status

The site, the info base, accounts with admin approval, the question bank,
leaderboards, replays, seeds, undo, anti-cheat and local multiplayer are
built as an engine. **No game is plugged in yet.** Each game is a module
registered in `main-site/js/games/index.js`; everything else picks it up
from there.

## Setting up

1. Create the tables: run `migrations/001_destinycorridors_schema.sql`, then
   `002_destinycorridors_infobase_seed.sql`, then
   `003_destinycorridors_gear.sql`, in the Supabase SQL editor.
2. In Vercel, import this repo with **Root Directory** `main-site`, and set the
   environment variables in `main-site/.env.example`.
3. Point `corridors.uwuapps.org` at the Vercel project.
4. Register an account on the site, then make it an admin (the SQL is in
   `migrations/README.md`).
5. Get a Bungie API key and run `scripts/sync-bungie.mjs` to pull in Bungie's
   manifest. It also fills the info base's weapons and armour (steps in
   `scripts/README.md`).

## Icon

`design/dct-icon.svg` is the source: a Ghost after the sticker artist's
drawing, with an UwU face. To re-render the PNGs and `favicon.ico` after
editing it, run `sh design/render-icon.sh` (needs Microsoft Edge and Python
with Pillow).
