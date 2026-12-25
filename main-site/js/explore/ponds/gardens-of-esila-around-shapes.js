// Explore: the shapes the Gardens of Esila are made of (see
// gardens-of-esila-around.js): things turned on a wheel, things drawn along a
// line, tubes, and rock. All of them go into heaps, and a heap ends as one mesh.
//
// Every corner has a mark: what it is made of (KIND), how light it is (1 is
// plain), how mossy, and how open to the sky; and two numbers of its own
// (`place`), mostly metres along it and across it.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { blocksAt } from "./drowned-wishes-around-stone.js";

export const KIND = { rock: 0, marble: 1, dark: 2, onyx: 3, glass: 4, glow: 5, bark: 6, leafy: 7, veil: 8, still: 9, scales: 10, pad: 11, far: 12, pebble: 13 };

// Makes a heap. It has the same corner() and face() as the heaps of the Bay of
// Drowned Wishes, so its split stones fit in here too.
export function makeHeap() {
  const positions = [];
  const indices = [];
  const marks = [];
  const places = [];
  return {
    // Adds a corner, and returns its number.
    corner(pointX, pointY, pointZ, mark, along = 0, across = 0) {
      positions.push(pointX, pointY, pointZ);
      marks.push(mark[0], Math.max(0, Math.min(255, mark[1] * 128)), Math.max(0, Math.min(255, mark[2] * 255)), Math.max(0, Math.min(255, mark[3] * 255)));
      places.push(along, across);
      return positions.length / 3 - 1;
    },
    face(first, second, third) {
      indices.push(first, second, third);
    },
    // Where the faces start that are added from now on (see `since`).
    mark() {
      return indices.length;
    },
    // What was added after a mark(), for the map of shade and floors.
    since(start) {
      return [positions, indices.slice(start)];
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
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      geometry.computeBoundingSphere();
      return geometry;
    },
  };
}

// Joins two rows of corners with faces, which look to the right of the way the
// row runs when the second row lies above the first.
export function joinRows(heap, low, high) {
  for (let index = 1; index < low.length; index += 1) {
    heap.face(low[index - 1], low[index], high[index - 1]);
    heap.face(low[index], high[index], high[index - 1]);
  }
}

// Turns an outline round an upright line. `outline`: rows of [radius, height] or
// [radius, height, true] where it has a sharp edge; from the bottom up it shows
// its outside. `look`: { x, y, z, kind, tone, moss, open, around (how many
// sides), waves ([count, share] for folds), from and to (radians, for a part of
// the round), squash (how much narrower along z) }.
export function addTurned(heap, outline, look) {
  const from = look.from || 0;
  const to = look.to || Math.PI * 2;
  let squash = 1;
  if (look.squash !== undefined) {
    squash = look.squash;
  }
  let above = null;
  let along = 0;
  // Adds one ring of corners.
  function addRing(radius, height, up) {
    const row = [];
    for (let side = 0; side <= look.around; side += 1) {
      const angle = from + ((to - from) * side) / look.around;
      let reach = radius;
      if (look.waves !== undefined) {
        reach *= 1 + look.waves[1] * Math.sin(angle * look.waves[0] + height * 0.5) * Math.min(1, radius);
      }
      let open = look.open;
      if (look.footShade !== undefined) {
        open *= 0.5 + 0.5 * smoothStep(0, look.footShade, height);
      }
      // Only what is drawn along a line shows joints between its marble pieces.
      let around = ((to - from) * side * Math.max(0.3, radius)) / look.around;
      if (look.kind === KIND.marble) {
        around = 0;
      }
      row.push(heap.corner(look.x + Math.cos(angle) * reach, look.y + height, look.z - Math.sin(angle) * reach * squash, [look.kind, look.tone, look.moss, open], around, up));
    }
    return row;
  }
  for (let index = 0; index < outline.length; index += 1) {
    const [radius, height, isSharp] = outline[index];
    if (index > 0) {
      along += Math.hypot(radius - outline[index - 1][0], height - outline[index - 1][1]);
    }
    const row = addRing(radius, height, along);
    if (above !== null) {
      joinRows(heap, above, row);
    }
    above = row;
    if (isSharp === true && index < outline.length - 1) {
      above = addRing(radius, height, along);
    }
  }
}

