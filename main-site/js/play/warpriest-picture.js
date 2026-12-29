// The drawn picture of the Warpriest's room, for when there is no 3D one: three
// monoliths with their plates in front, the Warpriest on his ledge and the dark
// sphere of the Oculus above him. It is one SVG, drawn here from scratch:
//
//   const picture = createPicture(host, { isMotionReduced, onPress });
//   picture.update(view, time);   // draws a view from viewFor(), and only that
//   picture.setMotionReduced(isReduced);
//   picture.destroy();
//
// onPress(target) gets { k, n } shaped like the move the pressed thing stands
// for. Everything here can also be done with the panel's buttons, so the
// picture is hidden from screen readers.

const WIDTH = 960;
const HEIGHT = 540;

// Where the left, middle and right monoliths stand, and the plates in front.
const SIDE_CENTRES = [236, 480, 724];
const PLATE_LINE = 386;
const SLAB_LINE = 318;
// Where the team stands, and where they crouch to hide, just in front of a monolith.
const TEAM_LINE = 430;
const HIDING_LINE = 352;

// How far to the side each teammate stands, so nobody covers anybody else.
const TEAM_OFFSETS = [-54, 0, 54];

// The colours of the three teammates. Each also has a number on it.
const TEAM_COLOURS = ["#f08a5d", "#7ed6c0", "#b9a2ff"];

// The outline of each monolith, around its own middle at the ground, and the cut faces
// that catch the light on it.
const SLAB_SHAPES = [
  "M-34 8 L-42 -58 L-36 -132 L-24 -196 L-4 -224 L20 -200 L32 -128 L38 -60 L32 8 Z",
  "M-36 8 L-38 -70 L-32 -150 L-18 -212 L2 -240 L16 -204 L32 -146 L38 -62 L38 8 Z",
  "M-32 8 L-38 -62 L-32 -130 L-20 -202 L4 -228 L26 -192 L36 -126 L42 -56 L34 8 Z",
];
const SLAB_FACETS = "M-34 8 L-40 -64 L-32 -140 L-20 -200 L-8 -150 L-20 -70 L-16 8 Z";

// The splinters round the foot, which is also what stays once the monolith has gone.
const SKIRT_SHAPE = "M-66 12 L-58 -10 L-50 4 L-42 -34 L-31 -4 L-24 -46 L-13 -8 L-3 -30 L9 -6 L20 -50 L29 -6 L41 -30 L48 2 L58 -14 L66 12 Z";

// The split circle and the rows of marks that every monolith carries.
function marksPath() {
  let path = "M-13 -146 a13 13 0 0 1 24 -7 M13 -140 a13 13 0 0 1 -24 7 M-9 -139 L9 -147";
  for (const [left, top] of [[-15, -112], [0, -104], [15, -112], [-15, -94], [0, -86], [15, -94], [0, -68]]) {
    path += ` M${left - 5} ${top} h10 M${left} ${top - 6} v12 M${left - 4} ${top - 5} l8 10 M${left + 4} ${top - 5} l-8 10`;
  }
  return path;
}

// A number from 0 to 1 that always comes out the same for the same input, so
// the rock is uneven but never changes between two looks at it.
function unevenness(index) {
  const value = Math.sin(index * 127.1 + 11.7) * 43758.5453;
  return value - Math.floor(value);
}

// A row of sharp rocks along one line.
function rocksHtml(count, baseLine, height, colour, firstIndex) {
  let path = "";
  const step = (WIDTH + 80) / count;
  for (let index = 0; index < count; index += 1) {
    const place = firstIndex + index;
    const left = index * step - 40 + unevenness(place) * step * 0.5;
    const tall = height * (0.35 + unevenness(place + 400) * 0.65);
    const wide = step * (0.7 + unevenness(place + 800) * 0.7);
    path += `M${left.toFixed(1)} ${baseLine} l${(wide * 0.2).toFixed(1)} ${(-tall * 0.7).toFixed(1)} l${(wide * 0.26).toFixed(1)} ${(-tall * 0.3).toFixed(1)} l${(wide * 0.24).toFixed(1)} ${(tall * 0.45).toFixed(1)} l${(wide * 0.3).toFixed(1)} ${(tall * 0.55).toFixed(1)} Z `;
  }
  return `<path d="${path}" fill="${colour}"/>`;
}

