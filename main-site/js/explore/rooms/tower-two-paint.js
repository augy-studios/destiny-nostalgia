// Explore: the pictures round the Tower of Destiny 2, painted once while the place
// loads: the bright sky, the Last City from above, the wear on stone and metal, and the
// signs on banners, walls and floors. After that they are only read.
import { SUN_WAY, WALL, unit } from "./tower-two-plan.js";
import { real } from "./tower-two-shades.js";

const SIZES = {
  high: { sky: [5120, 2560], city: 2048, wear: 1024, marks: 1280 },
  medium: { sky: [4096, 2048], city: 1536, wear: 1024, marks: 1280 },
  low: { sky: [2048, 1024], city: 1024, wear: 512, marks: 640 },
};
// Three.js's number for "blend between the smaller copies". The trimmed build
// doesn't have its name.
const SMOOTH_COPIES = 1008;

const VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const NOISE = `
  uint mixUp(uvec3 key) {
    key = key * 1664525u + 1013904223u;
    key.x += key.y * key.z;
    key.y += key.z * key.x;
    key.z += key.x * key.y;
    key ^= key >> 16u;
    key.x += key.y * key.z;
    key.y += key.z * key.x;
    key.z += key.x * key.y;
    return key.x ^ key.z;
  }
  float chance(vec3 cell) {
    return float(mixUp(uvec3(ivec3(cell) + 100000)) & 65535u) / 65535.0;
  }
  // Smooth hills in space, between 0 and 1.
  float hills(vec3 place) {
    vec3 cell = floor(place);
    vec3 inside = place - cell;
    inside = inside * inside * inside * (inside * (inside * 6.0 - 15.0) + 10.0);
    float sum = 0.0;
    for (int index = 0; index < 8; index++) {
      vec3 corner = vec3(float(index & 1), float((index >> 1) & 1), float((index >> 2) & 1));
      vec3 share = mix(1.0 - inside, inside, corner);
      sum += chance(cell + corner) * share.x * share.y * share.z;
    }
    return sum;
  }
  float cloud(vec3 place, int layers) {
    float sum = 0.0;
    float share = 0.5;
    for (int layer = 0; layer < layers; layer++) {
      sum += hills(place) * share;
      place = place.yzx * 2.03 + 17.3;
      share *= 0.5;
    }
    return sum;
  }
`;

// Clear violet blue above, pale mist and a flat band of cloud at the edge of the land, thin
// streaks that gather round the sun, and the trails of many ships.
const SKY_FRAGMENT = `
  varying vec2 vUv;
  ${NOISE}
  const vec3 SUN = vec3(${unit(SUN_WAY).map(real).join(", ")});
  float heaps(vec3 way) {
    vec3 place = vec3(way.x * 3.4, way.y * 15.0, way.z * 3.4) + 4.0;
    float shape = cloud(place, 6) + 0.16 * cloud(place * 5.0 + 9.0, 4);
    float band = smoothstep(-0.03, 0.02, way.y) * smoothstep(0.17, 0.04, way.y);
    float side = 0.5 + 0.5 * hills(vec3(way.x * 1.7, 3.0, way.z * 1.7));
    return shape * (0.82 + 0.42 * side) * band;
  }
  // The trail of one ship: a thin line that bends a little and is torn here and there.
  float trailAt(vec3 way, float ship) {
    vec3 across = normalize(vec3(chance(vec3(ship, 1.0, 5.0)), chance(vec3(ship, 2.0, 5.0)), chance(vec3(ship, 3.0, 5.0))) - 0.5);
    vec3 along = normalize(cross(across, vec3(0.31, 0.2, 0.93)));
    float bend = 0.03 * sin(dot(way, along) * (3.0 + ship) + ship);
    float wide = mix(0.0011, 0.0034, chance(vec3(ship, 4.0, 5.0)));
    float aside = abs(dot(way, across) + bend + 0.0015 * hills(way * 60.0 + ship));
    float torn = smoothstep(0.42, 0.62, cloud(way * 5.0 + ship * 3.7, 3));
    return smoothstep(wide, wide * 0.2, aside) * torn * mix(0.35, 0.9, chance(vec3(ship, 6.0, 5.0)));
  }
  void main() {
    float turn = (vUv.x - 0.5) * 6.2831853;
    float rise = (vUv.y - 0.5) * 3.1415927;
    vec3 way = vec3(sin(turn) * cos(rise), sin(rise), -cos(turn) * cos(rise));
    float up = max(way.y, 0.0);
    float sun = max(dot(way, SUN), 0.0);
    float flat2 = max(dot(normalize(vec3(way.x, 0.0, way.z)), normalize(vec3(SUN.x, 0.0, SUN.z))), 0.0);
    vec3 light = mix(vec3(0.16, 0.24, 0.51), vec3(0.075, 0.115, 0.35), smoothstep(0.08, 0.8, up));
    vec3 edge = mix(vec3(0.225, 0.28, 0.43), vec3(0.37, 0.4, 0.5), flat2 * flat2 * 0.5);
    light = mix(edge, light, smoothstep(0.0, 0.3, up));
    light += vec3(0.34, 0.27, 0.36) * pow(sun, 14.0) * 0.5;

    // Thin streaks high up, seen as on a flat ceiling.
    vec2 ceiling = way.xz / (up + 0.16);
    float bend = cloud(vec3(ceiling * 0.8, 5.0), 4);
    vec2 drawn = vec2(ceiling.x * 0.75 + ceiling.y * 0.3, ceiling.y * 1.6 - ceiling.x * 0.6) + bend * 1.5;
    float streaks = cloud(vec3(drawn * 1.05, 1.0), 7);
    float patches = cloud(vec3(ceiling * 0.42, 8.0), 4);
    float puffs = cloud(vec3(ceiling * 6.5 + bend, 3.0), 4);
    float thin = smoothstep(0.6, 0.94, streaks * 0.62 + patches * 0.55 + (puffs - 0.5) * 0.16) * smoothstep(0.07, 0.3, up);
    // Round the sun they are torn into long bright rags that all point at it.
    vec3 fromSun = way - SUN * dot(way, SUN);
    float round = atan(dot(fromSun, normalize(cross(SUN, vec3(0.0, 1.0, 0.0)))), fromSun.y);
    float rays = cloud(vec3(cos(round) * 2.6, sin(round) * 2.6, length(fromSun) * 1.7) + bend * 0.9, 6);
    rays = rays * 0.72 + 0.28 * cloud(way * 13.0 + bend, 4);
    float rags = smoothstep(0.52, 0.7, rays) * smoothstep(0.7, 0.93, sun);
    thin = max(thin, rags * 0.72);
    vec3 pale = mix(vec3(0.42, 0.48, 0.66), vec3(0.86, 0.86, 0.94), thin) + vec3(0.24, 0.22, 0.2) * pow(sun, 8.0);
    light = mix(light, pale, thin * 0.5);

    // Heaped clouds: lit where there is less cloud on the way to the sun.
    float thick = heaps(way);
    float cover = smoothstep(0.47, 0.56, thick);
    if (cover > 0.0) {
      vec3 toSun = normalize(SUN - way * dot(SUN, way) + vec3(0.0001));
      float beside = heaps(normalize(way + toSun * 0.035)) * 0.6 + heaps(normalize(way + toSun * 0.09)) * 0.4;
      float lit = clamp(0.5 + (thick - beside) * 6.0, 0.0, 1.0);
      vec3 shade = mix(vec3(0.21, 0.27, 0.45), vec3(0.3, 0.34, 0.48), flat2);
      vec3 bright = mix(vec3(0.4, 0.45, 0.62), vec3(0.64, 0.65, 0.76), flat2 * flat2);
      vec3 heap = mix(shade, bright, lit * lit);
      heap += vec3(0.8, 0.7, 0.5) * smoothstep(0.56, 0.49, thick) * pow(sun, 3.0);
      light = mix(light, mix(heap, edge, smoothstep(0.05, 0.0, up) * 0.6), cover * 0.52);
    }
    float trails = 0.0;
    for (int ship = 0; ship < 14; ship++) {
      trails = max(trails, trailAt(way, float(ship)));
    }
    light += vec3(0.3, 0.29, 0.32) * trails * smoothstep(0.1, 0.24, up);
    // Below the edge of the land there is only mist.
    light = mix(light, edge * 0.92, smoothstep(0.0, -0.02, way.y));
    gl_FragColor = vec4(sqrt(clamp(light / 2.4, 0.0, 1.0)) + (chance(vec3(gl_FragCoord.xy, 77.0)) - 0.5) / 255.0, 1.0);
  }
`;

