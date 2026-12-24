// Destinillion's play screen, for both the Daily and the Unlimited game (see
// js/play/host.js for the play-module contract). The rules and the name lists
// come from js/games/destinillion.js and js/games/destinillion-names.js, the
// route from js/games/destinillion-route.js; this draws the journey (the 3D
// scene of js/play/destinillion-journey.js, with HTML name cards, a distance
// meter and toasts over it), the prompt, the timer, the name box
// (js/play/name-combo.js) and the score page's extras.
//
// Before the game the loading screen (destinillion-loading.js) gets every planet
// ready, and the finished 3D view then goes from screen to screen through the
// hangar (destinillion-hangar.js): the game, the score page's route map, and
// the next game.
//
// One fluid run: the player types a name and presses Enter. A name that does
// not fit shakes the box and buzzes, and the player tries again at once (up
// to MAX_SENDS sends a prompt, the fitting one included). The first name that
// fits is the answer: the prompt locks, the ship flies on by that answer's
// distance, and the next prompt opens by itself with its full time. When the
// time runs out the ship stalls and the next prompt opens. There is no Lock
// in or Next button, and the name box is mounted once per run and never
// disabled, so the focus (and a phone's on-screen keyboard) stays in it.
// Unlimited has a Skip button, since its prompts can last over 4 minutes: it
// locks the prompt with no answer, as running out of time does.
//
// Whether a name fits is known at once, in the browser: a run that holds the
// whole context (party, offline, a pasted Unlimited seed) asks acceptsOf
// itself; a run whose prompts the server hands out (Daily, online Unlimited)
// gets the open prompt's `accepts` with the prompt from POST
// /api/destinillion/turn. The server checks every move again at the lock.
// The bonus prompt (when a set has one) takes one try, judged at the lock.
//
// Daily, and Unlimited online with no pasted seed: the run's context has no
// prompts. Each prompt comes from /api/destinillion/turn with the packed log
// so far, once on opening (the first prompt, and after each { next }) and
// once after each { lock }, whose reply is the reveal. The flight between a
// lock and the next { next } is free time: { next } is appended, and the
// next prompt asked for, only after the ship has arrived and the tab is
// visible. Such an Unlimited run counts toward the answer percentages when
// every answer comes within PROMPT_SECONDS (the server decides, at the
// finish).
//
// What the run keeps for the score page, on run.destinillion:
//   { reveals: [RevealView], prompts: [PromptView], seconds, isServerTurns,
//     endings: ["time" | "tries" | "late" | "skip" | undefined] }
// endings says why a prompt that scored nothing ended: its time ran out,
// its tries ran out, or its time ran out while the page was away.
//
// Browser storage (localStorage), both written and read only here:
//   destinycorridors.destinillion.daily    { day, score, tiers, streak,
//       lastDay }: the last Daily run this browser finished; day is
//       "YYYY-MM-DD", score the distance flown, tiers one entry per prompt (a
//       tier id, "bonus" for a right bonus, or "" for a miss), streak how many
//       days in a row ended with lastDay (local only).
//   destinycorridors.destinillion.seconds  25, 60 or 0 (no limit): the time per
//       prompt chosen for Unlimited (WCAG 2.2.1, Timing Adjustable). An older
//       250 reads as no limit, any other value as PROMPT_SECONDS.
// A Daily run in progress is also kept, through js/engine/client.js
// (destinycorridors.dailyRun, described there), with this module's own
// record of what was shown: { prompts: [PromptView], reveals: [RevealView] }.
// A reload, a crash or a closed tab then carries the run on from where the
// server has it ("Continue today's run" on the start page).

import { call, clientKey, errorText } from "../api.js";
import { getSettings, onSettingsChange, openSettings } from "../settings.js";
import { escapeHtml, formatDay, hydrateIcons } from "../ui.js";
import { icons } from "../icons.js";
import { forgetUnfinishedRun, readUnfinishedRun, rewindSession, saveUnfinishedRun, setStartOptions } from "../engine/client.js";
import { packLog } from "../engine/record.js";
import { shareScoreLink } from "../engine/share.js";
import { getGame, pageTitleOf } from "../games/index.js";
import { parseSeed } from "../engine/seed.js";
import { BONUS_BASE, MAX_SENDS, NO_LIMIT_SECONDS, PROMPT_COUNT, PROMPT_SECONDS, RARITY_TIERS, TURN_SECONDS_CHOICES, acceptsOf, dayOf, dayWindow, loadKindEntries, promptView, revealView } from "../games/destinillion.js";
import { answerId, idIndex, resolve, suggest } from "../games/destinillion-names.js";
import { DISTANCE_UNIT, ROUTE_END, STOPS, distanceText, nextStopAfter, stopIndexForDistance } from "../games/destinillion-route.js";
import { createSoundPlayer } from "../sound.js";
import { createSoundToggle } from "../sound-toggle.js";
import { createJourneyAudio, layerFiles } from "./destinillion-audio.js";
import { connectShip, emptyHangar, holdReadyShip, openShip, parkShip, prepareShip, releaseShip, takeShip, wakeShip } from "./destinillion-hangar.js";
import { shouldGoStraightOn, showLoading } from "./destinillion-loading.js";
import { checkLastVisit, noteTrouble, startWatching, stopWatching, wantedClass } from "./destinillion-trouble.js";
import { GAME_START_EVENT } from "./game-start.js";
import { warmDestinillionAssets } from "../offline-warm.js";
import { mountNameCombo } from "./name-combo.js";
import { loadBlobImage, releasePictures } from "../image-blob.js";
import { rulesSectionsHtml } from "./rules-html.js";

// Where the last finished Daily run is remembered (see the top of the file).
const DAILY_STORAGE_KEY = "destinycorridors.destinillion.daily";
// Where Unlimited's time per prompt is remembered (see the top of the file).
const SECONDS_STORAGE_KEY = "destinycorridors.destinillion.seconds";
// The longest time Unlimited offered before it had no limit.
const OLD_LONGEST_SECONDS = 250;
// The time choices Unlimited offers (TURN_SECONDS_CHOICES).
const TIME_CHOICES = TURN_SECONDS_CHOICES.map((choiceSeconds) => {
  if (choiceSeconds === NO_LIMIT_SECONDS) {
    return { seconds: choiceSeconds, label: "No limit" };
  }
  return { seconds: choiceSeconds, label: `${choiceSeconds} seconds` };
});
// A prompt is locked no sooner than this far into it, so a quick answer can
// never make a turn shorter than the rules allow (minTurnMilliseconds, 600),
// which would make the server refuse the whole run.
const LOCK_AFTER_MILLISECONDS = 700;
// How often the timer's logic runs (the bar itself moves every frame).
const TICK_MILLISECONDS = 200;
// The spoken warnings: milliseconds left, and what is said.
const TIME_WARNINGS = [
  { milliseconds: 10000, text: "10 seconds left" },
  { milliseconds: 5000, text: "5 seconds left" },
];
// The last seconds that tick (with sound on), counted down.
const TICKING_SECONDS = 5;
// After this long waiting for the server's reveal, the card says so.
const SERVER_WAIT_MILLISECONDS = 3000;
// How long a flight lasts by tier (matched to the flight sounds; the scene
// uses the same table). Used for the distance meter's count and when the 3D
// scene is not there.
const FLIGHT_MILLISECONDS = { common: 1100, uncommon: 1900, rare: 1900, legendary: 2600, exotic: 2600, destinillion: 2600, bonus: 1100 };
// With reduced motion every move is a short fade (the scene's own cut).
const CUT_MILLISECONDS = 250;
// After a flight the ship rests this long before the next prompt opens:
// longer when it reached a stop (the name card changed), and longer still
// with reduced motion, as no movement carries the news.
const ARRIVE_HOLD_MILLISECONDS = 900;
const CRUISE_HOLD_MILLISECONDS = 300;
const REDUCED_ARRIVE_HOLD_MILLISECONDS = 1200;
const REDUCED_CRUISE_HOLD_MILLISECONDS = 600;
// A stall (no answer fitted) holds this long after its animation.
const STALL_HOLD_MILLISECONDS = 600;
const REDUCED_STALL_HOLD_MILLISECONDS = 1000;
// How long "Skipped" shows, and longer for the bonus prompt, whose answer it
// tells.
const SKIP_HOLD_MILLISECONDS = 800;
const SKIP_BONUS_HOLD_MILLISECONDS = 2500;
// How long the stall animation plays (the scene's own; a still view waits
// this long too).
const STALL_MILLISECONDS = 800;
// The finale: the scene's crane up over the route (the scene says how long
// it may take), then a short hold.
const FINALE_HOLD_MILLISECONDS = 500;
// How long the finish sound needs before the results may replace the game
// (it has faded by then; see sounds/destinillion/CREDITS.md).
const FINISH_SOUND_MILLISECONDS = 1400;
// The still "Doesn't fit" badge shows this long (reduced motion).
const BADGE_MILLISECONDS = 1500;
// A stop counts as "arrived at" up to this far past it (as in the scene).
const ARRIVE_WINDOW = 60;
// The screen reader log keeps this many messages.
const LIVE_MESSAGE_LIMIT = 3;
// What each kind of prompt is called on the screen.
const KIND_LABELS = {
  weapon: "Weapon",
  armour: "Armour",
  character: "Character",
  "character-or-boss": "Character or boss",
  boss: "Boss",
  activity: "Activity",
  destination: "Destination",
  release: "Release",
  subclass: "Subclass",
  super: "Super",
  faction: "Faction",
  species: "Species",
  "enemy-race": "Enemy race",
  curated: "Name",
  any: "Name",
};
// What a stop is part of, for sentences such as "You reached Titan, Saturn."
const PLACE_PARENTS = {
  tower: "Earth",
  cosmodrome: "Earth",
  reef: "the Asteroid Belt",
  io: "Jupiter",
  europa: "Jupiter",
  dreadnaught: "Saturn's rings",
  titan: "Saturn",
  neomuna: "Neptune",
  kepler: "the Oort Cloud",
};
// A ticket can be played for this long after it was given (as in
// api/game/finish.js), so a kept run is not offered after it.
const TICKET_MILLISECONDS = 6 * 60 * 60 * 1000;
// The turn endpoint's answers that end a run for good: the kept run is
// forgotten, and the play screen offers a way on.
const FINAL_TURN_ERRORS = ["not_found", "not_yours", "already_finished", "expired", "rules_changed", "bad_turn", "too_slow", "day_over", "played_today", "unknown_game"];
// Where the recorded sound effects are (see CREDITS.md there).
const SOUND_FOLDER = "/sounds/destinillion/";

// The game id the start page should start as soon as it is drawn, or null.
// The play screen sets it just before it goes back to the start page, for
// "Play today's new set" and "Play Unlimited" (see mountIntro).
let pendingStartId = null;

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

