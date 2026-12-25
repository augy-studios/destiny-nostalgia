// Explore: what the Basilica needs besides the Warpriest's hall of the game: the
// half of that hall behind its entrance, the green hall before it with the two
// sword rooms at its sides, and the inside of the Dreadnaught round them all.
// Where everything stands is in warpriest-plan.js. The fields of `room` are
// explained in ../room-world.js.
import { addBackHalf } from "./warpriest-back.js";
import { addPaleLight, lightChamber } from "./warpriest-chamber.js";
import { createGreenHall } from "./warpriest-green.js";
import { createOutside } from "./warpriest-outside.js";
import { CHAMBER, SLIT, outsideBy, readGround, smooth, zoneAt } from "./warpriest-plan.js";
import { createSwordRoom } from "./warpriest-swords.js";

// The haze of the Warpriest's hall, as his game has it.
const HAZE_DENSITY = 0.0165;
// The colour of the dark over each hall, and between the ribs close to them.
const DARKS = { chamber: [0.003, 0.026, 0.025], green: [0.008, 0.024, 0.012], yellow: [0.014, 0.014, 0.008], blue: [0.005, 0.024, 0.028], outside: [0.0008, 0.0032, 0.0032] };
// How far outside of the halls the sky is quite open.
const OPEN_FAR = 14;
// Where the passages to the sword rooms open: x, and half their width.
const MOUTHS = { yellow: [-22.5, -30.5], blue: [25.5, 33.5] };
const MOUTH = { z: 78, half: 3.4 };

// Where the glows of his hall can't be told apart any more through the door.
const FAINT_NEAR = 52.4;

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

// Whether anything can be seen through one of the passages from this place: the
// line from the eye must fit through both of its ends.
function seesThrough(eye, [first, second]) {
  if ((eye.x - first) * (eye.x - second) <= 0) {
    return true;
  }
  let [near, far] = [first, second];
  if (Math.abs(eye.x - second) < Math.abs(eye.x - first)) {
    [near, far] = [second, first];
  }
  // How much wider the view through the near end has got at the far one.
  let gap = near - eye.x;
  if (Math.abs(gap) < 0.5) {
    gap = Math.sign(gap) * 0.5;
  }
  const share = (far - eye.x) / gap;
  const low = eye.z + (MOUTH.z - MOUTH.half - eye.z) * share;
  const high = eye.z + (MOUTH.z + MOUTH.half - eye.z) * share;
  return high > MOUTH.z - MOUTH.half && low < MOUTH.z + MOUTH.half;
}

// Which of the halls can be seen from the eye: { chamber, green, yellow, blue, outside }.
function seenFrom(zone, eye, isOpen, seen) {
  for (const name of ["chamber", "green", "yellow", "blue", "outside"]) {
    seen[name] = isOpen || zone === name;
  }
  if (isOpen) {
    return seen;
  }
  if (zone === "chamber") {
    seen.green = eye.y < 40;
  } else if (zone === "green") {
    seen.chamber = true;
    seen.yellow = seesThrough(eye, MOUTHS.yellow);
    seen.blue = seesThrough(eye, MOUTHS.blue);
  } else if (zone === "yellow" || zone === "blue") {
    seen.green = seesThrough(eye, [MOUTHS[zone][1], MOUTHS[zone][0]]);
    // Right across the green hall lies the other one.
    const other = { yellow: "blue", blue: "yellow" }[zone];
    seen[other] = seesThrough(eye, [MOUTHS[zone][0], MOUTHS[other][1]]);
  }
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
  addBackHalf(kit, quality, chamber);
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
  const outside = await createOutside({ kit, quality, rest });
  const halls = { chamber: { group: chamber }, green, yellow, blue, outside };
  for (const { group } of [green, yellow, blue, outside]) {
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
      if (zone === "green" && eye.z < SLIT.near) {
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
      seenFrom(zone, eye, openness > 0 || zone === "outside", seen);
      for (const [name, hall] of Object.entries(halls)) {
        hall.group.visible = seen[name];
      }
      blue.shaft.visible = quality !== "low" || openness === 0;
    },
    dispose() {
      lid.geometry.dispose();
      lid.material.dispose();
      for (const one of [green, yellow, blue, outside]) {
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
