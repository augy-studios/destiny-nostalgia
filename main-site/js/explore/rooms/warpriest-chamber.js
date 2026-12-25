// Explore: the air, the light and the great pieces that bring the Warpriest's hall
// of the game nearer to the real one, for whoever has the time to look round. In
// the game they would hide the plates and the stones behind the fight.
import { chisel, cutThrough } from "../../play/warpriest-scene-shapes.js";

// The haze between the stones, and what lies over everything: the hall's own two
// even lights are this many times as strong.
const HAZE = [0.0042, 0.0465, 0.0445];
const EVEN_LIGHT = 2.5;
// The colour and strength of the three lamps: the tower, the balcony and the cold one.
const LAMP_COLOURS = [[2.75, 1.36, 0.56], [1.35, 0.72, 0.36], [0.62, 1.42, 1.24]];
// What light its stones give back on their dark sides, by picture.
const FILLS = { slate: [0.36, 0.56, 0.47], flagstone: [0.2, 0.3, 0.27], plaster: [0.1, 0.2, 0.18], trim: [0.12, 0.2, 0.17], bone: [0.2, 0.3, 0.26], rock: [0.1, 0.19, 0.17] };
// The marks on the stones are smaller than in the game, where they must be read.
const MARK_SIZE = 0.66;
// How far out from the middle the ground may go.
const GROUND_HALF = 39.2;

// The great pale slab over the right terrace: the middle of its lower edge, and how
// it is turned.
const SLAB = { at: [13, 17.2, 11.4], turn: [-0.17, -0.98, -0.13], half: 11.8, tall: 27, thick: 1.5 };
// The lit doorway behind the balcony, on the round end of the ledge.
const DOORWAY = { x: -13.4, y: 7.5, z: -19.4, half: 3.1, tall: 5.6 };
// The two doorways of the game's hall, which stay dark there: x, y, z and turn.
const FAR_DOORS = [[-27, 11.5, -30, 0.55], [28, 11.5, -31, -0.55]];

// How much paler than any other stone here its face is, and that of its flakes.
const SLAB_COLOUR = [1.25, 1.42, 1.3];
const FLAKE_COLOURS = [[1.75, 1.72, 1.66], [1.02, 1.2, 1.05], [1.05, 1.2, 1.1]];

// Finer marks than the game's: a crescent like an eye, and eight small signs under it.
function paintFineMarks() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 666;
  const pen = canvas.getContext("2d");
  pen.scale(2.56, 2.56);
  pen.fillStyle = "#ffffff";
  pen.strokeStyle = "#ffffff";
  pen.lineCap = "round";
  // The crescent: thick at the left, and open at the right.
  pen.beginPath();
  pen.arc(50, 34, 25, Math.PI * 0.3, Math.PI * 1.72);
  pen.bezierCurveTo(24, 6, 18, 40, 50 + 25 * Math.cos(Math.PI * 0.3), 34 + 25 * Math.sin(Math.PI * 0.3));
  pen.fill();
  pen.beginPath();
  pen.moveTo(34, 31);
  pen.quadraticCurveTo(58, 27, 74, 31);
  pen.quadraticCurveTo(56, 33, 36, 38);
  pen.fill();
  pen.lineWidth = 1.5;
  function sign(x, y, hasRoof) {
    pen.beginPath();
    pen.moveTo(x - 6, y);
    pen.lineTo(x + 6, y);
    pen.moveTo(x, y - 6);
    pen.lineTo(x, y + 2);
    pen.moveTo(x, y + 1);
    pen.lineTo(x - 6, y + 7);
    pen.moveTo(x, y + 1);
    pen.lineTo(x + 6, y + 7);
    if (hasRoof) {
      pen.moveTo(x - 5, y - 5);
      pen.lineTo(x + 5, y - 5);
    }
    pen.stroke();
  }
  for (const [x, y, hasRoof] of [[22, 88, true], [22, 112, false], [50, 112, true], [50, 136, false], [50, 162, false], [78, 88, false], [78, 112, true], [78, 136, false]]) {
    sign(x, y, hasRoof);
  }
  return canvas;
}