// Reads a JSON value from localStorage, or null when there is none or the
// browser will not let the page read its storage.
function readStored(key) {
  try {
    const text = localStorage.getItem(key);
    if (text === null) {
      return null;
    }
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// Saves a JSON value in localStorage. A browser that refuses storage just
// forgets, which is fine: these are conveniences.
function writeStored(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Nothing to do.
  }
}

// Unlimited's chosen time per prompt in seconds, from the browser's storage,
// or PROMPT_SECONDS when nothing (or a value no longer offered) is saved.
function chosenSeconds() {
  const saved = readStored(SECONDS_STORAGE_KEY);
  if (saved === OLD_LONGEST_SECONDS) {
    return NO_LIMIT_SECONDS;
  }
  if (TURN_SECONDS_CHOICES.includes(saved)) {
    return saved;
  }
  return PROMPT_SECONDS;
}

// How long a run gives each prompt, in seconds, or NO_LIMIT_SECONDS. A game with a fixed limit
// (the Daily set) always uses it. A party game gives everyone the same
// PROMPT_SECONDS, whatever each player picked for Unlimited on their own
// device. An online Unlimited run uses the seconds the server holds it to
// (the start reply's, run.seconds); any other Unlimited run the player's
// choice.
function runSeconds(run) {
  const definition = run.definition;
  if (definition.maxTurnMilliseconds) {
    return Math.round(definition.maxTurnMilliseconds / 1000);
  }
  if (run.party) {
    return PROMPT_SECONDS;
  }
  if (TURN_SECONDS_CHOICES.includes(run.seconds)) {
    return run.seconds;
  }
  return chosenSeconds();
}

// What the play screen needs from a run's context, read from its short keys
// (see the top of js/games/destinillion.js): { hasPrompts, promptTotal, day }.
// hasPrompts is false for the client context ({ v, m, d, n }), whose prompts
// come from the server; promptTotal is its n (0 otherwise); day is the
// context's d, or null.
function contextParts(context) {
  const parts = { hasPrompts: false, promptTotal: 0, day: null };
  if (context === null || context === undefined || typeof context !== "object") {
    return parts;
  }
  const storedPrompts = context.q;
  const storedPromptTotal = context.n;
  const storedDay = context.d;
  parts.hasPrompts = Array.isArray(storedPrompts);
  if (Number.isInteger(storedPromptTotal)) {
    parts.promptTotal = storedPromptTotal;
  }
  if (typeof storedDay === "string" && storedDay !== "") {
    parts.day = storedDay;
  }
  return parts;
}

// The day of a run: start.js names it for a Daily run, and a daily context
// holds it too. null for any other run.
function runDayOf(run) {
  if (typeof run.day === "string") {
    return run.day;
  }
  return contextParts(run.context).day;
}

// "3 h 12 min", "12 min" or "less than a minute", for a span of milliseconds.
function formatSpan(milliseconds) {
  const totalMinutes = Math.floor(Math.max(0, milliseconds) / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes - hours * 60;
  if (hours > 0) {
    return `${hours} h ${minutes} min`;
  }
  if (minutes > 0) {
    return `${minutes} min`;
  }
  return "less than a minute";
}

// How long until the next Daily set, as text ("3 h 12 min").
function timeToNextSet() {
  const now = Date.now();
  const todayWindow = dayWindow(dayOf(now));
  return formatSpan(todayWindow.end - now);
}

// The other mode of a game with modes (Unlimited for the Daily game's
// definition), from its variants, or null.
function otherModeId(gameDefinition) {
  if (!gameDefinition || !Array.isArray(gameDefinition.variants)) {
    return null;
  }
  const otherIds = gameDefinition.variants.filter((variantId) => {
    return variantId !== gameDefinition.id;
  });
  if (otherIds.length === 0) {
    return null;
  }
  return otherIds[0];
}

// What a prompt's kind is called on the screen.
function kindLabel(kind) {
  if (Object.hasOwn(KIND_LABELS, kind)) {
    return KIND_LABELS[kind];
  }
  return "Name";
}

// A whole number with thousands separators: 3550 -> "3,550".
function formatNumber(value) {
  let number = Math.round(Number(value));
  if (!Number.isFinite(number)) {
    number = 0;
  }
  return number.toLocaleString("en-GB");
}

// "About 1 in 27 players", from a share in basis points (hundredths of a percent).
function oneInText(shareBasisPoints) {
  const share = Number(shareBasisPoints);
  if (!(share > 0)) {
    return "Hardly anyone";
  }
  const oneIn = Math.max(1, Math.round(10000 / share));
  if (oneIn === 1) {
    return "Nearly everyone";
  }
  return `About 1 in ${formatNumber(oneIn)} players`;
}

// A share in basis points as a percentage: 210 -> "2.1%", 24 -> "0.24%".
function percentText(shareBasisPoints) {
  const share = Number(shareBasisPoints);
  if (!(share >= 0)) {
    return "";
  }
  let digits = 1;
  if (share < 100) {
    digits = 2;
  }
  const percent = Number((share / 100).toFixed(digits));
  return `${percent.toLocaleString("en-GB")}%`;
}

// The names for a list of answer ids, skipping ids the name list does not
// know. names is a Map from id to name, or null.
function namesOf(ids, names) {
  if (!Array.isArray(ids) || names === null || names === undefined) {
    return [];
  }
  const found = [];
  for (const id of ids) {
    const name = names.get(id);
    if (name !== undefined && name !== null && !found.includes(name)) {
      found.push(name);
    }
  }
  return found;
}

// A tier's chip: the tier's word beside its engram, never colour alone.
function tierChipHtml(tierId, labelText) {
  return `<span class="dn-tier" data-tier="${escapeHtml(tierId)}"><span class="dn-engram" aria-hidden="true"></span>${escapeHtml(labelText)}</span>`;
}

// What a reveal counts as in the stored record and the share text: a tier
// id, "bonus" for a right bonus, or "" for a miss.
function revealMark(reveal) {
  if (!reveal || !reveal.isRight) {
    return "";
  }
  if (reveal.isBonus) {
    return "bonus";
  }
  if (reveal.tier) {
    return reveal.tier;
  }
  return "";
}

// The distance a reveal flew (0 for a miss). Older reveals had only base.
function revealDistance(reveal) {
  if (!reveal) {
    return 0;
  }
  let distance = Number(reveal.distance);
  if (!Number.isFinite(distance)) {
    distance = Number(reveal.base);
  }
  if (!Number.isFinite(distance) || distance < 0) {
    return 0;
  }
  return distance;
}

// The total distance of a list of reveals (holes count as 0).
function totalDistanceOf(reveals) {
  let total = 0;
  for (const reveal of reveals) {
    total = total + revealDistance(reveal);
  }
  return total;
}

// A tier's label from its id, for the route overview ("" when unknown).
function tierLabelOf(tierId) {
  const tier = RARITY_TIERS.find((candidate) => {
    return candidate.id === tierId;
  });
  if (tier === undefined) {
    return "";
  }
  return tier.label;
}

// How many players gave an answer of a tier, for "How to play": "under 0.25%
// of players said it", "1% to 3%" or "15% or more".
function bandText(tier) {
  const fromPercent = tier.fromBasisPoints / 100;
  const toPercent = tier.toBasisPoints / 100;
  if (tier.fromBasisPoints === 0) {
    return `under ${toPercent}% of players said it`;
  }
  if (tier.id === "common") {
    return `${fromPercent}% or more`;
  }
  return `${fromPercent}% to ${toPercent}%`;
}

// ---------------------------------------------------------------------------
// The route in words
// ---------------------------------------------------------------------------

// The stops and waypoints strictly after fromDistance and at or before
// toDistance, in route order.
function stopsBetween(fromDistance, toDistance) {
  return STOPS.filter((stop) => {
    return stop.distance > fromDistance && stop.distance <= toDistance;
  });
}

// A stop's title as it reads inside a sentence: "the Moon", "Titan".
function sentenceTitle(stop) {
  if (stop.title.startsWith("The ")) {
    return `the ${stop.title.slice(4)}`;
  }
  return stop.title;
}

// Where a distance has taken the ship, as words for a sentence: "Titan,
// Saturn", "the Reef, the Asteroid Belt", or "beyond the edge of the system,
// 300 million km past Kepler".
function placeWords(distance) {
  if (distance > ROUTE_END) {
    return `beyond the edge of the system, ${distanceText(distance - ROUTE_END)} past Kepler`;
  }
  const stop = STOPS[stopIndexForDistance(distance)];
  let words = sentenceTitle(stop);
  if (Object.hasOwn(PLACE_PARENTS, stop.id)) {
    words = `${words}, ${PLACE_PARENTS[stop.id]}`;
  }
  return words;
}

// Astronomical units from the Sun at a distance along the route, worked out
// in a straight line between the stops' own values.
function astronomicalUnitsAt(distance) {
  const index = stopIndexForDistance(distance);
  const here = STOPS[index];
  if (index + 1 >= STOPS.length) {
    return here.astronomicalUnits;
  }
  const next = STOPS[index + 1];
  const fraction = (distance - here.distance) / (next.distance - here.distance);
  return here.astronomicalUnits + (next.astronomicalUnits - here.astronomicalUnits) * fraction;
}

// "5.2 AU from the Sun", "120 AU from the Sun", or past Kepler "Past the
// Oort Cloud".
function astronomicalUnitsText(distance) {
  if (distance > ROUTE_END) {
    return "Past the Oort Cloud";
  }
  const units = astronomicalUnitsAt(distance);
  let shown = formatNumber(units);
  if (units < 10) {
    shown = units.toFixed(1);
  }
  return `${shown} AU from the Sun`;
}

// Whether a distance rests at a stop: within ARRIVE_WINDOW past it (where
// the scene frames that stop's body).
function isAtStop(distance) {
  if (distance > ROUTE_END) {
    return false;
  }
  const reached = STOPS[stopIndexForDistance(distance)];
  return distance - reached.distance <= ARRIVE_WINDOW;
}

// What the name card shows for a ship resting at a distance: { overline,
// title, line }. It names what the 3D scene frames there (SPEC-3D 1.4).
//   - past Kepler: "Past the edge", "Beyond the edge", "300 past Kepler"
//   - within ARRIVE_WINDOW of a stop: "Arrived" (or "Launch" at the start,
//     "Now passing" for a waypoint)
//   - in the last 30% of a leg: "Approaching" the next stop, and how far
//   - otherwise, in open space: "Next stop" and how far it is (the scene
//     looks ahead to the next stop's body)
function placeCard(distance) {
  if (distance > ROUTE_END) {
    return { overline: "Past the edge", title: "Beyond the edge", line: `${distanceText(distance - ROUTE_END)} past Kepler` };
  }
  const reached = STOPS[stopIndexForDistance(distance)];
  if (isAtStop(distance)) {
    let overline = "Arrived";
    if (distance === 0) {
      overline = "Launch";
    } else if (reached.kind === "waypoint") {
      overline = "Now passing";
    }
    return { overline: overline, title: reached.title, line: reached.line };
  }
  const next = nextStopAfter(distance);
  if (next === null) {
    return { overline: "Arrived", title: reached.title, line: reached.line };
  }
  const legFraction = (distance - reached.distance) / (next.distance - reached.distance);
  let overline = "Next stop";
  if (legFraction >= 0.7) {
    overline = "Approaching";
  }
  return { overline: overline, title: next.title, line: `${distanceText(Math.round(next.distance - distance))} to go` };
}

// Where a run ended, as a title: the stop it reached ("Titan") when it
// rests there, "Past Titan" further on, or "Beyond the edge" past Kepler.
function restTitle(distance) {
  if (distance > ROUTE_END) {
    return "Beyond the edge";
  }
  const reached = STOPS[stopIndexForDistance(distance)];
  if (isAtStop(distance)) {
    return reached.title;
  }
  return `Past ${sentenceTitle(reached)}`;
}

// The journey view's accessible name: "Your ship at the Tower, distance 0
// million km", "Your ship just past Mars, distance 1,720 million km", "Your
// ship between Mars and the Reef, distance 1,800 million km" or "Your ship
// beyond the edge, 300 million km past Kepler".
function journeyLabel(distance) {
  if (distance > ROUTE_END) {
    return `Your ship beyond the edge of the system, ${distanceText(distance - ROUTE_END)} past Kepler, distance ${distanceText(distance)}`;
  }
  const reached = STOPS[stopIndexForDistance(distance)];
  if (distance === reached.distance) {
    return `Your ship at ${sentenceTitle(reached)}, distance ${distanceText(distance)}`;
  }
  if (distance - reached.distance <= ARRIVE_WINDOW) {
    return `Your ship just past ${sentenceTitle(reached)}, distance ${distanceText(distance)}`;
  }
  const next = nextStopAfter(distance);
  if (next === null) {
    return `Your ship past ${sentenceTitle(reached)}, distance ${distanceText(distance)}`;
  }
  return `Your ship between ${sentenceTitle(reached)} and ${sentenceTitle(next)}, distance ${distanceText(distance)}`;
}

// The sentence about stops a flight reached, for the screen reader: "Arrived
// at Titan, Saturn.", "Now passing the Moon.", or "" when it passed none.
function passedSentence(distance, passedStops) {
  if (passedStops.length === 0) {
    return "";
  }
  const card = placeCard(distance);
  if (card.overline === "Arrived") {
    return `Arrived at ${placeWords(distance)}.`;
  }
  if (card.overline === "Past the edge") {
    return "Past the edge of the system.";
  }
  return `Now passing ${sentenceTitle(passedStops[passedStops.length - 1])}.`;
}

// The flight's easing, the same as the 3D scene's (cubic-bezier(0.45, 0,
// 0.2, 1) in destinillion-journey.js), so the meter counts with the ship:
// the share of the distance flown after `progress` (0 to 1) of the time.
function flightEase(progress) {
  if (progress <= 0) {
    return 0;
  }
  if (progress >= 1) {
    return 1;
  }
  // One axis of the curve from (0, 0) to (1, 1) at a parameter.
  function axis(parameter, firstControl, secondControl) {
    const inverse = 1 - parameter;
    return 3 * inverse * inverse * parameter * firstControl + 3 * inverse * parameter * parameter * secondControl + parameter * parameter * parameter;
  }
  // The slope of axis() at a parameter.
  function slope(parameter, firstControl, secondControl) {
    const inverse = 1 - parameter;
    return 3 * inverse * inverse * firstControl + 6 * inverse * parameter * (secondControl - firstControl) + 3 * parameter * parameter * (1 - secondControl);
  }
  let guess = progress;
  for (let step = 0; step < 8; step += 1) {
    const gradient = slope(guess, 0.45, 0.2);
    if (Math.abs(gradient) < 1e-6) {
      break;
    }
    guess = Math.min(1, Math.max(0, guess - (axis(guess, 0.45, 0.2) - progress) / gradient));
  }
  return axis(guess, 0, 1);
}

// The name box's placeholder for a kind: "Type a boss's name", "Type an
// activity's name", or "Type a name" for a mixed prompt.
function placeholderFor(kind) {
  const label = kindLabel(kind).toLowerCase();
  if (label === "name" || label === "") {
    return "Type a name";
  }
  let article = "a";
  if (/^[aeiou]/.test(label)) {
    article = "an";
  }
  return `Type ${article} ${label}'s name`;
}

// ---------------------------------------------------------------------------
// How to play, and the start page's extras
// ---------------------------------------------------------------------------

// "How to play": the prompts, the distance table, the two modes, the bonus
// question, and the credits for the pictures and sounds.
export function rulesHtml() {
  const tierItems = RARITY_TIERS.slice()
    .reverse()
    .map((tier) => {
      let rangeText = `${formatNumber(tier.lowBase)} to ${distanceText(tier.highBase)}`;
      if (tier.lowBase === tier.highBase) {
        rangeText = distanceText(tier.highBase);
      }
      return `<li>${tierChipHtml(tier.id, tier.label)} <span>${bandText(tier)}: ${rangeText}</span></li>`;
    })
    .join("");
  const howTo = rulesSectionsHtml([
    {
      points: [
        `You get ${PROMPT_COUNT} prompts, like "Name an Exotic hand cannon". Type anything that fits.`,
        "Every right answer flies your ship further from the Tower. <strong>The rarer your answer, the further you go.</strong>",
        "Wrong? Just try again until the clock runs out. Typos and nicknames are fine.",
        "Run out of time and your ship goes nowhere that turn.",
      ],
    },
  ]);
  const modes = rulesSectionsHtml([
    {
      title: "Pick your mode",
      points: [
        `<strong>Daily</strong>: one ranked go a day, same prompts for everyone, ${PROMPT_SECONDS} seconds each. New set at 17:00 UTC. The clock doesn't stop if you leave.`,
        `<strong>Unlimited</strong>: random prompts, with a time limit or without, and you can skip the ones you don't know. Not ranked. Pick No limit if you're just here for the music.`,
      ],
    },
    {
      title: "Bonus question",
      points: [`Sometimes you get one at the end. One guess, and it's worth ${distanceText(BONUS_BASE)}.`],
    },
  ]);
  return `
    ${howTo}
    <section class="play-rules-part"><h3 class="play-rules-title">How far you fly</h3><ul class="play-list dn-rules-tiers">${tierItems}</ul></section>
    ${modes}
    <details class="dn-credits">
      <summary>Pictures, sounds and 3D</summary>
      <p>Planet imagery: NASA, NASA/JPL-Caltech, Space Science Institute, USGS Astrogeology, NASA Earth Observatory and NASA's Scientific Visualization Studio; Mars's clouds courtesy NASA/JPL/Malin Space Science Systems; Mercury NASA/Johns Hopkins University Applied Physics Laboratory/Carnegie Institution of Washington; the Sun courtesy of NASA/SDO and the AIA, EVE, and HMI science teams; its corona NASA/Aubrey Gemignani. All adapted and colour-graded for this game; not endorsed by NASA. Earth's clouds: we acknowledge the use of imagery provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Observing System Data and Information System (EOSDIS). Sounds: Destiny 2 (Bungie), cut from videos by Aegis Mind and MajCorpsie. Music: the official Destiny and Destiny 2 soundtracks (Bungie). The finish and time-out sounds: squidge316, stewdio2003, Jofae, xkeril, InMotionAudio and SoundDesignForYou (<a href="https://freesound.org" rel="noopener">Freesound</a>), CC0. 3D engine: three.js (MIT licence). Nessus and Kepler are rebuilt from pictures of Destiny 2, and the Reef is modelled after pictures of Destiny and Destiny 2, all © Bungie, Inc. The ship is our own design.</p>
    </details>`;
}

// The prompts locked in a kept run's log: its { lock } moves.
function lockedCountOf(log) {
  let lockedCount = 0;
  for (const entry of log) {
    const action = entry[2];
    if (action !== null && typeof action === "object" && action.lock === true) {
      lockedCount += 1;
    }
  }
  return lockedCount;
}

// The kept Daily run of today (engine/client.js), or null.
function todaysKeptRun(gameDefinition) {
  const kept = readUnfinishedRun(gameDefinition.id);
  if (kept === null || kept.day !== dayOf(Date.now())) {
    return null;
  }
  return kept;
}

// The local streak line for a stored Daily record: "3 days in a row", or ""
// for a streak under 2 or one that ended before yesterday.
function streakText(record) {
  if (record === null || typeof record !== "object") {
    return "";
  }
  const streak = Number(record.streak);
  if (!(streak >= 2) || typeof record.lastDay !== "string") {
    return "";
  }
  const today = dayOf(Date.now());
  const yesterday = dayOf(dayWindow(today).start - 1);
  if (record.lastDay !== today && record.lastDay !== yesterday) {
    return "";
  }
  return `${formatNumber(streak)} days in a row`;
}

// Optional host.js hook: extras on the start page under the start panel.
// Daily: "Today's set · new set in 3 h 12 min", "You flew 3,550 million km today" from
// localStorage, "Continue today's run" for a run a reload interrupted, and a
// Play Unlimited button when the Daily set cannot be started.
// Unlimited: "Practice sets. Not ranked.", which runs help the answer
// percentages, and the time per prompt (25 or 60 seconds, or no limit), which the
// start request sends (setStartOptions). Both: the game sounds switch.
// It follows the start panel's Mode radio buttons. When the play screen
// asked for a game to start straight away (pendingStartId: "Play today's new
// set", "Play Unlimited"), it starts it. Returns { destroy }.
export function mountIntro(element, gameDefinition) {
  const unlimitedId = otherModeId(gameDefinition);
  const timeNoteId = `dn-time-note-${Math.random().toString(36).slice(2, 8)}`;
  const timeChoicesHtml = TIME_CHOICES.map((choice) => {
    return `<label class="mode-btn dn-time-choice"><input class="visually-hidden" type="radio" name="dn-time" value="${choice.seconds}"><span>${escapeHtml(choice.label)}</span></label>`;
  }).join("");
  element.innerHTML = `
    <section class="panel dn-intro">
      <div class="panel-body stack">
        <div class="dn-intro-daily stack">
          <p class="dn-intro-line"><span data-icon="clock" aria-hidden="true"></span><span>Today's journey. The next set is ready in <span class="dn-intro-reset"></span>.</span></p>
          <p class="dn-intro-played" hidden></p>
          <div class="dn-intro-continue stack" hidden>
            <p><strong>Your run is still going.</strong> <span class="dn-intro-continue-text"></span></p>
            <button class="btn btn-primary" type="button" data-dn-continue><span data-icon="play" aria-hidden="true"></span>Continue today's run</button>
          </div>
          <div class="dn-intro-offer stack" hidden>
            <p class="muted">Want another go? Unlimited has random prompts and more time.</p>
            <button class="btn btn-outline" type="button" data-dn-unlimited><span data-icon="play" aria-hidden="true"></span>Play Unlimited</button>
          </div>
          <p class="muted dn-intro-more">Ranked, so it's ${PROMPT_SECONDS} seconds a prompt. Need longer? Try Unlimited.</p>
        </div>
        <div class="dn-intro-unlimited stack" hidden>
          <p class="dn-intro-line"><span data-icon="refresh" aria-hidden="true"></span><span>Practice sets. These aren't ranked.</span></p>
          <p class="muted dn-intro-counts">Answer everything within ${PROMPT_SECONDS} seconds and your answers help decide how rare each one is.</p>
          <fieldset class="dn-time" aria-describedby="${timeNoteId}">
            <legend class="field-label">Time per prompt</legend>
            <div class="segmented">${timeChoicesHtml}</div>
          </fieldset>
          <p class="muted dn-time-note" id="${timeNoteId}">Don't like the countdown? Turn off Show timers in <button class="dn-text-button" type="button" data-dn-settings>Settings</button>.</p>
        </div>
        <div class="dn-intro-sound">
          <p class="muted">Sound is off until you turn it on.</p>
        </div>
      </div>
    </section>`;
  hydrateIcons(element);

  const page = element.closest(".play-intro");
  let startArea = element.parentElement;
  if (page) {
    startArea = page;
  }
  const dailyPart = element.querySelector(".dn-intro-daily");
  const unlimitedPart = element.querySelector(".dn-intro-unlimited");
  const resetElement = element.querySelector(".dn-intro-reset");
  const playedElement = element.querySelector(".dn-intro-played");
  const offerElement = element.querySelector(".dn-intro-offer");
  const offerButton = element.querySelector("[data-dn-unlimited]");
  const moreTimeElement = element.querySelector(".dn-intro-more");
  const continueElement = element.querySelector(".dn-intro-continue");
  const continueText = element.querySelector(".dn-intro-continue-text");
  const continueButton = element.querySelector("[data-dn-continue]");
  const settingsButton = element.querySelector("[data-dn-settings]");
  const soundToggle = createSoundToggle({ hasVolume: true });
  const musicToggle = createSoundToggle({ hasVolume: true, isMusic: true });
  element.querySelector(".dn-intro-sound").append(soundToggle.element, musicToggle.element);

  // The start request carries Unlimited's chosen time (js/engine/client.js).
  if (unlimitedId !== null) {
    setStartOptions(unlimitedId, () => {
      return { seconds: chosenSeconds() };
    });
  }
  // A crash on the last visit has the journey start lighter this time.
  checkLastVisit();
  // The journey's code starts loading now, so the game screen opens quickly.
  import("./destinillion-journey.js").catch(() => {
    // The game screen tries again, and falls back to the still view.
  });

  // The mode the start panel has selected: its checked radio's game id.
  function selectedMode() {
    const checkedRadio = startArea.querySelector(".start-variant input:checked");
    if (checkedRadio) {
      return checkedRadio.value;
    }
    return gameDefinition.id;
  }

  // Ticks the saved time choice.
  function paintTimeChoice() {
    const seconds = chosenSeconds();
    for (const choiceLabel of element.querySelectorAll(".dn-time-choice")) {
      const radioInput = choiceLabel.querySelector("input");
      const isChosen = Number(radioInput.value) === seconds;
      radioInput.checked = isChosen;
      choiceLabel.classList.toggle("active", isChosen);
    }
  }

  // Whether the start panel's error line is showing.
  function isStartErrorShowing() {
    const errorLine = startArea.querySelector(".start-error");
    return Boolean(errorLine) && !errorLine.hidden && errorLine.textContent.trim() !== "";
  }

  // Shows the part for the selected mode, the time to the next set, and the
  // run already played today.
  function paint() {
    const isDaily = selectedMode() === gameDefinition.id;
    dailyPart.hidden = !isDaily;
    unlimitedPart.hidden = isDaily;
    resetElement.textContent = timeToNextSet();
    const record = readStored(DAILY_STORAGE_KEY);
    const kept = todaysKeptRun(gameDefinition);
    const isPlayedToday = kept === null && record !== null && typeof record === "object" && record.day === dayOf(Date.now());
    continueElement.hidden = !(isDaily && kept !== null);
    if (kept !== null) {
      const lockedCount = lockedCountOf(kept.log);
      let promptTotal = contextParts(kept.context).promptTotal;
      if (!(promptTotal > 0)) {
        promptTotal = PROMPT_COUNT;
      }
      continueText.textContent = `You've answered ${lockedCount} of ${promptTotal} prompts. The clock kept ticking while you were away, so any prompt that ran out in the meantime stalled the ship.`;
    }
    playedElement.hidden = !isPlayedToday;
    if (isPlayedToday) {
      const score = Number(record.score);
      let streakHtml = "";
      const streak = streakText(record);
      if (streak !== "") {
        streakHtml = ` <span class="dn-streak">${escapeHtml(streak)}</span>`;
      }
      playedElement.innerHTML = `<strong>You flew ${escapeHtml(distanceText(score))} today</strong> and reached ${escapeHtml(placeWords(score))}.${streakHtml}`;
    }
    offerElement.hidden = !(isDaily && kept === null && unlimitedId !== null && (isPlayedToday || isStartErrorShowing()));
    // The offer already says Unlimited has more time: one pitch is enough.
    moreTimeElement.hidden = !offerElement.hidden;
    paintTimeChoice();
  }

  // Switches the start panel to a mode (a game id) and starts it, as if the
  // player had picked it and pressed Play. Returns whether it could.
  function startMode(modeId) {
    const modeRadio = startArea.querySelector(`.start-variant input[value="${modeId}"]`);
    if (modeRadio) {
      modeRadio.checked = true;
      modeRadio.dispatchEvent(new Event("change", { bubbles: true }));
    } else if (modeId !== gameDefinition.id) {
      return false;
    }
    const playButton = startArea.querySelector("[data-play]");
    if (!playButton) {
      return false;
    }
    playButton.click();
    return true;
  }

  // Switches the start panel to Unlimited and starts it.
  function playUnlimited() {
    if (unlimitedId !== null) {
      startMode(unlimitedId);
    }
  }

  // Carries on today's kept run: the Daily mode's Play picks it up
  // (engine/client.js startGame).
  function continueRun() {
    startMode(gameDefinition.id);
  }

  // A Mode change on the start panel, or a time choice here.
  function onChange(event) {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.name === "dn-time") {
      writeStored(SECONDS_STORAGE_KEY, Number(target.value));
    }
    paint();
  }

  startArea.addEventListener("change", onChange);
  offerButton.addEventListener("click", playUnlimited);
  continueButton.addEventListener("click", continueRun);
  settingsButton.addEventListener("click", () => {
    openSettings();
  });
  // The start panel's error line (played today, offline) brings up the offer.
  const errorWatcher = new MutationObserver(() => {
    paint();
  });
  const errorLine = startArea.querySelector(".start-error");
  if (errorLine) {
    errorWatcher.observe(errorLine, { attributes: true, childList: true, characterData: true, subtree: true });
  }
  const resetTimer = setInterval(paint, 30000);
  paint();

  // The play screen asked for a game to start as soon as the start page is back.
  if (pendingStartId !== null) {
    const modeId = pendingStartId;
    pendingStartId = null;
    startMode(modeId);
  }

  return {
    destroy() {
      clearInterval(resetTimer);
      errorWatcher.disconnect();
      soundToggle.destroy();
      musicToggle.destroy();
      startArea.removeEventListener("change", onChange);
      element.innerHTML = "";
    },
  };
}

// Optional host.js hook: called when Play is pressed, before the game's ticket
// is asked for. Shows the loading screen, unless there is nothing to wait for or
// the run can't wait (shouldGoStraightOn). options:
//   isCustomSeed   the player pasted a seed
//   container      the element to draw in
//   coveredPage    the start page to put away meanwhile, or null in a party
//   signal         an AbortSignal: the page is being left
// Resolves to "cancelled" (don't start), or to { close }: start now, and call
// close() once the game has started or was refused. Rejects, with a text for the
// player, when the kept run it was to carry on has ended meanwhile.
export async function prepareStart(gameId, { isCustomSeed, container, coveredPage, signal }) {
  await checkLastVisit();
  if (signal.aborted) {
    return "cancelled";
  }
  const definition = getGame(gameId);
  const className = wantedClass();
  const readyShip = holdReadyShip(className);
  const isParty = coveredPage === null;
  // The kept run this start will carry on, as startGame decides it.
  let keptRun = null;
  let promptTotal = 0;
  let startDistance = 0;
  if (definition.daily && !isCustomSeed && !isParty) {
    keptRun = readUnfinishedRun(gameId);
  }
  if (keptRun !== null) {
    promptTotal = contextParts(keptRun.context).promptTotal;
    if (keptRun.extra !== null && typeof keptRun.extra === "object" && Array.isArray(keptRun.extra.reveals)) {
      startDistance = totalDistanceOf(keptRun.extra.reveals);
    }
  }
  const record = readStored(DAILY_STORAGE_KEY);
  const isPlayedToday = keptRun === null && !isCustomSeed && record !== null && typeof record === "object" && record.day === dayOf(Date.now());
  const isDaily = Boolean(definition.daily) && !isParty;
  if (shouldGoStraightOn({ isShipReady: readyShip !== null, className, isDaily, isOnline: navigator.onLine !== false, isPlayedToday, keptRun, promptTotal })) {
    return {
      close() {
        if (readyShip !== null) {
          releaseShip(readyShip);
        }
      },
    };
  }
  let title = "";
  if (!isParty) {
    let pageDefinition = definition;
    if (definition.variantOf) {
      pageDefinition = getGame(definition.variantOf);
    }
    title = pageTitleOf(pageDefinition);
  }
  const preparation = await showLoading({ container, coveredPage, title, className, startDistance, isReduced: isMotionReduced(), signal });
  // The Start button may have waited past the reset. Going on would ask for a ticket
  // for the next day's set, which is not what the player pressed.
  if (preparation !== "cancelled" && keptRun !== null && readUnfinishedRun(gameId) === null) {
    preparation.close();
    throw new Error("That run ended with the daily reset. There's a new set waiting whenever you're ready.");
  }
  return preparation;
}

// Optional host.js hook: the player left the game's page, so the 3D view kept
// for the next game is freed.
export function letGo() {
  emptyHangar();
  stopWatching();
}

// ---------------------------------------------------------------------------
// The screen
// ---------------------------------------------------------------------------

// Whether motion should be kept still: the player's system setting, or the
// site's background setting "off" (html[data-motion="off"], js/settings.js).
// The journey scene follows the same two by itself.
function isMotionReduced() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return true;
  }
  return document.documentElement.getAttribute("data-motion") === "off";
}