// The Oculus: a dark ball with a pale edge, which fills with light.
function sphereHtml() {
  return `
    <circle cx="600" cy="96" r="110" fill="url(#wpHalo)"/>
    <circle cx="600" cy="96" r="60" fill="#06201f" stroke="#a9d8d2" stroke-width="3"/>
    <path d="M556 82 q26 -24 48 -4 t40 10 M560 116 q22 -14 44 2 t42 -6" fill="none" stroke="#3f7f7a" stroke-width="2"/>
    <circle class="wp-sphere-light" cx="600" cy="96" r="60" fill="#fffaf0"/>`;
}

// The Warpriest: a pointed crest, spiked shoulders, a torn red cape and his pale cannon.
function bossHtml() {
  return `
    <g class="wp-warpriest" data-boss transform="translate(604 268)">
      <g class="wp-warpriest-sway">
        <path d="M-34 -92 L-52 6 L-34 -4 L-22 10 L-6 -4 L10 10 L26 -4 L44 8 L34 -92 Z" fill="#8e1526"/>
        <path d="M-22 -40 L-30 0 H-10 L-6 -36 Z M22 -40 L30 0 H10 L6 -36 Z" fill="#8f8ab8" stroke="#13283e" stroke-width="3" stroke-linejoin="round"/>
        <path d="M-32 -98 L-24 -38 L0 -28 L24 -38 L32 -98 Z" fill="#a9a2d2" stroke="#13283e" stroke-width="3" stroke-linejoin="round"/>
        <path d="M-20 -84 L0 -66 L20 -84 M-16 -62 L0 -50 L16 -62 M-20 -40 L0 -32 L20 -40" fill="none" stroke="#13283e" stroke-width="4"/>
        <path d="M-28 -96 L-62 -122 L-50 -100 L-74 -98 L-54 -82 L-60 -66 L-34 -72 Z M28 -96 L62 -122 L50 -100 L74 -98 L54 -82 L60 -66 L34 -72 Z" fill="#c0bae4" stroke="#13283e" stroke-width="3" stroke-linejoin="round"/>
        <path d="M-52 -74 L-58 -30 L-44 -28 L-38 -72 Z" fill="#6d3830" stroke="#13283e" stroke-width="2.5"/>
        <path d="M-60 -78 l-10 46 l7 -4 l-2 14 M62 -78 l12 44 l-8 -4 l2 14" fill="none" stroke="#c81f3a" stroke-width="5"/>
        <path d="M38 -72 L30 -46 L-8 -34 L-52 -46 L-20 -58 Z" fill="#e6d0b4" stroke="#13283e" stroke-width="3" stroke-linejoin="round"/>
        <circle cx="-14" cy="-46" r="6" fill="#d9f4ff"/>
        <path d="M0 -164 L19 -122 L17 -98 L0 -90 L-17 -98 L-19 -122 Z" fill="#c0bae4" stroke="#13283e" stroke-width="3" stroke-linejoin="round"/>
        <path d="M-15 -108 H15 L10 -96 H-10 Z" fill="#120d14"/><path d="M-9 -103 h5 M4 -103 h5" stroke="#7dffc8" stroke-width="3.4"/>
      </g>
    </g>`;
}

