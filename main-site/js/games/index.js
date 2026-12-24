// The game registry: a game is one module that exports a definition, listed
// here. Browser and server both import this file, so a
// game module must be pure: no DOM, no fetch, no Math.random, no Date. The
// same code then plays the game in the browser and rebuilds it on the server
// to check a score.
//
// A game definition:
//
//   {
//     id: "location-finder",        // 2-40 chars of a-z, 0-9 and hyphens
//     code: "LF",                   // 1-4 capitals, first a letter: the seed prefix
//     title: "Location Finder",
//     blurb: "Name the place from a screenshot.",  // optional: one line for the gallery
//     art: "/images/games/location-finder.webp",  // optional: the gallery card's
//                                            // picture, 16:9, a shot of the game
//     rulesVersion: 1,              // raise when scoring or setup changes
//     turnTargetMilliseconds: 20000,          // a good time for one turn, for speed scoring
//     minTurnMilliseconds: 400,               // optional: quickest believable turn (default 400)
//     turnName: "picture",          // optional: what one turn is called on the
//                                   // score page and in party standings (default "line")
//
//     variants: ["close-up", "close-up-legendary"],  // optional, on a base game
//                                   // that comes in several choices: the ids of
//                                   // every choice, the base game's own first.
//                                   // The start panel shows them as radio buttons
//     variantLegend: "Weapons",     // optional, on a base game: the heading over
//                                   // those radio buttons (default "Choice")
//     pageTitle: "Verity",          // optional, on a base game whose title names its
//                                   // own choice ("Verity: Dissect"): what the game's
//                                   // page and gallery card are called (pageTitleOf)
//     variantOf: "close-up",        // optional, on a choice that is not the base
//                                   // game: the base game's id. Such a game is
//                                   // its own game (own code, seeds and leaderboard)
//                                   // but is left out of the gallery and the home page
//     variantLabel: "Legendary",    // optional: the choice's short name for the radio
//                                   // button (the base game's is "All")
//
//     setup(seed, context, rng) -> state     pure and deterministic. seed is
//                                            { text, code, number }; context is
//                                            what the server handed over at start;
//                                            rng() gives uint32s (see engine/seed.js
//                                            for randomInteger and shuffle).
//     turnCount(state) -> count
//     currentTurn(state) -> index            0-based; may equal the count once over
//     validAction(state, action) -> bool     action must be plain JSON
//     apply(state, action) -> newState       pure, never mutates
//     turnOutcome(state, turnIndex) -> { base }      base is 0..1000, for a finished turn
//     isOver(state) -> bool
//
//     canUndo?(state) -> bool                default true: undo is unlimited
//     isTurnOpen?(state) -> bool             default always: the current turn's
//                                            clock runs only while true, so a game
//                                            can show an answer between turns for free
//     describeAction?(action, state) -> text caption for a replay step
//     render?(el, state, info)               draws a replay frame; info is
//                                            { replay: true, index, steps, entry }
//     serverContext?(seed) -> object|Promise server only: question ids and the like,
//                                            sent to the browser and stored with the game.
//                                            Always called with the seed alone
//     localContext?(seed) -> object|Promise  browser only: the same, from the offline
//                                            cache, when the server cannot be reached
//     mapPictures?(context, convert) -> context   every picture reference in a
//                                            context passed through convert; the
//                                            server swaps paths for tokens with
//                                            it (api/_lib/picture-token.js)
//     mapClips?(context, convert) -> context      the same for music clips
//
//   Optional fields for daily, timed and unranked games (all additive: a game
//   without them behaves exactly as before):
//
//     daily: true                  one shared set a day (days start at 17:00 UTC,
//                                  api/_lib/daily.js). Started with no seed, the
//                                  server plays the day's set (dailyRun in
//                                  api/_lib/destinillion.js) and never a random
//                                  one; one ranked go per browser a day (a second
//                                  start is refused with 409 played_today). The
//                                  browser never falls back to a local game
//     unranked: true               never ranked: stored as a custom seed even with
//                                  no pasted seed, and has no leaderboard tab
//     serverTurns: true            the turns are handed out and timed by a turn
//                                  endpoint (api/destinillion/turn.js); a ranked
//                                  finish must carry on from its checkpoint
//                                  (api/_lib/turn-checkpoint.js) and cover every turn
//     maxTurnMilliseconds: 25000   each move must come at most this long (plus
//                                  2.5 s) after its turn opened, by the log's
//                                  clock, or the judge refuses 409 too_slow
//     lateActionAllowed?(action) -> bool     moves exempt from that limit (say,
//                                            locking in an answer already sent)
//     clientContext?(context) -> object      what the start endpoint sends the
//                                            browser in place of the stored context
//                                            (default: the same context)
//     contextDay?(context) -> "YYYY-MM-DD"|null   the day a context's set belongs
//                                            to; today's set cannot be shared yet
//     buildDaily?(day, { seed, recentSets, randomSourceFor }) -> Promise<context|null>
//                                            server only: the day's full context.
//                                            seed: the day's set seed (an HMAC of
//                                            the public daily seed, never sent);
//                                            recentSets: earlier days' template
//                                            ids, newest first; randomSourceFor:
//                                            function(attempt) -> a source of
//                                            unsigned 32 bit numbers from the
//                                            server's secret HMAC stream for the
//                                            day (dailyRandomSources in
//                                            api/_lib/destinillion.js), to draw
//                                            every random choice from, so the set
//                                            cannot be worked out from its first
//                                            prompt
//     afterFinish?({ gameId, seed, context, state, request }) -> Promise
//                                            server only: runs after a ranked
//                                            finish is stored (state is the final
//                                            state); errors are logged, never fatal
//     issuedContext?() -> Promise<context>   server only: the context for a set
//                                            the server picks for a run started
//                                            with no seed, in place of
//                                            serverContext(seed) (Destinillion's
//                                            Unlimited builds it from a seed it
//                                            keeps to itself until the finish)
//     issuedSeed?(context) -> text|null      server only: the seed such a set was
//                                            built from, or null for any other
//                                            context; finish.js sends it back
//                                            and may count the run
//     countedTurnMilliseconds: 25000         such a run counts only when every
//                                            turn was timed by the turn endpoint
//                                            and every answer came within this
//     afterPracticeFinish?({ gameId, context, state, request }) -> Promise<status>
//                                            server only: counts such a run once
//                                            it kept to that time ("ok" when it
//                                            was counted); errors are logged
//     boards: ["daily", "best", "total"]     which leaderboard tabs it has
//                                            (default ["best", "total"])
//     party: false                 left out of the party lobby
//     coop: { ..., contextFor(names) -> context, sharedContext?(context) -> context }
//                                  can be played as one team in the party lobby
//                                  (js/play/coop-core.js). sharedContext is the
//                                  context as it may leave the device in a shared
//                                  replay or score link: without the players' names
//   }
//
// To add a game: write js/games/<id>.js, import it below and add it to GAMES.
// Its play screen is js/play/<id>.js (see js/play/host.js).

