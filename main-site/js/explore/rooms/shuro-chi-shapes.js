// Explore: how the shapes of the First Spire are made (see shuro-chi.js). All
// solid things go into heaps, and a heap ends as one mesh. What is turned, drawn
// along a line or a tube comes from the Gardens of Esila, which stand in the
// same city.
//
// Every corner has a mark: what it is made of (KIND), how light it is (1 is
// plain), how mossy, and how open to the sky; and two numbers of its own.

export { addCrag, addDrawn, addSlab, addTube, addTurned } from "../ponds/gardens-of-esila-around-shapes.js";

export const KIND = { rock: 0, night: 1, teal: 2, cream: 3, floor: 4, picture: 5, dark: 11, warm: 7, green: 8, violet: 9, red: 10, bark: 6, plaster: 12, pillar: 13, ceiling: 14, gold: 15, ball: 16, pool: 17 };

// Makes a heap. `skyShareAt(x, y, z)` darkens what stands under a floor.
export function makeHeap(skyShareAt) {
  const positions = [];
  const indices = [];
  const marks = [];
  const places = [];
  return {
    positions,
    indices,
    // Adds a corner, and returns its number.
    corner(pointX, pointY, pointZ, mark, along = 0, across = 0) {
      let open = mark[3];
      if (skyShareAt !== undefined) {
        open *= skyShareAt(pointX, pointY, pointZ);
      }
      positions.push(pointX, pointY, pointZ);
      marks.push(mark[0], Math.max(0, Math.min(255, mark[1] * 128)), Math.max(0, Math.min(255, mark[2] * 255)), Math.max(0, Math.min(255, open * 255)));
      places.push(along, across);
      return positions.length / 3 - 1;
    },
    face(first, second, third) {
      indices.push(first, second, third);
    },
    triangles() {
      return indices.length / 3;
    },
    // Ends the heap: a geometry with smooth normals.
    finish(THREE) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute("mark", new THREE.BufferAttribute(new Uint8Array(marks), 4));
      geometry.setAttribute("place", new THREE.BufferAttribute(new Float32Array(places), 2));
      geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1));
      geometry.computeVertexNormals();
      return geometry;
    },
  };
}

// Joins two rows of corners with faces.
export function joinRows(heap, low, high) {
  for (let index = 1; index < low.length; index += 1) {
    heap.face(low[index - 1], low[index], high[index - 1]);
    heap.face(low[index], high[index], high[index - 1]);
  }
}

// The edge of an arch at a share of its width, from 0 to 1 of its rise: it opens
// slowly out of the pillar like a petal, and has small waves at the top.
export function archShare(share) {
  const side = Math.min(share, 1 - share) * 2;
  const round = Math.pow(1 - Math.pow(1 - side, 2.3), 0.62);
  if (side < 0.42) {
    return round;
  }
  return round - 0.045 * Math.abs(Math.sin(((side - 0.42) / 0.58) * Math.PI * 1.5));
}

// The wall over the arch between two pillars. `pointAt(share)` gives [x, z,
// outX, outZ] along the wall. `look`: { spring, rise, top (heights), thick,
// steps, tone, open }.
export function addArch(heap, pointAt, look) {
  const outer = [[], []];
  const inner = [[], []];
  const under = [[], []];
  const mark = [KIND.teal, look.tone, 0, look.open];
  const sill = [KIND.pillar, look.tone, 0, look.open * 0.7];
  for (let step = 0; step <= look.steps; step += 1) {
    // Closer together at the pillars, where the edge is steep.
    const even = step / look.steps;
    const share = even - Math.sin(even * Math.PI * 2) * 0.11;
    const [x, z, outX, outZ] = pointAt(share);
    const low = look.spring + look.rise * archShare(share);
    const half = look.thick / 2;
    const tall = look.top - low;
    outer[0].push(heap.corner(x + outX * half, low, z + outZ * half, mark, share, 0.001));
    outer[1].push(heap.corner(x + outX * half, look.top, z + outZ * half, mark, share, tall));
    inner[0].push(heap.corner(x - outX * half, low, z - outZ * half, mark, share, 0.001));
    inner[1].push(heap.corner(x - outX * half, look.top, z - outZ * half, mark, share, tall));
    under[0].push(heap.corner(x + outX * half, low, z + outZ * half, sill, -1, 3));
    under[1].push(heap.corner(x - outX * half, low, z - outZ * half, sill, 1, 3));
  }
  joinRows(heap, outer[0], outer[1]);
  joinRows(heap, inner[1], inner[0]);
  joinRows(heap, under[0], under[1]);
}