// A Promise that resolves after a number of milliseconds.
function wait(milliseconds) {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

// Waits for a Promise, but never longer than `milliseconds`: resolves with
// its value, or with `fallback` when it fails or takes too long. The game
// never waits on a picture.
function settleWithin(promise, milliseconds, fallback) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      resolve(fallback);
    }, milliseconds);
    Promise.resolve(promise).then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(fallback);
      },
    );
  });
}

// The flight log's slots: one per prompt ("B" for the bonus). Each has a
// hidden text that a screen reader reads in place of the marks.
function flightLogHtml(promptTotal) {
  const slots = [];
  for (let slotIndex = 0; slotIndex < promptTotal; slotIndex += 1) {
    let number = String(slotIndex + 1);
    let spoken = `Prompt ${slotIndex + 1}: still to come`;
    if (slotIndex >= PROMPT_COUNT) {
      number = "B";
      spoken = "Bonus boost: still to come";
    }
    slots.push(`<li class="dn-slot" data-slot="${slotIndex}" data-state="todo"><span class="dn-slot-number" aria-hidden="true">${number}</span><span class="dn-slot-mark" aria-hidden="true"><span class="dn-engram"></span></span><span class="dn-slot-distance" aria-hidden="true"></span><span class="visually-hidden dn-slot-text">${spoken}</span></li>`);
  }
  return slots.join("");
}

// The ticks of the distance gauge: one per stop on the route, placed by
// distance from the bottom (the gauge fills upward).
function gaugeTicksHtml() {
  return STOPS.filter((stop) => {
    return stop.kind === "stop" && stop.distance > 0 && stop.distance < ROUTE_END;
  })
    .map((stop) => {
      const percent = (stop.distance / ROUTE_END) * 100;
      return `<span class="dn-gauge-tick" style="bottom: ${percent.toFixed(2)}%"></span>`;
    })
    .join("");
}

// Leaves a run's music playing after the run itself is gone. It still follows
// the sound settings, and ends when another game starts.
function leaveMusicPlaying(journeyAudio) {
  journeyAudio.leave();
  const stopFollowingSettings = onSettingsChange(journeyAudio.update);
  document.addEventListener(GAME_START_EVENT, () => {
    stopFollowingSettings();
    journeyAudio.makeWay();
  }, { once: true });
}

