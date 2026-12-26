// Explore: joins the flooded rooms in front of the great hall: the light of
// each, and which of them are drawn from where. What stands in them is in files
// of their own (-flooded-yard.js, -court.js, -descent.js, -hall.js, -grove.js),
// where each stands in -flooded-plan.js, how they take light in -look.js, and
// what grows in them in -plants.js.
import { COURT_AT, GROVE_AT, HALL, HIGH_WATER, LOW_WATER } from "./solve-the-riddle-flooded-plan.js";
import { buildCourt } from "./solve-the-riddle-flooded-court.js";
import { buildCave, buildDescent } from "./solve-the-riddle-flooded-descent.js";
import { buildGrove } from "./solve-the-riddle-flooded-grove.js";
import { buildHall } from "./solve-the-riddle-flooded-hall.js";
import { DETAILS, openRoom } from "./solve-the-riddle-flooded-parts.js";
import { buildYard } from "./solve-the-riddle-flooded-yard.js";
import { createFall } from "./solve-the-riddle-fall.js";
import { createRoomMaterials } from "./solve-the-riddle-look.js";

// What the hall and the grove both see between them: a beam that falls through
// the open roof, white at its top and thin at eye level, and wider mist round it.
const GROVE_BEAM = { middle: [-1.7, 20, 77], half: [2.6, 18, 6], lean: [0, 0], colour: [0.031, 0.0335, 0.028] };
const GROVE_MIST = { middle: [0, 14, 76], half: [9, 16, 8], lean: [0, 0], colour: [0.0112, 0.0128, 0.0102] };
// The second one, before the middle gates.
const GATE_BEAM = { middle: [0, 12, 56], half: [1.5, 10.6, 1.6], lean: [0, 0], colour: [0.05, 0.056, 0.053] };

// The haze in the hole beside the court's gate, in the court's numbers.
const HOLE_MIST = { middle: [-16.5, 4, 138], half: [3, 4, 4], lean: [0, 0], colour: [0.008, 0.008, 0.013] };

