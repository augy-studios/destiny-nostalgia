// A game's page, /games/<id>: how to play and the start panel, then the game,
// then the score. Party games (js/play/party-play.js) use the same game and
// score screens, inside the party view, with the party's standings. Every
// game goes through here; what a game looks like while it is played comes
// from its own play module, js/play/<id>.js:
//
//   export function rulesHtml(gameDefinition) -> HTML text for "How to play"
//   export function play(el, run, { over, done }) -> { destroy }
//       draws the game into el and runs it. Calls over() the moment the
//       session is over (the score is sent then, so the server's clock
//       stops), and done() when the player asks for the score.
//   export function summaryHtml(run, { isShared }) -> HTML text, optional:
//       the game's own look back over the finished game, shown above the
//       score's working. On a shared score page (isShared true) run is
//       rebuilt from the log (js/engine/score-view.js): its session has only
//       state, turnCount, log, path and elapsed(), and the words speak of
//       whoever shared it. A co-op guest's run has no session at all.
//   export function mountIntro(el, gameDefinition) -> { destroy }, optional:
//       extra parts on the start page, drawn under the start panel.
//   export function bindSummary(el, run, result) -> { destroy }, optional:
//       wires the game's own parts of the score page once it is drawn (el is
//       the whole score page).
//   export const ownsScoreShare, optional: true when the game's own summary
//       has the Share my score button (Destinillion's flight log does).
//
// "Share my score" shares a short link to the score page (/s/<id>, see
// js/engine/share.js and js/engine/score-view.js), which draws summaryHtml
// again for whoever opens it.
//
//   export async function prepareStart(gameId, { isCustomSeed, container,
//           coveredPage, signal }) -> "cancelled" or { close }, optional:
//       gets the game ready before its clock starts (Destinillion's loading
//       screen). On the start page it is called after Play and before a ticket is
//       asked for; coveredPage is the start page. In a party coveredPage is null
//       and the game begins when it resolves. close() is called afterwards.
//   export function letGo(), optional: the player left the game's page, so
//       whatever the module kept for the next game is freed.
//
// play() also gets leave() among its callbacks: it takes the player back to
// the start page (or, in a party, to the lobby) after a run that cannot go on.
//
// A game with turnTargetMilliseconds 0 has no speed scoring, so its score
// page leaves out the Speed column and the pace factor.

import { getSettings, openSettings } from "../settings.js";
import { errorText } from "../api.js";
import { escapeHtml, formatMilliseconds, hydrateIcons, toast } from "../ui.js";
import { pageTitleOf } from "../games/index.js";
import { finishGame, replayContext, submitScore } from "../engine/client.js";
import { GameSession } from "../engine/session.js";
import { parseSeed } from "../engine/seed.js";
import { turnsDone } from "../engine/rules.js";
import { mountStartPanel } from "../engine/start-panel.js";
import { openReplay } from "../engine/replay-view.js";
import { copySeed, shareReplay, shareScoreLink } from "../engine/share.js";
import { announceGameStart } from "./game-start.js";
import { createCoopGuest, createCoopHost, guardianOrder } from "./coop-core.js";

// Each game's play module, loaded only when that game is opened.
const PLAY_MODULES = {
  "flavour-text": () => {
    return import("./flavour-text.js");
  },
  "flavour-text-armour": () => {
    return import("./flavour-text-armour.js");
  },
  soundtrack: () => {
    return import("./soundtrack.js");
  },
  "close-up": () => {
    return import("./close-up.js");
  },
  // Close Up's choices are games of their own that share Close Up's screen.
  "close-up-legendary": () => {
    return import("./close-up.js");
  },
  "close-up-exotic": () => {
    return import("./close-up.js");
  },
  // Timeline's choices are games of their own that share Timeline's screen.
  timeline: () => {
    return import("./timeline.js");
  },
  "timeline-d1": () => {
    return import("./timeline.js");
  },
  "timeline-d2": () => {
    return import("./timeline.js");
  },
  "timeline-lore": () => {
    return import("./timeline.js");
  },
  "timeline-mixed": () => {
    return import("./timeline.js");
  },
  // Destinillion's Daily set and Unlimited share one screen.
  destinillion: () => {
    return import("./destinillion.js");
  },
  "destinillion-unlimited": () => {
    return import("./destinillion.js");
  },
  // Oracles (Vault of Glass): Ranked and Practice share one screen.
  oracles: () => {
    return import("./oracles.js");
  },
  "oracles-practice": () => {
    return import("./oracles.js");
  },
  // Verity (Salvation's Edge): its four modes share one screen.
  verity: () => {
    return import("./verity.js");
  },
  "verity-inside": () => {
    return import("./verity.js");
  },
  "verity-ghosts": () => {
    return import("./verity.js");
  },
  "verity-full": () => {
    return import("./verity.js");
  },
  // Macrocosm, from Root of Nightmares.
  macrocosm: () => {
    return import("./macrocosm.js");
  },
  // The Vault (Last Wish).
  "the-vault": () => {
    return import("./the-vault.js");
  },
  // Crypt Security (Deep Stone Crypt).
  "crypt-security": () => {
    return import("./crypt-security.js");
  },
  // Solve the Riddle, from the Sundered Doctrine dungeon.
  "solve-the-riddle": () => {
    return import("./solve-the-riddle.js");
  },
  // Hexahedron, from the Prophecy dungeon.
  hexahedron: () => {
    return import("./hexahedron.js");
  },
  // Shuro Chi, from Last Wish.
  "shuro-chi": () => {
    return import("./shuro-chi.js");
  },
  // Warpriest.
  warpriest: () => {
    return import("./warpriest.js");
  },
  // Iatros, from The Desert Perpetual.
  iatros: () => {
    return import("./iatros.js");
  },
  // Reestablish Power, from the Spire of the Watcher dungeon.
  "reestablish-power": () => {
    return import("./reestablish-power.js");
  },
};

