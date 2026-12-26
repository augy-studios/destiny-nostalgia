// Explore: what the Basilica needs besides the Warpriest's hall of the game: the
// wall of that hall with its entrance, the green hall before it with the two sword
// rooms at its sides and the caves that lead to them, and the inside of the Dreadnaught round them all.
// Where everything stands is in warpriest-plan.js. The fields of `room` are
// explained in ../room-world.js.
import { addBackHalf, openDoor } from "./warpriest-back.js";
import { createCave } from "./warpriest-cave.js";
import { addPaleLight, lightChamber } from "./warpriest-chamber.js";
import { createGreenHall } from "./warpriest-green.js";
import { createOutside } from "./warpriest-outside.js";
import { ARCH, CAVE, CHAMBER, GREEN, SHIFT, SLIT, outsideBy, readGround, smooth, zoneAt } from "./warpriest-plan.js";
import { createSwordRoom } from "./warpriest-swords.js";

// The haze of the Warpriest's hall, as his game has it.
const HAZE_DENSITY = 0.0165;
// The colour of the dark over each hall, and between the ribs close to them.
const DARKS = { chamber: [0.003, 0.026, 0.025], green: [0.008, 0.024, 0.012], yellow: [0.014, 0.014, 0.008], blue: [0.005, 0.024, 0.028], outside: [0.0008, 0.0032, 0.0032] };
// How far outside of the halls the sky is quite open.
const OPEN_FAR = 14;
// Where the caves to the sword rooms open: x at the green hall and at the arch, and
// half their width at both ends.
const MOUTHS = { yellow: [GREEN.x + CAVE.lip, GREEN.x + CAVE.end], blue: [GREEN.x - CAVE.lip, GREEN.x - CAVE.end] };
const MOUTH = { z: CAVE.z + SHIFT.z, half: 13, innerHalf: ARCH.half + 0.3 };

// Where the glows of his hall can't be told apart any more through the door.
const FAINT_NEAR = SLIT.near + SHIFT.z + 0.4;

// The hall as the game would tell it before a fight: nobody here, no stone read.
const CALM_VIEW = {
  v: 1, you: null, t: 0, round: 0, rounds: 4, phase: "intro", timer: null, boss: null,
  monoliths: [{ isSpent: false }, { isSpent: false }, { isSpent: false }],
  guardians: [], foes: null, read: null, damage: null, calls: [], news: [], hint: null, result: null,
};