// Puts the fine marks where the game's are, a little smaller, and not as bright.
function refineMarks(kit, chamber) {
  const { THREE } = kit;
  const map = kit.own(new THREE.CanvasTexture(paintFineMarks()));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  chamber.traverse((thing) => {
    if (thing.isMesh !== true || kit.marks === undefined || thing.material.map !== kit.marks) {
      return;
    }
    thing.material.map = map;
    thing.material.color.setRGB(0.6, 0.68, 0.62);
    const place = thing.geometry.attributes.position;
    const middle = [0, 0, 0];
    for (let index = 0; index < place.count; index += 1) {
      middle[0] += place.getX(index) / place.count;
      middle[1] += place.getY(index) / place.count;
      middle[2] += place.getZ(index) / place.count;
    }
    for (let index = 0; index < place.count; index += 1) {
      place.setXYZ(
        index,
        middle[0] + (place.getX(index) - middle[0]) * MARK_SIZE,
        middle[1] + (place.getY(index) - middle[1]) * MARK_SIZE,
        middle[2] + (place.getZ(index) - middle[2]) * MARK_SIZE,
      );
    }
    place.needsUpdate = true;
  });
}

// Gives a stone of the hall more light on its dark side.
// On devices that can, its shadows get soft edges too, which the game keeps for
// the best ones. High up everything fades into the `dark` over the hall, by as much
// as the value of `darkShare` says: from outside the hall is open and has no dark.
function fill(material, colour, isSoft, dark, darkShare) {
  const former = material.onBeforeCompile;
  const formerKey = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    former(shader, renderer);
    shader.uniforms.fillColour.value.setRGB(...colour);
    shader.uniforms.darkShare = darkShare;
    const above = dark.map((share) => { return share.toFixed(4); }).join(", ");
    shader.fragmentShader = "uniform float darkShare;\n" + shader.fragmentShader.replace("#include <fog_fragment>", `#include <fog_fragment>
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(${above}), smoothstep(26.0, 50.0, roomPlace.y) * darkShare);`);
    if (isSoft) {
      shader.fragmentShader = "#define SOFT_LAMPS\n" + shader.fragmentShader;
    }
  };
  material.customProgramCacheKey = () => { return formerKey + "-explore"; };
  material.needsUpdate = true;
}

// The ground of the game's hall goes on behind the walls, where nobody gets in the
// game. Here it would lie on the rock outside, so it ends inside the walls.
function trimGround(chamber, map) {
  chamber.traverse((thing) => {
    if (thing.isMesh !== true || thing.material.map !== map) {
      return;
    }
    const place = thing.geometry.attributes.position;
    for (let index = 0; index < place.count; index += 1) {
      const x = place.getX(index);
      if (Math.abs(x) > GROUND_HALF && Math.abs(place.getY(index)) < 4) {
        place.setX(index, Math.sign(x) * GROUND_HALF);
      }
    }
    place.needsUpdate = true;
  });
}

// Lights the hall of the game: its air, its lamps, and the marks on its stones.
// Gives back how much of the dark high up is there, to set as you leave the hall.
export function lightChamber(kit, scene, chamber, dark) {
  scene.fog.color.setRGB(...HAZE);
  for (const thing of scene.children) {
    if (thing.isHemisphereLight === true || thing.isDirectionalLight === true) {
      thing.intensity *= EVEN_LIGHT;
    }
  }
  kit.lamps.uniforms.lampColours.value.forEach((colour, index) => {
    colour.setRGB(...LAMP_COLOURS[index]);
  });
  const darkShare = { value: 1 };
  const names = Object.keys(FILLS);
  const done = new Set();
  chamber.traverse((thing) => {
    if (thing.isMesh !== true || thing.material.isMeshLambertMaterial !== true || done.has(thing.material)) {
      return;
    }
    done.add(thing.material);
    const name = names.find((one) => { return thing.material.map === kit.textures[one]; });
    if (name !== undefined) {
      fill(thing.material, FILLS[name], kit.quality === "medium", dark, darkShare);
    }
  });
  refineMarks(kit, chamber);
  trimGround(chamber, kit.textures.flagstone);
  return darkShare;
}

