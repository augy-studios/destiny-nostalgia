// The small drawings of Reestablish Power's panel: the Arctrician badge and the map of the
// town with its cables. The map is only there to look at: the play screen lays a real
// button over every place on it.

import { BOXES, CRAWLSPACE, EDGE, HATCH, LAB, LEFT_FAR_ROOF, LEFT_HALL, LEFT_ROOF, LOW_ROOM, RAVINE, RIGHT_FAR_ROOF, RIGHT_HALL, RIGHT_ROOF, SPIRE_END, STREET, TOP_ROOM, TUNNEL } from "../games/reestablish-power-map.js";

export const MAP_WIDTH = 360;
export const MAP_HEIGHT = 344;

// Where every place is on the map, with its short name. The town is seen from above with the
// Spire at the top. Places on top of each other are pulled apart, so that a finger can hit each.
export const MAP_PLACES = [
  { spot: SPIRE_END, name: "Spire end", at: [204, 34], layer: "ground" },
  { spot: TOP_ROOM, name: "Top room", at: [74, 76], layer: "roof" },
  { spot: LEFT_FAR_ROOF, name: "Roof", at: [136, 76], layer: "roof" },
  { spot: HATCH, name: "Hatch", at: [204, 100], layer: "ground" },
  { spot: RIGHT_FAR_ROOF, name: "Roof", at: [270, 76], layer: "roof" },
  { spot: LAB, name: "Lab", at: [330, 76], layer: "roof" },
  { spot: RAVINE, name: "Ravine", at: [30, 146], layer: "ground" },
  { spot: TUNNEL, name: "Tunnel", at: [84, 146], layer: "ground" },
  { spot: LEFT_HALL, name: "Building", at: [140, 146], layer: "ground" },
  { spot: BOXES, name: "Boxes", at: [262, 146], layer: "ground" },
  { spot: LEFT_ROOF, name: "Roof", at: [130, 218], layer: "roof" },
  { spot: STREET, name: "Street", at: [196, 200], layer: "ground" },
  { spot: RIGHT_ROOF, name: "Roof", at: [258, 214], layer: "roof" },
  { spot: RIGHT_HALL, name: "Building", at: [322, 200], layer: "ground" },
  { spot: LOW_ROOM, name: "Small room", at: [130, 290], layer: "roof" },
  { spot: EDGE, name: "Edge of town", at: [204, 312], layer: "ground" },
  { spot: CRAWLSPACE, name: "Under floor", at: [322, 262], layer: "under" },
];

// The outlines of the buildings and roofs: [x, y, width, height, what it is].
const BLOCKS = [
  [44, 44, 132, 130, "house"],
  [100, 184, 66, 66, "house"],
  [102, 262, 58, 54, "house"],
  [232, 44, 126, 66, "house"],
  [230, 176, 126, 62, "house"],
  [290, 240, 64, 46, "under"],
  [176, 66, 56, 52, "hatch"],
];

// How far each circuit's line stands off the middle of a place, so that they don't cover each other.
const LINE_OFFSETS = [[-6, -4], [-4, 7], [6, -5], [5, 7]];

const PLACE_OF = new Map(MAP_PLACES.map((place) => {
  return [place.spot, place.at];
}));

function pointOf(spot, circuit) {
  const [x, y] = PLACE_OF.get(spot);
  const [across, down] = LINE_OFFSETS[circuit];
  return [x + across, y + down];
}

// One circuit's cable: a line for every stretch both of whose ends are known, and a dotted
// stub where nobody knows how it goes on.
function cableHtml(circuit, index, cablesLit) {
  const parts = [];
  circuit.path.forEach((spot, step) => {
    const next = circuit.path[step + 1];
    if (next === undefined || spot === next) {
      return;
    }
    let className = "rp-line";
    if (cablesLit(index, step + 1)) {
      className += " is-lit";
    }
    if (spot !== null && next !== null) {
      const [fromX, fromY] = pointOf(spot, index);
      const [toX, toY] = pointOf(next, index);
      parts.push(`<path class="${className}" d="M${fromX} ${fromY}L${toX} ${toY}"/>`);
      return;
    }
    let known = spot;
    if (known === null) {
      known = next;
    }
    if (known !== null) {
      const [x, y] = pointOf(known, index);
      parts.push(`<path class="rp-line is-unknown" d="M${x} ${y}l${LINE_OFFSETS[index][0] * 4} ${LINE_OFFSETS[index][1] * 3}"/>`);
    }
  });
  return parts.join("");
}

// The map's drawing. cablesLit(circuit, step) says whether the cable coming into that step
// of the circuit's way is lit. walkTo is where you're going, or null.
export function mapHtml(view, cablesLit, walkTo) {
  const blocks = BLOCKS.map(([x, y, width, height, kind]) => {
    return `<rect class="rp-block rp-block-${kind}" x="${x}" y="${y}" width="${width}" height="${height}" rx="9"/>`;
  }).join("");
  const cables = view.circuits.map((circuit, index) => {
    return cableHtml(circuit, index, cablesLit);
  }).join("");
  const marks = [];
  for (const node of view.nodes) {
    if (node.place !== null) {
      const [x, y] = pointOf(node.spots[0], node.circuit);
      let className = "rp-map-node";
      if (node.hasPower) {
        className += " is-lit";
      }
      const shift = (node.order % 3) * 5 - 5;
      marks.push(`<path class="${className}" d="M${x + shift} ${y - 5}l5 5-5 5-5-5z"/>`);
    }
  }
  let walk = "";
  if (walkTo !== null) {
    const [fromX, fromY] = PLACE_OF.get(view.spot);
    const [toX, toY] = PLACE_OF.get(walkTo);
    walk = `<path class="rp-walk" d="M${fromX} ${fromY}L${toX} ${toY}"/>`;
  }
  return `<svg class="rp-map-art" viewBox="0 0 ${MAP_WIDTH} ${MAP_HEIGHT}" aria-hidden="true" focusable="false">
    <path class="rp-spire" d="M190 0h28l5 16h-38z"/>${blocks}
    <path class="rp-bridge" d="M130 246v20"/>${cables}${walk}${marks.join("")}</svg>`;
}

// The green badge of Arctrician: a hexagon with a bolt.
export function badgeHtml() {
  return '<svg class="rp-badge" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="rp-badge-edge" d="M12 1.5l9 5.2v10.6l-9 5.2-9-5.2V6.7z"/><path class="rp-badge-bolt" d="M13.6 4.5L6.800 13.200h4.300l-.9 6.300 7-9h-4.500z"/></svg>';
}
