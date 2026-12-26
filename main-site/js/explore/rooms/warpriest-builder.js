// Explore: how the halls round the Warpriest's are put together: carved bars
// that bend, great leaning blades, fluted walls, rocks, sand and small growth.
// The toolbox underneath is the game's own, js/play/warpriest-scene-kit.js.
import { makeRandom } from "../../play/warpriest-scene-paint.js";
import { boulderCuts, chisel, cutThrough, layerCuts, splinterCuts } from "../../play/warpriest-scene-shapes.js";
import { TRIM_STRIPS } from "../../play/warpriest-scene-surfaces.js";

// How many metres one of each picture covers.
const TILES = { rock: 5, slate: 5, flagstone: 7, plaster: 7, trim: 3.4, bone: 4, shine: 1 };
// Weak devices get by with fewer pictures, and so with fewer drawings.
const FOR_LOW = { slate: "rock", plaster: "flagstone" };

function minus(first, second) {
  return [first[0] - second[0], first[1] - second[1], first[2] - second[2]];
}
function crossOf(first, second) {
  return [first[1] * second[2] - first[2] * second[1], first[2] * second[0] - first[0] * second[2], first[0] * second[1] - first[1] * second[0]];
}
function dotOf(first, second) {
  return first[0] * second[0] + first[1] * second[1] + first[2] * second[2];
}
function unitOf(way) {
  const length = Math.max(0.000001, Math.hypot(...way));
  return [way[0] / length, way[1] / length, way[2] / length];
}

// Points between two others, with how wide and deep the bar is there.
function blend(first, second, share) {
  const point = [0, 1, 2].map((axis) => { return first.point[axis] + (second.point[axis] - first.point[axis]) * share; });
  return { point, wide: first.wide + (second.wide - first.wide) * share, deep: first.deep + (second.deep - first.deep) * share };
}

// The same bar with its bends worn round: every sharp bend goes over `steps`
// points instead of one, and long straight parts are never quite straight.
// `random` may be null for bars without that. Gives { points, wide, deep }.
export function soften(points, wide, deep, steps, random) {
  function at(value, index) {
    if (Array.isArray(value)) {
      return value[index];
    }
    return value;
  }
  const line = points.map((point, index) => { return { point, wide: at(wide, index), deep: at(deep, index) }; });
  const soft = [line[0]];
  for (let index = 1; index < line.length; index += 1) {
    const [before, here, after] = [line[index - 1], line[index], line[index + 1]];
    const from = soft[soft.length - 1];
    let ending = [here];
    if (after !== undefined) {
      const [come, go] = [minus(here.point, before.point), minus(after.point, here.point)];
      const [comeLong, goLong] = [Math.hypot(...come), Math.hypot(...go)];
      if (dotOf(unitOf(come), unitOf(go)) < 0.985 && steps > 1) {
        const reach = Math.min(comeLong * 0.3, goLong * 0.3, 0.2 + Math.max(here.wide, here.deep) * 0.55);
        const [first, last] = [blend(here, before, reach / comeLong), blend(here, after, reach / goLong)];
        ending = [];
        for (let step = 0; step < steps; step += 1) {
          const share = step / (steps - 1);
          ending.push(blend(blend(first, here, share), blend(here, last, share), share));
        }
      }
    }
    const long = Math.hypot(...minus(ending[0].point, from.point));
    if (random !== null && long > 5) {
      const parts = Math.min(3, Math.round(long / 4));
      for (let part = 1; part < parts; part += 1) {
        const middle = blend(from, ending[0], part / parts);
        const worn = 0.95 + random() * 0.08;
        soft.push({ point: middle.point.map((value) => { return value + (random() - 0.5) * 0.12; }), wide: middle.wide * worn, deep: middle.deep * worn });
      }
    }
    soft.push(...ending);
  }
  return { points: soft.map((one) => { return one.point; }), wide: soft.map((one) => { return one.wide; }), deep: soft.map((one) => { return one.deep; }) };
}