// Long cracks that run down the slab's face and fork: dark, with one lit lip.
function addCracks(builder, onFace, turn) {
  const { batch, random, amount } = builder;
  for (const [startX, startY, lean, long] of [[-3.6, 26, 0.5, 14], [1.4, 17, -0.9, 9], [-8.4, 12, 0.9, 9], [7.6, 25, -0.4, 13], [4.6, 9.6, -1.5, 6], [-1.6, 19.4, 1.5, 7]]) {
    let [x, y, course] = [startX, startY, lean];
    const steps = amount(14, 10, 5);
    for (let step = 0; step < steps; step += 1) {
      const span = long / steps;
      course = lean + (random() - 0.5) * 1.5;
      const nextX = x + Math.sin(course) * span;
      const nextY = y - Math.cos(course) * span;
      const wide = 0.05 + (1 - step / steps) * 0.07;
      const lies = [turn[0], turn[1], turn[2] + course, "YXZ"];
      batch("trim").box(wide, span * 1.06, 0.03, { at: onFace((x + nextX) / 2, (y + nextY) / 2, 0.012), turn: lies, colour: 0x26332f, strip: "pocked" });
      batch("trim").box(0.04, span * 1.02, 0.05, { at: onFace((x + nextX) / 2 + wide * 0.8, (y + nextY) / 2, 0.02), turn: lies, colour: 0xdfe6da, strip: "lips" });
      [x, y] = [nextX, nextY];
    }
  }
}