// Whether a game has a play screen of its own.
export function hasPlayPage(id) {
  return Object.hasOwn(PLAY_MODULES, id);
}

// What a game calls one turn: gameDefinition.turnName ("picture"), else "line".
export function turnWord(gameDefinition, capital = false, count = 1) {
  let name = "line";
  if (gameDefinition !== null && gameDefinition !== undefined && gameDefinition.turnName !== null && gameDefinition.turnName !== undefined) {
    name = gameDefinition.turnName;
  }
  let ending = "s";
  if (count === 1) {
    ending = "";
  }
  const word = `${name}${ending}`;
  if (capital) {
    return word.charAt(0).toUpperCase() + word.slice(1);
  }
  return word;
}

// Shows a speed factor kept in thousandths as a multiplier: 1500 becomes "×1.50".
function formatMultiplier(thousandths) {
  return `×${(thousandths / 1000).toFixed(2)}`;
}

// A coloured message strip, or nothing when there is no text.
function banner(text, kind = "warn") {
  if (!text) {
    return "";
  }
  return `<div class="banner ${kind}"><span class="banner-icon" data-icon="info"></span><span>${escapeHtml(text)}</span></div>`;
}

// Runs a game in element until the player asks for the score, then shows it.
// Returns { destroy }. onOver(result) hears the finished game's result;
// onLeave() takes the player away from a run that cannot go on.
// finishOverride() (optional) gives the result in place of finishGame: a co-op
// guest has no session of its own, so it waits for the host's result.
function playRun(element, playModule, run, { top = "", bottom = "", onOver, onResults, onLeave, finishOverride = null }) {
  // Music left playing from another game stops now.
  announceGameStart();
  element.innerHTML = `<div class="play play-live">${top}${banner(run.note)}<div class="play-stage"></div>${bottom}</div>`;
  hydrateIcons(element);
  let finishing = null;
  // Finishes the game once (sending the score and stopping the server's
  // clock), however many times it is asked for.
  function finish() {
    if (!finishing) {
      if (finishOverride !== null) {
        finishing = finishOverride();
      } else {
        finishing = finishGame(run, { autoSubmit: !run.party && getSettings().auto_submit });
      }
      finishing.then(
        (result) => {
          if (onOver !== null && onOver !== undefined) {
            onOver(result);
          }
        },
        () => {},
      );
    }
    return finishing;
  }
  const game = playModule.play(element.querySelector(".play-stage"), run, {
    over: () => {
      finish();
    },
    done: async () => {
      const result = await finish();
      return onResults(result);
    },
    leave: () => {
      if (typeof onLeave === "function") {
        onLeave();
      }
    },
  });
  return game;
}

// A game's play module, loaded the first time it is asked for: the same
// module the game's page uses. null for a game with no play page. The score
// page behind a shared link (js/engine/score-view.js) draws a game's own
// summaryHtml with it.
export async function loadPlayModule(gameId) {
  if (!hasPlayPage(gameId)) {
    return null;
  }
  return PLAY_MODULES[gameId]();
}

