// Explore: how the stone round the Warpriest's hall has aged: pits like those of a
// sponge, moss, dark runs of damp and dirt where the walls meet the ground. It is
// a layer over the pictures of the stone (warpriest-stone.js), made from two
// small pictures of noise, so it costs a few texture reads and no triangles.
//
// Every piece of stone says with a number, its `kind`, how it has aged:
//   -1  clean, as the plate and the blades are     0  worn as usual
//    1  full of pits                               2  smooth, black and wet
//    3  standing water
import { makeNoise, makeRandom } from "../../play/warpriest-scene-paint.js";

// How many dots wide and high the pictures are. They repeat without a seam.
const SIZE = 256;
const PITS = 230;

// How deep each dot lies in a pit: 0 on the flat and 1 at the bottom. The pits
// are round, of uneven size, and go on over the edges of the picture.
function digPits() {
  const random = makeRandom(4711);
  const depths = new Float32Array(SIZE * SIZE);
  for (let pit = 0; pit < PITS; pit += 1) {
    const middleX = random() * SIZE;
    const middleY = random() * SIZE;
    const radius = 3 + random() ** 2 * 10;
    const deep = 0.45 + random() * 0.55;
    const reach = Math.ceil(radius);
    for (let down = -reach; down <= reach; down += 1) {
      for (let across = -reach; across <= reach; across += 1) {
        const away = Math.hypot(across, down) / radius;
        if (away < 1) {
          const column = (Math.floor(middleX) + across + SIZE) % SIZE;
          const row = (Math.floor(middleY) + down + SIZE) % SIZE;
          const index = row * SIZE + column;
          depths[index] = Math.max(depths[index], deep * (1 - away * away));
        }
      }
    }
  }
  return depths;
}

function toByte(share) {
  return Math.round(Math.min(1, Math.max(0, share)) * 255);
}

// Turns one colour for each dot into a picture that repeats. `colourAt(column, row)`
// gives [red, green, blue], each 0 to 1.
function paintDots(THREE, colourAt) {
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const pen = canvas.getContext("2d");
  const dots = pen.createImageData(SIZE, SIZE);
  for (let row = 0; row < SIZE; row += 1) {
    for (let column = 0; column < SIZE; column += 1) {
      const [red, green, blue] = colourAt(column, row);
      const index = (row * SIZE + column) * 4;
      dots.data[index] = toByte(red);
      dots.data[index + 1] = toByte(green);
      dots.data[index + 2] = toByte(blue);
      dots.data[index + 3] = 255;
    }
  }
  pen.putImageData(dots, 0, 0);
  const picture = new THREE.CanvasTexture(canvas);
  picture.wrapS = THREE.RepeatWrapping;
  picture.wrapT = THREE.RepeatWrapping;
  // The rows stay as they were counted, so that a slope points the right way.
  picture.flipY = false;
  return picture;
}

// Makes the two pictures: { clouds, pits }. The clouds are soft and grey. In the
// other one red is how deep the pits are, and green and blue are how the ground
// slopes in them, across and up, with 0.5 for flat.
export function makeWearPictures(THREE) {
  const noise = makeNoise(1931);
  const depths = digPits();
  const clouds = paintDots(THREE, (column, row) => {
    const share = (noise.cloud(column / 32, row / 32, 8, 8) - 0.5) * 1.7 + 0.5;
    return [share, share, share];
  });
  const pits = paintDots(THREE, (column, row) => {
    const here = depths[row * SIZE + column];
    const right = depths[row * SIZE + (column + 1) % SIZE];
    const above = depths[((row + 1) % SIZE) * SIZE + column];
    return [here, 0.5 + (right - here) * 1.6, 0.5 + (above - here) * 1.6];
  });
  return { clouds, pits };
}

// The shader's part. `ageStone` changes the stone's own colour, tells which way the
// pits tilt it, how damp it is, and how dull, because nothing shines in a pit.
//   uWear       how much moss and how much damp there is, each 0 to 1
//   uMoss       the colour of the moss
//   uGroundAt   how high the ground lies, where dirt gathers
export const WEAR = `
  uniform sampler2D uAge;
  uniform sampler2D uPits;
  uniform vec2 uWear;
  uniform vec3 uMoss;
  uniform float uGroundAt;
  void ageStone(vec3 place, vec3 face, float kind, inout vec3 own, out vec3 tilt, out float damp, out float dull) {
    tilt = vec3(0.0);
    dull = 0.0;
    damp = 0.0;
    float worn = clamp(kind + 1.0, 0.0, 1.0) * (1.0 - clamp(kind - 1.0, 0.0, 1.0));
    if (worn <= 0.0) {
      return;
    }
    // The clouds run on over every edge, because each place has one spot in them.
    vec2 wide = vec2(place.x + place.y * 0.43, place.z - place.y * 0.57);
    float large = texture2D(uAge, wide * 0.021).r;
    float small = texture2D(uAge, wide * 0.13 + 0.37).r;
    float upwards = max(face.y, 0.0);
    float steep = 1.0 - smoothstep(0.35, 0.75, abs(face.y));
    float over = max(place.y - uGroundAt, 0.0);

    // Pits are laid on from the side a face looks to most, so they are equally
    // large on every piece. A few stand on all worn stone in patches.
    float pitted = max(clamp(kind, 0.0, 1.0), smoothstep(0.56, 0.72, large * 0.7 + small * 0.3) * 0.35) * worn;
    vec3 along = abs(face);
    vec3 across = vec3(1.0, 0.0, 0.0);
    vec3 up = vec3(0.0, 1.0, 0.0);
    if (along.y > max(along.x, along.z)) {
      up = vec3(0.0, 0.0, 1.0);
    } else if (along.x > along.z) {
      across = vec3(0.0, 0.0, 1.0);
    }
    // Those of the ground are large and dark. On walls they are small, like the marks of a
    // hammer, and only the light in them shows.
    float isGround = step(0.0, face.y) * step(max(along.x, along.z), along.y);
    vec3 pit = texture2D(uPits, vec2(dot(place, across), dot(place, up)) * mix(0.62, 0.36, isGround)).rgb;
    own *= 1.0 - mix(0.22, 0.6, isGround) * smoothstep(0.05, 0.75, pit.r) * pitted;
    dull = pit.r * pitted;
    tilt = (across * (pit.g - 0.5) + up * (pit.b - 0.5)) * mix(1.1, 2.1, isGround) * pitted;

    // Water ran down the walls, and left long dark tracks.
    float track = texture2D(uAge, vec2((place.x + place.z) * 0.16, place.y * 0.011)).r;
    damp = smoothstep(0.55, 0.74, track) * steep * uWear.y * (0.35 + 0.65 * small) * worn;
    own *= 1.0 - 0.5 * damp;

    // Dirt gathers in the lowest metres of the walls, with an uneven edge.
    float dirt = (1.0 - smoothstep(0.0, 1.0 + 2.6 * small, over)) * steep * worn;
    own *= 1.0 - 0.5 * dirt;

    // Moss sits on ledges, on the ground and low on damp walls.
    float likes = upwards * 0.34 + dirt * 0.3 + damp * 0.16;
    float moss = smoothstep(0.7, 1.0, likes + small * 0.42 + (1.0 - large) * 0.24) * uWear.x * worn;
    own = mix(own, uMoss * (0.55 + 0.9 * small) * (1.0 - 0.4 * pit.r), moss * 0.8);
  }
`;
