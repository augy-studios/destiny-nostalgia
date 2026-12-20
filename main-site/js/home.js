// The home view: a search hero, the four places to go, and a live strip
// (lore of the day, info base counts) that fills in after the page is up.

import { hydrateIcons, escapeHtml } from "./ui.js";
import { navigate } from "./router.js";

const BUNGIE_PATH = /^\/[\w\-./%]+$/;

const CHIPS = [
  ["Lore", "/infobase/bungie/lore"],
  ["Weapons", "/infobase/weapons"],
  ["Armour", "/infobase/armor"],
  ["Vendors", "/infobase/bungie/vendors"],
  ["Activities", "/infobase/bungie/activities"],
  ["Places", "/infobase/bungie/places"],
];

const CARDS = [
  { href: "/infobase", icon: "book", title: "Info base", text: "Look up lore, items, places and characters from Destiny 1 and 2." },
  { href: "/boards", icon: "trophy", title: "Leaderboards", text: "Check how you stack up once the games open." },
  { href: "/party", icon: "users", title: "Play together", text: "Start a room and share a code or link so friends can join you." },
  { href: "/account", icon: "user", title: "Write questions", text: "Make an account and add trivia questions for the games to come." },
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
  const wall = Array.from({ length: 7 }, () => `<span>Destiny Corridors \u00a0 Destiny Corridors \u00a0 Destiny Corridors \u00a0 Destiny Corridors</span>`).join("");
  el.innerHTML = `
    <div class="home">
      <section class="home-hero" aria-labelledby="homeTitle">
        <div class="home-wall" aria-hidden="true">${wall}</div>
        <div class="home-hero-body">
          <img class="home-ghost" src="/DCT-192.png" alt="" width="96" height="96" />
          <p class="flavour">Archive link established. Clearance: Guardian.</p>
          <h2 class="page-title home-title" id="homeTitle">Everything Destiny, in one place</h2>
          <p class="page-sub home-lede">A fan-made info base for both games, with trivia games on their way.</p>
          <form class="home-search" role="search" id="homeSearch">
            <input id="homeSearchInput" type="search" autocomplete="off" aria-label="Search the info base"
              placeholder="Search lore, items and places" />
            <button class="btn btn-primary" type="submit"><span data-icon="search"></span><span>Search</span></button>
          </form>
          <div class="home-chips">
            ${CHIPS.map(([label, path]) => `<a class="home-chip" href="${path}">${label}</a>`).join("")}
          </div>
        </div>
      </section>

      <div class="home-strip">
        <p>Look up lore, weapons, vendors and places from both games.</p>
        <a class="btn btn-outline home-chip" href="/infobase"><span>Open the info base</span><span data-icon="chevronRight"></span></a>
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
          <p>A place to look things up and, soon, to play. It gathers the lore, weapons, armour, vendors and places of Destiny 1 and 2 into one searchable info base.</p>
          <p>It is a non-commercial fan project, made by players and not affiliated with Bungie. Trivia games are on their way; for now you can read up, write questions and set up a party.</p>
        </div>
      </div>

      <div class="home-live" id="homeLive">
        <header class="page-head home-live-head"><h3 class="page-title home-live-title">Today in the archive</h3></header>
        <div class="home-live-grid">
          <section class="home-block">
            <h4 class="section-label">Lore of the day</h4>
            <div id="homeLore">
              <span class="home-skel" style="width:55%"></span>
              <span class="home-skel"></span><span class="home-skel"></span><span class="home-skel" style="width:80%"></span>
            </div>
          </section>
          <section class="home-block">
            <h4 class="section-label">In the info base</h4>
            <div id="homeStats">
              <div class="home-stats">${COUNT_LABELS.map(() => `<span class="home-skel home-skel-stat"></span>`).join("")}</div>
            </div>
          </section>
        </div>
      </div>
    </div>`;
  hydrateIcons(el);

  el.querySelector("#homeSearch").addEventListener("submit", (e) => {
    e.preventDefault();
    const text = el.querySelector("#homeSearchInput").value.trim();
    const top = document.getElementById("topSearchInput");
    const form = document.getElementById("topSearch");
    if (!text) return el.querySelector("#homeSearchInput").focus();
    if (top && form) {
      top.value = text;
      form.requestSubmit();
    }
    return undefined;
  });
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
    const input = el.querySelector("#homeSearchInput");
    input.placeholder = `Search ${fmt(total)} entries`;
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
