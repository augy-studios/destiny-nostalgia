// Explore: what drove here once. Dead cars, lorry boxes on their trailers, a lorry
// with its cab, and old buses, all rusty and sunk on their wheels.
//
// Every one stands in a frame of its own: x along it, its nose to the right, and
// z toward whoever looks at its side.

import { LOOK, SURFACE } from "./edz-around-look.js";

// Moss on a roof or a bonnet.
const MOSS = { surface: SURFACE.roofing, tile: 3, colour: [0.86, 0.84, 0.5] };

// The outline of a car or van from the side, nose to the right: [along, up].
function carOutline(isVan) {
  if (isVan) {
    return [[-2.1, 0.34], [2.02, 0.34], [2.16, 0.62], [2.1, 1.02], [1.86, 1.2], [1.36, 2.02], [1.16, 2.12], [-1.96, 2.14], [-2.12, 1.98], [-2.16, 1.1]];
  }
  return [[-2.02, 0.32], [1.96, 0.3], [2.1, 0.5], [2.02, 0.74], [1.2, 0.9], [0.98, 0.95], [0.36, 1.38], [0.12, 1.44], [-1.02, 1.42], [-1.3, 1.32], [-1.82, 0.94], [-2.08, 0.84], [-2.12, 0.55]];
}

// A dead car, sunk on its wheels: a rounded body with dark windows, moss on its
// roof and bonnet and nothing left of its lamps.
export function addCar(builder, pointX, pointY, pointZ, turn, isVan) {
  builder.moveTo(pointX, pointY - 0.12, pointZ, turn);
  const outline = carOutline(isVan);
  let waist = 0.96;
  let slope = 0.42;
  let widest = 0.79;
  let windows = [[[-1.24, 0.96], [-0.5, 0.96], [-0.5, 1.34], [-1.02, 1.32]], [[-0.4, 0.96], [0.78, 0.96], [0.28, 1.32], [-0.4, 1.34]]];
  if (isVan) {
    waist = 1.2;
    slope = 0.13;
    widest = 0.84;
    windows = [[[0.42, 1.2], [1.58, 1.2], [1.2, 1.92], [0.42, 1.94]], [[-1.7, 1.3], [-0.2, 1.3], [-0.2, 1.88], [-1.7, 1.88]]];
  }
  // How far out the side is at a height.
  function halfWidth(up) {
    return widest - Math.max(0, up - waist) * slope;
  }
  for (const side of [-1, 1]) {
    // The side in two parts, below and above the waist, so that it bends in.
    function lay(places, out) {
      const corners = places.map(function lift(place) {
        return [place[0], place[1], (halfWidth(place[1]) + out) * side];
      });
      if (side < 0) {
        corners.reverse();
      }
      return corners;
    }
    const below = outline.filter(function isLow(place) { return place[1] <= waist; });
    const above = outline.filter(function isHigh(place) { return place[1] >= waist - 0.08; });
    builder.panel(lay(below, 0), LOOK.car, null, 0.3);
    builder.panel(lay(above, 0), LOOK.car, null, 0.3);
    for (const glass of windows) {
      builder.panel(lay(glass, 0.012), LOOK.dark);
    }
    // The sill under the doors, and the wheels in their dark arches.
    builder.panel(lay([[-0.9, 0.3], [0.86, 0.3], [0.86, 0.4], [-0.9, 0.4]], 0.03), LOOK.gloom);
    for (const wheel of [-1.3, 1.24]) {
      const arch = [];
      const rim = [];
      const hub = [];
      for (let step = 0; step < 8; step += 1) {
        const angle = (step / 8) * Math.PI * 2;
        const across = Math.cos(angle);
        const up = Math.sin(angle);
        arch.push([wheel + across * 0.42, Math.max(0.3, 0.38 + up * 0.4)]);
        rim.push([wheel + across * 0.32, 0.31 + up * 0.32]);
        hub.push([wheel + across * 0.17, 0.31 + up * 0.17]);
      }
      builder.panel(lay(arch, 0.008), LOOK.dark);
      builder.panel(lay(rim, 0.024), LOOK.gloom);
      builder.panel(lay(hub, 0.032), LOOK.redIron);
    }
  }
  for (let index = 0; index < outline.length; index += 1) {
    const here = outline[index];
    const next = outline[(index + 1) % outline.length];
    const steep = Math.abs(next[1] - here[1]) / Math.hypot(next[0] - here[0], next[1] - here[1]);
    let look = LOOK.car;
    // The windscreen and the rear window slope, roof and bonnet lie flat.
    if (index > 0 && here[1] > 0.9 && next[1] > 0.9 && steep > 0.4 && Math.abs(next[1] - here[1]) > 0.3) {
      look = LOOK.dark;
    } else if (index > 0 && steep < 0.3 && here[1] > 0.7) {
      look = MOSS;
    }
    builder.panel([[here[0], here[1], halfWidth(here[1])], [here[0], here[1], -halfWidth(here[1])], [next[0], next[1], -halfWidth(next[1])], [next[0], next[1], halfWidth(next[1])]], look);
  }
}