// One monolith with its plate, the light on its back and the words that go with that light.
function slabHtml(side) {
  const centre = SIDE_CENTRES[side];
  return `
    <g class="wp-slab" data-slab="${side}" transform="translate(${centre} ${SLAB_LINE})">
      <g class="wp-slab-glow"><path d="${SLAB_SHAPES[side]}" fill="none" stroke="#dcecff" stroke-width="24" stroke-linejoin="round" opacity="0.3"/><path d="${SLAB_SHAPES[side]}" fill="none" stroke="#ffffff" stroke-width="10" stroke-linejoin="round"/></g>
      <g class="wp-slab-whole" data-press="hide" data-press-n="${side}">
        <path d="${SLAB_SHAPES[side]}" fill="url(#wpSlab)" stroke="#0a2622" stroke-width="2" stroke-linejoin="round"/>
        <path d="${SLAB_FACETS}" fill="#8fb8a4" opacity="0.28"/>
        <path d="M26 -60 L22 -130 L6 -204 M-10 -30 L4 -52 M20 -20 l-8 -18" fill="none" stroke="#163f37" stroke-width="2.6"/>
        <path d="${marksPath()}" fill="none" stroke="#f1f7ee" stroke-width="2.6" stroke-linecap="round"/>
      </g>
      <path d="${SKIRT_SHAPE}" fill="#17463c" stroke="#0a2622" stroke-width="2" stroke-linejoin="round" pointer-events="none"/>
      <g class="wp-slab-tag" transform="translate(0 -178)"><rect x="-40" y="-17" width="80" height="26" rx="13" fill="#04211d" fill-opacity="0.9"/><text y="2" text-anchor="middle" data-slab-word></text></g>
    </g>
    <g class="wp-plate" data-plate="${side}" data-press="plate" data-press-n="${side}" transform="translate(${centre} ${PLATE_LINE})">
      <ellipse cx="0" cy="6" rx="68" ry="21" fill="#0b2a26"/>
      <ellipse cx="0" cy="0" rx="68" ry="20" fill="#4f7a6c"/>
      <ellipse class="wp-plate-ring" cx="0" cy="-1" rx="56" ry="16" fill="none" stroke="#c6bf7d" stroke-width="3" stroke-dasharray="9 7"/>
      <ellipse cx="0" cy="-1" rx="20" ry="5.5" fill="none" stroke="#17463c" stroke-width="2"/>
    </g>`;
}

// The three foes of one side: two Wizards in the air and a Knight on the ground.
function foesHtml(side) {
  const centre = SIDE_CENTRES[side];
  let html = "";
  for (let place = 0; place < 3; place += 1) {
    const index = side * 3 + place;
    let left = centre - 86;
    let top = 324;
    let body = `
      <path d="M-9 -14 L-24 34 L-14 28 L-7 42 L1 30 L9 44 L14 28 L24 34 L9 -14 Z" fill="#6a5f4a" stroke="#15160f" stroke-width="2" stroke-linejoin="round"/>
      <path d="M-8 -10 Q-32 -8 -29 -30 M8 -10 Q32 -8 29 -30" fill="none" stroke="#8d8768" stroke-width="5" stroke-linecap="round"/>
      <path d="M-15 -34 L-10 -20 M15 -34 L10 -20 M-7 -40 L-4 -26 M7 -40 L4 -26 M0 -42 V-26" stroke="#b3ac86" stroke-width="4" stroke-linecap="round"/>
      <path d="M-9 -26 H9 L6 -9 L0 -5 L-6 -9 Z" fill="#b3ac86" stroke="#15160f" stroke-width="2"/>
      <circle cx="-4" cy="-19" r="2.6" fill="#9dff8e"/><circle cx="4" cy="-19" r="2.6" fill="#9dff8e"/><circle cx="-29" cy="-33" r="4.5" fill="#86ff9a"/><circle cx="29" cy="-33" r="4.5" fill="#86ff9a"/>`;
    if (place === 1) {
      left = centre + 86;
    }
    if (place === 2) {
      left = centre;
      top = 354;
      body = `
      <path d="M-15 8 L-18 34 H-5 L-3 10 Z M15 8 L18 34 H5 L3 10 Z" fill="#7d7a5e" stroke="#15160f" stroke-width="2"/>
      <path d="M-18 -18 L-14 12 L0 18 L14 12 L18 -18 Z" fill="#a8a27c" stroke="#15160f" stroke-width="2" stroke-linejoin="round"/>
      <path d="M-16 -16 L-36 -32 L-32 -8 L-20 0 Z M16 -16 L36 -32 L32 -8 L20 0 Z" fill="#c1bb95" stroke="#15160f" stroke-width="2" stroke-linejoin="round"/>
      <path d="M-28 -4 L-32 16 L38 -44 L30 -20 L-20 18" fill="#b9b697" stroke="#15160f" stroke-width="2" stroke-linejoin="round"/>
      <path d="M-10 -20 L-8 -46 L0 -30 L8 -46 L10 -20 L0 -12 Z" fill="#c1bb95" stroke="#15160f" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="-4" cy="-23" r="2.6" fill="#8dff9a"/><circle cx="4" cy="-23" r="2.6" fill="#8dff9a"/>`;
    }
    html += `
      <g class="wp-foe" data-foe="${index}" data-press="foe" data-press-n="${index}" transform="translate(${left} ${top})">
        <g class="wp-foe-body">${body}</g>
        <g transform="translate(0 -58)"><rect x="-13" y="-10" width="26" height="19" rx="9" fill="#04211d" fill-opacity="0.9"/><text y="5" text-anchor="middle" data-foe-hits></text></g>
      </g>`;
  }
  return html;
}

