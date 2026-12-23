// The pictures of Hexahedron's panel, as inline SVG: Light and Dark Motes, white and black
// smoke, the orb, the round discs, the Taken and the dark cube. All of it is drawn here, to
// go with the 3D room (js/play/hexahedron-scene.js).
//
// spriteHtml() goes on the page once. After that, pictureHtml("orb") shows a picture from
// it. Every picture is decorative: the words beside it say what it is. Light and Dark also
// differ in shape: a Light Mote is a hollow triangle, a Dark one a cracked black crystal.
// The small faces of the cube in the bar are plainer than the big cube's: at that size its
// circle and line would look like a "no entry" sign.

const VIEW_BOX = "0 0 64 64";

// The rings of a disc, brightest in the middle, like the ones in the dungeon.
function ringsHtml(isLit) {
  let rings = "";
  for (let ring = 1; ring <= 6; ring += 1) {
    let colour = "#8d93a8";
    let opacity = 0.75 - ring * 0.06;
    if (isLit) {
      colour = "#ffffff";
      opacity = 1 - ring * 0.05;
    }
    rings += `<circle cx="32" cy="32" r="${ring * 3.7}" fill="none" stroke="${colour}" stroke-width="1.7" opacity="${opacity.toFixed(2)}"/>`;
  }
  return rings;
}

const SHAPES = {
  "mote-light": `<path d="M32 5L61 57H3z" fill="#dff3ff" opacity="0.35"/><path d="M32 11L55 53H9z" fill="none" stroke="#ffffff" stroke-width="8" stroke-linejoin="round"/><path d="M32 29l8 15H24z" fill="#7fd6ff" opacity="0.6"/>`,
  "mote-dark": `<path d="M32 9L56 54H8z" fill="#08060d" stroke="#cfc6e6" stroke-width="4" stroke-linejoin="round"/><path d="M32 9l-5 26-19 19M27 35l29 19M27 35l12-13M27 35l4 19" fill="none" stroke="#a99dc9" stroke-width="2.4"/><path d="M27 35l12-13 6 13z" fill="#d9d2ec"/>`,
  "mote-none": `<path d="M32 11L55 53H9z" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="6 6" stroke-linejoin="round" opacity="0.75"/>`,
  "smoke-white": `<ellipse cx="32" cy="58" rx="17" ry="4" fill="none" stroke="#ffffff" stroke-width="2"/><path d="M32 3c-3 9-3 15-8 23-4 7-2 12 0 18 1 5 3 8 3 13h10c0-5 3-8 4-13 2-7 2-12-2-18-4-7-4-14-7-23z" fill="#f4f8ff"/><path d="M31 17c-3 10-4 14 0 20s0 12-1 19M36 27c-2 7 2 12 0 18" fill="none" stroke="#9fb4c9" stroke-width="2"/>`,
  "smoke-black": `<ellipse cx="32" cy="58" rx="17" ry="4" fill="none" stroke="#cfc6e6" stroke-width="2"/><path d="M32 3c-3 9-3 15-8 23-4 7-2 12 0 18 1 5 3 8 3 13h10c0-5 3-8 4-13 2-7 2-12-2-18-4-7-4-14-7-23z" fill="#050308" stroke="#cfc6e6" stroke-width="2.4"/><path d="M31 19c-3 9-3 13 0 19s0 10-1 15" fill="none" stroke="#776c92" stroke-width="2"/>`,
  orb: `<circle cx="32" cy="32" r="29" fill="#8fdcff" opacity="0.25"/><circle cx="32" cy="32" r="19" fill="#c9efff" opacity="0.6"/><circle cx="32" cy="32" r="11" fill="#ffffff"/><path d="M32 1v12M32 51v12M1 32h12M51 32h12" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>`,
  disc: `<circle cx="32" cy="32" r="30" fill="#15101f"/><circle cx="32" cy="32" r="26" fill="none" stroke="#3d3650" stroke-width="3"/>${ringsHtml(false)}`,
  "disc-lit": `<circle cx="32" cy="32" r="31" fill="#bfeaff" opacity="0.5"/><circle cx="32" cy="32" r="28" fill="#1a2433"/>${ringsHtml(true)}<circle cx="32" cy="32" r="5" fill="#ffffff"/>`,
  sniper: `<g fill="#07050c" stroke="#aeb9e8" stroke-width="2" stroke-linejoin="round"><path d="M27 25l-9 9-5 15 6-2 5-9 1 8-8 15h8l8-11 6 11h8l-6-17 2-9 9-6-3-5-12 3-3-3z"/><path d="M8 33l40-9 1 4-40 10z"/></g><circle cx="33" cy="16" r="11" fill="#8fdcff" opacity="0.45"/><path d="M33 5c5 4 8 7 6 12-1 5-5 7-8 6-5-1-6-6-4-10 1-3 4-4 6-8z" fill="#f2fbff"/>`,
  knight: `<path d="M20 61c-2-9-9-13-8-24 1-9 5-13 9-16-1-8 3-14 6-18 1 5 3 6 5 8 2-3 4-4 6-8 3 5 6 11 5 18 5 3 9 8 9 16 0 10-6 15-8 24-3-4-5-5-7-9-1 4-3 5-5 9-2-4-4-5-5-9-2 4-4 6-7 9z" fill="#07050c" stroke="#dcd4f2" stroke-width="2.4" stroke-linejoin="round"/><path d="M26 22l5 3M38 22l-5 3" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/><path d="M18 36c4 3 8 4 14 4s10-1 14-4M24 48c5 2 11 2 16 0" fill="none" stroke="#8a7fa8" stroke-width="2.4"/>`,
  centurion: `<path d="M32 1c3 7 8 5 9 12 9-2 14 5 13 12 7 5 7 13 3 18 2 9-3 16-10 19H17C10 59 5 52 7 43 3 38 3 30 10 25 9 18 14 11 23 13c1-7 6-5 9-12z" fill="#2f7bff" opacity="0.55"/><path d="M24 14h16l3 8 10 5 2 14-8 2-1 18H18l-1-18-8-2 2-14 10-5z" fill="#0a1230" stroke="#d9f0ff" stroke-width="2.6" stroke-linejoin="round"/><path d="M27 20h10M22 33h20M24 43h16" stroke="#8fdcff" stroke-width="3" stroke-linecap="round"/>`,
  cube: `<path d="M12 20l20-10 20 10v24L32 54 12 44z" fill="#0f0b12"/><path d="M6 17l29 14.5M58 17L29 31.5M32 27v33M12 14v36M52 14v36M8 46l27 10M56 46L29 56M8 22L35 8.5M56 22L29 8.5" fill="none" stroke="#c9f1ff" stroke-width="1.5"/><ellipse cx="22" cy="37" rx="6" ry="9" transform="rotate(-16 22 37)" fill="none" stroke="#ffffff" stroke-width="2"/><path d="M17 31l10 13" stroke="#ffffff" stroke-width="1.5"/>`,
  "face-lit": `<rect x="5" y="5" width="54" height="54" fill="#15121b"/><path d="M5 0v64M59 0v64M0 5h64M0 59h64" stroke="#c9f1ff" stroke-width="3"/><circle cx="32" cy="32" r="25" fill="#5fd0ff" opacity="0.45"/><circle cx="32" cy="32" r="19" fill="#dff8ff" stroke="#ffffff" stroke-width="3"/>`,
  "face-missed": `<rect x="5" y="5" width="54" height="54" fill="#15121b"/><path d="M5 0v64M59 0v64M0 5h64M0 59h64" stroke="#8d879c" stroke-width="3"/><path d="M20 20l24 24M44 20L20 44" stroke="#d6cfe2" stroke-width="5" stroke-linecap="round"/>`,
  face: `<rect x="5" y="5" width="54" height="54" fill="#15121b"/><path d="M5 0v64M59 0v64M0 5h64M0 59h64" stroke="#a9a3bd" stroke-width="3"/><circle cx="32" cy="32" r="18" fill="none" stroke="#a9a3bd" stroke-width="3"/>`,
};