// A flat tyre with its rim, at `along`, on the side `side` (1 or -1) of something
// that is `half` wide to each side.
function addWheel(builder, along, half, side, radius) {
  const steps = 10;
  for (const ring of [{ share: 1, out: 0, look: LOOK.gloom }, { share: 0.58, out: 0.02, look: LOOK.redIron }, { share: 0.2, out: 0.05, look: LOOK.gloom }]) {
    const corners = [];
    for (let step = 0; step < steps; step += 1) {
      const angle = (step / steps) * Math.PI * 2;
      corners.push([along + Math.cos(angle) * radius * ring.share, Math.max(0.02, radius * 0.92 + Math.sin(angle) * radius * ring.share), side * (half + ring.out)]);
    }
    if (side < 0) {
      corners.reverse();
    }
    builder.panel(corners, ring.look);
  }
  for (let step = 0; step < steps; step += 1) {
    const angle = (step / steps) * Math.PI * 2;
    const next = ((step + 1) / steps) * Math.PI * 2;
    const outer = side * half;
    const inner = side * (half - 0.32);
    const from = [along + Math.cos(angle) * radius, Math.max(0.02, radius * 0.92 + Math.sin(angle) * radius)];
    const to = [along + Math.cos(next) * radius, Math.max(0.02, radius * 0.92 + Math.sin(next) * radius)];
    builder.panel([[from[0], from[1], outer], [from[0], from[1], inner], [to[0], to[1], inner], [to[0], to[1], outer]], LOOK.gloom);
  }
}