// The Taken Blightguard, black with a pale edge, and the Brand Claimer it drops.
function guardHtml() {
  return `
    <g class="wp-guard" data-guard data-press="guard">
      <ellipse cx="0" cy="38" rx="40" ry="8" fill="#021513" opacity="0.7"/>
      <path d="M-18 6 L-22 36 H-6 L-3 10 L3 10 L6 36 H22 L18 6 L24 -20 L46 -40 L30 -44 L20 -34 L10 -36 L10 -62 L0 -44 L-10 -62 L-10 -36 L-20 -34 L-30 -44 L-46 -40 L-24 -20 Z" fill="#050810" stroke="#dbe8ff" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M-12 -14 q10 8 24 -4 M-10 4 q12 -8 22 2" fill="none" stroke="#dbe8ff" stroke-width="2" opacity="0.8"/>
      <circle cx="0" cy="-34" r="4" fill="#ffffff"/>
      <g transform="translate(0 -78)"><rect x="-13" y="-10" width="26" height="19" rx="9" fill="#04211d" fill-opacity="0.9"/><text y="5" text-anchor="middle" data-guard-hits></text></g>
    </g>
    <g class="wp-claimer" data-claimer data-press="grab">
      <circle r="30" fill="#a8ccff" opacity="0.28"/><circle r="15" fill="#050810" stroke="#e6f0ff" stroke-width="3"/><path d="M-9 -3 q9 -8 18 1 M-7 5 q8 5 14 -1" fill="none" stroke="#a8ccff" stroke-width="2"/>
    </g>`;
}

// One guardian with a number, and the Brand's aura and the Claimer that only show while
// they have them.
function mateHtml(index) {
  return `
    <g class="wp-mate" data-mate="${index}">
      <ellipse class="wp-mate-aura" cx="0" cy="-22" rx="88" ry="66" fill="url(#wpAura)" stroke="#dcec62" stroke-width="3"/>
      <ellipse cx="0" cy="3" rx="19" ry="5" fill="#021513" opacity="0.6"/>
      <path d="M-15 2 L-13 -30 H13 L15 2 L7 -2 L0 3 L-7 -2 Z" fill="${TEAM_COLOURS[index]}" stroke="#0b1c1a" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M-18 -30 h9 v9 h-9 Z M9 -30 h9 v9 h-9 Z" fill="#aab6bd" stroke="#0b1c1a" stroke-width="2"/>
      <path d="M-9 -30 V-40 Q0 -52 9 -40 V-30 Z" fill="#aab6bd" stroke="#0b1c1a" stroke-width="2.5"/><path d="M-6 -39 h12" stroke="#9fe8ff" stroke-width="4"/>
      <text class="wp-mate-letter" y="-8" text-anchor="middle" data-mate-letter></text>
      <circle class="wp-mate-claimer" cx="-25" cy="-22" r="8" fill="#050810" stroke="#e6f0ff" stroke-width="2.4"/>
      <path class="wp-mate-mark" d="M-16 -118 H16 V-100 H32 L0 -74 L-32 -100 H-16 Z" fill="#e6f4ff" stroke="#0b1c1a" stroke-width="2.5" stroke-linejoin="round"/>
      <g transform="translate(0 -62)"><rect class="wp-mate-plate" x="-26" y="-11" width="52" height="17" rx="8"/><text class="wp-mate-name" y="2" text-anchor="middle" data-mate-name></text></g>
    </g>`;
}