// The "How it adds up" section: one row for every turn (its base points,
// time, speed and progress factors, and points), then the sum and the
// factors that made the score. Returns "" for a game with no breakdown or
// one whose score is a plain sum (definition.flatScoring, such as
// Destinillion's distance: its own summary shows each turn's part). With
// isShared the sentence under the table speaks of a score somebody else
// shared: "That's 7,654 points. With ×1.10 for 10 pictures and ×1.00 for
// the pace (2:31.4 thinking), it comes to 8,420."
export function workingHtml(gameDefinition, breakdown, { isShared = false } = {}) {
  if (breakdown === null || breakdown === undefined || gameDefinition.flatScoring) {
    return "";
  }
  // A game with no speed scoring has no Speed column and no pace factor.
  const hasSpeed = gameDefinition.turnTargetMilliseconds !== 0;
  // The breakdown's `turn.ms` and `durationMs` are the fields the server's
  // finish reply uses; they keep those short spellings because it is JSON
  // that older cached pages also read.
  let turns = [];
  if (breakdown.turns !== null && breakdown.turns !== undefined) {
    turns = breakdown.turns;
  }
  const rows = turns
    .map((turn) => {
      let timeText = "";
      if (turn.ms !== null && turn.ms !== undefined) {
        timeText = formatMilliseconds(turn.ms);
      }
      let speedCellHtml = "";
      if (hasSpeed) {
        speedCellHtml = `<td class="num">${formatMultiplier(turn.speed)}</td>`;
      }
      return `<tr><td>${turn.turn}</td><td class="num">${turn.base}</td><td class="num">${timeText}</td>${speedCellHtml}<td class="num">${formatMultiplier(turn.progress)}</td><td class="num"><strong>${turn.points.toLocaleString()}</strong></td></tr>`;
    })
    .join("");
  let thinkingHtml = "";
  if (breakdown.durationMs !== null && breakdown.durationMs !== undefined) {
    const thinkingMilliseconds = turns.reduce((total, turn) => {
      let turnMilliseconds = 0;
      if (turn.ms !== null && turn.ms !== undefined) {
        turnMilliseconds = turn.ms;
      }
      return total + turnMilliseconds;
    }, 0);
    thinkingHtml = ` (${formatMilliseconds(thinkingMilliseconds)} thinking)`;
  }
  let speedHeadHtml = "";
  let paceHtml = "";
  if (hasSpeed) {
    let paceOwner = "your";
    if (isShared) {
      paceOwner = "the";
    }
    speedHeadHtml = `<th class="num">Speed</th>`;
    paceHtml = ` and ${formatMultiplier(breakdown.pace)} for ${paceOwner} pace${thinkingHtml}`;
  }
  const lengthText = `${formatMultiplier(breakdown.length)} for ${breakdown.turnCount} ${turnWord(gameDefinition, false, breakdown.turnCount)}`;
  let sentenceHtml = `You got ${breakdown.sum.toLocaleString()} points. With ${lengthText}${paceHtml}, that comes to <strong>${Number(breakdown.score).toLocaleString()}</strong>.`;
  if (isShared) {
    sentenceHtml = `That's ${breakdown.sum.toLocaleString()} points. With ${lengthText}${paceHtml}, it comes to <strong>${Number(breakdown.score).toLocaleString()}</strong>.`;
  }
  return `
      <section class="panel play-working">
        <h2 class="panel-head" id="play-working-heading">How it adds up</h2>
        <div class="panel-body">
          <div class="table-wrap" role="region" aria-labelledby="play-working-heading" tabindex="0"><table class="data-table play-table">
            <thead><tr><th>${turnWord(gameDefinition, true)}</th><th class="num">Base</th><th class="num">Time</th>${speedHeadHtml}<th class="num">Progress</th><th class="num">Points</th></tr></thead>
            <tbody>${rows}</tbody>
          </table></div>
          <p class="muted">${sentenceHtml}</p>
        </div>
      </section>`;
}

// The score's words for the total on a score page: "<strong>8,420</strong>
// points", or for a game that names its score (definition.scoreLabel, such
// as Destinillion's "Distance") with a unit (definition.scoreUnit): "You flew
// <strong>3,414</strong> million km". With isShared it is somebody else's
// score: "Flew <strong>3,414</strong> million km".
export function scoreTotalHtml(gameDefinition, score, { isShared = false } = {}) {
  const scoreText = Number(score).toLocaleString();
  if (gameDefinition.scoreLabel !== "Distance") {
    return `<strong>${scoreText}</strong> points`;
  }
  let unitText = "";
  if (typeof gameDefinition.scoreUnit === "string" && gameDefinition.scoreUnit !== "") {
    unitText = ` ${gameDefinition.scoreUnit}`;
  }
  if (isShared) {
    return `Flew <strong>${scoreText}</strong>${unitText}`;
  }
  return `You flew <strong>${scoreText}</strong>${unitText}`;
}