// Draws a profile along a line. `line`: corners [x, y, z]; `profile`: rows of
// [aside, up] or [aside, up, true] for a sharp edge, aside to the right of the
// way the line goes. Seen along the line, a profile that runs clockwise shows
// its outside. `look`: { kind, tone, moss, open, isClosed, sizeAt(share) }.
export function addDrawn(heap, line, profile, look) {
  const count = line.length;
  const strips = [];
  let strip = [];
  let across = 0;
  profile.forEach((corner, index) => {
    if (index > 0) {
      across += Math.hypot(corner[0] - profile[index - 1][0], corner[1] - profile[index - 1][1]);
    }
    strip.push([corner[0], corner[1], across]);
    if (corner[2] === true && index > 0 && index < profile.length - 1) {
      strips.push(strip);
      strip = [[corner[0], corner[1], across]];
    }
  });
  strips.push(strip);
  const ways = [];
  let along = 0;
  for (let index = 0; index < count; index += 1) {
    let before = Math.max(0, index - 1);
    let after = Math.min(count - 1, index + 1);
    if (look.isClosed === true) {
      before = (index - 1 + count) % count;
      after = (index + 1) % count;
    }
    const wayX = line[after][0] - line[before][0];
    const wayZ = line[after][2] - line[before][2];
    const long = Math.hypot(wayX, wayZ) || 1;
    if (index > 0) {
      along += Math.hypot(line[index][0] - line[index - 1][0], line[index][1] - line[index - 1][1], line[index][2] - line[index - 1][2]);
    }
    let size = 1;
    if (look.sizeAt !== undefined) {
      size = look.sizeAt(index / (count - 1));
    }
    ways.push([-wayZ / long, wayX / long, along, size]);
  }
  let total = count;
  if (look.isClosed === true) {
    total = count + 1;
  }
  for (const part of strips) {
    let former = null;
    for (let index = 0; index < total; index += 1) {
      const point = line[index % count];
      const way = ways[index % count];
      let distance = way[2];
      if (index === count) {
        distance = along + 1;
      }
      const row = part.map((corner) => {
        return heap.corner(point[0] + way[0] * corner[0] * way[3], point[1] + corner[1] * way[3], point[2] + way[1] * corner[0] * way[3], [look.kind, look.tone, look.moss, look.open], distance, corner[2]);
      });
      if (former !== null) {
        joinRows(heap, former, row);
      }
      former = row;
    }
  }
}

// A round tube through corners [x, y, z, radius]. `look`: { kind, tone, moss,
// open, around, squash (how flat it is), knots (how uneven, 0 to 1), seed }.
export function addTube(heap, corners, look) {
  const count = corners.length;
  let former = null;
  let sideX = 0;
  let sideY = 0;
  let sideZ = 0;
  let along = 0;
  for (let index = 0; index < count; index += 1) {
    const before = corners[Math.max(0, index - 1)];
    const after = corners[Math.min(count - 1, index + 1)];
    const here = corners[index];
    let wayX = after[0] - before[0];
    let wayY = after[1] - before[1];
    let wayZ = after[2] - before[2];
    const long = Math.hypot(wayX, wayY, wayZ) || 1;
    wayX /= long;
    wayY /= long;
    wayZ /= long;
    if (index === 0) {
      // Any way across will do to begin with.
      if (Math.abs(wayY) < 0.8) {
        sideX = -wayZ;
        sideY = 0;
        sideZ = wayX;
      } else {
        sideX = 1;
        sideY = 0;
        sideZ = 0;
      }
    } else {
      along += Math.hypot(here[0] - corners[index - 1][0], here[1] - corners[index - 1][1], here[2] - corners[index - 1][2]);
    }
    const lean = sideX * wayX + sideY * wayY + sideZ * wayZ;
    sideX -= wayX * lean;
    sideY -= wayY * lean;
    sideZ -= wayZ * lean;
    const wide = Math.hypot(sideX, sideY, sideZ) || 1;
    sideX /= wide;
    sideY /= wide;
    sideZ /= wide;
    const overX = wayY * sideZ - wayZ * sideY;
    const overY = wayZ * sideX - wayX * sideZ;
    const overZ = wayX * sideY - wayY * sideX;
    // Only what is drawn along a line shows joints between its marble pieces.
    let shownAlong = along;
    if (look.kind === KIND.marble) {
      shownAlong = 0;
    }
    const row = [];
    for (let side = 0; side <= look.around; side += 1) {
      const angle = (side / look.around) * Math.PI * 2;
      let reach = here[3];
      if (look.knots !== undefined) {
        reach *= 1 + look.knots * (fractalNoise(along * 1.3 + 20, Math.cos(angle) * 1.4 + 20, look.seed, 2) + fractalNoise(along * 0.9 + 60, Math.sin(angle) * 1.4 + 20, look.seed + 3, 2) - 1);
      }
      const across = Math.cos(angle) * reach;
      let over = Math.sin(angle) * reach;
      if (look.squash !== undefined) {
        over *= look.squash;
      }
      row.push(heap.corner(here[0] + sideX * across + overX * over, here[1] + sideY * across + overY * over, here[2] + sideZ * across + overZ * over, [look.kind, look.tone, look.moss, look.open], shownAlong, (side / look.around) * 6.283 * here[3]));
    }
    if (former !== null) {
      joinRows(heap, former, row);
    }
    former = row;
  }
}

