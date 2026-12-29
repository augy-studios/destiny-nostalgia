// Explore: the whole of the Sunken Lair round its fishing spot, as it is in the
// Grasp of Avarice: a drowned cave under a great hole in the rock, in which the
// Fallen have built a harbour, with a red balloon of cloth and steel on cables
// over the water.
//
// One stands on the bank under the roof. In front, over the lake, hangs the balloon;
// on the left are the camps on their shelves, in the middle the island with its hut
// on stilts, on the right the dock with the white dome and the cranes, and behind
// it the mossy shelves with the pool and the falls. Behind the bank a passage leads
// to a small cave of blue crystal. Outside is a hill of dark rock in a sea of mist.
//
// The pond (js/fishing/ponds/sunken-lair.js) paints nearly all of that on flat
// sheets for one who stands still. Here only its water, its sky and its light stay;
// everything else is built again, whole and in its true size.
//
// Called by pond-world.js; around-kit.js says what goes in and what comes out.

import { countFor } from "../../fishing/scene-parts.js";
import { seededRandom } from "../../fishing/fish-models.js";
import { contentQualityFor, disposeAround, makePacer } from "./around-kit.js";
import { ROCK, buildBank, buildBankStones, buildFarHills, buildPassage, buildShelves, buildSkin, rockDepthAt } from "./sunken-lair-around-cave.js";
import { buildFarCamps } from "./sunken-lair-around-camps-far.js";
import { buildBankCamp, buildDock, buildIsland } from "./sunken-lair-around-camps.js";
import { makeGroundAt } from "./sunken-lair-around-ground.js";
import { makeAir, makeSolidMaterial, makeSurfaces, makeTilingNoise } from "./sunken-lair-around-look.js";
import { LAKE_LEVEL, WALK_HUTS, insideBy, mix, rimAt, smooth, turnOf } from "./sunken-lair-around-plan.js";
import { buildPlants, buildPool, makeFalls } from "./sunken-lair-around-plants.js";
import { TIERS, TIER_SHARE, makeWorks } from "./sunken-lair-around-shapes.js";
import { buildBalloon } from "./sunken-lair-around-sphere.js";

// The hill stands in the mist, which lies this far below the lake.
export const MIST_SEA = { level: 38, halfWidth: 190, halfDepth: 215, middleZ: -90, white: "#aeb3bd", gap: "#7f8794", paintClouds };
// How far there is anything to stand on.
const LAND_REACH = 330;