// The score page. party: { standingsHtml } in place of the leaderboard and
// Play again, with a Back to the lobby button that party-play.js listens to.
// Returns { destroy } for the play module's own parts of the page
// (bindSummary). withoutReplay hides the replay and seed
// buttons and Share my score (a co-op guest has neither the seed nor the log,
// and a score link needs both), and leaves out the play module's own look
// back, which needs a session.
function showResults(element, gameDefinition, playModule, run, result, { onAgain, party = null, withoutReplay = false }) {
  const breakdown = result.breakdown;
  const isRanked = Boolean(result.ranked && !run.custom);

  // The badge beside "Your score".
  let status = `<span class="badge">Not ranked</span>`;
  if (party) {
    status = `<span class="badge">Party game, not ranked</span>`;
  } else if (result.submitted) {
    status = `<span class="badge ok">On the leaderboard</span>`;
  } else if (isRanked) {
    status = `<span class="badge ok">Ranked</span>`;
  }

  // The pieces of the page that depend on the kind of game (party or not).
  let pageHeadHtml = "";
  if (!party) {
    pageHeadHtml = `<header class="page-head"><div><p class="section-label"><a href="/games">Games</a></p><h1 class="page-title">${escapeHtml(gameDefinition.title)}</h1></div></header>`;
  }
  let noteHtml = "";
  if (!party && result.note) {
    noteHtml = `<p class="muted">${escapeHtml(result.note)}</p>`;
  }
  let submitErrorHtml = "";
  if (result.submitError) {
    submitErrorHtml = `<p class="start-error">${escapeHtml(result.submitError)}</p>`;
  }
  let lobbyButtonHtml = "";
  if (party) {
    lobbyButtonHtml = `<button class="btn btn-primary" type="button" data-lobby><span data-icon="users"></span>Back to the lobby</button>`;
  }
  let submitButtonHtml = "";
  if (!party && isRanked && !result.submitted) {
    submitButtonHtml = `<button class="btn btn-primary" type="button" data-submit><span data-icon="trophy"></span>Add to the leaderboard</button>`;
  }
  let leaderboardLinkHtml = "";
  if (!party && result.submitted) {
    // A game with a daily board opens on it.
    let boardQuery = "";
    if (Array.isArray(gameDefinition.boards) && gameDefinition.boards.includes("daily")) {
      boardQuery = "&board=daily";
    }
    leaderboardLinkHtml = `<a class="btn btn-outline" href="/boards?game=${encodeURIComponent(gameDefinition.id)}${boardQuery}"><span data-icon="trophy"></span><span>See the leaderboard</span></a>`;
  }
  let playAgainButtonHtml = "";
  if (!party) {
    let playAgainClass = "btn-primary";
    if (isRanked && !result.submitted) {
      playAgainClass = "btn-quiet";
    }
    playAgainButtonHtml = `<button class="btn ${playAgainClass}" type="button" data-again><span data-icon="refresh"></span>Play again</button>`;
  }
  let standingsHtml = "";
  if (party) {
    standingsHtml = `<div class="play-standings">${party.standingsHtml()}</div>`;
  }
  // The score's words: "Your score" and "points", unless the game names its
  // score itself (definition.scoreLabel, such as Destinillion's "Distance":
  // "Your journey" and "You flew 3,413 million km").
  let scoreHeading = "Your score";
  if (gameDefinition.scoreLabel === "Distance") {
    scoreHeading = "Your journey";
  }
  const scoreHtml = scoreTotalHtml(gameDefinition, result.score);
  // "Share my score" (a short link to the score page), unless the game's own
  // summary already has one (playModule.ownsScoreShare, as Destinillion's
  // flight log does).
  let shareScoreButtonHtml = "";
  if (playModule.ownsScoreShare !== true && !withoutReplay) {
    shareScoreButtonHtml = `<button class="btn btn-quiet" type="button" data-share-score><span data-icon="share"></span>Share my score</button>`;
  }
  // The game's own summary. A co-op guest's run has no session: a game that
  // can draw its summary from the guest's last view (run.coop.latestView) does.
  let summaryHtml = "";
  if (typeof playModule.summaryHtml === "function") {
    summaryHtml = playModule.summaryHtml(run);
  }
  const workingSectionHtml = workingHtml(gameDefinition, breakdown);

  let replayButtonsHtml = `<button class="btn btn-quiet" type="button" data-replay><span data-icon="replay"></span>Watch the replay</button>
            <button class="btn btn-quiet" type="button" data-share><span data-icon="share"></span>Share the replay</button>
            <button class="btn btn-quiet" type="button" data-seed><span data-icon="seed"></span>Copy seed</button>`;
  if (withoutReplay) {
    replayButtonsHtml = "";
  }

  element.innerHTML = `
    <div class="play stack">
      ${pageHeadHtml}
      <section class="panel play-score">
        <h2 class="panel-head play-score-heading" tabindex="-1">${escapeHtml(scoreHeading)} ${status}</h2>
        <div class="panel-body">
          <p class="play-total">${scoreHtml}</p>
          ${noteHtml}
          ${submitErrorHtml}
          <div class="row play-actions">
            ${lobbyButtonHtml}
            ${submitButtonHtml}
            ${leaderboardLinkHtml}
            ${playAgainButtonHtml}
            ${shareScoreButtonHtml}
            ${replayButtonsHtml}
          </div>
          <p class="play-submit-msg muted" role="status"></p>
        </div>
      </section>
      ${standingsHtml}
      ${summaryHtml}
      ${workingSectionHtml}
    </div>`;
  hydrateIcons(element);

  const messageElement = element.querySelector(".play-submit-msg");
  const submitButton = element.querySelector("[data-submit]");
  if (submitButton) {
    submitButton.addEventListener("click", async (event) => {
      const button = event.currentTarget;
      if (!getSettings().name) {
        messageElement.textContent = "Save a name in the settings first, then add your score.";
        openSettings();
        return;
      }
      button.disabled = true;
      try {
        await submitScore(run);
        messageElement.textContent = `Added under ${getSettings().name}.`;
        button.remove();
        toast("Your score is on the leaderboard.", { kind: "ok" });
      } catch (error) {
        messageElement.textContent = errorText(error);
        button.disabled = false;
      }
    });
  }
  const againButton = element.querySelector("[data-again]");
  if (againButton) {
    againButton.addEventListener("click", onAgain);
  }
  // The replay's parts, fetched once: a game played from a redacted context
  // needs its full one first (replayContext). Returns null, with the reason
  // shown under the buttons, when it cannot be had.
  let replayPromise = null;
  async function replayParts() {
    if (replayPromise === null) {
      replayPromise = replayContext(run, result).then((context) => {
        return { game: gameDefinition.id, seed: run.seed.text, context, log: result.log };
      });
    }
    try {
      return await replayPromise;
    } catch (error) {
      replayPromise = null;
      messageElement.textContent = errorText(error, "You need a connection to load the replay.");
      return null;
    }
  }
  const replayButton = element.querySelector("[data-replay]");
  if (replayButton) {
    replayButton.addEventListener("click", async () => {
      const replay = await replayParts();
      if (replay !== null) {
        openReplay({ ...replay, meta: { title: gameDefinition.title, score: result.score, name: getSettings().name } });
      }
    });
  }
  const shareReplayButton = element.querySelector("[data-share]");
  if (shareReplayButton) {
    shareReplayButton.addEventListener("click", async () => {
      const replay = await replayParts();
      if (replay !== null) {
        shareReplay({ ...replay, title: gameDefinition.title });
      }
    });
  }
  const seedButton = element.querySelector("[data-seed]");
  if (seedButton) {
    seedButton.addEventListener("click", () => {
      copySeed(run.seed);
    });
  }
  const shareScoreButton = element.querySelector("[data-share-score]");
  if (shareScoreButton) {
    shareScoreButton.addEventListener("click", async () => {
      shareScoreButton.disabled = true;
      try {
        await shareScoreLink({ run, result });
      } finally {
        shareScoreButton.disabled = false;
      }
    });
  }
  // The button that led here ("See your score") is gone, so focus moves to
  // the score's heading: screen readers announce it and the keyboard carries
  // on from the top of the score page instead of the page's start.
  element.querySelector(".play-score-heading").focus({ preventScroll: true });
  element.querySelector(".play-total").scrollIntoView({ block: "nearest" });

  // The play module's own parts of the page.
  if (typeof playModule.bindSummary === "function" && !withoutReplay) {
    return playModule.bindSummary(element, run, result);
  }
  return { destroy() {} };
}

