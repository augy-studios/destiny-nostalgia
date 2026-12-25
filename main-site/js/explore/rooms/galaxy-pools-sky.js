// Explore: the stars over the Galaxy Pools, as points in one mesh. They lie in
// loose clusters, with more small ones than big ones, as in the real sky there.
// Which way they stand and the picture of the galaxy are in galaxy-pools-shades.js.
import { GALAXY } from "./galaxy-pools-shades.js";
import { chanceAt } from "./galaxy-pools-shape.js";

const COUNTS = { high: 5200, medium: 3400, low: 1800 };
const CLUSTERS = 90;

// A direction from two chances, the same everywhere on the ball.
function wayFrom(first, second) {
  const y = first * 2 - 1;
  const around = second * Math.PI * 2;
  const wide = Math.sqrt(1 - y * y);
  return [Math.sin(around) * wide, y, Math.cos(around) * wide];
}

// How much a direction lies in the bright part of the galaxy, 0 to 1.
function galaxyShare(way) {
  const ahead = way[1] * Math.sin(GALAXY.height) - way[2] * Math.cos(GALAXY.height);
  return Math.min(1, Math.max(0, (ahead - 0.82) / 0.1));
}

// The stars as a geometry: position is the way to a star; star is { size, light,
// speed of the twinkling, its start }; tint its colour.
export function makeStars(THREE, quality) {
  const count = COUNTS[quality];
  const positions = [];
  const stars = [];
  const tints = [];
  for (let index = 0; positions.length < count * 3 && index < count * 2; index += 1) {
    let way = wayFrom(chanceAt(index, 1, 1), chanceAt(index, 2, 1));
    if (index % 5 < 2) {
      // Part of a cluster.
      const cluster = Math.floor(chanceAt(index, 3, 1) * CLUSTERS);
      const middle = wayFrom(chanceAt(cluster, 4, 9), chanceAt(cluster, 5, 9));
      const wide = 0.05 + 0.16 * chanceAt(cluster, 6, 9);
      way = way.map((value, axis) => {
        return middle[axis] + value * wide * chanceAt(index, 7, 1);
      });
      const size = Math.hypot(way[0], way[1], way[2]);
      way = way.map((value) => {
        return value / size;
      });
    }
    // The galaxy hides most of what is behind it.
    if (chanceAt(index, 8, 1) < galaxyShare(way) * 0.85) {
      continue;
    }
    const big = chanceAt(index, 9, 1) ** 9;
    const colour = chanceAt(index, 10, 1);
    let tint = [0.86, 0.92, 1];
    if (colour > 0.9) {
      tint = [1, 0.62, 0.48];
    } else if (colour > 0.72) {
      tint = [1, 0.9, 0.76];
    } else if (colour < 0.28) {
      tint = [0.55, 0.74, 1];
    }
    positions.push(way[0], way[1], way[2]);
    stars.push(0.0021 + big * 0.0042, 0.10 + chanceAt(index, 11, 1) ** 3 * 0.75 + big * 2.2, 0.4 + chanceAt(index, 12, 1) * 1.8, chanceAt(index, 13, 1) * 6.28);
    tints.push(tint[0], tint[1], tint[2]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("star", new THREE.BufferAttribute(new Float32Array(stars), 4));
  geometry.setAttribute("tint", new THREE.BufferAttribute(new Float32Array(tints), 3));
  return geometry;
}