// The Last City from above, 9 km wide with the Tower near its north edge: roofs in blocks,
// streets of light, woods and a bright river. Alpha is how much it shines itself.
const CITY_FRAGMENT = `
  varying vec2 vUv;
  ${NOISE}
  float river(vec2 place) {
    float bend = -1320.0 - place.y * 0.32 + 520.0 * sin(place.y / 1050.0 + 0.6) + 160.0 * sin(place.y / 390.0);
    // It widens into a lake with ragged shores.
    float shore = 150.0 * (cloud(vec3(place / 420.0, 12.0), 4) - 0.5);
    return abs(place.x - bend + shore) / (260.0 + 190.0 * sin(place.y / 900.0 - 0.6));
  }
  void main() {
    vec2 place = (vUv - 0.5) * 9000.0 + vec2(0.0, ${real(WALL.z)});
    float broad = cloud(vec3(place / 900.0, 2.0), 5);
    float detail = cloud(vec3(place / 120.0, 6.0), 4);
    // Where people live: before the Tower, thinning out to the hills.
    float far = length(place - vec2(100.0, 1900.0)) / 3700.0;
    float lived = smoothstep(0.98, 0.5, far + (broad - 0.4) * 1.7) * smoothstep(-500.0, 260.0, place.y + (broad - 0.5) * 600.0);
    vec3 woods = mix(vec3(0.17, 0.24, 0.2), vec3(0.32, 0.34, 0.28), smoothstep(0.35, 0.7, broad));
    woods *= 0.7 + 0.6 * detail;
    vec3 colour = woods;
    float glow = 0.0;
    // Each quarter has its own turn of the streets.
    vec2 quarter = floor(place / 760.0 + vec2(hills(vec3(place / 500.0, 1.0)), hills(vec3(place / 500.0, 4.0))) * 0.8);
    float turn = chance(vec3(quarter, 1.0)) * 1.2 - 0.2;
    vec2 street = vec2(place.x * cos(turn) + place.y * sin(turn), place.y * cos(turn) - place.x * sin(turn));
    vec2 block = street / vec2(92.0, 64.0);
    vec2 inBlock = fract(block);
    vec2 house = floor(vec2(inBlock.x * 5.0, inBlock.y * 4.0) + 0.6 * chance(vec3(floor(block), 3.0)));
    float key = chance(vec3(floor(block) * 7.0 + house, 5.0));
    vec3 roof = mix(vec3(0.54, 0.38, 0.38), vec3(0.62, 0.58, 0.6), smoothstep(0.1, 0.5, key));
    roof = mix(roof, vec3(0.44, 0.52, 0.56), step(0.88, chance(vec3(floor(block) * 3.0 + house, 15.0))));
    roof = mix(roof, vec3(0.38, 0.42, 0.48), step(0.76, chance(vec3(floor(block) * 5.0 + house, 7.0))));
    vec2 inHouse = fract(vec2(inBlock.x * 5.0, inBlock.y * 4.0) + 0.6 * chance(vec3(floor(block), 3.0)));
    roof *= 0.62 + 0.5 * smoothstep(0.0, 0.16, min(inHouse.x, inHouse.y));
    float isStreet = max(step(inBlock.x, 0.09), step(inBlock.y, 0.1));
    roof = mix(roof, vec3(0.28, 0.32, 0.36), isStreet);
    lived = max(lived, 0.85 * smoothstep(1500.0, 700.0, length(place - vec2(0.0, 500.0))) * smoothstep(-40.0, 60.0, place.y));
    // Some blocks are parks.
    lived *= step(0.2, chance(vec3(floor(block / vec2(2.0, 1.0)), 21.0)));
    float isLived = step(0.4, lived + (chance(vec3(floor(block), 9.0)) - 0.5) * 0.7);
    colour = mix(colour, roof, isLived);
    glow = isLived * (step(0.985, chance(vec3(floor(place / 7.0), 11.0))) * 0.7 + isStreet * step(0.8, chance(vec3(floor(place / 12.0), 13.0))) * 0.45);
    // The great roads out of the City, lit from end to end.
    float road = min(abs(place.x * 0.94 + place.y * 0.3 - 260.0 + 90.0 * sin(place.y / 800.0)), abs(place.x * 0.35 - place.y * 0.93 + 1900.0 + 120.0 * sin(place.x / 900.0)));
    road = min(road, abs(place.x * 0.8 - place.y * 0.6 + 1500.0));
    glow = max(glow, smoothstep(13.0, 6.0, road) * 0.34 * smoothstep(0.0, 0.3, lived));
    colour = mix(colour, vec3(0.6, 0.6, 0.58), smoothstep(20.0, 12.0, road) * step(0.1, lived));
    float wet = smoothstep(1.06, 0.98, river(place));
    colour = mix(colour, vec3(0.56, 0.62, 0.74), wet);
    glow = mix(glow, 0.0, wet);
    gl_FragColor = vec4(colour, clamp(glow, 0.0, 1.0));
  }
`;

