// Explore: the pictures round the Tower of the first Destiny, painted once while the
// place loads: the evening sky, the Last City from above, the wear on stone and metal,
// and the signs on banners, walls and floors. After that they are only read.
import { SUN_WAY, unit } from "./tower-one-plan.js";
import { real } from "./tower-one-shades.js";

const SIZES = {
  high: { sky: [5120, 2560], city: 2048, wear: 1024, marks: 1024 },
  medium: { sky: [4096, 2048], city: 1536, wear: 1024, marks: 1024 },
  low: { sky: [2048, 1024], city: 1024, wear: 512, marks: 512 },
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

// Blue above, warm mist at the edge of the land, heaped clouds with bright rims low
// down and thin pink ones high up.
const SKY_FRAGMENT = `
  varying vec2 vUv;
  ${NOISE}
  const vec3 SUN = vec3(${unit(SUN_WAY).map(real).join(", ")});
  float heaps(vec3 way) {
    vec3 place = vec3(way.x * 2.6, way.y * 5.6, way.z * 2.6) + 4.0;
    float shape = cloud(place, 6) + 0.16 * cloud(place * 5.0 + 9.0, 4);
    float band = smoothstep(-0.02, 0.1, way.y) * (0.9 * smoothstep(0.7, 0.2, way.y) + 0.1);
    float side = 0.5 + 0.5 * hills(vec3(way.x * 1.7, 3.0, way.z * 1.7));
    return shape * (0.72 + 0.42 * side) * band;
  }
  void main() {
    float turn = (vUv.x - 0.5) * 6.2831853;
    float rise = (vUv.y - 0.5) * 3.1415927;
    vec3 way = vec3(sin(turn) * cos(rise), sin(rise), -cos(turn) * cos(rise));
    float up = max(way.y, 0.0);
    float sun = max(dot(way, SUN), 0.0);
    float flat2 = max(dot(normalize(vec3(way.x, 0.0, way.z)), normalize(vec3(SUN.x, 0.0, SUN.z))), 0.0);
    vec3 light = mix(vec3(0.38, 0.38, 0.46), vec3(0.15, 0.19, 0.33), smoothstep(0.08, 0.7, up));
    vec3 edge = mix(vec3(0.4, 0.31, 0.33), vec3(0.95, 0.56, 0.3), flat2 * flat2 * 0.9);
    // Over the City the whole sky is a pale, warm grey.
    float city = smoothstep(-0.3, 0.8, way.z);
    light = mix(light, mix(vec3(0.72, 0.64, 0.56), vec3(0.46, 0.46, 0.5), smoothstep(0.1, 0.9, up)), city * 0.85);
    edge = mix(edge, vec3(1.35, 0.95, 0.52), city * 0.75);
    light = mix(edge, light, smoothstep(0.0, 0.2, up));
    light += vec3(0.6, 0.36, 0.13) * pow(sun, 5.0) * 0.7;

    // Thin streaks high up, seen as on a flat ceiling.
    vec2 ceiling = way.xz / (up + 0.16);
    float bend = cloud(vec3(ceiling * 0.8, 5.0), 4);
    vec2 drawn = vec2(ceiling.x * 0.75 + ceiling.y * 0.3, ceiling.y * 1.6 - ceiling.x * 0.6) + bend * 1.5;
    float streaks = cloud(vec3(drawn * 1.05, 1.0), 7);
    float patches = cloud(vec3(ceiling * 0.42, 8.0), 4);
    float puffs = cloud(vec3(ceiling * 6.5 + bend, 3.0), 4);
    float thin = smoothstep(0.5, 0.82, streaks * 0.62 + patches * 0.55 + (puffs - 0.5) * 0.16) * smoothstep(0.07, 0.3, up);
    vec3 pink = mix(vec3(0.6, 0.44, 0.58), vec3(1.15, 0.72, 0.78), thin) + vec3(0.4, 0.22, 0.1) * pow(sun, 3.0);
    light = mix(light, pink, thin * 0.86);

    // Heaped clouds: lit where there is less cloud on the way to the sun.
    float thick = heaps(way);
    float cover = smoothstep(0.43, 0.52, thick);
    if (cover > 0.0) {
      vec3 toSun = normalize(SUN - way * dot(SUN, way) + vec3(0.0001));
      float beside = heaps(normalize(way + toSun * 0.035)) * 0.6 + heaps(normalize(way + toSun * 0.09)) * 0.4;
      float lit = clamp(0.5 + (thick - beside) * 6.0, 0.0, 1.0);
      vec3 shade = mix(vec3(0.26, 0.26, 0.35), vec3(0.36, 0.27, 0.28), flat2);
      shade = mix(shade, vec3(0.5, 0.45, 0.42), city * 0.7);
      vec3 bright = mix(vec3(0.68, 0.5, 0.5), vec3(1.6, 1.1, 0.64), max(flat2 * flat2, city * 0.62));
      vec3 heap = mix(shade, bright, lit * lit);
      heap += vec3(1.1, 0.75, 0.4) * smoothstep(0.52, 0.45, thick) * pow(sun, 3.0);
      light = mix(light, mix(heap, edge, smoothstep(0.13, 0.0, up) * 0.75), cover * 0.94);
    }
    // Two trails of ships.
    float trail = abs(dot(way, normalize(vec3(0.42, -0.62, 0.66))) + 0.02 * sin(way.x * 5.0));
    light += vec3(0.5, 0.46, 0.48) * smoothstep(0.0022, 0.0004, trail) * smoothstep(0.62, 0.7, hills(way * 2.1 + 9.0) + 0.2) * smoothstep(0.1, 0.2, up);
    // Below the edge of the land there is only mist.
    light = mix(light, edge * 0.92, smoothstep(0.0, -0.02, way.y));
    gl_FragColor = vec4(sqrt(clamp(light / 2.4, 0.0, 1.0)) + (chance(vec3(gl_FragCoord.xy, 77.0)) - 0.5) / 255.0, 1.0);
  }
`;

// The Last City from above, 9 km wide with the Tower in the middle: roofs in blocks,
// streets of light, woods and a bright river. Alpha is how much it shines itself.
const CITY_FRAGMENT = `
  varying vec2 vUv;
  ${NOISE}
  float river(vec2 place) {
    float bend = -1500.0 - place.y * 0.32 + 520.0 * sin(place.y / 1050.0 + 0.6) + 160.0 * sin(place.y / 390.0);
    return abs(place.x - bend) / (110.0 + 60.0 * sin(place.y / 700.0));
  }
  void main() {
    vec2 place = (vUv - 0.5) * 9000.0;
    float broad = cloud(vec3(place / 900.0, 2.0), 5);
    float detail = cloud(vec3(place / 120.0, 6.0), 4);
    // Where people live: before the Tower, thinning out to the hills.
    float far = length(place - vec2(200.0, 1700.0)) / 3300.0;
    float lived = smoothstep(0.98, 0.5, far + (broad - 0.4) * 1.7) * smoothstep(-500.0, 260.0, place.y + (broad - 0.5) * 600.0);
    vec3 woods = mix(vec3(0.17, 0.2, 0.18), vec3(0.28, 0.27, 0.21), smoothstep(0.35, 0.7, broad));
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
    vec3 roof = mix(vec3(0.45, 0.4, 0.4), vec3(0.72, 0.55, 0.44), key);
    roof = mix(roof, vec3(0.32, 0.34, 0.4), step(0.72, chance(vec3(floor(block) * 5.0 + house, 7.0))));
    vec2 inHouse = fract(vec2(inBlock.x * 5.0, inBlock.y * 4.0) + 0.6 * chance(vec3(floor(block), 3.0)));
    roof *= 0.62 + 0.5 * smoothstep(0.0, 0.16, min(inHouse.x, inHouse.y));
    float isStreet = max(step(inBlock.x, 0.09), step(inBlock.y, 0.1));
    roof = mix(roof, vec3(0.2, 0.2, 0.23), isStreet);
    float isLived = step(0.46, lived + (chance(vec3(floor(block), 9.0)) - 0.5) * 0.7);
    colour = mix(colour, roof, isLived);
    glow = isLived * (step(0.985, chance(vec3(floor(place / 7.0), 11.0))) * 0.7 + isStreet * step(0.8, chance(vec3(floor(place / 12.0), 13.0))) * 0.45);
    // The great roads out of the City, lit from end to end.
    float road = min(abs(place.x * 0.94 + place.y * 0.3 - 260.0 + 90.0 * sin(place.y / 800.0)), abs(place.x * 0.35 - place.y * 0.93 + 1900.0 + 120.0 * sin(place.x / 900.0)));
    road = min(road, abs(place.x * 0.8 - place.y * 0.6 + 1500.0));
    glow = max(glow, smoothstep(13.0, 6.0, road) * 0.34 * smoothstep(0.0, 0.3, lived));
    colour = mix(colour, vec3(0.42, 0.32, 0.27), smoothstep(20.0, 12.0, road) * step(0.1, lived));
    float wet = smoothstep(1.06, 0.98, river(place));
    colour = mix(colour, vec3(0.86, 0.8, 0.78), wet);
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

// Where each sign is in the picture of all signs: [left, top, wide, high] in quarters
// of its side.
const SIGNS = {
  vanguard: [0, 0, 1, 1], monarchy: [1, 0, 1, 1], cult: [2, 0, 1, 1], orbit: [3, 0, 1, 1],
  vault: [0, 1, 1, 1], speaker: [1, 1, 1, 1], crucible: [2, 1, 1, 1], arrow: [3, 1, 1, 1],
  medal: [0, 2, 2, 2], hologram: [2, 2, 1, 1], ring: [3, 2, 1, 1], screen: [2, 3, 1, 1], map: [3, 3, 1, 1],
};

// The corners of a sign in the picture: first the lower left one, then once round.
export function signSheet(name) {
  const [left, top, wide, high] = SIGNS[name];
  const from = [(left + 0.02) / 4, 1 - (top + high - 0.02) / 4];
  const to = [(left + wide - 0.02) / 4, 1 - (top + 0.02) / 4];
  return [from, [to[0], from[1]], to, [from[0], to[1]]];
}

// Draws every sign on one canvas of this size. All of them are simple shapes of our own
// in the manner of the ones in the game.
function drawMarks(size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const cell = size / 4;

  // Draws in a square from -1 to 1 with y upwards.
  function inSign(name, work) {
    const [left, top, wide, high] = SIGNS[name];
    pen.save();
    pen.beginPath();
    pen.rect(left * cell, top * cell, wide * cell, high * cell);
    pen.clip();
    pen.translate((left + wide / 2) * cell, (top + high / 2) * cell);
    pen.scale((wide * cell) / 2, (-high * cell) / 2);
    work();
    pen.restore();
  }
  function shape(points, colour) {
    pen.fillStyle = colour;
    pen.beginPath();
    points.forEach(([x, y], index) => {
      if (index === 0) {
        pen.moveTo(x, y);
      } else {
        pen.lineTo(x, y);
      }
    });
    pen.closePath();
    pen.fill();
  }
  function ring(radius, width, colour) {
    pen.strokeStyle = colour;
    pen.lineWidth = width;
    pen.beginPath();
    pen.arc(0, 0, radius, 0, Math.PI * 2);
    pen.stroke();
  }
  function disc(x, y, radius, colour) {
    pen.fillStyle = colour;
    pen.beginPath();
    pen.arc(x, y, radius, 0, Math.PI * 2);
    pen.fill();
  }
  function line(points, width, colour) {
    pen.strokeStyle = colour;
    pen.lineWidth = width;
    pen.beginPath();
    points.forEach(([x, y], index) => {
      if (index === 0) {
        pen.moveTo(x, y);
      } else {
        pen.lineTo(x, y);
      }
    });
    pen.stroke();
  }

  const pale = "rgba(236, 214, 204, 0.95)";
  // The shield of the Vanguard, cut into bands and wedges.
  inSign("vanguard", () => {
    shape([[-0.62, 0.86], [0.62, 0.86], [0.62, -0.3], [0, -0.92], [-0.62, -0.3]], pale);
    // Its cuts are open, so that the cloth shows in them whatever its colour is.
    const gap = "rgba(0, 0, 0, 1)";
    pen.globalCompositeOperation = "destination-out";
    shape([[-0.5, 0.74], [0.5, 0.74], [0.5, 0.66], [-0.5, 0.66]], gap);
    for (const side of [-1, 1]) {
      shape([[side * 0.06, 0.56], [side * 0.5, 0.56], [side * 0.5, 0.42], [side * 0.2, 0.42]], gap);
      shape([[side * 0.06, 0.38], [side * 0.5, 0.3], [side * 0.5, 0.16], [side * 0.06, 0.16]], gap);
      shape([[side * 0.06, 0.06], [side * 0.5, 0.06], [side * 0.5, -0.06], [side * 0.06, -0.3]], gap);
      shape([[side * 0.06, -0.42], [side * 0.5, -0.18], [side * 0.5, -0.26], [side * 0.06, -0.74]], gap);
    }
    pen.globalCompositeOperation = "source-over";
  });
  inSign("monarchy", () => {
    disc(0, 0, 0.92, "rgba(232, 214, 196, 1)");
    ring(0.8, 0.03, "rgba(120, 26, 20, 1)");
    shape([[0, 0.62], [0.62, -0.42], [-0.62, -0.42]], "rgba(140, 30, 22, 1)");
    for (const shift of [-0.06, 0.12, 0.3]) {
      line([[shift - 0.12, -0.3], [shift + 0.06, -0.02]], 0.075, "rgba(232, 214, 196, 1)");
    }
  });
  inSign("cult", () => {
    const colours = ["rgba(214, 160, 52, 1)", "rgba(190, 48, 34, 1)", "rgba(230, 218, 205, 1)"];
    colours.forEach((colour, index) => {
      const far = 0.34 + index * 0.24;
      pen.strokeStyle = colour;
      pen.lineWidth = 0.15;
      pen.beginPath();
      pen.moveTo(-0.82 + index * 0.24, -0.86);
      pen.lineTo(-0.82 + index * 0.24, 0.86 - far - 0.1);
      pen.arc(-0.42 + index * 0.24, 0.86 - far - 0.1, 0.4, Math.PI, Math.PI / 2, true);
      pen.lineTo(0.7, 0.86 - far + 0.3);
      pen.stroke();
    });
  });
  inSign("orbit", () => {
    ring(0.6, 0.09, pale);
    ring(0.42, 0.03, pale);
    line([[-0.86, -0.8], [-0.42, -0.38]], 0.06, pale);
    line([[0.42, 0.38], [0.86, 0.8]], 0.06, pale);
    disc(0.46, 0.4, 0.2, pale);
    shape([[-0.22, 0.24], [0.2, 0.24], [0.2, 0.02], [0.02, 0.02], [0.02, -0.26], [-0.22, -0.26]], pale);
  });
  inSign("vault", () => {
    const light = "rgba(196, 196, 214, 0.95)";
    ring(0.62, 0.09, light);
    disc(0, 0, 0.3, light);
    disc(0, 0, 0.13, "rgba(40, 42, 96, 1)");
    for (const side of [-1, 1]) {
      shape([[side * 0.98, 0.5], [side * 0.98, 0.2], [side * 0.3, -0.84], [0, -0.98], [0, -0.7], [side * 0.5, -0.46], [side * 0.74, 0.1]], light);
    }
  });
  inSign("speaker", () => {
    const light = "rgba(190, 150, 142, 0.85)";
    for (const radius of [0.24, 0.5, 0.52]) {
      ring(radius, 0.018, light);
    }
    for (let index = 0; index < 8; index += 1) {
      const angle = (index / 8) * Math.PI * 2;
      line([[0, 0], [Math.cos(angle) * 0.52, Math.sin(angle) * 0.52]], 0.014, light);
      line([[Math.cos(angle) * 0.5, Math.sin(angle) * 0.5], [Math.cos(angle + 1.57) * 0.5, Math.sin(angle + 1.57) * 0.5]], 0.014, light);
      disc(Math.cos(angle) * 0.8, Math.sin(angle) * 0.8, 0.07 + 0.05 * (index % 3), light);
    }
  });
  inSign("crucible", () => {
    shape([[-0.1, 0.9], [0.1, 0.9], [0.1, -0.9], [-0.1, -0.9]], pale);
    for (const side of [-1, 1]) {
      shape([[side * 0.2, 0.62], [side * 0.86, 0.3], [side * 0.56, 0.02], [side * 0.86, -0.3], [side * 0.2, -0.62], [side * 0.44, 0]], pale);
    }
  });
  inSign("arrow", () => {
    const yellow = "rgba(206, 164, 34, 1)";
    shape([[-0.9, -0.9], [-0.2, -0.9], [0.5, 0], [-0.2, 0.9], [-0.9, 0.9], [-0.2, 0]], yellow);
    shape([[0.2, -0.9], [0.5, -0.9], [0.94, -0.3], [0.94, 0.3], [0.5, 0.9], [0.2, 0.9], [0.84, 0]], yellow);
    // Much of the paint is gone.
    pen.globalCompositeOperation = "destination-out";
    for (let index = 0; index < 90; index += 1) {
      const [x, y] = [Math.sin(index * 12.9 + 1) * 0.95, Math.sin(index * 7.31 + 4) * 0.95];
      const size = 0.05 + 0.15 * Math.abs(Math.sin(index * 3.7));
      shape([[x - size, y - size * 0.3], [x + size * 0.2, y - size * 0.7], [x + size, y + size * 0.2], [x - size * 0.1, y + size * 0.6]], "rgba(0, 0, 0, 1)");
    }
    pen.globalCompositeOperation = "source-over";
  });
  // The round plate in the plaza's floor: a dark ring of ornament round a pale field
  // with letters and the worn map of an old world.
  inSign("medal", () => {
    const dark = "rgba(64, 48, 46, 0.92)";
    const light = "rgba(178, 156, 142, 0.95)";
    disc(0, 0, 0.98, "rgba(164, 142, 128, 0.75)");
    ring(0.885, 0.17, dark);
    ring(0.975, 0.012, light);
    ring(0.79, 0.012, light);
    for (let index = 0; index < 44; index += 1) {
      const angle = (index / 44) * Math.PI * 2;
      const [x, y] = [Math.cos(angle) * 0.885, Math.sin(angle) * 0.885];
      if (index % 2 === 0) {
        disc(x, y, 0.055, light);
        disc(x, y, 0.036, dark);
        disc(x, y, 0.018, light);
      } else {
        for (const lean of [0, 1, 2, 3]) {
          const turn = angle + (lean / 4) * Math.PI * 2 + Math.PI / 4;
          disc(x + Math.cos(turn) * 0.034, y + Math.sin(turn) * 0.034, 0.02, light);
        }
      }
    }
    // Land on the old map: worn patches.
    for (let index = 0; index < 60; index += 1) {
      const angle = Math.sin(index * 12.9) * 3.1;
      const far = 0.1 + 0.44 * Math.abs(Math.sin(index * 7.7));
      disc(Math.cos(angle) * far, Math.sin(angle) * far * 0.7 - 0.06, 0.03 + 0.06 * Math.abs(Math.sin(index * 3.3)), "rgba(120, 100, 74, 0.28)");
    }
    pen.save();
    pen.scale(1, -1);
    pen.fillStyle = "rgba(78, 52, 46, 0.95)";
    pen.font = "600 0.1px Georgia, serif";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    const words = "ATRIVM PROPVGNATORVM";
    for (let index = 0; index < words.length; index += 1) {
      pen.save();
      pen.rotate((index - (words.length - 1) / 2) * 0.105);
      pen.translate(0, -0.64);
      pen.fillText(words[index], 0, 0);
      pen.restore();
    }
    pen.restore();
    for (const x of [-0.12, 0, 0.12]) {
      shape([[x, 0.52], [x + 0.035, 0.46], [x, 0.4], [x - 0.035, 0.46]], dark);
    }
  });
  inSign("hologram", () => {
    pen.fillStyle = "rgba(90, 200, 255, 0.95)";
    pen.fillRect(-0.8, -0.6, 1.6, 1.2);
    shape([[-0.5, 0.2], [0.1, 0.2], [0.1, 0.42], [0.56, 0], [0.1, -0.42], [0.1, -0.2], [-0.5, -0.2]], "rgba(235, 250, 255, 1)");
  });
  inSign("ring", () => {
    ring(0.9, 0.08, "rgba(150, 118, 70, 1)");
    for (let index = 0; index < 28; index += 1) {
      const angle = (index / 28) * Math.PI * 2;
      disc(Math.cos(angle) * 0.76, Math.sin(angle) * 0.76, 0.055, "rgba(170, 140, 90, 1)");
    }
    ring(0.62, 0.04, "rgba(150, 118, 70, 1)");
  });
  inSign("screen", () => {
    pen.fillStyle = "rgba(255, 176, 74, 0.95)";
    pen.fillRect(-0.95, -0.95, 1.9, 1.9);
    for (let index = 0; index < 9; index += 1) {
      pen.fillStyle = "rgba(255, 238, 196, 0.95)";
      pen.fillRect(-0.8, 0.7 - index * 0.18, 0.5 + ((index * 37) % 10) * 0.1, 0.07);
    }
  });
  inSign("map", () => {
    pen.fillStyle = "rgba(222, 198, 150, 1)";
    pen.fillRect(-0.95, -0.95, 1.9, 1.9);
    for (let index = 0; index < 5; index += 1) {
      pen.save();
      pen.translate(-0.4 + index * 0.22, 0.3 - ((index * 7) % 5) * 0.18);
      ring(0.16 + index * 0.05, 0.018, "rgba(120, 76, 44, 0.9)");
      pen.restore();
    }
    line([[-0.8, -0.6], [-0.2, 0.1], [0.3, -0.2], [0.8, 0.7]], 0.025, "rgba(150, 50, 36, 0.9)");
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
