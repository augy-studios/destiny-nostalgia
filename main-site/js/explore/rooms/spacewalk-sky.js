// Explore: the stars round the Morning Star, as points in one mesh. None stands
// before Europa or Jupiter. Two of them are bright and orange, as in the game.
import { EUROPA, JUPITER, unit } from "./spacewalk-plan.js";
import { chanceAt } from "./spacewalk-welder.js";

const COUNTS = { high: 4200, medium: 2800, low: 1500 };

// Whether a way points at one of the two worlds.
function isHidden(way) {
  return [EUROPA, JUPITER].some((world) => {
    const middle = unit(world.way);
    return way[0] * middle[0] + way[1] * middle[1] + way[2] * middle[2] > Math.cos(world.angle + 0.004);
  });
}

// The stars as a geometry: position is the way to a star; star is { size, light,
// speed of the twinkling, its start }; tint its colour.
export function makeStars(THREE, quality) {
  const positions = [];
  const stars = [];
  const tints = [];
  function put(way, size, light, tint, index) {
    positions.push(way[0], way[1], way[2]);
    stars.push(size, light, 0.4 + chanceAt(index, 12, 1) * 1.4, chanceAt(index, 13, 1) * 6.28);
    tints.push(tint[0], tint[1], tint[2]);
  }
  for (let index = 0; index < COUNTS[quality]; index += 1) {
    const y = chanceAt(index, 1, 1) * 2 - 1;
    const around = chanceAt(index, 2, 1) * Math.PI * 2;
    const wide = Math.sqrt(Math.max(1 - y * y, 0));
    const way = [Math.sin(around) * wide, y, Math.cos(around) * wide];
    if (isHidden(way)) {
      continue;
    }
    const big = chanceAt(index, 9, 1) ** 12;
    const colour = chanceAt(index, 10, 1);
    let tint = [0.86, 0.92, 1];
    if (colour > 0.92) {
      tint = [1, 0.66, 0.5];
    } else if (colour < 0.3) {
      tint = [0.55, 0.7, 1];
    }
    put(way, 0.0016 + big * 0.0036, 0.06 + chanceAt(index, 11, 1) ** 4 * 0.6 + big * 1.8, tint, index);
  }
  put(unit([-0.52, -0.24, 0.82]), 0.011, 1.5, [1, 0.62, 0.3], 1);
  put(unit([-0.2, -0.42, 0.9]), 0.006, 1.2, [0.4, 0.55, 1], 2);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("star", new THREE.BufferAttribute(new Float32Array(stars), 4));
  geometry.setAttribute("tint", new THREE.BufferAttribute(new Float32Array(tints), 3));
  return geometry;
}
