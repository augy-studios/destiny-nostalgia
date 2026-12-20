// A modal that picks one curated info base page, for the question form: the
// info base link ("table:slug", any curated table) and the paid content a
// question needs (a release slug). Choosing from the real rows means a link
// can never point at a page that does not exist.
//
//   pickInfobasePage({ tables, current, title }) -> Promise of
//     { table, slug, name } when a page is chosen, or null when closed.
//
// `tables` is the list of table names it may offer, in order. Rows come from
// infobase.js's infobaseTables(): the saved copy, so it also works offline.

import { escapeHtml, hydrateIcons, openModal, closeModal } from "./ui.js";

const MODAL_ID = "ibPickModal";
const MAX_ROWS = 200; // shown at once; the search narrows the rest

export const TABLE_LABELS = {
  releases: "Releases",
  history: "History",
  lore_timeline: "Lore timeline",
  destinations: "Destinations",
  characters: "Characters",
  classes: "Classes",
  elements: "Elements",
  subclasses: "Subclasses",
  species: "Species",
  factions: "Factions",
  activities: "Activities",
  bosses: "Bosses",
  vendors: "Vendors",
  facts: "Facts",
};

const KIND_LABELS = {
  game: "Game", expansion: "Expansion", dlc: "DLC", season: "Season",
  episode: "Episode", event: "Event", update: "Update", other: "Other",
};

let tablesPromise = null;
function loadTables() {
  tablesPromise ??= import("./infobase.js")
    .then((m) => m.infobaseTables())
    .catch((err) => {
      tablesPromise = null; // try again next time
      throw err;
    });
  return tablesPromise;
}

// The page a ref points at, for showing a chosen link by name. null when the
// tables cannot be loaded or the page is not in them.
export async function findInfobasePage(table, slug) {
  try {
    const rows = (await loadTables())[table] ?? [];
    const row = rows.find((r) => r.slug === slug);
    return row ? { table, slug, name: row.name } : null;
  } catch {
    return null;
  }
}

function ensureModal() {
  let el = document.getElementById(MODAL_ID);
  if (el) return el;
  el = document.createElement("div");
  el.className = "modal-backdrop hidden";
  el.id = MODAL_ID;
  el.innerHTML = `
    <div class="modal glass ib-pick" role="dialog" aria-modal="true" aria-labelledby="ibPickTitle">
      <div class="modal-head">
        <h2 id="ibPickTitle"></h2>
        <button class="icon-btn small" type="button" data-close-modal="${MODAL_ID}" aria-label="Close"><span data-icon="close"></span></button>
      </div>
      <div class="ib-pick-bar">
        <label class="ib-pick-search">
          <span class="visually-hidden">Search</span>
          <span class="ib-pick-search-icon" data-icon="search" aria-hidden="true"></span>
          <input class="field" type="search" data-pick="q" placeholder="Search by name" autocomplete="off">
        </label>
        <label class="ib-pick-table">
          <span class="visually-hidden">Category</span>
          <select class="field" data-pick="table"></select>
        </label>
      </div>
      <p class="muted ib-pick-count" data-pick="count" role="status"></p>
      <ul class="ib-pick-list" data-pick="list"></ul>
    </div>`;
  document.body.appendChild(el);
  hydrateIcons(el);
  return el;
}

function metaOf(table, row) {
  if (table === "releases") {
    const date = typeof row.released_on === "string" ? row.released_on.slice(0, 4) : "";
    return [KIND_LABELS[row.kind] ?? row.kind, row.year_label, date].filter(Boolean).join(" · ");
  }
  return row.summary ?? "";
}

export function pickInfobasePage({ tables, current = null, title = "Choose a page" }) {
  const el = ensureModal();
  const q = el.querySelector('[data-pick="q"]');
  const select = el.querySelector('[data-pick="table"]');
  const list = el.querySelector('[data-pick="list"]');
  const count = el.querySelector('[data-pick="count"]');
  el.querySelector("#ibPickTitle").textContent = title;

  const several = tables.length > 1;
  select.innerHTML =
    (several ? `<option value="">All categories</option>` : "") +
    tables.map((t) => `<option value="${t}">${escapeHtml(TABLE_LABELS[t] ?? t)}</option>`).join("");
  select.parentElement.hidden = !several;
  select.value = several ? (current && tables.includes(current.table) ? current.table : "") : tables[0];
  q.value = "";

  let data = null;

  function render() {
    if (!data) return;
    const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
    const from = select.value ? [select.value] : tables;
    const matches = [];
    for (const table of from) {
      for (const row of data[table] ?? []) {
        const hay = `${row.name ?? ""} ${row.slug ?? ""} ${row.summary ?? ""}`.toLowerCase();
        if (words.every((w) => hay.includes(w))) matches.push([table, row]);
      }
    }
    const shown = matches.slice(0, MAX_ROWS);
    count.textContent = matches.length
      ? matches.length > MAX_ROWS
        ? `Showing ${MAX_ROWS} of ${matches.length}. Search to narrow them down.`
        : `${matches.length} ${matches.length === 1 ? "page" : "pages"}`
      : "Nothing matches that search.";
    list.innerHTML = shown
      .map(([table, row]) => {
        const chosen = current && current.table === table && current.slug === row.slug;
        const meta = metaOf(table, row);
        return `<li><button class="ib-pick-row${chosen ? " chosen" : ""}" type="button" data-table="${escapeHtml(table)}" data-slug="${escapeHtml(row.slug)}" aria-pressed="${chosen}">
          <span class="ib-pick-name">${escapeHtml(row.name)}</span>
          <span class="ib-pick-side">${several && !select.value ? `<span class="badge">${escapeHtml(TABLE_LABELS[table] ?? table)}</span>` : ""}${(row.games ?? [])
            .map((g) => `<span class="badge">${g === "d1" ? "D1" : "D2"}</span>`)
            .join("")}</span>
          ${meta ? `<span class="ib-pick-meta">${escapeHtml(meta)}</span>` : ""}
        </button></li>`;
      })
      .join("");
  }

  return new Promise((resolve) => {
    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      observer.disconnect();
      q.oninput = select.onchange = list.onclick = null;
      resolve(value);
      if (!el.classList.contains("hidden")) closeModal(MODAL_ID);
    };
    // Closed any way at all (the X, the backdrop, Escape): nothing chosen.
    const observer = new MutationObserver(() => el.classList.contains("hidden") && finish(null));
    observer.observe(el, { attributes: true, attributeFilter: ["class"] });

    q.oninput = render;
    select.onchange = render;
    list.onclick = (e) => {
      const btn = e.target.closest(".ib-pick-row");
      if (!btn) return;
      const table = btn.dataset.table;
      const slug = btn.dataset.slug;
      const row = (data?.[table] ?? []).find((r) => r.slug === slug);
      finish({ table, slug, name: row?.name ?? slug });
    };

    list.innerHTML = "";
    count.innerHTML = `<span class="spinner" aria-hidden="true"></span> Loading the info base`;
    openModal(MODAL_ID);
    q.focus();

    loadTables().then(
      (tablesData) => {
        if (done) return;
        data = tablesData;
        render();
        list.querySelector(".chosen")?.scrollIntoView({ block: "nearest" });
      },
      () => {
        if (done) return;
        count.textContent = navigator.onLine
          ? "The info base could not be loaded. Try again in a moment."
          : "You are offline and the info base has not been saved on this device yet. Open the info base once with a connection.";
      },
    );
  });
}