// The box itself: corrugated sheets, red above and dark green below, with ribs,
// corner posts, a rolled rim and grass on its lid. Its floor is at `floor`.
function addSteelBox(builder, from, to, floor, height, isPlain) {
  const length = to - from;
  const middle = (from + to) / 2;
  const half = 1.24;
  const band = floor + height * 0.36;
  const top = floor + height;
  for (const side of [1, -1]) {
    // One stretch of a long side at a depth, red above and green below.
    function lay(left, right, out, shade) {
      for (const part of [[floor, band, LOOK.rustGreen], [band, top, LOOK.rustRed]]) {
        let corners = [[left, part[0], side * out], [right, part[0], side * out], [right, part[1], side * out], [left, part[1], side * out]];
        if (side < 0) {
          corners = [corners[1], corners[0], corners[3], corners[2]];
        }
        builder.panel(corners, part[2], [shade * 0.8, shade * 0.8, shade, shade], left * 0.41);
      }
    }
    if (isPlain) {
      lay(from, to, half, 1);
    } else {
      const ribs = Math.round(length / 0.42);
      for (let rib = 0; rib < ribs; rib += 1) {
        const left = from + (rib / ribs) * length;
        const wide = length / ribs;
        lay(left, left + wide * 0.62, half, 1.05);
        lay(left + wide * 0.62, left + wide, half - 0.045, 0.8);
      }
    }
  }
  for (const end of [from, to]) {
    let look = LOOK.rustRed;
    if (end === from) {
      look = LOOK.rustGreen;
    }
    let corners = [[end, floor, half - 0.02], [end, floor, 0.02 - half], [end, top, 0.02 - half], [end, top, half - 0.02]];
    if (end === from) {
      corners = corners.reverse();
    }
    builder.panel(corners, look, null, 0.2);
    if (!isPlain) {
      // The doors' bars.
      for (const across of [-0.7, -0.24, 0.24, 0.7]) {
        builder.beam([end + Math.sign(end - middle) * 0.05, floor + 0.1, across], [end + Math.sign(end - middle) * 0.05, top - 0.1, across], 0.05, LOOK.redIron);
      }
      for (const side of [1, -1]) {
        builder.beam([end, floor - 0.06, side * half], [end, top + 0.04, side * half], 0.17, LOOK.redIron);
      }
    }
  }
  if (!isPlain) {
    for (const side of [1, -1]) {
      builder.beam([from, top, side * half], [to, top, side * half], 0.14, LOOK.redIron);
      builder.beam([from, floor, side * half], [to, floor, side * half], 0.2, LOOK.redIron);
    }
  }
  builder.panel([[from, top + 0.02, half], [to, top + 0.02, half], [to, top + 0.02, -half], [from, top + 0.02, -half]], MOSS);
  builder.panel([[to, floor, half], [from, floor, half], [from, floor, -half], [to, floor, -half]], LOOK.gloom);
}

// A lorry's box on its trailer, the floor a metre up.
export function addContainer(builder, pointX, pointY, pointZ, turn, length, isPlain) {
  builder.moveTo(pointX, pointY - 0.05, pointZ, turn);
  const half = length / 2;
  addSteelBox(builder, -half, half, 1.05, 2.75, isPlain);
  for (const side of [1, -1]) {
    builder.beam([-half + 0.1, 0.9, side * 0.5], [half - 0.1, 0.9, side * 0.5], 0.22, LOOK.gloom);
    addWheel(builder, -half + 1, 1.12, side, 0.5);
    addWheel(builder, -half + 2.15, 1.12, side, 0.5);
    if (!isPlain) {
      builder.beam([half - 1.3, 0.02, side * 0.7], [half - 1.3, 0.95, side * 0.7], 0.14, LOOK.redIron);
    }
  }
}

// A whole lorry, about nine metres long: a square cab and a ribbed box.
export function addLorry(builder, pointX, pointY, pointZ, turn, isPlain) {
  builder.moveTo(pointX, pointY - 0.05, pointZ, turn);
  addSteelBox(builder, -4.4, 2, 1.2, 2.5, isPlain);
  const cab = { surface: SURFACE.metal, tile: 2.6, colour: [0.92, 0.5, 0.42] };
  // The cab from the side: a flat nose with a raked screen.
  const outline = [[2.35, 0.7], [4.4, 0.62], [4.5, 1.7], [4.3, 2.95], [4.1, 3.12], [2.35, 3.16]];
  for (const side of [1, -1]) {
    const corners = outline.map(function lay(place) { return [place[0], place[1], side * 1.18]; });
    const glass = [[2.95, 1.85], [4.24, 1.85], [4.08, 2.82], [2.95, 2.82]].map(function lay(place) { return [place[0], place[1], side * 1.195]; });
    const door = [[2.88, 0.8], [2.93, 0.8], [2.93, 2.9], [2.88, 2.9]].map(function lay(place) { return [place[0], place[1], side * 1.2]; });
    if (side < 0) {
      corners.reverse();
      glass.reverse();
      door.reverse();
    }
    builder.panel(corners, cab);
    builder.panel(glass, LOOK.dark);
    builder.panel(door, LOOK.gloom);
    for (const wheel of [-3.4, -2.3, 3.55]) {
      addWheel(builder, wheel, 1.16, side, 0.52);
    }
    builder.beam([-4.3, 1.02, side * 0.5], [4.2, 0.9, side * 0.5], 0.24, LOOK.gloom);
  }
  for (let index = 0; index < outline.length; index += 1) {
    const here = outline[index];
    const next = outline[(index + 1) % outline.length];
    let look = cab;
    if (index === 4) {
      look = MOSS;
    }
    builder.panel([[here[0], here[1], 1.18], [here[0], here[1], -1.18], [next[0], next[1], -1.18], [next[0], next[1], 1.18]], look);
  }
  builder.panel([[4.49, 1.86, 1.02], [4.49, 1.86, -1.02], [4.33, 2.84, -1.02], [4.33, 2.84, 1.02]], LOOK.dark);
  builder.box(0.16, 0.3, 2.3, 4.5, 0.62, 0, LOOK.gloom);
}

