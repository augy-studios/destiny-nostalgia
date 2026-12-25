// Shuro Chi: the toolbox the scene's other files build with (see shuro-chi-scene.js).
// createKit() gives painted materials, batches that join many shapes into one drawing, and
// jointed figures that move while still being one drawing each.
// Everything made here is freed by kit.dispose().

import { clamp, makeNoise, paintBronze, paintDot, paintGrain, paintPlaster, paintRock, paintStone, paintTrim, TRIM_STRIPS } from "./shuro-chi-scene-paint.js";

const MAX_JOINTS = 24;

// Added to a lit material: joints, cloth that sways, parts that shine, a white flash when hit,
// the Taken's black skin ("ink"), and crumbling away.
const VERTEX_NAMES = `
attribute float joint;
uniform mat4 joints[${MAX_JOINTS}];
uniform float moment;
attribute float sway;
attribute float shine;
attribute float glow;
varying float shareShine;
varying float shareGlow;
varying vec3 ownPlace;
`;
const VERTEX_NORMAL = `
mat4 jointMatrix = joints[int(joint + 0.5)];
vec3 objectNormal = mat3(jointMatrix) * normal;
`;
const VERTEX_PLACE = `
vec3 transformed = (jointMatrix * vec4(position, 1.0)).xyz;
transformed.x += sway * sin(moment * 1.7 + position.y * 1.3 + position.x * 0.8);
transformed.z += sway * 0.8 * sin(moment * 1.3 + position.y * 1.7 + 1.0);
shareShine = shine;
shareGlow = glow;
ownPlace = position;
`;
const FRAGMENT_NAMES = `
uniform float moment;
uniform float flash;
uniform float ink;
uniform float crumble;
uniform float shineAmount;
uniform vec3 inkGlow;
uniform vec3 rimColour;
uniform float whiteness;
varying float shareShine;
varying float shareGlow;
varying vec3 ownPlace;
float hashOf(vec3 place) {
  return fract(sin(dot(place, vec3(12.98, 78.23, 37.71))) * 43758.5);
}
float bumpsOf(vec3 place) {
  vec3 cell = floor(place);
  vec3 part = fract(place);
  part = part * part * (3.0 - 2.0 * part);
  float low = mix(mix(hashOf(cell), hashOf(cell + vec3(1, 0, 0)), part.x), mix(hashOf(cell + vec3(0, 1, 0)), hashOf(cell + vec3(1, 1, 0)), part.x), part.y);
  float high = mix(mix(hashOf(cell + vec3(0, 0, 1)), hashOf(cell + vec3(1, 0, 1)), part.x), mix(hashOf(cell + vec3(0, 1, 1)), hashOf(cell + vec3(1, 1, 1)), part.x), part.y);
  return mix(low, high, part.z);
}
`;
const FRAGMENT_SHINE = `
float crumbleEdge = 0.0;
if (crumble > 0.0) {
  float grit = bumpsOf(ownPlace * 3.5) * 0.7 + bumpsOf(ownPlace * 11.0) * 0.3;
  if (grit < crumble) { discard; }
  crumbleEdge = 1.0 - smoothstep(0.0, 0.09, grit - crumble);
}
float edge = pow(max(1.0 - abs(dot(normalize(vViewPosition), normal)), 0.0), 2.2);
if (ink > 0.0) {
  // The Taken: a hole in the shape of a body, with pale light that boils along its edges and limbs.
  // It gathers in the hands and feet; the rest stays nearly black and takes no shine.
  float swirl = bumpsOf(ownPlace * vec3(13.0, 7.0, 13.0) + vec3(0.0, -moment * 1.1, moment * 0.3));
  float fine = bumpsOf(ownPlace * vec3(46.0, 24.0, 46.0) + vec3(moment * 0.5, -moment * 2.3, 0.0));
  float gathered = shareGlow * min(shareGlow, 1.0);
#ifdef STANDARD
  roughnessFactor = mix(roughnessFactor, 1.0, ink);
  metalnessFactor *= 1.0 - ink;
#endif
  float vein = 1.0 - smoothstep(0.0, 0.09, abs(swirl - 0.5));
  float blotch = smoothstep(0.42, 0.86, swirl * 0.6 + fine * 0.4 + min(shareGlow, 1.0) * 0.12 - 0.03);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.004, 0.006, 0.01), ink * 0.965);
  totalEmissiveRadiance += inkGlow * (edge * edge * (0.12 + fine * 0.7) + vein * fine * shareGlow * 0.6 + blotch * blotch * gathered * 1.9 + smoothstep(0.74, 0.92, fine) * (gathered + 0.03) * 0.8) * ink;
}
totalEmissiveRadiance += rimColour * edge;
// Whoever holds a crystal is lit through and through by it.
totalEmissiveRadiance += vec3(0.75, 1.0, 1.0) * whiteness * (0.1 + edge * 1.9);
totalEmissiveRadiance += vColor.rgb * shareShine * shineAmount;
totalEmissiveRadiance += inkGlow * crumbleEdge * 2.5;
totalEmissiveRadiance += vec3(flash);
`;

