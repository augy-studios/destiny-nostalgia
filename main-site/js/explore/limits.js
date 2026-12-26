// Every number of Explore that more than one file uses, in one place. No
// imports, so anything (the lobby, the tests) can read it. Lengths are in
// metres, times in the unit their name says, angles in radians.

/* Flying (flight.js) */

export const ORB_RADIUS = 0.3;
// The eye sits this far above the orb's middle, so that over water the near
// plane never dips under the surface.
export const EYE_ABOVE_MIDDLE = 0.45;
export const CRUISE_SPEED = 5;
// The speeds a player can choose, as shares of the cruising speed. The wheel and
// the keys go through all of them, the button on a phone from the first one up.
export const SPEED_STEPS = [0.5, 1, 2, 3];
export const FIRST_SPEED_STEP = 1;
// Racing: Shift is held, or the thumb is pushed past the stick's ring.
export const FAST_SCALE = 2.5;
// Away from the map everything goes faster: times (1 + gap / FAR_SPEED_GAP).
export const FAR_SPEED_GAP = 40;
export const FAR_SPEED_MOST = 60;
export const EASE_SECONDS = 0.22;
export const REDUCED_EASE_SECONDS = 0.05;
export const PITCH_MOST = (88 * Math.PI) / 180;
export const LONGEST_STEP_SECONDS = 0.1;
// Over land the orb's middle rests this far above the ground. Lower than
// GROUND_DEPTH under the ground nothing holds or lifts it.
export const HOVER_HEIGHT = 0.6;
export const GROUND_DEPTH = 2;
// The orb counts as in the water when its middle is this close to the surface.
export const IN_WATER_HEIGHT = 0.35;
export const GLIDE_SECONDS_LEAST = 0.8;
export const GLIDE_SECONDS_MOST = 3;
// The way back is pointed out when the gap is this many times the map's reach.
export const WAY_BACK_REACHES = 3;

/* The picture (world.js and both kinds of world) */

export const FIELD_OF_VIEW = 62;
export const FIELD_OF_VIEW_UPRIGHT = 78;
export const NEAR_LEAST = 0.1;
export const NEAR_MOST = 5;
export const SKY_RADIUS = 600;
// How far the sea of mist round a pond reaches.
export const MIST_RADIUS = 2400;
// Rain only falls on an eye lower than this, and only inside the map.
export const RAIN_CEILING = 60;
export const ORB_SEEN_DISTANCE = 3000;
// The same inside a lift pod, in metres: it shuts out everybody but its riders.
export const POD_SEEN_DISTANCE = 6;
export const NAMES_SHOWN_MOST = 12;
export const BUBBLE_SECONDS = 6;
// A stranger closer than this to your eye fades to CLOSE_ORB_SHARE.
export const CLOSE_ORB_DISTANCE = 0.8;
export const CLOSE_ORB_SHARE = 0.25;
export const RIPPLE_DISTANCE = 25;
export const RIPPLE_GAP_SECONDS = 0.25;
export const WAKE_ORBS = 9;
export const WAKE_ORBS_LOW = 4;

/* Company: strangers (live-map.js) */

export const STARTS_PER_MAP = 8;
export const SEATS = 8;
export const COPIES_MOST = 30;
export const COLOUR_COUNT = 7;
export const FIRST_COLOUR = 6;
export const AREA_COUNT = 10;
export const PLACE_MOST = 100000;
export const JOIN_WAIT_MILLISECONDS = 1500;
export const LISTEN_MILLISECONDS = 900;
export const FIRST_GO_MILLISECONDS = 500;
export const GO_LEAST_GAP_MILLISECONDS = 1000;
export const HERE_ANSWER_GAP_MILLISECONDS = 1000;
export const HERE_STILL_MILLISECONDS = 50000;
export const WANT_AGAIN_MILLISECONDS = 15000;
export const GONE_MILLISECONDS = 150000;
export const IDLE_MINUTES = 10;
export const HIDDEN_MINUTES = 5;
export const PATH_SAMPLE_MILLISECONDS = 100;
export const PATH_POINTS_MOST = 8;
export const PATH_MILLISECONDS_MOST = 4000;
export const PATH_TOLERANCE = 0.15;
export const CHAT_LENGTH_MOST = 160;
export const LIVE_MESSAGES_MOST = 12;
export const MESSAGE_WINDOW_MILLISECONDS = 5000;
// Milliseconds between two "go" messages while moving: from this many others on.
export const GAPS = [
  { others: 1, milliseconds: 1000 },
  { others: 2, milliseconds: 1500 },
  { others: 4, milliseconds: 2500 },
];

/* Company: the party (party-walk.js) */

export const PARTY_GO_MILLISECONDS = 200;
export const PARTY_WHO_MILLISECONDS = 5000;
export const PARTY_MESSAGES_MOST = 40;
export const PARTY_SILENT_MILLISECONDS = 10000;

/* Moving the others smoothly (follow.js) */

export const STRANGER_DELAY_MILLISECONDS = 350;
export const PARTY_DELAY_MILLISECONDS = 300;
export const CATCH_UP_SCALE = 1.3;
export const GLIDE_ON_MILLISECONDS = 600;
export const SWELL_DISTANCE = 0.4;
export const JUMP_LEAST = 8;

/* How heavy a whole map may be, by quality. A megabyte is a million bytes. */

export const MAP_BUDGETS = {
  low: { triangles: 120000, drawCalls: 70, megabytes: 60 },
  medium: { triangles: 230000, drawCalls: 90, megabytes: 110 },
  high: { triangles: 450000, drawCalls: 110, megabytes: 200 },
  ultra: { triangles: 500000, drawCalls: 110, megabytes: 200 },
};

// Milliseconds between two "go" messages with this many others in the copy.
// Alone nothing is sent at all, which is Infinity.
export function goGapFor(othersCount) {
  let milliseconds = Infinity;
  for (const step of GAPS) {
    if (othersCount >= step.others) {
      milliseconds = step.milliseconds;
    }
  }
  return milliseconds;
}

// How far a place is outside the ball a map fits in (0 inside it).
export function gapTo(map, x, y, z) {
  const distance = Math.hypot(x - map.centre[0], y - map.centre[1], z - map.centre[2]);
  return Math.max(0, distance - map.reach);
}

// How many times faster an orb flies with this gap to the map.
export function farSpeedScale(gap) {
  return Math.min(1 + gap / FAR_SPEED_GAP, FAR_SPEED_MOST);
}

// The fastest anybody can fly with this gap to the map, in metres a second.
export function topSpeedAt(gap) {
  return CRUISE_SPEED * SPEED_STEPS[SPEED_STEPS.length - 1] * FAST_SCALE * farSpeedScale(gap);
}
