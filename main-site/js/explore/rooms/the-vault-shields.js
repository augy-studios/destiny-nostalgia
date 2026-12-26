// Explore: the white shields in the Hall of Two Souls, after a video of the real
// place: a tall petal of pale stone with two dark lines that meet in a V, a silver
// net at both lower sides with a small white-blue lamp in it, a ribbed foot, and a
// long bent stalk that leads up into the dark. Each turns its face to the machine.
import { add, bend } from "../../play/the-vault-scene-shapes.js";
import { KINDS, shadeFrom, some, soft, steps } from "./the-vault-tools.js";

const FACE = { colour: [0.76, 0.735, 0.64], kind: KINDS.clean };
const BACK = { colour: [0.36, 0.35, 0.29], kind: KINDS.veined };
const LINE = { colour: [0.07, 0.068, 0.055], kind: KINDS.bronze };
const NET = { colour: [0.42, 0.44, 0.42], kind: KINDS.bronze };
const NET_BACK = { colour: [0.035, 0.036, 0.034], kind: KINDS.bronze };
const FOOT = { colour: [0.52, 0.495, 0.40], kind: KINDS.clean };
const STALK = { colour: [0.42, 0.39, 0.29], kind: KINDS.clean };

// Where they stand, [angle, metres out], a quiet moment of the video: a tight row
// before the left end of the wood, and the others spread round the ring. The steps,
// the planters, the way in and the bays stay free.
const PLACES = [[-82, 16.6], [-91, 16.4], [-100, 16.5], [87, 16.9], [-55, 16.9], [-33, 17.0], [31, 17.0], [63, 16.8]];

function buildShield(shaper, [degrees, out], { fine, random, spots }) {
  const angle = (degrees * Math.PI) / 180;
  const [x, z] = [Math.sin(angle) * out, Math.cos(angle) * out];
  const facing = angle + Math.PI + (random() - 0.5) * 0.12;
  const [frontX, frontZ] = [Math.sin(facing), Math.cos(facing)];
  const place = (across, height, forward) => { return [x + frontZ * across + frontX * forward, height, z - frontX * across + frontZ * forward]; };
  // A place moved a little sideways and forwards.
  const moved = (spot, across, forward) => { return add(spot, [frontZ * across + frontX * forward, 0, frontZ * forward - frontX * across]); };
  // [height, half its width]: narrow at the foot, widest near the top.
  const outline = [[0.26, 0.60], [0.55, 0.72], [0.95, 0.90], [1.40, 1.08], [1.85, 1.21], [2.20, 1.28], [2.44, 1.30]];
  const columns = steps(-1, 1, some(14, fine, 6));
  // How far the face stands forward: hollow like a petal, its sides swept back.
  const bow = (across, height) => { return 0.10 - 0.26 * across * across + 0.16 * (height / 2.5) ** 2; };
  const surface = (thick) => {
    return outline.map(([height, half], row) => {
      return columns.map((share) => {
        const crown = (row / (outline.length - 1)) ** 3 * 0.34 * (1 - share * share);
        return place(share * half, height + crown, bow(share * half, height) - thick);
      });
    });
  };
  const [front, back] = [surface(0), surface(0.15)];
  shaper.grid(front, FACE);
  shaper.grid(back, BACK);
  const rim = (rows) => {
    return [...rows.map((row) => { return row[0]; }), ...rows[rows.length - 1].slice(1, -1), ...rows.slice().reverse().map((row) => { return row[row.length - 1]; })];
  };
  shaper.grid([rim(front), rim(back)], FACE);
  for (const side of [-1, 1]) {
    // The V: from the middle of the foot out to the upper corners.
    shaper.tube(soft(shaper, [[0.03, 0.40], [0.20, 0.78], [0.52, 1.16], [0.86, 1.56], [1.08, 1.98], [1.17, 2.36]].map(([across, height]) => {
      return place(across * side, height, bow(across, height) + 0.002);
    }), 14, fine), 0.013, LINE, { sides: 4 });
    // The net: a triangle between the petal's edge and the floor behind it.
    const net = (share, height) => {
      const half = 0.60 + height * 0.36;
      return place(side * (half + 0.03 + share * 0.05), 0.05 + height, bow(half, height) - 0.16 - share * (0.62 - height * 0.30));
    };
    shaper.grid([[net(0, 0), net(1, 0)], [net(0, 0.8), net(1, 0.8)], [net(0, 1.75), net(1, 1.75)]].map((row) => { return row.map((spot) => { return moved(spot, -side * 0.05, 0); }); }), NET_BACK);
    for (let row = 0; row < 5; row += 1) {
      const low = row * 0.35;
      shaper.tube([net(0, low), net(1, low + 0.35)], 0.014, NET, { sides: 3 });
      shaper.tube([net(1, low), net(0, low + 0.35)], 0.014, NET, { sides: 3 });
    }
    shaper.tube([net(1, 0), net(1, 0.9), net(1, 1.78)], 0.028, NET, { sides: 4 });
    shaper.tube([net(0, 0), net(0, 0.9), net(0, 1.78)], 0.020, NET, { sides: 4 });
    spots.sparks.push({ at: moved(net(0.5, 0.34), side * 0.06, 0.02), size: 0.42, colour: [0.75, 0.88, 1.15] });
  }
  // The foot: half a shell, ribbed like scales, on a low sill.
  const ribs = some(48, fine, 16);
  shaper.grid(steps(0, 1, 4).map((share) => {
    return steps(0, Math.PI, ribs).map((turn, column) => {
      const flute = 1 - 0.035 * (column % 2) * (1 - share * 0.6);
      return place(-Math.cos(turn) * 1.02 * Math.cos(share * 1.35) * flute, 0.02 + Math.sin(share * 1.5) * 0.34, 0.02 + Math.sin(turn) * 0.46 * Math.cos(share * 1.35) * flute);
    });
  }), FOOT);
  shaper.box(place(0, 0, -0.30), [2.0, 0.22, 0.74], FOOT, (facing * 180) / Math.PI);
  buildStalk(shaper, place, { way: random() * 0.8 - 0.4, more: random() * 0.7, fine });
}

