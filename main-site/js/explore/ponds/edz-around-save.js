// Explore: saves work on The Outskirts where nobody looks. The pond was made for
// somebody on its shore, with its finest ground, water and reeds everywhere at
// once. A flyer is only ever close to a part of it, so:
//
//   ground and water   are drawn in blocks, each as coarse as its distance and
//                      its own bumps allow, without gaps between the blocks
//                      Blocks well outside the view aren't drawn
//   reeds and grass    grow thinner and broader the further off they are
//   small things       aren't drawn at all once they are smaller than a dot
//
// Fishing's own files and pictures stay as they are: only this copy of the pond
// changes, and only what one can't see from where one is.

// How many cells of a grid lie along each side of a block, and the steps in
// which a block may be drawn: 1 is every cell, 8 is the whole block as one.
const BLOCK = 8;
const STEPS = [1, 2, 4, 8];
// The eye has to move this far before anything is worked out again (metres).
const MOVE_LEAST = 3;
// So does the way it looks (radians). What lies up to VIEW_MARGIN outside the
// view is drawn all the same, so that nothing is missing in between.
const TURN_LEAST = 0.18;
const VIEW_MARGIN = 0.3;
// A bump may be lost once it is smaller than this share of its distance: about
// one line of the picture.
const BUMP_SHARE = 0.003;
// A cell may be this share of its distance long.
const CELL_SHARE = 0.05;
// The bed of the lake shows only through the water's edge: from this height down
// (metres) its bumps may be lost much sooner.
const BED_HEIGHT = -0.75;
const BED_BUMP_SHARE = 0.03;
// Things smaller than this share of their distance aren't drawn.
const DOT_SHARE = 0.009;

// What the eye sees: { position, direction (the way it looks, one metre long),
// reach (radians from there to a corner of the picture, and a margin) }.
function makeView(THREE) {
  return { position: new THREE.Vector3(), direction: new THREE.Vector3(0, 0, -1), reach: Math.PI };
}

// True for a ball that may be in the picture.
function isInView(view, pointX, pointY, pointZ, radius) {
  const offX = pointX - view.position.x;
  const offY = pointY - view.position.y;
  const offZ = pointZ - view.position.z;
  const away = Math.hypot(offX, offY, offZ);
  if (away <= radius * 1.05) {
    return true;
  }
  const facing = (offX * view.direction.x + offY * view.direction.y + offZ * view.direction.z) / away;
  return Math.acos(Math.min(1, Math.max(-1, facing))) - Math.asin(radius / away) < view.reach;
}

// Reads how a grid was laid out from its corners: { columns, rows } in cells, or
// null where it isn't a grid.
function gridOf(geometry) {
  const places = geometry.getAttribute("position");
  let columns = 1;
  while (columns < places.count && Math.abs(places.getZ(columns) - places.getZ(0)) < 0.0001) {
    columns += 1;
  }
  const rows = places.count / columns;
  if (columns < 3 || rows < 3 || !Number.isInteger(rows) || geometry.index === null) {
    return null;
  }
  return { columns: columns - 1, rows: rows - 1 };
}