import flavourText from "./flavour-text.js";
import flavourTextArmour from "./flavour-text-armour.js";
import soundtrack from "./soundtrack.js";
import closeUp, { closeUpExotic, closeUpLegendary } from "./close-up.js";
import timeline, { timelineDestiny1, timelineDestiny2, timelineLore, timelineMixed } from "./timeline.js";
import destinillion, { destinillionUnlimited } from "./destinillion.js";
import oracles, { oraclesPractice } from "./oracles.js";
import macrocosm from "./macrocosm.js";
import cryptSecurity from "./crypt-security.js";
import solveTheRiddle from "./solve-the-riddle.js";
import hexahedron from "./hexahedron.js";
import iatros from "./iatros.js";
import reestablishPower from "./reestablish-power.js";
import verityDissect, { verityInside, verityGhosts, verityFull } from "./verity.js";
import theVault from "./the-vault.js";
import shuroChi from "./shuro-chi.js";
import warpriest from "./warpriest.js";

// Every game, in the order the gallery shows them.
export const GAMES = [flavourText, flavourTextArmour, soundtrack, closeUp, closeUpLegendary, closeUpExotic, timeline, timelineDestiny1, timelineDestiny2, timelineLore, timelineMixed, destinillion, destinillionUnlimited, oracles, oraclesPractice, verityDissect, verityInside, verityGhosts, verityFull, macrocosm, theVault, cryptSecurity, solveTheRiddle, hexahedron, shuroChi, warpriest, iatros, reestablishPower];

// Finds a game by its id, or returns null when there is no such game.
export function getGame(id) {
  const foundGame = GAMES.find((game) => {
    return game.id === id;
  });
  if (foundGame === null || foundGame === undefined) {
    return null;
  }
  return foundGame;
}

// The context as it may be sent off this device or kept by the server, in a
// shared replay or score link: a co-op game's players' names are taken out
// (definition.coop.sharedContext). Any other context comes back as it is.
export function sharedContext(definition, context) {
  if (definition === null || definition === undefined) {
    return context;
  }
  if (definition.coop === null || definition.coop === undefined) {
    return context;
  }
  if (typeof definition.coop.sharedContext !== "function") {
    return context;
  }
  return definition.coop.sharedContext(context);
}

// A copy of the list of games, so callers cannot change the registry.
export function listGames() {
  return GAMES.slice();
}

// What a game's page and gallery card are called. This is its title, unless
// the title names only one of its choices.
export function pageTitleOf(definition) {
  if (definition.pageTitle) {
    return definition.pageTitle;
  }
  return definition.title;
}
