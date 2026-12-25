// Explore: finishes the inside of the Hall of Two Souls. The game only ever looks
// at the machine, so its scene leaves the walls dark and the three doorways shut.
// Here the walls get a faint light, the doorways are opened, and what the real
// pictures show besides is added: see the-vault-walls.js for the hall itself and
// the-vault-rooms.js for the rooms behind the doorways.
// The game's own files stay as they are: only the finished shapes and shaders of
// this one scene are changed, after they have been built.
import { makeSparks, SHAPE_DETAILS } from "../../play/the-vault-scene-machine.js";
import { seededRandom } from "../../play/the-vault-scene-paint.js";
import { createShaper } from "../../play/the-vault-scene-shapes.js";
import { ROOMS, WALL_RADIUS } from "./the-vault-ground.js";
import { buildRooms, ROOM_LAMPS } from "./the-vault-rooms.js";
import { buildHallParts, DISC } from "./the-vault-walls.js";

// The colour the game gives to what lies behind its doorways.
const NIGHT = 0.006;
// How far to each side of a doorway, and how high, the game's wall is taken out.
const HOLE = { half: 6.4, near: 21.5, high: 10.9 };
// What the passage behind each doorway is made of instead of darkness.
const PASSAGE_LOOKS = {
  stairs: { colour: [0.30, 0.285, 0.225], kind: 0 },
  rocks: { colour: [0.27, 0.25, 0.195], kind: 2 },
  trees: { colour: [0.13, 0.125, 0.085], kind: 2 },
};

// Writes a list of numbers as a vector of the shader language.
function vector(values) {
  return `vec3(${values.map((value) => { return value.toFixed(3); }).join(", ")})`;
}

