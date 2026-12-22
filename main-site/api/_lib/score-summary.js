// Works out a score page from a finished game, for "Share my score": the
// part anyone may read at once (the summary) and, for a Destinillion Daily
// whose day is not over, the part kept back until the 17:00 UTC reset (the
// prompts and answers). Everything here comes from the server's own replay of
// the game and from the full context it holds, never from anything the
// browser says about the score.
//
// This file needs the game modules (js/games), so only api/score/save.js
// imports it. Reading a page (api/score/index.js) goes through score-reply.js,
// which needs none.

import { MAX_SENDS, contextDay, issuedSeedOf, promptView, revealView } from "../../js/games/destinillion.js";
import { dayWindow } from "./daily.js";
import { presentBreakdown } from "./breakdown.js";

// The games that get a flight log rather than a plain score page. Listed by
// id, as DAILY_GAMES is in api/_lib/daily.js.
export const FLIGHT_GAMES = new Set(["destinillion", "destinillion-unlimited"]);

// How many prompts a full Destinillion context has, bonus included.
function promptTotalOf(context) {
  const firstView = promptView(context, 0);
  if (firstView === null) {
    return 0;
  }
  return firstView.total;
}

// Why a prompt that flew nothing ended: "tries" when the player used every
// send, otherwise "time" in the Daily set and "none" in Unlimited, where the
// player may have skipped it. A right answer has no ending (null). "Time ran
// out while you were away" cannot be told once the game is finished, so it
// reads as plain "time".
function endingOf(definition, reveal) {
  if (reveal.isRight) {
    return null;
  }
  if (reveal.tries >= MAX_SENDS) {
    return "tries";
  }
  if (!definition.daily) {
    return "none";
  }
  return "time";
}

// The flight log of a finished Destinillion run. Returns { summary,
// hiddenParts, hiddenUntil }: summary holds only what each prompt gives away
// about the player's own flight (right or wrong, tier, distance); hiddenParts
// holds the prompts, answers and rarity details, in the same order.
function flightSummary(definition, seed, context, replay, options) {
  const total = promptTotalOf(context);
  // A context without prompts (the redacted one a browser holds) has nothing
  // to draw a flight log from.
  if (total === 0) {
    return null;
  }
  const publicTurns = [];
  const hiddenTurns = [];
  for (let turnIndex = 0; turnIndex < total; turnIndex += 1) {
    const reveal = revealView(context, replay.state, turnIndex);
    const view = promptView(context, turnIndex);
    if (reveal === null || view === null) {
      return null;
    }
    publicTurns.push({
      isBonus: reveal.isBonus,
      isRight: reveal.isRight,
      tier: reveal.tier,
      tierLabel: reveal.tierLabel,
      distance: reveal.distance,
    });
    hiddenTurns.push({
      prompt: view.text,
      kind: view.kind,
      answer: reveal.answer,
      ending: endingOf(definition, reveal),
      shareBasisPoints: reveal.shareBasisPoints,
      count: reveal.count,
      players: reveal.players,
      validCount: reveal.validCount,
      commonIds: reveal.commonIds,
      rarerIds: reveal.rarerIds,
      exampleIds: reveal.exampleIds,
      rightAnswer: reveal.rightAnswer,
      explanation: reveal.explanation,
    });
  }

  // Mode "d" is the Daily set, "u" Unlimited, practice and party (the stored
  // key m of the context, see js/games/destinillion.js).
  let mode = "u";
  if (context.m === "d") {
    mode = "d";
  }
  let day = null;
  const contextDayText = contextDay(context);
  if (mode === "d" && contextDayText !== null) {
    day = contextDayText;
  }
  // A Daily set's seed stays on the server: the day's public name could let
  // someone look the day up early. Unlimited shows the set it was built from.
  let set = null;
  if (mode === "u") {
    set = issuedSeedOf(context);
    if (set === null) {
      set = seed.text;
    }
  }
  let hiddenUntil = null;
  if (day !== null) {
    hiddenUntil = dayWindow(day).end.toISOString();
  }
  return {
    summary: {
      version: 1,
      kind: "flight",
      game: definition.id,
      mode,
      day,
      score: replay.result.score,
      ranked: options.ranked,
      checked: options.checked,
      total,
      set,
      turns: publicTurns,
    },
    hiddenParts: { turns: hiddenTurns },
    hiddenUntil,
  };
}

// The score page of a finished game of any other kind: what a replay keeps
// (seed, context, packed log) plus the server's working of the score. The
// browser rebuilds the game from the three with the rules it plays by. The
// context is kept with raw picture paths, as every stored context is; the
// reply turns them into tokens (api/score/index.js).
function engineSummary(definition, seed, context, replay, options) {
  return {
    summary: {
      version: 1,
      kind: "engine",
      game: definition.id,
      score: replay.result.score,
      ranked: options.ranked,
      checked: options.checked,
      breakdown: presentBreakdown(replay.result),
      seed: seed.text,
      context,
      packed: options.packed,
    },
    hiddenParts: null,
    hiddenUntil: null,
  };
}

// Builds a score page from a finished game: { summary, hiddenParts,
// hiddenUntil }, or null when a Destinillion context has no prompts (a
// redacted one) so no flight log can be made. replay is what replayLog gave
// ({ result, state, ... }, result not null); options is { ranked, checked,
// packed }: whether the game counted for a board, whether the server saw it
// played, and the packed log.
export function buildSummary(definition, seed, context, replay, options) {
  if (FLIGHT_GAMES.has(definition.id)) {
    return flightSummary(definition, seed, context, replay, options);
  }
  return engineSummary(definition, seed, context, replay, options);
}
