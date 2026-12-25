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
//
// Co-op games (definition.coop, started with `coop` set) are one team on one
// puzzle that only the host runs; see js/play/coop-core.js. The standings are
// then one "Team" row (host -> all, the same "standings" message), and these
// messages go to the co-op controller that host.js builds:
//   guest -> host   { kind: "intent", seed, action }
//   host -> a guest { kind: "view", seed, seq, view }
//   host -> all     { kind: "clock", seed, t }   and   { kind: "coop-over", seed, result }
//   host -> a guest { kind: "coop-replaced", seed }   a bot took their seat while they were away
// `seed` is then a decoy tag; the real seed never leaves the host.
//
// Fishing (started as the game "fishing") has no score, turns or standings:
// everybody is at the same pond, live. Its messages are in
// js/fishing/party-wire.js, and `seed` is only that trip's name.
//
// Explore (the game "explore") works the same way: everybody floats around the
// same map, live. Its messages are in js/explore/explore-wire.js.

import { escapeHtml, hydrateIcons } from "../ui.js";
import { getGame } from "../games/index.js";
import { pondById } from "../fishing/fish-data.js";
import { createPartyShore } from "../fishing/party-shore.js";
import { mapById } from "../explore/places.js";
import { createPartyWalk } from "../explore/party-walk.js";
import { hasPlayPage, mountPartyGame, turnWord } from "./host.js";

const MAX_SCORE = 100000000;
// The co-op messages only the host sends (see js/play/coop-core.js).
const COOP_KINDS_FROM_HOST = ["view", "clock", "coop-over", "coop-replaced"];
// How often the host sends the standings again, so a guest who was away for a
// moment (or joined the game late) catches up.
const STANDINGS_REPEAT_MILLISECONDS = 5000;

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

