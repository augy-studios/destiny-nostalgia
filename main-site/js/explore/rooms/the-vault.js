// Explore: what the Hall of Two Souls needs besides the scene of The Vault: a
// calm moment with nobody there, its floor, steps and platform, and
// walls and a ceiling that open for somebody between them and the tower round it.
// The parts that the game leaves dark are in the-vault-hall.js, the Keep and the
// city in the-vault-outside.js. The fields of `room` are explained in ../room-world.js.
import { isIndoors, readGround, WALL_RADIUS } from "./the-vault-ground.js";
import { createHall } from "./the-vault-hall.js";
import { createOutside } from "./the-vault-outside.js";

const VIEW = {
  v: 1,
  you: 0,
  t: 0,
  isTeam: false,
  round: 0,
  rounds: 3,
  phase: "intro",
  outcome: null,
  wipeReason: null,
  endsAt: null,
  beams: 0,
  canStartAt: 0,
  autoStartAt: null,
  place: { at: 0, to: null, arriveAt: null, walkMilliseconds: 3500, backAt: null },
  carrying: null,
  canCarry: true,
  lock: null,
  places: [null, null, null],
  essenceAt: null,
  isEssenceDropped: false,
  radar: [true, true, true],
  stabs: [null, null, null],
  cleansed: [false, false, false],
  marks: [null, null, null],
  blown: [null, null, null],
  calls: [],
  guardians: [],
  wrongCount: 0,
  lostCount: 0,
  stabCount: 0,
  results: [null, null, null],
  answers: null,
  hint: "start",
};
// The ceiling hangs a little lower than the walls end.
const CEILING = 16.2;
const CUT = {
  planes: [[0, 1, 0, CEILING], [0, -1, 0, 0.12]],
  round: [0, 0, 0, WALL_RADIUS - 0.5],
  upright: 0,
  // In the bays beside the hall nothing opens either.
  isInside: isIndoors,
};

// Gives the page a moment between two pieces of work, for the loading screen.
function rest() {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

// Finishes the hall and builds everything round it.
async function buildSurroundings({ THREE, scene, renderer, quality, dress }) {
  const hall = await createHall(THREE, { scene, renderer, quality, rest, dress });
  const outside = await createOutside(THREE, { renderer, hall: hall.group, rooms: hall.rooms, trimmings: hall.trimmings, backing: hall.backing, noise: hall.noise, leavesPicture: hall.leavesPicture, quality, rest });
  scene.add(outside.group);
  return {
    update(moment) {
      outside.update(moment);
      hall.update(moment);
    },
    dispose() {
      hall.dispose();
      outside.dispose();
    },
  };
}

export const room = {
  view: VIEW,
  // Never seen: the sky of the Dreaming City is all round.
  background: [0.0045, 0.0045, 0.0035],
  air: { from: "* mix(0.022, 0.030, low))", to: "* mix(0.022, 0.030, low) * uAirShare)" },
  isGoneAfterLoss: false,
  cutFor() {
    return CUT;
  },
  createGround() {
    const ground = { height: 0, kind: "land" };
    return function groundAt(x, z, nearY) {
      return readGround(ground, x, z, nearY);
    };
  },
  doorAt: null,
  build: buildSurroundings,
  follow: null,
};
