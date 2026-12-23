// Warpriest: what is carved into his armour, and the skin and cloth under it (see warpriest-scene-boss.js). Each is a piece of
// shader code that the graphics card paints a picture with: see warpriest-scene-surfaces.js for how, and what it may use.
//   armour   one picture with a cell for each kind of plate, so that every slit, crack and pit lies where it belongs
//   sinew    bare muscle
//   rag      a whole sheet of cloth that frays towards its foot

// Where each cell lies in the picture: [left, bottom, right, top], as shares of it.
export const ARMOUR_CELLS = {
  plate: [0, 0.5, 0.5, 1],
  slits: [0.5, 0.5, 1, 1],
  bone: [0, 0, 0.5, 0.5],
  holes: [0.5, 0.25, 0.75, 0.5],
  ribs: [0.75, 0.25, 1, 0.5],
  gun: [0.5, 0, 1, 0.25],
};

// The joints where two pieces of a plate have grown together, and the splits in it.
const SEAMS = [
  [0.4, 0.97, 0.43, 0.68], [0.43, 0.68, 0.62, 0.55], [0.62, 0.55, 0.55, 0.3], [0.55, 0.3, 0.7, 0.03], [0.55, 0.3, 0.37, 0.24], [0.37, 0.24, 0.31, 0.5], [0.62, 0.55, 0.96, 0.6],
];
// The slits that let the light through his shoulders, from one end to the other: three rows that climb outwards along the
// lower edge, each slit slanting the other way.
const SLITS = [[0.2, 0.2, 0.42, 0.56, 8, 0.075], [0.17, 0.32, 0.36, 0.6, 7, 0.06], [0.15, 0.44, 0.27, 0.62, 5, 0.04]].flatMap(([startX, startY, endX, endY, count, long]) => {
  return Array.from({ length: count }, (none, index) => {
    const share = index / (count - 1);
    const x = startX + (endX - startX) * share;
    const y = startY + (endY - startY) * share;
    const reach = long * (0.7 + ((index * 0.37) % 0.5));
    return [x - reach * 0.55, y - reach * 0.12, x + reach * 0.55, y + reach * 0.3];
  });
});

// A list of lines as shader code.
function linesCode(name, lines) {
  const places = lines.map((line) => {
    return `vec4(${line.map((value) => { return value.toFixed(5); }).join(", ")})`;
  });
  return `const vec4 ${name}[${lines.length}] = vec4[${lines.length}](${places.join(", ")});`;
}