// Each room is built in its own numbers and moved by `at`, its light as well.
// The haze of the yard and the court is the same, so that no edge shows.
const LIGHTS = {
  hall: {
    sky: [0.41, 0.5, 0.455], ground: [0.13, 0.17, 0.152], fog: [0.046, 0.063, 0.056], density: 0.023, water: LOW_WATER, moss: -0.05,
    slit: { top: HALL.top, half: HALL.slit, foot: HALL.slabFoot, strength: 0.7, ends: [HALL.from - 6, HALL.to + 4], colour: [1, 1.06, 0.96] },
    lamps: [[0, 11, 80, 15, 0.62, 0.68, 0.56], [9.2, 5.2, 122, 9, 0.22, 0.26, 0.3], [-9.4, 5.2, 112, 11, 0.2, 0.25, 0.24], [9.4, 5.2, 100, 11, 0.24, 0.29, 0.28], [-9.4, 5.2, 94, 9, 0.2, 0.25, 0.24]],
    shafts: [
      { middle: [0, 9, 96], half: [2.4, 12, 30], lean: [0, 0], colour: [0.0022, 0.0026, 0.0021] },
      GROVE_BEAM,
      GROVE_MIST,
      { middle: [0, 0.2, 90.2], half: [8, 1.3, 3], lean: [0, 0], colour: [0.009, 0.0098, 0.0086] },
    ],
  },
  grove: {
    at: GROVE_AT,
    sky: [0.39, 0.47, 0.445], ground: [0.125, 0.16, 0.148], fog: [0.062, 0.0775, 0.073], density: 0.0235, water: HIGH_WATER, moss: 0.06,
    lamps: [[-9, 13, 78, 22, 0.95, 1.14, 0.9], [2, 8, 81, 15, 1.35, 1.47, 1.12], [14, 5.6, 51.4, 12, 0.72, 0.78, 1.2], [-15, 5, 55, 12, 0.62, 0.68, 1.05], [0, 8, 55.4, 10, 0.95, 1.06, 1.16]],
    shafts: [
      { middle: [-14, 9, 66], half: [2.8, 13, 6.5], lean: [-0.24, 0.1], colour: [0.0062, 0.0082, 0.0066] },
      GATE_BEAM,
      GROVE_BEAM,
      GROVE_MIST,
    ],
  },
  cave: {
    sky: [0.13, 0.13, 0.155], ground: [0.055, 0.05, 0.056], fog: [0.0135, 0.0165, 0.018], density: 0.034, water: -9, moss: -1,
    lamps: [[-15.9, 2.6, 139.8, 5, 1.5, 0.36, 0.33], [-9, 3.4, 140.8, 7.5, 1.4, 1.2, 0.86], [2.9, 4.1, 137.7, 8, 1.35, 1.5, 1.6], [0, 5, 134.6, 5, 0.5, 0.62, 0.5], [-13, 2.2, 140, 4, 0.4, 0.33, 0.3]],
    shafts: [
      { middle: [-9.6, 2.4, 140], half: [4.4, 3.4, 3.6], lean: [0, 0], colour: [0.0044, 0.0037, 0.0027] },
      { middle: [2.2, 3.6, 138.6], half: [4.6, 5, 3.4], lean: [0, 0], colour: [0.0032, 0.0042, 0.0048] },
      { middle: [-15.8, 2, 140], half: [2, 2.6, 1.8], lean: [0, 0], colour: [0.008, 0.0022, 0.0022] },
      // Only an eye in the grove looks through this one to the crack.
      GROVE_BEAM,
    ],
  },
  descent: {
    sky: [0.12, 0.112, 0.19], ground: [0.05, 0.046, 0.078], fog: [0.0085, 0.008, 0.0155], density: 0.02, water: -9, moss: -1,
    lamps: [[-16.2, 16, 146.6, 9, 1.7, 1.66, 2.35], [-29.2, 6.4, 138.6, 7.5, 1.7, 0.3, 0.29], [-19.4, 4.2, 140.2, 9, 1.35, 1.28, 1.75], [-29.2, 13.6, 141, 10, 1.35, 1.3, 1.9], [-22.6, 16.2, 146.5, 10, 1.25, 1.2, 1.8]],
    shafts: [
      { middle: [-16.5, 16, 148], half: [2.2, 2.8, 4.4], lean: [0, 0], colour: [0.0052, 0.005, 0.008] },
      { middle: [-29.2, 5.4, 142], half: [3, 3.6, 5.4], lean: [0, 0], colour: [0.004, 0.0007, 0.0007] },
      { middle: [-21.4, 2.6, 140.2], half: [4.4, 3, 3.2], lean: [0, 0], colour: [0.0078, 0.0072, 0.0105] },
    ],
  },
  court: {
    at: COURT_AT,
    sky: [0.58, 0.64, 0.6], ground: [0.2, 0.24, 0.225], fog: [0.112, 0.136, 0.131], density: 0.0185, water: LOW_WATER, moss: -0.24,
    lamps: [[-5.4, 12, 146, 19, 1.75, 1.85, 1.5], [-16.2, 1.7, 145.5, 4.6, 2.1, 1.35, 0.7], [-16.2, 1.7, 150.7, 4.6, 2.1, 1.35, 0.7], [-3, 6.4, 156, 10, 0.62, 0.42, 0.26], [9, 9, 166, 17, 0.95, 1.12, 0.98]],
    shafts: [
      { middle: [-3.7, 8.5, 143.8], half: [3.6, 9, 3.6], lean: [0, 0], colour: [0.0066, 0.007, 0.0052] },
      HOLE_MIST,
      { middle: [11.6, 6, 169], half: [5.4, 10, 8], lean: [0.1, 0.05], colour: [0.0052, 0.0066, 0.0058] },
    ],
  },
  yard: {
    at: COURT_AT,
    sky: [0.7, 0.77, 0.725], ground: [0.22, 0.26, 0.24], fog: [0.112, 0.136, 0.131], density: 0.0185, water: LOW_WATER, moss: -0.17,
    lamps: [[5, 12.6, 188.4, 17, 2.1, 2.4, 2.1], [12, 12.4, 174.6, 14, 1.8, 2.05, 1.8], [13, 5, 201, 10, 1.7, 1.6, 1.05], [-16.6, 9.6, 195, 9, 1.3, 1.45, 1.15], [-16.4, 1.6, 184.2, 5, 1.5, 1.05, 0.6]],
    shafts: [
      { middle: [5, 7, 188.6], half: [3.2, 8.4, 3.4], lean: [0.05, 0.05], colour: [0.014, 0.0172, 0.0152] },
      { middle: [12, 7, 174.6], half: [2.7, 8.4, 2.6], lean: [0.05, 0.03], colour: [0.012, 0.0148, 0.013] },
      { middle: [13, 5, 200], half: [6, 6, 3.6], lean: [0, 0], colour: [0.0082, 0.008, 0.0054] },
      // The haze before the far gate; lendHaze() puts another one in its place.
      { middle: [-15.6, 7, 195], half: [2.8, 7, 3], lean: [0, 0], colour: [0.0075, 0.0088, 0.0072] },
    ],
  },
};

const BUILDERS = { hall: buildHall, grove: buildGrove, court: buildCourt, yard: buildYard, descent: buildDescent, cave: buildCave };

// Which rooms can be seen from each. The great hall and the passage to it are
// handled in -beyond.js.
const SEEN_FROM = {
  yard: ["yard", "court"],
  court: ["court", "yard", "descent"],
  descent: ["descent", "cave", "court"],
  // The upper part of the descent, from where you look back out through the hole.
  tunnel: ["descent", "cave", "court", "yard"],
  cave: ["cave", "descent", "hall", "grove"],
  hall: ["hall", "grove", "cave"],
  grove: ["grove", "hall", "cave"],
  passage: ["grove"],
};

// A place moved by `at`.
function added(place, at) {
  return place.map((part, axis) => { return part + at[axis]; });
}