// The light the game's scene lacks: a trace of it on the walls, the globe on the
// ceiling over it, and a lamp in each of the rooms. Written into the shaders.
const LAMP_CODE = ROOM_LAMPS.map(({ at, colour, glow }) => {
  return `
    way = ${vector(at)} - place;
    squared = dot(way, way);
    light += ${vector(colour)} * (0.42 + 0.58 * max(dot(normal, way) / sqrt(squared), 0.0)) / (1.0 + squared / 26.0) * doorShare(place, ${vector(at)}) * ${glow.toFixed(2)};`;
}).join("");
const FILL_CODE = `
  // Whether a place is behind the hall's own wall, in a room or in the tunnel.
  float isBehindWall(vec3 place) {
    float far = length(place.xz);
    float isRound = step(24.35, far) * max(step(-20.0, place.z), step(15.5, abs(place.x)));
    // The rooms end in a flat wall at the doorways, a little nearer than the round.
    float ahead = max(place.z, 0.8660 * abs(place.x) - 0.5 * place.z);
    float isFlat = step(23.87, ahead) * step(far * far - ahead * ahead, 49.0) * step(place.y, 11.0);
    return max(isRound, isFlat);
  }
  // How much of a room's lamp gets here: all of it in the room, and a cone
  // through the doorway.
  float doorShare(vec3 place, vec3 lamp) {
    float beside = dot(normalize(place.xz), normalize(lamp.xz));
    float isNear = step(0.5, beside);
    return isNear * max(isBehindWall(place), smoothstep(0.90, 0.985, beside) * smoothstep(9.0, 19.0, length(place.xz)) * smoothstep(8.0, 5.0, place.y));
  }
  vec3 fillLight(vec3 place, vec3 normal) {
    float fromMiddle = length(place.xz);
    float behind = isBehindWall(place);
    vec3 light = vec3(0.110, 0.106, 0.078) * smoothstep(12.0, 21.0, fromMiddle) * smoothstep(19.0, 4.0, place.y) * (1.0 - behind);
    // Three stretches of pale wall catch the light in the pictures, with torn
    // edges where the growth begins: under the banner's side, and on both sides
    // of the sun disc.
    if (fromMiddle > 22.3 && behind < 0.5) {
      float turned = degrees(atan(place.x, place.z));
      vec3 torn = texture2D(uNoise, vec2(turned * 0.034, place.y * 0.085)).rgb;
      float west = length(vec2((turned + 58.0) / 21.0, (place.y - 3.0) / 4.6));
      float byDisc = length(vec2((abs(turned) - 146.0) / 7.5, (place.y - 4.2) / 4.0));
      float open = smoothstep(1.02, 0.94, min(west, byDisc) + (torn.r - 0.5) * 1.1 + (torn.g - 0.5) * 0.5);
      light += vec3(0.52, 0.485, 0.375) * open;
    }
    // The globe on the dish over it, gold near by and grey further off.
    if (place.y > 12.8) {
      vec3 toLamp = GLOBE - place;
      float far = length(toLamp);
      light += mix(vec3(1.0, 0.76, 0.42), vec3(0.86, 0.84, 0.66), smoothstep(4.0, 13.0, far)) * (0.25 + 0.75 * max(dot(normal, toLamp / far), 0.0)) * 1.5 / (1.0 + far * far / 36.0);
    }
    // The doorways: what comes in from the room behind lies on their vaults, and
    // on the floor it fades out on the way into the room.
    float third = abs(mod(atan(place.x, place.z) + 1.0472, 2.0944) - 1.0472);
    vec2 inDoor = fromMiddle * vec2(sin(third), cos(third));
    float isDoor = step(16.6, inDoor.y) * step(place.y, 7.2);
    float onFloor = step(0.6, normal.y) * step(place.y, 0.9);
    float spill = smoothstep(30.0, 23.5, inDoor.y) * smoothstep(5.6, 3.4, inDoor.x);
    isDoor *= mix(step(inDoor.x, 4.6) * (1.0 - behind), spill, onFloor);
    light += isDoor * vec3(0.27, 0.262, 0.205) * mix(0.45, 1.5, smoothstep(16.6, 24.0, inDoor.y));
    vec3 way;
    float squared;
    ${LAMP_CODE}
    // The tunnel round the hall has a small green lamp every few steps.
    if (behind > 0.5) {
      float turn = atan(place.x, place.z);
      // The rooms lie a third of a turn from each other and aren't part of it.
      float inTunnel = smoothstep(2.1, 1.5, abs(fromMiddle - 34.0)) * smoothstep(0.86, 0.80, cos(turn * 3.0));
      float lamps = pow(0.5 + 0.5 * cos(turn * 24.0), 5.0);
      light += inTunnel * mix(vec3(0.030, 0.036, 0.032), vec3(0.17, 0.27, 0.22), lamps) * smoothstep(5.0, 1.0, place.y);
    }
    return light;
  }
`;
const GLOW_CODE = ROOM_LAMPS.map(({ at, colour, haze }) => {
  return `
    fromLamp = cameraPosition - ${vector(at)};
    along = dot(ray, fromLamp);
    past = sqrt(max(dot(fromLamp, fromLamp) - along * along, 1.2));
    result += ${vector(colour)} * ${haze.toFixed(3)} * (atan((far + along) / past) - atan(along / past)) / past;`;
}).join("");

// Changes one passage of a shader, and says so when the game's words are others.
function rewrite(shader, from, to) {
  if (!shader.includes(from)) {
    throw new Error("the light of the vault has other words now: see the-vault-hall.js");
  }
  return shader.replace(from, to);
}

// Teaches every surface of the hall the light it lacks.
function lightUp(materials) {
  for (const material of materials) {
    if (typeof material.fragmentShader === "string" && material.fragmentShader.includes("vec3 lit(vec3 colour")) {
      let shader = material.fragmentShader;
      shader = rewrite(shader, "  // The light a surface sends back to the eye.", `${FILL_CODE}  // The light a surface sends back to the eye.`);
      // In the picture from the entrance the boulders are lit down to the floor.
      shader = rewrite(shader, "vec2(17.0, -2.5)", "vec2(20.5, 4.0)");
      shader = rewrite(shader, "float reach = lightReaching(place, normal);", "float reach = lightReaching(place, normal) * (1.0 - isBehindWall(place));");
      shader = rewrite(shader, "vec3 soft = (air + bounce", "vec3 soft = (air + fillLight(place, normal) + bounce");
      shader = rewrite(shader, "vec3(0.043, 0.048, 0.041)", "vec3(0.052, 0.051, 0.040)");
      shader = rewrite(shader, "near) * glow;\n    return result;", `near) * glow;\n    vec3 fromLamp;${GLOW_CODE}\n    return result;`);
      material.fragmentShader = shader;
      material.needsUpdate = true;
    }
  }
}

