// The drawn pictures of Solve the Riddle, as SVG: the fifteen symbols on their shield-shaped
// tiles, the small dial that shows which way a lens looks, and the map of the whole floor. The
// symbols are our own drawings of the ones on the wheels; the 3D room paints them on its wheels
// too. The map follows the plan players drew of the real room.
//
// Every picture is decorative: the words beside it say the same.

import { NODES, ROOMS } from "../games/solve-the-riddle-map.js";
import { aimOf, nodeMark, WALLS, WHEEL_PLACES } from "./solve-the-riddle-plan.js";

// The outline of a tile, 64 by 64.
export const TILE_PATH = "M4 13C15 12 20 3 32 3S49 12 60 13V51C49 52 44 61 32 61S15 52 4 51Z";

// The bent rays of Darkness.
function bentRays() {
  let html = "";
  for (let ray = 0; ray < 18; ray += 1) {
    html += `<path d="M32 19C35 12 34 5 40 -4" transform="rotate(${ray * 20} 32 32)"/>`;
  }
  return html;
}

// The many-coloured rays of Light, thin at the disc and wide at the rim.
function brightRays() {
  const colours = ["#e8b23a", "#6fa7c9", "#c14a36", "#f6e6a0", "#8a6fb0", "#d98a2e", "#87b8a0"];
  let html = "";
  for (let ray = 0; ray < 20; ray += 1) {
    html += `<path d="M31 20L29.4 -8H34.6L33 20Z" fill="${colours[ray % colours.length]}" transform="rotate(${ray * 18} 32 32)"/>`;
  }
  return html;
}

const PERSON = "M32 22c4 0 6 3 6 6s-2 5-3 6c5 1 8 3 9 8l2 22H18l2-22c1-5 4-7 9-8-1-1-3-3-3-6s2-6 6-6z";

