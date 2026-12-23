// The walls, floors and lamps of Solve the Riddle's eight areas, modelled in code after
// screenshots of the real encounter: the great round hall with its stained glass and steps, the
// two flooded halls with black columns, the side rooms (gold lamps on the left, red slits on
// the right) and the passage behind the great wheel. Which picture shows which side room isn't
// known, and there is no picture of the passage or of the fixed lenses: those are built from
// the same parts.

import { CENTRE, NODES } from "../games/solve-the-riddle-map.js";
import { FLOOR_MIDDLE, FLOOR_SIZE, seededRandom } from "./solve-the-riddle-scene-paint.js";
import { HANGING_HEIGHT, headingOf, PLACES, STEPS_HEIGHT } from "./solve-the-riddle-scene-places.js";

// The lamps and the air of each style: `up` and `down` are the faint light from above and
// below, `fog` is the haze and how thick it is, `mist` lies on the ground, and `lights` are
// [x, y, z, reach, red, green, blue], the most telling first: the low quality only has six.
const STYLES = {
  centre: {
    wall: "circuit",
    panel: "panel",
    floor: "floor",
    up: [0.24, 0.235, 0.38],
    down: [0.12, 0.1, 0.14],
    fog: [0.02, 0.019, 0.044],
    density: 0.0125,
    mist: [0, 0, 0],
    lights: [
      [0, 15.4, -14.4, 10, 2.1, 1.3, 0.62],
      [-7, 15, 5, 20, 1.35, 0.92, 0.6],
      [-15, 5, -9, 14, 1.05, 1.0, 1.75],
      [0, 3.6, -21.5, 6.5, 1.9, 0.2, 0.1],
      [0, 0.8, 3.2, 6, 0.9, 0.78, 0.55],
      [2.4, 6, 12, 13, 0.6, 0.6, 0.95],
      [-17, 4, 21, 13, 1.1, 1.1, 1.5],
      [7, 12, -9, 14, 0.5, 0.5, 0.85],
      [16, 4, -11, 6, 0.4, 0.42, 0.8],
    ],
    beyond: [0.3, 0.27, 0.42, 0.26],
  },
  hall: {
    wall: "metal",
    panel: "panel",
    floor: "ground",
    up: [0.17, 0.2, 0.3],
    down: [0.1, 0.11, 0.1],
    fog: [0.011, 0.015, 0.034],
    density: 0.017,
    mist: [0.012, 0.015, 0.044],
    lights: [],
    beyond: [0.6, 1.15, 0.78, 1.5],
  },
  behind: {
    wall: "circuit",
    panel: "redLines",
    floor: "planks",
    up: [0.2, 0.19, 0.35],
    down: [0.14, 0.07, 0.07],
    fog: [0.036, 0.018, 0.034],
    density: 0.018,
    mist: [0, 0, 0],
    lights: [],
    beyond: [0.55, 0.3, 0.28, 0.5],
  },
  gold: {
    wall: "circuit",
    panel: "spirals",
    floor: "planks",
    up: [0.32, 0.25, 0.24],
    down: [0.15, 0.1, 0.065],
    fog: [0.034, 0.022, 0.023],
    density: 0.02,
    mist: [0, 0, 0],
    lights: [],
    beyond: [0.62, 0.46, 0.27, 0.5],
  },
  red: {
    wall: "circuit",
    panel: "panel",
    floor: "planks",
    up: [0.24, 0.22, 0.36],
    down: [0.11, 0.055, 0.065],
    fog: [0.028, 0.017, 0.032],
    density: 0.02,
    mist: [0, 0, 0],
    lights: [],
    beyond: [0.42, 0.24, 0.34, 0.5],
  },
};

const OPENING_WIDTH = 3.4;
const OPENING_HEIGHT = 6.6;
const TUNNEL = 9;
// Lamps past this many only shine by themselves and light nothing.
const MOST_LAMPS = 5;