// How each surface takes the light: how rough and how metallic it is, and how deep its relief goes.
const SKINS = {
  stone: { roughness: 0.62, metalness: 0, relief: 0.8 },
  plaster: { roughness: 0.86, metalness: 0, relief: 1.1 },
  bronze: { roughness: 0.46, metalness: 0.35, relief: 0.7 },
  trim: { roughness: 0.6, metalness: 0.2, relief: 1.3 },
  rock: { roughness: 0.95, metalness: 0, relief: 1.2 },
  grain: { roughness: 0.68, metalness: 0.12, relief: 0.5 },
};

// Large, soft blotches in the room's own space, so that no wall is one colour and the repeats of a
// painted surface don't show.
const MOTTLE = `
#include <map_fragment>
float mottle = texture2D(map, roomPlace.xz * 0.031 + roomPlace.yx * 0.023).g + texture2D(map, roomPlace.zy * 0.067 + roomPlace.xx * 0.029).g;
diffuseColor.rgb *= 0.42 + 0.48 * mottle;
`;

// Makes the toolbox. `quality` is "high", "medium" or "low".
export function createKit(THREE, quality) {
  const noise = makeNoise(77);
  const owned = [];
  // Round things get fewer corners on slower devices.
  let roundness = 0.7;
  let ropeSteps = 2;
  let ropeSides = 4;
  if (quality === "medium") {
    roundness = 0.62;
    ropeSteps = 1.7;
    ropeSides = 4;
  } else if (quality === "low") {
    roundness = 0.3;
    ropeSteps = 0.8;
    ropeSides = 3;
  }

  // How many corners a round thing gets here, never fewer than `least`.
  function corners(count, least) {
    return Math.max(least, Math.round(count * roundness));
  }
  let surfaceSize = 1024;
  let grainSize = 512;
  if (quality === "low") {
    surfaceSize = 512;
    grainSize = 256;
  }

  // Remembers something that must be freed, and gives it back.
  function own(thing) {
    owned.push(thing);
    return thing;
  }

  // A painted canvas as a repeating texture. `isColour` is false for relief, which isn't something to look at.
  function makeTexture(canvas, isColour = true) {
    const texture = own(new THREE.CanvasTexture(canvas));
    if (isColour) {
      texture.colorSpace = THREE.SRGBColorSpace;
    }
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    return texture;
  }
  const textures = { dot: makeTexture(paintDot(128)) };
  const reliefs = {};
  for (const [name, paint, size] of [["stone", paintStone, surfaceSize], ["plaster", paintPlaster, surfaceSize], ["bronze", paintBronze, grainSize], ["trim", paintTrim, surfaceSize], ["rock", paintRock, grainSize], ["grain", paintGrain, grainSize]]) {
    const { colours, relief } = paint(size, noise);
    textures[name] = makeTexture(colours);
    reliefs[name] = makeTexture(relief, false);
  }

  // A lit material with one of the painted surfaces, tinted by each shape's own colour. Slow devices get a
  // simpler one without highlights. `isStill` is true for the rooms themselves, which get blotches in the
  // room's own space.
  function surface(name, isStill, options) {
    const skin = SKINS[name];
    const settings = Object.assign({ map: textures[name], normalMap: reliefs[name], vertexColors: true, side: THREE.DoubleSide }, options);
    let material = null;
    if (quality === "low") {
      material = new THREE.MeshLambertMaterial(settings);
    } else {
      material = new THREE.MeshStandardMaterial(Object.assign({ roughness: skin.roughness, metalness: skin.metalness }, settings));
    }
    material.normalScale.set(skin.relief, skin.relief);
    if (isStill) {
      material.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", "#include <common>\nvarying vec3 roomPlace;")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nroomPlace = (modelMatrix * vec4(position, 1.0)).xyz;");
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", "#include <common>\nvarying vec3 roomPlace;")
          .replace("#include <map_fragment>", MOTTLE);
      };
    }
    material.customProgramCacheKey = () => {
      return "shuro-room-" + isStill;
    };
    return own(material);
  }

  // Lays one strip of the trim along a box: along its longer side, and across the other.
  function layStrip(shape, name) {
    const [low, high] = TRIM_STRIPS[name];
    const place = shape.attributes.position;
    const normal = shape.attributes.normal;
    const map = shape.attributes.uv;
    shape.computeBoundingBox();
    const { min, max } = shape.boundingBox;
    const axes = ["x", "y", "z"];
    const spans = axes.map((axis) => {
      return max[axis] - min[axis];
    });
    for (let index = 0; index < place.count; index += 1) {
      const facing = [Math.abs(normal.getX(index)), Math.abs(normal.getY(index)), Math.abs(normal.getZ(index))];
      const own = [place.getX(index), place.getY(index), place.getZ(index)];
      const flat = facing.indexOf(Math.max(...facing));
      let [along, across] = [0, 1, 2].filter((axis) => {
        return axis !== flat;
      });
      if (spans[along] < spans[across]) {
        [along, across] = [across, along];
      }
      const share = (own[across] - min[axes[across]]) / Math.max(0.001, spans[across]);
      map.setXY(index, own[along] / (4 * clamp(spans[across], 0.55, 2.4)) + 0.13, low + (high - low) * share);
    }
  }

  // Joins shapes into one mesh. add(shape, options):
  //   at, turn, size   where it goes, how it's turned (radians, and the order to turn it in when that