// Draws the game into element and runs it as one continuous journey; calls
// over() the moment the run is over (once the last reveal is in, so the
// server has checked every turn and the score can be sent while the finale
// plays) and done() when the finale ends, so the score page follows with no
// button. leave(), when host.js passes it, takes the player back to the
// start page after a run that cannot go on. Returns { destroy }.
export function play(element, run, callbacks) {
  const session = run.session;
  const definition = run.definition;
  let context = run.context;
  if (context === null || context === undefined) {
    context = {};
  }
  const parts = contextParts(context);
  const isServerTurns = !parts.hasPrompts;
  const seconds = runSeconds(run);
  const hasTimeLimit = seconds !== NO_LIMIT_SECONDS;
  const timeLimit = seconds * 1000;
  const showTimer = getSettings().show_timer !== false;
  const uniqueId = `dn-${Math.random().toString(36).slice(2, 8)}`;
  const headingId = `${uniqueId}-heading`;

  // How many prompts this run has, the bonus included.
  let totalPrompts = 0;
  if (isServerTurns) {
    totalPrompts = parts.promptTotal;
  } else {
    totalPrompts = session.turnCount;
  }

  // A run carried on after a reload (engine/client.js startGame sets
  // run.resumed): the prompts and reveals it had already shown.
  let shownPrompts = [];
  let shownReveals = [];
  const resumed = run.resumed;
  if (resumed !== null && resumed !== undefined && typeof resumed === "object") {
    if (Array.isArray(resumed.prompts)) {
      shownPrompts = resumed.prompts.slice();
    }
    if (Array.isArray(resumed.reveals)) {
      shownReveals = resumed.reveals.slice();
    }
  }
  run.destinillion = { reveals: shownReveals, prompts: shownPrompts, seconds, isServerTurns, endings: [] };
  // Whether this run is kept in the browser so a reload can carry it on: a
  // ranked Daily run (see keepRun). An online Unlimited run is server-timed
  // too, but is never kept.
  const isKept = isServerTurns && Boolean(definition.daily) && Boolean(run.ticket) && !run.custom;

  // The distance flown so far: the sum of the reveals shown. The meter and
  // the ship show shownDistance, which catches up during a flight.
  let totalDistance = totalDistanceOf(shownReveals);
  let shownDistance = totalDistance;

  let timerHiddenAttribute = "";
  if (!showTimer) {
    timerHiddenAttribute = " hidden";
  }
  // In a party everyone has the same time, whatever they chose for Unlimited.
  let partyTimeHtml = "";
  if (run.party) {
    partyTimeHtml = `<p class="dn-party-time muted">${seconds} seconds a prompt for everyone</p>`;
  }
  let slotCount = totalPrompts;
  if (!(slotCount > 0)) {
    slotCount = PROMPT_COUNT;
  }
  element.innerHTML = `
    <div class="dn" data-phase="loading">
      <div class="dn-bar panel">
        <p class="dn-count"></p>
        <div class="dn-timer"${timerHiddenAttribute}>
          <span class="dn-clock"><span data-icon="timer" aria-hidden="true"></span><span class="dn-seconds"></span></span>
          <span class="dn-track" aria-hidden="true"><span class="dn-fill"></span></span>
        </div>
        ${partyTimeHtml}
        <p class="dn-distance"><span class="dn-distance-label">Distance</span> <strong class="dn-distance-value">0</strong> <span class="dn-distance-unit">${DISTANCE_UNIT}</span></p>
        <div class="dn-sound">
          <button class="btn dn-sound-button" type="button" aria-label="Sound and music" title="Sound and music" aria-expanded="false" aria-controls="${headingId}Sound"><span class="dn-sound-icon"></span></button>
          <div class="dn-sound-panel" id="${headingId}Sound"></div>
        </div>
      </div>
      <div class="dn-main">
        <div class="dn-journey">
          <div class="dn-scene" role="img" aria-label="Your ship at the Tower, distance 0 ${DISTANCE_UNIT}"></div>
          <div class="dn-place"><p class="dn-place-over"></p><p class="dn-place-title"></p><p class="dn-place-line"></p></div>
          <div class="dn-meter"><p class="dn-meter-value"><span class="dn-meter-number"></span> <span class="dn-meter-unit">${DISTANCE_UNIT}</span></p><p class="dn-meter-units"></p></div>
          <span class="dn-gauge"><span class="dn-gauge-fill"></span>${gaugeTicksHtml()}<span class="dn-gauge-marker"></span></span>
          <div class="dn-toast" hidden></div>
          <button class="dn-skip" type="button" hidden>Skip to my results</button>
        </div>
        <div class="dn-side">
          <section class="dn-card panel" aria-labelledby="${headingId}">
            <div class="panel-body stack">
              <p class="dn-kind section-label"></p>
              <h2 class="dn-prompt" id="${headingId}"></h2>
              <figure class="dn-picture" hidden><img alt="Picture for this prompt"><figcaption class="muted"></figcaption></figure>
              <div class="dn-answer">
                <div class="dn-combo"></div>
                <div class="dn-feedback">
                  <p class="dn-badge" hidden><span class="dn-badge-icon" aria-hidden="true">${icons.x}</span><span>Doesn't fit</span></p>
                  <p class="dn-message" data-kind="info"></p>
                  <p class="dn-tries muted"></p>
                </div>
                <button class="btn btn-outline dn-pass" type="button" hidden>Skip this one</button>
              </div>
            </div>
          </section>
          <div class="dn-stage"></div>
          <ol class="dn-log" aria-label="Flight log">${flightLogHtml(slotCount)}</ol>
          <p class="dn-log-legend muted">Distances are in ${DISTANCE_UNIT}</p>
        </div>
      </div>
      <div class="visually-hidden dn-live" role="log" aria-live="polite"></div>
      <p class="visually-hidden dn-timer-status" role="status"></p>
    </div>`;
  hydrateIcons(element);

  const rootElement = element.querySelector(".dn");
  // With no limit there is no bar to run down.
  element.querySelector(".dn-track").hidden = !hasTimeLimit;
  const barElement = element.querySelector(".dn-bar");
  const countElement = element.querySelector(".dn-count");
  const timerElement = element.querySelector(".dn-timer");
  const secondsElement = element.querySelector(".dn-seconds");
  const fillElement = element.querySelector(".dn-fill");
  const distanceValueElement = element.querySelector(".dn-distance-value");
  const soundElement = element.querySelector(".dn-sound");
  const journeyElement = element.querySelector(".dn-journey");
  const skipElement = element.querySelector(".dn-skip");
  // The 3D view the loading screen or the last game left, or a new one. A new
  // one, or one that is still loading, goes on loading while the ship rests.
  const className = wantedClass();
  const sceneSlot = element.querySelector(".dn-scene");
  let ship = takeShip(className);
  const isShipFromHangar = ship !== null;
  if (isShipFromHangar) {
    sceneSlot.replaceWith(ship.element);
    ship.element.removeAttribute("aria-hidden");
    ship.element.setAttribute("role", "img");
  } else {
    ship = openShip(sceneSlot, { className, startDistance: shownDistance, isReduced: isMotionReduced() });
  }
  const sceneElement = ship.element;
  startWatching(ship.className);
  const placeElement = element.querySelector(".dn-place");
  const placeOverElement = element.querySelector(".dn-place-over");
  const placeTitleElement = element.querySelector(".dn-place-title");
  const placeLineElement = element.querySelector(".dn-place-line");
  const meterValueElement = element.querySelector(".dn-meter-number");
  const meterUnitsElement = element.querySelector(".dn-meter-units");
  const gaugeFillElement = element.querySelector(".dn-gauge-fill");
  const gaugeMarkerElement = element.querySelector(".dn-gauge-marker");
  const toastElement = element.querySelector(".dn-toast");
  const cardElement = element.querySelector(".dn-card");
  const kindElement = element.querySelector(".dn-kind");
  const promptElement = element.querySelector(".dn-prompt");
  const pictureElement = element.querySelector(".dn-picture");
  // Counts picture loads, so that a slow one for an earlier prompt never
  // hides the figure of a later one.
  let pictureLoadCount = 0;
  const comboElement = element.querySelector(".dn-combo");
  const badgeElement = element.querySelector(".dn-badge");
  const messageElement = element.querySelector(".dn-message");
  const triesElement = element.querySelector(".dn-tries");
  // Unlimited's Skip button. The Daily set has none: everyone gets the same
  // time for the same prompts.
  const passElement = element.querySelector(".dn-pass");
  passElement.hidden = Boolean(definition.daily);
  const stage = element.querySelector(".dn-stage");
  const liveElement = element.querySelector(".dn-live");
  const timerStatus = element.querySelector(".dn-timer-status");

  // "loading" (a prompt is on its way), "open", "locking" (a fitting answer
  // or the time-out, waiting for the reveal), "flying" (the flight and the
  // rest after it), "finale", "error" or "gone" (destroyed).
  let phase = "loading";
  // The prompt being played (0-based), and its view once it is known.
  let promptIndex = 0;
  let currentPrompt = null;
  // The ids that fit the open prompt (acceptsOf / the hand-out's accepts),
  // or null for the bonus prompt, which is judged at the lock.
  let currentAccepts = null;
  // The names already sent on the open prompt, and how many sends it had.
  let triedNames = new Set();
  let sendCount = 0;
  // A close guess Enter offered as "Did you mean ...?": { typed, name }.
  // The same Enter again sends it.
  let offeredGuess = null;
  // Why the open prompt is ending with nothing: "time", "tries" or "late".
  let currentEnding = null;
  // Which spoken warnings and ticks were given for the open prompt.
  let warningsGiven = new Set();
  let lastTickSecond = null;
  // The timers: the logic tick and the bar's animation frame.
  let tickTimer = null;
  let frameRequest = null;
  // A server-handed prompt's deadline on the session's clock (elapsed()
  // milliseconds), from the server's own count of the time left, or null
  // until the server has said.
  let serverDeadline = null;
  // Whether the open prompt's time ran out on the server's clock, so it is
  // being locked with no answer (see lockWithNothing).
  let isTimingOut = false;
  // Whether the log's last { next } may not have reached the server yet: a
  // hand-out request failed, or a reload carried on a run whose kept log
  // ends in { next } (see realignHandOut).
  let isHandOutUnsure = false;
  // The server's turn requests run one at a time, in order.
  let turnQueue = Promise.resolve();
  // Whether over() has been called.
  let isOverReported = false;
  // Timers that clear feedback (the still badge, the waiting note).
  let badgeTimer = null;
  let waitingTimer = null;
  // The meter's count-up animation frame.
  let meterFrame = null;
  // Code waiting for the tab to be visible again (see whenVisible).
  let visibilityWaiters = [];
  // Whether motion is reduced now (system setting or background "off").
  let isReduced = isMotionReduced();

  // ---- Sound (js/sound.js and destinillion-audio.js, off by default) ----

  const startSettings = getSettings();
  const player = createSoundPlayer({ baseUrl: SOUND_FOLDER, enabled: startSettings.game_sound === true, volume: startSettings.game_volume });
  // The music under the run and the hum of each flight.
  const journeyAudio = createJourneyAudio(startSettings);
  // Another game starts (this one's own start came before it was made): the
  // music makes way for it.
  document.addEventListener(GAME_START_EVENT, journeyAudio.makeWay);
  let isSoundUnlocked = false;
  // Loads the sounds inside a key press or tap, once sound is on, so the
  // browser lets them play (it needs a user gesture first).
  function unlockSound() {
    if (getSettings().game_sound !== true) {
      return;
    }
    // Every press asks again, in case the browser didn't let the music start.
    journeyAudio.unlock();
    if (isSoundUnlocked) {
      return;
    }
    isSoundUnlocked = true;
    player.preload();
    warmDestinillionAssets(layerFiles());
  }
  // Follows the sound switch here and in the settings window.
  function applySoundSettings(settings) {
    player.setEnabled(settings.game_sound === true);
    player.setVolume(settings.game_volume);
    journeyAudio.update(settings);
    if (settings.game_sound === true) {
      isSoundUnlocked = false;
      unlockSound();
    }
  }
  const soundToggle = createSoundToggle({ hasVolume: true });
  const musicToggle = createSoundToggle({ hasVolume: true, isMusic: true });
  soundElement.querySelector(".dn-sound-panel").append(soundToggle.element, musicToggle.element);

  // On a narrow screen both are folded into one round button, which shows
  // whether sound is on (css/play.css shows it only there).
  const soundButton = soundElement.querySelector(".dn-sound-button");
  const soundIcon = soundElement.querySelector(".dn-sound-icon");
  function showSoundIcon() {
    let name = "volumeOff";
    if (getSettings().game_sound === true) {
      name = "volume";
    }
    soundIcon.innerHTML = icons[name];
  }
  showSoundIcon();
  const stopFollowingSoundIcon = onSettingsChange(showSoundIcon);

  function openSoundPanel(isOpen) {
    soundElement.classList.toggle("is-open", isOpen);
    soundButton.setAttribute("aria-expanded", String(isOpen));
  }
  soundButton.addEventListener("click", () => {
    openSoundPanel(!soundElement.classList.contains("is-open"));
  });
  soundElement.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && soundElement.classList.contains("is-open")) {
      event.stopPropagation();
      openSoundPanel(false);
      soundButton.focus();
    }
  });
  // A press anywhere else closes it. The path is from when the press began: a
  // switch draws its icon anew.
  function closeSoundPanelOutside(event) {
    if (!event.composedPath().includes(soundElement)) {
      openSoundPanel(false);
    }
  }
  document.addEventListener("pointerdown", closeSoundPanelOutside, true);
  soundElement.addEventListener("focusout", (event) => {
    if (event.relatedTarget !== null && !soundElement.contains(event.relatedTarget)) {
      openSoundPanel(false);
    }
  });
  const stopFollowingSettings = onSettingsChange(applySoundSettings);
  // The Play or Continue press that opened this screen counts as the gesture.
  unlockSound();
  // Plays one of the recorded sounds (silent when sound is off).
  function playSound(name) {
    player.play(name);
  }

  // ---- Reduced motion, followed live ----

  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  // Re-reads the motion setting and tells the page and the scene.
  function onMotionChange() {
    isReduced = isMotionReduced();
    rootElement.classList.toggle("is-reduced", isReduced);
    if (scene !== null) {
      scene.setReducedMotion(isReduced);
    }
  }
  motionQuery.addEventListener("change", onMotionChange);
  const motionWatcher = new MutationObserver(onMotionChange);
  motionWatcher.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
  rootElement.classList.toggle("is-reduced", isReduced);

  // ---- The 3D journey (js/play/destinillion-journey.js) ----

  // The scene once it is up, else null (the overlays work without it).
  let scene = null;

  // Shows the quiet starfield while there is no 3D view (css/play.css).
  function onViewChange(isWebGl) {
    rootElement.classList.toggle("is-still-view", !isWebGl);
  }

  // The 3D view is there: at once when it was loaded before the game.
  function useScene(view) {
    scene = view;
    onViewChange(scene.isWebGl());
  }

  connectShip(ship, { onArrive: onStopPassed, onViewChange });
  if (isShipFromHangar) {
    wakeShip(ship, { distance: shownDistance, isReduced });
  }
  if (ship.view !== null) {
    useScene(ship.view);
  } else {
    ship.viewPromise.then((view) => {
      if (phase === "gone") {
        return;
      }
      if (view === null) {
        onViewChange(false);
        return;
      }
      // A flight that ran while the view was loading moved the ship on.
      view.jumpTo(shownDistance);
      useScene(view);
    });
  }
  prepareShip(ship, { isQuiet: true });

  // What still loads waits for a pause in the typing, so the letters never stick.
  comboElement.addEventListener("input", () => {
    if (scene !== null) {
      scene.noteTyping();
    }
  });
  // The scene follows its box's size (the layout changes with the width and
  // the phone keyboard).
  const sizeWatcher = new ResizeObserver(() => {
    // A short band (under 240 px) gets a smaller toast (css/play.css), so it
    // never covers the distance meter.
    rootElement.classList.toggle("is-short-journey", journeyElement.clientHeight > 0 && journeyElement.clientHeight < 240);
    if (scene !== null) {
      scene.resize();
    }
  });
  sizeWatcher.observe(journeyElement);

  // A stop or waypoint the ship passes in flight: the name card says so.
  function onStopPassed(stop) {
    if (phase !== "flying" || stop === null || stop === undefined) {
      return;
    }
    paintCard({ overline: "Now passing", title: stop.title, line: stop.line });
  }

  // ---- The phone keyboard ----

  const coarsePointer = window.matchMedia("(pointer: coarse)");
  // Phones (css/play.css): the toast sits over the name card there.
  const narrowQuery = window.matchMedia("(max-width: 640px)");
  // With the on-screen keyboard open on a phone, the journey shrinks to a
  // strip while a prompt is open, and the card to its input row in flight
  // (css/play.css .is-keyboard), so the box and the flight both stay seen.
  function onViewportResize() {
    let isKeyboard = false;
    if (window.visualViewport && coarsePointer.matches) {
      isKeyboard = window.visualViewport.height < 0.75 * window.innerHeight;
    }
    const wasKeyboard = rootElement.classList.contains("is-keyboard");
    rootElement.classList.toggle("is-keyboard", isKeyboard);
    if (isKeyboard && window.visualViewport) {
      rootElement.style.setProperty("--dn-visible-height", `${Math.round(window.visualViewport.height)}px`);
    }
    // The keyboard just opened over an open prompt: line the strip, the
    // prompt and the box up above it.
    if (isKeyboard && !wasKeyboard && phase === "open") {
      scrollRunIntoView();
    }
  }
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", onViewportResize);
  }

  // ---- Small screen helpers ----

  // Sets the phase, and what the box does with Enter in it.
  function setPhase(newPhase) {
    phase = newPhase;
    rootElement.setAttribute("data-phase", newPhase);
    combo.setBusy(newPhase !== "open");
    passElement.disabled = newPhase !== "open";
  }

  // Adds one message to the screen reader log (the last few are kept): one
  // combined message per event, so nothing cuts anything off.
  function announce(text) {
    if (!text) {
      return;
    }
    const line = document.createElement("p");
    line.textContent = text;
    liveElement.append(line);
    while (liveElement.children.length > LIVE_MESSAGE_LIMIT) {
      liveElement.firstElementChild.remove();
    }
  }

  // Shows a message under the box: kind "error" (a warning colour), "ok" or
  // "info". An empty text clears it.
  function showMessage(text, kind) {
    messageElement.textContent = text;
    let messageKind = "info";
    if (kind) {
      messageKind = kind;
    }
    messageElement.setAttribute("data-kind", messageKind);
  }

  // The "Tries left: 3" line, shown when 5 or fewer are left.
  function paintTries() {
    const triesLeft = MAX_SENDS - sendCount;
    if (phase === "open" && currentAccepts !== null && triesLeft <= 5 && triesLeft > 0) {
      let triesWord = "tries";
      if (triesLeft === 1) {
        triesWord = "try";
      }
      triesElement.textContent = `${triesLeft} ${triesWord} left`;
    } else {
      triesElement.textContent = "";
    }
  }

  // Shows the still "Doesn't fit" badge for a moment (reduced motion has no
  // shake; with motion it shows too, for anyone who missed the shake).
  function showBadge() {
    badgeElement.hidden = false;
    if (badgeTimer !== null) {
      clearTimeout(badgeTimer);
    }
    badgeTimer = setTimeout(() => {
      badgeTimer = null;
      badgeElement.hidden = true;
    }, BADGE_MILLISECONDS);
  }

  // The name card over the journey.
  function paintCard(card) {
    placeElement.classList.toggle("is-arrived", card.overline === "Arrived");
    placeOverElement.textContent = card.overline;
    placeTitleElement.textContent = card.title;
    placeLineElement.textContent = card.line;
  }

  // The meter, the gauge and the bar's distance, for a distance.
  function paintDistance(distance) {
    const roundedDistance = Math.round(distance);
    meterValueElement.textContent = formatNumber(roundedDistance);
    meterUnitsElement.textContent = astronomicalUnitsText(roundedDistance);
    distanceValueElement.textContent = formatNumber(roundedDistance);
    const fraction = Math.min(1, Math.max(0, roundedDistance / ROUTE_END));
    gaugeFillElement.style.transform = `scaleY(${fraction})`;
    gaugeMarkerElement.style.bottom = `${(fraction * 100).toFixed(2)}%`;
  }

  // Counts the meter up from one distance to another over a flight (at once
  // with reduced motion).
  function countMeter(fromDistance, toDistance, milliseconds) {
    if (meterFrame !== null) {
      cancelAnimationFrame(meterFrame);
      meterFrame = null;
    }
    if (isReduced || milliseconds <= 0) {
      paintDistance(toDistance);
      return;
    }
    const startTime = performance.now();
    // One frame of the count: eased like the scene's flight (flightEase).
    function step(now) {
      const progress = Math.min(1, (now - startTime) / milliseconds);
      const eased = flightEase(progress);
      paintDistance(fromDistance + (toDistance - fromDistance) * eased);
      if (progress < 1 && phase !== "gone") {
        meterFrame = requestAnimationFrame(step);
      } else {
        meterFrame = null;
        paintDistance(toDistance);
      }
    }
    meterFrame = requestAnimationFrame(step);
  }

  // Puts the overlays (card, meter, label) at the ship's distance.
  function paintJourney(distance) {
    paintCard(placeCard(distance));
    paintDistance(distance);
    sceneElement.setAttribute("aria-label", journeyLabel(distance));
  }

  // Shows the toast beside the ship (decoration: the same news goes to the
  // screen reader log). tierId picks its colour.
  function showToast(html, tierId) {
    toastElement.innerHTML = html;
    toastElement.setAttribute("data-tier", tierId);
    toastElement.hidden = false;
    toastElement.classList.remove("is-leaving");
  }

  // Fades the toast out.
  function hideToast() {
    toastElement.classList.add("is-leaving");
    setTimeout(() => {
      if (toastElement.classList.contains("is-leaving")) {
        toastElement.hidden = true;
        toastElement.classList.remove("is-leaving");
      }
    }, 220);
  }

  // The flight log slot of a prompt: its mark, distance and spoken text.
  function paintSlot(slotIndex, reveal) {
    const slot = element.querySelector(`.dn-slot[data-slot="${slotIndex}"]`);
    if (!slot) {
      return;
    }
    let promptName = `Prompt ${slotIndex + 1}`;
    if (slotIndex >= PROMPT_COUNT) {
      promptName = "Bonus boost";
    }
    const spoken = slot.querySelector(".dn-slot-text");
    const slotDistanceElement = slot.querySelector(".dn-slot-distance");
    if (reveal === null) {
      slot.setAttribute("data-state", "current");
      slot.setAttribute("aria-current", "step");
      spoken.textContent = `${promptName}: now`;
      return;
    }
    slot.removeAttribute("aria-current");
    const distance = revealDistance(reveal);
    if (reveal.isRight) {
      let tierId = reveal.tier;
      let label = reveal.tierLabel;
      if (reveal.isBonus) {
        tierId = "bonus";
        label = "right";
      }
      slot.setAttribute("data-state", "done");
      slot.setAttribute("data-tier", tierId);
      slotDistanceElement.textContent = `+${formatNumber(distance)}`;
      spoken.textContent = `${promptName}: ${label}, flew ${distanceText(distance)}`;
    } else {
      slot.setAttribute("data-state", "missed");
      slot.setAttribute("data-tier", "none");
      slotDistanceElement.textContent = "0";
      spoken.textContent = `${promptName}: missed`;
    }
  }

  // The "Prompt 3 of 7" line (or "Bonus boost, one try only").
  function paintCount() {
    let promptCount = totalPrompts;
    if (currentPrompt !== null && currentPrompt.total) {
      promptCount = currentPrompt.total;
    }
    if (currentPrompt !== null && currentPrompt.isBonus) {
      countElement.textContent = "Bonus boost, one try only";
    } else if (promptIndex >= PROMPT_COUNT) {
      countElement.textContent = "Bonus boost";
    } else {
      countElement.textContent = `Prompt ${promptIndex + 1} of ${Math.min(promptCount, PROMPT_COUNT)}`;
    }
  }

  // Scrolls an element into view below the sticky timer bar: its
  // scroll-margin-top is the bar's height plus the bar's own offset from the
  // top, so scrollIntoView never leaves its first line under the bar.
  function scrollBelowBar(target) {
    const barTop = parseFloat(getComputedStyle(barElement).top);
    let stickyOffset = 0;
    if (Number.isFinite(barTop)) {
      stickyOffset = barTop;
    }
    target.style.scrollMarginTop = `${Math.ceil(stickyOffset + barElement.offsetHeight + 8)}px`;
    target.scrollIntoView({ block: "nearest" });
  }

  // Lines the run up under the site's top edge for a new prompt: the bar at
  // its sticky place and the journey whole below it, then (a short screen,
  // or a phone keyboard) only as far as needed to show the name box.
  function scrollRunIntoView() {
    const barTop = parseFloat(getComputedStyle(barElement).top);
    let stickyOffset = 0;
    if (Number.isFinite(barTop)) {
      stickyOffset = barTop;
    }
    rootElement.style.scrollMarginTop = `${Math.ceil(stickyOffset)}px`;
    rootElement.scrollIntoView({ block: "start" });
    let visibleHeight = window.innerHeight;
    if (window.visualViewport) {
      visibleHeight = window.visualViewport.height;
    }
    // The visual viewport (above a phone keyboard) can be shorter than the
    // layout one that scrollIntoView aims at, so scroll by the difference.
    const formBox = combo.input.closest("form").getBoundingClientRect();
    if (formBox.bottom > visibleHeight - 8) {
      window.scrollBy(0, Math.ceil(formBox.bottom - (visibleHeight - 8)));
    }
  }

  // Puts the focus back in the name box when it has gone nowhere (the page
  // itself), so typing goes on through the whole run. A player who moved it
  // on purpose (to the sound switch, say) keeps it there.
  function keepFocusInBox() {
    const focused = document.activeElement;
    if (focused === null || focused === document.body || focused === combo.input || !document.contains(focused)) {
      combo.focus();
    }
  }

  // Resolves once the tab is visible (at once when it already is), so a
  // hidden tab never starts a prompt's clock nobody sees.
  function whenVisible() {
    if (!document.hidden) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      visibilityWaiters.push(resolve);
    });
  }

  // ---- The name box: mounted once for the whole run ----

  // The suggestion list of the open prompt's kind (none before a prompt).
  function entriesOfOpenPrompt() {
    if (currentPrompt === null) {
      return Promise.resolve([]);
    }
    return loadKindEntries(currentPrompt.kind);
  }

  // No suggestions (the run is over).
  function noEntries() {
    return Promise.resolve([]);
  }

  const combo = mountNameCombo(comboElement, {
    loadEntries: entriesOfOpenPrompt,
    suggest: (entries, typed) => {
      return suggest(entries, typed);
    },
    resolve: (entries, typed) => {
      return resolve(entries, typed);
    },
    onSend,
    onBusy,
    labelledBy: headingId,
    placeholder: "Type a name",
    sendLabel: "Send",
    // The suggestions never cover the timer, and cover the prompt only
    // when there is no other room.
    keepClear: () => {
      return [barElement, promptElement];
    },
  });

  // Enter or Send while no prompt is open: nothing is sent, and the player
  // is told why (no sound).
  function onBusy() {
    let text = "";
    if (phase === "loading") {
      text = "The next prompt is on its way.";
    } else if (phase === "locking" || phase === "flying") {
      text = "Hold on, you're still flying.";
    } else if (phase === "finale") {
      text = "That's the journey done. Your results are on their way.";
    }
    if (text !== "") {
      showMessage(text, "info");
      announce(text);
    }
  }

  // ---- The run's moves and the server ----

  // Tells host.js the run is over, once.
  function reportOver() {
    if (isOverReported) {
      return;
    }
    isOverReported = true;
    callbacks.over();
  }

  // The point in the log where the open (or just locked) prompt began: just
  // after the last { next }, or 0 for the first prompt. The server's
  // checkpoint ends there until the prompt is locked.
  function promptStartLength() {
    for (let entryIndex = session.log.length - 1; entryIndex >= 0; entryIndex -= 1) {
      const action = session.log[entryIndex][2];
      if (action !== null && typeof action === "object" && action.next === true) {
        return entryIndex + 1;
      }
    }
    return 0;
  }

  // Keeps a ranked Daily run in the browser (engine/client.js
  // saveUnfinishedRun) with what was shown so far, so a reload can carry it
  // on: until the day's reset or the ticket's 6 hours, whichever is first.
  function keepRun() {
    if (!isKept || phase === "gone") {
      return;
    }
    let until = Date.parse(run.ticket.started_at) + TICKET_MILLISECONDS;
    const runDay = runDayOf(run);
    if (runDay !== null) {
      try {
        until = Math.min(until, dayWindow(runDay).end);
      } catch {
        // A day that is not a date: the ticket's time stands.
      }
    }
    if (!Number.isFinite(until)) {
      return;
    }
    saveUnfinishedRun(run, { until, extra: { prompts: run.destinillion.prompts, reveals: run.destinillion.reveals } });
  }

  // Takes a move and keeps the run (see keepRun). Returns whether it was taken.
  function act(action) {
    const isTaken = session.act(action);
    if (isTaken) {
      keepRun();
    }
    return isTaken;
  }

  // Asks the server for the next step of a run whose prompts it hands out
  // (Daily, online Unlimited): sends the log so far and gets back either an
  // open prompt or a reveal. Requests run in order.
  // Resolves to { reply, sentElapsed }: the server's reply and the session's
  // elapsed() when the request was sent. entryCount, if given, sends only the
  // log's first entryCount entries (see realignHandOut).
  function requestTurn(entryCount) {
    const request = turnQueue.then(async () => {
      if (!run.ticket) {
        let offlineText = "You need to be online for this set.";
        if (definition.daily) {
          offlineText = "You need to be online for the Daily set. Unlimited works offline.";
        }
        const offlineError = new Error(offlineText);
        offlineError.code = "offline";
        throw offlineError;
      }
      let sentLog = session.log;
      if (Number.isInteger(entryCount)) {
        sentLog = session.log.slice(0, entryCount);
      }
      const packed = await packLog(sentLog);
      const sentElapsed = session.elapsed();
      const reply = await call("POST", "/api/destinillion/turn", { game_id: run.ticket.game_id, client_key: clientKey(), log: packed }, { timeout: 12000 });
      return { reply, sentElapsed };
    });
    turnQueue = request.catch(() => {
      return null;
    });
    return request;
  }

  // ---- The timer ----

  // Stops the timer's tick and animation.
  function stopTimer() {
    if (tickTimer !== null) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
    if (frameRequest !== null) {
      cancelAnimationFrame(frameRequest);
      frameRequest = null;
    }
  }

  // Milliseconds left on the open prompt: the sooner of the prompt's own
  // clock in the log (the server holds the log to it) and the server's count
  // of the time left, if it gave one. Infinity for a run with no limit.
  function millisecondsLeft() {
    if (!hasTimeLimit) {
      return Infinity;
    }
    let left = timeLimit - session.turnElapsed();
    if (serverDeadline !== null) {
      left = Math.min(left, serverDeadline - session.elapsed());
    }
    return left;
  }

  // Takes the server's count of the time left from an "open" reply (see
  // requestTurn): the deadline is counted from when the request was sent, so
  // the round trip never adds time.
  function takeServerTime(turnReply) {
    const milliseconds = turnReply.reply.milliseconds;
    if (typeof milliseconds === "number" && Number.isFinite(milliseconds)) {
      serverDeadline = turnReply.sentElapsed + Math.max(0, milliseconds);
    }
  }

  // Moves the bar every frame (once a second with reduced motion).
  function paintBar() {
    frameRequest = null;
    if (phase !== "open" && phase !== "loading") {
      return;
    }
    if (!isReduced) {
      const left = Math.max(0, millisecondsLeft());
      fillElement.style.transform = `scaleX(${left / timeLimit})`;
    }
    frameRequest = requestAnimationFrame(paintBar);
  }

  // The timer's logic: the seconds shown, the spoken warnings, the last
  // seconds' ticks, and the time-out.
  function tick() {
    if (!hasTimeLimit || (phase !== "open" && phase !== "loading")) {
      return;
    }
    const left = millisecondsLeft();
    const wholeSeconds = Math.max(0, Math.ceil(left / 1000));
    secondsElement.textContent = `${wholeSeconds} s`;
    timerElement.classList.toggle("is-low", left <= 5000);
    if (isReduced) {
      fillElement.style.transform = `scaleX(${wholeSeconds / seconds})`;
    }
    for (const warning of TIME_WARNINGS) {
      if (left <= warning.milliseconds && left > 0 && !warningsGiven.has(warning.milliseconds) && timeLimit > warning.milliseconds) {
        warningsGiven.add(warning.milliseconds);
        timerStatus.textContent = warning.text;
      }
    }
    if (phase === "open" && left > 0 && wholeSeconds <= TICKING_SECONDS && wholeSeconds !== lastTickSecond) {
      lastTickSecond = wholeSeconds;
      playSound("tick");
    }
    if (left <= 0) {
      timeUp();
    }
  }

  // Starts the timer for the prompt that is opening, from the full time.
  function startTimer() {
    stopTimer();
    warningsGiven = new Set();
    lastTickSecond = null;
    // Each prompt's warnings must be new text, or a screen reader that skips
    // an unchanged live region would stay silent ("10 seconds left" again).
    timerStatus.textContent = "";
    timerElement.classList.remove("is-low", "is-stopped");
    fillElement.style.transform = "scaleX(1)";
    if (!hasTimeLimit) {
      secondsElement.textContent = "No limit";
      return;
    }
    secondsElement.textContent = `${seconds} s`;
    tick();
    tickTimer = setInterval(tick, TICK_MILLISECONDS);
    frameRequest = requestAnimationFrame(paintBar);
  }

  // Shows the clock as stopped between prompts, with a word for why
  // ("Locked", "Time's up"), so a frozen count is not mistaken for time
  // running.
  function showClockStopped(word) {
    secondsElement.textContent = word;
    timerElement.classList.remove("is-low");
    timerElement.classList.add("is-stopped");
    fillElement.style.transform = "scaleX(0)";
  }

  // ---- Prompts ----

  // Shows the card while the next prompt is on its way.
  function showLoading() {
    setPhase("loading");
    currentPrompt = null;
    currentAccepts = null;
    paintCount();
    kindElement.textContent = "";
    promptElement.textContent = "Plotting the next course…";
    pictureElement.hidden = true;
    stage.innerHTML = "";
    showMessage("");
    paintTries();
  }

  // Before asking again for a prompt whose hand-out may not have reached the
  // server (isHandOutUnsure). The prompt's clock, in the log and on the
  // server, must start when the server hands it out, not when { next } was
  // first appended: a prompt handed out late would otherwise open with its
  // time gone, and the server would refuse its answers. So the log up to the
  // last lock is sent first. A server that has not handed the prompt out
  // answers with that lock's reveal again (nothing is stored); then { next }
  // is taken back and appended afresh, now. A server that has (it holds the
  // longer log) refuses the shorter one, and the log stays as it is: the
  // prompt's time has been running on both clocks since then. When the
  // request fails, the log stays as it is and the check is made next time.
  async function realignHandOut() {
    const nextLength = promptStartLength();
    if (nextLength === 0 || nextLength !== session.log.length) {
      isHandOutUnsure = false;
      return;
    }
    let isHandedOut = true;
    try {
      const probe = await requestTurn(nextLength - 1);
      if (probe.reply && probe.reply.phase === "reveal") {
        isHandedOut = false;
      }
    } catch (error) {
      // A refusal (4xx) means the server holds a longer log: handed out.
      // No answer at all says nothing: ask again next time.
      if (!(error && error.status >= 400 && error.status < 500 && error.status !== 429)) {
        return;
      }
    }
    isHandOutUnsure = false;
    if (isHandedOut || phase === "gone") {
      return;
    }
    rewindSession(session, nextLength - 1);
    act({ next: true });
  }

  // Opens prompt promptIndex: from the server for a server-timed run, from
  // the context otherwise. Whatever was typed meanwhile is cleared.
  async function openPrompt() {
    showLoading();
    combo.clear();
    triedNames = new Set();
    sendCount = 0;
    offeredGuess = null;
    currentEnding = null;
    serverDeadline = null;
    isTimingOut = false;
    paintSlot(promptIndex, null);
    if (isServerTurns && isHandOutUnsure) {
      await realignHandOut();
      if (phase !== "loading") {
        return;
      }
    }
    startTimer();
    if (!isServerTurns) {
      showPrompt(promptView(context, promptIndex), acceptsOf(context, promptIndex));
      return;
    }
    keepRun();
    try {
      const turnReply = await requestTurn();
      if (phase === "gone") {
        return;
      }
      const reply = turnReply.reply;
      if (reply && reply.phase === "open" && reply.prompt) {
        if (phase === "loading") {
          takeServerTime(turnReply);
          // The time ran out while the page was closed or asleep: the
          // prompt is shown again and locked with no answer at once.
          isTimingOut = reply.isLate === true;
          showPrompt(reply.prompt, reply.accepts);
          if (isTimingOut) {
            currentEnding = "late";
            lockWithNothing();
          }
        }
      } else if (reply && reply.phase === "reveal" && reply.reveal) {
        // The server already has this turn locked (a reload resumed it):
        // the prompt's words as they were shown (kept with the run), then
        // its reveal and flight.
        stopTimer();
        let lockedView = null;
        if (shownPrompts[promptIndex]) {
          lockedView = shownPrompts[promptIndex];
        }
        showLockedPrompt(lockedView);
        showClockStopped("Locked in");
        afterReveal(reply.reveal, Boolean(reply.isOver), reply.isLate === true);
      } else {
        isHandOutUnsure = true;
        showError("That prompt didn't load. Give it another go.", openPrompt);
      }
    } catch (error) {
      if (phase === "gone") {
        return;
      }
      isHandOutUnsure = true;
      showError(errorText(error, "Couldn't load the prompt. Check your connection and try again."), openPrompt, error);
    }
  }

  // Shows a prompt and opens the name box for it (the same box, with the
  // prompt kind's word list). acceptsList: the ids that fit, or null/absent
  // for the bonus prompt.
  function showPrompt(view, acceptsList) {
    if (phase === "gone") {
      return;
    }
    currentPrompt = view;
    currentAccepts = null;
    if (Array.isArray(acceptsList) && !view.isBonus) {
      currentAccepts = acceptsList;
    }
    run.destinillion.prompts[promptIndex] = view;
    keepRun();
    setPhase("open");
    // A prompt carried on after a reload keeps what was already sent.
    const openState = session.state;
    let resumedName = null;
    if (openState.open && Number.isInteger(openState.sends)) {
      sendCount = openState.sends;
    }
    if (openState.open && typeof openState.pending === "string" && openState.pending !== "") {
      resumedName = openState.pending;
      triedNames.add(resumedName);
    }
    paintCount();
    const kind = view.kind;
    kindElement.textContent = kindLabel(kind);
    promptElement.textContent = view.text;
    const pictureImage = pictureElement.querySelector("img");
    if (view.imageQuestionId) {
      // The picture is fetched by the question's id (with the player's
      // sign-in when they have one) and shown from a blob: address. If it
      // cannot be shown the figure goes away, because the prompt still
      // reads fine without it. A later prompt's picture is not hidden by an
      // earlier one finishing late.
      pictureLoadCount = pictureLoadCount + 1;
      const thisPictureLoad = pictureLoadCount;
      loadBlobImage(pictureImage, { questionId: view.imageQuestionId }).then((isShown) => {
        if (!isShown && thisPictureLoad === pictureLoadCount) {
          pictureElement.hidden = true;
        }
      });
      let creditText = "";
      if (view.imageCredit) {
        creditText = `Picture: ${view.imageCredit}`;
      }
      pictureElement.querySelector("figcaption").textContent = creditText;
      pictureElement.hidden = false;
    } else {
      pictureLoadCount = pictureLoadCount + 1;
      releasePictures(pictureElement);
      pictureImage.removeAttribute("src");
      pictureElement.hidden = true;
    }
    combo.setSource({ loadEntries: entriesOfOpenPrompt, placeholder: placeholderFor(kind) });
    showMessage("");
    paintTries();
    let opening = `Prompt ${promptIndex + 1} of ${Math.min(totalPrompts, PROMPT_COUNT)}: ${view.text}`;
    if (view.isBonus) {
      opening = `Bonus boost, one try: ${view.text}`;
    }
    // A full stop after the prompt's words, so the time is not heard as
    // part of them; the time is what is left (less after a reload).
    if (!/[.?!:]$/.test(opening.trim())) {
      opening = `${opening.trim()}.`;
    }
    if (hasTimeLimit) {
      const secondsLeft = Math.max(0, Math.ceil(millisecondsLeft() / 1000));
      let secondsWord = "seconds";
      if (secondsLeft === 1) {
        secondsWord = "second";
      }
      opening = `${opening} ${secondsLeft} ${secondsWord}.`;
    }
    announce(opening);
    scrollRunIntoView();
    keepFocusInBox();
    tick();
    // A reload after a fitting send: it is locked now.
    if (resumedName !== null && currentAccepts !== null && currentAccepts.includes(answerId(resumedName))) {
      startLock(resumedName);
      return;
    }
    // A reload after the bonus's one try: it is locked now.
    if (resumedName !== null && view.isBonus) {
      startLock(null);
      return;
    }
    if (sendCount >= MAX_SENDS) {
      outOfTries();
    }
  }

  // Shows a prompt that is already locked (a run carried on after a reload,
  // waiting for its reveal): its words.
  function showLockedPrompt(view) {
    currentPrompt = view;
    paintCount();
    if (view !== null) {
      kindElement.textContent = kindLabel(view.kind);
      promptElement.textContent = view.text;
    } else {
      kindElement.textContent = "";
      promptElement.textContent = "Checking your answer.";
    }
    pictureElement.hidden = true;
    stage.innerHTML = "";
  }

  // ---- Enter ----

  // Takes a name from the box (Enter, Send, or a tap on a suggestion). Every
  // check is local, so a wrong name is told at once, with no network call:
  //   nothing typed, a close guess ("Did you mean ...?", no try used), no
  //   name matching, a name already tried (no try used); then the send: the
  //   bonus's one try, a name that fits (the answer: lock and fly) or one
  //   that does not (shake, buzz, empty box, try again).
  function onSend(name, typed, details) {
    if (phase !== "open") {
      onBusy();
      return;
    }
    if (millisecondsLeft() <= 0) {
      timeUp();
      return;
    }
    let isStrong = false;
    let isHighlighted = false;
    if (details) {
      isStrong = details.isStrong === true;
      isHighlighted = details.isHighlighted === true;
    }
    const typedText = typed.trim();
    if (!name) {
      offeredGuess = null;
      if (typedText) {
        const text = `Couldn't find "${typedText}".`;
        showMessage(`${text} Check the spelling or pick a suggestion.`, "error");
        announce(text);
        combo.shake("unknown");
        combo.selectAll();
        playSound("tap");
        if (isReduced) {
          showBadge();
        }
      } else {
        showMessage("Type a name first.", "info");
        announce("Type a name first.");
      }
      return;
    }
    if (!isStrong && !isHighlighted) {
      const isConfirmed = offeredGuess !== null && offeredGuess.typed === typed && offeredGuess.name === name;
      if (!isConfirmed) {
        offeredGuess = { typed, name };
        combo.highlight(name);
        const text = `Did you mean ${name}? Press Enter to send it.`;
        showMessage(text, "info");
        announce(text);
        return;
      }
    }
    offeredGuess = null;
    if (triedNames.has(name)) {
      const text = `You've already tried ${name}.`;
      showMessage(text, "error");
      announce(text);
      combo.selectAll();
      playSound("tap");
      return;
    }
    if (sendCount >= MAX_SENDS) {
      outOfTries();
      return;
    }
    if (currentPrompt !== null && currentPrompt.isBonus) {
      sendBonus(name);
      return;
    }
    if (!act({ a: name })) {
      showMessage("That didn't go through. Try again.", "error");
      return;
    }
    sendCount = sendCount + 1;
    triedNames.add(name);
    // A prompt with no list of fitting ids (an older server) takes its first
    // name as the answer, as the bonus does.
    if (currentAccepts === null || currentAccepts.includes(answerId(name))) {
      startLock(name);
      return;
    }
    wrongName(name);
  }

  // A known name that does not fit: shake, buzz, the box empties and keeps
  // the focus, and the player tries again at once.
  function wrongName(name) {
    combo.clear();
    combo.shake("wrong");
    playSound("wrong");
    showBadge();
    wobbleShip();
    const left = Math.max(0, Math.ceil(millisecondsLeft() / 1000));
    showMessage(`${name} doesn't fit. Try another.`, "error");
    paintTries();
    let secondWord = "seconds";
    if (left === 1) {
      secondWord = "second";
    }
    announce(`${name} doesn't fit. Try another. ${left} ${secondWord} left.`);
    if (sendCount >= MAX_SENDS) {
      outOfTries();
    }
  }

  // The ship wobbles for a name that does not fit (the scene keeps still
  // with reduced motion).
  function wobbleShip() {
    if (scene !== null) {
      scene.showWrong();
    }
  }

  // Every try on this prompt is used: it ends with nothing (no button: the
  // ship stalls and the run goes on).
  function outOfTries() {
    if (phase !== "open") {
      return;
    }
    currentEnding = "tries";
    const text = `You've used all ${MAX_SENDS} tries on this prompt.`;
    showMessage(text, "error");
    lockWithNothing();
  }

  // The Skip button (Unlimited only): the prompt ends with nothing, and the
  // next one opens after a moment.
  function skipPrompt() {
    if (phase !== "open") {
      return;
    }
    if (millisecondsLeft() <= 0) {
      timeUp();
      return;
    }
    currentEnding = "skip";
    combo.clear();
    combo.focus();
    showMessage("", "info");
    playSound("tap");
    lockWithNothing();
  }

  // The bonus prompt's one try: sent, then locked at once; the reveal says
  // whether it was right.
  function sendBonus(name) {
    if (!act({ a: name })) {
      showMessage("That didn't go through. Try again.", "error");
      return;
    }
    sendCount = sendCount + 1;
    triedNames.add(name);
    startLock(null);
  }

  // ---- Locking ----

  // A fitting answer (fittingName), or the bonus's one try (null): the
  // engines light while the prompt is locked and its reveal fetched.
  function startLock(fittingName) {
    setPhase("locking");
    stopTimer();
    showClockStopped("Locked in");
    combo.clear();
    triesElement.textContent = "";
    if (fittingName !== null) {
      combo.flashFit();
      playSound("correct");
      showMessage(`${fittingName} fits!`, "ok");
    } else {
      showMessage("Got it. Let's see…", "info");
    }
    if (scene !== null) {
      scene.ignite();
    }
    lockWhenAllowed();
  }

  // Locks the open prompt once it is LOCK_AFTER_MILLISECONDS old (never
  // sooner than the rules allow), then gets its reveal.
  async function lockWhenAllowed() {
    const waitMilliseconds = LOCK_AFTER_MILLISECONDS - session.turnElapsed();
    if (waitMilliseconds > 0) {
      await wait(waitMilliseconds);
    }
    if (phase !== "locking") {
      return;
    }
    if (!act({ lock: true })) {
      showError("We couldn't finish that prompt.", null);
      return;
    }
    if (!isServerTurns) {
      afterReveal(revealView(context, session.state, promptIndex), session.over, false);
      return;
    }
    await fetchReveal();
  }

  // Whether the open prompt may be locked now: once it is open, or while it
  // is loading when the prompt comes from the context. A prompt the server
  // hands out is never locked before it arrives: the lock would reach the
  // server ahead of the prompt's own hand-out, and the prompt's words would
  // never be shown; the server's reply says itself when the time ran out
  // meanwhile (isLate, see openPrompt).
  function canLockNow() {
    if (phase === "open") {
      return true;
    }
    if (phase === "loading" && !isServerTurns) {
      return true;
    }
    return false;
  }

  // The time is up: the prompt locks with whatever was last sent (which
  // never fits, or it would be locked already), so it flies nothing. Text
  // still in the box is not sent.
  function timeUp() {
    if (!canLockNow()) {
      return;
    }
    if (currentEnding === null) {
      currentEnding = "time";
    }
    // The stall message in the log says the time ran out, so the timer's
    // status region is cleared rather than saying it a second time.
    timerStatus.textContent = "";
    lockWithNothing();
  }

  // Daily: takes back whatever was sent for the open prompt (it never
  // reached the server in time), so the prompt is locked with no answer and
  // scores 0. The server's checkpoint ends where the prompt began, and the
  // log carries on from there.
  function dropAnswers() {
    rewindSession(session, promptStartLength());
    sendCount = 0;
  }

  // Locks the open prompt with nothing that fits (time out, tries used up,
  // skipped, or the time ran out while the page was away) and gets its
  // reveal. A prompt skipped at once waits until the rules allow the lock.
  async function lockWithNothing() {
    if (!canLockNow()) {
      return;
    }
    stopTimer();
    let clockWord = "Time's up";
    if (currentEnding === "skip") {
      clockWord = "Skipped";
    }
    showClockStopped(clockWord);
    setPhase("locking");
    triesElement.textContent = "";
    if (isTimingOut) {
      dropAnswers();
    }
    const waitMilliseconds = LOCK_AFTER_MILLISECONDS - session.turnElapsed();
    if (currentEnding === "skip" && waitMilliseconds > 0) {
      await wait(waitMilliseconds);
      if (phase !== "locking") {
        return;
      }
    }
    if (!act({ lock: true })) {
      showError("We couldn't finish that prompt.", null);
      return;
    }
    if (!isServerTurns) {
      afterReveal(revealView(context, session.state, promptIndex), session.over, false);
      return;
    }
    await fetchReveal();
  }

  // Asks the server for the reveal of the prompt just locked. After a few
  // seconds the card says it is waiting. When the server says the answer
  // came after the prompt's time ran out (409 too_slow), the prompt is
  // locked again with no answer: it scores 0 and the run goes on.
  async function fetchReveal() {
    setPhase("locking");
    if (waitingTimer !== null) {
      clearTimeout(waitingTimer);
    }
    waitingTimer = setTimeout(() => {
      waitingTimer = null;
      if (phase === "locking") {
        showMessage("Hang on, still checking…", "info");
      }
    }, SERVER_WAIT_MILLISECONDS);
    try {
      const turnReply = await requestTurn();
      if (phase === "gone") {
        return;
      }
      const reply = turnReply.reply;
      if (reply && reply.phase === "reveal" && reply.reveal) {
        afterReveal(reply.reveal, Boolean(reply.isOver), reply.isLate === true);
      } else {
        showError("We couldn't check your answer. Give it another go.", fetchReveal);
      }
    } catch (error) {
      if (phase === "gone") {
        return;
      }
      if (error && error.code === "too_slow" && !isTimingOut) {
        relockTimedOut();
        return;
      }
      showError(errorText(error, "Couldn't check your answer. Make sure you're online and try again."), fetchReveal, error);
    }
  }

  // The lock just sent came too late on the server's clock: takes the lock
  // and the answer back, locks again with no answer, and asks for the reveal.
  function relockTimedOut() {
    isTimingOut = true;
    currentEnding = "late";
    dropAnswers();
    // stallFor says the time ran out; this region stays quiet (see timeUp).
    timerStatus.textContent = "";
    if (!act({ lock: true })) {
      showError("We couldn't finish that prompt.", null);
      return;
    }
    fetchReveal();
  }

  // ---- After the reveal: fly (or stall), then the next prompt by itself ----

  // Takes a reveal: records it, flies the ship by its distance (or stalls),
  // and then opens the next prompt (after the last, the finale and the
  // score page). isLast: the run is over; isLate: the server took the lock
  // after the prompt's time ran out (it scores 0, "Time ran out").
  async function afterReveal(serverReveal, isLast, isLate) {
    if (phase === "gone") {
      return;
    }
    if (waitingTimer !== null) {
      clearTimeout(waitingTimer);
      waitingTimer = null;
    }
    let reveal = serverReveal;
    if (isLate) {
      reveal = { ...serverReveal, isTimedOut: true };
      currentEnding = "late";
    }
    if (currentPrompt === null && shownPrompts[promptIndex]) {
      currentPrompt = shownPrompts[promptIndex];
    }
    run.destinillion.reveals[promptIndex] = reveal;
    if (currentEnding !== null && !reveal.isRight) {
      run.destinillion.endings[promptIndex] = currentEnding;
    }
    keepRun();
    setPhase("flying");
    showMessage("");
    paintSlot(promptIndex, reveal);
    if (isLast) {
      // The score is sent now, while the last flight and the finale play.
      reportOver();
    }
    if (revealDistance(reveal) > 0) {
      await flyFor(reveal);
    } else {
      await stallFor(reveal);
    }
    if (phase === "gone") {
      return;
    }
    if (isLast) {
      await finale();
      return;
    }
    await whenVisible();
    if (phase !== "flying") {
      return;
    }
    nextPrompt();
  }

  // What the toast and the screen reader say about how rare a right answer
  // was: "About 1 in 48 players", "About 1 in 48 players at our best guess",
  // "Nobody had said this one before", plus ", but it's early days" when few
  // played.
  function shareWords(reveal) {
    if (reveal.isFirstEver) {
      return "Nobody had said this one before";
    }
    let words = oneInText(reveal.shareBasisPoints);
    if (isGuessed(reveal)) {
      words = `${words} at our best guess`;
    }
    if (reveal.isEarly) {
      words = `${words}, but it's early days`;
    }
    return words;
  }

  // A right answer (or the bonus): the toast, the sounds, the flight, the
  // card on arrival, and a short rest.
  async function flyFor(reveal) {
    const fromDistance = totalDistance;
    const gained = revealDistance(reveal);
    const toDistance = fromDistance + gained;
    totalDistance = toDistance;
    let tierName = reveal.tier;
    let tierLabel = reveal.tierLabel;
    if (reveal.isBonus) {
      tierName = "bonus";
      tierLabel = "Bonus boost";
    }
    if (!Object.hasOwn(FLIGHT_MILLISECONDS, tierName)) {
      tierName = "common";
    }
    const passedStops = stopsBetween(fromDistance, toDistance);
    let answerName = "";
    if (reveal.answer) {
      answerName = reveal.answer;
    }
    let shareHtml = "";
    let spokenShare = "";
    if (reveal.isBonus) {
      shareHtml = `<p class="dn-toast-share">Right answer</p>`;
    } else {
      spokenShare = shareWords(reveal);
      shareHtml = `<p class="dn-toast-share">${escapeHtml(spokenShare)}</p>`;
    }
    showToast(`<p class="dn-toast-head">${tierChipHtml(tierName, tierLabel)}<strong class="dn-toast-gain">+${escapeHtml(distanceText(gained))}</strong></p><p class="dn-toast-name">${escapeHtml(answerName)}</p>${shareHtml}`, tierName);
    // A ship that rested at a stop leaves it now ("Leaving Mars"); the card
    // names each stop the flight passes (onStopPassed), then where it rests.
    if (isAtStop(fromDistance)) {
      const leftStop = STOPS[stopIndexForDistance(fromDistance)];
      paintCard({ overline: "Leaving", title: leftStop.title, line: leftStop.line });
    }
    // One message for the whole event.
    let spoken = `${tierLabel}. ${answerName}, ${spokenShare.toLowerCase()}.`;
    if (reveal.isBonus) {
      spoken = `You got the bonus: ${answerName}.`;
      playSound("correct");
    }
    spoken = `${spoken} You flew ${distanceText(gained)}. That's ${distanceText(toDistance)} in total. ${passedSentence(toDistance, passedStops)}`;
    announce(spoken.trim());
    // The ship's hum lasts as long as the flight.
    journeyAudio.startFlight();
    let duration = FLIGHT_MILLISECONDS[tierName];
    if (isReduced) {
      duration = CUT_MILLISECONDS;
    }
    shownDistance = toDistance;
    countMeter(fromDistance, toDistance, duration);
    if (scene !== null) {
      await settleWithin(scene.flyTo(toDistance, tierName), duration + 2500, null);
    } else {
      await wait(duration);
    }
    journeyAudio.endFlight();
    if (phase === "gone") {
      return;
    }
    // On a phone the toast takes the name card's place while it shows: it
    // goes as the ship lands, so the card ("Arrived Io") shows for the rest.
    if (narrowQuery.matches) {
      hideToast();
    }
    paintJourney(toDistance);
    if (passedStops.length > 0) {
      playSound("arrive");
    }
    let hold = CRUISE_HOLD_MILLISECONDS;
    if (passedStops.length > 0 && isReduced) {
      hold = REDUCED_ARRIVE_HOLD_MILLISECONDS;
    } else if (passedStops.length > 0) {
      hold = ARRIVE_HOLD_MILLISECONDS;
    } else if (isReduced) {
      hold = REDUCED_CRUISE_HOLD_MILLISECONDS;
    }
    await wait(hold);
    hideToast();
  }

  // Nothing fitted (time out, tries used up, or a wrong bonus try): the ship
  // stalls, with the reason in a toast, then a short rest. A skipped prompt
  // goes straight to the rest.
  async function stallFor(reveal) {
    if (currentEnding === "skip") {
      await restAfterSkip(reveal);
      return;
    }
    let headline = "Time ran out";
    let spoken = "Time ran out. The ship stalls.";
    if (reveal.isBonus) {
      let rightAnswer = "";
      if (reveal.rightAnswer) {
        rightAnswer = reveal.rightAnswer;
      }
      headline = `The answer was ${rightAnswer}`;
      spoken = `Not this time. The answer was ${rightAnswer}. No boost.`;
      if (!reveal.answer) {
        headline = `Time ran out. It was ${rightAnswer}`;
        spoken = `Time ran out. The answer was ${rightAnswer}. No boost.`;
      }
      if (reveal.answer) {
        combo.shake("wrong");
        playSound("wrong");
        showBadge();
      }
    } else if (currentEnding === "tries") {
      headline = "Out of tries";
      spoken = `You've used all ${MAX_SENDS} tries. The ship stalls.`;
    } else if (currentEnding === "late") {
      headline = "Time ran out while you were away";
      spoken = "Time ran out on this prompt while you were away. The ship stalls.";
    }
    showToast(`<p class="dn-toast-head">${tierChipHtml("none", "Stalled")}<strong class="dn-toast-gain">+0</strong></p><p class="dn-toast-name">${escapeHtml(headline)}</p>`, "none");
    announce(spoken);
    playSound("timeout");
    if (scene !== null) {
      await settleWithin(scene.showStall(), STALL_MILLISECONDS + 1500, null);
    } else {
      await wait(STALL_MILLISECONDS);
    }
    if (phase === "gone") {
      return;
    }
    let hold = STALL_HOLD_MILLISECONDS;
    if (isReduced) {
      hold = REDUCED_STALL_HOLD_MILLISECONDS;
    }
    await wait(hold);
    hideToast();
  }

  // Says a prompt was skipped (and what a bonus prompt's answer was), and
  // gives the player a moment to read it.
  async function restAfterSkip(reveal) {
    let headline = "On to the next one";
    let hold = SKIP_HOLD_MILLISECONDS;
    if (reveal.isBonus) {
      headline = "No boost this time";
      if (reveal.rightAnswer) {
        headline = `It was ${reveal.rightAnswer}`;
      }
      hold = SKIP_BONUS_HOLD_MILLISECONDS;
    }
    showToast(`<p class="dn-toast-head">${tierChipHtml("none", "Skipped")}<strong class="dn-toast-gain">+0</strong></p><p class="dn-toast-name">${escapeHtml(headline)}</p>`, "none");
    announce(`Skipped. ${headline}.`);
    await wait(hold);
    if (phase === "gone") {
      return;
    }
    hideToast();
  }

  // Opens the next prompt: { next } is appended now (after the flight, with
  // the tab visible), so the next prompt's clock starts only now.
  function nextPrompt() {
    if (!act({ next: true })) {
      showError("We couldn't open the next prompt.", null);
      return;
    }
    promptIndex = promptIndex + 1;
    openPrompt();
  }

  // Whether the player skipped the finish shot (the button, a tap on the
  // scene, or Enter, Space or Escape).
  let isFinaleSkipped = false;

  // Jumps to the end of the finish shot and on to the score page.
  function skipFinale() {
    if (phase !== "finale" || isFinaleSkipped) {
      return;
    }
    isFinaleSkipped = true;
    if (scene !== null) {
      scene.skipFinish();
    }
  }

  // Escape skips the finish shot from anywhere. Enter and Space skip it only
  // when nothing else has focus or the focus is in the answer box, so links
  // and the sound button keep working. The Skip button handles its own keys.
  function onSkipKey(event) {
    if (event.target === skipElement) {
      return;
    }
    const isEscape = event.key === "Escape";
    const isAction = event.key === "Enter" || event.key === " ";
    const isFocusFree = event.target === document.body || event.target === document.documentElement;
    const isInBox = event.target instanceof Element && event.target.closest(".dn-combo") !== null;
    if (isEscape || (isAction && (isFocusFree || isInBox))) {
      event.preventDefault();
      skipFinale();
    }
  }

  // Offers the skip while the finish shot plays: the button, a tap on the
  // scene and the keys. Nothing is offered when the shot is only a quick
  // fade (reduced motion, or the plain still view).
  function startSkipping() {
    if (isMotionReduced() || scene.finishLimitMilliseconds() === 0) {
      return;
    }
    skipElement.hidden = false;
    skipElement.addEventListener("click", skipFinale);
    journeyElement.addEventListener("click", skipFinale);
    document.addEventListener("keydown", onSkipKey, true);
  }

  // Takes the skip away again (the shot is over, or the screen closes).
  function stopSkipping() {
    skipElement.hidden = true;
    skipElement.removeEventListener("click", skipFinale);
    journeyElement.removeEventListener("click", skipFinale);
    document.removeEventListener("keydown", onSkipKey, true);
  }

  // The end of the run: the final card, the crane up over the route (with a
  // way to skip it), then the score page (host.js).
  async function finale() {
    setPhase("finale");
    stopTimer();
    showClockStopped("Done");
    const finalDistance = totalDistance;
    // Typing during the last flight is cleared: there is nothing left to
    // answer (the box stays mounted and focused).
    combo.clear();
    combo.setSource({ loadEntries: noEntries, placeholder: "No more prompts" });
    paintCard({ overline: "Journey's end", title: restTitle(finalDistance), line: `${distanceText(finalDistance)} · ${astronomicalUnitsText(finalDistance)}` });
    paintDistance(finalDistance);
    sceneElement.setAttribute("aria-label", journeyLabel(finalDistance));
    kindElement.textContent = "";
    promptElement.textContent = "Journey's end";
    pictureElement.hidden = true;
    showMessage(`You flew ${distanceText(finalDistance)}. Your results are on their way.`, "ok");
    announce(`That's the journey done. You flew ${distanceText(finalDistance)} and reached ${placeWords(finalDistance)}.`);
    playSound("finish");
    const finishStartedAt = Date.now();
    isFinaleSkipped = false;
    if (scene !== null) {
      // The shot says how long it can take at the most, so a slow device
      // gets the whole crane and a broken one still moves on.
      startSkipping();
      await settleWithin(scene.showFinish(finalDistance), scene.finishLimitMilliseconds() + 1000, null);
      stopSkipping();
    } else {
      await wait(FINALE_HOLD_MILLISECONDS);
    }
    if (!isFinaleSkipped) {
      await wait(FINALE_HOLD_MILLISECONDS);
    }
    // A quick finale (reduced motion, or the still view) would cut the
    // finish sound off, so with sound on it waits for the sound to fade.
    if (getSettings().game_sound === true && !isFinaleSkipped) {
      const finishLeft = FINISH_SOUND_MILLISECONDS - (Date.now() - finishStartedAt);
      if (finishLeft > 0) {
        await wait(finishLeft);
      }
    }
    if (phase !== "finale") {
      return;
    }
    callbacks.done();
  }

  // ---- Errors ----

  // Goes back to the start page and has it start a game at once (see
  // pendingStartId and mountIntro), or just reloads the page when host.js
  // gave no leave().
  function leaveAndStart(modeId) {
    if (typeof callbacks.leave === "function") {
      pendingStartId = modeId;
      callbacks.leave();
    } else {
      location.reload();
    }
  }

  // Shows what went wrong, with Try again when retry is given, and a way
  // on when the run cannot go on: to the score once the run is over, "Play
  // today's new set" when the day ended under it (409 day_over), "Play
  // Unlimited" when today's ranked run was already played (409
  // played_today), otherwise back to the start. An answer that ends the run
  // for good (FINAL_TURN_ERRORS) forgets the kept run.
  function showError(text, retry, error) {
    stopTimer();
    const previousPhase = phase;
    setPhase("error");
    if (waitingTimer !== null) {
      clearTimeout(waitingTimer);
      waitingTimer = null;
    }
    showMessage("");
    triesElement.textContent = "";
    let errorCode = "";
    if (error && typeof error.code === "string") {
      errorCode = error.code;
    }
    let isFatal = retry === null;
    if (error && error.status >= 400 && error.status < 500 && error.status !== 429 && errorCode !== "offline") {
      isFatal = true;
    }
    if (FINAL_TURN_ERRORS.includes(errorCode) && run.ticket) {
      forgetUnfinishedRun(run.ticket.game_id);
    }
    const unlimitedId = otherModeId(definition);
    let retryHtml = "";
    if (!isFatal && retry) {
      retryHtml = `<button class="btn btn-primary" type="button" data-dn-retry><span data-icon="refresh" aria-hidden="true"></span>Try again</button>`;
    }
    let leaveHtml = `<button class="btn btn-outline" type="button" data-dn-leave>Back to the start</button>`;
    if (session.over) {
      leaveHtml = `<button class="btn btn-outline" type="button" data-dn-score><span data-icon="trophy" aria-hidden="true"></span>See your results</button>`;
    } else if (errorCode === "day_over") {
      leaveHtml = `<button class="btn btn-primary" type="button" data-dn-start="${escapeHtml(definition.id)}"><span data-icon="play" aria-hidden="true"></span>Play today's new set</button>`;
    } else if (errorCode === "played_today" && unlimitedId !== null) {
      leaveHtml = `<button class="btn btn-primary" type="button" data-dn-start="${escapeHtml(unlimitedId)}"><span data-icon="play" aria-hidden="true"></span>Play Unlimited</button><button class="btn btn-outline" type="button" data-dn-leave>Back to the start</button>`;
    }
    let shownText = text;
    if (errorCode === "played_today" && unlimitedId !== null) {
      shownText = `${text} Unlimited has random practice sets, with more time if you want it.`;
    }
    // The day ending and today's run being played already are not faults,
    // just where the run stops, so they say so.
    let headingText = "Something went wrong";
    if (errorCode === "day_over") {
      headingText = "Today's set has ended";
    } else if (errorCode === "played_today") {
      headingText = "You've already played today's set";
    }
    // A run that cannot go on while its next prompt was still loading: the
    // card stops saying a prompt is on its way, and the timer (frozen at
    // the full time) is hidden, so nothing looks about to start.
    if (isFatal && previousPhase === "loading" && !session.over) {
      timerElement.hidden = true;
      kindElement.textContent = "";
      promptElement.textContent = "This run has ended.";
    }
    stage.innerHTML = `
      <section class="dn-reveal dn-error panel" aria-labelledby="${uniqueId}-error">
        <div class="panel-body stack">
          <h3 class="dn-reveal-heading" id="${uniqueId}-error" tabindex="-1">${escapeHtml(headingText)}</h3>
          <p>${escapeHtml(shownText)}</p>
          <div class="row">${retryHtml}${leaveHtml}</div>
        </div>
      </section>`;
    hydrateIcons(stage);
    const retryButton = stage.querySelector("[data-dn-retry]");
    if (retryButton) {
      // Asking again is safe: the server answers the same log the same way.
      retryButton.addEventListener("click", () => {
        stage.innerHTML = "";
        combo.focus();
        retry();
      });
    }
    const leaveButton = stage.querySelector("[data-dn-leave]");
    if (leaveButton) {
      leaveButton.addEventListener("click", () => {
        if (typeof callbacks.leave === "function") {
          callbacks.leave();
        } else {
          location.reload();
        }
      });
    }
    const startButton = stage.querySelector("[data-dn-start]");
    if (startButton) {
      startButton.addEventListener("click", () => {
        leaveAndStart(startButton.getAttribute("data-dn-start"));
      });
    }
    const scoreButton = stage.querySelector("[data-dn-score]");
    if (scoreButton) {
      scoreButton.addEventListener("click", () => {
        reportOver();
        callbacks.done();
      });
    }
    stage.querySelector(".dn-reveal-heading").focus({ preventScroll: true });
    scrollBelowBar(stage);
  }

  // ---- The tab and the keyboard ----

  // Asks the server how much time the open prompt has left (a tab that was
  // hidden, or a phone that slept, may have missed its deadline). Time that
  // ran out on the server's clock locks the prompt with no answer ("Time
  // ran out", 0) and the run goes on; otherwise the deadline follows the
  // server's count. A failed request changes nothing: the page's own clock
  // goes on.
  async function checkWithServer() {
    const openIndex = promptIndex;
    let turnReply;
    try {
      turnReply = await requestTurn();
    } catch {
      return;
    }
    if (phase !== "open" || promptIndex !== openIndex) {
      return;
    }
    const reply = turnReply.reply;
    if (!reply || reply.phase !== "open") {
      return;
    }
    takeServerTime(turnReply);
    if (reply.isLate === true) {
      isTimingOut = true;
      currentEnding = "late";
      lockWithNothing();
      return;
    }
    tick();
  }

  // The hum goes quiet while the game is out of sight: the browser tab is
  // hidden, or another page of the site is showing. The music plays on.
  function hushWhenAway() {
    journeyAudio.setHidden(document.hidden || rootElement.getClientRects().length === 0);
  }
  const awayWatcher = new ResizeObserver(hushWhenAway);
  awayWatcher.observe(rootElement);

  // A tab coming back into view checks the clock at once (a hidden tab's
  // timers run late), so a prompt that ran out while hidden is locked with
  // nothing, and nothing typed is sent; a server-timed run also asks the
  // server what happened meanwhile (checkWithServer). A flight that ended
  // while the tab was hidden carries on to the next prompt now.
  function onVisibilityChange() {
    hushWhenAway();
    if (document.hidden) {
      return;
    }
    if (phase === "open" || phase === "loading") {
      tick();
    }
    if (phase === "open" && isServerTurns) {
      checkWithServer();
    }
    const waiters = visibilityWaiters;
    visibilityWaiters = [];
    for (const resolveWaiter of waiters) {
      resolveWaiter();
    }
  }

  // A press on Skip leaves the focus in the name box, so a phone's keyboard
  // stays up for the next prompt.
  passElement.addEventListener("pointerdown", (event) => {
    event.preventDefault();
  });
  passElement.addEventListener("mousedown", (event) => {
    event.preventDefault();
  });
  passElement.addEventListener("click", skipPrompt);
  document.addEventListener("visibilitychange", onVisibilityChange);
  element.addEventListener("keydown", unlockSound, true);
  element.addEventListener("pointerdown", unlockSound, true);
  // A run that holds its whole context is over the moment its last prompt is
  // locked; a server-timed run waits for the server's last reveal (see
  // afterReveal).
  const stopListening = session.on("over", () => {
    if (!isServerTurns) {
      reportOver();
    }
  });

  // ---- Start, or carry on after a reload ----

  // Fills in what a resumed run had already shown: the flight log and the
  // ship's place.
  function paintResumed() {
    shownReveals.forEach((reveal, revealIndex) => {
      if (reveal) {
        paintSlot(revealIndex, reveal);
      }
    });
    paintJourney(totalDistance);
  }

  // Carries on a run after a reload (run.resumed): the server says where it
  // stands from the kept log. The ship is placed at once (no flights are
  // replayed). An open prompt is asked for again (with the time the server
  // has left on it); a prompt whose lock was the last move gets its reveal
  // and flight, or, when that reveal was already shown (a reload during the
  // flight), its toast for a moment, and the run goes on.
  async function resumeRun() {
    const state = session.state;
    let lockedCount = 0;
    if (Array.isArray(state.results)) {
      lockedCount = state.results.length;
    }
    paintResumed();
    announce("Carrying on with today's run.");
    if (state.open && !session.over) {
      promptIndex = lockedCount;
      // A kept log that ends in { next }: its hand-out may never have
      // reached the server (see realignHandOut).
      isHandOutUnsure = true;
      openPrompt();
      return;
    }
    promptIndex = Math.max(0, lockedCount - 1);
    let lockedView = null;
    if (shownPrompts[promptIndex]) {
      lockedView = shownPrompts[promptIndex];
    }
    showLockedPrompt(lockedView);
    showClockStopped("Locked in");
    const shownReveal = shownReveals[promptIndex];
    if (!shownReveal) {
      fetchReveal();
      return;
    }
    // Its reveal was shown before the reload: its distance is already in
    // the total. The toast shows for a moment, then the run goes on.
    setPhase("flying");
    if (shownReveal.isRight) {
      let tierName = shownReveal.tier;
      let tierLabel = shownReveal.tierLabel;
      if (shownReveal.isBonus) {
        tierName = "bonus";
        tierLabel = "Bonus boost";
      }
      showToast(`<p class="dn-toast-head">${tierChipHtml(tierName, tierLabel)}<strong class="dn-toast-gain">+${escapeHtml(distanceText(revealDistance(shownReveal)))}</strong></p>`, tierName);
    }
    await wait(1000);
    hideToast();
    if (phase !== "flying") {
      return;
    }
    if (session.over) {
      reportOver();
      await finale();
      return;
    }
    await whenVisible();
    if (phase === "flying") {
      nextPrompt();
    }
  }

  paintJourney(totalDistance);
  paintCount();
  combo.focus();
  if (isServerTurns && !(totalPrompts > 0)) {
    showError("We couldn't load this set.", null);
  } else if (resumed !== null && resumed !== undefined && isServerTurns) {
    resumeRun();
  } else {
    openPrompt();
  }

  return {
    destroy() {
      phase = "gone";
      stopTimer();
      stopListening();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      stopSkipping();
      element.removeEventListener("keydown", unlockSound, true);
      element.removeEventListener("pointerdown", unlockSound, true);
      document.removeEventListener("pointerdown", closeSoundPanelOutside, true);
      stopFollowingSoundIcon();
      if (window.visualViewport) {
        window.visualViewport.removeEventListener("resize", onViewportResize);
      }
      motionQuery.removeEventListener("change", onMotionChange);
      motionWatcher.disconnect();
      sizeWatcher.disconnect();
      awayWatcher.disconnect();
      stopFollowingSettings();
      soundToggle.destroy();
      musicToggle.destroy();
      player.dispose();
      // A finished run fades its music out. One left halfway leaves it
      // playing, wherever on the site the player goes next.
      document.removeEventListener(GAME_START_EVENT, journeyAudio.makeWay);
      if (isOverReported) {
        journeyAudio.dispose();
      } else {
        leaveMusicPlaying(journeyAudio);
      }
      if (badgeTimer !== null) {
        clearTimeout(badgeTimer);
      }
      if (waitingTimer !== null) {
        clearTimeout(waitingTimer);
      }
      if (meterFrame !== null) {
        cancelAnimationFrame(meterFrame);
      }
      visibilityWaiters = [];
      // A run that stayed slow has the next game start lighter.
      if (scene !== null && scene.getStats().isTooSlow) {
        noteTrouble("slow");
      }
      // The 3D view waits for the score page's map and the next game.
      scene = null;
      stopWatching();
      parkShip(ship);
      combo.destroy();
    },
  };
}