// A square pillar with sharp edges: it stands on a flared foot, is slim to its
// shoulder and a little wider over it. `post`: { x, y, z, turn, tall, half (half
// its width), kind, tone, open, top (how wide it opens, 1 is plain), rows }.
export function addPost(heap, post) {
  const low = Math.min(1.5, post.tall * 0.2);
  let outline = [[1.75, 0], [1.75, 0.18], [1.32, low * 0.36], [1.04, low], [0.94, post.tall * 0.76], [1.14, post.tall * 0.8], [post.top || 1.14, post.tall]];
  if (post.isPlain === true) {
    outline = [[1.6, 0], [1.05, low * 0.8], [0.96, post.tall * 0.78], [post.top || 1.12, post.tall]];
  }
  const mark = [post.kind || KIND.pillar, post.tone, 0, post.open];
  for (let side = 0; side < 4; side += 1) {
    const angle = post.turn + (side * Math.PI) / 2;
    const wayX = Math.cos(angle);
    const wayZ = -Math.sin(angle);
    let former = null;
    for (const [wide, height] of outline) {
      const half = post.half * wide;
      const row = [-1, 1].map((aside) => {
        return heap.corner(post.x + wayX * half - wayZ * half * aside, post.y + height, post.z + wayZ * half + wayX * half * aside, mark, aside, height);
      });
      if (former !== null) {
        joinRows(heap, row, former);
      }
      former = row;
    }
  }
}

// The curved blade that runs out from the foot of a pillar. `way` is its angle.
export function addFootBlade(heap, x, y, z, way, tone) {
  const wayX = Math.cos(way);
  const wayZ = -Math.sin(way);
  const outline = [[0.2, 1.9], [0.3, 1.1], [0.55, 0.62], [1.05, 0.34], [1.75, 0.2]];
  const rows = [-1, 1].map((aside) => {
    return [0, 1].map((level) => {
      return outline.map(([out, up]) => {
        return heap.corner(x + wayX * out - wayZ * aside * 0.13, y + up * level, z + wayZ * out + wayX * aside * 0.13, [KIND.pillar, tone, 0, 0.9], 0.95 * level, up * level);
      });
    });
  });
  joinRows(heap, rows[0][0], rows[0][1]);
  joinRows(heap, rows[1][1], rows[1][0]);
  joinRows(heap, rows[0][1], rows[1][1]);
}

// A round wall with doors. `wall`: { x, z, radius, low, high, around, kind, tone,
// open, doors: [angle], doorHalf, doorHeight }.
export function addRoundWall(heap, wall) {
  const low = [];
  const middle = [];
  const high = [];
  const mark = [wall.kind, wall.tone, 0, wall.open];
  const dimmer = [wall.kind, wall.tone, 0, wall.open * 0.72];
  for (let side = 0; side <= wall.around; side += 1) {
    const angle = (side / wall.around) * Math.PI * 2;
    let foot = wall.low;
    for (const door of wall.doors) {
      foot = Math.max(foot, wall.low + doorEdge(angle, door, wall));
    }
    const x = wall.x + Math.cos(angle) * wall.radius;
    const z = wall.z - Math.sin(angle) * wall.radius;
    const along = angle * wall.radius;
    low.push(heap.corner(x, foot, z, dimmer, along, foot - wall.low));
    const waist = Math.max(foot, wall.low + 3);
    middle.push(heap.corner(x, waist, z, mark, along, waist - wall.low));
    high.push(heap.corner(x, wall.high, z, mark, along, wall.high - wall.low));
  }
  joinRows(heap, low, middle);
  joinRows(heap, middle, high);
}

// How high a door is open at an angle, 0 beside it.
function doorEdge(angle, door, wall) {
  let away = Math.abs(angle - door) % (Math.PI * 2);
  if (away > Math.PI) {
    away = Math.PI * 2 - away;
  }
  if (away >= wall.doorHalf) {
    return 0;
  }
  const side = away / wall.doorHalf;
  return wall.doorHeight - 2.6 + 2.6 * Math.sqrt(1 - side * side);
}