// A bar with four sides and cut corners along `points`. `aside` is the way its
// width lies; its depth lies across that. options:
//   wide, deep   half its width and depth, one number or one for each point
//   shift        [aside, out]: how far it lies beside the line, in the same way
//   strip        which strip of the trim it shows; without one, `tile` metres to
//                a picture
export function sweep(THREE, points, aside, options) {
  const { strip = null, tile = 6, shift = [0, 0], chamfer = 0.16 } = options;
  function at(value, index) {
    if (Array.isArray(value)) {
      return value[index];
    }
    return value;
  }
  let along = 0;
  const rings = points.map((point, index) => {
    const before = points[Math.max(0, index - 1)];
    const after = points[Math.min(points.length - 1, index + 1)];
    if (index > 0) {
      along += Math.hypot(...minus(point, before));
    }
    const course = unitOf(minus(after, before));
    const lean = dotOf(aside, course);
    const across = unitOf([aside[0] - course[0] * lean, aside[1] - course[1] * lean, aside[2] - course[2] * lean]);
    const out = crossOf(course, across);
    const wide = at(options.wide, index);
    const deep = at(options.deep, index);
    // How much it gets thinner on the way, which turns its sides a little.
    const span = Math.max(0.001, Math.hypot(...minus(after, before)));
    const [last, next] = [Math.max(0, index - 1), Math.min(points.length - 1, index + 1)];
    const slopes = [(at(options.wide, last) - at(options.wide, next)) / span, (at(options.deep, last) - at(options.deep, next)) / span];
    const cut = Math.min(wide, deep) * chamfer;
    const outline = [[wide, cut - deep], [wide, deep - cut], [wide - cut, deep], [cut - wide, deep], [-wide, deep - cut], [-wide, cut - deep], [cut - wide, -deep], [wide - cut, -deep]];
    return {
      along,
      wide,
      deep,
      // The way each of its four sides looks.
      sides: [[across, 1, slopes[0]], [out, 1, slopes[1]], [across, -1, slopes[0]], [out, -1, slopes[1]]].map(([way, sign, slope]) => {
        return unitOf([0, 1, 2].map((axis) => { return way[axis] * sign + course[axis] * slope; }));
      }),
      corners: outline.map(([right, up]) => {
        const sideways = right + at(shift[0], index);
        const outward = up + at(shift[1], index);
        return [0, 1, 2].map((axis) => {
          return point[axis] + across[axis] * sideways + out[axis] * outward;
        });
      }),
    };
  });
  const places = [];
  const maps = [];
  const facings = [];
  // The cut corners are worn, and so paler.
  const tones = [];
  let low = 0;
  let high = 0;
  if (strip !== null) {
    [low, high] = TRIM_STRIPS[strip];
  }
  for (let ring = 0; ring < rings.length - 1; ring += 1) {
    const [first, second] = [rings[ring], rings[ring + 1]];
    for (let corner = 0; corner < 8; corner += 1) {
      const next = (corner + 1) % 8;
      let span = first.deep * 2;
      if (corner % 4 === 2) {
        span = first.wide * 2;
      }
      let edges = [0, span / tile];
      let scale = tile;
      if (strip !== null) {
        edges = [low, high];
        scale = 4 * Math.min(2.4, Math.max(0.55, Math.max(first.wide, first.deep) * 2));
      }
      if (corner % 2 === 1) {
        // A cut corner shows a sliver of the same picture.
        edges = [edges[0], edges[0] + (edges[1] - edges[0]) * 0.12];
      }
      const start = first.along / scale + corner * 0.31;
      const end = second.along / scale + corner * 0.31;
      const tone = [1, 1.34][corner % 2];
      for (const [ringOf, which, across, up] of [
        [first, corner, start, edges[0]], [first, next, start, edges[1]], [second, next, end, edges[1]],
        [first, corner, start, edges[0]], [second, next, end, edges[1]], [second, corner, end, edges[0]],
      ]) {
        places.push(...ringOf.corners[which]);
        facings.push(...ringOf.sides[Math.floor(which / 2)]);
        maps.push(across, up);
        tones.push(tone);
      }
    }
  }
  for (const [ring, isEnd] of [[rings[0], false], [rings[rings.length - 1], true]]) {
    let endFacing = crossOf(ring.sides[1], ring.sides[0]);
    if (isEnd) {
      endFacing = crossOf(ring.sides[0], ring.sides[1]);
    }
    for (let corner = 1; corner < 7; corner += 1) {
      let order = [0, corner, corner + 1];
      if (!isEnd) {
        order = [0, corner + 1, corner];
      }
      for (const index of order) {
        places.push(...ring.corners[index]);
        facings.push(...endFacing);
        tones.push(1);
        maps.push(low + (index % 3) * 0.05, low + (index % 2) * 0.05);
      }
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.BufferAttribute(new Float32Array(places), 3));
  shape.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(maps), 2));
  shape.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(facings), 3));
  shape.userData.tones = tones;
  return shape;
}