// ---------------------------------------------------------------------------
// The score page
// ---------------------------------------------------------------------------

// The reveals of a finished run, in order: the ones the play screen kept, or,
// for a run with the whole context and none kept, worked out from the state.
function runReveals(run) {
  if (run.destinillion && Array.isArray(run.destinillion.reveals) && run.destinillion.reveals.length > 0) {
    return run.destinillion.reveals;
  }
  const reveals = [];
  if (contextParts(run.context).hasPrompts) {
    const turnCount = run.session.turnCount;
    for (let turnIndex = 0; turnIndex < turnCount; turnIndex += 1) {
      try {
        reveals.push(revealView(run.context, run.session.state, turnIndex));
      } catch {
        break;
      }
    }
  }
  return reveals;
}

// The prompt view of a finished run's prompt, from the play screen or the
// context, or null.
function runPromptView(run, turnIndex) {
  if (run.destinillion && Array.isArray(run.destinillion.prompts)) {
    const view = run.destinillion.prompts[turnIndex];
    if (view && view.text) {
      return view;
    }
  }
  if (contextParts(run.context).hasPrompts) {
    try {
      const view = promptView(run.context, turnIndex);
      if (view && view.text) {
        return view;
      }
    } catch {
      return null;
    }
  }
  return null;
}