// The frame round a door: from the outer wall through to the inner one.
export function addDoorFrame(heap, frame) {
  const steps = 22;
  const rows = [[], [], [], [], [], []];
  const mark = [KIND.cream, 1, 0, frame.open];
  for (let step = 0; step <= steps; step += 1) {
    const turn = (step / steps) * Math.PI;
    let aside = -Math.cos(turn);
    let height = frame.doorHeight - 2.6 + 2.6 * Math.sin(turn);
    if (step === 0 || step === steps) {
      aside = Math.sign(aside);
      height = 0;
    }
    [[0, 0.0, frame.outer], [0, 0.0, frame.outer + 0.35], [0.075, 0.55, frame.outer + 0.35], [0.075, 0.55, frame.outer - 0.05], [0, 0, frame.outer + 0.35], [0, 0, frame.inner - 0.1]].forEach(([wide, tall, radius], index) => {
      const angle = frame.angle + aside * (frame.doorHalf + wide);
      let lift = height + tall;
      if (height === 0) {
        lift = 0;
      }
      rows[index].push(heap.corner(frame.x + Math.cos(angle) * radius, frame.low + lift, frame.z - Math.sin(angle) * radius, mark, step, index));
    });
  }
  joinRows(heap, rows[1], rows[2]);
  joinRows(heap, rows[2], rows[3]);
  joinRows(heap, rows[4], rows[5]);
}

// A tall panel with a round top that stands out of a round wall. `panel`: { x, z,
// radius, angle, half (radians), low, height, stand, rect (its part of the
// pictures), open, kind }.
export function addPanel(heap, panel) {
  const steps = panel.steps || 12;
  const rows = [[], [], [], []];
  const wide = panel.half * panel.radius;
  const mark = [KIND.picture, 1, 0, panel.open];
  const edge = [KIND.cream, 0.9, 0, panel.open * 0.8];
  const rim = [[], []];
  for (let step = 0; step <= steps; step += 1) {
    const across = (step / steps) * 2 - 1;
    const bend = -Math.cos((step / steps) * Math.PI);
    const angle = panel.angle - bend * panel.half;
    const top = panel.height - wide + wide * Math.sqrt(Math.max(0, 1 - bend * bend));
    [0, (panel.height - wide) * 0.5, panel.height - wide, top].forEach((height, index) => {
      const radius = panel.radius + panel.stand;
      const share = Math.min(1, height / panel.height);
      const picture = [panel.rect[0] + ((bend + 1) / 2) * panel.rect[2], panel.rect[1] + share * panel.rect[3]];
      rows[index].push(heap.corner(panel.x + Math.cos(angle) * radius, panel.low + height, panel.z - Math.sin(angle) * radius, mark, picture[0], picture[1]));
    });
    let foot = top;
    if (Math.abs(across) === 1) {
      foot = 0;
    }
    [panel.radius + panel.stand, panel.radius - 0.05].forEach((radius, index) => {
      rim[index].push(heap.corner(panel.x + Math.cos(angle) * radius, panel.low + foot, panel.z - Math.sin(angle) * radius, edge, step, index));
    });
  }
  joinRows(heap, rows[0], rows[1]);
  joinRows(heap, rows[1], rows[2]);
  joinRows(heap, rows[2], rows[3]);
  joinRows(heap, rim[0], rim[1]);
}

// A flat round picture. `disc`: { x, y, z, radius, around, rect, open, kind, up
// (1 or -1), wall (the angle it faces, when it hangs on a wall) }.
export function addDisc(heap, disc) {
  const mark = [disc.kind, disc.tone || 1, 0, disc.open];
  const [left, low, wide, tall] = disc.rect;
  const middle = heap.corner(disc.x, disc.y, disc.z, mark, left + wide / 2, low + tall / 2);
  const row = [];
  for (let side = 0; side <= disc.around; side += 1) {
    const angle = (side / disc.around) * Math.PI * 2;
    const across = Math.cos(angle);
    const up = Math.sin(angle);
    let x = disc.x + across * disc.radius;
    let y = disc.y;
    let z = disc.z - up * disc.radius;
    if (disc.wall !== undefined) {
      x = disc.x + Math.sin(disc.wall) * across * disc.radius;
      y = disc.y + up * disc.radius;
      z = disc.z + Math.cos(disc.wall) * across * disc.radius;
    }
    row.push(heap.corner(x, y, z, mark, left + wide * (0.5 + 0.5 * across), low + tall * (0.5 + 0.5 * up)));
  }
  for (let side = 0; side < disc.around; side += 1) {
    heap.face(middle, row[side], row[side + 1]);
  }
}

