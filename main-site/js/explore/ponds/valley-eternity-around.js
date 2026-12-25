// Explore: the whole of the Valley, in Eternity, round its fishing spot, as it is
// in the game: a clear blue lake in Unknown Space, shut in by bleached white cliffs.
//
// In front, across the lake, the wreck of marble and gold with its long beam, and
// the leaning tower; behind them a huge dark planet with a star on its rim. On the
// right the great wall with its violet and green stains, on the left a boulder like
// a cliff, and beside it the gap where the lake runs on between a needle of rock and
// leaning wedges. On top of the cliffs lies a bare white plain that ends in the dark.
//
// The pond (js/fishing/ponds/valley-eternity.js) paints all that on flat sheets for
// one who stands still. Here only its water, its sky ball and its light stay;
// everything else is built again, whole and in its true size.
//
//   -plan     where everything stands      -shapes   what it is built with
//   -look     stone and sky                -cliffs   cliffs, land and loose rocks
//   -wreck    everything built             -water    the lake and its mirror
//
// Called by pond-world.js; around-kit.js says what goes in and what comes out.

import { countFor } from "../../fishing/scene-parts.js";
import { makeDay } from "../../fishing/scene-paintings.js";
import { seededRandom } from "../../fishing/fish-models.js";
import { valleyEternityLook } from "../../fishing/ponds/valley-eternity-look.js";
import { contentQualityFor, disposeAround, makePacer } from "./around-kit.js";
import { addCliffs, addRocks, addSplinters, drawDyes, makeLand } from "./valley-eternity-around-cliffs.js";
import { hangSky, makeDiscGlow, makeGrain, makeNoiseNumbers, makeStoneMaterial } from "./valley-eternity-around-look.js";
import { CLIFF_FOOT, DISC, LAKE_LEVEL, MIDDLE, insideOutline } from "./valley-eternity-around-plan.js";
import { KINDS, NOTHING, addBall, buildHeap, forgetBalls, lightHeap, makeHeap, makeTops } from "./valley-eternity-around-shapes.js";
import { MIRROR_LAYER, makeLake } from "./valley-eternity-around-water.js";
import { addTower, addWreck } from "./valley-eternity-around-wreck.js";

const SEED = 53047;
// Everything solid lies in this box.
const BOX = { fromX: -260, toX: 250, fromZ: -290, toZ: 220 };
// The colour of the depth of Unknown Space, where the white plain ends.
const FAR_COLOUR = "#1f4777";
const HAZE_COLOUR = "#46678f";
// Rock and stone lift whoever comes against them from the side, up to this high.
const CLIMB = 3.4;

// The plain breaks off into a sea of blue mist.
export const MIST_SEA = { level: 40, halfWidth: 640, halfDepth: 640, middleZ: -35, white: "#3a6699", gap: "#2a5488", paintClouds: paintMist };

