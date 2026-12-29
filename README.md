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
| `scripts/` | `sync-bungie.mjs` (fills the info base from Bungie's API), `test-engine.mjs` (checks the game engine), `test-pond-headcount.mjs` (checks how many people are counted at each pond), `test-live-pond.mjs` (checks who sees whom at a pond, with a pretend Realtime service), `test-chat.mjs` (what a chat message may hold, and the rude words that become stars), `test-party-fishing.mjs` (a party fishing together, its bots, and the names shown), `test-explore.mjs` and `test-explore-live.mjs` (Explore's maps, flight and wiring, and who sees whom there), `test-destinillion.mjs` (checks Destinillion's rules and data against fixtures in `scripts/fixtures/destinillion/`), `test-destinillion-api.mjs` (checks the Daily's fairness rules through its endpoints), `test-destinillion-security.mjs`, `test-destinillion-practice.mjs` and `test-destinillion-fame.mjs` (Destinillion's stats limits, counted practice runs and wiki fame), `test-fishing.mjs` (Fishing's rules, journal and wiring), `sync-fame.mjs` and `test-fame.mjs` (the wiki fame score), `test-oracles.mjs`, `test-verity.mjs`, `test-warpriest.mjs` and `test-coop.mjs` (Oracles', Verity's and Warpriest's rules, and the co-op host), `test-soundtrack.mjs`, `test-soundtrack-data.mjs`, `test-soundtrack-api.mjs` and `test-soundtrack-upload.mjs` (Soundtrack's rules, catalogue, clips and upload page), and `test-weekly.mjs` (checks the weekly reset parser). See `scripts/README.md`. |
| `design/` | The app icon's source (`dct-icon.svg`) and the script that renders it to `main-site/`. |
| `docs/` | The shared UwU Apps specs this site follows: theme, time based mode, update bar, edge tray, peer to peer, and `liquid-glass-spec.md`, how the liquid glass works. |

## Status

The site, the info base, accounts with admin approval, the question bank,
leaderboards, replays, seeds, undo, anti-cheat and local multiplayer are
built as an engine. Each game is a module registered in
`main-site/js/games/index.js`; everything else picks it up from there.

The first game is **Flavour Text [Weapons]** (`/games/flavour-text`): one line of a
weapon's flavour text, and the player names the weapon by up to five of its
characteristics (name, look, element, foundry, rarity). Wrong picks never cost points;
only right ones earn. It also plays in the party lobby, with live standings.
**Flavour Text [Armour]** (`/games/flavour-text-armour`) does the same for
armour: name, look, class, slot and rarity, with decoys that never give the
class or slot away.

The second is **Close Up** (`/games/close-up`): a weapon's screenshot zoomed
far in. The player types its name, with suggestions; every wrong guess zooms
out a step, six steps in all, and a Give up button moves on. The sooner it is
named, the more it scores. Players choose All, Legendary or Exotic weapons,
each with its own leaderboard. See `main-site/README.md`.

The third is **Timeline** (`/games/timeline`): place a release or a lore
event on a line. It comes as Both, Destiny 1, Destiny 2, Lore and Mixed.

The fourth is **Destinillion** (`/games/destinillion`): seven prompts such as
"Name an Exotic hand cannon" or "Name a Hive character or boss", 25 seconds
each, and the rarer the right answer, the further it flies your ship across
the solar system, in engram tiers from Common to Exotic. The prompts cover
all of Destiny 1 and 2: weapons, armour, characters, bosses, vendors,
places, releases, activities, subclasses and every enemy race. **Daily**
is one set for everyone, new at 17:00 UTC, with one ranked run a day and Today, Yesterday, Best and Total
boards. **Unlimited** plays random practice sets, never ranked, with 25,
60 seconds a prompt or no limit, also offline and in the party lobby.
Online practice runs answered within 25 seconds a prompt help the "players
gave this answer" percentages; party, offline and pasted-seed runs don't.

The fifth is **Oracles** (`/games/oracles`): the Vault of Glass oracle
encounter, played from memory. Choose Ranked or Practice. It also plays in
the party lobby.

The sixth is **Verity** (`/games/verity`): the Salvation's Edge statue
puzzle. Choose Dissect, Inside, Ghosts or Full encounter. It plays in the
party lobby, and also as co-op, where a team plays one run on the host's
device. See `main-site/README.md`.

**Crypt Security** (`/games/crypt-security`): Deep Stone Crypt's first encounter. Spot the
glowing keypads, shoot them from below and shut the fuses, alone or as a co-op team. See
`main-site/README.md`.

**Warpriest** (`/games/warpriest`) is the King's Fall encounter: read the glowing
monoliths, keep the Brand going and hide from the Oculus. It's played
alone with two bots, or by up to three people in the party lobby. See `main-site/README.md`.

The seventh is **Soundtrack** (`/games/soundtrack`): 5 seconds of an official
Destiny soundtrack play, as often as the player likes, and the player says
which game and release it is from, which year it came out and who composed it.
As in Flavour Text, wrong answers never cost points and more right ones earn
more. It needs a connection, and at least 10 songs uploaded by an admin
(migration `016`, then Account, Admin, Soundtrack). The same page adds songs and
composers that aren't on the list yet (migration `017`). It also plays in the
party lobby. See `main-site/README.md`.

