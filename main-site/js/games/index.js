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
//     turnTargetMs: 20000,          // a good time for one turn, for speed scoring
//     minTurnMs: 400,               // optional: quickest believable turn (default 400)
//     turnName: "picture",          // optional: what one turn is called on the
//                                   // score page and in party standings (default "line")
//
//     setup(seed, context, rng) -> state     pure and deterministic. seed is
//                                            { text, code, number }; context is
//                                            what the server handed over at start;
//                                            rng() gives uint32s (see engine/seed.js
//                                            for randInt and shuffle).
//     turnCount(state) -> n
//     currentTurn(state) -> index            0-based; may equal n once over
//     validAction(state, action) -> bool     action must be plain JSON
//     apply(state, action) -> newState       pure, never mutates
//     turnOutcome(state, i) -> { base }      base is 0..1000, for a finished turn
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
//                                            sent to the browser and stored with the game
//     localContext?(seed) -> object|Promise  browser only: the same, from the offline
//                                            cache, when the server cannot be reached
//   }
//
// To add a game: write js/games/<id>.js, import it below and add it to GAMES.
// Its play screen is js/play/<id>.js (see js/play/host.js).

import flavourText from "./flavour-text.js";
import closeUp from "./close-up.js";

export const GAMES = [flavourText, closeUp];

export function getGame(id) {
  return GAMES.find((game) => game.id === id) ?? null;
}

export function listGames() {
  return GAMES.slice();
}
