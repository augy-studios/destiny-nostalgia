// Explore: how everything that was built at the Farm is shared out over several
// meshes, so that a phone or a slow computer only draws what can be seen. Each part of
// the farm is a region of its own, which is left out while it is behind you, and the
// small things in it (crates, tools) and the tiny ones (cups, bolts) are meshes of their
// own that rest while you are too far away to make them out.

import { leanPile } from "./the-farm-around-parts.js";

// Things shorter than this in every direction are small, or tiny (metres).
const SMALL = 1.15;
const TINY = 0.5;

// Says which size a thing is whose longest side is `long` metres.
function sizeOf(long) {
  if (long < TINY) {
    return "tiny";
  }
  if (long < SMALL) {
    return "small";
  }
  return "large";
}

// A pile (around-kit.js) that hands each piece on to the pile of its region and size.
// `now.region` names the region that is being built.
function makeSortedPile(THREE, detail, isLean, now) {
  const piles = new Map();
  let place = [0, 0, 0];
  let footShade = 0.35;

  // The pile that a piece belongs to, with its frame set to where the next pieces go.
  function pileFor(long) {
    const size = sizeOf(long);
    const key = now.region + "-" + size;
    if (!piles.has(key)) {
      piles.set(key, { pile: leanPile(THREE, detail, isLean), region: now.region, size, place: null, footShade: 0.35 });
    }
    const entry = piles.get(key);
    if (entry.place !== place) {
      entry.pile.moveTo(...place);
      entry.place = place;
    }
    if (entry.footShade !== footShade) {
      entry.pile.setFootShade(footShade);
      entry.footShade = footShade;
    }
    return entry.pile;
  }

  const own = leanPile(THREE, detail, isLean);
  return {
    moveTo(...next) {
      place = next;
    },
    setFootShade(share) {
      footShade = share;
    },
    makeRound: own.makeRound,
    add(geometry, look, isMapped) {
      geometry.computeBoundingSphere();
      pileFor(geometry.boundingSphere.radius * 2).add(geometry, look, isMapped);
    },
    box(width, height, depth, ...rest) {
      pileFor(Math.max(width, height, depth)).box(width, height, depth, ...rest);
    },
    beam(from, to, thickness, look, depth) {
      pileFor(Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2])).beam(from, to, thickness, look, depth);
    },
    round(topRadius, bottomRadius, height, ...rest) {
      pileFor(Math.max(topRadius * 2, bottomRadius * 2, height)).round(topRadius, bottomRadius, height, ...rest);
    },
    slab(corners, thickness, look) {
      const first = corners[0];
      const reach = Math.max(...corners.map(function away(corner) {
        return Math.hypot(corner[0] - first[0], corner[1] - first[1], corner[2] - first[2]);
      }));
      pileFor(reach).slab(corners, thickness, look);
    },
    wall(...rest) {
      pileFor(Infinity).wall(...rest);
    },
    // Joins each pile into a mesh. Returns [{ mesh, size }].
    buildAll(material, name) {
      const built = [];
      for (const entry of piles.values()) {
        if (!entry.pile.isEmpty()) {
          built.push({ mesh: entry.pile.build(material, name + "-" + entry.region), size: entry.size });
        }
      }
      piles.clear();
      return built;
    },
  };
}

// The two piles that the farm is built with, sorted by region. `setRegion(name)` says
// which one the next pieces belong to.
export function makeRegions(THREE, detail, isLean) {
  const now = { region: "house" };
  return {
    farm: makeSortedPile(THREE, detail, isLean, now),
    made: makeSortedPile(THREE, detail, isLean, now),
    setRegion(name) {
      now.region = name;
    },
  };
}

// Lets the meshes of small and tiny things rest while the camera is too far from all of
// them. `reaches` is { small, tiny } in metres. Returns a function to call with the camera
// for each picture.
export function restSmallThings(built, reaches) {
  const resting = built.filter(function canRest(entry) {
    return entry.size !== "large";
  });
  for (const { mesh } of resting) {
    mesh.geometry.computeBoundingBox();
  }
  return function judge(camera) {
    for (const { mesh, size } of resting) {
      mesh.visible = mesh.geometry.boundingBox.distanceToPoint(camera.position) < reaches[size];
    }
  };
}

// Whether a box is wholly on the wrong side of one of the four sides of the picture.
// `shares` are the 16 numbers of the camera's matrix, projection and place together.
function isOutOfPicture(shares, box) {
  for (const [row, side] of [[0, 1], [0, -1], [1, 1], [1, -1]]) {
    // The corner of the box that lies furthest into the picture, seen from this side.
    let inside = shares[15] + side * shares[12 + row];
    for (const [column, axis] of [[0, "x"], [1, "y"], [2, "z"]]) {
      const slope = shares[column * 4 + 3] + side * shares[column * 4 + row];
      inside += Math.max(slope * box.min[axis], slope * box.max[axis]);
    }
    if (inside < 0) {
      return true;
    }
  }
  return false;
}

// The pond's own water has very many corners and never leaves itself out. It rests while
// the camera is so far from the shore that the wide lake hides it, and while it is out of
// the picture. Returns a function to call with the camera for each picture.
export function restWater(THREE, reach) {
  const both = new THREE.Matrix4();
  const box = new THREE.Box3();
  let water = null;
  return function judge(camera, scene) {
    if (water === null) {
      water = scene.getObjectByName("pond-water");
      if (water === undefined) {
        water = null;
        return;
      }
      // Rings, foam and splashes lie on the surface, a little above and below it.
      box.setFromObject(water.getObjectByName("water-surface"));
      box.min.y -= 1.5;
      box.max.y += 2;
    }
    const aside = Math.max(0, Math.abs(camera.position.x) - 178);
    const inland = Math.max(0, camera.position.z + 4);
    const isNear = Math.hypot(aside, inland, camera.position.y) < reach;
    both.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    water.visible = isNear && !isOutOfPicture(both.elements, box);
  };
}
