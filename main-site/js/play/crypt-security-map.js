// Crypt Security: the still map of the hall, drawn as SVG. The play screen shows it while the 3D
// room loads, and for good when there's no WebGL. It has the same shape as the room of
// crypt-security-scene.js, draws only from a view, and everything on it can be pressed.
// The buttons under it do the same things and carry the names, so a screen reader skips the map.

import { FUSE_NAMES, PANEL_NAMES } from "../games/crypt-security.js";
import {
  COLUMNS, DARK_DECKS, DARK_WALLS, DOOR_BLOCK, FREE_BLOCKS, freeBlockPath, FUSES, LIGHT_WALLS, LONG_WALLS, outlinePoints, PANELS, PIPE_RACKS, RACK_WALL, RED_PANELS, SERVERS_BELOW,
  SERVITOR_SPOTS, SUNKEN_EDGE, TERMINALS, VANDAL_SPOTS, WALL_LINE,
} from "./crypt-security-scene-plan.js";

// The two augments as little signs: a figure with a cog round its head, and a face over a cone.
export const AUGMENT_ART = {
  o: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="8" r="3.2"/><path d="M11 1.6a6.4 6.4 0 0 1 6.4 6.4h-2.2A4.2 4.2 0 1 0 8 11l-1.6 1.6A6.4 6.4 0 0 1 11 1.6zM5 22c0-6 2-9.4 6-9.4 2 0 3.5 1 4.2 2.600l3.3-2.7 1.3 1.600L16 17.700V22z"/><path d="M20.5 7.500l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg>`,
  s: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 7.500C5 3.5 8.5 2 12 2s7 1.5 10 5.500c-3 3.6-6.5 5-10 5S5 11.1 2 7.500zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" fill-rule="evenodd"/><path d="M7.5 14.300h9L13 22h-2z"/></svg>`,
};

// Corners as the text of an SVG polygon.
function cornersText(points) {
  return points.map(([x, z]) => {
    return `${x.toFixed(1)},${z.toFixed(1)}`;
  }).join(" ");
}

// The eight corners round a column.
function windowText(x, z) {
  const points = [];
  for (let index = 0; index < 8; index += 1) {
    const angle = Math.PI / 8 + (index * Math.PI) / 4;
    points.push([x + Math.cos(angle) * 1.9, z + Math.sin(angle) * 1.9]);
  }
  return cornersText(points);
}

// The upper floor, with everything on it that can change.
function upstairsHtml() {
  let html = `<g data-floor="up"><polygon class="cs-map-light" points="${cornersText(outlinePoints(0, 16))}"/>`;
  html += `<clipPath id="csMapDark"><polygon points="-30,-30 -1.6,-30 -1.6,-7.4 0,-3.1 0,30 -30,30"/></clipPath><g clip-path="url(#csMapDark)"><polygon class="cs-map-dark" points="${cornersText(outlinePoints(0, 16))}"/>`;
  for (const deck of DARK_DECKS) {
    html += `<polygon class="cs-map-deck" points="${cornersText(deck)}"/>`;
  }
  html += `</g><polygon class="cs-map-sunken" points="${cornersText(SUNKEN_EDGE)}"/><polyline class="cs-map-wall" points="${cornersText(WALL_LINE)}"/>`;
  html += `<rect class="cs-map-block" x="${DOOR_BLOCK.left}" y="${DOOR_BLOCK.top}" width="7.4" height="6.6"/>`;
  for (const side of [1, 2]) {
    COLUMNS[side].forEach(([x, z], index) => {
      html += `<g data-side="${side}" data-press="look" data-n="${index}"><polygon class="cs-map-window" points="${windowText(x, z)}"/><text x="${x}" y="${z + 0.7}">${index + 1}</text></g>`;
    });
    const terminal = TERMINALS[side];
    html += `<g data-side="${side}" data-press="terminal"><circle class="cs-map-terminal" cx="${terminal.x}" cy="${terminal.z}" r="1.7"/></g>`;
    const door = RED_PANELS[side - 1];
    html += `<g data-side="${side}" data-press="door"><rect class="cs-map-red" x="${door[0] - 0.7}" y="${door[2] - 0.6}" width="1.4" height="4"/></g>`;
    html += `<g data-side="${side}" data-press="vandal"><circle class="cs-map-vandal" cx="${VANDAL_SPOTS[side][0]}" cy="${VANDAL_SPOTS[side][2]}" r="1.7"/><text x="${VANDAL_SPOTS[side][0]}" y="${VANDAL_SPOTS[side][2] + 0.7}">V</text></g>`;
    html += `<g data-side="${side}" data-press="serv"><circle class="cs-map-servitor" cx="${SERVITOR_SPOTS[side][0]}" cy="${SERVITOR_SPOTS[side][2]}" r="2"/><text x="${SERVITOR_SPOTS[side][0]}" y="${SERVITOR_SPOTS[side][2] + 0.7}">S</text></g>`;
  }
  FUSES.forEach(([x, z], fuse) => {
    let side = 1;
    if (fuse > 2) {
      side = 2;
    }
    html += `<g data-side="${side}" data-press="fire" data-n="${fuse}"><circle class="cs-map-fuse" cx="${x}" cy="${z}" r="1.5"/><text x="${x}" y="${z + 0.7}">${FUSE_NAMES[fuse].split(" ")[1][0].toUpperCase()}</text></g>`;
  });
  return `${html}<text class="cs-map-word" x="-13" y="20">Dark</text><text class="cs-map-word" x="13" y="20">Light</text></g>`;
}