// The pictures' shared sprite: one hidden <svg> with a symbol for each.
export function spriteHtml() {
  const symbols = Object.keys(SHAPES).map((name) => {
    return `<symbol id="hx-${name}" viewBox="${VIEW_BOX}">${SHAPES[name]}</symbol>`;
  }).join("");
  return `<svg class="hx-sprite" aria-hidden="true" focusable="false">${symbols}</svg>`;
}

// One picture from the sprite, by its name in SHAPES.
export function pictureHtml(name, className = "") {
  return `<svg class="hx-picture ${className}" viewBox="${VIEW_BOX}" aria-hidden="true" focusable="false"><use href="#hx-${name}"/></svg>`;
}

// The picture on the start card: the blue half and the pink half of the room, a lit disc
// with the orb, a pillar of each kind of smoke and the cube over the middle.
export function startPictureHtml() {
  return `<svg class="hx-start-art" viewBox="0 0 420 210" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="hx-walls" x1="0" x2="1"><stop offset="0" stop-color="#2f6f92"/><stop offset="0.42" stop-color="#32264f"/><stop offset="0.6" stop-color="#5b2f55"/><stop offset="1" stop-color="#c7657f"/></linearGradient>
      <linearGradient id="hx-floor" x1="0" x2="1"><stop offset="0" stop-color="#9fd9ee"/><stop offset="0.5" stop-color="#4a3a63"/><stop offset="1" stop-color="#ffc9cf"/></linearGradient>
    </defs>
    <rect width="420" height="210" fill="url(#hx-walls)"/>
    <path d="M0 0l118 42v92L0 210z" fill="#0f2836" opacity="0.55"/><path d="M420 0L302 42v92l118 76z" fill="#3d1328" opacity="0.4"/>
    <path d="M118 134h184l118 76H0z" fill="#120d1c" opacity="0.75"/><path d="M150 146h120l34 40H116z" fill="url(#hx-floor)"/>
    <path d="M0 60l60 12v30L0 98z" fill="#c4ecfa"/><path d="M60 72l18-8v28l-18 10z" fill="#0b141d"/>
    <path d="M420 36l-52 16v34l52-6z" fill="#ffd8dc"/><path d="M368 52l-20-6v32l20 8z" fill="#1c0d18"/>
    <path d="M330 210v-62h26v62z" fill="#170d18"/><path d="M330 148l10-9h26l-10 9z" fill="#ffb9c2"/>
    <path d="M52 210v-48h22v48z" fill="#0b141d"/><path d="M52 162l8-7h22l-8 7z" fill="#a8dcf0"/>
    <g transform="translate(222 48) scale(0.92)">${SHAPES["disc-lit"]}</g><g transform="translate(262 40) scale(0.32)">${SHAPES.orb}</g>
    <g transform="translate(128 50) scale(0.62)">${SHAPES.disc}</g>
    <g transform="translate(222 100) scale(0.9)">${SHAPES["smoke-white"]}</g><g transform="translate(126 92) scale(0.66)">${SHAPES["smoke-black"]}</g>
    <g transform="translate(146 -34) scale(1.7)">${SHAPES.cube}</g>
  </svg>`;
}
