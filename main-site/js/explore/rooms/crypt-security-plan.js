// Explore, Restricted: the size and shape of the building round the lab, in
// metres, worked out from the perspective of picture 01 and checked against 02,
// 03 and 06. x goes east, z south, y up, as in the lab's own plan. The front
// with the porch faces north; its round end looks out over the valley.

// The building is long, with straight sides and a round east end. The raid's way
// in shows how long: some hundred metres of rooms lie between its porch and the
// hall. Behind the cliff its walls go on as they do before it, a guess.
export const SHELL = { west: -184, bend: 10, middle: -2.5, wide: 32, deep: 29.5 };
// Round the hall it is this much deeper, from one x to the other.
const BROAD = { from: -84, to: -98, more: 9.5 };
export const EAVE = 8.5;
// The roof climbs over this much depth to these heights: left and right part.
export const ROOF = { inset: 13, top: 23.2, highTop: 24.5 };
// The notch in the roof over the porch, from west to east, and where it begins.
export const NOTCH = { from: -7.6, to: -1.5, share: 0.2, inset: 5.6 };
// The porch: middle, half its width at the eave and at its floor, and its back.
export const PORCH = { x: -3, high: 4.2, low: 7.7, front: -32, back: -24.3, floor: -0.1 };
// The bay of pipes and machines that runs round the wall.
export const BAY = { low: 0.5, high: 3, deep: 1.4 };
// The wall goes on down past the snow of the court.
export const WALL_FOOT = -15;

// The building does not lie square to the hall: from the porch one walks in to
// the south east and then, after one turn, straight to the hall's north east
// corner. So all that stands outside has a frame of its own, the one the numbers
// above are in. This is where the middle of the hall's floor lies in it.
export const HALL_AT = { x: -143, y: -2.75, z: 0.5 };
// How that frame is turned against the hall's own, round y.
export const FRAME_TURN = Math.PI / 4;
const SLANT = Math.SQRT1_2;

// A place of the hall's frame in the building's.
export function toBuilding(x, z) {
  return { x: HALL_AT.x + (x - z) * SLANT, z: HALL_AT.z + (x + z) * SLANT };
}

// And a place of the building's frame in the hall's.
export function toHall(x, z) {
  const [across, along] = [x - HALL_AT.x, z - HALL_AT.z];
  return { x: (across + along) * SLANT, z: (along - across) * SLANT };
}

// How far the long walls stand from the middle line at an x.
export function deepAt(x) {
  const share = Math.min(1, Math.max(0, (BROAD.from - x) / (BROAD.from - BROAD.to)));
  return SHELL.deep + BROAD.more * share * share * (3 - 2 * share);
}

// How far a place lies outside the building's wall; less than 0 is inside.
export function shellGapAt(x, z) {
  const deep = z - SHELL.middle;
  if (x <= SHELL.bend) {
    return Math.max(Math.abs(deep) - deepAt(x), SHELL.west - x);
  }
  const share = Math.hypot((x - SHELL.bend) / SHELL.wide, deep / SHELL.deep);
  return (share - 1) * SHELL.deep;
}

// How high the roof is over a place inside the wall.
export function roofHeightAt(x, z) {
  const share = Math.min(1, Math.max(0, -shellGapAt(x, z) / ROOF.inset));
  return EAVE + (ROOF.top - EAVE) * share;
}

// Half the width of the porch at a height: it is wider at its foot.
export function porchHalfAt(y) {
  const share = Math.min(1, Math.max(0, (y - BAY.high) / (EAVE - BAY.high)));
  return PORCH.low + (PORCH.high - PORCH.low) * share;
}