// Builds an area. `mason` collects the stone, `layout` is layOut(area) and `quality` thins out
// the small things. Returns { up, down, fog, density, mist, lights }: its air for the shaders.
export function buildArea(mason, area, layout, quality) {
  const place = PLACES[area];
  const style = STYLES[place.style];
  const random = seededRandom(900 + area * 77);
  const lights = style.lights.slice();
  const { outline, height } = place;
  const isCentre = area === CENTRE;

  function between(low, high) {
    return low + (high - low) * random();
  }

  /* One wall. */

  // The holes in a wall, as [from, to] in metres along it, merged where they run together.
  function holesIn(wall, length, start) {
    const spans = layout.openings.filter((opening) => {
      return opening.wall === wall;
    }).map(({ point }) => {
      const middle = Math.min(Math.max(Math.hypot(point[0] - start[0], point[1] - start[1]), OPENING_WIDTH * 0.6), length - OPENING_WIDTH * 0.6);
      return [middle - OPENING_WIDTH / 2, middle + OPENING_WIDTH / 2];
    }).sort((first, second) => {
      return first[0] - second[0];
    });
    const merged = [];
    for (const span of spans) {
      const last = merged[merged.length - 1];
      if (last !== undefined && span[0] < last[1] + 0.8) {
        last[1] = Math.max(last[1], span[1]);
      } else {
        merged.push(span);
      }
    }
    return merged;
  }

  function buildWall(wall) {
    const start = outline[wall];
    const end = outline[(wall + 1) % outline.length];
    const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
    const along = [(end[0] - start[0]) / length, (end[1] - start[1]) / length];
    const middle = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2];
    // Into the room, whichever way round the corners go.
    let inward = [along[1], -along[0]];
    if (!isInRoom([middle[0] + inward[0] * 0.5, middle[1] + inward[1] * 0.5])) {
      inward = [-inward[0], -inward[1]];
    }
    // In the great hall the walls to the right fall off to near black, as in the pictures.
    let dim = between(0.7, 1.05);
    if (isCentre) {
      dim = Math.min(Math.max(0.85 - middle[0] * 0.027, 0.3), 1.2);
    }
    return toolsFor(start, end, inward, dim);
  }

  // What builds on a flat stretch from one corner to another. `dim` darkens all its stone.
  function toolsFor(start, end, inward, dim) {
    const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
    const along = [(end[0] - start[0]) / length, (end[1] - start[1]) / length];
    const turn = Math.atan2(inward[0], inward[1]);
    function dimmed([red, green, blue, own] = [1, 1, 1, 0]) {
      return [red * dim, green * dim, blue * dim, own];
    }
    // The way a block's own x axis runs along this wall.
    const flip = Math.sign(along[0] * Math.cos(turn) - along[1] * Math.sin(turn));

    // A point `distance` along the wall, `out` metres into the room and `up` high.
    function spot(distance, out, up) {
      return [start[0] + along[0] * distance + inward[0] * out, up, start[1] + along[1] * distance + inward[1] * out];
    }
    function sheet(surface, from, to, low, high, out, tint) {
      mason.quad(surface, [spot(from, out, low), spot(to, out, low), spot(to, out, high), spot(from, out, high)], { size: [to - from, high - low], tint: dimmed(tint), hasEdge: false });
    }
    // A flat piece that leans: `lowOut` and `highOut` metres into the room at its foot and top.
    function slant(surface, from, to, low, high, lowOut, highOut, tint) {
      mason.quad(surface, [spot(from, lowOut, low), spot(to, lowOut, low), spot(to, highOut, high), spot(from, highOut, high)], { size: [to - from, high - low], tint: dimmed(tint) });
    }
    // Light on the wall, brightest at its foot; `narrow` is how much of its width it has there.
    function wash(distance, low, wide, tall, out, colour, narrow) {
      mason.quad("wash", [spot(distance - wide / 2, out, low), spot(distance + wide / 2, out, low), spot(distance + wide / 2, out, low + tall), spot(distance - wide / 2, out, low + tall)], { size: [wide, tall], uvs: [[0, 0], [1, 0], [1, 1], [0, 1]], tint: [...colour, narrow], hasEdge: false });
    }
    function box(surface, distance, low, wide, tall, deep, more = {}) {
      let out = 0;
      if (more.out !== undefined) {
        ({ out } = more);
      }
      mason.block(surface, { at: spot(distance, out + deep / 2 - 0.1, low), size: [wide, tall, deep], turn, ...more, tint: dimmed(more.tint) });
    }
    return { start, end, length, inward, turn, flip, spot, sheet, slant, wash, box };
  }

  function isInRoom([x, z]) {
    let isIn = false;
    outline.forEach((corner, index) => {
      const next = outline[(index + 1) % outline.length];
      if (corner[1] > z !== next[1] > z && x < ((next[0] - corner[0]) * (z - corner[1])) / (next[1] - corner[1]) + corner[0]) {
        isIn = !isIn;
      }
    });
    return isIn;
  }

  // A big smooth buttress that leans back and gets narrower towards its top. On its face runs a
  // narrow strip of tiny blocks.
  function buttress(tools, distance, wide, tall, deep) {
    const shade = between(0.7, 1.15);
    const tint = [shade, shade, shade * 1.04, 0];
    const thin = between(0.6, 0.8);
    tools.box("panel", distance, 0, wide, tall, deep, { top: [thin, 0.22], lean: [0, -deep * 0.38], tint });
    tools.box("panel", distance, 0, wide * 1.12, between(0.3, 0.6), deep * 1.12, { tint });
    const aside = between(-0.18, 0.18) * wide;
    tools.box("circuit", distance + aside, 0.3, wide * between(0.3, 0.46), tall * between(0.7, 0.97), deep * 1.07, { top: [thin, 0.24], lean: [-aside * tools.flip * 0.25, -deep * 0.38], tint });
  }

  // The upper half of the great hall's walls: broad smooth planes that lean back towards the
  // ceiling over a ledge, no two of them quite alike.
  function upperPlanes(tools, from, to) {
    let at = from;
    while (at < to - 0.1) {
      let next = Math.min(at + between(4.5, 8), to);
      if (to - next < 2) {
        next = to;
      }
      const middle = (at + next) / 2;
      const out = between(1.5, 2.1);
      const shade = between(0.85, 1.1);
      const tint = [shade, shade, shade, 0];
      tools.slant("panel", at, next, 7.7, height - 0.8, out, between(0.1, 0.5), tint);
      tools.box("panel", middle, 7, next - at, 0.75, out + 0.12, { tint });
      tools.box("circuit", middle, 6.82, next - at, 0.24, out - 0.1, { tint });
      // The cheek of the plane, where the next one lies deeper.
      mason.quad("panel", [tools.spot(next, 0, 7.7), tools.spot(next, out, 7.7), tools.spot(next, 0.3, height - 0.8), tools.spot(next, 0, height - 0.8)], { size: [2, height - 8], tint: [0.4 * shade, 0.4 * shade, 0.45 * shade, 0], hasEdge: false });
      if (next - at > 4) {
        tools.box("circuit", at + between(1, next - at - 1), 7.8, between(0.7, 1.5), between(1.2, 5), out - 0.12, { top: [0.9, 0.55], lean: [0, -0.5], tint });
      }
      at = next;
    }
  }

  // A black column with fine upright grooves. A lit one has a lamp at its foot that shines up it.
  function column(tools, distance, tall, isLit) {
    const wide = between(1.1, 1.9);
    tools.box("metal", distance, 0, wide, tall, 1.1, { tint: [2.1, 2.1, 2.3, 0] });
    for (let groove = -2; groove <= 2; groove += 1) {
      tools.box("metal", distance + groove * wide * 0.19, 0.5, wide * 0.09, tall, 1.1, { out: 0.13, tint: [3.4, 3.5, 3.7, 0] });
    }
    tools.box("metal", distance, 0, wide * 1.3, 0.5, 1.5, { tint: [1.5, 1.5, 1.6, 0] });
    if (isLit) {
      tools.wash(distance, 0.3, wide * 1.7, between(5, 7.5), 1.3, [0.62, 1, 0.7], 0.3);
      tools.wash(distance, 0, wide * 3.4, 3.4, 1.5, [0.13, 0.24, 0.17], 0.5);
      const [x, , z] = tools.spot(distance, 1.55, 0);
      floorLamp(x, z, [0.72, 1, 0.8], 8);
    }
  }

  // A grating of upright bars with a tangled pattern across them.
  function grating(tools, from, to, low, high) {
    for (let at = from; at <= to; at += 0.38) {
      tools.box("metal", at, low, 0.1, high - low, 0.14, { out: 0.35, tint: [1.8, 1.8, 1.9, 0] });
    }
    for (let count = 0; count < (to - from) * 2.2; count += 1) {
      tools.box("metal", between(from, to), between(low, high), between(0.3, 1.1), 0.11, 0.16, { out: 0.36, tint: [2, 2, 2.1, 0] });
    }
  }

  // The dark way through a wall: its sides, its top, and pale light at its far end.
  function opening(tools, from, to) {
    const top = Math.min(OPENING_HEIGHT, height - 2);
    const dark = [0.55, 0.55, 0.6, 0];
    for (const distance of [from, to]) {
      mason.quad("panel", [tools.spot(distance, 0, 0), tools.spot(distance, -TUNNEL, 0), tools.spot(distance, -TUNNEL, top), tools.spot(distance, 0, top)], { size: [TUNNEL, top], tint: dark, hasEdge: false });
    }
    mason.quad("panel", [tools.spot(from, 0, top), tools.spot(to, 0, top), tools.spot(to, -TUNNEL, top), tools.spot(from, -TUNNEL, top)], { size: [to - from, TUNNEL], tint: dark, hasEdge: false });
    tools.sheet("panel", from, to, 0, top, -TUNNEL, style.beyond);
    if (place.style === "hall") {
      tools.wash((from + to) / 2, 0, (to - from) * 1.2, top, -TUNNEL + 0.4, [0.2, 0.36, 0.25], 1);
    }
    // Bars of shadow and light at the far end, as when you look into another room.
    for (let at = from + 0.3; at < to; at += between(0.7, 1.4)) {
      tools.sheet("metal", at, at + between(0.15, 0.45), 0, top, -TUNNEL + 0.2, [1, 1, 1, 0]);
    }
    tools.sheet("panel", from, to, top, height, 0, [0.8, 0.8, 0.85, 0]);
    // The frame, thicker at the foot.
    for (const [distance, side] of [[from, 1], [to, -1]]) {
      tools.box(style.wall, distance - side * 0.62, 0, 1.3, top + 0.7, 1.7, { top: [0.72, 0.5], lean: [0, -0.35] });
    }
    tools.box("panel", (from + to) / 2, top, to - from + 2.2, 1.1, 1.3, {});
    tools.box("metal", (from + to) / 2, top - 0.22, to - from + 0.4, 0.24, 1.5, {});
  }

  // The solid part of a wall between two holes: no bare flat stretch anywhere.
  function solid(tools, from, to) {
    const wide = to - from;
    if (wide < 0.3) {
      return;
    }
    tools.sheet(style.panel, from, to, 0, height, 0, [1, 1, 1, 0]);
    tools.box("panel", (from + to) / 2, 0, wide, between(0.4, 0.8), 0.5, {});
    if (!isCentre) {
      tools.box("panel", (from + to) / 2, height * between(0.6, 0.7), wide, 0.3, 0.5, { tint: [0.6, 0.6, 0.62, 0] });
      tools.box("panel", (from + to) / 2, height - 1.1, wide, 1.1, 0.9, {});
    }
    // A few flat patches of tiny blocks.
    for (let count = 0; count < wide * 0.3; count += 1) {
      const size = Math.min(between(0.8, 2.6), wide * 0.8);
      tools.box("circuit", between(from + size / 2, to - size / 2), between(1, height - 3), size, between(0.3, 1.1), 0.18, {});
    }
    let at = from + between(1.4, 3.2);
    while (at < to - 1.2) {
      const pick = random();
      if (!isClearOf(tools, at)) {
        at += 1.6;
      } else if (place.style === "hall") {
        column(tools, at, height, pick < 0.42);
        if (at + 3.4 < to && random() > 0.45) {
          grating(tools, at + 0.9, at + 3, 1, between(5, 7));
        }
        at += between(3.2, 6);
      } else if (isCentre) {
        buttress(tools, at, between(2.2, 4), 7, between(1.8, 2.6));
        at += between(4.4, 8);
      } else if (place.style === "behind") {
        buttress(tools, at, between(2, 3.4), height * between(0.85, 1), between(1.4, 2.3));
        at += between(4, 7);
      } else if (pick < 0.42) {
        if (place.style === "gold") {
          goldLamp(tools, at);
        } else {
          redSlit(tools, at, between(0.32, 0.85));
        }
        // Sometimes a second one close by, more often a long dark stretch.
        at += [between(1.7, 2.4), between(4, 7.5)][Number(random() > 0.3)];
      } else {
        buttress(tools, at, between(1.8, 3.6), height * between(0.85, 1), between(1.3, 2.4));
        at += between(3.2, 6.4);
      }
    }
  }

  // Whether a spot of a wall is free: not right beside the camera, and not where a wheel hangs.
  function isClearOf(tools, distance) {
    const [x, , z] = tools.spot(distance, 0, 0);
    const [eyeX, , eyeZ] = place.camera.from;
    if (Math.hypot(x - eyeX, z - eyeZ) < 4.4) {
      return false;
    }
    return isCentre || place.wheel === null || Math.hypot(x - place.wheel.at[0], z - place.wheel.at[2]) > place.wheel.radius + 2.6;
  }

  outline.forEach((corner, wall) => {
    const tools = buildWall(wall);
    const holes = holesIn(wall, tools.length, tools.start);
    if (isCentre && wall === 0) {
      buildWheelWall(tools);
      return;
    }
    let from = 0;
    for (const hole of holes) {
      solid(tools, from, hole[0]);
      opening(tools, hole[0], hole[1]);
      [, from] = hole;
    }
    solid(tools, from, tools.length);
    if (isCentre) {
      upperPlanes(tools, 0, tools.length);
    }
  });

  /* Lamps. */

  // A small lamp on the floor that throws white light up a wall or a column.
  function floorLamp(x, z, colour, reach) {
    mason.block("lamp", { at: [x, 0.02, z], size: [0.12, between(0.5, 0.75), 0.12], tint: [...colour, 5] });
    mason.block("metal", { at: [x, 0, z], size: [0.36, 0.14, 0.3], turn: random() });
    if (reach > 0 && lights.length < MOST_LAMPS) {
      lights.push([x, 1.5, z, reach, colour[0] * 1.5, colour[1] * 1.5, colour[2] * 1.5]);
    }
  }

  /* The floor and what grows on it. */

  const lows = [Infinity, Infinity];
  const highs = [-Infinity, -Infinity];
  for (const corner of outline) {
    for (const axis of [0, 1]) {
      lows[axis] = Math.min(lows[axis], corner[axis] - 11);
      highs[axis] = Math.max(highs[axis], corner[axis] + 11);
    }
  }

  // A flat piece of ground, its picture laid on by where it lies.
  function ground(surface, low, high, y, uvFor) {
    const corners = [[low[0], y, high[1]], [high[0], y, high[1]], [high[0], y, low[1]], [low[0], y, low[1]]];
    mason.quad(surface, corners, { size: [high[0] - low[0], high[1] - low[1]], uvs: corners.map(uvFor), hasEdge: false });
  }

  function byMetres(size) {
    return ([x, , z]) => {
      return [x / size, -z / size];
    };
  }

  // Tufts of thin grass round a place.
  function grass(x, z, y, count, spread) {
    let wanted = count;
    if (quality === "low") {
      wanted = count / 3;
    }
    for (let blade = 0; blade < wanted; blade += 1) {
      const angle = random() * Math.PI * 2;
      const away = spread * Math.sqrt(random());
      const footX = x + Math.sin(angle) * away;
      const footZ = z + Math.cos(angle) * away;
      const tall = between(0.3, 1.15);
      const lean = between(-0.35, 0.35);
      const wide = between(0.02, 0.045);
      const face = random() * Math.PI;
      const shade = between(0.5, 1.5);
      const across = [Math.cos(face) * wide, Math.sin(face) * wide];
      mason.quad("grass", [[footX - across[0], y, footZ - across[1]], [footX + across[0], y, footZ + across[1]], [footX + lean + across[0] * 0.2, y + tall, footZ + lean * 0.6], [footX + lean - across[0] * 0.2, y + tall, footZ + lean * 0.6]], { size: [wide, tall], tint: [shade, shade, shade * 0.8, 0], hasEdge: false });
    }
  }

  // Pale dead roots that hang from above.
  function roots(x, z, count) {
    for (let index = 0; index < count; index += 1) {
      let point = [x + between(-1.6, 1.6), height, z + between(-1.6, 1.6)];
      for (let part = 0; part < 4; part += 1) {
        const next = [point[0] + between(-0.4, 0.4), point[1] - between(0.5, 1.5), point[2] + between(-0.4, 0.4)];
        mason.limb("skin", point, next, 0.07 - part * 0.013, 0.055 - part * 0.013, { segments: 5, tint: [0.75, 0.8, 1, 0] });
        point = next;
      }
    }
  }

  /* The great hall. */

  // The wall of the great wheel: its arched niche, the dark doorway with the red glow below it,
  // the pillars with pale chevrons, and the wide steps with a ramp through the middle.
  function buildWheelWall(tools) {
    const [wheelX, wheelY] = place.wheel.at;
    const middle = tools.length / 2 + wheelX;
    const radius = place.wheel.radius + 0.75;
    const top = wheelY + radius;
    const low = wheelY - radius - 0.5;
    const steps = 28;
    const curve = [[-radius, low], [radius, low]];
    for (let step = 0; step <= steps; step += 1) {
      const angle = (step / steps) * Math.PI;
      curve.push([Math.cos(angle) * radius, wheelY + Math.sin(angle) * radius]);
    }
    // The front of the wall round the arch, as strips from the curve up to a level edge.
    for (let index = 2; index < curve.length - 1; index += 1) {
      const [firstX, firstY] = curve[index];
      const [nextX, nextY] = curve[index + 1];
      mason.quad("panel", [tools.spot(middle + firstX, 0.5, firstY), tools.spot(middle + nextX, 0.5, nextY), tools.spot(middle + nextX, 0.5, top + 0.4), tools.spot(middle + firstX, 0.5, top + 0.4)], { size: [1, 1], hasEdge: false });
      mason.quad("panel", [tools.spot(middle + firstX, 0.5, firstY), tools.spot(middle + nextX, 0.5, nextY), tools.spot(middle + nextX, -1.6, nextY), tools.spot(middle + firstX, -1.6, firstY)], { size: [0.6, 2.1] });
      // A thin raised line follows the arch.
      const half = 0.09;
      mason.limb("panel", tools.spot(middle + firstX * 1.03, 0.55, wheelY + (firstY - wheelY) * 1.03), tools.spot(middle + nextX * 1.03, 0.55, wheelY + (nextY - wheelY) * 1.03), half, half, { segments: 5, tint: [1.5, 1.45, 1.5, 0] });
    }
    for (const side of [-1, 1]) {
      const edge = middle + side * radius;
      mason.quad("panel", [tools.spot(edge, 0.5, low), tools.spot(edge, -1.6, low), tools.spot(edge, -1.6, wheelY), tools.spot(edge, 0.5, wheelY)], { size: [2.1, wheelY - low] });
      const from = Math.min(edge, middle + (side * tools.length) / 2);
      const to = Math.max(edge, middle + (side * tools.length) / 2);
      tools.sheet("panel", from, to, low, height, 0.5, [0.95, 0.95, 1, 0]);
      // Smooth planes lean back on both sides of the niche, so that the wheel lies deep.
      upperPlanes(tools, from + Number(side === 1) * 0.35, to - Number(side === -1) * 0.35);
      tools.box("circuit", edge + side * 0.75, low + 0.6, 0.6, 5.6, 1.2, { top: [0.8, 0.5], lean: [0, -0.3] });
    }
    tools.sheet("panel", middle - radius, middle + radius, low, top + 0.5, -1.6, [0.7, 0.7, 0.78, 0]);
    mason.quad("panel", [tools.spot(middle - radius, 0.5, low), tools.spot(middle + radius, 0.5, low), tools.spot(middle + radius, -1.6, low), tools.spot(middle - radius, -1.6, low)], { size: [radius * 2, 2] });
    tools.sheet("panel", middle - tools.length / 2, middle + tools.length / 2, top + 0.4, height, 0.5, [0.9, 0.9, 1, 0]);

    // Dark panels with red lines left and right of the doorway, and the lens ways beside them.
    const sill = STEPS_HEIGHT;
    for (const side of [-1, 1]) {
      const from = Math.min(middle + side * 2.5, middle + side * 6.7);
      tools.sheet("redLines", from, from + 4.2, 0, low, 0.4, [1, 1, 1, 0]);
      const way = middle + side * 8.4;
      opening(tools, way - 1.7, way + 1.7);
      // A pillar with rows of small pale chevrons.
      const pillar = middle + side * 2.05;
      tools.box("panel", pillar, 0, 1.2, low + 0.15, 1.5, { tint: [1.1, 1.05, 1.15, 0] });
      for (let row = 0; row < 5; row += 1) {
        for (const column of [-0.3, 0, 0.3]) {
          for (const lean of [-1, 1]) {
            const at = tools.spot(pillar + column + lean * 0.05, 1.45, low - 0.7 - row * 0.3);
            mason.block("lamp", { at, size: [0.11, 0.035, 0.05], turn: tools.turn, lean: [0, 0], tint: [0.62, 0.58, 0.55, 0.6] });
          }
        }
      }
      for (let up = 0.9; up < low - 2.4; up += 0.62) {
        tools.box("circuit", pillar, up, 1.26, 0.34, 1.62, {});
      }
    }
    // The doorway: black, with a red glow deep inside.
    for (const side of [-1, 1]) {
      mason.quad("panel", [tools.spot(middle + side * 1.45, 0.4, sill), tools.spot(middle + side * 1.45, -8, sill), tools.spot(middle + side * 1.45, -8, low), tools.spot(middle + side * 1.45, 0.4, low)], { size: [8, 4], tint: [0.8, 0.5, 0.5, 0] });
    }
    tools.sheet("redLines", middle - 1.45, middle + 1.45, sill, low, -8, [1.6, 0.8, 0.8, 0.8]);
    mason.quad("panel", [tools.spot(middle - 1.45, 0.4, low), tools.spot(middle + 1.45, 0.4, low), tools.spot(middle + 1.45, -8, low), tools.spot(middle - 1.45, -8, low)], { size: [2.9, 8], tint: [0.7, 0.45, 0.45, 0], hasEdge: false });
    tools.sheet("lamp", middle - 0.4, middle + 0.4, sill + 0.4, sill + 2.6, -7.8, [0.5, 0.05, 0.03, 1.1]);
    mason.quad("steps", [tools.spot(middle - 1.45, 1, sill), tools.spot(middle + 1.45, 1, sill), tools.spot(middle + 1.45, -8, sill), tools.spot(middle - 1.45, -8, sill)], { size: [2.9, 9], hasEdge: false });
    tools.box("panel", middle, low - 0.1, 6.2, 0.5, 1.7, {});

    // The steps, wide and shallow, with the slanted stone of the ramp.
    const stepCount = 10;
    for (let step = 0; step < stepCount; step += 1) {
      const deep = 9.6 - step * 0.86;
      const wide = 15.5 - step * 0.22;
      mason.block("steps", { at: [0, (step * sill) / stepCount, -20 + deep / 2], size: [wide, sill / stepCount, deep], tint: [0.9 + random() * 0.25, 0.9, 1, 0] });
    }
    for (const side of [-1, 1]) {
      mason.block("steps", { at: [side * 1.35, 0, -15.4], size: [0.5, 2.3, 9.8], top: [1, 0.06], lean: [0, -4.4], tint: [1.25, 1.2, 1.3, 0] });
    }
  }

  // The round ceiling: a dark stepped ring with tiny white lamps, and above it the drum of
  // long leaded panes.
  function buildDrum() {
    const drumZ = 0.5;
    const radius = 11;
    const segments = 72;
    const drum = [];
    for (let segment = 0; segment <= segments; segment += 1) {
      const angle = (segment / segments) * Math.PI * 2;
      drum.push([Math.sin(angle), Math.cos(angle)]);
    }
    function ring(surface, innerRadius, innerY, outerRadius, outerY, tint) {
      for (let segment = 0; segment < segments; segment += 1) {
        const [firstX, firstZ] = drum[segment];
        const [nextX, nextZ] = drum[segment + 1];
        const corners = [[firstX * innerRadius, innerY, drumZ + firstZ * innerRadius], [nextX * innerRadius, innerY, drumZ + nextZ * innerRadius], [nextX * outerRadius, outerY, drumZ + nextZ * outerRadius], [firstX * outerRadius, outerY, drumZ + firstZ * outerRadius]];
        const wide = Math.hypot(outerRadius - innerRadius, outerY - innerY);
        const left = (segment * innerRadius * 6.283) / segments / 8;
        const step = (innerRadius * 6.283) / segments / 8;
        mason.quad(surface, corners, { size: [step * 8, wide], uvs: [[left, 0], [left + step, 0], [left + step, wide / 8], [left, wide / 8]], tint, hasEdge: false });
      }
    }
    // The ceiling round the drum bends down to the walls, in steps.
    ring("panel", 16, height - 1, 27, height - 1.5, [0.8, 0.8, 0.95, 0]);
    ring("circuit", 13.6, height - 0.4, 16, height - 1, [0.9, 0.9, 1, 0]);
    ring("panel", 13.6, height - 0.4, 13.6, height + 0.5, [1, 1, 1, 0]);
    ring("circuit", 12.1, height + 0.5, 13.6, height + 0.5, [1, 0.95, 0.95, 0]);
    ring("panel", 12.1, height + 0.5, 12.1, height + 1.5, [1.1, 1, 1, 0]);
    ring("metal", radius, height + 1.5, 12.1, height + 1.5, [2, 1.9, 1.9, 0]);
    const drumTop = height + 15;
    for (let segment = 0; segment < segments; segment += 1) {
      const [firstX, firstZ] = drum[segment];
      const [nextX, nextZ] = drum[segment + 1];
      const left = (segment * 2) / segments;
      const right = ((segment + 1) * 2) / segments;
      // Darker to the right, as in the pictures.
      const light = 0.62 - firstX * 0.3;
      mason.quad("glass", [[firstX * radius, height + 1.5, drumZ + firstZ * radius], [nextX * radius, height + 1.5, drumZ + nextZ * radius], [nextX * radius, drumTop, drumZ + nextZ * radius], [firstX * radius, drumTop, drumZ + firstZ * radius]], { size: [1, 1], uvs: [[left, 0], [right, 0], [right, 1], [left, 1]], tint: [light, light, light, 0], hasEdge: false });
      if (segment % 4 === 0) {
        const wide = 0.16 + Number(segment % 12 === 0) * 0.16;
        mason.block("metal", { at: [firstX * (radius - 0.16), height + 1.4, drumZ + firstZ * (radius - 0.16)], size: [wide, 14, 0.4], turn: Math.atan2(firstX, firstZ), tint: [1.4, 1.3, 1.2, 0] });
      }
      if (segment % 2 === 0) {
        mason.block("metal", { at: [firstX * 11.6, height + 0.7, drumZ + firstZ * 11.6], size: [0.3, 1, 0.5], turn: Math.atan2(firstX, firstZ), tint: [2.4, 2.3, 2.4, 0] });
      }
      if (segment % 9 === 3) {
        mason.block("lamp", { at: [firstX * 12.2, height + 0.05, drumZ + firstZ * 12.2], size: [0.14, 0.3, 0.14], tint: [1, 0.96, 0.9, 6] });
      }
    }
    ring("lamp", 0, drumTop, radius, drumTop, [0.5, 0.47, 0.34, 0.5]);
  }

  function buildCentre() {
    buildDrum();
    ground("floor", [-23, -30], [23, 11], 0, ([x, , z]) => {
      return [0.5 + (x - FLOOR_MIDDLE[0]) / FLOOR_SIZE, 0.5 - (z - FLOOR_MIDDLE[1]) / FLOOR_SIZE];
    });
    ground("floor", [-7.4, 11], [7.4, 44], 0, ([x, , z]) => {
      return [0.5 + (x - FLOOR_MIDDLE[0]) / FLOOR_SIZE, 0.5 - (z - FLOOR_MIDDLE[1]) / FLOOR_SIZE];
    });
    // The pale disc that glows in the middle of the floor.
    mason.lathe("lamp", [[0, 0.03], [2, 0.03]], { segments: 48, at: [0, 0, 3.2], tint: [0.72, 0.6, 0.42, 0.62] });
    // The walkway's stone edges, and mossy ground two steps lower at both sides.
    ground("ground", [-26, 10], [-7, 44], -1.35, byMetres(14));
    ground("ground", [7, 10], [26, 44], -1.35, byMetres(14));
    for (const side of [-1, 1]) {
      for (let z = 11; z < 44; z += 4.1) {
        mason.block("steps", { at: [side * 7.5, -1.4, z + 2], size: [0.9 + random() * 0.12, 1.46 + random() * 0.05, 4], tint: [1.1, 1.1, 1.2, 0] });
      }
      for (let step = 0; step < 6; step += 1) {
        const shade = between(0.85, 1.15);
        mason.block("steps", { at: [side * 13.6, -1.4 + 0.02 * step, 11.4 + (5 - step) * 0.55 - 0.1], size: [11.6 - (side + 1) * 0.6, 0.24 * step + 0.12, 0.56], tint: [shade, shade, shade * 1.05, 0] });
      }
      mason.block("steps", { at: [side * 14, -1.4, 10.8], size: [13, 1.45, 0.8], tint: [1, 1, 1.05, 0] });
      for (let tuft = 0; tuft < 9; tuft += 1) {
        grass(side * between(9, 18), between(15, 25), -1.35, 34, 0.8);
      }
    }
    for (let tuft = 0; tuft < 5; tuft += 1) {
      grass(between(-19, -13), between(-8, 0), 0, 30, 0.7);
    }
    // A pale spotted trunk that grows out of a broken hole in the wall, on the left.
    for (let count = 0; count < 9; count += 1) {
      mason.block("metal", { at: [-18.6 + between(-0.9, 0.9), between(-1.2, 1.6), 17 + between(-1.5, 1.5)], size: [between(0.6, 1.5), between(0.5, 1.4), between(0.6, 1.4)], turn: random() * 3, tint: [0.4, 0.4, 0.4, 0] });
    }
    let point = [-18.2, -1.4, 17.4];
    const trunk = [[-17.2, 0.4, 17.9], [-17.6, 2, 17.2], [-18.6, 3.2, 16.6]];
    trunk.forEach((next, part) => {
      mason.limb("skin", point, next, 0.62 - part * 0.14, 0.5 - part * 0.13, { segments: 11, tint: [2.2, 2.05, 1.75, 0] });
      for (let spotIndex = 0; spotIndex < 9; spotIndex += 1) {
        const share = random();
        const angle = between(-0.4, 2);
        const reach = 0.56 - part * 0.13;
        mason.block("metal", { at: [point[0] + (next[0] - point[0]) * share + Math.cos(angle) * reach, point[1] + (next[1] - point[1]) * share, point[2] + (next[2] - point[2]) * share + Math.sin(angle) * reach], size: [0.16, between(0.1, 0.24), 0.1], turn: angle, tint: [1, 1, 1, 0] });
      }
      point = next;
    });
    for (const [x, z] of [[-14, -11], [14.5, -11], [-19, 9.4], [19.2, 10.4], [-9.8, -18.3]]) {
      floorLamp(x, z, [0.9, 0.95, 1], 0);
    }
  }

  /* The other areas. */

  function buildHall() {
    ground("ground", lows, highs, 0, byMetres(14));
    jadeDoorway(place.doorway);
    for (let tuft = 0; tuft < 30; tuft += 1) {
      const [x, z] = somewhere();
      grass(x, z, 0, 26, 0.75);
    }
    for (const node of layout.nodes.values()) {
      if (node.isOwn) {
        grass(node.x + between(-2, 2), node.z + between(1.6, 2.4), 0, 24, 0.7);
      }
    }
    for (let count = 0; count < 7; count += 1) {
      const [x, z] = somewhere();
      roots(x, z, 4);
    }
    // One lamp near you, so that the ochre ground reads, and one over the middle.
    const { from, to } = place.camera;
    lights.unshift([from[0] + (to[0] - from[0]) * 0.32, 5, from[2] + (to[2] - from[2]) * 0.32, 14, 1.5, 1.35, 1.0]);
    lights.push([to[0], 5, to[2], 17, 0.7, 0.85, 1.1]);
  }

  // A doorway that stands free in a hall, with a holder behind it against pale jade light, as in
  // the pictures: two columns with lamps at their feet, a lintel, and a grating on one side.
  // `at` is its middle, `faces` is 1 when you see it from the entrance's side and `back` is how
  // far behind it the light is.
  function jadeDoorway({ at, wide, faces, back, grateSide }) {
    const half = wide / 2;
    const tools = toolsFor([at[0] - 20 * faces, at[1]], [at[0] + 20 * faces, at[1]], [0, faces], 1);
    const middle = 20;
    for (const side of [-1, 1]) {
      column(tools, middle + side * (half + 0.95), height, true);
    }
    tools.box("panel", middle, 5.6, wide + 1, height - 5.6, 1.1, { tint: [0.7, 0.7, 0.8, 0] });
    tools.box("metal", middle, 5.35, wide + 0.6, 0.3, 1.3, { tint: [2, 2, 2.2, 0] });
    const from = middle + grateSide * (half + 1.9);
    grating(tools, Math.min(from, from + grateSide * 3.2), Math.max(from, from + grateSide * 3.2), 0.4, 6.6);
    tools.box("metal", from + grateSide * 1.6, 6.6, 3.6, height - 6.6, 0.8, { tint: [1.6, 1.6, 1.8, 0] });
    // Far enough to the sides that you see no edge of the lit wall through the doorway.
    const spread = half + 4;
    tools.sheet("panel", middle - spread, middle + spread, 0, 7, -back, [1.3, 2.5, 1.7, 1.6]);
    tools.wash(middle, 0, wide * 2.4, 6, -back + 0.5, [0.26, 0.47, 0.33], 1);
    for (let post = -spread; post < spread; post += between(1.6, 3.4)) {
      tools.box("metal", middle + post, 0, between(0.2, 0.6), 7, 0.3, { out: -back + 0.6, tint: [1, 1.1, 1.1, 0] });
    }
    tools.box("metal", middle, between(3.6, 4.4), spread * 2, 0.35, 0.3, { out: -back + 0.6, tint: [1, 1.1, 1.1, 0] });
    lights.unshift([at[0], 3.5, at[1] - faces * (back - 2.5), 11, 1.1, 2.1, 1.45]);
  }

  // A side room's floor, its wheel and what lies about.
  function buildSideRoom(isGold) {
    // The planks run from where you stand to the wheel.
    const { from } = place.camera;
    const [wheelX, , wheelZ] = place.wheel.at;
    const way = [wheelX - from[0], wheelZ - from[2]];
    const far = Math.hypot(...way);
    ground("planks", lows, highs, 0, ([x, , z]) => {
      return [(x * way[1] - z * way[0]) / far / 6, (x * way[0] + z * way[1]) / far / 12];
    });
    if (isGold) {
      // Low gold light that glides along them.
      lights.unshift([wheelX - way[0] * 0.2, 1.6, wheelZ - way[1] * 0.2, 13, 3, 1.75, 0.6]);
    }
    buildWheelStand(isGold);
    place.pillars.forEach((pillar, index) => {
      bigPillar(pillar, !isGold && index === 0);
    });
    // Loose slabs that lean against each other, off the ways between you and what you need.
    for (let count = 0; count < 14; count += 1) {
      const [x, z] = somewhere();
      const [eyeX, , eyeZ] = from;
      const watched = [...layout.nodes.values()].map((node) => {
        return [node.x, node.z];
      });
      watched.push([wheelX, wheelZ], [place.foes[1][0], place.foes[1][2]], [place.foes[0][0], place.foes[0][2]]);
      const isInTheWay = watched.some(([toX, toZ]) => {
        const length = Math.hypot(toX - eyeX, toZ - eyeZ);
        const along = ((x - eyeX) * (toX - eyeX) + (z - eyeZ) * (toZ - eyeZ)) / length;
        const aside = Math.abs((x - eyeX) * (toZ - eyeZ) - (z - eyeZ) * (toX - eyeX)) / length;
        return along > 0 && along < length + 3 && aside < 2.7;
      });
      if (!isInTheWay && Math.hypot(eyeX - x, eyeZ - z) > 8) {
        mason.block("circuit", { at: [x, 0, z], size: [between(0.7, 1.6), between(0.4, 1.3), between(0.6, 1.2)], turn: random() * 3, tint: [0.8, 0.8, 0.8, 0] });
        mason.block("panel", { at: [x + 0.7, 0, z + 0.3], size: [between(0.9, 1.9), between(1.2, 2.8), 0.22], turn: random() * 3, lean: [0.2, 0.7] });
      }
    }
    lights.push([place.camera.to[0], 4.5, place.camera.to[2], 15, 0.5, 0.42, 0.52]);
    // Your own spot isn't pitch dark either.
    lights.push([from[0] + way[0] * 0.16, 4, from[2] + way[1] * 0.16, 11, 0.62, 0.5, 0.52]);
  }

  // A huge pillar that stands in a side room and breaks it up. It looks at where you stand; in
  // the red rooms the first one has a wide slit of glowing red on its face.
  function bigPillar({ at, wide }, hasSlit) {
    const [eyeX, , eyeZ] = place.camera.from;
    const away = Math.hypot(eyeX - at[0], eyeZ - at[1]);
    const inward = [(eyeX - at[0]) / away, (eyeZ - at[1]) / away];
    const across = [-inward[1] * 10, inward[0] * 10];
    const tools = toolsFor([at[0] - across[0], at[1] - across[1]], [at[0] + across[0], at[1] + across[1]], inward, between(0.6, 0.95));
    if (hasSlit) {
      redSlit(tools, 10, wide * 0.32, [1.2, 8.6]);
      tools.box("panel", 10, 0, wide, height, 1.6, { out: -0.9 });
      return;
    }
    tools.box("panel", 10, 0, wide, height, wide, { out: -wide / 2, top: [0.84, 0.84] });
    tools.box("circuit", 10 + wide * between(-0.2, 0.2), 0.4, wide * between(0.35, 0.6), height, wide, { out: -wide / 2 + 0.07, top: [0.84, 0.84] });
    tools.box("panel", 10, 0, wide * 1.12, between(0.4, 0.9), wide * 1.1, { out: -wide / 2 });
    for (let count = 0; count < 2; count += 1) {
      tools.box("panel", 10, between(2, height - 2), wide * 1.02, between(0.12, 0.3), wide * 0.96, { out: -wide / 2 + 0.06, tint: [0.5, 0.5, 0.52, 0] });
    }
  }

  // A narrow upright lamp of gold light set in the wall.
  function goldLamp(tools, at) {
    const tall = between(2.6, 4.6);
    const low = between(1.1, 2);
    const wide = between(0.24, 0.5);
    tools.box("metal", at, low - 0.3, wide + 0.45, tall + 0.6, 0.55, { tint: [1.4, 1.2, 1, 0] });
    tools.box("lamp", at, low, wide, tall, 0.62, { tint: [0.6, 0.34, 0.1, 1.1] });
    tools.wash(at, low - 0.5, wide * 7, tall * 1.5, 0.66, [0.16, 0.085, 0.025], 1);
    const [x, , z] = tools.spot(at, 1.5, 0);
    if (lights.length < 4) {
      lights.push([x, 3, z, 7.5, 1.7, 1, 0.4]);
    }
  }

  // A tall slit with rounded ends, full of glowing red like lava behind glass.
  // `half` is half its width, and it goes from `low` to `high`.
  function redSlit(tools, at, half, [low, high] = [between(0.8, 2.2), between(4.4, 8.4)]) {
    const corners = 9;
    const out = 1.1;
    const points = [];
    for (let step = 0; step <= corners; step += 1) {
      const angle = (step / corners) * Math.PI;
      points.push([Math.cos(angle) * half, high + Math.sin(angle) * half]);
    }
    for (let step = 0; step <= corners; step += 1) {
      const angle = Math.PI + (step / corners) * Math.PI;
      points.push([Math.cos(angle) * half, low + Math.sin(angle) * half]);
    }
    tools.box("panel", at, 0, half * 2 + 1.5, high + half + 0.9, out - 0.1, { tint: [0.8, 0.75, 0.85, 0] });
    const middle = [0, (low + high) / 2];
    points.forEach((point, index) => {
      const next = points[(index + 1) % points.length];
      function place3([x, y], deep) {
        return tools.spot(at + x, deep, y);
      }
      function uvOf([x, y]) {
        return [0.5 + (x / half) * 0.16, (y - low + half) / (high - low + half * 2)];
      }
      mason.quad("lava", [place3(point, out - 0.14), place3(next, out - 0.14), place3(middle, out - 0.14), place3(middle, out - 0.14 + 0.001)], { size: [1, 1], uvs: [uvOf(point), uvOf(next), uvOf(middle), uvOf(middle)], hasEdge: false });
      mason.limb("metal", place3(point, out - 0.12), place3(next, out - 0.12), 0.1, 0.1, { segments: 5, tint: [1.4, 1.1, 1.2, 0] });
    });
    for (const side of [-1, 1]) {
      tools.box("metal", at + side * (half + 0.35), low, 0.16, high - low, out + 0.06, { tint: [1.8, 1.5, 1.6, 0] });
    }
    const [x, , z] = tools.spot(at, 2.4, 0);
    if (lights.length < 4) {
      lights.push([x, 3.4, z, 7.5, 1.9, 0.27, 0.13]);
    }
  }

  // The flat stone a side room's wheel hangs on, with two small white lamps under it.
  function buildWheelStand(isGold) {
    const { at, radius, faces } = place.wheel;
    const out = [Math.sin(faces), Math.cos(faces)];
    const across = [Math.cos(faces), -Math.sin(faces)];
    let surface = "panel";
    if (isGold) {
      surface = "circuit";
    }
    mason.block("panel", { at: [at[0] - out[0] * 0.75, 0, at[2] - out[1] * 0.75], size: [radius * 2 + 3, height, 0.9], turn: faces, tint: [0.95, 0.95, 1.1, 0] });
    for (const side of [-1, 1]) {
      const away = radius + 1.8;
      mason.block(surface, { at: [at[0] + across[0] * side * away, 0, at[2] + across[1] * side * away], size: [1.7, height, 2], turn: faces, top: [0.72, 0.6], lean: [0, -0.3], tint: [1.15, 1.1, 1.2, 0] });
      const lampX = at[0] + across[0] * side * (radius - 0.5) + out[0] * 0.7;
      const lampZ = at[2] + across[1] * side * (radius - 0.5) + out[1] * 0.7;
      floorLamp(lampX, lampZ, [1, 1.05, 1.25], 4.5);
      // Two beams of light that climb the wall under the wheel.
      const foot = [at[0] + across[0] * side * (radius - 0.5) - out[0] * 0.24, at[2] + across[1] * side * (radius - 0.5) - out[1] * 0.24];
      const corners = [[-1, 0], [1, 0], [1, 5], [-1, 5]].map(([wide, up]) => {
        return [foot[0] + across[0] * wide * 1.3, up, foot[1] + across[1] * wide * 1.3];
      });
      mason.quad("wash", corners, { size: [2.6, 5], uvs: [[0, 0], [1, 0], [1, 1], [0, 1]], tint: [0.5, 0.56, 0.85, 0.22], hasEdge: false });
    }
  }

  function buildBehind() {
    ground("planks", lows, highs, 0, byMetres(6));
    nearWalls(8).forEach(([x, z], index) => {
      if (index < 3) {
        floorLamp(x, z, [0.9, 0.95, 1], 5);
      }
    });
    lights.push([0, 5, -12, 10, 1.9, 0.35, 0.2]);
    lights.push([6, 8, -18, 15, 0.7, 0.6, 1]);
    lights.push([-9, 5, -20, 10, 0.75, 0.55, 0.6]);
    for (let count = 0; count < 4; count += 1) {
      const [x, z] = somewhere();
      grass(x, z, 0, 16, 0.6);
    }
  }

  // Somewhere on the floor, not at the lenses.
  function somewhere() {
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const spot = [between(lows[0] + 12, highs[0] - 12), between(lows[1] + 12, highs[1] - 12)];
      const isClear = [...layout.nodes.values()].every((node) => {
        return Math.hypot(node.x - spot[0], node.z - spot[1]) > 1.9;
      });
      if (isClear && isInRoom(spot)) {
        return spot;
      }
    }
    return [place.camera.to[0], place.camera.to[2]];
  }

  // Places along the walls, `apart` metres from one to the next.
  function nearWalls(apart) {
    const spots = [];
    outline.forEach((corner, wall) => {
      const tools = buildWall(wall);
      const holes = holesIn(wall, tools.length, tools.start);
      for (let at = apart / 2; at < tools.length; at += apart) {
        const isAtHole = holes.some((hole) => {
          return at > hole[0] && at < hole[1];
        });
        if (!isAtHole) {
          const [x, , z] = tools.spot(at, 1.7, 0);
          spots.push([x, z]);
        }
      }
    });
    return spots;
  }

  // Dark beams across the ceiling of every area but the great hall.
  function buildCeiling() {
    ground("panel", lows, highs, height, byMetres(8));
    for (let z = lows[1] + 12; z < highs[1] - 10; z += between(3, 5)) {
      mason.block("metal", { at: [(lows[0] + highs[0]) / 2, height - 0.9, z], size: [highs[0] - lows[0], 0.9, between(0.6, 1.2)], tint: [1.3, 1.3, 1.5, 0] });
    }
  }

  if (isCentre) {
    buildCentre();
  } else {
    buildCeiling();
  }
  if (place.style === "hall") {
    buildHall();
  } else if (place.style === "gold" || place.style === "red") {
    buildSideRoom(place.style === "gold");
  } else if (place.style === "behind") {
    buildBehind();
  }
  for (const [index, node] of layout.nodes) {
    const headings = NODES[index].exits.map((exit, turn) => {
      return headingOf(layout, index, turn);
    });
    buildPedestal(mason, index, node, headings, height);
  }
  return { up: style.up, down: style.down, fog: style.fog, density: style.density, mist: style.mist, lights };
}

