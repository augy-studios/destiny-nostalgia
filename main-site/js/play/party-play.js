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
const cleanInt = (v, max) => (Number.isInteger(v) && v >= 0 && v <= max ? v : null);

// party: { onPartyStart, onPartyMessage, sendToParty, partyState, setPlaying }
export function attach(el, party) {
  let current = null; // { game, seed, ctl, rows: Map, me, isHost, mine }
  let epoch = 0;

  const rowsSorted = () =>
    [...current.rows.values()].sort(
      (a, b) =>
        (b.score != null) - (a.score != null) ||
        (b.score ?? 0) - (a.score ?? 0) ||
        b.done - a.done ||
        a.name.localeCompare(b.name),
    );

  function standingsHtml() {
    if (!current) return "";
    const rows = rowsSorted()
      .map((r, i) => {
        const you = r.pid === current.me;
        const where = r.score != null ? `<span class="badge ok">Finished</span>` : `${turnWord(getGame(current.game), true)} ${Math.min(r.done + 1, r.of || 1)} of ${r.of || "?"}`;
        return `<tr class="${you ? "is-you" : ""}"><td>${r.score != null ? i + 1 : ""}</td><td>${escapeHtml(r.name)}${you ? ' <span class="muted">(you)</span>' : ""}</td><td>${where}</td><td class="num"><strong>${r.score != null ? r.score.toLocaleString() : "–"}</strong></td></tr>`;
      })
      .join("");
    return `
      <section class="panel party-standings">
        <h2 class="panel-head">Party standings <span class="muted">Unverified, never ranked</span></h2>
        <div class="table-wrap"><table class="board-table">
          <thead><tr><th>#</th><th>Player</th><th>Progress</th><th class="num">Score</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
      </section>`;
  }

  const refresh = () => current?.ctl?.refreshStandings();

  function broadcast() {
    if (!current?.isHost) return;
    party.sendToParty({ kind: "standings", seed: current.seed, rows: rowsSorted().slice(0, 8) });
    refresh();
  }

  function onProgress(p) {
    if (!current) return;
    current.mine = p;
    const row = current.rows.get(current.me);
    if (row) Object.assign(row, { done: p.done, of: p.of, score: p.score });
    if (current.isHost) broadcast();
    else {
      party.sendToParty({ kind: "progress", seed: current.seed, ...p });
      refresh();
    }
  }

  function stop() {
    current?.ctl?.destroy();
    current = null;
    el.innerHTML = "";
  }

  function lobby() {
    party.setPlaying(false);
  }

  party.onPartyStart(async ({ game, seed, context, players, isHost, me }) => {
    const mine = ++epoch;
    stop();
    party.setPlaying(true);
    const def = getGame(game);
    if (!def || !hasPlayPage(game)) {
      el.innerHTML = `<div class="banner error" role="alert"><span class="banner-icon" data-icon="alert"></span><span>This device does not have that game. Reload the page to update the site, then rejoin.</span></div>
        <div class="row"><button class="btn" type="button" data-lobby><span data-icon="users"></span>Back to the lobby</button></div>`;
      hydrateIcons(el);
      el.querySelector("[data-lobby]").addEventListener("click", lobby);
      return;
    }
    current = {
      game,
      seed,
      me,
      isHost,
      mine: null,
      ctl: null,
      rows: new Map(players.map((p) => [p.pid, { pid: p.pid, name: p.name, done: 0, of: 0, score: null }])),
    };
    const top = `<div class="party-playbar"><span><span data-icon="users"></span> Party game: <strong>${escapeHtml(def.title)}</strong></span><button class="btn btn-quiet small" type="button" data-lobby><span data-icon="chevronLeft"></span>Lobby</button></div>`;
    try {
      const ctl = await mountPartyGame(el, def, { seed, context, top, onProgress, standingsHtml, onLobby: lobby });
      if (mine !== epoch) return ctl.destroy();
      current.ctl = ctl;
      el.querySelector("[data-lobby]")?.addEventListener("click", lobby);
    } catch (err) {
      console.warn("party game failed:", err);
      el.innerHTML = `<div class="banner error" role="alert"><span class="banner-icon" data-icon="alert"></span><span>That game could not start on this device. Reload the page to update the site, then join again.</span></div>`;
      hydrateIcons(el);
    }
  });

  party.onPartyMessage(({ from, data }) => {
    if (!current || data.seed !== current.seed) return;
    if (current.isHost && data.kind === "progress") {
      const row = current.rows.get(from) ?? null;
      const roster = party.partyState().players.find((p) => p.pid === from);
      if (!roster) return;
      const of = cleanInt(data.of, 100);
      const done = cleanInt(data.done, of ?? 0);
      const score = data.score === null ? null : cleanInt(data.score, MAX_SCORE);
      if (of == null || done == null || (data.score !== null && score == null)) return;
      current.rows.set(from, { ...(row ?? {}), pid: from, name: roster.name, done, of, score: done === of ? score : null });
      broadcast();
    } else if (!current.isHost && data.kind === "standings" && from === "host" && Array.isArray(data.rows)) {
      const rows = new Map();
      for (const r of data.rows.slice(0, 8)) {
        const of = cleanInt(r?.of, 100);
        const done = cleanInt(r?.done, of ?? 0);
        const name = typeof r?.name === "string" ? r.name.slice(0, 24) : "";
        if (typeof r?.pid !== "string" || !name || of == null || done == null) continue;
        rows.set(r.pid, { pid: r.pid, name, done, of, score: r.score == null ? null : cleanInt(r.score, MAX_SCORE) });
      }
      // The host may not have heard this device yet: keep our own count.
      const mine = current.mine;
      if (mine && rows.has(current.me)) {
        const row = rows.get(current.me);
        if (row.done < mine.done || (mine.score != null && row.score == null)) {
          Object.assign(row, mine);
          party.sendToParty({ kind: "progress", seed: current.seed, ...mine });
        }
      }
      current.rows = rows;
      refresh();
    }
  });

  return { stop };
}