// Tells a play module that its game's page is gone (its optional letGo).
function letModuleGo(playModule) {
  if (typeof playModule.letGo === "function") {
    playModule.letGo();
  }
}

// Opens a game's page in an element: the intro (rules and start panel), then
// the game, then the score. gameDefinition is the page's game (for a game with
// choices, the base game). initialVariant is the id of the choice to have
// selected when the page opens, or null for the remembered one. Returns
// { destroy }.
export async function mountPlay(element, gameDefinition, { initialVariant = null } = {}) {
  const playModule = await PLAY_MODULES[gameDefinition.id]();
  // What is on the page: { destroy }.
  let current = null;
  let isAlive = true;

  // Takes down whatever is on the page.
  function clear() {
    if (current !== null && current !== undefined && current.destroy !== null && current.destroy !== undefined) {
      current.destroy();
    }
    current = null;
  }

  // The choice (a game id) to have selected on the start panel: the one the
  // player last played on this page, so Play again keeps the same choice.
  let chosenVariant = initialVariant;

  // Shows the rules and the start panel.
  function intro() {
    clear();
    let blurbHtml = "";
    if (gameDefinition.blurb) {
      blurbHtml = `<p class="page-sub">${escapeHtml(gameDefinition.blurb)}</p>`;
    }
    element.innerHTML = `
      <div class="play stack">
        <header class="page-head"><div><p class="section-label"><a href="/games">Games</a></p><h1 class="page-title">${escapeHtml(pageTitleOf(gameDefinition))}</h1></div></header>
        ${blurbHtml}
        <div class="play-intro">
          <section class="panel play-rules"><h2 class="panel-head">How to play</h2><div class="panel-body">${playModule.rulesHtml(gameDefinition)}</div></section>
          <div class="play-start stack">
            <div></div>
            <a class="btn btn-outline play-party-link" href="/party?game=${escapeHtml(gameDefinition.id)}"><span data-icon="users"></span><span>Play it with friends in a party</span></a>
          </div>
        </div>
      </div>`;
    hydrateIcons(element);
    let prepare = null;
    if (typeof playModule.prepareStart === "function") {
      const coveredPage = element.querySelector(".play");
      prepare = (gameId, options) => {
        return playModule.prepareStart(gameId, { ...options, container: element, coveredPage });
      };
    }
    const panel = mountStartPanel(element.querySelector(".play-start > div"), { game: gameDefinition.id, variant: chosenVariant, onStart: start, prepare });
    // The party opens with the same choice of the game picked.
    const startElement = element.querySelector(".play-start");
    const linkToParty = () => {
      const pickedChoice = startElement.querySelector(".start-variant input:checked");
      if (pickedChoice !== null) {
        startElement.querySelector(".play-party-link").href = `/party?game=${encodeURIComponent(pickedChoice.value)}`;
      }
    };
    linkToParty();
    startElement.addEventListener("change", linkToParty);
    // The play module's extras under the start panel.
    let introExtras = null;
    if (typeof playModule.mountIntro === "function") {
      const extrasElement = document.createElement("div");
      extrasElement.className = "play-intro-extras";
      element.querySelector(".play-start > div").after(extrasElement);
      introExtras = playModule.mountIntro(extrasElement, gameDefinition);
    }
    current = {
      destroy: () => {
        if (introExtras !== null && introExtras !== undefined) {
          introExtras.destroy();
        }
        panel.destroy();
      },
    };
  }

  // Runs the game once the start panel has made a run, then shows the score.
  function start(run) {
    clear();
    if (!isAlive) {
      return;
    }
    chosenVariant = run.definition.id;
    // The game being played: for a game with choices, the choice's own game.
    const playedDefinition = run.definition;
    let choiceHeadingHtml = "";
    if (playedDefinition.variantOf || playedDefinition.variants) {
      choiceHeadingHtml = `<p class="section-label play-choice">${escapeHtml(playedDefinition.title)}</p>`;
    }
    current = playRun(element, playModule, run, {
      top: choiceHeadingHtml,
      onResults: (result) => {
        if (!isAlive) {
          return;
        }
        clear();
        current = showResults(element, playedDefinition, playModule, run, result, { onAgain: intro });
      },
      onLeave: () => {
        if (isAlive) {
          intro();
        }
      },
    });
  }

  intro();
  return {
    destroy() {
      isAlive = false;
      clear();
      element.innerHTML = "";
      letModuleGo(playModule);
    },
  };
}

