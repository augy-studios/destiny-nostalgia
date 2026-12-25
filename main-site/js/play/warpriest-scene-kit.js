// Warpriest: the toolbox its other files build with (see warpriest-scene.js).
// createKit() gives painted materials lit by the lamps in warpriest-scene-light.js, batches that join many shapes into one
// drawing, and jointed figures that move while still being one drawing each.
// Everything made here is freed by kit.dispose().

import { createLamps } from "./warpriest-scene-light.js";
import { clamp, makeNoise, paintDot } from "./warpriest-scene-paint.js";
import { createPainter, SURFACE_NAMES, TRIM_STRIPS } from "./warpriest-scene-surfaces.js";

const MAX_JOINTS = 24;

// Added to a lit material: joints, cloth that sways, parts that shine, a white flash when hit,
// the Taken's black skin ("ink"), and crumbling away.
const VERTEX_NAMES = `
attribute float joint;
uniform mat4 joints[${MAX_JOINTS}];
uniform float moment;
attribute float sway;
attribute float shine; // Below 0 it is how worn that place is instead.
varying float shareShine;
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
ownPlace = position;
`;
const FRAGMENT_NAMES = `
uniform float moment;
uniform float flash;
uniform float ink;
uniform float crumble;
uniform float shineAmount;
uniform vec3 wornColour;
uniform float wornMost;
varying float shareShine;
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
if (shareShine < 0.0) {
  // Worn edges, chipped pale: in some stretches hardly at all, in others far in over the face.
  float stretch = bumpsOf(ownPlace * 9.0 + 3.0);
  float chip = bumpsOf(ownPlace * 34.0) * 0.6 + bumpsOf(ownPlace * 104.0) * 0.4;
  float scuff = smoothstep(0.0, 0.16, -shareShine - 0.36 - stretch * 0.62 - (chip - 0.5) * 0.8) * wornMost;
  diffuseColor.rgb = mix(diffuseColor.rgb, wornColour * (0.42 + 0.85 * texture2D(map, vMapUv).g) * (0.8 + 0.3 * chip), scuff);
}
float crumbleEdge = 0.0;
if (crumble > 0.0) {
  float grit = bumpsOf(ownPlace * 3.5) * 0.7 + bumpsOf(ownPlace * 11.0) * 0.3;
  if (grit < crumble) { discard; }
  crumbleEdge = 1.0 - smoothstep(0.0, 0.09, grit - crumble);
}
if (ink > 0.0) {
  float swirl = bumpsOf(ownPlace * 2.6 + vec3(0.0, moment * 0.5, moment * 0.2));
  float vein = 1.0 - smoothstep(0.0, 0.06, abs(swirl - 0.5));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.006, 0.008, 0.016), ink * 0.92);
  float edge = pow(max(1.0 - abs(dot(normalize(vViewPosition), normal)), 0.0), 2.6);
  totalEmissiveRadiance += (vec3(0.5, 0.66, 0.9) * edge * 1.1 + vec3(0.7, 0.85, 1.0) * vein * 0.3) * ink;
}
totalEmissiveRadiance += vColor.rgb * max(0.0, shareShine) * shineAmount;
totalEmissiveRadiance += vec3(1.0, 0.42, 0.24) * crumbleEdge * 2.5;
totalEmissiveRadiance += vec3(flash);
`;

// How each surface takes the light: how wet it is (0 to 1), how tight its shine is, how deep its relief.
const SKINS = {
  rock: { wet: 0.42, gloss: 46, relief: 0.8 },
  slate: { wet: 0.27, gloss: 60, relief: 0.8 },
  flagstone: { wet: 0.1, gloss: 12, relief: 0.9 },
  plaster: { wet: 0.07, gloss: 12, relief: 1 },
  trim: { wet: 0.16, gloss: 18, relief: 1.1 },
  bone: { wet: 0.05, gloss: 10, relief: 1.25 },
  grain: { wet: 0.3, gloss: 22, relief: 0.4 },
  armour: { wet: 0.17, gloss: 16, relief: 0.7 },
  sinew: { wet: 0.22, gloss: 30, relief: 0.7 },
  rag: { wet: 0.02, gloss: 8, relief: 0.4 },
};