const SYMBOLS = {
  darkness: `<path fill="#121214" d="M0 0h64v64H0z"/><g fill="none" stroke="#f3efe6" stroke-width="2.4">${bentRays()}</g><circle cx="32" cy="32" r="12" fill="#2a2a2f"/>`,
  drink: '<path fill="#4c4a40" d="M0 0h64v64H0z"/><path fill="#6d6a55" d="M32 26L-4 64h72z"/><path fill="#e0a13c" d="M8 12h48L44 24H20z"/><path fill="#5b86d8" d="M20 10h24l-7 16H27z"/><path fill="#f4efe2" d="M27 26h10v7l6 3c5 3 11 3 17 1v4c-6 3-12 3-17 1l2 22H19l2-22c-5 2-11 2-17-1v-4c6 2 12 2 17-1l6-3z"/><path fill="#d9702c" d="M9 34l4-8 4 8z"/><circle cx="51" cy="31" r="3.4" fill="#d9a22c"/>',
  enter: '<path fill="#18181b" d="M0 0h64v64H0z"/><path fill="#77777a" d="M0 47h64v17H0z"/><path fill="#f2eee4" d="M26 8h12l7 40H19z"/><path fill="#7fae86" d="M32 21l8 27H24z"/><path fill="#b8262a" d="M22 48h20a10 9 0 0 1-20 0z"/>',
  give: '<path fill="#efe9dd" d="M0 0h64v24H0z"/><path fill="#a9a6a2" d="M0 24h64v40H0z"/><path fill="#b22a28" d="M4 9h17c6 4 6 10 4 14v15h-3V26h-3v17h-3V26h-3v12h-3V26H6zM60 9H43c-6 4-6 10-4 14v15h3V26h3v17h3V26h3v12h3V26h4z"/><path fill="#141416" d="M23 31h18L32 56z"/>',
  guardian: `<path fill="#4f86a8" d="M0 0h64v64H0z"/><path fill="#dff0f2" d="M32 5a34 27 0 0 1 32 26H0A34 27 0 0 1 32 5z"/><path fill="#a9d4ec" d="M32 12L66 58H-2z"/><path fill="#f3e4cf" d="M12 40h40l6 9H6z"/><path fill="#1f2a44" d="M32 22c3 0 5 2 5 5 0 2-1 4-2 5 6 1 9 3 11 8l9 11-2 2-11-9 2 20H20l2-20-11 9-2-2 9-11c2-5 5-7 11-8-1-1-2-3-2-5 0-3 2-5 5-5z"/><path fill="#1f2a44" d="M32 7l5 5-5 5-5-5z"/><circle cx="32" cy="12" r="1.7" fill="#dff0f2"/>`,
  hive: '<path fill="#1b1a1a" d="M0 0h64v64H0z"/><path fill="#7a6a45" d="M0 46c9 0 14 7 16 18H0zM64 46c-9 0-14 7-16 18h16z"/><path fill="none" stroke="#4a463c" stroke-width="2" d="M32 0v64M8 8c4 14 14 16 24 18 10-2 20-4 24-18M10 50c10-2 16-8 22-14 6 6 12 12 22 14"/><g fill="#8fc48e"><circle cx="32" cy="20" r="6"/><circle cx="18" cy="31" r="6"/><circle cx="46" cy="31" r="6"/></g>',
  kill: '<path fill="#17171a" d="M0 0h64v64H0z"/><path fill="none" stroke="#d8d4cc" stroke-width="1.5" d="M32 32L4 14M20 24L16 8M32 32L2 38M16 35L8 52M32 32l28-18M44 24l5-16M32 32l30 7M48 36l8 16M32 34L16 60M32 34l16 26M12 19L4 24M52 19l8 6"/><circle cx="32" cy="32" r="14" fill="#c22f2c"/><path fill="#f4efe4" d="M27 8h10l-2 16h-6zM30 46h4l-2 14z"/>',
  light: `<path fill="#f2eee2" d="M0 0h64v64H0z"/>${brightRays()}<circle cx="32" cy="32" r="14" fill="#1a1a1c"/><circle cx="32" cy="32" r="10.5" fill="#ffffff"/>`,
  pyramid: '<path fill="#e9e1cf" d="M0 0h64v64H0z"/><circle cx="32" cy="46" r="35" fill="#8b8f98"/><circle cx="32" cy="46" r="28" fill="#d98a35"/><path fill="#6e4632" d="M0 40h64v24H0z"/><path fill="#a63a24" d="M34 40h30v24H34z"/><path fill="#161416" d="M32 14l20 40H12z"/>',
  queen: '<path fill="#1d5a50" d="M0 0h64v64H0z"/><path fill="none" stroke="#2f7f6f" stroke-width="1.6" d="M2 20c12-8 20-8 30 0 10-8 18-8 30 0M2 46c12 8 20 8 30 0 10 8 18 8 30 0"/><path fill="#c9f2de" d="M32 58l-5-14-4-10-9-18 12 14 6 16 6-16 12-14-9 18-4 10zM12 26l11 12 5 12-9-8zM52 26L41 38l-5 12 9-8zM27 12l5 12 5-12-2 20h-6z"/>',
  stop: '<path fill="#2b2a2e" d="M0 0h64v64H0z"/><path stroke="#c9c2b6" stroke-width="1.6" d="M0 8l64 48M64 8L0 56"/><path fill="#d8492c" d="M15 16h34v32H15z"/>',
  traveler: '<path fill="#18233f" d="M0 0h64v64H0z"/><circle cx="32" cy="30" r="30" fill="#c98a4e"/><circle cx="32" cy="30" r="27" fill="#1a2036"/><path fill="#5b8fd0" d="M0 56a40 18 0 0 1 64 0v8H0z"/><circle cx="32" cy="29" r="20" fill="#e8ebe6"/><path fill="none" stroke="#b9c2bf" stroke-width="1.4" d="M18 24c8-5 18-6 26 0M20 36c8 4 16 4 25-1"/>',
  witness: '<path fill="#5a5f58" d="M0 0h64v64H0z"/><path fill="#d3a357" d="M8 8c10-9 38-9 48 0-3 8-9 9-15 9l-4 8H27l-4-8c-6 0-12-1-15-9z"/><path fill="#1c1a1c" d="M32 19c4 0 5 3 5 6l-1 4c7 2 9 6 11 12l7 5-2 4-9-4 3 18H18l3-18-9 4-2-4 7-5c2-6 4-10 11-12l-1-4c0-3 1-6 5-6z"/><path stroke="#d9d5c8" stroke-width="2.2" fill="none" d="M10 26v26M6 31h8M6 37h8"/><path fill="#d9d5c8" d="M52 30h5l2 12h-9z"/>',
  worm: '<path fill="#c2341f" d="M0 0h64v64H0z"/><circle cx="29" cy="22" r="10" fill="#e98a2c"/><path fill="#3a1a18" d="M22 38h26l4 14H26z"/><path fill="none" stroke="#f5efe2" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" d="M40 10C30 5 18 10 18 21s8 13 5 20 0 13 9 13 9-3 15-2 9-6 6-10-9-1-8-6"/><path fill="#f5efe2" d="M38 5l10 4-7 6zM9 36l4 6-4 6-4-6z"/>',
  worship: `<path fill="#ece6da" d="M0 0h64v64H0z"/><path fill="#5d8fc4" d="M0 0h64v18H0z"/><circle cx="32" cy="17" r="14" fill="#f8f5ec"/><path fill="#1b1a20" d="${PERSON}" transform="translate(0 -14)"/><path fill="#c9762e" d="M32 30c3 0 5 2 5 5l-1 4c9-1 15-7 21-13l3 3c-5 8-10 13-17 16l2 19H19l2-19c-7-3-12-8-17-16l3-3c6 6 12 12 21 13l-1-4c0-3 2-5 5-5z"/>`,
};