// The wear on everything, which repeats without a seam: broad stains in red, streaks
// in green, chips in blue, and fine grain in alpha.
const WEAR_FRAGMENT = `
  varying vec2 vUv;
  ${NOISE}
  float tile(vec2 place, vec2 repeat, float set) {
    place *= repeat;
    vec2 cell = floor(place);
    vec2 inside = place - cell;
    inside = inside * inside * (3.0 - 2.0 * inside);
    float low = mix(chance(vec3(mod(cell, repeat), set)), chance(vec3(mod(cell + vec2(1.0, 0.0), repeat), set)), inside.x);
    float high = mix(chance(vec3(mod(cell + vec2(0.0, 1.0), repeat), set)), chance(vec3(mod(cell + 1.0, repeat), set)), inside.x);
    return mix(low, high, inside.y);
  }
  float tiles(vec2 place, vec2 repeat, float set, int layers) {
    float sum = 0.0;
    float share = 0.5;
    for (int layer = 0; layer < layers; layer++) {
      sum += tile(place, repeat, set + float(layer)) * share;
      repeat *= 2.0;
      share *= 0.5;
    }
    return sum;
  }
  void main() {
    float stains = tiles(vUv, vec2(4.0), 1.0, 7);
    float streaks = tiles(vUv, vec2(3.0, 40.0), 11.0, 5) * 0.7 + tiles(vUv, vec2(6.0, 70.0), 21.0, 4) * 0.4;
    float chips = tiles(vUv, vec2(13.0), 31.0, 6) * 0.72 + tiles(vUv, vec2(3.0), 41.0, 3) * 0.42;
    gl_FragColor = vec4(smoothstep(0.25, 0.75, stains), streaks, clamp(chips * 1.08, 0.0, 1.0), tiles(vUv, vec2(60.0), 61.0, 4));
  }
`;

// Where each sign is in the picture of all signs: [left, top, wide, high] in sevenths of
// its side.
const SIDE = 7;
const SIGNS = {
  rug: [0, 0, 2, 2], rosette: [2, 0, 2, 2], vanguard: [4, 0, 1, 1], crucible: [4, 1, 1, 1],
  bright: [0, 2, 1, 1], ramen: [1, 2, 1, 1], bazaar: [2, 2, 1, 2], star: [3, 2, 1, 2], letter: [4, 2, 1, 1],
  number: [0, 3, 1, 1], screen: [1, 3, 1, 1], eyes: [4, 3, 1, 1], orbit: [0, 4, 1, 1], snake: [1, 4, 1, 1], poster: [2, 4, 1, 1], shield: [3, 4, 1, 1], table: [4, 4, 1, 1],
  courtyard: [6, 0, 1, 2], engraved: [6, 2, 1, 1], sunflower: [6, 3, 1, 3], wreath: [6, 6, 1, 1],
  hangarWay: [0, 6, 1, 1], courtyardWay: [1, 6, 1, 1],
  burst: [5, 0, 1, 1], relief: [5, 1, 1, 2], console: [5, 3, 1, 2], way: [0, 5, 1, 1], four: [1, 5, 1, 1], eye: [2, 5, 1, 1], safety: [3, 5, 1, 1], wings: [4, 5, 1, 1], laurel: [5, 5, 1, 1],
};

// The corners of a sign in the picture: first the lower left one, then once round.
export function signSheet(name) {
  const [left, top, wide, high] = SIGNS[name];
  const from = [(left + 0.02) / SIDE, 1 - (top + high - 0.02) / SIDE];
  const to = [(left + wide - 0.02) / SIDE, 1 - (top + 0.02) / SIDE];
  return [from, [to[0], from[1]], to, [from[0], to[1]]];
}

