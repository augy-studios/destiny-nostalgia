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
// Pictures are Bungie's own, but the page never asks Bungie for them: the
// server swaps each picture's path for an opaque token, and js/image-blob.js
// fetches the bytes from our own /api/image route and shows them as blob:
// pictures. The pictures come from the sync (manifest rows, and the bungie
// references on curated rows). Its addresses are /infobase/bungie/<kind> and
// /infobase/bungie/<kind>/<game>-<kind>-<hash>.
//
// Naming note: the field names of rows and API replies (for example
// tierTypeName, activityTypeName, refs, foundIn) are written by the server
// and the sync, so they are kept exactly as they arrive.

import { call, errorText } from "./api.js";
import { navigate, onRoute, routeParts } from "./router.js";
import { escapeHtml, hydrateIcons, openModal, closeModal, copyText, shareOrCopy, toast } from "./ui.js";
import { mountWeeklyPage } from "./weekly.js";
import { showPictures } from "./image-blob.js";
import { showLibrary, stopLibrary } from "./soundtrack/library-view.js";
import { exoticBlocksHtml, perkFoundBy, perkNamesOf, perkReason } from "./infobase-perks.js";

// The category tabs: [table name, label shown on the tab].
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
  ["soundtracks", "Soundtracks"],
  ["bungie", "Bungie data"],
  ["weekly-reset", "Weekly reset"],
];
const CATEGORY_LABELS = Object.fromEntries(CATEGORIES);

// The category tabs for other code (the top bar's suggestions), as a copy:
// a list of [table name, label shown on the tab].
export function infobaseCategories() {
  return CATEGORIES.map(([id, label]) => {
    return [id, label];
  });
}

// The name of the event fired on document whenever the curated tables or a
// gear list change here, so the top bar's suggestions can read them again.
export const INFOBASE_DATA_EVENT = "dct:infobase-data";

// Tells other code (the top bar's suggestions) that the data changed.
function announceDataChange() {
  document.dispatchEvent(new CustomEvent(INFOBASE_DATA_EVENT));
}

// Bungie data: its kinds (the server's BUNGIE_KINDS), and which kind each
// manifest definition belongs to, to link a curated row's reference.
const BUNGIE_CATEGORY = "bungie";
// The weekly reset page: not a table, it draws itself (js/weekly.js).
const WEEKLY_CATEGORY = "weekly-reset";
// The game soundtracks, which js/soundtrack/library-view.js loads and draws.
const SOUNDTRACK_CATEGORY = "soundtracks";
const BUNGIE_KINDS = [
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
const BUNGIE_KIND_LABELS = Object.fromEntries(BUNGIE_KINDS);
// The Items kind's type groups (the sync's ITEM_CATEGORIES), in this order.
const ITEM_TYPES = [
  "Weapon", "Armour", "Ornament", "Shader", "Emote", "Ship", "Vehicle", "Ghost", "Emblem", "Transmat",
  "Finisher", "Mod", "Perk", "Engram", "Package", "Quest", "Bounty", "Consumable", "Material", "Other",
];
const DEFINITION_TO_KIND = {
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
// An entry id looks like "d2-items-12345": game, kind, then the hash.
const BUNGIE_ENTRY_PATTERN = /^(d1|d2)-([a-z]+)-(\d{1,12})$/;

// Builds an entry id such as "d2-items-12345" from its three parts.
function buildBungieEntryId(game, kind, hash) {
  return `${game}-${kind}-${hash}`;
}

// An <img> for a Bungie picture, from the token the server made for it. It
// has no src: call showPictures on the container once the html is on the page
// and the picture arrives as a blob: address. Returns an empty string for a
// missing value or anything that is not a token (such as a raw path from an
// old saved copy).
const PICTURE_TOKEN_PATTERN = /^~[A-Za-z0-9_-]{40,400}$/;
export function bungieImageHtml(token, cssClass) {
  if (typeof token !== "string" || !PICTURE_TOKEN_PATTERN.test(token)) {
    return "";
  }
  return `<img class="${cssClass}" data-picture="${token}" alt="" decoding="async">`;
}

// A curated row's pictures, from its Bungie references (Destiny 2 first):
// { icon, image }, each a picture token or null.
export function referencePictures(bungie) {
  let destinyTwo = null;
  let destinyOne = null;
  if (bungie !== null && bungie !== undefined) {
    destinyTwo = bungie.d2;
    destinyOne = bungie.d1;
  }
  let destinyTwoIcon = null;
  let destinyTwoImage = null;
  if (destinyTwo !== null && destinyTwo !== undefined) {
    destinyTwoIcon = destinyTwo.icon;
    destinyTwoImage = destinyTwo.image;
  }
  let destinyOneIcon = null;
  let destinyOneImage = null;
  if (destinyOne !== null && destinyOne !== undefined) {
    destinyOneIcon = destinyOne.icon;
    destinyOneImage = destinyOne.image;
  }
  let icon = destinyTwoIcon;
  if (!icon) {
    icon = destinyOneIcon;
  }
  if (!icon) {
    icon = null;
  }
  let image = destinyTwoImage;
  if (!image) {
    image = destinyOneImage;
  }
  if (!image) {
    image = null;
  }
  return { icon, image };
}

// Thousands of rows each, with lore: not in the bundle. Each is fetched in
// pages the first time its tab opens, and saved on its own for offline use.
const GEAR_TABLES = new Set(["weapons", "armor"]);

// Every list is split into pages. The size is the person's choice, kept.
const PAGE_SIZES = [10, 25, 50, 100];
const PAGE_SIZE_STORAGE_KEY = "destinycorridors.ibPageSize";

// Reads the page size the person chose last time (25 when none or invalid).
function savedPageSize() {
  const storedSize = Number(localStorage.getItem(PAGE_SIZE_STORAGE_KEY));
  if (PAGE_SIZES.includes(storedSize)) {
    return storedSize;
  }
  return 25;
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

// The IndexedDB database, object store and key that hold the saved bundle.
const DATABASE_NAME = "destinycorridors";
const STORE_NAME = "infobase";
const BUNDLE_KEY = "bundle";

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

// True when the value is null or undefined (but not 0, "" or false).
function isMissing(value) {
  return value === null || value === undefined;
}

// Adds up a list of numbers.
function sumNumbers(numbers) {
  let total = 0;
  for (const number of numbers) {
    total = total + number;
  }
  return total;
}

// Reads one field of an error that might be null or undefined.
function readErrorField(error, fieldName) {
  if (isMissing(error)) {
    return undefined;
  }
  return error[fieldName];
}

// True when the request failed because the browser has no connection.
function isOfflineError(error) {
  if (readErrorField(error, "code") === "offline") {
    return true;
  }
  return !navigator.onLine;
}

// The "info" object of a Bungie entry, or an empty one when it has none.
function readEntryInfo(entry) {
  if (isMissing(entry.info)) {
    return {};
  }
  return entry.info;
}

// ---------------------------------------------------------------------------
// Saved copy (IndexedDB). If it is unavailable, the view still works online.
// ---------------------------------------------------------------------------

// Opens the database, creating the object store the first time.
function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("no indexedDB"));
      return;
    }
    const openRequest = indexedDB.open(DATABASE_NAME, 1);
    openRequest.onupgradeneeded = () => {
      if (!openRequest.result.objectStoreNames.contains(STORE_NAME)) {
        openRequest.result.createObjectStore(STORE_NAME);
      }
    };
    openRequest.onsuccess = () => {
      resolve(openRequest.result);
    };
    openRequest.onerror = () => {
      reject(openRequest.error);
    };
  });
}