// The whole picture as one SVG text.
function pictureHtml() {
  let slabs = "";
  let foes = "";
  let mates = "";
  for (let index = 0; index < 3; index += 1) {
    slabs += slabHtml(index);
    foes += foesHtml(index);
    mates += mateHtml(index);
  }
  return `
    <svg class="wp-picture" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="wpHall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#021917"/><stop offset="0.6" stop-color="#0b3d37"/><stop offset="1" stop-color="#135a4c"/></linearGradient>
        <linearGradient id="wpFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f5a4f"/><stop offset="1" stop-color="#0c2f2a"/></linearGradient>
        <linearGradient id="wpSlab" x1="0" y1="0" x2="1" y2="0.3"><stop offset="0" stop-color="#75957d"/><stop offset="0.5" stop-color="#3f7462"/><stop offset="1" stop-color="#204f45"/></linearGradient>
        <linearGradient id="wpOrange" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7a3c17"/><stop offset="1" stop-color="#c06a2c"/></linearGradient>
        <radialGradient id="wpHalo"><stop offset="0.5" stop-color="#a9d8d2" stop-opacity="0.4"/><stop offset="1" stop-color="#a9d8d2" stop-opacity="0"/></radialGradient>
        <radialGradient id="wpAura"><stop offset="0" stop-color="#d6e84a" stop-opacity="0.4"/><stop offset="1" stop-color="#a0af43" stop-opacity="0.12"/></radialGradient>
        <linearGradient id="wpBeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf0" stop-opacity="0.9"/><stop offset="1" stop-color="#fffaf0" stop-opacity="0.2"/></linearGradient>
      </defs>
      <rect width="${WIDTH}" height="340" fill="url(#wpHall)"/>
      ${rocksHtml(16, 280, 230, "#0a332e", 1)}
      <path d="M552 256 C520 190 566 160 584 40 M656 256 C690 190 642 160 624 40" fill="none" stroke="#2c5a48" stroke-width="16"/>
      ${sphereHtml()}
      <path class="wp-portal" d="M588 262 L570 214 L584 164 H624 L638 214 L620 262 Z" fill="#021513" stroke="#d4ffdc" stroke-width="7" stroke-linejoin="round"/>
      ${bossHtml()}
      <path d="M170 262 H790 L806 282 H154 Z" fill="#6f9685"/><path d="M154 282 H806 V292 H154 Z" fill="#17463c"/><path d="M160 287 H800" stroke="#9fc4ae" stroke-width="3" stroke-dasharray="5 6"/>
      <rect x="180" y="292" width="600" height="48" fill="#0f3b34"/><rect x="560" y="296" width="40" height="44" fill="#021513"/>
      <circle cx="200" cy="256" r="6" fill="#fff1cf"/><circle cx="762" cy="256" r="6" fill="#fff1cf"/>
      <rect y="336" width="${WIDTH}" height="204" fill="url(#wpFloor)"/>
      <ellipse cx="480" cy="410" rx="240" ry="86" fill="#5f8775"/><ellipse cx="480" cy="410" rx="226" ry="79" fill="none" stroke="#17463c" stroke-width="4"/>
      <path d="M480 410 L700 372 A240 86 0 0 1 640 474 Z M480 410 L262 446 A240 86 0 0 1 300 352 Z" fill="#c1a580" opacity="0.45"/>
      <path d="M0 176 H116 Q136 196 116 214 H0 Z" fill="url(#wpOrange)"/><path d="M0 194 H124" stroke="#33180a" stroke-width="7" stroke-dasharray="6 6"/><path d="M0 214 H92 V392 H0 Z" fill="url(#wpOrange)"/><path d="M4 222 H92" stroke="#33180a" stroke-width="16" stroke-dasharray="5 7"/>
      <path d="M960 40 L902 60 L872 250 L900 372 H960 Z" fill="url(#wpOrange)" opacity="0.7"/>
      <path class="wp-beam" d="M600 96 L-160 560 H1160 Z" fill="url(#wpBeam)"/>
      ${slabs}${foes}${guardHtml()}${mates}
      ${rocksHtml(13, 550, 66, "#041f1c", 300)}
      <rect class="wp-flash" width="${WIDTH}" height="${HEIGHT}" fill="#fffaf0"/>
    </svg>`;
}

