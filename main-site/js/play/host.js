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
//   export function summaryHtml(run) -> HTML text, optional: the game's own
//       look back over the finished game, shown above the score's working.

import { getSettings, openSettings } from "../settings.js";
import { errorText } from "../api.js";
import { escapeHtml, formatMilliseconds, hydrateIcons, toast } from "../ui.js";
import { finishGame, submitScore } from "../engine/client.js";
import { GameSession } from "../engine/session.js";
import { parseSeed } from "../engine/seed.js";
import { turnsDone } from "../engine/rules.js";
import { mountStartPanel } from "../engine/start-panel.js";
import { openReplay } from "../engine/replay-view.js";
import { copySeed, shareReplay } from "../engine/share.js";

// Each game's play module, loaded only when that game is opened.
const PLAY_MODULES = {
  "flavour-text": () => {
    return import("./flavour-text.js");
  },
  "flavour-text-armour": () => {
    return import("./flavour-text-armour.js");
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
// Returns { destroy }. onOver(result) hears the finished game's result.
function playRun(element, playModule, run, { top = "", bottom = "", onOver, onResults }) {
  element.innerHTML = `<div class="play play-live">${top}${banner(run.note)}<div class="play-stage"></div>${bottom}</div>`;
  hydrateIcons(element);
  let finishing = null;
  // Finishes the game once (sending the score and stopping the server's
  // clock), however many times it is asked for.
  function finish() {
    if (!finishing) {
      finishing = finishGame(run, { autoSubmit: !run.party && getSettings().auto_submit });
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
  });
  return game;
}

// The score page. party: { standingsHtml, onLobby } in place of the
// leaderboard and Play again.
function showResults(element, gameDefinition, playModule, run, result, { onAgain, party = null }) {
  const breakdown = result.breakdown;
  // The breakdown's `turn.ms` and `durationMs` are the fields the server's
  // finish reply uses; they keep those short spellings because it is JSON
  // that older cached pages also read.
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

  // The "How it adds up" table rows, one per turn.
  let turns = [];
  if (breakdown !== null && breakdown !== undefined && breakdown.turns !== null && breakdown.turns !== undefined) {
    turns = breakdown.turns;
  }
  const rows = turns
    .map((turn) => {
      let timeText = "";
      if (turn.ms !== null && turn.ms !== undefined) {
        timeText = formatMilliseconds(turn.ms);
      }
      return `<tr><td>${turn.turn}</td><td class="num">${turn.base}</td><td class="num">${timeText}</td><td class="num">${formatMultiplier(turn.speed)}</td><td class="num">${formatMultiplier(turn.progress)}</td><td class="num"><strong>${turn.points.toLocaleString()}</strong></td></tr>`;
    })
    .join("");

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
    leaderboardLinkHtml = `<a class="btn btn-outline" href="/boards?game=${encodeURIComponent(gameDefinition.id)}"><span data-icon="trophy"></span><span>See the leaderboard</span></a>`;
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
  let summaryHtml = "";
  if (typeof playModule.summaryHtml === "function") {
    summaryHtml = playModule.summaryHtml(run);
  }
  let workingHtml = "";
  if (breakdown) {
    let thinkingHtml = "";
    if (breakdown.durationMs !== null && breakdown.durationMs !== undefined) {
      const thinkingMilliseconds = breakdown.turns.reduce((total, turn) => {
        let turnMilliseconds = 0;
        if (turn.ms !== null && turn.ms !== undefined) {
          turnMilliseconds = turn.ms;
        }
        return total + turnMilliseconds;
      }, 0);
      thinkingHtml = ` (${formatMilliseconds(thinkingMilliseconds)} thinking)`;
    }
    workingHtml = `
      <section class="panel play-working">
        <h2 class="panel-head">How it adds up</h2>
        <div class="panel-body">
          <div class="table-wrap"><table class="data-table play-table">
            <thead><tr><th>${turnWord(gameDefinition, true)}</th><th class="num">Base</th><th class="num">Time</th><th class="num">Speed</th><th class="num">Progress</th><th class="num">Points</th></tr></thead>
            <tbody>${rows}</tbody>
          </table></div>
          <p class="muted">${breakdown.sum.toLocaleString()} points, ${formatMultiplier(breakdown.length)} for ${breakdown.turnCount} ${turnWord(gameDefinition, false, breakdown.turnCount)}, ${formatMultiplier(breakdown.pace)} for your pace${thinkingHtml}: <strong>${Number(breakdown.score).toLocaleString()}</strong>.</p>
        </div>
      </section>`;
  }

  element.innerHTML = `
    <div class="play stack">
      ${pageHeadHtml}
      <section class="panel play-score">
        <h2 class="panel-head">Your score ${status}</h2>
        <div class="panel-body">
          <p class="play-total"><strong>${Number(result.score).toLocaleString()}</strong> points</p>
          ${noteHtml}
          ${submitErrorHtml}
          <div class="row play-actions">
            ${lobbyButtonHtml}
            ${submitButtonHtml}
            ${leaderboardLinkHtml}
            ${playAgainButtonHtml}
            <button class="btn btn-quiet" type="button" data-replay><span data-icon="replay"></span>Watch the replay</button>
            <button class="btn btn-quiet" type="button" data-share><span data-icon="share"></span>Share the replay</button>
            <button class="btn btn-quiet" type="button" data-seed><span data-icon="seed"></span>Copy seed</button>
          </div>
          <p class="play-submit-msg muted" role="status"></p>
        </div>
      </section>
      ${standingsHtml}
      ${summaryHtml}
      ${workingHtml}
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
  const lobbyButton = element.querySelector("[data-lobby]");
  if (lobbyButton) {
    lobbyButton.addEventListener("click", () => {
      party.onLobby();
    });
  }
  const replay = { game: gameDefinition.id, seed: run.seed.text, context: run.context, log: result.log };
  element.querySelector("[data-replay]").addEventListener("click", () => {
    openReplay({ ...replay, meta: { title: gameDefinition.title, score: result.score, name: getSettings().name } });
  });
  element.querySelector("[data-share]").addEventListener("click", () => {
    shareReplay({ ...replay, title: gameDefinition.title });
  });
  element.querySelector("[data-seed]").addEventListener("click", () => {
    copySeed(run.seed);
  });
  element.querySelector(".play-total").scrollIntoView({ block: "nearest" });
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
        <header class="page-head"><div><p class="section-label"><a href="/games">Games</a></p><h1 class="page-title">${escapeHtml(gameDefinition.title)}</h1></div></header>
        ${blurbHtml}
        <div class="play-intro">
          <section class="panel play-rules"><h2 class="panel-head">How to play</h2><div class="panel-body">${playModule.rulesHtml(gameDefinition)}</div></section>
          <div class="play-start stack">
            <div></div>
            <a class="btn btn-outline play-party-link" href="/party"><span data-icon="users"></span><span>Play it with friends in a party</span></a>
          </div>
        </div>
      </div>`;
    hydrateIcons(element);
    const panel = mountStartPanel(element.querySelector(".play-start > div"), { game: gameDefinition.id, variant: chosenVariant, onStart: start });
    current = {
      destroy: () => {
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
        showResults(element, playedDefinition, playModule, run, result, { onAgain: intro });
      },
    });
  }

  intro();
  return {
    destroy() {
      isAlive = false;
      clear();
      element.innerHTML = "";
    },
  };
}