// Makes a mesh whose corners lie in a grid draw itself in blocks. `isFlat` is
// for water, which has no bumps to keep. Returns { mesh, geometry, grid,
// blocksAcross, blocksBack, steps, pickSteps(view), write() }, or null where the
// mesh isn't a grid. `coarse` is 1, or more where bumps may be lost sooner.
function makeBlocks(THREE, mesh, isFlat, coarse) {
  const geometry = mesh.geometry;
  const grid = gridOf(geometry);
  if (grid === null) {
    return null;
  }
  const { columns, rows } = grid;
  const places = geometry.getAttribute("position").array;
  const across = columns + 1;
  const oldIndex = geometry.index.array;
  // Which way round the first triangle runs, and which of the mesh's materials
  // each triangle has.
  const isTurned = oldIndex[1] !== oldIndex[0] + 1;
  const parts = new Uint8Array(columns * rows * 2);
  for (const group of geometry.groups) {
    if (group.materialIndex === 0) {
      continue;
    }
    for (let corner = group.start; corner < group.start + group.count; corner += 3) {
      const lowest = Math.min(oldIndex[corner], oldIndex[corner + 1], oldIndex[corner + 2]);
      const highest = Math.max(oldIndex[corner], oldIndex[corner + 1], oldIndex[corner + 2]);
      // The first triangle of a cell holds its first corner, the second its last.
      const isSecond = highest - lowest === across && lowest % across > 0 && Math.max(oldIndex[corner] % across, oldIndex[corner + 1] % across, oldIndex[corner + 2] % across) === lowest % across;
      let first = lowest;
      if (isSecond) {
        first = lowest - 1;
      }
      const cell = Math.floor(first / across) * columns + (first % across);
      parts[cell * 2 + Number(isSecond)] = 1;
    }
  }
  const blocksAcross = Math.ceil(columns / BLOCK);
  const blocksBack = Math.ceil(rows / BLOCK);
  const blockCount = blocksAcross * blocksBack;
  const middles = new Float32Array(blockCount * 3);
  const radii = new Float32Array(blockCount);
  const isSeen = new Uint8Array(blockCount).fill(1);
  const cellSizes = new Float32Array(blockCount);
  // The biggest mistake each block makes at each step, in metres.
  const bumps = new Float32Array(blockCount * STEPS.length);
  const bumpShares = new Float32Array(blockCount).fill(BUMP_SHARE * coarse);
  let cellShare = CELL_SHARE * coarse;
  if (isFlat) {
    cellShare = CELL_SHARE * 1.8 * coarse;
  }
  // The step each block is drawn in now.
  const steps = new Uint8Array(blockCount).fill(1);

  // Fills in where the blocks are and how bumpy they are.
  function survey() {
    for (let blockRow = 0; blockRow < blocksBack; blockRow += 1) {
      for (let blockColumn = 0; blockColumn < blocksAcross; blockColumn += 1) {
        const block = blockRow * blocksAcross + blockColumn;
        const left = blockColumn * BLOCK;
        const top = blockRow * BLOCK;
        const right = Math.min(columns, left + BLOCK);
        const low = Math.min(rows, top + BLOCK);
        const start = (top * across + left) * 3;
        const end = (low * across + right) * 3;
        middles[block * 3] = (places[start] + places[end]) / 2 + mesh.position.x;
        middles[block * 3 + 1] = (places[start + 1] + places[end + 1]) / 2 + mesh.position.y;
        middles[block * 3 + 2] = (places[start + 2] + places[end + 2]) / 2 + mesh.position.z;
        // Hills inside the block may stand higher than its corners.
        radii[block] = Math.hypot(places[end] - places[start], places[end + 2] - places[start + 2]) / 2 + 6;
        cellSizes[block] = Math.max(Math.abs(places[end] - places[start]) / (right - left), Math.abs(places[end + 2] - places[start + 2]) / (low - top));
        if (isFlat) {
          continue;
        }
        let highest = -Infinity;
        for (let row = top; row <= low; row += 1) {
          for (let column = left; column <= right; column += 1) {
            highest = Math.max(highest, places[(row * across + column) * 3 + 1]);
          }
        }
        if (highest < BED_HEIGHT) {
          bumpShares[block] = BED_BUMP_SHARE;
        }
        for (let level = 1; level < STEPS.length; level += 1) {
          bumps[block * STEPS.length + level] = mistakeOf(left, top, right, low, STEPS[level]);
        }
      }
    }
  }

  // How far the ground stands from where a coarser block would draw it.
  function mistakeOf(left, top, right, low, step) {
    let worst = 0;
    for (let row = top; row <= low; row += 1) {
      const upperRow = Math.min(low, top + Math.floor((row - top) / step) * step);
      const lowerRow = Math.min(low, upperRow + step);
      const back = (row - upperRow) / Math.max(1, lowerRow - upperRow);
      for (let column = left; column <= right; column += 1) {
        const leftColumn = Math.min(right, left + Math.floor((column - left) / step) * step);
        const rightColumn = Math.min(right, leftColumn + step);
        const share = (column - leftColumn) / Math.max(1, rightColumn - leftColumn);
        const upper = places[(upperRow * across + leftColumn) * 3 + 1] * (1 - share) + places[(upperRow * across + rightColumn) * 3 + 1] * share;
        const lower = places[(lowerRow * across + leftColumn) * 3 + 1] * (1 - share) + places[(lowerRow * across + rightColumn) * 3 + 1] * share;
        worst = Math.max(worst, Math.abs(upper * (1 - back) + lower * back - places[(row * across + column) * 3 + 1]));
      }
    }
    return worst;
  }
  survey();

  // The coarsest step a block may take, seen from the eye.
  function stepFor(block, eye) {
    const reach = cellSizes[block] * BLOCK * 0.7;
    const away = Math.max(0, Math.hypot(middles[block * 3] - eye.x, middles[block * 3 + 1] - eye.y, middles[block * 3 + 2] - eye.z) - reach);
    let best = 1;
    for (let level = 1; level < STEPS.length; level += 1) {
      if (cellSizes[block] * STEPS[level] < away * cellShare && bumps[block * STEPS.length + level] < away * bumpShares[block]) {
        best = STEPS[level];
      }
    }
    return best;
  }

  // The index is written anew each time, so it is a copy of its own.
  const index = new THREE.BufferAttribute(new Uint32Array(oldIndex.length), 1);
  index.setUsage(THREE.DynamicDrawUsage);
  geometry.setIndex(index);
  const hasTwoParts = geometry.groups.length > 1;
  const second = new Uint32Array(oldIndex.length);
  let firstCount = 0;
  let secondCount = 0;

  // Adds one triangle to the list of its material, unless it has shrunk to a
  // line where a fine block meets a coarse one.
  function addTriangle(one, two, three, part) {
    if (one === two || two === three || one === three) {
      return;
    }
    let from = two;
    let to = three;
    if (isTurned) {
      from = three;
      to = two;
    }
    if (part === 1) {
      second[secondCount] = one;
      second[secondCount + 1] = from;
      second[secondCount + 2] = to;
      secondCount += 3;
      return;
    }
    index.array[firstCount] = one;
    index.array[firstCount + 1] = from;
    index.array[firstCount + 2] = to;
    firstCount += 3;
  }

  // 1 when every cell of a piece lies in the second material.
  function partOf(left, top, right, low) {
    for (let row = top; row < low; row += 1) {
      for (let column = left; column < right; column += 1) {
        const cell = (row * columns + column) * 2;
        if (parts[cell] === 0 || parts[cell + 1] === 0) {
          return 0;
        }
      }
    }
    return 1;
  }

  // The step of a block's neighbour, or 1 past the edge of the grid.
  function neighbourStep(blockRow, blockColumn) {
    if (blockRow < 0 || blockColumn < 0 || blockRow >= blocksBack || blockColumn >= blocksAcross) {
      return 1;
    }
    return steps[blockRow * blocksAcross + blockColumn];
  }

  // Writes one block's triangles.
  function writeBlock(blockRow, blockColumn) {
    const step = steps[blockRow * blocksAcross + blockColumn];
    const left = blockColumn * BLOCK;
    const top = blockRow * BLOCK;
    const right = Math.min(columns, left + BLOCK);
    const low = Math.min(rows, top + BLOCK);
    const above = neighbourStep(blockRow - 1, blockColumn);
    const under = neighbourStep(blockRow + 1, blockColumn);
    const before = neighbourStep(blockRow, blockColumn - 1);
    const after = neighbourStep(blockRow, blockColumn + 1);
    // A corner of the block. On an edge it shares with a coarser neighbour it
    // moves to the neighbour's nearest corner, so that no gap opens.
    function corner(row, column) {
      let placeRow = row;
      let placeColumn = column;
      if (row === top && above > step) {
        placeColumn = Math.min(right, left + Math.round((column - left) / above) * above);
      } else if (row === low && under > step) {
        placeColumn = Math.min(right, left + Math.round((column - left) / under) * under);
      }
      if (column === left && before > step) {
        placeRow = Math.min(low, top + Math.round((row - top) / before) * before);
      } else if (column === right && after > step) {
        placeRow = Math.min(low, top + Math.round((row - top) / after) * after);
      }
      return placeRow * across + placeColumn;
    }
    for (let row = top; row < low; row += step) {
      const nextRow = Math.min(low, row + step);
      for (let column = left; column < right; column += step) {
        const nextColumn = Math.min(right, column + step);
        const upperLeft = corner(row, column);
        const upperRight = corner(row, nextColumn);
        const lowerLeft = corner(nextRow, column);
        const lowerRight = corner(nextRow, nextColumn);
        let firstPart = 0;
        let secondPart = 0;
        if (hasTwoParts) {
          if (step === 1) {
            const cell = (row * columns + column) * 2;
            firstPart = parts[cell];
            secondPart = parts[cell + 1];
          } else {
            firstPart = partOf(column, row, nextColumn, nextRow);
            secondPart = firstPart;
          }
        }
        addTriangle(upperLeft, upperRight, lowerLeft, firstPart);
        addTriangle(upperRight, lowerRight, lowerLeft, secondPart);
      }
    }
  }

  return {
    mesh,
    geometry,
    blocksAcross,
    steps,
    survey,
    // Picks each block's step for this view, and whether it is in it.
    pickSteps(view) {
      for (let block = 0; block < blockCount; block += 1) {
        steps[block] = stepFor(block, view.position);
        isSeen[block] = Number(isInView(view, middles[block * 3], middles[block * 3 + 1], middles[block * 3 + 2], radii[block]));
      }
    },
    // Writes the triangles for the steps picked.
    write() {
      firstCount = 0;
      secondCount = 0;
      for (let blockRow = 0; blockRow < blocksBack; blockRow += 1) {
        for (let blockColumn = 0; blockColumn < blocksAcross; blockColumn += 1) {
          if (isSeen[blockRow * blocksAcross + blockColumn] === 1) {
            writeBlock(blockRow, blockColumn);
          }
        }
      }
      index.array.set(second.subarray(0, secondCount), firstCount);
      index.clearUpdateRanges();
      index.addUpdateRange(0, firstCount + secondCount);
      index.needsUpdate = true;
      if (!hasTwoParts) {
        geometry.setDrawRange(0, firstCount);
        return;
      }
      geometry.clearGroups();
      geometry.addGroup(0, firstCount, 0);
      geometry.addGroup(firstCount, secondCount, 1);
    },
  };
}

