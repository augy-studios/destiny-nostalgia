// Inline SVG icons. No emoji anywhere in the UI. Every icon is 24x24, drawn
// with a 1.8 stroke in currentColor so it follows the text colour in all
// 14 theme combinations. Use them as data-icon="name" and call hydrateIcons().

// Wraps the drawing instructions of one icon in the shared <svg> element, so
// every icon has the same size, stroke and colour behaviour.
const svg = (shapeMarkup) => {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${shapeMarkup}</svg>`;
};

// Every icon, by name. Each value is a ready-to-insert SVG string.
export const icons = {
  // sun, moon, close and clock are the theme doc's own paths.
  sun: svg(`<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/>`),
  moon: svg(`<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>`),
  close: svg(`<path d="M18 6 6 18M6 6l12 12"/>`),
  clock: svg(`<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>`),

  // Navigation and views.
  home: svg(`<path d="M4 11.5 12 4.5l8 7"/><path d="M6 10v9.5h12V10"/><path d="M10 19.5V14h4v5.5"/>`),
  book: svg(`<path d="M5 4.5h10.5A2.5 2.5 0 0 1 18 7v13H7.5A2.5 2.5 0 0 1 5 17.5V4.5Z"/><path d="M5 17.5A2.5 2.5 0 0 1 7.5 15H18"/><path d="M9 8.5h5"/>`),
  bookOpen: svg(`<path d="M12 6.5C10.3 5.1 7.8 4.5 3.5 4.5v13c4.3 0 6.8.6 8.5 2 1.7-1.4 4.2-2 8.5-2v-13c-4.3 0-6.8.6-8.5 2Z"/><path d="M12 6.5v13"/>`),
  // A page with lines on it and a sparkle where its corner would be.
  patchNotes: svg(`<path d="M12.5 4H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-6"/><path d="M8.5 12h4.5M8.5 16h6"/><path d="M18 2.5c.4 2.6 1.4 3.6 4 4-2.6.4-3.6 1.4-4 4-.4-2.6-1.4-3.6-4-4 2.6-.4 3.6-1.4 4-4Z"/>`),
  trophy: svg(`<path d="M8 4h8v5a4 4 0 0 1-8 0V4Z"/><path d="M8 6H5.5A1.5 1.5 0 0 0 4 7.5 3.5 3.5 0 0 0 7.5 11H8M16 6h2.5A1.5 1.5 0 0 1 20 7.5a3.5 3.5 0 0 1-3.5 3.5H16"/><path d="M12 13v4M8.5 20h7M10 17h4"/>`),
  users: svg(`<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M15.5 5.3a3.5 3.5 0 0 1 0 6.4M17.5 14a6.5 6.5 0 0 1 4 6"/>`),
  user: svg(`<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>`),
  settings: svg(`<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>`),

  // Chevrons.
  chevronRight: svg(`<path d="m9 5 7 7-7 7"/>`),
  chevronLeft: svg(`<path d="m15 5-7 7 7 7"/>`),
  chevronDown: svg(`<path d="m5 9 7 7 7-7"/>`),
  chevronUp: svg(`<path d="m5 15 7-7 7 7"/>`),

  // Playback and replay.
  play: svg(`<path d="M7 4.5v15l12-7.5-12-7.5Z"/>`),
  pause: svg(`<path d="M8 5v14M16 5v14"/>`),
  stepBack: svg(`<path d="M6 5v14"/><path d="M19 5.5v13L9 12l10-6.5Z"/>`),
  stepForward: svg(`<path d="M18 5v14"/><path d="M5 5.5v13L15 12 5 5.5Z"/>`),
  replay: svg(`<path d="M20 12a8 8 0 1 1-2.6-5.9L20 8.5"/><path d="M20 4v4.5h-4.5"/>`),
  undo: svg(`<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>`),
  refresh: svg(`<path d="M20 11a8 8 0 0 0-14.3-4.3L4 8.5"/><path d="M4 4v4.5h4.5"/><path d="M4 13a8 8 0 0 0 14.3 4.3L20 15.5"/><path d="M20 20v-4.5h-4.5"/>`),

  // Sharing and links.
  share: svg(`<circle cx="6" cy="12" r="2.5"/><circle cx="17.5" cy="6" r="2.5"/><circle cx="17.5" cy="18" r="2.5"/><path d="m8.2 10.8 7.1-3.6M8.2 13.2l7.1 3.6"/>`),
  copy: svg(`<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>`),
  link: svg(`<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>`),
  qr: svg(`<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2.5v2.5H14zM19 14v.01M14 19.5v.01M17 19.5H20V17"/>`),
  externalLink: svg(`<path d="M14 4.5h5.5V10"/><path d="m19.5 4.5-8 8"/><path d="M17.5 14v4a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h4"/>`),

  // Actions.
  search: svg(`<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>`),
  plus: svg(`<path d="M12 5v14M5 12h14"/>`),
  edit: svg(`<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>`),
  trash: svg(`<path d="M4.5 7h15"/><path d="M9.5 7V4.5h5V7"/><path d="M6.5 7l.8 12.2a1.5 1.5 0 0 0 1.5 1.3h6.4a1.5 1.5 0 0 0 1.5-1.3L17.5 7"/><path d="M10 11v5M14 11v5"/>`),
  check: svg(`<path d="m5 12.5 4.5 4.5L19 7.5"/>`),
  x: svg(`<path d="M18 6 6 18M6 6l12 12"/>`),
  upload: svg(`<path d="M12 16V4.5"/><path d="m7.5 9 4.5-4.5L16.5 9"/><path d="M5 15v3.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V15"/>`),
  image: svg(`<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="9" cy="10" r="1.7"/><path d="m4 17 5-4.5 3.5 3L15.5 13l4.5 4.5"/>`),
  chat: svg(`<path d="M20.5 11.5c0 4.1-3.8 7.5-8.5 7.5-1 0-2-.2-2.9-.4L4.5 20.5l1.2-3.6a7 7 0 0 1-2.2-5.4C3.5 7.4 7.3 4 12 4s8.5 3.4 8.5 7.5Z"/><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01"/>`),
  send: svg(`<path d="M20.5 3.5 10.5 13.5"/><path d="m20.5 3.5-6 17-4-7-7-4 17-6Z"/>`),
  pin: svg(`<path d="M12 21s-6.5-5.7-6.5-11a6.5 6.5 0 0 1 13 0c0 5.3-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.5"/>`),
  camera: svg(`<path d="M3.5 8.5A1.5 1.5 0 0 1 5 7h2.5L9 4.5h6L16.5 7H19a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5Z"/><circle cx="12" cy="12.5" r="3.5"/>`),
  expand: svg(`<path d="M4.5 9.5v-5h5M14.5 4.5h5v5M19.5 14.5v5h-5M9.5 19.5h-5v-5"/>`),
  shrink: svg(`<path d="M9.5 4.5v5h-5M19.5 9.5h-5v-5M14.5 19.5v-5h5M4.5 14.5h5v5"/>`),
  filter: svg(`<path d="M4 5.5h16l-6.2 7.2v5.3l-3.6 1.8v-7.1L4 5.5Z"/>`),
  list: svg(`<path d="M9 6.5h11M9 12h11M9 17.5h11"/><path d="M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01"/>`),
  grid: svg(`<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>`),
  eye: svg(`<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>`),
  eyeOff: svg(`<path d="M9.9 5.8A9.7 9.7 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-3 3.8"/><path d="M6.4 7.3A16 16 0 0 0 2.5 12S6 18.5 12 18.5a9.5 9.5 0 0 0 3.7-.8"/><path d="M9.9 9.9a2.8 2.8 0 0 0 4 4"/><path d="m4 4 16 16"/>`),

  // Account.
  shield: svg(`<path d="M12 3.5 5 6v5.5c0 4.3 2.9 7.6 7 9 4.1-1.4 7-4.7 7-9V6l-7-2.5Z"/><path d="m9 12 2.2 2.2L15.5 10"/>`),
  logout: svg(`<path d="M10 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H10"/><path d="M15 8l4 4-4 4M19 12H9.5"/>`),
  login: svg(`<path d="M14 4.5h3.5a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H14"/><path d="M9.5 8l-4 4 4 4M5.5 12H15"/>`),

  // Status.
  wifi: svg(`<path d="M2.5 9a14 14 0 0 1 19 0"/><path d="M5.7 12.4a9.5 9.5 0 0 1 12.6 0"/><path d="M9 15.7a5 5 0 0 1 6 0"/><path d="M12 19h.01"/>`),
  wifiOff: svg(`<path d="M2.5 9a14 14 0 0 1 4.2-2.7M10 5.2a14 14 0 0 1 11.5 3.8"/><path d="M5.7 12.4a9.5 9.5 0 0 1 3.2-1.9M14 10.1a9.5 9.5 0 0 1 4.3 2.3"/><path d="M9 15.7a5 5 0 0 1 6 0"/><path d="M12 19h.01"/><path d="m3.5 3.5 17 17"/>`),
  info: svg(`<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><path d="M12 7.6h.01"/>`),
  alert: svg(`<path d="M12 3.8 2.8 19.5h18.4L12 3.8Z"/><path d="M12 10v4.5"/><path d="M12 17.2h.01"/>`),
  heartFilled: `<svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true" focusable="false"><path d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.7 3 5.5 6.2 5.5c2 0 3.3 1.1 4.1 2.3.5.7 1.1.7 1.6 0 .8-1.2 2.1-2.3 4.1-2.3 3.2 0 5 3.2 3.7 6.3C19.5 16.4 12 21 12 21Z"/></svg>`,

  // Game and trivia vocabulary.
  seed: svg(`<path d="M12 20.5v-8"/><path d="M12 12.5C12 8.5 9 6 5 6c0 4 2.5 6.5 7 6.5Z"/><path d="M12 15c0-3.2 2.3-5.5 6-5.5 0 3.3-2.3 5.5-6 5.5Z"/>`),
  timer: svg(`<circle cx="12" cy="13.5" r="7"/><path d="M12 10v3.8l2.3 1.7"/><path d="M9.5 3.5h5M12 3.5v3"/>`),
  volume: svg(`<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4v-5Z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.7 7.7 0 0 1 0 11"/>`),
  music: svg(`<path d="M9 17.5V5.5l10-2v12"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15.5" r="2.5"/>`),
  musicOff: svg(`<path d="M9 17.5V9M9 5.5l10-2v9"/><circle cx="6.5" cy="17.5" r="2.5"/><path d="m4 4 16 16"/>`),
  volumeOff: svg(`<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4v-5Z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>`),
  galaxy: svg(`<circle cx="12" cy="12" r="1.7"/><path d="M12 7.4c4.2-1.3 7.9 1.3 7.9 4.9 0 3.2-2.5 5.9-5.7 7"/><path d="M12 16.6c-4.2 1.3-7.9-1.3-7.9-4.9 0-3.2 2.5-5.9 5.7-7"/>`),
  star: svg(`<path d="m12 3.8 2.6 5.4 5.9.8-4.3 4.1 1.1 5.9L12 17.2l-5.3 2.8 1.1-5.9L3.5 10l5.9-.8L12 3.8Z"/>`),
  flag: svg(`<path d="M5 21V4"/><path d="M5 4.5h11l-2 4 2 4H5"/>`),
  gamepad: svg(`<path d="M7.5 8h9a4.5 4.5 0 0 1 4.4 5.5l-.8 3.5a2.3 2.3 0 0 1-3.9 1L14.5 16h-5l-1.7 2a2.3 2.3 0 0 1-3.9-1l-.8-3.5A4.5 4.5 0 0 1 7.5 8Z"/><path d="M8 11v3M6.5 12.5h3"/><path d="M15.5 12h.01M17.5 13.5h.01"/>`),
  crown: svg(`<path d="m3.5 8 4.3 4.2L12 5.5l4.2 6.7L20.5 8l-1.8 10.5H5.3L3.5 8Z"/><path d="M5.5 21h13"/>`),
  // A sight for weapons and a plain shield for armour (the search
  // suggestions' stand-ins when a Bungie icon cannot load).
  crosshair: svg(`<circle cx="12" cy="12" r="7.5"/><path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5"/><path d="M12 12h.01"/>`),
  armour: svg(`<path d="M12 3.5 5 6v5.5c0 4.3 2.9 7.6 7 9 4.1-1.4 7-4.7 7-9V6l-7-2.5Z"/><path d="M12 7.5v9"/>`),

  // The brand glyph: a small ghost, the Destiny companion.
  ghost: svg(`<path d="M12 3.5 17.5 7v7L12 20.5 6.5 14V7L12 3.5Z"/><circle cx="12" cy="11" r="2.3"/><path d="M12 3.5v2.5M17.5 7l-2 1.3M6.5 7l2 1.3"/>`),
};

// Returns the SVG markup for the named icon, or an empty string when there
// is no icon with that name.
export function icon(name) {
  const iconMarkup = icons[name];
  if (!iconMarkup) {
    return "";
  }
  return iconMarkup;
}
