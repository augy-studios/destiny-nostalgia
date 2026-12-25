// The site's one page (index.html), sent with link preview tags that fit the
// address it was asked for. Chat apps and social sites read a link's title,
// description and picture from these tags without running any script, so
// the page has to carry them from the start.
//
// vercel.json sends these addresses here:
//
//   /infobase/<table>/<slug>                      one curated row, such as a weapon
//   /infobase/bungie/<kind>/<game>-<kind>-<hash>  one entry of Bungie's data
//   /games/<id>                                   one game
//   /games/fishing/trip/<code>                    a shared fishing trip
//   /games/explore/<map>                          one place in Explore
//   /s/<id>                                       a shared score page or fishing trip
//
// Anything else, or anything that cannot be found or read, gets the site's
// usual tags, so the page itself always loads. Only public data is read, and
// each query names the few columns a preview needs. A shared score's preview
// reads only the score and the mode, never its prompts or answers, so it is
// safe to cache even while a Daily's answers are held back.

import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { configured, rest } from "./_lib/supabase.js";
import { pictureToken } from "./_lib/picture-token.js";
import { getGame, pageTitleOf } from "../js/games/index.js";
import { mapById, mapPicture } from "../js/explore/places.js";
import { readTrip, tripPlaceInSentence, tripText } from "../js/fishing/trip.js";
import { ROUTE_END, STOPS, distanceText, stopIndexForDistance } from "../js/games/destinillion-route.js";

const SITE_ADDRESS = "https://corridors.uwuapps.org";
const SITE_TITLE = "Destiny Corridors Trivia";
const SITE_NAME = "UwU Apps";
// Every shared score and fishing trip gets a picture of its own
// (api/score/picture.js). Raise the version when the pictures' look changes,
// so chat apps and the edge ask for them afresh.
const SCORE_PICTURE_VERSION = 5;
const DEFAULT_IMAGE = `${SITE_ADDRESS}/DCT-main-v2.png`;
const LONGEST_DESCRIPTION = 200;

// How long the edge may keep a page before asking again, in seconds.
const CACHE_HEADER = "public, s-maxage=3600, stale-while-revalidate=86400";

// The curated tables a preview can come from, and the columns each one adds
// to the shared ones (name, summary and pictures) to describe a row.
const TABLE_COLUMNS = {
  releases: [],
  history: [],
  lore_timeline: [],
  destinations: [],
  characters: [],
  classes: [],
  elements: [],
  subclasses: [],
  species: [],
  factions: [],
  activities: [],
  bosses: [],
  vendors: [],
  facts: [],
  weapons: ["tier", "weapon_type"],
  armor: ["tier", "armor_type", "class_slug"],
};

// The Bungie kinds an entry address can name, and the manifest definitions
// that belong to each.
const BUNGIE_DEFINITIONS = {
  lore: ["DestinyLoreDefinition", "DestinyGrimoireCardDefinition"],
  items: ["DestinyInventoryItemDefinition"],
  activities: ["DestinyActivityDefinition"],
  destinations: ["DestinyDestinationDefinition"],
  places: ["DestinyPlaceDefinition"],
  vendors: ["DestinyVendorDefinition"],
  bundles: ["DestinyVendorDefinition"],
  factions: ["DestinyFactionDefinition"],
  species: ["DestinyRaceDefinition"],
  classes: ["DestinyClassDefinition"],
  elements: ["DestinyDamageTypeDefinition"],
};

// What the armour table's class_slug values are called on the page.
const CLASS_NAMES = { titan: "Titan", hunter: "Hunter", warlock: "Warlock" };

// The page's text, read once and kept for later requests.
let cachedPageText = null;

// Reads index.html: from the files sent with this function when it can,
// else from the site itself (an address no rewrite sends here).
async function pageText(host) {
  if (cachedPageText !== null) {
    return cachedPageText;
  }
  try {
    const pagePath = fileURLToPath(new URL("../index.html", import.meta.url));
    cachedPageText = await readFile(pagePath, "utf8");
    return cachedPageText;
  } catch {
    const siteResponse = await fetch(`https://${host}/index.html`);
    if (!siteResponse.ok) {
      throw new Error(`index.html ${siteResponse.status}`);
    }
    cachedPageText = await siteResponse.text();
    return cachedPageText;
  }
}

