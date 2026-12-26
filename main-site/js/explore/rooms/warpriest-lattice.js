// Explore: the round lattices in the floors of the Basilica: dark metal bars like
// a wheel, over light from below in the sword rooms and over nothing in the caves.
// From the middle out: a white hub, thin wedges, one thick ring, broad wedges cut
// by pairs of bars, and outer rings with short cross bars, some of them broken.

// Adds one to the batches. `centre` is the middle of its upper side, `radius` its
// size, `metal` the colour of its bars, `light` that of what shines below, or null.
export function addWheel(builder, centre, radius, { metal, light, shine = 0 }) {
  const { batch, amount, random, THREE } = builder;
  const trim = batch("trim");
  const [x, y, z] = centre;
  const size = radius / 4;

  // A flat ring with upright sides, which costs far less than a round hoop.
  function ring(inner, outer, high, colour) {
    const sides = amount(56, 40, 26);
    const places = [];
    const maps = [];
    const indices = [];
    [[inner, high - 0.12], [inner, high], [outer, high], [outer, high - 0.12]].forEach(([reach, up], row) => {
      for (let side = 0; side <= sides; side += 1) {
        const angle = (side / sides) * Math.PI * 2;
        places.push(Math.cos(angle) * reach, up, Math.sin(angle) * reach);
        maps.push((side / sides) * outer * 1.5, 0.26 + row * 0.07);
        if (row < 3 && side < sides) {
          const corner = row * (sides + 1) + side;
          indices.push(corner, corner + 1, corner + sides + 1, corner + 1, corner + sides + 2, corner + sides + 1);
        }
      }
    });
    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position", new THREE.BufferAttribute(new Float32Array(places), 3));
    shape.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(maps), 2));
    shape.setIndex(indices);
    const flat = shape.toNonIndexed();
    flat.computeVertexNormals();
    trim.add(flat, { at: centre, colour, keepsMap: true, worn: 0.3, shine });
  }
  // A bar that lies from one place to another, both given as distance and angle.
  function spoke(from, to, angle, thick, high = -0.05) {
    const long = (to - from) * size;
    const middle = ((from + to) / 2) * size;
    trim.box(long, 0.1, thick * size, { at: [x + Math.cos(angle) * middle, y + high, z + Math.sin(angle) * middle], turn: [0, -angle, 0], colour: metal, strip: "lips", shine });
  }

  if (light !== null) {
    const bright = new THREE.RingGeometry(0.02, radius, 40, 5);
    const place = bright.attributes.position;
    const tones = [];
    for (let index = 0; index < place.count; index += 1) {
      const share = Math.hypot(place.getX(index), place.getY(index)) / radius;
      tones.push(0.16 + 2.3 * Math.max(0, 1 - share * 1.12) ** 1.6);
    }
    bright.userData.tones = tones;
    batch("shine").add(bright, { at: [x, y - 0.26, z], turn: [-Math.PI / 2, 0, 0], colour: light, worn: 0.3 });
    batch("shine").add(new THREE.CircleGeometry(0.4 * size, 20), { at: [x, y - 0.015, z], turn: [-Math.PI / 2, 0, 0], colour: 0xffffff, worn: 0 });
  }
  ring(0.4 * size, 0.47 * size, -0.01, metal);
  ring(1.12 * size, 1.4 * size, 0.03, metal);
  for (const [inner, outer] of [[2.56, 2.66], [3.08, 3.16], [3.58, 3.68], [3.9, 4.02]]) {
    ring(inner * size, outer * size, 0, metal);
  }
  for (let index = 0; index < 24; index += 1) {
    spoke(0.45, 1.14, (index / 24) * Math.PI * 2, 0.045);
  }
  // Pairs of bars, and a thin one between them.
  for (let index = 0; index < 12; index += 1) {
    const angle = (index / 12) * Math.PI * 2;
    spoke(1.36, 3.94, angle - 0.055, 0.075);
    spoke(1.36, 3.94, angle + 0.055, 0.075);
    if (random() > 0.18) {
      spoke(1.36, 2.6, angle + Math.PI / 12, 0.06);
    }
  }
  const crosses = amount(60, 36, 24);
  for (let index = 0; index < crosses; index += 1) {
    const angle = ((index + 0.5) / crosses) * Math.PI * 2;
    if (random() > 0.14) {
      spoke(2.62, 3.12, angle, 0.05, -0.06);
    }
    if (random() > 0.14) {
      spoke(3.64, 3.94, angle + 0.04, 0.05, -0.06);
    }
  }
}
