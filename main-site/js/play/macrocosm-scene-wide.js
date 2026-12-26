// The measures of Macrocosm's hall at the size of the real one, for Explore. The game has a
// floor of its own at about half this size, so that all four triangles fit in one picture
// (macrocosm-scene-room.js); only a visitor in Explore walks this one. What stands on it is
// built in js/explore/rooms/macrocosm-*.js.
//
// Metres: x to the right, y up, z towards the entrance. The front plate is near (0, 0, 0).

// Where the lamps stand on the walkway's kerbs: in pairs, one pair every so many metres.
const LAMP_ROWS = { first: 10, step: 15, count: 8, aside: 5.2, height: 0.34 };

// Every lamp as [x, y, z].
function findLamps() {
  const spots = [];
  for (let row = 0; row < LAMP_ROWS.count; row += 1) {
    for (const side of [-1, 1]) {
      spots.push([side * LAMP_ROWS.aside, LAMP_ROWS.height, LAMP_ROWS.first + row * LAMP_ROWS.step]);
    }
  }
  return spots;
}

export const WIDE_LAYOUT = {
  // The middles of the four triangles: left near, right near, left far, right far.
  triangles: [[-31, 0.3, 7], [31, 0.3, 7], [-36, 5, -45], [36, 5, -45]],
  // Where the planets of a left triangle hang from its middle. The right side is its mirror image.
  corners: [[9.6, 6.4], [-8.2, 6.2], [-2.4, -9.6]],
  // How far each planet hangs from its corner, so that no two triangles look the same.
  shifts: [
    [0.8, 0.4, 0.8], [-0.6, 2.6, 0], [-0.6, 1.4, -0.6], [0.4, 1.6, 0.6], [0.9, 3.4, -0.8], [0.6, -0.4, 0.8],
    [0.8, -1, 0], [-0.9, 1.9, 0.4], [0.2, 0.6, -1.2], [-1.2, 1.5, 0.6], [1.1, -1.2, 0], [0.8, 2.2, -1],
  ],
  triangleHeight: 9.4,
  // The middles of the three plates: left, front, right.
  plates: [[-13.5, 0.03, -10], [0, 0.03, 0.8], [13.5, 0.03, -10]],
  plateHeights: [12.6, 17.5, 12.2],
  // How much larger the discs of the plates are than the game's: 6.1 metres across.
  plateSize: 1.76,
  // The planets: over the near triangles, the far ones, the outer plates and the front plate.
  radii: { near: 3.5, far: 3.1, middle: 3.2, front: 3.7 },
  // The curtain of darkness, and the door tower behind it.
  curtain: { z: -62.5, from: -30, to: 14, middle: 1, foot: -14, top: 84, fadeFrom: -9, fadeTo: -27, towerTop: 17.4, gap: 2.9, mist: 1.15 },
  tower: { at: [1, 6.3, -63.9], size: 1, length: 26 },
  // One pale shaft of light over the front plate. It only shows from the curtain's side.
  beams: { count: 3, at: [0.6, 34, -4], step: [0.8, 0, 5], wide: 13, tall: 80, isFromBehind: true },
  lampSpots: findLamps(),
  key: { from: [22, 62, -118], to: [0, 0, -14], half: 76, near: 20, far: 260, normalBias: 0.16, power: 0.62 },
};
