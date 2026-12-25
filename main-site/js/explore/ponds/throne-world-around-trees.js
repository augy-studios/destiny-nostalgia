// Explore: what grows in the swamp round the Miasma's lake: the giant mossy
// trunk beside the raft, tall straight trees with flat clumps of leaves,
// mangroves on stilt roots, the low black-green thicket on top of the rock,
// broken stumps, root mats and veils of moss. Every kind but the giant is made
// once and then placed many times.

import { makeHangingCards } from "../../fishing/scene-plants.js";
import { fractalNoise } from "../../fishing/scene-terrain.js";

const FULL_TURN = Math.PI * 2;

// The first and last corner of each ring of a limb are the same place: gives
// them one light.
function joinSeam(THREE, geometry, sides, segments) {
  const normals = geometry.getAttribute("normal");
  const first = new THREE.Vector3();
  const last = new THREE.Vector3();
  for (let ring = 0; ring <= segments; ring += 1) {
    const start = ring * (sides + 1);
    first.fromBufferAttribute(normals, start);
    last.fromBufferAttribute(normals, start + sides);
    first.add(last).normalize();
    normals.setXYZ(start, first.x, first.y, first.z);
    normals.setXYZ(start + sides, first.x, first.y, first.z);
  }
}

// A round, tapering limb along a list of points. `options`: { radiusAt(share),
// sides, segments, ribs (how many ribs its foot has), ribDepth(share) }. Its
// uv are metres, as makePile wants them for a mapped piece.
export function makeLimb(THREE, points, options) {
  const { radiusAt, sides, segments } = options;
  const curve = new THREE.CatmullRomCurve3(points);
  const length = curve.getLength();
  const frames = curve.computeFrenetFrames(segments, false);
  const positions = [];
  const uvs = [];
  const indices = [];
  const place = new THREE.Vector3();
  const girth = Math.max(0.6, Math.round(FULL_TURN * radiusAt(0.3) / 0.55) * 0.55);
  for (let ring = 0; ring <= segments; ring += 1) {
    const share = ring / segments;
    curve.getPointAt(share, place);
    let depth = 0;
    if (options.ribDepth !== undefined) {
      depth = options.ribDepth(share);
    }
    for (let side = 0; side <= sides; side += 1) {
      const angle = (side / sides) * FULL_TURN;
      let radius = radiusAt(share);
      if (depth > 0) {
        radius = radius * (1 + depth * Math.cos(angle * options.ribs));
      }
      const across = Math.cos(angle) * radius;
      const up = Math.sin(angle) * radius;
      const normal = frames.normals[ring];
      const binormal = frames.binormals[ring];
      positions.push(place.x + normal.x * across + binormal.x * up, place.y + normal.y * across + binormal.y * up, place.z + normal.z * across + binormal.z * up);
      uvs.push((side / sides) * girth, share * length);
      if (ring < segments && side < sides) {
        const first = ring * (sides + 1) + side;
        const next = first + sides + 1;
        indices.push(first, first + 1, next, first + 1, next + 1, next);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  joinSeam(THREE, geometry, sides, segments);
  return geometry;
}

// Points of a crooked limb from `start`, `length` metres long, heading
// `heading` about y and climbing by `rise` (radians), which bends by `curl`.
function crookedPoints(THREE, random, start, length, heading, rise, curl) {
  const points = [start.clone()];
  const steps = 4;
  let turn = heading;
  let climb = rise;
  const place = start.clone();
  for (let step = 0; step < steps; step += 1) {
    const stride = length / steps;
    place.x += Math.cos(turn) * Math.cos(climb) * stride;
    place.y += Math.sin(climb) * stride;
    place.z += Math.sin(turn) * Math.cos(climb) * stride;
    points.push(place.clone());
    turn += (random() - 0.5) * 1.1;
    climb += curl / steps + (random() - 0.5) * 0.5;
  }
  return points;
}

// The giant trunk beside the raft: as thick as a house is wide, deeply fluted,
// its foot running out in buttresses and roots. It stands on y 0 of the pile's
// frame. Returns { hangPoints, tips } as addTree does.
export function addGiantTrunk(THREE, pile, random, { height, radius, sides, segments, look }) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const flutes = [];
  for (let flute = 0; flute < 9; flute += 1) {
    flutes.push({ angle: ((flute + random() * 0.7) / 9) * FULL_TURN, wide: 0.16 + random() * 0.2, deep: 0.5 + random() * 0.8, twist: (random() - 0.5) * 0.5 });
  }
  const girth = Math.round((FULL_TURN * radius) / look.tile) * look.tile;
  for (let ring = 0; ring <= segments; ring += 1) {
    const share = Math.pow(ring / segments, 1.35);
    const level = share * height - 1.4;
    const flare = Math.pow(Math.max(0, 1 - share * 3.4), 2);
    for (let side = 0; side <= sides; side += 1) {
      const angle = (side / sides) * FULL_TURN;
      let reach = radius * (1 - 0.34 * share + flare * 0.34);
      for (const flute of flutes) {
        let away = Math.abs(angle - flute.angle - flute.twist * share);
        away = Math.min(away, FULL_TURN - away);
        const ridge = Math.exp(-(away * away) / (flute.wide * flute.wide));
        reach += ridge * radius * flute.deep * (flare * 0.95 + 0.27 * (1 - share * 0.5));
      }
      reach += radius * 0.4 * (fractalNoise(Math.cos(angle) * 3 + 20, Math.sin(angle) * 3 + level * 0.22 + 20, 61, 3) - 0.5);
      // It draws together at its head, inside the crown.
      const head = Math.max(0, (share - 0.72) / 0.28);
      reach *= Math.sqrt(Math.max(0.0004, 1 - Math.pow(head, 2.2)));
      positions.push(Math.cos(angle) * reach + Math.sin(share * 3) * 0.7, level, Math.sin(angle) * reach + share * share * 1.4);
      uvs.push((side / sides) * girth, level);
      if (ring < segments && side < sides) {
        const first = ring * (sides + 1) + side;
        const next = first + sides + 1;
        indices.push(first, next, first + 1, first + 1, next, next + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  joinSeam(THREE, geometry, sides, segments);
  pile.add(geometry, look, true);
  // Roots that leave the buttresses and creep over the mud.
  for (const flute of flutes) {
    const out = radius * (1.25 + flute.deep * 0.7);
    const start = new THREE.Vector3(Math.cos(flute.angle) * out, 0.75, Math.sin(flute.angle) * out);
    const points = [new THREE.Vector3(start.x * 0.72, 1.9, start.z * 0.72), start];
    let turn = flute.angle;
    const place = start.clone();
    for (let step = 0; step < 4; step += 1) {
      turn += (random() - 0.5) * 1.1;
      place.x += Math.cos(turn) * 1.2;
      place.z += Math.sin(turn) * 1.2;
      place.y = 0.45 - step * 0.22 + random() * 0.12;
      points.push(place.clone());
    }
    const thick = 0.28 + flute.deep * 0.2;
    pile.add(makeLimb(THREE, points, { radiusAt(along) {
      return thick * (1 - 0.75 * along);
    }, sides: Math.max(4, Math.round(sides / 7)), segments: Math.max(5, Math.round(segments / 3)) }), look, true);
  }
  // The great limbs at its head.
  const hangPoints = [];
  const tips = [];
  // The low ones reach out, the upper ones climb: together they are a broad fan.
  const limbs = 9;
  for (let limb = 0; limb < limbs; limb += 1) {
    const heading = limb * 2.4 + random() * 0.6;
    const climb = limb / (limbs - 1);
    const from = 0.62 + 0.27 * climb;
    const start = new THREE.Vector3(Math.sin(from * 3) * 0.7 + Math.cos(heading) * radius * 0.3, height * from - 1.4, from * from * 1.4 + Math.sin(heading) * radius * 0.3);
    const path = crookedPoints(THREE, random, start, 9 + random() * 3 - climb * 2.5, heading, 0.3 + climb * 0.75, 0.25);
    const thick = radius * (0.32 - climb * 0.12);
    pile.add(makeLimb(THREE, path, { radiusAt(along) {
      return thick * (1 - 0.8 * along);
    }, sides: Math.max(4, Math.round(sides / 6)), segments: 7 }), look, true);
    hangPoints.push(path[1].clone(), path[2].clone(), path[3].clone());
    // Boughs off every limb, each with its own fan of leaves.
    const ends = [path[4].clone()];
    for (let bough = 0; bough < 4; bough += 1) {
      const turn = heading + (bough % 2) * 1.8 - 0.9 + (random() - 0.5) * 0.7;
      const boughPath = crookedPoints(THREE, random, path[1 + Math.floor(bough * 0.75)], 3.2 + random() * 2, turn, 0.45 + random() * 0.6, 0.35);
      pile.add(makeLimb(THREE, boughPath, { radiusAt(along) {
        return thick * 0.34 * (1 - 0.82 * along);
      }, sides: Math.max(3, Math.round(sides / 12)), segments: 4 }), look, true);
      hangPoints.push(boughPath[2].clone());
      ends.push(boughPath[4].clone(), boughPath[3].clone());
    }
    for (const end of ends) {
      end.light = 0.62 + random() * 0.3;
      end.size = 1.1 + random() * 0.35;
      tips.push(end);
    }
  }
  return { hangPoints, tips };
}

// Adds one tree, standing on y 0 of the pile's frame, to `pile`. `options`: {
// height, radius, lean, limbs, twigs, crownFrom (share of the height where its
// limbs begin), reach (length of its limbs over its height), rise (how steeply
// they climb), sides, segments, isBroken, look }. Returns { hangPoints, tips }:
// where moss can hang and where leaves can grow.
export function addTree(THREE, pile, random, options) {
  const { height, radius, limbs, twigs, sides, segments, look, crownFrom, rise } = options;
  const hangPoints = [];
  const tips = [];
  const trunk = [new THREE.Vector3(0, -1.6, 0)];
  const leanTurn = random() * FULL_TURN;
  for (let step = 1; step <= 5; step += 1) {
    const share = step / 5;
    const out = options.lean * height * share * share;
    trunk.push(new THREE.Vector3(Math.cos(leanTurn) * out + (random() - 0.5) * 0.05 * height * share, share * height, Math.sin(leanTurn) * out + (random() - 0.5) * 0.05 * height * share));
  }
  let topShare = 0.22;
  if (options.isBroken) {
    topShare = 0.5;
  }
  // The trunk starts under the ground; its foot is widest where it comes out.
  const buried = 1.6 / (height + 1.6);
  function overGround(share) {
    return Math.max(0, share - buried) / (1 - buried);
  }
  function trunkRadius(share) {
    const flare = 1.2 * Math.pow(Math.max(0, 1 - overGround(share) * 4.5), 2.2);
    return radius * (1 + (topShare - 1) * Math.pow(share, 0.9) + flare);
  }
  pile.add(makeLimb(THREE, trunk, {
    radiusAt: trunkRadius, sides: sides * 2, segments: segments * 2, ribs: 5 + Math.floor(random() * 3),
    ribDepth(share) {
      return 0.05 + 0.26 * Math.max(0, 1 - overGround(share) * 3.5);
    },
  }), look, true);
  const curve = new THREE.CatmullRomCurve3(trunk);
  if (options.isBroken) {
    // Long splinters stand up round the broken top.
    const top = curve.getPointAt(1);
    for (let splinter = 0; splinter < 9; splinter += 1) {
      const angle = (splinter / 9) * FULL_TURN + random() * 0.6;
      const out = radius * (0.24 + 0.2 * (splinter % 2));
      const tall = height * (0.08 + random() * random() * 0.5);
      const lean = 1.1 + random() * 0.6;
      pile.add(makeLimb(THREE, [
        new THREE.Vector3(top.x + Math.cos(angle) * out, top.y - height * 0.24, top.z + Math.sin(angle) * out),
        new THREE.Vector3(top.x + Math.cos(angle) * out * 1.05, top.y + tall * 0.4, top.z + Math.sin(angle) * out * 1.05),
        new THREE.Vector3(top.x + Math.cos(angle) * out * lean, top.y + tall, top.z + Math.sin(angle) * out * lean),
      ], {
        radiusAt(share) {
          return radius * 0.36 * (1.02 - share);
        },
        sides: Math.max(4, sides), segments: 3,
      }), look, true);
    }
  }
  for (let limb = 0; limb < limbs; limb += 1) {
    const share = crownFrom + (0.98 - crownFrom) * ((limb + random() * 0.6) / limbs);
    const start = curve.getPointAt(share);
    const heading = limb * 2.4 + random() * 0.9;
    const reach = height * options.reach * (0.75 + random() * 0.5) * (1.25 - share * 0.5);
    const thick = trunkRadius(share) * 0.52;
    const path = crookedPoints(THREE, random, start, reach, heading, rise + random() * 0.35, 0.3);
    pile.add(makeLimb(THREE, path, {
      radiusAt(along) {
        return thick * (1 - 0.82 * along);
      },
      sides, segments,
    }), look, true);
    hangPoints.push(path[2].clone(), path[3].clone());
    tips.push(path[4].clone());
    for (let twig = 0; twig < twigs; twig += 1) {
      const from = path[2 + (twig % 2)];
      const twigPath = crookedPoints(THREE, random, from, reach * (0.4 + random() * 0.3), heading + (twig % 2) * 1.7 - 0.85 + (random() - 0.5) * 0.6, 0.2 + random() * 0.6, 0.1);
      pile.add(makeLimb(THREE, twigPath, {
        radiusAt(along) {
          return thick * 0.36 * (1 - 0.85 * along);
        },
        sides: Math.max(3, sides - 2), segments: Math.max(3, segments - 2),
      }), look, true);
      hangPoints.push(twigPath[2].clone());
      tips.push(twigPath[4].clone());
    }
  }
  return { hangPoints, tips };
}

// Adds a mangrove: a knotted, leaning trunk held up by a cage of arched roots,
// with a few heavy limbs. Returns what addTree returns.
export function addMangrove(THREE, pile, random, { height, radius, roots, limbs, sides, segments, look }) {
  const hangPoints = [];
  const tips = [];
  const knee = height * 0.3;
  const trunk = [];
  let turn = random() * FULL_TURN;
  const place = new THREE.Vector3(0, knee * 0.7, 0);
  for (let step = 0; step <= 5; step += 1) {
    trunk.push(place.clone());
    turn += (random() - 0.5) * 2.2;
    place.x += Math.cos(turn) * height * 0.075;
    place.z += Math.sin(turn) * height * 0.075;
    place.y += (height - knee * 0.7) * 0.17;
  }
  function trunkRadius(share) {
    return radius * (1.15 - 0.62 * share + 0.14 * Math.sin(share * 17));
  }
  pile.add(makeLimb(THREE, trunk, { radiusAt: trunkRadius, sides: sides * 2, segments: segments * 2, ribs: 4, ribDepth() {
    return 0.13;
  } }), look, true);
  for (let root = 0; root < roots; root += 1) {
    const heading = ((root + random() * 0.7) / roots) * FULL_TURN;
    const out = height * (0.2 + random() * 0.24);
    const start = knee * (0.72 + random() * 0.7);
    const points = [];
    for (let step = 0; step <= 5; step += 1) {
      const share = step / 5;
      // Out and over, then down into the water.
      const fall = Math.pow(share, 2.1);
      const bend = heading + Math.sin(share * 5 + root) * 0.22;
      points.push(new THREE.Vector3(Math.cos(bend) * out * (0.06 + share * 0.94), start + Math.sin(share * 2.4) * knee * 0.14 - fall * (start + 1.5), Math.sin(bend) * out * (0.06 + share * 0.94)));
    }
    const thick = radius * (0.24 + random() * 0.24);
    pile.add(makeLimb(THREE, points, { radiusAt(along) {
      return thick * (1.15 - 0.6 * along);
    }, sides, segments: segments + 2 }), look, true);
  }
  const curve = new THREE.CatmullRomCurve3(trunk);
  for (let limb = 0; limb < limbs; limb += 1) {
    const share = 0.4 + 0.58 * (limb / limbs);
    const thick = trunkRadius(share) * 0.6;
    const path = crookedPoints(THREE, random, curve.getPointAt(share), height * (0.34 + random() * 0.26), limb * 2.4 + random(), 0.15 + random() * 0.5, 0.35);
    pile.add(makeLimb(THREE, path, { radiusAt(along) {
      return thick * (1 - 0.8 * along);
    }, sides, segments }), look, true);
    hangPoints.push(path[1].clone(), path[2].clone(), path[3].clone());
    tips.push(path[3].clone(), path[4].clone());
  }
  return { hangPoints, tips };
}

// A mat of dead roots that lies in the shallows, about 5 m wide, as one piece
// for makePile's frame.
export function addRootMat(THREE, pile, random, { strands, sides, segments, look }) {
  for (let strand = 0; strand < strands; strand += 1) {
    const heading = random() * FULL_TURN;
    const start = new THREE.Vector3((random() - 0.5) * 3.4, -0.25 + random() * 0.2, (random() - 0.5) * 2.4);
    const length = 1.6 + random() * 2.8;
    const lift = random() * 0.75;
    const points = [];
    let turn = heading;
    const place = start.clone();
    for (let step = 0; step <= 4; step += 1) {
      points.push(place.clone());
      turn += (random() - 0.5) * 1.3;
      place.x += Math.cos(turn) * length * 0.25;
      place.z += Math.sin(turn) * length * 0.25;
      place.y = start.y + Math.sin(((step + 1) / 4) * Math.PI) * lift + (random() - 0.5) * 0.12;
    }
    const thick = 0.035 + random() * random() * 0.12;
    pile.add(makeLimb(THREE, points, { radiusAt(along) {
      return thick * (1 - 0.6 * along);
    }, sides, segments }), look, true);
  }
}

// Veils of moss that hang from a tree's own points, in one geometry.
export function makeVeils(THREE, random, points, perPoint, length) {
  const spots = [];
  for (const point of points) {
    for (let strand = 0; strand < perPoint; strand += 1) {
      spots.push(new THREE.Vector3(point.x + (random() - 0.5) * 0.9, point.y + 0.08, point.z + (random() - 0.5) * 0.9));
    }
  }
  return makeHangingCards(THREE, spots, length, length * 0.24, random);
}

// Leaf cards that all stand up and lean out, in flat-topped clumps round
// `centres`, in one geometry whose corners are lit from above. `options`: {
// perClump, size, width, height, isTuft }: twigs of a tree, or with isTuft the
// flat-topped tufts of the thicket (see makeSprayTexture).
export function makeLeafClumps(THREE, random, centres, options) {
  const positions = [];
  const normals = [];
  const colours = [];
  const uvs = [];
  const indices = [];
  const normal = new THREE.Vector3();
  const isTuft = options.isTuft === true;
  let cell = 0;
  if (isTuft) {
    cell = 0.5;
  }
  for (const centre of centres) {
    // A clump may have its own light and size.
    let lit = 1;
    let grown = 1;
    if (centre.light !== undefined) {
      lit = centre.light;
      grown = centre.size;
    }
    for (let card = 0; card < options.perClump; card += 1) {
      const outX = (random() - 0.5) * options.width * grown;
      const outZ = (random() - 0.5) * options.width * grown;
      const away = Math.min(1, Math.hypot(outX, outZ) / (options.width * grown * 0.6));
      const outY = (random() * 0.9 - 0.45 - away * 0.3) * options.height;
      const size = options.size * grown * (0.65 + random() * 0.7) * 0.5;
      const heading = Math.atan2(outZ, outX) - Math.PI / 2 + (random() - 0.5) * 1.3;
      let tilt = 0.15 + away * 0.75 + random() * 0.4;
      if (isTuft) {
        tilt = (random() - 0.35) * 0.4;
      }
      const acrossX = Math.cos(heading) * size;
      const acrossZ = Math.sin(heading) * size;
      const upY = Math.cos(tilt) * size;
      const upOut = Math.sin(tilt);
      normal.set(outX, outY + options.height * 0.7, outZ).normalize();
      const light = lit * Math.min(1.2, Math.max(0.42, 0.78 + (outY / options.height) * 0.75));
      const first = positions.length / 3;
      for (const corner of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        positions.push(centre.x + outX + acrossX * corner[0] - acrossZ * upOut * corner[1], centre.y + outY + upY * corner[1], centre.z + outZ + acrossZ * corner[0] + acrossX * upOut * corner[1]);
        normals.push(normal.x, normal.y, normal.z);
        colours.push(light, light, light);
        uvs.push(cell + 0.004 + (corner[0] + 1) * 0.246, (corner[1] + 1) / 2);
      }
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  return geometry;
}