// A party game: every player plays the same seed and context on their own
// device, at their own pace. Never ranked.
//   onProgress({ done, of, score })   after each finished turn; score is set
//                                     once the game is over
//   standingsHtml()                   the party's table, redrawn on demand
//   onLobby()                         the run can't go on: back to the lobby
//   coop (optional)                   a co-op game, see mountCoopPartyGame below
// A press on any [data-lobby] button is the caller's to hear (party-play.js).
// The game may have something to load first (the module's prepareStart). That
// happens on the page this returns at once, so leaving works meanwhile, and the
// player's clock starts only after it.
// Returns { destroy, refreshStandings, onCoopMessage }. destroy({ isSameGameNext })
// says whether the party plays this game again next: what the module keeps for
// its next game then stays.
export async function mountPartyGame(element, gameDefinition, { seed, context, top = "", onProgress, standingsHtml, onLobby, coop = null }) {
  const playModule = await PLAY_MODULES[gameDefinition.id]();
  if (coop !== null) {
    return mountCoopPartyGame(element, gameDefinition, playModule, { seed, top, onProgress, standingsHtml, onLobby, coop });
  }
  const parsedSeed = parseSeed(seed);
  const run = {
    definition: gameDefinition,
    seed: parsedSeed,
    custom: true,
    party: true,
    context,
    ticket: null,
    session: new GameSession(gameDefinition, parsedSeed, context),
    ranked: false,
    online: false,
    note: null,
  };
  let isAlive = true;
  let isShowingScore = false;
  // The play module's own parts of the score page, once it shows.
  let scoreParts = null;
  const totalTurns = run.session.turnCount;
  // Tells the party after each finished turn (until the game is over, when
  // onOver below reports the score instead).
  const stopListeningToTurns = run.session.on("turn", () => {
    if (!run.session.over) {
      onProgress({ done: turnsDone(gameDefinition, run.session.state), of: totalTurns, score: null });
    }
  });
  // The game on show, or null while it still loads.
  let game = null;
  const leaving = new AbortController();

  // The standings under the game.
  function liveStandingsHtml() {
    return `<div class="play-standings play-standings-live">${standingsHtml()}</div>`;
  }

  // Starts the run.
  function begin() {
    game = playRun(element, playModule, run, {
      top,
      bottom: liveStandingsHtml(),
      onOver: (result) => {
        onProgress({ done: totalTurns, of: totalTurns, score: result.score });
      },
      onResults: (result) => {
        if (!isAlive) {
          return;
        }
        game.destroy();
        isShowingScore = true;
        scoreParts = showResults(element, gameDefinition, playModule, run, result, { party: { standingsHtml } });
      },
      onLeave: () => {
        onLobby();
      },
    });
  }

  // Lets the game load, then starts the run with a fresh clock. Only a party
  // run may do that: it has no ticket, so no server is counting along.
  async function prepareAndBegin() {
    element.innerHTML = `<div class="play play-live">${top}<div class="play-stage"></div>${liveStandingsHtml()}</div>`;
    hydrateIcons(element);
    let preparation = null;
    try {
      preparation = await playModule.prepareStart(gameDefinition.id, { isCustomSeed: true, container: element.querySelector(".play-stage"), coveredPage: null, signal: leaving.signal });
    } catch (error) {
      console.warn("the game could not load ahead:", error);
    }
    if (!isAlive || preparation === "cancelled") {
      return;
    }
    run.session.restartClock();
    begin();
    if (preparation !== null) {
      preparation.close();
    }
  }

  if (typeof playModule.prepareStart === "function") {
    prepareAndBegin();
  } else {
    begin();
  }
  onProgress({ done: 0, of: totalTurns, score: null });

  return {
    // Redraws the standings table in place, if it is on screen.
    refreshStandings() {
      const slot = element.querySelector(".play-standings");
      if (!slot) {
        return;
      }
      slot.innerHTML = standingsHtml();
      hydrateIcons(slot);
    },
    destroy({ isSameGameNext = false } = {}) {
      isAlive = false;
      leaving.abort();
      stopListeningToTurns();
      if (game !== null && !isShowingScore) {
        game.destroy();
      }
      if (scoreParts !== null && scoreParts !== undefined) {
        scoreParts.destroy();
      }
      element.innerHTML = "";
      if (!isSameGameNext) {
        letModuleGo(playModule);
      }
    },
  };
}