// A soft picture for the mist below: red how high, green how light it is. It repeats.
function paintMist(THREE) {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const picture = pen.createImageData(size, size);
  const turn = (Math.PI * 2) / size;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const across = column * turn;
      const down = row * turn;
      let height = 0.5 + 0.16 * Math.sin(across + 1.2 * Math.sin(down)) + 0.13 * Math.sin(2 * down + 1.4 * Math.sin(across * 2 + 1));
      height += 0.09 * Math.sin(3 * across + 2 * down + Math.sin(down * 3)) + 0.05 * Math.sin(7 * down - 4 * across + 2 * Math.sin(across * 3));
      const spot = (row * size + column) * 4;
      picture.data[spot] = 255 * height;
      picture.data[spot + 1] = 255 * Math.min(1, 0.35 + 0.6 * height);
      picture.data[spot + 2] = 128;
      picture.data[spot + 3] = 255;
    }
  }
  pen.putImageData(picture, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// Puts away what the pond only painted, or built small for one point of view.
function clearPond(pond) {
  pond.group.traverse(function look(object) {
    if (object.isMesh === true && object !== pond.sky.mesh) {
      object.visible = false;
    }
  });
}

// Makes groundAt(x, z, nearY). Cliffs, tall rocks and the tower are solid all the way
// down; what is built can be flown under, so its top only counts for those who are
// about as high.
function makeGroundAt(land, solid, built) {
  const answer = { height: 0, kind: "none", still: undefined };
  return function groundAt(pointX, pointZ, nearY) {
    let highest = Infinity;
    if (Number.isFinite(nearY)) {
      highest = nearY + CLIMB;
    }
    let height = NOTHING;
    if (insideOutline(CLIFF_FOOT, pointX, pointZ) > -5) {
      height = land.heightAt(pointX, pointZ);
    }
    height = Math.max(height, solid.smoothHeightAt(pointX, pointZ));
    const top = built.heightAt(pointX, pointZ);
    if (top > height && top <= highest) {
      height = top;
    }
    answer.height = height;
    answer.kind = "land";
    if (height < -20) {
      answer.kind = "none";
      answer.height = NOTHING;
    } else if (height <= LAKE_LEVEL + 0.04) {
      answer.kind = "water";
      answer.height = LAKE_LEVEL;
    }
    return answer;
  };
}

// The paint of the ball over the disc: old bronze with a dark blue band upright.
function discBall(way) {
  if (Math.abs(way[0] * 0.94 + way[2] * 0.34) < 0.2) {
    return [0.14, 0.18, 0.34, 0.9];
  }
  return [0.42, 0.37, 0.29, 0];
}

// A value of the weather, or 0 where it has none.
function numberOr(value) {
  if (Number.isFinite(value)) {
    return value;
  }
  return 0;
}

// Called by pond-world.js; see around-kit.js for what goes in and comes out.
export async function buildAround(THREE, options) {
  const { pond, onProgress } = options;
  const quality = contentQualityFor(options.quality);
  const settings = valleyEternityLook.scene;
  let isStill = options.isMotionReduced === true;
  const breathe = makePacer(options.rest);
  const random = seededRandom(SEED);
  const group = new THREE.Group();
  group.name = "around-valley-eternity";
  clearPond(pond);

  const day = makeDay(THREE, HAZE_COLOUR);
  const farColour = new THREE.Color(FAR_COLOUR);
  const mirrorCut = { value: 0 };
  // What the stone and the sky both follow.
  const shared = Object.assign({
    cornerNumbers: { value: makeNoiseNumbers(THREE) },
    seconds: { value: 0 },
    wetness: { value: 0 },
    cloudiness: { value: 0 },
    airShare: { value: 1 },
    farColour: { value: new THREE.Vector3(0x1f / 255, 0x47 / 255, 0x77 / 255) },
    mirrorCut,
  }, day);
  const grain = await makeGrain(THREE, random, countFor(quality, 1024, 768, 512), breathe);
  onProgress(0.15);

  // Four heaps: what is solid to the ground, the plain on top of it, what is built,
  // and the land with its small stones. The lake mirrors the first and the third.
  const coarseness = countFor(quality, 1, 3, 4.6);
  const solid = makeHeap(coarseness);
  const built = makeHeap(coarseness);
  const loose = makeHeap();
  const plain = makeHeap(1, 4);
  const line = await addCliffs(solid, plain, quality, breathe);
  await addSplinters(solid, random, quality, line, breathe);
  onProgress(0.3);
  const land = await makeLand(quality, breathe);
  onProgress(0.4);
  const cliffTops = makeTops([solid, plain], BOX);
  await breathe();
  await addRocks({ solid, loose }, random, quality, { land, line, tops: cliffTops, breathe });
  addTower(solid, random);
  onProgress(0.55);
  const solidTops = makeTops([solid, plain], BOX);
  await breathe();
  await addWreck({ built, loose }, random, quality, solidTops, breathe);
  onProgress(0.65);
  const builtTops = makeTops([built, loose], BOX);
  await breathe();
  const allTops = {
    heightAt(pointX, pointZ) {
      return Math.max(solidTops.heightAt(pointX, pointZ), builtTops.heightAt(pointX, pointZ));
    },
  };
  land.addTo(loose);
  for (const heap of [solid, plain, built, loose]) {
    await lightHeap(heap, allTops, breathe);
  }
  onProgress(0.85);

  const material = makeStoneMaterial(THREE, { shared, settings, grain, dyes: drawDyes(THREE), quality });
  const mirrored = buildHeap(THREE, solid, material).concat(buildHeap(THREE, built, material));
  for (const mesh of mirrored) {
    mesh.layers.enable(MIRROR_LAYER);
    group.add(mesh);
  }
  for (const mesh of buildHeap(THREE, loose, material).concat(buildHeap(THREE, plain, material))) {
    group.add(mesh);
  }
  // The gold ball that floats over the disc.
  const ballHeap = makeHeap();
  addBall(ballHeap, [0, 0, 0], 0.62, countFor(quality, 4, 3, 2), KINDS.gold, discBall);
  const [ball] = buildHeap(THREE, ballHeap, material);
  ball.name = "around-ball";
  ball.position.set(DISC.x, 2.1, DISC.z);
  ball.layers.enable(MIRROR_LAYER);
  group.add(ball);
  const glow = makeDiscGlow(THREE, shared);
  group.add(glow);
  forgetBalls();
  await breathe();

  hangSky(THREE, pond, shared, settings);
  pond.sky.mesh.layers.enable(MIRROR_LAYER);
  const lake = makeLake(THREE, { land, quality, settings, day, mirrorCut });
  group.add(lake.mesh);
  lake.follow(pond.group.parent);
  onProgress(1);

  return {
    group,
    sheets: [],
    groundAt: makeGroundAt(land, solidTops, builtTops),
    groundReach: 250 + Math.hypot(MIDDLE[0], MIDDLE[1]) * 0.2,
    // Lets the ball float, and brings the weather to stone, sky and lake. `weather`
    // is weather.js's snapshot, or null for a clear day.
    update(seconds, weather) {
      lake.follow(group.parent);
      let cloudiness = 0;
      let storminess = 0;
      let glow = 0;
      let rain = 0;
      if (weather !== null && weather !== undefined) {
        cloudiness = numberOr(weather.cloudiness);
        storminess = numberOr(weather.storminess);
        glow = numberOr(weather.lightningGlow);
        rain = numberOr(weather.wetness);
      }
      // As Fishing's pond does for its own painted things.
      day.dayLight.value = 1 - 0.3 * cloudiness;
      day.dayHaze.value = 0.6 * cloudiness + 0.1 * storminess;
      day.dayFlash.value = glow;
      day.hazeColour.value.set(HAZE_COLOUR).multiplyScalar(1 - 0.4 * storminess);
      shared.wetness.value = rain;
      shared.cloudiness.value = cloudiness;
      shared.airShare.value = 1 + 0.9 * cloudiness;
      pond.fog.color.copy(farColour);
      if (!isStill) {
        shared.seconds.value = seconds;
        ball.position.y = 2.1 + 0.12 * Math.sin(seconds * 0.7);
      }
    },
    // A device that turns out to be slow gets a smaller mirror.
    setQuality(nextQuality) {
      if (nextQuality === "low") {
        lake.setSmall();
      }
    },
    setMotionReduced(flag) {
      isStill = flag;
    },
    dispose() {
      shared.cornerNumbers.value.dispose();
      lake.dispose();
      disposeAround(group);
    },
  };
}
