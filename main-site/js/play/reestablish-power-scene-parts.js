// The things that stand about in Reestablish Power's town, each modelled once after its picture
// and used where it's needed: crates, tanks, generators, consoles, monitors, stones and bushes.
// Every one is built round its own foot, facing +z, by a shaper (reestablish-power-scene-shapes.js).

import { add } from "./reestablish-power-scene-shapes.js";

export const OCHRE = [1.15, 0.78, 0.36];
export const ORANGE = [1.25, 0.6, 0.22];
export const BLACK = [0.2, 0.19, 0.19];
export const GREY = [0.62, 0.6, 0.57];
export const PALE = [1.35, 1.2, 0.98];
export const RUSTED = [0.62, 0.38, 0.25];
export const VEX = [0.2, 0.27, 0.1];

// A crate two metres wide: foil on the sides that show, a frame of bars and corner blocks (13).
export function crate(shaper, at, { yaw = 0, size = 2, foil = ["front"], sand = 0 } = {}) {
  shaper.within({ at, yaw, scale: size / 2 }, () => {
    const cells = {};
    for (const side of foil) {
      cells[side] = "foil";
    }
    shaper.use("cells", [1, 1, 1], sand);
    let wide = 1.86;
    if (shaper.detail < 0.4) {
      wide = 2;
    }
    shaper.box([0, 1, 0], [wide, wide, wide], { bevel: 0.01, cells });
    if (shaper.detail < 0.4) {
      // The frame is painted on as well, which does for small machines.
      return;
    }
    shaper.use("steel", [0.34, 0.31, 0.28], sand);
    for (const x of [-0.94, 0.94]) {
      for (const z of [-0.94, 0.94]) {
        shaper.box([x, 1, z], [0.13, 2, 0.13]);
      }
    }
    for (const y of [0.06, 1.94]) {
      for (const side of [-0.94, 0.94]) {
        shaper.box([0, y, side], [1.8, 0.12, 0.12]);
        shaper.box([side, y, 0], [0.12, 0.12, 1.8]);
      }
    }
    shaper.use("steel", [0.75, 0.68, 0.55], sand + 0.12);
    shaper.box([0, 1.97, 0], [1.7, 0.05, 1.7]);
  });
}

// One of the round storage tanks: a black drum with a pale domed lid (02, 08).
export function drum(shaper, at, radius, height) {
  shaper.use("steel", [0.2, 0.18, 0.17], 0.02);
  shaper.turned(at, [[radius * 0.98, 0], [radius, 0.1], [radius, height * 0.8], [radius * 1.09, height * 0.82], [radius * 1.1, height]], 40, { isHard: true });
  shaper.use("steel", [1.45, 1.28, 1.02], 0.14);
  shaper.turned(add(at, [0, height, 0]), [[radius * 1.1, 0], [radius * 1.08, 0.14], [radius * 0.93, 0.34], [radius * 0.55, 0.52], [radius * 0.2, 0.58], [0.02, 0.6]], 40);
  shaper.use("steel", [0.5, 0.42, 0.33]);
  shaper.turned(add(at, [0, height + 0.5, 0]), [[radius * 0.24, 0], [radius * 0.24, 0.16], [0.01, 0.17]], 18, { isHard: true });
  for (let index = 0; index < 9; index += 1) {
    const angle = index * 0.7 + 0.2;
    shaper.box([at[0] + Math.sin(angle) * radius * 1.08, at[1] + height * 0.88, at[2] + Math.cos(angle) * radius * 1.08], [0.18, 0.4, 0.16], { yaw: (angle * 180) / Math.PI });
  }
}

