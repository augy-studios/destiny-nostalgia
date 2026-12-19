// The home view: what the site is, and where to go. Cards are plain links to
// each view's path, which js/router.js turns into a view switch.

import { hydrateIcons } from "./ui.js";

const CARDS = [
  {
    hash: "infobase",
    icon: "book",
    title: "Info base",
    text: "Lore, places, characters and history for Destiny 1 and Destiny 2, all in one place.",
  },
  {
    hash: "boards",
    icon: "trophy",
    title: "Leaderboards",
    text: "See who has the best scores once games arrive.",
  },
  {
    hash: "party",
    icon: "users",
    title: "Play together",
    text: "Start a room and share a code or a link with friends on the same network.",
  },
  {
    hash: "account",
    icon: "user",
    title: "Write questions",
    text: "Make an account and add trivia questions for the games to come.",
  },
];

export function mount(el) {
  el.innerHTML = `
    <div class="stack">
      <section class="card glass hero">
        <p class="section-label">Welcome</p>
        <h2>Destiny Corridors Trivia</h2>
        <p>
          A fan trivia site for Destiny 1 and Destiny 2. Look things up in the info base,
          then test what you know when the games open.
        </p>
        <div class="banner" role="note">
          <span class="banner-icon" data-icon="info"></span>
          <span>Games are on their way. For now you can read up, write questions and set up a party.</span>
        </div>
      </section>

      <div class="grid-2">
        ${CARDS.map(
          (c) => `
          <a class="card glass link-card" href="/${c.hash}">
            <span class="card-icon" data-icon="${c.icon}"></span>
            <span class="link-card-title">${c.title}</span>
            <span class="muted">${c.text}</span>
            <span class="link-card-go" data-icon="chevronRight"></span>
          </a>`
        ).join("")}
      </div>
    </div>`;
  hydrateIcons(el);
}

export function show() {}