// Why a prompt that flew nothing ended ("time", "tries", "late", "skip"), from
// the play screen, or null. A shared Unlimited flight says "none" for a prompt
// that ran out of time or was skipped, as the server can't tell which.
function runEnding(run, turnIndex) {
  if (run.destinillion && Array.isArray(run.destinillion.endings)) {
    const ending = run.destinillion.endings[turnIndex];
    if (typeof ending === "string") {
      return ending;
    }
  }
  return null;
}

// What a right answer was scored as, for the Players column: "2.1% · about
// 1 in 48 players", or "Our best guess: 2.1%, about 1 in 48 players" when no counted player had
// given it yet (the share is then the data guess alone, as in Unlimited,
// whose sets never use counts).
function scoredAsText(reveal) {
  const share = `${percentText(reveal.shareBasisPoints)}, ${oneInText(reveal.shareBasisPoints).toLowerCase()}`;
  if (isGuessed(reveal)) {
    return `Our best guess: ${share}`;
  }
  return share;
}

// Whether a right answer's share is the data guess alone: no counted player
// had given it when the set was made (or the set has no counts at all).
function isGuessed(reveal) {
  return !(Number(reveal.players) > 0) || Number(reveal.count) === 0;
}

// Whether a run is a ranked Daily run whose live counts the score page may
// show (its prompts were counted for everyone).
function isCountedDaily(run) {
  return Boolean(run.definition && run.definition.daily && run.ticket && !run.custom);
}