// Paints the cloud of the mist: red is how high it stands, green how light it is.
function paintClouds(THREE, quality) {
  const size = countFor(quality, 256, 192, 128);
  const random = seededRandom(3127);
  const layers = [[4, 0.5], [9, 0.28], [21, 0.15], [46, 0.07]].map(([cells, share]) => {
    return [makeTilingNoise(random, cells), share];
  });
  const heightAt = (across, down) => {
    return layers.reduce((total, [noiseAt, share]) => {
      return total + noiseAt(across, down) * share;
    }, 0);
  };
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const height = heightAt(column / size, row / size);
      const light = 0.5 + (height - heightAt((column + 3) / size, (row - 2) / size)) * 4.4;
      const spot = (row * size + column) * 4;
      image.data[spot] = 255 * Math.min(1, Math.max(0, height * 1.5 - 0.25));
      image.data[spot + 1] = 255 * Math.min(1, Math.max(0, light));
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// Puts away what the pond only painted, or built small for one point of view.
function clearPond(pond) {
  pond.group.traverse((object) => {
    if (object.isMesh === true && object !== pond.sky.mesh) {
      object.visible = false;
    }
  });
}

/* ------------------------------------------------------------------ */
/* The lake                                                             */
/* ------------------------------------------------------------------ */

// What the lake mirrors: the dark cave, and the light that falls in through the
// hole in its roof.
const MIRRORED = `vec3 mirroredSky(vec3 direction, vec3 origin) {
  vec3 dark = mix(vec3(0.050, 0.070, 0.135), vec3(0.020, 0.022, 0.036), smoothstep(0.05, 0.55, direction.y));
  vec2 through = origin.xz + direction.xz * (42.0 / max(direction.y, 0.04));
  float gap = length((through - vec2(-6.0, -105.0)) / vec2(46.0, 66.0));
  vec2 toBalloon = origin.xz + direction.xz * (60.0 / max(direction.y, 0.04));
  vec3 bright = mix(vec3(0.125, 0.128, 0.17), vec3(0.105, 0.045, 0.055), smoothstep(42.0, 24.0, length(toBalloon - vec2(-6.8, -117.4))));
  return mix(bright, dark, smoothstep(0.35, 1.7, gap));
}
vec3 oldMirroredSky(vec3 direction, vec3 origin) {`;

// The lake fills the cave from wall to wall, which the pond's own sheet does not, so
// this one takes its place, in the same material without the pond's near shore.
// Returns { mesh, follow(scene) }; follow() keeps up with the pond's own water.
function makeLake(THREE, quality) {
  const cell = countFor(quality, 3.2, 4.4, 8);
  const across = Math.ceil(190 / cell);
  const back = Math.ceil(212 / cell);
  const positions = [];
  const indices = [];
  for (let row = 0; row <= back; row += 1) {
    for (let column = 0; column <= across; column += 1) {
      positions.push(-104 + column * cell, 0, -210 + row * cell);
    }
  }
  for (let row = 0; row < back; row += 1) {
    for (let column = 0; column < across; column += 1) {
      if (insideBy(-104 + (column + 0.5) * cell, -210 + (row + 0.5) * cell) < -5 - cell) {
        continue;
      }
      const here = row * (across + 1) + column;
      indices.push(here, here + across + 1, here + 1, here + 1, here + across + 1, here + across + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  mesh.name = "around-lake";
  mesh.position.y = LAKE_LEVEL;
  let source = null;

  // Makes the material out of the pond's own, whose shore it leaves out.
  function takeMaterial(material) {
    const old = mesh.material;
    const openWater = (shader) => {
      return shader
        .replace(/float waterShoreDistance\(vec2 point\) \{/, "float waterShoreDistance(vec2 point) {\n  return 40.0;")
        .replace(/float waterNearShore\(vec2 point\) \{/, "float waterNearShore(vec2 point) {\n  return 0.0;");
    };
    const fragment = openWater(material.fragmentShader).replace("vec3 mirroredSky(vec3 direction, vec3 origin) {", MIRRORED)
      // No sun reaches the water, so it does not glint.
      .replace("float fogAmount =", "gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.100, 0.136, 0.198) * mix(0.17, 1.06, smoothstep(8.0, 105.0, length(cameraPosition - vWorld))), 0.64);\n  float fogAmount =")
      .replace("colour += uSunColour * uGlint *", "colour += 0.05 * uSunColour * uGlint *");
    mesh.material = new THREE.ShaderMaterial({ uniforms: material.uniforms, vertexShader: openWater(material.vertexShader), fragmentShader: fragment, defines: Object.assign({}, material.defines), side: THREE.DoubleSide });
    old.dispose();
  }

  // Finds the pond's water once it is there, puts it away, follows its quality.
  function follow(scene) {
    if (source === null && scene !== null) {
      scene.traverse((object) => {
        if (object !== mesh && object.isMesh === true && Array.isArray(object.material) && object.material[0].uniforms !== undefined && object.material[0].uniforms.uWaterTime !== undefined) {
          source = object;
        }
      });
      if (source !== null) {
        source.updateWorldMatrix(true, false);
        mesh.position.y = source.matrixWorld.elements[13];
      }
    }
    if (source === null) {
      return;
    }
    source.visible = false;
    const wanted = source.material[0];
    if (mesh.material.isShaderMaterial !== true || JSON.stringify(mesh.material.defines) !== JSON.stringify(wanted.defines)) {
      takeMaterial(wanted);
    }
  }
  return { mesh, follow };
}

/* ------------------------------------------------------------------ */
/* All of it                                                            */
/* ------------------------------------------------------------------ */

// How far out of the cave a place is: 0 in it or in its rock, 1 out over the hill.
// `hill` is how high the hill stands there.
function outsideAt(place, hill) {
  const rim = rimAt(turnOf(place.x, place.z));
  const over = smooth(rim.high - 14, rim.high + 8, place.y);
  if (insideBy(place.x, place.z) > -3) {
    return over;
  }
  return Math.max(over, smooth(hill - 4, hill, place.y));
}

// How far a place is inside one of the great huts: 1 in it, 0 out of it.
function hutShareAt(place) {
  let share = 0;
  for (const hut of Object.values(WALK_HUTS)) {
    if (place.y > hut.y - 0.5 && place.y < hut.y + hut.high) {
      share = Math.max(share, 1 - smooth(hut.radius - 1, hut.radius + 1, Math.hypot(place.x - hut.x, place.z - hut.z)));
    }
  }
  return share;
}

// The stone close round someone who flies through the rock itself, so that there is
// never a hollow shell to look into. The deeper one is, the closer it comes. It is
// always drawn, tiny where it is not needed, and so it also tells where the eye is.
// Returns { mesh, eye }.
function makeStoneAround(THREE, solid, groundAt) {
  const eye = new THREE.Vector3(0, 4, 0);
  const works = makeWorks(THREE, 1);
  works.into("stone");
  works.stone([0, 0, 0], [2, 2, 2], ROCK, 12, 2);
  const mesh = works.build(solid)[0];
  mesh.frustumCulled = false;
  mesh.onBeforeRender = (renderer, scene, camera) => {
    eye.setFromMatrixPosition(camera.matrixWorld);
    const deep = rockDepthAt(eye, groundAt(eye.x, eye.z, 400).height);
    let size = 0.0001;
    if (deep > 0) {
      size = mix(130, 7, smooth(0, 7, deep));
    }
    mesh.matrixWorld.makeScale(size, size, size).setPosition(eye);
  };
  return { mesh, eye };
}

// Called by pond-world.js; see around-kit.js for what goes in and comes out.
export async function buildAround(THREE, options) {
  const { pond, onProgress } = options;
  const quality = contentQualityFor(options.quality);
  let isStill = options.isMotionReduced === true;
  const breathe = makePacer(options.rest);
  const group = new THREE.Group();
  group.name = "around-sunken-lair";
  clearPond(pond);
  const countOf = (high, medium, low) => {
    return countFor(quality, high, medium, low);
  };

  const surfaces = await makeSurfaces(THREE, quality, breathe);
  onProgress(0.3);
  const air = makeAir(THREE);
  const solid = makeSolidMaterial(THREE, surfaces, air, quality);
  const works = makeWorks(THREE, countOf(2, 1, 0));
  const steps = [buildSkin, buildBank, buildBankStones, buildShelves, buildPassage, buildFarHills, buildBalloon, buildBankCamp, buildIsland, buildDock, buildFarCamps, buildPool, buildPlants];
  for (let index = 0; index < steps.length; index += 1) {
    steps[index](works, countOf, THREE);
    await breathe();
    onProgress(0.3 + (0.5 * (index + 1)) / steps.length);
  }
  const groundAt = makeGroundAt(works);
  await breathe();
  const { mesh: stone, eye } = makeStoneAround(THREE, solid, groundAt);
  group.add(stone);
  const outer = [];
  const inner = [];
  const small = [];
  for (const mesh of works.build(solid)) {
    if (/-(hill|far)/.test(mesh.name)) {
      outer.push(mesh);
    } else if (mesh.name.includes(":")) {
      mesh.geometry.computeBoundingBox();
      const tier = mesh.name.slice("around-".length, mesh.name.indexOf(":"));
      small.push({ mesh, reach: TIERS[tier] * TIER_SHARE[countOf(2, 1, 0)] });
    } else {
      inner.push(mesh);
    }
    group.add(mesh);
  }
  group.add(makeFalls(THREE, air, solid.uniforms.cornerNumbers.value));
  onProgress(0.9);
  const lake = makeLake(THREE, quality);
  group.add(lake.mesh);
  lake.follow(pond.group.parent);
  onProgress(1);

  const sky = pond.sky.uniforms;
  const caveAir = new THREE.Color("#4a5a86");
  const outsideAir = new THREE.Color("#a7adb6");
  // The sky over the hole is a white glare; from outside it is a pale, quiet one.
  const glare = new THREE.Color("#e9e6e2");
  const paleTop = new THREE.Color("#8f9bab");
  const paleLow = new THREE.Color("#c3c4c4");
  const plainDensity = pond.fog.density;
  let clock = 0;
  return {
    group,
    sheets: [],
    groundAt,
    groundReach: LAND_REACH,
    // The cave drips now and then, but not in the huts: 1 inside one, 0 elsewhere.
    drynessAt: hutShareAt,
    // Moves the water and the leaves, and changes the air between the cave and the
    // open hill.
    update(seconds) {
      lake.follow(group.parent);
      if (!isStill) {
        clock = seconds;
      }
      air.uTime.value = clock;
      // Low down in the cave nobody sees the hill, and from beside the hill nobody
      // sees into the cave.
      const inside = insideBy(eye.x, eye.z);
      for (const mesh of outer) {
        mesh.visible = inside < 3 || eye.y > 14;
      }
      for (const mesh of inner) {
        mesh.visible = inside > -60 || eye.y > 40;
      }
      // The small things of a camp are only drawn for someone close by.
      for (const { mesh, reach } of small) {
        mesh.visible = mesh.geometry.boundingBox.distanceToPoint(eye) < reach;
      }
      const outside = outsideAt(eye, groundAt(eye.x, eye.z, 400).height);
      air.uCameraOut.value = outside;
      air.uAir.value = Math.min(2, Math.max(0.5, pond.fog.density / Math.max(0.0001, plainDensity)));
      pond.fog.color.copy(caveAir).lerp(outsideAir, outside);
      sky.zenithColour.value.copy(glare).lerp(paleTop, outside);
      sky.horizonColour.value.copy(glare).lerp(paleLow, outside);
      sky.hazeColour.value.copy(glare).lerp(paleLow, outside);
      sky.cumulusAmount.value = 0.25 * outside;
      sky.cirrusAmount.value = 0.3 * outside;
      sky.glowStrength.value = 0.25;
    },
    // Everything is one mesh for each corner of the cave, so there is nothing to
    // thin out on a device that turns out to be slow.
    setQuality() {},
    setMotionReduced(flag) {
      isStill = flag;
    },
    dispose() {
      // The lake's uniforms are the pond's own, so only its material goes.
      disposeAround(group);
    },
  };
}