// The round pedestal of a lens, in two steps: a rounded drum and a thin grooved disc on it,
// with a small dark red mark for every way the lens can look. A fixed lens hangs from a rod.
function buildPedestal(mason, index, { x, y, z }, headings, ceiling) {
  if (NODES[index].kind === "fixed") {
    mason.limb("metal", [x, HANGING_HEIGHT - 1.75, z], [x, ceiling, z], 0.16, 0.24, { segments: 10, tint: [1.4, 1.4, 1.5, 0] });
    mason.lathe("metal", [[0.3, 0], [0.62, 0.3], [0.7, 0.9]], { segments: 14, at: [x, ceiling - 0.9, z], tint: [1.3, 1.3, 1.4, 0] });
    return;
  }
  for (const heading of headings) {
    const out = [Math.sin(heading), Math.cos(heading)];
    mason.block("lamp", { at: [x + out[0] * 1.08, y + 1.71, z + out[1] * 1.08], size: [0.62, 0.09, 0.2], turn: heading, top: [0.8, 0.6], tint: [0.5, 0.02, 0.03, 0.6] });
    mason.block("metal", { at: [x + out[0] * 1.02, y + 1.7, z + out[1] * 1.02], size: [0.76, 0.07, 0.36], turn: heading, tint: [1.4, 1.2, 1.2, 0] });
  }
  const outline = [[1.95, 0], [1.95, 0.12], [1.62, 0.16], [1.55, 0.2], [1.55, 0.85], [1.62, 0.95], [1.62, 1.12], [1.5, 1.24], [1.3, 1.27], [1.3, 1.36], [1.26, 1.38], [1.26, 1.44], [1.3, 1.46], [1.3, 1.54], [1.26, 1.56], [1.26, 1.6], [1.29, 1.62], [1.29, 1.68], [1.22, 1.72], [0, 1.72]];
  mason.lathe("metal", outline, { segments: 40, at: [x, y, z], tint: [1.25, 1.2, 1.3, 0] });
}
