// The pictures of Macrocosm's panel, as inline SVG: the fifteen planets, their Light and
// Dark faces, the Centurions, the Lieutenants and the Planetary Shard. All of it is drawn
// here, to go with the 3D room (js/play/macrocosm-scene.js), whose planets have the same
// colours.
//
// spriteHtml() goes on the page once. After that, pictureHtml("planet-3") shows a
// picture from it. Every picture is decorative: the words beside it say what it is.

const VIEW_BOX = "0 0 64 64";

// Each planet's darkest to brightest colour, its shining edge and how it's drawn. The
// number is the planet's number in the rules, and it says nothing about Light or Dark.
// They follow PLANET_LOOKS in macrocosm-scene-paint.js.
const PLANETS = [
  { name: "the deep blue planet", colours: ["#04093f", "#0a1fb0", "#1f3fe0", "#a9c4ff"], rim: "#37b7ff", pattern: "bands" },
  { name: "the green planet", colours: ["#0a3a40", "#1f7a74", "#3f9d8c", "#bfe6d2"], rim: "#7fd6c4", pattern: "clouds" },
  { name: "the half-lit planet", colours: ["#1d1c16", "#7a7150", "#b7a778", "#e9e2c0"], rim: "#d9cfa4", pattern: "half" },
  { name: "the violet planet", colours: ["#0b0f2a", "#2a2a68", "#4c48ae", "#a8a0ff"], rim: "#8a83d8", pattern: "clouds" },
  { name: "the cream planet", colours: ["#8c7a5a", "#c9b78e", "#e6dabb", "#fbf5e2"], rim: "#f2e6c6", pattern: "clouds" },
  { name: "the red planet", colours: ["#3d1613", "#7c3227", "#9c5243", "#f1ece6"], rim: "#c9b0a8", pattern: "clouds" },
  { name: "the icy planet", colours: ["#5fc9b4", "#a8e4e2", "#cdeff3", "#ffffff"], rim: "#e6ffff", pattern: "cracks" },
  { name: "the striped gold planet", colours: ["#2b1408", "#7a3a14", "#b9822c", "#e8c766"], rim: "#e09a55", pattern: "bands" },
  { name: "the grey-green planet", colours: ["#28342c", "#56675a", "#80907c", "#c6cfb8"], rim: "#a9b8a4", pattern: "clouds" },
  { name: "the teal planet", colours: ["#061a24", "#124250", "#2a6a78", "#8fc3cc"], rim: "#5fa3b0", pattern: "bands" },
  { name: "the orange planet", colours: ["#7a2f10", "#c25a22", "#e58238", "#ffc489"], rim: "#ffa566", pattern: "clouds" },
  { name: "the tan planet", colours: ["#3a2a14", "#7a6a34", "#b3a567", "#efe8c8"], rim: "#d9cf9c", pattern: "patches" },
  { name: "the left middle planet", colours: ["#5b615c", "#868d86", "#a0a69e", "#c3c8be"], rim: "#c6cec4", pattern: "craters" },
  { name: "the front middle planet", colours: ["#6d6a1e", "#b5ad48", "#d3cb68", "#f4eda0"], rim: "#e9e28c", pattern: "patches" },
  { name: "the right middle planet", colours: ["#181d40", "#343c70", "#59659a", "#a9b6dc"], rim: "#8390c8", pattern: "clouds" },
];

// What each planet is called, so that one is easy to follow by name.
export const PLANET_NAMES = PLANETS.map((planet) => {
  return planet.name;
});