**Macrocosm** (`/games/macrocosm`) is the third encounter of the raid Root of Nightmares as
a game: Lieutenants show for a moment which planets are Light and which are Dark, the
player puts the mixed-up ones right, then lines up the three in the middle. It plays alone,
and as co-op for up to 4 with bots in empty seats. See `main-site/README.md`.

**The Vault** (`/games/the-vault`) is the fourth encounter of the raid Last Wish as a game: read the symbols on
three plates, work out which Taken Essence each one needs, and run it there while Mights of Riven close in. It
plays alone, and as co-op for up to 3 with bots in empty seats. See `main-site/README.md`.

**Solve the Riddle** (`/games/solve-the-riddle`) is the first encounter of the dungeon Sundered
Doctrine as a game: the great wheel shows a truth with symbols missing, and the player finds the side
room with the right one, sets lenses and sends the light there from the centre. A light that has found
its wheel stays on, and its lenses stay locked, until the truth is whole. Six beams. It plays alone,
and as co-op for up to 3 with bots in empty seats. See `main-site/README.md`.

**Hexahedron** (`/games/hexahedron`) is the tumbling cube room of the Prophecy dungeon as a
game: the player gathers Light or Dark Motes for the wall the orb is on, cleanses it and
steps on the middle plate, and the whole room turns. Six sides, then two Centurion Echoes.
It plays alone, and as co-op for up to 3 with bots in empty seats. See `main-site/README.md`.

**Shuro Chi** (`/games/shuro-chi`) is the second encounter of the raid Last Wish as
a game: break her shield with a triangle of crystal beams, stop her attack, and
fill in the wall pictures by standing on the right plates. It plays alone, and as co-op for up
to 4 with bots in empty seats. See `main-site/README.md`.

**Iatros [Epic]** (`/games/iatros`) is the fight with Iatros, Inward-Turned, from the Epic version of
the raid The Desert Perpetual as a rhythm game: the player fills the hourglass with Chronons, shoots cubes and jumps to a
count of four, holds three white cubes and then hurts Iatros. Three rounds. It plays alone, and as
co-op for up to 4 with bots in empty seats. See `main-site/README.md`.

**Reestablish Power** (`/games/reestablish-power`) is the first encounter of the dungeon Spire of the
Watcher as a game: the player follows four cables through a dusty town on Mars, beats a Minotaur for
Arctrician and shoots every node along a cable in order, till the hatch opens. It plays alone, and as
co-op for up to 4 with bots in empty seats. See `main-site/README.md`.

**Fishing** (`/games/fishing`) is a relaxed extra that sits next to the games but
is not one of them: no score, no leaderboard, no ranking, and nothing kept on
the server unless you share a trip. Pick a pond (the game's own
three, or seventeen more places from Destiny such as the Dreaming City), hold to cast,
tap when the bobber dips (tap fast for a Perfect Catch) and fill your fish journal with
133 fish: the 32 from Destiny 2, and 101 of our own that cross a real fish with a
Destiny 2 weapon. Everything runs in the browser and the journal is kept on your device.
See `main-site/README.md`.

**Explore** (`/games/explore`) is the other relaxed extra: you turn into a tiny glowing
orb and float round places from Destiny 2, over the water, through the walls and as far
out as you like. The ponds from Fishing and some of the raid and dungeon rooms are in it.
Go on your own, meet whoever is there, or bring a party, and chat, listen to the
place's music and take screenshots. No score, and nothing is kept but your options, on
your device. See `main-site/README.md`.

## Setting up

1. Create the tables: run every file in `migrations/` in order (`001` to
   `012`) in the Supabase SQL editor. `migrations/README.md` says what each
   one does. `007` (Destinillion's daily sets and answer counts), `008`
   (more characters, bosses, vendors and activities, and data fixes),
   `009` and `010` (more data fixes), `011` (online Unlimited runs count
   toward the answer percentages) and `012` (wiki fame for the starting
   rarity guess, filled by `scripts/sync-fame.mjs`) are optional:
   Destinillion plays without them, with rarity from the data guess only
   and fewer prompts. Once run, new rows reach the game within about
   ten minutes, and `007` once each server instance restarts (a redeploy
   makes that immediate). Destinillion needs no new environment variable.
2. In Vercel, import this repo with **Root Directory** `main-site`, and set the
   environment variables in `main-site/.env.example`.
3. Point `corridors.uwuapps.org` at the Vercel project.
4. Register an account on the site, then make it an admin (the SQL is in
   `migrations/README.md`).
5. Get a Bungie API key and run `scripts/sync-bungie.mjs` to pull in Bungie's
   manifest. It also fills the info base's weapons and armour (steps in
   `scripts/README.md`).

## Icon

The app icons (`DCT-192-v2.png`, `DCT-512-v2.png`, `DCT-main-v2.png` and
`favicon.ico`) are the home page's Ghost, `main-site/images/ghost.png`, on the
pale green background. To build them again after changing the Ghost, run
`sh design/render-icon.sh` (needs Python with Pillow). When an icon changes,
give the files a new `-vN` ending and update every reference, so browsers and
installed apps fetch the new one. `design/dct-icon.svg` is the older drawing,
kept for reference.