// Makes many small plants thinner on the ground the further off they are:
// `near` metres round the eye all of them stand, past that ever fewer, each a
// little broader. What is out of view isn't drawn; `reach` is how far (metres)
// one of them stands out from its place. Returns { update(view), thinOut() }.
export function thinWithDistance(mesh, nearest, reach) {
  let near = nearest;
  let most = 1;
  const count = mesh.count;
  const matrices = mesh.instanceMatrix.array.slice(0, count * 16);
  let colours = null;
  if (mesh.instanceColor !== null) {
    colours = mesh.instanceColor.array.slice(0, count * 3);
  }
  return {
    // For a slow device: fewer of them stand whole.
    thinOut() {
      near = nearest * 0.4;
      if (nearest > 60) {
        // Trees and ivy keep their size: some of them go altogether.
        most = 0.3;
      }
    },
    update(view) {
      const eye = view.position;
      let kept = 0;
      const target = mesh.instanceMatrix.array;
      for (let item = 0; item < count; item += 1) {
        const from = item * 16;
        const away = Math.hypot(matrices[from + 12] - eye.x, matrices[from + 13] - eye.y, matrices[from + 14] - eye.z);
        if (away > reach * 3 && !isInView(view, matrices[from + 12], matrices[from + 13], matrices[from + 14], reach)) {
          continue;
        }
        if ((item * 0.754877) % 1 > most) {
          continue;
        }
        let share = 1;
        if (away > near) {
          share = Math.max(0.05, Math.pow(near / away, 1.6));
          // Each plant has its own place in the queue, always the same.
          if ((item * 0.618034) % 1 > share) {
            continue;
          }
        }
        const to = kept * 16;
        for (let part = 0; part < 16; part += 1) {
          target[to + part] = matrices[from + part];
        }
        const broader = Math.min(2.2, Math.pow(share, -0.45));
        for (const part of [0, 1, 2, 8, 9, 10]) {
          target[to + part] = target[to + part] * broader;
        }
        if (colours !== null) {
          mesh.instanceColor.array.set(colours.subarray(item * 3, item * 3 + 3), kept * 3);
        }
        kept += 1;
      }
      mesh.count = kept;
      mesh.instanceMatrix.needsUpdate = true;
      if (colours !== null) {
        mesh.instanceColor.needsUpdate = true;
      }
    },
  };
}

