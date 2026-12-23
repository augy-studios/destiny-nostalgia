// Warpriest: the shapes that were modelled in clay beforehand: the Warpriest's bones and gun, and the broken rocks of his hall.
// Modelling them takes seconds, so scripts/bake-warpriest.mjs did it once and wrote the skins into one file for each
// quality, images/warpriest/clay-1-*.bin. This reads them.
//
// A file starts with the length of its list, in four bytes, and then the list itself as JSON. One entry a shape:
//   name             what it is called
//   places, faces    how many of each it has
//   low, high        the corners of the box its places lie in
//   mostTone, mostWear   the largest of those numbers
//   isEven           true when only its +x half is there, and the other half is its mirror image
//   onCut            places closer than this to x 0 lie on the line between the two halves
//   crease           faces that meet at a sharper angle than this (as a cosine) have a hard edge between them
//   picture          how the painted surface lies on it: { tile } or { low, high, cell, front }, see below
// Then come the numbers of all shapes, lowest byte first. For each shape: its places (three times two bytes each, as shares of
// its box), its faces (three times two bytes each, the numbers of three places), and a byte for the tone and one for the wear of
// each place.

import { clamp } from "./warpriest-scene-paint.js";

// The files outlive an update of the site (see JOURNEY_FILES in sw.js), so they get the next number here, in sw.js and in the
// script whenever they change.
const CLAY_VERSION = 1;
// The largest number that two bytes hold.
const MOST = 65535;

// The address of the file for "high", "medium" or "low".
export function clayAddress(quality) {
  return `/images/warpriest/clay-${CLAY_VERSION}-${quality}.bin`;
}

// Loads the shapes for "high", "medium" or "low". Fails when the file can't be had, and then there is no room to show.
// Returns a function that makes one of them by its name, as often as it is wanted.
export async function loadClay(THREE, quality) {
  const response = await fetch(clayAddress(quality));
  if (!response.ok) {
    throw new Error("the shapes of the room could not be loaded: " + response.status);
  }
  return readClay(THREE, await response.arrayBuffer());
}

// The same from the bytes of a file.
export function readClay(THREE, buffer) {
  const view = new DataView(buffer);
  const listLength = view.getUint32(0, true);
  const list = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, listLength)));
  const skins = new Map();
  let start = 4 + listLength;
  for (const entry of list) {
    skins.set(entry.name, { entry, start });
    start += entry.places * 8 + entry.faces * 6;
  }

  return function makeShape(name) {
    if (!skins.has(name)) {
      throw new Error("there is no shape called " + name);
    }
    const { entry, start: from } = skins.get(name);
    const places = new Float32Array(entry.places * 3);
    for (let index = 0; index < places.length; index += 1) {
      const axis = index % 3;
      places[index] = entry.low[axis] + (view.getUint16(from + index * 2, true) / MOST) * (entry.high[axis] - entry.low[axis]);
    }
    const facesFrom = from + places.length * 2;
    const faces = new Uint16Array(entry.faces * 3);
    for (let index = 0; index < faces.length; index += 1) {
      faces[index] = view.getUint16(facesFrom + index * 2, true);
    }
    const tonesFrom = facesFrom + faces.length * 2;
    const tones = new Uint8Array(buffer, tonesFrom, entry.places);
    const wear = new Uint8Array(buffer, tonesFrom + entry.places, entry.places);
    return layOut(THREE, entry, { places, faces, tones, wear });
  };
}

