// Party games, in the party view. When the host starts a game, every device
// plays the same seed and context on its own, at its own pace (js/play/host.js
// mountPartyGame). Guests tell the host how far they are and, at the end,
// their score; the host keeps the standings and sends them to everyone.
// Scores are each device's own count: unverified and never ranked.
//
// Messages (inside the lobby's "game" envelope, see js/party.js):
//   guest -> host  { kind: "progress", seed, done, of, score }   score null until over
//   host -> all    { kind: "standings", seed, rows: [{ pid, name, done, of, score }] }
// Anything for a seed other than the game on show is ignored.

import { escapeHtml, hydrateIcons } from "../ui.js";
import { getGame } from "../games/index.js";
import { hasPlayPage, mountPartyGame, turnWord } from "./host.js";

const MAX_SCORE = 100000000;

// Returns the value when it is a whole number from 0 up to the maximum,
// otherwise null. Used on everything a guest sends, which cannot be trusted.
function cleanInteger(value, maximum) {
  if (Number.isInteger(value) && value >= 0 && value <= maximum) {
    return value;
  }
  return null;
}

// Whether a standings row has a score yet (it has, once the player finished).
function hasScore(row) {
  return row.score !== null && row.score !== undefined;
}

// Whether a value is null or undefined.
function isMissing(value) {
  return value === null || value === undefined;
}

