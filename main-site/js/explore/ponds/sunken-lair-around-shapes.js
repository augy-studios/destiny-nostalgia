// Explore: the builder behind the Sunken Lair (see sunken-lair-around.js). Every
// solid thing is put down through "works": lathed drums and domes, pipes, blocks,
// sheets of cloth, broken stones. Pieces are gathered in bins, one for each corner
// of the cave, and each bin becomes one mesh of the one material.
//
// A `look` says what a piece is made of: { kind (KIND in sunken-lair-around-look.js),
// a, b, c (0 to 1, their meaning depends on the kind), tint ([red, green, blue],
// up to 1.5), ao (how open to the light it is, 0 to 1) }.

import { creased, noise } from "./sunken-lair-around-plan.js";

const FULL_TURN = Math.PI * 2;
// Colours are kept as bytes, so a tint of this much is the brightest there is.
export const TINT_MOST = 1.5;
// Two bands of a drum that meet at less than this angle look like one round one.
const SOFT_EDGE = Math.cos(0.75);

// A copy of a look with some of it changed.
export function like(look, changes) {
  return Object.assign({}, look, changes);
}

// A share from 0 to 1 as a byte; nothing counts as 0.
function byteOf(share) {
  if (share === undefined) {
    return 0;
  }
  return Math.round(Math.min(1, Math.max(0, share)) * 255);
}

// Places on a smooth line through `points`, `count` steps from end to end.
export function curve(points, count) {
  const places = [];
  for (let step = 0; step <= count; step += 1) {
    const along = (step / count) * (points.length - 1);
    const index = Math.min(points.length - 2, Math.floor(along));
    const share = along - index;
    const rows = [index - 1, index, index + 1, index + 2].map((row) => {
      return points[Math.min(points.length - 1, Math.max(0, row))];
    });
    places.push([0, 1, 2].map((axis) => {
      const [before, from, to, after] = rows.map((row) => {
        return row[axis];
      });
      return 0.5 * (2 * from + (to - before) * share + (2 * before - 5 * from + 4 * to - after) * share * share + (3 * from - before - 3 * to + after) * share * share * share);
    }));
  }
  return places;
}

// A line that hangs between two places, `sag` metres deep in its middle.
export function hanging(from, to, sag, count) {
  const places = [];
  for (let step = 0; step <= count; step += 1) {
    const share = step / count;
    places.push([from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share - sag * 4 * share * (1 - share), from[2] + (to[2] - from[2]) * share]);
  }
  return places;
}

// From how far off (metres) the bins of a tier are drawn: near ones hold what is no
// larger than a hand or a head, middle ones what is as large as a person.
export const TIERS = { near: 26, middle: 56, wide: 100 };
// How much of that a level of detail (0, 1, 2) can afford.
export const TIER_SHARE = [0.55, 0.7, 0.72];