// The plants of the pond that are worth thinning: many copies that cost a lot
// together and throw no shadow. `nearest` is as for thinWithDistance.
function findPlants(pond, nearest) {
  const found = [];
  pond.group.traverse(function look(object) {
    if (object.isInstancedMesh !== true || object.castShadow || object.count < 40) {
      return;
    }
    let corners = object.geometry.getAttribute("position").count;
    if (object.geometry.index !== null) {
      corners = object.geometry.index.count;
    }
    if ((corners / 3) * object.count > 1200 && corners / 3 > 4) {
      found.push(thinWithDistance(object, nearest, 2));
    }
  });
  return found;
}

// Everything of the pond with the ball it fits in, for leaving out what is
// smaller than a dot: [{ object, middle, radius }].
function findSmallThings(THREE, pond) {
  const found = [];
  pond.group.updateMatrixWorld(true);
  pond.group.traverse(function look(object) {
    if (object.isMesh !== true || object.name === "ground" || object.name === "sky" || object.frustumCulled === false) {
      return;
    }
    if (object.isInstancedMesh) {
      object.computeBoundingSphere();
      found.push({ object, middle: object.boundingSphere.center.clone().applyMatrix4(object.matrixWorld), radius: object.boundingSphere.radius });
      return;
    }
    const box = new THREE.Box3().setFromObject(object);
    found.push({ object, middle: box.getCenter(new THREE.Vector3()), radius: box.getSize(new THREE.Vector3()).length() / 2 });
  });
  return found.filter(function isSmall(thing) {
    return thing.radius < 34;
  });
}