// A huge tank lying on its side, its round end towards +z (09, 3-2).
export function lyingTank(shaper, at, radius, long, { tint = [0.86, 0.72, 0.56], hasStand = true } = {}) {
  shaper.within({ at }, () => {
    const middle = radius + 0.5;
    let sides = 36;
    if (shaper.detail < 0.4) {
      sides = 24;
    }
    const ring = (far, z) => {
      return Array.from({ length: sides }, (unused, step) => {
        const angle = (step / sides) * Math.PI * 2;
        return [Math.cos(angle) * far, middle + Math.sin(angle) * far, z];
      });
    };
    shaper.use("steel", tint, 0.1);
    const rows = [];
    // The mantle, in ribbed rings.
    const count = Math.round(long / 0.8);
    for (let index = 0; index <= count; index += 1) {
      const z = -long + (index / count) * long;
      let swell = 0.985;
      if (index % 3 === 0) {
        swell = 1.02;
      }
      rows.push(ring(radius * swell, z));
    }
    shaper.grid(rows, { isRound: true });
    shaper.grid([ring(radius * 1.02, 0), ring(radius * 1.02, 0.18), ring(radius * 0.93, 0.32)], { isRound: true });
    shaper.grid([ring(radius * 0.93, -long - 0.28), ring(radius * 1.02, -long - 0.16), ring(radius * 1.02, -long)], { isRound: true });
    // The end, with the spokes of the picture on it.
    shaper.use("cells", tint, 0);
    shaper.disc([0, middle, 0.3], radius * 0.96, "tankEnd");
    shaper.within({ at: [0, middle, -long - 0.26], yaw: 180 }, () => {
      shaper.disc([0, 0, 0], radius * 0.96, "tankEnd");
    });
    shaper.use("steel", [0.42, 0.36, 0.3]);
    shaper.within({ at: [0, middle, 0.3], tilt: 90 }, () => {
      shaper.turned([0, 0, 0], [[radius * 0.4, 0], [radius * 0.4, 0.14], [radius * 0.34, 0.2], [radius * 0.12, 0.24], [radius * 0.1, 0.3], [0.01, 0.31]], 28, { isHard: true });
    });
    shaper.tube([[-radius * 0.45, middle + radius * 0.9, 0.1], [-radius * 0.45, middle + radius * 1.25, 0.1], [radius * 0.45, middle + radius * 1.25, 0.1], [radius * 0.45, middle + radius * 0.9, 0.1]], 0.06, { sides: 6 });
    if (hasStand) {
      shaper.use("steel", BLACK, 0.05);
      for (let z = -long + 0.6; z < 0; z += 2.4) {
        for (const side of [-1, 1]) {
          shaper.beam([side * radius * 1.02, 0, z], [side * radius * 0.86, middle - radius * 0.35, z], 0.24);
          shaper.beam([side * radius * 1.02, 0.2, z], [side * radius * 0.95, middle - radius * 0.7, z + 2.2], 0.12);
        }
        shaper.beam([-radius, 0.4, z], [radius, 0.4, z], 0.22);
      }
    }
  });
}

// The black generator (06): a bulky body with sloping lids, ribs, thick bent pipes and a rail.
export function generator(shaper, at, yaw) {
  shaper.within({ at, yaw }, () => {
    shaper.use("steel", BLACK, 0.03);
    shaper.box([0, 0.2, 0], [4.4, 0.4, 3.4], { bevel: 0.06 });
    shaper.box([-0.4, 1.35, 0], [2.7, 2.1, 2.9], { bevel: 0.1 });
    shaper.box([1.55, 1.05, 0.1], [1.3, 1.5, 2.5], { bevel: 0.08 });
    // The slanting shoulders and the lid.
    for (const [z, tilt] of [[0.98, 38], [-0.98, -38]]) {
      shaper.box([-0.4, 2.72, z], [2.6, 0.16, 1.35], { tilt, bevel: 0.05 });
      for (const x of [-1.2, -0.4, 0.4]) {
        shaper.box([x, 2.82, z], [0.1, 0.12, 1.3], { tilt });
      }
    }
    shaper.box([-0.4, 3.05, 0], [2.7, 0.26, 1.1], { bevel: 0.06 });
    shaper.use("steel", RUSTED, 0.05);
    shaper.beam([-1.6, 3.28, 0.3], [0.9, 3.28, 0.3], 0.07);
    shaper.use("cells", [0.75, 0.72, 0.7]);
    for (const [x, y, z, wide, high] of [[1.55, 1.05, 1.37, 1.15, 1.35], [-1.35, 1.3, 1.48, 0.7, 1.7]]) {
      shaper.face([[x - wide / 2, y - high / 2, z], [x + wide / 2, y - high / 2, z], [x + wide / 2, y + high / 2, z], [x - wide / 2, y + high / 2, z]], { cell: "machine" });
    }
    shaper.face([[-1.77, 0.4, -1.2], [-1.77, 0.4, 1.2], [-1.77, 2.3, 1.2], [-1.77, 2.3, -1.2]], { cell: "machine" });
    shaper.use("steel", [0.3, 0.28, 0.27], 0.02);
    for (let index = 0; index < 3; index += 1) {
      const z = 0.9 - index * 0.42;
      shaper.tube([[0.75, 2.5, z], [1.3, 2.75, z], [1.95, 2.45, z], [2.12, 1.7, z], [2.12, 0.5, z]], 0.13, { sides: 9 });
    }
    shaper.tube([[0.5, 1.5, 1.45], [0.5, 1.5, 1.75], [0.85, 1.35, 1.9], [0.95, 0.5, 1.9], [0.95, 0.1, 1.9]], 0.09, { sides: 8 });
    railing(shaper, [[1.1, 0.4, 1.95], [2.5, 0.4, 1.95], [2.5, 0.4, -1.6]], 0.75, ORANGE);
    railing(shaper, [[-2.1, 0.4, 1.8], [-3.1, 0.2, 1.8]], 0.75, ORANGE);
  });
}