// The basement, with its keypads and the six lights over the terminal.
function basementHtml() {
  // Without the corners beside the long walls, so the south wall is one straight line.
  const rooms = [...DARK_WALLS, ...LIGHT_WALLS].filter(([x, z]) => { return Math.abs(x) > 8 || z < 0; });
  let html = `<g data-floor="down"><polygon class="cs-map-below" points="${cornersText(rooms)}"/>`;
  for (const block of FREE_BLOCKS) {
    html += `<polygon class="cs-map-block" points="${cornersText(freeBlockPath(block))}"/>`;
  }
  const { x: longX, width, north, south } = LONG_WALLS;
  for (const side of [-1, 1]) {
    html += `<rect class="cs-map-block" x="${side * longX - width / 2}" y="${north}" width="${width}" height="${south - north}"/>`;
  }
  for (const [tip, z] of PIPE_RACKS) {
    html += `<rect class="cs-map-block" x="${tip}" y="${z - 0.9}" width="${RACK_WALL - tip}" height="1.8" rx="0.9"/>`;
  }
  for (const [x, z] of SERVERS_BELOW) {
    html += `<rect class="cs-map-block" x="${x - 0.75}" y="${z - 0.75}" width="1.5" height="1.5"/>`;
  }
  for (const [x, z] of COLUMNS[2]) {
    html += `<circle class="cs-map-lamp" cx="${x}" cy="${z}" r="0.8"/>`;
  }
  html += `<g data-press="terminal"><circle class="cs-map-terminal" cx="0" cy="-2" r="1.7"/></g>`;
  PANELS.forEach((panel, index) => {
    html += `<g data-press="shoot" data-n="${index}"><rect class="cs-map-pad" x="${panel.x - 1.6}" y="${panel.z - 1.2}" width="3.2" height="2.4" rx="0.4"/><text x="${panel.x}" y="${panel.z + 0.7}">${PANEL_NAMES[index]}</text></g>`;
  });
  FUSE_NAMES.forEach((name, fuse) => {
    let x = -4.3 + fuse * 1.5;
    if (fuse > 2) {
      x += 1.1;
    }
    html += `<g data-lamp="${fuse}"><rect class="cs-map-niche" x="${x - 0.5}" y="3" width="1" height="3.4" rx="0.5"/></g>`;
  });
  return `${html}<text class="cs-map-word" x="-13" y="17">Dark side</text><text class="cs-map-word" x="13" y="17">Light side</text></g>`;
}

