// Explore: where an orb comes to rest on things that a pond of Fishing has in or
// beside its water: the raft and dock boards, and the blocks of stone.
//
// Fishing never needs to know that, because nobody there can fly onto them. So
// the drawn meshes themselves are read once, from straight above, into a grid
// of heights. What is drawn and what holds you up are then always the same, for
// every pond, whatever its raft looks like.

// Where to look in each pond (metres; the shore is at z = 0 and the water in
// front of it is below that), and between which heights. A raft's chairs, floats
// and lamps are above `highest`: only its boards hold you.
const PLACES = {
  nessus: { box: { fromX: -8.6, toX: 8.7, fromZ: -8.2, toZ: 3 }, lowest: -0.2, highest: 0.15 },
  "throne-world": { box: { fromX: -8.6, toX: 8.7, fromZ: -8.2, toZ: 3 }, lowest: -0.2, highest: 0.15 },
  "sanctified-mind": { box: { fromX: -45, toX: 45, fromZ: -45, toZ: -2 }, lowest: -0.2, highest: 8 },
};

// The grid's cells, in metres. An orb is 0.6 m across.
const CELL = 0.2;
// Things that stand higher than this over an orb are a roof to it, not a floor.
const CLIMB = 1.1;
// A gap between two boards, narrower than an orb, still holds it: a cell with
// nothing in it is filled when at least this many of the eight round it aren't.
const NEIGHBOURS_LEAST = 5;
// Fewer triangles than this between two breaks for the page.
const TRIANGLES_AT_ONCE = 60000;

// Whether a mesh is something solid to stand on: no glass, mist, water, leaves
// or swarm of small things.
function isSolid(object) {
  if (object.isMesh !== true || object.isInstancedMesh === true || !object.visible) {
    return false;
  }
  return [object.material].flat().every((material) => {
    return material.transparent !== true && !(material.alphaTest > 0) && material.isShaderMaterial !== true;
  });
}

// Reads the solid things of a pond, whose own group is `root`. `rest` is awaited
// now and then, so that the page stays alive. Resolves to topAt(x, z, nearY): the
// height of the thing under a place, or null where there is none or it hangs over
// the asker. Resolves to null for a pond without such things.
export async function readSolidTops(THREE, pondId, root, rest) {
  if (PLACES[pondId] === undefined) {
    return null;
  }
  const { box, lowest, highest } = PLACES[pondId];
  const columns = Math.ceil((box.toX - box.fromX) / CELL);
  const rows = Math.ceil((box.toZ - box.fromZ) / CELL);
  const read = new Float32Array(columns * rows).fill(-Infinity);
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

  // Writes one triangle into every cell whose middle it covers.
  function addTriangle() {
    const [first, second, third] = corners;
    const span = (second.z - third.z) * (first.x - third.x) + (third.x - second.x) * (first.z - third.z);
    // Seen edge on.
    if (Math.abs(span) < 0.000001) {
      return;
    }
    const fromColumn = Math.max(0, Math.ceil((Math.min(first.x, second.x, third.x) - box.fromX) / CELL - 0.5));
    const toColumn = Math.min(columns - 1, Math.floor((Math.max(first.x, second.x, third.x) - box.fromX) / CELL - 0.5));
    const fromRow = Math.max(0, Math.ceil((Math.min(first.z, second.z, third.z) - box.fromZ) / CELL - 0.5));
    const toRow = Math.min(rows - 1, Math.floor((Math.max(first.z, second.z, third.z) - box.fromZ) / CELL - 0.5));
    for (let row = fromRow; row <= toRow; row += 1) {
      const alongZ = box.fromZ + (row + 0.5) * CELL - third.z;
      for (let column = fromColumn; column <= toColumn; column += 1) {
        const alongX = box.fromX + (column + 0.5) * CELL - third.x;
        const firstShare = ((second.z - third.z) * alongX + (third.x - second.x) * alongZ) / span;
        const secondShare = ((third.z - first.z) * alongX + (first.x - third.x) * alongZ) / span;
        if (firstShare < 0 || secondShare < 0 || firstShare + secondShare > 1) {
          continue;
        }
        const height = firstShare * first.y + secondShare * second.y + (1 - firstShare - secondShare) * third.y;
        const cell = row * columns + column;
        if (height >= lowest && height <= highest && height > read[cell]) {
          read[cell] = height;
        }
      }
    }
  }

  const meshes = [];
  const bounds = new THREE.Box3();
  root.updateMatrixWorld(true);
  root.traverse((object) => {
    if (!isSolid(object)) {
      return;
    }
    bounds.setFromObject(object);
    const isInside = bounds.max.x > box.fromX && bounds.min.x < box.toX && bounds.max.z > box.fromZ && bounds.min.z < box.toZ;
    if (isInside && bounds.max.y >= lowest && bounds.min.y <= highest) {
      meshes.push(object);
    }
  });
  let sinceBreak = 0;
  for (const mesh of meshes) {
    const positions = mesh.geometry.getAttribute("position");
    const index = mesh.geometry.getIndex();
    let cornerCount = positions.count;
    if (index !== null) {
      cornerCount = index.count;
    }
    for (let start = 0; start + 2 < cornerCount; start += 3) {
      for (let step = 0; step < 3; step += 1) {
        let vertex = start + step;
        if (index !== null) {
          vertex = index.getX(start + step);
        }
        corners[step].fromBufferAttribute(positions, vertex).applyMatrix4(mesh.matrixWorld);
      }
      addTriangle();
      sinceBreak += 1;
      if (sinceBreak >= TRIANGLES_AT_ONCE) {
        sinceBreak = 0;
        await rest();
      }
    }
  }
  const tops = closeGaps(read, columns, rows);

  return function topAt(pointX, pointZ, nearY) {
    const column = Math.floor((pointX - box.fromX) / CELL);
    const row = Math.floor((pointZ - box.fromZ) / CELL);
    if (column < 0 || row < 0 || column >= columns || row >= rows) {
      return null;
    }
    const top = tops[row * columns + column];
    if (top === -Infinity || (Number.isFinite(nearY) && top > nearY + CLIMB)) {
      return null;
    }
    return top;
  };
}

// A copy of the grid with its narrow gaps closed (see NEIGHBOURS_LEAST).
function closeGaps(read, columns, rows) {
  const tops = read.slice();
  for (let row = 1; row < rows - 1; row += 1) {
    for (let column = 1; column < columns - 1; column += 1) {
      const cell = row * columns + column;
      if (read[cell] !== -Infinity) {
        continue;
      }
      let count = 0;
      let total = 0;
      for (let down = -1; down <= 1; down += 1) {
        for (let across = -1; across <= 1; across += 1) {
          const height = read[cell + down * columns + across];
          if (height !== -Infinity) {
            count += 1;
            total += height;
          }
        }
      }
      if (count >= NEIGHBOURS_LEAST) {
        tops[cell] = total / count;
      }
    }
  }
  return tops;
}