// Rails and posts along a line of places.
export function railing(shaper, places, height, tint) {
  shaper.use("steel", tint, 0.02);
  for (let index = 0; index < places.length - 1; index += 1) {
    const [from, to] = [places[index], places[index + 1]];
    for (const [share, thick] of [[1, 0.075], [0.62, 0.045], [0.34, 0.045]]) {
      shaper.beam(add(from, [0, height * share, 0]), add(to, [0, height * share, 0]), thick);
    }
    const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
    const count = Math.max(1, Math.round(long / 1.5));
    shaper.use("steel", [0.33, 0.3, 0.28], 0.02);
    for (let post = 0; post <= count; post += 1) {
      const place = add(from, add(to, from, -1), post / count);
      shaper.beam(place, add(place, [0, height * 1.04, 0]), 0.09, 0.06);
    }
    shaper.use("steel", tint, 0.02);
  }
}

// A stretch of console desk with lit keys and a monitor on it now and then (12).
export function consoleRow(shaper, at, yaw, count, { monitors = [1, 0, 1, 1], tint = [0.8, 0.78, 0.72], hasKeys = true } = {}) {
  shaper.within({ at, yaw }, () => {
    for (let index = 0; index < count; index += 1) {
      const x = (index - (count - 1) / 2) * 1.32;
      shaper.use("cells", tint);
      shaper.box([x, 0.4, -0.1], [1.28, 0.8, 0.75], { cells: { front: "console", left: "console", right: "console" } });
      // The sloping desk.
      const [low, high] = [0.8, 1.16];
      let cell = "keys";
      if (!hasKeys) {
        cell = "console";
      }
      shaper.use("cells", tint);
      shaper.face([[x - 0.64, low, 0.42], [x + 0.64, low, 0.42], [x + 0.64, high, -0.22], [x - 0.64, high, -0.22]], { cell });
      shaper.use("steel", [0.36, 0.35, 0.33]);
      shaper.box([x, high - 0.19, -0.36], [1.3, 0.42, 0.3], { bevel: 0.03 });
      for (const side of [-0.65, 0.65]) {
        shaper.box([x + side, 0.98, 0.08], [0.045, 0.2, 0.72], { tilt: 29 });
      }
      if (monitors[index % monitors.length] === 1) {
        monitor(shaper, [x + 0.1, high + 0.02, -0.3], (index * 37) % 23 - 11);
      }
    }
  });
}

// An old boxy monitor.
export function monitor(shaper, at, yaw) {
  shaper.within({ at, yaw }, () => {
    shaper.use("cells", [0.8, 0.77, 0.7]);
    shaper.box([0, 0.4, 0], [0.86, 0.62, 0.7], { bevel: 0.04, cells: { front: "monitor", left: "vent", right: "vent", top: "console", back: "vent" } });
    shaper.use("steel", [0.25, 0.24, 0.23]);
    shaper.box([0, 0.06, 0], [0.5, 0.12, 0.45]);
  });
}

// A tall arched cabinet with six small screens (4-3).
export function screenCabinet(shaper, at, yaw) {
  shaper.within({ at, yaw }, () => {
    shaper.use("steel", [0.17, 0.165, 0.17]);
    for (const x of [-0.72, 0.72]) {
      shaper.box([x, 1.5, 0], [0.12, 3, 0.95], { bevel: 0.05 });
      shaper.box([x, 0.55, 0.42], [0.12, 1.1, 0.5], { bevel: 0.05 });
    }
    shaper.box([0, 2.96, 0.1], [1.5, 0.34, 1.1], { bevel: 0.1 });
    shaper.box([0, 0.5, 0.1], [1.4, 1, 0.8]);
    shaper.use("cells", [0.95, 0.95, 0.95]);
    shaper.face([[-0.67, 0.95, 0.3], [0.67, 0.95, 0.3], [0.67, 2.8, -0.05], [-0.67, 2.8, -0.05]], { cell: "screens" });
    shaper.face([[-0.67, 0.85, 0.75], [0.67, 0.85, 0.75], [0.67, 1.08, 0.35], [-0.67, 1.08, 0.35]], { cell: "keys" });
    shaper.use("steel", [0.3, 0.29, 0.28]);
    for (let index = 0; index < 5; index += 1) {
      shaper.tube([[-0.5 + index * 0.24, 3.1, -0.1], [-0.5 + index * 0.24, 3.5, -0.3], [-0.45 + index * 0.24, 3.75, -0.5]], 0.035, { sides: 5 });
    }
  });
}

