// Explore: what The Chambers needs besides the scene of Iatros: a calm moment
// with nobody home, the ground of the islands, and a cave you can look into
// from outside. Over the drop there is no ground at all.
// The fields of `room` are explained in ../room-world.js.
//
// Beside this file: iatros-ground.js (where you can stand), -kit.js (what the
// new parts are made with), -inside.js, -west.js, -high.js, -chest.js, -middle.js
// and -east.js (the cave), -hourglass.js (the glass under the ring), -under.js
// (the islands' undersides), -hollow.js (the rock round it), -outside.js with -sky.js (the white
// island in the Periphery) and -pack.js (which makes it all smaller on the graphics card).
import { builtHeightAt, LANDS, landHeightAt, PIT, PLAZA_HEIGHT, plazaHeightAt, rimAt } from "./iatros-ground.js";
import { buildHollow } from "./iatros-hollow.js";
import { buildInside } from "./iatros-inside.js";
import { createKit } from "./iatros-kit.js";
import { buildOutside } from "./iatros-outside.js";
import { packShapes } from "./iatros-pack.js";

const VIEW = {
  v: 1,
  you: 0,
  t: 0,
  isParty: false,
  round: 0,
  rounds: 3,
  phase: "done",
  openAt: 0,
  gatherEndsAt: null,
  role: "all",
  pillar: null,
  lit: null,
  colour: "white",
  isPlateLit: false,
  beat: null,
  lag: 0,
  sand: { poured: 6, needed: 6, endsAt: null, fullMilliseconds: 78000 },
  wipeAt: null,
  hasBuff: false,
  limitAt: null,
  hasCrystal: false,
  minotaurs: [],
  drops: [0, 0, 0],
  carried: 0,
  mostCarried: 3,
  pillars: [
    { pillar: 0, seat: null, broken: 0, hasShot: false },
    { pillar: 1, seat: null, broken: 0, hasShot: false },
    { pillar: 2, seat: null, broken: 0, hasShot: false },
  ],
  volley: { isOpen: false, isBegun: false, goBeat: null },
  level: 0,
  levels: 3,
  step: 0,
  platforms: null,
  areOldPlatforms: false,
  thrownUntil: null,
  grabUntil: null,
  imps: null,
  boss: null,
  knockedUntil: null,
  health: { left: 144, whole: 144, thisRound: 0, wanted: 48 },
  seats: [{ name: "You", isHuman: true, isYou: true, role: "all", pillar: null, area: 0, carried: 0, isClimbing: false, isAway: false, readyAt: 0 }],
  area: 0,
  isAway: false,
  can: { take: false, ring: false, crystal: false, plate: false, cube: false, jump: false, imps: false, grab: false, dodge: false, fire: false },
  lastEvent: null,
  readyAt: 0,
  hint: "start",
  hintArea: null,
  results: [null, null, null],
  isBossDown: false,
};
// How far under the eye the ground is looked for, and how finely.
const DEEPEST_LOOK = 3;
const LOOK_STEP = 0.5;
// The scene knows its solid things in cubes of a metre. The floors of the
// three islands and their plates are known better: [x, z, radius, height].
const FLOORS = [
  [28, 20, 4.4, 7.16], [12, -38, 5.3, 3.74], [-31, -4, 4, -4.86],
  [24, 18, 12, 7.05], [12, -38, 15.5, 2.42], [-30, -2, 11, -5],
];
const FLOOR_BAND = 1.6;
// A ball of air that surely lies inside the cave's walls: its middle and half its size.
const CAVE = { at: [0, 6, -8], half: [56, 46, 56] };
// This far down the pit you can't see out over its edge any more.
const PIT_HIDES = 5;
// Behind the cave's walls lies haze, so that no gap in them shows black, and
// the rock round them is a dim blue.
const HAZE = [0.05, 0.085, 0.25];
const ROCK = [0.011, 0.018, 0.048];
const DARK = [0.0012, 0.0024, 0.0075];
// Lower than this you are under the island.
const DEEPEST_ROCK = -215;

