// The info base view (#view-infobase): browse the curated Destiny 1 and
// Destiny 2 tables, search them, and read every field of a row.
//
// Data comes from /api/infobase?bundle=1 and is kept in IndexedDB so the
// view works offline: the saved copy shows at once, then it is refreshed.
//
// Deep links: /infobase/<category>/<slug>. app.js routes on the first
// segment only, so this module reads the rest of the path itself.
//
// Bungie data (the "bungie" category) is different: Bungie's manifest as the
// sync stored it, every item included (some 56,000 entries), searched and
// paged by the server and never saved here, so it needs a connection.
//
// Pictures are Bungie's own, loaded from www.bungie.net: the paths come from
// the sync (manifest rows, and the bungie references on curated rows). Its addresses are
// /infobase/bungie/<kind> and /infobase/bungie/<kind>/<game>-<kind>-<hash>.

import { call, errorText } from "./api.js";
import { navigate, onRoute, routeParts } from "./router.js";
import { escapeHtml, hydrateIcons, openModal, closeModal, copyText, toast } from "./ui.js";

const CATEGORIES = [
  ["releases", "Releases"],
  ["history", "History"],
  ["lore_timeline", "Lore timeline"],
  ["destinations", "Destinations"],
  ["characters", "Characters"],
  ["classes", "Classes"],
  ["elements", "Elements"],
  ["subclasses", "Subclasses"],
  ["species", "Species"],
  ["factions", "Factions"],
  ["activities", "Activities"],
  ["bosses", "Bosses"],
  ["weapons", "Weapons"],
  ["armor", "Armour"],
  ["vendors", "Vendors"],
  ["facts", "Facts"],
  ["bungie", "Bungie data"],
];
const LABEL = Object.fromEntries(CATEGORIES);

// Bungie data: its kinds (the server's BUNGIE_KINDS), and which kind each
// manifest definition belongs to, to link a curated row's reference.
const BD = "bungie";
const BD_KINDS = [
  ["lore", "Lore"],
  ["items", "Items"],
  ["activities", "Activities"],
  ["destinations", "Destinations"],
  ["places", "Places"],
  ["vendors", "Vendors"],
  ["bundles", "Bundles"],
  ["factions", "Factions"],
  ["species", "Species"],
  ["classes", "Classes"],
  ["elements", "Elements"],
];
const BD_LABEL = Object.fromEntries(BD_KINDS);
// The Items kind's type groups (the sync's ITEM_CATEGORIES), in this order.
const ITEM_TYPES = [
  "Weapon", "Armour", "Ornament", "Shader", "Emote", "Ship", "Vehicle", "Ghost", "Emblem", "Transmat",
  "Finisher", "Mod", "Perk", "Engram", "Package", "Quest", "Bounty", "Consumable", "Material", "Other",
];
const DEF_KIND = {
  DestinyInventoryItemDefinition: "items",
  DestinyLoreDefinition: "lore",
  DestinyGrimoireCardDefinition: "lore",
  DestinyActivityDefinition: "activities",
  DestinyDestinationDefinition: "destinations",
  DestinyPlaceDefinition: "places",
  DestinyVendorDefinition: "vendors",
  DestinyFactionDefinition: "factions",
  DestinyRaceDefinition: "species",
  DestinyClassDefinition: "classes",
  DestinyDamageTypeDefinition: "elements",
};
const BD_ENTRY = /^(d1|d2)-([a-z]+)-(\d{1,12})$/;
const bdEntryId = (game, kind, hash) => `${game}-${kind}-${hash}`;

// A picture from www.bungie.net, from a path the sync stored. Broken ones
// are removed (see mount).
const BUNGIE_PATH = /^\/[\w\-./%]+$/;
function bungieImg(path, cls) {
  if (typeof path !== "string" || !BUNGIE_PATH.test(path)) return "";
  return `<img class="${cls}" src="https://www.bungie.net${path}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`;
}

// A curated row's pictures, from its Bungie references (Destiny 2 first).
function refPictures(bungie) {
  return {
    icon: bungie?.d2?.icon || bungie?.d1?.icon || null,
    image: bungie?.d2?.image || bungie?.d1?.image || null,
  };
}

// Thousands of rows each, with lore: not in the bundle. Each is fetched in
// pages the first time its tab opens, and saved on its own for offline use.
const GEAR = new Set(["weapons", "armor"]);

// Every list is split into pages. The size is the person's choice, kept.
const PAGE_SIZES = [10, 25, 50, 100];
const PAGE_SIZE_KEY = "destinycorridors.ibPageSize";

function savedPageSize() {
  const n = Number(localStorage.getItem(PAGE_SIZE_KEY));
  return PAGE_SIZES.includes(n) ? n : 25;
}

// Columns every table shares, shown in the detail panel in a fixed place.
const CORE_KEYS = new Set([
  "id", "slug", "name", "games", "summary", "details", "source_urls", "bungie", "sort_order", "updated_at",
]);

// Fields that hold a slug, and the table the slug lives in. A field with no
// match (free text such as a vendor location) just prints as written.
const LINK_TABLE = {
  species: "species",
  affiliation: "factions",
  first_appearance: "releases",
  introduced_in: "releases",
  vaulted_in: "releases",
  class_slug: "classes",
  element_slug: "elements",
  species_slug: "species",
  destination_slug: "destinations",
  activity_slug: "activities",
  character_slug: "characters",
  location: "destinations",
};

const FIELD_LABEL = {
  kind: "Kind",
  released_on: "Released",
  ended_on: "Ended",
  year_label: "Year",
  occurred_on: "Date",
  era: "Era",
  when_text: "When",
  body: "Body",
  introduced_in: "Introduced in",
  vaulted_in: "Vaulted in",
  aliases: "Also known as",
  species: "Species",
  affiliation: "Affiliation",
  role: "Role",
  first_appearance: "First appearance",
  class_slug: "Class",
  element_slug: "Element",
  supers: "Supers",
  species_slug: "Species",
  destination_slug: "Destination",
  activity_slug: "Activity",
  character_slug: "Character",
  location: "Location",
  category: "Category",
  tier: "Rarity",
  weapon_type: "Weapon type",
  armor_type: "Armour type",
};

// What a card shows under the summary, in order, at most three.
const CARD_EXTRAS = {
  releases: ["released_on", "kind", "year_label"],
  history: ["occurred_on", "kind"],
  lore_timeline: ["era", "when_text"],
  destinations: ["body", "kind", "introduced_in"],
  characters: ["role", "species", "affiliation"],
  classes: ["role"],
  elements: ["kind", "introduced_in"],
  subclasses: ["class_slug", "element_slug", "introduced_in"],
  species: ["kind"],
  factions: ["kind", "species_slug"],
  activities: ["kind", "destination_slug", "released_on"],
  bosses: ["species_slug", "activity_slug"],
  vendors: ["location", "character_slug"],
  facts: ["category"],
  // Type first, as on Bungie data cards: "Scout Rifle // Exotic // Arc".
  weapons: ["weapon_type", "tier", "element_slug", "foundry"],
  armor: ["armor_type", "tier", "class_slug"],
};

// Filter rows under the category tabs: each field gives a row of chips, one
// per value, with how many entries have it. Order matters: broad first.
const FILTERS = {
  releases: ["kind", "year_label"],
  history: ["kind"],
  lore_timeline: ["era"],
  destinations: ["kind"],
  characters: ["species", "affiliation"],
  elements: ["kind"],
  subclasses: ["class_slug", "element_slug"],
  species: ["kind"],
  factions: ["kind"],
  activities: ["kind"],
  bosses: ["species_slug"],
  weapons: ["tier", "element_slug", "foundry", "weapon_type"],
  armor: ["tier", "class_slug", "armor_type"],
  vendors: ["location"],
  facts: ["category"],
};
// Values with a natural order; everything else goes by how common it is.
const FIXED_ORDER = { tier: ["Exotic", "Legendary"] };

const DB_NAME = "destinycorridors";
const STORE = "infobase";
const KEY = "bundle";

// ---------------------------------------------------------------------------
// Saved copy (IndexedDB). If it is unavailable, the view still works online.
// ---------------------------------------------------------------------------