// A party game: every player plays the same seed and context on their own
// device, at their own pace. Never ranked.
//   onProgress({ done, of, score })   after each finished turn; score is set
//                                     once the game is over
//   standingsHtml()                   the party's table, redrawn on demand
//   onLobby()                         the player wants the lobby back
// Returns { destroy, refreshStandings }.
export async function mountPartyGame(element, gameDefinition, { seed, context, top = "", onProgress, standingsHtml, onLobby }) {
  const playModule = await PLAY_MODULES[gameDefinition.id]();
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
  const totalTurns = run.session.turnCount;
  // Tells the party after each finished turn (until the game is over, when
  // onOver below reports the score instead).
  const stopListeningToTurns = run.session.on("turn", () => {
    if (!run.session.over) {
      onProgress({ done: turnsDone(gameDefinition, run.session.state), of: totalTurns, score: null });
    }
  });
  const game = playRun(element, playModule, run, {
    top,
    bottom: `<div class="play-standings play-standings-live">${standingsHtml()}</div>`,
    onOver: (result) => {
      onProgress({ done: totalTurns, of: totalTurns, score: result.score });
    },
    onResults: (result) => {
      if (!isAlive) {
        return;
      }
      game.destroy();
      isShowingScore = true;
      showResults(element, gameDefinition, playModule, run, result, { party: { standingsHtml, onLobby } });
    },
  });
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
    destroy() {
      isAlive = false;
      stopListeningToTurns();
      if (!isShowingScore) {
        game.destroy();
      }
      element.innerHTML = "";
    },
  };
}