// A moment for the page between two pieces of work.
function rest() {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

// Builds what the game's scene doesn't have. Everything that hangs in the
// scene is freed with it; dispose() frees the rest.
async function buildAll(parts) {
  const { THREE, scene } = parts;
  const kit = createKit(parts);
  // Everything hangs in one group, so that whoever hides it hides all of it.
  const whole = new THREE.Group();
  // The cave's own things go into a group too, which is shown only from within.
  const cave = new THREE.Group();
  for (const thing of [...scene.children]) {
    cave.add(thing);
  }
  whole.add(cave);
  scene.add(whole);
  await rest();
  const inside = await buildInside(parts, kit, cave, rest);
  const around = new THREE.Group();
  whole.add(around);
  const outside = await buildOutside(parts, kit, around, rest);
  const hollow = new THREE.Group();
  buildHollow(kit, hollow);
  whole.add(hollow);
  packShapes(THREE, whole);
  return {
    // The cave shuts the outside out, and the white island hides the cave.
    update({ eye, view }) {
      const awayX = (eye.x - CAVE.at[0]) / CAVE.half[0];
      const awayY = (eye.y - CAVE.at[1]) / CAVE.half[1];
      const awayZ = (eye.z - CAVE.at[2]) / CAVE.half[2];
      around.visible = awayX * awayX + awayY * awayY + awayZ * awayZ > 1;
      const far = Math.hypot(eye.x - PIT.x, eye.z - PIT.z);
      // Deep enough in the pit, its wall hides everything that stands round it.
      let top = PLAZA_HEIGHT - PIT_HIDES;
      if (far > PIT.radius + 3) {
        top = Math.min(top, plazaHeightAt(eye.x, eye.z) - 1);
      }
      const isInRock = far < rimAt(Math.atan2(eye.x - PIT.x, eye.z - PIT.z)) - 2 && eye.y < top && eye.y > DEEPEST_ROCK;
      cave.visible = isInRock;
      let behind = HAZE;
      if (around.visible) {
        behind = DARK;
        if (isInRock) {
          behind = ROCK;
        }
      }
      scene.background.setRGB(...behind);
      let place = "outside";
      if (isInRock) {
        place = "rock";
        if (far < PIT.radius + PIT_HIDES && eye.y > 0) {
          place = "pit";
        }
      }
      const isBehindWall = place === "rock" && inside.isOutside(eye);
      hollow.visible = isBehindWall;
      kit.outside.value = Number(isBehindWall);
      if (inside.sky !== null) {
        inside.sky.visible = !isBehindWall;
      }
      outside.setPlace(place);
      outside.update(view);
    },
    dispose() {
      outside.dispose();
      inside.dispose();
      kit.dispose();
    },
  };
}

export const room = {
  view: VIEW,
  background: DARK,
  air: { from: "far * 0.0138", to: "far * uAirShare * 0.0108" },
  // Its painted surfaces are lost with the graphics.
  isGoneAfterLoss: true,
  // The white island hides the cave from outside, so nothing has to be cut.
  cutFor() {
    return null;
  },
  createGround({ isBlockedAt }) {
    const ground = { height: 0, kind: "none" };
    return function groundAt(x, z, nearY) {
      ground.kind = "none";
      for (let down = 0; down <= DEEPEST_LOOK; down += LOOK_STEP) {
        const y = nearY + 0.4 - down;
        if (isBlockedAt(x, y, z)) {
          // Only from above: inside rock there's nothing to stand on.
          if (down > 0) {
            ground.kind = "land";
            ground.height = Math.floor(y) + 1;
          }
          break;
        }
      }
      for (const [middleX, middleZ, radius, height] of FLOORS) {
        if (Math.hypot(x - middleX, z - middleZ) < radius && nearY > height - FLOOR_BAND && nearY < height + DEEPEST_LOOK) {
          if (ground.kind === "none" || ground.height < height + FLOOR_BAND) {
            ground.kind = "land";
            ground.height = height;
          }
          break;
        }
      }
      const built = builtHeightAt(x, z, nearY + 1);
      // The game's own solids know nothing of the land with the standing stone, and still
      // have the old stack of boxes there.
      if (landHeightAt(LANDS.chest, x, z) !== null || landHeightAt(LANDS.path, x, z) !== null) {
        ground.kind = "none";
      }
      if (built !== null && nearY - built < DEEPEST_LOOK && (ground.kind === "none" || built > ground.height - FLOOR_BAND)) {
        ground.kind = "land";
        ground.height = built;
      }
      return ground;
    };
  },
  doorAt: null,
  build: buildAll,
  follow: null,
};