//                    isn't x, y, z) and stretched
  //   colour           its colour; `worn` (0 to 1) is how blotchy that colour is
  //   rough            metres its surface is pushed about, so no edge is quite straight
  //   joint, sway, shine, glow   for figures: see makeFigure. `glow` is how much of the Taken's light boils there
  //   strip            for trim: which strip of the picture it shows, run along its longest side
  //   keepsMap         true to keep the shape's own texture places
  function makeBatch(mapSize) {
    const pieces = [];
    let vertexCount = 0;
    let indexCount = 0;

    function add(shape, options) {
      const settings = Object.assign({ at: [0, 0, 0], turn: [0, 0, 0], size: [1, 1, 1], colour: 0xffffff, worn: 0.35, rough: 0, joint: 0, sway: 0, shine: 0, glow: 0.25, strip: null, keepsMap: false }, options);
      const place = shape.attributes.position;
      if (settings.rough > 0) {
        for (let index = 0; index < place.count; index += 1) {
          const x = place.getX(index);
          const y = place.getY(index);
          const z = place.getZ(index);
          const seed = settings.at[0] * 3.1 + settings.at[2] * 1.7 + settings.at[1];
          place.setXYZ(
            index,
            x + (noise.cloud(y * 1.7 + seed, z * 1.7 + 9) - 0.5) * 2 * settings.rough,
            y + (noise.cloud(x * 1.7 + seed, z * 1.7 + 33) - 0.5) * 2 * settings.rough,
            z + (noise.cloud(x * 1.7 + seed, y * 1.7 + 71) - 0.5) * 2 * settings.rough,
          );
        }
        shape.computeVertexNormals();
      }
      if (settings.strip !== null) {
        layStrip(shape, settings.strip);
        settings.keepsMap = true;
      }
      const matrix = new THREE.Matrix4().compose(
        new THREE.Vector3(...settings.at),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...settings.turn)),
        new THREE.Vector3(...settings.size),
      );
      shape.applyMatrix4(matrix);
      pieces.push({ shape, settings });
      vertexCount += shape.attributes.position.count;
      if (shape.index === null) {
        indexCount += shape.attributes.position.count;
      } else {
        indexCount += shape.index.count;
      }
    }

    // The joined shape, with everything the materials here need.
    function join() {
      const places = new Float32Array(vertexCount * 3);
      const normals = new Float32Array(vertexCount * 3);
      const maps = new Float32Array(vertexCount * 2);
      const colours = new Float32Array(vertexCount * 3);
      const jointNumbers = new Float32Array(vertexCount);
      const sways = new Float32Array(vertexCount);
      const shines = new Float32Array(vertexCount);
      const glows = new Float32Array(vertexCount);
      const indices = new Uint32Array(indexCount);
      const colour = new THREE.Color();
      let vertex = 0;
      let corner = 0;
      for (const { shape, settings } of pieces) {
        const position = shape.attributes.position;
        const normal = shape.attributes.normal;
        colour.set(settings.colour);
        const { tones } = shape.userData;
        const count = position.count;
        for (let index = 0; index < count; index += 1) {
          const x = position.getX(index);
          const y = position.getY(index);
          const z = position.getZ(index);
          const target = vertex + index;
          places.set([x, y, z], target * 3);
          const normalX = normal.getX(index);
          const normalY = normal.getY(index);
          const normalZ = normal.getZ(index);
          normals.set([normalX, normalY, normalZ], target * 3);
          if (settings.keepsMap) {
            maps.set([shape.attributes.uv.getX(index), shape.attributes.uv.getY(index)], target * 2);
          } else if (Math.abs(normalY) > 0.6) {
            maps.set([x / mapSize, z / mapSize], target * 2);
          } else if (Math.abs(normalX) > Math.abs(normalZ)) {
            maps.set([z / mapSize, y / mapSize], target * 2);
          } else {
            maps.set([x / mapSize, y / mapSize], target * 2);
          }
          let blotch = 1 + (noise.cloud(x * 0.9 + z * 0.6 + 40, y * 0.9 + z * 0.5 + 40) - 0.5) * 2 * settings.worn;
          if (tones !== undefined) {
            blotch *= tones[index];
          }
          colours.set([colour.r * blotch, colour.g * blotch, colour.b * blotch], target * 3);
          jointNumbers[target] = settings.joint;
          sways[target] = settings.sway;
          if (typeof settings.sway === "function") {
            sways[target] = settings.sway(x, y, z);
          }
          shines[target] = settings.shine;
          glows[target] = settings.glow;
          if (typeof settings.glow === "function") {
            glows[target] = settings.glow(x, y, z);
          }
        }
        if (shape.index === null) {
          for (let index = 0; index < count; index += 1) {
            indices[corner] = vertex + index;
            corner += 1;
          }
        } else {
          for (let index = 0; index < shape.index.count; index += 1) {
            indices[corner] = vertex + shape.index.getX(index);
            corner += 1;
          }
        }
        vertex += count;
        shape.dispose();
      }
      const joined = own(new THREE.BufferGeometry());
      joined.setAttribute("position", new THREE.BufferAttribute(places, 3));
      joined.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
      joined.setAttribute("uv", new THREE.BufferAttribute(maps, 2));
      joined.setAttribute("color", new THREE.BufferAttribute(colours, 3));
      joined.setAttribute("joint", new THREE.BufferAttribute(jointNumbers, 1));
      joined.setAttribute("sway", new THREE.BufferAttribute(sways, 1));
      joined.setAttribute("shine", new THREE.BufferAttribute(shines, 1));
      joined.setAttribute("glow", new THREE.BufferAttribute(glows, 1));
      joined.setIndex(new THREE.BufferAttribute(indices, 1));
      return joined;
    }

    // Short ways to add the common shapes.
    function box(width, height, depth, options) {
      let steps = 1;
      if (options.rough > 0) {
        steps = corners(3, 1);
      }
      add(new THREE.BoxGeometry(width, height, depth, steps, steps, steps), options);
    }
    function tube(topRadius, bottomRadius, height, sides, options) {
      add(new THREE.CylinderGeometry(topRadius, bottomRadius, height, corners(sides, 4), 1), options);
    }
    function ball(radius, detail, options) {
      add(new THREE.SphereGeometry(radius, corners(detail * 2, 5), corners(detail, 3)), options);
    }
    function hoop(radius, thickness, sides, options) {
      add(new THREE.TorusGeometry(radius, thickness, corners(6, 3), corners(sides, 7)), options);
    }
    // A rope, pipe or rib through a list of places.
    function rope(points, thickness, options) {
      const curve = new THREE.CatmullRomCurve3(points.map((point) => {
        return new THREE.Vector3(...point);
      }));
      add(new THREE.TubeGeometry(curve, Math.ceil(points.length * ropeSteps), thickness, ropeSides), options);
    }
    return { add, box, tube, ball, hoop, rope, join };
  }

  // A material with the figure parts above. Returns { material, uniforms }.
  function figureMaterial(surfaceName) {
    const material = surface(surfaceName, false, {});
    const joints = [];
    for (let index = 0; index < MAX_JOINTS; index += 1) {
      joints.push(new THREE.Matrix4());
    }
    const uniforms = {
      joints: { value: joints }, moment: { value: 0 }, flash: { value: 0 }, ink: { value: 0 }, crumble: { value: 0 }, shineAmount: { value: 1 },
      inkGlow: { value: new THREE.Color(0.3, 0.88, 0.9) }, rimColour: { value: new THREE.Color(0, 0, 0) }, whiteness: { value: 0 },
    };
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\n" + VERTEX_NAMES)
        .replace("#include <beginnormal_vertex>", VERTEX_NORMAL)
        .replace("#include <begin_vertex>", VERTEX_PLACE);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\n" + FRAGMENT_NAMES)
        .replace("#include <emissivemap_fragment>", FRAGMENT_SHINE);
    };
    material.customProgramCacheKey = () => {
      return "shuro-figure";
    };
    return { material, uniforms };
  }

  // A jointed figure that is one drawing. `joints` is [{ name, parent, at }], parents first.
  // `shape` is a joined batch whose pieces were placed relative to their own joint (by its number
  // in the list). Turn figure.joints[name].rotation, then call figure.settle(moment).
  function makeFigure(joints, shape) {
    const { material, uniforms } = figureMaterial("grain");
    const mesh = new THREE.Mesh(shape, material);
    mesh.frustumCulled = false;
    const root = new THREE.Group();
    const byName = {};
    const list = [];
    for (const joint of joints) {
      const node = new THREE.Group();
      node.position.set(...joint.at);
      if (joint.parent === null) {
        root.add(node);
      } else {
        byName[joint.parent].add(node);
      }
      byName[joint.name] = node;
      list.push(node);
    }

    // Works out where every joint is now.
    function settle(moment) {
      root.updateMatrixWorld(true);
      list.forEach((node, index) => {
        uniforms.joints.value[index].copy(node.matrixWorld);
      });
      uniforms.moment.value = moment;
    }
    settle(0);
    return { mesh, joints: byName, uniforms, settle };
  }

  // A material that only shines: glows, beams and rings. `fragment` works out `result` (rgb and
  // strength) from `place` (the shape's texture place) and the uniforms.
  function glowMaterial(uniforms, names, fragment, options) {
    const settings = Object.assign({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 place; varying vec3 facing; varying vec3 towards; varying vec3 spot;
        void main() { place = uv; vec4 seen = modelViewMatrix * vec4(position, 1.0); facing = normalize(normalMatrix * normal); towards = normalize(-seen.xyz); spot = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * seen; }`,
      fragmentShader: `varying vec2 place; varying vec3 facing; varying vec3 towards; varying vec3 spot; ${names}
        void main() { vec4 result = vec4(0.0); ${fragment} gl_FragColor = result; }`,
    }, options);
    return own(new THREE.ShaderMaterial(settings));
  }

  // Frees everything the toolbox made.
  function dispose() {
    for (const thing of owned) {
      thing.dispose();
    }
    owned.length = 0;
  }
  return { THREE, quality, noise, textures, own, makeTexture, surface, makeBatch, figureMaterial, makeFigure, glowMaterial, dispose };
}