// The markings of each pattern, in a planet's dark, middle and bright colours. The bands
// start and end at the same height, so that two pictures side by side make one long band.
function marksHtml(pattern, dark, middle, bright) {
  if (pattern === "bands") {
    return `<g fill="none" stroke-linecap="round"><path d="M0 18q16 5 32 0t32 0M0 35q16-5 32 0t32 0M0 50q16 5 32 0t32 0" stroke="${dark}" stroke-width="5"/><path d="M0 26q16 5 32 0t32 0M0 43q16-4 32 0t32 0M12 11h22" stroke="${bright}" stroke-width="2"/><path d="M0 30q16-6 32 0t32 0" stroke="${middle}" stroke-width="3"/></g>`;
  }
  if (pattern === "clouds") {
    return `<path d="M6 25q12-9 22-3t26-7v8q-14 9-25 4T8 33zM12 44q14-7 24-1t20-6l-3 9q-11 6-19 3t-18 2z" fill="${bright}" opacity="0.72"/><path d="M8 37q16-5 26 0t24-5v5q-12 7-24 3t-26 3zM22 12q9 4 22 0l4 3q-14 5-28 2z" fill="${dark}" opacity="0.7"/>`;
  }
  if (pattern === "patches") {
    return `<path d="M14 24q8-8 16-4q8 3 1 8q-4 6-11 5q-8-2-6-9zM36 40q8-7 15-1q2 7-6 9q-10 1-9-8zM42 17q6-1 8 4q-4 4-9 1z" fill="${dark}" opacity="0.75"/><path d="M12 42q8-4 16 0t10 8q-12 3-20 0z" fill="${bright}" opacity="0.6"/>`;
  }
  if (pattern === "cracks") {
    return `<path d="M9 27l12-4 9 7 13-9 13 5M30 30l-6 19M43 21l-5-10M30 30l17 13" fill="none" stroke="${dark}" stroke-width="2.6"/><path d="M12 42l13-2M47 45l3-12" fill="none" stroke="${middle}" stroke-width="3"/>`;
  }
  if (pattern === "half") {
    return `<path d="M6 20q12 4 26 0M38 24q9 3 20 0M2 34q12 4 22 0M32 36q12 3 24 0M10 47q14 3 28 0M44 45q8 2 14 0" fill="none" stroke="${bright}" stroke-width="2.4"/>`;
  }
  return [[21, 20, 5], [38, 17, 3], [16, 35, 4], [32, 34, 6], [47, 30, 4], [24, 48, 4], [41, 47, 5]].map(([x, y, radius]) => {
    return `<circle cx="${x}" cy="${y}" r="${radius}" fill="${dark}"/><path d="M${x - radius} ${y + 1}a${radius} ${radius} 0 0 0 ${radius * 2} 0" fill="none" stroke="${bright}" stroke-width="1.4"/>`;
  }).join("");
}

// The night side of the half-lit planet, which stays where it is while the planet turns.
function nightHtml(planet) {
  if (planet.pattern !== "half") {
    return "";
  }
  return `<path d="M34 4q-12 28 2 56L2 62V2z" fill="${planet.colours[0]}" opacity="0.88"/>`;
}

// One planet as a symbol: a lit ball with its markings and a thin shining edge. The markings
// are there twice, side by side, and slide past as the planet turns (mc-turning in
// css/macrocosm.css).
function planetSymbol(planet, index) {
  const [dark, middle, light, bright] = planet.colours;
  const marks = marksHtml(planet.pattern, middle, dark, bright);
  return `
    <radialGradient id="mcShade${index}" cx="0.62" cy="0.3" r="0.8"><stop offset="0" stop-color="#ffffff" stop-opacity="0.34"/><stop offset="0.4" stop-color="${light}" stop-opacity="0"/><stop offset="1" stop-color="#030b12" stop-opacity="0.8"/></radialGradient>
    <symbol id="mc-planet-${index}" viewBox="${VIEW_BOX}"><g clip-path="url(#mcBall)"><rect width="64" height="64" fill="${light}"/><g class="mc-turning" style="animation-duration: ${12 + (index % 4) * 3}s">${marks}<g transform="translate(64 0)">${marks}</g></g>${nightHtml(planet)}<rect width="64" height="64" fill="url(#mcShade${index})"/></g><circle cx="32" cy="32" r="25" fill="none" stroke="${planet.rim}" stroke-width="1.8"/></symbol>`;
}

