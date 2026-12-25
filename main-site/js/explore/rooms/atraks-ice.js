// Explore: the ice of Europa over and round the crypt. The rooms stand in a pit
// in the ice, open to whoever flies up there. Far out are white hills and the lit
// domes of the old base.
import { PAINTS, paintOf } from "./atraks-paints.js";
import { PIT, pitShareAt, snowAt } from "./atraks-plan.js";
import { truss } from "./atraks-things.js";

const DARK_SNOW = paintOf("#aebccb", { gloss: 0.25, kind: "snow" });
const WINDOW = paintOf("#ffb45a", { glow: 2.4 });
const HULL = paintOf("#3a4048", { gloss: 0.35, kind: "plates" });

// Where the pit's edge is in a direction: how far out from its middle.
function edgeAt(angle) {
  let low = 5;
  let high = 140;
  for (let step = 0; step < 24; step += 1) {
    const middle = (low + high) / 2;
    if (pitShareAt(PIT.x + Math.cos(angle) * middle, PIT.z + Math.sin(angle) * middle) < 1) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return low;
}

function buildSnow(set) {
  const { solid } = set;
  const columns = solid.pieces(150, 64);
  const outward = [0, 1.5, 4, 8, 14, 22, 34, 50, 72, 100, 136, 180, 235, 300, 380, 480, 600];
  solid.skin(columns, outward.length - 1, (across, along) => {
    const angle = -across * Math.PI * 2;
    const row = Math.round(along * (outward.length - 1));
    const far = edgeAt(angle) + outward[row];
    const x = PIT.x + Math.cos(angle) * far;
    const z = PIT.z + Math.sin(angle) * far;
    let height = snowAt(x, z);
    if (row === 0) {
      height -= 0.9;
    }
    return [x, height, z];
  }, DARK_SNOW);
  // The walls of the pit: ledges of ice, dark towards the foot.
  const steps = solid.pieces(18, 8);
  solid.skin(columns, steps, (across, along) => {
    const angle = across * Math.PI * 2;
    const x = PIT.x + Math.cos(angle) * edgeAt(angle);
    const z = PIT.z + Math.sin(angle) * edgeAt(angle);
    const top = snowAt(x, z) - 0.9;
    const share = 1 - along;
    const ledge = (1 - Math.abs(((along * 4.3 + Math.sin(angle * 7) * 0.4) % 1) - 0.4)) * 2.4;
    const inward = 1 - (share * 0.12 + ledge * 0.014 * Math.sin(Math.PI * along) + Math.sin(angle * 31 + along * 11) * 0.006);
    return [PIT.x + (x - PIT.x) * inward, PIT.floor + (top - PIT.floor) * along, PIT.z + (z - PIT.z) * inward];
  }, PAINTS.ice, { shadeAt(across, along) { return 0.25 + 0.75 * along; } });
  const floor = [];
  for (let step = 0; step < 48; step += 1) {
    const angle = (step / 48) * Math.PI * 2;
    const far = edgeAt(angle) * 0.93;
    floor.push([PIT.x + Math.cos(angle) * far, PIT.z + Math.sin(angle) * far]);
  }
  solid.floor(floor, PIT.floor, PAINTS.ice, { shade: 0.4 });
}

// A dome of the base with rows of lit windows, half in the snow.
function buildDome(set, x, z, radius) {
  const { solid } = set;
  const foot = snowAt(x, z) - 3;
  const profile = [];
  for (let step = 0; step <= 10; step += 1) {
    const angle = (step / 10) * Math.PI * 0.5;
    profile.push([Math.cos(angle) * radius, foot + 6 + Math.sin(angle) * radius * 0.62, HULL]);
  }
  solid.lathe(x, z, [[radius * 1.12, foot, HULL], [radius * 1.08, foot + 5, HULL], [radius, foot + 6, HULL], ...profile], 40);
  for (const [height, count] of [[foot + 4, 40], [foot + 6 + radius * 0.2, 28]]) {
    for (let index = 0; index < count; index += 1) {
      if ((index * 7) % 5 < 3) {
        const angle = (index / count) * Math.PI * 2;
        const out = radius * (1.1 - (height - foot - 4) * 0.006);
        solid.push({ at: [x + Math.cos(angle) * out, height, z + Math.sin(angle) * out], turn: Math.PI / 2 - angle });
        solid.block([-radius * 0.05, -0.5, -0.6], [radius * 0.05, 0.5, 0.3], WINDOW, { skip: "z" });
        solid.pop();
      }
    }
  }
}

export function buildIce(set) {
  const { solid } = set;
  buildSnow(set);
  buildDome(set, -96, -120, 26);
  buildDome(set, -140, -98, 15);
  buildDome(set, 150, -70, 18);
  // Beams that hold the rooms in the pit, and masts with lamps on its edge.
  for (const z of [-22, 2, 26, 50, 72]) {
    for (const side of [-1, 1]) {
      const inner = side * 41;
      const outer = side * (Math.min(PIT.across, 48) + 1);
      truss(set, [inner, 2, z], [outer, 6, z], 2.4, { paint: PAINTS.oldSteel, bay: 2.4, thick: 0.4 });
    }
  }
  for (const [x, z] of [[-54, -26], [56, -20], [-52, 78], [54, 76]]) {
    const foot = snowAt(x, z);
    solid.bar([x, foot - 1, z], [x, foot + 9, z], 0.4, PAINTS.oldSteel);
    solid.block([x - 0.7, foot + 9, z - 0.7], [x + 0.7, foot + 9.7, z + 0.7], PAINTS.dark, { edge: 0.1 });
    solid.block([x - 0.5, foot + 9.7, z - 0.5], [x + 0.5, foot + 10, z + 0.5], WINDOW);
  }
  for (let index = 0; index < 46; index += 1) {
    const angle = index * 2.39996;
    const far = edgeAt(angle) + 3 + ((index * 41) % 100) * 0.5;
    const x = PIT.x + Math.cos(angle) * far;
    const z = PIT.z + Math.sin(angle) * far;
    const size = 0.5 + ((index * 29) % 100) * 0.018;
    solid.push({ at: [x, snowAt(x, z), z], turn: angle * 5, tip: Math.sin(index) * 0.4, scale: size });
    solid.block([-1, -1, -0.8], [1, 0.9, 0.9], PAINTS.ice, { edge: 0.45 });
    solid.pop();
  }
}