// Turns one skin into a shape that can be drawn: works out which way each corner looks and where it lies in the painted
// surface, and adds the mirror image. Carries userData.tones and userData.wear, one number for each corner.
function layOut(THREE, entry, { places, faces, tones, wear }) {
  const { isEven, onCut, crease } = entry;
  const total = faces.length / 3;
  // The side each face looks to, as long as twice its area, and all the faces round each place, one after the other.
  const sides = new Float32Array(faces.length);
  const lengths = new Float32Array(total);
  const firstOf = new Uint32Array(entry.places + 1);
  for (let face = 0; face < total; face += 1) {
    const at = face * 3;
    const [first, second, third] = [faces[at] * 3, faces[at + 1] * 3, faces[at + 2] * 3];
    const wideX = places[second] - places[first];
    const wideY = places[second + 1] - places[first + 1];
    const wideZ = places[second + 2] - places[first + 2];
    const longX = places[third] - places[first];
    const longY = places[third + 1] - places[first + 1];
    const longZ = places[third + 2] - places[first + 2];
    sides[at] = wideY * longZ - wideZ * longY;
    sides[at + 1] = wideZ * longX - wideX * longZ;
    sides[at + 2] = wideX * longY - wideY * longX;
    lengths[face] = Math.max(0.0000000001, Math.sqrt(sides[at] ** 2 + sides[at + 1] ** 2 + sides[at + 2] ** 2));
    for (let index = 0; index < 3; index += 1) {
      firstOf[faces[at + index] + 1] += 1;
    }
  }
  for (let place = 0; place < entry.places; place += 1) {
    firstOf[place + 1] += firstOf[place];
  }
  const filled = firstOf.slice();
  const facesRound = new Uint16Array(faces.length);
  for (let index = 0; index < faces.length; index += 1) {
    facesRound[filled[faces[index]]] = Math.floor(index / 3);
    filled[faces[index]] += 1;
  }

  let copies = 1;
  if (isEven) {
    copies = 2;
  }
  const placed = new Float32Array(faces.length * 3 * copies);
  const normals = new Float32Array(faces.length * 3 * copies);
  const maps = new Float32Array(faces.length * 2 * copies);
  const shapeTones = new Float32Array(faces.length * copies);
  const shapeWear = new Float32Array(faces.length * copies);
  let lay = layMetres;
  if (entry.picture.tile === undefined) {
    lay = layPicture;
  }
  for (let index = 0; index < faces.length; index += 1) {
    const face = Math.floor(index / 3);
    const start = face * 3;
    const corner = faces[index];
    const isMiddle = isEven && places[corner * 3] < onCut;
    // A corner looks the way the faces round it do, but for those across a hard edge.
    let facingX = 0;
    let facingY = 0;
    let facingZ = 0;
    for (let near = firstOf[corner]; near < firstOf[corner + 1]; near += 1) {
      const other = facesRound[near];
      const nextX = sides[other * 3];
      const nextY = sides[other * 3 + 1];
      const nextZ = sides[other * 3 + 2];
      const limit = crease * lengths[face] * lengths[other];
      const level = sides[start + 1] * nextY + sides[start + 2] * nextZ;
      if (sides[start] * nextX + level > limit) {
        facingX += nextX;
        facingY += nextY;
        facingZ += nextZ;
      }
      // The mirror image of that face meets it here as well.
      if (isMiddle && level - sides[start] * nextX > limit) {
        facingX -= nextX;
        facingY += nextY;
        facingZ += nextZ;
      }
    }
    const length = Math.max(0.0000000001, Math.sqrt(facingX * facingX + facingY * facingY + facingZ * facingZ));
    for (let copy = 0; copy < copies; copy += 1) {
      const turned = 1 - copy * 2;
      // The mirror image runs the other way round, so that it still faces outwards.
      let target = index;
      if (copy === 1) {
        target = faces.length + start + (2 - (index - start));
      }
      placed[target * 3] = places[corner * 3] * turned;
      placed[target * 3 + 1] = places[corner * 3 + 1];
      placed[target * 3 + 2] = places[corner * 3 + 2];
      normals[target * 3] = (facingX / length) * turned;
      normals[target * 3 + 1] = facingY / length;
      normals[target * 3 + 2] = facingZ / length;
      const [across, up] = lay(entry.picture, placed[target * 3], placed[target * 3 + 1], placed[target * 3 + 2], sides[start] * turned, sides[start + 1], sides[start + 2]);
      maps[target * 2] = across;
      maps[target * 2 + 1] = up;
      shapeTones[target] = (tones[corner] / 255) * entry.mostTone;
      shapeWear[target] = (wear[corner] / 255) * entry.mostWear;
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.BufferAttribute(placed, 3));
  shape.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  shape.setAttribute("uv", new THREE.BufferAttribute(maps, 2));
  shape.userData.tones = shapeTones;
  shape.userData.wear = shapeWear;
  return shape;
}

// The texture place of a corner at x, y, z of a face that looks towards sideX, sideY, sideZ, for rock, whose picture repeats:
// one of it covers `tile` metres.
function layMetres({ tile }, x, y, z, sideX, sideY, sideZ) {
  const wide = Math.abs(sideX);
  const tall = Math.abs(sideY);
  const deep = Math.abs(sideZ);
  if (tall > wide * 1.4 && tall > deep * 1.4) {
    return [x / tile, z / tile];
  }
  if (wide > deep) {
    return [z / tile + 0.37, y / tile];
  }
  return [x / tile, y / tile];
}

// The same for a picture that is laid on straight from the front, the side or above, whichever the face looks at most.
// `cell` is the part of the picture to use, [left, bottom, right, top], `low` and `high` are the corners of the shape's box, and
// `front` is another part for the faces that look towards +z, stretched over the whole box, or null.
function layPicture({ low, high, cell, front }, x, y, z, sideX, sideY, sideZ) {
  const longest = Math.max(high[0] - low[0], high[1] - low[1], high[2] - low[2]);
  const wide = Math.abs(sideX);
  const tall = Math.abs(sideY);
  const deep = Math.abs(sideZ);
  let part = cell;
  let across = (x - low[0]) / longest;
  let up = (y - low[1]) / longest;
  if (deep >= wide && deep >= tall) {
    if (front !== null && sideZ > 0) {
      part = front;
      across = (x - low[0]) / (high[0] - low[0]);
      up = (y - low[1]) / (high[1] - low[1]);
    }
  } else if (wide >= tall) {
    across = (z - low[2]) / longest;
  } else {
    up = (z - low[2]) / longest;
  }
  return [part[0] + (part[2] - part[0]) * (0.02 + clamp(across, 0, 1) * 0.96), part[1] + (part[3] - part[1]) * (0.02 + clamp(up, 0, 1) * 0.96)];
}
