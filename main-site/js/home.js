// The home view. The site is for playing fan-made Destiny trivia, so it leads
// with the games: a nostalgic hero, a band with the games from the registry
// (or word that they are being built), then what you can do today, with the
// info base last as the place to brush up. Lore of the day and the info base
// counts fill in after the page is up.

import { hydrateIcons, escapeHtml } from "./ui.js";
import { navigate } from "./router.js";
import { listGames } from "./games/index.js";

const BUNGIE_PATH = /^\/[\w\-./%]+$/;

const CARDS = [
  { href: "/party", icon: "users", title: "Play together", text: "Host a room and share a code, a link or a QR code so friends on the same network can join you." },
  { href: "/boards", icon: "trophy", title: "Leaderboards", text: "Ranked games are checked by the server, so every score on the boards was really played." },
  { href: "/account", icon: "user", title: "Write questions", text: "Make an account and add your own trivia. Approved questions turn up in the games." },
  { href: "/infobase", icon: "book", title: "Brush up", text: "Lore, weapons, armour, vendors and places from Destiny 1 and 2, straight from Bungie's game files." },
];

const COUNT_LABELS = [
  ["items", "Items"],
  ["lore", "Lore"],
  ["activities", "Activities"],
  ["vendors", "Vendors"],
  ["places", "Places"],
  ["destinations", "Destinations"],
];

const fmt = (n) => Number(n).toLocaleString("en");

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

function dayNumber() {
  const d = new Date();
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}

export function mount(el) {
  const games = listGames();
  el.innerHTML = `
    <div class="home">
      <section class="home-hero" aria-labelledby="homeTitle">
        <div class="home-hero-body">
          <p class="section-label home-kicker">Fan-made Destiny trivia</p>
          <h2 class="page-title home-title" id="homeTitle">How much Destiny do you remember?</h2>
          <p class="page-sub home-lede">Quizzes and trivia about Destiny 1 and 2, from the Tower to the Corridors of Time. Play on your own, or host a party and play with friends.</p>
          <div class="home-actions">
            <a class="btn btn-primary home-chip" href="/party"><span data-icon="users"></span><span>Host a party</span></a>
            <a class="btn btn-quiet home-chip" href="/boards"><span data-icon="trophy"></span><span>Leaderboards</span></a>
          </div>
        </div>
        <img class="home-ghost" src="/images/ghost.png" alt="" width="280" height="280" />
      </section>

      <div class="home-band">
        ${games.length
          ? `<p>${games.length === 1 ? "One game" : `${games.length} games`} to play.</p>
        <div class="home-games">${games
          .map((g) => `<a class="btn btn-outline home-chip" href="/games/${escapeHtml(g.id)}"><span>${escapeHtml(g.title)}</span><span data-icon="chevronRight"></span></a>`)
          .join("")}</div>`
          : `<p>The first games are being built. Write a question now and it could turn up in one.</p>
        <a class="btn btn-outline home-chip" href="/account"><span>Write a question</span><span data-icon="chevronRight"></span></a>`}
      </div>

      <div class="home-index">
        <div class="home-features">
          ${CARDS.map(
            (c) => `
          <a class="home-feature home-chip" href="${c.href}">
            <span class="home-feature-icon" data-icon="${c.icon}"></span>
            <span class="home-feature-title">${c.title}</span>
            <span class="home-feature-text">${c.text}</span>
          </a>`
          ).join("")}
        </div>
        <div class="home-about">
          <h3 class="page-title home-about-title">Destiny Corridors</h3>
          <p>A place to get nostalgic about Destiny. Fan-made quizzes and trivia games test how well you remember both games, their worlds, their weapons and their stories.</p>
          <p>It is a non-commercial fan project, made by a player and not affiliated with Bungie. Flavour Text is the first game out, with more on their way. You can also write questions and read up in the info base.</p>
        </div>
      </div>

      <div class="home-live" id="homeLive">
        <header class="page-head home-live-head"><h3 class="page-title home-live-title">Today in the archive</h3></header>
        <div class="home-live-grid">
          <section class="home-block">
            <h4 class="section-label home-label-lore">Lore of the day</h4>
            <div id="homeLore">
              <span class="home-skel" style="width:55%"></span>
              <span class="home-skel"></span><span class="home-skel"></span><span class="home-skel" style="width:80%"></span>
            </div>
          </section>
          <section class="home-block">
            <h4 class="section-label home-label-infobase">In the info base</h4>
            <div id="homeStats">
              <div class="home-stats">${COUNT_LABELS.map(() => `<span class="home-skel home-skel-stat"></span>`).join("")}</div>
            </div>
          </section>
        </div>
      </div>
    </div>`;
  hydrateIcons(el);

  el.querySelectorAll(".home-chip").forEach((a) =>
    a.addEventListener("click", (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      navigate(a.getAttribute("href"));
    })
  );

  loadLive(el);
}