// A box that stands on the floor, turned about its middle. `box`: { x, y, z,
// wide, tall, deep, turn, kind, tone, open, taper }.
export function addBox(heap, box) {
  const cosine = Math.cos(box.turn || 0);
  const sine = Math.sin(box.turn || 0);
  const mark = [box.kind, box.tone, box.moss || 0, box.open];
  // One corner of the box.
  function corner(side, up, front, along, across) {
    let size = 1;
    if (up === 1 && box.taper !== undefined) {
      size = box.taper;
    }
    const localX = (side * box.wide * size) / 2;
    const localZ = (front * box.deep * size) / 2;
    return heap.corner(box.x + localX * cosine + localZ * sine, box.y + up * box.tall, box.z - localX * sine + localZ * cosine, mark, along, across);
  }
  // One side of the box, from its four corners.
  function side(corners, wide, tall) {
    const numbers = corners.map(([across, up, front], index) => {
      return corner(across, up, front, [0, wide, wide, 0][index], [0, 0, tall, tall][index]);
    });
    heap.face(numbers[0], numbers[1], numbers[2]);
    heap.face(numbers[0], numbers[2], numbers[3]);
  }
  side([[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]], box.wide, box.tall);
  side([[1, 0, -1], [-1, 0, -1], [-1, 1, -1], [1, 1, -1]], box.wide, box.tall);
  side([[1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]], box.deep, box.tall);
  side([[-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]], box.deep, box.tall);
  side([[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], box.wide, box.deep);
  side([[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]], box.wide, box.deep);
}

// A tusk of pale stone: it stands upright, and curves at its foot into a long
// blade that runs out along the ground. Its inner side is dark. `tusk`: { x, y, z,
// way (the angle its blade points to), tall, detail }.
export function addTusk(heap, tusk) {
  const wayX = Math.cos(tusk.way);
  const wayZ = -Math.sin(tusk.way);
  const steps = Math.round(5 + 9 * Math.min(1, tusk.detail));
  const size = tusk.tall / 6;
  const pale = [KIND.cream, 1.12, 0, 1];
  const dark = [KIND.dark, 0.8, 0, 0.9];
  const sides = [[], [], [], [], [], [], [], []];
  for (let step = 0; step <= steps; step += 1) {
    // Closer together at the foot, where it curves.
    const share = Math.pow(step / steps, 1.7);
    const left = 1 - share;
    const shift = 0.45 * share * share * size;
    const outer = shift + (0.07 + 0.5 * left + 3.5 * Math.pow(left, 8)) * size;
    const inner = shift - 0.12 * left * size;
    const thick = (0.09 + 0.42 * left) * size;
    const edge = (0.05 + 0.1 * left) * size;
    // One corner: `along` the blade, `aside` across it.
    const place = function placeCorner(row, along, aside, mark, number) {
      sides[row].push(heap.corner(tusk.x + wayX * along - wayZ * aside, tusk.y + share * tusk.tall, tusk.z + wayZ * along + wayX * aside, mark, number, share * tusk.tall));
    };
    place(0, inner, thick, pale, 0);
    place(1, outer, edge, pale, 1);
    place(2, outer, edge, pale, 0);
    place(3, outer, -edge, pale, 1);
    place(4, outer, -edge, pale, 0);
    place(5, inner, -thick, pale, 1);
    place(6, inner, -thick, dark, -1);
    place(7, inner, thick, dark, 1);
  }
  for (let side = 0; side < 8; side += 2) {
    joinRows(heap, sides[side + 1], sides[side]);
  }
  return [tusk.x + wayX * 0.48 * size, tusk.y + tusk.tall, tusk.z + wayZ * 0.48 * size];
}

// Numbers that look random but are the same every time.
export function createRandom(seed) {
  let state = seed;
  return function next() {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    return ((state >>> 8) % 65536) / 65536;
  };
}