// Where a place lies before a doorway, as { across, out }.
function beforeDoor(room, x, z) {
  const angle = (room.degrees * Math.PI) / 180;
  return { across: Math.cos(angle) * x - Math.sin(angle) * z, out: Math.sin(angle) * x + Math.cos(angle) * z };
}

// Leaves the triangles out of a shape for which isLeftOut(three corners) is true.
function leaveOut(geometry, isLeftOut) {
  const places = geometry.getAttribute("position");
  const corners = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const kept = [];
  const { array } = geometry.index;
  for (let index = 0; index < array.length; index += 3) {
    for (let corner = 0; corner < 3; corner += 1) {
      const point = array[index + corner];
      corners[corner][0] = places.getX(point);
      corners[corner][1] = places.getY(point);
      corners[corner][2] = places.getZ(point);
    }
    if (!isLeftOut(corners, array[index])) {
      kept.push(array[index], array[index + 1], array[index + 2]);
    }
  }
  geometry.setIndex(kept);
}

// Opens the passages: the dark sheet at the end of each goes, and its sides are
// stone from now on.
function openPassages(geometry) {
  const colours = geometry.getAttribute("aColour");
  const kinds = geometry.getAttribute("aKind");
  const places = geometry.getAttribute("position");
  const isNight = (index) => { return Math.abs(colours.getX(index) - NIGHT) < 0.0005; };
  leaveOut(geometry, (corners, point) => {
    return isNight(point) && ROOMS.some((room) => {
      return corners.every(([x, , z]) => { return Math.abs(beforeDoor(room, x, z).out - 24) < 0.05; });
    });
  });
  for (let index = 0; index < colours.count; index += 1) {
    if (isNight(index)) {
      const room = ROOMS.find((one) => { return beforeDoor(one, places.getX(index), places.getZ(index)).out > 16; });
      const look = PASSAGE_LOOKS[room.id];
      colours.setXYZ(index, ...look.colour);
      kinds.setX(index, look.kind);
    }
  }
}

// Clears the way into two of the rooms. The game has blocked its shut doorways:
// one with two boulders, the other with a tree. The boulders are the tenth and
// the eleventh of the twelve that its scene builds one after the other, all
// alike in size; the tree is told by its bark and its place.
function clearDoorways(geometry, quality) {
  const kinds = geometry.getAttribute("aKind").array;
  const first = kinds.indexOf(2);
  const long = 60 * ({ high: 9, medium: 6, low: 3 }[quality] + 1) ** 2;
  const [from, to] = [first + long * 9, first + long * 11];
  const wood = ROOMS.find((room) => { return room.id === "trees"; });
  leaveOut(geometry, (corners, point) => {
    if (point >= from && point < to) {
      return true;
    }
    return kinds[point] === 3 && corners.every(([x, , z]) => {
      const { across, out } = beforeDoor(wood, x, z);
      return Math.abs(across) < 3.4 && out > 19.2 && out < 26;
    });
  });
}

// Takes the wall out behind the doorways, and makes the frame, the boss and the
// teeth of the sun disc as large as they are in the pictures.
function openWalls(geometry) {
  const places = geometry.getAttribute("position");
  leaveOut(geometry, (corners) => {
    return ROOMS.some((room) => {
      return corners.every(([x, y, z]) => {
        const { across, out } = beforeDoor(room, x, z);
        return Math.abs(across) < HOLE.half && out > HOLE.near && y < HOLE.high;
      });
    });
  });
  for (let index = 0; index < places.count; index += 1) {
    const [x, y, z] = [places.getX(index), places.getY(index) - DISC.before, places.getZ(index)];
    if (z > -28.36 && z < -26.8 && Math.hypot(x, y) < 6) {
      places.setXYZ(index, x * DISC.scale, y * DISC.scale + DISC.height, z);
    }
  }
}

