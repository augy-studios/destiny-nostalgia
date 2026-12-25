// Explore, The Chambers: makes what the scene keeps on the graphics card
// smaller without changing how it looks. Depth pictures need one number for
// each point, not four, and slants and tints don't need whole floats.

// What Three.js calls RedFormat, which the site's small build leaves out.
const RED_FORMAT = 1028;
// Numbers that are stored as half floats: enough for tints and for places on a block.
const HALVES = ["aTint", "aFace"];

// A square picture that holds nothing but depth. `size` is its width in points.
export function createDepthPicture(THREE, size) {
  return new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, format: RED_FORMAT });
}

// Turns a list of floats into half floats: a sign, 5 bits of size, 10 of value.
// Too small becomes 0 and too large the largest there is.
function halvesOf(list) {
  const bits = new Uint32Array(list.buffer, list.byteOffset, list.length);
  const halves = new Uint16Array(list.length);
  for (let index = 0; index < list.length; index += 1) {
    const sign = (bits[index] >>> 16) & 0x8000;
    const size = ((bits[index] >>> 23) & 0xff) - 112;
    if (size >= 31) {
      halves[index] = sign | 0x7bff;
    } else if (size > 0) {
      // Adding half a step rounds instead of cutting off.
      halves[index] = sign | Math.min(0x7bff, ((size << 23) + (bits[index] & 0x7fffff) + 0x1000) >>> 13);
    }
  }
  return halves;
}

// Slants as whole numbers up to 127. The fourth one only fills the gap,
// because graphics cards like steps of four bytes.
function packNormals(THREE, list) {
  const count = list.length / 3;
  const packed = new Int8Array(count * 4);
  for (let index = 0; index < count; index += 1) {
    for (let axis = 0; axis < 3; axis += 1) {
      packed[index * 4 + axis] = Math.round(Math.max(-1, Math.min(1, list[index * 3 + axis])) * 127);
    }
  }
  return new THREE.BufferAttribute(packed, 4, true);
}

// Packs every still solid thing in `group`. It must come last: whatever
// reads the lists afterwards would find the packed numbers.
export function packShapes(THREE, group) {
  const done = new Set();
  group.traverse((thing) => {
    if (thing.isMesh !== true || done.has(thing.geometry) || thing.geometry.getAttribute("aTint") === undefined) {
      return;
    }
    const { geometry } = thing;
    done.add(geometry);
    // The shadows have drawn it already: frees the big lists on the graphics card.
    geometry.dispose();
    const normal = geometry.getAttribute("normal");
    if (normal !== undefined && normal.array instanceof Float32Array) {
      geometry.setAttribute("normal", packNormals(THREE, normal.array));
    }
    for (const name of HALVES) {
      const attribute = geometry.getAttribute(name);
      if (attribute !== undefined && attribute.array instanceof Float32Array && attribute.isInstancedBufferAttribute !== true) {
        const packed = new THREE.BufferAttribute(halvesOf(attribute.array), attribute.itemSize);
        // This is how Three.js tells half floats from whole numbers.
        packed.isFloat16BufferAttribute = true;
        geometry.setAttribute(name, packed);
      }
    }
  });
}