function openDb() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) return reject(new Error("no indexedDB"));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function readSaved(key = KEY) {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const req = db.transaction(STORE).objectStore(STORE).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function writeSaved(value, key = KEY) {
  try {
    const db = await openDb();
    await new Promise((resolve) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } catch {
    // The copy just will not survive a reload.
  }
}

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

const state = {
  mounted: false,
  data: null, // { version, tables, savedAt }
  category: "releases",
  game: "all", // all | d1 | d2
  query: "",
  offline: false, // the last refresh could not reach the server
  failed: null, // text, when nothing is cached and the load failed
  loading: false,
  openSlug: null,
  page: 0, // 0-based page of the current list
  filters: {}, // field -> chosen value, for the current category only
  pageSize: savedPageSize(),
  // weapons and armor: { rows, version, savedAt, loading, loaded, offline, failed }
  gear: {},
  // Bungie data: the page on show, fetched for the kind, game, search, page
  // and size in listKey; counts per kind for the game and search in countsKey.
  bd: { kind: "lore", category: "", types: null, typesKey: null, rows: null, rowsKind: null, total: 0, counts: null, synced: null, listKey: null, countsKey: null, loading: false, failed: null, offline: false, seq: 0 },
};

let root = null;
let modal = null;
let nameIndex = new Map(); // "table:slug" -> row

function indexRows() {
  nameIndex = new Map();
  for (const [table, rows] of Object.entries(state.data?.tables ?? {})) {
    for (const row of rows) nameIndex.set(`${table}:${row.slug}`, row);
  }
  for (const [table, g] of Object.entries(state.gear)) {
    for (const row of g.rows ?? []) nameIndex.set(`${table}:${row.slug}`, row);
  }
}

function tableRows(table) {
  return GEAR.has(table) ? (state.gear[table]?.rows ?? []) : (state.data?.tables?.[table] ?? []);
}

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

function prettyKey(key) {
  const text = String(key).replace(/_/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function formatDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(value)) return value;
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}

function gameBadges(games) {
  return (games ?? [])
    .map((g) => `<span class="badge ib-game">${g === "d1" ? "D1" : "D2"}</span>`)
    .join("");
}

function pathFor(table, slug) {
  if (table === BD) return `/infobase/${BD}/${state.bd.kind}${slug ? `/${encodeURIComponent(slug)}` : ""}`;
  return `/infobase/${encodeURIComponent(table)}${slug ? `/${encodeURIComponent(slug)}` : ""}`;
}

function bdPath(kind, game, hash) {
  return `/infobase/${BD}/${kind}/${bdEntryId(game, kind, hash)}`;
}

// A field value as plain text (cards) or HTML with links (detail panel).
function fieldText(table, key, value) {
  if (value == null || value === "" || (Array.isArray(value) && !value.length)) return "";
  if (Array.isArray(value)) return value.map((v) => fieldText(table, key, v)).filter(Boolean).join(", ");
  if (/_on$/.test(key)) return formatDate(value);
  const target = LINK_TABLE[key];
  if (target) {
    const row = nameIndex.get(`${target}:${value}`);
    if (row) return row.name;
  }
  return String(value);
}

function fieldHtml(table, key, value) {
  if (value == null || value === "" || (Array.isArray(value) && !value.length)) return "";
  if (Array.isArray(value)) {
    return value.map((v) => fieldHtml(table, key, v)).filter(Boolean).join(", ");
  }
  const target = LINK_TABLE[key];
  if (target) {
    const row = nameIndex.get(`${target}:${value}`);
    if (row) {
      return `<a class="ib-link" href="${escapeHtml(pathFor(target, row.slug))}" data-table="${escapeHtml(target)}" data-slug="${escapeHtml(row.slug)}">${escapeHtml(row.name)}</a>`;
    }
  }
  return escapeHtml(fieldText(table, key, value));
}

// Free form `details` JSON: strings, lists and nested objects, a few levels deep.
function detailsHtml(value, depth = 0) {
  if (value == null || value === "") return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return `<p>${escapeHtml(String(value))}</p>`;
  }
  if (depth > 3) return "";
  if (Array.isArray(value)) {
    const items = value.map((v) => detailsHtml(v, depth + 1)).filter(Boolean);
    return items.length ? `<ul class="ib-list">${items.map((i) => `<li>${i}</li>`).join("")}</ul>` : "";
  }
  if (typeof value === "object") {
    const rows = Object.entries(value)
      .map(([k, v]) => [k, detailsHtml(v, depth + 1)])
      .filter(([, html]) => html);
    return rows.length
      ? `<dl class="ib-dl">${rows.map(([k, html]) => `<dt>${escapeHtml(prettyKey(k))}</dt><dd>${html}</dd>`).join("")}</dl>`
      : "";
  }
  return "";
}

// The top level of details as label rows, each with its own copy button.
function detailsTopHtml(details) {
  if (!details || typeof details !== "object" || Array.isArray(details)) return detailsHtml(details);
  const rows = Object.entries(details)
    .map(([k, v]) => [k, detailsHtml(v, 1), detailsPlain(v)])
    .filter(([, html]) => html);
  return rows.length
    ? `<dl class="ib-dl">${rows.map(([k, html, text]) => `<dt>${escapeHtml(prettyKey(k))}</dt><dd class="ib-line"><span>${html}</span>${copyBtn(text, prettyKey(k))}</dd>`).join("")}</dl>`
    : "";
}

function safeUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : null;
  } catch {
    return null;
  }
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

// ---------------------------------------------------------------------------
// Filtering
// ---------------------------------------------------------------------------

function matches(row, q, game) {
  if (game !== "all" && !(row.games ?? []).includes(game)) return false;
  if (!q) return true;
  const hay = [row.name, row.summary, row.tier, row.weapon_type, row.armor_type, ...(row.aliases ?? [])]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return q.split(/\s+/).every((word) => hay.includes(word));
}

// The chosen filters apply to the current category only; skip leaves one out
// (to count the choices in that filter's own row).
function passesFilters(table, row, skip = null) {
  if (table !== state.category) return true;
  for (const [field, value] of Object.entries(state.filters)) {
    if (field !== skip && String(row[field] ?? "") !== value) return false;
  }
  return true;
}

