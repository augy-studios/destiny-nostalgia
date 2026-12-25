// Far away: the map, the sky and the mist stay in the picture and in the
// right order at every distance.
import assert from "node:assert/strict";
import { MIST_RADIUS, NEAR_LEAST, SKY_RADIUS } from "../../main-site/js/explore/limits.js";
import { EXPLORE_MAPS } from "../../main-site/js/explore/places.js";
import { farView, fieldOfViewFor, furthestScenery } from "../../main-site/js/explore/view-far.js";

const WAYS = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0, -1, 0], [-0.6, 0.48, -0.64]];

export function testFar() {
  for (const map of EXPLORE_MAPS) {
    const inside = farView({ x: map.centre[0], y: map.centre[1], z: map.centre[2] }, map);
    assert.deepEqual([inside.gap, inside.airShare, inside.near, inside.isOutside], [0, 1, NEAR_LEAST, false]);
    for (const way of WAYS) {
      let before = null;
      let distanceBefore = 0;
      for (let distance = 0; distance <= 100000; distance = distance * 1.15 + 1) {
        const eye = { x: map.centre[0] + way[0] * distance, y: map.centre[1] + way[1] * distance, z: map.centre[2] + way[2] * distance };
        const view = farView(eye, map);
        assert.ok(view.near < Math.max(distance, 1) && view.far > distance + map.backdropReach, `${map.id} at ${distance}: the map is in the picture`);
        const sky = view.skyScale * SKY_RADIUS;
        assert.ok(sky < view.far, "the sky is drawn");
        assert.ok(sky > distance + map.backdropReach, `${map.id} at ${distance}: the sky is behind the map`);
        if (map.kind === "pond") {
          assert.ok(sky > distance + furthestScenery(map) * 0.98, `${map.id} at ${distance}: the sky is behind the mist`);
        }
        assert.ok(view.airShare > 0 && view.airShare <= 1);
        if (before !== null) {
          assert.ok(view.airShare <= before.airShare && view.far >= before.far && view.near >= before.near, "changes only one way");
          assert.ok(view.near - before.near <= (distance - distanceBefore) * 0.05, "without a jump");
        }
        before = { ...view };
        distanceBefore = distance;
      }
    }
  }
  assert.ok(MIST_RADIUS >= 2400);
}

// The near plane never cuts off a friend beside you.
export function testNearOrbs() {
  const map = EXPLORE_MAPS[0];
  const eye = { x: 0, y: 500, z: 5000 };
  for (const nearest of [0, 0.3, 1, 4, 9, 100, Infinity]) {
    const { near } = farView(eye, map, nearest);
    assert.ok(near >= NEAR_LEAST && near <= Math.max(nearest / 2, NEAR_LEAST) && near <= 5, `${near} with an orb at ${nearest}`);
  }
  const result = {};
  assert.equal(farView(eye, map, Infinity, result), result, "the same object is used again");
}

export function testFieldOfView() {
  assert.equal(fieldOfViewFor(16 / 9), 62);
  assert.equal(fieldOfViewFor(1), 62);
  assert.equal(fieldOfViewFor(0.4), 78);
  assert.ok(fieldOfViewFor(0.7) > 62 && fieldOfViewFor(0.7) < 78);
}