// Keeps of a joined shape what the stone here needs. The kit's `shine` of a piece
// says how it has aged; the numbers are explained in warpriest-wear.js.
export function tidy(shape) {
  shape.setAttribute("kind", shape.attributes.shine);
  for (const unused of ["joint", "sway", "shine"]) {
    shape.deleteAttribute(unused);
  }
  return shape;
}

// Makes the builder of one hall. Everything it adds is joined into one drawing
// for each picture by finish().
export function createBuilder(kit, quality, seed) {
  const { THREE } = kit;
  const random = makeRandom(seed);
  const batches = {};

  function batch(wanted) {
    let name = wanted;
    if (quality === "low" && FOR_LOW[wanted] !== undefined) {
      name = FOR_LOW[wanted];
    }
    if (batches[name] === undefined) {
      batches[name] = kit.makeBatch(TILES[name]);
    }
    return batches[name];
  }

  // By quality: high, medium, low.
  function amount(high, medium, low) {
    return { high, medium, low }[quality];
  }

  function bar(name, points, aside, options) {
    const { colour, worn = 0.3, shine = 0 } = options;
    batch(name).add(sweep(THREE, points, aside, Object.assign({ tile: TILES[name] }, options)), { colour, worn, shine, keepsMap: true });
  }

  // A carved bar: a body of pale stone with a raised, written band along both edges
  // of its front.
  function carvedBar(straight, aside, { wide: allWide, deep: allDeep, colour, trimColour, band = 0.24, isBothSides = false, shine = 0 }) {
    let unevenness = random;
    if (quality !== "high") {
      unevenness = null;
    }
    const { points, wide, deep } = soften(straight, allWide, allDeep, amount(4, 2, 2), unevenness);
    function plus(value, more) {
      if (Array.isArray(value)) {
        return value.map((one) => { return one + more; });
      }
      return value + more;
    }
    function times(value, by) {
      if (Array.isArray(value)) {
        return value.map((one) => { return one * by; });
      }
      return value * by;
    }
    bar("plaster", points, aside, { wide, deep, colour, shine });
    const fronts = [1];
    if (isBothSides) {
      fronts.push(-1);
    }
    for (const front of fronts) {
      for (const edge of [-1, 1]) {
        const inner = times(plus(wide, -band * 0.7), edge);
        bar("trim", points, aside, { wide: band, deep: band * 0.55, shift: [inner, times(deep, front)], colour: trimColour, strip: "frieze" });
        if (quality !== "low") {
          const thin = times(plus(wide, -band * 2.6), edge);
          bar("trim", points, aside, { wide: band * 0.4, deep: band * 0.4, shift: [thin, times(deep, front)], colour: trimColour, strip: "lips" });
        }
      }
    }
  }

  // A tall thin blade that stands on `place` and faces along `turn`: straight on its
  // inner side, and sweeping out to a wide foot on the other (`outward` is 1 or -1).
  function blade(place, turn, { height, top, foot, outward, colour, shine = -1, sides = ["flutes", "pocked"], skin = "trim" }) {
    const [cosine, sine] = [Math.cos(turn), Math.sin(turn)];
    const aside = [cosine, 0, -sine];
    const points = [];
    const wide = [];
    const rows = 9;
    for (let row = 0; row <= rows; row += 1) {
      const share = row / rows;
      const width = top + (foot - top) * (1 - share) ** 2.6;
      const middle = (outward * width) / 2;
      points.push([place[0] + aside[0] * middle, place[1] + share * height, place[2] + aside[2] * middle]);
      wide.push(width / 2);
    }
    // Its top is cut off aslant.
    const last = points.length - 1;
    points.push([points[last][0] - aside[0] * outward * top * 0.42, points[last][1] + top * 0.95, points[last][2] - aside[2] * outward * top * 0.42]);
    wide.push(top * 0.06);
    if (skin !== "trim") {
      sides[0] = null;
    }
    bar(skin, points, aside, { wide, deep: 0.17, colour, strip: sides[0], chamfer: 0.3, shine });
    bar("trim", points, aside, { wide: 0.12, deep: 0.24, shift: [wide.map((half) => { return -outward * (half - 0.1); }), 0], colour, strip: sides[1], shine });
    bar("trim", points.slice(0, last), aside, { wide: 0.1, deep: 0.23, shift: [wide.slice(0, last).map((half) => { return outward * (half - 0.1); }), 0], colour, strip: "lips", shine });
  }

  // A row of narrow uprights of uneven height, like broken organ pipes.
  function pipes(from, to, count, [lowest, highest], colour, shine = -1) {
    const turn = Math.atan2(-(to[2] - from[2]), to[0] - from[0]);
    const step = Math.hypot(to[0] - from[0], to[2] - from[2]) / count;
    for (let index = 0; index < count; index += 1) {
      const share = (index + 0.5) / count;
      const height = lowest + (highest - lowest) * (0.25 * random() + 0.75 * share);
      const x = from[0] + (to[0] - from[0]) * share;
      const z = from[2] + (to[2] - from[2]) * share;
      batch("trim").box(step * 0.86, height, 0.34, { at: [x, from[1] + height / 2, z], turn: [0, turn, 0], colour, strip: ["pocked", "flutes", "frieze"][index % 3], shine });
    }
  }

  function rock(name, cuts, options) {
    batch(name).add(chisel(THREE, cuts, { bevel: options.bevel, random, tile: TILES[name], soft: 0, edgeTone: 1.4 }), Object.assign({ worn: 0.3, keepsMap: true, keepsLook: true }, options));
  }

  // A boulder, and an upright splinter.
  function boulder(place, size, colour, name = "slate", shine = 0) {
    rock(name, boulderCuts(random, size * 0.8, size * 1.3, size), { at: [place[0], place[1] - size * 0.08, place[2]], turn: [0, random() * 6, 0], colour, bevel: size * 0.03, shine });
  }
  function splinter(place, height, wide, colour, name = "slate", turn = [0, random() * 6, 0], shine = 0) {
    let bevel = 0.03;
    if (quality === "low") {
      bevel = 0;
    }
    rock(name, splinterCuts(random, height, wide, wide * 0.8), { at: place, turn, colour, bevel, shine });
  }

  // An upright slab with a broken top, for walls of stone and the outsides of the
  // halls. `turn` is the way its broad side looks.
  function slab(place, [wide, height, deep], turn, colour, { name = "rock", lean = 0, shine = 0 } = {}) {
    const cuts = layerCuts(random, [-wide / 2, 0, -deep / 2], [wide / 2, height, deep / 2], (random() - 0.5) * 1.6);
    cuts.push(cutThrough([wide * 0.3, height * 0.6, deep / 2], [0.3 + random() * 0.3, 0.1, 1]), cutThrough([-wide * 0.3, height * 0.5, deep / 2], [-0.3 - random() * 0.3, 0.08, 1]), cutThrough([0, 0, 0], [0, -1, 0]));
    rock(name, cuts, { at: place, turn: [lean, turn, 0, "YXZ"], colour, bevel: 0, shine });
  }

  // Small growth on the ground: shards of crystal, or blades of grass. `heightAt`
  // gives the ground, `isClear` where none may come up.
  function scatter(kind, count, spread, heightAt, colours, scale = 1) {
    for (let index = 0; index < count; index += 1) {
      const place = spread(random);
      if (place === null) {
        continue;
      }
      const [x, z] = place;
      const colour = colours[Math.floor(random() * colours.length)];
      const size = (0.5 + random() * 0.9) * scale;
      const lean = [(random() - 0.5) * 0.9, random() * 6, (random() - 0.5) * 0.9];
      if (kind === "crystal") {
        // They come up in bunches, the tallest in the middle.
        for (let shard = 0; shard < 5 && index + shard < count; shard += 1) {
          const angle = random() * 6.28;
          const out = shard * 0.075 * size;
          const tall = size * (0.44 - shard * 0.055);
          const [atX, atZ] = [x + Math.cos(angle) * out, z + Math.sin(angle) * out];
          batch("rock").add(new THREE.ConeGeometry(tall * 0.2, tall, 4, 1, true), { at: [atX, heightAt(atX, atZ) + tall * 0.36, atZ], turn: [Math.sin(angle) * out * 2.4, angle, -Math.cos(angle) * out * 2.4], colour, worn: 0.2 });
        }
        index += 4;
      } else {
        batch("rock").add(new THREE.ConeGeometry(0.018 * size, 0.7 * size, 3, 1, true), { at: [x, heightAt(x, z) + 0.3 * size, z], turn: [lean[0] * 0.5, lean[1], lean[2] * 0.5], colour, worn: 0.2 });
      }
    }
  }

  // A bunch of shards that shine, with a glow for makeGlows() of the stone.
  function brightShards(place, count, size, colour) {
    for (let index = 0; index < count; index += 1) {
      const angle = random() * 6.28;
      const out = random() * size * 0.55;
      const tall = size * (0.5 + random() * 0.7);
      batch("shine").add(new THREE.ConeGeometry(tall * 0.13, tall, 5, 1), {
        at: [place[0] + Math.cos(angle) * out, place[1] + tall * 0.42, place[2] + Math.sin(angle) * out], turn: [Math.sin(angle) * 0.35, angle, -Math.cos(angle) * 0.35], colour, worn: 0.25,
      });
    }
  }

  // The ground between x low to high and z low to high, as a net that follows
  // `heightAt`. `more`: isIn(x, z) tells which places it has at all, and isTurned
  // makes it a ceiling, which shows from below; kindAt(x, z) gives the kind of stone
  // at each place (see warpriest-wear.js), isGap(x, z) leaves out cells by their middle, and toneAt(x, z) how pale it is, 1 for as usual.
  function ground(name, [left, right, far, near], cell, heightAt, colour, more = {}) {
    const { isIn = null, isGap = null, isTurned = false, kindAt = null, toneAt = null } = more;
    // `cell` is one number, or [across, along].
    const [cellWide, cellLong] = [cell, cell].flat().slice(-2);
    const columns = Math.round((right - left) / cellWide);
    const rows = Math.round((near - far) / cellLong);
    const places = [];
    const maps = [];
    const indices = [];
    const kinds = [];
    const tones = [];
    for (let row = 0; row <= rows; row += 1) {
      for (let column = 0; column <= columns; column += 1) {
        const x = left + ((right - left) * column) / columns;
        const z = far + ((near - far) * row) / rows;
        places.push(x, heightAt(x, z), z);
        if (kindAt !== null) {
          // The kit turns the sign of these round.
          kinds.push(-kindAt(x, z));
        }
        if (toneAt !== null) {
          tones.push(toneAt(x, z));
        }
        maps.push(x / TILES[name], z / TILES[name]);
        const wide = (right - left) / columns;
        const long = (near - far) / rows;
        let isHere = isIn === null || (isIn(x, z) && isIn(x + wide, z) && isIn(x, z + wide) && isIn(x + wide, z + wide));
        if (isGap !== null && isGap(x + wide / 2, z + long / 2)) {
          isHere = false;
        }
        if (row < rows && column < columns && isHere) {
          const corner = row * (columns + 1) + column;
          const [first, second] = [corner + columns + 1, corner + 1];
          if (isTurned) {
            indices.push(corner, second, first, second, first + 1, first);
          } else {
            indices.push(corner, first, second, second, first, first + 1);
          }
        }
      }
    }
    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position", new THREE.BufferAttribute(new Float32Array(places), 3));
    shape.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(maps), 2));
    shape.setIndex(indices);
    shape.computeVertexNormals();
    if (kindAt !== null) {
      shape.userData.wear = kinds;
    }
    if (toneAt !== null) {
      shape.userData.tones = tones;
    }
    batch(name).add(shape, { colour, worn: 0.35, keepsMap: true });
  }

  // The same ground, but three times as fine in the piece [left, right, far, near] of it.
  // That fills a gap of whole cells, and its edges lie on the straight edges of the cells
  // round it, so nothing shows between them.
  function groundWithPiece(name, area, cell, heightAt, colour, wantedPiece, more = {}) {
    const wide = (area[1] - area[0]) / Math.round((area[1] - area[0]) / cell);
    const long = (area[3] - area[2]) / Math.round((area[3] - area[2]) / cell);
    const left = area[0] + Math.floor((wantedPiece[0] - area[0]) / wide) * wide;
    const right = area[0] + Math.ceil((wantedPiece[1] - area[0]) / wide) * wide;
    const far = area[2] + Math.floor((wantedPiece[2] - area[2]) / long) * long;
    const near = area[2] + Math.ceil((wantedPiece[3] - area[2]) / long) * long;
    // The far edge of the piece may be the edge of the whole ground.
    const hasFarEdge = far > area[2] + 0.01;
    function isHere(x, z) {
      return more.isIn === undefined || more.isIn(x, z);
    }
    function pieceHeight(x, z) {
      if (Math.abs(z - near) < 0.01 || (hasFarEdge && Math.abs(z - far) < 0.01)) {
        const start = left + Math.floor((x - left) / wide + 0.001) * wide;
        return heightAt(start, z) + (heightAt(start + wide, z) - heightAt(start, z)) * ((x - start) / wide);
      }
      if (Math.abs(x - left) < 0.01 || Math.abs(x - right) < 0.01) {
        const start = area[2] + Math.floor((z - area[2]) / long + 0.001) * long;
        return heightAt(x, start) + (heightAt(x, start + long) - heightAt(x, start)) * ((z - start) / long);
      }
      return heightAt(x, z);
    }
    // A cell of the wide net is left out when its middle lies in the piece.
    function isGap(x, z) {
      return x > left && x < right && z > far && z < near;
    }
    ground(name, area, cell, heightAt, colour, Object.assign({}, more, { isIn: isHere, isGap }));
    ground(name, [left, right, far, near], [wide / 3, long / 3], pieceHeight, colour, Object.assign({}, more, { isIn: null }));
  }

  // A bent skin of stone, `columns` by `rows` cells wide. `placeAt(across, along)`, both
  // 0 to 1, gives each of its points as [x, y, z]. It shows on the side where `eye`
  // is. `toneAt(across, along)` may make it paler or darker.
  function net(name, columns, rows, placeAt, eye, { colour, shine = 0, worn = 0.35, toneAt = null }) {
    const points = [];
    const tones = [];
    for (let row = 0; row <= rows; row += 1) {
      for (let column = 0; column <= columns; column += 1) {
        points.push(placeAt(column / columns, row / rows));
        if (toneAt !== null) {
          tones.push(toneAt(column / columns, row / rows));
        }
      }
    }
    function pointOf(column, row) {
      return points[row * (columns + 1) + column];
    }
    // The picture lies along the net, stretched as its middle lines are long.
    const [acrossAt, alongAt] = [[0], [0]];
    const [middleRow, middleColumn] = [Math.floor(rows / 2), Math.floor(columns / 2)];
    for (let column = 1; column <= columns; column += 1) {
      acrossAt.push(acrossAt[column - 1] + Math.hypot(...minus(pointOf(column, middleRow), pointOf(column - 1, middleRow))));
    }
    for (let row = 1; row <= rows; row += 1) {
      alongAt.push(alongAt[row - 1] + Math.hypot(...minus(pointOf(middleColumn, row), pointOf(middleColumn, row - 1))));
    }
    const maps = [];
    const indices = [];
    let facing = 0;
    for (let row = 0; row <= rows; row += 1) {
      for (let column = 0; column <= columns; column += 1) {
        maps.push(acrossAt[column] / TILES[name], alongAt[row] / TILES[name]);
        if (row < rows && column < columns) {
          const corner = row * (columns + 1) + column;
          indices.push(corner, corner + columns + 1, corner + 1, corner + 1, corner + columns + 1, corner + columns + 2);
          const here = pointOf(column, row);
          facing += dotOf(crossOf(minus(pointOf(column, row + 1), here), minus(pointOf(column + 1, row), here)), minus(eye, here));
        }
      }
    }
    if (facing < 0) {
      for (let index = 0; index < indices.length; index += 3) {
        [indices[index + 1], indices[index + 2]] = [indices[index + 2], indices[index + 1]];
      }
    }
    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position", new THREE.BufferAttribute(new Float32Array(points.flat()), 3));
    shape.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(maps), 2));
    shape.setIndex(indices);
    shape.computeVertexNormals();
    if (toneAt !== null) {
      shape.userData.tones = tones;
    }
    batch(name).add(shape, { colour, worn, shine, keepsMap: true });
  }

  // A shut doorway with round corners: a dark hollow with frames round it, each a
  // little larger and further out than the last. `place` is the middle of its foot.
  function doorway(place, turn, [wide, tall], frames, colours) {
    const way = [Math.sin(turn), Math.cos(turn)];
    const round = wide * 0.24;
    const corners = amount(5, 3, 2);
    // The outline of a doorway that is `more` metres larger, from its left foot to its right one.
    function outline(more) {
      const [half, top, bend] = [wide / 2 + more, tall + more, round + more];
      const line = [[-half, 0]];
      for (let step = 0; step <= corners; step += 1) {
        const angle = (step / corners) * Math.PI * 0.5;
        line.push([-half + bend - Math.cos(angle) * bend, top - bend + Math.sin(angle) * bend]);
      }
      for (let step = corners; step >= 0; step -= 1) {
        const angle = (step / corners) * Math.PI * 0.5;
        line.push([half - bend + Math.cos(angle) * bend, top - bend + Math.sin(angle) * bend]);
      }
      line.push([half, 0]);
      return line;
    }
    const hollow = new THREE.Shape(outline(0.05).map(([x, y]) => { return new THREE.Vector2(x, y); }));
    batch("plaster").add(new THREE.ExtrudeGeometry(hollow, { depth: 0.02, bevelEnabled: false }), { at: [place[0] + way[0] * 0.03, place[1], place[2] + way[1] * 0.03], turn: [0, turn, 0], colour: colours.hollow });
    for (let frame = 0; frame < frames; frame += 1) {
      const line = outline(0.16 + frame * 0.4);
      const out = 0.1 + frame * 0.13;
      const points = line.map(([x, y]) => {
        return [place[0] + x * way[1] + way[0] * out, place[1] + y, place[2] - x * way[0] + way[1] * out];
      });
      bar("trim", points, [way[0], 0, way[1]], { wide: 0.16 + frame * 0.07, deep: 0.17, colour: colours.frame, strip: ["lips", "frieze"][frame % 2], shine: colours.shine });
    }
  }

  // Joins everything and adds it to `group`, with the materials of `stone`
  // (warpriest-stone.js).
  function finish(group, stone) {
    for (const [name, one] of Object.entries(batches)) {
      let material = stone.shine;
      if (name !== "shine") {
        material = stone.stone(name);
      }
      const shape = tidy(one.join());
      const mesh = new THREE.Mesh(shape, material);
      mesh.name = name;
      mesh.userData.stopsLight = name !== "shine";
      group.add(mesh);
    }
  }

  return { THREE, random, batch, amount, bar, carvedBar, blade, pipes, rock, boulder, splinter, slab, scatter, brightShards, ground, groundWithPiece, net, doorway, finish };
}
