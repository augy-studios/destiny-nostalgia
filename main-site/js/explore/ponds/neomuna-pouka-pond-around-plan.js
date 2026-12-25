// Explore: where things stand in the Hall of Heroes round the Pouka Pond (see
// neomuna-pouka-pond-around.js), in metres. The pond of Fishing is about twice as wide
// as the real one, so the hall behind it is drawn out by about a third as a middle way.
//
// Seen from above, -z is the waterfall:
//
//               waterfall
//      alcove     POND     alcove
//    passage ->   RING   -> doorway -> memorial room
//      lounge             nook

// The inner faces of the hall's walls and its ceiling. The pond's own room ends at z 2.
export const HALL = { sideX: 15.93, backZ: 34, pondBackZ: -27.2, top: 10, ceilingX: 10.2, wallTop: 8.05, thick: 0.75 };
// The round floor behind the pond, on the line from the way in to the doorway.
export const RING = { x: 0, z: 8, radius: 11 };
// The doorway to the memorial room and the square door of the way in.
export const DOORWAY = { z: 8, depth: 3.2 };
export const ENTRANCE = { z: 8, halfWide: 1.85, high: 3.7 };
// The two slots like a T lying on its side, left and right of the doorway.
export const SLOTS = [{ z: -1.1, toward: 1 }, { z: 17.1, toward: -1 }];
export const SKYLIGHT = { fromX: -3.2, toX: 3.2, fromZ: 0.6, toZ: 15.4, roof: 12.6 };
export const NOOK = { x: 8.9, z: 27.2, radius: 6.9 };
export const LOUNGE = { x: -9, z: 28 };
export const MEMORIAL = { fromX: 19.4, toX: 74, halfWide: 27, z: 8, top: 27 };
export const PASSAGE = { fromX: -33, toX: -16.7, halfWide: 5.2, high: 6.4, z: 8 };