// An old bus, eleven metres long, with a row of broken windows down each side.
// `look` is its paint.
export function addBus(builder, pointX, pointY, pointZ, turn, isPlain, look) {
  builder.moveTo(pointX, pointY - 0.1, pointZ, turn);
  const half = 5.5;
  const side = 1.22;
  const roof = [[side, 2.5], [1.12, 2.8], [0.7, 2.96], [-0.7, 2.96], [-1.12, 2.8], [-side, 2.5]];
  const paint = { surface: SURFACE.metal, tile: 2.6, colour: [look.colour[0] * 1.35, look.colour[1] * 2.3, look.colour[2] * 2.2] };
  for (const face of [1, -1]) {
    // A stretch of the side from the sheet of its measures.
    function lay(left, right, bottom, top, out, piece) {
      const corners = [[left, bottom, face * (side + out)], [right, bottom, face * (side + out)], [right, top, face * (side + out)], [left, top, face * (side + out)]];
      if (face < 0) {
        corners.reverse();
      }
      builder.panel(corners, piece, null, left * 0.3);
    }
    lay(-half, half, 0.42, 1.45, 0, paint);
    lay(-half, half, 0.66, 0.8, 0.015, LOOK.signWhite);
    lay(-half, half, 2.3, 2.5, 0, paint);
    lay(-half, half, 1.45, 2.3, -0.12, LOOK.dark);
    const posts = 8;
    for (let post = 0; post <= posts; post += 1) {
      const left = Math.min(half - 0.16, -half + (post / posts) * half * 2);
      lay(left, left + 0.16, 1.45, 2.3, 0, paint);
    }
    for (const wheel of [-3.5, 3.3]) {
      addWheel(builder, wheel, side + 0.02, face, 0.48);
    }
  }
  for (const end of [half, -half]) {
    let corners = [[end, 0.42, side], [end, 0.42, -side]].concat(roof.slice().reverse().map(function lay(place) { return [end, place[1], place[0]]; }));
    let glass = [[end * 1.003, 1.4, 1], [end * 1.003, 1.4, -1], [end * 1.003, 2.4, -1], [end * 1.003, 2.4, 1]];
    if (end < 0) {
      corners = corners.reverse();
      glass = glass.reverse();
    }
    builder.panel(corners, paint);
    builder.panel(glass, LOOK.dark);
  }
  for (let index = 0; index < roof.length - 1; index += 1) {
    const here = roof[index];
    const next = roof[index + 1];
    let cover = paint;
    if (index === 2) {
      cover = MOSS;
    }
    builder.panel([[-half, here[1], here[0]], [half, here[1], here[0]], [half, next[1], next[0]], [-half, next[1], next[0]]], cover);
  }
}