// The great slab: cracked pale stone, leaning out of the dark, with rows of small
// carved windows over its lower edge, a patch where the face has flaked away and
// one long edge that catches the tower's light.
function addSlab(builder) {
  const { THREE, batch, random, amount } = builder;
  const { at, turn, half, tall, thick } = SLAB;
  const facing = new THREE.Euler(...turn, "YXZ");
  // A place on its face: `across` and `up` along it, and `out` of it.
  function onFace(across, up, out) {
    const place = new THREE.Vector3(across, up, out).applyEuler(facing);
    return [at[0] + place.x, at[1] + place.y, at[2] + place.z];
  }
  const lies = { turn: [...turn, "YXZ"], keepsMap: true, keepsLook: true };
  const body = [
    cutThrough([-half, 0, 0], [-1, 0.07, 0.12]), cutThrough([half, 0, 0], [1, 0.02, 0.06]), cutThrough([0, 0, 0], [0, 0.01, 1]), cutThrough([0, 0, -thick], [0, 0, -1]),
    cutThrough([0, 0, 0], [0.02, -1, 0.1]), cutThrough([0, tall, 0], [-0.2, 1, 0]),
    // Bits have broken out of its corners.
    cutThrough([-half + 0.7, 0.5, 0], [-0.7, -0.6, 0.4]), cutThrough([half - 1.6, 9, 0], [0.55, 0.1, 0.8]), cutThrough([-half + 0.5, 15, 0], [-0.8, 0.06, 0.55]),
  ];
  batch("flagstone").add(chisel(THREE, body, { bevel: 0.16, random, tile: 11, edgeTone: 1.25 }), { ...lies, at, colour: new THREE.Color().setRGB(...SLAB_COLOUR), worn: 0.16 });
  addCracks(builder, onFace, lies.turn);
  // Where the face has flaked away it is paler still, with a second, smaller flake in it.
  for (const [across, up, wide, high, out, colour] of [[3.4, 14.5, 3.6, 5.4, 0.1, FLAKE_COLOURS[0]], [-5.4, 19, 2.2, 3.4, 0.07, FLAKE_COLOURS[1]], [6.4, 6.4, 1.7, 2.6, 0.08, FLAKE_COLOURS[2]]]) {
    const cuts = [cutThrough([0, 0, out], [0, 0, 1]), cutThrough([0, 0, -0.2], [0, 0, -1])];
    for (let side = 0; side < 9; side += 1) {
      const angle = (side / 9) * Math.PI * 2 + random() * 0.4;
      const reach = 0.78 + random() * 0.3;
      cuts.push(cutThrough([Math.cos(angle) * wide * reach, Math.sin(angle) * high * reach, 0], [Math.cos(angle) / wide, Math.sin(angle) / high, 0.05]));
    }
    batch("flagstone").add(chisel(THREE, cuts, { bevel: 0, random, tile: 14 }), { ...lies, at: onFace(across, up, 0), colour: new THREE.Color().setRGB(...colour), worn: 0.08 });
  }
  // The rows of windows: small dark holes between thin ribs, in columns of uneven height.
  const columns = amount(22, 16, 12);
  for (let column = 0; column < columns; column += 1) {
    const across = -5.4 + ((column + random() * 0.4) / columns) * 10.6;
    const most = amount(11, 8, 6);
    const rows = Math.round(most * (0.25 + random() * 0.75));
    const step = 4.4 / most;
    batch("trim").box(0.12, rows * step + 0.3, 0.16, { at: onFace(across - 0.2, 0.9 + (rows * step) / 2, 0.03), turn: lies.turn, colour: 0xaab6a8, strip: "lips" });
    for (let row = 0; row < rows; row += 1) {
      if (random() < 0.66) {
        const wide = 0.12 + random() * 0.16;
        batch("trim").box(wide, step * 0.5, 0.1, { at: onFace(across + 0.04, 0.95 + row * step, 0.01), turn: lies.turn, colour: 0x1d2b28, strip: "pocked" });
        batch("trim").box(wide + 0.1, 0.07, 0.18, { at: onFace(across + 0.04, 0.95 + (row + 0.36) * step, 0.03), turn: lies.turn, colour: 0xb4bfb0, strip: "lips" });
      }
    }
  }
  // Its lower edge is carved, and so is the long one that burns.
  batch("trim").box(half * 2 - 1.6, 0.5, 0.5, { at: onFace(0.2, 0.34, 0.02), turn: lies.turn, colour: 0xb9c2b2, strip: "frieze" });
  batch("trim").box(half * 2 - 1.2, 0.22, 0.9, { at: onFace(0.2, 0.02, -0.1), turn: lies.turn, colour: 0x8f9c8e, strip: "lips" });
  const [, , roll] = turn;
  batch("trim").box(0.34, tall - 2, 0.34, { at: onFace(-half + 0.55 + (tall / 2) * 0.07, tall / 2 + 0.4, 0.02), turn: [turn[0], turn[1], roll - 0.07, "YXZ"], colour: 0xb9c2b2, strip: "frieze" });
}