// Reads a saved value. Gives null when nothing is saved or anything fails.
async function readSaved(key = BUNDLE_KEY) {
  try {
    const database = await openDatabase();
    return await new Promise((resolve) => {
      const getRequest = database.transaction(STORE_NAME).objectStore(STORE_NAME).get(key);
      getRequest.onsuccess = () => {
        if (isMissing(getRequest.result)) {
          resolve(null);
        } else {
          resolve(getRequest.result);
        }
      };
      getRequest.onerror = () => {
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

// Saves a value. Failures are ignored: the copy just will not survive a reload.
async function writeSaved(value, key = BUNDLE_KEY) {
  try {
    const database = await openDatabase();
    await new Promise((resolve) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put(value, key);
      transaction.oncomplete = () => {
        resolve();
      };
      transaction.onerror = () => {
        resolve();
      };
      transaction.onabort = () => {
        resolve();
      };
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
  // requestNumber counts the list requests, so late answers can be dropped.
  bungie: {
    kind: "lore",
    category: "",
    types: null,
    typesKey: null,
    rows: null,
    rowsKind: null,
    total: 0,
    counts: null,
    synced: null,
    listKey: null,
    countsKey: null,
    loading: false,
    failed: null,
    offline: false,
    requestNumber: 0,
  },
};

let root = null;
let modal = null;
let nameIndex = new Map(); // "table:slug" -> row

// Rebuilds the lookup from "table:slug" to row, over every table and gear list.
function indexRows() {
  nameIndex = new Map();
  let tables = {};
  if (state.data && !isMissing(state.data.tables)) {
    tables = state.data.tables;
  }
  for (const [table, rows] of Object.entries(tables)) {
    for (const row of rows) {
      nameIndex.set(`${table}:${row.slug}`, row);
    }
  }
  for (const [table, gearState] of Object.entries(state.gear)) {
    let gearRows = [];
    if (!isMissing(gearState.rows)) {
      gearRows = gearState.rows;
    }
    for (const row of gearRows) {
      nameIndex.set(`${table}:${row.slug}`, row);
    }
  }
}

// The loaded rows of a weapons or armor list (undefined before it loads).
function readGearRows(table) {
  const gearState = state.gear[table];
  if (gearState) {
    return gearState.rows;
  }
  return undefined;
}

// The rows of any table, or an empty list when they are not loaded yet.
function tableRows(table) {
  if (GEAR_TABLES.has(table)) {
    const gearRows = readGearRows(table);
    if (isMissing(gearRows)) {
      return [];
    }
    return gearRows;
  }
  if (!state.data || isMissing(state.data.tables)) {
    return [];
  }
  const rows = state.data.tables[table];
  if (isMissing(rows)) {
    return [];
  }
  return rows;
}

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

// "released_on" becomes "Released on".
function prettyKey(key) {
  const text = String(key).replace(/_/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// "2014-09-09..." becomes a short local date; anything else is returned as is.
function formatDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value;
  }
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}

// The small D1 / D2 badges for a list of games.
function gameBadges(games) {
  let gameList = [];
  if (!isMissing(games)) {
    gameList = games;
  }
  return gameList
    .map((game) => {
      let badgeText = "D2";
      if (game === "d1") {
        badgeText = "D1";
      }
      return `<span class="badge ib-game">${badgeText}</span>`;
    })
    .join("");
}

// The address of a table, or of one row in it. The Bungie data address
// also carries the kind that is on show.
function pathFor(table, slug) {
  if (table === BUNGIE_CATEGORY) {
    let slugPart = "";
    if (slug) {
      slugPart = `/${encodeURIComponent(slug)}`;
    }
    return `/infobase/${BUNGIE_CATEGORY}/${state.bungie.kind}${slugPart}`;
  }
  return buildTablePath(table, slug);
}

// The address of an info base tab, or of one row in it when slug is given:
// "/infobase/releases" or "/infobase/releases/forsaken". For every tab but
// Bungie data (see buildBungieEntryPath); the top bar's suggestions use it
// too.
export function buildTablePath(table, slug) {
  let slugPart = "";
  if (slug) {
    slugPart = `/${encodeURIComponent(slug)}`;
  }
  return `/infobase/${encodeURIComponent(table)}${slugPart}`;
}

// The address of one Bungie data entry of a given kind.
export function buildBungieEntryPath(kind, game, hash) {
  return `/infobase/${BUNGIE_CATEGORY}/${kind}/${buildBungieEntryId(game, kind, hash)}`;
}

// True for values that show nothing: null, undefined, "" and empty lists.
function isEmptyFieldValue(value) {
  if (isMissing(value) || value === "") {
    return true;
  }
  return Array.isArray(value) && value.length === 0;
}

// A field value as plain text (cards).
function fieldText(table, key, value) {
  if (isEmptyFieldValue(value)) {
    return "";
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        return fieldText(table, key, item);
      })
      .filter(Boolean)
      .join(", ");
  }
  if (/_on$/.test(key)) {
    return formatDate(value);
  }
  const targetTable = LINK_TABLE[key];
  if (targetTable) {
    const linkedRow = nameIndex.get(`${targetTable}:${value}`);
    if (linkedRow) {
      return linkedRow.name;
    }
  }
  return String(value);
}

// A field value as HTML, with links to the rows it names (detail panel).
function fieldHtml(table, key, value) {
  if (isEmptyFieldValue(value)) {
    return "";
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        return fieldHtml(table, key, item);
      })
      .filter(Boolean)
      .join(", ");
  }
  const targetTable = LINK_TABLE[key];
  if (targetTable) {
    const linkedRow = nameIndex.get(`${targetTable}:${value}`);
    if (linkedRow) {
      return `<a class="ib-link" href="${escapeHtml(pathFor(targetTable, linkedRow.slug))}" data-table="${escapeHtml(targetTable)}" data-slug="${escapeHtml(linkedRow.slug)}">${escapeHtml(linkedRow.name)}</a>`;
    }
  }
  return escapeHtml(fieldText(table, key, value));
}

// Free form `details` JSON: strings, lists and nested objects, a few levels deep.
function detailsHtml(value, depth = 0) {
  if (isMissing(value) || value === "") {
    return "";
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return `<p>${escapeHtml(String(value))}</p>`;
  }
  if (depth > 3) {
    return "";
  }
  if (Array.isArray(value)) {
    const itemHtmlList = value
      .map((item) => {
        return detailsHtml(item, depth + 1);
      })
      .filter(Boolean);
    if (itemHtmlList.length === 0) {
      return "";
    }
    const listItems = itemHtmlList
      .map((itemHtml) => {
        return `<li>${itemHtml}</li>`;
      })
      .join("");
    return `<ul class="ib-list">${listItems}</ul>`;
  }
  if (typeof value === "object") {
    const labelledRows = Object.entries(value)
      .map(([key, innerValue]) => {
        return [key, detailsHtml(innerValue, depth + 1)];
      })
      .filter((labelledRow) => {
        return Boolean(labelledRow[1]);
      });
    if (labelledRows.length === 0) {
      return "";
    }
    const definitionItems = labelledRows
      .map(([key, innerHtml]) => {
        return `<dt>${escapeHtml(prettyKey(key))}</dt><dd>${innerHtml}</dd>`;
      })
      .join("");
    return `<dl class="ib-dl">${definitionItems}</dl>`;
  }
  return "";
}

// The top level of details as label rows, each with its own copy button.
function detailsTopHtml(details) {
  if (!details || typeof details !== "object" || Array.isArray(details)) {
    return detailsHtml(details);
  }
  const labelledRows = Object.entries(details)
    .map(([key, value]) => {
      return [key, detailsHtml(value, 1), detailsPlain(value)];
    })
    .filter((labelledRow) => {
      return Boolean(labelledRow[1]);
    });
  if (labelledRows.length === 0) {
    return "";
  }
  const definitionItems = labelledRows
    .map(([key, valueHtml, valueText]) => {
      return `<dt>${escapeHtml(prettyKey(key))}</dt><dd class="ib-line"><span>${valueHtml}</span>${copyButtonHtml(valueText, prettyKey(key))}</dd>`;
    })
    .join("");
  return `<dl class="ib-dl">${definitionItems}</dl>`;
}

// Gives the address back only when it is a plain http or https one.
function safeUrl(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

// The host name of an address without "www.", or the text itself if it is
// not an address.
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

// Every source of a weapon or armour row, both games together, for search
// ("vault of glass" finds what drops there). Empty for other rows.
function sourceTextsOf(row) {
  const sourceByGame = sourceByGameOf(row);
  if (sourceByGame === null) {
    return [];
  }
  return GEAR_SOURCE_GAMES.flatMap(([game]) => {
    return sourceByGame[game];
  });
}

// A row's own searchable text, in lower case: name, summary, rarity, types,
// aliases and sources. Its exotic perks and catalysts are searched as well,
// but apart, so that the card can say when only they matched.
function ownSearchText(row) {
  let aliases = [];
  if (!isMissing(row.aliases)) {
    aliases = row.aliases;
  }
  return [row.name, row.summary, row.tier, row.weapon_type, row.armor_type, ...aliases, ...sourceTextsOf(row)]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

// True when a row is in the chosen game and has every search word in its
// own text or in the names of its exotic perks and catalysts.
function matches(row, query, game) {
  let rowGames = [];
  if (!isMissing(row.games)) {
    rowGames = row.games;
  }
  if (game !== "all" && !rowGames.includes(game)) {
    return false;
  }
  if (!query) {
    return true;
  }
  const perkNames = perkNamesOf(row).map((entry) => {
    return entry.name;
  });
  const searchableText = `${ownSearchText(row)} ${perkNames.join(" ").toLowerCase()}`;
  return query.split(/\s+/).every((word) => {
    return searchableText.includes(word);
  });
}

// The chosen filters apply to the current category only; skipField leaves one
// out (to count the choices in that filter's own row).
function passesFilters(table, row, skipField = null) {
  if (table !== state.category) {
    return true;
  }
  for (const [field, chosenValue] of Object.entries(state.filters)) {
    if (field === skipField) {
      continue;
    }
    let rowValue = row[field];
    if (isMissing(rowValue)) {
      rowValue = "";
    }
    if (String(rowValue) !== chosenValue) {
      return false;
    }
  }
  return true;
}

// The rows of a table that pass the game, search and filter choices.
function visibleRows(table = state.category, skipField = null) {
  const rows = tableRows(table);
  const query = state.query.trim().toLowerCase();
  return rows.filter((row) => {
    return matches(row, query, state.game) && passesFilters(table, row, skipField);
  });
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

// The empty page frame: header, category tabs, filters, search and the list.
function shellHtml() {
  const pageSizeOptionsHtml = PAGE_SIZES.map((size) => {
    let selectedAttribute = "";
    if (size === state.pageSize) {
      selectedAttribute = " selected";
    }
    return `<option value="${size}"${selectedAttribute}>${size}</option>`;
  }).join("");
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
              <select class="field" data-ib="size">${pageSizeOptionsHtml}</select>
            </label>
          </div>
          <div class="ib-count-row">
            <p class="muted ib-count" data-ib="count" aria-live="polite"></p>
          </div>
          <div class="ib-perk-hits" data-ib="perkhits" hidden></div>
          <div class="ib-cards" data-ib="cards" role="tabpanel"></div>
          <nav class="ib-pager" data-ib="pager" aria-label="Pages"></nav>
        </div>
      </div>
    </div>`;
}

// Shares the page the detail panel shows: the phone's share sheet where
// there is one, otherwise the link is copied. The address bar already holds
// the row's own address (/infobase/<table>/<slug>), which also gives the
// link its own preview picture and title.
async function shareOpenPage() {
  const pageAddress = `${location.origin}${location.pathname}`;
  const titleElement = modal.querySelector("#infobaseModalTitle");
  let pageTitle = "Destiny Corridors Trivia";
  if (titleElement && titleElement.textContent.trim() !== "") {
    pageTitle = `${titleElement.textContent.trim()} | Destiny Corridors Trivia`;
  }
  const outcome = await shareOrCopy({ title: pageTitle, url: pageAddress });
  if (outcome === "copied") {
    toast("Link copied.", { kind: "ok" });
  } else if (outcome === "failed") {
    toast("Couldn't share or copy the link.", { kind: "error" });
  }
}

// The key that names a card's entry, in the same form as state.openSlug:
// "<table>:<slug>" for an info base row, "bungie:<id>" for Bungie data.
function cardEntryKey(card) {
  if (card.dataset.bd) {
    return `${BUNGIE_CATEGORY}:${card.dataset.bd}`;
  }
  return `${card.dataset.table}:${card.dataset.slug}`;
}

// The cards on the page of the list that is on show, in order.
function pageCards() {
  const cards = findPart("cards");
  if (cards === null) {
    return [];
  }
  return Array.from(cards.querySelectorAll(".ib-card"));
}

// Where the open entry sits among the page's cards: its index, or -1 when
// it isn't on this page (such as a row opened from a link in another one).
function openCardIndex() {
  const cards = pageCards();
  for (let cardIndex = 0; cardIndex < cards.length; cardIndex += 1) {
    if (cardEntryKey(cards[cardIndex]) === state.openSlug) {
      return cardIndex;
    }
  }
  return -1;
}

// Shows the detail panel's Previous and Next buttons and the "3 of 24"
// count when the open entry is on the page, and turns off the button that
// would go past either end. They hide when the entry isn't on the page.
function updateStepper() {
  const stepper = modal.querySelector('[data-ib="stepper"]');
  if (stepper === null) {
    return;
  }
  const cards = pageCards();
  const cardIndex = openCardIndex();
  if (cardIndex === -1 || cards.length < 2) {
    stepper.hidden = true;
    return;
  }
  stepper.hidden = false;
  modal.querySelector('[data-ib="stepcount"]').textContent = `${cardIndex + 1} of ${cards.length}`;
  modal.querySelector('[data-ib-step="-1"]').disabled = cardIndex === 0;
  modal.querySelector('[data-ib-step="1"]').disabled = cardIndex === cards.length - 1;
}

// Opens the entry before (direction -1) or after (direction 1) the open one
// on the page, if there is one, and scrolls the list behind to its card so
// closing the panel lands near it.
function stepEntry(direction) {
  const cards = pageCards();
  const cardIndex = openCardIndex();
  if (cardIndex === -1) {
    return;
  }
  const targetCard = cards[cardIndex + direction];
  if (targetCard === undefined) {
    return;
  }
  if (targetCard.dataset.bd) {
    openBungieEntry(targetCard.dataset.bd);
  } else {
    openDetail(targetCard.dataset.table, targetCard.dataset.slug);
  }
  targetCard.scrollIntoView({ block: "nearest" });
}

// The detail panel (a modal) that shows one row in full.
function modalHtml() {
  return `
    <div class="modal-backdrop hidden" id="infobaseModal">
      <div class="modal glass ib-modal" role="dialog" aria-modal="true" aria-labelledby="infobaseModalTitle">
        <div class="modal-head">
          <h2 id="infobaseModalTitle"></h2>
          <div class="ib-modal-actions">
            <div class="ib-stepper" data-ib="stepper" hidden>
              <button class="icon-btn small" type="button" data-ib-step="-1" aria-label="Previous entry" title="Previous entry">
                <span data-icon="chevronLeft"></span>
              </button>
              <span class="ib-step-count muted" data-ib="stepcount"></span>
              <button class="icon-btn small" type="button" data-ib-step="1" aria-label="Next entry" title="Next entry">
                <span data-icon="chevronRight"></span>
              </button>
            </div>
            <button class="icon-btn small" type="button" data-ib-share aria-label="Share this page" title="Share">
              <span data-icon="share"></span>
            </button>
            <button class="icon-btn small" type="button" data-close-modal="infobaseModal" aria-label="Close">
              <span data-icon="close"></span>
            </button>
          </div>
        </div>
        <div class="ib-detail" data-ib="detail"></div>
      </div>
    </div>`;
}

// Finds one named part of the view (an element marked data-ib="name").
function findPart(name) {
  return root.querySelector(`[data-ib="${name}"]`);
}

// The date format used in the "saved copy" banner and the sync note.
function formatShortDate(timestamp) {
  return new Date(timestamp).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

// Shows a warning above the list when the rows on show are an older saved copy.
function renderBanner() {
  const slot = findPart("banner");
  let gearState = null;
  if (GEAR_TABLES.has(state.category)) {
    gearState = state.gear[state.category];
    if (isMissing(gearState)) {
      gearState = null;
    }
  }
  if (state.category === BUNGIE_CATEGORY || state.category === WEEKLY_CATEGORY || state.category === SOUNDTRACK_CATEGORY) {
    slot.innerHTML = "";
    return;
  }
  let savedCopy = null;
  if (gearState) {
    if (gearState.offline && gearState.rows) {
      savedCopy = gearState;
    }
  } else if (state.offline && state.data) {
    savedCopy = state.data;
  }
  if (savedCopy) {
    let whenText = "an earlier visit";
    if (savedCopy.savedAt) {
      whenText = formatShortDate(savedCopy.savedAt);
    }
    slot.innerHTML = `<div class="banner warn"><span data-icon="wifiOff"></span><span>Showing your saved copy from ${escapeHtml(whenText)}</span></div>`;
  } else {
    slot.innerHTML = "";
  }
  hydrateIcons(slot);
}

// Draws the category tabs, keeping the tab list's scroll position.
function renderTabs() {
  const tabs = findPart("tabs");
  const keptScrollTop = tabs.scrollTop;
  const keptScrollLeft = tabs.scrollLeft;
  tabs.innerHTML = CATEGORIES.map(([id, label]) => {
    const isActive = id === state.category;
    let activeClass = "";
    let tabIndex = -1;
    if (isActive) {
      activeClass = " active";
      tabIndex = 0;
    }
    return `<button class="ib-tab${activeClass}" type="button" role="tab" id="ib-tab-${id}" data-cat="${id}" aria-selected="${isActive}" tabindex="${tabIndex}">${escapeHtml(label)}</button>`;
  }).join("");
  tabs.scrollTop = keptScrollTop;
  tabs.scrollLeft = keptScrollLeft;
  revealTab();
}

// Keeps the chosen tab in view inside the tab list (not the whole page).
function revealTab() {
  const tabs = findPart("tabs");
  const activeTab = tabs.querySelector(".active");
  if (!activeTab) {
    return;
  }
  if (tabs.scrollHeight > tabs.clientHeight + 1) {
    const isAboveView = activeTab.offsetTop < tabs.scrollTop;
    const isBelowView = activeTab.offsetTop + activeTab.offsetHeight > tabs.scrollTop + tabs.clientHeight;
    if (isAboveView || isBelowView) {
      tabs.scrollTop = activeTab.offsetTop - (tabs.clientHeight - activeTab.offsetHeight) / 2;
    }
  }
  if (tabs.scrollWidth > tabs.clientWidth + 1) {
    const isLeftOfView = activeTab.offsetLeft < tabs.scrollLeft;
    const isRightOfView = activeTab.offsetLeft + activeTab.offsetWidth > tabs.scrollLeft + tabs.clientWidth;
    if (isLeftOfView || isRightOfView) {
      tabs.scrollLeft = activeTab.offsetLeft - (tabs.clientWidth - activeTab.offsetWidth) / 2;
    }
  }
}

// Draws the "Both games / Destiny 1 / Destiny 2" chips.
function renderGames() {
  const options = [["all", "Both games"], ["d1", "Destiny 1"], ["d2", "Destiny 2"]];
  findPart("games").innerHTML = options
    .map(([id, label]) => {
      const isActive = state.game === id;
      let activeClass = "";
      if (isActive) {
        activeClass = " active";
      }
      return `<button class="chip${activeClass}" type="button" data-game="${id}" aria-pressed="${isActive}">${label}</button>`;
    })
    .join("");
}

// The icon on its rarity tile; with no picture, the name's first letter.
function tileHtml(path, name) {
  const imageHtml = bungieImageHtml(path, "ib-icon");
  let tileContent = imageHtml;
  if (!imageHtml) {
    let nameText = name;
    if (isMissing(nameText)) {
      nameText = "?";
    }
    let firstLetter = String(nameText).trim().charAt(0).toUpperCase();
    if (!firstLetter) {
      firstLetter = "?";
    }
    tileContent = `<span class="ib-tile-letter">${escapeHtml(firstLetter)}</span>`;
  }
  return `<span class="ib-tile" aria-hidden="true">${tileContent}</span>`;
}

// The line on a card that was found by an exotic perk or catalyst: "Perk:
// Memento Mori". Empty text when the row's own text matched.
function foundByHtml(row) {
  const query = state.query.trim().toLowerCase();
  if (!query) {
    return "";
  }
  const foundBy = perkFoundBy(row, query, ownSearchText(row));
  if (foundBy === null) {
    return "";
  }
  const reason = perkReason(foundBy);
  return `<span class="ib-found-by">${escapeHtml(reason.charAt(0).toUpperCase() + reason.slice(1))}</span>`;
}

// One list card for a curated row: icon, name, game badges, up to three
// extra facts, the exotic perk it was found by and the summary.
function cardHtml(table, row) {
  let extraKeys = CARD_EXTRAS[table];
  if (isMissing(extraKeys)) {
    extraKeys = [];
  }
  const extras = extraKeys
    .map((key) => {
      return fieldText(table, key, row[key]);
    })
    .filter(Boolean)
    .slice(0, 3)
    .map((text) => {
      return `<span class="ib-extra">${escapeHtml(text)}</span>`;
    })
    .join("");
  let tierAttribute = "";
  if (typeof row.tier === "string" && row.tier) {
    tierAttribute = ` data-tier="${escapeHtml(row.tier)}"`;
  }
  let extrasHtml = "";
  if (extras) {
    extrasHtml = `<span class="ib-extras">${extras}</span>`;
  }
  let summaryHtml = "";
  if (row.summary) {
    summaryHtml = `<span class="ib-summary">${escapeHtml(row.summary)}</span>`;
  }
  return `
    <button class="card glass ib-card" type="button"${tierAttribute} data-table="${escapeHtml(table)}" data-slug="${escapeHtml(row.slug)}">
      ${tileHtml(referencePictures(row.bungie).icon, row.name)}
      <span class="ib-card-body">
        <span class="ib-card-head">
          <span class="ib-card-name">${escapeHtml(row.name)}</span>
          <span class="ib-badges">${gameBadges(row.games)}</span>
        </span>
        ${extrasHtml}
        ${foundByHtml(row)}
        ${summaryHtml}
      </span>
    </button>`;
}

// Page numbers around the current one, with the first and last always there:
// 1 ... 4 5 [6] 7 8 ... 50
function pageWindow(currentPage, pageCount) {
  const entries = [];
  for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
    const isEdgePage = pageIndex === 0 || pageIndex === pageCount - 1;
    if (isEdgePage || Math.abs(pageIndex - currentPage) <= 2) {
      entries.push(pageIndex);
    } else if (entries[entries.length - 1] !== "gap") {
      entries.push("gap");
    }
  }
  return entries;
}

// Draws the previous / numbered / next page buttons (nothing for one page).
function renderPager(pageCount) {
  const pager = findPart("pager");
  let navigationHtml = "";
  if (pageCount > 1) {
    let previousDisabled = "";
    if (state.page === 0) {
      previousDisabled = "disabled";
    }
    let nextDisabled = "";
    if (state.page >= pageCount - 1) {
      nextDisabled = "disabled";
    }
    const pageButtonsHtml = pageWindow(state.page, pageCount)
      .map((entry) => {
        if (entry === "gap") {
          return `<span class="ib-gap" aria-hidden="true">&hellip;</span>`;
        }
        let activeClass = "";
        let currentAttribute = "";
        if (entry === state.page) {
          activeClass = " active";
          currentAttribute = 'aria-current="page"';
        }
        return `<button class="chip${activeClass}" type="button" data-page="${entry}" ${currentAttribute} aria-label="Page ${entry + 1}">${entry + 1}</button>`;
      })
      .join("");
    navigationHtml = `<div class="ib-pages">
          <button class="chip" type="button" data-page="${state.page - 1}" ${previousDisabled} aria-label="Previous page"><span data-icon="chevronLeft"></span></button>
          ${pageButtonsHtml}
          <button class="chip" type="button" data-page="${state.page + 1}" ${nextDisabled} aria-label="Next page"><span data-icon="chevronRight"></span></button>
        </div>`;
  }
  pager.innerHTML = navigationHtml;
  hydrateIcons(pager);
}

// The list for weapons or armor before their rows are here: a loading
// message, or the reason they are not available with a retry button.
function gearPendingHtml(table) {
  let gearState = state.gear[table];
  if (isMissing(gearState)) {
    gearState = {};
  }
  if (gearState.loading || (!gearState.failed && !gearState.offline)) {
    let loadedNote = "";
    if (gearState.loaded) {
      loadedNote = ` (${gearState.loaded.toLocaleString()} so far)`;
    }
    return `<div class="empty"><span class="spinner" aria-hidden="true"></span><p>Loading ${escapeHtml(CATEGORY_LABELS[table].toLowerCase())}${loadedNote}</p></div>`;
  }
  let messageText = gearState.failed;
  let iconName = "alert";
  if (gearState.offline) {
    messageText = `You're offline, and there are no ${CATEGORY_LABELS[table].toLowerCase()} saved on this device yet. Open this tab once while you're online and they'll be here next time.`;
    iconName = "wifiOff";
  }
  return `
    <div class="empty">
      <span data-icon="${iconName}"></span>
      <p>${escapeHtml(messageText)}</p>
      <button class="btn btn-quiet small" type="button" data-ib-retry>Try again</button>
    </div>`;
}

// Redraws the cards and the heading above them.
function renderList() {
  const isWeekly = state.category === WEEKLY_CATEGORY;
  // The weekly reset has no search, game filter or paging: the page hides them.
  if (isWeekly) {
    root.firstElementChild.classList.add("ib-weekly");
    findPart("title").textContent = CATEGORY_LABELS[WEEKLY_CATEGORY];
    findPart("total").textContent = "";
    findPart("pager").innerHTML = "";
    // A Bungie list still loading when this tab opened would leave the area
    // dimmed and unclickable; the weekly page is never busy that way.
    const cards = findPart("cards");
    cards.classList.remove("ib-busy");
    cards.removeAttribute("aria-busy");
    mountWeeklyPage(cards);
    return;
  }
  root.firstElementChild.classList.remove("ib-weekly");
  root.firstElementChild.classList.toggle("ib-soundtracks", state.category === SOUNDTRACK_CATEGORY);
  if (state.category === SOUNDTRACK_CATEGORY) {
    renderSoundtracks();
    return;
  }
  stopLibrary();
  renderListBody();
  updateHead();
}

// The soundtracks, which have the search and the game buttons but no pages.
function renderSoundtracks() {
  findPart("title").textContent = CATEGORY_LABELS[SOUNDTRACK_CATEGORY];
  findPart("pager").innerHTML = "";
  findPart("sizewrap").hidden = true;
  const cards = findPart("cards");
  cards.classList.remove("ib-busy");
  cards.removeAttribute("aria-busy");
  showLibrary(cards, {
    query: state.query,
    game: state.game,
    onCount: (songCount) => {
      let text = "";
      if (songCount !== null) {
        text = `${songCount.toLocaleString()} songs`;
        if (songCount === 1) {
          text = "1 song";
        }
      }
      findPart("total").textContent = text;
      findPart("count").textContent = "";
    },
  });
}

// "1 entry" or "5 entries".
function entryCountText(count) {
  let word = "entries";
  if (count === 1) {
    word = "entry";
  }
  return `${count.toLocaleString()} ${word}`;
}

// The category name and how many entries it holds, above the tools.
function updateHead() {
  let categoryLabel = CATEGORY_LABELS[state.category];
  if (isMissing(categoryLabel)) {
    categoryLabel = "";
  }
  findPart("title").textContent = categoryLabel;
  let text = "";
  if (state.category === BUNGIE_CATEGORY) {
    const bungie = state.bungie;
    if (bungie.rows && !bungie.failed && !bungie.offline) {
      let kind = bungie.rowsKind;
      if (isMissing(kind)) {
        kind = bungie.kind;
      }
      let kindSuffix = "";
      if (kind !== "all") {
        kindSuffix = ` in ${BUNGIE_KIND_LABELS[kind]}`;
      }
      text = `${entryCountText(bungie.total)}${kindSuffix}`;
    }
  } else {
    let hasContent;
    if (GEAR_TABLES.has(state.category)) {
      hasContent = readGearRows(state.category);
    } else {
      hasContent = state.data;
    }
    if (hasContent) {
      text = entryCountText(visibleRows().length);
    }
  }
  findPart("total").textContent = text;
}

// The most weapons and armour pieces offered above the Bungie data.
const MAX_PERK_HITS = 6;

// Above a search of the Bungie data: the weapons and armour whose exotic perk
// or catalyst has that name. Bungie's data lists a perk as an entry of its
// own that doesn't say which exotic it is on, so "Memento Mori" from the top
// bar's search still leads to Ace of Spades. Draws what the lists hold now;
// gearChanged draws it again when one of them arrives.
function renderPerkHits() {
  const slot = findPart("perkhits");
  const query = state.query.trim().toLowerCase();
  let hits = [];
  if (state.category === BUNGIE_CATEGORY && query.length > 2) {
    hits = [...GEAR_TABLES].flatMap((table) => {
      return tableRows(table).flatMap((row) => {
        const foundBy = perkNamesOf(row).find((entry) => {
          return entry.name.toLowerCase().includes(query);
        });
        if (foundBy === undefined || (state.game !== "all" && !row.games.includes(state.game))) {
          return [];
        }
        return [{ table, row, reason: perkReason(foundBy) }];
      });
    });
  }
  const hitsHtml = hits
    .slice(0, MAX_PERK_HITS)
    .map(({ table, row, reason }) => {
      return `<button class="chip" type="button" data-perk-hit="${escapeHtml(`${table}:${row.slug}`)}"><strong>${escapeHtml(row.name)}</strong> (${escapeHtml(reason)})</button>`;
    })
    .join("");
  slot.hidden = hits.length === 0;
  // Left alone when nothing changed, so a button in use keeps its focus.
  if (slot.dataset.drawn !== hitsHtml) {
    slot.dataset.drawn = hitsHtml;
    slot.innerHTML = hitsHtml;
  }
}

// Fetches the weapons and armour lists when a search of the Bungie data needs
// them for the buttons above it: on a first visit they may not be here yet.
function loadGearForPerkHits() {
  if (state.category !== BUNGIE_CATEGORY || state.query.trim().length <= 2) {
    return;
  }
  for (const table of GEAR_TABLES) {
    ensureGear(table);
  }
}

// Fills the cards area for the current category: loading and error
// messages, the page of cards with its pager, or an empty-state hint.
function renderListBody() {
  const cards = findPart("cards");
  const count = findPart("count");
  findPart("pager").innerHTML = "";
  findPart("sizewrap").hidden = true;
  cards.classList.remove("ib-busy");
  renderPerkHits();
  loadGearForPerkHits();
  if (state.category === BUNGIE_CATEGORY) {
    renderBungieList();
    return;
  }

  if (GEAR_TABLES.has(state.category) && !readGearRows(state.category)) {
    count.textContent = "";
    cards.innerHTML = gearPendingHtml(state.category);
    hydrateIcons(cards);
    return;
  }

  if (!state.data && !GEAR_TABLES.has(state.category)) {
    count.textContent = "";
    if (state.loading) {
      cards.innerHTML = `<div class="empty"><span class="spinner" aria-hidden="true"></span><p>Loading the info base</p></div>`;
    } else {
      let noticeHtml;
      let iconName = "alert";
      if (state.offline) {
        noticeHtml = "You're offline, and nothing is saved on this device yet. Open the info base once while you're online and it'll be here next time.";
        iconName = "wifiOff";
      } else {
        let failedText = state.failed;
        if (isMissing(failedText)) {
          failedText = "Couldn't load the info base.";
        }
        noticeHtml = escapeHtml(failedText);
      }
      let shownNotice = noticeHtml;
      if (state.offline) {
        shownNotice = escapeHtml(noticeHtml);
      }
      cards.innerHTML = `
        <div class="empty">
          <span data-icon="${iconName}"></span>
          <p>${shownNotice}</p>
          <button class="btn btn-quiet small" type="button" data-ib-retry>Try again</button>
        </div>`;
    }
    hydrateIcons(cards);
    return;
  }

  const rows = visibleRows();
  count.textContent = `${entryCountText(rows.length)} in ${CATEGORY_LABELS[state.category]}`;

  if (rows.length) {
    const pageCount = Math.ceil(rows.length / state.pageSize);
    state.page = Math.min(Math.max(0, state.page), pageCount - 1);
    const firstIndex = state.page * state.pageSize;
    const shownRows = rows.slice(firstIndex, firstIndex + state.pageSize);
    count.textContent =
      `Showing ${(firstIndex + 1).toLocaleString()} to ${(firstIndex + shownRows.length).toLocaleString()} of ` +
      `${entryCountText(rows.length)} in ${CATEGORY_LABELS[state.category]}`;
    cards.innerHTML = shownRows
      .map((row) => {
        return cardHtml(state.category, row);
      })
      .join("");
    showPictures(cards, { lazy: true });
    findPart("sizewrap").hidden = false;
    renderPager(pageCount);
    return;
  }

  // Nothing here: point at other categories that do match.
  const hasSearchText = Boolean(state.query.trim());
  let otherCategories = [];
  if (hasSearchText) {
    otherCategories = CATEGORIES.filter(([id]) => {
      return id !== state.category;
    })
      .map(([id, label]) => {
        return [id, label, visibleRows(id).length];
      })
      .filter((otherCategory) => {
        return otherCategory[2] > 0;
      });
  }
  let hintHtml = "";
  if (hasSearchText) {
    let foundText = "Not in the other categories either.";
    if (otherCategories.length) {
      foundText = "Other categories have matches, though.";
    }
    const otherChipsHtml = otherCategories
      .map(([id, label, matchCount]) => {
        return `<button class="chip" type="button" data-cat="${id}">${escapeHtml(label)} (${matchCount})</button>`;
      })
      .join("");
    hintHtml = `<p class="muted">${foundText}</p><div class="row">${otherChipsHtml}<button class="chip" type="button" data-cat="${BUNGIE_CATEGORY}">Search Bungie data</button></div>`;
  }
  let emptyText = "This category is empty so far.";
  if (hasSearchText || state.game !== "all" || Object.keys(state.filters).length) {
    emptyText = "Nothing matches that.";
  }
  cards.innerHTML = `<div class="empty"><span data-icon="search"></span><p>${emptyText}</p>${hintHtml}</div>`;
  hydrateIcons(cards);
}

// The text of a filter chip: the field's value with a capital first letter.
function filterLabel(table, field, value) {
  const text = fieldText(table, field, value);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Draws the filter chips under the tabs for the current category. Each
// chip shows how many entries have that value.
function renderFilters() {
  const slot = findPart("filters");
  const table = state.category;
  if (table === BUNGIE_CATEGORY) {
    renderBungieFilters();
    return;
  }
  let fields = FILTERS[table];
  if (isMissing(fields)) {
    fields = [];
  }
  const html = fields
    .map((field) => {
      // Counts as if this row's own choice were not made.
      const counts = new Map();
      for (const row of visibleRows(table, field)) {
        const rowValue = row[field];
        if (isMissing(rowValue) || rowValue === "" || Array.isArray(rowValue)) {
          continue;
        }
        let previousCount = counts.get(String(rowValue));
        if (isMissing(previousCount)) {
          previousCount = 0;
        }
        counts.set(String(rowValue), previousCount + 1);
      }
      const chosen = state.filters[field];
      if (!isMissing(chosen) && !counts.has(chosen)) {
        counts.set(chosen, 0);
      }
      if (counts.size < 2 && isMissing(chosen)) {
        return "";
      }
      const fixedOrder = FIXED_ORDER[field];
      // Orders two values: a fixed order if the field has one, numbers in
      // order for years, otherwise the most common first, then by name.
      const compareValues = (firstValue, secondValue) => {
        if (fixedOrder) {
          return fixedOrder.indexOf(firstValue) - fixedOrder.indexOf(secondValue);
        }
        if (field === "year_label") {
          return firstValue.localeCompare(secondValue, undefined, { numeric: true });
        }
        const countDifference = counts.get(secondValue) - counts.get(firstValue);
        if (countDifference) {
          return countDifference;
        }
        return filterLabel(table, field, firstValue).localeCompare(filterLabel(table, field, secondValue));
      };
      const values = [...counts.keys()].sort(compareValues);
      const total = sumNumbers([...counts.values()]);
      let label = FIELD_LABEL[field];
      if (isMissing(label)) {
        label = prettyKey(field);
      }
      let chosenOrEmpty = chosen;
      if (isMissing(chosenOrEmpty)) {
        chosenOrEmpty = "";
      }
      const buildChipHtml = (value, text, entryCount) => {
        let activeClass = "";
        if (chosenOrEmpty === value) {
          activeClass = " active";
        }
        return `<button class="chip ib-opt${activeClass}" type="button" data-filter="${escapeHtml(field)}" data-value="${escapeHtml(value)}" aria-pressed="${chosenOrEmpty === value}"><span class="ib-opt-label">${escapeHtml(text)}</span> <span class="ib-n">${entryCount.toLocaleString()}</span></button>`;
      };
      const valueChipsHtml = values
        .map((value) => {
          return buildChipHtml(value, filterLabel(table, field, value), counts.get(value));
        })
        .join("");
      return `
        <div class="ib-filter" role="group" aria-label="${escapeHtml(label)}">
          <span class="ib-filter-label">${escapeHtml(label)}</span>
          <div class="ib-chips">
            ${buildChipHtml("", "All", total)}
            ${valueChipsHtml}
          </div>
        </div>`;
    })
    .join("");
  slot.innerHTML = html;
  slot.hidden = !html;
}

// Redraws everything: search hint, banner, tabs, filters, games and list.
function renderAll() {
  let placeholderText = "Search names and summaries";
  if (GEAR_TABLES.has(state.category)) {
    placeholderText = "Search names, sources and exotic perks";
  } else if (state.category === BUNGIE_CATEGORY) {
    placeholderText = "Search names and text";
  } else if (state.category === SOUNDTRACK_CATEGORY) {
    placeholderText = "Search songs, composers and places";
  }
  findPart("search").placeholder = placeholderText;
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

// What to call an entry on its card, in the detail panel and in the top
// bar's suggestions.
export function bungieKindLabel(entry) {
  const info = readEntryInfo(entry);
  if (entry.kind === "lore") {
    if (entry.game === "d1") {
      return "Grimoire card";
    }
    return "Lore entry";
  }
  if (entry.kind === "bundles") {
    return "Bundle";
  }
  if (entry.kind === "vendors") {
    if (info.vendorKind === "screen") {
      return "Vendor screen";
    }
    return "Vendor";
  }
  if (entry.kind === "items") {
    if (info.type) {
      return info.type;
    }
    return "Item";
  }
  const kindLabel = BUNGIE_KIND_LABELS[entry.kind];
  if (isMissing(kindLabel)) {
    return entry.kind;
  }
  return kindLabel;
}

// "1 item" or "5 items", with thousands separators.
function pluralize(count, word) {
  let ending = "s";
  if (count === 1) {
    ending = "";
  }
  return `${count.toLocaleString()} ${word}${ending}`;
}

// Short labels under a card: what kind of activity, its level, the subtitle.
// At most three are shown. showKind forces the kind label to be first.
function bungieCardExtras(entry, showKind) {
  const info = readEntryInfo(entry);
  const labels = [];
  if (showKind || entry.kind === "lore" || entry.kind === "items") {
    labels.push(bungieKindLabel(entry));
  }
  if (info.tierTypeName && info.tierTypeName !== "Basic") {
    labels.push(info.tierTypeName);
  }
  if (info.itemCount) {
    labels.push(pluralize(info.itemCount, "item"));
  }
  if (info.activityTypeName) {
    labels.push(info.activityTypeName);
  }
  if (info.activityLightLevel) {
    labels.push(`Power ${info.activityLightLevel}`);
  }
  if (info.activityLevel) {
    labels.push(`Level ${info.activityLevel}`);
  }
  if (info.isPvP) {
    labels.push("PvP");
  }
  if (info.subtitle) {
    labels.push(info.subtitle);
  }
  return labels.slice(0, 3);
}

// One list card for a Bungie data entry.
function bungieCardHtml(entry, showKind) {
  const info = readEntryInfo(entry);
  const extras = bungieCardExtras(entry, showKind)
    .map((text) => {
      return `<span class="ib-extra">${escapeHtml(text)}</span>`;
    })
    .join("");
  let tierAttribute = "";
  if (info.tierTypeName) {
    tierAttribute = ` data-tier="${escapeHtml(info.tierTypeName)}"`;
  }
  let extrasHtml = "";
  if (extras) {
    extrasHtml = `<span class="ib-extras">${extras}</span>`;
  }
  let descriptionHtml = "";
  if (entry.description) {
    descriptionHtml = `<span class="ib-summary">${escapeHtml(entry.description)}</span>`;
  }
  return `
    <button class="card glass ib-card" type="button"${tierAttribute} data-bd="${escapeHtml(buildBungieEntryId(entry.game, entry.kind, entry.hash))}">
      ${tileHtml(entry.icon, entry.name)}
      <span class="ib-card-body">
        <span class="ib-card-head">
          <span class="ib-card-name">${escapeHtml(entry.name)}</span>
          <span class="ib-badges">${gameBadges([entry.game])}</span>
        </span>
        ${extrasHtml}
        ${descriptionHtml}
      </span>
    </button>`;
}

// Builds the HTML of one filter chip that shows a count. When entryCount is
// null or undefined the count is left out; when it is 0 the chip is dimmed.
function buildCountChipHtml(filterField, value, text, entryCount, chosenValue) {
  let activeClass = "";
  if (chosenValue === value) {
    activeClass = " active";
  }
  let zeroClass = "";
  if (entryCount === 0) {
    zeroClass = " ib-zero";
  }
  let countHtml = "";
  if (!isMissing(entryCount)) {
    countHtml = ` <span class="ib-n">${entryCount.toLocaleString()}</span>`;
  }
  return `<button class="chip ib-opt${activeClass}${zeroClass}" type="button" data-filter="${filterField}" data-value="${escapeHtml(value)}" aria-pressed="${chosenValue === value}"><span class="ib-opt-label">${escapeHtml(text)}</span>${countHtml}</button>`;
}

// Draws the kind chips for Bungie data (and the type chips for Items).
function renderBungieFilters() {
  const slot = findPart("filters");
  const bungie = state.bungie;
  let counts = {};
  if (!isMissing(bungie.counts)) {
    counts = bungie.counts;
  }
  let chosen = bungie.kind;
  if (bungie.kind === "all") {
    chosen = "";
  }
  let total = null;
  if (bungie.counts) {
    total = sumNumbers(Object.values(counts));
  }
  let syncedNote = "";
  if (bungie.synced) {
    syncedNote = ` Last synced ${formatShortDate(bungie.synced)}.`;
  }
  const kindChipsHtml = BUNGIE_KINDS.map(([id, label]) => {
    let kindCount = null;
    if (bungie.counts) {
      kindCount = counts[id];
      if (isMissing(kindCount)) {
        kindCount = 0;
      }
    }
    return buildCountChipHtml("kind", id, label, kindCount, chosen);
  }).join("");
  let typesRowHtml = "";
  if (bungie.kind === "items") {
    typesRowHtml = itemTypesRow();
  }
  slot.innerHTML = `
    <p class="muted ib-note">Straight from Bungie's game files.${escapeHtml(syncedNote)} It's searched live, so you'll need a connection.</p>
    <div class="ib-filter" role="group" aria-label="Kind">
      <span class="ib-filter-label">Kind</span>
      <div class="ib-chips">
        ${buildCountChipHtml("kind", "", "All", total, chosen)}
        ${kindChipsHtml}
      </div>
    </div>${typesRowHtml}`;
  slot.hidden = false;
}

// Items only: one chip per type group that has entries, with its count.
function itemTypesRow() {
  const bungie = state.bungie;
  let types = {};
  if (!isMissing(bungie.types)) {
    types = bungie.types;
  }
  const shownTypes = ITEM_TYPES.filter((itemType) => {
    return !bungie.types || types[itemType] > 0 || bungie.category === itemType;
  });
  let total = null;
  if (bungie.types) {
    total = sumNumbers(Object.values(types));
  }
  const typeChipsHtml = shownTypes
    .map((itemType) => {
      let typeCount = null;
      if (bungie.types) {
        typeCount = types[itemType];
        if (isMissing(typeCount)) {
          typeCount = 0;
        }
      }
      return buildCountChipHtml("category", itemType, itemType, typeCount, bungie.category);
    })
    .join("");
  return `
    <div class="ib-filter" role="group" aria-label="Type">
      <span class="ib-filter-label">Type</span>
      <div class="ib-chips">
        ${buildCountChipHtml("category", "", "All", total, bungie.category)}
        ${typeChipsHtml}
      </div>
    </div>`;
}

// Fills the cards area for Bungie data: errors, loading, the empty state,
// or the page of entries with its pager.
function renderBungieList() {
  const cards = findPart("cards");
  const count = findPart("count");
  const bungie = state.bungie;
  // Named for the rows on show: while the next kind loads, the old page stays.
  let kind = bungie.rowsKind;
  if (isMissing(kind)) {
    kind = bungie.kind;
  }
  let where = `Bungie data: ${BUNGIE_KIND_LABELS[kind]}`;
  if (kind === "all") {
    where = "Bungie data";
  }

  if (bungie.failed || bungie.offline) {
    count.textContent = "";
    let messageText = bungie.failed;
    let iconName = "alert";
    if (bungie.offline) {
      messageText = "Bungie data is searched live, so you'll need a connection. The rest of the info base works offline.";
      iconName = "wifiOff";
    }
    cards.innerHTML = `
      <div class="empty">
        <span data-icon="${iconName}"></span>
        <p>${escapeHtml(messageText)}</p>
        <button class="btn btn-quiet small" type="button" data-ib-retry>Try again</button>
      </div>`;
    hydrateIcons(cards);
    return;
  }
  if (!bungie.rows) {
    count.textContent = "";
    cards.innerHTML = `<div class="empty"><span class="spinner" aria-hidden="true"></span><p>Loading Bungie data</p></div>`;
    return;
  }

  // An older page stays on show, dimmed, while the next one loads.
  cards.classList.toggle("ib-busy", bungie.loading);
  cards.setAttribute("aria-busy", String(bungie.loading));
  if (!bungie.rows.length) {
    count.textContent = `No entries in ${where}`;
    let emptyText = "Nothing here yet. It fills up once the Bungie sync has been run.";
    if (state.query.trim() || state.game !== "all") {
      emptyText = "Nothing matches that.";
    }
    cards.innerHTML = `<div class="empty"><span data-icon="search"></span><p>${emptyText}</p></div>`;
    hydrateIcons(cards);
    return;
  }
  const pageCount = Math.max(1, Math.ceil(bungie.total / state.pageSize));
  const firstIndex = state.page * state.pageSize;
  count.textContent =
    `Showing ${(firstIndex + 1).toLocaleString()} to ${(firstIndex + bungie.rows.length).toLocaleString()} of ` +
    `${entryCountText(bungie.total)} in ${where}`;
  cards.innerHTML = bungie.rows
    .map((entry) => {
      return bungieCardHtml(entry, kind === "all");
    })
    .join("");
  showPictures(cards, { lazy: true });
  findPart("sizewrap").hidden = false;
  renderPager(pageCount);
}

// Replies kept for this visit, so paging back and forth and reopening an
// entry are instant. The server and the edge cache them too.
const bungieReplyCache = new Map();

// Fetches an API path, using the kept reply when there is one. The cache
// holds at most 80 replies; the one used longest ago is dropped first.
async function fetchBungie(path) {
  if (bungieReplyCache.has(path)) {
    const cachedReply = bungieReplyCache.get(path);
    bungieReplyCache.delete(path);
    bungieReplyCache.set(path, cachedReply);
    return cachedReply;
  }
  const reply = await call("GET", path);
  bungieReplyCache.set(path, reply);
  if (bungieReplyCache.size > 80) {
    const oldestPath = bungieReplyCache.keys().next().value;
    bungieReplyCache.delete(oldestPath);
  }
  return reply;
}

let bungieSearchTimer = null;

// Fetches the page the state describes, and the counts when the game or the
// search changed. Answers that arrive after a newer request are dropped.
async function loadBungie({ force = false } = {}) {
  const bungie = state.bungie;
  const query = state.query.trim();
  let category = "";
  if (bungie.kind === "items") {
    category = bungie.category;
  }
  const listKey = [bungie.kind, category, state.game, query, state.page, state.pageSize].join("|");
  const countsKey = [state.game, query].join("|");
  if (!force && bungie.listKey === listKey && !bungie.failed && !bungie.offline) {
    return;
  }
  bungie.listKey = listKey;
  bungie.requestNumber += 1;
  const requestNumber = bungie.requestNumber;
  bungie.loading = true;
  bungie.failed = null;
  bungie.offline = false;
  if (state.category === BUNGIE_CATEGORY) {
    renderList();
  }

  let queryPart = "";
  if (query) {
    queryPart = `&q=${encodeURIComponent(query)}`;
  }
  const search = `&game=${state.game}${queryPart}`;
  const wantCounts = force || bungie.countsKey !== countsKey;
  const wantTypes = bungie.kind === "items" && (force || bungie.typesKey !== countsKey);
  let typePart = "";
  if (category) {
    typePart = `&category=${encodeURIComponent(category)}`;
  }
  // The chip counts take longer (a count per kind or type), so they arrive on
  // their own and the list does not wait for them.
  const refreshChips = () => {
    if (state.category === BUNGIE_CATEGORY && [state.game, state.query.trim()].join("|") === countsKey) {
      renderFilters();
    }
  };
  const fetchTypes = () => {
    bungie.typesKey = countsKey;
    fetchBungie(`/api/infobase?bungie=items&counts=types${search}`)
      .then((typesReply) => {
        if (bungie.typesKey === countsKey) {
          bungie.types = typesReply.types;
        }
        refreshChips();
      })
      .catch(() => {
        if (bungie.typesKey === countsKey) {
          bungie.typesKey = null;
        }
      });
  };
  if (wantCounts) {
    bungie.countsKey = countsKey;
    if (wantTypes) {
      bungie.typesKey = countsKey;
    }
    // With migration 004 the kind counts come with the type counts; without
    // it, the types are asked for separately.
    fetchBungie(`/api/infobase?bungie=all&counts=1${search}`)
      .then((countsReply) => {
        if (bungie.countsKey === countsKey) {
          Object.assign(bungie, { counts: countsReply.counts, synced: countsReply.synced });
        }
        if (countsReply.types) {
          bungie.types = countsReply.types;
          bungie.typesKey = countsKey;
        } else if (wantTypes) {
          fetchTypes();
        }
        refreshChips();
      })
      .catch(() => {
        if (bungie.countsKey === countsKey) {
          bungie.countsKey = null;
        }
        if (wantTypes && bungie.typesKey === countsKey) {
          bungie.typesKey = null;
        }
      });
  } else if (wantTypes) {
    fetchTypes();
  }
  try {
    const list = await fetchBungie(`/api/infobase?bungie=${bungie.kind}${search}${typePart}&page=${state.page}&size=${state.pageSize}`);
    if (requestNumber !== bungie.requestNumber) {
      return;
    }
    // Past the last page (the results shrank): go to the last one.
    if ((!list.rows || !list.rows.length) && list.total > 0 && state.page > 0) {
      state.page = Math.ceil(list.total / state.pageSize) - 1;
      loadBungie();
      return;
    }
    let listRows = list.rows;
    if (isMissing(listRows)) {
      listRows = [];
    }
    let listTotal = list.total;
    if (isMissing(listTotal)) {
      listTotal = 0;
    }
    let listKind = list.kind;
    if (isMissing(listKind)) {
      listKind = bungie.kind;
    }
    Object.assign(bungie, { rows: listRows, total: listTotal, rowsKind: listKind });
  } catch (error) {
    if (requestNumber !== bungie.requestNumber) {
      return;
    }
    bungie.listKey = null;
    if (isOfflineError(error)) {
      bungie.offline = true;
    } else {
      bungie.failed = errorText(error);
    }
  }
  bungie.loading = false;
  if (state.category === BUNGIE_CATEGORY) {
    renderFilters();
    renderList();
  }
}

// Counts the entry-detail requests, so a late answer for an entry that is
// no longer open is dropped.
let bungieEntryRequestNumber = 0;

// The facts of an entry as [label, html, plainText] rows, for the
// definition list of the detail panel. references holds the entries this
// one points to (destination, place, faction, lore, preview vendor).
function buildBungieFactRows(entry, references) {
  const info = readEntryInfo(entry);
  const rows = [];
  const addRow = (label, html, text) => {
    rows.push([label, html, text]);
  };
  if (info.activityTypeName) {
    addRow("Activity type", escapeHtml(info.activityTypeName), info.activityTypeName);
  }
  if (info.activityLightLevel) {
    addRow("Power", escapeHtml(String(info.activityLightLevel)), String(info.activityLightLevel));
  }
  if (info.activityLevel) {
    addRow("Level", escapeHtml(String(info.activityLevel)), String(info.activityLevel));
  }
  if (info.tier) {
    addRow("Tier", escapeHtml(String(info.tier)), String(info.tier));
  }
  if (info.isPvP) {
    addRow("PvP", "Yes", "Yes");
  }
  if (info.points) {
    addRow("Grimoire score", escapeHtml(String(info.points)), String(info.points));
  }
  if (entry.kind === "items") {
    if (info.type) {
      addRow("Type", escapeHtml(info.type), info.type);
    }
    if (info.tierTypeName) {
      addRow("Rarity", escapeHtml(info.tierTypeName), info.tierTypeName);
    }
    if (info.category) {
      addRow("Group", escapeHtml(info.category), info.category);
    }
  }
  const referenceFields = [
    ["destinationHash", "Destination"],
    ["placeHash", "Place"],
    ["factionHash", "Faction"],
    ["loreHash", "Lore"],
    ["previewVendorHash", "Opens"],
  ];
  for (const [field, label] of referenceFields) {
    let reference;
    if (!isMissing(references)) {
      reference = references[field];
    }
    if (!reference || !reference.name || !BUNGIE_KIND_LABELS[reference.kind]) {
      continue;
    }
    // The list behind keeps its kind; only the entry changes.
    const href = pathFor(BUNGIE_CATEGORY, buildBungieEntryId(reference.game, reference.kind, reference.hash));
    addRow(label, `<a class="ib-bdlink" href="${escapeHtml(href)}">${escapeHtml(reference.name)}</a>`, reference.name);
  }
  return rows;
}

// A link to another Bungie data entry; the list behind keeps its kind.
// Without a known kind, the name is shown as plain text.
function bungieLinkHtml(reference) {
  let referenceName;
  if (!isMissing(reference)) {
    referenceName = reference.name;
  }
  if (!referenceName || !BUNGIE_KIND_LABELS[reference.kind]) {
    if (referenceName) {
      return escapeHtml(referenceName);
    }
    return "";
  }
  return `<a class="ib-bdlink" href="${escapeHtml(pathFor(BUNGIE_CATEGORY, buildBungieEntryId(reference.game, reference.kind, reference.hash)))}">${escapeHtml(referenceName)}</a>`;
}

// Items a vendor offers or a bundle holds, each a link to its entry.
function contentsHtml(game, contents) {
  let contentList = [];
  if (!isMissing(contents)) {
    contentList = contents;
  }
  const listItems = contentList
    .map((content) => {
      let typeHtml = "";
      if (content.type) {
        typeHtml = ` <span class="muted">${escapeHtml(content.type)}</span>`;
      }
      return `<li>${bungieLinkHtml({ kind: "items", game, hash: content.hash, name: content.name })}${typeHtml}</li>`;
    })
    .join("");
  return `<ul class="ib-contents ib-items">${listItems}</ul>`;
}

// A titled list of links (for example "Offered by"), with a button that
// copies all the names. Empty when there is nothing to list.
function linkListSection(label, references) {
  if (!references || !references.length) {
    return "";
  }
  const copiedNames = references
    .map((reference) => {
      return reference.name;
    })
    .join("\n");
  const listItems = references
    .map((reference) => {
      return `<li>${bungieLinkHtml(reference)}</li>`;
    })
    .join("");
  return `<p class="section-label ib-line"><span>${escapeHtml(label)}</span>${copyButtonHtml(copiedNames, label)}</p>
    <ul class="ib-contents">${listItems}</ul>`;
}

// The pages inside a vendor's menu, each opened in place.
function screensHtml(screens) {
  if (!screens || !screens.length) {
    return "";
  }
  const screensListHtml = screens
    .map((screen) => {
      const selfPath = pathFor(BUNGIE_CATEGORY, buildBungieEntryId(screen.game, "vendors", screen.hash));
      let moreItemsNote = "";
      if (screen.itemCount > screen.contents.length) {
        moreItemsNote = `${pluralize(screen.itemCount - screen.contents.length, "more item")}. `;
      }
      let itemCountHtml = "";
      if (screen.itemCount) {
        itemCountHtml = ` <span class="muted">${pluralize(screen.itemCount, "item")}</span>`;
      }
      let descriptionHtml = "";
      if (screen.description) {
        descriptionHtml = `<p class="ib-lead">${escapeHtml(screen.description)}</p>`;
      }
      let contentsBlockHtml = "";
      if (screen.contents.length) {
        contentsBlockHtml = contentsHtml(screen.game, screen.contents);
      }
      let insideHtml = "";
      if (screen.screens.length) {
        const insideLinks = screen.screens
          .map((innerScreen) => {
            return bungieLinkHtml(innerScreen);
          })
          .join(", ");
        insideHtml = `<p class="muted">Inside: ${insideLinks}</p>`;
      }
      return `
        <details class="ib-screen">
          <summary><span>${escapeHtml(screen.name)}</span>${itemCountHtml}</summary>
          <div class="ib-screen-body">
            ${descriptionHtml}
            ${contentsBlockHtml}
            ${insideHtml}
            <p class="muted">${moreItemsNote}<a class="ib-bdlink" href="${escapeHtml(selfPath)}">Open ${escapeHtml(screen.name)}</a></p>
          </div>
        </details>`;
    })
    .join("");
  return `<p class="section-label">Screens</p>${screensListHtml}`;
}

// Fills the detail panel with one Bungie data entry. The argument is the
// server's reply: the entry itself, the entries it refers to (refs), the
// curated rows that point at it, its parents, screens and who offers it.
function renderBungieDetail({ entry, refs, curated, parents, screens, foundIn, toldBy }) {
  const info = readEntryInfo(entry);
  const title = modal.querySelector("#infobaseModalTitle");
  title.innerHTML = `${bungieImageHtml(entry.icon, "ib-title-icon")}<span>${escapeHtml(entry.name)}</span>${copyButtonHtml(entry.name, "name")}`;
  hydrateIcons(title);
  showPictures(title);

  let lead = info.subtitle;
  if (!lead) {
    lead = info.cardIntro;
  }
  if (!lead) {
    lead = "";
  }
  let text = entry.description;
  if (isMissing(text)) {
    text = "";
  }
  // Long or multi-line text reads better as a block, like the gear lore.
  const isBlock = text.length > 220 || text.includes("\n");
  const facts = buildBungieFactRows(entry, refs);
  let curatedRows = curated;
  if (isMissing(curatedRows)) {
    curatedRows = [];
  }
  const linked = curatedRows
    .filter((curatedRow) => {
      return CATEGORY_LABELS[curatedRow.table];
    })
    .map((curatedRow) => {
      return `<li><a class="ib-link" href="${escapeHtml(pathFor(curatedRow.table, curatedRow.slug))}" data-table="${escapeHtml(curatedRow.table)}" data-slug="${escapeHtml(curatedRow.slug)}">${escapeHtml(curatedRow.name)}</a> <span class="muted">(${escapeHtml(CATEGORY_LABELS[curatedRow.table])})</span></li>`;
    })
    .join("");
  let gameLabel = "D2";
  if (entry.game === "d1") {
    gameLabel = "D1";
  }
  const manifestReference = `${gameLabel} ${entry.definition} ${entry.hash}`;

  let contents = info.contents;
  if (isMissing(contents)) {
    contents = [];
  }
  let parentLabel = "Found in";
  if (entry.kind === "bundles") {
    parentLabel = "Sold at";
  } else if (info.vendorKind === "screen") {
    parentLabel = "Part of";
  }

  let leadHtml = "";
  if (lead) {
    leadHtml = `<p class="ib-lead ib-line"><span>${escapeHtml(lead)}</span>${copyButtonHtml(lead, "subtitle")}</p>`;
  }
  let shortTextHtml = "";
  if (text && !isBlock) {
    shortTextHtml = `<p class="ib-lead ib-line"><span>${escapeHtml(text)}</span>${copyButtonHtml(text, "description")}</p>`;
  }
  let factsHtml = "";
  if (facts.length) {
    const factItems = facts
      .map(([label, html, plainText]) => {
        return `<dt>${escapeHtml(label)}</dt><dd class="ib-line"><span>${html}</span>${copyButtonHtml(plainText, label)}</dd>`;
      })
      .join("");
    factsHtml = `<dl class="ib-dl">${factItems}</dl>`;
  }
  let blockTextHtml = "";
  if (text && isBlock) {
    let blockHeading = "Description";
    if (entry.kind === "lore") {
      blockHeading = "Text";
    }
    blockTextHtml = `<p class="section-label ib-line"><span>${blockHeading}</span>${copyButtonHtml(text, "text")}</p><div class="ib-lore">${escapeHtml(text)}</div>`;
  }
  let contentsSectionHtml = "";
  if (contents.length) {
    let contentsHeading = "Offers";
    if (entry.kind === "bundles") {
      contentsHeading = "Contains";
    }
    const contentNames = contents
      .map((content) => {
        return content.name;
      })
      .join("\n");
    contentsSectionHtml = `<p class="section-label ib-line"><span>${contentsHeading} (${contents.length.toLocaleString()})</span>${copyButtonHtml(contentNames, "item list")}</p>${contentsHtml(entry.game, contents)}`;
  }
  let linkedHtml = "";
  if (linked) {
    linkedHtml = `<p class="section-label">In the info base</p><ul class="ib-sources">${linked}</ul>`;
  }

  const body = modal.querySelector('[data-ib="detail"]');
  if (info.tierTypeName) {
    body.dataset.tier = info.tierTypeName;
  } else {
    delete body.dataset.tier;
  }
  body.innerHTML = `
    ${bungieImageHtml(entry.image, "ib-art")}
    <p class="section-label">Bungie data: ${escapeHtml(bungieKindLabel(entry))}</p>
    <div class="ib-badges">${gameBadges([entry.game])}</div>
    ${leadHtml}
    ${shortTextHtml}
    ${factsHtml}
    ${blockTextHtml}
    ${linkListSection(parentLabel, parents)}
    ${contentsSectionHtml}
    ${screensHtml(screens)}
    ${linkListSection("Offered by", foundIn)}
    ${linkListSection("Carried by", toldBy)}
    ${linkedHtml}
    <p class="muted ib-hash ib-line"><span>Bungie manifest: ${escapeHtml(manifestReference)}</span>${copyButtonHtml(manifestReference, "manifest reference")}</p>`;
  hydrateIcons(body);
  showPictures(body);
}

// Opens one entry by its id (game-kind-hash), fetching it in full. Returns
// false when the id is not a Bungie data entry id. push is true when the
// address should be updated to match.
async function openBungieEntry(id, { push = true } = {}) {
  let idText = id;
  if (isMissing(idText)) {
    idText = "";
  }
  const idMatch = BUNGIE_ENTRY_PATTERN.exec(idText);
  if (!idMatch || !BUNGIE_KIND_LABELS[idMatch[2]]) {
    return false;
  }
  const [, game, kind, hash] = idMatch;
  state.openSlug = `${BUNGIE_CATEGORY}:${id}`;
  bungieEntryRequestNumber += 1;
  const requestNumber = bungieEntryRequestNumber;

  const title = modal.querySelector("#infobaseModalTitle");
  const body = modal.querySelector('[data-ib="detail"]');
  title.textContent = "Loading";
  body.innerHTML = `<div class="empty"><span class="spinner" aria-hidden="true"></span></div>`;
  if (modal.classList.contains("hidden")) {
    openModal("infobaseModal");
  }
  modal.querySelector(".modal").scrollTop = 0;
  updateStepper();
  if (push) {
    setPath(BUNGIE_CATEGORY, id);
  }

  try {
    const reply = await fetchBungie(`/api/infobase?bungie=${kind}&game=${game}&hash=${hash}`);
    if (requestNumber !== bungieEntryRequestNumber || state.openSlug !== `${BUNGIE_CATEGORY}:${id}`) {
      return true;
    }
    renderBungieDetail(reply);
  } catch (error) {
    if (requestNumber !== bungieEntryRequestNumber || state.openSlug !== `${BUNGIE_CATEGORY}:${id}`) {
      return true;
    }
    title.textContent = "Bungie data";
    const isNotFound = readErrorField(error, "status") === 404;
    let messageText;
    if (isNotFound) {
      messageText = "We can't find that entry in the Bungie data. The latest sync may have removed it.";
    } else {
      messageText = errorText(error, "Bungie data is searched live, so you'll need a connection.");
    }
    let iconName = "alert";
    if (readErrorField(error, "code") === "offline") {
      iconName = "wifiOff";
    }
    let retryButtonHtml = "";
    if (!isNotFound) {
      retryButtonHtml = `<button class="btn btn-quiet small" type="button" data-bd-retry="${escapeHtml(id)}">Try again</button>`;
    }
    body.innerHTML = `
      <div class="empty">
        <span data-icon="${iconName}"></span>
        <p>${escapeHtml(messageText)}</p>
        ${retryButtonHtml}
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
function bungieReferencesHtml(bungie) {
  let bungieReferences = bungie;
  if (isMissing(bungieReferences)) {
    bungieReferences = {};
  }
  const references = Object.entries(bungieReferences).filter(([game, reference]) => {
    if (game !== "d1" && game !== "d2") {
      return false;
    }
    if (!reference || typeof reference !== "object") {
      return false;
    }
    return /^\d{1,12}$/.test(String(reference.hash));
  });
  const referenceTexts = references.map(([game, reference]) => {
    let gameLabel = "D2";
    if (game === "d1") {
      gameLabel = "D1";
    }
    let definitionName = reference.def;
    if (isMissing(definitionName)) {
      definitionName = "definition";
    }
    return `${gameLabel} ${definitionName} ${reference.hash}`;
  });
  const referenceHtmlParts = references.map(([game, reference], index) => {
    const kind = DEFINITION_TO_KIND[reference.def];
    if (kind) {
      return `<a class="ib-bdlink" href="${escapeHtml(buildBungieEntryPath(kind, game, reference.hash))}">${escapeHtml(referenceTexts[index])}</a>`;
    }
    return escapeHtml(referenceTexts[index]);
  });
  if (references.length === 0) {
    return "";
  }
  return `<p class="muted ib-hash ib-line"><span>Bungie manifest: ${referenceHtmlParts.join(" / ")}</span>${copyButtonHtml(referenceTexts.join(" / "), "manifest reference")}</p>`;
}

// A small button at the end of a line that copies that line's value.
function copyButtonHtml(text, what) {
  if (isMissing(text) || text === "") {
    return "";
  }
  return `<button class="ib-copy" type="button" data-copy="${escapeHtml(String(text))}" aria-label="Copy ${escapeHtml(what)}" title="Copy"><span data-icon="copy"></span></button>`;
}

// details JSON as plain text, for copying.
function detailsPlain(value) {
  if (isMissing(value)) {
    return "";
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        return detailsPlain(item);
      })
      .filter(Boolean)
      .join(", ");
  }
  if (typeof value === "object") {
    return Object.entries(value)
      .map(([key, innerValue]) => {
        return `${prettyKey(key)}: ${detailsPlain(innerValue)}`;
      })
      .join("\n");
  }
  return String(value);
}

// The games a weapon or armour source is shown for, in order, with labels.
const GEAR_SOURCE_GAMES = [["d2", "Destiny 2"], ["d1", "Destiny 1"]];
// Destiny 1 lists every place a piece could drop (ten for some exotics):
// this many show, the rest open with "+N more".
const SOURCES_SHOWN = 4;

// Where a weapon or armour row comes from, as the sync stored it in
// details.source: { d2: [...], d1: [...] }, each game always a list (empty
// when it has none). null when the row has no source at all.
function sourceByGameOf(row) {
  if (isMissing(row.details) || typeof row.details !== "object") {
    return null;
  }
  const storedSource = row.details.source;
  if (isMissing(storedSource) || typeof storedSource !== "object") {
    return null;
  }
  const sourceByGame = {};
  let hasAny = false;
  for (const [game] of GEAR_SOURCE_GAMES) {
    let gameSources = [];
    if (Array.isArray(storedSource[game])) {
      gameSources = storedSource[game].filter((sourceText) => {
        return typeof sourceText === "string" && sourceText.trim() !== "";
      });
    }
    sourceByGame[game] = gameSources;
    if (gameSources.length) {
      hasAny = true;
    }
  }
  if (!hasAny) {
    return null;
  }
  return sourceByGame;
}

// The "Source" fact of a weapon or armour row: a line per game, each marked
// with its game. Destiny 2 gives one place per version, joined with ";" and
// oldest first; Destiny 1 gives tags, joined with ",", and a long list shows
// the first few with the rest behind "+N more" (which then reads "Show
// fewer" and lists the rest on the line below). Returns [html, plain text],
// or null when the row has no source.
function sourceFact(row) {
  const sourceByGame = sourceByGameOf(row);
  if (sourceByGame === null) {
    return null;
  }
  const linesHtml = [];
  const linesText = [];
  for (const [game, gameLabel] of GEAR_SOURCE_GAMES) {
    const gameSources = sourceByGame[game];
    if (gameSources.length === 0) {
      continue;
    }
    let separator = ", ";
    if (game === "d2") {
      separator = "; ";
    }
    const shownSources = gameSources.slice(0, SOURCES_SHOWN);
    const hiddenSources = gameSources.slice(SOURCES_SHOWN);
    let moreHtml = "";
    if (hiddenSources.length) {
      moreHtml = `<details class="ib-source-more"><summary><span class="ib-source-count">+${hiddenSources.length} more</span><span class="ib-source-fewer">Show fewer</span></summary><span class="ib-source-rest">${escapeHtml(hiddenSources.join(separator))}</span></details>`;
    }
    linesHtml.push(`<span class="ib-source-line"><span class="ib-source-game">${gameLabel}:</span> ${escapeHtml(shownSources.join(separator))}${moreHtml}</span>`);
    linesText.push(`${gameLabel}: ${gameSources.join(separator)}`);
  }
  return [linesHtml.join(""), linesText.join("\n")];
}

// The free-form details shown under the facts: everything but the source,
// which has its own fact, and the exotic perks and catalysts, which have
// their own blocks.
function otherDetailsOf(details) {
  if (isMissing(details) || typeof details !== "object" || Array.isArray(details)) {
    return details;
  }
  const otherDetails = { ...details };
  delete otherDetails.source;
  delete otherDetails.perks;
  delete otherDetails.catalysts;
  return otherDetails;
}

// Fills the detail panel with one curated row: its picture, summary, exotic
// perks and catalysts, every field, the free-form details, lore, sources and Bungie references.
function renderDetail(table, row) {
  const ownKeys = Object.keys(row).filter((key) => {
    return !CORE_KEYS.has(key) && key !== "created_at" && key !== "lore";
  });
  const facts = ownKeys
    .map((key) => {
      let label = FIELD_LABEL[key];
      if (isMissing(label)) {
        label = prettyKey(key);
      }
      return [label, fieldHtml(table, key, row[key]), fieldText(table, key, row[key])];
    })
    .filter((fact) => {
      return Boolean(fact[1]);
    });
  const gearSource = sourceFact(row);
  if (gearSource !== null) {
    facts.push(["Source", gearSource[0], gearSource[1]]);
  }

  let sourceUrls = row.source_urls;
  if (isMissing(sourceUrls)) {
    sourceUrls = [];
  }
  const sources = sourceUrls
    .map((url) => {
      return safeUrl(url);
    })
    .filter(Boolean)
    .map((url) => {
      return `<li><a class="ib-source" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(hostOf(url))}<span data-icon="externalLink"></span></a>${copyButtonHtml(url, "link")}</li>`;
    })
    .join("");

  const pictures = referencePictures(row.bungie);
  const title = modal.querySelector("#infobaseModalTitle");
  title.innerHTML = `${bungieImageHtml(pictures.icon, "ib-title-icon")}<span>${escapeHtml(row.name)}</span>${copyButtonHtml(row.name, "name")}`;
  hydrateIcons(title);
  showPictures(title);
  const body = modal.querySelector('[data-ib="detail"]');
  if (typeof row.tier === "string" && row.tier) {
    body.dataset.tier = row.tier;
  } else {
    delete body.dataset.tier;
  }

  let summaryHtml = "";
  if (row.summary) {
    summaryHtml = `<p class="ib-lead ib-line"><span>${escapeHtml(row.summary)}</span>${copyButtonHtml(row.summary, "summary")}</p>`;
  }
  let factsHtml = "";
  if (facts.length) {
    const factItems = facts
      .map(([label, html, text]) => {
        return `<dt>${escapeHtml(label)}</dt><dd class="ib-line"><span>${html}</span>${copyButtonHtml(text, label)}</dd>`;
      })
      .join("");
    factsHtml = `<dl class="ib-dl">${factItems}</dl>`;
  }
  let loreHtml = "";
  if (row.lore) {
    loreHtml = `<p class="section-label ib-line"><span>Lore</span>${copyButtonHtml(row.lore, "lore")}</p><div class="ib-lore">${escapeHtml(row.lore)}</div>`;
  }
  let sourcesHtml = "";
  if (sources) {
    sourcesHtml = `<p class="section-label">Sources</p><ul class="ib-sources">${sources}</ul>`;
  }
  body.innerHTML = `
    ${bungieImageHtml(pictures.image, "ib-art")}
    <p class="section-label">${escapeHtml(CATEGORY_LABELS[table])}</p>
    <div class="ib-badges">${gameBadges(row.games)}</div>
    ${summaryHtml}
    ${exoticBlocksHtml(row, { pictureHtml: bungieImageHtml, copyHtml: copyButtonHtml })}
    ${factsHtml}
    ${detailsTopHtml(otherDetailsOf(row.details))}
    ${loreHtml}
    ${sourcesHtml}
    ${bungieReferencesHtml(row.bungie)}`;
  hydrateIcons(body);
  showPictures(body);
}

// Opens the detail panel for a row. Returns false when the row is unknown.
// push is true when the address should be updated to match.
function openDetail(table, slug, { push = true } = {}) {
  const row = nameIndex.get(`${table}:${slug}`);
  if (!row) {
    return false;
  }
  state.openSlug = `${table}:${slug}`;
  renderDetail(table, row);
  openModal("infobaseModal");
  modal.querySelector(".modal").scrollTop = 0;
  updateStepper();
  if (push) {
    setPath(table, slug);
  }
  return true;
}

// Keeps the address in step with what is on screen, without a new history
// entry per click. Only while the info base is the view on show.
function setPath(table, slug) {
  if (routeParts()[0] !== "infobase") {
    return;
  }
  navigate(pathFor(table, slug), { replace: true, silent: true });
}

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------

// Shows the saved copy at once, then fetches the bundle and saves it when
// the server's version differs. Offline or failed loads are noted in state.
async function load() {
  state.loading = !state.data;
  state.failed = null;
  if (!state.data) {
    const saved = await readSaved();
    if (saved && saved.tables) {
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
    let freshTables;
    if (fresh) {
      freshTables = fresh.tables;
    }
    let currentVersion;
    if (state.data) {
      currentVersion = state.data.version;
    }
    if (freshTables && fresh.version !== currentVersion) {
      state.data = { version: fresh.version, tables: fresh.tables, savedAt: Date.now() };
      indexRows();
      await writeSaved(state.data);
      announceDataChange();
    } else if (state.data) {
      // Same content: just note that it was checked now.
      state.data.savedAt = Date.now();
      await writeSaved(state.data);
    }
  } catch (error) {
    if (isOfflineError(error)) {
      state.offline = true;
    } else if (!state.data) {
      state.failed = errorText(error);
    } else {
      state.offline = true; // a stale copy is still the best thing to show
    }
  }
  state.loading = false;
  renderAll();
  applyPath();
}

// The bundle download infobaseTables is waiting on, or null. Shared, so that
// callers asking at the same time (the offline prefetch and the top bar's
// suggestions, on a first visit) download it once.
let tablesFetch = null;

// The curated tables for other views (the question form's page picker):
// what this view already holds, else the saved copy, else a fresh fetch,
// which is saved for next time. Throws only when none of those work.
export async function infobaseTables() {
  if (state.data && state.data.tables) {
    return state.data.tables;
  }
  const saved = await readSaved();
  if (saved && saved.tables) {
    return saved.tables;
  }
  if (tablesFetch === null) {
    tablesFetch = fetchAndSaveTables().finally(() => {
      tablesFetch = null;
    });
  }
  return tablesFetch;
}

// Downloads the curated tables, saves them for next time and says so.
// Resolves to the tables; throws when the reply holds none.
async function fetchAndSaveTables() {
  const fresh = await call("GET", "/api/infobase?bundle=1");
  if (!fresh || !fresh.tables) {
    throw new Error("empty");
  }
  await writeSaved({ version: fresh.version, tables: fresh.tables, savedAt: Date.now() });
  announceDataChange();
  return fresh.tables;
}

// The rows of the weapons or armor list for other code (the top bar's
// suggestions): what this view already holds, else the saved copy. Never
// fetches. Resolves to the rows, or null when neither is there yet.
export async function infobaseGearRows(table) {
  if (!GEAR_TABLES.has(table)) {
    return null;
  }
  const rows = readGearRows(table);
  if (!isMissing(rows)) {
    return rows;
  }
  const saved = await readSaved(`gear:${table}`);
  if (saved && saved.rows) {
    return saved.rows;
  }
  return null;
}

// Weapons and armor: the saved copy shows at once; then, if the server's
// version differs, every page is fetched again and saved. A failed or offline
// load is only tried again on "Try again", on choosing the tab again, or when
// the connection comes back, never in a loop.
const gearLoads = {};

// Starts loading a weapons or armor list, unless it was already started.
function ensureGear(table) {
  if (!GEAR_TABLES.has(table)) {
    return;
  }
  if (isMissing(gearLoads[table])) {
    gearLoads[table] = loadGear(table);
  }
}

// Saves everything the info base needs for offline use, one list at a time:
// the curated tables, then weapons, then armor. Called quietly after the first
// page has loaded, whichever page that is. Never throws: a failure here only
// means the lists are fetched later, when their tab is opened.
export async function prefetchForOffline() {
  try {
    await infobaseTables();
  } catch (error) {
    console.warn("info base prefetch failed:", error);
  }
  for (const table of ["weapons", "armor"]) {
    ensureGear(table);
    try {
      await gearLoads[table];
    } catch (error) {
      console.warn(`${table} prefetch failed:`, error);
    }
  }
}

// Loads a weapons or armor list again (after a failure, or going offline),
// unless a load is already running.
function retryGear(table) {
  if (gearLoads[table] && state.gear[table] && state.gear[table].loading) {
    return;
  }
  delete gearLoads[table];
  ensureGear(table);
}

// Redraws what depends on a gear list: the buttons above a search of the
// Bungie data, and the list itself when it is the one on show.
function gearChanged(table) {
  if (state.category === BUNGIE_CATEGORY && findPart("perkhits")) {
    renderPerkHits();
  }
  if (state.category !== table) {
    return;
  }
  renderBanner();
  renderFilters();
  renderList();
}

// Loads one gear list: the saved copy first, then every page from the server
// when its version differs, saving the result for offline use.
async function loadGear(table) {
  if (isMissing(state.gear[table])) {
    state.gear[table] = { rows: null };
  }
  const gearState = state.gear[table];
  gearState.loading = true;
  gearState.failed = null;
  gearState.loaded = 0;
  gearChanged(table);

  if (!gearState.rows) {
    const saved = await readSaved(`gear:${table}`);
    if (saved && saved.rows) {
      Object.assign(gearState, { rows: saved.rows, version: saved.version, savedAt: saved.savedAt });
      indexRows();
      gearChanged(table);
      applyPath();
    }
  }

  try {
    const { version } = await call("GET", `/api/infobase?table=${table}&version=1`);
    if (version !== gearState.version || !gearState.rows) {
      const rows = [];
      // The version in the address keeps the edge cache from mixing two syncs.
      for (let page = 0; ; page += 1) {
        const pageReply = await call("GET", `/api/infobase?table=${table}&page=${page}&v=${encodeURIComponent(version)}`, undefined, { timeout: 30000 });
        let pageRows = pageReply.rows;
        if (isMissing(pageRows)) {
          pageRows = [];
        }
        rows.push(...pageRows);
        gearState.loaded = rows.length;
        if (!gearState.rows) {
          gearChanged(table);
        }
        if (!pageReply.more) {
          break;
        }
      }
      Object.assign(gearState, { rows, version, savedAt: Date.now() });
      indexRows();
      await writeSaved({ rows, version, savedAt: gearState.savedAt }, `gear:${table}`);
      announceDataChange();
    }
    gearState.offline = false;
  } catch (error) {
    if (isOfflineError(error) || gearState.rows) {
      gearState.offline = true;
    } else {
      gearState.failed = errorText(error);
    }
  }
  gearState.loading = false;
  gearChanged(table);
  applyPath();
}

// Reads /infobase/<category>/<slug> and moves the view to match.
function applyPath() {
  const [view, table, slug, entry] = routeParts();
  // Back or forward to an address with no row in it: close the open one.
  let rowPart = slug;
  if (table === BUNGIE_CATEGORY) {
    rowPart = entry;
  }
  if ((view !== "infobase" || !rowPart) && state.openSlug) {
    closeModal("infobaseModal");
  }
  if (view !== "infobase") {
    return;
  }
  if (table === BUNGIE_CATEGORY) {
    applyBungiePath(slug, entry);
    return;
  }
  if (table && Object.hasOwn(CATEGORY_LABELS, table) && table !== state.category) {
    state.category = table;
    state.page = 0;
    state.filters = {};
    renderAll();
  }
  ensureGear(state.category);
  let isReady;
  if (GEAR_TABLES.has(table)) {
    isReady = readGearRows(table);
  } else {
    isReady = state.data;
  }
  if (table && slug && isReady && state.openSlug !== `${table}:${slug}`) {
    openDetail(table, slug, { push: false });
  }
}

// /infobase/bungie[/<kind>[/<entry>]]
function applyBungiePath(kind, entry) {
  let hasChanged = false;
  if (state.category !== BUNGIE_CATEGORY) {
    state.category = BUNGIE_CATEGORY;
    state.page = 0;
    state.filters = {};
    hasChanged = true;
  }
  let nextKind = state.bungie.kind;
  if (kind && (BUNGIE_KIND_LABELS[kind] || kind === "all")) {
    nextKind = kind;
  }
  if (nextKind !== state.bungie.kind) {
    state.bungie.kind = nextKind;
    state.bungie.category = "";
    state.page = 0;
    hasChanged = true;
  }
  if (hasChanged) {
    renderAll();
  }
  loadBungie();
  if (entry && state.openSlug !== `${BUNGIE_CATEGORY}:${entry}`) {
    openBungieEntry(entry, { push: false });
  }
}

// ---------------------------------------------------------------------------
// Wiring
// ---------------------------------------------------------------------------

// Switches to a category: resets the page and filters, starts any load it
// needs, updates the address and redraws.
function selectCategory(id) {
  state.category = id;
  state.page = 0;
  state.filters = {};
  const gearState = state.gear[id];
  if (gearState && (gearState.failed || gearState.offline)) {
    retryGear(id);
  } else {
    ensureGear(id);
  }
  setPath(id);
  renderAll();
  if (id === BUNGIE_CATEGORY) {
    loadBungie();
  }
  revealTab();
}

// Attaches every click, key, input and window listener of the view.
function bind() {
  root.addEventListener("click", (event) => {
    const tab = event.target.closest("[data-cat]");
    if (tab) {
      selectCategory(tab.dataset.cat);
      return;
    }

    const gameButton = event.target.closest("[data-game]");
    if (gameButton) {
      state.game = gameButton.dataset.game;
      state.page = 0;
      if (state.category === BUNGIE_CATEGORY) {
        renderGames();
        loadBungie();
        return;
      }
      renderFilters();
      renderGames();
      renderList();
      return;
    }

    if (event.target.closest("[data-ib-retry]")) {
      if (state.category === BUNGIE_CATEGORY) {
        loadBungie({ force: true });
      } else if (GEAR_TABLES.has(state.category)) {
        retryGear(state.category);
      } else {
        load();
      }
      return;
    }

    const filterButton = event.target.closest("[data-filter]");
    if (filterButton) {
      const { filter: field, value } = filterButton.dataset;
      if (state.category === BUNGIE_CATEGORY) {
        if (field === "category") {
          state.bungie.category = value;
        } else {
          if (value) {
            state.bungie.kind = value;
          } else {
            state.bungie.kind = "all";
          }
          state.bungie.category = "";
          setPath(BUNGIE_CATEGORY);
        }
        state.page = 0;
        renderFilters();
        loadBungie();
        return;
      }
      if (value) {
        state.filters[field] = value;
      } else {
        delete state.filters[field];
      }
      state.page = 0;
      renderFilters();
      renderList();
      return;
    }

    const pageButton = event.target.closest("[data-page]");
    if (pageButton && !pageButton.disabled) {
      state.page = Number(pageButton.dataset.page);
      if (state.category === BUNGIE_CATEGORY) {
        loadBungie();
      } else {
        renderList();
      }
      // Back to the top of the list, where the new page starts.
      findPart("count").scrollIntoView({ block: "start", behavior: "smooth" });
      return;
    }

    const perkHit = event.target.closest("[data-perk-hit]");
    if (perkHit) {
      const [table, slug] = perkHit.dataset.perkHit.split(":");
      openDetail(table, slug);
      return;
    }

    const card = event.target.closest(".ib-card");
    if (card) {
      if (card.dataset.bd) {
        openBungieEntry(card.dataset.bd);
      } else {
        openDetail(card.dataset.table, card.dataset.slug);
      }
    }
  });

  // Arrow keys move between the category tabs, wrapping around.
  findPart("tabs").addEventListener("keydown", (event) => {
    const categoryIds = CATEGORIES.map(([id]) => {
      return id;
    });
    const currentIndex = categoryIds.indexOf(state.category);
    let nextIndex = currentIndex;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (currentIndex + 1) % categoryIds.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (currentIndex - 1 + categoryIds.length) % categoryIds.length;
    } else {
      return;
    }
    event.preventDefault();
    selectCategory(categoryIds[nextIndex]);
    const nextTab = document.getElementById(`ib-tab-${categoryIds[nextIndex]}`);
    if (nextTab) {
      nextTab.focus();
    }
  });

  // Changing the page size keeps the person near the same entries.
  findPart("size").addEventListener("change", (event) => {
    const newSize = Number(event.target.value);
    if (!PAGE_SIZES.includes(newSize)) {
      return;
    }
    // Stay near the same entries: the page that holds the first one shown.
    const firstShownIndex = state.page * state.pageSize;
    state.pageSize = newSize;
    state.page = Math.floor(firstShownIndex / newSize);
    localStorage.setItem(PAGE_SIZE_STORAGE_KEY, String(newSize));
    if (state.category === BUNGIE_CATEGORY) {
      loadBungie();
    } else {
      renderList();
    }
  });

  findPart("search").addEventListener("input", (event) => {
    state.query = event.target.value;
    state.page = 0;
    // Bungie data asks the server, so wait for a pause in the typing.
    clearTimeout(bungieSearchTimer);
    if (state.category === BUNGIE_CATEGORY) {
      bungieSearchTimer = setTimeout(() => {
        loadBungie();
      }, 300);
      return;
    }
    renderFilters();
    renderList();
  });

  // The left and right arrow keys step to the previous and next entry on
  // the page while the detail panel is open, unless focus is in a field.
  modal.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }
    if (event.target.closest("input, textarea, select, [contenteditable]")) {
      return;
    }
    if (openCardIndex() === -1) {
      return;
    }
    event.preventDefault();
    if (event.key === "ArrowLeft") {
      stepEntry(-1);
    } else {
      stepEntry(1);
    }
  });

  // Share, copy and retry buttons, and links to other rows inside the
  // detail panel.
  modal.addEventListener("click", async (event) => {
    const stepButton = event.target.closest("[data-ib-step]");
    if (stepButton) {
      stepEntry(Number(stepButton.dataset.ibStep));
      return;
    }
    const shareButton = event.target.closest("[data-ib-share]");
    if (shareButton) {
      await shareOpenPage();
      return;
    }
    const copyButton = event.target.closest(".ib-copy");
    if (copyButton) {
      const didCopy = await copyText(copyButton.dataset.copy);
      let toastMessage = "Couldn't copy that.";
      let toastKind = "error";
      if (didCopy) {
        toastMessage = "Copied.";
        toastKind = "ok";
      }
      toast(toastMessage, { kind: toastKind });
      if (didCopy) {
        const icon = copyButton.querySelector("[data-icon]");
        icon.setAttribute("data-icon", "check");
        hydrateIcons(copyButton);
        setTimeout(() => {
          icon.setAttribute("data-icon", "copy");
          hydrateIcons(copyButton);
        }, 1200);
      }
      return;
    }
    const retryButton = event.target.closest("[data-bd-retry]");
    if (retryButton) {
      openBungieEntry(retryButton.dataset.bdRetry, { push: false });
      return;
    }
    // Links to Bungie data entries (a.ib-bdlink) are plain addresses: the
    // router moves to them and applyPath opens the entry.
    const link = event.target.closest("a.ib-link");
    if (!link) {
      return;
    }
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
    if (state.category === BUNGIE_CATEGORY && (state.bungie.offline || state.bungie.failed)) {
      loadBungie({ force: true });
    }
    if (GEAR_TABLES.has(state.category)) {
      const gearState = state.gear[state.category];
      if (gearState && (gearState.offline || gearState.failed)) {
        retryGear(state.category);
      }
    }
    if (state.offline || !state.data) {
      load();
    }
  });
  window.addEventListener("offline", () => {
    state.offline = Boolean(state.data);
    renderBanner();
  });
}

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

// Builds the view inside the given element, once: the page frame, the
// detail panel, the listeners, then the first draw and the data load.
export function mount(rootElement) {
  if (state.mounted) {
    return;
  }
  state.mounted = true;
  root = rootElement;
  root.innerHTML = shellHtml();

  const holder = document.createElement("div");
  holder.innerHTML = modalHtml();
  modal = holder.firstElementChild;
  document.body.appendChild(modal);

  hydrateIcons(root);
  hydrateIcons(modal);
  // A picture that did not load is removed rather than shown broken.
  document.addEventListener(
    "picture-error",
    (event) => {
      const failedElement = event.target;
      if (failedElement instanceof HTMLImageElement && /\bib-(icon|title-icon|art)\b/.test(failedElement.className)) {
        failedElement.remove();
      }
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
  if (!state.mounted) {
    return;
  }
  applyPath();
  if (!state.data && !state.loading) {
    load();
  }
}

// The top bar's search: Bungie data, every kind, both games, this text.
export function searchEverything(text) {
  if (!state.mounted) {
    return;
  }
  closeModal("infobaseModal");
  state.category = BUNGIE_CATEGORY;
  state.bungie.kind = "all";
  state.bungie.category = "";
  state.game = "all";
  state.filters = {};
  state.page = 0;
  let searchText = text;
  if (isMissing(searchText)) {
    searchText = "";
  }
  state.query = String(searchText).slice(0, 120);
  findPart("search").value = state.query;
  setPath(BUNGIE_CATEGORY);
  renderAll();
  loadBungie();
}

// Kept so other code can close the panel, e.g. when the view changes.
export function hideDetail() {
  closeModal("infobaseModal");
}
