// Says on the document that a game is starting, so music left playing from
// another one stops (js/play/destinillion.js). js/play/host.js and
// js/fishing/screen.js say it.

export const GAME_START_EVENT = "dct:game-start";

// Tells whoever listens that a game starts now.
export function announceGameStart() {
  document.dispatchEvent(new CustomEvent(GAME_START_EVENT));
}