// A symbol as a whole SVG text of its own, `size` pixels wide, for painting on a canvas.
export function symbolSvg(symbol, size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64"><clipPath id="t"><path d="${TILE_PATH}"/></clipPath><g clip-path="url(#t)">${SYMBOLS[symbol]}</g></svg>`;
}

// The hidden sprite the panel's pictures come from. It goes on the page once.
export function spriteHtml() {
  const symbols = Object.keys(SYMBOLS).map((name) => {
    return `<symbol id="rd-${name}" viewBox="0 0 64 64"><g clip-path="url(#rd-tile)">${SYMBOLS[name]}</g><path d="${TILE_PATH}" fill="none" stroke="#b98a5e" stroke-width="2"/></symbol>`;
  }).join("");
  return `<svg class="rd-sprite" aria-hidden="true" focusable="false"><clipPath id="rd-tile"><path d="${TILE_PATH}"/></clipPath>${symbols}
    <symbol id="rd-missing" viewBox="0 0 64 64"><path d="${TILE_PATH}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-dasharray="6 5"/><text x="32" y="43" text-anchor="middle" font-size="30" font-weight="700" fill="currentColor">?</text></symbol></svg>`;
}

// One symbol's tile, or the empty frame for null.
export function symbolHtml(symbol, className = "") {
  let name = "missing";
  if (symbol !== null) {
    name = symbol;
  }
  return `<svg class="rd-symbol ${className}" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><use href="#rd-${name}"/></svg>`;
}

// The angle a lens looks at when it's turned to `turn`, in degrees: 0 is right, 90 down.
function angleOf(node, turn) {
  const [x, y] = aimOf(node, turn);
  return Math.round((Math.atan2(y - NODES[node].y, x - NODES[node].x) * 180) / Math.PI);
}

// A small dial: a tick for every way a lens can look, and an arrow the way it looks now.
export function dialHtml(node, turn, { hasLens }) {
  const ticks = NODES[node].exits.map((exit, index) => {
    let mark = '<path d="M46 32h12" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity="0.75"/>';
    if (exit === null) {
      mark = '<path d="M52 27v10" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity="0.75"/>';
    }
    return `<g transform="rotate(${angleOf(node, index)} 32 32)">${mark}</g>`;
  }).join("");
  let middle = '<circle cx="32" cy="32" r="13" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="5 4"/>';
  if (hasLens) {
    middle = '<circle cx="32" cy="32" r="13" fill="#e0a13c" stroke="#ffe7b0" stroke-width="3"/>';
  }
  return `<svg class="rd-dial" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${ticks}${middle}<path d="M32 28h17v-6l13 10-13 10v-6H32z" fill="#ffe08a" stroke="#1a1428" stroke-width="2" transform="rotate(${angleOf(node, turn)} 32 32)"/></svg>`;
}

/* The map. */

const NODE_RADIUS = 25;

// The padlock beside a lens that a light has locked, round 0, 0.
const PADLOCK = '<circle class="rd-lock-back" r="17"/><path class="rd-lock-bow" d="M-6 0V-4A6 6 0 0 1 6 -4V0"/><rect class="rd-lock-body" x="-9" y="-1" width="18" height="12" rx="2"/>';

// Where people and foes are drawn in each area, by area.
const PEOPLE_PLACES = [[985, 362], [872, 484], [1246, 448], [900, 172], [604, 560], [604, 226], [1366, 640], [1372, 226]];
const FOE_PLACES = [[985, 536], [757, 455], [1165, 600], [1074, 172], [604, 640], [604, 320], [1492, 668], [1372, 320]];

function line(from, to, className) {
  return `<path class="${className}" d="M${from[0]} ${from[1]}L${to[0]} ${to[1]}"/>`;
}

// A point on the way from one place to another, `distance` from the first.
function pointTowards(from, to, distance) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  return [Math.round(from[0] + ((to[0] - from[0]) / length) * distance), Math.round(from[1] + ((to[1] - from[1]) / length) * distance)];
}