// Draws every sign on one canvas of this size. All of them are simple shapes of our own
// in the manner of the ones in the game.
function drawMarks(size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const cell = size / SIDE;

  // Draws in a square from -1 to 1 with y upwards. Tall signs are 2 high each way.
  function inSign(name, work) {
    const [left, top, wide, high] = SIGNS[name];
    pen.save();
    pen.beginPath();
    pen.rect(left * cell, top * cell, wide * cell, high * cell);
    pen.clip();
    pen.translate((left + wide / 2) * cell, (top + high / 2) * cell);
    pen.scale((wide * cell) / 2, (-wide * cell) / 2);
    work();
    pen.restore();
  }
  function trace(points) {
    pen.beginPath();
    points.forEach(([x, y], index) => {
      if (index === 0) {
        pen.moveTo(x, y);
      } else {
        pen.lineTo(x, y);
      }
    });
  }
  function shape(points, colour) {
    pen.fillStyle = colour;
    trace(points);
    pen.closePath();
    pen.fill();
  }
  function line(points, width, colour) {
    pen.strokeStyle = colour;
    pen.lineWidth = width;
    trace(points);
    pen.stroke();
  }
  function ring(radius, width, colour, x = 0, y = 0) {
    pen.strokeStyle = colour;
    pen.lineWidth = width;
    pen.beginPath();
    pen.arc(x, y, radius, 0, Math.PI * 2);
    pen.stroke();
  }
  function disc(x, y, radius, colour) {
    pen.fillStyle = colour;
    pen.beginPath();
    pen.arc(x, y, radius, 0, Math.PI * 2);
    pen.fill();
  }
  function write(text, x, y, high, colour, font = "700 100px Arial, sans-serif") {
    pen.save();
    pen.translate(x, y);
    pen.scale(high / 100, -high / 100);
    pen.fillStyle = colour;
    pen.font = font;
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillText(text, 0, 0);
    pen.restore();
  }
  function around(count, work, from = 0) {
    for (let index = 0; index < count; index += 1) {
      pen.save();
      pen.rotate(from + (index / count) * Math.PI * 2);
      work(index);
      pen.restore();
    }
  }

  const pale = "rgba(238, 230, 218, 0.96)";
  // Ikora's round rug: rings of petals in dark red.
  inSign("rug", () => {
    const deep = "rgba(94, 34, 38, 1)";
    const light = "rgba(204, 162, 150, 1)";
    disc(0, 0, 0.98, deep);
    ring(0.93, 0.025, light);
    ring(0.86, 0.012, light);
    around(24, () => {
      shape([[0.72, 0], [0.78, 0.05], [0.84, 0], [0.78, -0.05]], light);
    });
    ring(0.69, 0.018, light);
    around(12, () => {
      pen.strokeStyle = light;
      pen.lineWidth = 0.016;
      pen.beginPath();
      pen.arc(0.5, 0, 0.17, 0, Math.PI * 2);
      pen.stroke();
      shape([[0.4, 0], [0.5, 0.045], [0.62, 0], [0.5, -0.045]], light);
    });
    disc(0, 0, 0.33, deep);
    ring(0.32, 0.02, light);
    around(8, () => {
      shape([[0.06, 0], [0.16, 0.06], [0.28, 0], [0.16, -0.06]], light);
    });
    disc(0, 0, 0.05, light);
  });
  // The worn plate where Zavala stands: a fan of triangles in a double ring.
  inSign("rosette", () => {
    const copper = "rgba(196, 146, 116, 0.95)";
    const dark = "rgba(70, 66, 66, 0.9)";
    disc(0, 0, 0.97, "rgba(128, 104, 90, 0.55)");
    ring(0.95, 0.02, copper);
    ring(0.86, 0.012, copper);
    around(72, () => {
      line([[0.87, 0], [0.94, 0]], 0.014, copper);
    });
    pen.save();
    pen.beginPath();
    pen.arc(0, 0, 0.84, 0, Math.PI * 2);
    pen.clip();
    for (let row = -7; row <= 7; row += 1) {
      for (let column = -8; column <= 8; column += 1) {
        const x = column * 0.15 + (row & 1) * 0.075;
        const y = row * 0.13;
        const key = Math.abs(Math.sin(row * 12.9 + column * 78.2));
        if (x > -0.34 && key > 0.24) {
          let colour = copper;
          if (key < 0.42) {
            colour = dark;
          }
          shape([[x - 0.072, y - 0.062], [x + 0.072, y - 0.062], [x, y + 0.062]], colour);
        }
      }
    }
    for (let index = 0; index < 16; index += 1) {
      line([[-0.36, 0.8 - index * 0.106], [-0.95, 0.8 - index * 0.106]], 0.02, copper);
      line([[-0.36, 0.8 - index * 0.106], [-0.95, 0.5 - index * 0.106]], 0.012, copper);
    }
    line([[-0.35, -0.9], [-0.35, 0.9]], 0.03, copper);
    pen.restore();
  });
  // The crest of the Vanguard, cut into bands.
  function crest(colour, ground) {
    shape([[-0.62, 0.86], [0.62, 0.86], [0.62, -0.3], [0, -0.92], [-0.62, -0.3]], colour);
    shape([[-0.5, 0.74], [0.5, 0.74], [0.5, 0.66], [-0.5, 0.66]], ground);
    for (const side of [-1, 1]) {
      shape([[side * 0.06, 0.56], [side * 0.5, 0.56], [side * 0.5, 0.42], [side * 0.2, 0.42]], ground);
      shape([[side * 0.06, 0.38], [side * 0.5, 0.3], [side * 0.5, 0.16], [side * 0.06, 0.16]], ground);
      shape([[side * 0.06, 0.06], [side * 0.5, 0.06], [side * 0.5, -0.06], [side * 0.06, -0.3]], ground);
      shape([[side * 0.06, -0.42], [side * 0.5, -0.18], [side * 0.5, -0.26], [side * 0.06, -0.74]], ground);
    }
  }
  inSign("vanguard", () => {
    crest(pale, "rgba(150, 26, 24, 1)");
  });
  inSign("shield", () => {
    crest("rgba(150, 190, 236, 0.95)", "rgba(20, 40, 96, 1)");
  });
  inSign("crucible", () => {
    const red = "rgba(166, 24, 26, 1)";
    shape([[0, 0.9], [0.13, 0.62], [0, 0.34], [-0.13, 0.62]], red);
    shape([[0, -0.9], [0.13, -0.62], [0, -0.34], [-0.13, -0.62]], red);
    for (const side of [-1, 1]) {
      shape([[side * 0.12, 0.2], [side * 0.72, 0.62], [side * 0.5, 0.04], [side * 0.9, 0], [side * 0.5, -0.04], [side * 0.72, -0.62], [side * 0.12, -0.2], [side * 0.3, 0]], red);
    }
  });
  // The sign of Tess's shop: two letters in a sunburst.
  inSign("bright", () => {
    const light = "rgba(150, 178, 232, 1)";
    around(28, () => {
      line([[0.6, 0], [0.78, 0]], 0.03, light);
    });
    ring(0.54, 0.045, light);
    line([[-0.06, 0.26], [-0.34, 0.26], [-0.34, -0.26], [-0.06, -0.26]], 0.09, light);
    line([[-0.34, 0], [-0.1, 0]], 0.08, light);
    line([[0.02, 0.28], [0.18, -0.26], [0.34, 0.28]], 0.09, light);
  });
  // A bowl of noodles in neon tubes.
  inSign("ramen", () => {
    const blue = "rgba(90, 170, 255, 1)";
    const pink = "rgba(255, 86, 132, 1)";
    ring(0.86, 0.06, blue);
    ring(0.74, 0.03, "rgba(255, 220, 230, 1)");
    line([[-0.5, 0.02], [0.5, 0.02]], 0.08, pink);
    pen.strokeStyle = pink;
    pen.lineWidth = 0.08;
    pen.beginPath();
    pen.arc(0, 0.02, 0.44, Math.PI, Math.PI * 2);
    pen.stroke();
    for (const x of [-0.2, 0, 0.2]) {
      line([[x, 0.16], [x + 0.08, 0.28], [x - 0.04, 0.4], [x + 0.06, 0.54]], 0.05, pink);
    }
    line([[0.12, 0.1], [0.56, 0.5]], 0.04, "rgba(255, 220, 230, 1)");
  });
  // The way sign on the wall of the inner yard, a triangle of lines in a disc.
  inSign("bazaar", () => {
    const light = "rgba(214, 200, 172, 0.92)";
    disc(0, 0.86, 0.9, light);
    for (let index = 0; index < 11; index += 1) {
      const y = 0.38 + index * 0.09;
      const half = 0.56 * (1 - index / 11);
      line([[-half, y], [half, y]], 0.055, "rgba(44, 42, 40, 1)");
    }
    write("BAZAAR", 0.04, -0.42, 0.3, light);
    write("MERCADO", 0.04, -0.86, 0.3, light);
    write("市場", 0.04, -1.36, 0.36, light);
  });
  // The banners beside Ikora: a many pointed star over a plain field.
  inSign("star", () => {
    pen.fillStyle = "rgba(206, 78, 92, 1)";
    pen.fillRect(-1, -2, 2, 4);
    pen.fillStyle = "rgba(170, 28, 30, 1)";
    pen.fillRect(-1, -2, 2, 1.5);
    pen.fillStyle = pale;
    pen.fillRect(-1, -0.56, 2, 0.07);
    pen.fillRect(-1, 1.84, 2, 0.05);
    pen.translate(0, 0.66);
    around(16, () => {
      shape([[0.42, -0.09], [0.86, 0], [0.42, 0.09]], pale);
    });
    disc(0, 0, 0.5, "rgba(170, 28, 30, 1)");
    around(8, () => {
      shape([[0.1, -0.08], [0.46, 0], [0.1, 0.08]], pale);
    });
  });
  inSign("letter", () => {
    write("M", 0, 0, 1.9, "rgba(236, 232, 224, 1)", "900 100px Arial, sans-serif");
  });
  inSign("number", () => {
    pen.fillStyle = "rgba(214, 206, 190, 0.95)";
    pen.fillRect(-0.95, -0.95, 1.9, 1.9);
    write("03", 0, 0, 1.3, "rgba(34, 32, 32, 1)");
  });
  inSign("screen", () => {
    pen.fillStyle = "rgba(20, 60, 76, 0.9)";
    pen.fillRect(-0.95, -0.95, 1.9, 1.9);
    const light = "rgba(150, 240, 255, 1)";
    for (let index = 0; index < 8; index += 1) {
      line([[-0.84, 0.7 - index * 0.2], [-0.84 + 0.25 + ((index * 37) % 10) * 0.03, 0.7 - index * 0.2]], 0.06, light);
    }
    line([[0.34, 0.8], [0.12, 0.3], [0.26, -0.7], [0.34, -0.8], [0.42, -0.7], [0.56, 0.3], [0.34, 0.8]], 0.05, light);
    line([[0.34, 0.6], [0.34, -0.6]], 0.03, light);
    ring(0.28, 0.02, light, 0.34, 0.1);
  });
  // The painted cloth across the Hangar's floor: a big dark eye in a ring of rays.
  inSign("eyes", () => {
    const ink = "rgba(30, 27, 24, 1)";
    const ground = "rgba(190, 160, 98, 1)";
    pen.fillStyle = ground;
    pen.fillRect(-1, -1, 2, 2);
    around(22, (index) => {
      shape([[0.42, -0.02], [0.9 - 0.12 * (index % 2), -0.07], [0.9 - 0.12 * (index % 2), 0.05], [0.42, 0.03]], ink);
    });
    disc(0, 0, 0.38, ink);
    ring(0.27, 0.05, ground);
    disc(0, 0, 0.1, ground);
    for (const side of [-1, 1]) {
      line([[-1, side * 0.95], [1, side * 0.95]], 0.07, ink);
      shape([[side, 0.5], [side * 0.8, 0], [side, -0.5]], ink);
    }
  });
  inSign("orbit", () => {
    disc(0, 0, 0.92, "rgba(232, 214, 196, 1)");
    ring(0.8, 0.03, "rgba(120, 26, 20, 1)");
    shape([[0, 0.62], [0.62, -0.42], [-0.62, -0.42]], "rgba(140, 30, 22, 1)");
    for (const shift of [-0.06, 0.12, 0.3]) {
      line([[shift - 0.12, -0.3], [shift + 0.06, -0.02]], 0.075, "rgba(232, 214, 196, 1)");
    }
  });
  // The round sign of the Drifter's games: three coils that bite each other.
  inSign("snake", () => {
    const green = "rgba(120, 214, 150, 1)";
    around(3, () => {
      pen.strokeStyle = green;
      pen.lineWidth = 0.13;
      pen.beginPath();
      pen.arc(0.34, 0, 0.42, -2.2, 1.9);
      pen.stroke();
      shape([[0.1, 0.36], [0.24, 0.6], [0.36, 0.38]], green);
    });
    ring(0.88, 0.05, green);
  });
  inSign("poster", () => {
    pen.fillStyle = "rgba(206, 186, 150, 1)";
    pen.fillRect(-0.7, -0.95, 1.4, 1.9);
    shape([[-0.6, -0.1], [0, 0.8], [0.6, -0.1]], "rgba(168, 58, 34, 1)");
    disc(0, 0.2, 0.2, "rgba(36, 60, 92, 1)");
    for (let index = 0; index < 4; index += 1) {
      line([[-0.5, -0.36 - index * 0.14], [0.5 - (index % 3) * 0.2, -0.36 - index * 0.14]], 0.05, "rgba(46, 40, 38, 1)");
    }
  });
  // The glowing table between the Courtyard and the Hangar.
  inSign("table", () => {
    const light = "rgba(210, 255, 255, 1)";
    for (const radius of [0.22, 0.42, 0.62, 0.9]) {
      ring(radius, 0.02, light);
    }
    around(12, () => {
      line([[0.62, 0], [0.9, 0]], 0.014, light);
    });
    ring(0.3, 0.02, "rgba(255, 150, 120, 1)", 0.1, 0.08);
  });
  // The great sun on Tess's curtains, whose rays grow towards the corners.
  inSign("burst", () => {
    const light = "rgba(240, 244, 255, 1)";
    around(36, (index) => {
      const far = 0.72 + 0.22 * Math.abs(Math.sin(index * 1.57 * 0.5));
      shape([[0.42, -0.018], [far, 0], [0.42, 0.018]], light);
    });
    ring(0.36, 0.05, light);
    line([[-0.04, 0.17], [-0.23, 0.17], [-0.23, -0.17], [-0.04, -0.17]], 0.06, light);
    line([[-0.23, 0], [-0.08, 0]], 0.05, light);
    line([[0.02, 0.19], [0.12, -0.17], [0.23, 0.19]], 0.06, light);
  });
  // A tall gilt relief: a figure before a wheel, between two guards.
  inSign("relief", () => {
    const gold = "rgba(206, 184, 104, 1)";
    const deep = "rgba(96, 80, 40, 1)";
    shape([[-0.5, -1.9], [0.5, -1.9], [0.5, 1.5], [0.3, 1.86], [-0.3, 1.86], [-0.5, 1.5]], deep);
    ring(0.4, 0.07, gold, 0, 1.3);
    ring(0.26, 0.05, gold, 0, 1.3);
    disc(0, 1.3, 0.13, gold);
    shape([[-0.42, 0.9], [-0.16, 0.5], [0, 0.72], [0.16, 0.5], [0.42, 0.9], [0.4, 0.3], [0.24, 0], [-0.24, 0], [-0.4, 0.3]], gold);
    disc(0, 0.42, 0.15, deep);
    disc(0, 0.42, 0.11, gold);
    shape([[-0.26, 0.2], [0.26, 0.2], [0.18, -0.9], [-0.18, -0.9]], gold);
    line([[0, 0.2], [0, -0.9]], 0.035, deep);
    for (const side of [-1, 1]) {
      disc(side * 0.36, -0.1, 0.09, gold);
      shape([[side * 0.26, -0.22], [side * 0.46, -0.22], [side * 0.44, -1.1], [side * 0.28, -1.1]], gold);
      line([[side * 0.2, 0.16], [side * 0.2, -1.2]], 0.03, deep);
    }
    ring(0.3, 0.06, gold, 0, -1.46);
    ring(0.17, 0.04, gold, 0, -1.46);
  });
  // A slim console of the vaults: a lamp, the shield, shelves and slanted screens.
  inSign("console", () => {
    pen.fillStyle = "rgba(20, 24, 34, 1)";
    pen.fillRect(-0.9, -1.95, 1.8, 3.9);
    pen.fillStyle = "rgba(240, 244, 240, 1)";
    pen.fillRect(-0.6, 1.5, 1.2, 0.26);
    const light = "rgba(214, 226, 240, 1)";
    shape([[-0.5, 0.96], [0, 0.72], [0.5, 0.96], [0.5, 0.68], [0, 0.42], [-0.5, 0.68]], light);
    ring(0.2, 0.09, light, 0, 1.06);
    shape([[-0.3, 0.42], [0, 0.26], [0.3, 0.42], [0, 0.08]], light);
    for (const y of [-0.14, -0.3, -0.46]) {
      pen.fillStyle = "rgba(196, 204, 214, 1)";
      pen.fillRect(-0.62, y, 1.24, 0.08);
    }
    shape([[-0.66, -1.06], [-0.04, -1.06], [-0.1, -0.68], [-0.6, -0.68]], "rgba(110, 190, 255, 1)");
    shape([[0.06, -1.06], [0.68, -1.06], [0.62, -0.68], [0.1, -0.68]], "rgba(150, 214, 255, 1)");
    pen.fillStyle = "rgba(190, 198, 208, 1)";
    pen.fillRect(-0.8, -1.8, 1.6, 0.62);
    pen.fillStyle = "rgba(70, 80, 96, 1)";
    pen.fillRect(-0.6, -1.66, 1.2, 0.1);
  });
  // The disc with a triangle of lines that points the ways through the Tower.
  inSign("way", () => {
    disc(0, 0.16, 0.76, "rgba(206, 196, 176, 0.96)");
    for (let index = 0; index < 13; index += 1) {
      const x = -0.44 + index * 0.0733;
      line([[x, -0.2], [x, 0.56 - Math.abs(x) * 1.7]], 0.036, "rgba(46, 44, 42, 1)");
    }
    write("HANGAR  ›", 0, -0.82, 0.24, "rgba(206, 196, 176, 0.96)");
  });
  // The pale oval with a triangle that points from the upper hall to the Hangar.
  inSign("hangarWay", () => {
    const light = "rgba(222, 214, 200, 0.96)";
    pen.save();
    pen.translate(0, 0.3);
    pen.scale(0.72, 1);
    disc(0, 0, 0.64, light);
    pen.restore();
    shape([[-0.24, 0.02], [0.24, 0.02], [0, 0.6]], "rgba(140, 30, 30, 1)");
    write("HANGAR  ›", 0, -0.5, 0.2, light);
    write("机库  ›", 0, -0.8, 0.28, light);
  });
  // Its fellow on the blue wall, which points back to the Courtyard. It hangs twice as high
  // as wide, so it is pressed flat here.
  inSign("courtyardWay", () => {
    const light = "rgba(222, 214, 200, 0.96)";
    pen.scale(1, 0.5);
    pen.save();
    pen.translate(0, 0.9);
    pen.scale(0.72, 1);
    disc(0, 0, 0.84, light);
    pen.restore();
    shape([[-0.32, 0.56], [0.32, 0.56], [0, 1.2]], "rgba(44, 48, 104, 1)");
    for (const [text, y] of [["COURTYARD", -0.42], ["PÁTIO", -0.86], ["庭院", -1.3]]) {
      write(text, 0.12, y, 0.23, light);
      line([[-0.68, y + 0.1], [-0.78, y], [-0.68, y - 0.1]], 0.05, light);
      line([[-0.8, y + 0.1], [-0.9, y], [-0.8, y - 0.1]], 0.05, light);
    }
  });
  inSign("four", () => {
    pen.fillStyle = "rgba(196, 190, 178, 0.96)";
    pen.fillRect(-0.9, -0.62, 1.8, 1.24);
    write("04", 0, 0, 1.1, "rgba(46, 44, 42, 1)");
  });
  // The eye on Saint-14's screens and banners.
  inSign("eye", () => {
    const light = "rgba(255, 238, 196, 1)";
    pen.fillStyle = "rgba(196, 160, 96, 0.8)";
    pen.fillRect(-0.96, -0.7, 1.92, 1.4);
    ring(0.2, 0.06, light);
    disc(0, 0, 0.09, light);
    for (const side of [-1, 1]) {
      line([[-0.6, 0], [-0.3, side * 0.27], [0, side * 0.36], [0.3, side * 0.27], [0.6, 0]], 0.05, light);
    }
    for (let index = 0; index < 5; index += 1) {
      line([[0.68, 0.5 - index * 0.2], [0.9, 0.5 - index * 0.2]], 0.03, light);
    }
  });
  // The board that counts the days without an accident.
  inSign("safety", () => {
    pen.fillStyle = "rgba(214, 214, 210, 1)";
    pen.fillRect(-0.96, 0.06, 1.92, 0.62);
    write("SITE SAFETY", 0, 0.5, 0.26, "rgba(30, 30, 34, 1)");
    write("DAYS SINCE LAST ACCIDENT", 0, 0.26, 0.12, "rgba(30, 30, 34, 1)");
    pen.fillStyle = "rgba(16, 18, 22, 1)";
    pen.fillRect(-0.5, -0.62, 1, 0.6);
    write("001", 0, -0.33, 0.5, "rgba(226, 230, 230, 1)");
  });
  // White wings over crossed blades, for red cloth and the round red floor.
  inSign("wings", () => {
    for (const side of [-1, 1]) {
      for (let index = 0; index < 5; index += 1) {
        shape([[side * 0.1, 0.2 - index * 0.1], [side * (0.9 - index * 0.13), 0.72 - index * 0.2], [side * (0.78 - index * 0.13), 0.44 - index * 0.17], [side * 0.12, 0.08 - index * 0.1]], pale);
      }
      line([[side * -0.12, -0.2], [side * 0.5, -0.84]], 0.07, pale);
    }
    shape([[0, 0.66], [0.15, 0.36], [0.08, -0.5], [0, -0.66], [-0.08, -0.5], [-0.15, 0.36]], pale);
  });
  // The print on the cloth over a ship: leaves in two bows round a slanted star.
  inSign("laurel", () => {
    for (const side of [-1, 1]) {
      const bow = [];
      for (let index = 0; index <= 12; index += 1) {
        const turn = -1.5 + index * 0.21;
        const at = [side * 0.72 * Math.cos(turn), 0.74 * Math.sin(turn)];
        bow.push(at);
        for (const lean of [-0.55, 0.55]) {
          const way = turn + 1.57 + lean;
          const [x, y] = [side * Math.cos(way), Math.sin(way)];
          shape([at, [at[0] + x * 0.12 - y * 0.045, at[1] + y * 0.12 + x * 0.045], [at[0] + x * 0.23, at[1] + y * 0.23], [at[0] + x * 0.12 + y * 0.045, at[1] + y * 0.12 - x * 0.045]], pale);
        }
      }
      line(bow, 0.03, pale);
    }
    shape([[0, 0.56], [0.13, 0.1], [0.5, -0.1], [0.12, -0.16], [0.02, -0.6], [-0.12, -0.12], [-0.46, 0.02], [-0.12, 0.12]], pale);
  });
  // The Bazaar's own: the way sign to the Courtyard, the sign cut into the steel door of
  // the second yard, the long orange cloth, and the crest on the great wall.
  inSign("courtyard", () => {
    const light = "rgba(206, 200, 184, 0.96)";
    pen.save();
    pen.translate(0, 0.9);
    pen.scale(0.72, 1);
    disc(0, 0, 0.84, light);
    pen.restore();
    for (let index = 0; index < 13; index += 1) {
      const x = -0.42 + index * 0.07;
      line([[x, 0.62], [x, 1.42 - Math.abs(x) * 1.7]], 0.036, "rgba(20, 28, 60, 1)");
    }
    for (const [text, y] of [["COURTYARD", -0.42], ["PÁTIO", -0.86], ["庭院", -1.3]]) {
      write(text, -0.12, y, 0.23, light);
      line([[0.68, y + 0.1], [0.78, y], [0.68, y - 0.1]], 0.05, light);
      line([[0.8, y + 0.1], [0.9, y], [0.8, y - 0.1]], 0.05, light);
    }
  });
  inSign("engraved", () => {
    const light = "rgba(222, 226, 226, 0.95)";
    disc(0, 0, 0.46, light);
    const dark = "rgba(74, 80, 84, 1)";
    for (let row = 0; row < 4; row += 1) {
      for (let column = 0; column < 3; column += 1) {
        const [x, y] = [-0.3 + column * 0.13, -0.24 + row * 0.15];
        shape([[x - 0.055, y - 0.05], [x + 0.055, y - 0.05], [x, y + 0.06]], dark);
        line([[0.12 + column * 0.1, y - 0.05], [0.17 + column * 0.1, y + 0.06]], 0.03, dark);
      }
    }
    line([[0.05, -0.44], [0.05, 0.44]], 0.02, dark);
    around(20, () => {
      line([[0.54, 0], [0.92, 0]], 0.012, light);
    });
  });
  inSign("sunflower", () => {
    pen.fillStyle = "rgba(232, 134, 40, 1)";
    pen.fillRect(-1, -3, 2, 6);
    const red = "rgba(146, 26, 20, 1)";
    for (const y of [-2.1, 0, 2.1]) {
      pen.save();
      pen.translate(0, y);
      around(22, () => {
        shape([[0.24, -0.02], [0.72, -0.07], [0.84, 0], [0.72, 0.07], [0.24, 0.02]], red);
      });
      ring(0.18, 0.05, red);
      pen.restore();
      for (const side of [-1, 1]) {
        for (const lift of [-1, 1]) {
          ring(0.17, 0.05, red, side * 0.62, y + lift * 1.05);
          ring(0.06, 0.05, red, side * 0.62, y + lift * 1.05);
        }
      }
    }
    line([[-0.94, -3], [-0.94, 3]], 0.05, red);
    line([[0.94, -3], [0.94, 3]], 0.05, red);
  });
  inSign("wreath", () => {
    const faint = "rgba(226, 226, 222, 0.8)";
    ring(0.5, 0.05, faint, 0, 0.1);
    disc(0, 0.1, 0.4, "rgba(226, 226, 222, 0.34)");
    shape([[-0.3, 0.12], [0, 0.42], [0.3, 0.12], [0.16, 0.12], [0, 0.26], [-0.16, 0.12]], faint);
    for (const side of [-1, 1]) {
      disc(side * 0.16, 0.02, 0.07, faint);
      for (let index = 0; index < 9; index += 1) {
        const turn = -1.35 + index * 0.27;
        const [x, y] = [side * Math.cos(turn), Math.sin(turn)];
        shape([[x * 0.6, 0.1 + y * 0.6], [x * 0.7 + y * 0.06 * side, 0.1 + y * 0.7 - 0.05], [x * 0.84, 0.16 + y * 0.8], [x * 0.7 - y * 0.06 * side, 0.1 + y * 0.7 + 0.05]], faint);
      }
      line([[side * 0.12, -0.6], [side * 0.12, -0.86]], 0.05, faint);
    }
    line([[0, -0.56], [0, -0.96]], 0.05, faint);
  });
  return canvas;
}

