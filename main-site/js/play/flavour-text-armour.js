// Flavour Text [Armour]'s play screen: the same screen as Flavour Text
// [Weapons] (js/play/flavour-text.js), built for the armour game's parts,
// with its own "How to play" text. See js/play/host.js.

import { makePlayScreen, makeSummaryHtml } from "./flavour-text.js";
import { PART_LABELS, WEIGHTS, armourConfig } from "../games/flavour-text-armour.js";

// The "How to play" text for the armour game.
export function rulesHtml(definition) {
  const targetSeconds = Math.round(definition.turnTargetMilliseconds / 1000);
  return `
    <p>You get one line of flavour text, the lore printed under a piece of armour's name. Work out which piece it belongs to.</p>
    <ul class="play-list">
      <li><strong>${PART_LABELS.name}</strong>: pick it from four names (${WEIGHTS.name} points).</li>
      <li><strong>${PART_LABELS.look}</strong>: pick it from four pictures (${WEIGHTS.look}).</li>
      <li><strong>${PART_LABELS.class}</strong>: Titan, Hunter or Warlock (${WEIGHTS.class}).</li>
      <li><strong>${PART_LABELS.slot}</strong>: Helmet, Gauntlets, Chest Armour, Leg Armour or Class Item (${WEIGHTS.slot}).</li>
      <li><strong>${PART_LABELS.rarity}</strong>: Legendary or Exotic (${WEIGHTS.rarity}).</li>
    </ul>
    <p>Answer at least one part to lock in a line. <strong>Fill in as many as you like: a wrong pick never costs you points.</strong> You only gain points for the parts you get right. When a part isn't asked, its points go to the others, so a perfect line is always worth 1000.</p>
    <p>Watch out: the wrong names are sound-alikes, pieces whose names or lore echo the line.</p>
    <p>There is no time limit. Your speed bonus starts at ×1.5 and drains to ×1.0 by ${targetSeconds} seconds, then slowly down to ×0.5. The clock stops while you read each answer. Later lines are worth more. Ten lines a game.</p>`;
}

export const summaryHtml = makeSummaryHtml(armourConfig, "Armour");
export const play = makePlayScreen(armourConfig);