// The "Your answer" cell's words for a prompt that flew nothing: "Time ran
// out", "Time ran out. Your last try was Thorn", "Out of tries. Your last try
// was Thorn" or "Time ran out while you were away". On a shared flight log
// (isShared) it says "Their last try" instead of "Your last try".
function missedAnswerText(reveal, ending, isShared = false) {
  let lastTry = "";
  if (reveal.answer) {
    let owner = "Your";
    if (isShared) {
      owner = "Their";
    }
    lastTry = `. ${owner} last try was ${reveal.answer}`;
  }
  if (ending === "tries") {
    return `Out of tries${lastTry}`;
  }
  if (ending === "late") {
    return "Time ran out while you were away";
  }
  if (ending === "skip") {
    return `Skipped${lastTry}`;
  }
  if (ending === "none") {
    return `No answer${lastTry}`;
  }
  return `Time ran out${lastTry}`;
}

// The headline: "You flew 3,550 million km and reached Titan, Saturn." or,
// past the end, "You flew 7,300 million km, which is 300 million km past
// Kepler and beyond the edge of the system." A shared flight log
// (isShared) speaks of the player in the third person: "This Guardian flew
// 3,550 million km and reached Titan, Saturn." and "This Guardian's ship
// stayed at the Tower."
function headlineText(distance, isShared = false) {
  let subject = "You";
  let verb = "flew";
  if (isShared) {
    subject = "This Guardian";
  }
  if (distance > ROUTE_END) {
    return `${subject} ${verb} ${distanceText(distance)}, which is ${distanceText(distance - ROUTE_END)} past Kepler and beyond the edge of the system.`;
  }
  if (distance === 0) {
    if (isShared) {
      return "This Guardian's ship stayed at the Tower.";
    }
    return "Your ship stayed at the Tower this time.";
  }
  return `${subject} ${verb} ${distanceText(distance)} and reached ${placeWords(distance)}.`;
}

// The route overview: a track from the Tower to Kepler (or further, for a
// run past the end) with the stops as ticks, each answer's leg in its
// tier's colour, and the ship where it stopped. A picture with one label
// for screen readers; the table below says the same in full.
function routeHtml(reveals, distance) {
  const trackEnd = Math.max(ROUTE_END, distance);
  // A distance as a percentage along the track.
  function percentOf(value) {
    return `${((value / trackEnd) * 100).toFixed(2)}%`;
  }
  const legs = [];
  let legStart = 0;
  reveals.forEach((reveal) => {
    const gained = revealDistance(reveal);
    if (gained > 0) {
      let tierId = reveal.tier;
      if (reveal.isBonus) {
        tierId = "bonus";
      }
      legs.push(`<span class="dn-route-leg" data-tier="${escapeHtml(tierId)}" style="left: ${percentOf(legStart)}; width: ${percentOf(gained)}"></span>`);
      legStart = legStart + gained;
    }
  });
  const ticks = STOPS.filter((stop) => {
    return stop.kind === "stop";
  })
    .map((stop) => {
      let reachedAttribute = "false";
      if (stop.distance <= distance) {
        reachedAttribute = "true";
      }
      return `<span class="dn-route-stop" data-reached="${reachedAttribute}" style="left: ${percentOf(stop.distance)}"></span>`;
    })
    .join("");
  const label = `The route from the Tower to Kepler. ${journeyLabel(distance).replace("Your ship", "Your ship stopped")}.`;
  let endLabel = "Kepler";
  if (distance > ROUTE_END) {
    endLabel = "Beyond the edge";
  }
  return `
    <figure class="dn-route" role="img" aria-label="${escapeHtml(label)}">
      <div class="dn-route-track">${ticks}${legs.join("")}<span class="dn-route-ship" style="left: ${percentOf(distance)}"></span></div>
      <div class="dn-route-labels"><span>The Tower</span><span class="dn-route-where">${escapeHtml(routeWhere(distance))} · ${escapeHtml(astronomicalUnitsText(distance))}</span><span>${escapeHtml(endLabel)}</span></div>
    </figure>`;
}

// The flights of a run, in order, for the 3D map of the route: { number,
// fromDistance, toDistance, tier, label }, number being the prompt's in the
// flight log and tier the tier id or "bonus". Answers that flew nothing are
// left out, so a number can be missing.
function legsOf(reveals) {
  const legs = [];
  let legStart = 0;
  for (const [index, reveal] of reveals.entries()) {
    const gained = revealDistance(reveal);
    if (gained > 0) {
      let tierId = reveal.tier;
      let label = tierLabelOf(reveal.tier);
      if (reveal.isBonus) {
        tierId = "bonus";
        label = "Bonus boost";
      }
      legs.push({ number: index + 1, fromDistance: legStart, toDistance: legStart + gained, tier: tierId, label });
      legStart = legStart + gained;
    }
  }
  return legs;
}

// The "See the whole route" dialog of the score page: a native dialog with
// the 3D map (filled in by bindSummary when it opens) and the flights in
// words, so colour is never the only cue. Empty when the run flew nowhere.
function overviewDialogHtml(legs, distance) {
  if (legs.length === 0) {
    return "";
  }
  let flightWord = "flights";
  if (legs.length === 1) {
    flightWord = "flight";
  }
  const mapLabel = `A map of your route from the Tower to ${placeWords(distance)}, in ${legs.length} ${flightWord}.`;
  const items = legs
    .map((leg) => {
      let tierText = leg.label;
      if (tierText === "") {
        tierText = "Flight";
      }
      if (leg.tier === "bonus") {
        return `<li class="dn-leg-bonus">${escapeHtml(tierText)}: ${formatNumber(leg.fromDistance)} to ${distanceText(leg.toDistance)}</li>`;
      }
      return `<li value="${leg.number}">${escapeHtml(tierText)}: ${formatNumber(leg.fromDistance)} to ${distanceText(leg.toDistance)}</li>`;
    })
    .join("");
  return `
    <dialog class="dn-overview-dialog" aria-labelledby="dn-overview-heading">
      <div class="dn-overview-head">
        <h3 id="dn-overview-heading">Your whole route</h3>
        <button class="btn btn-outline" type="button" data-dn-overview-close>Close</button>
      </div>
      <p class="muted">Every planet along the way, with each of your flights drawn in its tier's colour.</p>
      <div class="dn-overview-scene" role="img" aria-label="${escapeHtml(mapLabel)}"></div>
      <p class="muted dn-overview-note" role="status"></p>
      <ol class="dn-overview-legs" aria-label="Your flights">${items}</ol>
    </dialog>`;
}

// Where the ship stopped, for the route overview's middle label: the stop
// it rests at ("Io", "The Tower" at 0), "Past Titan" in open space after
// it, or "Beyond the edge".
function routeWhere(distance) {
  return restTitle(distance);
}

// The flight log has its own "Share my score" button, so the score page
// leaves out its general one.
export const ownsScoreShare = true;