// party: { onPartyStart, onPartyMessage, onPartyEnd, sendToParty, sendToPlayer, partyState,
// setPlaying, setFishingPond, setExploreMap }, all from js/party.js
// Returns { stop }, which takes the party game off the screen.
export function attach(element, party) {
  // The game on show: { game, seed, controller, rows: Map, me, isHost, ownProgress },
  // or null when none is. rows holds one standings row per player.
  let current = null;
  // The fishing on show instead: { seed, shore, screen }, or null.
  let fishing = null;
  // Or the exploring on show: { seed, isHost, walk, screen }, or null.
  let exploring = null;
  // Counts the games started, so a game that was replaced while it was still
  // loading can be told apart and thrown away.
  let epoch = 0;
  // The host sends the standings again now and then (see STANDINGS_REPEAT_MILLISECONDS).
  setInterval(() => {
    if (current && current.isHost) {
      party.sendToParty({ kind: "standings", seed: current.seed, rows: rowsSorted().slice(0, 8) });
    }
  }, STANDINGS_REPEAT_MILLISECONDS);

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
    if (current.coop) {
      return teamStandingsHtml(scoreLabel);
    }
    const rows = rowsSorted()
      .map((row, rowIndex) => {
        const isYou = row.pid === current.me;
        let where = progressText(row);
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

  // A co-op game's standings: one row for the whole team.
  function teamStandingsHtml(scoreLabel) {
    const teamRow = current.rows.get("team");
    let where = "Waiting to start";
    let scoreText = "–";
    if (teamRow) {
      where = progressText(teamRow);
      if (hasScore(teamRow)) {
        where = `<span class="badge ok">Finished</span>`;
        scoreText = teamRow.score.toLocaleString();
      }
    }
    return `
      <section class="panel party-standings">
        <h2 class="panel-head">Team <span class="muted">One team, one puzzle. Not ranked</span></h2>
        <div class="table-wrap"><table class="board-table">
          <thead><tr><th>Team</th><th>Progress</th><th class="num">${escapeHtml(scoreLabel)}</th></tr></thead>
          <tbody><tr class="is-you"><td>Everyone in the party</td><td>${where}</td><td class="num"><strong>${scoreText}</strong></td></tr></tbody>
        </table></div>
      </section>`;
  }

  // Redraws the standings table on screen, if there is a game.
  function refresh() {
    if (current && current.controller) {
      current.controller.refreshStandings();
    }
  }

  // Where a row is in its game, such as "Floor 1 of 3". Without the total while that isn't known yet.
  function progressText(row) {
    const word = turnWord(getGame(current.game), true);
    if (!row.of) {
      return `${word} ${row.done + 1}`;
    }
    return `${word} ${Math.min(row.done + 1, row.of)} of ${row.of}`;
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
    // In a co-op game only the host reports, for the whole team.
    if (current.coop) {
      if (current.isHost) {
        current.rows.set("team", { pid: "team", name: "Team", done: progress.done, of: progress.of, score: progress.score });
        broadcast();
      }
      return;
    }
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

  // What host.js needs to run a co-op game on this device: who is who, and
  // how to talk to one guest, to everyone and to the host.
  function coopSetup({ isHost, seed, realSeed, players, me }) {
    return {
      isHost,
      tag: seed,
      realSeed,
      players,
      me,
      sendToPlayer: (pid, message) => {
        return party.sendToPlayer(pid, message);
      },
      broadcast: (message) => {
        return party.sendToParty(message);
      },
      sendToHost: (message) => {
        return party.sendToParty(message);
      },
      // The players still in the party, for noticing a guest who left. Once
      // this device has stopped hosting, nobody else is.
      getPlayerIds: () => {
        const state = party.partyState();
        if (state.role !== "host") {
          return [me];
        }
        return state.players.map((player) => {
          return player.pid;
        });
      },
      // Guest only: whether the host is still there. "here", "lost" while the
      // link is being mended, "cut" once it stopped trying (the lobby's
      // Reconnect button can still bring it back), or "gone" once this device
      // is out of the party.
      hostStatus: () => {
        const state = party.partyState();
        if (state.role !== "guest") {
          return "gone";
        }
        if (state.status === "connected") {
          return "here";
        }
        if (state.status === "connecting") {
          return "lost";
        }
        return "cut";
      },
      // The players who left on purpose (or were removed), so a bot can take
      // their seat at once instead of waiting for them to come back.
      // Once this device has stopped hosting, everyone else has left for good.
      getLeftIds: () => {
        const state = party.partyState();
        if (state.role !== "host") {
          return players.map((player) => {
            return player.pid;
          });
        }
        if (Array.isArray(state.left)) {
          return state.left;
        }
        return [];
      },
    };
  }

  // Who is fishing with this player, in words.
  function fishingWithText(people) {
    const names = [];
    for (const person of people) {
      if (!person.isMe) {
        names.push(person.name);
      }
    }
    if (names.length === 0) {
      return "Waiting for the others";
    }
    if (names.length === 1) {
      return `Fishing with ${names[0]}`;
    }
    return `Fishing with ${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  }

  // The host takes the party fishing.
  async function startFishing({ seed, context, isHost, me }) {
    // The host says it again to somebody who comes back. They may be in the
    // lobby on purpose, so it stays as it is.
    if (fishing !== null && fishing.seed === seed) {
      fishing.shore.sayAll();
      return;
    }
    epoch += 1;
    const thisEpoch = epoch;
    stop();
    const pond = pondById(context.pond);
    if (pond === null) {
      return;
    }
    let botCount = 0;
    if (Number.isInteger(context.bots)) {
      botCount = context.bots;
    }
    party.setPlaying(true);
    element.innerHTML = `
      <div class="party-playbar"><span class="party-fishing-with"><span data-icon="users"></span> <span data-fishing-with role="status"></span></span><button class="btn btn-quiet small" type="button" data-lobby><span data-icon="chevronLeft"></span>Lobby</button></div>
      <div data-fishing><p class="muted"><span class="spinner"></span> Loading Fishing</p></div>`;
    hydrateIcons(element);
    element.querySelector("[data-lobby]").addEventListener("click", lobby);
    const withElement = element.querySelector("[data-fishing-with]");
    let endText = "";
    const shore = createPartyShore({
      isHost,
      me,
      pondId: pond.id,
      botCount,
      send: (data) => {
        return party.sendToParty({ ...data, seed });
      },
      getParty: () => {
        const state = party.partyState();
        // Once this device has stopped hosting, everybody else has gone.
        if (state.role !== "host") {
          return { players: [], left: null };
        }
        return { players: state.players, left: state.left };
      },
      onPeople: (people, pondId) => {
        if (isHost) {
          party.setFishingPond(pondId);
        }
        let text = fishingWithText(people);
        if (endText !== "") {
          text = endText;
        }
        if (withElement.textContent !== text) {
          withElement.textContent = text;
        }
      },
    });
    const thisFishing = {
      seed,
      shore,
      screen: null,
      // The player isn't in the party any more. They can fish on alone.
      end(text) {
        endText = text;
        shore.endParty();
      },
    };
    fishing = thisFishing;
    try {
      const { mountFishing } = await import("../fishing/screen.js");
      const screen = await mountFishing(element.querySelector("[data-fishing]"), {
        routeParts: [],
        isCurrent: () => {
          return thisEpoch === epoch;
        },
        party: { shore, onLobby: lobby },
      });
      if (screen === null) {
        return;
      }
      if (thisEpoch !== epoch) {
        screen.destroy();
        return;
      }
      thisFishing.screen = screen;
    } catch (error) {
      console.warn("party fishing failed:", error);
      if (thisEpoch !== epoch) {
        return;
      }
      stop();
      element.innerHTML = `<div class="banner error" role="alert"><span class="banner-icon" data-icon="alert"></span><span>Fishing wouldn't start on this device. Reload the page to update the site, then join again.</span></div>`;
      hydrateIcons(element);
    }
  }

  // Who is on the map with this player, in words.
  function exploringWithText(people) {
    const names = [];
    for (const person of people) {
      if (!person.isMe) {
        names.push(person.name);
      }
    }
    if (names.length === 0) {
      return "Just you for now. Friends can join any time.";
    }
    if (names.length === 1) {
      return `Exploring with ${names[0]}`;
    }
    return `Exploring with ${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  }

  // The host takes the party exploring. Works as startFishing does.
  async function startExploring({ seed, context, isHost, me }) {
    // The host says it again to somebody who comes back. They may be in the
    // lobby on purpose, so it stays as it is. Somebody who had left the party
    // and joined it again starts anew: their walk was over.
    if (exploring !== null && exploring.seed === seed && !exploring.isOver) {
      exploring.walk.sayAll();
      return;
    }
    epoch += 1;
    const thisEpoch = epoch;
    stop();
    party.setPlaying(true);
    const map = mapById(context.map);
    if (map === null || !map.isOpen) {
      // The host's copy of the site is newer than this one.
      element.innerHTML = `<div class="banner error" role="alert"><span class="banner-icon" data-icon="alert"></span><span>This device doesn't have that place yet. Reload the page to update the site, then rejoin.</span></div>
        <div class="row"><button class="btn" type="button" data-lobby><span data-icon="users"></span>Back to the lobby</button></div>`;
      hydrateIcons(element);
      return;
    }
    element.innerHTML = `
      <div class="party-playbar"><span class="party-fishing-with"><span data-icon="users"></span> <span data-exploring-with role="status"></span></span><button class="btn btn-quiet small" type="button" data-lobby><span data-icon="chevronLeft"></span>Lobby</button></div>
      <div data-exploring><p class="muted"><span class="spinner"></span> Loading Explore</p></div>`;
    hydrateIcons(element);
    element.querySelector("[data-lobby]").addEventListener("click", lobby);
    const withElement = element.querySelector("[data-exploring-with]");
    // Why the party is over for this player, once it is.
    let endText = "";

    // Shows who is there, or that the party is over.
    function showPeople(people) {
      let text = exploringWithText(people);
      if (endText !== "") {
        text = endText;
      }
      if (withElement.textContent !== text) {
        withElement.textContent = text;
      }
    }

    const walk = createPartyWalk({
      isHost,
      me,
      mapId: map.id,
      send: (data) => {
        return party.sendToParty({ ...data, seed });
      },
      getParty: () => {
        const state = party.partyState();
        // Once this device has stopped hosting, everybody else has gone.
        if (state.role !== "host") {
          return { players: [], left: null };
        }
        return { players: state.players, left: state.left };
      },
      onPeople: (people, mapId) => {
        if (isHost) {
          party.setExploreMap(mapId);
        }
        showPeople(people);
      },
    });
    const thisExploring = {
      seed,
      isHost,
      walk,
      screen: null,
      isOver: false,
      // The player isn't in the party any more. They can look around on their own.
      end(text) {
        endText = text;
        thisExploring.isOver = true;
        walk.endParty();
        showPeople([]);
      },
    };
    exploring = thisExploring;
    showPeople([]);
    try {
      const { mountExplore } = await import("../explore/screen.js");
      const screen = await mountExplore(element.querySelector("[data-exploring]"), {
        routeParts: [],
        isCurrent: () => {
          return thisEpoch === epoch;
        },
        party: { walk, onLobby: lobby },
      });
      if (screen === null) {
        return;
      }
      if (thisEpoch !== epoch) {
        screen.destroy();
        return;
      }
      thisExploring.screen = screen;
    } catch (error) {
      console.warn("party explore failed:", error);
      if (thisEpoch !== epoch) {
        return;
      }
      stop();
      element.innerHTML = `<div class="banner error" role="alert"><span class="banner-icon" data-icon="alert"></span><span>Explore wouldn't start on this device. Reload the page to update the site, then join again.</span></div>
        <div class="row"><button class="btn" type="button" data-lobby><span data-icon="users"></span>Back to the lobby</button></div>`;
      hydrateIcons(element);
    }
  }

  // Takes the party game down and empties the element. nextGame is the id of the
  // game that starts next, or null.
  function stop(nextGame = null) {
    if (fishing !== null) {
      if (fishing.screen !== null) {
        fishing.screen.destroy();
      }
      fishing.shore.stop();
      fishing = null;
    }
    if (exploring !== null) {
      if (exploring.screen !== null) {
        exploring.screen.destroy();
      }
      exploring.walk.stop();
      exploring = null;
    }
    if (current && current.controller) {
      current.controller.destroy({ isSameGameNext: current.game === nextGame });
    }
    current = null;
    element.innerHTML = "";
  }

  // Goes back to the lobby.
  function lobby() {
    party.setPlaying(false);
  }

  // Any "Lobby" button of a party game. Heard here rather than on the buttons,
  // because the page is drawn again as the game loads, begins and ends. Fishing
  // and Explore listen to their own.
  element.addEventListener("click", (event) => {
    if (fishing === null && exploring === null && event.target instanceof Element && event.target.closest("[data-lobby]") !== null) {
      lobby();
    }
  });

  // The host has started a game: set up the standings and mount the game.
  party.onPartyStart(async ({ game, seed, context, players, isHost, me, coop = false, realSeed = null }) => {
    if (game === "fishing") {
      await startFishing({ seed, context, isHost, me });
      return;
    }
    if (game === "explore") {
      await startExploring({ seed, context, isHost, me });
      return;
    }
    epoch += 1;
    const thisEpoch = epoch;
    stop(game);
    party.setPlaying(true);
    const definition = getGame(game);
    if (!definition || !hasPlayPage(game)) {
      element.innerHTML = `<div class="banner error" role="alert"><span class="banner-icon" data-icon="alert"></span><span>This device doesn't have that game yet. Reload the page to update the site, then rejoin.</span></div>
        <div class="row"><button class="btn" type="button" data-lobby><span data-icon="users"></span>Back to the lobby</button></div>`;
      hydrateIcons(element);
      return;
    }
    // A co-op game is only possible when the game has a co-op side.
    const isCoop = coop === true && Boolean(definition.coop);
    // The standings rows: one per player, or in co-op one for the whole team.
    let startRows = new Map(
      players.map((player) => {
        return [player.pid, { pid: player.pid, name: player.name, done: 0, of: 0, score: null }];
      }),
    );
    if (isCoop) {
      startRows = new Map([["team", { pid: "team", name: "Team", done: 0, of: 0, score: null }]]);
    }
    current = {
      game,
      seed,
      me,
      isHost,
      coop: isCoop,
      // Co-op messages that arrive before the game has finished loading.
      waiting: [],
      ownProgress: null,
      controller: null,
      rows: startRows,
    };
    let gameKindText = "Party game";
    if (isCoop) {
      gameKindText = "Co-op party game";
    }
    // The game's name as the lobby lists it ("Verity: Dissect", "Oracles: Ranked").
    let gameName = definition.title;
    if (definition.variants && definition.variantLabel && !definition.pageTitle) {
      gameName = `${definition.title}: ${definition.variantLabel}`;
    }
    const top = `<div class="party-playbar"><span><span data-icon="users"></span> ${gameKindText}: <strong>${escapeHtml(gameName)}</strong></span><button class="btn btn-quiet small" type="button" data-lobby><span data-icon="chevronLeft"></span>Lobby</button></div>`;
    try {
      let coopOptions = null;
      if (isCoop) {
        coopOptions = coopSetup({ isHost, seed, realSeed, players, me });
      }
      const controller = await mountPartyGame(element, definition, { seed, context, top, onProgress, standingsHtml, onLobby: lobby, coop: coopOptions });
      if (thisEpoch !== epoch) {
        // Another game has started meanwhile, or none.
        return controller.destroy({ isSameGameNext: current !== null && current.game === game });
      }
      current.controller = controller;
      // The standings on the page are from before the game had told how long it is.
      refresh();
      // Hand over what arrived while the game was loading.
      const waitingMessages = current.waiting;
      current.waiting = [];
      for (const waitingMessage of waitingMessages) {
        controller.onCoopMessage(waitingMessage.from, waitingMessage.data);
      }
    } catch (error) {
      console.warn("party game failed:", error);
      element.innerHTML = `<div class="banner error" role="alert"><span class="banner-icon" data-icon="alert"></span><span>That game wouldn't start on this device. Reload the page to update the site, then join again.</span></div>`;
      hydrateIcons(element);
    }
  });

  // A co-op message: intents go (only) to the host, from a guest; views, the
  // clock and the result go (only) to a guest, from the host. The standings
  // use the same message as a race. A message that comes before the game has
  // loaded waits (a short list) until it has.
  function routeCoopMessage(from, data) {
    const isForHost = current.isHost && data.kind === "intent" && from !== "host";
    const isFromHost = !current.isHost && from === "host" && COOP_KINDS_FROM_HOST.includes(data.kind);
    if (!isForHost && !isFromHost) {
      return;
    }
    if (current.controller) {
      current.controller.onCoopMessage(from, data);
      return;
    }
    if (current.waiting.length < 50) {
      current.waiting.push({ from, data });
    }
  }

  // Messages from other devices: the host collects guests' progress; guests
  // take the host's standings. Anything for a different seed is ignored.
  party.onPartyEnd((text) => {
    if (fishing !== null) {
      fishing.end(text);
    }
    if (exploring !== null) {
      exploring.end(text);
    }
  });

  party.onPartyMessage(({ from, data }) => {
    if (fishing !== null) {
      if (data.seed === fishing.seed) {
        fishing.shore.hear(from, data);
      }
      return;
    }
    if (exploring !== null) {
      if (data.seed === exploring.seed) {
        // The host hears its guests, and guests hear only the host.
        if (exploring.isHost && from !== "host") {
          exploring.walk.onGuestMessage(from, data);
        } else if (!exploring.isHost && from === "host") {
          exploring.walk.onHostMessage(data);
        }
      }
      return;
    }
    if (!current || data.seed !== current.seed) {
      return;
    }
    if (current.coop && data.kind !== "standings") {
      routeCoopMessage(from, data);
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