async function loadLive(el) {
  const live = el.querySelector("#homeLive");
  const [stats, lore] = await Promise.allSettled([loadStats(el), loadLore(el)]);
  if (stats.status === "rejected" && lore.status === "rejected") live.hidden = true;
}

async function loadStats(el) {
  const slot = el.querySelector("#homeStats");
  try {
    const { counts } = await getJson("/api/infobase?bungie=all&counts=1");
    const total = Object.values(counts ?? {}).reduce((a, b) => a + (Number(b) || 0), 0);
    if (!total) throw new Error("empty");
    slot.innerHTML = `<div class="home-stats">${COUNT_LABELS.filter(([k]) => counts[k])
      .map(
        ([k, label]) =>
          `<a class="home-stat" href="/infobase/bungie/${k}"><span class="home-stat-n">${fmt(counts[k])}</span><span class="home-stat-l">${label}</span></a>`
      )
      .join("")}</div>`;
    slot.querySelectorAll("a").forEach((a) =>
      a.addEventListener("click", (e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        navigate(a.getAttribute("href"));
      })
    );
  } catch (err) {
    slot.innerHTML = `<p class="muted">Counts aren't available right now.</p>`;
    throw err;
  }
}

async function loadLore(el) {
  const slot = el.querySelector("#homeLore");
  try {
    const size = 10;
    const first = await getJson(`/api/infobase?bungie=lore&game=all&size=${size}&page=0`);
    const total = Number(first.total) || 0;
    if (!total) throw new Error("empty");
    const idx = dayNumber() % total;
    const page = Math.floor(idx / size);
    const data = page === 0 ? first : await getJson(`/api/infobase?bungie=lore&game=all&size=${size}&page=${page}`);
    const row = data.rows?.[idx - page * size];
    if (!row) throw new Error("missing");
    const path = `/infobase/bungie/lore/${row.game}-lore-${row.hash}`;
    const img = typeof row.icon === "string" && BUNGIE_PATH.test(row.icon)
      ? `<img class="home-lore-img" src="https://www.bungie.net${escapeHtml(row.icon)}" alt="" referrerpolicy="no-referrer" loading="lazy" onerror="this.remove()">`
      : "";
    slot.innerHTML = `
      <div class="home-lore-head">${img}<h4 class="home-lore-name">${escapeHtml(row.name)}</h4><span class="badge">${row.game === "d1" ? "D1" : "D2"}</span></div>
      ${row.description ? `<p class="home-lore-text">${escapeHtml(row.description)}</p>` : ""}
      <a class="btn btn-outline home-lore-go" href="${path}"><span>Read it</span><span data-icon="chevronRight"></span></a>`;
    slot.querySelector("a").addEventListener("click", (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      navigate(path);
    });
    hydrateIcons(slot);
  } catch (err) {
    slot.innerHTML = `<p class="muted">Today's lore isn't available right now.</p>`;
    throw err;
  }
}

export function show() {}