// party: { onPartyStart, onPartyMessage, sendToParty, partyState, setPlaying }
// Returns { stop }, which takes the party game off the screen.
export function attach(element, party) {
  // The game on show: { game, seed, controller, rows: Map, me, isHost, ownProgress },
  // or null when none is. rows holds one standings row per player.
  let current = null;
  // Counts the games started, so a game that was replaced while it was still
  // loading can be told apart and thrown away.
  let epoch = 0;

  // The standings, best first: finished players by score (highest first),
  // then the others by how many turns they have done, then by name.
  function rowsSorted() {
    return [...current.rows.values()].sort((firstRow, secondRow) => {
      const scoreDifference = Number(hasScore(secondRow)) - Number(hasScore(firstRow));
      if (scoreDifference) {
        return scoreDifference;
      }
      let firstScore = 0;
      if (hasScore(firstRow)) {
        firstScore = firstRow.score;
      }
      let secondScore = 0;
      if (hasScore(secondRow)) {
        secondScore = secondRow.score;
      }
      const pointsDifference = secondScore - firstScore;
      if (pointsDifference) {
        return pointsDifference;
      }
      const doneDifference = secondRow.done - firstRow.done;
      if (doneDifference) {
        return doneDifference;
      }
      return firstRow.name.localeCompare(secondRow.name);
    });
  }

  // The party standings table as HTML text.
  function standingsHtml() {
    if (!current) {
      return "";
    }
    // The score column's title: the game's own name for its score
    // (definition.scoreLabel, such as Destinillion's "Distance"), or "Score".
    let scoreLabel = "Score";
    const gameDefinition = getGame(current.game);
    if (gameDefinition && typeof gameDefinition.scoreLabel === "string" && gameDefinition.scoreLabel !== "") {
      scoreLabel = gameDefinition.scoreLabel;
    }
    if (gameDefinition && typeof gameDefinition.scoreUnit === "string" && gameDefinition.scoreUnit !== "") {
      scoreLabel = `${scoreLabel} (${gameDefinition.scoreUnit})`;
    }
    const rows = rowsSorted()
      .map((row, rowIndex) => {
        const isYou = row.pid === current.me;
        let totalTurns = "?";
        let turnsForPlayer = 1;
        if (row.of) {
          totalTurns = row.of;
          turnsForPlayer = row.of;
        }
        let where = `${turnWord(getGame(current.game), true)} ${Math.min(row.done + 1, turnsForPlayer)} of ${totalTurns}`;
        let rankText = "";
        let scoreText = "–";
        if (hasScore(row)) {
          where = `<span class="badge ok">Finished</span>`;
          rankText = rowIndex + 1;
          scoreText = row.score.toLocaleString();
        }
        let rowClass = "";
        let youMarker = "";
        if (isYou) {
          rowClass = "is-you";
          youMarker = ' <span class="muted">(you)</span>';
        }
        return `<tr class="${rowClass}"><td>${rankText}</td><td>${escapeHtml(row.name)}${youMarker}</td><td>${where}</td><td class="num"><strong>${scoreText}</strong></td></tr>`;
      })
      .join("");
    return `
      <section class="panel party-standings">
        <h2 class="panel-head">Party standings <span class="muted">Not checked or ranked</span></h2>
        <div class="table-wrap"><table class="board-table">
          <thead><tr><th>#</th><th>Player</th><th>Progress</th><th class="num">${escapeHtml(scoreLabel)}</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
      </section>`;
  }

  // Redraws the standings table on screen, if there is a game.
  function refresh() {
    if (current && current.controller) {
      current.controller.refreshStandings();
    }
  }

  // The host sends the top eight standings to every guest, and redraws its own.
  function broadcast() {
    if (!current || !current.isHost) {
      return;
    }
    party.sendToParty({ kind: "standings", seed: current.seed, rows: rowsSorted().slice(0, 8) });
    refresh();
  }

  // This device's own progress: { done, of, score }. The host updates its own
  // row and tells everyone; a guest tells the host.
  function onProgress(progress) {
    if (!current) {
      return;
    }
    current.ownProgress = progress;
    const ownRow = current.rows.get(current.me);
    if (ownRow) {
      Object.assign(ownRow, { done: progress.done, of: progress.of, score: progress.score });
    }
    if (current.isHost) {
      broadcast();
    } else {
      party.sendToParty({ kind: "progress", seed: current.seed, ...progress });
      refresh();
    }
  }

  // Takes the party game down and empties the element.
  function stop() {
    if (current && current.controller) {
      current.controller.destroy();
    }
    current = null;
    element.innerHTML = "";
  }

  // Goes back to the lobby.
  function lobby() {
    party.setPlaying(false);
  }

  // The host has started a game: set up the standings and mount the game.
  party.onPartyStart(async ({ game, seed, context, players, isHost, me }) => {
    epoch += 1;
    const thisEpoch = epoch;
    stop();
    party.setPlaying(true);
    const definition = getGame(game);
    if (!definition || !hasPlayPage(game)) {
      element.innerHTML = `<div class="banner error" role="alert"><span class="banner-icon" data-icon="alert"></span><span>This device doesn't have that game yet. Reload the page to update the site, then rejoin.</span></div>
        <div class="row"><button class="btn" type="button" data-lobby><span data-icon="users"></span>Back to the lobby</button></div>`;
      hydrateIcons(element);
      element.querySelector("[data-lobby]").addEventListener("click", lobby);
      return;
    }
    current = {
      game,
      seed,
      me,
      isHost,
      ownProgress: null,
      controller: null,
      rows: new Map(
        players.map((player) => {
          return [player.pid, { pid: player.pid, name: player.name, done: 0, of: 0, score: null }];
        }),
      ),
    };
    const top = `<div class="party-playbar"><span><span data-icon="users"></span> Party game: <strong>${escapeHtml(definition.title)}</strong></span><button class="btn btn-quiet small" type="button" data-lobby><span data-icon="chevronLeft"></span>Lobby</button></div>`;
    try {
      const controller = await mountPartyGame(element, definition, { seed, context, top, onProgress, standingsHtml, onLobby: lobby });
      if (thisEpoch !== epoch) {
        return controller.destroy();
      }
      current.controller = controller;
      const lobbyButton = element.querySelector("[data-lobby]");
      if (lobbyButton) {
        lobbyButton.addEventListener("click", lobby);
      }
    } catch (error) {
      console.warn("party game failed:", error);
      element.innerHTML = `<div class="banner error" role="alert"><span class="banner-icon" data-icon="alert"></span><span>That game wouldn't start on this device. Reload the page to update the site, then join again.</span></div>`;
      hydrateIcons(element);
    }
  });

  // Messages from other devices: the host collects guests' progress; guests
  // take the host's standings. Anything for a different seed is ignored.
  party.onPartyMessage(({ from, data }) => {
    if (!current || data.seed !== current.seed) {
      return;
    }
    if (current.isHost && data.kind === "progress") {
      const existingRow = current.rows.get(from);
      const rosterPlayer = party.partyState().players.find((player) => {
        return player.pid === from;
      });
      if (!rosterPlayer) {
        return;
      }
      const totalTurns = cleanInteger(data.of, 100);
      let doneLimit = 0;
      if (!isMissing(totalTurns)) {
        doneLimit = totalTurns;
      }
      const turnsDone = cleanInteger(data.done, doneLimit);
      let score = null;
      if (data.score !== null) {
        score = cleanInteger(data.score, MAX_SCORE);
      }
      if (isMissing(totalTurns) || isMissing(turnsDone) || (data.score !== null && isMissing(score))) {
        return;
      }
      let finishedScore = null;
      if (turnsDone === totalTurns) {
        finishedScore = score;
      }
      current.rows.set(from, { ...existingRow, pid: from, name: rosterPlayer.name, done: turnsDone, of: totalTurns, score: finishedScore });
      broadcast();
    } else if (!current.isHost && data.kind === "standings" && from === "host" && Array.isArray(data.rows)) {
      const rows = new Map();
      for (const receivedRow of data.rows.slice(0, 8)) {
        if (isMissing(receivedRow)) {
          continue;
        }
        const totalTurns = cleanInteger(receivedRow.of, 100);
        let doneLimit = 0;
        if (!isMissing(totalTurns)) {
          doneLimit = totalTurns;
        }
        const turnsDone = cleanInteger(receivedRow.done, doneLimit);
        let name = "";
        if (typeof receivedRow.name === "string") {
          name = receivedRow.name.slice(0, 24);
        }
        if (typeof receivedRow.pid !== "string" || !name || isMissing(totalTurns) || isMissing(turnsDone)) {
          continue;
        }
        let score = null;
        if (!isMissing(receivedRow.score)) {
          score = cleanInteger(receivedRow.score, MAX_SCORE);
        }
        rows.set(receivedRow.pid, { pid: receivedRow.pid, name, done: turnsDone, of: totalTurns, score });
      }
      // The host may not have heard this device yet: keep our own count.
      const ownProgress = current.ownProgress;
      if (ownProgress && rows.has(current.me)) {
        const ownRow = rows.get(current.me);
        if (ownRow.done < ownProgress.done || (!isMissing(ownProgress.score) && isMissing(ownRow.score))) {
          Object.assign(ownRow, ownProgress);
          party.sendToParty({ kind: "progress", seed: current.seed, ...ownProgress });
        }
      }
      current.rows = rows;
      refresh();
    }
  });

  return { stop };
}