// How long a co-op guest waits for the host's result before settling for the
// score in its own last view.
const COOP_RESULT_WAIT_MILLISECONDS = 10000;
// How often the co-op host's clock ticks (views, timeouts, who is still here).
const COOP_TICK_MILLISECONDS = 250;
// How often a co-op guest checks that the host is still there.
const COOP_HOST_CHECK_MILLISECONDS = 1000;
// A co-op guest that hears nothing from the host for this long says so (the
// host sends the clock every 2 seconds, so a quiet host is a lost one).
const COOP_HOST_QUIET_MILLISECONDS = 8000;

// A co-op party game. Only the host runs the game (js/play/coop-core.js);
// guests only draw the views the host sends them. `coop` holds:
//   isHost, tag (the decoy seed, also `seed`), realSeed (host only),
//   players (the roster at the start), me,
//   sendToPlayer(pid, message), broadcast(message), sendToHost(message),
//   getPlayerIds() -> pids still in the party (host only),
//   getLeftIds() -> pids that left on purpose (host only),
//   hostStatus() -> "here", "lost" (reconnecting), "cut" (stopped trying) or
//   "gone" (out of the party) (guest only)
// The play module gets run.coop = { isHost, guardian, sendIntent(action),
// onView(handler) -> stop }. For a guest run.session is null.
// Returns { destroy, refreshStandings, onCoopMessage(from, data) }.
async function mountCoopPartyGame(element, gameDefinition, playModule, { seed, top, onProgress, standingsHtml, onLobby, coop }) {
  let isAlive = true;
  let isShowingScore = false;
  let scoreParts = null;
  let core = null;
  let run = null;
  let session = null;
  let stopListeningToTurns = () => {};
  let tickTimer = null;
  let finishOverride = null;
  // Guest only: watching that the host is still there.
  let hostCheckTimer = null;
  let lastHostMessageTime = performance.now();
  let hostNotice = "here";
  let isGameStopped = false;

  if (coop.isHost) {
    const roster = guardianOrder(coop.players);
    const names = roster.map((pid) => {
      const player = coop.players.find((entry) => {
        return entry.pid === pid;
      });
      return player.name;
    });
    const context = gameDefinition.coop.contextFor(names);
    const realSeed = parseSeed(coop.realSeed);
    session = new GameSession(gameDefinition, realSeed, context);
    let autoAction = null;
    if (typeof playModule.autoAction === "function") {
      autoAction = playModule.autoAction;
    }
    core = createCoopHost({
      definition: gameDefinition,
      session,
      players: coop.players,
      me: coop.me,
      tag: seed,
      sendToPlayer: coop.sendToPlayer,
      broadcast: coop.broadcast,
      autoAction,
      onReplaced: (pid) => {
        const player = coop.players.find((entry) => {
          return entry.pid === pid;
        });
        let playerName = "A player";
        if (player) {
          playerName = player.name;
        }
        toast(`${playerName} left. A bot is taking their place.`, { kind: "info" });
      },
    });
    run = {
      definition: gameDefinition,
      seed: realSeed,
      custom: true,
      party: true,
      context,
      ticket: null,
      session,
      ranked: false,
      online: false,
      note: null,
      coop: {
        isHost: true,
        guardian: core.guardianOf(coop.me),
        sendIntent: core.localIntent,
        onView: core.onView,
      },
    };
    const totalTurns = session.turnCount;
    stopListeningToTurns = session.on("turn", () => {
      if (!session.over) {
        onProgress({ done: turnsDone(gameDefinition, session.state), of: totalTurns, score: null });
      }
    });
    // The host's heartbeat: the game's timeouts, changed views, the clock, and
    // who is still in the party (a bot takes the seat of a guest who left, see
    // coop-core.js updateRoster).
    tickTimer = setInterval(() => {
      core.tick();
      core.updateRoster(coop.getPlayerIds(), coop.getLeftIds());
    }, COOP_TICK_MILLISECONDS);
  } else {
    core = createCoopGuest({ tag: seed, sendToHost: coop.sendToHost });
    // Away too long: a bot has this player's seat now, so say so where it stays
    // on screen (the game goes on, and this device can still watch it).
    core.onReplaced(() => {
      if (!isAlive) {
        return;
      }
      toast("You were away a while, so a bot took your place. You can still watch how the team does.", { kind: "info" });
      const playbar = element.querySelector(".party-playbar");
      if (playbar !== null && element.querySelector("[data-coop-replaced]") === null) {
        playbar.insertAdjacentHTML("afterend", `<div class="banner" role="status" data-coop-replaced><span class="banner-icon" data-icon="info"></span><span>A bot took your place while you were away. You're watching now: your moves won't count.</span></div>`);
        hydrateIcons(element);
      }
    });
    run = {
      definition: gameDefinition,
      seed: parseSeed(seed),
      custom: true,
      party: true,
      context: {},
      ticket: null,
      session: null,
      ranked: false,
      online: false,
      note: null,
      coop: {
        isHost: false,
        get guardian() {
          return core.guardian();
        },
        sendIntent: core.sendIntent,
        onView: core.onView,
        latestView: core.latestView,
      },
    };
    // The guest's score page waits for the host's result. If it never comes,
    // the score in the last view is the next best thing.
    finishOverride = () => {
      return new Promise((resolve) => {
        let waitTimer = null;
        let stopWaiting = null;
        let isSettled = false;
        // Hands over a finished result, once.
        function settle(result) {
          if (isSettled) {
            return;
          }
          isSettled = true;
          clearTimeout(waitTimer);
          if (stopWaiting !== null) {
            stopWaiting();
          }
          resolve({ score: result.score, breakdown: result.breakdown, ranked: false, verified: false, log: null, packed: null, note: null });
        }
        stopWaiting = core.onOver(settle);
        if (isSettled) {
          stopWaiting();
          return;
        }
        waitTimer = setTimeout(() => {
          let score = 0;
          const view = core.latestView();
          if (view !== null && view.result !== null && view.result !== undefined && Number.isInteger(view.result.score)) {
            score = view.result.score;
          }
          settle({ score, breakdown: null });
        }, COOP_RESULT_WAIT_MILLISECONDS);
      });
    };
  }

  const playedRun = run;
  const game = playRun(element, playModule, playedRun, {
    top,
    bottom: `<div class="play-standings play-standings-live">${standingsHtml()}</div>`,
    finishOverride,
    onOver: (result) => {
      if (coop.isHost) {
        onProgress({ done: session.turnCount, of: session.turnCount, score: result.score });
      }
    },
    onResults: (result) => {
      if (!isAlive) {
        return;
      }
      game.destroy();
      isShowingScore = true;
      scoreParts = showResults(element, gameDefinition, playModule, playedRun, result, { party: { standingsHtml }, withoutReplay: !coop.isHost });
    },
    onLeave: () => {
      onLobby();
    },
  });
  if (coop.isHost) {
    onProgress({ done: 0, of: session.turnCount, score: null });
  } else {
    hostCheckTimer = setInterval(checkHost, COOP_HOST_CHECK_MILLISECONDS);
  }

  // A guest's check that the host is still there: a note while the link is
  // being mended or has broken, and an end to the game once this device is out
  // of the party (a co-op game only runs on the host, so it can't go on).
  function checkHost() {
    if (!isAlive || isShowingScore) {
      return;
    }
    let state = coop.hostStatus();
    // Once the team's result is here, the host isn't needed any more.
    if (core.result() !== null) {
      state = "here";
    }
    if (state === "here" && performance.now() - lastHostMessageTime > COOP_HOST_QUIET_MILLISECONDS) {
      state = "lost";
    }
    if (state === hostNotice) {
      return;
    }
    hostNotice = state;
    const oldNote = element.querySelector("[data-coop-host]");
    if (oldNote !== null) {
      oldNote.remove();
    }
    const playbar = element.querySelector(".party-playbar");
    let noteText = "";
    if (state === "lost") {
      noteText = "Lost touch with the host. Trying to get back in…";
    } else if (state === "cut") {
      noteText = "Lost the connection to the host. Go back to the lobby and press Reconnect to jump back in.";
    }
    if (noteText !== "" && playbar !== null) {
      playbar.insertAdjacentHTML("afterend", `<div class="banner warn" role="status" data-coop-host><span class="banner-icon" data-icon="alert"></span><span>${noteText}</span></div>`);
      hydrateIcons(element);
    }
    if (state === "gone") {
      clearInterval(hostCheckTimer);
      isGameStopped = true;
      game.destroy();
      const stage = element.querySelector(".play-stage");
      if (stage !== null) {
        stage.innerHTML = `<div class="banner warn" role="alert" data-coop-host><span class="banner-icon" data-icon="alert"></span><span>The party has ended, so this co-op game can't go on. Sorry about that!</span></div>
          <div class="row party-coop-gone"><button class="btn btn-primary" type="button" data-coop-lobby><span data-icon="users"></span>Back to the lobby</button></div>`;
        hydrateIcons(stage);
        stage.querySelector("[data-coop-lobby]").addEventListener("click", () => {
          onLobby();
        });
      }
    }
  }

  return {
    // Redraws the standings table in place, if it is on screen.
    refreshStandings() {
      const slot = element.querySelector(".play-standings");
      if (!slot) {
        return;
      }
      slot.innerHTML = standingsHtml();
      hydrateIcons(slot);
    },
    // A co-op message from another device (see party-play.js).
    onCoopMessage(from, data) {
      if (!isAlive) {
        return;
      }
      if (coop.isHost) {
        core.onMessage(from, data);
      } else if (from === "host") {
        lastHostMessageTime = performance.now();
        core.onMessage(data);
      }
    },
    destroy() {
      isAlive = false;
      clearInterval(tickTimer);
      clearInterval(hostCheckTimer);
      stopListeningToTurns();
      if (!isShowingScore && !isGameStopped) {
        game.destroy();
      }
      if (scoreParts !== null && scoreParts !== undefined) {
        scoreParts.destroy();
      }
      core.destroy();
      element.innerHTML = "";
    },
  };
}