// A moment for the page between two pieces of work.
function rest() {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

// Paints the pictures. Resolves to { sky, city, wear, marks, dispose() }, all of them
// textures.
export async function paintPictures(THREE, renderer, quality) {
  const sizes = SIZES[quality];
  const triangle = new THREE.BufferGeometry();
  triangle.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  triangle.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();

  // Paints one picture in strips, so that no single one takes long.
  async function paint(target, fragmentShader, strips) {
    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms: {}, depthTest: false, depthWrite: false });
    const mesh = new THREE.Mesh(triangle, material);
    mesh.frustumCulled = false;
    scene.add(mesh);
    target.scissorTest = true;
    const hadClear = renderer.autoClear;
    for (let strip = 0; strip < strips; strip += 1) {
      const from = Math.floor((target.height * strip) / strips);
      const to = Math.floor((target.height * (strip + 1)) / strips);
      target.scissor.set(0, from, target.width, to - from);
      // The smaller copies are only made once all of it is there.
      target.texture.generateMipmaps = strip === strips - 1;
      renderer.autoClear = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.autoClear = hadClear;
      await rest();
    }
    target.scissorTest = false;
    scene.remove(mesh);
    material.dispose();
  }

  const smooth = { depthBuffer: false, generateMipmaps: true, minFilter: SMOOTH_COPIES };
  const sky = new THREE.WebGLRenderTarget(sizes.sky[0], sizes.sky[1], { ...smooth, wrapS: THREE.RepeatWrapping });
  const city = new THREE.WebGLRenderTarget(sizes.city, sizes.city, { ...smooth, anisotropy: 8 });
  const wear = new THREE.WebGLRenderTarget(sizes.wear, sizes.wear, { ...smooth, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 });
  await paint(wear, WEAR_FRAGMENT, 2);
  await paint(sky, SKY_FRAGMENT, 12);
  await paint(city, CITY_FRAGMENT, 4);
  triangle.dispose();
  const marks = new THREE.CanvasTexture(drawMarks(sizes.marks));
  marks.anisotropy = 4;
  await rest();
  return {
    sky: sky.texture,
    city: city.texture,
    wear: wear.texture,
    marks,
    dispose() {
      sky.dispose();
      city.dispose();
      wear.dispose();
      marks.dispose();
    },
  };
}