// Makes text safe to put inside an HTML attribute or element.
function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// Shortens text to fit a preview, ending on a whole word with an ellipsis.
function shorten(text, longest) {
  const singleLine = String(text).replace(/\s+/g, " ").trim();
  if (singleLine.length <= longest) {
    return singleLine;
  }
  const cut = singleLine.slice(0, longest - 1);
  const lastSpace = cut.lastIndexOf(" ");
  if (lastSpace > longest / 2) {
    return `${cut.slice(0, lastSpace)}\u2026`;
  }
  return `${cut}\u2026`;
}

// The address of a picture for a link preview, from a path the sync stored,
// or null for none. It points at this site's own /api/image with a picture
// token, never at Bungie. This is the one picture address that stays public:
// chat apps and search crawlers read the tag without running any script, so
// they cannot fetch the picture the way the page does.
function bungiePicture(path) {
  if (typeof path !== "string" || !path.startsWith("/")) {
    return null;
  }
  const token = pictureToken(path);
  if (token === null) {
    return null;
  }
  return `${SITE_ADDRESS}/api/image?token=${token}`;
}

// The kind of piece a weapon or armour row is, such as "Legendary Hand
// Cannon" or "Exotic Warlock Chest Armor", or "" when the row says nothing.
function gearLine(table, row) {
  const words = [];
  if (row.tier) {
    words.push(row.tier);
  }
  if (table === "armor") {
    const className = CLASS_NAMES[row.class_slug];
    if (className) {
      words.push(className);
    }
    if (row.armor_type) {
      words.push(row.armor_type);
    }
  }
  if (table === "weapons" && row.weapon_type) {
    words.push(row.weapon_type);
  }
  return words.join(" ");
}

// The preview for one curated row, or null when there is no such row.
async function curatedPreview(table, slug) {
  if (!Object.hasOwn(TABLE_COLUMNS, table)) {
    return null;
  }
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) {
    return null;
  }
  const columns = [
    "name",
    "summary",
    "destinyTwoImage:bungie->d2->>image",
    "destinyOneImage:bungie->d1->>image",
    ...TABLE_COLUMNS[table],
  ].join(",");
  const rows = await rest(`destinycorridors_${table}?select=${columns}&slug=eq.${slug}&limit=1`);
  if (!Array.isArray(rows) || rows.length === 0) {
    return null;
  }
  const row = rows[0];

  const parts = [];
  const kindLine = gearLine(table, row);
  if (kindLine) {
    parts.push(kindLine);
  }
  if (row.summary) {
    parts.push(row.summary);
  }

  let image = bungiePicture(row.destinyTwoImage);
  if (image === null) {
    image = bungiePicture(row.destinyOneImage);
  }
  return { title: row.name, description: parts.join(" \u2014 "), image };
}

// The preview for one Bungie entry, named as "<game>-<kind>-<hash>", or null
// when the address is wrong or there is no such entry.
async function bungiePreview(kind, entryName) {
  if (!Object.hasOwn(BUNGIE_DEFINITIONS, kind)) {
    return null;
  }
  const match = /^(d1|d2)-([a-z]+)-(\d{1,12})$/.exec(entryName);
  if (match === null) {
    return null;
  }
  const game = match[1];
  const hash = match[3];
  const columns = "name,description,screenshot:data->>screenshot,image:data->>image";
  const definitions = BUNGIE_DEFINITIONS[kind].join(",");
  const rows = await rest(
    `destinycorridors_manifest?select=${columns}&game=eq.${game}&hash=eq.${hash}&definition=in.(${definitions})&limit=1`,
  );
  if (!Array.isArray(rows) || rows.length === 0) {
    return null;
  }
  const row = rows[0];

  let image = bungiePicture(row.screenshot);
  if (image === null) {
    image = bungiePicture(row.image);
  }
  let description = "";
  if (row.description) {
    description = row.description;
  }
  return { title: row.name, description, image };
}

// The preview for one game's page, or null when there is no such game.
function gamePreview(gameId) {
  // Fishing and Explore are casual extras that are not in the games registry,
  // so their previews are written out here.
  if (gameId === "fishing") {
    return {
      title: "Fishing",
      description: "Kick back at a pond, from the EDZ to the Dreaming City, cast a line and fill your fish journal.",
      image: `${SITE_ADDRESS}/images/games/fishing.webp`
    };
  }
  if (gameId === "explore") {
    return {
      title: "Explore",
      description: "Float round some of Destiny's prettiest places as a tiny glowing orb, on your own or with friends.",
      image: `${SITE_ADDRESS}/images/games/explore.webp`
    };
  }
  const game = getGame(gameId);
  if (game === null || game === undefined) {
    return null;
  }
  let image = null;
  if (game.art) {
    image = `${SITE_ADDRESS}${game.art}`;
  }
  return { title: pageTitleOf(game), description: game.blurb, image };
}