// A light steel lattice between two places: two or four legs with crossing bars.
export function lattice(shaper, from, to, wide, parts, thick = 0.12) {
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      shaper.beam(add(from, [x * wide, 0, z * wide]), add(to, [x * wide, 0, z * wide]), thick);
    }
  }
  for (let index = 0; index < parts; index += 1) {
    if (shaper.detail < 0.4 && index % 2 === 1) {
      // Every other cross will do on small machines.
      continue;
    }
    const low = add(from, add(to, from, -1), index / parts);
    const high = add(from, add(to, from, -1), (index + 1) / parts);
    for (const [first, second] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) {
      const one = add(low, [first[0] * wide, 0, first[1] * wide]);
      const two = add(high, [second[0] * wide, 0, second[1] * wide]);
      shaper.beam(one, two, thick * 0.6);
      if (shaper.detail >= 0.5) {
        shaper.beam(add(high, [first[0] * wide, 0, first[1] * wide]), two, thick * 0.6);
      }
    }
  }
}

// Stones, bushes and grass, scattered over an area. groundAt gives the height of the sand.
export function scatter(shaper, random, area, counts, groundAt, isFree) {
  const [left, right, near, far] = area;
  function place() {
    for (let tries = 0; tries < 12; tries += 1) {
      const x = left + random() * (right - left);
      const z = near + random() * (far - near);
      if (isFree(x, z)) {
        return [x, groundAt(x, z), z];
      }
    }
    return null;
  }
  shaper.use("rock", [0.62, 0.72, 0.8], 0.1);
  for (let index = 0; index < counts.stones * shaper.detail ** 1.4; index += 1) {
    const at = place();
    if (at !== null) {
      const size = 0.05 + random() * random() * random() * 0.42;
      let fineness = 4;
      if (size > 0.16) {
        fineness = 7 / shaper.detail ** 0.3;
      }
      shaper.ball(add(at, [0, size * 0.25, 0]), [size, size * (0.5 + random() * 0.3), size * (0.7 + random() * 0.5)], { fineness, lump: 0.35, seed: random() * 9 });
    }
  }
  shaper.use("plants");
  for (let index = 0; index < counts.plants * shaper.detail ** 0.5; index += 1) {
    const at = place();
    if (at !== null) {
      const kind = Math.floor(random() * 4);
      shaper.use("plants", [0.8 + random() * 0.4, 0.75 + random() * 0.3, 0.75 + random() * 0.2]);
      shaper.plant(add(at, [0, -0.04, 0]), 0.5 + random() * 0.9, kind, random() * 3);
    }
  }
}

// A torn piece of a Vex, green and bent (03, 16).
export function scrap(shaper, at, size, random) {
  shaper.within({ at, yaw: random() * 360, tilt: random() * 40 - 20 }, () => {
    shaper.use("steel", [VEX[0] * 1.5, VEX[1] * 1.5, VEX[2] * 1.5], 0.06);
    const rows = [];
    for (let row = 0; row < 6; row += 1) {
      rows.push(Array.from({ length: 7 }, (unused, column) => {
        const angle = -1.3 + (column / 6) * 2.6;
        const far = size * (0.4 + 0.12 * Math.sin(column * 2.7 + row * 1.3) + 0.07 * random());
        return [Math.sin(angle) * far, Math.cos(angle) * far * 0.6 + 0.05, (row / 5 - 0.5) * size * (1.3 - Math.abs(column - 3) * 0.17)];
      }));
    }
    shaper.grid(rows);
    shaper.grid(rows, { isTurned: true });
    shaper.ball([0.1 * size, size * 0.12, 0], [size * 0.2, size * 0.16, size * 0.34], { fineness: 6, lump: 0.3 });
  });
}

// A yellow pallet frame lying in the sand (01, 04).
export function pallet(shaper, at, yaw, tilt = 0) {
  shaper.within({ at, yaw, tilt }, () => {
    shaper.use("steel", OCHRE, 0.16);
    for (const z of [-0.6, 0.6]) {
      shaper.box([0, 0.12, z], [3.2, 0.1, 0.1]);
      for (const x of [-1.4, -0.5, 0.5, 1.4]) {
        shaper.box([x, 0.2, z], [0.12, 0.2, 0.12]);
      }
    }
    for (const x of [-1.55, -0.52, 0.52, 1.55]) {
      shaper.box([x, 0.12, 0], [0.1, 0.09, 1.2]);
    }
    shaper.use("steel", [0.42, 0.37, 0.32], 0.3);
    shaper.box([0, 0.08, 0], [3, 0.03, 1.1]);
  });
}

// A loose steel plate, pressed like an envelope (02).
export function loosePlate(shaper, at, size, yaw, tilt = 0) {
  shaper.use("cells", [0.95, 0.9, 0.82], 0.24);
  shaper.box(add(at, [0, 0.07, 0]), [size, 0.09, size * 0.8], { yaw, tilt, cells: { top: "plate" }, bevel: 0.015 });
}