// Gives the page a moment between two pieces of work, for the loading screen.
function rest() {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

// Whether anything can be seen through one of the caves from this place: the line
// from the eye must fit through both of its ends, each { x, half }.
function seesThrough(eye, first, second) {
  if ((eye.x - first.x) * (eye.x - second.x) <= 0) {
    return true;
  }
  let [near, far] = [first, second];
  if (Math.abs(eye.x - second.x) < Math.abs(eye.x - first.x)) {
    [near, far] = [second, first];
  }
  // How much wider the view through the near end has got at the far one.
  let gap = near.x - eye.x;
  if (Math.abs(gap) < 0.5) {
    gap = Math.sign(gap) * 0.5;
  }
  const share = (far.x - eye.x) / gap;
  const low = eye.z + (MOUTH.z - near.half - eye.z) * share;
  const high = eye.z + (MOUTH.z + near.half - eye.z) * share;
  return high > MOUTH.z - far.half && low < MOUTH.z + far.half;
}
// The two ends of the cave to a sword room, for seesThrough().
function endsOf(name) {
  return [{ x: MOUTHS[name][0], half: MOUTH.half }, { x: MOUTHS[name][1], half: MOUTH.innerHalf }];
}

// Which of the halls can be seen from the eye: { chamber, green, yellow, blue, outside,
// yellowCave, blueCave }.
function seenFrom(zone, eye, isOpen, seen) {
  for (const name of ["chamber", "green", "yellow", "blue", "outside"]) {
    seen[name] = isOpen || zone === name;
  }
  // The caves lie under rock, and nobody sees them from outside.
  seen.yellowCave = false;
  seen.blueCave = false;
  if (isOpen) {
    return seen;
  }
  if (zone === "chamber") {
    seen.green = eye.y < 40;
  } else if (zone === "green") {
    seen.chamber = true;
    seen.yellow = seesThrough(eye, ...endsOf("yellow"));
    seen.blue = seesThrough(eye, ...endsOf("blue"));
  } else if (zone === "yellow" || zone === "blue") {
    seen.green = seesThrough(eye, ...endsOf(zone));
    // Right across the green hall lies the other one.
    const other = { yellow: "blue", blue: "yellow" }[zone];
    seen[other] = seesThrough(eye, endsOf(zone)[1], endsOf(other)[1]);
  }
  // Each cave shows from the green hall and from its own room.
  const isBefore = zone !== "chamber" && seen.green;
  seen.yellowCave = isBefore || seen.yellow;
  seen.blueCave = isBefore || seen.blue;
  return seen;
}

async function buildSurroundings({ THREE, scene, renderer, quality, tools }) {
  const { kit } = tools;
  // Everything of the game's own hall but its lamps, so that it can be left out
  // where nobody sees it.
  const chamber = new THREE.Group();
  for (const thing of [...scene.children]) {
    if (thing.isLight !== true) {
      chamber.add(thing);
    }
  }
  scene.add(chamber);
  // A dark over the hall that only shows from below, so that the haze has no edge
  // where the walls end.
  const lid = new THREE.Mesh(new THREE.PlaneGeometry(CHAMBER.half * 2 + 2, CHAMBER.near - CHAMBER.far + 2), new THREE.MeshBasicMaterial({ fog: false }));
  lid.material.color.setRGB(...DARKS.chamber);
  lid.rotation.x = Math.PI / 2;
  lid.position.set(0, CHAMBER.tall - 1, (CHAMBER.near + CHAMBER.far) / 2);
  chamber.add(lid);
  // Its glows and motes, which weak devices leave out where they hardly show: from
  // outside, and through the film of the door.
  const faint = [];
  let isFaintOut = false;
  openDoor(chamber);
  const small = addBackHalf(kit, quality, chamber);
  addPaleLight(kit, chamber);
  const darkShare = lightChamber(kit, scene, chamber, DARKS.chamber);
  chamber.traverse((thing) => {
    if (quality === "low" && thing.isMesh === true && thing.material.transparent === true) {
      faint.push(thing);
    }
  });
  await rest();
  const green = await createGreenHall({ kit, quality, renderer, rest });
  const yellow = await createSwordRoom("yellow", { kit, quality, renderer, rest });
  const blue = await createSwordRoom("blue", { kit, quality, renderer, rest });
  const yellowCave = await createCave("yellow", { kit, quality, rest });
  const blueCave = await createCave("blue", { kit, quality, rest });
  const outside = await createOutside({ kit, quality, rest });
  const halls = { chamber: { group: chamber }, green, yellow, blue, outside, yellowCave, blueCave };
  for (const { group } of [green, yellow, blue, outside, yellowCave, blueCave]) {
    scene.add(group);
  }
  scene.add(outside.sky);
  tools.drawLamps();

  const seen = {};
  const dark = new THREE.Color(...DARKS.chamber);
  const wanted = new THREE.Color();
  let isFirst = true;
  return {
    update({ eye, view, seconds, delta }) {
      const zone = zoneAt(eye.x, eye.y, eye.z);
      const openness = smooth(0, OPEN_FAR, outsideBy(eye.x, eye.y, eye.z));
      if (zone === "green" && eye.z < SLIT.near + SHIFT.z) {
        wanted.setRGB(...DARKS.chamber);
      } else {
        wanted.setRGB(...DARKS[zone]);
      }
      let share = 1 - Math.exp(-delta * 4);
      if (isFirst || delta === 0) {
        share = 1;
        isFirst = false;
      }
      dark.lerp(wanted, share);
      outside.setSky(dark, openness, view.far * 0.8);
      scene.fog.density = HAZE_DENSITY * view.airShare * (1 - 0.72 * openness);
      for (const one of [green, yellow, blue]) {
        one.stone.setMist(view.airShare * (1 - 0.72 * openness), openness);
        one.update(seconds);
      }
      for (const one of [yellowCave, blueCave]) {
        one.stone.setMist(view.airShare * (1 - 0.72 * openness), openness);
      }
      // Whoever stands in a cave or a sword room sees the hall in bright mist, and the other way round.
      const aside = eye.x - GREEN.x;
      green.stone.setFar(smooth(23, 34, Math.abs(aside)) * (1 - openness));
      yellow.stone.setFar((1 - smooth(20, 40, aside)) * (1 - openness));
      blue.stone.setFar((1 - smooth(20, 40, -aside)) * (1 - openness));
      yellowCave.stone.setFar(smooth(46, 64, aside) * (1 - openness));
      blueCave.stone.setFar(smooth(46, 60, -aside) * (1 - openness));
      outside.stone.setMist(view.airShare, 0);
      lid.visible = openness === 0;
      darkShare.value = 1 - openness;
      const isFar = openness > 0 || eye.z > FAINT_NEAR;
      if (isFaintOut !== isFar) {
        isFaintOut = isFar;
        for (const thing of faint) {
          thing.layers.mask = [1, 0][Number(isFaintOut)];
        }
      }
      for (const thing of small) {
        thing.visible = quality === "high" || openness === 0;
      }
      seenFrom(zone, eye, openness > 0 || zone === "outside", seen);
      for (const [name, hall] of Object.entries(halls)) {
        hall.group.visible = seen[name];
      }
      for (const one of [yellow, blue]) {
        one.shaft.visible = quality !== "low" || openness === 0;
      }
    },
    dispose() {
      lid.geometry.dispose();
      lid.material.dispose();
      for (const one of [green, yellow, blue, outside, yellowCave, blueCave]) {
        one.dispose();
      }
    },
  };
}

export const room = {
  view: CALM_VIEW,
  background: null,
  air: null,
  isGoneAfterLoss: false,
  // The halls are open above, so nothing needs to be cut away to look in.
  cutFor() {
    return null;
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
