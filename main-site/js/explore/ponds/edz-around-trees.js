// Explore: the two trees of the Trostland's woods. Firs with drooping boughs that
// leave gaps one can see through, and tall pines whose trunks are bare almost to
// the top. Each is made once and placed many times.

import { joinGeometries, shadeByHeight, taperedTube } from "../../fishing/scene-plants.js";

// Collects flat cards with their light and their spot on the picture of needles.
function makeCards(THREE) {
  const positions = [];
  const normals = [];
  const spots = [];
  const colours = [];
  const indices = [];
  return {
    // One card through four corners. `lights` are one for each, `reach` its [from,
    // to] along the picture. All corners face mostly up, so the crown is lit alike.
    add(corners, lights, reach, facing) {
      const first = positions.length / 3;
      const places = [[reach[0], 0], [reach[1], 0], [reach[1], 1], [reach[0], 1]];
      for (let corner = 0; corner < 4; corner += 1) {
        positions.push(...corners[corner]);
        normals.push(facing[0], facing[1], facing[2]);
        spots.push(...places[corner]);
        colours.push(lights[corner], lights[corner], lights[corner]);
      }
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    },
    build() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
      geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(spots), 2));
      geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
      geometry.setIndex(indices);
      return geometry;
    },
  };
}

// One bough: a fan of needles that leaves the trunk level and hangs at its end.
// `bough` is { heading, height, reach, droop, light, parts }.
function addBough(cards, random, bough) {
  const outX = Math.cos(bough.heading);
  const outZ = Math.sin(bough.heading);
  const wide = 0.16 + bough.reach * 0.27;
  const facingLength = Math.hypot(0.62, 0.78);
  const facing = [outX * 0.62 / facingLength, 0.78 / facingLength, outZ * 0.62 / facingLength];
  // A place along the bough, `side` metres beside its middle and `up` over it.
  function place(share, side, up) {
    const out = bough.reach * share;
    const sunk = bough.droop * bough.reach * share * share - 0.12 * bough.reach * share;
    return [outX * out - outZ * side, bough.height - sunk + up, outZ * out + outX * side];
  }
  const tilt = (random() - 0.5) * 0.24;
  for (let part = 0; part < bough.parts; part += 1) {
    const from = part / bough.parts;
    const to = (part + 1) / bough.parts;
    const near = bough.light * (0.5 + 0.6 * from);
    const far = bough.light * (0.5 + 0.6 * to);
    cards.add([place(from, -wide, -wide * 0.34 + tilt), place(to, -wide, -wide * 0.34 + tilt), place(to, wide, wide * 0.1 - tilt), place(from, wide, wide * 0.1 - tilt)], [near, far, far, near], [from, to], facing);
  }
  // The needles that hang under it, seen from the side.
  const hang = 0.14 + bough.reach * 0.24;
  const parts = Math.max(1, bough.parts - 1);
  for (let part = 0; part < parts; part += 1) {
    const from = part / parts;
    const to = (part + 1) / parts;
    const near = bough.light * (0.36 + 0.5 * from);
    const far = bough.light * (0.36 + 0.5 * to);
    cards.add([place(from, 0.05, -hang * 1.5), place(to, 0.05, -hang * 1.5), place(to, 0, hang * 0.5), place(from, 0, hang * 0.5)], [near, far, far * 1.3, near * 1.3], [from, to], facing);
  }
}

// A fir, 10 m tall at scale 1: { crown, trunk }. `options`: { whorls, boughs (in
// each), parts (pieces along a bough), barkColour }.
export function makeFir(THREE, random, options) {
  const cards = makeCards(THREE);
  const { whorls, boughs, parts } = options;
  for (let whorl = 0; whorl < whorls; whorl += 1) {
    const share = whorl / (whorls - 1);
    const level = 1.3 + Math.pow(share, 0.86) * 8.1;
    // Broad in its lower third, then a long point; some whorls stay short.
    const wide = 2.5 * Math.pow(1 - share, 0.82) * (0.78 + 0.22 * Math.min(1, share * 7)) + 0.24;
    let count = boughs;
    if (share > 0.72) {
      count = Math.max(3, boughs - 1);
    }
    for (let bough = 0; bough < count; bough += 1) {
      if (share > 0.1 && share < 0.85 && random() < 0.08) {
        continue;
      }
      addBough(cards, random, {
        heading: (bough / count) * Math.PI * 2 + whorl * 0.9 + (random() - 0.5) * 0.5, height: level + (random() - 0.5) * 0.5,
        reach: wide * (0.66 + random() * 0.46), droop: 0.5 * (1 - share) + 0.12 + random() * 0.12, light: 0.58 + share * 0.5, parts: Math.max(1, parts - Math.floor(share * 1.9)),
      });
    }
  }
  const trunk = new THREE.CylinderGeometry(0.025, 0.17, 10, 6, 1);
  trunk.translate(0, 5, 0);
  trunk.deleteAttribute("uv");
  shadeByHeight(THREE, trunk, options.barkColour, options.barkColour, 0, 1);
  return { crown: cards.build(), trunk };
}

// A bare pine, 22 m tall at scale 1: { crown, trunk }. Its trunk bends a little,
// dead twigs stand off it, and the crown sits in its top fifth. `options`: {
// tufts, twigs, sides }.
export function makeBarePine(THREE, random, options) {
  const line = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.12, 7, 0.1), new THREE.Vector3(-0.1, 15, 0.16), new THREE.Vector3(0.24, 22, 0)]);
  const wood = [];
  const stem = taperedTube(THREE, line, options.sides, options.sides, 0.27, 0.07);
  shadeByHeight(THREE, stem, "#6f5f52", "#b08a68", 0, 20);
  wood.push(stem);
  for (let twig = 0; twig < options.twigs; twig += 1) {
    const level = 6 + random() * 10;
    const heading = random() * 6.3;
    const reach = 0.5 + random() * 1.3;
    const stick = new THREE.CylinderGeometry(0.012, 0.035, reach, 3, 1);
    stick.translate(0, reach / 2, 0);
    stick.rotateZ(-1.3 - random() * 0.5);
    stick.rotateY(heading);
    stick.translate(0, level, 0.1);
    stick.deleteAttribute("uv");
    shadeByHeight(THREE, stick, "#5d5148", "#5d5148", 0, 1);
    wood.push(stick);
  }
  const cards = makeCards(THREE);
  for (let tuft = 0; tuft < options.tufts; tuft += 1) {
    const share = tuft / options.tufts;
    const bough = { heading: tuft * 2.4 + random(), height: 15.6 + share * 6.2, reach: (2.5 - 1.7 * share) * (0.6 + random() * 0.6), droop: 0.06 + random() * 0.2, light: 0.7 + share * 0.4, parts: 2 };
    addBough(cards, random, bough);
  }
  return { crown: cards.build(), trunk: joinGeometries(THREE, wood) };
}