// A column of rock with a flat, mossy top and a broken outline: crags, islands,
// and what carries the dome. `rock`: { x, z, top, foot (heights), rows ([share of
// the way up, radius], from the foot), seed, tone, moss, around, up (how many
// rows), rough (metres), squash, turn, dome (how far the top bulges) }.
export function addCrag(heap, rock) {
  const { around, up, seed } = rock;
  const squash = rock.squash || 1;
  const turn = rock.turn || 0;
  const tall = rock.top - rock.foot;
  let former = null;
  // How wide it is at a share of its height.
  function radiusAt(share) {
    let number = 1;
    while (number < rock.rows.length - 1 && rock.rows[number][0] < share) {
      number += 1;
    }
    const low = rock.rows[number - 1];
    const high = rock.rows[number];
    return low[1] + (high[1] - low[1]) * Math.max(0, Math.min(1, (share - low[0]) / (high[0] - low[0])));
  }
  // Boulders are worn round; the great crags keep their blocks.
  let worn = 1;
  if (tall < 10) {
    worn = 0.4;
  }
  const capRows = Math.max(3, Math.round(up * 0.34));
  for (let row = 0; row <= up + capRows; row += 1) {
    const share = Math.min(1, row / up);
    const inward = Math.max(0, row - up) / capRows;
    const numbers = [];
    for (let side = 0; side <= around; side += 1) {
      const angle = (side / around) * Math.PI * 2;
      const drum = Math.abs(((side / around) * 2) % 2 - 1);
      const wide = radiusAt(share);
      const outline = 1 + 0.42 * (fractalNoise(Math.cos(angle) * 1.4 + 20, Math.sin(angle) * 1.4 + 20, seed, 2) - 0.5);
      const height = rock.foot + tall * share;
      const about = drum * wide * 3.1;
      // Upright blocks, a few metres wide at most.
      const broad = Math.min(4.6, 1.1 + wide * 0.32);
      const stands = (blocksAt(about + 60, height + 90, broad, Math.max(2 + tall * 0.19, broad * 1.9), seed + 1) - 0.5) * 2 + (blocksAt(about + 20, height + 90, 0.6 + broad * 0.36, 1 + broad * 0.8, seed + 3) - 0.5) * 0.9;
      const push = stands * rock.rough * (1 - inward) * worn;
      const reach = Math.max(0.02, (wide * outline + push) * (1 - inward * inward * (3 - 2 * inward)));
      const cosine = Math.cos(angle) * reach;
      const sine = Math.sin(angle) * reach * squash;
      const pointX = rock.x + cosine * Math.cos(turn) - sine * Math.sin(turn);
      const pointZ = rock.z - cosine * Math.sin(turn) - sine * Math.cos(turn);
      const lumps = (fractalNoise(pointX * 0.3 + 80, pointZ * 0.3 + 80, seed + 5, 3) - 0.5) * rock.rough * 0.9;
      let pointY = height + stands * worn * rock.rough * 0.35 * share * (1 - inward) + (rock.dome || 0) * inward + lumps * smoothStep(0.6, 1, share);
      if (row === 0) {
        pointY = rock.foot;
      }
      numbers.push(heap.corner(pointX, pointY, pointZ, [KIND.rock, rock.tone * (0.94 + 0.1 * stands), rock.moss, 0.55 + 0.45 * smoothStep(-1.1, 0.7, stands)], about, height));
    }
    if (former !== null) {
      joinRows(heap, former, numbers);
    }
    former = numbers;
  }
}

// A flat slab with a rough outline lying on the ground or in water: [x, z] is
// its middle, `radius` its size.
export function addSlab(heap, random, place, radius, thick, mark) {
  const around = 9;
  const turn = random() * 6.3;
  const reaches = [];
  for (let side = 0; side < around; side += 1) {
    reaches.push(radius * (0.72 + 0.5 * random()));
  }
  const rows = [[1, -thick], [1.04, -0.2 * thick], [0.93, 0], [0, 0.02]].map((level) => {
    const row = [];
    for (let side = 0; side <= around; side += 1) {
      const angle = turn + (side / around) * Math.PI * 2;
      const reach = reaches[side % around] * level[0];
      row.push(heap.corner(place[0] + Math.cos(angle) * reach, place[1] + level[1], place[2] - Math.sin(angle) * reach * 0.8, mark, reach, angle));
    }
    return row;
  });
  for (let index = 1; index < rows.length; index += 1) {
    joinRows(heap, rows[index - 1], rows[index]);
  }
}
