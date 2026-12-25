// Explore: doors that lead from one place to another, where the game goes on from
// one to the next: out of the station hall in Clarity Control lies the long way
// over the Morning Star. Pure sums; screen.js changes the place.
//
// Every row of MAP_DOORS is the door of one map:
//   to       the map behind it
//   area     the hall it is in (0 where a map is a single hall)
//   near     the box [[left, right], [bottom, top], [back, front]] before it, in which
//            one is told where it leads
//   through  the box at its far end that takes one there
//   out      where whoever comes out of it arrives: { at, yaw }
//   hint     what one is told
export const MAP_DOORS = {
  "clarity-control": {
    to: "morning-star",
    area: 1,
    near: [[20.4, 31.6], [-0.6, 5], [-10.2, -3.8]],
    through: [[28.2, 31.6], [-0.6, 4.6], [-9.6, -4.4]],
    out: { at: [18.6, 1.6, -7], yaw: Math.PI / 2 },
    hint: "This airlock leads to the jumping puzzle on the Morning Star.",
  },
  "morning-star": {
    to: "clarity-control",
    area: 0,
    near: [[-5, 2.4], [-2.2, 3], [297.6, 303.4]],
    through: [[-5, -1.3], [-2.2, 3], [298, 303]],
    out: { at: [3.6, 0.1, 300.5], yaw: -Math.PI / 2 },
    hint: "This door leads back to the hall where you fight Atraks-1.",
  },
};

// Those who come out together stand in two rows, this many metres apart, and as
// many deep as there are places in a party.
const ROW_GAP = 1.6;
const SIDE_GAP = 0.9;
const ROWS = 4;

function isInside({ x, y, z }, [[left, right], [bottom, top], [back, front]]) {
  return x > left && x < right && y > bottom && y < top && z > back && z < front;
}

// Where somebody arrives in `mapId` who comes from the map `from`: { at, yaw, pitch,
// area }, or null when no door joins the two. `seat` is their place among those who
// come along.
export function arrivalFrom(from, mapId, seat = 0) {
  if (!Object.hasOwn(MAP_DOORS, mapId) || MAP_DOORS[mapId].to !== from) {
    return null;
  }
  const { out, area } = MAP_DOORS[mapId];
  const row = Math.floor(seat / 2) % ROWS;
  let side = -SIDE_GAP;
  if (seat % 2 === 1) {
    side = SIDE_GAP;
  }
  if (seat === 0) {
    side = 0;
  }
  const aheadX = -Math.sin(out.yaw);
  const aheadZ = -Math.cos(out.yaw);
  const at = [out.at[0] + aheadX * row * ROW_GAP - aheadZ * side, out.at[1], out.at[2] + aheadZ * row * ROW_GAP + aheadX * side];
  return { at, yaw: out.yaw, pitch: 0, area };
}

// The door of a map, or null when it has none. feel(place, area) is called once a
// frame and returns "" most of the time, "near" once when one comes up to the door,
// and "through" once when one goes through it. Whoever has just come out of it has
// to leave it first.
export function createMapDoor(mapId) {
  if (!Object.hasOwn(MAP_DOORS, mapId)) {
    return null;
  }
  const door = MAP_DOORS[mapId];
  let hasToldNear = false;
  let isAwake = false;
  return {
    to: door.to,
    hint: door.hint,
    feel(place, area) {
      if (area !== door.area || !isInside(place, door.near)) {
        isAwake = true;
        hasToldNear = false;
        return "";
      }
      if (!isAwake) {
        return "";
      }
      if (!hasToldNear) {
        hasToldNear = true;
        return "near";
      }
      if (isInside(place, door.through)) {
        isAwake = false;
        return "through";
      }
      return "";
    },
  };
}
