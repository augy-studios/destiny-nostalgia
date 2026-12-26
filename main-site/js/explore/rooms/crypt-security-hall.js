// Explore, Restricted: the hall upstairs as the raid has it, after a video of the
// real place. The parts have the names and the order of the game's own
// (UPSTAIRS_PARTS in ../../play/crypt-security-scene-upstairs.js), which are used
// where they already look right: the dome, the middle wall, the block over the way
// down, the fuses and the columns. ../../play/crypt-security-scene.js asks for
// this instead of the game's when Explore builds the room.
import { BASEMENT_CEILING, COLUMNS, FLANGE_HEIGHT, FUSES, TERMINALS, wellCorners } from "../../play/crypt-security-scene-plan.js";
import { addBooth, addDashColumn, addGlowColumn, addTube } from "../../play/crypt-security-scene-things.js";
import { addClutter, addDome, addDoorBlock, addFigureMural, addFloorWindows, addWall, upstairsLight } from "../../play/crypt-security-scene-upstairs.js";
import { addDarkDecks, addFloors, addPit, addPlatform } from "./crypt-security-hall-decks.js";
import { DARK_NORTH_RIBS, hallGroundAt, HULL_DOORS, LIGHT_NORTH_RIBS, WEST_RIBS } from "./crypt-security-hall-plan.js";
import { addDarkThings, addLightThings, HALL_CLUTTER, HALL_CRATES } from "./crypt-security-hall-things.js";
import { addHallWalls } from "./crypt-security-hall-walls.js";

// How much of the game's light the dome and the wall lamps of the light half give here.
const DOME_SHARE = 0.3;
const WALL_SHARE = 0.55;

// The middles between each two of a row of places.
function between(places) {
  return places.slice(1).map((place, index) => { return (place + places[index]) / 2; });
}

// The game's lamps without its dim violet ones, and those that light the panels
// between the ribs from above and throw soft pools on the wall with the star.
function hallLight() {
  const light = upstairsLight(HALL_CRATES);
  const lamps = light.lamps.filter((lamp) => { return !(lamp.down === true && lamp.at[0] < 0); }).map((lamp) => {
    if (lamp.only !== 1) {
      return lamp;
    }
    // The light half is dimmer here than in the game, so that its edges stand out.
    let share = 1;
    if (lamp.at[1] > 7) {
      share = DOME_SHARE;
    } else if (lamp.down === true) {
      share = WALL_SHARE;
    }
    return { ...lamp, colour: lamp.colour.map((part) => { return part * share; }) };
  });
  for (const z of between(WEST_RIBS)) {
    lamps.push({ at: [-22.2, 6.7, z], colour: [0.72, 0.6, 0.86], reach: 2.7, only: -1 });
  }
  for (const x of between(DARK_NORTH_RIBS)) {
    lamps.push({ at: [x, 6.7, -19.3], colour: [0.72, 0.6, 0.86], reach: 2.7, only: -1 });
  }
  for (const x of between(LIGHT_NORTH_RIBS)) {
    lamps.push({ at: [x, 6.9, -19.1], colour: [0.3, 0.6, 0.66], reach: 3.2, only: 1 });
  }
  for (const [x, z] of [[-23.4, 7.4], [-19.2, 14.8], [-12.4, 19.1]]) {
    lamps.push({ at: [x * 0.97, 4.75, z * 0.97], colour: [2, 1.4, 2.6], reach: 5, only: -1, down: true });
  }
  for (const { z, floor } of HULL_DOORS) {
    lamps.push({ at: [-23.7, floor + 2.7, z], colour: [0.95, 0.88, 1.05], reach: 2, only: -1 });
  }
  // A dim violet air over the decks, and the pink lamp by the door in the corner.
  lamps.push({ at: [-14, 7.5, -13], colour: [0.13, 0.1, 0.16], reach: 13, only: -1 });
  lamps.push({ at: [-14, 7, 6], colour: [0.09, 0.07, 0.11], reach: 13, only: -1 });
  lamps.push({ at: [20.4, 5.4, -18.6], colour: [1.5, 0.5, 0.52], reach: 4.6, only: 1 });
  lamps.push({ at: [22.4, 4.3, -19.4], colour: [0.2, 0.15, 0.16], reach: 2.6, only: 1 });
  return { ...light, lamps };
}

// The bright mist that fills the basement, seen down the shafts: thin sheets of
// light, one under the other, so that it thickens with depth and what lies under
// them still shows. On the low level nothing is drawn below, so there they shine
// more. The light half's windows are a dull grey teal.
const MIST_SHARES = [0.3, 0.5, 0.7, 0.88, 0.97];
function addShaftMist(model) {
  model.at(0, 0, 0);
  let strength = 1;
  if (model.isCoarse()) {
    strength = 1.75;
  }
  const low = BASEMENT_CEILING + FLANGE_HEIGHT;
  for (const place of [1, 2]) {
    COLUMNS[place].forEach((column, index) => {
      let look = { colour: "#a4b2d8", glow: 0.048 };
      if (place === 2) {
        look = { colour: "#7fa3a8", glow: 0.02 };
      }
      MIST_SHARES.forEach((share, sheet) => {
        const top = column[2] - 0.1;
        model.use({ map: "plain", mode: "add", colour: look.colour, glow: look.glow * strength * (0.5 + sheet * 0.25) });
        model.plate(wellCorners(place, index, share), top + (low - top) * share);
      });
    });
  }
}

const HALL_PARTS = {
  near(model, wayDown) {
    addFloors(model, wayDown);
    addPit(model);
    addPlatform(model);
    addDarkDecks(model);
    addFloorWindows(model);
    addShaftMist(model);
    for (const [x, z, floor] of COLUMNS[1]) {
      addDashColumn(model, x, floor, z, 3.6, 0);
    }
    COLUMNS[2].forEach(([x, z, floor], index) => { addGlowColumn(model, x, floor, z, 3.2, [2.7, 2.2, 2.5, 2.4][index]); });
  },
  far(model, wayDown) {
    addHallWalls(model);
    addDome(model);
    addWall(model, wayDown);
    addDoorBlock(model, wayDown);
    FUSES.forEach(([x, z], index) => { addTube(model, x, z, index); });
    addFigureMural(model);
  },
  darkThings(model) {
    addDarkThings(model);
    addBooth(model, TERMINALS[1], 30);
    addClutter(model, 1, HALL_CLUTTER);
  },
  lightThings(model) {
    addLightThings(model);
    addBooth(model, TERMINALS[2], 31);
    addClutter(model, 2, HALL_CLUTTER);
  },
};

export const HALL = { parts: HALL_PARTS, light: hallLight, heightAt: hallGroundAt };