// Sets the saving up. `parts`: { pond, group (the new scenery), land (its mesh
// behind the start), tufts (meshes of grass to thin as well), quality }. Call
// update() once a frame.
export function createSavings(THREE, { pond, group, land, tufts, quality }) {
  // On low even what is a few dots big goes.
  let dotShare = DOT_SHARE;
  if (quality === "low") {
    dotShare = DOT_SHARE * 2.2;
  }
  // Weaker devices lose bumps and far plants sooner.
  let coarse = 1;
  let nearPlants = 16;
  if (quality !== "high") {
    coarse = 1.8;
    nearPlants = 11;
  }
  let ground = null;
  let bank = null;
  let water = null;
  let plants = [];
  let smallThings = [];
  let camera = null;
  let isReady = false;
  const last = new THREE.Vector3(Infinity, 0, 0);
  const view = makeView(THREE);
  const facing = new THREE.Vector3();
  let lastSpread = 0;

  // Looks everything up. This waits for the first frame: by then whoever owns
  // the pond has changed its ground for the last time.
  function prepare(scene) {
    isReady = true;
    pond.group.traverse(function look(object) {
      if (object.isMesh === true && object.name === "ground") {
        ground = makeBlocks(THREE, object, false, coarse);
      }
    });
    bank = makeBlocks(THREE, land, false, coarse);
    plants = findPlants(pond, nearPlants);
    for (const mesh of tufts) {
      plants.push(thinWithDistance(mesh, 20, 2));
    }
    group.traverse(function look(object) {
      if (object.name === "around-forest") {
        plants.push(thinWithDistance(object, Infinity, 16));
      } else if (object.name === "around-ivy") {
        plants.push(thinWithDistance(object, 75, 2));
      } else if (object.name === "around-weeds") {
        plants.push(thinWithDistance(object, 45, 2));
      }
    });
    smallThings = findSmallThings(THREE, pond);
    for (const child of scene.children) {
      if (child.isPerspectiveCamera === true) {
        camera = child;
      }
    }
  }

  // The water is built anew when the quality changes, so it is looked up again.
  function findWater(scene) {
    const mesh = scene.getObjectByName("water-surface");
    if (mesh === undefined) {
      water = null;
    } else if (water === null || water.geometry !== mesh.geometry) {
      water = makeBlocks(THREE, mesh, true, coarse);
      return true;
    }
    return false;
  }

  // The two grounds meet along one line: their blocks there take the finer step
  // of the two, so that they share every corner.
  function matchSeam() {
    for (let block = 0; block < Math.min(ground.blocksAcross, bank.blocksAcross); block += 1) {
      const step = Math.min(ground.steps[block], bank.steps[block]);
      ground.steps[block] = step;
      bank.steps[block] = step;
    }
  }

  return {
    // Thins the plants further on a device that turns out to be slow.
    thinOut() {
      for (const plant of plants) {
        plant.thinOut();
      }
      last.set(Infinity, 0, 0);
    },
    update() {
      const scene = group.parent;
      if (scene === null) {
        return;
      }
      if (!isReady) {
        prepare(scene);
      }
      if (camera === null) {
        return;
      }
      const hasNewWater = findWater(scene);
      const eye = camera.position;
      const least = Math.max(MOVE_LEAST, Math.hypot(eye.x, eye.y, eye.z) * 0.03);
      // The angle from the middle of the picture to its corners.
      const spread = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * Math.hypot(1, camera.aspect));
      camera.getWorldDirection(facing);
      const hasTurned = facing.dot(view.direction) < Math.cos(TURN_LEAST) || Math.abs(spread - lastSpread) > 0.02;
      if (!hasNewWater && !hasTurned && eye.distanceTo(last) < least) {
        return;
      }
      last.copy(eye);
      lastSpread = spread;
      view.position.copy(eye);
      view.direction.copy(facing);
      view.reach = spread + VIEW_MARGIN;
      if (water !== null) {
        water.pickSteps(view);
        water.write();
      }
      if (ground !== null && bank !== null) {
        ground.pickSteps(view);
        bank.pickSteps(view);
        matchSeam();
        ground.write();
        bank.write();
      }
      for (const plant of plants) {
        plant.update(view);
      }
      for (const thing of smallThings) {
        if (thing.radius < eye.distanceTo(thing.middle) * dotShare) {
          thing.object.layers.disable(0);
        } else {
          thing.object.layers.enable(0);
        }
      }
    },
  };
}