const ARMOUR_NAMES = `
${linesCode("SEAMS", SEAMS)}
${linesCode("SLITS", SLITS)}
// How bright and how high the bone is at this point, before and after it is carved.
float boneLight;
float boneHeight;
// How far a place is from the straight line between two others, and how far along it that is (0 to 1).
vec2 nearLine(float x, float y, vec4 line) {
  vec2 course = line.zw - line.xy;
  vec2 beside = vec2(x, y) - line.xy;
  float share = clamp(dot(beside, course) / dot(course, course), 0.0, 1.0);
  return vec2(length(beside - course * share), share);
}
// Cuts a hole or a groove amount deep (0 to 1), with a dark heart. lip is the lit edge under it.
void carve(float amount, float deep, float lip) {
  if (amount <= 0.0 && lip <= 0.0) { return; }
  boneLight = boneLight * (1.0 - amount * 0.86) + lip * 0.3;
  boneHeight += lip * 0.012 - amount * deep;
}
// Eaten bone: a few pits of very different sizes that run into each other. 0 to 1.
float erode(float x, float y, float fine) {
  float bendX = (noiseAt(x * fine * 0.6 + 7.0, y * fine * 0.6 + 3.0) - 0.5) * 1.4;
  float bendY = (noiseAt(x * fine * 0.6 + 31.0, y * fine * 0.6 + 53.0) - 0.5) * 1.4;
  vec2 spot = spotAt(x * fine + bendX + 5.0, y * fine * 0.8 + bendY + 5.0, 64, 64);
  return (1.0 - soft(0.3, 1.0, spot.x)) * soft(0.48, 0.64, spot.y);
}
void paintPlate(float x, float y) {
  float seam = 0.0;
  float seamLip = 0.0;
  float wander = (noiseAt(x * 24.0 + 8.0, y * 24.0 + 3.0) - 0.5) * 0.02 + (noiseAt(x * 70.0 + 18.0, y * 70.0 + 13.0) - 0.5) * 0.008;
  // Some stretches gape, others have all but closed.
  float gape = 0.0015 + 0.011 * soft(0.3, 0.75, noiseAt(x * 13.0 + 60.0, y * 13.0 + 5.0));
  for (int index = 0; index < SEAMS.length(); index += 1) {
    float away = nearLine(x + wander, y - wander, SEAMS[index]).x;
    seam = max(seam, (1.0 - soft(gape * 0.4, gape + 0.003, away)) * soft(0.0015, 0.005, gape));
    seamLip = max(seamLip, soft(gape + 0.016, gape + 0.004, away) * soft(0.003, 0.008, gape));
  }
  // A field where the bone has been torn into short, level gouges.
  float field = soft(0.2, 0.06, length(vec2((x - 0.76) * 0.9, (y - 0.38) * 0.62)) + (noiseAt(x * 9.0, y * 9.0 + 40.0) - 0.5) * 0.12);
  float gouge = soft(0.52, 0.72, noiseAt(x * 14.0 + y * 9.0 + 12.0, y * 62.0 - x * 12.0 + 80.0)) * field;
  // Pits strung out beside the seams.
  float strung = max(soft(0.07, 0.02, nearLine(x, y, vec4(0.34, 0.22, 0.26, 0.5)).x), soft(0.07, 0.02, nearLine(x, y, vec4(0.48, 0.72, 0.9, 0.68)).x));
  float pit = 0.0;
  if (strung > 0.0) { pit = erode(x, y, 40.0) * strung; }
  carve(seam * 0.85, 0.045, max(0.0, seamLip - seam) * 0.45);
  carve(gouge * 0.55, 0.035, 0.0);
  carve(pit * 0.8, 0.035, 0.0);
}
void paintSlits(float x, float y) {
  float cut = 0.0;
  float lip = 0.0;
  for (int index = 0; index < SLITS.length(); index += 1) {
    vec2 found = nearLine(x, y, SLITS[index]);
    float halfWide = 0.0095 * sin(3.14159265 * clamp(found.y * 0.86 + 0.12, 0.0, 1.0)) + 0.001;
    cut = max(cut, 1.0 - soft(halfWide * 0.6, halfWide * 1.1, found.x));
    lip = max(lip, 1.0 - soft(halfWide * 1.1, halfWide * 1.1 + 0.008, found.x));
  }
  // The edge next to his neck is gnawed and knotted.
  float gnawed = soft(0.26, 0.1, x + (noiseAt(x * 10.0, y * 10.0 + 9.0) - 0.5) * 0.14);
  float hollow = 0.0;
  if (gnawed > 0.0) { hollow = erode(x, y, 22.0) * gnawed; }
  carve(hollow * 0.6, 0.05, 0.0);
  carve(cut, 0.12, max(0.0, lip - cut) * 0.7);
}
// Long folds that wander and split, like bark: the sides of his skull.
void paintWrinkles(float x, float y) {
  float bend = (noiseAt(x * 3.0 + 11.0, y * 3.0 + 5.0) * 0.7 + noiseAt(x * 9.0 + 1.0, y * 9.0 + 35.0) * 0.3) * 2.2;
  float fold = noiseAt(x * 15.0 + bend * 2.4 + 3.0, y * 4.5 + bend + 12.0);
  float groove = 1.0 - soft(0.02, 0.13, abs(fold - 0.5));
  float field = soft(0.3, 0.6, noiseAt(x * 4.0 + 31.0, y * 4.0 + 63.0));
  float pitted = soft(0.62, 0.78, noiseAt(x * 7.0 + 2.0, y * 7.0 + 91.0));
  carve(groove * field * 0.62, 0.05, 0.0);
  if (pitted > 0.0) { carve(erode(x, y, 36.0) * pitted * 0.6, 0.026, 0.0); }
  boneHeight += (fold - 0.5) * 0.02 * field;
}
void paintHoles(float x, float y) {
  float bend = noiseAt(x * 6.0 + 2.0, y * 6.0 + 8.0) * 0.5;
  vec2 large = spotAt(x * 5.0 + bend + 6.0, y * 6.0 + bend + 3.0, 64, 64);
  float hole = (1.0 - soft(0.42, 0.86, large.x)) * soft(0.44, 0.5, large.y);
  float lip = (1.0 - soft(0.86, 1.2, large.x)) * soft(0.44, 0.5, large.y);
  float pit = erode(x, y, 17.0) * soft(0.5, 0.64, noiseAt(x * 5.0 + 40.0, y * 5.0 + 4.0));
  carve(hole, 0.13, max(0.0, lip - hole) * 0.35);
  carve(pit * 0.7, 0.05, 0.0);
}
// Ribs across one half, cut off at a wandering line. The other half is smooth with a few pits.
void paintRibs(float x, float y) {
  float edge = 0.52 + (noiseAt(4.5, y * 7.0 + 2.0) - 0.5) * 0.24;
  float field = soft(edge, edge - 0.06, x) * soft(0.05, 0.14, y) * soft(0.96, 0.84, y);
  float wave = abs(fract((y + x * 0.22) * 9.0) - 0.5) * 2.0;
  float groove = soft(0.5, 0.95, wave) * field;
  carve(groove * 0.8, 0.1, field * (1.0 - wave) * 0.3);
  if (field < 1.0) { carve(erode(x, y, 17.0) * soft(0.55, 0.68, noiseAt(x * 6.0 + 80.0, y * 6.0)) * (1.0 - field) * 0.7, 0.05, 0.0); }
}
// Cast in one piece and scraped along its length, with straight joints and chipped flakes.
void paintGun(float x, float y) {
  float streak = noiseAt(x * 46.0 + 3.0, y * 4.0 + 6.0);
  float lane = abs(fract(x * 4.0 + 0.13) - 0.5);
  float seam = 1.0 - soft(0.008, 0.035, lane);
  float flake = soft(0.62, 0.7, cloudAt(x * 12.0 + 9.0, y * 8.0 + 31.0));
  boneLight *= 0.86 + streak * 0.24 + flake * 0.1;
  boneHeight += (streak - 0.5) * 0.007 - flake * 0.006;
  carve(seam * 0.55, 0.035, 0.0);
}
`;