const OTHER_SYMBOLS = `
  <symbol id="mc-light" viewBox="${VIEW_BOX}"><circle cx="32" cy="32" r="28" fill="#eef4f8" stroke="#ffffff" stroke-width="3"/><g fill="#2b4166"><path d="M33 9l5-2 7 2 5 5 5 7 2 8-3 1-1-4-4 1-1 4 4 3 1 5-3 2-4-5-4 1-3-4 2-3-5-2-1 4-4-2 1-5-4-3 3-3-4-4 5-1z"/><path d="M42 42l5 2 3-2 2 3-5 7-6 4-2-4 2-3-3-3z"/><path d="M9 38l3-1 2 3 4 1-1 4 3 3-2 3-5-4z"/><path d="M14 19l3 1-1 3-4 2zM21 30l3 0 0 3-3 1zM27 47l2 2-3 2zM23 14l2 0-1 3z"/></g><g fill="#eef4f8"><path d="M44 15l3 3-2 2-3-2zM39 24l3 0-1 3z"/></g></symbol>
  <symbol id="mc-dark" viewBox="${VIEW_BOX}"><circle cx="32" cy="32" r="28" fill="#140b08" stroke="#d9a27c" stroke-width="2"/><g fill="none" stroke="#ff9a45"><circle cx="32" cy="32" r="15" stroke-width="6"/><circle cx="32" cy="32" r="22" stroke-width="1.6" stroke-dasharray="7 5"/></g><circle cx="32" cy="32" r="4.5" fill="#ffc27a"/></symbol>
  <symbol id="mc-centurion" viewBox="${VIEW_BOX}"><path d="M17 46h11v11H14zM36 46h11l3 11H36z" fill="#7d828a" stroke="#22252b" stroke-width="2"/><path d="M19 27h26l-3 22H22z" fill="#4a3d40" stroke="#22252b" stroke-width="2"/><path d="M21 26h22l-2 14H23z" fill="#8c8f98"/><path d="M28 40h8l-1 10h-6z" fill="#8d1b30"/><path d="M8 24q0-11 12-11l3 10-4 9-9 2zM56 24q0-11-12-11l-3 10 4 9 9 2z" fill="#a4a8b0" stroke="#22252b" stroke-width="2"/><path d="M9 30l10 1M55 30l-10 1M20 47h24" stroke="#d9a441" stroke-width="3"/><path d="M25 12q7-6 14 0l1 9-4 5h-8l-4-5z" fill="#a4a8b0" stroke="#22252b" stroke-width="2"/><path d="M27 17l4 2M37 17l-4 2" stroke="#ff4d6d" stroke-width="2.500" stroke-linecap="round"/><path d="M12 36l34 8" stroke="#22252b" stroke-width="7" stroke-linecap="round"/><path d="M20 38l10 2" stroke="#d9a441" stroke-width="3"/></symbol>
  <symbol id="mc-lieutenant" viewBox="${VIEW_BOX}"><path d="M14 16l-5-13M50 16l5-13" stroke="#a6a9a8" stroke-width="6" stroke-linecap="round"/><path d="M16 47h12v12H13zM36 47h12l3 12H36z" fill="#e9e4da" stroke="#3a3128" stroke-width="2"/><path d="M18 28h28l-3 21H21z" fill="#cbb8a4" stroke="#3a3128" stroke-width="2"/><path d="M21 27h22l-2 14H23z" fill="#f4efe6"/><path d="M27 41h10l-1 13h-8z" fill="#8d1b30"/><path d="M6 25q0-12 13-12l3 11-4 9-10 2zM58 25q0-12-13-12l-3 11 4 9 10 2z" fill="#f4efe6" stroke="#3a3128" stroke-width="2"/><path d="M7 31l11 1M57 31l-11 1M20 47h24" stroke="#d9a441" stroke-width="3.400"/><g fill="#d9a441"><path d="M30 12l2-11 2 11zM25 13l-3-9 6 8zM39 13l3-9-6 8z"/></g><path d="M25 14q7-6 14 0l1 8-4 5h-8l-4-5z" fill="#f4efe6" stroke="#3a3128" stroke-width="2"/><path d="M27 18l4 2M37 18l-4 2" stroke="#ff4d6d" stroke-width="2.500" stroke-linecap="round"/><circle cx="32" cy="34" r="4" fill="#d9a441"/></symbol>
  <symbol id="mc-lieutenant-away" viewBox="${VIEW_BOX}"><path d="M20 46l-1-8-9-4q-2-14 9-15l6 3q7-8 14 0l6-3q11 1 9 15l-9 4-1 8z" fill="none" stroke="#9fc3cc" stroke-width="2.600" stroke-dasharray="5 5" stroke-linejoin="round"/></symbol>
  <symbol id="mc-shard" viewBox="${VIEW_BOX}"><path d="M32 4l11 26-11 30-11-30z" fill="#7fdcff" stroke="#e8fbff" stroke-width="2" stroke-linejoin="round"/><path d="M32 4v56l-11-30zM21 30l11 5 11-5" fill="#ffffff" fill-opacity="0.45" stroke="#e8fbff" stroke-width="1.500"/><path d="M9 20l4 8-4 9-4-9zM55 22l4 8-4 9-4-9zM13 46l3 5-3 6-3-6zM51 46l3 5-3 6-3-6z" fill="#bdf0ff"/></symbol>`;

// The whole sheet of pictures, hidden, to put on the page once.
export function spriteHtml() {
  return `<svg class="mc-sprite" width="0" height="0" aria-hidden="true" focusable="false"><defs><clipPath id="mcBall"><circle cx="32" cy="32" r="25"/></clipPath>${PLANETS.map(planetSymbol).join("")}${OTHER_SYMBOLS}</defs></svg>`;
}

// One picture from the sheet, such as "planet-3", "light" or "lieutenant".
export function pictureHtml(name, className = "mc-picture") {
  return `<svg class="${className}" viewBox="${VIEW_BOX}" aria-hidden="true" focusable="false"><use href="#mc-${name}"></use></svg>`;
}
