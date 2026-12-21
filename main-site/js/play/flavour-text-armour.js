// Flavour Text [Armour]'s play screen: the same screen as Flavour Text
// [Weapons] (js/play/flavour-text.js), built for the armour game's parts,
// with its own "How to play" text. See js/play/host.js.

import { makePlayScreen, makeSummaryHtml } from "./flavour-text.js";
import { PART_LABELS, WEIGHTS, armourConfig } from "../games/flavour-text-armour.js";

// The "How to play" text for the armour game.
export function rulesHtml(definition) {
  const targetSeconds = Math.round(definition.turnTargetMilliseconds / 1000);
  return `
    <p>You'll get one line of flavour text, the bit of lore printed under a piece of armour's name. Your job is to work out which piece it came from.</p>
    <ul class="play-list">
      <li><strong>${PART_LABELS.name}</strong>: which of four names is it? (${WEIGHTS.name} points)</li>
      <li><strong>${PART_LABELS.look}</strong>: which of four pictures is it? (${WEIGHTS.look})</li>
      <li><strong>${PART_LABELS.class}</strong>: is it for a Titan, Hunter or Warlock? (${WEIGHTS.class})</li>
      <li><strong>${PART_LABELS.slot}</strong>: is it a helmet, gauntlets, chest armour, leg armour or a class item? (${WEIGHTS.slot})</li>
      <li><strong>${PART_LABELS.rarity}</strong>: is it Legendary or Exotic? (${WEIGHTS.rarity})</li>
    </ul>
    <p>Answer at least one of these to lock in a line. After that, have a go at as many as you like, because <strong>a wrong pick never loses you points</strong>. You just don't get anything for it. If a piece has no question for one part, those points are shared out among the rest, so a perfect line is always worth 1,000.</p>
    <p>Be careful with the names. The wrong ones are picked to look alike, pieces whose names or lore sound like the line.</p>
    <p>There's no time limit, but being quick pays off. Your speed bonus starts at ×1.5 and drops to ×1.0 by ${targetSeconds} seconds, then slowly sinks to ×0.5. The clock pauses while you're reading each answer. Each line is worth a bit more than the one before, and there are ten in a game.</p>`;
}

export const summaryHtml = makeSummaryHtml(armourConfig, "Armour");
export const play = makePlayScreen(armourConfig);