function placeOf(node) {
  return [NODES[node].x, NODES[node].y];
}

// The light as one bold line: through every lens of its path, and on to where it ends. The core
// of a locked light is solid; one that can still be changed runs in dashes.
function beamHtml(path, end, isLocked) {
  const points = [...path.map(placeOf), end];
  const way = points.map((point) => {
    return point.join(" ");
  }).join("L");
  let className = "rd-beam";
  if (!isLocked) {
    className += " is-loose";
  }
  return `<path class="rd-beam-edge" d="M${way}"/><path class="${className}" d="M${way}"/>`;
}

// A lens or holder: its circle, its mark and the tick that shows where it looks.
function nodeHtml(node) {
  const place = placeOf(node.index);
  const [x, y] = place;
  const aim = aimOf(node.index, node.turn);
  let className = `rd-node rd-node-${node.kind}`;
  if (node.hasLens) {
    className += " has-lens";
  }
  if (node.isInBeam) {
    className += " is-in-beam";
  }
  let lock = "";
  if (node.isLocked) {
    className += " is-locked";
    lock = `<g transform="translate(${x + 24} ${y - 24}) scale(1.2)">${PADLOCK}</g>`;
  }
  return `<g class="${className}">${line(pointTowards(place, aim, NODE_RADIUS), pointTowards(place, aim, NODE_RADIUS + 21), "rd-tick")}<circle cx="${x}" cy="${y}" r="${NODE_RADIUS}"/><text x="${x}" y="${y + 10}">${nodeMark(node.index)}</text>${lock}</g>`;
}

// A small marked shape: somebody, a foe or a lens on the floor. Lens Bearers and lenses have a
// drawing in place of a letter, because the fixed lens B and the left lens L are on the map too.
function markHtml([x, y], kind, letter) {
  const shapes = {
    you: '<path d="M0 -25L22 -8 14 20H-14L-22 -8Z"/>',
    friend: '<rect x="-19" y="-19" width="38" height="38" rx="7"/>',
    bearer: '<path d="M0 -26L24 0 0 26-24 0Z"/><path class="rd-mark-face" d="M-6 -7A6 6 0 1 1 6 -7 6 6 0 1 1 -6 -7ZM-10 11A10 10 0 0 1 10 11Z"/>',
    tormentor: '<path d="M0 -29L29 23H-29Z"/>',
    speaker: '<path d="M-30 -14L-8 -8 0 -20 8 -8 30 -14 16 14 0 22-16 14Z"/>',
    lens: '<circle r="20"/><path class="rd-mark-face" d="M-7 0A7 7 0 1 1 7 0 7 7 0 1 1 -7 0Z"/>',
  };
  return `<g class="rd-mark rd-mark-${kind}" transform="translate(${x} ${y})">${shapes[kind]}<text y="10">${letter}</text></g>`;
}