// Builds the map inside `host`. onPress(target) gets the same targets as the 3D room's.
export function createMap(host, { onPress }) {
  const holder = document.createElement("div");
  holder.className = "cs-map-holder";
  holder.innerHTML = `<svg class="cs-map" viewBox="-29 -24 58 48" aria-hidden="true">${upstairsHtml()}${basementHtml()}</svg>`;
  host.prepend(holder);
  const svg = holder.firstElementChild;
  let view = null;

  // The move a press on the map stands for, or null.
  function targetOf(group) {
    const kind = group.getAttribute("data-press");
    if (kind === "terminal") {
      return { k: "terminal" };
    }
    if (kind === "door") {
      if (view.phase === "escape") {
        return { k: "free" };
      }
      return { k: "enter" };
    }
    if (group.hasAttribute("data-n")) {
      return { k: kind, n: Number(group.getAttribute("data-n")) };
    }
    return { k: kind };
  }

  function onPointerDown(event) {
    const group = event.target.closest("[data-press]");
    if (group === null || view === null || event.button !== 0) {
      return;
    }
    if (group.hasAttribute("data-side") && Number(group.getAttribute("data-side")) !== view.place && view.place !== 0) {
      return;
    }
    onPress(targetOf(group));
  }
  svg.addEventListener("pointerdown", onPointerDown);

  // Shows or hides the things of one kind, and gives them their classes.
  function dress(kind, tell) {
    for (const group of svg.querySelectorAll(`[data-press="${kind}"]`)) {
      tell(group, Number(group.getAttribute("data-side")), Number(group.getAttribute("data-n")));
    }
  }

  function update(next) {
    view = next;
    const isBelow = view.basement !== null && view.basement.isInside;
    svg.setAttribute("data-shows", "up");
    if (isBelow) {
      svg.setAttribute("data-shows", "down");
    }
    svg.setAttribute("data-place", String(view.place));
    const room = view.room;
    dress("look", (group, side, index) => {
      const isHere = room !== null && side === view.place;
      group.classList.toggle("is-on", isHere && room.window !== null && room.window.n === index);
      group.classList.toggle("is-glowing", isHere && room.window !== null && room.window.n === index && room.glows.length > 0);
    });
    dress("vandal", (group, side) => {
      group.classList.toggle("is-hidden", room === null || side !== view.place || !room.hasVandal);
    });
    dress("serv", (group, side) => {
      group.classList.toggle("is-hidden", room === null || side !== view.place || !room.hasServitor);
    });
    dress("fire", (group, side, fuse) => {
      let seen = { isShut: false, hits: 0, isFar: true };
      if (room !== null && side === view.place) {
        seen = room.fuses.find((entry) => {
          return entry.n === fuse;
        });
      }
      group.classList.toggle("is-shut", seen.isShut);
      group.classList.toggle("is-open", view.phase === "fuses" && seen.isFar !== true && !seen.isShut);
      group.classList.toggle("is-hurt", seen.hits > 0);
    });
    dress("terminal", (group) => {
      group.classList.toggle("is-blocked", view.terminal !== null && view.terminal.isBlocked);
    });
    dress("shoot", (group, side, panel) => {
      if (!isBelow) {
        return;
      }
      group.classList.toggle("is-done", view.basement.panels[panel].isDone);
      group.classList.toggle("is-wrong", view.basement.panels[panel].isWrong);
    });
    for (const lamp of svg.querySelectorAll("[data-lamp]")) {
      lamp.classList.toggle("is-lit", isBelow && view.basement.lights === Number(lamp.getAttribute("data-lamp")));
    }
  }

  return {
    update,
    setMotionReduced() {},
    resize() {},
    turnBy() {},
    turnRound() {},
    lookAt() {},
    noteShot() {},
    destroy() {
      svg.removeEventListener("pointerdown", onPointerDown);
      holder.remove();
    },
    isWebGl() {
      return false;
    },
  };
}
