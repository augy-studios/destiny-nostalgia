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

// The info base tables, loaded once and then kept. Holds the pending promise
// so that two callers asking at the same time share one load.
let tablesPromise = null;

// Loads the info base tables (from infobase.js, which keeps a saved copy so
// this also works offline). If loading fails the cached promise is cleared
// so the next call tries again, and the error is passed on to the caller.
function loadTables() {
  if (tablesPromise === null || tablesPromise === undefined) {
    tablesPromise = import("./infobase.js")
      .then((infobaseModule) => {
        return infobaseModule.infobaseTables();
      })
      .catch((error) => {
        tablesPromise = null; // try again next time
        throw error;
      });
  }
  return tablesPromise;
}

// The display label for a table name, or the table name itself when there
// is no label for it.
function labelForTable(table) {
  const label = TABLE_LABELS[table];
  if (label === null || label === undefined) {
    return table;
  }
  return label;
}

// The page a ref points at, for showing a chosen link by name. null when the
// tables cannot be loaded or the page is not in them.
export async function findInfobasePage(table, slug) {
  try {
    const tablesData = await loadTables();
    let rows = tablesData[table];
    if (rows === null || rows === undefined) {
      rows = [];
    }
    const row = rows.find((candidate) => {
      return candidate.slug === slug;
    });
    if (row) {
      return { table, slug, name: row.name };
    }
    return null;
  } catch {
    return null;
  }
}