// Large, soft blotches in the room's own space, so that no wall is one colour and the repeats of a
// painted surface don't show.
const MOTTLE = `
#include <map_fragment>
float mottle = texture2D(map, roomPlace.xz * 0.021 + roomPlace.yx * 0.017).g + texture2D(map, roomPlace.zy * 0.057 + roomPlace.xx * 0.023).g;
diffuseColor.rgb *= 0.45 + 0.5 * mottle;
`;

// Makes the toolbox. `quality` is "high", "medium" or "low", `renderer` paints the surfaces, and `clay` makes the shapes that
// were modelled beforehand (see warpriest-scene-clay.js).
export function createKit(THREE, quality, renderer, clay) {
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
  let armourSize = 1152;
  if (quality === "medium") {
    surfaceSize = 768;
    armourSize = 768;
  } else if (quality === "low") {
    surfaceSize = 512;
    grainSize = 256;
    armourSize = 512;
  }

  // How many points wide and high each surface is painted, where it isn't surfaceSize.
  const sizes = { grain: grainSize, armour: armourSize, sinew: grainSize / 2, rag: grainSize };
  for (const name of SURFACE_NAMES) {
    if (sizes[name] === undefined) {
      sizes[name] = surfaceSize;
    }
  }

  // Remembers something that must be freed, and gives it back.
  function own(thing) {
    owned.push(thing);
    return thing;
  }

  const dot = own(new THREE.CanvasTexture(paintDot(128)));
  dot.colorSpace = THREE.SRGBColorSpace;
  // The painted surfaces: each has a picture of its colours and one of its relief. They stay empty until paint() is called.
  const painter = createPainter(THREE, renderer, own, noise);
  const textures = { dot };
  const reliefs = {};
  for (const name of SURFACE_NAMES) {
    const { colours, relief } = painter.prepare(name, sizes[name]);
    textures[name] = colours;
    reliefs[name] = relief;
  }
  const lamps = createLamps(THREE, own, quality);

  // A lit material with one of the painted surfaces, tinted by each shape's own colour. `isStill` is
  // true for the hall itself, which gets blotches in the room's own space.
  function surface(name, isStill, options) {
    const skin = SKINS[name];
    const material = new THREE.MeshLambertMaterial(Object.assign({ map: textures[name], normalMap: reliefs[name], vertexColors: true, side: THREE.DoubleSide }, options));
    material.normalScale.set(skin.relief, skin.relief);
    const skinUniforms = { wet: { value: skin.wet }, gloss: { value: skin.gloss }, rimColour: { value: new THREE.Color(0x000000) }, fillColour: { value: new THREE.Color(0x000000) } };
    material.onBeforeCompile = (shader) => {
      lamps.light(shader, skinUniforms);
      if (isStill) {
        shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", MOTTLE);
      }
    };
    material.customProgramCacheKey = () => {
      return "warpriest-room-" + isStill;
    };
    return { material: own(material), skinUniforms };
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
  //   joint, sway, shine   for figures: see makeFigure
  //   strip            for trim: which strip of the picture it shows, run along its longest side
  //   keepsLook        true to keep the way its own faces take the light when it is rough
  //   keepsMap         true to keep the shape's own texture places
  function makeBatch(mapSize) {
    const pieces = [];
    let vertexCount = 0;
    let indexCount = 0;

    function add(shape, options) {
      const settings = Object.assign({ at: [0, 0, 0], turn: [0, 0, 0], size: [1, 1, 1], colour: 0xffffff, worn: 0.35, rough: 0, joint: 0, sway: 0, shine: 0, strip: null, keepsMap: false, keepsLook: false }, options);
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
        if (!settings.keepsLook) {
          shape.computeVertexNormals();
        }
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
      const indices = new Uint32Array(indexCount);
      const colour = new THREE.Color();
      let vertex = 0;
      let corner = 0;
      for (const { shape, settings } of pieces) {
        const position = shape.attributes.position;
        const normal = shape.attributes.normal;
        colour.set(settings.colour);
        const { tones, wear } = shape.userData;
        const count = position.count;
        for (let index = 0; index < count; index += 1) {
          const target = vertex + index;
          const at = target * 3;
          const x = position.getX(index);
          const y = position.getY(index);
          const z = position.getZ(index);
          places[at] = x;
          places[at + 1] = y;
          places[at + 2] = z;
          const normalX = normal.getX(index);
          const normalY = normal.getY(index);
          normals[at] = normalX;
          normals[at + 1] = normalY;
          normals[at + 2] = normal.getZ(index);
          let across = x / mapSize;
          let up = y / mapSize;
          if (settings.keepsMap) {
            across = shape.attributes.uv.getX(index);
            up = shape.attributes.uv.getY(index);
          } else if (Math.abs(normalY) > 0.6) {
            up = z / mapSize;
          } else if (Math.abs(normalX) > Math.abs(normals[at + 2])) {
            across = z / mapSize;
          }
          maps[target * 2] = across;
          maps[target * 2 + 1] = up;
          let blotch = 1 + (noise.cloud(x * 0.9 + z * 0.6 + 40, y * 0.9 + z * 0.5 + 40) - 0.5) * 2 * settings.worn;
          if (tones !== undefined) {
            blotch *= tones[index];
          }
          colours[at] = colour.r * blotch;
          colours[at + 1] = colour.g * blotch;
          colours[at + 2] = colour.b * blotch;
          jointNumbers[target] = settings.joint;
          sways[target] = settings.sway;
          if (typeof settings.sway === "function") {
            sways[target] = settings.sway(x, y, z);
          }
          shines[target] = settings.shine;
          if (wear !== undefined) {
            shines[target] = -wear[index];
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

  // A material with the figure parts above. Returns { material, uniforms, skinUniforms, shade }, where `shade`
  // makes the material that draws its shadow.
  function figureMaterial(surfaceName, options = {}) {
    const { material, skinUniforms } = surface(surfaceName, false, options);
    const lightUp = material.onBeforeCompile;
    const joints = [];
    for (let index = 0; index < MAX_JOINTS; index += 1) {
      joints.push(new THREE.Matrix4());
    }
    const uniforms = {
      joints: { value: joints }, moment: { value: 0 }, flash: { value: 0 }, ink: { value: 0 }, crumble: { value: 0 }, shineAmount: { value: 1 }, wornColour: { value: new THREE.Color(0xffffff) }, wornMost: { value: 0.8 },
    };
    material.onBeforeCompile = (shader) => {
      lightUp(shader);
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
      return "warpriest-figure";
    };
    function shade() {
      return lamps.distanceMaterial({ joints: uniforms.joints, moment: uniforms.moment }, VERTEX_NAMES, "mat4 jointMatrix = joints[int(joint + 0.5)];" + VERTEX_PLACE);
    }
    return { material, uniforms, skinUniforms, shade };
  }

  // A jointed figure that is one drawing. `joints` is [{ name, parent, at }], parents first.
  // `shape` is a joined batch whose pieces were placed relative to their own joint (by its number
  // in the list). Its other parts, { shape, surface, options }, are drawn with it, each with a surface of its own; the
  // figure's `parts` are their materials, in the same order. Turn figure.joints[name].rotation, then call figure.settle(moment).
  function makeFigure(joints, shape, surfaceName = "grain", others = []) {
    const { material, uniforms, skinUniforms, shade } = figureMaterial(surfaceName);
    const mesh = new THREE.Mesh(shape, material);
    const parts = others.map((other) => {
      const made = figureMaterial(other.surface, other.options);
      // Everything that moves or changes a figure goes for all of its parts.
      for (const name of ["joints", "moment", "flash", "ink", "crumble", "shineAmount"]) {
        made.uniforms[name] = uniforms[name];
      }
      return Object.assign(made, { mesh: new THREE.Mesh(other.shape, made.material) });
    });
    // Room for it to stretch in whichever way it stands, so that it is only left out when it is out of sight.
    for (const one of [shape, ...others.map((other) => { return other.shape; })]) {
      one.computeBoundingSphere();
      one.boundingSphere.center.set(0, 1.1, 0);
      one.boundingSphere.radius = 2.5;
    }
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
    lamps.addPerson(mesh, shade());
    for (const part of parts) {
      mesh.add(part.mesh);
      lamps.addPerson(mesh, part.shade(), part.mesh.geometry);
    }
    return { mesh, parts, joints: byName, uniforms, skinUniforms, settle };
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
  return { THREE, quality, noise, clay, textures, lamps, painter, own, surface, makeBatch, figureMaterial, makeFigure, glowMaterial, dispose };
}