// The game's floor and ceiling reach far beyond the wall, where nobody of the raid
// ever sees them. Out here they would stick out of the hall: both now end at it,
// but for the ceiling over the sun disc, which stands in a bay of the wall.
function trimRims(floor, solids) {
  const rim = WALL_RADIUS + 0.6;
  const { position, uv } = floor.geometry.attributes;
  const share = rim / floor.geometry.parameters.radius;
  for (let index = 0; index < position.count; index += 1) {
    position.setXYZ(index, position.getX(index) * share, position.getY(index) * share, position.getZ(index) * share);
    uv.setXY(index, 0.5 + (uv.getX(index) - 0.5) * share, 0.5 + (uv.getY(index) - 0.5) * share);
  }
  for (const { geometry } of solids) {
    const places = geometry.getAttribute("position");
    for (let index = 0; index < places.count; index += 1) {
      const [x, y, z] = [places.getX(index), places.getY(index), places.getZ(index)];
      const far = Math.hypot(x, z);
      if (far > 30 && y > 18) {
        let end = rim;
        if (z < far * -0.5) {
          end = 33;
        }
        places.setXYZ(index, (x / far) * end, 17.6 + (end - 16) * 0.041, (z / far) * end);
      }
    }
  }
}

// Takes away the cards of black growth that hang before the pale stretches of
// wall beside the sun disc.
function thinGrowth(THREE, growth) {
  const matrix = new THREE.Matrix4();
  const nothing = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let index = 0; index < growth.count; index += 1) {
    growth.getMatrixAt(index, matrix);
    const [x, y, z] = matrix.elements.slice(12, 15);
    const degrees = Math.abs((Math.atan2(x, z) * 180) / Math.PI);
    if (Math.hypot((degrees - 146) / 6.5, (y - 4) / 4.6) < 1 && Math.hypot(x, z) > 17) {
      growth.setMatrixAt(index, nothing);
    }
  }
  growth.instanceMatrix.needsUpdate = true;
}

// Finds the parts of the game's scene by what they are made of.
function findParts(group) {
  const parts = { solids: [], cards: [], disc: null, floor: null, materials: new Set() };
  group.traverse((thing) => {
    if (thing.material === undefined) {
      return;
    }
    parts.materials.add(thing.material);
    if (thing.isInstancedMesh && thing.material.uniforms.uTiles !== undefined) {
      parts.cards.push(thing);
    } else if (thing.isMesh && thing.geometry.getAttribute("aKind") !== undefined) {
      parts.solids.push(thing);
    } else if (thing.isMesh && thing.geometry.type === "CircleGeometry" && Math.abs(thing.position.y - DISC.before) < 0.01) {
      parts.disc = thing;
    } else if (thing.isMesh && thing.geometry.type === "CircleGeometry" && thing.geometry.parameters.radius > 30) {
      parts.floor = thing;
    }
  });
  return parts;
}

// Leaf cards of our own with the material of the game's cards. Each spot is
// { at, size, turn, colour, tile }.
function makeCards(THREE, spots, material) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  geometry.setAttribute("aTint", new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap((spot) => { return [...spot.colour, spot.tile]; })), 4));
  const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
  const matrix = new THREE.Matrix4();
  const turned = new THREE.Quaternion();
  const euler = new THREE.Euler();
  spots.forEach((spot, index) => {
    turned.setFromEuler(euler.set(...spot.turn, "YXZ"));
    matrix.compose(new THREE.Vector3(...spot.at), turned, new THREE.Vector3(spot.size, spot.size, spot.size));
    mesh.setMatrixAt(index, matrix);
  });
  mesh.frustumCulled = false;
  return mesh;
}

// A plain wall just behind the hall's own. It is only seen from outside, where the
// rooms aren't drawn: without it the sky would show through the doorways.
function buildBacking(shaper) {
  const columns = Array.from({ length: 49 }, (unused, step) => { return ((-158 + (316 * step) / 48) * Math.PI) / 180; });
  shaper.grid([0, 4, 8, 12, 17].map((height) => {
    return columns.map((angle) => { return [Math.sin(angle) * (WALL_RADIUS + 0.28), height, Math.cos(angle) * (WALL_RADIUS + 0.28)]; });
  }), { colour: [0.12, 0.115, 0.09], kind: 0 }, { isTurned: true });
}