// The light of a room moved to where the room goes.
function movedLight(light) {
  const { at = [0, 0, 0], lamps, shafts, water } = light;
  return {
    ...light,
    water: water + at[1],
    lamps: lamps.map(([x, y, z, ...rest]) => { return [...added([x, y, z], at), ...rest]; }),
    shafts: shafts.map((shaft) => { return { ...shaft, middle: added(shaft.middle, at) }; }),
  };
}

// How far from the crack the haze of the hall has wholly taken over from the
// cave's own, metres.
const HAZE_REACH = 24;
// Which of the yard's shafts lendHaze() exchanges, and how long the way is on
// which it fades first, metres.
const LENT_SHAFT = 3;
const GATE_MIST_REACH = 10;

// Builds the rooms. Returns { group, rooms, show, showReeds, lendHaze, dispose }; `rooms`
// holds the uniforms of each for the water.
export async function buildFlooded(THREE, { shared, random, quality, breathe }) {
  const group = new THREE.Group();
  const materials = [];
  const rooms = {};
  // The meshes of each room, and those of them that are reeds and leaves.
  const meshes = {};
  const reeds = new Set();
  const everyName = Object.keys(BUILDERS);
  let reedy = everyName;
  let shown = SEEN_FROM.hall;
  for (const [name, build] of Object.entries(BUILDERS)) {
    const room = openRoom(THREE, random, DETAILS[quality]);
    build(room);
    await breathe();
    const { at = [0, 0, 0] } = LIGHTS[name];
    const made = createRoomMaterials(THREE, { shared, light: movedLight(LIGHTS[name]), quality });
    rooms[name] = made.uniforms;
    materials.push(made.solid, made.cards, made.light);
    meshes[name] = [];
    for (const [part, material, order] of [[room.shapes, made.solid, 0], [room.plants, made.solid, 0], [room.cards, made.cards, 0], [room.lights, made.light, 4]]) {
      const mesh = new THREE.Mesh(part.finish(at), material);
      mesh.name = `flooded ${name}`;
      mesh.renderOrder = order;
      group.add(mesh);
      meshes[name].push(mesh);
      if (part === room.plants) {
        reeds.add(mesh);
      }
    }
    await breathe();
  }
  const gateMist = movedLight(LIGHTS.yard).shafts[LENT_SHAFT];
  const holeMist = { ...HOLE_MIST, middle: added(HOLE_MIST.middle, COURT_AT) };
  const fall = createFall(THREE, { shared, uniforms: rooms.grove });
  group.add(fall.mesh);

  function refresh() {
    for (const [name, list] of Object.entries(meshes)) {
      for (const mesh of list) {
        mesh.visible = shown.includes(name) && (reedy.includes(name) || !reeds.has(mesh));
      }
    }
    fall.mesh.visible = shown.includes("grove");
  }

  return {
    group,
    rooms,
    // Draws only these rooms: a name of SEEN_FROM, or a list.
    show(wanted) {
      let list = wanted;
      if (typeof wanted === "string") {
        list = SEEN_FROM[wanted];
      }
      if (list !== shown) {
        shown = list;
        refresh();
      }
      return shown;
    },
    // Somebody in the hall or the grove sees the cave through the haze of the
    // hall, or else the crack would be a black slit in bright air.
    // And somebody who looks back out of the tunnel sees the yard through the
    // haze in the hole, as the court is. It takes the place of the haze before
    // the far gate, which fades on the way there.
    lendHaze(room, z) {
      let share = 0;
      if (room === "hall" || room === "grove") {
        share = Math.min(1, Math.max(0, (HALL.to + 0.9 - z) / HAZE_REACH));
      }
      const { cave, hall } = LIGHTS;
      rooms.cave.uFog.value = cave.fog.map((part, index) => { return part + (hall.fog[index] * 1.4 - part) * share; });
      rooms.cave.uDensity.value = cave.density + (hall.density - cave.density) * share;
      const behind = HOLE_MIST.middle[2] + HOLE_MIST.half[2] + COURT_AT[2];
      let gateShare = 1;
      let lent = gateMist;
      if ((room === "court" || room === "descent") && z < behind) {
        lent = holeMist;
      } else if (room === "court") {
        gateShare = Math.min(1, (z - behind) / GATE_MIST_REACH);
      }
      const { uShaftMiddle, uShaftHalf, uShaftColour } = rooms.yard;
      uShaftMiddle.value.set(lent.middle, LENT_SHAFT * 3);
      uShaftHalf.value.set(lent.half, LENT_SHAFT * 3);
      uShaftColour.value.set(lent.colour.map((part) => { return part * gateShare; }), LENT_SHAFT * 3);
    },
    // Reeds and small trees are too fine to be seen from far outside: draws
    // them in these rooms only, or in all with null.
    showReeds(wanted) {
      let names = wanted;
      if (wanted === null) {
        names = everyName;
      }
      if (names !== reedy) {
        reedy = names;
        refresh();
      }
    },
    dispose() {
      fall.dispose();
      for (const list of Object.values(meshes)) {
        for (const mesh of list) {
          mesh.geometry.dispose();
        }
      }
      for (const material of materials) {
        material.dispose();
      }
    },
  };
}
