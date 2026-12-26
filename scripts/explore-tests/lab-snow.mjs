// The snow at the light door in Restricted: a heap without holes that ends on the
// floor, a patch in the passage that leaves the way in free, and a shader whose words
// are still the lab's.
import assert from "node:assert/strict";
import { addHallSnow, addPassageSnow, dressSnow, heapAt, patchAt } from "../../main-site/js/explore/rooms/crypt-security-stairs-snow.js";
import { DOORS, PASSAGE } from "../../main-site/js/explore/rooms/crypt-security-stairs-plan.js";
import { DOOR_BLOCK } from "../../main-site/js/play/crypt-security-scene-plan.js";
import { SURFACE_FRAGMENT } from "../../main-site/js/play/crypt-security-scene-light.js";

const DOOR_Z = DOORS.east.at[2];

// Calls a builder with a modeller that only writes down what it is given.
function gather(build) {
  const corners = [];
  let triangles = 0;
  let map = "";
  build({
    use(settings) { map = settings.map; },
    net(rows, columns, cornerAt) {
      triangles += rows * columns * 2;
      for (let row = 0; row <= rows; row += 1) {
        for (let column = 0; column <= columns; column += 1) {
          corners.push({ map, ...cornerAt(row, column) });
        }
      }
    },
  });
  return { corners, triangles };
}

export function testSnowIsWhole() {
  for (const [build, highest] of [[addHallSnow, 1], [addPassageSnow, 0.5]]) {
    const { corners, triangles } = gather(build);
    assert.ok(triangles < 9000, `${triangles} triangles`);
    for (const { point, normal } of corners) {
      assert.ok([...point, ...normal].every(Number.isFinite), String(point));
      assert.ok(point[1] < highest && point[1] > -0.2, `${point[1]} metres high`);
      assert.ok(Math.abs(Math.hypot(...normal) - 1) < 0.001, String(normal));
    }
    // Well within a heap the soft snow never dips under the floor.
    for (const { point: [x, y, z], fade, map } of corners) {
      if (map === "snow" && build === addHallSnow && heapAt(x, z) > 0.12) {
        assert.ok(y > 0.03 && fade > 0.3, `a hole at ${x}, ${z}`);
      }
    }
  }
}

export function testSnowKeepsClear() {
  // The heap is used up before the middle of the hall and north of the wall's end.
  for (let z = 15.9; z < 22.5; z += 0.1) {
    assert.ok(heapAt(DOOR_BLOCK.right + 3.5, z) <= 0, `still snow at ${z}`);
  }
  // In the passage it stays under the sill of the door's frame.
  for (let z = DOOR_Z - 0.9; z < DOOR_Z + 1.3; z += 0.05) {
    assert.ok(patchAt(PASSAGE.inner - 0.14, z) < 0.2, `over the frame at ${z}`);
  }
}

export function testSnowWords() {
  const children = ["snow", "ice", "metal"].map((map) => { return { userData: { map }, material: { fragmentShader: SURFACE_FRAGMENT } }; });
  dressSnow([{ children }]);
  assert.ok(children[0].material.transparent && children[0].material.fragmentShader.includes("float grain"));
  assert.ok(children[1].material.fragmentShader.includes("float streak"));
  assert.equal(children[2].material.fragmentShader, SURFACE_FRAGMENT);
}