// Builds the picker modal the first time it is needed and adds it to the
// page. On later calls it returns the modal that already exists.
function ensureModal() {
  let modalElement = document.getElementById(MODAL_ID);
  if (modalElement) {
    return modalElement;
  }
  modalElement = document.createElement("div");
  modalElement.className = "modal-backdrop hidden";
  modalElement.id = MODAL_ID;
  modalElement.innerHTML = `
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
  document.body.appendChild(modalElement);
  hydrateIcons(modalElement);
  return modalElement;
}

// The small grey line shown under a page name in the list. For releases it
// is the kind, the year label and the release year; for other tables it is
// the page summary (or nothing).
function metaOf(table, row) {
  if (table === "releases") {
    let date = "";
    if (typeof row.released_on === "string") {
      date = row.released_on.slice(0, 4);
    }
    let kindLabel = KIND_LABELS[row.kind];
    if (kindLabel === null || kindLabel === undefined) {
      kindLabel = row.kind;
    }
    return [kindLabel, row.year_label, date].filter(Boolean).join(" · ");
  }
  if (row.summary === null || row.summary === undefined) {
    return "";
  }
  return row.summary;
}

// Opens the picker and returns a promise. The promise resolves with
// { table, slug, name } when the person chooses a page, or with null when
// the modal is closed in any other way. `tables` is the list of table names
// to offer, `current` is the page chosen so far (shown highlighted), and
// `title` is the heading of the modal.
export function pickInfobasePage({ tables, current = null, title = "Choose a page" }) {
  const modalElement = ensureModal();
  const searchInput = modalElement.querySelector('[data-pick="q"]');
  const tableSelect = modalElement.querySelector('[data-pick="table"]');
  const pageList = modalElement.querySelector('[data-pick="list"]');
  const countLine = modalElement.querySelector('[data-pick="count"]');
  modalElement.querySelector("#ibPickTitle").textContent = title;

  const hasSeveralTables = tables.length > 1;
  let allCategoriesOption = "";
  if (hasSeveralTables) {
    allCategoriesOption = `<option value="">All categories</option>`;
  }
  const tableOptions = tables
    .map((table) => {
      return `<option value="${table}">${escapeHtml(labelForTable(table))}</option>`;
    })
    .join("");
  tableSelect.innerHTML = allCategoriesOption + tableOptions;
  tableSelect.parentElement.hidden = !hasSeveralTables;
  if (hasSeveralTables) {
    if (current && tables.includes(current.table)) {
      tableSelect.value = current.table;
    } else {
      tableSelect.value = "";
    }
  } else {
    tableSelect.value = tables[0];
  }
  searchInput.value = "";

  // The info base tables, filled in once they have loaded.
  let tablesData = null;

  // Redraws the list of pages to match the search words and the chosen
  // category, and updates the count line above it.
  function render() {
    if (!tablesData) {
      return;
    }
    const searchWords = searchInput.value.toLowerCase().split(/\s+/).filter(Boolean);
    let tablesToSearch = tables;
    if (tableSelect.value) {
      tablesToSearch = [tableSelect.value];
    }
    const matches = [];
    for (const table of tablesToSearch) {
      let tableRows = tablesData[table];
      if (tableRows === null || tableRows === undefined) {
        tableRows = [];
      }
      for (const row of tableRows) {
        let rowName = row.name;
        if (rowName === null || rowName === undefined) {
          rowName = "";
        }
        let rowSlug = row.slug;
        if (rowSlug === null || rowSlug === undefined) {
          rowSlug = "";
        }
        let rowSummary = row.summary;
        if (rowSummary === null || rowSummary === undefined) {
          rowSummary = "";
        }
        const searchableText = `${rowName} ${rowSlug} ${rowSummary}`.toLowerCase();
        const matchesEveryWord = searchWords.every((searchWord) => {
          return searchableText.includes(searchWord);
        });
        if (matchesEveryWord) {
          matches.push([table, row]);
        }
      }
    }
    const shownMatches = matches.slice(0, MAX_ROWS);
    if (matches.length) {
      if (matches.length > MAX_ROWS) {
        countLine.textContent = `Showing ${MAX_ROWS} of ${matches.length}. Search to narrow them down.`;
      } else {
        let pageWord = "pages";
        if (matches.length === 1) {
          pageWord = "page";
        }
        countLine.textContent = `${matches.length} ${pageWord}`;
      }
    } else {
      countLine.textContent = "Nothing matches that search.";
    }
    pageList.innerHTML = shownMatches
      .map(([table, row]) => {
        // True when this row is the page chosen so far. When there is no
        // current page this stays as that empty value, because the markup
        // below has always printed it as the aria-pressed text.
        let chosen = current;
        if (current) {
          chosen = current.table === table && current.slug === row.slug;
        }
        let chosenClass = "";
        if (chosen) {
          chosenClass = " chosen";
        }
        const meta = metaOf(table, row);
        let tableBadge = "";
        if (hasSeveralTables && !tableSelect.value) {
          tableBadge = `<span class="badge">${escapeHtml(labelForTable(table))}</span>`;
        }
        let rowGames = row.games;
        if (rowGames === null || rowGames === undefined) {
          rowGames = [];
        }
        const gameBadges = rowGames
          .map((game) => {
            let gameLabel = "D2";
            if (game === "d1") {
              gameLabel = "D1";
            }
            return `<span class="badge">${gameLabel}</span>`;
          })
          .join("");
        let metaLine = "";
        if (meta) {
          metaLine = `<span class="ib-pick-meta">${escapeHtml(meta)}</span>`;
        }
        return `<li><button class="ib-pick-row${chosenClass}" type="button" data-table="${escapeHtml(table)}" data-slug="${escapeHtml(row.slug)}" aria-pressed="${chosen}">
          <span class="ib-pick-name">${escapeHtml(row.name)}</span>
          <span class="ib-pick-side">${tableBadge}${gameBadges}</span>
          ${metaLine}
        </button></li>`;
      })
      .join("");
  }

  return new Promise((resolve) => {
    let isFinished = false;

    // Ends the picking: stops watching the modal, removes the handlers,
    // hands the result to the caller and closes the modal if still open.
    // Only the first call does anything.
    const finish = (result) => {
      if (isFinished) {
        return;
      }
      isFinished = true;
      observer.disconnect();
      searchInput.oninput = null;
      tableSelect.onchange = null;
      pageList.onclick = null;
      resolve(result);
      if (!modalElement.classList.contains("hidden")) {
        closeModal(MODAL_ID);
      }
    };
    // Closed any way at all (the X, the backdrop, Escape): nothing chosen.
    const observer = new MutationObserver(() => {
      if (modalElement.classList.contains("hidden")) {
        finish(null);
      }
    });
    observer.observe(modalElement, { attributes: true, attributeFilter: ["class"] });

    searchInput.oninput = render;
    tableSelect.onchange = render;
    pageList.onclick = (event) => {
      const rowButton = event.target.closest(".ib-pick-row");
      if (!rowButton) {
        return;
      }
      const table = rowButton.dataset.table;
      const slug = rowButton.dataset.slug;
      let tableRows = [];
      if (tablesData !== null && tablesData !== undefined) {
        tableRows = tablesData[table];
        if (tableRows === null || tableRows === undefined) {
          tableRows = [];
        }
      }
      const row = tableRows.find((candidate) => {
        return candidate.slug === slug;
      });
      let name = slug;
      if (row !== null && row !== undefined) {
        if (row.name !== null && row.name !== undefined) {
          name = row.name;
        }
      }
      finish({ table, slug, name });
    };

    pageList.innerHTML = "";
    countLine.innerHTML = `<span class="spinner" aria-hidden="true"></span> Loading the info base`;
    openModal(MODAL_ID);
    searchInput.focus();

    loadTables().then(
      (loadedTables) => {
        if (isFinished) {
          return;
        }
        tablesData = loadedTables;
        render();
        const chosenRow = pageList.querySelector(".chosen");
        if (chosenRow !== null) {
          chosenRow.scrollIntoView({ block: "nearest" });
        }
      },
      () => {
        if (isFinished) {
          return;
        }
        if (navigator.onLine) {
          countLine.textContent = "The info base could not be loaded. Try again in a moment.";
        } else {
          countLine.textContent = "You are offline and the info base has not been saved on this device yet. Open the info base once with a connection.";
        }
      },
    );
  });
}