// One line for each cell: when the point lies in it, its own code runs with places from 0 to 1.
const CELL_CODE = [["plate", "paintPlate"], ["slits", "paintSlits"], ["bone", "paintWrinkles"], ["holes", "paintHoles"], ["ribs", "paintRibs"], ["gun", "paintGun"]].map(([name, paint]) => {
  const [left, bottom, right, top] = ARMOUR_CELLS[name].map((value) => { return value.toFixed(3); });
  return `if (across >= ${left} && across < ${right} && up >= ${bottom} && up < ${top}) { ${paint}((across - ${left}) / (${right} - ${left}), (up - ${bottom}) / (${top} - ${bottom})); }`;
}).join("\n    ");

export const ARMOUR_SURFACES = {
  // His armour is near-white, because each plate brings its own colour.
  armour: {
    steepness: 78,
    names: ARMOUR_NAMES,
    code: `
    float up = 1.0 - down;
    // Bone everywhere: blotches, a fine grain, scratches and hair cracks.
    float x = across * 2.0;
    float y = up * 2.0;
    float large = noiseAt(x * 5.0 + 3.0, y * 5.0 + 9.0);
    float small = noiseAt(x * 23.0 + 31.0, y * 23.0 + 4.0);
    float cloud = large * 0.62 + small * 0.38;
    float grain = noiseAt(x * 110.0, y * 110.0);
    float crackNoise = noiseAt(x * 5.0 + large * 1.4 + 90.0, y * 5.0 + large * 1.4 + 31.0) + (small - 0.5) * 0.05;
    float crack = (1.0 - soft(0.002, 0.014, abs(crackNoise - 0.5))) * soft(0.45, 0.6, noiseAt(x * 5.0 + 7.0, y * 5.0 + 77.0));
    float scratch = soft(0.77, 0.86, noiseAt(x * 9.0 + y * 5.0 + 14.0, y * 90.0 - x * 60.0 + 200.0)) * soft(0.5, 0.65, large);
    float dirt = soft(0.5, 0.8, noiseAt(x * 7.0 + 70.0, y * 7.0 + 21.0) * 0.7 + small * 0.3);
    boneLight = (0.74 + (cloud - 0.5) * 0.5 + (grain - 0.5) * 0.12 + scratch * 0.08) * (1.0 - crack * 0.55) * (1.0 - dirt * 0.34);
    boneHeight = cloud * 0.028 - crack * 0.016 - scratch * 0.002 + grain * 0.0034;
    ${CELL_CODE}
    light = boneLight;
    height = boneHeight;`,
  },

  // Long cords that run up and down, with dark clefts and pale tendons.
  sinew: {
    steepness: 46,
    code: `
    float bend = noiseAt(across * 4.0 + 3.0, down * 4.0 + 8.0, 4, 4) * 1.6;
    float cord = noiseAt(across * 16.0 + bend, down * 2.0 + 20.0, 16, 2);
    float thread = noiseAt(across * 64.0 + bend * 4.0, down * 8.0 + 4.0, 64, 8);
    float cleft = 1.0 - soft(0.02, 0.16, abs(cord - 0.5));
    float cloud = cloudAt(across * 4.0 + 9.0, down * 4.0 + 2.0, 4, 4);
    light = (0.6 + (cord - 0.5) * 0.5 + (thread - 0.5) * 0.34 + (cloud - 0.5) * 0.4) * (1.0 - cleft * 0.38);
    green = 0.86 + thread * 0.14;
    blue = 0.8 + thread * 0.2;
    height = cord * 0.1 - cleft * 0.03 + thread * 0.022;`,
  },

  // Old red cloth: a coarse weave with runs in it, thin worn places full of small holes, and a foot that has come apart into
  // threads.
  rag: {
    steepness: 30,
    code: `
    float run = noiseAt(across * 90.0 + 4.0, down * 5.0 + 6.0) * 0.5 + noiseAt(across * 26.0 + 14.0, down * 3.0 + 16.0) * 0.5;
    float cloud = cloudAt(across * 5.0 + 2.0, down * 7.0 + 30.0);
    float weave = sin(across * size * 0.8) * 0.5 + sin(down * size * 0.8) * 0.5;
    light = 0.72 + (run - 0.5) * 0.3 + (cloud - 0.5) * 0.45 + weave * 0.02;
    height = run * 0.03 + cloud * 0.05;
    // Threads part more and more towards the foot.
    float loose = soft(0.84, 1.04, down + (noiseAt(across * 11.0 + 7.0, 8.5) - 0.5) * 0.42);
    // Moth-eaten places: rows of small holes.
    float thin = soft(0.55, 0.72, noiseAt(across * 5.0 + 50.0, down * 5.0 + 12.0));
    if (noiseAt(across * 70.0 + 11.0, down * 3.5 + 1.0) < loose * 0.92 || (thin > 0.35 && sin(across * 520.0) * sin(down * 420.0) > 0.75 - thin * 0.35)) { solid = 0.0; }`,
  },
};