// The doorway behind the balcony: a carved frame in a block of dark stone, with
// boulders that stand before the light in it.
function addDoorway(builder) {
  const { batch, splinter, boulder, slab, random } = builder;
  const { x, y, z, half, tall } = DOORWAY;
  for (const side of [-1, 1]) {
    batch("plaster").box(2.6, tall + 3.2, 2.2, { at: [x + side * (half + 2.3), y + tall / 2 + 1.2, z - 0.8], colour: 0x41605a });
    batch("trim").box(0.7, tall + 0.6, 1.1, { at: [x + side * (half + 0.3), y + tall / 2, z + 0.1], colour: 0x9fb3a2, strip: "frieze" });
    batch("trim").box(0.4, tall + 1.2, 0.7, { at: [x + side * (half + 0.9), y + tall / 2 + 0.3, z + 0.35], colour: 0x7d978a, strip: "lips" });
    slab([x + side * (half + 4), y - 1, z - 0.6], [2.4, 9 + random() * 5, 2], 0.1 * side, 0x35534b);
  }
  batch("plaster").box(half * 2 + 7, 2.4, 2.4, { at: [x, y + tall + 2.1, z - 0.8], colour: 0x3b5953 });
  batch("trim").box(half * 2 + 1.4, 0.8, 1.2, { at: [x, y + tall + 0.35, z + 0.15], colour: 0x9fb3a2, strip: "frieze" });
  batch("trim").box(half * 2 + 3.4, 0.45, 1.5, { at: [x, y + tall + 1, z + 0.35], colour: 0x7d978a, strip: "lips" });
  // Broken spikes over it.
  for (let index = 0; index < 7; index += 1) {
    batch("trim").box(0.4 + random() * 0.4, 1 + random() * 2.4, 0.6, { at: [x - 4.4 + index * 1.45, y + tall + 3.9, z - 0.8], turn: [0, 0, (random() - 0.5) * 0.3], colour: 0x33504a, strip: "pocked" });
  }
  for (const [aside, height, wide] of [[-1.3, 2.7, 0.8], [0.5, 1.7, 0.7], [1.6, 2.2, 0.6]]) {
    splinter([x + aside, y - 0.2, z + 0.7], height, wide, 0x4d665d);
  }
  boulder([x - 2.6, y, z + 1.7], 0.9, 0x5a7a72);
  boulder([x + 2.7, y, z + 1.4], 0.6, 0x5a7a72);
}

// Adds the slab and the doorway to the batches of the back half.
export function addChamberPieces(builder) {
  addSlab(builder);
  addDoorway(builder);
}

// The pale light in the three doorways, and the haze behind the ledge that the great
// stones stand out against, as one drawing. In the haze's sheet the map runs from 2 to 3.
export function addPaleLight(kit, chamber) {
  const { THREE } = kit;
  const batch = kit.makeBatch(1);
  const { x, y, z, half, tall } = DOORWAY;
  batch.add(new THREE.PlaneGeometry(half * 2, tall), { at: [x, y + tall / 2, z - 0.1], keepsMap: true });
  for (const [atX, atY, atZ, turn] of FAR_DOORS) {
    batch.add(new THREE.PlaneGeometry(8.2, 7.8), { at: [atX + Math.sin(turn) * 0.12, atY, atZ + Math.cos(turn) * 0.12], turn: [0, turn, 0], keepsMap: true });
  }
  for (const [sheetX, sheetY, sheetZ, wide, high] of [[2, 15, -35.6, 76, 46], [0, 6, -25, 84, 26]]) {
    const sheet = new THREE.PlaneGeometry(wide, high);
    const map = sheet.attributes.uv;
    for (let index = 0; index < map.count; index += 1) {
      map.setX(index, map.getX(index) + 2);
    }
    batch.add(sheet, { at: [sheetX, sheetY, sheetZ], keepsMap: true });
  }
  const mesh = new THREE.Mesh(batch.join(), kit.glowMaterial({ grain: { value: kit.textures.rock } }, "uniform sampler2D grain;", `
    if (place.x > 1.5) {
      vec2 off = (vec2(place.x - 2.0, place.y) - 0.5) * 2.0;
      float soft = max(0.0, 1.0 - dot(off, off));
      result = vec4(vec3(0.006, 0.048, 0.045) * soft * soft, 1.0);
    } else {
      float cloud = texture2D(grain, place * vec2(0.5, 0.35)).g;
      float edge = smoothstep(0.0, 0.16, place.x) * smoothstep(1.0, 0.84, place.x) * smoothstep(1.0, 0.8, place.y);
      float low = 1.0 - smoothstep(0.1, 1.1, place.y);
      result = vec4(vec3(0.33, 0.4, 0.28) * (0.35 + 0.65 * edge) * (0.45 + 0.8 * low) * (0.75 + 0.5 * cloud), 1.0);
    }`, {}));
  mesh.renderOrder = 1;
  chamber.add(mesh);
}