// Changes an attribute only when it is different, which keeps updates cheap.
function setAttribute(element, name, value) {
  if (element.getAttribute(name) !== value) {
    element.setAttribute(name, value);
  }
}

// Changes an element's words only when they are different.
function setText(element, text) {
  if (element.textContent !== text) {
    element.textContent = text;
  }
}

// Draws the picture into `host`. See the top of the file for what it returns.
export function createPicture(host, { isMotionReduced = false, onPress }) {
  const holder = document.createElement("div");
  holder.className = "wp-picture-holder";
  holder.innerHTML = pictureHtml();
  host.appendChild(holder);
  const picture = holder.querySelector("svg");
  const slabs = Array.from(holder.querySelectorAll("[data-slab]"));
  const plates = Array.from(holder.querySelectorAll("[data-plate]"));
  const foes = Array.from(holder.querySelectorAll("[data-foe]"));
  const mates = Array.from(holder.querySelectorAll("[data-mate]"));
  const guard = holder.querySelector("[data-guard]");
  const claimer = holder.querySelector("[data-claimer]");
  let lastView = null;

  function setMotionReduced(isReduced) {
    holder.classList.toggle("is-still", isReduced);
  }
  setMotionReduced(isMotionReduced);

  // Turns a press on something in the picture into the move it stands for.
  function onClick(event) {
    const thing = event.target.closest("[data-press]");
    if (thing === null || lastView === null) {
      return;
    }
    const kind = thing.getAttribute("data-press");
    const number = Number(thing.getAttribute("data-press-n"));
    const you = lastView.guardians[lastView.you];
    if (kind === "plate") {
      if (lastView.phase === "damage") {
        onPress({ k: "run", n: number });
      } else if (lastView.phase === "read" && number === you.side) {
        if (you.isOnPlate) {
          onPress({ k: "off" });
        } else {
          onPress({ k: "on" });
        }
      }
      return;
    }
    if (kind === "hide") {
      if (lastView.phase === "oculus") {
        onPress({ k: "hide", n: number });
      } else if (lastView.phase === "damage") {
        onPress({ k: "run", n: number });
      }
      return;
    }
    if (kind === "foe") {
      onPress({ k: "foe", n: number });
      return;
    }
    onPress({ k: kind });
  }
  holder.addEventListener("click", onClick);

  // The monoliths: whole or gone, and lit only when this player can see it.
  function updateSlabs(view) {
    let sees = null;
    if (view.read !== null) {
      sees = view.read.sees;
    }
    for (let side = 0; side < slabs.length; side += 1) {
      let seen;
      if (sees !== null) {
        seen = sees.find((entry) => {
          return entry.side === side;
        });
      }
      const isSpent = view.monoliths[side].isSpent;
      const isLit = seen !== undefined && seen.isLit;
      let word = "";
      if (seen !== undefined) {
        word = "Dark";
        if (isLit) {
          word = "Lit";
          if (isSpent) {
            word = "Lit, gone";
          }
        }
      }
      slabs[side].classList.toggle("is-spent", isSpent);
      slabs[side].classList.toggle("is-lit", isLit);
      slabs[side].classList.toggle("is-seen", seen !== undefined);
      setText(slabs[side].querySelector("[data-slab-word]"), word);
      const isHeld = view.read !== null && view.read.heldSides.includes(side);
      const isStoodOn = view.guardians.some((member) => {
        return member.isOnPlate && member.side === side;
      });
      plates[side].classList.toggle("is-on", isStoodOn || isHeld);
    }
  }

  // The Wizards and Knights, with the hits each has left.
  function updateFoes(view) {
    for (let index = 0; index < foes.length; index += 1) {
      let hits = 0;
      if (view.foes !== null) {
        hits = view.foes[index].hits;
      }
      const label = foes[index].querySelector("[data-foe-hits]");
      const before = Number(label.textContent);
      foes[index].classList.toggle("is-down", hits === 0);
      if (hits < before) {
        // Starts the little knock again on every hit.
        foes[index].classList.remove("is-hit");
        foes[index].getBoundingClientRect();
        foes[index].classList.add("is-hit");
      }
      setText(label, String(hits));
    }
  }

  // The Blightguard and the Claimer it leaves behind.
  function updateGuard(view) {
    const damage = view.damage;
    const hasGuard = damage !== null && damage.guard !== null;
    const hasClaimer = damage !== null && damage.claimerAt !== null;
    guard.classList.toggle("is-up", hasGuard);
    claimer.classList.toggle("is-up", hasClaimer);
    if (hasGuard) {
      setAttribute(guard, "transform", `translate(${SIDE_CENTRES[damage.guard.side] + 98} 356)`);
      setText(guard.querySelector("[data-guard-hits]"), String(damage.guard.hits));
    }
    if (hasClaimer) {
      setAttribute(claimer, "transform", `translate(${SIDE_CENTRES[damage.claimerAt] + 98} 366)`);
    }
  }

  // Whether the Brand's holder gets the arrow: when this player carries the Claimer, or once a bot
  // has said that it's about to take the Brand.
  function isClaimMarked(view) {
    return view.damage !== null && (view.guardians[view.you].hasClaimer || view.damage.isClaimCalled);
  }

  // Everybody on the team: where they stand or run to, and what they carry.
  function updateMates(view, time) {
    for (let index = 0; index < mates.length; index += 1) {
      const member = view.guardians[index];
      const mate = mates[index];
      let side = member.side;
      let travel = 260;
      if (member.to !== null) {
        side = member.to;
        travel = Math.max(120, member.arriveAt - time);
      }
      let left = SIDE_CENTRES[side] + TEAM_OFFSETS[index];
      let top = TEAM_LINE;
      if (member.isOnPlate) {
        left = SIDE_CENTRES[side];
        top = PLATE_LINE + 4;
      }
      if (member.hiddenAt !== null || (view.phase === "oculus" && member.to !== null)) {
        left = SIDE_CENTRES[side] + TEAM_OFFSETS[index] * 0.7;
        top = HIDING_LINE + index * 4;
      }
      const place = `translate(${left}px, ${top}px)`;
      if (mate.style.transform !== place) {
        mate.style.setProperty("--wp-travel", `${Math.round(travel)}ms`);
        mate.style.transform = place;
      }
      mate.classList.toggle("is-running", member.to !== null);
      mate.classList.toggle("is-down", !member.isAlive);
      mate.classList.toggle("has-brand", member.hasBrand);
      mate.classList.toggle("has-claimer", member.hasClaimer);
      mate.classList.toggle("is-marked", member.hasBrand && isClaimMarked(view));
      mate.classList.toggle("is-you", member.isYou);
      let name = member.name;
      if (member.isYou) {
        name = "You";
      }
      setText(mate.querySelector("[data-mate-letter]"), String(index + 1));
      setText(mate.querySelector("[data-mate-name]"), name.slice(0, 7));
    }
  }

  return {
    // Draws one view. `time` is the game clock now, for how long a run still takes.
    update(view, time) {
      lastView = view;
      setAttribute(picture, "data-phase", view.phase);
      setAttribute(picture, "data-round", String(view.round));
      const isBeaten = view.result !== null && view.result.isWon;
      picture.classList.toggle("is-beaten", isBeaten);
      picture.classList.toggle("is-lost", view.result !== null && !view.result.isWon);
      picture.classList.toggle("is-hurtable", view.damage !== null && view.damage.isInAura);
      updateSlabs(view);
      updateFoes(view);
      updateGuard(view);
      updateMates(view, time);
    },
    setMotionReduced,
    destroy() {
      holder.removeEventListener("click", onClick);
      holder.remove();
    },
  };
}
