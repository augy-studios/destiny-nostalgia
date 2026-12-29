// Explore: the daylight in the two great doors of the Hangar of the Tower of Destiny 2, as
// an eye used to the dark hall sees it: a pale veil over what lies outside, thicker the
// farther away one stands, and a thin haze just inside the doors. The balcony of the upper
// hall has such a veil too. It is one mesh.
import { HANGAR_AT, RISES, YARD_LOFT } from "./tower-two-climb-plan.js";
import { HANGAR, HANGAR_DOOR } from "./tower-two-plan.js";
import { doorLine } from "./tower-two-hangar-parts.js";

// How far outside its wall each veil hangs: beyond the leaf of the door.
const OUTSIDE = 3.4;
// How far apart the thin sheets of haze inside hang, and how many of them there are.
const EACH = 2.6;
const SHEETS = [2, 3, 4];

// Makes the mesh's geometry for this detail.
export function makeDoorGlare(THREE, detail) {
  const places = [];
  const shares = [];
  const hazes = [];
  const put = (corners, share, isHaze) => {
    for (const [x, y, z] of corners) {
      places.push(x + HANGAR_AT[0], y + HANGAR_AT[1], z);
      shares.push(share);
      hazes.push(isHaze);
    }
  };
  const line = doorLine(detail);
  const floor = 0;
  const middle = (HANGAR_DOOR.left + HANGAR_DOOR.right) / 2;
  for (const [z, out] of [[HANGAR.back, -1], [HANGAR.front, 1]]) {
    const veil = z + out * OUTSIDE;
    for (let index = 0; index < line.length - 1; index += 1) {
      const [one, two] = [line[index], line[index + 1]];
      put([[middle, floor, veil], [one[0], one[1] + floor, veil], [two[0], two[1] + floor, veil]], 0.7, 0);
    }
    const count = SHEETS[detail];
    for (let index = 1; index <= count; index += 1) {
      const at = z - out * (index * EACH + 1);
      const [left, right, top] = [HANGAR.left + 0.1, HANGAR.right - 0.1, floor + HANGAR.top - 0.1];
      const corners = [[left, floor, at], [right, floor, at], [right, top, at], [left, top, at]];
      put([corners[0], corners[1], corners[2], corners[0], corners[2], corners[3]], 0.15 / count, 1);
    }
  }
  // The balcony's veil, in the Tower's own measures.
  const veil = YARD_LOFT.back - OUTSIDE - HANGAR_AT[2];
  const [left, right] = [YARD_LOFT.left - 8 - HANGAR_AT[0], YARD_LOFT.right + 8 - HANGAR_AT[0]];
  const [low, high] = [RISES.loft - 9 - HANGAR_AT[1], RISES.loft + 14 - HANGAR_AT[1]];
  put([[left, low, veil], [right, low, veil], [right, high, veil], [left, low, veil], [right, high, veil], [left, high, veil]], 0.8, 0);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(places), 3));
  geometry.setAttribute("share", new THREE.BufferAttribute(new Float32Array(shares), 1));
  geometry.setAttribute("isHaze", new THREE.BufferAttribute(new Float32Array(hazes), 1));
  return geometry;
}