// The preview for one place in Explore. One that doesn't exist, isn't open yet or
// has to be found shows the list of places, so it gets Explore's own preview.
function explorePreview(mapId) {
  const map = mapById(mapId);
  if (map === null || !map.isOpen || map.isSecret === true) {
    return gamePreview("explore");
  }
  return {
    title: `Explore ${map.sentenceName}`,
    description: `${map.name}, ${map.place}. ${map.line} Float about as a tiny glowing orb, on your own or with friends.`,
    image: `${SITE_ADDRESS}${mapPicture(map)}`,
  };
}

// A stop's title as it reads inside a sentence: "the Moon", "Titan".
function sentenceTitle(stop) {
  if (stop.title.startsWith("The ")) {
    return `the ${stop.title.slice(4)}`;
  }
  return stop.title;
}

// The preview's line about where a flight ended.
function flightEndText(distance) {
  if (distance > ROUTE_END) {
    return "This Guardian flew right past Kepler and out of the solar system.";
  }
  if (distance <= 0) {
    return "This Guardian's ship stayed at the Tower.";
  }
  return `This Guardian made it to ${sentenceTitle(STOPS[stopIndexForDistance(distance)])}.`;
}

// A whole number with thousands separators.
function thousands(number) {
  return Math.round(number).toLocaleString("en-GB");
}

// The preview for a shared score page, or null when there is no such page.
// Only the game, kind, score, mode, day and fishing trip are read: never the
// prompts, answers or the digest.
async function scorePreview(id) {
  if (!/^[A-Za-z0-9]{7}$/.test(id)) {
    return null;
  }
  const columns = "game,kind:summary->>kind,score:summary->score,mode:summary->>mode,day:summary->>day,checked:summary->checked,trip:summary->>trip";
  const rows = await rest(`destinycorridors_score_links?id=eq.${id}&select=${columns}&limit=1`);
  if (!Array.isArray(rows) || rows.length === 0) {
    return null;
  }
  const row = rows[0];
  if (row.kind === "trip") {
    return tripPreview(row.trip);
  }
  const game = getGame(row.game);
  const score = Number(row.score);
  if (game === null || game === undefined || !Number.isFinite(score)) {
    return null;
  }
  const image = `${SITE_ADDRESS}/api/score/picture?id=${id}&v=${SCORE_PICTURE_VERSION}`;
  if (row.kind === "flight") {
    let place = "Destinillion";
    if (row.mode === "d" && row.checked === true) {
      place = "the Destinillion Daily";
    }
    const description = `${flightEndText(score)} Open the flight log to see how the journey went, prompt by prompt.`;
    return { title: `Flew ${distanceText(score)} in ${place}`, description, image };
  }
  let turnName = "question";
  if (game.turnName) {
    turnName = game.turnName;
  }
  return {
    title: `${thousands(score)} points in ${game.title}`,
    description: `See how the game went, ${turnName} by ${turnName}, then have a go yourself.`,
    image,
  };
}

// The preview for a shared fishing trip, all read from its code, or null when
// the code is not one.
function tripPreview(code) {
  const trip = readTrip(code);
  if (trip === null) {
    return null;
  }
  return {
    title: `Caught ${tripText(trip)}`,
    description: `See what this Guardian caught at ${tripPlaceInSentence(trip)}, then cast a line yourself.`,
    image: `${SITE_ADDRESS}/api/score/picture?trip=${code}&v=${SCORE_PICTURE_VERSION}`,
  };
}

// Works out the preview for a request from the query vercel.json built, or
// null for the site's usual tags.
async function previewFor(query) {
  if (typeof query.game === "string") {
    return gamePreview(query.game);
  }
  if (typeof query.trip === "string") {
    return tripPreview(query.trip);
  }
  if (typeof query.explore === "string") {
    return explorePreview(query.explore);
  }
  if (!configured()) {
    return null;
  }
  if (typeof query.score === "string") {
    return scorePreview(query.score);
  }
  if (typeof query.bungie === "string" && typeof query.entry === "string") {
    return bungiePreview(query.bungie, query.entry);
  }
  if (typeof query.table === "string" && typeof query.slug === "string") {
    return curatedPreview(query.table, query.slug);
  }
  return null;
}