// Makes the works. `detail` is 0, 1 or 2; the drums' `sides` follow it.
export function makeWorks(THREE, detail) {
  const bins = new Map();
  let bin = null;
  let binName = "";
  let plainness = 1;
  let frame = new THREE.Matrix4();
  const point = new THREE.Vector3();
  const facing = new THREE.Vector3();
  const balls = new Map();

  // How many sides something round gets.
  function sidesFor(sides) {
    return Math.max(3, Math.round(sides * plainness * [0.5, 0.74, 1.25][detail]));
  }

  // Puts down one corner, in the frame's own metres. Returns its number.
  function corner(place, normal, across, along, look) {
    point.set(place[0], place[1], place[2]).applyMatrix4(frame);
    facing.set(normal[0], normal[1], normal[2]).transformDirection(frame);
    const index = bin.positions.length / 3;
    bin.positions.push(point.x, point.y, point.z);
    bin.normals.push(Math.round(facing.x * 127), Math.round(facing.y * 127), Math.round(facing.z * 127), 0);
    let tint = look.tint;
    if (tint === undefined) {
      tint = [1, 1, 1];
    }
    let open = look.ao;
    if (open === undefined) {
      open = 1;
    }
    bin.colours.push(byteOf(tint[0] / TINT_MOST), byteOf(tint[1] / TINT_MOST), byteOf(tint[2] / TINT_MOST), byteOf(open));
    bin.places.push(across, along);
    bin.marks.push(look.kind, byteOf(look.a), byteOf(look.b), byteOf(look.c));
    return index;
  }

  // The way three corners face.
  function normalOf(one, two, three) {
    const ax = two[0] - one[0];
    const ay = two[1] - one[1];
    const az = two[2] - one[2];
    const bx = three[0] - one[0];
    const by = three[1] - one[1];
    const bz = three[2] - one[2];
    const normal = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
    const long = Math.hypot(normal[0], normal[1], normal[2]);
    if (long < 1e-9) {
      return [0, 1, 0];
    }
    return [normal[0] / long, normal[1] / long, normal[2] / long];
  }

  const works = {
    detail,
    sidesFor,
    corner,
    // Everything after this goes into the bin with this name. `share` is how many of
    // their sides round things keep there; what is far from the bank needs fewer.
    into(name, share = 1) {
      plainness = share;
      binName = name;
      if (!bins.has(name)) {
        bins.set(name, { positions: [], normals: [], colours: [], places: [], marks: [], indices: [] });
      }
      bin = bins.get(name);
    },
    // Runs `draw` with everything it makes in the bin of the same place that is only
    // drawn for someone within the reach of `tier` (see TIERS), so that small things
    // cost nothing from far away.
    within(tier, draw) {
      const kept = binName;
      const share = plainness;
      const place = kept.slice(kept.indexOf(":") + 1);
      works.into(tier + ":" + place, share);
      draw();
      works.into(kept, share);
    },
    triangle(one, two, three) {
      bin.indices.push(one, two, three);
    },
    // Runs `draw` with everything placed at `place`, turned by `yaw`, then `pitch`
    // and `roll`, and `size` times as large.
    at(place, yaw, draw, { pitch = 0, roll = 0, size = 1 } = {}) {
      const kept = frame;
      const own = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, roll, "YXZ"));
      own.scale(new THREE.Vector3(size, size, size));
      own.setPosition(place[0], place[1], place[2]);
      frame = kept.clone().multiply(own);
      draw();
      frame = kept;
    },
    // Where a place of the frame is in the cave.
    worldOf(place) {
      point.set(place[0], place[1], place[2]).applyMatrix4(frame);
      return [point.x, point.y, point.z];
    },
    // A flat face of three or four corners, counted against the clock.
    face(corners, look, places = null) {
      const normal = normalOf(corners[0], corners[1], corners[2]);
      const wide = Math.hypot(corners[1][0] - corners[0][0], corners[1][1] - corners[0][1], corners[1][2] - corners[0][2]);
      const last = corners[corners.length - 1];
      const high = Math.hypot(last[0] - corners[0][0], last[1] - corners[0][1], last[2] - corners[0][2]);
      let spots = places;
      if (spots === null) {
        spots = [[0, 0], [wide, 0], [wide, high], [0, high]];
      }
      const numbers = corners.map((place, index) => {
        return corner(place, normal, spots[index][0], spots[index][1], look);
      });
      for (let index = 1; index < numbers.length - 1; index += 1) {
        bin.indices.push(numbers[0], numbers[index], numbers[index + 1]);
      }
    },
    // A skin over a grid of places: placeAt(column, row) gives [x, y, z], lookAt
    // the look there. `isRound` joins the last column to the first. Corners are
    // shared, so it is smooth; skips(column, row) leaves a hole.
    skin(columns, rows, placeAt, lookAt, { isRound = false, skips = null, spotAt = null, isTurned = false, isPart = false } = {}) {
      const places = [];
      for (let row = 0; row <= rows; row += 1) {
        for (let column = 0; column <= columns; column += 1) {
          if (isRound && column === columns) {
            places.push(places[row * (columns + 1)]);
          } else {
            places.push(placeAt(column, row));
          }
        }
      }
      const wide = columns + 1;
      const numbers = [];
      for (let row = 0; row <= rows; row += 1) {
        for (let column = 0; column <= columns; column += 1) {
          let left = places[row * wide + Math.max(0, column - 1)];
          let right = places[row * wide + Math.min(columns, column + 1)];
          if (isRound && column === 0) {
            left = places[row * wide + columns - 1];
          }
          if (isRound && column === columns) {
            right = places[row * wide + 1];
          }
          // A piece of something larger asks what lies beside it, so that no seam shows.
          if (isPart && column === 0) {
            left = placeAt(-1, row);
          }
          if (isPart && column === columns) {
            right = placeAt(columns + 1, row);
          }
          const low = places[Math.max(0, row - 1) * wide + column];
          let next = Math.min(rows, row + 1);
          // Where several rows lie in one place (over an arch) the first other one counts.
          while (next < rows && Math.abs(places[next * wide + column][1] - low[1]) + Math.abs(places[next * wide + column][0] - low[0]) + Math.abs(places[next * wide + column][2] - low[2]) < 1e-6) {
            next += 1;
          }
          const high = places[next * wide + column];
          let normal = normalOf([0, 0, 0], [right[0] - left[0], right[1] - left[1], right[2] - left[2]], [high[0] - low[0], high[1] - low[1], high[2] - low[2]]);
          if (isTurned) {
            normal = [-normal[0], -normal[1], -normal[2]];
          }
          const here = places[row * wide + column];
          let spot = [column, row];
          if (spotAt !== null) {
            spot = spotAt(column, row, here);
          }
          numbers.push(corner(here, normal, spot[0], spot[1], lookAt(column, row, here, normal)));
        }
      }
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          if (skips !== null && skips(column, row)) {
            continue;
          }
          const one = numbers[row * wide + column];
          const two = numbers[row * wide + column + 1];
          const three = numbers[(row + 1) * wide + column + 1];
          const four = numbers[(row + 1) * wide + column];
          if (isTurned) {
            bin.indices.push(one, three, two, one, four, three);
          } else {
            bin.indices.push(one, two, three, one, three, four);
          }
        }
      }
    },
    // Something turned on a lathe: `profile` is [radius, height] from its foot up
    // the outside. looks(band) may give a band its own look. `squash` makes it an
    // oval, [across, back].
    lathe(profile, sides, look, { looks = null, from = 0, to = FULL_TURN, squash = [1, 1] } = {}) {
      const count = sidesFor(sides);
      const ways = [];
      for (let band = 0; band < profile.length - 1; band += 1) {
        const across = profile[band + 1][0] - profile[band][0];
        const up = profile[band + 1][1] - profile[band][1];
        const long = Math.max(1e-6, Math.hypot(across, up));
        ways.push([up / long, -across / long]);
      }
      let along = 0;
      for (let band = 0; band < profile.length - 1; band += 1) {
        const own = ways[band];
        const long = Math.hypot(profile[band + 1][0] - profile[band][0], profile[band + 1][1] - profile[band][1]);
        // Shares the light of the band next to it where the edge is soft.
        const soften = (other) => {
          if (other === undefined || other[0] * own[0] + other[1] * own[1] < SOFT_EDGE) {
            return own;
          }
          return [own[0] + other[0], own[1] + other[1]];
        };
        const ends = [soften(ways[band - 1]), soften(ways[band + 1])];
        let bandLook = look;
        if (looks !== null && looks(band) !== null) {
          bandLook = looks(band);
        }
        const rows = [0, 1].map((end) => {
          const [radius, height] = profile[band + end];
          const numbers = [];
          for (let side = 0; side <= count; side += 1) {
            const turn = from + ((to - from) * side) / count;
            const sine = Math.sin(turn);
            const cosine = Math.cos(turn);
            const reach = Math.max(profile[band][0], profile[band + 1][0]);
            numbers.push(corner([sine * radius * squash[0], height, cosine * radius * squash[1]], [sine * ends[end][0] * squash[1], ends[end][1], cosine * ends[end][0] * squash[0]], turn * reach, along + long * end, bandLook));
          }
          return numbers;
        });
        for (let side = 0; side < count; side += 1) {
          bin.indices.push(rows[0][side], rows[0][side + 1], rows[1][side + 1], rows[0][side], rows[1][side + 1], rows[1][side]);
        }
        along += long;
      }
    },
    // A pipe through places. `radius` is a number, or gives it by the share along.
    tube(points, radius, sides, look) {
      const count = sidesFor(sides);
      const radiusAt = (share) => {
        if (typeof radius === "function") {
          return radius(share);
        }
        return radius;
      };
      let side = null;
      let along = 0;
      const rows = points.map((place, index) => {
        const before = points[Math.max(0, index - 1)];
        const after = points[Math.min(points.length - 1, index + 1)];
        const way = new THREE.Vector3(after[0] - before[0], after[1] - before[1], after[2] - before[2]).normalize();
        if (side === null) {
          side = new THREE.Vector3(0, 1, 0);
          if (Math.abs(way.y) > 0.9) {
            side = new THREE.Vector3(1, 0, 0);
          }
        }
        // Carried along the line, so that the pipe is never wrung.
        side.addScaledVector(way, -side.dot(way)).normalize();
        const other = way.clone().cross(side);
        if (index > 0) {
          along += Math.hypot(place[0] - points[index - 1][0], place[1] - points[index - 1][1], place[2] - points[index - 1][2]);
        }
        const reach = radiusAt(index / (points.length - 1));
        const numbers = [];
        for (let step = 0; step <= count; step += 1) {
          const turn = (step / count) * FULL_TURN;
          const normal = [0, 1, 2].map((axis) => {
            return side.getComponent(axis) * Math.cos(turn) + other.getComponent(axis) * Math.sin(turn);
          });
          numbers.push(corner([place[0] + normal[0] * reach, place[1] + normal[1] * reach, place[2] + normal[2] * reach], normal, turn * reach, along, look));
        }
        return numbers;
      });
      for (let row = 0; row < rows.length - 1; row += 1) {
        for (let step = 0; step < count; step += 1) {
          bin.indices.push(rows[row][step], rows[row][step + 1], rows[row + 1][step + 1], rows[row][step], rows[row + 1][step + 1], rows[row + 1][step]);
        }
      }
    },
    // A straight pole with closed ends.
    pole(from, to, startRadius, endRadius, sides, look) {
      const long = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
      const way = [0, 1, 2].map((axis) => {
        return (to[axis] - from[axis]) / long;
      });
      const tip = (place, amount) => {
        return place.map((value, axis) => {
          return value + way[axis] * amount;
        });
      };
      works.tube([from, to], (share) => {
        return startRadius + (endRadius - startRadius) * share;
      }, sides, look);
      // Flat ends, for what is thick enough to show them.
      if (Math.max(startRadius, endRadius) < 0.15) {
        return;
      }
      const upright = new THREE.Vector3(0, 1, 0);
      if (Math.abs(way[1]) > 0.9) {
        upright.set(1, 0, 0);
      }
      const along = new THREE.Vector3(way[0], way[1], way[2]);
      upright.addScaledVector(along, -upright.dot(along)).normalize();
      const other = along.clone().cross(upright);
      const count = sidesFor(sides);
      for (const [middle, reach, sign] of [[tip(from, -startRadius * 0.1), startRadius, -1], [tip(to, endRadius * 0.1), endRadius, 1]]) {
        const facingOut = [way[0] * sign, way[1] * sign, way[2] * sign];
        const centre = corner(middle, facingOut, 0, 0, look);
        const ring = [];
        for (let step = 0; step <= count; step += 1) {
          const turn = (step / count) * FULL_TURN;
          ring.push(corner([0, 1, 2].map((axis) => {
            return middle[axis] - facingOut[axis] * reach * 0.1 + (upright.getComponent(axis) * Math.cos(turn) + other.getComponent(axis) * Math.sin(turn)) * reach;
          }), facingOut, Math.cos(turn) * reach, Math.sin(turn) * reach, look));
        }
        for (let step = 0; step < count; step += 1) {
          if (sign > 0) {
            works.triangle(centre, ring[step], ring[step + 1]);
          } else {
            works.triangle(centre, ring[step + 1], ring[step]);
          }
        }
      }
    },
    // A block with worn edges: its foot's middle is at the frame's middle.
    // `size` is [wide, high, deep]; `bevel` how much of its edges is gone.
    block(size, look, { bevel = 0.06, lean = 0, topShare = 1 } = {}) {
      const [wide, high, deep] = [size[0] / 2, size[1], size[2] / 2];
      if (bevel < 0.055 && detail < 2) {
        // Too small for its worn edges to be seen.
        const at = (x, y, z) => {
          return [x * wide, y * high, z * deep];
        };
        works.face([at(-1, 0, 1), at(1, 0, 1), at(1, 1, 1), at(-1, 1, 1)], look);
        works.face([at(1, 0, -1), at(-1, 0, -1), at(-1, 1, -1), at(1, 1, -1)], look);
        works.face([at(1, 0, 1), at(1, 0, -1), at(1, 1, -1), at(1, 1, 1)], look);
        works.face([at(-1, 0, -1), at(-1, 0, 1), at(-1, 1, 1), at(-1, 1, -1)], look);
        works.face([at(-1, 1, 1), at(1, 1, 1), at(1, 1, -1), at(-1, 1, -1)], look);
        works.face([at(-1, 0, -1), at(1, 0, -1), at(1, 0, 1), at(-1, 0, 1)], look);
        return;
      }
      const cut = Math.min(bevel, wide * 0.7, deep * 0.7, high * 0.35);
      const outline = [[-wide + cut, -deep], [wide - cut, -deep], [wide, -deep + cut], [wide, deep - cut], [wide - cut, deep], [-wide + cut, deep], [-wide, deep - cut], [-wide, -deep + cut]];
      const ringAt = (height, share) => {
        return outline.map(([x, z]) => {
          return [x * share + lean * height, height, z * share];
        });
      };
      const inner = 1 - cut / Math.max(wide, deep);
      const rings = [ringAt(0, inner), ringAt(cut, 1), ringAt(high - cut, topShare), ringAt(high, topShare * inner)];
      let across = 0;
      outline.forEach((place, index) => {
        const next = (index + 1) % 8;
        const long = Math.hypot(outline[next][0] - place[0], outline[next][1] - place[1]);
        for (let ring = 0; ring < 3; ring += 1) {
          works.face([rings[ring][next], rings[ring][index], rings[ring + 1][index], rings[ring + 1][next]], look, [[across + long, rings[ring][0][1]], [across, rings[ring][0][1]], [across, rings[ring + 1][0][1]], [across + long, rings[ring + 1][0][1]]]);
        }
        across += long;
      });
      works.lid(rings[3], look, true);
      works.lid(rings[0], look, false);
    },
    // A flat lid over a ring of places.
    lid(ring, look, isUp) {
      const middle = [0, 1, 2].map((axis) => {
        return ring.reduce((total, place) => {
          return total + place[axis] / ring.length;
        }, 0);
      });
      const normal = [0, -1, 0];
      if (isUp) {
        normal[1] = 1;
      }
      const centre = corner(middle, normal, middle[0], middle[2], look);
      const numbers = ring.map((place) => {
        return corner(place, normal, place[0], place[2], look);
      });
      const signed = ring.reduce((total, place, index) => {
        const next = ring[(index + 1) % ring.length];
        return total + (place[2] - middle[2]) * (next[0] - middle[0]) - (place[0] - middle[0]) * (next[2] - middle[2]);
      }, 0);
      numbers.forEach((number, index) => {
        const next = numbers[(index + 1) % numbers.length];
        if ((signed > 0) === isUp) {
          bin.indices.push(centre, number, next);
        } else {
          bin.indices.push(centre, next, number);
        }
      });
    },
    // A broken stone: a ball pushed in and out, with some of its sides split off
    // flat. `size` is [across, up, back].
    stone(place, size, look, seed, fineness = 2) {
      const ball = unitBall(Math.max(0, fineness - [1, 0, 0][detail]));
      const cuts = [];
      for (let cut = 0; cut < 7; cut += 1) {
        const turn = noise(seed * 3.7, cut * 5.3, 1) * FULL_TURN * 2;
        const up = noise(seed * 2.9, cut * 3.1, 7) * 2 - 1;
        const flat = Math.sqrt(1 - up * up);
        cuts.push([Math.cos(turn) * flat, up, Math.sin(turn) * flat, 0.5 + 0.3 * noise(seed, cut * 2.3, 4)]);
      }
      const places = ball.places.map((way) => {
        let reach = 0.8 + 0.34 * noise(way[0] * 1.6 + seed * 7, way[1] * 1.6, way[2] * 1.6) + 0.12 * (creased(way[0] * 3.4 + seed * 3, way[1] * 4.6, way[2] * 3.4) - 0.5);
        if (fineness > 4) {
          // A great boulder has beds and broken steps of its own.
          const bed = way[1] * 7 + way[0] * 2.4 + noise(way[0] * 2, seed, way[2] * 2) * 2;
          reach += 0.16 * (0.6 - creased(way[0] * 2.7 + seed, way[1] * 3.4, way[2] * 2.7)) + 0.09 * (0.6 - creased(way[0] * 7, way[1] * 9 + seed, way[2] * 7)) + 0.07 * Math.abs(bed - Math.round(bed)) + 0.05 * (noise(way[0] * 17, way[1] * 19, way[2] * 17) - 0.5);
        }
        for (const cut of cuts) {
          const toward = way[0] * cut[0] + way[1] * cut[1] + way[2] * cut[2];
          if (toward * reach > cut[3]) {
            reach = (cut[3] + (toward * reach - cut[3]) * 0.16) / toward;
          }
        }
        return [place[0] + way[0] * reach * size[0] * 0.5, place[1] + way[1] * reach * size[1] * 0.5, place[2] + way[2] * reach * size[2] * 0.5];
      });
      const normals = places.map(() => {
        return [0, 0, 0];
      });
      for (let index = 0; index < ball.indices.length; index += 3) {
        const trio = [ball.indices[index], ball.indices[index + 1], ball.indices[index + 2]];
        const normal = normalOf(places[trio[0]], places[trio[1]], places[trio[2]]);
        for (const number of trio) {
          for (let axis = 0; axis < 3; axis += 1) {
            normals[number][axis] += normal[axis];
          }
        }
      }
      const first = bin.positions.length / 3;
      places.forEach((spot, index) => {
        const normal = normals[index];
        const long = Math.max(1e-6, Math.hypot(normal[0], normal[1], normal[2]));
        // Darker towards its foot.
        const low = 0.55 + 0.45 * Math.min(1, Math.max(0, (ball.places[index][1] + 0.9) * 0.8));
        let open = 1;
        if (look.ao !== undefined) {
          open = look.ao;
        }
        corner(spot, normal.map((part) => {
          return part / long;
        }), Math.atan2(ball.places[index][0], ball.places[index][2]) * size[0] * 0.5, ball.places[index][1] * size[1] * 0.5, like(look, { ao: open * low }));
      });
      for (const number of ball.indices) {
        bin.indices.push(first + number);
      }
    },
    // How many triangles there are so far, in all or in one bin.
    count(name) {
      let corners = 0;
      for (const [key, own] of bins) {
        if (name === undefined || name === key) {
          corners += own.indices.length;
        }
      }
      return corners / 3;
    },
    // Calls visit(kind, three corners' places, how far it faces up) for every
    // triangle, for the ground an orb rests on.
    eachTriangle(visit) {
      for (const own of bins.values()) {
        for (let index = 0; index < own.indices.length; index += 3) {
          const trio = [own.indices[index] * 3, own.indices[index + 1] * 3, own.indices[index + 2] * 3];
          visit(own.marks[(trio[0] / 3) * 4], trio.map((start) => {
            return [own.positions[start], own.positions[start + 1], own.positions[start + 2]];
          }));
        }
      }
    },
    // Joins every bin into a mesh of `material`. Returns the meshes.
    build(material) {
      const meshes = [];
      for (const [name, own] of bins) {
        if (own.indices.length === 0) {
          continue;
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(own.positions), 3));
        geometry.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(own.normals), 4, true));
        geometry.setAttribute("color", new THREE.BufferAttribute(new Uint8Array(own.colours), 4, true));
        geometry.setAttribute("place", new THREE.BufferAttribute(new Float32Array(own.places), 2));
        geometry.setAttribute("mark", new THREE.BufferAttribute(new Uint8Array(own.marks), 4));
        geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(own.indices), 1));
        geometry.computeBoundingSphere();
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = "around-" + name;
        meshes.push(mesh);
      }
      bins.clear();
      return meshes;
    },
  };

  // A ball of radius 1 made of triangles, its corners shared.
  function unitBall(fineness) {
    if (balls.has(fineness)) {
      return balls.get(fineness);
    }
    const geometry = new THREE.IcosahedronGeometry(1, fineness);
    const positions = geometry.getAttribute("position");
    const known = new Map();
    const ball = { places: [], indices: [] };
    for (let index = 0; index < positions.count; index += 1) {
      const place = [positions.getX(index), positions.getY(index), positions.getZ(index)];
      const name = place.map((value) => {
        return Math.round(value * 1000) + 0;
      }).join(",");
      if (!known.has(name)) {
        known.set(name, ball.places.length);
        ball.places.push(place);
      }
      ball.indices.push(known.get(name));
    }
    geometry.dispose();
    balls.set(fineness, ball);
    return ball;
  }
  return works;
}