// Finishes the hall. Returns { group (all of it), rooms, trimmings, backing, noise, leavesPicture, update(), dispose() }.
export async function createHall(THREE, { scene, quality, rest, dress }) {
  const group = new THREE.Group();
  group.name = "hall";
  for (const child of [...scene.children]) {
    group.add(child);
  }
  scene.add(group);
  const parts = findParts(group);
  const leaves = parts.cards.find((mesh) => { return mesh.material.uniforms.uTiles.value === 2; });
  const growth = parts.cards.find((mesh) => { return mesh.material.uniforms.uTiles.value === 1; });
  lightUp(parts.materials);
  thinGrowth(THREE, growth);
  // The globe burns a little stronger than in the game.
  leaves.material.uniforms.uKey.value *= 1.22;
  // The shape with the walls starts with the frame of the sun disc, far to the
  // north; the shape with everything that stands on the floor is the one with rocks.
  const walls = parts.solids.find((mesh) => { return mesh.geometry.getAttribute("position").getZ(0) < -27; });
  const things = parts.solids.find((mesh) => { return mesh.geometry.getAttribute("aKind").array.includes(2); });
  // The banner is a dark old gold in the pictures.
  for (const { geometry } of [walls, things]) {
    const colours = geometry.getAttribute("aColour");
    const kinds = geometry.getAttribute("aKind");
    for (let point = 0; point < kinds.count; point += 1) {
      if (kinds.getX(point) === 4) {
        colours.setXYZ(point, colours.getX(point) * 0.58, colours.getY(point) * 0.58, colours.getZ(point) * 0.62);
      }
    }
  }
  // The game has drawn these shapes once already, for its shadows: this takes the old
  // numbers off the graphics card, and the next picture sends the new ones.
  for (const { geometry } of [...parts.solids, parts.floor]) {
    geometry.dispose();
  }
  clearDoorways(things.geometry, quality);
  openPassages(things.geometry);
  openWalls(walls.geometry);
  trimRims(parts.floor, parts.solids);
  parts.disc.scale.setScalar(DISC.scale);
  parts.disc.position.y = DISC.height;
  await rest();

  const share = { high: 1, medium: 0.7, low: 0.4 }[quality];
  const random = seededRandom(4177);
  // The hall's own bronze and stone, so that each of these is one more thing to draw.
  const makeSolid = (shaper) => {
    const solid = new THREE.Mesh(shaper.build(), parts.solids[0].material);
    solid.frustumCulled = false;
    return solid;
  };
  const shaper = createShaper(THREE, SHAPE_DETAILS[quality]);
  const spots = { leaves: [], growth: [], sparks: [] };
  buildHallParts(shaper, { random, share, spots });
  await rest();
  const solid = makeSolid(shaper);
  const roomShaper = createShaper(THREE, SHAPE_DETAILS[quality]);
  buildRooms(roomShaper, { random, share, spots });
  const rooms = makeSolid(roomShaper);
  const backingShaper = createShaper(THREE, SHAPE_DETAILS[quality]);
  buildBacking(backingShaper);
  const backing = makeSolid(backingShaper);
  await rest();
  const sparks = makeSparks(THREE, spots.sparks);
  dress(sparks);
  const trimmings = new THREE.Group();
  trimmings.add(solid, makeCards(THREE, spots.leaves, leaves.material), makeCards(THREE, spots.growth, growth.material), sparks);
  group.add(rooms, trimmings, backing);
  return {
    group,
    rooms,
    trimmings,
    backing,
    noise: solid.material.uniforms.uNoise.value,
    leavesPicture: leaves.material.uniforms.uPicture.value,
    update() {},
    // The scene frees everything else in it when it goes, but not where the cards stand.
    dispose() {
      group.traverse((thing) => {
        if (thing.isInstancedMesh) {
          thing.dispose();
        }
      });
    },
  };
}