function visibleRows(table = state.category, skip = null) {
  const rows = tableRows(table);
  const q = state.query.trim().toLowerCase();
  return rows.filter((row) => matches(row, q, state.game) && passesFilters(table, row, skip));
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

function shellHtml() {
  return `
    <div class="ib">
      <div class="ib-banner-slot" data-ib="banner"></div>
      <header class="ib-head">
        <p class="section-label ib-title">Info base</p>
        <div class="ib-head-row">
          <h2 class="ib-cat" data-ib="title">Releases</h2>
          <span class="ib-total" data-ib="total"></span>
        </div>
      </header>
      <div class="ib-layout">
        <aside class="ib-rail" aria-label="Categories and filters">
          <section class="panel ib-cats">
            <h2 class="panel-head">Categories</h2>
            <div class="ib-tabs" role="tablist" aria-orientation="vertical" aria-label="Categories" data-ib="tabs"></div>
          </section>
          <div class="ib-filters" data-ib="filters"></div>
        </aside>
        <div class="ib-main">
          <div class="ib-tools">
            <label class="ib-search">
              <span class="visually-hidden">Search the info base</span>
              <span class="ib-search-icon" data-icon="search"></span>
              <input class="field" type="search" placeholder="Search names and summaries" autocomplete="off" data-ib="search">
            </label>
            <div class="row ib-games" role="group" aria-label="Game filter" data-ib="games"></div>
            <label class="ib-size" data-ib="sizewrap" hidden>
              <span class="muted">Per page</span>
              <select class="field" data-ib="size">${PAGE_SIZES.map((n) => `<option value="${n}"${n === state.pageSize ? " selected" : ""}>${n}</option>`).join("")}</select>
            </label>
          </div>
          <div class="ib-count-row">
            <p class="muted ib-count" data-ib="count" aria-live="polite"></p>
          </div>
          <div class="ib-cards" data-ib="cards" role="tabpanel"></div>
          <nav class="ib-pager" data-ib="pager" aria-label="Pages"></nav>
        </div>
      </div>
    </div>`;
}

function modalHtml() {
  return `
    <div class="modal-backdrop hidden" id="infobaseModal">
      <div class="modal glass ib-modal" role="dialog" aria-modal="true" aria-labelledby="infobaseModalTitle">
        <div class="modal-head">
          <h2 id="infobaseModalTitle"></h2>
          <button class="icon-btn small" type="button" data-close-modal="infobaseModal" aria-label="Close">
            <span data-icon="close"></span>
          </button>
        </div>
        <div class="ib-detail" data-ib="detail"></div>
      </div>
    </div>`;
}

function q(name) {
  return root.querySelector(`[data-ib="${name}"]`);
}

function renderBanner() {
  const slot = q("banner");
  const gear = GEAR.has(state.category) ? state.gear[state.category] : null;
  if (state.category === BD) {
    slot.innerHTML = "";
    return;
  }
  const saved = gear ? (gear.offline && gear.rows ? gear : null) : state.offline && state.data ? state.data : null;
  if (saved) {
    const when = saved.savedAt ? new Date(saved.savedAt).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "an earlier visit";
    slot.innerHTML = `<div class="banner warn"><span data-icon="wifiOff"></span><span>Showing your saved copy from ${escapeHtml(when)}</span></div>`;
  } else {
    slot.innerHTML = "";
  }
  hydrateIcons(slot);
}

function renderTabs() {
  const tabs = q("tabs");
  const kept = [tabs.scrollTop, tabs.scrollLeft];
  tabs.innerHTML = CATEGORIES.map(
    ([id, label]) =>
      `<button class="ib-tab${id === state.category ? " active" : ""}" type="button" role="tab" id="ib-tab-${id}" data-cat="${id}" aria-selected="${id === state.category}" tabindex="${id === state.category ? 0 : -1}">${escapeHtml(label)}</button>`,
  ).join("");
  [tabs.scrollTop, tabs.scrollLeft] = kept;
  revealTab();
}

// Keeps the chosen tab in view inside the tab list (not the whole page).
function revealTab() {
  const tabs = q("tabs");
  const a = tabs.querySelector(".active");
  if (!a) return;
  if (tabs.scrollHeight > tabs.clientHeight + 1) {
    if (a.offsetTop < tabs.scrollTop || a.offsetTop + a.offsetHeight > tabs.scrollTop + tabs.clientHeight) {
      tabs.scrollTop = a.offsetTop - (tabs.clientHeight - a.offsetHeight) / 2;
    }
  }
  if (tabs.scrollWidth > tabs.clientWidth + 1) {
    if (a.offsetLeft < tabs.scrollLeft || a.offsetLeft + a.offsetWidth > tabs.scrollLeft + tabs.clientWidth) {
      tabs.scrollLeft = a.offsetLeft - (tabs.clientWidth - a.offsetWidth) / 2;
    }
  }
}

function renderGames() {
  const options = [["all", "Both games"], ["d1", "Destiny 1"], ["d2", "Destiny 2"]];
  q("games").innerHTML = options
    .map(
      ([id, label]) =>
        `<button class="chip${state.game === id ? " active" : ""}" type="button" data-game="${id}" aria-pressed="${state.game === id}">${label}</button>`,
    )
    .join("");
}

// The icon on its rarity tile; with no picture, the name's first letter.
function tileHtml(path, name) {
  const img = bungieImg(path, "ib-icon");
  return `<span class="ib-tile" aria-hidden="true">${img || `<span class="ib-tile-letter">${escapeHtml(String(name ?? "?").trim().charAt(0).toUpperCase() || "?")}</span>`}</span>`;
}

function cardHtml(table, row) {
  const extras = (CARD_EXTRAS[table] ?? [])
    .map((key) => fieldText(table, key, row[key]))
    .filter(Boolean)
    .slice(0, 3)
    .map((text) => `<span class="ib-extra">${escapeHtml(text)}</span>`)
    .join("");
  const tier = typeof row.tier === "string" && row.tier ? ` data-tier="${escapeHtml(row.tier)}"` : "";
  return `
    <button class="card glass ib-card" type="button"${tier} data-table="${escapeHtml(table)}" data-slug="${escapeHtml(row.slug)}">
      ${tileHtml(refPictures(row.bungie).icon, row.name)}
      <span class="ib-card-body">
        <span class="ib-card-head">
          <span class="ib-card-name">${escapeHtml(row.name)}</span>
          <span class="ib-badges">${gameBadges(row.games)}</span>
        </span>
        ${extras ? `<span class="ib-extras">${extras}</span>` : ""}
        ${row.summary ? `<span class="ib-summary">${escapeHtml(row.summary)}</span>` : ""}
      </span>
    </button>`;
}

// Page numbers around the current one, with the first and last always there:
// 1 ... 4 5 [6] 7 8 ... 50
function pageWindow(current, pages) {
  const out = [];
  for (let i = 0; i < pages; i++) {
    if (i === 0 || i === pages - 1 || Math.abs(i - current) <= 2) out.push(i);
    else if (out[out.length - 1] !== "gap") out.push("gap");
  }
  return out;
}

function renderPager(pages) {
  const pager = q("pager");
  const nav =
    pages > 1
      ? `<div class="ib-pages">
          <button class="chip" type="button" data-page="${state.page - 1}" ${state.page === 0 ? "disabled" : ""} aria-label="Previous page"><span data-icon="chevronLeft"></span></button>
          ${pageWindow(state.page, pages)
            .map((i) =>
              i === "gap"
                ? `<span class="ib-gap" aria-hidden="true">&hellip;</span>`
                : `<button class="chip${i === state.page ? " active" : ""}" type="button" data-page="${i}" ${i === state.page ? 'aria-current="page"' : ""} aria-label="Page ${i + 1}">${i + 1}</button>`,
            )
            .join("")}
          <button class="chip" type="button" data-page="${state.page + 1}" ${state.page >= pages - 1 ? "disabled" : ""} aria-label="Next page"><span data-icon="chevronRight"></span></button>
        </div>`
      : "";
  pager.innerHTML = nav;
  hydrateIcons(pager);
}

// The list for weapons or armor before their rows are here.
function gearPendingHtml(table) {
  const g = state.gear[table] ?? {};
  if (g.loading || !g.failed && !g.offline) {
    const got = g.loaded ? ` (${g.loaded.toLocaleString()} so far)` : "";
    return `<div class="empty"><span class="spinner" aria-hidden="true"></span><p>Loading ${escapeHtml(LABEL[table].toLowerCase())}${got}</p></div>`;
  }
  const text = g.offline
    ? `You are offline and no ${LABEL[table].toLowerCase()} are saved yet. Open this tab once with a connection and it will be kept for later.`
    : g.failed;
  return `
    <div class="empty">
      <span data-icon="${g.offline ? "wifiOff" : "alert"}"></span>
      <p>${escapeHtml(text)}</p>
      <button class="btn btn-quiet small" type="button" data-ib-retry>Try again</button>
    </div>`;
}

function renderList() {
  renderListBody();
  updateHead();
}

// The category name and how many entries it holds, above the tools.
function updateHead() {
  q("title").textContent = LABEL[state.category] ?? "";
  let text = "";
  if (state.category === BD) {
    const bd = state.bd;
    if (bd.rows && !bd.failed && !bd.offline) {
      const kind = bd.rowsKind ?? bd.kind;
      text = `${bd.total.toLocaleString()} ${bd.total === 1 ? "entry" : "entries"}${kind === "all" ? "" : ` in ${BD_LABEL[kind]}`}`;
    }
  } else if (GEAR.has(state.category) ? state.gear[state.category]?.rows : state.data) {
    const n = visibleRows().length;
    text = `${n.toLocaleString()} ${n === 1 ? "entry" : "entries"}`;
  }
  q("total").textContent = text;
}

function renderListBody() {
  const cards = q("cards");
  const count = q("count");
  q("pager").innerHTML = "";
  q("sizewrap").hidden = true;
  cards.classList.remove("ib-busy");
  if (state.category === BD) return renderBungieList();

  if (GEAR.has(state.category) && !state.gear[state.category]?.rows) {
    count.textContent = "";
    cards.innerHTML = gearPendingHtml(state.category);
    hydrateIcons(cards);
    return;
  }

  if (!state.data && !GEAR.has(state.category)) {
    count.textContent = "";
    if (state.loading) {
      cards.innerHTML = `<div class="empty"><span class="spinner" aria-hidden="true"></span><p>Loading the info base</p></div>`;
    } else {
      const offlineNote = state.offline
        ? "You are offline and nothing is saved yet. Open the info base once with a connection and it will be kept for later."
        : escapeHtml(state.failed ?? "The info base could not be loaded.");
      cards.innerHTML = `
        <div class="empty">
          <span data-icon="${state.offline ? "wifiOff" : "alert"}"></span>
          <p>${state.offline ? escapeHtml(offlineNote) : offlineNote}</p>
          <button class="btn btn-quiet small" type="button" data-ib-retry>Try again</button>
        </div>`;
    }
    hydrateIcons(cards);
    return;
  }

  const rows = visibleRows();
  count.textContent = `${rows.length.toLocaleString()} ${rows.length === 1 ? "entry" : "entries"} in ${LABEL[state.category]}`;

  if (rows.length) {
    const pages = Math.ceil(rows.length / state.pageSize);
    state.page = Math.min(Math.max(0, state.page), pages - 1);
    const from = state.page * state.pageSize;
    const shown = rows.slice(from, from + state.pageSize);
    count.textContent =
      `Showing ${(from + 1).toLocaleString()} to ${(from + shown.length).toLocaleString()} of ` +
      `${rows.length.toLocaleString()} ${rows.length === 1 ? "entry" : "entries"} in ${LABEL[state.category]}`;
    cards.innerHTML = shown.map((row) => cardHtml(state.category, row)).join("");
    q("sizewrap").hidden = false;
    renderPager(pages);
    return;
  }

  // Nothing here: point at other categories that do match.
  const others = state.query.trim()
    ? CATEGORIES.filter(([id]) => id !== state.category)
        .map(([id, label]) => [id, label, visibleRows(id).length])
        .filter(([, , n]) => n > 0)
    : [];
  const hint = state.query.trim()
    ? `<p class="muted">${others.length ? "Found in other categories:" : "Not in the other categories either."}</p><div class="row">${others
        .map(([id, label, n]) => `<button class="chip" type="button" data-cat="${id}">${escapeHtml(label)} (${n})</button>`)
        .join("")}<button class="chip" type="button" data-cat="${BD}">Search Bungie data</button></div>`
    : "";
  const emptyText =
    state.query.trim() || state.game !== "all" || Object.keys(state.filters).length ? "Nothing matches that." : "This category is empty so far.";
  cards.innerHTML = `<div class="empty"><span data-icon="search"></span><p>${emptyText}</p>${hint}</div>`;
  hydrateIcons(cards);
}

function filterLabel(table, field, value) {
  const text = fieldText(table, field, value);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function renderFilters() {
  const slot = q("filters");
  const table = state.category;
  if (table === BD) return renderBungieFilters();
  const fields = FILTERS[table] ?? [];
  const html = fields
    .map((field) => {
      // Counts as if this row's own choice were not made.
      const counts = new Map();
      for (const row of visibleRows(table, field)) {
        const v = row[field];
        if (v == null || v === "" || Array.isArray(v)) continue;
        counts.set(String(v), (counts.get(String(v)) ?? 0) + 1);
      }
      const chosen = state.filters[field];
      if (chosen != null && !counts.has(chosen)) counts.set(chosen, 0);
      if (counts.size < 2 && chosen == null) return "";
      const order = FIXED_ORDER[field];
      const values = [...counts.keys()].sort((a, b) =>
        order
          ? order.indexOf(a) - order.indexOf(b)
          : field === "year_label"
            ? a.localeCompare(b, undefined, { numeric: true })
            : counts.get(b) - counts.get(a) || filterLabel(table, field, a).localeCompare(filterLabel(table, field, b)),
      );
      const total = [...counts.values()].reduce((a, b) => a + b, 0);
      const label = FIELD_LABEL[field] ?? prettyKey(field);
      const chip = (value, text, n) =>
        `<button class="chip ib-opt${(chosen ?? "") === value ? " active" : ""}" type="button" data-filter="${escapeHtml(field)}" data-value="${escapeHtml(value)}" aria-pressed="${(chosen ?? "") === value}"><span class="ib-opt-label">${escapeHtml(text)}</span> <span class="ib-n">${n.toLocaleString()}</span></button>`;
      return `
        <div class="ib-filter" role="group" aria-label="${escapeHtml(label)}">
          <span class="ib-filter-label">${escapeHtml(label)}</span>
          <div class="ib-chips">
            ${chip("", "All", total)}
            ${values.map((v) => chip(v, filterLabel(table, field, v), counts.get(v))).join("")}
          </div>
        </div>`;
    })
    .join("");
  slot.innerHTML = html;
  slot.hidden = !html;
}

function renderAll() {
  q("search").placeholder = state.category === BD ? "Search names and text" : "Search names and summaries";
  renderBanner();
  renderTabs();
  renderFilters();
  renderGames();
  renderList();
  hydrateIcons(root);
}

// ---------------------------------------------------------------------------
// Bungie data
// ---------------------------------------------------------------------------

function bdKindLabel(entry) {
  if (entry.kind === "lore") return entry.game === "d1" ? "Grimoire card" : "Lore entry";
  if (entry.kind === "bundles") return "Bundle";
  if (entry.kind === "vendors") return entry.info?.vendorKind === "screen" ? "Vendor screen" : "Vendor";
  if (entry.kind === "items") return entry.info?.type || "Item";
  return BD_LABEL[entry.kind] ?? entry.kind;
}

const plural = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? "" : "s"}`;

// Short labels under a card: what kind of activity, its level, the subtitle.
function bdExtras(entry, withKind) {
  const i = entry.info ?? {};
  const out = [];
  if (withKind || entry.kind === "lore" || entry.kind === "items") out.push(bdKindLabel(entry));
  if (i.tierTypeName && i.tierTypeName !== "Basic") out.push(i.tierTypeName);
  if (i.itemCount) out.push(plural(i.itemCount, "item"));
  if (i.activityTypeName) out.push(i.activityTypeName);
  if (i.activityLightLevel) out.push(`Power ${i.activityLightLevel}`);
  if (i.activityLevel) out.push(`Level ${i.activityLevel}`);
  if (i.isPvP) out.push("PvP");
  if (i.subtitle) out.push(i.subtitle);
  return out.slice(0, 3);
}

function bdCardHtml(entry, withKind) {
  const extras = bdExtras(entry, withKind)
    .map((text) => `<span class="ib-extra">${escapeHtml(text)}</span>`)
    .join("");
  const tier = entry.info?.tierTypeName ? ` data-tier="${escapeHtml(entry.info.tierTypeName)}"` : "";
  return `
    <button class="card glass ib-card" type="button"${tier} data-bd="${escapeHtml(bdEntryId(entry.game, entry.kind, entry.hash))}">
      ${tileHtml(entry.icon, entry.name)}
      <span class="ib-card-body">
        <span class="ib-card-head">
          <span class="ib-card-name">${escapeHtml(entry.name)}</span>
          <span class="ib-badges">${gameBadges([entry.game])}</span>
        </span>
        ${extras ? `<span class="ib-extras">${extras}</span>` : ""}
        ${entry.description ? `<span class="ib-summary">${escapeHtml(entry.description)}</span>` : ""}
      </span>
    </button>`;
}

function renderBungieFilters() {
  const slot = q("filters");
  const bd = state.bd;
  const counts = bd.counts ?? {};
  const chosen = bd.kind === "all" ? "" : bd.kind;
  const total = bd.counts ? Object.values(counts).reduce((a, b) => a + b, 0) : null;
  const chip = (value, text, n) =>
    `<button class="chip ib-opt${chosen === value ? " active" : ""}${n === 0 ? " ib-zero" : ""}" type="button" data-filter="kind" data-value="${escapeHtml(value)}" aria-pressed="${chosen === value}"><span class="ib-opt-label">${escapeHtml(text)}</span>${n == null ? "" : ` <span class="ib-n">${n.toLocaleString()}</span>`}</button>`;
  const synced = bd.synced
    ? `, last synced ${new Date(bd.synced).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}`
    : "";
  slot.innerHTML = `
    <p class="muted ib-note">Straight from Bungie's game files${escapeHtml(synced)}. Searched live, so it needs a connection.</p>
    <div class="ib-filter" role="group" aria-label="Kind">
      <span class="ib-filter-label">Kind</span>
      <div class="ib-chips">
        ${chip("", "All", total)}
        ${BD_KINDS.map(([id, label]) => chip(id, label, bd.counts ? (counts[id] ?? 0) : null)).join("")}
      </div>
    </div>${bd.kind === "items" ? itemTypesRow() : ""}`;
  slot.hidden = false;
}

// Items only: one chip per type group that has entries, with its count.
function itemTypesRow() {
  const bd = state.bd;
  const types = bd.types ?? {};
  const shown = ITEM_TYPES.filter((t) => !bd.types || types[t] > 0 || bd.category === t);
  const total = bd.types ? Object.values(types).reduce((a, b) => a + b, 0) : null;
  const chip = (value, text, n) =>
    `<button class="chip ib-opt${bd.category === value ? " active" : ""}${n === 0 ? " ib-zero" : ""}" type="button" data-filter="category" data-value="${escapeHtml(value)}" aria-pressed="${bd.category === value}"><span class="ib-opt-label">${escapeHtml(text)}</span>${n == null ? "" : ` <span class="ib-n">${n.toLocaleString()}</span>`}</button>`;
  return `
    <div class="ib-filter" role="group" aria-label="Type">
      <span class="ib-filter-label">Type</span>
      <div class="ib-chips">
        ${chip("", "All", total)}
        ${shown.map((t) => chip(t, t, bd.types ? (types[t] ?? 0) : null)).join("")}
      </div>
    </div>`;
}

function renderBungieList() {
  const cards = q("cards");
  const count = q("count");
  const bd = state.bd;
  // Named for the rows on show: while the next kind loads, the old page stays.
  const kind = bd.rowsKind ?? bd.kind;
  const where = kind === "all" ? "Bungie data" : `Bungie data: ${BD_LABEL[kind]}`;

  if (bd.failed || bd.offline) {
    count.textContent = "";
    const text = bd.offline
      ? "Bungie data is searched live, so it needs a connection. The rest of the info base works offline."
      : bd.failed;
    cards.innerHTML = `
      <div class="empty">
        <span data-icon="${bd.offline ? "wifiOff" : "alert"}"></span>
        <p>${escapeHtml(text)}</p>
        <button class="btn btn-quiet small" type="button" data-ib-retry>Try again</button>
      </div>`;
    hydrateIcons(cards);
    return;
  }
  if (!bd.rows) {
    count.textContent = "";
    cards.innerHTML = `<div class="empty"><span class="spinner" aria-hidden="true"></span><p>Loading Bungie data</p></div>`;
    return;
  }

  // An older page stays on show, dimmed, while the next one loads.
  cards.classList.toggle("ib-busy", bd.loading);
  cards.setAttribute("aria-busy", String(bd.loading));
  if (!bd.rows.length) {
    count.textContent = `No entries in ${where}`;
    const empty = state.query.trim() || state.game !== "all" ? "Nothing matches that." : "Nothing here yet. Run the Bungie sync to fill it.";
    cards.innerHTML = `<div class="empty"><span data-icon="search"></span><p>${empty}</p></div>`;
    hydrateIcons(cards);
    return;
  }
  const pages = Math.max(1, Math.ceil(bd.total / state.pageSize));
  const from = state.page * state.pageSize;
  count.textContent =
    `Showing ${(from + 1).toLocaleString()} to ${(from + bd.rows.length).toLocaleString()} of ` +
    `${bd.total.toLocaleString()} ${bd.total === 1 ? "entry" : "entries"} in ${where}`;
  cards.innerHTML = bd.rows.map((entry) => bdCardHtml(entry, kind === "all")).join("");
  q("sizewrap").hidden = false;
  renderPager(pages);
}

// Replies kept for this visit, so paging back and forth and reopening an
// entry are instant. The server and the edge cache them too.
const bdCache = new Map();

async function bdFetch(path) {
  if (bdCache.has(path)) {
    const hit = bdCache.get(path);
    bdCache.delete(path);
    bdCache.set(path, hit);
    return hit;
  }
  const value = await call("GET", path);
  bdCache.set(path, value);
  if (bdCache.size > 80) bdCache.delete(bdCache.keys().next().value);
  return value;
}

let bdSearchTimer = null;

// Fetches the page the state describes, and the counts when the game or the
// search changed. Answers that arrive after a newer request are dropped.
async function loadBungie({ force = false } = {}) {
  const bd = state.bd;
  const query = state.query.trim();
  const category = bd.kind === "items" ? bd.category : "";
  const listKey = [bd.kind, category, state.game, query, state.page, state.pageSize].join("|");
  const countsKey = [state.game, query].join("|");
  if (!force && bd.listKey === listKey && !bd.failed && !bd.offline) return;
  bd.listKey = listKey;
  const seq = ++bd.seq;
  bd.loading = true;
  bd.failed = null;
  bd.offline = false;
  if (state.category === BD) renderList();

  const search = `&game=${state.game}${query ? `&q=${encodeURIComponent(query)}` : ""}`;
  const wantCounts = force || bd.countsKey !== countsKey;
  const wantTypes = bd.kind === "items" && (force || bd.typesKey !== countsKey);
  const type = category ? `&category=${encodeURIComponent(category)}` : "";
  // The chip counts take longer (a count per kind or type), so they arrive on
  // their own and the list does not wait for them.
  const refreshChips = () => {
    if (state.category === BD && [state.game, state.query.trim()].join("|") === countsKey) renderFilters();
  };
  const fetchTypes = () => {
    bd.typesKey = countsKey;
    bdFetch(`/api/infobase?bungie=items&counts=types${search}`)
      .then((types) => { if (bd.typesKey === countsKey) bd.types = types.types; refreshChips(); })
      .catch(() => { if (bd.typesKey === countsKey) bd.typesKey = null; });
  };
  if (wantCounts) {
    bd.countsKey = countsKey;
    if (wantTypes) bd.typesKey = countsKey;
    // With migration 004 the kind counts come with the type counts; without
    // it, the types are asked for separately.
    bdFetch(`/api/infobase?bungie=all&counts=1${search}`)
      .then((counts) => {
        if (bd.countsKey === countsKey) Object.assign(bd, { counts: counts.counts, synced: counts.synced });
        if (counts.types) {
          bd.types = counts.types;
          bd.typesKey = countsKey;
        } else if (wantTypes) {
          fetchTypes();
        }
        refreshChips();
      })
      .catch(() => {
        if (bd.countsKey === countsKey) bd.countsKey = null;
        if (wantTypes && bd.typesKey === countsKey) bd.typesKey = null;
      });
  } else if (wantTypes) {
    fetchTypes();
  }
  try {
    const list = await bdFetch(`/api/infobase?bungie=${bd.kind}${search}${type}&page=${state.page}&size=${state.pageSize}`);
    if (seq !== bd.seq) return;
    // Past the last page (the results shrank): go to the last one.
    if (!list.rows?.length && list.total > 0 && state.page > 0) {
      state.page = Math.ceil(list.total / state.pageSize) - 1;
      loadBungie();
      return;
    }
    Object.assign(bd, { rows: list.rows ?? [], total: list.total ?? 0, rowsKind: list.kind ?? bd.kind });
  } catch (err) {
    if (seq !== bd.seq) return;
    bd.listKey = null;
    if (err?.code === "offline" || !navigator.onLine) bd.offline = true;
    else bd.failed = errorText(err);
  }
  bd.loading = false;
  if (state.category === BD) {
    renderFilters();
    renderList();
  }
}

let bdEntrySeq = 0;

function bdFieldRows(entry, refs) {
  const i = entry.info ?? {};
  const rows = [];
  const add = (label, html, text) => rows.push([label, html, text]);
  if (i.activityTypeName) add("Activity type", escapeHtml(i.activityTypeName), i.activityTypeName);
  if (i.activityLightLevel) add("Power", escapeHtml(String(i.activityLightLevel)), String(i.activityLightLevel));
  if (i.activityLevel) add("Level", escapeHtml(String(i.activityLevel)), String(i.activityLevel));
  if (i.tier) add("Tier", escapeHtml(String(i.tier)), String(i.tier));
  if (i.isPvP) add("PvP", "Yes", "Yes");
  if (i.points) add("Grimoire score", escapeHtml(String(i.points)), String(i.points));
  if (entry.kind === "items") {
    if (i.type) add("Type", escapeHtml(i.type), i.type);
    if (i.tierTypeName) add("Rarity", escapeHtml(i.tierTypeName), i.tierTypeName);
    if (i.category) add("Group", escapeHtml(i.category), i.category);
  }
  for (const [field, label] of [["destinationHash", "Destination"], ["placeHash", "Place"], ["factionHash", "Faction"], ["loreHash", "Lore"], ["previewVendorHash", "Opens"]]) {
    const ref = refs?.[field];
    if (!ref?.name || !BD_LABEL[ref.kind]) continue;
    // The list behind keeps its kind; only the entry changes.
    const href = pathFor(BD, bdEntryId(ref.game, ref.kind, ref.hash));
    add(label, `<a class="ib-bdlink" href="${escapeHtml(href)}">${escapeHtml(ref.name)}</a>`, ref.name);
  }
  return rows;
}

// A link to another Bungie data entry; the list behind keeps its kind.
function bdLinkHtml(ref) {
  if (!ref?.name || !BD_LABEL[ref.kind]) return ref?.name ? escapeHtml(ref.name) : "";
  return `<a class="ib-bdlink" href="${escapeHtml(pathFor(BD, bdEntryId(ref.game, ref.kind, ref.hash)))}">${escapeHtml(ref.name)}</a>`;
}

// Items a vendor offers or a bundle holds, each a link to its entry.
function contentsHtml(game, contents) {
  return `<ul class="ib-contents ib-items">${(contents ?? [])
    .map((c) => `<li>${bdLinkHtml({ kind: "items", game, hash: c.hash, name: c.name })}${c.type ? ` <span class="muted">${escapeHtml(c.type)}</span>` : ""}</li>`)
    .join("")}</ul>`;
}

function linkListSection(label, refs) {
  if (!refs?.length) return "";
  return `<p class="section-label ib-line"><span>${escapeHtml(label)}</span>${copyBtn(refs.map((r) => r.name).join("\n"), label)}</p>
    <ul class="ib-contents">${refs.map((r) => `<li>${bdLinkHtml(r)}</li>`).join("")}</ul>`;
}

// The pages inside a vendor's menu, each opened in place.
function screensHtml(screens) {
  if (!screens?.length) return "";
  return `<p class="section-label">Screens</p>${screens
    .map((sc) => {
      const self = pathFor(BD, bdEntryId(sc.game, "vendors", sc.hash));
      const more = sc.itemCount > sc.contents.length ? `${plural(sc.itemCount - sc.contents.length, "more item")}. ` : "";
      return `
        <details class="ib-screen">
          <summary><span>${escapeHtml(sc.name)}</span>${sc.itemCount ? ` <span class="muted">${plural(sc.itemCount, "item")}</span>` : ""}</summary>
          <div class="ib-screen-body">
            ${sc.description ? `<p class="ib-lead">${escapeHtml(sc.description)}</p>` : ""}
            ${sc.contents.length ? contentsHtml(sc.game, sc.contents) : ""}
            ${sc.screens.length ? `<p class="muted">Inside: ${sc.screens.map(bdLinkHtml).join(", ")}</p>` : ""}
            <p class="muted">${more}<a class="ib-bdlink" href="${escapeHtml(self)}">Open ${escapeHtml(sc.name)}</a></p>
          </div>
        </details>`;
    })
    .join("")}`;
}

function renderBungieDetail({ entry, refs, curated, parents, screens, foundIn, toldBy }) {
  const i = entry.info ?? {};
  const title = modal.querySelector("#infobaseModalTitle");
  title.innerHTML = `${bungieImg(entry.icon, "ib-title-icon")}<span>${escapeHtml(entry.name)}</span>${copyBtn(entry.name, "name")}`;
  hydrateIcons(title);

  const lead = i.subtitle || i.cardIntro || "";
  const text = entry.description ?? "";
  // Long or multi-line text reads better as a block, like the gear lore.
  const block = text.length > 220 || text.includes("\n");
  const facts = bdFieldRows(entry, refs);
  const linked = (curated ?? [])
    .filter((c) => LABEL[c.table])
    .map(
      (c) =>
        `<li><a class="ib-link" href="${escapeHtml(pathFor(c.table, c.slug))}" data-table="${escapeHtml(c.table)}" data-slug="${escapeHtml(c.slug)}">${escapeHtml(c.name)}</a> <span class="muted">(${escapeHtml(LABEL[c.table])})</span></li>`,
    )
    .join("");
  const ref = `${entry.game === "d1" ? "D1" : "D2"} ${entry.definition} ${entry.hash}`;

  const contents = i.contents ?? [];
  const parentLabel = entry.kind === "bundles" ? "Sold at" : i.vendorKind === "screen" ? "Part of" : "Found in";

  const body = modal.querySelector('[data-ib="detail"]');
  if (i.tierTypeName) body.dataset.tier = i.tierTypeName;
  else delete body.dataset.tier;
  body.innerHTML = `
    ${bungieImg(entry.image, "ib-art")}
    <p class="section-label">Bungie data: ${escapeHtml(bdKindLabel(entry))}</p>
    <div class="ib-badges">${gameBadges([entry.game])}</div>
    ${lead ? `<p class="ib-lead ib-line"><span>${escapeHtml(lead)}</span>${copyBtn(lead, "subtitle")}</p>` : ""}
    ${text && !block ? `<p class="ib-lead ib-line"><span>${escapeHtml(text)}</span>${copyBtn(text, "description")}</p>` : ""}
    ${facts.length ? `<dl class="ib-dl">${facts.map(([label, html, t]) => `<dt>${escapeHtml(label)}</dt><dd class="ib-line"><span>${html}</span>${copyBtn(t, label)}</dd>`).join("")}</dl>` : ""}
    ${text && block ? `<p class="section-label ib-line"><span>${entry.kind === "lore" ? "Text" : "Description"}</span>${copyBtn(text, "text")}</p><div class="ib-lore">${escapeHtml(text)}</div>` : ""}
    ${linkListSection(parentLabel, parents)}
    ${contents.length ? `<p class="section-label ib-line"><span>${entry.kind === "bundles" ? "Contains" : "Offers"} (${contents.length.toLocaleString()})</span>${copyBtn(contents.map((c) => c.name).join("\n"), "item list")}</p>${contentsHtml(entry.game, contents)}` : ""}
    ${screensHtml(screens)}
    ${linkListSection("Offered by", foundIn)}
    ${linkListSection("Carried by", toldBy)}
    ${linked ? `<p class="section-label">In the info base</p><ul class="ib-sources">${linked}</ul>` : ""}
    <p class="muted ib-hash ib-line"><span>Bungie manifest: ${escapeHtml(ref)}</span>${copyBtn(ref, "manifest reference")}</p>`;
  hydrateIcons(body);
}

// Opens one entry by its id (game-kind-hash), fetching it in full.
async function openBungieEntry(id, { push = true } = {}) {
  const m = BD_ENTRY.exec(id ?? "");
  if (!m || !BD_LABEL[m[2]]) return false;
  const [, game, kind, hash] = m;
  state.openSlug = `${BD}:${id}`;
  const seq = ++bdEntrySeq;

  const title = modal.querySelector("#infobaseModalTitle");
  const body = modal.querySelector('[data-ib="detail"]');
  title.textContent = "Loading";
  body.innerHTML = `<div class="empty"><span class="spinner" aria-hidden="true"></span></div>`;
  if (modal.classList.contains("hidden")) openModal("infobaseModal");
  modal.querySelector(".modal").scrollTop = 0;
  if (push) setPath(BD, id);

  try {
    const res = await bdFetch(`/api/infobase?bungie=${kind}&game=${game}&hash=${hash}`);
    if (seq !== bdEntrySeq || state.openSlug !== `${BD}:${id}`) return true;
    renderBungieDetail(res);
  } catch (err) {
    if (seq !== bdEntrySeq || state.openSlug !== `${BD}:${id}`) return true;
    title.textContent = "Bungie data";
    const text =
      err?.status === 404
        ? "That entry is not in the Bungie data. The next sync may have removed it."
        : errorText(err, "Bungie data is searched live, so it needs a connection.");
    body.innerHTML = `
      <div class="empty">
        <span data-icon="${err?.code === "offline" ? "wifiOff" : "alert"}"></span>
        <p>${escapeHtml(text)}</p>
        ${err?.status === 404 ? "" : `<button class="btn btn-quiet small" type="button" data-bd-retry="${escapeHtml(id)}">Try again</button>`}
      </div>`;
    hydrateIcons(body);
  }
  return true;
}

// ---------------------------------------------------------------------------
// Detail panel
// ---------------------------------------------------------------------------

// The curated row's references into Bungie's manifest, each a link to its
// Bungie data entry where there is one.
function bungieHtml(bungie) {
  const refs = Object.entries(bungie ?? {}).filter(
    ([game, ref]) => (game === "d1" || game === "d2") && ref && typeof ref === "object" && /^\d{1,12}$/.test(String(ref.hash)),
  );
  const text = refs.map(([game, ref]) => `${game === "d1" ? "D1" : "D2"} ${ref.def ?? "definition"} ${ref.hash}`);
  const html = refs.map(([game, ref], i) => {
    const kind = DEF_KIND[ref.def];
    return kind
      ? `<a class="ib-bdlink" href="${escapeHtml(bdPath(kind, game, ref.hash))}">${escapeHtml(text[i])}</a>`
      : escapeHtml(text[i]);
  });
  return refs.length
    ? `<p class="muted ib-hash ib-line"><span>Bungie manifest: ${html.join(" / ")}</span>${copyBtn(text.join(" / "), "manifest reference")}</p>`
    : "";
}

// A small button at the end of a line that copies that line's value.
function copyBtn(text, what) {
  if (text == null || text === "") return "";
  return `<button class="ib-copy" type="button" data-copy="${escapeHtml(String(text))}" aria-label="Copy ${escapeHtml(what)}" title="Copy"><span data-icon="copy"></span></button>`;
}

// details JSON as plain text, for copying.
function detailsPlain(value) {
  if (value == null) return "";
  if (Array.isArray(value)) return value.map(detailsPlain).filter(Boolean).join(", ");
  if (typeof value === "object") {
    return Object.entries(value)
      .map(([k, v]) => `${prettyKey(k)}: ${detailsPlain(v)}`)
      .join("\n");
  }
  return String(value);
}

function renderDetail(table, row) {
  const own = Object.keys(row).filter((key) => !CORE_KEYS.has(key) && key !== "created_at" && key !== "lore");
  const facts = own
    .map((key) => [FIELD_LABEL[key] ?? prettyKey(key), fieldHtml(table, key, row[key]), fieldText(table, key, row[key])])
    .filter(([, html]) => html);

  const sources = (row.source_urls ?? [])
    .map(safeUrl)
    .filter(Boolean)
    .map(
      (url) =>
        `<li><a class="ib-source" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(hostOf(url))}<span data-icon="externalLink"></span></a>${copyBtn(url, "link")}</li>`,
    )
    .join("");

  const pictures = refPictures(row.bungie);
  const title = modal.querySelector("#infobaseModalTitle");
  title.innerHTML = `${bungieImg(pictures.icon, "ib-title-icon")}<span>${escapeHtml(row.name)}</span>${copyBtn(row.name, "name")}`;
  hydrateIcons(title);
  const body = modal.querySelector('[data-ib="detail"]');
  if (typeof row.tier === "string" && row.tier) body.dataset.tier = row.tier;
  else delete body.dataset.tier;
  body.innerHTML = `
    ${bungieImg(pictures.image, "ib-art")}
    <p class="section-label">${escapeHtml(LABEL[table])}</p>
    <div class="ib-badges">${gameBadges(row.games)}</div>
    ${row.summary ? `<p class="ib-lead ib-line"><span>${escapeHtml(row.summary)}</span>${copyBtn(row.summary, "summary")}</p>` : ""}
    ${facts.length ? `<dl class="ib-dl">${facts.map(([label, html, text]) => `<dt>${escapeHtml(label)}</dt><dd class="ib-line"><span>${html}</span>${copyBtn(text, label)}</dd>`).join("")}</dl>` : ""}
    ${detailsTopHtml(row.details)}
    ${row.lore ? `<p class="section-label ib-line"><span>Lore</span>${copyBtn(row.lore, "lore")}</p><div class="ib-lore">${escapeHtml(row.lore)}</div>` : ""}
    ${sources ? `<p class="section-label">Sources</p><ul class="ib-sources">${sources}</ul>` : ""}
    ${bungieHtml(row.bungie)}`;
  hydrateIcons(body);
}

function openDetail(table, slug, { push = true } = {}) {
  const row = nameIndex.get(`${table}:${slug}`);
  if (!row) return false;
  state.openSlug = `${table}:${slug}`;
  renderDetail(table, row);
  openModal("infobaseModal");
  modal.querySelector(".modal").scrollTop = 0;
  if (push) setPath(table, slug);
  return true;
}

// Keeps the address in step with what is on screen, without a new history
// entry per click. Only while the info base is the view on show.
function setPath(table, slug) {
  if (routeParts()[0] !== "infobase") return;
  navigate(pathFor(table, slug), { replace: true, silent: true });
}

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------

async function load() {
  state.loading = !state.data;
  state.failed = null;
  if (!state.data) {
    const saved = await readSaved();
    if (saved?.tables) {
      state.data = saved;
      indexRows();
    }
  }
  state.loading = !state.data;
  renderAll();
  applyPath();

  try {
    const fresh = await call("GET", "/api/infobase?bundle=1");
    state.offline = false;
    if (fresh?.tables && fresh.version !== state.data?.version) {
      state.data = { version: fresh.version, tables: fresh.tables, savedAt: Date.now() };
      indexRows();
      await writeSaved(state.data);
    } else if (state.data) {
      // Same content: just note that it was checked now.
      state.data.savedAt = Date.now();
      await writeSaved(state.data);
    }
  } catch (err) {
    if (err?.code === "offline" || !navigator.onLine) state.offline = true;
    else if (!state.data) state.failed = errorText(err);
    else state.offline = true; // a stale copy is still the best thing to show
  }
  state.loading = false;
  renderAll();
  applyPath();
}

// The curated tables for other views (the question form's page picker):
// what this view already holds, else the saved copy, else a fresh fetch,
// which is saved for next time. Throws only when none of those work.
export async function infobaseTables() {
  if (state.data?.tables) return state.data.tables;
  const saved = await readSaved();
  if (saved?.tables) return saved.tables;
  const fresh = await call("GET", "/api/infobase?bundle=1");
  if (!fresh?.tables) throw new Error("empty");
  await writeSaved({ version: fresh.version, tables: fresh.tables, savedAt: Date.now() });
  return fresh.tables;
}

// Weapons and armor: the saved copy shows at once; then, if the server's
// version differs, every page is fetched again and saved. A failed or offline
// load is only tried again on "Try again", on choosing the tab again, or when
// the connection comes back, never in a loop.
const gearLoads = {};

function ensureGear(table) {
  if (!GEAR.has(table)) return;
  gearLoads[table] ??= loadGear(table);
}

function retryGear(table) {
  if (gearLoads[table] && state.gear[table]?.loading) return;
  delete gearLoads[table];
  ensureGear(table);
}

function gearChanged(table) {
  if (state.category !== table) return;
  renderBanner();
  renderFilters();
  renderList();
}

async function loadGear(table) {
  const g = (state.gear[table] ??= { rows: null });
  g.loading = true;
  g.failed = null;
  g.loaded = 0;
  gearChanged(table);

  if (!g.rows) {
    const saved = await readSaved(`gear:${table}`);
    if (saved?.rows) {
      Object.assign(g, { rows: saved.rows, version: saved.version, savedAt: saved.savedAt });
      indexRows();
      gearChanged(table);
      applyPath();
    }
  }

  try {
    const { version } = await call("GET", `/api/infobase?table=${table}&version=1`);
    if (version !== g.version || !g.rows) {
      const rows = [];
      // The version in the address keeps the edge cache from mixing two syncs.
      for (let page = 0; ; page++) {
        const res = await call("GET", `/api/infobase?table=${table}&page=${page}&v=${encodeURIComponent(version)}`, undefined, { timeout: 30000 });
        rows.push(...(res.rows ?? []));
        g.loaded = rows.length;
        if (!g.rows) gearChanged(table);
        if (!res.more) break;
      }
      Object.assign(g, { rows, version, savedAt: Date.now() });
      indexRows();
      await writeSaved({ rows, version, savedAt: g.savedAt }, `gear:${table}`);
    }
    g.offline = false;
  } catch (err) {
    if (err?.code === "offline" || !navigator.onLine || g.rows) g.offline = true;
    else g.failed = errorText(err);
  }
  g.loading = false;
  gearChanged(table);
  applyPath();
}

// Reads /infobase/<category>/<slug> and moves the view to match.
function applyPath() {
  const [view, table, slug, entry] = routeParts();
  // Back or forward to an address with no row in it: close the open one.
  const rowPart = table === BD ? entry : slug;
  if ((view !== "infobase" || !rowPart) && state.openSlug) closeModal("infobaseModal");
  if (view !== "infobase") return;
  if (table === BD) {
    applyBungiePath(slug, entry);
    return;
  }
  if (table && Object.hasOwn(LABEL, table) && table !== state.category) {
    state.category = table;
    state.page = 0;
    state.filters = {};
    renderAll();
  }
  ensureGear(state.category);
  const ready = GEAR.has(table) ? state.gear[table]?.rows : state.data;
  if (table && slug && ready && state.openSlug !== `${table}:${slug}`) {
    openDetail(table, slug, { push: false });
  }
}

// /infobase/bungie[/<kind>[/<entry>]]
function applyBungiePath(kind, entry) {
  let changed = false;
  if (state.category !== BD) {
    state.category = BD;
    state.page = 0;
    state.filters = {};
    changed = true;
  }
  const next = kind && (BD_LABEL[kind] || kind === "all") ? kind : state.bd.kind;
  if (next !== state.bd.kind) {
    state.bd.kind = next;
    state.bd.category = "";
    state.page = 0;
    changed = true;
  }
  if (changed) renderAll();
  loadBungie();
  if (entry && state.openSlug !== `${BD}:${entry}`) openBungieEntry(entry, { push: false });
}

// ---------------------------------------------------------------------------
// Wiring
// ---------------------------------------------------------------------------

function selectCategory(id) {
  state.category = id;
  state.page = 0;
  state.filters = {};
  const g = state.gear[id];
  if (g?.failed || g?.offline) retryGear(id);
  else ensureGear(id);
  setPath(id);
  renderAll();
  if (id === BD) loadBungie();
  revealTab();
}

function bind() {
  root.addEventListener("click", (event) => {
    const tab = event.target.closest("[data-cat]");
    if (tab) return selectCategory(tab.dataset.cat);

    const game = event.target.closest("[data-game]");
    if (game) {
      state.game = game.dataset.game;
      state.page = 0;
      if (state.category === BD) {
        renderGames();
        loadBungie();
        return undefined;
      }
      renderFilters();
      renderGames();
      renderList();
      return undefined;
    }

    if (event.target.closest("[data-ib-retry]")) {
      if (state.category === BD) loadBungie({ force: true });
      else if (GEAR.has(state.category)) retryGear(state.category);
      else load();
      return undefined;
    }

    const filter = event.target.closest("[data-filter]");
    if (filter) {
      const { filter: field, value } = filter.dataset;
      if (state.category === BD) {
        if (field === "category") {
          state.bd.category = value;
        } else {
          state.bd.kind = value || "all";
          state.bd.category = "";
          setPath(BD);
        }
        state.page = 0;
        renderFilters();
        loadBungie();
        return undefined;
      }
      if (value) state.filters[field] = value;
      else delete state.filters[field];
      state.page = 0;
      renderFilters();
      renderList();
      return undefined;
    }

    const pageBtn = event.target.closest("[data-page]");
    if (pageBtn && !pageBtn.disabled) {
      state.page = Number(pageBtn.dataset.page);
      if (state.category === BD) loadBungie();
      else renderList();
      // Back to the top of the list, where the new page starts.
      q("count").scrollIntoView({ block: "start", behavior: "smooth" });
      return undefined;
    }

    const card = event.target.closest(".ib-card");
    if (card?.dataset.bd) openBungieEntry(card.dataset.bd);
    else if (card) openDetail(card.dataset.table, card.dataset.slug);
    return undefined;
  });

  q("tabs").addEventListener("keydown", (event) => {
    const ids = CATEGORIES.map(([id]) => id);
    const at = ids.indexOf(state.category);
    let next = at;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (at + 1) % ids.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (at - 1 + ids.length) % ids.length;
    else return;
    event.preventDefault();
    selectCategory(ids[next]);
    document.getElementById(`ib-tab-${ids[next]}`)?.focus();
  });

  q("size").addEventListener("change", (event) => {
    const size = Number(event.target.value);
    if (!PAGE_SIZES.includes(size)) return;
    // Stay near the same entries: the page that holds the first one shown.
    const first = state.page * state.pageSize;
    state.pageSize = size;
    state.page = Math.floor(first / size);
    localStorage.setItem(PAGE_SIZE_KEY, String(size));
    if (state.category === BD) loadBungie();
    else renderList();
  });

  q("search").addEventListener("input", (event) => {
    state.query = event.target.value;
    state.page = 0;
    // Bungie data asks the server, so wait for a pause in the typing.
    clearTimeout(bdSearchTimer);
    if (state.category === BD) {
      bdSearchTimer = setTimeout(loadBungie, 300);
      return;
    }
    renderFilters();
    renderList();
  });

  // Links to other rows inside the detail panel.
  modal.addEventListener("click", async (event) => {
    const copy = event.target.closest(".ib-copy");
    if (copy) {
      const ok = await copyText(copy.dataset.copy);
      toast(ok ? "Copied." : "Could not copy that.", { kind: ok ? "ok" : "error" });
      if (ok) {
        const icon = copy.querySelector("[data-icon]");
        icon.setAttribute("data-icon", "check");
        hydrateIcons(copy);
        setTimeout(() => {
          icon.setAttribute("data-icon", "copy");
          hydrateIcons(copy);
        }, 1200);
      }
      return;
    }
    const retry = event.target.closest("[data-bd-retry]");
    if (retry) {
      openBungieEntry(retry.dataset.bdRetry, { push: false });
      return;
    }
    // Links to Bungie data entries (a.ib-bdlink) are plain addresses: the
    // router moves to them and applyPath opens the entry.
    const link = event.target.closest("a.ib-link");
    if (!link) return;
    event.preventDefault();
    if (state.category !== link.dataset.table) {
      state.category = link.dataset.table;
      state.page = 0;
      state.filters = {};
    }
    openDetail(link.dataset.table, link.dataset.slug);
    renderAll();
  });

  // When the panel closes by any route (button, backdrop, Escape), drop the
  // slug from the address so a reload does not reopen it.
  new MutationObserver(() => {
    if (modal.classList.contains("hidden") && state.openSlug) {
      state.openSlug = null;
      setPath(state.category);
    }
  }).observe(modal, { attributes: true, attributeFilter: ["class"] });

  onRoute(applyPath);
  window.addEventListener("online", () => {
    if (state.category === BD && (state.bd.offline || state.bd.failed)) loadBungie({ force: true });
    if (GEAR.has(state.category) && (state.gear[state.category]?.offline || state.gear[state.category]?.failed)) retryGear(state.category);
    if (state.offline || !state.data) load();
  });
  window.addEventListener("offline", () => {
    state.offline = Boolean(state.data);
    renderBanner();
  });
}

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

export function mount(el) {
  if (state.mounted) return;
  state.mounted = true;
  root = el;
  root.innerHTML = shellHtml();

  const holder = document.createElement("div");
  holder.innerHTML = modalHtml();
  modal = holder.firstElementChild;
  document.body.appendChild(modal);

  hydrateIcons(root);
  hydrateIcons(modal);
  // A picture Bungie no longer serves is removed rather than shown broken.
  document.addEventListener(
    "error",
    (event) => {
      const img = event.target;
      if (img instanceof HTMLImageElement && /\bib-(icon|title-icon|art)\b/.test(img.className)) img.remove();
    },
    true,
  );
  bind();
  renderAll();
  load();
}

// app.js calls this on every visit: take any deep link, and refresh if the
// last attempt left us offline or empty.
export function show() {
  if (!state.mounted) return;
  applyPath();
  if (!state.data && !state.loading) load();
}

// The top bar's search: Bungie data, every kind, both games, this text.
export function searchEverything(text) {
  if (!state.mounted) return;
  closeModal("infobaseModal");
  state.category = BD;
  state.bd.kind = "all";
  state.bd.category = "";
  state.game = "all";
  state.filters = {};
  state.page = 0;
  state.query = String(text ?? "").slice(0, 120);
  q("search").value = state.query;
  setPath(BD);
  renderAll();
  loadBungie();
}

// Kept so other code can close the panel, e.g. when the view changes.
export function hideDetail() {
  closeModal("infobaseModal");
}