// Everybody and everything that stands in the areas.
function marksHtml(view) {
  let html = "";
  const counts = PEOPLE_PLACES.map(() => {
    return 0;
  });
  view.seats.forEach((seat) => {
    const [x, y] = PEOPLE_PLACES[seat.area];
    // Friends stand below you, or beside you where there's no room.
    const place = [x, y + counts[seat.area] * 44];
    if (seat.area < 4) {
      place[0] = x + counts[seat.area] * 48;
      place[1] = y;
    }
    counts[seat.area] += 1;
    if (seat.isYou) {
      html += markHtml(place, "you", "Y");
    } else {
      html += markHtml(place, "friend", seat.name.charAt(0).toUpperCase().replace(/[^A-Z0-9]/, "F"));
    }
  });
  view.rooms.forEach((room) => {
    const [x, y] = FOE_PLACES[room.area];
    if (room.hasLens) {
      html += markHtml([x, y], "lens", "");
    } else if (room.hasBearer) {
      html += markHtml([x, y], "bearer", "");
    }
  });
  if (view.foes.some((foe) => { return foe.kind === "speaker"; })) {
    const [x, y] = FOE_PLACES[view.area];
    html += markHtml([x - 72, y], "speaker", "T");
  }
  if (view.tormentor !== null) {
    let [x, y] = FOE_PLACES[view.tormentor.area];
    if (view.tormentor.area > 3) {
      x -= 72;
    }
    html += markHtml([x, y], "tormentor", "!");
  }
  return html;
}

// Each side room's wheel: a bar with a frame, and the symbol once you've seen it.
function wheelsHtml(view) {
  return ROOMS.map((area) => {
    const [x, y] = WHEEL_PLACES[area];
    const { symbol, isLit } = view.rooms.find((room) => {
      return room.area === area;
    });
    let glow = "";
    if (isLit) {
      glow = `<circle class="rd-wheel-lit" cx="${x}" cy="${y}" r="38"/>`;
    }
    if (symbol === null) {
      return `${glow}<g class="rd-map-wheel"><circle cx="${x}" cy="${y}" r="27"/><text x="${x}" y="${y + 10}">?</text></g>`;
    }
    return `${glow}<use href="#rd-${symbol}" x="${x - 32}" y="${y - 32}" width="64" height="64"/>`;
  }).join("");
}

// The whole map for a view. `picked` is the lens whose possible ways are drawn dashed, or
// null; `journey` is the way the light has just gone to a wheel, or null: { path, room, before },
// with `before` the last view before that, whose locked lights shone beside it.
export function mapHtml(view, { picked, journey }) {
  const walls = WALLS.map((corners) => {
    return `<path class="rd-map-wall" d="M${corners.map((corner) => { return corner.join(" "); }).join("L")}"/>`;
  }).join("");
  let ways = "";
  if (picked !== null) {
    ways = NODES[picked].exits.map((exit, turn) => {
      let className = "rd-way";
      if (exit === null) {
        className = "rd-way rd-way-wall";
      }
      return line(placeOf(picked), aimOf(picked, turn), className);
    }).join("");
  }
  let { locks, nodes } = view;
  let wheelView = view;
  if (journey !== null) {
    ({ locks } = journey.before);
  }
  if (journey !== null && view.isNewTruth) {
    // The room is cleared already, but the picture still tells how it got there.
    ({ nodes } = journey.before);
    wheelView = journey.before;
  }
  let beam = locks.map((lock) => {
    return beamHtml(lock.path, WHEEL_PLACES[lock.room], true);
  }).join("");
  if (journey !== null) {
    beam += beamHtml(journey.path, WHEEL_PLACES[journey.room], true);
  } else if (view.beam !== null) {
    const last = view.beam.path[view.beam.path.length - 1];
    beam += beamHtml(view.beam.path, aimOf(last, view.nodes[last].turn), false);
  }
  return `<svg class="rd-map-art" viewBox="395 50 1187 714" aria-hidden="true" focusable="false">${walls}<g class="rd-map-wheel"><rect x="946" y="254" width="83" height="20" rx="4"/></g>${ways}${beam}${nodes.map(nodeHtml).join("")}${wheelsHtml(wheelView)}${marksHtml(view)}</svg>`;
}
