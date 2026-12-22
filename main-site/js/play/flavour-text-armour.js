// Flavour Text [Armour]'s play screen: the same screen as Flavour Text
// [Weapons] (js/play/flavour-text.js), built for the armour game's parts,
// with its own "How to play" text. See js/play/host.js.

import { makePlayScreen, makeSummaryHtml } from "./flavour-text.js";
import { PART_LABELS, WEIGHTS, armourConfig } from "../games/flavour-text-armour.js";
import { QUICK_POINT, rulesSectionsHtml } from "./rules-html.js";

// The "How to play" text for the armour game.
export function rulesHtml() {
  return rulesSectionsHtml([
    {
      points: [
        "You get one line of lore. Which piece of armour is it from?",
        "Answer one part or all of them, then press <strong>Lock in</strong>.",
        "<strong>Wrong picks never cost you points</strong>, so have a guess.",
        "Watch out for the names. The wrong ones are there to trick you.",
      ],
    },
    {
      title: "What you're guessing",
      points: [
        `<strong>${PART_LABELS.name}</strong>: ${WEIGHTS.name} points`,
        `<strong>${PART_LABELS.look}</strong>: ${WEIGHTS.look} points`,
        `<strong>${PART_LABELS.class}</strong>: Titan, Hunter or Warlock, ${WEIGHTS.class} points`,
        `<strong>${PART_LABELS.slot}</strong>: helmet, arms and so on, ${WEIGHTS.slot} points`,
        `<strong>${PART_LABELS.rarity}</strong>: Legendary or Exotic, ${WEIGHTS.rarity} points`,
      ],
    },
    {
      title: "Points",
      points: [QUICK_POINT, "There are ten lines, and the later ones are worth more."],
    },
  ]);
}

export const summaryHtml = makeSummaryHtml(armourConfig, "Armour");
export const play = makePlayScreen(armourConfig);
