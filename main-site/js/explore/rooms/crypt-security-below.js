// Explore, Restricted: what is added to each half of the basement beside the
// game's own things: the small red lights between the wires of the servers, as
// in pictures of the raid, and red points in the walls of dashes.
import { BASEMENT_FLOOR, SERVERS_BELOW } from "../../play/crypt-security-scene-plan.js";
import { makeRandom } from "../../play/crypt-security-scene-paint.js";
import { addMiddleRoom } from "./crypt-security-middle.js";

const FLOOR = BASEMENT_FLOOR;
const QUARTER = Math.PI / 2;
// The walls of dashes: x, z, the way each faces, and how wide it is.
const DASH_WALLS = [
  [-19.9, -9.6, QUARTER, 9.8], [-14.72, -9.9, QUARTER, 3], [-17.82, -9.9, -QUARTER, 3], [-7.16, 1.1, -QUARTER, 9.4], [-5.64, 1.1, QUARTER, 9.4],
  [-16, -3.45, 2 * QUARTER, 5.2], [-16, -0.25, 0, 5.2], [-19.9, 2.5, QUARTER, 3.2], [-15.4, -15.95, 0, 6],
];

// Small red lights in loose columns on both plain sides of each server.
function addServerLights(model) {
  const random = makeRandom(71);
  SERVERS_BELOW.forEach(([x, z], index) => {
    // The game turns every other server the other way.
    const turn = [QUARTER, 0, QUARTER, 0, QUARTER][index];
    for (const side of [0, Math.PI]) {
      model.at(x, FLOOR, z, turn + side + QUARTER);
      for (let row = 0; row < 11; row += 1) {
        for (let column = 0; column < 4; column += 1) {
          if (random() < 0.55) {
            model.use({ map: "plain", mode: "add", colour: "#ff3346", glow: 1.2 + random() * 1.8 });
            model.block(-0.42 + column * 0.28, 0.62 + row * 0.25, 0.775, 0.032, 0.032, 0.02, { corner: 0.004, bevel: 0 });
          }
        }
      }
      model.halo(0, 1.8, 1, 2.4, "#ff3350", 0.05, { wide: 0.6 });
    }
    model.at(0, 0, 0);
  });
}

// Red points between the dashes, few and in loose groups.
function addWallPoints(model) {
  const random = makeRandom(23);
  for (const [x, z, turn, width] of DASH_WALLS) {
    model.at(x, FLOOR, z, turn);
    model.use({ map: "plain", mode: "add", colour: "#ff3a48", glow: 2.2 });
    for (let point = 0; point < width * 2.4; point += 1) {
      model.block((random() - 0.5) * width, 0.5 + Math.round(random() * 18) * 0.11, 0.03, 0.035, 0.035, 0.02, { corner: 0.004, bevel: 0 });
    }
    model.at(0, 0, 0);
  }
}

// What is added to each part of the basement.
export const BELOW_PARTS = {
  dark(model) {
    addServerLights(model);
    addWallPoints(model);
  },
  middle(model) {
    addMiddleRoom(model);
  },
};