// The stalk: up from behind the shield, a knee, then slanting out and up into the
// black growth over the wall, where it gets as dark as the growth. `way` is how
// far it leans to one side and `more` how much higher it ends.
function buildStalk(shaper, place, { way, more, fine }) {
  const line = [[0, 1.4, -0.16], [0, 2.95, -0.16], [0.04 * way, 3.25, -0.34], [way * 0.5, 4.8, -1.9], [way, 7.0, -3.9], [way * 1.3, 9.4, -5.2], [way * 1.5, 12.0 + more, -6.0], [way * 1.6, 13.6 + more, -6.3]];
  const places = bend(shaper.THREE, line.map((spot) => { return place(...spot); }), some(44, fine, 22));
  const sides = some(7, fine, 5);
  const level = add(place(1, 0, 0), place(0, 0, 0), -1);
  const first = shaper.pointCount();
  const shares = [];
  // Its rings are laid here and not by the shaper's own rods, which take out so
  // many of them on a phone that the bend gets corners.
  const rings = places.map((spot, index) => {
    const ahead = add(places[Math.min(places.length - 1, index + 1)], places[Math.max(0, index - 1)], -1);
    const long = Math.max(0.0001, Math.hypot(...ahead));
    const over = [(ahead[1] * level[2] - ahead[2] * level[1]) / long, (ahead[2] * level[0] - ahead[0] * level[2]) / long, (ahead[0] * level[1] - ahead[1] * level[0]) / long];
    const radius = 0.075 - (index / places.length) * 0.02;
    const dark = Math.min(1, Math.max(0, (spot[1] - 7.4) / 4.2));
    return Array.from({ length: sides }, (unused, side) => {
      const turn = (side / sides) * Math.PI * 2;
      shares.push(1 - 0.95 * dark);
      return add(add(spot, level, Math.cos(turn) * radius), over, Math.sin(turn) * radius);
    });
  });
  shaper.grid(rings, STALK, { isRound: true });
  shadeFrom(shaper, first, shares);
}

// Adds all of them to `shaper`.
export function buildShields(shaper, tools) {
  for (const spot of PLACES) {
    buildShield(shaper, spot, tools);
  }
}