// "21 December 2026" for a day "2026-12-21".
function longDay(day) {
  const date = new Date(`${day}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return formatDay(day);
  }
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

// The line under a shared flight log's heading: "The Daily set for 21
// December 2026", or "Unlimited, set DNU-XXXX-XXXX" (just "Unlimited" when
// there is no set to name).
function sharedSetLine(run) {
  const isDaily = Boolean(run.definition && run.definition.daily);
  if (isDaily) {
    const runDay = runDayOf(run);
    if (runDay === null) {
      return "The Daily set";
    }
    return `The Daily set for ${longDay(runDay)}`;
  }
  if (run.seed && typeof run.seed.text === "string") {
    return `Unlimited, set ${run.seed.text}`;
  }
  return "Unlimited";
}

// The note under a shared Daily flight log whose prompts and answers the
// server is still holding back, with the time left until the reset.
function hiddenNoteHtml(revealsAt) {
  let timeLeft = "less than a minute";
  const revealTime = Date.parse(revealsAt);
  if (Number.isFinite(revealTime)) {
    timeLeft = formatSpan(revealTime - Date.now());
  }
  return `<p class="muted dn-hidden-note">These are today's Daily prompts, so we're keeping them and the answers hidden until the next set comes in at 17:00 UTC (in <span class="dn-hidden-time">${escapeHtml(timeLeft)}</span>). Play today's Daily to see the prompts for yourself, or come back after the reset.</p>`;
}

// One row of the flight log table for a prompt whose parts are on show.
// Returns { promptHtml, answerHtml, tierHtml, playersHtml, hasGuess }.
function shownRowParts(run, reveal, turnIndex, isShared) {
  const view = runPromptView(run, turnIndex);
  let promptText = "";
  if (view !== null) {
    promptText = view.text;
  }
  const parts = { promptHtml: "", answerHtml: "", tierHtml: "", playersHtml: "", hasGuess: false };
  let moreHtml = "";
  if (reveal.isBonus) {
    let rightAnswer = "";
    if (reveal.rightAnswer) {
      rightAnswer = reveal.rightAnswer;
    }
    if (reveal.isRight) {
      parts.answerHtml = escapeHtml(reveal.answer);
      parts.tierHtml = tierChipHtml("bonus", "Right");
    } else {
      if (reveal.answer) {
        parts.answerHtml = escapeHtml(reveal.answer);
      } else {
        parts.answerHtml = `<span class="muted">${escapeHtml(missedAnswerText(reveal, runEnding(run, turnIndex), isShared))}</span>`;
      }
      parts.tierHtml = tierChipHtml("none", "Missed");
    }
    parts.playersHtml = `<span class="muted">It was ${escapeHtml(rightAnswer)}</span>`;
    if (reveal.explanation) {
      moreHtml = `<p class="dn-bonus-note">${escapeHtml(reveal.explanation)}</p>`;
    }
  } else if (reveal.isRight) {
    parts.answerHtml = escapeHtml(reveal.answer);
    parts.tierHtml = tierChipHtml(reveal.tier, reveal.tierLabel);
    parts.playersHtml = `<span class="dn-scored-as">${escapeHtml(scoredAsText(reveal))}</span>`;
    parts.hasGuess = isGuessed(reveal);
    moreHtml = `<details class="dn-more" data-dn-more="${turnIndex}"><summary>Other answers</summary><div class="dn-more-body"><p class="muted">Loading…</p></div></details>`;
  } else {
    parts.answerHtml = `<span class="muted">${escapeHtml(missedAnswerText(reveal, runEnding(run, turnIndex), isShared))}</span>`;
    parts.tierHtml = tierChipHtml("none", "Missed");
    parts.playersHtml = `<span class="muted">No distance</span>`;
    moreHtml = `<details class="dn-more" data-dn-more="${turnIndex}"><summary>Right answers</summary><div class="dn-more-body"><p class="muted">Loading…</p></div></details>`;
  }
  parts.promptHtml = `<span>${escapeHtml(promptText)}</span>${moreHtml}`;
  return parts;
}

// One row of the flight log table while the server holds the prompts and
// answers back: only the tier and the distance are known.
function hiddenRowParts(reveal) {
  const parts = {
    promptHtml: `<span class="muted dn-hidden-cell">Hidden until the reset</span>`,
    answerHtml: `<span class="muted dn-hidden-cell">Hidden</span>`,
    tierHtml: "",
    playersHtml: "",
    hasGuess: false,
  };
  if (reveal.isRight && reveal.isBonus) {
    parts.tierHtml = tierChipHtml("bonus", "Right");
  } else if (reveal.isRight) {
    parts.tierHtml = tierChipHtml(reveal.tier, reveal.tierLabel);
  } else {
    parts.tierHtml = tierChipHtml("none", "Missed");
  }
  return parts;
}

// The look back on the score page (host.js's "Your journey" panel shows the
// total above it): the headline, the "further than" line (ranked Daily, from
// stats), a local streak, the route overview, and a table of each answer:
// Prompt, Your answer, Tier, Distance and Players (the share it was scored
// as, frozen with the set). bindSummary adds, for the Daily set and clearly
// labelled, how many counted players have given the answer now, and each
// row's other answers. Then Share my score, and the time to the next set. On
// narrow screens each row shows as a card, so no column hides off to the
// side.
//
// Options, for the page a shared score link opens (sharedSummaryHtml):
//   isShared    "Flight log" and "Answer" in place of "Your flight log" and
//               "Your answer", the player in the third person, and no Share
//               my score, streak, "further than" or next-set lines
//   isHidden    the server is still holding back today's Daily prompts and
//               answers, so each row keeps only its number, tier and distance
//   isChecked   false when our server never saw the game (offline, party)
//   revealsAt   when the hidden parts open (a time, as text)
export function summaryHtml(run, { isShared = false, isHidden = false, isChecked = true, revealsAt = null } = {}) {
  const reveals = runReveals(run);
  const isDaily = Boolean(run.definition && run.definition.daily);
  const distance = totalDistanceOf(reveals);
  let heading = "Your flight log";
  let answerHeading = "Your answer";
  if (isShared) {
    heading = "Flight log";
    answerHeading = "Answer";
  }
  // Whether any right answer was scored from the data guess ("Our guess"),
  // so the note says what that means.
  let hasGuess = false;
  const rows = reveals
    .map((reveal, turnIndex) => {
      if (!reveal) {
        return "";
      }
      let promptLabel = `${turnIndex + 1}`;
      if (reveal.isBonus) {
        promptLabel = "Bonus";
      }
      let parts = null;
      if (isHidden) {
        parts = hiddenRowParts(reveal);
      } else {
        parts = shownRowParts(run, reveal, turnIndex, isShared);
      }
      if (parts.hasGuess) {
        hasGuess = true;
      }
      let rowDistanceText = "0";
      if (revealDistance(reveal) > 0) {
        rowDistanceText = `+${formatNumber(revealDistance(reveal))}`;
      }
      // data-label names each cell's column where narrow screens show a row
      // as a card (css/play.css). The roles keep it a table for screen
      // readers when CSS draws it as blocks (some browsers drop the table
      // meaning then).
      let playersCellHtml = "";
      if (!isHidden) {
        playersCellHtml = `<td role="cell" data-label="Players" data-dn-players="${turnIndex}"><span class="dn-scored-cell">${parts.playersHtml}</span></td>`;
      }
      return `<tr role="row"><td role="cell" data-label="#">${promptLabel}</td><td role="cell" class="dn-summary-prompt" data-label="Prompt">${parts.promptHtml}</td><td role="cell" data-label="${answerHeading}">${parts.answerHtml}</td><td role="cell" data-label="Tier">${parts.tierHtml}</td><td role="cell" class="num" data-label="Distance (${DISTANCE_UNIT})">${rowDistanceText}</td>${playersCellHtml}</tr>`;
    })
    .join("");
  let playersHeadHtml = `<th role="columnheader" scope="col">Players</th>`;
  if (isHidden) {
    playersHeadHtml = "";
  }
  // What the Players column means, and (Daily) what "Now" means.
  let scoredNoteHtml = `<p class="muted dn-scored-note">The Players column is our best guess at how rare each answer is. We work it out from the info base and, where we can, how often the Destiny wikis mention it. Unlimited sets don't use real player numbers, so One in a Destinillion only turns up in the Daily.</p>`;
  if (isDaily) {
    scoredNoteHtml = `<p class="muted dn-scored-note">The Players column shows the share of players who'd given that answer when the set was made. It's fixed for the day, so everyone on the same set is scored the same way.`;
    if (hasGuess) {
      scoredNoteHtml = `${scoredNoteHtml} "Our best guess" means nobody had given that answer yet when the set was made, so we worked out its share ourselves from the info base and, where we can, how often the Destiny wikis mention it.`;
    }
    if (isCountedDaily(run)) {
      scoredNoteHtml = `${scoredNoteHtml} "So far" is how many players have given that answer to this prompt up to now, not just today. That number keeps changing as more Guardians play, and it doesn't change your distance.`;
    }
    scoredNoteHtml = `${scoredNoteHtml}</p>`;
  }
  if (isHidden) {
    scoredNoteHtml = hiddenNoteHtml(revealsAt);
  }
  let nextSetHtml = "";
  let countNoteHtml = "";
  let shareRowHtml = "";
  let furtherLinesHtml = "";
  let setLineHtml = "";
  let uncheckedHtml = "";
  if (isShared) {
    setLineHtml = `<p class="muted dn-set-line">${escapeHtml(sharedSetLine(run))}</p>`;
    if (!isChecked) {
      uncheckedHtml = `<p class="muted dn-unchecked-note">This one was played offline or in a party, so our server didn't check it.</p>`;
    }
  } else {
    furtherLinesHtml = `<p class="dn-further" hidden></p><p class="dn-streak-line" hidden></p>`;
    // See the whole route is the player's own page only: bindSummary wires
    // it, and a shared page keeps to the route bar.
    const routeLegs = legsOf(reveals);
    let overviewButtonHtml = "";
    if (routeLegs.length > 0) {
      overviewButtonHtml = `<button class="btn btn-outline" type="button" data-dn-overview aria-haspopup="dialog">See the whole route</button>`;
    }
    shareRowHtml = `<div class="row">
          <button class="btn btn-outline" type="button" data-dn-share><span data-icon="share" aria-hidden="true"></span>Share my score</button>
          ${overviewButtonHtml}
        </div>
        ${overviewDialogHtml(routeLegs, distance)}`;
    if (isDaily) {
      nextSetHtml = `<p class="muted dn-next-set">The next Daily set comes in <span class="dn-next-set-time">${escapeHtml(timeToNextSet())}</span>.</p>`;
    } else {
      // Whether this practice run helps the percentages (bindSummary fills it in).
      countNoteHtml = `<p class="muted dn-count-note"></p>`;
    }
  }
  return `
    <section class="panel dn-summary">
      <h2 class="panel-head" id="dn-summary-heading">${heading}</h2>
      <div class="panel-body stack">
        ${setLineHtml}
        <p class="dn-headline">${escapeHtml(headlineText(distance, isShared))}</p>
        ${uncheckedHtml}
        ${furtherLinesHtml}
        ${routeHtml(reveals, distance)}
        <div class="table-wrap dn-summary-wrap" role="region" aria-labelledby="dn-summary-heading" tabindex="0"><table class="data-table dn-summary-table" role="table">
          <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">#</th><th role="columnheader" scope="col">Prompt</th><th role="columnheader" scope="col">${answerHeading}</th><th role="columnheader" scope="col">Tier</th><th role="columnheader" scope="col" class="num">Distance (${DISTANCE_UNIT})</th>${playersHeadHtml}</tr></thead>
          <tbody role="rowgroup">${rows}</tbody>
        </table></div>
        ${scoredNoteHtml}
        ${shareRowHtml}
        ${nextSetHtml}
        ${countNoteHtml}
      </div>
    </section>`;
}

// The "further than" sentence from the stats reply's run part ({ players,
// behind }: the other finished ranked runs of the day, and how many of them
// flew less), or "" without one.
//   no others:    "You're the first to finish today's journey."
//   none behind:  "All 4 other players so far today flew at least as far."
//   under 10:     "Further than 3 of the 6 other players so far today."
//   otherwise:    "Further than 63% of 1,204 other players so far today."
function furtherText(standing) {
  if (standing === null || typeof standing !== "object") {
    return "";
  }
  const players = Number(standing.players);
  const behind = Number(standing.behind);
  if (!Number.isInteger(players) || !Number.isInteger(behind) || players < 0 || behind < 0 || behind > players) {
    return "";
  }
  if (players === 0) {
    return "You're the first to finish today's journey.";
  }
  if (behind === 0 && players === 1) {
    return "The only other player so far today flew at least as far.";
  }
  if (behind === 0) {
    return `All ${formatNumber(players)} other players so far today flew at least as far.`;
  }
  if (players < 10) {
    let playerWords = `the ${players} other players`;
    if (players === 1) {
      playerWords = "the 1 other player";
    }
    return `Further than ${behind} of ${playerWords} so far today.`;
  }
  const percent = Math.round((behind / players) * 100);
  return `Further than ${percent}% of ${formatNumber(players)} other players so far today.`;
}

// The live "So far, 3 of 12 players have said it" text for one prompt of a Daily run: how
// many counted players have given this answer so far, from POST
// /api/destinillion/stats. Kept apart from the frozen share (and
// labelled), as it keeps changing and is not what the distance used. null
// for a miss, or when nobody is counted yet.
function nowPlayersText(stat, reveal) {
  const count = Number(stat.count);
  const players = Number(stat.players);
  if (!reveal.isRight || !(players > 0) || !(count >= 0)) {
    return null;
  }
  let playerWord = "players";
  if (players === 1) {
    playerWord = "player";
  }
  let verb = "have";
  if (count === 1) {
    verb = "has";
  }
  return `So far, ${formatNumber(count)} of ${formatNumber(players)} ${playerWord} ${verb} said it`;
}

// The line the score page says about whether a finished Unlimited run is in
// the answer counts: the server's verdict (result.counting) when it gave
// one, otherwise why the run never counts (party, offline, pasted seed).
// "" for a Daily run, whose page says nothing about it (a ranked Daily run
// always counts, once a day, in finish.js).
function countNoteText(run, result) {
  if (run.definition && run.definition.daily) {
    return "";
  }
  let counting = null;
  if (result && typeof result.counting === "string") {
    counting = result.counting;
  }
  if (counting === "counted") {
    return "This run counts towards the answer percentages. Thanks for helping out.";
  }
  if (counting === "late") {
    return `This run doesn't count towards the answer percentages because an answer came after ${PROMPT_SECONDS} seconds.`;
  }
  if (counting === "limited") {
    return "This run doesn't count towards the answer percentages because only 3 Unlimited runs a day count from one internet connection. Your distance is the same.";
  }
  if (counting === "unchecked") {
    return "This run doesn't count towards the answer percentages because we couldn't time every prompt.";
  }
  if (counting === "unavailable") {
    return "We couldn't count this run towards the answer percentages this time.";
  }
  if (run.party) {
    return "Party games don't count towards the answer percentages.";
  }
  if (!run.ticket) {
    return "Offline games don't count towards the answer percentages.";
  }
  if (run.custom) {
    return "Games from a pasted seed don't count towards the answer percentages.";
  }
  return "This run doesn't count towards the answer percentages.";
}

// The local record of a finished ranked Daily run, with the streak carried
// on from the day before (or started again): { day, score, tiers, streak,
// lastDay }.
function dailyRecord(runDay, score, reveals) {
  const previous = readStored(DAILY_STORAGE_KEY);
  let streak = 1;
  if (previous !== null && typeof previous === "object" && typeof previous.lastDay === "string") {
    const previousStreak = Number(previous.streak);
    let dayBefore = "";
    try {
      dayBefore = dayOf(dayWindow(runDay).start - 1);
    } catch {
      dayBefore = "";
    }
    if (previous.lastDay === runDay && previousStreak >= 1) {
      streak = previousStreak;
    } else if (previous.lastDay === dayBefore && previousStreak >= 1) {
      streak = previousStreak + 1;
    }
  }
  return { day: runDay, score: score, tiers: reveals.map(revealMark), streak: streak, lastDay: runDay };
}

// Fills one row's "Other answers" (or, for a miss, "Right answers") from
// the reveal's answer ids and the kind's names.
function fillMoreAnswers(body, reveal, names) {
  const commonNames = namesOf(reveal.commonIds, names);
  const rarerNames = namesOf(reveal.rarerIds, names);
  const exampleNames = namesOf(reveal.exampleIds, names);
  const lines = [];
  if (commonNames.length > 0) {
    lines.push(`<p><strong>Most common:</strong> ${escapeHtml(commonNames.join(", "))}</p>`);
  }
  if (rarerNames.length > 0) {
    lines.push(`<p><strong>Rarer picks:</strong> ${escapeHtml(rarerNames.join(", "))}</p>`);
  }
  if (exampleNames.length > 0) {
    lines.push(`<p><strong>Also right:</strong> ${escapeHtml(exampleNames.join(", "))}</p>`);
  }
  if (Number(reveal.validCount) > 0) {
    let answerWord = "answers";
    if (Number(reveal.validCount) === 1) {
      answerWord = "answer";
    }
    lines.push(`<p class="muted">${formatNumber(reveal.validCount)} right ${answerWord} in all.</p>`);
  }
  if (lines.length === 0) {
    lines.push(`<p class="muted">No other answers to show.</p>`);
  }
  body.innerHTML = lines.join("");
}

// Fills each row's "Other answers" (or, for a miss, "Right answers") when it
// is opened, from the names of the prompt's kind. isStillShowing() says
// whether the page is still on screen (a late answer is then dropped).
function bindOtherAnswers(element, run, reveals, isStillShowing) {
  for (const disclosure of element.querySelectorAll("[data-dn-more]")) {
    const turnIndex = Number(disclosure.getAttribute("data-dn-more"));
    const reveal = reveals[turnIndex];
    const view = runPromptView(run, turnIndex);
    const body = disclosure.querySelector(".dn-more-body");
    let kind = "curated";
    if (view !== null && view.kind) {
      kind = view.kind;
    }
    Promise.resolve()
      .then(() => {
        return loadKindEntries(kind);
      })
      .then((entries) => {
        return idIndex(entries);
      })
      .catch(() => {
        return new Map();
      })
      .then((names) => {
        if (isStillShowing() && reveal) {
          fillMoreAnswers(body, reveal, names);
        }
      });
  }
}

// Optional host.js hook: wires the score page's own parts after it is drawn:
// whether an Unlimited run counted toward the percentages (the finish's
// counting), the ranked Daily's "further than" line and live "Now" counts
// from POST /api/destinillion/stats, each row's other answers, Share my
// score (a short link to this flight log), See the whole route (the 3D
// overview dialog), the streak and the "Next set in ..." line for Daily, remembering
// today's Daily run, and hiding the replay and seed buttons for today's
// Daily set until the next reset (today's set must not leak). Returns
// { destroy }.
export function bindSummary(element, run, result) {
  const reveals = runReveals(run);
  let isAlive = true;
  const isDaily = Boolean(run.definition && run.definition.daily);
  const today = dayOf(Date.now());
  // The run's day: start.js names it for a Daily run; the context has it too.
  const runDay = runDayOf(run);
  let distance = totalDistanceOf(reveals);
  if (result && Number.isFinite(Number(result.score))) {
    distance = Number(result.score);
  }
  // What the page says about whether an Unlimited run is in the answer counts.
  const countNote = element.querySelector(".dn-count-note");
  if (countNote) {
    const noteText = countNoteText(run, result);
    countNote.textContent = noteText;
    countNote.hidden = noteText === "";
  }

  // Share my score: a short link to this flight log (js/engine/share.js),
  // through the share sheet where the browser has one, else copied. The
  // button waits while the link is being made.
  const shareButton = element.querySelector("[data-dn-share]");
  if (shareButton) {
    shareButton.addEventListener("click", async () => {
      shareButton.disabled = true;
      try {
        await shareScoreLink({ run, result });
      } finally {
        if (isAlive) {
          shareButton.disabled = false;
        }
      }
    });
  }

  // See the whole route: a dialog with the 3D overview of every planet and
  // each flight. The game's own 3D view draws it, back from the hangar; only
  // when that is gone (a while ago, a phone that hid the page) is a small one
  // made, for the map alone.
  const overviewButton = element.querySelector("[data-dn-overview]");
  const overviewDialog = element.querySelector(".dn-overview-dialog");
  let overviewShip = null;
  // Counts the openings, so a map that loads after the dialog closed is
  // put away instead of shown.
  let overviewOpening = 0;
  if (overviewButton && overviewDialog) {
    const overviewBox = overviewDialog.querySelector(".dn-overview-scene");
    const overviewNote = overviewDialog.querySelector(".dn-overview-note");
    const overviewLegs = legsOf(reveals);

    // Puts a 3D view in the dialog's box: the one that waits, or a new one.
    function placeOverviewShip() {
      overviewShip = takeShip();
      if (overviewShip !== null) {
        overviewShip.element.setAttribute("aria-hidden", "true");
        overviewBox.append(overviewShip.element);
        wakeShip(overviewShip, { distance, isReduced: true });
        return;
      }
      const sceneElement = document.createElement("div");
      sceneElement.className = "dn-scene";
      sceneElement.setAttribute("aria-hidden", "true");
      overviewBox.append(sceneElement);
      overviewShip = openShip(sceneElement, { className: wantedClass(), startDistance: distance, isReduced: true, isOverviewOnly: true });
    }

    // Puts the map away and says why there is none.
    function giveUpOverview() {
      closeOverviewShip();
      overviewNote.textContent = "Your browser can't draw the 3D map, but the route bar above shows every flight.";
    }

    // Opens the dialog, then draws the map in it.
    overviewButton.addEventListener("click", async () => {
      if (overviewDialog.open) {
        return;
      }
      overviewDialog.showModal();
      overviewOpening = overviewOpening + 1;
      const thisOpening = overviewOpening;
      overviewNote.textContent = "Loading the map…";
      try {
        placeOverviewShip();
        connectShip(overviewShip, {
          onViewChange: (isWebGl) => {
            if (!isWebGl) {
              giveUpOverview();
            }
          },
        });
        const view = await overviewShip.viewPromise;
        if (thisOpening !== overviewOpening) {
          return;
        }
        if (view === null || !view.isWebGl()) {
          giveUpOverview();
          return;
        }
        await view.showOverview(overviewLegs, distance);
        if (thisOpening === overviewOpening) {
          overviewNote.textContent = "";
        }
      } catch (error) {
        console.warn("[destinillion] the route map could not open", error);
        overviewNote.textContent = "The map couldn't load this time, but the route bar above shows every flight.";
      }
    });

    // Puts the map away when the dialog closes (Close, Escape or the backdrop)
    // and hands focus back to the button.
    overviewDialog.addEventListener("close", () => {
      closeOverviewShip();
      overviewNote.textContent = "";
      overviewButton.focus();
    });
    overviewDialog.querySelector("[data-dn-overview-close]").addEventListener("click", () => {
      overviewDialog.close();
    });
    // A click on the dark backdrop (the dialog element itself) closes it too.
    overviewDialog.addEventListener("click", (event) => {
      if (event.target === overviewDialog) {
        overviewDialog.close();
      }
    });
  }

  // Sends the map's 3D view back to the hangar (which frees a map-only one).
  function closeOverviewShip() {
    overviewOpening = overviewOpening + 1;
    if (overviewShip !== null) {
      parkShip(overviewShip);
      overviewShip = null;
    }
  }

  // Each row's other answers, from the names of the prompt's kind.
  bindOtherAnswers(element, run, reveals, () => {
    return isAlive;
  });

  // Today's Daily set stays secret until the reset: no replay, no seed.
  if (isDaily && runDay !== null && runDay >= today) {
    for (const selector of ["[data-replay]", "[data-share]", "[data-seed]"]) {
      const button = element.querySelector(selector);
      if (button) {
        button.hidden = true;
      }
    }
    const actions = element.querySelector(".play-actions");
    if (actions && !element.querySelector(".dn-locked-note")) {
      actions.insertAdjacentHTML("afterend", `<p class="muted dn-locked-note">You can share the replay and the seed after the 17:00 UTC reset, so nobody sees today's set early. Share my score works now, and it keeps the prompts and answers hidden until then.</p>`);
    }
  }

  // Remember a finished, ranked Daily run for the start page, with the
  // local streak, and show the streak.
  if (isDaily && run.ticket && !run.custom && runDay !== null && result) {
    const record = dailyRecord(runDay, distance, reveals);
    writeStored(DAILY_STORAGE_KEY, record);
    const streakLine = element.querySelector(".dn-streak-line");
    const streak = streakText(record);
    if (streakLine && streak !== "") {
      streakLine.textContent = `You've played the Daily ${streak}.`;
      streakLine.hidden = false;
    }
  }

  // The time to the next set, kept fresh.
  let nextSetTimer = null;
  const nextSetElement = element.querySelector(".dn-next-set-time");
  if (nextSetElement) {
    nextSetTimer = setInterval(() => {
      nextSetElement.textContent = timeToNextSet();
    }, 30000);
  }

  // Live counts and the "further than" line, for a ranked Daily run only:
  // Unlimited sets are scored from the data guess alone, so counts would
  // only confuse there. The server works the answers out from the run's
  // stored log, so none are sent.
  if (isCountedDaily(run) && reveals.length > 0) {
    call("POST", "/api/destinillion/stats", { game_id: run.ticket.game_id, client_key: clientKey() }, { timeout: 10000 })
      .then((data) => {
        if (!isAlive || !data) {
          return;
        }
        const further = furtherText(data.run);
        const furtherElement = element.querySelector(".dn-further");
        if (furtherElement && further !== "") {
          furtherElement.textContent = further;
          furtherElement.hidden = false;
        }
        if (!Array.isArray(data.prompts)) {
          return;
        }
        let rarityIndex = 0;
        reveals.forEach((reveal, turnIndex) => {
          if (!reveal || reveal.isBonus) {
            return;
          }
          const stat = data.prompts[rarityIndex];
          rarityIndex += 1;
          if (!stat) {
            return;
          }
          const text = nowPlayersText(stat, reveal);
          const cell = element.querySelector(`[data-dn-players="${turnIndex}"] .dn-scored-cell`);
          if (text !== null && cell && !cell.querySelector(".dn-now")) {
            const nowLine = document.createElement("span");
            nowLine.className = "dn-now muted";
            nowLine.textContent = text;
            cell.append(nowLine);
          }
        });
      })
      .catch(() => {
        // The frozen share stays; "Now" and "further" are only extras.
      });
  }

  return {
    destroy() {
      isAlive = false;
      closeOverviewShip();
      if (nextSetTimer !== null) {
        clearInterval(nextSetTimer);
      }
    },
  };
}

// ---------------------------------------------------------------------------
// The flight log behind a shared score link (js/engine/score-view.js)
// ---------------------------------------------------------------------------

// A run-like object for the page GET /api/score gave for a Destinillion
// score link, so summaryHtml can draw it as it draws a finished run. The
// context is the client's one (no prompts), and the turns carry the
// reveal, the prompt and the ending of each prompt. The server leaves out
// the prompt and answer fields while the Daily set is held back, so those
// reveals simply have none.
function sharedRunOf(page) {
  const reveals = [];
  const prompts = [];
  const endings = [];
  page.turns.forEach((turn, index) => {
    reveals.push({
      index: index,
      total: page.total,
      isBonus: turn.isBonus,
      isRight: turn.isRight,
      tier: turn.tier,
      tierLabel: turn.tierLabel,
      distance: turn.distance,
      base: turn.distance,
      answer: turn.answer,
      shareBasisPoints: turn.shareBasisPoints,
      count: turn.count,
      players: turn.players,
      validCount: turn.validCount,
      commonIds: turn.commonIds,
      rarerIds: turn.rarerIds,
      exampleIds: turn.exampleIds,
      rightAnswer: turn.rightAnswer,
      explanation: turn.explanation,
    });
    if (typeof turn.prompt === "string" && turn.prompt !== "") {
      prompts.push({ text: turn.prompt, kind: turn.kind });
    } else {
      prompts.push(null);
    }
    if (typeof turn.ending === "string") {
      endings.push(turn.ending);
    } else {
      endings.push(undefined);
    }
  });
  let seed = null;
  if (typeof page.set === "string") {
    seed = parseSeed(page.set);
  }
  return {
    definition: getGame(page.game),
    context: { v: 1, m: page.mode, d: page.day, n: page.total },
    seed: seed,
    ticket: null,
    custom: true,
    party: false,
    destinillion: { reveals: reveals, prompts: prompts, endings: endings },
  };
}

// The flight log for a shared score link's page (the reply of GET
// /api/score for a "flight" score): the same table as the player's own, as
// "Flight log", with the prompts and answers replaced by a note while the
// server still holds them back (page.isHidden).
export function sharedSummaryHtml(page) {
  return summaryHtml(sharedRunOf(page), { isShared: true, isHidden: page.isHidden, isChecked: page.checked, revealsAt: page.revealsAt });
}

// Wires a drawn shared flight log: each row's other answers, and, while the
// answers are held back, the countdown (every 30 seconds). Once the reset
// has passed the note offers a button that calls onReveal(), which loads the
// page again. Returns { destroy }.
export function bindSharedSummary(element, page, { onReveal }) {
  let isAlive = true;
  let countdownTimer = null;
  const run = sharedRunOf(page);
  if (!page.isHidden) {
    bindOtherAnswers(element, run, runReveals(run), () => {
      return isAlive;
    });
  } else {
    const noteElement = element.querySelector(".dn-hidden-note");
    const revealTime = Date.parse(page.revealsAt);
    // Redraws the time left, or once the reset has come offers the button.
    const paintCountdown = () => {
      if (!noteElement || !Number.isFinite(revealTime)) {
        return;
      }
      if (Date.now() < revealTime) {
        const timeElement = noteElement.querySelector(".dn-hidden-time");
        if (timeElement) {
          timeElement.textContent = formatSpan(revealTime - Date.now());
        }
        return;
      }
      clearInterval(countdownTimer);
      countdownTimer = null;
      noteElement.innerHTML = `The reset's been. <button class="dn-text-button" type="button" data-dn-reveal>See the answers</button>`;
      noteElement.querySelector("[data-dn-reveal]").addEventListener("click", () => {
        onReveal();
      });
    };
    countdownTimer = setInterval(paintCountdown, 30000);
    paintCountdown();
  }
  return {
    destroy() {
      isAlive = false;
      if (countdownTimer !== null) {
        clearInterval(countdownTimer);
      }
    },
  };
}