// Swaps one tag's content in the page for new content. Each tag is found by
// the attribute that names it, such as property="og:title".
function replaceTagContent(page, nameAttribute, newContent) {
  const pattern = new RegExp(`(<meta ${nameAttribute} content=")[^"]*(")`);
  return page.replace(pattern, (whole, before, after) => {
    return `${before}${escapeHtml(newContent)}${after}`;
  });
}

// The page with its title, description, picture and address set from a
// preview. With no picture the site's own picture stays, as a small card.
function pageWithPreview(page, preview, address) {
  const title = `${preview.title} | ${SITE_TITLE}`;
  let description = shorten(preview.description, LONGEST_DESCRIPTION);
  if (!description) {
    description = `${preview.title}, in ${SITE_TITLE}: fan-made Destiny trivia.`;
  }
  let image = DEFAULT_IMAGE;
  let cardType = "summary";
  if (preview.image !== null) {
    image = preview.image;
    cardType = "summary_large_image";
  }

  let result = page.replace(/<title>[^<]*<\/title>/, () => {
    return `<title>${escapeHtml(title)}</title>`;
  });
  result = replaceTagContent(result, 'name="description"', description);
  result = replaceTagContent(result, 'property="og:title"', title);
  result = replaceTagContent(result, 'property="og:description"', description);
  result = replaceTagContent(result, 'property="og:url"', address);
  result = replaceTagContent(result, 'property="og:image"', image);
  result = replaceTagContent(result, 'name="twitter:image:src"', image);
  result = replaceTagContent(result, 'name="twitter:card"', cardType);
  result = result.replace(/(<link rel="canonical" href=")[^"]*(")/, (whole, before, after) => {
    return `${before}${escapeHtml(address)}${after}`;
  });
  return result.replace('<meta name="twitter:card"', () => {
    return (
      `<meta name="twitter:title" content="${escapeHtml(title)}">\n` +
      `    <meta name="twitter:description" content="${escapeHtml(description)}">\n` +
      `    <meta name="twitter:card"`
    );
  });
}

// The page's own address, rebuilt from the query vercel.json built, so it
// never depends on what the host passes along.
function addressOf(query) {
  if (typeof query.score === "string") {
    return `${SITE_ADDRESS}/s/${encodeURIComponent(query.score)}`;
  }
  if (typeof query.trip === "string") {
    return `${SITE_ADDRESS}/games/fishing/trip/${encodeURIComponent(query.trip)}`;
  }
  if (typeof query.explore === "string") {
    return `${SITE_ADDRESS}/games/explore/${encodeURIComponent(query.explore)}`;
  }
  if (typeof query.game === "string") {
    return `${SITE_ADDRESS}/games/${encodeURIComponent(query.game)}`;
  }
  if (typeof query.bungie === "string" && typeof query.entry === "string") {
    return `${SITE_ADDRESS}/infobase/bungie/${encodeURIComponent(query.bungie)}/${encodeURIComponent(query.entry)}`;
  }
  return `${SITE_ADDRESS}/infobase/${encodeURIComponent(query.table)}/${encodeURIComponent(query.slug)}`;
}

// Sends the page. Never fails because of a preview: a missing row or a
// database error only means the site's usual tags.
export default async function handler(request, response) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.setHeader("Allow", "GET, HEAD");
    response.status(405).end();
    return;
  }

  let host = "corridors.uwuapps.org";
  if (typeof request.headers.host === "string") {
    host = request.headers.host;
  }
  let page;
  try {
    page = await pageText(host);
  } catch (error) {
    console.error(error);
    response.setHeader("Cache-Control", "no-store");
    response.redirect(307, "/");
    return;
  }

  let query = request.query;
  if (query === null || query === undefined) {
    query = {};
  }
  let preview = null;
  try {
    preview = await previewFor(query);
  } catch (error) {
    console.error(error);
  }

  let finalPage = page;
  if (preview !== null && preview.title) {
    finalPage = pageWithPreview(page, preview, addressOf(query));
  }
  response.setHeader("Content-Type", "text/html; charset=utf-8");
  response.setHeader("Cache-Control", CACHE_HEADER);
  response.status(200).send(finalPage);
}
